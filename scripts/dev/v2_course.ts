// Ronde 5: het verloop van CVD, MAP en drains in V2 zonder behandeling (voor de voorwaarden van de collega-antwoorden).
import { ScenarioRunner } from '../../packages/scenario/src';
import { scenarioById } from '../../content/index';
const r = new ScenarioRunner(scenarioById(process.argv[2] ?? 'V2')!);
const rows: string[] = [];
while (r.status === 'running' && r.t < 1500) {
  r.step();
  if (r.t % 60 === 0) rows.push(`${r.t}: CVD ${r.display.cvp.toFixed(0)} MAP ${r.display.map.toFixed(0)} drains ${r.display.drainMlH.toFixed(0)} HF ${r.display.hr.toFixed(0)}`);
}
console.log(rows.join('\n'));
