import { describe, expect, it } from 'vitest';
import { AnnulusTask, driveBite, mvParams, planBite, type MvStitch } from './annulus';
import { attemptOf, compareAttempts, exportAttempt, fromExport, replayAttempt, restoreBefore, STITCH_CHANGES, whatIfStitch, type Attempt } from './attempt';
import { bite, FRAME, P, ready } from './test-helpers';

const MV = mvParams();
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

/** T1 with three markers: two stitches with the spacebar, a one-sided bite in between that does not count. */
function padAttempt() {
  const s = ready('T1', { ...P, t1Stitches: 3 });
  bite(s, [0, 1, 0], 190, 360);
  s.pullThrough();
  const afterFirst = { holes: clone(s.holes), t: s.t, stitches: clone(s.stitches) };
  // A bite on one side only: two real holes, no stitch; turned out along the arc, the simulation takes it away.
  const m1 = s.marker(1);
  bite(s, [m1.entry[0], 1, -2.5], 190, 360);
  s.pullThrough();
  bite(s, [m1.entry[0], 1, 0], 190, 360);
  s.pullThrough();
  return { s, afterFirst };
}

/** MA: one landmark right and one 4 mm off, the rest skipped; then three stitches, one of them into the coronary sinus. */
function annulusAttempt(finish = false) {
  const t = new AnnulusTask(MV, undefined, 1);
  t.markLandmark(t.annulus.landmarks.commissuur_al);
  const pm = t.annulus.landmarks.commissuur_pm;
  t.markLandmark([pm[0] + 4, 0, pm[2]]);
  t.skipLandmarks();
  for (let i = 0; i < 80; i++) t.update(FRAME, [0, 20, -2], 200);
  const R = t.sim.p.needleRadius;
  driveBite(t, planBite(t.annulus, R, t.annulus.uRT, MV.bandTrigone, 3, -10), FRAME);
  const afterFirst = { holes: clone(t.sim.holes), t: t.sim.t, stitch: clone(t.stitches[0]) };
  // A bite in the leaflet does not count; then the left trigone and a deep, outward bite posteriorly.
  driveBite(t, planBite(t.annulus, R, 300, -1.5, 3), FRAME);
  driveBite(t, planBite(t.annulus, R, t.annulus.uLT, MV.bandTrigone, 3, -10), FRAME);
  driveBite(t, planBite(t.annulus, R, 345, MV.bandPosterior, 3), FRAME);
  driveBite(t, planBite(t.annulus, R, 270, 2.5, 5, 35), FRAME);
  if (finish) t.finish();
  return { t, afterFirst };
}

const same = (a: Attempt, b: Attempt) => {
  expect(b.sim.input).toEqual(a.sim.input);
  expect(b.sim.stitches).toEqual(a.sim.stitches);
  expect(b.sim.holes).toEqual(a.sim.holes);
  expect(b.sim.events).toEqual(a.sim.events);
  expect(b.sim.metrics()).toEqual(a.sim.metrics());
  expect(b.sim.errors).toEqual(a.sim.errors);
  expect(b.sim.done).toBe(a.sim.done);
};

describe('Ronde 8b J1: een poging is exact na te spelen', () => {
  it('T1: dezelfde invoer geeft dezelfde steken, gaten, fouten, gebeurtenissen en kernmaten', () => {
    const { s } = padAttempt();
    s.finish();
    const a = attemptOf(s);
    expect(s.stitches.length).toBe(2);
    expect(s.input.some((e) => e.k === 'pull')).toBe(true);
    same(a, replayAttempt(a));
  });
  it('MA: ook de landmarks, de happen buiten de band en de geraakte structuren komen terug', () => {
    const { t } = annulusAttempt(true);
    const a = attemptOf(t);
    expect(t.hits.map((h) => h.risk)).toContain('cs');
    expect(t.sim.faults.in_blad).toBe(1);
    const b = replayAttempt(a);
    same(a, b);
    expect(b.ma?.answers).toEqual(t.answers);
    expect(b.ma?.stitches).toEqual(t.stitches);
    expect(b.ma?.hits).toEqual(t.hits);
    expect(b.sim.faults).toEqual(t.sim.faults);
    expect(b.ma?.metrics()).toEqual(t.metrics());
  });
  it('de export bevat de invoer; uit de export naspelen geeft dezelfde poging', () => {
    const { t } = annulusAttempt(true);
    const json = clone(exportAttempt(attemptOf(t)));
    expect(json.format).toBe('dsim-or-poses/4');
    expect(json.input.length).toBe(t.sim.input.length);
    const b = fromExport(json);
    expect(b.ma?.metrics()).toEqual(t.metrics());
    expect(b.ma?.stitches).toEqual(t.stitches);
    const { s } = padAttempt();
    const c = fromExport(clone(exportAttempt(attemptOf(s))));
    expect(c.sim.metrics()).toEqual(s.metrics());
  });
});

