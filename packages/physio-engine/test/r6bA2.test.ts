// Round 6b-A.2 (docs/rondes/ronde-6b-A.md), engine side: the four effects that fell the wrong way.
// N1 amiodarone slows the sinus rate; N3 an adrenaline bolus speeds up the heart of an infant in the first minutes
// (the reflex slowing in infants has its own, smaller limit: baro.a_hr_down);
// N4 DDD above the upper rate: pacemaker Wenckebach and 2:1; N7 what is not touched stays bit for bit equal to the
// 6b-A.1 baseline; N9 new values are placeholders without an invented source.
import { describe, expect, it } from 'vitest';
import { defaultRegister, type Population } from '@dsim/parameters';
import { drugEffects, ecgKey, readMonitorParams, rhythmEffect, snapshot, step, type EngineAction, type InitialConditions, type PatientState } from '../src';
import { makePatient } from './helpers';
import { NEW_IDS_6BA2 } from './r6bA2-ids';
import { baselineCases, runBaselineCase } from './r6bA1-cases';
import nulmeting from './reference/r6bA1-nulmeting.json';

type Act = { t: number; a: EngineAction };
function runWith(o: { population?: Population; overrides?: Record<string, number>; initial?: InitialConditions; seconds: number; actions?: (p: PatientState) => Act[] }): PatientState {
  let s = makePatient({ population: o.population ?? 'volwassene', layer: 'L5', overrides: o.overrides, initial: o.initial });
  const acts = o.actions?.(s) ?? [];
  for (let i = 0; i < o.seconds; i++) s = step(s, 1, acts.filter((x) => x.t === i).map((x) => x.a));
  return s;
}
const hrAt = (o: Parameters<typeof runWith>[0]) => snapshot(runWith(o)).hr;


describe('ronde 6b-A.2 · N3 bij volwassene en kind is de vertragende grens gelijk aan de versnellende', () => {
  it('baro.a_hr_down is gelijk aan baro.a_hr buiten neonaat en zuigeling, en kleiner bij die twee', () => {
    const reg = defaultRegister();
    const row = (id: string, pop: string) => reg.byId.get(id)?.find((r) => r.population === pop)?.value;
    for (const pop of ['kind', 'volwassene']) expect(row('baro.a_hr_down', pop), pop).toBe(row('baro.a_hr', pop));
    for (const pop of ['neonaat', 'zuigeling']) expect(row('baro.a_hr_down', pop) as number, pop).toBeLessThan(row('baro.a_hr', pop) as number);
  });
});

describe('ronde 6b-A.2 · N1 amiodaron vertraagt in sinusritme', () => {
  for (const population of ['volwassene', 'kind'] as Population[]) {
    it(`amiodaron vertraagt de sinusfrequentie: ${population}`, () => {
      const amio: (p: PatientState) => Act[] = () => [{ t: 0, a: { type: 'drug_bolus', drug: 'amiodaron', dose: 5 } }];
      const without = snapshot(runWith({ population, seconds: 900 }));
      const withAmio = snapshot(runWith({ population, seconds: 900, actions: amio }));
      expect(withAmio.hr / without.hr).toBeGreaterThanOrEqual(0.85);
      expect(withAmio.hr / without.hr).toBeLessThanOrEqual(0.95);
      expect(withAmio.map).toBeLessThan(without.map);
    });
  }

  it('bij AF en JET verandert het bestaande effect niet: amiodaron raakt alleen de sinusknoop', () => {
    const p = makePatient({ layer: 'L5' });
    const drugs = { ...p.drugs, amiodaron: { ...p.drugs.amiodaron, ce: 5 } };
    const fx = drugEffects(drugs, p.p, 1);
    // The general chronotropic factor (used for AF, JET and escape rhythms) is untouched; the sinus node slows.
    expect(fx.hr).toBe(1);
    expect(fx.sinus).toBeLessThan(1);
    expect(fx.antiarrhythmic).toBeGreaterThan(0);
  });
});

