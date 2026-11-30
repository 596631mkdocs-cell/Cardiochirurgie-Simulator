import { DRUGS, DRUG_IDS, type DrugId, type EffectTarget } from './drugs';
import { readAdvancedParams } from './advanced-params';

/** Read one register value; a missing id is a programming/configuration error. */
export function req(values: Record<string, number>, id: string): number {
  const v = values[id];
  if (v === undefined || !Number.isFinite(v)) throw new Error(`Parameter ontbreekt in het register: ${id}`);
  return v;
}

export interface DrugParams {
  tauOn: number;
  tauOff: number;
  tauE0: number;
  doseLow: number;
  doseHigh: number;
  doseWarn: number;
  conc: number;
  effects: Partial<Record<EffectTarget, { emax: number; ec50: number; hill: number }>>;
}

/**
 * Typed view of all register values the engine uses. This is the single place where code
 * refers to register ids; a test checks that every id exists for every profile.
 */
/** Structural: a tidal-volume floor of one dead space or less would leave no alveolar ventilation. */
const DEAD_SPACE_MULTIPLE_MIN = 1;

export function readModelParams(v: Record<string, number>) {
  const r = (id: string) => req(v, id);
  const positive = (id: string): number => {
    const x = r(id);
    if (!(x > 0)) throw new Error(`Parameter ${id} is een deler en moet positief zijn (nu ${x}); pas de casus of het register aan`);
    return x;
  };
  const aboveDeadSpace = (id: string): number => {
    const x = r(id);
    if (!(x > DEAD_SPACE_MULTIPLE_MIN)) throw new Error(`Parameter ${id} moet groter zijn dan ${DEAD_SPACE_MULTIPLE_MIN} (nu ${x}): anders komt het teugvolume onder de dode ruimte`);
    return x;
  };
  const drugs = {} as Record<DrugId, DrugParams>;
  for (const id of DRUG_IDS) {
    const def = DRUGS[id];
    const effects: DrugParams['effects'] = {};
    for (const e of def.effects) {
      effects[e] = { emax: r(`drug.${id}.${e}.emax`), ec50: r(`drug.${id}.${e}.ec50`), hill: r(`drug.${id}.${e}.hill`) };
    }
    const hasPk = id !== 'bicarbonaat';
    drugs[id] = {
      tauOn: def.mode === 'bolus' ? 0 : r(`drug.${id}.tau_on`),
      tauOff: hasPk ? r(`drug.${id}.tau_off`) : 0,
      tauE0: hasPk ? r(`drug.${id}.tau_e0`) : 0,
      doseLow: r(`drug.${id}.dose_low`),
      doseHigh: r(`drug.${id}.dose_high`),
      doseWarn: r(`drug.${id}.dose_warn`),
      conc: id === 'ino' ? 1 : r(`drug.${id}.conc`),
      effects,
    };
  }
  return {
    temp0: r('anthro.temp0'),
    hemo: {
      hr0: r('hemo.hr0'), map0: r('hemo.map0'), sbp0: r('hemo.sbp0'), cvp0: r('hemo.cvp0'), ci0: r('hemo.ci0'),
      lap0: r('hemo.lap0'), mpap0: r('hemo.mpap0'), spap0: r('hemo.spap0'), bvPerKg: r('hemo.bv_per_kg'),
      stressedFraction: r('hemo.stressed_fraction'), msfp0: r('hemo.msfp0'), kRv: r('hemo.k_rv'), kLv: r('hemo.k_lv'),
      betaLv: r('hemo.beta_lv'), betaRv: r('hemo.beta_rv'), betaFailGain: r('hemo.beta_fail_gain'),
      afterloadFloor: r('hemo.afterload_floor'), tSys0: r('hemo.t_sys0'), tauFill: r('hemo.tau_fill'),
      tsysHrExponent: r('hemo.tsys_hr_exponent'), mapFormFactor: r('hemo.map_form_factor'),
      pitTransmission: r('hemo.pit_transmission'), pitSpont: r('hemo.pit_spont'), diaFracMin: r('hemo.dia_frac_min'),
    },
    pulm: { cPul: r('pulm.c_pul'), rvrPul: r('pulm.r_vr_pul'), bloodFraction: r('pulm.blood_fraction') },
    pvr: {
      hpvGain: r('pvr.hpv_gain'), hpvP50: r('pvr.hpv_p50'), hpvN: r('pvr.hpv_n'),
      phSensitivity: r('pvr.ph_sensitivity'), stressGain: r('pvr.stress_gain'),
    },
    baro: {
      gain: r('baro.gain'), aHr: r('baro.a_hr'), aHrDown: r('baro.a_hr_down'), aSvr: r('baro.a_svr'), aV: r('baro.a_v'),
      tauHr: r('baro.tau_hr'), tauSvr: r('baro.tau_svr'), tauV: r('baro.tau_v'), sedDamping: r('baro.sed_damping'),
    },
    rampS: r('dyn.perturbation_ramp_s'),
    o2: {
      hb0: r('o2.hb0'), vo2PerKg: r('o2.vo2_per_kg'), p50: r('o2.p50'), hillN: r('o2.hill_n'), huefner: r('o2.huefner'),
      solubility: r('o2.solubility'), pAtm: r('o2.p_atm'), pH2o: r('o2.p_h2o'), rq: r('o2.rq'), shuntBase: r('o2.shunt_base'),
      erMax: r('o2.er_max'), bohr: r('o2.bohr'), tempVo2Coeff: r('o2.temp_vo2_coeff'),
      congLapThreshold: r('o2.cong_lap_threshold'), congGain: r('o2.cong_gain'), congScale: r('o2.cong_scale'),
      recruitPeep50: r('o2.recruit_peep50'), recruitBaseFraction: r('o2.recruit_base_fraction'),
      atelMaxRecruitable: r('o2.atel_max_recruitable'), atelTauRecruit: r('o2.atel_tau_recruit'),
      atelTauDerecruit: r('o2.atel_tau_derecruit'), physioAtelReduction: r('o2.physio_atel_reduction'), physioTau: r('o2.physio_tau'),
    },
    vent: {
      rr0: r('vent.rr0'), vtPerKg: r('vent.vt_per_kg'), peep0: r('vent.peep0'), fio20: r('vent.fio2_0'),
      compliancePerKg: r('vent.compliance_per_kg'), resistance: r('vent.resistance'), tiFraction: r('vent.ti_fraction'),
    },
    co2: {
      k: r('co2.k'), tau: r('co2.tau'), vdAnatPerKg: r('co2.vd_anat_per_kg'), vdAlvBase: r('co2.vd_alv_base'),
      vdAlvLowflow: r('co2.vd_alv_lowflow'), paco20: r('co2.paco2_0'),
    },
    spont: {
      rr0: r('spont.rr0'), co2Gain: r('spont.co2_gain'), hypoxicThreshold: r('spont.hypoxic_threshold'),
      hypoxicGain: r('spont.hypoxic_gain'), respDepression: r('spont.resp_depression'), rrExponent: r('spont.rr_exponent'),
      driveMin: r('spont.drive_min'),
      // Round 6b-A.3: the rapid shallow pattern below the hypoxic threshold. The scale divides; the floor must keep
      // the tidal volume above the anatomical dead space.
      hypoxicPatternScale: positive('spont.hypoxic_pattern_scale'),
      hypoxicVtFloor: aboveDeadSpace('spont.hypoxic_vt_floor'),
    },
    o2dev: {
      nasalFio2PerLpm: r('o2dev.nasal_fio2_per_lpm'), nasalMaxFio2: r('o2dev.nasal_max_fio2'),
      maskFio2: r('o2dev.mask_fio2'), hfncPeepPerLpm: r('o2dev.hfnc_peep_per_lpm'), pifPerVe: r('o2dev.pif_per_ve'), pifMinLpm: r('o2dev.pif_min_lpm'), hfncVdWashoutMax: r('o2dev.hfnc_vd_washout_max'),
    },
    ab: {
      sbe0: r('ab.sbe0'), pk: r('ab.pk'), sCo2: r('ab.s_co2'), vsHco3Ref: r('ab.vs_hco3_ref'), vsBeta: r('ab.vs_beta'),
      vsFactor: r('ab.vs_factor'), vsPhRef: r('ab.vs_ph_ref'), lactateBeRatio: r('ab.lactate_be_ratio'),
      bicarbVdPerKg: r('ab.bicarb_vd_per_kg'), bicarbTau: r('ab.bicarb_tau'),
    },
    lac: { l0: r('lac.l0'), kClear: r('lac.k_clear'), pMax: r('lac.p_max'), ratioCrit: r('lac.ratio_crit'), ratioWidth: r('lac.ratio_width') },
    renal: { uMax: r('renal.u_max'), map50: r('renal.map50'), width: r('renal.width'), tau: r('renal.tau'), target: r('renal.target') },
    fluid: {
      kristalloid: { fLoss: r('fluid.kristalloid.f_loss'), tau: r('fluid.kristalloid.tau') },
      colloid: { fLoss: r('fluid.colloid.f_loss'), tau: r('fluid.colloid.tau') },
      ery: { fLoss: r('fluid.ery.f_loss'), tau: r('fluid.ery.tau'), hbRisePerMlKg: r('fluid.ery.hb_rise_per_ml_kg') },
      ffp: { fLoss: r('fluid.ffp.f_loss'), tau: r('fluid.ffp.tau') },
      plt: { fLoss: r('fluid.plt.f_loss'), tau: r('fluid.plt.tau') },
      presetMlKg: r('fluid.bolus_preset_ml_per_kg'), maxWarnMlKg: r('fluid.max_warn_ml_per_kg'), modelMaxMlKg: r('fluid.model_max_ml_per_kg'),
    },
    stress: {
      tau: r('stress.tau'), suctionLevel: r('stress.suction_level'), hrGain: r('stress.hr_gain'),
      svrGain: r('stress.svr_gain'), vo2Gain: r('stress.vo2_gain'),
    },
    sed: { stressBlock: r('sed.stress_block'), vo2Reduction: r('sed.vo2_reduction') },
    safety: {
      hrMin: r('safety.hr_min'), hrMax: r('safety.hr_max'), resRelMin: r('safety.res_rel_min'), resRelMax: r('safety.res_rel_max'),
      contractilityMin: r('safety.contractility_min'), contractilityMax: r('safety.contractility_max'),
      vsMinFraction: r('safety.vs_min_fraction'), coFloorRel: r('safety.co_floor_rel'), shuntMax: r('safety.shunt_max'),
      pao2Min: r('safety.pao2_min'), paco2Min: r('safety.paco2_min'), paco2Max: r('safety.paco2_max'),
      phMin: r('safety.ph_min'), phMax: r('safety.ph_max'), lactateMax: r('safety.lactate_max'),
      hbMin: r('safety.hb_min'), hbMax: r('safety.hb_max'),
    },
    ino: { reboundGain: r('drug.ino.rebound_gain'), tauAdapt: r('drug.ino.tau_adapt') },
    monitor: { ppvMax: r('mon.ppv_max') },
    drugs,
    adv: readAdvancedParams(r),
  };
}

export type ModelParams = ReturnType<typeof readModelParams>;
