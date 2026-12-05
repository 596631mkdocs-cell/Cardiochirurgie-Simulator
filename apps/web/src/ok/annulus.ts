/**
 * OK task MA (round 8): stitches in the mitral annulus for a ring annuloplasty, after the procedure card
 * `claude/procedurekaart-mitralisannulus.md` (an interpretation of an adult MMCTS tutorial; placeholder).
 *
 * Model. The annulus lies in the plane y = 0, seen from the opened left atrium (the atrial floor around the valve is
 * flattened onto that plane; the real annulus is saddle-shaped). The hinge line of the leaflets is a D-shaped curve:
 * two half-ellipses with a common intercommissural axis along x, a flatter anterior half (+z) and a deeper posterior
 * half (−z). The anterolateral commissure lies at +x, the posteromedial at −x. A position on the annulus is the angle
 * u: 0° anterolateral commissure, 90° middle of the anterior annulus, 180° posteromedial commissure, 270° middle of
 * the posterior annulus. Under the surface lie four risk structures as tubes along the annulus, at a distance from the
 * hinge and in a direction below the surface given by the register.
 *
 * The needle and the tissue are the physics of round 7 (OrSim), with the needle turned and tilted to follow the
 * annulus. This layer adds the rule for a good bite (a band from the hinge per region), the risk structures, the
 * landmarks, the order of the stitches and the evaluation.
 */
import { defaultRegister } from '@dsim/parameters';
import type { ForcepsPose } from './forceps';
import { driveIdeal } from './holder';
import { withNeedle, type SimSetup } from './needles';
import { orParams } from './params';
import type { NeedlePose } from './holder';
import { cv, mixPose, needleFrame, needlePoint, OrSim, START_THETA, type NeedleFrame, type OrParams, type Stitch, type Vec3 } from './sim';

export interface MvParams {
  cc: number;
  slRatio: number;
  anteriorFraction: number;
  coaptationFraction: number;
  trigoneOffset: number;
  bandTrigone: number;
  bandPosterior: number;
  bandTolerance: number;
  landmarkTolerance: number;
  lcxMin: number;
  lcxFar: number;
  lcxEnd: number;
  lcxNear: number;
  lcxRadius: number;
  lcxAngle: number;
  csDist: number;
  csRadius: number;
  csAngle: number;
  csEnd: number;
  hisDist: number;
  hisRadius: number;
  hisAngle: number;
  hisSpan: number;
  aorticDist: number;
  aorticRadius: number;
  aorticAngle: number;
  aorticInset: number;
  margin: number;
  needleRadius: number;
  needleArc: number;
  posteriorStitches: number;
  tissueDepth: number;
}

export const MV_PARAM_IDS: Record<keyof MvParams, string> = {
  cc: 'mv.cc_mm',
  slRatio: 'mv.sl_ratio',
  anteriorFraction: 'mv.anterior_fraction',
  coaptationFraction: 'mv.coaptation_fraction',
  trigoneOffset: 'mv.trigone_offset_mm',
  bandTrigone: 'mv.band_trigone_mm',
  bandPosterior: 'mv.band_posterior_mm',
  bandTolerance: 'mv.band_tolerance_mm',
  landmarkTolerance: 'mv.landmark_tolerance_mm',
  lcxMin: 'mv.lcx_min_mm',
  lcxFar: 'mv.lcx_far_mm',
  lcxEnd: 'mv.lcx_end_deg',
  lcxNear: 'mv.lcx_near_deg',
  lcxRadius: 'mv.lcx_radius_mm',
  lcxAngle: 'mv.lcx_angle_deg',
  csDist: 'mv.cs_mm',
  csRadius: 'mv.cs_radius_mm',
  csAngle: 'mv.cs_angle_deg',
  csEnd: 'mv.cs_end_deg',
  hisDist: 'mv.his_mm',
  hisRadius: 'mv.his_radius_mm',
  hisAngle: 'mv.his_angle_deg',
  hisSpan: 'mv.his_span_deg',
  aorticDist: 'mv.aortic_mm',
  aorticRadius: 'mv.aortic_radius_mm',
  aorticAngle: 'mv.aortic_angle_deg',
  aorticInset: 'mv.aortic_inset_deg',
  margin: 'mv.margin_mm',
  needleRadius: 'mv.needle_radius_mm',
  needleArc: 'mv.needle_arc_deg',
  posteriorStitches: 'mv.posterior_stitches',
  tissueDepth: 'mv.tissue_depth_mm',
};

/** Annulus parameters from the register (adult practice annulus, all placeholders). */
export function mvParams(): MvParams {
  const reg = defaultRegister();
  const out = {} as MvParams;
  for (const [key, id] of Object.entries(MV_PARAM_IDS) as [keyof MvParams, string][]) {
    const e = reg.byId.get(id)?.[0];
    if (!e) throw new Error(`Parameter ontbreekt in het register: ${id}`);
    out[key] = e.value;
  }
  return out;
}

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;
const planar = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const nl = (x: number, d = 1) => x.toFixed(d).replace('.', ',');
/** A distance as the learner sees it (0,1 mm). */
const shown = (x: number) => Math.round(x * 10) / 10;
/** Angle along the annulus to [0, 360). */
const wrap = (u: number) => ((u % 360) + 360) % 360;

/** Step (°) of the numerical arc length along the annulus and of sampled curves. */
const ARC_STEP = 0.25;
const SAMPLE_STEP = 1;
/** A trigone zone reaches this fraction of the commissure–trigone distance on either side of the trigone. */
const TRIGONE_ZONE = 0.6;

export type Region = 'trigoon_rechts' | 'trigoon_links' | 'anterieur' | 'posterieur';
export const REGION_NL: Record<Region, string> = {
  trigoon_rechts: 'rechter trigonum',
  trigoon_links: 'linker trigonum',
  anterieur: 'anterieure annulus',
  posterieur: 'posterieure annulus',
};

