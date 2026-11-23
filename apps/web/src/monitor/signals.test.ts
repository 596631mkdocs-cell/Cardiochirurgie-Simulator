import { describe, expect, it } from 'vitest';
import { DEFAULT_INPUTS, SignalGenerator } from './signals';

/** Run the generator for `seconds` at 250 Hz and return beat times and samples of one channel. */
function run(gen: SignalGenerator, from: number, seconds: number, ch: Parameters<SignalGenerator['sample']>[0]) {
  const beats: number[] = [];
  const values: number[] = [];
  gen.onBeat = () => beats.push(t);
  let t = from;
  for (let k = 0; k < seconds * 250; k++) {
    t = from + k / 250;
    gen.advance(t);
    values.push(gen.sample(ch, t));
  }
  return { beats, values, end: t };
}

describe('synthetische golfvormen (§17.2, §17.6 punt 1)', () => {
  it('de slagfrequentie volgt de HF en een verandering werkt binnen één slag door', () => {
    const g = new SignalGenerator();
    g.inputs = { ...DEFAULT_INPUTS, hr: 60 };
    const a = run(g, 0, 5, 'ecg');
    const rr1 = (a.beats[3] as number) - (a.beats[2] as number);
    expect(rr1).toBeCloseTo(1, 1);
    g.inputs = { ...g.inputs, hr: 150 };
    const b = run(g, a.end, 4, 'ecg');
    // The beat in progress finishes; from the next beat on the interval is 60/150 s.
    const rr2 = (b.beats[2] as number) - (b.beats[1] as number);
    expect(rr2).toBeCloseTo(0.4, 1);
    expect((b.beats[0] as number) - a.end).toBeLessThanOrEqual(1.01);
  });

  it('de arteriële curve loopt van diastolisch naar systolisch', () => {
    const g = new SignalGenerator();
    g.inputs = { ...DEFAULT_INPUTS, hr: 75, sbp: 130, dbp: 70, ppv: 0 };
    const { values } = run(g, 0, 6, 'abp');
    const tail = values.slice(250);
    expect(Math.max(...tail)).toBeGreaterThan(125);
    expect(Math.max(...tail)).toBeLessThanOrEqual(131);
    expect(Math.min(...tail)).toBeGreaterThan(68);
    expect(Math.min(...tail)).toBeLessThan(75);
  });

  it('pulse pressure variation bij beademing geeft wisselende systolische toppen', () => {
    const g = new SignalGenerator();
    g.inputs = { ...DEFAULT_INPUTS, hr: 90, sbp: 100, dbp: 60, ppv: 20, rr: 12, mechanical: true };
    const { values } = run(g, 0, 20, 'abp');
    const peaks: number[] = [];
    for (let i = 1; i < values.length - 1; i++) if ((values[i] as number) > (values[i - 1] as number) && (values[i] as number) >= (values[i + 1] as number) && (values[i] as number) > 85) peaks.push(values[i] as number);
    expect(Math.max(...peaks) - Math.min(...peaks)).toBeGreaterThan(5);
  });

  it('capnogram heeft een plateau op de etCO2 en is nul tijdens de inspiratie', () => {
    const g = new SignalGenerator();
    g.inputs = { ...DEFAULT_INPUTS, rr: 12, etco2: 40, mechanical: true };
    const { values } = run(g, 0, 15, 'co2');
    expect(Math.max(...values)).toBeLessThanOrEqual(40.01);
    expect(Math.max(...values)).toBeGreaterThan(39);
    expect(Math.min(...values)).toBe(0);
  });

  it('zonder betrouwbaar SpO2-signaal is de pleth vrijwel vlak', () => {
    const g = new SignalGenerator();
    g.inputs = { ...DEFAULT_INPUTS, spo2: null };
    const { values } = run(g, 0, 3, 'pleth');
    expect(Math.max(...values.map(Math.abs))).toBeLessThan(0.1);
  });

  it('ritmes: VF geeft geen slagen en een vlakke arteriële lijn; AF geeft onregelmatige intervallen', () => {
    const vf = new SignalGenerator();
    vf.inputs = { ...DEFAULT_INPUTS, hr: Number.NaN, rhythm: 'vf', sbp: 18, dbp: 18, map: 18 };
    const a = run(vf, 0, 4, 'abp');
    expect(a.beats.length).toBe(0);
    expect(Math.max(...a.values) - Math.min(...a.values)).toBeLessThan(0.5);
    const ecg = run(vf, a.end, 2, 'ecg');
    expect(Math.max(...ecg.values) - Math.min(...ecg.values)).toBeGreaterThan(0.5);
    const af = new SignalGenerator();
    af.inputs = { ...DEFAULT_INPUTS, hr: 150, rhythm: 'af' };
    const b = run(af, 0, 8, 'ecg');
    const rr = b.beats.slice(1).map((t, i) => t - (b.beats[i] as number));
    expect(Math.max(...rr) - Math.min(...rr)).toBeGreaterThan(0.1);
  });

  it('borstcompressies geven pulsaties op de arteriële lijn zonder eigen output', () => {
    const g = new SignalGenerator();
    g.inputs = { ...DEFAULT_INPUTS, hr: 40, rhythm: 'pea', sbp: 45, dbp: 15, map: 20, cpr: true };
    const { values } = run(g, 0, 4, 'abp');
    const tail = values.slice(250);
    expect(Math.max(...tail)).toBeGreaterThan(40);
    expect(Math.min(...tail)).toBeLessThan(20);
  });
});
