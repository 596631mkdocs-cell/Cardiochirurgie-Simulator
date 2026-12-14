/**
 * Round 11.1: the practice pad as a quasi-static, linear elastic tetrahedral mesh (docs/rondes/ronde-11.md, A3 and part
 * B). The tissue has no inertia at the time scale of a hand: every fixed physics step is an equilibrium, solved exactly.
 * There is no mass, no damping and no limit on the step. The design is the proposal of the subagent fysica-ontwerper
 * from the measurement of round 11 (scripts/dev/r11_kussen/qs.ts, its linear variant), rebuilt for the product:
 * an own model choice, no source checked.
 *
 * - The mesh is a structured grid of hexahedra, each split into five tetrahedra, fine around the work area and coarser
 *   outside it. The bottom is glued to the table. Small-strain isotropic elasticity (E, ν from the register).
 * - The stiffness at rest is factored once (banded Cholesky). Meshes are shared between attempts with the same sizes.
 * - An instrument is a hard coupling to a small Gaussian-weighted patch of nodes (the needle is thinner than any cell):
 *   the weighted mean displacement of the patch along one direction equals the instrument's. Pressing is one-sided (it
 *   never pulls); a hole in the tissue is coupled both ways. For a patch at any place the kernels of the four nearest
 *   points of a fine lattice are blended (bilinear), so that only lattice kernels are ever factored in: a moving
 *   instrument costs a blend, not a solve.
 * - With only couplings as load the equilibrium is exact: u = K⁻¹ C λ with S λ = target, S = Cᵀ K⁻¹ C. The multipliers λ
 *   are the forces of the instruments on the tissue (N). Node positions are needed only to draw and to check.
 * - The force law of round 7 stays the source of the thresholds: a reaction divided by the stiffness of the pad in the
 *   middle of a whole pad (measured at the start, `kRefTip` and `kRefLat`) is the equivalent indentation or deviation
 *   with which the register law is read. So E and ν set the shape of the deformation, not the needle's thresholds (A262).
 *
 * Units: mm, N, N/mm². Every value comes from the register (`KussenParams`); the numbers in this file are structural.
 */

/** Register ids of the pad's parameters, for the start errors (the two switches of the tests have none). */
export type KussenIds = Record<Exclude<keyof KussenParams, 'uniform' | 'interpolate'>, string>;

/** Sizes, material and stepping of the pad (register `or.kussen_*` and `or.stap_*`, all placeholders). */
export interface KussenParams {
  /** Fixed physics steps per second, and the most steps one frame is played in. */
  stepsPerS: number;
  maxSteps: number;
  /** Young's modulus (N/mm²) and Poisson's ratio of the pad. */
  young: number;
  poisson: number;
  /** A hole holds the tissue down to this depth (mm): the patch that a needle in a hole drags along. */
  holdDepth: number;
  /** Cell size in the fine zone (mm), in task T1 and in task T0. */
  cellT1: number;
  cellT0: number;
  /** The largest fine cell, as a fraction of the patch width (2σ). */
  cellMaxPerWidth: number;
  /** The fine zone reaches this many σ beyond the work area. */
  marginSigma: number;
  /** Coarse cells from the fine zone to each edge of the pad. */
  coarseCells: number;
  /** The pad as drawn (mm). */
  padW: number;
  padD: number;
  /** Thickness of the top layer of cells (mm). */
  topLayer: number;
  /** The work area of task T1, centred on the wound (mm). */
  workT1X: number;
  workT1Z: number;
  /** Spacing of the lattice of patch kernels (mm). */
  lattice: number;
  /** The drawn state keeps every tetrahedron at least this fraction of its rest volume (0 to 1). */
  minVolume: number;
  /** Structural, for tests: the whole pad at the fine cell size (no grading). */
  uniform?: boolean;
  /**
   * Structural, for the mutation test of N3 only: false plays every step of a frame at the pose at the end of the frame,
   * and a limit reached within a step at the end of that step.
   */
  interpolate?: boolean;
}

/** What a patch couples: a direction (0 = x, 1 = y, 2 = z) at the surface or down to the hold depth. */
export interface Patch {
  comp: 0 | 1 | 2;
  deep: boolean;
  x: number;
  z: number;
}

/** One coupling of an instrument to the pad in this step. */
export interface Coupling extends Patch {
  role: string;
  /** The displacement the patch must have (mm). */
  target: number;
  /** Pressing: the instrument can push, never pull. */
  oneSided: boolean;
  /** The force of the instrument on the tissue along the direction (N), after solving; 0 for a pressing coupling that let go. */
  lam: number;
  active: boolean;
}

/** Corners of a hexahedron (i, j, k offsets) and its two five-tetrahedron splits, alternating so that faces match. */
const CORNERS = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]] as const;
const SPLIT_EVEN = [[0, 1, 2, 4], [1, 3, 2, 7], [1, 4, 5, 7], [2, 4, 6, 7], [1, 2, 4, 7]] as const;
const SPLIT_ODD = [[1, 0, 3, 5], [0, 2, 3, 6], [0, 5, 4, 6], [3, 5, 7, 6], [0, 3, 5, 6]] as const;
/** A patch reaches this many σ; the Gaussian is shifted to zero there, so that a moving patch is continuous. */
export const KERNEL_REACH = 3;
/** Patches measured to calibrate the readout: a grid of this many positions per side within one lattice cell. */
const REF_SAMPLES = 4;
/** Lattice kernels kept per mesh (each is one vector of the size of the mesh). */
const LATTICE_CACHE = 400;
/** Bisection steps for the geometric growth of the coarse cells. */
const GROW_STEPS = 80;
/** Bounds of that growth factor. */
const GROW_LO = 0.2;
const GROW_HI = 40;
/** Structural: a lattice weight smaller than this is left out of a blend (rounding). */
const BLEND_EPS = 1e-14;
/** Structural: rounding margin when a grid size is divided into whole cells. */
const CELL_EPS = 1e-9;
/** Active-set rounds for pressing couplings that would pull. */
const ACTIVE_ROUNDS = 12;
/**
 * Structural (review R11.1, B1): a pivot of the small system below this fraction of its own diagonal means that a
 * coupling repeats what the earlier ones already fix (two instruments on the same patch, or a patch that is a blend of
 * two others). Far above rounding (1e-16) and far below any two patches a hand can tell apart (about 1e-5 mm).
 */
const DEPENDENT_EPS = 1e-9;
/**
 * Structural (review R11.1, B1): the relative give of each coupling of one instrument when its own couplings are
 * dependent (a zero pivot): they are solved as very stiff springs instead of hard conditions.
 */
