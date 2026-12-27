/**
 * Round 10.3a: the forceps pressing on the cut pad (docs/rondes/ronde-10.md, L18, L22, L25). One equilibrium on the wound
 * mesh of round 11.2 (wond.ts): under each point of the forceps the surface lies as deep as the point, the loose bottom
 * rests on a table (it cannot go below it, it may lift off), and the walls of the wound cannot pass through each other.
 * Own model choice, no source checked.
 *
 * - The tissue is linear, so everything follows from the response to a unit force at single nodes (columns of K⁻¹), made
 *   once per mesh and shared: the vertical force at a surface node, the vertical force at a loose bottom node, the force along
 *   the wound's normal at a node of its walls. Only what is read is kept of each.
 * - A point of the forceps pushes on the Gaussian patch of round 11.1, on its own side of the wound, with the force that
 *   brings the surface right under it to its depth: steel does not push the tissue deeper than it comes itself.
 * - A point over the wound also meets the other edge, with an underside that rises from its middle to its side (`oploop`,
 *   A359): right on the wound it brings both edges to its depth, and before its side passes the wound it has let go of the other one.
 *   So the other edge meets the point without a jump.
 * - The walls slide past each other when one edge sinks. So a contact between them is a node of one wall against the face of the
 *   other that it faces now, as in the grasp (review R11.2, B1). The solution starts from the walls as they lie at rest; where they
 *   slid or overlap, the faces (and the edges of the two walls that cross each other, tegenlezing T1) are sought again and it is solved again (`WAND_RONDES`). Always from the same start, so a pose
 *   of the forceps has one answer, whatever came before.
 * - Contacts push and never pull (a linear complementarity problem). It is solved exactly by block pivoting, starting from
 *   the contacts of the last step, which decides how fast the answer comes and not what it is (up to rounding).
 *
 * Units: mm, N. Sizes come from the register through the caller; the numbers in this file are structural.
 */
import type { V3, WondMaas, Zijde } from './wond';

/** One point of the forceps in the tissue: where it is on the rest surface and how deep (mm, above 0). */
export interface DrukPunt { x: number; z: number; depth: number }

const DIM = 3;
/** Structural: rounding margin when a grid coordinate is compared with a size. */
const GRID_EPS = 1e-9;
/** The patch of round 11.1 reaches this many σ, shifted to zero there. */
const REACH = 3;
/** Structural: a gap or push smaller than this fraction of the largest in the problem is rounding, not a violation. */
const LCP_EPS = 1e-8;
/** Structural: block pivoting flips all violations at once this many times without progress before it flips one at a time. */
const BLOCK_TRIES = 8;
/** Structural: rounds of pivoting before the solver gives up (never reached in the tests). */
const MAX_ROUNDS = 2000;
/**
 * Structural: relative give of the own coefficient of a point or a contact between the walls, so that two that say almost the same
 * (two points on one place, a node and the face its twin belongs to) stay solvable. Not a stiffness.
 */
const EIGEN_GIVE = 1e-9;
/** Structural: the same for a contact between the walls, of which several can say almost the same (nodes and crossings of one spot). */
const WAND_GIVE = 1e-6;
/**
 * Structural: how often at most the faces the walls' nodes lie against are sought again; and when that is done: no node of a wall
 * deeper than this in the other (mm; the drawing may show 0,05), and no face moved further than this along the wall (mm).
 */
const WAND_RONDES = 16;
const WAND_TOL = 0.01;
const SCHUIF_TOL = 0.05;
/** Structural: two twins of the walls closer together than this along the wall (mm) are one contact. */
const TWEELING = 0.02;
/** Corners of a triangle. */
const TRI = 3;
/** A contact between the walls: one node against the three of a face. */
const TERMEN = 4;

/** The response to one unit load: at every read dof, and at every contact dof (the loose bottom along y, the walls along z). */
interface Kolom { uit: Float64Array; con: Float64Array }

/** The responses of one wound mesh, made when first asked for and shared between attempts. */
export class DrukBasis {
  /** The read dofs: for a node, where its x starts in `Kolom.uit` (−1: not read). */
  readonly plaats: Int32Array;
  readonly nUit: number;
  /** The loose bottom nodes, and every node of the two walls (side by side: also the ones they share at their ends). */
  readonly los: Int32Array;
  readonly wand: Int32Array;
  /** For a mesh node: its place in `wand` (−1: not on a wall). */
  readonly opWand: Int32Array;
  /** The walls' own nodes (those that are doubled): place in `wand`, that of the twin, column, and side (0 A, 1 B). */
  readonly dubbel: { w: number; twin: number; i: number; kant: 0 | 1 }[] = [];
  /** Per side and column of the mesh: the drawn triangles of the wall between that column and the next (places in `wand`). */
  readonly vlakken: [number[][], number[][]];
  /** Per side and column: the edges of those triangles (pairs of places in `wand`), numbered over the whole side. */
  readonly ribben: [number[][], number[][]];
  /** The edges of a side, each as two places in `wand`. */
  readonly rib: [number[], number[]] = [[], []];
  private readonly uitDof: Int32Array;
  private readonly conDof: Int32Array;
  private readonly opp = new Map<number, Kolom>();
  private readonly bodem: (Kolom | undefined)[];
  private readonly wanden: (Kolom | undefined)[];
  /** What is made ahead, the last first: [0 table, 1 wall, 2 surface; which]. */
  private readonly rij: [number, number][];