export type LandmarkId = 'commissuur_al' | 'commissuur_pm' | 'trigoon_links' | 'trigoon_rechts' | 'midden_anterieur' | 'midden_posterieur';
export const LANDMARK_ORDER: LandmarkId[] = ['commissuur_al', 'commissuur_pm', 'trigoon_rechts', 'trigoon_links', 'midden_anterieur', 'midden_posterieur'];
export const LANDMARK_NL: Record<LandmarkId, string> = {
  commissuur_al: 'de anterolaterale commissuur',
  commissuur_pm: 'de posteromediale commissuur',
  trigoon_rechts: 'het rechter trigonum',
  trigoon_links: 'het linker trigonum',
  midden_anterieur: 'het midden van het anterieure blad',
  midden_posterieur: 'het midden van het posterieure blad',
};

export type RiskId = 'lcx' | 'cs' | 'his' | 'aorta';
export const RISK_ORDER: RiskId[] = ['lcx', 'cs', 'his', 'aorta'];
export const RISK_NL: Record<RiskId, string> = {
  lcx: 'circumflexa',
  cs: 'sinus coronarius',
  his: 'geleidingsweefsel (bundel van His)',
  aorta: 'aortaklep (linker en non-coronaire cusp)',
};
/** The same names with their article, for running text. */
export const RISK_DE_NL: Record<RiskId, string> = {
  lcx: 'de circumflexa',
  cs: 'de sinus coronarius',
  his: 'het geleidingsweefsel (bundel van His)',
  aorta: 'de aortaklep (linker en non-coronaire cusp)',
};
/** Consequence in the model, after the procedure card (§5); the link to the IC follows later (after M7). */
export const RISK_CONSEQUENCE: Record<RiskId, string> = {
  lcx: 'ischemie van de laterale wand en ritmestoornissen',
  cs: 'bloeding',
  his: 'AV-blok (vergelijk IC-casus K6)',
  aorta: 'aortaklepinsufficiëntie',
};

export interface RiskStructure {
  id: RiskId;
  radius: number;
  /** Centre line below the surface. */
  line: Vec3[];
}

/** The hinge line of the annulus, its landmarks and the risk structures below it. */
export class Annulus {
  readonly mv: MvParams;
  readonly a: number;
  readonly bAnt: number;
  readonly bPost: number;
  /** Parameters of the trigones (°). */
  readonly uLT: number;
  readonly uRT: number;
  /** Where the leaflets meet, on the centre line (z), and the landmarks. */
  readonly zCoapt: number;
  readonly landmarks: Record<LandmarkId, Vec3>;
  readonly risks: RiskStructure[];

  constructor(mv: MvParams) {
    this.mv = mv;
    this.a = mv.cc / 2;
    const sl = mv.slRatio * mv.cc;
    this.bAnt = mv.anteriorFraction * sl;
    this.bPost = (1 - mv.anteriorFraction) * sl;
    this.uLT = this.uAtArc(0, mv.trigoneOffset, 1);
    this.uRT = this.uAtArc(180, mv.trigoneOffset, -1);
    this.zCoapt = -mv.coaptationFraction * this.bPost;
    this.landmarks = {
      commissuur_al: this.point(0),
      commissuur_pm: this.point(180),
      trigoon_links: this.point(this.uLT),
      trigoon_rechts: this.point(this.uRT),
      midden_anterieur: [0, 0, (this.bAnt + this.zCoapt) / 2],
      midden_posterieur: [0, 0, (-this.bPost + this.zCoapt) / 2],
    };
    this.risks = this.buildRisks();
  }

  private b(u: number): number {
    return Math.sin(rad(u)) >= 0 ? this.bAnt : this.bPost;
  }

  /** Point on the hinge line at u (degrees). */
  point(u: number): Vec3 {
    const r = rad(u);
    return [this.a * Math.cos(r), 0, this.b(u) * Math.sin(r)];
  }

  /** Unit tangent in the direction of increasing u. */
  tangent(u: number): Vec3 {
    const r = rad(u);
    const t: Vec3 = [-this.a * Math.sin(r), 0, this.b(u) * Math.cos(r)];
    const n = Math.hypot(t[0], t[2]) || 1;
    return [t[0] / n, 0, t[2] / n];
  }

  /** Unit normal in the plane, pointing outward (away from the orifice, into the atrial wall). */
  normal(u: number): Vec3 {
    const r = rad(u);
    const n: Vec3 = [this.b(u) * Math.cos(r), 0, this.a * Math.sin(r)];
    const l = Math.hypot(n[0], n[2]) || 1;
    return [n[0] / l, 0, n[2] / l];
  }

  /** Arc length along the hinge line from u0 to u1, going in the direction of increasing u (mm). */
  arcLength(u0: number, u1: number): number {
    const span = wrap(u1 - u0);
    let s = 0;
    let prev = this.point(u0);
    for (let d = ARC_STEP; d <= span + 1e-9; d += ARC_STEP) {
      const q = this.point(u0 + d);
      s += planar(q, prev);
      prev = q;
    }
    return s;
  }

  /** The angle reached by going an arc length s from u0, in direction dir (+1 increasing u, −1 decreasing). */
  uAtArc(u0: number, s: number, dir: 1 | -1): number {
    let acc = 0;
    let u = u0;
    let prev = this.point(u);
    while (acc < s) {
      const next = u + dir * ARC_STEP;
      const q = this.point(next);
      acc += planar(q, prev);
      prev = q;
      u = next;
    }
    return wrap(u);
  }

