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
