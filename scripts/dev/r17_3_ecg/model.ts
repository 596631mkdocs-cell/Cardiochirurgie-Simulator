// Round 17.3a (measurement, no product code): a 12-lead ECG from the state of the physiology engine.
//
// Model: one heart vector H(t) in mV (x = to the patient's left, y = to the feet, z = to the sternum), the sum of
// compact wavelets per beat (P, QRS loop, T) plus an ST vector, fibrillation and pacing spikes. Each of the twelve
// leads is the projection of H on its lead vector (Einthoven triangle for the limb leads, six directions in the
// horizontal plane for V1–V6). Own model choice, no source checked.
//
// Deterministic: a pure function of (input, parameters, seed). No Math.random, no clock, no engine RNG draws.
// Every random choice (start phase, AF intervals, fibrillation waves) comes from its own stream derived from the seed.
import { Rng, deriveSeed } from '../../../packages/physio-engine/src/rng';
import type { PacingBlock, PacingMode, RhythmKind } from '../../../packages/physio-engine/src/types';
import type { EcgParams } from './register';

export const LEADS = ['I', 'II', 'III', 'aVR', 'aVL', 'aVF', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6'] as const;
export type Lead = (typeof LEADS)[number];
export type V3 = [number, number, number];

/** Exactly what a stored ECG result holds today (LabResult['ecg'], measurement.ts). */
export interface EcgInput {
  rhythm: RhythmKind;
  hr: number;
  paced: boolean;
  pacing: PacingMode;
  cpr: boolean;
  ischemia: boolean;
  pacedAtria: boolean;
  atrialRate: number;
  pacingBlock?: PacingBlock;
}

export interface Ecg12 {
  fs: number;
  leads: Record<Lead, Float64Array>;
}

// --- structural constants (shape of the drawing, not physiology) ---------------------------------------------------
/** Sampling rate of the printed ECG (Hz) and its length (s). */
export const FS_HZ = 500;
export const STRIP_S = 10;
/** Beats are scheduled from this long before the strip, so that the tails of earlier beats are present at t = 0. */
const LEAD_IN_S = 3;
/** Same floor as the monitor (signals.ts MIN_HR): below it the drawing keeps this rate. */
const MIN_HR = 20;
const MS = 0.001;
const DEG = Math.PI / 180;
/** QRS loop of a normally conducted beat, as fractions of the QRS duration: [start, length, amplitude re main]. */
const QRS_SEPTAL = { start: 0, len: 0.4, amp: 0.12, dir: unit([-0.6, -0.2, 0.77]) };
const QRS_MAIN = { start: 0.1, len: 0.8 };
const QRS_BASAL = { start: 0.55, len: 0.45, amp: 0.15, dir: unit([-0.3, -0.6, -0.74]) };
/** Right bundle branch block: the late, slow vector to the right and to the front starts halfway the normal QRS. */
const RBBB_START = 0.5;
const RBBB_DIR = unit([-0.6, 0, 0.8]);
/** Old infarct: the early vector points away from the scar (anterior scar: backwards; inferior scar: upwards). */
const INFARCT_ANTERIOR_DIR = unit([0.15, 0, -0.99]);
const INFARCT_INFERIOR_DIR = unit([0.1, -0.99, 0]);
/** Beat of ventricular origin: a second, late wavelet at right angles to the main one opens the loop. */
const VENT_LATE = { start: 0.45, len: 0.55, amp: 0.3 };
/** P wave: right atrium first (to the front), left atrium later (to the back); both as fractions of the P duration. */
const P_PART_LEN = 0.7;
const P_SPLIT_Z = 0.7;
/** T wave: Hann wavelet on a warped time axis (slow rise, faster fall); its top lies at √½ of its length. */
const T_WARP = 2;
const T_MIN_S = 0.08;
/** The ST level is reached during the last part of the QRS, so the J point itself is displaced. */
const ST_RISE_S = 0.02;
/** Direction of a pacing spike on the body surface (arbitrary but fixed; visible in most leads). */
const SPIKE_DIR = unit([0.5, 0.7, 0.5]);
/** Fibrillation: number of sine components. Atrial waves point mainly to V1 and the inferior leads. */
const FIB_PARTS = 5;
const AF_DIR: V3 = [-0.3, 0.5, 0.8];
const AF_DIR_JITTER = 0.4;
/** VF amplitude waxes and wanes slowly (Hz). */
const VF_ENVELOPE_HZ: [number, number] = [0.1, 0.4];
const VF_ENVELOPE_DEPTH = 0.5;
/** Asystole: an almost flat line (same small drift as the monitor draws). */
const ASYSTOLE_DRIFT_MV = 0.01;

// --- small vector helpers ------------------------------------------------------------------------------------------
export function unit(v: V3): V3 {
  const n = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / n, v[1] / n, v[2] / n];
}
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Unit vector from a frontal axis (0° = left, +90° = feet) and a tilt out of the frontal plane (+ = anterior). */
export function direction(axisDeg: number, anteriorDeg: number): V3 {
  const c = Math.cos(anteriorDeg * DEG);
  return [c * Math.cos(axisDeg * DEG), c * Math.sin(axisDeg * DEG), Math.sin(anteriorDeg * DEG)];
}

