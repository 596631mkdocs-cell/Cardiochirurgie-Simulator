/**
 * Round 9: needle and needle holder. Every technique has its own needle and suture, and the needle really sits in the
 * needle holder: you load it, the jaws cannot go through the tissue, and you let go and grasp again. Acceptance
 * criteria K1–K8 of docs/rondeplan.md. The numbers come from the register (packages/parameters/data/needles.json); the
 * expected values below are read from it or are the USP table itself.
 */
import { describe, expect, it } from 'vitest';
import { defaultRegister } from '@dsim/parameters';
import { AnnulusTask, mvParams, planBite } from './annulus';
import { exportAttempt, fromExport, newAttempt, replayAttempt } from './attempt';
import { armAxis, bestGrasp, driveIdeal, jawLowest, padBite, pronate, type Grip, type NeedlePose } from './holder';
import { holderSpec, NEEDLE_SET, needleScaling, needleSpec, TASK_NEEDLES, USP_SIZES, withNeedle, type NeedleId } from './needles';
import { orParams } from './params';
import { drawSizes } from './scale';
import { distanceToCircle, needleFrame, OrSim, threadLoad, type TaskId, type Vec3 } from './sim';
import { bite, FRAME, move } from './test-helpers';

const reg = defaultRegister();
const value = (id: string) => {
  const e = reg.byId.get(id)?.[0];
  if (!e) throw new Error(`ontbreekt: ${id}`);
  return e;
};
const rad = (d: number) => (d * Math.PI) / 180;

/** A T1 attempt with a needle from the set and the needle holder, past a short noise floor, parked above the bite. */
function setup(id: NeedleId = TASK_NEEDLES.T1.standard, grip?: Partial<Grip>, task: TaskId = 'T1', depth = 1.8) {
  const spec = needleSpec(id);
  const h = holderSpec();
  const holder = { ...h, grip: { ...h.grip, ...grip } };
  const p = { ...withNeedle(orParams(), spec), noiseFloorS: 1 };
  const sim = new OrSim(p, task, 4242, { needle: spec, holder });
  const plan = padBite(p, 0, depth);
  const park: Vec3 = [plan.c[0], plan.c[1] + 10, plan.c[2]];
  for (let i = 0; i < 80; i++) sim.update(FRAME, park, plan.phiE - 8);
  move(sim, park, plan.c, plan.phiE - 8, 40);
  return { sim, spec, plan, p, holder };
}

/** Drive a bite with the wrist only: the needle turns about the axis of the needle holder (through its centre). */
function pronateBite(sim: OrSim, from: number, to: number) {
  const g = { r: sim.p.needleRadius, arc: sim.p.needleArc };
  let pose: NeedlePose = { c: [...sim.c] as Vec3, theta: from, yaw: sim.yaw, roll: sim.roll };
  sim.update(FRAME, pose.c, pose.theta, pose.yaw, pose.roll);
  const n = Math.ceil(Math.abs(to - from));
  let peak = 0;
  for (let i = 0; i < n; i++) {
    pose = pronate(pose, g, sim.grip as Grip, (to - from) / n);
    sim.update(FRAME, pose.c, pose.theta, pose.yaw, pose.roll);
    peak = Math.max(peak, sim.current?.peakForce ?? 0);
  }
  return Math.max(peak, sim.peakForce);
}

const BRANDS = /prolene|ethibond|surgipro|premilene|ti-?cron|mersilene|gore|ethicon|medtronic|covidien|braun|peters|\b(rb|sh|bb|bv|tf|ps|pc|cv|mh|ct|sc|c|v|p)-?\d+\b/i;

