import { describe, expect, it } from 'vitest';
import { cv, distanceToCircle, needlePoint, needleTangent, OrSim, pathLength, subMovements, surfaceAngle, type OrParams, type Vec3 } from './sim';

const P: OrParams = {
  needleRadius: 4, needleArc: 135, thickness: 4, biteTarget: 3.5, spacingTarget: 4, tolerance: 1.5, entryAngleIdeal: 80,
  strainPerMm: 0.08, tearStrain: 0.35, blanchStrain: 0.15, noiseFloorS: 1, submoveSpeed: 8, t0Targets: 3, t1Stitches: 1,
};

/** Drive the needle by pure rotation about a fixed centre: the textbook technique. */
function bite(sim: OrSim, c: Vec3, from: number, to: number, translate: Vec3 = [0, 0, 0]) {
  const steps = 200;
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    sim.update(1 / 60, [c[0] + translate[0] * f, c[1] + translate[1] * f, c[2] + translate[2] * f], from + (to - from) * f);
  }
}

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
  it('T1: draaien om het naaldcentrum geeft een steek zonder rek; schuiven in het weefsel scheurt', () => {
    const good = new OrSim(P, 'T1');
    for (let i = 0; i < 80; i++) good.update(1 / 60, [0, 1, 0], 190);
    bite(good, [0, 1, 0], 190, 360);
    expect(good.current?.exit).not.toBeNull();
    expect(good.peakStrain).toBeLessThan(0.01);
    expect(good.pullThrough()).toBe(true);
    const m = Object.fromEntries(good.metrics().map((x) => [x.id, x.value]));
    expect(m.fouten).toBe(0);
    expect(m.diepte as number).toBeCloseTo(3, 1);
    expect(m.insteekhoek as number).toBeGreaterThan(70);
    const bad = new OrSim(P, 'T1');
    for (let i = 0; i < 80; i++) bad.update(1 / 60, [0, 1, 0], 190);
    bite(bad, [0, 1, 0], 190, 360, [0, 0, 8]);
    expect(bad.tears).toBeGreaterThan(0);
    expect(bad.peakStrain).toBeGreaterThan(P.tearStrain);
  });
  it('ruisvloer: eerst de stilstandsmeting, daarna pas de taak', () => {
    const s = new OrSim(P, 'T0');
    for (let i = 0; i < 30; i++) s.update(1 / 60, [0, 10, 0], 200);
    expect(s.started).toBe(false);
    for (let i = 0; i < 40; i++) s.update(1 / 60, [0, 10, 0], 200);
    expect(s.started).toBe(true);
    expect(s.noise.value).toBeCloseTo(0, 6);
  });
});
