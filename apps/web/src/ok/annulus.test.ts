import { describe, expect, it } from 'vitest';
import { alignYaw, Annulus, AnnulusTask, clockHour, driveBite, LANDMARK_ORDER, mvParams, needleRelation, planBite, RISK_ORDER, type LandmarkId } from './annulus';
import { BASE_FRAME, distanceToCircle, needleFrame, needlePoint, needleTangent, type Vec3 } from './sim';
import { FRAME } from './test-helpers';

const MV = mvParams();
const deg = (r: number) => (r * 180) / Math.PI;
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** A task past its landmarks and noise floor, with the needle waiting above the valve. */
function readyTask(): AnnulusTask {
  const t = new AnnulusTask(MV, undefined, 1);
  t.skipLandmarks();
  for (let i = 0; i < 80; i++) t.update(FRAME, [0, 20, -2], 200);
  return t;
}

interface BiteOpts {
  /** Tilt of the needle plane: positive moves the bottom of the bite outward (towards the atrial wall), degrees. */
  tilt?: number;
  /** Direction along the annulus (+1 in the direction of increasing u). */
  dir?: 1 | -1;
  /** Stop with the needle in the tissue (no exit). */
  stopAt?: 'in' | 'out';
}

/** A bite centred on u, with entry and exit at r mm from the hinge and the deepest point `depth` below the surface. */
function bite(task: AnnulusTask, u: number, r: number, depth: number, o: BiteOpts = {}) {
  const b = planBite(task.annulus, task.sim.p.needleRadius, u, r, depth, o.tilt ?? 0, o.dir ?? 1);
  driveBite(task, b, FRAME, o.stopAt);
  return b;
}

describe('Ronde 8 I7: het naaldvlak draait en kantelt; zonder draaien blijft alles als in ronde 7', () => {
  it('het basisvlak is het vlak van ronde 7; een gedraaid of gekanteld vlak blijft een cirkel met de juiste raaklijn', () => {
    expect(BASE_FRAME.e1).toEqual([0, 0, 1]);
    expect(BASE_FRAME.e2[1]).toBeCloseTo(1, 12);
    const c: Vec3 = [1, 2, 3];
    for (const [yaw, roll] of [[0, 0], [90, 0], [35, 20], [-120, -15]] as [number, number][]) {
      const f = needleFrame(yaw, roll);
      expect(f.e1[1]).toBeCloseTo(0, 12);
      expect(dot(f.e1, f.e2)).toBeCloseTo(0, 12);
      for (const phi of [0, 77, 190, 300]) {
        const q = needlePoint(c, 4, phi, f);
        expect(distanceToCircle(q, c, 4, f)).toBeCloseTo(0, 9);
        const radial: Vec3 = [q[0] - c[0], q[1] - c[1], q[2] - c[2]];
        expect(dot(radial, needleTangent(phi, f))).toBeCloseTo(0, 9);
      }
      // A point beside the plane is as far from the circle as it lies beside the plane.
      const q = needlePoint(c, 4, 120, f);
      expect(distanceToCircle([q[0] + 0.7 * f.n[0], q[1] + 0.7 * f.n[1], q[2] + 0.7 * f.n[2]], c, 4, f)).toBeCloseTo(0.7, 9);
    }
    // Yaw 90°: the needle lies in the x–y plane.
    expect(needlePoint([0, 0, 0], 4, 0, needleFrame(90, 0))[0]).toBeCloseTo(4, 9);
  });
});

