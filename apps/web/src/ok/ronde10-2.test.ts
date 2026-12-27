/**
 * Round 10.2: catching the needle with the forceps and handing it over (docs/rondes/ronde-10.md, subdoel 10.2, criteria
 * L10–L17). The forceps grasps the needle where it closes on it; whoever holds the needle alone steers it; both together
 * pull at each other (the difference divided over the hands and the holes, per fixed step); a needle nobody holds out of
 * the tissue falls.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { attemptOf, exportAttempt, readExport, replayAttempt, restoreBefore } from './attempt';
import { copyPose, forcepsAxis, forcepsStart, type ForcepsPose, type ForcepsSpec } from './forceps';
import { cross, dot, needleTangent } from './geometry';
import { driveIdeal, padBite, type NeedlePose } from './holder';
import { forcepsGrasp, forcepsSpec, holderSpec, needleSpec, withNeedle, type NeedleId } from './needles';
import { orParams } from './params';
import { OK_MODEL, OrSim, PINCET_GRENZEN, needlePoint, verdeelGreep, type OrOptions, type OrParams, type Vec3 } from './sim';

// Every test here blocks the worker while it simulates; between tests it answers vitest's heartbeat (see vitest.config.ts).
beforeEach(() => new Promise<void>((done) => setTimeout(done)));

const FRAME = 1 / 60;
/** How fast the desktop forceps opens and closes (mm per frame of 1/60 s, as `FORCEPS_SPEED`). */
const OPEN_STEP = 30 * FRAME;
const RATES = [10, 30, 60, 120, 1000] as const;
const IRREGULAR_MS = [4, 31, 12, 50, 8];

