// Round 6: the questionnaire on the expected course (tamponade V2, bleeding V7) and what the model predicts for each
// question. The questions, their split (calibration or test) and all doses live in kalibratie/R6-vragen.json; this file
// only runs the model counterpart of a question. Interventions start at once (no order or team delays): the
// questionnaire counts time from the moment an intervention runs.
import { ScenarioRunner, type Scenario } from '@dsim/scenario';
import { applyAction, type EngineAction, type Snapshot } from '@dsim/physio-engine';
import { HB_GDL_TO_MMOLL } from '@dsim/parameters';
import { scenarioById } from './index';
import r6 from './kalibratie/R6-vragen.json';
import r6v2 from './kalibratie/R6-vragen-v2.json';
import r6v3 from './kalibratie/R6-vragen-v3.json';

export type KalibratieSplit = 'kalibratie' | 'toets';
type Op = '<' | '<=' | '>' | '>=';
export interface KalibratieConditie {
  variable: Variabele;
  op: Op;
  value: number;
}
export type Variabele = 'map' | 'hr' | 'cvp' | 'vPeri' | 'drainRate' | 'drainCum' | 'hb' | 'fib' | 'plt';
type Gebeurtenis = 'stilstand' | 'borstkas_open' | 'bloeding_gestopt';
export type KalibratieMeting =
  | { soort: 'tijd_tot_moment' }
  | { soort: 'tijd_tot'; tot: Gebeurtenis | KalibratieConditie; vanaf_s?: number }
  | { soort: 'waarde'; variabele: Variabele; na_s?: number; vanaf?: 'borstkas_open'; venster_s?: number }
  | { soort: 'hoogste'; variabele: Variabele; venster_s: number }
  | { soort: 'verschil'; variabele: Variabele; na_s: number }
  | { soort: 'procent'; variabele: Variabele; na_s: number; venster_s: number }
  | { soort: 'extra'; variabele: Variabele; na_s: number }
  /**
   * Review R6b-A.4 (R6-3, B14): the intervention goes as an order (to the nurse, via the blood bank where it applies)
   * instead of directly; the answer is the time from the order until every order of the intervention has started.
   */
  | { soort: 'tijd_tot_start' };
export interface KalibratieModel {
  casus: string;
  /** Timeline events left out (a scripted surgical source the question excludes). */
  zonder?: string[];
  /** Applied before the first step (context, for example a normal coagulation so that nothing bleeds). */
  vooraf?: EngineAction[];
  moment: { start_s: number } | { wanneer: KalibratieConditie };
  ingreep?: EngineAction[];
  daarna?: { na_s: number; acties: EngineAction[] };
  meting: KalibratieMeting;
  toelichting?: string;
}
export interface KalibratieVraag {
  id: string;
  deel: string;
  split: KalibratieSplit;
  eenheid: string;
  /** The questionnaire also asks when the effect starts and when most of it is there. */
  tijden: boolean;
  vraag: string;
  informeert: string[];
  model: KalibratieModel;
  /** Round 6b-A.4: why a calibration question stays although it names no value that decides the course. */
  reden_zonder_bepalende_waarde?: string;
}
export interface KalibratieSet {
  versie: string;
  vastgelegd_op: string;
  titel: string;
  uitleg: string[];
  delen: { id: string; titel: string; context: string }[];
  vragen: KalibratieVraag[];
}

export const KALIBRATIE_R6 = r6 as unknown as KalibratieSet;
/**
 * Round 6b-A.4 (choice 2b): the questionnaire in force. Its calibration questions follow the values that decide the
 * course of V2 and V7 in the sensitivity analysis; its test questions are those of R6-1. R6-1 stays as it was.
 */
export const KALIBRATIE_R6_2 = r6v2 as unknown as KalibratieSet & { vervangt: string; reden: string };
/**
 * Review R6b-A.4: the questionnaire in force since 3 December 2026. R6-2 with the coverage restored after the fixed
 * sensitivity analysis (hemo.msfp0 named, B1 and B4 back, new B14). R6-2 stays as it was.
 */
export const KALIBRATIE_R6_3 = r6v3 as unknown as KalibratieSet & { vervangt: string; reden: string };

