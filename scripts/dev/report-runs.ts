import { playScript, replay } from '../../packages/scenario/src';
import { scoreRun } from '../../packages/scoring/src';
import { RUN_SCRIPTS, scenarioById } from '../../content/index';
const f = (x: number) => x.toFixed(0);
const mmss = (t: number) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.round(t % 60)).padStart(2, '0')}`;
console.log('| Run | Uitkomst | Eindtijd | Score (H/V/B) | Verwacht op tijd | Schadelijk herkend | Replay |');
console.log('| --- | --- | --- | --- | --- | --- | --- |');
for (const sc of RUN_SCRIPTS) {
  const s = scenarioById(sc.scenario)!;
  const r = playScript(s, sc.actions);
  const q = scoreRun(s, r);
  const rep = replay(s, JSON.parse(JSON.stringify(r.runlog)));
  const onTime = q.expected.filter((e) => e.status === 'op tijd').length;
  console.log(`| ${sc.id} | ${r.status} | ${mmss(r.t)} | ${f(q.total)} (${f(q.subscores.handelingen)}/${f(q.subscores.veiligheid)}/${f(q.subscores.beloop)}) | ${onTime}/${q.expected.length} | ${q.harmful.map((h) => h.id).join(', ') || '–'} | ${rep.identical ? 'identiek' : 'AFWIJKEND'} |`);
}
for (const s of ['V1', 'V3', 'V4', 'V6', 'K1']) {
  const r = playScript(scenarioById(s)!, []);
  console.log(`niets doen ${s}: ${r.status} na ${mmss(r.t)}`);
}
