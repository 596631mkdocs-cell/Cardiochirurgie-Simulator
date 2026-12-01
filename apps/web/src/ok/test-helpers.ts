/**
 * Shared fixtures for the OK-simulator tests. The mechanism tests use this fixed parameter set (the register
 * placeholders of round 7), so that the expected numbers in the tests stay readable when experts change the register.
 * `ronde7.test.ts` also runs the textbook stitch with the register values themselves.
 */
import { OrSim, type OrParams, type Vec3 } from './sim';

export const P: OrParams = {
  needleRadius: 4, needleArc: 135, thickness: 4, biteTarget: 3.5, spacingTarget: 4, tolerance: 1.5, entryAngleIdeal: 80,
  noiseFloorS: 1, submoveSpeed: 8, t0Targets: 3, t1Stitches: 1, minBite: 1.5, minDepth: 1.5, sameHole: 1, shaftContact: 0.3,
  indentK1: 0.8, indentK2: 0.5, punctureForce: 0.6, exitFactor: 0.8, skidAngle: 25, cuttingForce: 0.3, frictionPerMm: 0.03,
  lateralK: 1.5, tearForce: 3.5, blanchForce: 1, threadDrag: 0.3, threadRate: 0.01, holeFriction: 0.3, cutThroughForce: 3.5,
  cutStep: 1, pullLength: 20, tentSigma: 1.5, tipZoneDeg: 12, cutTowardWoundDeg: 60,
};

export const FRAME = 1 / 60;

/** A sim past its noise-floor measurement, with the needle parked high above the pad. */
export function ready(task: 'T0' | 'T1' = 'T1', p: OrParams = P, park: Vec3 = [0, 8, 6], theta = 270): OrSim {
  const s = new OrSim(p, task);
  for (let i = 0; i < Math.ceil(p.noiseFloorS * 60) + 20; i++) s.update(FRAME, park, theta);
  return s;
}

/** Drive the needle from one pose to another in small steps (rotation about a centre, plus an optional translation). */
export function bite(sim: OrSim, c: Vec3, from: number, to: number, translate: Vec3 = [0, 0, 0], steps = 200, dt = FRAME) {
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    sim.update(dt, [c[0] + translate[0] * f, c[1] + translate[1] * f, c[2] + translate[2] * f], from + (to - from) * f);
  }
}

/** Move the needle centre in a straight line at a fixed rotation, at a given speed (mm/s). */
export function move(sim: OrSim, from: Vec3, to: Vec3, theta: number, speed: number, dt = 1 / 240) {
  const len = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const steps = Math.max(1, Math.ceil(len / (speed * dt)));
  for (let i = 1; i <= steps; i++) {
    const f = i / steps;
    sim.update(dt, [from[0] + (to[0] - from[0]) * f, from[1] + (to[1] - from[1]) * f, from[2] + (to[2] - from[2]) * f], theta);
  }
}

/** Values of the metrics by id. */
export const metricValues = (s: OrSim) => Object.fromEntries(s.metrics().map((m) => [m.id, m.value]));
