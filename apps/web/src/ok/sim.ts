/**
 * OK-simulator (§10): one stitch on a flat tissue pad. Pure logic without rendering, so that the physics and the
 * metrics can be tested headless. Units: millimetres, newtons, seconds, degrees.
 *
 * Geometry. The pad surface is the plane y = 0, the tissue fills −thickness ≤ y ≤ 0. The wound runs along the x axis
 * (z = 0). The curved needle lies in a plane through its centre C, spanned by e1 and e2: a point at angle φ on the
 * needle is C + R·(cos φ · e1 + sin φ · e2). By default e1 = ẑ and e2 = ŷ (the plane perpendicular to the wound);
 * round 8 lets the needle turn about the vertical (yaw, to follow a curved annulus) and tilt (roll). The learner moves
 * the centre (translation) and turns the needle in its plane (rotation θ, pronation and supination). The tip is at
 * φ = θ and leads when θ increases; the swage (where the thread is attached) is at φ = θ − arc.
 *
 * Forces (round 7). The model structure follows the lumped models of needle insertion (Okamura et al. 2004: a
 * nonlinear spring before puncture, then cutting at the tip plus friction along the shaft) and of curved suture needles
 * (Jackson & Çavuşoğlu 2012: friction, compression of the tissue the needle sweeps through when it leaves its own
 * curve, cutting at the tip). Every number comes from the register; the angle dependence and the thread model are
 * assumptions of the builder.
 * - Before puncture the surface tents under the tip: F = k1·δ + k2·δ². The tip punctures when F reaches the puncture
 *   force at that angle, F_puncture / sin(angle). A tip flatter than the grip angle does not bite: it slides.
 * - After puncture the force drops to cutting at the tip plus friction along the needle in the tissue.
 * - A needle that does not follow its own curve drags the holes along: lateral load = stiffness × the distance of the
 *   hole from the needle circle. Above the tear force the hole tears along the surface to where the needle now is;
 *   a torn hole is a slit, open along its length (moving within it meets no resistance).
 * - Contact and holes lie where the needle's own arc crosses the surface, so they do not depend on the frame rate.
 * - The pad has a back: a tip that goes deeper than the pad is thick has gone through it (a back-wall bite).
 * - On the far side the tip first lifts the surface (a second peak; two peaks, entry and exit: Frick et al. 2001).
 *   Backing out through an existing hole needs no puncture: the hole is already there.
 * - After the needle is out, the thread runs through the track. Pulling it costs a drag (plus a speed term); at the
 *   exit hole the thread bends round the edge (capstan: T_out = T_in·e^(µβ)) and loads the tissue bridge with
 *   |T_out·u − T_in·t|. Above the cut-through force the thread cuts through (artificial skin about 3–4 N; Potter et
 *   al. 2025): towards the wound the stitch is lost, away from the wound the hole tears out.
 */

export type Vec3 = [number, number, number];

export interface OrParams {
  needleRadius: number;
  needleArc: number;
  thickness: number;
  biteTarget: number;
  spacingTarget: number;
  tolerance: number;
  entryAngleIdeal: number;
  noiseFloorS: number;
  submoveSpeed: number;
  t0Targets: number;
  t1Stitches: number;
  /** A stitch counts only if entry and exit are at least this far from the wound edge, on opposite sides. */
  minBite: number;
  /** ...and the needle went at least this deep. */
  minDepth: number;
  /** Closer than this to an existing hole, the needle uses that hole (no new puncture). */
  sameHole: number;
  /** The needle body (not the tip) pressing deeper than this into the tissue counts as shaft contact. */
  shaftContact: number;
  /** Stiffness of the pad under the tip before puncture, F = k1·δ + k2·δ² (N/mm, N/mm²). */
  indentK1: number;
  indentK2: number;
  /** Puncture force at a perpendicular entry (N); the exit needs this times the exit factor. */
  punctureForce: number;
  exitFactor: number;
  /** Below this angle between tip and surface the tip slides instead of biting (°). */
  skidAngle: number;
  /** Cutting at the tip (N) and friction per mm of needle in the tissue (N/mm). */
  cuttingForce: number;
  frictionPerMm: number;
  /** Lateral stiffness of the tissue against a needle off its own curve (N/mm), and the tear force (N). */
  lateralK: number;
  tearForce: number;
  /** Load on the tissue above which it visibly blanches (N). */
  blanchForce: number;
  /** Thread: drag through the track (N), extra drag per mm/s of pulling (N/(mm/s)), friction round the hole edge. */
  threadDrag: number;
  threadRate: number;
  holeFriction: number;
  /** Load on the tissue bridge at which the thread cuts through (N), and how far an exit hole tears out (mm). */
  cutThroughForce: number;
  cutStep: number;
  /** Thread pulled through before the simulation ties the knot (mm). */
  pullLength: number;
  /** Width of the tented area round the tip, and how far the tip can drag the surface before it slips (mm). */
  tentSigma: number;
}

/** T0 targets, T1 interrupted stitches on the pad, MA stitches in the mitral annulus (round 8). */
export type TaskId = 'T0' | 'T1' | 'MA';

/** Orientation of the needle plane: e1 and e2 span it (e1 horizontal), n = e1 × e2 is its normal. */
export interface NeedleFrame {
  e1: Vec3;
  e2: Vec3;
  n: Vec3;
}

/**
 * Round 8b: one input of an attempt, in order. With the same parameters, feeding the same inputs gives the same attempt
 * (the physics has no other source of change), so an attempt can be replayed, restored to before a stitch, or replayed
 * with one stitch changed. 'u' is one frame of the controller (with its duration), 'pull' the spacebar, 'finish' the
 * learner ending the task, 'mark' and 'skip' the landmarks of task MA.
 */
export type OkInput =
  | { k: 'u'; dt: number; c: Vec3; theta: number; yaw: number; roll: number }
  | { k: 'pull' }
  | { k: 'finish' }
  | { k: 'mark'; at: Vec3 }
  | { k: 'skip' };

/** A task's own rule for a bite that came out: a fault (no stitch) with an explanation, or null (a stitch). */
export type StitchRule = (s: Stitch, exit: Vec3, track: Vec3[]) => { fault: string; text: string } | null;

export interface OrOptions {
  /** Replaces the rule of T1 (both wound edges, deep enough). */
  rule?: StitchRule;
  /** Where a fresh needle is placed after stitch k (default: above the next marker of T1). */
  fresh?: (k: number) => { c: Vec3; theta: number; yaw?: number; roll?: number };
  /** Stitches after which the task is done (default `t1Stitches`). */
  stitchesToFinish?: number;
}

/** Where the needle is in a stitch. */
export type Phase = 'vrij' | 'indrukken' | 'in' | 'uittenten' | 'uitdraaien' | 'doorhalen';
export const PHASE_NL: Record<Phase, string> = {
  vrij: 'boven het weefsel',
  indrukken: 'drukt in, nog niet geprikt',
  in: 'in het weefsel',
  uittenten: 'tilt de overkant op, nog niet uitgestoken',
  uitdraaien: 'uitgestoken, naald nog in het weefsel',
  doorhalen: 'naald eruit, draad doorhalen',
};

/** Why a bite that went in and out is not a stitch. */
export type Fault = 'zijde' | 'oppervlakkig';

