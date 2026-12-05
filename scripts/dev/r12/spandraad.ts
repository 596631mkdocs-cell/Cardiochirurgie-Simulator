/**
 * Ronde 12, meting (geen productcode): rekenwijze C, de spandraad.
 *
 * The thread is not a chain of particles but a path through a few nodes: an end in an instrument (or a free tail), the
 * holes and track points of a stitch, the other end. Between two nodes the thread is a straight span (or the shortest
 * line over the tissue surface); it carries a tension when the span is longer than the thread in it, and none when it
 * is slack. The thread can slide through a node; friction decides when:
 *  - round a hole edge the capstan law of ronde 7 (T_out ≤ T_in·e^(µβ), β the bend of the thread at the node);
 *  - in the track the drag of ronde 7, spread over the track by length.
 * Every step is an equilibrium: the tissue moves by S·F under the forces of the thread (weefsel.ts), the spans follow,
 * and the slides are those for which no node carries more than its friction allows. No mass, no damping, no time step
 * limit: a state that depends on where the hands are and on how the thread slid to get there, not on how fast.
 * Solved per step with Newton on the node displacements and the slides (a few tens of unknowns) and an active set
 * for stick or slip. Every number is a model choice for the measurement (placeholder, no source checked).
 */
import { Weefsel, add, dot, mul, norm, sub, type V3 } from './weefsel';

const DIM = 3;

export interface DraadPar {
  /** Stiffness of the thread: force per unit strain (N). */
  EA: number;
  /** Drag of the whole track (N) and the extra per mm/s of sliding (N/(mm/s)): or.thread_drag_n, or.thread_rate_n_per_mm_s. */
  sleep: number;
  sleepSnelheid: number;
  /** Friction round a hole edge (or.thread_hole_friction) and in the bends of the track (0: as ronde 7). */
  muGat: number;
  muKanaal: number;
}

export type Eind = { soort: 'hand'; pos: V3 } | { soort: 'vrij' };

export interface PadKnoop {
  /** Index of the thread node in the tissue, or −1 for an end. */
  k: number;
  /** A hole (the thread leaves the tissue here) or a point inside the track. */
  gat: boolean;
}

export interface SpanUit {
  lengte: number;
  rust: number;
  T: number;
  /** Unit direction at the a-side node and at the b-side node (they differ when the span lies over the surface). */
  ta: V3;
  tb: V3;
  /** Points of the span in the room, ends included. */
  lijn: V3[];
}

export interface StapUit {
  spans: SpanUit[];
  /** Force of the thread on each tissue node of the path (N), in path order. */
  kracht: V3[];
  /** Slide through each path node in this step (mm, + towards end b). */
  slip: number[];
  newton: number;
  rondes: number;
  geconvergeerd: boolean;
  actieveWand: number;
  /** Attempts in this step: 1 when the equilibrium was found in one go, more when the movement had to be cut up. */
  delen: number;
}

/** Halvings of the movement of a step before it is given up, and rounds of stick/slip changes per attempt. */
const DIEPTE = 4;
const RONDES = 80;

/** In-place LU with partial pivoting on a dense row-major matrix; solves A x = b into b. Returns false if singular. */
export function luLosOp(A: Float64Array, b: Float64Array, n: number): boolean {
  for (let i = 0; i < n; i++) {
    let p = i; let best = Math.abs(A[i * n + i]!);
    for (let r = i + 1; r < n; r++) { const v = Math.abs(A[r * n + i]!); if (v > best) { best = v; p = r; } }
    if (!(best > 1e-300)) return false;
    if (p !== i) {
      for (let c = 0; c < n; c++) { const t = A[i * n + c]!; A[i * n + c] = A[p * n + c]!; A[p * n + c] = t; }
      const tb = b[i]!; b[i] = b[p]!; b[p] = tb;
    }
    const inv = 1 / A[i * n + i]!;
    for (let r = i + 1; r < n; r++) {
      const f = A[r * n + i]! * inv;
      if (f === 0) continue;
      for (let c = i + 1; c < n; c++) A[r * n + c] = A[r * n + c]! - f * A[i * n + c]!;
      b[r] = b[r]! - f * b[i]!;
    }
  }
  for (let i = n - 1; i >= 0; i--) {
    let s = b[i]!;
    for (let c = i + 1; c < n; c++) s -= A[i * n + c]! * b[c]!;
    b[i] = s / A[i * n + i]!;
  }
  return true;
}

