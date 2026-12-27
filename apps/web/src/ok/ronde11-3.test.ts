/**
 * Round 11.3: holes with a size that leak (docs/rondes/ronde-11.md, part D, criteria Q1–Q11). After task T1 a pressure
 * test gives every stitch hole the verdict closed or leaking, from what is left of its edge after it springs back
 * against the circumference of the thread in it (lek.ts). The physics of the stitch does not change: per hole the sim
 * only keeps the largest lateral load and whether the thread of a completed stitch lies in it.
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { defaultRegister } from '@dsim/parameters';
import { attemptOf, exportAttempt, readExport } from './attempt';
import type { ForcepsPose } from './forceps';
import { needlePoint } from './geometry';
import { driveIdeal, padBite } from './holder';
import { KussenFout } from './kussen';
import { drukproef, drukproefRegels, gatUitslag, MMHG, type Gat, type Weefsel } from './lek';
import { poseNaarWereld, type Rand } from './naaldrand';
import { forcepsSpec, holderSpec, needleSpec, uspDiameterId, withNeedle, type NeedleId } from './needles';
import { KUSSEN_IDS, kussenParams, LEK_IDS, lekParams, OR_PARAM_IDS, orParams } from './params';
import { OK_MODEL, OrSim, type OrOptions, type OrParams, type Vec3 } from './sim';
import { FRAME } from './test-helpers';

/* ------------------------------------------------------------------------------------------------------------------ */
/* The stitches of the measurement (scripts/dev/r11_3/steken.ts), on the product.                                      */

/** How far past the entry the needle is turned before the learner does something else (degrees). */
const IN = 25;

interface Poging {
  sim: OrSim;
  p: OrParams;
  /** Read along from outside, as the measurement did: per hole the largest load as a part of its limit. */
  mee: number[];
}

/**
 * A T1 attempt of one stitch with the needle `id` (with the needle holder unless `opts` says otherwise). Alongside, the
 * measurement's reader (scripts/dev/r11_3/opzet.ts): after every step the loads the holes carry, the loads read when the
 * needle leaves by a hole, and the thread's load on the exit hole; a hole whose polyline grew starts again from nothing.
 */
function maak(id: NeedleId = 'pp5_h13_rond', opts: Partial<OrOptions> = {}, pp: Partial<OrParams> = {}): Poging {
  const spec = needleSpec(id);
  const p: OrParams = { ...withNeedle(orParams(), spec), noiseFloorS: 1, t1Stitches: 1, ...pp };
  const mee: number[] = [];
  const len: number[] = [];
  const carry = (idx: number, load: number, limit: number) => {
    const hole = sim.holes[idx];
    if (!hole) return;
    if ((len[idx] ?? 1) !== hole.length) mee[idx] = 0;
    len[idx] = hole.length;
    mee[idx] = Math.max(mee[idx] ?? 0, Math.min(1, load / limit));
  };
  type Inside = {
    holeLoad: Map<number, number>;
    holeLoadAt: (idx: number, pose: unknown) => { load: number; h: unknown };
    note: (source: string, f: number) => void;
    exitIdx: number;
  };
  const afterStep = () => {
    for (const [idx, load] of (sim as unknown as Inside).holeLoad) carry(idx, load, p.tearForce);
  };
  const sim = new OrSim(p, 'T1', 4242, { needle: spec, holder: holderSpec(), ...opts, afterStep });
  const inside = sim as unknown as Inside;
  const loadAt = inside.holeLoadAt.bind(sim);
  inside.holeLoadAt = (idx, pose) => {
    const r = loadAt(idx, pose);
    carry(idx, r.load, p.tearForce);
    return r;
  };
  const note = inside.note.bind(sim);
  inside.note = (source, f) => {
    if (source === 'draad' && inside.exitIdx >= 0) carry(inside.exitIdx, f, p.cutThroughForce);
    note(source, f);
  };
  return { sim, p, mee };
}

/** The textbook bite of 2 mm at the first marker, and where the needle waits above it. */
function hap(o: Poging) {
  const plan = padBite(o.p, o.sim.marker(0).entry[0], 2);
  const park: Vec3 = [plan.c[0], plan.c[1] + 10, plan.c[2]];
  return { ...plan, park, from: plan.phiE - 8, to: plan.phiX + o.p.needleArc + 8 };
}

function breng(o: Poging, b: ReturnType<typeof hap>, parkeer = 80) {
  for (let i = 0; i < parkeer; i++) o.sim.update(FRAME, b.park, b.from);
  for (let i = 1; i <= 40; i++) o.sim.update(FRAME, [b.park[0], b.park[1] - (10 * i) / 40, b.park[2]], b.from);
}

const draai = (o: Poging, c: Vec3, from: number, to: number) => driveIdeal(o.sim, { c, yaw: 0, roll: 0 }, from, to, FRAME);

function schuif(o: Poging, from: Vec3, to: Vec3, theta: number, speed = 5) {
  const d = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const n = Math.max(1, Math.ceil(d / (speed * FRAME)));
  for (let i = 1; i <= n; i++) {
    const f = i / n;
    o.sim.update(FRAME, [from[0] + (to[0] - from[0]) * f, from[1] + (to[1] - from[1]) * f, from[2] + (to[2] - from[2]) * f], theta);
  }
}

function goed(id: NeedleId = 'pp5_h13_rond'): Poging {
  const o = maak(id);
  const b = hap(o);
  breng(o, b);
  draai(o, b.c, b.from, b.to);
  o.sim.pullThrough();
  return o;
}

/** With the tip in the tissue the centre moves `d` off its place; the stitch is finished about the shifted centre or after going back. */
function uitDeBoog(d: Vec3, mode: 'blijft' | 'terug', keer = 1, id: NeedleId = 'pp5_h13_rond'): Poging {
  const o = maak(id);
  const b = hap(o);
  breng(o, b);
  const th = b.phiE + IN;
  draai(o, b.c, b.from, th);
  const off: Vec3 = [b.c[0] + d[0], b.c[1] + d[1], b.c[2] + d[2]];
  for (let k = 0; k < keer; k++) {
    schuif(o, b.c, off, th);
    if (mode === 'terug') schuif(o, off, b.c, th);
  }
  draai(o, mode === 'terug' ? b.c : off, th, b.to);
  o.sim.pullThrough();
  return o;
}

/** Turned in, turned back out through the entry hole, and the stitch set 1,5 mm further on. */
function teruggetrokken(dx = 1.5): Poging {
  const o = maak();
  const b = hap(o);
  breng(o, b);
  draai(o, b.c, b.from, b.phiE + IN);
  draai(o, b.c, b.phiE + IN, b.from);
  const c: Vec3 = [b.c[0] + dx, b.c[1], b.c[2]];
  schuif(o, b.c, [b.c[0], b.c[1] + 2, b.c[2]], b.from);
  schuif(o, [b.c[0], b.c[1] + 2, b.c[2]], [c[0], c[1] + 2, c[2]], b.from);
  schuif(o, [c[0], c[1] + 2, c[2]], c, b.from);
  draai(o, c, b.from, b.to);
  o.sim.pullThrough();
  return o;
}

type Frames = number | 'reeks';
const RATES = [10, 30, 60, 120, 1000] as const;
const IRREGULAR_MS = [4, 31, 12, 50, 8];
function frames(rate: Frames, span: number): number[] {
  if (rate !== 'reeks') return Array.from({ length: Math.round(span * rate) }, () => 1 / rate);
  const out: number[] = [];
  let t = 0;
  for (let i = 0; t < span - 1e-12; i++) {
    const d = Math.min((IRREGULAR_MS[i % IRREGULAR_MS.length] as number) / 1000, span - t);
    out.push(d);
    t += d;
  }
  return out;
}

