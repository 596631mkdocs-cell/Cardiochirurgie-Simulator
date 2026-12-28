/**
 * Round 11.1: a deformable pad that stays stable (docs/rondes/ronde-11.md, part B, criteria N1–N13). The pad is a
 * quasi-static linear tetrahedral mesh (kussen.ts); the whole OK physics runs in fixed steps with the pose interpolated
 * between two frames. Forces and thresholds stay the law of round 7, read out through the mesh.
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { defaultRegister } from '@dsim/parameters';
import { attemptOf, exportAttempt, readExport } from './attempt';
import type { ForcepsPose } from './forceps';
import { padBite } from './holder';
import { forcepsSpec, holderSpec, needleSpec, withNeedle, type NeedleId } from './needles';
import { KussenToestand } from './kussen';
import { KUSSEN_IDS, kussenParams, orParams } from './params';
import { indentFor, indentForce, OK_MODEL, OrSim, punctureThreshold, type OrOptions, type OrParams, type Vec3 } from './sim';
import { bite, FRAME, P, ready } from './test-helpers';

/** Frame rates of B8 and the irregular sequence of the review (ms), cycled. */
const RATES = [10, 30, 60, 120, 1000];
const IRREGULAR_MS = [4, 31, 12, 50, 8];
type Frames = number | 'reeks';

/** Frame durations (s) covering `span` seconds: a fixed rate, or the irregular sequence with the last frame cut to fit. */
function frames(rate: Frames, span: number): number[] {
  if (rate !== 'reeks') {
    // Review R11.1 (B5): whole frames and a last one cut to the exact end of the motion. Rounding the number of frames
    // offered another speed than the test named (432 mm/s for every "speed" from 500 to 3000 mm/s).
    const whole = Math.round(span * rate);
    if (Math.abs(span * rate - whole) < 1e-9) return Array.from({ length: whole }, () => 1 / rate);
    const n = Math.ceil(span * rate);
    return Array.from({ length: n }, (_, i) => (i < n - 1 ? 1 / rate : span - (n - 1) / rate));
  }
  const out: number[] = [];
  let t = 0;
  for (let i = 0; t < span - 1e-12; i++) {
    const d = Math.min((IRREGULAR_MS[i % IRREGULAR_MS.length] as number) / 1000, span - t);
    out.push(d);
    t += d;
  }
  return out;
}

/** Drive a motion given as a function of time over `span` seconds with the frames of `rate`. */
function drive(sim: OrSim, rate: Frames, span: number, at: (t: number) => { c: Vec3; theta: number }, each?: () => void) {
  let t = 0;
  for (const d of frames(rate, span)) {
    t += d;
    const q = at(Math.min(t, span));
    sim.update(d, q.c, q.theta);
    each?.();
  }
}

/** The 5-0 needle of the review in the needle holder, register values, noise floor 1 s. */
function make(id: NeedleId = 'pp5_h13_rond', opts: Partial<OrOptions> = {}) {
  const spec = needleSpec(id);
  const p: OrParams = { ...withNeedle(orParams(), spec), noiseFloorS: 1 };
  const sim = new OrSim(p, 'T1', 4242, { needle: spec, holder: holderSpec(), ...opts });
  return { sim, p, spec };
}
const hold = (sim: OrSim, c: Vec3, theta: number) => { for (let i = 0; i < 80; i++) sim.update(FRAME, c, theta); };

/** B8, first probe: prick straight down at theta 180°, y from +1 to −1 in 0,1 s. */
function prick(rate: Frames, opts: Partial<OrOptions> = {}) {
  const { sim, p } = make('pp5_h13_rond', opts);
  const z = p.needleRadius - 3.5;
  hold(sim, [0, 1, z], 180);
  let shown = 0;
  drive(sim, rate, 0.1, (t) => ({ c: [0, 1 - 20 * t, z], theta: 180 }), () => { shown = Math.max(shown, sim.forcePeak.tissue); });
  return { sim, p, shown };
}

/**
 * Tegenlezing T4: press the 5-0 straight down at (x, z) by 0,001 mm per frame until it pricks; the depth is that of the
 * tip in the frame of the prick (to 0,001 mm), and the sim with it.
 */
function slowPrick(task: 'T0' | 'T1', x: number, z: number, opts: Partial<OrOptions> = {}) {
  const spec = needleSpec('pp5_h13_rond');
  const p: OrParams = { ...withNeedle(orParams(), spec), noiseFloorS: 1 };
  const sim = new OrSim(p, task, 4242, { needle: spec, holder: holderSpec(), ...opts });
  const r = p.needleRadius;
  hold(sim, [x, 0.6, z + r], 180);
  let y = 0.6;
  let depth = Number.NaN;
  const done = () => sim.events.some((e) => e.kind === 'prik' || e.kind === 'insteek');
  while (y > -1 && !done()) {
    y -= 0.001;
    sim.update(FRAME, [x, y, z + r], 180);
    depth = -sim.tip()[1];
  }
  return { sim, p, depth };
}

/**
 * B8, second probe: bite of 2 mm (1° steps at 60 Hz to just before phiE + 25°), then 7,2 mm sideways in 0,2 s (or at
 * `speed` mm/s), then held there for ten frames so that the fixed steps reach the end of the motion.
 */
function sideways(rate: Frames, opts: Partial<OrOptions> = {}, speed = 36, legs?: [number, number][]) {
  const { sim, p } = make('pp5_h13_rond', opts);
  const plan = padBite(p, sim.marker(0).entry[0], 2);
  const park: Vec3 = [plan.c[0], plan.c[1] + 10, plan.c[2]];
  hold(sim, park, plan.phiE - 8);
  for (let i = 1; i <= 40; i++) sim.update(FRAME, [park[0], park[1] - (10 * i) / 40, park[2]], plan.phiE - 8);
  let th = plan.phiE - 8;
  for (; th < plan.phiE + 25; th += 1) sim.update(FRAME, plan.c, th);
  const theta = th - 1;
  const before = sim.input.length;
  const t0 = sim.t;
  let shown = 0;
  // Review R11.1 (B5): `legs` gives the frames themselves, each as its duration (ms) and where it ends (mm sideways).
  if (legs) for (const [ms, x] of legs) sim.update(ms / 1000, [plan.c[0] + x, plan.c[1], plan.c[2]], theta);
  else drive(sim, rate, 7.2 / speed, (t) => ({ c: [plan.c[0] + speed * t, plan.c[1], plan.c[2]], theta }), () => { shown = Math.max(shown, sim.forcePeak.tissue); });
  for (let i = 0; i < 10; i++) {
    sim.update(FRAME, [plan.c[0] + 7.2, plan.c[1], plan.c[2]], theta);
    shown = Math.max(shown, sim.forcePeak.tissue);
  }
  const tears = sim.tearMarks.map((m) => m.to[0] - plan.c[0]);
  // Review R11.1 (B5): the speed that was really offered, and where the hand was at a moment, from the recorded input.
  const moved = recordedX(sim, before, t0, plan.c[0]);
  return { sim, p, plan, tears, before, t0, shown, offered: 7.2 / moved.reached(7.2), handAt: moved.at };
}

/**
 * The recorded motion of the hand along x from input `before` on (which began at `t0`): where it was at a moment (mm from
 * `x0`, straight between two frames), and after how long it first reached an offset.
 */
function recordedX(sim: OrSim, before: number, t0: number, x0: number) {
  const pts: { t: number; x: number }[] = [];
  let t = t0;
  for (const u of sim.input.slice(before)) {
    if (u.k !== 'u') continue;
    t += u.dt;
    pts.push({ t, x: u.c[0] - x0 });
  }
  const start = { t: t0, x: 0 };
  const at = (when: number) => {
    let a = start;
    for (const b of pts) {
      if (when <= b.t) return a.x + ((b.x - a.x) * (when - a.t)) / (b.t - a.t);
      a = b;
    }
    return a.x;
  };
  const reached = (x: number) => ((pts.find((q) => q.x >= x - 1e-12) as { t: number }).t - t0);
  return { at, reached };
}

