// Round 6b-A.1 (docs/rondes/ronde-6b-A.md), engine side.
// M3 the engine is exactly equal to the baseline on every layer and population. Exact means bit for bit: the SHA-256
// over every snapshot from t = 0 and after every step, and the full final snapshot on L5, both with exact numbers
// (review R6b-A.1, B3: NaN, ±Infinity and -0 stay apart).
// M4 no clinical number is left in the engine source. M5 the coefficients C1–C17 are placeholders in the register and
// the engine reads them. M6 each register value really drives the model.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { applyOverrides, defaultRegister, profileDefaults, resolveParameters, type Population } from '@dsim/parameters';
import { ALARMS, appearance, echoReport, findings, readModelParams, readMonitorParams, sampleLab, snapshot, step, type EngineAction, type InitialConditions, type Layer, type PatientState, type Snapshot } from '../src';
import { makePatient } from './helpers';
import { numbersIn, numbersInDir, type FoundNumber } from './source-numbers';
import { STRUCTURAL_NUMBERS } from './structural-numbers';
import { NEW_PARAMETERS } from './r6bA1-parameters';
import { baselineCases, keepsSnapshot, runBaselineCase } from './r6bA1-cases';
// Since 6b-A.2 the engine is compared with the latest baseline (after 6b-A.2).
import nulmeting from './reference/r6bA2-nulmeting.json';

const stored = nulmeting as unknown as { commit: string; cases: Record<string, { trajectory: string; final?: Record<string, unknown> }> };

describe('ronde 6b-A.1 · M3 engine exact gelijk aan de laatste nulmeting (na 6b-A.2)', () => {
  it('de nulmeting bevat elke case', () => {
    expect(Object.keys(stored.cases).sort()).toEqual(baselineCases().map((c) => c.id).sort());
  });

  for (const c of baselineCases()) {
    it(`snapshots gelijk aan de nulmeting: ${c.id}`, () => {
      const now = runBaselineCase(c);
      const ref = stored.cases[c.id];
      // Exact numbers (review B3): compare the tagged JSON text, so NaN, ±Infinity and -0 stay apart.
      if (keepsSnapshot(c)) expect(JSON.stringify(now.final)).toBe(JSON.stringify(ref?.final));
      expect(now.trajectory).toBe(ref?.trajectory);
    });
  }
});

// ---------------------------------------------------------------------------------------------------------------
// M4: no clinical number left in the engine source.
// ---------------------------------------------------------------------------------------------------------------

const SRC = join(dirname(fileURLToPath(import.meta.url)), '../src');
const key = (file: string, value: number, context: string) => JSON.stringify([file, value, context]);

/** Numbers other than 0 and 1 that the allowlist does not cover (or covers fewer times than they occur). */
function unexplained(found: FoundNumber[]): string[] {
  const allowed = new Map<string, number>();
  for (const a of STRUCTURAL_NUMBERS) allowed.set(key(a.file, a.value, a.context), (allowed.get(key(a.file, a.value, a.context)) ?? 0) + (a.count ?? 1));
  const out: string[] = [];
  for (const n of found) {
    if (n.value === 0 || n.value === 1) continue;
    const k = key(n.file, n.value, n.context);
    const left = allowed.get(k) ?? 0;
    if (left > 0) allowed.set(k, left - 1);
    else out.push(`${n.file}:${n.line} ${n.value} in "${n.context}"`);
  }
  return out;
}

