/**
 * Round 11.2a: the wound in the pad, and the forceps that grasps one of its edges and everts it
 * (docs/rondes/ronde-11.md, part C). The design is the proposal of the subagent fysica-ontwerper from the measurement
 * in scripts/dev/r11_2/, rebuilt for the product: an own model choice, no source checked.
 *
 * - The needle keeps the pad of round 11.1 (kussen.ts), unchanged. The forceps pulls on a mesh of its own, the wound
 *   mesh: the same grid and the same linear elasticity, with the nodes on the plane of the wound (z = 0) doubled over
 *   the wound's length and down to the cut's depth, so that the two walls move apart, and with the bottom lying loose
 *   on a strip along the wound. Side A is z < 0 and takes the copies. Factored once (banded Cholesky) and shared.
 * - A grasp is six couplings on a patch of one edge: the weighted mean displacement of the patch (3) and its
 *   least-squares rotation (3). The rows are made when the forceps closes, each with its full solution K⁻¹c; a step
 *   then costs a 6 × 6 system and a sum of six fields, no substitution.
 * - The linear solution cannot turn: a rotation becomes shear and the cells swell. So the shape is rebuilt. Each
 *   tetrahedron takes the gradient F = exp(ω)·(I + ε) from the linear ∇u = ε + ω (symmetric plus skew): the true
 *   rotation with the same strain. The node positions are the least-squares solution of ∇x = F, one scalar Poisson
 *   system per coordinate with a fixed factorisation, with the weighted centre of the patch held where the forceps
 *   holds it. No iterations and no memory: the shape is a function of the pose of the forceps since it closed. Only a
 *   strip round the grasp is rebuilt; the nodes outside it keep their linear place.
 * - The walls of the wound cannot pass through each other: every doubled pair of nodes near the grasp has a one-sided
 *   coupling on its gap, with its solution made once per mesh.
 * - The force of the grasp is the multiplier of its three translation rows (N), its moment that of the rotation rows
 *   (N·mm): model values, whose scale hangs on E of the pad.
 *
 * Units: mm, N, N/mm², radians inside (degrees at the register). Every value comes from the register (`WondParams`);
 * the numbers in this file are structural.
 */
import { KussenFout, type MeshSpec } from './kussen';

export type V3 = [number, number, number];
/** The two edges of the wound: A is z < 0, B is z > 0. */
export type Zijde = 'A' | 'B';

/** The wound and the grasp (register `or.wond_*` and `pincet.greep_*`, all placeholders). */
export interface WondParams {
  /** Length of the wound along x, centred on the pad (mm). */
  length: number;
  /** How deep the cut goes from the surface (mm); the thickness of the pad or more is through and through. */
  depth: number;
  /** The bottom lies loose (not glued to the table) within this distance of the wound, on each side (mm). */
  free: number;
  /** The patch of a grasp: Gaussian along the wound (σ, mm), from the edge this far into the tissue, this deep. */
  graspSigma: number;
  graspBite: number;
  graspDepth: number;
  /** The edge slips out of the forceps at this force (N). */
  holdForce: number;
  /** ...and when the forceps has turned further than this since it closed (°): beyond it the model is not shown. */
  maxAngle: number;
  /** The walls are kept apart within this distance of the grasp along the wound (mm). */
  contactReach: number;
  /** The strip that is rebuilt: this far along the wound from the grasp, this far into the tissue, this far across the wound (mm). */
  stripAlong: number;
  stripInto: number;
  stripAcross: number;
  /** The loose bottom may be pushed this far below the table before the edge slips (mm). */
  tableSlack: number;
  /** A cell of the wound mesh may grow to this multiple of its rest volume before the edge slips (tegenlezing 11.2a, L2 T1). */
  maxVolume: number;
  /** Round 11.2b: the fixed number of rounds of the way back from a point in space to the rest surface of the held edge. */
  terugRondes: number;
  /** Round 11.2b: the width of rest surface over which the slope the needle reads is averaged (mm). */
  helling: number;
}

export type WondIds = Record<keyof WondParams, string>;

/** The sizes that make a wound mesh (two attempts with the same sizes share it). */
export interface WondSpec {
  xs: number[];
  ys: number[];
  zs: number[];
  young: number;
  poisson: number;
  /** The cut: x strictly between x0 and x1, from the surface down to `depth`. */
  x0: number;
  x1: number;
  depth: number;
  free: number;
  /** Where the grid is fine along the wound: a grasp needs its patch inside it. */
  fine: { x0: number; x1: number };
}

/** Corners of a hexahedron and its two five-tetrahedron splits, as in kussen.ts (the same mesh but for the cut). */
const CORNERS = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]] as const;
const SPLIT_EVEN = [[0, 1, 2, 4], [1, 3, 2, 7], [1, 4, 5, 7], [2, 4, 6, 7], [1, 2, 4, 7]] as const;
const SPLIT_ODD = [[1, 0, 3, 5], [0, 2, 3, 6], [0, 5, 4, 6], [3, 5, 7, 6], [0, 3, 5, 6]] as const;
/** Three components per node. */
const DIM = 3;
/** Four nodes per tetrahedron; 3 × 3 entries in its inverse edge matrix. */
const TET = 4;
const MAT = 9;
/** Volume of a tetrahedron is |det| / 6. */
const SIX = 6;
/** The six couplings of a grasp: three translations and three rotations. */
const GRASP_ROWS = 6;
/** Structural: rounding margin when a grid coordinate is compared with a size. */
const GRID_EPS = 1e-9;
/** The patch of a grasp reaches this many σ along the wound. */
const GRASP_REACH = 2;
/** Active-set rounds for the pairs of the walls (a pair that would pull lets go, one that overlaps joins). */
const CONTACT_ROUNDS = 30;
/** Passes in which the pairs are coupled and the shape is rebuilt, once walls overlap in the rebuilt shape. */
const CONTACT_PASSES = 1;
/** Structural: a gap smaller than this (mm) is closed, not overlapping (rounding). */
const GAP_EPS = 1e-9;
/** Below this angle (rad) the rotation formulas use their series (rounding). */
const SMALL_ANGLE = 1e-4;
/** Terms of those series: 1/2 − θ²/24, 1/6 − θ²/120 and 1 − θ²/6. */
const HALF = 0.5;
const SERIES_24 = 24;
const SERIES_120 = 120;
/** Degrees in half a turn. */
const HALF_TURN = 180;

const rad = (deg: number) => (deg * Math.PI) / HALF_TURN;
const deg = (r: number) => (r * HALF_TURN) / Math.PI;

/**
 * The wound mesh for a pad. Start checks (lesson 11): every size and divisor must be usable, and the message names the
 * register id of the value to change. `gridId` is the id of the cell size of the pad, for a grid without a plane of
 * nodes on the wound.
 */
