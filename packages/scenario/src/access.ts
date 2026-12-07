/**
 * Round 17.1 (docs/rondes/ronde-17.md): the patient at the start of the shift. The nurse's reason and question (F1),
 * history and operation report (F2) and the accesses with their lumens (F3).
 *
 * Numbers the model knows come into these texts through templates, filled from the state at t = 0: what the monitor
 * showed (rounded as the monitor rounds it) and the start settings of the case (doses, maintenance, ventilation).
 * A template may only name what can be seen at the bed of this patient; nothing drawn per patient leaks (H4).
 */
import { DRUGS, type Displayed, type InfusionDrugId, type Snapshot } from '@dsim/physio-engine';
import { nlNumber } from './formulary';
import type { Condition, Scenario } from './schema';

export const ACCESS_KINDS = ['arterielijn', 'cvc', 'pac', 'la_lijn', 'perifeer_infuus', 'pacedraden', 'drain', 'tube', 'katheter'] as const;
export type AccessKind = (typeof ACCESS_KINDS)[number];

export const ACCESS_LABEL: Record<AccessKind, string> = {
  arterielijn: 'Arterielijn', cvc: 'Centrale veneuze lijn', pac: 'Pulmonalislijn', la_lijn: 'Linkeratriumlijn', perifeer_infuus: 'Perifeer infuus',
  pacedraden: 'Epicardiale pacedraden', drain: 'Drain', tube: 'Endotracheale tube', katheter: 'Blaaskatheter',
};
const ACCESS_SHORT: Partial<Record<AccessKind, string>> = { cvc: 'CVC', pac: 'PA-lijn', la_lijn: 'LA-lijn', perifeer_infuus: 'Perifeer infuus' };

/** The key of the maintenance infusion in `pump_lumens`. */
export const MAINTENANCE = 'onderhoud';
/** The name of the only lumen of a single-lumen line. */
const SINGLE_LUMEN = 'enkel';

/** L1: which part of the model each kind of access stands for (both directions must agree). */
const MODEL_OF: Partial<Record<AccessKind, { has: (s: Scenario) => boolean; what: string }>> = {
  arterielijn: { has: (s) => s.monitor.channels.includes('abp'), what: 'het kanaal abp' },
  cvc: { has: (s) => s.monitor.channels.includes('cvp'), what: 'het kanaal cvp' },
  pac: { has: (s) => s.monitor.channels.includes('pap'), what: 'het kanaal pap' },
  la_lijn: { has: (s) => s.monitor.channels.includes('lap'), what: 'het kanaal lap' },
  pacedraden: { has: (s) => !!s.patient.initial.pacingWires, what: 'pacingWires' },
  drain: { has: (s) => s.patient.initial.drainMlH !== undefined, what: 'drainMlH' },
  tube: { has: (s) => s.patient.initial.ventilation.mode === 'mechanical', what: 'mechanische beademing' },
};

/** "cvc/distaal" for lumen "distaal" of access "cvc". */
export const lumenKey = (access: string, lumen: string) => `${access}/${lumen}`;

/** Every lumen of the case, in the order of the access list: the order in which new drugs take a free one (L4). */
export function lumenKeys(s: Scenario): string[] {
  return s.access.flatMap((a) => a.lumens.map((l) => lumenKey(a.id, l)));
}

/** "CVC (v. jugularis interna rechts), lumen distaal". */
export function lumenLabel(s: Scenario, key: string): string {
  const [id, lumen] = key.split('/');
  const a = s.access.find((x) => x.id === id);
  if (!a || !lumen) return key;
  return `${ACCESS_SHORT[a.kind] ?? ACCESS_LABEL[a.kind]} (${a.site}), ${lumen === SINGLE_LUMEN ? 'enkel lumen' : `lumen ${lumen}`}`;
}

