/**
 * Ronde 12, meting (geen productcode): rekenwijzen A en B, de draad als touw van deeltjes.
 *
 * A chain of particles a fixed distance apart (XPBD distance constraints with the stiffness of the thread). The thread
 * runs through the stitch by eyelets: every thread node of the tissue (weefsel.ts) holds one point of the chain, given
 * by a place along the chain that can slide. The tissue under the eyelets yields with the same compliance the
 * spandraad uses (all eyelets solved as one block, so that neighbouring nodes pull each other along). Friction at an
 * eyelet is the law of ronde 7: the eyelet can hold a difference in tension up to the capstan limit plus its share of
 * the drag; beyond that the thread slides.
 *  - rekenwijze A (XPBD-touw): the particles have mass and speed; a step is cut into substeps.
 *  - rekenwijze B (touw zonder snelheid): the same projection, but every step starts from rest (no speed carried).
 * Every number is a model choice for the measurement (placeholder, no source checked).
 */
import { luLosOp, type DraadPar } from './spandraad';
import { Weefsel, norm, sub, type V3 } from './weefsel';

const DIM = 3;
/** Two eyelets stay at least this far apart along the chain (in segments). */
const MARGE = 0.05;
/** Largest slide of an eyelet along the chain in one iteration (in segments). */
const SPRONG = 0.2;

export interface TouwOpties {
  /** Distance between two particles (mm). */
  afstand: number;
  /** Mass per mm of thread (tonne/mm) and the factor it is multiplied with. */
  massa: number;
  massaSchaal: number;
  /** Substeps per step and iterations per substep. */
  substappen: number;
  iteraties: number;
  /** A: true (speed carried from step to step). B: false. */
  snelheid: boolean;
  /** Share of the speed lost per second (A only). */
  demping: number;
  /** Keep the particles outside the stitch above the tissue surface. */
  oppervlak?: boolean;
}

export interface Oog {
  /** Thread node of the tissue. */
  k: number;
  gat: boolean;
  /** Place along the chain, in segments (particle index plus fraction). */
  s: number;
  /** Share of the drag of the track before and after this eyelet. */
  deelA: number;
  deelB: number;
  /** Slide in the last substep (mm, + towards the b end), and the slide speed over the last whole step (mm/s). */
  slip: number;
  snelheid: number;
}

export interface TouwUit {
  /** Tension in the last segment at the b end: at the end of the step, and mean and spread over the substeps (N). */
  T: number;
  Tgem: number;
  Tspreiding: number;
  /** Tension in the segment after each eyelet, at the end of the step (N). */
  Toog: number[];
  /** Slide through each eyelet over the step (mm). */
  slip: number[];
  /** Largest stretch of a segment relative to its length at rest. */
  rek: number;
  /** Kinetic energy of the chain (N·mm). */
  kinetisch: number;
}

export class Touw {
  readonly n: number;
  readonly l0: number;
  x: Float64Array;
  v: Float64Array;
  /** Inverse mass per particle (0: held by a hand). */
  readonly wInv: Float64Array;
  readonly ogen: Oog[];
  /** Displacement of every thread node of the tissue, and the force of the thread on it (N). */
  U: Float64Array;
  F: Float64Array;
  private lamOog: Float64Array;
  private Seff: Float64Array;
  private offset: Float64Array;
  private readonly tangentCache = new Map<string, Float64Array>();
  /** Where the hands hold the ends (null: free). */
  handA: V3 | null = null;
  handB: V3 | null = null;
  private vorigA: V3 | null = null;
  private vorigB: V3 | null = null;
  private uAll: Float64Array | null = null;

