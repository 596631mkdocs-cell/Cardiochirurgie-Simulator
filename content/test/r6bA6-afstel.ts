// Round 6b-A.6: the tuning script. For one case it chooses the values that decide the course (from the sensitivity
// analysis of 6b-A.4), within their register range, so that targets fixed beforehand are met as well as possible, by
// the measure of the registration (docs/kalibratie/R6-vooraf-vastgelegd.md, "Hoe we vergelijken": the sum of z²). It
// changes nothing in model, register or cases: it writes a proposal (docs/kalibratie/afstel/voorstel-<casus>.json).
// Everything here is search and reporting, not physiology: the numbers below are choices of the criteria
// (docs/rondes/ronde-6b-A.md, 6b-A.6), not clinical values.
import { readFileSync } from 'node:fs';
import { ENGINE_VERSION } from '@dsim/physio-engine';
import { ScenarioRunner, type Scenario } from '@dsim/scenario';
import { REGISTER_FILES } from '@dsim/parameters';
import { SCENARIOS, scenarioById } from '../index';
import { voorspel, type KalibratieVraag, type Voorspelling } from '../kalibratie';
import { ERNST, casusMet, leesResultaat, ongeldig, type Instelling } from './r6bA4-analyse';
import { exact, sha256Exact } from '../../packages/physio-engine/test/exact';

// ---- Choices of the criteria (structural, not clinical) ----

/** A3, protocol: a time ("begint na", "maximaal na") counts with a width of at least this many minutes. */
export const TIJD_BREEDTE_MIN = 1;
/** A4: the twin targets lie this fraction of the model answer on either side of it (laag and hoog). */
export const TWEELING_MARGE = 0.1;
/** A4: the shifted values of the twin lie at these fractions of their range, in turn per value. */
export const TWEELING_PATROON = [0.3, 0.7];
/** A4: a value the script calls determinable is found back within this fraction of its range. */
export const TERUGVIND_MARGE = 0.05;
/** Determinable: the standard deviation (fraction of the range) when every answer is known to one band width. */
export const TE_BEPALEN_SD = 0.25;
/** A combination the model refuses or that breaks the validity rule of 6b-A.4 costs this (z² of every target 100). */
export const STRAF_PER_DOEL = 100;
/** A target the model gives no answer to (the moment never comes) counts as z = this. */
export const Z_ONTBREEKT = 10;
/** Report: weights below this are left out of a combination (they are still in the proposal file). */
export const RICHTING_TOON = 0.1;
/** Search: starting points (fractions of the range), besides the register value. */
export const STARTS_EXTRA = [0.5];
/** Search: first simplex step (fraction of the range). */
export const START_STAP = 0.2;
/** Search: evaluations per starting point. */
export const BUDGET_PER_START = 400;
/**
 * A4, tweede tegenlezing T1: a twin has no noise, so the search must bring the costs (sum of z²) at least this low;
 * otherwise the twin test would pass on the starting point alone.
 */
export const TWEELING_KOSTEN_MAX = 0.01;
/** Smoothness (tweede tegenlezing T3): a row of J counts as smooth when J at half the step differs at most this fraction. */
export const GLAD_REL = 0.5;
/** …plus this absolute margin (z per whole range), so that near-zero entries do not count as jumps. */
export const GLAD_ABS = 0.5;
/** Search: stop a start when the costs over the simplex differ less than this. */
export const STOP_KOSTEN = 1e-6;
/** Search: stop a start when the simplex is smaller than this (fraction of the range). */
export const STOP_GROOTTE = 1e-3;
/** Jacobian: finite-difference step (fraction of the range). */
export const J_STAP = 0.05;
/** Eigenvalues of JᵀJ below this fraction of the largest count as zero (no information in that direction). */
const EIGEN_NUL = 1e-9;
/** A column of J (z per whole range) at most this large counts as no influence at all. */
const GEEN_INVLOED = 1e-6;
/** A value takes part in a direction without information when its component there is larger than this. */
const DEELNAME_MIN = 1e-3;
// Nelder–Mead coefficients (the standard ones).
const NM_REFLECT = 1;
const NM_EXPAND = 2;
const NM_CONTRACT = 0.5;
const NM_SHRINK = 0.5;

export const AFSTEL_MAP = new URL('../../docs/kalibratie/afstel/', import.meta.url);
export const doelenPad = (casus: string) => new URL(`doelen-${casus}.json`, AFSTEL_MAP);
export const voorstelPad = (casus: string) => new URL(`voorstel-${casus}.json`, AFSTEL_MAP);
export const RAPPORT_PAD = new URL('R6bA6-afstellen.md', AFSTEL_MAP);
/** The proof cases (decision of 3 December 2026). */
export const PROEFCASUSSEN = ['V1', 'V2'];

// ---- Targets (A1) ----

export type Veld = 'waarde' | 'begin_min' | 'maximaal_min';
export const VELDEN: Veld[] = ['waarde', 'begin_min', 'maximaal_min'];
export type Herkomst = 'verhaal van de casus' | 'vragenlijst' | 'eigen keuze' | 'tweeling';
export const HERKOMSTEN: Herkomst[] = ['verhaal van de casus', 'vragenlijst', 'eigen keuze', 'tweeling'];
export interface Band { typisch: number; laag?: number; hoog?: number }
export interface Doel {
  /** The question, in the format of the questionnaire (its `split` says calibration or test). */
  vraag: KalibratieVraag;
  /** Where the question comes from. */
  herkomst_vraag: Herkomst;
  /** Where the answers come from. */
  herkomst_antwoord: Herkomst;
  /** The answers the search weighs: always `waarde`, the times only for a question with `tijden`. */
  antwoord: Partial<Record<Veld, Band>>;
}
export interface DoelenBestand {
  casus: string;
  vastgelegd_op: string;
  placeholder: true;
  uitleg: string[];
  /** For a twin: the shifted values the targets were made with (fraction of the range per value, in search order). */
  tweeling?: { x: number[]; waarden: Instelling[] };
  doelen: Doel[];
}

