/**
 * Ronde 10.3a, tegendruk: het oppervlak met een tafel, en te hard drukken (docs/rondes/ronde-10.md, L18, L22, L24, L25).
 * De naam van elke test begint met het nummer van het criterium. De referentie komt uit een eigen berekening buiten de
 * productcode (scripts/dev/r10_3/referentie.ts). De naald voelt de druk pas in 10.3b.
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { attemptOf, exportAttempt, newAttempt, readExport, replayAttempt, restoreBefore } from './attempt';
import { DrukToestand, type DrukPunt } from './druk';
import { forcepsTips, type ForcepsPose, type ForcepsSpec } from './forceps';
import { driveIdeal } from './holder';
import { forcepsSpec, holderSpec, needleSpec, TASK_NEEDLES, withNeedle } from './needles';
import { orParams } from './params';
import { indentForce, OK_MODEL, OrSim, PINCET_GRENZEN, type Vec3 } from './sim';
import { WEEFSELS, type WeefselId } from './weefsel';

const FRAME = 1 / 60;
const PARK: Vec3 = [0, 12, -4];
const REF = JSON.parse(readFileSync(new URL('./reference/r10-3-druk.json', import.meta.url), 'utf8')) as {
  plekken: [number, number, 'A' | 'B'][];
  weefsels: Record<WeefselId, { naam: string; tips: DrukPunt[]; y: number[] }[]>;
};

/** A T1 attempt of the app in a tissue, past the noise floor, the needle parked above the pad. */
function start(weefsel: WeefselId = 'kussen', over: Partial<ForcepsSpec> = {}) {
  const app = newAttempt('T1', { needle: TASK_NEEDLES.T1.standard, forceps: true, ...(weefsel !== 'kussen' ? { weefsel } : {}) }).sim;
  const sim = new OrSim({ ...app.p, noiseFloorS: 0.1 }, 'T1', undefined, { ...app.opts, forceps: { ...(app.opts.forceps as ForcepsSpec), ...over } });
  const f: ForcepsPose = { p: [0, 3, 5], yaw: 90, pitch: 90, turn: 0, open: 0 };
  for (let i = 0; i < 10; i++) sim.update(FRAME, PARK, 200, 0, 0, f);
  expect(sim.started).toBe(true);
  return { sim, f };
}
/** The forceps to a pose in n frames of dt, the needle still. */
function naar(sim: OrSim, f: ForcepsPose, to: Partial<ForcepsPose>, n = 6, dt = FRAME): ForcepsPose {
  const end = { ...f, ...to };
  for (let i = 1; i <= n; i++) {
    const a = i / n;
    const m = (x: number, y: number) => x + (y - x) * a;
    sim.update(dt, PARK, 200, 0, 0, { p: [m(f.p[0], end.p[0]), m(f.p[1], end.p[1]), m(f.p[2], end.p[2])], yaw: end.yaw, pitch: end.pitch, turn: end.turn, open: m(f.open, end.open) });
  }
  return end;
}
const teHard = (sim: OrSim) => sim.events.filter((e) => /te hard/.test(e.text));
/** The depth at which the law of the tissue reaches a force. */
function diepteBij(sim: OrSim, force: number): number {
  let lo = 0;
  let hi = 5;
  for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (indentForce(sim.p, m) < force) lo = m; else hi = m; }
  return lo;
}
const druk = (sim: OrSim): DrukToestand => {
  expect(sim.druk).toBeTruthy();
  return sim.druk as DrukToestand;
};
/** What must hold for any pressing forceps: depth under each point, the table, the walls. */
function controle(d: DrukToestand, tips: DrukPunt[], naam: string) {
  const m = d.mesh;
  const u = d.alles();
  for (const t of tips) {
    const y = -d.verplaatsing(t.x, t.z, t.z > 0 ? 'B' : 'A')[1];
    // The deepest point sets the tissue; another point close by can hang in its dent, never show below it.
    expect(y, `${naam}: diepte onder de punt`).toBeGreaterThan(t.depth - 0.05);
  }
  const diepst = tips.reduce((a, b) => (b.depth > a.depth ? b : a));
  expect(Math.abs(-d.verplaatsing(diepst.x, diepst.z, diepst.z > 0 ? 'B' : 'A')[1] - diepst.depth), `${naam}: diepste punt`).toBeLessThan(0.05);
  for (const n of m.loose) expect(u[3 * n + 1] as number, `${naam}: bodem`).toBeGreaterThan(-0.01);
  // The walls on their drawn places: every node of one wall against the face of the other that it lies over (z along the wound's normal).
  const A = d.wand('A');
  const B = d.wand('B');
  let overlap = 0;
  const tegen = (rows: Vec3[][], q: Vec3, sgn: number) => {
    for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i + 1 < (rows[r] as Vec3[]).length; i++) {
      const [a, b, c, e] = [rows[r]?.[i], rows[r + 1]?.[i], rows[r]?.[i + 1], rows[r + 1]?.[i + 1]] as [Vec3, Vec3, Vec3, Vec3];
      for (const [p1, p2, p3] of [[a, b, c], [c, b, e]] as [Vec3, Vec3, Vec3][]) {
        const det = (p2[1] - p3[1]) * (p1[0] - p3[0]) + (p3[0] - p2[0]) * (p1[1] - p3[1]);
        if (Math.abs(det) < 1e-12) continue;
        const l1 = ((p2[1] - p3[1]) * (q[0] - p3[0]) + (p3[0] - p2[0]) * (q[1] - p3[1])) / det;
        const l2 = ((p3[1] - p1[1]) * (q[0] - p3[0]) + (p1[0] - p3[0]) * (q[1] - p3[1])) / det;
        if (l1 < 0 || l2 < 0 || l1 + l2 > 1) continue;
        overlap = Math.max(overlap, sgn * (l1 * p1[2] + l2 * p2[2] + (1 - l1 - l2) * p3[2] - q[2]));
      }
    }
  };
  // Nodes, and points between them (les 44: two walls can cross at their edges between the nodes).
  const punten = (rows: Vec3[][]): Vec3[] => rows.slice(0, -1).flatMap((row, r) => row.slice(0, -1).flatMap((a, i) => {
    const [b, c, e] = [rows[r + 1]?.[i], row[i + 1], rows[r + 1]?.[i + 1]] as [Vec3, Vec3, Vec3];
    const out: Vec3[] = [];
    for (const [p, q, s] of [[a, b, c], [c, b, e]] as [Vec3, Vec3, Vec3][]) for (let u = 0; u <= 4; u++) for (let v = 0; u + v <= 4; v++) out.push([0, 1, 2].map((n) => ((4 - u - v) * (p[n] as number) + u * (q[n] as number) + v * (s[n] as number)) / 4) as Vec3);
    return out;
  }));
  const dichtbij = (p: Vec3) => tips.some((t) => Math.abs(t.x - p[0]) < 6);
  for (const q of punten(A).filter(dichtbij)) tegen(B, q, -1);
  for (const q of punten(B).filter(dichtbij)) tegen(A, q, 1);
  expect(overlap, `${naam}: wanden door elkaar`).toBeLessThan(0.05);
  for (const s of ['A', 'B'] as const) {
    if (tips.some((t) => (s === 'A' ? t.z <= d.halveBreedte : t.z >= -d.halveBreedte))) continue;
    let zakt = 0;
    for (let i = 0; i <= m.nx; i++) for (let k = 0; k <= m.nz; k++) {
      const z = m.spec.zs[k] as number;
      if (s === 'A' ? z <= 0 : z >= 0) zakt = Math.max(zakt, -(u[3 * m.nodeOn(i, m.ny, k, s) + 1] as number));
    }
    expect(zakt, `${naam}: overkant ${s}`).toBeLessThan(0.05);
  }
}