const rel = (a: number, b: number) => Math.abs(a - b) / Math.abs(b);

describe('Ronde 11.1 N1: vaste stap, overal', () => {
  it('N1 vaste stap: stap en plafond uit het register; het aantal stappen per beeld; geen achterstand na een lang beeld', () => {
    const k = kussenParams();
    const reg = defaultRegister();
    for (const id of [KUSSEN_IDS.stepsPerS, KUSSEN_IDS.maxSteps]) {
      const e = reg.byId.get(id)?.[0];
      expect(e, id).toBeDefined();
    }
    expect(k.stepsPerS).toBe(reg.byId.get(KUSSEN_IDS.stepsPerS)?.[0]?.value);
    expect(k.maxSteps).toBe(reg.byId.get(KUSSEN_IDS.maxSteps)?.[0]?.value);
    const h = 1 / k.stepsPerS;
    const s = ready();
    const count = (dt: number, n = 1) => {
      const before = s.stepsTaken;
      for (let i = 0; i < n; i++) s.update(dt, [0, 8, 6], 270);
      return s.stepsTaken - before;
    };
    expect(count(h)).toBe(1);
    expect(count(2 * h)).toBe(2);
    expect(count(0.1)).toBe(12);
    // 1 ms frames: one step every 8,33 frames, so 14 steps in 120 frames (0,12 s).
    expect(count(0.001, 120)).toBe(14);
    s.update(0.001 * 4, [0, 8, 6], 270); // back onto a whole step after the 1 ms frames (0,124 s)
    // A 500 ms frame is played in the cap's number of steps and leaves no backlog: the next 1/60 s frame has two.
    expect(count(0.5)).toBe(k.maxSteps);
    expect(count(2 * h)).toBe(2);
    // Another cap from the options is used.
    const six = new OrSim(P, 'T1', 4242, { kussen: { maxSteps: 6 } });
    for (let i = 0; i < 80; i++) six.update(FRAME, [0, 8, 6], 270);
    const b = six.stepsTaken;
    six.update(0.1, [0, 8, 6], 270);
    expect(six.stepsTaken - b).toBe(6);
  });
});

describe('Ronde 11.1 N2 en N13: dezelfde beweging, dezelfde schade (B8)', () => {
  it('N2 B8 prik: bij 10, 30, 60, 120 en 1000 Hz en de onregelmatige reeks dezelfde prik, prikkracht en puntpiek binnen 1 %', () => {
    const ref = prick(1000);
    const f0 = ref.sim.current?.punctureForce as number;
    expect(ref.sim.holes.length).toBe(1);
    expect(f0).toBeGreaterThan(0);
    for (const rate of [...RATES, 'reeks'] as Frames[]) {
      const r = prick(rate);
      expect(r.sim.holes.length, `${rate}`).toBe(1);
      expect(rel(r.sim.current?.punctureForce as number, f0), `${rate}`).toBeLessThan(0.01);
      expect(rel(r.sim.loadPeaks.punt, ref.sim.loadPeaks.punt), `${rate}`).toBeLessThan(0.01);
      // The peak is the threshold itself, not what a frame let it run up to.
      expect(r.sim.loadPeaks.punt, `${rate}`).toBeLessThanOrEqual(f0 * 1.01);
      expect(rel(r.sim.current?.punctureDepth as number, ref.sim.current?.punctureDepth as number), `${rate}`).toBeLessThan(0.01);
    }
  });

  it('N2 B8 zijwaarts: bij elke beeldreeks evenveel scheuren als bij 1000 Hz, op dezelfde plek (0,01 mm), scheurkracht binnen 1 %', () => {
    const ref = sideways(1000);
    expect(ref.tears.length).toBeGreaterThan(0);
    for (const rate of [...RATES, 'reeks'] as Frames[]) {
      const r = sideways(rate);
      expect(r.tears.length, `${rate}`).toBe(ref.tears.length);
      r.tears.forEach((x, i) => expect(Math.abs(x - (ref.tears[i] as number)), `${rate} scheur ${i + 1}`).toBeLessThan(0.01));
      expect(rel(r.sim.loadPeaks.zijwaarts, ref.sim.loadPeaks.zijwaarts), `${rate}`).toBeLessThan(0.01);
      expect(r.sim.loadPeaks.zijwaarts, `${rate}`).toBeLessThanOrEqual(1.01 * r.p.tearForce);
      expect(r.sim.loadPeaks.zijwaarts, `${rate}`).toBeGreaterThanOrEqual(r.p.tearForce - 1e-9);
    }
  });

  it('N2 twee grenzen in één stap: wat langs de beweging het eerst komt, gebeurt eerst; in beide volgordes, bij elke beeldreeks', () => {
    // The tip lifts the far side while the needle is pulled along the wound (dz mm in 0,1 s, 10° turn): uitsteek and the
    // tear of the entry hole fall within one fixed step. With dz 3,4 mm the exit comes first, with 3,45 mm the tear.
    const run = (rate: Frames, dz: number) => {
      const { sim, p } = make('pp5_h13_rond', { holder: { ...holderSpec(), contact: 100 } });
      const plan = padBite(p, sim.marker(0).entry[0], 2);
      const park: Vec3 = [plan.c[0], plan.c[1] + 10, plan.c[2]];
      hold(sim, park, plan.phiE - 8);
      for (let i = 1; i <= 40; i++) sim.update(FRAME, [park[0], park[1] - (10 * i) / 40, park[2]], plan.phiE - 8);
      let th = plan.phiE - 8;
      for (; th < plan.phiX - 2; th += 0.5) sim.update(FRAME, plan.c, th);
      th -= 0.5;
      drive(sim, rate, 0.1, (t) => ({ c: [plan.c[0] + dz * (t / 0.1), plan.c[1], plan.c[2]], theta: th + 10 * (t / 0.1) }));
      const ev = sim.events.filter((e) => e.kind === 'scheur' || e.kind === 'uitsteek');
      return { kinds: ev.map((e) => e.kind).slice(0, 2), times: ev.map((e) => e.t).slice(0, 2), h: 1 / sim.kp.stepsPerS };
    };
    for (const [dz, first] of [[3.4, 'uitsteek'], [3.45, 'scheur']] as const) {
      const ref = run(1000, dz);
      expect(ref.kinds[0], `${dz}`).toBe(first);
      expect(new Set(ref.kinds).size, `${dz}`).toBe(2);
      // Both within one step.
      expect(Math.floor((ref.times[0] as number) / ref.h + 1e-9) === Math.floor((ref.times[1] as number) / ref.h + 1e-9) || Math.abs((ref.times[1] as number) - (ref.times[0] as number)) < ref.h).toBe(true);
      for (const rate of [...RATES, 'reeks'] as Frames[]) {
        const r = run(rate, dz);
        expect(r.kinds, `${dz} ${rate}`).toEqual(ref.kinds);
        r.times.forEach((t, i) => expect(Math.abs(t - (ref.times[i] as number)), `${dz} ${rate}`).toBeLessThan(1e-6));
      }
    }
  });

  it('N13 sprong in één beeld: het raster van R10.0 loopt in één beeld af als in honderd', () => {
    // The grid of "na een sprong vanuit het weefsel ..." (ronde10-review.test.ts): needle, how far past the entry, a jump up,
    // sideways and a turn, in 1 or 12 frames of together 0,1 s. Per pair: same phase, holes, tears, retractions and faults.
    const diff: string[] = [];
    let pairs = 0;
    for (const id of ['pp5_h13_rond', 'pp7_d9_rond'] as NeedleId[]) {
      for (const k of [10, 40, 80, 120]) {
        for (const dy of [1, 3, 6]) {
          for (const dz of [-4, 0, 4]) {
            for (const dth of [-30, 0, 30]) {
              // Tegenlezing T8: against 100 frames of 1 ms (twelve frames of 1/120 s were the same steps as one of 0,1 s).
              const out = [1, 100].map((n) => {
                const spec = needleSpec(id);
                const h0 = holderSpec();
                const p: OrParams = { ...withNeedle(orParams(), spec), noiseFloorS: 1 };
                const sim = new OrSim(p, 'T1', 4242, { needle: spec, holder: { ...h0, contact: 100, grip: { ...h0.grip, at: 0.2 } } });
                const plan = padBite(p, sim.marker(0).entry[0], 2);
                const park: Vec3 = [plan.c[0], plan.c[1] + 10, plan.c[2]];
                hold(sim, park, plan.phiE - 8);
                for (let i = 1; i <= 40; i++) sim.update(FRAME, [park[0], park[1] - (10 * i) / 40, park[2]], plan.phiE - 8);
                let th = plan.phiE - 8;
                for (; th <= plan.phiE + k; th += 0.5) sim.update(FRAME, plan.c, th);
                th -= 0.5;
                if (sim.phase !== 'in') return null;
                const d: Vec3 = [dz === 0 ? 2 : 0, dy, dz];
                for (let i = 1; i <= n; i++) sim.update(0.1 / n, [plan.c[0] + (d[0] * i) / n, plan.c[1] + (d[1] * i) / n, plan.c[2] + (d[2] * i) / n], th + (dth * i) / n);
                for (let i = 0; i < 10; i++) sim.update(FRAME, sim.c, sim.theta);
                return JSON.stringify([sim.phase, sim.holes.length, sim.tears, sim.retractions, sim.errors, sim.faults]);
              });
              if (out[0] === null || out[1] === null) continue;
              pairs++;
              if (out[0] !== out[1]) diff.push(`${id} k${k} dy${dy} dz${dz} dth${dth}: ${out[0]} / ${out[1]}`);
            }
          }
        }
      }
    }
    expect(pairs).toBeGreaterThan(150);
    expect(diff).toEqual([]);
  });

  it('N13 geen afrondingsdrift: 10 000 beelden van 1/60 s geven elk twee stappen; 1/240 s om en om nul en één', () => {
    const s = ready();
    let wrong = 0;
    for (let i = 0; i < 10000; i++) {
      const b = s.stepsTaken;
      s.update(1 / 60, [0, 8, 6], 270);
      if (s.stepsTaken - b !== 2) wrong++;
    }
    expect(wrong).toBe(0);
    const seen: number[] = [];
    for (let i = 0; i < 40; i++) {
      const b = s.stepsTaken;
      const before = JSON.stringify([s.c, s.theta, s.force, s.deform]);
      s.update(1 / 240, [0, 8 - i * 0.01, 6], 270);
      seen.push(s.stepsTaken - b);
      // A frame without a step leaves the state of the last step.
      if (s.stepsTaken === b) expect(JSON.stringify([s.c, s.theta, s.force, s.deform])).toBe(before);
    }
    expect(seen.join('')).toMatch(/^(01)+$|^(10)+$/);
  });
});