export function leesDoelen(casus: string, pad: URL = doelenPad(casus)): DoelenBestand {
  return JSON.parse(readFileSync(pad, 'utf8')) as DoelenBestand;
}

/** A1: what is wrong with a targets file (empty when nothing). */
export function doelfouten(d: DoelenBestand): string[] {
  const f: string[] = [];
  if (d.placeholder !== true) f.push('placeholder ontbreekt');
  const ids = new Set<string>();
  for (const g of d.doelen) {
    const q = g.vraag;
    if (ids.has(q.id)) f.push(`${q.id}: dubbel`);
    ids.add(q.id);
    if (q.model.casus !== d.casus) f.push(`${q.id}: casus ${q.model.casus}, niet ${d.casus}`);
    if (q.split !== 'kalibratie' && q.split !== 'toets') f.push(`${q.id}: split ${String(q.split)}`);
    if (!HERKOMSTEN.includes(g.herkomst_vraag) || !HERKOMSTEN.includes(g.herkomst_antwoord)) f.push(`${q.id}: herkomst onbekend`);
    if (!g.antwoord.waarde) f.push(`${q.id}: geen typisch antwoord`);
    for (const v of VELDEN) {
      const b = g.antwoord[v];
      if (!b) continue;
      if (v !== 'waarde' && !q.tijden) f.push(`${q.id}: ${v} zonder tijden in de vraag`);
      if (!Number.isFinite(b.typisch)) f.push(`${q.id}.${v}: typisch geen getal`);
      if ((b.laag === undefined) !== (b.hoog === undefined)) f.push(`${q.id}.${v}: laag en hoog horen samen`);
      if (b.laag !== undefined && b.hoog !== undefined && !(b.laag <= b.typisch && b.typisch <= b.hoog && b.laag < b.hoog)) f.push(`${q.id}.${v}: niet laag ≤ typisch ≤ hoog`);
      // Tegenlezing 6b-A.6 T4: a band of width 0 (typisch 0 without laag and hoog) gives no z.
      if (!(breedte(v, b, q.eenheid) > 0)) f.push(`${q.id}.${v}: breedte 0 (geef laag en hoog)`);
    }
  }
  return f;
}

// ---- The measure of the registration (A3) ----

/**
 * The width of a band: hoog − laag; without them half the typical answer (A118). A time counts with a width of at
 * least one minute: "begint na" and "maximaal na" (protocol), and a main answer in minutes (tegenlezing 6b-A.6 T7, A436).
 */
export function breedte(veld: Veld, b: Band, eenheid = ''): number {
  const w = b.laag !== undefined && b.hoog !== undefined ? b.hoog - b.laag : Math.abs(b.typisch) / 2;
  return veld === 'waarde' && eenheid !== EENHEID_MINUTEN ? w : Math.max(w, TIJD_BREEDTE_MIN);
}
/** The unit of a question whose main answer is a time. */
export const EENHEID_MINUTEN = 'min';

/** z = (model − typisch) / width; no answer from the model counts as Z_ONTBREEKT. */
export function zWaarde(veld: Veld, model: number | null, b: Band, eenheid = ''): number {
  if (model === null) return Z_ONTBREEKT;
  const w = breedte(veld, b, eenheid);
  if (!(w > 0)) throw new Error(`breedte 0 voor ${veld} (typisch ${b.typisch})`);
  return (model - b.typisch) / w;
}

// ---- Search space (A2) ----

export interface Zoekwaarde { id: string; bereik: [number, number]; register: number }

/** The register value and range of a value in a case (the severity: 1 and the spread of the course). */
export function registerBereik(s: Scenario, id: string): { waarde: number; bereik: [number, number] } {
  if (id === ERNST) {
    const sp = s.variability.course?.spread;
    if (sp === undefined) throw new Error(`${s.id}: geen ernst van het beloop`);
    return { waarde: 1, bereik: [1 - sp, 1 + sp] };
  }
  const i = new ScenarioRunner(s).params.info[id];
  if (!i || !(i.range_high > i.range_low)) throw new Error(`${s.id}: ${id} heeft geen bereik in het register`);
  return { waarde: i.value, bereik: [i.range_low, i.range_high] };
}

/** A2: the chosen values of the case in the analysis of 6b-A.4, with their register range. */
export function zoekruimte(casus: string, gekozen?: string[]): Zoekwaarde[] {
  const s = scenarioById(casus);
  if (!s) throw new Error(`onbekende casus ${casus}`);
  const analyse = leesResultaat().casussen[casus];
  if (!analyse) throw new Error(`${casus} staat niet in de analyse van 6b-A.4`);
  const ids = analyse.gekozen.map((g) => g.id);
  const wil = gekozen ?? ids;
  for (const id of wil) if (!ids.includes(id)) throw new Error(`${id} is in ${casus} niet gekozen in 6b-A.4: niet in de zoekruimte`);
  return wil.map((id) => {
    const r = registerBereik(s, id);
    return { id, bereik: r.bereik, register: r.waarde };
  });
}

