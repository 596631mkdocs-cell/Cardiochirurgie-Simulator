import { DRUG_IDS, DRUGS, type DrugId } from './drugs';
import { acidBase, alveolarPo2, hpvFactor, oxygen, p50Effective, phPvrFactor, recruitment } from './gas';
import { afterload, fillFactor, solveL1, solveL2, type HemoInput } from './hemodynamics';
import { clamp, logistic, relax } from './math';
import { CMH2O_TO_MMHG, EPS, MOSTELLER_DIVISOR, MS_PER_MIN, ROOM_AIR_FIO2, SECONDS_PER_HOUR } from './numerics';
import { readModelParams, type ModelParams } from './params';
import { advanceDrugs, drugEffects } from './pharmacology';
import { deriveSeed, nextUniform } from './rng';
import { ENGINE_VERSION } from './version';
import {
  FLUID_IDS,
  layerAtLeast,
  PERTURB_TARGETS,
  type Calibration,
  type DrugState,
  type EngineAction,
  type FluidId,
  type Outputs,
  type PacingBlock,
  type PatientConfig,
  type PatientState,
  type PerturbTarget,
  type Ramp,
  type RhythmKind,
  type Snapshot,
  type VentSettings,
} from './types';

const FLUIDS: FluidId[] = FLUID_IDS;
/** Structural: the mean of a linear rise from PEEP to the plateau (area of a triangle). */
const TRIANGLE_MEAN = 0.5;
/** Numerical: start of the alveolar PO2 search, half of the reference (the root does not depend on it). */
const PAO2_GUESS_FRACTION = 0.5;

const PULSELESS: RhythmKind[] = ['vf', 'asystole', 'pea'];

/** Body surface area (Mosteller). */
export function bodySurfaceArea(heightCm: number, weightKg: number): number {
  return Math.sqrt((heightCm * weightKg) / MOSTELLER_DIVISOR);
}

export function rampValue(r: Ramp, t: number): number {
  if (t >= r.t1) return r.to;
  if (t <= r.t0) return r.from;
  return r.from + ((r.to - r.from) * (t - r.t0)) / (r.t1 - r.t0);
}

const constRamp = (v: number): Ramp => ({ from: v, to: v, t0: 0, t1: 0 });

/** Peak inspiratory flow (L/min) for a minute ventilation in L/min. */
function peakInspFlow(veLpm: number, p: ModelParams): number {
  return Math.max(p.o2dev.pifMinLpm, p.o2dev.pifPerVe * veLpm);
}

/**
 * FiO2 the alveoli receive. With high flow, room air is entrained when the set flow is below the patient's peak
 * inspiratory flow (veLpm = current minute ventilation; without it the set FiO2 is used).
 */
export function effectiveFio2(v: VentSettings, p: ModelParams, veLpm?: number): number {
  if (v.mode === 'mechanical') return v.fio2;
  if (v.device === 'highflow' && veLpm !== undefined && Number.isFinite(veLpm)) {
    const pif = peakInspFlow(veLpm, p);
    const delivered = Math.min(v.flowLpm, pif);
    return (delivered * v.fio2 + (pif - delivered) * ROOM_AIR_FIO2) / pif;
  }
  switch (v.device) {
    case 'geen':
      return ROOM_AIR_FIO2;
    case 'neusbril':
      return Math.min(p.o2dev.nasalMaxFio2, ROOM_AIR_FIO2 + p.o2dev.nasalFio2PerLpm * v.flowLpm);
    case 'masker':
      return p.o2dev.maskFio2;
    case 'highflow':
    case 'cpap':
      return v.fio2;
  }
}

export function effectivePeep(v: VentSettings, p: ModelParams): number {
  if (v.mode === 'mechanical') return v.peep;
  if (v.device === 'cpap') return v.peep;
  // High flow: airway pressure rises roughly linearly with the flow (Parke et al., Respir Care 2011).
  if (v.device === 'highflow') return p.o2dev.hfncPeepPerLpm * v.flowLpm;
  return 0;
}

/** Mean intrathoracic pressure (mmHg) transmitted from the mean airway pressure. */
export function intrathoracicPressure(v: VentSettings, p: ModelParams, crs: number): number {
  if (v.mode === 'mechanical') {
    const mpaw = v.peep + p.vent.tiFraction * TRIANGLE_MEAN * (v.vtMl / crs);
    return p.hemo.pitTransmission * mpaw * CMH2O_TO_MMHG;
  }
  return p.hemo.pitSpont + p.hemo.pitTransmission * effectivePeep(v, p) * CMH2O_TO_MMHG;
}

function emptyOutputs(): Outputs {
  const n = Number.NaN;
  return {
    hr: n, sv: n, co: n, ci: n, map: n, sbp: n, dbp: n, cvp: n, lap: n, pap: n, spap: n, dpap: n, svr: n, pvr: n,
    msfp: n, vs: n, vu: n, vpul: n, contractility: n, contractilityRV: n, contractilityLV: n, fill: n, ppv: n, preloadIndex: n, perfusionIndex: n,
    fio2: n, peep: n, pit: n, pao2Alv: n, pao2: n, sao2: n, cao2: n, cvo2: n, svo2: n, pvo2: n, do2: n, vo2: n,
    vo2Demand: n, o2er: n, shunt: n, paco2: n, etco2: n, va: n, ve: n, rr: n, vt: n, ph: n, hco3: n, sbe: n,
    lactate: n, hb: n, p50: n, ppeak: n, pplat: n, urine: n, temp: n, sedation: n, stressEff: n, newtonIterations: 0,
    rhythm: 'sinus', paced: false, pacedAtria: false, atrialRate: 0, pulse: true, arrest: false, cpr: false, ischemia: 0, pPeri: 0, vPeri: 0, bleedRate: 0, drainRate: 0,
    ecmoFlow: 0, cpp: n,
  };
}

function requirePositive(name: string, v: number) {
  if (!(v > 0) || !Number.isFinite(v)) throw new Error(`Kalibratie mislukt: ${name} = ${v} (controleer de uitgangswaarden)`);
}

/**
 * Create a virtual patient (§6 `createPatient(profile, params)`). The register describes the patient
 * as observed at t = 0 (including initial drugs, sedation and ventilation); model constants are
 * derived so that this observed state is an exact steady state of the model.
 */