/** The stitch is turned out and the thread pulled through by hand, the needle moving off in `dir` at `speed` mm/s. */
function draadTrekken(dir: Vec3, speed: number, pp: Partial<OrParams> = {}, rate: Frames = 60, parkeer = 80): Poging {
  const o = maak('pp5_h13_rond', {}, pp);
  const b = hap(o);
  breng(o, b, parkeer);
  draai(o, b.c, b.from, b.to);
  const n = Math.hypot(dir[0], dir[1], dir[2]);
  const u: Vec3 = [dir[0] / n, dir[1] / n, dir[2] / n];
  let c: Vec3 = [...b.c];
  const steps = rate === 60 ? Array.from({ length: 4000 }, () => FRAME) : frames(rate, 4000 * FRAME);
  for (let i = 0; i < steps.length && o.sim.phase === 'doorhalen'; i++) {
    const dt = steps[i] as number;
    c = [c[0] + u[0] * speed * dt, c[1] + u[1] * speed * dt, c[2] + u[2] * speed * dt];
    o.sim.update(dt, c, b.to);
  }
  return o;
}

/** The bite at 60 Hz, then the centre 1 mm along the wound in 0,1 s at `rate`, then the stitch at 60 Hz. */
function zijwaarts(rate: Frames): Poging {
  const o = maak();
  const b = hap(o);
  breng(o, b);
  const th = b.phiE + IN;
  draai(o, b.c, b.from, th);
  let t = 0;
  for (const d of frames(rate, 0.1)) {
    t += d;
    o.sim.update(d, [b.c[0] + Math.min(1, t / 0.1), b.c[1], b.c[2]], th);
  }
  const end: Vec3 = [b.c[0] + 1, b.c[1], b.c[2]];
  for (let i = 0; i < 10; i++) o.sim.update(FRAME, end, th);
  draai(o, end, th, b.to);
  o.sim.pullThrough();
  return o;
}

const weefsel = (o: Poging): Weefsel => {
  const k = kussenParams();
  return { young: k.young, nu: k.poisson, lateralK: o.p.lateralK, tearForce: o.p.tearForce, kanaal: o.p.thickness };
};
const uitslag = (o: Poging) => o.sim.drukproef().gaten.map((g) => g.klasse);

/* ------------------------------------------------------------------------------------------------------------------ */

describe('Ronde 11.3 Q1: de piek per gat', () => {
  it('Q1 piek per gat: elk gat houdt de grootste zijwaartse belasting bij, van naald en draad, per vaste stap; gelijk aan wat de meting van buiten las', () => {
    for (const [naam, o] of [
      ['goed', goed()],
      ['1 mm zijwaarts', uitDeBoog([1, 0, 0], 'blijft')],
      ['wrikken', uitDeBoog([0, 1, 0], 'terug', 3)],
      ['teruggetrokken', teruggetrokken()],
      ['draad dwars, 150 mm/s', draadTrekken([1, 0.2, 0], 150)],
    ] as const) {
      expect(o.sim.holes.length, naam).toBeGreaterThan(1);
      expect(o.sim.gatPiek.length, naam).toBe(o.sim.holes.length);
      o.sim.holes.forEach((_, i) => expect(o.sim.gatPiek[i], `${naam} gat ${i}`).toBe(o.mee[i] ?? 0));
    }
    // The sideways load shows: 1 mm off the arc loads the entry hole far above the threshold, a good stitch hardly.
    expect(uitDeBoog([1, 0, 0], 'blijft').sim.gatPiek[0]).toBeGreaterThan(0.4);
    expect(goed().sim.gatPiek[0]).toBeLessThan(0.05);
    // The thread pulled across by hand loads the exit hole, as a part of the cut-through force.
    const d = draadTrekken([1, 0.2, 0], 150);
    expect((d.sim.gatPiek[1] as number) * d.p.cutThroughForce).toBeGreaterThan(2);
  }, 120_000);

  it('Q1 beeldsnelheid: dezelfde rechte beweging geeft bij 10, 30, 60, 120, 1000 Hz en de onregelmatige reeks dezelfde piek, bitgelijk', () => {
    const ref = zijwaarts(1000);
    const piek = ref.sim.gatPiek[0] as number;
    expect(piek).toBeGreaterThan(0.15);
    for (const rate of [...RATES, 'reeks'] as Frames[]) {
      const o = zijwaarts(rate);
      expect(o.sim.gatPiek[0], `${rate}`).toBe(piek);
      expect(o.sim.drukproef(), `${rate}`).toEqual(ref.sim.drukproef());
    }
  }, 120_000);

  it('Q1 bij het uittrekken: de belasting op het moment dat de naald het insteekgat verlaat, telt mee (mutatieproef M1)', () => {
    // In one frame 10 mm up and 0,6 mm along: after the step the needle is out, so only the reading as it leaves sees the load.
    const o = maak();
    const b = hap(o);
    breng(o, b);
    const th = b.phiE + IN;
    draai(o, b.c, b.from, th);
    o.sim.update(FRAME, [b.c[0] + 0.6, b.c[1] + 10, b.c[2]], th);
    expect(o.sim.events.some((e) => e.kind === 'terug')).toBe(true);
    expect(o.sim.gatPiek[0]).toBe(o.mee[0]);
    expect(o.sim.gatPiek[0]).toBeGreaterThan(0.3);
  }, 60_000);

  it('Q1 na een scheur: een gat dat scheurt, begint opnieuw; een gat dat de draad doorsnijdt ook', () => {
    const o = uitDeBoog([3, 0, 0], 'blijft');
    expect(o.sim.events.some((e) => e.kind === 'scheur')).toBe(true);
    expect(o.sim.holes[0]?.length).toBeGreaterThan(1);
    // Before the tear the hole carried the tear force; what it keeps is what it carried after.
    expect(o.sim.gatPiek[0]).toBeLessThan(1);
    expect(o.sim.gatPiek[0]).toBe(o.mee[0]);
    const cut = draadTrekken([0, 0.2, -1], 150);
    expect(cut.sim.events.some((e) => e.kind === 'doorgesneden')).toBe(true);
    expect(cut.sim.holes[1]?.length).toBeGreaterThan(1);
    expect(cut.sim.gatPiek[1]).toBeLessThan(1);
  }, 120_000);
});

describe('Ronde 11.3 Q2: blijvende oprekking', () => {
  it('Q2 oprekking: onder de drempel niets, erboven volgens de formule; meer belasting geeft nooit minder', () => {
    const lp = lekParams();
    const small = uitDeBoog([0.25, 0, 0], 'blijft');
    expect(small.sim.gatPiek[0]).toBeLessThan(lp.rekDrempel);
    expect(small.sim.drukproef().gaten[0]?.rek).toBe(0);
    let last = 0;
    for (const d of [0.5, 1, 2]) {
      const o = uitDeBoog([d, 0, 0], 'blijft');
      const g = o.sim.drukproef().gaten[0];
      const u = o.sim.gatPiek[0] as number;
      expect(g?.rek, `${d}`).toBe((lp.rekBlijvend * Math.max(0, u - lp.rekDrempel) * o.p.tearForce) / o.p.lateralK);
      expect(g?.rek as number, `${d}`).toBeGreaterThanOrEqual(last);
      last = g?.rek as number;
    }
    expect(last).toBeGreaterThan(0.5);
  }, 120_000);

  it('Q2 drempel beide kanten: net onder de drempel rekt een gat niet, net erboven wel', () => {
    const lp = lekParams();
    const t: Weefsel = { young: 0.05, nu: 0.45, lateralK: 1.5, tearForce: 3.5, kanaal: 4 };
    const gat = (piek: number): Gat => ({ w: 0.274, spleet: 0, piek, draad: 0.124 });
    expect(gatUitslag(gat(lp.rekDrempel * (1 - 1e-9)), t, lp).rek).toBe(0);
    expect(gatUitslag(gat(lp.rekDrempel), t, lp).rek).toBe(0);
    expect(gatUitslag(gat(lp.rekDrempel * (1 + 1e-9)), t, lp).rek).toBeGreaterThan(0);
    // And the stretch grows with the load, without a jump at the threshold.
    expect(gatUitslag(gat(lp.rekDrempel + 0.1), t, lp).rek).toBeCloseTo((lp.rekBlijvend * 0.1 * t.tearForce) / t.lateralK, 12);
  });
});