/** Fractions of the range to values; a fraction outside [0, 1] is an error (A2). */
export function naarWaarden(ruimte: Zoekwaarde[], x: number[]): Instelling[] {
  if (x.length !== ruimte.length) throw new Error('aantal waarden past niet bij de zoekruimte');
  return ruimte.map((z, i) => {
    const f = x[i] as number;
    if (!(f >= 0 && f <= 1)) throw new Error(`${z.id}: ${f} ligt buiten het bereik`);
    return { id: z.id, value: z.bereik[0] + f * (z.bereik[1] - z.bereik[0]) };
  });
}

export function naarFractie(z: Zoekwaarde, waarde: number): number {
  return (waarde - z.bereik[0]) / (z.bereik[1] - z.bereik[0]);
}

// ---- One evaluation ----

export interface DoelUitkomst { id: string; split: string; veld: Veld; model: number | null; typisch: number; z: number; binnen: boolean | null }
export interface Evaluatie {
  /** Sum of z² over the calibration targets (or the penalty). */
  kosten: number;
  /** Why this combination gave no answers: refused by the model, or invalid by the rule of 6b-A.4. */
  afgewezen?: string;
  doelen: DoelUitkomst[];
}

/** A3: a test target in the search set is an error; the search uses calibration targets only. */
export function zoekdoelen(doelen: Doel[]): Doel[] {
  return doelen.filter((d) => d.vraag.split === 'kalibratie');
}

/** The answers of the model for these targets with these values, and their z. */
export function evalueer(casus: string, ruimte: Zoekwaarde[], x: number[], doelen: Doel[], alleenKalibratie = true): Evaluatie {
  if (alleenKalibratie) for (const d of doelen) if (d.vraag.split !== 'kalibratie') throw new Error(`${d.vraag.id} is een toetsdoel: niet in de zoekset`);
  const inst = naarWaarden(ruimte, x);
  const base = scenarioById(casus) as Scenario;
  const nKal = doelen.filter((d) => d.vraag.split === 'kalibratie').length;
  const reden = ongeldig(base, inst);
  if (reden) return { kosten: STRAF_PER_DOEL * nKal, afgewezen: `ongeldig: ${reden}`, doelen: [] };
  const aanpassen = (s: Scenario) => casusMet(s, inst);
  const out: DoelUitkomst[] = [];
  let kosten = 0;
  for (const d of doelen) {
    // Only the model may refuse (tegenlezing 6b-A.6 T4): an error in the measure or the targets is no refusal.
    let p: Voorspelling;
    try {
      p = voorspel(d.vraag, aanpassen);
    } catch (e) {
      return { kosten: STRAF_PER_DOEL * nKal, afgewezen: `geweigerd: ${(e as Error).message}`, doelen: [] };
    }
    for (const v of VELDEN) {
      const b = d.antwoord[v];
      if (!b) continue;
      const model = p[v];
      const z = zWaarde(v, model, b, d.vraag.eenheid);
      const binnen = b.laag !== undefined && b.hoog !== undefined && model !== null ? model >= b.laag && model <= b.hoog : null;
      out.push({ id: d.vraag.id, split: d.vraag.split, veld: v, model, typisch: b.typisch, z, binnen });
      if (d.vraag.split === 'kalibratie') kosten += z * z;
    }
  }
  return { kosten, doelen: out };
}

// ---- Search (Nelder–Mead in fractions of the range, mirrored at the bounds) ----

/** Mirror a coordinate into [0, 1] (…, −0.1 → 0.1, 1.1 → 0.9, …). */
export function spiegel(f: number): number {
  const m = ((f % 2) + 2) % 2;
  return m <= 1 ? m : 2 - m;
}

/** Why a start stopped (tegenlezing 6b-A.6 T6): the costs or the simplex converged, or the budget ran out. */
/** 'plateau': equal costs over a simplex that is still large (a flat region, e.g. the penalty; tweede tegenlezing T6). */
export type Stop = 'kosten' | 'grootte' | 'budget' | 'plateau';
export interface Zoekrun { start: number[]; x: number[]; kosten: number; evaluaties: number; gestopt: Stop }

/**
 * Minimise f over [0, 1]^n with Nelder–Mead from `start`, at most `budget` evaluations. Deterministic: the same start
 * gives the same path. Every point is mirrored into the box before it is evaluated.
 */
