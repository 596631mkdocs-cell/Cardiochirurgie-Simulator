/**
 * Ronde 12, meting (geen productcode): het weefsel zoals de draad het ziet.
 *
 * The pad of T1 with the cut of the 11.2 measurement (scripts/dev/r11_2/maas.ts, unchanged), and on it:
 *  - thread nodes: the points where a thread touches tissue (the two holes of a stitch and points along the track).
 *    A thread is thinner than any cell, so a node is coupled to a Gaussian patch of mesh nodes on its own side of the
 *    wound, like the needle in 11.1;
 *  - the compliance between all thread nodes, S = cᵀ K⁻¹ c: with it every way of computing the thread sees the same
 *    quasi-static tissue (displacement of the nodes = S · forces on the nodes), without a solve per step;
 *  - one-sided contact between the two wound walls, with a gape: the two halves of the pad are taken to lie `gaping`
 *    apart (a rigid shift of each half in the bookkeeping), and the walls can approach by that much before they touch.
 * Every number here is a model choice for the measurement (placeholder, no source checked). Units: mm, N.
 */
import { WondMaas, dotFrom, solveDense, type Row } from '../r11_2/maas';
import { OR, WOND, specT1 } from '../r11_2/opzet';

export type V3 = [number, number, number];
export type Zijde = 'A' | 'B';
const DIM = 3;
const EPS = 1e-9;
/** Reach of a patch in units of its width, as in 11.1 (KERNEL_REACH). */
const BEREIK = 3;

export interface DraadKnoop {
  naam: string;
  /** Place at rest in the mesh (material coordinates). */
  P: V3;
  zijde: Zijde;
  /** Index of the stitch this node belongs to. */
  steek: number;
}

export interface WeefselOpties {
  /** 'vast': the pad of 11.1 with a cut, bottom glued. 'los': bottom free over 6 mm on each side (proposal of 11.2). */
  variant: 'vast' | 'los';
  /** Gape of the wound at rest (mm): the walls touch after closing this much. */
  gaping: number;
  /** Width of the patch of a thread node (mm); default the patch of the needle (or.tent_sigma_mm). */
  sigma?: number;
  /** Wall pairs within this distance (along the wound) of a stitch can make contact (mm). */
  contactBereik?: number;
  /** Stitches: place along the wound (mm), bite (mm from the wound), radius of the track (mm). */
  steken: { x: number; hap: number; straal: number }[];
  /** Points per side along the track, the hole included (≥ 2). */
  puntenPerKant?: number;
}

export interface Antwoord {
  /** Displacement of every thread node (3 per node). */
  U: Float64Array;
  /** Contact force per wall pair (N, ≥ 0), 0 where the walls are apart. */
  lamC: Float64Array;
  actief: number[];
  rondes: number;
}

/** The nodes of one stitch on a circular track under the wound: from the entry hole (side A) to the exit hole (side B). */
export function steekKnopen(index: number, x: number, hap: number, straal: number, perKant: number): DraadKnoop[] {
  if (!(straal > hap)) throw new Error(`de straal van het kanaal (${straal}) moet groter zijn dan de hap (${hap})`);
  const yc = Math.sqrt(straal * straal - hap * hap);
  const out: DraadKnoop[] = [];
  for (const zijde of ['A', 'B'] as Zijde[]) {
    const rij: DraadKnoop[] = [];
    for (let q = 0; q < perKant; q++) {
      // From the hole inward in equal steps of the arc, never on the wound plane itself.
      const phi = Math.asin(hap / straal) * (1 - q / perKant);
      const z = straal * Math.sin(phi);
      const y = q === 0 ? 0 : yc - straal * Math.cos(phi);
      rij.push({ naam: `${q === 0 ? (zijde === 'A' ? 'insteek' : 'uitsteek') : `kanaal${zijde}${q}`}#${index}`, P: [x, y, zijde === 'A' ? -z : z], zijde, steek: index });
    }
    out.push(...(zijde === 'A' ? rij : rij.reverse()));
  }
  return out;
}

export class Weefsel {
  readonly mesh: WondMaas;
  readonly knopen: DraadKnoop[];
  /** Number of thread dofs (3 per node). */
  readonly n: number;
  readonly gaping: number;
  readonly sigma: number;
  /** Rows of the thread nodes (3 per node) and of the wall pairs, each with its full solution K⁻¹c. */
  readonly rijen: Row[] = [];
  readonly paren: { a: number; b: number; row: Row }[] = [];
  /** Compliance: thread–thread (n × n), thread–contact (n × nc), contact–contact (nc × nc), row-major. */
  readonly S: Float64Array;
  readonly STc: Float64Array;
  readonly Scc: Float64Array;
  readonly nc: number;
  readonly startMs: number;
  /** Top-surface nodes near the stitches, for the height of the surface (index into the mesh, per side). */
  private readonly cache = { key: null as Float64Array | null, uAll: null as Float64Array | null };