describe('Ronde 11.3 Q3: welke steek lekt', () => {
  it('Q3 welke steek lekt: de gevallen van de meting, elk met zijn uitslag bij de standaardwaarden', () => {
    const dicht = ['dicht', 'dicht'];
    // A good stitch with a round needle: closed in every hole.
    for (const id of ['pp4_h17_rond', 'pp5_h13_rond', 'pp6_d13_rond'] as NeedleId[]) expect(uitslag(goed(id)), id).toEqual(dicht);
    expect(uitslag(uitDeBoog([0.25, 0, 0], 'blijft')), '0,25 mm zijwaarts').toEqual(dicht);
    expect(uitslag(uitDeBoog([1, 0, 0], 'blijft'))[0], '1 mm zijwaarts').toBe('lekt');
    expect(uitslag(uitDeBoog([0, 0, 1], 'terug', 3))[0], '1 mm wrikken naar de wond').toBe('lekt');
    const torn = uitDeBoog([3, 0, 0], 'blijft');
    expect(uitslag(torn)[0], 'scheur').toBe('lekt');
    const cut = draadTrekken([0, 0.2, -1], 150);
    expect(uitslag(cut), 'doorgesneden, zonder draad').toEqual(['lekt', 'lekt']);
    const back = teruggetrokken();
    expect(uitslag(back), 'teruggetrokken: het eerste gat zonder draad').toEqual(['lekt', 'dicht', 'dicht']);
    expect(back.sim.drukproef().gaten[0]?.oorzaak).toBe('geen_draad');
    // A tear leaks more than 1 mm sideways.
    const side = uitDeBoog([1, 0, 0], 'blijft').sim.drukproef().gaten[0];
    expect(torn.sim.drukproef().gaten[0]?.stroom as number).toBeGreaterThan(side?.stroom as number);
    expect(side?.oorzaak).toBe('oprekking');
    expect(torn.sim.drukproef().gaten[0]?.oorzaak).toBe('spleet');
    // A good stitch with a reverse cutting needle leaks; the debrief says it comes from the needle (decision 3).
    const cutting = goed('pp4_h17_snijdend');
    expect(uitslag(cutting)).toEqual(['lekt', 'lekt']);
    expect(cutting.sim.drukproef().gaten.map((g) => g.oorzaak)).toEqual(['naald', 'naald']);
    expect(drukproefRegels(cutting.sim.drukproef()).join(' ')).toMatch(/van de naald, niet van de techniek/);
  }, 240_000);
});

describe('Ronde 11.3 Q4: de lekdruk', () => {
  const lp = lekParams();
  const t: Weefsel = { young: 0.05, nu: 0.45, lateralK: 1.5, tearForce: 3.5, kanaal: 4 };
  it('Q4 lekdruk: op de grens, net onder dicht en net boven lekt; de lekdruk volgt de formule en schaalt met E', () => {
    // An edge exactly as long as the thread's circumference: on the limit, the leak pressure is zero.
    const d = 0.124;
    const edge: Gat = { w: d / lp.terugveer, spleet: 0, piek: 0, draad: d };
    expect(gatUitslag(edge, t, lp).lekdruk).toBeCloseTo(0, 9);
    // A slightly shorter edge: closed below its leak pressure, open above it.
    const g: Gat = { w: (0.9 * d) / lp.terugveer, spleet: 0, piek: 0, draad: d };
    const u = gatUitslag(g, t, lp);
    const P = Math.PI * lp.terugveer * g.w;
    expect(u.lekdruk).toBeCloseTo(((t.young / (1 + t.nu)) * ((Math.PI * d) / P - 1)) / MMHG, 9);
    expect(gatUitslag(g, t, lp, u.lekdruk * (1 - 1e-6)).klasse).toBe('dicht');
    expect(gatUitslag(g, t, lp, u.lekdruk * (1 + 1e-6)).klasse).toBe('lekt');
    expect(gatUitslag(g, t, lp, u.lekdruk * (1 + 1e-6)).stroom).toBeGreaterThan(0);
    // Twice as stiff, twice the leak pressure.
    expect(gatUitslag(g, { ...t, young: 2 * t.young }, lp).lekdruk).toBeCloseTo(2 * u.lekdruk, 9);
    // A hole without a thread is open at any pressure; one that is open at rest has no leak pressure.
    expect(gatUitslag({ ...g, draad: 0 }, t, lp).klasse).toBe('lekt');
    expect(gatUitslag({ ...g, w: (1.1 * d) / lp.terugveer }, t, lp).lekdruk).toBe(0);
  });
});

describe('Ronde 11.3 Q5 en Q6: paneel, debrief en label', () => {
  it('Q5 paneel en debrief: na de taak per gat dicht of lekt, lekdruk en stroom, uit dezelfde functie; een melding zegt hoeveel gaten lekken', () => {
    const o = uitDeBoog([1, 0, 0], 'blijft');
    expect(o.sim.done).toBe(true);
    const d = o.sim.drukproef();
    expect(d.lekken).toBe(1);
    expect(d.melding).toMatch(/1 van de 2 gaten lekt/);
    const regels = drukproefRegels(d);
    expect(regels.length).toBe(2);
    expect(regels[0]).toMatch(/lekt/);
    expect(regels[0]).toMatch(/ml\/min/);
    expect(regels[1]).toMatch(/dicht in deze proef/);
    expect(regels[1]).toMatch(/mmHg/);
    // The debrief reads the same lines.
    const m = o.sim.metrics().find((x) => x.id === 'drukproef');
    expect(m?.value).toBe(1);
    expect(m?.note).toContain(d.melding);
    for (const r of regels) expect(m?.note).toContain(r);
    // Not a fault (decision 1): the count of faults does not change.
    expect(m?.target).toMatch(/telt niet als fout/);
    const faults = o.sim.metrics().find((x) => x.id === 'fouten')?.value;
    expect(faults).toBe(0);
    // The same function on the export's replay.
    expect(drukproef([], weefsel(o), lekParams()).lekken).toBe(0);
  }, 120_000);

  it('Q6 label: alleen de steekgaten, de wondlijn telt als dicht, geen bloeddruk, schuin en wrikken lekken niet op zichzelf, placeholders; nergens "veilig"', () => {
    const o = goed();
    const all = [o.sim.drukproef().melding, ...drukproefRegels(o.sim.drukproef()), o.sim.metrics().find((x) => x.id === 'drukproef_model')?.note ?? ''].join(' ');
    expect(all).toMatch(/alleen de steekgaten/i);
    expect(all).toMatch(/wondlijn/);
    expect(all).toMatch(/ronde 12/);
    expect(all).toMatch(/geen bloeddruk/);
    expect(all).toMatch(/schuine insteek/);
    expect(all).toMatch(/wrikken/);
    expect(all).toMatch(/placeholder/);
    expect(all).toMatch(/dicht in deze proef/);
    expect(all).not.toMatch(/\bveilig\b/i);
  }, 60_000);
});

/* ------------------------------------------------------------------------------------------------------------------ */

/**
 * Q7: the list of what may change (docs/rondes/ronde-11.md, "De lijst van Q7"). Base: `ronde-11-2-herstel-r11-2` at
 * 6f0c9b7. Every changed line in the OK test files carries `Q7 R<n>`; without those lines each file is what it was on
 * the base without the listed lines (`old`, line numbers on the base). `marked` is the hash of the marked lines.
 */