/** Lead vectors: Einthoven triangle and Goldberger's augmented leads; V1–V6 in the horizontal plane. */
export function leadVectors(p: EcgParams): Record<Lead, V3> {
  const I: V3 = [1, 0, 0];
  const II: V3 = [0.5, Math.sqrt(3) / 2, 0];
  const out = {
    I, II,
    III: add(II, scale(I, -1)),
    aVR: scale(add(I, II), -0.5),
    aVL: add(I, scale(II, -0.5)),
    aVF: add(II, scale(I, -0.5)),
  } as Record<Lead, V3>;
  p.leadAzimuthDeg.forEach((az, k) => {
    out[`V${k + 1}` as Lead] = scale([Math.cos(az * DEG), 0, Math.sin(az * DEG)], p.precordialGain);
  });
  return out;
}

// --- one beat as wavelets ------------------------------------------------------------------------------------------
interface Wavelet {
  /** Start relative to the QRS onset of the beat (s), length (s), amplitude vector (mV). */
  t0: number;
  dur: number;
  vec: V3;
  shape: 'hann' | 't';
}
interface StSegment { rise0: number; j: number; peak: number; end: number; vec: V3 }
interface BeatShape { wavelets: Wavelet[]; st: StSegment | null; qrsDur: number }
export type Origin = 'supra' | 'escape' | 'paced' | 'vt';

const hann = (u: number) => (u <= 0 || u >= 1 ? 0 : 0.5 * (1 - Math.cos(2 * Math.PI * u)));
const tShape = (u: number) => (u <= 0 || u >= 1 ? 0 : hann(Math.pow(u, T_WARP)));

/**
 * Direction of the main wavelet such that the net QRS area (sum of amplitude × length / 2 over all wavelets) points
 * exactly along `target`: the register axis is the axis an ECG machine would report, whatever the extra vectors do.
 */
function solveMain(target: V3, mainArea: number, others: { area: number; dir: V3 }[]): V3 {
  let b: V3 = [0, 0, 0];
  for (const o of others) b = add(b, scale(o.dir, o.area));
  const db = dot(target, b);
  const disc = db * db - dot(b, b) + mainArea * mainArea;
  if (disc < 0) throw new Error('ecg: de bijkomende vectoren zijn groter dan de hoofdvector; de as is niet te halen');
  const lambda = db + Math.sqrt(disc);
  return scale(add(scale(target, lambda), scale(b, -1)), 1 / mainArea);
}

function qrsSupra(p: EcgParams): { wavelets: Wavelet[]; dur: number } {
  const d0 = p.qrsDurMs * MS;
  const a = p.qrsAmpMv;
  const parts: { t0: number; dur: number; amp: number; dir: V3 }[] = [
    { t0: QRS_SEPTAL.start * d0, dur: QRS_SEPTAL.len * d0, amp: QRS_SEPTAL.amp * a, dir: QRS_SEPTAL.dir },
    { t0: QRS_BASAL.start * d0, dur: QRS_BASAL.len * d0, amp: QRS_BASAL.amp * a, dir: QRS_BASAL.dir },
  ];
  let dur = d0;
  if (p.rbbb) {
    dur = p.rbbbDurMs * MS;
    parts.push({ t0: RBBB_START * d0, dur: dur - RBBB_START * d0, amp: p.rbbbTerminalRel * a, dir: RBBB_DIR });
  }
  if (p.infarctAnterior) parts.push({ t0: 0, dur: p.infarctQMs * MS, amp: p.infarctQRel * a, dir: INFARCT_ANTERIOR_DIR });
  if (p.infarctInferior) parts.push({ t0: 0, dur: p.infarctQMs * MS, amp: p.infarctQRel * a, dir: INFARCT_INFERIOR_DIR });
  const main = { t0: QRS_MAIN.start * d0, dur: QRS_MAIN.len * d0 };
  const mainDir = solveMain(direction(p.qrsAxisDeg, p.qrsAnteriorDeg), (a * main.dur) / 2, parts.map((w) => ({ area: (w.amp * w.dur) / 2, dir: w.dir })));
  const wavelets: Wavelet[] = parts.map((w) => ({ t0: w.t0, dur: w.dur, vec: scale(w.dir, w.amp), shape: 'hann' }));
  wavelets.push({ t0: main.t0, dur: main.dur, vec: scale(mainDir, a), shape: 'hann' });
  return { wavelets, dur };
}