/** L1, L3: the access list and the model agree, and every pump at the start has a lumen of its own that exists. */
export function accessErrors(s: Scenario): string[] {
  const out: string[] = [];
  for (const [kind, m] of Object.entries(MODEL_OF) as [AccessKind, NonNullable<(typeof MODEL_OF)[AccessKind]>][]) {
    const listed = s.access.some((a) => a.kind === kind);
    if (listed && !m.has(s)) out.push(`${s.id}: toegang ${kind} staat in de lijst, maar het model heeft geen ${m.what}`);
    if (!listed && m.has(s)) out.push(`${s.id}: toegang ${kind} ontbreekt in de lijst, terwijl het model ${m.what} heeft`);
  }
  const ids = new Set<string>();
  for (const a of s.access) {
    if (ids.has(a.id)) out.push(`${s.id}: dubbele toegang ${a.id}`);
    ids.add(a.id);
  }
  // Review R17.1 B9: the operation report names pacing wires only when the model has them, and names them when it does.
  // Tegenlezing R17.1 A T5: every way of naming them, in the report and in the story of the handover.
  // Tegenlezing R17.1 B T8: "geen pacedraden" denies them; it does not name them.
  const texts = [...Object.values(s.or_report), s.patient.story];
  const wiresNamed = texts.some((x) => WIRES_NAMED.test(x.replace(new RegExp(WIRES_DENIED.source, 'gi'), '')));
  if (texts.some((x) => WIRES_DENIED.test(x)) && !!s.patient.initial.pacingWires) out.push(`${s.id}: de tekst zegt dat er geen pacedraden zijn, maar het model heeft pacingWires`);
  const wires = !!s.patient.initial.pacingWires;
  if (wiresNamed && !wires) out.push(`${s.id}: het OK-verslag noemt pacedraden, maar het model heeft geen pacingWires`);
  if (!wiresNamed && wires) out.push(`${s.id}: het model heeft pacedraden, maar het OK-verslag noemt ze niet`);
  const lumens = new Set(lumenKeys(s));
  const running = Object.entries(s.patient.initial.infusions).filter(([, d]) => d > 0).map(([k]) => k);
  const needs = [...running, ...(s.patient.initial.maintenanceMlH ? [MAINTENANCE] : [])];
  for (const k of needs) if (!s.pump_lumens[k]) out.push(`${s.id}: pomp ${k} loopt bij de start maar staat op geen lumen`);
  const used = new Set<string>();
  for (const [k, v] of Object.entries(s.pump_lumens)) {
    if (!needs.includes(k)) out.push(`${s.id}: pump_lumens noemt ${k}, maar die pomp loopt niet bij de start`);
    if (!lumens.has(v)) out.push(`${s.id}: pomp ${k} staat op lumen ${v}, dat niet bestaat`);
    if (used.has(v)) out.push(`${s.id}: pomp ${k} deelt lumen ${v} met een andere pomp`);
    used.add(v);
  }
  return out;
}

/** The state at t = 0 that templates and the reason's conditions are read from. */
export interface StartState {
  display: Displayed;
  snap: Snapshot;
  maintenanceMlH: number;
}

/** Monitor values a template may name, with the channel that shows them (R3: only what this monitor shows). */
const MONITOR_VARS: Record<string, { visible: (s: Scenario) => boolean; value: (d: Displayed) => string }> = {
  map: { visible: (s) => s.monitor.channels.includes('abp'), value: (d) => String(Math.round(d.map)) },
  hr: { visible: (s) => s.monitor.channels.includes('ecg'), value: (d) => String(Math.round(d.hr)) },
  cvp: { visible: (s) => s.monitor.channels.includes('cvp'), value: (d) => String(Math.round(d.cvp)) },
  pap: { visible: (s) => s.monitor.channels.includes('pap'), value: (d) => String(Math.round(d.pap)) },
  spo2: { visible: (s) => s.monitor.channels.includes('pleth'), value: (d) => (d.spo2 === null ? '?' : String(Math.round(d.spo2))) },
  temp: { visible: (s) => s.monitor.channels.includes('temp'), value: (d) => d.temp.toFixed(1).replace('.', ',') },
  drain: { visible: (s) => s.patient.initial.drainMlH !== undefined, value: (d) => String(Math.round(d.drainMlH)) },
};