export class Spandraad {
  /** The path: end a, the tissue nodes in thread order, end b. For a closed loop there are no ends. */
  readonly pad: PadKnoop[];
  readonly gesloten: boolean;
  /** Thread at rest in each span (mm). Span i runs from path node i to i + 1 (cyclic when closed). */
  rust: Float64Array;
  /** A span inside the tissue (between two nodes of the same stitch): carries drag, is never rerouted. */
  readonly kanaal: boolean[];
  /** Share of the drag of the track per span. */
  readonly sleepDeel: Float64Array;
  /** Displacement of every thread node of the tissue (the whole weefsel, also nodes of other threads: zero force there). */
  U: Float64Array;
  eindA: Eind = { soort: 'vrij' };
  eindB: Eind = { soort: 'vrij' };
  /** Free spans follow the tissue surface instead of crossing it. */
  route = true;
  /**
   * How the contact points of a free span follow the surface. false: taken once per step from the surface as the last
   * step left it (one step behind, no iteration); true: renewed until they have settled on the surface of this step.
   */
  routeIteratie = false;
  /** Contact points of each span on the surface (held while Newton runs, renewed between rounds). */
  private steun: V3[][];
  /** Stick or slip per path node from the last step: 0 stick, ±1 sliding towards b or a. */
  richting: Int8Array;
  private readonly tangentCache = new Map<string, Float64Array>();
  laatste: StapUit | null = null;
  private vorigA: Eind | null = null;
  private vorigB: Eind | null = null;
  private delen = 0;

  constructor(readonly w: Weefsel, readonly par: DraadPar, opties: { knopen?: number[]; gesloten?: boolean; rustA?: number; rustB?: number; rustBoven?: number } = {}) {
    const ks = opties.knopen ?? w.knopen.map((_, i) => i);
    this.gesloten = !!opties.gesloten;
    const isGat = (k: number) => w.knopen[k]!.naam.startsWith('insteek') || w.knopen[k]!.naam.startsWith('uitsteek');
    const tissue = ks.map((k) => ({ k, gat: isGat(k) }));
    this.pad = this.gesloten ? tissue : [{ k: -1, gat: false }, ...tissue, { k: -1, gat: false }];
    const ns = this.gesloten ? this.pad.length : this.pad.length - 1;
    this.rust = new Float64Array(ns);
    this.kanaal = [];
    this.sleepDeel = new Float64Array(ns);
    this.U = new Float64Array(w.n);
    const lenPerSteek = new Map<number, number>();
    for (let i = 0; i < ns; i++) {
      const a = this.pad[i]!; const b = this.pad[(i + 1) % this.pad.length]!;
      const inTrack = a.k >= 0 && b.k >= 0 && w.knopen[a.k]!.steek === w.knopen[b.k]!.steek && !(a.gat && b.gat);
      this.kanaal.push(inTrack);
      if (a.k >= 0 && b.k >= 0) {
        this.rust[i] = norm(sub(w.rust(b.k), w.rust(a.k)));
        if (inTrack) lenPerSteek.set(w.knopen[a.k]!.steek, (lenPerSteek.get(w.knopen[a.k]!.steek) ?? 0) + this.rust[i]!);
      }
    }
    for (let i = 0; i < ns; i++) if (this.kanaal[i]) this.sleepDeel[i] = this.rust[i]! / lenPerSteek.get(w.knopen[this.pad[i]!.k]!.steek)!;
    if (!this.gesloten) {
      this.rust[0] = opties.rustA ?? 0;
      this.rust[ns - 1] = opties.rustB ?? 0;
    } else if (opties.rustBoven !== undefined) this.rust[ns - 1] = opties.rustBoven;
    this.steun = Array.from({ length: ns }, () => []);
    this.richting = new Int8Array(this.pad.length);
  }

  get aantalSpans() { return this.rust.length; }

  /** Place in the room of path node j for node displacements U. */
  plek(j: number, U: Float64Array): V3 | null {
    const q = this.pad[j]!;
    if (q.k >= 0) { const r = this.w.rust(q.k); return [r[0] + U[DIM * q.k]!, r[1] + U[DIM * q.k + 1]!, r[2] + U[DIM * q.k + 2]!]; }
    const e = j === 0 ? this.eindA : this.eindB;
    return e.soort === 'hand' ? e.pos : null;
  }

