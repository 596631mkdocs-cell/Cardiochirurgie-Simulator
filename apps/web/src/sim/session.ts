import { EXAM_LABEL, type ExamPart, optionLabel, type InterpretableTest } from '@dsim/physio-engine';
import { RUN_SCRIPTS, scenarioById, SCENARIOS } from '@dsim/content';
import { describeAction, playScript, prepareRewind, replay, rewindTo, ScenarioRunner, type Level, type RewindSource, type RunLog, type Scenario, formularyItem, MDO_LABEL, type MdoOption } from '@dsim/scenario';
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
}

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

export function finalize(runner: ScenarioRunner, source: FinishedRun['source'] = 'eigen run', label?: string, opts: { maxSpeed?: number } = {}): FinishedRun {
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
    ...(origin ? { rewound: { parent: origin.parent, parentLabel: origin.parent.label, step: origin.step, t: origin.t } } : {}),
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
  return { scenario: s, runner: r, score, debrief: buildDebrief(s, r, score), source: 'voorbeeldrun', label: sc.label };
}

export function runFromLog(log: RunLog, label: string): FinishedRun {
  const s = scenarioById(log.scenario_id);
  if (!s) throw new Error(`Scenario ${log.scenario_id} niet gevonden`);
  if (s.version !== log.scenario_version) throw new Error(`Runlog hoort bij scenarioversie ${log.scenario_version}, de app heeft ${s.version}`);
  const rep = replay(s, log);
  const score = scoreRun(s, rep.runner);
  return { scenario: s, runner: rep.runner, score, debrief: buildDebrief(s, rep.runner, score), source: 'geïmporteerd', label };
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
  for (const a of log.actions) {
    if (a.step >= end) continue;
    const text = describeAction(a.action, run.scenario, run.scenario.patient.weight_kg);
    const last = out[out.length - 1];
    if (last && last.step === a.step) last.text = `${last.text}; ${text}`;
    else out.push({ step: a.step, t: a.step * log.dt, text });
  }
  return out;
}

/** Set a finished run back to step `step`: the IC continues with the returned runner (beslispunt 1a). */
export function rewindRun(run: FinishedRun, step: number): { ok: true; runner: ScenarioRunner } | { ok: false; reason: string } {
  const log = run.runner.runlog;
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
    start: (id: string, variant = 0) => startScenario(id, undefined, variant).variant,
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
