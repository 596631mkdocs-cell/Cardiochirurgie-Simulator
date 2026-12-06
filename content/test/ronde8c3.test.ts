// Round 8c.3 (docs/rondes/ronde-8c.md, N1, N2, N3, N5): run and variant side by side, over all variants of the 22
// example runs (the same set as 8c.2). The lines come from the trends of the original and the variant, without
// recomputation; they are paired on time; a difference never starts before the change.
import { describe, expect, it } from 'vitest';
import { doseField, playScript, prepareWhatIf, shockEnergies, whatIf, type RunLog, type RunnerAction, type Scenario, type TrendPoint, type WhatIfChange, type WhatIfResult } from '@dsim/scenario';
import { RUN_SCRIPTS, scenarioById } from '../index';
import { bitDiff } from './bitdiff';
import { whatIfSeries, type ChartDef } from '../../apps/web/src/sim/whatifChart';

type Script = { t: number; action: RunnerAction }[];
const sc = (id: string) => scenarioById(id) as Scenario;
const LONG = 600_000;
const yieldToWorker = () => new Promise((r) => setTimeout(r, 0));

/** The eight series of the probe (the debrief's series, PaCO2 and PAP always). */
const DEFS: ChartDef[] = (['hr', 'map', 'cvp', 'sao2', 'ci', 'lactate', 'paco2', 'pap'] as const).map((id) => ({
  id, title: id, unit: '', decimals: id === 'ci' || id === 'lactate' ? 1 : 0, get: (p: TrendPoint) => p[id],
}));

function variantsOf(log: RunLog, offered: number[]): WhatIfChange[] {
  const end = log.end_step as number;
  const per = Math.round(60 / log.dt);
  const out: WhatIfChange[] = [];
  log.actions.forEach((a, index) => {
    out.push({ kind: 'weglaten', index });
    if (a.step - per >= 0) out.push({ kind: 'verplaatsen', index, step: a.step - per });
    if (a.step + per <= end - 1) out.push({ kind: 'verplaatsen', index, step: a.step + per });
    const f = doseField(a.action);
    const now = (a.action as unknown as Record<string, number>)[f ?? 'dose'] as number;
    if (f) out.push({ kind: 'dosis', index, value: a.action.type === 'defibrillate' ? (offered.find((j) => j !== now) as number) : now / 2 });
  });
  return out.filter((c) => c.kind !== 'dosis' || c.value > 0);
}

const count = { varianten: 0, gelijk: 0, te_klein: 0, anders: 0 };
const series = { gelijk: 0, te_klein: 0, anders: 0 };

describe('ronde 8c.3 · N1, N3, N5 over alle varianten', () => {
  for (const script of RUN_SCRIPTS) {
    it(`N1 één bron, N3 nooit een verschil vóór de wijziging: ${script.id}`, async () => {
      const s = sc(script.scenario);
      const r = playScript(s, script.actions as Script);
      const prep = prepareWhatIf(s, r.runlog);
      if (!prep.ok) throw new Error(prep.reason);
      // N1: the replayed original has the trend the debrief draws, bit for bit.
      expect(bitDiff(prep.base.original.trend, r.trend)).toBeNull();
      for (const change of variantsOf(prep.base.log, shockEnergies(prep.base.original))) {
        const res = whatIf(prep.base, change) as WhatIfResult;
        expect(res.ok, JSON.stringify(change)).toBe(true);
        const c = whatIfSeries(res, DEFS);
        const changeT = res.fromStep * res.runner.runlog.dt;
        let any: 'gelijk' | 'te_klein' | 'anders' = 'gelijk';
        for (const l of c.lines) {
          const d = DEFS.find((x) => x.id === l.id)!;
          // N1: the points are the trend points, as they are; review R8c.3 B3: plus, where the trend has none, the
          // patient at the moment of the change (the same point in both lines).
          const withChange = (trend: TrendPoint[]) => (trend.some((p) => p.t === changeT) ? trend : [...trend, res.atChange].sort((a, b) => a.t - b.t));
          expect(res.atChange.t).toBe(changeT);
          expect(bitDiff(l.run, withChange(res.original.trend).map((p) => [p.t, d.get(p)]))).toBeNull();
          expect(bitDiff(l.variant, withChange(res.runner.trend).map((p) => [p.t, d.get(p)]))).toBeNull();
          // N3: never a difference before the change.
          if (l.state.kind === 'anders') expect(l.state.from, `${script.id} ${JSON.stringify(change)} ${l.id}`).toBeGreaterThanOrEqual(changeT);
          series[l.state.kind]++;
          if (l.state.kind === 'anders') any = 'anders';
          else if (l.state.kind === 'te_klein' && any === 'gelijk') any = 'te_klein';
        }
        count.varianten++;
        count[any]++;
        await yieldToWorker();
      }
    }, LONG);
  }
  it('N5 telling: hoeveel varianten exact gelijk, te klein om te zien, en anders', () => {
    console.log(`8c.3 N5: ${count.varianten} varianten; gelijk ${count.gelijk}, te klein ${count.te_klein}, anders ${count.anders}; reeksen: gelijk ${series.gelijk}, te klein ${series.te_klein}, anders ${series.anders}`);
    expect(count.varianten).toBeGreaterThan(300);
    expect(count.gelijk + count.te_klein + count.anders).toBe(count.varianten);
    expect(count.gelijk).toBeGreaterThan(0);
    // All three states occur per series (tegenlezing T1: "te klein" only where no shown number differs).
    expect(series.te_klein).toBeGreaterThan(0);
    expect(series.anders).toBeGreaterThan(0);
  });
});