/** Target direction of the net QRS area of a beat (what the check compares the measured axis with). */
export function qrsTarget(origin: Origin, p: EcgParams): V3 {
  if (origin === 'escape') return direction(p.escapeAxisDeg, p.escapeAnteriorDeg);
  if (origin === 'paced') return direction(p.pacedAxisDeg, p.pacedAnteriorDeg);
  if (origin === 'vt') return direction(p.vtAxisDeg, p.vtAnteriorDeg);
  return direction(p.qrsAxisDeg, p.qrsAnteriorDeg);
}

function qrsVent(origin: Origin, p: EcgParams): { wavelets: Wavelet[]; dur: number; target: V3 } {
  const dur = p.ventDurMs * MS;
  const a = p.ventAmpRel * p.qrsAmpMv;
  const target = qrsTarget(origin, p);
  // A late wavelet at right angles to the target opens the loop; the main wavelet is turned so that the net area
  // still points along the target.
  let side = cross(target, [0, 1, 0]);
  if (Math.hypot(side[0], side[1], side[2]) < 0.1) side = cross(target, [1, 0, 0]);
  side = unit(side);
  const late = { t0: VENT_LATE.start * dur, dur: VENT_LATE.len * dur, amp: VENT_LATE.amp * a };
  const mainDir = solveMain(target, (a * dur) / 2, [{ area: (late.amp * late.dur) / 2, dir: side }]);
  return {
    dur, target,
    wavelets: [
      { t0: 0, dur, vec: scale(mainDir, a), shape: 'hann' },
      { t0: late.t0, dur: late.dur, vec: scale(side, late.amp), shape: 'hann' },
    ],
  };
}

function beatShape(origin: Origin, p: EcgParams, ischemia: boolean, meanRr: number): BeatShape {
  // QT is a drawing convention: the JT time follows √RR, a wider QRS pushes the end of T back by its extra width.
  const jt = Math.max(T_MIN_S, p.qtDrawCoeff * Math.sqrt(meanRr) - p.qrsDurMs * MS);
  if (origin === 'supra') {
    const q = qrsSupra(p);
    const tVec = scale(direction(p.tAxisDeg, p.tAnteriorDeg), p.tAmpRel * p.qrsAmpMv);
    const wavelets: Wavelet[] = [...q.wavelets, { t0: q.dur, dur: jt, vec: tVec, shape: 't' }];
    const st: StSegment | null = ischemia
      ? { rise0: q.dur - ST_RISE_S, j: q.dur, peak: q.dur + Math.SQRT1_2 * jt, end: q.dur + jt, vec: scale(direction(p.stAxisDeg, p.stAnteriorDeg), p.stIschemiaMv) }
      : null;
    return { wavelets, st, qrsDur: q.dur };
  }
  const q = qrsVent(origin, p);
  const tVec = scale(q.target, -p.ventTRel * p.ventAmpRel * p.qrsAmpMv);
  return { wavelets: [...q.wavelets, { t0: q.dur, dur: jt, vec: tVec, shape: 't' }], st: null, qrsDur: q.dur };
}

function pWavelets(onset: number, p: EcgParams): Wavelet[] {
  const d = direction(p.pAxisDeg, 0);
  const len = P_PART_LEN * p.pDurMs * MS;
  return [
    { t0: onset, dur: len, vec: scale(unit(add(d, [0, 0, P_SPLIT_Z])), p.pAmpMv), shape: 'hann' },
    { t0: onset + p.pDurMs * MS - len, dur: len, vec: scale(unit(add(d, [0, 0, -P_SPLIT_Z])), p.pAmpMv), shape: 'hann' },
  ];
}

