import { clamp, relax } from './math';
import { MIN_PRESSURE_SPAN } from './numerics';
import { req } from './params';
import { Rng } from './rng';
import type { PacingBlock, PacingMode, PatientState, RhythmKind, Snapshot } from './types';
import type { ExamPart } from './exam';
import { abgKey, coagKey, coKey, ecgKey, echoKey, NO_RATE, vbgKey, type InterpretationKey } from './interpretation';
import { WOOD_TO_DYN } from './numerics';

/**
 * Monitor and lab model (§8.6): the learner sees measurements, not the true engine values —
 * with noise, delay and artefacts. All noise comes from seeded streams stored in the state.
 */
export function readMonitorParams(v: Record<string, number>) {
  const r = (id: string) => req(v, id);
  return {
    noise: { hr: r('mon.noise_hr'), bp: r('mon.noise_bp'), cvp: r('mon.noise_cvp'), pap: r('mon.noise_pap'), spo2: r('mon.noise_spo2'), etco2: r('mon.noise_etco2'), temp: r('mon.noise_temp') },
    spo2Tau: r('mon.spo2_tau'),
    lowperfThreshold: r('mon.lowperf_threshold'),
    lowperfDropoutProb: r('mon.lowperf_dropout_prob'),
    // Round 4: from order to start (the nurse prepares, checks and gives), and the window for reassessment.
    order: {
      infusionNew: r('order.delay_infusion_new_s'), infusionChange: r('order.delay_infusion_change_s'), infusionStop: r('order.delay_infusion_stop_s'),
      bolus: r('order.delay_bolus_s'), fluid: r('order.delay_fluid_s'), prefilled: r('order.delay_prefilled_s'), bloodEry: r('order.delay_blood_ery_s'),
      bloodFfp: r('order.delay_blood_ffp_s'), bloodPlt: r('order.delay_blood_plt_s'), oxygen: r('order.delay_oxygen_s'), unmodelled: r('order.delay_unmodelled_s'),
      reassess: r('order.reassess_s'),
      // Round 5: drugs from the resuscitation box when the team is there; the nurse's own time for a blood product.
      reaTeam: r('order.delay_rea_team_s'), bloodHandling: r('order.blood_handling_s'),
    },
    // Round 5: who comes how fast, the second nurse, and how far a value the caller names may be off.
    team: {
      delay: {
        supervisor: r('team.delay_supervisor_s'), chirurg: r('team.delay_chirurg_s'), cardioloog: r('team.delay_cardioloog_s'),
        anesthesioloog: r('team.delay_anesthesioloog_s'), perfusionist: r('team.delay_perfusionist_s'), fysiotherapeut: r('team.delay_fysiotherapeut_s'),
      },
      extraNurse: r('team.extra_nurse_s'),
      tol: {
        map: r('team.report_tol_map_mmhg'), hr: r('team.report_tol_hr'), cvp: r('team.report_tol_cvp_mmhg'), pap: r('team.report_tol_pap_mmhg'),
        spo2: r('team.report_tol_spo2_pct'), drainRel: r('team.report_tol_drain_rel'), drainMin: r('team.report_tol_drain_mlh'), rr: r('team.report_tol_rr'),
      },
      mdo: { reintubateSpo2: r('team.mdo_reintubate_spo2_pct'), reintubateSpo2Severe: r('team.mdo_reintubate_spo2_severe_pct'), reintubateFio2: r('team.mdo_reintubate_fio2'), tamponadeMmHg: r('team.mdo_tamponade_mmhg'), bleedMlKgH: r('team.mdo_bleed_ml_kg_h') },
      proposal: { bolusS: r('team.proposal_bolus_s'), tempStepC: r('team.proposal_temp_step_c'), tempMaxC: r('team.proposal_temp_max_c'), rrRel: r('team.proposal_rr_rel'), overdriveBpm: r('team.proposal_overdrive_bpm') },
    },
    lab: {
      delay: { abg: r('lab.delay_abg'), vbg: r('lab.delay_vbg'), co: r('lab.delay_co'), echo: r('lab.delay_echo'), cxr: r('lab.delay_cxr'), exam: 0, coag: r('lab.delay_coag'), ecg: r('lab.delay_ecg') },
      echoBedside: r('lab.delay_echo_bedside_s'),
      coag: { inrPerDeficit: r('lab.inr_per_deficit'), apttBase: r('lab.aptt_base'), apttPerHeparin: r('lab.aptt_per_heparin'), apttPerDeficit: r('lab.aptt_per_deficit'), actBase: r('lab.act_base'), actPerHeparin: r('lab.act_per_heparin') },
      noise: { ph: r('lab.noise_ph'), pco2: r('lab.noise_pco2'), po2: r('lab.noise_po2'), hco3: r('lab.noise_hco3'), lactate: r('lab.noise_lactate'), hb: r('lab.noise_hb'), sat: r('lab.noise_sat'), coRel: r('lab.noise_co_rel') },
      ref: {
        ph: [r('lab.ref_ph_low'), r('lab.ref_ph_high')] as [number, number],
        pco2: [r('lab.ref_pco2_low'), r('lab.ref_pco2_high')] as [number, number],
        po2: [r('lab.ref_po2_low'), r('lab.ref_po2_high')] as [number, number],
        hco3: [r('lab.ref_hco3_low'), r('lab.ref_hco3_high')] as [number, number],
        be: [r('lab.ref_be_low'), r('lab.ref_be_high')] as [number, number],
        lactateHigh: r('lab.ref_lactate_high'),
        hb: [r('lab.ref_hb_low'), r('lab.ref_hb_high')] as [number, number],
        svo2: [r('lab.ref_svo2_low'), r('lab.ref_svo2_high')] as [number, number],
        sao2Low: r('lab.ref_sao2_low'),
        ciLow: r('lab.ref_ci_low'),
        svri: [r('lab.ref_svri_low'), r('lab.ref_svri_high')] as [number, number],
        fibLow: r('lab.ref_fib_low'),
        pltLow: r('lab.ref_plt_low'),
        inrHigh: r('lab.ref_inr_high'),
        apttHigh: r('lab.ref_aptt_high'),
        actHigh: r('lab.ref_act_high'),
      },
      coagNoiseRel: r('lab.noise_coag_rel'),
      noisePvo2Rel: r('lab.noise_pvo2_rel'),
      po2ReportMin: r('lab.po2_report_min_mmhg'),
    },
    alarm: {
      mapLow: r('alarm.map_low'), mapLowCrit: r('alarm.map_low_crit'), mapHigh: r('alarm.map_high'),
      hrLow: r('alarm.hr_low'), hrHigh: r('alarm.hr_high'), hrLowCrit: r('alarm.hr_low_crit'), hrHighCrit: r('alarm.hr_high_crit'),
      spo2Low: r('alarm.spo2_low'), spo2LowCrit: r('alarm.spo2_low_crit'), cvpLow: r('alarm.cvp_low'), cvpHigh: r('alarm.cvp_high'),
      etco2Low: r('alarm.etco2_low'), etco2High: r('alarm.etco2_high'), papHigh: r('alarm.pap_mean_high'), papMapCrit: r('alarm.pap_map_ratio_crit'),
      rrLow: r('alarm.rr_low'), rrHigh: r('alarm.rr_high'), tempLow: r('alarm.temp_low'), tempHigh: r('alarm.temp_high'),
      urineLowS: r('alarm.urine_low_s'), delayS: r('alarm.delay_s'), muteS: r('alarm.mute_s'), urineTarget: r('renal.target'), apneaRr: r('alarm.apnea_rr'),
    },
    interp: {
      fillingLowRel: r('interp.filling_low_rel'), fillingHighRel: r('interp.filling_high_rel'), functionReduced: r('interp.function_reduced'),
      functionSevere: r('interp.function_severe'), papHighRel: r('interp.pap_high_rel'), svrLowRel: r('interp.svr_low_rel'),
      perfusionLow: r('interp.perfusion_low'), atelShunt: r('interp.atel_shunt'), congLap: r('o2.cong_lap_threshold'),
      periFluidMlKg: r('interp.peri_fluid_ml_kg'), tamponadePPeri: r('interp.tamponade_ppericard'), woundBleedingMlH: r('interp.wound_bleeding_ml_h'), drainStripVisible: r('interp.drain_strip_visible'),
      borderlineSd: r('interp.borderline_sd'), borderlineRel: r('interp.borderline_rel'), drainClottedPatency: r('interp.drain_clotted_patency'),
    },
    echo: {
      lveddRef: r('echo.lvedd_ref_mm'), lvefRef: r('echo.lvef_ref'), tapseRef: r('echo.tapse_ref_mm'), vciRef: r('echo.vci_ref_mm'),
      vciVarRef: r('echo.vci_var_ref'), effusionMmPerMlKg: r('echo.effusion_mm_per_ml_kg'),
      fillMin: r('echo.fill_min'), fillMax: r('echo.fill_max'), efMin: r('echo.ef_min'), efMax: r('echo.ef_max'),
      contractilityMin: r('echo.contractility_min'), contractilityMax: r('echo.contractility_max'), vciVarMin: r('echo.vci_var_min'),
      vciVarMax: r('echo.vci_var_max'), effusionMaxMm: r('echo.effusion_max_mm'),
    },
    exam: {
      durationShort: r('exam.duration_short_s'), durationLong: r('exam.duration_long_s'), sedated: r('exam.sedated_level'), agitation: r('exam.agitation_stress'),
      drowsyPaco2: r('exam.drowsy_paco2'), drowsySao2: r('exam.drowsy_sao2'), cyanosisSao2: r('exam.cyanosis_sao2'), paleHb: r('exam.pale_hb'),
      mottledRel: r('exam.mottled_perfusion_rel'), crtNormal: r('exam.crt_normal_s'), crtMax: r('exam.crt_max_s'),
      sbpCentralWeak: r('exam.sbp_central_weak'), sbpPeripheralWeak: r('exam.sbp_peripheral_weak'), sbpPeripheralAbsent: r('exam.sbp_peripheral_absent'),
      perfPeripheralAbsent: r('exam.perfusion_peripheral_absent_rel'), afDeficitHr: r('exam.af_deficit_hr'), afDeficitFrac: r('exam.af_deficit_frac'),
      ecmoNonPulsatilePp: r('exam.ecmo_nonpulsatile_pp'), pupilsFixedS: r('exam.pupils_fixed_s'), drainRedMlKgH: r('exam.drain_red_ml_kg_h'),
      cvpDistended: r('exam.cvp_distended'), cvpFlat: r('exam.cvp_flat'),
    },
  };
}
export type MonitorParams = ReturnType<typeof readMonitorParams>;