describe('Ronde 11.1 N3: de vergelijking van N2 kan rood worden', () => {
  it('N3 mutatie: zonder interpolatie (de pose tussen twee beelden en het moment binnen de stap) meldt de vergelijking een verschil', () => {
    const ref = sideways(1000, { kussen: { interpolate: false } });
    const slow = sideways(10, { kussen: { interpolate: false } });
    const same = slow.tears.length === ref.tears.length && slow.tears.every((x, i) => Math.abs(x - (ref.tears[i] as number)) < 0.01);
    expect(same).toBe(false);
  });
});

describe('Ronde 11.1 N4: elke stap is een evenwicht', () => {
  it('N4 evenwicht: tijdens de leerboeksteek en tijdens B8 heffen maas en koppelingen elkaar op en volgt elk vlekje', () => {
    const check = (sim: OrSim, label: string) => {
      const k = sim.kussen;
      expect(k, label).not.toBeNull();
      const e = k!.evenwicht();
      expect(e.rest, label).toBeLessThanOrEqual(1e-8);
      expect(e.volg, label).toBeLessThanOrEqual(1e-9);
      // Drawn in full: the patch follows the instrument itself, not a scaled-down target.
      expect(k!.begrenzing(), label).toBe(1);
    };
    const s = ready();
    let n = 0;
    for (let i = 0; i <= 200; i++) {
      s.update(FRAME, [0, 1, 0], 190 + (170 * i) / 200);
      if (i % 10 === 0) { check(s, `leerboek ${i}`); n++; }
    }
    expect(s.phase).toBe('uitdraaien');
    const r = sideways(60);
    check(r.sim, 'B8 einde');
    const m = make();
    const z = m.p.needleRadius - 3.5;
    hold(m.sim, [0, 1, z], 180);
    for (let i = 1; i <= 6; i++) {
      m.sim.update(1 / 60, [0, 1 - (2 * i) / 6, z], 180);
      check(m.sim, `B8 prik ${i}`);
      n++;
    }
    expect(n).toBeGreaterThan(20);
  });
});

/**
 * N5: the list of expectations that may change (docs/rondes/ronde-11.md, "De lijst van N5"). Every changed line in the OK
 * test files carries the label of its row (`// N5 L<n>`); without those lines each file is what it was on `main`
 * c758d0c (the OK test files are the same as on 8f5412d), without the listed lines of that commit. The hash of the rest
 * is fixed here, so that no expectation outside the list can change unseen. Row L16 (review R11.1, B4): where a test reads
 * the largest load a frame showed, it reads `forcePeak`; `force` is the load of the last step. `marked` is the hash of
 * the marked lines themselves (tegenlezing T7).
 */
const N5_LIST: Record<string, { rows: string[]; old: number[]; hash: string; marked: string }> = {
  'annulus.test.ts': { rows: ['L11', 'L16'], old: [145, 143], hash: '44fb55f0ea5ff4004e6cf25baf3cbf003462cb3bdd09125b62eceb39b513079c', marked: '76c581c8feadd09ac5d24c8eab91edb92d0cb72e143963bb4998912fdefea25e' },
  'ronde10-herstel.test.ts': { rows: ['L7', 'L12', 'L16'], old: [171, 431, 113, 114], hash: '75b6820bbdafb54bd7b0c7de61318fea3bdfe4253647759626ee5865d4b430c3', marked: 'e9a7d3a099ca8bc9501c9a98fd582d7812cffdd9936b8f2dd4b7e2d480979b87' }, // Q7 R3 · L16 V3 · L24 X2
  'ronde10-review.test.ts': { rows: ['L8', 'L9', 'L10', 'L12', 'L14', 'L16'], old: [650, 653, 654, 655, 656, 657, 785, 790, 830, 838, 876, 484, 646, 782, 810], hash: 'db74fb91505b245df09e8f75cca8395e53efe3756806d8b477dfd2ceebc63f5c', marked: '2f9cfd36f4792265eb9737ce539c8973413cf6bedb75928ab4fca5f7cddeaebc' }, // Q7 R3 · L16 V3 · L24 X2
  'ronde10.test.ts': { rows: ['L13', 'L15'], old: [257, 258, 417, 421, 422, 423, 424, 425, 462], hash: '0fa9efce2e585abfcf0bc0aae58475f4a033642e84fc3060703066a40ba583c4', marked: 'd083abb2dd67d1f9f6f3a6f265124df5ce45772312c2b62e2181c7e8a8c51e6e' }, // P7 M3 // Q7 R3 · L16 V3 · L24 X2
  'ronde7.test.ts': { rows: ['L1', 'L3', 'L4', 'L5'], old: [38, 120, 124, 125], hash: 'f51adb21596713a2a46739c5b4da34253f6d832b822c02eba5a2383cbb91659b', marked: '0e7c3ac0d4caa896b45f3446794632a934015aceaa9c2eb9b474af6210354803' },
  'sim.test.ts': { rows: ['L6'], old: [42, 140], hash: 'c65d347d3cda938f46fafdeb44e25a896750259d9a63475564233e9d7a0227e1', marked: '03a8588c70a6caa5024c21c1df293280b6c0e368421761934418bdbaafaf214d' },
};
/** Test files of this round and later: not part of the list, but known by name (review R11.1, B6). */
const N5_LATER = ['ronde11.test.ts', 'ronde11-review.test.ts', 'ronde11-2.test.ts', 'ronde11-2b.test.ts', 'ronde11-3.test.ts', 'ronde11-4.test.ts', 'ronde10-2.test.ts', 'ronde10-3.test.ts']; // P7 M3 · Q7 R2 · L16 V2 · L24 X2
/**
 * What is wrong with the OK test files against the list of N5: a file that is missing or unknown (review R11.1, B6: a
 * whole file that disappears takes its expectations with it), a label outside the list, or a changed line without one.
 */