export function wondSpec(mesh: MeshSpec, p: WondParams, thickness: number, ids: WondIds, gridId: string): WondSpec {
  const hw = -(mesh.xs[0] as number);
  for (const key of Object.keys(ids) as (keyof WondParams)[]) if (!Number.isFinite(p[key])) throw new KussenFout(`De waarde ${p[key]} is geen eindig getal: ${ids[key]}.`);
  if (!(p.length > 0) || p.length / 2 >= hw) throw new KussenFout(`De wond (${p.length} mm lang) moet een lengte hebben en binnen het kussen liggen: ${ids.length}.`);
  if (!(p.depth > 0)) throw new KussenFout(`De snede moet een diepte hebben (${p.depth} mm): ${ids.depth}.`);
  if (!(p.free >= 0) || p.free >= (mesh.zs[mesh.zs.length - 1] as number)) throw new KussenFout(`De losse strook naast de wond (${p.free} mm) moet nul of meer zijn en binnen het kussen liggen: ${ids.free}.`);
  if (!(p.graspSigma > 0) || mesh.cell > 2 * p.graspSigma) throw new KussenFout(`Het vlekje van de greep (σ ${p.graspSigma} mm) moet groter dan nul zijn en door de cel van ${mesh.cell} mm worden opgelost: ${ids.graspSigma}.`);
  if (!(p.graspBite > 0) || mesh.cell > p.graspBite) throw new KussenFout(`De hap van de greep (${p.graspBite} mm) moet minstens één cel van ${mesh.cell} mm zijn: ${ids.graspBite}.`);
  if (!(p.graspDepth > 0) || p.graspDepth > thickness) throw new KussenFout(`De diepte van de greep (${p.graspDepth} mm) moet groter dan nul zijn en binnen het kussen liggen: ${ids.graspDepth}.`);
  if (!(p.holdForce > 0)) throw new KussenFout(`De houdkracht van het pincet op weefsel (${p.holdForce} N) moet groter zijn dan nul: ${ids.holdForce}.`);
  if (!(p.maxAngle > 0) || !(p.maxAngle < HALF_TURN)) throw new KussenFout(`De grootste draai van een greep (${p.maxAngle}°) ligt buiten (0; 180): ${ids.maxAngle}.`);
  if (!(p.contactReach >= 0)) throw new KussenFout(`Het bereik van het contact tussen de wondwanden (${p.contactReach} mm) moet nul of meer zijn: ${ids.contactReach}.`);
  if (!(p.stripAlong > 0)) throw new KussenFout(`De strook van de herbouw langs de wond (${p.stripAlong} mm) moet groter zijn dan nul: ${ids.stripAlong}.`);
  if (!(p.stripInto > p.graspBite)) throw new KussenFout(`De strook van de herbouw (${p.stripInto} mm het weefsel in) moet verder reiken dan de hap van de greep: ${ids.stripInto}.`);
  if (!(p.stripAcross >= 0)) throw new KussenFout(`De strook van de herbouw over de wond (${p.stripAcross} mm) moet nul of meer zijn: ${ids.stripAcross}.`);
  if (!(p.maxVolume > 1)) throw new KussenFout(`Het grootste volume van een cel bij een greep (${p.maxVolume} keer het rustvolume) moet groter zijn dan één: ${ids.maxVolume}.`);
  if (!(Number.isInteger(p.terugRondes) && p.terugRondes >= 1)) throw new KussenFout(`Het aantal rondes van de weg terug (${p.terugRondes}) moet een geheel getal van minstens één zijn: ${ids.terugRondes}.`);
  if (!(p.helling > 0)) throw new KussenFout(`De breedte waarover de helling van de rand wordt gemiddeld (${p.helling} mm) moet groter zijn dan nul: ${ids.helling}.`);
  if (!(p.tableSlack >= 0)) throw new KussenFout(`De speling onder de losse bodem (${p.tableSlack} mm) moet nul of meer zijn: ${ids.tableSlack}.`);
  if (!mesh.zs.some((z) => Math.abs(z) < GRID_EPS)) throw new KussenFout(`Het rooster van het kussen heeft geen knopenvlak op de wond (z = 0): ${gridId}.`);
  return { xs: mesh.xs, ys: mesh.ys, zs: mesh.zs, young: mesh.young, poisson: mesh.poisson, x0: -p.length / 2, x1: p.length / 2, depth: p.depth, free: p.free, fine: { x0: mesh.zone.x0, x1: mesh.zone.x1 } };
}

/** One coupling on the wound mesh: its sparse row and its full solution K⁻¹c on the free dofs. */
export interface Rij { dofs: Int32Array; wt: Float64Array; v: Float64Array }

/** In-place banded Cholesky of the lower band `L` (row r, column s at L[r·(bw+1) + bw − r + s]); returns 1/diag. */
function factorBand(L: Float64Array, nd: number, bw: number): Float64Array {
  const w = bw + 1;
  const invD = new Float64Array(nd);
  for (let i = 0; i < nd; i++) {
    const ri = i * w + bw - i;
    const j0 = Math.max(0, i - bw);
    for (let j = j0; j <= i; j++) {
      const rj = j * w + bw - j;
      let s = L[ri + j] as number;
      for (let k = Math.max(j0, j - bw); k < j; k++) s -= (L[ri + k] as number) * (L[rj + k] as number);
      if (j < i) L[ri + j] = s * (invD[j] as number);
      else {
        if (!(s > 0)) throw new KussenFout(`De stijfheid van de wondmaas is niet positief bij vrijheidsgraad ${i} (${s}).`);
        L[ri + i] = Math.sqrt(s);
        invD[i] = 1 / (L[ri + i] as number);
      }
    }
  }
  return invD;
}

/** Solve L·Lᵀ x = rhs in place; `first` is the first entry of rhs that is not zero. */
function solveBand(L: Float64Array, invD: Float64Array, nd: number, bw: number, v: Float64Array, first: number) {
  const w = bw + 1;
  for (let i = first; i < nd; i++) {
    const ri = i * w + bw - i;
    let s = v[i] as number;
    for (let j = Math.max(first, i - bw); j < i; j++) s -= (L[ri + j] as number) * (v[j] as number);
    v[i] = s * (invD[i] as number);
  }
  for (let i = nd - 1; i >= 0; i--) {
    const ri = i * w + bw - i;
    const a = (v[i] as number) * (invD[i] as number);
    v[i] = a;
    if (a === 0) continue;
    for (let j = Math.max(0, i - bw); j < i; j++) v[j] = (v[j] as number) - (L[ri + j] as number) * a;
  }
}

/** Solve a small dense system by Gaussian elimination with partial pivoting. */
function solveDense(A0: number[][], b0: number[]): number[] {
  const m = b0.length;
  const A = A0.map((r) => [...r]);
  const b = [...b0];
  for (let i = 0; i < m; i++) {
    let p = i;
    for (let k = i + 1; k < m; k++) if (Math.abs((A[k] as number[])[i] as number) > Math.abs((A[p] as number[])[i] as number)) p = k;
    if (p !== i) {
      const row = A[i] as number[];
      A[i] = A[p] as number[];
      A[p] = row;
      const v = b[i] as number;
      b[i] = b[p] as number;
      b[p] = v;
    }
    for (let k = i + 1; k < m; k++) {
      const f = ((A[k] as number[])[i] as number) / ((A[i] as number[])[i] as number);
      if (f === 0) continue;
      for (let c = i; c < m; c++) (A[k] as number[])[c] = ((A[k] as number[])[c] as number) - f * ((A[i] as number[])[c] as number);
      b[k] = (b[k] as number) - f * (b[i] as number);
    }
  }
  for (let i = m - 1; i >= 0; i--) {
    let s = b[i] as number;
    for (let c = i + 1; c < m; c++) s -= ((A[i] as number[])[c] as number) * (b[c] as number);
    b[i] = s / ((A[i] as number[])[i] as number);
  }
  return b;
}

/** d = R̃(w)·u with R̃(w) = ∫₀¹ exp(s·[w]×) ds = I + (1 − cos θ)/θ² [w]× + (θ − sin θ)/θ³ [w]×². */
function warpVec(w: V3, u: V3): V3 {
  const th2 = w[0] * w[0] + w[1] * w[1] + w[2] * w[2];
  const th = Math.sqrt(th2);
  const a = th < SMALL_ANGLE ? HALF - th2 / SERIES_24 : (1 - Math.cos(th)) / th2;
  const b = th < SMALL_ANGLE ? 1 / SIX - th2 / SERIES_120 : (th - Math.sin(th)) / (th2 * th);
  const c1: V3 = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
  const c2: V3 = [w[1] * c1[2] - w[2] * c1[1], w[2] * c1[0] - w[0] * c1[2], w[0] * c1[1] - w[1] * c1[0]];
  return [u[0] + a * c1[0] + b * c2[0], u[1] + a * c1[1] + b * c2[1], u[2] + a * c1[2] + b * c2[2]];
}

function inv3(m: number[]): number[] {
  const [a, b, c, d, e, f, g, h, i] = m as [number, number, number, number, number, number, number, number, number];
  const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  return [(e * i - f * h) / det, (c * h - b * i) / det, (b * f - c * e) / det, (f * g - d * i) / det, (a * i - c * g) / det, (c * d - a * f) / det, (d * h - e * g) / det, (b * g - a * h) / det, (a * e - b * d) / det];
}

const mul3 = (m: number[], v: V3): V3 => [
  (m[0] as number) * v[0] + (m[1] as number) * v[1] + (m[2] as number) * v[2],
  (m[3] as number) * v[0] + (m[4] as number) * v[1] + (m[DIM + 2] as number) * v[2],
  (m[SIX] as number) * v[0] + (m[SIX + 1] as number) * v[1] + (m[SIX + 2] as number) * v[2],
];

