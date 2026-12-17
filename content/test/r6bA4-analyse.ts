// Round 6b-A.4: sensitivity analysis per case. Which register values decide the course of each case, within their
// register range? Three steps (docs/rondes/ronde-6b-A.md, 6b-A.4):
//   1. screening: every register value with a range, alone, at its lower and upper bound, standard patient;
//   2. confirmation: the candidates over the 13 fixed patient numbers of round 6;
//   3. joint draws: do the chosen few explain the course when all candidates vary together (R²)?
// The analysis only runs the model; it changes nothing in it. Everything here is analysis, not physiology: the
// thresholds below are reporting choices fixed in the criteria (S1, S5–S7), not clinical numbers.
import { readFileSync } from 'node:fs';
import { REGISTER_FILES } from '@dsim/parameters';
import { ENGINE_VERSION, Rng, deriveSeed } from '@dsim/physio-engine';
import { ScenarioRunner, getVariable, scaleSeverity, type Condition, type RunnerAction, type Scenario } from '@dsim/scenario';
import kalibratieR6 from '../kalibratie/R6-vragen.json';
import kalibratieR6v3 from '../kalibratie/R6-vragen-v3.json';
import { RUN_SCRIPTS, SCENARIOS } from '../index';
import { VARIANTS } from './r6bA1-runs';
import { exact, sha256Exact } from '../../packages/physio-engine/test/exact';

/** S1: moments (s) at which B1 samples the first core variable of an untreated run (5, 10 and 15 minutes). */
export const MEETMOMENTEN_S = [300, 600, 900];
/** S5–S7: an effect of at least this fraction counts as deciding the course. */
export const DREMPEL = 0.1;
/** S5: a value also decides the course when the outcome tips in at least this many of the 13 patients. */
export const KANTEL_MIN = 3;
/** Step 2: at most this many candidates per case (the case's own variation list always comes along). */
export const MAX_KANDIDATEN = 25;
/** S7: at most this many chosen values per case. */
export const MAX_GEKOZEN = 6;
/** S6: the chosen few explain at least this share of the variance of each measure. */
export const R2_MIN = 0.7;
/** S6: joint draws per case. */
export const N_TREKKINGEN = 200;
/** S5: the patient numbers (0 = the standard patient and the 12 fixed numbers of round 6). */
export const VARIANTEN = VARIANTS;
/** The severity of the course (round 6, `variability.course`): not a register value, but it sets the timeline. */
export const ERNST = 'ernst';
/** Structural: an unreadable variable counts as a fully unmet condition (relative shortfall 1). */
const ONBEKEND_TEKORT = 1;
/**
 * Review R6b-A.4 B2: pairs (critical, adequate) for which the model is only defined with critical < adequate: the
 * deficit is 0 at the adequate level and 1 at the critical level (`coagDeficit`). A combination that breaks this is not
 * a model the analysis can measure; it is counted apart and never run.
 */
export const ORDENINGEN: readonly (readonly [string, string])[] = [
  ['coag.fib_crit', 'coag.fib_adequate'],
  ['coag.plt_crit', 'coag.plt_adequate'],
  ['coag.factor_crit', 'coag.factor_adequate'],
];

export const RESULTAAT_PAD = new URL('../../docs/kalibratie/R6bA4-gevoeligheid.json', import.meta.url);

export type Spel = 'geen' | 'goed';
export interface Uitkomst {
  /** B1: the first core variable, averaged over MEETMOMENTEN_S (after the run ended: its last value). */
  b1: number;
  /** B2: the mean relative shortfall from all core conditions over the time limit of the case. */
  b2: number;
  /** B3: how the run ended. */
  afloop: string;
  /** When the run ended (s). */
  t: number;
}
export interface Paar { geen: Uitkomst; goed: Uitkomst }
export interface Instelling { id: string; value: number }
/**
 * One bound of one value: the outcome, or why there is none. `fout`: the model refused the value (it threw).
 * `ongeldig`: the combination breaks a validity rule of the model (ORDENINGEN) and is not run (review R6b-A.4 B2).
 */
export interface Kant { geen?: Uitkomst; goed?: Uitkomst; fout?: string; ongeldig?: string }
export interface ScreeningRij {
  waarde: number;
  bereik: [number, number];
  gemeten: boolean;
  lo: Kant;
  hi: Kant;
  /**
   * Largest relative shift over the bounds that gave an outcome (review R6b-A.4 B1: a refused or invalid bound does
   * not hide the effect at the other one). 0 when neither bound gave an outcome; see `lo` and `hi`.
   */
  effect: number;
  kantelt: boolean;
  /** How many bounds gave an outcome (0, 1 or 2). */
  vergelijkingen: number;
}
export interface Bevestiging {
  /**
   * Per patient: the effect over the bounds that gave an outcome, and why a bound gave none. `vergelijkingen` counts the
   * bounds that gave an outcome; a patient without any does not count in the median (review R6b-A.4 B1).
   */
  per_variant: { variant: number; effect: number; kantelt: boolean; vergelijkingen: number; fout?: string; ongeldig?: string }[];
  mediaan_effect: number;
  kantelingen: number;
  /** Ranking weight: the median over the patients of the effect, where a tipping outcome counts as at least 1. */
  gewicht: number;
  bepalend: boolean;
}
export type Soort = 'modelwaarde' | 'proces- of teamtijd' | 'geldigheidsgrens' | 'meting of weergave' | 'ernst van het beloop';
export interface Gekozen {
  id: string;
  soort: Soort;
  mediaan_effect: number;
  kantelingen: number;
  gewicht: number;
  bereik: [number, number];
  lager: string;
  hoger: string;
}
export interface Samenspel {
  ids: string[];
  /** Draws that gave an outcome (the R² is over these). */
  trekkingen: number;
  /** Draws the model refused (it threw). */
  geweigerd: number;
  /** Draws that break a validity rule of the model (ORDENINGEN); not run, not in the R² (review R6b-A.4 B2). */
  ongeldig: number;
  r2_b1: number;
  r2_b2: number;
  /** The same fit on all candidates: a low R² here too means the course is not linear in these values. */
  r2_alle_b1: number;
  r2_alle_b2: number;
  /**
   * Review R6b-A.4 B4: the end of the run is a measure of the selection too (T1/T2), so its R² on the chosen values is
   * reported next to B1 and B2. It does not enter `klein_aantal`, which is the rule of S6 for B1 and B2.
   */
  r2_t_geen: number;
  r2_t_goed: number;
  /**
   * Tegenlezing T4 (PR #53): whether the end time varies over the draws at all. Without spread the R² is 1 by
   * convention, with nothing to explain; the report then says so instead of showing 1.
   */
  spreiding_t: { geen: boolean; goed: boolean };
  /** How the good-play runs of the draws ended: outcome → count. */
  afloop_goed: Record<string, number>;
  /** S6: the chosen values explain at least R2_MIN of B1 and of B2 (not of the end time). */
  klein_aantal: boolean;
}
export interface CasusResultaat {
  meetmaten: { kern: Condition[]; b1_variabele: string; momenten_s: number[] };
  referentie: Paar;
  screening: Record<string, ScreeningRij>;
  kandidaten: string[];
  bevestiging: Record<string, Bevestiging>;
  gekozen: Gekozen[];
  samenspel: Samenspel;
}
export interface ModelVingerafdruk { engine_version: string; scenarios: Record<string, string>; register: string; voorbeeldruns: string; vragenlijst: string }
export interface Resultaat {
  beschrijving: string;
  commit: string;
  model: ModelVingerafdruk;
  casussen: Record<string, CasusResultaat>;
}