describe('Ronde 8b J2: opnieuw vanaf een steek', () => {
  it('MA: terug tot vlak na de vorige steek, met dezelfde gaten, landmarks en tijd en een nieuwe naald; de rest vervalt', () => {
    const { t, afterFirst } = annulusAttempt();
    const a = attemptOf(t);
    const r = restoreBefore(a, 1) as Attempt;
    expect(r.ma?.stitches.length).toBe(1);
    expect(r.ma?.stitches[0]).toEqual(afterFirst.stitch);
    expect(r.sim.holes).toEqual(afterFirst.holes);
    expect(r.sim.t).toBeCloseTo(afterFirst.t, 12);
    expect(r.ma?.answers).toEqual(t.answers);
    expect(r.ma?.stage).toBe('steken');
    expect(r.sim.phase).toBe('vrij');
    expect(r.sim.current).toBeNull();
    // The failed bite after the first stitch belonged to the second: it is gone too.
    expect(r.sim.faults).toEqual({});
    // The original attempt is not touched.
    expect(t.stitches.length).toBe(4);
    // Go on: another second stitch.
    driveBite(r.ma as AnnulusTask, planBite(t.annulus, t.sim.p.needleRadius, 320, MV.bandPosterior, 3), FRAME);
    expect(r.ma?.stitches.length).toBe(2);
    expect(r.ma?.stitches[1]?.region).toBe('posterieur');
  });
  it('MA: vanaf de eerste steek: de landmarks en de ruisvloer blijven, geen steek en geen gat', () => {
    const { t } = annulusAttempt();
    const r = restoreBefore(attemptOf(t), 0) as Attempt;
    expect(r.ma?.stitches.length).toBe(0);
    expect(r.sim.holes.length).toBe(0);
    expect(r.ma?.answers).toEqual(t.answers);
    expect(r.sim.noise.value).toBe(t.sim.noise.value);
  });
  it('T1: terug tot na steek 1; de volgende markering is weer steek 2', () => {
    const { s, afterFirst } = padAttempt();
    const r = restoreBefore(attemptOf(s), 1) as Attempt;
    expect(r.sim.stitches).toEqual(afterFirst.stitches);
    expect(r.sim.holes).toEqual(afterFirst.holes);
    expect(r.sim.errors.zijde).toBe(0);
    expect(s.errors.zijde).toBe(1);
  });
  it('voorbij de laatste steek of zonder ruisvloer kan het niet', () => {
    const { t } = annulusAttempt();
    expect(restoreBefore(attemptOf(t), 9)).toBeNull();
    expect(restoreBefore(attemptOf(new AnnulusTask(MV, undefined, 1)), 0)).toBeNull();
  });
});

describe('Ronde 8b J3: de vorige poging naast de nieuwe', () => {
  it('per overgedane steek voor en na, en de kernmaten', () => {
    const { t } = annulusAttempt(true);
    const prev = attemptOf(t);
    const now = restoreBefore(prev, 3) as Attempt;
    // Redo the fourth stitch (the one into the coronary sinus) the textbook way, then finish.
    driveBite(now.ma as AnnulusTask, planBite(t.annulus, t.sim.p.needleRadius, 270, MV.bandPosterior, 3), FRAME);
    now.ma?.finish();
    const c = compareAttempts(prev, now, 3);
    expect(c.from).toBe(3);
    expect(c.stitches.map((x) => x.k)).toEqual([3]);
    expect(c.stitches[0]?.before).toMatch(/sinus coronarius/);
    expect(c.stitches[0]?.after).toMatch(/goed/);
    const risk = c.metrics.find((m) => m.id === 'risico');
    expect(risk?.before).toBe(1);
    expect(risk?.after).toBe(0);
    expect(c.metrics.find((m) => m.id === 'steken')?.after).toBe(4);
  });
});

