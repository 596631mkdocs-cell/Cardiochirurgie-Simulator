// Round 8c.3 (docs/rondes/ronde-8c.md, N4–N8, N11): run and variant side by side. The lines, markers, bands and words
// come from one pure function (`whatIfSeries`) that the panel and `window.dsim` both read.
import { describe, expect, it } from 'vitest';
import { RUN_SCRIPTS, scenarioById } from '@dsim/content';
import { playScript, type RunnerAction, type Scenario, type TrendPoint, type WhatIfResult } from '@dsim/scenario';
import { trendDefs } from '../debrief/timeline';
import { finalize, whatIfRun } from './session';
import { arrestBands, lineState, whatIfSeries } from './whatifChart';

type Script = { t: number; action: RunnerAction }[];
const FORBIDDEN = /veilig|geen effect|had niet uitgemaakt/i;

function variant(id: string, change: Parameters<typeof whatIfRun>[1]): WhatIfResult {
  const script = RUN_SCRIPTS.find((x) => x.id === id)!;
  const s = scenarioById(script.scenario) as Scenario;
  const run = finalize(playScript(s, script.actions as Script), 'eigen run');
  const res = whatIfRun(run, change);
  if (!res.ok) throw new Error(res.reason);
  return res;
}
const chart = (res: WhatIfResult) => whatIfSeries(res, trendDefs(res.original.scenario, 'nl'));
const startOf = (log: { t: number; ref?: string }[], id: number | undefined) => log.find((l) => l.ref === `gestart:${id}`)?.t ?? null;

describe('ronde 8c.3 · N4 de wijziging en de start van een opdracht', () => {
  it('V3-goed, vasopressine (7:00) weggelaten: oud moment, start in je run, niet gestart in de variant; eerste verschil na de start', () => {
    const res = variant('V3-goed', { kind: 'weglaten', index: 6 });
    const c = chart(res);
    expect(c.markers.some((m) => m.t === 420 && /^Je run: .*\(7:00\)/.test(m.label))).toBe(true);
    const id = res.original.trace!.actions[6]!.orderId;
    expect(id).toBeDefined();
    const runStart = startOf(res.original.log, id)!;
    expect(runStart).toBeGreaterThan(420);
    expect(c.markers.some((m) => m.t === runStart && /start van de opdracht in je run/i.test(m.label))).toBe(true);
    expect(c.markers.some((m) => /in de variant niet gegeven/i.test(m.label))).toBe(true);
    const map = c.lines.find((l) => l.id === 'map')!;
    expect(map.state.kind).toBe('anders');
    if (map.state.kind === 'anders') expect(map.state.from).toBeGreaterThanOrEqual(runStart);
  });
  it('V3-goed, vasopressine 60 s later: nieuw moment en de start in de variant (uit de log van de variant)', () => {
    const res = variant('V3-goed', { kind: 'verplaatsen', index: 6, step: 480 });
    const c = chart(res);
    expect(c.markers.some((m) => m.t === 480 && /^Variant: .*\(8:00\)/.test(m.label))).toBe(true);
    const id = res.original.trace!.actions[6]!.orderId;
    const vStart = startOf(res.runner.log, id)!;
    expect(vStart).toBeGreaterThan(startOf(res.original.log, id)!);
    expect(c.markers.some((m) => m.t === vStart && /start van de opdracht in de variant/i.test(m.label))).toBe(true);
  });
});

