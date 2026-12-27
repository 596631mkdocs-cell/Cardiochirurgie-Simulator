/**
 * Review R11.1 (issue #57) on round 11.1, findings B1–B7. Every test here replays the reviewer's probe with his input
 * and failed on `main` 0838203 before the fix.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AnnulusTask, driveBite, mvParams, planBite, type BitePlan } from './annulus';
import { readExport } from './attempt';
import { padBite } from './holder';
import { forcepsSpec, holderSpec, needleSpec, withNeedle, type NeedleId } from './needles';
import { KussenToestand } from './kussen';
import { orParams } from './params';
import { OK_MODEL, OrSim, type OrOptions, type OrParams, type Vec3 } from './sim';

/** The fixed step of the physics (s). */
const H = 1 / 120;

/** The reviewer's attempt: register values, noise floor 1 s, needle holder and forceps. */
function make(task: 'T0' | 'T1', id: NeedleId = 'pp5_h13_rond', opts: Partial<OrOptions> = {}) {
  const needle = needleSpec(id);
  const p: OrParams = { ...withNeedle(orParams(), needle), noiseFloorS: 1 };
  const setup = { needle, holder: holderSpec(), forceps: forcepsSpec(task) };
  const sim = new OrSim(p, task, 4242, { ...setup, ...opts });
  /** Needle centre for a tip at (x, y, z) with theta 180°. */
  const c = (x: number, y: number, z: number): Vec3 => [x, y, z + p.needleRadius];
  const warm = (q: Vec3) => { for (let i = 0; i < 80; i++) sim.update(2 * H, q, 180); };
  return { sim, p, setup, c, warm };
}

const finite = (v: Float64Array) => v.every((x) => Number.isFinite(x));
const maxDiff = (a: Float64Array, b: Float64Array) => a.reduce((m, v, i) => Math.max(m, Math.abs(v - (b[i] as number))), 0);

