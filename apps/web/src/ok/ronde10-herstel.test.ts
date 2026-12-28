/**
 * Round 10.0: repair after the review of R2.9 (issue #4). The four cross-probes of the review (K5/K8, K6, K2, K7) as
 * regression tests, plus the three small points. Acceptance criteria M1–M7 of docs/rondes/ronde-10.md. Every test names
 * what `main` (R2.9) gave before the repair.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { defaultRegister } from '@dsim/parameters';
import { attemptOf, exportAttempt, fromExport, modelNote, replayAttempt } from './attempt';
import { driveIdeal, jawLowest, padBite, type Driven, type Grip, type HolderSpec } from './holder';
import { holderSpec, needleSpec, withNeedle, type NeedleId } from './needles';
import { orParams } from './params';
import { indentForce, LOAD_SHOWN_N, LOAD_SOURCES, needlePoint, OK_MODEL, OrSim, type OrParams, type Vec3 } from './sim';
import { FRAME, move } from './test-helpers';

const EVENTS = ['draadbreuk', 'doorgesneden'];

/** A T1 attempt with a needle from the set in the needle holder, past a short noise floor, lowered onto the bite. */
function setup(id: NeedleId, depth = 2.0, holder: Partial<HolderSpec> = {}, grip: Partial<Grip> = {}, params: Partial<OrParams> = {}) {
  const spec = needleSpec(id);
  const h0 = holderSpec();
  const h: HolderSpec = { ...h0, ...holder, grip: { ...h0.grip, ...grip } };
  const p: OrParams = { ...withNeedle(orParams(), spec), noiseFloorS: 1, ...params };
  const sim = new OrSim(p, 'T1', 4242, { needle: spec, holder: h });
  const plan = padBite(p, sim.marker(0).entry[0], depth);
  const park: Vec3 = [plan.c[0], plan.c[1] + 10, plan.c[2]];
  for (let i = 0; i < 80; i++) sim.update(FRAME, park, plan.phiE - 8);
  move(sim, park, plan.c, plan.phiE - 8, 40);
  return { sim, spec, plan, p, holder: h, g: { r: p.needleRadius, arc: p.needleArc } };
}

const jawDepth = (sim: OrSim, h: HolderSpec) => (sim.grip ? -jawLowest(sim.pose(), { r: sim.p.needleRadius, arc: sim.p.needleArc }, sim.grip, h).y : 0);
const metric = (sim: OrSim, id: string) => sim.metrics().find((m) => m.id === id);

/** Turn about a fixed centre without letting go, in steps of `step` degrees. */
function turn(sim: OrSim, c: Vec3, from: number, to: number, step = 1, each?: () => void) {
  for (let th = from; th <= to + 1e-9; th += step) {
    sim.update(FRAME, c, th);
    each?.();
  }
}

