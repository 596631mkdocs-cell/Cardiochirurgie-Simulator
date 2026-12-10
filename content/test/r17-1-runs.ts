// Round 17.1 (N1): the runs of the reference, played as in the baseline of round 6b-A.1.
import { sha256Exact } from '../../packages/physio-engine/test/exact';
import type { ScenarioRunner } from '@dsim/scenario';
import { baselineRuns, endFingerprint, fingerprint, playBaselineRun, runKey, VARIANTS, type BaselineRun } from './r6bA1-runs';

/** The patient of the play moment of 2 December (nr. 354) besides the standard patient and the fixed numbers. */
export const R17_VARIANTS = [...VARIANTS, 354];

/** Every case, patient number and example run of the reference. */
export function r17Baseline(): BaselineRun[] {
  const base = baselineRuns().filter((b) => b.variant === 0);
  return R17_VARIANTS.flatMap((variant) => base.map((b) => ({ ...b, variant })));
}

export function* r17Runs(filter?: (b: BaselineRun) => boolean): Generator<{ key: string; b: BaselineRun; run: ScenarioRunner }> {
  for (const b of r17Baseline()) if (!filter || filter(b)) yield { key: runKey(b), b, run: playBaselineRun(b) };
}

/** What N1 compares: the outcome hash (from t = 0), the fingerprint and the runlog without its wall-clock time. */
export function r17Entry(r: ScenarioRunner): { outcome_hash: string | null; fingerprint: string; eind: string; runlog: string } {
  const { created: _created, ...log } = r.runlog;
  return { outcome_hash: r.runlog.outcome_hash, fingerprint: fingerprint(r), eind: endFingerprint(r), runlog: sha256Exact(log) };
}
