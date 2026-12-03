import { describe, expect, it } from 'vitest';
import { cv, distanceToCircle, needlePoint, needleTangent, OrSim, pathLength, subMovements, surfaceAngle, type Vec3 } from './sim';
import { bite, FRAME, metricValues, P, ready } from './test-helpers';

describe('OK-simulator: geometrie en metrics', () => {
  it('naaldpunt en raaklijn kloppen met de cirkel', () => {
    const c: Vec3 = [0, 1, 0];
    const tip = needlePoint(c, 4, 270);
    expect(tip[1]).toBeCloseTo(-3, 6);
    expect(distanceToCircle(tip, c, 4)).toBeCloseTo(0, 6);
    // At the lowest point the tip moves horizontally (towards +z): angle with the surface 0°.
    expect(surfaceAngle(needleTangent(270))).toBeCloseTo(0, 6);
    expect(surfaceAngle(needleTangent(180))).toBeCloseTo(90, 6);
  });
  it('weglengte, deelbewegingen en variatiecoëfficiënt', () => {
    expect(pathLength([[0, 0, 0], [3, 4, 0], [3, 4, 12]])).toBeCloseTo(17, 6);
    expect(subMovements([0, 10, 12, 2, 0, 9, 1, 20, 15], 8)).toBe(3);
    expect(cv([3, 3, 3])).toBe(0);
  });
  it('ruisvloer: eerst de stilstandsmeting, daarna pas de taak', () => {
    const s = new OrSim(P, 'T0');
    for (let i = 0; i < 30; i++) s.update(FRAME, [0, 10, 0], 200);
    expect(s.started).toBe(false);
    for (let i = 0; i < 40; i++) s.update(FRAME, [0, 10, 0], 200);
    expect(s.started).toBe(true);
    expect(s.noise.value).toBeCloseTo(0, 6);
  });
  it('T1: draaien om het naaldcentrum geeft een steek zonder zijwaartse belasting; schuiven in het weefsel scheurt', () => {
    const good = ready();
    bite(good, [0, 1, 0], 190, 360);
    expect(good.current?.exit).toBeTruthy();
    expect(good.peakForce).toBeLessThan(0.05);
    expect(good.pullThrough()).toBe(true);
    const m = metricValues(good);
    expect(m.fouten).toBe(0);
    expect(m.diepte as number).toBeCloseTo(3, 1);
    expect(m.insteekhoek as number).toBeGreaterThan(70);
    expect(m.prikkracht as number).toBeGreaterThan(P.punctureForce);
    const bad = ready();
    bite(bad, [0, 1, 0], 190, 360, [0, 0, 8]);
    expect(bad.tears).toBeGreaterThan(0);
    expect(bad.peakForce).toBeGreaterThanOrEqual(P.tearForce - 1e-9); expect(bad.peakForce).toBeLessThanOrEqual(1.01 * P.tearForce); // N5 L6
  });
  it('T0: aanraken deukt het kussen in; doorduwen tot de prikgrens is een prik', () => {
    const s = ready('T0', P, [0, 8, 6], 200);
    let tent = 0;
    for (let i = 0; i <= 100; i++) {
      s.update(FRAME, [20, 3 - (2.5 * i) / 100, 20], 200);
      if (s.pricks === 0 && s.deform.tent) tent = Math.max(tent, s.deform.tent.depth);
    }
    expect(tent).toBeGreaterThan(0.3);
    expect(s.pricks).toBe(1);
    expect(s.holes.length).toBe(1);
  });
});