/** The core conditions of a case: the conditions under which the case itself calls the patient stable. */
export function kernvoorwaarden(s: Scenario): Condition[] {
  return s.end_conditions.stabilized.all;
}

/** Sum over the conditions of the relative distance to each threshold; 0 where a condition holds. */
export function tekort(conds: Condition[], values: Record<string, number>): number {
  let sum = 0;
  for (const c of conds) {
    const v = values[c.variable];
    if (v === undefined || !Number.isFinite(v)) {
      sum += ONBEKEND_TEKORT;
      continue;
    }
    const below = c.op === '>=' || c.op === '>';
    const d = below ? c.value - v : v - c.value;
    if (d > 0) sum += d / Math.abs(c.value);
  }
  return sum;
}

/**
 * A starting value measured at the bed: set by the patient description and marked measurable in the register. The
 * clinician reads it from the case; it is no calibration target.
 */
export function gemeten(s: Scenario, id: string): boolean {
  if (!(id in s.patient.baseline)) return false;
  return new ScenarioRunner(s).params.info[id]?.measurable === true;
}

/** Who can answer a question about this value. */
export function soortVan(id: string): Soort {
  if (id === ERNST) return 'ernst van het beloop';
  const g = id.split('.')[0] ?? '';
  if (g === 'safety') return 'geldigheidsgrens';
  if (['order', 'team', 'reexpl', 'resternotomy'].includes(g)) return 'proces- of teamtijd';
  if (['alarm', 'mon', 'lab', 'echo', 'interp', 'exam'].includes(g)) return 'meting of weergave';
  return 'modelwaarde';
}

/**
 * A copy of the case with some values set. A value the patient description sets (a measured starting value) is set
 * there, any other in the profile overrides. With `vast`, a value from the variation list keeps exactly its set
 * value in a patient variant (its spread becomes 0; the draws of the others stay the same), and the severity of the
 * course is not drawn when ERNST is set.
 */
export function casusMet(base: Scenario, inst: Instelling[], vast = false): Scenario {
  const s = structuredClone(base);
  for (const { id, value } of inst) {
    if (id === ERNST) {
      const course = s.variability.course;
      if (!course) throw new Error(`${s.id}: geen ernst van het beloop`);
      for (const ev of s.timeline) {
        if (!course.events.includes(ev.id)) continue;
        ev.actions = ev.actions.map((a) => (a.type === 'perturb' ? { ...a, value: scaleSeverity(a.target, a.value, value) } : a));
      }
      if (vast) course.spread = 0;
      continue;
    }
    if (id in s.patient.baseline) (s.patient.baseline as Record<string, number>)[id] = value;
    else (s.population_profile.parameter_overrides as Record<string, number>)[id] = value;
    if (vast) for (const x of s.variability.sample) if (x.id === id) x.spread = 0;
  }
  return s;
}

/**
 * Why this combination breaks a validity rule (ORDENINGEN), or undefined. Only pairs of which the combination sets a
 * value are checked, with the values the runner resolves for this patient (a drawn partner counts too). A pair that
 * is already equal at the register values (fibrinogen in the infant profile) is a finding of its own, in the report,
 * and does not make every other variation invalid.
 */
export function ongeldig(base: Scenario, inst: Instelling[], variant = 0, vast = false): string | undefined {
  const ids = new Set(inst.map((x) => x.id));
  const paren = ORDENINGEN.filter(([a, b]) => ids.has(a) || ids.has(b));
  if (!paren.length) return undefined;
  const values = new ScenarioRunner(casusMet(base, inst, vast), { variant }).params.values;
  for (const [crit, adeq] of paren) {
    const c = values[crit];
    const a = values[adeq];
    if (c === undefined || a === undefined) continue;
    if (!(c < a)) return `${crit} (${c}) niet onder ${adeq} (${a})`;
  }
  return undefined;
}

function acties(s: Scenario, spel: Spel): { t: number; action: RunnerAction }[] {
  if (spel === 'geen') return [];
  const r = RUN_SCRIPTS.find((x) => x.id === `${s.id}-goed`);
  if (!r) throw new Error(`geen goede voorbeeldrun voor ${s.id}`);
  return r.actions;
}

/** Play one run (the same loop as the baseline) and measure B1, B2 and B3. */
export function speel(base: Scenario, spel: Spel, variant: number, inst: Instelling[] = [], vast = false): Uitkomst {
  const s = inst.length ? casusMet(base, inst, vast) : base;
  const acts = acties(s, spel);
  const kern = kernvoorwaarden(s);
  const first = kern[0];
  if (!first) throw new Error(`${s.id}: geen stabilisatievoorwaarde`);
  const r = new ScenarioRunner(s, { variant });
  const horizon = s.end_conditions.time_limit_s;
  const max = horizon + 3600;
  const samples: number[] = [];
  let next = 0;
  let area = 0;
  let last = 0;
  const lees = () => {
    const values: Record<string, number> = {};
    for (const c of kern) values[c.variable] = getVariable(r.snap, r.display, c.variable);
    return values;
  };
  while (r.status === 'running' && r.t < max) {
    for (const a of acts) if (Math.abs(a.t - r.t) < r.runlog.dt / 2) r.act(a.action);
    r.step();
    const values = lees();
    last = tekort(kern, values);
    if (r.t <= horizon) area += last * r.runlog.dt;
    while (next < MEETMOMENTEN_S.length && r.t >= (MEETMOMENTEN_S[next] as number)) {
      samples.push(values[first.variable] as number);
      next++;
    }
  }
  const end = getVariable(r.snap, r.display, first.variable);
  while (samples.length < MEETMOMENTEN_S.length) samples.push(end);
  // After the end of the run up to the time limit: no shortfall once stable, otherwise the last one.
  if (r.t < horizon && r.status !== 'gestabiliseerd') area += last * (horizon - r.t);
  const b1 = samples.reduce((a, b) => a + b, 0) / samples.length;
  return { b1, b2: area / horizon, afloop: r.status, t: r.t };
}

