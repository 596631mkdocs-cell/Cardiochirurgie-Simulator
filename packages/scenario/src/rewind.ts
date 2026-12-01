import { ENGINE_VERSION } from '@dsim/physio-engine';
import { replay, ScenarioRunner, type RunLog, type RunnerAction } from './runner';
import type { Scenario } from './schema';

/**
 * Round 8c.1: set a finished run back to a chosen moment. The moment is step k: the state after k steps, before the
 * actions of step k. Rewinding plays the run again from 0:00 with its own seed, patient, level and dt and only the
 * actions of the steps before k; no intermediate state is stored, so the result is exact by construction. What the
 * learner did at step k and later falls away (beslispunt 1a).
 */
export type RewindRefusal = { ok: false; reason: string };

/** A finished run that was checked once and can be set back to any of its moments. */
export interface RewindSource {
  readonly scenario: Scenario;
  /** A private copy of the runlog: later changes to the caller's runlog do not reach it. */
  readonly log: RunLog;
}

/** Structural: a time in seconds that lands within this of a step boundary counts as that step (floating point). */
const STEP_EPS = 1e-9;

/** The step of a moment given in seconds; a time between two steps goes to the step before it. */
export function stepAt(t: number, dt: number): number {
  return Math.floor(t / dt + STEP_EPS);
}

/** Same scenario, same versions, finished, with an outcome hash: null when so, else the reason (no replay yet). */
export function checkRunlog(scenario: Scenario, log: RunLog): RewindRefusal | null {
  if (log.scenario_id !== scenario.id) return { ok: false, reason: `Dit runlog hoort bij scenario ${log.scenario_id}, niet bij scenario ${scenario.id}.` };
  if (log.scenario_version !== scenario.version) return { ok: false, reason: `Dit runlog hoort bij scenarioversie ${log.scenario_version}; de app heeft ${scenario.version}. Exact terugzetten kan alleen met dezelfde versie.` };
  if (log.engine_version !== ENGINE_VERSION) return { ok: false, reason: `Dit runlog is gemaakt met engineversie ${log.engine_version}; de app heeft ${ENGINE_VERSION}. Exact terugzetten kan alleen met dezelfde versie.` };
  if (log.end_step === null) return { ok: false, reason: 'Deze run is niet afgerond; beëindig hem eerst.' };
  if (!log.outcome_hash) return { ok: false, reason: 'Deze run heeft geen uitkomsthash; niet te controleren of terugzetten exact is.' };
  return null;
}

/** Checks a finished run once: same scenario, same versions, finished, and its replay gives its own outcome hash. */
export function prepareRewind(scenario: Scenario, log: RunLog): { ok: true; source: RewindSource } | RewindRefusal {
  const bad = checkRunlog(scenario, log);
  if (bad) return bad;
  const copy = structuredClone(log);
  const rep = replay(scenario, structuredClone(copy));
  if (!rep.identical) return { ok: false, reason: `De replay wijkt af van de opgeslagen uitkomst (${rep.hash} ≠ ${log.outcome_hash}); exact terugzetten kan niet.` };
  return { ok: true, source: { scenario, log: copy } };
}

/**
 * The runner at the start of step `step` of a checked run, ready to be played on. `onStep` sees the runner at 0:00 and
 * after every step (for screen state the original took along the way, such as the urimeter's hour).
 */
export function rewindTo(source: RewindSource, step: number, opts: { onStep?: (r: ScenarioRunner) => void } = {}): { ok: true; runner: ScenarioRunner } | RewindRefusal {
  const { scenario, log } = source;
  const end = log.end_step as number;
  if (!Number.isFinite(step) || step < 0) return { ok: false, reason: 'Kies een moment vanaf 0:00.' };
  if (!Number.isInteger(step)) return { ok: false, reason: 'Een moment valt op een hele stap.' };
  if (step >= end) return { ok: false, reason: 'Dat moment ligt op of na het einde van de run; kies een eerder moment.' };
  const r = new ScenarioRunner(scenario, { seed: log.seed, layer: log.layer, dt: log.dt, level: log.level, variant: log.variant ?? 0 });
  const byStep = new Map<number, RunnerAction[]>();
  for (const a of log.actions) if (a.step < step) byStep.set(a.step, [...(byStep.get(a.step) ?? []), structuredClone(a.action)]);
  opts.onStep?.(r);
  while (r.status === 'running' && r.stepIndex < step) {
    for (const a of byStep.get(r.stepIndex) ?? []) r.act(a);
    r.step();
    opts.onStep?.(r);
  }
  // The original ran on past this step, so the copy has not ended either (the replay check guarantees it).
  if (r.status !== 'running' || r.stepIndex !== step) return { ok: false, reason: 'Terugzetten liep anders dan het origineel; exact terugzetten kan niet.' };
  r.runlog.teruggezet = { outcome_hash: log.outcome_hash as string, stap: step };
  return { ok: true, runner: r };
}

/** Check and set back in one call. */
export function rewind(scenario: Scenario, log: RunLog, step: number): { ok: true; runner: ScenarioRunner } | RewindRefusal {
  const prep = prepareRewind(scenario, log);
  return prep.ok ? rewindTo(prep.source, step) : prep;
}
