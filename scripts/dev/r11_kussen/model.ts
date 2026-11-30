// Ronde 11, meting: a deformable pad (XPBD on a tetrahedral mesh), separate from the OR code in apps/web/src/ok.
// A measurement rig, not product code: it exists to answer "how fine can the mesh be, at what step, and is it stable".
//
// Units: mm, kg, s. Forces are therefore in mN (kg·mm/s²); reports convert to N with MN_PER_N.
// Material numbers are NOT clinical values: they are placeholders of the measurement (see docs/rondes/ronde-11.md).
// Needle thresholds (puncture force, tear force) come from the parameter register and are passed in.

export const MN_PER_N = 1000;

/** Constitutive model: 'veren' = edge springs + hard volume (naive); 'neo' = per-tet deviatoric + hydrostatic. */
export type Model = 'veren' | 'neo';

export interface PadConfig {
  /** Target cell size of the regular grid (mm). */
  cell: number;
  /** Pad size: width (x), thickness (y, top surface at y = 0), depth (z), in mm. */
  lx: number;
  ly: number;
  lz: number;
  /** Young's modulus (N/mm²) and Poisson ratio of the pad: measurement placeholders. */
  young: number;
  poisson: number;
  /** Real density (kg/mm³) and the factor by which it is scaled up (mass scaling; 1 = real mass). */
  density: number;
  massScale: number;
  model: Model;
  /** Gauss-Seidel sweeps per substep. */
  iterations: number;
  /** Velocity damping (1/s). */
  damping: number;
  /** 'neo' only: solve the deviatoric and hydrostatic constraint of a tet together (2×2) instead of one by one. */
  coupled?: boolean;
}

export interface Kernel {
  /** Rest position (x, z) of the centre. */
  cx: number;
  cz: number;
  idx: Int32Array;
  wt: Float64Array;
  /** Σ wᵢ² / mᵢ: the generalised inverse mass of the weighted point. */
  wInv: number;
}

/** Corner offsets (dx, dy, dz) of the eight cube corners a..h. */
const CORNERS = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]] as const;
/** Five-tet split of a cube; the mirrored split is used on odd cells so that face diagonals match. */
const SPLIT_EVEN = [[0, 1, 2, 4], [1, 3, 2, 7], [1, 4, 5, 7], [2, 4, 6, 7], [1, 2, 4, 7]] as const;
const SPLIT_ODD = [[1, 0, 3, 5], [0, 2, 3, 6], [0, 5, 4, 6], [3, 5, 7, 6], [0, 3, 5, 6]] as const;
const KERNEL_REACH = 3; // kernel radius in sigmas
const KERNEL_MIN_CELLS = 0.6; // a kernel is never narrower than this many cells, or it falls between the nodes

export class Pad {
  readonly cfg: PadConfig;
  readonly nx: number;
  readonly ny: number;
  readonly nz: number;
  readonly n: number;
  readonly nt: number;
  /** Positions, previous positions, velocities, rest positions (3 per node). */
  readonly x: Float64Array;
  readonly p: Float64Array;
  readonly v: Float64Array;
  readonly rest: Float64Array;
  readonly mass: Float64Array;
  /** Inverse mass per node; 0 for the nodes glued to the table. */
  readonly w: Float64Array;
  readonly tets: Int32Array;
  readonly vol: Float64Array;
  readonly invDm: Float64Array;
  readonly edges: Int32Array;
  readonly len0: Float64Array;
  readonly ne: number;
  /** Lamé parameters in mN/mm². */
  readonly mu: number;
  readonly lambda: number;
  private readonly lamD: Float64Array;
  private readonly lamH: Float64Array;
  private readonly lamE: Float64Array;

  /** Sharp tip before puncture: the weighted surface patch may not be above `y`. Force in mN after each substep. */
  tip: { active: boolean; k: Kernel | null; y: number; lam: number; force: number } = { active: false, k: null, y: 0, lam: 0, force: 0 };
  /**
   * Needle through the tissue. 'rond': the hole follows the needle in x and z. 'spleet': after a tear the needle lies
   * in a slit and only pushes on its far end, along (dx, dz).
   */
  hole: { active: boolean; k: Kernel | null; mode: 'rond' | 'spleet'; nx: number; nz: number; dx: number; dz: number; lamA: number; lamB: number; fx: number; fz: number; force: number } =
    { active: false, k: null, mode: 'rond', nx: 0, nz: 0, dx: 1, dz: 0, lamA: 0, lamB: 0, fx: 0, fz: 0, force: 0 };
  /** Blunt ball (a jaw tip). 'radiaal': push nodes out of the ball; 'eenzijdig': surface nodes stay below it. */
  ball: { active: boolean; mode: 'radiaal' | 'eenzijdig'; cx: number; cy: number; cz: number; r: number; force: number } =
    { active: false, mode: 'radiaal', cx: 0, cy: 0, cz: 0, r: 1, force: 0 };

