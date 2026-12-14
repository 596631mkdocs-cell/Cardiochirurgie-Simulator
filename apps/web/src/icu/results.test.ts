// Ronde 3 (C4): de getekende ritmestrook volgt de opgeslagen uitslag: ritme, frequentie, pacing en ST-segment.
// Ronde 17.3a (A12): de strook is nu afleiding II van het 12-afleidingen-ECG (500 Hz, registeramplitudes). Herschreven
// met reden: QRS-toppen tellen tot 2 mV (was 1,1 mV, de monitorsjabloon), en een pacemakerspike is een sprong van meer
// dan 0,6 mV tussen twee monsters in plaats van een waarde boven 1,1 mV. Wat elke test eist, is gelijk gebleven.
import { describe, expect, it } from 'vitest';
import { defaultRegister, resolveParameters } from '@dsim/parameters';
import { readEcgParams } from '@dsim/physio-engine';
import type { LabResult } from '@dsim/physio-engine';
import { stripSamples } from './Results';

type Ecg = NonNullable<LabResult['ecg']>;
/** Round 17.3a: the strip is lead II of the 12-lead ECG; it needs the register values of a population (adult here). */
const P = readEcgParams(resolveParameters(defaultRegister(), { population: 'volwassene', ageYears: 60, weightKg: 75 }).values);
const ecg = (rhythm: Ecg['rhythm'], hr: number, extra: Partial<Ecg> = {}): Ecg => ({ rhythm, hr, paced: false, pacing: 'uit', cpr: false, ischemia: false, pacedAtria: false, atrialRate: 80, ...extra });

/** Peaks above `lo` (and below `hi`), at least 0.2 s apart: the QRS complexes. */
function peaks(v: number[], dt: number, lo = 0.6, hi = 2): number[] {
  const out: number[] = [];
  for (let i = 1; i < v.length - 1; i++) {
    const x = v[i] as number;
    if (x > lo && x < hi && x >= (v[i - 1] as number) && x > (v[i + 1] as number) && (!out.length || (i - (out[out.length - 1] as number)) * dt > 0.2)) out.push(i);
  }
  return out;
}
/** Rising edge of a pacing spike: a jump of more than 0.6 mV between two samples. */
const spikeAt = (v: number[], i: number) => (v[i] as number) - (v[i - 1] as number) > 0.6;
const intervals = (p: number[], dt: number) => p.slice(1).map((x, i) => (x - (p[i] as number)) * dt);
const cv = (x: number[]) => {
  const m = x.reduce((a, b) => a + b, 0) / x.length;
  return Math.sqrt(x.reduce((a, b) => a + (b - m) ** 2, 0) / x.length) / m;
};
/** Width of the complex at peak index i: time above 0.4 mV. */
function width(v: number[], i: number, dt: number): number {
  let a = i;
  let b = i;
  while (a > 0 && (v[a - 1] as number) > 0.4) a--;
  while (b < v.length - 1 && (v[b + 1] as number) > 0.4) b++;
  return (b - a + 1) * dt;
}

describe('C4: de ritmestrook', () => {
  it('sinusritme is regelmatig, met de frequentie van de uitslag', () => {
    const { v, dt } = stripSamples(ecg('sinus', 90), P, 1);
    const p = peaks(v, dt);
    expect(p.length).toBeGreaterThanOrEqual(14);
    expect(p.length).toBeLessThanOrEqual(16);
    expect(cv(intervals(p, dt))).toBeLessThan(0.02);
  });
  it('boezemfibrilleren is onregelmatig onregelmatig', () => {
    const { v, dt } = stripSamples(ecg('af', 150), P, 2);
    expect(cv(intervals(peaks(v, dt), dt))).toBeGreaterThan(0.1);
  });
  it('het ontsnappingsritme bij een totaal AV-blok is breed, sinusritme smal', () => {
    const s = stripSamples(ecg('sinus', 90), P, 3);
    const w = stripSamples(ecg('avb3', 60), P, 3);
    const ws = peaks(s.v, s.dt).map((i) => width(s.v, i, s.dt));
    const ww = peaks(w.v, w.dt).map((i) => width(w.v, i, w.dt));
    // 17.3a: the Hann-shaped R of the 12-lead model is broader at 0.4 mV than the monitor's Gaussian (40 ms): the escape
    // complex has to be clearly wider, by at least half again.
    expect(Math.max(...ws)).toBeLessThan(0.045);
    expect(Math.min(...ww)).toBeGreaterThan(1.5 * Math.max(...ws));
  });
  it('AV-sequentieel pacen toont twee spikes per slag', () => {
    const { v } = stripSamples(ecg('avb3', 120, { paced: true, pacing: 'DDD', pacedAtria: true }), P, 4);
    let spikes = 0;
    for (let i = 1; i < v.length; i++) if (spikeAt(v, i)) spikes++;
    expect(spikes).toBeGreaterThanOrEqual(38);
    expect(spikes).toBeLessThanOrEqual(42);
  });
  it('ronde 4, eigen controle: DDD die de boezems volgt toont per slag een eigen P-top en daarna één kamerspike', () => {
    const { v, dt } = stripSamples(ecg('avb3', 150, { paced: true, pacing: 'DDD', pacedAtria: false, atrialRate: 150 }), P, 4);
    const at: number[] = [];
    for (let i = 1; i < v.length; i++) if (spikeAt(v, i)) at.push(i);
    expect(at.length).toBeGreaterThanOrEqual(23);
    expect(at.length).toBeLessThanOrEqual(26);
    // Before each ventricular spike, within the AV delay: the P wave.
    const withP = at.filter((i) => i > 0.2 / dt).filter((i) => Math.max(...v.slice(i - Math.round(0.12 / dt), i - Math.round(0.05 / dt))) > 0.1);
    expect(withP.length).toBe(at.filter((i) => i > 0.2 / dt).length);
  });
  it('asystolie is vrijwel vlak, ventrikelfibrilleren niet', () => {
    const a = stripSamples(ecg('asystole', 0), P, 5).v;
    const f = stripSamples(ecg('vf', 0), P, 5).v;
    expect(Math.max(...a.map(Math.abs))).toBeLessThan(0.05);
    expect(Math.max(...f) - Math.min(...f)).toBeGreaterThan(0.8);
  });
  it('ischemie geeft ST-depressie na het QRS-complex', () => {
    const plain = stripSamples(ecg('sinus', 80), P, 6);
    const isch = stripSamples(ecg('sinus', 80, { ischemia: true }), P, 6);
    const st = (s: { v: number[]; dt: number }) => {
      const p = peaks(s.v, s.dt);
      const k = Math.round(0.1 / s.dt);
      const at = p.filter((i) => i + k < s.v.length).map((i) => s.v[i + k] as number);
      return at.reduce((a, b) => a + b, 0) / at.length;
    };
    expect(st(isch) - st(plain)).toBeLessThan(-0.1);
  });
});
