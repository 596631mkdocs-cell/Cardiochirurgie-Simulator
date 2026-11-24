import { describe, expect, it } from 'vitest';
import { activeAlarms, createAlarmState, createMonitor, deriveSeed, evaluateAlarms, measure, readMonitorParams, sampleLab, snapshot, type Channel, type MonitorState, echoReferences } from '../src';
import { defaultRegister, resolveParameters, profileDefaults } from '@dsim/parameters';
import { makePatient, run } from './helpers';

const values = (() => {
  const reg = defaultRegister();
  const d = profileDefaults(reg, 'volwassene');
  return resolveParameters(reg, { population: 'volwassene', ageYears: d.ageYears, weightKg: d.weightKg }).values;
})();
const mp = readMonitorParams(values);
const CH: Channel[] = ['ecg', 'abp', 'cvp', 'pleth', 'co2', 'temp'];

describe('meetmodel (§8.6)', () => {
  it('toont meetwaarden met ruis rond de ware waarde, deterministisch per seed', () => {
    const p = makePatient({ layer: 'L3' });
    const s = snapshot(p);
    let m: MonitorState = createMonitor(deriveSeed(7, 'monitor'), s.sao2);
    const hrs: number[] = [];
    for (let i = 0; i < 400; i++) {
      const r = measure(s, m, mp, 1, p.weightKg);
      m = r.state;
      hrs.push(r.display.hr);
    }
    const mean = hrs.reduce((a, b) => a + b, 0) / hrs.length;
    const sd = Math.sqrt(hrs.reduce((a, b) => a + (b - mean) ** 2, 0) / hrs.length);
    expect(Math.abs(mean - s.hr)).toBeLessThan(0.3);
    expect(sd).toBeGreaterThan(mp.noise.hr * 0.8);
    expect(sd).toBeLessThan(mp.noise.hr * 1.2);
    let m2: MonitorState = createMonitor(deriveSeed(7, 'monitor'), s.sao2);
    const again: number[] = [];
    for (let i = 0; i < 400; i++) { const r = measure(s, m2, mp, 1, p.weightKg); m2 = r.state; again.push(r.display.hr); }
    expect(again).toEqual(hrs);
  });
  it('SpO2 loopt 10–20 s achter op een daling van de saturatie', () => {
    let p = makePatient({ layer: 'L3' });
    let m = createMonitor(1, snapshot(p).sao2);
    p = run(p, 1, [{ t: 0, a: { type: 'vent_set', fio2: 0.21 } }, { t: 0, a: { type: 'perturb', target: 'shunt_atel', value: 0.35, rampS: 0 } }]);
    const shown: number[] = [];
    const truth: number[] = [];
    for (let i = 0; i < 60; i++) {
      p = run(p, 1);
      const s = snapshot(p);
      const r = measure({ ...s, perfusionIndex: 1 }, m, mp, 1, p.weightKg);
      m = r.state;
      shown.push(r.display.spo2 as number);
      truth.push(s.sao2 * 100);
    }
    const target = truth[59] as number;
    const t63 = shown.findIndex((v) => v <= (shown[0] as number) - 0.63 * ((shown[0] as number) - target));
    expect(t63).toBeGreaterThanOrEqual(mp.spo2Tau - 4);
    expect(t63).toBeLessThanOrEqual(mp.spo2Tau + 8);
  });
  it('geeft signaaluitval en een zwak signaal bij lage perfusie', () => {
    const p = makePatient({ layer: 'L3' });
    const s = { ...snapshot(p), perfusionIndex: 0.2 };
    let m = createMonitor(3, s.sao2);
    let dropouts = 0;
    for (let i = 0; i < 300; i++) { const r = measure(s, m, mp, 1, p.weightKg); m = r.state; if (r.display.spo2 === null) dropouts++; expect(r.display.spo2Quality).toBe('zwak'); }
    expect(dropouts).toBeGreaterThan(10);
  });
});