  /**
   * `lijn`: the thread at the start as a line through the room; `knoopIn[q]` the index in `lijn` of thread node q of
   * the tissue (in thread order).
   */
  constructor(readonly w: Weefsel, readonly par: DraadPar, lijn: V3[], knoopIn: number[], readonly opt: TouwOpties) {
    const cum = [0];
    for (let i = 1; i < lijn.length; i++) cum.push(cum[i - 1]! + norm(sub(lijn[i]!, lijn[i - 1]!)));
    const totaal = cum[cum.length - 1]!;
    const seg = Math.max(2, Math.round(totaal / opt.afstand));
    this.n = seg + 1;
    this.l0 = totaal / seg;
    this.x = new Float64Array(DIM * this.n);
    this.v = new Float64Array(DIM * this.n);
    let j = 0;
    for (let i = 0; i < this.n; i++) {
      const a = Math.min(totaal, i * this.l0);
      while (j + 2 < lijn.length && cum[j + 1]! < a) j++;
      const f = (a - cum[j]!) / (cum[j + 1]! - cum[j]! || 1);
      for (let c = 0; c < DIM; c++) this.x[DIM * i + c] = lijn[j]![c]! + f * (lijn[j + 1]![c]! - lijn[j]![c]!);
    }
    const m = opt.massa * opt.massaSchaal * this.l0;
    this.wInv = new Float64Array(this.n).fill(1 / m);
    // Drag shares: by length of the track span after (deelB) and before (deelA) each eyelet, as the spandraad has them.
    const track = cum[knoopIn[knoopIn.length - 1]!]! - cum[knoopIn[0]!]!;
    this.ogen = knoopIn.map((idx, q) => ({
      k: q,
      gat: q === 0 || q === knoopIn.length - 1,
      s: cum[idx]! / this.l0,
      deelA: q > 0 ? (cum[idx]! - cum[knoopIn[q - 1]!]!) / track : 0,
      deelB: q + 1 < knoopIn.length ? (cum[knoopIn[q + 1]!]! - cum[idx]!) / track : 0,
      slip: 0,
      snelheid: 0,
    }));
    this.U = new Float64Array(w.n);
    this.F = new Float64Array(w.n);
    this.lamOog = new Float64Array(w.n);
    this.Seff = w.tangent([]);
    this.offset = new Float64Array(w.n);
  }

  private segRichting(i: number): V3 {
    const x = this.x;
    const d: V3 = [x[DIM * (i + 1)]! - x[DIM * i]!, x[DIM * (i + 1) + 1]! - x[DIM * i + 1]!, x[DIM * (i + 1) + 2]! - x[DIM * i + 2]!];
    const l = norm(d) || 1;
    return [d[0] / l, d[1] / l, d[2] / l];
  }