describe('Ronde 9 (K1): een naaldset per techniek, zonder merknamen', () => {
  it('elke combinatie heeft haar getallen in het register (placeholder) en een generieke naam', () => {
    for (const id of Object.keys(NEEDLE_SET) as NeedleId[]) {
      const s = needleSpec(id);
      for (const x of [s.length, s.fraction, s.radius, s.arc, s.wire, s.suture, s.strength, s.hole]) expect(Number.isFinite(x) && x > 0, `${id}`).toBe(true);
      const c = NEEDLE_SET[id];
      expect(value(`naald.${c.needle}.lengte_mm`).validation_status).toBe('placeholder');
      expect(value(`naald.${c.needle}.cirkel`).validation_status).toBe('placeholder');
      expect(s.label).toMatch(/^(polypropyleen|gevlochten polyester) [2-7]-0 · (halve cirkel|3\/8 cirkel), [\d,]+ mm · (rond|omgekeerd snijdend)$/);
      expect(BRANDS.test(s.label), s.label).toBe(false);
      expect(BRANDS.test(id), id).toBe(false);
    }
  });

  it('draaddikte en knoopsterkte volgen de USP-tabel (niet-resorbeerbaar, klasse I)', () => {
    const usp: Record<string, [number, number, number]> = {
      '2-0': [0.30, 0.349, 14.1], '3-0': [0.20, 0.249, 9.41], '4-0': [0.15, 0.199, 5.88],
      '5-0': [0.10, 0.149, 3.92], '6-0': [0.070, 0.099, 1.96], '7-0': [0.050, 0.069, 1.08],
    };
    expect([...USP_SIZES]).toEqual(Object.keys(usp));
    for (const [size, [lo, hi, knot]] of Object.entries(usp)) {
      const k = size.replace('-', '_');
      const d = value(`draad.usp_${k}.diameter_mm`);
      expect([d.range_low, d.range_high]).toEqual([lo, hi]);
      expect(d.value).toBeCloseTo((lo + hi) / 2, 6);
      expect(value(`draad.usp_${k}.knoopsterkte_n`).value).toBe(knot);
    }
    for (const id of Object.keys(NEEDLE_SET) as NeedleId[]) {
      const s = needleSpec(id);
      const k = s.usp.replace('-', '_');
      expect(s.suture).toBe(value(`draad.usp_${k}.diameter_mm`).value);
      expect(s.strength).toBe(value(`draad.usp_${k}.knoopsterkte_n`).value);
    }
  });

  it('de naalddikte is de draaddikte maal de verhouding naald:draad', () => {
    const ratio = value('naald.verhouding_naald_draad').value;
    for (const id of Object.keys(NEEDLE_SET) as NeedleId[]) {
      const s = needleSpec(id);
      expect(s.wire).toBeCloseTo(s.suture * ratio, 9);
    }
  });

  it('elke taak heeft een standaard en een eigen keuzelijst; de annulus heeft gevlochten polyester 2-0', () => {
    for (const task of ['T0', 'T1', 'MA'] as TaskId[]) {
      const t = TASK_NEEDLES[task];
      expect(t.choices.length).toBeGreaterThan(2);
      expect(t.choices).toContain(t.standard);
      for (const id of t.choices) expect(NEEDLE_SET[id]).toBeDefined();
    }
    expect(TASK_NEEDLES.T1.choices).not.toContain(TASK_NEEDLES.MA.standard);
    expect(TASK_NEEDLES.MA.choices).not.toContain(TASK_NEEDLES.T1.standard);
    const ma = needleSpec(TASK_NEEDLES.MA.standard);
    expect([ma.material, ma.usp]).toEqual(['polyester', '2-0']);
  });
});