/** The placeholders in a text, without braces ("map", "dose:noradrenaline"). */
export function templateVariables(text: string): string[] {
  return [...text.matchAll(/\{([\w:]+)\}/g)].map((m) => m[1] as string);
}

/** Why a placeholder cannot be used in this case, or null when it can. */
function templateProblem(s: Scenario, v: string): string | null {
  const mon = MONITOR_VARS[v];
  if (mon) return mon.visible(s) ? null : 'staat niet op de monitor van deze patiënt';
  if (v.startsWith('dose:')) {
    const drug = v.slice('dose:'.length);
    return (s.patient.initial.infusions as Record<string, number>)[drug] !== undefined ? null : 'loopt niet bij de start';
  }
  if (v === 'maint') return s.patient.initial.maintenanceMlH !== undefined ? null : 'geen onderhoudsinfuus';
  if (v === 'vent') return null;
  return 'is aan bed niet te zien (of onbekend)';
}

/** Every text of a case that may hold a template, with where it stands. */
function templateTexts(s: Scenario): [string, string][] {
  return [
    ...s.handover.reason.map((l, i): [string, string] => [`handover.reason[${i}]`, l.text]),
    ['handover.question', s.handover.question],
    ...(['conditions', 'medication', 'allergies'] as const).flatMap((k) => s.history[k].map((x, i): [string, string] => [`history.${k}[${i}]`, x])),
    ['history.function', s.history.function],
    ...Object.entries(s.or_report).map(([k, x]): [string, string] => [`or_report.${k}`, x]),
  ];
}

/** Pacing wires named in a text: "pacedraden", "pacemakerdraden", "pacing-draden", "epicardiale draden". */
const WIRES_NAMED = /(pace|pacing|pacemaker|epicardiale)[\s-]*draden/i;
/** "Geen pacedraden", "geen epicardiale draden": the text says there are none. */
const WIRES_DENIED = /geen\s+(pace|pacing|pacemaker|epicardiale)[\s-]*draden/i;

/** R3, H4: a template naming what cannot be seen at the bed refuses to load, with the case and the place. */
export function templateErrors(s: Scenario): string[] {
  const out: string[] = [];
  for (const [where, text] of templateTexts(s)) {
    for (const v of templateVariables(text)) {
      const why = templateProblem(s, v);
      if (why) out.push(`${s.id}: sjabloon {${v}} in ${where} ${why}`);
    }
  }
  return out;
}

const lowerFirst = (x: string) => x.charAt(0).toLowerCase() + x.slice(1);

/** "noradrenaline 0,06 µg/kg/min". */
function doseText(drug: InfusionDrugId, dose: number): string {
  return `${lowerFirst(DRUGS[drug].label.nl)} ${nlNumber(dose)} ${DRUGS[drug].unit}`;
}

/** "beademd: FiO2 0,4, PEEP 6 cmH2O, frequentie 14/min, teugvolume 520 mL" or the oxygen of a spontaneous patient. */
function ventText(snap: Snapshot): string {
  const v = snap.vent;
  if (v.mode === 'mechanical') return `beademd: FiO2 ${nlNumber(v.fio2)}, PEEP ${nlNumber(v.peep)} cmH2O, frequentie ${nlNumber(v.rr)}/min, teugvolume ${nlNumber(v.vtMl)} mL`;
  if (v.device === 'geen') return 'spontaan ademend zonder extra zuurstof';
  return `spontaan ademend, ${v.device === 'neusbril' ? `neusbril ${nlNumber(v.flowLpm)} L/min` : `${v.device}, FiO2 ${nlNumber(v.fio2)}`}`;
}

/** Fill the placeholders of a text with the state at t = 0. */
export function fillTemplate(text: string, start: StartState): string {
  return text.replace(/\{([\w:]+)\}/g, (all, v: string) => {
    const mon = MONITOR_VARS[v];
    if (mon) return mon.value(start.display);
    if (v.startsWith('dose:')) return doseText(v.slice('dose:'.length) as InfusionDrugId, start.snap.infusions[v.slice('dose:'.length) as InfusionDrugId] ?? 0);
    if (v === 'maint') return `${nlNumber(start.maintenanceMlH)} mL/u`;
    if (v === 'vent') return ventText(start.snap);
    return all;
  });
}

