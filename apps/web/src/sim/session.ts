import { DRUGS, ENGINE_VERSION, EXAM_LABEL, type ExamPart, optionLabel, type InterpretableTest } from '@dsim/physio-engine';
import { RUN_SCRIPTS, scenarioById, SCENARIOS } from '@dsim/content';
import {
  checkRunlog, describeAction, tijd, doseField, playScript, prepareRewind, prepareWhatIf, replay, rewindTo, ScenarioRunner, shockEnergies, whatIf, type DoseField, type Level, type RewindSource,
  type RunLog, type Scenario, type TrendPoint, formularyItem, MDO_LABEL, type MdoOption, type WhatIfBase, type WhatIfChange, type WhatIfFlag, type WhatIfResult,
} from '@dsim/scenario';
import { buildDebrief, scoreRun, type Debrief, type ScoreReport } from '@dsim/scoring';
import { load, save } from '../storage';

/** In-memory session: the running scenario and the last finished run (for debrief and review). */
export interface FinishedRun {
  scenario: Scenario;
  runner: ScenarioRunner;
  score: ScoreReport;
  debrief: Debrief;
  source: 'eigen run' | 'voorbeeldrun' | 'geïmporteerd';
  label: string;
  /** Highest simulation speed used during an own run (time scores are less comparable above 1×). */
  maxSpeed?: number;
  /** Round 8c.1: this run was set back from `parent` to step `step` (time `t`) and played on from there. */
  rewound?: { parent: FinishedRun; parentLabel: string; step: number; t: number };
  /**
   * Review R8c B1: this attempt's own identity. Two attempts can have the same outcome hash (the same actions, or a
   * rewound attempt that did the same again); a review belongs to one attempt.
   */
  id: string;
  /**
   * Review R8c B2: an imported runlog as it was in the file, and whether its replay gave the stored outcome. Rewinding
   * and a what-if start from this log, so that a file that could not be checked is refused there as well.
   */
  imported?: { log: RunLog; check: ReplayCheck };
  /** Round 15.1: played in a shift (beside an MDO on the same clock); the ICU runlog itself is the same as alone. */
  dienst?: { id: string; titel: string };
}

/** Review R8c B2: the replay check of an imported runlog, in words. */
export interface ReplayCheck {
  ok: boolean;
  text: string;
}

let attempts = 0;
/** Review R8c B1: a new attempt identity (unique within this browser: time and a counter). */
const newAttemptId = () => `p${Date.now().toString(36)}-${(attempts += 1).toString(36)}`;

let current: ScenarioRunner | null = null;
let last: FinishedRun | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** The scenario level that best fits the level chosen in the start menu. */
export function levelFor(s: Scenario, app: string): Level {
  if ((s.levels as string[]).includes(app)) return app as Level;
  return s.levels.includes('aios') ? 'aios' : (s.levels[0] as Level);
}

let appLevel = 'aios';
/** Set by the UI when the user picks a level in the start menu. */
export function setAppLevel(l: string) {
  appLevel = l;
}
/** The level chosen in the start menu (round 15.1: a shift starts its ICU patient at it, as the ICU list does). */
export function appLevelNu(): string {
  return appLevel;
}

/** Round 6: the highest patient number of a new start (0 is the standard patient, the case as described). */
export const MAX_VARIANT = 9999;
/** Round 6: a patient number for a new start. */
export function newVariant(): number {
  return 1 + Math.floor(Math.random() * MAX_VARIANT);
}
/** Round 6: the patient of the last start of a case on this device, or null if the case was not started yet. */
export function lastVariant(id: string): number | null {
  const v = load<Record<string, number>>('varianten', {})[id];
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 ? v : null;
}

/** Starts a case. Without a patient number: the standard patient (as the case describes, like the example runs). */
export function startScenario(id: string, level?: Level, variant = 0): ScenarioRunner {
  const s = scenarioById(id);
  if (!s) throw new Error(`Onbekend scenario ${id}`);
  current = new ScenarioRunner(s, { level: level ?? levelFor(s, appLevel), variant });
  save('varianten', { ...load<Record<string, number>>('varianten', {}), [id]: variant });
  emit();
  return current;
}