  /**
   * The shortest line from a to b that stays on or above the tissue surface, in the vertical plane through a and b.
   * A thread node at a hole sits at the mean height of its patch, the surface right at the hole a little higher or
   * lower; near such an end the surface is shifted by that difference, so that the thread leaves the tissue at its
   * own node and not through a bump of its own making.
   */
  private overOppervlak(uAll: Float64Array, a: V3, b: V3, aIsGat: boolean, bIsGat: boolean): V3[] {
    const hx = b[0] - a[0]; const hz = b[2] - a[2];
    const horiz = Math.hypot(hx, hz);
    if (horiz < 1e-9) return [];
    const sig2 = 2 * this.w.sigma * this.w.sigma;
    const da = aIsGat ? this.w.hoogte(uAll, a[0], a[2]) - a[1] : 0;
    const db = bIsGat ? this.w.hoogte(uAll, b[0], b[2]) - b[1] : 0;
    const nn = Math.max(2, Math.ceil(horiz / 0.25));
    // Upper hull of the terrain between a and b, in (distance along the ground, height).
    const pts: [number, number][] = [[0, a[1]]];
    for (let q = 1; q < nn; q++) {
      const f = q / nn;
      let h = this.w.hoogte(uAll, a[0] + f * hx, a[2] + f * hz);
      if (h === -Infinity) continue;
      const ra = f * horiz; const rb = (1 - f) * horiz;
      if (Number.isFinite(da)) h -= da * Math.exp(-(ra * ra) / sig2);
      if (Number.isFinite(db)) h -= db * Math.exp(-(rb * rb) / sig2);
      pts.push([f * horiz, h]);
    }
    pts.push([horiz, b[1]]);
    const hull: [number, number][] = [];
    for (const p of pts) {
      while (hull.length >= 2) {
        const o = hull[hull.length - 2]!; const m = hull[hull.length - 1]!;
        // Keep m only if it lies above the line o → p.
        if ((m[0] - o[0]) * (p[1] - o[1]) - (m[1] - o[1]) * (p[0] - o[0]) >= -1e-12) hull.pop(); else break;
      }
      hull.push(p);
    }
    return hull.slice(1, -1).map(([s, y]) => [a[0] + (s / horiz) * hx, y, a[2] + (s / horiz) * hz] as V3);
  }

  private spanMeet(i: number, U: Float64Array, rust: Float64Array): SpanUit | null {
    const np = this.pad.length;
    const a = this.plek(i, U); const b = this.plek((i + 1) % np, U);
    if (!a || !b) return null;
    const via = this.steun[i]!;
    const lijn = [a, ...via, b];
    let lengte = 0;
    for (let q = 0; q + 1 < lijn.length; q++) lengte += norm(sub(lijn[q + 1]!, lijn[q]!));
    const first = sub(lijn[1]!, a); const last = sub(b, lijn[lijn.length - 2]!);
    const l0 = rust[i]!;
    const T = lengte > l0 && l0 > 0 ? (this.par.EA * (lengte - l0)) / l0 : 0;
    return { lengte, rust: l0, T, ta: mul(first, 1 / (norm(first) || 1)), tb: mul(last, 1 / (norm(last) || 1)), lijn };
  }

  /**
   * One step: the ends are where the hands are now, `h` is the duration (only the speed term of the drag uses it).
   * Returns the tensions, the forces on the tissue and how far the thread slid through each node.
   * When the equilibrium is not found in one go, the movement of the hands since the last step is cut in two halves
   * (up to DIEPTE times); when that fails too the thread keeps its last state and the step says so.
   */
  stap(h: number): StapUit {
    const doelA = this.eindA; const doelB = this.eindB;
    const vanA = this.vorigA ?? doelA; const vanB = this.vorigB ?? doelB;
    const voor = this.bewaar();
    this.delen = 0;
    const uit = this.deel(h, vanA, vanB, doelA, doelB, 0);
    this.eindA = doelA; this.eindB = doelB;
    uit.delen = this.delen;
    if (uit.geconvergeerd) { this.vorigA = doelA; this.vorigB = doelB; this.laatste = uit; return uit; }
    this.herstel(voor);
    const oud = this.laatste;
    const mis: StapUit = oud ? { ...oud, slip: oud.slip.map(() => 0), newton: uit.newton, rondes: uit.rondes, geconvergeerd: false, delen: this.delen } : uit;
    return mis;
  }

  private bewaar() {
    return { U: Float64Array.from(this.U), rust: Float64Array.from(this.rust), richting: Int8Array.from(this.richting), steun: this.steun.map((v) => v.slice()) };
  }

  private herstel(b: { U: Float64Array; rust: Float64Array; richting: Int8Array; steun: V3[][] }) {
    this.U = Float64Array.from(b.U); this.rust = Float64Array.from(b.rust); this.richting = Int8Array.from(b.richting); this.steun = b.steun.map((v) => v.slice());
  }

