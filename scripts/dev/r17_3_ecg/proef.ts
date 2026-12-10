// Round 17.3a (measurement, no product code): draw the twelve leads for every case and check them.
// Usage (from the project folder):
//   npx vite-node scripts/dev/r17_3_ecg/proef.ts              the cases at t = 0 and at the first rhythm change, K6 paced,
//                                                           four synthetic states; SVG per moment in .werk/r17_3_ecg/
//   npx vite-node scripts/dev/r17_3_ecg/proef.ts mutatie      one wrong input per proof; every proof has to turn red
//   npx vite-node scripts/dev/r17_3_ecg/proef.ts determinisme same input twice, other seed, engine untouched
// Exit code 1 when a case fails, when a mutation stays green, or when the drawing is not reproducible.
import { mkdirSync, writeFileSync } from 'node:fs';
import { moments, type Moment } from './casussen';
import { measure, type Measurement } from './meten';
import { ecg12, ecgSeed, leadVectors, LEADS, type Ecg12, type EcgInput, type Lead } from './model';
import { CASE_OVERRIDES, ecgParams, type EcgParams } from './register';
import { ecgSvg } from './svg';

const OUT = '.werk/r17_3_ecg';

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

interface Row { check: string; measured: string; expected: string; ok: boolean; note?: string }

const f0 = (v: number | null | undefined) => (v === null || v === undefined ? '–' : v.toFixed(0));
const f2 = (v: number) => (v >= 0 ? '+' : '') + v.toFixed(2);
const angleDiff = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

/** What the state of the model says the ECG must show (second, independent statement of the rules). */
export function check(input: EcgInput, p: EcgParams, m: Measurement): Row[] {
  const rows: Row[] = [];
  const add = (check: string, measured: string, expected: string, ok: boolean, note?: string) => rows.push({ check, measured, expected, ok, ...(note ? { note } : {}) });
  add('Einthoven', `${m.einthovenMv.toExponential(1)} mV`, 'I + III = II en aVR + aVL + aVF = 0', m.einthovenMv <= EINTHOVEN_TOL_MV);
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
  add('frontale as', `${f0(m.axisDeg)}°`, `${axis} ± ${AXIS_TOL_DEG}°`, angleDiff(m.axisDeg, axis) <= AXIS_TOL_DEG);
  const rad = Math.PI / 180;
  const wantAz = Math.atan2(Math.sin(anterior * rad), Math.cos(anterior * rad) * Math.cos(axis * rad)) / rad;
  add('horizontale richting', `${f0(m.azimuthDeg)}°`, `${f0(wantAz)} ± ${AZIMUTH_TOL_DEG}°`, angleDiff(m.azimuthDeg, wantAz) <= AZIMUTH_TOL_DEG);

  add('borstwand samenhangend', `afwijking ${(((m.chestMisfit ?? 1)) * 100).toFixed(1)} %`, `V1–V6 passen op één vector (≤ ${CHEST_MISFIT_MAX * 100} %)`, (m.chestMisfit ?? 1) <= CHEST_MISFIT_MAX);

  if (origin === 'supra') {
    // ST level against the PR segment, per lead.
    const lv = leadVectors(p);
    const c = Math.cos(p.stAnteriorDeg * rad);
    const stDir = [c * Math.cos(p.stAxisDeg * rad), c * Math.sin(p.stAxisDeg * rad), Math.sin(p.stAnteriorDeg * rad)];
    // Fibrillation waves do not average out completely over the beats of one strip: the ST level is less certain.
    const stTol = ST_TOL_MV + (r === 'af' ? (AF_SIGMAS * p.afFAmpMv * p.precordialGain) / Math.sqrt(Math.max(1, m.beats - 1)) : 0);
    let worst: Lead = 'I';
    let worstErr = 0;
    for (const l of LEADS) {
      const want = input.ischemia ? p.stIschemiaMv * (lv[l][0] * (stDir[0] as number) + lv[l][1] * (stDir[1] as number) + lv[l][2] * (stDir[2] as number)) : 0;
      const err = Math.abs(m.st[l] - want);
      if (err > worstErr) {
        worstErr = err;
        worst = l;
      }
    }
    const wantII = input.ischemia ? -p.stIschemiaMv * Math.cos((p.stAxisDeg - 60 + 180) * rad) : 0;
    add('ST', `II ${f2(m.st.II)}, aVR ${f2(m.st.aVR)}, V5 ${f2(m.st.V5)} mV (grootste afwijking ${worstErr.toFixed(3)} in ${worst})`, input.ischemia ? `daling in II (${f2(-Math.abs(wantII))}), stijging in aVR; elke afleiding ± ${stTol.toFixed(2)}` : `geen verschuiving (± ${stTol.toFixed(2)} mV)`, worstErr <= stTol);
    // Signatures of the case: bundle branch block and old infarct.
    const late = m.terminal.V1 > 0 && m.terminal.I < 0;
    add('rechterbundeltakblok', late ? 'late R in V1 en late S in I' : 'geen late R in V1 met late S in I', p.rbbb ? 'late R in V1 en late S in I' : 'niet aanwezig', p.rbbb ? late : !(late && m.qrsMs > wantQrs + QRS_TOL_MS));
    const q = (ls: Lead[]) => ls.filter((l) => (m.qMs as Record<Lead, number>)[l] >= Q_PATHOLOGICAL_MS);
    const ant = q(['V1', 'V2', 'V3', 'V4']);
    const inf = q(['II', 'III', 'aVF']);
    add('Q-golven', `voorwand: ${ant.join(' ') || 'geen'}; onderwand: ${inf.join(' ') || 'geen'}`, `voorwand ${p.infarctAnterior ? '≥ 2 van V1–V4' : 'geen'}; onderwand ${p.infarctInferior ? '≥ 2 van II, III, aVF' : 'geen'}`, (p.infarctAnterior ? ant.length >= 2 : ant.length === 0) && (p.infarctInferior ? inf.length >= 2 : inf.length === 0));
  }
  return rows;
}