export function currentRunner(id?: string): ScenarioRunner | null {
  if (current && (!id || current.scenario.id === id)) return current;
  return null;
}

export function finalize(runner: ScenarioRunner, source: FinishedRun['source'] = 'eigen run', label?: string, opts: { maxSpeed?: number; dienst?: { id: string; titel: string } } = {}): FinishedRun {
  const score = scoreRun(runner.scenario, runner);
  const origin = rewindOrigin(runner);
  const back = origin ? ` · teruggezet vanaf ${mmss(origin.t)}` : '';
  // How fast the part before the moment ran is not in the runlog: the highest speed of the original counts as well.
  const speeds = [opts.maxSpeed, origin?.parent.maxSpeed].filter((x): x is number => x !== undefined);
  const run: FinishedRun = {
    scenario: runner.scenario,
    runner,
    score,
    debrief: buildDebrief(runner.scenario, runner, score),
    source,
    label: label ?? `${runner.scenario.id} · ${source}${back} · ${new Date().toLocaleString('nl-NL')}`,
    maxSpeed: speeds.length ? Math.max(...speeds) : undefined,
    id: newAttemptId(),
    ...(origin ? { rewound: { parent: origin.parent, parentLabel: origin.parent.label, step: origin.step, t: origin.t } } : {}),
    ...(opts.dienst ? { dienst: opts.dienst } : {}),
  };
  last = run;
  if (source === 'eigen run') storeRunlog(runner.runlog, run.label);
  emit();
  return run;
}

export function lastRun(): FinishedRun | null {
  return last;
}

export function referenceRun(scriptId: string): FinishedRun {
  const sc = RUN_SCRIPTS.find((s) => s.id === scriptId);
  if (!sc) throw new Error(`Onbekende voorbeeldrun ${scriptId}`);
  const s = scenarioById(sc.scenario) as Scenario;
  const r = playScript(s, sc.actions);
  const score = scoreRun(s, r);
  return { scenario: s, runner: r, score, debrief: buildDebrief(s, r, score), source: 'voorbeeldrun', label: sc.label, id: `voorbeeld:${sc.id}` };
}

export function runFromLog(log: RunLog, label: string): FinishedRun {
  const s = scenarioById(log.scenario_id);
  if (!s) throw new Error(`Scenario ${log.scenario_id} niet gevonden`);
  if (s.version !== log.scenario_version) throw new Error(`Runlog hoort bij scenarioversie ${log.scenario_version}, de app heeft ${s.version}`);
  const file = structuredClone(log);
  const rep = replay(s, log);
  const score = scoreRun(s, rep.runner);
  // Review R8c B2: the file's own versions and hash stay with the run, with the outcome of the check.
  const bad = checkRunlog(s, file);
  const check: ReplayCheck = bad
    ? { ok: false, text: `Replaycontrole niet mogelijk: ${bad.reason}` }
    : rep.identical
      ? { ok: true, text: `Replaycontrole geslaagd: de replay in deze app geeft de opgeslagen uitkomst (${file.outcome_hash}).` }
      : { ok: false, text: `Replaycontrole mislukt: de replay in deze app geeft ${rep.hash}, het bestand ${file.outcome_hash}. Wat hier staat, is wat deze app nu berekent, niet per se de oorspronkelijke run.` };
  const id = `import:${label}:${file.outcome_hash ?? 'geen'}`;
  return { scenario: s, runner: rep.runner, score, debrief: buildDebrief(s, rep.runner, score), source: 'geïmporteerd', label, id, imported: { log: file, check } };
}

/** Review R8c B2: the runlog a run's own record rests on: the imported file, or the run's own runlog. */
const recordOf = (run: FinishedRun): RunLog => run.imported?.log ?? run.runner.runlog;

/**
 * Review R8c B1: where the review of a run is kept. An example run keeps its old key (the same run each time); an own
 * or imported attempt has its own.
 */
export function reviewKey(run: FinishedRun): string {
  if (run.source === 'voorbeeldrun') return `review.${run.scenario.id}.${run.runner.runlog.outcome_hash ?? 'x'}`;
  return `review.${run.scenario.id}.${run.id}`;
}