  /** Nearest point of the hinge line to q: its angle, the signed distance in the plane (outward +) and the depth. */
  nearest(q: Vec3): { u: number; r: number; depth: number } {
    let best = 0;
    let bd = Infinity;
    for (let u = 0; u < 360; u += SAMPLE_STEP) {
      const d = planar(q, this.point(u));
      if (d < bd) {
        bd = d;
        best = u;
      }
    }
    // Refine within one sample step on either side.
    let lo = best - SAMPLE_STEP;
    let hi = best + SAMPLE_STEP;
    for (let i = 0; i < 40; i++) {
      const m1 = lo + (hi - lo) / 3;
      const m2 = hi - (hi - lo) / 3;
      if (planar(q, this.point(m1)) < planar(q, this.point(m2))) hi = m2;
      else lo = m1;
    }
    const u = wrap((lo + hi) / 2);
    const p = this.point(u);
    const n = this.normal(u);
    return { u, r: (q[0] - p[0]) * n[0] + (q[2] - p[2]) * n[2], depth: -q[1] };
  }

  /** Region of a position on the annulus. */
  region(u: number): Region {
    const zone = TRIGONE_ZONE * this.mv.trigoneOffset;
    const near = (ut: number) => Math.min(this.arcLength(Math.min(u, ut), Math.max(u, ut)), this.arcLength(Math.max(u, ut), Math.min(u, ut)));
    if (near(this.uRT) <= zone) return 'trigoon_rechts';
    if (near(this.uLT) <= zone) return 'trigoon_links';
    return wrap(u) <= 180 ? 'anterieur' : 'posterieur';
  }

  /** Band from the hinge for an entry at u: 1 mm on the anterior side and by the commissures, 2 mm posteriorly. */
  band(u: number): number {
    const w = wrap(u);
    if (w <= 180) return this.mv.bandTrigone;
    const fromAL = this.arcLength(w, 360);
    const fromPM = this.arcLength(180, w);
    return Math.min(fromAL, fromPM) <= this.mv.trigoneOffset ? this.mv.bandTrigone : this.mv.bandPosterior;
  }

  /** Why the band at u is what it is, for the learner. */
  bandReason(u: number): string {
    const w = wrap(u);
    if (w <= 180) return 'anterieur en bij de trigona';
    const off = nl(this.mv.trigoneOffset, 0);
    if (this.arcLength(w, 360) <= this.mv.trigoneOffset) return `binnen ${off} mm van de anterolaterale commissuur`;
    if (this.arcLength(180, w) <= this.mv.trigoneOffset) return `binnen ${off} mm van de posteromediale commissuur`;
    return 'posterieur';
  }

  /** How far a posterior position lies from the anterolateral commissure, going counterclockwise (°). */
  posteriorAngle(u: number): number {
    return wrap(360 - u);
  }

  /** Centre line of a structure at distance d(u) from the hinge, in direction angle below the surface. */
  private tube(from: number, to: number, d: (u: number) => number, angleDeg: number, radius: number): Vec3[] {
    const line: Vec3[] = [];
    const span = to - from;
    const n = Math.max(1, Math.ceil(Math.abs(span) / SAMPLE_STEP));
    const al = rad(angleDeg);
    for (let i = 0; i <= n; i++) {
      const u = from + (span * i) / n;
      const p = this.point(u);
      const nn = this.normal(u);
      const k = d(u) + radius;
      line.push([p[0] + k * Math.cos(al) * nn[0], -k * Math.sin(al), p[2] + k * Math.cos(al) * nn[2]]);
    }
    return line;
  }

  private buildRisks(): RiskStructure[] {
    const mv = this.mv;
    // Circumflex: close by the left trigone and the anterolateral commissure, then bending away along the posterior
    // annulus (w = degrees from the anterolateral commissure going posterior).
    const lcx = this.tube(this.uLT + mv.lcxNear, -mv.lcxEnd, (u) => {
      const w = -u;
      if (w <= mv.lcxNear) return mv.lcxMin;
      return mv.lcxMin + ((mv.lcxFar - mv.lcxMin) * (w - mv.lcxNear)) / Math.max(1, mv.lcxEnd - mv.lcxNear);
    }, mv.lcxAngle, mv.lcxRadius);
    // Coronary sinus: along the posterior annulus, on the atrial side.
    const cs = this.tube(-mv.csEnd, -(180 - mv.csEnd), () => mv.csDist, mv.csAngle, mv.csRadius);
    // Conduction tissue: on either side of the right trigone.
    const his = this.tube(this.uRT - mv.hisSpan, this.uRT + mv.hisSpan, () => mv.hisDist, mv.hisAngle, mv.hisRadius);
    // Aortic valve: under the anterior annulus, between the trigones.
    const aorta = this.tube(this.uLT + mv.aorticInset, this.uRT - mv.aorticInset, () => mv.aorticDist, mv.aorticAngle, mv.aorticRadius);
    return [
      { id: 'lcx', radius: mv.lcxRadius, line: lcx },
      { id: 'cs', radius: mv.csRadius, line: cs },
      { id: 'his', radius: mv.hisRadius, line: his },
      { id: 'aorta', radius: mv.aorticRadius, line: aorta },
    ];
  }

  /** Clearance of a point from a structure: distance to its centre line minus its radius (negative = inside). */
  clearance(q: Vec3, risk: RiskStructure): number {
    let best = Infinity;
    for (let i = 1; i < risk.line.length; i++) best = Math.min(best, segmentDistance(q, risk.line[i - 1] as Vec3, risk.line[i] as Vec3));
    return best - risk.radius;
  }

  /** Smallest distance from a point on the hinge line at u to the wall of a structure (for checks and display). */
  hingeClearance(u: number, id: RiskId): number {
    return this.clearance(this.point(u), this.risks.find((r) => r.id === id) as RiskStructure);
  }
}

function midpoint(a: Vec3, b: Vec3): Vec3 {
  return [(a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2];
}

function segmentDistance(p: Vec3, a: Vec3, b: Vec3): number {
  const ab: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const l2 = ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2];
  const f = l2 > 0 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1] + (p[2] - a[2]) * ab[2]) / l2)) : 0;
  return Math.hypot(p[0] - (a[0] + ab[0] * f), p[1] - (a[1] + ab[1] * f), p[2] - (a[2] + ab[2] * f));
}

