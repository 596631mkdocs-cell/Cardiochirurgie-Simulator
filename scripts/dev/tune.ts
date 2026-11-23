import { playScript, type RunnerAction } from '../../packages/scenario/src';
import { scenarioById } from '../../content/index';
import { scoreRun } from '../../packages/scoring/src';
const id = process.argv[2] ?? 'V1';
const sc = scenarioById(id)!;
const scripts: Record<string, { t: number; action: RunnerAction }[]> = JSON.parse(process.argv[3] ?? '{}');
for (const [name, script] of Object.entries(scripts)) {
  const r = playScript(sc, script);
  const sc2 = scoreRun(sc, r);
  console.log(`\n== ${id} ${name}: ${r.status} at ${r.t}s  score ${sc2.total.toFixed(0)} (H ${sc2.subscores.handelingen.toFixed(0)} V ${sc2.subscores.veiligheid.toFixed(0)} B ${sc2.subscores.beloop.toFixed(0)})`);
  for (const p of r.trend.filter((p) => p.t % 60 === 0 || p.t === r.t)) {
    console.log(`t=${String(p.t).padStart(4)} HR ${p.hr.toFixed(0).padStart(3)} MAP ${p.map.toFixed(0).padStart(3)} (${p.sbp.toFixed(0)}/${p.dbp.toFixed(0)}) CVP ${p.cvp.toFixed(1).padStart(4)} PAP ${p.pap.toFixed(0)} CI ${p.ci.toFixed(2)} SaO2 ${p.sao2.toFixed(1)} SvO2 ${p.svo2.toFixed(0)} lac ${p.lactate.toFixed(2)} pH ${p.ph.toFixed(2)} PaCO2 ${p.paco2.toFixed(0)} PaO2 ${p.pao2.toFixed(0)} urine ${p.urine.toFixed(2)} RR ${p.rr.toFixed(0)}`);
  }
  console.log('alarms:', r.alarmEpisodes.map((a) => `${a.start}:${a.id}`).join(' '));
  console.log('expected:', sc2.expected.map((e) => `${e.id}=${e.status}@${e.at}`).join(' '), '| harmful:', sc2.harmful.map((h) => h.id).join(','));
}