describe('Ronde 8b J4 en J5: wat als bij één steek', () => {
  const posterior = () => {
    const { t } = annulusAttempt();
    // Stitch 3 (index 2): posterior, 2 mm, by the anterolateral commissure: tight along the circumflex.
    return { a: attemptOf(t), orig: t.stitches[2] as MvStitch };
  };
  it('de eigen beweging met één verandering; alles ervoor gelijk; de echte poging blijft', () => {
    const { a, orig } = posterior();
    const inputLength = a.sim.input.length;
    for (const change of STITCH_CHANGES) {
      const w = whatIfStitch(a, 2, change);
      expect(w.original).toEqual(orig);
      expect(w.before).toEqual(a.ma?.stitches.slice(0, 2));
    }
    expect(a.sim.input.length).toBe(inputLength);
  });
  it('naar buiten en dieper komen dichter bij de circumflexa, naar binnen en ondieper verder weg', () => {
    const { a, orig } = posterior();
    const lcx = (w: ReturnType<typeof whatIfStitch>) => w.clearance?.lcx ?? Number.NaN;
    const out = whatIfStitch(a, 2, 'naar_buiten');
    const inn = whatIfStitch(a, 2, 'naar_binnen');
    const deep = whatIfStitch(a, 2, 'dieper');
    const shallow = whatIfStitch(a, 2, 'ondieper');
    expect(lcx(out)).toBeLessThan(orig.clearance.lcx);
    expect(lcx(deep)).toBeLessThan(orig.clearance.lcx);
    expect(lcx(inn)).toBeGreaterThan(orig.clearance.lcx);
    expect(lcx(shallow)).toBeGreaterThan(orig.clearance.lcx);
    expect(inn.stitch?.rEntry as number).toBeCloseTo(orig.rEntry - 1, 0);
    expect(deep.stitch?.depth as number).toBeCloseTo(orig.depth + 1, 0);
  });
  it('kantelen naar de ventrikel brengt de bodem van de hap naar binnen, naar buiten kantelen naar buiten', () => {
    const { a, orig } = posterior();
    expect(whatIfStitch(a, 2, 'naar_ventrikel').stitch?.inward as number).toBeGreaterThan(orig.inward);
    expect(whatIfStitch(a, 2, 'kantel_naar_buiten').stitch?.inward as number).toBeLessThan(orig.inward);
  });
  it('een leerboeksteek bij het rechter trigonum 1 mm naar buiten valt buiten de band: geen steek, met de reden', () => {
    const { t } = annulusAttempt();
    const w = whatIfStitch(attemptOf(t), 0, 'naar_buiten');
    expect(w.stitch).toBeNull();
    expect(w.fault).toMatch(/te_ver/);
    expect(w.text).toMatch(/Geen steek/);
  });
  it('J5: de uitkomst zegt dat het een modelberekening is, wat er veranderd is en dat het om de eigen beweging gaat', () => {
    const { a } = posterior();
    const w = whatIfStitch(a, 2, 'dieper');
    expect(w.text).toMatch(/modelberekening/i);
    expect(w.text).toMatch(/placeholder/);
    expect(w.label).toMatch(/1 mm dieper/);
    expect(w.text).toMatch(/je eigen beweging/);
  });
  it('alleen voor gezette steken in de annulus', () => {
    const { a } = posterior();
    expect(() => whatIfStitch(a, 7, 'dieper')).toThrow();
    const { s } = padAttempt();
    expect(() => whatIfStitch(attemptOf(s), 0, 'dieper')).toThrow();
  });
});

describe('Ronde 8b: invoer vastleggen verandert niets aan de fysica', () => {
  it('een steek op het kussen geeft met en zonder naspelen dezelfde krachten', () => {
    const { s } = padAttempt();
    const peak = s.peakForce;
    const r = replayAttempt(attemptOf(s));
    expect(r.sim.peakForce).toBe(peak);
    expect(r.sim.peakForce).toBeGreaterThan(0);
  });
});