/** One stitch in the annulus as evaluated. */
export interface MvStitch {
  k: number;
  t: number;
  /** Position of the stitch: the middle of the bite on the annulus (°), and where it went in. */
  u: number;
  uEntry: number;
  region: Region;
  band: number;
  /** Distance of entry and exit from the hinge (outward +, mm). */
  rEntry: number;
  rExit: number;
  depth: number;
  /** How far the deepest point of the bite lies inward of the entry (toward the ventricle, mm; negative = outward). */
  inward: number;
  /** Length of the bite along the annulus (mm). */
  bite: number;
  clearance: Record<RiskId, number>;
  hits: RiskId[];
  tight: RiskId[];
}

export interface LandmarkAnswer {
  id: LandmarkId;
  at: Vec3 | null;
  error: number | null;
  ok: boolean;
}

/** Fault names of the band rule, with a reader's label. */
export const MV_FAULT_NL: Record<string, string> = {
  in_blad: 'insteek in het blad',
  te_dicht: 'insteek te dicht bij de aanhechting',
  te_ver: 'insteek te ver de atriumwand in',
  uitsteek_in_blad: 'uitsteek in het blad',
  uitsteek_te_ver: 'uitsteek te ver de atriumwand in',
  te_oppervlakkig: 'hap te oppervlakkig',
};

/** OrParams for the annulus: the tissue of round 7 (the practice pad) with the annulus needle and the depth below. */
export function mvOrParams(mv: MvParams, base: OrParams = orParams()): OrParams {
  return { ...base, needleRadius: mv.needleRadius, needleArc: mv.needleArc, thickness: mv.tissueDepth, t1Stitches: 2 + mv.posteriorStitches };
}

/** Where a fresh needle waits: this far above the surface, over the middle of the valve (scene layout, mm). */
const WAIT_ABOVE = 6;
const WAIT_Z = -2;
export function freshAnnulusNeedle(mv: MvParams, radius = mv.needleRadius) {
  return { c: [0, radius + WAIT_ABOVE, WAIT_Z] as Vec3, theta: START_THETA, yaw: 0, roll: 0 };
}

/** Points along the needle body, for the risk check. */
const BODY_SAMPLES = 24;
/**
 * Review R11.1 (tegenlezing T3): the way of the needle within one physics step is judged every so far (mm, a bound on
 * the move of any point of the needle: how far its centre moves plus its radius times how far it turns), in at most this
 * many parts. Numerical: the free distance to a structure changes at most as fast as the needle moves, so it is known to
 * within half this length.
 */
const SWEEP_MM = 0.25;
const SWEEP_MAX = 96;
/** Two steps over the same way are divided into the same number of parts, also when rounding makes one a hair longer. */
const SWEEP_EPS = 1e-6;

/** The task: landmarks first, then the row of stitches; the physics is an OrSim with the annulus rule. */
export class AnnulusTask {
  readonly mv: MvParams;
  readonly annulus: Annulus;
  readonly sim: OrSim;
  stage: 'landmarks' | 'steken' | 'klaar' = 'landmarks';
  landmarkIdx = 0;
  answers: LandmarkAnswer[] = [];
  stitches: MvStitch[] = [];
  /** Every contact with a risk structure, also during bites that did not count. */
  hits: { t: number; risk: RiskId; attempt: number; counted: boolean }[] = [];
  private attempt = 0;
  private wasIn = false;
  /** The needle after the last physics step, and that step's moment: the start of the way of the next one. */
  private lastNeedle: NeedlePose | null = null;
  private lastResets = 0;
  private lastMoved = 0;
  private pass = this.freshPass();
  /** The track of the current bite, kept because the physics clears it when a stitch is done. */
  private lastTrack: Vec3[] = [];

  /** Round 9: the needle from the set and the needle holder (null: the practice needle of round 8, no holder). */
  readonly setup: SimSetup | null;

  /**
   * The task with the annulus of `mv`. Round 9: with a setup the needle comes from the set (its size, point and suture)
   * and the needle holder holds it; `exact` gives the physics parameters as they are (for a replay or an export).
   */
  constructor(mv: MvParams = mvParams(), base?: OrParams, noiseFloorS?: number, setup?: SimSetup | null, exact?: OrParams) {
    this.mv = mv;
    this.annulus = new Annulus(mv);
    this.setup = setup ?? null;
    let p = exact ?? mvOrParams(mv, base);
    if (setup && !exact) p = withNeedle(p, setup.needle);
    const radius = p.needleRadius;
    this.sim = new OrSim(noiseFloorS === undefined ? p : { ...p, noiseFloorS }, 'MA', 4242, {
      rule: (s, exit, track) => this.rule(s, exit, track),
      fresh: () => freshAnnulusNeedle(mv, radius),
      stitchesToFinish: 2 + mv.posteriorStitches,
      afterStep: () => this.afterStep(),
      ...(setup ? { needle: setup.needle, holder: setup.holder, ...(setup.forceps ? { forceps: setup.forceps } : {}) } : {}),
    });
  }

  private freshPass() {
    return { min: { lcx: Infinity, cs: Infinity, his: Infinity, aorta: Infinity } as Record<RiskId, number>, hit: new Set<RiskId>() };
  }

  /** The landmark the learner is asked to point out now, or null when done. */
  get currentLandmark(): LandmarkId | null {
    return this.stage === 'landmarks' ? (LANDMARK_ORDER[this.landmarkIdx] ?? null) : null;
  }