/** exp([w]×) as a matrix (row-major). */
export function rotMat(w: V3): number[] {
  const th = Math.hypot(w[0], w[1], w[2]);
  if (th === 0) return [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const k: V3 = [w[0] / th, w[1] / th, w[2] / th];
  const c = Math.cos(th);
  const s = Math.sin(th);
  const v = 1 - c;
  return [
    c + k[0] * k[0] * v, k[0] * k[1] * v - k[2] * s, k[0] * k[2] * v + k[1] * s,
    k[1] * k[0] * v + k[2] * s, c + k[1] * k[1] * v, k[1] * k[2] * v - k[0] * s,
    k[2] * k[0] * v - k[1] * s, k[2] * k[1] * v + k[0] * s, c + k[2] * k[2] * v,
  ];
}

/**
 * The rotation vector of a rotation matrix (row-major): its axis times its angle, the angle between 0 and π. Near half a
 * turn the axis comes from the diagonal; a grasp never gets there (the edge slips at `maxAngle`, below 180°).
 */
export function rotVec(R: number[]): V3 {
  const tr = (R[0] as number) + (R[4] as number) + (R[SIX + 2] as number);
  const c = Math.max(-1, Math.min(1, (tr - 1) / 2));
  const th = Math.acos(c);
  const ax: V3 = [(R[SIX + 1] as number) - (R[DIM + 2] as number), (R[2] as number) - (R[SIX] as number), (R[DIM] as number) - (R[1] as number)];
  const s2 = Math.hypot(ax[0], ax[1], ax[2]);
  if (th < SMALL_ANGLE) return [ax[0] / 2, ax[1] / 2, ax[2] / 2];
  if (s2 < SMALL_ANGLE) {
    // Half a turn: the axis from R + I (its largest column), the sign free.
    const d: V3 = [(R[0] as number) + 1, (R[4] as number) + 1, (R[SIX + 2] as number) + 1];
    const i = d[0] >= d[1] && d[0] >= d[2] ? 0 : d[1] >= d[2] ? 1 : 2;
    const col: V3 = [(R[i] as number) + (i === 0 ? 1 : 0), (R[DIM + i] as number) + (i === 1 ? 1 : 0), (R[SIX + i] as number) + (i === 2 ? 1 : 0)];
    const n = Math.hypot(col[0], col[1], col[2]);
    return [(col[0] / n) * th, (col[1] / n) * th, (col[2] / n) * th];
  }
  return [(ax[0] / s2) * th, (ax[1] / s2) * th, (ax[2] / s2) * th];
}

/** The pad of round 11.1 with a cut on the wound and a loose strip of its bottom, factored once. */
export class WondMaas {
  readonly nx: number;
  readonly ny: number;
  readonly nz: number;
  /** Grid nodes, then the copies on side A of the cut. */
  readonly n0: number;
  readonly n: number;
  readonly X: Float64Array;
  /** For a grid node on the cut: its copy on side A (−1 without one). */
  readonly copyA: Int32Array;
  readonly tets: Int32Array;
  readonly vol: Float64Array;
  private readonly B: Float64Array;
  /** First dof of a node (−1: glued to the table). */
  readonly dof: Int32Array;
  /** For every free dof: its place in an array of three per node. */
  readonly slot: Int32Array;
  /** The free nodes in the order of their dofs. */
  readonly nodeOf: Int32Array;
  readonly nd: number;
  readonly bw: number;
  /** The plane of grid nodes on the wound. */
  readonly kc: number;
  /** The nodes of the bottom that lie loose. */
  readonly loose: Int32Array;
  private readonly L: Float64Array;
  private readonly invD: Float64Array;
  /** The gap couplings of the doubled pairs, made when first asked for (by grid node). */
  private readonly pairs = new Map<number, Rij>();

  constructor(readonly spec: WondSpec) {
    const { xs, ys, zs } = spec;
    this.nx = xs.length - 1;
    this.ny = ys.length - 1;
    this.nz = zs.length - 1;
    const n0 = (this.n0 = (this.nx + 1) * (this.ny + 1) * (this.nz + 1));
    this.kc = zs.findIndex((z) => Math.abs(z) < GRID_EPS);
    const thickness = -(ys[0] as number);
    const through = spec.depth >= thickness - GRID_EPS;
    const along = (i: number) => (xs[i] as number) > spec.x0 + GRID_EPS && (xs[i] as number) < spec.x1 - GRID_EPS;
    // The front of the cut and its two ends stay single nodes.
    const isCut = (i: number, j: number) => along(i) && (ys[j] as number) > -spec.depth - GRID_EPS && (j > 0 || through);
    const copyA = (this.copyA = new Int32Array(n0).fill(-1));
    let n = n0;
    for (let i = 0; i <= this.nx; i++) for (let j = 0; j <= this.ny; j++) if (isCut(i, j)) copyA[this.node(i, j, this.kc)] = n++;
    this.n = n;
    this.X = new Float64Array(DIM * n);
    this.dof = new Int32Array(n).fill(-1);
    const nodeOf: number[] = [];
    const loose: number[] = [];
    const free = (i: number, j: number, k: number) => j > 0 || (spec.free > 0 && along(i) && Math.abs(zs[k] as number) < spec.free - GRID_EPS);
    let nd = 0;
    for (let i = 0; i <= this.nx; i++) for (let k = 0; k <= this.nz; k++) for (let j = 0; j <= this.ny; j++) {
      const a = this.node(i, j, k);
      const twins = (copyA[a] as number) >= 0 ? [copyA[a] as number, a] : [a];
      for (const b of twins) {
        this.X[DIM * b] = xs[i] as number;
        this.X[DIM * b + 1] = ys[j] as number;
        this.X[DIM * b + 2] = zs[k] as number;
        if (!free(i, j, k)) continue;
        this.dof[b] = nd;
        nd += DIM;
        nodeOf.push(b);
        if (j === 0) loose.push(b);
      }
    }
    this.nd = nd;
    this.nodeOf = Int32Array.from(nodeOf);
    this.loose = Int32Array.from(loose);
    this.slot = new Int32Array(nd);
    for (let d = 0; d < nd; d++) this.slot[d] = DIM * (nodeOf[Math.floor(d / DIM)] as number) + (d % DIM);
    const tets: number[] = [];
    for (let i = 0; i < this.nx; i++) for (let j = 0; j < this.ny; j++) for (let k = 0; k < this.nz; k++) {
      const c = CORNERS.map(([dx, dy, dz]) => {
        const g = this.node(i + dx, j + dy, k + dz);
        // A cell on side A takes the copies of the nodes on the plane of the wound.
        return k + 1 === this.kc && dz === 1 && (copyA[g] as number) >= 0 ? (copyA[g] as number) : g;
      });
      for (const t of (i + j + k) % 2 === 0 ? SPLIT_EVEN : SPLIT_ODD) tets.push(c[t[0]] as number, c[t[1]] as number, c[t[2]] as number, c[t[3]] as number);
    }
    const nt = tets.length / TET;
    this.tets = Int32Array.from(tets);
    this.vol = new Float64Array(nt);
    this.B = new Float64Array(MAT * nt);
    for (let t = 0; t < nt; t++) {
      if (this.fillB(t) < 0) {
        const s = this.tets[TET * t + 1] as number;
        this.tets[TET * t + 1] = this.tets[TET * t + 2] as number;
        this.tets[TET * t + 2] = s;
        this.fillB(t);
      }
    }
    let bw = 0;
    for (let t = 0; t < nt; t++) for (let a = 0; a < TET; a++) for (let b = 0; b < TET; b++) {
      const p = this.dof[this.tets[TET * t + a] as number] as number;
      const q = this.dof[this.tets[TET * t + b] as number] as number;
      if (p >= 0 && q >= 0 && p - q + 2 > bw) bw = p - q + 2;
    }
    this.bw = bw;
    this.L = new Float64Array(nd * (bw + 1));
    this.assemble();
    this.invD = factorBand(this.L, nd, bw);
  }

  node(i: number, j: number, k: number): number {
    return (i * (this.nz + 1) + k) * (this.ny + 1) + j;
  }

  /** The node at grid place (i, j, k) as seen from a side: on the plane of the wound side A has its own copy. */
  nodeOn(i: number, j: number, k: number, side: Zijde): number {
    const g = this.node(i, j, k);
    return side === 'A' && k === this.kc && (this.copyA[g] as number) >= 0 ? (this.copyA[g] as number) : g;
  }

  private fillB(t: number): number {
    const a = this.X;
    const T = this.tets;
    const i0 = DIM * (T[TET * t] as number);
    const i1 = DIM * (T[TET * t + 1] as number);
    const i2 = DIM * (T[TET * t + 2] as number);
    const i3 = DIM * (T[TET * t + DIM] as number);
    const m00 = (a[i1] as number) - (a[i0] as number); const m10 = (a[i1 + 1] as number) - (a[i0 + 1] as number); const m20 = (a[i1 + 2] as number) - (a[i0 + 2] as number);
    const m01 = (a[i2] as number) - (a[i0] as number); const m11 = (a[i2 + 1] as number) - (a[i0 + 1] as number); const m21 = (a[i2 + 2] as number) - (a[i0 + 2] as number);
    const m02 = (a[i3] as number) - (a[i0] as number); const m12 = (a[i3 + 1] as number) - (a[i0 + 1] as number); const m22 = (a[i3 + 2] as number) - (a[i0 + 2] as number);
    const det = m00 * (m11 * m22 - m12 * m21) - m01 * (m10 * m22 - m12 * m20) + m02 * (m10 * m21 - m11 * m20);
    const d = 1 / det;
    this.B.set([
      (m11 * m22 - m12 * m21) * d, (m02 * m21 - m01 * m22) * d, (m01 * m12 - m02 * m11) * d,
      (m12 * m20 - m10 * m22) * d, (m00 * m22 - m02 * m20) * d, (m02 * m10 - m00 * m12) * d,
      (m10 * m21 - m11 * m20) * d, (m01 * m20 - m00 * m21) * d, (m00 * m11 - m01 * m10) * d,
    ], MAT * t);
    this.vol[t] = Math.abs(det) / SIX;
    return det;
  }

  /** Gradients of the four shape functions of a tetrahedron (G[3a + c] = ∂N_a/∂X_c). */
  gradients(t: number, G: Float64Array) {
    const o = MAT * t;
    const B = this.B;
    for (let c = 0; c < DIM; c++) {
      G[DIM + c] = B[o + c] as number;
      G[2 * DIM + c] = B[o + DIM + c] as number;
      G[DIM * DIM + c] = B[o + 2 * DIM + c] as number;
      G[c] = -((G[DIM + c] as number) + (G[2 * DIM + c] as number) + (G[DIM * DIM + c] as number));
    }
  }

  private assemble() {
    const bw = this.bw;
    const w = bw + 1;
    const L = this.L;
    const G = new Float64Array(TET * DIM);
    const nu = this.spec.poisson;
    const mu = this.spec.young / (2 * (1 + nu));
    const la = (this.spec.young * nu) / ((1 + nu) * (1 - 2 * nu));
    for (let t = 0; t < this.vol.length; t++) {
      this.gradients(t, G);
      const V = this.vol[t] as number;
      for (let a = 0; a < TET; a++) {
        const p = this.dof[this.tets[TET * t + a] as number] as number;
        if (p < 0) continue;
        for (let b = 0; b < TET; b++) {
          const q = this.dof[this.tets[TET * t + b] as number] as number;
          if (q < 0) continue;
          const ga = DIM * a;
          const gb = DIM * b;
          const d = (G[ga] as number) * (G[gb] as number) + (G[ga + 1] as number) * (G[gb + 1] as number) + (G[ga + 2] as number) * (G[gb + 2] as number);
          for (let i = 0; i < DIM; i++) for (let k = 0; k < DIM; k++) {
            const r = p + i;
            const s = q + k;
            if (s > r) continue;
            const kab = mu * ((i === k ? d : 0) + (G[ga + k] as number) * (G[gb + i] as number)) + la * (G[ga + i] as number) * (G[gb + k] as number);
            L[r * w + bw - r + s] = (L[r * w + bw - r + s] as number) + V * kab;
          }
        }
      }
    }
  }

  /** A coupling from (node, component, weight) triples, with its full solution K⁻¹c. Glued nodes drop out. */
  rij(entries: [number, number, number][]): Rij {
    const acc = new Map<number, number>();
    for (const [a, comp, wgt] of entries) {
      const d0 = this.dof[a] as number;
      if (d0 < 0) continue;
      acc.set(d0 + comp, (acc.get(d0 + comp) ?? 0) + wgt);
    }
    const dofs = Int32Array.from(acc.keys());
    const wt = Float64Array.from(acc.values());
    const v = new Float64Array(this.nd);
    let first = this.nd;
    dofs.forEach((d, m) => {
      v[d] = wt[m] as number;
      if (d < first) first = d;
    });
    solveBand(this.L, this.invD, this.nd, this.bw, v, first);
    return { dofs, wt, v };
  }

  /** The gap coupling of the doubled pair at grid node g: u_z of side B minus u_z of side A. */
  paar(g: number): Rij {
    let r = this.pairs.get(g);
    if (!r) {
      r = this.rij([[g, 2, 1], [this.copyA[g] as number, 2, -1]]);
      this.pairs.set(g, r);
    }
    return r;
  }

  /**
   * Make at most `max` of the gap couplings that are not there yet, so that a first grasp does not have to (each takes
   * one substitution). Returns whether all are made. The result of a grasp does not depend on it.
   */
  voorbereiden(max: number): boolean {
    let made = 0;
    for (let g = 0; g < this.n0; g++) {
      const a = this.copyA[g] as number;
      if (a < 0 || this.pairs.has(g) || ((this.dof[a] as number) < 0 && (this.dof[g] as number) < 0)) continue;
      if (made >= max) return false;
      this.paar(g);
      made++;
    }
    return true;
  }

  /** The grid nodes of the doubled pairs within `reach` of x along the wound that can move. */
  parenBij(x: number, reach: number): number[] {
    const out: number[] = [];
    for (let g = 0; g < this.n0; g++) {
      const a = this.copyA[g] as number;
      if (a < 0 || Math.abs((this.X[DIM * g] as number) - x) > reach) continue;
      if ((this.dof[a] as number) < 0 && (this.dof[g] as number) < 0) continue;
      out.push(g);
    }
    return out;
  }

  /** Volume of tetrahedron t at the node positions x, as a fraction of its rest volume (negative: turned inside out). */
  volumeRatio(t: number, x: Float64Array): number {
    const T = this.tets;
    const i0 = DIM * (T[TET * t] as number);
    const i1 = DIM * (T[TET * t + 1] as number);
    const i2 = DIM * (T[TET * t + 2] as number);
    const i3 = DIM * (T[TET * t + DIM] as number);
    const ax = (x[i1] as number) - (x[i0] as number); const ay = (x[i1 + 1] as number) - (x[i0 + 1] as number); const az = (x[i1 + 2] as number) - (x[i0 + 2] as number);
    const bx = (x[i2] as number) - (x[i0] as number); const by = (x[i2 + 1] as number) - (x[i0 + 1] as number); const bz = (x[i2 + 2] as number) - (x[i0 + 2] as number);
    const cx = (x[i3] as number) - (x[i0] as number); const cy = (x[i3 + 1] as number) - (x[i0 + 1] as number); const cz = (x[i3 + 2] as number) - (x[i0 + 2] as number);
    return (ax * (by * cz - bz * cy) - bx * (ay * cz - az * cy) + cx * (ay * bz - az * by)) / SIX / (this.vol[t] as number);
  }

  /** Centre of a tetrahedron at rest. */
  centre(t: number): V3 {
    const c: V3 = [0, 0, 0];
    for (let a = 0; a < TET; a++) for (let i = 0; i < DIM; i++) c[i] = (c[i] as number) + (this.X[DIM * (this.tets[TET * t + a] as number) + i] as number) / TET;
    return c;
  }
}

const meshes = new Map<string, WondMaas>();

/** The wound mesh for a spec, shared between attempts (factoring it takes most of a second). */
export function wondMaasFor(spec: WondSpec): WondMaas {
  const key = JSON.stringify(spec);
  let m = meshes.get(key);
  if (!m) {
    m = new WondMaas(spec);
    meshes.set(key, m);
  }
  return m;
}

/** The six couplings of a grasp on the patch of one edge round x. */
interface Greep {
  x: number;
  side: Zijde;
  nodes: number[];
  wt: number[];
  /** Weighted centre of the patch at rest. */
  c: V3;
  /** Translation x, y, z and rotation about x, y, z. */
  rows: Rij[];
  /** S = Cᵀ K⁻¹ C of the six rows. */
  S: number[][];
}

/** The value of a coupling in a solution on the free dofs. */
const valueOf = (row: Rij, v: Float64Array): number => {
  let s = 0;
  for (let m = 0; m < row.dofs.length; m++) s += (row.wt[m] as number) * (v[row.dofs[m] as number] as number);
  return s;
};

function maakGreep(m: WondMaas, x: number, side: Zijde, p: WondParams): Greep {
  const { xs, ys, zs } = m.spec;
  const trib = (a: number[], i: number) => ((i < a.length - 1 ? (a[i + 1] as number) - (a[i] as number) : 0) + (i > 0 ? (a[i] as number) - (a[i - 1] as number) : 0)) / 2;
  const nodes: number[] = [];
  const wt: number[] = [];
  let sum = 0;
  const sgn = side === 'A' ? -1 : 1;
  for (let i = 0; i <= m.nx; i++) {
    const dx = (xs[i] as number) - x;
    if (Math.abs(dx) > GRASP_REACH * p.graspSigma) continue;
    for (let k = 0; k <= m.nz; k++) {
      const into = sgn * (zs[k] as number);
      if (into < -GRID_EPS || into > p.graspBite + GRID_EPS) continue;
      for (let j = 1; j <= m.ny; j++) {
        if ((ys[j] as number) < -p.graspDepth - GRID_EPS) continue;
        // A node on the edge itself carries half a cell.
        const g = Math.exp(-(dx * dx) / (2 * p.graspSigma * p.graspSigma)) * trib(xs, i) * (k === m.kc ? trib(zs, k) / 2 : trib(zs, k)) * trib(ys, j);
        nodes.push(m.nodeOn(i, j, k, side));
        wt.push(g);
        sum += g;
      }
    }
  }
  for (let q = 0; q < wt.length; q++) wt[q] = (wt[q] as number) / sum;
  const c: V3 = [0, 0, 0];
  nodes.forEach((a, q) => { for (let i = 0; i < DIM; i++) c[i] = (c[i] as number) + (wt[q] as number) * (m.X[DIM * a + i] as number); });
  // Least-squares rotation of the patch: ω = J⁻¹ Σ w r × u, with J = Σ w (|r|² I − r rᵀ).
  const J = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  const rs: V3[] = nodes.map((a) => [(m.X[DIM * a] as number) - c[0], (m.X[DIM * a + 1] as number) - c[1], (m.X[DIM * a + 2] as number) - c[2]]);
  rs.forEach((r, q) => {
    const w = wt[q] as number;
    const r2 = r[0] * r[0] + r[1] * r[1] + r[2] * r[2];
    for (let i = 0; i < DIM; i++) for (let k = 0; k < DIM; k++) J[DIM * i + k] = (J[DIM * i + k] as number) + w * ((i === k ? r2 : 0) - (r[i] as number) * (r[k] as number));
  });
  const Ji = inv3(J);
  const rows: Rij[] = [];
  for (let comp = 0; comp < DIM; comp++) rows.push(m.rij(nodes.map((a, q) => [a, comp, wt[q] as number])));
  for (let a = 0; a < DIM; a++) {
    const entries: [number, number, number][] = [];
    rs.forEach((r, q) => {
      const w = wt[q] as number;
      // The coefficients of u in (r × u)_x, (r × u)_y and (r × u)_z.
      const cx: V3 = [0, -r[2], r[1]];
      const cy: V3 = [r[2], 0, -r[0]];
      const cz: V3 = [-r[1], r[0], 0];
      for (let s = 0; s < DIM; s++) entries.push([nodes[q] as number, s, w * ((Ji[DIM * a] as number) * (cx[s] as number) + (Ji[DIM * a + 1] as number) * (cy[s] as number) + (Ji[DIM * a + 2] as number) * (cz[s] as number))]);
    });
    rows.push(m.rij(entries));
  }
  const S = rows.map((p1) => rows.map((q1) => valueOf(p1, q1.v)));
  return { x, side, nodes, wt, c, rows, S };
}

/**
 * The shape rebuilt from rotation and strain in a region of the mesh: per tetrahedron F = exp(ω)·(I + ε), the nodes from
 * one scalar Poisson system per coordinate. Nodes outside the region keep their linear place X + u.
 */
class Herbouw {
  readonly ns: number;
  private readonly bw: number;
  private readonly L: Float64Array;
  private readonly invD: Float64Array;
  /** Scalar index of a node (−1: its place is known). */
  private readonly idx: Int32Array;
  /** The tetrahedra of the region. */
  readonly list: Int32Array;
  /** The kernel that holds the weighted centre of the patch: K⁻¹c and cᵀK⁻¹c. */
  private readonly kern: Float64Array;
  private readonly ckc: number;
  private readonly b: [Float64Array, Float64Array, Float64Array];

  constructor(private readonly mesh: WondMaas, region: (centre: V3) => boolean, private readonly nodes: number[], private readonly wt: number[]) {
    const m = mesh;
    const nt = m.vol.length;
    const list: number[] = [];
    const inside = new Uint8Array(m.n);
    const outside = new Uint8Array(m.n);
    for (let t = 0; t < nt; t++) {
      const on = region(m.centre(t));
      if (on) list.push(t);
      for (let a = 0; a < TET; a++) (on ? inside : outside)[m.tets[TET * t + a] as number] = 1;
    }
    this.list = Int32Array.from(list);
    this.idx = new Int32Array(m.n).fill(-1);
    let ns = 0;
    // The order of the mesh's own dofs keeps the band narrow.
    for (let q = 0; q < m.nodeOf.length; q++) {
      const a = m.nodeOf[q] as number;
      if (inside[a] && !outside[a]) this.idx[a] = ns++;
    }
    this.ns = ns;
    let bw = 0;
    for (const t of this.list) for (let a = 0; a < TET; a++) for (let b = 0; b < TET; b++) {
      const p = this.idx[m.tets[TET * t + a] as number] as number;
      const q = this.idx[m.tets[TET * t + b] as number] as number;
      if (p >= 0 && q >= 0 && p - q > bw) bw = p - q;
    }
    this.bw = bw;
    const w = bw + 1;
    const L = (this.L = new Float64Array(ns * w));
    const G = new Float64Array(TET * DIM);
    for (const t of this.list) {
      m.gradients(t, G);
      const V = m.vol[t] as number;
      for (let a = 0; a < TET; a++) {
        const p = this.idx[m.tets[TET * t + a] as number] as number;
        if (p < 0) continue;
        for (let b = 0; b < TET; b++) {
          const q = this.idx[m.tets[TET * t + b] as number] as number;
          if (q < 0 || q > p) continue;
          L[p * w + bw - p + q] = (L[p * w + bw - p + q] as number) + V * ((G[DIM * a] as number) * (G[DIM * b] as number) + (G[DIM * a + 1] as number) * (G[DIM * b + 1] as number) + (G[DIM * a + 2] as number) * (G[DIM * b + 2] as number));
        }
      }
    }
    this.invD = factorBand(L, ns, bw);
    const rhs = new Float64Array(ns);
    nodes.forEach((a, q) => {
      const p = this.idx[a] as number;
      if (p >= 0) rhs[p] = (rhs[p] as number) + (wt[q] as number);
    });
    const c = Float64Array.from(rhs);
    solveBand(this.L, this.invD, ns, bw, rhs, 0);
    let ckc = 0;
    for (let p = 0; p < ns; p++) ckc += (c[p] as number) * (rhs[p] as number);
    this.kern = rhs;
    this.ckc = ckc;
    this.b = [new Float64Array(ns), new Float64Array(ns), new Float64Array(ns)];
  }

  /**
   * Node positions from the linear displacement of every node (3 per node), into `x`; the weighted centre of the patch
   * comes at `at`.
   */
  vorm(u: Float64Array, x: Float64Array, at: V3) {
    const m = this.mesh;
    const X = m.X;
    for (let i = 0; i < x.length; i++) x[i] = (X[i] as number) + (u[i] as number);
    const ns = this.ns;
    const b = this.b;
    b[0].fill(0);
    b[1].fill(0);
    b[2].fill(0);
    const G = new Float64Array(TET * DIM);
    const T = m.tets;
    for (const t of this.list) {
      m.gradients(t, G);
      // H = ∇u
      let h00 = 0; let h01 = 0; let h02 = 0; let h10 = 0; let h11 = 0; let h12 = 0; let h20 = 0; let h21 = 0; let h22 = 0;
      for (let a = 0; a < TET; a++) {
        const o = DIM * (T[TET * t + a] as number);
        const ux = u[o] as number; const uy = u[o + 1] as number; const uz = u[o + 2] as number;
        const gx = G[DIM * a] as number; const gy = G[DIM * a + 1] as number; const gz = G[DIM * a + 2] as number;
        h00 += ux * gx; h01 += ux * gy; h02 += ux * gz; h10 += uy * gx; h11 += uy * gy; h12 += uy * gz; h20 += uz * gx; h21 += uz * gy; h22 += uz * gz;
      }
      // The rotation vector of the skew part and the rotation matrix exp([w]×).
      const wx = (h21 - h12) / 2; const wy = (h02 - h20) / 2; const wz = (h10 - h01) / 2;
      const th2 = wx * wx + wy * wy + wz * wz;
      const th = Math.sqrt(th2);
      const s = th < SMALL_ANGLE ? 1 - th2 / SIX : Math.sin(th) / th;
      const c2 = th < SMALL_ANGLE ? HALF - th2 / SERIES_24 : (1 - Math.cos(th)) / th2;
      const r00 = 1 - c2 * (wy * wy + wz * wz); const r01 = -s * wz + c2 * wx * wy; const r02 = s * wy + c2 * wx * wz;
      const r10 = s * wz + c2 * wx * wy; const r11 = 1 - c2 * (wx * wx + wz * wz); const r12 = -s * wx + c2 * wy * wz;
      const r20 = -s * wy + c2 * wx * wz; const r21 = s * wx + c2 * wy * wz; const r22 = 1 - c2 * (wx * wx + wy * wy);
      // I + ε
      const e00 = 1 + h00; const e11 = 1 + h11; const e22 = 1 + h22; const e01 = (h01 + h10) / 2; const e02 = (h02 + h20) / 2; const e12 = (h12 + h21) / 2;
      let f00 = r00 * e00 + r01 * e01 + r02 * e02; let f01 = r00 * e01 + r01 * e11 + r02 * e12; let f02 = r00 * e02 + r01 * e12 + r02 * e22;
      let f10 = r10 * e00 + r11 * e01 + r12 * e02; let f11 = r10 * e01 + r11 * e11 + r12 * e12; let f12 = r10 * e02 + r11 * e12 + r12 * e22;
      let f20 = r20 * e00 + r21 * e01 + r22 * e02; let f21 = r20 * e01 + r21 * e11 + r22 * e12; let f22 = r20 * e02 + r21 * e12 + r22 * e22;
      // Nodes with a known place go to the right-hand side.
      for (let a = 0; a < TET; a++) {
        const node = T[TET * t + a] as number;
        if ((this.idx[node] as number) >= 0) continue;
        const o = DIM * node;
        const px = x[o] as number; const py = x[o + 1] as number; const pz = x[o + 2] as number;
        const gx = G[DIM * a] as number; const gy = G[DIM * a + 1] as number; const gz = G[DIM * a + 2] as number;
        f00 -= px * gx; f01 -= px * gy; f02 -= px * gz; f10 -= py * gx; f11 -= py * gy; f12 -= py * gz; f20 -= pz * gx; f21 -= pz * gy; f22 -= pz * gz;
      }
      const V = m.vol[t] as number;
      for (let a = 0; a < TET; a++) {
        const p = this.idx[T[TET * t + a] as number] as number;
        if (p < 0) continue;
        const gx = G[DIM * a] as number; const gy = G[DIM * a + 1] as number; const gz = G[DIM * a + 2] as number;
        b[0][p] = (b[0][p] as number) + V * (f00 * gx + f01 * gy + f02 * gz);
        b[1][p] = (b[1][p] as number) + V * (f10 * gx + f11 * gy + f12 * gz);
        b[2][p] = (b[2][p] as number) + V * (f20 * gx + f21 * gy + f22 * gz);
      }
    }
    for (let c = 0; c < DIM; c++) {
      const r = b[c] as Float64Array;
      solveBand(this.L, this.invD, ns, this.bw, r, 0);
      let now = 0;
      this.nodes.forEach((a, q) => {
        const p = this.idx[a] as number;
        now += (this.wt[q] as number) * (p >= 0 ? (r[p] as number) : (x[DIM * a + c] as number));
      });
      const mu = this.ckc > 0 ? ((at[c] as number) - now) / this.ckc : 0;
      for (let a = 0; a < m.n; a++) {
        const p = this.idx[a] as number;
        if (p >= 0) x[DIM * a + c] = (r[p] as number) + mu * (this.kern[p] as number);
      }
    }
  }
}

/** What a grasp measures in a step. */
export interface GreepMeting {
  /** Force and moment of the forceps on the tissue (N, N·mm): the multipliers of the six couplings. */
  kracht: number;
  moment: number;
  /** Smallest volume of a cell of the wound mesh, as a fraction of its rest volume. */
  volume: number;
  /** Largest volume of a cell of the wound mesh, as a multiple of its rest volume. */
  grootste: number;
  /** How far the loose bottom is below the table (mm, 0 or more). */
  onderTafel: number;
  /** Pairs of the walls that touch. */
  contact: number;
}

/** A material point of the surface: where it is, and the frame it carries (unit axes along x, the normal and z at rest). */
/**
 * Structural (round 11.2b, tegenlezing T1): how far p may lie off the normal of the foot the way back found (mm) for the
 * foot to count; well below anything drawn, well above rounding.
 */
const TERUG_REST = 1e-6;
/** Structural (review R11.2, B10): the step over which the way back reads the turn of the normal (mm of rest surface). */
const CURVE_STEP = 1e-4;

export interface Stelsel { at: V3; ex: V3; ey: V3; ez: V3 }

const cross3 = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => {
  const n = Math.hypot(a[0], a[1], a[2]);
  return [a[0] / n, a[1] / n, a[2] / n];
};

/** The wound of one attempt: at rest, or with one edge in the forceps. */
export class WondToestand {
  private greep: Greep | null = null;
  private herbouw: Herbouw | null = null;
  private paren: number[] = [];
  private SGc: number[][] = [];
  private Scc: number[][] = [];
  private energy = 0;
  private readonly u: Float64Array;
  private readonly x: Float64Array;
  private meting: GreepMeting = { kracht: 0, moment: 0, volume: 1, grootste: 1, onderTafel: 0, contact: 0 };

  constructor(readonly mesh: WondMaas, readonly p: WondParams) {
    this.u = new Float64Array(DIM * mesh.n);
    this.x = Float64Array.from(mesh.X);
  }

  /** Whether an edge is held, and which. */
  get vast(): Zijde | null {
    return this.greep ? this.greep.side : null;
  }

  /** Where along the wound the grasp is, and the centre of its patch at rest. */
  get plek(): { x: number; c: V3 } | null {
    return this.greep ? { x: this.greep.x, c: [...this.greep.c] } : null;
  }

  /**
   * Whether a forceps that closes with its working point at q can take an edge, and which. 'boven': above the surface;
   * 'naast': not within the bite of an edge (the bite from the edge, plus half the width of a point); 'buiten': at the
   * wound, but beyond its ends or where the mesh is too coarse to hold a patch.
   */
  /** Where along the wound the model can hold a patch (mm from the middle): the fine part of the mesh, less the patch's reach. */
  pakBereik(): [number, number] {
    const s = this.mesh.spec;
    const reach = GRASP_REACH * this.p.graspSigma;
    return [Math.max(s.x0, s.fine.x0) + reach, Math.min(s.x1, s.fine.x1) - reach];
  }

  kanPakken(q: V3, tipWidth: number, touches: boolean): Zijde | 'boven' | 'naast' | 'buiten' {
    // Review R11.2 (B2): whether the working point touches the tissue is read on the drawn surface by the caller.
    if (!touches) return 'boven';
    if (Math.abs(q[2]) > this.p.graspBite + tipWidth / 2) return 'naast';
    const reach = GRASP_REACH * this.p.graspSigma;
    const s = this.mesh.spec;
    if (q[0] - reach < Math.max(s.x0, s.fine.x0) - GRID_EPS || q[0] + reach > Math.min(s.x1, s.fine.x1) + GRID_EPS) return 'buiten';
    // On the wound itself the edge of the needle's entry (side A) is taken.
    return q[2] > 0 ? 'B' : 'A';
  }

  /** The forceps closes on the edge of `side` at x along the wound: the six couplings, the strip and the pairs of the walls. */
  pak(x: number, side: Zijde) {
    const m = this.mesh;
    const p = this.p;
    const g = maakGreep(m, x, side, p);
    const sgn = side === 'A' ? -1 : 1;
    this.herbouw = new Herbouw(m, (c) => Math.abs(c[0] - x) <= p.stripAlong && sgn * c[2] >= -p.stripAcross && sgn * c[2] <= p.stripInto, g.nodes, g.wt);
    this.paren = m.parenBij(x, p.contactReach);
    const rows = this.paren.map((gi) => m.paar(gi));
    this.SGc = g.rows.map((r) => rows.map((c) => valueOf(c, r.v)));
    this.Scc = rows.map((a) => rows.map((b) => valueOf(a, b.v)));
    this.greep = g;
    this.zet([0, 0, 0], [0, 0, 0]);
  }

  /** The forceps opens, or the edge slips: the tissue is at rest again in this step. */
  los() {
    this.greep = null;
    this.herbouw = null;
    this.paren = [];
    this.energy = 0;
    this.u.fill(0);
    this.x.set(this.mesh.X);
    this.meting = { kracht: 0, moment: 0, volume: 1, grootste: 1, onderTafel: 0, contact: 0 };
  }

  /**
   * The forceps has moved the centre of the patch by t and turned it by the rotation vector w since it closed (world
   * axes, mm and radians): solve, rebuild the strip and measure.
   *
   * The walls: the gap of a pair is read in the rebuilt shape, but a coupling acts on the linear field, where a turned
   * wall sweeps much further than it really does. So the grasp is first solved alone and rebuilt. Only if walls overlap
   * in that shape are the pairs coupled, each with the difference between its rebuilt and its linear gap as an offset,
   * and the shape rebuilt again: a fixed number of passes, so that the same pose always gives the same shape.
   */
  zet(t: V3, w: V3): GreepMeting {
    const g = this.greep;
    const hb = this.herbouw;
    if (!g || !hb) return this.meting;
    const m = this.mesh;
    // The target of the linear model: turned by w, its patch must end where the forceps holds it (u = R̃(w)⁻¹·t).
    const cols: [V3, V3, V3] = [warpVec(w, [1, 0, 0]), warpVec(w, [0, 1, 0]), warpVec(w, [0, 0, 1])];
    const tl = mul3(inv3([cols[0][0], cols[1][0], cols[2][0], cols[0][1], cols[1][1], cols[2][1], cols[0][2], cols[1][2], cols[2][2]]), t);
    const target = [tl[0], tl[1], tl[2], w[0], w[1], w[2]];
    const at: V3 = [g.c[0] + t[0], g.c[1] + t[1], g.c[2] + t[2]];
    const nc = this.paren.length;
    const u = this.u;
    const x = this.x;
    const slot = m.slot;
    let lamG = solveDense(g.S, target);
    let lamC = new Array<number>(nc).fill(0);
    let active: number[] = [];
    const linearGap = (c: number): number => {
      let gap = 0;
      for (let q = 0; q < GRASP_ROWS; q++) gap += (lamG[q] as number) * ((this.SGc[q] as number[])[c] as number);
      for (const a of active) gap += (lamC[a] as number) * ((this.Scc[c] as number[])[a] as number);
      return gap;
    };
    const rebuild = () => {
      u.fill(0);
      const add = (v: Float64Array, l: number) => {
        if (l === 0) return;
        for (let d = 0; d < m.nd; d++) u[slot[d] as number] = (u[slot[d] as number] as number) + l * (v[d] as number);
      };
      g.rows.forEach((r, q) => add(r.v, lamG[q] as number));
      active.forEach((a) => add(m.paar(this.paren[a] as number).v, lamC[a] as number));
      hb.vorm(u, x, at);
    };
    const rebuiltGap = (c: number): number => {
      const b = this.paren[c] as number;
      return (x[DIM * b + 2] as number) - (x[DIM * (m.copyA[b] as number) + 2] as number);
    };
    rebuild();
    let overlap = false;
    for (let c = 0; c < nc; c++) if (rebuiltGap(c) < -GAP_EPS) overlap = true;
    for (let pass = 0; overlap && pass < CONTACT_PASSES; pass++) {
      const off = this.paren.map((_, c) => rebuiltGap(c) - linearGap(c));
      lamG = solveDense(g.S, target);
      lamC = new Array<number>(nc).fill(0);
      active = [];
      for (let round = 0; round < CONTACT_ROUNDS; round++) {
        const join: number[] = [];
        for (let c = 0; c < nc; c++) if (!active.includes(c) && linearGap(c) + (off[c] as number) < -GAP_EPS) join.push(c);
        const drop = active.filter((a) => (lamC[a] as number) < 0);
        if (!join.length && !drop.length) break;
        active = drop.length ? active.filter((a) => !drop.includes(a)) : active.concat(join);
        const size = GRASP_ROWS + active.length;
        const A: number[][] = [];
        for (let i = 0; i < size; i++) {
          const row: number[] = [];
          for (let j = 0; j < size; j++) {
            if (i < GRASP_ROWS && j < GRASP_ROWS) row.push((g.S[i] as number[])[j] as number);
            else if (i < GRASP_ROWS) row.push((this.SGc[i] as number[])[active[j - GRASP_ROWS] as number] as number);
            else if (j < GRASP_ROWS) row.push((this.SGc[j] as number[])[active[i - GRASP_ROWS] as number] as number);
            else row.push((this.Scc[active[i - GRASP_ROWS] as number] as number[])[active[j - GRASP_ROWS] as number] as number);
          }
          A.push(row);
        }
        const sol = solveDense(A, [...target, ...active.map((a) => -(off[a] as number))]);
        lamG = sol.slice(0, GRASP_ROWS);
        lamC = new Array<number>(nc).fill(0);
        active.forEach((a, k) => { lamC[a] = sol[GRASP_ROWS + k] as number; });
      }
      rebuild();
    }
    // Every cell of the mesh, not only the rebuilt strip: no cell may pass the limit unseen.
    let volume = Infinity;
    let grootste = -Infinity;
    for (let tet = 0; tet < m.vol.length; tet++) {
      const r = m.volumeRatio(tet, x);
      volume = Math.min(volume, r);
      grootste = Math.max(grootste, r);
    }
    const table = m.spec.ys[0] as number;
    let low = 0;
    for (const a of m.loose) low = Math.max(low, table - (x[DIM * a + 1] as number));
    // The energy of the tissue: half the multipliers times what they hold (the grasp its target, a pair its gap).
    let energy = 0;
    for (let q = 0; q < GRASP_ROWS; q++) energy += ((lamG[q] as number) * (target[q] as number)) / 2;
    for (const a of active) energy += ((lamC[a] as number) * linearGap(a)) / 2;
    this.energy = energy;
    this.meting = { kracht: Math.hypot(lamG[0] as number, lamG[1] as number, lamG[2] as number), moment: Math.hypot(lamG[DIM] as number, lamG[DIM + 1] as number, lamG[DIM + 2] as number), volume, grootste, onderTafel: low, contact: active.length };
    return this.meting;
  }

  /** What the grasp measured in its last step. */
  gemeten(): GreepMeting {
    return this.meting;
  }

  /** Elastic energy of the tissue in the grasp (N·mm). */
  energie(): number {
    return this.energy;
  }

  /** Positions of all nodes of the wound mesh (3 per node), as they are drawn. */
  knopen(): Float64Array {
    return this.x;
  }

  /** Smallest volume of any cell of the wound mesh, as a fraction of its rest volume (for the checks). */
  kleinsteVolume(): { min: number; max: number } {
    let min = Infinity;
    let max = -Infinity;
    for (let t = 0; t < this.mesh.vol.length; t++) {
      const r = this.mesh.volumeRatio(t, this.x);
      if (r < min) min = r;
      if (r > max) max = r;
    }
    return { min, max };
  }

  /** Weighted centre of the grasped patch as it is now (null without a grasp). */
  midden(): V3 | null {
    const g = this.greep;
    if (!g) return null;
    const c: V3 = [0, 0, 0];
    g.nodes.forEach((a, q) => { for (let i = 0; i < DIM; i++) c[i] = (c[i] as number) + (g.wt[q] as number) * (this.x[DIM * a + i] as number); });
    return c;
  }

  /** Deepest overlap of wall A into wall B over the doubled pairs (mm; 0 = none). */
  overlap(): number {
    const m = this.mesh;
    let worst = 0;
    for (let g = 0; g < m.n0; g++) {
      const a = m.copyA[g] as number;
      if (a >= 0) worst = Math.max(worst, (this.x[DIM * a + 2] as number) - (this.x[DIM * g + 2] as number));
    }
    return worst;
  }

  /**
   * The material point of the surface that lies at (x, 0, z) at rest, on a side of the wound: where it is now and the
   * frame it carries (bilinear over its cell of the grid; the frame from the two tangents of that cell).
   */
  stelsel(x: number, z: number, side: Zijde): Stelsel {
    const m = this.mesh;
    const { xs, zs } = m.spec;
    const find = (a: number[], v: number) => {
      let lo = 0;
      let hi = a.length - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if ((a[mid] as number) <= v) lo = mid;
        else hi = mid;
      }
      return lo;
    };
    const i = find(xs, x);
    let k = find(zs, z);
    // On the wound itself: the cell on the asked side.
    if (side === 'A' && k >= m.kc && z <= 0) k = m.kc - 1;
    const wx = (xs[i + 1] as number) - (xs[i] as number);
    const wz = (zs[k + 1] as number) - (zs[k] as number);
    const fx = Math.max(0, Math.min(1, (x - (xs[i] as number)) / wx));
    const fz = Math.max(0, Math.min(1, (z - (zs[k] as number)) / wz));
    const X = this.x;
    const at = (a: number, b: number) => DIM * m.nodeOn(a, m.ny, b, side);
    const p = at(i, k);
    const q = at(i + 1, k);
    const r = at(i, k + 1);
    const s = at(i + 1, k + 1);
    const pos: V3 = [0, 0, 0];
    const tx: V3 = [0, 0, 0];
    const tz: V3 = [0, 0, 0];
    for (let c = 0; c < DIM; c++) {
      const P = X[p + c] as number;
      const Q = X[q + c] as number;
      const R = X[r + c] as number;
      const S = X[s + c] as number;
      pos[c] = (1 - fx) * (1 - fz) * P + fx * (1 - fz) * Q + (1 - fx) * fz * R + fx * fz * S;
      tx[c] = ((1 - fz) * (Q - P) + fz * (S - R)) / wx;
      tz[c] = ((1 - fx) * (R - P) + fx * (S - Q)) / wz;
    }
    const ex = unit(tx);
    const ey = unit(cross3(tz, tx));
    return { at: pos, ex, ey, ez: cross3(ex, ey) };
  }

  /**
   * Round 11.2b (P17): the way back from a point p in space to the rest surface of a side: the rest point (x, z) whose
   * frame has p on its normal, and the height h of p above the surface along that normal (below it negative). A fixed
   * point iteration with a fixed number of rounds, from `start` (or from p's own x and z), so that the same question
   * always gives the same answer. The rest point stays on its side of the wound and within the mesh.
   */
  terug(p: V3, side: Zijde, rounds: number, start?: [number, number]): { x: number; z: number; h: number; geldig: boolean } {
    const [x0, x1, z0, z1] = this.zijdeBereik(side);
    const keep = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
    let x = keep(start ? start[0] : p[0], x0, x1);
    let z = keep(start ? start[1] : p[2], z0, z1);
    let clamped = false;
    // Review R11.2 (B10): Newton steps on the two tangent components f of p − at(x, z), which vanish at the foot. The
    // slope matrix J says how far f falls per mm of rest surface along x and z: the slopes of the surface, plus, for a
    // point at height h above it, the turn of the normal (its change per mm, read over CURVE_STEP where the way starts). The old step took one
    // mm of rest surface per mm and went round in circles where the edge is stretched or bent.
    let turn: { gx: V3; gz: V3 } | null = null;
    for (let k = 0; k < rounds; k++) {
      const { s, tx, tz } = this.naaldRaam(x, z, side);
      const d: V3 = [p[0] - s.at[0], p[1] - s.at[1], p[2] - s.at[2]];
      const dot = (u: V3, v: V3) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
      const fx = dot(s.ex, d);
      const fz = dot(s.ez, d);
      const h = dot(s.ey, d);
      // The change of the normal along x and z, one-sided towards the inside of the rest surface; read in the first round
      // only (it costs two frames), and kept.
      if (!turn) {
        const ux = x + CURVE_STEP <= x1 ? CURVE_STEP : -CURVE_STEP;
        const uz = z + CURVE_STEP <= z1 ? CURVE_STEP : -CURVE_STEP;
        const nX = this.naaldRaam(x + ux, z, side).s.ey;
        const nZ = this.naaldRaam(x, z + uz, side).s.ey;
        turn = { gx: [(nX[0] - s.ey[0]) / ux, (nX[1] - s.ey[1]) / ux, (nX[2] - s.ey[2]) / ux], gz: [(nZ[0] - s.ey[0]) / uz, (nZ[1] - s.ey[1]) / uz, (nZ[2] - s.ey[2]) / uz] };
      }
      const { gx, gz } = turn;
      const j00 = dot(s.ex, tx) + h * dot(s.ex, gx);
      const j01 = dot(s.ex, tz) + h * dot(s.ex, gz);
      const j10 = dot(s.ez, tx) + h * dot(s.ez, gx);
      const j11 = dot(s.ez, tz) + h * dot(s.ez, gz);
      const det = j00 * j11 - j01 * j10;
      const nx = x + (j11 * fx - j01 * fz) / det;
      const nz = z + (j00 * fz - j10 * fx) / det;
      x = keep(nx, x0, x1);
      z = keep(nz, z0, z1);
      clamped = nx !== x || nz !== z;
    }
    const s = this.naaldStelsel(x, z, side);
    const d: V3 = [p[0] - s.at[0], p[1] - s.at[1], p[2] - s.at[2]];
    const h = s.ey[0] * d[0] + s.ey[1] * d[1] + s.ey[2] * d[2];
    // Tegenlezing T1: a foot held at the cut or the end of the mesh, or one the rounds did not reach, is no foot: p does
    // not lie on the normal of a point of this edge.
    const rest = Math.hypot(s.ex[0] * d[0] + s.ex[1] * d[1] + s.ex[2] * d[2], s.ez[0] * d[0] + s.ez[1] * d[1] + s.ez[2] * d[2]);
    return { x, z, h, geldig: !clamped && rest <= TERUG_REST };
  }

  /** The rest surface of a side: x from end to end of the mesh, z from the far edge of the mesh to the cut. */
  private zijdeBereik(side: Zijde): [number, number, number, number] {
    const { xs, zs } = this.mesh.spec;
    const x0 = xs[0] as number;
    const x1 = xs[xs.length - 1] as number;
    return side === 'A' ? [x0, x1, zs[0] as number, 0] : [x0, x1, 0, zs[zs.length - 1] as number];
  }

  /**
   * Round 11.2b (tegenlezing T5): the frame the needle reads the held edge in, at rest point (x, z): the place of the
   * surface there, and axes from the surface averaged over `helling` mm of rest surface (central differences, one-sided
   * at the cut and the ends), so that the slope does not jump where the mesh has a fold between two cells.
   */
  naaldStelsel(x: number, z: number, side: Zijde): Stelsel {
    return this.naaldRaam(x, z, side).s;
  }

  /** The frame of `naaldStelsel` with the averaged slopes it is made from (mm of surface per mm of rest surface). */
  private naaldRaam(x: number, z: number, side: Zijde): { s: Stelsel; tx: V3; tz: V3 } {
    const [x0, x1, z0, z1] = this.zijdeBereik(side);
    const a = this.p.helling / 2;
    const xa = Math.max(x0, x - a);
    const xb = Math.min(x1, x + a);
    const za = Math.max(z0, z - a);
    const zb = Math.min(z1, z + a);
    const at = (u: number, v: number) => this.stelsel(u, v, side).at;
    const pxa = at(xa, z);
    const pxb = at(xb, z);
    const pza = at(x, za);
    const pzb = at(x, zb);
    const tx: V3 = [(pxb[0] - pxa[0]) / (xb - xa), (pxb[1] - pxa[1]) / (xb - xa), (pxb[2] - pxa[2]) / (xb - xa)];
    const tz: V3 = [(pzb[0] - pza[0]) / (zb - za), (pzb[1] - pza[1]) / (zb - za), (pzb[2] - pza[2]) / (zb - za)];
    const ex = unit(tx);
    const ey = unit(cross3(tz, tx));
    return { s: { at: at(x, z), ex, ey, ez: cross3(ex, ey) }, tx, tz };
  }

  /** Where along the wound (x at rest) the columns of `wand` are. */
  wandRust(): number[] {
    const s = this.mesh.spec;
    return s.xs.filter((x) => x >= s.x0 - GRID_EPS && x <= s.x1 + GRID_EPS);
  }

  /** The wall of the wound on a side, as the nodes of its cut face: rows from the surface down, along the wound. */
  wand(side: Zijde): V3[][] {
    const m = this.mesh;
    const { xs } = m.spec;
    const out: V3[][] = [];
    for (let j = m.ny; j >= 0; j--) {
      const row: V3[] = [];
      for (let i = 0; i <= m.nx; i++) {
        if ((xs[i] as number) < m.spec.x0 - GRID_EPS || (xs[i] as number) > m.spec.x1 + GRID_EPS) continue;
        const a = DIM * m.nodeOn(i, j, m.kc, side);
        row.push([this.x[a] as number, this.x[a + 1] as number, this.x[a + 2] as number]);
      }
      out.push(row);
    }
    return out;
  }
}

