/**
 * Round 11.2b: the needle on the edge the forceps holds (docs/rondes/ronde-11.md, part C, criteria P13–P17). Every load
 * of the needle is read in the local frame of the held edge: the needle's pose goes rigidly into the rest coordinates of
 * the tissue at its point of pressing (naaldrand.ts), and the law of round 7 is read there.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { attemptOf, exportAttempt, readExport } from './attempt';
import type { ForcepsPose } from './forceps';
import { surfaceAngle } from './geometry';
import { forcepsSpec, holderSpec, needleSpec, withNeedle } from './needles';
import { kanteling, poseNaarWereld, puntNaarWereld, type Rand } from './naaldrand';
import { kussenParams, orParams, wondParams } from './params';
import { NIET_BEOORDEELD, OK_MODEL, OrSim, overkantBereik, punctureThreshold, wondNote, type OrOptions, type OrParams, type Vec3 } from './sim';
import { FRAME } from './test-helpers';
import type { Zijde } from './wond';

type Frames = number | 'reeks';
const RATES = [10, 30, 60, 120, 1000] as const;
const IRREGULAR_MS = [4, 31, 12, 50, 8];
const PARK: Vec3 = [0, 12, -4];

function frames(rate: Frames, span: number): number[] {
  if (rate !== 'reeks') {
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

const mixF = (a: ForcepsPose, b: ForcepsPose, f: number): ForcepsPose => {
  const m = (x: number, y: number) => x + (y - x) * f;
  return { p: [m(a.p[0], b.p[0]), m(a.p[1], b.p[1]), m(a.p[2], b.p[2])], yaw: m(a.yaw, b.yaw), pitch: m(a.pitch, b.pitch), turn: m(a.turn, b.turn), open: m(a.open, b.open) };
};

/** A T1 attempt with the forceps, past the noise floor, needle parked high. */
function attempt(opts: Partial<OrOptions> = {}) {
  const spec = needleSpec('pp5_h13_rond');
  const forceps = forcepsSpec('T1');
  const p: OrParams = { ...withNeedle(orParams(), spec), noiseFloorS: 1 };
  const sim = new OrSim(p, 'T1', 4242, { needle: spec, holder: holderSpec(), forceps, ...opts });
  const base: ForcepsPose = { ...forceps.start };
  for (let i = 0; i < 80; i++) sim.update(FRAME, PARK, 200, 0, 0, base);
  return { sim, p, base };
}

/** The forceps from one pose to the next in `n` frames of FRAME; the needle parked. */
function go(sim: OrSim, from: ForcepsPose, to: ForcepsPose, n: number): ForcepsPose {
  for (let i = 1; i <= n; i++) sim.update(FRAME, PARK, 200, 0, 0, i === n ? to : mixF(from, to, i / n));
  return to;
}

const upright = (side: Zijde, p: Vec3, open: number): ForcepsPose => ({ p, yaw: side === 'A' ? 90 : 270, pitch: 90, turn: 0, open });
const sign = (side: Zijde) => (side === 'A' ? -1 : 1);
const HINGE = 3;

/**
 * The edge of `side` grasped at x = 0 (1 mm into the tissue, on the surface) and everted to `theta` along the hinge path
 * (lifting and tilting together, as in ronde11-2.test.ts), in 60 frames. Without `theta` the forceps stays upright.
 */
function everted(theta: number, side: Zijde = 'A', opts: Partial<OrOptions> = {}) {
  const f = attempt(opts);
  const p0: Vec3 = [0, 0, sign(side)];
  let at = go(f.sim, f.base, upright(side, [0, 2, p0[2]], 4), 12);
  at = go(f.sim, at, upright(side, p0, 4), 6);
  at = go(f.sim, at, upright(side, p0, 0), 6);
  const c = f.sim.wond?.plek?.c ?? p0;
  const sg = sign(side);
  const hinge = (th: number): ForcepsPose => {
    const phi = (sg * th * Math.PI) / 180;
    const h: Vec3 = [c[0], c[1], c[2] + sg * HINGE];
    const dy = p0[1] - h[1];
    const dz = p0[2] - h[2];
    return { p: [p0[0], h[1] + dy * Math.cos(phi) - dz * Math.sin(phi), h[2] + dy * Math.sin(phi) + dz * Math.cos(phi)], yaw: side === 'A' ? 90 : 270, pitch: 90 - th, turn: 0, open: 0 };
  };
  for (let i = 1; i <= 60; i++) {
    at = hinge((theta * i) / 60);
    f.sim.update(FRAME, PARK, 200, 0, 0, at);
  }
  return { ...f, at, side };
}

/** The local frame of the wound at rest point (x, z) of a side, as the sim holds it now. */
function randAt(sim: OrSim, x: number, z: number, side: Zijde): Rand {
  const w = sim.wond;
  if (!w) throw new Error('geen wond');
  return { X: [x, 0, z], s: w.naaldStelsel(x, z, side) };
}

/**
 * Where the needle tests prick: about 1,5 mm along the wound from the forceps and 2 mm from the cut (voorstel §3.4), inside
 * a cell of the mesh (on a grid line the normal of the surface jumps from one cell to the next).
 */
const X0 = 1.3;
const Z0 = -2.3;

/**
 * Press the needle down by 0,001 mm per frame (theta 180, straight down in the frame `r`, its tip over the rest point
 * X0, Z0) until it pricks, skids or goes in; the forceps held still at `f`. With `r` null, on the pad as it is.
 */
function slowPrickIn(sim: OrSim, p: OrParams, r: Rand | null, f?: ForcepsPose, from = 0.6, z0 = Z0) {
  const R = p.needleRadius;
  const q = (y: number) => {
    const m = { c: [X0, y, z0 + R] as Vec3, theta: 180, yaw: 0, roll: 0 };
    return r ? poseNaarWereld(r, m) : m;
  };
  // From high above to the start, then slowly down.
  for (let i = 0; i <= 40; i++) {
    const a = q(from + 10 - (10 * i) / 40);
    sim.update(FRAME, a.c, a.theta, a.yaw, a.roll, f);
  }
  let y = from;
  const done = () => sim.events.some((e) => e.kind === 'prik' || e.kind === 'insteek' || e.kind === 'glijdt');
  while (y > -1.5 && !done()) {
    y -= 0.001;
    const a = q(y);
    sim.update(FRAME, a.c, a.theta, a.yaw, a.roll, f);
  }
  return y;
}

/** The needle straight down in the world, its tip over the drawn point of rest point X0, Z0. */
function straightDown(sim: OrSim, p: OrParams, side: Zijde, f?: ForcepsPose) {
  const r = randAt(sim, X0, Z0, side);
  const top = r.s.at;
  const R = p.needleRadius;
  for (let i = 0; i <= 40; i++) sim.update(FRAME, [top[0], top[1] + 10.6 - (10 * i) / 40, top[2] + R], 180, 0, 0, f);
  let y = 0.6;
  const done = () => sim.events.some((e) => e.kind === 'prik' || e.kind === 'insteek' || e.kind === 'glijdt');
  while (y > -2 && !done()) {
    y -= 0.001;
    sim.update(FRAME, [top[0], top[1] + y, top[2] + R], 180, 0, 0, f);
  }
  return r;
}

const rel = (a: number, b: number) => Math.abs(a - b) / Math.max(Math.abs(b), 1e-12);