  private deel(h: number, vanA: Eind, vanB: Eind, doelA: Eind, doelB: Eind, diepte: number): StapUit {
    const voor = this.bewaar();
    this.eindA = doelA; this.eindB = doelB;
    let uit = this.probeer(h);
    this.delen++;
    // The pattern of stick and slip of the last step may have no equilibrium now (an end was let go, a hand turned
    // back): try once more from all nodes sticking.
    if (!uit.geconvergeerd && this.richting.some((r) => r !== 0)) {
      this.herstel(voor);
      this.richting = new Int8Array(this.pad.length);
      const opnieuw = this.probeer(h);
      this.delen++;
      opnieuw.newton += uit.newton;
      uit = opnieuw;
    }
    if (uit.geconvergeerd || diepte >= DIEPTE) return uit;
    const half = (van: Eind, doel: Eind): Eind | null => {
      if (van.soort !== 'hand' || doel.soort !== 'hand') return van.soort === doel.soort ? doel : null;
      return { soort: 'hand', pos: [(van.pos[0] + doel.pos[0]) / 2, (van.pos[1] + doel.pos[1]) / 2, (van.pos[2] + doel.pos[2]) / 2] };
    };
    const midA = half(vanA, doelA); const midB = half(vanB, doelB);
    if (!midA || !midB) return uit;
    this.herstel(voor);
    const een = this.deel(h / 2, vanA, vanB, midA, midB, diepte + 1);
    if (!een.geconvergeerd) { een.newton += uit.newton; return een; }
    const twee = this.deel(h / 2, midA, midB, doelA, doelB, diepte + 1);
    twee.slip = twee.slip.map((v, j) => v + een.slip[j]!);
    twee.newton += een.newton + uit.newton;
    twee.rondes += een.rondes;
    return twee;
  }