const SOFT_EPS = 1e-6;
/**
 * Review R11.1 (B1, tegenlezing T2): the drawn pad when couplings fight. Two patches that nearly coincide can only be
 * held in two different places with forces that grow without bound as they come together (the tissue between them would
 * have to stand upright); the linear pad then shows a pit and a hill millimetres away. How hard the couplings fight is
 * read from the hard solution: the largest displacement a coupling's force would give its own patch if it stood alone,
 * as a multiple of the largest displacement any coupling asks for. Couplings that agree stay at or below 1 and are met
 * exactly, however close they lie; in an ordinary bite the jaws of the holder beside the hole the needle holds reach
 * about 6, and that picture stays the hard one of round 11.1. From `FIGHT_FROM` up every coupling gives way as a spring,
 * more as the fight grows, up to a relative give of `NEAR_GIVE` at `FIGHT_FULL` (two opposite patches about 0,6 mm
 * apart): no jump anywhere, and couplings on the same place that contradict each other meet about halfway. Numerical
 * choices for the drawing only, without a source: the forces of the instruments, the events and the score do not read
 * this state.
 */
const FIGHT_FROM = 8;
const FIGHT_FULL = 24;
const NEAR_GIVE = 0.2;
/** Three components per node. */
const DIM = 3;
/** Four nodes per tetrahedron; 3 × 3 entries in its inverse edge matrix. */
const TET = 4;
const MAT = 9;
/** Volume of a tetrahedron is |det| / 6. */
const SIX = 6;
/** Halvings to place the scale at which a tetrahedron reaches the smallest drawn volume (to rounding). */
const SCALE_HALVINGS = 60;

/** A mesh failing a start check names the register id of the value to change. */
export class KussenFout extends Error {}

function uniformAxis(a: number, b: number, cell: number): number[] {
  const n = Math.max(1, Math.ceil((b - a) / cell - CELL_EPS));
  return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
}

/** Cells growing geometrically from `first` over `len` mm in `n` cells; returns the cell sizes. */
function growing(len: number, first: number, n: number): number[] {
  if (len <= CELL_EPS) return [];
  if (n <= 1) return [len];
  const sum = (r: number) => { let s = 0; let c = first; for (let i = 0; i < n; i++) { c *= r; s += c; } return s; };
  let lo = GROW_LO;
  let hi = GROW_HI;
  for (let it = 0; it < GROW_STEPS; it++) { const m = (lo + hi) / 2; if (sum(m) < len) lo = m; else hi = m; }
  const r = (lo + hi) / 2;
  const out: number[] = [];
  let c = first;
  for (let i = 0; i < n; i++) { c *= r; out.push(c); }
  const total = out.reduce((a, b) => a + b, 0);
  return out.map((x) => (x * len) / total);
}

/** An axis from −half to half: fine cells on [f0, f1], then coarse cells growing towards the edges. */
function gradedAxis(half: number, f0: number, f1: number, cell: number, coarse: number): number[] {
  const mid = uniformAxis(f0, f1, cell);
  const step = (f1 - f0) / (mid.length - 1);
  const left = growing(f0 + half, step, coarse);
  const right = growing(half - f1, step, coarse);
  const out = [...mid];
  let p = f0;
  for (const c of left) { p -= c; out.unshift(p); }
  p = f1;
  for (const c of right) { p += c; out.push(p); }
  out[0] = -half;
  out[out.length - 1] = half;
  return out;
}

/** The sizes that make a mesh (two attempts with the same sizes share it). */
export interface MeshSpec {
  xs: number[];
  ys: number[];
  zs: number[];
  young: number;
  poisson: number;
  sigma: number;
  holdDepth: number;
  lattice: number;
  /** Fine zone, for the checks. */
  zone: { x0: number; x1: number; z0: number; z1: number };
  cell: number;
}

/**
 * The mesh for a task. The fine zone is the work area plus `marginSigma`·σ on every side. Start checks (lesson 11): the
 * zone must lie within the pad, the fine cell must resolve the patch, and the material must be stiff.
 */
export function meshSpec(k: KussenParams, task: 'T0' | 'T1', work: { x0: number; x1: number; z0: number; z1: number }, sigma: number, thickness: number, ids: KussenIds): MeshSpec {
  const cell = task === 'T0' ? k.cellT0 : k.cellT1;
  const cellId = task === 'T0' ? ids.cellT0 : ids.cellT1;
  if (!(k.young > 0)) throw new KussenFout(`Het kussen heeft geen stijfheid (E = ${k.young}): ${ids.young} moet groter zijn dan nul.`);
  if (!(k.poisson > 0) || !(k.poisson < 1 / 2)) throw new KussenFout(`Poisson-getal ${k.poisson} ligt buiten (0; 0,5): ${ids.poisson}.`);
  if (!(cell > 0) || cell > k.cellMaxPerWidth * 2 * sigma) throw new KussenFout(`Cel van ${cell} mm lost het vlekje (breedte ${2 * sigma} mm) niet op: ${cellId} hooguit ${k.cellMaxPerWidth} × de vlekbreedte.`);
  if (!(k.lattice > 0) || k.lattice > cell) throw new KussenFout(`Het rooster van de vlekjes (${k.lattice} mm) moet fijner zijn dan de cel: ${ids.lattice}.`);
  if (!(k.topLayer > 0) || k.topLayer >= thickness / 2) throw new KussenFout(`De toplaag (${k.topLayer} mm) moet dunner zijn dan de halve dikte: ${ids.topLayer}.`);
  if (!(k.minVolume > 0) || !(k.minVolume < 1)) throw new KussenFout(`Het kleinste getekende volume (${k.minVolume}) ligt buiten (0; 1): ${ids.minVolume}.`);
  if (!(k.holdDepth > 0) || k.holdDepth > thickness) throw new KussenFout(`De houddiepte (${k.holdDepth} mm) ligt buiten het kussen: ${ids.holdDepth}.`);
  const m = k.marginSigma * sigma;
  const zone = { x0: work.x0 - m, x1: work.x1 + m, z0: work.z0 - m, z1: work.z1 + m };
  const hw = k.padW / 2;
  const hd = k.padD / 2;
  if (zone.x0 < -hw || zone.x1 > hw || zone.z0 < -hd || zone.z1 > hd) {
    const id = task === 'T1' ? ids.workT1X : ids.padW;
    throw new KussenFout(`Het werkgebied met de marge van ${k.marginSigma} σ valt buiten het kussen van ${k.padW} × ${k.padD} mm, dus buiten de fijne zone: ${id}.`);
  }
  const xs = k.uniform ? uniformAxis(-hw, hw, cell) : gradedAxis(hw, zone.x0, zone.x1, cell, k.coarseCells);
  const zs = k.uniform ? uniformAxis(-hd, hd, cell) : gradedAxis(hd, zone.z0, zone.z1, cell, k.coarseCells);
  const ys = [-thickness, -thickness / 2, -k.topLayer, 0];
  return { xs, ys, zs, young: k.young, poisson: k.poisson, sigma, holdDepth: k.holdDepth, lattice: k.lattice, zone, cell };
}

interface LatticeVec { w: Float64Array; first: number; dofs: Int32Array; wt: Float64Array }

/** A blended patch: its constraint row (sparse) and L⁻¹ times it (dense from `first`). */
interface Blend { w: Float64Array; first: number; dofs: Int32Array; wt: Float64Array }