  constructor(cfg: PadConfig) {
    this.cfg = cfg;
    const nx = (this.nx = Math.max(1, Math.round(cfg.lx / cfg.cell)));
    const ny = (this.ny = Math.max(1, Math.round(cfg.ly / cfg.cell)));
    const nz = (this.nz = Math.max(1, Math.round(cfg.lz / cfg.cell)));
    const n = (this.n = (nx + 1) * (ny + 1) * (nz + 1));
    this.x = new Float64Array(3 * n);
    this.p = new Float64Array(3 * n);
    this.v = new Float64Array(3 * n);
    this.rest = new Float64Array(3 * n);
    this.mass = new Float64Array(n);
    this.w = new Float64Array(n);
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) for (let k = 0; k <= nz; k++) {
      const a = 3 * this.node(i, j, k);
      this.rest[a] = -cfg.lx / 2 + (i * cfg.lx) / nx;
      this.rest[a + 1] = -cfg.ly + (j * cfg.ly) / ny;
      this.rest[a + 2] = -cfg.lz / 2 + (k * cfg.lz) / nz;
    }
    this.x.set(this.rest);
    this.p.set(this.rest);

    const tets: number[] = [];
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) {
      const c = CORNERS.map(([dx, dy, dz]) => this.node(i + dx, j + dy, k + dz));
      for (const t of (i + j + k) % 2 === 0 ? SPLIT_EVEN : SPLIT_ODD) tets.push(c[t[0]]!, c[t[1]]!, c[t[2]]!, c[t[3]]!);
    }
    const nt = (this.nt = tets.length / 4);
    this.tets = Int32Array.from(tets);
    this.vol = new Float64Array(nt);
    this.invDm = new Float64Array(9 * nt);
    const rho = cfg.density * cfg.massScale;
    for (let t = 0; t < nt; t++) {
      let V = this.restVolume(t);
      if (V < 0) { // keep a positive orientation
        const s = this.tets[4 * t + 1]!; this.tets[4 * t + 1] = this.tets[4 * t + 2]!; this.tets[4 * t + 2] = s;
        V = -V;
      }
      this.vol[t] = V;
      this.fillInvDm(t);
      for (let c = 0; c < 4; c++) this.mass[this.tets[4 * t + c]!]! += (rho * V) / 4;
    }
    for (let i = 0; i < n; i++) this.w[i] = this.rest[3 * i + 1]! <= -cfg.ly + 1e-9 ? 0 : 1 / this.mass[i]!;

    const seen = new Set<number>();
    const edges: number[] = [];
    for (let t = 0; t < nt; t++) for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) {
      const i = this.tets[4 * t + a]!, j = this.tets[4 * t + b]!;
      const key = i < j ? i * n + j : j * n + i;
      if (!seen.has(key)) { seen.add(key); edges.push(i, j); }
    }
    this.ne = edges.length / 2;
    this.edges = Int32Array.from(edges);
    this.len0 = new Float64Array(this.ne);
    for (let e = 0; e < this.ne; e++) this.len0[e] = this.dist(this.rest, this.edges[2 * e]!, this.edges[2 * e + 1]!);

    const E = cfg.young * MN_PER_N;
    this.mu = E / (2 * (1 + cfg.poisson));
    this.lambda = (E * cfg.poisson) / ((1 + cfg.poisson) * (1 - 2 * cfg.poisson));
    this.lamD = new Float64Array(nt);
    this.lamH = new Float64Array(nt);
    this.lamE = new Float64Array(this.ne);
  }

  node(i: number, j: number, k: number): number { return (i * (this.ny + 1) + j) * (this.nz + 1) + k; }

  private dist(a: Float64Array, i: number, j: number): number {
    return Math.hypot(a[3 * i]! - a[3 * j]!, a[3 * i + 1]! - a[3 * j + 1]!, a[3 * i + 2]! - a[3 * j + 2]!);
  }

  private restVolume(t: number): number { return this.tetVolume(this.rest, t); }

  tetVolume(a: Float64Array, t: number): number {
    const i0 = 3 * this.tets[4 * t]!, i1 = 3 * this.tets[4 * t + 1]!, i2 = 3 * this.tets[4 * t + 2]!, i3 = 3 * this.tets[4 * t + 3]!;
    const ax = a[i1]! - a[i0]!, ay = a[i1 + 1]! - a[i0 + 1]!, az = a[i1 + 2]! - a[i0 + 2]!;
    const bx = a[i2]! - a[i0]!, by = a[i2 + 1]! - a[i0 + 1]!, bz = a[i2 + 2]! - a[i0 + 2]!;
    const cx = a[i3]! - a[i0]!, cy = a[i3 + 1]! - a[i0 + 1]!, cz = a[i3 + 2]! - a[i0 + 2]!;
    return (ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)) / 6;
  }

  /** Inverse of the rest edge matrix Dm (columns x1-x0, x2-x0, x3-x0), row-major. */
  private fillInvDm(t: number) {
    const a = this.rest;
    const i0 = 3 * this.tets[4 * t]!, i1 = 3 * this.tets[4 * t + 1]!, i2 = 3 * this.tets[4 * t + 2]!, i3 = 3 * this.tets[4 * t + 3]!;
    const m00 = a[i1]! - a[i0]!, m10 = a[i1 + 1]! - a[i0 + 1]!, m20 = a[i1 + 2]! - a[i0 + 2]!;
    const m01 = a[i2]! - a[i0]!, m11 = a[i2 + 1]! - a[i0 + 1]!, m21 = a[i2 + 2]! - a[i0 + 2]!;
    const m02 = a[i3]! - a[i0]!, m12 = a[i3 + 1]! - a[i0 + 1]!, m22 = a[i3 + 2]! - a[i0 + 2]!;
    const det = m00 * (m11 * m22 - m12 * m21) - m01 * (m10 * m22 - m12 * m20) + m02 * (m10 * m21 - m11 * m20);
    const B = this.invDm, o = 9 * t, d = 1 / det;
    B[o] = (m11 * m22 - m12 * m21) * d; B[o + 1] = (m02 * m21 - m01 * m22) * d; B[o + 2] = (m01 * m12 - m02 * m11) * d;
    B[o + 3] = (m12 * m20 - m10 * m22) * d; B[o + 4] = (m00 * m22 - m02 * m20) * d; B[o + 5] = (m02 * m10 - m00 * m12) * d;
    B[o + 6] = (m10 * m21 - m11 * m20) * d; B[o + 7] = (m01 * m20 - m00 * m21) * d; B[o + 8] = (m00 * m11 - m01 * m10) * d;
  }

  /** Gaussian weights over the top-surface nodes around rest point (cx, cz); `depth` > 0 also takes nodes down to -depth. */
  kernel(cx: number, cz: number, sigma: number, depth = 0): Kernel {
    const { nx, ny, nz, cfg } = this;
    const hx = cfg.lx / nx, hz = cfg.lz / nz, hy = cfg.ly / ny;
    const s = Math.max(sigma, KERNEL_MIN_CELLS * Math.max(hx, hz));
    const reach = KERNEL_REACH * s;
    const i0 = Math.max(0, Math.floor((cx - reach + cfg.lx / 2) / hx)), i1 = Math.min(nx, Math.ceil((cx + reach + cfg.lx / 2) / hx));
    const k0 = Math.max(0, Math.floor((cz - reach + cfg.lz / 2) / hz)), k1 = Math.min(nz, Math.ceil((cz + reach + cfg.lz / 2) / hz));
    const j0 = Math.max(1, ny - Math.round(depth / hy));
    const idx: number[] = [], wt: number[] = [];
    let sum = 0;
    for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) {
      const dx = -cfg.lx / 2 + i * hx - cx, dz = -cfg.lz / 2 + k * hz - cz;
      const r2 = dx * dx + dz * dz;
      if (r2 > reach * reach) continue;
      const g = Math.exp(-r2 / (2 * s * s));
      for (let j = j0; j <= ny; j++) { idx.push(this.node(i, j, k)); wt.push(g); sum += g; }
    }
    let wInv = 0;
    for (let a = 0; a < wt.length; a++) { wt[a]! /= sum; wInv += wt[a]! * wt[a]! * this.w[idx[a]!]!; }
    return { cx, cz, idx: Int32Array.from(idx), wt: Float64Array.from(wt), wInv };
  }

  /** Weighted position of a kernel (component c: 0 = x, 1 = y, 2 = z). */
  kernelPos(k: Kernel, c: number): number {
    let q = 0;
    for (let a = 0; a < k.idx.length; a++) q += k.wt[a]! * this.x[3 * k.idx[a]! + c]!;
    return q;
  }

  /** One substep of size h (s): predict, solve, update velocities. */
  substep(h: number) {
    const { x, p, v, cfg } = this;
    const n3 = 3 * this.n;
    for (let i = 0; i < n3; i++) { p[i] = x[i]!; x[i]! += h * v[i]!; }
    this.tip.lam = 0;
    this.hole.lamA = 0; this.hole.lamB = 0;
    this.ball.force = 0;
    const many = cfg.iterations > 1;
    if (many) { if (cfg.model === 'neo') { this.lamD.fill(0); this.lamH.fill(0); } else this.lamE.fill(0); }
    for (let it = 0; it < cfg.iterations; it++) {
      if (cfg.model === 'neo') this.solveNeo(h, many); else this.solveSprings(h, many);
      this.solveTip();
      this.solveHole();
      this.solveBall(h);
    }
    const ih = 1 / h, keep = Math.max(0, 1 - cfg.damping * h);
    for (let i = 0; i < n3; i++) v[i] = (x[i]! - p[i]!) * ih * keep;
    const f = ih * ih;
    this.tip.force = -this.tip.lam * f;
    this.hole.fx = this.hole.lamA * f * this.hole.dx - this.hole.lamB * f * this.hole.dz;
    this.hole.fz = this.hole.lamA * f * this.hole.dz + this.hole.lamB * f * this.hole.dx;
    this.hole.force = Math.hypot(this.hole.fx, this.hole.fz);
  }

  private solveSprings(h: number, many: boolean) {
    const { x, w, edges, len0, lamE } = this;
    const E = this.cfg.young * MN_PER_N, ih2 = 1 / (h * h);
    for (let e = 0; e < this.ne; e++) {
      const i = edges[2 * e]!, j = edges[2 * e + 1]!;
      const wi = w[i]!, wj = w[j]!;
      if (wi + wj === 0) continue;
      const a = 3 * i, b = 3 * j;
      const dx = x[a]! - x[b]!, dy = x[a + 1]! - x[b + 1]!, dz = x[a + 2]! - x[b + 2]!;
      const l = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (l === 0) continue;
      const al = ih2 / (E * len0[e]!); // naive rule: spring stiffness = E · rest length
      const lam = many ? lamE[e]! : 0;
      const dl = -(l - len0[e]! + al * lam) / (wi + wj + al);
      if (many) lamE[e] = lam + dl;
      const s = dl / l;
      x[a]! += wi * s * dx; x[a + 1]! += wi * s * dy; x[a + 2]! += wi * s * dz;
      x[b]! -= wj * s * dx; x[b + 1]! -= wj * s * dy; x[b + 2]! -= wj * s * dz;
    }
    // Hard volume conservation per tet: C = V - V0.
    const { tets, vol } = this;
    for (let t = 0; t < this.nt; t++) {
      const n0 = tets[4 * t]!, n1 = tets[4 * t + 1]!, n2 = tets[4 * t + 2]!, n3 = tets[4 * t + 3]!;
      const i0 = 3 * n0, i1 = 3 * n1, i2 = 3 * n2, i3 = 3 * n3;
      const ax = x[i1]! - x[i0]!, ay = x[i1 + 1]! - x[i0 + 1]!, az = x[i1 + 2]! - x[i0 + 2]!;
      const bx = x[i2]! - x[i0]!, by = x[i2 + 1]! - x[i0 + 1]!, bz = x[i2 + 2]! - x[i0 + 2]!;
      const cx = x[i3]! - x[i0]!, cy = x[i3 + 1]! - x[i0 + 1]!, cz = x[i3 + 2]! - x[i0 + 2]!;
      // gradients of 6V: g1 = b×c, g2 = c×a, g3 = a×b, g0 = -(g1+g2+g3)
      const g1x = by * cz - bz * cy, g1y = bz * cx - bx * cz, g1z = bx * cy - by * cx;
      const g2x = cy * az - cz * ay, g2y = cz * ax - cx * az, g2z = cx * ay - cy * ax;
      const g3x = ay * bz - az * by, g3y = az * bx - ax * bz, g3z = ax * by - ay * bx;
      const g0x = -(g1x + g2x + g3x), g0y = -(g1y + g2y + g3y), g0z = -(g1z + g2z + g3z);
      const C = ax * g1x + ay * g1y + az * g1z - 6 * vol[t]!;
      const w0 = w[n0]!, w1 = w[n1]!, w2 = w[n2]!, w3 = w[n3]!;
      const den = w0 * (g0x * g0x + g0y * g0y + g0z * g0z) + w1 * (g1x * g1x + g1y * g1y + g1z * g1z) + w2 * (g2x * g2x + g2y * g2y + g2z * g2z) + w3 * (g3x * g3x + g3y * g3y + g3z * g3z);
      if (den === 0) continue;
      const dl = -C / den;
      x[i0]! += w0 * dl * g0x; x[i0 + 1]! += w0 * dl * g0y; x[i0 + 2]! += w0 * dl * g0z;
      x[i1]! += w1 * dl * g1x; x[i1 + 1]! += w1 * dl * g1y; x[i1 + 2]! += w1 * dl * g1z;
      x[i2]! += w2 * dl * g2x; x[i2 + 1]! += w2 * dl * g2y; x[i2 + 2]! += w2 * dl * g2z;
      x[i3]! += w3 * dl * g3x; x[i3 + 1]! += w3 * dl * g3y; x[i3 + 2]! += w3 * dl * g3z;
    }
  }

  /**
   * Per tet two constraints: deviatoric C_D = |F| (compliance 1/(μV)) and hydrostatic C_H = det F − 1 − μ/λ
   * (compliance 1/(λV)); together they are at rest for F = I. Own formulation, see docs/rondes/ronde-11.md.
   */
  private solveNeo(h: number, many: boolean) {
    const { x, w, tets, vol, invDm, lamD, lamH, mu, lambda } = this;
    const ih2 = 1 / (h * h), gamma = 1 + mu / lambda, coupled = this.cfg.coupled === true;
    for (let t = 0; t < this.nt; t++) {
      const n0 = tets[4 * t]!, n1 = tets[4 * t + 1]!, n2 = tets[4 * t + 2]!, n3 = tets[4 * t + 3]!;
      const w0 = w[n0]!, w1 = w[n1]!, w2 = w[n2]!, w3 = w[n3]!;
      if (w0 + w1 + w2 + w3 === 0) continue;
      const i0 = 3 * n0, i1 = 3 * n1, i2 = 3 * n2, i3 = 3 * n3, o = 9 * t;
      const B00 = invDm[o]!, B01 = invDm[o + 1]!, B02 = invDm[o + 2]!, B10 = invDm[o + 3]!, B11 = invDm[o + 4]!, B12 = invDm[o + 5]!, B20 = invDm[o + 6]!, B21 = invDm[o + 7]!, B22 = invDm[o + 8]!;
      const V = vol[t]!;
      const alD = ih2 / (mu * V), alH = ih2 / (lambda * V);

      let ax = x[i1]! - x[i0]!, ay = x[i1 + 1]! - x[i0 + 1]!, az = x[i1 + 2]! - x[i0 + 2]!;
      let bx = x[i2]! - x[i0]!, by = x[i2 + 1]! - x[i0 + 1]!, bz = x[i2 + 2]! - x[i0 + 2]!;
      let cx = x[i3]! - x[i0]!, cy = x[i3 + 1]! - x[i0 + 1]!, cz = x[i3 + 2]! - x[i0 + 2]!;
      // F = Ds · B, F[r][c]
      let F00 = ax * B00 + bx * B10 + cx * B20, F01 = ax * B01 + bx * B11 + cx * B21, F02 = ax * B02 + bx * B12 + cx * B22;
      let F10 = ay * B00 + by * B10 + cy * B20, F11 = ay * B01 + by * B11 + cy * B21, F12 = ay * B02 + by * B12 + cy * B22;
      let F20 = az * B00 + bz * B10 + cz * B20, F21 = az * B01 + bz * B11 + cz * B21, F22 = az * B02 + bz * B12 + cz * B22;

      // Deviatoric: C = |F|, dC/dF = F / |F|. Node gradients g_k = P · (row k of B).
      const CD = Math.sqrt(F00 * F00 + F01 * F01 + F02 * F02 + F10 * F10 + F11 * F11 + F12 * F12 + F20 * F20 + F21 * F21 + F22 * F22);
      const iC = CD > 0 ? 1 / CD : 0;
      const d1x = (F00 * B00 + F01 * B01 + F02 * B02) * iC, d1y = (F10 * B00 + F11 * B01 + F12 * B02) * iC, d1z = (F20 * B00 + F21 * B01 + F22 * B02) * iC;
      const d2x = (F00 * B10 + F01 * B11 + F02 * B12) * iC, d2y = (F10 * B10 + F11 * B11 + F12 * B12) * iC, d2z = (F20 * B10 + F21 * B11 + F22 * B12) * iC;
      const d3x = (F00 * B20 + F01 * B21 + F02 * B22) * iC, d3y = (F10 * B20 + F11 * B21 + F12 * B22) * iC, d3z = (F20 * B20 + F21 * B21 + F22 * B22) * iC;
      const d0x = -(d1x + d2x + d3x), d0y = -(d1y + d2y + d3y), d0z = -(d1z + d2z + d3z);
      const ADD = w0 * (d0x * d0x + d0y * d0y + d0z * d0z) + w1 * (d1x * d1x + d1y * d1y + d1z * d1z) + w2 * (d2x * d2x + d2y * d2y + d2z * d2z) + w3 * (d3x * d3x + d3y * d3y + d3z * d3z);

      if (!coupled) {
        const lam = many ? lamD[t]! : 0;
        const dl = -(CD + alD * lam) / (ADD + alD);
        if (many) lamD[t] = lam + dl;
        x[i0]! += w0 * dl * d0x; x[i0 + 1]! += w0 * dl * d0y; x[i0 + 2]! += w0 * dl * d0z;
        x[i1]! += w1 * dl * d1x; x[i1 + 1]! += w1 * dl * d1y; x[i1 + 2]! += w1 * dl * d1z;
        x[i2]! += w2 * dl * d2x; x[i2 + 1]! += w2 * dl * d2y; x[i2 + 2]! += w2 * dl * d2z;
        x[i3]! += w3 * dl * d3x; x[i3 + 1]! += w3 * dl * d3y; x[i3 + 2]! += w3 * dl * d3z;
        ax = x[i1]! - x[i0]!; ay = x[i1 + 1]! - x[i0 + 1]!; az = x[i1 + 2]! - x[i0 + 2]!;
        bx = x[i2]! - x[i0]!; by = x[i2 + 1]! - x[i0 + 1]!; bz = x[i2 + 2]! - x[i0 + 2]!;
        cx = x[i3]! - x[i0]!; cy = x[i3 + 1]! - x[i0 + 1]!; cz = x[i3 + 2]! - x[i0 + 2]!;
        F00 = ax * B00 + bx * B10 + cx * B20; F01 = ax * B01 + bx * B11 + cx * B21; F02 = ax * B02 + bx * B12 + cx * B22;
        F10 = ay * B00 + by * B10 + cy * B20; F11 = ay * B01 + by * B11 + cy * B21; F12 = ay * B02 + by * B12 + cy * B22;
        F20 = az * B00 + bz * B10 + cz * B20; F21 = az * B01 + bz * B11 + cz * B21; F22 = az * B02 + bz * B12 + cz * B22;
      }

      // Hydrostatic: C = det F − γ, dC/dF = cofactor matrix (columns f1×f2 etc.).
      const P00 = F11 * F22 - F12 * F21, P01 = F12 * F20 - F10 * F22, P02 = F10 * F21 - F11 * F20;
      const P10 = F02 * F21 - F01 * F22, P11 = F00 * F22 - F02 * F20, P12 = F01 * F20 - F00 * F21;
      const P20 = F01 * F12 - F02 * F11, P21 = F02 * F10 - F00 * F12, P22 = F00 * F11 - F01 * F10;
      const CH = F00 * P00 + F01 * P01 + F02 * P02 - gamma;
      const h1x = P00 * B00 + P01 * B01 + P02 * B02, h1y = P10 * B00 + P11 * B01 + P12 * B02, h1z = P20 * B00 + P21 * B01 + P22 * B02;
      const h2x = P00 * B10 + P01 * B11 + P02 * B12, h2y = P10 * B10 + P11 * B11 + P12 * B12, h2z = P20 * B10 + P21 * B11 + P22 * B12;
      const h3x = P00 * B20 + P01 * B21 + P02 * B22, h3y = P10 * B20 + P11 * B21 + P12 * B22, h3z = P20 * B20 + P21 * B21 + P22 * B22;
      const h0x = -(h1x + h2x + h3x), h0y = -(h1y + h2y + h3y), h0z = -(h1z + h2z + h3z);
      const AHH = w0 * (h0x * h0x + h0y * h0y + h0z * h0z) + w1 * (h1x * h1x + h1y * h1y + h1z * h1z) + w2 * (h2x * h2x + h2y * h2y + h2z * h2z) + w3 * (h3x * h3x + h3y * h3y + h3z * h3z);

      let dD = 0, dH = 0;
      if (coupled) {
        // Solve both multipliers of this tet together: [ADD+αD, ADH; ADH, AHH+αH] · [dD; dH] = −[CD + αD λD; CH + αH λH].
        const ADH = w0 * (d0x * h0x + d0y * h0y + d0z * h0z) + w1 * (d1x * h1x + d1y * h1y + d1z * h1z) + w2 * (d2x * h2x + d2y * h2y + d2z * h2z) + w3 * (d3x * h3x + d3y * h3y + d3z * h3z);
        const lD = many ? lamD[t]! : 0, lH = many ? lamH[t]! : 0;
        const rD = -(CD + alD * lD), rH = -(CH + alH * lH);
        const m00 = ADD + alD, m11 = AHH + alH, det = m00 * m11 - ADH * ADH;
        if (det !== 0) { dD = (rD * m11 - rH * ADH) / det; dH = (rH * m00 - rD * ADH) / det; }
        if (many) { lamD[t] = lD + dD; lamH[t] = lH + dH; }
      } else {
        const lam = many ? lamH[t]! : 0;
        dH = -(CH + alH * lam) / (AHH + alH);
        if (many) lamH[t] = lam + dH;
      }
      x[i0]! += w0 * (dD * d0x + dH * h0x); x[i0 + 1]! += w0 * (dD * d0y + dH * h0y); x[i0 + 2]! += w0 * (dD * d0z + dH * h0z);
      x[i1]! += w1 * (dD * d1x + dH * h1x); x[i1 + 1]! += w1 * (dD * d1y + dH * h1y); x[i1 + 2]! += w1 * (dD * d1z + dH * h1z);
      x[i2]! += w2 * (dD * d2x + dH * h2x); x[i2 + 1]! += w2 * (dD * d2y + dH * h2y); x[i2 + 2]! += w2 * (dD * d2z + dH * h2z);
      x[i3]! += w3 * (dD * d3x + dH * h3x); x[i3 + 1]! += w3 * (dD * d3y + dH * h3y); x[i3 + 2]! += w3 * (dD * d3z + dH * h3z);
    }
  }

  private solveTip() {
    const t = this.tip;
    if (!t.active || !t.k || t.k.wInv === 0) return;
    const k = t.k, x = this.x, w = this.w;
    let q = 0;
    for (let a = 0; a < k.idx.length; a++) q += k.wt[a]! * x[3 * k.idx[a]! + 1]!;
    // Unilateral: the patch may not be above the tip. λ ≤ 0 pushes the patch down.
    let dl = -(q - t.y) / k.wInv;
    if (t.lam + dl > 0) dl = -t.lam;
    if (dl === 0) return;
    t.lam += dl;
    for (let a = 0; a < k.idx.length; a++) { const i = k.idx[a]!; x[3 * i + 1]! += w[i]! * k.wt[a]! * dl; }
  }

  private solveHole() {
    const hl = this.hole;
    if (!hl.active || !hl.k || hl.k.wInv === 0) return;
    const k = hl.k, x = this.x, w = this.w;
    let qx = 0, qz = 0;
    for (let a = 0; a < k.idx.length; a++) { const i = 3 * k.idx[a]!; qx += k.wt[a]! * x[i]!; qz += k.wt[a]! * x[i + 2]!; }
    const ex = qx - hl.nx, ez = qz - hl.nz;
    // Along the pull direction d: the needle pushes the tissue ahead (λA ≥ 0 in a slit); across it the hole follows.
    let dA = -(ex * hl.dx + ez * hl.dz) / k.wInv;
    if (hl.mode === 'spleet' && hl.lamA + dA < 0) dA = -hl.lamA;
    const dB = -(-ex * hl.dz + ez * hl.dx) / k.wInv;
    hl.lamA += dA; hl.lamB += dB;
    const mx = dA * hl.dx - dB * hl.dz, mz = dA * hl.dz + dB * hl.dx;
    for (let a = 0; a < k.idx.length; a++) { const n = k.idx[a]!, i = 3 * n, s = w[n]! * k.wt[a]!; x[i]! += s * mx; x[i + 2]! += s * mz; }
  }

  private solveBall(h: number) {
    const b = this.ball;
    if (!b.active) return;
    const { x, w, mass, nx, ny, nz } = this;
    const ih2 = 1 / (h * h);
    for (let i = 0; i <= nx; i++) for (let k = 0; k <= nz; k++) {
      const n = this.node(i, ny, k), a = 3 * n;
      if (w[n] === 0) continue;
      const dx = x[a]! - b.cx, dy = x[a + 1]! - b.cy, dz = x[a + 2]! - b.cz;
      if (b.mode === 'radiaal') {
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= b.r * b.r || d2 === 0) continue;
        const d = Math.sqrt(d2), s = (b.r - d) / d;
        x[a]! += s * dx; x[a + 1]! += s * dy; x[a + 2]! += s * dz;
        b.force += mass[n]! * (b.r - d) * ih2;
      } else {
        const r2 = dx * dx + dz * dz;
        if (r2 >= b.r * b.r) continue;
        const top = b.cy - Math.sqrt(b.r * b.r - r2);
        if (x[a + 1]! <= top) continue;
        b.force += mass[n]! * (x[a + 1]! - top) * ih2;
        x[a + 1] = top;
      }
    }
  }

  /** Elastic energy (mN·mm), zero at rest. */
  elasticEnergy(): number {
    const { x, tets, vol, invDm, mu, lambda } = this;
    let e = 0;
    if (this.cfg.model === 'veren') {
      const E = this.cfg.young * MN_PER_N;
      for (let k = 0; k < this.ne; k++) { const d = this.dist(x, this.edges[2 * k]!, this.edges[2 * k + 1]!) - this.len0[k]!; e += 0.5 * E * this.len0[k]! * d * d; }
      return e;
    }
    const gamma = 1 + mu / lambda;
    for (let t = 0; t < this.nt; t++) {
      const i0 = 3 * tets[4 * t]!, i1 = 3 * tets[4 * t + 1]!, i2 = 3 * tets[4 * t + 2]!, i3 = 3 * tets[4 * t + 3]!, o = 9 * t;
      const ax = x[i1]! - x[i0]!, ay = x[i1 + 1]! - x[i0 + 1]!, az = x[i1 + 2]! - x[i0 + 2]!;
      const bx = x[i2]! - x[i0]!, by = x[i2 + 1]! - x[i0 + 1]!, bz = x[i2 + 2]! - x[i0 + 2]!;
      const cx = x[i3]! - x[i0]!, cy = x[i3 + 1]! - x[i0 + 1]!, cz = x[i3 + 2]! - x[i0 + 2]!;
      const F00 = ax * invDm[o]! + bx * invDm[o + 3]! + cx * invDm[o + 6]!, F01 = ax * invDm[o + 1]! + bx * invDm[o + 4]! + cx * invDm[o + 7]!, F02 = ax * invDm[o + 2]! + bx * invDm[o + 5]! + cx * invDm[o + 8]!;
      const F10 = ay * invDm[o]! + by * invDm[o + 3]! + cy * invDm[o + 6]!, F11 = ay * invDm[o + 1]! + by * invDm[o + 4]! + cy * invDm[o + 7]!, F12 = ay * invDm[o + 2]! + by * invDm[o + 5]! + cy * invDm[o + 8]!;
      const F20 = az * invDm[o]! + bz * invDm[o + 3]! + cz * invDm[o + 6]!, F21 = az * invDm[o + 1]! + bz * invDm[o + 4]! + cz * invDm[o + 7]!, F22 = az * invDm[o + 2]! + bz * invDm[o + 5]! + cz * invDm[o + 8]!;
      const I1 = F00 * F00 + F01 * F01 + F02 * F02 + F10 * F10 + F11 * F11 + F12 * F12 + F20 * F20 + F21 * F21 + F22 * F22;
      const J = F00 * (F11 * F22 - F12 * F21) - F01 * (F10 * F22 - F12 * F20) + F02 * (F10 * F21 - F11 * F20);
      e += vol[t]! * (0.5 * mu * (I1 - 3) + 0.5 * lambda * ((J - gamma) * (J - gamma) - (1 - gamma) * (1 - gamma)));
    }
    return e;
  }

  kineticEnergy(): number {
    let e = 0;
    const v = this.v;
    for (let i = 0; i < this.n; i++) e += 0.5 * this.mass[i]! * (v[3 * i]! * v[3 * i]! + v[3 * i + 1]! * v[3 * i + 1]! + v[3 * i + 2]! * v[3 * i + 2]!);
    return e;
  }

  /** Number of tets turned inside out, and whether any coordinate is no longer finite. */
  health(): { inverted: number; finite: boolean; maxSpeed: number } {
    let inverted = 0, finite = true, maxSpeed = 0;
    for (let t = 0; t < this.nt; t++) if (!(this.tetVolume(this.x, t) > 0)) inverted++;
    for (let i = 0; i < 3 * this.n; i++) {
      if (!Number.isFinite(this.x[i]!)) finite = false;
      const s = Math.abs(this.v[i]!);
      if (s > maxSpeed) maxSpeed = s;
    }
    return { inverted, finite, maxSpeed };
  }

  /** Root mean square speed of the free nodes (mm/s). */
  rmsSpeed(): number {
    let s = 0, c = 0;
    for (let i = 0; i < this.n; i++) if (this.w[i]! > 0) { s += this.v[3 * i]! ** 2 + this.v[3 * i + 1]! ** 2 + this.v[3 * i + 2]! ** 2; c++; }
    return Math.sqrt(s / Math.max(1, c));
  }
}

