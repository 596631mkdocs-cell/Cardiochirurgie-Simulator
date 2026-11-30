// Ronde 11, meting: the QUASI-STATIC pad proposed by the subagent fysica-ontwerper, taken over unchanged apart from
// this header and the mesh list at the bottom. A measurement rig, not product code; proeven_qs.ts measures it.
//
// Idea: the tissue has no inertia at the time scale of a hand. Every fixed physics step is one modified Newton
// iteration towards static equilibrium of a stable neo-Hookean tet mesh, with the rest stiffness K0 factored once
// (banded Cholesky). The needle is a small set of hard kinematic constraints (kernel-weighted mean displacement);
// their Lagrange multipliers are solved exactly through a Schur complement and are a function of the state only.
//
// Units: mm, kg, s; forces in mN. Material numbers are measurement placeholders, not clinical values.

export const MN_PER_N = 1000;

const CORNERS = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]] as const;
const SPLIT_EVEN = [[0, 1, 2, 4], [1, 3, 2, 7], [1, 4, 5, 7], [2, 4, 6, 7], [1, 2, 4, 7]] as const;
const SPLIT_ODD = [[1, 0, 3, 5], [0, 2, 3, 6], [0, 5, 4, 6], [3, 5, 7, 6], [0, 3, 5, 6]] as const;
const KERNEL_REACH = 3; // kernel radius in sigmas
const J_MIN = 0.05; // a step that leaves a tet below this volume ratio is halved
const MAX_HALVINGS = 6;
const EMPTY = new Float64Array(0);

export function axisUniform(a: number, b: number, cell: number): number[] {
  const n = Math.max(1, Math.round((b - a) / cell));
  return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
}

/** Symmetric axis on [-half, half]: cells of `fine` on [-fineHalf, fineHalf], then `coarse` cells growing geometrically. */
export function axisGraded(half: number, fineHalf: number, fine: number, coarse: number): number[] {
  const nf = Math.round((2 * fineHalf) / fine);
  const mid = Array.from({ length: nf + 1 }, (_, i) => -fineHalf + (2 * fineHalf * i) / nf);
  const rest = half - fineHalf;
  if (rest <= 1e-9 || coarse <= 0) return mid;
  const sum = (r: number) => { let s = 0, c = fine; for (let i = 0; i < coarse; i++) { c *= r; s += c; } return s; };
  let lo = 0.2, hi = 30;
  for (let it = 0; it < 80; it++) { const m = 0.5 * (lo + hi); if (sum(m) < rest) lo = m; else hi = m; }
  const r = 0.5 * (lo + hi), out: number[] = [];
  let c = fine, p = fineHalf;
  for (let i = 0; i < coarse; i++) { c *= r; p += c; out.push(i === coarse - 1 ? half : p); }
  return [...out.map((v) => -v).reverse(), ...mid, ...out];
}

export interface QsConfig {
  /** Grid lines (mm). ys ascends from the glued bottom to the top surface at 0. */
  xs: number[]; ys: number[]; zs: number[];
  young: number; poisson: number;
  /** Small-strain linear elasticity instead of neo-Hookean (for comparison only). */
  linear?: boolean;
}

export interface Kernel { cx: number; cz: number; nodes: Int32Array; wt: Float64Array }

/** A hard constraint: Σ wt · u[dof] = target, with u the displacement. `push` < 0: the multiplier may only be ≤ 0. */
/** z = K0⁻¹c (neo-Hookean path); w = L⁻¹c from dof `first` on (linear path: S = wᵀw needs no back-substitution). */
export interface Constraint { dofs: Int32Array; wt: Float64Array; target: number; z: Float64Array; w: Float64Array; first: number; active: boolean; lam: number; oneSided: boolean }

export class QsPad {
  readonly nx: number; readonly ny: number; readonly nz: number;
  readonly n: number; readonly nt: number; readonly nd: number;
  readonly X: Float64Array; readonly x: Float64Array;
  readonly tets: Int32Array; readonly vol: Float64Array; readonly B: Float64Array;
  /** First free-dof index of a node, or -1 for a node glued to the table. */
  readonly dof: Int32Array;
  /** Node of each free-dof triple. */
  readonly nodeOf: Int32Array;
  readonly mu: number; readonly lambda: number;
  readonly bw: number;
  private readonly L: Float64Array; private readonly K: Float64Array; private readonly invD: Float64Array;
  /** Elastic gradient per free dof at the current x, elastic energy (mN·mm), smallest det F. */
  readonly g: Float64Array;
  energy = 0; minJ = 1; minJgeo = 1;
  private readonly y: Float64Array; private readonly d: Float64Array; private readonly u: Float64Array;
  cons: Constraint[] = [];
  /** Statistics. */
  halvings = 0; solves = 0; grads = 0; forwards = 0; backs = 0;
  private dirty = false;
  /** Reduced residual gᵀ(K0⁻¹ − Z S⁻¹ Zᵀ)g of the last iteration: twice the (linearised) energy above equilibrium. */
  residual = 0;
  /** Largest node movement of the last step (mm). */
  lastMove = 0;

