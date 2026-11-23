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
  sampleLab,
  snapshot,
  step as engineStep,
  type AlarmState,
  type AlarmStatus,
  type Channel,
  type Displayed,
  type EngineAction,
  type LabResult,
  type LabTest,
  type Layer,
  type MonitorParams,
  type MonitorState,
  type PatientState,
  type Snapshot,
} from '@dsim/physio-engine';
import type { Condition, Level, Scenario } from './schema';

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
  | { type: 'call'; who: string; sbar: Sbar }
  | { type: 'decision'; what: string }
  | { type: 'reintubate' }
  | { type: 'mute' }
  | { type: 'zero_transducer'; channel: 'abp' | 'cvp' | 'pap' };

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
export type LogKind = 'gebeurtenis' | 'actie' | 'alarm' | 'uitslag' | 'oproep' | 'besluit' | 'waarschuwing' | 'systeem' | 'scenario';
export interface LogEntry {
  t: number;
  kind: LogKind;
  text: string;
  ref?: string;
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
      return `Gebeld: ${s.available_actions.calls.find((c) => c.id === a.who)?.label ?? a.who}`;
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

/** Engine events that a device or the team would report directly (shown as a pop-up). */
const DEVICE_FEEDBACK = new Set(['pacing_geen_draden', 'cpr_zonder_arrest', 'geen_schok', 'schok_niet_geindiceerd', 'cardioversie_jet', 'cardioversie_sinus', 'geen_sternotomie', 'heroperatie', 'ok_open', 'borstkas_open', 'bloeding_gestopt', 'ecmo_loopt', 'stop_resus']);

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
  calls: { at: number; who: string; label: string; response: string; delivered: boolean }[] = [];
  status: 'running' | EndReason = 'running';
  newAlarms: AlarmStatus[] = [];
  private queue: RunnerAction[] = [];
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
    this.log.push({ t: 0, kind: 'systeem', text: `Start scenario ${scenario.id}: ${scenario.title}` });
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

  activeAlarms(): AlarmStatus[] {
    return activeAlarms(this.alarms);
  }
  muted(): boolean {
    return this.t < this.alarms.mutedUntil;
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
      this.log.push({ t, kind: 'actie', text: describeAction(a, this.scenario, this.weightKg) });
      engineActions.push(...this.handle(a));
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
        this.log.push({ t: this.t, kind: 'uitslag', text: `Uitslag beschikbaar: ${l.test} (afgenomen ${this.clock(l.sampledAt)})`, ref: String(l.id) });
      }
    }
    for (const c of this.calls) {
      if (!c.delivered && c.at <= this.t) {
        c.delivered = true;
        this.log.push({ t: this.t, kind: 'oproep', text: `${c.label}: ${c.response}` });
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
      if (e) this.log.push({ t: e.t, kind: e.code === 'overleden' || e.code === 'arrest' ? 'alarm' : DEVICE_FEEDBACK.has(e.code) ? 'gebeurtenis' : 'systeem', text: e.message, ref: e.code });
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
      case 'lab_request': {
        const { result, rng } = sampleLab(a.test, this.snap, this.patient, this.mp, this.labRng, ++this.labCounter, this.scenario.findings_hints);
        this.labRng = rng;
        if (result.availableAt <= this.t) {
          this.labs.push(result);
          this.log.push({ t: this.t, kind: 'uitslag', text: `Bevinding: ${a.test}`, ref: String(result.id) });
        } else this.labsPending.push(result);
        return [];
      }
      case 'call': {
        const c = this.scenario.available_actions.calls.find((x) => x.id === a.who);
        if (c) this.calls.push({ at: this.t + c.delay_s * CALL_DELAY_FACTOR[this.level], who: c.id, label: c.label, response: c.response, delivered: false });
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
      rr: s.rr, fio2: s.fio2, svr: s.svr, pvr: s.pvr,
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
