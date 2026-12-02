import { describe, expect, it } from 'vitest';
import { scenarioById } from '@dsim/content';
import { ScenarioRunner } from '@dsim/scenario';
import { trendSpecs } from './trends';

const start = (id: string) => new ScenarioRunner(scenarioById(id)!, { level: 'aios', variant: 0 });

describe('U3 (F6): trends at the bed', () => {
  it('shows only what the monitor of the case measures, in a fixed order', () => {
    const r = start('V1');
    r.runFor(120);
    const ids = trendSpecs(r.trend, r.channels, r.snap.vent.mode === 'mechanical').map((s) => s.id);
    expect(ids.slice(0, 3)).toEqual(['hr', 'map', 'cvp']);
    expect(ids).not.toContain('pap');
    expect(trendSpecs(r.trend, ['ecg', 'pleth'], false).map((s) => s.id)).toEqual(['hr']);
  });

  it('takes the baseline from the patient at arrival, not from a normal value, and keeps it while the run goes on', () => {
    const r = start('V1');
    const at0 = { hr: r.trend[0]!.hr, map: r.trend[0]!.map };
    r.runFor(600);
    const specs = trendSpecs(r.trend, r.channels, true);
    expect(specs.find((s) => s.id === 'hr')!.baseline).toBe(at0.hr);
    expect(specs.find((s) => s.id === 'map')!.baseline).toBe(at0.map);
    // The current value differs from the baseline after ten minutes of an untreated case.
    const last = r.trend[r.trend.length - 1]!;
    expect(last.map).not.toBe(at0.map);
  });

  it('gives nothing without a trend point', () => {
    expect(trendSpecs([], ['ecg'], false)).toEqual([]);
  });
});
