// Herstel van review R17.3a (issue #91): B1 en B5 (monitor), B2, B3 en B4 (de afgedrukte uitslag).
import { describe, expect, it } from 'vitest';
import { defaultRegister, resolveParameters } from '@dsim/parameters';
import { readEcgParams } from '@dsim/physio-engine';
import { DEFAULT_INPUTS, SignalGenerator, type SignalInputs } from '../monitor/signals';
import { qrsSignFor } from './monitor-inputs';

const P = readEcgParams(resolveParameters(defaultRegister(), { population: 'volwassene', ageYears: 60, weightKg: 75 }).values);

describe('B5: een pacingwissel keert een al begonnen monitorcomplex niet om', () => {
  const basis: SignalInputs = { ...DEFAULT_INPUTS, rhythm: 'avb3', hr: 70, atrialRate: 140, pacing: 'uit', paced: false, pacedAtria: false };
  const met = (v: SignalInputs): SignalInputs => ({ ...v, qrsSign: qrsSignFor(v, P) });
  const gepaced: SignalInputs = { ...basis, hr: 120, pacing: 'VVI', paced: true };
  /** Both generators run the same 48 ms; the second one switches inputs; then both are sampled at `na` seconds. */
  function vergelijk(van: SignalInputs, naar: SignalInputs, wissel: number, bemonster: number) {
    const a = new SignalGenerator();
    const b = new SignalGenerator();
    a.inputs = met(van);
    b.inputs = met(van);
    for (let j = 0; j <= 12; j++) { a.advance(j / 250); b.advance(j / 250); }
    b.inputs = met(naar);
    a.advance(wissel + 0.004);
    b.advance(wissel + 0.004);
    return { zonder: a.sample('ecg', bemonster), met: b.sample('ecg', bemonster) };
  }
  it('de lopende escapeslag behoudt zijn polariteit na het inschakelen van VVI (proef van de reviewer)', () => {
    const r = vergelijk(basis, gepaced, 0.048, 0.052);
    expect(Math.sign(r.met)).toBe(Math.sign(r.zonder));
    expect(r.met).toBeCloseTo(r.zonder, 6);
  });
  it('ook de omgekeerde wissel (VVI uit) tijdens de T-top laat de lopende slag ongemoeid', () => {
    const r = vergelijk(gepaced, basis, 0.048, 0.052);
    expect(r.met).toBeCloseTo(r.zonder, 6);
    const t = vergelijk(gepaced, basis, 0.2, 0.204);
    expect(t.met).toBeCloseTo(t.zonder, 6);
  });
});
