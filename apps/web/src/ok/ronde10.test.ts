/**
 * Round 10.1: a second hand on the desktop. The forceps is a second instrument with its own pose and opening, next to
 * the needle holder: it moves, opens and closes, presses the tissue in, and is recorded and replayed with the needle.
 * It does not grasp anything yet (10.2) and does not change the needle's physics (10.3). Acceptance criteria L1–L9 of
 * docs/rondes/ronde-10.md; the desktop controls (L3) are checked end to end.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { defaultRegister } from '@dsim/parameters';
import { AnnulusTask, driveBite, mvParams, planBite } from './annulus';
import { attemptOf, changedStitchInputs, exportAttempt, fromExport, newAttempt, replayAttempt, restoreBefore, type Attempt } from './attempt';
import { FORCEPS_SPEED, forcepsAxis, ForcepsHand, forcepsTips, stepOpening, type ForcepsPose } from './forceps';
import { dist, dot, sub } from './geometry';
import { driveIdeal, holderAxis, padBite, type Driven } from './holder';
import { forcepsSpec, holderSpec, needleSpec, TASK_NEEDLES, withNeedle } from './needles';
import { orParams } from './params';
import { drawSizes } from './scale';
import { indentForce, needlePoint, OrSim, type OkInput, type OrParams, type TaskId, type Vec3 } from './sim';
import { FRAME } from './test-helpers';

const PINCET = ['pincet_weg', 'pincet_gesloten', 'pincet_druk'];
const REFS = ['r10-0-oefennaald-formaat4', 'r10-0-kussen-formaat5', 'r10-0-annulus-formaat5'];

/** A T1 attempt with the standard needle in the holder and the forceps, past a short noise floor, parked above the bite. */
function setup(depth = 2.0, params: Partial<OrParams> = {}) {
  const spec = needleSpec(TASK_NEEDLES.T1.standard);
  const forceps = forcepsSpec('T1');
  const p: OrParams = { ...withNeedle(orParams(), spec), noiseFloorS: 1, ...params };
  const sim = new OrSim(p, 'T1', 4242, { needle: spec, holder: holderSpec(), forceps });
  const plan = padBite(p, sim.marker(0).entry[0], depth);
  const park: Vec3 = [plan.c[0], plan.c[1] + 10, plan.c[2]];
  for (let i = 0; i < 80; i++) sim.update(FRAME, park, plan.phiE - 8);
  for (let i = 1; i <= 30; i++) sim.update(FRAME, [park[0], park[1] - (10 * i) / 30, park[2]], plan.phiE - 8);
  return { sim, spec, forceps, plan, p };
}

const at = (base: ForcepsPose, p: Vec3, open = base.open, more: Partial<ForcepsPose> = {}): ForcepsPose => ({ ...base, ...more, p: [p[0], p[1], p[2]], open });

/**
 * A forceps that keeps busy next to the wound: it moves about, presses the tissue in three times, and closes and opens.
 * Frame i gives its pose; the same script is used for different stitches.
 */
function busy(base: ForcepsPose, i: number): ForcepsPose {
  const k = i % 240;
  const x = -9 + 3 * Math.sin(i / 37);
  const z = 6 + 2 * Math.cos(i / 53);
  const y = k < 60 ? 3 - (3.8 * k) / 60 : k < 120 ? -0.8 : k < 180 ? -0.8 + (3.8 * (k - 120)) / 60 : 3;
  const open = Math.max(0, Math.min(base.open, base.open * (0.5 + 0.5 * Math.cos(i / 29))));
  return { p: [x, y, z], yaw: base.yaw + 10 * Math.sin(i / 41), pitch: base.pitch, turn: 25 * Math.sin(i / 61), open: open < 0.4 ? 0 : open };
}

/** Drive a whole stitch with regrasping, with the forceps following a script and a duration per frame. */
function stitch(sim: OrSim, c: Vec3, from: number, to: number, f: (i: number) => ForcepsPose | undefined, dt: (i: number) => number = () => FRAME, each?: () => void) {
  let i = sim.input.length;
  const driver: Driven & { sim: OrSim } = {
    sim,
    update: (_dt, cc, th, y, r) => { sim.update(dt(i), cc, th, y, r, f(i)); i++; each?.(); },
    release: () => sim.release(),
    grasp: (x, y) => sim.grasp(x, y),
  };
  driveIdeal(driver, { c, yaw: 0, roll: 0 }, from, to, FRAME);
}