export function createPatient(cfg: PatientConfig): PatientState {
  const p = readModelParams(cfg.values);
  const W = cfg.weightKg;
  const init = cfg.initial ?? {};
  const vent: VentSettings = init.ventilation
    ? { ...init.ventilation }
    : { mode: 'mechanical', fio2: p.vent.fio20, peep: p.vent.peep0, rr: p.vent.rr0, vtMl: p.vent.vtPerKg * W };

  const drugs = {} as Record<DrugId, DrugState>;
  for (const id of DRUG_IDS) {
    const rate = DRUGS[id].mode === 'bolus' ? 0 : Math.max(0, init.infusions?.[id as keyof typeof init.infusions] ?? 0);
    drugs[id] = { rate, cp: rate, ce: rate };
  }
  const fx0 = drugEffects(drugs, p, 1);
  const stress0 = Math.max(0, init.stress ?? 0);
  const S0 = fx0.sedation;
  const stressEff0 = stress0 * (1 - p.sed.stressBlock * S0);

  const bsa = bodySurfaceArea(cfg.heightCm, W);
  const h = p.hemo;
  const co0 = h.ci0 * bsa;
  const sv0 = (co0 * 1000) / h.hr0;
  const svr0Obs = (h.map0 - h.cvp0) / co0;
  const pvr0Obs = (h.mpap0 - h.lap0) / co0;
  requirePositive('SVR (MAP > CVD)', svr0Obs);
  requirePositive('PVR (mPAP > LAP)', pvr0Obs);
  const bv0 = h.bvPerKg * W;
  const vsSys0 = h.stressedFraction * bv0;
  const cSys = vsSys0 / h.msfp0;
  const rvrSys = (h.msfp0 - h.cvp0) / co0;
  requirePositive('Rvr (MSFP > CVD)', rvrSys);
  const vPulTotal0 = p.pulm.bloodFraction * bv0;
  const vsPul0 = p.pulm.cPul * (h.lap0 + co0 * p.pulm.rvrPul);
  const vPulU = vPulTotal0 - vsPul0;
  requirePositive('unstressed pulmonaal volume', vPulU);
  const vuSys0 = bv0 - vsSys0 - vPulTotal0;
  requirePositive('unstressed systemisch volume', vuSys0);
  const crs = p.vent.compliancePerKg * W;
  const pit0 = intrathoracicPressure(vent, p, crs);
  requirePositive('transmurale CVD (CVD > intrathoracale druk)', h.cvp0 - pit0);
  requirePositive('transmurale LAP (LAP > intrathoracale druk)', h.lap0 - pit0);
  const svmaxRV = sv0 / (1 - Math.exp(-(h.cvp0 - pit0) / h.kRv)) / fx0.contractility;
  const svmaxLV = sv0 / (1 - Math.exp(-(h.lap0 - pit0) / h.kLv)) / fx0.contractility;
  const pp0 = (h.sbp0 - h.map0) / (1 - h.mapFormFactor);
  const ppPa0 = (h.spap0 - h.mpap0) / (1 - h.mapFormFactor);
  requirePositive('polsdruk (SBP > MAP)', pp0);
  requirePositive('pulmonale polsdruk (sPAP > mPAP)', ppPa0);

  // Ventilation and CO2 at baseline.
  const vo2Obs = p.o2.vo2PerKg * W;
  const vco2 = p.o2.rq * vo2Obs;
  const vdAnat = p.co2.vdAnatPerKg * W;
  let paco2: number;
  let ve0 = Number.NaN;
  let vt0: number;
  const spontRr0 = p.spont.rr0;
  if (vent.mode === 'mechanical') {
    vt0 = vent.vtMl;
    const va = (vent.rr * (vent.vtMl - vdAnat - vent.vtMl * p.co2.vdAlvBase)) / 1000;
    requirePositive('alveolaire ventilatie', va);
    paco2 = (p.co2.k * vco2) / va;
  } else {
    paco2 = p.co2.paco20;
    const va = (p.co2.k * vco2) / paco2;
    vt0 = ((va * 1000) / spontRr0 + vdAnat) / (1 - p.co2.vdAlvBase);
    ve0 = spontRr0 * vt0;
  }
  const sbeInit = init.sbe ?? p.ab.sbe0;
  const lactateInit = init.lactate ?? p.lac.l0;
  const ab0 = acidBase(sbeInit, paco2, p);
  const fio20 = effectiveFio2(vent, p);
  const tempInit = init.temperature ?? p.temp0;

  const k: Calibration = {
    bsa, co0, sv0,
    hr0Intr: h.hr0 / (fx0.hr * fx0.sinus * (1 + p.stress.hrGain * stressEff0)),
    mapSet: h.map0,
    svr0Obs,
    svr0Intr: svr0Obs / (fx0.svr * (1 + p.stress.svrGain * stressEff0)),
    pvr0Obs,
    pvr0Intr: pvr0Obs / (fx0.pvr * (1 + p.pvr.stressGain * stressEff0)),
    bv0, vsSys0,
    vuSys0Intr: vuSys0 / fx0.vu,
    vPulTotal0, vPulU, vsPul0, cSys, rvrSys, cPul: p.pulm.cPul, rvrPul: p.pulm.rvrPul,
    svmaxRV, svmaxLV, mapRef: h.map0, papRef: h.mpap0,
    rr0Interval: 60 / h.hr0, pit0,
    cArt: sv0 / pp0, cPa: sv0 / ppPa0,
    vo2Intr: vo2Obs / (fx0.vo2 * (1 - p.sed.vo2Reduction * S0) * (1 + p.stress.vo2Gain * stressEff0)),
    vt0, crs, ve0, spontRr0, sed0: S0,
    paco2Ref: paco2,
    pao2AlvRef: alveolarPo2(fio20, paco2, p),
    phRef: ab0.ph,
    peepRef: effectivePeep(vent, p),
    lactateInit, sbeInit, tempInit,
    // LV coronary perfusion pressure: aortic diastolic pressure minus the LV filling pressure
    // (LAP as LVEDP surrogate) or the right atrial pressure, whichever is higher.
    cpp0: h.map0 - h.mapFormFactor * pp0 - Math.max(h.cvp0, h.lap0),
  };

  const pert = {} as Record<PerturbTarget, Ramp>;
  for (const t of PERTURB_TARGETS) pert[t] = constRamp(1);
  pert.vu_shift_ml = constRamp(0);
  pert.volume_loss_ml_min = constRamp(0);
  pert.shunt_atel = constRamp(0);
  pert.temperature = constRamp(tempInit);
  // Round 6b-A.2: passive rewarming towards the case's target at the register rate (°C per hour). An active cooling or
  // warming action sets its own ramp and so takes over.
  const rewarmTo = init.passiveRewarmToC;
  if (rewarmTo !== undefined && rewarmTo > tempInit) {
    pert.temperature = { from: tempInit, to: rewarmTo, t0: 0, t1: ((rewarmTo - tempInit) / p.adv.temp.passiveRewarmCPerH) * SECONDS_PER_HOUR };
  }
  pert.drain_ml_h = constRamp(Math.max(0, init.drainMlH ?? 0));
  pert.bleed_ml_h = constRamp(0);
  pert.drain_patency = constRamp(1);

  const uTarget0 = p.renal.uMax * logistic((h.map0 - p.renal.map50) / p.renal.width);
  const out = emptyOutputs();
  out.map = h.map0;
  out.cvp = h.cvp0;
  out.lap = h.lap0;
  out.pao2Alv = k.pao2AlvRef;
  out.ph = ab0.ph;
  out.pao2 = k.pao2AlvRef * PAO2_GUESS_FRACTION;
  out.vo2 = vo2Obs;

  const s: PatientState = {
    engineVersion: ENGINE_VERSION,
    layer: cfg.layer,
    population: cfg.population,
    ageYears: cfg.ageYears,
    weightKg: W,
    heightCm: cfg.heightCm,
    seed: cfg.seed,
    reflex: cfg.reflex ?? true,
    p, k,
    t: 0,
    step: 0,
    vTotal: bv0,
    vTransient: { kristalloid: 0, colloid: 0, ery: 0, ffp: 0, plt: 0 },
    fluids: [],
    maintenanceMlH: Math.max(0, init.maintenanceMlH ?? 0),
    hb: p.o2.hb0,
    cum: { fluidIn: 0, urine: 0, drain: 0, scriptedLoss: 0, redistributed: 0, extraUrine: 0, maintenance: 0, byFluid: { kristalloid: 0, colloid: 0, ery: 0, ffp: 0, plt: 0 } },
    rHR: 0, rSVR: 0, rV: 0,
    drugs,
    inoAdapt: fx0.inoEffect,
    bicarb: { pending: 0, applied: 0 },
    pert,
    stress: stress0,
    vent,
    recruit: recruitment(k.peepRef, p),
    physio: constRamp(1),
    paco2,
    lactate: lactateInit,
    urineRate: init.urineMlKgH ?? uTarget0,
    urineBaseRate: init.urineMlKgH ?? uTarget0,
    out,
    warnings: [],
    activeClamps: [],
    rng: deriveSeed(cfg.seed, 'events'),
    rhythm: { kind: 'sinus', rate: 0, pulseless: false, since: 0 },
    arrest: { active: false, since: 0, cause: '', cpr: false, shocks: 0, noFlowS: 0, lastCheck: 0, stun: 0, dead: false, deathReason: '' },
    coag: {
      heparin: init.coag?.heparin ?? 0, fib: init.coag?.fib ?? p.adv.coag.fibStart, plt: init.coag?.plt ?? p.adv.coag.pltStart,
      factor: init.coag?.factor ?? 1, txa: 0,
    },
    support: {
      wires: !!init.pacingWires, sternotomy: !!init.sternotomy, pacing: { mode: 'uit', rate: 0, maxOutput: false },
      ecmoTarget: 0, ecmoAt: null, ecmoFlow: 0, iabp: false, chestOpen: false, resternotomyAt: null, controlAt: null, openAt: null, orOpen: false, drainBoost: 0,
    },
    ischemia: 0,
    ischHighFor: 0,
    vPeri: Math.max(0, init.pericardialMl ?? 0),
    events: [],
  };
  if (init.rhythm) s.rhythm = { kind: init.rhythm.kind, rate: init.rhythm.rate ?? 0, pulseless: false, since: 0 };
  // Only for a spontaneous start: a ventilated patient never reaches the spontaneous branch (no extubation action).
  const shift = hypoxicShiftLimits(p, W);
  if (vent.mode === 'spontaneous' && !shift.active) {
    warn(s, 'geldigheid:hypoxisch-patroon', `Model buiten geldigheid: bij deze combinatie van waarden ligt de ondergrens van het teugvolume bij hypoxemie (${shift.floorMl.toPrecision(3)} mL) te dicht bij het teugvolume van spontane ademhaling in rust (${shift.restMl.toPrecision(3)} mL) of erboven. De verschuiving naar snel en oppervlakkig ademen weegt dan niet op tegen de grotere ademprikkel: het teugvolume wordt bij hypoxemie niet kleiner.`);
  }
  evaluate(s, 0);
  return s;
}

/**
 * Review R6b-A.3 B3 (and counter-reading T1): when the shift to rapid and shallow breathing below the hypoxic
 * threshold makes the tidal volume smaller. Two conditions: the tidal-volume floor lies below the resting tidal volume
 * of spontaneous breathing (from spont.rr0, the dead space and the PaCO2 at rest), and at the onset of hypoxemia the
 * shift (relative distance to the floor per mmHg, 1/scale) outweighs the growth of the tidal volume by the drive
 * ((1 - rr exponent) x hypoxic gain per mmHg). Both are necessary; together they were sufficient in every test (corners
 * of the ranges and random values, atelectasis 0,2-0,5), but they are not a proof. Not supported: the start is marked.
 */
export function hypoxicShiftLimits(p: ModelParams, weightKg: number): { floorMl: number; restMl: number; active: boolean } {
  const vdAnat = p.co2.vdAnatPerKg * weightKg;
  const va = (p.co2.k * p.o2.rq * p.o2.vo2PerKg * weightKg) / p.co2.paco20;
  const restMl = ((va * 1000) / p.spont.rr0 + vdAnat) / (1 - p.co2.vdAlvBase);
  const floorMl = p.spont.hypoxicVtFloor * vdAnat;
  const shiftPerMmHg = (1 - floorMl / restMl) / p.spont.hypoxicPatternScale;
  const growthPerMmHg = (1 - p.spont.rrExponent) * p.spont.hypoxicGain;
  return { floorMl, restMl, active: floorMl < restMl && shiftPerMmHg > growthPerMmHg };
}

/**
 * Deficit of one coagulation component: 0 at or above the adequate level, 1 at the critical level, capped. Only defined
 * for critical < adequate; with critical >= adequate the denominator is EPS and the deficit jumps from 0 to the cap
 * (review R6b-A.4 B2: the sensitivity analysis rejects such combinations).
 */