/** Tegenlezing R8c T1: where reviews are kept, replaceable in tests (the browser's local storage by default). */
export interface ReviewStore {
  load: <T>(key: string, fallback: T) => T;
  save: (key: string, value: unknown) => boolean;
}
const browserStore: ReviewStore = { load, save };
const reviewIndexKey = (run: FinishedRun): string | null => {
  const h = reviewSource(run).outcome_hash;
  return h ? `reviewindex.${run.scenario.id}.${h}` : null;
};
type StoredReview = { reviewer?: string; general?: string; marks?: unknown[]; scores?: Record<string, { score: number | null; text: string }>; run_label?: string };
/** A stored review that holds anything a reviewer wrote or chose. */
function hasContent(rv: StoredReview | null): boolean {
  if (!rv) return false;
  return !!rv.reviewer || !!rv.general || (rv.marks?.length ?? 0) > 0 || Object.values(rv.scores ?? {}).some((x) => x.score !== null || !!x.text);
}
/** Tegenlezing R8c T1: note that this run's review exists, under the outcome it rests on. */
export function registerReview(run: FinishedRun, store: ReviewStore = browserStore) {
  const k = reviewIndexKey(run);
  if (!k) return;
  const list = store.load<{ key: string; label: string }[]>(k, []);
  if (!list.some((x) => x.key === reviewKey(run))) store.save(k, [...list, { key: reviewKey(run), label: run.label }]);
}
/**
 * Tegenlezing R8c T1: other reviews with content of a run with the same outcome (another attempt, an earlier import of
 * the same runlog, or a review kept under the old key by outcome hash). Offered, never taken over unasked (B1).
 */
export function earlierReviews(run: FinishedRun, store: ReviewStore = browserStore): { key: string; label: string }[] {
  const h = reviewSource(run).outcome_hash;
  const k = reviewIndexKey(run);
  if (!h || !k) return [];
  const own = reviewKey(run);
  const out = store.load<{ key: string; label: string }[]>(k, []).filter((x) => x.key !== own && hasContent(store.load<StoredReview | null>(x.key, null)));
  const legacy = `review.${run.scenario.id}.${h}`;
  const old = store.load<StoredReview | null>(legacy, null);
  if (legacy !== own && !out.some((x) => x.key === legacy) && hasContent(old)) out.push({ key: legacy, label: old?.run_label ?? 'eerdere beoordeling' });
  return out;
}

/** Tegenlezing R8c T2: what the changed action itself gave, in words; null when it was left out. */
export function whatIfChangeText(res: WhatIfResult): string | null {
  const c = res.changeResult;
  if (!c) return null;
  // IC 17.1 (tegenlezing B, T8): a log line that ends with a full stop does not get a second one.
  const clip = (x: string) => x.replace(/\.$/, '');
  const v = c.variant === null ? 'niet uitgevoerd' : clip(c.variant.join(' ')) || 'niets';
  return `Je gewijzigde handeling gaf in de variant: ${v}. In je run: ${clip(c.original.join(' ')) || 'niets'}.`;
}

/** Review R8c B1, B2: what a review records of the run: its label, the versions and hash it rests on, and the check. */
export function reviewSource(run: FinishedRun): { label: string; engine_version: string; outcome_hash: string | null; check: ReplayCheck } {
  if (run.imported) return { label: run.label, engine_version: run.imported.log.engine_version, outcome_hash: run.imported.log.outcome_hash, check: run.imported.check };
  const text = run.source === 'voorbeeldrun' ? 'Voorbeeldrun, in deze app berekend.' : 'Eigen run in deze sessie, met deze app berekend.';
  return { label: run.label, engine_version: ENGINE_VERSION, outcome_hash: run.runner.runlog.outcome_hash, check: { ok: true, text } };
}

export function setLast(run: FinishedRun) {
  last = run;
  emit();
}

// Round 8c.1: set a finished run back to a moment (docs/rondes/ronde-8c.md).

const mmss = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const HOUR_S = 3600;