  constructor(readonly cfg: QsConfig) {
    const { xs, ys, zs } = cfg;
    const nx = (this.nx = xs.length - 1), ny = (this.ny = ys.length - 1), nz = (this.nz = zs.length - 1);
    const n = (this.n = (nx + 1) * (ny + 1) * (nz + 1));
    this.X = new Float64Array(3 * n);
    this.dof = new Int32Array(n).fill(-1);
    let nd = 0;
    const nodeOf: number[] = [];
    // y innermost and z (the shorter side) before x: this keeps the band of K0 narrow.
    for (let i = 0; i <= nx; i++) for (let k = 0; k <= nz; k++) for (let j = 0; j <= ny; j++) {
      const a = this.node(i, j, k);
      this.X[3 * a] = xs[i]!; this.X[3 * a + 1] = ys[j]!; this.X[3 * a + 2] = zs[k]!;
      if (j > 0) { this.dof[a] = nd; nd += 3; nodeOf.push(a); }
    }
    this.nd = nd;
    this.nodeOf = Int32Array.from(nodeOf);
    this.x = Float64Array.from(this.X);
    const tets: number[] = [];
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) {
      const c = CORNERS.map(([dx, dy, dz]) => this.node(i + dx, j + dy, k + dz));
      for (const t of (i + j + k) % 2 === 0 ? SPLIT_EVEN : SPLIT_ODD) tets.push(c[t[0]]!, c[t[1]]!, c[t[2]]!, c[t[3]]!);
    }
    const nt = (this.nt = tets.length / 4);
    this.tets = Int32Array.from(tets);
    this.vol = new Float64Array(nt);
    this.B = new Float64Array(9 * nt);
    for (let t = 0; t < nt; t++) {
      if (this.fillB(t) < 0) { const s = this.tets[4 * t + 1]!; this.tets[4 * t + 1] = this.tets[4 * t + 2]!; this.tets[4 * t + 2] = s; this.fillB(t); }
    }
    const E = cfg.young * MN_PER_N;
    this.mu = E / (2 * (1 + cfg.poisson));
    this.lambda = (E * cfg.poisson) / ((1 + cfg.poisson) * (1 - 2 * cfg.poisson));

