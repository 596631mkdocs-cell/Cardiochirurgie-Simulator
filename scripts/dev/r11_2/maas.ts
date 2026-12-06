/**
 * Ronde 11.2, meting (geen productcode): het kussen van 11.1 met een snede in de maas.
 *
 * Same structured grid, the same five-tetrahedron split and the same banded Cholesky as apps/web/src/ok/kussen.ts, with
 * three additions that the question of 11.2 needs:
 *  - a cut on the plane z = 0: the nodes on that plane are doubled over a length and down to a depth, so that the two
 *    wound walls move apart (side A is z < 0, side B is z > 0);
 *  - a stiffness per layer of cells (a soft bottom layer under a stiffer top), and optionally a strip of the bottom next
 *    to the wound that is not glued;
 *  - nodes whose displacement is prescribed (a grasp as a rigid patch), for the comparison with a corotational solve.
 * Every number here is a model choice for the measurement (placeholder, no source checked). Units: mm, N, N/mm².
 */

export interface WondSpec {
  xs: number[];
  ys: number[];
  zs: number[];
  young: number;
  poisson: number;
  /** Stiffness of each layer of cells as a factor of `young`, bottom layer first (default all 1). */
  layerE?: number[];
  /** The cut on z = 0: between x0 and x1, from the surface down to `depth` (≥ thickness: through and through). */
  cut?: { x0: number; x1: number; depth: number };
  /** The bottom is free (not glued) where |z| < freeWidth, along the cut. */
  freeWidth?: number;
}

const DIM = 3;
const TET = 4;
const MAT = 9;
const CORNERS = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]] as const;
const SPLIT_EVEN = [[0, 1, 2, 4], [1, 3, 2, 7], [1, 4, 5, 7], [2, 4, 6, 7], [1, 2, 4, 7]] as const;
const SPLIT_ODD = [[1, 0, 3, 5], [0, 2, 3, 6], [0, 5, 4, 6], [3, 5, 7, 6], [0, 3, 5, 6]] as const;
const EPS = 1e-9;

export interface Row { dofs: Int32Array; wt: Float64Array; w: Float64Array; first: number; v?: Float64Array }

/** In-place banded Cholesky of the lower band `L` (row r, column s at L[r·(bw+1) + bw − r + s]); returns 1/diag. */
export function factorBand(L: Float64Array, nd: number, bw: number): Float64Array {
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
        if (!(s > 0)) throw new Error(`stijfheid niet positief bij vrijheidsgraad ${i} (${s})`);
        L[ri + i] = Math.sqrt(s);
        invD[i] = 1 / (L[ri + i] as number);
      }
    }
  }
  return invD;
}

export function forwardBand(L: Float64Array, invD: Float64Array, nd: number, bw: number, rhs: Float64Array, out: Float64Array, first = 0) {
  const w = bw + 1;
  for (let i = 0; i < first; i++) out[i] = 0;
  for (let i = first; i < nd; i++) {
    const ri = i * w + bw - i;
    let s = rhs[i] as number;
    for (let j = Math.max(first, i - bw); j < i; j++) s -= (L[ri + j] as number) * (out[j] as number);
    out[i] = s * (invD[i] as number);
  }
}

export function backwardBand(L: Float64Array, invD: Float64Array, nd: number, bw: number, v: Float64Array) {
  const w = bw + 1;
  for (let i = nd - 1; i >= 0; i--) {
    const ri = i * w + bw - i;
    const a = (v[i] as number) * (invD[i] as number);
    v[i] = a;
    if (a === 0) continue;
    for (let j = Math.max(0, i - bw); j < i; j++) v[j] = (v[j] as number) - (L[ri + j] as number) * a;
  }
}

export class WondMaas {
  readonly nx: number;
  readonly ny: number;
  readonly nz: number;
  /** Grid nodes, then the copies on side A of the cut. */
  readonly n: number;
  readonly n0: number;
  readonly X: Float64Array;
  readonly copyA: Int32Array;
  /** For a copy: the grid node it doubles (−1 for a grid node). */
  readonly original: Int32Array;
  readonly tets: Int32Array;
  readonly vol: Float64Array;
  readonly B: Float64Array;
  readonly tetMu: Float64Array;
  readonly tetLambda: Float64Array;
  /** First dof of a node; −1 glued, −2 prescribed. */
  readonly dof: Int32Array;
  readonly nodeOf: Int32Array;
  readonly nd: number;
  readonly bw: number;
  readonly kc: number;
  readonly L: Float64Array;
  readonly invD: Float64Array;
  readonly factorMs: number;
  /** Tetrahedra around each node (CSR), for the rotation field. */
  private readonly adjStart: Int32Array;
  private readonly adj: Int32Array;

