/**
 * OK round 10.1: the forceps, a second instrument next to the needle holder. It has its own pose: the working point
 * (the middle between its two points), the direction towards the hand (turned about the vertical, and tilted up), the
 * turn about its own axis (the plane in which the legs open) and the opening between the points in millimetres. From
 * the pose follow the two points, which is all the physics needs in this subgoal: the forceps moves, opens and closes,
 * and presses the tissue in (in T1 on the cut pad with a table under it, druk.ts). The needle does not feel that yet (10.3b). Sizes come from the register (needles.ts, `forcepsSpec`). Units: mm and degrees.
 */
import { cross, rad, rotateAbout, type Vec3 } from './geometry';

/** Where the forceps is and how far it is open. */
export interface ForcepsPose {
  /** The working point: the middle between the two points. */
  p: Vec3;
  /** Direction towards the hand, turned about the vertical (0° = towards −x, the right of the view; positive towards the viewer). */
  yaw: number;
  /** ...and tilted up from the surface (90° = straight up). */
  pitch: number;
  /** Turn about its own axis: 0° = the legs open level. */
  turn: number;
  /** Distance between the two points (0 = closed). */
  open: number;
}

/** The forceps: the size of a point, the largest opening, the length that is drawn, and where it waits in the scene. */
export interface ForcepsSpec {
  tipWidth: number;
  tipThickness: number;
  maxOpening: number;
  length: number;
  start: ForcepsPose;
  /**
   * Round 10.2 (model values, placeholder, no source): the force above which the needle slips out of the closed forceps;
   * the stiffness of the hand on the needle holder and on the forceps in the double grip (N/mm); the part of the point's
   * width over which the needle must cross the plane of the grasp. An export made before 10.2 does not have them: they
   * come from the register then (`withGrasp` in needles.ts).
   */
  needleHold: number;
  kHolder: number;
  kForceps: number;
  crossShare: number;
  /** Round 10.3 (model limit, placeholder, no source): pressing on the tissue with more than this force is too hard (N). */
  pressLimit: number;
  /** ...and how much the underside of a point rises over its half width, as a share of its depth (druk.ts, A359). */
  tipRise: number;
}

/** How fast the forceps opens and closes (mm/s between the points): a choice for the desktop controls, not a clinical value. */
export const FORCEPS_SPEED = 30;

/** Scene layout: where the forceps waits, on the right of the view and above the tissue (mm, °). */
const START_PAD: Omit<ForcepsPose, 'open'> = { p: [-9, 5, 5], yaw: 35, pitch: 50, turn: 0 };
const START_VALVE: Omit<ForcepsPose, 'open'> = { p: [-12, 6, -8], yaw: 35, pitch: 55, turn: 0 };

/** The waiting pose for a task, fully open. */
export function forcepsStart(task: 'T0' | 'T1' | 'MA', maxOpening: number): ForcepsPose {
  const s = task === 'MA' ? START_VALVE : START_PAD;
  return { p: [s.p[0], s.p[1], s.p[2]], yaw: s.yaw, pitch: s.pitch, turn: s.turn, open: maxOpening };
}

export const copyPose = (f: ForcepsPose): ForcepsPose => ({ p: [f.p[0], f.p[1], f.p[2]], yaw: f.yaw, pitch: f.pitch, turn: f.turn, open: f.open });

/**
 * The forceps in space: `a` is the unit direction from the points towards the hand, `o` the unit direction in which the
 * legs open (perpendicular to `a`; level when the turn is 0).
 */
export function forcepsAxis(pose: Pick<ForcepsPose, 'yaw' | 'pitch' | 'turn'>): { a: Vec3; o: Vec3 } {
  const y = rad(pose.yaw);
  const t = rad(pose.pitch);
  const h: Vec3 = [-Math.cos(y), 0, -Math.sin(y)];
  const a: Vec3 = [Math.cos(t) * h[0], Math.sin(t), Math.cos(t) * h[2]];
  // Level and perpendicular to the direction of the hand; also defined when the forceps stands straight up.
  const level = cross([0, 1, 0], h);
  return { a, o: rotateAbout(level, a, pose.turn) };
}

/** The two points of the forceps: the opening apart, the working point in the middle, perpendicular to the forceps. */
export function forcepsTips(pose: ForcepsPose): [Vec3, Vec3] {
  const { o } = forcepsAxis(pose);
  const h = pose.open / 2;
  return [
    [pose.p[0] - o[0] * h, pose.p[1] - o[1] * h, pose.p[2] - o[2] * h],
    [pose.p[0] + o[0] * h, pose.p[1] + o[1] * h, pose.p[2] + o[2] * h],
  ];
}

/** The opening one frame later: towards the target at a fixed speed, never past it. */
export function stepOpening(open: number, target: number, dt: number, speed = FORCEPS_SPEED): number {
  const step = speed * Math.max(0, dt);
  return target > open ? Math.min(target, open + step) : Math.max(target, open - step);
}

/**
 * The hand on the forceps for the desktop: where it is, and whether it is opening or closing. `toggle` turns round (also
 * half way); `step` moves the opening one frame on and gives the pose for the physics.
 */
export class ForcepsHand {
  readonly spec: ForcepsSpec;
  pose: ForcepsPose;
  /** The opening the hand is going to: fully open or closed. */
  target: number;

  constructor(spec: ForcepsSpec, pose: ForcepsPose = spec.start) {
    this.spec = spec;
    this.pose = copyPose(pose);
    this.target = pose.open > 0 ? spec.maxOpening : 0;
  }

  /** Close if it is open or opening, open if it is closed or closing. */
  toggle() {
    this.target = this.target > 0 ? 0 : this.spec.maxOpening;
  }

  get closing(): boolean {
    return this.target === 0;
  }

  step(dt: number): ForcepsPose {
    this.pose.open = stepOpening(this.pose.open, this.target, dt);
    return copyPose(this.pose);
  }
}