export interface Voorspelling {
  id: string;
  waarde: number | null;
  begin_min: number | null;
  maximaal_min: number | null;
  opmerking: string | null;
}

/** Structural: simulated time available to one question (two hours). */
const HORIZON_S = 7200;
const SEC_PER_MIN = 60;
/** Structural, the questionnaire's definitions: onset at 10 % and "most of the effect" at 90 % of the largest change. */
const ONSET_FRACTION = 0.1;
const PEAK_FRACTION = 0.9;
const PERCENT = 100;

function get(s: Snapshot, v: Variabele): number {
  switch (v) {
    case 'hb':
      return s.hb * HB_GDL_TO_MMOLL;
    case 'fib':
      return s.coag.fib;
    case 'plt':
      return s.coag.plt;
    case 'drainCum':
      return s.drainCum;
    default:
      return s[v];
  }
}

function holds(s: Snapshot, c: KalibratieConditie): boolean {
  const v = get(s, c.variable);
  switch (c.op) {
    case '<': return v < c.value;
    case '<=': return v <= c.value;
    case '>': return v > c.value;
    case '>=': return v >= c.value;
  }
}

function happened(r: ScenarioRunner, g: Gebeurtenis | KalibratieConditie, since: number): boolean {
  if (typeof g !== 'string') return holds(r.snap, g);
  if (g === 'stilstand') return r.snap.arrest;
  if (g === 'borstkas_open') return r.snap.support.chestOpen;
  return r.patient.events.some((e) => e.code === g && e.t >= since);
}

/** The case as the question describes it: no MDO, no end before the horizon, the listed events left out. */
function runnerFor(m: KalibratieModel, aanpassen?: (s: Scenario) => Scenario): ScenarioRunner {
  const found = scenarioById(m.casus);
  if (!found) throw new Error(`Kalibratie: onbekende casus ${m.casus}`);
  // Round 6b-A.4: the same question for a case with other register values (does the question respond to a value?).
  const base = aanpassen ? aanpassen(found) : found;
  const drop = new Set(m.zonder ?? []);
  for (const id of drop) if (!base.timeline.some((e) => e.id === id)) throw new Error(`Kalibratie: ${m.casus} heeft geen gebeurtenis ${id}`);
  const sc: Scenario = {
    ...base,
    timeline: base.timeline.filter((e) => !drop.has(e.id)),
    mdo: undefined,
    complexity: 'basis',
    end_conditions: {
      ...base.end_conditions,
      stabilized: { ...base.end_conditions.stabilized, not_before_s: Number.POSITIVE_INFINITY },
      time_limit_s: Number.POSITIVE_INFINITY,
    },
  };
  const r = new ScenarioRunner(sc);
  for (const a of m.vooraf ?? []) applyAction(r.patient, a);
  return r;
}

/** Step until the predicate holds after a step; the time, or null if the run ended or the horizon passed. */
function until(r: ScenarioRunner, pred: (r: ScenarioRunner) => boolean, horizon = HORIZON_S): number | null {
  while (r.status === 'running' && r.t < horizon) {
    r.step();
    if (pred(r)) return r.t;
  }
  return null;
}

/** Steps `seconds` further, applying `later` on time; returns the samples of one variable (t, value). */
function track(r: ScenarioRunner, seconds: number, v: Variabele, later?: { at: number; acties: EngineAction[] }): { t: number; v: number }[] {
  const end = r.t + seconds;
  const out: { t: number; v: number }[] = [{ t: r.t, v: get(r.snap, v) }];
  let pending = later;
  while (r.status === 'running' && r.t < end) {
    if (pending && r.t >= pending.at) {
      for (const a of pending.acties) applyAction(r.patient, a);
      pending = undefined;
    }
    r.step();
    out.push({ t: r.t, v: get(r.snap, v) });
  }
  return out;
}

const min = (s: number) => s / SEC_PER_MIN;

/** Onset and "most of the effect": first time the change reaches 10 % and 90 % of its largest absolute value. */
function timing(samples: { t: number; v: number }[], t0: number, v0: number): { begin: number | null; max: number | null } {
  let peak = 0;
  for (const s of samples) peak = Math.max(peak, Math.abs(s.v - v0));
  if (peak === 0) return { begin: null, max: null };
  const first = (f: number) => samples.find((s) => Math.abs(s.v - v0) >= f * peak);
  const b = first(ONSET_FRACTION);
  const m = first(PEAK_FRACTION);
  return { begin: b ? min(b.t - t0) : null, max: m ? min(m.t - t0) : null };
}