describe('Ronde 10.0 (M1): de kaken stuiten (kruisproef K5)', () => {
  it('niet overpakken: de kaken komen niet dieper dan de grens, de naald blijft in het weefsel staan en spatie geeft geen steek', () => {
    // R2.9: the jaws went 2,43 mm deep, one jaw fault and a completed stitch.
    const { sim, plan, p, holder } = setup('pp5_h13_rond');
    let deepest = 0;
    turn(sim, plan.c, plan.phiE - 8, plan.phiX + p.needleArc + 8, 1, () => { deepest = Math.max(deepest, jawDepth(sim, holder)); });
    expect(deepest).toBeGreaterThan(holder.contact - 1e-6);
    expect(deepest).toBeLessThanOrEqual(holder.contact + 1e-6);
    expect(sim.inTissue).toBe(true);
    expect(sim.exited).toBe(false);
    expect(sim.tip()[1]).toBeLessThan(0);
    expect(sim.pullThrough()).toBe(false);
    expect(sim.stitches.length).toBe(0);
    expect(sim.jawFaults).toBe(1);
    expect(sim.events.some((e) => e.kind === 'naaldvoerder' && /kan niet verder/.test(e.text) && /Laat los \(G\)/.test(e.text))).toBe(true);
  });

  it('waar de naald stopt, hangt niet af van de stapgrootte', () => {
    const end = [0.25, 1, 5].map((step) => {
      const { sim, plan, p } = setup('pp5_h13_rond');
      turn(sim, plan.c, plan.phiE - 8, plan.phiX + p.needleArc + 8, step);
      return sim.theta;
    });
    expect(Math.abs((end[0] as number) - (end[1] as number))).toBeLessThan(0.05);
    expect(Math.abs((end[2] as number) - (end[1] as number))).toBeLessThan(0.05);
    // The needle stopped well before the exit (R2.9 turned on to the end).
    const { plan } = setup('pp5_h13_rond');
    expect(end[1] as number).toBeLessThan(plan.phiX - 10);
  });

  it('de naaldvoerder recht omlaag duwen stopt op de grens; terug omhoog gaat meteen', () => {
    const spec = needleSpec('pp5_h13_rond');
    const holder = holderSpec();
    const p = { ...withNeedle(orParams(), spec), noiseFloorS: 1 };
    const sim = new OrSim(p, 'T1', 4242, { needle: spec, holder });
    // The needle hangs with its curve down and the tip level with its centre: the jaws (in the middle) are lowest.
    const at = (y: number): Vec3 => [10, y, 8];
    for (let i = 0; i < 80; i++) sim.update(FRAME, at(p.needleRadius + 4), 360);
    let deepest = 0;
    for (let y = p.needleRadius + 4; y >= p.needleRadius - 2; y -= 0.05) {
      sim.update(FRAME, at(y), 360);
      deepest = Math.max(deepest, jawDepth(sim, holder));
    }
    expect(deepest).toBeLessThanOrEqual(holder.contact + 1e-6);
    expect(jawDepth(sim, holder)).toBeCloseTo(holder.contact, 6);
    expect(sim.c[1]).toBeGreaterThan(p.needleRadius - 2 + 1);
    expect(sim.jawFaults).toBe(1);
    const stuck = sim.c[1];
    sim.update(FRAME, at(stuck + 1), 360);
    expect(sim.c[1]).toBeCloseTo(stuck + 1, 9);
  });

  it('met overpakken lukt dezelfde hap zonder kaakfout, en de poging speelt exact na', () => {
    const { sim, plan, p } = setup('pp5_h13_rond');
    driveIdeal(sim, { c: plan.c, yaw: 0, roll: 0 }, plan.phiE - 8, plan.phiX + p.needleArc + 8, FRAME);
    expect(sim.pullThrough()).toBe(true);
    expect(sim.jawFaults).toBe(0);
    const blocked = setup('pp5_h13_rond');
    turn(blocked.sim, blocked.plan.c, blocked.plan.phiE - 8, blocked.plan.phiX + 20);
    const key = (s: OrSim) => JSON.stringify([s.poses, s.events, s.holes, s.metrics(), s.jawFaults]);
    expect(key(replayAttempt(attemptOf(blocked.sim)).sim)).toBe(key(blocked.sim));
  });
});