export interface Stitch {
  entry: Vec3;
  exit: Vec3 | null;
  /** Angle between needle and surface where the tip first touched (90 = perpendicular). */
  entryAngle: number;
  depth: number;
  passes: number;
  /** Largest load on the tissue during this stitch (lateral load or the thread on the tissue bridge), N. */
  peakForce: number;
  /** Indentation and force at the moment of puncture; null when the needle went in through an existing hole. */
  punctureDepth: number | null;
  punctureForce: number | null;
  /** Force at which the tip came out on the far side; null through an existing hole. */
  exitForce: number | null;
  fault: Fault | string | null;
  tStart: number;
  tEnd: number | null;
  marker: { entry: Vec3; exit: Vec3 };
}

export interface OrEvent {
  t: number;
  kind: 'doel' | 'mis' | 'insteek' | 'uitsteek' | 'steek_klaar' | 'scheur' | 'prik' | 'klaar' | 'ruisvloer' | 'fout' | 'schacht' | 'glijdt' | 'terug' | 'doorgesneden' | 'uitgedraaid' | 'verwijderd' | 'risico' | 'landmark';
  text: string;
}

export interface Pose {
  t: number;
  c: Vec3;
  theta: number;
  /** Round 8: needle plane turned about the vertical and tilted (degrees; 0 in T0 and T1). */
  yaw: number;
  roll: number;
  tip: Vec3;
}

/** The loads of this moment. */
export interface ForceState {
  /** Load on the tissue (N): indentation, lateral compression, the thread on the tissue bridge, or the shaft. */
  tissue: number;
  /** Resistance the learner works against (N). */
  needle: number;
  kind: 'geen' | 'indrukken' | 'snijden' | 'wrijving' | 'compressie' | 'uittenten' | 'draad' | 'schacht';
}

/** What the view deforms and colours. */
export interface Deformation {
  /** Tenting round a contact point: positive depth pushes the surface down, negative lifts it. */
  tent: { p: Vec3; depth: number } | null;
  /** Holes dragged by the needle: from the hole towards the needle circle (mm), with the load (N). */
  drags: { p: Vec3; d: Vec3; f: number }[];
  /** Points of the needle body pressing into the surface. */
  shaft: { p: Vec3; depth: number }[];
  /** The thread pressing on the tissue bridge at the exit hole (unit direction and load). */
  bridge: { p: Vec3; d: Vec3; f: number } | null;
}

/** Comparison with a physical pad: what the model predicts for the same needle. */
export interface PadPredictions {
  entry: { angle: number; force: number | null; indent: number | null }[];
  exit: { angle: number; force: number | null; lift: number | null }[];
  /** Lateral deviation (mm) at which a hole tears. */
  tearOffset: number;
  /** Load on the tissue bridge (N) per pulling angle β (°, 0 = along the track), slow and fast. */
  thread: { beta: number; slow: number; fast: number }[];
  speeds: { slow: number; fast: number };
}

/** Degrees at the tip that may touch the tissue without counting as shaft contact (the point itself). */
const TIP_ZONE_DEG = 12;
/** Points sampled along the needle body (shaft contact, length in the tissue). */
const SHAFT_SAMPLES = 24;
/** Structural: a needle point within this distance of the surface counts as out of the tissue (mm). */
const OUT_EPS = 0.05;
/** Spacing of the recorded track points (mm), for drawing the thread through the tissue. */
const TRACK_STEP = 0.25;
/** Length of the thread tail drawn on the near side of the entry hole (mm, visual only). */
const TAIL_MM = 8;
/** Display: a lateral load above this fraction of the tear force is reported as compression, not as cutting. */
const COMPRESSION_SHOWN = 0.1;
/** Input smoothing of the pulling speed (s); suppresses single-frame jitter of mouse or controller. */
const PULL_SMOOTH_S = 0.03;
/** A cut-through episode ends when the load falls below this fraction of the cut-through force. */
const REARM_FRACTION = 0.8;
/** The load points at the wound when its horizontal direction lies within 60° of it (cos 60° = 0,5). */
const TOWARD_WOUND = 0.5;
/** Points sampled per slit segment when looking for where the needle passes through it. */
const SLIT_SAMPLES = 12;

/** Needle orientation at the start of each stitch: tip pointing down, towards the wound. */
export const START_THETA = 200;
/** Comparison protocol: tip angles (°) and pulling angles (°) and speeds (mm/s) at which the model is read out. */
export const PAD_ANGLES = [90, 60, 45, 30, 20];
export const PULL_ANGLES = [0, 45, 90, 135, 180];
export const PULL_SPEEDS = { slow: 20, fast: 100 };

/** Dutch decimal comma for event texts. */
const nl = (x: number, d = 1) => x.toFixed(d).replace('.', ',');

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;
const dist = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const planar = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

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
function inFrame(p: Vec3, c: Vec3, f: NeedleFrame): { u: number; v: number; w: number } {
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

/** Force of the pad under the tip at an indentation δ (mm), before puncture. */
export function indentForce(p: Pick<OrParams, 'indentK1' | 'indentK2'>, delta: number): number {
  const d = Math.max(0, delta);
  return p.indentK1 * d + p.indentK2 * d * d;
}

/** Indentation (mm) at which the pad pushes back with force F (inverse of `indentForce`). */
export function indentFor(p: Pick<OrParams, 'indentK1' | 'indentK2'>, force: number): number {
  if (p.indentK2 <= 0) return force / p.indentK1;
  return (-p.indentK1 + Math.sqrt(p.indentK1 * p.indentK1 + 4 * p.indentK2 * force)) / (2 * p.indentK2);
}

/** Force the tip needs to puncture at an angle to the surface (degrees). */
export function punctureThreshold(p: Pick<OrParams, 'punctureForce'>, angleDeg: number): number {
  return p.punctureForce / Math.max(1e-3, Math.sin(rad(angleDeg)));
}

/**
 * Thread pulled at angle β (radians) to the track, at a pulling speed (mm/s). Inside the track the thread carries the
 * drag; round the hole edge friction raises the tension (capstan). The tissue bridge carries the resultant of both.
 */
export function threadLoad(p: Pick<OrParams, 'threadDrag' | 'threadRate' | 'holeFriction'>, beta: number, speed: number) {
  const drag = p.threadDrag + p.threadRate * Math.max(0, speed);
  const tension = drag * Math.exp(p.holeFriction * beta);
  const bridge = Math.sqrt(Math.max(0, tension * tension + drag * drag - 2 * tension * drag * Math.cos(beta)));
  return { drag, tension, bridge };
}

/** What the model predicts for the comparison with a physical pad (`docs/kalibratie/R7-oefenkussen.md`). */
export function padPredictions(p: OrParams): PadPredictions {
  return {
    entry: PAD_ANGLES.map((angle) => {
      if (angle < p.skidAngle) return { angle, force: null, indent: null };
      const force = punctureThreshold(p, angle);
      return { angle, force, indent: indentFor(p, force) };
    }),
    exit: PAD_ANGLES.map((angle) => {
      if (angle < p.skidAngle) return { angle, force: null, lift: null };
      const force = p.exitFactor * punctureThreshold(p, angle);
      return { angle, force, lift: indentFor(p, force) };
    }),
    tearOffset: p.tearForce / p.lateralK,
    thread: PULL_ANGLES.map((beta) => ({
      beta,
      slow: threadLoad(p, rad(beta), PULL_SPEEDS.slow).bridge,
      fast: threadLoad(p, rad(beta), PULL_SPEEDS.fast).bridge,
    })),
    speeds: { ...PULL_SPEEDS },
  };
}

/** Smallest distance from the needle circle to a polyline (a hole or a slit), and the point where it is reached. */
export function nearestOnSlit(poly: Vec3[], c: Vec3, r: number, f: NeedleFrame = BASE_FRAME): { d: number; q: Vec3 } {
  let best = { d: Infinity, q: poly[0] as Vec3 };
  const test = (q: Vec3) => {
    const d = distanceToCircle(q, c, r, f);
    if (d < best.d) best = { d, q };
  };
  if (poly.length === 1) test(poly[0] as Vec3);
  for (let i = 1; i < poly.length; i++) {
    const a = poly[i - 1] as Vec3;
    const b = poly[i] as Vec3;
    for (let k = 0; k <= SLIT_SAMPLES; k++) {
      const f = k / SLIT_SAMPLES;
      test([a[0] + (b[0] - a[0]) * f, 0, a[2] + (b[2] - a[2]) * f]);
    }
  }
  return best;
}

/** Planar distance from a surface point to a polyline. */
function slitDistance(poly: Vec3[], at: Vec3): number {
  if (poly.length === 1) return planar(poly[0] as Vec3, at);
  let best = Infinity;
  for (let i = 1; i < poly.length; i++) {
    const a = poly[i - 1] as Vec3;
    const b = poly[i] as Vec3;
    const ab = [b[0] - a[0], b[2] - a[2]];
    const l2 = ab[0]! * ab[0]! + ab[1]! * ab[1]!;
    const f = l2 > 0 ? Math.max(0, Math.min(1, ((at[0] - a[0]) * ab[0]! + (at[2] - a[2]) * ab[1]!) / l2)) : 0;
    best = Math.min(best, Math.hypot(at[0] - (a[0] + ab[0]! * f), at[2] - (a[2] + ab[1]! * f)));
  }
  return best;
}

/** Where the segment a→b crosses the surface y = 0 (a and b on opposite sides). */
function crossing(a: Vec3, b: Vec3): Vec3 {
  const d = a[1] - b[1];
  const f = Math.abs(d) > 1e-12 ? Math.max(0, Math.min(1, a[1] / d)) : 1;
  return [a[0] + (b[0] - a[0]) * f, 0, a[2] + (b[2] - a[2]) * f];
}

export function pathLength(points: Vec3[]): number {
  let s = 0;
  for (let i = 1; i < points.length; i++) s += dist(points[i] as Vec3, points[i - 1] as Vec3);
  return s;
}

/** Count movement units: speed peaks above the threshold, separated by a dip below half of it. */
export function subMovements(speeds: number[], threshold: number): number {
  let n = 0;
  let armed = true;
  for (const v of speeds) {
    if (armed && v > threshold) {
      n++;
      armed = false;
    } else if (!armed && v < threshold / 2) armed = true;
  }
  return n;
}

export function stdDev(xs: number[]): number {
  if (xs.length < 2) return 0;
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) * (b - m), 0) / (xs.length - 1));
}

