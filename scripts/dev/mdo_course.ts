// Ronde 5b: de toestand in de goede, schadelijke en onbehandelde runs van een casus, voor de voorwaarden van het
// MDO-moment. Gebruik: npx vite-node scripts/dev/mdo_course.ts <casus> [stap in s]
import { ScenarioRunner, type RunnerAction } from '../../packages/scenario/src';
import { RUN_SCRIPTS, scenarioById } from '../../content/index';
const id = process.argv[2] ?? 'V4';
const every = Number(process.argv[3] ?? 120);
const sc = scenarioById(id)!;
const runs: [string, { t: number; action: RunnerAction }[]][] = [['geen', []], ...RUN_SCRIPTS.filter((x) => x.scenario === id).map((x) => [x.id, x.actions] as [string, { t: number; action: RunnerAction }[]])];
for (const [name, script] of runs) {
  const r = new ScenarioRunner(sc);
  const rows: string[] = [];
  while (r.status === 'running' && r.t < sc.end_conditions.time_limit_s) {
    for (const s of script) if (Math.abs(s.t - r.t) < r.runlog.dt / 2) r.act(s.action);
    r.step();
    if (r.t % every === 0) {
      const s = r.snap;
      const inf = Object.entries(s.infusions).filter(([, v]) => (v ?? 0) > 0).map(([k, v]) => `${k} ${v}`).join(', ');
      rows.push(`${String(r.t).padStart(5)}: MAP ${s.map.toFixed(0)} HF ${s.hr.toFixed(0)} CI ${s.ci.toFixed(2)} SvO2 ${(s.svo2 * 100).toFixed(0)} lact ${s.lactate.toFixed(1)} CVD ${s.cvp.toFixed(0)} drains ${s.drainRate.toFixed(0)} fib ${s.coag?.fib?.toFixed(2)} plt ${s.coag?.plt?.toFixed(0)} hep ${s.coag?.heparin?.toFixed(2)} paced ${s.paced} pPeri ${s.pPeri.toFixed(1)} iabp/ecmo ${JSON.stringify(s.support)} | ${inf}`);
    }
  }
  console.log(`\n== ${id} ${name}: ${r.status === 'running' ? 'loopt' : r.endReason} t=${r.t}`);
  console.log(rows.join('\n'));
}
