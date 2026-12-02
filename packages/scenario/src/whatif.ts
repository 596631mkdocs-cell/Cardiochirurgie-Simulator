import { rhythmLabel, type RhythmKind } from '@dsim/physio-engine';
import { describeAction, ScenarioRunner, type ActionTrace, type EndReason, type LoggedAction, type RunLog, type RunnerAction } from './runner';
import { checkRunlog, type RewindRefusal } from './rewind';
import type { Scenario } from './schema';

/**
 * Round 8c.2 (docs/rondes/ronde-8c.md): one own action of a finished run different (left out, moved, another dose),
 * everything else the same. The variant is a computation from the original's runlog and the change (beslispunt 4a):
 * its other actions happen on their own steps (3a), its chance per step and its result and order numbers follow the
 * original (1a), and it runs no further than the original's last step (2a).
 */
export type WhatIfChange =
  | { kind: 'weglaten'; index: number }
  | { kind: 'verplaatsen'; index: number; step: number }
  | { kind: 'dosis'; index: number; value: number };

/** The one number of an action that "another dose" changes, or null when it has none. */
export type DoseField = 'dose' | 'volumeMl' | 'joules';
export function doseField(a: RunnerAction): DoseField | null {
  switch (a.type) {
    case 'drug_bolus':
    case 'infusion_set':
      return 'dose';
    case 'fluid_bolus':
      return 'volumeMl';
    case 'defibrillate':
      return 'joules';
    default:
      return null;
  }
}

/**
 * The shock energies the IC screen offers for this patient (J): for an adult or adolescent the register's lowest,
 * default and highest energy; for a child half, once and twice the register's J/kg, at least 1 J. Tegenlezing T3: an
 * energy in a variant stays within what the learner could have chosen.
 */
const CHILD_SHOCK_FACTORS = [0.5, 1, 2]; // structural: the three choices of the IC screen, as multiples of the register's J/kg
export function shockEnergies(r: ScenarioRunner): number[] {
  const adv = r.patient.p.adv;
  const adult = r.patient.population === 'volwassene' || r.patient.population === 'adolescent';
  return adult
    ? [adv.rhythm.shockMinJAdult, adv.devices.defibAdultJDefault, adv.devices.defibAdultJMax]
    : CHILD_SHOCK_FACTORS.map((f) => Math.max(1, Math.round(f * adv.rhythm.shockJPerKg * r.weightKg)));
}

/** A checked original, played once more with a trace: the base of any number of variants. */
export interface WhatIfBase {
  readonly scenario: Scenario;
  /** A private copy of the runlog. */
  readonly log: RunLog;
  /** The original, replayed from its runlog with a trace; its state at the end is the original's. */
  readonly original: ScenarioRunner;
}

/** A later action that played out differently in the variant, or was not carried out. */
export interface WhatIfFlag {
  /** Its place in the original's runlog. */
  index: number;
  t: number;
  text: string;
  kind: 'anders' | 'niet_uitgevoerd';
  /** What it gave in the run and in the variant (log lines and engine events). */
  original: string[];
  variant: string[];
  /** The rhythm when it was carried out, when that differed. */
  context: { original: string; variant: string } | null;
}

/** A chance outcome (a shock, a cardioversion, a conversion) that fell otherwise. */
export interface WhatIfChance {
  t: number;
  original: string | null;
  variant: string | null;
}

export interface WhatIfResult {
  ok: true;
  change: WhatIfChange;
  /** The variant at the end of its window. */
  runner: ScenarioRunner;
  /** The original at its end (the traced replay). */
  original: ScenarioRunner;
  /** The step from which the change can matter. */
  fromStep: number;
  /** Its own end (stabilised, deteriorated, died, time up), or not computed further than the run (beslispunt 2a). */
  end: { kind: 'eigen_einde'; reason: EndReason; t: number } | { kind: 'niet_doorgerekend'; t: number };
  originalEnd: { reason: EndReason; t: number };
  flags: WhatIfFlag[];
  chance: WhatIfChance[];
  /** The first time the rhythm or an arrest differs from the run, or null. */
  rhythmFrom: number | null;
  /** Unknown consequences ("gevolg onbekend") the variant has and the run has not. */
  outOfModel: { t: number; reason: string }[];
  /** Tegenlezing T7: unknown consequences of the run itself (the comparison is with a course outside the model). */
  runOutOfModel: { t: number; reason: string }[];
}

/** Engine events that are chance outcomes. */
const CHANCE_EVENTS = new Set(['schok_succes', 'schok_zonder_succes', 'schok_vf', 'schok_ongesync', 'cardioversie_succes', 'cardioversie_zonder_succes', 'conversie']);

