/**
 * Round 17.3a: a 12-lead ECG drawn from the state the ECG result stores (LabResult['ecg']) and the register (`ecg.*`).
 *
 * Model (design and proof: scripts/dev/r17_3_ecg/, own model choice, no source checked): one heart vector H(t) in mV
 * (x = to the patient's left, y = to the feet, z = to the sternum), the sum of compact wavelets per beat (P, QRS loop,
 * T) plus an ST vector, fibrillation waves, pacing spikes and the compression artefact. Every lead is the projection of
 * H on its lead vector (Einthoven triangle and Goldberger for the limb leads, six directions in the horizontal plane for
 * V1–V6), so the twelve leads can never contradict each other.
 *
 * Which beat when comes from `beatPlan`, the same rules the bedside monitor uses (apps/web/src/monitor/signals.ts).
 *
 * Deterministic: a pure function of (stored result, register values, seed). No Math.random, no clock, and no draw from
 * the engine's streams: every random choice has its own stream derived from the seed of the drawing. The signals are
 * computed when shown and never stored, so runlog, replay, export and outcome hash do not change.
 *
 * Not modelled (said on the screen): QT as an outcome, electrolytes, voltages (body build, hypertrophy), regional
 * ischaemia, bundle branch block other than the case property, extrasystoles, breathing, noise.
 */
import { Rng, deriveSeed } from './rng';
import { dddPacesAtLowerRate } from './model';
import type { PacingBlock, PacingMode, RhythmKind } from './types';