const needleSide = (s: OrSim) => JSON.stringify([
  s.stitches, s.holes, s.holeD, s.events.filter((e) => e.kind !== 'pincet' && !/te hard/.test(e.text)), s.metrics().filter((m) => ![...PINCET, 'pincet_te_hard'].includes(m.id)).map((m) => (m.id === 'fouten' ? (m.value as number) - s.teHard : m)), // L24 X5: pressing too hard is a fault of the forceps
  s.grip, s.regrasps, s.loadPeaks, s.peakForce, s.phase, s.c, s.theta,
]);

describe('Ronde 10.1 (L1): het pincet bestaat', () => {
  it('de twee punten volgen uit de stand: de opening ertussen, het werkpunt in het midden, loodrecht op het pincet', () => {
    const poses: ForcepsPose[] = [
      { p: [0, 3, 0], yaw: 0, pitch: 45, turn: 0, open: 0 },
      { p: [-8, 1.5, 4], yaw: 30, pitch: 60, turn: 0, open: 0 },
      { p: [5, 0.2, -3], yaw: -70, pitch: 20, turn: 40, open: 0 },
      { p: [2, 6, 2], yaw: 140, pitch: 90, turn: -90, open: 0 },
      { p: [-3, -0.5, 1], yaw: 10, pitch: 75, turn: 180, open: 0 },
    ];
    for (const base of poses) {
      for (const open of [0, 2.5, 8]) {
        const pose = { ...base, open };
        const [t1, t2] = forcepsTips(pose);
        expect(Math.abs(dist(t1, t2) - open)).toBeLessThan(1e-9);
        for (let k = 0; k < 3; k++) expect(Math.abs(((t1[k] as number) + (t2[k] as number)) / 2 - (base.p[k] as number))).toBeLessThan(1e-9);
        const { a, o } = forcepsAxis(pose);
        expect(Math.abs(Math.hypot(a[0], a[1], a[2]) - 1)).toBeLessThan(1e-12);
        expect(Math.abs(dot(a, o))).toBeLessThan(1e-12);
        if (open > 0) expect(Math.abs(dot(sub(t2, t1), a))).toBeLessThan(1e-9);
        // The hand is never below the tips.
        expect(a[1]).toBeGreaterThanOrEqual(-1e-12);
      }
    }
  });

  it('alle maten staan in het register als placeholder en komen zo in de simulatie en in beeld', () => {
    const reg = defaultRegister();
    const spec = forcepsSpec('T1');
    for (const [id, value] of [['pincet.punt_breedte_mm', spec.tipWidth], ['pincet.punt_dikte_mm', spec.tipThickness], ['pincet.opening_max_mm', spec.maxOpening], ['pincet.lengte_mm', spec.length]] as const) {
      const e = reg.byId.get(id)?.[0];
      expect(e, id).toBeDefined();
      expect(e?.value).toBe(value);
      expect(e?.validation_status).toBe('placeholder');
      expect(value).toBeGreaterThan(0);
    }
    const { sim } = setup();
    const sizes = drawSizes(sim, 0.05);
    expect(sizes.forceps).toEqual({ tipWidth: spec.tipWidth, tipThickness: spec.tipThickness, length: spec.length, opening: spec.maxOpening });
    expect(drawSizes(new OrSim(orParams(), 'T1'), 0.05).forceps).toBeNull();
  });

  it('in T0, T1 en de annulus staat het pincet open, boven het weefsel, aan de andere kant van het naaldvlak dan de naaldvoerder', () => {
    for (const task of ['T0', 'T1', 'MA'] as TaskId[]) {
      const a = newAttempt(task, { needle: TASK_NEEDLES[task].standard, forceps: true });
      const sim = a.sim;
      const f = sim.forceps as ForcepsPose;
      expect(f, task).not.toBeNull();
      expect(f.open).toBe(forcepsSpec(task).maxOpening);
      for (const tip of forcepsTips(f)) expect(tip[1]).toBeGreaterThan(1);
      expect(sim.forcepsForce).toBe(0);
      // The needle holder goes to the hand on one side of the needle plane, the forceps stands and goes on the other.
      const g = { r: sim.p.needleRadius, arc: sim.p.needleArc };
      const h = holderAxis(sim.pose(), g, sim.grip as NonNullable<OrSim['grip']>);
      const n = h.n;
      const side = Math.sign(dot(h.a, n));
      expect(side).not.toBe(0);
      expect(Math.sign(dot(sub(f.p, sim.c), n))).toBe(-side);
      expect(Math.sign(dot(forcepsAxis(f).a, n))).toBe(-side);
    }
    // Without the forceps in the setup there is none (the attempts of rounds 7 to 9 and of subgoal 10.0).
    expect(newAttempt('T1', { needle: TASK_NEEDLES.T1.standard }).sim.forceps).toBeNull();
  });
});