/** The factored mesh, shared between attempts. */
export class Mesh {
  readonly nx: number;
  readonly ny: number;
  readonly nz: number;
  readonly n: number;
  readonly nd: number;
  readonly X: Float64Array;
  readonly tets: Int32Array;
  readonly vol: Float64Array;
  readonly B: Float64Array;
  readonly dof: Int32Array;
  readonly nodeOf: Int32Array;
  readonly mu: number;
  readonly lambda: number;
  readonly bw: number;
  readonly kRefTip: number;
  readonly kRefLat: number;
  /** Compliance of a whole pad in its middle against a hole held in all three directions (3 × 3, row-major, mm/N). */
  readonly refHole: Float64Array;
  private readonly L: Float64Array;
  private readonly invD: Float64Array;
  private readonly cache = new Map<string, LatticeVec>();
  private readonly refs = new Map<string, { tip: number; hole: Float64Array }>();
  /** Statistics, for the measurement of N8. */
  solves = 0;

  constructor(readonly spec: MeshSpec, ids: KussenIds) {
    const { xs, ys, zs } = spec;
    this.nx = xs.length - 1;
    this.ny = ys.length - 1;
    this.nz = zs.length - 1;
    const n = (this.n = (this.nx + 1) * (this.ny + 1) * (this.nz + 1));
    this.X = new Float64Array(DIM * n);
    this.dof = new Int32Array(n).fill(-1);
    const nodeOf: number[] = [];
    let nd = 0;
    // y innermost and z before x: the band of the stiffness stays as narrow as the cross-section.
    for (let i = 0; i <= this.nx; i++) for (let k = 0; k <= this.nz; k++) for (let j = 0; j <= this.ny; j++) {
      const a = this.node(i, j, k);
      this.X[DIM * a] = xs[i] as number;
      this.X[DIM * a + 1] = ys[j] as number;
      this.X[DIM * a + 2] = zs[k] as number;
      if (j > 0) { this.dof[a] = nd; nd += DIM; nodeOf.push(a); }
    }
    this.nd = nd;
    this.nodeOf = Int32Array.from(nodeOf);
    const tets: number[] = [];
    for (let i = 0; i < this.nx; i++) for (let j = 0; j < this.ny; j++) for (let k = 0; k < this.nz; k++) {
      const c = CORNERS.map(([dx, dy, dz]) => this.node(i + dx, j + dy, k + dz));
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
    const E = spec.young;
    const nu = spec.poisson;
    this.mu = E / (2 * (1 + nu));
    this.lambda = (E * nu) / ((1 + nu) * (1 - 2 * nu));
    let bw = 0;
    for (let t = 0; t < nt; t++) for (let a = 0; a < TET; a++) for (let b = 0; b < TET; b++) {
      const p = this.dof[this.tets[TET * t + a] as number] as number;
      const q = this.dof[this.tets[TET * t + b] as number] as number;
      if (p >= 0 && q >= 0 && p - q + 2 > bw) bw = p - q + 2;
    }
    this.bw = bw;
    const w = bw + 1;
    const L = (this.L = new Float64Array(nd * w));
    const G = new Float64Array(TET * DIM);
    for (let t = 0; t < nt; t++) {
      this.gradients(t, G);
      const V = this.vol[t] as number;
      for (let a = 0; a < TET; a++) {
        const p = this.dof[this.tets[TET * t + a] as number] as number;
        if (p < 0) continue;
        for (let b = 0; b < TET; b++) {
          const q = this.dof[this.tets[TET * t + b] as number] as number;
          if (q < 0) continue;
          for (let i = 0; i < DIM; i++) for (let k = 0; k < DIM; k++) {
            const r = p + i;
            const s = q + k;
            if (s > r) continue;
            L[r * w + bw - r + s] = (L[r * w + bw - r + s] as number) + V * this.kab(G, a, b, i, k);
          }
        }
      }
    }
    this.invD = new Float64Array(nd);
    for (let i = 0; i < nd; i++) {
      const ri = i * w + bw - i;
      const j0 = Math.max(0, i - bw);
      for (let j = j0; j <= i; j++) {
        const rj = j * w + bw - j;
        let s = L[ri + j] as number;
        for (let k = Math.max(j0, j - bw); k < j; k++) s -= (L[ri + k] as number) * (L[rj + k] as number);
        if (j < i) L[ri + j] = s * (this.invD[j] as number);
        else {
          if (!(s > 0)) throw new KussenFout(`De stijfheid van het kussen is niet positief: ${ids.young}, ${ids.poisson}.`);
          L[ri + i] = Math.sqrt(s);
          this.invD[i] = 1 / (L[ri + i] as number);
        }
      }
    }
    // Calibration: the stiffness of a whole pad in its middle, against a pressing patch and a hole dragged sideways,
    // averaged over the positions within one lattice cell (so that it does not depend on where the middle falls).
    let st = 0;
    let sl = 0;
    let c = 0;
    const hole = new Float64Array(MAT);
    for (let a = 0; a < REF_SAMPLES; a++) for (let b = 0; b < REF_SAMPLES; b++) {
      const x = ((a + 1 / 2) / REF_SAMPLES) * spec.lattice;
      const z = ((b + 1 / 2) / REF_SAMPLES) * spec.lattice;
      st += this.restStiffness({ comp: 1, deep: false, x, z });
      sl += (this.restStiffness({ comp: 0, deep: true, x, z }) + this.restStiffness({ comp: 2, deep: true, x, z })) / 2;
      const w = ([0, 1, 2] as const).map((comp) => this.blend({ comp, deep: true, x, z }));
      for (let i = 0; i < DIM; i++) for (let k = 0; k < DIM; k++) {
        const bi = w[i] as Blend;
        const bk = w[k] as Blend;
        hole[DIM * i + k] = (hole[DIM * i + k] as number) + dotFrom(bi.w, bk.w, Math.max(bi.first, bk.first), this.nd);
      }
      c++;
    }
    this.kRefTip = st / c;
    this.kRefLat = sl / c;
    this.refHole = hole.map((v) => v / c);
    if (!(this.kRefTip > 0) || !(this.kRefLat > 0)) throw new KussenFout(`De referentiestijfheid van het kussen is niet positief: ${ids.young}.`);
  }

  node(i: number, j: number, k: number): number {
    return (i * (this.nz + 1) + k) * (this.ny + 1) + j;
  }

  /** Inverse edge matrix and rest volume of tetrahedron t; returns the signed determinant. */
  private fillB(t: number): number {
    const a = this.X;
    const T = this.tets;
    const i0 = DIM * (T[TET * t] as number);
    const i1 = DIM * (T[TET * t + 1] as number);
    const i2 = DIM * (T[TET * t + 2] as number);
    const i3 = DIM * (T[TET * t + 3] as number);
    const m00 = (a[i1] as number) - (a[i0] as number); const m10 = (a[i1 + 1] as number) - (a[i0 + 1] as number); const m20 = (a[i1 + 2] as number) - (a[i0 + 2] as number);
    const m01 = (a[i2] as number) - (a[i0] as number); const m11 = (a[i2 + 1] as number) - (a[i0 + 1] as number); const m21 = (a[i2 + 2] as number) - (a[i0 + 2] as number);
    const m02 = (a[i3] as number) - (a[i0] as number); const m12 = (a[i3 + 1] as number) - (a[i0 + 1] as number); const m22 = (a[i3 + 2] as number) - (a[i0 + 2] as number);
    const det = m00 * (m11 * m22 - m12 * m21) - m01 * (m10 * m22 - m12 * m20) + m02 * (m10 * m21 - m11 * m20);
    const B = this.B;
    const o = MAT * t;
    const d = 1 / det;
    B.set([
      (m11 * m22 - m12 * m21) * d, (m02 * m21 - m01 * m22) * d, (m01 * m12 - m02 * m11) * d,
      (m12 * m20 - m10 * m22) * d, (m00 * m22 - m02 * m20) * d, (m02 * m10 - m00 * m12) * d,
      (m10 * m21 - m11 * m20) * d, (m01 * m20 - m00 * m21) * d, (m00 * m11 - m01 * m10) * d,
    ], o);
    this.vol[t] = Math.abs(det) / SIX;
    return det;
  }

  /** Gradients of the four shape functions of tetrahedron t (G[3a + i] = ∂N_a/∂x_i). */
  private gradients(t: number, G: Float64Array) {
    const o = MAT * t;
    const B = this.B;
    for (let c = 0; c < DIM; c++) {
      G[DIM + c] = B[o + c] as number;
      G[2 * DIM + c] = B[o + DIM + c] as number;
      G[3 * DIM + c] = B[o + 2 * DIM + c] as number;
      G[c] = -((G[DIM + c] as number) + (G[2 * DIM + c] as number) + (G[3 * DIM + c] as number));
    }
  }

  /** Entry (a i, b k) of the element stiffness per unit volume: isotropic small-strain elasticity. */
  private kab(G: Float64Array, a: number, b: number, i: number, k: number): number {
    const ga = DIM * a;
    const gb = DIM * b;
    const d = (G[ga] as number) * (G[gb] as number) + (G[ga + 1] as number) * (G[gb + 1] as number) + (G[ga + 2] as number) * (G[gb + 2] as number);
    return this.mu * ((i === k ? d : 0) + (G[ga + k] as number) * (G[gb + i] as number)) + this.lambda * (G[ga + i] as number) * (G[gb + k] as number);
  }

  /** out = L⁻¹ rhs; rhs is zero before dof `first`. */
  forward(rhs: Float64Array, out: Float64Array, first: number) {
    const { L, invD, bw, nd } = this;
    const w = bw + 1;
    for (let i = 0; i < first; i++) out[i] = 0;
    for (let i = first; i < nd; i++) {
      const ri = i * w + bw - i;
      let s = rhs[i] as number;
      for (let j = Math.max(first, i - bw); j < i; j++) s -= (L[ri + j] as number) * (out[j] as number);
      out[i] = s * (invD[i] as number);
    }
    this.solves++;
  }

  /** v ← L⁻ᵀ v. */
  backward(v: Float64Array) {
    const { L, invD, bw, nd } = this;
    const w = bw + 1;
    for (let i = nd - 1; i >= 0; i--) {
      const ri = i * w + bw - i;
      const a = (v[i] as number) * (invD[i] as number);
      v[i] = a;
      if (a === 0) continue;
      for (let j = Math.max(0, i - bw); j < i; j++) v[j] = (v[j] as number) - (L[ri + j] as number) * a;
    }
    this.solves++;
  }

  /**
   * The Gaussian patch around a lattice point: the nodes of the surface (or the layers down to the hold depth, weighted
   * by their share of that depth), each weighted by the Gaussian and its share of the area. Where no node lies within
   * reach (a coarse cell), the nearest surface node carries the patch.
   */
  private patchNodes(x: number, z: number, deep: boolean): { nodes: number[]; wt: number[] } {
    const { xs, ys, zs, sigma, holdDepth } = this.spec;
    const reach = KERNEL_REACH * sigma;
    const cut = Math.exp(-(KERNEL_REACH * KERNEL_REACH) / 2);
    const trib = (a: number[], i: number) => ((i < a.length - 1 ? (a[i + 1] as number) - (a[i] as number) : 0) + (i > 0 ? (a[i] as number) - (a[i - 1] as number) : 0)) / 2;
    const layers: [number, number][] = [];
    if (!deep) layers.push([this.ny, 1]);
    else {
      // The mean over [−depth, 0] of the field, which is linear in each layer: w_j = ∫ N_j dy / depth.
      const wj = new Float64Array(this.ny + 1);
      for (let m = 0; m < this.ny; m++) {
        const lo = ys[m] as number;
        const hi = ys[m + 1] as number;
        const a = Math.max(lo, -holdDepth);
        const b = Math.min(hi, 0);
        if (b <= a) continue;
        const hgt = hi - lo;
        const mid = (a + b) / 2;
        wj[m] = (wj[m] as number) + (((hi - mid) / hgt) * (b - a)) / holdDepth;
        wj[m + 1] = (wj[m + 1] as number) + (((mid - lo) / hgt) * (b - a)) / holdDepth;
      }
      for (let j = this.ny; j >= 1; j--) if ((wj[j] as number) > 0) layers.push([j, wj[j] as number]);
    }
    const nodes: number[] = [];
    const wt: number[] = [];
    let sum = 0;
    for (let i = 0; i <= this.nx; i++) {
      const dx = (xs[i] as number) - x;
      if (Math.abs(dx) >= reach) continue;
      for (let k = 0; k <= this.nz; k++) {
        const dz = (zs[k] as number) - z;
        const r2 = dx * dx + dz * dz;
        if (r2 >= reach * reach) continue;
        const g = (Math.exp(-r2 / (2 * sigma * sigma)) - cut) * trib(xs, i) * trib(zs, k);
        if (!(g > 0)) continue;
        sum += g;
        for (const [j, tj] of layers) { nodes.push(this.node(i, j, k)); wt.push(g * tj); }
      }
    }
    if (sum > 0) return { nodes, wt: wt.map((v) => v / sum) };
    const near = (a: number[], v: number) => a.reduce((best, q, i) => (Math.abs(q - v) < Math.abs((a[best] as number) - v) ? i : best), 0);
    const i = near(xs, x);
    const k = near(zs, z);
    return { nodes: layers.map(([j]) => this.node(i, j, k)), wt: layers.map(([, tj]) => tj) };
  }

  /** The constraint row of a lattice kernel and L⁻¹ times it, factored once and kept. */
  private latticeVec(comp: number, deep: boolean, i: number, k: number): LatticeVec {
    const key = `${comp}${deep ? 'd' : 's'}${i},${k}`;
    const hit = this.cache.get(key);
    if (hit) {
      this.cache.delete(key);
      this.cache.set(key, hit);
      return hit;
    }
    const q = this.spec.lattice;
    const { nodes, wt } = this.patchNodes(i * q, k * q, deep);
    const dofs = new Int32Array(nodes.length);
    let first = this.nd;
    const rhs = new Float64Array(this.nd);
    nodes.forEach((a, m) => {
      const d = (this.dof[a] as number) + comp;
      dofs[m] = d;
      rhs[d] = (rhs[d] as number) + (wt[m] as number);
      if (d < first) first = d;
    });
    this.forward(rhs, rhs, first);
    const v: LatticeVec = { w: rhs, first, dofs, wt: Float64Array.from(wt) };
    this.cache.set(key, v);
    if (this.cache.size > LATTICE_CACHE) this.cache.delete(this.cache.keys().next().value as string);
    return v;
  }

  /** A patch anywhere: the bilinear blend of the four lattice kernels around it. */
  blend(p: Patch): Blend {
    const q = this.spec.lattice;
    const fi = p.x / q;
    const fk = p.z / q;
    const i0 = Math.floor(fi);
    const k0 = Math.floor(fk);
    const ax = fi - i0;
    const az = fk - k0;
    const parts: [LatticeVec, number][] = [];
    for (const [di, wx] of [[0, 1 - ax], [1, ax]] as const) for (const [dk, wz] of [[0, 1 - az], [1, az]] as const) {
      const b = wx * wz;
      if (b > BLEND_EPS) parts.push([this.latticeVec(p.comp, p.deep, i0 + di, k0 + dk), b]);
    }
    const [one] = parts;
    if (parts.length === 1 && one) return { w: one[0].w, first: one[0].first, dofs: one[0].dofs, wt: one[0].wt };
    const first = Math.min(...parts.map(([v]) => v.first));
    const w = new Float64Array(this.nd);
    const acc = new Map<number, number>();
    for (const [v, b] of parts) {
      for (let f = v.first; f < this.nd; f++) w[f] = (w[f] as number) + b * (v.w[f] as number);
      v.dofs.forEach((d, m) => acc.set(d, (acc.get(d) ?? 0) + b * (v.wt[m] as number)));
    }
    return { w, first, dofs: Int32Array.from(acc.keys()), wt: Float64Array.from(acc.values()) };
  }

  /**
   * The calibration for a patch at (x, z): the stiffness of a whole pad in its middle against a pressing patch, and the
   * compliance against a hole held in three directions (3 × 3, mm/N), both for a patch at the same place within its
   * lattice cell. So the readout does not carry the small ripple of the bilinear blend from one lattice point to the next.
   */
  refAt(x: number, z: number): { tip: number; hole: Float64Array } {
    const q = this.spec.lattice;
    const ax = (x / q - Math.floor(x / q)) * q;
    const az = (z / q - Math.floor(z / q)) * q;
    const key = `${ax},${az}`;
    const hit = this.refs.get(key);
    if (hit) return hit;
    const hole = new Float64Array(MAT);
    const w = ([0, 1, 2] as const).map((comp) => this.blend({ comp, deep: true, x: ax, z: az }));
    for (let i = 0; i < DIM; i++) for (let k = 0; k < DIM; k++) {
      const bi = w[i] as Blend;
      const bk = w[k] as Blend;
      hole[DIM * i + k] = dotFrom(bi.w, bk.w, Math.max(bi.first, bk.first), this.nd);
    }
    const r = { tip: this.restStiffness({ comp: 1, deep: false, x: ax, z: az }), hole };
    if (this.refs.size > LATTICE_CACHE) this.refs.clear();
    this.refs.set(key, r);
    return r;
  }

  /** Linear stiffness of the pad at rest against one patch: 1 / (cᵀ K⁻¹ c) (N/mm). */
  restStiffness(p: Patch): number {
    const b = this.blend(p);
    return 1 / dotFrom(b.w, b.w, b.first, this.nd);
  }

  /** Displacement of every dof for multipliers λ on blended patches: u = L⁻ᵀ Σ λ w. */
  displacement(parts: { b: Blend; lam: number }[]): Float64Array {
    const y = new Float64Array(this.nd);
    for (const { b, lam } of parts) {
      if (lam === 0) continue;
      for (let f = b.first; f < this.nd; f++) y[f] = (y[f] as number) + (b.w[f] as number) * lam;
    }
    this.backward(y);
    return y;
  }

  /** Elastic force K u per dof, assembled element by element (independent of the factorisation). */
  elasticForce(u: Float64Array): Float64Array {
    const f = new Float64Array(this.nd);
    const G = new Float64Array(TET * DIM);
    const nt = this.vol.length;
    for (let t = 0; t < nt; t++) {
      this.gradients(t, G);
      const V = this.vol[t] as number;
      for (let a = 0; a < TET; a++) {
        const p = this.dof[this.tets[TET * t + a] as number] as number;
        if (p < 0) continue;
        for (let b = 0; b < TET; b++) {
          const q = this.dof[this.tets[TET * t + b] as number] as number;
          if (q < 0) continue;
          for (let i = 0; i < DIM; i++) for (let k = 0; k < DIM; k++) f[p + i] = (f[p + i] as number) + V * this.kab(G, a, b, i, k) * (u[q + k] as number);
        }
      }
    }
    return f;
  }

  /**
   * The largest scale s ≤ 1 for which the displacement s·u leaves every tetrahedron at least `min` of its rest volume, all
   * the way from rest. The displacement gradient H is constant in a tetrahedron, so its volume ratio along the way is the
   * cubic det(I + s·H) = 1 + s·tr H + s²·(sum of the principal minors of H) + s³·det H: the first crossing is found per
   * tetrahedron, exactly, without a second solve. Linear elasticity has no such limit of its own (it lets a cell pass
   * through itself); this is the limit of what the linear pad can show.
   */
  drawScale(u: Float64Array, min: number): number {
    const T = this.tets;
    const B = this.B;
    const dof = this.dof;
    let s = 1;
    for (let t = 0; t < this.vol.length; t++) {
      const d0 = dof[T[TET * t] as number] as number;
      const d1 = dof[T[TET * t + 1] as number] as number;
      const d2 = dof[T[TET * t + 2] as number] as number;
      const d3 = dof[T[TET * t + 3] as number] as number;
      // Displacement of the three other corners relative to the first (a glued node does not move).
      const x0 = d0 < 0 ? 0 : (u[d0] as number); const y0 = d0 < 0 ? 0 : (u[d0 + 1] as number); const z0 = d0 < 0 ? 0 : (u[d0 + 2] as number);
      const ax = (d1 < 0 ? 0 : (u[d1] as number)) - x0; const ay = (d1 < 0 ? 0 : (u[d1 + 1] as number)) - y0; const az = (d1 < 0 ? 0 : (u[d1 + 2] as number)) - z0;
      const bx = (d2 < 0 ? 0 : (u[d2] as number)) - x0; const by = (d2 < 0 ? 0 : (u[d2 + 1] as number)) - y0; const bz = (d2 < 0 ? 0 : (u[d2 + 2] as number)) - z0;
      const cx = (d3 < 0 ? 0 : (u[d3] as number)) - x0; const cy = (d3 < 0 ? 0 : (u[d3 + 1] as number)) - y0; const cz = (d3 < 0 ? 0 : (u[d3 + 2] as number)) - z0;
      const o = MAT * t;
      const b00 = B[o] as number; const b01 = B[o + 1] as number; const b02 = B[o + 2] as number;
      const b10 = B[o + DIM] as number; const b11 = B[o + DIM + 1] as number; const b12 = B[o + DIM + 2] as number;
      const b20 = B[o + 2 * DIM] as number; const b21 = B[o + 2 * DIM + 1] as number; const b22 = B[o + 2 * DIM + 2] as number;
      // H[i][c] = Σ_a (u_a − u_0)_i · ∂N_a/∂x_c.
      const h00 = ax * b00 + bx * b10 + cx * b20; const h01 = ax * b01 + bx * b11 + cx * b21; const h02 = ax * b02 + bx * b12 + cx * b22;
      const h10 = ay * b00 + by * b10 + cy * b20; const h11 = ay * b01 + by * b11 + cy * b21; const h12 = ay * b02 + by * b12 + cy * b22;
      const h20 = az * b00 + bz * b10 + cz * b20; const h21 = az * b01 + bz * b11 + cz * b21; const h22 = az * b02 + bz * b12 + cz * b22;
      const tr = h00 + h11 + h22;
      const minors = h00 * h11 - h01 * h10 + h00 * h22 - h02 * h20 + h11 * h22 - h12 * h21;
      const det = h00 * (h11 * h22 - h12 * h21) - h01 * (h10 * h22 - h12 * h20) + h02 * (h10 * h21 - h11 * h20);
      // A lower bound on [0, s]: every term at its most negative. Nearly every tetrahedron stops here.
      if (1 + s * (Math.min(0, tr) + s * (Math.min(0, minors) + s * Math.min(0, det))) >= min) continue;
      s = holdsUpTo(tr, minors, det, min, s);
    }
    return s;
  }

  /** Smallest deformed volume of a tetrahedron as a fraction of its rest volume. */
  smallestVolume(u: Float64Array): number {
    const x = Float64Array.from(this.X);
    for (let f = 0; f < this.nd; f++) {
      const a = DIM * (this.nodeOf[Math.floor(f / DIM)] as number) + (f % DIM);
      x[a] = (x[a] as number) + (u[f] as number);
    }
    let min = Infinity;
    const T = this.tets;
    for (let t = 0; t < this.vol.length; t++) {
      const i0 = DIM * (T[TET * t] as number); const i1 = DIM * (T[TET * t + 1] as number); const i2 = DIM * (T[TET * t + 2] as number); const i3 = DIM * (T[TET * t + 3] as number);
      const ax = (x[i1] as number) - (x[i0] as number); const ay = (x[i1 + 1] as number) - (x[i0 + 1] as number); const az = (x[i1 + 2] as number) - (x[i0 + 2] as number);
      const bx = (x[i2] as number) - (x[i0] as number); const by = (x[i2 + 1] as number) - (x[i0 + 1] as number); const bz = (x[i2 + 2] as number) - (x[i0 + 2] as number);
      const cx = (x[i3] as number) - (x[i0] as number); const cy = (x[i3 + 1] as number) - (x[i0 + 1] as number); const cz = (x[i3 + 2] as number) - (x[i0 + 2] as number);
      const det = ax * (by * cz - bz * cy) - bx * (ay * cz - az * cy) + cx * (ay * bz - az * by);
      min = Math.min(min, det / SIX / (this.vol[t] as number));
    }
    return min;
  }
}

/**
 * The largest s ≤ cap with 1 + a·s + b·s² + c·s³ ≥ min on the whole of [0, s]. The cubic is monotone between the points
 * where it turns; in the first piece that ends below `min` the crossing is placed by halving.
 */
function holdsUpTo(a: number, b: number, c: number, min: number, cap: number): number {
  const p = (s: number) => 1 + s * (a + s * (b + s * c));
  // Where the cubic turns: the roots of a + 2·b·s + 3·c·s², in the form that does not cancel.
  const turns: number[] = [];
  const disc = b * b - 3 * a * c;
  if (disc > 0) {
    const q = -(b + (b < 0 ? -1 : 1) * Math.sqrt(disc));
    if (c !== 0) turns.push(q / (3 * c));
    if (q !== 0) turns.push(a / q);
  }
  const ends = turns.filter((v) => v > 0 && v < cap).sort((x, y) => x - y);
  ends.push(cap);
  let lo = 0;
  for (const hi of ends) {
    if (p(hi) < min) {
      let x0 = lo;
      let x1 = hi;
      for (let i = 0; i < SCALE_HALVINGS; i++) {
        const m = (x0 + x1) / 2;
        if (p(m) >= min) x0 = m;
        else x1 = m;
      }
      return x0;
    }
    lo = hi;
  }
  return cap;
}

function dotFrom(a: Float64Array, b: Float64Array, from: number, to: number): number {
  let s = 0;
  for (let f = from; f < to; f++) s += (a[f] as number) * (b[f] as number);
  return s;
}

const meshes = new Map<string, Mesh>();

/** The mesh for these sizes, made once. */
export function meshFor(spec: MeshSpec, ids: KussenIds): Mesh {
  const key = JSON.stringify(spec);
  let m = meshes.get(key);
  if (!m) {
    m = new Mesh(spec, ids);
    meshes.set(key, m);
  }
  return m;
}

/**
 * Solve S λ = r for a small dense symmetric positive definite S (Gaussian elimination). `pivot` is the smallest pivot as
 * a fraction of its own diagonal: 1 for couplings that do not feel each other, towards 0 when a row repeats what the rows
 * before it fix. Null when it is at or below `floor`: there is then no single λ, and a zero pivot would give NaN.
 */
function solveSmall(S: number[][], r: number[], floor: number): { lam: number[]; pivot: number } | null {
  const m = r.length;
  const A = S.map((row) => [...row]);
  const b = [...r];
  let pivot = 1;
  for (let i = 0; i < m; i++) {
    const rel = ((A[i] as number[])[i] as number) / ((S[i] as number[])[i] as number);
    if (!(rel > floor)) return null;
    if (rel < pivot) pivot = rel;
    for (let k = i + 1; k < m; k++) {
      const f = (A[k] as number[])[i] as number / ((A[i] as number[])[i] as number);
      for (let c = i; c < m; c++) (A[k] as number[])[c] = ((A[k] as number[])[c] as number) - f * ((A[i] as number[])[c] as number);
      b[k] = (b[k] as number) - f * (b[i] as number);
    }
  }
  for (let i = m - 1; i >= 0; i--) {
    let s = b[i] as number;
    for (let c = i + 1; c < m; c++) s -= ((A[i] as number[])[c] as number) * (b[c] as number);
    b[i] = s / ((A[i] as number[])[i] as number);
  }
  return { lam: b, pivot };
}

type Entry = Coupling & { b: Blend };

/**
 * The pad of one attempt: the couplings of this step, per instrument, and what follows from them. Each instrument's
 * forces are solved with its own couplings (in 11.1 the second instrument does not change the needle's forces: the
 * tests of 10.1 fix that); what is drawn and checked is the equilibrium of all couplings together.
 */
export class KussenToestand {
  private groups = new Map<string, Map<string, Entry>>();
  private dirty = new Set<string>();
  private blends = new Map<string, Blend>();
  private u: Float64Array | null = null;
  private joint: Entry[] = [];
  private scale = 1;
  /** The smallest relative pivot of the hard joint solve: 1 for couplings that do not feel each other, 0 for dependent ones. */
  conditie = 1;
  /** How hard the couplings of the drawn state fight (see `FIGHT_FROM`): at most 1 for couplings that agree. */
  strijd = 0;
  /** The relative give the drawn state was solved with (0: every active coupling reaches its target). */
  meegeving = 0;