describe('Ronde 10.3a L18: één oppervlak, op de snede met een tafel', () => {
  it.each(WEEFSELS)('L18 oppervlak: %s: twintig plekken als de referentie, diep als de punt, niet onder de tafel, wanden en overkant vrij', (w) => {
    const { sim } = start(w);
    const d = druk(sim);
    for (const s of REF.weefsels[w]) {
      d.zet(s.tips);
      REF.plekken.forEach(([x, z, side], i) => expect(Math.abs(d.verplaatsing(x, z, side)[1] - (s.y[i] as number)), `${s.naam}, plek ${i}`).toBeLessThan(0.05));
      controle(d, s.tips, `${w}, ${s.naam}`);
    }
  }, 120_000);

  it('L18 oppervlak: willekeurige standen, dicht en open, ongelijk diep, dicht bij en over de wond, en twee punten op bijna dezelfde plek (les 36)', () => {
    let seed = 11;
    const r = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (const w of ['kussen', 'atrium'] as const) {
      const d = druk(start(w).sim);
      for (let i = 0; i < 25; i++) {
        const [x, z, depth] = [(r() - 0.5) * 16, (r() - 0.5) * 14, 0.05 + 1.3 * r()];
        const open = i % 3 === 0 ? 0 : i % 3 === 1 ? 1e-7 : 0.5 + 5 * r();
        const h = 2 * Math.PI * r();
        const tips = open ? [{ x, z, depth }, { x: x + open * Math.cos(h), z: z + open * Math.sin(h), depth: open < 1e-3 ? depth : 0.05 + 1.3 * r() }] : [{ x, z, depth }];
        d.zet(tips);
        controle(d, tips, `${w} ${i} ${JSON.stringify(tips)}`);
      }
    }
  }, 180_000);

  it('L18 door de simulatie: het pincet omlaag geeft precies dat evenwicht; paneel en tekening lezen hetzelfde, en loslaten zet het weefsel in dezelfde stap terug', () => {
    const { sim, f } = start();
    const g = naar(sim, f, { p: [0, -1, 5] });
    const apart = new DrukToestand(druk(sim).mesh, sim.p.tentSigma, (sim.opts.forceps as ForcepsSpec).tipWidth / 2, (sim.opts.forceps as ForcepsSpec).tipRise);
    apart.zet([{ x: 0, z: 5, depth: 1 }]);
    for (const [x, z, side] of REF.plekken) expect(sim.tekenpunt(x, z, side)[1]).toBeCloseTo(apart.verplaatsing(x, z, side)[1], 9);
    expect(sim.tekenpunt(0, 5, 'B')[1]).toBeCloseTo(-1, 6);
    expect(sim.forcepsForce).toBeCloseTo(indentForce(sim.p, 1), 12);
    expect(sim.wondwand('B')).not.toBeNull();
    naar(sim, g, { p: [0, 0.1, 5] }, 1);
    expect(sim.tekenpunt(0, 5, 'B')).toEqual([0, 0, 0]);
    expect(sim.wondwand('B')).toBeNull();
  }, 60_000);

  it('L18 mutatie: zonder tafel zakt de losse bodem en kantelt de rand mee', () => {
    const { sim } = start();
    const d = druk(sim);
    const zonder = new DrukToestand(d.mesh, d.sigma, d.halveBreedte, d.oploop, { tafel: false });
    const tips = [{ x: 0, z: 5, depth: 1 }];
    zonder.zet(tips);
    expect(() => controle(zonder, tips, 'zonder tafel')).toThrow();
    expect(zonder.verplaatsing(0, 0, 'B')[1]).toBeLessThan(-0.5);
  }, 60_000);

  it('L18 mutatie: paren de wanden alleen zoals ze in rust lagen, dan gaan ze door elkaar', () => {
    const { sim } = start();
    const d = druk(sim);
    const vast = new DrukToestand(d.mesh, d.sigma, d.halveBreedte, d.oploop, { wanden: false });
    const tips = [{ x: -2.4, z: 1.2, depth: 1 }];
    vast.zet(tips);
    expect(() => controle(vast, tips, 'vaste paren')).toThrow(/wanden door elkaar/);
  }, 60_000);

  it('L18 erboven: met het pincet boven het weefsel is een hele steek bitgelijk aan een steek met het pincet stil in de lucht', () => {
    const steek = (beweeg: boolean) => {
      const { sim, f } = start();
      const p = sim.p;
      const c: Vec3 = [0, p.needleRadius - 2, 0];
      const half = (Math.acos((p.needleRadius - 2) / p.needleRadius) * 180) / Math.PI;
      let i = 0;
      const g = () => (beweeg ? { ...f, p: [Math.sin(i / 9) * 4, 0.02 + Math.abs(Math.sin(i / 7)), 5] as Vec3, open: (i++ % 5) + 0.5 } : f);
      for (let k = 0; k < 30; k++) sim.update(FRAME, [c[0], c[1] + 6 - (6 * k) / 29, c[2]], 270 - half - 20, 0, 0, g());
      for (let t = 270 - half - 20; t < 270 + half + 25; t += 0.5) sim.update(FRAME, c, t, 0, 0, g());
      return JSON.stringify([sim.holes, sim.force, sim.events.filter((e) => e.kind !== 'pincet'), sim.kussen?.verplaatsing() && [...(sim.kussen?.verplaatsing() ?? [])]]);
    };
    expect(steek(true)).toBe(steek(false));
  }, 60_000);

  it('L18 samen: naald en pincet drukken tegelijk; geen van beide ligt meer dan 0,05 mm onder het getekende weefsel', () => {
    for (const [dx, dz] of [[1, 1], [0, 2], [2.5, 0], [0, -2.2], [5, 1]] as const) {
      const { sim, f } = start();
      const r = sim.p.needleRadius;
      const z = -4;
      // The tip straight down (theta 180° points along −y), 0,25 mm in the tissue without a prick.
      const c = (y: number): Vec3 => [0, y, z + r];
      const g = (y: number): ForcepsPose => ({ ...f, p: [dx, y, z + dz] });
      for (let i = 0; i <= 40; i++) sim.update(FRAME, c(2 - (2.22 * i) / 40), 180, 0, 0, g(1 - (1.9 * i) / 40));
      expect(sim.phase).toBe('indrukken');
      const tip = sim.tip();
      expect(tip[1]).toBeLessThan(-0.15);
      expect(sim.tekenpunt(tip[0], tip[2], 'A')[1], `${dx} ${dz} naald`).toBeLessThan(tip[1] + 0.05);
      const q = (sim.forceps as ForcepsPose).p;
      // The forceps is the deeper of the two: the tissue lies right against it, not below it either.
      expect(Math.abs(sim.tekenpunt(q[0], q[2], q[2] > 0 ? 'B' : 'A')[1] - q[1]), `${dx} ${dz} pincet`).toBeLessThan(0.05);
    }
    // The needle lifts the tissue from below at the exit while the forceps presses beside it: the tissue covers the tip and does not
    // come up through the forceps.
    // (Closer than about 1 mm the needle pulls up what the forceps pushes down; that is a known limit of the drawing until 10.3b.)
    for (const dz of [1.5, 3, -1.5]) {
      const { sim, f } = start();
      const r = sim.p.needleRadius;
      const c: Vec3 = [0, r - 2, 0];
      const half = (Math.acos((r - 2) / r) * 180) / Math.PI;
      const g: ForcepsPose = { ...f, p: [0, 2, 3.5 + dz] };
      // Loaded near the thread, so that the jaws stay clear of the tissue until the exit.
      expect(sim.grasp(0.06, 90)).toBe(true);
      for (let k = 0; k < 30; k++) sim.update(FRAME, [c[0], c[1] + 6 - (6 * k) / 29, c[2]], 270 - half - 20, 0, 0, g);
      let th = 270 - half - 20;
      while (!(sim.phase === 'uittenten' && sim.tip()[1] > 0.1) && th < 400) sim.update(FRAME, c, (th += 0.25), 0, 0, g);
      expect(sim.phase).toBe('uittenten');
      for (let i = 1; i <= 20; i++) sim.update(FRAME, c, th, 0, 0, { ...g, p: [0, 2 - (2.9 * i) / 20, 3.5 + dz] });
      expect(sim.phase).toBe('uittenten');
      const tip = sim.tip();
      expect(sim.tekenpunt(tip[0], tip[2], 'B')[1], `${dz} naald van onderen`).toBeGreaterThan(tip[1] - 0.05);
      expect(Math.abs(sim.tekenpunt(0, 3.5 + dz, 'B')[1] + 0.9), `${dz} pincet ernaast`).toBeLessThan(0.05);
    }
  }, 60_000);

  it('L18 greep: sluiten op de wondrand pakt nog steeds, zonder sprong in de tekening; opgetild draagt de rand zijn deuk mee', () => {
    const { sim, f } = start();
    const g = naar(sim, f, { p: [0, -1, 1], open: 4 });
    expect(druk(sim).drukt).toBe(true);
    const dicht = naar(sim, g, { open: 0 });
    expect(sim.greep?.zijde).toBe('B');
    const apart = new DrukToestand(druk(sim).mesh, sim.p.tentSigma, druk(sim).halveBreedte, druk(sim).oploop);
    apart.zet([{ x: 0, z: 1, depth: 1 }]);
    const gelijk = () => {
      for (const [x, z, side] of REF.plekken) expect(Math.abs(sim.tekenpunt(x, z, side)[1] - apart.verplaatsing(x, z, side)[1])).toBeLessThan(1e-9);
      for (const side of ['A', 'B'] as const) sim.wondwand(side)?.forEach((row, r) => row.forEach((q, i) => q.forEach((v, c) => expect(Math.abs(v - (apart.wand(side)[r]?.[i]?.[c] as number))).toBeLessThan(1e-9))));
    };
    gelijk();
    // Still, held: the same drawing; lifted, the edge comes up with it.
    const y = naar(sim, dicht, {}, 3);
    gelijk();
    naar(sim, y, { p: [0, 0, 1] });
    expect(sim.tekenpunt(0, 1, 'B')[1]).toBeGreaterThan(apart.verplaatsing(0, 1, 'B')[1] + 0.9);
  }, 60_000);
});