export type Channel = 'ecg' | 'abp' | 'cvp' | 'pap' | 'lap' | 'pleth' | 'co2' | 'temp';

export interface MonitorState {
  rng: number;
  spo2Filtered: number;
  spo2Dropout: boolean;
  /** Transducer offsets (artefacts such as a wrong zero), per pressure channel. */
  offsets: { abp: number; cvp: number; pap: number };
}

export interface Displayed {
  hr: number;
  sbp: number;
  dbp: number;
  map: number;
  cvp: number;
  spap: number;
  dpap: number;
  pap: number;
  lap: number;
  spo2: number | null;
  spo2Quality: 'ok' | 'zwak';
  etco2: number | null;
  rr: number;
  temp: number;
  ppv: number;
  perfusionIndex: number;
  urineMlKgH: number;
  urineMlH: number;
  drainMlH: number;
  drainCum: number;
  fluidBalance: number;
  /** L5: rhythm on the monitor, palpable pulse, pacing and chest compressions. */
  rhythm: RhythmKind;
  pulse: boolean;
  paced: boolean;
  cpr: boolean;
}

export function createMonitor(seed: number, sao2: number): MonitorState {
  return { rng: seed, spo2Filtered: sao2 * 100, spo2Dropout: false, offsets: { abp: 0, cvp: 0, pap: 0 } };
}