describe('Review R11.1 B1: samenvallende contactvoorwaarden', () => {
  /** A pad state of the same mesh with the given pressing couplings (each its own instrument). */
  function pressed(base: KussenToestand, list: { x: number; z: number; depth: number }[]) {
    const k = new KussenToestand(base.mesh, base.minVolume);
    k.begin();
    list.forEach((c, i) => k.couple(`i${i}`, { role: `i${i}`, comp: 1, deep: false, x: c.x, z: c.z, target: -c.depth, oneSided: true }));
    return k;
  }
  const sound = (k: KussenToestand, label: string) => {
    expect(finite(k.knopen()), label).toBe(true);
    expect(Number.isFinite(k.energie()), label).toBe(true);
    expect(k.energie(), label).toBeGreaterThanOrEqual(0);
    expect(k.kleinsteVolume(), label).toBeGreaterThanOrEqual(k.minVolume * (1 - 1e-9));
    expect(k.evenwicht().rest, label).toBeLessThanOrEqual(1e-8);
  };

  it('B1 proef: naaldpunt en gesloten pincet op exact dezelfde plek geven een eindige maas', () => {
    const { sim, setup, c, warm } = make('T0');
    warm(c(0, 1, -3.5));
    for (let i = 0; i < 3; i++) sim.update(2 * H, c(0, -0.1, -3.5), 180);
    const alone = sim.kussen!.knopen();
    const fp = { ...setup.forceps.start, p: sim.tip(), open: 0 };
    for (let i = 0; i < 3; i++) sim.update(2 * H, c(0, -0.1, -3.5), 180, 0, 0, fp);
    const k = sim.kussen!;
    sound(k, 'proef');
    // Two instruments at the same depth on the same spot dent the pad like one of them.
    expect(maxDiff(k.knopen(), alone)).toBeLessThanOrEqual(1e-6);
    expect(k.energie()).toBeGreaterThan(0);
    expect(Number.isFinite(sim.force.tissue) && Number.isFinite(sim.forcepsForce)).toBe(true);
  });

  it('B1 bijna: dezelfde plek en vlak ernaast, op gelijke en verschillende diepte: eindig, minimumvolume, en het beeld van de diepste', () => {
    const { sim } = make('T0');
    const base = sim.kussen!;
    const [x, z] = [0.37, -3.5];
    for (const d of [0, 1e-13, 1e-10, 1e-8, 1e-6, 1e-4, 1e-2]) {
      for (const [da, db] of [[0.1, 0.1], [0.1, 0.3], [0.3, 0.1], [0.5, 0.5], [1, 3], [5, 5]] as const) {
        const label = `afstand ${d}, dieptes ${da} en ${db}`;
        const k = pressed(base, [{ x, z, depth: da }, { x: x + d, z, depth: db }]);
        sound(k, label);
        // The deeper instrument alone gives the same picture: the shallower one rests in its dent.
        const deep = da >= db ? { x, z, depth: da } : { x: x + d, z, depth: db };
        const one = pressed(base, [deep]);
        expect(maxDiff(k.knopen(), one.knopen()), label).toBeLessThanOrEqual(1e-5 + 2 * d * Math.max(da, db));
        expect(k.energie(), label).toBeCloseTo(one.energie(), 5);
        // Each instrument's own force does not depend on the other (11.1): bit-equal.
        expect(k.force('i0', 'i0'), label).toBe(pressed(base, [{ x, z, depth: da }]).force('i0', 'i0'));
      }
    }
  });

  it('B1 andere volgorde en drie: de uitkomst hangt niet af van de volgorde van de instrumenten', () => {
    const { sim } = make('T0');
    const base = sim.kussen!;
    const a = { x: 0.37, z: -3.5, depth: 0.2 };
    const b = { x: 0.37, z: -3.5, depth: 0.6 };
    const c = { x: 0.37, z: -3.5, depth: 0.4 };
    const ref = pressed(base, [b]).knopen();
    for (const list of [[a, b], [b, a], [a, b, c], [c, a, b], [b, c, a]]) {
      const k = pressed(base, list);
      sound(k, JSON.stringify(list.map((q) => q.depth)));
      expect(maxDiff(k.knopen(), ref)).toBeLessThanOrEqual(1e-5);
    }
  });

  it('B1 afhankelijk zonder samenvallen: drie vlekken op één roosterlijn, de middelste halverwege', () => {
    const { sim } = make('T0');
    const base = sim.kussen!;
    const q = base.mesh.spec.lattice;
    const z = -Math.round(3.5 / q) * q;
    // The patch halfway between two lattice points is exactly the mean of their two patches: three conditions, rank two.
    for (const depths of [[0.2, 0.2, 0.2], [0.2, 0.5, 0.2], [0.5, 0.1, 0.5], [0.3, 0.2, 0.1]] as const) {
      const k = pressed(base, depths.map((depth, i) => ({ x: (i * q) / 2, z, depth })));
      sound(k, depths.join());
      // The set really is dependent (tegenlezing T6): the hard solve meets a zero pivot.
      expect(k.conditie, depths.join()).toBe(0);
      // Every patch is pressed at least as deep as its instrument (to the softness of the dependent solution).
      depths.forEach((depth, i) => expect(k.vlekVerplaatsing(`i${i}`), `${depths.join()} vlek ${i}`).toBeLessThanOrEqual(-depth + 1e-5));
    }
  });

  it('B1 tegengesteld: van onderen getild en van boven gedrukt op dezelfde vlek blijft eindig en komt halverwege uit', () => {
    const { sim } = make('T0');
    const base = sim.kussen!;
    const [x, z] = [0.37, -3.5];
    for (const d of [0, 1e-13, 1e-10, 1e-8, 1e-6, 1e-4, 1e-2]) {
      const k = new KussenToestand(base.mesh, base.minVolume);
      k.begin();
      k.couple('op', { role: 'op', comp: 1, deep: false, x, z, target: 0.2, oneSided: true });
      k.couple('neer', { role: 'neer', comp: 1, deep: false, x: x + d, z, target: -0.3, oneSided: true });
      sound(k, `afstand ${d}`);
      if (d === 0) {
        // A patch cannot be in two places: the couplings give way as springs and the drawn pad meets both halfway, a
        // tenth nearer to rest (A281: (0,2 − 0,3) / 2,2), and says so through `evenwicht().volg`.
        expect(k.vlekVerplaatsing('op')).toBeCloseTo(-0.1 / 2.2, 5);
        expect(k.evenwicht().volg).toBeCloseTo(0.3 - 0.1 / 2.2, 5);
        expect(k.meegeving).toBe(0.2);
      }
    }
  });

  it('B1 twee gaten op dezelfde plek met een andere stand: eindig en halverwege', () => {
    const { sim } = make('T0');
    const base = sim.kussen!;
    const k = new KussenToestand(base.mesh, base.minVolume);
    k.begin();
    for (const [g, t] of [['g0', [0.4, -0.2, 0.1]], ['g1', [0.1, -0.4, 0.3]]] as const) {
      t.forEach((target, comp) => k.couple(g, { role: `${g}${comp}`, comp: comp as 0 | 1 | 2, deep: true, x: 1.1, z: -3.2, target, oneSided: false }));
    }
    sound(k, 'gaten');
    // Halfway, a tenth nearer to rest (the couplings give way as springs, A281); the three directions mix a little.
    expect(k.vlekVerplaatsing('g00')).toBeCloseTo(0.5 / 2.2, 4);
    expect(k.vlekVerplaatsing('g01')).toBeCloseTo(-0.6 / 2.2, 4);
    expect(k.vlekVerplaatsing('g02')).toBeCloseTo(0.4 / 2.2, 4);
  });

  /** Two couplings that contradict each other at distance d: lifted from below and pressed from above. */
  const fight = (base: KussenToestand, up: number, down: number, d: number, [x, z] = [0.37, -3.5]) => {
    const k = new KussenToestand(base.mesh, base.minVolume);
    k.begin();
    k.couple('op', { role: 'op', comp: 1, deep: false, x, z, target: up, oneSided: true });
    k.couple('neer', { role: 'neer', comp: 1, deep: false, x: x + d, z, target: -down, oneSided: true });
    return k;
  };

  it('B1 geen sprong (tegenlezing T2): tegengestelde contacten die naar elkaar toe schuiven geven een beeld dat geleidelijk verandert', () => {
    const { sim } = make('T0');
    const base = sim.kussen!;
    // From 6 mm apart to the same place: every step a tenth closer, in steps of a hundredth from 2 to 0,2 mm (where the
    // couplings start to give way), then every step a sixth closer, then the last hair's breadths.
    const STEP_PER_MM = 12;
    const ds: number[] = [];
    for (let d = 6; d > 2; d /= 1.1) ds.push(d);
    for (let d = 2; d > 0.2; d /= 1.01) ds.push(d);
    for (let d = 0.2; d > 1e-7; d /= 1.2) ds.push(d);
    ds.push(1e-8, 1e-10, 1e-13, 0);
    for (const [up, down] of [[0.2, 0.3], [1, 1], [0.05, 2]] as const) {
      const alone = pressed(base, [{ x: 0.37, z: -3.5, depth: up }]).energie() + pressed(base, [{ x: 0.37, z: -3.5, depth: down }]).energie();
      let prev: { u: Float64Array; d: number } | null = null;
      for (const d of ds) {
        const label = `${up}/−${down} op ${d} mm`;
        const k = fight(base, up, down, d);
        sound(k, label);
        // Two instruments that work against each other store a bounded energy: about that of the two apart once they
        // are within half a millimetre, never the twenty times of hard conditions a hair apart.
        expect(k.energie(), label).toBeLessThanOrEqual((d <= 0.5 ? 1.5 : 12) * alone);
        // Displacements of a few tenths never need the limiter (A271): the picture is not scaled away.
        if (up + down <= 0.5) expect(k.begrenzing(), label).toBe(1);
        const u = Float64Array.from(k.verplaatsing());
        // No jump: between neighbouring distances no point of the pad moves more than the instrument's own step asks for
        // (per millimetre the patch moves, at most twelve times what is asked: the steepest part is where the couplings
        // start to give way, between 1 and 0,6 mm), plus a hair.
        if (prev) {
          expect(maxDiff(u, prev.u), label).toBeLessThanOrEqual((STEP_PER_MM * (prev.d - d) + 0.002) * (up + down));
        }
        prev = { u, d };
      }
    }
    // Far apart nothing gives way: the hard solution, each patch exactly on its instrument.
    const far = fight(base, 0.2, 0.3, 6);
    expect(far.meegeving).toBe(0);
    expect(far.evenwicht().volg).toBeLessThanOrEqual(1e-9);
  });

  it('B1 eens (tegenlezing T2): contacten die elkaar niet tegenwerken worden exact gehaald, hoe dicht ze ook bij elkaar liggen', () => {
    const { sim } = make('T0');
    const base = sim.kussen!;
    for (const d of [0, 1e-6, 1e-3, 0.1, 0.5, 1, 2, 4]) for (const [da, db] of [[0.3, 0.3], [0.3, 0.6], [2, 0.1]] as const) {
      const label = `afstand ${d}, dieptes ${da} en ${db}`;
      const k = pressed(base, [{ x: 0.37, z: -3.5, depth: da }, { x: 0.37 + d, z: -3.5, depth: db }]);
      sound(k, label);
      // Nothing gives way beyond the hair of an exactly dependent set, and no instrument is left above its dent.
      expect(k.strijd, label).toBeLessThanOrEqual(1 + 1e-9);
      expect(k.meegeving, label).toBeLessThanOrEqual(1e-6);
      expect(k.vlekVerplaatsing('i0'), label).toBeLessThanOrEqual(-da * k.begrenzing() * (1 - 1e-5));
      expect(k.vlekVerplaatsing('i1'), label).toBeLessThanOrEqual(-db * k.begrenzing() * (1 - 1e-5));
    }
  });

  it('B1 energie (tegenlezing T6): de energie is die van de getekende verplaatsing, ook als contacten meegeven of het beeld begrensd is', () => {
    const { sim } = make('T0');
    const base = sim.kussen!;
    const cases: [string, KussenToestand][] = [
      ['één', pressed(base, [{ x: 0.37, z: -3.5, depth: 0.5 }])],
      ['eens op één plek', pressed(base, [{ x: 0.37, z: -3.5, depth: 0.5 }, { x: 0.37, z: -3.5, depth: 0.5 }])],
      ['begrensd', pressed(base, [{ x: 0.37, z: -3.5, depth: 5 }, { x: 1.4, z: -3.5, depth: 5 }])],
      ['tegengesteld op één plek', fight(base, 0.2, 0.3, 0)],
      ['tegengesteld op 0,5 mm', fight(base, 0.2, 0.3, 0.5)],
      ['tegengesteld op 0,75 mm', fight(base, 1, 1, 0.75)],
      ['tegengesteld op 6 mm', fight(base, 0.2, 0.3, 6)],
    ];
    for (const [label, k] of cases) {
      // ½ u·K u, computed from the displacement without the couplings.
      const u = k.verplaatsing();
      const f = base.mesh.elasticForce(u);
      let e = 0;
      for (let i = 0; i < u.length; i++) e += ((u[i] as number) * (f[i] as number)) / 2;
      expect(e, label).toBeGreaterThan(1e-5);
      expect(Math.abs(k.energie() - e), label).toBeLessThanOrEqual(1e-9 * e + 1e-12);
    }
    // The cases cover a hard state, a limited one and states that give way.
    expect(cases.map(([, k]) => k.meegeving > 1e-6)).toEqual([false, false, false, true, true, true, false]);
    expect((cases[2] as [string, KussenToestand])[1].begrenzing()).toBeLessThan(1);
  });

  it('B1 gewone hap: de naaldvoerder naast het insteekgat en een drukkend pincet geven nergens mee (het beeld van 11.1)', () => {
    // The jaws of the holder press the tissue beside the hole the needle holds: the hardest two couplings of an ordinary
    // bite work against each other. They are drawn as hard conditions, as in 11.1: nothing gives way.
    for (const id of ['pp5_h13_rond'] as const) {
      const { sim, p, setup } = make('T1', id);
      const plan = padBite(p, sim.marker(0).entry[0], 2);
      const fp = { ...setup.forceps.start, p: [plan.c[0] + 3, -0.5, 1.5] as Vec3, open: 4 };
      let worst = 0;
      let jaws = 0;
      const frame = (c: Vec3, theta: number) => {
        sim.update(1 / 45, c, theta, 0, 0, fp);
        const k = sim.kussen!;
        k.verplaatsing();
        worst = Math.max(worst, k.strijd);
        if (sim.deform.jaws) jaws++;
        expect(k.meegeving, `${id} ${sim.phase} strijd ${k.strijd}`).toBe(0);
        expect(k.evenwicht().volg, `${id} ${sim.phase}`).toBeLessThanOrEqual(1e-9);
      };
      for (let i = 1; i <= 40; i++) frame([plan.c[0], plan.c[1] + 10 - (10 * i) / 40, plan.c[2]], plan.phiE - 8);
      for (let th = plan.phiE - 8; th < plan.phiX + 15; th += 1) frame(plan.c, th);
      // The case is the one meant: the needle went in, the jaws pressed beside it, and the couplings did work against each other.
      expect(jaws, id).toBeGreaterThan(10);
      expect(sim.events.some((e) => e.kind === 'insteek'), id).toBe(true);
      expect(worst, id).toBeGreaterThan(3);
      expect(worst, id).toBeLessThan(8);
    }
  });

  it('B1 één instrument met twee koppelingen op dezelfde vlek (tweede tegenlezing): de kracht blijft eindig en wordt gedeeld', () => {
    const { sim } = make('T0');
    const base = sim.kussen!;
    const [x, z] = [0.37, -3.5];
    const alone = pressed(base, [{ x, z, depth: 0.3 }]).force('i0', 'i0');
    expect(Math.abs(alone)).toBeGreaterThan(1e-3);
    const k = new KussenToestand(base.mesh, base.minVolume);
    k.begin();
    for (const role of ['a', 'b']) k.couple('g', { role, comp: 1, deep: false, x, z, target: -0.3, oneSided: false });
    // The two rows of this one instrument are the same: no single hard solution. Together they carry what one would.
    const [a, b] = [k.force('g', 'a'), k.force('g', 'b')];
    expect(Number.isFinite(a) && Number.isFinite(b)).toBe(true);
    expect(Math.abs(a + b - alone)).toBeLessThanOrEqual(1e-5 * Math.abs(alone));
    expect(Math.abs(a - b)).toBeLessThanOrEqual(1e-9 * Math.abs(alone));
  });

  it('B1 label (tweede tegenlezing): het paneel zegt dat het getekende kussen een benadering is waar instrumenten elkaar tegenwerken', () => {
    const { sim } = make('T1');
    const note = sim.metrics().find((m) => m.id === 'weefselmodel')?.note ?? '';
    expect(note).toMatch(/tegenwerken/);
    expect(note).toMatch(/klem zit, is niet gemodelleerd/);
  });

  it('B1 in de simulatie: het pincet op, vlak naast en dieper of ondieper dan de naaldpunt, in T0 en T1', () => {
    for (const task of ['T0', 'T1'] as const) {
      for (const d of [0, 1e-12, 1e-7, 1e-3]) for (const dy of [0, -0.2, 0.05]) {
        const { sim, setup, c, warm } = make(task);
        warm(c(0, 1, -3.5));
        for (let i = 0; i < 3; i++) sim.update(2 * H, c(0, -0.1, -3.5), 180);
        const tip = sim.tip();
        const fp = { ...setup.forceps.start, p: [tip[0] + d, tip[1] + dy, tip[2]] as Vec3, open: 0 };
        for (let i = 0; i < 3; i++) {
          sim.update(2 * H, c(0, -0.1, -3.5), 180, 0, 0, fp);
          const label = `${task} afstand ${d} hoogte ${dy} beeld ${i}`;
          sound(sim.kussen!, label);
          expect(Number.isFinite(sim.force.tissue) && Number.isFinite(sim.force.needle) && Number.isFinite(sim.forcepsForce), label).toBe(true);
        }
      }
    }
  });
});