export function coagDeficit(level: number, adequate: number, critical: number, cap: number): number {
  return clamp((adequate - level) / Math.max(EPS, adequate - critical), 0, cap);
}

function cloneState(s: PatientState): PatientState {
  const drugs = {} as Record<DrugId, DrugState>;
  for (const id of DRUG_IDS) drugs[id] = { ...s.drugs[id] };
  const pert = {} as Record<PerturbTarget, Ramp>;
  for (const t of PERTURB_TARGETS) pert[t] = { ...s.pert[t] };
  return {
    ...s,
    vTransient: { ...s.vTransient },
    fluids: s.fluids.map((f) => ({ ...f })),
    cum: { ...s.cum, byFluid: { ...s.cum.byFluid } },
    drugs,
    bicarb: { ...s.bicarb },
    pert,
    vent: { ...s.vent },
    physio: { ...s.physio },
    out: { ...s.out },
    warnings: s.warnings.slice(),
    activeClamps: s.activeClamps.slice(),
    rhythm: { ...s.rhythm },
    arrest: { ...s.arrest },
    coag: { ...s.coag },
    support: { ...s.support, pacing: { ...s.support.pacing } },
    events: s.events.slice(),
  };
}

function event(s: PatientState, code: string, message: string) {
  s.events.push({ t: s.t, code, message });
}

function draw(s: PatientState): number {
  const [u, n] = nextUniform(s.rng);
  s.rng = n;
  return u;
}

const RHYTHM_NL: Record<RhythmKind, string> = {
  sinus: 'sinusritme', af: 'boezemfibrilleren', jet: 'junctionele ectope tachycardie (JET)', avb3: 'compleet AV-blok',
  vt: 'ventrikeltachycardie', vf: 'ventrikelfibrilleren', asystole: 'asystolie', pea: 'PEA (elektrische activiteit zonder output)',
};
export const rhythmLabel = (k: RhythmKind) => RHYTHM_NL[k];

function setRhythm(s: PatientState, kind: RhythmKind, rate = 0, pulseless = false) {
  const drugRef = kind === 'af' || kind === 'jet' ? drugEffects(s.drugs, s.p, 1).hr : 1;
  s.rhythm = { kind, rate, pulseless: pulseless || PULSELESS.includes(kind), since: s.t, drugRef, tempRef: rampValue(s.pert.temperature, s.t) };
}

function warn(s: PatientState, code: string, message: string) {
  s.warnings.push({ t: s.t, code, message });
}

/** Clamp to a physiological validity range and log once when the model leaves it (§8.1). */
function guard(s: PatientState, code: string, v: number, lo: number, hi: number): number {
  const c = clamp(v, lo, hi);
  const active = s.activeClamps.includes(code);
  if (c !== v && !active) {
    s.activeClamps.push(code);
    warn(s, `grens:${code}`, `Model buiten geldigheid: ${code} = ${v.toPrecision(4)} begrensd tot ${c.toPrecision(4)}`);
  } else if (c === v && active) {
    s.activeClamps = s.activeClamps.filter((x) => x !== code);
  }
  return c;
}

/** Mix a concentration with an added volume (L4 haemodilution and transfusion). */
const mix = (c: number, v: number, add: number, cAdd: number) => (c * v + cAdd * add) / Math.max(EPS, v + add);

function addFluid(s: PatientState, fluid: FluidId, vol: number) {
  if (vol <= 0) return;
  const f = s.p.fluid[fluid];
  if (layerAtLeast(s.layer, 'L4')) {
    const b = s.p.adv.blood;
    const v = s.vTotal;
    s.hb = mix(s.hb, v, vol, fluid === 'ery' ? b.rbcHb : 0);
    const plasma = fluid === 'ffp' || fluid === 'plt';
    s.coag.fib = mix(s.coag.fib, v, vol, plasma ? b.ffpFib : 0);
    s.coag.factor = mix(s.coag.factor, v, vol, plasma ? b.ffpFactor : 0);
    s.coag.plt = mix(s.coag.plt, v, vol, fluid === 'plt' ? b.pltConc : 0);
  } else if (fluid === 'ery') {
    s.hb += (vol / s.weightKg) * s.p.fluid.ery.hbRisePerMlKg;
  }
  s.vTotal += vol;
  s.vTransient[fluid] += vol * f.fLoss;
  s.cum.fluidIn += vol;
  s.cum.byFluid[fluid] += vol;
}

function setRamp(s: PatientState, target: PerturbTarget, value: number, rampS: number) {
  const cur = rampValue(s.pert[target], s.t);
  s.pert[target] = { from: cur, to: value, t0: s.t, t1: s.t + Math.max(0, rampS) };
}

/** Apply one physiological action at the current simulation time. */
export function applyAction(s: PatientState, a: EngineAction): void {
  const p = s.p;
  switch (a.type) {
    case 'fluid_bolus': {
      const vol = Math.max(0, a.volumeMl);
      if (vol / s.weightKg > p.fluid.maxWarnMlKg) warn(s, 'dosis:vocht', `Ongebruikelijk groot bolusvolume: ${vol.toFixed(0)} mL`);
      s.fluids.push({ fluid: a.fluid, rateMlS: vol / Math.max(1, a.durationS), remainingMl: vol });
      break;
    }
    case 'infusion_set': {
      const dose = Math.max(0, a.dose);
      if (dose > p.drugs[a.drug].doseWarn) warn(s, `dosis:${a.drug}`, `Onrealistisch hoge dosis ${DRUGS[a.drug].label.nl}: ${dose} ${DRUGS[a.drug].unit}`);
      s.drugs[a.drug].rate = dose;
      break;
    }
    case 'drug_bolus': {
      const dose = Math.max(0, a.dose);
      if (dose > p.drugs[a.drug].doseWarn) warn(s, `dosis:${a.drug}`, `Onrealistisch hoge dosis ${DRUGS[a.drug].label.nl}: ${dose} ${DRUGS[a.drug].unit}`);
      const c = p.adv.coag;
      if (a.drug === 'bicarbonaat') s.bicarb.pending += dose / p.ab.bicarbVdPerKg;
      else if (a.drug === 'adrenaline_bolus') s.drugs.adrenaline.cp += dose * p.adv.arrest.adrenalineBolusEquiv;
      else {
        s.drugs[a.drug].cp += dose;
        if (a.drug === 'protamine') s.coag.heparin = Math.max(0, s.coag.heparin - dose / c.protamineFullMgKg);
        if (a.drug === 'tranexaminezuur') s.coag.txa = Math.min(1, s.coag.txa + dose / c.txaFullMgKg);
        if (a.drug === 'fibrinogeen') s.coag.fib += dose * c.fibRisePerMgKg;
        if (a.drug === 'pcc') s.coag.factor = Math.min(c.factorMax, s.coag.factor + dose * c.pccFactorPerUKg);
      }
      break;
    }
    case 'vent_set': {
      if (s.vent.mode !== 'mechanical') break;
      const v = s.vent;
      if (a.fio2 !== undefined) v.fio2 = clamp(a.fio2, ROOM_AIR_FIO2, 1);
      if (a.peep !== undefined) v.peep = Math.max(0, a.peep);
      if (a.rr !== undefined && a.rr > 0) v.rr = a.rr;
      if (a.vtMl !== undefined && a.vtMl > 0) v.vtMl = a.vtMl;
      break;
    }
    case 'o2_device': {
      if (s.vent.mode !== 'spontaneous') break;
      s.vent = {
        mode: 'spontaneous',
        device: a.device,
        flowLpm: a.flowLpm ?? s.vent.flowLpm,
        fio2: clamp(a.fio2 ?? s.vent.fio2, ROOM_AIR_FIO2, 1),
        peep: Math.max(0, a.peep ?? s.vent.peep),
      };
      break;
    }
    case 'intubate':
      s.vent = { mode: 'mechanical', fio2: clamp(a.fio2, ROOM_AIR_FIO2, 1), peep: Math.max(0, a.peep), rr: a.rr, vtMl: a.vtMl };
      break;
    case 'suction':
      s.stress = Math.max(s.stress, p.stress.suctionLevel);
      break;
    case 'stress':
      s.stress = Math.max(s.stress, clamp(a.level, 0, 1));
      break;
    case 'physio': {
      const cur = rampValue(s.physio, s.t);
      s.physio = { from: cur, to: cur * (1 - p.o2.physioAtelReduction), t0: s.t, t1: s.t + p.o2.physioTau };
      break;
    }
    case 'perturb':
      setRamp(s, a.target, a.value, a.rampS ?? p.rampS);
      break;
    case 'set_reflex':
      s.reflex = a.enabled;
      break;
    case 'rhythm':
      setRhythm(s, a.kind, a.rate ?? s.rhythm.rate, a.pulseless ?? false);
      event(s, 'ritme', `Ritme: ${RHYTHM_NL[a.kind]}${a.rate ? ` ${Math.round(a.rate)}/min` : ''}`);
      break;
    case 'coag_set':
      if (a.heparin !== undefined) s.coag.heparin = clamp(a.heparin, 0, 1);
      if (a.fib !== undefined) s.coag.fib = Math.max(0, a.fib);
      if (a.plt !== undefined) s.coag.plt = Math.max(0, a.plt);
      if (a.factor !== undefined) s.coag.factor = Math.max(0, a.factor);
      break;
    case 'defibrillate':
      defibrillate(s, a.joules, a.sync);
      break;
    case 'cpr':
      if (a.on && !s.arrest.active) event(s, 'cpr_zonder_arrest', 'Borstcompressies gestart bij een patiënt met circulatie');
      s.arrest.cpr = a.on && s.arrest.active;
      break;
    case 'rhythm_check':
      if (s.arrest.active) s.arrest.lastCheck = s.t - p.adv.arrest.checkS;
      break;
    case 'stop_resus':
      if (s.arrest.active && !s.arrest.dead) {
        s.arrest.dead = true;
        s.arrest.deathReason = 'reanimatie gestaakt';
        event(s, 'overleden', 'Reanimatie gestaakt: de patiënt is overleden');
      }
      break;
    case 'pacing_set':
      if (!s.support.wires) {
        event(s, 'pacing_geen_draden', 'Geen epicardiale pacedraden: pacing niet mogelijk');
        break;
      }
      s.support.pacing = { mode: a.mode, rate: Math.max(0, a.rate), maxOutput: !!a.maxOutput };
      break;
    case 'resternotomy':
      if (!s.support.sternotomy) {
        event(s, 'geen_sternotomie', 'Geen recente sternotomie: resternotomie op de IC niet mogelijk');
        break;
      }
      if (s.support.resternotomyAt === null && !s.support.chestOpen) s.support.resternotomyAt = s.t + p.adv.surgery.resternotomyS;
      break;
    case 'reexploration':
      // To the OR: the chest is open (pericardium decompressed) after transfer and opening; surgical
      // control of the bleeding follows later.
      if (s.support.controlAt === null) s.support.controlAt = s.t + p.adv.surgery.reexplS;
      if (!s.support.chestOpen && s.support.openAt === null) s.support.openAt = s.t + p.adv.surgery.reexplOpenS;
      event(s, 'heroperatie', 'Besluit tot re-exploratie: transport naar de OK');
      break;
    case 'drain_strip':
      s.support.drainBoost = Math.min(1, s.support.drainBoost + p.adv.peri.stripGain);
      break;
    case 'ecmo':
      s.support.ecmoTarget = Math.max(0, a.flowLpm);
      if (a.flowLpm > 0 && s.support.ecmoAt === null) {
        s.support.ecmoAt = s.t + (s.arrest.active ? p.adv.devices.ecprSetupS : p.adv.devices.ecmoSetupS);
      }
      break;
    case 'iabp':
      s.support.iabp = a.on;
      break;
    case 'cooling':
      setRamp(s, 'temperature', a.targetC, p.adv.temp.targetRampS);
      break;
  }
}