describe('ronde 6b-A.1 · M4 geen klinisch getal meer in de engine', () => {
  it('geen getal buiten de allowlist', () => {
    expect(unexplained(numbersInDir(SRC))).toEqual([]);
  });

  it('elke regel van de allowlist komt nog voor, even vaak, en heeft een reden', () => {
    const found = new Map<string, number>();
    for (const n of numbersInDir(SRC)) found.set(key(n.file, n.value, n.context), (found.get(key(n.file, n.value, n.context)) ?? 0) + 1);
    for (const a of STRUCTURAL_NUMBERS) {
      expect(found.get(key(a.file, a.value, a.context)), `${a.file} ${a.context}`).toBe(a.count ?? 1);
      expect(a.reason.length, a.context).toBeGreaterThan(10);
    }
  });

  it('proef: een ingevoegd getal valt op, ook als hetzelfde getal elders mag; commentaar en tekst tellen niet', () => {
    // C6 was "hr < 60": 60 is allowed as a unit elsewhere in model.ts, not as a threshold.
    expect(unexplained(numbersIn('model.ts', 'const kind = hr < 60 ? 1 : 0;'))).toEqual(['model.ts:1 60 in "hr < 60"']);
    expect(unexplained(numbersIn('model.ts', 'const x = 0.5 * y; const z = -3;'))).toHaveLength(2);
    expect(unexplained(numbersIn('model.ts', '// 0.5 here\nconst s = "rr < 3"; const t = `${a} 7`;'))).toEqual([]);
    expect(unexplained(numbersIn('model.ts', 'const t = `${a * 7}`;'))).toHaveLength(1);
    // The same allowed expression once more than listed also fails.
    expect(unexplained(numbersIn('model.ts', 'const a = 60 / rr; const b = 60 / rr;'))).toHaveLength(1);
    // Review R6b-A.1 (B5): the two files of the review each fail on their own.
    expect(unexplained(numbersIn('model.ts', 'export function rate(x = 1 / (1 + 1)) { return x ** (1 + 1) }'))).toHaveLength(2);
    expect(unexplained(numbersIn('kliniek/drempel.ts', 'export const flow = 7'))).toEqual(['kliniek/drempel.ts:1 7 in "flow = 7"']);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// M5: every coefficient C1–C17 is a placeholder in the register, and the engine reads it.
// ---------------------------------------------------------------------------------------------------------------
const ALL_NEW = Object.values(NEW_PARAMETERS).flat();

function valuesFor(population: Population, overrides?: Record<string, number>): Record<string, number> {
  const reg = defaultRegister();
  const d = profileDefaults(reg, population);
  return applyOverrides(resolveParameters(reg, { population, ageYears: d.ageYears, weightKg: d.weightKg }), overrides, 'test').values;
}

describe('ronde 6b-A.1 · M5 C1–C17 staan in het register en de engine leest ze', () => {
  it('C1–C21 staan in het register als placeholder, zonder verzonnen bron', () => {
    const reg = defaultRegister();
    expect(ALL_NEW).toHaveLength(31);
    for (const id of ALL_NEW) {
      const rows = reg.byId.get(id);
      expect(rows, id).toBeDefined();
      for (const r of rows ?? []) {
        expect(r.validation_status, id).toBe('placeholder');
        expect(r.confidence, id).toBe('low');
        expect(r.source, id).toBe('Eigen modelkeuze, geen bron gecontroleerd');
        expect(r.description.length, id).toBeGreaterThan(10);
        expect(r.unit, id).toBeTruthy();
        expect(r.range_low <= r.value && r.value <= r.range_high, id).toBe(true);
      }
    }
  });

  it('zonder de parameter weigert de engine te starten: hij leest hem echt', () => {
    for (const id of ALL_NEW) {
      const v = { ...valuesFor('volwassene') };
      delete v[id];
      expect(() => {
        readModelParams(v);
        readMonitorParams(v);
      }, id).toThrow(id);
    }
  });
});

// ---------------------------------------------------------------------------------------------------------------
// M6: the register value really drives the model (one test per coefficient, direction as expected).
// ---------------------------------------------------------------------------------------------------------------
type Act = { t: number; a: EngineAction };
function runWith(o: { population?: Population; layer?: Exclude<Layer, 'L0'>; overrides?: Record<string, number>; initial?: InitialConditions; seconds: number; actions?: (p: PatientState) => Act[]; watch?: (s: PatientState) => void }): PatientState {
  let s = makePatient({ population: o.population ?? 'volwassene', layer: o.layer ?? 'L5', overrides: o.overrides, initial: o.initial });
  const acts = o.actions?.(s) ?? [];
  for (let i = 0; i < o.seconds; i++) {
    s = step(s, 1, acts.filter((x) => x.t === i).map((x) => x.a));
    o.watch?.(s);
  }
  return s;
}
const VF_CPR: (p: PatientState) => Act[] = () => [{ t: 0, a: { type: 'rhythm', kind: 'vf', pulseless: true } }, { t: 10, a: { type: 'cpr', on: true } }];
const SPONT: InitialConditions = { ventilation: { mode: 'spontaneous', device: 'highflow', flowLpm: 20, fio2: 0.4, peep: 0 } };
const ROCURONIUM: (p: PatientState) => Act[] = () => [{ t: 60, a: { type: 'drug_bolus', drug: 'rocuronium', dose: 0.6 } }];
/** The rhythm of the first (ischaemic) arrest; by default after a neuromuscular block without ventilation. */
const arrestKind = (population: Population, overrides: Record<string, number>, actions: (p: PatientState) => Act[] = ROCURONIUM) => {
  let kind = '';
  runWith({ population, overrides, initial: SPONT, seconds: 2400, actions, watch: (s) => { if (!kind && s.arrest.active) kind = s.arrest.cause; } });
  return kind;
};
const VASOPLEGIA: (p: PatientState) => Act[] = () => [{ t: 0, a: { type: 'perturb', target: 'svr_mult', value: 0.2, rampS: 60 } }];

describe('ronde 6b-A.1 · M6 elke nieuwe parameter heeft effect', () => {
  it('C1 ecmo.cvp_drain_fraction: meer drainage geeft een lagere CVD aan de VA-ECMO', () => {
    // The ECMO starts after its setup time (register); run well past it.
    const run = (f: number) => snapshot(runWith({ overrides: { 'ecmo.cvp_drain_fraction': f }, seconds: 3300, actions: () => [{ t: 0, a: { type: 'ecmo', flowLpm: 2 } }] }));
    expect(run(0.5).ecmoFlow).toBeGreaterThan(1);
    expect(run(0.8).cvp).toBeLessThan(run(0.5).cvp);
  });

  it('C2 arrest.perfusion_index_rel: de perfusie-index zonder pols schaalt mee', () => {
    const pi = (f: number) => snapshot(runWith({ overrides: { 'arrest.perfusion_index_rel': f }, seconds: 120, actions: VF_CPR })).perfusionIndex;
    expect(pi(0.25)).toBeCloseTo(pi(0.5) / 2, 12);
  });

  it('C3 arrest.cpr_pp_systemic_to_pa: een grotere verhouding geeft een kleinere polsdruk in de longslagader', () => {
    const ppPa = (f: number) => { const o = snapshot(runWith({ overrides: { 'arrest.cpr_pp_systemic_to_pa': f }, seconds: 120, actions: VF_CPR })); return o.spap - o.dpap; };
    expect(ppPa(5)).toBeLessThan(ppPa(3));
  });

  it('C4 arrest.cpr_bag_rr: de ballonfrequentie tijdens reanimatie', () => {
    const rr = (f: number) => snapshot(runWith({ initial: SPONT, overrides: { 'arrest.cpr_bag_rr': f }, seconds: 120, actions: VF_CPR })).rr;
    expect(rr(10)).toBe(10);
    expect(rr(20)).toBe(20);
    // Review R6b-A.1 (B6): the bag rate also reaches the gas exchange (41.8 against 31.2 mmHg after 120 s).
    const paco2 = (f: number) => snapshot(runWith({ initial: SPONT, overrides: { 'arrest.cpr_bag_rr': f }, seconds: 120, actions: VF_CPR })).paco2;
    expect(paco2(20)).toBeLessThan(paco2(10) - 5);
  });

  it('C5 arrest.lowfill_cvp_drop_mmhg: bij een volwassene bepaalt de drempel of de stilstand als lage vulling (PEA) telt', () => {
    // Review R6b-A.1 (B6): values within the register range (0–5 mmHg). Severe vasoplegia with volume loss: the CVP at
    // the arrest lies between the two thresholds, so 0 mmHg counts as low filling (PEA) and 5 mmHg does not (VF).
    const LOSS: (p: PatientState) => Act[] = (p) => [...VASOPLEGIA(p), { t: 0, a: { type: 'perturb', target: 'volume_loss_ml_min', value: 150, rampS: 0 } }];
    expect(arrestKind('volwassene', { 'arrest.lowfill_cvp_drop_mmhg': 0 }, LOSS)).toBe('pea');
    expect(arrestKind('volwassene', { 'arrest.lowfill_cvp_drop_mmhg': 5 }, LOSS)).toBe('vf');
  });

  it('C6 arrest.child_brady_hr: bij een kind bepaalt de frequentiegrens asystolie of PEA', () => {
    // Review R6b-A.1 (B6): values within the register range (40–80/min) already separate the two.
    expect(arrestKind('zuigeling', { 'arrest.child_brady_hr': 40 })).toBe('pea');
    expect(arrestKind('zuigeling', { 'arrest.child_brady_hr': 80 })).toBe('asystole');
  });

  it('C7 rhythm.af_deficit_*: een hogere referentiefrequentie of een lagere bovengrens geeft minder polsdeficit bij AF', () => {
    const co = (o: Record<string, number>) => snapshot(runWith({ overrides: o, seconds: 300, actions: () => [{ t: 0, a: { type: 'rhythm', kind: 'af', rate: 160 } }] })).co;
    const base = co({});
    expect(co({ 'rhythm.af_deficit_ref_rate': 200 })).toBeGreaterThan(base);
    expect(co({ 'rhythm.af_deficit_max': 1 })).toBeGreaterThan(base);
    const slow = (o: Record<string, number>) => snapshot(runWith({ overrides: o, seconds: 300, actions: () => [{ t: 0, a: { type: 'rhythm', kind: 'af', rate: 60 } }] })).co;
    expect(slow({ 'rhythm.af_deficit_min': 0 })).toBeGreaterThan(slow({}));
  });

  it('C8 reexpl.control_fraction: na een resternotomie volgt de controle van de bloeding na dat deel van een re-exploratie', () => {
    const after = (f: number) => {
      let at = -1;
      let opened = -1;
      runWith({
        initial: { sternotomy: true, pacingWires: true }, overrides: { 'reexpl.control_fraction': f }, seconds: 900,
        actions: () => [{ t: 0, a: { type: 'resternotomy' } }],
        watch: (s) => { if (opened < 0 && s.support.chestOpen) { opened = s.t; at = s.support.controlAt ?? -1; } },
      });
      return at - opened;
    };
    const reexplS = valuesFor('volwassene')['reexpl.duration_s'] as number;
    expect(after(0.5)).toBeCloseTo(0.5 * reexplS, 6);
    expect(after(0.25)).toBeCloseTo(0.25 * reexplS, 6);
  });

  it('C9 par.apnea_threshold: boven de drempel ademt een verslapte patiënt niet meer zelf', () => {
    const rr = (f: number) => snapshot(runWith({ initial: SPONT, overrides: { 'par.apnea_threshold': f }, seconds: 180, actions: ROCURONIUM })).rr;
    expect(rr(0.5)).toBe(0);
    expect(rr(1)).toBeGreaterThan(0);
  });

  it('C10 vent.apnea_default_s: een langere aangenomen apneu geeft een lagere PaO2 na een spierverslapper', () => {
    const pao2 = (f: number) => snapshot(runWith({ initial: SPONT, overrides: { 'vent.apnea_default_s': f }, seconds: 150, actions: ROCURONIUM })).pao2;
    expect(pao2(300)).toBeLessThan(pao2(60));
  });

  it('C11 coag.deficit_cap: een hogere grens geeft bij een groot fibrinogeentekort meer bloeding', () => {
    const bleed = (f: number) => snapshot(runWith({ layer: 'L4', overrides: { 'coag.deficit_cap': f }, seconds: 60, actions: () => [{ t: 0, a: { type: 'coag_set', fib: 0 } }] })).bleedRate;
    expect(bleed(3)).toBeGreaterThan(bleed(1.5));
  });

  it('C12 bleed.pressure_drive_cap: bij een hoge bloeddruk begrenst de waarde het effect op de bloeding', () => {
    const bleed = (f: number) => snapshot(runWith({ layer: 'L4', overrides: { 'bleed.pressure_drive_cap': f }, seconds: 300, actions: (p) => [{ t: 0, a: { type: 'perturb', target: 'bleed_ml_h', value: 5 * p.weightKg, rampS: 0 } }, { t: 0, a: { type: 'perturb', target: 'svr_mult', value: 4, rampS: 0 } }] })).bleedRate;
    expect(bleed(1)).toBeLessThan(bleed(3));
  });

  it('C13 hemo.dia_frac_min: een grotere kleinste diastolefractie geeft bij een snelle AF met lage output minder ischemie', () => {
    const isch = (f: number) => snapshot(runWith({ overrides: { 'hemo.dia_frac_min': f }, seconds: 900, actions: () => [{ t: 0, a: { type: 'rhythm', kind: 'af', rate: 240 } }, { t: 0, a: { type: 'perturb', target: 'contractility_mult', value: 0.4, rampS: 0 } }] })).ischemia;
    // A minimum above the diastolic fraction at both rates removes the penalty of the fast rate on coronary supply.
    expect(isch(0.9)).toBeLessThan(isch(0.1));
  });

  it('C14 alarm.apnea_rr: de grens van het apneualarm', () => {
    const apnea = ALARMS.find((a) => a.id === 'apnea');
    const on = (f: number) => apnea?.check({ rr: 4 } as never, readMonitorParams(valuesFor('volwassene', { 'alarm.apnea_rr': f })).alarm, { spontaneous: true } as never).on;
    expect(on(3)).toBe(false);
    expect(on(5)).toBe(true);
  });

  it('C15 lab.noise_pvo2_rel: zonder ruis is de veneuze pO2 precies de modelwaarde', () => {
    const p = makePatient({ layer: 'L5' });
    const s = snapshot(p);
    const pvo2 = (f: number) => sampleLab('vbg', s, p, readMonitorParams(valuesFor('volwassene', { 'lab.noise_pvo2_rel': f })), 12345, 1).result.values.pvo2;
    expect(pvo2(0)).toBe(Math.max(1, s.pvo2));
    expect(pvo2(1)).not.toBe(pvo2(0));
    expect(Math.abs((pvo2(1) as number) - s.pvo2)).toBeCloseTo(2 * Math.abs((pvo2(0.5) as number) - s.pvo2), 9);
  });

  it('C16 interp.drain_clotted_patency: de grens waaronder het onderzoek stolsels in de drains ziet', () => {
    const p = runWith({ seconds: 700, actions: () => [{ t: 0, a: { type: 'perturb', target: 'drain_patency', value: 0.3, rampS: 600 } }] });
    const s = snapshot(p);
    const mp = (f: number) => readMonitorParams(valuesFor('volwassene', { 'interp.drain_clotted_patency': f }));
    expect(appearance(s, p, mp(0.5)).drainClotted).toBe(true);
    expect(appearance(s, p, mp(0.2)).drainClotted).toBe(false);
    const drains = (f: number) => findings(s, p, mp(f), {}).find((x) => x.startsWith('Drains:')) ?? '';
    expect(drains(0.5)).toContain('stolsels zichtbaar');
    expect(drains(0.2)).toContain('geen stolsels');
  });

  it('C17 echo.*: de weergavegrenzen van de echo', () => {
    const p = makePatient({ layer: 'L5' });
    const s0 = snapshot(p);
    const echo = (s: Snapshot, o: Record<string, number>) => echoReport(s, p, readMonitorParams(valuesFor('volwassene', o))).values;
    const strong = { ...s0, contractilityLV: 10, contractilityRV: 10 };
    const weak = { ...s0, contractilityLV: 0.01, contractilityRV: 0.01 };
    expect(echo(strong, { 'echo.ef_max': 0.7 }).lvef).toBeCloseTo(70, 9);
    expect(echo(weak, { 'echo.ef_min': 0.2 }).lvef).toBeCloseTo(20, 9);
    expect(echo(strong, { 'echo.contractility_max': 2 }).tapse).toBeGreaterThan(echo(strong, {}).tapse as number);
    expect(echo(weak, { 'echo.contractility_min': 0.4 }).tapse).toBeGreaterThan(echo(weak, {}).tapse as number);
    const full = { ...s0, cvp: s0.cvp + 200, lap: s0.lap + 200 };
    const empty = { ...s0, cvp: s0.pit - 50, lap: s0.pit - 50 };
    expect(echo(full, { 'echo.fill_max': 5 }).lvedd).toBeGreaterThan(echo(full, {}).lvedd as number);
    expect(echo(empty, { 'echo.fill_min': 0.5 }).lvedd).toBeGreaterThan(echo(empty, {}).lvedd as number);
    expect(echo(empty, { 'echo.vci_var_max': 40 }).vciVar).toBeCloseTo(40, 9);
    expect(echo(full, { 'echo.vci_var_min': 10 }).vciVar).toBeCloseTo(10, 9);
    expect(echo({ ...s0, vPeri: 5000 }, { 'echo.effusion_max_mm': 20 }).effusion).toBeCloseTo(20, 9);
  });
});