describe('Ronde 9 (K2): de naald telt mee in de fysica', () => {
  const base = orParams();
  const sc = needleScaling();

  it('straal en boog volgen uit vorm en lengte', () => {
    for (const id of Object.keys(NEEDLE_SET) as NeedleId[]) {
      const s = needleSpec(id);
      expect(s.radius).toBeCloseTo(s.length / (2 * Math.PI * s.fraction), 9);
      expect(s.arc).toBeCloseTo(360 * s.fraction, 9);
      const p = withNeedle(base, s);
      expect([p.needleRadius, p.needleArc]).toEqual([s.radius, s.arc]);
    }
  });

  it('een dikkere naald vraagt meer prikkracht; omgekeerd snijdend prikt iets makkelijker', () => {
    const f = (id: NeedleId) => withNeedle(base, needleSpec(id)).punctureForce;
    expect(f('pp4_h17_rond')).toBeGreaterThan(f('pp5_h13_rond'));
    expect(f('pp5_h13_rond')).toBeGreaterThan(f('pp6_d13_rond'));
    expect(f('pp6_d13_rond')).toBeGreaterThan(f('pp7_d9_rond'));
    const s = needleSpec('pp4_h17_rond');
    expect(f('pp4_h17_rond')).toBeCloseTo(base.punctureForce * (s.wire / sc.refWire) ** sc.punctureExp, 9);
    expect(f('pp4_h17_snijdend') / f('pp4_h17_rond')).toBeCloseTo(sc.rcPuncture, 9);
    // Through the physics: the stitch reports the puncture force of this needle at its angle (a 17 mm needle enters the
    // 4 mm pad steep enough only with a deeper bite).
    const { sim, plan } = setup('pp4_h17_rond', undefined, 'T1', 2.8);
    bite(sim, plan.c, plan.phiE - 8, plan.phiE + 20);
    expect(sim.current?.punctureForce).toBeGreaterThanOrEqual(f('pp4_h17_rond'));
    expect(sim.current?.punctureForce).toBeLessThan(2 * f('pp4_h17_rond'));
  });

  it('een dunnere draad snijdt eerder door; omgekeerd snijdend scheurt eerder uit', () => {
    const p = (id: NeedleId) => withNeedle(base, needleSpec(id));
    expect(p('pp4_h17_rond').cutThroughForce).toBeGreaterThan(p('pp5_h13_rond').cutThroughForce);
    expect(p('pp5_h13_rond').cutThroughForce).toBeGreaterThan(p('pp6_d13_rond').cutThroughForce);
    expect(p('pp6_d13_rond').cutThroughForce).toBeGreaterThan(p('pp7_d9_rond').cutThroughForce);
    expect(p('pp5_h13_rond').cutThroughForce).toBeCloseTo(base.cutThroughForce, 9);
    expect(p('pp4_h17_snijdend').cutThroughForce / p('pp4_h17_rond').cutThroughForce).toBeCloseTo(sc.rcCut, 9);
    expect(p('pp4_h17_snijdend').tearForce / p('pp4_h17_rond').tearForce).toBeCloseTo(sc.rcCut, 9);
  });

  it('gevlochten polyester sleept meer dan polypropyleen van dezelfde maat', () => {
    const pe = withNeedle(base, needleSpec('pe4_h17_rond'));
    const pp = withNeedle(base, needleSpec('pp4_h17_rond'));
    expect(pe.threadDrag / pp.threadDrag).toBeCloseTo(sc.braidedDrag, 9);
    expect(pe.threadRate / pp.threadRate).toBeCloseTo(sc.braidedDrag, 9);
  });

  it('een gat heeft de grootte die de naald maakt: omgekeerd snijdend groter', () => {
    const holeOf = (id: NeedleId) => {
      const { sim, plan } = setup(id, undefined, 'T1', 2.8);
      bite(sim, plan.c, plan.phiE - 8, plan.phiE + 20);
      expect(sim.holes.length).toBe(1);
      return sim.holeD[0] as number;
    };
    expect(holeOf('pp4_h17_rond')).toBeCloseTo(needleSpec('pp4_h17_rond').wire, 9);
    expect(holeOf('pp4_h17_snijdend')).toBeCloseTo(needleSpec('pp4_h17_snijdend').wire * sc.rcHole, 9);
  });
});

describe('Ronde 9 (K3): ware maat in beeld', () => {
  it('naald, kaken, schacht en draad op hun echte maat; dunner dan een pixel wordt één pixel, met vermelding', () => {
    const { sim } = setup('pp7_d9_rond');
    const h = holderSpec();
    const near = drawSizes(sim, 0.005);
    expect(near.wireR).toBeCloseTo(needleSpec('pp7_d9_rond').wire / 2, 9);
    expect(near.threadR).toBeCloseTo(needleSpec('pp7_d9_rond').suture / 2, 9);
    expect(near.threadThickened).toBe(false);
    expect(near.jaw).toEqual({ width: h.jawWidth, thickness: h.jawThickness, length: h.jawLength });
    expect(near.shaftR).toBeCloseTo(h.shaft / 2, 9);
    const far = drawSizes(sim, 0.2);
    expect(far.threadThickened).toBe(true);
    expect(far.threadR).toBeGreaterThan(needleSpec('pp7_d9_rond').suture / 2);
    expect(far.note).toMatch(/dunner dan een pixel/);
  });
});

