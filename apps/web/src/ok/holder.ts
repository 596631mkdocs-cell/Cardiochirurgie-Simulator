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
/** Structural: how far inside the two ends of the graspable part the search stays (fraction of the arc; rounding). */
const GRASP_EDGE = 1e-9;
/** Structural: two corners of the jaws whose heights differ by less than this along the whole needle never cross (mm). */
const SAME_HEIGHT = 1e-12;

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

type JawBox = Pick<HolderSpec, 'jawWidth' | 'jawThickness' | 'jawLength'>;

/** The eight corners of the jaws (a box from the needle back along the holder), always in the same order. */
function jawCorners(pose: NeedlePose, g: NeedleGeom, grip: Grip, h: JawBox): Vec3[] {
  const { P, w, rho, a } = holderAxis(pose, g, grip);
  const wa = unit(sub(w, scale(a, dot(w, a))));
  const out: Vec3[] = [];
  for (const t of [0, h.jawLength]) {
    for (const i of [-1, 1]) {
      for (const j of [-1, 1]) out.push(add(add(add(P, scale(a, t)), scale(wa, (i * h.jawWidth) / 2)), scale(rho, (j * h.jawThickness) / 2)));
    }
  }
  return out;
}

/** The height of a point above the tissue (mm; below 0: in it). On the pad as it is, its y. */
export type Hoogte = (q: Vec3) => number;
const flat: Hoogte = (q) => q[1];

/**
 * Lowest point of the jaws (y < 0 is in the tissue), and where it is. Round 11.2b: `height` says how high a point is above
 * the tissue (on a held edge not its y in the frame of the needle; tweede tegenlezing T2).
 */
export function jawLowest(pose: NeedlePose, g: NeedleGeom, grip: Grip, h: JawBox, height: Hoogte = flat): { y: number; at: Vec3 } {
  let best: { y: number; at: Vec3 } = { y: Infinity, at: pose.c };
  for (const q of jawCorners(pose, g, grip, h)) {
    const y = height(q);
    if (y < best.y) best = { y, at: q };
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
export function graspCheck(pose: NeedlePose, g: NeedleGeom, grip: Grip, h: HolderSpec, length: number, height: Hoogte = flat): { ok: boolean; reason: string | null; side: 1 | -1 } {
  const side = risingSide(pose, g, grip);
  if (grip.at * length < h.jawWidth / 2) return { ok: false, reason: 'achter het einde van de naald, bij de draad', side };
  if ((1 - grip.at) * length - h.jawWidth / 2 < h.pointGuard) return { ok: false, reason: 'op de punt (die wordt dan bot)', side };
  if (jawLowest(pose, g, { ...grip, side }, h, height).y <= 0) return { ok: false, reason: 'dat deel van de naald zit in het weefsel', side };
  return { ok: true, reason: null, side };
}

/**
 * The place to grasp where the jaws are most free of the tissue, within [lo, hi] (fractions of the arc from the swage),
 * or null if there is none.
 *
 * Review R10.0 (B3): exact, not on a grid of whole percents (which stepped over a valid place between 5 and 6 %). With
 * the grip moving along the needle, each corner of the jaws moves on a circle, so its height is K + A·cos x + B·sin x in
 * the angle x along the needle. The lowest corner is highest at an end of the allowed part, at the top of one corner's
 * curve, or where two corners are level; those places are all tried with the same check the instrument uses for a grasp
 * (`graspCheck`), so "there is a place" and "the instrument accepts it" cannot disagree. Round 11.2b: on a held edge the
 * places are found with the heights in the frame of the needle and checked with `height`; a place may then be missed,
 * never accepted wrongly.
 */
export function bestGrasp(pose: NeedlePose, g: NeedleGeom, angle: number, h: HolderSpec, length: number, lo = 0, hi = 1, height: Hoogte = flat): number | null {
  // Not past the swage and not on the point (the two length conditions of `graspCheck`), a hair inside for rounding.
  const from = Math.max(0, lo, h.jawWidth / 2 / length + GRASP_EDGE);
  const to = Math.min(1, hi, 1 - (h.pointGuard + h.jawWidth / 2) / length - GRASP_EDGE);
  if (!(from <= to)) return null;
  const side = risingSide(pose, g, { at: from, angle });
  const heights = (at: number) => jawCorners(pose, g, { at, angle, side }, h).map((q) => q[1]);
  // Three samples a quarter turn apart give each corner's K, A and B (x = 0 at `from`).
  const quarter = 90 / g.arc;
  const y0 = heights(from);
  const y1 = heights(from + quarter);
  const y2 = heights(from + 2 * quarter);
  const curves = y0.map((v, k) => {
    const K = (v + (y2[k] as number)) / 2;
    return { K, A: (v - (y2[k] as number)) / 2, B: (y1[k] as number) - K };
  });
  const span = rad(g.arc * (to - from));
  const xs: number[] = [0, span];
  const TURN = 2 * Math.PI;
  const add = (x: number) => {
    const t = ((x % TURN) + TURN) % TURN;
    if (t <= span) xs.push(t);
  };
  curves.forEach((c, k) => {
    add(Math.atan2(c.B, c.A));
    for (const d of curves.slice(k + 1)) {
      const dA = c.A - d.A;
      const dB = c.B - d.B;
      const m = Math.hypot(dA, dB);
      const dK = c.K - d.K;
      if (m <= SAME_HEIGHT || Math.abs(dK) > m) continue;
      const mid = Math.atan2(dB, dA);
      const off = Math.acos(-dK / m);
      add(mid + off);
      add(mid - off);
    }
  });
  let best: { at: number; y: number } | null = null;
  for (const x of xs.sort((p, q) => p - q)) {
    const at = Math.min(to, from + x / rad(g.arc));
    const ok = graspCheck(pose, g, { at, angle }, h, length, height);
    if (!ok.ok) continue;
    const y = jawLowest(pose, g, { at, angle, side: ok.side }, h, height).y;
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
