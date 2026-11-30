import type { Population } from '@dsim/parameters';
import type { BolusDrugId, DrugId, InfusionDrugId } from './drugs';
import type { ModelParams } from './params';

/** Model ladder (§8.2). L0 is a pure function (staticRelations); L1–L3 are dynamic. */
export type Layer = 'L0' | 'L1' | 'L2' | 'L3' | 'L4' | 'L5';
export const LAYERS: Layer[] = ['L0', 'L1', 'L2', 'L3', 'L4', 'L5'];
export const layerAtLeast = (l: Layer, min: Layer) => LAYERS.indexOf(l) >= LAYERS.indexOf(min);

export type FluidId = 'kristalloid' | 'colloid' | 'ery' | 'ffp' | 'plt';
export const FLUID_IDS: FluidId[] = ['kristalloid', 'colloid', 'ery', 'ffp', 'plt'];

/** Heart rhythm (L5). Pulseless: vf, asystole, pea, and vt when `pulseless`. */
export type RhythmKind = 'sinus' | 'af' | 'jet' | 'avb3' | 'vt' | 'vf' | 'asystole' | 'pea';
export const RHYTHM_KINDS: RhythmKind[] = ['sinus', 'af', 'jet', 'avb3', 'vt', 'vf', 'asystole', 'pea'];
export type PacingMode = 'uit' | 'AAI' | 'VVI' | 'DDD';

export interface RhythmState {
  kind: RhythmKind;
  /** Ventricular rate for AF/JET/VT (scripted, /min). */
  rate: number;
  pulseless: boolean;
  since: number;
  /** Chronotropic drug effect when the rhythm started: the scripted rate holds at that drug level. */
  drugRef?: number;
  /** Temperature when the rhythm started (°C): JET slows with cooling below it. */
  tempRef?: number;
}

export interface ArrestState {
  active: boolean;
  since: number;
  cause: string;
  cpr: boolean;
  shocks: number;
  noFlowS: number;
  lastCheck: number;
  /** Post-ROSC myocardial stunning 0–1, decays. */
  stun: number;
  dead: boolean;
  deathReason: string;
}

export interface CoagState {
  /** Residual heparin effect 0–1. */
  heparin: number;
  /** Fibrinogen g/L. */
  fib: number;
  /** Platelets ×10⁹/L. */
  plt: number;
  /** Coagulation factor activity relative to normal (1 = normal). */
  factor: number;
  /** Tranexamic acid effect 0–1 (relative reduction of medical bleeding, up to the register maximum). */
  txa: number;
}

export interface SupportState {
  wires: boolean;
  sternotomy: boolean;
  pacing: { mode: PacingMode; rate: number; maxOutput: boolean };
  ecmoTarget: number;
  ecmoAt: number | null;
  ecmoFlow: number;
  iabp: boolean;
  chestOpen: boolean;
  resternotomyAt: number | null;
  controlAt: number | null;
  /** Re-exploration in the OR: time at which the chest is open and the pericardium decompressed. */
  openAt: number | null;
  /** The chest was opened for a re-exploration (closed again once the bleeding is controlled). */
  orOpen: boolean;
  drainBoost: number;
}

export interface EngineEvent {
  t: number;
  code: string;
  message: string;
}
export type O2Device = 'geen' | 'neusbril' | 'masker' | 'highflow' | 'cpap';

export interface MechanicalVent {
  mode: 'mechanical';
  fio2: number;
  peep: number;
  rr: number;
  vtMl: number;
}
export interface SpontaneousVent {
  mode: 'spontaneous';
  device: O2Device;
  /** O2 flow for neusbril (L/min). */
  flowLpm: number;
  /** FiO2 set on high-flow / CPAP. */
  fio2: number;
  /** CPAP/NIV pressure (cmH2O). */
  peep: number;
}
export type VentSettings = MechanicalVent | SpontaneousVent;

/** Scenario-controllable parameters (§7: scenarios steer the engine via parameter changes). */
export type PerturbTarget =
  | 'svr_mult'
  | 'pvr_mult'
  | 'contractility_mult'
  | 'contractility_rv_mult'
  | 'contractility_lv_mult'
  | 'hr_mult'
  | 'vu_shift_ml'
  | 'volume_loss_ml_min'
  | 'shunt_atel'
  | 'vo2_mult'
  | 'vasopressor_sensitivity'
  | 'temperature'
  | 'drain_ml_h'
  | 'hb_mult'
  | 'bleed_ml_h'
  | 'drain_patency';
