// Hercontrole R6b-A.2 (issue #14), B2: with DDD pacing at its lower rate during a 2:1 block the strip (and the monitor,
// the same generator) draws the P waves at the real atrial rate, not two per paced complex.
import { describe, expect, it } from 'vitest';
import { defaultRegister, resolveParameters } from '@dsim/parameters';
import { readEcgParams } from '@dsim/physio-engine';
import type { LabResult } from '@dsim/physio-engine';
import { stripNote, stripSamples } from './Results';

type Ecg = NonNullable<LabResult['ecg']>;
/** Round 17.3a: the strip is lead II of the 12-lead ECG; it needs the register values of a population (adult here). */
const P = readEcgParams(resolveParameters(defaultRegister(), { population: 'volwassene', ageYears: 60, weightKg: 75 }).values);
const ddd = (hr: number, atrialRate: number, extra: Partial<Ecg> = {}): Ecg => ({ rhythm: 'avb3', hr, paced: true, pacing: 'DDD', cpr: false, ischemia: false, pacedAtria: false, atrialRate, pacingBlock: '2:1', ...extra });
const strip = (e: Ecg) => stripSamples(e, P, 1);
const same = (a: number[], b: number[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** P waves on the strip: the difference with ventricular pacing at the same rate without any atrial activity. */
function pCount(e: Ecg): number {
  const { dt, v } = strip(e);
  const bare = strip({ ...e, rhythm: 'sinus', pacing: 'VVI', pacingBlock: undefined }).v;
  const diff = v.map((x, i) => x - (bare[i] as number));
  const peaks: number[] = [];
  for (let i = 1; i < diff.length - 1; i++) {
    const d = diff[i] as number;
    if (d > 0.1 && d >= (diff[i - 1] as number) && d > (diff[i + 1] as number) && (!peaks.length || (i - (peaks[peaks.length - 1] as number)) * dt > 0.15)) peaks.push(i);
  }
  return peaks.length;
}

describe('hercontrole R6b-A.2 · B2 de strook tekent de echte boezemfrequentie bij ondergrenspacing', () => {
  it('224/120 en 240/120 (beide 2:1, seed 1) zijn op de strook verschillend', () => {
    expect(same(strip(ddd(120, 224)).v, strip(ddd(120, 240)).v)).toBe(false);
  });

  it.each([224, 230])('bij %s/120 past het aantal getelde P-toppen bij de boezemfrequentie', (atrial) => {
    // 10 s strip: atrial / 6 P waves, give or take one at the edges. The old drawing (two per paced complex, 40) falls
    // outside that margin for both rates; near 240 it would not (tegenlezing T5).
    expect(Math.abs(pCount(ddd(120, atrial)) - atrial / 6)).toBeLessThanOrEqual(1);
  });

  it('onder de strook staat dat de koppeling tussen P-top en complex bij ondergrenspacing niet gemodelleerd is', () => {
    expect(stripNote(ddd(120, 224))).toMatch(/ondergrens/);
    expect(stripNote(ddd(120, 224))).toMatch(/niet gemodelleerd/);
    expect(stripNote(ddd(120, 240))).not.toMatch(/ondergrens/);
  });
});
