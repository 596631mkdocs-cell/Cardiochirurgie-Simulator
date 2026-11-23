import { ScenarioRunner } from '../../packages/scenario/src';
import { scenarioById } from '../../content/index';
const id = process.argv[2] ?? 'V1';
const r = new ScenarioRunner(scenarioById(id)!);
console.log('layer', r.patient.layer, 'cpp0', r.patient.k.cpp0.toFixed(1));
for (let i = 0; i < 1800 && r.status === 'running'; i++) {
  r.step();
  if (r.t % 120 === 0) {
    const o = r.patient.out;
    console.log(`t=${r.t} CI ${(r.patient.out.ci ?? 0).toFixed(2)} MAP ${o.map.toFixed(1)} dbp ${o.dbp.toFixed(1)} cvp ${o.cvp.toFixed(1)} lap ${o.lap.toFixed(1)} cpp ${o.cpp.toFixed(1)} isch ${r.patient.ischemia.toFixed(2)} high ${r.patient.ischHighFor} HR ${o.hr.toFixed(0)} CO ${o.co.toFixed(2)} SaO2 ${(o.sao2*100).toFixed(0)} rhythm ${o.rhythm} arrest ${r.patient.arrest.active} lac ${o.lactate.toFixed(1)} clamps ${r.patient.activeClamps.join(',')}`);
  }
}
console.log(r.status);
