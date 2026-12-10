import { applyOverrides, defaultRegister, resolveParameters, sampleParameters, triangular, type ResolvedParameters } from '@dsim/parameters';
import {
  activeAlarms,
  applyAction,
  type EngineEvent,
  createAlarmState,
  createMonitor,
  createPatient,
  deriveSeed,
  ENGINE_VERSION,
  evaluateAlarms,
  measure,
  readMonitorParams,
  Rng,
  ROOM_AIR_FIO2,
  EXAM_LABEL,
  DRUGS,
  DRUG_IDS,
  optionLabel,
  type InterpretableTest,
  sampleExam,
  sampleLab,
  snapshot,
  step as engineStep,
  type AlarmState,
  type AlarmStatus,
  type Channel,
  type Displayed,
  type EngineAction,
  type ExamPart,
  type LabResult,
  type LabTest,
  type Layer,
  type MonitorParams,
  type MonitorState,
  type PatientState,
  type PerturbTarget,
  type Snapshot,
} from '@dsim/physio-engine';
import type { ActionMatch, Condition, Level, Scenario } from './schema';
import { FLUID_NAME, formularyItem, nlNumber, O2_NAME } from './formulary';
import { heardRequest, heardValues, REPORT_KEYS, REPORT_LABEL, sbarQuality, type ProposalDetail, type ReportKey, type Sbar, type SbarRequest } from './sbar';
import { matchContexts, matches, type MatchContext } from './match';
import { ARRIVAL_TEXT, ARRIVAL_TEXT_VENT, isChild, ROLE_FIELD, TEAM_ROLES, teamFor, teamLabel, type TeamMember, type TeamRole } from './team';
import { MDO_OPTIONS, MDO_REQUEST_QUESTION, MDO_REQUEST_ROLES, MDO_SHORT, type MdoOption } from './mdo';
import { lumenKeys, type StartState } from './access';


/**
 * Round 17.1 (F10, beslispunt 3a): an infusion setting. With `standby` the pump stops with the syringe in place (dose
 * 0, the same as stopping for the patient); resuming it is an ordinary setting, which the runner recognises as a
 * resume because the pump is on stand-by. The field is absent in every other setting, so older runlogs stay equal.
 */
export type InfusionSetAction = Extract<EngineAction, { type: 'infusion_set' }> & { standby?: true };

/** Everything a learner (or a test script) can do. Engine actions are passed through. */
export type RunnerAction =
  | Exclude<EngineAction, { type: 'infusion_set' }>
  | InfusionSetAction
  /** Round 17.1 (H8, beslispunt 2d): ask for the next clue of the handover. */
  | { type: 'clue_request' }
  | { type: 'lab_request'; test: LabTest }
  | { type: 'call'; who: string; sbar: Sbar; come?: boolean }
  | { type: 'decision'; what: string }
  | { type: 'reintubate' }
  | { type: 'mute' }
  | { type: 'zero_transducer'; channel: 'abp' | 'cvp' | 'pap' }
  | { type: 'rea_alarm' }
  | { type: 'exam'; part: ExamPart }
  | { type: 'interpret'; labId: number; answers: string[]; note?: string }
  /** Round 4: a formulary drug the model does not compute (given, with a visible "gevolg onbekend"). */
  | { type: 'order_unmodelled'; item: string; dose: number }
  /** Round 5: ask a second nurse to help with the orders. */
  | { type: 'extra_nurse' }
  /** Round 5: withdraw an order that has not started yet. */
  | { type: 'order_cancel'; orderId: number }
  /** Round 5b: call the team together for a decision (an MDO at the bed). */
  | { type: 'mdo_request' }
  /** Round 5b: the learner's proposal at an open MDO, with the rationale. */
  | { type: 'mdo'; choice: MdoOption; why: string };

/**
 * Round 4: medication, fluids, blood and oxygen are orders. The nurse prepares, checks and gives them; the effect
 * starts after the register time for that kind of order (faster for what lies ready). Ventilator settings, iNO,
 * procedures and decisions stay direct.
 */
export type OrderKind = 'infuus_nieuw' | 'infuus_wijzigen' | 'infuus_stop' | 'infuus_standby' | 'infuus_hervat' | 'bolus' | 'vocht' | 'bloed_ery' | 'bloed_ffp' | 'bloed_plt' | 'zuurstof' | 'niet_gemodelleerd';
export interface Order {
  id: number;
  /** Time of the order (the learner's decision). */
  t: number;
  action: RunnerAction;
  kind: OrderKind;
  /** Lies ready at the bed (prefilled syringe, connected bag): only checking and giving. */
  prefilled: boolean;
  /** When the nurse starts it. */
  readyAt: number;
  startedAt: number | null;
  label: string;
  /** Why the consequence is unknown, if it is. */
  outOfModel: string | null;
  /** Round 5: time the nurse is busy with it (preparing, checking, connecting). */
  prep: number;
  /** Round 5: waiting that is not the nurse's time (the blood bank). */
  wait: number;
  /** Round 5: who gives it: a ward nurse (one at a time each) or the resuscitation team's medication member. */
  lane: 'vpk' | 'rea';
  /** Round 5: which ward nurse (0 or 1), and when she began with it. */
  nurse: number | null;
  prepStart: number | null;
  /** Round 5: withdrawn before the start. */
  cancelledAt: number | null;
}

/**
 * Round 5: a phone consult as the colleague heard it. The colleague knows only what the caller said: the values named
 * (compared afterwards with what the monitor showed) and the request.
 */
/** Round 5b: one MDO: what was asked, what the learner proposed, and what the team decided (and why). */
export interface MdoRecord {
  id: number;
  kind: 'gepland' | 'op_verzoek';
  openedAt: number;
  question: string;
  roles: string[];
  /** When the decision fell (null while open, or when the case ended first). */
  t: number | null;
  choice: MdoOption | null;
  why: string;
  /** The team took the learner's proposal over: it was defensible at that moment. */
  adopted: boolean;
  /** What the team decided (null: no decision, for example "first pace"). */
  decision: MdoOption | null;
  text: string;
  executed: string;
  /** The patient at the decision (what the team saw at the bed). */
  state: { map: number; hr: number; cvp: number; spo2: number | null; ci: number; lactate: number; drain: number };
}

export interface Consult {
  t: number;
  who: string;
  label: string;
  heard: Partial<Record<ReportKey, number>>;
  shown: Partial<Record<ReportKey, number>>;
  /** Named, but further from the monitor than the register tolerance. */
  wrong: ReportKey[];
  /** Core values of this patient the caller did not name. */
  missing: ReportKey[];
  request: SbarRequest;
  verdicts: { proposal: ProposalDetail['id']; verdict: 'akkoord' | 'bezwaar' | 'neutraal' | 'buiten_rol' }[];
  /** reanimatie: short call in an arrest; onvolledig: SBAR not filled in; wedervraag: values or question missing; advies: the colleague could help. */
  kind: 'reanimatie' | 'onvolledig' | 'wedervraag' | 'advies';
  /** A scenario answer fitted the values heard (the colleague's reasoning, which may name a working diagnosis). */
  reasoned: boolean;
  comes: boolean;
  text: string;
}

export interface LoggedAction {
  step: number;
  t: number;
  action: RunnerAction;
}

/** Runlog (§6): engine version, scenario version, seed and every action with simulation time. */
export interface RunLog {
  format: 'dsim-runlog/1';
  engine_version: string;
  scenario_id: string;
  scenario_version: string;
  seed: number;
  /** Round 6: the patient variant (0: the patient as the case describes; absent in older runlogs). */
  variant?: number;
  layer: Exclude<Layer, 'L0'>;
  level: Level;
  dt: number;
  created: string;
  actions: LoggedAction[];
  end_step: number | null;
  end_reason: EndReason | null;
  outcome_hash: string | null;
  /**
   * Round 8c.1: this run was set back from an earlier finished run (its outcome hash) to the start of step `stap`, and
   * played on from there. Absent in a run played from the start; older runlogs stay valid and replay unchanged.
   */
  teruggezet?: { outcome_hash: string; stap: number };
}

export type EndReason = 'gestabiliseerd' | 'verslechterd' | 'overleden' | 'tijd verstreken' | 'beëindigd';
/** 'scenario' = a scripted change without a visible message: hidden during play, shown in the debrief. */
export type LogKind = 'gebeurtenis' | 'actie' | 'opdracht' | 'alarm' | 'uitslag' | 'bevinding' | 'interpretatie' | 'oproep' | 'besluit' | 'waarschuwing' | 'systeem' | 'scenario';
export interface LogEntry {
  t: number;
  kind: LogKind;
  /** What the learner sees during play. */
  text: string;
  ref?: string;
  /** Fuller text for after the run (debrief, logbook after the end): it may name what the learner had to recognise. */
  detail?: string;
}

export interface TrendPoint {
  t: number;
  hr: number;
  map: number;
  sbp: number;
  dbp: number;
  cvp: number;
  pap: number;
  lap: number;
  sao2: number;
  svo2: number;
  co: number;
  ci: number;
  lactate: number;
  ph: number;
  paco2: number;
  pao2: number;
  etco2: number;
  urine: number;
  temp: number;
  rr: number;
  fio2: number;
  svr: number;
  pvr: number;
  rhythm: string;
  arrest: boolean;
}

export interface AlarmEpisode {
  id: string;
  label: string;
  priority: AlarmStatus['priority'];
  start: number;
  end: number | null;
}

const TREND_EVERY_S = 10; // §8.6: trends with one point per 10 s

const fmtNum = (v: number, d = 0) => (Number.isFinite(v) ? v.toFixed(d).replace('.', ',') : '–');

export function describeAction(a: RunnerAction, s: Scenario, weightKg: number, kind: OrderKind | 'geweigerd' | null = null): string {
  switch (a.type) {
    case 'fluid_bolus':
      return `Vochtbolus ${a.fluid === 'ery' ? 'erytrocyten' : a.fluid} ${fmtNum(a.volumeMl)} mL (${fmtNum(a.volumeMl / weightKg, 1)} mL/kg) in ${fmtNum(a.durationS / 60)} min`;
    case 'infusion_set':
      if (a.standby) return kind === 'geweigerd' ? `${a.drug} op stand-by (niet uitgevoerd)` : `${a.drug} op stand-by`;
      // IC 17.1: a resume is named as such where the order is known (rewind and what-if lists).
      if (kind === 'infuus_hervat' && a.dose > 0) return `${a.drug} hervat (${fmtNum(a.dose, a.dose < 1 ? 2 : 1)})`;
      return a.dose > 0 ? `${a.drug === 'ino' ? 'iNO' : a.drug} naar ${fmtNum(a.dose, a.dose < 1 ? 2 : 1)}` : `${a.drug === 'ino' ? 'iNO' : a.drug} gestopt`;
    case 'drug_bolus':
      return `Bolus ${a.drug} ${fmtNum(a.dose, 2)} per kg`;
    case 'vent_set':
      return `Beademing: ${[a.fio2 !== undefined ? `FiO2 ${fmtNum(a.fio2, 2)}` : '', a.peep !== undefined ? `PEEP ${fmtNum(a.peep)}` : '', a.rr !== undefined ? `frequentie ${fmtNum(a.rr)}` : '', a.vtMl !== undefined ? `Vt ${fmtNum(a.vtMl)} mL` : ''].filter(Boolean).join(', ')}`;
    case 'o2_device':
      return `Zuurstof: ${a.device}${a.fio2 !== undefined ? ` FiO2 ${fmtNum(a.fio2, 2)}` : ''}${a.peep ? ` ${fmtNum(a.peep)} cmH2O` : ''}${a.flowLpm ? ` ${fmtNum(a.flowLpm)} L/min` : ''}`;
    case 'lab_request':
      return `Aangevraagd: ${a.test}`;
    case 'call':
      return `Gebeld: ${(TEAM_ROLES as readonly string[]).includes(a.who) ? teamLabel(a.who as TeamRole, isChild(s)) : a.who}${a.come ? ', gevraagd te komen' : ''}${sbarQuality(a.sbar).complete ? '' : ' (SBAR onvolledig)'}`;
    case 'extra_nurse':
      return 'Tweede verpleegkundige gevraagd';
    case 'mdo_request':
      return 'Team bijeengeroepen voor een besluit (MDO)';
    case 'mdo':
      return `MDO, jouw voorstel: ${MDO_SHORT[a.choice]}`;
    case 'clue_request':
      return 'Aanwijzing gevraagd';
    case 'order_cancel':
      return `Opdracht ${a.orderId} intrekken`;
    case 'rea_alarm':
      return 'Reanimatiesein gegeven';
    case 'exam':
      return `Onderzoek: ${EXAM_LABEL[a.part].charAt(0).toLowerCase()}${EXAM_LABEL[a.part].slice(1)}`;
    case 'interpret':
      return `Interpretatie vastgelegd (uitslag ${a.labId})`;
    case 'decision':
      return `Besluit: ${s.available_actions.decisions.find((c) => c.id === a.what)?.label ?? a.what}`;
    case 'reintubate':
      return 'Reïntubatie';
    case 'suction':
      return 'Tube uitgezogen';
    case 'physio':
      return 'Fysiotherapie en mobilisatie';
    case 'mute':
      return 'Alarmgeluid gepauzeerd';
    case 'zero_transducer':
      return `Transducer ${a.channel} genuld`;
    case 'defibrillate':
      return `${a.sync ? 'Gesynchroniseerde cardioversie' : 'Defibrillatie'} ${fmtNum(a.joules)} J (${fmtNum(a.joules / weightKg, 1)} J/kg)`;
    case 'cpr':
      return a.on ? 'Borstcompressies gestart' : 'Borstcompressies gestopt';
    case 'rhythm_check':
      return 'Ritme- en pulscontrole';
    case 'stop_resus':
      return 'Reanimatie gestaakt';
    case 'pacing_set':
      return a.mode === 'uit' ? 'Pacing uit' : `Pacing ${a.mode} ${fmtNum(a.rate)}/min${a.maxOutput ? ', maximale output' : ''}`;
    case 'resternotomy':
      return 'Spoedresternotomie op de IC';
    case 'reexploration':
      return 'Re-exploratie aangevraagd (OK)';
    case 'drain_strip':
      return 'Drains gestript/gemolken';
    case 'ecmo':
      return a.flowLpm > 0 ? `VA-ECMO aangevraagd, doelflow ${fmtNum(a.flowLpm, 1)} L/min` : 'VA-ECMO gestopt';
    case 'iabp':
      return a.on ? 'IABP gestart' : 'IABP gestopt';
    case 'cooling':
      return `Actief koelen naar ${fmtNum(a.targetC, 1)} °C`;
    default:
      return a.type;
  }
}


