// Round 6b-A.1: moving the model coefficients from the engine to the register leaves the behaviour exactly equal.
// M1 the baseline is complete; M2 the outcome of every case, patient number and example run equals the baseline, and
// the stored runlogs replay identically; M7 every new parameter has an assumption. See docs/rondes/ronde-6b-A.md.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { replay, type RunLog } from '@dsim/scenario';
import { RUN_SCRIPTS, SCENARIOS, scenarioById } from '../index';
import nulmeting from './reference/r6bA1-nulmeting.json';
// Since 6b-A.2 the outcome is compared with the latest baseline (after 6b-A.2); M1 still checks the first one.
import laatste from './reference/r6bA3-nulmeting.json';
import { NEW_PARAMETERS } from '../../packages/physio-engine/test/r6bA1-parameters';
import { baselineRuns, endFingerprint, fingerprint, playBaselineRun, runKey, VARIANTS } from './r6bA1-runs';
import { R17_3_VRIJGESTELD } from './r17-3-vrij';

/**
 * Give the Vitest worker a macrotask turn between the many synchronous tests. Without it the worker's RPC to the main
 * process times out ("Timeout calling onTaskUpdate") although every test passes.
 */
const yieldToWorker = () => new Promise((r) => setTimeout(r, 0));

const stored = nulmeting as unknown as {
  commit: string;
  runs: Record<string, { outcome_hash: string | null; fingerprint: string; eind: string }>;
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

const latest = laatste as unknown as typeof stored;

describe('ronde 6b-A.1 · M2 uitkomst exact gelijk aan de laatste nulmeting (na 6b-A.3)', () => {
  // One test per case and patient number: short synchronous tests keep the Vitest worker responsive.
  for (const s of SCENARIOS) for (const v of VARIANTS) {
    it(`uitkomsthash gelijk aan de nulmeting: ${s.id} nr. ${v}`, async () => {
      await yieldToWorker();
      // Round 17.3a (beslispunt 5a) changes every K6 run (own escape rate, K6 0.9.0); ronde17-3 N1 checks K6 instead.
      for (const b of baselineRuns().filter((x) => x.scenario === s.id && x.variant === v && !R17_3_VRIJGESTELD(x))) {
        const r = playBaselineRun(b);
        const k = runKey(b);
        expect(r.runlog.outcome_hash, k).toBe(latest.runs[k]?.outcome_hash);
        expect(fingerprint(r), k).toBe(latest.runs[k]?.fingerprint);
        expect(endFingerprint(r), k).toBe(latest.runs[k]?.eind);
      }
    });
  }

  // K6: see above (17.3a); its stored runlogs belong to K6 0.8.0.
  for (const [k, log] of Object.entries(latest.runlogs).filter(([, l]) => l.scenario_id !== 'K6')) {
    it(`replay van de nulmeting is identiek: ${k}`, async () => {
      await yieldToWorker();
      const rep = replay(scenarioById(log.scenario_id) as NonNullable<ReturnType<typeof scenarioById>>, JSON.parse(JSON.stringify(log)) as RunLog);
      expect(rep.identical, k).toBe(true);
      expect(endFingerprint(rep.runner), k).toBe(latest.runs[k]?.eind);
    });
  }
});

describe('ronde 6b-A.1 · M7 zichtbaar en uitlegbaar', () => {
  it('elke nieuwe parameter wordt genoemd in een aanname A400–A599', () => {
    const text = readFileSync(new URL('../../docs/assumptions.md', import.meta.url), 'utf8');
    const own = text.split(/\n(?=- \*\*A)/).filter((b) => /^- \*\*A(4\d\d|5\d\d)\*\*/.test(b)).join('\n');
    for (const id of Object.values(NEW_PARAMETERS).flat()) expect(own, id).toContain(`\`${id}\``);
  });
});
