// Ronde 5b, eigen controle: wat het team in elke casus op elk voorstel zegt, in de goede run en zonder behandeling,
// op een vroeg en een later moment (gepland MDO of zelf bijeengeroepen).
// Gebruik: npx vite-node scripts/dev/probe_r5b_mdo.ts [casus] [tijdstip in s]
import { MDO_OPTIONS, ScenarioRunner, type RunnerAction } from '../../packages/scenario/src';
import { RUN_SCRIPTS, SCENARIOS, scenarioById } from '../../content/index';

const ids = process.argv[2] ? [process.argv[2]] : SCENARIOS.map((s) => s.id);
const times = process.argv[3] ? [Number(process.argv[3])] : [300, 900];
for (const id of ids) {
  const sc = scenarioById(id)!;
  for (const kind of ['geen', 'goed'] as const) {
    const script: { t: number; action: RunnerAction }[] = kind === 'geen' ? [] : RUN_SCRIPTS.find((x) => x.scenario === id && x.kind === 'goed')!.actions.filter((a) => a.action.type !== 'mdo');
    for (const at of times) {
      const out: string[] = [];
      let head = '';
      for (const o of MDO_OPTIONS) {
        const r = new ScenarioRunner(sc);
        while (r.status === 'running' && r.t < at && !r.mdoOpen) {
          for (const s of script) if (Math.abs(s.t - r.t) < 0.5) r.act(s.action);
          r.step();
        }
        if (r.status !== 'running') { head = `(${r.status} op ${r.t})`; break; }
        if (!r.mdoOpen) {
          r.act({ type: 'mdo_request' });
          while (r.status === 'running' && !r.mdoOpen && r.t < at + 900) r.step();
        }
        if (!r.mdoOpen) { head = `(geen MDO: ${r.patient.arrest.active ? 'stilstand' : r.status})`; break; }
        head = `${r.mdoOpen.kind} t=${r.t} MAP ${r.snap.map.toFixed(0)} CI ${r.snap.ci.toFixed(2)} drains ${r.snap.drainRate.toFixed(0)} pPeri ${r.snap.pPeri.toFixed(1)} sat ${r.display.spo2 ?? '-'}`;
        r.act({ type: 'mdo', choice: o, why: 'onderbouwing' });
        r.step();
        const m = r.mdos.at(-1)!;
        out.push(`  ${o.padEnd(12)} ${m.adopted ? 'OVER' : 'niet'} → ${m.decision ?? '—'}: ${m.text}${m.executed ? ` [${m.executed}]` : ''}`);
      }
      console.log(`\n== ${id} ${kind} @${at}: ${head}`);
      console.log(out.join('\n'));
    }
  }
}