function rel(x: number, ref: number): number {
  if (x === ref) return 0;
  if (ref === 0 || !Number.isFinite(x) || !Number.isFinite(ref)) return Number.POSITIVE_INFINITY;
  return Math.abs(x - ref) / Math.abs(ref);
}

/**
 * Effect of a change: the largest relative shift of B1 (untreated), of B2 (good play), or of the end of either run
 * (when the untreated patient dies, when good play stabilises), and whether the outcome tips. The shift of B2 is
 * scaled by the untreated B2 of the same patient: with good play B2 can be close to 0, and a fraction of almost nothing
 * would make any change look large. The end times make the outcome continuous (tegenlezing T1, T2): a delay that
 * makes good play stabilise much later, or the untreated patient die much later, counts by how much it moves.
 */
export function effect(ref: Paar, x: Paar): { effect: number; kantelt: boolean } {
  const b2 = x.goed.b2 === ref.goed.b2 ? 0 : ref.geen.b2 > 0 ? Math.abs(x.goed.b2 - ref.goed.b2) / ref.geen.b2 : Number.POSITIVE_INFINITY;
  // Without treatment, another outcome only counts when the end also moves: an arrest that starts just before or just
  // after the time limit ("overleden" against "tijd verstreken") is the edge of the clock, not another course.
  const geenKantelt = x.geen.afloop !== ref.geen.afloop && rel(x.geen.t, ref.geen.t) >= DREMPEL;
  return {
    effect: Math.max(rel(x.geen.b1, ref.geen.b1), b2, rel(x.geen.t, ref.geen.t), rel(x.goed.t, ref.goed.t)),
    kantelt: geenKantelt || x.goed.afloop !== ref.goed.afloop,
  };
}

function paar(s: Scenario, variant: number, inst: Instelling[], vast = false): Paar {
  return { geen: speel(s, 'geen', variant, inst, vast), goed: speel(s, 'goed', variant, inst, vast) };
}

/** True for a value from an OK-track register (or, mv, naald): the IC analysis may contain them, but must not depend on them. */
export function isOkWaarde(s: Scenario, id: string): boolean {
  const g = new ScenarioRunner(s).params.info[id]?.group;
  return g !== undefined && OK_REGISTER_GROEPEN.includes(g);
}

/** True for a value the IC analysis does not depend on: an OK value or a value of the shift (round 15.2). */
export function isBuitenAnalyse(s: Scenario, id: string): boolean {
  const g = new ScenarioRunner(s).params.info[id]?.group;
  return g !== undefined && BUITEN_ANALYSE_GROEPEN.includes(g);
}

/** The values the screening shifts: every resolved register value with a range, and the severity of the course. */
export function screeningIds(s: Scenario): string[] {
  const info = new ScenarioRunner(s).params.info;
  const ids = Object.keys(info).filter((k) => (info[k]?.range_high as number) > (info[k]?.range_low as number));
  if (s.variability.course) ids.push(ERNST);
  return ids;
}

function bereikVan(s: Scenario, id: string): { waarde: number; bereik: [number, number] } {
  if (id === ERNST) {
    const sp = s.variability.course?.spread ?? 0;
    return { waarde: 1, bereik: [1 - sp, 1 + sp] };
  }
  const i = new ScenarioRunner(s).params.info[id];
  if (!i) throw new Error(`${s.id}: onbekende waarde ${id}`);
  return { waarde: i.value, bereik: [i.range_low, i.range_high] };
}

/** Step 1 for one value. */
export function screenRij(s: Scenario, ref: Paar, id: string): ScreeningRij {
  const { waarde, bereik } = bereikVan(s, id);
  const kant = (v: number): Kant => {
    const reden = ongeldig(s, [{ id, value: v }]);
    if (reden) return { ongeldig: reden };
    try {
      return paar(s, 0, [{ id, value: v }]);
    } catch (e) {
      return { fout: e instanceof Error ? e.message : String(e) };
    }
  };
  const lo = kant(bereik[0]);
  const hi = kant(bereik[1]);
  return { waarde, bereik, gemeten: gemeten(s, id), lo, hi, ...kantenEffect(ref, [lo, hi]) };
}

/**
 * Effect over the bounds that gave an outcome (review R6b-A.4 B1). A refused or invalid bound is kept in its `Kant`
 * and does not count; before, it set the effect to Infinity and the candidate filter dropped the whole row.
 */
export function kantenEffect(ref: Paar, kanten: Kant[]): { effect: number; kantelt: boolean; vergelijkingen: number } {
  let eff = 0;
  let kantelt = false;
  let vergelijkingen = 0;
  for (const k of kanten) {
    if (k.fout || k.ongeldig || !k.geen || !k.goed) continue;
    const e = effect(ref, { geen: k.geen, goed: k.goed });
    eff = Math.max(eff, e.effect);
    kantelt ||= e.kantelt;
    vergelijkingen++;
  }
  return { effect: eff, kantelt, vergelijkingen };
}

/** Candidates for step 2: deciding in the screening (not measured, no failure), plus the case's variation list. */
export function kandidaten(s: Scenario, screening: Record<string, ScreeningRij>): string[] {
  const eigen = s.variability.sample.map((x) => x.id).filter((id) => !gemeten(s, id));
  const sterk = Object.entries(screening)
    .filter(([id, r]) => !r.gemeten && !eigen.includes(id) && Number.isFinite(r.effect) && (r.effect >= DREMPEL || r.kantelt))
    .sort(([a, x], [b, y]) => Number(y.kantelt) - Number(x.kantelt) || y.effect - x.effect || a.localeCompare(b))
    .map(([id]) => id);
  return [...eigen, ...sterk].slice(0, Math.max(MAX_KANDIDATEN, eigen.length));
}