describe('Ronde 10.3a: tegenlezing', () => {
  it('T1 wanden: ook bij een open, gedraaid pincet over de wond gaan de wanden nergens door elkaar (ribben die elkaar kruisen)', () => {
    const cases: [WeefselId, Vec3, number, number][] = [
      ['atrium', [-1.5, -1.55, 0], 4, 120], ['atrium', [-1.5, -1.2, 0], 4, 120], ['atrium', [-1.5, -0.8, 0], 4, 120],
      ['atrium', [0, -1.6, 1.5], 3, 105], ['kussen', [-3.5, -0.95, 0], 4, 45], ['aorta', [-1.5, -0.55, 0], 4, 120],
    ];
    for (const [w, p, open, turn] of cases) {
      const { sim, f } = start(w);
      naar(sim, { ...f, p: [p[0], 1, p[2]], open, turn }, { p }, 8);
      expect(druk(sim).drukt).toBe(true);
      controle(druk(sim), [...druk(sim).stand], `${w} ${JSON.stringify(p)} ${open} ${turn}`);
    }
    let seed = 14;
    const r = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (const w of ['atrium', 'kussen'] as const) {
      const d = druk(start(w).sim);
      for (let i = 0; i < 60; i++) {
        const [x, z, open, h] = [(r() - 0.5) * 12, (r() - 0.5) * 4, 1 + 6 * r(), 2 * Math.PI * r()];
        const max = w === 'atrium' ? 1.7 : 1.1;
        const tips = [-1, 1].map((k) => ({ x: x + (k * open * Math.cos(h)) / 2, z: z + (k * open * Math.sin(h)) / 2, depth: 0.1 + (max - 0.1) * r() }));
        d.zet(tips);
        controle(d, tips, `${w} ${i} ${JSON.stringify(tips)}`);
      }
    }
  }, 300_000);

  it('T2 sprong: twee punten schuin over de wond, in stappen van 0,0002 mm: geen enkele richting springt', () => {
    for (const [w, D, van] of [['atrium', 1.5, 0.36], ['kussen', 0.95, 0.475]] as const) {
      const d = druk(start(w).sim);
      let vorig: number[] | null = null;
      for (let i = 0; i <= 120; i++) {
        const s = van + i * 0.0002;
        d.zet([{ x: s - 1, z: -1.73, depth: D }, { x: s + 1, z: 1.73, depth: D }]);
        const nu = (['A', 'B'] as const).flatMap((k) => [...d.verplaatsing(0.5, 0, k), ...d.verplaatsing(-0.5, 0, k)]);
        if (vorig) nu.forEach((v, q) => expect(Math.abs(v - ((vorig as number[])[q] as number)), `${w} s ${s.toFixed(4)}, ${q}`).toBeLessThan(0.02));
        vorig = nu;
      }
    }
  }, 120_000);

  it('T5 puls: boven 120 beelden per seconde telt een puls ook met de naald in het pincet, en vlak voor het pakken van een rand', () => {
    const { sim, f } = start();
    const g = { ...f, open: 4 };
    sim.update(1 / 120, PARK, 200, 0, 0, { ...g, p: [0, 0.2, 1] });
    for (const q of [{ p: [0, -1.6, 1] as Vec3, open: 4 }, { p: [0, -0.5, 1] as Vec3, open: 0 }]) sim.update(1 / 1000, PARK, 200, 0, 0, { ...g, ...q });
    for (let i = 0; i < 3; i++) sim.update(1 / 120, PARK, 200, 0, 0, { ...g, p: [0, -0.5, 1], open: 0 });
    expect(sim.greep).not.toBeNull();
    expect(sim.teHard).toBe(1);
    expect(sim.forcepsPeak).toBeCloseTo(indentForce(sim.p, 1.6), 9);
  }, 60_000);

  it('T6 naast het blok: een punt voorbij de rand drukt nergens op: geen kracht, geen fout, geen deuk', () => {
    for (const p of [[0, -2, 20], [0, -2, 25], [35, -2, 0]] as Vec3[]) {
      const { sim, f } = start();
      naar(sim, { ...f, p: [p[0], 1, p[2]] }, { p });
      expect([sim.forcepsForce, sim.forcepsPeak, sim.teHard, sim.deform.forceps.length, druk(sim).drukt], JSON.stringify(p)).toEqual([0, 0, 0, 0, false]);
    }
  }, 60_000);

  it('T7 twee punten: een open pincet geeft door de simulatie twee deuken, elk zo diep als zijn punt', () => {
    const { sim, f } = start();
    naar(sim, { ...f, yaw: 0, open: 5 }, { p: [0, -0.7, 5] });
    expect(druk(sim).stand.length).toBe(2);
    for (const t of forcepsTips(sim.forceps as ForcepsPose)) expect(sim.tekenpunt(t[0], t[2], t[2] > 0 ? 'B' : 'A')[1]).toBeCloseTo(t[1], 3);
  }, 60_000);

  it('T7 hangt: zit de naald in een losgelaten rand, dan drukt het pincet op het hele kussen en niet op de snede', () => {
    const { sim, f } = start();
    expect(sim.grasp(0.06, 90)).toBe(true);
    const g = naar(sim, naar(sim, { ...f, open: 4 }, { p: [0, -1, -1], open: 4 }), { open: 0 });
    expect(sim.greep?.zijde).toBe('A');
    const r = sim.p.needleRadius;
    const half = (Math.acos((r - 2) / r) * 180) / Math.PI;
    for (let k = 0; k < 30; k++) sim.update(FRAME, [0, r + 4 - (6 * k) / 29, 0], 270 - half - 20, 0, 0, g);
    for (let t = 270 - half - 20; t < 270 - half + 30; t += 0.5) sim.update(FRAME, [0, r - 2, 0], t, 0, 0, g);
    expect(sim.holes.length).toBe(1);
    const c = sim.pose();
    for (let i = 0; i < 12; i++) sim.update(FRAME, c.c, c.theta, 0, 0, { ...g, open: Math.min(4, i), p: [3, -0.8, -5] });
    expect(sim.events.some((e) => /de rand hangt aan de naald/.test(e.text))).toBe(true);
    expect(sim.forcepsForce).toBeGreaterThan(0.5);
    expect(druk(sim).drukt).toBe(false);
    expect((sim.kussen as NonNullable<OrSim['kussen']>).oppervlak(3, -5)[1]).toBeLessThan(-0.1);
  }, 60_000);

  it('T7 samen: beweegt een van beide handen, dan verandert de gezamenlijke tekening mee; en het weefsel zakt onder de naald niet dieper dan een van beide het duwt', () => {
    const { sim, f } = start();
    const r = sim.p.needleRadius;
    const beeld = (naald: number, dz: number) => {
      sim.update(FRAME, [0, naald, -4 + r], 180, 0, 0, { ...f, p: [0, -0.9, -4 + dz] });
      return sim.tekenpunt(0, -4, 'A')[1];
    };
    for (let y = 2; y > -0.2; y -= 0.1) beeld(y, 3);
    const ver = beeld(-0.22, 3);
    expect(sim.phase).toBe('indrukken');
    const dicht = beeld(-0.22, 2);
    expect(dicht).toBeLessThan(ver - 0.05);
    const alleen = Math.min((sim.kussen as NonNullable<OrSim['kussen']>).oppervlak(0, -4)[1], druk(sim).verplaatsing(0, -4, 'A')[1]);
    expect(dicht).toBeGreaterThan(alleen - 0.05);
    // And back: the same picture as before.
    expect(beeld(-0.22, 3)).toBeCloseTo(ver, 3);
  }, 60_000);
});

