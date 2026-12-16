import { beatPlan } from '@dsim/physio-engine';

/**
 * Synthetic bedside waveforms (§17.2). Drawn from the computed values, never from recordings.
 * Which beat when (complex, spikes, P waves) follows beatPlan from the engine, as the printed 12-lead ECG does.
 *
 * The constants in this file shape the drawing (timing of P/QRS/T, notch position, plateau),
 * they are display conventions and do not feed the engine, the alarms or the scoring.
 * Waveforms run on wall-clock time, independent of the simulation speed; beat-to-beat values
 * (rate, pressures) are taken at the start of each beat, so a change shows within one beat.
 */

export type WaveChannel = 'ecg' | 'abp' | 'pap' | 'cvp' | 'pleth' | 'co2' | 'resp' | 'paw' | 'flow' | 'vol';
export const WAVE_CHANNELS: WaveChannel[] = ['ecg', 'abp', 'pap', 'cvp', 'pleth', 'co2', 'resp', 'paw', 'flow', 'vol'];

export interface SignalInputs {
  hr: number;
  sbp: number;
  dbp: number;
  cvp: number;
  spap: number;
  dpap: number;
  /** null = no reliable SpO2 signal (dropout). */
  spo2: number | null;
  /** Relative perfusion (1 = baseline). */
  perfusion: number;
  /** End-tidal CO2 in mmHg, null without capnography. */
  etco2: number | null;
  rr: number;
  mechanical: boolean;
  /** Pulse pressure variation in %. */
  ppv: number;
  vtMl: number;
  peep: number;
  ppeak: number;
  pplat: number;
  tiFraction: number;
  /** Heart rhythm (L5); 'sinus' before L5. */
  rhythm?: Rhythm;
  /** Atrial (P-wave) rate for AV dissociation (AV block, JET). */
  atrialRate?: number;
  /** Active pacing mode (spikes on the ECG). */
  pacing?: 'uit' | 'AAI' | 'VVI' | 'DDD';
  paced?: boolean;
  /** The pacemaker paces the atria; in DDD above the set rate it senses them instead (P wave, then the ventricular spike). */
  pacedAtria?: boolean;
  /** Round 6b-A.2 (review B2): DDD above its limits; the P waves it does not follow are drawn too. */
  pacingBlock?: 'wenckebach' | '2:1';
  /**
   * Hercontrole R6b-A.2 (B2): in the 2:1 block DDD paces the ventricles at its set (lower) rate instead of following
   * every second P wave (engine: dddPacesAtLowerRate). The P waves then run on their own clock at the atrial rate.
   */
  dddLowerRate?: boolean;
  /**
   * Tegenlezing 17.3a (T3): sign of the wide complex in lead II (+1 upright, −1 downward), from the same heart vector as
   * the 12-lead ECG (engine ecgQrsSignII). Default upright.
   */
  qrsSign?: number;
  /** Chest compressions in progress (artefact on ECG, pulsations on ABP). */
  cpr?: boolean;
  /** Mean arterial pressure (flat line without pulsations). */
  map?: number;
  /** ST-segment shift in mV-like units (negative = depression); drawn on supraventricular complexes. */
  st?: number;
}

export type Rhythm = 'sinus' | 'af' | 'jet' | 'avb3' | 'vt' | 'vf' | 'asystole' | 'pea';

/** ST depression drawn with myocardial ischaemia (display convention: 1.5 mm at 10 mm/mV). */
export const ST_ISCHEMIA_MV = -0.15;

export const DEFAULT_INPUTS: SignalInputs = {
  hr: 80, sbp: 120, dbp: 60, cvp: 6, spap: 25, dpap: 10, spo2: 98, perfusion: 1, etco2: 38, rr: 14,
  mechanical: true, ppv: 5, vtMl: 450, peep: 5, ppeak: 20, pplat: 16, tiFraction: 0.33,
  rhythm: 'sinus', atrialRate: 80, pacing: 'uit', paced: false, cpr: false,
};