function mediaan(xs: number[]): number {
  const a = [...xs].sort((x, y) => x - y);
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? (a[m] as number) : ((a[m - 1] as number) + (a[m] as number)) / 2;
}

/** Step 2 for one candidate: both bounds in each of the 13 patients, against that patient without the change. */
export function bevestig(s: Scenario, id: string, refs: Map<number, Paar>): Bevestiging {
  const { bereik } = bereikVan(s, id);
  const per_variant: Bevestiging['per_variant'] = [];
  for (const variant of VARIANTEN) {
    const ref = refs.get(variant);
    if (!ref) throw new Error(`${s.id}: geen referentie voor patiënt ${variant}`);
    const kanten: Kant[] = bereik.map((v) => {
      const inst = [{ id, value: v }];
      const reden = ongeldig(s, inst, variant, true);
      if (reden) return { ongeldig: reden };
      try {
        return paar(s, variant, inst, true);
      } catch (e) {
        return { fout: e instanceof Error ? e.message : String(e) };
      }
    });
    const { effect: eff, kantelt, vergelijkingen } = kantenEffect(ref, kanten);
    const fout = kanten.find((k) => k.fout)?.fout;
    const reden = kanten.find((k) => k.ongeldig)?.ongeldig;
    per_variant.push({ variant, effect: eff, kantelt, vergelijkingen, ...(fout ? { fout } : {}), ...(reden ? { ongeldig: reden } : {}) });
  }
  return bevestigingUit(per_variant);
}

/**
 * Median effect, tipping count and weight from the patients that gave at least one outcome (review R6b-A.4 B1). A
 * patient where both bounds were refused or invalid has no comparison and does not count; with none at all, nothing
 * is confirmed.
 */
export function bevestigingUit(per_variant: Bevestiging['per_variant']): Bevestiging {
  const geldig = per_variant.filter((p) => p.vergelijkingen > 0);
  if (!geldig.length) return { per_variant, mediaan_effect: 0, kantelingen: 0, gewicht: 0, bepalend: false };
  const mediaan_effect = mediaan(geldig.map((p) => p.effect));
  const kantelingen = geldig.filter((p) => p.kantelt).length;
  const gewicht = mediaan(geldig.map((p) => (p.kantelt ? Math.max(1, p.effect) : p.effect)));
  return { per_variant, mediaan_effect, kantelingen, gewicht, bepalend: mediaan_effect >= DREMPEL || kantelingen >= KANTEL_MIN };
}

/** R² of an ordinary least-squares fit with intercept. A measure without variance has nothing to explain: R² = 1. */
export function regressieR2(x: number[][], y: number[]): number {
  const n = y.length;
  const my = y.reduce((a, b) => a + b, 0) / n;
  const sst = y.reduce((a, b) => a + (b - my) ** 2, 0);
  if (sst === 0) return 1;
  const p = (x[0]?.length ?? 0) + 1;
  const row = (i: number) => [1, ...(x[i] as number[])];
  // Normal equations (X'X) b = X'y, solved by Gaussian elimination with partial pivoting.
  const a: number[][] = Array.from({ length: p }, () => new Array<number>(p + 1).fill(0));
  for (let i = 0; i < n; i++) {
    const r = row(i);
    for (let j = 0; j < p; j++) {
      for (let k = 0; k < p; k++) (a[j] as number[])[k] = ((a[j] as number[])[k] as number) + (r[j] as number) * (r[k] as number);
      (a[j] as number[])[p] = ((a[j] as number[])[p] as number) + (r[j] as number) * (y[i] as number);
    }
  }
  for (let c = 0; c < p; c++) {
    let piv = c;
    for (let r = c + 1; r < p; r++) if (Math.abs((a[r] as number[])[c] as number) > Math.abs((a[piv] as number[])[c] as number)) piv = r;
    [a[c], a[piv]] = [a[piv] as number[], a[c] as number[]];
    const d = (a[c] as number[])[c] as number;
    if (d === 0) continue; // a column without variance: no contribution
    for (let r = 0; r < p; r++) {
      if (r === c) continue;
      const f = ((a[r] as number[])[c] as number) / d;
      for (let k = c; k <= p; k++) (a[r] as number[])[k] = ((a[r] as number[])[k] as number) - f * ((a[c] as number[])[k] as number);
    }
  }
  const b = a.map((r, i) => ((r[i] as number) === 0 ? 0 : (r[p] as number) / (r[i] as number)));
  let sse = 0;
  for (let i = 0; i < n; i++) {
    const r = row(i);
    const fit = r.reduce((acc, v, j) => acc + v * (b[j] as number), 0);
    sse += ((y[i] as number) - fit) ** 2;
  }
  return 1 - sse / sst;
}

/** Step 3: joint draws of all candidates; how much of B1 and B2 do the chosen few explain? */
/** The joint draws of step 3, in order (the same seed for every run of the analysis). */
/** The joint draws of a case; `n` fewer than N_TREKKINGEN only in tests (the first n of the same sequence). */
export function trekkingen(s: Scenario, kand: string[], n = N_TREKKINGEN): Instelling[][] {
  const rng = new Rng(deriveSeed(s.variability.seed, `r6bA4:${s.id}`));
  const ranges = new Map(kand.map((id) => [id, bereikVan(s, id).bereik]));
  return Array.from({ length: n }, () => kand.map((id) => {
    const [lo, hi] = ranges.get(id) as [number, number];
    return { id, value: lo + rng.uniform() * (hi - lo) };
  }));
}