describe('Ronde 10.3a L22: te hard', () => {
  it.each(['kussen', 'atrium', 'aorta'] as const)('L22 grens: %s: net onder de grens 0 fouten, net erboven 1; drie keer te hard is 3', (w) => {
    const { sim, f } = start(w);
    const grens = (sim.opts.forceps as ForcepsSpec).pressLimit;
    expect(grens).toBe(1.5);
    const d = diepteBij(sim, grens);
    const g = naar(sim, f, { p: [0, -(d - 1e-4), 5] });
    expect(sim.teHard).toBe(0);
    const h = naar(sim, g, { p: [0, -(d + 1e-4), 5] });
    expect(sim.teHard).toBe(1);
    // Deeper, and back to just above the limit: still the same time.
    naar(sim, naar(sim, h, { p: [0, -(d + 0.2), 5] }), { p: [0, -(d + 1e-4), 5] });
    expect(sim.teHard).toBe(1);
    let q = naar(sim, h, { p: [0, -(d - 1e-3), 5] });
    for (let i = 0; i < 2; i++) q = naar(sim, naar(sim, q, { p: [0, -(d + 0.05), 5] }), { p: [0, -(d - 1e-3), 5] });
    expect(sim.teHard).toBe(3);
    expect(teHard(sim).length).toBe(3);
    expect(sim.metrics().find((m) => m.id === 'pincet_te_hard')?.value).toBe(3);
    expect(sim.metrics().find((m) => m.id === 'fouten')?.value).toBe(3);
    // Message, panel (the attempt's own value) and debrief name the same number, and that it has no source.
    expect(teHard(sim)[0]?.text).toMatch(/drukt te hard op het weefsel: 1,50 N, meer dan 1,5 N/);
    expect(teHard(sim)[0]?.text).toMatch(/modelgrens zonder bron/);
    const m = sim.metrics().find((x) => x.id === 'pincet_te_hard');
    expect(`${m?.target} ${m?.note}`).toMatch(/1,5 N.*modelgrens zonder bron/);
  }, 60_000);

  it('L22 grens: prothese: geen fout, hoe hard ook, en de debrief zegt dat het daar niet telt', () => {
    const { sim, f } = start('prothese');
    naar(sim, f, { p: [0, -1, 5] });
    expect(sim.forcepsForce).toBeGreaterThan(5);
    expect(sim.teHard).toBe(0);
    expect(teHard(sim)).toEqual([]);
    const m = sim.metrics().find((x) => x.id === 'pincet_te_hard');
    expect(m?.value).toBeNull();
    expect(m?.note).toMatch(/prothese telt te hard drukken niet als fout/);
  }, 60_000);

  it('L22 beeldsnelheid: hetzelfde aantal, op hetzelfde moment, bij vijf beeldsnelheden en een onregelmatige reeks', () => {
    const run = (dts: number[]) => {
      const { sim, f } = start();
      const t0 = sim.t;
      let t = 0;
      for (const dt of dts) {
        t += dt;
        // Straight lines between corners every 0,2 s, so that every frame rate plays the same way.
        const s = t / 0.2;
        const k = Math.floor(s + 1e-9);
        const y = (q: number) => (q % 2 === 0 ? 0.5 : -1.4);
        sim.update(dt, PARK, 200, 0, 0, { ...f, p: [0, y(k) + (y(k + 1) - y(k)) * (s - k), 5] });
      }
      return { n: sim.teHard, t: teHard(sim).map((e) => e.t - t0), piek: sim.forcepsPeak };
    };
    const vast = (hz: number) => new Array<number>(Math.round(1.6 * hz)).fill(1 / hz);
    const ref = run(vast(120));
    expect(ref.n).toBe(4);
    const reeks: number[] = [];
    for (let i = 0; i < 16; i++) reeks.push(0.013, 0.037, 0.021, 0.029);
    for (const [naam, dts] of [['10', vast(10)], ['30', vast(30)], ['60', vast(60)], ['1000', vast(1000)], ['reeks', reeks]] as [string, number[]][]) {
      const q = run(dts);
      expect(q.n, naam).toBe(4);
      expect(q.piek, naam).toBeCloseTo(ref.piek, 6);
      // A corner between two frames of the irregular series is cut off; the others play the same way.
      if (naam !== 'reeks') q.t.forEach((v, i) => expect(Math.abs(v - (ref.t[i] as number)), `${naam} ${i}`).toBeLessThan(1e-9));
    }
  }, 120_000);

  it('L22 puls: een puls korter dan een rekenstap, boven 120 beelden per seconde, telt en staat in de grootste druk (les 42)', () => {
    const { sim, f } = start();
    sim.update(1 / 120, PARK, 200, 0, 0, { ...f, p: [0, 0.2, 5] });
    for (const y of [0.2, -1.4, 0.2, 0.2, 0.2, 0.2]) sim.update(1 / 1000, PARK, 200, 0, 0, { ...f, p: [0, y, 5] });
    for (let i = 0; i < 4; i++) sim.update(1 / 120, PARK, 200, 0, 0, { ...f, p: [0, 0.2, 5] });
    expect(sim.teHard).toBe(1);
    expect(sim.forcepsPeak).toBeCloseTo(indentForce(sim.p, 1.4), 9);
    expect(sim.forcepsForce).toBe(0);
  }, 60_000);

  it('L22 les 11: een drukgrens van nul, negatief of oneindig geeft een fout bij de start, met het id', () => {
    for (const v of [0, -1, Infinity, NaN]) {
      expect(() => start('kussen', { pressLimit: v })).toThrow(/pincet\.drukgrens_n/);
      expect(() => start('kussen', { tipRise: v })).toThrow(/pincet\.onderkant_oploop/);
    }
  });

  it('L22 T0 en MA: het pincet drukt daar zoals voorheen, zonder fout', () => {
    const sim = newAttempt('T0', { needle: TASK_NEEDLES.T0.standard, forceps: true }).sim;
    const f = { ...(sim.forceps as ForcepsPose), open: 0 };
    for (let i = 0; i < 700; i++) sim.update(FRAME, PARK, 200, 0, 0, { ...f, p: [0, i < 650 ? 3 : -1.5, 5] });
    expect(sim.forcepsForce).toBeGreaterThan(1.5);
    expect(sim.druk).toBeNull();
    expect(sim.metrics().some((m) => m.id === 'pincet_te_hard')).toBe(false);
    expect(teHard(sim)).toEqual([]);
  }, 60_000);
});