describe('Ronde 10.1 (L2): onafhankelijk', () => {
  it('dezelfde steek met een stilstaand en met een bewegend, drukkend en sluitend pincet: naald, steken, gaten, krachten en naaldmaten gelijk', () => {
    const run = (moving: boolean) => {
      const { sim, plan, p, forceps } = setup();
      const forces: [number, number, string][] = [];
      stitch(sim, plan.c, plan.phiE - 8, plan.phiX + p.needleArc + 8, (i) => (moving ? busy(forceps.start, i) : undefined), undefined, () => forces.push([sim.force.tissue, sim.force.needle, sim.force.kind]));
      sim.pullThrough();
      return { sim, forces };
    };
    const still = run(false);
    const moving = run(true);
    expect(still.sim.stitches.length).toBe(1);
    expect(still.sim.regrasps).toBe(2);
    expect(moving.sim.forcepsPeak).toBeGreaterThan(0.5);
    expect(moving.sim.forcepsClosures).toBeGreaterThan(0);
    expect(still.sim.forcepsPeak).toBe(0);
    expect(needleSide(moving.sim)).toBe(needleSide(still.sim));
    expect(JSON.stringify(moving.forces)).toBe(JSON.stringify(still.forces));
  });

  it('dezelfde pincetbeweging bij twee verschillende steken geeft dezelfde standen en krachten van het pincet', () => {
    const run = (depth: number) => {
      const { sim, plan, p, forceps } = setup(depth);
      const seen: unknown[] = [];
      stitch(sim, plan.c, plan.phiE - 8, plan.phiE + 100, (i) => busy(forceps.start, i), undefined, () => seen.push([sim.forceps, sim.forcepsForce, sim.deform.forceps]));
      return { seen: seen.slice(0, 200), p };
    };
    expect(JSON.stringify(run(2.0).seen)).toBe(JSON.stringify(run(1.4).seen));
  });

  it('in elke fase van de steek, ook met de naald losgelaten: verplaatsen, sluiten en openen lukt en de naald blijft zoals hij was', () => {
    const { sim, plan, p, forceps } = setup();
    const seen = new Set<string>();
    const interlude = (name: string) => {
      if (seen.has(name)) return;
      seen.add(name);
      const before = JSON.stringify([sim.phase, sim.c, sim.theta, sim.yaw, sim.roll, sim.grip, sim.holes, sim.stitches.length]);
      const hand = new ForcepsHand(forceps);
      hand.toggle();
      for (let k = 0; k < 40; k++) {
        hand.pose.p = [-9 + 0.1 * k, k < 20 ? 3 - 0.2 * k : -1 + 0.2 * (k - 20), 6];
        if (k === 25) hand.toggle();
        const f = hand.step(FRAME);
        sim.update(FRAME, sim.c, sim.theta, sim.yaw, sim.roll, f);
        expect(sim.forceps, name).toEqual(f);
      }
      expect(JSON.stringify([sim.phase, sim.c, sim.theta, sim.yaw, sim.roll, sim.grip, sim.holes, sim.stitches.length]), name).toBe(before);
    };
    let i = 0;
    const driver: Driven & { sim: OrSim } = {
      sim,
      update: (dt, c, th, y, r) => { sim.update(dt, c, th, y, r, i++ % 2 ? forceps.start : undefined); interlude(sim.grip ? sim.phase : 'losgelaten'); },
      release: () => { const ok = sim.release(); if (ok) interlude('losgelaten'); return ok; },
      grasp: (x, y) => sim.grasp(x, y),
    };
    driveIdeal(driver, { c: plan.c, yaw: 0, roll: 0 }, plan.phiE - 8, plan.phiX + p.needleArc + 8, FRAME);
    expect([...seen].sort()).toEqual(['doorhalen', 'in', 'indrukken', 'losgelaten', 'uitdraaien', 'uittenten', 'vrij']);
    // A fresh needle after the stitch does not move the forceps.
    const pose = JSON.stringify(sim.forceps);
    expect(sim.pullThrough()).toBe(true);
    expect(sim.resets).toBe(1);
    expect(JSON.stringify(sim.forceps)).toBe(pose);
  });
});