describe('Review R11.1 B2: een risicostructuur wordt per fysicastap beoordeeld', () => {
  /** The reviewer's task: MA with the 2-0 needle, a posterior bite at 270°, 2 mm from the hinge, 4 mm deep. */
  function task() {
    const t = new AnnulusTask(mvParams(), undefined, 1, { needle: needleSpec('pe2_h19_rond'), holder: holderSpec(), forceps: forcepsSpec('MA') });
    t.skipLandmarks();
    for (let i = 0; i < 80; i++) t.update(2 * H, [0, 20, -2], 200);
    const b = planBite(t.annulus, t.sim.p.needleRadius, 270, 2, 4, 0, 1);
    return { t, b };
  }
  type Pose = { c: Vec3; theta: number };
  /** Frame durations (s) that cover 0,1 s: n equal frames, or an irregular series cut to fit. */
  const series = (n: number | 'reeks'): number[] => {
    if (n !== 'reeks') return Array.from({ length: n }, () => 0.1 / n);
    const out: number[] = [];
    let left = 0.1;
    for (const ms of [4, 31, 12, 50, 8]) {
      const d = Math.min(ms / 1000, left);
      if (d > 0) out.push(d);
      left -= d;
    }
    return out;
  };
  /** Three motions of 0,1 s, each straight from one pose to another: what the task reports per frame series. */
  const MOTIONS: Record<string, { start: (t: AnnulusTask, b: BitePlan) => Pose; end: (b: BitePlan) => Pose; inAtEnd: boolean }> = {
    // The reviewer's probe: half-way in the bite, the needle is dragged 12 mm through the coronary sinus.
    'door de structuur': {
      start: (t, b) => { driveBite(t, b, 2 * H, 'in'); return { c: b.c, theta: b.mid }; },
      end: (b) => ({ c: [b.c[0], b.c[1], b.c[2] - 12], theta: b.mid }),
      inAtEnd: true,
    },
    // The beginning of the passage: from above the tissue in one motion in and through the structure.
    'insteek en erdoor': {
      start: (t, b) => { for (let i = 0; i < 10; i++) t.update(2 * H, b.c, b.phiE - 8, b.yaw, b.roll); return { c: b.c, theta: b.phiE - 8 }; },
      end: (b) => ({ c: [b.c[0], b.c[1], b.c[2] - 12], theta: b.mid }),
      inAtEnd: true,
    },
    // The end of the passage: through the structure and out of the tissue within the same motion.
    'erdoor en eruit': {
      start: (t, b) => { driveBite(t, b, 2 * H, 'in'); return { c: b.c, theta: b.mid }; },
      end: (b) => ({ c: [b.c[0], b.c[1] + 6, b.c[2] - 12], theta: b.phiE - 8 }),
      inAtEnd: false,
    },
  };
  function run(name: string, n: number | 'reeks') {
    const m = MOTIONS[name] as (typeof MOTIONS)[string];
    const { t, b } = task();
    const from = m.start(t, b);
    const to = m.end(b);
    const t0 = t.sim.t;
    let done = 0;
    for (const d of series(n)) {
      done += d;
      const f = Math.min(1, done / 0.1);
      t.update(d, [0, 1, 2].map((i) => (from.c[i] as number) + ((to.c[i] as number) - (from.c[i] as number)) * f) as Vec3, from.theta + (to.theta - from.theta) * f, b.yaw, b.roll);
    }
    return {
      hits: t.hits.map((v) => ({ risk: v.risk, t: v.t - t0, attempt: v.attempt })),
      cs: t.passClearance().cs,
      events: t.sim.events.filter((e) => e.kind === 'risico').map((e) => e.t - t0),
      inTissue: t.sim.inTissue,
    };
  }

  /** The same motion in one frame of `span` seconds (then held): how far the way through the tissue is judged. */
  function runIn(name: string, span: number) {
    const m = MOTIONS[name] as (typeof MOTIONS)[string];
    const { t, b } = task();
    m.start(t, b);
    const to = m.end(b);
    const t0 = t.sim.t;
    t.update(span, to.c, to.theta, b.yaw, b.roll);
    for (let i = 0; i < 3; i++) t.update(H, to.c, to.theta, b.yaw, b.roll);
    return { hits: t.hits.map((v) => ({ risk: v.risk, t: v.t - t0 })), cs: t.passClearance().cs, events: t.sim.events.filter((e) => e.kind === 'risico').map((e) => e.t - t0) };
  }
  for (const name of Object.keys(MOTIONS)) {
    it(`B2 binnen één stap, ${name} (tegenlezing T3): dezelfde weg door het weefsel geeft dezelfde treffer en vrije afstand, ook als hij in één stap of een halve wordt afgelegd`, () => {
      const ref = runIn(name, 0.1);
      expect(ref.hits.map((v) => v.risk)).toEqual(['cs']);
      // From above the tissue in one step the point does not prick but slides (the physics, N13): that way stays out.
      for (const span of name === 'insteek en erdoor' ? [0.05, 0.025] : [0.05, 0.025, H, H / 2]) {
        const r = runIn(name, span);
        expect(r.hits.map((v) => v.risk), `${span}`).toEqual(['cs']);
        // The way is judged every quarter of a millimetre; the free distance changes at most as fast as the needle moves.
        expect(Math.abs(r.cs - ref.cs), `${span}`).toBeLessThan(0.15);
        // The moment: at the same part of the motion (the needle is 12 mm under way; a quarter of a millimetre is 2 %).
        // (Second tegenlezing: at the same part of the hand's own motion, also when that took only half a step.)
        expect(Math.abs((r.hits[0] as { t: number }).t / span - (ref.hits[0] as { t: number }).t / 0.1), `${span}`).toBeLessThan(0.05);
        expect(r.events, `${span}`).toEqual(r.hits.map((v) => v.t));
      }
    });
  }

  for (const name of Object.keys(MOTIONS)) {
    it(`B2 ${name}: treffer, tijdstip en vrije afstand zijn gelijk bij 1, 2, 3, 5 en 12 beelden en een onregelmatige reeks`, () => {
      const ref = run(name, 12);
      expect(ref.hits.map((v) => v.risk)).toEqual(['cs']);
      expect(ref.cs).toBeLessThan(0);
      expect(ref.inTissue).toBe((MOTIONS[name] as (typeof MOTIONS)[string]).inAtEnd);
      // The moment lies within the motion, not at the end of the frame.
      expect((ref.hits[0] as { t: number }).t).toBeGreaterThan(0);
      expect((ref.hits[0] as { t: number }).t).toBeLessThan(0.05);
      expect(ref.events).toEqual(ref.hits.map((v) => v.t));
      for (const n of [1, 2, 3, 5, 'reeks'] as const) {
        const r = run(name, n);
        expect(r.hits.map((v) => [v.risk, v.attempt]), `${n}`).toEqual(ref.hits.map((v) => [v.risk, v.attempt]));
        expect((r.hits[0] as { t: number }).t, `${n}`).toBeCloseTo((ref.hits[0] as { t: number }).t, 9);
        expect(r.cs, `${n}`).toBeCloseTo(ref.cs, 9);
        expect(r.events.length, `${n}`).toBe(1);
        expect(r.events[0] as number, `${n}`).toBeCloseTo(ref.events[0] as number, 9);
        expect(r.inTissue, `${n}`).toBe(ref.inTissue);
      }
    });
  }
  /** The needle 12 mm straight through the sinus coronarius, in legs of [ms, part of the way at the end of the frame]. */
  function legsRun(legs: [number, number][], motion: 'door' | 'eruit' = 'door') {
    const { t, b } = task();
    driveBite(t, b, 2 * H, 'in');
    const t0 = t.sim.t;
    const at = (f: number): [Vec3, number] => motion === 'eruit'
      ? [[b.c[0], b.c[1] + 6 * f, b.c[2] - 12 * f], b.mid + (b.phiE - 8 - b.mid) * f]
      : [[b.c[0], b.c[1], b.c[2] - 12 * f], b.mid];
    const frame = (ms: number, f: number) => { const [c, th] = at(f); t.update(ms / 1000, c, th, b.yaw, b.roll); };
    for (const [ms, f] of legs) frame(ms, f);
    for (let i = 0; i < 3; i++) frame(1000 * H, (legs[legs.length - 1] as [number, number])[1]);
    const ms = (v: number) => (v - t0) * 1000;
    const all = t.sim.events.map((e) => e.t);
    return {
      hit: t.hits.filter((h) => h.risk === 'cs').map((h) => ms(h.t)),
      cs: t.passClearance().cs,
      sorted: all.every((v, i) => i === 0 || v >= (all[i - 1] as number)),
      late: t.sim.events.filter((e) => e.t > t0 && (e.kind === 'scheur' || e.kind === 'terug')).map((e) => ms(e.t)),
    };
  }

  it('B2 het tijdstip volgt de hand (tweede tegenlezing): een treffer valt op het moment dat de hand daar was, ook als ze eerst stilhield of daarna stilstaat', () => {
    const slow = legsRun(Array.from({ length: 12 }, (_, i) => [100 / 12, (i + 1) / 12] as [number, number]));
    expect(slow.hit.length).toBe(1);
    // The part of the 12 mm at which the needle reaches the structure (a quarter of a millimetre is 2 %).
    const part = (slow.hit[0] as number) / 100;
    expect(part).toBeGreaterThan(0.15);
    expect(part).toBeLessThan(0.3);
    const cases: [string, [number, number][], number][] = [
      ['in één stap', [[1000 * H, 1]], part * 1000 * H],
      ['in 1 ms, daarna stil', [[1, 1]], part],
      ['in 2 ms, daarna stil', [[2, 1]], 2 * part],
      ['4 ms stil, dan in 1 ms', [[4, 0], [1, 1]], 4 + part],
      ['2 ms stil, in 1 ms, weer stil', [[2, 0], [1, 1], [3, 1]], 2 + part],
    ];
    for (const [label, legs, want] of cases) {
      const r = legsRun(legs);
      const span = (legs.find(([, f]) => f === 1) as [number, number])[0];
      expect(r.hit.length, label).toBe(1);
      expect(Math.abs((r.hit[0] as number) - want), `${label}: ${r.hit[0]} ms, verwacht ${want}`).toBeLessThan(0.04 * span);
      expect(Math.abs(r.cs - slow.cs), label).toBeLessThan(0.15);
      // The events of the attempt stay in the order of their moments.
      expect(r.sorted, label).toBe(true);
    }
  });

  it('B2 heen en terug binnen één stap (tweede tegenlezing): de structuur is geraakt, ook als de naald aan het eind van de stap weer terug is', () => {
    const slow = legsRun([...Array.from({ length: 12 }, (_, i) => [50 / 12, (i + 1) / 12] as [number, number]), ...Array.from({ length: 12 }, (_, i) => [50 / 12, 1 - (i + 1) / 12] as [number, number])]);
    expect(slow.hit.length).toBe(1);
    const part = (slow.hit[0] as number) / 50;
    const r = legsRun([[(1000 * H) / 2, 1], [(1000 * H) / 2, 0]]);
    expect(r.hit.length).toBe(1);
    expect(Math.abs((r.hit[0] as number) - (part * 1000 * H) / 2)).toBeLessThan(0.04 * 1000 * H);
    expect(Math.abs(r.cs - slow.cs)).toBeLessThan(0.15);
    expect(r.sorted).toBe(true);
  });

  it('B2 eruit via het insteekgat (tweede tegenlezing): scheur en terugtrekken vallen op het moment dat de hand de naald eruit trok, niet aan het eind van de stap', () => {
    const r = legsRun([[1, 1]], 'eruit');
    expect(r.late.length).toBeGreaterThan(0);
    // The hand stood still after 1 ms: nothing that the motion did can fall later.
    for (const t of r.late) expect(t).toBeLessThanOrEqual(1 + 1e-9);
    expect(r.sorted).toBe(true);
  });
});