describe('Ronde 10.3a L24: naspelen en labels', () => {
  it.each(['kussen', 'aorta'] as const)('L24 naspelen: %s: drukken, te hard, sluiten, pakken en loslaten spelen uit de export bitgelijk na, met de grens van de export', (w) => {
    const { sim, f } = start(w, { pressLimit: 0.9 });
    let g = naar(sim, f, { p: [1, -0.9, 4], open: 3 });
    g = naar(sim, g, { p: [-1, -0.7, 5], open: 1 });
    g = naar(sim, g, { p: [0, 1, 1], open: 4 });
    g = naar(sim, g, { p: [0, -1, 1] });
    g = naar(sim, g, { open: 0 });
    naar(sim, naar(sim, g, { p: [0, -0.5, 1.2] }), { open: 4 });
    expect(sim.teHard).toBeGreaterThan(0);
    const key = (s: OrSim) => JSON.stringify([s.events, s.poses, s.teHard, s.forcepsForce, s.forcepsPeak, s.tekenpunt(0, 4, 'B'), s.metrics()]);
    expect(key(replayAttempt(attemptOf(sim)).sim)).toBe(key(sim));
    const json = exportAttempt(attemptOf(sim));
    expect(json.model).toBe('ok-10.3a');
    expect(json.format).toBe(w === 'kussen' ? 'dsim-or-poses/6' : 'dsim-or-poses/7');
    expect((json.setup?.forceps as ForcepsSpec).pressLimit).toBe(0.9);
    const r = readExport(JSON.stringify(json));
    expect(r.note).toBeNull();
    expect(r.same).toBe(true);
    expect(key(r.attempt.sim)).toBe(key(sim));
  }, 120_000);

  it('L24 een export van ok-10.2.1 zonder drukgrens krijgt die uit het register, met de melding over het model', () => {
    const { sim, f } = start();
    naar(sim, f, { p: [0, 1, 5] });
    const json = exportAttempt(attemptOf(sim));
    const { pressLimit: _weg, tipRise: _ook, ...oud } = json.setup?.forceps as ForcepsSpec;
    const r = readExport(JSON.stringify({ ...json, model: 'ok-10.2.1', setup: { ...json.setup, forceps: oud } }));
    expect(r.note).toMatch(/ander model van de OK-fysica \(ok-10\.2\.1; dit is ok-10\.3a\)/);
    expect(r.attempt.sim.opts.forceps?.pressLimit).toBe(1.5);
    expect(r.attempt.sim.opts.forceps?.tipRise).toBe(2);
  }, 60_000);

  it('L24 restoreBefore: terug tot vóór een steek met een drukkend pincet geeft dezelfde stand als toen', () => {
    const p = withNeedle({ ...orParams(), noiseFloorS: 0.1, t1Stitches: 2 }, needleSpec(TASK_NEEDLES.T1.standard));
    const sim = new OrSim(p, 'T1', undefined, { needle: needleSpec(TASK_NEEDLES.T1.standard), holder: holderSpec(), forceps: forcepsSpec('T1') });
    const half = (Math.acos((p.needleRadius - 2) / p.needleRadius) * 180) / Math.PI;
    const steek = (k: number, druk: number) => {
      const c: Vec3 = [sim.marker(k).entry[0], p.needleRadius - 2, 0];
      const f: ForcepsPose = { p: [c[0] + 3, -druk, 6], yaw: 90, pitch: 90, turn: 0, open: 0 };
      for (let i = 0; i <= 50; i++) sim.update(FRAME, [c[0], c[1] + 8 - (8 * Math.max(0, i - 10)) / 40, c[2]], 270 - half - 8, 0, 0, f);
      driveIdeal(sim, { c, yaw: 0, roll: 0 }, 270 - half - 8, 270 + half + 40, FRAME);
      sim.pullThrough();
      expect(sim.stitches.length).toBe(k + 1);
    };
    const stand = (s: OrSim) => [s.teHard, s.forcepsPeak, s.forcepsForce, ...REF.plekken.map(([x, z, side]) => s.tekenpunt(x, z, side)[1])];
    steek(0, 1.2);
    const toen = stand(sim);
    expect(toen[0]).toBe(1);
    // More pressing in the second stitch, which going back undoes.
    for (const y of [0.5, 0.5, -1.5, -1.5, 0.5, 0.5]) sim.update(FRAME, sim.pose().c, sim.pose().theta, 0, 0, { p: [0, y, 6], yaw: 90, pitch: 90, turn: 0, open: 0 });
    steek(1, 1.4);
    expect(sim.teHard).toBe(3);
    const terug = restoreBefore(attemptOf(sim), 1);
    expect(terug?.sim.stitches.length).toBe(1);
    expect(stand((terug as NonNullable<typeof terug>).sim)).toEqual(toen);
  }, 60_000);

  it('L24 labels: het paneel zegt wat er is en wat niet, zonder "10.3" als belofte in de debrief', () => {
    expect(OK_MODEL).toBe('ok-10.3a');
    expect(PINCET_GRENZEN).toMatch(/De naald voelt die druk nog niet/);
    expect(PINCET_GRENZEN).toMatch(/op een tafel/);
    expect(PINCET_GRENZEN).toMatch(/wordt niet stijver/);
    expect(PINCET_GRENZEN).toMatch(/beschadigt niet/);
    expect(PINCET_GRENZEN).toMatch(/In T0 en MA/);
    const { sim } = start();
    const all = sim.metrics().map((m) => `${m.label} ${m.target} ${m.note ?? ''}`).join(' ');
    expect(all).not.toMatch(/komt in subdoel 10\.3/);
    const scherm = readFileSync(new URL('../screens/Ok.tsx', import.meta.url), 'utf8');
    expect(scherm).toMatch(/data-testid="ok-druk-grens"/);
  });

  it('L24 hangt de rand nog aan de naald, dan drukt het pincet er niet op de snede; de app zegt dat', () => {
    expect(PINCET_GRENZEN).toMatch(/Hangt een losgelaten rand nog aan de naald/);
  });
});

