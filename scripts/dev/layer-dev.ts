import { REF_CASES, REF_KEYS, runRefCase } from '../../packages/physio-engine/test/reference-set';
for (const c of REF_CASES) {
  const l1 = runRefCase(c, 'L1'); const l2 = runRefCase(c, 'L2'); const l3 = runRefCase(c, 'L3');
  console.log(c.id.padEnd(26), REF_KEYS.map(k => `${k} ${l1[k].toFixed(2)}/${l2[k].toFixed(2)}/${l3[k].toFixed(2)} (${(100*(l2[k]/l1[k]-1)).toFixed(1)}%,${(100*(l3[k]/l1[k]-1)).toFixed(1)}%)`).join('  '));
}