/** One monitor update (1 Hz). Consumes a fixed number of random draws per call (replay-safe). */
export function measure(s: Snapshot, prev: MonitorState, mp: MonitorParams, dt: number, weightKg: number): { display: Displayed; state: MonitorState } {
  const rng = new Rng(prev.rng);
  const g = () => rng.gauss();
  const nHr = g(), nBp = g(), nCvp = g(), nPap = g(), nSpo2 = g(), nEt = g(), nT = g(), nLap = g();
  const u = rng.uniform();
  const n = mp.noise;
  const spo2Filtered = relax(prev.spo2Filtered, Number.isFinite(s.sao2) ? s.sao2 * 100 : prev.spo2Filtered, dt, mp.spo2Tau);
  const lowPerf = s.perfusionIndex < mp.lowperfThreshold;
  const dropout = lowPerf && u < mp.lowperfDropoutProb;
  const o = prev.offsets;
  const noPulse = s.pulse === false;
  const electrical = s.rhythm === 'vf' || s.rhythm === 'asystole' ? Number.NaN : s.hr;
  const display: Displayed = {
    hr: Number.isFinite(electrical) ? Math.max(0, electrical + (noPulse ? 0 : n.hr * nHr)) : Number.NaN,
    sbp: s.sbp + o.abp + n.bp * nBp,
    dbp: s.dbp + o.abp + n.bp * nBp,
    map: s.map + o.abp + n.bp * nBp,
    cvp: s.cvp + o.cvp + n.cvp * nCvp,
    spap: s.spap + o.pap + n.pap * nPap,
    dpap: s.dpap + o.pap + n.pap * nPap,
    pap: s.pap + o.pap + n.pap * nPap,
    lap: s.lap + n.cvp * nLap,
    spo2: dropout || noPulse ? null : clamp(Math.round(spo2Filtered + n.spo2 * nSpo2), 0, 100),
    spo2Quality: lowPerf ? 'zwak' : 'ok',
    etco2: s.vent.mode === 'mechanical' && Number.isFinite(s.etco2) ? Math.max(0, s.etco2 + n.etco2 * nEt) : null,
    rr: s.rr,
    temp: s.temp + n.temp * nT,
    ppv: s.ppv,
    perfusionIndex: s.perfusionIndex,
    urineMlKgH: s.urine,
    urineMlH: s.urine * weightKg,
    drainMlH: s.drainRate,
    drainCum: s.drainCum,
    fluidBalance: s.fluidBalance,
    rhythm: s.rhythm ?? 'sinus',
    pulse: !noPulse,
    paced: !!s.paced,
    cpr: !!s.cpr,
  };
  return { display, state: { rng: rng.state, spo2Filtered, spo2Dropout: dropout, offsets: { ...o } } };
}

