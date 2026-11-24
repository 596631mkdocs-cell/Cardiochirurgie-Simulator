import { applyOverrides, defaultRegister, resolveParameters, sampleParameters, type ResolvedParameters } from '@dsim/parameters';
import {
  activeAlarms,
  createAlarmState,
  createMonitor,
  createPatient,
  deriveSeed,
  ENGINE_VERSION,
  evaluateAlarms,
  measure,
  readMonitorParams,
  Rng,
  EXAM_LABEL,
  DRUGS,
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
  type Snapshot,
} from '@dsim/physio-engine';
import type { Condition, Level, Scenario } from './schema';
import { FLUID_NAME, formularyItem, nlNumber, O2_NAME } from './formulary';

export interface Sbar {
  s: string;
  b: string;
  a: string;
  r: string;
}

/** Everything a learner (or a test script) can do. Engine actions are passed through. */
export type RunnerAction =
  | EngineAction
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
  | { type: 'order_unmodelled'; item: string; dose: number };

/**
 * Round 4: medication, fluids, blood and oxygen are orders. The nurse prepares, checks and gives them; the effect
 * starts after the register time for that kind of order (faster for what lies ready). Ventilator settings, iNO,
 * procedures and decisions stay direct.
 */
export type OrderKind = 'infuus_nieuw' | 'infuus_wijzigen' | 'infuus_stop' | 'bolus' | 'vocht' | 'bloed_ery' | 'bloed_ffp' | 'bloed_plt' | 'zuurstof' | 'niet_gemodelleerd';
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
  layer: Exclude<Layer, 'L0'>;
  level: Level;
  dt: number;
  created: string;
  actions: LoggedAction[];
  end_step: number | null;
  end_reason: EndReason | null;
  outcome_hash: string | null;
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