  /** Point out the current landmark at a surface point. */
  markLandmark(at: Vec3): LandmarkAnswer | null {
    const id = this.currentLandmark;
    if (!id) return null;
    this.sim.recordInput({ k: 'mark', at: [at[0], at[1], at[2]] });
    const error = planar(at, this.annulus.landmarks[id]);
    const ans: LandmarkAnswer = { id, at: [at[0], 0, at[2]], error, ok: error <= this.mv.landmarkTolerance };
    this.answers.push(ans);
    this.sim.logEvent('landmark', `${ans.ok ? 'Goed' : 'Niet goed'}: ${LANDMARK_NL[id]}, aangewezen op ${nl(error, 1)} mm van de echte plek (tolerantie ${nl(this.mv.landmarkTolerance, 1)} mm).`);
    this.landmarkIdx++;
    if (this.landmarkIdx >= LANDMARK_ORDER.length) this.stage = 'steken';
    return ans;
  }

  /** Go on to the stitches without (the rest of) the landmarks; the skipped ones count as not done. */
  skipLandmarks() {
    if (this.stage === 'landmarks') this.sim.recordInput({ k: 'skip' });
    while (this.stage === 'landmarks') {
      const id = this.currentLandmark as LandmarkId;
      this.answers.push({ id, at: null, error: null, ok: false });
      this.landmarkIdx++;
      if (this.landmarkIdx >= LANDMARK_ORDER.length) this.stage = 'steken';
    }
  }

  /**
   * The band rule for a bite that came out: in- and exit within the band from the hinge, deep enough. Distances are
   * judged at the precision they are shown with (0,1 mm), so that "2,0 mm" never fails a band of 1 ± 1 mm.
   */
  private rule(s: Stitch, exit: Vec3, _track: Vec3[]): { fault: string; text: string } | null {
    const an = this.annulus;
    const e = an.nearest(s.entry);
    const x = an.nearest(exit);
    const er = shown(e.r);
    const xr = shown(x.r);
    const band = an.band(e.u);
    const tol = this.mv.bandTolerance;
    const bandText = `band ${nl(band, 0)} ± ${nl(tol, 0)} mm: ${an.bandReason(e.u)}`;
    if (er < 0) return { fault: 'in_blad', text: `Geen steek: de insteek ligt ${nl(-er, 1)} mm in het blad (${bandText}).` };
    if (er < band - tol) return { fault: 'te_dicht', text: `Geen steek: de insteek ligt ${nl(er, 1)} mm van de aanhechting, te dicht erbij (${bandText}).` };
    if (er > band + tol) return { fault: 'te_ver', text: `Geen steek: de insteek ligt ${nl(er, 1)} mm van de aanhechting, te ver de atriumwand in (${bandText}).` };
    if (xr < 0) return { fault: 'uitsteek_in_blad', text: `Geen steek: de uitsteek ligt ${nl(-xr, 1)} mm in het blad.` };
    if (xr > band + tol) return { fault: 'uitsteek_te_ver', text: `Geen steek: de uitsteek ligt ${nl(xr, 1)} mm van de aanhechting, te ver de atriumwand in (${bandText}).` };
    if (s.depth < this.sim.p.minDepth) return { fault: 'te_oppervlakkig', text: `Geen steek: de hap is ${nl(s.depth, 1)} mm diep, minstens ${nl(this.sim.p.minDepth, 1)} mm.` };
    return null;
  }

  /**
   * Advance the physics; the needle is checked against the risk structures after every physics step (`afterStep`).
   * Round 10.1: with the pose of the forceps.
   */
  update(dt: number, c: Vec3, theta: number, yaw = 0, roll = 0, f?: ForcepsPose) {
    if (this.stage !== 'steken') return;
    const sim = this.sim;
    if (sim.current) this.lastTrack = sim.trackPoints();
    sim.update(dt, c, theta, yaw, roll, f);
    this.sync();
  }

  /**
   * Review R11.1 (B2): after each physics step. A frame can hold up to twelve steps; a needle that passes through a
   * structure and on within one frame was judged only where the frame ended. Every step in which the needle is in the
   * tissue is judged now, from the step of the entry up to the last one before it is out, at the moment of that step.
   */
  private afterStep() {
    const sim = this.sim;
    const now = sim.pose();
    const inNow = sim.inTissue;
    if (inNow && !this.wasIn && !sim.current?.exit) {
      // A new pass into the tissue.
      this.attempt++;
      this.pass = this.freshPass();
    }
    // The way of this step, from where the needle was after the last one. A needle the simulation placed itself (a fresh
    // needle, or back onto its track) did not travel the way in between: only where it is now is judged.
    const jumped = sim.resets !== this.lastResets || sim.moved !== this.lastMoved;
    // The way the needle went in this step, with the moments of the hand (second tegenlezing): a hand that held still and
    // then moved, or went there and back within the step, is judged where and when it was.
    if (inNow || (this.wasIn && !jumped)) this.checkRisks(jumped || !this.lastNeedle ? [{ t: sim.t, pose: now }] : sim.stepPath);
    this.lastNeedle = now;
    this.lastResets = sim.resets;
    this.lastMoved = sim.moved;
    this.wasIn = inNow;
    // A stitch completed in this step is recorded with the pass it belongs to, before a later step starts a new one.
    this.sync();
    if (sim.current) this.lastTrack = sim.trackPoints();
  }

  /** Smallest clearance to each structure in the current or last pass through the tissue (for a bite that did not count). */
  passClearance(): Record<RiskId, number> {
    return { ...this.pass.min };
  }

  /** Record the stitches the physics completed since the last call. */
  private sync() {
    const sim = this.sim;
    while (this.stitches.length < sim.stitches.length) this.record(sim.stitches[this.stitches.length] as Stitch);
    if (sim.done) this.stage = 'klaar';
  }

  /** Round 9: let go of the needle (it stays in the tissue). */
  release(): boolean {
    const ok = this.sim.release();
    this.sync();
    return ok;
  }

