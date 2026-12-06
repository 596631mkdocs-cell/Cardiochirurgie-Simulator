/**
 * Ronde 11.2, meting: de greep van het pincet als zes koppelingen op een vlekje knopen van één wondrand: de gewogen
 * gemiddelde verplaatsing (3) en de kleinste-kwadratenrotatie (3). Model choice of the measurement, no source checked.
 */
import { WondMaas, dotFrom, inv3, mul3, solveDense, warpMat, type Row } from './maas';

export type V3 = [number, number, number];
const DIM = 3;

export interface Greep {
  nodes: number[];
  wt: number[];
  /** Weighted centre of the patch at rest. */
  c: V3;
  /** Rows: translation x, y, z and rotation about x, y, z. */
  rows: Row[];
  /** S = Cᵀ K⁻¹ C of the six rows and its use: λ = S⁻¹ target. */
  S: number[][];
}

export interface GreepVorm { x: number; side: 'A' | 'B'; sigmaX: number; bite: number; depth: number }

/** The patch under the forceps: Gaussian along the wound, from the edge `bite` mm in, from the surface `depth` mm down. */
export function maakGreep(m: WondMaas, v: GreepVorm, full = true): Greep {
  const { xs, ys, zs } = m.spec;
  const trib = (a: number[], i: number) => ((i < a.length - 1 ? (a[i + 1] as number) - (a[i] as number) : 0) + (i > 0 ? (a[i] as number) - (a[i - 1] as number) : 0)) / 2;
  const nodes: number[] = [];
  const wt: number[] = [];
  let sum = 0;
  const sgn = v.side === 'A' ? -1 : 1;
  for (let i = 0; i <= m.nx; i++) {
    const dx = (xs[i] as number) - v.x;
    if (Math.abs(dx) > 2 * v.sigmaX) continue;
    for (let k = 0; k <= m.nz; k++) {
      const zz = sgn * (zs[k] as number);
      if (zz < -1e-9 || zz > v.bite + 1e-9) continue;
      for (let j = 1; j <= m.ny; j++) {
        if ((ys[j] as number) < -v.depth - 1e-9) continue;
        const g = Math.exp(-(dx * dx) / (2 * v.sigmaX * v.sigmaX)) * trib(xs, i) * (k === m.kc ? trib(zs, k) / 2 : trib(zs, k)) * trib(ys, j);
        nodes.push(m.nodeOn(i, j, k, v.side));
        wt.push(g);
        sum += g;
      }
    }
  }
  for (let q = 0; q < wt.length; q++) wt[q] = (wt[q] as number) / sum;
  const c: V3 = [0, 0, 0];
  nodes.forEach((a, q) => { for (let i = 0; i < DIM; i++) c[i] = (c[i] as number) + (wt[q] as number) * (m.X[DIM * a + i] as number); });
  // J = Σ w (|r|² I − r rᵀ); rotation = J⁻¹ Σ w r × u.
  const J = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  const rs: V3[] = nodes.map((a) => [(m.X[DIM * a] as number) - c[0], (m.X[DIM * a + 1] as number) - c[1], (m.X[DIM * a + 2] as number) - c[2]]);
  rs.forEach((r, q) => {
    const w = wt[q] as number;
    const r2 = r[0] * r[0] + r[1] * r[1] + r[2] * r[2];
    for (let i = 0; i < DIM; i++) for (let k = 0; k < DIM; k++) J[DIM * i + k] = (J[DIM * i + k] as number) + w * ((i === k ? r2 : 0) - (r[i] as number) * (r[k] as number));
  });
  const Ji = inv3(J);
  const rows: Row[] = [0, 1, 2].map((comp) => m.row(nodes, wt, comp, full));
  for (let a = 0; a < DIM; a++) {
    // (r × u)_p = ε_pqs r_q u_s: the weight of u_s of node i in rotation component a is w Σ_p Ji[a][p] ε_pqs r_q.
    const entries: [number, number, number][] = [];
    rs.forEach((r, q) => {
      const w = wt[q] as number;
      const cx: V3 = [0, -r[2], r[1]]; // coefficients of u for (r × u)_x = r_y u_z − r_z u_y
      const cy: V3 = [r[2], 0, -r[0]];
      const cz: V3 = [-r[1], r[0], 0];
      for (let s = 0; s < DIM; s++) entries.push([nodes[q] as number, s, w * ((Ji[DIM * a] as number) * (cx[s] as number) + (Ji[DIM * a + 1] as number) * (cy[s] as number) + (Ji[DIM * a + 2] as number) * (cz[s] as number))]);
    });
    rows.push(m.rowOf(entries, full));
  }
  const S = rows.map((p) => rows.map((q) => dotFrom(p.w, q.w, Math.max(p.first, q.first), m.nd)));
  return { nodes, wt, c, rows, S };
}

/** Targets of the six rows for a forceps that moved the grasp by t and turned it by the rotation vector w (world). */
export function greepDoel(t: V3, w: V3): number[] {
  const ul = mul3(inv3(warpMat(w)), t);
  return [ul[0], ul[1], ul[2], w[0], w[1], w[2]];
}

/** λ of the grasp alone. */
export function greepLambda(g: Greep, target: number[]): number[] {
  return solveDense(g.S, target);
}

/** Mean displacement and least-squares rotation of the patch in a nodal field of displacements (linear measure). */
export function greepMeting(m: WondMaas, g: Greep, uAll: Float64Array): { u: V3; w: V3 } {
  const u: V3 = [0, 0, 0];
  const w: V3 = [0, 0, 0];
  g.rows.forEach((row, q) => {
    let s = 0;
    row.dofs.forEach((d, k) => { s += (row.wt[k] as number) * (uAll[DIM * (m.nodeOf[Math.floor(d / DIM)] as number) + (d % DIM)] as number); });
    if (q < DIM) u[q] = s; else w[q - DIM] = s;
  });
  return { u, w };
}
