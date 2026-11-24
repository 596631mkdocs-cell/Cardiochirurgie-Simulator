// Onbehandeld beloop per scenario (ontwikkelhulp: drempels voor antwoorden en ankers kiezen).
import { ScenarioRunner } from '../../packages/scenario/src';
import { SCENARIOS } from '../../content/index';
for (const sc of SCENARIOS) {
  const r = new ScenarioRunner(sc);
  const marks = [5, 60, 180, 300, 600, 900];
  const out: string[] = [];
  while (r.status === 'running' && r.t < 905) {
    r.step();
    if (marks.includes(Math.round(r.t)) && Math.abs(r.t - Math.round(r.t)) < 1e-6) {
      const s = r.snap, d = r.display;
      out.push(`t${Math.round(r.t)}: MAP ${s.map.toFixed(0)} HR ${s.hr.toFixed(0)} CVP ${s.cvp.toFixed(0)} PAP ${Number.isFinite(s.pap) ? s.pap.toFixed(0) : '-'} SpO2d ${d?.spo2?.toFixed?.(0)} drain ${s.drainRate.toFixed(0)} CI ${s.ci.toFixed(2)} lac ${s.lactate.toFixed(1)}`);
    }
  }
  console.log(sc.id, '| init inf', JSON.stringify(sc.patient.initial.infusions), '| status', r.status, Math.round(r.t), '\n   ' + out.join('\n   '));
}
