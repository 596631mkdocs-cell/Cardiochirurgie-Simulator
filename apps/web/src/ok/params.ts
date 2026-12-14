import { defaultRegister } from '@dsim/parameters';
import type { KussenParams } from './kussen';
import type { LekParams } from './lek';
import type { OrParams } from './sim';
import type { WondIds, WondParams } from './wond';

/** Register id per OK parameter (all placeholders, see packages/parameters/data/or.json). */
export const OR_PARAM_IDS: Record<keyof OrParams, string> = {
  needleRadius: 'or.needle_radius_mm',
  needleArc: 'or.needle_arc_deg',
  thickness: 'or.tissue_thickness_mm',
  biteTarget: 'or.bite_target_mm',
  spacingTarget: 'or.spacing_target_mm',
  tolerance: 'or.target_tolerance_mm',
  entryAngleIdeal: 'or.entry_angle_ideal_deg',
  noiseFloorS: 'or.noise_floor_s',
  submoveSpeed: 'or.submove_speed_mm_s',
  t0Targets: 'or.t0_targets',
  t1Stitches: 'or.t1_stitches',
  minBite: 'or.min_bite_mm',
  minDepth: 'or.min_depth_mm',
  sameHole: 'or.same_hole_mm',
  shaftContact: 'or.shaft_contact_mm',
  indentK1: 'or.indent_k1_n_mm',
  indentK2: 'or.indent_k2_n_mm2',
  punctureForce: 'or.puncture_force_n',
  exitFactor: 'or.exit_puncture_factor',
  skidAngle: 'or.skid_angle_deg',
  cuttingForce: 'or.cutting_force_n',
  frictionPerMm: 'or.friction_n_per_mm',
  lateralK: 'or.lateral_k_n_mm',
  tearForce: 'or.tear_force_n',
  blanchForce: 'or.blanch_force_n',
  threadDrag: 'or.thread_drag_n',
  threadRate: 'or.thread_rate_n_per_mm_s',
  holeFriction: 'or.thread_hole_friction',
  cutThroughForce: 'or.cut_through_force_n',
  cutStep: 'or.cut_through_step_mm',
  pullLength: 'or.pull_length_mm',
  tentSigma: 'or.tent_sigma_mm',
  tipZoneDeg: 'or.tip_zone_deg',
  cutTowardWoundDeg: 'or.cut_toward_wound_deg',
};

/** OK parameters from the register. */
export function orParams(): OrParams {
  const reg = defaultRegister();
  const out = {} as OrParams;
  for (const [key, id] of Object.entries(OR_PARAM_IDS) as [keyof OrParams, string][]) {
    const e = reg.byId.get(id)?.[0];
    if (!e) throw new Error(`Parameter ontbreekt in het register: ${id}`);
    out[key] = e.value;
  }
  return out;
}

/** Round 11.1: register id per value of the pad and the fixed step (all placeholders). */
export const KUSSEN_IDS: Record<Exclude<keyof KussenParams, 'uniform' | 'interpolate'>, string> = {
  stepsPerS: 'or.stap_per_s',
  maxSteps: 'or.stap_plafond',
  young: 'or.kussen_e_n_mm2',
  poisson: 'or.kussen_nu',
  holdDepth: 'or.kussen_houddiepte_mm',
  cellT1: 'or.kussen_cel_t1_mm',
  cellT0: 'or.kussen_cel_t0_mm',
  cellMaxPerWidth: 'or.kussen_cel_max_per_breedte',
  marginSigma: 'or.kussen_marge_sigma',
  coarseCells: 'or.kussen_grove_cellen',
  padW: 'or.kussen_breedte_mm',
  padD: 'or.kussen_diepte_mm',
  topLayer: 'or.kussen_toplaag_mm',
  workT1X: 'or.kussen_werk_t1_x_mm',
  workT1Z: 'or.kussen_werk_t1_z_mm',
  lattice: 'or.kussen_rooster_mm',
  minVolume: 'or.kussen_min_volume',
};

/** Round 11.1: the pad and the fixed step from the register. */
export function kussenParams(): KussenParams {
  const reg = defaultRegister();
  const out = {} as KussenParams;
  for (const [key, id] of Object.entries(KUSSEN_IDS) as [keyof typeof KUSSEN_IDS, string][]) {
    const e = reg.byId.get(id)?.[0];
    if (!e) throw new Error(`Parameter ontbreekt in het register: ${id}`);
    out[key] = e.value;
  }
  return out;
}

/** Round 11.2a: register id per value of the wound and the grasp (all placeholders). */
export const WOND_IDS: WondIds = {
  length: 'or.wond_lengte_mm',
  depth: 'or.wond_diepte_mm',
  free: 'or.wond_los_mm',
  graspSigma: 'or.greep_sigma_mm',
  graspBite: 'or.greep_hap_mm',
  graspDepth: 'or.greep_diepte_mm',
  holdForce: 'or.greep_houdkracht_n',
  maxAngle: 'or.greep_max_hoek_deg',
  contactReach: 'or.wond_contact_mm',
  stripAlong: 'or.wond_strook_langs_mm',
  stripInto: 'or.wond_strook_dwars_mm',
  stripAcross: 'or.wond_strook_over_mm',
  tableSlack: 'or.wond_tafel_speling_mm',
  maxVolume: 'or.greep_max_volume',
  terugRondes: 'or.wond_terug_rondes',
  helling: 'or.wond_helling_mm',
};

/** Round 11.2a: the wound and the grasp from the register. */
export function wondParams(): WondParams {
  const reg = defaultRegister();
  const out = {} as WondParams;
  for (const [key, id] of Object.entries(WOND_IDS) as [keyof WondParams, string][]) {
    const e = reg.byId.get(id)?.[0];
    if (!e) throw new Error(`Parameter ontbreekt in het register: ${id}`);
    out[key] = e.value;
  }
  return out;
}

/** Round 11.3: register id per value of the pressure test (all placeholders, own model choices). */
export const LEK_IDS: Record<keyof LekParams, string> = {
  terugveer: 'or.gat_terugveer',
  rekDrempel: 'or.gat_rek_drempel',
  rekBlijvend: 'or.gat_rek_blijvend',
  proefdruk: 'or.drukproef_druk_mmhg',
  viscositeit: 'or.drukproef_viscositeit',
  dichtheid: 'or.drukproef_dichtheid',
};

/** Round 11.3: the pressure test from the register. */
export function lekParams(): LekParams {
  const reg = defaultRegister();
  const out = {} as LekParams;
  for (const [key, id] of Object.entries(LEK_IDS) as [keyof LekParams, string][]) {
    const e = reg.byId.get(id)?.[0];
    if (!e) throw new Error(`Parameter ontbreekt in het register: ${id}`);
    out[key] = e.value;
  }
  return out;
}