/** Defibrillation and (synchronised) cardioversion (ERC 2025; probabilities from the register). */
function defibrillate(s: PatientState, joules: number, sync: boolean) {
  const r = s.p.adv.rhythm;
  const k = s.rhythm.kind;
  // Adults: a fixed minimum biphasic energy (ERC-ALS 2025); children: weight based (ERC-PLS 2025).
  const adultSize = s.population === 'volwassene' || s.population === 'adolescent';
  const energy = (adultSize ? joules >= r.shockMinJAdult : joules / s.weightKg >= r.energyAdequateFraction * r.shockJPerKg) ? 1 : r.lowEnergyFactor;
  const amio = drugEffects(s.drugs, s.p, 1).antiarrhythmic;
  const shockable = k === 'vf' || (k === 'vt' && s.rhythm.pulseless);
  if (s.arrest.active) s.arrest.shocks += 1;
  if (shockable) {
    if (sync) {
      event(s, 'geen_schok', 'Geen schok afgegeven: synchronisatie vindt geen R-top bij VF/pVT');
      return;
    }
    const minutes = s.arrest.active ? (s.t - s.arrest.since) / 60 : 0;
    const pSuccess = clamp(r.vfP0 * Math.exp(-r.vfDecayMin * minutes) * (1 - r.shockIschLoss * s.ischemia) * energy + r.amioShockBonus * amio, 0, r.shockSuccessMax);
    if (draw(s) < pSuccess) {
      setRhythm(s, 'sinus');
      event(s, 'schok_succes', `Schok ${Math.round(joules)} J: ritme georganiseerd`);
    } else event(s, 'schok_zonder_succes', `Schok ${Math.round(joules)} J: nog steeds ${RHYTHM_NL[k]}`);
    return;
  }
  if (k === 'asystole' || k === 'pea') {
    event(s, 'schok_niet_geindiceerd', `Schok afgegeven bij ${RHYTHM_NL[k]}: niet schokbaar ritme`);
    return;
  }
  if (!sync) {
    if (draw(s) < r.unsyncVfRisk) {
      setRhythm(s, 'vf', 0, true);
      event(s, 'schok_vf', 'Niet-gesynchroniseerde schok op een georganiseerd ritme: ventrikelfibrilleren');
    } else event(s, 'schok_ongesync', 'Niet-gesynchroniseerde schok zonder effect');
    return;
  }
  if (k === 'af' || k === 'vt') {
    const pc = (k === 'af' ? r.afCv : r.vtCv) * energy;
    if (draw(s) < pc) {
      setRhythm(s, 'sinus');
      event(s, 'cardioversie_succes', `Cardioversie ${Math.round(joules)} J: sinusritme`);
    } else event(s, 'cardioversie_zonder_succes', `Cardioversie ${Math.round(joules)} J: ${RHYTHM_NL[k]} blijft`);
    return;
  }
  if (k === 'jet') event(s, 'cardioversie_jet', 'Cardioversie bij JET: geen effect (automatisch focus)');
  else event(s, 'cardioversie_sinus', 'Cardioversie bij sinusritme: niet geïndiceerd');
}

/**
 * Advance the patient by dt seconds (§6 `step(state, dt, actions)`). Pure: returns a new state.
 * Actions are applied at the start of the step.
 */
export function step(prev: PatientState, dt: number, actions: EngineAction[] = []): PatientState {
  const s = cloneState(prev);
  for (const a of actions) applyAction(s, a);
  evaluate(s, dt);
  return s;
}