  constructor(readonly mesh: WondMaas, sigma: number) {
    const m = mesh;
    this.los = m.loose;
    this.opWand = new Int32Array(m.n).fill(-1);
    const wand: number[] = [];
    const op = (n: number): number => {
      if ((this.opWand[n] as number) < 0) {
        this.opWand[n] = wand.length;
        wand.push(n);
      }
      return this.opWand[n] as number;
    };
    this.vlakken = [Array.from({ length: m.nx }, () => []), Array.from({ length: m.nx }, () => [])];
    const { xs, zs, x0, x1, fine } = m.spec;
    for (const kant of [0, 1] as const) for (let i = 0; i < m.nx; i++) {
      if ((xs[i] as number) < x0 - GRID_EPS || (xs[i + 1] as number) > x1 + GRID_EPS) continue;
      const side: Zijde = kant ? 'B' : 'A';
      // The triangles as the view draws them, rows from the surface down.
      for (let j = m.ny; j > 0; j--) {
        const [a, b, c, d] = [op(m.nodeOn(i, j, m.kc, side)), op(m.nodeOn(i, j - 1, m.kc, side)), op(m.nodeOn(i + 1, j, m.kc, side)), op(m.nodeOn(i + 1, j - 1, m.kc, side))];
        (this.vlakken[kant][i] as number[]).push(a, b, c, c, b, d);
      }
    }
    this.wand = Int32Array.from(wand);
    this.ribben = [this.vlakken[0].map(() => []), this.vlakken[1].map(() => [])];
    for (const kant of [0, 1] as const) {
      const gezien = new Set<number>();
      this.vlakken[kant].forEach((tri, i) => {
        for (let t = 0; t < tri.length; t += TRI) for (const [a, b] of [[0, 1], [1, 2], [0, 2]] as const) {
          const [p, q] = [tri[t + a] as number, tri[t + b] as number];
          const key = Math.min(p, q) * wand.length + Math.max(p, q);
          if (gezien.has(key)) continue;
          gezien.add(key);
          (this.ribben[kant][i] as number[]).push(this.rib[kant].length / 2);
          this.rib[kant].push(p, q);
        }
      });
    }
    for (let i = 0; i <= m.nx; i++) for (let j = 0; j <= m.ny; j++) {
      const g = m.node(i, j, m.kc);
      const a = m.copyA[g] as number;
      if (a < 0 || (m.dof[g] as number) < 0 || (this.opWand[g] as number) < 0) continue;
      const [wa, wb] = [this.opWand[a] as number, this.opWand[g] as number];
      this.dubbel.push({ w: wa, twin: wb, i, kant: 0 }, { w: wb, twin: wa, i, kant: 1 });
    }
    this.plaats = new Int32Array(m.n).fill(-1);
    const dofs: number[] = [];
    const lees = (n: number) => {
      const d = m.dof[n] as number;
      if (d < 0 || (this.plaats[n] as number) >= 0) return;
      this.plaats[n] = dofs.length;
      dofs.push(d, d + 1, d + 2);
    };
    // The walls first: they are read on their own to find which faces lie against each other.
    wand.forEach(lees);
    this.nWand = dofs.length;
    for (let i = 0; i <= m.nx; i++) for (let k = 0; k <= m.nz; k++) {
      lees(m.nodeOn(i, m.ny, k, 'A'));
      lees(m.nodeOn(i, m.ny, k, 'B'));
    }
    this.uitDof = Int32Array.from(dofs);
    this.nUit = dofs.length;
    this.conDof = Int32Array.from([...Array.from(this.los, (n) => (m.dof[n] as number) + 1), ...wand.map((n) => ((m.dof[n] as number) < 0 ? -1 : (m.dof[n] as number) + 2))]);
    this.bodem = new Array<Kolom | undefined>(this.los.length);
    this.wanden = new Array<Kolom | undefined>(wand.length);
    // The order in which the responses are made ahead: nearest to the middle of the pad first, where the hand works.
    const far = REACH * sigma;
    const later: [number, number, number][] = [];
    const ver = (n: number) => Math.hypot(m.X[DIM * n] as number, m.X[DIM * n + 2] as number);
    this.los.forEach((n, q) => later.push([ver(n), 0, q]));
    wand.forEach((n, q) => { if ((m.dof[n] as number) >= 0) later.push([ver(n), 1, q]); });
    for (let i = 0; i <= m.nx; i++) for (let k = 0; k <= m.nz; k++) {
      if ((xs[i] as number) < fine.x0 - GRID_EPS || (xs[i] as number) > fine.x1 + GRID_EPS || Math.abs(zs[k] as number) > m.spec.free + far) continue;
      const [a, b] = [m.nodeOn(i, m.ny, k, 'A'), m.nodeOn(i, m.ny, k, 'B')];
      later.push([ver(a), 2, a]);
      if (a !== b) later.push([ver(b), 2, b]);
    }
    this.rij = later.sort((a, b) => b[0] - a[0] || b[1] - a[1] || b[2] - a[2]).map((q) => [q[1], q[2]]);
    this.aantal = this.rij.length;
  }

  /** How many responses can be made ahead. */
  readonly aantal: number;

  /** How many read dofs belong to the walls (they come first). */
  readonly nWand: number;

  private maak(v: Float64Array): Kolom {
    const lees = (d: Int32Array) => Float64Array.from(d, (q) => (q < 0 ? 0 : (v[q] as number)));
    return { uit: lees(this.uitDof), con: lees(this.conDof) };
  }

  /** The response to a unit force upwards at surface node n. */
  oppervlak(n: number): Kolom {
    let k = this.opp.get(n);
    if (!k) this.opp.set(n, (k = this.maak(this.mesh.rij([[n, 1, 1]]).v)));
    return k;
  }

  /** The response to a unit push of the table on loose node q. */
  tafel(q: number): Kolom {
    return (this.bodem[q] ??= this.maak(this.mesh.rij([[this.los[q] as number, 1, 1]]).v));
  }

  /** The response to a unit force along the wound's normal on node q of the walls (for the grasp the mesh keeps them too). */
  wandkracht(q: number): Kolom {
    return (this.wanden[q] ??= this.maak(this.mesh.knoopZ(this.wand[q] as number).v));
  }

