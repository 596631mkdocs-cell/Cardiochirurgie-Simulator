// Round 8c.3 (docs/rondes/ronde-8c.md, N4–N8, N11): run and variant side by side. The lines, markers, bands and words
// come from one pure function (`whatIfSeries`) that the panel and `window.dsim` both read.
import { describe, expect, it } from 'vitest';
import { RUN_SCRIPTS, scenarioById } from '@dsim/content';
import { playScript, ScenarioRunner, type RunnerAction, type Scenario, type WhatIfResult } from '@dsim/scenario';
import { trendDefs } from '../debrief/timeline';
import { finalize, whatIfCells, whatIfRun, whatIfSummary } from './session';
import { pointAtOrBefore } from '../charts/LineChart';
import { arrestPeriods, lineState, tijd, whatIfSeries } from './whatifChart';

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
  it('gelijk, net onder, op en net boven de grens (0 en 1 decimaal): te klein alleen als de getoonde getallen gelijk zijn', () => {
    expect(lineState(pts(80, 80), pts(80, 80), 0).kind).toBe('gelijk');
    expect(lineState(pts(80, 80), pts(80, 80.49), 0).kind).toBe('te_klein');
    expect(lineState(pts(80, 80), pts(80, 80.5), 0).kind).toBe('anders');
    expect(lineState(pts(80, 80), pts(80, 80.51), 0).kind).toBe('anders');
    expect(lineState(pts(0, 0), pts(0, 0.049), 1).kind).toBe('te_klein');
    expect(lineState(pts(0, 0), pts(0, 0.05), 1).kind).toBe('anders');
    // Tegenlezing 8c.3 T1: a small difference across a rounding boundary shows as two numbers (4 against 5).
    expect(lineState(pts(4.4, 4.4), pts(4.4, 4.6), 0).kind).toBe('anders');
    expect(lineState(pts(1.64, 1.64), pts(1.64, 1.66), 1).kind).toBe('anders');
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
    const res = variant('V3-goed', { kind: 'weglaten', index: 1 });
    expect(res.end.kind).toBe('niet_doorgerekend');
    expect(chart(res).end).toMatch(/^De variant is niet verder doorgerekend dan je run/);
  });
  it('tegenlezing 8c.3 T2: eindigt de variant op hetzelfde moment als de run, dan loopt er niets door', () => {
    const res = variant('V3-goed', { kind: 'weglaten', index: 7 });
    expect(res.end).toMatchObject({ kind: 'eigen_einde', t: res.original.t });
    const end = chart(res).end;
    expect(end).not.toMatch(/loopt alleen je run door/);
    expect(end).toMatch(/^De variant eindigt ook om 16:04/);
    expect(chart(variant('V8-schadelijk', { kind: 'weglaten', index: 0 })).end).toMatch(/Daarna loopt alleen je run door/);
  });
});

describe('ronde 8c.3 · N5 over alle reeksen: "te klein" toont nooit twee verschillende getallen (tegenlezing T1)', () => {
  it('V1-goed, de eerste handeling naar 2:20: elke "te klein"-reeks heeft in de tabel alleen gelijke getallen', () => {
    const res = variant('V1-goed', { kind: 'verplaatsen', index: 0, step: 140 });
    const c = chart(res);
    expect(c.lines.some((l) => l.state.kind !== 'gelijk')).toBe(true);
    for (const l of c.lines) {
      if (l.state.kind !== 'te_klein') continue;
      for (const r of l.rows) if (r.run !== null && r.variant !== null) expect(r.run.toFixed(l.decimals), `${l.id} ${r.t}`).toBe(r.variant.toFixed(l.decimals));
    }
  });
});

