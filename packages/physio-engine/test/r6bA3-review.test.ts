// Review R6b-A.3 (issue #34), engine side.
// B3 which combinations of register values support the shift to rapid and shallow breathing. Supported: the floor lies
// below the resting tidal volume, and at the onset of hypoxemia the shift outweighs the growth of the tidal volume by
// the drive (hypoxicShiftLimits). Then the tidal volume shrinks; otherwise the start is marked (spontaneous start only).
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

describe('tegenlezing T1 · tussenwaarden, exponent, CO2-prikkel en milde hypoxemie', () => {
  // The first condition (floor below the resting tidal volume) was necessary, not sufficient: with the floor just below
  // it the drive enlarges the tidal volume before the shift outweighs it (neonate rr0 60, dead space 3, floor 1,75,
  // scale 20: VT 18,47 -> 18,78 mL without a mark). Random values within every range, three degrees of atelectasis.
  const reg = defaultRegister();
  const rows = (id: string) => reg.byId.get(id) ?? [];
  const ids = ['spont.rr0', 'co2.vd_anat_per_kg', 'spont.hypoxic_vt_floor', 'spont.hypoxic_pattern_scale', 'spont.hypoxic_gain', 'spont.rr_exponent', 'spont.co2_gain'];
  it('de tegenvoorbeelden van de tegenlezer zijn nu gemarkeerd', () => {
    for (const extra of [{}, { 'spont.rr_exponent': 0.4 }, { 'spont.co2_gain': 0.03 }] as Record<string, number>[]) {
      const s = makePatient({ population: 'neonaat', layer: 'L5', initial: ROOM_AIR, overrides: { 'spont.rr0': 60, 'co2.vd_anat_per_kg': 3, 'spont.hypoxic_vt_floor': 1.75, 'spont.hypoxic_pattern_scale': 20, ...extra } });
      expect(hypoxicShiftLimits(s.p, s.weightKg).active, JSON.stringify(extra)).toBe(false);
      expect(s.warnings.map((w) => w.code)).toContain(CODE);
    }
  });
  for (const population of ['neonaat', 'zuigeling', 'kind', 'adolescent', 'volwassene'] as Population[]) {
    it(`willekeurige waarden binnen de bereiken, atelectase 0,2, 0,3 en 0,5: ${population}`, async () => {
      let seed = population.length * 7919;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const row = (id: string) => rows(id).find((r) => r.population === population) ?? rows(id).find((r) => r.population === 'alle') ?? rows(id).find((r) => r.population === 'kind');
      const bad: string[] = [];
      let checked = 0;
      for (let k = 0; k < 16; k++) {
        await yieldToWorker();
        const ov: Record<string, number> = {};
        for (const id of ids) { const r = row(id)!; ov[id] = r.range_low + rnd() * (r.range_high - r.range_low); }
        const ctrl = run(population, ov, 0);
        if (!hypoxicShiftLimits(ctrl.p, ctrl.weightKg).active) continue;
        for (const atel of [0.2, 0.3, 0.5]) {
          const hyp = run(population, ov, atel);
          if (hyp.out.pao2 >= hyp.p.spont.hypoxicThreshold) continue;
          checked++;
          if (!(hyp.out.vt < ctrl.out.vt)) bad.push(`${JSON.stringify(ov)} atelectase ${atel}: VT ${ctrl.out.vt.toFixed(2)} → ${hyp.out.vt.toFixed(2)} mL`);
        }
      }
      expect(bad).toEqual([]);
      expect(checked, 'genoeg hypoxemische, ondersteunde runs').toBeGreaterThanOrEqual(20);
    }, 240_000);
  }
});

describe('tegenlezing T2 · geen markering bij een beademde start', () => {
  it('dezelfde combinatie, beademd gestart: geen waarschuwing (de spontane tak draait niet)', () => {
    const ov = { 'spont.rr0': 60, 'co2.vd_anat_per_kg': 3, 'spont.hypoxic_vt_floor': 1.9 };
    const s = makePatient({ population: 'neonaat', layer: 'L5', overrides: ov });
    expect(s.vent.mode).toBe('mechanical');
    expect(s.warnings.map((w) => w.code)).not.toContain(CODE);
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
        }
      }
      expect(bad).toEqual([]);
      expect(supported, 'ten minste de helft van de hoeken ondersteund').toBeGreaterThanOrEqual(16);
    }, 240_000);
  }
});