/** Coefficient of variation in % (regularity). */
export function cv(xs: number[]): number {
  if (xs.length < 2) return 0;
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return m > 0 ? (100 * stdDev(xs)) / m : 0;
}

/** Small seeded generator (task layout only). */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface Metric {
  id: string;
  label: string;
  value: number | null;
  unit: string;
  target: string;
  note?: string;
}

interface Press {
  p: Vec3;
  skid: boolean;
  angle: number;
}

interface Pull {
  /** Distance swage–exit when the needle came out, and now (mm). */
  start: number;
  len: number;
  /** Smoothed pulling speed (mm/s). */
  speed: number;
  /** Direction of the track where it leaves the exit hole. */
  track: Vec3;
  /** Ready for a new cut-through episode. */
  armed: boolean;
}

/** State and rules of one attempt. Call `update` once per frame with the controller state. */
export class OrSim {
  readonly p: OrParams;
  readonly task: TaskId;
  readonly opts: OrOptions;
  readonly seed: number;
  /** Round 8b: every input in order; where the task became ready (noise floor measured), where each stitch was
   * completed, and where the simulation placed a fresh needle (input index after the event). */
  input: OkInput[] = [];
  readyIndex: number | null = null;
  stitchEnds: number[] = [];
  resetAt: number[] = [];
  t = 0;
  c: Vec3;
  theta: number;
  yaw = 0;
  roll = 0;
  frame: NeedleFrame = BASE_FRAME;
  /** T0 targets and the index of the current one. */
  targets: Vec3[] = [];
  targetIdx = 0;
  hits: { t: number; error: number }[] = [];
  misses = 0;
  stitches: Stitch[] = [];
  current: Stitch | null = null;
  phase: Phase = 'vrij';
  force: ForceState = { tissue: 0, needle: 0, kind: 'geen' };
  deform: Deformation = { tent: null, drags: [], shaft: [], bridge: null };
  /** Every hole made in the pad during this attempt; a torn hole is a slit (a polyline along the surface). */
  holes: Vec3[][] = [];
  /** Tears (needle off its curve) and thread cuts, from where to where. */
  tearMarks: { from: Vec3; to: Vec3 }[] = [];
  cutMarks: { from: Vec3; to: Vec3 }[] = [];
  /** Largest load on the tissue over the attempt (N). */
  peakForce = 0;
  tears = 0;
  pricks = 0;
  skids = 0;
  retractions = 0;
  cutThroughs = 0;
  /** T1 technique errors and shaft contact episodes. */
  errors = { zijde: 0, oppervlakkig: 0, zelfde_gat: 0, schacht: 0, doorgesneden: 0, te_diep: 0 };
  /** Faults of a task's own rule (round 8), by name. */
  faults: Record<string, number> = {};
  /** Counts the times the simulation itself moved the needle (a fresh needle); the input must follow. */
  resets = 0;
  done = false;
  events: OrEvent[] = [];
  poses: Pose[] = [];
  /** Noise floor: positions recorded while the instruments lie still. */
  noise: { until: number; samples: Vec3[]; value: number | null } = { until: 0, samples: [], value: null };
  started = false;
  tStart = 0;
  private track: Vec3[] = [];
  /** Indices in `holes` of the current stitch's entry and exit. */
  private entryIdx = -1;
  private exitIdx = -1;
  private tooDeep = false;
  private press: Press | null = null;
  private exitPress: { p: Vec3 } | null = null;
  private pull: Pull | null = null;
  private tipPath: Vec3[] = [];
  private speeds: number[] = [];
  private lastTip: Vec3 | null = null;
  private lastY = 0;
  private lastTheta = 0;
  private touching = false;
  private pricked = false;
  private shaftDown = false;

  constructor(p: OrParams, task: TaskId, seed = 4242, opts: OrOptions = {}) {
    this.p = p;
    this.task = task;
    this.opts = opts;
    this.seed = seed;
    this.c = [0, p.needleRadius + 4, -p.biteTarget - 2];
    this.theta = START_THETA;
    this.lastTheta = START_THETA;
    const r = rng(seed);
    if (task === 'T0') {
      for (let i = 0; i < p.t0Targets; i++) this.targets.push([(r() - 0.5) * 36, 0, (r() - 0.5) * 22]);
    }
    this.noise.until = p.noiseFloorS;
  }

  /** The needle is in the tissue: punctured and not yet out. */
  get inTissue(): boolean {
    return this.phase === 'in' || this.phase === 'uittenten' || this.phase === 'uitdraaien';
  }