  /** Make at most `max` responses that are not there yet (together: four take little longer than one); whether all are made. No answer depends on it. */
  voorbereiden(max: number): boolean {
    const nu: [number, number][] = [];
    while (this.rij.length && nu.length < max) {
      const [soort, q] = this.rij.pop() as [number, number];
      if (!(soort === 0 ? this.bodem[q] : soort === 1 ? this.wanden[q] : this.opp.get(q))) nu.push([soort, q]);
    }
    const van = (s: number) => nu.filter((q) => q[0] === s).map((q) => q[1]);
    this.mesh.knopenZ(van(1).map((q) => this.wand[q] as number));
    for (const q of van(1)) this.wandkracht(q);
    const verticaal = nu.filter((q) => q[0] !== 1);
    this.mesh.eenheden(verticaal.map(([soort, q]) => [soort === 0 ? (this.los[q] as number) : q, 1] as const)).forEach((v, i) => {
      const [soort, q] = verticaal[i] as [number, number];
      if (soort === 0) this.bodem[q] = this.maak(v);
      else this.opp.set(q, this.maak(v));
    });
    return this.rij.length === 0;
  }
}

const bases = new WeakMap<WondMaas, Map<number, DrukBasis>>();
/** The responses for a mesh and patch width, shared between attempts. */
export function drukBasisFor(mesh: WondMaas, sigma: number): DrukBasis {
  let per = bases.get(mesh);
  if (!per) bases.set(mesh, (per = new Map()));
  let b = per.get(sigma);
  if (!b) per.set(sigma, (b = new DrukBasis(mesh, sigma)));
  return b;
}

/** The cell of a grid axis that holds v. */
function cel(a: number[], v: number): number {
  let lo = 0;
  let hi = a.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if ((a[mid] as number) <= v) lo = mid;
    else hi = mid;
  }
  return lo;
}

/** One condition of a point on the surface of one side: at least `d` deep at the reading, pushed by the patch, with what a unit push does at the contacts. */
interface Voorwaarde { d: number; lees: [number, number][]; vlek: [number, number][]; con: Float64Array }

/**
 * The contacts between the walls in one round. First the nodes, by their place in `DrukBasis.dubbel`: whether that node has one (`aan`), whether it is
 * still the one with its twin at rest (`rust`), and the node and the face it lies against as terms of the gap. Then, as many places
 * again, crossings of an edge of one wall with an edge of the other; `kruis` says which.
 */
interface Wandcontact { kruis: number[]; aan: Uint8Array; rust: Uint8Array; knoop: Int32Array; gewicht: Float64Array }

/** The pad of one attempt with the forceps pressing on it. */
export class DrukToestand {
  readonly basis: DrukBasis;
  private tips: readonly DrukPunt[] = [];
  private punten: Voorwaarde[] = [];
  /** How deep a unit push of each condition brings the reading of each. */
  private eigen: number[][] = [];
  private mu: number[] = [];
  private raakt: boolean[] = [];
  /** The contacts that push and with what: the table by loose node, the walls by the node of `wand` that lies on the other wall. */
  private opTafel: number[] = [];
  private opWand: number[] = [];
  private lam = new Float64Array(0);
  /** The forces of the walls summed per node of `wand`. */
  private duw = new Float64Array(0);
  private veld: Float64Array | null = null;
  private sleutel = '';
  private wacht = false;
  /** Per round of the walls what it ended with in the last step: the contacts that pushed (where the same round starts now) and their factor. */
  private readonly vorige: { tafel: number[]; wand: number[]; raakt: boolean[]; kruis: number[]; factor: Factor }[] = [];
  private readonly stap: number;
  private readonly werk: Factor;
  private readonly rust: Wandcontact;
  /** The contacts between the walls found for this pose so far (by node of `wand`): one that was found stays. */
  private readonly kruisingen = new Map<number, { knoop: number[]; gewicht: number[] }>();
  private readonly gezien = new Map<number, { knoop: Int32Array; gewicht: Float64Array }>();
  /** How many rounds the last solve took, and how often the faces of the walls were sought (for the measurement). */
  rondes = 0;
  gezocht = 0;

  /** `tafel: false` takes the table away, `wanden: false` keeps the walls as they lay at rest (structural, for the mutation tests of L18 only). */
  constructor(readonly mesh: WondMaas, readonly sigma: number, readonly halveBreedte: number, readonly oploop: number, private readonly opts: { tafel?: boolean; wanden?: boolean } = {}) {
    this.basis = drukBasisFor(mesh, sigma);
    this.stap = this.basis.los.length + 2 * this.basis.dubbel.length;
    this.werk = new Factor(this.stap);
    this.rust = this.wandInRust();
  }

  /** Whether a point presses now. */
  get drukt(): boolean {
    return this.tips.length > 0;
  }

  /** The points that press now. */
  get stand(): readonly DrukPunt[] {
    return this.tips;
  }

  /** Nothing presses: the pad is at rest. */
  los() {
    this.tips = [];
    this.punten = [];
    this.mu = [];
    this.raakt = [];
    this.opTafel = [];
    this.opWand = [];
    this.lam = new Float64Array(0);
    this.duw = new Float64Array(0);
    this.veld = null;
    this.wacht = false;
    this.sleutel = '';
  }

  /** The surface nodes under the patch round (x, z) of a side, with weights that sum to one. */
  private vlek(x: number, z: number, side: Zijde): [number, number][] {
    const m = this.mesh;
    const { xs, zs, x0, x1 } = m.spec;
    const s2 = 2 * this.sigma * this.sigma;
    const reach = REACH * this.sigma;
    const floor = Math.exp(-(REACH * REACH) / 2);
    const trib = (a: number[], i: number, lo: number, hi: number) => ((i < hi ? (a[i + 1] as number) - (a[i] as number) : 0) + (i > lo ? (a[i] as number) - (a[i - 1] as number) : 0)) / 2;
    const out: [number, number][] = [];
    let sum = 0;
    for (let i = 0; i <= m.nx; i++) {
      const xi = xs[i] as number;
      const dx = xi - x;
      if (Math.abs(dx) >= reach) continue;
      const cut = xi > x0 + GRID_EPS && xi < x1 - GRID_EPS;
      const lo = cut && side === 'B' ? m.kc : 0;
      const hi = cut && side === 'A' ? m.kc : m.nz;
      for (let k = lo; k <= hi; k++) {
        const dz = (zs[k] as number) - z;
        const g = Math.exp(-(dx * dx + dz * dz) / s2) - floor;
        if (g <= 0) continue;
        const w = g * trib(xs, i, 0, m.nx) * trib(zs, k, lo, hi);
        out.push([m.nodeOn(i, m.ny, k, side), w]);
        sum += w;
      }
    }
    // On the coarse cells outside the work area a patch can miss every node: then the corners of the cell carry it.
    if (!(sum > 0)) return this.hoeken(x, z, side);
    for (const q of out) q[1] /= sum;
    return out;
  }

