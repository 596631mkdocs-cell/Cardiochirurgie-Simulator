/**
 * Round 11.2a: wound edges that the forceps grasps and everts (docs/rondes/ronde-11.md, part C, criteria P1–P12). The
 * forceps pulls on a mesh of its own with a cut on the wound (wond.ts); the needle keeps the pad of round 11.1.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { attemptOf, exportAttempt } from './attempt';
import type { ForcepsPose } from './forceps';
import { padBite } from './holder';
import { forcepsSpec, holderSpec, needleSpec, withNeedle } from './needles';
import { orParams } from './params';
import { OrSim, type OrOptions, type OrParams, type Vec3 } from './sim';
import { FRAME } from './test-helpers';

/** A T1 attempt with the forceps, past the noise floor, needle parked high (as in ronde11.test.ts). */
function forcepsAttempt(opts: Partial<OrOptions> = {}) {
  const spec = needleSpec('pp5_h13_rond');
  const forceps = forcepsSpec('T1');
  const p: OrParams = { ...withNeedle(orParams(), spec), noiseFloorS: 1 };
  const sim = new OrSim(p, 'T1', 4242, { needle: spec, holder: holderSpec(), forceps, ...opts });
  const base: ForcepsPose = { ...forceps.start };
  for (let i = 0; i < 80; i++) sim.update(FRAME, [0, 12, -4], 200, 0, 0, base);
  return { sim, p, base };
}

/** A number as it is: JSON has no −0, NaN or Infinity. */
const exact = (x: number): number | string => (Object.is(x, -0) ? '-0' : Number.isFinite(x) ? x : String(x));
const bytes = (a: ArrayLike<number>) => new Uint8Array(Float64Array.from(a).buffer);

/**
 * P7: four attempts in which the forceps never grasps. The needle makes the textbook bite at the first marker; the
 * forceps hovers, presses open inside the bite of an edge, presses closed (closed in the air) across the wound, or closes
 * on the tissue far from the wound.
 */
const P7_SCENARIOS = ['erboven', 'drukt open', 'drukt dicht', 'sluit naast de hap'] as const;
type P7Scenario = (typeof P7_SCENARIOS)[number];
const P7_FILE = new URL('./reference/r11-2-zonder-greep.json', import.meta.url);
/** sha256 of the reference file, made on the base (11.1, commit 7ccdfe4) before any change of round 11.2a. */
const P7_HASH = '9290dc152a475af8683d9fb17db8adfd674e82972fd7739cfe167ac47c8c071b';
/** Where the drawing is sampled: the whole pad, with the wound's own line (z = 0) and both its edges. */
const P7_GRID: [number, number][] = [];
for (let x = -29; x <= 29; x += 2) for (let z = -19; z <= 19; z += 1) P7_GRID.push([x, z]);

function p7Forceps(name: P7Scenario, k: number, x0: number, base: ForcepsPose): ForcepsPose {
  const ramp = (from: number, to: number, a: number, b: number) => from + (to - from) * Math.max(0, Math.min(1, (k - a) / (b - a)));
  if (name === 'erboven') return { ...base, p: [x0 + 3 * Math.cos(k / 20), 2 + Math.sin(k / 15), 3 * Math.sin(k / 20)], turn: 10 * Math.sin(k / 30), open: 4 };
  if (name === 'drukt open') return { ...base, p: [x0 + 2.5 + ramp(0, 2, 60, 160), ramp(3, -0.8, 0, 40), -1.5 + ramp(0, 1, 60, 160)], open: 4 };
  if (name === 'drukt dicht') return { ...base, p: [x0 - 2.5, k < 160 ? ramp(3, -0.8, 12, 50) : ramp(-0.8, 3, 160, 200), ramp(1, -1, 60, 150)], open: k < 205 ? ramp(4, 0, 0, 10) : ramp(0, 4, 205, 215) };
  return { ...base, p: [x0 - 3, ramp(3, -0.5, 0, 40), 6], open: k < 150 ? ramp(4, 0, 60, 70) : ramp(0, 4, 150, 160) };
}