interface Beat {
  t0: number;
  rr: number;
  sbp: number;
  dbp: number;
  cvp: number;
  spap: number;
  dpap: number;
  pleth: number;
  /** ECG complex of this beat. */
  kind: 'normal' | 'nop' | 'wide' | 'vt';
  /** Does this beat eject (pressure pulse)? */
  ejects: boolean;
  /** Review R17.3a (B5): polarity of the wide complex and the ST shift as they were when this beat started. */
  qrsSign: number;
  st: number;
  spikeA: boolean;
  spikeV: boolean;
  /** A sensed P wave opens the beat; the ventricular spike follows after the AV delay (DDD tracking the atria). */
  pSensed: boolean;
  /** Round 6b-A.2 (review B2): in a DDD 2:1 block the P wave that is not followed, this long after the beat start (s). */
  pBlockedAt?: number;
}

interface Breath {
  t0: number;
  period: number;
  ti: number;
  mechanical: boolean;
  etco2: number;
  prevEt: number;
  vt: number;
  peep: number;
  ppeak: number;
  pplat: number;
}

const gauss = (x: number, m: number, s: number) => Math.exp(-((x - m) * (x - m)) / (2 * s * s));
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

// Drawing timings (s) — see header: display conventions only.
const ABP_DELAY = 0.12;
const PAP_DELAY = 0.08;
const PLETH_DELAY = 0.24;
const MIN_HR = 20;
const MIN_RR = 4;

/** ECG lead II template, in mV-like units (P 0.15, R 1.0, T 0.3). */
function ecgAt(tau: number, rr: number): number {
  const s = Math.sqrt(rr);
  const pr = clamp(0.12 + 0.04 * s, 0.11, 0.2);
  const tq = pr + 0.02;
  return (
    0.15 * gauss(tau, tq - pr + 0.05, 0.025) -
    0.1 * gauss(tau, tq - 0.028, 0.008) +
    1.0 * gauss(tau, tq, 0.009) -
    0.25 * gauss(tau, tq + 0.03, 0.01) +
    0.3 * gauss(tau, tq + 0.27 * s, 0.05 * s)
  );
}

/** QRS-T without a P wave (AF, JET), or a wide complex (escape rhythm, ventricular pacing). */
function complexAt(tau: number, rr: number, kind: Beat['kind']): number {
  const s = Math.sqrt(rr);
  if (kind === 'nop') {
    const tq = 0.04;
    return -0.1 * gauss(tau, tq - 0.028, 0.008) + 1.0 * gauss(tau, tq, 0.009) - 0.25 * gauss(tau, tq + 0.03, 0.01) + 0.3 * gauss(tau, tq + 0.27 * s, 0.05 * s);
  }
  if (kind === 'wide') {
    const tq = 0.05;
    return 0.85 * gauss(tau, tq, 0.03) - 0.35 * gauss(tau, tq + 0.07, 0.03) - 0.35 * gauss(tau, tq + 0.3 * s, 0.06 * s);
  }
  // Ventricular tachycardia: broad, almost sinusoidal complexes.
  return 0.9 * Math.sin((2 * Math.PI * tau) / Math.max(0.2, rr)) * gauss(tau, rr / 2, rr / 2.2);
}

/** Time of the R peak within a sinus beat (same timing as ecgAt). */
const ecgQrsAt = (rr: number) => clamp(0.12 + 0.04 * Math.sqrt(rr), 0.11, 0.2) + 0.02;
const NOP_QRS = 0.04;
/** Peak of the wide complex within its beat (same as complexAt). */
const WIDE_QRS = 0.05;
/** ST segment from the J point to the T wave: 1 on the segment, tapering into the T wave (relative to the R peak). */
function stShape(dt: number, rr: number): number {
  const j = 0.05;
  const end = 0.27 * Math.sqrt(rr);
  if (dt < j || dt > end) return 0;
  return Math.min(1, (dt - j) / 0.02) * Math.min(1, (end - dt) / (0.4 * (end - j)));
}

/** P wave alone (dissociated atrial activity). */
const pWave = (tau: number) => 0.15 * gauss(tau, 0.05, 0.025);
/** Pacing spike: narrow, tall. 6 ms wide so that 250 Hz sampling (monitor and printed strip) always catches it. */
const spike = (tau: number) => (tau >= 0 && tau < 0.006 ? 1.2 : 0);
/** AV delay between the atrial and the ventricular spike in sequential (DDD) pacing (drawing convention). */
const PACE_AV = 0.14;

