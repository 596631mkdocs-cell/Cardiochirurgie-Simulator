/**
 * OK round 9: the needle holder. The jaws hold the needle at a point of its curve (the load position, as a fraction of
 * the arc from the swage to the tip) and at an angle (the load angle: 90° is the needle perpendicular to the jaws, as
 * the procedure card of the basic stitch prescribes). From the needle pose and the grip follow:
 * - the jaws: a box from the needle back along the holder, which must stay out of the tissue;
 * - the axis the wrist turns about: parallel to the holder, through the centre of the needle's curve (assumption A164:
 *   the forearm is lined up with the needle's centre). Loaded perpendicular, that axis is the needle's own axis and
 *   the needle follows its curve; loaded obliquely it is not, and the same wrist motion tilts the needle plane;
 * - where a grasp is possible (on the part of the needle out of the tissue, not on the point).
 * The holder comes from the side where it rises towards the hand (or lies level); that side is chosen while the needle
 * is free and kept while it is in the tissue.
 */
import { add, angleOnNeedle, dot, frameAngles, needleFrame, needlePoint, needleTangent, rad, rotateAbout, scale, sub, unit, type Vec3 } from './geometry';
import type { OrParams, OrSim } from './sim';

/** Where and how the jaws hold the needle. `side` is which side of the needle plane the holder is on (+1 or −1). */
export interface Grip {
  at: number;
  angle: number;
  side?: 1 | -1;
}

/** The needle holder: jaws (mm), the shaft behind them, how deep the jaws may press, the part of the point that must not
 * be grasped, and the standard load. */
export interface HolderSpec {
  jawWidth: number;
  jawThickness: number;
  jawLength: number;
  shaft: number;
  contact: number;
  pointGuard: number;
  grip: Grip;
}

export interface NeedlePose {
  c: Vec3;
  theta: number;
  yaw: number;
  roll: number;
}

/** Radius (mm) and arc (°) of the needle. */
export interface NeedleGeom {
  r: number;
  arc: number;
}

/** Structural: a tie in which side the holder rises towards (mm of height per mm of shaft). */
const SIDE_TIE = 1e-9;
/** Steps when searching the needle for a place to grasp (fraction of the arc). */
const GRASP_STEP = 0.01;

/** Angle on the needle where the jaws hold it. */
export function gripPhi(theta: number, g: NeedleGeom, at: number): number {
  return theta - g.arc * (1 - at);
}

/**
 * The jaws in space: the grip point P on the needle, the needle's direction there (w, towards the tip), the direction
 * to the centre (rho), the needle plane's normal n, the holder's direction towards the hand (a) and the axis the
 * wrist turns about (u, through the centre; a positive turn moves the tip forward when loaded perpendicular).
 */
export function holderAxis(pose: NeedlePose, g: NeedleGeom, grip: Grip) {
  const f = needleFrame(pose.yaw, pose.roll);
  const phi = gripPhi(pose.theta, g, grip.at);
  const P = needlePoint(pose.c, g.r, phi, f);
  const w = needleTangent(phi, f);
  const rho = unit(sub(pose.c, P));
  const d = rad(90 - grip.angle);
  // The holder towards the hand for side s: −s·n tilted towards the tip by the load angle.
  const along = (s: 1 | -1): Vec3 => add(scale(f.n, -s * Math.cos(d)), scale(w, Math.sin(d)));
  let side = grip.side;
  if (side === undefined) side = along(1)[1] >= along(-1)[1] - SIDE_TIE ? 1 : -1;
  const a = along(side);
  const u = scale(a, -side);
  return { P, w, rho, n: f.n, a, u, side, frame: f };
}

/** The side of the needle plane from which the holder rises towards the hand (or lies level) at this pose. */
export function risingSide(pose: NeedlePose, g: NeedleGeom, grip: Grip): 1 | -1 {
  return holderAxis(pose, g, { at: grip.at, angle: grip.angle }).side;
}

/** Lowest point of the jaws (y < 0 is in the tissue), and where it is. */
export function jawLowest(pose: NeedlePose, g: NeedleGeom, grip: Grip, h: Pick<HolderSpec, 'jawWidth' | 'jawThickness' | 'jawLength'>): { y: number; at: Vec3 } {
  const { P, w, rho, a } = holderAxis(pose, g, grip);
  const wa = unit(sub(w, scale(a, dot(w, a))));
  let best: { y: number; at: Vec3 } = { y: Infinity, at: P };
  for (const t of [0, h.jawLength]) {
    for (const i of [-1, 1]) {
      for (const j of [-1, 1]) {
        const q = add(add(add(P, scale(a, t)), scale(wa, (i * h.jawWidth) / 2)), scale(rho, (j * h.jawThickness) / 2));
        if (q[1] < best.y) best = { y: q[1], at: q };
      }
    }
  }
  return best;
}

/** Pose of a needle with centre c, plane normal n and the tip at `tip`; theta is taken nearest `thetaNear`. */
export function poseFrom(c: Vec3, n: Vec3, tip: Vec3, thetaNear: number, yawNear: number): NeedlePose {
  const fa = frameAngles(n);
  const yaw = fa.yaw + 360 * Math.round((yawNear - fa.yaw) / 360);
  const f = needleFrame(yaw, fa.roll);
  const th = angleOnNeedle(tip, c, f);
  return { c: [c[0], c[1], c[2]], theta: th + 360 * Math.round((thetaNear - th) / 360), yaw, roll: fa.roll };
}

