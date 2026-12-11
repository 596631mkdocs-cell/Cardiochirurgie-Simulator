// Round 6b-A.2 (docs/rondes/ronde-6b-A.md), scenario side. N5 V7 rewarms passively and an action takes over;
// N7 only the expected runs differ from the 6b-A.1 baseline; N9 every new value has an assumption.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ScenarioRunner, ScenarioSchema, type Scenario } from '@dsim/scenario';
import { NEW_IDS_6BA2 } from '../../packages/physio-engine/test/r6bA2-ids';
import { SCENARIOS, scenarioById } from '../index';
import nulmeting from './reference/r6bA1-nulmeting.json';
import laatste from './reference/r6bA2-nulmeting.json';
import { baselineRuns, fingerprint, playBaselineRun, runKey, VARIANTS } from './r6bA1-runs';
import { R17_3_VRIJGESTELD } from './r17-3-vrij';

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
  // Review R6b-A.2 (B4): the runs that may change are fixed in advance, by case and play, from what 6b-A.2 changes:
  // the reflex limit of infants (K1, K7: every run; K6: the good run, the only one where the pressure rises above the
  // set point), passive rewarming (V7: every run) and amiodarone in sinus rhythm (V5-goed). The run itself no longer
  // decides: before, a DDD block or amiodarone in the output exempted it.
  const MAY_CHANGE = (b: { scenario: string; play: string }) => ['K1', 'K7', 'V7'].includes(b.scenario) || b.play === 'K6-goed' || b.play === 'V5-goed';
  // Round 6b-A.3 changes every V6 run (the hypoxic breathing pattern); its own test (H8) compares V6 with the r6bA2
  // baseline. Here V6 is no longer replayed; the file comparison below still covers 6b-A.2.
  // Round 17.3a (beslispunt 5a) gives K6 its own escape rate: every K6 run changes; ronde17-3 N1 checks K6 instead.
  const LATER = (b: { scenario: string; play: string }) => b.scenario === 'V6' || R17_3_VRIJGESTELD(b);
  for (const s of SCENARIOS) for (const v of VARIANTS) {
    if (baselineRuns().filter((x) => x.scenario === s.id && x.variant === v).every((x) => MAY_CHANGE(x) || LATER(x))) continue;
    it(`alleen de verwachte runs veranderen: ${s.id} nr. ${v}`, async () => {
      await yieldToWorker();
      for (const b of baselineRuns().filter((x) => x.scenario === s.id && x.variant === v && !MAY_CHANGE(x) && !LATER(x))) {
        const r = playBaselineRun(b);
        expect(fingerprint(r), runKey(b)).toBe(stored.runs[runKey(b)]?.fingerprint);
      }
    });
  }

  it('de vrijgestelde runs zijn precies de runs die in de nulmetingen veranderen', () => {
    const after = laatste as unknown as { runs: Record<string, { fingerprint: string }> };
    const changed = Object.keys(stored.runs).filter((k) => stored.runs[k]?.fingerprint !== after.runs[k]?.fingerprint).sort();
    const exempt = baselineRuns().filter(MAY_CHANGE).map(runKey).sort();
    // Exactly: every changed run is exempted, and every exempted run changed (the list is no wider than needed).
    expect(changed).toEqual(exempt);
  });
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

describe('review R6b-A.2 · B5 de snelheid van passief opwarmen moet positief zijn', () => {
  const v7With = (v: number) => {
    const c = JSON.parse(JSON.stringify(scenarioById('V7'))) as Scenario;
    c.population_profile.parameter_overrides = { ...c.population_profile.parameter_overrides, 'temp.passive_rewarm_c_per_h': v };
    return ScenarioSchema.parse(c);
  };
  it('een negatieve snelheid of nul geeft bij de start een fout met het id (opwarmen uitzetten doet de casus door het doel weg te laten)', () => {
    for (const v of [-0.5, 0]) expect(() => new ScenarioRunner(v7With(v)), `${v}`).toThrow(/temp\.passive_rewarm_c_per_h/);
  });
  it('met een positieve snelheid begint V7 op de aankomsttemperatuur', () => {
    const r = new ScenarioRunner(v7With(0.25));
    expect(r.patient.out.temp).toBeCloseTo(35.6, 9);
  });
});
