// Round 17.3a (tests): what the state of the model says the 12-lead ECG must show, and the mutation table of the proof.
// Adapted from the prototype (scripts/dev/r17_3_ecg/proef.ts and casussen.ts); the thresholds are test conventions of the
// measuring function, not clinical norms. The rules here are a second, independent statement of the drawing rules.
import { SCENARIOS } from '@dsim/content';
import { defaultRegister, resolveParameters, type Population } from '@dsim/parameters';
import { ScenarioRunner, type RunnerAction } from '@dsim/scenario';
import { angleDiffDeg, ECG_LEADS, ecg12, ecg12Seed, ecgLeadVectors, readEcgParams, type Ecg12, type EcgLead, type EcgParams, type EcgState } from '@dsim/physio-engine';
import type { Measurement } from './ecg-meten';

// --- tolerances of the check (test conventions, not model values) --------------------------------------------------
const EINTHOVEN_TOL_MV = 1e-9;
const RATE_TOL_REL = 0.02;
/** AF: the mean of n uniformly spread intervals; three standard errors. */
const AF_SIGMAS = 3;
const RR_CV_REGULAR_MAX = 0.02;
const RR_CV_AF_MIN = 0.1;
const QRS_TOL_MS = 12;
const AXIS_TOL_DEG = 8;
const AZIMUTH_TOL_DEG = 10;
/** The six chest leads are projections of one vector: their misfit to one horizontal direction stays below this. */
const CHEST_MISFIT_MAX = 0.1;
const PR_TOL_MS = 20;
const ATRIAL_RATE_TOL_REL = 0.03;
const ST_TOL_MV = 0.03;
/** An initial negative deflection of at least this long counts as a Q wave of an old infarct (ms). */
const Q_PATHOLOGICAL_MS = 30;
/** Loose P waves that move less than this against the QRS over the strip are hard to tell from a fixed relation (ms). */
const DRIFT_VISIBLE_MS = 80;
const MIN_HR = 20;
/** Below this QRS size lead II is (nearly) iso-electric: the rate is then read from the eight leads only (mV). */
const II_MIN_MV = 0.25;
/** A P wave needs this much flat line after the T wave to be seen apart from it (s). */
const TP_MIN_S = 0.005;
/** Review R17.3a (B6): the room between the end of a T wave and the next complex below which width, spikes and ST are not read (s). */
const MEASURE_MIN_GAP_S = 0.015;

/** `unreliable`: the check was not made because the measurement is not reliable at this rate (review R17.3a, B6); `ok` then stays true. */
export interface Row { check: string; measured: string; expected: string; ok: boolean; note?: string; unreliable?: true }

const f0 = (v: number | null | undefined) => (v === null || v === undefined ? '–' : v.toFixed(0));
const f2 = (v: number) => (v >= 0 ? '+' : '') + v.toFixed(2);