/** The wrist turns the needle by delta (°) about the axis parallel to the holder through the needle's centre. */
export function pronate(pose: NeedlePose, g: NeedleGeom, grip: Grip, delta: number): NeedlePose {
  const { u, frame } = holderAxis(pose, g, grip);
  if (Math.abs(grip.angle - 90) < 1e-12) return { c: [...pose.c] as Vec3, theta: pose.theta + delta, yaw: pose.yaw, roll: pose.roll };
  const tip = needlePoint(pose.c, g.r, pose.theta, frame);
  const tip2 = add(pose.c, rotateAbout(sub(tip, pose.c), u, delta));
  return poseFrom(pose.c, rotateAbout(frame.n, u, delta), tip2, pose.theta + delta, pose.yaw);
}

/** The forearm's axis for this pose: through the needle's centre, along the holder (for the arm-motion metric). */
export function armAxis(pose: NeedlePose, g: NeedleGeom, grip: Grip): { c: Vec3; u: Vec3 } {
  return { c: [...pose.c] as Vec3, u: holderAxis(pose, g, grip).u };
}

/** Can the jaws grasp the needle here: not past the swage, not on the point, the jaws out of the tissue. */
export function graspCheck(pose: NeedlePose, g: NeedleGeom, grip: Grip, h: HolderSpec, length: number): { ok: boolean; reason: string | null; side: 1 | -1 } {
  const side = risingSide(pose, g, grip);
  if (grip.at * length < h.jawWidth / 2) return { ok: false, reason: 'achter het einde van de naald, bij de draad', side };
  if ((1 - grip.at) * length - h.jawWidth / 2 < h.pointGuard) return { ok: false, reason: 'op de punt (die wordt dan bot)', side };
  if (jawLowest(pose, g, { ...grip, side }, h).y <= 0) return { ok: false, reason: 'dat deel van de naald zit in het weefsel', side };
  return { ok: true, reason: null, side };
}

/**
 * The place to grasp where the jaws are most free of the tissue, within [lo, hi] (fractions of the arc from the swage),
 * or null if there is none.
 */
export function bestGrasp(pose: NeedlePose, g: NeedleGeom, angle: number, h: HolderSpec, length: number, lo = 0, hi = 1): number | null {
  let best: { at: number; y: number } | null = null;
  for (let at = Math.max(0, lo); at <= Math.min(1, hi) + 1e-9; at += GRASP_STEP) {
    const ok = graspCheck(pose, g, { at, angle }, h, length);
    if (!ok.ok) continue;
    const y = jawLowest(pose, g, { at, angle, side: ok.side }, h).y;
    if (!best || y > best.y) best = { at, y };
  }
  return best ? best.at : null;
}

/** The textbook bite on the pad with this needle: centre above x on the wound, the deepest point `depth` below. */
export function padBite(p: Pick<OrParams, 'needleRadius'>, x: number, depth: number): { c: Vec3; phiE: number; phiX: number } {
  const r = p.needleRadius;
  const h = r - depth;
  const s = Math.asin(Math.max(-1, Math.min(1, h / r))) * (180 / Math.PI);
  return { c: [x, h, 0], phiE: 180 + s, phiX: 360 - s };
}

/** What a driver needs: the physics, a step, letting go and grasping (OrSim itself, or the annulus task around it). */
export interface Driven {
  update(dt: number, c: Vec3, theta: number, yaw?: number, roll?: number): void;
  release(): boolean;
  grasp(at: number, angle: number): boolean;
}

function simOf(d: Driven): OrSim {
  return ((d as { sim?: OrSim }).sim ?? d) as OrSim;
}

/** Fraction of the arc behind the tip at which a point of the circle lies (0 = the tip). */
function behindFraction(sim: OrSim, q: Vec3): number {
  const phi = angleOnNeedle(q, sim.c, sim.frame);
  return ((((sim.theta - phi) % 360) + 360) % 360) / sim.p.needleArc;
}

/**
 * The ideal motion with a needle holder: turn about a fixed centre in steps of `step` degrees; when the jaws would press
 * into the tissue, let go and grasp where the needle is most free, behind the entry before the tip is out and between
 * the exit and the point after it. For tests, the probe script and the end-to-end hooks.
 */
export function driveIdeal(d: Driven, plan: { c: Vec3; yaw: number; roll: number }, from: number, to: number, dt: number, step = 1) {
  const sim = simOf(d);
  const n = Math.max(1, Math.ceil(Math.abs(to - from) / step));
  for (let i = 0; i <= n; i++) {
    const theta = from + ((to - from) * i) / n;
    const h = sim.opts.holder;
    if (h && sim.grip && sim.inTissue) {
      const g = { r: sim.p.needleRadius, arc: sim.p.needleArc };
      const next = { c: plan.c, theta, yaw: plan.yaw, roll: plan.roll };
      if (jawLowest(next, g, sim.grip, h).y < -h.contact / 2) {
        const angle = sim.grip.angle;
        const s = sim.current;
        let lo = 0;
        let hi = 1;
        if (s?.exit) lo = 1 - behindFraction(sim, s.exit);
        else if (s) hi = 1 - behindFraction(sim, s.entry);
        if (d.release()) {
          const pose = { c: [...sim.c] as Vec3, theta: sim.theta, yaw: sim.yaw, roll: sim.roll };
          const at = bestGrasp(pose, g, angle, h, sim.needleLength(), lo, hi) ?? bestGrasp(pose, g, angle, h, sim.needleLength());
          if (at !== null) d.grasp(at, angle);
        }
      }
    }
    d.update(dt, plan.c, theta, plan.yaw, plan.roll);
  }
}