  /** The surface at (x, 0, z) at rest as a weighted sum of nodes (bilinear over its cell, on a side of the wound). */
  private hoeken(x: number, z: number, side: Zijde): [number, number][] {
    const m = this.mesh;
    const { xs, zs } = m.spec;
    const i = cel(xs, x);
    let k = cel(zs, z);
    if (side === 'A' && k >= m.kc && z <= 0) k = m.kc - 1;
    const fx = Math.max(0, Math.min(1, (x - (xs[i] as number)) / ((xs[i + 1] as number) - (xs[i] as number))));
    const fz = Math.max(0, Math.min(1, (z - (zs[k] as number)) / ((zs[k + 1] as number) - (zs[k] as number))));
    const at = (a: number, b: number) => m.nodeOn(a, m.ny, b, side);
    return [[at(i, k), (1 - fx) * (1 - fz)], [at(i + 1, k), fx * (1 - fz)], [at(i, k + 1), (1 - fx) * fz], [at(i + 1, k + 1), fx * fz]];
  }

  private voorwaarde(x: number, z: number, side: Zijde, d: number): Voorwaarde {
    const con = new Float64Array(this.basis.los.length + this.basis.wand.length);
    const vlek = this.vlek(x, z, side);
    // Pushing down: minus the response to a force upwards.
    for (const [n, w] of vlek) plus(con, this.basis.oppervlak(n).con, -w);
    return { d, lees: this.hoeken(x, z, side), vlek, con };
  }

  /** How deep a response brings the surface at a reading (mm, down positive). */
  private diep(lees: [number, number][], uit: Float64Array): number {
    let y = 0;
    for (const [n, w] of lees) {
      const p = this.basis.plaats[n] as number;
      if (p >= 0) y -= w * (uit[p + 1] as number);
    }
    return y;
  }

  /** Whether (x, z) lies over the block (tegenlezing T6: past its edge a point presses on nothing). */
  opBlok(x: number, z: number): boolean {
    const { xs, zs } = this.mesh.spec;
    return Math.abs(x) < (xs[xs.length - 1] as number) && Math.abs(z) < (zs[zs.length - 1] as number);
  }

  /** The points of the forceps in the tissue in this step (none: at rest). */
  zet(tips: readonly DrukPunt[]) {
    const on = tips.filter((t) => t.depth > 0 && this.opBlok(t.x, t.z));
    const sleutel = on.map((t) => `${t.x},${t.z},${t.depth}`).join(';');
    if (sleutel === this.sleutel) return;
    if (!on.length) {
      this.los();
      return;
    }
    this.sleutel = sleutel;
    this.tips = on.map((t) => ({ ...t }));
    this.veld = null;
    this.wacht = true;
  }

  /**
   * The equilibrium for the points as they are now, made when something reads it: a pose has one answer, so a step in which nothing
   * reads the surface needs none.
   */
  private zorg() {
    if (!this.wacht) return;
    this.wacht = false;
    const { x0, x1 } = this.mesh.spec;
    const on = this.tips;
    const conds: Voorwaarde[] = [];
    for (const t of on) {
      const side: Zijde = t.z > 0 ? 'B' : 'A';
      conds.push(this.voorwaarde(t.x, t.z, side, t.depth));
      const deel = 1 - (this.oploop * Math.abs(t.z)) / this.halveBreedte;
      if (Math.abs(t.z) < this.halveBreedte && t.x > x0 && t.x < x1) conds.push(this.voorwaarde(t.x, 0, side === 'A' ? 'B' : 'A', t.depth * deel));
    }
    this.punten = conds;
    this.eigen = conds.map((t, i) => conds.map((s, j) => {
      let y = 0;
      for (const [n, w] of s.vlek) y -= w * this.diep(t.lees, this.basis.oppervlak(n).uit);
      return y * (i === j ? 1 + EIGEN_GIVE : 1);
    }));
    this.rondes = 0;
    this.gezocht = 0;
    this.gezien.clear();
    this.kruisingen.clear();
    this.losOp(this.rust);
    while (this.opts.wanden !== false && this.gezocht < WAND_RONDES) {
      const c = this.zoekWanden();
      if (!c) break;
      this.gezocht++;
      this.losOp(c);
    }
  }

  /** The walls as they lie at rest: every doubled node against its twin (once per pair). */
  private wandInRust(): Wandcontact {
    const c = this.leeg();
    this.basis.dubbel.forEach((q, r) => { if (q.kant === 0) this.opTweeling(c, r); });
    return c;
  }

  private leeg(): Wandcontact {
    const n = 2 * this.basis.dubbel.length;
    return { kruis: [], aan: new Uint8Array(n), rust: new Uint8Array(n), knoop: new Int32Array(TERMEN * n), gewicht: new Float64Array(TERMEN * n) };
  }

  /** Contact r is the one of the walls at rest: the node of wall A against its twin. */
  private opTweeling(c: Wandcontact, r: number) {
    const q = this.basis.dubbel[r] as { w: number; twin: number };
    c.aan[r] = 1;
    c.rust[r] = 1;
    c.knoop.set([q.twin, q.w, q.w, q.w], TERMEN * r);
    c.gewicht.set([1, -1, 0, 0], TERMEN * r);
  }