function p7Trace(name: P7Scenario, draw?: (sim: OrSim, x: number, z: number) => Vec3) {
  const f = forcepsAttempt();
  const { sim, base } = f;
  const plan = padBite(f.p, sim.marker(0).entry[0], 2);
  const x0 = plan.c[0];
  const nodes = createHash('sha256');
  const drawn = createHash('sha256');
  const tissue: (number | string)[] = [];
  const needle: (number | string)[] = [];
  const forceps: (number | string)[] = [];
  const kinds: string[] = [];
  let k = 0;
  let sameDrawing = true;
  const frame = (dt: number, c: Vec3, theta: number) => {
    sim.update(dt, c, theta, 0, 0, p7Forceps(name, k, x0, base));
    tissue.push(exact(sim.force.tissue));
    needle.push(exact(sim.force.needle));
    forceps.push(exact(sim.forcepsForce));
    kinds.push(`${sim.force.kind}/${sim.phase}`);
    nodes.update(bytes(sim.kussen!.knopen()));
    if (k % 4 === 0) {
      for (const [x, z] of P7_GRID) {
        const u = sim.kussen!.oppervlak(x, z);
        drawn.update(bytes(u));
        if (draw) {
          const d = draw(sim, x, z);
          if (!Object.is(d[0], u[0]) || !Object.is(d[1], u[1]) || !Object.is(d[2], u[2])) sameDrawing = false;
        }
      }
    }
    k++;
  };
  for (let i = 1; i <= 40; i++) frame(FRAME, [plan.c[0], plan.c[1] + 10 - (10 * i) / 40, plan.c[2]], plan.phiE - 8);
  for (let th = plan.phiE - 8; th < plan.phiX + 15; th += 1) frame(1 / 45, [plan.c[0], plan.c[1], plan.c[2]], th);
  for (let i = 0; i < 20; i++) frame(FRAME, [plan.c[0], plan.c[1], plan.c[2]], plan.phiX + 14);
  sim.finish();
  const json = exportAttempt(attemptOf(sim));
  // The export without the name of the model and without the text of a forceps message (both change in round 11.2a).
  const rest = { ...json, model: undefined, events: json.events.map((e) => (e.kind === 'pincet' ? { ...e, text: null } : e)) };
  return {
    sameDrawing,
    trace: {
      frames: k,
      // The text of a forceps message may change in round 11.2a (P10); its moment and kind may not.
      events: sim.events.map((e) => [exact(e.t), e.kind, e.kind === 'pincet' ? null : e.text]),
      tissue, needle, forceps, kinds,
      nodes: nodes.digest('hex'),
      drawn: drawn.digest('hex'),
      peaks: Object.fromEntries(Object.entries(sim.loadPeaks).map(([key, v]) => [key, exact(v as number)])),
      forcepsPeak: exact(sim.forcepsPeak),
      forcepsPath: exact(sim.forcepsPath),
      closures: sim.forcepsClosures,
      metrics: sim.metrics().filter((m) => !/^pincet_|^weefselmodel$/.test(m.id)).map((m) => [m.id, m.value === null ? null : exact(m.value)]),
      export: createHash('sha256').update(JSON.stringify(rest)).digest('hex'),
    },
  };
}

describe('Ronde 11.2a P7: zonder greep verandert niets', () => {
  it('P7 ongewijzigd: pincet erboven, drukkend (open en dicht) en sluitend naast de hap: krachten, gebeurtenissen, export en tekening bitgelijk aan 11.1', () => {
    const out: Record<string, unknown> = {};
    for (const name of P7_SCENARIOS) out[name] = p7Trace(name).trace;
    const body = JSON.stringify({ base: 'ok-11.1, commit 7ccdfe4', scenarios: out });
    if (process.env.R11_2_SCHRIJF === 'p7') writeFileSync(P7_FILE, body);
    const file = readFileSync(P7_FILE, 'utf8');
    // The reference itself cannot change unseen (les 7, 8).
    expect(createHash('sha256').update(file).digest('hex')).toBe(P7_HASH);
    const ref = JSON.parse(file) as { scenarios: Record<string, Record<string, unknown>> };
    for (const name of P7_SCENARIOS) {
      const now = out[name] as Record<string, unknown>;
      const was = ref.scenarios[name] as Record<string, unknown>;
      // Field by field, so that a difference says where it is.
      for (const key of Object.keys(was)) expect(JSON.stringify(now[key]), `${name}: ${key}`).toBe(JSON.stringify(was[key]));
      expect(Object.keys(now).sort(), name).toEqual(Object.keys(was).sort());
    }
  }, 120_000);
});

/** P12: an attempt of round 11.1 in which the forceps closed on a wound edge and then lifted and tilted (nothing was grasped then). */
const P12_FILE = new URL('./reference/r11-1-pincet-op-rand.json', import.meta.url);
function p12Attempt() {
  const f = forcepsAttempt();
  const { sim, base } = f;
  const park: Vec3 = [0, 12, -4];
  const at = (k: number): ForcepsPose => {
    const ramp = (from: number, to: number, a: number, b: number) => from + (to - from) * Math.max(0, Math.min(1, (k - a) / (b - a)));
    return { ...base, yaw: 90, pitch: ramp(80, 40, 30, 90), p: [-2, k < 30 ? ramp(3, -0.3, 0, 20) : ramp(-0.3, 1.7, 30, 90), -1], open: k < 100 ? ramp(4, 0, 20, 30) : ramp(0, 4, 100, 110) };
  };
  for (let k = 1; k <= 120; k++) sim.update(FRAME, park, 200, 0, 0, at(k));
  sim.finish();
  return sim;
}

describe('Ronde 11.2a P12: de referentie-export van 11.1', () => {
  it('schrijft de export op de basis (alleen met R11_2_SCHRIJF=export)', () => {
    if (process.env.R11_2_SCHRIJF !== 'export') return;
    writeFileSync(P12_FILE, JSON.stringify(exportAttempt(attemptOf(p12Attempt()))));
  });
});