describe('Ronde 10.0 (M2): wat getoond wordt, telt mee (kruisproef K8)', () => {
  /** Run an attempt and keep the largest load the panel showed in any frame. */
  function watched(sim: OrSim, run: (step: () => void) => void) {
    let shown = 0;
    let ok = true;
    run(() => {
      shown = Math.max(shown, sim.forcePeak.tissue); // N5 L16
      if (sim.forcePeak.tissue > Math.max(...Object.values(sim.loadPeaks)) + 0) ok = false; // N5 L16
    });
    return { shown, ok };
  }

  it('de kaken met een ruime grens: 4,89 N in het paneel staat ook in de debrief', () => {
    // R2.9: the panel showed 4,89 N (jaws), the debrief 0,02 N.
    const { sim, plan, p } = setup('pp5_h13_rond', 2.0, { contact: 5 });
    const w = watched(sim, (step) => turn(sim, plan.c, plan.phiE - 8, plan.phiX + p.needleArc + 8, 1, step));
    expect(w.ok).toBe(true);
    expect(w.shown).toBeGreaterThan(4.5);
    expect(sim.loadPeaks.kaken).toBe(w.shown);
    expect(Math.max(...Object.values(sim.loadPeaks))).toBe(w.shown);
    const row = metric(sim, 'belasting_bronnen');
    expect(row?.value).toBe(w.shown);
    expect(row?.note).toMatch(/kaken van de naaldvoerder 4,[89]\d? N/);
    // The lateral and thread maximum keeps its meaning and says so.
    expect(metric(sim, 'piekkracht')?.value).toBe(sim.peakForce);
    expect(metric(sim, 'piekkracht')?.label).toMatch(/zijwaartse belasting en draadbelasting/);
  });

  it('in elk beeld van drie andere pogingen: getoond ≤ bijgehouden, en na afloop bitgelijk', () => {
    // The textbook stitch with regrasping.
    const a = setup('pp5_h13_rond');
    const wa = watched(a.sim, (step) => {
      // The physics itself, with a look at every frame (driveIdeal finds the sim behind the driver).
      const driver: Driven & { sim: OrSim } = {
        sim: a.sim,
        update: (dt, c, th, y, r) => { a.sim.update(dt, c, th, y, r); step(); },
        release: () => a.sim.release(),
        grasp: (x, y) => a.sim.grasp(x, y),
      };
      driveIdeal(driver, { c: a.plan.c, yaw: 0, roll: 0 }, a.plan.phiE - 8, a.plan.phiX + a.p.needleArc + 8, FRAME);
    });
    // Pulling sideways until the tissue tears.
    const b = setup('pp5_h13_rond');
    const wb = watched(b.sim, (step) => {
      turn(b.sim, b.plan.c, b.plan.phiE - 8, b.plan.phiE + 30, 1, step);
      for (let i = 1; i <= 120; i++) { b.sim.update(FRAME, [b.plan.c[0] + (4 * i) / 120, b.plan.c[1], b.plan.c[2]], b.plan.phiE + 30); step(); }
    });
    expect(b.sim.tears).toBeGreaterThan(0);
    // Pulling the thread through at an angle.
    const c = setup('pp5_h13_rond');
    driveIdeal(c.sim, { c: c.plan.c, yaw: 0, roll: 0 }, c.plan.phiE - 8, c.plan.phiX + c.p.needleArc + 8, FRAME);
    expect(c.sim.phase).toBe('doorhalen');
    const c0: Vec3 = [...c.sim.c];
    const wc = watched(c.sim, (step) => { for (let i = 1; i <= 240 && c.sim.phase === 'doorhalen'; i++) { c.sim.update(1 / 240, [c0[0], c0[1], c0[2] - (20 * i) / 240], c.sim.theta); step(); } });
    for (const [w, s] of [[wa, a.sim], [wb, b.sim], [wc, c.sim]] as const) {
      expect(w.ok).toBe(true);
      expect(w.shown).toBeGreaterThan(0);
      expect(Math.max(...Object.values(s.loadPeaks))).toBe(w.shown);
      const note = metric(s, 'belasting_bronnen')?.note ?? '';
      // Every source that came above what the debrief shows as zero is named with its maximum.
      for (const src of LOAD_SOURCES) if (s.loadPeaks[src] >= LOAD_SHOWN_N) expect(note).toContain(`${s.loadPeaks[src].toFixed(2).replace('.', ',')} N`);
    }
    expect(a.sim.loadPeaks.punt).toBeGreaterThan(0);
    expect(a.sim.loadPeaks.overkant).toBeGreaterThan(0);
    expect(b.sim.loadPeaks.zijwaarts).toBeGreaterThanOrEqual(b.p.tearForce - 1e-9); expect(b.sim.loadPeaks.zijwaarts).toBeLessThanOrEqual(1.01 * b.p.tearForce); // N5 L7
    expect(wc.shown).toBe(c.sim.loadPeaks.draad);
  });
});

