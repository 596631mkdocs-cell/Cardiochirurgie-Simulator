/**
 * Round 11.2b: the needle on the wound edge the forceps holds (docs/rondes/ronde-11.md, P13–P17; voorstel §3.4). The
 * needle's pose goes rigidly into the rest coordinates of the tissue, in the local frame of the held edge at one rest
 * point: c_M = X + Qᵀ·(c − x(X)), the plane of the needle turned with Qᵀ. There the pad is flat and at rest, and the law
 * of round 7 is read as it is. No clinical numbers here: only geometry.
 */
import { cross, frameAngles, needleFrame, type NeedleFrame, type Vec3 } from './geometry';
import type { Stelsel } from './wond';

/** A rest point X of the surface and the frame of the tissue there now (place, and the turned axes x, y and z). */
export interface Rand {
  X: Vec3;
  s: Stelsel;
}

export interface Pose {
  c: Vec3;
  theta: number;
  yaw: number;
  roll: number;
}

const DEG = 180 / Math.PI;
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** A direction in the rest coordinates, seen in the world: Q·v. */
export function richtingNaarWereld(r: Rand, v: Vec3): Vec3 {
  const { ex, ey, ez } = r.s;
  return [ex[0] * v[0] + ey[0] * v[1] + ez[0] * v[2], ex[1] * v[0] + ey[1] * v[1] + ez[1] * v[2], ex[2] * v[0] + ey[2] * v[1] + ez[2] * v[2]];
}

/** A direction in the world, in the rest coordinates: Qᵀ·v. */
export function richtingNaarMateriaal(r: Rand, v: Vec3): Vec3 {
  return [dot(r.s.ex, v), dot(r.s.ey, v), dot(r.s.ez, v)];
}

/** A point of the rest coordinates where the frame puts it in the world: x(X) + Q·(p − X). */
export function puntNaarWereld(r: Rand, p: Vec3): Vec3 {
  const d = richtingNaarWereld(r, [p[0] - r.X[0], p[1] - r.X[1], p[2] - r.X[2]]);
  return [r.s.at[0] + d[0], r.s.at[1] + d[1], r.s.at[2] + d[2]];
}

/** A point of the world in the rest coordinates: X + Qᵀ·(p − x(X)). */
export function puntNaarMateriaal(r: Rand, p: Vec3): Vec3 {
  const d = richtingNaarMateriaal(r, [p[0] - r.s.at[0], p[1] - r.s.at[1], p[2] - r.s.at[2]]);
  return [r.X[0] + d[0], r.X[1] + d[1], r.X[2] + d[2]];
}

/**
 * The plane of a needle turned by `turn` (Q or Qᵀ): its yaw and roll from the turned normal, and the angle (degrees) to
 * add to θ, because the first axis of a needle's frame is horizontal and the turned one need not be.
 */
function draaiVlak(f: NeedleFrame, turn: (v: Vec3) => Vec3): { yaw: number; roll: number; dTheta: number } {
  const e1 = turn(f.e1);
  const n = turn(cross(f.e1, f.e2));
  const { yaw, roll } = frameAngles(n);
  const g = needleFrame(yaw, roll);
  // e1 = cos δ g.e1 + sin δ g.e2, so a point at φ in the turned plane lies at φ + δ in the new frame.
  return { yaw, roll, dTheta: Math.atan2(dot(e1, g.e2), dot(e1, g.e1)) * DEG };
}

/** The needle's pose in the world in the rest coordinates of the edge. */
export function poseNaarMateriaal(r: Rand, q: Pose): Pose {
  const v = draaiVlak(needleFrame(q.yaw, q.roll), (x) => richtingNaarMateriaal(r, x));
  return { c: puntNaarMateriaal(r, q.c), theta: q.theta + v.dTheta, yaw: v.yaw, roll: v.roll };
}

/** A pose in the rest coordinates of the edge, put into the world: the inverse of `poseNaarMateriaal`. */
export function poseNaarWereld(r: Rand, q: Pose): Pose {
  const v = draaiVlak(needleFrame(q.yaw, q.roll), (x) => richtingNaarWereld(r, x));
  return { c: puntNaarWereld(r, q.c), theta: q.theta + v.dTheta, yaw: v.yaw, roll: v.roll };
}

/** How far the surface of the frame is tilted from the horizontal (degrees): the angle of its normal with the vertical. */
export function kanteling(s: Stelsel): number {
  return Math.atan2(Math.hypot(s.ey[0], s.ey[2]), s.ey[1]) * DEG;
}