/** Check a finished run (as for rewinding: versions, finished, its replay gives its own hash) and trace it. */
export function prepareWhatIf(scenario: Scenario, log: RunLog): { ok: true; base: WhatIfBase } | RewindRefusal {
  const bad = checkRunlog(scenario, log);
  if (bad) return bad;
  const copy = structuredClone(log);
  const original = new ScenarioRunner(scenario, { ...runnerOpts(copy), trace: true });
  const end = copy.end_step as number;
  playActions(original, copy.actions.map((a, i) => ({ step: a.step, action: a.action, origin: i })), end);
  if (original.status === 'running') original.finish((copy.end_reason as EndReason) ?? 'beëindigd');
  // The same check as before rewinding: the replay gives the stored outcome (else another engine or another course).
  if (original.runlog.outcome_hash !== copy.outcome_hash) return { ok: false, reason: `De replay wijkt af van de opgeslagen uitkomst (${original.runlog.outcome_hash} ≠ ${copy.outcome_hash}); wat als kan niet.` };
  return { ok: true, base: { scenario, log: copy, original } };
}

const runnerOpts = (log: RunLog) => ({ seed: log.seed, layer: log.layer, dt: log.dt, level: log.level, variant: log.variant ?? 0 });

type Planned = { step: number; action: RunnerAction; origin: number };

function playActions(r: ScenarioRunner, actions: Planned[], end: number, onStep?: (r: ScenarioRunner) => void) {
  const byStep = new Map<number, Planned[]>();
  for (const a of actions) byStep.set(a.step, [...(byStep.get(a.step) ?? []), a]);
  onStep?.(r);
  while (r.status === 'running' && r.stepIndex < end) {
    for (const a of byStep.get(r.stepIndex) ?? []) r.act(structuredClone(a.action), a.origin);
    r.step();
    onStep?.(r);
  }
}

const mmss = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

/** Refuse a change that is not one, or that falls outside the run; null when it is valid. */
function checkChange(log: RunLog, c: WhatIfChange, original: ScenarioRunner): string | null {
  const n = log.actions.length;
  if (!Number.isInteger(c.index) || c.index < 0 || c.index >= n) return 'Kies een eigen handeling uit de lijst.';
  const a = log.actions[c.index] as LoggedAction;
  const end = log.end_step as number;
  if (c.kind === 'verplaatsen') {
    if (!Number.isFinite(c.step) || !Number.isInteger(c.step)) return 'Een moment valt op een hele stap.';
    if (c.step < 0) return 'Kies een moment vanaf 0:00.';
    if (c.step >= end) return `Dat moment ligt op of na het einde van de run (${mmss(end * log.dt)}); kies een eerder moment.`;
    if (c.step === a.step) return 'Dat is hetzelfde moment: geen wijziging.';
  }
  if (c.kind === 'dosis') {
    const f = doseField(a.action);
    if (!f) return 'Deze handeling heeft geen dosis.';
    if (!Number.isFinite(c.value)) return 'Geef de dosis als getal.';
    const zeroOk = a.action.type === 'infusion_set';
    if (c.value < 0 || (!zeroOk && c.value === 0)) return zeroOk ? 'Een infuusstand is 0 (stoppen) of meer.' : 'Een dosis is groter dan 0.';
    if (c.value === (a.action as unknown as Record<string, number>)[f]) return 'Dat is dezelfde dosis: geen wijziging.';
    if (a.action.type === 'defibrillate') {
      const offered = shockEnergies(original);
      const max = Math.max(...offered);
      if (!Number.isInteger(c.value) || c.value > max) return `Een schok is een hele joule, tot ${max} J: zoveel biedt de defibrillator in de IC hier (${offered.join(', ')} J).`;
    }
  }
  return null;
}

/** The variant's actions: the original's, with exactly the one change; a moved action after what stood in its new step. */
function variantActions(log: RunLog, c: WhatIfChange): Planned[] {
  const all: Planned[] = log.actions.map((a, i) => ({ step: a.step, action: a.action, origin: i }));
  if (c.kind === 'weglaten') return all.filter((a) => a.origin !== c.index);
  if (c.kind === 'dosis') {
    const f = doseField(log.actions[c.index]!.action) as DoseField;
    return all.map((a) => (a.origin === c.index ? { ...a, action: { ...a.action, [f]: c.value } as RunnerAction } : a));
  }
  const moved = { ...(all[c.index] as Planned), step: c.step };
  const rest = all.filter((a) => a.origin !== c.index);
  // Stable: the moved action is last in the list, so it comes after the actions already in its new step.
  return [...rest, moved].map((a, k) => ({ a, k })).sort((p, q) => p.a.step - q.a.step || p.k - q.k).map(({ a }) => a);
}