/**
 * The eversion angle of a grasp (°): how far the grasped patch is tilted from lying flat, outwards positive. The patch's
 * normal at closing is the vertical; `w` turns it (Rodrigues). The angle is that between the turned normal and the
 * vertical, so a turn about the vertical (yaw) does not change it (tegenlezing 11.2a, T3). Its sign is that of the
 * normal's component away from the wound (side A lies at z < 0). For a turn about the wound's direction alone this is
 * the turn itself.
 */
export function eversieHoek(w: V3, side: Zijde): number {
  const th = Math.hypot(w[0], w[1], w[2]);
  if (!(th > 0)) return 0;
  const k: V3 = [w[0] / th, w[1] / th, w[2] / th];
  const c = Math.cos(th);
  const sn = Math.sin(th);
  // R·ŷ = ŷ cos θ + (k × ŷ) sin θ + k (k·ŷ)(1 − cos θ), with k × ŷ = (−k_z, 0, k_x).
  const n: V3 = [-k[2] * sn + k[0] * k[1] * (1 - c), c + k[1] * k[1] * (1 - c), k[0] * sn + k[2] * k[1] * (1 - c)];
  const out = side === 'A' ? -n[2] : n[2];
  const tilt = deg(Math.atan2(Math.hypot(n[0], n[2]), n[1]));
  return out < 0 ? -tilt : tilt;
}

/** The angle a grasp has turned since it closed, whatever the axis (°). */
export const draaiHoek = (w: V3): number => deg(Math.hypot(w[0], w[1], w[2]));

export { rad as radialen };