function frames(rate: number | 'reeks', span: number): number[] {
  if (rate !== 'reeks') {
    const n = Math.round(span * rate);
    return Array.from({ length: n }, () => 1 / rate);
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

const jump = (a: NeedlePose, b: NeedlePose) => Math.max(Math.hypot(a.c[0] - b.c[0], a.c[1] - b.c[1], a.c[2] - b.c[2]), Math.abs(a.theta - b.theta), Math.abs(a.yaw - b.yaw), Math.abs(a.roll - b.roll));

/**
 * The two hands at the desktop. The hand on the needle holder keeps its pose while the holder holds the needle; without it
 * the hand follows the needle (as the screen does), and a turn of the wheel is the hand's turn on top. The forceps is
 * where its hand puts it.
 */
class Hands {
  sim: OrSim;
  hand: NeedlePose;
  f: ForcepsPose;
  private seen = { moved: 0, resets: 0, stopped: 0 };
  constructor(sim: OrSim, f: ForcepsPose) {
    this.sim = sim;
    this.hand = sim.pose();
    this.f = copyPose(f);
  }

  frame(dt = FRAME, turn = 0) {
    const s = this.sim;
    const follow = () => {
      // As the screen's `follow`: a needle the simulation moved, or one the needle holder does not hold, takes the hand along.
      if (!s.grip || s.moved !== this.seen.moved || s.resets !== this.seen.resets || s.stopped !== this.seen.stopped) this.hand = s.pose();
      this.seen = { moved: s.moved, resets: s.resets, stopped: s.stopped };
    };
    follow();
    this.hand = { ...this.hand, theta: this.hand.theta + turn };
    s.update(dt, this.hand.c, this.hand.theta, this.hand.yaw, this.hand.roll, this.f);
    follow();
  }

  still(n: number, dt = FRAME) {
    for (let i = 0; i < n; i++) this.frame(dt);
  }

  /** C: the forceps closes (or opens) at the desktop speed until it is there. */
  close() {
    while (this.f.open > 0) {
      this.f = { ...this.f, open: Math.max(0, this.f.open - OPEN_STEP) };
      this.frame();
    }
    this.still(2);
  }

  open(max: number) {
    while (this.f.open < max) {
      this.f = { ...this.f, open: Math.min(max, this.f.open + OPEN_STEP) };
      this.frame();
    }
    this.still(2);
  }

  /** The forceps to `p` (and orientation) over `n` frames, open as it is. */
  forcepsTo(to: Partial<ForcepsPose>, n = 10) {
    const from = copyPose(this.f);
    const goal = { ...from, ...to };
    for (let i = 1; i <= n; i++) {
      const a = i / n;
      this.f = { p: [from.p[0] + (goal.p[0] - from.p[0]) * a, from.p[1] + (goal.p[1] - from.p[1]) * a, from.p[2] + (goal.p[2] - from.p[2]) * a], yaw: from.yaw + (goal.yaw - from.yaw) * a, pitch: from.pitch + (goal.pitch - from.pitch) * a, turn: from.turn + (goal.turn - from.turn) * a, open: from.open };
      this.frame();
    }
  }

  /** The wheel, one degree per frame, until `until` holds or `n` frames. */
  wheel(n: number, until: () => boolean = () => false, deg = 1) {
    for (let i = 0; i < n && !until(); i++) this.frame(FRAME, deg);
  }
}

interface Setup {
  sim: OrSim;
  p: OrParams;
  fsp: ForcepsSpec;
  hands: Hands;
  b: { c: Vec3; phiE: number; phiX: number };
}

/** A T1 attempt with needle holder and forceps, the forceps waiting open on the right, the needle high above the first marker. */
function attempt(id: NeedleId = 'pp5_h13_rond', o: { forceps?: Partial<ForcepsSpec>; p?: Partial<OrParams>; opts?: Partial<OrOptions>; stitches?: number } = {}): Setup {
  const spec = needleSpec(id);
  const p: OrParams = { ...withNeedle(orParams(), spec), noiseFloorS: 1, t1Stitches: o.stitches ?? 1, ...o.p };
  const fsp: ForcepsSpec = { ...forcepsSpec('T1'), ...o.forceps };
  const sim = new OrSim(p, 'T1', 4242, { needle: spec, holder: holderSpec(), forceps: fsp, ...o.opts });
  const b = padBite(p, sim.marker(0).entry[0], 2);
  const wait = copyPose(forcepsStart('T1', fsp.maxOpening));
  for (let i = 0; i < 80; i++) sim.update(FRAME, [b.c[0], b.c[1] + 10, b.c[2]], b.phiE - 8, 0, 0, wait);
  return { sim, p, fsp, hands: new Hands(sim, wait), b };
}

/** The textbook bite of 2 mm, the needle holder turning it `past` degrees beyond the exit (the jaws may stop it earlier). */
function bitten(id: NeedleId = 'pp5_h13_rond', past = 40, o: Parameters<typeof attempt>[1] = {}): Setup {
  const s = attempt(id, o);
  const { sim, b, hands } = s;
  for (let i = 1; i <= 40; i++) sim.update(FRAME, [b.c[0], b.c[1] + 10 - (10 * i) / 40, b.c[2]], b.phiE - 8, 0, 0, hands.f);
  driveIdeal(sim, { c: b.c, yaw: 0, roll: 0 }, b.phiE - 8, b.phiX + past, FRAME);
  hands.hand = sim.pose();
  return s;
}

/** The needle point at fraction u of the arc from the swage to the tip. */
const onNeedle = (sim: OrSim, u: number): Vec3 => needlePoint(sim.c, sim.p.needleRadius, sim.theta - sim.p.needleArc * (1 - u), sim.frame);

/** A forceps pose round the needle where closing would grasp it, searching from the tip backwards; null if there is none. */
function pakPlek(sim: OrSim, fsp: ForcepsSpec, from = 1, to = 0): ForcepsPose | null {
  const base = copyPose(forcepsStart('T1', fsp.maxOpening));
  const step = from > to ? -0.005 : 0.005;
  for (let u = from; step < 0 ? u >= to : u <= to; u += step) {
    for (const turn of [90, 45, 0]) {
      for (const yaw of [35, 90, 0, 140]) {
        const f: ForcepsPose = { ...base, p: onNeedle(sim, u), yaw, turn, pitch: 50 };
        if (sim.pakCheck(f, fsp.maxOpening).ok) return f;
      }
    }
  }
  return null;
}

/** Catch the needle: the forceps to a place where closing grasps it, then C. */
function vang(s: Setup, f: ForcepsPose | null = pakPlek(s.sim, s.fsp)) {
  if (!f) throw new Error('geen plek om de naald te pakken');
  s.hands.forcepsTo(f, 10);
  s.hands.still(2);
  s.hands.close();
}

/** The needle out of the tissue with the wheel, the forceps alone holding it. */
function uitdraaien(s: Setup) {
  s.hands.wheel(400, () => s.sim.phase === 'doorhalen');
}

describe('Ronde 10.2 L10: het pincet pakt de naald', () => {
  it('L10 zes standen: ertussen pakt, de andere niet met de reden; de aanwijzing is waar dan en alleen dan als sluiten pakt', () => {
    const s = bitten();
    const { sim, fsp, hands } = s;
    expect(sim.phase).toBe('uitdraaien');
    const good = pakPlek(sim, fsp) as ForcepsPose;
    expect(good).not.toBeNull();
    const { a, o } = forcepsAxis(good);
    const b = cross(a, o);
    const shift = (q: Vec3, d: Vec3, k: number): Vec3 => [q[0] + d[0] * k, q[1] + d[1] * k, q[2] + d[2] * k];
    // The needle's direction in the face of the grasp, and the direction across it.
    const u0 = 1 - ((sim.pakCheck(good).achterPunt as number) / (sim.p.needleArc * Math.PI * sim.p.needleRadius / 180));
    const t = needleTangent(sim.theta - sim.p.needleArc * (1 - u0), sim.frame);
    const [ta, tb] = [dot(t, a), dot(t, b)];
    const across: Vec3 = [-tb * a[0] + ta * b[0], -tb * a[1] + ta * b[1], -tb * a[2] + ta * b[2]];
    const an = Math.hypot(...across);
    // The jaws of the needle holder: where it holds the needle.
    const jaws = onNeedle(sim, (sim.grip as { at: number }).at);
    // Deep in the tissue: the lowest point of the needle.
    let low = 0;
    for (let u = 0; u <= 1; u += 0.01) if (onNeedle(sim, u)[1] < onNeedle(sim, low)[1]) low = u;
    // Along the line between the points: the opening direction along the needle (searched).
    let along = good;
    let best = 0;
    for (let yaw = 0; yaw < 360; yaw += 3) for (let pitch = 10; pitch <= 90; pitch += 4) for (let turn = 0; turn < 180; turn += 3) {
      const f = { ...good, yaw, pitch, turn };
      const c = Math.abs(dot(forcepsAxis(f).o, t));
      if (c > best) {
        best = c;
        along = f;
      }
    }
    expect(best).toBeGreaterThan(0.99);
    const cases: [string, ForcepsPose, RegExp | null][] = [
      ['0,1 mm ernaast', { ...good, p: shift(good.p, across, (fsp.tipWidth * Math.SQRT1_2 + 0.1) / an) }, /niet tussen de punten/],
      ['op de punt', { ...good, p: sim.tip() }, /punt/],
      ['in het weefsel', { ...good, p: onNeedle(sim, low) }, /weefsel/],
      ['op de kaken', { ...good, p: jaws }, /naaldvoerder hem vast/],
      ['evenwijdig', along, /./],
      ['ertussen', good, null],
    ];
    for (const [name, f, why] of cases) {
      hands.forcepsTo({ ...f, open: fsp.maxOpening }, 6);
      hands.still(2);
      const hint = sim.aanwijzing();
      expect(hint, name).not.toBeNull();
      const before = sim.events.length;
      hands.close();
      const grasped = sim.houder === 'beide';
      expect(hint?.ok, `${name}: aanwijzing en uitkomst`).toBe(grasped);
      if (why) {
        expect(grasped, name).toBe(false);
        expect(hint?.reden, name).toMatch(why);
        const said = sim.events.slice(before).filter((e) => e.kind === 'pincet').map((e) => e.text).join(' ');
        if (name !== '0,1 mm ernaast') expect(said, name).toMatch(/pakt hem niet/);
        hands.open(fsp.maxOpening);
      } else {
        expect(grasped).toBe(true);
        // The points stop on the needle; the panel's place is behind the point.
        expect(sim.forceps?.open).toBe(sim.opts.needle?.wire);
        const msg = sim.events.filter((e) => e.kind === 'pincet').pop()?.text ?? '';
        expect(msg).toMatch(/pakt de naald, \d+,\d mm achter de punt/);
        expect(sim.pincetNaald?.achterPunt).toBeGreaterThanOrEqual(holderSpec().pointGuard);
      }
    }
    // The forceps was not pulled anywhere: it is where the hand put it.
    expect(sim.forceps?.p).toEqual(hands.f.p);
  }, 120_000);

  it('L10 grens: net boven en net onder de helft van de puntbreedte (de aanwijzing volgt mee)', () => {
    const ref = bitten();
    const f = pakPlek(ref.sim, ref.fsp) as ForcepsPose;
    const k = ref.sim.pakCheck(f).kruis;
    const w = ref.fsp.tipWidth;
    for (const [d, want] of [[-0.01, true], [0.01, false]] as const) {
      const s = bitten('pp5_h13_rond', 40, { forceps: { crossShare: (k + d) / w } });
      s.hands.forcepsTo(f, 10);
      s.hands.still(2);
      const hint = s.sim.aanwijzing();
      s.hands.close();
      expect(hint?.ok, `${d}`).toBe(want);
      expect(s.sim.houder === 'beide', `${d}`).toBe(want);
    }
  }, 60_000);

  it('L10 beslispunt 1: naald en wondrand tegelijk binnen bereik: het pincet pakt de naald, en zegt dat de rand niet is gepakt', () => {
    const s = attempt('pp5_h13_rond', { forceps: { crossShare: 0.25 } });
    const { sim, fsp, hands } = s;
    const w = sim.wond;
    expect(w).not.toBeNull();
    // The needle held in the air, its lowest point 0,3 mm over the wound edge on the exit side, along the wound.
    const R = sim.p.needleRadius;
    for (let i = 0; i < 40; i++) sim.update(FRAME, [2, R + 0.3 + (40 - i) * 0.2, 0.6], 270 + sim.p.needleArc / 2, 90, 0, hands.f);
    hands.hand = sim.pose();
    expect(sim.inTissue).toBe(false);
    let found: ForcepsPose | null = null;
    const base = copyPose(forcepsStart('T1', fsp.maxOpening));
    for (let u = 0.3; u <= 0.7 && !found; u += 0.01) {
      const q = onNeedle(sim, u);
      for (const turn of [0, 45, 90]) for (const yaw of [35, 90, 0, 140]) for (const pitch of [50, 70, 90]) {
        const f: ForcepsPose = { ...base, p: [q[0], -0.02, q[2]], yaw, turn, pitch };
        if (!found && sim.pakCheck(f, fsp.maxOpening).ok && ['A', 'B'].includes(w?.kanPakken(f.p, fsp.tipWidth) as string)) found = f;
      }
    }
    expect(found, 'een stand waar naald en rand tegelijk te pakken zijn').not.toBeNull();
    vang(s, found);
    expect(sim.houder).toBe('beide');
    expect(sim.greep).toBeNull();
    expect(sim.events.filter((e) => e.kind === 'pincet').pop()?.text).toMatch(/De wondrand \([a-z]+kant\) is niet gepakt: sluiten om de naald gaat voor/);
  }, 60_000);

  it('L10 de 7-0 bij een hap van 2 mm: nergens een plek om te pakken, met de reden', () => {
    const s = attempt('pp7_d9_rond');
    const { sim, fsp, b, hands } = s;
    // Loaded as far back as the jaws may go (as proef0_opvangen), down onto the marker, then turned on by hand until the jaws stop.
    expect(sim.grasp(0.06, 90)).toBe(true);
    for (let i = 1; i <= 40; i++) sim.update(FRAME, [b.c[0], b.c[1] + 10 - (10 * i) / 40, b.c[2]], b.phiE - 8, 0, 0, hands.f);
    for (let th = b.phiE - 8; th <= b.phiX + 40; th += 0.25) sim.update(FRAME, b.c, th, 0, 0, hands.f);
    expect(sim.jawFaults, 'de bek stuit').toBeGreaterThan(0);
    expect(pakPlek(sim, fsp)).toBeNull();
    const at = sim.pakCheck({ ...copyPose(forcepsStart('T1', fsp.maxOpening)), p: sim.tip(), turn: 90, pitch: 50 });
    expect(at.ok).toBe(false);
    expect(at.reden).toMatch(/punt|weefsel|naaldvoerder/);
  }, 60_000);
});

describe('Ronde 10.2 L11: wie de naald houdt, stuurt hem, zonder sprong', () => {
  /** naaldvoerder → beide → pincet → beide → naaldvoerder, with the jump of the needle at each change. */
  function kring(s: Setup, load?: { at: number; angle: number }) {
    const { sim, fsp, hands } = s;
    const jumps: number[] = [];
    const watch = (act: () => void) => {
      const before = sim.pose();
      act();
      jumps.push(jump(before, sim.pose()));
    };
    expect(sim.houder).toBe('naaldvoerder');
    // G grasps where the needle holder held it before (the place the learner chose).
    const held = { ...(sim.grip as { at: number; angle: number }) };
    const f = pakPlek(sim, fsp) as ForcepsPose;
    expect(f, 'plek om te pakken').not.toBeNull();
    hands.forcepsTo(f, 10);
    hands.still(2);
    watch(() => hands.close());
    expect(sim.houder).toBe('beide');
    watch(() => {
      expect(sim.release()).toBe(true);
      hands.still(3);
    });
    expect(sim.houder).toBe('pincet');
    const g = load ?? held;
    watch(() => {
      // Where the needle holder held it, or else the first free place from the swage (in a held edge the jaws pressed in).
      let ok = sim.grasp(g.at, g.angle);
      for (let at = 0.05; !ok && !load && at < 0.95; at += 0.02) ok = sim.grasp(at, g.angle);
      expect(ok, sim.events.slice(-1)[0]?.text).toBe(true);
      hands.still(3);
    });
    expect(sim.houder).toBe('beide');
    watch(() => hands.open(fsp.maxOpening));
    expect(sim.houder).toBe('naaldvoerder');
    return jumps;
  }

  it('L11 de kring in het weefsel en erboven: bij elke overgang verspringt de naald minder dan 1e-9 mm en graden', () => {
    const inn = bitten();
    expect(inn.sim.inTissue).toBe(true);
    for (const j of kring(inn)) expect(j).toBeLessThan(1e-9);
    const air = attempt();
    expect(air.sim.inTissue).toBe(false);
    for (const j of kring(air, { at: 0.6, angle: 80 })) expect(j).toBeLessThan(1e-9);
    // Out of the tissue, G from the forceps is loading: it is the load for the next needles, and a hand-over.
    expect(air.sim.gripPref).toEqual({ at: 0.6, angle: 80 });
    expect(air.sim.overgegeven).toBe(1);
    // Without the forceps, G in the air stays refused (kleine keuze 22).
    const bare = attempt();
    expect(bare.sim.release()).toBe(false);
    expect(bare.sim.houder).toBe('naaldvoerder');
  }, 60_000);

  it('L11 met alleen het pincet volgt de naald het pincet star; het wiel voert hem langs zijn boog, zonder de gaten te belasten', () => {
    const s = bitten();
    vang(s);
    s.sim.release();
    s.hands.still(2);
    expect(s.sim.houder).toBe('pincet');
    // The forceps moves 1 mm along x: the needle goes with it, unturned.
    const before = s.sim.pose();
    s.hands.forcepsTo({ p: [s.hands.f.p[0] + 1, s.hands.f.p[1], s.hands.f.p[2]] }, 20);
    const after = s.sim.pose();
    expect(after.c[0] - before.c[0]).toBeCloseTo(1, 9);
    expect(after.theta).toBeCloseTo(before.theta, 9);
    s.hands.forcepsTo({ p: [s.hands.f.p[0] - 1, s.hands.f.p[1], s.hands.f.p[2]] }, 20);
    // The wheel turns it out along its arc; the holes are loaded as by the needle holder turning it about its centre.
    const peak = (sim: OrSim, run: () => void) => {
      let m = 0;
      while (sim.phase !== 'doorhalen') {
        run();
        if (sim.force.kind === 'compressie') m = Math.max(m, sim.force.tissue);
        if (sim.t > 30) break;
      }
      return m;
    };
    const inForceps = peak(s.sim, () => s.hands.frame(FRAME, 1));
    expect(s.sim.phase).toBe('doorhalen');
    expect(s.sim.houder).toBe('pincet');
    const ref = bitten();
    const c = ref.sim.pose();
    let th = c.theta;
    const byHolder = peak(ref.sim, () => {
      th += 1;
      ref.sim.update(FRAME, c.c, th, 0, 0, ref.hands.f);
    });
    expect(Math.abs(inForceps - byHolder)).toBeLessThan(0.02);
  }, 60_000);

  it('L11 in een vastgehouden rand (11.2b): de kring lukt ook als de rand aan de naald hangt', () => {
    // The bite made in the edge held at 30°, the forceps lets go (the edge hangs on the needle), then the kring.
    const s = attempt();
    const { sim, fsp, hands } = s;
    // Grasp the edge of side A at x = 2, 1 mm into the tissue, lift and tilt it 30° along the hinge.
    const side = -1;
    const p0: Vec3 = [2, 0, side];
    const up = (p: Vec3, open: number): ForcepsPose => ({ p, yaw: 90, pitch: 90, turn: 0, open });
    hands.forcepsTo(up([2, 2, side], fsp.maxOpening), 12);
    hands.forcepsTo(up(p0, fsp.maxOpening), 6);
    hands.close();
    expect(sim.greep?.zijde).toBe('A');
    const hinge = (th: number): ForcepsPose => {
      const phi = (side * th * Math.PI) / 180;
      const h: Vec3 = [p0[0], 0, p0[2] + side * 3];
      const dy = p0[1] - h[1];
      const dz = p0[2] - h[2];
      return { p: [p0[0], h[1] + dy * Math.cos(phi) - dz * Math.sin(phi), h[2] + dy * Math.sin(phi) + dz * Math.cos(phi)], yaw: 90, pitch: 90 - th, turn: 0, open: 0 };
    };
    for (let i = 1; i <= 60; i++) {
      hands.f = hinge((30 * i) / 60);
      hands.frame();
    }
    // A bite with the needle holder entering the held edge near the forceps, turned until the tip is out.
    const R = sim.p.needleRadius;
    const hgt = R - 2;
    const sDeg = (Math.asin(hgt / R) * 180) / Math.PI;
    const c: Vec3 = [0.7, hgt + 0.6, -2.3 + R * Math.cos((sDeg * Math.PI) / 180)];
    for (let i = 0; i <= 40; i++) sim.update(FRAME, [c[0], c[1] + 10 - (10 * i) / 40, c[2]], 180 + sDeg - 8, 0, 0, hands.f);
    let th = 180 + sDeg - 8;
    for (let i = 0; i < 260 && !sim.current?.exit; i++) {
      th += 0.5;
      sim.update(FRAME, c, th, 0, 0, hands.f);
    }
    expect(sim.inTissue, 'de naald zit in de rand').toBe(true);
    hands.hand = sim.pose();
    hands.open(fsp.maxOpening);
    expect(sim.greep).toBeNull();
    expect(sim.wond?.vast, 'de rand hangt aan de naald').toBe('A');
    const jumps = kring(s);
    for (const j of jumps) expect(j).toBeLessThan(1e-9);
  }, 120_000);
});

describe('Ronde 10.2 L12: vallen', () => {
  it('L12 de goede volgorde: nul keer vallen, en de steek komt af', () => {
    const s = bitten();
    vang(s);
    s.sim.release();
    s.hands.still(2);
    uitdraaien(s);
    expect(s.sim.grasp(0.5, 90)).toBe(true);
    s.hands.still(2);
    s.hands.open(s.fsp.maxOpening);
    expect(s.sim.houder).toBe('naaldvoerder');
    expect(s.sim.pullThrough()).toBe(true);
    expect(s.sim.gevallen).toBe(0);
    expect(s.sim.stitches.length).toBe(1);
  }, 60_000);

  it('L12 drie verkeerde volgordes: elk precies één keer vallen, de stand vóór en na gelijk, de steek gaat door', () => {
    const check = (s: Setup, act: () => void, name: string) => {
      const current = s.sim.current;
      const phase = s.sim.phase;
      const before = s.sim.pose();
      act();
      expect(s.sim.gevallen, `${name}: ${s.sim.houder} ${s.sim.phase} ${s.sim.done} ${s.sim.events.slice(-3).map((e) => e.text.slice(0, 70)).join(' | ')}`).toBe(1);
      // Back in the needle holder where it fell; with nothing moving the needle before, that is where it was.
      expect(jump(s.sim.valPlek as NeedlePose, s.sim.pose()), `${name}: ${s.sim.events.slice(-4).map((e) => `${e.t} ${e.text.slice(0, 60)}`).join(' | ')}`).toBeLessThan(1e-9);
      if (name !== 'glippen in de lucht') expect(jump(before, s.sim.pose()), name).toBeLessThan(1e-9);
      // And it stays there: the hand follows it.
      const after = s.sim.pose();
      s.hands.still(5);
      expect(jump(after, s.sim.pose()), name).toBeLessThan(1e-9);
      expect(s.sim.current, name).toBe(current);
      expect(s.sim.phase, name).toBe(phase);
      expect(s.sim.houder, name).toBe('naaldvoerder');
      expect(s.sim.events.some((e) => e.kind === 'fout' && /De naald valt: .*één fout/.test(e.text)), name).toBe(true);
      expect(s.sim.metrics().find((m) => m.id === 'fouten')?.note, name).toMatch(/naald gevallen 1/);
      // The stitch goes on: pulled through with the spacebar it is a stitch.
      expect(s.sim.pullThrough(), name).toBe(true);
      expect(s.sim.stitches.length, name).toBe(1);
    };
    // Opening the forceps before the needle holder has the needle.
    const a = bitten();
    vang(a);
    a.sim.release();
    a.hands.still(2);
    uitdraaien(a);
    check(a, () => a.hands.open(a.fsp.maxOpening), 'open vóór G');
    // Slipping in the air: the forceps alone pulls the thread too hard.
    const b = bitten();
    vang(b);
    b.sim.release();
    b.hands.still(2);
    uitdraaien(b);
    check(b, () => {
      const f0 = b.hands.f.p;
      for (let i = 1; i <= 30 && b.sim.gevallen === 0; i++) {
        b.hands.f = { ...b.hands.f, p: [f0[0], f0[1] + 0.2 * i, f0[2] + 8 * i] };
        b.hands.frame(FRAME);
      }
      expect(b.sim.naaldGeglipt).toBe(1);
    }, 'glippen in de lucht');
    // Opening the forceps after the needle holder let go in the pulling phase.
    const c = bitten();
    vang(c);
    c.sim.release();
    c.hands.still(2);
    uitdraaien(c);
    expect(c.sim.grasp(0.5, 90)).toBe(true);
    c.hands.still(2);
    expect(c.sim.houder).toBe('beide');
    expect(c.sim.phase).toBe('doorhalen');
    expect(c.sim.release()).toBe(true);
    c.hands.still(2);
    check(c, () => c.hands.open(c.fsp.maxOpening), 'open na G in de doorhaalfase');
  }, 120_000);

  it('L12 in het weefsel opent het pincet zonder vallen: de naald blijft staan', () => {
    const s = bitten();
    vang(s);
    s.sim.release();
    s.hands.still(2);
    const before = s.sim.pose();
    s.hands.open(s.fsp.maxOpening);
    expect(s.sim.houder).toBe('niemand');
    expect(s.sim.inTissue).toBe(true);
    expect(s.sim.gevallen).toBe(0);
    expect(jump(before, s.sim.pose())).toBeLessThan(1e-9);
  }, 60_000);
});

describe('Ronde 10.2 L13: de dubbele greep, per vaste stap', () => {
  it('L13 zonder verschil is alles bitgelijk aan de naaldvoerder alleen', () => {
    const run = (catchIt: boolean) => {
      const s = bitten();
      const f = pakPlek(s.sim, s.fsp) as ForcepsPose;
      s.hands.forcepsTo(f, 10);
      s.hands.still(2);
      if (catchIt) s.hands.close();
      else for (let i = 0; i < Math.ceil(s.fsp.maxOpening / OPEN_STEP) + 2; i++) s.hands.frame();
      s.hands.still(30);
      return s.sim;
    };
    const alone = run(false);
    const both = run(true);
    expect(both.houder).toBe('beide');
    expect(alone.houder).toBe('naaldvoerder');
    expect(both.pose()).toEqual(alone.pose());
    expect(both.holes).toEqual(alone.holes);
    expect(both.force).toEqual(alone.force);
    expect(both.loadPeaks).toEqual(alone.loadPeaks);
    expect(JSON.stringify(both.current)).toBe(JSON.stringify(alone.current));
    expect(both.dubbel?.pincet).toBe(0);
  }, 60_000);

  it('L13 de verdeling klopt met de formule voor 0, 1 en 2 gaten; met meer gaten verschuift de naald minder', () => {
    const shifted = (s: Setup) => {
      vang(s);
      expect(s.sim.houder).toBe('beide');
      const hand = s.hands.hand;
      s.hands.forcepsTo({ p: [s.hands.f.p[0] + 0.3, s.hands.f.p[1], s.hands.f.p[2]] }, 6);
      s.hands.still(2);
      const d = s.sim.dubbel;
      expect(d).not.toBeNull();
      const spec = s.fsp;
      const v = verdeelGreep(d?.delta as Vec3, spec.kHolder, spec.kForceps, d?.kw as number);
      for (let i = 0; i < 3; i++) expect(Math.abs((d?.x[i] as number) - (v.x[i] as number))).toBeLessThan(1e-9);
      expect(Math.abs((d?.pincet as number) - v.pincet)).toBeLessThan(1e-9);
      // The needle stands x from where the needle holder puts it.
      const c = s.sim.pose().c;
      for (let i = 0; i < 3; i++) expect(Math.abs((c[i] as number) - (hand.c[i] as number) - (d?.x[i] as number))).toBeLessThan(1e-9);
      // The difference is the forceps' shift.
      expect(Math.abs(Math.hypot(...(d?.delta as Vec3)) - 0.3)).toBeLessThan(1e-6);
      return d as NonNullable<OrSim['dubbel']>;
    };
    const air = shifted(attempt());
    expect(air.gaten).toBe(0);
    expect(air.kw).toBe(0);
    const one = attempt();
    for (let i = 1; i <= 40; i++) one.sim.update(FRAME, [one.b.c[0], one.b.c[1] + 10 - (10 * i) / 40, one.b.c[2]], one.b.phiE - 8, 0, 0, one.hands.f);
    driveIdeal(one.sim, { c: one.b.c, yaw: 0, roll: 0 }, one.b.phiE - 8, one.b.phiE + 25, FRAME);
    one.hands.hand = one.sim.pose();
    expect(one.sim.phase).toBe('in');
    const d1 = shifted(one);
    expect(d1.gaten).toBe(1);
    expect(d1.kw).toBeGreaterThan(0);
    const d2 = shifted(bitten());
    expect(d2.gaten).toBe(2);
    expect(d2.kw).toBeGreaterThan(d1.kw);
    const n = (x: Vec3) => Math.hypot(...x);
    expect(n(d1.x)).toBeLessThan(n(air.x));
    expect(n(d2.x)).toBeLessThan(n(d1.x));
    // The force grows with the difference.
    expect(d2.pincet).toBeGreaterThan(0);
  }, 120_000);

  /** Both hold the needle in the tissue (two holes); then the forceps moves away across the wound at 20 mm/s. */
  function pull(o: Parameters<typeof attempt>[1], rate: number | 'reeks', holes: 1 | 2 = 2, speed = 20) {
    const s = holes === 2 ? bitten('pp5_h13_rond', 40, o) : attempt('pp5_h13_rond', o);
    if (holes === 1) {
      for (let i = 1; i <= 40; i++) s.sim.update(FRAME, [s.b.c[0], s.b.c[1] + 10 - (10 * i) / 40, s.b.c[2]], s.b.phiE - 8, 0, 0, s.hands.f);
      driveIdeal(s.sim, { c: s.b.c, yaw: 0, roll: 0 }, s.b.phiE - 8, s.b.phiE + 25, FRAME);
      s.hands.hand = s.sim.pose();
    }
    vang(s);
    expect(s.sim.houder).toBe('beide');
    const n0 = s.sim.events.length;
    const t0 = s.sim.t;
    const p0 = s.hands.f.p;
    let t = 0;
    for (const dt of frames(rate, 0.6)) {
      t += dt;
      s.hands.f = { ...s.hands.f, p: [p0[0] + speed * t, p0[1], p0[2]] };
      s.hands.frame(dt);
    }
    const first = s.sim.events.slice(n0).find((e) => e.kind === 'scheur' || (e.kind === 'pincet' && /glipt/.test(e.text)));
    return { s, first, t0 };
  }

  /** The fixed step a moment falls in (steps count from the start of the task, 1/120 s by the register). */
  const stepOf = (sim: OrSim, t: number) => Math.floor((t - sim.tStart) * 120 + 1e-9);

  it('L13 tegenlezing T3: glippen ligt binnen de stap, en van een scheur en glippen in dezelfde stap houdt elk zijn eigen moment', () => {
    // The slip falls on its own moment within a step, not at a step end.
    const glip = pull({ forceps: { needleHold: 0.5 } }, 60);
    const at = (glip.first?.t as number) - glip.s.sim.tStart;
    expect(Math.abs(at * 120 - Math.round(at * 120)), 'niet op een stapgrens').toBeGreaterThan(1e-6);
    // Both limits passed in one step (one hole, a soft needle holder hand, hold force 4,75 N, 80 mm/s).
    const both = pull({ forceps: { needleHold: 4.75, kHolder: 0.5 } }, 60, 1, 80);
    const ev = both.s.sim.events;
    const tear = ev.find((e) => e.kind === 'scheur');
    const slip = ev.find((e) => e.kind === 'pincet' && /glipt/.test(e.text));
    expect(tear, 'een scheur').toBeTruthy();
    expect(slip, 'en later glippen').toBeTruthy();
    expect((tear as { t: number }).t).toBeLessThan((slip as { t: number }).t);
    // Review R10.2 (B1): the slip has its own moment, also in the step of the tear; not earlier than the step of the tear.
    expect(stepOf(both.s.sim, (slip as { t: number }).t)).toBeGreaterThanOrEqual(stepOf(both.s.sim, (tear as { t: number }).t));
  }, 60_000);

  it('L13 tegenlezing T1: de stijfheid van de gaten is die van de fysica: wat het paneel de gaten laat dragen, dragen ze, in x, y en z', () => {
    for (const dir of [[1, 0, 0], [0, 1, 0], [0, 0, 1]] as Vec3[]) {
      const s = bitten();
      vang(s);
      // The holes may already be dragged a little by the bite: what the difference adds is compared, per hole as a vector.
      const vec = () => s.sim.deform.drags.map((q) => { const n = Math.hypot(...q.d) || 1; return [q.f * q.d[0] / n, q.f * q.d[1] / n, q.f * q.d[2] / n] as Vec3; });
      const was = vec();
      const p0 = s.hands.f.p;
      s.hands.forcepsTo({ p: [p0[0] + 0.3 * dir[0], p0[1] + 0.3 * dir[1], p0[2] + 0.3 * dir[2]] }, 6);
      s.hands.still(2);
      const d = s.sim.dubbel as NonNullable<OrSim['dubbel']>;
      const holes = s.sim.deform.drags.reduce((a, x) => a + x.f, 0);
      expect(d.gaten, `${dir}`).toBe(2);
      expect(Math.abs(d.weefsel - holes), `${dir}: paneel = gaten`).toBeLessThan(1e-12);
      // Along the difference the springs balance: kw·|x| is the holes' load in that direction (the rest is across it).
      const xn = Math.hypot(...d.x);
      const now = vec();
      expect(now.length, `${dir}`).toBe(was.length);
      const along = now.reduce((a, v, i) => a + dot([v[0] - (was[i] as Vec3)[0], v[1] - (was[i] as Vec3)[1], v[2] - (was[i] as Vec3)[2]], d.x) / xn, 0);
      expect(Math.abs(d.kw * xn - along) / along, `${dir}: kw·|x| tegen de gaten langs het verschil (${d.kw * xn} tegen ${along})`).toBeLessThan(0.05);
    }
  }, 120_000);

  it('L13 binnen het bereik: eerst glippen (houdkracht 0,5 N) of eerst scheuren (zachte hand aan de naaldvoerder, houdkracht 5 N)', () => {
    const glip = pull({ forceps: { needleHold: 0.5 } }, 60);
    expect(glip.first?.kind).toBe('pincet');
    expect(glip.first?.text).toMatch(/glipt uit het pincet \(0,50 N; houdkracht 0,5 N, een modelgrens zonder bron\)/);
    expect(glip.s.sim.houder).toBe('naaldvoerder');
    expect(glip.s.sim.gevallen).toBe(0);
    const tear = pull({ forceps: { needleHold: 5, kHolder: 0.5 } }, 60, 1);
    expect(tear.first?.kind).toBe('scheur');
  }, 60_000);

  it('L13 dezelfde beweging geeft bij 10, 30, 60, 120 en 1000 beelden per seconde en een onregelmatige reeks dezelfde eerste gebeurtenis op hetzelfde moment', () => {
    const ref = pull({}, 60);
    expect(ref.first, 'er gebeurt iets').toBeTruthy();
    for (const rate of [...RATES, 'reeks'] as const) {
      const r = pull({}, rate);
      expect(r.first?.kind, `${rate}`).toBe(ref.first?.kind);
      expect(r.first?.text, `${rate}`).toBe(ref.first?.text);
      // The moment agrees to the rounding of the way within a step (round 11 measures the same way, 1e-6).
      expect(Math.abs((r.first?.t as number) - (ref.first?.t as number)), `${rate}`).toBeLessThan(1e-9);
    }
  }, 180_000);
});

describe('Ronde 10.2 L14: het pincet houdt minder stevig vast', () => {
  function pulled(rate: number | 'reeks', speed: number, span: number) {
    const s = bitten();
    vang(s);
    s.sim.release();
    s.hands.still(2);
    uitdraaien(s);
    expect(s.sim.houder).toBe('pincet');
    const p0 = s.hands.f.p;
    let t = 0;
    for (const dt of frames(rate, span)) {
      t += dt;
      s.hands.f = { ...s.hands.f, p: [p0[0], p0[1] + 0.02 * speed * t, p0[2] + speed * t] };
      s.hands.frame(dt);
      if (s.sim.stitches.length || s.sim.naaldGeglipt) break;
    }
    return s.sim;
  }

  it('L14 hard aan de draad trekken: glippen bij de houdkracht, bij vijf beeldsnelheden op dezelfde doorgetrokken lengte; rustig trekken: de steek komt af', () => {
    const ref = pulled(60, 300, 0.5);
    expect(ref.naaldGeglipt).toBe(1);
    const hold = forcepsGrasp().needleHold;
    const msg = ref.events.find((e) => e.kind === 'pincet' && /glipt/.test(e.text))?.text ?? '';
    expect(msg).toMatch(new RegExp(`\\(${hold.toFixed(2).replace('.', ',')} N; houdkracht ${hold.toFixed(1).replace('.', ',')} N, een modelgrens zonder bron\\): de draad trekt harder`));
    expect(ref.glipLengte).toBeGreaterThan(0);
    for (const rate of RATES) {
      const r = pulled(rate, 300, 0.5);
      expect(r.naaldGeglipt, `${rate}`).toBe(1);
      expect(Math.abs((r.glipLengte as number) - (ref.glipLengte as number)), `${rate}`).toBeLessThan(0.05);
    }
    const calm = pulled(60, 15, 3);
    expect(calm.naaldGeglipt).toBe(0);
    expect(calm.stitches.length).toBe(1);
  }, 180_000);

  it('L14 in het weefsel blijft een geglipte naald staan (mechanisme, met een lage houdkracht)', () => {
    const s = bitten('pp5_h13_rond', 40, { forceps: { needleHold: 0.05 } });
    vang(s);
    s.sim.release();
    s.hands.still(2);
    s.hands.wheel(60, () => s.sim.naaldGeglipt > 0);
    expect(s.sim.naaldGeglipt).toBe(1);
    expect(s.sim.inTissue).toBe(true);
    expect(s.sim.houder).toBe('niemand');
    expect(s.sim.gevallen).toBe(0);
    expect(s.sim.events.find((e) => /glipt/.test(e.text))?.text).toMatch(/het weefsel houdt de naald harder vast dan het pincet.*blijft in het weefsel staan/);
  }, 60_000);
});

describe('Ronde 10.2 L15: na de steek', () => {
  it('L15 klaar met de naald in de naaldvoerder: de laatste lading geldt voor de nieuwe naald', () => {
    const s = bitten('pp5_h13_rond', 40, { stitches: 2 });
    vang(s);
    s.sim.release();
    s.hands.still(2);
    uitdraaien(s);
    expect(s.sim.grasp(0.6, 80)).toBe(true);
    s.hands.still(2);
    s.hands.open(s.fsp.maxOpening);
    expect(s.sim.pullThrough()).toBe(true);
    expect(s.sim.grip).toEqual({ at: 0.6, angle: 80 });
    expect(s.sim.opvang[0]).toMatchObject({ opgevangen: true, overgegeven: 1, overgeslagen: false });
    expect(s.sim.spaties).toBe(1);
  }, 60_000);

  it('L15 klaar met de naald nog in het pincet: de simulatie laadt en de debrief zegt dat het overgeven is overgeslagen', () => {
    const s = bitten('pp5_h13_rond', 40, { stitches: 2 });
    const pref = s.sim.gripPref;
    vang(s);
    s.sim.release();
    s.hands.still(2);
    uitdraaien(s);
    expect(s.sim.pullThrough()).toBe(true);
    expect(s.sim.overgeslagen).toBe(1);
    expect(s.sim.houder).toBe('naaldvoerder');
    expect(s.sim.grip).toEqual({ at: pref?.at, angle: pref?.angle });
    const m = s.sim.metrics();
    expect(m.find((x) => x.id === 'opvang_overgeslagen')?.value).toBe(1);
    expect(m.find((x) => x.id === 'opvang_per_steek')?.note).toMatch(/steek 1: opgevangen \d+,\d mm achter de punt.*overgeven overgeslagen/);
    expect(m.find((x) => x.id === 'opvang_spatie')?.value).toBe(1);
    // The forceps, still closed, does not grasp the fresh needle or count a new closure.
    const closures = s.sim.forcepsClosures;
    s.hands.still(10);
    expect(s.sim.forcepsClosures).toBe(closures);
  }, 60_000);
});

describe('Ronde 10.2 L16: naspelen, debrief en labels', () => {
  /** One attempt with catching, the double grip, slipping, falling and handing over. */
  function full() {
    const s = bitten('pp5_h13_rond', 40, { stitches: 2 });
    const { sim, fsp, hands } = s;
    vang(s);
    // The double grip until it slips.
    const p0 = hands.f.p;
    for (let i = 1; i <= 60 && sim.houder === 'beide'; i++) {
      hands.f = { ...hands.f, p: [p0[0] + 0.4 * i, p0[1], p0[2]] };
      hands.frame();
    }
    expect(sim.naaldGeglipt).toBe(1);
    hands.open(fsp.maxOpening);
    // Catch again, let go, turn out, open: it falls.
    vang(s);
    sim.release();
    hands.still(2);
    uitdraaien(s);
    hands.open(fsp.maxOpening);
    expect(sim.gevallen).toBe(1);
    // Catch in the air, hand over.
    vang(s);
    sim.release();
    hands.still(2);
    sim.grasp(0.55, 90);
    hands.still(2);
    hands.open(fsp.maxOpening);
    expect(sim.overgegeven).toBe(1);
    expect(sim.pullThrough()).toBe(true);
    // On the next needle the forceps catches it in the air.
    vang(s);
    expect(sim.houder).toBe('beide');
    return s;
  }
  const key = (sim: OrSim) => JSON.stringify([sim.stitches, sim.holes, sim.events, sim.metrics(), sim.opvang, sim.houder, sim.poses, sim.forceps, sim.dubbelTijd, sim.tussenPiek]);

  it('L16 naspelen, de export en opnieuw vanaf een steek geven dezelfde toestand, ook wie de naald hield', () => {
    const s = full();
    const a = attemptOf(s.sim);
    expect(key(replayAttempt(a).sim)).toBe(key(s.sim));
    const json = exportAttempt(a);
    expect(json.format).toBe('dsim-or-poses/6');
    expect(json.model).toBe(OK_MODEL);
    expect(json.setup?.forceps).toMatchObject(forcepsGrasp());
    const r = readExport(JSON.stringify(json));
    expect(r.note).toBeNull();
    expect(r.same).toBe(true);
    expect(key(r.attempt.sim)).toBe(key(s.sim));
    // Back to before the first stitch: the needle in the needle holder, the forceps holding nothing, nothing counted.
    expect(s.sim.houder).toBe('beide');
    const back = restoreBefore(a, 0);
    expect(back?.sim.houder).toBe('naaldvoerder');
    expect(back?.sim.pincetNaald).toBeNull();
    expect(back?.sim.opgevangen).toBe(0);
    expect(back?.sim.opvang).toEqual([]);
  }, 180_000);

  it('L16 een export van vóór 10.2 speelt na: de maten uit het register, de melding over het model, en sluiten om de naald pakt nu', () => {
    const file = new URL('./reference/r10-2-voor-opvangen.json', import.meta.url);
    const text = readFileSync(file, 'utf8');
    const old = JSON.parse(text) as { setup: { forceps: Record<string, unknown> }; model: string };
    expect(old.model).toBe('ok-11.4');
    expect(old.setup.forceps.needleHold).toBeUndefined();
    const r = readExport(text);
    expect(r.note).toMatch(/ander model van de OK-fysica \(ok-11\.4; dit is ok-10\.3a\)/); // L24 X1
    expect(r.attempt.sim.opts.forceps).toMatchObject(forcepsGrasp());
    expect(r.same).toBe(false);
    expect(r.attempt.sim.opgevangen).toBe(1);
  }, 60_000);

  it('L16 de debrief noemt per steek wat het pincet deed, uit dezelfde boekhouding als het paneel; het paneel zegt wat niet gemodelleerd is', () => {
    const s = full();
    const m = s.sim.metrics();
    const v = (id: string) => m.find((x) => x.id === id);
    expect(v('opvang_opgevangen')?.value).toBe(s.sim.opgevangen);
    expect(v('opvang_gevallen')?.value).toBe(1);
    expect(v('opvang_geglipt')?.value).toBe(1);
    expect(v('opvang_geglipt')?.note).toMatch(/modelgrens zonder bron/);
    expect(v('opvang_dubbel_kracht')?.value).toBe(s.sim.tussenPiek);
    expect(v('opvang_dubbel_kracht')?.target).toMatch(/modelgrens zonder bron/);
    expect(v('opvang_dubbel_tijd')?.value).toBe(s.sim.dubbelTijd);
    expect(v('opvang_per_steek')?.note).toMatch(/^steek 1: opgevangen \d+,\d mm achter de punt, dubbele greep \d+,\d\d s, grootste kracht tussen de instrumenten \d+,\d\d N, gevallen 1, geglipt 1, overgegeven 1×$/);
    expect(s.sim.opvang[0]?.kracht).toBe(s.sim.tussenPiek);
    expect(PINCET_GRENZEN).toMatch(/modelgrens zonder bron/);
    expect(PINCET_GRENZEN).toMatch(/de naald buigt niet en draait niet in het pincet/);
    expect(PINCET_GRENZEN).toMatch(/In taak MA pakt het pincet de naald nog niet/);
    expect(PINCET_GRENZEN).not.toMatch(/subdoel 10\.2/);
  }, 120_000);
});

describe('Ronde 10.2 L17: een proef voor de dubbele greep', () => {
  it('L17 de tabel van het protocol is wat de simulatie nu geeft (pincet star verschoven, na de uitsteek), en het protocol meet het', () => {
    const doc = new URL('../../../../docs/kalibratie/R10-dubbele-greep.md', import.meta.url);
    expect(existsSync(doc)).toBe(true);
    const text = readFileSync(doc, 'utf8');
    expect(text).toMatch(/verdeelGreep/);
    expect(text).toMatch(/houdkracht/);
    // The row of the protocol: two holes, the forceps 0,25 mm along the wound.
    const row = text.split('\n').find((l) => l.startsWith('| na de uitsteek (2 gaten) | 0,25 |'));
    expect(row, 'de rij staat in het protocol').toBeTruthy();
    const cells = (row as string).split('|').map((c) => c.trim());
    const num = (i: number) => parseFloat((cells[i] as string).replace(',', '.'));
    const s = bitten();
    vang(s);
    s.hands.forcepsTo({ p: [s.hands.f.p[0] + 0.25, s.hands.f.p[1], s.hands.f.p[2]] }, 6);
    s.hands.still(2);
    const d = s.sim.dubbel as NonNullable<OrSim['dubbel']>;
    expect(d.kw.toFixed(2).replace('.', ',')).toBe(cells[3]);
    expect(Math.hypot(...d.x).toFixed(3).replace('.', ',')).toBe(cells[4]);
    expect(d.pincet.toFixed(2).replace('.', ',')).toBe(cells[5]);
    expect(Math.abs(num(7) - d.weefsel)).toBeLessThan(0.006);
  }, 60_000);
});

/**
 * L16: what may change in the earlier OK tests, fixed beforehand (les 17; docs/rondes/ronde-10.md, "De lijst van L16").
 * Base: `main` at 7746f3e (11.3 and 11.4 merged). Every changed line carries `L16 V<n>`; without those lines each file is
 * what it was on the base without the listed lines (`old`, line numbers on the base). `marked` is the hash of the marked lines.
 * V1 the model name ok-11.4 becomes ok-10.2 (ok-10.2.1 after review R10.2); V2 this test file is known to the lists of N5, P7 and Q7; V3 the hashes in those
 * lists that follow from V1, V2, V4 and V5; V4 the new debrief rows (`opvang_*`) and the new numbers of the forceps in the
 * export stay out of the comparisons of 10.1 and 11.2a; V5 closing round the needle grasps it (L4 of 10.1, PINCET_GRENZEN).
 */
const L16_LIST: Record<string, { rows: string[]; old: number[]; hash: string; marked: string }> = {
  'annulus.test.ts': { rows: [], old: [], hash: '8782bee27e9223b0bd6eadbeecb1ca15f185e22fcc1a38f175fb804112ce0827', marked: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' },
  'ronde10-herstel.test.ts': { rows: ['V1'], old: [431], hash: '72a00e8d1b53a6719344c90ccb4477516e50f6c001e27287175d9a084d195af2', marked: 'cbd35fb0362d1ff5d2e98fe87b13ebf4e90ea9fae39b6f45adabf787a4f5b879' }, // L24 X2
  'ronde10-review.test.ts': { rows: ['V1'], old: [876], hash: 'e3d4e6a276554661770796bf1aba01b90c5a883dc5a6e8d1a5136bce4e78cba0', marked: 'e8c8b24c33e0ef769900203a819aa5c63c048323fb554caa89d98264f9b899b1' }, // L24 X2
  'ronde10.test.ts': { rows: ['V4', 'V5'], old: [230, 241, 244, 245, 250, 256, 257, 258, 462], hash: '48d9b6fde79612a944efa45228a944b32a2ee95f348d89d05c975a432cc2da31', marked: 'ab166939b69689791b3067cd91d6678153c38d6a9eb5853e0e26c60330ec6196' }, // L24 X2
  'ronde11-2.test.ts': { rows: ['V1', 'V2', 'V3', 'V4', 'V5'], old: [99, 114, 153, 154, 155, 156, 157, 167, 936, 1068, 1103, 1127], hash: '82f99cd0978c506d9a8101559ebe40c3afed8ab16a88b69b15d341180dd40aa8', marked: '01b9e979bf07c347b1e63c65299c9eaadf55902e5aa9eca96e5fe8ec12f3809d' }, // L24 X2
  'ronde11-2b.test.ts': { rows: ['V1'], old: [1006, 1019], hash: '78fd0e12f9497b6fa22d3928bf90c6e7475b732980067bdac4a06d025a823d9f', marked: '914f6e6791fdc7dae2ca099f6d62537e6c7961b808e6ccb202c10269d4dea824' }, // L24 X2
  'ronde11-3.test.ts': { rows: ['V1', 'V2', 'V3'], old: [394, 395, 396, 397, 398, 399, 400, 410, 435, 436, 440], hash: 'd33b7f96f5fa33b72f78dce64674b45f7899430e5cb927e7680b4ff2068dea46', marked: '0d31ddf27f9995f6c8afa8f6a2d6586517bcd45f069addc4c0d3eafb84d2647b' }, // L24 X2
  'ronde11-4.test.ts': { rows: ['V1'], old: [237, 238, 537, 946, 947, 950], hash: 'f0137795daaeff936da5c8fc839617c6b263ba6a9682a7b0fbcac038172bc0f9', marked: '2615fa8a12f58331df2e97d293e67f0a7e1c314099a6fe0467dd404b675035e3' }, // L24 X2
  'ronde11-review.test.ts': { rows: ['V1'], old: [723, 725], hash: 'c460f1836f7c951f479d4291065058b6d89f3370ab529055fe8e9acc683e5bba', marked: 'eaf995fae2e7dfc2995556336a985aa802755a51864e7ead66df3757b5ec841b' }, // L24 X2
  'ronde11.test.ts': { rows: ['V1', 'V2', 'V3'], old: [360, 361, 362, 367, 692, 700, 718], hash: 'e8db7adc62e10c42d946fd0b70c38c10d1278b241f16b075e956ab0364ad510b', marked: '50b5ec7eb033352051f3b787fcb1717fed308d5a0182ae07e596647473caacbd' }, // L24 X2
  'ronde7.test.ts': { rows: [], old: [], hash: '51a7274cd98f5800ad2b631093dccfe31ee01322ac16d1c65f8910c056feaaab', marked: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' },
  'ronde8b.test.ts': { rows: [], old: [], hash: '15a0a7715d087cb32d5239e5a660c2c1a7efc1cf15d8209b35e8606b446ee4df', marked: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' },
  'ronde9.test.ts': { rows: [], old: [], hash: '75c825630d0729670d84d73a1b1c732937d90d5db1041bcb308b946cd77dba8a', marked: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' },
  'sim.test.ts': { rows: [], old: [], hash: 'dc23cb02a6e7c75f0cf66c5253dc381c33caf56e2f86d6e7e7c6e9391e9259e1', marked: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' },
};

describe('Ronde 10.2 L16: de lijst van wat mag veranderen', () => {
  it('L16 lijst: buiten de gemerkte regels zijn de testbestanden van de OK zoals op de basis', () => {
    const dir = new URL('./', import.meta.url);
    const files = readdirSync(dir).filter((f) => f.endsWith('.test.ts') && f !== 'ronde10-2.test.ts' && f !== 'ronde10-3.test.ts'); // L24 X2
    expect(files.sort()).toEqual(Object.keys(L16_LIST).sort());
    for (const f of files) {
      const lines = readFileSync(new URL(f, dir), 'utf8').split('\n');
      const marked = lines.filter((l) => /L16 V\d+/.test(l));
      const rows = [...new Set(marked.map((l) => (l.match(/L16 (V\d+)/) as RegExpMatchArray)[1] as string))].sort();
      const entry = L16_LIST[f] as { rows: string[]; hash: string; marked: string };
      expect(rows, f).toEqual([...entry.rows].sort());
      const rest = lines.filter((l) => !/L16 V\d+/.test(l)).join('\n');
      expect(createHash('sha256').update(rest).digest('hex'), f).toBe(entry.hash);
      expect(createHash('sha256').update(marked.join('\n')).digest('hex'), `${f}: gemerkte regels`).toBe(entry.marked);
    }
  });
});

describe('Ronde 10.2: tegenlezing', () => {
  it('T2 het wiel draait de naald in het pincet alleen na de uitsteek: met alleen het pincet kun je geen steek zetten door te draaien', () => {
    const s = attempt();
    vang(s);
    s.sim.release();
    s.hands.still(2);
    expect(s.sim.houder).toBe('pincet');
    // The forceps lowered so that the needle's centre is over the textbook bite, then the wheel.
    const c = s.sim.pose().c;
    s.hands.forcepsTo({ p: [s.hands.f.p[0] + s.b.c[0] - c[0], s.hands.f.p[1] + s.b.c[1] - c[1], s.hands.f.p[2] + s.b.c[2] - c[2]] }, 30);
    const theta = s.sim.pose().theta;
    s.hands.wheel(400);
    expect(Math.abs(s.sim.pose().theta - theta)).toBeLessThan(1e-9);
    expect(s.sim.events.filter((e) => /alleen na de uitsteek/.test(e.text)).length).toBe(1);
    s.sim.pullThrough();
    expect(s.sim.stitches.length).toBe(0);
  }, 60_000);

  it('T5 (les 11): een houdkracht, handstijfheid of puntdeel van nul of minder geeft een fout bij de start, met het id; een export met zo een waarde wordt geweigerd', () => {
    const bad: [Partial<ForcepsSpec>, RegExp][] = [
      [{ kHolder: 0 }, /naaldvoerder\.handstijfheid_n_mm/],
      [{ kForceps: -1 }, /pincet\.handstijfheid_n_mm/],
      [{ needleHold: 0 }, /pincet\.houdkracht_naald_n/],
      [{ crossShare: 0 }, /pincet\.kruis_deel/],
      [{ crossShare: 1.5 }, /pincet\.kruis_deel/],
      [{ needleHold: Number.NaN }, /pincet\.houdkracht_naald_n/],
    ];
    for (const [f, id] of bad) expect(() => attempt('pp5_h13_rond', { forceps: f }), JSON.stringify(f)).toThrow(id);
    const good = attempt();
    const json = exportAttempt(attemptOf(good.sim));
    const broken = { ...json, setup: { ...json.setup, forceps: { ...json.setup?.forceps, kHolder: 0 } } };
    expect(() => readExport(JSON.stringify(broken))).toThrow(/kan niet worden nagespeeld/);
  });

  it('T6 loslaten met een verschil tussen de handen: geen sprong, en daarna volgt de naald het pincet', () => {
    const s = bitten();
    vang(s);
    const p0 = s.hands.f.p;
    s.hands.forcepsTo({ p: [p0[0] + 0.3, p0[1], p0[2]] }, 6);
    s.hands.still(2);
    expect(Math.hypot(...((s.sim.dubbel as NonNullable<OrSim['dubbel']>).x))).toBeGreaterThan(0.01);
    const before = s.sim.pose();
    expect(s.sim.release()).toBe(true);
    s.hands.still(2);
    expect(jump(before, s.sim.pose())).toBeLessThan(1e-9);
    s.hands.forcepsTo({ p: [s.hands.f.p[0] + 0.5, s.hands.f.p[1], s.hands.f.p[2]] }, 10);
    expect(s.sim.pose().c[0] - before.c[0]).toBeCloseTo(0.5, 9);
  }, 60_000);

  it('T7 na vallen: geladen zoals je laatst laadde, niet de standaardlading', () => {
    const s = attempt();
    expect(s.sim.grasp(0.45, 85)).toBe(true);
    for (let i = 1; i <= 40; i++) s.sim.update(FRAME, [s.b.c[0], s.b.c[1] + 10 - (10 * i) / 40, s.b.c[2]], s.b.phiE - 8, 0, 0, s.hands.f);
    driveIdeal(s.sim, { c: s.b.c, yaw: 0, roll: 0 }, s.b.phiE - 8, s.b.phiX + 40, FRAME);
    s.hands.hand = s.sim.pose();
    vang(s);
    s.sim.release();
    s.hands.still(2);
    uitdraaien(s);
    s.hands.open(s.fsp.maxOpening);
    expect(s.sim.gevallen).toBe(1);
    expect(s.sim.grip).toMatchObject({ at: 0.45, angle: 85 });
    expect(s.sim.events.find((e) => /De naald valt/.test(e.text))?.text).toMatch(/45 % van de draad naar de punt, 85°/);
  }, 60_000);
});

/** Review R10.2 (issue #124, B1–B8): the reviewer's probes, each red on ok-10.2. */
describe('Review R10.2', () => {
  const STEP = 1 / 120;
  /** One frame in which the hands move by these distances (mm) along the wound, or along `v` and `f`. */
  function stap(s: Setup, v: number | Vec3, f: number | Vec3, dt = STEP, turn = 0) {
    const h = s.hands;
    const vec = (x: number | Vec3): Vec3 => (typeof x === 'number' ? [x, 0, 0] : x);
    const plus = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
    h.hand = { ...h.hand, c: plus(h.hand.c, vec(v)) };
    h.f = { ...h.f, p: plus(h.f.p, vec(f)) };
    h.frame(dt, turn);
  }
  const glipt = (e: { kind: string; text: string }) => e.kind === 'pincet' && /glipt/.test(e.text);
  const alleenPincet = (s: Setup) => {
    vang(s);
    s.sim.release();
    s.hands.still(2);
    return s;
  };
  const beide = (s: Setup) => {
    vang(s);
    return s;
  };
  /** The same motion in one step or in n steps: which limits, and where on the way (0 to 1). */
  function grenzen(s: Setup, v: Vec3, f: Vec3, n: number) {
    const part = (x: Vec3): Vec3 => [x[0] / n, x[1] / n, x[2] / n];
    const t0 = s.sim.t;
    const n0 = s.sim.events.length;
    for (let i = 0; i < n; i++) stap(s, s.sim.grip ? part(v) : 0, part(f));
    return s.sim.events.slice(n0).filter((e) => e.kind === 'scheur' || glipt(e)).map((e) => ({ kind: e.kind, a: (e.t - t0) / STEP / n }));
  }

  it('B1 de naaldvoerder beweegt: in één grote stap glipt het pincet waar het in kleine stappen glipt, en scheurt het gat pas daarna', () => {
    for (const hold of [2, 0.5]) {
      const mk = () => beide(bitten('pp5_h13_rond', 40, { forceps: { needleHold: hold } }));
      const big = grenzen(mk(), [3, 0, 0], [0, 0, 0], 1);
      const small = grenzen(mk(), [3, 0, 0], [0, 0, 0], 300);
      expect(big.map((e) => e.kind), `${hold} N`).toEqual(['pincet', ...big.slice(1).map(() => 'scheur')]);
      expect(big.length, `${hold} N: en daarna een scheur`).toBeGreaterThan(1);
      expect(small.map((e) => e.kind), `${hold} N`).toEqual(big.map((e) => e.kind));
      big.forEach((e, i) => expect(Math.abs(e.a - (small[i] as { a: number }).a) * 3, `${hold} N, ${i}`).toBeLessThan(0.02));
    }
  }, 120_000);

  it('B1 rond de omslag van de houdkracht (2,32 en 2,33 N) en voor willekeurige bewegingen van beide handen: één stap is gelijk aan 150 kleine', () => {
    let seed = 7;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const vec = (m: number): Vec3 => [(rnd() - 0.5) * 2 * m, rnd() * 0.5 * m, (rnd() - 0.5) * 2 * m];
    const zacht = { p: { tearForce: 1.6, lateralK: 2.5 } };
    const nul: Vec3 = [0, 0, 0];
    const cases: [string, () => Setup, Vec3, Vec3][] = [
      ['2,32 N', () => beide(bitten('pp5_h13_rond', 40, { forceps: { needleHold: 2.32 } })), [3, 0, 0], nul],
      ['2,33 N', () => beide(bitten('pp5_h13_rond', 40, { forceps: { needleHold: 2.33 } })), [3, 0, 0], nul],
    ];
    for (let i = 0; i < 6; i++) {
      cases.push([`beide ${i}`, () => beide(bitten()), vec(3), vec(3)]);
      cases.push([`beide, zwak weefsel ${i}`, () => beide(bitten('pp5_h13_rond', 40, zacht)), vec(3), vec(3)]);
      cases.push([`pincet, zwak weefsel ${i}`, () => alleenPincet(bitten('pp5_h13_rond', 40, zacht)), nul, vec(3)]);
    }
    let events = 0;
    for (const [name, mk, v, f] of cases) {
      const a = mk();
      const b = mk();
      // Holes that tear in one step are one tear (rule N13 of 11.1): tears less than 0,006 of the way apart count as one here.
      const samen = (es: { kind: string; a: number }[]) => es.filter((e, i) => !(e.kind === 'scheur' && es[i - 1]?.kind === 'scheur' && e.a - (es[i - 1] as { a: number }).a < 0.006));
      const big = samen(grenzen(a, v, f, 1));
      const small = samen(grenzen(b, v, f, 150));
      expect(big.map((e) => e.kind), name).toEqual(small.map((e) => e.kind));
      big.forEach((e, i) => expect(Math.abs(e.a - (small[i] as { a: number }).a), `${name}, ${i}`).toBeLessThan(0.02));
      expect(a.sim.houder, name).toBe(b.sim.houder);
      expect(Math.hypot(...a.sim.c.map((x, i) => x - (b.sim.c[i] as number))), name).toBeLessThan(0.03);
      events += big.length;
    }
    expect(events, 'er zijn grenzen gehaald').toBeGreaterThan(20);
  }, 240_000);

  it('B2 met alleen het pincet stopt een geglipte naald waar hij glipte: één glip bij de houdkracht, geen scheur, geen val, hoe groot de stap ook is', () => {
    const stop = (d: number, n: number) => {
      const s = alleenPincet(bitten());
      const x0 = s.sim.c[0];
      for (let i = 0; i < n; i++) stap(s, 0, d / n);
      s.hands.still(2);
      expect(s.sim.tears, `${d}`).toBe(0);
      expect(s.sim.gevallen, `${d}`).toBe(0);
      return { s, x: s.sim.c[0] - x0 };
    };
    const under = stop(1.2, 1);
    expect(under.s.sim.houder).toBe('pincet');
    expect(under.x).toBeCloseTo(1.2, 9);
    const ref = stop(3, 300);
    for (const [d, n] of [[1.3, 1], [3, 1], [6, 1], [3, 300]] as const) {
      const { s, x } = stop(d, n);
      expect(s.sim.naaldGeglipt, `${d}`).toBe(1);
      expect(s.sim.houder, `${d}`).toBe('niemand');
      expect(Math.abs(x - ref.x), `${d}`).toBeLessThan(1e-6);
      expect(Math.abs(s.sim.force.needle - s.fsp.needleHold), `${d}`).toBeLessThan(1e-6);
      expect(s.sim.events.filter(glipt)[0]?.text, `${d}`).toMatch(/\(2,00 N; houdkracht 2,0 N/);
    }
  }, 120_000);

  it('B3 direct na G (en direct na C) telt elke beweging mee: hetzelfde moment van glippen als met een pauze, bij elke beeldsnelheid', () => {
    for (const mk of [() => attempt(), () => bitten()]) {
      const run = (pauze: boolean, rate: number | 'reeks') => {
        const s = mk();
        const g = s.sim.grip as { at: number; angle: number };
        alleenPincet(s);
        expect(s.sim.grasp(g.at, g.angle)).toBe(true);
        if (pauze) stap(s, 0, 0);
        const t0 = s.sim.t;
        for (const dt of frames(rate, 0.1)) stap(s, 0, 60 * dt, dt);
        const e = s.sim.events.find(glipt);
        expect(e, `${pauze} ${rate}`).toBeTruthy();
        return (e as { t: number }).t - t0;
      };
      const ref = run(true, 60);
      for (const rate of [...RATES, 'reeks'] as const) expect(Math.abs(run(false, rate) - ref), `${rate}`).toBeLessThan(1e-9);
      if (mk().sim.inTissue) continue;
      // L17: in the air the hold force is reached at a difference of 3 mm.
      expect(ref * 60).toBeCloseTo(3, 6);
    }
    // Closing in the middle of a motion of the needle holder: what it moved after the grasp is the difference.
    const s = attempt();
    s.hands.forcepsTo(pakPlek(s.sim, s.fsp) as ForcepsPose, 10);
    s.hands.still(2);
    s.hands.f = { ...s.hands.f, open: 0 };
    stap(s, 0.1, 0);
    expect(s.sim.houder).toBe('beide');
    const wire = s.sim.opts.needle?.wire as number;
    expect(Math.hypot(...((s.sim.dubbel as NonNullable<OrSim['dubbel']>).delta))).toBeCloseTo((0.1 * wire) / s.fsp.maxOpening, 9);
  }, 180_000);

  it('B4 een groene aanwijzing en een stille naald: sluiten pakt, bij elke beeldsnelheid en elke aanloop binnen een stap', () => {
    for (const rate of [60, 144, 165, 240, 360, 1000]) {
      for (const lead of [0, 0.001, 0.0045]) {
        const s = attempt();
        const h = s.hands;
        h.forcepsTo(pakPlek(s.sim, s.fsp) as ForcepsPose, 10);
        h.still(2);
        if (lead) h.frame(lead);
        expect(s.sim.aanwijzing()?.ok).toBe(true);
        for (const d of frames(rate, 0.3)) {
          h.f = { ...h.f, open: Math.max(0, h.f.open - 30 * d) };
          h.frame(d);
        }
        expect(s.sim.houder, `${rate} ${lead}`).toBe('beide');
        expect(s.sim.opgevangen, `${rate} ${lead}`).toBe(1);
        expect(s.sim.forcepsClosures, `${rate} ${lead}`).toBe(1);
        expect(s.sim.forceps?.open, `${rate} ${lead}`).toBe(s.sim.opts.needle?.wire);
        expect(s.sim.events.some((e) => /pakt hem niet/.test(e.text)), `${rate} ${lead}`).toBe(false);
      }
    }
  }, 180_000);

  it('B5 30 graden aan het wiel is 30 graden aan de naald, bij elke beeldsnelheid', () => {
    for (const rate of [10, 30, 60, 120, 144, 1000, 'reeks'] as const) {
      const s = alleenPincet(bitten());
      const start = s.sim.theta;
      for (const d of frames(rate, 0.5)) s.hands.frame(d, 60 * d);
      s.hands.still(1);
      expect(s.sim.theta - start, `${rate}`).toBeCloseTo(30, 6);
      expect(s.sim.phase, `${rate}`).toBe('uitdraaien');
    }
  }, 120_000);

  it('B6 het pincet openen onder spanning: de naald blijft staan, in het weefsel en erboven, en volgt daarna de naaldvoerder', () => {
    for (const mk of [() => bitten(), () => attempt()]) {
      const s = beide(mk());
      const p0 = s.hands.f.p;
      s.hands.forcepsTo({ p: [p0[0] + 0.3, p0[1], p0[2]] }, 6);
      s.hands.still(2);
      expect(Math.hypot(...((s.sim.dubbel as NonNullable<OrSim['dubbel']>).x))).toBeGreaterThan(0.01);
      const before = s.sim.pose();
      s.hands.open(s.fsp.maxOpening);
      expect(s.sim.houder).toBe('naaldvoerder');
      expect(jump(before, s.sim.pose())).toBeLessThan(1e-9);
      s.hands.still(1);
      expect(jump(before, s.sim.pose())).toBeLessThan(1e-9);
      expect(s.sim.gevallen).toBe(0);
      stap(s, 0.2, 0);
      expect(s.sim.pose().c[0] - before.c[0]).toBeCloseTo(0.2, 9);
    }
  }, 60_000);

  it('B7 het moment van glippen volgt de tijd van de beweging, en de tijd van de dubbele greep loopt van pakken tot glippen', () => {
    for (const [move, want] of [[0.001, 0.0005], [0.004, 0.002], [STEP, STEP / 2]] as const) {
      const s = beide(attempt());
      const t0 = s.sim.t;
      const grasped = s.sim.events.find((e) => /pakt de naald/.test(e.text))?.t as number;
      stap(s, 0, 6, move);
      if (move < STEP) stap(s, 0, 0, STEP - move);
      const slip = s.sim.events.find(glipt)?.t as number;
      expect(slip - t0, `${move}`).toBeCloseTo(want, 9);
      expect(s.sim.dubbelTijd, `${move}`).toBeCloseTo(slip - grasped, 9);
    }
  }, 60_000);

  it('B8 het paneel leest waar het pincet de naald nu houdt; de debrief houdt de plek waar hij gepakt werd', () => {
    const s = alleenPincet(bitten());
    const caught = s.sim.pincetAchterPunt as number;
    expect(caught).toBeCloseTo(s.sim.pincetNaald?.achterPunt as number, 12);
    s.hands.wheel(30);
    expect(s.sim.pincetAchterPunt).toBeCloseTo(caught + (30 * Math.PI * s.sim.p.needleRadius) / 180, 6);
    uitdraaien(s);
    s.sim.pullThrough();
    expect(s.sim.opvang[0]?.waar).toBeCloseTo(caught, 12);
    expect(readFileSync(new URL('../screens/Ok.tsx', import.meta.url), 'utf8')).toMatch(/het pincet houdt hem \$\{nl\(sim\.pincetAchterPunt/);
  }, 60_000);

  it('B1–B7 naspelen: een poging met grote stappen, glippen, G, wiel en openen onder spanning speelt uit haar export exact na', () => {
    const s = beide(bitten('pp5_h13_rond', 40, { stitches: 2 }));
    stap(s, 0.3, 0, 0.003);
    s.hands.open(s.fsp.maxOpening);
    alleenPincet(s);
    for (const d of frames(144, 0.1)) s.hands.frame(d, 60 * d);
    stap(s, 0, 3);
    expect(s.sim.naaldGeglipt).toBe(1);
    const r = readExport(JSON.stringify(exportAttempt(attemptOf(s.sim))));
    expect(r.note).toBeNull();
    expect(r.same).toBe(true);
    expect(JSON.stringify([r.attempt.sim.events, r.attempt.sim.poses, r.attempt.sim.dubbelTijd])).toBe(JSON.stringify([s.sim.events, s.sim.poses, s.sim.dubbelTijd]));
  }, 60_000);
});
