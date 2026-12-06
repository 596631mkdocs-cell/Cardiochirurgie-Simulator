/**
 * Ronde 11.2, meting: the pad of task T1 exactly as the product makes it (register values through the product's own
 * `meshSpec`), with the options of the measurement on top. Nothing here is product code.
 */
import { meshSpec } from '../../../apps/web/src/ok/kussen';
import { KUSSEN_IDS, kussenParams, orParams } from '../../../apps/web/src/ok/params';
import { WondMaas, dotFrom, solveDense, type Row, type WondSpec } from './maas';

export const OR = orParams();
export const KP = kussenParams();

/** The grid of T1 from the register (fine zone = work area plus the margin). */
export function specT1(extra: Partial<WondSpec> = {}, ys?: number[]): WondSpec {
  const work = { x0: -KP.workT1X / 2, x1: KP.workT1X / 2, z0: -KP.workT1Z / 2, z1: KP.workT1Z / 2 };
  const s = meshSpec(KP, 'T1', work, OR.tentSigma, OR.thickness, KUSSEN_IDS);
  return { xs: s.xs, ys: ys ?? s.ys, zs: s.zs, young: s.young, poisson: s.poisson, ...extra };
}

/** Options of the measurement (placeholders, own model choices). */
export const WOND = { x0: -21, x1: 21 };

export interface Koppeling { row: Row; target: number; oneSided?: boolean; lam?: number; active?: boolean }

/** S λ = target for a set of couplings (pressing ones that would pull let go); returns λ. */
export function losOp(mesh: WondMaas, list: Koppeling[], S?: number[][]): number[] {
  for (const c of list) { c.active = true; c.lam = 0; }
  const full = S ?? list.map((a) => list.map((b) => dotFrom(a.row.w, b.row.w, Math.max(a.row.first, b.row.first), mesh.nd)));
  for (let round = 0; round < 40; round++) {
    const idx = list.map((c, i) => (c.active ? i : -1)).filter((i) => i >= 0);
    if (!idx.length) break;
    const lam = solveDense(idx.map((i) => idx.map((j) => (full[i] as number[])[j] as number)), idx.map((i) => (list[i] as Koppeling).target));
    idx.forEach((i, m) => { (list[i] as Koppeling).lam = lam[m] as number; });
    const pulling = idx.filter((i) => { const c = list[i] as Koppeling; return c.oneSided && Math.sign(c.lam as number) === Math.sign(-c.target) && c.lam !== 0; });
    // A one-sided coupling with target 0 (contact): λ must be ≥ 0 by convention of the row.
    const pulling0 = idx.filter((i) => { const c = list[i] as Koppeling; return c.oneSided && c.target === 0 && (c.lam as number) < 0; });
    const out = [...new Set([...pulling, ...pulling0])];
    if (!out.length) break;
    for (const i of out) { (list[i] as Koppeling).active = false; (list[i] as Koppeling).lam = 0; }
  }
  return list.map((c) => c.lam as number);
}

/** u = L⁻ᵀ Σ λ w on the free dofs. */
export function verplaatsing(mesh: WondMaas, list: Koppeling[]): Float64Array {
  const y = new Float64Array(mesh.nd);
  for (const c of list) {
    const lam = c.lam ?? 0;
    if (lam === 0) continue;
    for (let f = c.row.first; f < mesh.nd; f++) y[f] = (y[f] as number) + (c.row.w[f] as number) * lam;
  }
  mesh.backward(y);
  return y;
}

/** Bilinear value of a nodal field (3 per node) on the surface at (x, z), on one side of the wound. */
export function opOppervlak(mesh: WondMaas, field: Float64Array, x: number, z: number, side: 'A' | 'B' = z < 0 ? 'A' : 'B'): [number, number, number] {
  const { xs, zs } = mesh.spec;
  const find = (a: number[], v: number) => { let lo = 0; let hi = a.length - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if ((a[mid] as number) <= v) lo = mid; else hi = mid; } return lo; };
  const i = find(xs, x);
  let k = find(zs, z);
  // Exactly on the wound: take the cell on the asked side.
  if (side === 'A' && (zs[k] as number) >= 0) k--;
  const fx = Math.max(0, Math.min(1, (x - (xs[i] as number)) / ((xs[i + 1] as number) - (xs[i] as number))));
  const fz = Math.max(0, Math.min(1, (z - (zs[k] as number)) / ((zs[k + 1] as number) - (zs[k] as number))));
  const at = (a: number, b: number) => { const nIdx = mesh.nodeOn(a, mesh.ny, b, side); return [field[3 * nIdx] as number, field[3 * nIdx + 1] as number, field[3 * nIdx + 2] as number]; };
  const p = at(i, k); const q = at(i + 1, k); const r = at(i, k + 1); const s = at(i + 1, k + 1);
  const mix = (c: number) => (1 - fx) * (1 - fz) * (p[c] as number) + fx * (1 - fz) * (q[c] as number) + (1 - fx) * fz * (r[c] as number) + fx * fz * (s[c] as number);
  return [mix(0), mix(1), mix(2)];
}

export const f3 = (v: number, d = 3) => v.toFixed(d).replace('.', ',');
