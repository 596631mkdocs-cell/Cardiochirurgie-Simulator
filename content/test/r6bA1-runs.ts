// Round 6b-A.1: scenario baseline ("nulmeting"). For every case, the standard patient and the 12 fixed patient
// numbers of round 6, without treatment and with each example run: the outcome hash of the runner and a fingerprint.
// The fingerprint covers (review R6b-A.1, M2 and B3, with exact numbers): the outcome hash, the final snapshot, all
// results (labs, echo, exam), the whole log (with alarm messages and exam text), the end status, and per step the
// monitor display and the alarm state. It does not cover what the screen draws from these (curves, layout).
import { createHash } from 'node:crypto';
import { ScenarioRunner, type RunnerAction } from '@dsim/scenario';
import { exactJson, sha256Exact } from '../../packages/physio-engine/test/exact';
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

/** Hash of the monitor display and the alarm state after every step of a run (see `fingerprint`). */
const monitorHash = new WeakMap<ScenarioRunner, string>();

/**
 * Play one run with the same loop as playScript, and hash the monitor display and alarm state after every step.
 * `watch` sees the runner after every step.
 */
export function playBaselineRun(b: BaselineRun, watch?: (r: ScenarioRunner) => void): ScenarioRunner {
  const s = SCENARIOS.find((x) => x.id === b.scenario);
  if (!s) throw new Error(`onbekende casus ${b.scenario}`);
  const actions = b.play === 'geen' ? [] : ((RUN_SCRIPTS.find((x) => x.id === b.play) as { actions: { t: number; action: RunnerAction }[] }).actions);
  const r = new ScenarioRunner(s, { variant: b.variant });
  const h = createHash('sha256');
  const max = s.end_conditions.time_limit_s + 3600;
  while (r.status === 'running' && r.t < max) {
    for (const a of actions) if (Math.abs(a.t - r.t) < r.runlog.dt / 2) r.act(a.action);
    r.step();
    h.update(exactJson({ t: r.t, display: r.display, alarms: r.alarms }));
    watch?.(r);
  }
  if (r.status === 'running') r.finish('beëindigd');
  monitorHash.set(r, h.digest('hex'));
  return r;
}

/** The end state only: outcome hash, final snapshot, results, log and status (for a replay through `replay()`). */
export function endFingerprint(r: ScenarioRunner): string {
  return sha256Exact({ outcome: r.runlog.outcome_hash, snap: r.snap, labs: r.labs, log: r.log, status: r.status });
}

/** The end state plus the monitor display and alarm state of every step (only for a run played by playBaselineRun). */
export function fingerprint(r: ScenarioRunner): string {
  const monitor = monitorHash.get(r);
  if (!monitor) throw new Error('fingerprint: speel de run met playBaselineRun');
  return sha256Exact({ end: endFingerprint(r), monitor });
}
