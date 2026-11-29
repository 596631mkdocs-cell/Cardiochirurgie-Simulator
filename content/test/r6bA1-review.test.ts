// Review R6b-A.1 (issue #7), scenario side. Each finding first as a failing test, then the fix.
import { describe, expect, it } from 'vitest';
import { ScenarioRunner, ScenarioSchema, type Scenario } from '@dsim/scenario';
import { scenarioById } from '../index';

/** A copy of a case with one parameter override, parsed through the scenario schema as an author would load it. */
function withOverride(id: string, param: string, value: number): Scenario {
  const c = JSON.parse(JSON.stringify(scenarioById(id))) as Scenario;
  c.population_profile.parameter_overrides = { ...c.population_profile.parameter_overrides, [param]: value };
  return ScenarioSchema.parse(c);
}

describe('review R6b-A.1 · B1 een deler uit het register moet positief zijn', () => {
  const cpr = (r: ScenarioRunner) => {
    r.act({ type: 'rhythm', kind: 'vf', pulseless: true });
    r.step();
    r.act({ type: 'cpr', on: true });
    r.step();
    return r.snap;
  };

  for (const v of [0, -1]) {
    it(`arrest.cpr_pp_systemic_to_pa = ${v} geeft bij de start een fout met het parameter-id`, () => {
      expect(() => new ScenarioRunner(withOverride('V8', 'arrest.cpr_pp_systemic_to_pa', v))).toThrow(/arrest\.cpr_pp_systemic_to_pa/);
    });
    it(`rhythm.af_deficit_ref_rate = ${v} geeft bij de start een fout met het parameter-id`, () => {
      expect(() => new ScenarioRunner(withOverride('V8', 'rhythm.af_deficit_ref_rate', v))).toThrow(/rhythm\.af_deficit_ref_rate/);
    });
  }

  it('bij 2, 3 en 5 blijven de drukken in de longslagader eindig; 3 geeft het oorspronkelijke beloop', () => {
    for (const v of [2, 3, 5]) {
      const s = cpr(new ScenarioRunner(withOverride('V8', 'arrest.cpr_pp_systemic_to_pa', v)));
      expect(Number.isFinite(s.spap) && Number.isFinite(s.dpap), `${v}`).toBe(true);
    }
    const three = cpr(new ScenarioRunner(withOverride('V8', 'arrest.cpr_pp_systemic_to_pa', 3)));
    const standard = cpr(new ScenarioRunner(scenarioById('V8') as Scenario));
    expect(Object.is(three.spap, standard.spap) && Object.is(three.dpap, standard.dpap)).toBe(true);
  });
});