// --- the cases -----------------------------------------------------------------------------------------------------
interface Case { id: string; label: string; t: number | null; input: EcgInput; params: EcgParams; seed: number; note: string }

function fromMoment(m: Moment): Case {
  return { id: m.caseId, label: m.label, t: m.t, input: m.input, params: ecgParams(m.population, CASE_OVERRIDES[m.caseId]), seed: ecgSeed(m.seed, `${m.caseId}:${m.label}`), note: '' };
}

/** States the eleven cases do not reach without treatment; built by hand, to cover the remaining rules. */
function synthetic(): Case[] {
  const base = { paced: false, pacing: 'uit', cpr: false, ischemia: false, pacedAtria: false } as const;
  return [
    { id: 'S1', label: 'asystolie', t: null, input: { ...base, rhythm: 'asystole', hr: 0, atrialRate: 0 }, params: ecgParams('volwassene'), seed: ecgSeed(1, 'S1'), note: 'synthetisch' },
    { id: 'S2', label: 'AAI', t: null, input: { ...base, rhythm: 'sinus', hr: 100, atrialRate: 100, paced: true, pacing: 'AAI', pacedAtria: true }, params: ecgParams('volwassene'), seed: ecgSeed(1, 'S2'), note: 'synthetisch' },
    { id: 'S3', label: 'DDD volgt', t: null, input: { ...base, rhythm: 'avb3', hr: 140, atrialRate: 140, paced: true, pacing: 'DDD' }, params: ecgParams('zuigeling'), seed: ecgSeed(1, 'S3'), note: 'synthetisch: DDD volgt de eigen P-top' },
    { id: 'S4', label: 'onderwand', t: null, input: { ...base, rhythm: 'sinus', hr: 80, atrialRate: 80, ischemia: true }, params: ecgParams('volwassene', { 'ecg.infarct.inferior': 1, 'ecg.qrs.axis_frontal_deg': 10 }), seed: ecgSeed(1, 'S4'), note: 'synthetisch: oud onderwandinfarct, as 10°, ischemie' },
  ];
}

function describe(i: EcgInput): string {
  const parts = [`${i.rhythm}`, `${i.hr.toFixed(0)}/min`];
  if (Math.abs(i.atrialRate - i.hr) > 1 && i.rhythm !== 'vf' && i.rhythm !== 'af') parts.push(`boezems ${i.atrialRate.toFixed(0)}`);
  if (i.paced) parts.push(`${i.pacing}${i.pacedAtria ? ' (boezems gepacet)' : ''}`);
  if (i.ischemia) parts.push('ischemie');
  return parts.join(', ');
}

