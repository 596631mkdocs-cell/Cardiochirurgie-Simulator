/**
 * OK-simulator, first version (§10): needle driving on a flat tissue pad. Pure logic without rendering,
 * so that the metrics can be tested headless. Units: millimetres, seconds, degrees.
 *
 * Geometry. The pad surface is the plane y = 0, the tissue fills −thickness ≤ y ≤ 0. The wound runs
 * along the x axis (z = 0). The curved needle lies in a plane perpendicular to the wound (the y–z plane
 * through its centre C): a point at angle φ on the needle is C + R·(cos φ · ẑ + sin φ · ŷ). The learner
 * moves the centre (translation) and turns the needle about the x axis (rotation θ, pronation and
 * supination). The tip is at φ = θ and leads when θ increases; the swage is at φ = θ − arc.
 *
 * Tissue physics (simplified, honest): when the needle follows its own curve (pure rotation about C),
 * the circle through the entry hole does not move and the tissue is not stretched. Any translation of the
 * needle while it is in the tissue moves the circle away from the entry (and exit) hole; that distance
 * stretches the tissue (strain = distance × strain per mm). Above the tear threshold the tissue tears.
 * This is the reason surgeons drive a curved needle by rotating the wrist about the needle's centre.
 */

export type Vec3 = [number, number, number];

export interface OrParams {
  needleRadius: number;
  needleArc: number;
  thickness: number;
  biteTarget: number;
  spacingTarget: number;
  tolerance: number;
  entryAngleIdeal: number;
  strainPerMm: number;
  tearStrain: number;
  blanchStrain: number;
  noiseFloorS: number;
  submoveSpeed: number;
  t0Targets: number;
  t1Stitches: number;
  /** A stitch counts only if entry and exit are at least this far from the wound edge, on opposite sides. */
  minBite: number;
  /** ...and the needle went at least this deep. */
  minDepth: number;
  /** Exit closer than this to the entry: the needle came back through the same hole. */
  sameHole: number;
  /** The needle body (not the tip) pressing deeper than this into the tissue counts as shaft contact. */
  shaftContact: number;
}

export type TaskId = 'T0' | 'T1';

export interface Stitch {
  entry: Vec3;
  exit: Vec3 | null;
  entryAngle: number;
  depth: number;
  passes: number;
  peakStrain: number;
  tStart: number;
  tEnd: number | null;
  marker: { entry: Vec3; exit: Vec3 };
}

export interface OrEvent {
  t: number;
  kind: 'doel' | 'mis' | 'insteek' | 'uitsteek' | 'steek_klaar' | 'scheur' | 'prik' | 'klaar' | 'ruisvloer' | 'fout' | 'schacht';
  text: string;
}

export interface Pose {
  t: number;
  c: Vec3;
  theta: number;
  tip: Vec3;
}

/** Degrees at the tip that may touch the tissue without counting as shaft contact (the point itself). */
const TIP_ZONE_DEG = 12;
/** Points sampled along the needle body for shaft contact. */
const SHAFT_SAMPLES = 24;

/** Needle orientation at the start of each stitch: tip pointing down, towards the wound. */
export const START_THETA = 200;

/** Dutch decimal comma for event texts. */
const nl = (x: number, d = 1) => x.toFixed(d).replace('.', ',');

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;
const dist = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Point on the needle at angle φ (degrees). */
export function needlePoint(c: Vec3, r: number, phiDeg: number): Vec3 {
  const p = rad(phiDeg);
  return [c[0], c[1] + r * Math.sin(p), c[2] + r * Math.cos(p)];
}

/** Unit tangent of the needle at angle φ, in the direction the tip moves when θ increases. */
export function needleTangent(phiDeg: number): Vec3 {
  const p = rad(phiDeg);
  // d/dφ of (cos φ ẑ + sin φ ŷ) = −sin φ ẑ + cos φ ŷ.
  return [0, Math.cos(p), -Math.sin(p)];
}

/** Distance from a point to the needle circle (the full circle through which the needle can be rotated). */
export function distanceToCircle(p: Vec3, c: Vec3, r: number): number {
  const dx = p[0] - c[0];
  const dy = p[1] - c[1];
  const dz = p[2] - c[2];
  const inPlane = Math.hypot(dy, dz);
  return Math.hypot(dx, inPlane - r);
}