  /** Round 9: grasp or load the needle at `at` (from the swage to the tip) with the jaws at `angle`. */
  grasp(at: number, angle: number): boolean {
    const ok = this.sim.grasp(at, angle);
    this.sync();
    return ok;
  }

  /** The shortcut after the exit (spacebar): the ideal pull-through; the stitch is evaluated here. */
  pullThrough(): boolean {
    const sim = this.sim;
    if (sim.current) this.lastTrack = sim.trackPoints();
    const ok = sim.pullThrough();
    this.sync();
    return ok;
  }

  /**
   * The needle against the risk structures along its way in one physics step (review R11.1, B2, tegenlezing T3 and the
   * second tegenlezing): the poses of the hand from the last step to this one, each with its moment. The way is walked in
   * equal parts of at most `SWEEP_MM`, counted along the whole way, so that the same motion is judged at the same places
   * however the frames cut it up. Only what is under the surface counts. A hit is logged at the moment the hand was there.
   */
  private checkRisks(way: { t: number; pose: NeedlePose }[]) {
    const sim = this.sim;
    const p = sim.p;
    const points = (q: NeedlePose): Vec3[] => {
      const frame = needleFrame(q.yaw, q.roll);
      const out: Vec3[] = [];
      for (let i = 0; i <= BODY_SAMPLES; i++) out.push(needlePoint(q.c, p.needleRadius, q.theta - (p.needleArc * i) / BODY_SAMPLES, frame));
      return out;
    };
    // How far the needle can have moved between two poses: its centre, plus its radius times every turn.
    const span = (a: NeedlePose, b: NeedlePose) => Math.hypot(b.c[0] - a.c[0], b.c[1] - a.c[1], b.c[2] - a.c[2])
      + p.needleRadius * rad(Math.abs(b.theta - a.theta) + Math.abs(b.yaw - a.yaw) + Math.abs(b.roll - a.roll));
    const upTo = [0];
    for (let i = 1; i < way.length; i++) upTo.push((upTo[i - 1] as number) + span((way[i - 1] as { pose: NeedlePose }).pose, (way[i] as { pose: NeedlePose }).pose));
    const total = upTo[upTo.length - 1] as number;
    const parts = Math.max(1, Math.min(SWEEP_MAX, Math.ceil(total / SWEEP_MM - SWEEP_EPS)));
    const last = way[way.length - 1] as { t: number; pose: NeedlePose };
    let seg = 1;
    for (let k = 1; k <= parts; k++) {
      let at = last;
      if (k < parts) {
        const far = (total * k) / parts;
        while (seg < way.length - 1 && (upTo[seg] as number) < far) seg++;
        const a = way[seg - 1] as { t: number; pose: NeedlePose };
        const b = way[seg] as { t: number; pose: NeedlePose };
        const len = (upTo[seg] as number) - (upTo[seg - 1] as number);
        const f = len > 0 ? (far - (upTo[seg - 1] as number)) / len : 1;
        at = { t: a.t + (b.t - a.t) * f, pose: mixPose(a.pose, b.pose, f) };
      }
      for (const q of points(at.pose)) {
        if (q[1] >= 0) continue;
        for (const risk of this.annulus.risks) {
          const d = this.annulus.clearance(q, risk);
          if (d < this.pass.min[risk.id]) this.pass.min[risk.id] = d;
          if (d < 0 && !this.pass.hit.has(risk.id)) {
            this.pass.hit.add(risk.id);
            this.hits.push({ t: at.t, risk: risk.id, attempt: this.attempt, counted: false });
            sim.logEvent('risico', `De naald gaat door ${RISK_DE_NL[risk.id]}: ${RISK_CONSEQUENCE[risk.id]}. Dit gevolg blijft, ook als de steek wordt teruggetrokken.`, at.t);
          }
        }
      }
    }
  }

  private record(s: Stitch) {
    const an = this.annulus;
    const e = an.nearest(s.entry);
    const x = an.nearest(s.exit as Vec3);
    const m = an.nearest(midpoint(s.entry, s.exit as Vec3));
    const track = this.lastTrack;
    let deepest = s.entry;
    for (const q of track) if (q[1] < deepest[1]) deepest = q;
    const d = an.nearest(deepest);
    const span = Math.min(an.arcLength(Math.min(e.u, x.u), Math.max(e.u, x.u)), an.arcLength(Math.max(e.u, x.u), Math.min(e.u, x.u)));
    const hits = RISK_ORDER.filter((id) => this.pass.hit.has(id));
    for (const h of this.hits) if (h.attempt === this.attempt) h.counted = true;
    this.stitches.push({
      k: this.stitches.length, t: this.sim.t, u: m.u, uEntry: e.u, region: an.region(m.u), band: an.band(e.u), rEntry: e.r, rExit: x.r, depth: s.depth,
      inward: e.r - d.r, bite: span, clearance: { ...this.pass.min }, hits,
      // Judged at the precision shown (0,1 mm), like the band: "1,0 mm" is not tight with a margin of 1 mm.
      tight: RISK_ORDER.filter((id) => !hits.includes(id) && shown(this.pass.min[id]) < this.mv.margin),
    });
    this.wasIn = false;
  }

  /** End the task (the learner says the row is done, or the planned number of stitches is reached). */
  finish() {
    this.skipLandmarks();
    this.stage = 'klaar';
    this.sim.finish();
  }

  /**
   * Deviations from the order of the procedure card: first the right trigone, then the left, then the posterior
   * annulus in one direction (counterclockwise, from the anterolateral side).
   */
  orderDeviations(): number {
    return this.orderFlags().filter((f) => f !== null).length;
  }

