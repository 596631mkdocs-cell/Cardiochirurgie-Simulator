import { playScript } from '../../packages/scenario/src';
import { scoreRun } from '../../packages/scoring/src';
import { RUN_SCRIPTS, scenarioById, SCENARIOS } from '../../content/index';
const ids = process.argv.slice(2);
for (const s of SCENARIOS.filter((x) => !ids.length || ids.includes(x.id))) {
  const runs: [string, { t: number; action: unknown }[]][] = [['geen', []]];
  for (const sc of RUN_SCRIPTS.filter((x) => x.scenario === s.id)) runs.push([sc.kind, sc.actions as never]);
  for (const [name, script] of runs) {
    const r = playScript(scenarioById(s.id)!, script as never);
    const q = scoreRun(s, r);
    const arrest = r.patient.events.find((e) => e.code === 'arrest');
    const tr = r.trend;
    const minMap = Math.min(...tr.map((p) => p.map));
    console.log(`${s.id} ${name.padEnd(10)} ${r.status.padEnd(15)} t=${r.t} score ${q.total.toFixed(0)} minMAP ${minMap.toFixed(0)} arrest@${arrest ? arrest.t : '-'} ${arrest?.message ?? ''} harm:${q.harmful.map((h) => h.id).join(',')}`);
  }
}