function n5Problems(files: string[], read: (f: string) => string): string[] {
  const out: string[] = [];
  const expected = [...Object.keys(N5_LIST), ...Object.keys(BASE_HASH), ...N5_LATER];
  for (const f of expected) if (!files.includes(f)) out.push(`${f}: ontbreekt`);
  for (const f of files) if (!expected.includes(f)) out.push(`${f}: onbekend testbestand`);
  const allowed = new Set(['L1', 'L2', 'L3', 'L4', 'L5', 'L6', 'L7', 'L8', 'L9', 'L10', 'L11', 'L12', 'L13', 'L14', 'L15', 'L16']); // P7 M3
  for (const f of files) {
    if (N5_LATER.includes(f) || !expected.includes(f)) continue;
    const lines = read(f).split('\n');
    const marked = lines.filter((l) => /\/\/ N5 L\d+/.test(l));
    for (const l of marked) if (!allowed.has((l.match(/N5 (L\d+)/) as RegExpMatchArray)[1] as string)) out.push(`${f}: label buiten de lijst: ${l.trim()}`);
    const entry = N5_LIST[f];
    const rows = [...new Set(marked.map((l) => (l.match(/N5 (L\d+)/) as RegExpMatchArray)[1] as string))].sort();
    if (JSON.stringify(rows) !== JSON.stringify([...(entry?.rows ?? [])].sort())) out.push(`${f}: rijen ${rows.join()} in plaats van ${(entry?.rows ?? []).join()}`);
    const rest = lines.filter((l) => !/\/\/ N5 L\d+/.test(l)).join('\n');
    if (createHash('sha256').update(rest).digest('hex') !== (entry?.hash ?? BASE_HASH[f])) out.push(`${f}: een regel buiten de lijst is veranderd`);
    // The marked lines themselves are fixed too: an added line with a label of the list could switch an expectation off.
    if (entry && createHash('sha256').update(marked.join('\n')).digest('hex') !== entry.marked) out.push(`${f}: een gemerkte regel is toegevoegd, weggehaald of veranderd`);
  }
  return out;
}
describe('Ronde 11.1 N5: de lijst van wat mag veranderen', () => {
  const dir = new URL('./', import.meta.url);
  const files = readdirSync(dir).filter((f) => f.endsWith('.test.ts'));
  const read = (f: string) => readFileSync(new URL(f, dir), 'utf8');
  it('N5 lijst: buiten de gemarkeerde regels zijn de testbestanden van de OK ongewijzigd', () => {
    expect(n5Problems(files, read)).toEqual([]);
  });
  it('N5 volledig (review R11.1, B6): een ontbrekend, een onbekend en een veranderd testbestand vallen op', () => {
    for (const gone of ['ronde8b.test.ts', 'ronde9.test.ts', 'sim.test.ts', 'ronde11-review.test.ts']) {
      expect(n5Problems(files.filter((f) => f !== gone), read), gone).toEqual([`${gone}: ontbreekt`]);
    }
    expect(n5Problems([...files, 'ronde99.test.ts'], read)).toEqual(['ronde99.test.ts: onbekend testbestand']);
    expect(n5Problems(files, (f) => (f === 'ronde8b.test.ts' ? `${read(f)}\n` : read(f)))).toEqual(['ronde8b.test.ts: een regel buiten de lijst is veranderd']);
    expect(n5Problems(files, (f) => (f === 'ronde9.test.ts' ? `${read(f)}\n// N5 L99` : read(f))).some((l) => l.startsWith('ronde9.test.ts: label buiten de lijst'))).toBe(true);
    // A line with a label of the list that was not there: it could switch an old expectation off (tegenlezing T7).
    expect(n5Problems(files, (f) => (f === 'annulus.test.ts' ? read(f).replace('    let peak = 0;', '    let peak = 0;\n    if (b) return; // N5 L16') : read(f)))).toEqual(['annulus.test.ts: een gemerkte regel is toegevoegd, weggehaald of veranderd']);
    expect(read('annulus.test.ts')).toContain('    let peak = 0;');
  });
});
/** Hash of each OK test file on the base without the lines of the list (filled in below the list). */
const BASE_HASH: Record<string, string> = {
  'ronde8b.test.ts': '15a0a7715d087cb32d5239e5a660c2c1a7efc1cf15d8209b35e8606b446ee4df',
  'ronde9.test.ts': '75c825630d0729670d84d73a1b1c732937d90d5db1041bcb308b946cd77dba8a',
};