describe('Ronde 10.0 (M3): drie toestanden na het loslaten (kruisproef K6)', () => {
  it('een vrij stuk dat met deze bek niet te pakken is, heet niet "helemaal in het weefsel"', () => {
    // R2.9: 1,04 mm of the needle free, the message said "helemaal in het weefsel" and one needle counted as buried.
    const { sim, plan, p } = setup('pp7_d9_rond');
    driveIdeal(sim, { c: plan.c, yaw: 0, roll: 0 }, plan.phiE - 8, plan.phiX + p.needleArc + 8, FRAME);
    expect(sim.grip).toBeNull();
    expect(sim.freeLength()).toBeGreaterThan(0.9);
    expect(sim.freeLength()).toBeLessThan(1.2);
    // Review R10.0 (B3): the routine grasps at the exact best place, so the swage ends at 0,90 mm instead of 0,96 mm.
    expect(sim.swage()[1]).toBeGreaterThan(0.85);
    expect(sim.reach()).toBe('niet_te_pakken');
    expect(sim.events.some((e) => /steekt nog 1,0 mm van de naald uit het weefsel/.test(e.text) && /niet te pakken/.test(e.text))).toBe(true);
    expect(sim.events.some((e) => /helemaal in het weefsel/.test(e.text))).toBe(false);
    expect(sim.pullThrough()).toBe(false);
    expect(sim.buried).toBe(0);
    expect(sim.unreachable).toBe(1);
    expect(sim.stitches.length).toBe(0);
    expect(metric(sim, 'fouten')?.note).toMatch(/naald niet meer te pakken 1/);
    expect(metric(sim, 'fouten')?.note).toMatch(/naald in het weefsel verdwenen 0/);
    expect(metric(sim, 'fouten')?.value).toBeGreaterThanOrEqual(1);
  });

  it('dezelfde naald helemaal onder het oppervlak: verdwenen (met een ruime kaakgrens, anders stuiten de kaken eerder)', () => {
    const { sim, plan, p } = setup('pp7_d9_rond', 2.8, { contact: 5 }, { at: 0.06 });
    // In a bite of 2,8 mm the arc below the surface is longer than the needle: turn until all of it is under.
    const under = (plan.phiE + p.needleArc + plan.phiX) / 2;
    turn(sim, plan.c, plan.phiE - 8, under);
    expect(sim.release()).toBe(true);
    let above = 0;
    for (let i = 0; i <= 400; i++) if (needlePoint(sim.c, p.needleRadius, sim.theta - (p.needleArc * i) / 400, sim.frame)[1] > 0) above++;
    expect(above).toBe(0);
    expect(sim.freeLength()).toBe(0);
    expect(sim.reach()).toBe('in_weefsel');
    expect(sim.events.some((e) => /helemaal in het weefsel/.test(e.text))).toBe(true);
    expect(sim.pullThrough()).toBe(false);
    expect(sim.buried).toBe(1);
    expect(sim.unreachable).toBe(0);
  });

  it('dezelfde naald na de uitsteek met genoeg vrij: te pakken; en zonder overpakken lukt de hap van K6 niet meer', () => {
    const { sim, plan } = setup('pp7_d9_rond', 1.0, {}, { at: 0.08 });
    turn(sim, plan.c, plan.phiE - 8, plan.phiX + 12);
    expect(sim.exited).toBe(true);
    expect(sim.release()).toBe(true);
    expect(sim.reach()).toBe('te_pakken');
    // R2.9: without regrasping the bite of K6 was completed with one jaw fault.
    const k6 = setup('pp7_d9_rond');
    turn(k6.sim, k6.plan.c, k6.plan.phiE - 8, k6.plan.phiX + k6.p.needleArc + 8);
    k6.sim.pullThrough();
    expect(k6.sim.stitches.length).toBe(0);
    expect(k6.sim.jawFaults).toBe(1);
  });
});

