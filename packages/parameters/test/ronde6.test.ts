// Round 6: where a value comes from (gemeten, geschat, onbekend) and drawing a patient around the case's own value.
import { describe, expect, it } from 'vitest';
import { applyOverrides, defaultRegister, herkomst, resolveParameters, sampleParameters, triangular } from '../src';

const reg = defaultRegister();
const adult = () => resolveParameters(reg, { population: 'volwassene', ageYears: 60, weightKg: 80 });
/** A small integer LCG (uniform on [0, 1)) so the tests need no engine. */
function lcg(seed = 12345) {
  let x = seed >>> 0;
  return () => {
    x = (x * 1664525 + 1013904223) % 4294967296;
    return x / 4294967296;
  };
}

describe('ronde 6: herkomst per parameter', () => {
  it('de startwaarden die je aan bed meet, zijn in het register gemarkeerd', () => {
    for (const id of ['hemo.hr0', 'hemo.map0', 'hemo.sbp0', 'hemo.cvp0', 'hemo.ci0', 'hemo.lap0', 'hemo.mpap0', 'hemo.spap0', 'o2.hb0']) {
      expect(reg.byId.get(id)?.[0]?.measurable, id).toBe(true);
    }
    expect(reg.byId.get('hemo.beta_lv')?.[0]?.measurable).toBeUndefined();
    expect(reg.byId.get('baro.gain')?.[0]?.measurable).toBeUndefined();
  });

  it('een startwaarde van de patiënt is gemeten; een profielwaarde of een modelparameter van de casus is geschat', () => {
    const r = adult();
    const o = applyOverrides(r, { 'hemo.map0': 72, 'hemo.beta_lv': 0.9 }, 'scenario X (patiënt)');
    expect(herkomst(o.info['hemo.map0']!)).toBe('gemeten');
    expect(herkomst(o.info['hemo.beta_lv']!)).toBe('geschat');
    expect(herkomst(r.info['hemo.map0']!)).toBe('geschat');
    expect(herkomst(r.info['baro.gain']!)).toBe('geschat');
  });

  it('een getrokken eigenschap is onbekend; een getrokken startwaarde blijft gemeten (je ziet hem op de monitor)', () => {
    const o = applyOverrides(adult(), { 'hemo.map0': 72 }, 'scenario X (patiënt)');
    const s = sampleParameters(o, [{ id: 'baro.gain', spread: 0.5 }, { id: 'hemo.map0', spread: 0.3 }], lcg());
    expect(herkomst(s.info['baro.gain']!)).toBe('onbekend');
    expect(herkomst(s.info['hemo.map0']!)).toBe('gemeten');
    expect(s.info['baro.gain']?.typical).toBe(4);
    expect(s.info['hemo.map0']?.typical).toBe(72);
  });
});

describe('ronde 6: trekken rond de waarde van de casus', () => {
  it('trekt rond een waarde van de casus die buiten het populatiebereik ligt, zonder hem terug te trekken', () => {
    const inf = resolveParameters(reg, { population: 'zuigeling', ageYears: 0.4, weightKg: 6 });
    // pvr.stress_gain: infant 1.0 (0–2); a case with a reactive pulmonary vasculature sets 2.0.
    const o = applyOverrides(inf, { 'pvr.stress_gain': 2.0 }, 'scenario K (profiel)');
    expect(o.info['pvr.stress_gain']?.register_value).toBe(1.0);
    const u = lcg(77);
    const vals = Array.from({ length: 200 }, () => sampleParameters(o, [{ id: 'pvr.stress_gain', spread: 0.3 }], u).values['pvr.stress_gain'] as number);
    expect(Math.min(...vals)).toBeGreaterThanOrEqual(2.0 * (1 - 0.3) - 1e-9);
    expect(Math.max(...vals)).toBeLessThanOrEqual(2.0 * (1 + 0.3) + 1e-9);
    expect(Math.max(...vals)).toBeGreaterThan(2.0);
  });

  it('zonder override: binnen het populatiebereik, met spreiding 1 tot aan de grenzen', () => {
    const r = adult();
    const s = sampleParameters(r, [{ id: 'hemo.hr0', spread: 1 }], lcg());
    expect(s.info['hemo.hr0']?.sample_low).toBeCloseTo(60, 9);
    expect(s.info['hemo.hr0']?.sample_high).toBeCloseTo(100, 9);
  });

  it('meestal dicht bij typisch, zelden aan de rand (driehoeksverdeling)', () => {
    const u = lcg(31);
    const d = Array.from({ length: 4000 }, () => triangular(u));
    expect(Math.min(...d)).toBeGreaterThanOrEqual(-1);
    expect(Math.max(...d)).toBeLessThanOrEqual(1);
    // Triangular: three quarters of the draws within half of the room (uniform: half).
    const inner = d.filter((x) => Math.abs(x) <= 0.5).length / d.length;
    expect(inner).toBeGreaterThan(0.7);
    expect(inner).toBeLessThan(0.8);
  });

  it('spreiding 0 verandert niets; dezelfde trekking geeft dezelfde waarde', () => {
    const r = adult();
    expect(sampleParameters(r, [{ id: 'baro.gain', spread: 0 }], lcg()).values['baro.gain']).toBe(4);
    expect(sampleParameters(r, [{ id: 'baro.gain', spread: 0.5 }], lcg(5)).values['baro.gain']).toBe(
      sampleParameters(r, [{ id: 'baro.gain', spread: 0.5 }], lcg(5)).values['baro.gain'],
    );
  });
});