export function nelderMead(f: (x: number[]) => number, start: number[], budget: number, stap = START_STAP): Zoekrun {
  const n = start.length;
  let evaluaties = 0;
  const kost = (x: number[]) => {
    evaluaties++;
    return f(x);
  };
  const box = (x: number[]) => x.map(spiegel);
  const s0 = box(start);
  let simplex: { x: number[]; k: number }[] = [{ x: s0, k: kost(s0) }];
  for (let i = 0; i < n; i++) {
    const x = [...s0];
    x[i] = (x[i] as number) + ((x[i] as number) + stap <= 1 ? stap : -stap);
    simplex.push({ x, k: kost(x) });
  }
  const sorteer = () => simplex.sort((a, b) => a.k - b.k);
  sorteer();
  let gestopt: Stop = 'budget';
  while (evaluaties < budget) {
    const best = simplex[0] as { x: number[]; k: number };
    const worst = simplex[n] as { x: number[]; k: number };
    const grootte = Math.max(...simplex.map((p) => Math.max(...p.x.map((xi, i) => Math.abs(xi - (best.x[i] as number))))));
    if (grootte < STOP_GROOTTE) {
      gestopt = 'grootte';
      break;
    }
    if (worst.k - best.k < STOP_KOSTEN) {
      gestopt = best.k < STOP_KOSTEN || grootte < START_STAP / 2 ? 'kosten' : 'plateau';
      break;
    }
    const c = Array.from({ length: n }, (_, i) => simplex.slice(0, n).reduce((a, p) => a + (p.x[i] as number), 0) / n);
    const punt = (t: number) => box(c.map((ci, i) => ci + t * (ci - (worst.x[i] as number))));
    const xr = punt(NM_REFLECT);
    const kr = kost(xr);
    const second = simplex[n - 1] as { x: number[]; k: number };
    if (kr < best.k) {
      const xe = punt(NM_EXPAND);
      const ke = kost(xe);
      simplex[n] = ke < kr ? { x: xe, k: ke } : { x: xr, k: kr };
    } else if (kr < second.k) {
      simplex[n] = { x: xr, k: kr };
    } else {
      const xc = kr < worst.k ? punt(NM_CONTRACT) : punt(-NM_CONTRACT);
      const kc = kost(xc);
      if (kc < Math.min(kr, worst.k)) simplex[n] = { x: xc, k: kc };
      else {
        simplex = simplex.map((p, j) => {
          if (j === 0) return p;
          const x = box(p.x.map((xi, i) => (best.x[i] as number) + NM_SHRINK * (xi - (best.x[i] as number))));
          return { x, k: kost(x) };
        });
      }
    }
    sorteer();
  }
  const b = simplex[0] as { x: number[]; k: number };
  return { start: s0, x: b.x, kosten: b.k, evaluaties, gestopt };
}

// ---- What can be determined ----

/** Eigen-decomposition of a small symmetric matrix (Jacobi rotations). */
export function eigen(a: number[][]): { waarden: number[]; vectoren: number[][] } {
  const n = a.length;
  const m = a.map((r) => [...r]);
  const v: number[][] = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
  const MAX_SWEEPS = 100;
  for (let sweep = 0; sweep < MAX_SWEEPS; sweep++) {
    let off = 0;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += (m[p]![q] as number) ** 2;
    if (off < 1e-30) break;
    for (let p = 0; p < n; p++) {
      for (let q = p + 1; q < n; q++) {
        const apq = m[p]![q] as number;
        if (Math.abs(apq) < 1e-300) continue;
        const theta = ((m[q]![q] as number) - (m[p]![p] as number)) / (2 * apq);
        const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1);
        const s = t * c;
        for (let k = 0; k < n; k++) {
          const mkp = m[k]![p] as number;
          const mkq = m[k]![q] as number;
          m[k]![p] = c * mkp - s * mkq;
          m[k]![q] = s * mkp + c * mkq;
        }
        for (let k = 0; k < n; k++) {
          const mpk = m[p]![k] as number;
          const mqk = m[q]![k] as number;
          m[p]![k] = c * mpk - s * mqk;
          m[q]![k] = s * mpk + c * mqk;
        }
        for (let k = 0; k < n; k++) {
          const vkp = v[k]![p] as number;
          const vkq = v[k]![q] as number;
          v[k]![p] = c * vkp - s * vkq;
          v[k]![q] = s * vkp + c * vkq;
        }
      }
    }
  }
  return { waarden: m.map((r, i) => r[i] as number), vectoren: v };
}

export interface Bepaalbaarheid {
  id: string;
  /** Standard deviation (fraction of the range) when every answer is known to one band width, all values together. */
  sd: number;
  /** The same for this value alone (the others fixed): 1 / |column of J|. */
  sd_alleen: number;
  te_bepalen: boolean;
  /** Why not: no influence on the targets, or coupled with another value. */
  reden: string | null;
}

/**
 * From the sensitivity of the z-values around the solution (J, in z per fraction of the range): per value the standard
 * deviation sqrt((JᵀJ)⁻¹)ᵢᵢ. Directions without information (eigenvalue zero) make every value on them undeterminable.
 */