  /** `minVolume`: the smallest volume ratio of a tetrahedron in the drawn state (register); 0 draws without a limit. */
  constructor(readonly mesh: Mesh, readonly minVolume = 0) {}

  get kRefTip(): number { return this.mesh.kRefTip; }
  get kRefLat(): number { return this.mesh.kRefLat; }
  get cel(): number { return this.mesh.spec.cell; }

  /** A new step: no couplings. */
  begin() {
    for (const g of this.groups.values()) g.clear();
    this.dirty.clear();
    this.u = null;
    this.joint = [];
  }

  /** Remove every coupling of one instrument. */
  clear(group: string) {
    const g = this.groups.get(group);
    if (g && g.size) { g.clear(); this.dirty.add(group); this.u = null; }
  }

  private blendOf(p: Patch): Blend {
    const key = `${p.comp}${p.deep ? 'd' : 's'}${p.x},${p.z}`;
    let b = this.blends.get(key);
    if (!b) {
      b = this.mesh.blend(p);
      // Only the patches of the last steps are kept.
      if (this.blends.size > ACTIVE_ROUNDS * ACTIVE_ROUNDS) this.blends.clear();
      this.blends.set(key, b);
    }
    return b;
  }

  /** Couple (or move) a patch for an instrument in this step. */
  couple(group: string, c: Omit<Coupling, 'lam' | 'active'>) {
    let g = this.groups.get(group);
    if (!g) { g = new Map(); this.groups.set(group, g); }
    g.set(c.role, { ...c, lam: 0, active: true, b: this.blendOf(c) });
    this.dirty.add(group);
    this.u = null;
  }