/** The joint draws of one case, one draw per step (so a long run can give way to the event loop between draws). */
function* samenspelStappen(s: Scenario, kand: string[], gekozen: string[], n: number): Generator<void, Samenspel> {
  const ranges = new Map(kand.map((id) => [id, bereikVan(s, id).bereik]));
  const xs: number[][] = [];
  const alle: number[][] = [];
  const b1: number[] = [];
  const b2: number[] = [];
  const tGeen: number[] = [];
  const tGoed: number[] = [];
  const afloop_goed: Record<string, number> = {};
  let geweigerd = 0;
  let nOngeldig = 0;
  for (const inst of trekkingen(s, kand, n)) {
    yield;
    if (ongeldig(s, inst)) {
      nOngeldig++;
      continue;
    }
    try {
      const p = paar(s, 0, inst);
      const z = gekozen.map((id) => {
        const [lo, hi] = ranges.get(id) as [number, number];
        return ((inst.find((x) => x.id === id) as Instelling).value - lo) / (hi - lo);
      });
      xs.push(z);
      alle.push(kand.map((id) => {
        const [lo, hi] = ranges.get(id) as [number, number];
        return ((inst.find((x) => x.id === id) as Instelling).value - lo) / (hi - lo);
      }));
      b1.push(p.geen.b1);
      b2.push(p.goed.b2);
      tGeen.push(p.geen.t);
      tGoed.push(p.goed.t);
      afloop_goed[p.goed.afloop] = (afloop_goed[p.goed.afloop] ?? 0) + 1;
    } catch {
      geweigerd++;
    }
  }
  const r2_b1 = regressieR2(xs, b1);
  const r2_b2 = regressieR2(xs, b2);
  return {
    ids: gekozen, trekkingen: xs.length, geweigerd, ongeldig: nOngeldig, r2_b1, r2_b2, r2_alle_b1: regressieR2(alle, b1), r2_alle_b2: regressieR2(alle, b2),
    r2_t_geen: regressieR2(xs, tGeen), r2_t_goed: regressieR2(xs, tGoed), spreiding_t: { geen: new Set(tGeen).size > 1, goed: new Set(tGoed).size > 1 }, afloop_goed, klein_aantal: Math.min(r2_b1, r2_b2) >= R2_MIN,
  };
}

export function samenspel(s: Scenario, kand: string[], gekozen: string[], n = N_TREKKINGEN): Samenspel {
  const g = samenspelStappen(s, kand, gekozen, n);
  for (let r = g.next(); ; r = g.next()) if (r.done) return r.value;
}

/** Longest stretch (ms) the async variant computes without giving way: well under the test runner's 60 s RPC limit. */
const GEEF_RUIMTE_MS = 1000;

/**
 * The same computation as `samenspel`, giving way to the event loop at least every GEEF_RUIMTE_MS. A single test that
 * computes for more than 60 s without a pause makes the test runner's worker miss its RPC deadline (CI of #59).
 */
export async function samenspelAsync(s: Scenario, kand: string[], gekozen: string[], n = N_TREKKINGEN): Promise<Samenspel> {
  const g = samenspelStappen(s, kand, gekozen, n);
  let sinds = performance.now();
  for (let r = g.next(); ; r = g.next()) {
    if (r.done) return r.value;
    if (performance.now() - sinds > GEEF_RUIMTE_MS) {
      await new Promise((klaar) => setImmediate(klaar));
      sinds = performance.now();
    }
  }
}

function pct(x: number): string {
  if (!Number.isFinite(x)) return 'n.v.t.';
  const v = x * 100;
  return `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(0)} %`;
}
function getal(x: number): string {
  return String(Number(x.toPrecision(3))).replace('.', ',');
}

/** What a bound does to the course, in words, from the screening of the standard patient. */
function inWoorden(s: Scenario, ref: Paar, k: Kant): string {
  if (k.fout) return `het model weigert deze waarde (${k.fout})`;
  if (k.ongeldig) return `ongeldige combinatie, niet gedraaid (${k.ongeldig})`;
  if (!k.geen || !k.goed) return 'geen uitkomst';
  const v = kernvoorwaarden(s)[0]?.variable ?? '?';
  const delen = [`${v} zonder behandeling ${pct((k.geen.b1 - ref.geen.b1) / Math.abs(ref.geen.b1))}`, `afstand tot stabiel bij goed spel ${pct((k.goed.b2 - ref.goed.b2) / ref.geen.b2)} (van de afstand zonder behandeling)`];
  if (k.geen.t !== ref.geen.t) delen.push(`einde zonder behandeling ${k.geen.t} s in plaats van ${ref.geen.t} s`);
  if (k.goed.t !== ref.goed.t) delen.push(`einde met goed spel ${k.goed.t} s in plaats van ${ref.goed.t} s`);
  if (k.geen.afloop !== ref.geen.afloop) delen.push(`zonder behandeling: ${k.geen.afloop} in plaats van ${ref.geen.afloop}`);
  if (k.goed.afloop !== ref.goed.afloop) delen.push(`goed spel: ${k.goed.afloop} in plaats van ${ref.goed.afloop}`);
  return delen.join('; ');
}

/** The chosen few (S7), from the confirmation: deciding, not measured, ranked by weight. */
export function kies(s: Scenario, referentie: Paar, screening: Record<string, ScreeningRij>, bevestiging: Record<string, Bevestiging>): Gekozen[] {
  return Object.entries(bevestiging)
    .filter(([id, b]) => b.bepalend && !gemeten(s, id))
    .sort(([a, x], [b, y]) => y.gewicht - x.gewicht || y.kantelingen - x.kantelingen || a.localeCompare(b))
    .slice(0, MAX_GEKOZEN)
    .map(([id, b]) => {
      const r = screening[id] as ScreeningRij;
      return { id, soort: soortVan(id), mediaan_effect: b.mediaan_effect, kantelingen: b.kantelingen, gewicht: b.gewicht, bereik: r.bereik, lager: inWoorden(s, referentie, r.lo), hoger: inWoorden(s, referentie, r.hi) };
    });
}

/** The whole analysis of one case. `log` reports progress. */
export function analyseer(s: Scenario, log: (m: string) => void = () => {}): CasusResultaat {
  const referentie = paar(s, 0, []);
  const screening: Record<string, ScreeningRij> = {};
  const ids = screeningIds(s);
  ids.forEach((id, i) => {
    screening[id] = screenRij(s, referentie, id);
    if ((i + 1) % 100 === 0) log(`${s.id}: screening ${i + 1}/${ids.length}`);
  });
  const kand = kandidaten(s, screening);
  const refs = new Map<number, Paar>();
  for (const v of VARIANTEN) refs.set(v, paar(s, v, []));
  const bevestiging: Record<string, Bevestiging> = {};
  for (const id of kand) bevestiging[id] = bevestig(s, id, refs);
  log(`${s.id}: bevestiging van ${kand.length} kandidaten klaar`);
  const gekozen = kies(s, referentie, screening, bevestiging);
  const sp = samenspel(s, kand, gekozen.map((g) => g.id));
  log(`${s.id}: samenspel klaar (R² ${sp.r2_b1.toFixed(2)} / ${sp.r2_b2.toFixed(2)})`);
  const first = kernvoorwaarden(s)[0] as Condition;
  return {
    meetmaten: { kern: kernvoorwaarden(s), b1_variabele: first.variable, momenten_s: MEETMOMENTEN_S },
    referentie, screening, kandidaten: kand, bevestiging, gekozen, samenspel: sp,
  };
}

