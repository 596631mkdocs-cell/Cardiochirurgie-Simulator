// Round 6b-A.3 (docs/rondes/ronde-6b-A.md), engine side: the hypoxic breathing drive.
// Below the PaO2 threshold the breathing pattern shifts to rapid and shallow at the same minute ventilation
// (the tidal volume shrinks towards a floor, a multiple of the anatomical dead space).
// H1 a low saturation gives a clear rise of the respiratory rate; H2 nothing changes above the threshold, gradual
// below it; H3 plausible blood gases; H4 oxygen takes the drive away; H5 an opioid also damps this drive; H7 no
// oscillation within the register ranges; H8 the engine cases stay equal to the last baseline; H11 register.
import { describe, expect, it } from 'vitest';
import { applyOverrides, defaultRegister, profileDefaults, resolveParameters, type Population } from '@dsim/parameters';
import { createPatient, readMonitorParams, step, type EngineAction, type InitialConditions, type PatientState, type VentSettings } from '../src';
import { makePatient } from './helpers';
import { NEW_IDS_6BA3 } from './r6bA3-ids';
import { baselineCases, runBaselineCase } from './r6bA1-cases';
import nulmeting from './reference/r6bA2-nulmeting.json';

const POPS: Population[] = ['neonaat', 'zuigeling', 'kind', 'adolescent', 'volwassene'];
const ROOM_AIR: InitialConditions = { ventilation: { mode: 'spontaneous', device: 'neusbril', flowLpm: 0, fio2: 0.21, peep: 0 } };

function valuesFor(population: Population, overrides?: Record<string, number>): Record<string, number> {
  const reg = defaultRegister();
  const d = profileDefaults(reg, population);
  return applyOverrides(resolveParameters(reg, { population, ageYears: d.ageYears, weightKg: d.weightKg }), overrides, 'test').values;
}
const rrHigh = (population: Population) => readMonitorParams(valuesFor(population)).alarm.rrHigh;

type Act = { t: number; a: EngineAction };
/** Spontaneous patient with a step of atelectasis at t = 0; `watch` sees the state and the previous PaO2 after every step. */
function breathe(o: { population: Population; atel: number; rampS?: number; seconds: number; overrides?: Record<string, number>; initial?: InitialConditions; actions?: (s: PatientState) => Act[]; watch?: (s: PatientState, prevPao2: number) => void }): PatientState {
  let s = makePatient({ population: o.population, layer: 'L5', overrides: o.overrides, initial: o.initial ?? ROOM_AIR });
  const acts: Act[] = [...(o.atel > 0 ? [{ t: 0, a: { type: 'perturb', target: 'shunt_atel', value: o.atel, rampS: o.rampS ?? 0 } as EngineAction }] : []), ...(o.actions?.(s) ?? [])];
  for (let i = 0; i < o.seconds; i++) {
    const prev = s.out.pao2;
    s = step(s, 1, acts.filter((x) => x.t === i).map((x) => x.a));
    o.watch?.(s, prev);
  }
  return s;
}

/** The respiratory rate of the rule before this round, from the minute ventilation of the same step. */
const oldRr = (s: PatientState) => s.k.spontRr0 * Math.pow(s.out.ve / s.k.ve0, s.p.spont.rrExponent);
/** The tidal volume of the shift without any damping by sedation or opioids, from the same step. */
function undampedVt(s: PatientState, prevPao2: number): number {
  const h = s.p.spont.hypoxicThreshold - prevPao2;
  const vt = s.out.ve / oldRr(s);
  const floor = s.p.spont.hypoxicVtFloor * s.p.co2.vdAnatPerKg * s.weightKg;
  return h > 0 && vt > floor ? floor + (vt - floor) * Math.exp(-h / s.p.spont.hypoxicPatternScale) : vt;
}

describe('ronde 6b-A.3 · H1 een lage saturatie geeft een duidelijke stijging van de ademfrequentie', () => {
  for (const population of POPS) {
    it(`lage saturatie: snel en oppervlakkig: ${population}`, () => {
      const base = breathe({ population, atel: 0, seconds: 900 }).out;
      const hyp = breathe({ population, atel: 0.5, seconds: 900 }).out;
      expect(hyp.sao2).toBeLessThan(0.9);
      expect(hyp.rr, 'boven de alarmgrens').toBeGreaterThan(rrHigh(population));
      expect(hyp.rr / base.rr, 'ten minste 1,5 × zonder atelectase').toBeGreaterThanOrEqual(1.5);
      expect(hyp.vt, 'kleiner teugvolume').toBeLessThan(base.vt);
    });
  }
});