describe('Ronde 10.1 (L4): openen en sluiten', () => {
  it('de opening loopt met een vaste snelheid naar het doel, zonder sprong, ook bij wisselende beeldduur; onderweg keert C om', () => {
    const spec = forcepsSpec('T1');
    const dts = [0.004, 0.031, 0.012, 0.05, 0.008, 0.02];
    const hand = new ForcepsHand(spec);
    expect(hand.pose.open).toBe(spec.maxOpening);
    hand.toggle();
    let t = 0;
    let prev = hand.pose.open;
    for (let i = 0; hand.pose.open > 0 && i < 1000; i++) {
      const dt = dts[i % dts.length] as number;
      const f = hand.step(dt);
      t += dt;
      expect(f.open).toBeLessThanOrEqual(prev);
      expect(prev - f.open).toBeLessThanOrEqual(FORCEPS_SPEED * dt + 1e-12);
      prev = f.open;
    }
    expect(hand.pose.open).toBe(0);
    const expected = spec.maxOpening / FORCEPS_SPEED;
    expect(t).toBeGreaterThanOrEqual(expected - 1e-9);
    expect(t).toBeLessThan(expected + 0.05 + 1e-9);
    // Open again, and turn round half way.
    hand.toggle();
    for (let i = 0; i < 6; i++) hand.step(1 / 60);
    const half = hand.pose.open;
    expect(half).toBeCloseTo((6 / 60) * FORCEPS_SPEED, 9);
    hand.toggle();
    expect(hand.step(1 / 60).open).toBeCloseTo(half - FORCEPS_SPEED / 60, 9);
    expect(stepOpening(1, 0, 1, FORCEPS_SPEED)).toBe(0);
    expect(stepOpening(1, spec.maxOpening, 1, FORCEPS_SPEED)).toBe(spec.maxOpening);
  });

  it('sluiten om de naald pakt hem sinds 10.2; op het weefsel pakt het niets, en de app zegt dat één keer per keer', () => { // L16 V5
    const { sim, forceps, p } = setup();
    const before = JSON.stringify([sim.c, sim.theta, sim.grip, sim.phase]);
    const onNeedle = needlePoint(sim.c, p.needleRadius, sim.theta - p.needleArc * 0.25, sim.frame);
    const hand = new ForcepsHand(forceps);
    hand.pose.p = [...onNeedle];
    const cycle = () => {
      hand.toggle();
      for (let i = 0; i < 30; i++) sim.update(FRAME, sim.c, sim.theta, 0, 0, hand.step(FRAME));
    };
    cycle();
    expect(sim.forceps?.open).toBe(sim.opts.needle?.wire); // L16 V5
    const told = () => sim.events.filter((e) => e.kind === 'pincet');
    expect(told().length).toBe(1);
    expect(told()[0]?.text).toMatch(/pakt de naald, \d+,\d mm achter de punt/); // L16 V5
    expect(told()[0]?.text).not.toMatch(/10\.2/); // L16 V5
    for (let i = 0; i < 30; i++) sim.update(FRAME, sim.c, sim.theta, 0, 0, hand.step(FRAME));
    expect(told().length).toBe(1);
    cycle();
    cycle();
    expect(told().length).toBe(3); // L16 V5
    expect(JSON.stringify([sim.c, sim.theta, sim.grip, sim.phase])).toBe(before);
    // Closed on the tissue: nothing is grasped either.
    cycle();
    hand.pose.p = [-10, -0.5, 8];
    cycle();
    expect(told().length).toBe(5); // L16 V5
    expect(told()[4]?.text).toMatch(/sluit op het weefsel, maar pakt niets vast/); // N5 L15 · P7 M2 · L16 V5
    expect(told()[4]?.text).not.toMatch(/ronde 11/); // N5 L15 · P7 M2 · L16 V5
    expect(sim.forcepsClosures).toBe(3);
    expect(JSON.stringify([sim.c, sim.theta, sim.grip, sim.phase])).toBe(before);
  });
});