export const ECG_LEADS = ['I', 'II', 'III', 'aVR', 'aVL', 'aVF', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6'] as const;
export type EcgLead = (typeof ECG_LEADS)[number];
export type Vec3 = [number, number, number];

/** Exactly what a stored ECG result holds (LabResult['ecg']). */
export interface EcgState {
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
  leads: Record<EcgLead, Float64Array>;
}

// ---- which beat when: one set of rules for the monitor and the printed ECG ------------------------------------------

export interface BeatPlanInput {
  rhythm?: RhythmKind;
  paced?: boolean;
  pacing?: PacingMode;
  /** Undefined counts as true, as the monitor always did. */
  pacedAtria?: boolean;
  pacingBlock?: PacingBlock;
  /** DDD paces at its lower rate during a 2:1 block (engine: dddPacesAtLowerRate). */
  dddLowerRate?: boolean;
}

export interface BeatPlan {
  /** Complex: normal (with its P wave), nop (supraventricular without P), wide (ventricular origin), vt. */
  kind: 'normal' | 'nop' | 'wide' | 'vt';
  spikeA: boolean;
  spikeV: boolean;
  /** A sensed P wave opens the beat; the ventricular spike follows after the AV delay (DDD tracking the atria). */
  pSensed: boolean;
  /** DDD 2:1 block: the P wave that is not followed lies halfway the interval. */
  pBlockedHalf: boolean;
  /** P waves on their own clock at the atrial rate (complete AV block, JET, DDD Wenckebach or lower-rate 2:1). */
  ownAtrialClock: boolean;
}

/**
 * The beat rules of the monitor (SignalGenerator.startBeat and advanceAtria, rounds 3, 4 and 6b-A.2), in one place.
 * VF and asystole have no beats; the caller handles them.
 */
export function beatPlan(i: BeatPlanInput): BeatPlan {
  const rhythm = i.rhythm ?? 'sinus';
  const pace: PacingMode = i.paced ? (i.pacing ?? 'uit') : 'uit';
  const atrialMode = pace === 'AAI' || pace === 'DDD';
  const atriaPaced = atrialMode && (i.pacedAtria ?? true);
  const kind: BeatPlan['kind'] =
    rhythm === 'vt' ? 'vt' : rhythm === 'avb3' || pace === 'VVI' || (pace === 'DDD' && rhythm !== 'sinus' && rhythm !== 'jet') ? 'wide' : rhythm === 'af' || (rhythm === 'jet' && !atrialMode) ? 'nop' : 'normal';
  const dddFollows = pace === 'DDD' && kind === 'wide' && !atriaPaced;
  const dddBlock = i.pacing === 'DDD' && i.pacedAtria === false && (i.pacingBlock === 'wenckebach' || (i.pacingBlock === '2:1' && i.dddLowerRate === true));
  return {
    kind,
    spikeA: atriaPaced,
    spikeV: pace === 'VVI' || (pace === 'DDD' && kind === 'wide'),
    pSensed: dddFollows && i.pacingBlock !== 'wenckebach' && !i.dddLowerRate,
    pBlockedHalf: dddFollows && i.pacingBlock === '2:1' && !i.dddLowerRate,
    ownAtrialClock: (rhythm === 'avb3' || rhythm === 'jet') && !(i.paced === true && atrialMode && !dddBlock),
  };
}

// ---- register --------------------------------------------------------------------------------------------------------

export interface EcgParams {
  pDurMs: number; prMs: number; qrsDurMs: number; qtDrawCoeff: number;
  qrsAxisDeg: number; qrsAnteriorDeg: number; pAxisDeg: number; tAxisDeg: number; tAnteriorDeg: number;
  qrsAmpMv: number; pAmpMv: number; tAmpRel: number;
  rbbb: boolean; rbbbDurMs: number; rbbbTerminalRel: number;
  infarctAnterior: boolean; infarctInferior: boolean; infarctQRel: number; infarctQMs: number;
  ventDurMs: number; ventAmpRel: number; ventTRel: number;
  escapeAxisDeg: number; escapeAnteriorDeg: number; pacedAxisDeg: number; pacedAnteriorDeg: number; vtAxisDeg: number; vtAnteriorDeg: number;
  stIschemiaMv: number; stAxisDeg: number; stAnteriorDeg: number;
  afRrLow: number; afRrHigh: number; afFAmpMv: number; afFLowHz: number; afFHighHz: number;
  vfAmpMv: number; vfLowHz: number; vfHighHz: number;
  leadAzimuthDeg: number[]; precordialGain: number;
  spikeMv: number; spikeMs: number; paceAvMs: number;
  cprRatePerMin: number; cprArtifactMv: number;
}

/** V1 to V6. */
const CHEST_LEAD_COUNT = 6;
const CHEST_LEADS = Array.from({ length: CHEST_LEAD_COUNT }, (_, k) => k + 1);

/** The `ecg.*` values of one patient (register, case overrides included). */
export function readEcgParams(values: Record<string, number>): EcgParams {
  const v = (id: string): number => {
    const x = values[id];
    if (x === undefined) throw new Error(`ECG: registerwaarde ${id} ontbreekt`);
    return x;
  };
  const positive = (id: string): number => {
    const x = v(id);
    if (!(x > 0)) throw new Error(`ECG: ${id} moet positief zijn (nu ${x})`);
    return x;
  };
  return {
    pDurMs: positive('ecg.p.dur_ms'), prMs: positive('ecg.pr_ms'), qrsDurMs: positive('ecg.qrs.dur_ms'), qtDrawCoeff: positive('ecg.qt.draw_coeff'),
    qrsAxisDeg: v('ecg.qrs.axis_frontal_deg'), qrsAnteriorDeg: v('ecg.qrs.anterior_deg'), pAxisDeg: v('ecg.p.axis_frontal_deg'),
    tAxisDeg: v('ecg.t.axis_frontal_deg'), tAnteriorDeg: v('ecg.t.anterior_deg'),
    qrsAmpMv: positive('ecg.qrs.amp_mv'), pAmpMv: v('ecg.p.amp_mv'), tAmpRel: v('ecg.t.amp_rel'),
    rbbb: v('ecg.cond.rbbb') > 0, rbbbDurMs: positive('ecg.rbbb.dur_ms'), rbbbTerminalRel: v('ecg.rbbb.terminal_rel'),
    infarctAnterior: v('ecg.infarct.anterior') > 0, infarctInferior: v('ecg.infarct.inferior') > 0, infarctQRel: v('ecg.infarct.q_rel'), infarctQMs: positive('ecg.infarct.q_ms'),
    ventDurMs: positive('ecg.vent.dur_ms'), ventAmpRel: positive('ecg.vent.amp_rel'), ventTRel: v('ecg.vent.t_rel'),
    escapeAxisDeg: v('ecg.escape.axis_frontal_deg'), escapeAnteriorDeg: v('ecg.escape.anterior_deg'),
    pacedAxisDeg: v('ecg.paced.axis_frontal_deg'), pacedAnteriorDeg: v('ecg.paced.anterior_deg'),
    vtAxisDeg: v('ecg.vt.axis_frontal_deg'), vtAnteriorDeg: v('ecg.vt.anterior_deg'),
    stIschemiaMv: v('ecg.st.ischemia_mv'), stAxisDeg: v('ecg.st.axis_frontal_deg'), stAnteriorDeg: v('ecg.st.anterior_deg'),
    afRrLow: positive('ecg.af.rr_low'), afRrHigh: positive('ecg.af.rr_high'), afFAmpMv: v('ecg.af.f_amp_mv'), afFLowHz: positive('ecg.af.f_low_hz'), afFHighHz: positive('ecg.af.f_high_hz'),
    vfAmpMv: v('ecg.vf.amp_mv'), vfLowHz: positive('ecg.vf.low_hz'), vfHighHz: positive('ecg.vf.high_hz'),
    leadAzimuthDeg: CHEST_LEADS.map((k) => v(`ecg.lead.v${k}_azimuth_deg`)), precordialGain: positive('ecg.lead.precordial_gain'),
    spikeMv: v('ecg.pace.spike_mv'), spikeMs: positive('ecg.pace.spike_ms'), paceAvMs: positive('ecg.pace.av_ms'),
    cprRatePerMin: positive('ecg.cpr.rate_min'), cprArtifactMv: v('ecg.cpr.artifact_mv'),
  };
}

// ---- structural constants (shape of the drawing, not physiology) -----------------------------------------------------

/** Sampling rate of the printed ECG (Hz) and its length (s): ten seconds, as on paper. */
export const ECG12_FS_HZ = 500;
export const ECG12_STRIP_S = 10;
/** Beats are scheduled from this long before the strip, so that the tails of earlier beats are present at t = 0. */
const LEAD_IN_S = 3;
/** Same floor as the monitor (signals.ts MIN_HR): below it the drawing keeps this rate. */
const MIN_HR = 20;
const MS = 0.001;
const SEC_PER_MIN = 60;
const HALF_TURN_DEG = 180;
const DEG = Math.PI / HALF_TURN_DEG;
/** Length of one Einthoven side relative to lead I, and Goldberger's factor for the augmented leads. */
const SIN_60 = Math.sqrt(3) / 2;
const GOLDBERGER = -0.5;
/** QRS loop of a normally conducted beat, as fractions of the QRS duration (start, length, amplitude re main). */
const QRS_SEPTAL = { start: 0, len: 0.4, amp: 0.12 };
const QRS_SEPTAL_DIR = { x: -0.6, y: -0.2, z: 0.77 };
const QRS_MAIN = { start: 0.1, len: 0.8 };
const QRS_BASAL = { start: 0.55, len: 0.45, amp: 0.15 };
const QRS_BASAL_DIR = { x: -0.3, y: -0.6, z: -0.74 };
/** Right bundle branch block: the late, slow vector to the right and to the front starts halfway the normal QRS. */
const RBBB_START = 0.5;
const RBBB_DIR = { x: -0.6, y: 0, z: 0.8 };
/** Old infarct: the early vector points away from the scar (anterior scar: backwards; inferior scar: upwards). */
const INFARCT_ANTERIOR_DIR = { x: 0.15, y: 0, z: -0.99 };
const INFARCT_INFERIOR_DIR = { x: 0.1, y: -0.99, z: 0 };
/** Beat of ventricular origin: a second, late wavelet at right angles to the main one opens the loop. */
const VENT_LATE = { start: 0.45, len: 0.55, amp: 0.3 };
const SIDE_MIN = 0.1;
/** P wave: right atrium first (to the front), left atrium later (to the back); fractions of the P duration. */
const P_PART_LEN = 0.7;
const P_SPLIT_Z = 0.7;
/** T wave: Hann wavelet on a warped time axis (slow rise, faster fall); its top lies at √½ of its length. */
const T_WARP = 2;
const T_MIN_S = 0.08;
/** The ST level is reached during the last part of the QRS, so the J point itself is displaced. */
const ST_RISE_S = 0.02;
/** Direction of a pacing spike on the body surface (arbitrary but fixed; visible in most leads). */
const SPIKE_DIR = { x: 0.5, y: 0.7, z: 0.5 };
/** Fibrillation: number of sine components. Atrial waves point mainly to V1 and the inferior leads. */
const FIB_PARTS = 5;
const AF_DIR = { x: -0.3, y: 0.5, z: 0.8 };
const AF_DIR_JITTER = 0.4;
/** VF amplitude waxes and wanes slowly (Hz). */
const VF_ENVELOPE_HZ = { lo: 0.1, hi: 0.4 };
const VF_ENVELOPE_DEPTH = 0.5;
/** Asystole: an almost flat line (same small drift as the monitor draws), in the direction of lead II. */
const ASYSTOLE_DRIFT_MV = 0.01;
const ASYSTOLE_DRIFT_RAD_S = 9.1;
/** Compression artefact: lies along lead II (as the monitor draws it) and dips below the line between compressions. */
const CPR_OFFSET_FRACTION = 0.2857142857142857;
/** The spike is drawn this much shorter than its width so that two spikes never touch (s). */
const EPS_S = 1e-9;

// ---- vectors --------------------------------------------------------------------------------------------------------

function unit(v: Vec3): Vec3 {
  const n = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / n, v[1] / n, v[2] / n];
}
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const UP: Vec3 = [0, 1, 0];
const LEFT: Vec3 = [1, 0, 0];
const vec = (o: { x: number; y: number; z: number }): Vec3 => [o.x, o.y, o.z];