  /** One attempt at the equilibrium for the present ends. Keeps the new state only when it is found. */
  private probeer(h: number): StapUit {
    const { w, par } = this;
    const np = this.pad.length;
    const ns = this.rust.length;
    const n = w.n;
    const rust0 = Float64Array.from(this.rust);
    // Friction nodes: every tissue node of the path. Start from the pattern of the last step.
    const dir = Int8Array.from(this.richting);
    const slip = new Float64Array(np);
    let U = Float64Array.from(this.U);
    const prevSpan = (j: number) => (this.gesloten ? (j - 1 + ns) % ns : j - 1);
    const rustVan = (s: Float64Array) => {
      const r = Float64Array.from(rust0);
      for (let j = 0; j < np; j++) {
        if (s[j] === 0 || this.pad[j]!.k < 0) continue;
        r[prevSpan(j)] = r[prevSpan(j)]! - s[j]!;
        r[j % ns] = r[j % ns]! + s[j]!;
      }
      return r;
    };
    let uit: StapUit | null = null;
    let newtonTotaal = 0;
    let rondes = 0;
    let ok = false;
    const uAllVoorRoute = () => {
      const F = this.krachten(U, rustVan(slip)).F;
      return w.veld(F, w.antwoord(F).lamC);
    };
    for (rondes = 0; rondes < RONDES; rondes++) {
      // Contact points of the free spans on the surface, from the present state.
      if (this.route && (this.routeIteratie || rondes === 0)) {
        let uAll: Float64Array | null = null;
        for (let i = 0; i < ns; i++) {
          if (this.kanaal[i]) continue;
          const a = this.plek(i, U); const b = this.plek((i + 1) % np, U);
          if (!a || !b) { this.steun[i] = []; continue; }
          uAll ??= uAllVoorRoute();
          this.steun[i] = this.overOppervlak(uAll, a, b, this.pad[i]!.gat, this.pad[(i + 1) % np]!.gat);
        }
      }
      const actief: number[] = [];
      for (let j = 0; j < np; j++) if (dir[j] !== 0) actief.push(j);
      const m = actief.length;
      const N = n + m;
      let conv = false;
      let it = 0;
      let antw = w.antwoord(new Float64Array(n));
      for (it = 0; it < 60; it++) {
        const rust = rustVan(slip);
        const kr = this.krachten(U, rust);
        antw = w.antwoord(kr.F);
        const R = new Float64Array(N);
        let worst = 0;
        for (let i = 0; i < n; i++) { R[i] = U[i]! - antw.U[i]!; worst = Math.max(worst, Math.abs(R[i]!)); }
        const gs = actief.map((j) => this.wrijving(j, kr, slip[j]!, h));
        actief.forEach((j, q) => { const g = dir[j]! > 0 ? gs[q]!.gPlus : gs[q]!.gMin; R[n + q] = g; worst = Math.max(worst, Math.abs(g)); });
        if (worst < 1e-11) { conv = true; break; }
        // Jacobian.
        const key = antw.actief.join(',');
        let Seff = this.tangentCache.get(key);
        if (!Seff) { Seff = w.tangent(antw.actief); if (this.tangentCache.size < 64) this.tangentCache.set(key, Seff); }
        const dFdU = new Float64Array(n * n);
        const dFds = new Float64Array(n * m);
        const dTdU = new Float64Array(ns * n);
        const dTds = new Float64Array(ns * m);
        for (let i = 0; i < ns; i++) {
          const sp = kr.spans[i];
          if (!sp) continue;
          const ja = i; const jb = (i + 1) % np;
          const ka = this.pad[ja]!.k; const kb = this.pad[jb]!.k;
          const taut = sp.T > 0;
          const kAx = taut ? par.EA / sp.rust : 0;
          // Geometric stiffness of the end pieces (the piece next to a node turns when the node moves).
          const lenA = norm(sub(sp.lijn[1]!, sp.lijn[0]!)) || 1;
          const lenB = norm(sub(sp.lijn[sp.lijn.length - 1]!, sp.lijn[sp.lijn.length - 2]!)) || 1;
          for (let r = 0; r < DIM; r++) for (let c = 0; c < DIM; c++) {
            // d(T·ta)/dp_a, d(T·ta)/dp_b, d(T·tb)/dp_a, d(T·tb)/dp_b (straight span: ta = tb).
            const straight = sp.lijn.length === 2;
            const geoA = (sp.T / lenA) * ((r === c ? 1 : 0) - sp.ta[r]! * sp.ta[c]!);
            const geoB = (sp.T / lenB) * ((r === c ? 1 : 0) - sp.tb[r]! * sp.tb[c]!);
            const dTa_dpa = -kAx * sp.ta[r]! * sp.ta[c]! - geoA;
            const dTa_dpb = kAx * sp.ta[r]! * sp.tb[c]! + (straight ? geoA : 0);
            const dTb_dpa = -kAx * sp.tb[r]! * sp.ta[c]! - (straight ? geoB : 0);
            const dTb_dpb = kAx * sp.tb[r]! * sp.tb[c]! + geoB;
            // Force on node a: +T·ta; on node b: −T·tb.
            if (ka >= 0) dFdU[(DIM * ka + r) * n + DIM * ka + c] = dFdU[(DIM * ka + r) * n + DIM * ka + c]! + dTa_dpa;
            if (ka >= 0 && kb >= 0) dFdU[(DIM * ka + r) * n + DIM * kb + c] = dFdU[(DIM * ka + r) * n + DIM * kb + c]! + dTa_dpb;
            if (kb >= 0 && ka >= 0) dFdU[(DIM * kb + r) * n + DIM * ka + c] = dFdU[(DIM * kb + r) * n + DIM * ka + c]! - dTb_dpa;
            if (kb >= 0) dFdU[(DIM * kb + r) * n + DIM * kb + c] = dFdU[(DIM * kb + r) * n + DIM * kb + c]! - dTb_dpb;
          }
          if (taut) {
            for (let c = 0; c < DIM; c++) {
              if (ka >= 0) dTdU[i * n + DIM * ka + c] = -kAx * sp.ta[c]!;
              if (kb >= 0) dTdU[i * n + DIM * kb + c] = kAx * sp.tb[c]!;
            }
            const dTdl = (-par.EA * sp.lengte) / (sp.rust * sp.rust);
            actief.forEach((j, q) => {
              // Slide s_j takes thread from the span before node j and gives it to the span after.
              let dl = 0;
              if (prevSpan(j) === i) dl -= 1;
              if (j % ns === i) dl += 1;
              if (dl === 0) return;
              dTds[i * m + q] = dTdl * dl;
              for (let r = 0; r < DIM; r++) {
                if (ka >= 0) dFds[(DIM * ka + r) * m + q] = dFds[(DIM * ka + r) * m + q]! + dTdl * dl * sp.ta[r]!;
                if (kb >= 0) dFds[(DIM * kb + r) * m + q] = dFds[(DIM * kb + r) * m + q]! - dTdl * dl * sp.tb[r]!;
              }
            });
          }
        }
        const J = new Float64Array(N * N);
        for (let i = 0; i < n; i++) {
          for (let c = 0; c < n; c++) {
            let s = 0;
            for (let k = 0; k < n; k++) { const sv = Seff[i * n + k]!; if (sv !== 0) s += sv * dFdU[k * n + c]!; }
            J[i * N + c] = (i === c ? 1 : 0) - s;
          }
          for (let q = 0; q < m; q++) {
            let s = 0;
            for (let k = 0; k < n; k++) s += Seff[i * n + k]! * dFds[k * m + q]!;
            J[i * N + n + q] = -s;
          }
        }
        actief.forEach((j, q) => {
          const g = gs[q]!;
          const ia = prevSpan(j); const ib = j % ns;
          // g+ = T_b − T_a·e − D_b(v);  g− = T_a − T_b·e − D_a(v).
          const cA = dir[j]! > 0 ? -g.e : 1;
          const cB = dir[j]! > 0 ? 1 : -g.e;
          for (let c = 0; c < n; c++) J[(n + q) * N + c] = cA * dTdU[ia * n + c]! + cB * dTdU[ib * n + c]!;
          for (let q2 = 0; q2 < m; q2++) J[(n + q) * N + n + q2] = cA * dTds[ia * m + q2]! + cB * dTds[ib * m + q2]!;
          // Speed term of the drag: D = share·(sleep + rate·|s|/h).
          const share = dir[j]! > 0 ? g.deelB : g.deelA;
          if (share > 0 && h > 0) J[(n + q) * N + n + q] = J[(n + q) * N + n + q]! - (share * par.sleepSnelheid * Math.sign(slip[j]! || dir[j]!)) / h;
          // Round a hole edge the bend β moves with the nodes: e^(µβ) with the tensions held, by differences.
          if (this.pad[j]!.gat && par.muGat > 0) {
            const Tlow = dir[j]! > 0 ? g.Ta : g.Tb;
            if (Tlow > 0) {
              const DX = 1e-6;
              for (let dj = -2; dj <= 2; dj++) {
                const jj = this.gesloten ? (j + dj + np) % np : j + dj;
                if (jj < 0 || jj >= np) continue;
                const k = this.pad[jj]!.k;
                if (k < 0) continue;
                for (let c = 0; c < DIM; c++) {
                  const keep = U[DIM * k + c]!;
                  U[DIM * k + c] = keep + DX;
                  const bp = this.wrijving(j, { spans: this.spansRond(j, U, rust) }, slip[j]!, h).e;
                  U[DIM * k + c] = keep - DX;
                  const bm = this.wrijving(j, { spans: this.spansRond(j, U, rust) }, slip[j]!, h).e;
                  U[DIM * k + c] = keep;
                  J[(n + q) * N + DIM * k + c] = J[(n + q) * N + DIM * k + c]! - (Tlow * (bp - bm)) / (2 * DX);
                }
              }
            }
          }
        });
        const dx = Float64Array.from(R);
        if (!luLosOp(J, dx, N)) break;
        // Damped update: halve while the residual grows or a span would run out of thread.
        const U0 = U; const slip0 = Float64Array.from(slip);
        let f = 1;
        let beter = false;
        for (let half = 0; half < 14; half++) {
          const Ut = new Float64Array(n);
          for (let i = 0; i < n; i++) Ut[i] = U0[i]! - f * dx[i]!;
          actief.forEach((j, q) => { slip[j] = slip0[j]! - f * dx[n + q]!; });
          const rt = rustVan(slip);
          let leeg = false;
          for (let i = 0; i < ns; i++) if (rt[i]! < 0 || (rt[i] === 0 && rust0[i]! > 0)) leeg = true;
          if (!leeg) {
            const krt = this.krachten(Ut, rt);
            const at = w.antwoord(krt.F);
            let wt = 0;
            for (let i = 0; i < n; i++) wt = Math.max(wt, Math.abs(Ut[i]! - at.U[i]!));
            actief.forEach((j) => { const gg = this.wrijving(j, krt, slip[j]!, h); wt = Math.max(wt, Math.abs(dir[j]! > 0 ? gg.gPlus : gg.gMin)); });
            if (wt < worst) { U = Ut; beter = true; break; }
          }
          f /= 2;
        }
        // No shorter step lowers the residual: this pattern of stick and slip has no equilibrium near here.
        if (!beter) { U = U0; slip.set(slip0); break; }
      }
      newtonTotaal += it;
      // Stick or slip: release a node that slid against its direction, add a node that carries more than friction allows.
      const rust = rustVan(slip);
      const kr = this.krachten(U, rust);
      let changed = false;
      if (!conv) break;
      // One change at a time, from an equilibrium: first release, else let the node that is most overloaded slide.
      let kandidaat = -1; let ergste = 1e-10; let kant = 0;
      for (let j = 0; j < np; j++) {
        if (this.pad[j]!.k < 0) continue;
        if (dir[j] !== 0) {
          if (slip[j]! * dir[j]! < -1e-13) { dir[j] = 0; slip[j] = 0; changed = true; }
          continue;
        }
        const g = this.wrijving(j, kr, slip[j]!, h);
        if (g.gPlus > ergste) { ergste = g.gPlus; kandidaat = j; kant = 1; }
        if (g.gMin > ergste) { ergste = g.gMin; kandidaat = j; kant = -1; }
      }
      if (!changed && kandidaat >= 0) { dir[kandidaat] = kant; changed = true; }
      // The contact points of the free spans must have settled too.
      let moved = 0;
      if (this.route && this.routeIteratie && !changed && conv) {
        const uAll = w.veld(kr.F, antw.lamC);
        for (let i = 0; i < ns; i++) {
          if (this.kanaal[i]) continue;
          const a = this.plek(i, U); const b = this.plek((i + 1) % np, U);
          if (!a || !b) continue;
          const nieuw = this.overOppervlak(uAll, a, b, this.pad[i]!.gat, this.pad[(i + 1) % np]!.gat);
          const oud = this.steun[i]!;
          if (nieuw.length !== oud.length) moved = Infinity;
          else nieuw.forEach((p, q) => { moved = Math.max(moved, norm(sub(p, oud[q]!))); });
        }
      }
      if (!changed && conv && moved < 1e-7) {
        ok = true;
        uit = { spans: kr.spans.map((s) => s ?? { lengte: 0, rust: 0, T: 0, ta: [0, 0, 0], tb: [0, 0, 0], lijn: [] }), kracht: [], slip: Array.from(slip), newton: newtonTotaal, rondes: rondes + 1, geconvergeerd: true, actieveWand: antw.actief.length, delen: 1 };
        for (let j = 0; j < np; j++) { const k = this.pad[j]!.k; if (k >= 0) uit.kracht.push([kr.F[DIM * k]!, kr.F[DIM * k + 1]!, kr.F[DIM * k + 2]!]); }
        this.rust = rust;
        this.U = U;
        this.richting = dir;
        break;
      }
    }
    if (!ok || !uit) {
      return { spans: [], kracht: [], slip: Array.from(slip, () => 0), newton: newtonTotaal, rondes, geconvergeerd: false, actieveWand: 0, delen: 1 };
    }
    return uit;
  }

