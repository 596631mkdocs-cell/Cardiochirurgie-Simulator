// Ronde 4, eigen controle: wat doet een extreme vochtbolus (boven de waarschuwingsgrens van het paneel)?
import { ScenarioRunner } from '../../packages/scenario/src';
import { scenarioById } from '../../content/index';
for (const [id, mlkg] of [['V1', 10], ['V1', 60], ['K6', 10], ['K6', 60], ['V4', 30]] as const) {
  const b = scenarioById(id)!;
  const sc = { ...b, end_conditions: { ...b.end_conditions, time_limit_s: 1e6, stabilized: { ...b.end_conditions.stabilized, hold_s: 1e9 } } };
  const r = new ScenarioRunner(sc, {});
  if (id === 'K6') r.act({ type: 'pacing_set', mode: 'DDD', rate: 140 } as never);
  r.runFor(60);
  const o0 = { ...r.patient.out };
  r.act({ type: 'fluid_bolus', fluid: 'kristalloid', volumeMl: Math.round(r.weightKg * mlkg), durationS: 300 } as never);
  r.runFor(900);
  const o = r.patient.out;
  const warn = r.log.filter((l) => l.kind === 'waarschuwing').map((l) => l.text.slice(0, 80));
  console.log(`${id} ${mlkg} mL/kg: CVD ${o0.cvp.toFixed(0)}→${o.cvp.toFixed(0)} LAP ${o0.lap.toFixed(0)}→${o.lap.toFixed(0)} MAP ${o0.map.toFixed(0)}→${o.map.toFixed(0)} CI ${o0.ci.toFixed(1)}→${o.ci.toFixed(1)} SaO2 ${(o0.sao2 * 100).toFixed(0)}→${(o.sao2 * 100).toFixed(0)} Hb ${o0.hb.toFixed(1)}→${o.hb.toFixed(1)} shunt ${o0.shunt.toFixed(2)}→${o.shunt.toFixed(2)} | status ${r.status} | buiten model: ${r.outOfModel.length} | waarschuwingen: ${warn.join(' / ') || '-'}`);
}