/** Nearest point on the needle circle to p (where a torn hole ends up). */
export function nearestOnCircle(p: Vec3, c: Vec3, r: number): Vec3 {
  const dy = p[1] - c[1];
  const dz = p[2] - c[2];
  const n = Math.hypot(dy, dz) || 1;
  return [c[0], c[1] + (r * dy) / n, c[2] + (r * dz) / n];
}

/** Angle (degrees) between a direction and the tissue surface (90 = perpendicular entry). */
export function surfaceAngle(t: Vec3): number {
  const n = Math.hypot(t[0], t[1], t[2]) || 1;
  return deg(Math.asin(Math.min(1, Math.abs(t[1]) / n)));
}

export function pathLength(points: Vec3[]): number {
  let s = 0;
  for (let i = 1; i < points.length; i++) s += dist(points[i] as Vec3, points[i - 1] as Vec3);
  return s;
}

/** Count movement units: speed peaks above the threshold, separated by a dip below half of it. */
export function subMovements(speeds: number[], threshold: number): number {
  let n = 0;
  let armed = true;
  for (const v of speeds) {
    if (armed && v > threshold) {
      n++;
      armed = false;
    } else if (!armed && v < threshold / 2) armed = true;
  }
  return n;
}

export function stdDev(xs: number[]): number {
  if (xs.length < 2) return 0;
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) * (b - m), 0) / (xs.length - 1));
}

/** Coefficient of variation in % (regularity). */
export function cv(xs: number[]): number {
  if (xs.length < 2) return 0;
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return m > 0 ? (100 * stdDev(xs)) / m : 0;
}

/** Small seeded generator (task layout only). */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface Metric {
  id: string;
  label: string;
  value: number | null;
  unit: string;
  target: string;
  note?: string;
}

/** State and rules of one attempt. Call `update` once per frame with the controller state. */
export class OrSim {
  readonly p: OrParams;
  readonly task: TaskId;
  t = 0;
  c: Vec3;
  theta: number;
  /** T0 targets and the index of the current one. */
  targets: Vec3[] = [];
  targetIdx = 0;
  hits: { t: number; error: number }[] = [];
  misses = 0;
  stitches: Stitch[] = [];
  current: Stitch | null = null;
  inTissue = false;
  exited = false;
  strain = 0;
  peakStrain = 0;
  tears = 0;
  pricks = 0;
  /** T1 technique errors that do not give a stitch, and shaft contact episodes. */
  errors = { zijde: 0, oppervlakkig: 0, zelfde_gat: 0, schacht: 0 };
  private shaftDown = false;
  done = false;
  events: OrEvent[] = [];
  poses: Pose[] = [];
  private tipPath: Vec3[] = [];
  private speeds: number[] = [];
  private lastTip: Vec3 | null = null;
  private lastY = 0;
  private touching = false;
  /** Noise floor: positions recorded while the instruments lie still. */
  noise: { until: number; samples: Vec3[]; value: number | null } = { until: 0, samples: [], value: null };
  started = false;
  tStart = 0;

  constructor(p: OrParams, task: TaskId, seed = 4242) {
    this.p = p;
    this.task = task;
    this.c = [0, p.needleRadius + 4, -p.biteTarget - 2];
    this.theta = START_THETA;
    const r = rng(seed);
    if (task === 'T0') {
      for (let i = 0; i < p.t0Targets; i++) this.targets.push([(r() - 0.5) * 36, 0, (r() - 0.5) * 22]);
    }
    this.noise.until = p.noiseFloorS;
  }

  tip(): Vec3 {
    return needlePoint(this.c, this.p.needleRadius, this.theta);
  }

  swage(): Vec3 {
    return needlePoint(this.c, this.p.needleRadius, this.theta - this.p.needleArc);
  }

  /** Marker positions for stitch k of T1. */
  marker(k: number): { entry: Vec3; exit: Vec3 } {
    const n = this.p.t1Stitches;
    const x = (k - (n - 1) / 2) * this.p.spacingTarget;
    return { entry: [x, 0, -this.p.biteTarget], exit: [x, 0, this.p.biteTarget] };
  }