describe('Ronde 11.2b P13: de naald op de vastgehouden rand', () => {
  it('P13 plaatselijk stelsel: star meegedraaid met een 60° gekantelde rand prikt de naald als op het vlakke kussen; recht omlaag onder de plaatselijke hoek; bij 90° glijdt ze weg', () => {
    // On the flat pad: the forceps beside it, never grasping.
    const flat = attempt();
    slowPrickIn(flat.sim, flat.p, null);
    const s0 = flat.sim.current;
    const flatBare = attempt({ holder: undefined });
    straightDown(flatBare.sim, flatBare.p, 'A');
    const f90 = flatBare.sim.current?.punctureForce as number;
    expect(s0?.punctureDepth).toBeGreaterThan(0);
    // The same stitch, turned rigidly with the edge held at 60°.
    const e = everted(60);
    expect(e.sim.greep?.zijde).toBe('A');
    const r = randAt(e.sim, X0, Z0, 'A');
    expect(kanteling(r.s)).toBeGreaterThan(40);
    slowPrickIn(e.sim, e.p, r, e.at);
    expect(e.sim.greep?.zijde, 'de rand glipte niet').toBe('A');
    const s1 = e.sim.current;
    expect(rel(s1?.punctureDepth as number, s0?.punctureDepth as number)).toBeLessThan(1e-9);
    expect(rel(s1?.punctureForce as number, s0?.punctureForce as number)).toBeLessThan(1e-9);
    expect(Math.abs((s1?.entryAngle as number) - (s0?.entryAngle as number))).toBeLessThan(1e-9);
    // The hole is in the rest coordinates of the edge, where the needle went in; drawn on the turned edge.
    const hole = e.sim.holes[0]?.[0] as Vec3;
    expect(Math.hypot(hole[0] - X0, hole[2] - Z0)).toBeLessThan(1e-6);
    const drawn = e.sim.wereldpunt(hole, 'A');
    const on = puntNaarWereld(r, hole);
    expect(Math.hypot(drawn[0] - on[0], drawn[1] - on[1], drawn[2] - on[2])).toBeLessThan(1e-6);
    // Straight down through the same edge: the angle with the local surface, and the prick force × 1/sin. Without the
    // needle holder, whose jaws would meet the tilted edge first and turn the needle.
    const bare = { holder: undefined };
    const d = everted(60, 'A', bare);
    const rd = straightDown(d.sim, d.p, 'A', d.at);
    const local = 90 - kanteling(rd.s);
    const sd = d.sim.current;
    expect(sd, 'prikt').toBeTruthy();
    expect(local).toBeGreaterThan(20);
    expect(local).toBeLessThan(60);
    expect(Math.abs((sd?.entryAngle as number) - local)).toBeLessThan(2);
    expect(rel(sd?.punctureForce as number, punctureThreshold(d.p, sd?.entryAngle as number))).toBeLessThan(0.01);
    // The same needle pricks harder than straight on the flat pad, by 1/sin of the local angle.
    expect(rel(sd?.punctureForce as number, f90 / Math.sin((local * Math.PI) / 180))).toBeLessThan(0.02);
    // At 90° the same needle meets the surface edge-on: it skids.
    const n = everted(90, 'A', bare);
    const rn = straightDown(n.sim, n.p, 'A', n.at);
    expect(n.sim.events.some((ev) => ev.kind === 'glijdt')).toBe(true);
    // Tweede tegenlezing T2: it skids at the surface, not in the air above it.
    expect(Math.abs(n.sim.tip()[1] - rn.s.at[1]), 'de punt glijdt aan het oppervlak').toBeLessThan(0.5);
    expect(n.sim.holes.length).toBe(0);
    // Without a grasp the needle straight down at the same place pricks at 90°.
    const g = attempt(bare);
    straightDown(g.sim, g.p, 'A');
    expect(g.sim.current?.entryAngle).toBeCloseTo(90, 6);
    expect(surfaceAngle([0, -1, 0])).toBe(90);
  }, 120_000);
  it('P13 kant B: dezelfde starre steek in de vastgehouden rand aan de overkant prikt als op het vlakke kussen', () => {
    const flat = attempt();
    slowPrickIn(flat.sim, flat.p, null, undefined, 0.6, -Z0);
    const s0 = flat.sim.current;
    expect(s0?.punctureDepth).toBeGreaterThan(0);
    const e = everted(60, 'B');
    expect(e.sim.greep?.zijde).toBe('B');
    const r = randAt(e.sim, X0, -Z0, 'B');
    expect(kanteling(r.s)).toBeGreaterThan(40);
    slowPrickIn(e.sim, e.p, r, e.at, 0.6, -Z0);
    expect(e.sim.greep?.zijde).toBe('B');
    const s1 = e.sim.current;
    expect(rel(s1?.punctureDepth as number, s0?.punctureDepth as number)).toBeLessThan(1e-9);
    expect(rel(s1?.punctureForce as number, s0?.punctureForce as number)).toBeLessThan(1e-9);
  }, 60_000);
});

describe('Ronde 11.2b P14: twee hoeken', () => {
  it('P14 twee hoeken: de debrief noemt de kanteling van het oppervlak bij de insteek op het moment van prikken, apart van de eversiehoek bij het pincet', () => {
    const e = everted(60);
    const r = randAt(e.sim, X0, Z0, 'A');
    const tilt = kanteling(r.s);
    const forceps = e.sim.greep?.hoek as number;
    slowPrickIn(e.sim, e.p, r, e.at);
    const m = e.sim.metrics();
    const surf = m.find((x) => x.id === 'pincet_insteek_oppervlak');
    const pin = m.find((x) => x.id === 'pincet_insteek_hoek');
    expect(surf?.value).toBeCloseTo(tilt, 6);
    expect(pin?.value).toBeCloseTo(forceps, 6);
    expect(Math.abs(tilt - forceps)).toBeGreaterThan(1);
    expect(surf?.label).toMatch(/oppervlak/);
    expect(surf?.label).toMatch(/insteek/);
    expect(pin?.label).toMatch(/pincet/);
    expect(`${surf?.note ?? ''} ${pin?.note ?? ''}`).toMatch(/niet de hoek/);
    // Without a grasp at the prick, no value.
    const g = attempt();
    slowPrickIn(g.sim, g.p, null);
    expect(g.sim.metrics().find((x) => x.id === 'pincet_insteek_oppervlak')?.value).toBeNull();
  }, 60_000);
});

/**
 * In the held edge (30°): a bite of 2 mm entering at the rest point X0, Z0, made rigidly with the edge (as padBite on the
 * flat pad, without the needle holder): down from above, then turning 1° per frame of 1/45 s, `turn` frames. The forceps
 * opens from frame `release` on. `exitFrame` is the frame in which the tip came out.
 */
function inEdge(turn: number, release: number | null, opts: Partial<OrOptions> = {}, theta = 30) {
  const e = everted(theta, 'A', { holder: undefined, ...opts });
  const r = randAt(e.sim, X0, Z0, 'A');
  const R = e.p.needleRadius;
  const h = R - 2;
  const sDeg = (Math.asin(h / R) * 180) / Math.PI;
  const c: Vec3 = [X0, h, Z0 + R * Math.cos((sDeg * Math.PI) / 180)];
  const start = 180 + sDeg - 8;
  for (let i = 0; i <= 40; i++) {
    const q = poseNaarWereld(r, { c: [c[0], c[1] + 10 - (10 * i) / 40, c[2]], theta: start, yaw: 0, roll: 0 });
    e.sim.update(FRAME, q.c, q.theta, q.yaw, q.roll, e.at);
  }
  const open: ForcepsPose = { ...e.at, open: 4 };
  let th = start;
  let released = -1;
  let exitFrame = -1;
  for (let i = 1; i <= turn; i++) {
    th += 1;
    const q = poseNaarWereld(r, { c, theta: th, yaw: 0, roll: 0 });
    const opening = release !== null && i >= release;
    if (opening && released < 0) released = e.sim.events.length;
    e.sim.update(1 / 45, q.c, q.theta, q.yaw, q.roll, opening ? open : e.at);
    if (exitFrame < 0 && (e.sim.current?.exit || e.sim.events.some((ev) => ev.kind === 'uitsteek'))) exitFrame = i;
  }
  return { ...e, r, c, th, released, exitFrame };
}

describe('Ronde 11.2b P15: loslaten met de naald in de rand', () => {
  it('P15 overdracht: de rand blijft aan de naald hangen tot de naald hem verlaat, zonder te scheuren; vóór en na de uitsteek en in één stap', () => {
    // Before the exit: let go 20° after the prick.
    const a = inEdge(40, 25);
    expect(a.sim.inTissue).toBe(true);
    expect(a.sim.greep).toBeNull();
    expect(a.sim.wond?.vast, 'de rand hangt aan de naald').toBe('A');
    expect(a.sim.events.some((ev) => ev.kind === 'scheur')).toBe(false);
    expect(a.sim.events.slice(a.released).some((ev) => ev.kind === 'pincet' && /hangt aan de naald/.test(ev.text))).toBe(true);
    // The needle goes back out the way it came: the edge is free and at rest when it has left.
    for (let th = a.th; th >= a.th - 45; th -= 1) {
      const q = poseNaarWereld(a.r, { c: a.c, theta: th, yaw: 0, roll: 0 });
      a.sim.update(1 / 45, q.c, q.theta, q.yaw, q.roll, { ...a.at, open: 4 });
    }
    for (let i = 0; i < 30; i++) {
      const q = poseNaarWereld(a.r, { c: [a.c[0], a.c[1] + (i + 1) * 0.3, a.c[2]], theta: a.th - 45, yaw: 0, roll: 0 });
      a.sim.update(FRAME, q.c, q.theta, q.yaw, q.roll, { ...a.at, open: 4 });
    }
    expect(a.sim.inTissue).toBe(false);
    expect(a.sim.wond?.vast).toBeNull();
    expect(a.sim.events.some((ev) => ev.kind === 'scheur')).toBe(false);
    // After the exit: let go five frames after the tip came out on the far side, with the needle still in the edge.
    const ref = inEdge(170, null);
    expect(ref.exitFrame, 'uitsteek').toBeGreaterThan(0);
    const b = inEdge(ref.exitFrame + 5, null);
    expect(b.sim.phase).toBe('uitdraaien');
    const q = poseNaarWereld(b.r, { c: b.c, theta: b.th, yaw: 0, roll: 0 });
    b.sim.update(FRAME, q.c, q.theta, q.yaw, q.roll, { ...b.at, open: 4 });
    expect(b.sim.greep).toBeNull();
    expect(b.sim.wond?.vast).toBe('A');
    expect(b.sim.events.some((ev) => ev.kind === 'scheur')).toBe(false);
    // In one step: the forceps opens in the frame in which the tip comes out.
    const c = inEdge(ref.exitFrame, ref.exitFrame);
    expect(c.exitFrame).toBe(ref.exitFrame);
    expect(c.sim.greep).toBeNull();
    expect(c.sim.events.some((ev) => ev.kind === 'scheur')).toBe(false);
    expect(c.sim.wond?.vast).toBe('A');
  }, 180_000);
});