/** What the state of the model says the ECG must show (second, independent statement of the rules). */
export function check(input: EcgState, p: EcgParams, m: Measurement): Row[] {
  const rows: Row[] = [];
  const add = (check: string, measured: string, expected: string, ok: boolean, note?: string) => rows.push({ check, measured, expected, ok, ...(note ? { note } : {}) });
  // Rows that rely on the QRS edges, the spikes or the ST level; skipped (and marked) when complex and T wave overlap.
  const READ = new Set(['pacemaker', 'QRS-breedte', 'ST', 'frontale as', 'horizontale richting', 'boezems']);
  const finish = (): Row[] => (unreadableRef.v ? rows.map((x) => (READ.has(x.check) && !x.ok ? { ...x, ok: true, unreliable: true as const, note: 'niet betrouwbaar meetbaar bij deze ruimte tussen de complexen' } : x)) : rows);
  const unreadableRef = { v: false };
  add('Einthoven', `${m.einthovenMv.toExponential(1)} mV`, 'I + III = II en aVR = −(I + II)/2, aVL = I − II/2, aVF = II − I/2 op elk monster', m.einthovenMv <= EINTHOVEN_TOL_MV);
  const r = input.rhythm;
  if (r === 'vf' || r === 'asystole') {
    const want = r === 'vf' ? 'chaotisch' : 'vlak';
    add('activiteit', m.activity, want, m.activity === want);
    return rows;
  }
  add('activiteit', m.activity, 'georganiseerd', m.activity === 'georganiseerd');
  if (m.activity !== 'georganiseerd' || m.rate === null || m.rrCv === null || m.qrsMs === null || m.axisDeg === null || m.azimuthDeg === null || m.chestMisfit === null || !m.atrial || !m.st || !m.qMs || !m.terminal) return rows;

  const pace = input.paced ? input.pacing : 'uit';
  const atrialPace = pace === 'AAI' || pace === 'DDD';
  const wide = r === 'avb3' || pace === 'VVI' || (pace === 'DDD' && r !== 'sinus' && r !== 'jet');
  const spikeV = r !== 'vt' && (pace === 'VVI' || (pace === 'DDD' && wide));
  const atriaPaced = r !== 'vt' && atrialPace && input.pacedAtria;
  const origin = r === 'vt' ? 'vt' : wide ? (spikeV ? 'paced' : 'escape') : 'supra';
  // Review R17.3a (B6): when a complex and its T wave leave less than MEASURE_MIN_GAP_S before the next complex, the
  // measuring function cannot find the QRS edges, the spikes or the ST level. Say so, and do not compare those rows.
  const qrsOfOrigin = (origin === 'supra' ? (p.rbbb ? p.rbbbDurMs : p.qrsDurMs) : p.ventDurMs) / 1000;
  const rrGap = r === 'af' ? Infinity : 60 / Math.max(MIN_HR, input.hr) - (qrsOfOrigin + Math.max(0.01, p.qtDrawCoeff * Math.sqrt(60 / Math.max(MIN_HR, input.hr)) - p.qrsDurMs / 1000));
  const unreadable = rrGap < MEASURE_MIN_GAP_S;
  unreadableRef.v = unreadable;
  if (unreadable) add('meetbaarheid', `${(rrGap * 1000).toFixed(0)} ms tussen T-top en volgend complex`, `≥ ${MEASURE_MIN_GAP_S * 1000} ms voor breedte, spikes en ST`, true, 'complex en T-top lopen in elkaar over: de meetproef kan hier geen breedte, spikes of ST aflezen en toetst die niet');

  // Rate and regularity.
  const hr = Math.max(MIN_HR, input.hr);
  const afSpread = (p.afRrHigh - p.afRrLow) / Math.sqrt(12);
  const tol = r === 'af' ? (AF_SIGMAS * afSpread) / Math.sqrt(Math.max(1, m.beats - 1)) : RATE_TOL_REL;
  const iiUsable = (m.qrsIIMv ?? 0) >= II_MIN_MV;
  const rateOk = Math.abs(m.rate - hr) <= tol * hr && (!iiUsable || (m.rateII !== null && Math.abs(m.rateII - m.rate) <= RATE_TOL_REL * m.rate));
  add('frequentie', `${m.rate.toFixed(1)}/min (II: ${m.rateII === null ? '–' : m.rateII.toFixed(1)})`, `${hr.toFixed(1)} ± ${(tol * 100).toFixed(0)} %`, rateOk, iiUsable ? undefined : `QRS in II maar ${(m.qrsIIMv ?? 0).toFixed(2)} mV: frequentie alleen uit de acht afleidingen`);
  if (r === 'af') add('regelmaat', `RR-variatie ${(m.rrCv * 100).toFixed(1)} %`, `onregelmatig (≥ ${RR_CV_AF_MIN * 100} %)`, m.rrCv >= RR_CV_AF_MIN);
  else add('regelmaat', `RR-variatie ${(m.rrCv * 100).toFixed(1)} %`, `regelmatig (≤ ${RR_CV_REGULAR_MAX * 100} %)`, m.rrCv <= RR_CV_REGULAR_MAX);

  // Atrial activity.
  const a = m.atrial;
  const shown = a.kind === 'gekoppeld' ? `gekoppeld, ${a.perQrs} per QRS, PR ${f0(a.prMs)} ms` : a.kind === 'los' ? `los, ${f0(a.rate)}/min, verloop ${f0(a.driftMs)} ms` : a.kind === 'fibrillatie' ? `fibrillatiegolven (${f0(a.rate)}/min)` : 'geen P-toppen';
  if (r === 'af') add('boezems', shown, 'fibrillatiegolven, geen P-toppen', a.kind === 'fibrillatie');
  else if (atriaPaced) add('boezems', `${shown}; spikes ${m.pacing}`, 'boezemspike voor elk complex', m.pacing === 'A' || m.pacing === 'A+V');
  else if ((r === 'avb3' || r === 'jet') && !(input.paced && atrialPace)) {
    const ok = a.kind === 'los' && a.rate !== undefined && Math.abs(a.rate - input.atrialRate) <= ATRIAL_RATE_TOL_REL * input.atrialRate;
    const faint = ok && (a.driftMs ?? 0) < DRIFT_VISIBLE_MS;
    add('boezems', shown, `los, ${input.atrialRate.toFixed(0)}/min`, ok, faint ? `P-toppen verschuiven maar ${f0(a.driftMs)} ms tegen het QRS in 10 s: op het oog een vaste verhouding` : undefined);
  } else if (r === 'vt' || (wide && !(pace === 'DDD'))) add('boezems', shown, 'geen P-toppen (niet gemodelleerd bij dit ritme)', a.kind === 'geen');
  else {
    // A P wave tied to the QRS: after the PR interval, or after the AV delay when the pacemaker follows the atria.
    const lead = pace === 'DDD' && wide ? p.paceAvMs : p.prMs;
    const qrs = wide ? p.ventDurMs : p.rbbb ? p.rbbbDurMs : p.qrsDurMs;
    const tEnd = qrs / 1000 + Math.max(0, p.qtDrawCoeff * Math.sqrt(60 / hr) - p.qrsDurMs / 1000);
    const gap = 60 / hr - lead / 1000 - tEnd;
    if (gap < TP_MIN_S) add('boezems', shown, 'P-top valt in de T-top: niet apart te meten', a.kind === 'geen' || a.kind === 'gekoppeld', `bij ${hr.toFixed(0)}/min valt de P-top in de T-top; de koppeling is op het ECG niet te controleren`);
    else add('boezems', shown, `gekoppeld, 1 per QRS, ${lead} ms voor het QRS`, a.kind === 'gekoppeld' && a.perQrs === 1 && Math.abs((a.prMs ?? 0) - lead) <= PR_TOL_MS);
  }

  // Pacing spikes.
  const wantPace = atriaPaced && spikeV ? 'A+V' : atriaPaced ? 'A' : spikeV ? 'V' : 'geen';
  add('pacemaker', m.pacing, wantPace, m.pacing === wantPace);

  // QRS width, frontal axis, horizontal direction.
  const wantQrs = origin === 'supra' ? (p.rbbb ? p.rbbbDurMs : p.qrsDurMs) : p.ventDurMs;
  add('QRS-breedte', `${f0(m.qrsMs)} ms`, `${wantQrs} ± ${QRS_TOL_MS} ms`, Math.abs(m.qrsMs - wantQrs) <= QRS_TOL_MS);
  const [axis, anterior] = origin === 'supra' ? [p.qrsAxisDeg, p.qrsAnteriorDeg] : origin === 'escape' ? [p.escapeAxisDeg, p.escapeAnteriorDeg] : origin === 'paced' ? [p.pacedAxisDeg, p.pacedAnteriorDeg] : [p.vtAxisDeg, p.vtAnteriorDeg];
  add('frontale as', `${f0(m.axisDeg)}°`, `${axis} ± ${AXIS_TOL_DEG}°`, angleDiffDeg(m.axisDeg, axis) <= AXIS_TOL_DEG);
  const rad = Math.PI / 180;
  const wantAz = Math.atan2(Math.sin(anterior * rad), Math.cos(anterior * rad) * Math.cos(axis * rad)) / rad;
  add('horizontale richting', `${f0(m.azimuthDeg)}°`, `${f0(wantAz)} ± ${AZIMUTH_TOL_DEG}°`, angleDiffDeg(m.azimuthDeg, wantAz) <= AZIMUTH_TOL_DEG);

  add('borstwand samenhangend', `afwijking ${(((m.chestMisfit ?? 1)) * 100).toFixed(1)} %`, `V1–V6 passen op één vector (≤ ${CHEST_MISFIT_MAX * 100} %)`, (m.chestMisfit ?? 1) <= CHEST_MISFIT_MAX);

  {
    // ST level against the PR segment, per lead (review R17.3a, B6: on every complex, wide ones included).
    const lv = ecgLeadVectors(p);
    const c = Math.cos(p.stAnteriorDeg * rad);
    const stDir = [c * Math.cos(p.stAxisDeg * rad), c * Math.sin(p.stAxisDeg * rad), Math.sin(p.stAnteriorDeg * rad)];
    // Fibrillation waves do not average out completely over the beats of one strip: the ST level is less certain.
    const stTol = ST_TOL_MV + (r === 'af' ? (AF_SIGMAS * p.afFAmpMv * p.precordialGain) / Math.sqrt(Math.max(1, m.beats - 1)) : 0);
    let worst: EcgLead = 'I';
    let worstErr = 0;
    for (const l of ECG_LEADS) {
      const want = input.ischemia ? p.stIschemiaMv * (lv[l][0] * (stDir[0] as number) + lv[l][1] * (stDir[1] as number) + lv[l][2] * (stDir[2] as number)) : 0;
      const err = Math.abs(m.st[l] - want);
      if (err > worstErr) {
        worstErr = err;
        worst = l;
      }
    }
    const wantII = input.ischemia ? -p.stIschemiaMv * Math.cos((p.stAxisDeg - 60 + 180) * rad) : 0;
    add('ST', `II ${f2(m.st.II)}, aVR ${f2(m.st.aVR)}, V5 ${f2(m.st.V5)} mV (grootste afwijking ${worstErr.toFixed(3)} in ${worst})`, input.ischemia ? `daling in II (${f2(-Math.abs(wantII))}), stijging in aVR; elke afleiding ± ${stTol.toFixed(2)}` : `geen verschuiving (± ${stTol.toFixed(2)} mV)`, worstErr <= stTol);
  }
  if (origin === 'supra') {
    // Signatures of the case: bundle branch block and old infarct.
    const late = m.terminal.V1 > 0 && m.terminal.I < 0;
    add('rechterbundeltakblok', late ? 'late R in V1 en late S in I' : 'geen late R in V1 met late S in I', p.rbbb ? 'late R in V1 en late S in I' : 'niet aanwezig', p.rbbb ? late : !(late && m.qrsMs > wantQrs + QRS_TOL_MS));
    const q = (ls: EcgLead[]) => ls.filter((l) => (m.qMs as Record<EcgLead, number>)[l] >= Q_PATHOLOGICAL_MS);
    const ant = q(['V1', 'V2', 'V3', 'V4']);
    const inf = q(['II', 'III', 'aVF']);
    add('Q-golven', `voorwand: ${ant.join(' ') || 'geen'}; onderwand: ${inf.join(' ') || 'geen'}`, `voorwand ${p.infarctAnterior ? '≥ 2 van V1–V4' : 'geen'}; onderwand ${p.infarctInferior ? '≥ 2 van II, III, aVF' : 'geen'}`, (p.infarctAnterior ? ant.length >= 2 : ant.length === 0) && (p.infarctInferior ? inf.length >= 2 : inf.length === 0));
  }
  return finish();
}