describe('ronde 8c.3 · N7 circulatiestilstand als band', () => {
  it('perioden uit de toestand per moment, apart voor run en variant (review R8c.3 B2: niet meer uit de trendpunten)', () => {
    expect(arrestPeriods([false, true, true, false], 10, 'run')).toEqual([{ t0: 0, t1: 20, label: 'Circulatiestilstand in je run', side: 'run' }]);
    expect(arrestPeriods([false, false], 10, 'run')).toEqual([]);
    expect(arrestPeriods([false, false, true, true], 5, 'variant')).toEqual([{ t0: 5, t1: 15, label: 'Circulatiestilstand in de variant', side: 'variant' }]);
  });
  it('V8-schadelijk: de banden zijn die van beide toestandsreeksen', () => {
    const res = variant('V8-schadelijk', { kind: 'weglaten', index: 0 });
    const c = chart(res);
    const dt = res.original.runlog.dt;
    expect(c.bands.filter((b) => b.side === 'run')).toEqual(arrestPeriods(res.arrestAt.original, dt, 'run'));
    expect(c.bands.filter((b) => b.side === 'variant')).toEqual(arrestPeriods(res.arrestAt.variant, dt, 'variant'));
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

// Review R8c.3 (issue #48): the reviewer's probes, on the data the panel reads.
describe('review R8c.3', () => {
  const V8 = () => scenarioById('V8') as Scenario;
  function probe(script: Script, opts: Parameters<typeof playScript>[2], change: Parameters<typeof whatIfRun>[1]): WhatIfResult {
    const run = finalize(playScript(V8(), script, opts), 'eigen run');
    const res = whatIfRun(run, change);
    if (!res.ok) throw new Error(res.reason);
    return res;
  }
  const skinAt5 = () => probe([{ t: 5, action: { type: 'exam', part: 'huid' } as RunnerAction }], { dt: 1, maxSeconds: 45 }, { kind: 'weglaten', index: 0 });

  it('B1: een variant die bij de tijdsgrens nog loopt, krijgt een laatste trendpunt op dat moment; de eindtabel toont haar stilstand', () => {
    const res = skinAt5();
    expect(res.runner.t).toBe(45);
    expect(res.runner.trend.at(-1)?.t).toBe(45);
    expect(res.runner.snap.arrest).toBe(true);
    const sum = whatIfSummary(res);
    expect(sum.variant.arrest).toBe(true);
    expect(sum.run.arrest).toBe(true);
    for (const side of [sum.run, sum.variant]) {
      const cells = whatIfCells(side);
      expect([cells.hr, cells.map, cells.sao2]).toEqual(['– (stilstand)', '– (stilstand)', '– (stilstand)']);
    }
    // The chart's last point of either side is the moment that side reached; the table has no empty cell there.
    for (const l of chart(res).lines) {
      expect(l.run.at(-1)?.[0]).toBe(45);
      expect(l.variant.at(-1)?.[0]).toBe(45);
      const last = l.rows.at(-1)!;
      expect(last.t).toBe(45);
      expect(last.variant).not.toBeNull();
    }
  });

  it('B2: een korte stilstand tussen twee trendpunten krijgt een band en staat in de tekst; periodes uit de toestandsovergangen', () => {
    const res = probe([{ t: 41, action: { type: 'defibrillate', joules: 150, sync: false } as RunnerAction }], { dt: 1, maxSeconds: 60, variant: 1 }, { kind: 'weglaten', index: 0 });
    // The engine logs the arrest at 0:40 and the return of the circulation at 0:41.
    expect(res.original.log.some((l) => l.t === 40 && /Circulatiestilstand/.test(l.text))).toBe(true);
    const c = chart(res);
    expect(c.bands.filter((b) => b.side === 'run').map((b) => [b.t0, b.t1])).toEqual([[40, 41]]);
    expect(c.bands.filter((b) => b.side === 'variant').map((b) => [b.t0, b.t1])).toEqual([[40, 60]]);
    expect(c.arrest).toBe('Circulatiestilstand: in je run 0:40–0:41; in de variant 0:40–1:00.');
  });

  it('B2: periodes uit toestanden per stap (een overgang heet naar het begin van de stap waarin ze viel)', () => {
    expect(arrestPeriods([false, false, true, false], 1, 'run').map((b) => [b.t0, b.t1])).toEqual([[1, 2]]);
    expect(arrestPeriods([true, true, false], 0.5, 'run').map((b) => [b.t0, b.t1])).toEqual([[0, 0.5]]);
    expect(arrestPeriods([false, true, true], 1, 'variant').map((b) => [b.t0, b.t1])).toEqual([[0, 2]]);
    expect(arrestPeriods([false, false], 1, 'run')).toEqual([]);
  });

  it('B3: beide lijnen hebben een punt op het moment van de wijziging, met dezelfde waarde; vóór dat moment verschillen ze nergens', () => {
    const res = probe([{ t: 69, action: { type: 'cpr', on: true } as RunnerAction }], { dt: 1, maxSeconds: 80 }, { kind: 'weglaten', index: 0 });
    const c = chart(res);
    expect(c.sameUntil).toBe(69);
    const map = c.lines.find((l) => l.id === 'map')!;
    const r69 = map.run.find(([t]) => t === 69);
    const v69 = map.variant.find(([t]) => t === 69);
    expect(r69).toBeDefined();
    expect(v69).toEqual(r69);
    // Drawn as straight segments: at 1:07 both lines lie between the points of 1:00 and 1:09, which are equal.
    for (const [t, v] of map.variant) if (t <= 69) expect(map.run.find(([u]) => u === t)?.[1]).toBe(v);
    expect(map.state.kind === 'anders' && map.state.from).toBe(70);
    // The point at 1:09 is the run's own state then: replayed from 0:00 with the run's actions, independent of what-if.
    const log = res.original.runlog;
    const again = new ScenarioRunner(res.original.scenario, { seed: log.seed, layer: log.layer, dt: log.dt, level: log.level, variant: log.variant ?? 0 });
    while (again.stepIndex < res.fromStep) again.step();
    expect(again.trendPoint()).toEqual(res.atChange);
  });

  it('B3, B4: de cursor geeft de laatste meting op of vóór het moment, met haar tijd; na het einde van een lijn geen waarde', () => {
    const pts: [number, number][] = [[60, 16], [69, 16.5], [70, 37]];
    expect(pointAtOrBefore(pts, 67)).toEqual([60, 16]);
    expect(pointAtOrBefore(pts, 69.5)).toEqual([69, 16.5]);
    expect(pointAtOrBefore(pts, 70)).toEqual([70, 37]);
    expect(pointAtOrBefore(pts, 70.5)).toBeNull();
    expect(pointAtOrBefore(pts, 59)).toBeNull();
  });

  it('B4: de tijdas van Wat als eindigt bij het einde van de eigen run', () => {
    const c = chart(skinAt5());
    expect(c.x1).toBe(45);
  });

  it('B5: een verplaatste handeling na het einde van de variant heet in de markering gepland en niet uitgevoerd', () => {
    const res = variant('V8-schadelijk', { kind: 'verplaatsen', index: 0, step: 1200 });
    expect(res.end).toMatchObject({ kind: 'eigen_einde', t: 640 });
    const labels = chart(res).markers.filter((m) => m.kind === 'action').map((m) => m.label);
    expect(labels).toContain('Variant: Borstcompressies gestart gepland op 20:00, niet uitgevoerd: de variant eindigde al om 10:40');
    expect(labels.some((l) => /^Variant: Borstcompressies gestart \(20:00\)$/.test(l))).toBe(false);
  });

  it('B5: een verplaatsing die wél wordt uitgevoerd, houdt de gewone markering', () => {
    const res = variant('V8-schadelijk', { kind: 'verplaatsen', index: 0, step: 70 });
    expect(chart(res).markers.map((m) => m.label)).toContain('Variant: Borstcompressies gestart (1:10)');
  });

  it('B7: één tijdnotatie; 69,5 s en 70 s zijn verschillend te lezen', () => {
    expect(tijd(69.5)).toBe('1:09,5');
    expect(tijd(70)).toBe('1:10');
    expect(tijd(78.5)).toBe('1:18,5');
    expect(tijd(640)).toBe('10:40');
    const res = probe([{ t: 69.5, action: { type: 'cpr', on: true } as RunnerAction }], { dt: 0.5, maxSeconds: 78.5 }, { kind: 'weglaten', index: 0 });
    const c = chart(res);
    expect(c.markers.find((m) => m.kind === 'action')?.label).toBe('Je run: Borstcompressies gestart (1:09,5)');
    expect(c.end).toBe('De variant is niet verder doorgerekend dan je run (1:18,5).');
    expect(whatIfSummary(res).headline).toMatch(/op 1:18,5\./);
    expect(c.bands.find((b) => b.side === 'gelijk')?.label).toBe('Gelijk aan je run tot 1:09,5');
  });
});

describe('tegenlezing R8c.3', () => {
  it('T1: dezelfde eindtijd, maar de variant in stilstand en de run niet: geen "dezelfde afloop"', () => {
    const run = finalize(playScript(scenarioById('V8') as Scenario, [{ t: 42, action: { type: 'defibrillate', joules: 150, sync: false } as RunnerAction }], { dt: 1, maxSeconds: 60, variant: 1 }), 'eigen run');
    const res = whatIfRun(run, { kind: 'weglaten', index: 0 });
    if (!res.ok) throw new Error(res.reason);
    expect(res.original.snap.arrest).toBe(false);
    expect(res.runner.snap.arrest).toBe(true);
    const sum = whatIfSummary(res);
    expect(sum.same).toBe(false);
    expect(sum.headline).toBe('In het model een andere afloop: in je run beëindigd op 1:00, met circulatie; in de variant niet verder doorgerekend dan je run (1:00), in circulatiestilstand.');
  });
  it('T2: de band en de markering van het ritmeverschil noemen hetzelfde moment, bij dt 0,5, 1 en 2', () => {
    for (const dt of [0.5, 1, 2]) {
      const run = finalize(playScript(scenarioById('V8') as Scenario, [{ t: 42, action: { type: 'defibrillate', joules: 150, sync: false } as RunnerAction }], { dt, maxSeconds: 60, variant: 1 }), 'eigen run');
      const res = whatIfRun(run, { kind: 'weglaten', index: 0 });
      if (!res.ok) throw new Error(res.reason);
      const c = chart(res);
      const runBand = c.bands.find((b) => b.side === 'run')!;
      expect(res.rhythmFrom, `dt ${dt}`).toBe(runBand.t1);
    }
  });
});
