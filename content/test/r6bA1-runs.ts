// Round 6b-A.1: scenario baseline ("nulmeting"). For every case, the standard patient and the 12 fixed patient
// numbers of round 6, without treatment and with each example run: the outcome hash of the runner and a stronger
// fingerprint over everything a learner sees (final snapshot, all results, the whole log with alarms and exam text).
import { createHash } from 'node:crypto';
import { playScript, ScenarioRunner, type RunnerAction } from '@dsim/scenario';
import { RUN_SCRIPTS, SCENARIOS } from '../index';

export const VARIANTS = [0, 1, 98, 195, 292, 389, 486, 583, 680, 777, 874, 971, 1068];

export interface BaselineRun {
  scenario: string;
  variant: number;
  /** 'geen' (no treatment) or the id of an example run in content/runs/scripts.json. */
  play: string;
}

export function baselineRuns(): BaselineRun[] {
  const out: BaselineRun[] = [];
  for (const s of SCENARIOS) {
    const plays = ['geen', ...RUN_SCRIPTS.filter((x) => x.scenario === s.id).map((x) => x.id)];
    for (const variant of VARIANTS) for (const play of plays) out.push({ scenario: s.id, variant, play });
  }
  return out;
}

export const runKey = (b: BaselineRun) => `${b.scenario}#${b.variant}:${b.play}`;

/** Play one run as playScript does; `watch` (round 6b-A.2) sees the runner after every step. */
export function playBaselineRun(b: BaselineRun, watch?: (r: ScenarioRunner) => void): ScenarioRunner {
  const s = SCENARIOS.find((x) => x.id === b.scenario);
  if (!s) throw new Error(`onbekende casus ${b.scenario}`);
  const actions = b.play === 'geen' ? [] : ((RUN_SCRIPTS.find((x) => x.id === b.play) as { actions: { t: number; action: RunnerAction }[] }).actions);
  if (!watch) return playScript(s, actions, { variant: b.variant });
  // The same loop as playScript, with a look after every step.
  const r = new ScenarioRunner(s, { variant: b.variant });
  const max = s.end_conditions.time_limit_s + 3600;
  while (r.status === 'running' && r.t < max) {
    for (const a of actions) if (Math.abs(a.t - r.t) < r.runlog.dt / 2) r.act(a.action);
    r.step();
    watch(r);
  }
  if (r.status === 'running') r.finish('beëindigd');
  return r;
}

export function fingerprint(r: ScenarioRunner): string {
  return createHash('sha256').update(JSON.stringify({ outcome: r.runlog.outcome_hash, snap: r.snap, labs: r.labs, log: r.log, status: r.status })).digest('hex');
}