// --- which beat when (the same rules as the monitor, SignalGenerator.startBeat / advanceAtria) -----------------------
export interface Beat {
  /** QRS onset (s). */
  tq: number;
  origin: Origin;
  /** Onset of a P wave tied to this beat, or null. */
  pOnset: number | null;
  spikeA: number | null;
  spikeV: number | null;
}
export interface Schedule { beats: Beat[]; looseP: number[]; meanRr: number }

export function schedule(input: EcgInput, p: EcgParams, seed: number, tEnd = STRIP_S): Schedule {
  if (input.pacingBlock) throw new Error('ecg-prototype: pacemaker-Wenckebach en 2:1 zijn niet in het prototype opgenomen');
  if (input.cpr) throw new Error('ecg-prototype: het compressieartefact is niet in het prototype opgenomen');
  const rhythm = input.rhythm;
  const meanRr = 60 / Math.max(MIN_HR, Number.isFinite(input.hr) ? input.hr : 0);
  const out: Schedule = { beats: [], looseP: [], meanRr };
  const phase = new Rng(deriveSeed(seed, 'ecg12:fase'));
  const pace: PacingMode = input.paced ? input.pacing : 'uit';
  const atrialPace = pace === 'AAI' || pace === 'DDD';
  if (rhythm !== 'vf' && rhythm !== 'asystole') {
    const afRng = new Rng(deriveSeed(seed, 'ecg12:af-rr'));
    const wide = rhythm === 'avb3' || pace === 'VVI' || (pace === 'DDD' && rhythm !== 'sinus' && rhythm !== 'jet');
    const noP = rhythm === 'af' || (rhythm === 'jet' && !atrialPace);
    const spikeV = pace === 'VVI' || (pace === 'DDD' && wide);
    const origin: Origin = rhythm === 'vt' ? 'vt' : wide ? (spikeV ? 'paced' : 'escape') : 'supra';
    const atriaPaced = atrialPace && input.pacedAtria;
    const sensed = pace === 'DDD' && wide && !atriaPaced;
    const spike = p.spikeMs * MS;
    // With a ventricular spike the atria lead by the AV delay of the pacemaker, otherwise by the PR interval.
    const lead = spikeV ? p.paceAvMs * MS : p.prMs * MS;
    const hasP = rhythm !== 'vt' && (atriaPaced || sensed || (!wide && !noP));
    for (let tq = -LEAD_IN_S + phase.uniform() * meanRr; tq < tEnd + meanRr; ) {
      out.beats.push({
        tq, origin,
        pOnset: hasP ? tq - lead : null,
        spikeA: atriaPaced && rhythm !== 'vt' ? tq - lead - spike : null,
        spikeV: spikeV && rhythm !== 'vt' ? tq - spike : null,
      });
      tq += rhythm === 'af' ? meanRr * (p.afRrLow + (p.afRrHigh - p.afRrLow) * afRng.uniform()) : meanRr;
    }
  }
  // P waves on their own clock: complete AV block and JET, unless the pacemaker captures or follows the atria.
  if ((rhythm === 'avb3' || rhythm === 'jet') && !(input.paced && atrialPace)) {
    const pp = 60 / Math.max(MIN_HR, input.atrialRate);
    const pPhase = new Rng(deriveSeed(seed, 'ecg12:p-fase'));
    for (let t = -LEAD_IN_S + pPhase.uniform() * pp; t < tEnd; t += pp) out.looseP.push(t);
  }
  return out;
}

// --- synthesis -----------------------------------------------------------------------------------------------------
export interface Synthesis { ecg: Ecg12; schedule: Schedule; heart: { x: Float64Array; y: Float64Array; z: Float64Array } }