/** The hour of the ward clock at simulation time t (the urimeter counts per clock hour). */
export function hourIndex(s: Scenario, t: number): number {
  const [hh, mm] = s.patient.clock_start.split(':').map(Number);
  return Math.floor((((hh ?? 0) * 60 + (mm ?? 0)) * 60 + t) / HOUR_S);
}

/** Where a rewound runner came from, and the screen state the original had at that moment. */
export interface RewindOrigin {
  parent: FinishedRun;
  step: number;
  t: number;
  /** The urimeter's start of the current clock hour, as the IC screen took it at 1× (first step of the hour). */
  hour: { idx: number; cum: number };
}
const origins = new WeakMap<ScenarioRunner, RewindOrigin>();
const sources = new WeakMap<RunLog, RewindSource>();

export function rewindOrigin(runner: ScenarioRunner): RewindOrigin | null {
  return origins.get(runner) ?? null;
}

/** One choice per step with own actions before the end: "just before" those actions. */
export interface RewindChoice {
  step: number;
  t: number;
  text: string;
}
export function rewindChoices(run: FinishedRun): RewindChoice[] {
  const log = run.runner.runlog;
  const end = log.end_step ?? 0;
  const out: RewindChoice[] = [];
  for (const [i, a] of log.actions.entries()) {
    if (a.step >= end) continue;
    const text = describeAction(a.action, run.scenario, run.scenario.patient.weight_kg, run.runner.orderKindAt(i));
    const last = out[out.length - 1];
    if (last && last.step === a.step) last.text = `${last.text}; ${text}`;
    else out.push({ step: a.step, t: a.step * log.dt, text });
  }
  return out;
}

/** Set a finished run back to step `step`: the IC continues with the returned runner (beslispunt 1a). */
export function rewindRun(run: FinishedRun, step: number): { ok: true; runner: ScenarioRunner } | { ok: false; reason: string } {
  const log = recordOf(run);
  let source = sources.get(log);
  if (!source) {
    const prep = prepareRewind(run.scenario, log);
    if (!prep.ok) return prep;
    source = prep.source;
    sources.set(log, source);
  }
  const s = run.scenario;
  // As the IC screen at 1×: the urine at its first render (0:00), and again at the first step of each new clock hour.
  let hour: { idx: number; cum: number } | null = null;
  const res = rewindTo(source, step, {
    onStep: (r) => {
      const h = hourIndex(s, r.t);
      if (!hour || h !== hour.idx) hour = { idx: h, cum: r.snap.urineCum };
    },
  });
  if (!res.ok) return res;
  if (!hour) throw new Error('terugzetten zonder begintoestand');
  origins.set(res.runner, { parent: run, step, t: res.runner.t, hour });
  current = res.runner;
  emit();
  return res;
}

/** How the IC screen starts for a runner: paused after a rewind (except at 0:00), the tips already given, the urimeter. */
export function icuStartState(runner: ScenarioRunner): { paused: boolean; handover: boolean; hintsShown: Set<number>; hour: { idx: number; cum: number } | null } {
  const o = rewindOrigin(runner);
  const handover = runner.t === 0 && runner.status === 'running';
  const hintsShown = new Set<number>();
  if (o) runner.scenario.hints.forEach((h, k) => { if (h.t_s <= runner.t) hintsShown.add(k); });
  return { paused: o !== null && runner.t > 0, handover, hintsShown, hour: o ? o.hour : null };
}

const FROM: Record<FinishedRun['source'], string> = { 'eigen run': 'je run van', voorbeeldrun: 'de voorbeeldrun', 'geïmporteerd': 'de geïmporteerde run' };
export function rewindLabel(o: RewindOrigin): string {
  return `Teruggezet vanaf ${mmss(o.t)} uit ${FROM[o.parent.source]} ${o.parent.label}`;
}

/** The last step a run can be set back to, or null when it has none (a run that ended at 0:00). */
export function lastRewindStep(run: FinishedRun): number | null {
  const end = run.runner.runlog.end_step;
  return end !== null && end >= 1 ? end - 1 : null;
}

