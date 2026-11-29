// Review R6b-A.2 (issue #14), engine side. Each finding first as a failing test, then the fix.
import { describe, expect, it } from 'vitest';
import { defaultRegister, type Population } from '@dsim/parameters';
import { readMonitorParams, rhythmEffect, sampleLab, snapshot, step, type EngineAction, type PatientState } from '../src';
import { makePatient } from './helpers';

const monitorParams = (population: Population) => {
  const reg = defaultRegister();
  const pick = (rows: { population: string; value: number }[]) => (rows.find((x) => x.population === population) ?? rows.find((x) => x.population === 'alle') ?? rows[0])?.value as number;
  return readMonitorParams(Object.fromEntries([...reg.byId].map(([id, rows]) => [id, pick(rows)])));
};

/** The review's infant: L5, pacing wires, sternotomy, complete AV block, DDD 100 from t = 0. */
function infant(overrides?: Record<string, number>): PatientState {
  let s = makePatient({ population: 'zuigeling', layer: 'L5', overrides, initial: { pacingWires: true, sternotomy: true, rhythm: { kind: 'avb3' } } });
  s = step(s, 1, [{ type: 'pacing_set', mode: 'DDD', rate: 100 }]);
  return s;
}
const until = (s: PatientState, t: number, at: Record<number, EngineAction[]> = {}) => {
  let x = s;
  while (x.t < t) x = step(x, 1, at[x.t] ?? []);
  return x;
};
const ecgText = (s: PatientState) => sampleLab('ecg', snapshot(s), s, monitorParams('zuigeling'), 1, 1).result.key?.basis ?? '';

describe('review R6b-A.2 · B1 het blok verdwijnt als de oorzaak weg is', () => {
  it('1:1 → 2:1 → 1:1 → VVI → uit: veld en ECG-verslag volgen de toestand van nu', () => {
    let s = infant();
    s = until(s, 5);
    expect('pacingBlock' in snapshot(s)).toBe(false);
    expect(ecgText(s)).not.toMatch(/2:1|Wenckebach/);
    // Fast sinus: 2:1.
    s = until(s, 45, { 5: [{ type: 'perturb', target: 'hr_mult', value: 2.2, rampS: 0 }] });
    expect(snapshot(s).pacingBlock).toBe('2:1');
    expect(ecgText(s)).toMatch(/2:1/);
    // Cause removed: 1:1 again, no block in the snapshot or the report.
    s = until(s, 55, { 45: [{ type: 'perturb', target: 'hr_mult', value: 1, rampS: 0 }] });
    expect(snapshot(s).atrialRate).toBeCloseTo(snapshot(s).hr, 6);
    expect('pacingBlock' in snapshot(s)).toBe(false);
    expect(ecgText(s)).not.toMatch(/2:1|Wenckebach/);
    // VVI and pacing off: no DDD block either.
    s = until(s, 57, { 55: [{ type: 'pacing_set', mode: 'VVI', rate: 100 }] });
    expect('pacingBlock' in snapshot(s)).toBe(false);
    expect(ecgText(s)).not.toMatch(/2:1|Wenckebach/);
    s = until(s, 59, { 57: [{ type: 'pacing_set', mode: 'uit', rate: 0 }] });
    expect('pacingBlock' in snapshot(s)).toBe(false);
    expect(ecgText(s)).not.toMatch(/2:1|Wenckebach/);
  });
});