describe('ronde 6b-A.3 · H2 geen verandering boven de drempel, geleidelijk eronder', () => {
  for (const population of ['neonaat', 'volwassene'] as Population[]) {
    it(`boven de drempel volgt de frequentie de oude regel exact, eronder sneller: ${population}`, () => {
      // A slow atelectasis, so the PaO2 passes every value around the threshold (also the 5 mmHg just above it).
      let above = 0, near = 0, below = 0, aboveNear = 0;
      breathe({
        population, atel: 0.4, rampS: 3600, seconds: 3600, watch: (s, prev) => {
          const thr = s.p.spont.hypoxicThreshold;
          const ratio = s.out.rr / oldRr(s);
          if (prev >= thr) { above++; if (prev < thr + 5) aboveNear++; expect(s.out.rr).toBe(oldRr(s)); }
          else if (prev > thr - 0.05) { near++; expect(ratio - 1, 'geen sprong net onder de drempel').toBeLessThan(0.01); }
          else if (prev < thr - 1) { below++; expect(ratio).toBeGreaterThan(1); }
        },
      });
      expect(aboveNear, 'stappen net boven de drempel').toBeGreaterThan(0);
      expect(near, 'stappen net onder de drempel').toBeGreaterThan(0);
      expect(above).toBeGreaterThan(0);
      expect(below).toBeGreaterThan(0);
    });
  }
  it('zonder hypoxemie (atelectase 0,15) blijft de oude regel bij elke stap gelden', () => {
    breathe({
      population: 'volwassene', atel: 0.15, seconds: 900, watch: (s, prev) => {
        expect(prev).toBeGreaterThanOrEqual(s.p.spont.hypoxicThreshold);
        expect(s.out.rr).toBe(s.k.spontRr0 * Math.pow(s.out.ve / s.k.ve0, s.p.spont.rrExponent));
      },
    });
  });
  it('de frequentie stijgt monotoon met de atelectase', () => {
    for (const population of POPS) {
      const rr = [0.3, 0.4, 0.5].map((atel) => breathe({ population, atel, seconds: 900 }).out.rr);
      expect(rr[1]!, population).toBeGreaterThan(rr[0]!);
      expect(rr[2]!, population).toBeGreaterThan(rr[1]!);
    }
  });
  it('geen sprong bij de drempel: het verschil net onder en net boven krimpt mee met de afstand', () => {
    // Move the threshold around the steady PaO2 of one patient, just above and just below it (les 16). A jump would
    // leave a difference that does not shrink with the distance; a continuous rise shrinks about in proportion.
    const s0 = breathe({ population: 'volwassene', atel: 0.25, seconds: 900 }).out;
    const at = (thr: number) => breathe({ population: 'volwassene', atel: 0.25, seconds: 900, overrides: { 'spont.hypoxic_threshold': thr } }).out.rr;
    const rel = (d: number) => { const lo = at(s0.pao2 - d), hi = at(s0.pao2 + d); return Math.abs(hi - lo) / lo; };
    const wide = rel(0.5), narrow = rel(0.05);
    expect(narrow).toBeLessThan(0.01);
    expect(wide / narrow).toBeGreaterThan(5);
  });
});

describe('ronde 6b-A.3 · H3 plausibele bloedgassen', () => {
  for (const population of POPS) {
    it(`PaCO2, teugvolume en ademminuutvolume blijven plausibel: ${population}`, () => {
      let vtMinRatio = Infinity;
      const s = breathe({ population, atel: 0.5, seconds: 900, watch: (x) => { vtMinRatio = Math.min(vtMinRatio, x.out.vt / (x.p.co2.vdAnatPerKg * x.weightKg)); } });
      expect(s.out.paco2).toBeGreaterThanOrEqual(32);
      expect(s.out.paco2).toBeLessThanOrEqual(41);
      expect(vtMinRatio, 'teugvolume / anatomische dode ruimte').toBeGreaterThanOrEqual(1.3);
      expect(s.out.rr * s.out.vt).toBeCloseTo(s.out.ve, 6);
      expect(s.out.ve / s.k.ve0).toBeLessThan(2);
    });
  }
});