  constructor(readonly opties: WeefselOpties) {
    const t0 = performance.now();
    const cut = { ...WOND, depth: OR.thickness };
    this.mesh = new WondMaas(specT1(opties.variant === 'los' ? { cut, freeWidth: 6 } : { cut }));
    this.gaping = opties.gaping;
    this.sigma = opties.sigma ?? OR.tentSigma;
    const perKant = opties.puntenPerKant ?? 3;
    this.knopen = opties.steken.flatMap((s, i) => steekKnopen(i, s.x, s.hap, s.straal, perKant));
    this.n = DIM * this.knopen.length;
    const m = this.mesh;
    for (const k of this.knopen) {
      const p = this.vlek(k.P, k.zijde);
      for (let c = 0; c < DIM; c++) this.rijen.push(m.rowOf(p.map(([a, w]) => [a, c, w] as [number, number, number]), true));
    }
    const bereik = opties.contactBereik ?? 6;
    for (let g = 0; g < m.n0; g++) {
      const a = m.copyA[g]!;
      if (a < 0) continue;
      const x = m.X[DIM * g]!;
      if (!opties.steken.some((s) => Math.abs(x - s.x) <= bereik)) continue;
      if (m.dof[a]! < 0 && m.dof[g]! < 0) continue;
      this.paren.push({ a, b: g, row: m.rowOf([[g, 2, 1], [a, 2, -1]], true) });
    }
    const nc = (this.nc = this.paren.length);
    const n = this.n;
    const gram = (r: Row, s: Row) => dotFrom(r.w, s.w, Math.max(r.first, s.first), m.nd);
    this.S = new Float64Array(n * n);
    for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { const v = gram(this.rijen[i]!, this.rijen[j]!); this.S[i * n + j] = v; this.S[j * n + i] = v; }
    this.STc = new Float64Array(n * nc);
    for (let i = 0; i < n; i++) for (let c = 0; c < nc; c++) this.STc[i * nc + c] = gram(this.rijen[i]!, this.paren[c]!.row);
    this.Scc = new Float64Array(nc * nc);
    for (let c = 0; c < nc; c++) for (let d = 0; d <= c; d++) { const v = gram(this.paren[c]!.row, this.paren[d]!.row); this.Scc[c * nc + d] = v; this.Scc[d * nc + c] = v; }
    this.startMs = performance.now() - t0;
  }

  /** The Gaussian patch of a thread node: mesh nodes on its own side of the wound, weighted by distance and by volume. */
  vlek(P: V3, zijde: Zijde): [number, number][] {
    const m = this.mesh;
    const { xs, ys, zs } = m.spec;
    const cut = m.spec.cut;
    const sigma = this.sigma;
    const reach = BEREIK * sigma;
    const floor = Math.exp(-(BEREIK * BEREIK) / 2);
    const trib = (a: number[], i: number) => ((i < a.length - 1 ? a[i + 1]! - a[i]! : 0) + (i > 0 ? a[i]! - a[i - 1]! : 0)) / 2;
    const out: [number, number][] = [];
    let sum = 0;
    for (let i = 0; i <= m.nx; i++) {
      const dx = xs[i]! - P[0];
      if (Math.abs(dx) >= reach) continue;
      const inCut = !!cut && xs[i]! > cut.x0 + EPS && xs[i]! < cut.x1 - EPS;
      for (let k = 0; k <= m.nz; k++) {
        const zk = zs[k]!;
        const dz = zk - P[2];
        if (Math.abs(dz) >= reach) continue;
        if (inCut && ((zijde === 'A' && zk > EPS) || (zijde === 'B' && zk < -EPS))) continue;
        for (let j = 0; j <= m.ny; j++) {
          const dy = ys[j]! - P[1];
          const r2 = dx * dx + dy * dy + dz * dz;
          if (r2 >= reach * reach) continue;
          let g = (Math.exp(-r2 / (2 * sigma * sigma)) - floor) * trib(xs, i) * trib(ys, j) * trib(zs, k);
          if (inCut && k === m.kc) g /= 2;
          if (!(g > 0)) continue;
          sum += g;
          out.push([m.nodeOn(i, j, k, zijde), g]);
        }
      }
    }
    if (!(sum > 0)) throw new Error(`geen maasknopen bij draadknoop (${P.join('; ')})`);
    return out.map(([a, g]) => [a, g / sum]);
  }