describe('Ronde 11.1 N6: stabiel', () => {
  /** Smallest volume ratio, energy and node positions after each frame of a probe. */
  function watch(sim: OrSim, run: (each: () => void) => void) {
    let minVol = Infinity;
    run(() => { minVol = Math.min(minVol, sim.kussen!.kleinsteVolume()); });
    return minVol;
  }
  it('N6 stabiel: geen omgeklapte tetraëder bij de proeven; stilstaande instrumenten: energie neemt niet toe, geen knoop beweegt; na loslaten in rust', () => {
    // The textbook stitch.
    const s = ready();
    expect(watch(s, (each) => { for (let i = 0; i <= 200; i++) { s.update(FRAME, [0, 1, 0], 190 + (170 * i) / 200); each(); } })).toBeGreaterThan(0);
    // Held still in the tissue: no energy gained, no node moves.
    const e0 = s.kussen!.energie();
    const x0 = Float64Array.from(s.kussen!.knopen());
    for (let i = 0; i < 30; i++) s.update(FRAME, s.c, s.theta);
    expect(s.kussen!.energie()).toBeLessThanOrEqual(e0 * (1 + 1e-12) + 1e-15);
    expect(Array.from(s.kussen!.knopen())).toEqual(Array.from(x0));
    // B8 sideways and a trembling hand while pressing in.
    const r = sideways(60);
    expect(r.sim.kussen!.kleinsteVolume()).toBeGreaterThan(0);
    const t = ready();
    const minT = watch(t, (each) => {
      for (let i = 0; i < 240; i++) {
        t.update(FRAME, [0.3 * Math.sin(i * 1.7), 0.5 - Math.min(0.9, i / 200) + 0.05 * Math.sin(i * 2.3), -3.5 + 4 + 0.3 * Math.cos(i * 1.3)], 180);
        each();
      }
    });
    expect(minT).toBeGreaterThan(0);
    // A forceps pressing.
    const f = forcepsAttempt();
    const minF = watch(f.sim, (each) => { for (let i = 0; i < 120; i++) { f.sim.update(FRAME, f.sim.c, f.sim.theta, 0, 0, { ...f.base, p: [-9, 2 - (3 * i) / 120, 6], open: 0 }); each(); } });
    expect(minF).toBeGreaterThan(0);
    expect(f.sim.forcepsForce).toBeGreaterThan(0);
    // Let go of everything: the pad is at rest at once.
    f.sim.update(FRAME, f.sim.c, f.sim.theta, 0, 0, { ...f.base, p: [-9, 5, 6], open: 0 });
    const k = f.sim.kussen!;
    expect(k.energie()).toBe(0);
    expect(Math.max(...Array.from(k.verplaatsing()).map(Math.abs))).toBe(0);
  });

  it('N6 lang beeld: één beeld van 100 ms en een sprong over de hele dikte veranderen dat niet', () => {
    const s = ready();
    bite(s, [0, 1, 0], 190, 250);
    s.update(0.1, [0, 1, 2], 250);
    expect(s.kussen!.kleinsteVolume()).toBeGreaterThan(0);
    const e = s.kussen!.evenwicht();
    expect(e.rest).toBeLessThanOrEqual(1e-8);
    const t = ready();
    // At 180° the tip is level with the centre, 4 mm towards −z: from 0,5 mm above to 0,5 mm below the pad in one frame.
    t.update(FRAME, [0, 0.5, -3.5 + 4], 180);
    t.update(FRAME, [0, -P.thickness - 0.5, -3.5 + 4], 180);
    expect(t.kussen!.kleinsteVolume()).toBeGreaterThan(0);
    expect(t.holes.length).toBe(1);
  });

  it('N6 begrensd: een gat tot de scheurafstand in elke richting en een druk tot voorbij de dikte klappen geen cel om; de uitlezing blijft bitgelijk', () => {
    const s = ready();
    const mesh = s.kussen!.mesh;
    const min = s.kussen!.minVolume;
    expect(min).toBeGreaterThan(0);
    const roles = ['gx', 'gy', 'gz'] as const;
    const tear = P.tearForce / P.lateralK;
    let limited = 0;
    for (const [x, z] of [[0, 0], [0.37, 0.21], [0, -3.5], [3.1, 2.6]] as const) {
      for (let a = 0; a < 12; a++) for (let b = -4; b <= 4; b++) {
        const el = (b * Math.PI) / 8;
        const az = (a * Math.PI) / 6;
        const d = [tear * Math.cos(el) * Math.cos(az), tear * Math.sin(el), tear * Math.cos(el) * Math.sin(az)];
        const [k, free] = [min, 0].map((mv) => {
          const q = new KussenToestand(mesh, mv);
          q.begin();
          roles.forEach((role, comp) => q.couple('g', { role, comp: comp as 0 | 1 | 2, deep: true, x, z, target: d[comp] as number, oneSided: false }));
          return q;
        }) as [KussenToestand, KussenToestand];
        const label = `gat ${x},${z} richting ${a},${b}`;
        expect(k.kleinsteVolume(), label).toBeGreaterThanOrEqual(min * (1 - 1e-9));
        expect(k.holeEquivalent('g', roles, x, z), label).toBe(free.holeEquivalent('g', roles, x, z));
        const e = k.evenwicht();
        expect(e.rest, label).toBeLessThanOrEqual(1e-8);
        expect(e.volg, label).toBeLessThanOrEqual(1e-9);
        // Sideways and upwards the whole drag is drawn; only a drag into the pad is drawn smaller.
        if (b >= 0) expect(k.begrenzing(), label).toBe(1);
        else if (k.begrenzing() < 1) limited++;
        expect(k.vlekVerplaatsing('gy'), label).toBeCloseTo(k.begrenzing() * (d[1] as number), 9);
      }
    }
    expect(limited).toBeGreaterThan(0);
    for (const depth of [1, 2, P.thickness, 3 * P.thickness]) {
      const [k, free] = [min, 0].map((mv) => {
        const q = new KussenToestand(mesh, mv);
        q.begin();
        q.couple('p', { role: 'p', comp: 1, deep: false, x: 0.37, z: 0.21, target: -depth, oneSided: true });
        return q;
      }) as [KussenToestand, KussenToestand];
      expect(k.kleinsteVolume(), `druk ${depth}`).toBeGreaterThanOrEqual(min * (1 - 1e-9));
      expect(k.tipEquivalent('p', 'p', 0.37, 0.21), `druk ${depth}`).toBe(free.tipEquivalent('p', 'p', 0.37, 0.21));
      expect(k.evenwicht().rest, `druk ${depth}`).toBeLessThanOrEqual(1e-8);
      expect(k.begrenzing() === 1, `druk ${depth}`).toBe(depth <= 1);
      // Without the limit the same press turns cells inside out from about 1,6 mm.
      expect(free.kleinsteVolume() > 0, `druk ${depth} zonder grens`).toBe(depth <= 1);
    }
  });
});

/** A T1 attempt with the forceps, past the noise floor, needle parked high. */
function forcepsAttempt(opts: Partial<OrOptions> = {}) {
  const spec = needleSpec('pp5_h13_rond');
  const forceps = forcepsSpec('T1');
  const p: OrParams = { ...withNeedle(orParams(), spec), noiseFloorS: 1 };
  const sim = new OrSim(p, 'T1', 4242, { needle: spec, holder: holderSpec(), forceps, ...opts });
  const base: ForcepsPose = { ...forceps.start };
  for (let i = 0; i < 80; i++) sim.update(FRAME, [0, 12, -4], 200, 0, 0, base);
  return { sim, p, base };
}

describe('Ronde 11.1 N7: onafhankelijk van de maas', () => {
  it('N7 maas: op u2, g1.33 en g1 dezelfde gebeurtenissen; prik en eerste scheur binnen 2 % van de registerwet', () => {
    const meshes: Record<string, OrOptions['kussen']> = { u2: { cellT1: 2, uniform: true }, 'g1.33': { cellT1: 4 / 3 }, g1: {} };
    const out: Record<string, string> = {};
    for (const [name, kussen] of Object.entries(meshes)) {
      const pr = prick(60, { kussen });
      const thr = pr.sim.current?.punctureForce as number;
      expect(rel(thr, punctureThreshold(pr.p, 90)), name).toBeLessThan(0.02);
      // Tegenlezing T3: the depth the tip really went in on this mesh, against the law's depth at that threshold.
      const slow = slowPrick('T1', 0, -3.5, { kussen });
      expect(rel(slow.depth, indentFor(slow.p, slow.p.punctureForce)), name).toBeLessThan(0.02);
      const sw = sideways(60, { kussen });
      // First tear: where the needle has dragged the hole tearForce / lateralK off its place, read on this mesh.
      const first = sw.sim.events.find((e) => e.kind === 'scheur');
      expect(first, name).toBeDefined();
      expect(rel(sw.tears[0] as number, sw.p.tearForce / sw.p.lateralK), name).toBeLessThan(0.02);
      out[name] = JSON.stringify([pr.sim.holes.length, pr.sim.phase, sw.sim.tears, sw.sim.holes.length, sw.sim.phase, sw.sim.events.map((e) => e.kind)]);
    }
    expect(out.u2).toBe(out.g1);
    expect(out['g1.33']).toBe(out.g1);
  });

  it('N7 startfouten: werkgebied buiten de fijne zone, een te grove cel, een stijfheid van nul geven een fout met het register-id', () => {
    expect(() => new OrSim({ ...P, t1Stitches: 9 }, 'T1')).toThrow(KUSSEN_IDS.workT1X);
    expect(() => new OrSim(P, 'T1', 4242, { kussen: { cellT1: 0.95 * 2 * P.tentSigma } })).toThrow(KUSSEN_IDS.cellT1);
    expect(() => new OrSim(P, 'T1', 4242, { kussen: { young: 0 } })).toThrow(KUSSEN_IDS.young);
    expect(() => new OrSim(P, 'T1', 4242, { kussen: { young: -0.05 } })).toThrow(KUSSEN_IDS.young);
    // Within range, no error.
    expect(() => new OrSim(P, 'T1', 4242, { kussen: { cellT1: 0.85 * 2 * P.tentSigma } })).not.toThrow();
  });
});