  uncouple(group: string, role: string) {
    const g = this.groups.get(group);
    if (g?.delete(role)) { this.dirty.add(group); this.u = null; }
  }

  has(group: string, role: string): boolean {
    return !!this.groups.get(group)?.has(role);
  }

  /**
   * Solve a set of couplings: pressing couplings that would pull let go. With `give` every coupling is a stiff spring
   * instead of a hard condition (its relative give; 0 is hard, exactly as before). Returns the smallest relative pivot of
   * the set as it was solved, or 0 when a hard set had dependent couplings (nothing is solved then).
   */
  private solve(list: Entry[], give = 0): number {
    for (const c of list) { c.active = true; c.lam = 0; }
    let pivot = 1;
    for (let round = 0; round < ACTIVE_ROUNDS; round++) {
      const act = list.filter((c) => c.active);
      if (!act.length) return pivot;
      const S = act.map((a) => act.map((b) => dotFrom(a.b.w, b.b.w, Math.max(a.b.first, b.b.first), this.mesh.nd)));
      if (give > 0) S.forEach((row, i) => { row[i] = (row[i] as number) * (1 + give); });
      const sol = solveSmall(S, act.map((c) => c.target), give > 0 ? -1 : DEPENDENT_EPS);
      if (!sol) return 0;
      pivot = sol.pivot;
      act.forEach((c, i) => { c.lam = sol.lam[i] as number; });
      const pulling = act.filter((c) => c.oneSided && Math.sign(c.lam) === Math.sign(-c.target) && c.lam !== 0);
      if (!pulling.length) return pivot;
      for (const c of pulling) { c.active = false; c.lam = 0; }
    }
    return pivot;
  }

