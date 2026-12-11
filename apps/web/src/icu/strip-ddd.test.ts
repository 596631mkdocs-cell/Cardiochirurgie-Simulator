// Review R6b-A.2 (B2): the rhythm strip shows the DDD block. A 2:1 block or pacemaker Wenckebach draws the P waves that
// the pacemaker does not follow; 1:1 tracking stays as it was.
import { describe, expect, it } from 'vitest';
import { defaultRegister, resolveParameters } from '@dsim/parameters';
import { readEcgParams } from '@dsim/physio-engine';
import type { LabResult } from '@dsim/physio-engine';
import { stripNote, stripSamples } from './Results';

type Ecg = NonNullable<LabResult['ecg']>;
/** Round 17.3a: the strip is lead II of the 12-lead ECG; it needs the register values of a population (adult here). */
const P = readEcgParams(resolveParameters(defaultRegister(), { population: 'volwassene', ageYears: 60, weightKg: 75 }).values);
const ddd = (hr: number, atrialRate: number, extra: Partial<Ecg> = {}): Ecg => ({ rhythm: 'avb3', hr, paced: true, pacing: 'DDD', cpr: false, ischemia: false, pacedAtria: false, atrialRate, ...extra });
const strip = (e: Ecg) => stripSamples(e, P, 1).v;
const same = (a: number[], b: number[]) => a.length === b.length && a.every((x, i) => x === b[i]);

describe('review R6b-A.2 · B2 de ritmestrook toont het DDD-blok', () => {
  it('1:1 (120/120) en 2:1 (240/120) zijn op de strook verschillend', () => {
    expect(same(strip(ddd(120, 120)), strip(ddd(120, 240, { pacingBlock: '2:1' })))).toBe(false);
  });

  it('1:1 (190/190) en Wenckebach (205/190) zijn op de strook verschillend', () => {
    expect(same(strip(ddd(190, 190)), strip(ddd(190, 205, { pacingBlock: 'wenckebach' })))).toBe(false);
  });

  it('bij 1:1 verandert de strook niet door de atriale frequentie die hij al volgt', () => {
    // Without a block the sensed P wave belongs to each paced beat, as before round 6b-A.2.
    expect(same(strip(ddd(120, 120)), strip(ddd(120, 120, { pacingBlock: undefined })))).toBe(true);
  });

  it('bij 2:1 staat er per complex één extra P-top, halverwege het interval', () => {
    const dt = stripSamples(ddd(120, 120), P, 1).dt;
    const one = strip(ddd(120, 120));
    const two = strip(ddd(120, 240, { pacingBlock: '2:1' }));
    const diff = two.map((x, i) => x - (one[i] as number));
    // Peaks of the difference: the added P waves (0.15 mV), at least 0.3 s apart.
    const peaks: number[] = [];
    for (let i = 1; i < diff.length - 1; i++) if ((diff[i] as number) > 0.1 && (diff[i] as number) >= (diff[i - 1] as number) && (diff[i] as number) > (diff[i + 1] as number) && (!peaks.length || (i - (peaks[peaks.length - 1] as number)) * dt > 0.3)) peaks.push(i);
    // 120 complexes per minute over 10 s: about 20 extra P waves.
    expect(peaks.length).toBeGreaterThanOrEqual(18);
    expect(peaks.length).toBeLessThanOrEqual(21);
  });

  it('onder de strook staat wat de cursist alleen uit het verslag haalt', () => {
    expect(stripNote(ddd(120, 240, { pacingBlock: '2:1' }))).toMatch(/verslag/);
    expect(stripNote(ddd(190, 205, { pacingBlock: 'wenckebach' }))).toMatch(/gemiddelde/);
    expect(stripNote(ddd(120, 120))).toBeNull();
  });
});