function describeAction(a: RunnerAction, s: Scenario, weightKg: number): string {
  switch (a.type) {
    case 'fluid_bolus':
      return `Vochtbolus ${a.fluid === 'ery' ? 'erytrocyten' : a.fluid} ${fmtNum(a.volumeMl)} mL (${fmtNum(a.volumeMl / weightKg, 1)} mL/kg) in ${fmtNum(a.durationS / 60)} min`;
    case 'infusion_set':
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
      return `Gebeld: ${s.available_actions.calls.find((c) => c.id === a.who)?.label ?? a.who}${a.come ? ', gevraagd te komen' : ''}${sbarQuality(a.sbar).complete ? '' : ' (SBAR onvolledig)'}`;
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

const SBAR_NAMES: Record<keyof Sbar, string> = { s: 'situatie', b: 'achtergrond', a: 'beoordeling', r: 'vraag' };
/**
 * Is an SBAR field filled with content? A number, or a word of at least two different letters ('VF' counts, 'x' or 'xx'
 * does not). Deliberately simple: it checks presence, not clinical quality.
 */
export function sbarQuality(sbar: Sbar): { complete: boolean; missing: string[] } {
  const filled = (x: string) => {
    const t = x.trim();
    if (/\d/.test(t)) return true;
    const letters = t.toLowerCase().replace(/[^\p{L}]/gu, '');
    return /\p{L}{2,}/u.test(t) && new Set(letters).size >= 2;
  };
  const missing = (Object.keys(SBAR_NAMES) as (keyof Sbar)[]).filter((k) => !filled(sbar[k] ?? '')).map((k) => SBAR_NAMES[k]);
  return { complete: missing.length === 0, missing };
}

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
}

/** Level effects on the team around the learner (§ levels): how fast help arrives. */
const CALL_DELAY_FACTOR: Record<Level, number> = { 'co-assistent': 0.5, aios: 1, specialist: 1.5 };

/** Scenario runner (§7): reads the scenario, drives the engine, records actions and hands the runlog to scoring. */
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
  private stableFor = 0;
  private badFor = 0;
  private warningsSeen = 0;
  private eventsSeen = 0;
  private firedOnce = new Set<string>();
  readonly level: Level;

  constructor(scenario: Scenario, opts: RunnerOptions = {}) {
    this.scenario = scenario;
    const seed = opts.seed ?? scenario.variability.seed;
    const layer = opts.layer ?? scenario.layer ?? 'L5';
    this.level = opts.level ?? (scenario.levels.includes('aios') ? 'aios' : (scenario.levels[0] ?? 'aios'));
    const dt = opts.dt ?? 1;
    const reg = defaultRegister();
    const pt = scenario.patient;
    const population = scenario.population_profile.population;
    let r = resolveParameters(reg, { population, ageYears: pt.age_years, weightKg: pt.weight_kg });
    r = applyOverrides(r, scenario.population_profile.parameter_overrides, `scenario ${scenario.id} (profiel)`, scenario.clinical_review.validation_status);
    r = applyOverrides(r, pt.baseline, `scenario ${scenario.id} (patiënt)`, scenario.clinical_review.validation_status);
    if (scenario.variability.sample.length) {
      const rng = new Rng(deriveSeed(seed, 'patient'));
      r = sampleParameters(r, scenario.variability.sample, () => rng.uniform());
    }
    this.params = r;
    this.mp = readMonitorParams(r.values);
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
    this.runlog = {
      format: 'dsim-runlog/1', engine_version: ENGINE_VERSION, scenario_id: scenario.id, scenario_version: scenario.version,
      seed, layer, level: this.level, dt, created: new Date().toISOString(), actions: [], end_step: null, end_reason: null, outcome_hash: null,
    };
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

  /** Queue a learner action; it is applied at the start of the next step and written to the runlog. */
  act(a: RunnerAction): void {
    if (this.status !== 'running') return;
    this.queue.push(a);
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
    return plan ? { id: ++this.orderCounter, ...plan } : null;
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
        const pending = this.orders.some((o) => o.startedAt === null && o.action.type === 'infusion_set' && o.action.drug === a.drug && o.action.dose > 0);
        const running = this.patient.drugs[a.drug].rate > 0 || pending;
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
    // Changes to the same pump keep their order: a change starts no earlier than the one before it.
    let readyAt = t + delay;
    if (a.type === 'infusion_set') {
      for (const o of this.orders) if (o.startedAt === null && o.action.type === 'infusion_set' && o.action.drug === a.drug) readyAt = Math.max(readyAt, o.readyAt);
    }
    return { t, action: a, kind, prefilled, readyAt, startedAt: null, label, outOfModel: null };
  }

  /** The nurse starts an order: log it, mark an unknown consequence, and hand the engine what it computes. */
  private startOrder(o: Order, t: number): EngineAction[] {
    const a = o.action;
    const verb = o.kind === 'infuus_stop' ? 'Gestopt' : o.kind === 'infuus_wijzigen' ? 'Aangepast' : o.kind === 'bolus' || o.kind === 'niet_gemodelleerd' ? 'Toegediend' : 'Gestart';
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
    return this.handle(a);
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
    const ch = this.scenario.monitor.channels;
    return { ...this.scenario.findings_hints, lines: { cvc: ch.includes('cvp'), pac: ch.includes('pap'), la: ch.includes('lap'), drains: this.scenario.patient.initial.drainMlH !== undefined } };
  }

  /** Conditions in scenario content: engine variables plus a few run variables. */
  private cond(c: Condition): boolean {
    if (c.variable === 'rosc_count' || c.variable === 'shock_count') {
      const v = c.variable === 'rosc_count' ? this.log.filter((l) => l.ref === 'rosc').length : this.runlog.actions.filter((x) => x.action.type === 'defibrillate').length;
      return holds({ ...c, variable: '__v' }, { __v: v } as unknown as Snapshot, null);
    }
    return holds(c, this.snap, this.display);
  }

  /**
   * The phone answer of a colleague, decided at the moment of calling: it can only use what the caller can see now.
   * During a circulatory arrest a short call is enough: no SBAR check, and the colleague comes. Otherwise an
   * incomplete SBAR gets a question back (no advice, nobody comes); a complete one gets the first scenario answer whose
   * conditions hold, or the default answer.
   */
  answer(who: string, sbar: Sbar, come: boolean): { text: string; comes: boolean } {
    const c = this.scenario.available_actions.calls.find((x) => x.id === who);
    if (!c) return { text: '', comes: false };
    const d = this.display;
    const holdsAll = (r: (typeof c.responses)[number]) => r.when.every((x) => this.cond(x));
    if (this.patient.arrest.active) {
      const hit = c.responses.find((r) => r.when.some((x) => x.variable === 'arrest') && holdsAll(r));
      return { text: hit ? fillPlaceholders(hit.text, d) : 'Ik hoor dat de patiënt geen output heeft. Ik kom direct; geef het reanimatiesein als dat nog niet is gebeurd.', comes: true };
    }
    const q = sbarQuality(sbar);
    if (!q.complete) {
      return {
        text: `Ik mis nog de ${q.missing.join(', ')}. Wat is er aan de hand, wat zie je bij de patiënt, wat heb je al gedaan en wat vraag je van mij? Bel me terug als je dat op een rij hebt.`,
        comes: false,
      };
    }
    const hit = c.responses.find(holdsAll);
    const text = fillPlaceholders(hit ? hit.text : c.response, d);
    if (hit?.comes) return { text, comes: true };
    return { text: come ? `${text} Ik kom naar je toe.` : text, comes: come };
  }

  /** What a colleague or the resuscitation team reports on arrival: what they find at that moment. */
  arrival(who: string): string {
    const d = this.display;
    const arrest = this.patient.arrest.active;
    if (who === 'reanimatieteam') {
      return arrest
        ? 'Het reanimatieteam is aan bed. Wie leidt? Wat is het ritme, hoe lang al, en wat is de laatste handeling geweest?'
        : `Het reanimatieteam is aan bed, maar de patiënt heeft output (MAP ${fillPlaceholders('{map}', d)}). Wat is de reden van het sein? We blijven nog even.`;
    }
    if (arrest) return 'is aan bed, ziet de circulatiestilstand en sluit aan bij de reanimatie. Wie leidt, wat is het ritme en hoe lang al?';
    return fillPlaceholders('is aan bed en beoordeelt de patiënt: MAP {map}, frequentie {hr}, CVD {cvp}, saturatie {spo2} %. Vertel wat je sinds het telefoontje hebt gedaan.', d);
  }

  step(): void {
    if (this.status !== 'running') return;
    const dt = this.runlog.dt;
    const t = this.t;
    const engineActions: EngineAction[] = [];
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
      engineActions.push(...(ev.actions as EngineAction[]));
      if (!this.firedOnce.has(ev.id)) this.log.push({ t, kind: ev.log ? 'gebeurtenis' : 'scenario', text: ev.log || ev.label, ref: ev.id });
      this.firedOnce.add(ev.id);
    }
    // Learner actions queued since the previous step.
    const queued = this.queue;
    this.queue = [];
    for (const a of queued) {
      this.runlog.actions.push({ step: this.stepIndex, t, action: a });
      const order = this.makeOrder(a, t);
      if (order) {
        this.orders.push(order);
        const min = Math.max(1, Math.round((order.readyAt - t) / 60));
        this.log.push({ t, kind: 'opdracht', text: `Opdracht: ${order.label} — start om ${this.clock(order.readyAt)} (${order.prefilled ? 'ligt klaar, ' : ''}over ca. ${min} min)`, ref: `opdracht:${order.id}` });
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
      engineActions.push(...this.handle(a));
    }
    // Orders whose time has come: the nurse starts them now.
    for (const o of this.orders) {
      if (o.startedAt !== null || o.readyAt > t) continue;
      o.startedAt = t;
      engineActions.push(...this.startOrder(o, t));
    }
    this.patient = engineStep(this.patient, dt, engineActions);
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
      }
    }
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

  private handle(a: RunnerAction): EngineAction[] {
    const p = this.patient.p;
    switch (a.type) {
      case 'exam': {
        this.labsPending.push(sampleExam(a.part, this.snap, this.patient, this.mp, ++this.labCounter, this.findingsHints()));
        return [];
      }
      case 'lab_request': {
        const { result, rng } = sampleLab(a.test, this.snap, this.patient, this.mp, this.labRng, ++this.labCounter, this.findingsHints());
        this.labRng = rng;
        if (result.availableAt <= this.t) {
          this.labs.push(result);
          this.log.push({ t: this.t, kind: 'uitslag', text: `Bevinding: ${a.test}`, ref: String(result.id) });
        } else this.labsPending.push(result);
        return [];
      }
      case 'call': {
        const c = this.scenario.available_actions.calls.find((x) => x.id === a.who);
        if (!c) return [];
        const phoneS = this.params.values['team.phone_answer_s'] ?? 0;
        const { text, comes } = this.answer(c.id, a.sbar, !!a.come);
        this.calls.push({ at: this.t + phoneS, who: c.id, label: c.label, phase: 'telefoon', text, delivered: false });
        if (comes && !this.calls.some((x) => x.who === c.id && x.phase === 'aankomst' && !x.delivered)) {
          this.calls.push({ at: this.t + c.delay_s * CALL_DELAY_FACTOR[this.level], who: c.id, label: c.label, phase: 'aankomst', text: '', delivered: false });
        }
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
        return [
          { type: 'intubate', fio2, peep: p.vent.peep0, rr: p.vent.rr0, vtMl: p.vent.vtPerKg * this.weightKg },
          { type: 'infusion_set', drug: 'propofol', dose: p.drugs.propofol.doseLow * 2 },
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
      default:
        return [a];
    }
  }

  private recordTrend(force = false) {
    const s = this.snap;
    const last = this.trend[this.trend.length - 1];
    if (!force && last && last.t === s.t) return;
    if (force && last && last.t === s.t) this.trend.pop();
    this.trend.push({
      t: s.t, hr: s.hr, map: s.map, sbp: s.sbp, dbp: s.dbp, cvp: s.cvp, pap: s.pap, lap: s.lap, sao2: s.sao2 * 100, svo2: s.svo2 * 100,
      co: s.co, ci: s.ci, lactate: s.lactate, ph: s.ph, paco2: s.paco2, pao2: s.pao2, etco2: s.etco2, urine: s.urine, temp: s.temp,
      rr: s.rr, fio2: s.fio2, svr: s.svr, pvr: s.pvr, rhythm: s.rhythm, arrest: s.arrest,
    });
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
    if (this.badFor >= ec.deteriorated.hold_s) this.finish('verslechterd');
    else if (this.stableFor >= ec.stabilized.hold_s) this.finish('gestabiliseerd');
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
  const r = new ScenarioRunner(scenario, { seed: log.seed, layer: log.layer, dt: log.dt, level: log.level });
  const byStep = new Map<number, RunnerAction[]>();
  for (const a of log.actions) byStep.set(a.step, [...(byStep.get(a.step) ?? []), a.action]);
  const end = log.end_step ?? Number.POSITIVE_INFINITY;
  while (r.status === 'running' && r.stepIndex < end) {
    for (const a of byStep.get(r.stepIndex) ?? []) r.act(a);
    r.step();
  }
  if (r.status === 'running') r.finish((log.end_reason as EndReason) ?? 'beëindigd');
  const hash = r.outcomeHash();
  return { runner: r, hash, identical: log.outcome_hash ? hash === log.outcome_hash : null };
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