  /**
   * The contacts of the walls as they lie now: every node of a wall against the face of the other that the line through it along
   * the wound's normal meets. Null when the walls are done: nothing overlaps, and no contact that pushes slid along its face.
   */
  private zoekWanden(): Wandcontact | null {
    const b = this.basis;
    const X = this.mesh.X;
    const nw = b.wand.length;
    const v = this.som(b.nWand);
    const P = new Float64Array(DIM * nw);
    for (let q = 0; q < nw; q++) {
      const n = b.wand[q] as number;
      const p = b.plaats[n] as number;
      for (let c = 0; c < DIM; c++) P[DIM * q + c] = (X[DIM * n + c] as number) + (p >= 0 ? (v[p + c] as number) : 0);
    }
    const duwt = new Uint8Array(nw);
    for (const q of this.opWand) duwt[q] = 1;
    const uit = this.leeg();
    let klaar = true;
    const schoof = new Uint8Array(this.mesh.nx + 2);
    for (let r = 0; r < b.dubbel.length; r++) {
      const { w, twin, i, kant } = b.dubbel[r] as DrukBasis['dubbel'][number];
      const px = P[DIM * w] as number;
      const py = P[DIM * w + 1] as number;
      const pz = P[DIM * w + 2] as number;
      const sgn = kant ? 1 : -1;
      let gap = NaN;
      const at = TERMEN * r;
      const was = this.gezien.get(w);
      // A node that has hardly slid off its twin keeps it, once per pair (unless it got a face of its own in this pose).
      const slip = Math.hypot(px - (P[DIM * twin] as number), py - (P[DIM * twin + 1] as number));
      if (slip >= TWEELING) schoof[i] = 1;
      if (!was && slip < TWEELING && !this.gezien.has(twin)) {
        if (sgn * (pz - (P[DIM * twin + 2] as number)) < -WAND_TOL) klaar = false;
        if (kant) continue;
        this.opTweeling(uit, r);
        continue;
      }
      const vl = b.vlakken[1 - kant] as number[][];
      for (let a = Math.max(0, i - 1); a <= Math.min(vl.length - 1, i); a++) {
        const tri = vl[a] as number[];
        for (let t = 0; t < tri.length; t += TRI) {
          const [n1, n2, n3] = [tri[t] as number, tri[t + 1] as number, tri[t + 2] as number];
          const cy = P[DIM * n3 + 1] as number;
          const ay = (P[DIM * n1 + 1] as number) - cy;
          const by = (P[DIM * n2 + 1] as number) - cy;
          const y = py - cy;
          // Above or below the whole triangle: most of them.
          if ((y > GRID_EPS && y > ay + GRID_EPS && y > by + GRID_EPS) || (y < -GRID_EPS && y < ay - GRID_EPS && y < by - GRID_EPS)) continue;
          const cx = P[DIM * n3] as number;
          const ax = (P[DIM * n1] as number) - cx;
          const bx = (P[DIM * n2] as number) - cx;
          const det = by * ax - bx * ay;
          if (!(Math.abs(det) > GRID_EPS * GRID_EPS)) continue;
          const l1 = (by * (px - cx) - bx * y) / det;
          const l2 = (ax * y - ay * (px - cx)) / det;
          const l3 = 1 - l1 - l2;
          if (l1 < -GRID_EPS || l2 < -GRID_EPS || l3 < -GRID_EPS) continue;
          const g = sgn * (pz - l1 * (P[DIM * n1 + 2] as number) - l2 * (P[DIM * n2 + 2] as number) - l3 * (P[DIM * n3 + 2] as number));
          // The nearest face; on a tie the first, for the same answer every time.
          if (Math.abs(g) >= Math.abs(gap)) continue;
          gap = g;
          uit.knoop[at] = w;
          uit.knoop[at + 1] = n1;
          uit.knoop[at + 2] = n2;
          uit.knoop[at + TRI] = n3;
          uit.gewicht[at] = sgn;
          uit.gewicht[at + 1] = -sgn * l1;
          uit.gewicht[at + 2] = -sgn * l2;
          uit.gewicht[at + TRI] = -sgn * l3;
        }
      }
      if (gap < -WAND_TOL) klaar = false;
      // A push of the last round from a node that has slid off the twin it was solved against.
      if (this.gezocht === 0 && (duwt[w] || duwt[twin]) && slip > SCHUIF_TOL) klaar = false;
      if (Number.isNaN(gap)) {
        // Past the end of the other wall: no contact, unless it had one in this pose (a node right at the edge would come and go).
        if (!was) continue;
        uit.knoop.set(was.knoop, at);
        uit.gewicht.set(was.gewicht, at);
      }
      this.gezien.set(w, { knoop: uit.knoop.slice(at, at + TERMEN), gewicht: uit.gewicht.slice(at, at + TERMEN) });
      uit.aan[r] = 1;
    }
    // Only once the nodes are right: before that nearly every edge overlaps, and the nodes put most of them right.
    if (this.zoekRibben(P, klaar, schoof)) klaar = false;
    for (const [key, k] of this.kruisingen) {
      const r = b.dubbel.length + uit.kruis.length;
      if (r >= uit.aan.length) break;
      uit.kruis.push(key);
      uit.aan[r] = 1;
      uit.knoop.set(k.knoop, TERMEN * r);
      uit.gewicht.set(k.gewicht, TERMEN * r);
    }
    return klaar ? null : uit;
  }