describe('OK-simulator ronde 7: de vier reviewproeven fysisch (H6)', () => {
  const ready3 = () => ready('T1', { ...P, t1Stitches: 3 });
  it('reviewproef: drie keer 0,18 mm zakken met de punt opzij prikt niet: geen gat, geen steek', () => {
    const s = ready3();
    for (let k = 0; k < 3; k++) {
      for (const y of [4.1, 3.82, 4.1]) s.update(FRAME, [k * 4, y, 6], 270);
      expect(s.pullThrough()).toBe(false);
    }
    expect(s.holes.length).toBe(0);
    expect(s.stitches.length).toBe(0);
    expect(s.done).toBe(false);
  });
  it('zelfde gat: diep genoeg prikken en langs het eigen spoor terug, op drie plaatsen: drie gaten, nul steken, geen scheur', () => {
    const s = ready3();
    for (let k = 0; k < 3; k++) {
      // Tip straight down (θ = 180) on the far side of the wound, 6 mm from the edge.
      for (let i = 0; i <= 60; i++) s.update(FRAME, [k * 4, 0.5 - (1.7 * i) / 60, 10], 180);
      expect(s.inTissue).toBe(true);
      for (let i = 0; i <= 60; i++) s.update(FRAME, [k * 4, -1.2 + (1.7 * i) / 60, 10], 180);
      expect(s.inTissue).toBe(false);
    }
    expect(s.holes.length).toBe(3);
    expect(s.retractions).toBe(3);
    expect(s.errors.zelfde_gat).toBe(3);
    expect(s.stitches.length).toBe(0);
    expect(s.tears).toBe(0);
    expect(s.peakForce).toBeLessThan(P.blanchForce);
    expect(metricValues(s).fouten).toBe(3);
  });
  it('beide wondranden: een hap aan één kant is fysiek een echte hap (twee gaten, insteek met indrukken, uitsteek met optillen), maar geen steek', () => {
    const s = ready3();
    // Centre far on the far side: the needle circle cuts the surface at z ≈ 4,1 and z ≈ 11,9.
    bite(s, [0, 1, 8], 190, 360);
    const b = s.current;
    expect(b).not.toBeNull();
    if (!b) return;
    expect(s.holes.length).toBe(2);
    expect(b.entry[2]).toBeGreaterThan(P.minBite);
    expect((b.exit as Vec3)[2]).toBeGreaterThan(P.minBite);
    expect(b.punctureDepth as number).toBeGreaterThan(0.3);
    expect(b.exitForce as number).toBeGreaterThan(0.3);
    expect(b.fault).toBe('zijde');
    expect(s.errors.zijde).toBe(1);
    expect(s.phase).toBe('uitdraaien');
    // The misplaced bite is removed (no stitch); a fresh needle follows.
    const resets = s.resets;
    expect(s.pullThrough()).toBe(false);
    expect(s.current).toBeNull();
    expect(s.resets).toBe(resets + 1);
    expect(s.stitches.length).toBe(0);
  });
  it('over de wond maar te oppervlakkig: op een stevig kussen prikt de ondiepe hap wel, maar telt niet', () => {
    const s = ready('T1', { ...P, t1Stitches: 3, indentK1: 2, indentK2: 1 });
    // Centre 2,6 mm above the surface: deepest point 1,4 mm, below the minimum depth.
    bite(s, [0, 2.6, 0], 215, 330);
    expect(s.holes.length).toBe(2);
    expect(s.errors.oppervlakkig).toBe(1);
    expect(s.pullThrough()).toBe(false);
    expect(s.stitches.length).toBe(0);
  });
  it('strijken met de schacht: het naaldlijf deukt het oppervlak in zonder gat, één fout per keer', () => {
    const s = ready3();
    for (let i = 0; i < 30; i++) s.update(FRAME, [0, 3 - (1.5 * i) / 29, 0], 100);
    expect(s.tip()[1]).toBeGreaterThan(0);
    expect(s.errors.schacht).toBe(1);
    expect(s.holes.length).toBe(0);
    expect(s.deform.shaft.length).toBeGreaterThan(0);
    expect(s.force.kind).toBe('schacht');
    expect(s.force.tissue).toBeGreaterThan(0);
    expect(s.stitches.length).toBe(0);
  });
  it('zijwaarts trekken tijdens de steek: de kracht groeit met de afwijking en boven de scheurgrens scheurt het gat', () => {
    const s = ready3();
    bite(s, [0, 1, 0], 190, 270);
    expect(s.inTissue).toBe(true);
    const forces: number[] = [];
    for (let i = 1; i <= 120; i++) {
      s.update(FRAME, [(6 * i) / 120, 1, 0], 270);
      forces.push(s.force.tissue);
    }
    // Before the first tear the load is the lateral stiffness times the offset (1 mm at frame 20).
    expect(forces[19] as number).toBeCloseTo(P.lateralK * 1, 1);
    expect(s.tears).toBeGreaterThan(0);
    expect(s.peakForce).toBeGreaterThanOrEqual(P.tearForce - 1e-9); expect(s.peakForce).toBeLessThanOrEqual(1.01 * P.tearForce); // N5 L6
  });
  it('een correcte steek telt wel: twee prikken aan weerszijden van de wond', () => {
    const s = ready3();
    bite(s, [0, 1, 0], 190, 360);
    expect(s.pullThrough()).toBe(true);
    const st = s.stitches[0];
    expect(st).toBeDefined();
    if (!st) return;
    expect(st.entry[2]).toBeLessThan(-P.minBite);
    expect((st.exit as Vec3)[2]).toBeGreaterThan(P.minBite);
    expect(st.punctureForce as number).toBeGreaterThan(0.5);
    expect(st.exitForce as number).toBeGreaterThan(0.3);
    expect(s.errors).toEqual({ zijde: 0, oppervlakkig: 0, zelfde_gat: 0, schacht: 0, doorgesneden: 0, te_diep: 0 });
  });
});