// ---------------------------------------------------------------------------------------------
// Alarms (§17.2): three priorities, delay before activation, mute pauses sound only.

export type AlarmPriority = 'high' | 'medium' | 'low';
export interface AlarmDef {
  id: string;
  priority: AlarmPriority;
  channel?: Channel;
  /** Measured value and limit, for the alarm text. */
  check: (d: Displayed, a: MonitorParams['alarm'], ctx: AlarmContext) => { on: boolean; value?: number; limit?: number };
  label: string;
}
export interface AlarmContext {
  spontaneous: boolean;
  urineLowFor: number;
}

export const ALARMS: AlarmDef[] = [
  { id: 'asystole', priority: 'high', channel: 'ecg', label: 'Asystolie', check: (d) => ({ on: d.rhythm === 'asystole' }) },
  { id: 'vf_vt', priority: 'high', channel: 'ecg', label: 'VF/VT', check: (d) => ({ on: d.rhythm === 'vf' || d.rhythm === 'vt' }) },
  { id: 'no_pulse', priority: 'high', channel: 'abp', label: 'Geen arteriële pulsatie', check: (d) => ({ on: !d.pulse && d.rhythm !== 'vf' && d.rhythm !== 'asystole' }) },
  { id: 'apnea', priority: 'high', label: 'Apneu', check: (d, a, c) => ({ on: c.spontaneous && d.rr < a.apneaRr, value: d.rr }) },
  // A rhythm the pacemaker takes over (paced beats with capture) is no rhythm alarm on a monitor with pacer detection.
  { id: 'rhythm_change', priority: 'medium', channel: 'ecg', label: 'Ritmestoornis', check: (d) => ({ on: (d.rhythm === 'af' || d.rhythm === 'jet' || d.rhythm === 'avb3') && !d.paced }) },
  { id: 'map_low_crit', priority: 'high', channel: 'abp', label: 'MAP kritisch laag', check: (d, a) => ({ on: d.map < a.mapLowCrit, value: d.map, limit: a.mapLowCrit }) },
  { id: 'map_low', priority: 'medium', channel: 'abp', label: 'MAP laag', check: (d, a) => ({ on: d.map < a.mapLow && d.map >= a.mapLowCrit, value: d.map, limit: a.mapLow }) },
  { id: 'map_high', priority: 'medium', channel: 'abp', label: 'MAP hoog', check: (d, a) => ({ on: d.map > a.mapHigh, value: d.map, limit: a.mapHigh }) },
  { id: 'hr_high_crit', priority: 'high', channel: 'ecg', label: 'HF kritisch hoog', check: (d, a) => ({ on: d.hr > a.hrHighCrit, value: d.hr, limit: a.hrHighCrit }) },
  { id: 'hr_low_crit', priority: 'high', channel: 'ecg', label: 'HF kritisch laag', check: (d, a) => ({ on: d.hr < a.hrLowCrit, value: d.hr, limit: a.hrLowCrit }) },
  { id: 'hr_high', priority: 'medium', channel: 'ecg', label: 'HF hoog', check: (d, a) => ({ on: d.hr > a.hrHigh && d.hr <= a.hrHighCrit, value: d.hr, limit: a.hrHigh }) },
  { id: 'hr_low', priority: 'medium', channel: 'ecg', label: 'HF laag', check: (d, a) => ({ on: d.hr < a.hrLow && d.hr >= a.hrLowCrit, value: d.hr, limit: a.hrLow }) },
  { id: 'spo2_low_crit', priority: 'high', channel: 'pleth', label: 'SpO2 kritisch laag', check: (d, a) => ({ on: d.spo2 !== null && d.spo2 < a.spo2LowCrit, value: d.spo2 ?? undefined, limit: a.spo2LowCrit }) },
  { id: 'spo2_low', priority: 'medium', channel: 'pleth', label: 'SpO2 laag', check: (d, a) => ({ on: d.spo2 !== null && d.spo2 < a.spo2Low && d.spo2 >= a.spo2LowCrit, value: d.spo2 ?? undefined, limit: a.spo2Low }) },
  { id: 'pap_ratio_crit', priority: 'high', channel: 'pap', label: 'PAP nadert systemische druk', check: (d, a) => ({ on: d.pap / Math.max(1, d.map) > a.papMapCrit, value: d.pap, limit: a.papMapCrit * d.map }) },
  { id: 'pap_high', priority: 'medium', channel: 'pap', label: 'PAP hoog', check: (d, a) => ({ on: d.pap > a.papHigh && d.pap / Math.max(1, d.map) <= a.papMapCrit, value: d.pap, limit: a.papHigh }) },
  { id: 'etco2_low', priority: 'medium', channel: 'co2', label: 'etCO2 laag', check: (d, a) => ({ on: d.etco2 !== null && d.etco2 < a.etco2Low, value: d.etco2 ?? undefined, limit: a.etco2Low }) },
  { id: 'etco2_high', priority: 'medium', channel: 'co2', label: 'etCO2 hoog', check: (d, a) => ({ on: d.etco2 !== null && d.etco2 > a.etco2High, value: d.etco2 ?? undefined, limit: a.etco2High }) },
  { id: 'rr_high', priority: 'medium', label: 'AF hoog', check: (d, a, c) => ({ on: c.spontaneous && d.rr > a.rrHigh, value: d.rr, limit: a.rrHigh }) },
  { id: 'rr_low', priority: 'medium', label: 'AF laag', check: (d, a, c) => ({ on: c.spontaneous && d.rr < a.rrLow, value: d.rr, limit: a.rrLow }) },
  { id: 'spo2_signal', priority: 'low', channel: 'pleth', label: 'SpO2-signaal zwak', check: (d) => ({ on: d.spo2Quality === 'zwak' }) },
  { id: 'cvp_high', priority: 'low', channel: 'cvp', label: 'CVD hoog', check: (d, a) => ({ on: d.cvp > a.cvpHigh, value: d.cvp, limit: a.cvpHigh }) },
  { id: 'cvp_low', priority: 'low', channel: 'cvp', label: 'CVD laag', check: (d, a) => ({ on: d.cvp < a.cvpLow, value: d.cvp, limit: a.cvpLow }) },
  { id: 'temp_low', priority: 'low', channel: 'temp', label: 'Temperatuur laag', check: (d, a) => ({ on: d.temp < a.tempLow, value: d.temp, limit: a.tempLow }) },
  { id: 'temp_high', priority: 'low', channel: 'temp', label: 'Temperatuur hoog', check: (d, a) => ({ on: d.temp > a.tempHigh, value: d.temp, limit: a.tempHigh }) },
  { id: 'urine_low', priority: 'low', label: 'Urineproductie onder streefwaarde', check: (d, a, c) => ({ on: c.urineLowFor >= a.urineLowS, value: d.urineMlKgH, limit: a.urineTarget }) },
];