describe('Ronde 10.0 (M4): een gat is zo groot als het is (kruisproef K2)', () => {
  /** Prick straight down, back out through the same hole, and prick again `dx` mm to the side (and `dz` along the needle plane). */
  function twice(id: NeedleId, dx: number, dz = 0, tearFirst = 0) {
    const spec = needleSpec(id);
    const p = { ...withNeedle(orParams(), spec), noiseFloorS: 1 };
    const sim = new OrSim(p, 'T1', 4242, { needle: spec, holder: holderSpec() });
    const x0 = -4;
    const z0 = -3.5 + p.needleRadius;
    const at = (x: number, y: number, z = z0): Vec3 => [x, y, z];
    for (let i = 0; i < 80; i++) sim.update(FRAME, at(x0, 6), 180);
    const down = (x: number, z = z0) => { for (let y = 6; y >= -1.2 && sim.phase !== 'in'; y -= 0.01) sim.update(FRAME, at(x, y, z), 180); };
    down(x0);
    const first = sim.current?.punctureForce ?? null;
    if (tearFirst > 0) for (let i = 1; i <= 200; i++) sim.update(FRAME, at(x0 + (tearFirst * i) / 200, sim.c[1]), 180);
    const xUp = x0 + tearFirst;
    for (let y = sim.c[1]; y <= 3; y += 0.01) sim.update(FRAME, at(xUp, y), 180);
    for (let i = 1; i <= 40; i++) sim.update(FRAME, at(xUp + ((x0 + dx - xUp) * i) / 40, 3, z0 + (dz * i) / 40), 180);
    const before = sim.events.length;
    down(x0 + dx, z0 + dz);
    const last = sim.events.slice(before).filter((e) => e.kind === 'insteek').at(-1)?.text ?? '';
    return { sim, first, last, spec };
  }

  it('hetzelfde midden hergebruikt het gat; op 0,8 mm afstand een tweede prik en een tweede gat', () => {
    // R2.9: one hole of 0,131 mm up to 0,99 mm away, "Terug in een bestaand gat".
    const same = twice('pp7_d9_rond', 0);
    expect(same.sim.holes.length).toBe(1);
    expect(same.last).toMatch(/Terug in een bestaand gat/);
    const apart = twice('pp7_d9_rond', 0.8);
    expect(apart.sim.holes.length).toBe(2);
    expect(apart.sim.holeD.map((d) => +d.toFixed(3))).toEqual([0.131, 0.131]);
    expect(apart.last).toMatch(/geprikt na 0,1 mm indrukken bij 0,10 N/);
    expect(apart.sim.retractions).toBe(1);
  });

  it('de omslag ligt bij de halve gatbreedte plus de halve naalddikte; bij een omgekeerd snijdende naald verder', () => {
    const round = needleSpec('pp7_d9_rond');
    expect((round.hole + round.wire) / 2).toBeCloseTo(0.131, 3);
    expect(twice('pp7_d9_rond', 0.1).sim.holes.length).toBe(1);
    expect(twice('pp7_d9_rond', 0.16).sim.holes.length).toBe(2);
    const cut = needleSpec('pp4_h17_snijdend');
    const edge = (cut.hole + cut.wire) / 2;
    expect(edge).toBeGreaterThan(0.4);
    expect(twice('pp4_h17_snijdend', edge - 0.05).sim.holes.length).toBe(1);
    expect(twice('pp4_h17_snijdend', edge + 0.05).sim.holes.length).toBe(2);
  });

  it('langs een scheur: hergebruik over de hele lengte, ernaast niet', () => {
    const along = twice('pp7_d9_rond', 1.5, 0, 3);
    expect(along.sim.tears).toBe(1);
    expect((along.sim.holes[0] as Vec3[]).length).toBeGreaterThan(1);
    expect(along.sim.holes.length).toBe(1);
    expect(along.last).toMatch(/Terug in een bestaand gat/);
    const beside = twice('pp7_d9_rond', 1.5, 0.4, 3);
    expect(beside.sim.holes.length).toBe(2);
  });
});