describe('Ronde 8 I1: speelveld en anatomie onder het oppervlak', () => {
  const an = new Annulus(MV);
  it('de annulus heeft de maten uit het register; trigona op de afstand van de commissuren', () => {
    const al = an.landmarks.commissuur_al;
    const pm = an.landmarks.commissuur_pm;
    expect(Math.hypot(al[0] - pm[0], al[2] - pm[2])).toBeCloseTo(MV.cc, 9);
    expect(an.point(90)[2] - an.point(270)[2]).toBeCloseTo(MV.slRatio * MV.cc, 9);
    expect(an.arcLength(0, an.uLT)).toBeCloseTo(MV.trigoneOffset, 0);
    expect(an.arcLength(an.uRT, 180)).toBeCloseTo(MV.trigoneOffset, 0);
    expect(an.region(an.uLT)).toBe('trigoon_links');
    expect(an.region(an.uRT)).toBe('trigoon_rechts');
    expect(an.region(270)).toBe('posterieur');
    expect(an.band(an.uRT)).toBe(MV.bandTrigone);
    expect(an.band(270)).toBe(MV.bandPosterior);
    // The leaflet middles lie inside the annulus, the anterior one anterior of where the leaflets meet.
    expect(an.nearest(an.landmarks.midden_anterieur).r).toBeLessThan(0);
    expect(an.nearest(an.landmarks.midden_posterieur).r).toBeLessThan(0);
    expect(an.landmarks.midden_anterieur[2]).toBeGreaterThan(an.zCoapt);
  });
  it('de risicostructuren liggen op de afstanden uit het register, onder het oppervlak', () => {
    expect(an.hingeClearance(0, 'lcx')).toBeCloseTo(MV.lcxMin, 1);
    expect(an.hingeClearance(an.uLT, 'lcx')).toBeCloseTo(MV.lcxMin, 1);
    expect(an.hingeClearance(270, 'lcx')).toBeGreaterThan(MV.lcxMin + 2);
    expect(an.hingeClearance(270, 'cs')).toBeCloseTo(MV.csDist, 1);
    expect(an.hingeClearance(an.uRT, 'his')).toBeCloseTo(MV.hisDist, 1);
    expect(an.hingeClearance(90, 'aorta')).toBeCloseTo(MV.aorticDist, 1);
    for (const r of an.risks) for (const q of r.line) expect(q[1] + r.radius).toBeLessThan(0);
  });
});

describe('Ronde 8 I2: landmarks', () => {
  it('op de juiste plek aangewezen: alle zes goed, daarna de steken', () => {
    const t = new AnnulusTask(MV, undefined, 1);
    for (const id of LANDMARK_ORDER) {
      expect(t.currentLandmark).toBe(id);
      expect(t.markLandmark(t.annulus.landmarks[id])?.ok).toBe(true);
    }
    expect(t.stage).toBe('steken');
    expect(t.answers.every((a) => a.ok)).toBe(true);
  });
  it('vijf millimeter ernaast is niet goed; overslaan telt als niet gedaan', () => {
    const t = new AnnulusTask(MV, undefined, 1);
    const p = t.annulus.landmarks[t.currentLandmark as LandmarkId];
    const a = t.markLandmark([p[0] + 5, 0, p[2]]);
    expect(a?.ok).toBe(false);
    expect(a?.error).toBeCloseTo(5, 6);
    t.skipLandmarks();
    expect(t.stage).toBe('steken');
    expect(t.answers.filter((x) => x.ok).length).toBe(0);
    expect(t.answers.length).toBe(LANDMARK_ORDER.length);
  });
});

describe('Ronde 8 I3: één annulussteek', () => {
  it('leerboeksteken bij beide trigona en posterieur: in de band, geen fout, geen risicostructuur', () => {
    const t = readyTask();
    bite(t, t.annulus.uRT, MV.bandTrigone, 3);
    bite(t, t.annulus.uLT, MV.bandTrigone, 3);
    bite(t, 270, MV.bandPosterior, 3);
    expect(t.stitches.length).toBe(3);
    expect(Object.keys(t.sim.faults).length).toBe(0);
    for (const s of t.stitches) {
      expect(Math.abs(s.rEntry - s.band)).toBeLessThanOrEqual(MV.bandTolerance);
      expect(Math.abs(s.rExit - s.band)).toBeLessThanOrEqual(MV.bandTolerance);
      expect(s.hits).toEqual([]);
      expect(s.depth).toBeCloseTo(3, 0);
    }
    expect(t.stitches.map((s) => s.region)).toEqual(['trigoon_rechts', 'trigoon_links', 'posterieur']);
    expect(t.sim.tears).toBe(0);
  });
  it('insteek in het blad of te ver de atriumwand in: geen steek', () => {
    const t = readyTask();
    bite(t, 270, -1.5, 3);
    expect(t.sim.faults.in_blad).toBe(1);
    bite(t, 270, MV.bandPosterior + MV.bandTolerance + 1.5, 3);
    expect(t.sim.faults.te_ver).toBe(1);
    expect(t.stitches.length).toBe(0);
  });
  it('de naald in het weefsel verdraaien belast het weefsel en scheurt het boven de grens', () => {
    const t = readyTask();
    const b = bite(t, 270, MV.bandPosterior, 3, { stopAt: 'in' });
    expect(t.sim.inTissue).toBe(true);
    let peak = 0;
    for (let i = 1; i <= 40; i++) {
      t.update(FRAME, b.c, b.mid, b.yaw + (40 * i) / 40, b.roll);
      peak = Math.max(peak, t.sim.forcePeak.tissue); // N5 L16
    }
    expect(peak).toBeGreaterThanOrEqual(t.sim.p.tearForce - 1e-9); expect(peak).toBeLessThanOrEqual(1.01 * t.sim.p.tearForce); // N5 L11
    expect(t.sim.tears).toBeGreaterThan(0);
  });
});