  /**
   * Tegenlezing T1 (les 44): two walls can pass through each other where an edge of one crosses an edge of the other, with every node
   * clear (`schoof`: the columns of nodes that slid; elsewhere the edges lie as at rest). Such a crossing becomes a contact when it overlaps, and stays one for this pose. Whether any overlaps now.
   */
  private zoekRibben(P: Float64Array, nieuw: boolean, schoof: Uint8Array): boolean {
    if (!nieuw && !this.kruisingen.size) return false;
    const b = this.basis;
    const [ribA, ribB] = b.rib;
    const nB = ribB.length / 2;
    const at = (w: number, c: number) => P[DIM * w + c] as number;
    let diep = false;
    for (let i = 0; i < b.ribben[0].length; i++) if (schoof[i] || schoof[i + 1]) for (const ia of b.ribben[0][i] as number[]) {
      const [a1, a2] = [ribA[2 * ia] as number, ribA[2 * ia + 1] as number];
      const [ax, ay] = [at(a1, 0), at(a1, 1)];
      const [dx, dy] = [at(a2, 0) - ax, at(a2, 1) - ay];
      for (let j = Math.max(0, i - 1); j <= Math.min(b.ribben[1].length - 1, i + 1); j++) for (const ib of b.ribben[1][j] as number[]) {
        const b1 = ribB[2 * ib] as number;
        const b2 = ribB[2 * ib + 1] as number;
        if (b1 === a1 || b1 === a2 || b2 === a1 || b2 === a2) continue;
        const bx = at(b1, 0);
        const by = at(b1, 1);
        const ex = at(b2, 0) - bx;
        const ey = at(b2, 1) - by;
        const det = dx * ey - dy * ex;
        if (!(Math.abs(det) > GRID_EPS)) continue;
        const s = ((bx - ax) * ey - (by - ay) * ex) / det;
        if (s < 0 || s > 1) continue;
        const t = ((bx - ax) * dy - (by - ay) * dx) / det;
        if (t < 0 || t > 1) continue;
        const gap = (1 - t) * at(b1, 2) + t * at(b2, 2) - (1 - s) * at(a1, 2) - s * at(a2, 2);
        const key = ia * nB + ib;
        const had = this.kruisingen.has(key);
        if (gap < -WAND_TOL && (nieuw || had)) diep = true;
        else if (!had) continue;
        this.kruisingen.set(key, { knoop: [b1, b2, a1, a2], gewicht: [1 - t, t, s - 1, -s] });
      }
    }
    return diep;
  }

  /** Solve the pressing points with the table and these contacts between the walls. */
  private losOp(W: Wandcontact) {
    const b = this.basis;
    const P = this.punten;
    const nl = b.los.length;
    const nn = b.dubbel.length;
    const nc = nl + nn + W.kruis.length;
    const inF = new Uint8Array(nc);
    const eerste = this.opts.tafel === false ? nl : 0;
    // Where this round of the walls ended in the last step; a round that is new starts where the round before it ended.
    const beurt = this.gezocht;
    const oud = (this.vorige[beurt] ??= { tafel: this.opTafel, wand: this.opWand, raakt: this.raakt, kruis: [], factor: new Factor(this.stap) });
    for (const q of oud.tafel) inF[q] = 1;
    const was = new Uint8Array(b.wand.length);
    for (const q of oud.wand) was[q] = 1;
    b.dubbel.forEach((q, r) => { if (W.aan[r] && was[q.w]) inF[nl + r] = 1; });
    W.kruis.forEach((key, r) => { if (oud.kruis.includes(key)) inF[nl + nn + r] = 1; });
    const inT = oud.raakt.length === P.length ? [...oud.raakt] : P.map(() => true);
    if (!inT.some(Boolean)) inT.fill(true);
    // What a push of contact c does at every contact dof, and at the reading of each point (how deep).
    const con: (Float64Array | undefined)[] = new Array<Float64Array | undefined>(nc);
    const conVan = (c: number): Float64Array => {
      if (c < nl) return b.tafel(c).con;
      let v = con[c];
      if (!v) {
        con[c] = v = new Float64Array(nl + b.wand.length);
        for (let e = TERMEN * (c - nl); e < TERMEN * (c - nl + 1); e++) {
          const w = W.gewicht[e] as number;
          if (w !== 0) plus(v, b.wandkracht(W.knoop[e] as number).con, w);
        }
      }
      return v;
    };
    const lezing: (number[] | undefined)[] = new Array<number[] | undefined>(nc);
    const leesVan = (c: number): number[] => (lezing[c] ??= P.map((p) => {
      if (c < nl) return this.diep(p.lees, b.tafel(c).uit);
      let y = 0;
      for (let e = TERMEN * (c - nl); e < TERMEN * (c - nl + 1); e++) y += (W.gewicht[e] as number) * this.diep(p.lees, b.wandkracht(W.knoop[e] as number).uit);
      return y;
    }));
    /** The gap of contact c in a response at the contact dofs. */
    const gapVan = (v: Float64Array, c: number): number => {
      if (c < nl) return v[c] as number;
      let g = 0;
      for (let e = TERMEN * (c - nl); e < TERMEN * (c - nl + 1); e++) g += (W.gewicht[e] as number) * (v[nl + (W.knoop[e] as number)] as number);
      return g;
    };
    const A = (c: number, d: number): number => gapVan(conVan(c), d) * (c === d && c >= nl ? 1 + WAND_GIVE : 1);
    const G = this.eigen;
    const scale = Math.max(...P.map((q) => q.d));
    // Pushes are compared on the scale of the push that a point alone needs.
    const push = scale / (G[0]?.[0] as number);
    // The walls at rest are the same in every step, so that factor goes on. In the later rounds the faces of the nodes that slid
    // differ every time: only the part of the table and of the nodes still on their twin goes on, the others join a copy of it.
    let fac = oud.factor;
    if (beurt > 0) {
      fac.volg(inF.map((v, c) => (v && (c < nl || W.rust[c - nl]) ? 1 : 0)), A);
      this.werk.kopieer(fac);
      fac = this.werk;
    }
    let best = Infinity;
    let tries = BLOCK_TRIES;
    const totaal = new Float64Array(nl + b.wand.length);
    for (let round = 0; ; round++) {
      if (round >= MAX_ROUNDS) throw new Error('De druk van het pincet vindt geen evenwicht.');
      this.rondes++;
      const F = fac.volg(inF, A);
      const n = F.length;
      const T: number[] = [];
      inT.forEach((v, i) => { if (v) T.push(i); });
      // With the contacts eliminated: X = A⁻¹·(the gaps a point gives), then a small system of the points alone.
      const X = T.map((t) => fac.los(Float64Array.from(F, (c) => gapVan((P[t] as Voorwaarde).con, c))));
      const S = P.map((_, i) => T.map((t, j) => {
        let s = (G[i] as number[])[t] as number;
        const x = X[j] as Float64Array;
        for (let q = 0; q < n; q++) s -= (leesVan(F[q] as number)[i] as number) * (x[q] as number);
        return s;
      }));
      const mu = klein(T.map((i) => S[i] as number[]), T.map((i) => (P[i] as Voorwaarde).d));
      const lam = new Float64Array(n);
      X.forEach((x, j) => plus(lam, x, -(mu[j] as number)));
      // The gaps with all these pushes, the walls' pushes summed per node.
      const duw = new Float64Array(b.wand.length);
      totaal.fill(0);
      T.forEach((t, j) => plus(totaal, (P[t] as Voorwaarde).con, mu[j] as number));
      F.forEach((c, q) => {
        const l = lam[q] as number;
        if (c < nl) plus(totaal, b.tafel(c).con, l);
        else for (let e = TERMEN * (c - nl); e < TERMEN * (c - nl + 1); e++) duw[W.knoop[e] as number] = (duw[W.knoop[e] as number] as number) + (W.gewicht[e] as number) * l;
      });
      duw.forEach((f, w) => { if (f !== 0) plus(totaal, b.wandkracht(w).con, f); });
      const flip: number[] = [];
      F.forEach((c, q) => { if ((lam[q] as number) < -LCP_EPS * push) flip.push(c); });
      for (let c = eerste; c < nc; c++) if (!inF[c] && (c < nl || W.aan[c - nl]) && gapVan(totaal, c) < -LCP_EPS * scale) flip.push(c);
      P.forEach((t, i) => {
        const j = T.indexOf(i);
        if (j >= 0 ? (mu[j] as number) < -LCP_EPS * push : (S[i] as number[]).reduce((s, v, q) => s + v * (mu[q] as number), 0) < t.d - LCP_EPS * scale) flip.push(nc + i);
      });
      if (!flip.length) {
        this.raakt = inT;
        this.mu = P.map((_, i) => (inT[i] ? (mu[T.indexOf(i)] as number) : 0));
        this.opTafel = [];
        const opTafel: number[] = [];
        F.forEach((c, q) => { if (c < nl) { this.opTafel.push(c); opTafel.push(lam[q] as number); } });
        this.lam = Float64Array.from(opTafel);
        this.opWand = F.filter((c) => c >= nl && c < nl + nn).map((c) => (b.dubbel[c - nl] as { w: number }).w);
        this.duw = duw;
        Object.assign(oud, { tafel: this.opTafel, wand: this.opWand, raakt: inT, kruis: F.filter((c) => c >= nl + nn).map((c) => W.kruis[c - nl - nn] as number) });
        return;
      }
      let which = flip;
      if (flip.length < best) {
        best = flip.length;
        tries = BLOCK_TRIES;
      } else if (tries > 0) tries--;
      else which = [Math.max(...flip)];
      for (const c of which) {
        if (c < nc) inF[c] = inF[c] ? 0 : 1;
        else inT[c - nc] = !inT[c - nc];
      }
      if (!inT.some(Boolean)) inT.fill(true);
    }
  }