describe('Ronde 10.3a: geen klinische getallen', () => {
  it('N12 scan: in druk.ts staan alleen kleine structurele getallen, en elke constante heeft uitleg', () => {
    const lines = readFileSync(new URL('druk.ts', import.meta.url), 'utf8').split('\n');
    lines.forEach((l, i) => {
      if (/^\s*(\/\/|\*|\/\*\*)/.test(l)) return;
      if (/^const [A-Z][A-Z_0-9]+ = /.test(l)) {
        const above = lines.slice(0, i).reverse().find((x) => !/^const [A-Z][A-Z_0-9]+ = /.test(x)) ?? '';
        if (!l.startsWith('const DIM')) expect(/^\s*(\*\/|\/\/|\/\*\*)/.test(above), `druk.ts: ${l.trim()}`).toBe(true);
        return;
      }
      const nums = (l.replace(/'[^']*'|`[^`]*`/g, '').match(/(?<![\w.])\d+(\.\d+)?(e-?\d+)?(?![\w])/g) ?? []).map(Number);
      expect(nums.filter((x) => ![0, 1, 2, 3, 4].includes(x)), `druk.ts: ${l.trim()}`).toEqual([]);
    });
  });
});

describe('Ronde 10.3a L25: rekentijd', () => {
  it('L25 benadering: geen: dezelfde stand geeft hetzelfde oppervlak vanaf elke vorige stand, en een kleine verplaatsing een kleine verandering, ook over cel en wond heen', () => {
    const { sim } = start();
    const d = druk(sim);
    const plek = REF.plekken;
    const lees = () => plek.map(([x, z, s]) => d.verplaatsing(x, z, s)[1]);
    let seed = 5;
    const r = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = 0; i < 12; i++) {
      const tips = [{ x: (r() - 0.5) * 12, z: (r() - 0.5) * 12, depth: 0.2 + r() }, { x: (r() - 0.5) * 12, z: (r() - 0.5) * 12, depth: 0.2 + r() }];
      d.los();
      d.zet(tips);
      const koud = lees();
      d.zet([{ x: 3, z: -2, depth: 0.4 }]);
      d.zet(tips);
      lees().forEach((y, k) => expect(Math.abs(y - (koud[k] as number))).toBeLessThan(1e-7));
    }
    let vorig: number[] | null = null;
    // Over the wound the other edge follows the underside of the point (2,7 mm per mm at 1 mm deep); a step of 0,002 mm may then
    // move a point of the surface 0,01 mm, plus what the walls are allowed to overlap (0,01 mm). A jump would be far more.
    for (let z = -4; z <= 4; z += Math.abs(z) < 1 ? 0.002 : 0.01) {
      d.zet([{ x: 0.47, z, depth: 1 }]);
      const nu = lees();
      if (vorig) nu.forEach((y, k) => expect(Math.abs(y - ((vorig as number[])[k] as number)), `z ${z.toFixed(3)}, plek ${k}`).toBeLessThan(0.02));
      vorig = nu;
    }
  }, 120_000);

  it('L25 vooraf: tijdens een ruisvloer van tien seconden bij 60 beelden per seconde komen alle reacties in het werkgebied klaar', () => {
    // A pad of its own, so that no other test has made its responses already.
    const std = newAttempt('T1', { needle: TASK_NEEDLES.T1.standard, forceps: true }).sim;
    const app = new OrSim(std.p, 'T1', undefined, { ...std.opts, kussen: { young: 0.0501 } });
    expect(druk(app).basis.voorbereiden(0)).toBe(false);
    for (let i = 0; i < Math.floor(app.p.noiseFloorS / FRAME); i++) app.update(FRAME, PARK, 200, 0, 0, { ...(app.forceps as ForcepsPose) });
    expect(druk(app).basis.voorbereiden(0)).toBe(true);
    // At five frames a second too (a slow machine), and what is made four at a time is bit for bit what is made one at a time.
    const traag = new OrSim(std.p, 'T1', undefined, { ...std.opts, kussen: { young: 0.0502 } });
    for (let i = 0; i < 49; i++) traag.update(0.2, PARK, 200, 0, 0, { ...(traag.forceps as ForcepsPose) });
    expect(druk(traag).basis.voorbereiden(0)).toBe(true);
    const m = druk(traag).mesh;
    const plek = [[m.loose[40], 1], [m.nodeOn(12, m.ny, 14, 'B'), 1], [m.nodeOn(9, 2, m.kc, 'A'), 2], [m.loose[200], 1], [m.nodeOn(3, m.ny, 5, 'A'), 1]] as [number, number][];
    m.eenheden(plek).forEach((v, i) => expect(v).toEqual(m.rij([[...(plek[i] as [number, number]), 1]]).v));
  }, 120_000);
});