/** W9: what rewinding is, in the IC. */
export const REWIND_EXPLAIN =
  'Terugzetten speelt je run opnieuw af tot dit moment, met dezelfde patiënt, dezelfde meetruis en hetzelfde toeval. ' +
  'Wat je op en na dit moment deed, is vervallen: vanaf hier speel je zelf verder. Doe je iets anders dan eerst, dan ' +
  'kan ook een kansuitkomst (slaagt een schok, ontstaat een ritmestoornis) anders uitvallen. Ook dit is een ' +
  'modelberekening met placeholderwaarden, geen voorspelling voor een patiënt.';

/** Beslispunt 3: the note on the score of a rewound run, or null for a run from the start. */
export function rewoundNote(run: FinishedRun): string | null {
  // In this session the origin is known; an imported runlog carries it in `teruggezet` (beslispunt 2).
  const log = run.runner.runlog;
  const t = run.rewound ? run.rewound.t : log.teruggezet ? log.teruggezet.stap * log.dt : null;
  if (t === null) return null;
  return `Teruggezet vanaf ${mmss(t)}: niet vergelijkbaar met een poging van begin tot eind. Deze run telt niet mee in de leercurve.`;
}

// Round 8c.2: one action different (docs/rondes/ronde-8c.md). The variant is a computation, not a run (beslispunt 4a):
// no score, no debrief, not stored; the session keeps the last one per run, for 8c.3.

export const WHATIF_LABEL = 'Wat als: een modelberekening met placeholderwaarden, geen voorspelling.';
export const WHATIF_EXPLAIN =
  'Wat als rekent je run opnieuw door met één handeling anders: weggelaten, op een ander moment of met een andere dosis. ' +
  'Je andere handelingen gebeuren op dezelfde seconden als in je run, ook als de patiënt er dan anders bij ligt; wat ' +
  'daardoor anders uitpakte, staat in de lijst. Het toeval is per stap gelijk gehouden aan je run, maar een kansuitkomst ' +
  '(slaagt een schok, ontstaat een ritmestoornis) kan toch anders vallen. De app rekent niet verder dan je eigen run. ' +
  'Alle waarden zijn placeholders: dit zegt hoe het model reageert, niet hoe een patiënt zou reageren.';

const whatIfBases = new WeakMap<RunLog, WhatIfBase>();
const whatIfs = new WeakMap<FinishedRun, WhatIfResult>();

export interface WhatIfChoice {
  /** The action's place in the runlog. */
  index: number;
  t: number;
  text: string;
  /** Review R8c B7: for a shock, the energies the IC screen offers (the only choices); else null (a free number). */
  dose: { field: DoseField; value: number; unit: string; options: number[] | null } | null;
}

function doseUnit(a: RunLog['actions'][number]['action']): string {
  switch (a.type) {
    case 'drug_bolus':
    case 'infusion_set':
      return DRUGS[a.drug]?.unit ?? '';
    case 'fluid_bolus':
      return 'mL';
    case 'defibrillate':
      return 'J';
    default:
      return '';
  }
}

/** H10: every own action of the run, with its time, its text and its dose (if it has one). */
export function whatIfChoices(run: FinishedRun): WhatIfChoice[] {
  const log = run.runner.runlog;
  const w = run.scenario.patient.weight_kg;
  return log.actions.map((a, index) => {
    const f = doseField(a.action);
    const options = a.action.type === 'defibrillate' ? shockEnergies(run.runner) : null;
    return { index, t: a.t, text: describeAction(a.action, run.scenario, w, run.runner.orderKindAt(index)), dose: f ? { field: f, value: (a.action as unknown as Record<string, number>)[f] as number, unit: doseUnit(a.action), options } : null };
  });
}

/** Compute a variant of a finished run; it replaces the previous variant of that run. A refusal clears it. */
export function whatIfRun(run: FinishedRun, change: WhatIfChange): WhatIfResult | { ok: false; reason: string } {
  const log = recordOf(run);
  let base = whatIfBases.get(log);
  if (!base) {
    const prep = prepareWhatIf(run.scenario, log);
    if (!prep.ok) return { ok: false, reason: prep.reason };
    base = prep.base;
    whatIfBases.set(log, base);
  }
  const res = whatIf(base, change);
  if (!res.ok) {
    // Tegenlezing T5: the previous result does not belong to the new choice; it goes.
    whatIfs.delete(run);
    emit();
    return { ok: false, reason: res.reason };
  }
  whatIfs.set(run, res);
  emit();
  return res;
}