const rhythmText = (kind: string, arrest: boolean) => `${rhythmLabel(kind as RhythmKind)}${arrest ? ', circulatiestilstand' : ''}`;

/** Compute one variant of a checked run. `onStep` sees the variant at 0:00 and after every step. */
export function whatIf(base: WhatIfBase, change: WhatIfChange, opts: { onStep?: (r: ScenarioRunner) => void } = {}): WhatIfResult | RewindRefusal {
  const { scenario, log, original } = base;
  const bad = checkChange(log, change, original);
  if (bad) return { ok: false, reason: bad };
  const trace = original.trace!;
  const end = log.end_step as number;
  const actions = variantActions(log, change);
  const runner = new ScenarioRunner(scenario, { ...runnerOpts(log), trace: true, follow: { rngAt: trace.rngAt, actions: trace.actions } });
  playActions(runner, actions, end, opts.onStep);
  const dt = log.dt;
  const old = log.actions[change.index] as LoggedAction;
  const fromStep = change.kind === 'verplaatsen' ? Math.min(change.step, old.step) : old.step;

  // Later actions: what they gave in the run and in the variant (beslispunt 3a). The changed action itself is the change.
  const flags: WhatIfFlag[] = [];
  const vt = runner.trace!;
  log.actions.forEach((a, index) => {
    if (index === change.index) {
      // Tegenlezing T6: a moved action that falls after the variant's own end was not carried out either.
      if (change.kind !== 'weglaten' && !vt.actions[index]) flags.push({ index, t: a.t, text: describeAction(a.action, scenario, scenario.patient.weight_kg), kind: 'niet_uitgevoerd', original: [], variant: [], context: null });
      return;
    }
    if (a.step < fromStep) return;
    const text = describeAction(a.action, scenario, scenario.patient.weight_kg);
    const o = trace.actions[index] as ActionTrace;
    const v = vt.actions[index];
    if (!v) {
      flags.push({ index, t: a.t, text, kind: 'niet_uitgevoerd', original: [...o.log, ...o.events], variant: [], context: null });
      return;
    }
    const og = [...o.log, ...o.events];
    const vg = [...v.log, ...v.events];
    const ctx = o.rhythm !== v.rhythm || o.arrest !== v.arrest ? { original: rhythmText(o.rhythm, o.arrest), variant: rhythmText(v.rhythm, v.arrest) } : null;
    if (ctx || og.join('\n') !== vg.join('\n')) flags.push({ index, t: a.t, text, kind: 'anders', original: og, variant: vg, context: ctx });
  });

  // Chance outcomes that fell otherwise, and the first moment the rhythm differs.
  // Tegenlezing T2: an outcome is the kind of event (its code), not its text: the text names the energy.
  const ev = (r: ScenarioRunner) => r.patient.events.filter((e) => CHANCE_EVENTS.has(e.code)).map((e) => ({ t: e.t, code: e.code, text: e.message }));
  const oe = ev(original);
  const ve = ev(runner);
  const key = (x: { t: number; code: string }) => `${x.t}\u0000${x.code}`;
  const vKeys = new Set(ve.map(key));
  const oKeys = new Set(oe.map(key));
  const times = [...new Set([...oe.filter((x) => !vKeys.has(key(x))), ...ve.filter((x) => !oKeys.has(key(x)))].map((x) => x.t))].sort((p, q) => p - q);
  const chance = times.map((t) => ({ t, original: oe.filter((x) => x.t === t && !vKeys.has(key(x))).map((x) => x.text).join('; ') || null, variant: ve.filter((x) => x.t === t && !oKeys.has(key(x))).map((x) => x.text).join('; ') || null }));
  let rhythmFrom: number | null = null;
  for (let k = 0; k < vt.stateAt.length; k++) {
    if (vt.stateAt[k] !== trace.stateAt[k]) {
      rhythmFrom = k * dt;
      break;
    }
  }

  const seen = new Set(original.outOfModel.map((x) => `${x.t}\u0000${x.reason}`));
  return {
    ok: true,
    change,
    runner,
    original,
    fromStep,
    end: runner.status === 'running' ? { kind: 'niet_doorgerekend', t: runner.t } : { kind: 'eigen_einde', reason: runner.status, t: runner.t },
    originalEnd: { reason: original.status as EndReason, t: original.t },
    flags,
    chance,
    rhythmFrom,
    outOfModel: runner.outOfModel.filter((x) => !seen.has(`${x.t}\u0000${x.reason}`)).map((x) => ({ ...x })),
    runOutOfModel: original.outOfModel.map((x) => ({ ...x })),
  };
}