/** Arterial pulse contour 0..1 with dicrotic notch; reaches ~0 at the next beat. */
function arterialShape(tau: number, rr: number): number {
  if (tau < 0) return 0;
  const ts = Math.min(0.45 * rr, 0.3 * Math.sqrt(rr) + 0.03);
  const tu = 0.32 * ts;
  const notchW = Math.min(0.04, 0.1 * rr);
  const level = 0.6;
  if (tau < tu) return Math.pow(Math.sin((Math.PI / 2) * (tau / tu)), 2);
  if (tau < ts) return 1 - (1 - level) * Math.pow((tau - tu) / (ts - tu), 1.4);
  if (tau < ts + notchW) return level - 0.09 * Math.sin((Math.PI * (tau - ts)) / notchW);
  const tauD = Math.max(0.05, (rr - ts - notchW) / 3.4);
  return level * Math.exp(-(tau - ts - notchW) / tauD);
}

/** Plethysmogram contour 0..1: slower rise, rounded peak, soft dicrotic shoulder. */
function plethShape(tau: number, rr: number): number {
  if (tau < 0) return 0;
  const tr = Math.min(0.35 * rr, 0.16 * Math.sqrt(rr) + 0.04);
  if (tau < tr) return 0.5 - 0.5 * Math.cos((Math.PI * tau) / tr);
  const u = (tau - tr) / Math.max(0.05, rr - tr);
  return Math.max(0, (1 - u) * (1 - 0.25 * Math.sin(Math.PI * Math.min(1, u * 2.2))));
}

/** CVP a, c, v waves with x and y descents around zero (mmHg-like units). */
function cvpWaves(tau: number, rr: number): number {
  const s = Math.sqrt(rr);
  const tq = clamp(0.14 + 0.04 * s, 0.13, 0.22);
  const tEnd = tq + 0.3 * s;
  return (
    2.4 * gauss(tau, tq - 0.07, 0.035 * s) +
    1.0 * gauss(tau, tq + 0.06, 0.02) -
    1.6 * gauss(tau, tq + 0.17 * s, 0.04 * s) +
    1.9 * gauss(tau, tEnd, 0.05 * s) -
    1.3 * gauss(tau, tEnd + 0.13 * s, 0.05 * s)
  );
}

/** Breath envelope 0..1 (inspiration rises, expiration falls). */
function breathEnvelope(tau: number, b: Breath): number {
  if (tau < b.ti) return 0.5 - 0.5 * Math.cos((Math.PI * tau) / b.ti);
  const te = Math.max(0.1, b.period - b.ti);
  return Math.exp(-(tau - b.ti) / (te / 4));
}

function capnoAt(tau: number, b: Breath): number {
  const down = 0.07;
  if (tau < down) return b.prevEt * (1 - tau / down);
  if (tau < b.ti) return 0;
  const u = tau - b.ti;
  const te = Math.max(0.3, b.period - b.ti);
  const rise = Math.min(0.2, te * 0.15);
  if (u < rise) return b.etco2 * 0.86 * Math.pow(u / rise, 0.6);
  return b.etco2 * (0.86 + 0.14 * Math.min(1, (u - rise) / Math.max(0.1, te - rise)));
}

export interface VentSample {
  paw: number;
  flow: number;
  vol: number;
}

function ventAt(tau: number, b: Breath): VentSample {
  const te = Math.max(0.2, b.period - b.ti);
  const tauE = Math.min(0.45, te / 4);
  const flowIn = (b.vt / 1000 / b.ti) * 60; // L/min
  if (tau < b.ti) {
    const rise = Math.min(1, tau / 0.04);
    return {
      paw: b.peep + rise * (b.ppeak - b.pplat) + (b.pplat - b.peep) * (tau / b.ti),
      flow: flowIn * rise,
      vol: b.vt * (tau / b.ti),
    };
  }
  const u = tau - b.ti;
  const e = Math.exp(-u / tauE);
  return { paw: b.peep + (b.pplat - b.peep) * Math.exp(-u / 0.08), flow: -((b.vt / 1000 / tauE) * 60) * e, vol: b.vt * e };
}