describe('ronde 6b-A.3 · H4 zuurstof neemt de prikkel weg', () => {
  for (const population of ['zuigeling', 'volwassene'] as Population[]) {
    it(`met zuurstof daalt de frequentie weer: ${population}`, () => {
      const base = breathe({ population, atel: 0, seconds: 600 }).out.rr;
      let before = 0, tAbove: number | undefined;
      let s = breathe({ population, atel: 0.3, seconds: 600 });
      before = s.out.rr;
      const flow = (3 * s.k.ve0) / 1000;
      s = step(s, 1, [{ type: 'o2_device', device: 'highflow', fio2: 0.6, flowLpm: flow }]);
      for (let i = 1; i < 900; i++) {
        s = step(s, 1, []);
        if (tAbove === undefined && s.out.pao2 > s.p.spont.hypoxicThreshold) tAbove = i;
        if (tAbove !== undefined && i === tAbove + 300) break;
      }
      expect(before / base, 'eerst duidelijk sneller').toBeGreaterThan(1.3);
      expect(tAbove).toBeDefined();
      expect(Math.abs(s.out.rr - base) / base, 'binnen 5 minuten terug binnen 10 %').toBeLessThan(0.1);
    });
  }
});

describe('ronde 6b-A.3 · H5 een opioïd remt ook deze prikkel', () => {
  it('zonder opioïd is de verschuiving ongedempt; met fentanyl kleiner (groter teugvolume dan ongedempt)', () => {
    let plain = 0, damped = 0;
    breathe({ population: 'volwassene', atel: 0.5, seconds: 900, watch: (s, prev) => { if (prev < s.p.spont.hypoxicThreshold - 1) { plain++; expect(s.out.vt / undampedVt(s, prev)).toBeCloseTo(1, 9); } } });
    breathe({
      population: 'volwassene', atel: 0.5, seconds: 900, actions: () => [{ t: 300, a: { type: 'drug_bolus', drug: 'fentanyl', dose: 2 } }],
      watch: (s, prev) => { if (s.t > 400 && prev < s.p.spont.hypoxicThreshold - 1) { damped++; expect(s.out.vt / undampedVt(s, prev)).toBeGreaterThan(1.001); } },
    });
    expect(plain).toBeGreaterThan(0);
    expect(damped).toBeGreaterThan(0);
  });
  it('fentanyl bij atelectase 0,5 geeft een lagere frequentie dan zonder fentanyl, en niet boven de alarmgrens', () => {
    for (const population of ['kind', 'volwassene'] as Population[]) {
      const fent = breathe({ population, atel: 0.5, seconds: 900, actions: () => [{ t: 300, a: { type: 'drug_bolus', drug: 'fentanyl', dose: 2 } }] }).out;
      const none = breathe({ population, atel: 0.5, seconds: 900 }).out;
      expect(fent.rr, population).toBeLessThan(none.rr);
      expect(fent.paco2, population).toBeGreaterThan(none.paco2);
    }
  });
});

describe('tegenlezing T2 · het mechanisme blijft werken binnen de registerbereiken', () => {
  // Every corner of the ranges of spont.hypoxic_vt_floor × spont.hypoxic_pattern_scale (les 9 and 16): the rate still
  // rises clearly and the PaCO2 stays plausible. Before, a floor of 2,2 lay above the resting tidal volume of the
  // neonate and the infant (2,21 and 2,29 dead spaces), so the shift disappeared there.
  const reg = defaultRegister();
  const rowFor = (id: string, population: Population) => { const rows = reg.byId.get(id) ?? []; return rows.find((r) => r.population === population) ?? rows.find((r) => r.population === 'alle'); };
  for (const population of ['neonaat', 'zuigeling', 'kind', 'volwassene'] as Population[]) {
    it(`snel en oppervlakkig in elke hoek van het bereik: ${population}`, () => {
      const floor = rowFor('spont.hypoxic_vt_floor', population), scale = rowFor('spont.hypoxic_pattern_scale', population);
      expect(floor && scale).toBeTruthy();
      const base = breathe({ population, atel: 0, seconds: 900 }).out;
      expect(floor!.range_high, 'vloer onder het teugvolume in rust').toBeLessThan(base.vt / (valuesFor(population)['co2.vd_anat_per_kg']! * makePatient({ population }).weightKg));
      for (const f of [floor!.range_low, floor!.range_high]) for (const sc of [scale!.range_low, scale!.range_high]) {
        const o = breathe({ population, atel: 0.5, seconds: 900, overrides: { 'spont.hypoxic_vt_floor': f, 'spont.hypoxic_pattern_scale': sc } }).out;
        const tag = `vloer ${f} schaal ${sc}`;
        expect(o.rr / base.rr, tag).toBeGreaterThanOrEqual(1.3);
        expect(o.paco2, tag).toBeGreaterThanOrEqual(30);
        expect(o.paco2, tag).toBeLessThanOrEqual(42);
      }
    });
  }
});