/** Unit vector from a frontal axis (0° = left, +90° = feet) and a tilt out of the frontal plane (+ = anterior). */
export function ecgDirection(axisDeg: number, anteriorDeg: number): Vec3 {
  const c = Math.cos(anteriorDeg * DEG);
  return [c * Math.cos(axisDeg * DEG), c * Math.sin(axisDeg * DEG), Math.sin(anteriorDeg * DEG)];
}

/** Lead vectors: Einthoven triangle and Goldberger's augmented leads; V1–V6 in the horizontal plane. */
export function ecgLeadVectors(p: EcgParams): Record<EcgLead, Vec3> {
  const I: Vec3 = [1, 0, 0];
  const II: Vec3 = [1 / 2, SIN_60, 0];
  const out = {
    I, II,
    III: add(II, scale(I, -1)),
    aVR: scale(add(I, II), GOLDBERGER),
    aVL: add(I, scale(II, GOLDBERGER)),
    aVF: add(II, scale(I, GOLDBERGER)),
  } as Record<EcgLead, Vec3>;
  p.leadAzimuthDeg.forEach((az, k) => {
    out[`V${k + 1}` as EcgLead] = scale([Math.cos(az * DEG), 0, Math.sin(az * DEG)], p.precordialGain);
  });
  return out;
}

