// Round 6b-A.2 (docs/rondes/ronde-6b-A.md), scenario side. N5 V7 rewarms passively and an action takes over;
// N7 only the expected runs differ from the 6b-A.1 baseline; N9 every new value has an assumption.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ScenarioRunner, ScenarioSchema, type Scenario } from '@dsim/scenario';
import { NEW_IDS_6BA2 } from '../../packages/physio-engine/test/r6bA2-ids';
import { SCENARIOS, scenarioById } from '../index';
import nulmeting from './reference/r6bA1-nulmeting.json';
import { baselineRuns, fingerprint, playBaselineRun, runKey, VARIANTS } from './r6bA1-runs';

const yieldToWorker = () => new Promise((r) => setTimeout(r, 0));
const stored = nulmeting as unknown as { runs: Record<string, { outcome_hash: string | null; fingerprint: string }> };

/** A run that does not end on its own (time limit, stabilised), to follow the temperature. */
const free = (s: Scenario) => new ScenarioRunner({ ...s, mdo: undefined, timeline: [], end_conditions: { ...s.end_conditions, time_limit_s: 1e6, stabilized: { ...s.end_conditions.stabilized, hold_s: 1e9 } } });

describe('ronde 6b-A.2 · N5 V7 warmt passief op', () => {
  const v7 = scenarioById('V7') as Scenario;

  it('V7 warmt passief op met de snelheid uit het register tot het doel van de casus', () => {
    const r = free(v7);
    const t0 = r.patient.out.temp;
    const rate = r.patient.p.adv.temp.passiveRewarmCPerH;
    const target = v7.patient.initial.passiveRewarmToC as number;
    expect(t0).toBeCloseTo(35.6, 9);
    expect(target).toBeGreaterThan(t0);
    r.runFor(3600);
    expect(r.patient.out.temp).toBeCloseTo(t0 + rate, 6);
    r.runFor(((target - t0) / rate) * 3600);
    expect(r.patient.out.temp).toBeCloseTo(target, 6);
    r.runFor(3600);
    expect(r.patient.out.temp).toBeCloseTo(target, 6);
  });

  it('een actieve opwarm- of koelhandeling neemt het over', () => {
    const r = free(v7);
    r.runFor(600);
    r.act({ type: 'cooling', targetC: 37 });
    r.runFor(r.patient.p.adv.temp.targetRampS + 120);
    expect(r.patient.out.temp).toBeCloseTo(37, 6);
    r.runFor(3600);
    expect(r.patient.out.temp).toBeCloseTo(37, 6);
  });

  it('het verhaal en de temperatuur bij aankomst passen bij elkaar; de andere casussen warmen niet vanzelf op', () => {
    expect(v7.patient.story).toMatch(/[Oo]pwarmend/);
    for (const s of SCENARIOS.filter((x) => x.id !== 'V7')) expect(s.patient.initial.passiveRewarmToC, s.id).toBeUndefined();
  });
});

describe('ronde 6b-A.2 · N7 alleen de verwachte runs veranderen', () => {
  // Children (reflex limit), V5-goed (amiodarone in sinus rhythm) and V7 (passive rewarming); plus every run in which
  // the DDD block or amiodarone occurs, which the test detects itself.
  const EXPECTED_SCENARIOS = new Set(['K1', 'K6', 'K7', 'V7']);
  const EXPECTED_RUNS = new Set(['V5-goed']);
  for (const s of SCENARIOS.filter((x) => !EXPECTED_SCENARIOS.has(x.id))) for (const v of VARIANTS) {
    it(`alleen de verwachte runs veranderen: ${s.id} nr. ${v}`, async () => {
      await yieldToWorker();
      for (const b of baselineRuns().filter((x) => x.scenario === s.id && x.variant === v)) {
        let touched = EXPECTED_RUNS.has(b.play);
        const r = playBaselineRun(b, (x) => {
          if (x.snap.pacingBlock || x.patient.drugs.amiodaron.ce > 0) touched = true;
        });
        if (touched) continue;
        expect(fingerprint(r), runKey(b)).toBe(stored.runs[runKey(b)]?.fingerprint);
      }
    });
  }
});

describe('ronde 6b-A.2 · N9 elke nieuwe waarde in een aanname', () => {
  it('elke waarde in een aanname A409–A599', () => {
    const text = readFileSync(new URL('../../docs/assumptions.md', import.meta.url), 'utf8');
    const own = text.split(/\n(?=- \*\*A)/).filter((b) => /^- \*\*A(409|41\d|4[2-9]\d|5\d\d)\*\*/.test(b)).join('\n');
    for (const id of NEW_IDS_6BA2) expect(own, id).toContain(`\`${id}\``);
  });
});

describe('ronde 6b-A.2 · een nieuwe deler moet positief zijn (zoals review R6b-A.1, B1)', () => {
  it('pacing.ddd_tarp_ms = 0 of negatief geeft bij de start een fout met het parameter-id', () => {
    for (const v of [0, -270]) {
      const c = JSON.parse(JSON.stringify(scenarioById('K6'))) as Scenario;
      c.population_profile.parameter_overrides = { ...c.population_profile.parameter_overrides, 'pacing.ddd_tarp_ms': v };
      expect(() => new ScenarioRunner(ScenarioSchema.parse(c)), `${v}`).toThrow(/pacing\.ddd_tarp_ms/);
    }
  });
});