/** Beat and breath clocks plus the per-channel sample functions. */
export class SignalGenerator {
  inputs: SignalInputs = { ...DEFAULT_INPUTS };
  private beats: Beat[] = [];
  private breath: Breath | null = null;
  private nextBeat = 0;
  private nextBreath = 0;
  onBeat?: () => void;
  onBreath?: (b: Breath) => void;

  /** Display-only pseudo-random stream (AF irregularity, VF chaos); not part of the simulation. */
  private seed: number;
  constructor(seed = 0x2f6b) {
    this.seed = seed & 0x7fffffff;
  }
  private rand(): number {
    this.seed = (this.seed * 1103515245 + 12345) & 0x7fffffff;
    return this.seed / 0x7fffffff;
  }
  private pTimes: number[] = [];
  private nextP = 0;
  private cprT0 = -1;

  private startBeat(t0: number) {
    const i = this.inputs;
    const rhythm = i.rhythm ?? 'sinus';
    const mean = 60 / Math.max(MIN_HR, Number.isFinite(i.hr) ? i.hr : 0);
    // Pulseless rhythms without organised complexes: keep the clock running, no beat.
    if (rhythm === 'vf' || rhythm === 'asystole') {
      this.nextBeat = t0 + 1;
      return;
    }
    const rr = rhythm === 'af' ? mean * (0.65 + 0.7 * this.rand()) : mean;
    const b = this.breath;
    let resp = 0;
    if (b && i.mechanical) resp = Math.sin((2 * Math.PI * (t0 - b.t0)) / b.period);
    // In AF a short interval fills the ventricle less: a smaller pulse.
    const fillScale = rhythm === 'af' ? clamp(rr / mean, 0.35, 1.35) : 1;
    const pp = Math.max(1, i.sbp - i.dbp) * (1 + (i.ppv / 200) * resp) * fillScale;
    // Round 17.3a: one set of beat rules for the monitor and the printed 12-lead ECG (engine, beatPlan).
    const plan = beatPlan(i);
    this.beats.push({
      t0, rr, sbp: i.dbp + pp, dbp: i.dbp, cvp: i.cvp, spap: i.spap, dpap: i.dpap,
      pleth: clamp(i.perfusion, 0.08, 1.6) * (1 + (i.ppv / 200) * resp) * fillScale,
      kind: plan.kind, ejects: rhythm !== 'pea', qrsSign: i.qrsSign ?? 1, st: i.st ?? 0,
      spikeA: plan.spikeA, spikeV: plan.spikeV,
      // Pacemaker Wenckebach: the P waves run on their own clock (advanceAtria), the followed ones included.
      // Paced at the lower rate in a 2:1 block: no P wave belongs to the beat either (hercontrole R6b-A.2, B2).
      pSensed: plan.pSensed,
      // 2:1: the followed P wave opens the beat, the one that is not followed lies halfway (review B2).
      ...(plan.pBlockedHalf ? { pBlockedAt: rr / 2 } : {}),
    });
    if (this.beats.length > 6) this.beats.shift();
    this.nextBeat = t0 + rr;
    this.onBeat?.();
  }

  /** Dissociated P waves (complete AV block, JET). */
  private advanceAtria(t: number) {
    const i = this.inputs;
    // Atrial pacing captures the atria: no dissociated P waves of their own. DDD that only senses the atria and does
    // not follow every P wave (Wenckebach, 2:1; round 6b-A.2, review B2) shows them all at the atrial rate.
    // At the lower rate in a 2:1 block the P waves are not tied to the paced beats either (hercontrole R6b-A.2, B2).
    // Round 17.3a: the rule lives in beatPlan, shared with the printed 12-lead ECG.
    if (!beatPlan(i).ownAtrialClock) {
      this.pTimes = [];
      this.nextP = t;
      return;
    }
    const rr = 60 / Math.max(MIN_HR, i.atrialRate ?? 80);
    while (t >= this.nextP) {
      this.pTimes.push(this.nextP);
      if (this.pTimes.length > 8) this.pTimes.shift();
      this.nextP += rr;
    }
  }