/** The model's answer to one question (round 6b-A.4: optionally for a case with other register values). */
export function voorspel(q: KalibratieVraag, aanpassen?: (s: Scenario) => Scenario): Voorspelling {
  const m = q.model;
  const res: Voorspelling = { id: q.id, waarde: null, begin_min: null, maximaal_min: null, opmerking: null };
  const make = () => {
    const r = runnerFor(m, aanpassen);
    const t0 = 'start_s' in m.moment ? (m.moment.start_s > 0 ? until(r, (x) => x.t >= (m.moment as { start_s: number }).start_s) : 0) : until(r, (x) => holds(x.snap, (m.moment as { wanneer: KalibratieConditie }).wanneer));
    return { r, t0 };
  };
  const { r, t0 } = make();
  if (t0 === null) return { ...res, opmerking: 'het moment uit de vraag komt niet voor binnen de tijd' };
  const v0 = (v: Variabele) => get(r.snap, v);
  const mt = m.meting;
  const later = m.daarna ? { at: t0 + m.daarna.na_s, acties: m.daarna.acties } : undefined;
  if (mt.soort === 'tijd_tot_moment') return { ...res, waarde: min(t0) };
  if (mt.soort === 'tijd_tot_start') {
    const eerder = r.orders.length;
    for (const a of m.ingreep ?? []) r.act(a);
    const t = until(r, (x) => x.orders.length > eerder && x.orders.slice(eerder).every((o) => o.startedAt !== null), t0 + HORIZON_S);
    return t === null ? { ...res, opmerking: 'de opdracht start niet binnen de tijd' } : { ...res, waarde: min(t - t0) };
  }
  for (const a of m.ingreep ?? []) applyAction(r.patient, a);
  switch (mt.soort) {
    case 'tijd_tot': {
      const from = t0 + (mt.vanaf_s ?? 0);
      if (mt.vanaf_s) until(r, (x) => x.t >= from);
      const t = until(r, (x) => happened(x, mt.tot, from), from + HORIZON_S);
      return t === null ? { ...res, opmerking: 'komt niet voor binnen de tijd' } : { ...res, waarde: min(t - from) };
    }
    case 'waarde': {
      let from = t0;
      if (mt.vanaf) {
        const t = until(r, (x) => happened(x, mt.vanaf as Gebeurtenis, t0));
        if (t === null) return { ...res, opmerking: `${mt.vanaf} komt niet voor binnen de tijd` };
        from = t;
      }
      const start = v0(mt.variabele);
      const na = mt.na_s ?? 0;
      const samples = track(r, Math.max(na, mt.venster_s ?? 0), mt.variabele, later);
      const at = samples.find((s) => s.t >= from + na);
      if (!at) return { ...res, opmerking: 'de run eindigde voor de meting' };
      const tm = q.tijden ? timing(samples, from, start) : { begin: null, max: null };
      return { ...res, waarde: at.v, begin_min: tm.begin, maximaal_min: tm.max };
    }
    case 'hoogste': {
      // The highest value in the window (absolute, so that a falling course needs no reference); its timing is that
      // of the rise above the value at the moment, if there is one.
      const start = v0(mt.variabele);
      const samples = track(r, mt.venster_s, mt.variabele, later);
      const top = Math.max(...samples.map((s) => s.v));
      const tm = q.tijden && top > start ? timing(samples.filter((s) => s.v >= start), t0, start) : { begin: null, max: null };
      return { ...res, waarde: top, begin_min: tm.begin, maximaal_min: tm.max, opmerking: top > start ? null : 'geen stijging boven de waarde op het moment van de vraag' };
    }
    case 'verschil': {
      const start = v0(mt.variabele);
      const samples = track(r, mt.na_s, mt.variabele, later);
      const last = samples[samples.length - 1];
      return last && last.t >= t0 + mt.na_s ? { ...res, waarde: last.v - start } : { ...res, opmerking: 'de run eindigde voor de meting' };
    }
    case 'procent': {
      const start = v0(mt.variabele);
      if (start <= 0) return { ...res, opmerking: 'geen productie op het moment van de vraag' };
      const samples = track(r, Math.max(mt.na_s, mt.venster_s), mt.variabele, later);
      const at = samples.find((s) => s.t >= t0 + mt.na_s);
      if (!at) return { ...res, opmerking: 'de run eindigde voor de meting' };
      const tm = q.tijden ? timing(samples, t0, start) : { begin: null, max: null };
      return { ...res, waarde: (at.v / start) * PERCENT, begin_min: tm.begin, maximaal_min: tm.max };
    }
    case 'extra': {
      // Counterfactual: the same case and moment without the intervention.
      const without = make();
      if (without.t0 === null) return { ...res, opmerking: 'het moment uit de vraag komt niet voor binnen de tijd' };
      const a = track(r, mt.na_s, mt.variabele, later);
      const b = track(without.r, mt.na_s, mt.variabele, later);
      const la = a[a.length - 1];
      const lb = b[b.length - 1];
      if (!la || !lb) return { ...res, opmerking: 'de run eindigde voor de meting' };
      return { ...res, waarde: la.v - lb.v - (a[0]!.v - b[0]!.v) };
    }
  }
}