// --- the moments: every case at t = 0 and at the first rhythm change (variant 0, no treatment), K6 paced ---------------
const MAX_S = 1800;
/** Seconds of pacing before the paced moment is sampled (lets the engine settle on the paced rate). */
const PACED_SETTLE_S = 30;

export interface Case { id: string; label: string; t: number | null; input: EcgState; params: EcgParams; seed: number }

/** What measurement.ts stores in an ECG result (case 'ecg'), read from the runner at this moment. */
export function ecgState(r: ScenarioRunner): EcgState {
  const s = r.snap;
  const p = r.patient;
  return {
    rhythm: s.rhythm, hr: s.hr, paced: s.paced, pacing: p.support.pacing.mode, cpr: s.cpr,
    ischemia: p.ischemia > p.p.adv.isch.onset && s.rhythm !== 'vf' && s.rhythm !== 'asystole',
    pacedAtria: s.pacedAtria, atrialRate: s.atrialRate, ...(s.pacingBlock ? { pacingBlock: s.pacingBlock } : {}),
  };
}

export const momentOf = (r: ScenarioRunner, label: string): Case => ({
  id: r.scenario.id, label, t: r.t, input: ecgState(r), params: readEcgParams(r.params.values), seed: ecg12Seed(r.runlog.seed, `${r.scenario.id}:${label}`),
});

