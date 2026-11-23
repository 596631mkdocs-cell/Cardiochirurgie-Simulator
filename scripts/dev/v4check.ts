import { playScript } from '../../packages/scenario/src';
import { scoreRun } from '../../packages/scoring/src';
import { scenarioById, RUN_SCRIPTS } from '../../content/index';
const s = scenarioById('V4')!;
const base = RUN_SCRIPTS.find((x) => x.id === 'V4-goed')!.actions;
for (const shift of [0, 1, 2, 5, 15, 60]) {
  const sc = base.map((a) => ({ ...a, t: a.t + shift }));
  const r = playScript(s, sc);
  const tr = r.trend;
  const last = tr[tr.length - 1]!;
  console.log('shift', shift, r.status, r.t, 'map', last.map.toFixed(1), 'ci', last.ci.toFixed(2), 'svo2', last.svo2.toFixed(1), 'lac', last.lactate.toFixed(2), 'score', scoreRun(s, r).total.toFixed(0));
}
console.log(JSON.stringify(s.end_conditions));