export function bepaalbaarheid(ids: string[], j: number[][]): Bepaalbaarheid[] {
  const n = ids.length;
  const jtj = Array.from({ length: n }, (_, a) => Array.from({ length: n }, (_, b) => j.reduce((s, r) => s + (r[a] as number) * (r[b] as number), 0)));
  const { waarden, vectoren } = eigen(jtj);
  const top = Math.max(0, ...waarden);
  // Var(xᵢ) = Σₖ vᵢₖ² / λₖ; a direction without information (λ ≈ 0) that the value takes part in makes it infinite.
  const variantie = (i: number) => {
    let s = 0;
    for (let k = 0; k < n; k++) {
      const l = waarden[k] as number;
      const vik = vectoren[i]![k] as number;
      if (l <= EIGEN_NUL * top || l <= 0) {
        if (Math.abs(vik) > DEELNAME_MIN) return Number.POSITIVE_INFINITY;
        continue;
      }
      s += (vik * vik) / l;
    }
    return s;
  };
  return ids.map((id, i) => {
    const kol = Math.sqrt(jtj[i]![i] as number);
    const sd_alleen = kol > 0 ? 1 / kol : Number.POSITIVE_INFINITY;
    const sd = Math.sqrt(variantie(i));
    const te_bepalen = sd <= TE_BEPALEN_SD;
    let reden: string | null = null;
    if (!te_bepalen) {
      // Tegenlezing 6b-A.6 T3: "geen invloed" only when the targets do not move at all; otherwise say how much.
      if (!(kol > GEEN_INVLOED)) reden = 'geen invloed: de doelen verschuiven niet met deze waarde';
      else if (sd_alleen > TE_BEPALEN_SD) reden = `te weinig invloed alleen: over het hele bereik verschuiven de doelen samen ${kol.toFixed(1)} bandbreedtes (nodig: ${(1 / TE_BEPALEN_SD).toFixed(0)})`;
      else {
        // The value it is most coupled with: largest |correlation| of the columns of J.
        let beste = -1;
        let r = 0;
        for (let k = 0; k < n; k++) {
          if (k === i) continue;
          const d = Math.sqrt((jtj[i]![i] as number) * (jtj[k]![k] as number));
          const c = d > 0 ? Math.abs((jtj[i]![k] as number) / d) : 0;
          if (c > r) {
            r = c;
            beste = k;
          }
        }
        reden = beste >= 0 ? `samenhang: de doelen zien deze waarde vooral samen met ${ids[beste]} (correlatie ${r.toFixed(2)})` : 'samenhang met andere waarden';
      }
    }
    return { id, sd, sd_alleen, te_bepalen, reden };
  });
}

export interface Richting {
  /** Standard deviation along this direction (fraction of the range), as for a single value. */
  sd: number;
  /** The direction: weight per value (unit length, largest weight positive). */
  gewichten: Record<string, number>;
}

/**
 * The combinations of values the targets do fix: the eigen-directions of JᵀJ with a standard deviation of at most
 * TE_BEPALEN_SD (1/√λ). When values are coupled, no single one may be determinable while a combination is; the twin
 * test checks those too.
 */
export function richtingen(ids: string[], j: number[][]): Richting[] {
  const n = ids.length;
  const jtj = Array.from({ length: n }, (_, a) => Array.from({ length: n }, (_, b) => j.reduce((s, r) => s + (r[a] as number) * (r[b] as number), 0)));
  const { waarden, vectoren } = eigen(jtj);
  const out: Richting[] = [];
  for (let k = 0; k < n; k++) {
    const l = waarden[k] as number;
    if (!(l > 0)) continue;
    const sd = 1 / Math.sqrt(l);
    if (sd > TE_BEPALEN_SD) continue;
    const v = ids.map((_, i) => vectoren[i]![k] as number);
    const grootste = v.reduce((a, x) => (Math.abs(x) > Math.abs(a) ? x : a), 0);
    const teken = grootste < 0 ? -1 : 1;
    out.push({ sd, gewichten: Object.fromEntries(ids.map((id, i) => [id, teken * (v[i] as number)])) });
  }
  return out.sort((a, b) => a.sd - b.sd);
}

/** The z-vector of the calibration targets (fixed order) for a point, or null when the point is refused or invalid. */
function zVector(e: Evaluatie): number[] | null {
  return e.afgewezen ? null : e.doelen.filter((d) => d.split === 'kalibratie').map((d) => d.z);
}

/** J: change of each calibration z per fraction of the range, central where both sides lie in [0, 1]. */
export function jacobiaan(f: (x: number[]) => Evaluatie, x: number[], ref: number[], stap = J_STAP): number[][] {
  const kols: number[][] = [];
  for (let i = 0; i < x.length; i++) {
    const xi = x[i] as number;
    const hi = Math.min(1, xi + stap);
    const lo = Math.max(0, xi - stap);
    const at = (v: number) => {
      const y = [...x];
      y[i] = v;
      return zVector(f(y));
    };
    const zh = hi > xi ? at(hi) : ref;
    const zl = lo < xi ? at(lo) : ref;
    // A refused neighbour: fall back to the one-sided difference on the other side; both refused: no information.
    let kol: number[];
    if (zh && zl) kol = zh.map((v, k) => (v - (zl[k] as number)) / (hi - lo));
    else if (zh) kol = zh.map((v, k) => (v - (ref[k] as number)) / (hi - xi));
    else if (zl) kol = ref.map((v, k) => (v - (zl[k] as number)) / (xi - lo));
    else kol = ref.map(() => 0);
    kols.push(kol);
  }
  return ref.map((_, k) => kols.map((c) => c[k] as number));
}

// ---- The proposal (A4–A6) ----

export interface Voorstel {
  beschrijving: string;
  casus: string;
  commit: string;
  model: { engine_version: string; register: string; scenario: string; doelen: string };
  instellingen: { starts: number[][]; budget_per_start: number; j_stap: number; te_bepalen_sd: number };
  zoekruimte: Zoekwaarde[];
  zoekruns: Zoekrun[];
  beste: { x: number[]; waarden: Instelling[]; kosten: number };
  afgewezen: number;
  evaluaties: number;
  doelen: DoelUitkomst[];
  bepaalbaarheid: Bepaalbaarheid[];
  richtingen: Richting[];
  /** J at the solution: per calibration answer (rows, in the order of `doelen`) the change of z per fraction of the range. */
  j: number[][];
  /**
   * Tegenlezing 6b-A.6 T2: the same judgement if every answer had the width of A118 (half the typical answer, a time at
   * least one minute) instead of the band of the targets. Real answers are wider than the twin bands.
   */
  bij_a118: { bepaalbaarheid: Bepaalbaarheid[]; richtingen: Richting[] };
  /**
   * Tweede tegenlezing T3: calibration answers (id.veld) whose row of J changes with the step (a jump in the model
   * answer within one step, or a missing answer nearby). There the standard deviations are not trustworthy.
   */
  niet_glad: string[];
  tweeling?: {
    x: number[];
    per_waarde: { id: string; waar: number; gevonden: number; verschil: number; te_bepalen: boolean; teruggevonden: boolean | null }[];
    /** Per determinable direction: how far the found point lies from the true one along it (fraction of the range). */
    per_richting: { sd: number; verschil: number; teruggevonden: boolean }[];
  };
  rekentijd_s: number;
}