// ---- one beat as wavelets -------------------------------------------------------------------------------------------

interface Wavelet {
  /** Start relative to the QRS onset of the beat (s), length (s), amplitude vector (mV). */
  t0: number;
  dur: number;
  vec: Vec3;
  shape: 'hann' | 't';
}
interface StSegment { rise0: number; j: number; peak: number; end: number; vec: Vec3 }
interface BeatShape { wavelets: Wavelet[]; st: StSegment | null; qrsDur: number }
export type EcgOrigin = 'supra' | 'escape' | 'paced' | 'vt';

const hann = (u: number) => (u <= 0 || u >= 1 ? 0 : (1 - Math.cos(2 * Math.PI * u)) / 2);
const tShape = (u: number) => (u <= 0 || u >= 1 ? 0 : hann(Math.pow(u, T_WARP)));

/**
 * Direction of the main wavelet such that the net QRS area (sum of amplitude × length / 2 over all wavelets) points
 * exactly along `target`: the register axis is the axis an ECG machine would report, whatever the extra vectors do.
 */
function solveMain(target: Vec3, mainArea: number, others: { area: number; dir: Vec3 }[]): Vec3 {
  let b: Vec3 = [0, 0, 0];
  for (const o of others) b = add(b, scale(o.dir, o.area));
  const db = dot(target, b);
  const disc = db * db - dot(b, b) + mainArea * mainArea;
  if (disc < 0) throw new Error('ECG: de bijkomende vectoren zijn groter dan de hoofdvector; de as is niet te halen');
  const lambda = db + Math.sqrt(disc);
  return scale(add(scale(target, lambda), scale(b, -1)), 1 / mainArea);
}

function qrsSupra(p: EcgParams): { wavelets: Wavelet[]; dur: number } {
  const d0 = p.qrsDurMs * MS;
  const a = p.qrsAmpMv;
  const parts: { t0: number; dur: number; amp: number; dir: Vec3 }[] = [
    { t0: QRS_SEPTAL.start * d0, dur: QRS_SEPTAL.len * d0, amp: QRS_SEPTAL.amp * a, dir: unit(vec(QRS_SEPTAL_DIR)) },
    { t0: QRS_BASAL.start * d0, dur: QRS_BASAL.len * d0, amp: QRS_BASAL.amp * a, dir: unit(vec(QRS_BASAL_DIR)) },
  ];
  let dur = d0;
  if (p.rbbb) {
    dur = p.rbbbDurMs * MS;
    parts.push({ t0: RBBB_START * d0, dur: dur - RBBB_START * d0, amp: p.rbbbTerminalRel * a, dir: unit(vec(RBBB_DIR)) });
  }
  if (p.infarctAnterior) parts.push({ t0: 0, dur: p.infarctQMs * MS, amp: p.infarctQRel * a, dir: unit(vec(INFARCT_ANTERIOR_DIR)) });
  if (p.infarctInferior) parts.push({ t0: 0, dur: p.infarctQMs * MS, amp: p.infarctQRel * a, dir: unit(vec(INFARCT_INFERIOR_DIR)) });
  const main = { t0: QRS_MAIN.start * d0, dur: QRS_MAIN.len * d0 };
  const mainDir = solveMain(ecgDirection(p.qrsAxisDeg, p.qrsAnteriorDeg), (a * main.dur) / 2, parts.map((w) => ({ area: (w.amp * w.dur) / 2, dir: w.dir })));
  const wavelets: Wavelet[] = parts.map((w) => ({ t0: w.t0, dur: w.dur, vec: scale(w.dir, w.amp), shape: 'hann' }));
  wavelets.push({ t0: main.t0, dur: main.dur, vec: scale(mainDir, a), shape: 'hann' });
  return { wavelets, dur };
}