const Q7_LIST: Record<string, { rows: string[]; old: number[]; hash: string; marked: string }> = {
  'annulus.test.ts': { rows: [], old: [], hash: '8782bee27e9223b0bd6eadbeecb1ca15f185e22fcc1a38f175fb804112ce0827', marked: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' },
  'ronde10-herstel.test.ts': { rows: ['R1'], old: [431], hash: '72a00e8d1b53a6719344c90ccb4477516e50f6c001e27287175d9a084d195af2', marked: 'cbd35fb0362d1ff5d2e98fe87b13ebf4e90ea9fae39b6f45adabf787a4f5b879' }, // L16 V3 · L24 X2
  'ronde10-review.test.ts': { rows: ['R1'], old: [876], hash: 'e3d4e6a276554661770796bf1aba01b90c5a883dc5a6e8d1a5136bce4e78cba0', marked: 'e8c8b24c33e0ef769900203a819aa5c63c048323fb554caa89d98264f9b899b1' }, // L16 V3 · L24 X2
  'ronde10.test.ts': { rows: ['R4'], old: [425], hash: '1c6ddf699f0553854a2110a69d2764dbd1b99d28b1c58cf7e5d4b703d4eba1c8', marked: '27b8d59af538654f1f190184c6219b246fed4c63819d8ceea9097a3365c2613c' }, // L16 V3 · L24 X2
  'ronde11-2.test.ts': { rows: ['R1', 'R2', 'R3', 'R4'], old: [114, 153, 154, 155, 156, 157, 167, 1067, 1068, 1103, 1127], hash: 'a8bf9e1ddd394dfa0f6266af27af751d73f39f3ae043f1de634f14009433af79', marked: '15774f23e0d606cb4dbcef420ba834458492410dc873066847845e3b9b49643b' }, // L16 V3 · L24 X2
  'ronde11-2b.test.ts': { rows: ['R1'], old: [1006, 1019], hash: '78fd0e12f9497b6fa22d3928bf90c6e7475b732980067bdac4a06d025a823d9f', marked: '914f6e6791fdc7dae2ca099f6d62537e6c7961b808e6ccb202c10269d4dea824' }, // L16 V3 · L24 X2
  'ronde11-review.test.ts': { rows: ['R1'], old: [723, 725], hash: 'c460f1836f7c951f479d4291065058b6d89f3370ab529055fe8e9acc683e5bba', marked: 'eaf995fae2e7dfc2995556336a985aa802755a51864e7ead66df3757b5ec841b' }, // L16 V3 · L24 X2
  'ronde11.test.ts': { rows: ['R1', 'R2', 'R3'], old: [360, 361, 362, 367, 691, 692, 700, 718], hash: '885b55edf9e9a77cd23194f4802f74d7be42baa3640a5a3e9a736ea336c03fd3', marked: 'fee806960be19d540f0fffac48e83803c9616f74a0c6e3aea391613666a86220' }, // L16 V3 · L24 X2
  'ronde7.test.ts': { rows: [], old: [], hash: '51a7274cd98f5800ad2b631093dccfe31ee01322ac16d1c65f8910c056feaaab', marked: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' },
  'ronde8b.test.ts': { rows: [], old: [], hash: '15a0a7715d087cb32d5239e5a660c2c1a7efc1cf15d8209b35e8606b446ee4df', marked: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' },
  'ronde9.test.ts': { rows: [], old: [], hash: '75c825630d0729670d84d73a1b1c732937d90d5db1041bcb308b946cd77dba8a', marked: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' },
  'sim.test.ts': { rows: [], old: [], hash: 'dc23cb02a6e7c75f0cf66c5253dc381c33caf56e2f86d6e7e7c6e9391e9259e1', marked: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' },
};

describe('Ronde 11.3 Q7: de steek zelf verandert niet', () => {
  it('Q7 lijst: buiten de gemerkte regels zijn de testbestanden van de OK zoals op de basis', () => {
    const dir = new URL('./', import.meta.url);
    const files = readdirSync(dir).filter((f) => f.endsWith('.test.ts') && f !== 'ronde11-3.test.ts' && f !== 'ronde11-4.test.ts' && f !== 'ronde10-2.test.ts' && f !== 'ronde10-3.test.ts'); // L16 V2 · L24 X2
    expect(files.sort()).toEqual(Object.keys(Q7_LIST).sort());
    for (const f of files) {
      const lines = readFileSync(new URL(f, dir), 'utf8').split('\n');
      const marked = lines.filter((l) => /Q7 R\d+/.test(l));
      const rows = [...new Set(marked.map((l) => (l.match(/Q7 (R\d+)/) as RegExpMatchArray)[1] as string))].sort();
      const entry = Q7_LIST[f] as { rows: string[]; hash: string; marked: string };
      expect(rows, f).toEqual([...entry.rows].sort());
      const rest = lines.filter((l) => !/Q7 R\d+/.test(l)).join('\n');
      expect(createHash('sha256').update(rest).digest('hex'), f).toBe(entry.hash);
      expect(createHash('sha256').update(marked.join('\n')).digest('hex'), `${f}: gemerkte regels`).toBe(entry.marked);
    }
  });

  it('Q7 alleen lezen: de drukproef verandert niets aan de poging, en twee keer lezen geeft hetzelfde', () => {
    const o = uitDeBoog([1, 0, 0], 'blijft');
    const before = JSON.stringify([o.sim.stitches, o.sim.holes, o.sim.events, o.sim.gatPiek, o.sim.gatDraad]);
    const a = o.sim.drukproef();
    const b = o.sim.drukproef();
    expect(b).toEqual(a);
    expect(JSON.stringify([o.sim.stitches, o.sim.holes, o.sim.events, o.sim.gatPiek, o.sim.gatDraad])).toBe(before);
  }, 60_000);
});

describe('Ronde 11.3 Q8: naspelen', () => {
  it('Q8 naspelen: een export met een lekkend en een dicht gat speelt bitgelijk na, met dezelfde uitslag per gat; model ok-10.2', () => { // L16 V1
    expect(OK_MODEL).toBe('ok-10.3a'); // L16 V1 · L24 X1
    const o = uitDeBoog([1, 0, 0], 'blijft');
    expect(uitslag(o)).toEqual(['lekt', 'dicht']);
    const json = exportAttempt(attemptOf(o.sim));
    expect(json.model).toBe('ok-10.3a'); // L16 V1 · L24 X1
    const r = readExport(JSON.stringify(json));
    expect(r.note).toBeNull();
    expect(r.same).toBe(true);
    expect(r.attempt.sim.gatPiek).toEqual(o.sim.gatPiek);
    expect(r.attempt.sim.gatDraad).toEqual(o.sim.gatDraad);
    expect(r.attempt.sim.drukproef()).toEqual(o.sim.drukproef());
  }, 120_000);
});

describe('Ronde 11.3 Q9: register en startfouten', () => {
  it('Q9 register: de nieuwe waarden staan als placeholder met bereik en reden; de waarden liggen binnen hun bereik', () => {
    const reg = defaultRegister();
    const lp = lekParams();
    expect(Object.keys(LEK_IDS).sort()).toEqual(Object.keys(lp).sort());
    for (const [key, id] of Object.entries(LEK_IDS)) {
      const e = reg.byId.get(id)?.[0];
      expect(e, id).toBeTruthy();
      expect(e?.validation_status, id).toBe('placeholder');
      expect(e?.confidence, id).toBe('low');
      expect(e?.source, id).toMatch(/Eigen modelkeuze|geen bron/);
      expect(typeof e?.range_low, id).toBe('number');
      expect(typeof e?.range_high, id).toBe('number');
      const v = lp[key as keyof typeof lp];
      expect(v, id).toBe(e?.value);
      expect(v, id).toBeGreaterThanOrEqual(e?.range_low as number);
      expect(v, id).toBeLessThanOrEqual(e?.range_high as number);
    }
    // The values of the measurement (scripts/dev/r11_3/opzet.ts).
    expect([lp.terugveer, lp.rekDrempel, lp.rekBlijvend, lp.proefdruk]).toEqual([0.3, 0.15, 0.5, 30]);
  });

  it('Q9 startfouten: een terugveer, druk, viscositeit of dichtheid buiten het bereik, een draad zonder dikte, E ≤ 0 of ν ≥ 0,5 geeft bij de start een fout met het id', () => {
    const spec = needleSpec('pp5_h13_rond');
    const p: OrParams = { ...withNeedle(orParams(), spec), noiseFloorS: 1 };
    const start = (opts: Partial<OrOptions>, s = spec) => () => new OrSim({ ...withNeedle(orParams(), s), noiseFloorS: 1 }, 'T1', 4242, { needle: s, holder: holderSpec(), ...opts });
    const bad: [keyof typeof LEK_IDS, number][] = [
      ['terugveer', 0], ['terugveer', -0.1], ['terugveer', 1.5], ['rekDrempel', -0.1], ['rekDrempel', 1], ['rekBlijvend', -0.1],
      ['proefdruk', -1], ['viscositeit', 0], ['dichtheid', 0], ['terugveer', Number.NaN], ['proefdruk', Number.POSITIVE_INFINITY],
    ];
    for (const [key, value] of bad) {
      let message = '';
      try {
        start({ lek: { [key]: value } })();
      } catch (e) {
        message = (e as Error).message;
        expect(e, `${key} ${value}`).toBeInstanceOf(KussenFout);
      }
      expect(message, `${key} ${value}`).toContain(LEK_IDS[key]);
    }
    expect(start({}, { ...spec, suture: 0 })).toThrow(new RegExp(uspDiameterId(spec.usp).replace(/\./g, '\\.')));
    expect(start({ kussen: { young: 0 } })).toThrow(new RegExp(KUSSEN_IDS.young.replace(/\./g, '\\.')));
    expect(start({ kussen: { poisson: 0.5 } })).toThrow(new RegExp(KUSSEN_IDS.poisson.replace(/\./g, '\\.')));
    expect(start({})).not.toThrow();
    expect(p.t1Stitches).toBeGreaterThan(0);
  });

  it('Q9 delers (les 11): een zijwaartse stijfheid, scheurkracht of doorsnijkracht van nul of minder geeft bij de start een fout met het id', () => {
    const spec = needleSpec('pp5_h13_rond');
    for (const key of ['lateralK', 'tearForce', 'cutThroughForce'] as const) {
      for (const value of [0, -1, Number.NaN]) {
        const p: OrParams = { ...withNeedle(orParams(), spec), noiseFloorS: 1, [key]: value };
        expect(() => new OrSim(p, 'T1', 4242, { needle: spec, holder: holderSpec() }), `${key} ${value}`).toThrow(new RegExp(OR_PARAM_IDS[key].replace(/\./g, '\\.')));
      }
    }
  });

  it('N12 scan: geen klinisch getal in lek.ts, ook niet als rekenuitdrukking', () => {
    const lines = readFileSync(new URL('lek.ts', import.meta.url), 'utf8').split('\n');
    const allowed = [0, 1, 2, 4, 8];
    lines.forEach((l, i) => {
      if (/^\s*(\/\/|\*|\/\*\*)/.test(l)) return;
      if (/^\s*(export )?const [A-Z][A-Z_0-9]+ = /.test(l)) {
        const rhs = l.slice(l.indexOf('=') + 1).replace(/'[^']*'|`[^`]*`/g, '');
        expect(/\d\s*[*/+]|[*/+]\s*\d|\d\s*-\s*\d/.test(rhs), `lek.ts: ${l.trim()}`).toBe(false);
        const above = lines.slice(0, i).reverse().find((x) => !/^\s*(export )?const [A-Z][A-Z_0-9]+ = /.test(x)) ?? '';
        expect(/^\s*(\*\/|\/\/|\/\*\*)/.test(above), `lek.ts: ${l.trim()}`).toBe(true);
        return;
      }
      const nums = (l.replace(/'[^']*'|`[^`]*`/g, '').match(/(?<![\w.])\d+(\.\d+)?(e-?\d+)?(?![\w])/g) ?? []).map(Number);
      expect(nums.filter((x) => !allowed.includes(x)), `lek.ts: ${l.trim()}`).toEqual([]);
    });
  });
});

/* ------------------------------------------------------------------------------------------------------------------ */

/**
 * Q10: the stitch of 2 mm deep at x = 1,3 without a needle holder, 1 mm along the wound when in, then turned out. With
 * `held`, rigidly turned with the frame of the held edge at the point of entry (as the needle reads it, 11.2b).
 */
function starreSteek(sim: OrSim, p: OrParams, f: ForcepsPose, held: boolean) {
  const plan = padBite(p, 1.3, 2);
  const entry = needlePoint(plan.c, p.needleRadius, plan.phiE);
  const w = sim.wond as NonNullable<OrSim['wond']>;
  const r: Rand | null = held ? { X: [entry[0], 0, entry[2]], s: w.naaldStelsel(entry[0], entry[2], 'A') } : null;
  const go = (c: Vec3, theta: number) => {
    const m = { c, theta, yaw: 0, roll: 0 };
    const a = r ? poseNaarWereld(r, m) : m;
    sim.update(FRAME, a.c, a.theta, a.yaw, a.roll, f);
  };
  const c = plan.c;
  for (let i = 0; i <= 40; i++) go([c[0], c[1] + 10 - (10 * i) / 40, c[2]], plan.phiE - 8);
  for (let th = plan.phiE - 8; th <= plan.phiE + IN; th += 1) go(c, th);
  const th = plan.phiE + IN;
  for (let i = 1; i <= 12; i++) go([c[0] + i / 12, c[1], c[2]], th);
  const off: Vec3 = [c[0] + 1, c[1], c[2]];
  for (let a = th; a <= plan.phiX + p.needleArc + 8; a += 1) go(off, a);
  sim.pullThrough();
}

describe('Ronde 11.3 Q10: ook in de vastgehouden rand', () => {
  it('Q10 vastgehouden rand: dezelfde steek star meegedraaid in een rand die het pincet vasthoudt geeft dezelfde gaten en dezelfde uitslag als op het vlakke kussen', () => {
    const spec = needleSpec('pp5_h13_rond');
    const p: OrParams = { ...withNeedle(orParams(), spec), noiseFloorS: 1, t1Stitches: 1 };
    const PARK: Vec3 = [0, 12, -4];
    const make = () => {
      const sim = new OrSim(p, 'T1', 4242, { needle: spec, forceps: forcepsSpec('T1') });
      const base: ForcepsPose = { ...forcepsSpec('T1').start };
      for (let i = 0; i < 80; i++) sim.update(FRAME, PARK, 200, 0, 0, base);
      return { sim, base };
    };
    // On the flat pad, the forceps beside it.
    const flat = make();
    starreSteek(flat.sim, p, flat.base, false);
    // The edge of side A grasped at x = 0 and tilted a little (the exit lands near the hole drawn on the other edge).
    const held = make();
    const up = (pp: Vec3, open: number): ForcepsPose => ({ p: pp, yaw: 90, pitch: 90, turn: 0, open });
    const go = (from: ForcepsPose, to: ForcepsPose, n: number) => {
      for (let i = 1; i <= n; i++) {
        const m = (x: number, y: number) => x + (y - x) * (i / n);
        held.sim.update(FRAME, PARK, 200, 0, 0, i === n ? to : { p: [m(from.p[0], to.p[0]), m(from.p[1], to.p[1]), m(from.p[2], to.p[2])], yaw: to.yaw, pitch: m(from.pitch, to.pitch), turn: 0, open: m(from.open, to.open) });
      }
      return to;
    };
    let at = go(held.base, up([0, 2, -1], 4), 12);
    at = go(at, up([0, 0, -1], 4), 6);
    at = go(at, up([0, 0, -1], 0), 6);
    at = go(at, { ...at, p: [0, 0.3, -1], pitch: 87 }, 20);
    expect(held.sim.greep?.zijde).toBe('A');
    starreSteek(held.sim, p, at, true);
    expect(held.sim.greep?.zijde, 'de rand glipte niet').toBe('A');
    expect(held.sim.holes.length).toBe(flat.sim.holes.length);
    expect(held.sim.stitches.length, 'de steek telt').toBe(1);
    // The held edge is elastic and read in its frame per point (11.2b), not rigid: the exit in the other edge lands about
    // 1 µm from where the rigid stitch puts it, and the loads differ by as much (measured: piek 1,6e-4 and flow 9e-4 relative).
    held.sim.holes.forEach((h, i) => {
      const q = flat.sim.holes[i]?.[0] as Vec3;
      expect(Math.hypot((h[0] as Vec3)[0] - q[0], (h[0] as Vec3)[2] - q[2]), `gat ${i}`).toBeLessThan(0.01);
      expect(Math.abs((held.sim.gatPiek[i] as number) - (flat.sim.gatPiek[i] as number)), `gat ${i}`).toBeLessThan(1e-3);
    });
    expect(held.sim.gatPiek[0]).toBeGreaterThan(0.15);
    expect(held.sim.drukproef().gaten.map((g) => g.klasse)).toEqual(flat.sim.drukproef().gaten.map((g) => g.klasse));
    held.sim.drukproef().gaten.forEach((g, i) => {
      const f = flat.sim.drukproef().gaten[i]?.stroom as number;
      expect(Math.abs(g.stroom - f), `gat ${i}`).toBeLessThanOrEqual(1e-2 * f);
    });
  }, 120_000);
});

/* ------------------------------------------------------------------------------------------------------------------ */
/* The tegenlezing of 11.3 (T1–T7).                                                                                    */

/** Rounds of the held edge of 11.2b (ronde11-2b.test.ts): grasped at x = 0 and everted to `theta` along the hinge path. */
const HINGE = 3;
function everted(theta: number, opt: { holder?: boolean; noiseFloorS?: number; parkeer?: number } = {}) {
  const spec = needleSpec('pp5_h13_rond');
  const p: OrParams = { ...withNeedle(orParams(), spec), noiseFloorS: opt.noiseFloorS ?? 1, t1Stitches: 1 };
  const sim = new OrSim(p, 'T1', 4242, { needle: spec, forceps: forcepsSpec('T1'), ...(opt.holder ? { holder: holderSpec() } : {}) });
  const PARK: Vec3 = [0, 12, -4];
  const base: ForcepsPose = { ...forcepsSpec('T1').start };
  for (let i = 0; i < (opt.parkeer ?? 80); i++) sim.update(FRAME, PARK, 200, 0, 0, base);
  const up = (pp: Vec3, open: number): ForcepsPose => ({ p: pp, yaw: 90, pitch: 90, turn: 0, open });
  const go = (from: ForcepsPose, to: ForcepsPose, n: number) => {
    for (let i = 1; i <= n; i++) {
      const m = (x: number, y: number) => x + (y - x) * (i / n);
      sim.update(FRAME, PARK, 200, 0, 0, i === n ? to : { p: [m(from.p[0], to.p[0]), m(from.p[1], to.p[1]), m(from.p[2], to.p[2])], yaw: to.yaw, pitch: m(from.pitch, to.pitch), turn: 0, open: m(from.open, to.open) });
    }
    return to;
  };
  const p0: Vec3 = [0, 0, -1];
  let at = go(base, up([0, 2, -1], 4), 12);
  at = go(at, up(p0, 4), 6);
  at = go(at, up(p0, 0), 6);
  const c = sim.wond?.plek?.c ?? p0;
  for (let i = 1; i <= 60; i++) {
    const phi = (-(theta * i) / 60 * Math.PI) / 180;
    const h: Vec3 = [c[0], c[1], c[2] - HINGE];
    const dy = p0[1] - h[1];
    const dz = p0[2] - h[2];
    at = { p: [p0[0], h[1] + dy * Math.cos(phi) - dz * Math.sin(phi), h[2] + dy * Math.sin(phi) + dz * Math.cos(phi)], yaw: 90, pitch: 90 - (theta * i) / 60, turn: 0, open: 0 };
    sim.update(FRAME, PARK, 200, 0, 0, at);
  }
  return { sim, p, at };
}

/** A bite turned rigidly in the frame of the held edge at (1,3; −2,3), `turn` degrees at 1° per frame of 1/45 s (11.2b). */
function inEdge(theta: number, turn: number, opt: { holder?: boolean; noiseFloorS?: number; parkeer?: number; grijp?: boolean; na?: (e: ReturnType<typeof everted>, c: Vec3, start: number) => void } = {}) {
  const e = everted(theta, opt);
  const w = e.sim.wond as NonNullable<OrSim['wond']>;
  const r: Rand = { X: [1.3, 0, -2.3], s: w.naaldStelsel(1.3, -2.3, 'A') };
  const R = e.p.needleRadius;
  const h = R - 2;
  const sDeg = (Math.asin(h / R) * 180) / Math.PI;
  const c: Vec3 = [1.3, h, -2.3 + R * Math.cos((sDeg * Math.PI) / 180)];
  const start = 180 + sDeg - 8;
  if (opt.grijp) for (let i = 0; i < 40; i++) e.sim.grasp(0.1, 90);
  for (let i = 0; i <= 40; i++) {
    const q = poseNaarWereld(r, { c: [c[0], c[1] + 10 - (10 * i) / 40, c[2]], theta: start, yaw: 0, roll: 0 });
    e.sim.update(FRAME, q.c, q.theta, q.yaw, q.roll, e.at);
  }
  for (let i = 1; i <= turn; i++) {
    const q = poseNaarWereld(r, { c, theta: start + i, yaw: 0, roll: 0 });
    e.sim.update(1 / 45, q.c, q.theta, q.yaw, q.roll, e.at);
  }
  opt.na?.(e, c, start);
  return e;
}

describe('Ronde 11.3 tegenlezing', () => {
  it('T1 zonder draad: de debrief zegt waarom er geen draad in ligt, en noemt een spleet ook dan', () => {
    const regel = (o: { sim: OrSim }, i: number) => drukproefRegels(o.sim.drukproef())[i] as string;
    const cut = draadTrekken([0, 0.2, -1], 150);
    expect(cut.sim.drukproef().gaten.map((g) => g.zonder)).toEqual(['verloren', 'verloren']);
    expect(regel(cut, 1)).toMatch(/steek ging verloren/);
    expect(regel(cut, 1)).toMatch(/gescheurd of doorgesneden/);
    expect(regel(cut, 0)).not.toMatch(/gescheurd of doorgesneden/);
    const broken = draadTrekken([0, 1, 0], 2000);
    expect(broken.sim.events.some((e) => e.kind === 'draadbreuk')).toBe(true);
    expect(broken.sim.drukproef().gaten.map((g) => g.zonder)).toEqual(['verloren', 'verloren']);
    const back = teruggetrokken();
    expect(back.sim.drukproef().gaten.map((g) => g.zonder)).toEqual(['teruggetrokken', null, null]);
    expect(regel(back, 0)).toMatch(/teruggetrokken/);
    // The task ended with the needle still in: the stitch was not finished.
    const o = maak();
    const b = hap(o);
    breng(o, b);
    draai(o, b.c, b.from, b.phiE + IN + 60);
    expect(o.sim.phase).toBe('in');
    o.sim.finish();
    expect(o.sim.drukproef().gaten.every((g) => g.zonder === 'naald_in')).toBe(true);
    expect(regel(o, 0)).toMatch(/steek was niet af/);
    // A bite whose entry lies too close to the wound is no stitch: pulled through, the simulation removes it (M-Z).
    const flat = maak();
    const fb = hap(flat);
    const off: Vec3 = [fb.c[0], fb.c[1], fb.c[2] + 3];
    breng(flat, { ...fb, park: [off[0], off[1] + 10, off[2]] });
    draai(flat, off, fb.from, fb.to);
    flat.sim.pullThrough();
    expect(flat.sim.events.some((e) => e.kind === 'verwijderd')).toBe(true);
    expect(flat.sim.drukproef().gaten.map((g) => g.zonder)).toEqual(['weggehaald', 'weggehaald']);
    expect(regel(flat, 0)).toMatch(/hap werd weggehaald/);
    // A good stitch has its thread in both holes.
    expect(goed().sim.drukproef().gaten.map((g) => g.zonder)).toEqual([null, null]);
  }, 120_000);

  it('T2 omgekeerd snijdend: een gat dat ook zonder oprekking lekt, lekt van de naald; net boven de rekdrempel blijft dat zo', () => {
    const lp = lekParams();
    const o = uitDeBoog([0.35, 0, 0], 'blijft', 1, 'pp4_h17_snijdend');
    const g = o.sim.drukproef().gaten[0];
    expect(o.sim.gatPiek[0]).toBeGreaterThan(lp.rekDrempel);
    expect(g?.rek).toBeGreaterThan(0);
    expect(g?.oorzaak).toBe('naald');
    expect(drukproefRegels(o.sim.drukproef())[0]).toMatch(/van de naald, niet van de techniek/);
    expect(drukproefRegels(o.sim.drukproef())[0]).toMatch(/opgerekt/);
    // Pure: the same hole with a round needle's width is closed without stretch, so its leak comes from the stretch.
    const t: Weefsel = { young: 0.05, nu: 0.45, lateralK: 1.5, tearForce: 3.5, kanaal: 4 };
    const rond: Gat = { w: 0.274, spleet: 0, piek: 0.9, draad: 0.124 };
    expect(gatUitslag(rond, t, lp).oorzaak).toBe('oprekking');
    expect(gatUitslag({ ...rond, w: 0.768, draad: 0.174, piek: lp.rekDrempel + 0.01 }, t, lp).oorzaak).toBe('naald');
    expect(gatUitslag({ ...rond, w: 0.768, draad: 0.174, spleet: 0.5 }, t, lp).oorzaak).toBe('naald');
    expect(gatUitslag({ ...rond, piek: 0, spleet: 0.5 }, t, lp).oorzaak).toBe('spleet');
  }, 60_000);

  it('T3 niet beoordeeld (les 43): de gaten van een hap die 11.2b niet kon beoordelen, krijgen geen uitslag en tellen niet mee', () => {
    const e = inEdge(60, 150);
    e.sim.pullThrough();
    e.sim.finish();
    expect(e.sim.metrics().find((m) => m.id === 'pincet_niet_beoordeeld')?.value).toBe(1);
    const d = e.sim.drukproef();
    expect(d.gaten.length).toBeGreaterThan(0);
    expect(d.gaten.every((g) => g.klasse === 'niet_beoordeeld')).toBe(true);
    expect(d.lekken).toBe(0);
    expect(d.melding).toMatch(/niet beoordeeld/);
    expect(d.melding).not.toMatch(/van de \d+ gat/);
    for (const r of drukproefRegels(d)) expect(r).toMatch(/niet beoordeeld/);
    expect(e.sim.metrics().find((m) => m.id === 'drukproef')?.value).toBe(0);
  }, 120_000);

  it('T4 de grens van de piek: een piek van de draad rekent terug met de doorsnijkracht, een van de naald met de scheurkracht', () => {
    const lp = lekParams();
    // Both within their register range, and apart.
    const o = draadTrekken([1, 0.2, 0], 150, { tearForce: 2.5, cutThroughForce: 4.5 });
    expect(o.sim.events.some((e) => e.kind === 'doorgesneden')).toBe(false);
    const u = o.sim.gatPiek[1] as number;
    expect(u).toBeGreaterThan(lp.rekDrempel);
    expect(o.sim.drukproef().gaten[1]?.rek).toBe((lp.rekBlijvend * (u - lp.rekDrempel) * 4.5) / o.p.lateralK);
    const n = maak('pp5_h13_rond', {}, { tearForce: 2.5, cutThroughForce: 4.5 });
    const b = hap(n);
    breng(n, b);
    draai(n, b.c, b.from, b.phiE + IN);
    schuif(n, b.c, [b.c[0] + 1, b.c[1], b.c[2]], b.phiE + IN);
    draai(n, [b.c[0] + 1, b.c[1], b.c[2]], b.phiE + IN, b.to);
    n.sim.pullThrough();
    const v = n.sim.gatPiek[0] as number;
    expect(n.sim.drukproef().gaten[0]?.rek).toBe((lp.rekBlijvend * Math.max(0, v - lp.rekDrempel) * 2.5) / n.p.lateralK);
  }, 120_000);

  it('T5 de piek van de draad bij elke beeldsnelheid: gelijk binnen 1e-5 (relatief, vooraf gekozen; gemeten 6e-7), dezelfde uitslag', () => {
    const ref = draadTrekken([1, 0.2, 0], 150, {}, 1000);
    const piek = ref.sim.gatPiek[1] as number;
    expect(piek).toBeGreaterThan(0.5);
    for (const rate of [...RATES, 'reeks'] as Frames[]) {
      const o = draadTrekken([1, 0.2, 0], 150, {}, rate);
      expect(Math.abs((o.sim.gatPiek[1] as number) - piek) / piek, `${rate}`).toBeLessThan(1e-5);
      expect(o.sim.drukproef().gaten.map((g) => g.klasse), `${rate}`).toEqual(ref.sim.drukproef().gaten.map((g) => g.klasse));
    }
  }, 240_000);

  it('T6 en T7: de stroom door een spleet heet een bovengrens; een proefdruk van nul is een startfout', () => {
    expect(goed().sim.metrics().find((m) => m.id === 'drukproef_model')?.note).toMatch(/bovengrens/);
    const spec = needleSpec('pp5_h13_rond');
    expect(() => new OrSim({ ...withNeedle(orParams(), spec), noiseFloorS: 1 }, 'T1', 4242, { needle: spec, lek: { proefdruk: 0 } })).toThrow(new RegExp(LEK_IDS.proefdruk.replace(/\./g, '\\.')));
  }, 60_000);
});

describe('Ronde 11.3 Q11: rekentijd', () => {
  it('Q11 rekentijd: de drukproef voor 20 gaten kost minder dan 1 ms', () => {
    const lp = lekParams();
    const t: Weefsel = { young: 0.05, nu: 0.45, lateralK: 1.5, tearForce: 3.5, kanaal: 4 };
    const gaten: Gat[] = Array.from({ length: 20 }, (_, i) => ({ w: 0.274, spleet: i % 3 ? 0 : 0.5, piek: (i % 7) / 7, draad: i % 5 ? 0.124 : 0 }));
    const n = 200;
    const t0 = performance.now();
    for (let k = 0; k < n; k++) drukproef(gaten, t, lp);
    expect((performance.now() - t0) / n).toBeLessThan(1);
  });
});

/* ------------------------------------------------------------------------------------------------------------------ */
/* Review R11.3 (issue #104): B1–B6.                                                                                    */

describe('Ronde 11.3 review R11.3', () => {
  it('B1 harder doorhalen maakt een lekkend gat niet dicht: de blijvende rek daalt nooit bij een ongewijzigde spleet', () => {
    const lp = lekParams();
    const trek = (v: number) => {
      const o = maak('pp5_h13_rond', {}, { noiseFloorS: 10, tearForce: 4.5, cutThroughForce: 3 });
      const b = hap(o);
      breng(o, b, 680);
      const th = b.phiX + 25;
      draai(o, b.c, b.from, th);
      const off: Vec3 = [b.c[0] + 0.55, b.c[1], b.c[2]];
      schuif(o, b.c, off, th);
      schuif(o, off, b.c, th);
      draai(o, b.c, th, b.to);
      const n = Math.sqrt(1.04);
      let c: Vec3 = [...b.c];
      const rek: number[] = [];
      for (let i = 0; i < 4000 && o.sim.phase === 'doorhalen'; i++) {
        c = [c[0] + (v * FRAME) / n, c[1] + (0.2 * v * FRAME) / n, c[2]];
        o.sim.update(FRAME, c, b.to);
        rek.push(o.sim.drukproef().gaten[1]?.rek ?? 0);
      }
      return { o, rek };
    };
    const lage = trek(3);
    const hoge = trek(4);
    for (const [naam, r] of [['3 mm/s', lage], ['4 mm/s', hoge]] as const) {
      expect(r.o.sim.stitches.length, naam).toBe(1);
      expect(r.o.sim.holes[1]?.length, naam).toBe(1);
      r.rek.forEach((x, i) => expect(x, `${naam} stap ${i}`).toBeGreaterThanOrEqual(r.rek[i - 1] ?? 0));
      expect(r.o.sim.drukproef().gaten[1]?.klasse, naam).toBe('lekt');
    }
    // More load never leaves less stretch.
    expect(hoge.rek[hoge.rek.length - 1] as number).toBeGreaterThanOrEqual(lage.rek[lage.rek.length - 1] as number);
    expect(lp.rekBlijvend).toBeGreaterThan(0);
  }, 240_000);

  it('Tegenlezing T1 en T3: na een scheur begint de rek opnieuw (beide bronnen); een gat dat een ulp boven zijn lekdruk lekt, toont geen nul', () => {
    const lp = lekParams();
    const o = uitDeBoog([3, 0, 0], 'blijft');
    expect(o.sim.holes[0]?.length).toBeGreaterThan(1);
    const u = o.sim.gatPiek[0] as number;
    expect(o.sim.drukproef().gaten[0]?.rek).toBe((lp.rekBlijvend * Math.max(0, u - lp.rekDrempel) * o.p.tearForce) / o.p.lateralK);
    const s = needleSpec('pp5_h13_rond');
    const t = weefsel(goed());
    const g: Gat = { w: s.hole, draad: s.suture, piek: 0.1605, spleet: 0 };
    const p = gatUitslag(g, t, lp).lekdruk;
    const net = gatUitslag(g, t, lp, p * (1 + 2 ** -52));
    const regel = drukproefRegels({ druk: p * (1 + 2 ** -52), gaten: [net], lekken: 1, melding: '' })[0] as string;
    expect(net.klasse).toBe('lekt');
    expect(regel).not.toMatch(/ 0 ml\/min/);
  }, 60_000);

  it('B2 na opnieuw prikken op de losse rand tellen twee gaten van een gelukte steek mee, met behoud van de eerdere melding', () => {
    const e = inEdge(60, 150, {
      holder: true, noiseFloorS: 5, parkeer: 310, grijp: true,
      na: (e, c, start) => {
        const { sim, at } = e;
        sim.pullThrough();
        const f = { ...at, open: 4 };
        const go = (x: number, y: number, a: number, dt = FRAME) => sim.update(dt, [c[0] + x, c[1] + y, c[2]], a, 0, 0, f);
        for (let i = 0; i < 60; i++) go(0, 10, start);
        for (let i = 0; i <= 40; i++) go(0, 10 - (10 * i) / 40, start);
        for (let i = 1; i <= 150; i++) go(0, 0, start + i, 1 / 45);
        for (let i = 1; i <= 12; i++) go(i / 12, 0, start + 150);
      },
    });
    e.sim.pullThrough();
    e.sim.finish();
    expect(e.sim.stitches.length).toBe(1);
    expect(e.sim.gatDraad).toEqual([true, true]);
    const d = e.sim.drukproef();
    expect(d.gaten.map((g) => g.klasse)).not.toContain('niet_beoordeeld');
    expect(d.gaten.every((g) => g.draad)).toBe(true);
    expect(d.gaten.map((g) => g.klasse)).toEqual(['lekt', 'lekt']);
    expect(d.melding).toMatch(/2 van de 2 gaten lekken/);
    // The earlier bite that could not be judged is still said, apart.
    expect(e.sim.metrics().find((m) => m.id === 'pincet_niet_beoordeeld')?.value).toBe(1);
    // The other order: a bite the model could not judge after a completed stitch (its holes are flagged then) leaves the
    // verdict of the stitch that lies in them alone.
    (e.sim as unknown as { gatNietBeoordeeld: boolean[] }).gatNietBeoordeeld.fill(true);
    expect(e.sim.drukproef().gaten.map((g) => g.klasse)).toEqual(['lekt', 'lekt']);
  }, 240_000);

  it('B3 dezelfde rechte draadbeweging geeft bij elke beeldsnelheid dezelfde piek en klasse (ook 10 Hz tegen 1000 Hz)', () => {
    for (const speed of [10.464, 150]) {
      const ref = draadTrekken([1, 0.2, 0], speed, { noiseFloorS: 5 }, 1000, 310);
      const piek = ref.sim.gatPiek[1] as number;
      for (const rate of [...RATES, 'reeks'] as Frames[]) {
        const o = draadTrekken([1, 0.2, 0], speed, { noiseFloorS: 5 }, rate, 310);
        expect(Math.abs((o.sim.gatPiek[1] as number) - piek) / piek, `${speed} mm/s, ${rate}`).toBeLessThan(1e-5);
        expect(o.sim.drukproef().gaten.map((g) => g.klasse), `${speed} mm/s, ${rate}`).toEqual(ref.sim.drukproef().gaten.map((g) => g.klasse));
      }
    }
  }, 480_000);

  it('B4 paneel en debrief tonen per beoordeeld gat lekdruk én stroom, en een positieve stroom staat nooit als nul', () => {
    const o = uitDeBoog([0.47, 0, 0], 'blijft', 1, 'pp5_h13_rond');
    const lp = lekParams();
    const d = o.sim.drukproef();
    const regels = drukproefRegels(d);
    d.gaten.forEach((g, i) => {
      expect(regels[i], `gat ${i + 1}`).toMatch(/mmHg/);
      expect(regels[i], `gat ${i + 1}`).toMatch(/ml\/min/);
      if (g.stroom > 0 && g.stroom < 0.01) expect(regels[i], `gat ${i + 1}`).not.toMatch(/\b0,00 ml\/min/);
    });
    expect(lp.proefdruk).toBeGreaterThan(0);
    for (const k of ['klein', 'groot'] as const) {
      const g: Gat = k === 'klein' ? { w: 0.274, spleet: 0, piek: 0, draad: 0.1237 } : { w: 0.8, spleet: 0, piek: 0, draad: 0.1237 };
      const t: Weefsel = { young: 0.05, nu: 0.45, lateralK: 1.5, tearForce: 3.5, kanaal: 4 };
      const u = gatUitslag(g, t, lp);
      const r = drukproefRegels({ druk: lp.proefdruk, gaten: [u], lekken: u.klasse === 'lekt' ? 1 : 0, melding: '' })[0] as string;
      expect(r, k).toMatch(/lekdruk/);
      expect(r, k).toMatch(/ml\/min/);
    }
    // Flow positive but small, and a leak pressure positive but small: shown as "< 0,01", never as zero.
    const klein = drukproefRegels({ druk: 30, gaten: [{ ...gatUitslag({ w: 0.274, spleet: 0, piek: 0, draad: 0.1237 }, { young: 0.05, nu: 0.45, lateralK: 1.5, tearForce: 3.5, kanaal: 4 }, lp), lekdruk: 0.004, stroom: 0.0003, klasse: 'lekt', oorzaak: 'oprekking' }], lekken: 1, melding: '' })[0] as string;
    expect(klein).toMatch(/lekdruk < 0,01 mmHg/);
    expect(klein).toMatch(/< 0,01 ml\/min/);
    expect(klein).not.toMatch(/\b0,00\b/);
    // The same for the closed hole: its leak pressure and its flow (zero).
    expect(regels.find((r) => /dicht in deze proef/.test(r))).toMatch(/lekdruk [\d,]+ mmHg · 0 ml\/min/);
    const note = o.sim.metrics().find((m) => m.id === 'drukproef_model')?.note ?? '';
    expect(note).toMatch(/viscositeit/);
    expect(note).toMatch(/dichtheid/);
  }, 120_000);

  it('B5 op de eigen lekdruk is het gat dicht en net erboven lekt het; precies passend is dicht', () => {
    const lp = lekParams();
    const o = goed();
    const t = weefsel(o);
    const s = needleSpec('pp5_h13_rond');
    const g: Gat = { w: s.hole, draad: s.suture, piek: 0.1605, spleet: 0 };
    const p = gatUitslag(g, t, lp).lekdruk;
    expect(gatUitslag(g, t, lp, p - 1e-8).klasse).toBe('dicht');
    expect(gatUitslag(g, t, lp, p).klasse).toBe('dicht');
    expect(gatUitslag(g, t, lp, p + 1e-8).klasse).toBe('lekt');
    const exact = gatUitslag({ ...g, w: s.suture / lp.terugveer, piek: 0 }, t, lp, 0);
    expect(exact.klasse).toBe('dicht');
    expect(exact.oorzaak).toBeNull();
    // Exactly fitting opens under any pressure above zero; one wider than the thread is open at rest; no thread is open.
    expect(gatUitslag({ ...g, w: s.suture / lp.terugveer, piek: 0 }, t, lp, 1e-6).klasse).toBe('lekt');
    expect(gatUitslag({ ...g, w: (1.01 * s.suture) / lp.terugveer, piek: 0 }, t, lp, 0).klasse).toBe('lekt');
    expect(gatUitslag({ ...g, draad: 0 }, t, lp, 0).klasse).toBe('lekt');
  }, 60_000);

  it('B6 een positief oneindige scheurkracht, doorsnijkracht of zijwaartse stijfheid is een startfout met het id', () => {
    const spec = needleSpec('pp5_h13_rond');
    for (const key of ['lateralK', 'tearForce', 'cutThroughForce'] as const) {
      const p: OrParams = { ...withNeedle(orParams(), spec), noiseFloorS: 1, [key]: Number.POSITIVE_INFINITY };
      expect(() => new OrSim(p, 'T1', 4242, { needle: spec, holder: holderSpec() }), key).toThrow(new RegExp(OR_PARAM_IDS[key].replace(/\./g, '\\.')));
    }
  });
});
