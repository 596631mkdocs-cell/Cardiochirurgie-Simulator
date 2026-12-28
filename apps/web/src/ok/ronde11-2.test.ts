/**
 * Round 11.2a: wound edges that the forceps grasps and everts (docs/rondes/ronde-11.md, part C, criteria P1–P12). The
 * forceps pulls on a mesh of its own with a cut on the wound (wond.ts); the needle keeps the pad of round 11.1.
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { defaultRegister } from '@dsim/parameters';
import { attemptOf, exportAttempt, readExport } from './attempt';
import type { ForcepsPose } from './forceps';
import { padBite } from './holder';
import { forcepsSpec, holderSpec, needleSpec, withNeedle } from './needles';
import * as THREE from 'three';
import { KussenFout } from './kussen';
import { joinWoundNormals, PAD_COLS, PAD_D, PAD_ROW_WOUND, PAD_SEG_D, PAD_SEG_W, PAD_W, padGeometry } from './padvlak';
import { KUSSEN_IDS, kussenParams, orParams, WOND_IDS, wondParams } from './params';
import { OK_MODEL, OrSim, PINCET_GRENZEN, wondNote, type OrOptions, type OrParams, type Vec3 } from './sim';
import { FRAME } from './test-helpers';
import type { WondParams, Zijde } from './wond';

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
/**
 * sha256 of the reference file, made on the base before any change of round 11.2a: the code of 11.1 with the fixes of
 * review R11.1 (commit 900f1c8, and bit-identical on its final commit 9b07314; `sim.force` is the load of the last step there, B4).
 */
const P7_HASH = '9672868f2096791c85b4503f19043f1dc26180c9f10e032593d7a3d2e352e685';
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
  const rest = { ...json, model: undefined, setup: json.setup && { ...json.setup, forceps: json.setup.forceps && { ...json.setup.forceps, needleHold: undefined, kHolder: undefined, kForceps: undefined, crossShare: undefined, pressLimit: undefined, tipRise: undefined } }, events: json.events.map((e) => (e.kind === 'pincet' ? { ...e, text: null } : e)) }; // L16 V4 · L24 X3
  return {
    sameDrawing,
    grepen: sim.grepen,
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
      metrics: sim.metrics().filter((m) => !/^pincet_|^opvang_|^weefselmodel$|^drukproef/.test(m.id)).map((m) => [m.id, m.value === null ? null : exact(m.value)]), // Q7 R4 · L16 V4
      export: createHash('sha256').update(JSON.stringify(rest)).digest('hex'),
    },
  };
}

describe('Ronde 11.2a P7: zonder greep verandert niets', () => {
  it('P7 ongewijzigd: pincet erboven, drukkend (open en dicht) en sluitend naast de hap: krachten, gebeurtenissen, export en tekening bitgelijk aan 11.1', () => {
    const out: Record<string, unknown> = {};
    for (const name of P7_SCENARIOS) {
      // What the view draws (tekenpunt, on either side of the wound) is the pad of 11.1 itself, bit for bit.
      const r = p7Trace(name, (sim, x, z) => sim.tekenpunt(x, z, z > 0 ? 'B' : 'A'));
      expect(r.sameDrawing, name).toBe(name === 'erboven'); // L24 X3: a pressing forceps draws the cut pad with its table
      expect(r.grepen, name).toBe(0);
      out[name] = r.trace;
    }
    const body = JSON.stringify({ base: 'ok-11.1 met het herstel van review R11.1, commit 900f1c8', scenarios: out });
    if (process.env.R11_2_SCHRIJF === 'p7') writeFileSync(P7_FILE, body);
    const file = readFileSync(P7_FILE, 'utf8');
    // The reference itself cannot change unseen (les 7, 8).
    expect(createHash('sha256').update(file).digest('hex')).toBe(P7_HASH);
    const ref = JSON.parse(file) as { scenarios: Record<string, Record<string, unknown>> };
    for (const name of P7_SCENARIOS) {
      const now = out[name] as Record<string, unknown>;
      const was = ref.scenarios[name] as Record<string, unknown>;
      // Field by field, so that a difference says where it is.
      for (const key of Object.keys(was).filter((q) => name === 'erboven' || (q !== 'nodes' && q !== 'drawn'))) expect(JSON.stringify(now[key]), `${name}: ${key}`).toBe(JSON.stringify(was[key])); // L24 X3
      expect(Object.keys(now).sort(), name).toEqual(Object.keys(was).sort());
    }
  }, 120_000);
});

/**
 * P7, the list: the test files of rounds 7 to 11.1 change only in the lines of the list in docs/rondes/ronde-11.md
 * ("Bij het bouwen besloten", point 6), each marked `// P7 M<n>`. Without those lines every file is what it was on the
 * base (11.1 with the fixes of review R11.1, commit 9b07314) without the same lines; the hash of the rest is fixed here.
 */
