// Welke sinusfrequentie hebben de boezems bij K6 (totaal AV-blok), zonder en met pacing en met adrenaline?
import { ScenarioRunner } from '../../packages/scenario/src';
import { scenarioById } from '../../content/index';
import { DRUGS } from '../../packages/physio-engine/src/drugs';
const base = scenarioById('K6')!;
const sc = { ...base, end_conditions: { ...base.end_conditions, time_limit_s: 1e6, stabilized: { ...base.end_conditions.stabilized, hold_s: 1e9 } } };
for (const [label, acts] of [
  ['geen pacing', []],
  ['DDD 140', [{ type: 'pacing_set', mode: 'DDD', rate: 140 }]],
  ['DDD 140 + adrenaline 0,1', [{ type: 'pacing_set', mode: 'DDD', rate: 140 }, { type: 'infusion_set', drug: 'adrenaline', dose: 0.1 }]],
  ['DDD 100', [{ type: 'pacing_set', mode: 'DDD', rate: 100 }]],
] as const) {
  const r = new ScenarioRunner(sc, {});
  for (const a of acts) r.act(a as never);
  const out: string[] = [];
  for (const t of [60, 300, 600, 900]) { r.runFor(t - r.t); out.push(`t${t}: HF ${r.patient.out.hr.toFixed(0)} (${r.patient.rhythm.kind}${r.patient.out.paced ? ', gepacet' : ''}) MAP ${r.patient.out.map.toFixed(0)} sinus? ${(r as unknown as { patient: { rHR: number } }).patient.rHR.toFixed(2)}`); }
  console.log(label.padEnd(26), out.join(' | '));
}
void DRUGS;