describe('Ronde 8 I4: risicozones met gevolgen', () => {
  it('een gewone posterieure steek blijft vrij van alles; de kleinste afstanden staan bij de steek', () => {
    const t = readyTask();
    bite(t, 270, MV.bandPosterior, 3);
    const s = t.stitches[0];
    expect(s).toBeDefined();
    if (!s) return;
    for (const id of RISK_ORDER) expect(s.clearance[id]).toBeGreaterThan(0);
    expect(s.hits).toEqual([]);
    expect(t.hits.length).toBe(0);
  });
  it('te diep en naar buiten bij het rechter trigonum: door het geleidingsweefsel; de steek telt, met het gevolg', () => {
    const t = readyTask();
    bite(t, t.annulus.uRT, MV.bandTrigone, 5, { tilt: 20 });
    const s = t.stitches[0];
    expect(s?.hits).toContain('his');
    expect(t.hits.some((h) => h.risk === 'his' && h.counted)).toBe(true);
    expect(t.sim.events.some((e) => e.kind === 'risico' && /AV-blok/.test(e.text))).toBe(true);
  });
  it('diep en naar buiten gekanteld bij de anterolaterale commissuur: de circumflexa', () => {
    const t = readyTask();
    bite(t, 345, 1.5, 4.5, { tilt: 25 });
    expect(t.hits.map((h) => h.risk)).toContain('lcx');
  });
  it('diep en naar buiten gekanteld posterieur: de sinus coronarius', () => {
    const t = readyTask();
    bite(t, 270, MV.bandPosterior + 0.5, 5, { tilt: 35 });
    expect(t.hits.map((h) => h.risk)).toContain('cs');
  });
  it('te diep onder de anterieure annulus: de aortaklep', () => {
    const t = readyTask();
    bite(t, 90, MV.bandTrigone, 6.5, { tilt: 15 });
    expect(t.hits.map((h) => h.risk)).toContain('aorta');
  });
  it('een geraakte structuur blijft geraakt, ook als de hap wordt teruggetrokken', () => {
    const t = readyTask();
    const b = bite(t, t.annulus.uRT, MV.bandTrigone, 5, { tilt: 20, stopAt: 'in' });
    expect(t.hits.map((h) => h.risk)).toContain('his');
    // Back along the arc and out through the entry hole.
    for (let i = 0; i <= 120; i++) t.update(FRAME, b.c, b.mid - ((b.mid - (b.phiE - 8)) * i) / 120, b.yaw, b.roll);
    expect(t.sim.retractions).toBe(1);
    expect(t.stitches.length).toBe(0);
    expect(t.hits.find((h) => h.risk === 'his')?.counted).toBe(false);
  });
  it('2 mm van de aanhechting naast de anterolaterale commissuur, gewone diepte: krap langs de circumflexa, geen treffer', () => {
    const t = readyTask();
    bite(t, 345, MV.bandPosterior, 3);
    const s = t.stitches[0];
    expect(s?.hits).toEqual([]);
    expect(s?.tight).toContain('lcx');
  });
  it('de leerboeksteek bij het rechter trigonum (1 mm, naar de ventrikel gekanteld, 3 mm diep) spaart het geleidingsweefsel', () => {
    const t = readyTask();
    bite(t, t.annulus.uRT, MV.bandTrigone, 3, { tilt: -10 });
    const s = t.stitches[0];
    expect(s?.hits).toEqual([]);
    expect(s?.tight).toEqual([]);
    expect(s?.inward as number).toBeGreaterThan(0);
  });
});