describe('Ronde 9 (K4): laden en de pols', () => {
  it('loodrecht geladen draait de pols de naald langs zijn eigen boog', () => {
    const g = { r: 7, arc: 180 };
    const pose: NeedlePose = { c: [1, 4, -2], theta: 230, yaw: 0, roll: 0 };
    const q = pronate(pose, g, { at: 0.5, angle: 90 }, 25);
    expect(q.c).toEqual(pose.c);
    expect(q.theta).toBeCloseTo(255, 9);
    expect(q.yaw).toBeCloseTo(0, 9);
    expect(q.roll).toBeCloseTo(0, 9);
  });

  it('schuin geladen kantelt dezelfde polsdraaiing het naaldvlak: de punt verlaat zijn boog', () => {
    const g = { r: 7, arc: 180 };
    const pose: NeedlePose = { c: [0, 4, 0], theta: 230, yaw: 0, roll: 0 };
    let q = pose;
    for (let i = 0; i < 60; i++) q = pronate(q, g, { at: 0.5, angle: 70 }, 1);
    const f = needleFrame(q.yaw, q.roll);
    const tip: Vec3 = [q.c[0] + g.r * (Math.cos(rad(q.theta)) * f.e1[0] + Math.sin(rad(q.theta)) * f.e2[0]), q.c[1] + g.r * (Math.cos(rad(q.theta)) * f.e1[1] + Math.sin(rad(q.theta)) * f.e2[1]), q.c[2] + g.r * (Math.cos(rad(q.theta)) * f.e1[2] + Math.sin(rad(q.theta)) * f.e2[2])];
    expect(distanceToCircle(tip, pose.c, g.r, needleFrame(0, 0))).toBeGreaterThan(0.5);
  });

  it('in het weefsel: loodrecht geladen volgt de polsdraaiing de baan; schuin geladen belast ze het weefsel en loopt de hap uit zijn baan', () => {
    const run = (angle: number) => {
      const { sim, plan } = setup(TASK_NEEDLES.T1.standard, { at: 0.2, angle });
      const peak = pronateBite(sim, plan.phiE - 8, plan.phiX - 4);
      return { peak, faults: sim.events.filter((e) => e.kind === 'fout').length, tears: sim.tears };
    };
    const r90 = run(90);
    const r80 = run(80);
    const r70 = run(70);
    const r60 = run(60);
    expect(r90.peak).toBeLessThan(0.05);
    expect(r90.faults + r90.tears).toBe(0);
    expect(r80.peak).toBeGreaterThan(0.2);
    expect(r70.peak).toBeGreaterThan(r80.peak);
    expect(r60.peak).toBeGreaterThan(r70.peak);
    // At 60° the wrist alone no longer makes the planned bite: it comes out too shallow.
    expect(r60.faults).toBeGreaterThan(0);
  });

  it('volgt de naald toch zijn boog bij schuin laden, dan kantelt de onderarm: dat staat in de debrief', () => {
    const arm = (angle: number) => {
      const { sim, plan } = setup(TASK_NEEDLES.T1.standard, { at: 0.2, angle });
      bite(sim, plan.c, plan.phiE - 8, plan.phiX - 4);
      return { tilt: sim.armTilt, shift: sim.armShift, tears: sim.tears, peak: sim.peakForce, m: Object.fromEntries(sim.metrics().map((x) => [x.id, x.value])) };
    };
    const a90 = arm(90);
    const a70 = arm(70);
    expect(a90.tilt).toBeLessThan(0.5);
    expect(a90.shift).toBeLessThan(0.05);
    expect(a70.tilt).toBeGreaterThan(15);
    expect(a70.tears).toBe(0);
    expect(a70.peak).toBeLessThan(0.05);
    expect(a70.m.arm_kanteling).toBeCloseTo(a70.tilt, 9);
    expect(a90.m.arm_kanteling).toBeCloseTo(a90.tilt, 9);
    // The axis the wrist turns about: through the centre, along the needle holder.
    const g = { r: 7, arc: 180 };
    const ax = armAxis({ c: [0, 4, 0], theta: 250, yaw: 0, roll: 0 }, g, { at: 0.5, angle: 90 });
    expect(ax.c).toEqual([0, 4, 0]);
    expect(Math.abs(ax.u[0])).toBeCloseTo(1, 9);
  });
});