    // Band width from the mesh, then assemble K0 = Hessian at rest: Lamé (μ, λ − μ) for this neo-Hookean form.
    let bw = 0;
    for (let t = 0; t < nt; t++) for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) {
      const p = this.dof[this.tets[4 * t + a]!]!, q = this.dof[this.tets[4 * t + b]!]!;
      if (p >= 0 && q >= 0 && p - q + 2 > bw) bw = p - q + 2;
    }
    this.bw = bw;
    const w = bw + 1;
    const K = (this.K = new Float64Array(nd * w));
    const lamL = this.lambda - this.mu, mu = this.mu;
    const G = new Float64Array(12);
    for (let t = 0; t < nt; t++) {
      const o = 9 * t, V = this.vol[t]!;
      for (let c = 0; c < 3; c++) { G[3 + c] = this.B[o + c]!; G[6 + c] = this.B[o + 3 + c]!; G[9 + c] = this.B[o + 6 + c]!; G[c] = -(G[3 + c]! + G[6 + c]! + G[9 + c]!); }
      for (let a = 0; a < 4; a++) {
        const p = this.dof[this.tets[4 * t + a]!]!;
        if (p < 0) continue;
        for (let b = 0; b < 4; b++) {
          const q = this.dof[this.tets[4 * t + b]!]!;
          if (q < 0) continue;
          const dot = G[3 * a]! * G[3 * b]! + G[3 * a + 1]! * G[3 * b + 1]! + G[3 * a + 2]! * G[3 * b + 2]!;
          for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) {
            const r = p + i, s = q + k;
            if (s > r) continue;
            K[r * w + bw - r + s]! += V * (mu * ((i === k ? dot : 0) + G[3 * a + k]! * G[3 * b + i]!) + lamL * G[3 * a + i]! * G[3 * b + k]!);
          }
        }
      }
    }
    const L = (this.L = Float64Array.from(K));
    this.invD = new Float64Array(nd);
    for (let i = 0; i < nd; i++) {
      const ri = i * w + bw - i, j0 = Math.max(0, i - bw);
      for (let j = j0; j <= i; j++) {
        const rj = j * w + bw - j;
        let s = L[ri + j]!;
        for (let k = Math.max(j0, j - bw); k < j; k++) s -= L[ri + k]! * L[rj + k]!;
        if (j < i) L[ri + j] = s * this.invD[j]!;
        else { if (!(s > 0)) throw new Error('K0 not positive definite'); L[ri + i] = Math.sqrt(s); this.invD[i] = 1 / L[ri + i]!; }
      }
    }
    this.g = new Float64Array(nd);
    this.y = new Float64Array(nd);
    this.d = new Float64Array(nd);
    this.u = new Float64Array(nd);
    this.grad();
  }

  node(i: number, j: number, k: number): number { return (i * (this.nz + 1) + k) * (this.ny + 1) + j; }

  private fillB(t: number): number {
    const a = this.X;
    const i0 = 3 * this.tets[4 * t]!, i1 = 3 * this.tets[4 * t + 1]!, i2 = 3 * this.tets[4 * t + 2]!, i3 = 3 * this.tets[4 * t + 3]!;
    const m00 = a[i1]! - a[i0]!, m10 = a[i1 + 1]! - a[i0 + 1]!, m20 = a[i1 + 2]! - a[i0 + 2]!;
    const m01 = a[i2]! - a[i0]!, m11 = a[i2 + 1]! - a[i0 + 1]!, m21 = a[i2 + 2]! - a[i0 + 2]!;
    const m02 = a[i3]! - a[i0]!, m12 = a[i3 + 1]! - a[i0 + 1]!, m22 = a[i3 + 2]! - a[i0 + 2]!;
    const det = m00 * (m11 * m22 - m12 * m21) - m01 * (m10 * m22 - m12 * m20) + m02 * (m10 * m21 - m11 * m20);
    const B = this.B, o = 9 * t, d = 1 / det;
    B[o] = (m11 * m22 - m12 * m21) * d; B[o + 1] = (m02 * m21 - m01 * m22) * d; B[o + 2] = (m01 * m12 - m02 * m11) * d;
    B[o + 3] = (m12 * m20 - m10 * m22) * d; B[o + 4] = (m00 * m22 - m02 * m20) * d; B[o + 5] = (m02 * m10 - m00 * m12) * d;
    B[o + 6] = (m10 * m21 - m11 * m20) * d; B[o + 7] = (m01 * m20 - m00 * m21) * d; B[o + 8] = (m00 * m11 - m01 * m10) * d;
    this.vol[t] = Math.abs(det) / 6;
    return det;
  }

  /** Solve K0 · out = rhs (out may be rhs). */
  solve(rhs: Float64Array, out: Float64Array) { this.solves++; this.forward(rhs, out, 0); this.backward(out); }

  /** out = L⁻¹ rhs; rhs is zero before dof `first`, so the substitution starts there. */
  forward(rhs: Float64Array, out: Float64Array, first: number) {
    const { L, invD, bw, nd } = this, w = bw + 1;
    for (let i = 0; i < first; i++) out[i] = 0;
    for (let i = first; i < nd; i++) {
      const ri = i * w + bw - i;
      let s = rhs[i]!, j = Math.max(first, i - bw);
      for (; j + 3 < i; j += 4) s -= L[ri + j]! * out[j]! + L[ri + j + 1]! * out[j + 1]! + L[ri + j + 2]! * out[j + 2]! + L[ri + j + 3]! * out[j + 3]!;
      for (; j < i; j++) s -= L[ri + j]! * out[j]!;
      out[i] = s * invD[i]!;
    }
  }

  /** v ← L⁻ᵀ v. */
  backward(v: Float64Array) {
    const { L, invD, bw, nd } = this, w = bw + 1;
    for (let i = nd - 1; i >= 0; i--) {
      const ri = i * w + bw - i, a = v[i]! * invD[i]!;
      v[i] = a;
      if (a === 0) continue;
      let j = Math.max(0, i - bw);
      for (; j + 3 < i; j += 4) { v[j]! -= L[ri + j]! * a; v[j + 1]! -= L[ri + j + 1]! * a; v[j + 2]! -= L[ri + j + 2]! * a; v[j + 3]! -= L[ri + j + 3]! * a; }
      for (; j < i; j++) v[j]! -= L[ri + j]! * a;
    }
  }

  /** Elastic gradient, energy and smallest det F at the current positions. */
  grad() {
    this.grads++;
    const { x, X, tets, vol, B, g, dof, mu, lambda } = this;
    if (this.cfg.linear) {
      const { K, bw, nd, u, nodeOf } = this, w = bw + 1;
      for (let f = 0; f < nd; f++) { const a = 3 * nodeOf[(f / 3) | 0]! + (f % 3); u[f] = x[a]! - X[a]!; }
      g.fill(0);
      let e = 0;
      for (let i = 0; i < nd; i++) {
        const ri = i * w + bw - i;
        let s = K[ri + i]! * u[i]!;
        for (let j = Math.max(0, i - bw); j < i; j++) { s += K[ri + j]! * u[j]!; g[j]! += K[ri + j]! * u[i]!; }
        g[i]! += s;
      }
      for (let i = 0; i < nd; i++) e += 0.5 * g[i]! * u[i]!;
      this.energy = e; this.minJ = 1;
      return;
    }
    g.fill(0);
    const alpha = 1 + mu / lambda, e0 = (1 - alpha) * (1 - alpha);
    let e = 0, minJ = Infinity;
    for (let t = 0; t < this.nt; t++) {
      const n0 = tets[4 * t]!, n1 = tets[4 * t + 1]!, n2 = tets[4 * t + 2]!, n3 = tets[4 * t + 3]!;
      const i0 = 3 * n0, i1 = 3 * n1, i2 = 3 * n2, i3 = 3 * n3, o = 9 * t;
      const B00 = B[o]!, B01 = B[o + 1]!, B02 = B[o + 2]!, B10 = B[o + 3]!, B11 = B[o + 4]!, B12 = B[o + 5]!, B20 = B[o + 6]!, B21 = B[o + 7]!, B22 = B[o + 8]!;
      const ax = x[i1]! - x[i0]!, ay = x[i1 + 1]! - x[i0 + 1]!, az = x[i1 + 2]! - x[i0 + 2]!;
      const bx = x[i2]! - x[i0]!, by = x[i2 + 1]! - x[i0 + 1]!, bz = x[i2 + 2]! - x[i0 + 2]!;
      const cx = x[i3]! - x[i0]!, cy = x[i3 + 1]! - x[i0 + 1]!, cz = x[i3 + 2]! - x[i0 + 2]!;
      const F00 = ax * B00 + bx * B10 + cx * B20, F01 = ax * B01 + bx * B11 + cx * B21, F02 = ax * B02 + bx * B12 + cx * B22;
      const F10 = ay * B00 + by * B10 + cy * B20, F11 = ay * B01 + by * B11 + cy * B21, F12 = ay * B02 + by * B12 + cy * B22;
      const F20 = az * B00 + bz * B10 + cz * B20, F21 = az * B01 + bz * B11 + cz * B21, F22 = az * B02 + bz * B12 + cz * B22;
      const C00 = F11 * F22 - F12 * F21, C01 = F12 * F20 - F10 * F22, C02 = F10 * F21 - F11 * F20;
      const C10 = F02 * F21 - F01 * F22, C11 = F00 * F22 - F02 * F20, C12 = F01 * F20 - F00 * F21;
      const C20 = F01 * F12 - F02 * F11, C21 = F02 * F10 - F00 * F12, C22 = F00 * F11 - F01 * F10;
      const J = F00 * C00 + F01 * C01 + F02 * C02;
      if (J < minJ) minJ = J;
      const V = vol[t]!, s = lambda * (J - alpha) * V, m = mu * V;
      const P00 = m * F00 + s * C00, P01 = m * F01 + s * C01, P02 = m * F02 + s * C02;
      const P10 = m * F10 + s * C10, P11 = m * F11 + s * C11, P12 = m * F12 + s * C12;
      const P20 = m * F20 + s * C20, P21 = m * F21 + s * C21, P22 = m * F22 + s * C22;
      const g1x = P00 * B00 + P01 * B01 + P02 * B02, g1y = P10 * B00 + P11 * B01 + P12 * B02, g1z = P20 * B00 + P21 * B01 + P22 * B02;
      const g2x = P00 * B10 + P01 * B11 + P02 * B12, g2y = P10 * B10 + P11 * B11 + P12 * B12, g2z = P20 * B10 + P21 * B11 + P22 * B12;
      const g3x = P00 * B20 + P01 * B21 + P02 * B22, g3y = P10 * B20 + P11 * B21 + P12 * B22, g3z = P20 * B20 + P21 * B21 + P22 * B22;
      const d0 = dof[n0]!, d1 = dof[n1]!, d2 = dof[n2]!, d3 = dof[n3]!;
      if (d1 >= 0) { g[d1]! += g1x; g[d1 + 1]! += g1y; g[d1 + 2]! += g1z; }
      if (d2 >= 0) { g[d2]! += g2x; g[d2 + 1]! += g2y; g[d2 + 2]! += g2z; }
      if (d3 >= 0) { g[d3]! += g3x; g[d3 + 1]! += g3y; g[d3 + 2]! += g3z; }
      if (d0 >= 0) { g[d0]! -= g1x + g2x + g3x; g[d0 + 1]! -= g1y + g2y + g3y; g[d0 + 2]! -= g1z + g2z + g3z; }
      const I1 = F00 * F00 + F01 * F01 + F02 * F02 + F10 * F10 + F11 * F11 + F12 * F12 + F20 * F20 + F21 * F21 + F22 * F22;
      e += V * (0.5 * mu * (I1 - 3) + 0.5 * lambda * ((J - alpha) * (J - alpha) - e0));
    }
    this.energy = e; this.minJ = minJ;
  }

  /**
   * Kernel around rest point (cx, cz): a Gaussian of width sigma, shifted to zero at its cut-off (so that a moving
   * kernel is continuous), weighted by the tributary area of each node (so that a graded mesh loads the same patch).
   * depth > 0 also takes the layers down to -depth, weighted by their tributary thickness.
   */
  kernel(cx: number, cz: number, sigma: number, depth = 0): Kernel {
    const { xs, ys, zs } = this.cfg, { nx, ny, nz } = this;
    const reach = KERNEL_REACH * sigma, cut = Math.exp(-0.5 * KERNEL_REACH * KERNEL_REACH);
    const trib = (a: number[], i: number) => 0.5 * ((i < a.length - 1 ? a[i + 1]! - a[i]! : 0) + (i > 0 ? a[i]! - a[i - 1]! : 0));
    // Depth weights: the mean over [-depth, 0] of the piecewise linear field, so w_j = ∫ N_j dy / depth with N_j the
    // hat function of layer j. The glued layer (j = 0) has no displacement and simply drops out (no renormalising).
    const layers: [number, number][] = [];
    if (depth <= 0) layers.push([ny, 1]);
    else {
      const wj = new Float64Array(ny + 1);
      for (let m = 0; m < ny; m++) {
        const lo = ys[m]!, hi = ys[m + 1]!, a = Math.max(lo, -depth), b = Math.min(hi, 0);
        if (b <= a) continue;
        const hgt = hi - lo, mid = 0.5 * (a + b);
        wj[m]! += ((hi - mid) / hgt) * (b - a) / depth; wj[m + 1]! += ((mid - lo) / hgt) * (b - a) / depth;
      }
      for (let j = ny; j >= 1; j--) if (wj[j]! > 0) layers.push([j, wj[j]!]);
    }
    const nodes: number[] = [], wt: number[] = [];
    let sum = 0;
    for (let i = 0; i <= nx; i++) {
      const dx = xs[i]! - cx;
      if (Math.abs(dx) > reach) continue;
      for (let k = 0; k <= nz; k++) {
        const dz = zs[k]! - cz, r2 = dx * dx + dz * dz;
        if (r2 >= reach * reach) continue;
        const gs = (Math.exp(-r2 / (2 * sigma * sigma)) - cut) * trib(xs, i) * trib(zs, k);
        sum += gs;
        for (const [j, tj] of layers) { nodes.push(this.node(i, j, k)); wt.push(gs * tj); }
      }
    }
    for (let a = 0; a < wt.length; a++) wt[a]! /= sum;
    return { cx, cz, nodes: Int32Array.from(nodes), wt: Float64Array.from(wt) };
  }

  /** A constraint on the weighted mean displacement of a kernel along component c (0 = x, 1 = y, 2 = z). */
  constraint(k: Kernel, c: number, oneSided = false): Constraint {
    const dofs = new Int32Array(k.nodes.length);
    for (let a = 0; a < dofs.length; a++) dofs[a] = this.dof[k.nodes[a]!]! + c;
    const z = new Float64Array(this.nd);
    let first = this.nd;
    for (let a = 0; a < dofs.length; a++) { z[dofs[a]!]! += k.wt[a]!; if (dofs[a]! < first) first = dofs[a]!; }
    if (this.cfg.linear) { this.forward(z, z, first); this.forwards++; return { dofs, wt: k.wt, target: 0, z: EMPTY, w: z, first, active: true, lam: 0, oneSided }; }
    this.solve(z, z);
    return { dofs, wt: k.wt, target: 0, z, w: EMPTY, first: 0, active: true, lam: 0, oneSided };
  }

  /** Weighted mean displacement of a constraint. */
  mean(c: Constraint): number {
    let q = 0;
    const { x, X, nodeOf } = this;
    for (let a = 0; a < c.dofs.length; a++) { const f = c.dofs[a]!, i = 3 * nodeOf[(f / 3) | 0]! + (f % 3); q += c.wt[a]! * (x[i]! - X[i]!); }
    return q;
  }

  /** Linear stiffness (mN/mm) of the pad at rest against a constraint: 1 / (cᵀ K0⁻¹ c). */
  restStiffness(c: Constraint): number {
    return 1 / this.schur(c, c);
  }

  /** One entry of S = Cᵀ K0⁻¹ C. */
  private schur(ca: Constraint, cb: Constraint): number {
    let s = 0;
    if (this.cfg.linear) { const a = ca.w, b = cb.w; for (let f = Math.max(ca.first, cb.first); f < this.nd; f++) s += a[f]! * b[f]!; return s; }
    for (let a = 0; a < ca.dofs.length; a++) s += ca.wt[a]! * cb.z[ca.dofs[a]!]!;
    return s;
  }

  private multipliers(act: Constraint[], rhs: number[]): number[] {
    const m = act.length;
    const S: number[][] = act.map((ca) => act.map((cb) => this.schur(ca, cb)));
    const b = [...rhs];
    for (let i = 0; i < m; i++) {
      for (let r = i + 1; r < m; r++) { const f = S[r]![i]! / S[i]![i]!; for (let c = i; c < m; c++) S[r]![c]! -= f * S[i]![c]!; b[r]! -= f * b[i]!; }
    }
    for (let i = m - 1; i >= 0; i--) { let s = b[i]!; for (let c = i + 1; c < m; c++) s -= S[i]![c]! * b[c]!; b[i] = s / S[i]![i]!; }
    return b;
  }

  /**
   * One modified Newton iteration with the constraints met exactly:
   *   K0 Δ = −g + C λ,  Cᵀ(u + Δ) = target   →   λ = S⁻¹(target − Cᵀu + Cᵀ K0⁻¹ g),  S = Cᵀ K0⁻¹ C.
   * Afterwards the multipliers are read from the new state: λ = S⁻¹ Zᵀ g.
   */
  iterate() {
    const { g, y, d, nd, x, nodeOf } = this;
    if (this.cfg.linear) { this.superpose(); return; }
    this.solve(g, y);
    let act = this.cons.filter((c) => c.active);
    const rhsOf = (c: Constraint) => { let s = c.target - this.mean(c); for (let a = 0; a < c.dofs.length; a++) s += c.wt[a]! * y[c.dofs[a]!]!; return s; };
    let lam = this.multipliers(act, act.map(rhsOf));
    // A one-sided constraint that would have to pull lets go.
    if (act.some((c, i) => c.oneSided && lam[i]! > 0)) { act = act.filter((c, i) => !(c.oneSided && lam[i]! > 0)); lam = this.multipliers(act, act.map(rhsOf)); }
    let gy = 0;
    for (let f = 0; f < nd; f++) { gy += g[f]! * y[f]!; d[f] = -y[f]!; }
    for (let i = 0; i < act.length; i++) { const z = act[i]!.z, l = lam[i]!; for (let f = 0; f < nd; f++) d[f]! += z[f]! * l; }
    const ePrev = this.energy;
    const still = act.every((c) => Math.abs(c.target - this.mean(c)) < 1e-12);
    let tau = 1, move = 0;
    for (let f = 0; f < nd; f++) { x[3 * nodeOf[(f / 3) | 0]! + (f % 3)]! += d[f]!; if (Math.abs(d[f]!) > move) move = Math.abs(d[f]!); }
    this.grad();
    // Safeguard: no tet may collapse, and without a moving target the energy may not rise.
    for (let h = 0; h < MAX_HALVINGS && (!(this.minJ > J_MIN) || (still && this.energy > ePrev * (1 + 1e-12) + 1e-12)); h++) {
      tau *= 0.5; this.halvings++;
      for (let f = 0; f < nd; f++) x[3 * nodeOf[(f / 3) | 0]! + (f % 3)]! -= tau * d[f]!;
      this.grad();
    }
    this.lastMove = move * tau;
    this.readMultipliers();
    this.residual = gy; // of the state before the step (a free by-product); residualNow() gives the exact one
  }

  /**
   * Linear pad: with only kinematic constraints as load the equilibrium is exact and needs no solve:
   *   u = Z λ,  λ = S⁻¹ target,  S = Cᵀ K0⁻¹ C  (Z = K0⁻¹ C is solved once per kernel).
   */
  private superpose() {
    let act = this.cons.filter((c) => c.active);
    let lam = this.multipliers(act, act.map((c) => c.target));
    if (act.some((c, i) => c.oneSided && lam[i]! > 0)) { act = act.filter((c, i) => !(c.oneSided && lam[i]! > 0)); lam = this.multipliers(act, act.map((c) => c.target)); }
    for (const c of this.cons) c.lam = 0;
    let e = 0;
    act.forEach((c, i) => { c.lam = lam[i]!; e += 0.5 * lam[i]! * c.target; });
    this.energy = e; this.residual = 0; this.dirty = true;
  }

  /**
   * Linear pad: node positions for drawing, x = X + L⁻ᵀ Σ λ_a w_a. One back-substitution for all constraints together,
   * needed once per frame (the forces never need it).
   */
  positions() {
    if (!this.cfg.linear || !this.dirty) { if (this.cfg.linear) this.lastMove = 0; return; }
    const { nd, x, X, nodeOf, y } = this;
    y.fill(0);
    for (const c of this.cons) if (c.active && c.lam !== 0) { const w = c.w, l = c.lam; for (let f = c.first; f < nd; f++) y[f]! += w[f]! * l; }
    this.backward(y); this.backs++;
    let move = 0;
    for (let f = 0; f < nd; f++) {
      const a = 3 * nodeOf[(f / 3) | 0]! + (f % 3), v = X[a]! + y[f]!, dv = Math.abs(v - x[a]!);
      if (dv > move) move = dv;
      x[a] = v;
    }
    this.lastMove = move; this.dirty = false;
  }

  /** λ = S⁻¹ Zᵀ g for the active constraints, from the current gradient. */
  readMultipliers() {
    const { g, nd } = this;
    const act = this.cons.filter((c) => c.active);
    const rhs = act.map((c) => { let s = 0; for (let f = 0; f < nd; f++) s += c.z[f]! * g[f]!; return s; });
    const lam = this.multipliers(act, rhs);
    for (const c of this.cons) c.lam = 0;
    act.forEach((c, i) => { c.lam = lam[i]!; });
  }

  /** Exact reduced residual of the current state (one extra solve): energy above equilibrium ≈ half of this. */
  residualNow(): number {
    const { g, y, nd } = this;
    this.solve(g, y);
    let r = 0;
    for (let f = 0; f < nd; f++) r += g[f]! * y[f]!;
    const act = this.cons.filter((c) => c.active);
    const zg = act.map((c) => { let s = 0; for (let f = 0; f < nd; f++) s += c.z[f]! * g[f]!; return s; });
    const lam = this.multipliers(act, zg);
    act.forEach((_, i) => { r -= lam[i]! * zg[i]!; });
    return r;
  }

  inverted(): number {
    // det F ≤ 0 anywhere shows as minJ ≤ 0 after grad(); count them exactly for the report.
    this.positions();
    let c = 0, mj = Infinity;
    const { x, tets, vol } = this;
    for (let t = 0; t < this.nt; t++) {
      const i0 = 3 * tets[4 * t]!, i1 = 3 * tets[4 * t + 1]!, i2 = 3 * tets[4 * t + 2]!, i3 = 3 * tets[4 * t + 3]!;
      const ax = x[i1]! - x[i0]!, ay = x[i1 + 1]! - x[i0 + 1]!, az = x[i1 + 2]! - x[i0 + 2]!;
      const bx = x[i2]! - x[i0]!, by = x[i2 + 1]! - x[i0 + 1]!, bz = x[i2 + 2]! - x[i0 + 2]!;
      const cx = x[i3]! - x[i0]!, cy = x[i3 + 1]! - x[i0 + 1]!, cz = x[i3 + 2]! - x[i0 + 2]!;
      const v6 = ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
      if (!(v6 > 0)) c++;
      const j = v6 / (6 * vol[t]!);
      if (j < mj) mj = j;
    }
    this.minJgeo = mj;
    return c;
  }
}