describe('ronde 6b-A.2 · N3 adrenalinebolus versnelt in de eerste minuut, elke leeftijd', () => {
  // The dose of the round-4 probe: the middle of the usual range (low and high bolus dose).
  const dose = (p: PatientState) => (p.p.drugs.adrenaline_bolus.doseLow + p.p.drugs.adrenaline_bolus.doseHigh) / 2;
  const bolus = (p: PatientState): Act[] => [{ t: 60, a: { type: 'drug_bolus', drug: 'adrenaline_bolus', dose: dose(p) } }];
  const low = (p: PatientState): Act[] => [{ t: 60, a: { type: 'drug_bolus', drug: 'adrenaline_bolus', dose: p.p.drugs.adrenaline_bolus.doseLow } }];
  const TIMES = [70, 90, 120, 180, 300];
  for (const population of ['neonaat', 'zuigeling', 'kind', 'volwassene'] as Population[]) {
    it(`adrenalinebolus (lage dosis) versnelt in de eerste minuten: ${population}`, () => {
      for (const t of TIMES) expect(hrAt({ population, seconds: t, actions: low }), `${population} ${t} s`).toBeGreaterThan(hrAt({ population, seconds: t }));
    });
  }
  // The middle dose of the round-4 probe gave a falling rate in the infant (V52).
  for (const population of ['neonaat', 'zuigeling'] as Population[]) {
    it(`adrenalinebolus (middendosis) versnelt in de eerste minuten: ${population}`, () => {
      for (const t of TIMES) expect(hrAt({ population, seconds: t, actions: bolus }), `${population} ${t} s`).toBeGreaterThan(hrAt({ population, seconds: t }));
    });
  }

  it('adrenalinebolus versnelt ook bij een zuigeling met AV-blok, DDD 100 en de infusies van K6', () => {
    // K6 runs adrenaline, milrinone and morphine: on top of a running adrenaline infusion the bolus mostly raises the
    // pressure, and the reflex slowing used to win (round-4 probe: -4/min in the first minute).
    const initial: InitialConditions = { pacingWires: true, sternotomy: true, rhythm: { kind: 'avb3' }, infusions: { adrenaline: 0.03, milrinon: 0.5, morfine: 20 } };
    const ddd = (p: PatientState): Act[] => [{ t: 0, a: { type: 'pacing_set', mode: 'DDD', rate: 100 } }];
    const both = (p: PatientState): Act[] => [...ddd(p), ...bolus(p)];
    for (const t of TIMES) expect(hrAt({ population: 'zuigeling', initial, seconds: t, actions: both }), `${t} s`).toBeGreaterThan(hrAt({ population: 'zuigeling', initial, seconds: t, actions: ddd }));
  });

  it('de versnellende reflex blijft gelijk: bij 15 % bloedverlies verandert de frequentie na 10 minuten minder dan 1 %', () => {
    const loss = (p: PatientState): Act[] => [
      { t: 0, a: { type: 'perturb', target: 'volume_loss_ml_min', value: (0.15 * p.k.bv0) / 10, rampS: 0 } },
      { t: 600, a: { type: 'perturb', target: 'volume_loss_ml_min', value: 0, rampS: 0 } },
    ];
    const now = hrAt({ population: 'zuigeling', seconds: 1200, actions: loss });
    const before = hrAt({ population: 'zuigeling', seconds: 1200, actions: loss, overrides: { 'baro.a_hr_down': 0.4 } });
    expect(Math.abs(now / before - 1)).toBeLessThan(0.01);
  });
});

