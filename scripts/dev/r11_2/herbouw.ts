/**
 * Ronde 11.2, meting: de vorm herbouwen uit rotatie en rek ("rotatie-rek"). Uit de lineaire oplossing u volgt per
 * tetraëder de gradiënt ∇u = ε + ω (symmetrisch + scheef). De getekende vorm krijgt per tetraëder de gradiënt
 * F = exp(ω)·(I + ε): de echte rotatie in plaats van de gelineariseerde, met dezelfde rek. De knoopposities zijn de
 * kleinste-kwadratenoplossing van ∇x = F over de maas (een Poisson-probleem per coördinaat, met één vaste ontbinding).
 * Optioneel volgt het gewogen midden van een vlekje een opgelegde plek (de greep). Eigen modelkeuze, geen bron
 * gecontroleerd.
 */
import { WondMaas, backwardBand, factorBand, forwardBand } from './maas';

const DIM = 3;
const TET = 4;

export class Herbouw {
  readonly ns: number;
  readonly bw: number;
  private readonly L: Float64Array;
  private readonly invD: Float64Array;
  /** Scalar index of a node (−1: its position is known). */
  readonly idx: Int32Array;
  private readonly only: Uint8Array | null;
  readonly tetCount: number;

  /** `region`: only the tetrahedra for which it is true are rebuilt; nodes outside keep X + u. */
  constructor(readonly mesh: WondMaas, region?: (centre: [number, number, number]) => boolean) {
    const m = mesh;
    const nt = m.vol.length;
    this.only = region ? new Uint8Array(nt) : null;
    let count = 0;
    const inside = new Uint8Array(m.n);
    const outside = new Uint8Array(m.n);
    for (let t = 0; t < nt; t++) {
      const on = region ? region(m.centre(t)) : true;
      if (this.only) this.only[t] = on ? 1 : 0;
      if (on) count++;
      for (let a = 0; a < TET; a++) (on ? inside : outside)[m.tets[TET * t + a] as number] = 1;
    }
    this.tetCount = count;
    this.idx = new Int32Array(m.n).fill(-1);
    let ns = 0;
    // The order of the mesh's own dofs keeps the band narrow.
    for (let q = 0; q < m.nodeOf.length; q++) {
      const a = m.nodeOf[q] as number;
      if (inside[a] && !outside[a]) this.idx[a] = ns++;
    }
    this.ns = ns;
    let bw = 0;
    for (let t = 0; t < nt; t++) {
      if (this.only && !this.only[t]) continue;
      for (let a = 0; a < TET; a++) for (let b = 0; b < TET; b++) {
        const p = this.idx[m.tets[TET * t + a] as number] as number;
        const q = this.idx[m.tets[TET * t + b] as number] as number;
        if (p >= 0 && q >= 0 && p - q > bw) bw = p - q;
      }
    }
    this.bw = bw;
    const w = bw + 1;
    const L = (this.L = new Float64Array(ns * w));
    const G = new Float64Array(TET * DIM);
    for (let t = 0; t < nt; t++) {
      if (this.only && !this.only[t]) continue;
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
  }

  /** L⁻¹ c for a scalar constraint (node weights), for the grasp: its kernel and cᵀ L⁻¹ c. */
  kern(nodes: number[], wt: number[]): { k: Float64Array; ckc: number; nodes: number[]; wt: number[] } {
    const rhs = new Float64Array(this.ns);
    nodes.forEach((a, q) => { const p = this.idx[a] as number; if (p >= 0) rhs[p] = (rhs[p] as number) + (wt[q] as number); });
    const c = Float64Array.from(rhs);
    forwardBand(this.L, this.invD, this.ns, this.bw, rhs, rhs, 0);
    backwardBand(this.L, this.invD, this.ns, this.bw, rhs);
    let ckc = 0;
    for (let p = 0; p < this.ns; p++) ckc += (c[p] as number) * (rhs[p] as number);
    return { k: rhs, ckc, nodes, wt };
  }

  /**
   * Node positions from the linear displacement of every node. Nodes that are not rebuilt (glued, prescribed, outside
   * the region) keep X + u, or the given position. `hold`: the weighted mean position of a patch.
   */
  vorm(uAll: Float64Array, known?: Map<number, [number, number, number]>, hold?: { kern: ReturnType<Herbouw['kern']>; at: [number, number, number] }): Float64Array {
    const m = this.mesh;
    const x = m.positions(uAll);
    if (known) for (const [a, p] of known) { x[DIM * a] = p[0]; x[DIM * a + 1] = p[1]; x[DIM * a + 2] = p[2]; }
    const ns = this.ns;
    const b = [new Float64Array(ns), new Float64Array(ns), new Float64Array(ns)] as const;
    const G = new Float64Array(TET * DIM);
    const T = m.tets;
    const nt = m.vol.length;
    for (let t = 0; t < nt; t++) {
      if (this.only && !this.only[t]) continue;
      m.gradients(t, G);
      // H = ∇u
      let h00 = 0; let h01 = 0; let h02 = 0; let h10 = 0; let h11 = 0; let h12 = 0; let h20 = 0; let h21 = 0; let h22 = 0;
      for (let a = 0; a < TET; a++) {
        const o = DIM * (T[TET * t + a] as number);
        const ux = uAll[o] as number; const uy = uAll[o + 1] as number; const uz = uAll[o + 2] as number;
        const gx = G[DIM * a] as number; const gy = G[DIM * a + 1] as number; const gz = G[DIM * a + 2] as number;
        h00 += ux * gx; h01 += ux * gy; h02 += ux * gz; h10 += uy * gx; h11 += uy * gy; h12 += uy * gz; h20 += uz * gx; h21 += uz * gy; h22 += uz * gz;
      }
      // Rotation vector and the rotation matrix exp([w]×).
      const wx = (h21 - h12) / 2; const wy = (h02 - h20) / 2; const wz = (h10 - h01) / 2;
      const th2 = wx * wx + wy * wy + wz * wz;
      const th = Math.sqrt(th2);
      const s = th < 1e-6 ? 1 - th2 / 6 : Math.sin(th) / th;
      const c2 = th < 1e-6 ? 1 / 2 - th2 / 24 : (1 - Math.cos(th)) / th2;
      const r00 = 1 - c2 * (wy * wy + wz * wz); const r01 = -s * wz + c2 * wx * wy; const r02 = s * wy + c2 * wx * wz;
      const r10 = s * wz + c2 * wx * wy; const r11 = 1 - c2 * (wx * wx + wz * wz); const r12 = -s * wx + c2 * wy * wz;
      const r20 = -s * wy + c2 * wx * wz; const r21 = s * wx + c2 * wy * wz; const r22 = 1 - c2 * (wx * wx + wy * wy);
      // I + ε
      const e00 = 1 + h00; const e11 = 1 + h11; const e22 = 1 + h22; const e01 = (h01 + h10) / 2; const e02 = (h02 + h20) / 2; const e12 = (h12 + h21) / 2;
      let f00 = r00 * e00 + r01 * e01 + r02 * e02; let f01 = r00 * e01 + r01 * e11 + r02 * e12; let f02 = r00 * e02 + r01 * e12 + r02 * e22;
      let f10 = r10 * e00 + r11 * e01 + r12 * e02; let f11 = r10 * e01 + r11 * e11 + r12 * e12; let f12 = r10 * e02 + r11 * e12 + r12 * e22;
      let f20 = r20 * e00 + r21 * e01 + r22 * e02; let f21 = r20 * e01 + r21 * e11 + r22 * e12; let f22 = r20 * e02 + r21 * e12 + r22 * e22;
      // Known nodes go to the right-hand side.
      for (let a = 0; a < TET; a++) {
        const nodeIdx = T[TET * t + a] as number;
        if ((this.idx[nodeIdx] as number) >= 0) continue;
        const o = DIM * nodeIdx;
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
      forwardBand(this.L, this.invD, ns, this.bw, r, r, 0);
      backwardBand(this.L, this.invD, ns, this.bw, r);
      let mu = 0;
      if (hold) {
        let now = 0;
        hold.kern.nodes.forEach((a, q) => { const p = this.idx[a] as number; now += (hold.kern.wt[q] as number) * (p >= 0 ? (r[p] as number) : (x[DIM * a + c] as number)); });
        mu = ((hold.at[c] as number) - now) / hold.kern.ckc;
      }
      for (let a = 0; a < m.n; a++) {
        const p = this.idx[a] as number;
        if (p >= 0) x[DIM * a + c] = (r[p] as number) + mu * (hold ? (hold.kern.k[p] as number) : 0);
      }
    }
    return x;
  }
}
