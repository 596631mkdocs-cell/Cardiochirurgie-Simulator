// Ronde 3 (C4): de getekende ritmestrook volgt de opgeslagen uitslag: ritme, frequentie, pacing en ST-segment.
import { describe, expect, it } from 'vitest';
import type { LabResult } from '@dsim/physio-engine';
import { stripSamples } from './Results';

type Ecg = NonNullable<LabResult['ecg']>;
const ecg = (rhythm: Ecg['rhythm'], hr: number, extra: Partial<Ecg> = {}): Ecg => ({ rhythm, hr, paced: false, pacing: 'uit', cpr: false, ischemia: false, pacedAtria: false, atrialRate: 80, ...extra });

/** Peaks above `lo` (and below `hi`), at least 0.2 s apart: the QRS complexes (pacing spikes are above `hi`). */
function peaks(v: number[], dt: number, lo = 0.6, hi = 1.1): number[] {
  const out: number[] = [];
  for (let i = 1; i < v.length - 1; i++) {
    const x = v[i] as number;
    if (x > lo && x < hi && x >= (v[i - 1] as number) && x > (v[i + 1] as number) && (!out.length || (i - (out[out.length - 1] as number)) * dt > 0.2)) out.push(i);
  }
  return out;
}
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
    const { v, dt } = stripSamples(ecg('sinus', 90), 90, 1);
    const p = peaks(v, dt);
    expect(p.length).toBeGreaterThanOrEqual(14);
    expect(p.length).toBeLessThanOrEqual(16);
    expect(cv(intervals(p, dt))).toBeLessThan(0.02);
  });
  it('boezemfibrilleren is onregelmatig onregelmatig', () => {
    const { v, dt } = stripSamples(ecg('af', 150), 90, 2);
    expect(cv(intervals(peaks(v, dt), dt))).toBeGreaterThan(0.1);
  });
  it('het ontsnappingsritme bij een totaal AV-blok is breed, sinusritme smal', () => {
    const s = stripSamples(ecg('sinus', 90), 90, 3);
    const w = stripSamples(ecg('avb3', 60), 150, 3);
    const ws = peaks(s.v, s.dt).map((i) => width(s.v, i, s.dt));
    const ww = peaks(w.v, w.dt).map((i) => width(w.v, i, w.dt));
    expect(Math.max(...ws)).toBeLessThan(0.035);
    expect(Math.min(...ww)).toBeGreaterThan(0.05);
  });
  it('AV-sequentieel pacen toont twee spikes per slag', () => {
    const { v } = stripSamples(ecg('avb3', 120, { paced: true, pacing: 'DDD', pacedAtria: true }), 150, 4);
    let spikes = 0;
    for (let i = 1; i < v.length; i++) if ((v[i] as number) > 1.1 && (v[i - 1] as number) <= 1.1) spikes++;
    expect(spikes).toBeGreaterThanOrEqual(38);
    expect(spikes).toBeLessThanOrEqual(42);
  });
  it('ronde 4, eigen controle: DDD die de boezems volgt toont per slag een eigen P-top en daarna één kamerspike', () => {
    const { v, dt } = stripSamples(ecg('avb3', 150, { paced: true, pacing: 'DDD', pacedAtria: false, atrialRate: 150 }), 150, 4);
    const at: number[] = [];
    for (let i = 1; i < v.length; i++) if ((v[i] as number) > 1.1 && (v[i - 1] as number) <= 1.1) at.push(i);
    expect(at.length).toBeGreaterThanOrEqual(23);
    expect(at.length).toBeLessThanOrEqual(26);
    // Before each ventricular spike, within the AV delay: the P wave.
    const withP = at.filter((i) => i > 0.2 / dt).filter((i) => Math.max(...v.slice(i - Math.round(0.12 / dt), i - Math.round(0.05 / dt))) > 0.1);
    expect(withP.length).toBe(at.filter((i) => i > 0.2 / dt).length);
  });
  it('asystolie is vrijwel vlak, ventrikelfibrilleren niet', () => {
    const a = stripSamples(ecg('asystole', 0), 90, 5).v;
    const f = stripSamples(ecg('vf', 0), 90, 5).v;
    expect(Math.max(...a.map(Math.abs))).toBeLessThan(0.05);
    expect(Math.max(...f) - Math.min(...f)).toBeGreaterThan(0.8);
  });
  it('ischemie geeft ST-depressie na het QRS-complex', () => {
    const plain = stripSamples(ecg('sinus', 80), 90, 6);
    const isch = stripSamples(ecg('sinus', 80, { ischemia: true }), 90, 6);
    const st = (s: { v: number[]; dt: number }) => {
      const p = peaks(s.v, s.dt);
      const k = Math.round(0.1 / s.dt);
      const at = p.filter((i) => i + k < s.v.length).map((i) => s.v[i + k] as number);
      return at.reduce((a, b) => a + b, 0) / at.length;
    };
    expect(st(isch) - st(plain)).toBeLessThan(-0.1);
  });
});