  /** The tip has come out on the far side. */
  get exited(): boolean {
    return this.phase === 'uitdraaien' || this.phase === 'doorhalen';
  }

  /** Direction of the track at the exit hole while the thread is pulled through. */
  get threadTrack(): Vec3 | null {
    return this.pull ? [...this.pull.track] : null;
  }

  tip(): Vec3 {
    return needlePoint(this.c, this.p.needleRadius, this.theta, this.frame);
  }

  swage(): Vec3 {
    return needlePoint(this.c, this.p.needleRadius, this.theta - this.p.needleArc, this.frame);
  }

  /** The recorded track of the current bite (from the entry hole), for a task's own evaluation. */
  trackPoints(): Vec3[] {
    return this.track.map((q) => [...q] as Vec3);
  }

  /** Marker positions for stitch k of T1. */
  marker(k: number): { entry: Vec3; exit: Vec3 } {
    const n = this.p.t1Stitches;
    const x = (k - (n - 1) / 2) * this.p.spacingTarget;
    return { entry: [x, 0, -this.p.biteTarget], exit: [x, 0, this.p.biteTarget] };
  }

  /**
   * The thread of the current stitch, for drawing: from the tail on the near side through the entry hole and the
   * track to the swage. A single point (the swage) means the thread hangs loose.
   */
  threadPath(): Vec3[] {
    const sw = this.swage();
    const s = this.current;
    if (!s || !(this.inTissue || this.phase === 'doorhalen')) return [sw];
    const tail: Vec3 = [s.entry[0], 0, s.entry[2] - TAIL_MM];
    if (this.phase === 'doorhalen' && s.exit) return [tail, s.entry, ...this.track.slice(1, -1), s.exit, sw];
    // Needle still in the tissue: once the swage is under the surface the thread follows it in through the entry.
    return sw[1] < 0 ? [tail, s.entry, sw] : [sw];
  }

  private log(kind: OrEvent['kind'], text: string) {
    this.events.push({ t: this.t, kind, text });
  }

  /** An event from a task layer on top of the physics (round 8: risk structures, landmarks). */
  logEvent(kind: OrEvent['kind'], text: string) {
    this.log(kind, text);
  }

  /** Advance by dt with the new needle centre, rotation and orientation (from mouse, keys or a VR controller). */
  update(dt: number, c: Vec3, theta: number, yaw = 0, roll = 0) {
    if (this.done) return;
    this.input.push({ k: 'u', dt, c: [c[0], c[1], c[2]], theta, yaw, roll });
    this.t += dt;
    if (yaw !== this.yaw || roll !== this.roll) {
      this.yaw = yaw;
      this.roll = roll;
      this.frame = needleFrame(yaw, roll);
    }
    // Noise floor first (§10.4): the instruments must lie still; samples only, no task yet.
    if (this.noise.value === null) {
      this.c = c;
      this.theta = theta;
      this.noise.samples.push(this.tip());
      if (this.t >= this.noise.until) {
        const s = this.noise.samples;
        const sd = Math.hypot(stdDev(s.map((x) => x[0])), stdDev(s.map((x) => x[1])), stdDev(s.map((x) => x[2])));
        this.noise.value = sd;
        this.readyIndex = this.input.length;
        this.log('ruisvloer', `Ruisvloer gemeten: ${nl(sd, 2)} mm`);
        this.started = true;
        this.tStart = this.t;
      }
      this.remember();
      return;
    }
    this.c = c;
    this.theta = theta;
    const tip = this.tip();
    const prev = this.lastTip ?? tip;
    this.poses.push({ t: this.t, c: [...c], theta, yaw: this.yaw, roll: this.roll, tip });
    if (this.lastTip) this.speeds.push(dist(tip, this.lastTip) / Math.max(1e-3, dt));
    this.tipPath.push(tip);
    this.force = { tissue: 0, needle: 0, kind: 'geen' };
    this.deform = { tent: null, drags: [], shaft: [], bridge: null };
    if (this.task === 'T0') this.updateT0(tip);
    else this.updateT1(tip, prev, dt);
    this.checkShaft();
    this.remember();
  }

  /** Remember this frame's pose (after any fresh needle the simulation placed). */
  private remember() {
    const tip = this.tip();
    this.lastTip = tip;
    this.lastY = tip[1];
    this.lastTheta = this.theta;
  }

  private updateT0(tip: Vec3) {
    const target = this.targets[this.targetIdx];
    if (!target) return;
    const p = this.p;
    if (tip[1] < 0) {
      if (!this.pricked) {
        // Touching may indent the pad; pressing on until the tip punctures is a prick (T0 asks only to touch).
        const t = needleTangent(this.theta, this.frame);
        const angle = surfaceAngle(t);
        const f = indentForce(p, -tip[1]);
        this.force = { tissue: f, needle: f, kind: 'indrukken' };
        if (t[1] < 0 && angle >= p.skidAngle && f >= punctureThreshold(p, angle)) {
          this.pricked = true;
          this.pricks++;
          this.addHole([tip[0], 0, tip[2]]);
          this.log('prik', `Naaldpunt door het oppervlak geprikt na ${nl(-tip[1], 1)} mm indrukken (${nl(f, 2)} N); T0 vraagt alleen aanraken.`);
        } else this.deform.tent = { p: [tip[0], 0, tip[2]], depth: -tip[1] };
      } else this.force = { tissue: 0, needle: p.cuttingForce, kind: 'snijden' };
    } else this.pricked = false;
    const touch = tip[1] <= 0.2;
    if (touch && !this.touching) {
      this.touching = true;
      const e = Math.hypot(tip[0] - target[0], tip[2] - target[2]);
      if (e <= p.tolerance) {
        this.hits.push({ t: this.t, error: e });
        this.log('doel', `Doel ${this.targetIdx + 1} geraakt (${nl(e, 1)} mm van het midden).`);
        this.targetIdx++;
        if (this.targetIdx >= this.targets.length) this.end();
      } else {
        this.misses++;
        this.log('mis', `Naast het doel (${nl(e, 1)} mm).`);
      }
    } else if (tip[1] > 1) this.touching = false;
  }

  private updateT1(tip: Vec3, prev: Vec3, dt: number) {
    const t = needleTangent(this.theta, this.frame);
    const angle = surfaceAngle(t);
    switch (this.phase) {
      case 'vrij': {
        if (!(tip[1] < 0 && this.lastY >= 0)) break;
        const at = this.arcCrossing(prev, tip);
        const hole = this.holeNear(at);
        if (hole) {
          this.reenter(hole.at, hole.idx);
          break;
        }
        this.press = { p: at, skid: false, angle };
        this.phase = 'indrukken';
        this.indent(tip, t, angle);
        break;
      }
      case 'indrukken':
        this.indent(tip, t, angle);
        break;
      case 'in':
        this.inTissueStep(tip, prev);
        break;
      case 'uittenten':
        this.lift(tip, t, angle);
        break;
      case 'uitdraaien':
        this.outStep(tip, prev);
        break;
      case 'doorhalen':
        this.pullStep(dt);
        break;
    }
  }

