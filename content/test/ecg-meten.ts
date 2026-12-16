// Round 17.3a (tests): what a reader can measure on the twelve sampled leads (from the prototype scripts/dev/r17_3_ecg/meten.ts).
// This file knows nothing about the engine state, the parameters or the beat schedule: it gets { fs, leads } only.
// The thresholds below are conventions of this check (test thresholds), not model values.
import type { Ecg12, EcgLead as Lead } from '@dsim/physio-engine';

const INDEPENDENT: Lead[] = ['I', 'II', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6'];
const ALL: Lead[] = ['I', 'II', 'III', 'aVR', 'aVL', 'aVF', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6'];
/** Standard directions of V1–V6 in the horizontal plane a reader assumes (0° = left, +90° = anterior). */
const NOMINAL_AZIMUTH_DEG = [120, 90, 75, 60, 30, 0];

/** A pacing spike: a deviation from the 5-sample median, summed over the eight independent leads (mV). */
const SPIKE_SUM_MV = 1.0;
/** No electrical activity: peak-to-peak below this in every lead (mV). */
const FLAT_MV = 0.05;
/** R detection: energy window (s), threshold as a fraction of the largest energy, refractory time (s), fiducial window (s). */
const ENERGY_WIN_S = 0.12;
const DETECT_FRACTION = 0.3;
const REFRACTORY_S = 0.15;
const FIDUCIAL_HALF_S = 0.1;
const EDGE_S = 0.12;
/** Organised complexes: correlation of every beat with the median beat over this window around the fiducial. */
const CORR_WIN_S: [number, number] = [-0.06, 0.14];
const ORGANISED_CORR = 0.9;
const MIN_BEATS = 3;
/** Median beat: it starts this long before the fiducial (at most), or this fraction of the shortest RR. */
const PRE_MAX_S = 0.3;
const PRE_FRACTION = 0.45;
const COVERAGE_FRACTION = 0.3;
/** QRS bounds: spatial velocity below this fraction of its peak for this long (s). */
const BOUND_FRACTION = 0.04;
const BOUND_QUIET_S = 0.008;
const BASELINE_S: [number, number] = [0.01, 0.002];
/** ST level: mean over this window after the J point (s). */
const ST_WIN_S: [number, number] = [0.02, 0.04];
/** A deflection counts from this size (mV); the initial negative one is the Q wave. */
const DEFLECTION_MV = 0.02;
const TERMINAL_S = 0.04;
/** Atrial activity that is not tied to the QRS: residual after subtracting the median beat (mV rms). */
const RESIDUAL_QUIET_MV = 0.012;
const QRS_MASK_S = 0.01;
const ACF_LAG_S: [number, number] = [0.12, 1.5];
/** The shortest lag whose peak reaches this fraction of the highest peak is the period (multiples are equally high). */
const ACF_NEAR_MAX = 0.7;
/**
 * Fibrillation waves fill the line between the complexes, P waves are short bumps on a flat line: the share of the
 * residual above a quarter of its 95th percentile tells them apart.
 */
const CONTINUOUS_LEVEL = 0.25;
const CONTINUOUS_PERCENTILE = 0.95;
const CONTINUOUS_FRACTION = 0.5;
/** A wave in the median beat between two QRS complexes: mean deviation over the eight leads (mV), gap and length (s). */
const WAVE_MV = 0.02;
const WAVE_GAP_S = 0.016;
const WAVE_MIN_S = 0.02;
/** Spike windows before the QRS onset (s). */
const V_SPIKE_S: [number, number] = [-0.014, 0.006];
const A_SPIKE_S: [number, number] = [-0.35, -0.03];
/** Keep this far beyond the previous ventricular spike when the window is cut short (s). */
const A_SPIKE_MARGIN_S = 0.01;

export interface Measurement {
  /** Largest violation of I + III = II and aVR + aVL + aVF = 0 (mV). */
  einthovenMv: number;
  amplitudeMv: number;
  activity: 'vlak' | 'chaotisch' | 'georganiseerd';
  beats: number;
  /** From the fiducials of the eight leads, and from lead II alone (/min). */
  rate: number | null;
  rateII: number | null;
  rrCv: number | null;
  /** Peak-to-peak size of the QRS in lead II (mV): below a few tenths lead II is no use for counting. */
  qrsIIMv: number | null;
  qrsMs: number | null;
  axisDeg: number | null;
  azimuthDeg: number | null;
  /** How badly the six chest leads fit one vector in the horizontal plane (rms misfit / rms area). */
  chestMisfit: number | null;
  atrial: { kind: 'gekoppeld' | 'los' | 'fibrillatie' | 'geen'; perQrs?: number; prMs?: number; rate?: number; driftMs?: number } | null;
  st: Record<Lead, number> | null;
  pacing: 'geen' | 'A' | 'V' | 'A+V';
  /** Duration of the initial negative deflection per lead (ms), and net area of the last 40 ms of the QRS (mV·ms). */
  qMs: Record<Lead, number> | null;
  terminal: Record<Lead, number> | null;
}

const median = (a: number[]) => {
  const s = [...a].sort((p, q) => p - q);
  const m = s.length >> 1;
  return s.length % 2 ? (s[m] as number) : ((s[m - 1] as number) + (s[m] as number)) / 2;
};
const at = (a: ArrayLike<number>, i: number) => a[i] as number;
/** Linear interpolation at a fractional index; NaN outside the array. */
function interp(a: ArrayLike<number>, i: number): number {
  if (!(i >= 0) || i > a.length - 1) return Number.NaN;
  const k = Math.min(a.length - 2, Math.floor(i));
  const f = i - k;
  return at(a, k) * (1 - f) + at(a, k + 1) * f;
}

/** Pacing spikes: found on the eight leads, removed from all twelve (straight line across the spike). */
export function removeSpikes(ecg: Ecg12): { leads: Record<Lead, Float64Array>; spikes: number[] } {
  const n = ecg.leads.I.length;
  const dev = new Float64Array(n);
  for (const l of INDEPENDENT) {
    const x = ecg.leads[l];
    for (let i = 2; i < n - 2; i++) dev[i] = at(dev, i) + Math.abs(at(x, i) - median([at(x, i - 2), at(x, i - 1), at(x, i), at(x, i + 1), at(x, i + 2)]));
  }
  const runs: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    if (at(dev, i) <= SPIKE_SUM_MV) continue;
    const last = runs[runs.length - 1];
    if (last && i - last[1] <= 2) last[1] = i;
    else runs.push([i, i]);
  }
  const leads = {} as Record<Lead, Float64Array>;
  for (const l of ALL) {
    const x = Float64Array.from(ecg.leads[l]);
    for (const [a, b] of runs) {
      const i0 = Math.max(0, a - 2);
      const i1 = Math.min(n - 1, b + 2);
      for (let i = i0 + 1; i < i1; i++) x[i] = at(x, i0) + ((at(x, i1) - at(x, i0)) * (i - i0)) / (i1 - i0);
    }
    leads[l] = x;
  }
  return { leads, spikes: runs.map(([a]) => a / ecg.fs) };
}

/** Fiducial times (s) of the complexes in the given leads: centroid of the squared slope around each energy peak. */
function fiducials(xs: Float64Array[], fs: number): number[] {
  const n = (xs[0] as Float64Array).length;
  const d2 = new Float64Array(n);
  for (const x of xs) for (let i = 1; i < n - 1; i++) d2[i] = at(d2, i) + (((at(x, i + 1) - at(x, i - 1)) * fs) / 2) ** 2;
  const half = Math.round((ENERGY_WIN_S * fs) / 2);
  const e = new Float64Array(n);
  let acc = 0;
  for (let i = 0; i < n + half; i++) {
    if (i < n) acc += at(d2, i);
    if (i - 2 * half - 1 >= 0) acc -= at(d2, i - 2 * half - 1);
    if (i - half >= 0) e[i - half] = acc;
  }
  let max = 0;
  for (let i = 0; i < n; i++) max = Math.max(max, at(e, i));
  if (max === 0) return [];
  const cand: number[] = [];
  for (let i = 1; i < n - 1; i++) if (at(e, i) > DETECT_FRACTION * max && at(e, i) >= at(e, i - 1) && at(e, i) > at(e, i + 1)) cand.push(i);
  cand.sort((a, b) => at(e, b) - at(e, a));
  const kept: number[] = [];
  for (const c of cand) if (kept.every((k) => Math.abs(k - c) >= REFRACTORY_S * fs)) kept.push(c);
  kept.sort((a, b) => a - b);
  const w = Math.round(FIDUCIAL_HALF_S * fs);
  const edge = Math.round(EDGE_S * fs);
  const out: number[] = [];
  for (const k of kept) {
    if (k < edge || k > n - 1 - edge) continue;
    let s = 0;
    let st = 0;
    for (let i = k - w; i <= k + w; i++) {
      s += at(d2, i);
      st += at(d2, i) * i;
    }
    out.push(st / s / fs);
  }
  return out;
}

function rrStats(t: number[]): { rate: number; cv: number; rr: number[] } | null {
  if (t.length < MIN_BEATS) return null;
  const rr = t.slice(1).map((v, i) => v - (t[i] as number));
  const mean = rr.reduce((a, b) => a + b, 0) / rr.length;
  const sd = Math.sqrt(rr.reduce((a, b) => a + (b - mean) ** 2, 0) / rr.length);
  return { rate: 60 / mean, cv: sd / mean, rr };
}

export function measure(ecg: Ecg12): Measurement {
  const fs = ecg.fs;
  const raw = ecg.leads;
  const n = raw.I.length;
  let einthovenMv = 0;
  for (let i = 0; i < n; i++) einthovenMv = Math.max(einthovenMv, Math.abs(at(raw.I, i) + at(raw.III, i) - at(raw.II, i)), Math.abs(at(raw.aVR, i) + at(raw.aVL, i) + at(raw.aVF, i)),
      // Tegenlezing R17.3a (B7): each augmented lead against its own Goldberger identity (the sum alone misses a swap of two).
      Math.abs(at(raw.aVR, i) + (at(raw.I, i) + at(raw.II, i)) / 2), Math.abs(at(raw.aVL, i) - (at(raw.I, i) - at(raw.II, i) / 2)), Math.abs(at(raw.aVF, i) - (at(raw.II, i) - at(raw.I, i) / 2)));
  const { leads, spikes } = removeSpikes(ecg);
  let amplitudeMv = 0;
  for (const l of ALL) {
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = 0; i < n; i++) {
      lo = Math.min(lo, at(leads[l], i));
      hi = Math.max(hi, at(leads[l], i));
    }
    amplitudeMv = Math.max(amplitudeMv, hi - lo);
  }
  const none: Measurement = { einthovenMv, amplitudeMv, activity: 'vlak', beats: 0, rate: null, rateII: null, rrCv: null, qrsIIMv: null, qrsMs: null, axisDeg: null, azimuthDeg: null, chestMisfit: null, atrial: null, st: null, pacing: 'geen', qMs: null, terminal: null };
  if (amplitudeMv < FLAT_MV) return none;

  const ind = INDEPENDENT.map((l) => leads[l]);
  const fid = fiducials(ind, fs);
  const stats = rrStats(fid);
  const statsII = rrStats(fiducials([leads.II], fs));

  // Organised or not: does every complex look like the median complex?
  let organised = false;
  if (stats) {
    const j0 = Math.round(CORR_WIN_S[0] * fs);
    const j1 = Math.round(CORR_WIN_S[1] * fs);
    const rows = fid.map((t) => {
      const c = Math.round(t * fs);
      const v: number[] = [];
      for (const x of ind) for (let j = j0; j <= j1; j++) v.push(c + j >= 0 && c + j < n ? at(x, c + j) : 0);
      return v;
    });
    const tpl = (rows[0] as number[]).map((_, j) => median(rows.map((r) => r[j] as number)));
    const corr = rows.map((r) => {
      const ma = r.reduce((a, b) => a + b, 0) / r.length;
      const mb = tpl.reduce((a, b) => a + b, 0) / tpl.length;
      let sab = 0;
      let saa = 0;
      let sbb = 0;
      r.forEach((v, j) => {
        sab += (v - ma) * ((tpl[j] as number) - mb);
        saa += (v - ma) ** 2;
        sbb += ((tpl[j] as number) - mb) ** 2;
      });
      return sab / Math.sqrt(saa * sbb || 1);
    });
    organised = median(corr) >= ORGANISED_CORR;
  }
  if (!stats || !organised) return { ...none, activity: 'chaotisch', beats: fid.length };

  // Median beat per lead, aligned on the fiducial at sub-sample precision.
  const rrMin = Math.min(...stats.rr);
  const rrMax = Math.max(...stats.rr);
  const pre = Math.min(PRE_MAX_S, PRE_FRACTION * rrMin);
  const len = Math.floor(rrMax * fs) + 1;
  const cycles = fid.length - 1;
  const need = Math.max(MIN_BEATS, Math.ceil(COVERAGE_FRACTION * cycles));
  const tpl = {} as Record<Lead, Float64Array>;
  for (const l of ALL) {
    const t = new Float64Array(len).fill(Number.NaN);
    for (let j = 0; j < len; j++) {
      const vals: number[] = [];
      for (let k = 0; k < cycles; k++) {
        if (j / fs >= (stats.rr[k] as number)) continue;
        const v = interp(leads[l], ((fid[k] as number) - pre) * fs + j);
        if (!Number.isNaN(v)) vals.push(v);
      }
      if (vals.length >= need) t[j] = median(vals);
    }
    tpl[l] = t;
  }
  const tv = (l: Lead, j: number) => {
    const v = at(tpl[l], j);
    return Number.isNaN(v) ? 0 : v;
  };

  // QRS bounds from the spatial velocity of the median beat.
  const vel = new Float64Array(len);
  for (let j = 1; j < len - 1; j++) for (const l of INDEPENDENT) vel[j] = at(vel, j) + (Math.abs(tv(l, j + 1) - tv(l, j - 1)) * fs) / 2;
  const centre = Math.round(pre * fs);
  let jp = centre;
  for (let j = Math.max(1, centre - Math.round(FIDUCIAL_HALF_S * fs)); j <= Math.min(len - 2, centre + Math.round(FIDUCIAL_HALF_S * fs)); j++) if (at(vel, j) > at(vel, jp)) jp = j;
  const thr = BOUND_FRACTION * at(vel, jp);
  const quiet = Math.max(1, Math.round(BOUND_QUIET_S * fs));
  let onset = jp;
  for (let j = jp; j >= quiet; j--) {
    onset = j;
    let q = true;
    for (let k = 1; k <= quiet; k++) if (at(vel, j - k) >= thr) q = false;
    if (q) break;
  }
  let offset = jp;
  for (let j = jp; j < len - quiet; j++) {
    offset = j;
    let q = true;
    for (let k = 1; k <= quiet; k++) if (at(vel, j + k) >= thr) q = false;
    if (q) break;
  }
  const base = {} as Record<Lead, number>;
  const area = {} as Record<Lead, number>;
  const st = {} as Record<Lead, number>;
  const qMs = {} as Record<Lead, number>;
  const terminal = {} as Record<Lead, number>;
  for (const l of ALL) {
    const b0 = Math.max(0, onset - Math.round(BASELINE_S[0] * fs));
    const b1 = Math.max(b0, onset - Math.round(BASELINE_S[1] * fs));
    let b = 0;
    for (let j = b0; j <= b1; j++) b += tv(l, j);
    b /= b1 - b0 + 1;
    base[l] = b;
    let a = 0;
    for (let j = onset; j <= offset; j++) a += (tv(l, j) - b) / fs;
    area[l] = a;
    let s = 0;
    let ns = 0;
    for (let j = offset + Math.round(ST_WIN_S[0] * fs); j <= Math.min(len - 1, offset + Math.round(ST_WIN_S[1] * fs)); j++) {
      s += tv(l, j) - b;
      ns++;
    }
    st[l] = ns ? s / ns : 0;
    // Initial negative deflection (Q, or QS when the lead never turns positive).
    let q = 0;
    for (let j = onset; j <= offset; j++) {
      const d = tv(l, j) - b;
      if (d > DEFLECTION_MV) break;
      q = j - onset;
    }
    let neg = false;
    for (let j = onset; j <= onset + q; j++) if (tv(l, j) - b < -DEFLECTION_MV) neg = true;
    qMs[l] = neg ? (q / fs) * 1000 : 0;
    let ta = 0;
    for (let j = Math.max(onset, offset - Math.round(TERMINAL_S * fs)); j <= offset; j++) ta += ((tv(l, j) - b) / fs) * 1000;
    terminal[l] = ta;
  }
  let loII = Infinity;
  let hiII = -Infinity;
  for (let j = onset; j <= offset; j++) {
    loII = Math.min(loII, tv('II', j));
    hiII = Math.max(hiII, tv('II', j));
  }
  const axisDeg = (Math.atan2((area.aVF * 2) / Math.sqrt(3), area.I) * 180) / Math.PI;
  // Horizontal direction: least squares of the six chest lead areas on their standard directions.
  let cc = 0;
  let cs = 0;
  let ss = 0;
  let ac = 0;
  let as = 0;
  NOMINAL_AZIMUTH_DEG.forEach((deg, k) => {
    const c = Math.cos((deg * Math.PI) / 180);
    const s = Math.sin((deg * Math.PI) / 180);
    const a = area[`V${k + 1}` as Lead];
    cc += c * c;
    cs += c * s;
    ss += s * s;
    ac += a * c;
    as += a * s;
  });
  const det = cc * ss - cs * cs;
  const fitX = (ss * ac - cs * as) / det;
  const fitZ = (cc * as - cs * ac) / det;
  const azimuthDeg = (Math.atan2(fitZ, fitX) * 180) / Math.PI;
  let misfit = 0;
  let size = 0;
  NOMINAL_AZIMUTH_DEG.forEach((deg, k) => {
    const a = area[`V${k + 1}` as Lead];
    misfit += (a - fitX * Math.cos((deg * Math.PI) / 180) - fitZ * Math.sin((deg * Math.PI) / 180)) ** 2;
    size += a * a;
  });
  const chestMisfit = size > 0 ? Math.sqrt(misfit / size) : 0;

  // Atrial activity. First what is not tied to the QRS: the residual after subtracting the median beat.
  const residual = (l: Lead) => {
    const r = new Float64Array(n).fill(Number.NaN);
    for (let k = 0; k < cycles; k++) {
      const start = ((fid[k] as number) - pre) * fs;
      const end = ((fid[k + 1] as number) - pre) * fs;
      for (let i = Math.max(0, Math.ceil(start)); i < Math.min(n, end); i++) {
        const j = i - start;
        if (j >= onset - QRS_MASK_S * fs && j <= offset + QRS_MASK_S * fs) continue;
        const t = interp(tpl[l], j);
        if (!Number.isNaN(t)) r[i] = at(leads[l], i) - t;
      }
    }
    return r;
  };
  const rms = (r: Float64Array) => {
    let s = 0;
    let c = 0;
    for (let i = 0; i < n; i++) if (!Number.isNaN(at(r, i))) {
      s += at(r, i) ** 2;
      c++;
    }
    return c ? Math.sqrt(s / c) : 0;
  };
  const resII = residual('II');
  const resV1 = residual('V1');
  const res = rms(resII) >= rms(resV1) ? resII : resV1;
  let atrial: Measurement['atrial'];
  const valid: number[] = [];
  for (let i = 0; i < n; i++) if (!Number.isNaN(at(res, i))) valid.push(Math.abs(at(res, i)));
  valid.sort((p, q) => p - q);
  const level = CONTINUOUS_LEVEL * (valid[Math.floor(CONTINUOUS_PERCENTILE * (valid.length - 1))] ?? 0);
  const filled = valid.length ? valid.filter((v) => v > level).length / valid.length : 0;
  if (rms(res) >= RESIDUAL_QUIET_MV && filled > CONTINUOUS_FRACTION) {
    // Continuous activity: its rate from the zero crossings of the residual.
    let crossings = 0;
    let pairs = 0;
    for (let i = 1; i < n; i++) {
      const a = at(res, i - 1);
      const b = at(res, i);
      if (Number.isNaN(a) || Number.isNaN(b)) continue;
      pairs++;
      if (a < 0 !== b < 0) crossings++;
    }
    atrial = { kind: 'fibrillatie', rate: pairs ? (crossings / 2 / (pairs / fs)) * 60 : 0 };
  } else if (rms(res) >= RESIDUAL_QUIET_MV) {
    const acf = (lag: number) => {
      let s = 0;
      let c = 0;
      for (let i = 0; i + lag < n; i++) {
        const a = at(res, i);
        const b = at(res, i + lag);
        if (Number.isNaN(a) || Number.isNaN(b)) continue;
        s += a * b;
        c++;
      }
      return c ? s / c : 0;
    };
    const l0 = Math.round(ACF_LAG_S[0] * fs);
    const l1 = Math.round(ACF_LAG_S[1] * fs);
    const r = new Float64Array(l1 + 2);
    for (let lag = l0 - 1; lag <= l1 + 1; lag++) r[lag] = acf(lag);
    let best = l0;
    for (let lag = l0; lag <= l1; lag++) if (at(r, lag) > at(r, best)) best = lag;
    let pick = best;
    for (let lag = l0; lag <= l1; lag++) if (at(r, lag) >= ACF_NEAR_MAX * at(r, best) && at(r, lag) >= at(r, lag - 1) && at(r, lag) >= at(r, lag + 1)) {
      pick = lag;
      break;
    }
    const a = at(r, pick - 1);
    const b = at(r, pick);
    const c = at(r, pick + 1);
    const frac = a - 2 * b + c !== 0 ? (0.5 * (a - c)) / (a - 2 * b + c) : 0;
    const pp = (pick + frac) / fs;
    const rr = 60 / stats.rate;
    const m = Math.max(1, Math.round(rr / pp));
    // How far the P wave moves against the QRS over the strip.
    atrial = { kind: 'los', rate: 60 / pp, driftMs: Math.min(pp, cycles * Math.abs(rr - m * pp)) * 1000 };
  } else {
    // Only activity tied to the QRS: count the waves between the end of one QRS and the start of the next.
    const seq: number[] = [];
    for (let j = offset + 1; j < len; j++) seq.push(j);
    for (let j = 0; j < onset; j++) seq.push(j);
    const dev = seq.map((j) => INDEPENDENT.reduce((s, l) => s + (Number.isNaN(at(tpl[l], j)) ? 0 : Math.abs(at(tpl[l], j) - base[l])), 0) / INDEPENDENT.length);
    const regions: [number, number][] = [];
    dev.forEach((d, i) => {
      if (d <= WAVE_MV) return;
      const last = regions[regions.length - 1];
      if (last && i - last[1] <= WAVE_GAP_S * fs) last[1] = i;
      else regions.push([i, i]);
    });
    const waves = regions.filter(([a, b]) => b - a >= WAVE_MIN_S * fs);
    const lastWave = waves[waves.length - 1];
    if (waves.length >= 2 && lastWave) atrial = { kind: 'gekoppeld', perQrs: waves.length - 1, prMs: ((seq.length - lastWave[0]) / fs) * 1000 };
    else atrial = { kind: 'geen' };
  }

  // Pacing spikes relative to the QRS onset of every beat.
  let nA = 0;
  let nV = 0;
  for (let k = 0; k < fid.length; k++) {
    const on = (fid[k] as number) - pre + onset / fs;
    if (spikes.some((s) => s - on >= V_SPIKE_S[0] && s - on <= V_SPIKE_S[1])) nV++;
    // Review R17.3a (B6): the window of an atrial spike stops short of the ventricular spike of the previous beat, or a
    // fast VVI rhythm (RR below the window) counts that spike as an atrial one.
    const aFrom = Math.max(A_SPIKE_S[0], -(60 / stats.rate) + V_SPIKE_S[1] + A_SPIKE_MARGIN_S);
    if (spikes.some((s) => s - on >= aFrom && s - on <= A_SPIKE_S[1])) nA++;
  }
  const a = nA > fid.length / 2;
  const v = nV > fid.length / 2;
  const pacing = a && v ? 'A+V' : a ? 'A' : v ? 'V' : 'geen';

  return {
    einthovenMv, amplitudeMv, activity: 'georganiseerd', beats: fid.length, rate: stats.rate, rateII: statsII ? statsII.rate : null, rrCv: stats.cv, qrsIIMv: hiII - loII,
    qrsMs: ((offset - onset) / fs) * 1000, axisDeg, azimuthDeg, chestMisfit, atrial, st, pacing, qMs, terminal,
  };
}