export interface AlarmStatus {
  id: string;
  priority: AlarmPriority;
  label: string;
  pendingSince: number | null;
  activeSince: number | null;
  /** Since when the condition has been false while the alarm is still active (clear delay). */
  clearingSince: number | null;
  value?: number;
  limit?: number;
}

export interface AlarmState {
  items: Record<string, AlarmStatus>;
  mutedUntil: number;
  urineLowFor: number;
}

export function createAlarmState(): AlarmState {
  const items: Record<string, AlarmStatus> = {};
  for (const a of ALARMS) items[a.id] = { id: a.id, priority: a.priority, label: a.label, pendingSince: null, activeSince: null, clearingSince: null };
  return { items, mutedUntil: -1, urineLowFor: 0 };
}

/** Evaluate alarms on displayed values. Returns the new state and the alarms that became active this step. */
export function evaluateAlarms(d: Displayed, prev: AlarmState, mp: MonitorParams, t: number, dt: number, channels: Channel[], spontaneous: boolean) {
  const a = mp.alarm;
  const urineLowFor = d.urineMlKgH < a.urineTarget ? prev.urineLowFor + dt : 0;
  const ctx: AlarmContext = { spontaneous, urineLowFor };
  const items: Record<string, AlarmStatus> = {};
  const started: AlarmStatus[] = [];
  for (const def of ALARMS) {
    const p = prev.items[def.id] as AlarmStatus;
    const present = !def.channel || channels.includes(def.channel);
    const r = present ? def.check(d, a, ctx) : { on: false };
    let pendingSince = p.pendingSince;
    let activeSince = p.activeSince;
    let clearingSince = p.clearingSince;
    if (r.on) {
      clearingSince = null;
      if (pendingSince === null) pendingSince = t;
      if (activeSince === null && t - pendingSince >= a.delayS) {
        activeSince = t;
        started.push({ ...p, activeSince, clearingSince, value: r.value, limit: r.limit });
      }
    } else {
      pendingSince = null;
      // An active alarm clears only after the condition has been gone for the same delay (less chatter).
      if (activeSince !== null) {
        if (clearingSince === null) clearingSince = t;
        if (t - clearingSince >= a.delayS) {
          activeSince = null;
          clearingSince = null;
        }
      }
    }
    items[def.id] = { ...p, pendingSince, activeSince, clearingSince, value: r.value ?? p.value, limit: r.limit ?? p.limit };
  }
  return { state: { items, mutedUntil: prev.mutedUntil, urineLowFor }, started };
}

