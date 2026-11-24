// Ronde 4: welke verwachte handeling is in de goede run niet op tijd, en waarom?
import { playScript } from '../../packages/scenario/src';
import { scoreRun } from '../../packages/scoring/src';
import { RUN_SCRIPTS, scenarioById } from '../../content/index';
for (const id of process.argv.slice(2)) {
  const sc = RUN_SCRIPTS.find((x) => x.id === id)!;
  const s = scenarioById(sc.scenario)!;
  const r = playScript(s, sc.actions);
  const q = scoreRun(s, r);
  for (const e of q.expected) console.log(id, e.id, e.status, 'at', e.at, 'window', JSON.stringify(e.window), 'anchor', e.anchor, e.anchorT);
}