  private startBreath(t0: number) {
    const i = this.inputs;
    const period = 60 / Math.max(MIN_RR, i.rr);
    const ti = clamp(i.mechanical ? i.tiFraction * period : 0.4 * period, 0.25, period - 0.2);
    const prevEt = this.breath?.etco2 ?? i.etco2 ?? 0;
    this.breath = { t0, period, ti, mechanical: i.mechanical, etco2: i.etco2 ?? 0, prevEt, vt: i.vtMl, peep: i.peep, ppeak: i.ppeak, pplat: i.pplat };
    this.nextBreath = t0 + period;
    this.onBreath?.(this.breath);
  }

  /** Advance the clocks to time t (s, wall clock). Call with increasing t. */
  advance(t: number) {
    if (this.beats.length === 0) {
      this.startBreath(t);
      this.startBeat(t);
    }
    while (t >= this.nextBreath) this.startBreath(this.nextBreath);
    while (t >= this.nextBeat) this.startBeat(this.nextBeat);
    this.advanceAtria(t);
    if (this.inputs.cpr) {
      if (this.cprT0 < 0) this.cprT0 = t;
    } else this.cprT0 = -1;
  }

  /** Chest compressions at 110/min: phase 0..1 within the current compression, or -1. */
  private cprPhase(t: number): number {
    if (!this.inputs.cpr || this.cprT0 < 0) return -1;
    const period = 60 / 110;
    return (((t - this.cprT0) % period) + period) % period / period;
  }

  private pulseless(): boolean {
    const r = this.inputs.rhythm ?? 'sinus';
    return r === 'vf' || r === 'asystole' || r === 'pea' || (r === 'vt' && this.inputs.sbp - this.inputs.dbp < 3);
  }

  private beatAt(t: number): Beat | null {
    for (let k = this.beats.length - 1; k >= 0; k--) {
      const b = this.beats[k] as Beat;
      if (b.t0 <= t) return b;
    }
    return this.beats[0] ?? null;
  }