// ---------------------------------------------------------------------------------------------------------------
// The needle on the quasi-static pad.

export interface NeedlePrm {
  /** Register values (N, N/mm, N/mm², mm). */
  punctureN: number; tearN: number; k1: number; k2: number; lateralK: number; sigma: number;
  holdDepth: number;
  /** 'glij': the channel slips through the tissue at the tear force (one tear with a length). 'sprong': the product
   *  rule of ronde 10, the hole tears in one go up to where the needle is (a count of discrete tears). */
  tearMode: 'glij' | 'sprong';
  /** A tear is over when the force drops below this fraction of the tear force. */
  tearRelease: number;
  /** Newton iterations per physics step. */
  iterations: number;
}

export interface Tear { t: number; x: number; z: number; forceN: number; lengthMm: number; open: boolean }

export class QsNeedle {
  phase: 'boven' | 'in' = 'boven';
  time = 0;
  puncture: { t: number; indentMm: number; forceN: number } | null = null;
  tears: Tear[] = [];
  /** Readouts in N after each step. */
  tipN = 0; lateralN = 0; peakTipN = 0; peakLateralN = 0;
  /** Reference stiffness of this mesh (mN/mm) at the pad centre: the calibration of the readout. */
  readonly kRefTip: number; readonly kRefLat: number;
  private tipK: Kernel | null = null; private tipC: Constraint | null = null;
  private anchor: [number, number] = [0, 0]; private cx: Constraint | null = null; private cz: Constraint | null = null;
  private prev = { t: 0, x: 0, y: 0, z: 0, f: 0, d: 0 };