  /**
   * Where the needle's own arc crosses the surface just behind the tip: the contact or hole point. Exact for any frame
   * rate; falls back to the straight line between two tip positions if the arc does not cross the surface.
   */
  private arcCrossing(prev: Vec3, tip: Vec3): Vec3 {
    const r = this.p.needleRadius;
    // The needle's axis e1 stays horizontal, so the height on the circle is c_y + R·sin φ·e2_y.
    const e2y = this.frame.e2[1];
    const sn = Math.abs(e2y) > 1e-6 ? -this.c[1] / (r * e2y) : Infinity;
    if (Math.abs(sn) <= 1) {
      const a1 = deg(Math.asin(sn));
      let best: number | null = null;
      let behindBest = Infinity;
      for (const a of [a1, 180 - a1]) {
        const behind = (((this.theta - a) % 360) + 360) % 360;
        if (behind <= this.p.needleArc && behind < behindBest) {
          best = a;
          behindBest = behind;
        }
      }
      if (best !== null) {
        const pt = needlePoint(this.c, r, best, this.frame);
        return [pt[0], 0, pt[2]];
      }
    }
    return crossing(prev, tip);
  }

  /** An existing hole (or slit) closer than the same-hole distance: its index and the nearest point on it. */
  private holeNear(at: Vec3): { idx: number; at: Vec3 } | null {
    let best: { idx: number; d: number } | null = null;
    this.holes.forEach((h, idx) => {
      const d = slitDistance(h, at);
      if (d < this.p.sameHole && (!best || d < best.d)) best = { idx, d };
    });
    if (!best) return null;
    const hole = this.holes[(best as { idx: number }).idx] as Vec3[];
    // Re-enter at the point of the hole nearest to where the needle now crosses the surface.
    let q = hole[0] as Vec3;
    for (const pt of hole) if (planar(pt, at) < planar(q, at)) q = pt;
    return { idx: (best as { idx: number }).idx, at: hole.length === 1 ? [...q] : [...at] };
  }

  private addHole(at: Vec3): number {
    this.holes.push([[...at]]);
    return this.holes.length - 1;
  }

  private newStitch(at: Vec3, angle: number, delta: number | null, f: number | null): Stitch {
    return {
      entry: [...at], exit: null, entryAngle: angle, depth: 0, passes: 1, peakForce: 0, punctureDepth: delta, punctureForce: f,
      exitForce: null, fault: null, tStart: this.t, tEnd: null, marker: this.marker(this.stitches.length),
    };
  }

  /** A new pass of the current stitch (or the first) starting at a hole. */
  private startPass(at: Vec3, angle: number, delta: number | null, f: number | null, idx: number) {
    this.entryIdx = idx;
    this.exitIdx = -1;
    this.tooDeep = false;
    const s = this.current;
    if (!s) this.current = this.newStitch(at, angle, delta, f);
    else {
      s.passes++;
      s.entry = [...at];
      s.exit = null;
      s.fault = null;
      s.depth = 0;
      if (f !== null) {
        s.entryAngle = angle;
        s.punctureDepth = delta;
        s.punctureForce = f;
      }
    }
    this.track = [[...at]];
    this.press = null;
    this.phase = 'in';
  }

  /** Back into an existing hole from above: no puncture needed. */
  private reenter(hole: Vec3, idx: number) {
    this.startPass(hole, surfaceAngle(needleTangent(this.theta, this.frame)), null, null, idx);
    this.log('insteek', 'Terug in een bestaand gat: geen nieuwe prik nodig.');
  }

  /** The tip presses the surface in before it punctures. */
  private indent(tip: Vec3, t: Vec3, angle: number) {
    const p = this.p;
    const press = this.press as Press;
    const delta = -tip[1];
    if (delta <= 0) {
      this.phase = 'vrij';
      this.press = null;
      return;
    }
    const flat = angle < p.skidAngle;
    // A tip that is too flat does not bite and slides along; a gripping tip drags the surface until it slips.
    if (flat || planar(tip, press.p) > p.tentSigma) press.p = [tip[0], 0, tip[2]];
    if (flat && !press.skid) {
      this.skids++;
      this.log('glijdt', `De naaldpunt grijpt niet en glijdt weg over het oppervlak: hoek ${nl(angle, 0)}°, vlakker dan ${nl(p.skidAngle, 0)}°.`);
    }
    press.skid = flat;
    const f = indentForce(p, delta);
    this.force = { tissue: f, needle: f, kind: 'indrukken' };
    this.deform.tent = { p: press.p, depth: delta };
    const thr = punctureThreshold(p, angle);
    if (!flat && t[1] < 0 && f >= thr) {
      // The pad gives way the moment the force reaches the threshold; a deeper tip is one frame's motion, not force.
      const at: Vec3 = [...press.p];
      const depth = indentFor(p, thr);
      this.startPass(at, press.angle, depth, thr, this.addHole(at));
      const where = this.opts.rule ? 'Insteek' : `Insteek op ${nl(Math.abs(at[2]), 1)} mm van de wondrand`;
      this.log('insteek', `${where}, hoek ${nl(press.angle, 0)}°: geprikt na ${nl(depth, 1)} mm indrukken bij ${nl(thr, 2)} N.`);
    }
  }

  private addTrack(pt: Vec3, force = false) {
    const last = this.track[this.track.length - 1];
    if (force || !last || dist(last, pt) >= TRACK_STEP) this.track.push([...pt]);
  }

  /** The needle cuts on through the tissue (forwards) or slides back along its own track (backwards). */
  private inTissueStep(tip: Vec3, prev: Vec3) {
    const p = this.p;
    const s = this.current as Stitch;
    const back = this.theta < this.lastTheta;
    if (tip[1] < 0) {
      s.depth = Math.max(s.depth, -tip[1]);
      if (!back) this.addTrack(tip);
      if (-tip[1] > p.thickness && !this.tooDeep) {
        this.tooDeep = true;
        this.errors.te_diep++;
        this.log('fout', `De naaldpunt gaat door de onderkant van het kussen (${nl(-tip[1], 1)} mm, kussen ${nl(p.thickness, 1)} mm): te diep; in een vaatwand is dit een steek door de achterwand.`);
      }
    }
    const lat = this.lateral();
    const friction = p.frictionPerMm * this.lengthInTissue();
    this.force = {
      tissue: lat, needle: (back ? 0 : p.cuttingForce) + friction + lat,
      kind: lat > COMPRESSION_SHOWN * p.tearForce ? 'compressie' : back ? 'wrijving' : 'snijden',
    };
    this.tearCheck(lat);
    if (tip[1] < 0) return;
    // The tip has reached the surface from below.
    const at = this.arcCrossing(prev, tip);
    const entryHole = this.holes[this.entryIdx];
    if (entryHole && slitDistance(entryHole, at) < p.sameHole) {
      this.retractions++;
      this.errors.zelfde_gat++;
      s.exit = null;
      this.track = [];
      this.phase = 'vrij';
      this.log('terug', 'Naald langs de boog teruggetrokken door het insteekgat: geen nieuwe kracht, wel een gat zonder steek.');
      return;
    }
    const hole = this.holeNear(at);
    if (hole) {
      this.emerge(hole.at, null, 0, hole.idx);
      return;
    }
    this.exitPress = { p: at };
    this.phase = 'uittenten';
    const t = needleTangent(this.theta, this.frame);
    this.lift(tip, t, surfaceAngle(t));
  }