/** "a", "a en b", "a, b en c". */
/** A fraction as a percentage (saturation). */
const PERCENT = 100;
/** mL per L, and one decimal for a flow in L/min. */
const ML_PER_L = 1000;
const FLOW_DECIMALS = 10;
/** Floating-point slack when stepping through temperatures. */
const EPS_TEMP = 1e-9;

/** "Kinderintensivist (supervisor)" → "kinderintensivist (supervisor)", inside a sentence. */
function lowerFirst(x: string): string {
  return x.charAt(0).toLowerCase() + x.slice(1);
}

function joinNl(xs: string[]): string {
  return xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} en ${xs[xs.length - 1]}`;
}

const HEARD_UNIT: Partial<Record<ReportKey, string>> = { spo2: ' %', drain: ' mL/u' };
/** "MAP 52, hartfrequentie 110, saturatie 97 %": what the colleague heard. */
export function heardList(heard: Partial<Record<ReportKey, number>>): string {
  const keys = REPORT_KEYS.filter((k) => heard[k] !== undefined);
  return keys.length ? joinNl(keys.map((k) => (Number.isFinite(heard[k]) ? `${REPORT_LABEL[k]} ${nlNumber(Math.round(heard[k] as number))}${HEARD_UNIT[k] ?? ''}` : `${REPORT_LABEL[k]} niet te meten`))) : 'geen waarden';
}

const PLACEHOLDER_KEY: Record<string, ReportKey> = { map: 'map', hr: 'hr', cvp: 'cvp', pap: 'pap', spo2: 'spo2', drain: 'drain', rr: 'rr' };
/** Fill {map}, {hr}, ... with what the colleague heard (not the monitor). */
function fillHeard(text: string, heard: Partial<Record<ReportKey, number>>, d: Displayed): string {
  return text.replace(/\{(\w+)\}/g, (all, k: string) => {
    const key = PLACEHOLDER_KEY[k];
    if (key) return Number.isFinite(heard[key]) ? nlNumber(Math.round(heard[key] as number)) : 'onbekend';
    return k === 'rhythm' ? RHYTHM_SPOKEN[d.rhythm] ?? 'onbekend' : all;
  });
}
/** Every value the text names was heard. */
function placeholdersHeard(text: string, heard: Partial<Record<ReportKey, number>>): boolean {
  return [...text.matchAll(/\{(\w+)\}/g)].every((m) => {
    const key = PLACEHOLDER_KEY[m[1] ?? ''];
    return !key || Number.isFinite(heard[key]);
  });
}

const ACRONYM: Record<string, string> = { fio2: 'de FiO2', 'fi o2': 'de FiO2', o2: 'zuurstof', ddd: 'DDD', vvi: 'VVI', aai: 'AAI', ecmo: 'ECMO', iabp: 'IABP', ecls: 'ECLS', ino: 'iNO', ntg: 'NTG', ok: 'OK', cpap: 'CPAP', niv: 'NIV', ffp: 'FFP', pcc: 'PCC', txa: 'TXA', vad: 'VAD', tte: 'TTE', tee: 'TEE' };
/** Round 5: the colleague's answer to one proposal, in the caller's own word. */
function proposalReply(p: ProposalDetail, verdict: 'akkoord' | 'bezwaar' | 'neutraal', phone?: string, notRunning?: boolean): string {
  const w = ACRONYM[p.word] ?? p.word;
  // "iNO" keeps its own capitals at the start of a sentence.
  const W = w === w.toLowerCase() ? w.charAt(0).toUpperCase() + w.slice(1) : w;
  if (p.stop) {
    // Lowering or stopping: the colleague answers as tapering, which is never more than was asked.
    if (notRunning) return `Er loopt nu geen ${w}.`;
    if (verdict === 'akkoord') return `Akkoord: ${w} afbouwen, en kijk wat er gebeurt.`;
    if (verdict === 'bezwaar') return phone ?? `${W} afbouwen zou ik nu niet doen.`;
    return `${W} afbouwen kan; kijk wat er gebeurt.`;
  }
  if (verdict === 'akkoord') return `Akkoord met ${w}.`;
  if (verdict === 'bezwaar') return phone ?? `Met ${w} zou ik nu wachten: dat past niet bij wat je me vertelt.`;
  return `${W}: daar heb ik geen bezwaar tegen, maar wat verwacht je ervan? Beoordeel het effect.`;
}

function clockStartSeconds(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return ((h ?? 0) * 60 + (m ?? 0)) * 60;
}

export function getVariable(s: Snapshot, d: Displayed | null, name: string): number {
  switch (name) {
    case 'pap_map_ratio':
      return s.pap / Math.max(1, s.map);
    case 'spo2_display':
      return d?.spo2 ?? Number.NaN;
    case 'fib':
    case 'plt':
    case 'heparin':
    case 'factor':
      return s.coag ? s.coag[name] : Number.NaN;
    case 'arrest':
      return s.arrest ? 1 : 0;
    case 'pulse':
      return s.pulse ? 1 : 0;
    case 'intubated':
      return s.vent.mode === 'mechanical' ? 1 : 0;
    // Round 5b: an inotrope runs (dobutamine, milrinone or adrenaline), and the ventricles are paced.
    case 'inotrope':
      return (s.infusions.dobutamine ?? 0) > 0 || (s.infusions.milrinon ?? 0) > 0 || (s.infusions.adrenaline ?? 0) > 0 ? 1 : 0;
    case 'paced':
      return s.paced ? 1 : 0;
    default: {
      const v = (s as unknown as Record<string, unknown>)[name];
      return typeof v === 'number' ? v : Number.NaN;
    }
  }
}

function holds(c: Condition, s: Snapshot, d: Displayed | null): boolean {
  const v = getVariable(s, d, c.variable);
  if (!Number.isFinite(v)) return false;
  switch (c.op) {
    case '<': return v < c.value;
    case '<=': return v <= c.value;
    case '>': return v > c.value;
    case '>=': return v >= c.value;
  }
}

/**
 * Engine events whose message would do the learner's recognition for them (a rhythm name, "PEA", "circulatory
 * arrest"). During play they stay hidden: the monitor, the alarms and the patient show what happened. After the run
 * they appear in the logbook and the debrief.
 */
const HIDDEN_DURING_PLAY = new Set(['ritme', 'conversie', 'pea', 'arrest']);
/** What a device reports after a shock: that it was given, not what the rhythm is now. */
const PLAY_TEXT: Record<string, string> = {
  schok_succes: 'Schok afgegeven.', schok_zonder_succes: 'Schok afgegeven.', schok_niet_geindiceerd: 'Schok afgegeven.', schok_vf: 'Schok afgegeven.', schok_ongesync: 'Schok afgegeven.',
  cardioversie_succes: 'Gesynchroniseerde schok afgegeven.', cardioversie_zonder_succes: 'Gesynchroniseerde schok afgegeven.', cardioversie_jet: 'Gesynchroniseerde schok afgegeven.', cardioversie_sinus: 'Gesynchroniseerde schok afgegeven.',
  geen_schok: 'Geen schok afgegeven: de synchronisatie vindt geen R-top.',
  rosc: 'De arteriële curve komt terug.',
};

/** Short names of the result types in log lines. */
export const TEST_NAME: Record<InterpretableTest, string> = { ecg: 'ECG', abg: 'arterieel bloedgas', vbg: 'veneus bloedgas', co: 'output-meting', echo: 'echo', cxr: 'thoraxfoto', coag: 'stollingsonderzoek' };

/** Engine events that a device or the team would report directly (shown as a pop-up). */
const DEVICE_FEEDBACK = new Set(['pacing_geen_draden', 'cpr_zonder_arrest', 'geen_schok', 'schok_niet_geindiceerd', 'cardioversie_jet', 'cardioversie_sinus', 'geen_sternotomie', 'heroperatie', 'ok_open', 'borstkas_open', 'bloeding_gestopt', 'ecmo_loopt', 'stop_resus']);

const RHYTHM_SPOKEN: Record<string, string> = { sinus: 'een georganiseerd ritme', af: 'een onregelmatig ritme', jet: 'een snelle regelmatige tachycardie', avb3: 'een trage frequentie', vt: 'een brede-complexentachycardie', vf: 'geen output', asystole: 'geen output', pea: 'geen output' };

/** Fill {map}, {hr}, {cvp}, {pap}, {spo2}, {etco2}, {rr}, {drain} and {rhythm} with what the monitor shows now. */
export function fillPlaceholders(text: string, d: Displayed): string {
  const n = (v: number | null | undefined) => (v === null || v === undefined || !Number.isFinite(v) ? 'onbekend' : String(Math.round(v)));
  const map: Record<string, string> = {
    map: n(d.map), hr: n(d.hr), cvp: n(d.cvp), pap: n(d.pap), spo2: n(d.spo2), etco2: n(d.etco2), rr: n(d.rr), drain: n(d.drainMlH),
    rhythm: RHYTHM_SPOKEN[d.rhythm] ?? 'onbekend',
  };
  return text.replace(/\{(\w+)\}/g, (all, k: string) => map[k] ?? all);
}

/** Simple, fast, deterministic 53-bit string hash (cyrb53) for replay comparison. */
export function hashString(str: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
}

export interface RunnerOptions {
  seed?: number;
  layer?: Exclude<Layer, 'L0'>;
  dt?: number;
  level?: Level;
  /**
   * Round 6: the patient variant. 0 (default) is the patient as the case describes it, as in the example runs. Any
   * other number draws the case's variation list and the severity of its course from that number: the same number
   * gives the same patient.
   */
  variant?: number;
  /** Round 8c.2: keep a trace of the run (chance state per step, what each action got). Off in a normal run. */
  trace?: boolean;
  /** Round 8c.2: hold chance, result numbers and order numbers to those of an earlier run (a what-if variant). */
  follow?: FollowPlan;
}

/**
 * Round 8c.2: what one learner action got in a run. Actions are known by their place in the runlog of the original
 * run, so that a variant with one action left out or moved finds back the same request and the same order.
 */
export interface ActionTrace {
  /** The step in which it was carried out. */
  step: number;
  /** The result number of a request or an examination, and the lab draw of a request (the lab stream before it). */
  labId?: number;
  labRng?: number;
  /** The order number of an action that became an order. */
  orderId?: number;
  /**
   * What it gave: the log lines it wrote when it was carried out, and the engine events its own engine actions raised
   * when the engine applied them (review R8c B3: not the events of other actions in that step, nor of the step itself).
   */
  log: string[];
  events: string[];
  /** The rhythm and whether there was an arrest when it was carried out. */
  rhythm: string;
  arrest: boolean;
}

/** Round 8c.2: the trace of a run: per step at its start the patient's and the monitor's chance state, and per action. */
export interface RunTrace {
  rngAt: number[];
  monitorAt: number[];
  /** "rhythm|1" with an arrest, "rhythm|0" without, at the start of each step. */
  stateAt: string[];
  /** By the action's place in the runlog of the run being followed (or of this run). */
  actions: (ActionTrace | undefined)[];
  /**
   * Review R8c B3: engine events that belong to no single learner action: those of the step itself (ROSC, an arrest,
   * a conversion) and those of the scenario's timeline and of orders that started.
   */
  stepEvents: EngineEvent[];
}

/** Round 8c.2: what a variant follows: the original's chance state per step and what each of its actions got. */
export interface FollowPlan {
  rngAt: readonly number[];
  actions: readonly (ActionTrace | undefined)[];
}

/** Round 6: perturbations a severity factor scales on their log scale (a multiplier of 1 is no deviation). */
const SEVERITY_MULTIPLIERS = new Set<PerturbTarget>(['svr_mult', 'pvr_mult', 'contractility_mult', 'contractility_rv_mult', 'contractility_lv_mult', 'hr_mult', 'vo2_mult', 'vasopressor_sensitivity', 'hb_mult']);
/** Round 6: perturbations a severity factor scales linearly (rates and amounts). Temperature and drain patency stay. */
const SEVERITY_AMOUNTS = new Set<PerturbTarget>(['vu_shift_ml', 'volume_loss_ml_min', 'shunt_atel', 'drain_ml_h', 'bleed_ml_h']);
/** Structural: a fraction such as the shunt stays below one. */
const MAX_FRACTION = 0.95;

/** Round 6: a timeline perturbation for a patient whose course is `s` times as severe as the case describes. */
export function scaleSeverity(target: PerturbTarget, value: number, s: number): number {
  if (SEVERITY_MULTIPLIERS.has(target)) return value > 0 ? Math.pow(value, s) : value;
  if (SEVERITY_AMOUNTS.has(target)) return target === 'shunt_atel' ? Math.min(MAX_FRACTION, value * s) : value * s;
  return value;
}

/** Round 6: whether a timeline perturbation can carry the severity of the course. */
export function severityScales(target: PerturbTarget): boolean {
  return SEVERITY_MULTIPLIERS.has(target) || SEVERITY_AMOUNTS.has(target);
}

/** Level effects on the team around the learner (§ levels): how fast help arrives. */
const CALL_DELAY_FACTOR: Record<Level, number> = { 'co-assistent': 0.5, aios: 1, specialist: 1.5 };

/** Scenario runner (§7): reads the scenario, drives the engine, records actions and hands the runlog to scoring. */
/** Step of the runner (s) when none is given: the ICU runs in whole seconds. Structural, not clinical. */
export const DEFAULT_RUNNER_DT = 1;

export class ScenarioRunner {
  readonly scenario: Scenario;
  readonly runlog: RunLog;
  readonly params: ResolvedParameters;
  readonly mp: MonitorParams;
  readonly channels: Channel[];
  patient: PatientState;
  snap: Snapshot;
  monitor: MonitorState;
  display: Displayed;
  alarms: AlarmState;
  alarmEpisodes: AlarmEpisode[] = [];
  labsPending: LabResult[] = [];
  labs: LabResult[] = [];
  log: LogEntry[] = [];
  trend: TrendPoint[] = [];
  /**
   * Pending messages from colleagues. A consult is a phone call: the answer follows what the caller could see at the
   * moment of calling and the quality of the handover. A colleague who comes, and the resuscitation team, report on
   * arrival what they find then.
   */
  calls: { at: number; who: string; label: string; phase: 'telefoon' | 'aankomst'; text: string; delivered: boolean }[] = [];
  /** Round 5: the team (the same roles in every case) and the consults as the colleague heard them. */
  readonly team: TeamMember[];
  consults: Consult[] = [];
  /** Round 5b: every MDO in this run; the open one, if any. */
  mdos: MdoRecord[] = [];
  mdoOpen: MdoRecord | null = null;
  private mdoGather: number | null = null;
  private mdoPlannedHeld = false;
  /** Round 5b: a re-exploration was asked for (waiting for the surgeon, on its way, or done). */
  private reexplorationAsked = false;
  /** Round 5: ward nurses for the orders (a second one on request), actions waiting for a colleague, and the CPR clock. */
  nurses = 1;
  private waiting: { role: string; action: RunnerAction }[] = [];
  private release: RunnerAction[] = [];
  private reaCycleFrom: number | null = null;
  private anchorsSeen = new Set<string>();
  status: 'running' | EndReason = 'running';
  newAlarms: AlarmStatus[] = [];
  private queue: RunnerAction[] = [];
  /** Round 4: orders in the order given, with their start. */
  orders: Order[] = [];
  /** Round 4: moments from which the course is outside what the model computes (unknown consequence). */
  outOfModel: { t: number; reason: string }[] = [];
  private orderCounter = 0;
  private labRng: number;
  private labCounter = 0;
  /** Round 8c.2: the trace of this run (only when asked for), and the plan a variant follows (null in a normal run). */
  trace: RunTrace | null = null;
  follow: { plan: FollowPlan; labMax: number; orderMax: number; labExtra: number; orderExtra: number } | null = null;
  /** Round 8c.2: per queued action, its place in the runlog of the run being followed (null: its place in this runlog). */
  private queueOrigin: (number | null)[] = [];
  /** Round 8c.2: the place of the action being carried out (null between actions). */
  private curOrigin: number | null = null;
  private stableFor = 0;
  private badFor = 0;
  private warningsSeen = 0;
  private eventsSeen = 0;
  private firedOnce = new Set<string>();
  readonly level: Level;
  /** Round 17.1: the state at t = 0, for the handover's templates and conditions (R3, R5, H3). */
  readonly start: StartState;
  /** Round 17.1 (F10): pumps on stand-by, with the dose they keep. */
  private standby: Partial<Record<string, number>> = {};
  /** Round 17.1 (L3, L4): the lumen each pump runs on (drug id or "onderhoud" → "access/lumen"). */
  private lumens = new Map<string, string>();
  /** IC 17.1: per index in the runlog, the kind of order the action became (rewind and what-if lists name it). */
  private actionOrders = new Map<number, OrderKind>();
  /** IC 17.1 (tegenlezing B, T2): the runlog indices of stand-bys that were refused. */
  private refusedActions = new Set<number>();
  /**
   * Review R17.1 B3: pumps started without an order (the propofol of a reintubation), with how many orders were given
   * before; the fold of a pump takes them in their place among the orders.
   */
  private directStarts: { drug: InfusionSetAction['drug']; dose: number; before: number; t: number }[] = [];
  /** Round 17.1 (H8): the clues given on request, in order. */
  private clueLog: { t: number; text: string }[] = [];
  /** Round 6: the patient variant (0: the standard patient) and how severe the course is for this patient (1: as described). */
  readonly variant: number;
  readonly severity: number;

  constructor(scenario: Scenario, opts: RunnerOptions = {}) {
    this.scenario = scenario;
    const v = Number(opts.variant ?? 0);
    this.variant = Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
    const variant = this.variant;
    // A patient variant also has its own monitor noise, lab scatter and chance events (a shock that works or not).
    const seed = opts.seed ?? (variant ? deriveSeed(scenario.variability.seed, `patient ${variant}`) : scenario.variability.seed);
    const layer = opts.layer ?? scenario.layer ?? 'L5';
    this.level = opts.level ?? (scenario.levels.includes('aios') ? 'aios' : (scenario.levels[0] ?? 'aios'));
    const dt = opts.dt ?? DEFAULT_RUNNER_DT;
    const reg = defaultRegister();
    const pt = scenario.patient;
    const population = scenario.population_profile.population;
    let r = resolveParameters(reg, { population, ageYears: pt.age_years, weightKg: pt.weight_kg });
    r = applyOverrides(r, scenario.population_profile.parameter_overrides, `scenario ${scenario.id} (profiel)`, scenario.clinical_review.validation_status);
    r = applyOverrides(r, pt.baseline, `scenario ${scenario.id} (patiënt)`, scenario.clinical_review.validation_status);
    if (variant && scenario.variability.sample.length) {
      const rng = new Rng(deriveSeed(variant, `patient:${scenario.id}`));
      r = sampleParameters(r, scenario.variability.sample, () => rng.uniform(), `patiënt ${variant}`);
    }
    const course = scenario.variability.course;
    if (variant && course) {
      const rng = new Rng(deriveSeed(variant, `course:${scenario.id}`));
      this.severity = 1 + triangular(() => rng.uniform()) * course.spread;
    } else this.severity = 1;
    this.params = r;
    this.mp = readMonitorParams(r.values);
    this.team = teamFor(scenario, this.mp.team);
    this.channels = scenario.monitor.channels;
    this.patient = createPatient({
      layer, population, ageYears: pt.age_years, weightKg: pt.weight_kg, heightCm: pt.height_cm,
      values: r.values, seed, reflex: true,
      initial: { ...pt.initial, ventilation: { ...pt.initial.ventilation } },
    });
    this.snap = snapshot(this.patient);
    this.monitor = createMonitor(deriveSeed(seed, 'monitor'), this.snap.sao2);
    const m = measure(this.snap, this.monitor, this.mp, dt, pt.weight_kg);
    this.monitor = m.state;
    this.display = m.display;
    this.alarms = createAlarmState();
    this.labRng = deriveSeed(seed, 'lab');
    if (opts.trace) this.trace = { rngAt: [], monitorAt: [], stateAt: [], actions: [], stepEvents: [] };
    if (opts.follow) {
      const ids = (k: 'labId' | 'orderId') => Math.max(0, ...opts.follow!.actions.map((x) => x?.[k] ?? 0));
      this.follow = { plan: opts.follow, labMax: ids('labId'), orderMax: ids('orderId'), labExtra: 0, orderExtra: 0 };
    }
    this.runlog = {
      format: 'dsim-runlog/1', engine_version: ENGINE_VERSION, scenario_id: scenario.id, scenario_version: scenario.version,
      seed, variant, layer, level: this.level, dt, created: new Date().toISOString(), actions: [], end_step: null, end_reason: null, outcome_hash: null,
    };
    this.start = { display: structuredClone(this.display), snap: structuredClone(this.snap), maintenanceMlH: this.patient.maintenanceMlH };
    for (const [k, v] of Object.entries(scenario.pump_lumens)) this.lumens.set(k, v);
    this.log.push({ t: 0, kind: 'systeem', text: `Start dienst: ${scenario.patient.bed}, ${scenario.patient.procedure}`, detail: `Start scenario ${scenario.id}: ${scenario.title}` });
    this.recordTrend();
  }

  get t() {
    return this.patient.t;
  }
  get stepIndex() {
    return this.patient.step;
  }
  get weightKg() {
    return this.scenario.patient.weight_kg;
  }

  /** Time of day on the ward clock (HH:MM) for simulation time t. */
  clock(t = this.t): string {
    const s = (clockStartSeconds(this.scenario.patient.clock_start) + Math.floor(t)) % 86400;
    return `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}`;
  }

  /** Round 17.1 (R5): does a condition hold for the state at t = 0? */
  holdsAtStart(c: Condition): boolean {
    return holds(c, this.start.snap, this.start.display);
  }

  /**
   * IC 17.1: the kind of order the action at this index of the runlog became, "geweigerd" for a refused stand-by, or
   * null when it gave no order.
   */
  orderKindAt(index: number): OrderKind | 'geweigerd' | null {
    if (this.refusedActions.has(index)) return 'geweigerd';
    return this.actionOrders.get(index) ?? null;
  }

  /**
   * IC 17.1: why a stand-by is refused, or null. iNO runs at the ventilator, not on a pump (tegenlezing B, T6); a pump on
   * stand-by already, or one that will not run after the orders that wait, keeps nothing (lezer A T1/T3, lezer B T8).
   */
  private standbyRefusal(drug: InfusionSetAction['drug']): string | null {
    const label = DRUGS[drug].label.nl;
    if (drug === 'ino') return `Stand-by niet uitgevoerd: ${label} loopt via de ventilator, niet via een pomp.`;
    if (this.pumpRunsOrWaits(drug)) return null;
    const f = this.foldPump(drug);
    return f.kept !== undefined ? `Stand-by niet uitgevoerd: ${label} staat al op stand-by.` : `Stand-by niet uitgevoerd: ${label} loopt niet.`;
  }

  /**
   * IC 17.1 (tegenlezing T1, T3): the pump runs once the orders that are not withdrawn have been carried out. The same
   * fold as the stand-by: a stand-by on a pump that will not run (it never ran, a stop or a stand-by is still waiting)
   * keeps nothing and is refused.
   */
  private pumpRunsOrWaits(drug: InfusionSetAction['drug']): boolean {
    return this.foldPump(drug).dose > 0;
  }

  /** Round 17.1 (F10): the dose a pump on stand-by keeps, or null when it is not on stand-by. */
  standbyDose(drug: string): number | null {
    return this.standby[drug] ?? null;
  }

  /** Round 17.1 (L3, L4): the lumen a pump runs on ("access/lumen"), or null (not running, or no free lumen). */
  lumenOf(pump: string): string | null {
    return this.lumens.get(pump) ?? null;
  }

  /** Round 17.1 (H8): the clues given so far on request. */
  cluesGiven(): readonly { t: number; text: string }[] {
    return this.clueLog;
  }

  /** Round 17.1 (L2): the lines and drains this patient has, from the access list (one source). */
  findingsLines(): { cvc: boolean; pac: boolean; la: boolean; drains: boolean } {
    const has = (k: string) => this.scenario.access.some((a) => a.kind === k);
    return { cvc: has('cvc'), pac: has('pac'), la: has('la_lijn'), drains: has('drain') };
  }

  /**
   * Queue a learner action; it is applied at the start of the next step and written to the runlog. `origin` (round
   * 8c.2, a variant only): the action's place in the runlog of the run being followed.
   */
  act(a: RunnerAction, origin?: number): void {
    if (this.status !== 'running') return;
    this.queue.push(a);
    this.queueOrigin.push(origin ?? null);
  }

  /**
   * Review R17.1 B5: a clue takes no time: it is given and written to the runlog at once, also while the clock is paused,
   * so that ending the run straight after keeps it. A replay gives it in the same step, at the same time.
   */
  requestClue(origin?: number): void {
    if (this.status !== 'running') return;
    const a: RunnerAction = { type: 'clue_request' };
    // Tegenlezing R17.1 A T1: like an action of a step, its trace (what-if compares it by its place in the runlog).
    const at = origin ?? this.runlog.actions.length;
    const logFrom = this.log.length;
    this.runlog.actions.push({ step: this.stepIndex, t: this.t, action: a });
    this.log.push({ t: this.t, kind: 'actie', text: describeAction(a, this.scenario, this.weightKg) });
    this.handle(a);
    if (this.trace) this.trace.actions[at] = { step: this.stepIndex, log: this.log.slice(logFrom).map((e) => e.text), events: [], rhythm: this.patient.rhythm.kind, arrest: this.patient.arrest.active };
  }

  /** Actions given but not yet carried out (they take effect at the next step; while paused they wait). */
  queued(): readonly RunnerAction[] {
    return this.queue;
  }

  activeAlarms(): AlarmStatus[] {
    return activeAlarms(this.alarms);
  }
  muted(): boolean {
    return this.t < this.alarms.mutedUntil;
  }

  /** An order for the nurse, or null for an action the learner does directly. */
  private makeOrder(a: RunnerAction, t: number): Order | null {
    const plan = this.planOrder(a, t);
    if (!plan) return null;
    const n = ++this.orderCounter;
    return { id: this.followedId('orderId', n), ...plan };
  }

  /**
   * Round 8c.2: the number of a new order or result. In a normal run the counter; in a variant the number the same
   * action got in the original, or a fresh number above all of the original's (an order the original did not have).
   */
  private followedId(k: 'labId' | 'orderId', n: number): number {
    const f = this.follow;
    if (!f) return n;
    const planned = this.curOrigin === null ? undefined : f.plan.actions[this.curOrigin]?.[k];
    if (planned !== undefined) return planned;
    return k === 'labId' ? f.labMax + ++f.labExtra : f.orderMax + ++f.orderExtra;
  }

  /** Round 5: plan the ward nurses' work again (after a new order, a withdrawn one, or a second nurse). */
  private reschedule(now = this.t) {
    const plan = scheduleOrders(this.orders, now, this.nurses);
    for (const o of this.orders) {
      const x = plan.get(o.id);
      if (!x) continue;
      o.nurse = x.nurse;
      o.prepStart = x.prepStart;
      o.readyAt = x.readyAt;
    }
  }

  /** What an order would be (kind, ready-at-bed, start) without giving it: for the prescribing panel. */
  planOrder(a: RunnerAction, t: number = this.t): Omit<Order, 'id'> | null {
    const d = this.mp.order;
    const ready = new Set(this.scenario.prefilled);
    let kind: OrderKind;
    let delay: number;
    let label: string;
    let prefilled = false;
    switch (a.type) {
      case 'infusion_set': {
        if (a.drug === 'ino') return null;
        const def = DRUGS[a.drug];
        // Review R17.1 B1: as on main, an order that waits (or waited and was withdrawn before it started) makes the next
        // order of that drug a change. Counting a withdrawn order as "not running" (tegenlezing T4) gave a runlog from
        // main another course with the same versions; the lumen of a withdrawn start is freed (L4, B6), its kind is not.
        const pending = this.orders.some((o) => o.startedAt === null && o.action.type === 'infusion_set' && o.action.drug === a.drug && o.action.dose > 0);
        const running = this.patient.drugs[a.drug].rate > 0 || pending;
        // Round 17.1 (F10): stand-by stops the pump as stopping does (the same delay); a pump on stand-by resumes as a
        // change of dose, since the syringe is still in it (S2).
        if (a.standby) {
          kind = 'infuus_standby';
          delay = d.infusionStop;
          label = `${def.label.nl} op stand-by`;
          break;
        }
        if (a.dose > 0 && this.standby[a.drug] !== undefined) {
          kind = 'infuus_hervat';
          delay = d.infusionChange;
          label = `${def.label.nl} hervat (${nlNumber(a.dose)} ${def.unit})`;
          break;
        }
        kind = a.dose <= 0 ? 'infuus_stop' : running ? 'infuus_wijzigen' : 'infuus_nieuw';
        prefilled = kind === 'infuus_nieuw' && ready.has(a.drug);
        delay = kind === 'infuus_stop' ? d.infusionStop : kind === 'infuus_wijzigen' ? d.infusionChange : prefilled ? d.prefilled : d.infusionNew;
        label = kind === 'infuus_stop' ? `${def.label.nl} stoppen` : kind === 'infuus_wijzigen' ? `${def.label.nl} naar ${nlNumber(a.dose)} ${def.unit}` : `${def.label.nl} ${nlNumber(a.dose)} ${def.unit} (nieuwe spuit)`;
        break;
      }
      case 'drug_bolus': {
        const def = DRUGS[a.drug];
        kind = 'bolus';
        prefilled = ready.has(a.drug);
        delay = prefilled ? d.prefilled : d.bolus;
        label = `${def.label.nl} ${nlNumber(a.dose)} ${def.unit}`;
        break;
      }
      case 'fluid_bolus': {
        kind = a.fluid === 'ery' ? 'bloed_ery' : a.fluid === 'ffp' ? 'bloed_ffp' : a.fluid === 'plt' ? 'bloed_plt' : 'vocht';
        prefilled = ready.has(a.fluid);
        delay = prefilled ? d.prefilled : kind === 'bloed_ery' ? d.bloodEry : kind === 'bloed_ffp' ? d.bloodFfp : kind === 'bloed_plt' ? d.bloodPlt : d.fluid;
        label = `${FLUID_NAME[a.fluid]} ${nlNumber(a.volumeMl)} mL in ${nlNumber(a.durationS / 60)} min`;
        break;
      }
      case 'o2_device': {
        kind = 'zuurstof';
        delay = d.oxygen;
        label = [O2_NAME[a.device], a.flowLpm !== undefined && a.device !== 'geen' ? `${nlNumber(a.flowLpm)} L/min` : '', a.fio2 !== undefined && a.device !== 'geen' ? `FiO2 ${nlNumber(a.fio2)}` : '', a.peep !== undefined && a.device === 'cpap' ? `${nlNumber(a.peep)} cmH2O` : ''].filter(Boolean).join(', ');
        break;
      }
      case 'order_unmodelled': {
        const item = formularyItem(a.item);
        kind = 'niet_gemodelleerd';
        prefilled = ready.has(a.item);
        delay = prefilled ? d.prefilled : d.unmodelled;
        label = `${item?.label ?? a.item} ${nlNumber(a.dose)} ${item?.unit ?? ''}`.trim();
        break;
      }
      default:
        return null;
    }
    // Round 5: who gives it, how long a nurse is busy with it, and how long it waits elsewhere (the blood bank). During
    // a resuscitation with the team at the bed, a bolus comes from the resuscitation box, given by the team.
    const rea = a.type === 'drug_bolus' && this.patient.arrest.active && this.present('reanimatieteam');
    const blood = !prefilled && (kind === 'bloed_ery' || kind === 'bloed_ffp' || kind === 'bloed_plt');
    const prep = rea ? d.reaTeam : blood ? Math.min(delay, d.bloodHandling) : delay;
    const wait = rea ? 0 : blood ? delay - prep : 0;
    const order: Omit<Order, 'id'> = {
      t, action: a, kind, prefilled, readyAt: t + wait + prep, startedAt: null, label, outOfModel: null,
      prep, wait, lane: rea ? 'rea' : 'vpk', nurse: null, prepStart: rea ? t : null, cancelledAt: null,
    };
    if (order.lane === 'vpk') {
      // Its start in the queue of the ward nurse(s), as if it were given now.
      const probe = Number.MAX_SAFE_INTEGER;
      const x = scheduleOrders([...this.orders, { ...order, id: probe }], t, this.nurses).get(probe);
      if (x) order.readyAt = x.readyAt;
    }
    return order;
  }

  /** The nurse starts an order: log it, mark an unknown consequence, and hand the engine what it computes. */
  private startOrder(o: Order, t: number): EngineAction[] {
    const a = o.action;
    const verb = o.kind === 'infuus_standby' || o.kind === 'infuus_hervat' ? 'Uitgevoerd' : o.kind === 'infuus_stop' ? 'Gestopt' : o.kind === 'infuus_wijzigen' ? 'Aangepast' : o.kind === 'bolus' || o.kind === 'niet_gemodelleerd' ? 'Toegediend' : 'Gestart';
    this.log.push({ t, kind: 'opdracht', text: `${verb}: ${o.label} (opgedragen ${this.clock(o.t)})`, ref: `gestart:${o.id}` });
    if (a.type === 'order_unmodelled') {
      o.outOfModel = `${o.label}: dit middel is in dit model niet gemodelleerd`;
      this.outOfModel.push({ t, reason: o.outOfModel });
      this.log.push({ t, kind: 'waarschuwing', text: `Gevolg onbekend: ${o.label} is in dit model niet gemodelleerd. Het model laat geen effect zien; het beloop vanaf nu is niet betrouwbaar.`, ref: `buiten_model:${o.id}` });
      return [];
    }
    if ((a.type === 'infusion_set' || a.type === 'drug_bolus') && a.dose > this.patient.p.drugs[a.drug].doseWarn) {
      const max = `${nlNumber(this.patient.p.drugs[a.drug].doseWarn)} ${DRUGS[a.drug].unit}`;
      o.outOfModel = `${o.label}: boven het gemodelleerde bereik (tot ${max})`;
      this.outOfModel.push({ t, reason: o.outOfModel });
      this.log.push({ t, kind: 'waarschuwing', text: `Gevolg onbekend: ${o.label} ligt boven het gemodelleerde bereik (tot ${max}). Wat deze dosis doet, berekent het model niet; het beloop vanaf nu is niet betrouwbaar.`, ref: `buiten_model:${o.id}` });
    }
    // The same for one bolus of fluid or blood above the modelled volume (round 4 own check: such a bolus looked harmless).
    const fluidMax = this.patient.p.fluid.modelMaxMlKg;
    if (a.type === 'fluid_bolus' && a.volumeMl / this.weightKg > fluidMax) {
      const max = `${nlNumber(fluidMax)} mL/kg per bolus`;
      o.outOfModel = `${o.label}: boven het gemodelleerde bereik (tot ${max})`;
      this.outOfModel.push({ t, reason: o.outOfModel });
      this.log.push({ t, kind: 'waarschuwing', text: `Gevolg onbekend: ${o.label} (${nlNumber(Math.round(a.volumeMl / this.weightKg))} mL/kg) ligt boven het gemodelleerde bereik (tot ${max}). Wat dit volume doet, berekent het model niet betrouwbaar; het beloop vanaf nu is niet betrouwbaar.`, ref: `buiten_model:${o.id}` });
    }
    // Round 17.1 (S1): for the engine a stand-by is a stop.
    return this.handle(a.type === 'infusion_set' && a.standby ? { type: 'infusion_set', drug: a.drug, dose: 0 } : a);
  }

  /**
   * Round 17.1: what an order does to the pumps when it is given or withdrawn. The stand-by of a drug follows from the
   * orders that are not withdrawn, in the order they were given, starting from the dose at t = 0 (tegenlezing T1, T3):
   * a stand-by keeps the dose the pump runs at, or is about to run at, after the orders before it; a resume or a stop
   * ends it. A drug that will run and has no lumen gets the first free one (L4, T4).
   */
  private noteOrder(o: Order): void {
    const a = o.action;
    if (a.type !== 'infusion_set') return;
    this.recomputeStandby(a.drug);
    if (a.dose > 0 && !a.standby && o.cancelledAt === null) this.takeLumen(a.drug);
  }

  /** L4: a pump that will run and has no lumen gets the first free one. */
  private takeLumen(drug: string): void {
    if (this.lumens.has(drug)) return;
    const used = new Set(this.lumens.values());
    const free = lumenKeys(this.scenario).find((k) => !used.has(k));
    if (free) this.lumens.set(drug, free);
  }

  /**
   * The pump after every order that is not withdrawn, in the order given, from the dose at t = 0: the dose it will run
   * at, the dose a stand-by keeps, and the waiting stand-by orders that keep nothing (their pump will not run).
   */
  private foldPump(drug: InfusionSetAction['drug']): { dose: number; kept: number | undefined; empty: Order[] } {
    let dose = this.start.snap.infusions[drug] ?? 0;
    let kept: number | undefined;
    const empty: Order[] = [];
    const direct = this.directStarts.filter((d) => d.drug === drug);
    for (const [i, x] of this.orders.entries()) {
      for (const d of direct) {
        if (d.before !== i) continue;
        kept = undefined;
        dose = d.dose;
      }
      if (x.cancelledAt !== null || x.action.type !== 'infusion_set' || x.action.drug !== drug) continue;
      const xa = x.action as InfusionSetAction;
      if (xa.standby) {
        if (dose > 0) kept = dose;
        else if (x.startedAt === null) empty.push(x);
        dose = 0;
      } else {
        kept = undefined;
        dose = xa.dose;
      }
    }
    for (const d of direct) {
      if (d.before < this.orders.length) continue;
      kept = undefined;
      dose = d.dose;
    }
    return { dose, kept, empty };
  }

  private recomputeStandby(drug: InfusionSetAction['drug']): void {
    const { kept } = this.foldPump(drug);
    if (kept === undefined) delete this.standby[drug];
    else this.standby[drug] = kept;
  }

  /**
   * Round 17.1 (L4): a pump that no longer runs, waits or stands by gives its lumen back; a pump that runs or will run
   * without one gets the first free lumen (tegenlezing R17.1 B T5: in whatever order the actions of a step came).
   */
  private releaseLumens(): void {
    const drugs = DRUG_IDS.filter((d) => d !== 'ino' && DRUGS[d].mode !== 'bolus') as InfusionSetAction['drug'][];
    for (const drug of drugs) {
      if (!this.lumens.has(drug)) continue;
      // Tegenlezing R17.1 A T6: a pump waiting for any order (a stop included) is still connected; B T2: a pump started
      // directly in this step runs by the fold before the engine has applied it.
      const waiting = this.orders.some((o) => o.startedAt === null && o.cancelledAt === null && o.action.type === 'infusion_set' && o.action.drug === drug);
      if (this.patient.drugs[drug].rate > 0 || waiting || this.standby[drug] !== undefined || this.foldPump(drug).dose > 0) continue;
      this.lumens.delete(drug);
    }
    for (const drug of drugs) if (this.patient.drugs[drug].rate > 0 || this.foldPump(drug).dose > 0) this.takeLumen(drug);
  }

  /**
   * Tegenlezing R17.1 B T6: whether the syringe of a pump is at the bed (it ran, and no stop was carried out since): a
   * pump on stand-by or waiting for its next order is still connected; a pump that never ran is not.
   */
  pumpAtBed(drug: InfusionSetAction['drug']): boolean {
    const ev: { t: number; on: boolean }[] = [];
    if ((this.start.snap.infusions[drug] ?? 0) > 0) ev.push({ t: -1, on: true });
    for (const d of this.directStarts) if (d.drug === drug) ev.push({ t: d.t, on: true });
    for (const o of this.orders) {
      if (o.startedAt === null || o.action.type !== 'infusion_set' || o.action.drug !== drug) continue;
      ev.push({ t: o.startedAt, on: o.kind !== 'infuus_stop' });
    }
    ev.sort((a, b) => a.t - b.t);
    return ev[ev.length - 1]?.on ?? false;
  }

  /** "Interpretatie ECG (afgenomen 03:14): Boezemfibrilleren." */
  private describeInterpretation(a: { labId: number; answers: string[]; note?: string }): string {
    const lab = this.labs.find((l) => l.id === a.labId);
    if (!lab || lab.test === 'exam') return `Interpretatie (uitslag ${a.labId})`;
    const labels = a.answers.map((x) => optionLabel(lab.test as InterpretableTest, x)).join(', ') || 'geen keuze';
    return `Interpretatie ${TEST_NAME[lab.test as InterpretableTest]} (afgenomen ${this.clock(lab.sampledAt)}): ${labels}${a.note ? ` — ${a.note}` : ''}`;
  }

  /** What the findings may refer to: scenario hints plus the lines and drains this patient has. */
  private findingsHints() {
    return { ...this.scenario.findings_hints, lines: this.findingsLines() };
  }

  /** Conditions in scenario content: engine variables plus a few run variables. */
  private cond(c: Condition): boolean {
    if (c.variable === 'rosc_count' || c.variable === 'shock_count') {
      const v = c.variable === 'rosc_count' ? this.log.filter((l) => l.ref === 'rosc').length : this.runlog.actions.filter((x) => x.action.type === 'defibrillate').length;
      return holds({ ...c, variable: '__v' }, { __v: v } as unknown as Snapshot, null);
    }
    return holds(c, this.snap, this.display);
  }

  /** Round 5: a colleague (or the resuscitation team, or the second nurse) who has arrived at the bed. */
  present(who: string): boolean {
    return this.calls.some((c) => c.who === who && c.phase === 'aankomst' && c.delivered);
  }

  private coming(who: string): boolean {
    return this.calls.some((c) => c.who === who && c.phase === 'aankomst' && !c.delivered);
  }

  /** Round 5: call a colleague to the bed for a task (the OR calls the surgeon; ECMO needs the perfusionist). */
  private summon(who: TeamRole): number {
    const m = this.team.find((x) => x.id === who) as TeamMember;
    const pending = this.calls.find((c) => c.who === who && c.phase === 'aankomst' && !c.delivered);
    if (pending) return pending.at;
    const at = this.t + m.delay_s * CALL_DELAY_FACTOR[this.level];
    this.calls.push({ at, who, label: m.label, phase: 'aankomst', text: '', delivered: false });
    return at;
  }

  /** Round 5b: when the team for a requested MDO would be at the bed (now, if everyone is there already). */
  mdoGatherAt(): number {
    return Math.max(this.t, ...MDO_REQUEST_ROLES.map((r) => {
      if (this.present(r)) return this.t;
      const pending = this.calls.find((c) => c.who === r && c.phase === 'aankomst' && !c.delivered);
      if (pending) return pending.at;
      const m = this.team.find((x) => x.id === r) as TeamMember;
      return this.t + m.delay_s * CALL_DELAY_FACTOR[this.level];
    }));
  }

  /** Round 5b: the team has been called together and is on its way. */
  get mdoGathering(): boolean {
    return this.mdoGather !== null;
  }

  /** Round 5b: a role takes part in an MDO at the bed: present from now on (an arrival on the way counts as now). */
  private markPresent(who: string): void {
    if (this.present(who)) return;
    const pending = this.calls.find((c) => c.who === who && c.phase === 'aankomst' && !c.delivered);
    if (pending) {
      pending.at = this.t;
      pending.delivered = true;
    } else {
      const m = this.team.find((x) => x.id === who);
      this.calls.push({ at: this.t, who, label: m?.label ?? who, phase: 'aankomst', text: '', delivered: true });
    }
    // What waited for this colleague (the OR, ECMO) can start now.
    const ready = this.waiting.filter((w) => w.role === who);
    if (ready.length) {
      this.waiting = this.waiting.filter((w) => w.role !== who);
      this.release.push(...ready.map((w) => w.action));
    }
  }

  /** Round 5b: open an MDO: the planned one of a complex case, or the one the learner called together. */
  private openMdo(kind: MdoRecord['kind']): void {
    const m = this.scenario.mdo?.moment;
    // A meeting the learner calls in a complex case, before the planned one, takes its place (with its roles).
    const instead = kind === 'op_verzoek' && m !== undefined && !this.mdoPlannedHeld;
    const roles: string[] = kind === 'gepland' && m ? m.roles : instead && m ? [...new Set([...MDO_REQUEST_ROLES, ...m.roles])] : [...MDO_REQUEST_ROLES];
    for (const r of roles) this.markPresent(r);
    const question = kind === 'gepland' && m ? m.question : MDO_REQUEST_QUESTION;
    const rec: MdoRecord = {
      id: this.mdos.length + 1, kind, openedAt: this.t, question, roles, t: null, choice: null, why: '', adopted: false, decision: null, text: '', executed: '',
      state: { map: this.snap.map, hr: this.snap.hr, cvp: this.snap.cvp, spo2: this.display.spo2, ci: this.snap.ci, lactate: this.snap.lactate, drain: this.snap.drainRate },
    };
    this.mdos.push(rec);
    this.mdoOpen = rec;
    if (kind === 'gepland' || instead) this.mdoPlannedHeld = true;
    const who = joinNl(roles.map((r) => lowerFirst(this.team.find((x) => x.id === r)?.label ?? r)));
    this.log.push({ t: this.t, kind: 'besluit', text: `Overleg (MDO) aan bed met ${who}: ${question}`, ref: kind === 'gepland' || instead ? 'mdo:gepland' : `mdo:${rec.id}` });
  }

  /**
   * Round 5b: is an option defensible now? The case's own rules first (the first that holds), then general rules
   * with thresholds from the register. The team stands at the bed: it judges on the patient, not only on what it heard.
   */
  private judgeMdo(option: MdoOption): { adopt: boolean; text: string; rule: boolean } {
    const own = this.scenario.mdo?.rules.find((r) => r.option === option && r.when.every((c) => this.cond(c)));
    if (own) return { adopt: own.adopt, text: own.text, rule: true };
    const q = this.mp.team.mdo;
    const s = this.snap;
    // The team at the bed sees the patient, also when the saturation probe has no signal.
    const sat = s.sao2 * PERCENT;
    switch (option) {
      case 'heroperatie': {
        if (s.support.controlAt !== null || this.reexplorationAsked) return { adopt: false, rule: false, text: 'De re-exploratie is al aangevraagd.' };
        if (s.pPeri >= q.tamponadeMmHg || s.drainRate / this.weightKg >= q.bleedMlKgH) {
          return { adopt: true, rule: true, text: 'Het beeld vraagt om een chirurgische oplossing: de OK wordt klaargezet.' };
        }
        break;
      }
      case 'reintubatie': {
        if (s.vent.mode === 'mechanical') return { adopt: false, rule: false, text: 'De patiënt is al geïntubeerd.' };
        const supported = (s.vent.device === 'highflow' || s.vent.device === 'cpap') && s.vent.fio2 >= q.reintubateFio2;
        if (sat < q.reintubateSpo2Severe || (supported && sat < q.reintubateSpo2)) return { adopt: true, rule: true, text: 'De oxygenatie schiet tekort: we reïntuberen.' };
        if (sat < q.reintubateSpo2) return { adopt: false, rule: false, text: 'Nog niet: schaal eerst de zuurstof en de ademondersteuning op (high flow of CPAP) en beoordeel het effect.' };
        break;
      }
      case 'pacemaker':
        if (s.paced) return { adopt: false, rule: false, text: 'Over een definitieve pacemaker beslissen we niet nu: eerst afwachten of de geleiding herstelt, met tijdelijke pacing.' };
        break;
      case 'geen_ingreep': {
        const need = MDO_OPTIONS.some((o) => o !== 'geen_ingreep' && this.judgeMdo(o).adopt);
        if (need) return { adopt: false, rule: false, text: 'Het team vindt dat er nu iets moet gebeuren.' };
        if (s.vent.mode === 'spontaneous' && sat < q.reintubateSpo2) return { adopt: true, rule: false, text: 'Geen reïntubatie nu, wel de zuurstof en de ademondersteuning opschalen (high flow of CPAP) en het effect beoordelen.' };
        return { adopt: true, rule: false, text: 'Blijf evalueren, en roep het team opnieuw bij elkaar als het verandert.' };
      }
      default:
        break;
    }
    return { adopt: false, rule: false, text: `Het team ziet nu geen reden voor ${MDO_SHORT[option]}. Wat is je onderbouwing: wat zie je bij de patiënt, en wat heb je al geprobeerd?` };
  }

  /** Round 5b: what the team chooses itself when the proposal is not taken over (only if acting is defensible). */
  private mdoTeamChoice(not: MdoOption | null): { option: MdoOption; text: string } | null {
    const order = [...(this.scenario.mdo?.preference ?? []), 'heroperatie', 'reintubatie', 'iabp', 'ecmo'] as MdoOption[];
    for (const o of order) {
      if (o === not) continue;
      const j = this.judgeMdo(o);
      if (j.adopt) return { option: o, text: j.text };
    }
    if (not !== 'geen_ingreep') {
      const j = this.judgeMdo('geen_ingreep');
      if (j.adopt) return { option: 'geen_ingreep', text: j.text };
    }
    return null;
  }

  /** Round 5b: the decision at an open MDO, on the learner's proposal. */
  private mdoDecide(choice: MdoOption | null, why: string): void {
    const rec = this.mdoOpen;
    if (!rec) return;
    this.mdoOpen = null;
    rec.t = this.t;
    rec.choice = choice;
    rec.why = why;
    rec.state = { map: this.snap.map, hr: this.snap.hr, cvp: this.snap.cvp, spo2: this.display.spo2, ci: this.snap.ci, lactate: this.snap.lactate, drain: this.snap.drainRate };
    const j = choice ? this.judgeMdo(choice) : null;
    if (choice && j?.adopt) {
      rec.adopted = true;
      rec.decision = choice;
      rec.text = `Het team neemt je voorstel over (${MDO_SHORT[choice]}). ${j.text}`;
    } else {
      const alt = this.mdoTeamChoice(choice);
      const lead = choice ? `Het team neemt je voorstel (${MDO_SHORT[choice]}) niet over. ${j?.text ?? ''}` : 'Je deed geen voorstel; het team beslist zelf.';
      rec.decision = alt?.option ?? null;
      rec.text = alt ? `${lead} Besluit van het team: ${MDO_SHORT[alt.option]}. ${alt.text}` : `${lead} Er valt nu geen besluit.`;
    }
    rec.executed = this.mdoExecute(rec.decision);
    this.log.push({ t: this.t, kind: 'besluit', text: `MDO-besluit: ${rec.text}${rec.executed ? ` ${rec.executed}` : ''}`, ref: `mdo:${rec.id}` });
  }

  /** Round 5b: carry out what the team decided (next step); a permanent pacemaker is a plan beyond this case. */
  private mdoExecute(decision: MdoOption | null): string {
    const P = this.patient.p;
    switch (decision) {
      case 'heroperatie':
        if (this.snap.support.controlAt !== null) return '';
        this.release.push({ type: 'reexploration' });
        return 'Uitgevoerd: de patiënt gaat naar de OK voor re-exploratie.';
      case 'iabp':
        if (this.snap.support.iabp) return '';
        this.release.push({ type: 'iabp', on: true });
        return 'Uitgevoerd: de IABP wordt geplaatst.';
      case 'ecmo':
        if (this.snap.support.ecmoTarget > 0) return '';
        this.release.push({ type: 'ecmo', flowLpm: Math.round(((P.adv.devices.ecmoFlowMlKgMin * this.weightKg) / ML_PER_L) * FLOW_DECIMALS) / FLOW_DECIMALS });
        return 'Uitgevoerd: het ECMO-team start de canulatie.';
      case 'reintubatie':
        if (this.snap.vent.mode === 'mechanical') return '';
        this.release.push({ type: 'reintubate' });
        return 'Uitgevoerd: de patiënt wordt gereïntubeerd.';
      case 'pacemaker':
        return 'Vastgelegd als plan; de plaatsing valt buiten deze casus en wordt niet gesimuleerd.';
      default:
        return '';
    }
  }

  /**
   * Round 5b: open the planned MDO, and the one the learner asked for once the team is there. An open MDO waits for
   * the learner's proposal: in the app the clock stands still meanwhile, as in the call window.
   */
  private mdoTick(): void {
    if (this.patient.arrest.active || this.mdoOpen) return;
    if (this.mdoGather !== null && MDO_REQUEST_ROLES.every((r) => this.present(r))) {
      this.mdoGather = null;
      this.openMdo('op_verzoek');
      return;
    }
    const m = this.scenario.mdo?.moment;
    if (m && !this.mdoPlannedHeld && this.t >= m.at_s) this.openMdo('gepland');
  }

  /**
   * Round 5: the values a colleague needs from every call about this patient: pressure, rate and saturation, and the
   * lines and drains this patient has; the breathing rate when the patient breathes without a ventilator.
   */
  kernwaarden(): ReportKey[] {
    const ch = this.scenario.monitor.channels;
    const k: ReportKey[] = ['map', 'hr', 'spo2'];
    if (ch.includes('cvp')) k.push('cvp');
    if (ch.includes('pap')) k.push('pap');
    if (this.scenario.patient.initial.drainMlH !== undefined) k.push('drain');
    if (this.snap.vent.mode === 'spontaneous') k.push('rr');
    return k;
  }

  /** What the monitor shows now, for the values a caller can name. */
  shownValues(): Partial<Record<ReportKey, number>> {
    const d = this.display;
    const v: Partial<Record<ReportKey, number>> = { map: d.map, hr: d.hr, cvp: d.cvp, pap: d.pap, drain: d.drainMlH, rr: d.rr };
    if (d.spo2 !== null) v.spo2 = d.spo2;
    for (const k of Object.keys(v) as ReportKey[]) if (!Number.isFinite(v[k])) delete v[k];
    return v;
  }

  /** Named, but further from the monitor than the register tolerance. */
  private misheard(heard: Partial<Record<ReportKey, number>>, shown: Partial<Record<ReportKey, number>>): ReportKey[] {
    const tol = this.mp.team.tol;
    return (Object.keys(heard) as ReportKey[]).filter((k) => {
      const h = heard[k] as number;
      const v = shown[k];
      if (v === undefined || !Number.isFinite(h)) return false;
      const limit = k === 'drain' ? Math.max(tol.drainMin, tol.drainRel * v) : tol[k];
      return Math.abs(h - v) > limit;
    });
  }

  /**
   * Round 5: the phone answer of a colleague. A colleague on the phone knows only what the caller says. During a
   * circulatory arrest a short call is enough. Otherwise:
   * - an SBAR that is not filled in gets a question back;
   * - without the core values of this patient, the colleague asks for them, without advice;
   * - without a recognisable question, the colleague asks what is wanted;
   * - else the colleague answers each proposal (agree, object, or neutral, after the case's own rules and what was
   *   already done), and gives the first scenario answer whose conditions hold for the values heard (named wrongly:
   *   answered wrongly), or the general answer of the role.
   */
  answer(who: string, sbar: Sbar, come: boolean): Consult {
    const m = this.team.find((x) => x.id === who);
    const request = heardRequest(sbar.r ?? '');
    const heard = heardValues(sbar);
    const shown = this.shownValues();
    const base: Consult = { t: this.t, who, label: m?.label ?? who, heard, shown, wrong: this.misheard(heard, shown), missing: [], request, verdicts: [], kind: 'advies', reasoned: false, comes: false, text: '' };
    if (!m) return { ...base, kind: 'onvolledig' };
    const arrive = Math.max(1, Math.round((m.delay_s * CALL_DELAY_FACTOR[this.level]) / 60));
    const coming = `Ik kom naar je toe (ca. ${arrive} min).`;
    const d = this.display;
    if (this.patient.arrest.active) {
      const holdsAll = (r: TeamMember['responses'][number]) => r.when.every((x) => this.cond(x));
      const hit = m.responses.find((r) => r.when.some((x) => x.variable === 'arrest') && holdsAll(r));
      if (!hit && m.id === 'fysiotherapeut') return { ...base, kind: 'reanimatie', text: 'Geen output? Geef direct het reanimatiesein; daar kan ik niet bij helpen.' };
      const fallback = m.id === 'perfusionist'
        ? 'Ik hoor dat de patiënt geen output heeft. Ik kom en zet het ECMO-circuit klaar, voor het geval jullie daaraan denken; geef het reanimatiesein als dat nog niet is gebeurd.'
        : 'Ik hoor dat de patiënt geen output heeft. Ik kom direct; geef het reanimatiesein als dat nog niet is gebeurd.';
      return { ...base, kind: 'reanimatie', reasoned: !!hit, comes: true, text: hit ? fillPlaceholders(hit.text, d) : fallback };
    }
    const q = sbarQuality(sbar);
    if (!q.complete) {
      return { ...base, kind: 'onvolledig', text: `Ik mis nog de ${q.missing.join(', ')}. Wat is er aan de hand, wat zie je bij de patiënt, wat heb je al gedaan en wat vraag je van mij? Bel me terug als je dat op een rij hebt.` };
    }
    const wantsCome = come || request.come;
    const missing = this.kernwaarden().filter((k) => heard[k] === undefined);
    if (missing.length) {
      const list = joinNl(missing.map((k) => `de ${REPORT_LABEL[k]}`));
      return { ...base, missing, kind: 'wedervraag', comes: wantsCome, text: `Ik mis nog ${list}. ${wantsCome ? `${coming} Vertel het me als ik er ben.` : `${missing.length === 1 ? 'Wat is die' : 'Wat zijn die'}? Bel me terug als je ${missing.length === 1 ? 'hem' : 'ze'} hebt.`}` };
    }
    if (!wantsCome && !request.advice && !request.details.length) {
      return { ...base, kind: 'wedervraag', text: `Ik hoor ${heardList(heard)}. Wat vraag je van mij: advies, akkoord voor een behandeling, of dat ik kom?` };
    }
    const parts: string[] = [];
    const verdicts: Consult['verdicts'] = [];
    let agreed = false;
    for (const p of request.details) {
      // A colleague judges what is in their own field; the rest goes back to the doctors.
      const field = ROLE_FIELD[m.id];
      if (field !== 'alles' && !field.includes(p.id)) {
        verdicts.push({ proposal: p.id, verdict: 'buiten_rol' });
        parts.push(`Over ${ACRONYM[p.word] ?? p.word} beslis ik niet; overleg dat met de intensivist of de chirurg.`);
        continue;
      }
      const v = this.judgeProposal(p);
      verdicts.push({ proposal: p.id, verdict: v.verdict });
      if (v.verdict === 'akkoord') agreed = true;
      parts.push(proposalReply(p, v.verdict, v.phone, v.notRunning));
    }
    const hit = m.responses.find((r) => r.when.every((c) => this.holdsHeard(c, heard)) && placeholdersHeard(r.text, heard));
    if (hit) parts.push(fillHeard(hit.text, heard, d));
    else if (request.advice || !request.details.length) parts.push(fillHeard(this.snap.vent.mode === 'mechanical' ? m.responseVent ?? m.response : m.response, heard, d));
    if (agreed && !hit) parts.push('Beoordeel daarna opnieuw en bel me terug als het niet helpt.');
    const comes = !!hit?.comes || wantsCome;
    if (comes && !/\bik kom\b/i.test(parts.join(' '))) parts.push(coming);
    return { ...base, verdicts, kind: 'advies', reasoned: !!hit, comes, text: parts.join(' ') };
  }

  /** A scenario condition, judged on the values the colleague heard (events such as an arrest: as they are). */
  private holdsHeard(c: Condition, heard: Partial<Record<ReportKey, number>>): boolean {
    const map: Record<string, ReportKey> = { map: 'map', hr: 'hr', cvp: 'cvp', pap: 'pap', spo2_display: 'spo2', spo2: 'spo2', drainRate: 'drain', drain: 'drain', rr: 'rr' };
    let v: number | undefined;
    if (c.variable === 'pap_map_ratio') v = heard.pap !== undefined && heard.map !== undefined ? heard.pap / Math.max(1, heard.map) : undefined;
    else if (map[c.variable]) v = heard[map[c.variable] as ReportKey];
    else return this.cond(c);
    if (v === undefined || !Number.isFinite(v)) return false;
    return c.op === '<' ? v < c.value : c.op === '<=' ? v <= c.value : c.op === '>' ? v > c.value : v >= c.value;
  }

  /**
   * Round 5: what a colleague says to a proposal on the phone, after the case's own rules: an action the case counts
   * as harmful (given what was already done) gets an objection, an expected one agreement, the rest a neutral answer.
   */
  private judgeProposal(p: ProposalDetail): { verdict: 'akkoord' | 'bezwaar' | 'neutraal'; phone?: string; notRunning?: boolean } {
    const live = this.runlog.actions.filter((la) => !this.orders.some((o) => o.cancelledAt !== null && o.action === la.action));
    const v = this.scenario.patient.initial.ventilation;
    const baseRr = v.mode === 'mechanical' ? v.rr : this.patient.k.spontRr0;
    const baseVt = v.mode === 'mechanical' ? v.vtMl : 0;
    const ctxs = matchContexts(live, this.weightKg, baseRr, baseVt, this.labs);
    const prior = live.map((la) => la.action);
    const fluidSoFar = prior.reduce((acc, a) => acc + (a.type === 'fluid_bolus' ? a.volumeMl : 0), 0);
    const lastDose: Record<string, number> = {};
    for (const id of DRUG_IDS) lastDose[id] = this.patient.drugs[id].rate;
    const fits = (ms: ActionMatch[], acts: RunnerAction[]) =>
      acts.some((a) => ms.some((mm) => {
        const ctx: MatchContext = { t: this.t, labs: this.labs, weightKg: this.weightKg, baseRr, baseVt, fluidTotalMl: fluidSoFar + (a.type === 'fluid_bolus' ? a.volumeMl : 0), lastDose };
        return matches(mm, a, ctx, prior, ctxs);
      }));
    // Every expected action counts here, whatever the level: a level says what is asked of this learner, not what is right.
    const expected = this.scenario.expected_actions;
    // For a harmful action marked phone_always, a proposal in that direction counts whatever the amount (the
    // thresholds are for the score: one test bolus is not yet harm; on the phone the direction is the point).
    const loose = (ms: ActionMatch[]) => ms.map((x) => ({ ...x, min_total_ml_kg: undefined, min_volume_ml_kg: undefined, min_dose: undefined }));
    const harmRules = (x: Scenario['harmful_actions'][number]) => (x.phone_always ? loose(x.match) : x.match);
    const h = this.hypotheses(p);
    if (p.stop) {
      const infusions = h.stop.filter((a): a is Extract<RunnerAction, { type: 'infusion_set' }> => a.type === 'infusion_set');
      if (infusions.length && infusions.length === h.stop.length && infusions.every((a) => this.patient.drugs[a.drug].rate <= 0)) return { verdict: 'neutraal', notRunning: true };
      const harm = this.scenario.harmful_actions.find((x) => fits(x.match, h.stop));
      if (harm) return { verdict: 'bezwaar', phone: harm.phone };
      return { verdict: this.scenario.harmful_actions.some((x) => fits(harmRules(x), h.start)) ? 'akkoord' : 'neutraal' };
    }
    const harm = this.scenario.harmful_actions.find((x) => fits(harmRules(x), h.start));
    if (harm) return { verdict: 'bezwaar', phone: harm.phone };
    return { verdict: expected.some((e) => fits(e.match, h.start)) ? 'akkoord' : 'neutraal' };
  }

  /**
   * Round 5: the actions a proposal stands for, to weigh it against the case's rules. Doses at the top of the usual
   * range (a treatment dose), volumes at the preset bolus; during an arrest adrenaline is a bolus, otherwise an
   * infusion. These are only used to compare with the rules, never given.
   */
  private hypotheses(p: ProposalDetail): { start: RunnerAction[]; stop: RunnerAction[] } {
    const P = this.patient.p;
    const w = this.weightKg;
    const vol = Math.max(1, Math.round(P.fluid.presetMlKg * w));
    const arrest = this.patient.arrest.active;
    const drug = (id: string): RunnerAction | null => {
      if (!(DRUG_IDS as readonly string[]).includes(id)) return null;
      const d = id as (typeof DRUG_IDS)[number];
      if (d === 'adrenaline' && arrest) return null;
      if (d === 'adrenaline_bolus' && !arrest) return null;
      return DRUGS[d].mode === 'bolus' ? { type: 'drug_bolus', drug: d as never, dose: P.drugs[d].doseHigh } : { type: 'infusion_set', drug: d as never, dose: P.drugs[d].doseHigh };
    };
    const stopOf = (a: RunnerAction): RunnerAction | null => (a.type === 'infusion_set' ? { ...a, dose: 0 } : null);
    // Round 5: what a proposal would mean, for weighing it only (never given); the sizes come from the register.
    const hp = this.mp.team.proposal;
    const fluid = (f: 'kristalloid' | 'colloid' | 'ery' | 'ffp' | 'plt'): RunnerAction => ({ type: 'fluid_bolus', fluid: f, volumeMl: vol, durationS: hp.bolusS });
    const ventilated = this.snap.vent.mode === 'mechanical';
    const temps = (sign: number): RunnerAction[] => {
      const out: RunnerAction[] = [];
      for (let dT = hp.tempStepC; dT <= hp.tempMaxC + EPS_TEMP; dT += hp.tempStepC) out.push({ type: 'cooling', targetC: this.snap.temp + sign * dT });
      return out;
    };
    let start: RunnerAction[] = [];
    let stop: RunnerAction[] | null = null;
    switch (p.id) {
      case 'vocht':
        start = [fluid('kristalloid'), fluid('colloid')];
        break;
      case 'bloed':
        start = (p.items.length ? p.items : ['ery']).map((x) => (x === 'ery' || x === 'ffp' || x === 'plt' ? fluid(x) : drug(x))).filter((x): x is RunnerAction => x !== null);
        break;
      case 'pacing': {
        // At the usual rate for this patient, or just above the current rate (overdrive, as against a fast rhythm).
        const modes = (p.modes.length ? p.modes : ['DDD']) as ('AAI' | 'VVI' | 'DDD')[];
        const rates = [Math.round(P.hemo.hr0), Math.round(this.snap.hr + hp.overdriveBpm)];
        start = modes.flatMap((mode) => rates.map((rate): RunnerAction => ({ type: 'pacing_set', mode, rate, maxOutput: false })));
        break;
      }
      case 'cardioversie':
      case 'defibrillatie': {
        const adult = this.patient.population === 'volwassene' || this.patient.population === 'adolescent';
        const joules = adult ? P.adv.devices.defibAdultJDefault : Math.max(1, Math.round(P.adv.rhythm.shockJPerKg * w));
        start = [{ type: 'defibrillate', joules, sync: p.id === 'cardioversie' }];
        break;
      }
      case 'heroperatie':
        start = [{ type: 'reexploration' }, { type: 'decision', what: 'heroperatie' }];
        break;
      case 'resternotomie':
        start = [{ type: 'resternotomy' }];
        break;
      case 'ondersteuning':
        start = [{ type: 'ecmo', flowLpm: 1 }, { type: 'iabp', on: true }, { type: 'decision', what: 'mechanische_ondersteuning' }];
        break;
      case 'echo':
        start = [{ type: 'lab_request', test: 'echo' }];
        break;
      case 'intubatie':
        start = [{ type: 'reintubate' }, { type: 'decision', what: 'reintubatie' }];
        break;
      case 'zuurstof':
        // On the ventilator "more oxygen" is the FiO2; "less" runs down to room air.
        if (ventilated) {
          start = [{ type: 'vent_set', fio2: 1 }];
          stop = [{ type: 'vent_set', fio2: ROOM_AIR_FIO2 }];
        } else start = [{ type: 'o2_device', device: 'highflow', fio2: 1 }, { type: 'o2_device', device: 'cpap', fio2: 1, peep: P.vent.peep0 }];
        break;
      case 'beademing':
        if (this.snap.vent.mode === 'mechanical') start = [{ type: 'vent_set', rr: Math.round(this.snap.vent.rr * hp.rrRel) }];
        break;
      case 'uitzuigen':
        start = [{ type: 'suction' }];
        break;
      case 'koelen':
        start = temps(-1);
        break;
      case 'opwarmen':
        start = temps(1);
        break;
      case 'drains':
        start = [{ type: 'drain_strip' }];
        break;
      default:
        start = p.items.map(drug).filter((x): x is RunnerAction => x !== null);
    }
    return { start, stop: stop ?? start.map(stopOf).filter((x): x is RunnerAction => x !== null) };
  }

  /** What a colleague or the resuscitation team reports on arrival: what they find at that moment, and what they will do. */
  arrival(who: string): string {
    const d = this.display;
    const arrest = this.patient.arrest.active;
    if (who === 'reanimatieteam') {
      const min = nlNumber(Math.round(this.patient.p.adv.arrest.checkS / 60));
      return arrest
        ? `Het reanimatieteam is aan bed. Jij leidt. Compressies: twee teamleden, ze wisselen elke ${min} minuten. Defibrillator: een teamlid. Luchtweg en beademing: de anesthesioloog. Medicatie: een verpleegkundige met de reanimatiebox; geef je opdrachten hardop, dan wordt het direct opgezogen en gegeven. Tijd: een teamlid meldt elke ${min} minuten de ritmecontrole. Wat is het ritme, hoe lang al, en wat is de laatste handeling geweest?`
        : `Het reanimatieteam is aan bed, maar de patiënt heeft output (MAP ${fillPlaceholders('{map}', d)}). Wat is de reden van het sein? We blijven nog even.`;
    }
    if (who === 'verpleegkundige') return 'is er en helpt met de opdrachten: zij neemt de volgende van de lijst.';
    if (arrest) return 'is aan bed, ziet de circulatiestilstand en sluit aan bij de reanimatie. Wie leidt, wat is het ritme en hoe lang al?';
    const vent = this.snap.vent.mode === 'mechanical' ? (ARRIVAL_TEXT_VENT as Record<string, string | undefined>)[who] : undefined;
    const role = vent ?? (ARRIVAL_TEXT as Record<string, string>)[who];
    return `${fillPlaceholders('is aan bed en beoordeelt de patiënt: MAP {map}, frequentie {hr}, CVD {cvp}, saturatie {spo2} %. Vertel wat je sinds het telefoontje hebt gedaan.', d)}${role ? ` ${role}` : ''}`;
  }

  /** Round 6: a timeline event as it happens in this patient: its perturbations scaled by the severity of the course. */
  private timelineActions(id: string, actions: EngineAction[]): EngineAction[] {
    const course = this.scenario.variability.course;
    if (this.severity === 1 || !course || !course.events.includes(id)) return actions;
    return actions.map((a) => (a.type === 'perturb' ? { ...a, value: scaleSeverity(a.target, a.value, this.severity) } : a));
  }

  step(): void {
    if (this.status !== 'running') return;
    const dt = this.runlog.dt;
    const t = this.t;
    const engineActions: EngineAction[] = [];
    // Round 8c.2: a variant draws its chance outcomes in this step from the original's chance state at this step.
    const held = this.follow?.plan.rngAt[this.stepIndex];
    if (held !== undefined && held !== this.patient.rng) this.patient = { ...this.patient, rng: held };
    if (this.trace) {
      this.trace.rngAt[this.stepIndex] = this.patient.rng;
      this.trace.monitorAt[this.stepIndex] = this.monitor.rng;
      this.trace.stateAt[this.stepIndex] = `${this.patient.rhythm.kind}|${this.patient.arrest.active ? 1 : 0}`;
    }
    // Timeline events due now (scenario-driven parameter changes).
    for (const ev of this.scenario.timeline) {
      // Fixed time, or (with every_s) repeatedly until until_s; `when` makes an event conditional on the
      // patient's state, so that untreated patients escalate and treated ones do not.
      const due = ev.every_s
        ? t >= ev.t_s - dt / 2 && t <= (ev.until_s ?? Number.POSITIVE_INFINITY) && Math.abs(((t - ev.t_s) % ev.every_s + ev.every_s) % ev.every_s) < dt / 2
        : Math.abs(ev.t_s - t) < dt / 2;
      if (!due) continue;
      if (ev.when && !ev.when.every((c) => holds(c, this.snap, this.display))) continue;
      if (ev.every_s && this.firedOnce.has(ev.id) && (ev.when === undefined || ev.once)) continue;
      engineActions.push(...this.timelineActions(ev.id, ev.actions as EngineAction[]));
      if (!this.firedOnce.has(ev.id)) this.log.push({ t, kind: ev.log ? 'gebeurtenis' : 'scenario', text: ev.log || ev.label, ref: ev.id });
      this.firedOnce.add(ev.id);
    }
    // Round 5: what waited for a colleague who has now arrived (re-exploration, ECMO).
    const released = this.release;
    this.release = [];
    for (const a of released) engineActions.push(...this.handle(a));
    // Learner actions queued since the previous step.
    const queued = this.queue;
    const origins = this.queueOrigin;
    this.queue = [];
    this.queueOrigin = [];
    // Round 8c.2: the actions of this step that handed the engine something, with their place in engineActions.
    const engineOrigins: { origin: number; from: number; to: number }[] = [];
    for (let qi = 0; qi < queued.length; qi++) {
      // Review R17.1 B4: a stand-by is a dose of nothing for every reader (runlog, recognition, score, model range).
      const given = queued[qi] as RunnerAction;
      const a: RunnerAction = given.type === 'infusion_set' && given.standby && given.dose !== 0 ? { ...given, dose: 0 } : given;
      const origin = origins[qi] ?? this.runlog.actions.length;
      const logFrom = this.log.length;
      const tr: ActionTrace | null = this.trace ? { step: this.stepIndex, log: [], events: [], rhythm: this.patient.rhythm.kind, arrest: this.patient.arrest.active } : null;
      if (tr && this.trace) this.trace.actions[origin] = tr;
      this.curOrigin = origin;
      this.runlog.actions.push({ step: this.stepIndex, t, action: a });
      // IC 17.1 (open point of the counter-reading): a stand-by needs a pump that runs or is about to run; otherwise
      // nothing happens to the patient and the log says so, instead of "op stand-by" for a pump that never ran.
      const refusal = a.type === 'infusion_set' && a.standby ? this.standbyRefusal(a.drug) : null;
      if (refusal) {
        this.refusedActions.add(this.runlog.actions.length - 1);
        this.log.push({ t, kind: 'waarschuwing', text: refusal });
        if (tr) tr.log = this.log.slice(logFrom).map((e) => e.text);
        this.curOrigin = null;
        continue;
      }
      const order = this.makeOrder(a, t);
      if (order) {
        this.actionOrders.set(this.runlog.actions.length - 1, order.kind);
        this.orders.push(order);
        this.noteOrder(order);
        this.reschedule(t);
        const min = Math.max(1, Math.round((order.readyAt - t) / 60));
        const when = order.kind === 'infuus_standby' ? 'op stand-by om' : order.kind === 'infuus_hervat' ? 'hervat om' : 'start om';
        this.log.push({ t, kind: 'opdracht', text: `Opdracht: ${order.label} — ${when} ${this.clock(order.readyAt)} (${order.prefilled ? 'ligt klaar, ' : ''}over ca. ${min} min)`, ref: `opdracht:${order.id}` });
        if (tr) {
          tr.orderId = order.id;
          tr.log = this.log.slice(logFrom).map((e) => e.text);
        }
        this.curOrigin = null;
        continue;
      }
      // iNO is set directly at the ventilator; above its modelled range the consequence is unknown as well.
      if (a.type === 'infusion_set' && a.dose > this.patient.p.drugs[a.drug].doseWarn) {
        const def = DRUGS[a.drug];
        const max = `${nlNumber(this.patient.p.drugs[a.drug].doseWarn)} ${def.unit}`;
        const reason = `${def.label.nl} ${nlNumber(a.dose)} ${def.unit}: boven het gemodelleerde bereik (tot ${max})`;
        this.outOfModel.push({ t, reason });
        this.log.push({ t, kind: 'waarschuwing', text: `Gevolg onbekend: ${reason}. Wat deze dosis doet, berekent het model niet; het beloop vanaf nu is niet betrouwbaar.`, ref: 'buiten_model' });
      }
      // An interpretation is the learner's own reading: its own log kind, with the answers in words. It can only refer
      // to a result that is there (the app offers no other); otherwise it is noted and not judged.
      if (a.type === 'interpret') {
        const ok = this.labs.some((l) => l.id === a.labId && l.test !== 'exam');
        this.log.push(ok ? { t, kind: 'interpretatie', text: this.describeInterpretation(a) } : { t, kind: 'waarschuwing', text: `Interpretatie niet vastgelegd: uitslag ${a.labId} is (nog) niet beschikbaar.` });
      } else this.log.push({ t, kind: 'actie', text: describeAction(a, this.scenario, this.weightKg) });
      const toEngine = this.handle(a);
      const from = engineActions.length;
      engineActions.push(...toEngine);
      if (toEngine.length) engineOrigins.push({ origin, from, to: engineActions.length });
      if (tr) tr.log = this.log.slice(logFrom).map((e) => e.text);
      this.curOrigin = null;
    }
    // Orders whose time has come: the nurse starts them now.
    for (const o of this.orders) {
      if (o.startedAt !== null || o.cancelledAt !== null || o.readyAt > t) continue;
      o.startedAt = t;
      engineActions.push(...this.startOrder(o, t));
    }
    const eventsFrom = this.patient.events.length;
    // Review R8c B3: which engine events each learner action raised. The engine applies its actions one after the other
    // before it integrates the step, so applying them in the same order to a copy shows the events of each; the copy is
    // thrown away and the step itself is computed as always (a traced run is the same run).
    const own = this.trace ? this.actionEvents(engineActions, engineOrigins) : null;
    this.patient = engineStep(this.patient, dt, engineActions);
    if (this.trace && own) {
      const all = this.patient.events.slice(eventsFrom);
      const same = own.applied.length <= all.length && own.applied.every((e, k) => e.code === all[k]?.code && e.message === all[k]?.message);
      for (const o of engineOrigins) {
        const x = this.trace.actions[o.origin];
        if (x) x.events = same ? (own.byOrigin.get(o.origin) ?? []) : [];
      }
      // Events not raised by a learner action: shown once at their moment. Should the copy ever differ from the step,
      // nothing is attributed and every event of the step counts as the step's own.
      const mine = new Set<number>();
      if (same) for (const k of own.attributed) mine.add(k);
      all.forEach((e, k) => { if (!mine.has(k)) this.trace?.stepEvents.push({ ...e }); });
    }
    this.snap = snapshot(this.patient);
    const m = measure(this.snap, this.monitor, this.mp, dt, this.weightKg);
    this.monitor = m.state;
    this.display = m.display;
    const ev = evaluateAlarms(this.display, this.alarms, this.mp, this.t, dt, this.channels, this.snap.vent.mode === 'spontaneous');
    this.alarms = ev.state;
    this.newAlarms = ev.started;
    for (const a of ev.started) {
      this.alarmEpisodes.push({ id: a.id, label: a.label, priority: a.priority, start: this.t, end: null });
      this.log.push({ t: this.t, kind: 'alarm', text: `Alarm (${a.priority === 'high' ? 'hoog' : a.priority === 'medium' ? 'middel' : 'laag'}): ${a.label}`, ref: a.id });
    }
    for (const ep of this.alarmEpisodes) if (ep.end === null && this.alarms.items[ep.id]?.activeSince === null) ep.end = this.t;
    // Lab results that became available.
    const due = this.labsPending.filter((l) => l.availableAt <= this.t);
    if (due.length) {
      this.labsPending = this.labsPending.filter((l) => l.availableAt > this.t);
      for (const l of due) {
        this.labs.push(l);
        if (l.test === 'exam' && l.part) this.log.push({ t: this.t, kind: 'bevinding', text: `${EXAM_LABEL[l.part]}: ${l.text.join(' ')}`, ref: String(l.id) });
        else this.log.push({ t: this.t, kind: 'uitslag', text: `Uitslag beschikbaar: ${TEST_NAME[l.test as InterpretableTest] ?? l.test} (afgenomen ${this.clock(l.sampledAt)})`, ref: String(l.id) });
      }
    }
    for (const c of this.calls) {
      if (!c.delivered && c.at <= this.t) {
        c.delivered = true;
        const text = c.phase === 'aankomst' ? this.arrival(c.who) : c.text;
        this.log.push({ t: this.t, kind: 'oproep', text: `${c.label}: ${text}`, ref: `${c.phase}:${c.who}` });
        if (c.phase !== 'aankomst') continue;
        // Round 5: who arrives, does something. The second nurse takes orders from the list; a colleague starts
        // what waited for them (the next step).
        if (c.who === 'verpleegkundige') {
          this.nurses = 2;
          this.reschedule();
        }
        const ready = this.waiting.filter((w) => w.role === c.who);
        if (ready.length) {
          this.waiting = this.waiting.filter((w) => w.role !== c.who);
          for (const w of ready) {
            this.release.push(w.action);
            this.log.push({ t: this.t, kind: 'oproep', text: w.action.type === 'reexploration' ? `${c.label}: is er; de patiënt gaat naar de OK voor re-exploratie.` : `${c.label}: is er; het ECMO-circuit wordt klaargezet en gevuld, daarna canuleren.`, ref: `start:${w.action.type}` });
          }
        }
      }
    }
    // Round 5: with the resuscitation team at the bed, its timekeeper calls the rhythm check after each cycle of compressions.
    const ar = this.patient.arrest;
    if (ar.active && ar.cpr && this.present('reanimatieteam')) {
      if (this.reaCycleFrom === null) this.reaCycleFrom = this.t;
      else if (this.t - this.reaCycleFrom >= this.patient.p.adv.arrest.checkS) {
        this.log.push({ t: this.t, kind: 'oproep', text: `Reanimatieteam (tijd): ${nlNumber(Math.round(this.patient.p.adv.arrest.checkS / 60))} minuten compressies. Tijd voor een ritme- en pulscontrole; wissel van compressor.`, ref: 'rea_cyclus' });
        this.reaCycleFrom = this.t;
      }
    } else this.reaCycleFrom = null;
    // Round 5b: the MDO (planned, asked for, or the team deciding when nobody proposes).
    this.mdoTick();
    // Declared signals (window anchors): the first time their conditions hold.
    for (const a of this.scenario.anchors) {
      if (!this.anchorsSeen.has(a.id) && a.when.every((c) => this.cond(c))) {
        this.anchorsSeen.add(a.id);
        this.log.push({ t: this.t, kind: 'scenario', text: `Signaal: ${a.label}`, ref: a.id });
      }
    }
    for (let i = this.warningsSeen; i < this.patient.warnings.length; i++) {
      const w = this.patient.warnings[i];
      if (w) this.log.push({ t: w.t, kind: 'waarschuwing', text: w.message });
    }
    this.warningsSeen = this.patient.warnings.length;
    for (let i = this.eventsSeen; i < this.patient.events.length; i++) {
      const e = this.patient.events[i];
      // Engine events go to the logbook. Events that would name a diagnosis the learner has to make
      // (rhythm, return of circulation) are 'systeem' entries: visible in the log and debrief, not as a pop-up.
      if (e) {
        const play = PLAY_TEXT[e.code];
        const kind: LogKind = HIDDEN_DURING_PLAY.has(e.code) ? 'scenario' : e.code === 'overleden' ? 'alarm' : DEVICE_FEEDBACK.has(e.code) ? 'gebeurtenis' : 'systeem';
        this.log.push({ t: e.t, kind, text: play ?? e.message, ref: e.code, ...(play ? { detail: e.message } : {}) });
      }
    }
    this.eventsSeen = this.patient.events.length;
    this.releaseLumens();
    if (Math.round(this.t) % TREND_EVERY_S === 0) this.recordTrend();
    this.checkEnd();
  }

  /** Run until the scenario ends or `maxSeconds` have passed (headless use). */
  runFor(seconds: number): void {
    const n = Math.round(seconds / this.runlog.dt);
    for (let i = 0; i < n && this.status === 'running'; i++) this.step();
  }

  /** End by the learner (button "Scenario beëindigen"). */
  finish(reason: EndReason = 'beëindigd'): void {
    if (this.status !== 'running') return;
    if (this.mdoOpen) {
      this.mdoOpen.text = 'Het overleg werd niet afgerond: de casus eindigde eerst.';
      this.mdoOpen = null;
    }
    this.status = reason;
    this.runlog.end_step = this.stepIndex;
    this.runlog.end_reason = reason;
    this.recordTrend(true);
    this.log.push({ t: this.t, kind: 'systeem', text: `Einde scenario: ${reason}` });
    this.runlog.outcome_hash = this.outcomeHash();
  }

  outcomeHash(): string {
    const finalKeys: (keyof Snapshot)[] = ['hr', 'map', 'cvp', 'co', 'pap', 'lap', 'sao2', 'svo2', 'lactate', 'ph', 'paco2', 'pao2', 'vTotal', 'fluidInCum'];
    const final = finalKeys.map((k) => this.snap[k]);
    return hashString(JSON.stringify({ trend: this.trend, final, end: this.runlog.end_step, labs: this.labs.map((l) => l.values) }));
  }

  /** Round 8c.2: note on the action being carried out what it got (a number, a draw). */
  /**
   * Review R8c B3: the engine events of the action phase of a step, applied to a copy of the patient: the messages per
   * learner action, the events in the order the engine raises them, and which of them a learner action raised.
   */
  private actionEvents(engineActions: EngineAction[], origins: { origin: number; from: number; to: number }[]) {
    const copy = structuredClone(this.patient);
    const start = copy.events.length;
    const byOrigin = new Map<number, string[]>();
    const attributed: number[] = [];
    engineActions.forEach((a, k) => {
      const before = copy.events.length;
      applyAction(copy, a);
      const o = origins.find((x) => k >= x.from && k < x.to);
      if (!o) return;
      const msgs = byOrigin.get(o.origin) ?? [];
      for (let j = before; j < copy.events.length; j++) {
        msgs.push((copy.events[j] as EngineEvent).message);
        attributed.push(j - start);
      }
      byOrigin.set(o.origin, msgs);
    });
    return { applied: copy.events.slice(start), byOrigin, attributed };
  }

  private traceAction(x: Partial<ActionTrace>) {
    if (!this.trace || this.curOrigin === null) return;
    const tr = this.trace.actions[this.curOrigin];
    if (tr) Object.assign(tr, x);
  }

  private handle(a: RunnerAction): EngineAction[] {
    const p = this.patient.p;
    switch (a.type) {
      case 'exam': {
        const id = this.followedId('labId', ++this.labCounter);
        this.labsPending.push(sampleExam(a.part, this.snap, this.patient, this.mp, id, this.findingsHints()));
        this.traceAction({ labId: id });
        return [];
      }
      case 'lab_request': {
        // Round 8c.2: a variant takes the draw the same request had in the original.
        const planned = this.follow && this.curOrigin !== null ? this.follow.plan.actions[this.curOrigin]?.labRng : undefined;
        const draw = planned ?? this.labRng;
        const id = this.followedId('labId', ++this.labCounter);
        const { result, rng } = sampleLab(a.test, this.snap, this.patient, this.mp, draw, id, this.findingsHints());
        this.traceAction({ labId: id, labRng: draw });
        this.labRng = rng;
        // Round 5: a cardiologist at the bed makes the echo there and then.
        if (a.test === 'echo' && this.present('cardioloog')) result.availableAt = Math.min(result.availableAt, this.t + this.mp.lab.echoBedside);
        if (result.availableAt <= this.t) {
          this.labs.push(result);
          this.log.push({ t: this.t, kind: 'uitslag', text: `Bevinding: ${a.test}`, ref: String(result.id) });
        } else this.labsPending.push(result);
        return [];
      }
      case 'call': {
        const m = this.team.find((x) => x.id === a.who);
        if (!m) return [];
        const phoneS = this.params.values['team.phone_answer_s'] ?? 0;
        const c = this.answer(m.id, a.sbar, !!a.come);
        this.consults.push(c);
        this.calls.push({ at: this.t + phoneS, who: m.id, label: m.label, phase: 'telefoon', text: c.text, delivered: false });
        if (c.comes && !this.coming(m.id) && !this.present(m.id)) {
          this.calls.push({ at: this.t + m.delay_s * CALL_DELAY_FACTOR[this.level], who: m.id, label: m.label, phase: 'aankomst', text: '', delivered: false });
        }
        return [];
      }
      case 'reexploration':
        this.reexplorationAsked = true;
        // Round 5: to the OR only with the surgeon; without one, the OR calls the surgeon first.
        if (!this.present('chirurg')) {
          const at = this.summon('chirurg');
          if (!this.waiting.some((w) => w.action.type === 'reexploration')) this.waiting.push({ role: 'chirurg', action: a });
          this.log.push({ t: this.t, kind: 'oproep', text: `Re-exploratie aangevraagd: de OK wacht op de chirurg (aankomst ca. ${this.clock(at)}).`, ref: 'wacht:chirurg' });
          return [];
        }
        return [a];
      case 'ecmo':
        // Round 5: ECMO only with the perfusionist; without one, the perfusionist is called and building up starts on arrival.
        if (a.flowLpm > 0 && !this.present('perfusionist')) {
          const at = this.summon('perfusionist');
          this.waiting = this.waiting.filter((w) => w.action.type !== 'ecmo');
          this.waiting.push({ role: 'perfusionist', action: a });
          this.log.push({ t: this.t, kind: 'oproep', text: `ECMO aangevraagd: de perfusionist wordt opgeroepen (aankomst ca. ${this.clock(at)}); het opbouwen begint bij aankomst.`, ref: 'wacht:perfusionist' });
          return [];
        }
        if (a.flowLpm <= 0) this.waiting = this.waiting.filter((w) => w.action.type !== 'ecmo');
        return [a];
      case 'rhythm_check':
        if (this.reaCycleFrom !== null) this.reaCycleFrom = this.t;
        return [a];
      case 'mdo_request': {
        if (this.mdoOpen || this.mdoGather !== null) {
          this.log.push({ t: this.t, kind: 'besluit', text: 'Het team is al bijeengeroepen.' });
          return [];
        }
        for (const r of MDO_REQUEST_ROLES) if (!this.present(r)) this.summon(r);
        this.mdoGather = this.t;
        const at = Math.max(this.t, ...this.calls.filter((c) => c.phase === 'aankomst' && !c.delivered && (MDO_REQUEST_ROLES as readonly string[]).includes(c.who)).map((c) => c.at));
        this.log.push({ t: this.t, kind: 'besluit', text: `Je roept het team bijeen voor een besluit. Het overleg begint als de supervisor en de chirurg er zijn (ca. ${this.clock(at)}).`, ref: 'mdo:verzoek' });
        return [];
      }
      case 'mdo': {
        if (!this.mdoOpen) {
          this.log.push({ t: this.t, kind: 'besluit', text: 'Er is nu geen overleg; roep het team bijeen als je een besluit wilt voorleggen.' });
          return [];
        }
        this.mdoDecide(a.choice, a.why);
        return [];
      }
      case 'extra_nurse':
        if (this.nurses > 1 || this.coming('verpleegkundige')) return [];
        this.calls.push({ at: this.t + this.mp.team.extraNurse, who: 'verpleegkundige', label: 'Tweede verpleegkundige', phase: 'aankomst', text: '', delivered: false });
        return [];
      case 'order_cancel': {
        const o = this.orders.find((x) => x.id === a.orderId);
        if (!o || o.startedAt !== null || o.cancelledAt !== null) return [];
        o.cancelledAt = this.t;
        this.log.push({ t: this.t, kind: 'opdracht', text: `Ingetrokken: ${o.label} (opgedragen ${this.clock(o.t)})`, ref: `ingetrokken:${o.id}` });
        // Round 17.1: a withdrawn stand-by, resume or stop leaves the pump as the other orders make it (T3).
        if (o.action.type === 'infusion_set') {
          // Tegenlezing T2: a waiting stand-by that leaned on the withdrawn order keeps nothing now; it is withdrawn too.
          for (const e of this.foldPump(o.action.drug).empty) {
            e.cancelledAt = this.t;
            this.log.push({ t: this.t, kind: 'opdracht', text: `Ingetrokken: ${e.label} (opgedragen ${this.clock(e.t)}; de pomp gaat niet lopen)`, ref: `ingetrokken:${e.id}` });
          }
          this.recomputeStandby(o.action.drug);
          // Review R17.1 B6: the lumen of a withdrawn start is free for the next action of the same step.
          this.releaseLumens();
        }
        this.reschedule();
        return [];
      }
      case 'rea_alarm': {
        if (this.calls.some((x) => x.who === 'reanimatieteam' && !x.delivered)) return [];
        const delay = (this.params.values['team.rea_delay_s'] ?? 0) * CALL_DELAY_FACTOR[this.level];
        this.calls.push({ at: this.t + delay, who: 'reanimatieteam', label: 'Reanimatieteam', phase: 'aankomst', text: '', delivered: false });
        return [];
      }
      case 'decision': {
        const d = this.scenario.available_actions.decisions.find((x) => x.id === a.what);
        if (d) this.log.push({ t: this.t, kind: 'besluit', text: d.response });
        return [];
      }
      case 'reintubate': {
        const v = this.patient.vent;
        const fio2 = Math.max(p.vent.fio20, v.fio2);
        const sedation = p.drugs.propofol.doseLow * 2;
        // Review R17.1 B3: the sedation of a reintubation runs on a pump: it gets a lumen and can stand by.
        // Tegenlezing R17.1 A T2: it runs now, so it comes before the propofol orders that still wait (they follow it).
        const waiting = this.orders.findIndex((o) => o.startedAt === null && o.cancelledAt === null && o.action.type === 'infusion_set' && o.action.drug === 'propofol');
        this.directStarts.push({ drug: 'propofol', dose: sedation, before: waiting < 0 ? this.orders.length : waiting, t: this.t });
        this.recomputeStandby('propofol');
        this.takeLumen('propofol');
        return [
          { type: 'intubate', fio2, peep: p.vent.peep0, rr: p.vent.rr0, vtMl: p.vent.vtPerKg * this.weightKg },
          { type: 'infusion_set', drug: 'propofol', dose: sedation },
        ];
      }
      case 'mute':
        this.alarms = { ...this.alarms, mutedUntil: this.t + this.mp.alarm.muteS };
        return [];
      case 'zero_transducer':
        this.monitor = { ...this.monitor, offsets: { ...this.monitor.offsets, [a.channel]: 0 } };
        return [];
      case 'interpret':
        // The learner's reading changes nothing in the patient; it is logged and judged in the debrief.
        return [];
      case 'order_unmodelled':
        // Not computed by the model (handled as an order; see startOrder).
        return [];
      case 'clue_request': {
        // Round 17.1 (H8): the next clue that was not given yet, without the why (that is for the debrief).
        const c = this.scenario.clues[this.clueLog.length];
        if (c) {
          this.clueLog.push({ t: this.t, text: c.text });
          this.log.push({ t: this.t, kind: 'gebeurtenis', text: `Aanwijzing: ${c.text}`, ref: 'aanwijzing' });
        } else this.log.push({ t: this.t, kind: 'gebeurtenis', text: 'Er zijn geen aanwijzingen meer.', ref: 'aanwijzing' });
        return [];
      }
      case 'infusion_set':
        // Round 17.1 (S1): for the engine a stand-by is a stop (iNO is set directly, without an order).
        return [a.standby ? { type: 'infusion_set', drug: a.drug, dose: 0 } : a];
      default:
        return [a];
    }
  }

  /** The patient now, as a trend point (the same fields as the stored trend). */
  trendPoint(): TrendPoint {
    const s = this.snap;
    return {
      t: s.t, hr: s.hr, map: s.map, sbp: s.sbp, dbp: s.dbp, cvp: s.cvp, pap: s.pap, lap: s.lap, sao2: s.sao2 * 100, svo2: s.svo2 * 100,
      co: s.co, ci: s.ci, lactate: s.lactate, ph: s.ph, paco2: s.paco2, pao2: s.pao2, etco2: s.etco2, urine: s.urine, temp: s.temp,
      rr: s.rr, fio2: s.fio2, svr: s.svr, pvr: s.pvr, rhythm: s.rhythm, arrest: s.arrest,
    };
  }

  /**
   * Review R8c.3 B1: a run that is stopped from outside while still running (a what-if variant at the end of the run)
   * gets a last trend point at the moment it reached, as a finished run gets one at its end.
   */
  closeTrend(): void {
    this.recordTrend();
  }

  private recordTrend(force = false) {
    const s = this.snap;
    const last = this.trend[this.trend.length - 1];
    if (!force && last && last.t === s.t) return;
    if (force && last && last.t === s.t) this.trend.pop();
    this.trend.push(this.trendPoint());
  }

  private checkEnd() {
    const ec = this.scenario.end_conditions;
    const dt = this.runlog.dt;
    if (this.patient.arrest.dead) {
      this.finish('overleden');
      return;
    }
    // While the heart has stopped the scenario continues: resuscitation is part of the training.
    const stable = this.t >= ec.stabilized.not_before_s && !this.patient.arrest.active && ec.stabilized.all.every((c) => holds(c, this.snap, this.display));
    this.stableFor = stable ? this.stableFor + dt : 0;
    const bad = ec.deteriorated.any.length > 0 && ec.deteriorated.any.some((c) => holds(c, this.snap, this.display));
    this.badFor = bad ? this.badFor + dt : 0;
    // Round 5b: a complex case holds its MDO before it ends stabilised, and an open MDO is finished first.
    const mdoFirst = this.mdoOpen !== null || this.mdoGather !== null || (this.scenario.mdo?.moment !== undefined && !this.mdoPlannedHeld);
    if (this.badFor >= ec.deteriorated.hold_s) this.finish('verslechterd');
    else if (this.stableFor >= ec.stabilized.hold_s && mdoFirst) {
      if (!this.mdoOpen && this.mdoGather === null && !this.patient.arrest.active) this.openMdo('gepland');
    } else if (this.stableFor >= ec.stabilized.hold_s) this.finish('gestabiliseerd');
    // The clock does not end a scenario during a resuscitation: it ends with ROSC or death.
    else if (this.t >= ec.time_limit_s && !this.patient.arrest.active) this.finish('tijd verstreken');
  }
}

export interface ReplayResult {
  runner: ScenarioRunner;
  hash: string;
  identical: boolean | null;
}

/** Replay (§6): same scenario version, seed and actions at the same steps → identical outcome. */
export function replay(scenario: Scenario, log: RunLog): ReplayResult {
  if (log.scenario_id !== scenario.id) throw new Error(`Runlog hoort bij ${log.scenario_id}, niet bij ${scenario.id}`);
  const r = new ScenarioRunner(scenario, { seed: log.seed, layer: log.layer, dt: log.dt, level: log.level, variant: log.variant ?? 0 });
  // Round 8c.1: the origin of a rewound run travels with it (it does not change the course or the hash).
  if (log.teruggezet) r.runlog.teruggezet = { outcome_hash: log.teruggezet.outcome_hash, stap: log.teruggezet.stap };
  const byStep = new Map<number, RunnerAction[]>();
  for (const a of log.actions) byStep.set(a.step, [...(byStep.get(a.step) ?? []), a.action]);
  const end = log.end_step ?? Number.POSITIVE_INFINITY;
  while (r.status === 'running' && r.stepIndex < end) {
    for (const a of byStep.get(r.stepIndex) ?? []) r.act(a);
    r.step();
  }
  giveCluesAtEnd(r, (byStep.get(end) ?? []).map((action) => ({ action })));
  if (r.status === 'running') r.finish((log.end_reason as EndReason) ?? 'beëindigd');
  const hash = r.outcomeHash();
  return { runner: r, hash, identical: log.outcome_hash ? hash === log.outcome_hash : null };
}

/** Review R17.1 B5: a clue asked for in the paused last step, just before the run was ended (it takes no time). */
export function giveCluesAtEnd(r: ScenarioRunner, actions: readonly { action: RunnerAction; origin?: number }[]): void {
  for (const a of actions) if (a.action.type === 'clue_request') r.requestClue(a.origin);
}

/**
 * Round 5: the ward nurses work through the orders one at a time each, in the order in which they can be started
 * (waiting for the blood bank is not their time). An order a nurse has begun stays with her; the rest is planned again
 * whenever something changes: a new order, a withdrawn one, a second nurse. Changes to the same pump keep their order.
 */
export function scheduleOrders(orders: Order[], now: number, nurses: number): Map<number, { nurse: number; prepStart: number; readyAt: number }> {
  const out = new Map<number, { nurse: number; prepStart: number; readyAt: number }>();
  const free: number[] = Array.from({ length: Math.max(1, nurses) }, () => now);
  const open = orders.filter((o) => o.lane === 'vpk' && o.startedAt === null && o.cancelledAt === null);
  const pumpReady = new Map<string, number>();
  const busy = open.filter((o) => o.prepStart !== null && o.prepStart <= now && o.nurse !== null);
  for (const o of busy) {
    const n = o.nurse as number;
    free[n] = Math.max(free[n] ?? now, o.readyAt);
    out.set(o.id, { nurse: n, prepStart: o.prepStart as number, readyAt: o.readyAt });
    if (o.action.type === 'infusion_set') pumpReady.set(o.action.drug, Math.max(pumpReady.get(o.action.drug) ?? 0, o.readyAt));
  }
  const todo = open.filter((o) => !busy.includes(o)).sort((a, b) => a.t + a.wait - (b.t + b.wait) || a.t - b.t || a.id - b.id);
  for (const o of todo) {
    const avail = Math.max(now, o.t + o.wait);
    let nurse = 0;
    for (let i = 1; i < free.length; i++) if (Math.max(free[i] ?? now, avail) < Math.max(free[nurse] ?? now, avail)) nurse = i;
    const prepStart = Math.max(free[nurse] ?? now, avail);
    let readyAt = prepStart + o.prep;
    if (o.action.type === 'infusion_set') {
      readyAt = Math.max(readyAt, pumpReady.get(o.action.drug) ?? 0);
      pumpReady.set(o.action.drug, readyAt);
    }
    free[nurse] = readyAt;
    out.set(o.id, { nurse, prepStart, readyAt });
  }
  return out;
}

/** Scripted play (tests, review reference runs): actions at given simulation times (s). */
export function playScript(scenario: Scenario, script: { t: number; action: RunnerAction }[], opts: RunnerOptions & { maxSeconds?: number } = {}): ScenarioRunner {
  const r = new ScenarioRunner(scenario, opts);
  // A resuscitation may run past the time limit; it ends with ROSC or death (register maximum).
  const max = opts.maxSeconds ?? scenario.end_conditions.time_limit_s + 3600;
  while (r.status === 'running' && r.t < max) {
    for (const s of script) if (Math.abs(s.t - r.t) < r.runlog.dt / 2) r.act(s.action);
    r.step();
  }
  if (r.status === 'running') r.finish('beëindigd');
  return r;
}