export function activeAlarms(s: AlarmState): AlarmStatus[] {
  const order: Record<AlarmPriority, number> = { high: 0, medium: 1, low: 2 };
  return Object.values(s.items)
    .filter((x) => x.activeSince !== null)
    .sort((x, y) => order[x.priority] - order[y.priority] || (x.activeSince as number) - (y.activeSince as number));
}

// ---------------------------------------------------------------------------------------------
// Lab and imaging on request (§8.6, §9.1).

export type LabTest = 'abg' | 'vbg' | 'co' | 'echo' | 'cxr' | 'exam' | 'coag' | 'ecg';
export const LAB_TESTS: LabTest[] = ['abg', 'vbg', 'co', 'echo', 'cxr', 'exam', 'coag', 'ecg'];

export interface LabResult {
  id: number;
  test: LabTest;
  sampledAt: number;
  availableAt: number;
  values: Record<string, number>;
  text: string[];
  method?: string;
  /** Physical examination: which part was examined. */
  part?: ExamPart;
  /** Round 3: what the right interpretation is, from the state at sampling (not shown during play). */
  key?: InterpretationKey;
  /** ECG: what the strip shows (drawn by the app with the monitor's waveform generator). */
  ecg?: { rhythm: RhythmKind; hr: number; paced: boolean; pacing: PacingMode; cpr: boolean; ischemia: boolean; pacedAtria: boolean; atrialRate: number; /** Round 6b-A.2 (review B2): DDD above its limits; absent otherwise. */ pacingBlock?: PacingBlock };
  /** Chest X-ray: what the schematic image shows. */
  cxr?: CxrScene;
}

/** Chest X-ray scene: devices and lung findings at the moment of the image. */
export interface CxrScene {
  child: boolean;
  tube: boolean;
  cvc: boolean;
  pac: boolean;
  la: boolean;
  drains: boolean;
  wires: boolean;
  sternotomy: boolean;
  chestOpen: boolean;
  ecmo: boolean;
  iabp: boolean;
  atelectasis: boolean;
  side: 'links' | 'rechts';
  congestion: boolean;
  effusion: boolean;
  widened: boolean;
}

export interface FindingsHints {
  atelectasisSide?: string;
  /** Lines and drains present in this patient (from the scenario: monitored channels, drains). */
  lines?: { cvc?: boolean; pac?: boolean; la?: boolean; drains?: boolean };
}

/** Take a sample now; the result becomes available after the register delay. Fixed number of draws. */
export function sampleLab(test: LabTest, s: Snapshot, patient: PatientState, mp: MonitorParams, rngState: number, id: number, hints: FindingsHints = {}): { result: LabResult; rng: number } {
  const rng = new Rng(rngState);
  // Always ten draws, whatever the test, so that replays stay aligned.
  const [z0, z1, z2, z3, z4, z5, z6, z7] = Array.from({ length: 10 }, () => rng.gauss()) as number[];
  const n = mp.lab.noise;
  const values: Record<string, number> = {};
  let text: string[] = [];
  let method: string | undefined;
  let key: InterpretationKey | undefined;
  let ecg: LabResult['ecg'];
  let cxr: CxrScene | undefined;
  switch (test) {
    case 'abg':
      values.ph = s.ph + n.ph * (z0 as number);
      values.pco2 = s.paco2 + n.pco2 * (z1 as number);
      values.po2 = Math.max(mp.lab.po2ReportMin, s.pao2 + n.po2 * (z2 as number));
      values.hco3 = s.hco3 + n.hco3 * (z3 as number);
      values.be = s.sbe + n.hco3 * (z4 as number);
      values.lactate = Math.max(0, s.lactate + n.lactate * (z5 as number));
      values.hb = s.hb + n.hb * (z6 as number);
      values.sao2 = clamp(s.sao2 * 100 + n.sat * (z7 as number), 0, 100);
      key = abgKey(values, mp);
      break;
    case 'vbg':
      values.svo2 = clamp(s.svo2 * 100 + n.sat * (z0 as number), 0, 100);
      values.pvo2 = Math.max(mp.lab.po2ReportMin, s.pvo2 + n.po2 * mp.lab.noisePvo2Rel * (z1 as number));
      values.lactate = Math.max(0, s.lactate + n.lactate * (z2 as number));
      key = vbgKey(values, mp);
      break;
    case 'co': {
      const f = 1 + n.coRel * (z0 as number);
      values.co = s.co * f;
      values.ci = s.ci * f;
      values.sv = s.sv * f;
      values.svr = (s.map - s.cvp) / values.co;
      if (Number.isFinite(s.pap)) values.pvr = (s.pap - s.lap) / values.co;
      // Indexed vascular resistance: body surface area from CO and CI.
      values.svri = values.svr * WOOD_TO_DYN * (values.co / Math.max(values.ci, Number.MIN_VALUE));
      method = patient.population === 'volwassene' ? 'thermodilutie' : 'schatting';
      key = coKey(values, mp);
      break;
    }
    case 'echo': {
      const e = echoReport(s, patient, mp);
      Object.assign(values, e.values);
      text = e.text;
      key = e.key;
      break;
    }
    case 'cxr': {
      const c = cxrScene(s, patient, mp, hints);
      cxr = c.scene;
      text = ['Voor-achterwaartse opname, liggend.'];
      key = c.key;
      break;
    }
    case 'exam':
      text = findings(s, patient, mp, hints);
      break;
    case 'ecg':
      values.hr = s.hr;
      // Ischaemia shows as ST depression on an organised rhythm.
      ecg = { rhythm: s.rhythm, hr: s.hr, paced: s.paced, pacing: patient.support.pacing.mode, cpr: s.cpr, ischemia: patient.ischemia > patient.p.adv.isch.onset && s.rhythm !== 'vf' && s.rhythm !== 'asystole', pacedAtria: s.pacedAtria, atrialRate: s.atrialRate, ...(s.pacingBlock ? { pacingBlock: s.pacingBlock } : {}) };
      text = [NO_RATE.includes(s.rhythm) ? 'Automatische meting: geen frequentie te bepalen.' : `Automatische meting: frequentie ca. ${Math.round(s.hr)}/min.`];
      key = ecgKey(s.rhythm, s.hr, s.paced, ecg.ischemia, s.cpr, mp, s.pacingBlock, s.atrialRate);
      break;
    case 'coag': {
      const c = patient.coag;
      const f = (z: number) => 1 + mp.lab.coagNoiseRel * z;
      values.fib = Math.max(0, c.fib * f(z0 as number));
      values.plt = Math.max(0, c.plt * f(z1 as number));
      const cl = mp.lab.coag;
      values.inr = (1 + cl.inrPerDeficit * Math.max(0, 1 - c.factor)) * f(z2 as number);
      values.aptt = (cl.apttBase + cl.apttPerHeparin * c.heparin + cl.apttPerDeficit * Math.max(0, 1 - c.factor)) * f(z3 as number);
      values.act = (cl.actBase + cl.actPerHeparin * c.heparin) * f(z4 as number);
      key = coagKey(values, mp);
      break;
    }
  }
  const delay = mp.lab.delay[test];
  const result: LabResult = { id, test, sampledAt: s.t, availableAt: s.t + delay, values, text, method };
  // The key is computed now, from the state at sampling: the debrief judges against this moment, not the moment of reading.
  if (key) result.key = key;
  if (ecg) result.ecg = ecg;
  if (cxr) result.cxr = cxr;
  return { result, rng: rng.state };
}