describe('Ronde 10.0 (M5): dezelfde beweging, dezelfde schade (kruisproef K7)', () => {
  /** A stitch up to pulling the thread, then the needle centre along a straight line at a speed, in steps of `dts`. */
  function pull(id: NeedleId, grip: Partial<Grip>, depth: number, dir: (track: Vec3) => Vec3, speed: number, length: number, dts: (i: number) => number) {
    const { sim, plan, p } = setup(id, depth, {}, grip);
    driveIdeal(sim, { c: plan.c, yaw: 0, roll: 0 }, plan.phiE - 8, plan.phiX + p.needleArc + 8, FRAME);
    expect(sim.phase).toBe('doorhalen');
    const d = dir(sim.threadTrack as Vec3);
    const n = Math.hypot(d[0], d[1], d[2]);
    const c0: Vec3 = [...sim.c];
    const before = sim.events.length;
    let t = 0;
    const total = length / speed;
    for (let i = 0; t < total - 1e-12 && sim.phase === 'doorhalen'; i++) {
      const dt = Math.min(dts(i), total - t);
      t += dt;
      const s = speed * t;
      sim.update(dt, [c0[0] + (d[0] / n) * s, c0[1] + (d[1] / n) * s, c0[2] + (d[2] / n) * s], sim.theta);
    }
    const first = sim.events.slice(before).find((e) => EVENTS.includes(e.kind))?.kind ?? null;
    return { first, damage: sim.lastDamage, sim };
  }
  const RATES: [string, (i: number) => number][] = [
    ['10/s', () => 1 / 10], ['30/s', () => 1 / 30], ['60/s', () => 1 / 60], ['120/s', () => 1 / 120],
    ['onregelmatig', (i) => [0.004, 0.031, 0.012, 0.05, 0.008][i % 5] as number],
  ];
  const REFERENCE = () => 1 / 1000;

  function sameAtEveryRate(run: (dts: (i: number) => number) => ReturnType<typeof pull>, expected: string) {
    const ref = run(REFERENCE);
    expect(ref.first).toBe(expected);
    const d0 = ref.damage as NonNullable<OrSim['lastDamage']>;
    for (const [name, dts] of RATES) {
      const r = run(dts);
      expect(r.first, name).toBe(expected);
      const d = r.damage as NonNullable<OrSim['lastDamage']>;
      expect(Math.abs(d.tension - d0.tension) / d0.tension, `${name}: trekkracht`).toBeLessThan(0.05);
      expect(Math.abs(d.bridge - d0.bridge) / d0.bridge, `${name}: weefselbrug`).toBeLessThan(0.05);
      expect(Math.abs(d.pulled - d0.pulled), `${name}: doorgetrokken lengte`).toBeLessThan(0.5);
    }
    return d0;
  }

  /** 85° to the track, in the needle plane, towards the wound. */
  const towardWound = (t: Vec3): Vec3 => {
    let m: Vec3 = [0, -t[2], t[1]];
    if (m[2] > 0) m = [0, t[2], -t[1]];
    const a = (85 * Math.PI) / 180;
    return [0, Math.cos(a) * t[1] + Math.sin(a) * m[1], Math.cos(a) * t[2] + Math.sin(a) * m[2]];
  };

  it('gevlochten polyester 4-0, 30 mm op 85° naar de wond met 175 mm/s: overal doorsnijden, met dezelfde pieken', () => {
    // R2.9: thread break at 10 and 30 steps per second, cut-through at 60 and 120; peak tension 6,44 to 4,07 N.
    const d = sameAtEveryRate((dts) => pull('pe4_h17_rond', {}, 2.0, towardWound, 175, 30, dts), 'doorgesneden');
    const p = withNeedle(orParams(), needleSpec('pe4_h17_rond'));
    // The damage is recorded where the load reaches its limit, not where the frame happened to end.
    expect(d.bridge).toBeCloseTo(p.cutThroughForce, 6);
    expect(d.tension).toBeLessThan(needleSpec('pe4_h17_rond').strength);
  });

  it('beide grenzen binnen één stap van 0,1 s: de weefselbrug eerst (4-0), de draad eerst (6-0, recht terug)', () => {
    const p4 = withNeedle(orParams(), needleSpec('pe4_h17_rond'));
    // The end of the first step of 0,1 s lies beyond both limits: the order must come from the path, not from the code.
    const first = pull('pe4_h17_rond', {}, 2.0, towardWound, 175, 30, () => 0.1);
    expect(first.first).toBe('doorgesneden');
    expect(first.sim.threadBreaks).toBe(0);
    expect(p4.cutThroughForce).toBeLessThan(needleSpec('pe4_h17_rond').strength);
    // Straight back over the entry, level (as in the test of round 9 for a suture that breaks).
    const back = (t: Vec3): Vec3 => [-t[0], 0, -t[2]];
    const d = sameAtEveryRate((dts) => pull('pp6_d13_rond', { at: 0.05 }, 1.6, back, 150, 30, dts), 'draadbreuk');
    expect(d.tension).toBeCloseTo(needleSpec('pp6_d13_rond').strength, 6);
    const coarse = pull('pp6_d13_rond', { at: 0.05 }, 1.6, back, 150, 30, () => 0.1);
    expect(coarse.first).toBe('draadbreuk');
    expect(coarse.sim.cutThroughs).toBe(0);
  });
});