export const PERTURB_TARGETS: PerturbTarget[] = [
  'svr_mult', 'pvr_mult', 'contractility_mult', 'contractility_rv_mult', 'contractility_lv_mult', 'hr_mult',
  'vu_shift_ml', 'volume_loss_ml_min', 'shunt_atel', 'vo2_mult', 'vasopressor_sensitivity', 'temperature', 'drain_ml_h', 'hb_mult',
  'bleed_ml_h', 'drain_patency',
];

/** Physiological actions the engine understands. Requests, calls and decisions live in the runner. */
export type EngineAction =
  | { type: 'fluid_bolus'; fluid: FluidId; volumeMl: number; durationS: number }
  | { type: 'infusion_set'; drug: InfusionDrugId; dose: number }
  | { type: 'drug_bolus'; drug: BolusDrugId; dose: number }
  | { type: 'vent_set'; fio2?: number; peep?: number; rr?: number; vtMl?: number }
  | { type: 'o2_device'; device: O2Device; flowLpm?: number; fio2?: number; peep?: number }
  | { type: 'intubate'; fio2: number; peep: number; rr: number; vtMl: number }
  | { type: 'suction' }
  | { type: 'physio' }
  | { type: 'stress'; level: number }
  | { type: 'perturb'; target: PerturbTarget; value: number; rampS?: number }
  | { type: 'set_reflex'; enabled: boolean }
  // L4/L5 (run 2): rhythm, resuscitation, bleeding, devices.
  | { type: 'rhythm'; kind: RhythmKind; rate?: number; pulseless?: boolean }
  | { type: 'coag_set'; heparin?: number; fib?: number; plt?: number; factor?: number }
  | { type: 'defibrillate'; joules: number; sync: boolean }
  | { type: 'cpr'; on: boolean }
  | { type: 'rhythm_check' }
  | { type: 'stop_resus' }
  | { type: 'pacing_set'; mode: PacingMode; rate: number; maxOutput?: boolean }
  | { type: 'resternotomy' }
  | { type: 'reexploration' }
  | { type: 'drain_strip' }
  | { type: 'ecmo'; flowLpm: number }
  | { type: 'iabp'; on: boolean }
  | { type: 'cooling'; targetC: number };

export interface Ramp {
  from: number;
  to: number;
  t0: number;
  t1: number;
}

export interface DrugState {
  rate: number;
  cp: number;
  ce: number;
}

export interface ActiveFluid {
  fluid: FluidId;
  rateMlS: number;
  remainingMl: number;
}

export interface Warning {
  t: number;
  code: string;
  message: string;
}

export interface InitialConditions {
  infusions?: Partial<Record<InfusionDrugId, number>>;
  ventilation?: VentSettings;
  lactate?: number;
  sbe?: number;
  temperature?: number;
  drainMlH?: number;
  maintenanceMlH?: number;
  stress?: number;
  /** Initial urine output; default is the model's steady state for the start MAP. */
  urineMlKgH?: number;
  /** L4/L5: epicardial pacing wires and a recent sternotomy (resternotomy possible). */
  pacingWires?: boolean;
  sternotomy?: boolean;
  /** Blood already collected in the pericardium at the start (mL). */
  pericardialMl?: number;
  rhythm?: { kind: RhythmKind; rate?: number };
  /** Round 6b-A.2: the patient rewarms passively towards this temperature (°C), at the register rate. */
  passiveRewarmToC?: number;
  coag?: Partial<Pick<CoagState, 'heparin' | 'fib' | 'plt' | 'factor'>>;
}

export interface PatientConfig {
  layer: Exclude<Layer, 'L0'>;
  population: Population;
  ageYears: number;
  weightKg: number;
  heightCm: number;
  /** Resolved register values (after scenario overrides and seeded sampling). */
  values: Record<string, number>;
  seed: number;
  reflex?: boolean;
  initial?: InitialConditions;
}

/** Derived model constants from the baseline calibration (§8.3 clinical values → model). */
export interface Calibration {
  bsa: number;
  co0: number;
  sv0: number;
  hr0Intr: number;
  mapSet: number;
  svr0Obs: number;
  svr0Intr: number;
  pvr0Obs: number;
  pvr0Intr: number;
  bv0: number;
  vsSys0: number;
  vuSys0Intr: number;
  vPulTotal0: number;
  vPulU: number;
  vsPul0: number;
  cSys: number;
  rvrSys: number;
  cPul: number;
  rvrPul: number;
  svmaxRV: number;
  svmaxLV: number;
  mapRef: number;
  papRef: number;
  rr0Interval: number;
  pit0: number;
  cArt: number;
  cPa: number;
  vo2Intr: number;
  vt0: number;
  crs: number;
  ve0: number;
  spontRr0: number;
  sed0: number;
  paco2Ref: number;
  pao2AlvRef: number;
  phRef: number;
  peepRef: number;
  lactateInit: number;
  sbeInit: number;
  tempInit: number;
  /** Coronary perfusion pressure at baseline (diastolic − CVP), mmHg. */
  cpp0: number;
}

