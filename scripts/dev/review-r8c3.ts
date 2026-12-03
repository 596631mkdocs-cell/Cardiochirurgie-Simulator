// Review R8c.3 (issue #48): the reviewer's probes for B1, B2, B3, B5 and B7, on the data the panel reads.
import { scenarioById, RUN_SCRIPTS } from '../../content/index';
import { playScript, prepareWhatIf, whatIf, type RunnerAction, type Scenario, type WhatIfChange } from '../../packages/scenario/src';
import { whatIfSummary } from '../../apps/web/src/sim/session';
import { whatIfSeries } from '../../apps/web/src/sim/whatifChart';
import { trendDefs } from '../../apps/web/src/debrief/timeline';

const s = scenarioById('V8') as Scenario;
function variant(sc: Scenario, script: { t: number; action: RunnerAction }[], opts: Parameters<typeof playScript>[2], change: WhatIfChange) {
  const run = playScript(sc, script, opts);
  const base = prepareWhatIf(sc, run.runlog);
  if (!base.ok) throw Error(base.reason);
  const r = whatIf(base.base, change);
  if (!r.ok) throw Error(r.reason);
  return r;
}
const chart = (r: Parameters<typeof whatIfSeries>[0]) => whatIfSeries(r, trendDefs(r.original.scenario, 'nl'));

// B1
const b1 = variant(s, [{ t: 5, action: { type: 'exam', part: 'huid' } as RunnerAction }], { dt: 1, maxSeconds: 45 }, { kind: 'weglaten', index: 0 });
console.log('B1', { einde: b1.runner.t, laatstePunt: b1.runner.trend.at(-1)?.t, stilstandInModel: b1.runner.snap.arrest, stilstandInTabel: whatIfSummary(b1).variant.arrest });

// B2
const b2 = variant(s, [{ t: 41, action: { type: 'defibrillate', joules: 150, sync: false } as unknown as RunnerAction }], { dt: 1, maxSeconds: 60, variant: 1 } as Parameters<typeof playScript>[2], { kind: 'weglaten', index: 0 });
console.log('B2', chart(b2).arrest, chart(b2).bands.filter((b) => b.side !== 'gelijk').map((b) => `${b.side} ${b.t0}-${b.t1}`));

// B3
const b3 = variant(s, [{ t: 69, action: { type: 'cpr', on: true } as unknown as RunnerAction }], { dt: 1, maxSeconds: 80 }, { kind: 'weglaten', index: 0 });
const m3 = chart(b3).lines.find((l) => l.id === 'map')!;
console.log('B3 sameUntil', chart(b3).sameUntil, 'run', m3.run.filter(([t]) => t >= 50 && t <= 80), 'var', m3.variant.filter(([t]) => t >= 50 && t <= 80));

// B5
const sch = RUN_SCRIPTS.find((x) => x.id === 'V8-schadelijk')!;
const b5 = variant(scenarioById(sch.scenario) as Scenario, sch.actions as never, {}, { kind: 'verplaatsen', index: 0, step: 1200 });
console.log('B5', chart(b5).markers.filter((m) => m.kind === 'action').map((m) => m.label), b5.end);

// B7
const b7 = variant(s, [{ t: 69.5, action: { type: 'cpr', on: true } as unknown as RunnerAction }], { dt: 0.5, maxSeconds: 78.5 }, { kind: 'weglaten', index: 0 });
console.log('B7', chart(b7).markers.map((m) => `${m.t} ${m.label}`), chart(b7).end, whatIfSummary(b7).headline);

// B2 detail: state per step and arrest/ROSC events.
const st = (r: typeof b2.runner) => r.trace!.stateAt.map((x, k) => [k, x] as const).filter(([k]) => k >= 36);
console.log('B2 run states', st(b2.original).map(([k, x]) => `${k}:${x}`).join(' '), '| eind', b2.original.snap.arrest);
console.log('B2 var states', st(b2.runner).map(([k, x]) => `${k}:${x}`).join(' '), '| eind', b2.runner.snap.arrest);
console.log('B2 run log', b2.original.log.filter((l) => l.t >= 35).map((l) => `${l.t} ${l.text}`));