describe('Review R11.1 B3: T0 beoordeelt de eerste aanraking en zet het gat op de plek van de prik', () => {
  /** One physics step of 1/120 s: the tip from (x0, +1) to (x1, −1) at the height of the first target. */
  function sweep(dx0: number, dx1: number, opts: Partial<OrOptions> = {}) {
    const { sim, c, warm } = make('T0', 'pp5_h13_rond', opts);
    const [x, , z] = sim.targets[0] as Vec3;
    warm(c(x + dx0, 1, z));
    const start = sim.t;
    sim.update(H, c(x + dx1, -1, z), 180);
    const at = (kind: string) => sim.events.filter((e) => e.kind === kind).map((e) => ({ f: (e.t - start) / H, text: e.text }));
    return { sim, x, z, start, at };
  }
  /** The tip's x at fraction f of the step. */
  const along = (x: number, dx0: number, dx1: number, f: number) => x + dx0 + (dx1 - dx0) * f;

  it('B3 proef: de punt raakt het oppervlak 7,2 mm naast het doel en eindigt erop: mis, en het gat ligt waar de prik viel', () => {
    const r = sweep(-12, 0);
    expect(r.sim.hits).toEqual([]);
    expect(r.sim.misses).toBe(1);
    const mis = r.at('mis');
    expect(mis.length).toBe(1);
    // The touch height (+0,2 mm) is reached at 40 % of the step, 7,2 mm from the target.
    expect((mis[0] as { f: number }).f).toBeCloseTo(0.4, 6);
    expect((mis[0] as { text: string }).text).toBe('Naast het doel (7,2 mm).');
    const prik = r.at('prik');
    expect(prik.length).toBe(1);
    const f = (prik[0] as { f: number }).f;
    expect(f).toBeGreaterThan(0.5);
    expect(f).toBeLessThan(1);
    expect(r.sim.holes.length).toBe(1);
    const hole = (r.sim.holes[0] as Vec3[])[0] as Vec3;
    expect(hole[0]).toBeCloseTo(along(r.x, -12, 0, f), 9);
    expect(hole[1]).toBe(0);
    expect(hole[2]).toBeCloseTo(r.z, 9);
    expect(Math.abs(hole[0] - r.x)).toBeGreaterThan(4);
    // Events in the order in which they happened.
    const ts = r.sim.events.filter((e) => e.t >= r.start).map((e) => e.t);
    expect(ts).toEqual([...ts].sort((a, b) => a - b));
  });

  it('B3 omgekeerd: de eerste aanraking ligt op het doel, het einde 7,2 mm ernaast: raak, met de afstand van de aanraking', () => {
    const r = sweep(4.8, -7.2);
    expect(r.sim.misses).toBe(0);
    expect(r.sim.hits.length).toBe(1);
    expect((r.sim.hits[0] as { error: number }).error).toBeLessThan(1e-6);
    expect(((r.sim.hits[0] as { t: number }).t - r.start) / H).toBeCloseTo(0.4, 6);
    const doel = r.at('doel');
    expect((doel[0] as { text: string }).text).toBe('Doel 1 geraakt (0,0 mm van het midden).');
    expect((doel[0] as { f: number }).f).toBeCloseTo(0.4, 6);
    const f = (r.at('prik')[0] as { f: number }).f;
    const hole = (r.sim.holes[0] as Vec3[])[0] as Vec3;
    expect(hole[0]).toBeCloseTo(along(r.x, 4.8, -7.2, f), 9);
    expect(Math.abs(hole[0] - r.x)).toBeGreaterThan(1.5);
  });

  it('B3 tussenin: de afstand van de aanraking beslist, ook net binnen en net buiten de tolerantie', () => {
    const { p } = make('T0');
    // The touch lies at 40 % of the way: e mm from the target for a start 4,8 + e to the right.
    for (const [e, hit] of [[p.tolerance - 0.05, true], [p.tolerance + 0.05, false]] as const) {
      const r = sweep(4.8 + e, -7.2 + e);
      expect(r.sim.hits.length, `${e}`).toBe(hit ? 1 : 0);
      expect(r.sim.misses, `${e}`).toBe(hit ? 0 : 1);
      if (hit) expect((r.sim.hits[0] as { error: number }).error).toBeCloseTo(e, 6);
    }
  });

  it('B3 laatste doel: aanraken en doorprikken in één stap telt de prik nog, en de taak eindigt daarna', () => {
    const { sim, c, warm } = make('T0');
    warm(c((sim.targets[0] as Vec3)[0], 1, (sim.targets[0] as Vec3)[2]));
    sim.targets.forEach(([x, , z], i) => {
      for (let k = 0; k < 6; k++) sim.update(H, c(x, 1.5, z), 180);
      if (i < sim.targets.length - 1) for (let k = 0; k < 6; k++) sim.update(H, c(x, 0.1, z), 180);
      else sim.update(H, c(x, -1, z), 180);
      for (let k = 0; k < 6 && !sim.done; k++) sim.update(H, c(x, 1.5, z), 180);
    });
    expect(sim.done).toBe(true);
    expect(sim.hits.length).toBe(sim.targets.length);
    expect(sim.pricks).toBe(1);
    const kinds = sim.events.slice(-3).map((e) => e.kind);
    expect(kinds).toEqual(['doel', 'prik', 'klaar']);
    const ts = sim.events.map((e) => e.t);
    expect(ts).toEqual([...ts].sort((a, b) => a - b));
  });

  it('B3 recht omlaag en traag: een aanraking op het doel blijft raak op 0,0 mm; mutatie zonder interpolatie oordeelt aan het einde van de stap', () => {
    const { sim, c, warm } = make('T0');
    const [x, , z] = sim.targets[0] as Vec3;
    warm(c(x, 1, z));
    for (let i = 1; i <= 30; i++) sim.update(2 * H, c(x, 1 - i / 30, z), 180);
    expect(sim.hits.length).toBe(1);
    expect((sim.hits[0] as { error: number }).error).toBeLessThan(1e-9);
    // The structural switch of N3 (no interpolation) gives the old judgement: the end of the step decides.
    const m = sweep(-12, 0, { kussen: { interpolate: false } });
    expect(m.sim.hits.length).toBe(1);
    expect(((m.sim.holes[0] as Vec3[])[0] as Vec3)[0]).toBeCloseTo(m.x, 9);
  });

  /**
   * Tegenlezing T1: a motion of the tip (relative to the first target) given as a broken line of points, each reached
   * `per` seconds after the one before, in frames of `dt` seconds. What T0 reports.
   */
  function broken(points: [number, number][], per: number, dt: number) {
    const { sim, c, warm } = make('T0');
    const [x, , z] = sim.targets[0] as Vec3;
    const p0 = points[0] as [number, number];
    warm(c(x + p0[0], p0[1], z));
    const start = sim.t;
    const span = per * (points.length - 1);
    const n = Math.round(span / dt);
    for (let k = 1; k <= n; k++) {
      const s = Math.min(points.length - 1 - 1e-12, (k * dt) / per);
      const i = Math.floor(s);
      const f = k === n ? 1 : s - i;
      const a = (k === n ? points[points.length - 2] : points[i]) as [number, number];
      const b = (k === n ? points[points.length - 1] : points[i + 1]) as [number, number];
      sim.update(dt, c(x + a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, z), 180);
    }
    // Hold until the step that contains the end has been played.
    const end = points[points.length - 1] as [number, number];
    for (let k = 0; k < 2; k++) sim.update(H, c(x + end[0], end[1], z), 180);
    const ev = sim.events.filter((e) => e.kind === 'doel' || e.kind === 'mis').map((e) => ({ kind: e.kind, t: e.t - start, text: e.text }));
    return { sim, ev };
  }

  it('B3 gebroken weg (tegenlezing T1): beweegt de hand binnen één stap eerst omlaag en dan opzij, dan telt de plek waar de punt het oppervlak raakte', () => {
    // Down onto the target in half a step, then 2,5 mm sideways at the touch height in the other half.
    const a = broken([[0, 1.5], [0, 0.1], [2.5, 0.1]], H / 2, H / 2);
    expect(a.ev.map((e) => e.kind)).toEqual(['doel']);
    expect((a.sim.hits[0] as { error: number }).error).toBeLessThan(1e-6);
    // The touch height (0,2 mm) is reached at 1,3 of the 1,4 mm of the first half step.
    expect((a.ev[0] as { t: number }).t).toBeCloseTo(((1.3 / 1.4) * H) / 2, 6);
    // The other way round: down 2,5 mm beside the target, then onto it.
    const b = broken([[2.5, 1.5], [2.5, 0.1], [0, 0.1]], H / 2, H / 2);
    expect(b.ev.map((e) => e.kind)).toEqual(['mis']);
    expect((b.ev[0] as { text: string }).text).toBe('Naast het doel (2,5 mm).');
    expect((b.ev[0] as { t: number }).t).toBeCloseTo(((1.3 / 1.4) * H) / 2, 6);
    // The same broken way in frames of a quarter step: the same judgement at the same moment.
    for (const [way, ref] of [[[[0, 1.5], [0, 0.1], [2.5, 0.1]], a], [[[2.5, 1.5], [2.5, 0.1], [0, 0.1]], b]] as const) {
      const r = broken(way as unknown as [number, number][], H / 2, H / 4);
      expect(r.ev.map((e) => [e.kind, e.text])).toEqual(ref.ev.map((e) => [e.kind, e.text]));
      expect((r.ev[0] as { t: number }).t).toBeCloseTo((ref.ev[0] as { t: number }).t, 9);
    }
  });

  it('B3 tik (tegenlezing T1): een tik op het doel en terug binnen één stap telt als aanraking, bij beelden van een halve en van een hele stap', () => {
    const half = broken([[0, 1.5], [0, 0.1], [0, 1.5]], H / 2, H / 2);
    expect(half.ev.map((e) => e.kind)).toEqual(['doel']);
    expect((half.sim.hits[0] as { error: number }).error).toBeLessThan(1e-6);
    const whole = broken([[0, 1.5], [0, 0.1], [0, 1.5]], H, H);
    expect(whole.ev.map((e) => e.kind)).toEqual(['doel']);
    // After the tick the tip is up again: the next touch is a new one.
    for (const r of [half, whole]) {
      const [x, , z] = r.sim.targets[0] as Vec3;
      const c = (dx: number, y: number): Vec3 => [x + dx, y, z + r.sim.p.needleRadius];
      for (let i = 1; i <= 6; i++) r.sim.update(H, c(0, 1.5 - (1.4 * i) / 6), 180);
      expect(r.sim.hits.length + r.sim.misses).toBe(2);
    }
  });
});