  /** Per stitch: null when it follows the order of the procedure card, otherwise what deviates. */
  orderFlags(): (string | null)[] {
    const s = this.stitches;
    return s.map((cur, i) => {
      if (i === 0) return cur.region === 'trigoon_rechts' ? null : 'de eerste steek hoort bij het rechter trigonum';
      if (i === 1) return cur.region === 'trigoon_links' ? null : 'de tweede steek hoort bij het linker trigonum';
      if (cur.region !== 'posterieur') return 'na de trigona volgt de posterieure annulus';
      const prev = s.slice(2, i).reverse().find((q) => q.region === 'posterieur');
      if (prev && this.annulus.posteriorAngle(cur.u) < this.annulus.posteriorAngle(prev.u)) return 'terug tegen de richting van de rij (tegen de klok in)';
      return null;
    });
  }

  /** Arc lengths between consecutive posterior stitches (mm). */
  spacing(): number[] {
    const post = this.stitches.filter((q) => q.region === 'posterieur').map((q) => q.u);
    const out: number[] = [];
    for (let i = 1; i < post.length; i++) {
      const a = post[i - 1] as number;
      const b = post[i] as number;
      out.push(Math.min(this.annulus.arcLength(Math.min(a, b), Math.max(a, b)), this.annulus.arcLength(Math.max(a, b), Math.min(a, b))));
    }
    return out;
  }

  metrics() {
    const base = Object.fromEntries(this.sim.metrics().map((m) => [m.id, m]));
    const sp = this.spacing();
    const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
    const okMarks = this.answers.filter((a) => a.ok).length;
    const errs = this.answers.map((a) => a.error).filter((x): x is number => x !== null);
    const faultCount = Object.values(this.sim.faults).reduce((a, b) => a + b, 0);
    const counted = this.hits.filter((h) => h.counted).length;
    return [
      base.tijd,
      { id: 'landmarks', label: 'Landmarks goed aangewezen', value: okMarks, unit: 'n', target: `${LANDMARK_ORDER.length} van ${LANDMARK_ORDER.length}`, note: errs.length ? `gemiddeld ${nl(mean(errs) as number, 1)} mm van de echte plek` : 'overgeslagen' },
      { id: 'steken', label: 'Steken in de annulus', value: this.stitches.length, unit: 'n', target: `${2 + this.mv.posteriorStitches} (2 trigona en ${this.mv.posteriorStitches} posterieur)` },
      { id: 'buiten_band', label: 'Happen buiten de band (geen steek)', value: faultCount, unit: 'n', target: '0', note: Object.entries(this.sim.faults).map(([k, v]) => `${MV_FAULT_NL[k] ?? k} ${v}`).join(' · ') || undefined },
      { id: 'risico', label: 'Risicostructuur geraakt', value: this.hits.length, unit: 'n', target: '0', note: this.hits.length ? `${counted} in een steek die telde, ${this.hits.length - counted} in een hap die niet telde` : undefined },
      { id: 'krap', label: 'Steken krap langs een risicostructuur', value: this.stitches.filter((q) => q.tight.length > 0).length, unit: 'n', target: '0', note: `krap: dichter dan ${nl(this.mv.margin, 1)} mm` },
      { id: 'volgorde', label: 'Afwijkingen van de volgorde', value: this.orderDeviations(), unit: 'n', target: '0', note: 'eerst het rechter trigonum, dan het linker, dan posterieur tegen de klok in' },
      { id: 'steekafstand', label: 'Steekafstand posterieur (langs de annulus)', value: mean(sp), unit: 'mm', target: 'gelijkmatig', note: sp.length > 1 ? `variatiecoëfficiënt ${nl(cv(sp), 0)} %` : undefined },
      base.piekkracht,
      base.belasting_bronnen,
      ...this.sim.needleMetrics(),
      this.needleFaults(),
      ...this.sim.forcepsMetrics(),
    ].filter((m): m is NonNullable<typeof m> => !!m);
  }

  /** The needle faults of the physics, named for the annulus (the band faults are counted above). */
  private needleFaults() {
    const sim = this.sim;
    const e = sim.errors;
    const r9 = !!sim.opts.holder;
    return {
      id: 'fouten', label: `Fouten met de naald (scheuren, teruggetrokken, te diep, schachtcontact, draad doorgesneden${r9 ? ', naaldvoerder in het weefsel, draad gebroken' : ''})`,
      value: sim.tears + e.zelfde_gat + e.te_diep + e.schacht + sim.cutThroughs + sim.jawFaults + sim.threadBreaks + sim.buried + sim.unreachable, unit: 'n', target: '0',
      note: `scheuren ${sim.tears} · teruggetrokken ${e.zelfde_gat} · te diep (meer dan ${nl(sim.p.thickness, 0)} mm) ${e.te_diep} · schacht ${e.schacht} · draad doorgesneden ${sim.cutThroughs} (steek verloren ${e.doorgesneden})${r9 ? ` · naaldvoerder in het weefsel ${sim.jawFaults} · draad gebroken ${sim.threadBreaks} · naald in het weefsel verdwenen ${sim.buried} · naald niet meer te pakken ${sim.unreachable}` : ''} · weggegleden zonder te prikken ${sim.skids} (telt niet als fout)`,
    };
  }
}

/** The degrees of the posterior annulus and the angle helpers, exported for tests and the view. */
export const ANNULUS_HELPERS = { wrap, deg };

/**
 * Clock position of a point of the annulus in the scene, as the learner sees it: anterior at 12, the anterolateral
 * commissure at 9 and the posteromedial at 3 (screen-right is −x, screen-up is +z).
 */
export function clockHour(an: Annulus, u: number): number {
  const p = an.point(u);
  const a = wrap(deg(Math.atan2(-p[0], p[2])));
  const HOURS = 12;
  const h = Math.round(a / (360 / HOURS)) % HOURS;
  return h === 0 ? HOURS : h;
}