describe('Ronde 8 I5 en I6: volgorde, rij en debrief', () => {
  /** Posterior positions from the anterolateral side to the posteromedial side (counterclockwise). */
  const posterior = [345, 320, 295, 270, 245, 220];
  it('de volgorde van de procedurekaart: geen afwijkingen; steekafstand langs de annulus', () => {
    const t = readyTask();
    bite(t, t.annulus.uRT, MV.bandTrigone, 3);
    bite(t, t.annulus.uLT, MV.bandTrigone, 3);
    for (const u of posterior.slice(0, 3)) bite(t, u, MV.bandPosterior, 3);
    expect(t.stitches.length).toBe(5);
    expect(t.orderDeviations()).toBe(0);
    const sp = t.spacing();
    expect(sp.length).toBe(2);
    for (const d of sp) expect(d).toBeGreaterThan(3);
  });
  it('posterieur beginnen en van richting wisselen telt als afwijking', () => {
    const t = readyTask();
    bite(t, 270, MV.bandPosterior, 3);
    bite(t, t.annulus.uLT, MV.bandTrigone, 3);
    bite(t, 245, MV.bandPosterior, 3);
    bite(t, 320, MV.bandPosterior, 3);
    // Not started at the right trigone, and the posterior row turned back.
    expect(t.orderDeviations()).toBe(2);
    const flags = t.orderFlags();
    expect(flags[0]).toMatch(/rechter trigonum/);
    expect(flags[1]).toBeNull();
    expect(flags[2]).toBeNull();
    expect(flags[3]).toMatch(/terug/);
  });
  it('de debrief: per steek plek, afstanden, diepte, richting en risico; en de kernmaten', () => {
    const t = readyTask();
    bite(t, t.annulus.uRT, MV.bandTrigone, 3, { tilt: -15 });
    const s = t.stitches[0];
    expect(s).toBeDefined();
    if (!s) return;
    expect(s.region).toBe('trigoon_rechts');
    expect(s.inward).toBeGreaterThan(0);
    expect(s.bite).toBeGreaterThan(3);
    for (const id of RISK_ORDER) expect(Number.isFinite(s.clearance[id])).toBe(true);
    t.finish();
    const ids = t.metrics().map((m) => m.id);
    for (const id of ['landmarks', 'steken', 'buiten_band', 'risico', 'krap', 'volgorde', 'steekafstand']) expect(ids).toContain(id);
    expect(t.stage).toBe('klaar');
  });
});

describe('Ronde 8: de richting van een kanteling', () => {
  it('positief kantelen brengt de bodem van de hap naar buiten, negatief naar de ventrikel', () => {
    const an = new Annulus(MV);
    const u = 270;
    const T = an.tangent(u);
    const N = an.normal(u);
    const yaw = deg(Math.atan2(T[0], T[2]));
    for (const tilt of [20, -20]) {
      const f = needleFrame(yaw, tilt);
      const bottom = needlePoint([0, 0, 0], 6, 270, f);
      expect(Math.sign(dot(bottom, N))).toBe(Math.sign(tilt));
    }
  });
  it('de uitlezing tijdens het plaatsen: plek, afstand tot de aanhechting, naaldvlak langs de annulus en de kanteling', () => {
    const an = new Annulus(MV);
    const t = new AnnulusTask(MV, undefined, 1);
    const R = t.sim.p.needleRadius;
    for (const [tilt, dir] of [[-10, 1], [10, 1], [-10, -1], [15, -1]] as [number, 1 | -1][]) {
      const b = planBite(an, R, 270, MV.bandPosterior, 3, tilt, dir);
      const f = needleFrame(b.yaw, b.roll);
      const rel = needleRelation(an, b.c, needlePoint(b.c, R, b.phiE, f), f);
      expect(rel.region).toBe('posterieur');
      expect(rel.r).toBeCloseTo(MV.bandPosterior, 0);
      expect(rel.misalign).toBeLessThan(1);
      expect(rel.tiltOut).toBeCloseTo(tilt, 0);
      // Posteriorly, increasing u runs from the posteromedial side to the anterolateral side: clockwise in the view.
      expect(rel.clockwise).toBe(dir === 1);
    }
  });
  it('langs de annulus leggen: de naaste richting, en nog eens de andere kant op', () => {
    const an = new Annulus(MV);
    const c: Vec3 = [0, 8, -14];
    const T = an.tangent(an.nearest(c).u);
    const along = deg(Math.atan2(T[0], T[2]));
    const a = alignYaw(an, c, along + 30);
    expect(a.flipped).toBe(false);
    expect(a.yaw).toBeCloseTo(along, 6);
    const b = alignYaw(an, c, a.yaw);
    expect(b.flipped).toBe(true);
    expect(Math.abs(b.yaw - a.yaw)).toBeCloseTo(180, 6);
  });
  it('de klokstand in het beeld: anterieur 12 uur, anterolaterale commissuur 9 uur, posteromediale 3 uur, posterieur 6 uur', () => {
    const an = new Annulus(MV);
    expect([0, 90, 180, 270].map((u) => clockHour(an, u))).toEqual([9, 12, 3, 6]);
  });
});