export function vingerafdruk(casus: string, d: DoelenBestand) {
  const s = SCENARIOS.find((x) => x.id === casus);
  return { engine_version: ENGINE_VERSION, register: sha256Exact(REGISTER_FILES), scenario: sha256Exact(s), doelen: sha256Exact(d) };
}

/** The rows of J (calibration answers, in evaluation order) rescaled from the band width of the targets to A118. */
export function naarA118(doelen: Doel[], j: number[][]): number[][] {
  const factoren: number[] = [];
  for (const d of zoekdoelen(doelen)) {
    for (const v of VELDEN) {
      const b = d.antwoord[v];
      if (!b) continue;
      factoren.push(breedte(v, b, d.vraag.eenheid) / breedte(v, { typisch: b.typisch }, d.vraag.eenheid));
    }
  }
  if (factoren.length !== j.length) throw new Error('J past niet bij de doelen');
  return j.map((rij, k) => rij.map((x) => x * (factoren[k] as number)));
}

/** A row of J is smooth when the row at half the step is the same within GLAD_REL (plus GLAD_ABS). */
export function glad(rij: number[], half: number[]): boolean {
  return rij.every((a, i) => Math.abs(a - (half[i] as number)) <= GLAD_REL * Math.max(Math.abs(a), Math.abs(half[i] as number)) + GLAD_ABS);
}

/** The search for one case. */
export function afstellen(d: DoelenBestand, opties: { budget?: number; log?: (m: string) => void; commit?: string } = {}): Voorstel {
  const t0 = Date.now();
  const log = opties.log ?? (() => {});
  const fouten = doelfouten(d);
  if (fouten.length) throw new Error(`doelen kloppen niet: ${fouten.join('; ')}`);
  const ruimte = zoekruimte(d.casus);
  const kal = zoekdoelen(d.doelen);
  const cache = new Map<string, Evaluatie>();
  let afgewezen = 0;
  const ev = (x: number[]) => {
    const k = JSON.stringify(x);
    let e = cache.get(k);
    if (!e) {
      e = evalueer(d.casus, ruimte, x, kal);
      if (e.afgewezen) afgewezen++;
      cache.set(k, e);
    }
    return e;
  };
  const starts = [ruimte.map((z) => naarFractie(z, z.register)), ...STARTS_EXTRA.map((f) => ruimte.map(() => f))];
  const budget = opties.budget ?? BUDGET_PER_START;
  const zoekruns = starts.map((s, i) => {
    const r = nelderMead((x) => ev(x).kosten, s, budget);
    log(`${d.casus} start ${i + 1}/${starts.length}: kosten ${r.kosten.toFixed(4)} na ${r.evaluaties} evaluaties`);
    return r;
  });
  const best = [...zoekruns].sort((a, b) => a.kosten - b.kosten)[0] as Zoekrun;
  const eb = ev(best.x);
  const ref = zVector(eb);
  const j = ref ? jacobiaan(ev, best.x, ref) : [];
  const jHalf = ref ? jacobiaan(ev, best.x, ref, J_STAP / 2) : [];
  const rijen = (ref ? eb.doelen.filter((u) => u.split === 'kalibratie').map((u) => `${u.id}.${u.veld}`) : []);
  const niet_glad = rijen.filter((_, k) => !glad(j[k] as number[], jHalf[k] as number[]));
  const ids = ruimte.map((z) => z.id);
  const bep = bepaalbaarheid(ids, j);
  const richt = richtingen(ids, j);
  const alle = evalueer(d.casus, ruimte, best.x, d.doelen, false);
  const ja118 = naarA118(d.doelen, j);
  const v: Voorstel = {
    beschrijving: 'Ronde 6b-A.6: voorstel van het afstelscript. Verandert niets aan model, register of casussen. Placeholder: doelen zijn eigen keuze of tweeling, geen klinische waarheid.',
    casus: d.casus,
    commit: opties.commit ?? 'onbekend',
    model: vingerafdruk(d.casus, d),
    instellingen: { starts, budget_per_start: budget, j_stap: J_STAP, te_bepalen_sd: TE_BEPALEN_SD },
    zoekruimte: ruimte,
    zoekruns,
    beste: { x: best.x, waarden: naarWaarden(ruimte, best.x), kosten: best.kosten },
    afgewezen,
    evaluaties: cache.size,
    doelen: alle.doelen,
    bepaalbaarheid: bep,
    richtingen: richt,
    j,
    bij_a118: { bepaalbaarheid: bepaalbaarheid(ids, ja118), richtingen: richtingen(ids, ja118) },
    niet_glad,
    rekentijd_s: Math.round((Date.now() - t0) / 1000),
  };
  if (d.tweeling) {
    const tw = d.tweeling;
    v.tweeling = {
      x: tw.x,
      per_waarde: ruimte.map((z, i) => {
        const waar = tw.x[i] as number;
        const gevonden = best.x[i] as number;
        const b = bep[i] as Bepaalbaarheid;
        const verschil = Math.abs(gevonden - waar);
        return { id: z.id, waar, gevonden, verschil, te_bepalen: b.te_bepalen, teruggevonden: b.te_bepalen ? verschil <= TERUGVIND_MARGE : null };
      }),
      per_richting: richt.map((r) => {
        const verschil = Math.abs(ruimte.reduce((a, z, i) => a + (r.gewichten[z.id] as number) * ((best.x[i] as number) - (tw.x[i] as number)), 0));
        return { sd: r.sd, verschil, teruggevonden: verschil <= TERUGVIND_MARGE };
      }),
    };
  }
  return v;
}