/** Review R8c B5: input the panel could not read clears the previous variant, as a refusal does. */
export function clearWhatIf(run: FinishedRun) {
  if (whatIfs.delete(run)) emit();
}

/** Review R8c B6: the line of a later action that played out differently, or was not carried out, in words. */
export function whatIfFlagText(res: WhatIfResult, f: WhatIfFlag): string {
  if (f.kind === 'niet_uitgevoerd') {
    const end = tijd(res.runner.t);
    return f.index === res.change.index
      ? `in de variant gepland om ${tijd(f.t)}, maar niet uitgevoerd: de variant eindigde al om ${end}.`
      : `niet meer uitgevoerd: de variant eindigde al om ${end}.`;
  }
  const ctx = f.context ? ` De patiënt lag er anders bij: in je run ${f.context.original}, in de variant ${f.context.variant}.` : '';
  return `in je run: ${f.original.join(' ') || 'niets'}; in de variant: ${f.variant.join(' ') || 'niets'}.${ctx}`;
}

export function currentWhatIf(run: FinishedRun): WhatIfResult | null {
  return whatIfs.get(run) ?? null;
}

/** Round 8c.3, N10 (besluit 2a): model values, the last trend point of a side (as the charts and the debrief timeline). */
export interface WhatIfSide {
  status: string;
  t: number;
  hr: number;
  map: number;
  sao2: number;
  lactate: number;
  /** Circulatory arrest at that moment: the values are then model values without a circulation. */
  arrest: boolean;
}

/** H10, H11: the outcome of run and variant from the same runner objects, and a headline that never says "safe". */
export function whatIfSummary(res: WhatIfResult): { run: WhatIfSide; variant: WhatIfSide; same: boolean; headline: string } {
  const side = (r: ScenarioRunner, status: string): WhatIfSide => {
    const p = r.trend[r.trend.length - 1] as TrendPoint;
    return { status, t: r.t, hr: p.hr, map: p.map, sao2: p.sao2, lactate: p.lactate, arrest: p.arrest };
  };
  const runStatus = `${res.originalEnd.reason} op ${tijd(res.originalEnd.t)}`;
  const varStatus = res.end.kind === 'niet_doorgerekend' ? `niet verder doorgerekend dan je run (${tijd(res.end.t)})` : `${res.end.reason} op ${tijd(res.end.t)}`;
  // The same end, or (tegenlezing T1) a run the learner ended and a variant still going at that same moment.
  const sameEnd = res.end.kind === 'eigen_einde'
    ? res.end.reason === res.originalEnd.reason && res.end.t === res.originalEnd.t
    : res.originalEnd.reason === 'beëindigd' && res.end.t === res.originalEnd.t;
  // Tegenlezing R8c.3 T1: the same moment and reason, but one side in arrest and the other not, is another outcome.
  const runArrest = res.original.snap.arrest;
  const varArrest = res.runner.snap.arrest;
  const same = sameEnd && runArrest === varArrest;
  const circ = (a: boolean) => (a ? 'in circulatiestilstand' : 'met circulatie');
  const headline = same
    ? `In het model dezelfde afloop: ${runStatus}. De waarden onderweg kunnen wel verschillen.`
    : sameEnd
      ? `In het model een andere afloop: in je run ${runStatus}, ${circ(runArrest)}; in de variant ${varStatus}, ${circ(varArrest)}.`
      : `In het model een andere afloop: in je run ${runStatus}, in de variant ${varStatus}.`;
  return { run: side(res.original, runStatus), variant: side(res.runner, varStatus), same, headline };
}

/**
 * Round 8c.3, N10 (tegenlezing T3): the table's cells. During an arrest HF, MAP and SaO2 are model values without a
 * circulation; the table then says so instead of showing an ordinary value.
 */
