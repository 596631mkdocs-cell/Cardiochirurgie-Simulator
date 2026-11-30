/**
 * Register values for the L4 (bleeding, coagulation, haemodilution) and L5 (tamponade, rhythm,
 * ischaemia, arrest and resuscitation, devices) extensions of run 2. All numbers come from the
 * register; sources (ERC 2025, EACTS/EACTAIC PBM 2024, builder assumptions) are recorded there.
 */
export function readAdvancedParams(r: (id: string) => number) {
  // Review R6b-A.1 (B1): a register value that the engine divides by must be positive. A scenario override may lie
  // outside the register range (pathology), but zero or a negative divisor gives NaN or infinite pressures; refuse it
  // at the start, with the id, so the author can correct the case.
  const divisor = (id: string): number => {
    const v = r(id);
    if (!(v > 0)) throw new Error(`Parameter ${id} is een deler en moet positief zijn (nu ${v}); pas de casus of het register aan`);
    return v;
  };
  return {
    bleed: { medMaxMlKgH: r('bleed.med_max_ml_kg_h'), pressureDriveCap: r('bleed.pressure_drive_cap') },
    coag: {
      fibAdequate: r('coag.fib_adequate'), fibStart: r('coag.fib_start'), fibCrit: r('coag.fib_crit'), pltAdequate: r('coag.plt_adequate'), pltStart: r('coag.plt_start'), pltCrit: r('coag.plt_crit'),
      factorAdequate: r('coag.factor_adequate'), factorMax: r('coag.factor_max'), tempLossPerC: r('coag.temp_loss_per_c'),
      factorCrit: r('coag.factor_crit'), wHeparin: r('coag.w_heparin'), wFib: r('coag.w_fib'), wPlt: r('coag.w_plt'), wFactor: r('coag.w_factor'),
      protamineFullMgKg: r('coag.protamine_full_mg_kg'), fibRisePerMgKg: r('coag.fib_rise_per_mg_kg'), pccFactorPerUKg: r('coag.pcc_factor_per_u_kg'),
      txaEmax: r('coag.txa_emax'), txaFullMgKg: r('coag.txa_full_mg_kg'), txaTau: r('coag.txa_tau_s'), deficitCap: r('coag.deficit_cap'),
    },
    blood: { rbcHb: r('blood.rbc_hb'), ffpFib: r('blood.ffp_fib'), ffpFactor: r('blood.ffp_factor'), pltConc: r('blood.plt_conc') },
    peri: { p0: r('peri.p0'), vrefMlKg: r('peri.vref_ml_kg'), stripGain: r('peri.drain_strip_gain'), stripTau: r('peri.drain_strip_tau_s'), evacTau: r('peri.evac_tau_s') },
    surgery: { reexplS: r('reexpl.duration_s'), reexplOpenS: r('reexpl.open_s'), resternotomyS: r('resternotomy.duration_s'), controlFraction: r('reexpl.control_fraction') },
    // Round 6: active cooling or warming has its own time (it used to borrow the duration of a re-exploration).
    temp: { targetRampS: r('temp.target_ramp_s'), passiveRewarmCPerH: divisor('temp.passive_rewarm_c_per_h') },
    rhythm: {
      afIrregularity: r('rhythm.af_irregularity'), energyAdequateFraction: r('rhythm.energy_adequate_fraction'), lowEnergyFactor: r('rhythm.low_energy_factor'), shockSuccessMax: r('rhythm.shock_success_max'), shockIschLoss: r('rhythm.shock_ischemia_loss'), shockMinJAdult: r('rhythm.shock_min_j_adult'), vtVfHazard: r('rhythm.vt_vf_hazard_per_min'),
      atrialKick: r('rhythm.atrial_kick'), avbEscape: r('rhythm.avb_escape_rate'), dddUpper: r('rhythm.ddd_upper_rate'), vtSvFactor: r('rhythm.vt_sv_factor'),
      afCv: r('rhythm.af_cv_success'), vtCv: r('rhythm.vt_cv_success'), vfP0: r('rhythm.vf_shock_p0'), vfDecayMin: r('rhythm.vf_shock_decay_min'),
      amioShockBonus: r('rhythm.amio_shock_bonus'), unsyncVfRisk: r('rhythm.unsync_vf_risk'), amioRate: r('rhythm.amio_rate_reduction'),
      amioConvPerMin: r('rhythm.amio_conversion_per_min'), jetCoolPerC: r('rhythm.jet_cooling_per_c'), shockJPerKg: r('rhythm.shock_j_per_kg'),
      peaRate: r('rhythm.pea_rate'), dddTarpMs: divisor('pacing.ddd_tarp_ms'), afDeficitRefRate: divisor('rhythm.af_deficit_ref_rate'), afDeficitMin: r('rhythm.af_deficit_min'), afDeficitMax: r('rhythm.af_deficit_max'), afDeficitExponent: r('rhythm.af_deficit_exponent'),
    },
    isch: {
      cppRelCrit: r('isch.cpp_rel_crit'), cppRelFloor: r('isch.cpp_rel_floor'), phCrit: r('isch.ph_crit'), phFloor: r('isch.ph_floor'), acidosisLoss: r('isch.acidosis_contractility_loss'), sao2Crit: r('isch.sao2_crit'), sao2Floor: r('isch.sao2_floor'), rvRatioCrit: r('isch.rv_ratio_crit'), rvRatioWidth: r('isch.rv_ratio_width'), tauOn: r('isch.tau_on'), tauOff: r('isch.tau_off'),
      contractilityLoss: r('isch.contractility_loss'), hrLoss: r('isch.hr_loss'), arrestThreshold: r('isch.arrest_threshold'), noOutputRel: r('isch.no_output_rel'), onset: r('isch.onset'), arrestHazard: r('isch.arrest_hazard_per_min'), arrestHoldS: r('isch.arrest_hold_s'),
    },
    arrest: {
      cprCoRel: r('arrest.cpr_co_rel'), internalCoRel: r('arrest.internal_co_rel'), checkS: r('arrest.check_interval_s'), roscIschMax: r('arrest.rosc_isch_max'),
      roscMapRel: r('arrest.rosc_map_rel'), cprPpGain: r('arrest.cpr_pp_gain'), cprPpOffset: r('arrest.cpr_pp_offset_mmhg'), lowFillPPeri: r('arrest.lowfill_ppericard'), noFlowRel: r('arrest.no_flow_rel'), captureIschMax: r('pacing.capture_isch_max'), renewalFlowRel: r('co2.renewal_flow_rel'), renewalMin: r('co2.renewal_min'), apneaFio2Floor: r('vent.apnea_fio2_floor'), apneaFio2Tau: r('vent.apnea_fio2_tau_s'), lactateMmolH: r('arrest.lactate_mmol_h'), noFlowDeathS: r('arrest.noflow_death_s'), maxS: r('arrest.max_duration_s'), stun: r('arrest.stunning'),
      stunTau: r('arrest.stunning_tau_s'), adrenalineBolusEquiv: r('arrest.adrenaline_bolus_equiv'),
      perfusionIndexRel: r('arrest.perfusion_index_rel'), cprPpSystemicToPa: divisor('arrest.cpr_pp_systemic_to_pa'), cprBagRr: r('arrest.cpr_bag_rr'),
      lowFillCvpDrop: r('arrest.lowfill_cvp_drop_mmhg'), childBradyHr: r('arrest.child_brady_hr'), apneaDefaultS: r('vent.apnea_default_s'),
    },
    devices: { ecmoFlowMlKgMin: r('ecmo.flow_target_ml_kg_min'), defibAdultJMax: r('defib.adult_j_max'), defibAdultJDefault: r('defib.adult_j_default'), ecmoSetupS: r('ecmo.setup_s'), ecprSetupS: r('ecmo.ecpr_setup_s'), ecmoTau: r('ecmo.ramp_tau_s'), iabpAfterload: r('iabp.afterload_reduction'), iabpCpp: r('iabp.cpp_gain'), ecmoCvpDrain: r('ecmo.cvp_drain_fraction'), ecmoOffLpm: r('ecmo.off_flow_lpm') },
    paralysis: { stressBlock: r('par.stress_block'), vo2Reduction: r('par.vo2_reduction'), apneaThreshold: r('par.apnea_threshold') },
  };
}
export type AdvancedParams = ReturnType<typeof readAdvancedParams>;
