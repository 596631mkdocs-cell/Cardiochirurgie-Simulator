// Review R6b-A.1 (issue #7), engine side. Each finding first as a failing test, then the fix.

import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { numbersIn, numbersInDir } from './source-numbers';
import { defaultRegister } from '@dsim/parameters';
import { effectiveFio2, readMonitorParams, rhythmEffect, sampleLab, snapshot, step, type PatientState } from '../src';
import { makePatient } from './helpers';
const values = (code: string) => numbersIn('x.ts', code).map((n) => n.value);

describe('review R6b-A.1 · B5 de scanner vindt ook constante berekeningen en submappen', () => {
  it('positieve proeven: wetenschappelijke notatie, een standaardwaarde, een interpolatie, een macht', () => {
    expect(values('const a = 1.25e-3;')).toContain(1.25e-3);
    expect(values('function f(limit = 0.25) { return limit; }')).toContain(0.25);
    expect(values('const t = `${x * 7}`;')).toContain(7);
    expect(values('const y = x ** 2;')).toContain(2);
  });

  it('negatieve proef: een getal in gewone schermtekst telt niet', () => {
    expect(values('const s = "rr < 3"; const t = `ademfrequentie 7 per minuut`; // 0.5')).toEqual([]);
  });

  it('een volledig constante rekenuitdrukking telt als haar uitkomst', () => {
    expect(values('export function rate(x = 1 / (1 + 1)) { return x ** (1 + 1); }')).toEqual([0.5, 2]);
    expect(values('const t = `${x * (3 + 4)}`;')).toEqual([7]);
    expect(values('const k = -(2 * 3);')).toEqual([-6]);
    // 0 and 1 stay ignorable only when they are the result, not when they hide a value: (2 - 1) is still 1.
    expect(values('const k = 2 - 1;')).toEqual([1]);
  });

  it('een getal in een tekst dat de code omzet, telt ook', () => {
    expect(values('const v = Number("0.5");')).toEqual([0.5]);
    // A conversion is a constant too, so the whole sum folds into one value.
    expect(values("const v = parseFloat('0.75') + parseInt('12', 10);")).toEqual([12.75]);
    expect(values("const v = Number(x);")).toEqual([]);
  });

  it('de scanner loopt de bronboom recursief af', () => {
    const dir = mkdtempSync(join(tmpdir(), 'r6ba1-b5-'));
    mkdirSync(join(dir, 'kliniek'));
    writeFileSync(join(dir, 'kliniek', 'drempel.ts'), 'export const flow = 7;\n');
    const found = numbersInDir(dir);
    expect(found.map((n) => [n.file, n.value])).toEqual([['kliniek/drempel.ts', 7]]);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// B4: model choices outside C1–C17 that a learner can notice now come from the register (C18–C21).
// ---------------------------------------------------------------------------------------------------------------

describe('review R6b-A.1 · B4 modelkeuzes buiten C1–C17 komen uit het register', () => {
  it('C18 ecmo.off_flow_lpm: onder de afkapwaarde telt de ECMO als uit en wacht een nieuwe start de opzettijd', () => {
    const run = (flow: number, overrides?: Record<string, number>) => {
      let s = makePatient({ population: 'neonaat', layer: 'L5', overrides });
      s = { ...s, support: { ...s.support, ecmoFlow: flow, ecmoTarget: 0, ecmoAt: 0 } };
      s = step(s, 1, []);
      s = step(s, 1, [{ type: 'ecmo', flowLpm: 0.2 }]);
      return s.support;
    };
    // The review's boundary case, unchanged with the default (0.05 L/min).
    expect(run(0.049).ecmoFlow).toBe(0);
    expect(run(0.049).ecmoAt).toBe(2401);
    expect(run(0.055).ecmoFlow).toBeGreaterThan(0.05);
    // A lower cut-off from the register keeps the circuit running at 0.049 L/min.
    expect(run(0.049, { 'ecmo.off_flow_lpm': 0.04 }).ecmoFlow).toBeGreaterThan(0.04);
  });

  it('C19 o2dev.pif_min_lpm: de ondergrens van de piekinspiratoire flow bepaalt de verdunning bij high flow', () => {
    const fio2 = (overrides?: Record<string, number>) => {
      const p = makePatient({ population: 'neonaat', layer: 'L5', overrides }).p;
      return effectiveFio2({ mode: 'spontaneous', device: 'highflow', flowLpm: 0.5, fio2: 1, peep: 0 }, p, 0.5 / p.o2dev.pifPerVe);
    };
    expect(fio2()).toBeCloseTo(0.605, 9);
    // With a floor at the patient's own peak demand (0.5 L/min) the set flow covers it: no room air.
    expect(fio2({ 'o2dev.pif_min_lpm': 0.5 })).toBe(1);
  });

  it('C20 lab.po2_report_min_mmhg: de laagste pO2 op een bloedgasuitslag', () => {
    const p = makePatient({ layer: 'L5' });
    const base = defaultRegister();
    const values = (overrides: Record<string, number>) => Object.fromEntries([...base.byId].map(([id, rows]) => [id, overrides[id] ?? ((rows.find((x) => x.population === 'volwassene') ?? rows.find((x) => x.population === 'alle') ?? rows[0])?.value as number)]));
    const lab = (po2: number, overrides: Record<string, number> = {}) => {
      const mp = readMonitorParams(values({ 'lab.noise_po2': 0, ...overrides }));
      const s = { ...snapshot(p), pao2: po2, pvo2: po2 };
      return [sampleLab('abg', s, p, mp, 1, 1).result.values.po2, sampleLab('vbg', s, p, mp, 1, 2).result.values.pvo2];
    };
    expect([0.25, 0.75, 1.25].map((x) => lab(x))).toEqual([[1, 1], [1, 1], [1.25, 1.25]]);
    expect([0.25, 0.75, 1.25].map((x) => lab(x, { 'lab.po2_report_min_mmhg': 0.5 }))).toEqual([[0.5, 0.5], [0.75, 0.75], [1.25, 1.25]]);
  });

  it('C21 rhythm.af_deficit_exponent: de vorm van het polsdeficit bij AF', () => {
    const sv = (overrides?: Record<string, number>) => {
      let s: PatientState = makePatient({ layer: 'L5', overrides });
      s = step(s, 1, [{ type: 'rhythm', kind: 'af', rate: 150 }]);
      return rhythmEffect(s, 150, 1, 0, s.p.temp0).svFactor;
    };
    expect(sv()).toBeCloseTo(0.62, 2);
    expect(sv({ 'rhythm.af_deficit_exponent': 1 })).toBeCloseTo(0.68, 2);
  });
});
