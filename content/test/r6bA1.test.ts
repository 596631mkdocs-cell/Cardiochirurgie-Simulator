// Round 6b-A.1: moving the model coefficients from the engine to the register leaves the behaviour exactly equal.
// M1 the baseline is complete; M2 the outcome of every case, patient number and example run equals the baseline, and
// the stored runlogs replay identically. See docs/rondes/ronde-6b-A.md.
import { describe, expect, it } from 'vitest';
import { replay, type RunLog } from '@dsim/scenario';
import { RUN_SCRIPTS, SCENARIOS, scenarioById } from '../index';
import nulmeting from './reference/r6bA1-nulmeting.json';
import { baselineRuns, fingerprint, playBaselineRun, runKey, VARIANTS } from './r6bA1-runs';

/**
 * Give the Vitest worker a macrotask turn between the many synchronous tests. Without it the worker's RPC to the main
 * process times out ("Timeout calling onTaskUpdate") although every test passes.
 */
const yieldToWorker = () => new Promise((r) => setTimeout(r, 0));

const stored = nulmeting as unknown as {
  commit: string;
  runs: Record<string, { outcome_hash: string | null; fingerprint: string }>;
  runlogs: Record<string, RunLog>;
};

describe('ronde 6b-A.1 · M1 nulmeting', () => {
  it('nulmeting bevat alle casussen, nummers en voorbeeldruns', () => {
    expect(stored.commit).toMatch(/^[0-9a-f]{40}$/);
    const keys = baselineRuns().map(runKey);
    expect(Object.keys(stored.runs).sort()).toEqual([...keys].sort());
    expect(keys.length).toBe(SCENARIOS.length * VARIANTS.length + RUN_SCRIPTS.length * VARIANTS.length);
    for (const k of keys) expect(stored.runs[k]?.outcome_hash, k).toBeTruthy();
    expect(Object.keys(stored.runlogs).length).toBe(SCENARIOS.length + RUN_SCRIPTS.length);
  });
});

describe('ronde 6b-A.1 · M2 uitkomst exact gelijk aan de nulmeting', () => {
  // One test per case and patient number: short synchronous tests keep the Vitest worker responsive.
  for (const s of SCENARIOS) for (const v of VARIANTS) {
    it(`uitkomsthash gelijk aan de nulmeting: ${s.id} nr. ${v}`, async () => {
      await yieldToWorker();
      for (const b of baselineRuns().filter((x) => x.scenario === s.id && x.variant === v)) {
        const r = playBaselineRun(b);
        const k = runKey(b);
        expect(r.runlog.outcome_hash, k).toBe(stored.runs[k]?.outcome_hash);
        expect(fingerprint(r), k).toBe(stored.runs[k]?.fingerprint);
      }
    });
  }

  for (const [k, log] of Object.entries(stored.runlogs)) {
    it(`replay van de nulmeting is identiek: ${k}`, async () => {
      await yieldToWorker();
      const rep = replay(scenarioById(log.scenario_id) as NonNullable<ReturnType<typeof scenarioById>>, JSON.parse(JSON.stringify(log)) as RunLog);
      expect(rep.identical, k).toBe(true);
      expect(fingerprint(rep.runner), k).toBe(stored.runs[k]?.fingerprint);
    });
  }
});