describe('Review R11.1 B4: de actuele belasting hoort bij de getekende maas; de piek van het beeld staat er apart naast', () => {
  /** The reviewer's probe: the tip of T1 pressed 0,1 mm at (0, −3,5), then lifted to +0,2 mm in 0,1 s, in n frames. */
  function lift(n: number) {
    const { sim, c, warm } = make('T1');
    warm(c(0, 1, -3.5));
    for (let i = 0; i < 3; i++) sim.update(2 * H, c(0, -0.1, -3.5), 180);
    const before = { ...sim.force };
    const peaks: number[] = [];
    const now: number[] = [];
    for (let i = 1; i <= n; i++) {
      sim.update(0.1 / n, c(0, -0.1 + (0.3 * i) / n, -3.5), 180);
      peaks.push(sim.forcePeak.tissue);
      now.push(sim.force.tissue);
    }
    return { sim, before, peaks, now };
  }

  it('B4 proef: na het optillen in één beeld is de maas vlak en de actuele belasting 0 N; de piek van het beeld blijft apart zichtbaar', () => {
    const r = lift(1);
    expect(r.before.tissue).toBeGreaterThan(0.05);
    expect(r.sim.tip()[1]).toBeCloseTo(0.2, 9);
    expect(r.sim.deform.tent).toBeNull();
    expect(r.sim.kussen!.energie()).toBe(0);
    // What is shown as the load now belongs to the mesh that is drawn now.
    expect(r.sim.force).toEqual({ tissue: 0, needle: 0, kind: 'geen' });
    // The heaviest step of the frame (the first one, the tip still 0,075 mm deep) is kept apart, with its kind.
    expect(r.sim.forcePeak.kind).toBe('indrukken');
    expect(r.sim.forcePeak.tissue).toBeGreaterThan(0.03);
    expect(r.sim.forcePeak.tissue).toBeLessThan(r.before.tissue);
    // The debrief keeps the peak of the attempt.
    expect(r.sim.loadMetric().value).toBeCloseTo(r.before.tissue, 12);
    expect(r.sim.loadMetric().value).toBeGreaterThanOrEqual(r.before.tissue);
    expect(r.sim.loadMetric().note).toContain('indrukken');
  });

  it('B4 beeldsnelheid: 1, 2, 3, 6 en 12 beelden geven dezelfde actuele belasting aan het einde en dezelfde piek over de beweging', () => {
    const ref = lift(12);
    // With one step per frame the peak of a frame is the load of that step.
    expect(ref.peaks).toEqual(ref.now);
    expect(ref.now[ref.now.length - 1]).toBe(0);
    for (const n of [1, 2, 3, 6]) {
      const r = lift(n);
      expect(r.now[n - 1], `${n}`).toBe(0);
      expect(Math.max(...r.peaks), `${n}`).toBeCloseTo(Math.max(...ref.peaks), 12);
      // The load at the end of each frame is that of the step it ended on.
      r.now.forEach((f, i) => expect(f, `${n} beeld ${i}`).toBeCloseTo(ref.now[((i + 1) * 12) / n - 1] as number, 12));
      expect(r.sim.loadMetric().value, `${n}`).toBe(ref.sim.loadMetric().value);
    }
  });

  it('B4 grens binnen het beeld (N10): een prik binnen één beeld staat in de piek van dat beeld, de actuele belasting is die van na de prik', () => {
    const { sim, p, c, warm } = make('T1');
    warm(c(0, 1, -3.5));
    sim.update(0.1, c(0, -1, -3.5), 180);
    expect(sim.events.some((e) => e.kind === 'insteek')).toBe(true);
    const thr = sim.forcePeak.tissue;
    expect(thr).toBeGreaterThan(0.9 * p.punctureForce);
    expect(sim.forcePeak.kind).toBe('indrukken');
    expect(sim.force.tissue).toBeLessThan(thr);
    expect(sim.force.kind).not.toBe('indrukken');
    // A frame without a physics step shows what the last step left.
    const kept = { ...sim.force };
    sim.update(1e-4, c(0, -1, -3.5), 180);
    expect(sim.force).toEqual(kept);
    expect(sim.forcePeak).toEqual(kept);
  });
});