/** B8 of round 11.1 with the edge held at 60°: prick down through 2 mm in 0,1 s, in the frame of the edge. */
function prickRate(rate: Frames) {
  const e = everted(60);
  const r = randAt(e.sim, X0, Z0, 'A');
  const R = e.p.needleRadius;
  const at = (y: number) => poseNaarWereld(r, { c: [X0, y, Z0 + R], theta: 180, yaw: 0, roll: 0 });
  for (let i = 0; i <= 40; i++) {
    const a = at(11 - (10 * i) / 40);
    e.sim.update(FRAME, a.c, a.theta, a.yaw, a.roll, e.at);
  }
  let t = 0;
  for (const d of frames(rate, 0.1)) {
    t += d;
    const a = at(1 - 20 * Math.min(t, 0.1));
    e.sim.update(d, a.c, a.theta, a.yaw, a.roll, e.at);
  }
  return e.sim;
}

describe('Ronde 11.2b P16: dezelfde steek bij elke beeldsnelheid', () => {
  it('P16 B8 met greep: bij 10, 30, 60, 120 en 1000 Hz en de onregelmatige reeks dezelfde prik als bij 1000 Hz, met de rand vastgehouden', () => {
    const ref = prickRate(1000);
    expect(ref.greep?.zijde).toBe('A');
    expect(ref.holes.length).toBe(1);
    const f0 = ref.current?.punctureForce as number;
    expect(f0).toBeGreaterThan(0);
    for (const rate of [...RATES, 'reeks'] as Frames[]) {
      const s = prickRate(rate);
      expect(s.holes.length, `${rate}`).toBe(1);
      expect(rel(s.current?.punctureForce as number, f0), `${rate}`).toBeLessThan(0.01);
      expect(rel(s.current?.punctureDepth as number, ref.current?.punctureDepth as number), `${rate}`).toBeLessThan(0.01);
      expect(rel(s.loadPeaks.punt, ref.loadPeaks.punt), `${rate}`).toBeLessThan(0.01);
      expect(s.events.some((ev) => ev.kind === 'scheur'), `${rate}`).toBe(ref.events.some((ev) => ev.kind === 'scheur'));
      // Tegenlezing T6: also the moment and the place of the prick.
      const tIn = (x: OrSim) => (x.events.find((ev) => ev.kind === 'insteek') as { t: number }).t;
      expect(Math.abs(tIn(s) - tIn(ref)), `${rate}`).toBeLessThan(1e-3);
      const ha = s.holes[0]?.[0] as Vec3;
      const hb = ref.holes[0]?.[0] as Vec3;
      expect(Math.hypot(ha[0] - hb[0], ha[2] - hb[2]), `${rate}`).toBeLessThan(0.01);
    }
  }, 180_000);
});

describe('Ronde 11.2b P17: de weg terug', () => {
  it('P17 weg terug: van een punt in de ruimte naar het rustkussen in het vaste aantal rondes van het register; bij 90° binnen 1e-3 mm', () => {
    const rondes = wondParams().terugRondes;
    expect(Number.isInteger(rondes)).toBe(true);
    for (const theta of [30, 60, 90]) {
      const e = everted(theta);
      const w = e.sim.wond;
      if (!w) throw new Error('geen wond');
      // From p's own place up to 60°; at 90° the way back starts 0,14 mm from the answer, as in the simulation, where it starts
      // where the last one ended, and from points close to the surface: over the sharp bend of the edge at 90° a point
      // 0,3 mm or more out needs many more rounds or has a second foot (A297).
      const near: [number, number] = [X0 + 0.1, Z0 - 0.1];
      const cases: [number, [number, number] | undefined][] = theta < 90 ? [[0.3, undefined], [-0.5, undefined], [0.7, near]] : [[0.1, near], [-0.5, near]];
      for (const [h, start] of cases) {
        const s = w.naaldStelsel(X0, Z0, 'A');
        const p: Vec3 = [s.at[0] + h * s.ey[0], s.at[1] + h * s.ey[1], s.at[2] + h * s.ey[2]];
        const back = w.terug(p, 'A', rondes, start);
        expect(Math.hypot(back.x - X0, back.z - Z0), `${theta}° ${h}`).toBeLessThan(1e-3);
        expect(Math.abs(back.h - h), `${theta}° ${h}`).toBeLessThan(1e-3);
        // The same question gives the same answer, bit for bit.
        expect(w.terug(p, 'A', rondes, start)).toEqual(back);
      }
      // One round is not enough at 90° (the register value matters).
      if (theta === 90) {
        const s = w.naaldStelsel(X0, Z0, 'A');
        const one = w.terug(s.at, 'A', 1);
        expect(Math.hypot(one.x - X0, one.z - Z0)).toBeGreaterThan(1e-3);
      }
    }
  }, 120_000);

  it('P17 naspelen: een steek in de vastgehouden rand speelt uit haar export bitgelijk na', () => {
    const e = everted(60);
    const r = randAt(e.sim, X0, Z0, 'A');
    const y = slowPrickIn(e.sim, e.p, r, e.at, 0.2);
    for (let th = 181; th < 230; th += 1) {
      const q = poseNaarWereld(r, { c: [X0, y, Z0 + e.p.needleRadius], theta: th, yaw: 0, roll: 0 });
      e.sim.update(1 / 45, q.c, q.theta, q.yaw, q.roll, e.at);
    }
    expect(e.sim.inTissue).toBe(true);
    e.sim.finish();
    const json = exportAttempt(attemptOf(e.sim));
    const back = readExport(JSON.stringify(json));
    expect(back.same).toBe(true);
    const b = back.attempt.sim;
    expect(JSON.stringify([b.events, b.stitches, b.holes, b.loadPeaks, b.metrics(), b.c, b.theta, b.yaw, b.roll])).toBe(JSON.stringify([e.sim.events, e.sim.stitches, e.sim.holes, e.sim.loadPeaks, e.sim.metrics(), e.sim.c, e.sim.theta, e.sim.yaw, e.sim.roll]));
  }, 120_000);
});