/** Integrate the slow states over dt and solve the algebraic (quasi-steady) circulation. */
function evaluate(s: PatientState, dt: number): void {
  const p = s.p;
  const k = s.k;
  const adv = p.adv;
  const W = s.weightKg;
  const t1 = s.t + dt;
  const L4 = layerAtLeast(s.layer, 'L4');
  const L5 = layerAtLeast(s.layer, 'L5');
  const pv = (target: PerturbTarget) => rampValue(s.pert[target], t1);
  const prevOut = s.out;

  // Drugs (PK/PD), iNO adaptation, bicarbonate distribution, stress.
  if (dt > 0) advanceDrugs(s.drugs, dt, p);
  const fx = drugEffects(s.drugs, p, pv('vasopressor_sensitivity'));
  if (dt > 0) {
    s.inoAdapt = relax(s.inoAdapt, fx.inoEffect, dt, p.ino.tauAdapt);
    const moved = s.bicarb.pending * (1 - Math.exp(-dt / p.ab.bicarbTau));
    s.bicarb.pending -= moved;
    s.bicarb.applied += moved;
    s.stress *= Math.exp(-dt / p.stress.tau);
  }
  const S = fx.sedation;
  const stressEff = s.stress * (1 - p.sed.stressBlock * S) * (L5 ? 1 - adv.paralysis.stressBlock * fx.paralysis : 1);

  // L4: bleeding = surgical (scripted) + coagulopathic (coagulation index), reduced by tranexamic acid.
  let bleedRate = 0;
  if (L4) {
    const c = adv.coag;
    const cg = s.coag;
    // Deficits are zero above an 'adequate' level and one at the critical level (PBM 2024 thresholds).
    // Cold slows the coagulation enzymes: the effective factor activity falls below 37 °C.
    const factorEff = cg.factor * Math.max(0, 1 - c.tempLossPerC * Math.max(0, p.temp0 - pv('temperature')));
    const dFib = coagDeficit(cg.fib, c.fibAdequate, c.fibCrit, c.deficitCap);
    const dPlt = coagDeficit(cg.plt, c.pltAdequate, c.pltCrit, c.deficitCap);
    const dFac = coagDeficit(factorEff, c.factorAdequate, c.factorCrit, c.deficitCap);
    const index = c.wHeparin * cg.heparin + c.wFib * dFib + c.wPlt * dPlt + c.wFactor * dFac;
    // Bleeding is driven by the arterial pressure (previous step): it slows in shock and stops without flow.
    const pressure = Number.isFinite(prevOut.map) ? clamp(prevOut.map / k.mapRef, 0, adv.bleed.pressureDriveCap) : 1;
    bleedRate = (Math.max(0, pv('bleed_ml_h')) + adv.bleed.medMaxMlKgH * W * index * (1 - c.txaEmax * cg.txa)) * pressure;
  }
  const patency = L5 ? clamp(pv('drain_patency') + s.support.drainBoost, 0, 1) : 1;
  let evacRate = 0;

  // Volumes: infusions in, redistribution and losses out (dV/dt = in − out, §8.4 L4 concept).
  if (dt > 0) {
    for (const f of s.fluids) {
      const vol = Math.min(f.remainingMl, f.rateMlS * dt);
      f.remainingMl -= vol;
      addFluid(s, f.fluid, vol);
    }
    s.fluids = s.fluids.filter((f) => f.remainingMl > EPS);
    // Maintenance fluid is bookkept (fluid balance) but, like baseline urine, does not change the
    // circulating volume before L4 (§8.6: basal in- and outflow are assumed to be in balance).
    const maint = (s.maintenanceMlH * dt) / 3600;
    s.cum.fluidIn += maint;
    s.cum.maintenance += maint;
    for (const fl of FLUIDS) {
      const out = s.vTransient[fl] * (1 - Math.exp(-dt / p.fluid[fl].tau));
      if (L4 && out > 0) {
        // Plasma water leaves the vessels: haemoconcentration.
        const f = s.vTotal / Math.max(EPS, s.vTotal - out);
        s.hb *= f;
        s.coag.fib *= f;
        s.coag.plt *= f;
        s.coag.factor *= f;
      }
      s.vTransient[fl] -= out;
      s.vTotal -= out;
      s.cum.redistributed += out;
    }
    const urine = (s.urineRate * W * dt) / 3600;
    // Only diuretic-induced extra urine removes circulating volume before L4 (§8.5 "volume omlaag via diurese").
    const extraUrine = (Math.max(0, s.urineRate - s.urineBaseRate) * W * dt) / 3600;
    const drain = (pv('drain_ml_h') * dt) / 3600;
    const scripted = (pv('volume_loss_ml_min') * dt) / 60;
    s.vTotal -= extraUrine + drain + scripted;
    s.cum.urine += urine;
    s.cum.drain += drain;
    s.cum.scriptedLoss += scripted;
    s.cum.extraUrine += extraUrine;
    if (L4) {
      // Blood loss: volume leaves at the current concentrations; with a closed chest the part the
      // drains do not carry collects in the pericardium (L5 tamponade).
      const lost = (bleedRate * dt) / 3600;
      s.vTotal -= lost;
      const toDrain = s.support.chestOpen || !L5 ? lost : lost * patency;
      s.cum.drain += toDrain;
      s.cum.scriptedLoss += 0;
      if (L5 && !s.support.chestOpen) {
        s.vPeri += lost - toDrain;
        // A partly clotted drain evacuates far less than its patency suggests (clot obstructs the lumen).
        const evac = s.vPeri * (1 - Math.exp((-dt * patency * patency) / adv.peri.evacTau));
        s.vPeri -= evac;
        s.cum.drain += evac;
        evacRate = (evac * 3600) / dt;
      }
      s.coag.txa *= Math.exp(-dt / adv.coag.txaTau);
      s.support.drainBoost *= Math.exp(-dt / adv.peri.stripTau);
    }
    if (L5) {
      const sp = s.support;
      if (sp.resternotomyAt !== null && t1 >= sp.resternotomyAt && !sp.chestOpen) {
        sp.chestOpen = true;
        s.cum.drain += s.vPeri;
        s.vPeri = 0;
        event(s, 'borstkas_open', 'Borstkas heropend: pericard ontlast, interne hartmassage mogelijk');
        if (sp.controlAt === null) sp.controlAt = t1 + adv.surgery.reexplS * adv.surgery.controlFraction;
      }
      if (sp.openAt !== null && t1 >= sp.openAt) {
        sp.openAt = null;
        if (!sp.chestOpen) {
          sp.chestOpen = true;
          sp.orOpen = true;
          s.cum.drain += s.vPeri;
          s.vPeri = 0;
          event(s, 'ok_open', 'Op de OK: borstkas geopend, pericard ontlast');
        }
      }
      if (sp.controlAt !== null && t1 >= sp.controlAt) {
        sp.controlAt = null;
        if (sp.orOpen) {
          sp.orOpen = false;
          sp.chestOpen = false;
        }
        setRamp(s, 'bleed_ml_h', 0, 0);
        setRamp(s, 'drain_patency', 1, 0);
        s.cum.drain += s.vPeri;
        s.vPeri = 0;
        event(s, 'bloeding_gestopt', 'Re-exploratie afgerond: chirurgische bloeding gestopt, pericard leeg');
      }
      if (sp.ecmoAt !== null && t1 >= sp.ecmoAt) {
        if (sp.ecmoFlow === 0 && sp.ecmoTarget > 0) event(s, 'ecmo_loopt', 'VA-ECMO loopt');
        sp.ecmoFlow = relax(sp.ecmoFlow, sp.ecmoTarget, dt, adv.devices.ecmoTau);
        if (sp.ecmoTarget === 0 && sp.ecmoFlow < adv.devices.ecmoOffLpm) {
          sp.ecmoFlow = 0;
          sp.ecmoAt = null;
        }
      }
      s.arrest.stun *= Math.exp(-dt / adv.arrest.stunTau);
    }
  }

  // Baroreflex (§8.4): e = (MAPset − MAP)/MAPset, σ = tanh(g·e), bounded gains, first-order outputs.
  if (dt > 0) {
    let tHR = 0;
    let tSVR = 0;
    let tV = 0;
    if (s.reflex) {
      const e = (k.mapSet - prevOut.map) / k.mapSet;
      const g = p.baro.gain * (1 - p.baro.sedDamping * S);
      const sigma = Math.tanh(g * e);
      // The slowing side has its own limit (in infants the reflex slowing is smaller than the speeding up).
      tHR = (sigma < 0 ? p.baro.aHrDown : p.baro.aHr) * sigma;
      tSVR = p.baro.aSvr * sigma;
      tV = p.baro.aV * sigma;
    }
    s.rHR = relax(s.rHR, tHR, dt, p.baro.tauHr);
    s.rSVR = relax(s.rSVR, tSVR, dt, p.baro.tauSvr);
    s.rV = relax(s.rV, tV, dt, p.baro.tauV);
  }

  // Effective parameters.
  const sf = p.safety;
  let hrSinus = guard(s, 'hartfrequentie', k.hr0Intr * (1 + s.rHR) * fx.hr * fx.sinus * (1 + p.stress.hrGain * stressEff) * pv('hr_mult'), sf.hrMin, sf.hrMax);
  let cGlobal = fx.contractility * pv('contractility_mult');
  if (L5) {
    // Severe acidosis (previous step's pH) depresses contractility: the 'death spiral' of shock.
    const acid = Number.isFinite(prevOut.ph) ? clamp((adv.isch.phCrit - prevOut.ph) / (adv.isch.phCrit - adv.isch.phFloor), 0, 1) : 0;
    cGlobal *= (1 - adv.isch.contractilityLoss * s.ischemia) * (1 - adv.arrest.stun * s.arrest.stun) * (1 - adv.isch.acidosisLoss * acid);
    // Severe ischaemia/hypoxia slows the heart, most in infants and children (bradycardia before arrest).
    hrSinus = Math.max(sf.hrMin, hrSinus * (1 - adv.isch.hrLoss * Math.max(0, (s.ischemia - adv.isch.onset) / (1 - adv.isch.onset))));
  }
  const cRV = guard(s, 'contractiliteit RV', cGlobal * pv('contractility_rv_mult'), sf.contractilityMin, sf.contractilityMax);
  const cLV = guard(s, 'contractiliteit LV', cGlobal * pv('contractility_lv_mult'), sf.contractilityMin, sf.contractilityMax);
  const svr = guard(
    s, 'SVR',
    k.svr0Intr * (1 + s.rSVR) * fx.svr * (1 + p.stress.svrGain * stressEff) * pv('svr_mult'),
    k.svr0Obs * sf.resRelMin, k.svr0Obs * sf.resRelMax,
  );
  const vu = k.vuSys0Intr * (1 - s.rV) * fx.vu + pv('vu_shift_ml');
  let pvrRaw = k.pvr0Intr * fx.pvr * (1 + p.pvr.stressGain * stressEff) * pv('pvr_mult') * (1 + p.ino.reboundGain * s.inoAdapt);
  if (layerAtLeast(s.layer, 'L3')) pvrRaw *= hpvFactor(prevOut.pao2Alv, k.pao2AlvRef, p) * phPvrFactor(prevOut.ph, k.phRef, p);
  const pvr = guard(s, 'PVR', pvrRaw, k.pvr0Obs * sf.resRelMin, k.pvr0Obs * sf.resRelMax);
  const vent = s.vent;
  const pit = layerAtLeast(s.layer, 'L3') ? intrathoracicPressure(vent, p, k.crs) : k.pit0;
  const temp = pv('temperature');

  // L5: rhythm, pacing and tamponade decide rate, atrial contribution and filling.
  const pPeri = L5 ? adv.peri.p0 * (Math.exp(s.vPeri / (adv.peri.vrefMlKg * W)) - 1) : 0;
  let hr = hrSinus;
  let svFactor = 1;
  let paced = false;
  let pacedAtria = false;
  let pulseless = false;
  let pacingBlock: PacingBlock | undefined;
  if (L5) {
    const r = rhythmEffect(s, hrSinus, fx.hr, fx.antiarrhythmic, temp);
    pacingBlock = r.pacingBlock;
    hr = r.hr;
    svFactor = r.svFactor;
    paced = r.paced;
    pacedAtria = r.pacedAtria;
    pulseless = r.pulseless;
  }

  const solveCirculation = (hrUse: number, svf: number) => {
    const fill = fillFactor(hrUse, k.rr0Interval, p.hemo.tSys0, p.hemo.tauFill, p.hemo.tsysHrExponent);
    const iabp = L5 && s.support.iabp ? 1 + adv.devices.iabpAfterload : 1;
    const hin: HemoInput = {
      hr: hrUse, fill, pit: pit + pPeri, floor: p.hemo.afterloadFloor, svr,
      svmaxRV: k.svmaxRV * svf, kRV: p.hemo.kRv, betaRV: p.hemo.betaRv, papRef: k.papRef, contractRV: s.layer === 'L1' ? cGlobal : cRV,
      svmaxLV: k.svmaxLV * svf, kLV: p.hemo.kLv, betaLV: p.hemo.betaLv, mapRef: k.mapRef * iabp, contractLV: s.layer === 'L1' ? cGlobal : cLV,
      cSys: k.cSys, rvrSys: k.rvrSys, pvr, cPul: k.cPul, rvrPul: k.rvrPul,
    };
    if (s.layer === 'L1') {
      const v = guard(s, 'stressed volume', s.vTotal - vu - k.vPulTotal0, sf.vsMinFraction * k.vsSys0, Number.POSITIVE_INFINITY);
      return { vs: v, fill, hemo: solveL1(hin, v, p.hemo.betaFailGain) };
    }
    const v = guard(s, 'stressed volume', s.vTotal - vu - k.vPulU, sf.vsMinFraction * (k.vsSys0 + k.vsPul0), Number.POSITIVE_INFINITY);
    return {
      vs: v, fill,
      hemo: solveL2(hin, v, p.hemo.betaFailGain, { cvp: Number.isFinite(prevOut.cvp) ? prevOut.cvp : p.hemo.cvp0, lap: Number.isFinite(prevOut.lap) ? prevOut.lap : p.hemo.lap0 }),
    };
  };

  let vs: number;
  let fill: number;
  let co: number;
  let map: number;
  let cvp: number;
  let lap: number;
  let pap: number;
  let msfp: number;
  let vpul: number;
  let pp: number;
  let ppPa: number;
  let sv: number;
  const ecmo = L5 ? s.support.ecmoFlow : 0;
  if (!pulseless) {
    const c = solveCirculation(hr, svFactor);
    vs = c.vs;
    fill = c.fill;
    co = c.hemo.co;
    cvp = c.hemo.cvp;
    lap = c.hemo.lap;
    pap = c.hemo.pap;
    msfp = c.hemo.msfp;
    vpul = c.hemo.vpul;
    sv = hr > 0 ? (co * 1000) / hr : 0;
    map = c.hemo.map;
    if (ecmo > 0) {
      // VA-ECMO returns oxygenated blood to the aorta and drains the right atrium.
      map += ecmo * svr;
      cvp = Math.max(pit, cvp - adv.devices.ecmoCvpDrain * ecmo * k.rvrSys);
    }
    pp = sv / k.cArt;
    ppPa = sv / k.cPa;
  } else {
    // No effective ejection: flow only from chest compressions (internal when the chest is open) and ECMO.
    const cpr = s.arrest.cpr ? (s.support.chestOpen ? adv.arrest.internalCoRel : adv.arrest.cprCoRel) * k.co0 : 0;
    const flow = cpr + ecmo;
    vs = Math.max(0, s.vTotal - vu - (s.layer === 'L1' ? k.vPulTotal0 : k.vPulU));
    fill = 0;
    msfp = vs / (k.cSys + (s.layer === 'L1' ? 0 : k.cPul));
    // The aorta lies outside the pericardium; the atria inside it see at least the pericardial pressure.
    const vein = Math.max(pit, msfp - flow * k.rvrSys);
    cvp = Math.max(vein, pit + pPeri);
    map = vein + flow * svr;
    lap = cvp;
    pap = cvp + flow * pvr;
    vpul = Number.NaN;
    co = cpr;
    sv = 0;
    pp = s.arrest.cpr ? adv.arrest.cprPpGain * (map - cvp) + adv.arrest.cprPpOffset : 0;
    ppPa = pp / adv.arrest.cprPpSystemicToPa;
    hr = s.rhythm.kind === 'pea' ? adv.rhythm.peaRate : 0;
    if (ecmo > 0) co = cpr;
  }
  const dbp = map - p.hemo.mapFormFactor * pp;
  const dpap = pap - p.hemo.mapFormFactor * ppPa;

  // Preload responsiveness and pulse pressure variation (mechanical ventilation only).
  const x = (cvp - pit) / p.hemo.kRv;
  const preloadIndex = x > EPS ? (x * Math.exp(-x)) / (1 - Math.exp(-x)) : 1;
  const ppv = vent.mode === 'mechanical' && !pulseless ? p.monitor.ppvMax * preloadIndex * preloadIndex * (vent.vtMl / k.vt0) : 0;
  const perfusionIndex = pulseless ? (co / k.co0) * adv.arrest.perfusionIndexRel : (sv / k.sv0) * Math.min(1, k.svr0Obs / svr);

  // L3: gas exchange, lactate and acid–base.
  const o = s.out;
  o.newtonIterations = 0;
  const flowTotal = co + ecmo;
  if (layerAtLeast(s.layer, 'L3')) {
    const veNow = Number.isFinite(prevOut.ve) ? prevOut.ve / 1000 : undefined;
    const fio2 = effectiveFio2(vent, p, veNow);
    const peep = effectivePeep(vent, p);
    if (dt > 0) {
      const target = recruitment(peep, p);
      s.recruit = relax(s.recruit, target, dt, target > s.recruit ? p.o2.atelTauRecruit : p.o2.atelTauDerecruit);
    }
    const rb = p.o2.recruitBaseFraction;
    const baseShunt = (p.o2.shuntBase * (1 - rb * s.recruit)) / (1 - rb * recruitment(k.peepRef, p));
    const atel = Math.max(0, pv('shunt_atel')) * (1 - p.o2.atelMaxRecruitable * s.recruit) * rampValue(s.physio, t1);
    const cong = p.o2.congGain * (1 - Math.exp(-Math.max(0, lap - p.o2.congLapThreshold) / p.o2.congScale));
    const shuntNative = guard(s, 'shunt', 1 - (1 - baseShunt) * (1 - atel) * (1 - cong), 0, sf.shuntMax);
    // Blood returned by VA-ECMO has passed the oxygenator: it dilutes the native shunt fraction.
    const shunt = ecmo > 0 ? (shuntNative * co) / Math.max(EPS, flowTotal) : shuntNative;
    const vo2Demand =
      k.vo2Intr * fx.vo2 * (1 - p.sed.vo2Reduction * S) * (1 + p.stress.vo2Gain * stressEff) *
      (1 + p.o2.tempVo2Coeff * (temp - k.tempInit)) * pv('vo2_mult') * (L5 ? 1 - adv.paralysis.vo2Reduction * fx.paralysis : 1);
    const coRel = flowTotal / k.co0;
    const vdAlvFrac = p.co2.vdAlvBase + p.co2.vdAlvLowflow * Math.max(0, 1 - coRel);
    let rr: number;
    let vt: number;
    let ve: number;
    if (vent.mode === 'mechanical') {
      rr = vent.rr;
      vt = vent.vtMl;
      ve = rr * vt;
    } else if (L5 && (s.arrest.active || fx.paralysis > adv.paralysis.apneaThreshold)) {
      // Apnoea: arrest or neuromuscular block without a secured airway; during CPR the team ventilates by bag.
      rr = s.arrest.cpr ? adv.arrest.cprBagRr : 0;
      vt = s.arrest.cpr ? k.vt0 : 0;
      ve = rr * vt;
    } else {
      const hypoxia = Math.max(0, p.spont.hypoxicThreshold - prevOut.pao2);
      const depression = (1 - p.spont.respDepression * S) / (1 - p.spont.respDepression * k.sed0);
      const drive = Math.max(p.spont.driveMin, 1 + p.spont.co2Gain * (s.paco2 - k.paco2Ref) + p.spont.hypoxicGain * hypoxia) * depression;
      ve = k.ve0 * drive;
      rr = k.spontRr0 * Math.pow(ve / k.ve0, p.spont.rrExponent);
      vt = ve / rr;
      // Round 6b-A.3: below the hypoxic threshold the pattern shifts to rapid and shallow at the same minute
      // ventilation: the tidal volume moves towards a floor (a multiple of the anatomical dead space), damped by
      // sedation and opioids like the drive itself. Above the threshold this branch is not taken (bit for bit as before).
      if (hypoxia > 0) {
        const vtFloor = p.spont.hypoxicVtFloor * p.co2.vdAnatPerKg * W;
        if (vt > vtFloor) {
          vt = vtFloor + (vt - vtFloor) * Math.exp((-hypoxia * depression) / p.spont.hypoxicPatternScale);
          rr = ve / vt;
        }
      }
    }
    // High flow washes CO2 out of the upper airway: less anatomical dead space, more so at a flow near the peak
    // inspiratory flow.
    const washout = vent.mode === 'spontaneous' && vent.device === 'highflow' ? p.o2dev.hfncVdWashoutMax * Math.min(1, vent.flowLpm / peakInspFlow(ve / 1000, p)) : 0;
    const vdAnat = p.co2.vdAnatPerKg * W * (1 - washout);
    const vdAlv = vt * vdAlvFrac;
    const va = Math.max(0, rr * (vt - vdAnat - vdAlv)) / 1000;
    const vco2 = p.o2.rq * (Number.isFinite(prevOut.vo2) ? prevOut.vo2 : vo2Demand);
    const paco2Target = va > EPS ? (p.co2.k * vco2) / va : sf.paco2Max;
    // With little pulmonary blood flow the arterial blood is hardly renewed: its PCO2 changes slowly
    // (no wash-out to zero during a circulatory arrest).
    const renewal = L5 ? clamp(flowTotal / (adv.arrest.renewalFlowRel * k.co0), adv.arrest.renewalMin, 1) : 1;
    if (dt > 0) s.paco2 = relax(s.paco2, paco2Target, dt, p.co2.tau / renewal);
    s.paco2 = guard(s, 'PaCO2', s.paco2, sf.paco2Min, sf.paco2Max);
    s.hb = guard(s, 'Hb', s.hb, sf.hbMin, sf.hbMax);
    const p50 = p50Effective(p.o2.p50, Number.isFinite(prevOut.ph) ? prevOut.ph : k.phRef, p);
    const hbEff = s.hb * pv('hb_mult');
    // Apnoea without ventilation: the alveolar oxygen falls towards the mixed-venous level (oxygen stores run out).
    const fio2Eff = va > EPS || vent.mode === 'mechanical' ? fio2 : Math.max(adv.arrest.apneaFio2Floor, fio2 * Math.exp(-(s.arrest.active ? t1 - s.arrest.since : adv.arrest.apneaDefaultS) / adv.arrest.apneaFio2Tau));
    const ox = oxygen({ fio2: fio2Eff, paco2: s.paco2, hb: hbEff, p50, co: flowTotal, coFloor: sf.coFloorRel * k.co0, shunt, vo2Demand, pao2Guess: Number.isFinite(prevOut.pao2) ? prevOut.pao2 : k.pao2AlvRef * PAO2_GUESS_FRACTION }, p);
    const ratio = vo2Demand > 0 ? ox.do2 / vo2Demand : Number.POSITIVE_INFINITY;
    const prod = p.lac.kClear * p.lac.l0 + p.lac.pMax * logistic((p.lac.ratioCrit - ratio) / p.lac.ratioWidth) + fx.lactate;
    if (dt > 0) {
      const lss = prod / p.lac.kClear;
      s.lactate = lss + (s.lactate - lss) * Math.exp((-p.lac.kClear * dt) / 3600);
    }
    s.lactate = guard(s, 'lactaat', s.lactate, 0, sf.lactateMax);
    const sbe = k.sbeInit - p.ab.lactateBeRatio * (s.lactate - k.lactateInit) + s.bicarb.applied;
    const ab = acidBase(sbe, s.paco2, p);
    const ph = guard(s, 'pH', ab.ph, sf.phMin, sf.phMax);
    const pao2 = guard(s, 'PaO2', ox.pao2, sf.pao2Min, Number.POSITIVE_INFINITY);
    const flowLs = vent.mode === 'mechanical' ? vt / 1000 / ((60 / rr) * p.vent.tiFraction) : 0;
    const pplat = vent.mode === 'mechanical' ? vent.peep + vt / k.crs : Number.NaN;
    Object.assign(o, {
      fio2, peep, pao2Alv: ox.pao2Alv, pao2, sao2: ox.sao2, cao2: ox.cao2, cvo2: ox.cvo2, svo2: ox.svo2, pvo2: ox.pvo2,
      do2: ox.do2, vo2: ox.vo2, vo2Demand, o2er: ox.o2er, shunt, paco2: s.paco2,
      etco2: s.paco2 * (1 - vdAlv / Math.max(EPS, vt - vdAnat)), va, ve, rr, vt, ph, hco3: ab.hco3, sbe, lactate: s.lactate,
      hb: hbEff, p50, pplat, ppeak: vent.mode === 'mechanical' ? pplat + p.vent.resistance * flowLs : Number.NaN,
      newtonIterations: ox.iterations,
    });
  } else {
    Object.assign(o, { fio2: Number.NaN, peep: Number.NaN, hb: s.hb, lactate: s.lactate });
  }

  // L5: myocardial ischaemia from a low coronary perfusion pressure or hypoxaemia; when it passes the
  // threshold the heart stops (VF, PEA or asystole); resuscitation, return of circulation or death.
  const cpp = (pulseless ? map : dbp) - (pulseless ? cvp : Math.max(cvp, lap));
  if (L5 && dt > 0) {
    const iabpGain = s.support.iabp ? 1 + adv.devices.iabpCpp : 1;
    // Supply side: perfusion pressure × the fraction of the cycle left for diastolic coronary flow.
    const diaFrac = (h: number): number => {
      const rr = 60 / Math.max(1, h);
      return Math.max(p.hemo.diaFracMin, 1 - (p.hemo.tSys0 * Math.pow(rr / k.rr0Interval, p.hemo.tsysHrExponent)) / rr);
    };
    const diaRel = pulseless ? 1 : Math.min(1, diaFrac(hr) / diaFrac(p.hemo.hr0));
    const supplyRel = ((cpp * iabpGain) / Math.max(EPS, k.cpp0)) * diaRel;
    const dC = clamp((adv.isch.cppRelCrit - supplyRel) / (adv.isch.cppRelCrit - adv.isch.cppRelFloor), 0, 1);
    const sao2 = Number.isFinite(o.sao2) ? o.sao2 : 1;
    const dO = clamp((adv.isch.sao2Crit - sao2) / Math.max(EPS, adv.isch.sao2Crit - adv.isch.sao2Floor), 0, 1);
    // No forward flow at all (electromechanical dissociation) counts as a full deficit.
    const noOutput = !pulseless && co < adv.isch.noOutputRel * k.co0 ? 1 : 0;
    // Right-ventricular ischaemia when the PAP approaches the systemic pressure (PH crisis).
    const dRV = s.layer === 'L1' || pulseless ? 0 : clamp((pap / Math.max(1, map) - adv.isch.rvRatioCrit) / adv.isch.rvRatioWidth, 0, 1);
    const deficit = Math.min(1, Math.max(dC + dO + dRV, noOutput));
    s.ischemia = relax(s.ischemia, deficit, dt, deficit > s.ischemia ? adv.isch.tauOn : adv.isch.tauOff);
    if (!s.arrest.active) {
      // A ventricular tachycardia with output can degenerate into VF, more readily in ischaemic myocardium.
      if (s.rhythm.kind === 'vt' && !s.rhythm.pulseless && draw(s) < (adv.rhythm.vtVfHazard * (adv.isch.onset + s.ischemia) * dt) / 60) {
        setRhythm(s, 'vf', 0, true);
        pulseless = true;
      }
      s.ischHighFor = s.ischemia >= adv.isch.arrestThreshold ? s.ischHighFor + dt : 0;
      // Sustained moderate ischaemia also carries a risk of a sudden arrest (arrhythmia).
      const hazard = s.ischemia > adv.isch.onset && !pulseless ? (adv.isch.arrestHazard * ((s.ischemia - adv.isch.onset) / (1 - adv.isch.onset)) * dt) / 60 : 0;
      const sudden = hazard > 0 && draw(s) < hazard;
      if (!pulseless && (s.ischHighFor >= adv.isch.arrestHoldS || sudden)) {
        const child = s.population !== 'volwassene' && s.population !== 'adolescent';
        const lowFill = pPeri > adv.arrest.lowFillPPeri || cvp < p.hemo.cvp0 - adv.arrest.lowFillCvpDrop;
        const kind: RhythmKind = child ? (dO > dC || hr < adv.arrest.childBradyHr ? 'asystole' : 'pea') : lowFill || dO > dC ? 'pea' : 'vf';
        setRhythm(s, kind, kind === 'pea' ? adv.rhythm.peaRate : 0, true);
        pulseless = true;
      }
    }
    if (pulseless && !s.arrest.active) {
      s.arrest = { ...s.arrest, active: true, since: t1, cause: s.rhythm.kind, cpr: false, shocks: 0, noFlowS: 0, lastCheck: t1, dead: false, deathReason: '' };
      event(s, 'arrest', `Circulatiestilstand: ${RHYTHM_NL[s.rhythm.kind]}`);
    }
    const ar = s.arrest;
    if (ar.active && !ar.dead) {
      if (flowTotal < adv.arrest.noFlowRel * k.co0) ar.noFlowS += dt;
      // Anaerobic metabolism during low or no flow (applied to the next step's lactate).
      s.lactate += (adv.arrest.lactateMmolH * Math.max(0, 1 - flowTotal / k.co0) * dt) / 3600;
      // Asystole with epicardial pacing at maximal output: capture if the myocardium is still viable.
      const pc = s.support.pacing;
      const capture = s.support.wires && (pc.mode === 'VVI' || pc.mode === 'DDD') && pc.rate > 0 && pc.maxOutput && s.ischemia < adv.arrest.captureIschMax;
      if (s.rhythm.kind === 'asystole' && capture) {
        setRhythm(s, 'pea', pc.rate, true);
        event(s, 'pacing_capture', 'Pacing op maximale output: elektrische capture');
      }
      const organized = !PULSELESS.includes(s.rhythm.kind) && !(s.rhythm.kind === 'vt' && s.rhythm.pulseless);
      const checkDue = organized || (ar.cpr && t1 - ar.lastCheck >= adv.arrest.checkS) || t1 - ar.lastCheck >= adv.arrest.checkS;
      if (checkDue && (organized || s.rhythm.kind === 'pea')) {
        ar.lastCheck = t1;
        const hrPot = capture ? pc.rate : Math.max(hrSinus, s.rhythm.kind === 'pea' ? adv.rhythm.peaRate : 0);
        const pot = solveCirculation(hrPot, 1);
        if (pot.hemo.map >= adv.arrest.roscMapRel * k.mapRef && s.ischemia <= adv.arrest.roscIschMax) {
          ar.active = false;
          ar.cpr = false;
          ar.stun = 1;
          setRhythm(s, capture ? 'avb3' : 'sinus');
          event(s, 'rosc', 'Terugkeer van spontane circulatie (ROSC)');
        } else if (organized) {
          setRhythm(s, 'pea', adv.rhythm.peaRate, true);
          event(s, 'pea', 'Georganiseerd ritme zonder output: PEA');
        }
      }
      if (ar.active) {
        if (ar.noFlowS >= adv.arrest.noFlowDeathS) {
          ar.dead = true;
          ar.deathReason = 'te lang geen circulatie';
        } else if (t1 - ar.since >= adv.arrest.maxS) {
          ar.dead = true;
          ar.deathReason = 'geen terugkeer van circulatie ondanks reanimatie';
        }
        if (ar.dead) event(s, 'overleden', `De patiënt is overleden (${ar.deathReason})`);
      }
    }
    // Amiodarone may convert AF to sinus rhythm (hazard per minute at full effect).
    if (s.rhythm.kind === 'af' && fx.antiarrhythmic > 0 && draw(s) < (adv.rhythm.amioConvPerMin * fx.antiarrhythmic * dt) / 60) {
      setRhythm(s, 'sinus');
      event(s, 'conversie', 'Boezemfibrilleren omgeslagen naar sinusritme');
    }
  }

  // Urine (simplified until L4, §8.6): logistic function of MAP with a first-order delay.
  const uBase = p.renal.uMax * logistic((map - p.renal.map50) / p.renal.width);
  const uTarget = uBase * fx.diuresis;
  if (dt > 0) {
    s.urineRate = relax(s.urineRate, uTarget, dt, p.renal.tau);
    s.urineBaseRate = relax(s.urineBaseRate, uBase, dt, p.renal.tau);
  }

  Object.assign(o, {
    hr, sv, co, ci: co / k.bsa, map, sbp: dbp + pp, dbp, cvp,
    lap: s.layer === 'L1' ? Number.NaN : lap,
    pap: s.layer === 'L1' ? Number.NaN : pap,
    spap: s.layer === 'L1' ? Number.NaN : dpap + ppPa,
    dpap: s.layer === 'L1' ? Number.NaN : dpap,
    svr, pvr: s.layer === 'L1' ? Number.NaN : pvr, msfp, vs, vu, vpul,
    contractility: cGlobal, contractilityRV: s.layer === 'L1' ? cGlobal : cRV, contractilityLV: s.layer === 'L1' ? cGlobal : cLV, fill, ppv, preloadIndex, perfusionIndex, pit,
    urine: s.urineRate, temp, sedation: S, stressEff,
    rhythm: s.rhythm.kind, paced, pacedAtria, atrialRate: hrSinus, pulse: !pulseless && !s.arrest.active, arrest: s.arrest.active, cpr: s.arrest.cpr,
    ischemia: s.ischemia, pPeri, vPeri: s.vPeri, bleedRate,
    drainRate: pv('drain_ml_h') + (L4 ? (s.support.chestOpen || !L5 ? bleedRate : bleedRate * patency) + evacRate : 0),
    ecmoFlow: ecmo, cpp,
    // Round 6b-A.2: only present while DDD tracks above its upper rate, so other snapshots stay as they were.
    ...(pacingBlock ? { pacingBlock } : {}),
  });
  // Review R6b-A.2 (B1): `o` carries the previous step's output, so a block that has ended must be removed here.
  if (!pacingBlock) delete o.pacingBlock;
  s.t = t1;
  if (dt > 0) s.step += 1;
}