describe('alarmen (§17.2)', () => {
  it('MAP laag gaat na de alarmvertraging af met middelhoge prioriteit; kritisch laag met hoge prioriteit', () => {
    const p = makePatient({ layer: 'L3' });
    const base = measure(snapshot(p), createMonitor(1, 1), mp, 1, p.weightKg).display;
    let st = createAlarmState();
    const low = { ...base, map: mp.alarm.mapLow - 3 };
    for (let t = 0; t < mp.alarm.delayS; t++) st = evaluateAlarms(low, st, mp, t, 1, CH, false).state;
    expect(activeAlarms(st).map((a) => a.id)).not.toContain('map_low');
    st = evaluateAlarms(low, st, mp, mp.alarm.delayS, 1, CH, false).state;
    expect(activeAlarms(st)[0]?.id).toBe('map_low');
    expect(activeAlarms(st)[0]?.priority).toBe('medium');
    const crit = { ...base, map: mp.alarm.mapLowCrit - 3 };
    for (let t = 10; t < 20; t++) st = evaluateAlarms(crit, st, mp, t, 1, CH, false).state;
    expect(activeAlarms(st)[0]?.priority).toBe('high');
    expect(activeAlarms(st).map((a) => a.id)).not.toContain('map_low');
  });
  it('kanalen zonder meting geven geen alarm (geen PAP-lijn → geen PAP-alarm)', () => {
    const p = makePatient({ layer: 'L3' });
    const d = { ...measure(snapshot(p), createMonitor(1, 1), mp, 1, p.weightKg).display, pap: 80 };
    let st = createAlarmState();
    for (let t = 0; t < 20; t++) st = evaluateAlarms(d, st, mp, t, 1, CH, false).state;
    expect(activeAlarms(st).some((a) => a.id.startsWith('pap'))).toBe(false);
  });
});

describe('lab op aanvraag', () => {
  it('bloedgas: waarden van het afnamemoment, uitslag na de registervertraging, met meetfout', () => {
    const p = run(makePatient({ layer: 'L3' }), 30);
    const s = snapshot(p);
    const { result } = sampleLab('abg', s, p, mp, 99, 1);
    expect(result.sampledAt).toBe(30);
    expect(result.availableAt).toBe(30 + mp.lab.delay.abg);
    expect(Math.abs((result.values.ph as number) - s.ph)).toBeLessThan(5 * mp.lab.noise.ph);
    expect(Math.abs((result.values.lactate as number) - s.lactate)).toBeLessThan(5 * mp.lab.noise.lactate);
  });
  it('echo en lichamelijk onderzoek volgen de toestand (hypovolemie vs vasoplegie)', () => {
    const hypo = run(makePatient({ layer: 'L3' }), 600, [{ t: 0, a: { type: 'perturb', target: 'vu_shift_ml', value: 900, rampS: 0 } }]);
    // Round 3: the echo reports measurements; the conclusion is in the key, not in the text.
    const echo = sampleLab('echo', snapshot(hypo), hypo, mp, 1, 1).result;
    const ref = echoReferences(mp);
    expect(echo.values.lvedd).toBeLessThan(ref.lvedd[0]);
    expect(echo.values.vci).toBeLessThan(ref.vci[0]);
    expect(echo.values.vciVar).toBeGreaterThan(mp.echo.vciVarRef);
    expect(echo.key?.truth).toContain('ondervuld');
    expect(echo.text.join(' ')).not.toMatch(/ondervuld|hypovolem|tamponade/i);
    const vaso = run(makePatient({ layer: 'L3' }), 600, [{ t: 0, a: { type: 'perturb', target: 'svr_mult', value: 0.5, rampS: 0 } }]);
    expect(sampleLab('exam', snapshot(vaso), vaso, mp, 1, 1).result.text[0]).toMatch(/Warme/);
  });
});