/** The time fields count only for a question with `tijden`; a model answer of 0 or none gives no twin target. */
function tweelingBand(veld: Veld, m: number): Band | undefined {
  if (!Number.isFinite(m) || m === 0) return undefined;
  const half = veld === 'waarde' ? TWEELING_MARGE * Math.abs(m) : Math.max(TWEELING_MARGE * Math.abs(m), TIJD_BREEDTE_MIN / 2);
  return { typisch: m, laag: m - half, hoog: m + half };
}

/** A4: twin targets: the model's own answers with the values shifted to TWEELING_PATROON. */
export function maakTweeling(casus: string, vragen: { vraag: KalibratieVraag; herkomst_vraag: Herkomst }[], vastgelegd_op: string, uitleg: string[]): DoelenBestand {
  const ruimte = zoekruimte(casus);
  const x = ruimte.map((_, i) => TWEELING_PATROON[i % TWEELING_PATROON.length] as number);
  const inst = naarWaarden(ruimte, x);
  const aanpassen = (s: Scenario) => casusMet(s, inst);
  const doelen: Doel[] = vragen.map(({ vraag, herkomst_vraag }) => {
    const p = voorspel(vraag, aanpassen);
    const antwoord: Partial<Record<Veld, Band>> = {};
    for (const v of VELDEN) {
      if (v !== 'waarde' && !vraag.tijden) continue;
      const m = p[v];
      const b = m === null ? undefined : tweelingBand(v, m);
      if (b) antwoord[v] = b;
    }
    if (!antwoord.waarde) throw new Error(`${vraag.id}: het model geeft bij de tweeling geen bruikbaar antwoord (${p.opmerking ?? p.waarde})`);
    return { vraag, herkomst_vraag, herkomst_antwoord: 'tweeling', antwoord };
  });
  return { casus, vastgelegd_op, placeholder: true, uitleg, tweeling: { x, waarden: inst }, doelen };
}

export function schrijfbaar(x: unknown): string {
  return `${JSON.stringify(exact(x), null, 1)}\n`;
}

/** Exact JSON (numbers that JSON cannot hold are tagged) back to numbers. */
function terug(x: unknown): unknown {
  if (Array.isArray(x)) return x.map(terug);
  if (x && typeof x === 'object') {
    const o = x as Record<string, unknown>;
    if ('$getal' in o && Object.keys(o).length === 1) return o.$getal === '-0' ? -0 : Number(o.$getal);
    return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, terug(v)]));
  }
  return x;
}

export function leesVoorstel(casus: string, pad: URL = voorstelPad(casus)): Voorstel {
  return terug(JSON.parse(readFileSync(pad, 'utf8'))) as Voorstel;
}

// ---- Report (A7) ----

/** Above the threshold only "more than" holds: the number itself moves with the step (tweede tegenlezing T7). */
const sdTekst = (sd: number) => (sd <= TE_BEPALEN_SD ? fmt(sd, 2) : `> ${TE_BEPALEN_SD}`);
const fmt = (x: number | null, d = 3) => (x === null ? '–' : Number.isFinite(x) ? Number(x.toPrecision(d)).toString() : x > 0 ? '∞' : '−∞');