  /** On the far side the tip lifts the surface before it comes out (the second peak). */
  private lift(tip: Vec3, t: Vec3, angle: number) {
    const p = this.p;
    const ep = this.exitPress as { p: Vec3 };
    const up = tip[1];
    if (up <= 0) {
      this.phase = 'in';
      this.exitPress = null;
      return;
    }
    const flat = angle < p.skidAngle;
    if (flat || planar(tip, ep.p) > p.tentSigma) ep.p = [tip[0], 0, tip[2]];
    const f = indentForce(p, up);
    const lat = this.lateral();
    this.force = { tissue: Math.max(f, lat), needle: f + p.frictionPerMm * this.lengthInTissue() + lat, kind: 'uittenten' };
    this.deform.tent = { p: ep.p, depth: -up };
    this.tearCheck(lat);
    const thr = p.exitFactor * punctureThreshold(p, angle);
    if (!flat && t[1] > 0 && f >= thr) this.emerge(ep.p, thr, indentFor(p, thr), this.addHole(ep.p));
  }

  /** The tip is out on the far side. It is a stitch only if it took both wound edges, deep enough. */
  private emerge(at: Vec3, f: number | null, up: number, idx: number) {
    const p = this.p;
    const s = this.current as Stitch;
    this.exitIdx = idx;
    s.exit = [...at];
    if (f !== null) s.exitForce = f;
    this.addTrack(at, true);
    this.exitPress = null;
    this.phase = 'uitdraaien';
    const before = s.fault;
    if (this.opts.rule) {
      // A task's own rule (round 8): a fault means no stitch, with the task's explanation.
      const verdict = this.opts.rule(s, at, this.trackPoints());
      s.fault = verdict ? verdict.fault : null;
      if (verdict && verdict.fault !== before) {
        this.faults[verdict.fault] = (this.faults[verdict.fault] ?? 0) + 1;
        this.log('fout', `${verdict.text} Draai de naald terug of eruit; spatie haalt de misplaatste hap weg.`);
      } else if (!verdict) this.log('uitsteek', f !== null ? `Uitsteek na ${nl(up, 1)} mm optillen bij ${nl(f, 2)} N.` : 'Uitsteek door een bestaand gat.');
      return;
    }
    const across = Math.sign(s.entry[2]) !== Math.sign(at[2]) && Math.abs(s.entry[2]) >= p.minBite && Math.abs(at[2]) >= p.minBite;
    s.fault = !across ? 'zijde' : s.depth < p.minDepth ? 'oppervlakkig' : null;
    if (s.fault && s.fault !== before) {
      this.errors[s.fault as Fault]++;
      this.log('fout', (s.fault === 'zijde'
        ? `Geen steek: in- en uitsteek moeten aan weerszijden van de wond liggen, elk minstens ${nl(p.minBite, 1)} mm van de rand (insteek ${nl(s.entry[2], 1)} mm, uitsteek ${nl(at[2], 1)} mm).`
        : `Geen steek: te oppervlakkig (${nl(s.depth, 1)} mm, minstens ${nl(p.minDepth, 1)} mm).`) + ' Draai de naald terug of eruit; spatie haalt de misplaatste hap weg.');
    } else if (!s.fault) {
      this.log('uitsteek', f !== null
        ? `Uitsteek op ${nl(Math.abs(at[2]), 1)} mm van de wondrand, na ${nl(up, 1)} mm optillen bij ${nl(f, 2)} N.`
        : `Uitsteek door een bestaand gat op ${nl(Math.abs(at[2]), 1)} mm van de wondrand.`);
    }
  }

  /** Tip out, needle still through the tissue: rotate it out along its curve. */
  private outStep(tip: Vec3, prev: Vec3) {
    const p = this.p;
    const s = this.current as Stitch;
    const lat = this.lateral();
    this.force = { tissue: lat, needle: p.frictionPerMm * this.lengthInTissue() + lat, kind: lat > COMPRESSION_SHOWN * p.tearForce ? 'compressie' : 'wrijving' };
    this.tearCheck(lat);
    if (tip[1] < 0) {
      const exitHole = this.holes[this.exitIdx];
      if (this.lastY >= 0 && exitHole && slitDistance(exitHole, this.arcCrossing(prev, tip)) < p.sameHole) {
        // Back in through the exit hole.
        this.phase = 'in';
        return;
      }
      // Elsewhere the threaded needle can only press the surface.
      const f = indentForce(p, -tip[1]);
      this.deform.tent = { p: [tip[0], 0, tip[2]], depth: -tip[1] };
      if (f > this.force.tissue) this.force = { tissue: f, needle: this.force.needle + f, kind: 'indrukken' };
      return;
    }
    if (!this.needleOut()) return;
    if (s.fault) {
      this.discard('De misplaatste hap is uit het weefsel; de simulatie haalt de draad weg. Nieuwe naald.');
      return;
    }
    const exit = s.exit as Vec3;
    const { v, w } = inFrame(exit, this.c, this.frame);
    const phiExit = deg(Math.atan2(v, w));
    const len = dist(this.swage(), exit);
    this.pull = { start: len, len, speed: 0, track: needleTangent(phiExit, this.frame), armed: true };
    this.phase = 'doorhalen';
    this.log('uitgedraaid', 'Naald langs de boog uit het weefsel gedraaid; de draad loopt door het steekkanaal.');
  }

  /** The needle is out; pulling it away draws the thread through the track. */
  private pullStep(dt: number) {
    const p = this.p;
    const s = this.current as Stitch;
    const pull = this.pull as Pull;
    const exit = s.exit as Vec3;
    const sw = this.swage();
    const len = dist(sw, exit);
    const v = Math.max(0, (len - pull.len) / Math.max(1e-3, dt));
    pull.speed += (v - pull.speed) * Math.min(1, dt / PULL_SMOOTH_S);
    pull.len = len;
    const tr = pull.track;
    const u: Vec3 = len > 1e-6 ? [(sw[0] - exit[0]) / len, (sw[1] - exit[1]) / len, (sw[2] - exit[2]) / len] : [...tr];
    const beta = Math.acos(Math.max(-1, Math.min(1, dot(u, tr))));
    const load = threadLoad(p, beta, pull.speed);
    // The thread presses on the hole edge towards T_out·u − T_in·t.
    const dir: Vec3 = [load.tension * u[0] - load.drag * tr[0], load.tension * u[1] - load.drag * tr[1], load.tension * u[2] - load.drag * tr[2]];
    const n = Math.hypot(dir[0], dir[1], dir[2]) || 1;
    this.force = { tissue: load.bridge, needle: load.tension, kind: 'draad' };
    this.deform.bridge = { p: exit, d: [dir[0] / n, dir[1] / n, dir[2] / n], f: load.bridge };
    s.peakForce = Math.max(s.peakForce, load.bridge);
    this.peakForce = Math.max(this.peakForce, load.bridge);
    if (load.bridge > p.cutThroughForce && pull.armed) {
      pull.armed = false;
      this.cutThroughs++;
      const h = Math.hypot(dir[0], dir[2]);
      const side = Math.sign(exit[2]) || 1;
      const hx = h > 1e-9 ? dir[0] / h : 0;
      const hz = h > 1e-9 ? dir[2] / h : -side;
      if (-side * hz > TOWARD_WOUND) {
        this.cutMarks.push({ from: [...exit], to: [exit[0], 0, 0] });
        this.holes[this.exitIdx]?.push([exit[0], 0, 0]);
        this.errors.doorgesneden++;
        this.log('doorgesneden', `De draad snijdt door de wondrand (${nl(load.bridge, 1)} N op de weefselbrug, grens ${nl(p.cutThroughForce, 1)} N): de steek is verloren. Trek rustig en in de richting van het steekkanaal.`);
        this.discard(null);
        return;
      }
      const to: Vec3 = [exit[0] + hx * p.cutStep, 0, exit[2] + hz * p.cutStep];
      this.cutMarks.push({ from: [...exit], to });
      this.holes[this.exitIdx]?.push([...to]);
      s.exit = to;
      pull.len = dist(sw, to);
      this.log('doorgesneden', `De draad scheurt het uitsteekgat ${nl(p.cutStep, 1)} mm uit (${nl(load.bridge, 1)} N op de weefselbrug). Trek rustiger en langs het steekkanaal.`);
    } else if (load.bridge < REARM_FRACTION * p.cutThroughForce) pull.armed = true;
    if (pull.len - pull.start >= p.pullLength) this.completeStitch();
  }