describe('Ronde 11.2b: eerlijk gelabeld en geen klinisch getal', () => {
  it('label: de debrief zegt wat de naald op de vastgehouden rand wel en niet doet', () => {
    const note = wondNote(wondParams());
    expect(note).not.toMatch(/nog niet \(subdoel 11\.2b\)/);
    expect(note).toMatch(/De naald voelt de vastgehouden rand/);
    expect(note).toMatch(/prik- en scheurwet van ronde 7/);
    expect(note).toMatch(/niet stijver/);
    expect(note).toMatch(/helemaal in dat stelsel/);
    expect(note).toMatch(/blijft de rand staan zoals het pincet hem liet tot de naald eruit is/);
    expect(note).toMatch(/komt de punt in de lucht uit/);
    expect(note).toMatch(/gemiddeld over 1,0 mm/);
    expect(note).toMatch(/Bij het doorhalen rekent het model met een vlakke rand/);
    expect(note).toMatch(/lijf en kaken voelen het weefsel waar ze zijn/);
    expect(note).toMatch(/De app meldt dat bij de uitsteek/);
  });

  it('N12 scan: naaldrand.ts heeft geen getallen buiten 0, 1 en 2', () => {
    const lines = readFileSync(new URL('./naaldrand.ts', import.meta.url), 'utf8').split('\n');
    let seen = 0;
    for (const l of lines) {
      if (/^\s*(\/\/|\*|\/\*\*)/.test(l) || /^import /.test(l)) continue;
      seen++;
      const nums = (l.replace(/'[^']*'|`[^`]*`/g, '').match(/(?<![\w.])\d+(\.\d+)?(e-?\d+)?(?![\w])/g) ?? []).map(Number);
      expect(nums.filter((x) => ![0, 1, 2].includes(x)), l.trim()).toEqual([]);
    }
    expect(seen).toBeGreaterThan(40);
  });
});

/** A needle pose from the park to (c, theta) in `n` frames of 1/60 s, straight; the forceps held at `f`. */
function moveTo(sim: OrSim, from: { c: Vec3; theta: number }, to: { c: Vec3; theta: number }, n: number, f: ForcepsPose, each: () => void) {
  for (let i = 1; i <= n; i++) {
    const a = i / n;
    sim.update(1 / 60, [from.c[0] + (to.c[0] - from.c[0]) * a, from.c[1] + (to.c[1] - from.c[1]) * a, from.c[2] + (to.c[2] - from.c[2]) * a], from.theta + (to.theta - from.theta) * a, 0, 0, f);
    each();
  }
}

describe('Ronde 11.2b: eerste tegenlezing', () => {
  it('T1 zweven: een naald die ruim boven de geëverteerde rand hangt, voelt niets (30°, 60°, 90°)', () => {
    for (const theta of [30, 60, 90]) {
      const e = everted(theta, 'A', { holder: undefined });
      const before = e.sim.events.length;
      let worst = 0;
      let from = { c: PARK, theta: 200 };
      for (const x of [-2, 1.3]) for (const z of [-8, -6, -4, -2]) for (const y of [9, 12]) for (const th of [150, 200, 250, 300]) {
        const to = { c: [x, y, z] as Vec3, theta: th };
        moveTo(e.sim, from, to, 20, e.at, () => { worst = Math.max(worst, e.sim.forcePeak.tissue, e.sim.forcePeak.needle); });
        from = to;
      }
      expect(worst, `${theta}°`).toBe(0);
      expect(e.sim.events.slice(before).map((ev) => ev.kind), `${theta}°`).toEqual([]);
      expect(e.sim.holes.length, `${theta}°`).toBe(0);
    }
  }, 180_000);

  it('T3 naaldvoerder loslaten: in de vastgehouden rand geen melding dat de naald terugschiet als hij niet springt', () => {
    for (const theta of [30, 60]) {
      const e = everted(theta);
      const r = randAt(e.sim, X0, Z0, 'A');
      const R = e.p.needleRadius;
      const h = R - 2;
      const sDeg = (Math.asin(h / R) * 180) / Math.PI;
      const c: Vec3 = [X0, h, Z0 + R * Math.cos((sDeg * Math.PI) / 180)];
      for (let i = 0; i <= 40; i++) {
        const q = poseNaarWereld(r, { c: [c[0], c[1] + 10 - (10 * i) / 40, c[2]], theta: 180 + sDeg - 8, yaw: 0, roll: 0 });
        e.sim.update(FRAME, q.c, q.theta, q.yaw, q.roll, e.at);
      }
      let th = 180 + sDeg - 8;
      for (let i = 0; i < 40; i++) {
        th += 1;
        const q = poseNaarWereld(r, { c, theta: th, yaw: 0, roll: 0 });
        e.sim.update(1 / 45, q.c, q.theta, q.yaw, q.roll, e.at);
      }
      expect(e.sim.inTissue, `${theta}°`).toBe(true);
      const n = e.sim.events.length;
      const tip = e.sim.tip();
      e.sim.release();
      const q = poseNaarWereld(r, { c, theta: th, yaw: 0, roll: 0 });
      for (let i = 0; i < 5; i++) e.sim.update(FRAME, q.c, q.theta, q.yaw, q.roll, e.at);
      const after = e.sim.tip();
      expect(Math.hypot(after[0] - tip[0], after[1] - tip[1], after[2] - tip[2]), `${theta}°`).toBeLessThan(0.05);
      expect(e.sim.events.slice(n).filter((ev) => /schiet de naald/.test(ev.text)), `${theta}°`).toEqual([]);
    }
  }, 120_000);

  it('T4 bereik: ook met het minimum van het register haalt de weg terug P17 (bij 90° binnen 1e-3 mm)', () => {
    const reg = JSON.parse(readFileSync(new URL('../../../../packages/parameters/data/or.json', import.meta.url), 'utf8')) as { parameters: { id: string; rows: [string, number, number, number][] }[] };
    const row = (reg.parameters.find((x) => x.id === 'or.wond_terug_rondes') as { rows: [string, number, number, number][] }).rows[0] as [string, number, number, number];
    for (const rondes of [row[2], row[1]]) {
      const e = everted(90);
      const w = e.sim.wond;
      if (!w) throw new Error('geen wond');
      const s = w.naaldStelsel(X0, Z0, 'A');
      for (const h of [0.1, -0.5]) {
        const p: Vec3 = [s.at[0] + h * s.ey[0], s.at[1] + h * s.ey[1], s.at[2] + h * s.ey[2]];
        const back = w.terug(p, 'A', rondes, [X0 + 0.1, Z0 - 0.1]);
        expect(Math.hypot(back.x - X0, back.z - Z0), `${rondes} rondes, ${h}`).toBeLessThan(1e-3);
      }
    }
  }, 60_000);

  it('T5 helling: de helling die de naald ziet, springt niet op de rand van een cel (60° en 90°)', () => {
    for (const theta of [60, 90]) {
      const e = everted(theta);
      const w = e.sim.wond;
      if (!w) throw new Error('geen wond');
      // Either side of the grid lines z = −2 and x = 1, 0,01 mm apart.
      for (const [a, b] of [[[1.3, -2.01], [1.3, -1.99]], [[0.99, -2.3], [1.01, -2.3]]] as [[number, number], [number, number]][]) {
        const ka = kanteling(w.naaldStelsel(a[0], a[1], 'A'));
        const kb = kanteling(w.naaldStelsel(b[0], b[1], 'A'));
        expect(Math.abs(ka - kb), `${theta}° ${a} ${b}`).toBeLessThan(1);
      }
    }
  }, 60_000);

  it('T6 op het moment van prikken: kantelt het pincet na de prik verder, dan blijft de debrief de hoeken van de prik noemen', () => {
    const e = everted(60);
    const r = randAt(e.sim, X0, Z0, 'A');
    const forceps = e.sim.greep?.hoek as number;
    const tilt = kanteling(r.s);
    slowPrickIn(e.sim, e.p, r, e.at);
    expect(e.sim.current).toBeTruthy();
    // Turn on to 70° about the hinge, the needle held where it is in the world.
    const g = everted(70);
    const to = g.at;
    let at = e.at;
    const q = e.sim.pose();
    for (let i = 1; i <= 20; i++) {
      at = { ...at, p: [at.p[0] + (to.p[0] - e.at.p[0]) / 20, at.p[1] + (to.p[1] - e.at.p[1]) / 20, at.p[2] + (to.p[2] - e.at.p[2]) / 20], pitch: at.pitch + (to.pitch - e.at.pitch) / 20 };
      e.sim.update(FRAME, q.c, q.theta, q.yaw, q.roll, at);
    }
    expect(e.sim.greepPiek.hoek).toBeGreaterThan(forceps + 3);
    const m = e.sim.metrics();
    expect(m.find((x) => x.id === 'pincet_insteek_hoek')?.value).toBeCloseTo(forceps, 6);
    expect(m.find((x) => x.id === 'pincet_insteek_oppervlak')?.value).toBeCloseTo(tilt, 6);
  }, 60_000);

  it('T6 glippen met de naald erin: ook dan hangt de rand aan de naald', () => {
    // A low limit of the turn: the edge slips when the forceps turns on with the needle in.
    const a = inEdge(30, null, { wond: { maxAngle: 33 } });
    expect(a.sim.inTissue).toBe(true);
    const q = a.sim.pose();
    const g = everted(45);
    let at = a.at;
    for (let i = 1; i <= 30 && a.sim.greep; i++) {
      at = { ...at, p: [at.p[0] + (g.at.p[0] - a.at.p[0]) / 30, at.p[1] + (g.at.p[1] - a.at.p[1]) / 30, at.p[2] + (g.at.p[2] - a.at.p[2]) / 30], pitch: at.pitch + (g.at.pitch - a.at.pitch) / 30 };
      a.sim.update(FRAME, q.c, q.theta, q.yaw, q.roll, at);
    }
    expect(a.sim.geglipt).toBe(1);
    expect(a.sim.inTissue).toBe(true);
    expect(a.sim.wond?.vast).toBe('A');
    expect(a.sim.events.some((ev) => ev.kind === 'pincet' && /glipt[^]*hangt aan de naald/.test(ev.text))).toBe(true);
  }, 60_000);
});

/**
 * The bite of `inEdge` with the needle holder, rigid in the frame of the edge held at `theta` (null: on the flat pad, the
 * forceps beside it), `turn` frames of 1° at 1/45 s.
 */
function biteWithHolder(theta: number | null, turn: number) {
  const e = theta === null ? { ...attempt(), at: undefined as ForcepsPose | undefined } : everted(theta);
  const at = theta === null ? e.base : e.at;
  const r = theta === null ? null : randAt(e.sim, X0, Z0, 'A');
  const R = e.p.needleRadius;
  const h = R - 2;
  const sDeg = (Math.asin(h / R) * 180) / Math.PI;
  const c: Vec3 = [X0, h, Z0 + R * Math.cos((sDeg * Math.PI) / 180)];
  const pose = (cc: Vec3, th: number) => (r ? poseNaarWereld(r, { c: cc, theta: th, yaw: 0, roll: 0 }) : { c: cc, theta: th, yaw: 0, roll: 0 });
  const start = 180 + sDeg - 8;
  for (let i = 0; i <= 40; i++) {
    const q = pose([c[0], c[1] + 10 - (10 * i) / 40, c[2]], start);
    e.sim.update(FRAME, q.c, q.theta, q.yaw, q.roll, at);
  }
  let th = start;
  for (let i = 1; i <= turn; i++) {
    th += 1;
    const q = pose(c, th);
    e.sim.update(1 / 45, q.c, q.theta, q.yaw, q.roll, at);
  }
  return { ...e, at, r, c, th, pose };
}

const kinds = (sim: OrSim) => sim.events.map((ev) => ev.kind);

describe('Ronde 11.2b: tweede tegenlezing', () => {
  it('T1 kaakstop: op de vastgehouden rand houden de kaken de naald tegen zoals op het vlakke kussen (30° en 60°)', () => {
    const flat = biteWithHolder(null, 150);
    expect(flat.sim.jawFaults).toBe(1);
    for (const theta of [30, 60]) {
      const e = biteWithHolder(theta, 150);
      expect(e.sim.greep?.zijde, `${theta}°`).toBe('A');
      expect(e.sim.jawFaults, `${theta}°`).toBe(flat.sim.jawFaults);
      expect(e.sim.tears, `${theta}°`).toBe(flat.sim.tears);
      expect(kinds(e.sim).includes('uitsteek'), `${theta}°`).toBe(kinds(flat.sim).includes('uitsteek'));
    }
  }, 120_000);

  it('T2 geen contact in de lucht: lijf en kaken voelen geen weefsel waar het niet is (30° recht omlaag, 90° stil, 60° met naaldvoerder)', () => {
    // 30°: straight down in the world, stopping with the tip 1 mm above the drawn surface point.
    const a = everted(30, 'A', { holder: undefined });
    const top = randAt(a.sim, X0, Z0, 'A').s.at;
    const R = a.p.needleRadius;
    const n0 = a.sim.events.length;
    for (let i = 0; i <= 90; i++) a.sim.update(FRAME, [top[0], top[1] + 1 + 9 - (9 * i) / 90 + R * 0, top[2] + R], 180, 0, 0, a.at);
    expect(a.sim.tip()[1] - top[1]).toBeCloseTo(1, 6);
    expect(a.sim.events.slice(n0).map((ev) => ev.kind)).toEqual([]);
    expect(a.sim.errors.schacht).toBe(0);
    // 90°: the needle still high above the edge, then away from the wound.
    const b = everted(90, 'A', { holder: undefined });
    const n1 = b.sim.events.length;
    for (let i = 0; i < 120; i++) b.sim.update(FRAME, [X0, 12, -1.5 + R], 180, 0, 0, b.at);
    for (let i = 1; i <= 60; i++) b.sim.update(FRAME, [X0, 12, -1.5 + R - (8 * i) / 60], 180, 0, 0, b.at);
    expect(b.sim.events.slice(n1).map((ev) => ev.kind)).toEqual([]);
    expect(b.sim.loadPeaks.naaldlijf).toBe(0);
    expect(b.sim.loadPeaks.punt).toBe(0);
    // 60° with the needle holder: the bite of T1 from high above; the jaws stop no earlier than with the tip at the surface.
    const c = everted(60);
    const r = randAt(c.sim, X0, Z0, 'A');
    const h = R - 2;
    const sDeg = (Math.asin(h / R) * 180) / Math.PI;
    const cc: Vec3 = [X0, h, Z0 + R * Math.cos((sDeg * Math.PI) / 180)];
    let firstStop: number | null = null;
    for (let i = 0; i <= 200 && firstStop === null; i++) {
      const q = poseNaarWereld(r, { c: [cc[0], cc[1] + 10 - (10 * i) / 200, cc[2]], theta: 180 + sDeg - 8, yaw: 0, roll: 0 });
      c.sim.update(FRAME, q.c, q.theta, q.yaw, q.roll, c.at);
      if (c.sim.jawFaults > 0) firstStop = i;
    }
    expect(firstStop, 'de kaken raken niets zolang de punt boven het weefsel is').toBeNull();
  }, 120_000);

  it('T4 uitsteek in de andere rand vanuit het stelsel: de app zegt dat dat deel niet is nagebootst en hoe ver de naald van het gat is', () => {
    const e = inEdge(150, null);
    // Review R11.2 (B8): this far from the hole the bite is not judged (no 'uitsteek', no fault).
    expect(e.sim.current?.fault).toBe(NIET_BEOORDEELD);
    const exit = e.sim.current?.exit as Vec3;
    expect(exit[2]).toBeGreaterThan(0);
    const warn = e.sim.events.find((ev) => ev.kind === 'pincet' && /modelgrens \(11\.2b\)/i.test(ev.text));
    expect(warn, 'melding').toBeTruthy();
    const d = Math.hypot(...(puntNaarWereld(e.r, exit).map((v, k) => v - (exit[k] as number)) as [number, number, number]));
    expect(d).toBeGreaterThan(1);
    expect(warn?.text).toContain(`${d.toFixed(1).replace('.', ',')} mm`);
    // Not on the flat pad, and not for a bite that comes out in the held edge itself.
    const flat = attempt({ holder: undefined });
    expect(flat.sim.events.some((ev) => /modelgrens \(11\.2b\)/i.test(ev.text))).toBe(false);
  }, 60_000);

  it('T5 vrije lengte en greep na loslaten: op de gekantelde rand zoals op het vlakke kussen (30° en 60°)', () => {
    const flat = biteWithHolder(null, 40);
    expect(flat.sim.inTissue).toBe(true);
    flat.sim.release();
    const free0 = flat.sim.freeLength();
    const reach0 = flat.sim.reach();
    expect(free0).toBeGreaterThan(1);
    for (const theta of [30, 60]) {
      const e = biteWithHolder(theta, 40);
      expect(e.sim.inTissue, `${theta}°`).toBe(true);
      expect(e.sim.jawFaults, `${theta}°`).toBe(0);
      const n = e.sim.events.length;
      e.sim.release();
      expect(e.sim.moved, `${theta}°`).toBe(flat.sim.moved);
      expect(e.sim.events.slice(n).filter((ev) => /schiet de naald/.test(ev.text)), `${theta}°`).toEqual([]);
      expect(Math.abs(e.sim.freeLength() - free0), `${theta}°`).toBeLessThan(0.05);
      expect(e.sim.reach(), `${theta}°`).toBe(reach0);
    }
  }, 120_000);

  it('T6 tekening: ringen en gelegde steken staan op de gekantelde rand (de tekening leest wereldpunt)', () => {
    const e = everted(60, 'A', { holder: undefined });
    const m = e.sim.marker(0).entry;
    const w = e.sim.wereldpunt(m);
    expect(Math.hypot(w[0] - m[0], w[1] - m[1], w[2] - m[2])).toBeGreaterThan(1);
    const src = readFileSync(new URL('./view.ts', import.meta.url), 'utf8');
    const body = (name: string) => src.slice(src.indexOf(`private ${name}(`), src.indexOf('\n  }\n', src.indexOf(`private ${name}(`)));
    expect(body('rebuildMarks')).toMatch(/sim\.wereldpunt\(p\)/);
    expect(body('drawDone')).toMatch(/sim\.wereldpunt\(\[s\.entry/);
    expect(body('drawDone')).toMatch(/sim\.wereldpunt\(\[s\.exit/);
  });

  it('T7 P13 wereld: na de stap staat de naald in de wereld waar de hand hem houdt', () => {
    const e = everted(60, 'A', { holder: undefined });
    const r = randAt(e.sim, X0, Z0, 'A');
    const R = e.p.needleRadius;
    let seen = 0;
    for (let i = 0; i <= 40; i++) {
      const q = poseNaarWereld(r, { c: [X0, 0.2 + 3 - (3 * i) / 40, Z0 + R], theta: 180, yaw: 0, roll: 0 });
      e.sim.update(FRAME, q.c, q.theta, q.yaw, q.roll, e.at);
      if (!e.sim.naaldRand) continue;
      seen++;
      const p = e.sim.pose();
      expect(Math.hypot(p.c[0] - q.c[0], p.c[1] - q.c[1], p.c[2] - q.c[2]), `${i}`).toBeLessThan(1e-9);
      expect(Math.abs(p.theta - q.theta), `${i}`).toBeLessThan(1e-9);
    }
    expect(seen, 'stappen in het stelsel').toBeGreaterThan(20);
  }, 60_000);

  it('T7 P14 laatste steek: de debrief noemt de hoeken van de laatste insteek, niet van de eerste', () => {
    const e = everted(60, 'A', { holder: undefined });
    const r = randAt(e.sim, X0, Z0, 'A');
    slowPrickIn(e.sim, e.p, r, e.at);
    expect(e.sim.current).toBeTruthy();
    const first = e.sim.metrics().find((x) => x.id === 'pincet_insteek_hoek')?.value as number;
    // Back out, upwards in the frame, and the forceps back to 30° along the hinge.
    const R = e.p.needleRadius;
    for (let i = 1; i <= 30; i++) {
      const q = poseNaarWereld(r, { c: [X0, -0.2 + i * 0.3, Z0 + R], theta: 180, yaw: 0, roll: 0 });
      e.sim.update(FRAME, q.c, q.theta, q.yaw, q.roll, e.at);
    }
    expect(e.sim.inTissue).toBe(false);
    const g = everted(30, 'A', { holder: undefined });
    let at = e.at;
    for (let i = 1; i <= 30; i++) {
      at = { ...at, p: [at.p[0] + (g.at.p[0] - e.at.p[0]) / 30, at.p[1] + (g.at.p[1] - e.at.p[1]) / 30, at.p[2] + (g.at.p[2] - e.at.p[2]) / 30], pitch: at.pitch + (g.at.pitch - e.at.pitch) / 30 };
      e.sim.update(FRAME, PARK, 200, 0, 0, at);
    }
    const second = e.sim.greep?.hoek as number;
    expect(Math.abs(second - first)).toBeGreaterThan(10);
    // Down again 0,5 mm further along (slowPrickIn stops at the first prick of the run, so here by hand).
    const r2 = randAt(e.sim, X0 + 0.5, Z0, 'A');
    const ins = () => e.sim.events.filter((ev) => ev.kind === 'insteek').length;
    const n = ins();
    for (let y = 3; y > -1.5 && ins() === n; y -= y > 0.6 ? 0.1 : 0.001) {
      const q = poseNaarWereld(r2, { c: [X0 + 0.5, y, Z0 + R], theta: 180, yaw: 0, roll: 0 });
      e.sim.update(FRAME, q.c, q.theta, q.yaw, q.roll, at);
    }
    expect(ins()).toBe(n + 1);
    expect(e.sim.randInsteken.length).toBe(2);
    expect(e.sim.metrics().find((x) => x.id === 'pincet_insteek_hoek')?.value).toBeCloseTo(second, 6);
  }, 120_000);

  it('T7 P15 opnieuw pakken: zolang de rand aan de naald hangt, pakt het pincet hem niet, en de app zegt waarom', () => {
    const a = inEdge(40, 25);
    expect(a.sim.wond?.vast).toBe('A');
    const g0 = a.sim.grepen;
    const q = poseNaarWereld(a.r, { c: a.c, theta: a.th, yaw: 0, roll: 0 });
    // The open forceps back down onto the edge where it grasped, and closed there.
    const down = upright('A', [0, 0, -1], 4);
    let f: ForcepsPose = { ...a.at, open: 4 };
    for (let i = 1; i <= 12; i++) a.sim.update(FRAME, q.c, q.theta, q.yaw, q.roll, mixF(f, down, i / 12));
    f = down;
    for (let i = 1; i <= 6; i++) a.sim.update(FRAME, q.c, q.theta, q.yaw, q.roll, mixF(f, { ...down, open: 0 }, i / 6));
    expect(a.sim.greep).toBeNull();
    expect(a.sim.grepen).toBe(g0);
    expect(a.sim.events.some((ev) => ev.kind === 'pincet' && /hangt nog aan de naald/.test(ev.text))).toBe(true);
    // A needle that went in before the grasp does not hold the edge up: opening lets it go back at once.
    const b = attempt({ holder: undefined });
    slowPrickIn(b.sim, b.p, null, b.base, 0.6);
    expect(b.sim.inTissue).toBe(true);
    const p0: Vec3 = [X0 + 3, 0, -1];
    // The needle stays where it pricked; the forceps grasps the edge 3 mm along, lifts it 2 mm and opens.
    const pose = b.sim.pose();
    const hold = (f: ForcepsPose) => b.sim.update(FRAME, pose.c, pose.theta, pose.yaw, pose.roll, f);
    let at = b.base;
    for (const f of [upright('A', [p0[0], 2, p0[2]], 4), upright('A', p0, 4), upright('A', p0, 0), upright('A', [p0[0], 2, p0[2]], 0)]) {
      for (let i = 1; i <= 6; i++) hold(mixF(at, f, i / 6));
      at = f;
    }
    expect(b.sim.greep?.zijde).toBe('A');
    expect(b.sim.inTissue).toBe(true);
    expect(b.sim.naaldRand, 'de naald wordt in het stelsel van de rand gelezen').toBeTruthy();
    hold({ ...at, open: 4 });
    expect(b.sim.inTissue).toBe(true);
    expect(b.sim.grepen).toBe(1);
    expect(b.sim.greep).toBeNull();
    expect(b.sim.wond?.vast).toBeNull();
  }, 120_000);

  it('T7 P16 met bewegend pincet: na de prik wiebelt het pincet; de hele hap geeft bij elke beeldsnelheid dezelfde uitsteek', () => {
    const run = (rate: Frames) => {
      const e = everted(30, 'A', { holder: undefined });
      const r = randAt(e.sim, X0, Z0, 'A');
      const R = e.p.needleRadius;
      const h = R - 2;
      const sDeg = (Math.asin(h / R) * 180) / Math.PI;
      const c: Vec3 = [X0, h, Z0 + R * Math.cos((sDeg * Math.PI) / 180)];
      const start = 180 + sDeg - 8;
      for (let i = 0; i <= 40; i++) {
        const q = poseNaarWereld(r, { c: [c[0], c[1] + 10 - (10 * i) / 40, c[2]], theta: start, yaw: 0, roll: 0 });
        e.sim.update(FRAME, q.c, q.theta, q.yaw, q.roll, e.at);
      }
      // 170° in 2 s, not linear in time; the forceps wiggles 0,1 mm along the wound.
      let t = 0;
      for (const d of frames(rate, 2)) {
        t += d;
        const s = Math.min(t, 2) / 2;
        const q = poseNaarWereld(r, { c, theta: start + 170 * s * s, yaw: 0, roll: 0 });
        const f: ForcepsPose = { ...e.at, p: [e.at.p[0] + 0.1 * Math.sin(2 * Math.PI * t), e.at.p[1], e.at.p[2]] };
        e.sim.update(d, q.c, q.theta, q.yaw, q.roll, f);
      }
      return e.sim;
    };
    const ref = run(1000);
    const ex = ref.current?.exit as Vec3;
    expect(ex, 'uitsteek').toBeTruthy();
    for (const rate of [...RATES, 'reeks'] as Frames[]) {
      const s = run(rate);
      const e2 = s.current?.exit as Vec3;
      expect(e2, `${rate}`).toBeTruthy();
      expect(Math.hypot(e2[0] - ex[0], e2[2] - ex[2]), `${rate}`).toBeLessThan(0.02);
      expect(rel(s.current?.punctureForce as number, ref.current?.punctureForce as number), `${rate}`).toBeLessThan(0.01);
      expect(s.tears, `${rate}`).toBe(ref.tears);
    }
  }, 240_000);

  it('T8 glipmelding: hangt de rand aan de naald, dan zegt de melding niet dat opnieuw pakken kan', () => {
    const a = inEdge(30, null, { wond: { maxAngle: 33 } });
    const q = a.sim.pose();
    const g = everted(45);
    let at = a.at;
    for (let i = 1; i <= 30 && a.sim.greep; i++) {
      at = { ...at, p: [at.p[0] + (g.at.p[0] - a.at.p[0]) / 30, at.p[1] + (g.at.p[1] - a.at.p[1]) / 30, at.p[2] + (g.at.p[2] - a.at.p[2]) / 30], pitch: at.pitch + (g.at.pitch - a.at.pitch) / 30 };
      a.sim.update(FRAME, q.c, q.theta, q.yaw, q.roll, at);
    }
    const slip = a.sim.events.find((ev) => ev.kind === 'pincet' && /glipt/.test(ev.text));
    expect(slip?.text).toMatch(/hangt aan de naald/);
    expect(slip?.text).not.toMatch(/open en sluit het pincet om opnieuw te pakken/);
  }, 60_000);
});

describe('Review R11.2: herstel', () => {
  it('B7 hangende rand: openen alleen scheurt niet; zijwaarts bewegen scheurt de hangende rand zoals de vastgeklemde (P15 aangescherpt)', () => {
    // The reviewer's probe: the needle in the edge at 30°, the forceps open from frame 25 (hanging) or closed (clamped);
    // then the centre of the needle moves 5 mm along x in the frame of the edge, in 36 steps of 1/120 s.
    const tears: Record<string, number[]> = {};
    for (const [name, release] of [['hangend', 25], ['geklemd', null]] as const) {
      const a = inEdge(30, release);
      expect(a.sim.inTissue, name).toBe(true);
      expect(a.sim.wond?.vast, name).toBe('A');
      expect(a.sim.greep === null, name).toBe(release !== null);
      // Opening alone: no tear (the transfer itself, P15).
      expect(a.sim.events.some((ev) => ev.kind === 'scheur'), name).toBe(false);
      if (release !== null) expect(a.sim.events.slice(a.released).some((ev) => ev.kind === 'pincet' && /volgt de rand niet en scheurt hij uit/.test(ev.text)), name).toBe(true);
      const forceps: ForcepsPose = release !== null ? { ...a.at, open: 4 } : a.at;
      for (let i = 1; i <= 36; i++) {
        const q = poseNaarWereld(a.r, { c: [a.c[0] + (5 * i) / 36, a.c[1], a.c[2]], theta: a.th, yaw: 0, roll: 0 });
        a.sim.update(1 / 120, q.c, q.theta, q.yaw, q.roll, forceps);
      }
      tears[name] = a.sim.events.filter((ev) => ev.kind === 'scheur').map((ev) => ev.t);
    }
    // Both tear, by the same law and at the same moments: the hanging edge stands where the forceps left it.
    expect((tears.geklemd as number[]).length).toBeGreaterThan(0);
    expect(tears.hangend).toEqual(tears.geklemd);
    // And the note says so.
    expect(wondNote(wondParams())).toMatch(/Het loslaten zelf scheurt de rand niet; beweegt de naald daarna zijwaarts, dan scheurt de hangende rand/);
  }, 120_000);

  it('schrijft de invoer voor B11 (alleen met R11_2_SCHRIJF=b11 en R11_2_B11_UIT=<pad>)', () => {
    if (process.env.R11_2_SCHRIJF !== 'b11' || !process.env.R11_2_B11_UIT) return;
    const a = biteWithHolder(60, 40);
    a.sim.finish();
    writeFileSync(process.env.R11_2_B11_UIT, JSON.stringify(exportAttempt(attemptOf(a.sim))));
  });

  it('B6 vorm bij overdracht: glipt de rand terwijl de naald erin zit, dan houdt hij de vorm van het moment van de eerste grens, en blijft die geldig', () => {
    const min = kussenParams().minVolume;
    const w = wondParams();
    // Up 8 and 4 mm (the reviewer's probe), and 3 mm across the wound (tegenlezing of the repair, T3).
    for (const [up, across] of [[8, 0], [4, 0], [0, 3]] as const) {
      const a = inEdge(30, null);
      const q = a.sim.pose();
      const f: ForcepsPose = { ...a.at, p: [a.at.p[0], a.at.p[1] + up, a.at.p[2] + across] };
      a.sim.update(1 / 120, q.c, q.theta, q.yaw, q.roll, f);
      const wd = a.sim.wond as NonNullable<OrSim['wond']>;
      expect(a.sim.greep, `${up}`).toBeNull();
      expect(wd.vast, `${up}: de rand hangt aan de naald`).toBe('A');
      expect(a.sim.events.filter((ev) => ev.kind === 'pincet' && /glipt/.test(ev.text)).length, `${up}`).toBe(1);
      const check = (when: string) => {
        const v = wd.kleinsteVolume();
        const m = wd.gemeten();
        expect(v.min, `${up} ${when}`).toBeGreaterThanOrEqual(min);
        expect(v.max, `${up} ${when}`).toBeLessThanOrEqual(w.maxVolume);
        expect(m.kracht, `${up} ${when}`).toBeLessThan(w.holdForce);
        expect(m.onderTafel, `${up} ${when}`).toBeLessThanOrEqual(w.tableSlack);
      };
      check('bij het glippen');
      // At the limit: the shape is the last one within every limit (within 2⁻²⁴ of the step); where the shape jumps (the
      // contacts of the walls change, T3), no measure need be near its limit, so the message names the limit the tissue
      // is past just after it, not the one the end of the step suggested.
      const told = (a.sim.events.filter((ev) => ev.kind === 'pincet' && /glipt/.test(ev.text))[0] as { text: string }).text;
      const gg = a.sim.glipGrens;
      expect(gg, `${up} ${across}`).not.toBeNull();
      const words: Record<string, RegExp> = { houdkracht: /houdkracht/, volume: /volumegrens/, rek: /opgerekt/, hoek: /draaide/, tafel: /tafel/ };
      expect(told, `${up} ${across}`).toMatch(words[(gg as { grens: string }).grens] as RegExp);
      expect((gg as { voorbij: number }).voorbij, `${up} ${across}`).toBeLessThanOrEqual(1);
      expect((gg as { over: string[] }).over, `${up} ${across}: de genoemde grens is net voorbij de vorm overschreden`).toContain((gg as { grens: string }).grens);
      // Where the measures run smoothly up to the limit (the up cases), the named limit is the one at hand.
      if (across === 0) {
        const near: [boolean, RegExp][] = [
          [wd.kleinsteVolume().max > w.maxVolume * (1 - 1e-3), /opgerekt/],
          [wd.kleinsteVolume().min < min * (1 + 1e-3), /volumegrens/],
          [wd.gemeten().kracht > w.holdForce * (1 - 1e-3), /houdkracht/],
        ];
        expect(near.some(([at]) => at), `${up}`).toBe(true);
        for (const [at, text] of near) if (at) expect(told, `${up}`).toMatch(text);
      }
      // Across the wound the jerk takes the entry hole along the needle so far that the needle is out by it in the same
      // step: the log tells the slip (the needle still in) before the withdrawal, and the edge is free after it.
      if (!a.sim.inTissue) {
        const kinds = a.sim.events.map((ev) => (ev.kind === 'pincet' && /glipt/.test(ev.text) ? 'glipt' : ev.kind));
        expect(kinds.indexOf('glipt'), `${up} ${across}`).toBeLessThan(kinds.lastIndexOf('terug'));
        a.sim.update(FRAME, q.c, q.theta, q.yaw, q.roll, { ...f, open: 4 });
        expect(wd.vast, `${up} ${across}`).toBeNull();
        continue;
      }
      // Hanging on the needle, the shape stays as it is while the needle goes on and the forceps moves away.
      const at0 = Float64Array.from(wd.knopen());
      for (let i = 1; i <= 10; i++) {
        const p = poseNaarWereld(a.r, { c: a.c, theta: a.th + i, yaw: 0, roll: 0 });
        a.sim.update(FRAME, p.c, p.theta, p.yaw, p.roll, { ...f, open: 4, p: [f.p[0], f.p[1] + i, f.p[2]] });
        expect(wd.vast, `${up} ${i}`).toBe('A');
        check(`hangend ${i}`);
      }
      let moved = 0;
      wd.knopen().forEach((v, k) => { moved = Math.max(moved, Math.abs(v - (at0[k] as number))); });
      expect(moved, `${up}`).toBe(0);
    }
  }, 120_000);

  it('B8 overkant: komt de naald in beeld ver van het getekende gat uit, dan telt de hap niet als steek en niet als fout, met of zonder greep; dichtbij telt ze', () => {
    const far = overkantBereik(orParams());
    for (const release of [null, 25]) {
      const a = inEdge(150, release, {}, 60);
      expect(a.exitFrame, `${release}`).toBeGreaterThan(0);
      if (release !== null) expect(a.sim.events.slice(a.released).some((ev) => ev.kind === 'pincet' && /hangt aan de naald/.test(ev.text)), `${release}`).toBe(true);
      const note = a.sim.events.filter((ev) => ev.kind === 'pincet' && /Modelgrens \(11\.2b\)/.test(ev.text));
      expect(note.length, `${release}`).toBe(1);
      const text = (note[0] as { text: string }).text;
      const d = Number(((text.match(/naald ([\d,]+) mm van/) ?? [])[1] ?? '').replace(',', '.'));
      expect(d, `${release}`).toBeGreaterThan(far);
      expect(text).toMatch(/telt niet als steek en niet als fout/);
      // Only advice that works in this state: letting go now does not help, letting go before the prick does.
      expect(text).not.toMatch(/los vóór de uitsteek/);
      expect(text).toMatch(/vóór je prikt/);
      expect(a.sim.current?.fault, `${release}`).toBe(NIET_BEOORDEELD);
      expect(a.sim.events.some((ev) => ev.kind === 'uitsteek'), `${release}`).toBe(false);
      expect(a.sim.events.some((ev) => ev.kind === 'fout'), `${release}`).toBe(false);
      expect(Object.values(a.sim.errors).reduce((x, y) => x + y, 0), `${release}`).toBe(0);
      // Tegenlezing of the repair (T4): the debrief counts the bites the model could not judge, as information.
      const counted = a.sim.metrics().find((m) => m.id === 'pincet_niet_beoordeeld');
      expect(counted?.value, `${release}`).toBe(1);
      expect(counted?.target, `${release}`).toMatch(/ter informatie; geen steek en geen fout/);
    }
    // Close to the hole (a little everted): the stitch counts, and the note says how far.
    const near = inEdge(150, null, {}, 5);
    expect(near.sim.current?.fault).toBeNull();
    expect(near.sim.events.some((ev) => ev.kind === 'uitsteek')).toBe(true);
    const n = near.sim.events.find((ev) => ev.kind === 'pincet' && /modelgrens \(11\.2b\)/.test(ev.text));
    expect(n?.text).toMatch(/de steek telt/);
    expect(near.sim.metrics().find((m) => m.id === 'pincet_niet_beoordeeld')?.value).toBe(0);
  }, 240_000);

  it('B9 kaakstop op de rand: houden de kaken de naald tegen, dan staan pad, snelheid en weglengte stil met de getekende punt', () => {
    const a = biteWithHolder(60, 150);
    const inner = a.sim as unknown as { tipPath: Vec3[]; speeds: number[] };
    const way = () => a.sim.metrics().find((m) => m.id === 'weglengte')?.value as number;
    expect(a.sim.jawFaults).toBe(1);
    for (let i = 0; i < 4; i++) {
      const before = a.sim.tip();
      const w0 = way();
      const q = a.pose(a.c, a.th + 10);
      a.sim.update(1 / 120, q.c, q.theta, q.yaw, q.roll, a.at);
      const tip = a.sim.tip();
      // The jaws hold the needle: it does not move, and neither do the path, the speed and the way.
      expect(Math.hypot(tip[0] - before[0], tip[1] - before[1], tip[2] - before[2]), `${i}`).toBeLessThan(1e-9);
      const last = inner.tipPath[inner.tipPath.length - 1] as Vec3;
      expect(Math.hypot(last[0] - tip[0], last[1] - tip[1], last[2] - tip[2]), `${i}`).toBeLessThan(1e-9);
      expect(inner.speeds[inner.speeds.length - 1], `${i}`).toBeLessThan(1e-6);
      expect(way() - w0, `${i}`).toBeLessThan(1e-9);
    }
  }, 120_000);

  it('B10 weg terug op een rooster: bij 90° vindt de weg terug elk rustpunt van de rand binnen 1e-3 mm en geldig, op het oppervlak en 0,1 mm erboven, met het minimum en de standaardwaarde van het register', () => {
    const reg = JSON.parse(readFileSync(new URL('../../../../packages/parameters/data/or.json', import.meta.url), 'utf8')) as { parameters: { id: string; rows: [string, number, number, number][] }[] };
    const row = (reg.parameters.find((x) => x.id === 'or.wond_terug_rondes') as { rows: [string, number, number, number][] }).rows[0] as [string, number, number, number];
    const w = everted(90).sim.wond;
    if (!w) throw new Error('geen wond');
    // The reviewer's two points first, then a grid over the part of the edge the grasp turned.
    const points: [number, number][] = [[-1.25, -0.25], [-0.5, -2.75]];
    for (let x = -2; x <= 2 + 1e-9; x += 0.5) for (let z = -3; z <= -0.25 + 1e-9; z += 0.25) points.push([x, z]);
    for (const rondes of [row[2], row[1]]) {
      let worst = 0;
      for (const [x, z] of points) {
        const s = w.naaldStelsel(x, z, 'A');
        for (const h of [0, 0.1]) {
          const p: Vec3 = [s.at[0] + h * s.ey[0], s.at[1] + h * s.ey[1], s.at[2] + h * s.ey[2]];
          const back = w.terug(p, 'A', rondes, [x + 0.1, z - 0.1]);
          const err = Math.hypot(back.x - x, back.z - z);
          worst = Math.max(worst, err);
          expect(err, `${rondes} rondes (${x}, ${z}) ${h}`).toBeLessThan(1e-3);
          expect(back.geldig, `${rondes} rondes (${x}, ${z}) ${h}`).toBe(true);
          expect(Math.abs(back.h - h), `${rondes} rondes (${x}, ${z}) ${h}`).toBeLessThan(1e-3);
        }
      }
      expect(worst).toBeLessThan(1e-3);
    }
  }, 120_000);

  it('B11 modelversie: een export van 11.2a en een van 11.2b (beide ok-11.2) krijgen bij inlezen de melding over een ander model, met hun eigen uitkomst', () => {
    expect(OK_MODEL).toBe('ok-10.3a'); // Q7 R1 · L16 V1 · L24 X1
    const files = [
      // The same input (biteWithHolder(60, 40), then finish) played on the merges of #66 (06219c1) and of #69 (f765dfd).
      { name: 'r11-2a-hap-op-rand.json', hash: '4d2c93f1b4558bf43aff479069a067918bd4e5a1c6a8a596488816f5bb0bda7a', holes: 0, kinds: ['ruisvloer', 'pincet', 'klaar'] },
      { name: 'r11-2b-hap-op-rand.json', hash: 'f07120e23c1809735e8aadf0218e03380f328de69097c8c71a4728473428404c', holes: 1, kinds: ['ruisvloer', 'pincet', 'insteek', 'klaar'] },
    ];
    for (const f of files) {
      const text = readFileSync(new URL(`./reference/${f.name}`, import.meta.url), 'utf8');
      expect(createHash('sha256').update(text).digest('hex'), f.name).toBe(f.hash);
      const old = JSON.parse(text) as { model: string; format: string; events: { kind: string }[]; holes?: unknown[] };
      expect([old.model, old.format], f.name).toEqual(['ok-11.2', 'dsim-or-poses/6']);
      expect(old.events.map((e) => e.kind), f.name).toEqual(f.kinds);
      const r = readExport(text);
      expect(r.note, f.name).toMatch(/ander model van de OK-fysica \(ok-11\.2; dit is ok-10\.3a\)/); // Q7 R1 · L16 V1 · L24 X1
      expect(r.note, f.name).toMatch(/kan verschillen van de oorspronkelijke poging/);
      // Played now, the bite goes in (as on 11.2b); against the export of 11.2a that is another outcome, and it says so.
      expect(r.attempt.sim.events.map((e) => e.kind)).toEqual(['ruisvloer', 'pincet', 'insteek', 'klaar']);
      if (f.holes === 0) {
        expect(r.same, f.name).toBe(false);
        expect(r.difference, f.name).toMatch(/andere uitkomst dan in de export staat/);
      }
    }
  }, 60_000);
});