/**
 * Review R17.3a (B4): register values that are each within their range can still not be drawn together (with right
 * bundle branch block the extra vectors can outweigh the main vector, so the register axis cannot be reached). Returns
 * a message for the learner-facing sheet, or null when the beat can be built. The sheet shows the message instead of
 * a drawing; it never reports a finding as a normal result.
 */
export function ecgParamsProblem(p: EcgParams): string | null {
  try {
    qrsSupra(p);
    return null;
  } catch {
    return 'Dit ECG is met deze combinatie van registerwaarden niet te tekenen: de bijkomende vectoren van het rechterbundeltakblok zijn groter dan de hoofdvector, zodat de ingestelde as niet te halen is. Dit is een beperking van het model, geen bevinding bij de patiënt.';
  }
}

/**
 * Review R17.3a (B6): the room (s) that must be left between the end of the T wave and the next complex for a width, a
 * spike count or an ST level to be read from the drawing. Structural constant of the drawing (not a clinical value):
 * below it complex and T wave run into each other, as on a fast ventricular or paced rhythm.
 */
export const ECG_MIN_GAP_S = 0.015;

/**
 * The room between the end of the T wave of one beat and the start of the next, in seconds (negative: they overlap).
 * `null` for rhythms without a regular complex-to-complex interval (AF, VF, asystole).
 */
export function ecgComplexGapS(e: EcgState, p: EcgParams): number | null {
  if (e.rhythm === 'vf' || e.rhythm === 'asystole' || e.rhythm === 'af') return null;
  const hr = Math.max(MIN_HR, Number.isFinite(e.hr) ? e.hr : 0);
  const plan = beatPlan({ rhythm: e.rhythm, paced: e.paced, pacing: e.pacing, pacedAtria: e.pacedAtria, pacingBlock: e.pacingBlock, dddLowerRate: dddPacesAtLowerRate(e.pacingBlock, e.hr, e.atrialRate) });
  const qrs = plan.kind === 'normal' || plan.kind === 'nop' ? (p.rbbb ? p.rbbbDurMs : p.qrsDurMs) * MS : p.ventDurMs * MS;
  const tEnd = qrs + Math.max(T_MIN_S, p.qtDrawCoeff * Math.sqrt(SEC_PER_MIN / hr) - p.qrsDurMs * MS);
  return SEC_PER_MIN / hr - tEnd;
}

/** Target direction of the net QRS area of a beat of this origin. */
/** Sign of the net QRS of a ventricular origin in lead II (+1 or −1): the monitor draws its wide complex the same way. */
export function ecgQrsSignII(origin: EcgOrigin, p: EcgParams): number {
  return Math.sign(dot(ecgQrsTarget(origin, p), ecgLeadVectors(p).II)) || 1;
}

export function ecgQrsTarget(origin: EcgOrigin, p: EcgParams): Vec3 {
  if (origin === 'escape') return ecgDirection(p.escapeAxisDeg, p.escapeAnteriorDeg);
  if (origin === 'paced') return ecgDirection(p.pacedAxisDeg, p.pacedAnteriorDeg);
  if (origin === 'vt') return ecgDirection(p.vtAxisDeg, p.vtAnteriorDeg);
  return ecgDirection(p.qrsAxisDeg, p.qrsAnteriorDeg);
}