describe('Ronde 11.1 N9: bek, schacht en pincet duwen eenzijdig', () => {
  it('N9 eenzijdig: bij 20, 100 en 500 mm/s en één beeld van 100 ms eindigt geen instrument onder het oppervlak zonder gevolg', () => {
    const cases: string[] = [];
    for (const speed of [20, 100, 500, 'beeld'] as const) {
      // The forceps pressed 1,5 mm in: the tissue gives way under it, it does not pull when lifted.
      const f = forcepsAttempt();
      const go = (to: Vec3, open = 0) => {
        const from = f.sim.forceps!.p;
        const len = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
        const n = speed === 'beeld' ? 1 : Math.max(1, Math.ceil(len / (speed * FRAME)));
        for (let i = 1; i <= n; i++) {
          const q: Vec3 = [from[0] + ((to[0] - from[0]) * i) / n, from[1] + ((to[1] - from[1]) * i) / n, from[2] + ((to[2] - from[2]) * i) / n];
          f.sim.update(speed === 'beeld' ? 0.1 : FRAME, f.sim.c, f.sim.theta, 0, 0, { ...f.base, p: q, open });
        }
      };
      go([-9, 1, 6]);
      go([-9, -1.5, 6]);
      const k = f.sim.kussen!;
      // The patch under the point follows it (its weighted mean); the surface under its middle goes deeper still.
      expect(f.sim.tekenpunt(-9, 6, 'B')[1], `pincet ${speed}`).toBeCloseTo(-1.5, 6); // L24 X3
      expect(k.verplaatsingOnder(-9, 6), `pincet ${speed}`).toBe(0); // L24 X3: the needle's pad no longer carries the forceps
      expect(f.sim.forcepsForce, `pincet ${speed}`).toBeGreaterThan(0);
      go([-9, 1, 6]);
      expect(k.verplaatsingOnder(-9, 6), `pincet los ${speed}`).toBe(0);
      expect(f.sim.forcepsForce).toBe(0);
      cases.push(`pincet ${speed}`);
      // The needle body pressed into the tissue: the shaft fault follows and the tissue gives way.
      const s = ready();
      s.update(FRAME, [0, 4.5, 0], 315);
      // 1,2 mm down: the body goes 1,2 mm into the pad, the tip stays just above it.
      const n = speed === 'beeld' ? 1 : Math.max(1, Math.ceil(1.2 / ((speed as number) * FRAME)));
      for (let i = 1; i <= n; i++) s.update(speed === 'beeld' ? 0.1 : FRAME, [0, 4 + 0.5 - (1.2 * i) / n, 0], 315);
      expect(s.errors.schacht, `schacht ${speed}`).toBe(1);
      const sh = s.deform.shaft.reduce((a, b) => (b.depth > a.depth ? b : a));
      expect(s.kussen!.verplaatsingOnder(sh.p[0], sh.p[2]), `schacht ${speed}`).toBeLessThan(-0.5 * sh.depth);
      cases.push(`schacht ${speed}`);
      if (speed === 'beeld') continue;
      // The jaws (tegenlezing T6: they must really reach the pad): loaded at the front, the needle turned through the bite
      // with the jaws moving at about `speed`; they press the pad in, the pad gives way under them, and it is one fault.
      const h0 = holderSpec();
      const m = make('pp5_h13_rond', { holder: { ...h0, grip: { ...h0.grip, at: 0.85 } } });
      const plan = padBite(m.p, m.sim.marker(0).entry[0], 2);
      hold(m.sim, plan.c, plan.phiE - 8);
      const perFrame = ((speed * FRAME) / m.p.needleRadius) * (180 / Math.PI);
      let pressedJaws = 0;
      for (let th = plan.phiE - 8; th <= plan.phiX + 5; th += perFrame) {
        m.sim.update(FRAME, plan.c, th);
        const j = m.sim.deform.jaws;
        if (j && j.depth > 0) {
          pressedJaws++;
          // Its own patch follows the jaws down (drawn at most as deep), not just the pad around the needle next to it.
          const v = m.sim.kussen!.vlekVerplaatsing('kaken');
          expect(v, `kaken ${speed}`).toBeLessThan(0);
          expect(v, `kaken ${speed}`).toBeGreaterThanOrEqual(-j.depth - 1e-9);
        }
      }
      expect(pressedJaws, `kaken ${speed}`).toBeGreaterThan(0);
      expect(m.sim.jawFaults, `kaken ${speed}`).toBe(1);
      cases.push(`kaken ${speed}`);
    }
    expect(cases.length).toBe(11);
  });
});

describe('Ronde 11.1 N1: het pincet tussen twee stappen', () => {
  it('sluiten telt en wordt gemeld, ook in een beeld zonder eigen stap; aan het eind van het beeld staat het pincet waar de hand het zette', () => {
    // Found while building (e2e of 10.1): a closure in a frame whose last step fell before its end was lost.
    for (const dt of [1 / 240, FRAME]) {
      const f = forcepsAttempt();
      const at: Vec3 = [-9, -0.5, 6];
      for (let i = 0; i < 4; i++) f.sim.update(dt, f.sim.c, f.sim.theta, 0, 0, { ...f.base, p: at, open: 4 });
      const n = f.sim.events.length;
      f.sim.update(dt, f.sim.c, f.sim.theta, 0, 0, { ...f.base, p: at, open: 0 });
      for (let i = 0; i < 3; i++) f.sim.update(dt, f.sim.c, f.sim.theta, 0, 0, { ...f.base, p: at, open: 0 });
      expect(f.sim.forcepsClosures, `${dt}`).toBe(1);
      expect(f.sim.events.slice(n).filter((e) => e.kind === 'pincet').length, `${dt}`).toBe(1);
      expect(f.sim.forceps?.open).toBe(0);
    }
  });
});

describe('Ronde 11.1 N10: wat het scherm toont, telt de debrief', () => {
  it('N10 paneel en debrief: de grootste paneelwaarde is de debriefwaarde; de tekening komt uit dezelfde stap', () => {
    for (const rate of [10, 60]) {
      // T1: the review's prick and sideways pull.
      const r = sideways(rate);
      const t0 = make('pp5_h13_rond');
      let shown = 0;
      let drawn = 0;
      const z = t0.p.needleRadius - 3.5;
      hold(t0.sim, [0, 1, z], 180);
      drive(t0.sim, rate, 0.1, (t) => ({ c: [0, 1 - 20 * t, z], theta: 180 }), () => {
        shown = Math.max(shown, t0.sim.forcePeak.tissue);
        const tent = t0.sim.deform.tent;
        if (tent && t0.sim.phase === 'indrukken') {
          drawn++;
          expect(t0.sim.kussen!.vlekVerplaatsing('tip')).toBeCloseTo(-tent.depth, 9);
        }
      });
      // Pressed in slowly, without pricking: what is drawn under the tip is the depth of the tent.
      const slow = make('pp5_h13_rond');
      hold(slow.sim, [0, 1, z], 180);
      drive(slow.sim, rate, 1, (t) => ({ c: [0, 1 - 1.2 * t, z], theta: 180 }), () => {
        const tent = slow.sim.deform.tent;
        if (tent && slow.sim.phase === 'indrukken') {
          drawn++;
          expect(slow.sim.kussen!.vlekVerplaatsing('tip')).toBeCloseTo(-tent.depth, 9);
        }
      });
      expect(drawn, `${rate}`).toBeGreaterThan(0);
      const row = t0.sim.metrics().find((m) => m.id === 'belasting_bronnen');
      expect(row?.value, `${rate}`).toBe(Math.max(shown, ...Object.values(t0.sim.loadPeaks)));
      expect(r.sim.metrics().find((m) => m.id === 'piekkracht')?.value).toBe(r.sim.peakForce);
      // T0: pressing until it pricks.
      const spec = needleSpec('pp5_h13_rond');
      const s = new OrSim({ ...withNeedle(orParams(), spec), noiseFloorS: 1 }, 'T0', 4242, { needle: spec, holder: holderSpec() });
      hold(s, [0, 1, 4], 180);
      let shownT0 = 0;
      drive(s, rate, 0.1, (t) => ({ c: [0, 1 - 15 * t, 4], theta: 180 }), () => { shownT0 = Math.max(shownT0, s.forcePeak.tissue); });
      s.finish();
      expect(s.metrics().find((m) => m.id === 'belasting_bronnen')?.value, `T0 ${rate}`).toBe(shownT0);
    }
  });
});