  /** The force of a coupling on the tissue along its direction (N), solved with its own instrument's couplings. */
  force(group: string, role: string): number {
    const g = this.groups.get(group);
    if (!g) return 0;
    if (this.dirty.has(group)) {
      // One instrument's own couplings: only exactly dependent ones (two holes of a group on one patch) are solved softly.
      const list = [...g.values()];
      if (this.solve(list) === 0) this.solve(list, SOFT_EPS);
      this.dirty.delete(group);
    }
    return g.get(role)?.lam ?? 0;
  }

  /**
   * The equivalent deviation of a hole held in three directions (roles in the order x, y, z), solved with its own
   * couplings: the displacement that the same forces would give in the middle of a whole pad, |S_ref λ| (mm), for a
   * patch at the same place within its lattice cell. In the middle of a whole pad this is the length of the target itself.
   */
  holeEquivalent(group: string, roles: readonly [string, string, string], x: number, z: number): number {
    const lam = roles.map((r) => this.force(group, r));
    const S = this.mesh.refAt(x, z).hole;
    let q = 0;
    for (let i = 0; i < DIM; i++) {
      let v = 0;
      for (let k = 0; k < DIM; k++) v += (S[DIM * i + k] as number) * (lam[k] as number);
      q += v * v;
    }
    return Math.sqrt(q);
  }