function qrsVent(origin: EcgOrigin, p: EcgParams): { wavelets: Wavelet[]; dur: number; target: Vec3 } {
  const dur = p.ventDurMs * MS;
  const a = p.ventAmpRel * p.qrsAmpMv;
  const target = ecgQrsTarget(origin, p);
  // A late wavelet at right angles to the target opens the loop; the main wavelet is turned so that the net area
  // still points along the target.
  let side = cross(target, UP);
  if (Math.hypot(side[0], side[1], side[2]) < SIDE_MIN) side = cross(target, LEFT);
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

function beatShape(origin: EcgOrigin, p: EcgParams, ischemia: boolean, meanRr: number): BeatShape {
  // QT is a drawing convention: the JT time follows √RR, a wider QRS pushes the end of T back by its extra width.
  const jt = Math.max(T_MIN_S, p.qtDrawCoeff * Math.sqrt(meanRr) - p.qrsDurMs * MS);
  if (origin === 'supra') {
    const q = qrsSupra(p);
    const tVec = scale(ecgDirection(p.tAxisDeg, p.tAnteriorDeg), p.tAmpRel * p.qrsAmpMv);
    const wavelets: Wavelet[] = [...q.wavelets, { t0: q.dur, dur: jt, vec: tVec, shape: 't' }];
    const st: StSegment | null = ischemia
      ? { rise0: q.dur - ST_RISE_S, j: q.dur, peak: q.dur + Math.SQRT1_2 * jt, end: q.dur + jt, vec: scale(ecgDirection(p.stAxisDeg, p.stAnteriorDeg), p.stIschemiaMv) }
      : null;
    return { wavelets, st, qrsDur: q.dur };
  }
  const q = qrsVent(origin, p);
  const tVec = scale(q.target, -p.ventTRel * p.ventAmpRel * p.qrsAmpMv);
  // Tegenlezing 17.3a (T2): ischaemia shifts the ST segment of wide complexes too (same vector, after the wide QRS);
  // the interpretation key names ST changes whenever the model is ischaemic.
  const st: StSegment | null = ischemia
    ? { rise0: q.dur - ST_RISE_S, j: q.dur, peak: q.dur + Math.SQRT1_2 * jt, end: q.dur + jt, vec: scale(ecgDirection(p.stAxisDeg, p.stAnteriorDeg), p.stIschemiaMv) }
    : null;
  return { wavelets: [...q.wavelets, { t0: q.dur, dur: jt, vec: tVec, shape: 't' }], st, qrsDur: q.dur };
}

function pWavelets(onset: number, p: EcgParams): Wavelet[] {
  const d = ecgDirection(p.pAxisDeg, 0);
  const len = P_PART_LEN * p.pDurMs * MS;
  return [
    { t0: onset, dur: len, vec: scale(unit(add(d, [0, 0, P_SPLIT_Z])), p.pAmpMv), shape: 'hann' },
    { t0: onset + p.pDurMs * MS - len, dur: len, vec: scale(unit(add(d, [0, 0, -P_SPLIT_Z])), p.pAmpMv), shape: 'hann' },
  ];
}

// ---- schedule -------------------------------------------------------------------------------------------------------

export interface EcgBeat {
  /** QRS onset (s). */
  tq: number;
  origin: EcgOrigin;
  /** Onsets of P waves tied to this beat. */
  pOnsets: number[];
  spikeA: number | null;
  spikeV: number | null;
}
export interface EcgSchedule {
  beats: EcgBeat[];
  /** P waves on their own clock (complete AV block, JET, DDD Wenckebach, lower-rate 2:1). */
  looseP: number[];
  meanRr: number;
  /** Did the strip draw the P wave inside the T wave of the previous beat (coupling not visible)? */
  pInT: boolean;
  /**
   * Tegenlezing 17.3a (T1): P waves on their own clock whose distance to the next complex varies over the strip by less
   * than one PR interval. Atria and ventricles then look coupled (for instance 2:1) although they are dissociated.
   */
  pLocked: boolean;
}

/** Atrial pacing: the spike comes this long before its P wave (s); the same 10 ms as the monitor. */
const SPIKE_TO_P_S = 0.01;

export function ecgSchedule(e: EcgState, p: EcgParams, seed: number, tEnd = ECG12_STRIP_S): EcgSchedule {
  const meanRr = SEC_PER_MIN / Math.max(MIN_HR, Number.isFinite(e.hr) ? e.hr : 0);
  const plan = beatPlan({ rhythm: e.rhythm, paced: e.paced, pacing: e.pacing, pacedAtria: e.pacedAtria, pacingBlock: e.pacingBlock, dddLowerRate: dddPacesAtLowerRate(e.pacingBlock, e.hr, e.atrialRate) });
  const out: EcgSchedule = { beats: [], looseP: [], meanRr, pInT: false, pLocked: false };
  const phase = new Rng(deriveSeed(seed, 'ecg12:fase'));
  const spike = p.spikeMs * MS;
  if (e.rhythm !== 'vf' && e.rhythm !== 'asystole') {
    const afRng = new Rng(deriveSeed(seed, 'ecg12:af-rr'));
    const origin: EcgOrigin = plan.kind === 'vt' ? 'vt' : plan.kind === 'wide' ? (plan.spikeV ? 'paced' : 'escape') : 'supra';
    // Atrial activity tied to the beat: its own P (normal), a paced atrium, or a sensed P that DDD follows.
    const tiedP = plan.kind === 'normal' || plan.pSensed || (plan.spikeA && plan.kind !== 'nop' && !plan.ownAtrialClock);
    // With a ventricular spike after atrial activity the atria lead by the AV delay of the pacemaker, otherwise by PR.
    const lead = plan.spikeV && tiedP ? p.paceAvMs * MS : p.prMs * MS;
    for (let tq = -LEAD_IN_S + phase.uniform() * meanRr; tq < tEnd + meanRr; ) {
      const rr = e.rhythm === 'af' ? meanRr * (p.afRrLow + (p.afRrHigh - p.afRrLow) * afRng.uniform()) : meanRr;
      const pOn = tq - lead;
      const pOnsets = tiedP ? [pOn] : [];
      if (plan.pBlockedHalf) pOnsets.push(pOn + rr / 2);
      out.beats.push({
        tq, origin, pOnsets,
        spikeA: plan.spikeA && tiedP ? pOn - SPIKE_TO_P_S : null,
        spikeV: plan.spikeV ? tq - spike : null,
      });
      tq += rr;
    }
  }
  if (plan.ownAtrialClock) {
    const pp = SEC_PER_MIN / Math.max(MIN_HR, e.atrialRate);
    const pPhase = new Rng(deriveSeed(seed, 'ecg12:p-fase'));
    for (let t = -LEAD_IN_S + pPhase.uniform() * pp; t < tEnd; t += pp) out.looseP.push(t);
    // Interval from the last loose P wave to each complex on the strip; its spread is how far the P moves.
    const gaps = out.beats.filter((b) => b.tq >= 0 && b.tq < tEnd).flatMap((b) => {
      const before = out.looseP.filter((t) => t <= b.tq);
      return before.length ? [b.tq - (before[before.length - 1] as number)] : [];
    });
    // On a circle of one P-P interval: a P wave that passes the complex is no jump of a whole P-P interval.
    if (gaps.length > 1) {
      const g = gaps.map((x) => x % pp).sort((a, b) => a - b);
      let widest = (g[0] as number) + pp - (g[g.length - 1] as number);
      for (let k = 1; k < g.length; k++) widest = Math.max(widest, (g[k] as number) - (g[k - 1] as number));
      out.pLocked = pp - widest < p.prMs * MS;
    }
  }
  // Coupled P wave inside the T wave of the previous beat: the coupling cannot be read from the strip.
  if (out.beats.some((b) => b.pOnsets.length) && e.rhythm !== 'af') {
    const qrs = out.beats[0]?.origin === 'supra' ? (p.rbbb ? p.rbbbDurMs : p.qrsDurMs) * MS : p.ventDurMs * MS;
    const tEndT = qrs + Math.max(T_MIN_S, p.qtDrawCoeff * Math.sqrt(meanRr) - p.qrsDurMs * MS);
    out.pInT = meanRr - (plan.spikeV ? p.paceAvMs : p.prMs) * MS < tEndT;
  }
  return out;
}

// ---- synthesis ------------------------------------------------------------------------------------------------------

export function ecg12(e: EcgState, p: EcgParams, seed: number): Ecg12 & { schedule: EcgSchedule } {
  const fs = ECG12_FS_HZ;
  const n = Math.round(ECG12_STRIP_S * fs);
  const x = new Float64Array(n);
  const y = new Float64Array(n);
  const z = new Float64Array(n);
  const put = (i: number, v: Vec3, k: number) => {
    x[i] = (x[i] as number) + v[0] * k;
    y[i] = (y[i] as number) + v[1] * k;
    z[i] = (z[i] as number) + v[2] * k;
  };
  const span = (t0: number, t1: number, f: (t: number, i: number) => void) => {
    const i0 = Math.max(0, Math.ceil(t0 * fs));
    const i1 = Math.min(n - 1, Math.floor(t1 * fs));
    for (let i = i0; i <= i1; i++) f(i / fs, i);
  };
  const addWavelet = (at: number, w: Wavelet) => span(at + w.t0, at + w.t0 + w.dur, (t, i) => put(i, w.vec, (w.shape === 't' ? tShape : hann)((t - at - w.t0) / w.dur)));
  const spikeDir = unit(vec(SPIKE_DIR));
  const addSpike = (at: number) => span(at, at + p.spikeMs * MS - EPS_S, (_t, i) => put(i, spikeDir, p.spikeMv));

  const sch = ecgSchedule(e, p, seed);
  const shapes = new Map<EcgOrigin, BeatShape>();
  for (const b of sch.beats) {
    let s = shapes.get(b.origin);
    if (!s) shapes.set(b.origin, (s = beatShape(b.origin, p, e.ischemia, sch.meanRr)));
    for (const w of s.wavelets) addWavelet(b.tq, w);
    if (s.st) {
      const st = s.st;
      span(b.tq + st.rise0, b.tq + st.end, (t, i) => {
        const tau = t - b.tq;
        const k = tau < st.j ? (1 - Math.cos((Math.PI * (tau - st.rise0)) / (st.j - st.rise0))) / 2 : tau <= st.peak ? 1 : (1 + Math.cos((Math.PI * (tau - st.peak)) / (st.end - st.peak))) / 2;
        put(i, st.vec, k);
      });
    }
    for (const on of b.pOnsets) for (const w of pWavelets(on, p)) addWavelet(0, w);
    if (b.spikeA !== null) addSpike(b.spikeA);
    if (b.spikeV !== null) addSpike(b.spikeV);
  }
  for (const t of sch.looseP) for (const w of pWavelets(t, p)) addWavelet(0, w);

  // Fibrillation: sine components with seeded frequency, phase and direction.
  const fib = (label: string, lo: number, hi: number) => {
    const r = new Rng(deriveSeed(seed, label));
    return Array.from({ length: FIB_PARTS }, () => ({ hz: lo + (hi - lo) * r.uniform(), ph: 2 * Math.PI * r.uniform(), a: r.uniform(), b: r.uniform(), c: r.uniform(), envHz: VF_ENVELOPE_HZ.lo + (VF_ENVELOPE_HZ.hi - VF_ENVELOPE_HZ.lo) * r.uniform(), envPh: 2 * Math.PI * r.uniform() }));
  };
  const centred = (c: { a: number; b: number; c: number }): Vec3 => [c.a - 1 / 2, c.b - 1 / 2, c.c - 1 / 2];
  if (e.rhythm === 'af') {
    const parts = fib('ecg12:af-golven', p.afFLowHz, p.afFHighHz).map((c) => ({ ...c, dir: unit(add(vec(AF_DIR), scale(centred(c), 2 * AF_DIR_JITTER))) }));
    const k = p.afFAmpMv / Math.sqrt(FIB_PARTS);
    for (let i = 0; i < n; i++) for (const c of parts) put(i, c.dir, k * Math.sin((2 * Math.PI * c.hz * i) / fs + c.ph));
  }
  if (e.rhythm === 'vf') {
    const parts = fib('ecg12:vf-golven', p.vfLowHz, p.vfHighHz).map((c) => ({ ...c, dir: unit(centred(c)) }));
    const k = p.vfAmpMv / Math.sqrt(FIB_PARTS);
    for (let i = 0; i < n; i++) {
      const t = i / fs;
      for (const c of parts) put(i, c.dir, k * (1 + VF_ENVELOPE_DEPTH * Math.sin(2 * Math.PI * c.envHz * t + c.envPh)) * Math.sin(2 * Math.PI * c.hz * t + c.ph));
    }
  }
  const alongII = unit([1 / 2, SIN_60, 0]);
  if (e.rhythm === 'asystole') for (let i = 0; i < n; i++) put(i, alongII, ASYSTOLE_DRIFT_MV * Math.sin((ASYSTOLE_DRIFT_RAD_S * i) / fs));
  if (e.cpr) {
    // Chest compressions: a large artefact along lead II, as on the monitor.
    const period = SEC_PER_MIN / p.cprRatePerMin;
    const t0 = new Rng(deriveSeed(seed, 'ecg12:cpr')).uniform() * period;
    for (let i = 0; i < n; i++) {
      const ph = ((((i / fs - t0) % period) + period) % period) / period;
      put(i, alongII, p.cprArtifactMv * (Math.sin(Math.PI * ph) ** 2 - CPR_OFFSET_FRACTION));
    }
  }

  const lv = ecgLeadVectors(p);
  const leads = {} as Record<EcgLead, Float64Array>;
  for (const l of ECG_LEADS) {
    const v = lv[l];
    const a = new Float64Array(n);
    for (let i = 0; i < n; i++) a[i] = v[0] * (x[i] as number) + v[1] * (y[i] as number) + v[2] * (z[i] as number);
    leads[l] = a;
  }
  return { fs, leads, schedule: sch };
}

/** Seed of one printed ECG: derived from the seed of the run and the id of the result; no engine draw is used. */
export const ecg12Seed = (runSeed: number, resultId: string | number) => deriveSeed(runSeed, `ecg12:${resultId}`);

/** Frontal angle (°) between two directions, folded into [0, 180]. */
export const angleDiffDeg = (a: number, b: number) => Math.abs(((a - b + 3 * HALF_TURN_DEG) % (2 * HALF_TURN_DEG)) - HALF_TURN_DEG);
