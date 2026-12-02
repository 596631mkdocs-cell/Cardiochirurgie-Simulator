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
    const at0 = { hr: Math.round(r.trend[0]!.hr), map: Math.round(r.trend[0]!.map) }; // rounded like the monitor tile (T3)
    r.runFor(600);
    const specs = trendSpecs(r.trend, r.channels, true);
    expect(specs.find((s) => s.id === 'hr')!.baseline).toBe(at0.hr);
    expect(specs.find((s) => s.id === 'map')!.baseline).toBe(at0.map);
    // The current value differs from the baseline after ten minutes of an untreated case.
    const last = r.trend[r.trend.length - 1]!;
    expect(Math.round(last.map)).not.toBe(at0.map);
  });

  it('gives nothing without a trend point', () => {
    expect(trendSpecs([], ['ecg'], false)).toEqual([]);
  });

  it('shows etCO2 only with a CO2 channel and a ventilator (tegenlezing T8)', () => {
    const r = start('V1');
    const ids = (ch: Parameters<typeof trendSpecs>[1], mech: boolean) => trendSpecs(r.trend, ch, mech).map((s) => s.id);
    expect(ids(['ecg', 'co2'], true)).toContain('etco2');
    expect(ids(['ecg', 'co2'], false)).not.toContain('etco2');
    expect(ids(['ecg'], true)).not.toContain('etco2');
  });

  it('rounds to the resolution of the monitor tile and keeps a minimum axis span (tegenlezing T3)', () => {
    const r = start('V2');
    r.runFor(300);
    const specs = trendSpecs(r.trend, r.channels, r.snap.vent.mode === 'mechanical');
    const cvp = specs.find((s) => s.id === 'cvp')!;
    for (const p of r.trend) expect(Number.isInteger(cvp.get(p))).toBe(true);
    expect(cvp.minSpan).toBeGreaterThanOrEqual(10);
    expect(specs.find((s) => s.id === 'temp')?.get(r.trend[0]!)).toBe(Math.round(r.trend[0]!.temp * 10) / 10);
  });

  it('leaves a gap in the heart rate while the heart has stopped (tegenlezing T8)', () => {
    const r = start('V8');
    r.runFor(120);
    const hr = trendSpecs(r.trend, r.channels, true).find((s) => s.id === 'hr')!;
    const arrested = r.trend.filter((p) => p.arrest);
    expect(arrested.length).toBeGreaterThan(0);
    for (const p of arrested) expect(Number.isNaN(hr.get(p))).toBe(true);
    expect(Number.isFinite(hr.baseline)).toBe(true);
  });
});