let cache: Case[] | null = null;
export function caseMoments(): Case[] {
  if (cache) return cache;
  const out: Case[] = [];
  for (const sc of SCENARIOS) {
    const r = new ScenarioRunner(sc, { variant: 0 });
    out.push(momentOf(r, 'start'));
    const k0 = r.patient.rhythm.kind;
    while (r.patient.rhythm.kind === k0 && r.t < MAX_S && r.status === 'running') r.step();
    if (r.patient.rhythm.kind !== k0) out.push(momentOf(r, 'omslag'));
  }
  const k6 = SCENARIOS.find((s) => s.id === 'K6');
  if (!k6) throw new Error('K6 ontbreekt');
  for (const [label, act] of [
    ['DDD', { type: 'pacing_set', mode: 'DDD', rate: 150 }],
    ['VVI', { type: 'pacing_set', mode: 'VVI', rate: 120 }],
  ] as const) {
    const r = new ScenarioRunner(k6, { variant: 0 });
    while (r.patient.rhythm.kind === 'sinus' && r.t < MAX_S && r.status === 'running') r.step();
    r.act(act as unknown as RunnerAction);
    r.runFor(PACED_SETTLE_S);
    out.push(momentOf(r, label));
  }
  return (cache = out);
}

export const caseMoment = (id: string, label: string): Case => {
  const c = caseMoments().find((x) => x.id === id && x.label === label);
  if (!c) throw new Error(`moment ${id} ${label} ontbreekt`);
  return c;
};