  private log(kind: OrEvent['kind'], text: string) {
    this.events.push({ t: this.t, kind, text });
  }

  /** Advance by dt with the new needle centre and rotation (from mouse, keys or a VR controller). */
  update(dt: number, c: Vec3, theta: number) {
    if (this.done) return;
    this.t += dt;
    // Noise floor first (§10.4): the instruments must lie still; samples only, no task yet.
    if (this.noise.value === null) {
      this.c = c;
      this.theta = theta;
      this.noise.samples.push(this.tip());
      if (this.t >= this.noise.until) {
        const s = this.noise.samples;
        const sd = Math.hypot(stdDev(s.map((x) => x[0])), stdDev(s.map((x) => x[1])), stdDev(s.map((x) => x[2])));
        this.noise.value = sd;
        this.log('ruisvloer', `Ruisvloer gemeten: ${nl(sd, 2)} mm`);
        this.started = true;
        this.tStart = this.t;
      }
      return;
    }
    this.c = c;
    this.theta = theta;
    const tip = this.tip();
    this.poses.push({ t: this.t, c: [...c], theta, tip });
    if (this.lastTip) {
      this.tipPath.push(tip);
      this.speeds.push(dist(tip, this.lastTip) / Math.max(1e-3, dt));
    } else this.tipPath.push(tip);
    this.lastTip = tip;
    if (this.task === 'T0') this.updateT0(tip);
    else this.updateT1(tip);
    this.checkShaft();
    this.lastY = tip[1];
  }

  private updateT0(tip: Vec3) {
    const target = this.targets[this.targetIdx];
    if (!target) return;
    if (tip[1] < -0.5 && !this.touching) {
      this.pricks++;
      this.touching = true;
      this.log('prik', 'Naaldpunt in het weefsel geprikt (T0 vraagt alleen aanraken).');
    }
    const touch = tip[1] <= 0.2;
    if (touch && !this.touching) {
      this.touching = true;
      const e = Math.hypot(tip[0] - target[0], tip[2] - target[2]);
      if (e <= this.p.tolerance) {
        this.hits.push({ t: this.t, error: e });
        this.log('doel', `Doel ${this.targetIdx + 1} geraakt (${nl(e, 1)} mm van het midden).`);
        this.targetIdx++;
        if (this.targetIdx >= this.targets.length) this.finish();
      } else {
        this.misses++;
        this.log('mis', `Naast het doel (${nl(e, 1)} mm).`);
      }
    } else if (tip[1] > 1) this.touching = false;
  }