describe('Ronde 9 (K5): de kaken zijn echt', () => {
  it('voorin geladen raken de kaken het weefsel vóór de uitsteek: indrukken, kracht en één fout', () => {
    const { sim, plan } = setup(TASK_NEEDLES.T1.standard, { at: 0.85 });
    let pressed = false;
    let phaseAtError: string | null = null;
    const n = Math.ceil(plan.phiX + 5 - (plan.phiE - 8));
    for (let i = 0; i <= n; i++) {
      sim.update(FRAME, plan.c, plan.phiE - 8 + i);
      if (sim.deform.jaws && sim.force.tissue > 0) pressed = true;
      if (phaseAtError === null && sim.jawFaults > 0) phaseAtError = sim.phase;
    }
    expect(pressed).toBe(true);
    expect(sim.jawFaults).toBe(1);
    expect(phaseAtError).toBe('in');
    expect(sim.events.some((e) => e.kind === 'naaldvoerder' && /naaldvoerder drukt in het weefsel/.test(e.text))).toBe(true);
  });

  it('achterin geladen komt de punt eruit voordat de kaken het weefsel raken', () => {
    const { sim, plan } = setup(TASK_NEEDLES.T1.standard, { at: 0.2 });
    bite(sim, plan.c, plan.phiE - 8, plan.phiX + 15);
    expect(sim.phase).toBe('uitdraaien');
    expect(sim.jawFaults).toBe(0);
  });

  it('een lichte aanraking (minder diep dan de grens) is zichtbaar, maar telt niet als fout', () => {
    const { sim, plan, holder } = setup(TASK_NEEDLES.T1.standard, { at: 0.5 });
    const g = { r: sim.p.needleRadius, arc: sim.p.needleArc };
    let theta = plan.phiE - 8;
    // Turn on until the jaws just touch, then stop there.
    while (jawLowest({ c: plan.c, theta, yaw: 0, roll: 0 }, g, { at: 0.5, angle: 90 }, holder).y > -holder.contact / 2 && theta < plan.phiX + 30) {
      sim.update(FRAME, plan.c, theta);
      theta += 0.25;
    }
    sim.update(FRAME, plan.c, theta);
    expect(sim.deform.jaws).not.toBeNull();
    expect(sim.jawFaults).toBe(0);
  });
});

