/**
 * Review R11.1 (issue #57) on round 11.1, findings B1–B7. Every test here replays the reviewer's probe with his input
 * and failed on `main` 0838203 before the fix.
 */
import { describe, expect, it } from 'vitest';
import { forcepsSpec, holderSpec, needleSpec, withNeedle, type NeedleId } from './needles';
import { KussenToestand } from './kussen';
import { orParams } from './params';
import { OrSim, type OrOptions, type OrParams, type Vec3 } from './sim';

/** The fixed step of the physics (s). */
const H = 1 / 120;

/** The reviewer's attempt: register values, noise floor 1 s, needle holder and forceps. */
function make(task: 'T0' | 'T1', id: NeedleId = 'pp5_h13_rond', opts: Partial<OrOptions> = {}) {
  const needle = needleSpec(id);
  const p: OrParams = { ...withNeedle(orParams(), needle), noiseFloorS: 1 };
  const setup = { needle, holder: holderSpec(), forceps: forcepsSpec() };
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
        // A patch cannot be in two places: the drawn pad meets both halfway (A281), and says so through `evenwicht().volg`.
        expect(k.vlekVerplaatsing('op')).toBeCloseTo(-0.05, 5);
        expect(k.evenwicht().volg).toBeCloseTo(0.25, 5);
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
    expect(k.vlekVerplaatsing('g00')).toBeCloseTo(0.25, 5);
    expect(k.vlekVerplaatsing('g01')).toBeCloseTo(-0.3, 5);
    expect(k.vlekVerplaatsing('g02')).toBeCloseTo(0.2, 5);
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