describe('ronde 6b-A.3 · H7 geen slingeren binnen de registerbereiken', () => {
  // Every spont.* value and co2.tau at the low and high end of its register range, on room air and on high flow at
  // 3,5 × the minute ventilation with FiO2 1 (where the entrainment loop is strongest: before this round the
  // neonate oscillated there at spont.hypoxic_gain 0,045), atelectasis 0,5, 900 s.
  const reg = defaultRegister();
  const ids = [...reg.byId.keys()].filter((id) => id.startsWith('spont.') || id === 'co2.tau').sort();
  for (const population of ['neonaat', 'zuigeling', 'kind', 'volwassene'] as Population[]) {
    it(`geen slingeren binnen de registerbereiken: ${population}`, () => {
      const rows = (id: string) => reg.byId.get(id) ?? [];
      const row = (id: string) => rows(id).find((r) => r.population === population) ?? rows(id).find((r) => r.population === 'alle') ?? rows(id)[0];
      const variants: Record<string, number>[] = [{}];
      for (const id of ids) { const r = row(id); if (r) variants.push({ [id]: r.range_low }, { [id]: r.range_high }); }
      const devices = (s: PatientState): VentSettings[] => [
        ROOM_AIR.ventilation as VentSettings,
        { mode: 'spontaneous', device: 'highflow', flowLpm: (3.5 * s.k.ve0) / 1000, fio2: 1, peep: 0 },
      ];
      const bad: string[] = [];
      for (const ov of variants) {
        const probe = makePatient({ population, layer: 'L3', overrides: ov, initial: ROOM_AIR });
        for (const ventilation of devices(probe)) {
          const rr: number[] = [];
          breathe({ population, atel: 0.5, seconds: 900, overrides: ov, initial: { ventilation }, watch: (s) => rr.push(s.out.rr) });
          let dir = 0, rev = 0;
          for (let i = 451; i < rr.length; i++) {
            const d = rr[i]! - rr[i - 1]!;
            if (Math.abs(d) > 1e-3) { const nd = Math.sign(d); if (dir !== 0 && nd !== dir) rev++; dir = nd; }
          }
          const late = rr.slice(700);
          const p2p = Math.max(...late) - Math.min(...late);
          if (rev > 0 || p2p >= 0.1) bad.push(`${JSON.stringify(ov)} ${ventilation.mode === 'spontaneous' ? ventilation.device : ventilation.mode}: ${rev} omkeringen, piek-piek ${p2p.toFixed(2)}/min`);
        }
      }
      expect(bad).toEqual([]);
    }, 120_000);
  }
});

describe('review R6b-A.3 B2 · geen slingeren na omschakelen naar high flow, ook na een uur', () => {
  // The patient starts on room air; at t = 0 atelectasis 0,5 and high flow (3,5 × the minute ventilation, FiO2 1)
  // start together. Every spont.* value and co2.tau at both ends of its range. At 701–900 s the rate may still drift
  // slowly towards its steady state (the PaCO2 settles with co2.tau), but it may not turn; at 3401–3600 s it has
  // settled: no reversal and a peak-to-peak difference below 0,1/min (the measure of H7).
  // At spont.hypoxic_gain 0,035 (the old upper bound) the neonate alternated every second (198 reversals in the last
  // 200 s): above the point where the flow equals the peak inspiratory flow the loop ventilation -> entrainment ->
  // PaO2 -> drive has a static gain above 1. The range now ends at 0,03 (A429).
  const reg = defaultRegister();
  const ids = [...reg.byId.keys()].filter((id) => id.startsWith('spont.') || id === 'co2.tau').sort();
  const oscillation = (rr: number[], from: number, to: number) => {
    let dir = 0, rev = 0;
    for (let i = from + 1; i < to; i++) {
      const d = rr[i]! - rr[i - 1]!;
      if (Math.abs(d) > 1e-3) { const nd = Math.sign(d); if (dir !== 0 && nd !== dir) rev++; dir = nd; }
    }
    const w = rr.slice(to - 200, to);
    return { rev, p2p: Math.max(...w) - Math.min(...w) };
  };
  for (const population of ['neonaat', 'zuigeling', 'kind', 'volwassene'] as Population[]) {
    it(`omschakelen op t = 0, vensters 701–900 en 3401–3600 s: ${population}`, async () => {
      const rows = (id: string) => reg.byId.get(id) ?? [];
      const row = (id: string) => rows(id).find((r) => r.population === population) ?? rows(id).find((r) => r.population === 'alle') ?? rows(id)[0];
      const variants: Record<string, number>[] = [{}];
      for (const id of ids) { const r = row(id); if (r) variants.push({ [id]: r.range_low }, { [id]: r.range_high }); }
      const bad: string[] = [];
      for (const ov of variants) {
        // Give the event loop back between runs, so the worker can answer the test runner (worker time-out).
        await new Promise((r) => setTimeout(r, 0));
        const rr: number[] = [];
        breathe({
          population, atel: 0.5, seconds: 3600, overrides: ov,
          actions: (s) => [{ t: 0, a: { type: 'o2_device', device: 'highflow', flowLpm: (3.5 * s.k.ve0) / 1000, fio2: 1 } }],
          watch: (s) => rr.push(s.out.rr),
        });
        for (const [from, to, settled] of [[700, 900, false], [3400, 3600, true]] as const) {
          const { rev, p2p } = oscillation(rr, from, to);
          if (rev > 0 || (settled && p2p >= 0.1)) bad.push(`${JSON.stringify(ov)} ${from + 1}–${to} s: ${rev} omkeringen, piek-piek ${p2p.toFixed(2)}/min`);
        }
      }
      expect(bad).toEqual([]);
    }, 240_000);
  }
});