describe('Ronde 9 (K6): loslaten en overpakken', () => {
  it('in het weefsel blijft een losgelaten naald staan, ook als de hand beweegt; buiten het weefsel kan loslaten niet', () => {
    const { sim, plan } = setup();
    expect(sim.release()).toBe(false);
    expect(sim.grip).not.toBeNull();
    bite(sim, plan.c, plan.phiE - 8, plan.phiE + 25);
    expect(sim.inTissue).toBe(true);
    expect(sim.release()).toBe(true);
    expect(sim.grip).toBeNull();
    const c = [...sim.c];
    const th = sim.theta;
    for (let i = 0; i < 30; i++) sim.update(FRAME, [plan.c[0] + i * 0.1, plan.c[1] + 2, plan.c[2]], plan.phiE + 25 + i);
    expect(sim.c).toEqual(c);
    expect(sim.theta).toBe(th);
    expect(sim.events.some((e) => e.kind === 'naaldvoerder' && /losgelaten/.test(e.text))).toBe(true);
  });

  it('pakken kan alleen op het vrije deel, niet op de punt en niet in het weefsel', () => {
    // Round 10.0 (M1): loaded further back. Loaded in the middle, the jaws now stop at their limit before the tip is
    // out; until R2.9 they went on through the tissue and this test relied on that.
    const { sim, plan, holder } = setup(TASK_NEEDLES.T1.standard, { at: 0.2 });
    bite(sim, plan.c, plan.phiE - 8, plan.phiX + 8);
    expect(sim.phase).toBe('uitdraaien');
    sim.release();
    // The tip itself (within the part that must not be grasped).
    expect(sim.grasp(0.999, 90)).toBe(false);
    // A point of the needle that lies in the tissue now: the bottom of the bite.
    const g = { r: sim.p.needleRadius, arc: sim.p.needleArc };
    const inside = (270 - (sim.theta - sim.p.needleArc)) / sim.p.needleArc;
    expect(sim.grasp(inside, 90)).toBe(false);
    expect(sim.grip).toBeNull();
    const at = bestGrasp({ c: sim.c, theta: sim.theta, yaw: 0, roll: 0 }, g, 90, holder, needleSpec(TASK_NEEDLES.T1.standard).length);
    expect(at).not.toBeNull();
    expect(sim.grasp(at as number, 90)).toBe(true);
    expect(sim.regrasps).toBe(1);
    expect(sim.events.filter((e) => e.kind === 'naaldvoerder' && /kan de naaldvoerder de naald niet pakken/.test(e.text)).length).toBe(2);
  });

  it('met overpakken lukt de steek zonder kaken op het weefsel, ook als de naald in het midden geladen is', () => {
    const { sim, plan } = setup(TASK_NEEDLES.T1.standard, { at: 0.5 }, 'T1', 2.6);
    driveIdeal(sim, { c: plan.c, yaw: 0, roll: 0 }, plan.phiE - 8, plan.phiX + sim.p.needleArc + 8, FRAME);
    expect(sim.phase).toBe('doorhalen');
    expect(sim.pullThrough()).toBe(true);
    expect(sim.stitches.length).toBe(1);
    expect(sim.jawFaults).toBe(0);
    expect(sim.regrasps).toBeGreaterThanOrEqual(1);
    expect(sim.tears).toBe(0);
  });

  // Round 10.0 (M3): in this bite 0,84 mm of the 18,85 mm needle is still out of the tissue. Until R2.9 that counted as
  // "wholly in the tissue"; it is a free part that these jaws cannot grasp, and it is named and counted as such.
  it('een naald waarvan te weinig uitsteekt om te pakken, is niet meer te pakken; spatie haalt hem eruit en de hap telt niet', () => {
    const t = new AnnulusTask(mvParams(), undefined, 1, { needle: needleSpec(TASK_NEEDLES.MA.standard), holder: holderSpec() });
    t.skipLandmarks();
    for (let i = 0; i < 80; i++) t.update(FRAME, [0, 20, 0], 200);
    const b = planBite(t.annulus, t.sim.p.needleRadius, 270, 2.5, 5, 35, 1);
    driveIdeal(t, { c: b.c, yaw: b.yaw, roll: b.roll }, b.phiE - 8, b.phiX + t.sim.p.needleArc + 8, FRAME);
    expect(t.sim.grip).toBeNull();
    expect(t.sim.inTissue).toBe(true);
    // Review R10.0 (B3): the routine now grasps at the exact best place instead of a whole percent, turns one degree
    // further before it has to let go, and 0,7 mm is left free (0,8 mm before).
    expect(t.sim.events.some((e) => /steekt nog 0,7 mm van de naald uit het weefsel, maar met deze bek en deze laadhoek is hij daar niet te pakken/.test(e.text))).toBe(true);
    expect(t.pullThrough()).toBe(false);
    expect(t.sim.unreachable).toBe(1);
    expect(t.sim.buried).toBe(0);
    expect(t.stitches.length).toBe(0);
    expect(t.sim.inTissue).toBe(false);
    expect(t.sim.grip).not.toBeNull();
    expect(Object.fromEntries(t.metrics().map((m) => [m.id, m])).fouten?.note).toMatch(/naald in het weefsel verdwenen 0 · naald niet meer te pakken 1/);
  });

  it('een uit zijn boog geduwde naald schiet na het loslaten terug naar zijn eigen spoor', () => {
    const { sim, plan } = setup();
    bite(sim, plan.c, plan.phiE - 8, plan.phiE + 30);
    const pushed: Vec3 = [plan.c[0], plan.c[1], plan.c[2] + 0.8];
    move(sim, plan.c, pushed, plan.phiE + 30, 5);
    expect(sim.force.tissue).toBeGreaterThan(0.5);
    const moved = sim.moved;
    expect(sim.release()).toBe(true);
    expect(sim.moved).toBe(moved + 1);
    sim.update(FRAME, pushed, plan.phiE + 30);
    expect(sim.force.tissue).toBeLessThan(0.05);
    const back = Math.hypot(sim.c[0] - pushed[0], sim.c[1] - pushed[1], sim.c[2] - pushed[2]);
    expect(back).toBeGreaterThan(0.3);
    expect(back).toBeLessThanOrEqual(0.8 + 1e-9);
    expect(sim.events.some((e) => /terug naar zijn eigen spoor/.test(e.text))).toBe(true);
  });

  it('laden, loslaten en pakken worden vastgelegd en exact nagespeeld, ook uit de export', () => {
    const a = newAttempt('T1', { needle: TASK_NEEDLES.T1.standard });
    const sim = a.sim;
    expect(sim.opts.needle?.id).toBe(TASK_NEEDLES.T1.standard);
    const plan = padBite(sim.p, sim.marker(0).entry[0], 2.6);
    for (let i = 0; i < Math.ceil(sim.p.noiseFloorS * 60) + 5; i++) sim.update(FRAME, [plan.c[0], plan.c[1] + 10, plan.c[2]], plan.phiE - 8);
    sim.grasp(0.45, 95);
    move(sim, [plan.c[0], plan.c[1] + 10, plan.c[2]], plan.c, plan.phiE - 8, 40);
    driveIdeal(sim, { c: plan.c, yaw: 0, roll: 0 }, plan.phiE - 8, plan.phiX + sim.p.needleArc + 8, FRAME);
    sim.pullThrough();
    expect(sim.stitches.length).toBe(1);
    expect(sim.input.some((e) => e.k === 'grip')).toBe(true);
    expect(sim.input.some((e) => e.k === 'release')).toBe(true);
    const key = (s: OrSim) => JSON.stringify([s.stitches, s.holes, s.holeD, s.events, s.metrics(), s.grip, s.regrasps]);
    expect(key(replayAttempt(a).sim)).toBe(key(sim));
    const ex = exportAttempt(a);
    expect(ex.format).toBe('dsim-or-poses/5');
    expect(ex.setup?.needle).toBe(TASK_NEEDLES.T1.standard);
    expect(key(replayAttempt(fromExport(JSON.parse(JSON.stringify(ex)))).sim)).toBe(key(sim));
  });
});