/**
 * Register groups of the OK track (or.json, mv.json, needles.json). The IC analysis does not read them, so they stay
 * out of its fingerprint: a new OK value must not make the stored analysis stale. A new OK register with its own group
 * goes in this list (the test in r6bA4-vingerafdruk.test.ts names the groups, so it fails until it does).
 */
export const OK_REGISTER_GROEPEN: readonly string[] = ['or', 'mv', 'naald'];
/**
 * Register groups of the IC track that no patient model reads: the shift (round 15.2, `dienst.json`: when a nurse
 * phones about an alarm). The shift never changes the patient (ronde 15.2, T8), so these stay out of the analysis too.
 */
export const DIENST_REGISTER_GROEPEN: readonly string[] = ['dienst'];
/** Every group the IC analysis does not depend on. */
export const BUITEN_ANALYSE_GROEPEN: readonly string[] = [...OK_REGISTER_GROEPEN, ...DIENST_REGISTER_GROEPEN];
/** The register files the IC analysis depends on. */
export const IC_REGISTER_FILES: unknown[] = REGISTER_FILES.filter((f) => !BUITEN_ANALYSE_GROEPEN.includes((f as { group: string }).group));
/** Fingerprint of the IC register files (all files by default; the OK registers and the shift's register are left out). */
export function registerVingerafdruk(files: unknown[] = REGISTER_FILES): string {
  return sha256Exact(files.filter((f) => !BUITEN_ANALYSE_GROEPEN.includes((f as { group: string }).group)));
}

/** What the result depends on: engine version, case versions, the register and the questionnaire. */
export function modelVingerafdruk(): ModelVingerafdruk {
  return {
    engine_version: ENGINE_VERSION,
    scenarios: Object.fromEntries(SCENARIOS.map((s) => [s.id, s.version])),
    register: registerVingerafdruk(),
    voorbeeldruns: sha256Exact(RUN_SCRIPTS),
    vragenlijst: sha256Exact(kalibratieR6),
  };
}

/** Exact JSON (numbers that JSON cannot hold are tagged) back to numbers. */
function terug(x: unknown): unknown {
  if (Array.isArray(x)) return x.map(terug);
  if (x !== null && typeof x === 'object') {
    const o = x as Record<string, unknown>;
    if (Object.keys(o).length === 1 && '$getal' in o) return o.$getal === '-0' ? -0 : Number(o.$getal);
    return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, terug(v)]));
  }
  return x;
}

export function leesResultaat(pad: URL = RESULTAAT_PAD): Resultaat {
  return terug(JSON.parse(readFileSync(pad, 'utf8'))) as Resultaat;
}

export function schrijfbaar(doc: Resultaat): string {
  return `${JSON.stringify(exact(doc), null, 1)}\n`;
}

// ---- Report (S8–S10, S13) ----

interface Vraag { id: string; split: string; informeert: string[]; model: { casus: string } }
/**
 * Tegenlezing T5 (PR #53): the coverage in the report is that of the questionnaire in force (R6-3). The fingerprint of
 * the analysis keeps R6-1: the analysis itself does not read the questions.
 */
const VRAGEN = (kalibratieR6v3 as unknown as { vragen: Vraag[] }).vragen;
/** The R² of the end time, or "geen spreiding" when it does not vary (tegenlezing T4). */
const r2t = (x: Samenspel, spel: Spel) => (x.spreiding_t[spel] ? getal(spel === 'geen' ? x.r2_t_geen : x.r2_t_goed) : 'geen spreiding');