/**
 * Round 6b-A.4 (tegenlezing T3): the moment of a question (s), or null if it never comes. A moment at the very first
 * step means the case already starts past it: the question's premise ("at MAP 60") does not hold for that case.
 */
export function momentVan(q: KalibratieVraag, aanpassen?: (s: Scenario) => Scenario): number | null {
  const m = q.model;
  const r = runnerFor(m, aanpassen);
  if ('start_s' in m.moment) return m.moment.start_s;
  const w = m.moment.wanneer;
  return until(r, (x) => holds(x.snap, w));
}

/** The model's answers to every question of a set, in order. */
export function voorspelAlle(set: KalibratieSet = KALIBRATIE_R6): Voorspelling[] {
  return set.vragen.map((q) => voorspel(q));
}

/** Review R6b-A.2 (B6): one question whose prediction differs between two registrations, compared exactly. */
export interface Verschil {
  id: string;
  split: KalibratieSplit;
  /** The fields that differ (waarde, begin_min, maximaal_min, opmerking). */
  velden: (keyof Omit<Voorspelling, 'id'>)[];
  oud: Voorspelling;
  nieuw: Voorspelling;
}

/** Every question whose stored prediction differs, unrounded, in the order of the questionnaire. */
export function verschillen(oud: Voorspelling[], nieuw: Voorspelling[], set: KalibratieSet = KALIBRATIE_R6): Verschil[] {
  const out: Verschil[] = [];
  for (const q of set.vragen) {
    const a = oud.find((v) => v.id === q.id);
    const b = nieuw.find((v) => v.id === q.id);
    if (!a || !b) throw new Error(`Kalibratie: vraag ${q.id} ontbreekt in een vastlegging`);
    const velden = (['waarde', 'begin_min', 'maximaal_min', 'opmerking'] as const).filter((k) => !Object.is(a[k], b[k]));
    if (velden.length) out.push({ id: q.id, split: q.split, velden: [...velden], oud: a, nieuw: b });
  }
  return out;
}

/** Round 6b-A.4 (S9c): one question compared between two questionnaires. */
export interface VraagVerschil {
  id: string;
  split: KalibratieSplit;
  status: 'gelijk' | 'gewijzigd' | 'nieuw' | 'vervallen';
}

/** Every question of the new questionnaire in its order, then the questions it dropped. */
export function verschillenVragenlijst(oud: KalibratieSet, nieuw: KalibratieSet): VraagVerschil[] {
  const out: VraagVerschil[] = nieuw.vragen.map((q) => {
    const o = oud.vragen.find((x) => x.id === q.id);
    const status = !o ? 'nieuw' : JSON.stringify(o) === JSON.stringify(q) ? 'gelijk' : 'gewijzigd';
    return { id: q.id, split: q.split, status };
  });
  for (const o of oud.vragen) if (!nieuw.vragen.some((q) => q.id === o.id)) out.push({ id: o.id, split: o.split, status: 'vervallen' });
  return out;
}