  sample(ch: WaveChannel, t: number): number {
    switch (ch) {
      case 'ecg': {
        const rhythm = this.inputs.rhythm ?? 'sinus';
        let v = 0;
        if (rhythm === 'vf') {
          // Coarse VF: several incommensurate frequencies with a slowly varying amplitude.
          const amp = 0.35 + 0.15 * Math.sin(t * 0.7);
          v = amp * (Math.sin(t * 2 * Math.PI * 5.1) + 0.6 * Math.sin(t * 2 * Math.PI * 6.7 + 1.3) + 0.4 * Math.sin(t * 2 * Math.PI * 3.9 + 0.4));
        } else if (rhythm === 'asystole') {
          v = 0.01 * Math.sin(t * 9.1) + 0.008 * Math.sin(t * 23.7);
        } else {
          if (rhythm === 'af') v += 0.04 * Math.sin(t * 2 * Math.PI * 6.3) + 0.03 * Math.sin(t * 2 * Math.PI * 7.9 + 0.7);
          for (const b of this.beats) {
            if (t < b.t0 || t - b.t0 >= 2.5) continue;
            const tau = t - b.t0;
            // Sequential pacing: the atrial spike opens the beat, the ventricular spike and the paced complex follow
            // after the AV delay (spikes before the beat start would never be drawn).
            const av = (b.spikeA || b.pSensed) && b.spikeV ? PACE_AV : 0;
            if (b.kind === 'normal') v += ecgAt(tau, b.rr);
            else v += (b.kind === 'nop' ? 1 : b.qrsSign) * complexAt(tau - av, b.rr, b.kind);
            // Tegenlezing 17.3a (T2): the ST shift of ischaemia on wide complexes too, as on the 12-lead ECG.
            if (b.st) v += b.st * stShape(tau - (b.kind === 'normal' ? ecgQrsAt(b.rr) : b.kind === 'nop' ? NOP_QRS : av + WIDE_QRS), b.rr);
            if (b.spikeA) v += spike(b.kind === 'normal' ? tau - 0.005 : tau);
            // A paced atrial beat before a paced ventricle: the spike, then its P wave.
            if (b.spikeA && b.kind === 'wide') v += pWave(tau - 0.01);
            // DDD following the atria: the own P wave, then the ventricular spike after the AV delay.
            if (b.pSensed) v += pWave(tau);
            if (b.pBlockedAt !== undefined) v += pWave(tau - b.pBlockedAt);
            if (b.spikeV) v += spike(tau - av);
          }
          for (const p of this.pTimes) if (t >= p && t - p < 0.2) v += pWave(t - p);
        }
        const ph = this.cprPhase(t);
        if (ph >= 0) v += 0.7 * Math.sin(Math.PI * ph) ** 2 - 0.2;
        return v;
      }
      case 'abp': {
        const ph = this.cprPhase(t - ABP_DELAY);
        const mean = this.inputs.map ?? (this.inputs.sbp + 2 * this.inputs.dbp) / 3;
        if (this.pulseless()) {
          // No ejection: a flat line at the mean pressure, with compression pulses during CPR.
          return ph >= 0 ? this.inputs.dbp + (this.inputs.sbp - this.inputs.dbp) * Math.sin(Math.PI * Math.min(1, ph * 2.2)) ** 2 : mean;
        }
        const b = this.beatAt(t - ABP_DELAY);
        return b ? b.dbp + (b.sbp - b.dbp) * arterialShape(t - ABP_DELAY - b.t0, b.rr) : 0;
      }
      case 'pap': {
        if (this.pulseless()) return (this.inputs.spap + 2 * this.inputs.dpap) / 3;
        const b = this.beatAt(t - PAP_DELAY);
        return b ? b.dpap + (b.spap - b.dpap) * arterialShape(t - PAP_DELAY - b.t0, b.rr) : 0;
      }
      case 'cvp': {
        const b = this.beatAt(t);
        const br = this.breath;
        const resp = br ? breathEnvelope(t - br.t0, br) * (br.mechanical ? 1.5 : -1.5) : 0;
        return b ? b.cvp + cvpWaves(t - b.t0, b.rr) + resp : 0;
      }
      case 'pleth': {
        if (this.inputs.spo2 === null || this.pulseless()) return 0.04 * Math.sin(t * 37) + 0.03 * Math.sin(t * 11.3);
        const b = this.beatAt(t - PLETH_DELAY);
        return b ? b.pleth * plethShape(t - PLETH_DELAY - b.t0, b.rr) : 0;
      }
      case 'co2': {
        const br = this.breath;
        return br ? capnoAt(t - br.t0, br) : 0;
      }
      case 'resp': {
        const br = this.breath;
        return br ? breathEnvelope(t - br.t0, br) : 0;
      }
      case 'paw':
      case 'flow':
      case 'vol': {
        const br = this.breath;
        if (!br || !br.mechanical) return 0;
        return ventAt(t - br.t0, br)[ch];
      }
    }
  }
}

export interface Frame {
  t: number[];
  values: Record<WaveChannel, number[]>;
}

/** One requestAnimationFrame loop for all sweeps of a screen; pauses with the simulation. */
export class MonitorRuntime {
  readonly gen = new SignalGenerator();
  paused = false;
  private subs = new Set<(f: Frame) => void>();
  private raf = 0;
  private lastWall = 0;
  private t = 0;
  private readonly sampleHz = 250;

  set inputs(i: SignalInputs) {
    this.gen.inputs = i;
  }

  subscribe(fn: (f: Frame) => void) {
    this.subs.add(fn);
    return () => {
      this.subs.delete(fn);
    };
  }

  start() {
    if (this.raf) return;
    this.lastWall = performance.now();
    const loop = (now: number) => {
      this.raf = requestAnimationFrame(loop);
      // Cap the step after a background tab so the sweep does not jump a full screen.
      const dt = Math.min(0.1, Math.max(0, (now - this.lastWall) / 1000));
      this.lastWall = now;
      if (this.paused || dt === 0) return;
      const n = Math.max(1, Math.round(dt * this.sampleHz));
      const frame: Frame = { t: new Array(n), values: {} as Frame['values'] };
      for (const ch of WAVE_CHANNELS) frame.values[ch] = new Array(n);
      for (let k = 0; k < n; k++) {
        this.t += dt / n;
        this.gen.advance(this.t);
        frame.t[k] = this.t;
        for (const ch of WAVE_CHANNELS) (frame.values[ch] as number[])[k] = this.gen.sample(ch, this.t);
      }
      for (const s of this.subs) s(frame);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }
}
