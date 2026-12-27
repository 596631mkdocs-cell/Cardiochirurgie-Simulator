/**
 * Round 10.0: the probes of Review R10.0 (issue #13, B1–B8) as regression tests, with the reviewer's input: register
 * values, seed 4242, load angle 90°, yaw 0° and a noise floor of 1 s. Every test names what the reviewed commit gave.
 * B8 (pricking and tearing depend on the frame rate) existed on R2.9 and belongs to the fixed time step of round 11: its
 * probe stands here as a known deviation (`it.fails`), so that it turns red the day the deviation is gone.
 */
import { describe, expect, it } from 'vitest';
import { exportAttempt, attemptOf, readExport } from './attempt';
import { bestGrasp, graspCheck, jawLowest, padBite, type HolderSpec } from './holder';
import { holderSpec, needleSpec, withNeedle, type NeedleId } from './needles';
import { orParams } from './params';
import { needlePoint, OK_MODEL, OrSim, type OrParams, type TaskId, type Vec3 } from './sim';

/** The lateral load named in a message ("1,2 N zijwaarts"), as a number. */
const namedLoad = (text: string) => Number((text.match(/\(([\d,]+) N zijwaarts/)?.[1] ?? 'NaN').replace(',', '.'));
import { FRAME } from './test-helpers';

const RATES = [10, 30, 60, 120];

function make(id: NeedleId, at?: number, task: TaskId = 'T1') {
  const spec = needleSpec(id);
  const h0 = holderSpec();
  const holder: HolderSpec = { ...h0, grip: { ...h0.grip, at: at ?? h0.grip.at } };
  const p: OrParams = { ...withNeedle(orParams(), spec), noiseFloorS: 1 };
  const sim = new OrSim(p, task, 4242, { needle: spec, holder });
  return { sim, spec, p, holder, g: { r: p.needleRadius, arc: p.needleArc } };
}
/** Hold a pose still until the noise floor is measured. */
function hold(sim: OrSim, c: Vec3, theta: number, roll = 0, each?: () => void) {
  for (let i = 0; i < 80; i++) {
    sim.update(FRAME, c, theta, 0, roll);
    each?.();
  }
}
/** A fixed bite on the pad: from 10 mm above onto the centre, at the start angle (default 8° before the entry). */
function bite(id: NeedleId, depth: number, at?: number, start?: number) {
  const m = make(id, at);
  const plan = padBite(m.p, m.sim.marker(0).entry[0], depth);
  const park: Vec3 = [plan.c[0], plan.c[1] + 10, plan.c[2]];
  const from = start ?? plan.phiE - 8;
  hold(m.sim, park, from);
  for (let i = 1; i <= 40; i++) m.sim.update(FRAME, [park[0], park[1] - (10 * i) / 40, park[2]], from);
  return { ...m, plan };
}
/** Turn about a fixed centre from `from` in `n` steps of `step` degrees (the reviewer's rounded start angles). */
function turnSteps(sim: OrSim, c: Vec3, from: number, n: number, step = 0.25) {
  for (let i = 0; i <= n; i++) sim.update(FRAME, c, from + step * i);
}
const jaws = (sim: OrSim, g: { r: number; arc: number }, h: HolderSpec) => (sim.grip ? -jawLowest(sim.pose(), g, sim.grip, h).y : -Infinity);
const metric = (sim: OrSim, id: string) => sim.metrics().find((m) => m.id === id);
/** Entries that needed a puncture (not through an existing hole). */
const punctures = (sim: OrSim) => sim.events.filter((e) => e.kind === 'insteek' && /geprikt/.test(e.text)).length;
const notes = (sim: OrSim) => sim.events.filter((e) => e.kind === 'naaldvoerder').map((e) => e.text);
/** Straight down and (optionally) straight back up at theta 180°, the centre at x, in `n` frames each way. */
function down(sim: OrSim, x: number, z: number, n = 200, dt = FRAME, from = 1, to = -1.2) {
  for (let i = 1; i <= n; i++) sim.update(dt, [x, from + ((to - from) * i) / n, z], 180);
}

describe('Review R10.0 B1: de kaken blijven binnen de grens, ook in het beeld waarin de punt prikt', () => {
  /** 5-0, loaded in the middle: centre [0, 0.1, R − 3.5], theta 180°, roll −30°; in 0,1 s to y = −0,6 and roll +30°. */
  function prickWhileRolling(hz: number) {
    const { sim, p, holder, g } = make('pp5_h13_rond');
    const z = p.needleRadius - 3.5;
    hold(sim, [0, 0.1, z], 180, -30);
    let deepest = -Infinity;
    const n = hz / 10;
    for (let i = 1; i <= n; i++) {
      sim.update(1 / hz, [0, 0.1 - (0.7 * i) / n, z], 180, 0, -30 + (60 * i) / n);
      deepest = Math.max(deepest, jaws(sim, g, holder));
    }
    return { sim, deepest, end: jaws(sim, g, holder), holder };
  }

  it('bij 10, 30, 60 en 120 Hz zijn de kaken in geen enkel beeld dieper dan de grens', () => {
    // Reviewed commit: 1,363 mm deep at 10 Hz with no stopped update (the limit was checked with the side the holder
    // comes from while the needle is free, the contact with the side kept from the frame before).
    for (const hz of RATES) {
      const r = prickWhileRolling(hz);
      expect(r.sim.phase, `${hz} Hz`).toBe('in');
      expect(r.deepest, `${hz} Hz`).toBeLessThanOrEqual(r.holder.contact + 1e-6);
    }
  });

  it('dezelfde beweging eindigt bij elke tijdstap met de kaken op dezelfde plek en hetzelfde aantal fouten', () => {
    // Reviewed commit: 1,363 mm deep and one fault at 10 Hz, stopped at 0,500 mm at 30 Hz, 2,637 mm above at 60 and 120 Hz.
    const runs = RATES.map(prickWhileRolling);
    for (const r of runs) {
      expect(r.end).toBeCloseTo((runs[2] as (typeof runs)[number]).end, 6);
      expect(r.sim.jawFaults).toBe((runs[2] as (typeof runs)[number]).sim.jawFaults);
      expect(r.sim.holes.length).toBe(1);
    }
  });

  it('ook vóór de taak begint: wie de kaken tijdens de ruisvloermeting in het weefsel houdt, stuit op de grens', () => {
    // Reviewed commit: centre [0, 2, 6], theta 360° held still: the task started with the jaws 2,538 mm deep.
    const { sim, holder, g } = make('pp5_h13_rond');
    let deepest = -Infinity;
    hold(sim, [0, 2, 6], 360, 0, () => { deepest = Math.max(deepest, jaws(sim, g, holder)); });
    expect(sim.noise.value).not.toBeNull();
    expect(deepest).toBeLessThanOrEqual(holder.contact + 1e-6);
    expect(jaws(sim, g, holder)).toBeCloseTo(holder.contact, 6);
    // The learner still presses down when the task starts: one fault, with the message.
    sim.update(FRAME, [0, 2, 6], 360);
    expect(jaws(sim, g, holder)).toBeLessThanOrEqual(holder.contact + 1e-6);
    expect(sim.jawFaults).toBe(1);
    expect(notes(sim).some((t) => /kan niet verder/.test(t))).toBe(true);
    // Moving up is followed at once.
    sim.update(FRAME, [0, 9, 6], 360);
    expect(sim.c[1]).toBeCloseTo(9, 9);
    // And the attempt replays the same from its inputs.
    const again = new OrSim(sim.p, 'T1', 4242, sim.opts);
    for (const e of sim.input) if (e.k === 'u') again.update(e.dt, e.c, e.theta, e.yaw, e.roll);
    expect(JSON.stringify([again.poses, again.events, again.jawFaults])).toBe(JSON.stringify([sim.poses, sim.events, sim.jawFaults]));
  });

  it('vóór de taak begint kan de naald niet in het weefsel: tijdens de ruisvloermeting rust hij op het oppervlak', () => {
    // Read-throughs before the pull request: with the tip 1,5 mm deep during the noise floor the phase stayed "vrij" and the
    // needle swept through the tissue without a hole, a tear or a name for it (also with the tip pointing up, 2 mm deep).
    const lowest = (sim: OrSim) => {
      let y = Infinity;
      for (let i = 0; i <= 96; i++) y = Math.min(y, needlePoint(sim.c, sim.p.needleRadius, sim.theta - (sim.p.needleArc * i) / 96, sim.frame)[1]);
      return y;
    };
    for (const [c, theta, roll] of [[[0, -0.5, 0.6], 180, 0], [[0, 2.6, 0], 270, 0], [[0, -1.3, 0], 350, 0], [[1, 0.5, -2], 250, 25]] as [Vec3, number, number][]) {
      for (const id of ['pp5_h13_rond', null] as (NeedleId | null)[]) {
        // With a needle from the set in the needle holder, and the practice needle of rounds 7 and 8 without one.
        const sim = id ? make(id, 0.2).sim : new OrSim({ ...orParams(), noiseFloorS: 1 }, 'T1');
        let worst = Infinity;
        for (let i = 0; i < 59; i++) {
          sim.update(FRAME, c, theta, 0, roll);
          worst = Math.min(worst, lowest(sim));
        }
        expect(sim.noise.value, `${c} ${theta}`).toBeNull();
        expect(worst, `${c} ${theta}`).toBeGreaterThanOrEqual(0);
        // Resting on the surface (with a needle holder the jaws may hold it higher: their own limit).
        if (!id) expect(lowest(sim)).toBeLessThan(1e-3);
        sim.update(FRAME, [c[0], c[1] + 20, c[2]], theta, 0, roll);
        sim.update(FRAME, [c[0], c[1] + 20, c[2]], theta, 0, roll);
        expect(sim.noise.value).not.toBeNull();
        expect(sim.phase).toBe('vrij');
        expect(sim.holes.length).toBe(0);
        expect(sim.c[1]).toBeCloseTo(c[1] + 20, 9);
      }
    }
    // After the start the same tip pricks by the ordinary rules.
    const steep = make('pp5_h13_rond', 0.2);
    hold(steep.sim, [0, -0.5, steep.p.needleRadius - 3.5], 180);
    expect(steep.sim.phase).toBe('in');
    expect(steep.sim.holes.length).toBe(1);
    expect(punctures(steep.sim)).toBe(1);
  });

  it('willekeurige bewegingen met willekeurige tijdstappen: in geen enkel beeld dieper dan de grens', () => {
    let seed = 20261129;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    let worst = -Infinity;
    for (let run = 0; run < 60; run++) {
      const { sim, p, holder, g } = make(run % 2 ? 'pp5_h13_rond' : 'pp7_d9_rond', 0.2 + 0.6 * rnd());
      const pose = { c: [8 * rnd() - 4, 2 + 4 * rnd(), p.needleRadius - 3.5 + 2 * rnd() - 1] as Vec3, theta: 150 + 100 * rnd(), yaw: 40 * rnd() - 20, roll: 60 * rnd() - 30 };
      for (let i = 0; i < 70; i++) sim.update(FRAME, pose.c, pose.theta, pose.yaw, pose.roll);
      for (let i = 0; i < 120 && !sim.done; i++) {
        // A random walk that drifts down into the pad and turns forward, with jumps of the size of a slow frame.
        pose.c = [pose.c[0] + 0.8 * (rnd() - 0.5), pose.c[1] + 1.2 * (rnd() - 0.6), pose.c[2] + 0.8 * (rnd() - 0.5)];
        pose.theta += 25 * (rnd() - 0.35);
        pose.yaw += 10 * (rnd() - 0.5);
        pose.roll += 30 * (rnd() - 0.5);
        sim.update([1 / 10, 1 / 30, 1 / 60, 1 / 120][Math.floor(4 * rnd())] as number, pose.c, pose.theta, pose.yaw, pose.roll);
        worst = Math.max(worst, jaws(sim, g, holder) - holder.contact);
      }
    }
    expect(worst).toBeLessThanOrEqual(1e-6);
    // The walk did reach the limit (otherwise this test would say nothing).
    expect(worst).toBeGreaterThan(-1e-6);
  });
});

describe('Review R10.0 B2: spatie doet wat de melding na het loslaten zegt, vóór en na de uitsteek', () => {
  /** Let go and press the spacebar; what the simulator said and did. */
  function letGoAndPull(sim: OrSim) {
    const phase = sim.phase;
    const released = sim.release();
    const reach = sim.reach();
    const note = notes(sim).at(-1) ?? '';
    const pulled = sim.pullThrough();
    return { sim, phase, released, reach, note, pulled };
  }
  /** The reviewer's probe: 7-0, loaded at 10 %, bite 1,9 mm; from 203,668318° in steps of 0,25° to 330,418318° (just out). */
  function afterExit() {
    const { sim, plan } = bite('pp7_d9_rond', 1.9, 0.1, 203.668318);
    turnSteps(sim, plan.c, 203.668318, 507);
    return letGoAndPull(sim);
  }
  /** The same needle 3° before the exit of a bite of 2,1 mm, loaded at 6 %: 1,0 mm free, too little for these jaws. */
  function beforeExit() {
    const { sim, plan } = bite('pp7_d9_rond', 2.1, 0.06);
    turnSteps(sim, plan.c, plan.phiE - 8, Math.floor(plan.phiX - 3 - (plan.phiE - 8)), 1);
    expect(sim.jawFaults).toBe(0);
    return letGoAndPull(sim);
  }

  it('na de uitsteek (330,418318°): de naald die niet te pakken is, wordt weggehaald en de hap telt niet', () => {
    // Reviewed commit: the message promised removal, spatie returned true with one completed stitch.
    const r = afterExit();
    expect(r.phase).toBe('uitdraaien');
    expect(r.released).toBe(true);
    expect(r.reach).toBe('niet_te_pakken');
    expect(r.note).toMatch(/steekt nog 1,3 mm van de naald uit het weefsel/);
    expect(r.note).toMatch(/Spatie haalt hem eruit; de hap telt dan niet/);
    expect(r.pulled).toBe(false);
    expect(r.sim.stitches.length).toBe(0);
    expect(r.sim.unreachable).toBe(1);
    expect(r.sim.buried).toBe(0);
    expect(metric(r.sim, 'fouten')?.note).toMatch(/naald niet meer te pakken 1/);
  });

  it('dezelfde vrijgave vóór de uitsteek geeft dezelfde melding, retourwaarde, foutteller en steeknummer', () => {
    const before = beforeExit();
    expect(before.phase).toBe('in');
    expect(before.note).toMatch(/steekt nog 1,0 mm van de naald uit het weefsel/);
    const after = afterExit();
    expect(after.phase).toBe('uitdraaien');
    for (const r of [before, after]) {
      expect(r.released).toBe(true);
      expect(r.reach).toBe('niet_te_pakken');
      expect(r.note).toMatch(/Spatie haalt hem eruit; de hap telt dan niet/);
      expect(r.pulled).toBe(false);
      expect(r.sim.unreachable).toBe(1);
      expect(r.sim.stitches.length).toBe(0);
      expect(r.sim.events.at(-1)?.kind).toBe('verwijderd');
    }
  });

  it('een losgelaten naald die na de uitsteek wel te pakken is, mag spatie nog steeds doorhalen', () => {
    const { sim, plan } = bite('pp5_h13_rond', 2, 0.2);
    turnSteps(sim, plan.c, plan.phiE - 8, Math.ceil(plan.phiX + 9 - (plan.phiE - 8)), 1);
    expect(sim.exited).toBe(true);
    expect(sim.current?.fault).toBeNull();
    expect(sim.release()).toBe(true);
    expect(sim.reach()).toBe('te_pakken');
    expect(sim.pullThrough()).toBe(true);
    expect(sim.stitches.length).toBe(1);
    expect(sim.unreachable).toBe(0);
  });
});

describe('Review R10.0 B3: te pakken is wat het instrument ook werkelijk kan pakken', () => {
  /** 7-0, loaded at 10 %, bite 2 mm; from 202,000077° in steps of 0,25° to 327,500077°; let go. */
  function letGo() {
    const m = bite('pp7_d9_rond', 2, 0.1, 202.000077);
    turnSteps(m.sim, m.plan.c, 202.000077, 502);
    expect(m.sim.release()).toBe(true);
    return m;
  }

  it('een geldige greep tussen 5 en 6 % wordt gevonden, en spatie schrijft de naald niet af', () => {
    // Reviewed commit: "niet te pakken" with 1,217 mm free, although grasp(0.055, 90) succeeded; spatie wrote the needle off.
    const a = letGo();
    expect(a.sim.freeLength()).toBeCloseTo(1.217, 3);
    expect(a.sim.reach()).toBe('te_pakken');
    expect(notes(a.sim).some((t) => /niet te pakken/.test(t))).toBe(false);
    const at = bestGrasp(a.sim.pose(), a.g, 90, a.holder, a.sim.needleLength());
    expect(at).not.toBeNull();
    expect(at as number).toBeGreaterThan(0.05);
    expect(at as number).toBeLessThan(0.06);
    expect(a.sim.grasp(at as number, 90)).toBe(true);
    const b = letGo();
    expect(b.sim.grasp(0.055, 90)).toBe(true);
    const c = letGo();
    c.sim.pullThrough();
    expect(c.sim.unreachable).toBe(0);
    expect(c.sim.current).not.toBeNull();
  });

  it('de zoeker en de greepcontrole zijn het in elke stand eens (drie naalden, vóór en na de uitsteek, fijn raster)', () => {
    let poses = 0;
    let found = 0;
    for (const id of ['pp7_d9_rond', 'pp5_h13_rond', 'pp4_h17_rond'] as NeedleId[]) {
      for (const depth of [1.0, 2.0]) {
        const { p, holder, g, spec } = make(id);
        const plan = padBite(p, 0, depth);
        for (let theta = plan.phiE; theta <= plan.phiX + p.needleArc; theta += 1.3) {
          for (const roll of [0, 12]) {
            const pose = { c: plan.c, theta, yaw: 0, roll };
            const best = bestGrasp(pose, g, 90, holder, spec.length);
            let grid: { at: number; y: number } | null = null;
            for (let at = 0; at <= 1; at += 0.002) {
              const c = graspCheck(pose, g, { at, angle: 90 }, holder, spec.length);
              if (!c.ok) continue;
              const y = jawLowest(pose, g, { at, angle: 90, side: c.side }, holder).y;
              if (!grid || y > grid.y) grid = { at, y };
            }
            poses++;
            if (grid) {
              // Wherever a fine grid finds a place, the search finds one too, and none better exists on the grid.
              expect(best, `${id} ${depth} ${theta.toFixed(1)} ${roll}`).not.toBeNull();
              const c = graspCheck(pose, g, { at: best as number, angle: 90 }, holder, spec.length);
              expect(c.ok).toBe(true);
              expect(jawLowest(pose, g, { at: best as number, angle: 90, side: c.side }, holder).y).toBeGreaterThanOrEqual(grid.y - 1e-9);
              found++;
            } else if (best !== null) {
              // A place the grid stepped over must be one the instrument accepts.
              expect(graspCheck(pose, g, { at: best, angle: 90 }, holder, spec.length).ok).toBe(true);
            }
          }
        }
      }
    }
    expect(poses).toBeGreaterThan(1000);
    expect(found).toBeGreaterThan(200);
    expect(found).toBeLessThan(poses);
  });

  it('binnen opgegeven grenzen (achter de insteek, of tussen de uitsteek en de punt) blijft de zoeker binnen die grenzen', () => {
    const { p, holder, g, spec } = make('pp5_h13_rond');
    const plan = padBite(p, 0, 2);
    const pose = { c: plan.c, theta: plan.phiX + 60, yaw: 0, roll: 0 };
    const at = bestGrasp(pose, g, 90, holder, spec.length, 0.7, 1);
    expect(at).not.toBeNull();
    expect(at as number).toBeGreaterThanOrEqual(0.7);
    expect(bestGrasp(pose, g, 90, holder, spec.length, 0.3, 0.2)).toBeNull();
  });
});

describe('Review R10.0 B4: dezelfde loodrechte prik maakt bij elke tijdstap hetzelfde gat', () => {
  it('eerst prikken en terug op 1000 Hz, dan dezelfde prik op 10, 30, 60 en 120 Hz: één gat, geen nieuwe prik', () => {
    // Reviewed commit: at 10 Hz two holes (z = −3,499982 and −3,315757) and a new puncture; R2.9 used the hole again.
    for (const hz of [...RATES, 1000]) {
      const { sim, p } = make('pp7_d9_rond');
      const z = p.needleRadius - 3.5;
      hold(sim, [0, 1, z], 180);
      down(sim, 0, z, 100, 1 / 1000);
      down(sim, 0, z, 100, 1 / 1000, -1.2, 1);
      expect(sim.holes.length).toBe(1);
      expect((sim.holes[0] as Vec3[])[0]?.[2]).toBeCloseTo(-3.5, 9);
      down(sim, 0, z, hz / 10, 1 / hz);
      expect(sim.holes.length, `${hz} Hz`).toBe(1);
      expect(sim.events.filter((e) => e.kind === 'insteek').at(-1)?.text, `${hz} Hz`).toMatch(/Terug in een bestaand gat/);
      expect(punctures(sim), `${hz} Hz`).toBe(1);
    }
  });

  it('de eerste prik zelf ligt bij elke tijdstap op dezelfde plek', () => {
    for (const hz of [...RATES, 1000]) {
      const { sim, p } = make('pp7_d9_rond');
      const z = p.needleRadius - 3.5;
      hold(sim, [0, 1, z], 180);
      down(sim, 0, z, hz / 10, 1 / hz);
      expect((sim.holes[0] as Vec3[])[0]?.[2], `${hz} Hz`).toBeCloseTo(-3.5, 9);
    }
  });

  it('een schuine prik (omlaag en tegelijk 2 mm opzij): het gat ligt waar de punt het oppervlak kruiste, bij elke tijdstap', () => {
    // Read-through before the pull request (T4): the straight pricks above cannot tell the way between two frames from its
    // end or its middle, because every point of that way has the same x and z. This one can.
    for (const hz of [...RATES, 1000]) {
      const { sim, p } = make('pp7_d9_rond');
      const z = p.needleRadius - 3.5;
      hold(sim, [0, 1, z], 180);
      const n = hz / 10;
      for (let i = 1; i <= n; i++) sim.update(1 / hz, [0, 1 - (2.2 * i) / n, z + (2 * i) / n], 180);
      expect(sim.holes.length, `${hz} Hz`).toBe(1);
      // The tip crosses y = 0 after 1/2,2 of the way: z = −3,5 + 2/2,2.
      expect((sim.holes[0] as Vec3[])[0]?.[2], `${hz} Hz`).toBeCloseTo(-3.5 + 2 / 2.2, 9);
    }
  });

  it('gescheiden prikken op 0,8 mm blijven twee gaten, bij elke tijdstap', () => {
    for (const hz of RATES) {
      const { sim, p, spec } = make('pp7_d9_rond');
      const z = p.needleRadius - 3.5;
      hold(sim, [0, 1, z], 180);
      down(sim, 0, z, hz / 10, 1 / hz);
      down(sim, 0, z, hz / 10, 1 / hz, -1.2, 1);
      for (let i = 1; i <= 10; i++) sim.update(FRAME, [(0.8 * i) / 10, 1, z], 180);
      down(sim, 0.8, z, hz / 10, 1 / hz);
      expect(sim.holes.length, `${hz} Hz`).toBe(2);
      expect(sim.holeD.map((d) => +d.toFixed(4))).toEqual([+spec.hole.toFixed(4), +spec.hole.toFixed(4)]);
      expect(punctures(sim)).toBe(2);
    }
  });

  it('twee bijna rakende gaten op 0 en 0,132 mm: een derde insteek op 0,065 mm kiest het eerste, op 0,067 mm het tweede', () => {
    for (const [x3, expected] of [[0.065, 0], [0.067, 0.132]] as const) {
      const { sim, p } = make('pp7_d9_rond');
      const z = p.needleRadius - 3.5;
      hold(sim, [0, 1, z], 180);
      for (const x of [0, 0.132, x3]) {
        for (let i = 1; i <= 10; i++) sim.update(FRAME, [sim.c[0] + ((x - sim.c[0]) * i) / 10, 1, z], 180);
        down(sim, x, z);
        if (x !== x3) down(sim, x, z, 200, FRAME, -1.2, 1);
      }
      expect(sim.holes.length).toBe(2);
      expect(sim.holes.map((h) => +((h[0] as Vec3)[0]).toFixed(3))).toEqual([0, 0.132]);
      expect(sim.current?.entry[0]).toBeCloseTo(expected, 9);
      expect(sim.events.filter((e) => e.kind === 'insteek').at(-1)?.text).toMatch(/Terug in een bestaand gat/);
    }
  });
});

describe('Review R10.0 B5: terug door een gat volgt de beweging en de maat van het gat', () => {
  /** 5-0, loaded at 20 %, bite 2 mm: whole degrees up to the last step before phiX + 9°, then 20° back in 0,4 s at `hz`. */
  function outAndBack(hz = 120) {
    const m = bite('pp5_h13_rond', 2, 0.2);
    let th = m.plan.phiE - 8;
    for (; th < m.plan.phiX + 9; th += 1) m.sim.update(FRAME, m.plan.c, th);
    const top = th - 1;
    const out = { phase: m.sim.phase, tip: m.sim.tip()[1], holes: m.sim.holes.length };
    const n = Math.round(0.4 * hz);
    for (let i = 1; i <= n; i++) m.sim.update(1 / hz, m.plan.c, top - (20 * i) / n);
    return { ...m, top, out };
  }

  it('terugdraaien door het uitsteekgat: de uitsteek vervalt en spatie boekt geen steek', () => {
    // Reviewed commit: the phase stayed "uitdraaien" with the tip 0,678 mm under the surface, and spatie booked a stitch.
    for (const hz of [...RATES, 1000]) {
      const { sim, out } = outAndBack(hz);
      expect(out.phase).toBe('uitdraaien');
      expect(out.tip).toBeGreaterThan(0.5);
      expect(sim.tip()[1], `${hz} Hz`).toBeCloseTo(-0.678, 3);
      expect(sim.phase, `${hz} Hz`).toBe('in');
      expect(sim.exited).toBe(false);
      expect(sim.current?.exit).toBeNull();
      expect(sim.events.some((e) => e.kind === 'terug' && /door het uitsteekgat terug het weefsel in gegaan: de uitsteek vervalt/.test(e.text)), `${hz} Hz`).toBe(true);
      expect(sim.pullThrough(), `${hz} Hz`).toBe(false);
      expect(sim.stitches.length).toBe(0);
      expect(sim.tears).toBe(0);
    }
  });

  it('daarna opnieuw naar voren komt de punt door hetzelfde uitsteekgat, zonder nieuwe prik; dan mag spatie', () => {
    const { sim, plan, top, out } = outAndBack();
    for (let i = 1; i <= 48; i++) sim.update(1 / 120, plan.c, top - 20 + (20 * i) / 48);
    expect(sim.phase).toBe('uitdraaien');
    expect(sim.holes.length).toBe(out.holes);
    expect(sim.events.at(-1)?.text).toMatch(/Uitsteek door een bestaand gat/);
    expect(sim.pullThrough()).toBe(true);
    expect(sim.stitches.length).toBe(1);
  });

  /** 7-0: prick straight down, move `dx` mm sideways under the surface, and pull straight back up there. */
  function sideways(dx: number) {
    const m = make('pp7_d9_rond');
    const z = m.p.needleRadius - 3.5;
    hold(m.sim, [0, 1, z], 180);
    down(m.sim, 0, z);
    for (let i = 1; i <= 80; i++) m.sim.update(FRAME, [(dx * i) / 80, -1.2, z], 180);
    down(m.sim, dx, z, 200, FRAME, -1.2, 1);
    return m;
  }

  it('onder het oppervlak 0,8 mm opzij en daar terug: door het meegetrokken insteekgat, en de melding zegt hoeveel', () => {
    // Reviewed commit: "teruggetrokken door het insteekgat" because 0,8 mm was within the fixed 1 mm, with a hole of 0,13 mm.
    const { sim, p, spec } = sideways(0.8);
    expect(spec.hole).toBeLessThan(0.14);
    expect(sim.tears).toBe(0);
    expect(sim.holes.length).toBe(1);
    expect(sim.retractions).toBe(1);
    expect(sim.phase).toBe('vrij');
    // The largest lateral load is a little above K × 0,8 mm: pulled straight up, the needle also leaves its own curve.
    expect(sim.loadPeaks.zijwaarts).toBeGreaterThan(p.lateralK * 0.8 - 1e-9);
    expect(sim.loadPeaks.zijwaarts).toBeLessThan(p.tearForce);
    const text = sim.events.filter((e) => e.kind === 'terug').at(-1)?.text ?? '';
    expect(text).toMatch(/door het insteekgat/);
    expect(text).toMatch(/0,8 mm had meegetrokken/);
    expect(text).toContain(`${(p.lateralK * 0.8).toFixed(1).replace('.', ',')} N zijwaarts`);
  });

  it('achteruit en scheef terugtrekken: het eigen gat, en de kracht in de melding is de zijwaartse belasting die ook is bijgeschreven', () => {
    // Read-through before the pull request (T3): the message named K × the shift along the surface (2,6 N at 2 mm, where the
    // panel showed 2,36 N; in another case 3,9 N "below the tear force of 3,5 N").
    for (const shift of [0.5, 1, 1.5, 2]) {
      const { sim, plan, p } = bite('pp5_h13_rond', 2, 0.2);
      const mid = (plan.phiE + plan.phiX) / 2;
      let th = plan.phiE - 8;
      for (; th <= mid; th += 1) sim.update(FRAME, plan.c, th);
      const top = th - 1;
      let shown = 0;
      const out = () => (sim.phase as string) === 'vrij';
      for (let i = 1; i <= 120 && !out(); i++) {
        sim.update(FRAME, [plan.c[0], plan.c[1], plan.c[2] + (shift * i) / 120], top + ((plan.phiE - 8 - top) * i) / 120);
        if (!out()) shown = Math.max(shown, sim.forcePeak.tissue); // N5 L16
      }
      expect(sim.retractions, `${shift} mm`).toBe(1);
      expect(sim.tears).toBe(0);
      expect(sim.holes.length).toBe(1);
      const text = sim.events.filter((e) => e.kind === 'terug').at(-1)?.text ?? '';
      expect(text).toMatch(/had meegetrokken/);
      const named = namedLoad(text);
      // What the message names is recorded in the maximum of its source, and lies within a frame's motion of what the panel showed.
      expect(named).toBeLessThanOrEqual(sim.loadPeaks.zijwaarts + 0.05);
      expect(named).toBeGreaterThan(shown - 0.05);
      expect(sim.loadPeaks.zijwaarts).toBeLessThan(p.tearForce);
      expect(metric(sim, 'piekkracht')?.value).toBe(sim.loadPeaks.zijwaarts);
    }
  });

  it('naar voren en ver naast het insteekgat bovenkomen is een uitsteek door heel weefsel, geen terugtrekking', () => {
    // Read-through before the pull request (T1): 7-0, bite 1 mm, turning forward while the centre shifts 3 mm towards the
    // entry: the tip came up 2,6 mm from the entry hole and counted as "teruggetrokken door het insteekgat".
    for (const hz of [10, 60, 120]) {
      for (const shift of [-2.4, -3]) {
        const { sim, plan } = bite('pp7_d9_rond', 1, 0.2);
        const from = plan.phiE - 8;
        const n = Math.round((200 * hz) / 60);
        for (let i = 1; i <= n; i++) {
          const f = i / n;
          const before = sim.phase;
          sim.update(1 / hz, [plan.c[0], plan.c[1], plan.c[2] + (f < 0.5 ? 0 : shift * (f - 0.5) * 2)], from + (plan.phiX + 5 - from) * f);
          // Stop in the frame in which the tip came up.
          if (before === 'in' && sim.phase !== 'in') break;
        }
        expect(sim.phase, `${hz} Hz, ${shift} mm`).toBe('uittenten');
        expect(sim.retractions).toBe(0);
        expect(sim.errors.zelfde_gat).toBe(0);
        expect(Math.abs(sim.tip()[2] - (sim.holes[0] as Vec3[])[0]![2])).toBeGreaterThan(2);
      }
    }
  });

  it('na de uitsteek de naald omlaag duwen: de punt gaat alleen terug door het uitsteekgat waar hij het meegetrokken gat overlapt', () => {
    /** 4-0, bite 2 mm, loaded at 20 %: turn to `extra` degrees past the exit, then push the centre 2 mm straight down. */
    const pushed = (extra: number) => {
      const m = bite('pp4_h17_rond', 2, 0.2);
      let th = m.plan.phiE - 8;
      for (; th <= m.plan.phiX + extra; th += 1) m.sim.update(FRAME, m.plan.c, th);
      for (let i = 1; i <= 60; i++) m.sim.update(FRAME, [m.plan.c[0], m.plan.c[1] - (2 * i) / 60, m.plan.c[2]], th - 1);
      return m;
    };
    // 20° past the exit the tip dips in 0,35 mm from where the needle holds the hole (overlap 0,38 mm): back in, and said so.
    const near = pushed(20);
    expect(near.sim.phase).toBe('in');
    const text = near.sim.events.filter((e) => e.kind === 'terug').at(-1)?.text ?? '';
    expect(text).toMatch(/door het uitsteekgat terug het weefsel in gegaan, dat de naald 0,8 mm had meegetrokken/);
    expect(namedLoad(text)).toBeLessThanOrEqual(near.sim.loadPeaks.zijwaarts + 0.05);
    expect(near.sim.pullThrough()).toBe(false);
    // 30° past the exit the jaws reach their limit before the tip reaches the surface: the tip stays out and the exit stands.
    const far = pushed(30);
    expect(far.sim.tip()[1]).toBeGreaterThan(1);
    expect(far.sim.jawFaults).toBe(1);
    expect(far.sim.phase).toBe('uitdraaien');
    expect(far.sim.current?.exit).not.toBeNull();
    expect(far.sim.events.some((e) => e.kind === 'terug')).toBe(false);
  });

  it('dezelfde regel voorbij de oude vaste millimeter: 1,5 mm opzij is nog steeds het meegetrokken gat, geen tweede gat', () => {
    // Reviewed commit: beyond 1 mm the tip had to puncture its way out next to its own hole (a second hole and a fault).
    const { sim, p } = sideways(1.5);
    expect(p.lateralK * 1.5).toBeLessThan(p.tearForce);
    expect(sim.tears).toBe(0);
    expect(sim.holes.length).toBe(1);
    expect(sim.retractions).toBe(1);
    expect(sim.errors.zijde).toBe(0);
    expect(sim.events.filter((e) => e.kind === 'terug').at(-1)?.text).toMatch(/1,5 mm had meegetrokken/);
  });

  it('recht terug langs het eigen kanaal noemt geen verplaatsing', () => {
    const { sim } = sideways(0);
    expect(sim.retractions).toBe(1);
    expect(sim.events.filter((e) => e.kind === 'terug').at(-1)?.text).not.toMatch(/meegetrokken/);
  });
});

describe('Review R10.0 B5, tweede tegenlezing: een punt maakt alleen een gat met zijn punt voorop; de naald loopt nergens vast', () => {
  /** A bite on the pad turned to `k` degrees past the entry, loaded at 20 %; a wide jaw limit where the tip is the question. */
  function inTissue(id: NeedleId, depth: number, k: number, contact?: number) {
    const spec = needleSpec(id);
    const h0 = holderSpec();
    const holder: HolderSpec = { ...h0, ...(contact ? { contact } : {}), grip: { ...h0.grip, at: 0.2 } };
    const p: OrParams = { ...withNeedle(orParams(), spec), noiseFloorS: 1 };
    const sim = new OrSim(p, 'T1', 4242, { needle: spec, holder });
    const plan = padBite(p, sim.marker(0).entry[0], depth);
    const park: Vec3 = [plan.c[0], plan.c[1] + 10, plan.c[2]];
    hold(sim, park, plan.phiE - 8);
    for (let i = 1; i <= 40; i++) sim.update(FRAME, [park[0], park[1] - (10 * i) / 40, park[2]], plan.phiE - 8);
    let th = plan.phiE - 8;
    for (; th <= plan.phiE + k; th += 0.5) sim.update(FRAME, plan.c, th);
    return { sim, plan, p, th: th - 0.5 };
  }
  /** From there: the centre moved by `d` and the needle turned by `dth` degrees, in `n` frames of `dt`. */
  function moveBy(m: ReturnType<typeof inTissue>, d: Vec3, dth: number, n: number, dt: number, each?: (i: number) => void) {
    const c = m.plan.c;
    for (let i = 1; i <= n; i++) {
      m.sim.update(dt, [c[0] + (d[0] * i) / n, c[1] + (d[1] * i) / n, c[2] + (d[2] * i) / n], m.th + (dth * i) / n);
      each?.(i);
    }
  }
  const wholeAbove = (sim: OrSim) => {
    for (let i = 0; i <= 48; i++) if (needlePoint(sim.c, sim.p.needleRadius, sim.theta - (sim.p.needleArc * i) / 48, sim.frame)[1] < 0) return false;
    return true;
  };

  it('optillen vlak na de insteek: de naald verlaat het weefsel door het insteekgat en blijft niet hangen in "uittenten"', () => {
    // Second read-through (T1): 5-0, bite 1,5 mm, 10° past the entry, the centre 1 mm up and 2 mm forward in 0,5 s. The tip
    // points down and moves mostly sideways, a little forward: it counted as an exit and stayed "uittenten" with the whole
    // needle 0,49 mm above the tissue, a load of 3,30 N on the panel for as long as it was held, and a spacebar that did nothing.
    for (const [id, depth, k, d] of [['pp5_h13_rond', 1.5, 10, [0, 1, 2]], ['pp5_h13_rond', 2, 15, [0, 3, 0]], ['pp7_d9_rond', 1.5, 10, [0, 1, 1.5]], ['pp4_h17_rond', 2, 15, [0, 2, 2]]] as [NeedleId, number, number, Vec3][]) {
      const m = inTissue(id, depth, k);
      expect(m.sim.phase).toBe('in');
      moveBy(m, d, 0, 30, FRAME);
      for (let i = 0; i < 60; i++) m.sim.update(FRAME, m.sim.c, m.sim.theta);
      expect(wholeAbove(m.sim), `${id} ${d}`).toBe(true);
      expect(m.sim.phase, `${id} ${d}`).toBe('vrij');
      expect(m.sim.inTissue).toBe(false);
      expect(m.sim.force.tissue).toBe(0);
      expect(m.sim.retractions).toBe(1);
      expect(m.sim.holes.length).toBe(1);
      const text = m.sim.events.filter((e) => e.kind === 'terug').at(-1)?.text ?? '';
      expect(text).toMatch(/teruggetrokken door het insteekgat, dat de naald \d,\d mm had meegetrokken/);
      expect(namedLoad(text)).toBeLessThanOrEqual(m.sim.loadPeaks.zijwaarts + 0.05);
    }
  });

  it('na een sprong vanuit het weefsel is de naald nooit "in het weefsel" terwijl hij er helemaal boven ligt', () => {
    // Second read-through: in a grid of jumps 602 of 3420 runs ended in the tissue with the whole needle above it.
    let runs = 0;
    for (const id of ['pp5_h13_rond', 'pp7_d9_rond'] as NeedleId[]) {
      for (const k of [10, 40, 80, 120]) {
        for (const dy of [1, 3, 6]) {
          for (const dz of [-4, 0, 4]) {
            for (const dth of [-30, 0, 30]) {
              for (const n of [1, 12]) {
                const m = inTissue(id, 2, k, 100);
                if (m.sim.phase !== 'in') continue;
                moveBy(m, [dz === 0 ? 2 : 0, dy, dz], dth, n, 0.1 / n);
                for (let i = 0; i < 10; i++) m.sim.update(FRAME, m.sim.c, m.sim.theta);
                runs++;
                expect(m.sim.inTissue && wholeAbove(m.sim), `${id} k${k} dy${dy} dz${dz} dth${dth} n${n}: ${m.sim.phase}`).toBe(false);
              }
            }
          }
        }
      }
    }
    expect(runs).toBeGreaterThan(300);
  });

  it('terugtrekken met een zijwaartse belasting boven de scheurgrens scheurt het insteekgat, bij 10, 120 en 1000 Hz', () => {
    // Second read-through (T2): 5-0, bite 2 mm, 30° past the entry, in 0,1 s the centre [8, 3, 0] and 40° back: at 10 Hz the
    // message named 3,9 N (limit 3,5 N) and nothing tore; at 120 and 1000 Hz one tear.
    for (const n of [1, 12, 100]) {
      const m = inTissue('pp5_h13_rond', 2, 30);
      let shown = 0;
      moveBy(m, [8, 3, 0], -40, n, 0.1 / n, () => { shown = Math.max(shown, m.sim.forcePeak.tissue); }); // N5 L16
      expect(m.sim.phase, `${n} beelden`).toBe('vrij');
      expect(m.sim.tears, `${n} beelden`).toBe(1);
      expect((m.sim.holes[0] as Vec3[]).length, `${n} beelden`).toBe(2);
      expect(m.sim.loadPeaks.zijwaarts).toBeGreaterThanOrEqual(m.p.tearForce - 1e-9); expect(m.sim.loadPeaks.zijwaarts).toBeLessThanOrEqual(1.01 * m.p.tearForce); // N5 L8
      expect(m.sim.events.filter((e) => e.kind === 'scheur').length).toBe(1);
      if (n === 1) {
        // Round 11.1: the frame of 0,1 s is played in fixed steps; the panel shows the largest load of its steps (N10). // N5 L9
        expect(shown).toBe(m.sim.loadPeaks.zijwaarts); // N5 L9
        const text = m.sim.events.filter((e) => e.kind === 'scheur').at(-1)?.text ?? ''; // N5 L9
        expect(text).toMatch(/gescheurd bij 3,5 N \(grens 3,5 N\)/); // N5 L9
        expect(Math.abs(m.sim.loadPeaks.zijwaarts - m.p.tearForce)).toBeLessThanOrEqual(0.01 * m.p.tearForce); // N5 L9
        expect(metric(m.sim, 'piekkracht')?.value).toBe(m.sim.loadPeaks.zijwaarts);
      }
    }
    // Below the tear force the same kind of pull tears nothing, at any rate.
    for (const n of [1, 12, 100]) {
      const m = inTissue('pp5_h13_rond', 2, 40);
      moveBy(m, [5, 3, 0], -40, n, 0.1 / n);
      expect(m.sim.tears, `${n} beelden`).toBe(0);
      expect(m.sim.loadPeaks.zijwaarts).toBeLessThan(m.p.tearForce);
      expect(m.sim.retractions).toBe(1);
    }
  });

  it('een punt die achteruit aan de uitsteekkant bovenkomt, tilt het weefsel op maar maakt geen uitsteekgat', () => {
    // Second read-through (T4): 5-0, bite 2,5 mm, 120° past the entry, in 0,1 s the centre [0, 3, -4] and 30° back, in 12
    // frames: the tip came up 3,9 mm from the entry hole moving against its own point, and punctured a second hole.
    for (const d of [[0, 3, -4], [0, 3, 0]] as Vec3[]) {
      const m = inTissue('pp5_h13_rond', 2.5, 120, 100);
      let lifted = 0;
      moveBy(m, d, -30, 12, 0.1 / 12, () => {
        if (m.sim.phase === 'uittenten') {
          lifted++;
          // Not out through the entry hole at that moment: the tip is far from it.
          expect(m.sim.retractions).toBe(0);
          expect(Math.abs(m.sim.tip()[2] - (m.sim.holes[0] as Vec3[])[0]![2])).toBeGreaterThan(2);
        }
      });
      for (let i = 0; i < 20; i++) m.sim.update(FRAME, m.sim.c, m.sim.theta);
      expect(lifted, `${d}`).toBeGreaterThan(0);
      expect(m.sim.loadPeaks.overkant).toBeGreaterThan(0);
      expect(m.sim.holes.length, `${d}`).toBe(1);
      expect(m.sim.events.some((e) => e.kind === 'uitsteek')).toBe(false);
      expect(m.sim.errors.zijde).toBe(0);
      // Pulled on, the needle ends above the tissue: out by its entry hole.
      expect(m.sim.phase).toBe('vrij');
      expect(m.sim.retractions).toBe(1);
    }
    // The same further on, where the lifted tissue is loaded above the exit threshold while the tip still moves against its
    // point (110° past the entry, [0, 3, -3] and 10° back in 0,2 s): lifting alone does not make the tip come out.
    const m = inTissue('pp5_h13_rond', 2.5, 110, 100);
    let above = 0;
    moveBy(m, [0, 3, -3], -10, 24, 0.2 / 24, () => {
      if (m.sim.phase === 'uittenten' && m.sim.force.tissue >= m.p.exitFactor * m.p.punctureForce) above++;
    });
    expect(above).toBeGreaterThan(0);
    expect(m.sim.holes.length).toBe(1);
    expect(m.sim.events.some((e) => e.kind === 'uitsteek')).toBe(false);
    expect(m.sim.phase).toBe('vrij');
  });

  it('na de uitsteek de punt naast het meegetrokken uitsteekgat in het weefsel duwen: de uitsteek blijft staan', () => {
    // Second read-through (T3): no test watched the far side of the overlap at the exit hole. 4-0, a wide jaw limit, 30° past
    // the exit: pushed [0, -3, 0] the tip goes back in through the hole the needle holds; pushed [0, -3,5, 1] it dips in beside it.
    const pushed = (push: Vec3) => {
      const spec = needleSpec('pp4_h17_rond');
      const h0 = holderSpec();
      const p: OrParams = { ...withNeedle(orParams(), spec), noiseFloorS: 1 };
      const sim = new OrSim(p, 'T1', 4242, { needle: spec, holder: { ...h0, contact: 100, grip: { ...h0.grip, at: 0.2 } } });
      const plan = padBite(p, sim.marker(0).entry[0], 2);
      const park: Vec3 = [plan.c[0], plan.c[1] + 10, plan.c[2]];
      hold(sim, park, plan.phiE - 8);
      for (let i = 1; i <= 40; i++) sim.update(FRAME, [park[0], park[1] - (10 * i) / 40, park[2]], plan.phiE - 8);
      let th = plan.phiE - 8;
      for (; th <= plan.phiX + 30; th += 1) sim.update(FRAME, plan.c, th);
      for (let i = 1; i <= 60; i++) sim.update(FRAME, [plan.c[0] + (push[0] * i) / 60, plan.c[1] + (push[1] * i) / 60, plan.c[2] + (push[2] * i) / 60], th - 1);
      return sim;
    };
    const through = pushed([0, -3, 0]);
    expect(through.tip()[1]).toBeLessThan(-0.4);
    expect(through.phase).toBe('in');
    expect(through.current?.exit).toBeNull();
    expect(through.pullThrough()).toBe(false);
    const beside = pushed([0, -3.5, 1]);
    expect(beside.tip()[1]).toBeLessThan(-0.9);
    expect(beside.phase).toBe('uitdraaien');
    expect(beside.current?.exit).not.toBeNull();
    expect(beside.events.some((e) => e.kind === 'terug')).toBe(false);
    // It presses on whole tissue there, and that is shown and recorded.
    expect(beside.loadPeaks.punt).toBeGreaterThan(0.5);
  });
});

describe('Review R10.0 B6: de debrief toont de lading van elke insteek, ook van een herhaalde', () => {
  it('prikken op 50 %, terug, boven het kussen op 30 % laden en 0,8 mm verder opnieuw prikken: twee ladingen in volgorde', () => {
    // Reviewed commit: two entries in the log, two holes, passes 2, and only "50 %" in the debrief.
    const { sim, p } = make('pp7_d9_rond', 0.5);
    const z = p.needleRadius - 3.5;
    hold(sim, [0, 1, z], 180);
    down(sim, 0, z);
    down(sim, 0, z, 200, FRAME, -1.2, 1);
    expect(sim.grasp(0.3, 90)).toBe(true);
    for (let i = 1; i <= 40; i++) sim.update(FRAME, [(0.8 * i) / 40, 1, z], 180);
    down(sim, 0.8, z);
    expect(sim.holes.length).toBe(2);
    expect(sim.current?.passes).toBe(2);
    const entries = sim.events.filter((e) => e.kind === 'insteek').length;
    expect(entries).toBe(2);
    expect(sim.loads.length).toBe(entries);
    expect(sim.loads.map((l) => l.at)).toEqual([0.5, 0.3]);
    expect(metric(sim, 'laden')?.note).toMatch(/^1: 50 % van de draad naar de punt, 90° \(loodrecht\); 2: 30 % van de draad naar de punt, 90° \(loodrecht\)$/);
    expect(sim.current?.load).toEqual({ at: 0.3, angle: 90 });
  });

  it('ook een insteek door een bestaand gat telt als insteek met zijn lading', () => {
    const { sim, p } = make('pp7_d9_rond', 0.5);
    const z = p.needleRadius - 3.5;
    hold(sim, [0, 1, z], 180);
    down(sim, 0, z);
    down(sim, 0, z, 200, FRAME, -1.2, 1);
    expect(sim.grasp(0.4, 90)).toBe(true);
    down(sim, 0, z);
    expect(sim.holes.length).toBe(1);
    expect(sim.loads.map((l) => l.at)).toEqual([0.5, 0.4]);
  });
});

describe('Review R10.0 B7: wat het paneel in T0 toont, staat in de debrief', () => {
  it('T0 met 5-0: doordrukken tot de prik geeft dezelfde puntbelasting in het paneel en in de rij per bron', () => {
    // Reviewed commit: the panel showed 0,525 N, one prick counted, and the debrief of T0 had no row per source.
    const { sim } = make('pp5_h13_rond', undefined, 'T0');
    hold(sim, [0, 1, 4], 180);
    let shown = 0;
    for (let i = 1; i <= 6; i++) {
      sim.update(FRAME, [0, 1 - (1.5 * i) / 6, 4], 180);
      shown = Math.max(shown, sim.forcePeak.tissue); // N5 L16
    }
    sim.finish();
    expect(Math.abs(shown - sim.p.punctureForce)).toBeLessThanOrEqual(0.01 * sim.p.punctureForce); // N5 L14
    expect(sim.pricks).toBe(1);
    const row = metric(sim, 'belasting_bronnen');
    expect(row).toBeDefined();
    expect(row?.value).toBe(shown);
    expect(row?.note).toMatch(/punt bij het indrukken 0,30 N/); // N5 L14
  });

  it('zonder aanraken toont de rij in T0 "geen belasting"', () => {
    const { sim } = make('pp5_h13_rond', undefined, 'T0');
    hold(sim, [0, 3, 4], 180);
    sim.finish();
    expect(metric(sim, 'belasting_bronnen')?.note).toBe('geen belasting');
  });
});

describe('Review R10.0 B8 (bekende afwijking, hoort bij de vaste tijdstap van ronde 11): prikken en scheuren hangen af van de beeldsnelheid', () => {
  /** 5-0: prick straight down at theta 180°, y from +1 to −1 in 0,1 s. */
  function prick(hz: number) {
    const { sim, p } = make('pp5_h13_rond');
    const z = p.needleRadius - 3.5;
    hold(sim, [0, 1, z], 180);
    let shown = 0;
    for (let i = 1; i <= hz / 10; i++) {
      sim.update(1 / hz, [0, 1 - (2 * i) / (hz / 10), z], 180);
      shown = Math.max(shown, sim.forcePeak.tissue); // N5 L16
    }
    return { sim, shown };
  }
  /** 5-0, bite 2 mm: 1° steps to the last step before phiE + 25°, then the centre 7,2 mm sideways in 0,2 s. */
  function tearSideways(hz: number) {
    const { sim, plan } = bite('pp5_h13_rond', 2);
    let th = plan.phiE - 8;
    for (; th < plan.phiE + 25; th += 1) sim.update(FRAME, plan.c, th);
    const n = Math.round(0.2 * hz);
    for (let i = 1; i <= n; i++) sim.update(1 / hz, [plan.c[0] + (7.2 * i) / n, plan.c[1], plan.c[2]], th - 1);
    return { sim, first: sim.tearMarks[0] ? (sim.tearMarks[0].to[0] - plan.c[0]) : null };
  }

  it('de geregistreerde prikdrempel is bij elke tijdstap dezelfde (dit deel klopt al)', () => {
    const forces = [10, 60, 1000].map((hz) => prick(hz).sim.current?.punctureForce ?? NaN);
    for (const f of forces) expect(f).toBeCloseTo(forces[0] as number, 9);
  });

  // Reviewed commit and R2.9: the tip peak for the panel is 1,300 N at 10 Hz and 0,322 N at 60 Hz (threshold 0,3003 N).
  it('BEKENDE AFWIJKING: de puntpiek voor het paneel is bij 10 Hz gelijk aan die bij 60 Hz (binnen 5 %)', () => { // N5 L10
    const slow = prick(10);
    const fast = prick(60);
    expect(Math.abs(slow.sim.loadPeaks.punt - fast.sim.loadPeaks.punt) / fast.sim.loadPeaks.punt).toBeLessThan(0.05);
  });

  // Reviewed commit and R2.9: two tears at 10 Hz (the first at 3,6 mm and 5,4 N), three at 60 Hz (2,4 mm and 3,6 N) and
  // three at 1000 Hz (2,34 mm and 3,51 N).
  it('BEKENDE AFWIJKING: zijwaarts trekken geeft bij 10 Hz evenveel scheuren als bij 1000 Hz, de eerste op dezelfde plek', () => { // N5 L10
    const slow = tearSideways(10);
    const ref = tearSideways(1000);
    expect(slow.sim.tears).toBe(ref.sim.tears);
    expect(Math.abs((slow.first as number) - (ref.first as number))).toBeLessThan(0.5);
  });
});

describe('Review R10.0: de melding over een ouder model komt mee bij het inlezen van een export', () => {
  function exported() {
    const { sim, plan } = bite('pp5_h13_rond', 2, 0.2);
    turnSteps(sim, plan.c, plan.phiE - 8, 60, 1);
    sim.finish();
    return { sim, json: exportAttempt(attemptOf(sim)) };
  }

  it('inlezen geeft de poging en de melding samen terug: geen melding bij dit model, wel bij een ouder of ander model', () => {
    // Reviewed commit: `fromExport` did not read the model and gave no message; only a separate function did.
    const { sim, json } = exported();
    const same = readExport(JSON.stringify(json));
    expect(same.note).toBeNull();
    expect(JSON.stringify([same.attempt.sim.poses, same.attempt.sim.events])).toBe(JSON.stringify([sim.poses, sim.events]));
    const { model: _model, ...old } = json;
    const older = readExport(JSON.stringify(old));
    expect(older.note).toMatch(/ouder model van de OK-fysica/);
    expect(older.note).toContain(OK_MODEL);
    expect(readExport(JSON.stringify({ ...json, model: 'ok-42' })).note).toMatch(/ander model van de OK-fysica \(ok-42/);
    expect(same.same).toBe(true);
    expect(same.difference).toBeNull();
  });

  it('het model na de review heeft een eigen versie: een export van de beoordeelde bouw (ok-10.0) krijgt de melding', () => {
    // Read-through before the pull request (T2): the repairs change the outcome of the same inputs, but the version stayed
    // 'ok-10.0', so an export of the reviewed build replayed differently without a word.
    expect(OK_MODEL).not.toBe('ok-10.0');
    const { json } = exported();
    expect(json.model).toBe(OK_MODEL);
    const r = readExport(JSON.stringify({ ...json, model: 'ok-10.0' }));
    expect(r.note).toMatch(/ander model van de OK-fysica \(ok-10\.0; dit is ok-10\.3a\)/); // N5 L12 · P7 M1 · Q7 R1 · L16 V1 · L24 X1
  });

  it('geeft het naspelen een andere uitkomst dan in de export staat, dan zegt het inlezen dat, met de aantallen', () => {
    // An export of R2.9 in which the jaws went through the tissue: the same inputs now stop at the limit (no stitch).
    const { json } = exported();
    const stored = { ...json, stitches: [{}, {}], events: json.events.slice(0, -1) };
    const r = readExport(JSON.stringify(stored));
    expect(r.same).toBe(false);
    expect(r.difference).toMatch(/andere uitkomst dan in de export staat: daar 2 steken, \d+ gat(en)? en \d+ gebeurtenis(sen)?, nu 0 steken/);
    const moved = { ...json, holes: json.holes.map((h) => h.map((q) => [q[0] + 0.01, q[1], q[2]])) };
    expect(readExport(JSON.stringify(moved)).difference).toMatch(/de aantallen zijn gelijk/);
    const { stitches: _s, ...bare } = json;
    const none = readExport(JSON.stringify(bare));
    expect(none.same).toBeNull();
    expect(none.difference).toBeNull();
  });

  it('wat geen export van de OK is, wordt geweigerd met een reden', () => {
    expect(() => readExport('geen json')).toThrow(/geen geldige JSON/);
    expect(() => readExport(JSON.stringify({ format: 'iets-anders/1' }))).toThrow(/geen export van de OK-simulator/);
    const { json } = exported();
    const { input: _input, ...noInput } = json;
    expect(() => readExport(JSON.stringify(noInput))).toThrow(/invoer ontbreekt/);
    expect(() => readExport(JSON.stringify({ ...json, input: [{ k: 'u' }, null] }))).toThrow(/beschadigd/);
  });
});