  /** Only the spans within two of path node j (the others null): enough for the friction at j. */
  private spansRond(j: number, U: Float64Array, rust: Float64Array): (SpanUit | null)[] {
    const ns = rust.length;
    const out: (SpanUit | null)[] = new Array(ns).fill(null);
    for (let d = -2; d <= 1; d++) {
      const i = this.gesloten ? (j + d + ns) % ns : j + d;
      if (i >= 0 && i < ns) out[i] = this.spanMeet(i, U, rust);
    }
    return out;
  }

  /** Spans and the force of the thread on every tissue node, for node displacements U and thread per span. */
  krachten(U: Float64Array, rust: Float64Array): { spans: (SpanUit | null)[]; F: Float64Array } {
    const np = this.pad.length;
    const ns = rust.length;
    const F = new Float64Array(this.w.n);
    const spans: (SpanUit | null)[] = [];
    for (let i = 0; i < ns; i++) {
      const sp = this.spanMeet(i, U, rust);
      spans.push(sp);
      if (!sp || sp.T === 0) continue;
      const ka = this.pad[i]!.k; const kb = this.pad[(i + 1) % np]!.k;
      for (let c = 0; c < DIM; c++) {
        if (ka >= 0) F[DIM * ka + c] = F[DIM * ka + c]! + sp.T * sp.ta[c]!;
        if (kb >= 0) F[DIM * kb + c] = F[DIM * kb + c]! - sp.T * sp.tb[c]!;
      }
    }
    return { spans, F };
  }