describe('Review R11.1, tegenlezing T4: andere uitkomst, andere modelversie', () => {
  it('Model: een export van vóór het herstel (ok-11.1) speelt af met de melding dat het model anders is, en de uitkomst verschilt ook', () => {
    // The probe of B3 (the tip from 12 mm beside the target onto it in one step), exported on `main` 0838203.
    const file = readFileSync(new URL('./reference/r11-1-t0-voor-herstel.json', import.meta.url), 'utf8');
    expect(createHash('sha256').update(file).digest('hex')).toBe('79859f3c415ad9c79ae2b9fcdbef27dc6eb285c654d6bf094cf449e2acb6db5e');
    const old = JSON.parse(file) as { model: string; events: { text: string }[] };
    expect(old.model).toBe('ok-11.1');
    expect(old.events.map((e) => e.text)).toContain('Doel 1 geraakt (0,0 mm van het midden).');
    expect(OK_MODEL).toBe('ok-10.3a'); // P7 M1 · Q7 R1 · L16 V1 · L24 X1
    const r = readExport(file);
    expect(r.note).toMatch(/ander model van de OK-fysica \(ok-11\.1; dit is ok-10\.3a\)/); // P7 M1 · Q7 R1 · L16 V1 · L24 X1
    expect(r.same).toBe(false);
    expect(r.attempt.sim.events.map((e) => e.text)).toContain('Naast het doel (7,2 mm).');
  });
});