describe('Ronde 10.1 (L5): niet door het weefsel', () => {
  it('de kracht is die van het kussen bij de diepte van de diepste punt; één deuk dicht, twee open; erboven niets', () => {
    const { sim, forceps, p } = setup();
    const faults = sim.metrics().find((m) => m.id === 'fouten')?.value;
    const level: ForcepsPose = { ...forceps.start, turn: 0 };
    for (const depth of [0.2, 0.5, 1.0, 1.6]) {
      sim.update(FRAME, sim.c, sim.theta, 0, 0, at(level, [-10, -depth, 8], 0));
      expect(sim.forcepsForce).toBeCloseTo(indentForce(p, depth), 12);
      expect(sim.deform.forceps.length).toBe(1);
      expect(sim.deform.forceps[0]?.depth).toBeCloseTo(depth, 12);
      expect(sim.deform.forceps[0]?.p).toEqual([-10, 0, 8]);
    }
    // Open, level: two dents, where the two points are.
    const open = at(level, [-10, -0.7, 8], 6);
    sim.update(FRAME, sim.c, sim.theta, 0, 0, open);
    const tips = forcepsTips(open);
    expect(sim.deform.forceps.map((d) => [d.p[0], d.p[2], d.depth])).toEqual(tips.map((t) => [t[0], t[2], -t[1]]));
    expect(dist(tips[0], tips[1])).toBeCloseTo(6, 9);
    expect(sim.forcepsForce).toBeCloseTo(indentForce(p, 0.7), 12);
    // Turned about its own axis the points are at different heights: the deepest one sets the force.
    const tilted = at(level, [-10, -0.2, 8], 6, { turn: 30 });
    sim.update(FRAME, sim.c, sim.theta, 0, 0, tilted);
    const deepest = Math.max(...forcepsTips(tilted).map((t) => -t[1]));
    expect(deepest).toBeGreaterThan(0.2);
    expect(sim.forcepsForce).toBeCloseTo(indentForce(p, deepest), 12);
    // Above the tissue: no dent, no force.
    sim.update(FRAME, sim.c, sim.theta, 0, 0, at(level, [-10, 0.4, 8], 6));
    expect(sim.deform.forceps).toEqual([]);
    expect(sim.forcepsForce).toBe(0);
    expect(sim.metrics().find((m) => m.id === 'fouten')?.value).toBe((faults as number) + 2); // L24 X5: 1,6 mm and the tilted points press too hard
    // The needle's own load on the tissue never contains the forceps.
    expect(sim.force.tissue).toBe(0);
    expect(sim.loadPeaks.kaken).toBe(0);
  });

  it('de grootste druk wordt per beeld bijgehouden: getoond ≤ bijgehouden in elk beeld, en na afloop bitgelijk', () => {
    const { sim, forceps } = setup();
    let shown = 0;
    let ok = true;
    for (let i = 0; i < 720; i++) {
      sim.update(i % 3 ? FRAME : 0.021, sim.c, sim.theta, 0, 0, busy(forceps.start, i));
      shown = Math.max(shown, sim.forcepsForce);
      if (sim.forcepsForce > sim.forcepsPeak) ok = false;
    }
    expect(ok).toBe(true);
    expect(shown).toBeGreaterThan(0.5);
    expect(sim.forcepsPeak - shown).toBeGreaterThanOrEqual(0); // L24 X5: a bend between two steps counts too
    expect(sim.forcepsPeak - shown).toBeLessThan(0.001); // L24 X5
    expect(sim.metrics().find((m) => m.id === 'pincet_druk')?.value).toBe(sim.forcepsPeak); // L24 X5
  });
});