const P7_LIST: Record<string, { rows: string[]; hash: string; marked: string }> = {
  'annulus.test.ts': { rows: [], hash: '8782bee27e9223b0bd6eadbeecb1ca15f185e22fcc1a38f175fb804112ce0827', marked: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' },
  'ronde10-herstel.test.ts': { rows: ['M1'], hash: '72a00e8d1b53a6719344c90ccb4477516e50f6c001e27287175d9a084d195af2', marked: 'cbd35fb0362d1ff5d2e98fe87b13ebf4e90ea9fae39b6f45adabf787a4f5b879' }, // Q7 R3 · L16 V3 · L24 X2
  'ronde10-review.test.ts': { rows: ['M1'], hash: 'e3d4e6a276554661770796bf1aba01b90c5a883dc5a6e8d1a5136bce4e78cba0', marked: 'e8c8b24c33e0ef769900203a819aa5c63c048323fb554caa89d98264f9b899b1' }, // Q7 R3 · L16 V3 · L24 X2
  'ronde10.test.ts': { rows: ['M2', 'M4'], hash: '2fa442e6ab613385e9db2f12e20a549a6cdd077e3d006e6974c1ef6ac9e461e3', marked: '5ac988a53246a876d18865782b8c6589e2d5ee67d92a6019bc32a44deddc671e' }, // Q7 R3 · L16 V3 · L24 X2
  'ronde11-review.test.ts': { rows: ['M1'], hash: 'c460f1836f7c951f479d4291065058b6d89f3370ab529055fe8e9acc683e5bba', marked: 'eaf995fae2e7dfc2995556336a985aa802755a51864e7ead66df3757b5ec841b' }, // Q7 R3 · L16 V3 · L24 X2
  'ronde11.test.ts': { rows: ['M1', 'M3'], hash: '5aa659b67d9e03d54b8074f1197c487f137271b4c4bdb3b32b88934e892b735e', marked: '7994f1d290427fde53febbaf34cd08f806273b1ca1b7956c0f77c8e96e4a06bd' }, // Q7 R3 · L16 V3 · L24 X2
  'ronde7.test.ts': { rows: [], hash: '51a7274cd98f5800ad2b631093dccfe31ee01322ac16d1c65f8910c056feaaab', marked: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' },
  'ronde8b.test.ts': { rows: [], hash: '15a0a7715d087cb32d5239e5a660c2c1a7efc1cf15d8209b35e8606b446ee4df', marked: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' },
  'ronde9.test.ts': { rows: [], hash: '75c825630d0729670d84d73a1b1c732937d90d5db1041bcb308b946cd77dba8a', marked: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' },
  'sim.test.ts': { rows: [], hash: 'dc23cb02a6e7c75f0cf66c5253dc381c33caf56e2f86d6e7e7c6e9391e9259e1', marked: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' },
};

describe('Ronde 11.2a P7: de lijst van wat mag veranderen', () => {
  it('P7 lijst: buiten de gemerkte regels zijn de testbestanden van rondes 7 tot en met 11.1 ongewijzigd', () => {
    const dir = new URL('./', import.meta.url);
    const files = readdirSync(dir).filter((f) => f.endsWith('.test.ts') && f !== 'ronde11-2.test.ts' && f !== 'ronde11-2b.test.ts' && f !== 'ronde11-3.test.ts' && f !== 'ronde11-4.test.ts' && f !== 'ronde10-2.test.ts' && f !== 'ronde10-3.test.ts'); // Q7 R2 · L16 V2 · L24 X2
    expect(files.sort()).toEqual(Object.keys(P7_LIST).sort());
    for (const f of files) {
      const lines = readFileSync(new URL(f, dir), 'utf8').split('\n');
      const marked = lines.filter((l) => /\/\/ .*P7 M\d+/.test(l));
      const rows = [...new Set(marked.map((l) => (l.match(/P7 (M\d+)/) as RegExpMatchArray)[1] as string))].sort();
      expect(rows, f).toEqual([...(P7_LIST[f] as { rows: string[] }).rows].sort());
      const rest = lines.filter((l) => !/\/\/ .*P7 M\d+/.test(l)).join('\n');
      expect(createHash('sha256').update(rest).digest('hex'), f).toBe((P7_LIST[f] as { hash: string }).hash);
      // The marked lines themselves are fixed too (review R11.1, tegenlezing T7): an added line with a mark of the list
      // could switch an expectation off.
      expect(createHash('sha256').update(marked.join('\n')).digest('hex'), `${f}: gemerkte regels`).toBe((P7_LIST[f] as { marked: string }).marked);
    }
  });
});

/* ------------------------------------------------------------------------------------------------------------------ */

const PARK: Vec3 = [0, 12, -4];
const RATES = [10, 30, 60, 120, 1000] as const;
const IRREGULAR_MS = [4, 31, 12, 50, 8];
type Frames = number | 'reeks';

/** Frame durations (s) covering `span` seconds: a fixed rate, or the irregular sequence with the last frame cut to fit. */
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

const mixPose = (a: ForcepsPose, b: ForcepsPose, f: number): ForcepsPose => {
  const m = (x: number, y: number) => x + (y - x) * f;
  return { p: [m(a.p[0], b.p[0]), m(a.p[1], b.p[1]), m(a.p[2], b.p[2])], yaw: m(a.yaw, b.yaw), pitch: m(a.pitch, b.pitch), turn: m(a.turn, b.turn), open: m(a.open, b.open) };
};

/**
 * The forceps goes in a straight line (every part of its pose linear in time) from one pose to the next in `span`
 * seconds, with the frames of `rate`; the needle stays parked. The last frame ends exactly on `to`.
 */
function go(sim: OrSim, from: ForcepsPose, to: ForcepsPose, span = 0.2, rate: Frames = 60, each?: () => void): ForcepsPose {
  const ds = frames(rate, span);
  let t = 0;
  ds.forEach((d, i) => {
    t += d;
    sim.update(d, PARK, 200, 0, 0, i === ds.length - 1 ? to : mixPose(from, to, Math.min(1, t / span)));
    each?.();
  });
  return to;
}
const still = (sim: OrSim, at: ForcepsPose, n: number, each?: () => void) => { for (let i = 0; i < n; i++) { sim.update(FRAME, PARK, 200, 0, 0, at); each?.(); } };

/** The forceps upright over an edge: the hand towards the tissue of that edge, so that lowering the pitch everts it. */
const upright = (side: Zijde, p: Vec3, open: number): ForcepsPose => ({ p, yaw: side === 'A' ? 90 : 270, pitch: 90, turn: 0, open });
const sign = (side: Zijde) => (side === 'A' ? -1 : 1);

/** A T1 attempt in which the forceps has just closed on the edge of `side` at x, its working point at height y. */
function grasped(side: Zijde = 'A', x = 0, y = 0, opts: Partial<OrOptions> = {}, into = 1) {
  const f = forcepsAttempt(opts);
  const p0: Vec3 = [x, y, sign(side) * into];
  let at = go(f.sim, f.base, upright(side, [x, 2, p0[2]], 4));
  at = go(f.sim, at, upright(side, p0, 4), 0.1);
  at = go(f.sim, at, upright(side, p0, 0), 0.1);
  return { ...f, at, p0, side };
}

/** Distance from the grasped patch's centre back to the hinge of the eversion path (mm), as in the reference. */
const HINGE = 3;
/**
 * The forceps on the hinge path: the grasped patch turned θ outwards about a line along the wound, HINGE mm behind the
 * centre of the patch (lifting and tilting together). The forceps moves as a rigid body with the patch.
 */
function hingePose(g: { sim: OrSim; p0: Vec3; side: Zijde }, theta: number): ForcepsPose {
  const c = (g.sim.wond as NonNullable<OrSim['wond']>).plek?.c ?? g.p0;
  const sg = sign(g.side);
  const h: Vec3 = [c[0], c[1], c[2] + sg * HINGE];
  const phi = (sg * theta * Math.PI) / 180;
  const dy = g.p0[1] - h[1];
  const dz = g.p0[2] - h[2];
  return { p: [g.p0[0], h[1] + dy * Math.cos(phi) - dz * Math.sin(phi), h[2] + dy * Math.sin(phi) + dz * Math.cos(phi)], yaw: g.side === 'A' ? 90 : 270, pitch: 90 - theta, turn: 0, open: 0 };
}
/** Where the centre of the patch must be at θ on the hinge path. */
function hingeCentre(c: Vec3, side: Zijde, theta: number): Vec3 {
  const sg = sign(side);
  const phi = (sg * theta * Math.PI) / 180;
  const dz = -sg * HINGE;
  return [c[0], c[1] - dz * Math.sin(phi), c[2] + sg * HINGE + dz * Math.cos(phi)];
}

const wondOf = (sim: OrSim) => sim.wond as NonNullable<OrSim['wond']>;
const pincet = (sim: OrSim) => sim.events.filter((e) => e.kind === 'pincet');
const lastText = (sim: OrSim) => (pincet(sim).slice(-1)[0] as { text: string }).text;
const atRest = (sim: OrSim) => {
  const w = wondOf(sim);
  const x = w.knopen();
  let worst = 0;
  for (let i = 0; i < x.length; i++) worst = Math.max(worst, Math.abs((x[i] as number) - (w.mesh.X[i] as number)));
  return worst;
};
const sha = (a: ArrayLike<number>) => createHash('sha256').update(bytes(a)).digest('hex');
const metric = (sim: OrSim, id: string) => sim.metrics().find((m) => m.id === id);
/**
 * Review R11.2 (B1): the z of a drawn wall (rows of points, as the view draws them) at (x, y): the largest where the line
 * along z meets it; null where it misses.
 */
function wallZ(rows: Vec3[][], x: number, y: number): number | null {
  let best: number | null = null;
  for (let r = 0; r + 1 < rows.length; r++) {
    const row = rows[r] as Vec3[];
    const next = rows[r + 1] as Vec3[];
    for (let i = 0; i + 1 < row.length; i++) {
      for (const tri of [[row[i], next[i], row[i + 1]], [row[i + 1], next[i], next[i + 1]]] as Vec3[][]) {
        const [a, b, c] = tri as [Vec3, Vec3, Vec3];
        const d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
        if (Math.abs(d) < 1e-15) continue;
        const l1 = ((b[1] - c[1]) * (x - c[0]) + (c[0] - b[0]) * (y - c[1])) / d;
        const l2 = ((c[1] - a[1]) * (x - c[0]) + (a[0] - c[0]) * (y - c[1])) / d;
        const l3 = 1 - l1 - l2;
        if (l1 < -1e-12 || l2 < -1e-12 || l3 < -1e-12) continue;
        const z = l1 * a[2] + l2 * b[2] + l3 * c[2];
        best = best === null ? z : Math.max(best, z);
      }
    }
  }
  return best;
}
/**
 * Review R11.2 (B1): the deepest overlap of the two drawn walls (mm), wall A (z < 0 at rest) reaching past wall B, on a
 * 0,05 mm grid of (x, y) within `half` of x0. Read from the drawn faces, not from the model's own contacts.
 */
function wallOverlap(sim: OrSim, x0: number, half: number): { worst: number; at: [number, number] } {
  const A = sim.wondwand('A');
  const B = sim.wondwand('B');
  let worst = 0;
  let at: [number, number] = [NaN, NaN];
  if (!A || !B) return { worst, at };
  const lo = Math.min(...A.concat(B).map((r) => (r[0] as Vec3)[1]));
  for (let x = x0 - half; x <= x0 + half + 1e-9; x += 0.05) {
    for (let y = lo; y <= 0.5; y += 0.05) {
      const za = wallZ(A, x, y);
      const zb = wallZ(B, x, y);
      if (za === null || zb === null) continue;
      if (za - zb > worst) {
        worst = za - zb;
        at = [x, y];
      }
    }
  }
  return { worst, at };
}

describe('Ronde 11.2a P1: een snede', () => {
  it('P1 snede: een rand die het pincet 1 mm optilt gaat mee en laat de overkant liggen, aan beide kanten', () => {
    for (const side of ['A', 'B'] as const) {
      const other: Zijde = side === 'A' ? 'B' : 'A';
      // The cut itself: without the contact between the walls the far side does not move at all.
      const cut = grasped(side, 0, 0, { wond: { contactReach: 0 } });
      // And as it is built: the lifted wall leans against the far wall and pushes it aside a little (built decision 7).
      const g = grasped(side);
      for (const [name, h, far] of [['snede', cut, 0.01], ['met contact', g, 0.15]] as const) {
        go(h.sim, h.at, { ...h.at, p: [h.p0[0], 1, h.p0[2]] });
        expect(h.sim.greep?.zijde, `${side} ${name}`).toBe(side);
        expect(h.sim.greep?.til, `${side} ${name}`).toBeCloseTo(1, 9);
        // The lifted edge, 0,6 mm from the wound and on the wound itself; the far side at the same places.
        expect(h.sim.tekenpunt(0, sign(side) * 0.6, side)[1], `${side} ${name}`).toBeGreaterThan(0.9);
        expect(h.sim.tekenpunt(0, 0, side)[1], `${side} ${name}`).toBeGreaterThan(0.9);
        for (const z of [0, 0.6, 2]) {
          const u = h.sim.tekenpunt(0, sign(other) * z, other);
          expect(Math.hypot(u[0], u[1], u[2]), `${side} ${name}: overkant op ${z}`).toBeLessThan(far);
        }
      }
      expect(wondOf(g.sim).gemeten().contact, side).toBeGreaterThan(0);
      expect(wallOverlap(g.sim, 0, 6).worst, side).toBeLessThanOrEqual(0.05);
    }
  }, 60_000);
});

describe('Ronde 11.2a P2: vastpakken en loslaten', () => {
  it('P2 pakken: net binnen de hap pakt het pincet de rand van die kant, net buiten niet; op het oppervlak wel, erboven niet', () => {
    const w = wondParams();
    const tip = forcepsSpec('T1').tipWidth;
    const reach = w.graspBite + tip / 2;
    for (const side of ['A', 'B'] as const) {
      const inside = grasped(side, 0, -0.3, {}, reach - 0.01);
      expect(inside.sim.grepen, side).toBe(1);
      expect(inside.sim.greep?.zijde, side).toBe(side);
      expect(wondOf(inside.sim).vast, side).toBe(side);
      expect(lastText(inside.sim), side).toMatch(/pakt de rand van de wond vast/);
      expect(lastText(inside.sim), side).toMatch(side === 'A' ? /insteekkant/ : /uitsteekkant/);
      const outside = grasped(side, 0, -0.3, {}, reach + 0.01);
      expect(outside.sim.grepen, side).toBe(0);
      expect(outside.sim.greep, side).toBeNull();
      expect(wondOf(outside.sim).vast, side).toBeNull();
      expect(lastText(outside.sim), side).toMatch(/sluit op het weefsel, maar pakt niets vast/);
      expect(lastText(outside.sim), side).toContain(`binnen ${reach.toFixed(2).replace('.', ',')} mm van de wond`);
      expect(outside.sim.forcepsClosures, side).toBe(1);
    }
    // On the surface it grasps; a hundredth of a millimetre above it, it closes in the air.
    expect(grasped('A', 0, 0).sim.grepen).toBe(1);
    const air = grasped('A', 0, 0.01);
    expect(air.sim.grepen).toBe(0);
    expect(pincet(air.sim).length).toBe(0);
    // Beyond the fine part of the mesh the model cannot hold a patch, and says so.
    const end = grasped('A', 14, -0.3);
    expect(end.sim.grepen).toBe(0);
    expect(lastText(end.sim)).toMatch(/alleen vastpakken in het middelste stuk van de wond/); // L2 T8
  }, 60_000);

  it('P2 samen: melding, toestand, paneel en telling komen en gaan in dezelfde stap; openen zet het weefsel terug', () => {
    const g = grasped('A', 0, -0.3);
    const { sim } = g;
    expect(pincet(sim).length).toBe(1);
    expect([sim.grepen, sim.greep !== null, wondOf(sim).vast, sim.forcepsClosures]).toEqual([1, true, 'A', 1]);
    expect(pincet(sim)[0]?.t).toBe(sim.t);
    const lifted = go(sim, g.at, { ...g.at, p: [0, 1.2, -1.5], pitch: 60 });
    expect(atRest(sim)).toBeGreaterThan(1);
    expect(sim.greep?.hoek).toBeCloseTo(30, 9);
    const tOpen = sim.t;
    // One frame in which the forceps starts to open: free at the start of that frame, and at rest in its first step.
    sim.update(FRAME, PARK, 200, 0, 0, { ...lifted, open: 0.5 });
    expect(sim.greep).toBeNull();
    expect(wondOf(sim).vast).toBeNull();
    expect(atRest(sim)).toBe(0);
    expect(pincet(sim).length).toBe(2);
    expect(lastText(sim)).toMatch(/laat de wondrand los/);
    expect(lastText(sim)).toMatch(/direct terug/);
    expect(pincet(sim)[1]?.t).toBeCloseTo(tOpen, 12);
    expect([sim.grepen, sim.geglipt]).toEqual([1, 0]);
    for (const [x, z] of [[0, -1], [0, 0], [1, -0.5]] as const) expect(Object.is(sim.tekenpunt(x, z, 'A')[1], sim.kussen!.oppervlak(x, z)[1])).toBe(true);
  }, 60_000);

  it('P2 één en twee beelden: sluiten en in het volgende beeld weer openen pakt en laat los; een beeld langer dicht houdt vast', () => {
    for (const closed of [0, 1]) {
      const f = forcepsAttempt();
      const p0: Vec3 = [0, -0.3, -1];
      const open = go(f.sim, go(f.sim, f.base, upright('A', [0, 2, -1], 4)), upright('A', p0, 4), 0.1);
      const shut = upright('A', p0, 0);
      f.sim.update(FRAME, PARK, 200, 0, 0, shut);
      expect([f.sim.grepen, f.sim.greep !== null], `${closed}`).toEqual([1, true]);
      const tClose = f.sim.t;
      for (let i = 0; i < closed; i++) {
        f.sim.update(FRAME, PARK, 200, 0, 0, shut);
        expect(f.sim.greep, `${closed}`).not.toBeNull();
      }
      const tOpen = f.sim.t;
      f.sim.update(FRAME, PARK, 200, 0, 0, open);
      expect(f.sim.greep, `${closed}`).toBeNull();
      expect(atRest(f.sim), `${closed}`).toBe(0);
      expect(pincet(f.sim).map((e) => [/pakt de rand/.test(e.text), /laat de wondrand los/.test(e.text)]), `${closed}`).toEqual([[true, false], [false, true]]);
      expect(pincet(f.sim).map((e) => e.t), `${closed}`).toEqual([tClose, tOpen]);
      expect([f.sim.grepen, f.sim.geglipt, f.sim.forcepsClosures], `${closed}`).toEqual([1, 0, 1]);
    }
  }, 60_000);

  it('P2 geen sprong: bij sluiten, vasthouden zonder bewegen en openen is de tekening die van het kussen van 11.1 (1e-9 mm)', () => {
    const g = grasped('A', 0, -0.4);
    const { sim } = g;
    const grid: [number, number, Zijde][] = [];
    for (let x = -6; x <= 6; x += 1) for (let z = -4; z <= 4; z += 0.5) { if (z <= 0) grid.push([x, z, 'A']); if (z >= 0) grid.push([x, z, 'B']); }
    const jump = () => Math.max(...grid.map(([x, z, side]) => { const a = sim.tekenpunt(x, z, side); const b = sim.druk!.verplaatsing(x, z, side); return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); })); // L24 X3
    expect(sim.greep).not.toBeNull();
    // The dent of the closed forceps is there (the pad of 11.1), and the grasp adds nothing to it.
    expect(sim.tekenpunt(0, -1, 'A')[1]).toBeLessThan(-0.3); // L24 X3
    expect(jump()).toBeLessThan(1e-9);
    const pad = sha(sim.kussen!.knopen());
    still(sim, g.at, 5, () => {
      expect(jump()).toBeLessThan(1e-9);
      expect(sha(sim.kussen!.knopen())).toBe(pad);
    });
    // Opening without having moved: the dent is that of the forceps where it is, as without a grasp.
    // The same forceps on a pad whose wound is too short to be grasped here.
    const twin = forcepsAttempt({ wond: { length: 2 } });
    let at = go(twin.sim, twin.base, upright('A', [0, 2, -1], 4));
    at = go(twin.sim, at, upright('A', g.p0, 4), 0.1);
    at = go(twin.sim, at, upright('A', g.p0, 0), 0.1);
    expect(twin.sim.grepen).toBe(0);
    still(twin.sim, at, 5);
    for (const s of [sim, twin.sim]) s.update(FRAME, PARK, 200, 0, 0, { ...g.at, open: 1 });
    expect(sim.greep).toBeNull();
    expect(jump()).toBe(0);
    expect(sha(sim.kussen!.knopen())).toBe(sha(twin.sim.kussen!.knopen()));
  }, 60_000);
});

/** P3: the corotational reference (scripts/dev/r11_2/referentie.ts). */
const P3_FILE = new URL('./reference/r11-2-corot.json', import.meta.url);
const P3_HASH = 'd1eb7e2c04fd21d55a5385e8d243f8eec6d2db4b826f6558db4783029b0f23f4';
/**
 * Largest distance to the reference at 30°, 60° and 90° (mm); 0,35 was 0,3 (docs/rondes/ronde-11.md, built decision 1).
 * Review R11.2 (B1): 0,15 was 0,1. With the walls held apart over their faces, in the product and in the reference, the
 * product lies 0,131 mm from the reference at 30° (the deepest row of the cut, where the walls press); 0,096 before.
 */
const P3_NEAR = [0.15, 0.35, 0.8];
interface Corot { angles: number[]; hinge: number; grasp: { x: number; side: Zijde }; centre: Vec3; nodes: number[][] }

describe('Ronde 11.2a P3: everteren tot 90°', () => {
  const reference = () => {
    const file = readFileSync(P3_FILE, 'utf8');
    return { file, ref: JSON.parse(file) as Corot };
  };
  /** Largest distance between the wound of the sim and the reference at angle index q. */
  const distance = (sim: OrSim, ref: Corot, q: number, nodes = ref.nodes) => {
    const m = wondOf(sim).mesh;
    const idx = new Map<string, number>();
    for (let a = 0; a < m.n; a++) idx.set(`${m.X[3 * a]},${m.X[3 * a + 1]},${m.X[3 * a + 2]},${a >= m.n0 ? 1 : 0}`, a);
    const x = wondOf(sim).knopen();
    let worst = 0;
    for (const row of nodes) {
      const a = idx.get(`${row[0]},${row[1]},${row[2]},${row[3]}`);
      expect(a, row.slice(0, 4).join(';')).toBeDefined();
      const o = 3 * (a as number);
      worst = Math.max(worst, Math.hypot((x[o] as number) - (row[4 + 3 * q] as number), (x[o + 1] as number) - (row[5 + 3 * q] as number), (x[o + 2] as number) - (row[6 + 3 * q] as number)));
    }
    return worst;
  };

  it('P3 eversie: langs de scharnierbaan tot 30°, 60° en 90° blijft de maas heel, volgt het midden van de greep het pincet en ligt de vorm bij de referentie; aan beide kanten', () => {
    const { ref } = reference();
    expect(ref.angles).toEqual([30, 60, 90]);
    expect(ref.hinge).toBe(HINGE);
    const seen: Record<string, number[]> = {};
    for (const side of ['A', 'B'] as const) {
      const g = grasped(side);
      const c = wondOf(g.sim).plek?.c as Vec3;
      if (side === 'A') for (let i = 0; i < 3; i++) expect(c[i]).toBe(ref.centre[i]);
      let at = g.at;
      seen[side] = [];
      ref.angles.forEach((theta, q) => {
        at = go(g.sim, at, hingePose(g, theta), 0.5);
        expect(g.sim.greep, `${side} ${theta}`).not.toBeNull();
        expect(g.sim.greep?.hoek, `${side} ${theta}`).toBeCloseTo(theta, 9);
        const v = wondOf(g.sim).kleinsteVolume();
        expect(v.min, `${side} ${theta}`).toBeGreaterThanOrEqual(0.3);
        expect(v.max, `${side} ${theta}`).toBeLessThanOrEqual(2);
        const want = hingeCentre(c, side, theta);
        const mid = wondOf(g.sim).midden() as Vec3;
        expect(Math.hypot(mid[0] - want[0], mid[1] - want[1], mid[2] - want[2]), `${side} ${theta}`).toBeLessThan(1e-9);
        // Side B is the mirror image of side A: the same reference, mirrored in the plane of the wound.
        const d = side === 'A' ? distance(g.sim, ref, q) : mirrored(g.sim, ref, q);
        (seen[side] as number[]).push(d);
        expect(d, `${side} ${theta}`).toBeLessThan(P3_NEAR[q] as number);
        // And the shape is really turned: far from the reference of another angle.
        if (side === 'A') expect(distance(g.sim, ref, (q + 1) % 3), `${side} ${theta}`).toBeGreaterThan(1);
      });
      expect(g.sim.geglipt, side).toBe(0);
    }
    // The two sides agree with each other (the mesh is symmetric in the wound).
    (seen.A as number[]).forEach((d, q) => expect(Math.abs(d - ((seen.B as number[])[q] as number)), `${q}`).toBeLessThan(1e-6));
  }, 120_000);

  /** The reference mirrored in z = 0, for side B: a node of side B's wall is the copy's twin on the grid. */
  function mirrored(sim: OrSim, ref: Corot, q: number): number {
    const nodes = ref.nodes.map((row) => {
      const out = [...row];
      out[2] = -(row[2] as number) + 0;
      // On the plane of the wound the copy (side A, flag 1) and the grid node (side B, flag 0) change places.
      if (row[2] === 0) out[3] = (row[3] as number) === 1 ? 0 : 1;
      for (let k = 0; k < 3; k++) out[6 + 3 * k] = -(row[6 + 3 * k] as number);
      return out;
    }).filter((row) => {
      // Outside the cut the plane has single nodes (flag 0 on both sides).
      const m = wondOf(sim).mesh;
      return !(row[2] === 0 && row[3] === 1 && !(Math.abs(row[0] as number) < m.spec.x1 - 1e-9));
    });
    return distance(sim, ref, q, nodes);
  }

  it('P3 referentie: het bestand is het vastgelegde (hash), en één gewijzigde waarde laat de vergelijking falen', () => {
    const { file, ref } = reference();
    expect(createHash('sha256').update(file).digest('hex')).toBe(P3_HASH);
    expect(ref.nodes.length).toBe(864);
    const g = grasped('A');
    go(g.sim, g.at, hingePose(g, 30), 0.5);
    const d = distance(g.sim, ref, 0);
    expect(d).toBeLessThan(P3_NEAR[0] as number);
    // One coordinate of one node moved by 0,2 mm: the comparison sees it.
    for (const [node, col] of [[0, 4], [431, 5], [863, 6]] as const) {
      const bent = ref.nodes.map((row, i) => (i === node ? row.map((v, k) => (k === col ? v + 0.2 : v)) : row));
      expect(distance(g.sim, ref, 0, bent), `${node}`).toBeGreaterThan(P3_NEAR[0] as number);
    }
    // And the shape of 30° does not pass for that of 60° or 90°.
    expect(distance(g.sim, ref, 1)).toBeGreaterThan(P3_NEAR[1] as number);
    expect(distance(g.sim, ref, 2)).toBeGreaterThan(P3_NEAR[2] as number);
  }, 60_000);
});

describe('Ronde 11.2a P4: te ver heeft een gevolg', () => {
  /** What the grasp measures at θ (30°) on the hinge path, with the limits of the register. */
  const measured = (theta = 30) => {
    const g = grasped('A');
    go(g.sim, g.at, hingePose(g, theta));
    expect(g.sim.greep).not.toBeNull();
    const m = wondOf(g.sim).gemeten();
    return { kracht: m.kracht, volume: m.volume, tafel: m.onderTafel, draai: g.sim.greep?.hoek as number };
  };
  const LIMITS: { name: string; text: RegExp; angle: number; opts: (v: ReturnType<typeof measured>, f: number) => Partial<OrOptions> }[] = [
    { name: 'houdkracht', text: /de kracht van de greep haalde de houdkracht/, angle: 30, opts: (v, f) => ({ wond: { holdForce: v.kracht * f } }) },
    // The volume falls: the limit just above what is reached lets the edge slip.
    { name: 'volume', text: /een cel van de maas onder de volumegrens/, angle: 30, opts: (v, f) => ({ kussen: { minVolume: v.volume / f } }) },
    { name: 'hoek', text: /het pincet draaide meer dan/, angle: 30, opts: (v, f) => ({ wond: { maxAngle: v.draai * f } }) },
    // Review R11.2 (B1): with the walls held apart over their faces the bottom goes deepest into the table near 15° on
    // this path and rises again towards 30° (0,076 mm at 15°, 0,022 mm at 30°). The test needs the deepest point at the
    // end of the way, so the table is tested on the way to 12°, where it still only goes deeper.
    { name: 'tafel', text: /in de tafel geduwd/, angle: 12, opts: (v, f) => ({ wond: { tableSlack: v.tafel * f } }) },
  ];

  it('P4 glippen: elke grens net boven wat de greep bereikt houdt, net eronder glipt de rand met de melding van die grens', () => {
    const v = measured();
    expect(v.kracht).toBeGreaterThan(0.05);
    expect(v.volume).toBeLessThan(0.95);
    expect(measured(12).tafel).toBeGreaterThan(0.05);
    for (const lim of LIMITS) {
      const v = measured(lim.angle);
      const keep = grasped('A', 0, 0, lim.opts(v, 1 + 1e-6));
      go(keep.sim, keep.at, hingePose(keep, lim.angle));
      expect(keep.sim.greep, lim.name).not.toBeNull();
      expect(keep.sim.geglipt, lim.name).toBe(0);
      const slip = grasped('A', 0, 0, lim.opts(v, 1 - 1e-6));
      const before = slip.sim.t;
      go(slip.sim, slip.at, hingePose(slip, lim.angle));
      expect(slip.sim.greep, lim.name).toBeNull();
      expect(wondOf(slip.sim).vast, lim.name).toBeNull();
      expect(slip.sim.geglipt, lim.name).toBe(1);
      expect(atRest(slip.sim), lim.name).toBe(0);
      const told = pincet(slip.sim).filter((e) => /glipt uit het pincet/.test(e.text));
      expect(told.length, lim.name).toBe(1);
      expect((told[0] as { text: string }).text, lim.name).toMatch(lim.text);
      for (const other of LIMITS) if (other !== lim) expect((told[0] as { text: string }).text, lim.name).not.toMatch(other.text);
      // In the last step of the way, just before its end.
      expect((told[0] as { t: number }).t, lim.name).toBeGreaterThan(before + 0.2 - 1 / 120);
      expect((told[0] as { t: number }).t, lim.name).toBeLessThanOrEqual(before + 0.2 + 1e-9);
      // The forceps is still closed: nothing is grasped again until it opens and closes.
      still(slip.sim, hingePose(slip, lim.angle), 3);
      expect([slip.sim.grepen, slip.sim.geglipt, slip.sim.greep], lim.name).toEqual([1, 1, null]);
    }
  }, 120_000);

  it('P4 volgorde: halen twee grenzen in één stap, dan telt de grens die langs de beweging het eerst kwam, op haar moment', () => {
    // One step from rest to 60° on the hinge path.
    const jump = (opts: Partial<OrOptions>) => {
      const g = grasped('A', 0, 0, opts);
      const t0 = g.sim.t;
      g.sim.update(1 / 120, PARK, 200, 0, 0, hingePose(g, 60));
      return { ...g, t0 };
    };
    const free = jump({});
    expect(free.sim.greep).not.toBeNull();
    const end = wondOf(free.sim).gemeten();
    const cases: [number, number, RegExp][] = [[0.5, 0.8, /houdkracht/], [0.9, 0.4, /volumegrens/]];
    for (const [aF, aV, text] of cases) {
      const opts = { wond: { holdForce: aF * end.kracht }, kussen: { minVolume: 1 - aV * (1 - end.volume) } };
      const s = jump(opts);
      expect(s.sim.greep).toBeNull();
      expect(s.sim.geglipt).toBe(1);
      const ev = pincet(s.sim).slice(-1)[0] as { t: number; text: string };
      expect(ev.text).toMatch(text);
      expect(Math.abs(ev.t - (s.t0 + Math.min(aF, aV) / 120))).toBeLessThan(1e-9);
      // What the debrief keeps never passes the limit (lesson 3).
      expect(s.sim.greepPiek.kracht).toBeLessThanOrEqual(opts.wond.holdForce);
      expect(s.sim.greepPiek.kracht).toBeCloseTo(Math.min(aF, aV) * end.kracht, 9);
      expect(s.sim.greepPiek.hoek).toBeCloseTo(Math.min(aF, aV) * 60, 9);
    }
  }, 60_000);

  it('P4 tijdstip (review R11.1, B5 doorgetrokken): het moment van glippen volgt de vastgelegde weg van het pincet, niet die van de naaldhand', () => {
    // The force of a plain lift, to put the holding force halfway a lift of 1 mm.
    const free = grasped('A');
    go(free.sim, free.at, { ...free.at, p: [free.at.p[0], free.at.p[1] + 1, free.at.p[2]] }, 0.05);
    const full = (free.sim.greep as { kracht: number }).kracht;
    expect(full).toBeGreaterThan(0.05);
    const half = grasped('A');
    go(half.sim, half.at, { ...half.at, p: [half.at.p[0], half.at.p[1] + 0.5, half.at.p[2]] }, 0.05);
    // Close to linear in the lift, so that half the force is reached at about half the lift.
    expect(Math.abs((half.sim.greep as { kracht: number }).kracht / full - 0.5)).toBeLessThan(0.02);
    const opts = { wond: { holdForce: (half.sim.greep as { kracht: number }).kracht } };
    /**
     * The forceps lifts 1 mm in `fast` ms and then stands still, in frames of 1 ms; the needle hand follows `needle`.
     * Returns the moment of slipping and the moment at which the recorded forceps passed 0,5 mm.
     */
    const run = (fast: number, lead: number, needle: (k: number) => Vec3) => {
      const g = grasped('A', 0, 0, opts);
      // Shift the start within the step.
      for (let k = 0; k < lead; k++) g.sim.update(0.001, PARK, 200, 0, 0, g.at);
      const t0 = g.sim.t;
      for (let k = 1; k <= 30; k++) g.sim.update(0.001, needle(k), 200, 0, 0, { ...g.at, p: [g.at.p[0], g.at.p[1] + Math.min(1, k / fast), g.at.p[2]] });
      expect(g.sim.geglipt).toBe(1);
      const ev = pincet(g.sim).filter((e) => /glipt uit het pincet/.test(e.text))[0] as { t: number };
      return { t: ev.t - t0, expected: (0.5 * fast) / 1000 };
    };
    const parked = () => PARK;
    // The needle hand in the air: fast for 2 ms, then still. It touches nothing and may not move the moment of slipping.
    const jumpy = (k: number): Vec3 => [PARK[0] + Math.min(6, 3 * k), PARK[1], PARK[2]];
    for (const fast of [2, 4, 6]) {
      for (const lead of [0, 3, 6]) {
        const a = run(fast, lead, parked);
        // Within the non-linearity of the force in the lift; an even division over the step is up to 4 ms off.
        expect(Math.abs(a.t - a.expected), `tillen in ${fast} ms, begin ${lead} ms in de stap`).toBeLessThan(0.0003);
        const b = run(fast, lead, jumpy);
        expect(b.t, `naaldhand beweegt, tillen in ${fast} ms, begin ${lead} ms`).toBe(a.t);
      }
    }
  }, 120_000);

  it('P4 rooster: 120 standen (kantelen, tillen, terugtrekken) eindigen heel of geglipt, nooit met een cel onder de volumegrens of boven de rekgrens', () => {
    const f = forcepsAttempt();
    const { sim } = f;
    const min = kussenParams().minVolume;
    const w = wondParams();
    const p0: Vec3 = [0, 0, -1];
    let at = go(sim, f.base, upright('A', [0, 2, -1], 4));
    let held = 0;
    let slipped = 0;
    const why: Record<string, number> = {};
    for (const theta of [0, 18, 36, 54, 72, 90]) for (const lift of [0, 1.25, 2.5, 3.75, 5]) for (const back of [-1, 0.33, 1.67, 3]) {
      // Open where it is, go to the edge, close, and move to the stand in a straight line.
      sim.update(FRAME, PARK, 200, 0, 0, { ...at, open: 4 });
      sim.update(FRAME, PARK, 200, 0, 0, upright('A', p0, 4));
      sim.update(FRAME, PARK, 200, 0, 0, upright('A', p0, 0));
      const n = sim.geglipt;
      expect(sim.greep, `${theta} ${lift} ${back}`).not.toBeNull();
      at = go(sim, upright('A', p0, 0), { ...upright('A', [0, lift, -1 - back], 0), pitch: 90 - theta }, 0.1, 60, () => {
        // In every frame on the way: held within the limits, or let go and at rest.
        const m = wondOf(sim).gemeten();
        if (sim.greep) {
          expect(wondOf(sim).kleinsteVolume().min, `${theta} ${lift} ${back}`).toBeGreaterThanOrEqual(min);
          expect(wondOf(sim).kleinsteVolume().max, `${theta} ${lift} ${back}`).toBeLessThanOrEqual(w.maxVolume); // L2 T1
          expect(m.kracht, `${theta} ${lift} ${back}`).toBeLessThan(w.holdForce);
          expect(m.onderTafel, `${theta} ${lift} ${back}`).toBeLessThanOrEqual(w.tableSlack);
        } else expect(atRest(sim), `${theta} ${lift} ${back}`).toBe(0);
      });
      if (sim.greep) held++;
      else {
        slipped++;
        expect(sim.geglipt, `${theta} ${lift} ${back}`).toBe(n + 1);
        const text = lastText(sim);
        expect(text, `${theta} ${lift} ${back}`).toMatch(/glipt uit het pincet/);
        const key = (/houdkracht|volumegrens|opgerekt|draaide|tafel/.exec(text) as RegExpExecArray)[0];
        why[key] = (why[key] ?? 0) + 1;
      }
    }
    expect(held + slipped).toBe(120);
    expect(sim.grepen).toBe(120);
    expect(sim.geglipt).toBe(slipped);
    // Both happen, and the count is what the report says (docs/verslag-ronde-11.md).
    expect([held, slipped, why]).toEqual(P4_GRID);
  }, 300_000);
});
/** P4: held, slipped and the limits that were reached in the grid of 120 stands (measured; a change of the model shows here). */
// Before the stretch limit (tegenlezing 11.2a, L2 T1): 79 held, 41 slipped (hold force 17, volume 23, table 1).
// Before the contact over the faces of the walls (review R11.2, B1): 61 held, 59 slipped (stretch 53, volume 5, table 1).
const P4_GRID: [number, number, Record<string, number>] = [60, 60, { opgerekt: 54, volumegrens: 5, tafel: 1 }];

/** P5: one motion of the forceps: to the edge, close, lift and tilt, and on until the edge slips. Every part linear. */
function p5(rate: Frames, opts: Partial<OrOptions> = {}) {
  // The stretch limit high (top of its range), so that the hold force is what lets go (L2 T1).
  const f = forcepsAttempt({ wond: { holdForce: 0.4, maxVolume: 10 }, ...opts });
  const { sim } = f;
  const t0 = sim.t;
  let at = go(sim, f.base, upright('A', [0, 2, -1], 4), 0.2, rate);
  at = go(sim, at, upright('A', [0, -0.3, -1], 4), 0.2, rate);
  at = go(sim, at, upright('A', [0, -0.3, -1], 0), 0.1, rate);
  at = go(sim, at, { ...at, pitch: 40, p: [0, 1.7, -2.5] }, 0.4, rate);
  const shape = Float64Array.from(wondOf(sim).knopen());
  const mid = { greep: sim.greep ? { ...sim.greep } : null, peak: { ...sim.greepPiek } };
  go(sim, at, { ...at, p: [0, 6, -8] }, 0.3, rate);
  const find = (re: RegExp) => pincet(sim).find((e) => re.test(e.text))?.t;
  return { sim, shape, mid, pak: (find(/pakt de rand/) as number) - t0, glip: (find(/glipt uit het pincet/) as number) - t0 };
}

describe('Ronde 11.2a P5: dezelfde beweging, dezelfde uitkomst', () => {
  it('P5 beeldsnelheid: pakken en glippen op hetzelfde moment (1e-6 s) en dezelfde vorm (1e-9 mm) bij 10, 30, 60, 120 en 1000 Hz en de onregelmatige reeks', () => {
    const ref = p5(1000);
    expect(ref.pak).toBeCloseTo(0.5, 9);
    expect(ref.glip).toBeGreaterThan(0.9);
    expect(ref.glip).toBeLessThan(1.2);
    expect(ref.mid.greep?.hoek).toBeCloseTo(50, 9);
    expect(lastText(ref.sim)).toMatch(/houdkracht/);
    // The moment of slipping lies within a step, not on one.
    const inStep = (ref.glip * 120) % 1;
    expect(Math.min(inStep, 1 - inStep)).toBeGreaterThan(1e-3);
    for (const rate of [...RATES.filter((r) => r !== 1000), 'reeks'] as Frames[]) {
      const r = p5(rate);
      expect(Math.abs(r.pak - ref.pak), `${rate}`).toBeLessThan(1e-6);
      expect(Math.abs(r.glip - ref.glip), `${rate}`).toBeLessThan(1e-6);
      let worst = 0;
      for (let i = 0; i < ref.shape.length; i++) worst = Math.max(worst, Math.abs((r.shape[i] as number) - (ref.shape[i] as number)));
      expect(worst, `${rate}`).toBeLessThan(1e-9);
      expect(Math.abs((r.mid.greep?.kracht as number) - (ref.mid.greep?.kracht as number)), `${rate}`).toBeLessThan(1e-9);
      for (const key of ['hoek', 'til', 'kracht'] as const) expect(Math.abs(r.sim.greepPiek[key] - ref.sim.greepPiek[key]), `${rate} ${key}`).toBeLessThan(1e-9);
      expect([r.sim.grepen, r.sim.geglipt], `${rate}`).toEqual([1, 1]);
    }
  }, 120_000);

  it('P5 mutatie: zonder interpolatie van het pincet valt het pakken en het glippen bij 10 Hz op een ander moment', () => {
    const ref = p5(1000);
    const off = p5(10, { kussen: { interpolate: false }, wond: { holdForce: 0.4 } });
    expect(Math.abs(off.pak - ref.pak)).toBeGreaterThan(0.01);
    expect(Math.abs(off.glip - ref.glip)).toBeGreaterThan(1e-3);
  }, 60_000);

  it('P5 één stap: sluit het pincet tussen twee stappen en glipt de rand in dezelfde stap, dan staat het pakken eerst en het glippen op zijn moment daarna', () => {
    const run = (hold: number) => {
      const f = forcepsAttempt({ wond: { holdForce: hold, maxVolume: 10 } }); // L2 T1: the hold force lets go, not the stretch
      const { sim } = f;
      let at = go(sim, f.base, upright('A', [0, 2, -1], 4));
      at = go(sim, at, upright('A', [0, 0, -1], 4), 0.1);
      const steps = sim.stepsTaken;
      const t0 = sim.t;
      const ms = (pose: ForcepsPose) => sim.update(1 / 1000, PARK, 200, 0, 0, pose);
      ms(at);
      ms(at);
      // The third millisecond closes it; from then the hand lifts 1 mm per millisecond.
      ms(upright('A', [0, 0, -1], 0));
      expect(sim.stepsTaken).toBe(steps);
      for (let k = 1; sim.stepsTaken === steps; k++) ms(upright('A', [0, k, -1], 0));
      return { sim, t0 };
    };
    const free = run(10);
    expect(free.sim.greep).not.toBeNull();
    const end = wondOf(free.sim).gemeten().kracht;
    const s = run(end / 2);
    expect(s.sim.greep).toBeNull();
    const ev = pincet(s.sim);
    expect(ev.map((e) => [/pakt de rand/.test(e.text), /glipt/.test(e.text)])).toEqual([[true, false], [false, true]]);
    const tClose = s.t0 + 0.003;
    expect(Math.abs((ev[0] as { t: number }).t - tClose)).toBeLessThan(1e-9);
    // The force ran from 0 at closing to `end` at the step: half of it lies half way between the two.
    const tStep = s.t0 + 1 / 120;
    expect(Math.abs((ev[1] as { t: number }).t - (tClose + (tStep - tClose) / 2))).toBeLessThan(1e-9);
    expect((ev[1] as { t: number }).t).toBeGreaterThan((ev[0] as { t: number }).t);
    expect(s.sim.greepPiek.kracht).toBeCloseTo(end / 2, 12);
  }, 60_000);
});

describe('Ronde 11.2a P6: stabiel', () => {
  it('P6 stabiel: een stilstaande greep beweegt niet en wint geen energie in 100 stappen; na loslaten in rust; geen omgeklapte cel na één beeld van 100 ms', () => {
    const g = grasped('A');
    const at = go(g.sim, g.at, hingePose(g, 45), 0.3);
    const w = wondOf(g.sim);
    const shape = sha(w.knopen());
    const energy = w.energie();
    expect(energy).toBeGreaterThan(0.01);
    const steps = g.sim.stepsTaken;
    still(g.sim, at, 50, () => {
      expect(sha(w.knopen())).toBe(shape);
      expect(w.energie()).toBeLessThanOrEqual(energy);
    });
    expect(g.sim.stepsTaken - steps).toBe(100);
    g.sim.update(FRAME, PARK, 200, 0, 0, { ...at, open: 2 });
    expect(atRest(g.sim)).toBe(0);
    expect(w.energie()).toBe(0);
    // One frame of 100 ms from rest to 90° on the hinge path, and one to a pose far beyond what the model shows.
    for (const far of [false, true]) {
      const h = grasped('A');
      const steps0 = h.sim.stepsTaken;
      h.sim.update(0.1, PARK, 200, 0, 0, far ? { ...hingePose(h, 90), p: [0, 8, -12], turn: 70 } : hingePose(h, 90));
      expect(h.sim.stepsTaken - steps0).toBe(kussenParams().maxSteps);
      const v = wondOf(h.sim).kleinsteVolume();
      expect(v.min, `${far}`).toBeGreaterThan(0);
      expect(Number.isFinite(v.max), `${far}`).toBe(true);
      if (far) {
        expect(h.sim.greep).toBeNull();
        expect(atRest(h.sim)).toBe(0);
        expect(h.sim.geglipt).toBe(1);
      } else expect(h.sim.greep?.hoek).toBeCloseTo(90, 9);
    }
  }, 120_000);
});

describe('Ronde 11.2a P8: de wanden gaan niet door elkaar', () => {
  it('P8 contact: een rand die 1,5 mm over de wond wordt geduwd overlapt de andere wand hoogstens 0,05 mm; zonder contact ruim meer', () => {
    for (const side of ['A', 'B'] as const) {
      const g = grasped(side);
      go(g.sim, g.at, { ...g.at, p: [0, 0, g.p0[2] - sign(side) * 1.5] });
      expect(g.sim.greep, side).not.toBeNull();
      expect(wondOf(g.sim).gemeten().contact, side).toBeGreaterThan(0);
      expect(wallOverlap(g.sim, 0, 6).worst, side).toBeLessThanOrEqual(0.05);
      // The mutation: no reach for the contact, and the walls pass through each other.
      const none = grasped(side, 0, 0, { wond: { contactReach: 0, holdForce: 3 } });
      go(none.sim, none.at, { ...none.at, p: [0, 0, none.p0[2] - sign(side) * 1.5] });
      expect(none.sim.greep, side).not.toBeNull();
      expect(wallOverlap(none.sim, 0, 6).worst, side).toBeGreaterThan(0.5);
    }
  }, 60_000);
});

describe('Ronde 11.2a P9: wat het scherm toont, telt de debrief', () => {
  /** Grasp, evert to 50° with a lift, come half way back, let go; then a second grasp that slips. */
  const attempt = (rate: Frames) => {
    const f = forcepsAttempt({ wond: { holdForce: 0.4 } });
    const { sim } = f;
    const shown = { hoek: 0, til: 0, kracht: 0 };
    const see = () => { if (sim.greep) for (const k of ['hoek', 'til', 'kracht'] as const) shown[k] = Math.max(shown[k], sim.greep[k]); };
    let at = go(sim, f.base, upright('A', [0, 2, -1], 4), 0.2, rate, see);
    at = go(sim, at, upright('A', [0, 0, -1], 0), 0.1, rate, see);
    at = go(sim, at, { ...at, pitch: 40, p: [0, 1.7, -2.5] }, 0.4, rate, see);
    at = go(sim, at, { ...at, pitch: 65, p: [0, 0.8, -1.7] }, 0.2, rate, see);
    at = go(sim, at, { ...at, open: 4 }, 0.1, rate, see);
    at = go(sim, at, upright('A', [0, 0, -1], 4), 0.1, rate, see);
    at = go(sim, at, upright('A', [0, 0, -1], 0), 0.1, rate, see);
    go(sim, at, { ...at, p: [0, 7, -9] }, 0.4, rate, see);
    return { sim, shown };
  };

  it('P9 paneel en debrief: de grootste hoek, til en kracht die het paneel toonde staan in de debrief, met de grepen en keren geglipt; ter informatie, geen fout', () => {
    const a = attempt(120);
    const { sim, shown } = a;
    expect([sim.grepen, sim.geglipt]).toEqual([2, 1]);
    // At 120 Hz every step is a frame: what the panel showed while the edge was held is what the debrief keeps, or less
    // (the step in which the edge slipped is not shown as held).
    expect(shown.hoek).toBeCloseTo(50, 9);
    expect(sim.greepPiek.hoek).toBe(shown.hoek);
    expect(sim.greepPiek.til).toBeGreaterThanOrEqual(shown.til);
    expect(sim.greepPiek.kracht).toBe(0.4);
    expect(shown.kracht).toBeLessThan(0.4);
    expect(metric(sim, 'pincet_grepen')?.value).toBe(2);
    expect(metric(sim, 'pincet_geglipt')?.value).toBe(1);
    expect(metric(sim, 'pincet_greep_hoek')?.value).toBe(sim.greepPiek.hoek);
    expect(metric(sim, 'pincet_greep_til')?.value).toBe(sim.greepPiek.til);
    expect(metric(sim, 'pincet_greep_kracht')?.value).toBe(sim.greepPiek.kracht);
    for (const id of ['pincet_grepen', 'pincet_geglipt', 'pincet_greep_hoek', 'pincet_greep_til', 'pincet_greep_kracht']) expect(metric(sim, id)?.target, id).toMatch(/ter informatie/);
    expect(metric(sim, 'pincet_geglipt')?.target).toMatch(/telt niet als fout/);
    expect(metric(sim, 'pincet_greep_kracht')?.target).toMatch(/houdkracht, modelgrens zonder bron/);
    expect(metric(sim, 'fouten')?.value).toBe(0);
    expect(metric(sim, 'fouten')?.note).not.toMatch(/glip/);
    // The same motion at 10 Hz: the debrief is written per step, not per frame.
    const slow = attempt(10);
    for (const k of ['hoek', 'til', 'kracht'] as const) expect(Math.abs(slow.sim.greepPiek[k] - sim.greepPiek[k]), k).toBeLessThan(1e-9);
    expect([slow.sim.grepen, slow.sim.geglipt]).toEqual([2, 1]);
    expect(slow.shown.hoek).toBeLessThanOrEqual(slow.sim.greepPiek.hoek);
  }, 60_000);

  it('P9 zonder greep: de regels staan er met nul en zonder waarde; zonder pincet of in T0 staan ze er niet', () => {
    const f = forcepsAttempt();
    expect(metric(f.sim, 'pincet_grepen')?.value).toBe(0);
    expect(metric(f.sim, 'pincet_greep_hoek')?.value).toBeNull();
    expect(metric(f.sim, 'pincet_greep_kracht')?.value).toBeNull();
    const none = forcepsAttempt({ forceps: undefined });
    expect(none.sim.wond).toBeNull();
    expect(none.sim.metrics().some((m) => /^pincet_/.test(m.id))).toBe(false);
    const spec = needleSpec('pp5_h13_rond');
    const t0 = new OrSim({ ...withNeedle(orParams(), spec), noiseFloorS: 1 }, 'T0', 4242, { needle: spec, holder: holderSpec(), forceps: forcepsSpec('T0') });
    expect(t0.wond).toBeNull();
    expect(t0.metrics().some((m) => /^pincet_gre|^pincet_wond|^pincet_geglipt/.test(m.id))).toBe(false);
  });
});

describe('Ronde 11.2a P10: eerlijk gelabeld', () => {
  it('P10 label: paneel en debrief zeggen wat de snede en de greep wel en niet zijn; de melding over ronde 11 is weg', () => {
    const w = wondParams();
    const note = wondNote(w);
    expect(note).toMatch(/quasi-statisch/);
    expect(note).toMatch(/losgelaten staat de rand direct terug, zonder naveren/);
    expect(note).toMatch(/modelgrens zonder bron/);
    expect(note).toContain(`houdkracht (${w.holdForce.toFixed(1).replace('.', ',')} N)`);
    // Since 11.2b the needle feels the held edge (ronde11-2b.test.ts, label).
    expect(note).toMatch(/De naald voelt de vastgehouden rand/);
    expect(note).toMatch(/De naald merkt de snede niet: hij gaat eronder door als door heel weefsel/);
    expect(note).toMatch(/scheurt niet/);
    expect(note).toMatch(/modelwaarden \(placeholder\)/);
    const f = forcepsAttempt();
    expect(metric(f.sim, 'pincet_wond')?.note).toBe(note);
    expect(metric(f.sim, 'pincet_gesloten')?.target).not.toMatch(/pakt nog niets vast/);
    expect(PINCET_GRENZEN).toMatch(/pakt het die vast/);
    expect(PINCET_GRENZEN).toMatch(/Sluit het in taak T1 om de naald/); // L16 V5
    for (const text of [note, PINCET_GRENZEN]) expect(text).not.toMatch(/ronde 11\b(?!\.)/);
    // Closing on tissue without a wound edge: the simulation says why nothing is grasped, in every task.
    const far = grasped('A', 0, -0.3, {}, 6);
    expect(lastText(far.sim)).toMatch(/pakt niets vast/);
    expect(lastText(far.sim)).not.toMatch(/ronde 11|nog niet vast/);
    const spec = needleSpec('pp5_h13_rond');
    const t0 = new OrSim({ ...withNeedle(orParams(), spec), noiseFloorS: 1 }, 'T0', 4242, { needle: spec, holder: holderSpec(), forceps: forcepsSpec('T0') });
    const base = forcepsSpec('T0').start;
    for (let i = 0; i < 80; i++) t0.update(FRAME, PARK, 200, 0, 0, base);
    go(t0, go(t0, base, upright('A', [0, -0.3, -1], 4)), upright('A', [0, -0.3, -1], 0), 0.1);
    expect(lastText(t0)).toMatch(/pakt niets vast: in deze taak is er geen wondrand/);
    // Before the task has started nothing is grasped either, and the simulation says so.
    const early = new OrSim({ ...withNeedle(orParams(), spec), noiseFloorS: 1 }, 'T1', 4242, { needle: spec, holder: holderSpec(), forceps: forcepsSpec('T1') });
    early.update(FRAME, PARK, 200, 0, 0, upright('A', [0, -0.3, -1], 4));
    early.update(FRAME, PARK, 200, 0, 0, upright('A', [0, -0.3, -1], 0));
    expect(early.grepen).toBe(0);
    expect(lastText(early)).toMatch(/de taak is nog niet begonnen/);
  }, 60_000);
});

describe('Ronde 11.2a P11: register en startfouten', () => {
  it('P11 register: elke waarde van de wond en de greep staat als placeholder met "geen bron" of een besluit in het register, binnen haar bereik', () => {
    const reg = defaultRegister();
    const data = JSON.parse(readFileSync(new URL('../../../../packages/parameters/data/or.json', import.meta.url), 'utf8')) as { parameters: { id: string; validation_status: string; source: string; confidence: string; rows: [string, number, number, number][] }[] };
    const w = wondParams();
    expect(Object.keys(WOND_IDS).sort()).toEqual(Object.keys(w).sort());
    for (const [key, id] of Object.entries(WOND_IDS) as [keyof WondParams, string][]) {
      expect(reg.byId.get(id)?.[0]?.value, id).toBe(w[key]);
      const e = data.parameters.find((x) => x.id === id);
      expect(e?.validation_status, id).toBe('placeholder');
      expect(e?.confidence, id).toBe('low');
      expect(e?.source, id).toMatch(/geen bron/);
      const row = e?.rows[0] as [string, number, number, number];
      expect(row[2] <= row[1] && row[1] <= row[3], id).toBe(true);
    }
    // The decisions of 3 December.
    expect([w.depth, w.free, w.holdForce]).toEqual([orParams().thickness, 6, 1]);
  });

  it('P11 startfouten: een maat of deler van nul of minder geeft een startfout met het id van de waarde', () => {
    const bad: [keyof WondParams, number][] = [
      ['length', 0], ['length', 60], ['depth', 0], ['free', -1], ['free', 20], ['graspSigma', 0], ['graspSigma', 0.2], ['graspBite', 0], ['graspBite', 0.5], ['graspDepth', 0], ['graspDepth', 5],
      ['holdForce', 0], ['holdForce', -1], ['maxAngle', 0], ['maxAngle', 180], ['contactReach', -1], ['stripAlong', 0], ['stripInto', 2], ['stripAcross', -1], ['tableSlack', -0.1],
    ];
    const spec = needleSpec('pp5_h13_rond');
    const p: OrParams = { ...withNeedle(orParams(), spec), noiseFloorS: 1 };
    for (const [key, value] of bad) {
      let message = '';
      try {
        new OrSim(p, 'T1', 4242, { needle: spec, holder: holderSpec(), forceps: forcepsSpec('T1'), wond: { [key]: value } });
      } catch (e) {
        message = (e as Error).message;
        expect(e, `${key} ${value}`).toBeInstanceOf(KussenFout);
      }
      expect(message, `${key} ${value}`).toContain(WOND_IDS[key]);
    }
    for (const value of [Number.NaN, Number.POSITIVE_INFINITY]) expect(() => new OrSim(p, 'T1', 4242, { needle: spec, holder: holderSpec(), forceps: forcepsSpec('T1'), wond: { holdForce: value, graspSigma: value } }), `${value}`).toThrow(/or\.greep_/);
    // A grid without a plane of nodes on the wound cannot be cut.
    expect(() => new OrSim(p, 'T1', 4242, { needle: spec, holder: holderSpec(), forceps: forcepsSpec('T1'), kussen: { workT1Z: 9.5 } })).toThrow(new RegExp(`${KUSSEN_IDS.cellT1.replace('.', '\\.')}|${KUSSEN_IDS.workT1Z.replace('.', '\\.')}`));
    // Without a forceps there is no wound to build, and nothing to complain about.
    expect(() => new OrSim(p, 'T1', 4242, { needle: spec, holder: holderSpec(), wond: { holdForce: 0 } })).not.toThrow();
  });

  it('N12 scan: geen klinisch getal in wond.ts en in wat 11.2a aan sim.ts toevoegde, ook niet als rekenuitdrukking', () => {
    const dir = new URL('./', import.meta.url);
    const allowed = [0, 1, 2, 3, 4, 6, 9, 12];
    let seen = 0;
    const scan = (where: string, lines: string[]) => {
      lines.forEach((l, i) => {
        if (/^\s*(\/\/|\*|\/\*\*)/.test(l)) return;
        seen++;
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
    scan('wond.ts', readFileSync(new URL('wond.ts', dir), 'utf8').split('\n'));
    expect(seen).toBeGreaterThan(500);
    const sim = readFileSync(new URL('sim.ts', dir), 'utf8').split('\n');
    const body = (head: RegExp) => {
      const i = sim.findIndex((l) => head.test(l));
      expect(i, String(head)).toBeGreaterThan(-1);
      const indent = (/^\s*/.exec(sim[i] as string) as RegExpExecArray)[0];
      const j = sim.findIndex((l, k) => k > i && l === `${indent}}`);
      return sim.slice(i, j + 1);
    };
    for (const head of [/^ {2}private stepForceps\(/, /^ {2}private closeCheck\(/, /^ {2}private pak\(/, /^ {2}private laatLos\(/, /^ {2}private beweegGreep\(/, /^ {2}tekenpunt\(/, /^ {2}wondwand\(/, /^ {2}greepMetrics\(/, /^ {2}private withinForceps\(/, /^ {2}private forcepsWayAt\(/]) scan(`sim.ts ${head.source}`, body(head));
    for (const name of ['WOND_PREP']) {
      const i = sim.findIndex((l) => l.startsWith(`const ${name} = `));
      expect(i, name).toBeGreaterThan(0);
      scan(`sim.ts ${name}`, sim.slice(i - 1, i + 1));
    }
    // The texts of the wound carry their numbers from the register, not as digits.
    for (const head of [/^export const wondNote = /, /^export const PINCET_GRENZEN = /]) {
      const l = sim.find((x) => head.test(x)) as string;
      expect(l, String(head)).toBeDefined();
      expect((l.replace(/\$\{[^}]*\}/g, '').match(/\d+(,\d+)? (N|mm|°)/g) ?? []), String(head)).toEqual([]);
    }
  });
});

/** P12: an attempt of round 11.1 in which the forceps closed on a wound edge and then lifted and tilted (nothing was grasped then). */
const P12_FILE = new URL('./reference/r11-1-pincet-op-rand.json', import.meta.url);
const P12_HASH = '091c2ef47146d64f6dbc567eed2e323d5cf85ed27540ccce9981e314a346b61a';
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

describe('Ronde 11.2a P12: naspelen', () => {
  it('schrijft de export van 11.1 op de basis (alleen met R11_2_SCHRIJF=export)', () => {
    if (process.env.R11_2_SCHRIJF !== 'export') return;
    writeFileSync(P12_FILE, JSON.stringify(exportAttempt(attemptOf(p12Attempt()))));
  });

  it('P12 replay: een poging met een hap van de naald en grepen (everteren, glippen, opnieuw pakken, loslaten) speelt uit haar export exact na; formaat 6, model ok-11.3', () => { // Q7 R1
    expect(OK_MODEL).toBe('ok-10.3a'); // Q7 R1 · L16 V1 · L24 X1
    const f = forcepsAttempt();
    const { sim } = f;
    const plan = padBite(f.p, sim.marker(0).entry[0], 2);
    // The forceps takes the far edge at the last marker while the needle makes its bite at the first.
    const x = sim.marker(2).exit[0];
    const up = upright('B', [x, 2, 1], 4);
    const shut = upright('B', [x, -0.2, 1], 0);
    // Turned further than the model shows: the edge slips.
    const far = { ...shut, pitch: -30, p: [x, 3, 4] as Vec3 };
    const way: [ForcepsPose, number][] = [[up, 20], [upright('B', [x, -0.2, 1], 4), 10], [shut, 6], [{ ...shut, pitch: 50, p: [x, 1.5, 2.3] }, 40], [far, 40], [{ ...far, open: 4 }, 6], [upright('B', [x, -0.2, 1], 4), 12], [shut, 6], [{ ...shut, pitch: 70, p: [x, 0.8, 1.4] }, 30], [{ ...shut, pitch: 70, p: [x, 0.8, 1.4], open: 4 }, 6]];
    let k = 0;
    let leg = 0;
    let from = f.base;
    const forceps = (): ForcepsPose => {
      while (leg < way.length && k >= (way[leg] as [ForcepsPose, number])[1]) { from = (way[leg] as [ForcepsPose, number])[0]; k = 0; leg++; }
      if (leg >= way.length) return from;
      const [to, n] = way[leg] as [ForcepsPose, number];
      k++;
      return k === n ? to : mixPose(from, to, k / n);
    };
    for (let i = 1; i <= 40; i++) sim.update(FRAME, [plan.c[0], plan.c[1] + 10 - (10 * i) / 40, plan.c[2]], plan.phiE - 8, 0, 0, forceps());
    for (let th = plan.phiE - 8; th < plan.phiX + 15; th += 1) sim.update(1 / 45, [plan.c[0], plan.c[1], plan.c[2]], th, 0, 0, forceps());
    for (let i = 0; i < 60; i++) sim.update(FRAME, [plan.c[0], plan.c[1], plan.c[2]], plan.phiX + 14, 0, 0, forceps());
    expect(leg).toBe(way.length);
    expect([sim.grepen, sim.geglipt, sim.greep]).toEqual([2, 1, null]);
    expect(sim.events.some((e) => e.kind === 'insteek')).toBe(true);
    // A third grasp is still held when the learner ends the task.
    let at = go(sim, from, upright('A', [x, 0, -1], 4), 0.1);
    at = go(sim, at, upright('A', [x, 0, -1], 0), 0.1);
    go(sim, at, { ...at, pitch: 55, p: [x, 1.2, -1.8] }, 0.3);
    expect(sim.greep?.zijde).toBe('A');
    sim.finish();
    const json = exportAttempt(attemptOf(sim));
    expect(json.format).toBe('dsim-or-poses/6');
    expect(json.model).toBe('ok-10.3a'); // Q7 R1 · L16 V1 · L24 X1
    // Grasping follows from open and closed: the inputs carry nothing new.
    expect([...new Set(json.input.flatMap((e) => Object.keys(e)))].sort()).toEqual(['c', 'dt', 'f', 'k', 'roll', 'theta', 'yaw']);
    const r = readExport(JSON.stringify(json));
    expect(r.note).toBeNull();
    expect(r.same).toBe(true);
    const b = r.attempt.sim;
    expect(JSON.stringify([b.events, b.greep, b.greepPiek, b.grepen, b.geglipt, b.forcepsPeak, b.loadPeaks, b.metrics()])).toBe(JSON.stringify([sim.events, sim.greep, sim.greepPiek, sim.grepen, sim.geglipt, sim.forcepsPeak, sim.loadPeaks, sim.metrics()]));
    for (const [xa, xb] of [[wondOf(sim).knopen(), wondOf(b).knopen()], [sim.kussen!.knopen(), b.kussen!.knopen()]] as const) {
      expect(xa.length).toBe(xb.length);
      let same = true;
      for (let i = 0; i < xa.length; i++) if (!Object.is(xa[i], xb[i])) same = false;
      expect(same).toBe(true);
    }
    expect(atRest(sim)).toBeGreaterThan(0.5);
  }, 120_000);

  it('P12 oude export: een export van 11.1 waarin het pincet op een wondrand sloot, speelt af met de melding dat de uitkomst kan verschillen, en verschilt ook', () => {
    const file = readFileSync(P12_FILE, 'utf8');
    expect(createHash('sha256').update(file).digest('hex')).toBe(P12_HASH);
    const old = JSON.parse(file) as { model: string; format: string; events: { kind: string; text: string }[] };
    expect([old.model, old.format]).toEqual(['ok-11.1.1', 'dsim-or-poses/6']);
    expect(old.events.filter((e) => e.kind === 'pincet').map((e) => e.text)).toEqual(['Het pincet sluit op het weefsel, maar pakt het weefsel nog niet vast: vastpakken en everteren komen in ronde 11.']);
    const r = readExport(file);
    expect(r.note).toMatch(/ander model van de OK-fysica \(ok-11\.1\.1; dit is ok-10\.3a\)/); // Q7 R1 · L16 V1 · L24 X1
    expect(r.note).toMatch(/kan verschillen van de oorspronkelijke poging/);
    // Now the same inputs grasp the edge, evert it and let it go.
    expect(r.same).toBe(false);
    expect(r.difference).toMatch(/andere uitkomst dan in de export staat/);
    const b = r.attempt.sim;
    expect([b.grepen, b.geglipt, b.greep]).toEqual([1, 0, null]);
    expect(b.greepPiek.hoek).toBeCloseTo(40, 9);
    expect(b.greepPiek.til).toBeGreaterThan(1.5);
    // The same inputs still replay exactly from an export of this model.
    const again = readExport(JSON.stringify(exportAttempt(attemptOf(p12Attempt()))));
    expect(again.note).toBeNull();
    expect(again.same).toBe(true);
    expect(JSON.stringify(again.attempt.sim.events)).toBe(JSON.stringify(b.events));
  }, 60_000);
});

describe('Ronde 11.2a: tegenlezing', () => {
  it('T1 label: paneel en debrief zeggen dat onder de losse strook geen tafel ligt en wat aandrukken en naar binnen kantelen dan doen', () => {
    const note = wondNote(wondParams());
    expect(note).toMatch(/Onder de losse strook naast de wond ligt in dit model geen tafel/);
    expect(note).toMatch(/aandrukt of naar binnen kantelt/);
    // And the numbers behind it: pressing a held edge 0,4 mm down costs a tenth of pressing intact tissue, and it sinks.
    const g = grasped('A');
    go(g.sim, g.at, upright('A', [0, -0.4, -1], 0), 0.5);
    expect(g.sim.greep).not.toBeNull();
    expect(wondOf(g.sim).gemeten().onderTafel).toBeGreaterThan(0.3);
    expect(g.sim.greep?.kracht as number).toBeLessThan(0.1);
  }, 60_000);

  it('T2 til bij glippen: de grootste til in de debrief is die op het moment van glippen, niet die aan het eind van de stap', () => {
    const lift = (hold?: number) => {
      const g = grasped('A', 0, 0, hold === undefined ? {} : { wond: { holdForce: hold } });
      const before = { ...(g.sim.greep as NonNullable<OrSim['greep']>) };
      const n = g.sim.stepsTaken;
      go(g.sim, g.at, upright('A', [0, 2, -1], 0), 1 / 120, 120);
      expect(g.sim.stepsTaken - n).toBe(1);
      return { sim: g.sim, before };
    };
    const keep = lift();
    const end = keep.sim.greep as NonNullable<OrSim['greep']>;
    expect(end.til).toBeGreaterThan(1.9);
    const hold = (keep.before.kracht + end.kracht) / 2;
    const slip = lift(hold);
    expect(slip.sim.geglipt).toBe(1);
    const part = (hold - slip.before.kracht) / (end.kracht - slip.before.kracht);
    expect(slip.sim.greepPiek.til).toBeCloseTo(slip.before.til + (end.til - slip.before.til) * part, 9);
    expect(slip.sim.greepPiek.til).toBeLessThan(0.75 * end.til);
  }, 60_000);

  it('T3 hoek: gieren om de verticaal verandert de eversiehoek niet; de hoek is de kanteling van het vastgehouden vlakje', () => {
    for (const side of ['A', 'B'] as const) {
      const g = grasped(side);
      const h45 = go(g.sim, g.at, hingePose(g, 45), 0.4);
      const h0 = g.sim.greep?.hoek as number;
      expect(h0, side).toBeCloseTo(45, 6);
      // Mirrored for side B (les 26).
      for (const extra of [30, 60].map((e) => (side === 'A' ? e : -e))) {
        go(g.sim, h45, { ...h45, yaw: h45.yaw + extra }, 0.3);
        expect(g.sim.greep, `${side} ${extra}`).not.toBeNull();
        expect(Math.abs((g.sim.greep?.hoek as number) - h0), `${side} ${extra}`).toBeLessThan(1e-6);
        go(g.sim, { ...h45, yaw: h45.yaw + extra }, h45, 0.3);
      }
    }
  }, 120_000);

  it('T4 volumegrens binnen het bereik: met de bovengrens van het register houdt de rand tot 90° en glipt hij voorbij 90° op de volumegrens', () => {
    const data = JSON.parse(readFileSync(new URL('../../../../packages/parameters/data/or.json', import.meta.url), 'utf8')) as { parameters: { id: string; rows: [string, number, number, number][] }[] };
    const row = data.parameters.find((x) => x.id === KUSSEN_IDS.minVolume)?.rows[0] as [string, number, number, number];
    const top = row[3];
    expect(top).toBeLessThan(0.5);
    for (const [end, slips] of [[90, false], [95, true]] as const) {
      const g = grasped('A', 0, 0, { kussen: { minVolume: top } });
      // Along the hinge path itself, in 60 frames.
      let at = g.at;
      for (let i = 1; i <= 60 && g.sim.greep; i++) at = go(g.sim, at, hingePose(g, (end * i) / 60), FRAME);
      expect(g.sim.geglipt, `${end}`).toBe(slips ? 1 : 0);
      if (slips) expect(lastText(g.sim)).toMatch(/een cel van de maas onder de volumegrens/);
    }
  }, 120_000);
});

describe('Ronde 11.2a: tweede tegenlezing', () => {
  it('L2 T1 rek: recht tillen rekt geen cel verder dan de rekgrens; daarboven glipt de rand met een eigen melding', () => {
    const w = wondParams();
    expect(w.maxVolume).toBe(2);
    // Lifting 3 mm holds (largest cell 1,56 times its rest volume); every held frame on the way to 9,5 mm stays within the limit.
    const keep = grasped('A');
    go(keep.sim, keep.at, { ...keep.at, p: [0, 3, -1] }, 0.5);
    expect(keep.sim.greep).not.toBeNull();
    const far = grasped('A');
    let biggest = 0;
    go(far.sim, far.at, { ...far.at, p: [0, 9.5, -1] }, 1, 60, () => { if (far.sim.greep) biggest = Math.max(biggest, wondOf(far.sim).kleinsteVolume().max); });
    expect(biggest).toBeGreaterThan(1.5);
    expect(biggest).toBeLessThanOrEqual(w.maxVolume + 1e-9);
    expect(far.sim.geglipt).toBe(1);
    expect(lastText(far.sim)).toMatch(/een cel van de maas werd meer dan 2 keer haar rustvolume opgerekt/);
    expect(lastText(far.sim)).not.toMatch(/houdkracht|onder de volumegrens/);
    // The note names the limit, and what the contact of the walls and the mesh do and do not do (L2 T2, T5; review
    // R11.2, B1: the walls no longer slide into each other).
    expect(wondNote(w)).toMatch(/meer dan 2 keer haar rustvolume opgerekt/);
    expect(wondNote(w)).toMatch(/De wanden van de wond gaan niet door elkaar/);
    expect(wondNote(w)).toMatch(/kent geen wrijving/);
    expect(wondNote(w)).not.toMatch(/in elkaar schuiven/);
    expect(wondNote(w)).toMatch(/hangt ook af van waar langs de wond je pakt/);
    // And the controls: far eversion needs lifting and tilting together (L2 T3).
    expect(PINCET_GRENZEN).toMatch(/Ver everteren lukt alleen als je tegelijk tilt en kantelt/);
  }, 120_000);

  it('L2 T4 paneel: de kracht van de greep in het paneel is de kracht van de greep, niet het moment', () => {
    const g = grasped('A');
    go(g.sim, g.at, hingePose(g, 40), 0.3);
    const m = wondOf(g.sim).gemeten();
    expect(m.moment).not.toBeCloseTo(m.kracht, 3);
    expect(g.sim.greep?.kracht).toBe(m.kracht);
  }, 60_000);

  it('L2 T6 binnen: kantelen naar de wond toe staat ook in de debrief', () => {
    const h = grasped('A');
    go(h.sim, h.at, { ...h.at, pitch: 150 }, 0.5);
    expect(h.sim.greep).not.toBeNull();
    const shown = h.sim.greep?.hoek as number;
    expect(shown).toBeLessThan(-50);
    const row = metric(h.sim, 'pincet_greep_binnen');
    expect(row?.value).toBeCloseTo(-shown, 9);
    expect(row?.label).toMatch(/naar binnen/);
    // Without any inward tilt the row is 0.
    const g = grasped('A');
    go(g.sim, g.at, hingePose(g, 30), 0.3);
    expect(metric(g.sim, 'pincet_greep_binnen')?.value).toBe(0);
  }, 60_000);

  it('L2 T8 bereik: sluiten voorbij het stuk waar het model kan pakken, noemt dat stuk, niet "de uiteinden"', () => {
    const end = grasped('A', 10, -0.3);
    expect(end.sim.grepen).toBe(0);
    const [lo, hi] = wondOf(end.sim).pakBereik();
    expect(hi).toBeGreaterThan(8);
    expect(hi).toBeLessThan(9);
    expect(lo).toBeCloseTo(-hi, 9);
    expect(lastText(end.sim)).toContain(`alleen vastpakken in het middelste stuk van de wond, tot ${hi.toFixed(1).replace('.', ',')} mm van het midden`);
    expect(lastText(end.sim)).not.toMatch(/uiteinden/);
  }, 60_000);
});

describe('Review R11.2: herstel', () => {
  it('B1 probe: na de duw van P8 ligt wand A op (x, y) = (1,05, −2,05) mm niet meer voorbij wand B, aan beide kanten', () => {
    // The reviewer's point: before the repair wall A lay 0,34 mm past wall B there in this push, while the old pair
    // metric (the doubled nodes only) read below 0,05.
    for (const side of ['A', 'B'] as const) {
      const g = grasped(side);
      go(g.sim, g.at, { ...g.at, p: [0, 0, g.p0[2] - sign(side) * 1.5] });
      expect(g.sim.greep, side).not.toBeNull();
      const za = wallZ(g.sim.wondwand('A') as Vec3[][], 1.05, -2.05);
      const zb = wallZ(g.sim.wondwand('B') as Vec3[][], 1.05, -2.05);
      expect(za, side).not.toBeNull();
      expect(zb, side).not.toBeNull();
      expect((za as number) - (zb as number), side).toBeLessThanOrEqual(0.05);
    }
  }, 60_000);

  it('B1 onderweg: halverwege de duw en langs de kantelweg tot 40° overlappen de getekende wanden nergens meer dan 0,05 mm', () => {
    for (const side of ['A', 'B'] as const) {
      const g = grasped(side);
      go(g.sim, g.at, { ...g.at, p: [0, 0, g.p0[2] - sign(side) * 0.75] });
      expect(wallOverlap(g.sim, 0, 6).worst, `${side} halverwege`).toBeLessThanOrEqual(0.05);
      const h = grasped(side);
      let at = h.at;
      for (const theta of [10, 20, 30, 40]) {
        at = go(h.sim, at, hingePose(h, theta));
        expect(h.sim.greep, `${side} ${theta}°`).not.toBeNull();
        expect(wallOverlap(h.sim, 0, 6).worst, `${side} ${theta}°`).toBeLessThanOrEqual(0.05);
      }
    }
  }, 120_000);

  it('B1 na de tegenlezing: een duw in één stap van 1/120 s en een gedraaide greep laten de getekende wanden aan beide kanten niet door elkaar gaan', () => {
    // Tegenlezing of the repair (T2): the contact must hold the walls apart in one step (no passes to spread over), and
    // where the walls cross along their edges, not at a node or a face (T1: a twisted grasp, side B).
    const cases = [
      { side: 'A', pitch: 90, turn: -45, push: 1.5, span: 1 / 120 },
      { side: 'B', pitch: 90, turn: 45, push: 1.5, span: 1 / 120 },
      { side: 'A', pitch: 60, turn: -35, push: 0.75, span: 0.1 },
      { side: 'B', pitch: 60, turn: 35, push: 0.75, span: 0.1 },
    ] as const;
    for (const c of cases) {
      const g = grasped(c.side);
      go(g.sim, g.at, { ...g.at, p: [0, 0, g.p0[2] - sign(c.side) * c.push], pitch: c.pitch, turn: c.turn }, c.span);
      const o = wallOverlap(g.sim, 0, 6);
      expect(o.worst, JSON.stringify(c)).toBeLessThanOrEqual(0.05);
    }
  }, 120_000);

  /** The reviewer's B2: the needle presses the pad down next to the open forceps at (0,8, y, −1); then the forceps closes at height y. */
  const overDent = (y: (surface: number) => number) => {
    const f = forcepsAttempt();
    const R = f.p.needleRadius;
    const at = upright('A', [0.8, 0, -1], 4);
    go(f.sim, f.base, at);
    let c: Vec3 = [0, 3, -1 + R];
    for (let i = 1; i <= 30; i++) {
      c = [0, 3 - (3.2 * i) / 30, -1 + R];
      f.sim.update(FRAME, c, 180, 0, 0, at);
    }
    const surface = (f.sim.kussen as NonNullable<OrSim['kussen']>).verplaatsingOnder(0.8, -1);
    const shut = { ...at, p: [0.8, y(surface), -1] as Vec3, open: 0 };
    f.sim.update(FRAME, c, 180, 0, 0, shut);
    return { sim: f.sim, surface };
  };

  it('B2 ingedrukt oppervlak: boven het vervormde oppervlak pakt het pincet niets, erop en eronder wel', () => {
    const rest = overDent(() => 0);
    // The needle holds the surface there down (the reviewer: −0,305 mm); closing at the rest height is closing in the air.
    expect(rest.surface).toBeLessThan(-0.1);
    expect([rest.sim.grepen, rest.sim.greep, wondOf(rest.sim).vast, rest.sim.forcepsClosures]).toEqual([0, null, null, 1]);
    expect(pincet(rest.sim).some((e) => /pakt de rand/.test(e.text))).toBe(false);
    const above = overDent((s) => s + 0.01);
    expect([above.sim.grepen, above.sim.greep]).toEqual([0, null]);
    for (const [name, dy] of [['op', 0], ['eronder', -0.01]] as const) {
      const on = overDent((s) => s + dy);
      expect([on.sim.grepen, on.sim.greep?.zijde, wondOf(on.sim).vast], name).toEqual([1, 'A', 'A']);
      expect(lastText(on.sim), name).toMatch(/pakt de rand van de wond vast/);
    }
  }, 60_000);

  it('B4 naast de hap: sluiten op het oppervlak geeft dezelfde uitleg als er net onder, aan beide kanten; in de lucht geen', () => {
    const reach = wondParams().graspBite + forcepsSpec('T1').tipWidth / 2;
    for (const side of ['A', 'B'] as const) {
      for (const y of [0, -0.001]) {
        const g = grasped(side, 0, y, {}, reach + 0.25);
        expect([g.sim.forcepsClosures, g.sim.grepen], `${side} ${y}`).toEqual([1, 0]);
        expect(pincet(g.sim).length, `${side} ${y}`).toBe(1);
        expect(lastText(g.sim), `${side} ${y}`).toMatch(/sluit op het weefsel, maar pakt niets vast/);
        expect(lastText(g.sim), `${side} ${y}`).toContain(`binnen ${reach.toFixed(2).replace('.', ',')} mm van de wond`);
      }
      const air = grasped(side, 0, 0.01, {}, reach + 0.25);
      expect([air.sim.forcepsClosures, air.sim.grepen, pincet(air.sim).length], side).toEqual([1, 0, 0]);
    }
  }, 60_000);

  it('B3 korte puls: dezelfde puls van het pincet binnen één stap glipt bij elke ligging ten opzichte van de stap, met dezelfde oorzaak en ruststand', () => {
    const seen = new Set<string>();
    for (let wait = 0; wait <= 8; wait++) {
      const g = grasped();
      const p = (y: number): ForcepsPose => ({ ...g.at, p: [0, y, -1] });
      go(g.sim, g.at, p(3.75));
      expect(g.sim.greep, `${wait}`).not.toBeNull();
      if (wait) g.sim.update(wait / 1000, PARK, 200, 0, 0, p(3.75));
      g.sim.update(0.001, PARK, 200, 0, 0, p(4.25));
      g.sim.update(0.001, PARK, 200, 0, 0, p(3.75));
      g.sim.update(FRAME, PARK, 200, 0, 0, p(3.75));
      expect([g.sim.geglipt, g.sim.greep], `${wait} ms`).toEqual([1, null]);
      expect(atRest(g.sim), `${wait} ms`).toBe(0);
      const told = pincet(g.sim).filter((e) => /glipt uit het pincet/.test(e.text));
      expect(told.length, `${wait} ms`).toBe(1);
      seen.add((told[0] as { text: string }).text);
    }
    expect(seen.size).toBe(1);
  }, 120_000);

  it('B5 normalen: op de gesloten wond krijgt de getekende wondrij de normaal van het hele vlak, zoals in 11.1, ook onder asymmetrische belasting', () => {
    // The pad of 11.1 (one row on the wound) next to the pad of 11.2a (that row twice), with the same asymmetric load.
    const split = padGeometry();
    const rows = PAD_SEG_D + 1;
    const pos = new Float32Array(rows * PAD_COLS * 3);
    const index: number[] = [];
    for (let r = 0; r < rows; r++) for (let i = 0; i < PAD_COLS; i++) pos.set([-PAD_W / 2 + (PAD_W * i) / PAD_SEG_W, 0, -PAD_D / 2 + (PAD_D * r) / PAD_SEG_D], (r * PAD_COLS + i) * 3);
    for (let r = 0; r < rows - 1; r++) for (let i = 0; i < PAD_SEG_W; i++) { const a = r * PAD_COLS + i; const c = a + PAD_COLS; index.push(a, c, a + 1, a + 1, c, c + 1); }
    const whole = new THREE.BufferGeometry();
    whole.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    whole.setIndex(index);
    const load = (x: number, z: number): Vec3 => [0.2 * Math.exp(-((x - 0.5) ** 2 + (z + 0.8) ** 2) / 3), -0.6 * Math.exp(-((x - 0.5) ** 2 + (z + 1) ** 2) / 2) + 0.05 * x, 0.15 * Math.exp(-((x + 1) ** 2 + (z - 0.6) ** 2) / 4)];
    for (const g of [whole, split]) {
      const p = g.attributes.position as THREE.BufferAttribute;
      for (let v = 0; v < p.count; v++) {
        const [dx, dy, dz] = load(p.getX(v), p.getZ(v));
        p.setXYZ(v, p.getX(v) + dx, dy, p.getZ(v) + dz);
      }
      g.computeVertexNormals();
    }
    const ns = split.attributes.normal as THREE.BufferAttribute;
    const nw = whole.attributes.normal as THREE.BufferAttribute;
    const angle = (a: THREE.BufferAttribute, i: number, b: THREE.BufferAttribute, j: number) => {
      const d = a.getX(i) * b.getX(j) + a.getY(i) * b.getY(j) + a.getZ(i) * b.getZ(j);
      return Math.acos(Math.min(1, d / Math.hypot(a.getX(i), a.getY(i), a.getZ(i)) / Math.hypot(b.getX(j), b.getY(j), b.getZ(j))));
    };
    // The earlier join (the mean of the two one-sided normals) is off on this load: the check has teeth.
    let before = 0;
    for (let i = 0; i < PAD_COLS; i++) {
      const a = PAD_ROW_WOUND * PAD_COLS + i;
      const m = new THREE.Vector3(ns.getX(a) + ns.getX(a + PAD_COLS), ns.getY(a) + ns.getY(a + PAD_COLS), ns.getZ(a) + ns.getZ(a + PAD_COLS)).normalize();
      const w = new THREE.BufferAttribute(new Float32Array([m.x, m.y, m.z]), 3);
      before = Math.max(before, angle(w, 0, nw, PAD_ROW_WOUND * PAD_COLS + i));
    }
    expect(before).toBeGreaterThan(1e-3);
    joinWoundNormals(split, 1e-4);
    // Every vertex of the drawn pad: the position bit for bit, the normal within the rounding of the drawing (float32).
    let worst = 0;
    const ps = split.attributes.position as THREE.BufferAttribute;
    const pw = whole.attributes.position as THREE.BufferAttribute;
    for (let r = 0; r < rows; r++) {
      for (const copy of r === PAD_ROW_WOUND ? [r, r + 1] : [r <= PAD_ROW_WOUND ? r : r + 1]) {
        for (let i = 0; i < PAD_COLS; i++) {
          const v = copy * PAD_COLS + i;
          const u = r * PAD_COLS + i;
          expect([ps.getX(v), ps.getY(v), ps.getZ(v)]).toEqual([pw.getX(u), pw.getY(u), pw.getZ(u)]);
          worst = Math.max(worst, angle(ns, v, nw, u));
        }
      }
    }
    expect(worst).toBeLessThan(1e-6);
  });
});
