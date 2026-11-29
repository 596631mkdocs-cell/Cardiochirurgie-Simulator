import { defaultRegister } from '@dsim/parameters';
import type { OrParams } from './sim';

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