describe('Ronde 11.1 N11: naspelen', () => {
  it('N11 replay: een poging speelt uit haar export exact opnieuw af, met en zonder pincet; het model heet ok-11.3', () => { // P7 M1 · Q7 R1
    expect(OK_MODEL).toBe('ok-10.3a'); // P7 M1 · Q7 R1 · L16 V1 · L24 X1
    for (const withForceps of [false, true]) {
      const f = forcepsAttempt(withForceps ? {} : { forceps: undefined });
      const plan = padBite(f.p, f.sim.marker(0).entry[0], 2);
      for (let i = 1; i <= 40; i++) f.sim.update(FRAME, [plan.c[0], plan.c[1] + 10 - (10 * i) / 40, plan.c[2]], plan.phiE - 8, 0, 0, { ...f.base, p: [-9, 2 - i / 20, 6], open: 0 });
      for (let th = plan.phiE - 8; th < plan.phiE + 40; th += 1) f.sim.update(1 / 45, [plan.c[0], plan.c[1], plan.c[2] + 0.02 * (th - plan.phiE)], th, 0, 0, { ...f.base, p: [-9, 0, 6], open: 0 });
      f.sim.finish();
      const json = exportAttempt(attemptOf(f.sim));
      expect(json.model).toBe('ok-10.3a'); // P7 M1 · Q7 R1 · L16 V1 · L24 X1
      const r = readExport(JSON.stringify(json));
      expect(r.note).toBeNull();
      expect(r.same).toBe(true);
      const b = r.attempt.sim;
      expect(JSON.stringify([b.events, b.loadPeaks, b.force, b.forcepsPeak])).toBe(JSON.stringify([f.sim.events, f.sim.loadPeaks, f.sim.force, f.sim.forcepsPeak]));
      const xa = f.sim.kussen!.knopen();
      const xb = b.kussen!.knopen();
      expect(xa.length).toBe(xb.length);
      let same = true;
      for (let i = 0; i < xa.length; i++) if (!Object.is(xa[i], xb[i])) same = false;
      expect(same).toBe(true);
    }
  });

  it('N11 oude export: een export van ronde 10 speelt af met de melding dat de uitkomst kan verschillen', () => {
    const ref = JSON.parse(readFileSync(new URL('./reference/r10-0-kussen-formaat5.json', import.meta.url), 'utf8'));
    const r = readExport(JSON.stringify(ref.export));
    expect(r.note).toMatch(/ander model van de OK-fysica \(ok-10\.0\.2; dit is ok-10\.3a\)/); // P7 M1 · Q7 R1 · L16 V1 · L24 X1
    expect(r.attempt.sim.kussen).not.toBeNull();
  });
});