export function whatIfCells(v: WhatIfSide): { hr: string; map: string; sao2: string; lactate: string } {
  const f0 = (x: number) => (Number.isFinite(x) ? String(Math.round(x)) : '–');
  const stop = '– (stilstand)';
  return { hr: v.arrest ? stop : f0(v.hr), map: v.arrest ? stop : f0(v.map), sao2: v.arrest ? stop : f0(v.sao2), lactate: Number.isFinite(v.lactate) ? v.lactate.toFixed(1).replace('.', ',') : '–' };
}

/** What was changed, in words. */
export function describeChange(run: FinishedRun, c: WhatIfChange): string {
  const log = run.runner.runlog;
  const a = log.actions[c.index];
  if (!a) return '';
  const text = describeAction(a.action, run.scenario, run.scenario.patient.weight_kg, run.runner.orderKindAt(c.index));
  if (c.kind === 'weglaten') return `Weglaten: ${text} (${tijd(a.t)})`;
  if (c.kind === 'verplaatsen') return `Naar ${tijd(c.step * log.dt)}: ${text} (was ${tijd(a.t)})`;
  return `Andere dosis: ${text} (${tijd(a.t)}) wordt ${String(c.value).replace('.', ',')} ${doseUnit(a.action)}`.trim();
}

// Saved runlogs (local only, §11).
export interface SavedRun {
  label: string;
  log: RunLog;
}
export function savedRuns(): SavedRun[] {
  return load<SavedRun[]>('runs', []);
}
function storeRunlog(log: RunLog, label: string) {
  const runs = savedRuns();
  runs.unshift({ label, log });
  save('runs', runs.slice(0, 20));
}
export function deleteSavedRuns() {
  save('runs', []);
}

export { SCENARIOS, RUN_SCRIPTS };

/** Test hook for the end-to-end checks (fast-forward the running scenario); harmless in use. */
if (typeof window !== 'undefined') {
  (window as unknown as { dsim: unknown }).dsim = {
    runner: () => current,
    fastForward: (seconds: number) => current?.runFor(seconds),
    /** Round 6: start a case with a given patient number (screenshots and tests). */
    start: (id: string, variant = 0, level?: Level) => startScenario(id, level, variant).variant,
    reference: (scriptId: string) => {
      const r = referenceRun(scriptId).runner;
      return { status: r.status, hash: r.runlog.outcome_hash, actions: r.runlog.actions.length };
    },
    scripts: () => RUN_SCRIPTS,
    blindTerms: () => Object.fromEntries(SCENARIOS.map((s) => [s.id, s.blind_terms])),
    examLabel: (part: ExamPart) => EXAM_LABEL[part],
    optionLabel: (test: InterpretableTest, id: string) => optionLabel(test, id),
    formulary: (id: string) => formularyItem(id),
    mdoLabel: (o: MdoOption) => MDO_LABEL[o],
    /** Review R8c B7: the shock energies the IC screen offers in the last finished run. */
    shockEnergies: () => (last ? shockEnergies(last.runner) : []),
    /** Round 8c.2: the summary of the last variant of the last finished run (end-to-end comparison). */
    whatIf: () => {
      const res = last ? currentWhatIf(last) : null;
      return res ? whatIfSummary(res) : null;
    },
    /** Round 8c.1: the last finished run (label, origin, runlog). */
    last: () => (last ? { label: last.label, rewound: last.rewound ? { step: last.rewound.step, t: last.rewound.t, parentLabel: last.rewound.parentLabel } : null, runlog: last.runner.runlog, maxSpeed: last.maxSpeed ?? null } : null),
    /**
     * Round 8c.1: what the monitor of the last finished run showed at the start of step k, played again from 0:00 with
     * its own actions, independent of the rewind code (end-to-end comparison).
     */
    lastDisplayAt: (k: number) => {
      if (!last) return null;
      const log = last.runner.runlog;
      const r = new ScenarioRunner(last.scenario, { seed: log.seed, layer: log.layer, dt: log.dt, level: log.level, variant: log.variant ?? 0 });
      while (r.stepIndex < k && r.status === 'running') {
        for (const a of log.actions) if (a.step === r.stepIndex) r.act(a.action);
        r.step();
      }
      return { t: r.t, display: r.display, logLength: r.log.length, labs: r.labs.length };
    },
  };
}