export function rapport(voorstellen: Voorstel[]): string {
  const r: string[] = [];
  r.push('# Afstelscript: voorstellen per proefcasus (ronde 6b-A.6)');
  r.push('');
  r.push('> Gegenereerd door `scripts/dev/r6bA6_afstellen.ts` uit `docs/kalibratie/afstel/voorstel-*.json`; niet met de hand');
  r.push('> bewerken. **Placeholder.** Het script past op eigen of tweelingdoelen binnen placeholderbereiken: geen klinische');
  r.push('> waarheid. Het verandert niets aan model, register of casussen; een voorstel toepassen is een eigen stap met review.');
  r.push('');
  r.push('Maat: z = (model − typisch) / (hoog − laag), zonder laag en hoog de helft van het typische antwoord (A118); begint na');
  r.push(`en maximaal na, en een antwoord in minuten, met een breedte van minstens ${TIJD_BREEDTE_MIN} minuut (A436). Gezocht wordt het minimum van de som van z² over de`);
  r.push('kalibratiedoelen, binnen het registerbereik van de waarden die 6b-A.4 voor de casus koos. Toetsdoelen tellen niet mee.');
  r.push(`Te bepalen: de standaardafwijking (in delen van het bereik) is hooguit ${TE_BEPALEN_SD}, als elk antwoord op één`);
  r.push('bandbreedte na bekend is; samenhang tussen waarden telt mee. **Dat hangt af van de breedte van de doelen.** De');
  r.push(`tweelingdoelen hebben een smalle band (±${TWEELING_MARGE * 100} % van het antwoord, breedte ${TWEELING_MARGE * 200} %). Echte antwoorden zijn breder: de`);
  r.push('kolom "bij A118" geeft hetzelfde oordeel als elk antwoord de breedte van A118 had (de helft van het typische antwoord);');
  r.push('daar ligt minder vast. Zo\'n oordeel is een lineaire benadering rond de oplossing (A433).');
  for (const v of voorstellen) {
    r.push('');
    r.push(`## ${v.casus}`);
    r.push('');
    r.push(`Kosten (som z²) ${fmt(v.beste.kosten)}; ${v.evaluaties} evaluaties, waarvan ${v.afgewezen} afgewezen (geweigerd of ongeldig); rekentijd ${v.rekentijd_s} s. Engine ${v.model.engine_version}, commit ${v.commit.slice(0, 7)}.`);
    const stops = v.zoekruns.map((z, k) => `start ${k + 1}: ${z.gestopt === 'budget' ? `**budget op** (${z.evaluaties} evaluaties, niet geconvergeerd)` : `geconvergeerd (${z.gestopt}, ${z.evaluaties} evaluaties)`}, kosten ${fmt(z.kosten)}`);
    r.push('');
    r.push(`Zoeker: ${stops.join('; ')}. Langs een richting die de doelen niet vastleggen, drijft de zoeker; daar zegt het gevonden punt niets.`);
    r.push('');
    r.push('| Waarde | Bereik | Register | Gevonden | sd (samen) | sd (alleen) | Te bepalen | Waarom niet | Te bepalen bij A118 (sd) | Tweeling: waar | Teruggevonden |');
    r.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
    v.zoekruimte.forEach((z, i) => {
      const b = v.bepaalbaarheid[i] as Bepaalbaarheid;
      const w = v.beste.waarden[i]?.value ?? null;
      const tw = v.tweeling?.per_waarde[i];
      const waar = tw ? fmt(z.bereik[0] + tw.waar * (z.bereik[1] - z.bereik[0])) : '–';
      const terugv = tw ? (tw.teruggevonden === null ? 'n.v.t.' : tw.teruggevonden ? `ja (${fmt(tw.verschil, 2)})` : `**nee** (${fmt(tw.verschil, 2)})`) : '–';
      const a = v.bij_a118.bepaalbaarheid[i] as Bepaalbaarheid;
      r.push(`| \`${z.id}\` | ${fmt(z.bereik[0])}–${fmt(z.bereik[1])} | ${fmt(z.register)} | ${fmt(w)} | ${sdTekst(b.sd)} | ${sdTekst(b.sd_alleen)} | ${b.te_bepalen ? 'ja' : 'nee'} | ${b.reden ?? ''} | ${a.te_bepalen ? 'ja' : 'nee'} (${sdTekst(a.sd)}) | ${waar} | ${terugv} |`);
    });
    r.push('');
    if (v.richtingen.length) {
      r.push('Combinaties die de doelen wel vastleggen (sd ≤ ' + TE_BEPALEN_SD + '; gewichten per waarde, in delen van het bereik):');
      r.push('');
      v.richtingen.forEach((ri, k) => {
        const tw = v.tweeling?.per_richting[k];
        const termen = Object.entries(ri.gewichten).filter(([, g]) => Math.abs(g) >= RICHTING_TOON).map(([id, g]) => `${fmt(g, 2)} × \`${id}\``).join(' + ');
        r.push(`- sd ${fmt(ri.sd, 2)}: ${termen}${tw ? `; tweeling ${tw.teruggevonden ? 'teruggevonden' : '**niet teruggevonden**'} (${fmt(tw.verschil, 2)})` : ''}`);
      });
    } else r.push('Geen enkele combinatie van waarden ligt met deze doelen vast.');
    r.push('');
    r.push(`Bij de breedte van A118: ${v.bij_a118.richtingen.length ? `${v.bij_a118.richtingen.length} combinatie(s) vast (sd ${v.bij_a118.richtingen.map((x) => fmt(x.sd, 2)).join(', ')})` : 'geen enkele combinatie vast'}.`);
    r.push('');
    r.push('| Doel | Split | Antwoord | Model | Typisch | z | Tussen laag en hoog |');
    r.push('| --- | --- | --- | --- | --- | --- | --- |');
    for (const d of v.doelen) r.push(`| ${d.id} | ${d.split} | ${d.veld} | ${fmt(d.model)} | ${fmt(d.typisch)} | ${fmt(d.z, 2)} | ${d.binnen === null ? '–' : d.binnen ? 'ja' : 'nee'} |`);
    const toets = v.doelen.filter((d) => d.split === 'toets' && d.binnen !== null);
    r.push('');
    r.push(`Toets (achteraf, niet in de zoektocht): ${toets.filter((d) => d.binnen).length} van ${toets.length} antwoorden tussen laag en hoog.`);
    r.push(v.niet_glad.length ? `**Niet glad** (J hangt af van de stap; de standaardafwijkingen zijn hier niet betrouwbaar): ${v.niet_glad.join(', ')}.` : 'Alle kalibratieantwoorden zijn glad rond de oplossing (J bij de halve stap gelijk binnen de marge).');
  }
  r.push('');
  return r.join('\n');
}