  constructor(readonly pad: QsPad, readonly prm: NeedlePrm) {
    // Average the reference over the positions inside one central cell, so that it does not depend on where the
    // centre happens to lie relative to the nodes.
    const { xs, zs } = pad.cfg;
    const ix = xs.findIndex((v) => v >= 0), iz = zs.findIndex((v) => v >= 0);
    const hx = xs[ix]! - xs[ix - 1]!, hz = zs[iz]! - zs[iz - 1]!;
    let st = 0, sl = 0, c = 0;
    const S = 4;
    for (let a = 0; a < S; a++) for (let b = 0; b < S; b++) {
      const px = xs[ix - 1]! + ((a + 0.5) / S) * hx, pz = zs[iz - 1]! + ((b + 0.5) / S) * hz;
      st += pad.restStiffness(pad.constraint(pad.kernel(px, pz, prm.sigma), 1));
      const kh = pad.kernel(px, pz, prm.sigma, prm.holdDepth);
      sl += 0.5 * (pad.restStiffness(pad.constraint(kh, 0)) + pad.restStiffness(pad.constraint(kh, 2)));
      c++;
    }
    this.kRefTip = st / c; this.kRefLat = sl / c;
  }

  /** Register law at the equivalent indentation R / kRef (R in mN). */
  tipLaw(R: number): number { const d = Math.max(0, R / this.kRefTip); return this.prm.k1 * d + this.prm.k2 * d * d; }