  private updateT1(tip: Vec3) {
    const k = this.stitches.length;
    const below = tip[1] < 0;
    const wasAbove = this.lastY >= 0;
    // Entry: the tip crosses the surface downwards on the near side.
    if (!this.inTissue && below && wasAbove && !this.exited) {
      const t = needleTangent(this.theta);
      if (!this.current) {
        this.current = {
          entry: [tip[0], 0, tip[2]], exit: null, entryAngle: surfaceAngle(t), depth: 0, passes: 1, peakStrain: 0,
          tStart: this.t, tEnd: null, marker: this.marker(k),
        };
      } else {
        // Re-entry: a new hole, counted as an extra pass.
        this.current.passes++;
        this.current.entry = [tip[0], 0, tip[2]];
        this.current.entryAngle = surfaceAngle(t);
      }
      this.inTissue = true;
      this.log('insteek', `Insteek op ${nl(Math.abs(tip[2]), 1)} mm van de wondrand, hoek ${nl(this.current.entryAngle, 0)}°.`);
    }
    if (this.inTissue && this.current) {
      this.current.depth = Math.max(this.current.depth, -tip[1]);
      // Strain from moving the circle away from the holes (translation instead of rotation).
      let d = distanceToCircle(this.current.entry, this.c, this.p.needleRadius);
      if (this.current.exit) d = Math.max(d, distanceToCircle(this.current.exit, this.c, this.p.needleRadius));
      this.strain = d * this.p.strainPerMm;
      this.current.peakStrain = Math.max(this.current.peakStrain, this.strain);
      this.peakStrain = Math.max(this.peakStrain, this.strain);
      if (this.strain > this.p.tearStrain) {
        this.tears++;
        this.log('scheur', `Weefsel gescheurd bij een rek van ${nl((this.strain * 100), 0)} %: de naald werd verschoven in plaats van gedraaid.`);
        // The hole tears open towards the needle: the reference moves onto the circle, so one tear is
        // counted once and the strain builds up again from zero.
        this.current.entry = nearestOnCircle(this.current.entry, this.c, this.p.needleRadius);
        if (this.current.exit) this.current.exit = nearestOnCircle(this.current.exit, this.c, this.p.needleRadius);
        this.strain = 0;
      }
      // The tip comes up through the surface. It is a stitch only if it took both wound edges: entry on the near
      // side and exit on the far side, each at least the minimum bite from the edge, deep enough, and through two
      // different holes. Anything else is recorded as an error and does not count.
      if (!this.exited && tip[1] >= 0 && this.lastY < 0) {
        const exit: Vec3 = [tip[0], 0, tip[2]];
        const p = this.p;
        const fault =
          dist(exit, this.current.entry) < p.sameHole ? 'zelfde_gat'
          : this.current.entry[2] > -p.minBite || exit[2] < p.minBite ? 'zijde'
          : this.current.depth < p.minDepth ? 'oppervlakkig'
          : null;
        if (fault === null) {
          this.current.exit = exit;
          this.exited = true;
          this.log('uitsteek', `Uitsteek op ${nl(tip[2], 1)} mm van de wondrand.`);
        } else {
          this.errors[fault]++;
          this.inTissue = false;
          this.log('fout', fault === 'zelfde_gat'
            ? 'Naald via hetzelfde gat teruggehaald: geen steek, wel weefselschade.'
            : fault === 'zijde'
              ? `Geen steek: in- en uitsteek moeten aan weerszijden van de wond liggen, elk minstens ${nl(p.minBite, 1)} mm van de rand (insteek ${nl(this.current.entry[2], 1)} mm, uitsteek ${nl(exit[2], 1)} mm).`
              : `Geen steek: te oppervlakkig (${nl(this.current.depth, 1)} mm, minstens ${nl(p.minDepth, 1)} mm).`);
        }
      }
    } else this.strain = 0;
  }

  /**
   * Shaft contact: a part of the needle body (not the point) below the tissue surface while that part is not in a
   * stitch tract. Without a pass in progress every buried body point counts; during a pass the body may only be in
   * the tissue between the holes, which pure rotation guarantees (translation is caught by the strain rule).
   */
  private checkShaft() {
    if (this.task !== 'T1') return;
    const p = this.p;
    let down = false;
    if (!this.inTissue) {
      for (let i = 0; i <= SHAFT_SAMPLES; i++) {
        const phi = this.theta - TIP_ZONE_DEG - ((p.needleArc - TIP_ZONE_DEG) * i) / SHAFT_SAMPLES;
        if (needlePoint(this.c, p.needleRadius, phi)[1] < -p.shaftContact) { down = true; break; }
      }
    }
    if (down && !this.shaftDown) {
      this.errors.schacht++;
      this.log('schacht', 'De naaldschacht drukt op het weefsel (strijken met de schacht): weefselschade zonder steek.');
    }
    this.shaftDown = down;
  }

  /** Pull the needle through and let the simulation tie the knot (knots come in a later task, §10.2). */
  pullThrough(): boolean {
    if (this.task !== 'T1' || !this.current || !this.current.exit) return false;
    this.current.tEnd = this.t;
    this.stitches.push(this.current);
    this.log('steek_klaar', `Steek ${this.stitches.length} klaar; de simulatie legt de knoop.`);
    this.current = null;
    this.inTissue = false;
    this.exited = false;
    this.strain = 0;
    // A fresh needle above the next marker.
    const m = this.marker(this.stitches.length);
    this.c = [m.entry[0], this.p.needleRadius + 4, m.entry[2] - 2];
    this.theta = START_THETA;
    if (this.stitches.length >= this.p.t1Stitches) this.finish();
    return true;
  }

  finish() {
    if (this.done) return;
    this.done = true;
    this.log('klaar', 'Taak afgerond.');
  }