/**
 * L24: what may change in the earlier OK tests, fixed beforehand (les 17; docs/rondes/ronde-10.md, "De lijst van L24"). Base:
 * `main` at 1b40628. Every changed line carries `L24 X<n>`; `rest` is the hash of a file without those lines, `marked` that of
 * the marked lines.
 */
const L24_LIST: Record<string, { rows: string[]; old: number[]; rest: string; marked: string }> = {
  'annulus.test.ts': { rows: [], old: [], rest: '8782bee27e9223b0bd6eadbeecb1ca15f185e22fcc1a38f175fb804112ce0827', marked: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' },
  'ronde10-2.test.ts': { rows: ['X1', 'X2'], old: [828, 888, 889, 890, 891, 892, 893, 894, 895, 896, 906], rest: '0c8d921a395ec419a16743c08266897a2b4ebf2024a14e73973852a7bf8d05fe', marked: '2aa85ad912a180514056d76ef8c64fd25c0bef251ac0346327151cbc2f758ce9' },
  'ronde10-herstel.test.ts': { rows: ['X1'], old: [431], rest: '72a00e8d1b53a6719344c90ccb4477516e50f6c001e27287175d9a084d195af2', marked: 'cbd35fb0362d1ff5d2e98fe87b13ebf4e90ea9fae39b6f45adabf787a4f5b879' },
  'ronde10-review.test.ts': { rows: ['X1'], old: [876], rest: 'e3d4e6a276554661770796bf1aba01b90c5a883dc5a6e8d1a5136bce4e78cba0', marked: 'e8c8b24c33e0ef769900203a819aa5c63c048323fb554caa89d98264f9b899b1' },
  'ronde10.test.ts': { rows: ['X5'], old: [65, 293, 310, 311], rest: '28355b3fe42742e1b85de6aa9c19eb5cab1bb33f31fd90ce8959a1605e60de76', marked: '9c580da0bcf6d51539dc1f6085c9f85e45dbef59c6fea78b06ac9506589faf3e' },
  'ronde11-2.test.ts': { rows: ['X1', 'X2', 'X3'], old: [99, 126, 140, 153, 154, 155, 156, 157, 167, 431, 434, 1068, 1103, 1127], rest: '41a2e029b568472082dea4d390b09db1df08bb0fc902a3775675331802e6f2ba', marked: '1a51a9ab13d3443fda00d4d16fddd76a4d180b81f079272f1e28952aa1e0b178' },
  'ronde11-2b.test.ts': { rows: ['X1'], old: [1006, 1019], rest: '78fd0e12f9497b6fa22d3928bf90c6e7475b732980067bdac4a06d025a823d9f', marked: '914f6e6791fdc7dae2ca099f6d62537e6c7961b808e6ccb202c10269d4dea824' },
  'ronde11-3.test.ts': { rows: ['X1', 'X2'], old: [394, 395, 396, 397, 398, 399, 400, 410, 436, 440], rest: '6f8b790ccb24be3f9a2f7c17be29ef6f5ff03b1e4638ef1c4e2a37b46b6b0a4b', marked: 'd85a751abd60016e276b7910c70a450e5ca91bfc5d0b1537d42b8bad3123718d' },
  'ronde11-4.test.ts': { rows: ['X1'], old: [238, 537, 947, 950], rest: 'd2115914d29e3baf0d5ff82a545986e43e83030428fdc226482d64b8d6a992e8', marked: '46177f1efa1225ef98c42c984d8ab70c733d99a8f20c2cd22054f4b26d69b1a8' },
  'ronde11-review.test.ts': { rows: ['X1'], old: [723, 725], rest: 'c460f1836f7c951f479d4291065058b6d89f3370ab529055fe8e9acc683e5bba', marked: 'eaf995fae2e7dfc2995556336a985aa802755a51864e7ead66df3757b5ec841b' },
  'ronde11.test.ts': { rows: ['X1', 'X2', 'X3'], old: [360, 361, 362, 367, 584, 585, 692, 700, 718], rest: 'a3fe9aadd9d0e8c7fe5998550136078c1c127832456c669464829b4eda87d4d2', marked: '0e1793c4e820f463237a801fca4be7f2f5dc4928f192ca20dfeb72a2c9359917' },
  'ronde7.test.ts': { rows: [], old: [], rest: '51a7274cd98f5800ad2b631093dccfe31ee01322ac16d1c65f8910c056feaaab', marked: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' },
  'ronde8b.test.ts': { rows: [], old: [], rest: '15a0a7715d087cb32d5239e5a660c2c1a7efc1cf15d8209b35e8606b446ee4df', marked: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' },
  'ronde9.test.ts': { rows: [], old: [], rest: '75c825630d0729670d84d73a1b1c732937d90d5db1041bcb308b946cd77dba8a', marked: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' },
  'sim.test.ts': { rows: [], old: [], rest: 'dc23cb02a6e7c75f0cf66c5253dc381c33caf56e2f86d6e7e7c6e9391e9259e1', marked: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855' },
};
describe('Ronde 10.3a L24: de lijst van wat mag veranderen', () => {
  it('L24 lijst: buiten de gemerkte regels zijn de testbestanden van de OK zoals op de basis', () => {
    const dir = new URL('./', import.meta.url);
    const files = readdirSync(dir).filter((f) => f.endsWith('.test.ts') && f !== 'ronde10-3.test.ts');
    expect(files.sort()).toEqual(Object.keys(L24_LIST).sort());
    for (const f of files) {
      const lines = readFileSync(new URL(f, dir), 'utf8').split('\n');
      const merk = lines.filter((l) => /L24 X\d+/.test(l));
      const entry = L24_LIST[f] as { rows: string[]; rest: string; marked: string };
      expect([...new Set(merk.map((l) => (l.match(/L24 (X\d+)/) as RegExpMatchArray)[1] as string))].sort(), f).toEqual(entry.rows);
      expect(createHash('sha256').update(lines.filter((l) => !/L24 X\d+/.test(l)).join('\n')).digest('hex'), f).toBe(entry.rest);
      expect(createHash('sha256').update(merk.join('\n')).digest('hex'), `${f}: gemerkte regels`).toBe(entry.marked);
    }
  });
});