  private setHole(ax: number, az: number) {
    const k = this.pad.kernel(ax, az, this.prm.sigma, this.prm.holdDepth);
    this.anchor = [ax, az];
    this.cx = this.pad.constraint(k, 0); this.cz = this.pad.constraint(k, 2);
    this.pad.cons = [this.cx, this.cz];
  }

  /** One fixed physics step with the tip at (x, y, z). */
  step(h: number, x: number, y: number, z: number) {
    const pad = this.pad, prm = this.prm;
    this.time += h;
    if (this.phase === 'boven') {
      if (!this.tipK || Math.abs(this.tipK.cx - x) > 1e-9 || Math.abs(this.tipK.cz - z) > 1e-9) {
        this.tipK = pad.kernel(x, z, prm.sigma);
        this.tipC = pad.constraint(this.tipK, 1, true);
        pad.cons = [this.tipC];
      }
      const c = this.tipC!;
      c.target = y; c.active = true;
      for (let i = 0; i < prm.iterations; i++) pad.iterate();
      const f = this.tipLaw(-c.lam);
      this.tipN = f;
      if (f > this.peakTipN) this.peakTipN = f;
      if (f >= prm.punctureN) {
        // The crossing lies between the previous step and this one: interpolate (the force is a smooth state function).
        // Interpolate the equivalent indentation (linear in the pose on a linear pad) and invert the register law.
        const p = this.prev, dNow = -c.lam / this.kRefTip, dAt = (Math.sqrt(prm.k1 * prm.k1 + 4 * prm.k2 * prm.punctureN) - prm.k1) / (2 * prm.k2);
        const a = dNow > p.d ? Math.min(1, Math.max(0, (dAt - p.d) / (dNow - p.d))) : 1;
        const px = p.x + a * (x - p.x), pz = p.z + a * (z - p.z);
        this.puncture = { t: p.t + a * (this.time - p.t), indentMm: -(p.y + a * (y - p.y)), forceN: f };
        this.phase = 'in';
        this.tipN = 0;
        this.setHole(px, pz);
        this.cx!.target = x - px; this.cz!.target = z - pz;
        this.prev = { t: this.time, x, y, z, f: 0, d: 0 };
        return;
      }
      this.prev = { t: this.time, x, y, z, f, d: Math.max(0, -c.lam / this.kRefTip) };
      return;
    }
    const cx = this.cx!, cz = this.cz!;
    cx.target = x - this.anchor[0]; cz.target = z - this.anchor[1];
    for (let i = 0; i < prm.iterations; i++) pad.iterate();
    // Reaction of the tissue on the needle is −λ; the equivalent deviation is |λ| / kRef, the force the register law.
    const R = Math.hypot(cx.lam, cz.lam), f = (prm.lateralK * R) / this.kRefLat;
    // The channel cannot carry more than the tear force: what the step shows above it is slip or a tear, not force.
    this.lateralN = Math.min(f, prm.tearN);
    if (this.lateralN > this.peakLateralN) this.peakLateralN = this.lateralN;
    const last = this.tears[this.tears.length - 1];
    if (f > prm.tearN) {
      const dx = cx.lam / R, dz = cz.lam / R;
      // Where the force crossed the tear force, between the previous step and this one (linear in the pose).
      const p = this.prev, a = f > p.f ? Math.min(1, Math.max(0, (prm.tearN - p.f) / (f - p.f))) : 1;
      const at = { t: p.t + a * (this.time - p.t), x: p.x + a * (x - p.x), z: p.z + a * (z - p.z) };
      if (prm.tearMode === 'sprong') {
        // Product rule of ronde 10: the hole tears open up to where the needle was when the force crossed.
        this.tears.push({ ...at, forceN: prm.tearN, lengthMm: Math.hypot(at.x - this.anchor[0], at.z - this.anchor[1]), open: false });
        this.setHole(at.x, at.z);
      } else {
        // Return mapping: the channel slips through the tissue by the part of the deviation above the tear force.
        const slip = (f - prm.tearN) / prm.lateralK;
        if (!last || !last.open) this.tears.push({ ...at, forceN: prm.tearN, lengthMm: slip, open: true });
        else last.lengthMm += slip;
        this.setHole(this.anchor[0] + slip * dx, this.anchor[1] + slip * dz);
      }
      this.cx!.target = x - this.anchor[0]; this.cz!.target = z - this.anchor[1];
      // On the linear pad the new equilibrium is free, so the step ends in equilibrium with the moved channel.
      if (pad.cfg.linear) { pad.iterate(); this.lateralN = Math.min(prm.tearN, (prm.lateralK * Math.hypot(this.cx!.lam, this.cz!.lam)) / this.kRefLat); }
      this.prev = { t: this.time, x, y, z, f: this.lateralN, d: 0 };
      return;
    }
    if (last && last.open && f < prm.tearRelease * prm.tearN) last.open = false;
    this.prev = { t: this.time, x, y, z, f, d: 0 };
  }