/**
 * Hercontrole R6b-A.2 (B2, B3): in a DDD 2:1 block, does the pacemaker pace the ventricles at its set (lower) rate
 * instead of following every second P wave? Read from the computed result of rhythmEffect: there the ventricular rate is
 * the set rate exactly when that is above half the atrial rate, so this is an exact comparison, not a tolerance.
 * Pass the engine's own rate (snapshot or stored ECG), never a displayed or measured one.
 */
export function dddPacesAtLowerRate(block: PacingBlock | undefined, hr: number, atrialRate: number): boolean {
  return block === '2:1' && hr > atrialRate / 2;
}

/** Result of rhythmEffect; `pacingBlock` only while DDD tracks above its upper rate (round 6b-A.2). */
export interface RhythmResult {
  hr: number;
  svFactor: number;
  paced: boolean;
  pulseless: boolean;
  pacedAtria: boolean;
  pacingBlock?: PacingBlock;
}

/** Heart rate and atrial contribution for the current rhythm and pacing (L5). Exported for tests. */
export function rhythmEffect(s: PatientState, hrSinus: number, hrDrug: number, antiarrhythmic: number, temp: number): RhythmResult {
  const r = s.p.adv.rhythm;
  const kick = 1 - r.atrialKick;
  const pc = s.support.pacing;
  const on = s.support.wires && pc.mode !== 'uit' && pc.rate > 0;
  const atrialPacing = on && (pc.mode === 'AAI' || pc.mode === 'DDD');
  const ventPacing = on && (pc.mode === 'VVI' || pc.mode === 'DDD');
  const out = (hr: number, svFactor: number, paced = false, pulseless = false, pacedAtria = false): RhythmResult => ({ hr, svFactor, paced, pulseless, pacedAtria });
  switch (s.rhythm.kind) {
    case 'sinus':
      if (atrialPacing && pc.rate > hrSinus) return out(pc.rate, 1, true, false, true);
      if (on && pc.mode === 'VVI' && pc.rate > hrSinus) return out(pc.rate, kick, true);
      return out(hrSinus, 1);
    case 'af': {
      // The faster the irregular ventricular response, the more beats eject little (pulse deficit).
      const rate = s.rhythm.rate * (hrDrug / (s.rhythm.drugRef ?? 1)) * (1 - r.amioRate * antiarrhythmic);
      const irregular = r.afIrregularity * clamp((rate / r.afDeficitRefRate) ** r.afDeficitExponent, r.afDeficitMin, r.afDeficitMax);
      return out(rate, kick * (1 - irregular));
    }
    case 'jet': {
      // Catecholamines relative to the level at onset; cooling below the onset temperature and amiodarone slow it.
      const jet = s.rhythm.rate * (hrDrug / (s.rhythm.drugRef ?? 1)) * (1 - r.jetCoolPerC * Math.max(0, (s.rhythm.tempRef ?? s.p.temp0) - temp)) * (1 - r.amioRate * antiarrhythmic);
      if (atrialPacing && pc.rate > jet) return out(pc.rate, 1, true, false, true);
      return out(jet, kick);
    }
    case 'avb3': {
      // Escape rhythm: register rate unless the scenario sets one; it slows in ischaemic myocardium.
      const base = s.rhythm.rate > 0 ? s.rhythm.rate : r.avbEscape;
      const slowing = 1 - s.p.adv.isch.hrLoss * Math.max(0, (s.ischemia - s.p.adv.isch.onset) / (1 - s.p.adv.isch.onset));
      const escape = base * Math.sqrt(hrDrug) * slowing;
      if (ventPacing && pc.mode === 'DDD') {
        // DDD senses the atria and paces the ventricles after each P wave: a sinus rate above the set (lower) rate is
        // followed up to the upper tracking rate, so chronotropes and the baroreflex act through the sinus node again.
        // Below the set rate the pacemaker paces atria and ventricles, AV-sequentially. AV synchrony either way.
        // Round 6b-A.2: above the upper tracking rate pacemaker Wenckebach (the ventricles stay at the upper rate and AV
        // synchrony is lost step by step), from the 2:1 point (60000 / total atrial refractory period) a 2:1 block.
        // Review R6b-A.2 (B3): the refractory period is tested first. When its 2:1 point lies below the upper rate
        // (a long TARP), a P wave inside the refractory period is not followed, so 2:1 starts there without Wenckebach.
        // In a 2:1 block the ventricles follow every second P wave, but never slower than the set rate.
        if (hrSinus > pc.rate) {
          const twoToOne = MS_PER_MIN / r.dddTarpMs;
          // Hercontrole R6b-A.2 (B3): the ventricles follow every second P wave unless that is slower than the set rate;
          // dddPacesAtLowerRate reads that choice back from the result, so text and drawing follow this branch.
          if (hrSinus >= twoToOne) {
            const followed = hrSinus / 2;
            return { ...out(pc.rate > followed ? pc.rate : followed, 1, true), pacingBlock: '2:1' };
          }
          if (hrSinus <= r.dddUpper) return out(hrSinus, 1, true);
          const lost = (hrSinus - r.dddUpper) / (twoToOne - r.dddUpper);
          return { ...out(r.dddUpper, 1 - r.atrialKick * lost, true), pacingBlock: 'wenckebach' };
        }
        return out(pc.rate, 1, true, false, true);
      }
      // VVI paces the ventricles at the set rate; a faster escape rhythm inhibits it. No atrial contribution.
      if (ventPacing && pc.rate >= escape) return out(pc.rate, kick, true);
      return out(escape, kick);
    }
    case 'vt':
      if (s.rhythm.pulseless) return out(0, 0, false, true);
      return out(s.rhythm.rate, r.vtSvFactor);
    default:
      return out(0, 0, false, true);
  }
}

/** Observable state (§6 `snapshot(state)`): all outputs plus bookkeeping, as a plain object. */
export function snapshot(s: PatientState): Snapshot {
  const infusions: Partial<Record<DrugId, number>> = {};
  for (const id of DRUG_IDS) if (DRUGS[id].mode !== 'bolus' && s.drugs[id].rate > 0) infusions[id] = s.drugs[id].rate;
  return {
    ...s.out,
    t: s.t,
    step: s.step,
    layer: s.layer,
    vTotal: s.vTotal,
    fluidInCum: s.cum.fluidIn,
    urineCum: s.cum.urine,
    drainCum: s.cum.drain,
    drainRate: layerAtLeast(s.layer, 'L4') ? s.out.drainRate : rampValue(s.pert.drain_ml_h, s.t),
    fluidBalance: s.cum.fluidIn - s.cum.urine - s.cum.drain,
    infusions,
    vent: { ...s.vent },
    warnings: s.warnings.length,
    coag: { ...s.coag },
    support: { ...s.support, pacing: { ...s.support.pacing } },
    arrestInfo: { ...s.arrest },
    rhythmInfo: { ...s.rhythm },
  };
}

/** Afterload helper re-exported for the lab (Guyton diagram). */
export { afterload };