describe('ronde 6b-A.3 · H8 enginecases gelijk aan de laatste nulmeting (r6bA2)', () => {
  // No engine case breathes spontaneously below the PaO2 threshold (the two rocuronium cases stay above 145 mmHg).
  const stored = nulmeting as unknown as { cases: Record<string, { trajectory: string }> };
  for (const c of baselineCases()) {
    it(`gelijk aan de nulmeting r6bA2: ${c.id}`, () => {
      expect(runBaselineCase(c).trajectory).toBe(stored.cases[c.id]?.trajectory);
    });
  }
});

describe('ronde 6b-A.3 · H11 nieuwe waarden placeholder, deler positief', () => {
  it('nieuwe waarden placeholder, eigen modelkeuze, vertrouwen laag, waarde binnen het bereik', () => {
    const reg = defaultRegister();
    for (const id of NEW_IDS_6BA3) {
      const rows = reg.byId.get(id);
      expect(rows, id).toBeDefined();
      for (const r of rows ?? []) {
        expect(r.validation_status, id).toBe('placeholder');
        expect(r.source, `${id} ${r.population}`).toBe('Eigen modelkeuze, geen bron gecontroleerd');
        expect(r.confidence, id).toBe('low');
        expect(r.range_low <= r.value && r.value <= r.range_high, id).toBe(true);
      }
    }
  });
  it('de schaal is per leeftijd (besluit 1b): 14 bij neonaat en zuigeling, 10 bij kind en volwassene', () => {
    const v = (p: Population) => valuesFor(p)['spont.hypoxic_pattern_scale'];
    expect([v('neonaat'), v('zuigeling'), v('kind'), v('volwassene')]).toEqual([14, 14, 10, 10]);
  });
  // The values are resolved outside the function under test: only createPatient itself may refuse them (on the code
  // before this round, the unknown id is already refused while resolving, and the test fails there).
  const start = (overrides: Record<string, number>) => {
    const population: Population = 'volwassene';
    const d = profileDefaults(defaultRegister(), population);
    const values = valuesFor(population, overrides);
    return () => createPatient({ layer: 'L5', population, ageYears: d.ageYears, weightKg: d.weightKg, heightCm: d.heightCm, values, seed: 1, reflex: true, initial: ROOM_AIR });
  };
  it('met de waarden uit het register start de patiënt zonder fout', () => {
    expect(start({})).not.toThrow();
    expect(start({ 'spont.hypoxic_pattern_scale': 8, 'spont.hypoxic_vt_floor': 1.3 })).not.toThrow();
  });
  it('spont.hypoxic_pattern_scale nul of negatief geeft bij de start een fout met het id (les 11)', () => {
    for (const v of [0, -10]) expect(start({ 'spont.hypoxic_pattern_scale': v }), `${v}`).toThrow(/spont\.hypoxic_pattern_scale/);
  });
  it('spont.hypoxic_vt_floor van 1 of lager geeft bij de start een fout met het id', () => {
    for (const v of [1, 0.5]) expect(start({ 'spont.hypoxic_vt_floor': v }), `${v}`).toThrow(/spont\.hypoxic_vt_floor/);
  });
});
