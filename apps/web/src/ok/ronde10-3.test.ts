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
import type { ForcepsPose, ForcepsSpec } from './forceps';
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
  for (const row of A) for (const q of row) tegen(B, q, -1);
  for (const row of B) for (const q of row) tegen(A, q, 1);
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
    const apart = new DrukToestand(druk(sim).mesh, sim.p.tentSigma, (sim.opts.forceps as ForcepsSpec).tipWidth / 2);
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
    const zonder = new DrukToestand(d.mesh, d.sigma, d.halveBreedte, { tafel: false });
    const tips = [{ x: 0, z: 5, depth: 1 }];
    zonder.zet(tips);
    expect(() => controle(zonder, tips, 'zonder tafel')).toThrow();
    expect(zonder.verplaatsing(0, 0, 'B')[1]).toBeLessThan(-0.5);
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
      expect(sim.tekenpunt(q[0], q[2], q[2] > 0 ? 'B' : 'A')[1], `${dx} ${dz} pincet`).toBeLessThan(q[1] + 0.05);
    }
  }, 60_000);

  it('L18 greep: sluiten op de wondrand pakt nog steeds, en een vastgehouden rand heeft geen tafeldruk (11.2a ongewijzigd)', () => {
    const { sim, f } = start();
    const g = naar(sim, f, { p: [0, -1, 1], open: 4 });
    expect(druk(sim).drukt).toBe(true);
    naar(sim, g, { open: 0 });
    expect(sim.greep?.zijde).toBe('B');
    expect(druk(sim).drukt).toBe(false);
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
    expect(teHard(sim)[0]?.text).toMatch(/1,5 N/);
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
    for (const v of [0, -1, Infinity, NaN]) expect(() => start('kussen', { pressLimit: v })).toThrow(/pincet\.drukgrens_n/);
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
    const { pressLimit: _weg, ...oud } = json.setup?.forceps as ForcepsSpec;
    const r = readExport(JSON.stringify({ ...json, model: 'ok-10.2.1', setup: { ...json.setup, forceps: oud } }));
    expect(r.note).toMatch(/ander model van de OK-fysica \(ok-10\.2\.1; dit is ok-10\.3a\)/);
    expect(r.attempt.sim.opts.forceps?.pressLimit).toBe(1.5);
  }, 60_000);

  it('L24 restoreBefore: terug tot vóór een steek met een drukkend pincet geeft dezelfde stand als toen', () => {
    const p = withNeedle({ ...orParams(), noiseFloorS: 0.1, t1Stitches: 2 }, needleSpec(TASK_NEEDLES.T1.standard));
    const sim = new OrSim(p, 'T1', undefined, { needle: needleSpec(TASK_NEEDLES.T1.standard), holder: holderSpec(), forceps: forcepsSpec('T1') });
    const m = sim.marker(0);
    const c: Vec3 = [m.entry[0], p.needleRadius - 2, 0];
    const half = (Math.acos((p.needleRadius - 2) / p.needleRadius) * 180) / Math.PI;
    const f: ForcepsPose = { p: [c[0] + 3, -1.2, 6], yaw: 90, pitch: 90, turn: 0, open: 0 };
    for (let i = 0; i < 12; i++) sim.update(FRAME, [c[0], c[1] + 8, c[2]], 270 - half - 8, 0, 0, f);
    for (let i = 1; i <= 40; i++) sim.update(FRAME, [c[0], c[1] + 8 - (8 * i) / 40, c[2]], 270 - half - 8, 0, 0, f);
    driveIdeal(sim, { c, yaw: 0, roll: 0 }, 270 - half - 8, 270 + half + 40, FRAME);
    sim.pullThrough();
    expect(sim.stitches.length).toBe(1);
    const terug = restoreBefore(attemptOf(sim), 0);
    expect(terug.sim.stitches.length).toBe(0);
    expect(terug.sim.teHard).toBe(1);
    expect(terug.sim.forcepsPeak).toBeCloseTo(indentForce(p, 1.2), 12);
  }, 60_000);

  it('L24 labels: het paneel zegt wat er is en wat niet, zonder "10.3" als belofte in de debrief', () => {
    expect(OK_MODEL).toBe('ok-10.3a');
    expect(PINCET_GRENZEN).toMatch(/de naald voelt die druk nog niet/);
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
    for (let z = -4; z <= 4; z += 0.01) {
      d.zet([{ x: 0.47, z, depth: 1 }]);
      const nu = lees();
      // Per 0,01 mm of travel no point of the surface moves more than 0,03 mm: no jump anywhere.
      if (vorig) nu.forEach((y, k) => expect(Math.abs(y - ((vorig as number[])[k] as number)), `z ${z.toFixed(2)}, plek ${k}`).toBeLessThan(0.03));
      vorig = nu;
    }
  }, 120_000);

  it('L25 vooraf: tijdens een ruisvloer van tien seconden bij 60 beelden per seconde komen alle reacties in het werkgebied klaar', () => {
    const app = newAttempt('T1', { needle: TASK_NEEDLES.T1.standard, forceps: true }).sim;
    const n = Math.floor(app.p.noiseFloorS / FRAME);
    for (let i = 0; i < n; i++) app.update(FRAME, PARK, 200, 0, 0, { ...(app.forceps as ForcepsPose) });
    expect(druk(app).basis.voorbereiden(0)).toBe(true);
  }, 120_000);
});

/**
 * L24: what may change in the earlier OK tests, fixed beforehand (les 17; docs/rondes/ronde-10.md, "De lijst van L24"). Base:
 * `main` at 1b40628. Every changed line carries `L24 X<n>`; `rest` is the hash of a file without those lines, `marked` that of
 * the marked lines.
 */
const L24_LIST: Record<string, { rows: string[]; rest: string; marked: string }> = {
  // L24-LIJST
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