describe('ronde 8c.3 · N5 drie toestanden, op de onafgeronde waarden', () => {
  const pts = (...v: number[]): [number, number][] => v.map((x, i) => [i * 10, x]);
  it('gelijk, net onder, op en net boven de grens (0 en 1 decimaal)', () => {
    expect(lineState(pts(80, 80), pts(80, 80), 0).kind).toBe('gelijk');
    expect(lineState(pts(80, 80), pts(80, 80.49), 0).kind).toBe('te_klein');
    expect(lineState(pts(80, 80), pts(80, 80.5), 0).kind).toBe('anders');
    expect(lineState(pts(80, 80), pts(80, 80.51), 0).kind).toBe('anders');
    expect(lineState(pts(0, 0), pts(0, 0.049), 1).kind).toBe('te_klein');
    expect(lineState(pts(0, 0), pts(0, 0.05), 1).kind).toBe('anders');
    // A difference that rounds away on the screen is still a difference (not "gelijk").
    expect(lineState(pts(80, 80), pts(80, 80 + 1e-9), 0).kind).toBe('te_klein');
  });
  it('N2 gekoppeld op tijd: een punt van de variant zonder punt van de run op dat moment telt niet', () => {
    // The variant ends at 0:15, off the 10 s grid; on index it would be compared with the run's 0:20.
    expect(lineState([[0, 1], [10, 1], [20, 1]], [[0, 1], [10, 1], [15, 5]], 0)).toEqual({ kind: 'gelijk' });
    expect(lineState([[0, 1], [10, 1], [20, 1]], [[0, 1], [10, 3], [15, 5]], 0)).toEqual({ kind: 'anders', from: 10, maxDiff: 2, maxAt: 10 });
  });
  it('anders: vanaf het eerste verschillende punt, grootste verschil met tijd', () => {
    const s = lineState(pts(80, 80, 80, 80), pts(80, 80, 77, 79), 0);
    expect(s).toEqual({ kind: 'anders', from: 20, maxDiff: 3, maxAt: 20 });
  });
  it('de woorden: nooit veilig, geen effect of had niet uitgemaakt', () => {
    for (const id of ['V3-goed', 'V8-schadelijk']) {
      const res = variant(id, { kind: 'weglaten', index: 0 });
      for (const l of chart(res).lines) {
        expect(l.text).not.toMatch(FORBIDDEN);
        if (l.state.kind === 'gelijk') expect(l.text).toMatch(/^De lijnen vallen samen: in het model geen verschil in deze waarde/);
        if (l.state.kind === 'te_klein') expect(l.text).toMatch(/^Verschil te klein om te zien \(grootste verschil /);
        if (l.state.kind === 'anders') expect(l.text).toMatch(/^Anders vanaf \d+:\d\d, grootste verschil .* op \d+:\d\d/);
      }
    }
  });
});

describe('ronde 8c.3 · N6 het einde', () => {
  it('V8-schadelijk zonder compressies: de variant stopt op 10:40, de run loopt door; de as eindigt op het eind van de run', () => {
    const res = variant('V8-schadelijk', { kind: 'weglaten', index: 0 });
    expect(res.end.kind).toBe('eigen_einde');
    const c = chart(res);
    expect(c.x1).toBe(res.original.t);
    for (const l of c.lines) {
      expect(l.variant[l.variant.length - 1]![0]).toBe(res.runner.t);
      expect(l.variant.every(([t]) => t <= res.runner.t)).toBe(true);
      expect(l.run[l.run.length - 1]![0]).toBe(res.original.t);
    }
    expect(c.markers.some((m) => m.t === 640 && m.label === 'Variant: overleden om 10:40')).toBe(true);
  });
  it('een variant die niet eerder stopt: "niet verder doorgerekend dan je run" staat erbij', () => {
    const res = variant('V3-goed', { kind: 'weglaten', index: 7 });
    if (res.end.kind !== 'niet_doorgerekend') return expect(res.end.kind).toBe('eigen_einde');
    expect(chart(res).end).toMatch(/niet verder doorgerekend dan je run/);
  });
});

describe('ronde 8c.3 · N7 circulatiestilstand als band', () => {
  const tp = (t: number, arrest: boolean) => ({ t, arrest }) as TrendPoint;
  it('perioden uit de trend, apart voor run en variant; alleen in de run of alleen in de variant', () => {
    expect(arrestBands([tp(0, false), tp(10, true), tp(20, true), tp(30, false)], 'run')).toEqual([{ t0: 10, t1: 30, label: 'Circulatiestilstand in je run', side: 'run' }]);
    expect(arrestBands([tp(0, false), tp(10, false)], 'run')).toEqual([]);
    expect(arrestBands([tp(0, false), tp(10, true), tp(15, true)], 'variant')).toEqual([{ t0: 10, t1: 15, label: 'Circulatiestilstand in de variant', side: 'variant' }]);
  });
  it('V8-schadelijk: de banden zijn die van beide trends', () => {
    const res = variant('V8-schadelijk', { kind: 'weglaten', index: 0 });
    const c = chart(res);
    expect(c.bands.filter((b) => b.side === 'run')).toEqual(arrestBands(res.original.trend, 'run'));
    expect(c.bands.filter((b) => b.side === 'variant')).toEqual(arrestBands(res.runner.trend, 'variant'));
    expect(c.bands.some((b) => b.side === 'variant')).toBe(true);
    expect(c.arrest).toMatch(/circulatiestilstand/i);
  });
});

describe('ronde 8c.3 · N8 kansuitkomsten en ritme', () => {
  it('elke kansuitkomst en het eerste ritmeverschil staan als markering, met de tekst van de lijst', () => {
    const res = variant('V8-goed', { kind: 'weglaten', index: 3 });
    const c = chart(res);
    expect(res.chance.length + (res.rhythmFrom === null ? 0 : 1)).toBeGreaterThan(0);
    for (const x of res.chance) expect(c.markers.some((m) => m.t === x.t && m.label === `Kanstrekking anders: in je run ${x.original ?? 'niets'}; in de variant ${x.variant ?? 'niets'}`)).toBe(true);
    if (res.rhythmFrom !== null) expect(c.markers.some((m) => m.t === res.rhythmFrom && /^Ritme of circulatie anders vanaf /.test(m.label))).toBe(true);
  });
});

describe('ronde 8c.3 · N11 de tabel onder elke grafiek', () => {
  it('elk punt van beide lijnen staat in de tabel, met dezelfde waarde', () => {
    const res = variant('V8-schadelijk', { kind: 'weglaten', index: 0 });
    for (const l of chart(res).lines) {
      for (const [t, v] of l.run) expect(l.rows.find((r) => r.t === t)?.run).toBe(v);
      for (const [t, v] of l.variant) expect(l.rows.find((r) => r.t === t)?.variant).toBe(v);
      expect(l.rows.length).toBe(new Set([...l.run, ...l.variant].map(([t]) => t)).size);
    }
  });
});