/** Does an `informeert` entry of a question name this value? (exact id, or a group with `.*`) */
export function noemt(entry: string, id: string): boolean {
  const tok = entry.split(/[\s(,]/)[0] ?? '';
  if (tok.endsWith('.*')) return id.startsWith(tok.slice(0, -1));
  return tok === id;
}

function soortKort(s: Soort): string {
  return s;
}

/** The report, generated from the result alone (S8). */
export function rapport(doc: Resultaat): string {
  const L: string[] = [];
  const ids = Object.keys(doc.casussen);
  const sc = (id: string) => SCENARIOS.find((x) => x.id === id) as Scenario;
  L.push('# Gevoeligheidsanalyse per casus (ronde 6b-A.4)', '');
  L.push('Gegenereerd door `npx vite-node scripts/dev/r6bA4_gevoeligheid.ts` uit `R6bA4-gevoeligheid.json`; niet met de hand bewerken.', '');
  L.push(`Model: engine ${doc.model.engine_version}, commit \`${doc.commit.slice(0, 7)}\`.`, '');
  L.push('**Wat dit is.** Dit rapport toont de gevoeligheid van het model binnen de bereiken van het register. Alle waarden en bereiken zijn placeholder; het is geen klinische waarheid. Het zegt welke waarden het beloop van een casus in het model bepalen, en dus waar het oordeel van een clinicus het meeste uitmaakt.', '');
  L.push('**Hoe gemeten.** Per casus drie stappen.', '');
  L.push(`1. Screening: elke registerwaarde met een bereik, en de ernst van het beloop, los op de onder- en bovengrens van het bereik voor de populatie van de casus, bij de standaardpatiënt, zonder behandeling en met de goede voorbeeldrun.`);
  L.push(`2. Bevestiging: de kandidaten (bepalend in de screening, plus de variatielijst van de casus, hooguit ${MAX_KANDIDATEN}) bij de 13 vaste patiëntnummers. Bepalend: mediaan effect ten minste ${DREMPEL * 100} %, of de afloop kantelt bij ten minste ${KANTEL_MIN} van de 13. Rangorde: het mediaan effect, waarbij een kantelende afloop telt als ten minste 100 %. Gemeten startwaarden (in de casus gezet en in het register meetbaar) doen niet mee.`);
  L.push(`3. Samenspel: ${N_TREKKINGEN} gezamenlijke trekkingen van alle kandidaten; een lineair model op de gekozen waarden moet ten minste ${R2_MIN * 100} % van de variantie van B1 en B2 verklaren. Daarnaast staat hoeveel het van het eindmoment verklaart; dat telt niet mee voor het label.`, '');
  L.push(`Een grens die het model weigert, of die een geldigheidsregel van het model breekt, telt niet mee; het effect komt dan uit de andere grens. Geldigheidsregel: bij de stolling ligt de kritische waarde onder de adequate (${ORDENINGEN.map(([a, b]) => `\`${a}\` < \`${b}\``).join(', ')}); daarbuiten is het tekort van het model niet gedefinieerd. Trekkingen die de regel breken, worden apart geteld en niet gedraaid.`, '');
  L.push(`Meetmaten, uit de stabilisatievoorwaarden van de casus zelf: **B1** de eerste kernwaarde zonder behandeling, gemiddeld na ${MEETMOMENTEN_S.map((m) => m / 60).join(', ')} minuten; **B2** de gemiddelde relatieve afstand tot alle kernvoorwaarden met goed spel, over de tijdslimiet van de casus; **B3** de afloop en het moment waarop de run eindigt. Effect = de grootste relatieve verschuiving van B1, van B2 (gedeeld door de B2 zonder behandeling), of van het eindmoment zonder behandeling of met goed spel.`, '');
  L.push('## Overzicht', '');
  L.push('| Casus | Gescreend | Exact geen effect | Kandidaten | Bepalend | Gekozen | R² B1 / B2 (gekozen) | R² B1 / B2 (alle kandidaten) | R² eindmoment zonder / met goed spel (gekozen) | De gekozen waarden verklaren B1 en B2 |', '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const id of ids) {
    const c = doc.casussen[id] as CasusResultaat;
    const scr = Object.values(c.screening);
    const nul = scr.filter((r) => r.vergelijkingen === 2 && r.effect === 0 && !r.kantelt).length;
    const bep = Object.values(c.bevestiging).filter((b) => b.bepalend).length;
    L.push(`| ${id} | ${scr.length} | ${nul} | ${c.kandidaten.length} | ${bep} | ${c.gekozen.length} | ${getal(c.samenspel.r2_b1)} / ${getal(c.samenspel.r2_b2)} | ${getal(c.samenspel.r2_alle_b1)} / ${getal(c.samenspel.r2_alle_b2)} | ${r2t(c.samenspel, 'geen')} / ${r2t(c.samenspel, 'goed')} | ${c.samenspel.klein_aantal ? 'ja' : 'nee'} |`);
  }
  L.push('');
  for (const id of ids) {
    const c = doc.casussen[id] as CasusResultaat;
    const s = sc(id);
    L.push(`## ${id}: ${s.title}`, '');
    L.push(`Kernvoorwaarden: ${c.meetmaten.kern.map((k) => `${k.variable} ${k.op} ${getal(k.value)}`).join(', ')}. Standaardpatiënt zonder behandeling: ${c.referentie.geen.afloop} op ${c.referentie.geen.t} s, B1 = ${getal(c.referentie.geen.b1)}; met goed spel: ${c.referentie.goed.afloop} op ${c.referentie.goed.t} s, B2 = ${getal(c.referentie.goed.b2)}.`, '');
    if (!c.samenspel.klein_aantal) L.push(`**De gekozen waarden verklaren dit beloop niet lineair**: ze verklaren ${getal(c.samenspel.r2_b1 * 100)} % (B1) en ${getal(c.samenspel.r2_b2 * 100)} % (B2) van de variantie; alle ${c.kandidaten.length} kandidaten samen ${getal(c.samenspel.r2_alle_b1 * 100)} % en ${getal(c.samenspel.r2_alle_b2 * 100)} %. ${Math.min(c.samenspel.r2_alle_b1, c.samenspel.r2_alle_b2) < R2_MIN ? 'Ook alle kandidaten samen halen de grens niet lineair: het beloop hangt niet-lineair af van deze waarden (drempels, kantelpunten).' : 'Met alle kandidaten samen wel.'} Dit geldt voor deze gekozen waarden: andere combinaties van kandidaten zijn niet gezocht, en een andere keuze van evenveel of minder waarden kan meer verklaren.`, '');
    L.push('| Waarde | Soort | Bereik | Mediaan effect | Kantelt bij | Ondergrens (standaardpatiënt) | Bovengrens (standaardpatiënt) |', '| --- | --- | --- | --- | --- | --- | --- |');
    for (const g of c.gekozen) L.push(`| \`${g.id}\` | ${soortKort(g.soort)} | ${getal(g.bereik[0])}–${getal(g.bereik[1])} | ${pct(g.mediaan_effect).replace('+', '')} | ${g.kantelingen} van 13 | ${g.lager} | ${g.hoger} |`);
    if (!c.gekozen.length) L.push('| (geen) | | | | | | |');
    const afloop = Object.entries(c.samenspel.afloop_goed).sort(([a], [b]) => a.localeCompare(b)).map(([k, n]) => `${n} ${k}`).join(', ');
    // Tweede lezing #53 (T7): a pair already equal at the register values is not counted as invalid per draw; say so here.
    const infoS = new ScenarioRunner(s).params.info;
    const alBij = ORDENINGEN.filter(([x, y]) => infoS[x] && infoS[y] && !((infoS[x]?.value as number) < (infoS[y]?.value as number))).map(([x, y]) => `\`${x}\` = \`${y}\``);
    L.push('', `Samenspel: ${c.samenspel.trekkingen} trekkingen met een uitkomst, ${c.samenspel.geweigerd} door het model geweigerd, ${c.samenspel.ongeldig} ongeldige combinaties (niet gedraaid${alBij.length ? `; elke run heeft al bij de registerwaarden ${alBij.join(', ')}, zie "Bevindingen aan de rand"` : ''}). R² op de gekozen waarden: B1 ${getal(c.samenspel.r2_b1)}, B2 ${getal(c.samenspel.r2_b2)}, eindmoment zonder behandeling ${r2t(c.samenspel, 'geen')}, eindmoment met goed spel ${r2t(c.samenspel, 'goed')}. Afloop met goed spel: ${afloop || '–'}.`, '');
  }
  // S9: coverage of the questionnaire.
  L.push('## Dekking van de vragenlijst', '');
  L.push('Welke kalibratievraag van de geldende vragenlijst R6-3 noemt een gekozen waarde in `informeert`? Uit `content/kalibratie/R6-vragen-v3.json`. Of de vraag ook op de waarde reageert, toetst `content/test/r6bA4-vragenlijst.test.ts` (S9b).', '');
  L.push('| Casus | Gekozen waarde | Soort | Gedekt door |', '| --- | --- | --- | --- |');
  for (const id of ['V2', 'V7']) {
    const c = doc.casussen[id];
    if (!c) continue;
    for (const g of c.gekozen) {
      const q = VRAGEN.filter((v) => v.split === 'kalibratie' && v.model.casus === id && v.informeert.some((e) => noemt(e, g.id))).map((v) => v.id);
      L.push(`| ${id} | \`${g.id}\` | ${g.soort} | ${q.length ? q.join(', ') : 'geen'} |`);
    }
  }
  L.push('', '| Kalibratievraag | Casus | Noemt een gekozen waarde |', '| --- | --- | --- |');
  for (const v of VRAGEN.filter((x) => x.split === 'kalibratie')) {
    const c = doc.casussen[v.model.casus];
    const hits = (c?.gekozen ?? []).filter((g) => v.informeert.some((e) => noemt(e, g.id))).map((g) => `\`${g.id}\``);
    L.push(`| ${v.id} | ${v.model.casus} | ${hits.length ? hits.join(', ') : 'nee'} |`);
  }
  L.push('', '### Concept voor de andere casussen', '', 'Wat een clinicus per gekozen waarde kan inschatten: de richting en grootteorde van het gevolg dat de meting laat zien. Alleen een concept; deze vragen staan niet in de vragenlijst.', '');
  for (const id of ids.filter((x) => x !== 'V2' && x !== 'V7')) {
    const c = doc.casussen[id] as CasusResultaat;
    for (const g of c.gekozen) L.push(`- ${id}, \`${g.id}\` (${g.soort}): bij de ondergrens ${g.lager}; bij de bovengrens ${g.hoger}.`);
  }
  // S10: variation lists.
  L.push('', '## Variatielijsten', '', 'Ronde 6 trekt per patiëntnummer de waarden van de variatielijst. Vergelijking met de bepalende waarden (gemeten startwaarden niet meegeteld). De lijsten veranderen in 6b-A.4 niet.', '');
  L.push('| Casus | Bepalend en in de lijst | Alleen in de lijst | Alleen bepalend (gekozen) |', '| --- | --- | --- | --- |');
  for (const id of ids) {
    const c = doc.casussen[id] as CasusResultaat;
    const s = sc(id);
    const lijst = s.variability.sample.map((x) => x.id).filter((x) => !gemeten(s, x));
    const bep = (x: string) => c.bevestiging[x]?.bepalend === true;
    const fmt = (xs: string[]) => (xs.length ? xs.map((x) => `\`${x}\``).join(', ') : '–');
    L.push(`| ${id} | ${fmt(lijst.filter(bep))} | ${fmt(lijst.filter((x) => !bep(x)))} | ${fmt(c.gekozen.map((g) => g.id).filter((x) => !lijst.includes(x)))} |`);
  }
  // S13: findings at the edge.
  L.push('', '## Bevindingen aan de rand (voor 6b-A.5)', '', 'Uit de screening van de standaardpatiënt. Hier verandert in 6b-A.4 niets aan; dit is de invoer voor 6b-A.5.', '');
  for (const id of ids) {
    const c = doc.casussen[id] as CasusResultaat;
    const s = sc(id);
    const goedKantelt = Object.entries(c.screening).filter(([, r]) => (['lo', 'hi'] as const).some((k) => r[k].goed && r[k].goed?.afloop !== c.referentie.goed.afloop));
    // A validity bound should not move the course at all within its range: any effect is a finding.
    const grens = Object.entries(c.screening).filter(([x, r]) => soortVan(x) === 'geldigheidsgrens' && (r.effect > 0 || r.kantelt));
    const fout = Object.entries(c.screening).filter(([, r]) => r.lo.fout || r.hi.fout);
    const ong = Object.entries(c.screening).filter(([, r]) => r.lo.ongeldig || r.hi.ongeldig);
    const info = new ScenarioRunner(s).params.info;
    const standaard = ORDENINGEN.filter(([a, b]) => info[a] && info[b] && !((info[a]?.value as number) < (info[b]?.value as number)));
    if (!goedKantelt.length && !grens.length && !fout.length && !ong.length && !standaard.length) continue;
    L.push(`### ${id}`, '');
    for (const [x, r] of goedKantelt) {
      const kant = (['lo', 'hi'] as const).filter((k) => r[k].goed && r[k].goed?.afloop !== c.referentie.goed.afloop).map((k) => `${k === 'lo' ? 'ondergrens' : 'bovengrens'} ${getal(k === 'lo' ? r.bereik[0] : r.bereik[1])}: ${r[k].goed?.afloop}`);
      L.push(`- Goed spel kantelt: \`${x}\`${r.gemeten ? ' (gemeten startwaarde)' : ''}, ${kant.join('; ')}.`);
    }
    for (const [x, r] of grens) L.push(`- Geldigheidsgrens raakt het beloop (effect ${pct(r.effect).replace('+', '')}${r.kantelt ? ', de afloop kantelt' : ''}): \`${x}\`; ondergrens: ${inWoorden(s, c.referentie, r.lo)}; bovengrens: ${inWoorden(s, c.referentie, r.hi)}.`);
    for (const [x, r] of fout) L.push(`- Het model weigert: \`${x}\`${r.gemeten ? ' (gemeten startwaarde)' : ''}: ${(['lo', 'hi'] as const).filter((k) => r[k].fout).map((k) => `${k === 'lo' ? 'ondergrens' : 'bovengrens'}: ${r[k].fout}`).join('; ')}.`);
    for (const [x, r] of ong) L.push(`- Ongeldige combinatie aan de grens: \`${x}\`: ${(['lo', 'hi'] as const).filter((k) => r[k].ongeldig).map((k) => `${k === 'lo' ? 'ondergrens' : 'bovengrens'}: ${r[k].ongeldig}`).join('; ')}.`);
    for (const [a, b] of standaard) L.push(`- Al bij de registerwaarden breekt de geldigheidsregel: \`${a}\` (${getal(info[a]?.value as number)}) is niet kleiner dan \`${b}\` (${getal(info[b]?.value as number)}); het tekort springt daar van 0 naar het maximum.`);
    L.push('');
  }
  return `${L.join('\n').replace(/\n+$/, '')}\n`;
}
