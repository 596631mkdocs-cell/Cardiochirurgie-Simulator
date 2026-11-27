/**
 * Geometry of the curved needle (OK-simulator, §10), shared by the physics (sim.ts) and the needle holder
 * (holder.ts). Units: millimetres and degrees. The needle lies in a plane through its centre C, spanned by e1 and e2:
 * a point at angle φ on the needle is C + R·(cos φ · e1 + sin φ · e2).
 */

export type Vec3 = [number, number, number];

/** Orientation of the needle plane: e1 and e2 span it (e1 horizontal), n = e1 × e2 is its normal. */
export interface NeedleFrame {
  e1: Vec3;
  e2: Vec3;
  n: Vec3;
}

export const rad = (d: number) => (d * Math.PI) / 180;
export const deg = (r: number) => (r * 180) / Math.PI;
export const dist = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const planar = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[2] - b[2]);
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Needle plane turned by yaw about the vertical and tilted by roll about its horizontal axis e1 (degrees). */
export function needleFrame(yawDeg = 0, rollDeg = 0): NeedleFrame {
  const y = rad(yawDeg);
  const r = rad(rollDeg);
  const e1: Vec3 = [Math.sin(y), 0, Math.cos(y)];
  // ŷ rotated about e1 by the roll: ŷ cos ρ + (e1 × ŷ) sin ρ, with e1 × ŷ = (−cos ψ, 0, sin ψ).
  const e2: Vec3 = [-Math.cos(y) * Math.sin(r), Math.cos(r), Math.sin(y) * Math.sin(r)];
  return { e1, e2, n: cross(e1, e2) };
}

/** The plane perpendicular to the wound of T1 (e1 = ẑ, e2 = ŷ). */
export const BASE_FRAME: NeedleFrame = needleFrame(0, 0);

/** Point on the needle at angle φ (degrees). */
export function needlePoint(c: Vec3, r: number, phiDeg: number, f: NeedleFrame = BASE_FRAME): Vec3 {
  const p = rad(phiDeg);
  const a = r * Math.cos(p);
  const b = r * Math.sin(p);
  return [c[0] + a * f.e1[0] + b * f.e2[0], c[1] + a * f.e1[1] + b * f.e2[1], c[2] + a * f.e1[2] + b * f.e2[2]];
}

/** Unit tangent of the needle at angle φ, in the direction the tip moves when θ increases. */
export function needleTangent(phiDeg: number, f: NeedleFrame = BASE_FRAME): Vec3 {
  const p = rad(phiDeg);
  // d/dφ of (cos φ e1 + sin φ e2) = −sin φ e1 + cos φ e2.
  const a = -Math.sin(p);
  const b = Math.cos(p);
  return [a * f.e1[0] + b * f.e2[0], a * f.e1[1] + b * f.e2[1], a * f.e1[2] + b * f.e2[2]];
}

/** Coordinates of p relative to the centre in the needle frame: out of plane, along e2, along e1. */
export function inFrame(p: Vec3, c: Vec3, f: NeedleFrame): { u: number; v: number; w: number } {
  const d: Vec3 = [p[0] - c[0], p[1] - c[1], p[2] - c[2]];
  return { u: dot(d, f.n), v: dot(d, f.e2), w: dot(d, f.e1) };
}

/** Distance from a point to the needle circle (the full circle through which the needle can be rotated). */
export function distanceToCircle(p: Vec3, c: Vec3, r: number, f: NeedleFrame = BASE_FRAME): number {
  const { u, v, w } = inFrame(p, c, f);
  return Math.hypot(u, Math.hypot(v, w) - r);
}

/** Nearest point on the needle circle to p. */
export function nearestOnCircle(p: Vec3, c: Vec3, r: number, f: NeedleFrame = BASE_FRAME): Vec3 {
  const { v, w } = inFrame(p, c, f);
  const n = Math.hypot(v, w) || 1;
  const a = (r * w) / n;
  const b = (r * v) / n;
  return [c[0] + a * f.e1[0] + b * f.e2[0], c[1] + a * f.e1[1] + b * f.e2[1], c[2] + a * f.e1[2] + b * f.e2[2]];
}

/** Angle (degrees) between a direction and the tissue surface (90 = perpendicular entry). */
export function surfaceAngle(t: Vec3): number {
  const n = Math.hypot(t[0], t[1], t[2]) || 1;
  return deg(Math.asin(Math.min(1, Math.abs(t[1]) / n)));
}

export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
export const norm = (a: Vec3): number => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: Vec3): Vec3 => {
  const n = norm(a) || 1;
  return [a[0] / n, a[1] / n, a[2] / n];
};

/** Rotate v about the unit axis u by an angle (degrees), right-handed (Rodrigues). */
export function rotateAbout(v: Vec3, u: Vec3, angleDeg: number): Vec3 {
  const a = rad(angleDeg);
  const c = Math.cos(a);
  const s = Math.sin(a);
  const k = dot(u, v) * (1 - c);
  const x = cross(u, v);
  return [v[0] * c + x[0] * s + u[0] * k, v[1] * c + x[1] * s + u[1] * k, v[2] * c + x[2] * s + u[2] * k];
}

/** Angle (degrees) of a point on (or near) the needle circle, in the needle frame. */
export function angleOnNeedle(p: Vec3, c: Vec3, f: NeedleFrame): number {
  const { v, w } = inFrame(p, c, f);
  return deg(Math.atan2(v, w));
}

/** The frame (yaw, roll) whose normal is n: roll = asin(−n_y), yaw = atan2(n_z, −n_x) (degrees). */
export function frameAngles(n: Vec3): { yaw: number; roll: number } {
  const u = unit(n);
  const roll = deg(Math.asin(Math.max(-1, Math.min(1, -u[1]))));
  const yaw = deg(Math.atan2(u[2], -u[0]));
  return { yaw, roll };
}
