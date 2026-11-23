import { makePatient, run, snap } from '../../packages/physio-engine/test/helpers';
const s0 = makePatient({ layer: 'L5', initial: { pacingWires: true, sternotomy: true } });
console.log('k.cpp0', s0.k.cpp0.toFixed(1), 'map0', s0.out.map.toFixed(1), 'dbp0', s0.out.dbp.toFixed(1), 'cvp0', s0.out.cvp.toFixed(1));
let s = run(s0, 1, [{ t: 0, a: { type: 'perturb', target: 'bleed_ml_h', value: 1500, rampS: 1 } }]);
for (let i = 0; i < 18; i++) {
  s = run(s, 600);
  const o = s.out;
  console.log(`t=${s.t} lost=${(s0.vTotal - s.vTotal).toFixed(0)} MAP ${o.map.toFixed(0)} DBP ${o.dbp.toFixed(0)} CVP ${o.cvp.toFixed(1)} HR ${o.hr.toFixed(0)} CO ${o.co.toFixed(2)} cppRel ${(o.cpp / s.k.cpp0).toFixed(2)} isch ${s.ischemia.toFixed(2)} SaO2 ${(o.sao2*100).toFixed(0)} lac ${o.lactate.toFixed(1)} hb ${s.hb.toFixed(1)} arrest ${s.arrest.active} dead ${s.arrest.dead} warn ${s.activeClamps.join(',')}`);
  if (s.arrest.dead) break;
}