  /** The needle passes through hole h now (the hole lies on the part of the circle that the needle occupies). */
  private through(h: Vec3): boolean {
    const { v, w } = inFrame(h, this.c, this.frame);
    const phi = deg(Math.atan2(v, w));
    const behind = (((this.theta - phi) % 360) + 360) % 360;
    return behind <= this.p.needleArc;
  }

  /** Lateral load of this moment: the holes the needle passes through, dragged off their place by the needle. */
  private lateral(): number {
    const s = this.current;
    if (!s) return 0;
    const p = this.p;
    let worst = 0;
    for (const idx of s.exit ? [this.entryIdx, this.exitIdx] : [this.entryIdx]) {
      const hole = this.holes[idx];
      if (!hole) continue;
      const { d, q } = nearestOnSlit(hole, this.c, p.needleRadius, this.frame);
      if (!this.through(q)) continue;
      worst = Math.max(worst, d);
      if (d > 0) {
        const on = nearestOnCircle(q, this.c, p.needleRadius, this.frame);
        this.deform.drags.push({ p: q, d: [on[0] - q[0], on[1] - q[1], on[2] - q[2]], f: p.lateralK * d });
      }
    }
    return p.lateralK * worst;
  }

  /** Where the needle circle now passes through the surface, nearest to h (a torn hole ends up there). */
  private surfaceOnCircle(h: Vec3): Vec3 {
    const c = this.c;
    const r = this.p.needleRadius;
    const e2y = this.frame.e2[1];
    const sn = Math.abs(e2y) > 1e-6 ? -c[1] / (r * e2y) : Infinity;
    if (Math.abs(sn) > 1) {
      const on = nearestOnCircle(h, c, r, this.frame);
      return [on[0], 0, on[2]];
    }
    const a1 = deg(Math.asin(sn));
    const p1 = needlePoint(c, r, a1, this.frame);
    const p2 = needlePoint(c, r, 180 - a1, this.frame);
    const near = planar(h, p1) <= planar(h, p2) ? p1 : p2;
    return [near[0], 0, near[2]];
  }

  /** A hole loaded above the tear force tears along the surface to where the needle now passes. */
  private tearCheck(lat: number) {
    const s = this.current;
    if (!s) return;
    const p = this.p;
    s.peakForce = Math.max(s.peakForce, lat);
    this.peakForce = Math.max(this.peakForce, lat);
    if (lat <= p.tearForce) return;
    this.tears++;
    this.log('scheur', `Weefsel gescheurd bij ${nl(lat, 1)} N (grens ${nl(p.tearForce, 1)} N): de naald werd geschoven of zijwaarts getrokken in plaats van langs zijn boog gedraaid.`);
    // The overloaded hole tears into a slit, from where the needle pressed on it to where the needle now passes.
    const tear = (idx: number, h: Vec3): Vec3 => {
      const hole = this.holes[idx];
      if (!hole) return h;
      const { d, q } = nearestOnSlit(hole, this.c, p.needleRadius, this.frame);
      if (!this.through(q) || p.lateralK * d <= p.tearForce) return h;
      const to = this.surfaceOnCircle(q);
      this.tearMarks.push({ from: [...q], to });
      if (planar(q, hole[0] as Vec3) < planar(q, hole[hole.length - 1] as Vec3)) hole.unshift(to);
      else hole.push(to);
      return to;
    };
    s.entry = tear(this.entryIdx, s.entry);
    if (s.exit) s.exit = tear(this.exitIdx, s.exit);
  }

  /** Length of needle below the surface (mm): what friction acts on. */
  private lengthInTissue(): number {
    const p = this.p;
    const seg = (rad(p.needleArc) * p.needleRadius) / SHAFT_SAMPLES;
    let n = 0;
    for (let i = 0; i < SHAFT_SAMPLES; i++) {
      const a = needlePoint(this.c, p.needleRadius, this.theta - (p.needleArc * i) / SHAFT_SAMPLES, this.frame);
      const b = needlePoint(this.c, p.needleRadius, this.theta - (p.needleArc * (i + 1)) / SHAFT_SAMPLES, this.frame);
      if (a[1] < 0 && b[1] < 0) n++;
    }
    return n * seg;
  }

  /** The whole needle is above the surface. */
  private needleOut(): boolean {
    const p = this.p;
    for (let i = 0; i <= SHAFT_SAMPLES; i++) if (needlePoint(this.c, p.needleRadius, this.theta - (p.needleArc * i) / SHAFT_SAMPLES, this.frame)[1] < -OUT_EPS) return false;
    return true;
  }

  /**
   * Shaft contact: with the tip above the surface, a part of the needle body below it. It presses the surface in
   * (shown, with the force of the pad) and counts once per episode when deeper than the limit.
   */
  private checkShaft() {
    if (this.task === 'T0') return;
    if (this.phase !== 'vrij' && this.phase !== 'doorhalen') {
      this.shaftDown = false;
      return;
    }
    const p = this.p;
    let deepest = 0;
    for (let i = 0; i <= SHAFT_SAMPLES; i++) {
      const phi = this.theta - TIP_ZONE_DEG - ((p.needleArc - TIP_ZONE_DEG) * i) / SHAFT_SAMPLES;
      const pt = needlePoint(this.c, p.needleRadius, phi, this.frame);
      if (pt[1] < 0) {
        this.deform.shaft.push({ p: [pt[0], 0, pt[2]], depth: -pt[1] });
        deepest = Math.max(deepest, -pt[1]);
      }
    }
    if (deepest > 0 && this.force.kind === 'geen') {
      const f = indentForce(p, deepest);
      this.force = { tissue: f, needle: f, kind: 'schacht' };
    }
    const down = deepest > p.shaftContact;
    if (down && !this.shaftDown) {
      this.errors.schacht++;
      this.log('schacht', 'De naaldschacht drukt op het weefsel (strijken met de schacht): weefselschade zonder steek.');
    }
    this.shaftDown = down;
  }

  /** A fresh needle above marker k (after a stitch, or after a lost or misplaced one). */
  private freshNeedle(k: number) {
    const f = this.opts.fresh?.(k);
    if (f) {
      this.c = [...f.c];
      this.theta = f.theta;
      this.yaw = f.yaw ?? 0;
      this.roll = f.roll ?? 0;
      this.frame = needleFrame(this.yaw, this.roll);
    } else {
      const m = this.marker(k);
      this.c = [m.entry[0], this.p.needleRadius + 4, m.entry[2] - 2];
      this.theta = START_THETA;
    }
    this.resets++;
    this.resetAt.push(this.input.length);
  }

