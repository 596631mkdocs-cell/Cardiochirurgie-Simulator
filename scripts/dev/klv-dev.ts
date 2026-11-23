import { REF_CASES, REF_KEYS } from '../../packages/physio-engine/test/reference-set';
import { makePatient, run, snap } from '../../packages/physio-engine/test/helpers';
function runCase(c: any, layer: any, ov: any) { const p0 = makePatient({ population: c.population, layer, overrides: ov }); const e = snap(run(p0, c.seconds, c.actions(p0.k.bv0, p0.weightKg))); return e; }
for (const ratio of [1, 0]) {
  let worst: Record<string, number> = {};
  for (const c of REF_CASES) {
    const base = makePatient({ population: c.population });
    const pit = base.k.pit0, p = base.p.hemo;
    const klv = ratio ? p.kRv * (p.lap0 - pit) / (p.cvp0 - pit) : p.kLv;
    const ov = { 'hemo.k_lv': klv };
    const a = runCase(c, 'L1', ov), b = runCase(c, 'L2', ov);
    for (const k of REF_KEYS) worst[k] = Math.max(worst[k] ?? 0, Math.abs((b as any)[k] / (a as any)[k] - 1) * 100);
    if (c.id.includes('vocht') || c.id.includes('contract')) console.log(ratio, c.id, REF_KEYS.map(k => `${k} ${(a as any)[k].toFixed(2)}/${(b as any)[k].toFixed(2)}`).join(' '));
  }
  console.log('ratio', ratio, 'worst %', JSON.stringify(Object.fromEntries(Object.entries(worst).map(([k, v]) => [k, +v.toFixed(1)]))));
}