  /**
   * Friction at path node j: gPlus > 0 means the thread must slide towards b, gMin > 0 towards a. `e` is e^(µβ) with
   * β the bend of the thread at the node; deelA and deelB the drag of the track span before and after the node.
   */
  wrijving(j: number, kr: { spans: (SpanUit | null)[] }, slipJ: number, h: number): { gPlus: number; gMin: number; e: number; beta: number; deelA: number; deelB: number; Ta: number; Tb: number } {
    const ns = this.rust.length;
    const ia = this.gesloten ? (j - 1 + ns) % ns : j - 1;
    const ib = j % ns;
    const sa = kr.spans[ia] ?? null; const sb = kr.spans[ib] ?? null;
    const Ta = sa ? sa.T : 0; const Tb = sb ? sb.T : 0;
    let beta = 0;
    if (sa && sb) beta = Math.acos(Math.max(-1, Math.min(1, dot(this.raaklijn(j, kr, 'a') ?? sa.tb, this.raaklijn(j, kr, 'b') ?? sb.ta))));
    const mu = this.pad[j]!.gat ? this.par.muGat : this.par.muKanaal;
    const e = Math.exp(mu * beta);
    const v = h > 0 ? Math.abs(slipJ) / h : 0;
    const D = this.par.sleep + this.par.sleepSnelheid * v;
    const deelA = this.kanaal[ia] ? this.sleepDeel[ia]! : 0;
    const deelB = this.kanaal[ib] ? this.sleepDeel[ib]! : 0;
    return { gPlus: Tb - Ta * e - deelB * D, gMin: Ta - Tb * e - deelA * D, e, beta, deelA, deelB, Ta, Tb };
  }