/** Where the needle stands relative to the annulus, for the readout while placing a stitch. */
export interface NeedleRelation {
  /** Above which part of the annulus the tip is: position, region, distance from the hinge (outward +) and the band. */
  u: number;
  region: Region;
  r: number;
  band: number;
  /** Angle between the needle plane and the annulus at the needle (0° = along the annulus). */
  misalign: number;
  /** The tip travels clockwise in the view (from the anterolateral side over anterior to the posteromedial side). */
  clockwise: boolean;
  /** Tilt of the bottom of the bite: positive outward (towards the atrioventricular groove), negative towards the
   * ventricle (°). */
  tiltOut: number;
}

export function needleRelation(an: Annulus, c: Vec3, tip: Vec3, f: NeedleFrame): NeedleRelation {
  const nt = an.nearest([tip[0], 0, tip[2]]);
  const nc = an.nearest([c[0], 0, c[2]]);
  const T = an.tangent(nc.u);
  const N = an.normal(nc.u);
  const along = f.e1[0] * T[0] + f.e1[2] * T[2];
  const out = -(f.e2[0] * N[0] + f.e2[2] * N[2]);
  return {
    u: nt.u, region: an.region(nt.u), r: nt.r, band: an.band(nt.u),
    misalign: deg(Math.acos(Math.min(1, Math.abs(along)))), clockwise: along > 0, tiltOut: deg(Math.asin(Math.max(-1, Math.min(1, out)))),
  };
}

/** The yaw that lays the needle plane along the annulus at the needle; again when it already lies along: the other way. */
export function alignYaw(an: Annulus, c: Vec3, yaw: number): { yaw: number; flipped: boolean } {
  const T = an.tangent(an.nearest([c[0], 0, c[2]]).u);
  const along = deg(Math.atan2(T[0], T[2]));
  const diff = (a: number, b: number) => ((((b - a) % 360) + 540) % 360) - 180;
  const d1 = diff(yaw, along);
  const d2 = diff(yaw, along + 180);
  let d = Math.abs(d1) <= Math.abs(d2) ? d1 : d2;
  const ALIGNED = 1;
  const flipped = Math.abs(d) < ALIGNED;
  if (flipped) d = Math.abs(d1) <= Math.abs(d2) ? d2 : d1;
  return { yaw: yaw + d, flipped };
}

/** How a bite is set up: the needle centre, the needle plane, and the needle angles at entry, exit and halfway (°). */
export interface BitePlan {
  c: Vec3;
  yaw: number;
  roll: number;
  phiE: number;
  phiX: number;
  mid: number;
}

/** Rounds of centring the bite on the band; three are enough to within a hundredth of a millimetre. */
const CENTRING_ROUNDS = 8;
/** A driven bite starts this far before the entry angle and turns this far past the exit before turning out (°). */
const LEAD_IN = 8;
const PAST_EXIT = 12;

/**
 * Plan a bite centred on u, with entry and exit at r mm from the hinge (outward +) and the deepest point `depth` below
 * the surface. The needle plane follows the annulus tangent (direction dir, +1 towards increasing u) and is tilted by
 * `tilt` (positive moves the bottom of the bite outward, towards the atrioventricular groove); the needle turns about a
 * fixed centre, as the textbook says. Used by the tests, the probe script and the end-to-end hook.
 */
export function planBite(an: Annulus, R: number, u: number, r: number, depth: number, tilt = 0, dir: 1 | -1 = 1): BitePlan {
  const t0 = an.tangent(u);
  const T: Vec3 = [dir * t0[0], 0, dir * t0[2]];
  const yaw = deg(Math.atan2(T[0], T[2]));
  const roll = tilt * dir;
  const f: NeedleFrame = needleFrame(yaw, roll);
  const e2y = f.e2[1];
  const cy = R * e2y - depth;
  const s = cy / (R * e2y);
  const phiE = 180 + deg(Math.asin(s));
  const phiX = 360 - deg(Math.asin(s));
  const pe = needlePoint([0, 0, 0], R, phiE, f);
  const px = needlePoint([0, 0, 0], R, phiX, f);
  let rMid = r;
  let c: Vec3 = [0, 0, 0];
  for (let it = 0; it < CENTRING_ROUNDS; it++) {
    const P = an.point(u);
    const N = an.normal(u);
    c = [P[0] + rMid * N[0] - (pe[0] + px[0]) / 2, cy, P[2] + rMid * N[2] - (pe[2] + px[2]) / 2];
    const re = an.nearest([c[0] + pe[0], 0, c[2] + pe[2]]).r;
    const rx = an.nearest([c[0] + px[0], 0, c[2] + px[2]]).r;
    rMid += r - (re + rx) / 2;
  }
  return { c, yaw, roll, phiE, phiX, mid: (phiE + phiX) / 2 };
}

/**
 * Drive a planned bite through the task in steps of 1°: in, through, out along the arc, then the ideal pull-through.
 * Round 9: with a needle holder the drive lets go and grasps again where the jaws would press into the tissue.
 */
export function driveBite(task: AnnulusTask, b: BitePlan, dt: number, stopAt?: 'in' | 'out') {
  if (task.sim.opts.holder) {
    driveIdeal(task, b, b.phiE - LEAD_IN, stopAt === 'in' ? b.mid : b.phiX + PAST_EXIT, dt);
    if (stopAt) return;
    driveIdeal(task, b, b.phiX + PAST_EXIT, b.phiX + task.sim.p.needleArc + LEAD_IN, dt);
    task.pullThrough();
    return;
  }
  const drive = (from: number, to: number) => {
    const n = Math.ceil(Math.abs(to - from));
    for (let i = 0; i <= n; i++) task.update(dt, b.c, from + ((to - from) * i) / n, b.yaw, b.roll);
  };
  drive(b.phiE - LEAD_IN, stopAt === 'in' ? b.mid : b.phiX + PAST_EXIT);
  if (stopAt) return;
  drive(b.phiX + PAST_EXIT, b.phiX + task.sim.p.needleArc + LEAD_IN);
  task.pullThrough();
}