  /** The equivalent indentation of a pressing patch at (x, z), solved with its own couplings: |λ| / k_ref (mm). */
  tipEquivalent(group: string, role: string, x: number, z: number): number {
    return Math.abs(this.force(group, role)) / this.mesh.refAt(x, z).tip;
  }

  /** Every coupling together, solved jointly: the state that is drawn and checked. */
  private state(): Float64Array {
    if (this.u) return this.u;
    const all: Entry[] = [];
    for (const g of this.groups.values()) for (const c of g.values()) all.push({ ...c });
    const r = this.drawn(all);
    this.conditie = r.conditie;
    this.strijd = r.strijd;
    this.meegeving = r.give;
    this.joint = all;
    this.scale = r.scale;
    this.u = r.u;
    return r.u;
  }

  /** The drawn state of a set of couplings (copies: they take the multipliers of the solution). */
  private drawn(all: Entry[]): { u: Float64Array; conditie: number; strijd: number; give: number; scale: number } {
    // Exactly dependent couplings (two instruments on one patch) have no single hard solution: a very small give picks
    // the one that shares the load.
    const conditie = this.solve(all);
    let give = conditie === 0 ? SOFT_EPS : 0;
    if (give > 0) this.solve(all, give);
    // Couplings that fight give way, more as they fight harder (see `FIGHT_FROM`).
    let ask = 0;
    let push = 0;
    for (const c of all) {
      ask = Math.max(ask, Math.abs(c.target));
      if (c.active) push = Math.max(push, Math.abs(c.lam) * dotFrom(c.b.w, c.b.w, c.b.first, this.mesh.nd));
    }
    const strijd = ask > 0 ? push / ask : 0;
    const part = Math.max(0, Math.min(1, (strijd - FIGHT_FROM) / (FIGHT_FULL - FIGHT_FROM)));
    if (part > 0) {
      give = Math.max(give, NEAR_GIVE * part * part);
      this.solve(all, give);
    }
    const u = this.mesh.displacement(all.map((c) => ({ b: c.b, lam: c.lam })));
    // The linear pad cannot show a displacement of the order of its own thickness: a cell would pass through itself. What
    // is drawn is then the same load scaled down to where the worst cell keeps `minVolume`: still an exact equilibrium (the
    // model is linear), of couplings that follow their instruments for the fraction `scale`. The forces of the
    // instruments are not read from this state (see `force`): they stay those of the full displacement.
    const s = this.minVolume > 0 && all.length ? this.mesh.drawScale(u, this.minVolume) : 1;
    if (s < 1) {
      for (let f = 0; f < u.length; f++) u[f] = (u[f] as number) * s;
      for (const c of all) { c.lam *= s; c.target *= s; }
    }
    return { u, conditie, strijd, give, scale: s };
  }