function profile(p: EcgParams): string {
  const parts = [`as ${p.qrsAxisDeg}°`];
  if (p.rbbb) parts.push('RBTB');
  if (p.infarctAnterior) parts.push('oud voorwandinfarct');
  if (p.infarctInferior) parts.push('oud onderwandinfarct');
  return parts.join(', ');
}

function runCases(): boolean {
  mkdirSync(OUT, { recursive: true });
  const cases = [...moments().map(fromMoment), ...synthetic()];
  const table: string[] = ['| Casus | Moment | Toestand van het model | Casusprofiel | Gemeten uit de twaalf afleidingen | Uitslag |', '| --- | --- | --- | --- | --- | --- |'];
  let allOk = true;
  for (const c of cases) {
    const { ecg } = ecg12(c.input, c.params, c.seed);
    const m = measure(ecg);
    const rows = check(c.input, c.params, m);
    const ok = rows.every((r) => r.ok);
    const notes = rows.filter((r) => r.note).map((r) => r.note as string);
    allOk &&= ok;
    const state = `${describe(c.input)}${c.t === null ? '' : `, t = ${c.t} s`}`;
    const file = `${OUT}/${c.id}-${c.label.replace(/\s+/g, '-')}.svg`;
    writeFileSync(file, ecgSvg(ecg, `${c.id} ${c.label}: ${state}`, `Casusprofiel: ${profile(c.params)}${c.note ? ` · ${c.note}` : ''}`));
    const atrialText = rows.find((r) => r.check === 'boezems')?.measured ?? '';
    const summary = m.activity !== 'georganiseerd' ? m.activity : `${f0(m.rate)}/min, RR-var. ${((m.rrCv ?? 0) * 100).toFixed(0)} %, QRS ${f0(m.qrsMs)} ms, as ${f0(m.axisDeg)}°, ${atrialText}${m.st && c.input.ischemia ? `, ST II ${f2(m.st.II)} mV` : ''}${m.pacing !== 'geen' && !atrialText.includes('spikes') ? `, spikes ${m.pacing}` : ''}`;
    const verdict = ok ? (notes.length ? 'PASS, let op' : 'PASS') : `FAIL (${rows.filter((r) => !r.ok).map((r) => r.check).join(', ')})`;
    table.push(`| ${c.id} | ${c.label} | ${state} | ${profile(c.params)} | ${summary} | ${verdict} |`);
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${c.id.padEnd(3)} ${c.label.padEnd(10)} ${state}`);
    for (const r of rows) if (!r.ok || process.argv.includes('alles')) console.log(`      ${r.ok ? 'ok  ' : 'FOUT'} ${r.check.padEnd(22)} gemeten: ${r.measured} | verwacht: ${r.expected}`);
    for (const note of notes) console.log(`      LET OP ${note}`);
  }
  writeFileSync(`${OUT}/tabel.md`, table.join('\n') + '\n');
  console.log(`\n${cases.length} momenten, SVG's en tabel.md in ${OUT}/`);
  return allOk;
}

// --- mutation proofs: one wrong input, the check has to turn red ---------------------------------------------------
interface Mutation { name: string; on: [string, string]; make: (c: Case) => Ecg12; red: string[] }

function swapArms(e: Ecg12): Ecg12 {
  const l = e.leads;
  const neg = (a: Float64Array) => a.map((v) => -v);
  return { fs: e.fs, leads: { ...l, I: neg(l.I), II: l.III, III: l.II, aVR: l.aVL, aVL: l.aVR } };
}

const MUTATIONS: Mutation[] = [
  { name: 'as 40° verdraaid', on: ['V1', 'start'], red: ['frontale as'], make: (c) => ecg12(c.input, { ...c.params, qrsAxisDeg: c.params.qrsAxisDeg + 40 }, c.seed).ecg },
  { name: 'armelektroden verwisseld', on: ['V1', 'start'], red: ['frontale as'], make: (c) => swapArms(ecg12(c.input, c.params, c.seed).ecg) },
  { name: 'V1 aan de verkeerde kant (azimut gespiegeld)', on: ['V1', 'start'], red: ['borstwand samenhangend'], make: (c) => ecg12(c.input, { ...c.params, leadAzimuthDeg: c.params.leadAzimuthDeg.map((a, k) => (k === 0 ? 180 - a : a)) }, c.seed).ecg },
  { name: 'aVF met het verkeerde teken', on: ['V1', 'start'], red: ['Einthoven', 'frontale as'], make: (c) => { const e = ecg12(c.input, c.params, c.seed).ecg; return { fs: e.fs, leads: { ...e.leads, aVF: e.leads.aVF.map((v) => -v) } }; } },
  { name: 'frequentie 10 % te hoog', on: ['K1', 'start'], red: ['frequentie'], make: (c) => ecg12({ ...c.input, hr: c.input.hr * 1.1 }, c.params, c.seed).ecg },
  { name: 'AF getekend als sinusritme', on: ['V5', 'omslag'], red: ['regelmaat', 'boezems'], make: (c) => ecg12({ ...c.input, rhythm: 'sinus' }, c.params, c.seed).ecg },
  { name: 'AF met regelmatige RR', on: ['V5', 'omslag'], red: ['regelmaat'], make: (c) => ecg12(c.input, { ...c.params, afRrLow: 1, afRrHigh: 1 }, c.seed).ecg },
  { name: 'sinusritme zonder P-top', on: ['K7', 'start'], red: ['boezems'], make: (c) => ecg12(c.input, { ...c.params, pAmpMv: 0 }, c.seed).ecg },
  { name: 'JET met gekoppelde P-top (als sinus getekend)', on: ['K7', 'omslag'], red: ['boezems'], make: (c) => ecg12({ ...c.input, rhythm: 'sinus' }, c.params, c.seed).ecg },
  { name: 'AV-blok: boezems op de verkeerde frequentie', on: ['K6', 'omslag'], red: ['boezems'], make: (c) => ecg12({ ...c.input, atrialRate: c.input.atrialRate * 0.8 }, c.params, c.seed).ecg },
  { name: 'AV-blok: P-toppen vast aan het QRS (2 per slag)', on: ['K6', 'omslag'], red: ['boezems'], make: (c) => ecg12({ ...c.input, atrialRate: c.input.hr * 2 }, c.params, c.seed).ecg },
  { name: 'escaperitme smal getekend', on: ['K6', 'omslag'], red: ['QRS-breedte'], make: (c) => ecg12(c.input, { ...c.params, ventDurMs: c.params.qrsDurMs }, c.seed).ecg },
  { name: 'ischemie niet getekend', on: ['K1', 'omslag'], red: ['ST'], make: (c) => ecg12({ ...c.input, ischemia: false }, c.params, c.seed).ecg },
  { name: 'ST-vector omgekeerd (stijging in II)', on: ['V1', 'omslag'], red: ['ST'], make: (c) => ecg12(c.input, { ...c.params, stAxisDeg: c.params.stAxisDeg + 180 }, c.seed).ecg },
  { name: 'Fallot zonder rechterbundeltakblok', on: ['K7', 'start'], red: ['QRS-breedte', 'rechterbundeltakblok'], make: (c) => ecg12(c.input, { ...c.params, rbbb: false }, c.seed).ecg },
  { name: 'oud infarct niet getekend', on: ['V8', 'start'], red: ['Q-golven'], make: (c) => ecg12(c.input, { ...c.params, infarctAnterior: false }, c.seed).ecg },
  { name: 'oud infarct op de verkeerde plek (onderwand)', on: ['V8', 'start'], red: ['Q-golven'], make: (c) => ecg12(c.input, { ...c.params, infarctAnterior: false, infarctInferior: true }, c.seed).ecg },
  { name: 'VF getekend als VT', on: ['V8', 'omslag'], red: ['activiteit'], make: (c) => ecg12({ ...c.input, rhythm: 'vt', hr: 180 }, c.params, c.seed).ecg },
  { name: 'VT getekend als VF', on: ['V4', 'omslag'], red: ['activiteit'], make: (c) => ecg12({ ...c.input, rhythm: 'vf' }, c.params, c.seed).ecg },
  { name: 'DDD zonder kamerspike', on: ['K6', 'DDD'], red: ['pacemaker'], make: (c) => ecg12({ ...c.input, pacing: 'AAI' }, c.params, c.seed).ecg },
  { name: 'VVI zonder losse P-toppen', on: ['K6', 'VVI'], red: ['boezems'], make: (c) => ecg12({ ...c.input, rhythm: 'sinus' }, c.params, c.seed).ecg },
];

function runMutations(): boolean {
  const cases = moments().map(fromMoment);
  let allOk = true;
  const table: string[] = ['| Mutatie | Op | Rood geworden | Verwacht rood | Uitslag |', '| --- | --- | --- | --- | --- |'];
  for (const mu of MUTATIONS) {
    const c = cases.find((x) => x.id === mu.on[0] && x.label === mu.on[1]);
    if (!c) throw new Error(`mutatie: ${mu.on.join(' ')} ontbreekt`);
    const before = check(c.input, c.params, measure(ecg12(c.input, c.params, c.seed).ecg)).every((r) => r.ok);
    const rows = check(c.input, c.params, measure(mu.make(c)));
    const red = rows.filter((r) => !r.ok).map((r) => r.check);
    const ok = before && mu.red.every((r) => red.includes(r));
    allOk &&= ok;
    table.push(`| ${mu.name} | ${mu.on.join(' ')} | ${red.join(', ') || 'niets'} | ${mu.red.join(', ')} | ${ok ? 'rood, zoals bedoeld' : 'BLIND'} |`);
    console.log(`${ok ? 'rood ' : 'BLIND'} ${mu.name.padEnd(52)} ${mu.on.join(' ').padEnd(10)} -> ${red.join(', ') || 'niets'}`);
    for (const r of rows) if (!r.ok && process.argv.includes('alles')) console.log(`        ${r.check}: gemeten ${r.measured} | verwacht ${r.expected}`);
  }
  mkdirSync(OUT, { recursive: true });
  writeFileSync(`${OUT}/mutaties.md`, table.join('\n') + '\n');
  return allOk;
}

// --- determinism ---------------------------------------------------------------------------------------------------
function runDeterminism(): boolean {
  const cases = moments().map(fromMoment);
  let ok = true;
  const same = (a: Ecg12, b: Ecg12) => LEADS.every((l) => a.leads[l].every((v, i) => Object.is(v, b.leads[l][i])));
  for (const c of cases) {
    if (!same(ecg12(c.input, c.params, c.seed).ecg, ecg12(c.input, c.params, c.seed).ecg)) {
      ok = false;
      console.log(`FOUT ${c.id} ${c.label}: twee keer tekenen geeft niet hetzelfde`);
    }
  }
  console.log(`${cases.length} momenten twee keer getekend: ${ok ? 'bit voor bit gelijk' : 'VERSCHIL'}`);
  const af = cases.find((c) => c.input.rhythm === 'af');
  if (af) {
    const differs = !same(ecg12(af.input, af.params, af.seed).ecg, ecg12(af.input, af.params, af.seed + 1).ecg);
    console.log(`AF met een ander zaad: ${differs ? 'andere strook' : 'DEZELFDE strook'}`);
    ok &&= differs;
    // Twenty other seeds: the AF check must not depend on one lucky stream.
    let pass = 0;
    const N = 20;
    for (let k = 1; k <= N; k++) {
      const rows = check(af.input, af.params, measure(ecg12(af.input, af.params, af.seed + k).ecg));
      if (rows.every((r) => r.ok)) pass++;
      else for (const r of rows.filter((x) => !x.ok)) console.log(`   zaad +${k}: ${r.check}: gemeten ${r.measured} | verwacht ${r.expected}`);
    }
    console.log(`AF met ${N} andere zaden: ${pass}/${N} PASS`);
    ok &&= pass === N;
  }
  return ok;
}

const mode = process.argv.includes('mutatie') ? 'mutatie' : process.argv.includes('determinisme') ? 'determinisme' : 'casussen';
const ok = mode === 'mutatie' ? runMutations() : mode === 'determinisme' ? runDeterminism() : runCases();
if (!ok) {
  console.log(mode === 'mutatie' ? '\nMinstens één mutatie bleef groen: de controle is daar blind.' : '\nMinstens één controle faalt.');
  process.exit(1);
}