  /** The displacement of the first n read dofs. */
  private som(n: number): Float64Array {
    const v = new Float64Array(n);
    // The patches of the points share nodes: one column per node.
    const druk = new Map<number, number>();
    this.punten.forEach((p, i) => { for (const [k, w] of p.vlek) druk.set(k, (druk.get(k) ?? 0) - w * (this.mu[i] as number)); });
    for (const [k, f] of druk) plus(v, this.basis.oppervlak(k).uit, f);
    this.opTafel.forEach((c, q) => plus(v, this.basis.tafel(c).uit, this.lam[q] as number));
    this.duw.forEach((f, w) => { if (f !== 0) plus(v, this.basis.wandkracht(w).uit, f); });
    return v;
  }

  /** The displacement of every read node (made when first asked for in a step). */
  private lezing(): Float64Array {
    return (this.veld ??= this.som(this.basis.nUit));
  }

  /** The displacement of the surface that lies at (x, 0, z) at rest, on a side of the wound (mm). */
  verplaatsing(x: number, z: number, side: Zijde): V3 {
    if (!this.tips.length) return [0, 0, 0];
    this.zorg();
    const v = this.lezing();
    const u: V3 = [0, 0, 0];
    for (const [n, w] of this.hoeken(x, z, side)) {
      const p = this.basis.plaats[n] as number;
      if (p >= 0) for (let c = 0; c < DIM; c++) u[c] = (u[c] as number) + w * (v[p + c] as number);
    }
    return u;
  }

  /** The cut face of a side, as `WondToestand.wand`: rows from the surface down, along the wound (positions, mm). */
  wand(side: Zijde): V3[][] {
    const m = this.mesh;
    const { xs, x0, x1 } = m.spec;
    this.zorg();
    const v = this.punten.length ? this.lezing() : null;
    const out: V3[][] = [];
    for (let j = m.ny; j >= 0; j--) {
      const row: V3[] = [];
      for (let i = 0; i <= m.nx; i++) {
        if ((xs[i] as number) < x0 - GRID_EPS || (xs[i] as number) > x1 + GRID_EPS) continue;
        const n = m.nodeOn(i, j, m.kc, side);
        const p = v ? (this.basis.plaats[n] as number) : -1;
        const at = (c: number) => (m.X[DIM * n + c] as number) + (p >= 0 && v ? (v[p + c] as number) : 0);
        row.push([at(0), at(1), at(2)]);
      }
      out.push(row);
    }
    return out;
  }

  /** For the checks: the displacement of every node of the mesh (3 per node), from the loads by a full solution. */
  alles(): Float64Array {
    const m = this.mesh;
    const u = new Float64Array(DIM * m.n);
    this.zorg();
    if (!this.punten.length) return u;
    const loads: [number, number, number][] = [];
    this.punten.forEach((p, i) => { for (const [n, w] of p.vlek) loads.push([n, 1, -w * (this.mu[i] as number)]); });
    this.opTafel.forEach((c, q) => loads.push([this.basis.los[c] as number, 1, this.lam[q] as number]));
    this.duw.forEach((f, w) => { if (f !== 0) loads.push([this.basis.wand[w] as number, 2, f]); });
    const v = m.rij(loads).v;
    for (let d = 0; d < m.nd; d++) u[m.slot[d] as number] = v[d] as number;
    return u;
  }
}