  /** Take the needle away (for the relaxation test). */
  release() { this.pad.cons = []; }
}

// ---------------------------------------------------------------------------------------------------------------

export type Pose = [number, number, number];

/**
 * Fixed physics step h with the pose interpolated between frame samples. At most `maxSteps` steps per frame: a longer
 * frame is not dropped and not caught up later, its motion is played in maxSteps equal steps (the model is rate
 * independent, so only the path matters); `compressed` counts those frames.
 */
export class QsDriver {
  private tick = 0; private prevT = 0; private prevPose: Pose; private lag = 0;
  steps = 0; compressed = 0;
  constructor(readonly needle: { step(h: number, x: number, y: number, z: number): void }, readonly h: number, readonly maxSteps: number, start: Pose) { this.prevPose = start; }

  frame(t: number, pose: Pose) {
    const q = this.prevPose, span = t - this.prevT;
    const last = Math.floor(t / this.h + 1e-9), due = last - this.tick;
    if (due > this.maxSteps) {
      this.compressed++;
      for (let s = 1; s <= this.maxSteps; s++) { const a = s / this.maxSteps; this.needle.step(span / this.maxSteps, q[0] + a * (pose[0] - q[0]), q[1] + a * (pose[1] - q[1]), q[2] + a * (pose[2] - q[2])); this.steps++; }
      this.tick = last;
    } else {
      while (this.tick < last) {
        this.tick++;
        const a = span > 0 ? Math.min(1, Math.max(0, (this.tick * this.h - this.prevT) / span)) : 1;
        this.needle.step(this.h, q[0] + a * (pose[0] - q[0]), q[1] + a * (pose[1] - q[1]), q[2] + a * (pose[2] - q[2]));
        this.steps++;
      }
    }
    this.prevT = t; this.prevPose = pose;
  }
}