describe('Ronde 9 (K7): de draad breekt boven zijn sterkte', () => {
  it('bij dezelfde trekkracht breekt fijne draad eerder dan dikke', () => {
    const p7 = withNeedle(orParams(), needleSpec('pp7_d9_rond'));
    const p4 = withNeedle(orParams(), needleSpec('pp4_h17_rond'));
    const pull = (p: typeof p7) => threadLoad(p, rad(60), 150).tension;
    expect(pull(p7)).toBeGreaterThan(needleSpec('pp7_d9_rond').strength);
    expect(pull(p4)).toBeLessThan(needleSpec('pp4_h17_rond').strength);
  });

  it('hard terugtrekken breekt een 6-0: de steek is verloren; rustig langs het kanaal niet', () => {
    const run = (fast: boolean) => {
      const { sim, plan } = setup('pp6_d13_rond', { at: 0.05 }, 'T1', 1.6);
      driveIdeal(sim, { c: plan.c, yaw: 0, roll: 0 }, plan.phiE - 8, plan.phiX + sim.p.needleArc + 8, FRAME);
      expect(sim.phase).toBe('doorhalen');
      const tr = sim.threadTrack as Vec3;
      const from: Vec3 = [...sim.c];
      const dir: Vec3 = fast ? [-tr[0], -tr[1] * 0.2, -tr[2]] : [tr[0], tr[1], tr[2]];
      const len = Math.hypot(...dir);
      const to: Vec3 = [from[0] + (dir[0] / len) * 30, from[1] + Math.max(0, (dir[1] / len) * 30), from[2] + (dir[2] / len) * 30];
      move(sim, from, to, sim.theta, fast ? 150 : 15);
      return sim;
    };
    const fast = run(true);
    expect(fast.threadBreaks).toBe(1);
    expect(fast.stitches.length).toBe(0);
    expect(fast.events.some((e) => e.kind === 'draadbreuk' && /draad breekt/.test(e.text))).toBe(true);
    const slow = run(false);
    expect(slow.threadBreaks).toBe(0);
    expect(slow.stitches.length).toBe(1);
  });
});