  /** Rigid shift of a half of the pad in the bookkeeping of the gape. */
  schuif(zijde: Zijde): number {
    return zijde === 'A' ? -this.gaping / 2 : this.gaping / 2;
  }

  /** Place in the room of thread node k at rest (with the gape). */
  rust(k: number): V3 {
    const q = this.knopen[k]!;
    return [q.P[0], q.P[1], q.P[2] + this.schuif(q.zijde)];
  }

  /**
   * The quasi-static answer of the tissue to forces on the thread nodes: U = S·F plus what the wall contact adds. The
   * walls are apart by gaping + u_B,z − u_A,z per pair; pairs that would overlap carry a contact force (active set).
   */
  antwoord(F: ArrayLike<number>, zonderContact = false): Antwoord {
    const { n, nc, S, STc, Scc } = this;
    const U = new Float64Array(n);
    for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < n; j++) s += S[i * n + j]! * F[j]!; U[i] = s; }
    const lamC = new Float64Array(nc);
    const base = new Float64Array(nc);
    for (let c = 0; c < nc; c++) { let s = this.gaping; for (let j = 0; j < n; j++) s += STc[j * nc + c]! * F[j]!; base[c] = s; }
    let actief: number[] = [];
    let rondes = 0;
    if (!zonderContact) {
      for (rondes = 0; rondes < 60; rondes++) {
        const add: number[] = [];
        for (let c = 0; c < nc; c++) {
          if (actief.includes(c)) continue;
          let g = base[c]!;
          for (const a of actief) g += Scc[c * nc + a]! * lamC[a]!;
          if (g < -1e-12) add.push(c);
        }
        const drop = actief.filter((a) => lamC[a]! < 0);
        if (!add.length && !drop.length) break;
        actief = drop.length ? actief.filter((a) => !drop.includes(a)) : actief.concat(add);
        lamC.fill(0);
        if (actief.length) {
          const sol = solveDense(actief.map((a) => actief.map((b) => Scc[a * nc + b]!)), actief.map((a) => -base[a]!));
          actief.forEach((a, q) => { lamC[a] = sol[q]!; });
        }
      }
      for (let i = 0; i < n; i++) { let s = 0; for (const a of actief) s += STc[i * nc + a]! * lamC[a]!; U[i] = U[i]! + s; }
    }
    return { U, lamC, actief, rondes };
  }

  /** dU/dF with the active wall pairs held: S − STc_a (Scc_aa)⁻¹ STc_aᵀ (dense n × n, row-major). */
  tangent(actief: number[]): Float64Array {
    const { n, nc, S, STc, Scc } = this;
    const out = Float64Array.from(S);
    if (!actief.length) return out;
    const A = actief.map((a) => actief.map((b) => Scc[a * nc + b]!));
    for (let j = 0; j < n; j++) {
      const col = solveDense(A, actief.map((a) => STc[j * nc + a]!));
      for (let i = 0; i < n; i++) { let s = 0; actief.forEach((a, q) => { s += STc[i * nc + a]! * col[q]!; }); out[i * n + j] = out[i * n + j]! - s; }
    }
    return out;
  }

  /** Displacement of every mesh node for forces on the thread nodes and the contact forces of `antwoord`. */
  veld(F: ArrayLike<number>, lamC: ArrayLike<number>): Float64Array {
    const m = this.mesh;
    const y = new Float64Array(m.nd);
    const add = (v: Float64Array, l: number) => { if (l !== 0) for (let d = 0; d < m.nd; d++) y[d] = y[d]! + l * v[d]!; };
    this.rijen.forEach((r, i) => add(r.v!, F[i]!));
    this.paren.forEach((p, c) => add(p.row.v!, lamC[c]!));
    return m.full(y);
  }

  /**
   * N4 of 11.1 for the thread: the elastic force of the mesh minus the forces of the thread and of the wall contact, on
   * the free dofs, as a fraction of the largest nodal force. Also the smallest gap between the walls.
   */
  evenwicht(F: ArrayLike<number>, lamC: ArrayLike<number>): { rest: number; kleinsteSpleet: number } {
    const m = this.mesh;
    const uAll = this.veld(F, lamC);
    const fel = m.linearForce(uAll);
    const ext = new Float64Array(m.nd);
    const add = (r: Row, l: number) => { r.dofs.forEach((d, q) => { ext[d] = ext[d]! + l * r.wt[q]!; }); };
    this.rijen.forEach((r, i) => add(r, F[i]!));
    this.paren.forEach((p, c) => add(p.row, lamC[c]!));
    let worst = 0; let big = 0;
    for (let d = 0; d < m.nd; d++) {
      const a = m.nodeOf[(d / DIM) | 0]!;
      const f = fel[DIM * a + (d % DIM)]!;
      worst = Math.max(worst, Math.abs(f - ext[d]!));
      big = Math.max(big, Math.abs(f), Math.abs(ext[d]!));
    }
    let spleet = Infinity;
    for (const p of this.paren) spleet = Math.min(spleet, this.gaping + uAll[DIM * p.b + 2]! - uAll[DIM * p.a + 2]!);
    return { rest: big > 0 ? worst / big : 0, kleinsteSpleet: spleet };
  }

  /** Displacement of the top surface at a material place (x, z) on one side (bilinear over the cell). */
  opTop(uAll: Float64Array, x: number, z: number, zijde: Zijde): V3 {
    const m = this.mesh;
    const { xs, zs } = m.spec;
    const find = (a: number[], v: number) => { let lo = 0; let hi = a.length - 1; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (a[mid]! <= v) lo = mid; else hi = mid; } return lo; };
    const i = find(xs, x);
    let k = find(zs, z);
    if (zijde === 'A' && zs[k]! >= 0) k = m.kc - 1;
    if (zijde === 'B' && zs[k]! < 0) k = m.kc;
    const fx = Math.max(0, Math.min(1, (x - xs[i]!) / (xs[i + 1]! - xs[i]!)));
    const fz = Math.max(0, Math.min(1, (z - zs[k]!) / (zs[k + 1]! - zs[k]!)));
    const at = (a: number, b: number): V3 => { const q = m.nodeOn(a, m.ny, b, zijde); return [uAll[DIM * q]!, uAll[DIM * q + 1]!, uAll[DIM * q + 2]!]; };
    const p = at(i, k); const q = at(i + 1, k); const r = at(i, k + 1); const s = at(i + 1, k + 1);
    const mix = (c: number) => (1 - fx) * (1 - fz) * p[c]! + fx * (1 - fz) * q[c]! + (1 - fx) * fz * r[c]! + fx * fz * s[c]!;
    return [mix(0), mix(1), mix(2)];
  }

  /**
   * Height of the tissue surface under a point of the room (x, z), with the gape and the horizontal displacement of
   * the surface taken along (the way back to the material place in a fixed number of rounds). −Infinity in the open
   * wound and beside the pad.
   */
  hoogte(uAll: Float64Array, x: number, z: number): number {
    const { xs, zs } = this.mesh.spec;
    let best = -Infinity;
    for (const zijde of ['A', 'B'] as Zijde[]) {
      const shift = this.schuif(zijde);
      let X = x; let Z = z - shift;
      let u: V3 = [0, 0, 0];
      for (let it = 0; it < 6; it++) {
        const Zc = zijde === 'A' ? Math.min(Z, 0) : Math.max(Z, 0);
        u = this.opTop(uAll, X, Zc, zijde);
        X = x - u[0]; Z = z - shift - u[2];
      }
      const inWond = X > WOND.x0 && X < WOND.x1;
      if (inWond && ((zijde === 'A' && Z > 1e-9) || (zijde === 'B' && Z < -1e-9))) continue;
      if (!inWond && ((zijde === 'A' && Z > 0) || (zijde === 'B' && Z <= 0))) continue;
      if (X < xs[0]! || X > xs[xs.length - 1]! || Z < zs[0]! || Z > zs[zs.length - 1]!) continue;
      best = Math.max(best, u[1]);
    }
    return best;
  }

  /** Deepest point of a polyline under the tissue surface (mm, positive = inside the tissue), sampled every `stap` mm. */
  diepsteOnder(uAll: Float64Array, lijn: V3[], stap = 0.1): { diepte: number; bij: V3 | null } {
    let diepte = -Infinity; let bij: V3 | null = null;
    for (let s = 0; s + 1 < lijn.length; s++) {
      const a = lijn[s]!; const b = lijn[s + 1]!;
      const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const nn = Math.max(1, Math.ceil(len / stap));
      for (let q = 0; q <= nn; q++) {
        const f = q / nn;
        const p: V3 = [a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1]), a[2] + f * (b[2] - a[2])];
        const h = this.hoogte(uAll, p[0], p[2]);
        if (h === -Infinity) continue;
        if (h - p[1] > diepte) { diepte = h - p[1]; bij = p; }
      }
    }
    return { diepte, bij };
  }
}

export const f3 = (v: number, d = 3) => (Number.isFinite(v) ? v.toFixed(d).replace('.', ',') : String(v));
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const norm = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const lerp = (a: V3, b: V3, f: number): V3 => [a[0] + f * (b[0] - a[0]), a[1] + f * (b[1] - a[1]), a[2] + f * (b[2] - a[2])];