describe('ronde 8c.3 · N2 uitlijnen op tijd', () => {
  it('V7-goed, handeling 5 weggelaten: de variant eindigt op 25:11, buiten het raster; die rij heeft geen waarde van de run', () => {
    const script = RUN_SCRIPTS.find((x) => x.id === 'V7-goed')!;
    const s = sc('V7');
    const prep = prepareWhatIf(s, playScript(s, script.actions as Script).runlog);
    if (!prep.ok) throw new Error(prep.reason);
    const res = whatIf(prep.base, { kind: 'weglaten', index: 5 }) as WhatIfResult;
    expect(res.end).toMatchObject({ kind: 'eigen_einde', t: 1511 });
    const c = whatIfSeries(res, DEFS);
    for (const l of c.lines) {
      // On index the variant's last point (25:11) would be compared with the run's point at 25:10 or later.
      const i = l.variant.length - 1;
      expect(l.variant[i]![0]).toBe(1511);
      expect(l.run[i]![0]).not.toBe(1511);
      expect(l.rows.find((r) => r.t === 1511)).toMatchObject({ run: null, variant: l.variant[i]![1] });
      if (l.state.kind === 'anders') expect(l.state.from).not.toBe(1511);
    }
  });
  for (const dt of [1, 0.5, 2]) {
    it(`een variant die eerder eindigt, buiten het raster van 10 s, bij dt ${dt}`, () => {
      const script = RUN_SCRIPTS.find((x) => x.id === 'V8-schadelijk')!;
      const s = sc('V8');
      const prep = prepareWhatIf(s, playScript(s, script.actions as Script, { dt }).runlog);
      if (!prep.ok) throw new Error(prep.reason);
      const res = whatIf(prep.base, { kind: 'weglaten', index: 0 }) as WhatIfResult;
      expect(res.end.kind).toBe('eigen_einde');
      const c = whatIfSeries(res, DEFS);
      for (const l of c.lines) {
        const runAt = new Map(l.run.map(([t, v]) => [t, v]));
        // Every row pairs values of the same moment; a variant point at a moment the run has no point for has none.
        for (const r of l.rows) {
          expect(r.run ?? null).toBe(runAt.get(r.t) ?? null);
        }
        // When the end of the variant falls off the 10 s grid, its row has no run value: paired on t, not on index.
        const lastV = l.variant[l.variant.length - 1]!;
        if (lastV[0] % 10 !== 0) expect(l.rows.find((r) => r.t === lastV[0])?.run).toBeNull();
        // The first difference is a moment both lines have.
        if (l.state.kind === 'anders') expect(runAt.has(l.state.from)).toBe(true);
      }
    });
  }
});
