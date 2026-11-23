import { describe, expect, it } from 'vitest';
import {
  buildRegister,
  defaultRegister,
  resolveParameters,
  applyOverrides,
  sampleParameters,
  profileDefaults,
  POPULATIONS,
  RegisterEntry,
  formatNumber,
  convert,
} from '../src';

describe('parameterregister (§8.3)', () => {
  const reg = defaultRegister();

  it('valideert alle registerbestanden met het schema', () => {
    expect(reg.entries.length).toBeGreaterThan(200);
    for (const e of reg.entries) expect(() => RegisterEntry.parse(e)).not.toThrow();
  });

  it('elke regel heeft de velden uit §8.3 en standaard validation_status placeholder', () => {
    for (const e of reg.entries) {
      for (const f of ['id', 'description', 'unit', 'value', 'range_low', 'range_high', 'population', 'source', 'confidence', 'reviewed_by', 'reviewed_on', 'validation_status']) {
        expect(e, `${e.id} mist ${f}`).toHaveProperty(f);
      }
      expect(e.validation_status).toBe('placeholder');
      expect(e.range_low).toBeLessThanOrEqual(e.value);
      expect(e.value).toBeLessThanOrEqual(e.range_high);
    }
  });

  it('weigert een voorbeeldparameter met een waarde buiten het bereik', () => {
    const bad = {
      group: 'x', title: 'x', row_format: ['population', 'value', 'range_low', 'range_high'],
      parameters: [{ id: 'x.y', description: 'test', unit: '-', source: 'test', confidence: 'low', reviewed_by: null, reviewed_on: null, validation_status: 'placeholder', rows: [['alle', 5, 0, 1]] }],
    };
    expect(() => buildRegister([bad])).toThrow();
  });

  it('weigert dubbele ids en ongeldige statussen', () => {
    const base = { id: 'x.y', description: 'test', unit: '-', source: 'test', confidence: 'low', reviewed_by: null, reviewed_on: null, validation_status: 'placeholder', rows: [['alle', 0.5, 0, 1]] };
    const f = (params: unknown[]) => ({ group: 'x', title: 'x', row_format: ['population', 'value', 'range_low', 'range_high'], parameters: params });
    expect(() => buildRegister([f([base, base])])).toThrow(/dubbele/);
    expect(() => buildRegister([f([{ ...base, validation_status: 'goedgekeurd' }])])).toThrow();
  });

  it('lost voor elk profiel elke parameter op zonder terugval op het dichtstbijzijnde profiel', () => {
    for (const pop of POPULATIONS) {
      const d = profileDefaults(reg, pop);
      const r = resolveParameters(reg, { population: pop, ageYears: d.ageYears, weightKg: d.weightKg });
      for (const info of Object.values(r.info)) {
        expect(info.method, `${pop}: ${info.id}`).not.toBe('dichtstbijzijnd');
        expect(Number.isFinite(info.value)).toBe(true);
      }
    }
  });

  it('interpoleert adolescenten tussen kind en volwassene', () => {
    const r12 = resolveParameters(reg, { population: 'adolescent', ageYears: 12, weightKg: 45 });
    const r18 = resolveParameters(reg, { population: 'adolescent', ageYears: 18, weightKg: 65 });
    const k = resolveParameters(reg, { population: 'kind', ageYears: 10, weightKg: 30 });
    const v = resolveParameters(reg, { population: 'volwassene', ageYears: 40, weightKg: 75 });
    expect(r12.values['hemo.hr0']).toBeCloseTo(k.values['hemo.hr0'] as number, 9);
    expect(r18.values['hemo.hr0']).toBeCloseTo(v.values['hemo.hr0'] as number, 9);
    expect(r12.info['hemo.hr0']?.method).toBe('interpolatie');
  });

  it('schaalt allometrisch met X = Xref·(W/Wref)^b', () => {
    const r = resolveParameters(reg, { population: 'zuigeling', ageYears: 0.5, weightKg: 7.5 });
    expect(r.info['pulm.c_pul']?.method).toBe('allometrisch');
    expect(r.values['pulm.c_pul']).toBeCloseTo(12 * Math.pow(7.5 / 75, 1), 9);
    expect(r.values['pulm.r_vr_pul']).toBeCloseTo(0.5 * Math.pow(7.5 / 75, -0.75), 9);
  });

  it('markeert overrides buiten het bereik en weigert onbekende ids', () => {
    const r = resolveParameters(reg, { population: 'volwassene', ageYears: 60, weightKg: 80 });
    const o = applyOverrides(r, { 'hemo.ci0': 1.8 }, 'scenario V4');
    expect(o.values['hemo.ci0']).toBe(1.8);
    expect(o.info['hemo.ci0']?.out_of_range).toBe(true);
    expect(() => applyOverrides(r, { 'bestaat.niet': 1 }, 'x')).toThrow();
  });

  it('samplet deterministisch binnen het bereik', () => {
    const r = resolveParameters(reg, { population: 'volwassene', ageYears: 60, weightKg: 80 });
    let s = 0.123;
    const u = () => (s = (s * 9301 + 49297) % 233280 / 233280);
    const a = sampleParameters(r, [{ id: 'hemo.hr0', spread: 1 }], u);
    s = 0.123;
    const b = sampleParameters(r, [{ id: 'hemo.hr0', spread: 1 }], u);
    expect(a.values['hemo.hr0']).toBe(b.values['hemo.hr0']);
    expect(a.values['hemo.hr0']).toBeGreaterThanOrEqual(60);
    expect(a.values['hemo.hr0']).toBeLessThanOrEqual(100);
  });
});

describe('eenhedenprofiel (§8.6)', () => {
  it('rekent Hb en bloedgassen om naar Nederlandse eenheden', () => {
    expect(convert(10, 'hb', 'nl')).toBeCloseTo(6.206, 6);
    expect(convert(40, 'gas', 'nl')).toBeCloseTo(5.333, 3);
    expect(convert(40, 'gas', 'internationaal')).toBe(40);
  });
  it('gebruikt een decimale komma en een echt minteken', () => {
    expect(formatNumber(36.42, 1)).toBe('36,4');
    expect(formatNumber(-6, 0)).toBe('−6');
    expect(formatNumber(0.4, 2)).toBe('0,40');
  });
});