  /**
   * Review R11.2 (B2): the drawn surface over the world point (x, z), as it is under every coupling but those of the groups
   * that `skip` names, solved apart (the drawn state is not touched): its height, with one correction for the sideways
   * displacement. 0 without such couplings.
   */
  hoogteZonder(skip: (group: string) => boolean, x: number, z: number): number {
    const all: Entry[] = [];
    for (const [name, g] of this.groups) if (!skip(name)) for (const c of g.values()) all.push({ ...c });
    if (!all.length) return 0;
    const u = this.drawn(all).u;
    const at = this.surfaceOf(u, x, z);
    return this.surfaceOf(u, x - at[0], z - at[2])[1];
  }

  /** The fraction of the instruments' displacement that is drawn: 1, or less where the linear pad cannot show all of it. */
  begrenzing(): number {
    this.state();
    return this.scale;
  }

  /** Displacement of every free dof (mm), in the order of the mesh. */
  verplaatsing(): Float64Array {
    return this.state();
  }

  /** Positions of all nodes (mm). */
  knopen(): Float64Array {
    const u = this.state();
    const x = Float64Array.from(this.mesh.X);
    for (let f = 0; f < this.mesh.nd; f++) {
      const a = DIM * (this.mesh.nodeOf[Math.floor(f / DIM)] as number) + (f % DIM);
      x[a] = (x[a] as number) + (u[f] as number);
    }
    return x;
  }

  /** Displacement of a surface node (i, k) of the mesh. */
  surfaceAt(i: number, k: number): [number, number, number] {
    const u = this.state();
    const d = this.mesh.dof[this.mesh.node(i, this.mesh.ny, k)] as number;
    return [u[d] as number, u[d + 1] as number, u[d + 2] as number];
  }

  /** Displacement of the surface at (x, z), bilinear between the surface nodes (for drawing; 0 outside the pad). */
  oppervlak(x: number, z: number): [number, number, number] {
    return this.surfaceOf(this.state(), x, z);
  }

  private surfaceOf(u: Float64Array, x: number, z: number): [number, number, number] {
    const { xs, zs } = this.mesh.spec;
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
    const k = find(zs, z);
    const fx = Math.max(0, Math.min(1, (x - (xs[i] as number)) / ((xs[i + 1] as number) - (xs[i] as number))));
    const fz = Math.max(0, Math.min(1, (z - (zs[k] as number)) / ((zs[k + 1] as number) - (zs[k] as number))));
    const at = (a: number, b: number): [number, number, number] => {
      const f = this.mesh.dof[this.mesh.node(a, this.mesh.ny, b)] as number;
      return [u[f] as number, u[f + 1] as number, u[f + 2] as number];
    };
    const a = at(i, k);
    const b = at(i + 1, k);
    const c = at(i, k + 1);
    const d = at(i + 1, k + 1);
    const mix = (n: number) => (1 - fx) * (1 - fz) * (a[n] as number) + fx * (1 - fz) * (b[n] as number) + (1 - fx) * fz * (c[n] as number) + fx * fz * (d[n] as number);
    return [mix(0), mix(1), mix(2)];
  }

  /** Vertical displacement of the surface at (x, z), bilinear between the surface nodes. */
  verplaatsingOnder(x: number, z: number): number {
    const { xs, zs } = this.mesh.spec;
    const find = (a: number[], v: number) => Math.max(0, Math.min(a.length - 2, a.findIndex((q, i) => i > 0 && q >= v) - 1));
    const i = find(xs, x);
    const k = find(zs, z);
    const fx = Math.max(0, Math.min(1, (x - (xs[i] as number)) / ((xs[i + 1] as number) - (xs[i] as number))));
    const fz = Math.max(0, Math.min(1, (z - (zs[k] as number)) / ((zs[k + 1] as number) - (zs[k] as number))));
    const y = (a: number, b: number) => this.surfaceAt(a, b)[1];
    return (1 - fx) * (1 - fz) * y(i, k) + fx * (1 - fz) * y(i + 1, k) + (1 - fx) * fz * y(i, k + 1) + fx * fz * y(i + 1, k + 1);
  }

  /** Weighted mean displacement of a coupled patch along its direction (any instrument), in the drawn state. */
  vlekVerplaatsing(role: string): number {
    const u = this.state();
    const c = this.joint.find((e) => e.role === role);
    if (!c) return NaN;
    let q = 0;
    c.b.dofs.forEach((d, m) => { q += (c.b.wt[m] as number) * (u[d] as number); });
    return q;
  }

  /** Elastic energy of the drawn state (N·mm): ½ Σ λ · target for a load of couplings only. */
  energie(): number {
    const u = this.state();
    if (!(this.meegeving > 0)) return this.joint.reduce((e, c) => e + (c.active ? (c.lam * c.target) / 2 : 0), 0);
    // Couplings that give way do not all reach their target (review R11.1, B1): the energy is that of the displacement
    // the patches really have.
    return this.joint.reduce((e, c) => {
      if (!c.active) return e;
      let q = 0;
      c.b.dofs.forEach((d, m) => { q += (c.b.wt[m] as number) * (u[d] as number); });
      return e + (c.lam * q) / 2;
    }, 0);
  }

  /** N4: how far the drawn state is from equilibrium and how well each coupled patch follows its instrument. */
  evenwicht(): { rest: number; volg: number } {
    const u = this.state();
    const f = this.mesh.elasticForce(u);
    for (const c of this.joint) {
      if (!c.active) continue;
      c.b.dofs.forEach((d, m) => { f[d] = (f[d] as number) - c.lam * (c.b.wt[m] as number); });
    }
    let scale = 0;
    for (const c of this.joint) {
      if (!c.active) continue;
      c.b.dofs.forEach((_, m) => { scale = Math.max(scale, Math.abs(c.lam * (c.b.wt[m] as number))); });
    }
    let rest = 0;
    for (let i = 0; i < f.length; i++) rest = Math.max(rest, Math.abs(f[i] as number));
    let volg = 0;
    for (const c of this.joint) {
      if (!c.active) continue;
      let q = 0;
      c.b.dofs.forEach((d, m) => { q += (c.b.wt[m] as number) * (u[d] as number); });
      volg = Math.max(volg, Math.abs(q - c.target));
    }
    return { rest: scale > 0 ? rest / scale : rest, volg };
  }

  kleinsteVolume(): number {
    return this.mesh.smallestVolume(this.state());
  }
}