/**
 * The Cholesky factor of the responses of a changing set of contacts to each other: contacts join at the end and leave by
 * rotations, so that a change of one contact costs a part of a new factor.
 */
class Factor {
  private readonly L: Float64Array;
  /** The rotations of a contact that leaves. */
  private readonly cos: Float64Array;
  private readonly sin: Float64Array;
  private orde: number[] = [];
  private weg = 0;

  constructor(private readonly stap: number) {
    this.L = new Float64Array(stap * stap);
    this.cos = new Float64Array(stap);
    this.sin = new Float64Array(stap);
  }

  /** The same factor as another. */
  kopieer(van: Factor) {
    const n = van.orde.length;
    this.orde = [...van.orde];
    this.weg = van.weg;
    for (let i = 0; i < n; i++) {
      const r = i * this.stap;
      this.L.set(van.L.subarray(r, r + i + 1), r);
    }
  }

  /** The factor of the contacts marked in `inF`, with A the response of one contact to another; returns them in the order of its rows. */
  volg(inF: Uint8Array, A: (c: number, d: number) => number): readonly number[] {
    const erin = new Uint8Array(inF.length);
    let eruit = 0;
    for (const c of this.orde) {
      erin[c] = 1;
      if (!inF[c]) eruit++;
    }
    // Many changes, or many rotations since the last whole factor (rounding): start again.
    if (4 * eruit > this.orde.length || this.weg + eruit > this.stap) {
      this.weg = 0;
      this.orde = [];
      erin.fill(0);
    } else if (eruit) {
      for (let k = this.orde.length - 1; k >= 0; k--) if (!inF[this.orde[k] as number]) this.verwijder(k);
      this.weg += eruit;
    }
    for (let c = 0; c < inF.length; c++) if (inF[c] && !erin[c]) this.voegToe(c, A);
    return [...this.orde];
  }

  private voegToe(c: number, A: (c: number, d: number) => number) {
    const { L, stap, orde } = this;
    const n = orde.length;
    const ri = n * stap;
    orde.push(c);
    for (let j = 0; j <= n; j++) {
      const rj = j * stap;
      const s = A(c, orde[j] as number) - inwendig(L, ri, L, rj, j);
      L[ri + j] = j < n ? s / (L[rj + j] as number) : Math.sqrt(s);
    }
  }

  private verwijder(k: number) {
    const { L, stap, orde } = this;
    const n = orde.length;
    orde.splice(k, 1);
    // Every later row moves up and then has one entry past the diagonal: the rotations of the rows above it, and one of its own.
    const { cos, sin } = this;
    for (let i = k; i < n - 1; i++) {
      const van = (i + 1) * stap;
      const naar = i * stap;
      for (let q = 0; q < k; q++) L[naar + q] = L[van + q] as number;
      let x = L[van + k] as number;
      for (let j = k; j < i; j++) {
        const y = L[van + j + 1] as number;
        const c = cos[j] as number;
        const s = sin[j] as number;
        L[naar + j] = c * x + s * y;
        x = c * y - s * x;
      }
      const y = L[van + i + 1] as number;
      const r = Math.sqrt(x * x + y * y);
      cos[i] = x / r;
      sin[i] = y / r;
      L[naar + i] = r;
    }
  }

  /** A⁻¹ x, in place. */
  los(x: Float64Array): Float64Array {
    const { L, stap } = this;
    const n = x.length;
    for (let i = 0; i < n; i++) {
      x[i] = ((x[i] as number) - inwendig(L, i * stap, x, 0, i)) / (L[i * stap + i] as number);
    }
    for (let i = n - 1; i >= 0; i--) {
      const a = (x[i] as number) / (L[i * stap + i] as number);
      x[i] = a;
      for (let q = 0; q < i; q++) x[q] = (x[q] as number) - (L[i * stap + q] as number) * a;
    }
    return x;
  }
}

/** The inner product of n numbers of a (from i) and b (from j), in four sums side by side (the sum the machine does fastest). */
function inwendig(a: Float64Array, i: number, b: Float64Array, j: number, n: number): number {
  let s0 = 0;
  let s1 = 0;
  let s2 = 0;
  let s3 = 0;
  const vier = n - (n % 4);
  let q = 0;
  for (; q < vier; q += 4) {
    s0 += (a[i + q] as number) * (b[j + q] as number);
    s1 += (a[i + q + 1] as number) * (b[j + q + 1] as number);
    s2 += (a[i + q + 2] as number) * (b[j + q + 2] as number);
    s3 += (a[i + q + 3] as number) * (b[j + q + 3] as number);
  }
  for (; q < n; q++) s0 += (a[i + q] as number) * (b[j + q] as number);
  return s0 + s1 + s2 + s3;
}

/** y += a·x, over the length of y. */
function plus(y: Float64Array, x: Float64Array, a: number) {
  for (let q = 0; q < y.length; q++) y[q] = (y[q] as number) + a * (x[q] as number);
}

/** A small dense system by elimination with partial pivoting. */
function klein(A0: number[][], b0: number[]): number[] {
  const n = b0.length;
  const A = A0.map((r, i) => [...r, b0[i] as number]);
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let k = i + 1; k < n; k++) if (Math.abs((A[k] as number[])[i] as number) > Math.abs((A[p] as number[])[i] as number)) p = k;
    [A[i], A[p]] = [A[p] as number[], A[i] as number[]];
    for (let k = i + 1; k < n; k++) {
      const f = ((A[k] as number[])[i] as number) / ((A[i] as number[])[i] as number);
      for (let c = i; c <= n; c++) (A[k] as number[])[c] = ((A[k] as number[])[c] as number) - f * ((A[i] as number[])[c] as number);
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = (A[i] as number[])[n] as number;
    for (let c = i + 1; c < n; c++) s -= ((A[i] as number[])[c] as number) * (x[c] as number);
    x[i] = s / ((A[i] as number[])[i] as number);
  }
  return x;
}