  /** One step of duration h; the hands are where handA and handB say now (they move in a straight line within the step). */
  stap(h: number): TouwUit {
    const { opt, par, w, n, l0, x, v, wInv } = this;
    const nt = w.n;
    const sub_ = opt.substappen;
    const dt = h / sub_;
    const dt2 = dt * dt;
    const alphaSeg = l0 / par.EA / dt2;
    const lam = new Float64Array(n - 1);
    const vanA = this.vorigA ?? this.handA; const vanB = this.vorigB ?? this.handB;
    const sStart = this.ogen.map((o) => o.s);
    let Tsom = 0; let Tsom2 = 0; let Tlast = 0;
    const xOud = new Float64Array(DIM * n);
    for (let ss = 1; ss <= sub_; ss++) {
      xOud.set(x);
      if (opt.snelheid) for (let i = 0; i < DIM * n; i++) x[i] = x[i]! + v[i]! * dt;
      const zet = (i: number, van: V3 | null, naar: V3 | null) => {
        if (!naar) { wInv[i] = 1 / (opt.massa * opt.massaSchaal * l0); return; }
        const f = ss / sub_;
        const a = van ?? naar;
        for (let c = 0; c < DIM; c++) x[DIM * i + c] = a[c]! + f * (naar[c]! - a[c]!);
        wInv[i] = 0;
      };
      zet(0, vanA, this.handA);
      zet(n - 1, vanB, this.handB);
      lam.fill(0);
      this.lamOog.fill(0);
      const sSub = this.ogen.map((o) => o.s);
      for (let it = 0; it < opt.iteraties; it++) {
        // The thread keeps its length.
        for (let i = 0; i + 1 < n; i++) {
          const wa = wInv[i]!; const wb = wInv[i + 1]!;
          if (wa + wb === 0) continue;
          const dx = x[DIM * (i + 1)]! - x[DIM * i]!; const dy = x[DIM * (i + 1) + 1]! - x[DIM * i + 1]!; const dz = x[DIM * (i + 1) + 2]! - x[DIM * i + 2]!;
          const len = Math.hypot(dx, dy, dz) || 1e-12;
          const C = len - l0;
          const dl = (-C - alphaSeg * lam[i]!) / (wa + wb + alphaSeg);
          lam[i] = lam[i]! + dl;
          const gx = dx / len; const gy = dy / len; const gz = dz / len;
          x[DIM * i] = x[DIM * i]! - wa * dl * gx; x[DIM * i + 1] = x[DIM * i + 1]! - wa * dl * gy; x[DIM * i + 2] = x[DIM * i + 2]! - wa * dl * gz;
          x[DIM * (i + 1)] = x[DIM * (i + 1)]! + wb * dl * gx; x[DIM * (i + 1) + 1] = x[DIM * (i + 1) + 1]! + wb * dl * gy; x[DIM * (i + 1) + 2] = x[DIM * (i + 1) + 2]! + wb * dl * gz;
        }
        // The eyelets, as one block: (W + S/dt²)·Δλ = −(C + S/dt²·λ), with C = point on the chain − node of the tissue.
        const M = new Float64Array(nt * nt);
        const rhs = new Float64Array(nt);
        const idx: { i: number; a: number; W: number }[] = [];
        for (const o of this.ogen) {
          o.s = Math.max(1, Math.min(n - 2 - 1e-9, o.s));
          const i = Math.floor(o.s); const a = o.s - i;
          const W = (1 - a) * (1 - a) * wInv[i]! + a * a * wInv[i + 1]!;
          idx.push({ i, a, W });
          const r = w.rust(o.k);
          for (let c = 0; c < DIM; c++) {
            const row = DIM * o.k + c;
            const p = (1 - a) * x[DIM * i + c]! + a * x[DIM * (i + 1) + c]!;
            let sl = 0;
            for (let col = 0; col < nt; col++) { const sv = this.Seff[row * nt + col]! / dt2; M[row * nt + col] = sv; sl += sv * this.lamOog[col]!; }
            M[row * nt + row] = M[row * nt + row]! + W;
            rhs[row] = -(p - r[c]! - this.offset[row]! + sl);
          }
        }
        if (luLosOp(M, rhs, nt)) {
          this.ogen.forEach((o, q) => {
            const { i, a } = idx[q]!;
            for (let c = 0; c < DIM; c++) {
              const d = rhs[DIM * o.k + c]!;
              this.lamOog[DIM * o.k + c] = this.lamOog[DIM * o.k + c]! + d;
              x[DIM * i + c] = x[DIM * i + c]! + wInv[i]! * (1 - a) * d;
              x[DIM * (i + 1) + c] = x[DIM * (i + 1) + c]! + wInv[i + 1]! * a * d;
            }
          });
        }
        // Friction: an eyelet holds a difference in tension up to the capstan limit plus its share of the drag.
        this.ogen.forEach((o, q) => {
          const { i } = idx[q]!;
          const t = this.segRichting(i);
          // Coulomb at the eyelet from its own normal force (the same multiplier, so both sides of the comparison come
          // from one solve): round a hole edge this is the capstan law of ronde 7 to first order in µβ.
          const lx = this.lamOog[DIM * o.k]!; const ly = this.lamOog[DIM * o.k + 1]!; const lz = this.lamOog[DIM * o.k + 2]!;
          const ft = (lx * t[0] + ly * t[1] + lz * t[2]) / dt2;
          const fn = Math.hypot(lx / dt2 - ft * t[0], ly / dt2 - ft * t[1], lz / dt2 - ft * t[2]);
          const mu = o.gat ? par.muGat : par.muKanaal;
          const D = par.sleep + par.sleepSnelheid * o.snelheid;
          const grensB = mu * fn + o.deelB * D;
          const grensA = mu * fn + o.deelA * D;
          let over = 0;
          if (-ft > grensB) over = ft + grensB; else if (ft > grensA) over = ft - grensA;
          if (over !== 0) {
            const { i: ii, a: aa } = idx[q]!;
            for (let c = 0; c < DIM; c++) {
              this.lamOog[DIM * o.k + c] = this.lamOog[DIM * o.k + c]! - over * dt2 * t[c]!;
              // Take back the part of the correction the eyelet cannot hold.
              x[DIM * ii + c] = x[DIM * ii + c]! - wInv[ii]! * (1 - aa) * over * dt2 * t[c]!;
              x[DIM * (ii + 1) + c] = x[DIM * (ii + 1) + c]! - wInv[ii + 1]! * aa * over * dt2 * t[c]!;
            }
            // Let the chain pass: the eyelet takes the place on the chain that lies where the tissue node is.
            const r = w.rust(o.k);
            const { a } = idx[q]!;
            let rt = 0;
            for (let c = 0; c < DIM; c++) {
              const row = DIM * o.k + c;
              let sl = 0;
              for (let col = 0; col < nt; col++) sl += (this.Seff[row * nt + col]! / dt2) * this.lamOog[col]!;
              rt += ((1 - a) * x[DIM * i + c]! + a * x[DIM * (i + 1) + c]! - r[c]! - this.offset[row]! + sl) * t[c]!;
            }
            // At most a fifth of a segment per iteration: a larger jump of the eyelet along the chain feeds itself.
            o.s -= Math.max(-SPRONG, Math.min(SPRONG, rt / l0));
            // The eyelets keep their order along the chain.
            const lo = q > 0 ? this.ogen[q - 1]!.s + MARGE : 1;
            const hi = q + 1 < this.ogen.length ? this.ogen[q + 1]!.s - MARGE : n - 2 - MARGE;
            o.s = Math.max(lo, Math.min(hi, o.s));
          }
        });
      }
      if (opt.oppervlak && this.uAll) {
        const eerste = this.ogen[0]!.s; const laatste = this.ogen[this.ogen.length - 1]!.s;
        for (let i = 0; i < n; i++) {
          if (wInv[i] === 0 || (i > eerste - 1 && i < laatste + 1)) continue;
          const hgt = w.hoogte(this.uAll, x[DIM * i]!, x[DIM * i + 2]!);
          if (x[DIM * i + 1]! < hgt) x[DIM * i + 1] = hgt;
        }
      }
      this.ogen.forEach((o, q) => { o.slip = (o.s - sSub[q]!) * l0; });
      if (ss === sub_) this.ogen.forEach((o, q) => { o.snelheid = (Math.abs(o.s - sStart[q]!) * l0) / h; });
      if (opt.snelheid) {
        const keep = Math.max(0, 1 - opt.demping * dt);
        for (let i = 0; i < DIM * n; i++) v[i] = ((x[i]! - xOud[i]!) / dt) * keep;
      }
      const T = Math.max(0, -lam[n - 2]! / dt2);
      Tsom += T; Tsom2 += T * T; Tlast = T;
    }
    // The tissue under the forces of the eyelets: the full answer with the wall contact, and from it the tangent and
    // the offset for the next step.
    const dtl = dt2;
    for (let i = 0; i < nt; i++) this.F[i] = -this.lamOog[i]! / dtl;
    const antw = w.antwoord(this.F);
    this.U = antw.U;
    const key = antw.actief.join(',');
    let S = this.tangentCache.get(key);
    if (!S) { S = w.tangent(antw.actief); if (this.tangentCache.size < 64) this.tangentCache.set(key, S); }
    this.Seff = S;
    for (let r = 0; r < nt; r++) {
      let s = 0;
      for (let c = 0; c < nt; c++) s += S[r * nt + c]! * this.F[c]!;
      this.offset[r] = antw.U[r]! - s;
    }
    if (opt.oppervlak) this.uAll = w.veld(this.F, antw.lamC);
    this.vorigA = this.handA; this.vorigB = this.handB;
    let rek = 0; let kin = 0;
    for (let i = 0; i + 1 < n; i++) {
      const len = Math.hypot(x[DIM * (i + 1)]! - x[DIM * i]!, x[DIM * (i + 1) + 1]! - x[DIM * i + 1]!, x[DIM * (i + 1) + 2]! - x[DIM * i + 2]!);
      rek = Math.max(rek, Math.abs(len - l0) / l0);
    }
    for (let i = 0; i < n; i++) if (wInv[i]! > 0) kin += (0.5 / wInv[i]!) * (v[DIM * i]! ** 2 + v[DIM * i + 1]! ** 2 + v[DIM * i + 2]! ** 2);
    const gem = Tsom / sub_;
    return {
      T: Tlast, Tgem: gem, Tspreiding: Math.sqrt(Math.max(0, Tsom2 / sub_ - gem * gem)),
      Toog: this.ogen.map((o) => Math.max(0, -lam[Math.min(n - 2, Math.floor(o.s) + 1)]! / dt2)),
      slip: this.ogen.map((o, q) => (o.s - sStart[q]!) * l0),
      rek, kinetisch: kin,
    };
  }

  /** Lowest point of the chain outside the stitch relative to the tissue surface (mm, negative: below it). */
  onderOppervlak(uAll: Float64Array): number {
    const eerste = this.ogen[0]!.s; const laatste = this.ogen[this.ogen.length - 1]!.s;
    let diepst = Infinity;
    for (let i = 0; i < this.n; i++) {
      if (i > eerste - 2 && i < laatste + 2) continue;
      const hgt = this.w.hoogte(uAll, this.x[DIM * i]!, this.x[DIM * i + 2]!);
      if (hgt === -Infinity) continue;
      diepst = Math.min(diepst, this.x[DIM * i + 1]! - hgt);
    }
    return diepst;
  }
}