export function ecg12(input: EcgInput, p: EcgParams, seed: number): Synthesis {
  const n = Math.round(STRIP_S * FS_HZ);
  const x = new Float64Array(n);
  const y = new Float64Array(n);
  const z = new Float64Array(n);
  const put = (i: number, v: V3, k: number) => {
    x[i] = (x[i] as number) + v[0] * k;
    y[i] = (y[i] as number) + v[1] * k;
    z[i] = (z[i] as number) + v[2] * k;
  };
  const span = (t0: number, t1: number, f: (t: number, i: number) => void) => {
    const i0 = Math.max(0, Math.ceil(t0 * FS_HZ));
    const i1 = Math.min(n - 1, Math.floor(t1 * FS_HZ));
    for (let i = i0; i <= i1; i++) f(i / FS_HZ, i);
  };
  const addWavelet = (at: number, w: Wavelet) => span(at + w.t0, at + w.t0 + w.dur, (t, i) => put(i, w.vec, (w.shape === 't' ? tShape : hann)((t - at - w.t0) / w.dur)));
  const addSpike = (at: number) => span(at, at + p.spikeMs * MS - 1e-9, (_t, i) => put(i, SPIKE_DIR, p.spikeMv));

  const sch = schedule(input, p, seed);
  const shapes = new Map<Origin, BeatShape>();
  for (const b of sch.beats) {
    let s = shapes.get(b.origin);
    if (!s) shapes.set(b.origin, (s = beatShape(b.origin, p, input.ischemia, sch.meanRr)));
    for (const w of s.wavelets) addWavelet(b.tq, w);
    if (s.st) {
      const st = s.st;
      span(b.tq + st.rise0, b.tq + st.end, (t, i) => {
        const tau = t - b.tq;
        const k = tau < st.j ? 0.5 * (1 - Math.cos((Math.PI * (tau - st.rise0)) / (st.j - st.rise0))) : tau <= st.peak ? 1 : 0.5 * (1 + Math.cos((Math.PI * (tau - st.peak)) / (st.end - st.peak)));
        put(i, st.vec, k);
      });
    }
    if (b.pOnset !== null) for (const w of pWavelets(b.pOnset, p)) addWavelet(0, w);
    if (b.spikeA !== null) addSpike(b.spikeA);
    if (b.spikeV !== null) addSpike(b.spikeV);
  }
  for (const t of sch.looseP) for (const w of pWavelets(t, p)) addWavelet(0, w);

  // Fibrillation: sine components with seeded frequency, phase and direction.
  const fib = (label: string, lo: number, hi: number) => {
    const r = new Rng(deriveSeed(seed, label));
    return Array.from({ length: FIB_PARTS }, () => ({ hz: lo + (hi - lo) * r.uniform(), ph: 2 * Math.PI * r.uniform(), a: r.uniform(), b: r.uniform(), c: r.uniform(), envHz: VF_ENVELOPE_HZ[0] + (VF_ENVELOPE_HZ[1] - VF_ENVELOPE_HZ[0]) * r.uniform(), envPh: 2 * Math.PI * r.uniform() }));
  };
  if (input.rhythm === 'af') {
    const parts = fib('ecg12:af-golven', p.afFLowHz, p.afFHighHz).map((c) => ({ ...c, dir: unit(add(AF_DIR, scale([c.a - 0.5, c.b - 0.5, c.c - 0.5], 2 * AF_DIR_JITTER))) }));
    const k = p.afFAmpMv / Math.sqrt(FIB_PARTS);
    for (let i = 0; i < n; i++) for (const c of parts) put(i, c.dir, k * Math.sin((2 * Math.PI * c.hz * i) / FS_HZ + c.ph));
  }
  if (input.rhythm === 'vf') {
    const parts = fib('ecg12:vf-golven', p.vfLowHz, p.vfHighHz).map((c) => ({ ...c, dir: unit([c.a - 0.5, c.b - 0.5, c.c - 0.5]) }));
    const k = p.vfAmpMv / Math.sqrt(FIB_PARTS);
    for (let i = 0; i < n; i++) {
      const t = i / FS_HZ;
      for (const c of parts) put(i, c.dir, k * (1 + VF_ENVELOPE_DEPTH * Math.sin(2 * Math.PI * c.envHz * t + c.envPh)) * Math.sin(2 * Math.PI * c.hz * t + c.ph));
    }
  }
  if (input.rhythm === 'asystole') {
    for (let i = 0; i < n; i++) put(i, [1, 0.8, 0.6], ASYSTOLE_DRIFT_MV * Math.sin((9.1 * i) / FS_HZ));
  }

  const lv = leadVectors(p);
  const leads = {} as Record<Lead, Float64Array>;
  for (const l of LEADS) {
    const v = lv[l];
    const a = new Float64Array(n);
    for (let i = 0; i < n; i++) a[i] = v[0] * (x[i] as number) + v[1] * (y[i] as number) + v[2] * (z[i] as number);
    leads[l] = a;
  }
  return { ecg: { fs: FS_HZ, leads }, schedule: sch, heart: { x, y, z } };
}

/** Seed of one printed ECG: derived from the seed of the run and the id of the result; no engine draw is used. */
export const ecgSeed = (runSeed: number, resultId: string | number) => deriveSeed(runSeed, `ecg12:${resultId}`);