describe('ronde 6b-A.2 · N4 DDD boven de bovengrens', () => {
  const dddPatient = () => runWith({ population: 'zuigeling', initial: { pacingWires: true, sternotomy: true, rhythm: { kind: 'avb3' } }, seconds: 5, actions: () => [{ t: 0, a: { type: 'pacing_set', mode: 'DDD', rate: 100 } }] });

  it('DDD volgt tot de bovengrens, daarboven Wenckebach en 2:1', () => {
    const s = dddPatient();
    const r = s.p.adv.rhythm;
    const upper = r.dddUpper;
    const twoToOne = 60000 / r.dddTarpMs;
    expect(twoToOne).toBeGreaterThan(upper);
    const at = (sinus: number) => rhythmEffect(s, sinus, 1, 0, s.p.temp0);
    // Up to the upper rate: 1:1 tracking with full AV synchrony, as before.
    expect(at(upper - 10)).toMatchObject({ hr: upper - 10, svFactor: 1, paced: true });
    expect(at(upper - 10).pacingBlock).toBeUndefined();
    // Between the upper rate and the 2:1 point: Wenckebach, the ventricles stay at the upper rate, less AV synchrony.
    const w = at((upper + twoToOne) / 2);
    expect(w.pacingBlock).toBe('wenckebach');
    expect(w.hr).toBeLessThanOrEqual(upper);
    expect(w.svFactor).toBeLessThan(1);
    // From the 2:1 point: half the sinus rate, a visible drop.
    const b = at(twoToOne + 10);
    expect(b.pacingBlock).toBe('2:1');
    expect(b.hr).toBeCloseTo((twoToOne + 10) / 2, 9);
    expect(b.hr).toBeLessThan(w.hr - 20);
  });

  it('de snapshot en het ECG-verslag noemen het blok; zonder blok blijft de snapshot zoals hij was', () => {
    const s = dddPatient();
    expect('pacingBlock' in snapshot(s)).toBe(false);
    const fast = runWith({ population: 'zuigeling', initial: { pacingWires: true, sternotomy: true, rhythm: { kind: 'avb3' } }, seconds: 120, actions: () => [{ t: 0, a: { type: 'pacing_set', mode: 'DDD', rate: 100 } }, { t: 0, a: { type: 'perturb', target: 'hr_mult', value: 2.2, rampS: 0 } }] });
    const o = snapshot(fast);
    expect(o.pacingBlock).toBe('2:1');
    const mp = readMonitorParams(Object.fromEntries([...defaultRegister().byId].map(([id, rows]) => [id, (rows.find((x) => x.population === 'zuigeling') ?? rows.find((x) => x.population === 'alle') ?? rows[0])?.value as number])));
    expect(ecgKey(o.rhythm, o.hr, o.paced, false, false, mp, o.pacingBlock).basis).toMatch(/2:1/);
  });
});

describe('ronde 6b-A.2 · N7 enginecases buiten de zuigeling en neonaat blijven gelijk aan de nulmeting van 6b-A.1', () => {
  const stored = nulmeting as unknown as { cases: Record<string, { trajectory: string }> };
  for (const c of baselineCases().filter((x) => x.population !== 'zuigeling' && x.population !== 'neonaat')) {
    it(`gelijk aan de nulmeting van 6b-A.1: ${c.id}`, () => {
      expect(runBaselineCase(c).trajectory).toBe(stored.cases[c.id]?.trajectory);
    });
  }
});

describe('ronde 6b-A.2 · N9 nieuwe waarden placeholder, zonder verzonnen bron', () => {
  it('nieuwe waarden placeholder, bron nagelezen of eigen modelkeuze', () => {
    const reg = defaultRegister();
    for (const id of NEW_IDS_6BA2) {
      const rows = reg.byId.get(id);
      expect(rows, id).toBeDefined();
      for (const r of rows ?? []) {
        expect(r.validation_status, id).toBe('placeholder');
        if (!/nagelezen/.test(r.source)) {
          expect(r.source, `${id} ${r.population}`).toBe('Eigen modelkeuze, geen bron gecontroleerd');
          expect(r.confidence, id).toBe('low');
        }
        expect(r.range_low <= r.value && r.value <= r.range_high, id).toBe(true);
      }
    }
  });
});