describe('review R6b-A.2 · B3 het omslagpunt volgt beide grenzen, ook als hun volgorde omkeert', () => {
  const at = (s: PatientState, sinus: number) => rhythmEffect(s, sinus, 1, 0, s.p.temp0);

  it('standaard (bovengrens 190, TARP 270 ms, 2:1 vanaf 222,2/min): 1:1, Wenckebach, 2:1 aan weerszijden van beide grenzen', () => {
    const s = infant();
    const twoToOne = 60000 / s.p.adv.rhythm.dddTarpMs;
    expect(s.p.adv.rhythm.dddUpper).toBe(190);
    expect(at(s, 189)).toMatchObject({ hr: 189, svFactor: 1 });
    expect(at(s, 189).pacingBlock).toBeUndefined();
    expect(at(s, 191)).toMatchObject({ hr: 190, pacingBlock: 'wenckebach' });
    expect(at(s, twoToOne - 0.5)).toMatchObject({ hr: 190, pacingBlock: 'wenckebach' });
    expect(at(s, twoToOne + 0.5)).toMatchObject({ hr: (twoToOne + 0.5) / 2, pacingBlock: '2:1' });
  });

  it('TARP 320 ms (2:1 vanaf 187,5/min, onder de bovengrens): 2:1 zonder Wenckebach, ook onder de bovengrens', () => {
    const s = infant({ 'pacing.ddd_tarp_ms': 320 });
    expect(at(s, 187)).toMatchObject({ hr: 187, svFactor: 1 });
    expect(at(s, 187).pacingBlock).toBeUndefined();
    // The review's case: 189/min was followed 1:1 although every second P wave falls in the refractory period.
    expect(at(s, 189).pacingBlock).toBe('2:1');
    expect(at(s, 191).pacingBlock).toBe('2:1');
    // Half of 189 is below the set rate (100): the ventricles are paced at the set rate.
    expect(at(s, 189).hr).toBe(100);
    expect(at(s, 210).hr).toBe(105);
  });

  it('het ECG-verslag beschrijft de berekende verhouding; bij pacing op de ondergrens geen halvering', () => {
    const mp = monitorParams('zuigeling');
    const text = (rate: number, sinusMult: number) => {
      let s = makePatient({ population: 'zuigeling', layer: 'L5', initial: { pacingWires: true, sternotomy: true, rhythm: { kind: 'avb3' } } });
      s = step(s, 1, [{ type: 'pacing_set', mode: 'DDD', rate }, { type: 'perturb', target: 'hr_mult', value: sinusMult, rampS: 0 }]);
      s = until(s, 40);
      const o = snapshot(s);
      return { o, basis: sampleLab('ecg', o, s, mp, 1, 1).result.key?.basis ?? '' };
    };
    // The review's second edge case: TARP 270, set rate 120, sinus about 224/min: the ventricles are paced at 120.
    const low = text(120, 224 / text(120, 1).o.atrialRate);
    expect(low.o.pacingBlock).toBe('2:1');
    expect(low.o.hr).toBe(120);
    expect(low.basis).not.toMatch(/halveert/);
    expect(low.basis).toMatch(/ondergrens/);
    // A plain 2:1 with the ventricles at half the atrial rate says so.
    const half = text(100, 2.2);
    expect(half.o.hr).toBeCloseTo(half.o.atrialRate / 2, 6);
    expect(half.basis).toMatch(/halveert/);
  });
});

describe('review R6b-A.2 · bijeffect van de baroreflex bij zuigeling en neonaat (vastgelegd als A418, vraag V308)', () => {
  // The smaller slowing limit (baro.a_hr_down) also acts without adrenaline, whenever the pressure rises above the set
  // point. This pins the side effect the review measured, so a later change is visible. Child and adult: unchanged.
  const hrAfterSvr = (population: Population, overrides?: Record<string, number>, seconds = 600) => {
    let s = makePatient({ population, layer: 'L5', overrides });
    for (let i = 0; i < seconds; i++) s = step(s, 1, i === 0 ? [{ type: 'perturb', target: 'svr_mult', value: 1.5, rampS: 0 }] : []);
    return snapshot(s).hr;
  };
  it('zuigeling: SVR ×1,5 geeft een hogere frequentie dan met de oude grens 0,40, ook na 10 minuten', () => {
    expect(hrAfterSvr('zuigeling', undefined, 10)).toBeCloseTo(113.21, 1);
    expect(hrAfterSvr('zuigeling', { 'baro.a_hr_down': 0.4 }, 10)).toBeCloseTo(105.2, 1);
    expect(hrAfterSvr('zuigeling') - hrAfterSvr('zuigeling', { 'baro.a_hr_down': 0.4 })).toBeCloseTo(5.9, 0);
  });
  it('neonaat: idem met de oude grens 0,35', () => {
    expect(hrAfterSvr('neonaat') - hrAfterSvr('neonaat', { 'baro.a_hr_down': 0.35 })).toBeCloseTo(6.7, 0);
  });
  it('kind en volwassene: geen bijeffect (beide grenzen gelijk)', () => {
    for (const p of ['kind', 'volwassene'] as Population[]) expect(hrAfterSvr(p), p).toBe(hrAfterSvr(p, { 'baro.a_hr_down': p === 'kind' ? 0.5 : 0.5 }));
  });
});