describe('Ronde 9 (K8): eerlijk en vergelijkbaar', () => {
  it('zonder naaldset blijft de oefennaald van ronde 7 en 8: geen naaldvoerder, dezelfde maten', () => {
    const s = new OrSim(orParams(), 'T1');
    expect(s.grip).toBeNull();
    expect(s.metrics().map((m) => m.id)).not.toContain('overpakken');
    expect(s.release()).toBe(false);
    const a = newAttempt('T1');
    expect(a.setup).toBeNull();
  });

  it('de debrief noemt naald, draad, laden, overpakken, armbeweging, kaken, draadbreuk en gatgrootte', () => {
    const { sim, plan } = setup(TASK_NEEDLES.T1.standard, { at: 0.5 }, 'T1', 2.6);
    driveIdeal(sim, { c: plan.c, yaw: 0, roll: 0 }, plan.phiE - 8, plan.phiX + sim.p.needleArc + 8, FRAME);
    sim.pullThrough();
    const m = Object.fromEntries(sim.metrics().map((x) => [x.id, x]));
    expect(m.naald?.note).toContain(needleSpec(TASK_NEEDLES.T1.standard).label);
    expect(m.laden?.note).toMatch(/50 % van de draad naar de punt, 90°/);
    expect(m.overpakken?.value).toBe(sim.regrasps);
    expect(m.arm_kanteling).toBeDefined();
    expect(m.arm_verschuiving).toBeDefined();
    expect(m.gatgrootte?.value).toBeCloseTo(needleSpec(TASK_NEEDLES.T1.standard).wire, 9);
    expect(m.fouten?.note).toMatch(/naaldvoerder in het weefsel 0/);
    expect(m.fouten?.note).toMatch(/draad gebroken 0/);
    expect(m.naald?.note).toMatch(/placeholder/);
  });

  it('annulus: de standaardnaald heeft de maat van ronde 8; een ideale hap met overpakken telt, zonder kaken op het weefsel', () => {
    const spec = needleSpec(TASK_NEEDLES.MA.standard);
    expect(spec.radius).toBeCloseTo(mvParams().needleRadius, 2);
    expect(spec.arc).toBe(mvParams().needleArc);
    const t = new AnnulusTask(mvParams(), undefined, 1, { needle: spec, holder: holderSpec() });
    t.skipLandmarks();
    for (let i = 0; i < 80; i++) t.update(FRAME, [0, 20, 0], 200);
    const b = planBite(t.annulus, t.sim.p.needleRadius, t.annulus.uRT, t.mv.bandTrigone, 3, -10, 1);
    move(t.sim, [b.c[0], b.c[1] + 8, b.c[2]], [b.c[0], b.c[1] + 8, b.c[2]], b.phiE - 8, 40);
    driveIdeal(t, { c: b.c, yaw: b.yaw, roll: b.roll }, b.phiE - 8, b.phiX + t.sim.p.needleArc + 8, FRAME);
    t.pullThrough();
    expect(t.stitches.length).toBe(1);
    expect(t.stitches[0]?.region).toBe('trigoon_rechts');
    expect(t.sim.jawFaults).toBe(0);
    expect(t.sim.regrasps).toBeGreaterThanOrEqual(1);
  });
});