/** Three stitches with regrasping while the forceps moves, closes, presses and lets go, with frames of 4 to 50 ms. */
function busyAttempt(): Attempt {
  const a = newAttempt('T1', { needle: TASK_NEEDLES.T1.standard, forceps: true });
  const sim = a.sim;
  const start = (sim.forceps as ForcepsPose);
  const dts = [0.004, 0.016, 0.05, 0.009, 0.033, 0.012];
  const dt = (i: number) => dts[i % dts.length] as number;
  for (let k = 0; k < 3; k++) {
    const b = padBite(sim.p, sim.marker(k).entry[0], 2.0);
    const n = k === 0 ? Math.ceil(sim.p.noiseFloorS / 0.016) + 20 : 10;
    for (let i = 0; i < n; i++) sim.update(0.016, [b.c[0], b.c[1] + 10, b.c[2]], b.phiE - 8, 0, 0, k === 0 ? undefined : busy(start, sim.input.length));
    for (let i = 1; i <= 30; i++) sim.update(dt(i), [b.c[0], b.c[1] + 10 - (10 * i) / 30, b.c[2]], b.phiE - 8, 0, 0, busy(start, sim.input.length));
    stitch(sim, b.c, b.phiE - 8, b.phiX + sim.p.needleArc + 8, (i) => busy(start, i), dt);
    sim.pullThrough();
  }
  return a;
}

const whole = (a: Attempt) => JSON.stringify([
  a.sim.stitches, a.sim.holes, a.sim.events, a.sim.metrics(), a.sim.poses, a.sim.forceps, a.sim.forcepsPeak, a.sim.forcepsPath, a.sim.forcepsClosures,
  a.sim.forcepsForce, a.sim.grip, a.sim.loadPeaks, a.ma?.stitches ?? null,
]);

describe('Ronde 10.1 (L6): exact naspelen met twee instrumenten', () => {
  it('drie steken met een bezig pincet en wisselende beeldduur spelen exact na, ook uit de export', () => {
    const a = busyAttempt();
    expect(a.sim.stitches.length).toBe(3);
    expect(a.sim.done).toBe(true);
    expect(a.sim.forcepsPeak).toBeGreaterThan(0.5);
    expect(a.sim.poses.every((q) => q.f !== undefined)).toBe(true);
    expect(new Set(a.sim.poses.map((q) => (q.f as ForcepsPose).open)).size).toBeGreaterThan(10);
    expect(whole(replayAttempt(a))).toBe(whole(a));
    const ex = JSON.parse(JSON.stringify(exportAttempt(a)));
    expect(whole(fromExport(ex))).toBe(whole(a));
  });

  it('opnieuw vanaf steek 2 zet ook het pincet terug waar het toen was', () => {
    const a = busyAttempt();
    const r = restoreBefore(a, 1) as Attempt;
    expect(r.sim.stitches.length).toBe(1);
    const until = a.sim.stitchEnds[0] as number;
    const last = a.sim.input.slice(0, until).filter((e): e is Extract<OkInput, { k: 'u' }> => e.k === 'u' && e.f !== undefined).at(-1);
    expect(r.sim.forceps).toEqual(last?.f);
    expect(r.sim.forceps).not.toEqual(a.sim.forceps);
  });

  it('een wat als in de annulus verandert de invoer van het pincet niet', () => {
    const mv = mvParams();
    const forceps = forcepsSpec('MA');
    const t = new AnnulusTask(mv, undefined, 1, { needle: needleSpec(TASK_NEEDLES.MA.standard), holder: holderSpec(), forceps });
    t.skipLandmarks();
    for (let i = 0; i < 70; i++) t.update(FRAME, [0, 20, 0], 200);
    const sim = t.sim;
    const upd = t.update.bind(t);
    // The forceps follows its script through the whole bite.
    t.update = (dt, c, th, y, r) => upd(dt, c, th, y, r, { ...busy(forceps.start, sim.input.length), p: [-12 + Math.sin(sim.input.length / 30), 4, -10] });
    driveBite(t, planBite(t.annulus, sim.p.needleRadius, t.annulus.uRT, mv.bandTrigone, 3, -10, 1), FRAME);
    expect(t.stitches.length).toBe(1);
    const a = attemptOf(t);
    expect(a.setup?.forceps).toBe(true);
    const { original, changed } = changedStitchInputs(a, 0, 'dieper');
    expect(changed.length).toBe(original.length);
    let moved = 0;
    original.forEach((e, i) => {
      const c = changed[i] as OkInput;
      if (e.k !== 'u' || c.k !== 'u') return;
      expect(c.f).toEqual(e.f);
      if (c.c[1] !== e.c[1]) moved++;
    });
    expect(moved).toBeGreaterThan(50);
    expect(whole(replayAttempt(a))).toBe(whole(a));
  });
});