/** What a runner gives these views: the case, the state at t = 0, and a condition test on that state. */
export interface StartSource {
  scenario: Scenario;
  start: StartState;
  holdsAtStart(c: Condition): boolean;
}

export interface HandoverView {
  form: 'telefoon' | 'aan_bed';
  /** "De verpleegkundige van bed 4 belt je, omdat …" or "Aan bed vertelt de verpleegkundige …". */
  opening: string;
  /** The reason as she says it: the sentences whose conditions hold at t = 0, templates filled. */
  reason: string;
  /** How many sentences of the reason were true at t = 0 (all, in every case: R5). */
  reasonShown: number;
  question: string;
  /** H2: the history in one line. */
  historyLine: string;
  reportNote: string;
  /** In reading order: opening with the reason, the history, the note on the report, and her question last. */
  paragraphs: string[];
}

const lowerStart = (x: string) => (/^[A-Z][a-z]/.test(x) ? lowerFirst(x) : x);

/** R1, R2, R5, H2: what the nurse says at the start of the shift. */
export function handoverView(r: StartSource): HandoverView {
  const s = r.scenario;
  const lines = s.handover.reason.filter((l) => l.when.every((c) => r.holdsAtStart(c))).map((l) => fillTemplate(l.text, r.start));
  const reason = lines.join(' ');
  const opening = s.handover.form === 'telefoon'
    ? `De verpleegkundige van ${s.patient.bed} belt je, omdat ${lowerStart(reason)}`
    : `Aan bed vertelt de verpleegkundige ${lowerStart(reason)}`;
  // Review R17.1 B10: every text she says is filled with the state at t = 0, not only the reason.
  const f = (x: string) => fillTemplate(x, r.start);
  const historyLine = `Voorgeschiedenis: ${s.history.conditions.map(f).join('; ')}. Allergieën: ${s.history.allergies.map(f).join('; ')}.`;
  const question = f(s.handover.question);
  const reportNote = 'Het OK-verslag en de toegangen staan in het dossier (tab Patiënt).';
  return { form: s.handover.form, opening, reason, reasonShown: lines.length, question, historyLine, reportNote, paragraphs: [opening, historyLine, reportNote, question] };
}

export interface DossierView {
  history: { label: string; text: string }[];
  report: { label: string; text: string }[];
  access: { label: string; site: string; lumens: string[] }[];
}

const REPORT_LABEL: Record<keyof Scenario['or_report'], string> = {
  procedure: 'Ingreep', times: 'Tijden', weaning: 'Afgaan van de bypass', blood: 'Bloedproducten en protamine', echo: 'Echo aan het eind',
  particulars: 'Bijzonderheden', transfer: 'Overdracht naar de IC',
};

/** H1, H2, L5: history, operation report and accesses for the patient file. */
export function dossierView(r: StartSource): DossierView {
  const s = r.scenario;
  const f = (x: string) => fillTemplate(x, r.start);
  return {
    history: [
      { label: 'Ziekten', text: s.history.conditions.map(f).join('; ') },
      { label: 'Thuismedicatie', text: s.history.medication.map(f).join('; ') },
      { label: 'Allergieën', text: s.history.allergies.map(f).join('; ') },
      { label: 'Functie vóór de operatie', text: f(s.history.function) },
    ],
    report: (Object.keys(REPORT_LABEL) as (keyof Scenario['or_report'])[]).map((k) => ({ label: REPORT_LABEL[k], text: f(s.or_report[k]) })),
    access: s.access.map((a) => ({ label: ACCESS_LABEL[a.kind], site: a.site, lumens: a.lumens.map((l) => (l === SINGLE_LUMEN ? 'enkel lumen' : `lumen ${l}`)) })),
  };
}
