import { ScenarioRunner } from '../../packages/scenario/src';
import { RUN_SCRIPTS, scenarioById } from '../../content/index';
const [id, kind, every = '60'] = process.argv.slice(2);
const sc = scenarioById(id)!;
const script = kind === 'geen' ? [] : (RUN_SCRIPTS.find((x) => x.scenario === id && x.kind === kind)!.actions as { t: number; action: never }[]);
const r = new ScenarioRunner(sc);
let i = 0;
while (r.status === 'running' && r.t < sc.end_conditions.time_limit_s + 3600) {
  while (i < script.length && script[i].t <= r.t) { r.act(script[i].action); i++; }
  r.step();
  if (r.t % Number(every) === 0) {
    const o = r.patient.out;
    console.log(`t=${r.t} MAP ${o.map.toFixed(0)} HR ${o.hr.toFixed(0)} CI ${o.ci.toFixed(2)} CVP ${o.cvp.toFixed(0)} cpp ${o.cpp.toFixed(0)} isch ${r.patient.ischemia.toFixed(2)} SaO2 ${(o.sao2 * 100).toFixed(0)} pH ${o.ph.toFixed(2)} lac ${o.lactate.toFixed(1)} peri ${o.vPeri.toFixed(0)}/${o.pPeri.toFixed(1)} bleed ${o.bleedRate.toFixed(0)} drain ${o.drainRate.toFixed(0)} Hb ${o.hb.toFixed(1)} ${o.rhythm}${r.patient.arrest.active ? ' ARREST' : ''}`);
  }
}
console.log(r.status, r.t, r.log.filter((l) => l.kind !== 'tick').slice(-12).map((l) => `${l.t}:${l.kind}:${l.text}`).join('\n'));