/** Round 6b-A.2: how DDD follows a sinus rate above its upper tracking rate. */
export type PacingBlock = 'wenckebach' | '2:1';

export interface Outputs {
  hr: number;
  sv: number;
  co: number;
  ci: number;
  map: number;
  sbp: number;
  dbp: number;
  cvp: number;
  lap: number;
  pap: number;
  spap: number;
  dpap: number;
  svr: number;
  pvr: number;
  msfp: number;
  vs: number;
  vu: number;
  vpul: number;
  contractility: number;
  contractilityRV: number;
  contractilityLV: number;
  fill: number;
  ppv: number;
  preloadIndex: number;
  perfusionIndex: number;
  // L3
  fio2: number;
  peep: number;
  pit: number;
  pao2Alv: number;
  pao2: number;
  sao2: number;
  cao2: number;
  cvo2: number;
  svo2: number;
  pvo2: number;
  do2: number;
  vo2: number;
  vo2Demand: number;
  o2er: number;
  shunt: number;
  paco2: number;
  etco2: number;
  va: number;
  ve: number;
  rr: number;
  vt: number;
  ph: number;
  hco3: number;
  sbe: number;
  lactate: number;
  hb: number;
  p50: number;
  ppeak: number;
  pplat: number;
  // other
  urine: number;
  temp: number;
  sedation: number;
  stressEff: number;
  newtonIterations: number;
  // L4/L5
  rhythm: RhythmKind;
  paced: boolean;
  /** The pacemaker paces the atria (AAI or DDD below the set rate); in DDD above it the atria are sensed and followed. */
  pacedAtria: boolean;
  /** Rate of the sinus node (/min): the atrial rate in complete AV block, also when it is dissociated. */
  atrialRate: number;
  pulse: boolean;
  arrest: boolean;
  cpr: boolean;
  ischemia: number;
  pPeri: number;
  vPeri: number;
  bleedRate: number;
  drainRate: number;
  ecmoFlow: number;
  cpp: number;
  /** Round 6b-A.2: DDD above its upper rate (pacemaker Wenckebach) or from its 2:1 point; absent otherwise. */
  pacingBlock?: PacingBlock;
}

export interface PatientState {
  engineVersion: string;
  layer: Exclude<Layer, 'L0'>;
  population: Population;
  ageYears: number;
  weightKg: number;
  heightCm: number;
  seed: number;
  reflex: boolean;
  p: ModelParams;
  k: Calibration;
  t: number;
  step: number;
  vTotal: number;
  vTransient: Record<FluidId, number>;
  fluids: ActiveFluid[];
  maintenanceMlH: number;
  hb: number;
  cum: { fluidIn: number; urine: number; drain: number; scriptedLoss: number; redistributed: number; extraUrine: number; maintenance: number; byFluid: Record<FluidId, number> };
  rHR: number;
  rSVR: number;
  rV: number;
  drugs: Record<DrugId, DrugState>;
  inoAdapt: number;
  bicarb: { pending: number; applied: number };
  pert: Record<PerturbTarget, Ramp>;
  stress: number;
  vent: VentSettings;
  recruit: number;
  physio: Ramp;
  paco2: number;
  lactate: number;
  urineRate: number;
  /** Urine rate without diuretic effect (for the pre-L4 volume bookkeeping). */
  urineBaseRate: number;
  out: Outputs;
  warnings: Warning[];
  activeClamps: string[];
  // L4/L5 (run 2)
  rng: number;
  rhythm: RhythmState;
  arrest: ArrestState;
  coag: CoagState;
  support: SupportState;
  ischemia: number;
  ischHighFor: number;
  vPeri: number;
  events: EngineEvent[];
}

export type Snapshot = Outputs & {
  t: number;
  step: number;
  layer: Layer;
  vTotal: number;
  fluidInCum: number;
  urineCum: number;
  drainCum: number;
  drainRate: number;
  fluidBalance: number;
  infusions: Partial<Record<DrugId, number>>;
  vent: VentSettings;
  warnings: number;
  coag: CoagState;
  support: SupportState;
  arrestInfo: ArrestState;
  rhythmInfo: RhythmState;
};