/**
 * Relative filling (1 = handover state). The ventricles see the pericardial pressure from outside (their size
 * follows the transmural pressure: small in tamponade); the inferior caval vein lies outside the pericardium and
 * follows the venous pressure relative to the thorax (wide in tamponade).
 */
function fills(s: Snapshot, patient: PatientState) {
  const k = patient.k;
  const h = patient.p.hemo;
  const ivc = (s.cvp - s.pit) / Math.max(MIN_PRESSURE_SPAN, h.cvp0 - k.pit0);
  const rv = (s.cvp - s.pit - s.pPeri) / Math.max(MIN_PRESSURE_SPAN, h.cvp0 - k.pit0);
  const lv = Number.isFinite(s.lap) ? (s.lap - s.pit - s.pPeri) / Math.max(MIN_PRESSURE_SPAN, h.lap0 - k.pit0) : rv;
  return { ivc, lv };
}

/**
 * Echo (round 3): measurements and observations, no conclusions. Diameters scale with the relative filling
 * pressure (cube root for the LV, square root for the IVC), EF and TAPSE with contractility. The key reads the same
 * measurements against the references shown with them (echoReferences), so what the learner sees decides.
 */
export function echoReport(s: Snapshot, patient: PatientState, mp: MonitorParams): { values: Record<string, number>; text: string[]; key: InterpretationKey } {
  const i = mp.interp;
  const e = mp.echo;
  const f = fills(s, patient);
  const values: Record<string, number> = {
    lvedd: e.lveddRef * Math.cbrt(clamp(f.lv, e.fillMin, e.fillMax)),
    lvef: 100 * clamp(e.lvefRef * s.contractilityLV, e.efMin, e.efMax),
    tapse: e.tapseRef * clamp(s.contractilityRV, e.contractilityMin, e.contractilityMax),
    vci: e.vciRef * Math.sqrt(clamp(f.ivc, e.fillMin, e.fillMax)),
    vciVar: clamp(e.vciVarRef / Math.max(f.ivc, e.fillMin), e.vciVarMin, e.vciVarMax),
    effusion: clamp((e.effusionMmPerMlKg * s.vPeri) / patient.weightKg, 0, e.effusionMaxMm),
  };
  const obs = {
    arrest: s.arrest,
    septumFlat: Number.isFinite(s.pap) && s.pap / Math.max(1, patient.p.hemo.mpap0) > i.papHighRel,
    rightCollapse: s.vPeri > i.periFluidMlKg * patient.weightKg && s.pPeri > i.tamponadePPeri,
  };
  // Only what is seen and not in the measurements; the size of the effusion is a measurement.
  const text: string[] = [];
  if (obs.arrest) text.push('Geen gecoördineerde contracties zichtbaar.');
  if (obs.septumFlat) text.push('Septum afgeplat; rechter ventrikel groter dan de linker.');
  if (obs.rightCollapse) text.push('Collaps van het rechter atrium en de vrije wand van de rechter ventrikel in diastole.');
  text.push('Kleppen en regionale wandbeweging worden in deze versie niet gemodelleerd.');
  return { values, text, key: echoKey(values, obs, mp) };
}