  /** Core metrics (§10.5 level 1); targets are placeholders from the register. */
  metrics(): Metric[] {
    const p = this.p;
    const time = this.started ? this.t - this.tStart : 0;
    const path = pathLength(this.tipPath);
    const noise = this.noise.value;
    const out: Metric[] = [
      { id: 'tijd', label: 'Totale taaktijd', value: time, unit: 's', target: 'zo kort als veilig kan' },
      { id: 'weglengte', label: 'Weglengte naaldpunt', value: path, unit: 'mm', target: 'kort' },
      { id: 'deelbewegingen', label: 'Aantal deelbewegingen', value: subMovements(this.speeds, p.submoveSpeed), unit: 'n', target: 'laag' },
    ];
    if (this.task === 'T0') {
      let straight = 0;
      let from: Vec3 = this.tipPath[0] ?? [0, 0, 0];
      for (const tg of this.targets.slice(0, this.hits.length)) {
        straight += dist(from, tg);
        from = tg;
      }
      out.push({ id: 'padratio', label: 'Padratio (weg / rechte lijn)', value: straight > 0 ? path / straight : null, unit: '–', target: 'dicht bij 1' });
      out.push({ id: 'nauwkeurigheid', label: 'Gemiddelde afstand tot het doelmidden', value: this.hits.length ? this.hits.reduce((a, h) => a + h.error, 0) / this.hits.length : null, unit: 'mm', target: `< ${p.tolerance} mm` });
      out.push({ id: 'fouten', label: 'Fouten (naast het doel, in het weefsel geprikt)', value: this.misses + this.pricks, unit: 'n', target: '0' });
    } else {
      const s = this.stitches;
      const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
      const spacing = s.slice(1).map((x, i) => Math.abs(x.entry[0] - (s[i] as Stitch).entry[0]));
      const bites = s.flatMap((x) => [Math.abs(x.entry[2]), x.exit ? Math.abs(x.exit[2]) : 0]);
      out.push({ id: 'tijd_per_steek', label: 'Tijd per steek', value: mean(s.map((x) => (x.tEnd ?? x.tStart) - x.tStart)), unit: 's', target: 'kort' });
      out.push({ id: 'insteekhoek', label: 'Insteekhoek (90° = loodrecht)', value: mean(s.map((x) => x.entryAngle)), unit: '°', target: `≈ ${p.entryAngleIdeal}°` });
      out.push({ id: 'passages', label: 'Naaldpassages per steek', value: mean(s.map((x) => x.passes)), unit: 'n', target: '1' });
      out.push({ id: 'diepte', label: 'Steekdiepte', value: mean(s.map((x) => x.depth)), unit: 'mm', target: `< ${p.thickness} mm (niet door het kussen)` });
      out.push({ id: 'steekafstand', label: 'Steekafstand', value: mean(spacing), unit: 'mm', target: `≈ ${p.spacingTarget} mm` });
      out.push({ id: 'randafstand', label: 'Afstand in- en uitsteek tot de wondrand', value: mean(bites), unit: 'mm', target: `≈ ${p.biteTarget} mm` });
      out.push({ id: 'regelmaat', label: 'Regelmaat (variatiecoëfficiënt randafstand)', value: bites.length > 1 ? cv(bites) : null, unit: '%', target: 'laag' });
      out.push({ id: 'piekrek', label: 'Piekrek van het weefsel', value: this.peakStrain * 100, unit: '%', target: `< ${nl((p.tearStrain * 100), 0)} %` });
      const e = this.errors;
      out.push({
        id: 'fouten', label: 'Fouten (scheuren, via hetzelfde gat, geen wondrand gevat, te oppervlakkig, schachtcontact)',
        value: this.tears + e.zelfde_gat + e.zijde + e.oppervlakkig + e.schacht, unit: 'n', target: '0',
        note: `scheuren ${this.tears} · zelfde gat ${e.zelfde_gat} · wondrand niet gevat ${e.zijde} · te oppervlakkig ${e.oppervlakkig} · schacht ${e.schacht}`,
      });
    }
    out.push({
      id: 'ruisvloer', label: 'Ruisvloer van de invoer', value: noise, unit: 'mm', target: 'informatief',
      note: 'Muis op een desktop: geen trackingruis. Maten die niet duidelijk boven de ruisvloer uitkomen (zoals tremor) worden niet getoond.',
    });
    return out;
  }
}
