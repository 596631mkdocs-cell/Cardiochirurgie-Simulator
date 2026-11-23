import { makePatient, run, snap } from '../../packages/physio-engine/test/helpers';
for (const pop of ['neonaat','zuigeling','kind','volwassene'] as const) {
  for (const krv of [undefined, 1.5, 1.8]) {
    const ov = krv ? { 'hemo.k_rv': krv } : {};
    const b = snap(run(makePatient({ population: pop, reflex: false, overrides: ov }), 10));
    const r = (m: number) => snap(run(makePatient({ population: pop, reflex: false, overrides: ov }), 300, [{ t: 0, a: { type: 'perturb', target: 'hr_mult', value: m, rampS: 0 } }])).co / b.co;
    console.log(pop.padEnd(11), 'k_rv', String(krv ?? 'reg').padEnd(4), 'CO ratio HRx0.8', r(0.8).toFixed(3), 'HRx1.2', r(1.2).toFixed(3), 'HRx1.4', r(1.4).toFixed(3), 'PPV', b.ppv.toFixed(1));
  }
}
