// Herstel van review R17.3a (issue #91): B1 en B5 (monitor), B2, B3 en B4 (de afgedrukte uitslag).
import { describe, expect, it } from 'vitest';
import { defaultRegister, resolveParameters } from '@dsim/parameters';
import { ecg12Seed, readEcgParams } from '@dsim/physio-engine';
import { ScenarioRunner } from '@dsim/scenario';
import { scenarioById } from '@dsim/content';
import { check } from '../../../../content/test/ecg-controle';
import { measure } from '../../../../content/test/ecg-meten';
import { ecgSheetData } from './Results';
import { DEFAULT_INPUTS, SignalGenerator, type SignalInputs } from '../monitor/signals';
import { inputsFrom, qrsSignFor } from './monitor-inputs';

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

describe('B1: monitor en ECG volgen de boezemfrequentie van het model, ook bij JET', () => {
  const k7 = (t: number) => {
    const sc = structuredClone(scenarioById('K7')!);
    const r = new ScenarioRunner(sc, { variant: 0 });
    r.runFor(t);
    r.act({ type: 'lab_request', test: 'ecg' });
    r.runFor(100);
    const l = r.labs.find((x) => x.ecg)!;
    return { r, ecg: l.ecg!, params: readEcgParams(r.params!.values), seed: ecg12Seed(r.runlog.seed, l.id) };
  };
  it.each([120, 300])('K7 onbehandeld op %i s: de losse P-toppen op het afgedrukte ECG staan op de opgeslagen boezemfrequentie (± 3 %)', (t) => {
    const { ecg, params, seed } = k7(t);
    expect(ecg.rhythm).toBe('jet');
    const m = measure(ecgSheetData(ecg, params, seed));
    expect(m.atrial?.kind).toBe('los');
    expect(Math.abs(m.atrial!.rate! - ecg.atrialRate) / ecg.atrialRate).toBeLessThanOrEqual(0.03);
    expect(check(ecg, params, m).filter((c) => !c.ok)).toEqual([]);
  });
  it.each([100, 150, 190])('bij JET op 205/min en sinusfrequentie %i/min tekent het ECG de P-toppen daarop', (sinus) => {
    const jet = { rhythm: 'jet' as const, hr: 205, paced: false, pacing: 'uit' as const, cpr: false, ischemia: false, pacedAtria: false, atrialRate: sinus };
    const m = measure(ecgSheetData(jet, P, 4));
    expect(Math.abs(m.atrial!.rate! - sinus) / sinus).toBeLessThanOrEqual(0.03);
  });
  it('de monitor krijgt voor JET dezelfde boezemfrequentie als de opgeslagen uitslag', () => {
    const { r, ecg } = k7(120);
    expect(ecg.rhythm).toBe('jet');
    expect(inputsFrom(r).atrialRate).toBe(r.snap.atrialRate);
    // The stored result and the monitor read the same model value (the run went on 100 s after the request: close, not equal).
    expect(Math.abs(inputsFrom(r).atrialRate - ecg.atrialRate) / ecg.atrialRate).toBeLessThanOrEqual(0.03);
  });
});