describe('Ronde 10.0 (M7): drie kleine punten uit de review', () => {
  it('de debrief toont het laden bij elke insteek, ook van een afgebroken hap, in volgorde', () => {
    // R2.9: only the unique loads of completed stitches (here: one).
    const { sim, plan, p } = setup('pp5_h13_rond', 2.0, {}, {}, { t1Stitches: 3 });
    driveIdeal(sim, { c: plan.c, yaw: 0, roll: 0 }, plan.phiE - 8, plan.phiX + p.needleArc + 8, FRAME);
    expect(sim.pullThrough()).toBe(true);
    // A bite on one side of the wound with another load: no stitch, taken away with the spacebar.
    expect(sim.grasp(0.3, 90)).toBe(true);
    const side = padBite(p, sim.marker(1).entry[0], 1.2);
    const c: Vec3 = [side.c[0], side.c[1], -6];
    move(sim, [...sim.c] as Vec3, [c[0], c[1] + 6, c[2]], side.phiE - 8, 60);
    move(sim, [c[0], c[1] + 6, c[2]], c, side.phiE - 8, 60);
    turn(sim, c, side.phiE - 8, side.phiX + 10);
    expect(sim.current?.fault).toBe('zijde');
    expect(sim.pullThrough()).toBe(false);
    expect(sim.stitches.length).toBe(1);
    // The second stitch with the first load again.
    expect(sim.grasp(0.5, 90)).toBe(true);
    const b = padBite(p, sim.marker(1).entry[0], 2.0);
    move(sim, [...sim.c] as Vec3, [b.c[0], b.c[1] + 8, b.c[2]], b.phiE - 8, 60);
    move(sim, [b.c[0], b.c[1] + 8, b.c[2]], b.c, b.phiE - 8, 60);
    driveIdeal(sim, { c: b.c, yaw: 0, roll: 0 }, b.phiE - 8, b.phiX + p.needleArc + 8, FRAME);
    expect(sim.pullThrough()).toBe(true);
    expect(sim.stitches.length).toBe(2);
    expect(sim.loads.map((l) => l.at)).toEqual([0.5, 0.3, 0.5]);
    const note = metric(sim, 'laden')?.note ?? '';
    expect(note).toMatch(/1: 50 % van de draad naar de punt, 90° \(loodrecht\); 2: 30 % van de draad naar de punt, 90° \(loodrecht\); 3: 50 % van de draad naar de punt, 90° \(loodrecht\)/);
  });

  it('de beoordelingsregels staan in het register (placeholder) en het debriefdoel volgt de standaardlading', () => {
    const reg = defaultRegister();
    for (const [id, value] of [['or.tip_zone_deg', 12], ['or.cut_toward_wound_deg', 60]] as const) {
      const e = reg.byId.get(id)?.[0];
      expect(e?.value, id).toBe(value);
      expect(e?.validation_status).toBe('placeholder');
    }
    expect(orParams().tipZoneDeg).toBe(12);
    expect(orParams().cutTowardWoundDeg).toBe(60);
    const src = readFileSync(new URL('./sim.ts', import.meta.url), 'utf8');
    expect(src).not.toMatch(/TIP_ZONE_DEG\s*=|TOWARD_WOUND\s*=/);
    expect(src).not.toMatch(/target: 'midden, 90°/);
    const a = setup('pp5_h13_rond');
    expect(metric(a.sim, 'laden')?.target).toMatch(/50 % van de draad naar de punt, 90° \(loodrecht\)/);
    const b = setup('pp5_h13_rond', 2.0, {}, { at: 0.4, angle: 80 });
    expect(metric(b.sim, 'laden')?.target).toMatch(/40 % van de draad naar de punt, 80°/);
  });

  it('de melding bij terugveren zegt wat er gebeurde, zonder het aan het laden toe te schrijven', () => {
    const { sim, plan } = setup('pp5_h13_rond', 1.8);
    turn(sim, plan.c, plan.phiE - 8, plan.phiE + 30);
    const pushed: Vec3 = [plan.c[0], plan.c[1], plan.c[2] + 0.8];
    move(sim, plan.c, pushed, plan.phiE + 30, 5);
    expect(sim.release()).toBe(true);
    const text = sim.events.find((e) => /terug naar zijn eigen spoor/.test(e.text))?.text ?? '';
    expect(text).toMatch(/schiet de naald 0,\d mm terug naar zijn eigen spoor/);
    expect(text).toMatch(/uit zijn boog geduwd/);
    expect(text).not.toMatch(/[Ll]aad|laden/);
  });
});

describe('Ronde 10.0 (M6, beslispunt 14): de versie van het model in de export', () => {
  it('de export noemt het model; de formaatnummers blijven; een export zonder dat veld speelt af met een melding', () => {
    const { sim, plan, p } = setup('pp5_h13_rond');
    driveIdeal(sim, { c: plan.c, yaw: 0, roll: 0 }, plan.phiE - 8, plan.phiX + p.needleArc + 8, FRAME);
    sim.pullThrough();
    const ex = JSON.parse(JSON.stringify(exportAttempt(attemptOf(sim))));
    expect(ex.model).toBe(OK_MODEL);
    expect(OK_MODEL).toMatch(/^ok-10\.3a/); // N5 L12 · P7 M1 · Q7 R1 · L16 V1 · L24 X1
    expect(ex.format).toBe('dsim-or-poses/5');
    expect(exportAttempt(attemptOf(new OrSim(orParams(), 'T1'))).format).toBe('dsim-or-poses/4');
    expect(modelNote(ex)).toBeNull();
    const old = { ...ex };
    delete old.model;
    // An export of R2.9 has no rules in its parameters yet: they come from the register.
    delete old.params.tipZoneDeg;
    delete old.params.cutTowardWoundDeg;
    expect(modelNote(old)).toMatch(/ouder model/);
    expect(modelNote(old)).toMatch(/kan verschillen/);
    expect(modelNote({ ...ex, model: 'ok-99' })).toMatch(/ander model/);
    const b = fromExport(old);
    expect(b.sim.stitches.length).toBe(1);
    expect(b.sim.p.tipZoneDeg).toBe(12);
    expect(JSON.stringify(b.sim.metrics())).toBe(JSON.stringify(sim.metrics()));
  });

  it('de kracht van de kaken op de grens is die van het kussen bij die indrukking', () => {
    const { sim, plan, p, holder } = setup('pp5_h13_rond');
    turn(sim, plan.c, plan.phiE - 8, plan.phiX);
    expect(sim.loadPeaks.kaken).toBeCloseTo(indentForce(p, holder.contact), 5);
  });
});