/** Chest X-ray scene (round 3): what is in the image, for the schematic drawing and the key. */
export function cxrScene(s: Snapshot, patient: PatientState, mp: MonitorParams, hints: FindingsHints): { scene: CxrScene; key: InterpretationKey } {
  const i = mp.interp;
  const sp = patient.support;
  const atelectasis = s.shunt > 0 && patient.pert.shunt_atel.to > i.atelShunt;
  const congestion = Number.isFinite(s.lap) && s.lap > i.congLap;
  const widened = s.vPeri > i.periFluidMlKg * patient.weightKg;
  const side = /rechts/i.test(hints.atelectasisSide ?? '') ? 'rechts' : 'links';
  const scene: CxrScene = {
    child: patient.population !== 'volwassene' && patient.population !== 'adolescent',
    tube: s.vent.mode === 'mechanical', cvc: !!hints.lines?.cvc, pac: !!hints.lines?.pac, la: !!hints.lines?.la, drains: !!hints.lines?.drains,
    wires: sp.wires, sternotomy: sp.sternotomy, chestOpen: sp.chestOpen, ecmo: sp.ecmoFlow > 0, iabp: sp.iabp,
    atelectasis, side, congestion, effusion: atelectasis, widened,
  };
  const truth: string[] = [];
  if (scene.tube) truth.push('tube_in_situ');
  if (atelectasis) truth.push('atelectase');
  if (congestion) truth.push('longstuwing');
  if (widened) truth.push('verbreed_mediastinum');
  if (!atelectasis && !congestion && !widened) truth.push('geen_afwijkingen');
  const seen = [
    scene.tube ? 'tube met de tip boven de carina' : 'geen tube',
    atelectasis ? `verdichting ${side} basaal met een kleine hoeveelheid pleuravocht` : '',
    congestion ? 'wazige, gestuwde vaattekening beiderzijds' : '',
    widened ? 'verbrede hartschaduw en mediastinum' : '',
    'geen pneumothorax',
  ].filter(Boolean).join('; ');
  return { scene, key: { truth, either: [], neutral: atelectasis ? ['pleuravocht'] : [], basis: `Op de foto: ${seen}.` } };
}

/** Physical examination as one text (the old single-button examination; scenarios use the parts of round 2). */
export function findings(s: Snapshot, patient: PatientState, mp: MonitorParams, hints: FindingsHints): string[] {
  const i = mp.interp;
  const k = patient.k;
  const atel = s.shunt > 0 && patient.pert.shunt_atel.to > i.atelShunt;
  const congestion = Number.isFinite(s.lap) && s.lap > i.congLap;
  const out: string[] = [];
    const svrRel = s.svr / k.svr0Obs;
    if (svrRel < i.svrLowRel) out.push('Warme, goed doorbloede extremiteiten; capillaire refill snel.');
    else if (s.perfusionIndex < i.perfusionLow) out.push('Koude, gemarmerde extremiteiten; capillaire refill vertraagd.');
    else out.push('Extremiteiten normaal warm; capillaire refill normaal.');
    if (atel) out.push(`Auscultatie: verminderd ademgeruis ${hints.atelectasisSide ?? 'basaal'}.`);
    else if (congestion) out.push('Auscultatie: crepitaties beiderzijds basaal.');
    else out.push('Auscultatie: vesiculair ademgeruis beiderzijds.');
    const clotted = patient.pert.drain_patency.to < i.drainClottedPatency && patient.support.drainBoost < i.drainStripVisible;
    out.push(`Drains: ${Math.round(s.drainRate)} mL/u, ${clotted ? 'stolsels zichtbaar in de drainslangen, drains lijken verstopt' : 'geen stolsels'}; wondgebied ${s.bleedRate > i.woundBleedingMlH ? 'bloederig' : 'rustig'}.`);
    if (!s.pulse) out.push('Geen palpabele pulsaties; patiënt niet aanspreekbaar.');
    if (s.vent.mode === 'spontaneous') out.push(`Ademhaling: frequentie ${Math.round(s.rr)}/min${s.rr > mp.alarm.rrHigh ? ', gebruik van hulpademhalingsspieren' : ''}.`);
  return out;
}