// ---------------------------------------------------------------------------------------------------------------
// The needle on the pad: a sharp tip that indents, punctures at the puncture force, and then pulls on its hole.

export interface NeedleParams {
  /** Puncture force at a perpendicular entry and tear force of a hole (N): from the register. */
  punctureN: number;
  tearN: number;
  /** Width of the loaded patch around the tip (mm): from the register (or.tent_sigma_mm). */
  sigma: number;
  /** How deep the needle carries the tissue along once it is in (mm). */
  holdDepth: number;
}

export interface TearEvent { t: number; x: number; z: number; forceN: number; lengthMm: number }

export class NeedleOnPad {
  phase: 'boven' | 'in' = 'boven';
  time = 0;
  puncture: { t: number; indentMm: number; forceN: number } | null = null;
  tears: TearEvent[] = [];
  peakTipN = 0;
  peakLateralN = 0;
  private anchor: [number, number] = [0, 0];

  constructor(readonly pad: Pad, readonly prm: NeedleParams) {}

  /** One fixed step with the tip at (x, y, z). */
  step(h: number, x: number, y: number, z: number) {
    const pad = this.pad, tip = pad.tip, hole = pad.hole;
    if (this.phase === 'boven') {
      if (!tip.k || Math.abs(tip.k.cx - x) > 1e-6 || Math.abs(tip.k.cz - z) > 1e-6) tip.k = pad.kernel(x, z, this.prm.sigma);
      tip.active = true; tip.y = y;
    } else { hole.nx = x; hole.nz = z; }
    pad.substep(h);
    this.time += h;
    if (this.phase === 'boven') {
      const f = tip.force / MN_PER_N;
      if (f > this.peakTipN) this.peakTipN = f;
      if (f >= this.prm.punctureN) {
        this.puncture = { t: this.time, indentMm: -y, forceN: f };
        this.phase = 'in';
        tip.active = false; tip.force = 0;
        this.anchor = [x, z];
        hole.active = true; hole.mode = 'rond'; hole.dx = 1; hole.dz = 0; hole.nx = x; hole.nz = z;
        hole.k = pad.kernel(x, z, this.prm.sigma, this.prm.holdDepth);
      }
      return;
    }
    const f = hole.force / MN_PER_N;
    if (f > this.peakLateralN) this.peakLateralN = f;
    if (f > this.prm.tearN) {
      // The hole tears into a slit up to where the needle now is; the needle then only pushes on the far end.
      const len = Math.hypot(x - this.anchor[0], z - this.anchor[1]);
      this.tears.push({ t: this.time, x, z, forceN: f, lengthMm: len });
      hole.dx = hole.fx / hole.force; hole.dz = hole.fz / hole.force;
      hole.mode = 'spleet';
      this.anchor = [x, z];
      hole.k = pad.kernel(x, z, this.prm.sigma, this.prm.holdDepth);
      hole.force = 0;
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Driving the needle from frames: the same motion sampled at a frame rate, stepped in two ways.

export type Pose = [number, number, number];

/**
 * 'vast': a fixed physics step h; every frame runs the whole steps that fit, with the pose interpolated between the
 * previous and the current frame sample. 'beeld': one update per frame of the frame's own length (in `sub` equal
 * substeps), with the pose of that frame: what a per-frame update does.
 */
export class Driver {
  private tick = 0;
  private prevT = 0;
  private prevPose: Pose;
  steps = 0;

  constructor(readonly needle: NeedleOnPad, readonly mode: 'vast' | 'beeld', readonly h: number, readonly sub: number, start: Pose) {
    this.prevPose = start;
  }

  /** A frame at time t (s) with the sampled pose. */
  frame(t: number, pose: Pose) {
    if (this.mode === 'beeld') {
      const dt = (t - this.prevT) / this.sub;
      for (let s = 0; s < this.sub; s++) { this.needle.step(dt, pose[0], pose[1], pose[2]); this.steps++; }
    } else {
      const last = Math.floor(t / this.h + 1e-9);
      const span = t - this.prevT;
      while (this.tick < last) {
        this.tick++;
        const a = span > 0 ? Math.min(1, Math.max(0, (this.tick * this.h - this.prevT) / span)) : 1;
        const q = this.prevPose;
        this.needle.step(this.h, q[0] + a * (pose[0] - q[0]), q[1] + a * (pose[1] - q[1]), q[2] + a * (pose[2] - q[2]));
        this.steps++;
      }
    }
    this.prevT = t;
    this.prevPose = pose;
  }
}

/** The B8 motion of review R10.0, on this pad: prick straight down in 0,1 s, then 7,2 mm sideways in 0,2 s, then hold. */
export const B8 = { prickS: 0.1, sideS: 0.2, holdS: 0.3, fromY: 1, toY: -1, sideMm: 7.2 };

export function b8Pose(t: number): Pose {
  const { prickS, sideS, fromY, toY, sideMm } = B8;
  if (t <= prickS) return [0, fromY + ((toY - fromY) * t) / prickS, 0];
  if (t <= prickS + sideS) return [(sideMm * (t - prickS)) / sideS, toY, 0];
  return [sideMm, toY, 0];
}