describe('Review R11.1, tegenlezing T8: de vastgelegde weg begint opnieuw als de simulatie de hand terugzet', () => {
  it('Weg: na een beeld waarin de naald is losgelaten (de hand volgt de naald) blijft er geen weg van de oude hand staan', () => {
    const { sim, p } = make('T1');
    for (let i = 0; i < 80; i++) sim.update(2 * H, [0, 12, -4], 200);
    const plan = padBite(p, sim.marker(0).entry[0], 2);
    for (let i = 1; i <= 40; i++) sim.update(2 * H, [plan.c[0], plan.c[1] + 10 - (10 * i) / 40, plan.c[2]], plan.phiE - 8);
    for (let th = plan.phiE - 8; th < (plan.phiE + plan.phiX) / 2; th += 1) sim.update(2 * H, plan.c, th);
    expect(sim.inTissue).toBe(true);
    const trail = () => (sim as unknown as { trail: unknown[] }).trail;
    // A frame that ends within a step leaves the hand's pose of that moment for the next step.
    sim.update(1.5 * H, plan.c, (plan.phiE + plan.phiX) / 2 + 1);
    expect(trail().length).toBe(2);
    sim.update(0.5 * H, plan.c, (plan.phiE + plan.phiX) / 2 + 2);
    expect(sim.release()).toBe(true);
    // Let go: the needle stays in the tissue and the hand is put where the needle is, every frame.
    sim.update(1.5 * H, [plan.c[0], plan.c[1] + 3, plan.c[2]], plan.phiE);
    expect(trail()).toEqual([]);
  });
});