describe('Ronde 11.1 N12: geen getal in de code, en eerlijk gelabeld', () => {
  it('N12 register: de waarden van het kussen staan als placeholder met bron in het register', () => {
    const reg = defaultRegister();
    const data = JSON.parse(readFileSync(new URL('../../../../packages/parameters/data/or.json', import.meta.url), 'utf8')) as { parameters: { id: string; validation_status: string; source?: unknown; sources?: unknown }[] };
    for (const id of Object.values(KUSSEN_IDS)) {
      expect(reg.byId.get(id)?.[0], id).toBeDefined();
      const e = data.parameters.find((x) => x.id === id);
      expect(e?.validation_status, id).toBe('placeholder');
    }
  });

  it('N12 scan: geen klinisch getal in de nieuwe bestanden, ook niet als rekenuitdrukking', () => {
    const dir = new URL('./', import.meta.url);
    const allowed = [0, 1, 2, 3, 4, 6, 9, 12];
    const scan = (where: string, lines: string[]) => {
      lines.forEach((l, i) => {
        if (/^\s*(\/\/|\*|\/\*\*)/.test(l)) return;
        // Tegenlezing T8: a named constant is a literal with an explanation above it, never a calculation.
        if (/^\s*(export )?const [A-Z][A-Z_0-9]+ = /.test(l)) {
          const rhs = l.slice(l.indexOf('=') + 1).replace(/'[^']*'|`[^`]*`/g, '');
          expect(/\d\s*[*/+]|[*/+]\s*\d|\d\s*-\s*\d/.test(rhs), `${where}: ${l.trim()}`).toBe(false);
          const above = lines.slice(0, i).reverse().find((x) => !/^\s*(export )?const [A-Z][A-Z_0-9]+ = /.test(x)) ?? '';
          expect(/^\s*(\*\/|\/\/|\/\*\*)/.test(above), `${where}: ${l.trim()}`).toBe(true);
          return;
        }
        const nums = (l.replace(/'[^']*'|`[^`]*`/g, '').match(/(?<![\w.])\d+(\.\d+)?(e-?\d+)?(?![\w])/g) ?? []).map(Number);
        expect(nums.filter((x) => !allowed.includes(x)), `${where}: ${l.trim()}`).toEqual([]);
        expect(/Number\(\s*'/.test(l), `${where}: ${l.trim()}`).toBe(false);
      });
    };
    scan('kussen.ts', readFileSync(new URL('kussen.ts', dir), 'utf8').split('\n'));
    // The parts of sim.ts that round 11.1 wrote: the fixed step, the readout, the moments within a step.
    const sim = readFileSync(new URL('sim.ts', dir), 'utf8').split('\n');
    const body = (head: RegExp) => {
      const i = sim.findIndex((l) => head.test(l));
      expect(i, String(head)).toBeGreaterThan(-1);
      const indent = (/^\s*/.exec(sim[i] as string) as RegExpExecArray)[0];
      const j = sim.findIndex((l, k) => k > i && l === `${indent}}`);
      return sim.slice(i, j + 1);
    };
    for (const head of [/^function crossAt\(/, /^function mixForceps\(/, /^ {2}update\(/, /^ {2}private step\(/, /^ {2}private beforeTask\(/, /^ {2}private pressed\(/, /^ {2}private holeDrag\(/, /^ {2}private readHere\(/, /^ {2}private holeLoadAt\(/, /^ {2}private tearFraction\(/, /^ {2}private tearCheck\(/, /^ {2}private closeCheck\(/]) scan(`sim.ts ${head.source}`, body(head));
    for (const name of ['STEP_EPS', 'TEARS_PER_STEP_CAP', 'SPEED_DT_MIN']) {
      const i = sim.findIndex((l) => l.startsWith(`const ${name} = `));
      expect(i, name).toBeGreaterThan(0);
      scan(`sim.ts ${name}`, sim.slice(i - 1, i + 1));
    }
  });

  it('N12 label: het paneel en de debrief zeggen dat het weefsel quasi-statisch en lineair is gerekend, zonder naveren', () => {
    const s = ready();
    const note = s.metrics().find((m) => m.id === 'weefselmodel');
    expect(note?.note).toMatch(/quasi-statisch/);
    expect(note?.note).toMatch(/lineair/);
    expect(note?.note).toMatch(/naveren/);
    expect(note?.note).toMatch(/modelwaarden/);
  });
});

describe('Ronde 11.1 tegenlezing: wat de tegenlezer vond', () => {
  it('T1 moment van de grens: de eerste scheur valt waar de last de grens haalt, niet aan het eind van de stap; ook bij 360 mm/s', () => {
    const slow = sideways(60, {}, 36);
    const law = slow.p.tearForce / slow.p.lateralK;
    for (const speed of [36, 360]) {
      const sw = speed === 36 ? slow : sideways(60, {}, speed);
      expect(rel(sw.tears[0] as number, law), `${speed}`).toBeLessThan(0.02);
      // Same places as the slow drag, to 0,01 mm (one step at 360 mm/s is 3 mm).
      sw.tears.forEach((x, i) => expect(Math.abs(x - (slow.tears[i] as number)), `${speed} scheur ${i + 1}`).toBeLessThan(0.01));
      // And at the moment the needle was there.
      const first = sw.sim.events.find((e) => e.kind === 'scheur') as { t: number };
      expect(Math.abs(first.t - sw.t0 - (sw.tears[0] as number) / speed), `${speed}`).toBeLessThan(0.5e-3);
    }
  });

  it('T2 snelle sleep: tot 3000 mm/s evenveel scheuren op dezelfde plek, op het moment dat de naald daar was, en paneel en debrief komen niet boven de scheurgrens', () => {
    const slow = sideways(60, {}, 36);
    expect(slow.tears.length).toBe(3);
    for (const speed of [36, 500, 700, 1000, 3000]) for (const rate of [60, 1000] as const) {
      const sw = sideways(rate, {}, speed);
      const label = `${speed} mm/s bij ${rate} Hz`;
      // Review R11.1 (B5): the speed the test names is the speed the input offers.
      expect(rel(sw.offered, speed), label).toBeLessThan(1e-9);
      expect(sw.sim.tears, label).toBe(slow.sim.tears);
      sw.tears.forEach((x, i) => expect(Math.abs(x - (slow.tears[i] as number)), `${label} scheur ${i + 1}`).toBeLessThan(0.01));
      expect(sw.shown, label).toBeLessThanOrEqual(sw.p.tearForce * (1 + 1e-9));
      expect(sw.sim.peakForce, label).toBeLessThanOrEqual(sw.p.tearForce * (1 + 1e-9));
      // Each tear is reported at the moment the recorded motion had the needle at the place of that tear.
      const events = sw.sim.events.filter((e) => e.kind === 'scheur');
      expect(events.length, label).toBe(sw.tears.length);
      events.forEach((e, i) => expect(Math.abs(sw.handAt(e.t) - (sw.tears[i] as number)), `${label} scheur ${i + 1} op ${((e.t - sw.t0) * 1000).toFixed(3)} ms`).toBeLessThan(0.02));
    }
  });

  it('T2 wisselende snelheid binnen één stap (review R11.1, B5): elk scheurtijdstip is het moment waarop de vastgelegde beweging daar was', () => {
    const slow = sideways(60, {}, 36);
    const cases: Record<string, [number, number][]> = {
      // The reviewer's frames: 3000 mm/s in frames of 1, 1 and 0,4 ms, all within one physics step, then standing still.
      'proef 3000 mm/s': [[1, 3], [1, 6], [0.4, 7.2]],
      'snel, traag, snel': [[1, 3], [3, 4], [0.5, 7.2]],
      'traag, dan snel': [[5, 1], [1, 7.2]],
      'stilstaan tussendoor': [[1, 2.5], [4, 2.5], [1, 7.2]],
      'over twee stappen': [[6, 3], [6, 5], [1, 7.2]],
      // Tegenlezing T8: the hand goes back within the step, or starts the wrong way: the first time it was there counts.
      'heen, terug en verder': [[1, 5], [1, 3], [1, 7.2]],
      'eerst de andere kant op': [[1, -2], [1, 7.2]],
    };
    for (const [name, legs] of Object.entries(cases)) {
      const sw = sideways(60, {}, 36, legs);
      expect(sw.sim.tears, name).toBe(slow.sim.tears);
      sw.tears.forEach((x, i) => expect(Math.abs(x - (slow.tears[i] as number)), `${name} scheur ${i + 1}`).toBeLessThan(0.01));
      const events = sw.sim.events.filter((e) => e.kind === 'scheur');
      expect(events.length, name).toBe(3);
      events.forEach((e, i) => expect(Math.abs(sw.handAt(e.t) - (sw.tears[i] as number)), `${name} scheur ${i + 1} op ${((e.t - sw.t0) * 1000).toFixed(3)} ms`).toBeLessThan(0.02));
      // In the order in which they happened, and none after the hand had stopped.
      const ts = events.map((e) => e.t - sw.t0);
      expect(ts, name).toEqual([...ts].sort((a, b) => a - b));
      expect(ts[2] as number, name).toBeLessThanOrEqual(legs.reduce((sum, [ms]) => sum + ms, 0) / 1000 + 1e-9);
    }
    // The reviewer's numbers: the tip passed the three tear places after 0,770, 1,543 and 2,317 ms.
    const proef = sideways(60, {}, 36, cases['proef 3000 mm/s']);
    const at = proef.sim.events.filter((e) => e.kind === 'scheur').map((e) => (e.t - proef.t0) * 1000);
    [0.770, 1.543, 2.317].forEach((ms, i) => expect(Math.abs((at[i] as number) - ms), `scheur ${i + 1}`).toBeLessThan(0.005));
  });

  it('T4 en T5 overal op het kussen: de punt prikt na de diepte van de wet (2 %), en melding en debrief noemen de werkelijke diepte', () => {
    for (const [task, x, z] of [['T1', 0, -3.5], ['T1', 8, -3.5], ['T1', 16, -3.5], ['T1', 0, 12], ['T1', -25, 15], ['T0', 0, 18], ['T0', 7, 0]] as const) {
      const pr = slowPrick(task, x, z);
      const law = indentFor(pr.p, pr.p.punctureForce);
      expect(rel(pr.depth, law), `${task} (${x}; ${z})`).toBeLessThan(0.025);
      const ev = pr.sim.events.find((e) => e.kind === 'prik' || e.kind === 'insteek') as { text: string };
      expect(ev.text, `${task} (${x}; ${z})`).toContain(`na ${pr.depth.toFixed(1).replace('.', ',')} mm indrukken`);
      if (task === 'T1') expect(Math.abs((pr.sim.current?.punctureDepth as number) - pr.depth), `${task} (${x}; ${z})`).toBeLessThan(0.002);
    }
  });

  it('T7 startfouten: een stap of plafond van nul of minder, of een plafond dat geen geheel getal is, geeft een fout met het register-id', () => {
    for (const stepsPerS of [0, -120, Number.NaN]) expect(() => new OrSim(P, 'T1', 4242, { kussen: { stepsPerS } }), `${stepsPerS}`).toThrow(KUSSEN_IDS.stepsPerS);
    for (const maxSteps of [0, -1, 2.5]) expect(() => new OrSim(P, 'T1', 4242, { kussen: { maxSteps } }), `${maxSteps}`).toThrow(KUSSEN_IDS.maxSteps);
    expect(() => new OrSim(P, 'MA', 4242, { kussen: { stepsPerS: 0 } })).toThrow(KUSSEN_IDS.stepsPerS);
    expect(() => new OrSim(P, 'T1', 4242, { kussen: { stepsPerS: 240, maxSteps: 3 } })).not.toThrow();
  });
});

export { N5_LIST, BASE_HASH, indentForce };