describe('Ronde 10.1 (L7): formaat', () => {
  it('met pincet formaat 6, met de maten van het pincet als getallen en zijn stand in de invoer en de poses', () => {
    const a = busyAttempt();
    const ex = JSON.parse(JSON.stringify(exportAttempt(a)));
    expect(ex.format).toBe('dsim-or-poses/6');
    const spec = forcepsSpec('T1');
    expect(ex.setup.forceps).toEqual(JSON.parse(JSON.stringify(spec)));
    expect(ex.setup.needle).toBe(TASK_NEEDLES.T1.standard);
    const frames = ex.input.filter((e: OkInput) => e.k === 'u');
    expect(frames.filter((e: { f?: unknown }) => e.f !== undefined).length).toBeGreaterThan(frames.length / 2);
    expect(Object.keys(frames.find((e: { f?: unknown }) => e.f)?.f).sort()).toEqual(['open', 'p', 'pitch', 'turn', 'yaw']);
    expect(ex.poses.every((q: { f?: unknown }) => q.f !== undefined)).toBe(true);
    // The export does not depend on the register: another scene start in the export is the one that is replayed.
    const moved = JSON.parse(JSON.stringify(ex));
    moved.setup.forceps.start.p = [-20, 9, 9];
    moved.input = moved.input.filter((e: OkInput) => e.k !== 'u' || !('f' in e)).slice(0, 5);
    expect(fromExport(moved).sim.forceps?.p).toEqual([-20, 9, 9]);
  });

  it('zonder pincet formaat 4 of 5, zonder een spoor van het pincet', () => {
    const a = newAttempt('T1', { needle: TASK_NEEDLES.T1.standard });
    for (let i = 0; i < 30; i++) a.sim.update(FRAME, [0, 12, -5], 200);
    const ex = exportAttempt(a);
    expect(ex.format).toBe('dsim-or-poses/5');
    expect(JSON.stringify(ex)).not.toMatch(/forceps|"f":/);
    expect(exportAttempt(attemptOf(new OrSim(orParams(), 'T1'))).format).toBe('dsim-or-poses/4');
  });

  it.each(REFS)('de referentie van de code van 10.0 speelt na met dezelfde gebeurtenissen; ander model, krachten binnen 1 %%: %s', (name) => { // N5 L13
    const ref = JSON.parse(readFileSync(new URL(`./reference/${name}.json`, import.meta.url), 'utf8'));
    expect(ref.made_on).toMatch(/subdoel 10\.0/);
    const b = fromExport(JSON.parse(JSON.stringify(ref.export)));
    expect(b.sim.stitches.length).toBe(ref.export.stitches.length); // N5 L13
    b.sim.stitches.forEach((s, i) => { const r = ref.export.stitches[i]; expect([s.fault, s.passes]).toEqual([r.fault, r.passes]); expect(Math.abs((s.punctureForce ?? 0) - (r.punctureForce ?? 0))).toBeLessThanOrEqual(0.01 * (r.punctureForce ?? 0)); }); // N5 L13
    expect(b.sim.holes.length).toBe(ref.export.holes.length); // N5 L13
    expect(b.sim.events.map((e) => e.kind)).toEqual(ref.export.events.map((e: { kind: string }) => e.kind)); // N5 L13
    expect((b.ma ? b.ma.metrics() : b.sim.metrics()).map((m) => m.id).filter((id) => !/^weefselmodel$|^drukproef/.test(id))).toEqual(ref.metrics.map((m: { id: string }) => m.id)); // N5 L13 · Q7 R4
    expect(exportAttempt(b).format).toBe(ref.export.format); expect(ref.export.model).toMatch(/^ok-10\.0/); expect(exportAttempt(b).model).not.toBe(ref.export.model); // N5 L13
    expect(b.sim.forceps).toBeNull();
    expect((b.ma ? b.ma.metrics() : b.sim.metrics()).some((m) => PINCET.includes(m.id))).toBe(false);
  });
});