/** The register values of a population without a case (for synthetic states). */
export const resolveEcgParams = (population: Population): EcgParams => readEcgParams(resolveParameters(defaultRegister(), { population, ageYears: population === 'zuigeling' ? 0.5 : 60, weightKg: population === 'zuigeling' ? 6 : 75 }).values);

const draw = (input: EcgState, p: EcgParams, seed: number): Ecg12 => ecg12(input, p, seed);

// --- mutation proofs: one wrong input, the check has to turn red ---------------------------------------------------
export interface Mutation { name: string; on: [string, string]; make: (c: Case) => Ecg12; red: string[] }

function swapArms(e: Ecg12): Ecg12 {
  const l = e.leads;
  const neg = (a: Float64Array) => a.map((v) => -v);
  return { fs: e.fs, leads: { ...l, I: neg(l.I), II: l.III, III: l.II, aVR: l.aVL, aVL: l.aVR } };
}

/** Tegenlezing R17.3a (B7): aVR and aVL swapped, nothing else; the sum of the three augmented leads stays zero. */
function swapAugmented(e: Ecg12): Ecg12 {
  return { fs: e.fs, leads: { ...e.leads, aVR: e.leads.aVL, aVL: e.leads.aVR } };
}

export const MUTATIONS: Mutation[] = [
  { name: 'aVR en aVL verwisseld', on: ['V1', 'start'], red: ['Einthoven'], make: (c) => swapAugmented(draw(c.input, c.params, c.seed)) },
  { name: 'as 40° verdraaid', on: ['V1', 'start'], red: ['frontale as'], make: (c) => draw(c.input, { ...c.params, qrsAxisDeg: c.params.qrsAxisDeg + 40 }, c.seed) },
  { name: 'armelektroden verwisseld', on: ['V1', 'start'], red: ['frontale as'], make: (c) => swapArms(draw(c.input, c.params, c.seed)) },
  { name: 'V1 aan de verkeerde kant (azimut gespiegeld)', on: ['V1', 'start'], red: ['borstwand samenhangend'], make: (c) => draw(c.input, { ...c.params, leadAzimuthDeg: c.params.leadAzimuthDeg.map((a, k) => (k === 0 ? 180 - a : a)) }, c.seed) },
  { name: 'aVF met het verkeerde teken', on: ['V1', 'start'], red: ['Einthoven', 'frontale as'], make: (c) => { const e = draw(c.input, c.params, c.seed); return { fs: e.fs, leads: { ...e.leads, aVF: e.leads.aVF.map((v) => -v) } }; } },
  { name: 'frequentie 10 % te hoog', on: ['K1', 'start'], red: ['frequentie'], make: (c) => draw({ ...c.input, hr: c.input.hr * 1.1 }, c.params, c.seed) },
  { name: 'AF getekend als sinusritme', on: ['V5', 'omslag'], red: ['regelmaat', 'boezems'], make: (c) => draw({ ...c.input, rhythm: 'sinus' }, c.params, c.seed) },
  { name: 'AF met regelmatige RR', on: ['V5', 'omslag'], red: ['regelmaat'], make: (c) => draw(c.input, { ...c.params, afRrLow: 1, afRrHigh: 1 }, c.seed) },
  { name: 'sinusritme zonder P-top', on: ['K7', 'start'], red: ['boezems'], make: (c) => draw(c.input, { ...c.params, pAmpMv: 0 }, c.seed) },
  { name: 'JET met gekoppelde P-top (als sinus getekend)', on: ['K7', 'omslag'], red: ['boezems'], make: (c) => draw({ ...c.input, rhythm: 'sinus' }, c.params, c.seed) },
  { name: 'AV-blok: boezems op de verkeerde frequentie', on: ['K6', 'omslag'], red: ['boezems'], make: (c) => draw({ ...c.input, atrialRate: c.input.atrialRate * 0.8 }, c.params, c.seed) },
  { name: 'AV-blok: P-toppen vast aan het QRS (2 per slag)', on: ['K6', 'omslag'], red: ['boezems'], make: (c) => draw({ ...c.input, atrialRate: c.input.hr * 2 }, c.params, c.seed) },
  { name: 'escaperitme smal getekend', on: ['K6', 'omslag'], red: ['QRS-breedte'], make: (c) => draw(c.input, { ...c.params, ventDurMs: c.params.qrsDurMs }, c.seed) },
  { name: 'ischemie niet getekend', on: ['K1', 'omslag'], red: ['ST'], make: (c) => draw({ ...c.input, ischemia: false }, c.params, c.seed) },
  { name: 'ST-vector omgekeerd (stijging in II)', on: ['V1', 'omslag'], red: ['ST'], make: (c) => draw(c.input, { ...c.params, stAxisDeg: c.params.stAxisDeg + 180 }, c.seed) },
  { name: 'Fallot zonder rechterbundeltakblok', on: ['K7', 'start'], red: ['QRS-breedte', 'rechterbundeltakblok'], make: (c) => draw(c.input, { ...c.params, rbbb: false }, c.seed) },
  { name: 'oud infarct niet getekend', on: ['V8', 'start'], red: ['Q-golven'], make: (c) => draw(c.input, { ...c.params, infarctAnterior: false }, c.seed) },
  { name: 'oud infarct op de verkeerde plek (onderwand)', on: ['V8', 'start'], red: ['Q-golven'], make: (c) => draw(c.input, { ...c.params, infarctAnterior: false, infarctInferior: true }, c.seed) },
  { name: 'VF getekend als VT', on: ['V8', 'omslag'], red: ['activiteit'], make: (c) => draw({ ...c.input, rhythm: 'vt', hr: 180 }, c.params, c.seed) },
  { name: 'VT getekend als VF', on: ['V4', 'omslag'], red: ['activiteit'], make: (c) => draw({ ...c.input, rhythm: 'vf' }, c.params, c.seed) },
  { name: 'DDD zonder kamerspike', on: ['K6', 'DDD'], red: ['pacemaker'], make: (c) => draw({ ...c.input, pacing: 'AAI' }, c.params, c.seed) },
  { name: 'VVI zonder losse P-toppen', on: ['K6', 'VVI'], red: ['boezems'], make: (c) => draw({ ...c.input, rhythm: 'sinus' }, c.params, c.seed) },
];