export const B8 = { prickS: 0.1, sideS: 0.2, holdS: 0.3, fromY: 1, toY: -1, sideMm: 7.2 };
export function b8Pose(t: number): Pose {
  const { prickS, sideS, fromY, toY, sideMm } = B8;
  if (t <= prickS) return [0, fromY + ((toY - fromY) * t) / prickS, 0];
  if (t <= prickS + sideS) return [(sideMm * (t - prickS)) / sideS, toY, 0];
  return [sideMm, toY, 0];
}

/**
 * The meshes of the measurement, for a pad of 40 mm by `thickness` by 30 mm. 'u<cell>': uniform. 'g<cell>': cells of
 * that size around the wound (the middle), growing coarser outside, in three layers; 'g1h' has four equal layers.
 */
export function grid(kind: string, thickness = 4): { xs: number[]; ys: number[]; zs: number[] } {
  const T = thickness;
  const U = (c: number) => ({ xs: axisUniform(-20, 20, c), ys: axisUniform(-T, 0, c), zs: axisUniform(-15, 15, c) });
  const three = [-T, -T / 2, -T * 0.1875, 0];
  switch (kind) {
    case 'u4': return U(4);
    case 'u2': return U(2);
    case 'u1.33': return U(4 / 3);
    case 'u1': return U(1);
    case 'g1': return { xs: axisGraded(20, 10, 1, 3), ys: three, zs: axisGraded(15, 5, 1, 3) };
    case 'g1.33': return { xs: axisGraded(20, 10, 4 / 3, 3), ys: three, zs: axisGraded(15, 16 / 3, 4 / 3, 3) };
    case 'g1h': return { xs: axisGraded(20, 10, 1, 3), ys: axisUniform(-T, 0, T / 4), zs: axisGraded(15, 5, 1, 3) };
    // The fine zone is the same 20 by 10 mm for every graded mesh: it has to hold the kernel (3 sigma) around the needle.
    case 'g0.67': return { xs: axisGraded(20, 10, 2 / 3, 4), ys: three, zs: axisGraded(15, 5, 2 / 3, 4) };
    case 'g0.5': return { xs: axisGraded(20, 10, 0.5, 4), ys: three, zs: axisGraded(15, 5, 0.5, 4) };
    // The designer's smaller fine zone (16 by 8 mm), kept to show what a zone smaller than the kernel does.
    case 'g0.67k': return { xs: axisGraded(20, 8, 2 / 3, 4), ys: three, zs: axisGraded(15, 4, 2 / 3, 4) };
    default: throw new Error(kind);
  }
}