  private discard(text: string | null) {
    if (text) this.log('verwijderd', text);
    this.entryIdx = -1;
    this.exitIdx = -1;
    this.current = null;
    this.phase = 'vrij';
    this.pull = null;
    this.press = null;
    this.exitPress = null;
    this.track = [];
    this.freshNeedle(this.stitches.length);
  }

  private completeStitch() {
    const s = this.current as Stitch;
    this.entryIdx = -1;
    this.exitIdx = -1;
    s.tEnd = this.t;
    this.stitches.push(s);
    this.log('steek_klaar', this.opts.rule
      ? `Steek ${this.stitches.length} klaar; beide draadeinden gaan in volgorde naar de rand van het veld.`
      : `Steek ${this.stitches.length} klaar; de simulatie legt de knoop.`);
    this.current = null;
    this.phase = 'vrij';
    this.pull = null;
    this.track = [];
    this.stitchEnds.push(this.input.length);
    this.freshNeedle(this.stitches.length);
    if (this.stitches.length >= (this.opts.stitchesToFinish ?? this.p.t1Stitches)) this.end();
  }

  /**
   * Shortcut after the exit: rotate the needle out along its curve and pull the thread through along the track (the
   * ideal motion, so without load on the tissue bridge). A misplaced bite is removed instead (no stitch).
   */
  pullThrough(): boolean {
    // After the end nothing happens any more (and nothing is recorded, so that a replay stays the same).
    if (this.done) return false;
    this.input.push({ k: 'pull' });
    const s = this.current;
    if (this.task === 'T0' || !s || !s.exit || !this.exited) return false;
    if (s.fault) {
      this.discard('De misplaatste hap is weggehaald: geen steek. Nieuwe naald.');
      return false;
    }
    this.completeStitch();
    return true;
  }

  /** The learner ends the task (recorded as an input). */
  finish() {
    if (this.done) return;
    this.input.push({ k: 'finish' });
    this.end();
  }

  /** Round 8b: an input from a task layer on top of the physics (the landmarks of task MA). */
  recordInput(e: OkInput) {
    if (!this.done) this.input.push(e);
  }

  /** The task is over: by the learner, or because the planned number of stitches or targets is reached. */
  private end() {
    if (this.done) return;
    this.done = true;
    this.log('klaar', 'Taak afgerond.');
  }

  /** Core metrics (§10.5 level 1); targets are placeholders from the register. */
  metrics(): Metric[] {
    const p = this.p;
    const time = this.started ? this.t - this.tStart : 0;
    const path = pathLength(this.tipPath);
    const noise = this.noise.value;
    const out: Metric[] = [
      { id: 'tijd', label: 'Totale taaktijd', value: time, unit: 's', target: 'zo kort als veilig kan' },
      { id: 'weglengte', label: 'Weglengte naaldpunt', value: path, unit: 'mm', target: 'kort' },
      { id: 'deelbewegingen', label: 'Aantal deelbewegingen', value: subMovements(this.speeds, p.submoveSpeed), unit: 'n', target: 'laag' },
    ];
    if (this.task === 'T0') {
      let straight = 0;
      let from: Vec3 = this.tipPath[0] ?? [0, 0, 0];
      for (const tg of this.targets.slice(0, this.hits.length)) {
        straight += dist(from, tg);
        from = tg;
      }
      out.push({ id: 'padratio', label: 'Padratio (weg / rechte lijn)', value: straight > 0 ? path / straight : null, unit: '–', target: 'dicht bij 1' });
      out.push({ id: 'nauwkeurigheid', label: 'Gemiddelde afstand tot het doelmidden', value: this.hits.length ? this.hits.reduce((a, h) => a + h.error, 0) / this.hits.length : null, unit: 'mm', target: `< ${p.tolerance} mm` });
      out.push({ id: 'fouten', label: 'Fouten (naast het doel, door het oppervlak geprikt)', value: this.misses + this.pricks, unit: 'n', target: '0' });
    } else {
      const s = this.stitches;
      const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
      const known = (xs: (number | null)[]) => xs.filter((x): x is number => x !== null);
      const spacing = s.slice(1).map((x, i) => Math.abs(x.entry[0] - (s[i] as Stitch).entry[0]));
      const bites = s.flatMap((x) => [Math.abs(x.entry[2]), x.exit ? Math.abs(x.exit[2]) : 0]);
      out.push({ id: 'tijd_per_steek', label: 'Tijd per steek', value: mean(s.map((x) => (x.tEnd ?? x.tStart) - x.tStart)), unit: 's', target: 'kort' });
      out.push({ id: 'insteekhoek', label: 'Insteekhoek (90° = loodrecht)', value: mean(s.map((x) => x.entryAngle)), unit: '°', target: `≈ ${p.entryAngleIdeal}°` });
      out.push({ id: 'prikkracht', label: 'Kracht bij het prikken (modelwaarde)', value: mean(known(s.map((x) => x.punctureForce))), unit: 'N', target: `≈ ${nl(p.punctureForce, 1)} N loodrecht; schuiner vraagt meer` });
      out.push({ id: 'indrukking', label: 'Indrukking vóór het prikken (modelwaarde)', value: mean(known(s.map((x) => x.punctureDepth))), unit: 'mm', target: `≈ ${nl(indentFor(p, p.punctureForce), 1)} mm loodrecht` });
      out.push({ id: 'passages', label: 'Naaldpassages per steek', value: mean(s.map((x) => x.passes)), unit: 'n', target: '1' });
      out.push({ id: 'diepte', label: 'Steekdiepte', value: mean(s.map((x) => x.depth)), unit: 'mm', target: `< ${p.thickness} mm (niet door het kussen)` });
      out.push({ id: 'steekafstand', label: 'Steekafstand', value: mean(spacing), unit: 'mm', target: `≈ ${p.spacingTarget} mm` });
      out.push({ id: 'randafstand', label: 'Afstand in- en uitsteek tot de wondrand', value: mean(bites), unit: 'mm', target: `≈ ${p.biteTarget} mm` });
      out.push({ id: 'regelmaat', label: 'Regelmaat (variatiecoëfficiënt randafstand)', value: bites.length > 1 ? cv(bites) : null, unit: '%', target: 'laag' });
      out.push({ id: 'piekkracht', label: 'Grootste belasting van het weefsel (modelwaarde)', value: this.peakForce, unit: 'N', target: `< ${nl(p.tearForce, 1)} N (scheurgrens)` });
      const e = this.errors;
      out.push({
        id: 'fouten', label: 'Fouten (scheuren, teruggetrokken, geen wondrand gevat, te oppervlakkig, door het kussen, schachtcontact, draad doorgesneden)',
        value: this.tears + e.zelfde_gat + e.zijde + e.oppervlakkig + e.te_diep + e.schacht + this.cutThroughs, unit: 'n', target: '0',
        note: `scheuren ${this.tears} · teruggetrokken ${e.zelfde_gat} · wondrand niet gevat ${e.zijde} · te oppervlakkig ${e.oppervlakkig} · door het kussen ${e.te_diep} · schacht ${e.schacht} · draad doorgesneden ${this.cutThroughs} (steek verloren ${e.doorgesneden}) · weggegleden zonder te prikken ${this.skids} (telt niet als fout)`,
      });
    }
    out.push({
      id: 'ruisvloer', label: 'Ruisvloer van de invoer', value: noise, unit: 'mm', target: 'informatief',
      note: 'Muis op een desktop: geen trackingruis. Maten die niet duidelijk boven de ruisvloer uitkomen (zoals tremor) worden niet getoond.',
    });
    return out;
  }
}