describe('Ronde 10.1 (L8): debrief', () => {
  it('drie regels ter informatie, alleen met pincet; ze tellen niet mee in de fouten', () => {
    const { sim, forceps, p } = setup();
    const level: ForcepsPose = { ...forceps.start, turn: 0 };
    const ids = (s: OrSim) => s.metrics().map((m) => m.id);
    const before = sim.metrics();
    // A known movement: 10 mm in a straight line, two closures, 1 mm into the tissue.
    const hand = new ForcepsHand(forceps);
    hand.pose = { ...level, p: [-12, 3, 8] };
    sim.update(FRAME, sim.c, sim.theta, 0, 0, hand.step(FRAME));
    const path0 = sim.forcepsPath;
    for (let i = 1; i <= 100; i++) { hand.pose.p = [-12 + i / 10, 3, 8]; sim.update(FRAME, sim.c, sim.theta, 0, 0, hand.step(FRAME)); }
    expect(sim.forcepsPath - path0).toBeCloseTo(10, 9);
    for (let k = 0; k < 4; k++) { hand.toggle(); for (let i = 0; i < 30; i++) sim.update(FRAME, sim.c, sim.theta, 0, 0, hand.step(FRAME)); }
    hand.pose.p = [-2, -1, 8];
    hand.toggle();
    for (let i = 0; i < 30; i++) sim.update(FRAME, sim.c, sim.theta, 0, 0, hand.step(FRAME));
    const m = Object.fromEntries(sim.metrics().map((x) => [x.id, x]));
    expect(m.pincet_gesloten?.value).toBe(3);
    expect(m.pincet_druk?.value).toBeCloseTo(indentForce(p, 1), 12);
    expect(m.pincet_druk?.label).toMatch(/modelwaarde/);
    expect(m.pincet_weg?.value).toBe(sim.forcepsPath);
    for (const id of PINCET) expect(m[id]?.target).toMatch(/ter informatie/);
    // The existing rows keep their place, their values and their count of faults.
    const rest = sim.metrics().filter((x) => !PINCET.includes(x.id));
    expect(rest.map((x) => x.id)).toEqual(before.filter((x) => !PINCET.includes(x.id)).map((x) => x.id));
    expect(rest.find((x) => x.id === 'fouten')?.value).toBe(0);
    expect(ids(sim).slice(-1)).toEqual(['ruisvloer']);
    const none = new OrSim({ ...withNeedle(orParams(), needleSpec(TASK_NEEDLES.T1.standard)), noiseFloorS: 1 }, 'T1', 4242, { needle: needleSpec(TASK_NEEDLES.T1.standard), holder: holderSpec() });
    expect(ids(none).some((id) => PINCET.includes(id))).toBe(false);
    expect(ids(sim).filter((id) => !id.startsWith('pincet_') && !id.startsWith('opvang_'))).toEqual(ids(none)); // N5 L15 · P7 M4 · L16 V4
  });
});
