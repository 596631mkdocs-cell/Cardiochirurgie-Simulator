// Review R6b-A.3 (issue #34), engine side.
// B3 which combinations of register values support the shift to rapid and shallow breathing: over every corner of
// the ranges that set the resting tidal volume and the floor, the tidal volume shrinks under hypoxemia exactly when
// the floor lies below the resting tidal volume; a combination where it does not is marked at the start.
import { describe, expect, it } from 'vitest';
import { defaultRegister, type Population } from '@dsim/parameters';
import { hypoxicShiftLimits, step, type InitialConditions, type PatientState } from '../src';
import { makePatient } from './helpers';

const ROOM_AIR: InitialConditions = { ventilation: { mode: 'spontaneous', device: 'neusbril', flowLpm: 0, fio2: 0.21, peep: 0 } };
const CODE = 'geldigheid:hypoxisch-patroon';
const yieldToWorker = () => new Promise((r) => setTimeout(r, 0));

function run(population: Population, overrides: Record<string, number>, atel: number): PatientState {
  let s = makePatient({ population, layer: 'L5', seed: 1, overrides, initial: ROOM_AIR });
  for (let t = 0; t < 900; t++) s = step(s, 1, t === 0 && atel > 0 ? [{ type: 'perturb', target: 'shunt_atel', value: atel, rampS: 0 }] : []);
  return s;
}

describe('review R6b-A.3 B3 · de proef van de reviewer', () => {
  it('neonaat met rr0 60, dode ruimte 3 mL/kg en vloer 1,9: vloer boven het teugvolume in rust, gemarkeerd', () => {
    const ov = { 'spont.rr0': 60, 'co2.vd_anat_per_kg': 3, 'spont.hypoxic_vt_floor': 1.9 };
    const ctrl = run('neonaat', ov, 0), hyp = run('neonaat', ov, 0.5);
    const lim = hypoxicShiftLimits(ctrl.p, ctrl.weightKg);
    expect(lim.floorMl).toBeCloseTo(19.95, 2);
    expect(lim.restMl).toBeCloseTo(ctrl.k.vt0, 9);
    expect(lim.active).toBe(false);
    expect(hyp.out.vt, 'het teugvolume krimpt niet').toBeGreaterThan(ctrl.out.vt);
    expect(ctrl.warnings.map((w) => w.code)).toContain(CODE);
    expect(ctrl.warnings.find((w) => w.code === CODE)?.t).toBe(0);
  });
  it('met de standaardwaarden geen markering, bij geen enkele leeftijd', () => {
    for (const population of ['neonaat', 'zuigeling', 'kind', 'adolescent', 'volwassene'] as Population[]) {
      const s = makePatient({ population, layer: 'L5', initial: ROOM_AIR });
      expect(hypoxicShiftLimits(s.p, s.weightKg).active, population).toBe(true);
      expect(s.warnings.map((w) => w.code), population).not.toContain(CODE);
    }
  });
});

describe('review R6b-A.3 B3 · ondersteunde combinaties: AF omhoog, teugvolume omlaag, PaCO2 30–47 mmHg', () => {
  // Every corner of the five ranges that set the resting tidal volume, the floor and the strength of the shift
  // (32 per age). The comparison is always at identical starting values: with and without atelectasis 0,5, 900 s.
  const reg = defaultRegister();
  const row = (id: string, population: Population) => { const rs = reg.byId.get(id) ?? []; return rs.find((r) => r.population === population) ?? rs.find((r) => r.population === 'alle'); };
  const ids = ['spont.rr0', 'co2.vd_anat_per_kg', 'spont.hypoxic_vt_floor', 'spont.hypoxic_pattern_scale', 'spont.hypoxic_gain'];
  for (const population of ['neonaat', 'zuigeling', 'kind', 'volwassene'] as Population[]) {
    it(`elke hoek van de bereiken: ${population}`, async () => {
      const bad: string[] = [];
      let supported = 0;
      for (let m = 0; m < 1 << ids.length; m++) {
        await yieldToWorker();
        const ov: Record<string, number> = {};
        ids.forEach((id, i) => { const r = row(id, population)!; ov[id] = (m >> i) & 1 ? r.range_high : r.range_low; });
        const ctrl = run(population, ov, 0), hyp = run(population, ov, 0.5);
        const active = hypoxicShiftLimits(ctrl.p, ctrl.weightKg).active;
        const marked = ctrl.warnings.some((w) => w.code === CODE);
        const tag = JSON.stringify(ov);
        if (marked === active) bad.push(`${tag}: markering ${marked}, ondersteund ${active}`);
        if (active) {
          supported++;
          if (!(hyp.out.vt < ctrl.out.vt)) bad.push(`${tag}: VT ${ctrl.out.vt.toFixed(2)} → ${hyp.out.vt.toFixed(2)} mL`);
          if (!(hyp.out.rr > ctrl.out.rr)) bad.push(`${tag}: AF ${ctrl.out.rr.toFixed(2)} → ${hyp.out.rr.toFixed(2)}/min`);
          // Upper bound 47: with a weak hypoxic drive (gain 0,01) and the strongest shift (scale and floor low) the
          // shallow breathing adds dead-space ventilation at almost the same minute ventilation, and the PaCO2 rises
          // to about 46 mmHg in the child and the adult (A430, V317). With the other corners it stays <= 42.
          if (!(hyp.out.paco2 >= 30 && hyp.out.paco2 <= 47)) bad.push(`${tag}: PaCO2 ${hyp.out.paco2.toFixed(1)} mmHg`);
        } else if (!(hyp.out.vt >= ctrl.out.vt)) {
          // The condition is exact: outside it the tidal volume does not shrink.
          bad.push(`${tag}: niet ondersteund, maar VT krimpt (${ctrl.out.vt.toFixed(2)} → ${hyp.out.vt.toFixed(2)} mL)`);
        }
      }
      expect(bad).toEqual([]);
      expect(supported, 'ten minste de helft van de hoeken ondersteund').toBeGreaterThanOrEqual(16);
    }, 240_000);
  }
});