  /**
   * Direction of the track at a hole (unit, along the path): the chord to the next track node turned on by half the
   * bend between the first two chords, which is the tangent of a circular track with equal steps. Null when the span on
   * that side of node j is not a track span next to a hole.
   */
  raaklijn(j: number, kr: { spans: (SpanUit | null)[] }, kant: 'a' | 'b'): V3 | null {
    if (!this.pad[j]!.gat) return null;
    const ns = this.rust.length;
    const prev = (i: number) => (this.gesloten ? (i - 1 + ns) % ns : i - 1);
    const adj = kant === 'a' ? prev(j) : j % ns;
    if (adj < 0 || adj >= ns || !this.kanaal[adj]) return null;
    const inner = kant === 'a' ? prev(adj) : (adj + 1) % ns;
    const sAdj = kr.spans[adj]; const sIn = inner >= 0 && inner < ns && this.kanaal[inner] ? kr.spans[inner] : null;
    if (!sAdj) return null;
    const c1 = kant === 'a' ? sAdj.tb : sAdj.ta;
    if (!sIn) return c1;
    const c2 = kant === 'a' ? sIn.tb : sIn.ta;
    const th = Math.acos(Math.max(-1, Math.min(1, dot(c1, c2))));
    if (th < 1e-9) return c1;
    // Slerp from c2 through c1, half a bend further.
    const k1 = Math.sin(1.5 * th) / Math.sin(th); const k2 = Math.sin(0.5 * th) / Math.sin(th);
    const t: V3 = [k1 * c1[0] - k2 * c2[0], k1 * c1[1] - k2 * c2[1], k1 * c1[2] - k2 * c2[2]];
    return mul(t, 1 / norm(t));
  }

  /** Load on the tissue bridge at a hole as ronde 7 defines it: |T_out·u − T_in·t| with t the direction of the track. */
  brug(j: number, kr: { spans: (SpanUit | null)[] }): number {
    const ns = this.rust.length;
    const ia = this.gesloten ? (j - 1 + ns) % ns : j - 1;
    const sa = kr.spans[ia] ?? null; const sb = kr.spans[j % ns] ?? null;
    const va = sa ? mul(this.raaklijn(j, kr, 'a') ?? sa.tb, sa.T) : ([0, 0, 0] as V3);
    const vb = sb ? mul(this.raaklijn(j, kr, 'b') ?? sb.ta, sb.T) : ([0, 0, 0] as V3);
    return norm(sub(vb, va));
  }

  /** The whole thread as a line in the room (free tail left out). */
  lijn(): V3[] {
    const out: V3[] = [];
    for (const s of this.laatste?.spans ?? []) for (const p of s.lijn) if (!out.length || norm(sub(p, out[out.length - 1]!)) > 1e-12) out.push(p);
    return out;
  }

  /** Elastic energy of the thread (N·mm). */
  energie(): number {
    let e = 0;
    for (const s of this.laatste?.spans ?? []) if (s.T > 0) e += (s.T * (s.lengte - s.rust)) / 2;
    return e;
  }
}

export { add };