  constructor(readonly spec: WondSpec, prescribed: number[] = []) {
    const t0 = performance.now();
    const { xs, ys, zs } = spec;
    this.nx = xs.length - 1;
    this.ny = ys.length - 1;
    this.nz = zs.length - 1;
    const n0 = (this.n0 = (this.nx + 1) * (this.ny + 1) * (this.nz + 1));
    this.kc = zs.findIndex((z) => Math.abs(z) < EPS);
    const cut = spec.cut;
    if (cut && this.kc < 0) throw new Error('de snede vraagt een knopenvlak op z = 0');
    const thickness = -(ys[0] as number);
    const isCut = (i: number, j: number) => !!cut && (xs[i] as number) > cut.x0 + EPS && (xs[i] as number) < cut.x1 - EPS && (ys[j] as number) > -cut.depth - EPS && ((ys[j] as number) > -thickness + EPS || cut.depth >= thickness - EPS);
    const copyA = (this.copyA = new Int32Array(n0).fill(-1));
    let n = n0;
    if (cut) for (let i = 0; i <= this.nx; i++) for (let j = 0; j <= this.ny; j++) if (isCut(i, j)) copyA[this.node(i, j, this.kc)] = n++;
    this.n = n;
    this.original = new Int32Array(n).fill(-1);
    this.X = new Float64Array(DIM * n);
    const pres = new Set(prescribed);
    this.dof = new Int32Array(n).fill(-1);
    const nodeOf: number[] = [];
    let nd = 0;
    const free = (i: number, j: number, k: number) => {
      if (j > 0) return true;
      const fw = spec.freeWidth ?? 0;
      return !!cut && fw > 0 && Math.abs(zs[k] as number) < fw - EPS && (xs[i] as number) > cut.x0 + EPS && (xs[i] as number) < cut.x1 - EPS;
    };
    for (let i = 0; i <= this.nx; i++) for (let k = 0; k <= this.nz; k++) for (let j = 0; j <= this.ny; j++) {
      const a = this.node(i, j, k);
      const twins = copyA[a] as number >= 0 ? [copyA[a] as number, a] : [a];
      for (const b of twins) {
        this.X[DIM * b] = xs[i] as number;
        this.X[DIM * b + 1] = ys[j] as number;
        this.X[DIM * b + 2] = zs[k] as number;
        if (b !== a) this.original[b] = a;
        if (pres.has(b)) this.dof[b] = -2;
        else if (free(i, j, k)) { this.dof[b] = nd; nd += DIM; nodeOf.push(b); }
      }
    }
    this.nd = nd;
    this.nodeOf = Int32Array.from(nodeOf);
    const tets: number[] = [];
    const layer: number[] = [];
    for (let i = 0; i < this.nx; i++) for (let j = 0; j < this.ny; j++) for (let k = 0; k < this.nz; k++) {
      const c = CORNERS.map(([dx, dy, dz]) => {
        const g = this.node(i + dx, j + dy, k + dz);
        // A cell on side A takes the copies of the nodes on the cut plane.
        return k + 1 === this.kc && dz === 1 && (copyA[g] as number) >= 0 ? (copyA[g] as number) : g;
      });
      for (const t of (i + j + k) % 2 === 0 ? SPLIT_EVEN : SPLIT_ODD) { tets.push(c[t[0]] as number, c[t[1]] as number, c[t[2]] as number, c[t[3]] as number); layer.push(j); }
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
    const nu = spec.poisson;
    this.tetMu = new Float64Array(nt);
    this.tetLambda = new Float64Array(nt);
    for (let t = 0; t < nt; t++) {
      const E = spec.young * (spec.layerE?.[layer[t] as number] ?? 1);
      this.tetMu[t] = E / (2 * (1 + nu));
      this.tetLambda[t] = (E * nu) / ((1 + nu) * (1 - 2 * nu));
    }
    let bw = 0;
    for (let t = 0; t < nt; t++) for (let a = 0; a < TET; a++) for (let b = 0; b < TET; b++) {
      const p = this.dof[this.tets[TET * t + a] as number] as number;
      const q = this.dof[this.tets[TET * t + b] as number] as number;
      if (p >= 0 && q >= 0 && p - q + 2 > bw) bw = p - q + 2;
    }
    this.bw = bw;
    this.L = new Float64Array(nd * (bw + 1));
    this.assemble(this.L, null);
    this.invD = factorBand(this.L, nd, bw);
    const count = new Int32Array(n + 1);
    for (let q = 0; q < this.tets.length; q++) count[(this.tets[q] as number) + 1]++;
    for (let a = 0; a < n; a++) count[a + 1] = (count[a + 1] as number) + (count[a] as number);
    this.adjStart = count;
    this.adj = new Int32Array(this.tets.length);
    const fill = Int32Array.from(count.subarray(0, n));
    for (let t = 0; t < nt; t++) for (let a = 0; a < TET; a++) { const nodeIdx = this.tets[TET * t + a] as number; this.adj[fill[nodeIdx] as number] = t; fill[nodeIdx] = (fill[nodeIdx] as number) + 1; }
    this.factorMs = performance.now() - t0;
  }

  node(i: number, j: number, k: number): number {
    return (i * (this.nz + 1) + k) * (this.ny + 1) + j;
  }

  /** The node at grid place (i, j, k) as seen from a side: on the cut plane side A has its own copy. */
  nodeOn(i: number, j: number, k: number, side: 'A' | 'B'): number {
    const g = this.node(i, j, k);
    return side === 'A' && k === this.kc && (this.copyA[g] as number) >= 0 ? (this.copyA[g] as number) : g;
  }

  private fillB(t: number): number {
    const a = this.X;
    const T = this.tets;
    const i0 = DIM * (T[TET * t] as number); const i1 = DIM * (T[TET * t + 1] as number); const i2 = DIM * (T[TET * t + 2] as number); const i3 = DIM * (T[TET * t + 3] as number);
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
    this.vol[t] = Math.abs(det) / 6;
    return det;
  }

  /** Gradients of the four shape functions (G[3a + c] = ∂N_a/∂X_c). */
  gradients(t: number, G: Float64Array) {
    const o = MAT * t;
    const B = this.B;
    for (let c = 0; c < DIM; c++) {
      G[DIM + c] = B[o + c] as number;
      G[2 * DIM + c] = B[o + DIM + c] as number;
      G[3 * DIM + c] = B[o + 2 * DIM + c] as number;
      G[c] = -((G[DIM + c] as number) + (G[2 * DIM + c] as number) + (G[3 * DIM + c] as number));
    }
  }

  /**
   * Assemble the stiffness band. `rot` null: the stiffness at rest. Otherwise the corotational tangent R K Rᵀ with the
   * rotation of each tetrahedron (9 numbers per tetrahedron, row-major): for an isotropic material that is the rest
   * stiffness with rotated gradients.
   */
  assemble(L: Float64Array, rot: Float64Array | null) {
    const bw = this.bw;
    const w = bw + 1;
    const G = new Float64Array(TET * DIM);
    const H = new Float64Array(TET * DIM);
    const nt = this.vol.length;
    for (let t = 0; t < nt; t++) {
      this.gradients(t, G);
      if (rot) {
        const o = MAT * t;
        for (let a = 0; a < TET; a++) for (let i = 0; i < DIM; i++) H[DIM * a + i] = (rot[o + DIM * i] as number) * (G[DIM * a] as number) + (rot[o + DIM * i + 1] as number) * (G[DIM * a + 1] as number) + (rot[o + DIM * i + 2] as number) * (G[DIM * a + 2] as number);
      } else H.set(G);
      const V = this.vol[t] as number;
      const mu = this.tetMu[t] as number;
      const la = this.tetLambda[t] as number;
      for (let a = 0; a < TET; a++) {
        const p = this.dof[this.tets[TET * t + a] as number] as number;
        if (p < 0) continue;
        for (let b = 0; b < TET; b++) {
          const q = this.dof[this.tets[TET * t + b] as number] as number;
          if (q < 0) continue;
          const ga = DIM * a;
          const gb = DIM * b;
          const d = (H[ga] as number) * (H[gb] as number) + (H[ga + 1] as number) * (H[gb + 1] as number) + (H[ga + 2] as number) * (H[gb + 2] as number);
          for (let i = 0; i < DIM; i++) for (let k = 0; k < DIM; k++) {
            const r = p + i;
            const s = q + k;
            if (s > r) continue;
            const kab = mu * ((i === k ? d : 0) + (H[ga + k] as number) * (H[gb + i] as number)) + la * (H[ga + i] as number) * (H[gb + k] as number);
            L[r * w + bw - r + s] = (L[r * w + bw - r + s] as number) + V * kab;
          }
        }
      }
    }
  }

  forward(rhs: Float64Array, out: Float64Array, first = 0) { forwardBand(this.L, this.invD, this.nd, this.bw, rhs, out, first); }
  backward(v: Float64Array) { backwardBand(this.L, this.invD, this.nd, this.bw, v); }

  /** A constraint row from node weights along one direction: c and L⁻¹c (and K⁻¹c when `full`). */
  row(nodes: number[], wt: number[], comp: number, full = false): Row { return this.rowOf(nodes.map((a, m) => [a, comp, wt[m] as number] as [number, number, number]), full); }

  /** A constraint row from (node, component, weight) triples. */
  rowOf(entries: [number, number, number][], full = false): Row {
    const acc = new Map<number, number>();
    for (const [a, comp, wgt] of entries) {
      const d0 = this.dof[a] as number;
      if (d0 < 0) continue;
      acc.set(d0 + comp, (acc.get(d0 + comp) ?? 0) + wgt);
    }
    const dofs = Int32Array.from(acc.keys());
    const wt = Float64Array.from(acc.values());
    const rhs = new Float64Array(this.nd);
    let first = this.nd;
    dofs.forEach((d, m) => { rhs[d] = wt[m] as number; if (d < first) first = d; });
    this.forward(rhs, rhs, first);
    const r: Row = { dofs, wt, w: rhs, first };
    if (full) { r.v = Float64Array.from(rhs); this.backward(r.v); }
    return r;
  }

  /**
   * The Gaussian patch of 11.1 around (x, z), on one side of the wound: nodes across the cut do not belong to it. `deep`:
   * the layers down to `holdDepth`, weighted by their share. Returns nodes and weights (sum 1).
   */
  patch(x: number, z: number, sigma: number, deep: boolean, holdDepth: number, reachSigma = 3): { nodes: number[]; wt: number[] } {
    const { xs, ys, zs } = this.spec;
    const cut = this.spec.cut;
    const side: 'A' | 'B' = z < 0 ? 'A' : 'B';
    const reach = reachSigma * sigma;
    const floor = Math.exp(-(reachSigma * reachSigma) / 2);
    const trib = (a: number[], i: number) => ((i < a.length - 1 ? (a[i + 1] as number) - (a[i] as number) : 0) + (i > 0 ? (a[i] as number) - (a[i - 1] as number) : 0)) / 2;
    const layers: [number, number][] = [];
    if (!deep) layers.push([this.ny, 1]);
    else {
      const wj = new Float64Array(this.ny + 1);
      for (let m = 0; m < this.ny; m++) {
        const lo = ys[m] as number;
        const hi = ys[m + 1] as number;
        const a = Math.max(lo, -holdDepth);
        const b = Math.min(hi, 0);
        if (b <= a) continue;
        const mid = (a + b) / 2;
        wj[m] = (wj[m] as number) + (((hi - mid) / (hi - lo)) * (b - a)) / holdDepth;
        wj[m + 1] = (wj[m + 1] as number) + (((mid - lo) / (hi - lo)) * (b - a)) / holdDepth;
      }
      for (let j = this.ny; j >= 1; j--) if ((wj[j] as number) > 0) layers.push([j, wj[j] as number]);
    }
    const nodes: number[] = [];
    const wt: number[] = [];
    let sum = 0;
    for (let i = 0; i <= this.nx; i++) {
      const dx = (xs[i] as number) - x;
      if (Math.abs(dx) >= reach) continue;
      const inCut = !!cut && (xs[i] as number) > cut.x0 + EPS && (xs[i] as number) < cut.x1 - EPS;
      for (let k = 0; k <= this.nz; k++) {
        const zk = zs[k] as number;
        const dz = zk - z;
        const r2 = dx * dx + dz * dz;
        if (r2 >= reach * reach) continue;
        // Across the wound: not part of this patch (the cut is taken as through the hold depth here).
        if (inCut && ((side === 'A' && zk > EPS) || (side === 'B' && zk < -EPS))) continue;
        let g = (Math.exp(-r2 / (2 * sigma * sigma)) - floor) * trib(xs, i) * trib(zs, k);
        // A node on the wound's edge carries half a cell.
        if (inCut && k === this.kc) g /= 2;
        if (!(g > 0)) continue;
        sum += g;
        for (const [j, tj] of layers) { nodes.push(this.nodeOn(i, j, k, side)); wt.push(g * tj); }
      }
    }
    return { nodes, wt: wt.map((v) => v / sum) };
  }

  /** Displacement of every node (3 per node; 0 where glued) from the free dofs and the prescribed displacements. */
  full(u: Float64Array, prescribed?: Map<number, [number, number, number]>): Float64Array {
    const out = new Float64Array(DIM * this.n);
    for (let f = 0; f < this.nd; f++) out[DIM * (this.nodeOf[Math.floor(f / DIM)] as number) + (f % DIM)] = u[f] as number;
    if (prescribed) for (const [a, d] of prescribed) { out[DIM * a] = d[0]; out[DIM * a + 1] = d[1]; out[DIM * a + 2] = d[2]; }
    return out;
  }

  /** Linear elastic force K·u on every node (also glued and prescribed ones), from a displacement of every node. */
  linearForce(uAll: Float64Array): Float64Array {
    const f = new Float64Array(DIM * this.n);
    const G = new Float64Array(TET * DIM);
    const T = this.tets;
    for (let t = 0; t < this.vol.length; t++) {
      this.gradients(t, G);
      // H = ∇u
      const H = [0, 0, 0, 0, 0, 0, 0, 0, 0];
      for (let a = 0; a < TET; a++) {
        const o = DIM * (T[TET * t + a] as number);
        for (let i = 0; i < DIM; i++) for (let c = 0; c < DIM; c++) H[DIM * i + c] = (H[DIM * i + c] as number) + (uAll[o + i] as number) * (G[DIM * a + c] as number);
      }
      const mu = this.tetMu[t] as number;
      const la = this.tetLambda[t] as number;
      const tr = (H[0] as number) + (H[4] as number) + (H[8] as number);
      const V = this.vol[t] as number;
      for (let a = 0; a < TET; a++) {
        const o = DIM * (T[TET * t + a] as number);
        for (let i = 0; i < DIM; i++) {
          let s = 0;
          for (let c = 0; c < DIM; c++) s += (mu * ((H[DIM * i + c] as number) + (H[DIM * c + i] as number)) + (i === c ? la * tr : 0)) * (G[DIM * a + c] as number);
          f[o + i] = (f[o + i] as number) + V * s;
        }
      }
    }
    return f;
  }

  /** Solve K u = rhs on the free dofs (in place). */
  solve(rhs: Float64Array): Float64Array {
    this.forward(rhs, rhs, 0);
    this.backward(rhs);
    return rhs;
  }

  /** The linear answer to prescribed displacements: K_ff u_f = −K_fp u_p. */
  solvePrescribed(prescribed: Map<number, [number, number, number]>): Float64Array {
    const uAll = this.full(new Float64Array(this.nd), prescribed);
    const f = this.linearForce(uAll);
    const rhs = new Float64Array(this.nd);
    for (let d = 0; d < this.nd; d++) rhs[d] = -(f[DIM * (this.nodeOf[Math.floor(d / DIM)] as number) + (d % DIM)] as number);
    return this.solve(rhs);
  }

  /**
   * The rotation vector of the linear field at every node: w = ½ curl u, the mean over the tetrahedra around the node
   * weighted by volume (3 per node).
   */
  rotationField(uAll: Float64Array): Float64Array {
    const nt = this.vol.length;
    const wt = new Float64Array(DIM * nt);
    const G = new Float64Array(TET * DIM);
    const T = this.tets;
    for (let t = 0; t < nt; t++) {
      this.gradients(t, G);
      let hyz = 0; let hzy = 0; let hxz = 0; let hzx = 0; let hxy = 0; let hyx = 0;
      for (let a = 0; a < TET; a++) {
        const o = DIM * (T[TET * t + a] as number);
        const ux = uAll[o] as number; const uy = uAll[o + 1] as number; const uz = uAll[o + 2] as number;
        const gx = G[DIM * a] as number; const gy = G[DIM * a + 1] as number; const gz = G[DIM * a + 2] as number;
        hxy += ux * gy; hxz += ux * gz; hyx += uy * gx; hyz += uy * gz; hzx += uz * gx; hzy += uz * gy;
      }
      wt[DIM * t] = (hzy - hyz) / 2;
      wt[DIM * t + 1] = (hxz - hzx) / 2;
      wt[DIM * t + 2] = (hyx - hxy) / 2;
    }
    const w = new Float64Array(DIM * this.n);
    for (let a = 0; a < this.n; a++) {
      let V = 0; let x = 0; let y = 0; let z = 0;
      for (let q = this.adjStart[a] as number; q < (this.adjStart[a + 1] as number); q++) {
        const t = this.adj[q] as number;
        const v = this.vol[t] as number;
        V += v; x += v * (wt[DIM * t] as number); y += v * (wt[DIM * t + 1] as number); z += v * (wt[DIM * t + 2] as number);
      }
      if (V > 0) { w[DIM * a] = x / V; w[DIM * a + 1] = y / V; w[DIM * a + 2] = z / V; }
    }
    return w;
  }

  /** Node positions for a displacement of every node. */
  positions(uAll: Float64Array): Float64Array {
    const x = Float64Array.from(this.X);
    for (let i = 0; i < x.length; i++) x[i] = (x[i] as number) + (uAll[i] as number);
    return x;
  }

  /**
   * The warped positions: every node's linear displacement turned with the rotation of the linear field at that node,
   * x = X + R̃(w)·u with R̃(w) = ∫₀¹ exp(s·[w]×) ds. Exact for a part that turns rigidly about a point that stays.
   */
  warp(uAll: Float64Array, wAll = this.rotationField(uAll)): Float64Array {
    const x = Float64Array.from(this.X);
    const d: [number, number, number] = [0, 0, 0];
    for (let a = 0; a < this.n; a++) {
      const o = DIM * a;
      warpVec([wAll[o] as number, wAll[o + 1] as number, wAll[o + 2] as number], [uAll[o] as number, uAll[o + 1] as number, uAll[o + 2] as number], d);
      x[o] = (x[o] as number) + d[0]; x[o + 1] = (x[o + 1] as number) + d[1]; x[o + 2] = (x[o + 2] as number) + d[2];
    }
    return x;
  }

  /** Smallest and largest volume of a tetrahedron as a fraction of its rest volume, and the total volume ratio of a set. */
  volumes(x: Float64Array, only?: (t: number) => boolean): { min: number; max: number; total: number; flipped: number } {
    let min = Infinity; let max = -Infinity; let v0 = 0; let v1 = 0; let flipped = 0;
    const T = this.tets;
    for (let t = 0; t < this.vol.length; t++) {
      if (only && !only(t)) continue;
      const i0 = DIM * (T[TET * t] as number); const i1 = DIM * (T[TET * t + 1] as number); const i2 = DIM * (T[TET * t + 2] as number); const i3 = DIM * (T[TET * t + 3] as number);
      const ax = (x[i1] as number) - (x[i0] as number); const ay = (x[i1 + 1] as number) - (x[i0 + 1] as number); const az = (x[i1 + 2] as number) - (x[i0 + 2] as number);
      const bx = (x[i2] as number) - (x[i0] as number); const by = (x[i2 + 1] as number) - (x[i0 + 1] as number); const bz = (x[i2 + 2] as number) - (x[i0 + 2] as number);
      const cx = (x[i3] as number) - (x[i0] as number); const cy = (x[i3 + 1] as number) - (x[i0 + 1] as number); const cz = (x[i3 + 2] as number) - (x[i0 + 2] as number);
      const r = (ax * (by * cz - bz * cy) - bx * (ay * cz - az * cy) + cx * (ay * bz - az * by)) / 6 / (this.vol[t] as number);
      if (r < min) min = r;
      if (r > max) max = r;
      if (r <= 0) flipped++;
      v0 += this.vol[t] as number;
      v1 += r * (this.vol[t] as number);
    }
    return { min, max, total: v1 / v0, flipped };
  }

  /** Centre of a tetrahedron at rest. */
  centre(t: number): [number, number, number] {
    const T = this.tets;
    const c: [number, number, number] = [0, 0, 0];
    for (let a = 0; a < TET; a++) for (let i = 0; i < DIM; i++) c[i] = (c[i] as number) + (this.X[DIM * (T[TET * t + a] as number) + i] as number) / TET;
    return c;
  }

  /**
   * Corotational elasticity: the rotation of every tetrahedron (polar decomposition of its deformation gradient) and the
   * elastic force on every node, f = Σ V · R σ(Rᵀ F − I) ∇N. Returns the rotations for the tangent.
   */
  corotForce(x: Float64Array, f: Float64Array, rot: Float64Array): { minDet: number } {
    f.fill(0);
    const G = new Float64Array(TET * DIM);
    const T = this.tets;
    const F = new Float64Array(MAT);
    const R = new Float64Array(MAT);
    let minDet = Infinity;
    for (let t = 0; t < this.vol.length; t++) {
      this.gradients(t, G);
      F.fill(0);
      for (let a = 0; a < TET; a++) {
        const o = DIM * (T[TET * t + a] as number);
        for (let i = 0; i < DIM; i++) for (let c = 0; c < DIM; c++) F[DIM * i + c] = (F[DIM * i + c] as number) + (x[o + i] as number) * (G[DIM * a + c] as number);
      }
      const det = polar(F, R);
      if (det < minDet) minDet = det;
      rot.set(R, MAT * t);
      // S = Rᵀ F (symmetric part), strain e = sym(S) − I, stress s = 2μ e + λ tr(e) I, P = R s.
      const S = [0, 0, 0, 0, 0, 0, 0, 0, 0];
      for (let i = 0; i < DIM; i++) for (let c = 0; c < DIM; c++) { let s = 0; for (let k = 0; k < DIM; k++) s += (R[DIM * k + i] as number) * (F[DIM * k + c] as number); S[DIM * i + c] = s; }
      const mu = this.tetMu[t] as number;
      const la = this.tetLambda[t] as number;
      const e = [0, 0, 0, 0, 0, 0, 0, 0, 0];
      for (let i = 0; i < DIM; i++) for (let c = 0; c < DIM; c++) e[DIM * i + c] = ((S[DIM * i + c] as number) + (S[DIM * c + i] as number)) / 2 - (i === c ? 1 : 0);
      const tr = (e[0] as number) + (e[4] as number) + (e[8] as number);
      const P = [0, 0, 0, 0, 0, 0, 0, 0, 0];
      for (let i = 0; i < DIM; i++) for (let c = 0; c < DIM; c++) { let s = 0; for (let k = 0; k < DIM; k++) s += (R[DIM * i + k] as number) * (2 * mu * (e[DIM * k + c] as number) + (k === c ? la * tr : 0)); P[DIM * i + c] = s; }
      const V = this.vol[t] as number;
      for (let a = 0; a < TET; a++) {
        const o = DIM * (T[TET * t + a] as number);
        for (let i = 0; i < DIM; i++) f[o + i] = (f[o + i] as number) + V * ((P[DIM * i] as number) * (G[DIM * a] as number) + (P[DIM * i + 1] as number) * (G[DIM * a + 1] as number) + (P[DIM * i + 2] as number) * (G[DIM * a + 2] as number));
      }
    }
    return { minDet };
  }
}

/** d = R̃(w)·u, with R̃(w) = I + (1 − cos θ)/θ² [w]× + (θ − sin θ)/θ³ [w]×². */
export function warpVec(w: [number, number, number], u: [number, number, number], d: [number, number, number]) {
  const th2 = w[0] * w[0] + w[1] * w[1] + w[2] * w[2];
  const th = Math.sqrt(th2);
  const a = th < 1e-4 ? 1 / 2 - th2 / 24 : (1 - Math.cos(th)) / th2;
  const b = th < 1e-4 ? 1 / 6 - th2 / 120 : (th - Math.sin(th)) / (th2 * th);
  const c1x = w[1] * u[2] - w[2] * u[1]; const c1y = w[2] * u[0] - w[0] * u[2]; const c1z = w[0] * u[1] - w[1] * u[0];
  const c2x = w[1] * c1z - w[2] * c1y; const c2y = w[2] * c1x - w[0] * c1z; const c2z = w[0] * c1y - w[1] * c1x;
  d[0] = u[0] + a * c1x + b * c2x; d[1] = u[1] + a * c1y + b * c2y; d[2] = u[2] + a * c1z + b * c2z;
}

/** R̃(w) as a matrix (row-major). */
export function warpMat(w: [number, number, number]): number[] {
  const out: number[] = [];
  const d: [number, number, number] = [0, 0, 0];
  const cols: [number, number, number][] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const m = cols.map((e) => { warpVec(w, e, d); return [...d]; });
  for (let i = 0; i < DIM; i++) for (let c = 0; c < DIM; c++) out.push((m[c] as number[])[i] as number);
  return out;
}

/** exp([w]×) as a matrix (row-major). */
export function rotMat(w: [number, number, number]): number[] {
  const th = Math.hypot(w[0], w[1], w[2]);
  if (th < 1e-12) return [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const k = [w[0] / th, w[1] / th, w[2] / th] as const;
  const c = Math.cos(th); const s = Math.sin(th); const v = 1 - c;
  return [
    c + k[0] * k[0] * v, k[0] * k[1] * v - k[2] * s, k[0] * k[2] * v + k[1] * s,
    k[1] * k[0] * v + k[2] * s, c + k[1] * k[1] * v, k[1] * k[2] * v - k[0] * s,
    k[2] * k[0] * v - k[1] * s, k[2] * k[1] * v + k[0] * s, c + k[2] * k[2] * v,
  ];
}

export function inv3(m: number[]): number[] {
  const [a, b, c, d, e, f, g, h, i] = m as [number, number, number, number, number, number, number, number, number];
  const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  return [(e * i - f * h) / det, (c * h - b * i) / det, (b * f - c * e) / det, (f * g - d * i) / det, (a * i - c * g) / det, (c * d - a * f) / det, (d * h - e * g) / det, (b * g - a * h) / det, (a * e - b * d) / det];
}

export const mul3 = (m: number[], v: [number, number, number]): [number, number, number] => [
  (m[0] as number) * v[0] + (m[1] as number) * v[1] + (m[2] as number) * v[2],
  (m[3] as number) * v[0] + (m[4] as number) * v[1] + (m[5] as number) * v[2],
  (m[6] as number) * v[0] + (m[7] as number) * v[1] + (m[8] as number) * v[2],
];

/** Polar decomposition F = R S by the Newton iteration R ← ½(R + R⁻ᵀ); returns det F. */
export function polar(F: Float64Array, R: Float64Array): number {
  R.set(F);
  const det0 = det3(R);
  for (let it = 0; it < 30; it++) {
    const a = R[0] as number; const b = R[1] as number; const c = R[2] as number; const d = R[3] as number; const e = R[4] as number; const f = R[5] as number; const g = R[6] as number; const h = R[7] as number; const i = R[8] as number;
    const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
    if (Math.abs(det) < 1e-12) break;
    // inverse transpose = cofactor / det
    const it0 = (e * i - f * h) / det; const it1 = (f * g - d * i) / det; const it2 = (d * h - e * g) / det;
    const it3 = (c * h - b * i) / det; const it4 = (a * i - c * g) / det; const it5 = (b * g - a * h) / det;
    const it6 = (b * f - c * e) / det; const it7 = (c * d - a * f) / det; const it8 = (a * e - b * d) / det;
    const n = [(a + it0) / 2, (b + it1) / 2, (c + it2) / 2, (d + it3) / 2, (e + it4) / 2, (f + it5) / 2, (g + it6) / 2, (h + it7) / 2, (i + it8) / 2];
    let diff = 0;
    for (let q = 0; q < MAT; q++) { diff = Math.max(diff, Math.abs((n[q] as number) - (R[q] as number))); R[q] = n[q] as number; }
    if (diff < 1e-13) break;
  }
  return det0;
}

function det3(m: Float64Array): number {
  return (m[0] as number) * ((m[4] as number) * (m[8] as number) - (m[5] as number) * (m[7] as number)) - (m[1] as number) * ((m[3] as number) * (m[8] as number) - (m[5] as number) * (m[6] as number)) + (m[2] as number) * ((m[3] as number) * (m[7] as number) - (m[4] as number) * (m[6] as number));
}

export function dotFrom(a: Float64Array, b: Float64Array, from: number, to: number): number {
  let s = 0;
  for (let f = from; f < to; f++) s += (a[f] as number) * (b[f] as number);
  return s;
}

/** Solve a small dense system by Gaussian elimination with partial pivoting. */
export function solveDense(A0: number[][], b0: number[]): number[] {
  const m = b0.length;
  const A = A0.map((r) => [...r]);
  const b = [...b0];
  for (let i = 0; i < m; i++) {
    let p = i;
    for (let k = i + 1; k < m; k++) if (Math.abs((A[k] as number[])[i] as number) > Math.abs((A[p] as number[])[i] as number)) p = k;
    if (p !== i) { const t = A[i] as number[]; A[i] = A[p] as number[]; A[p] = t; const tb = b[i] as number; b[i] = b[p] as number; b[p] = tb; }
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
