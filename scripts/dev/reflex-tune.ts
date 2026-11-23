import { makePatient, run, snap } from '../../packages/physio-engine/test/helpers';
const f = (x: number, d = 1) => x.toFixed(d);
for (const [g, av, asvr, ahr] of [[3,0.12,0.4,0.5],[3,0.18,0.4,0.5],[4,0.18,0.4,0.5],[3,0.2,0.5,0.5]]) {
  for (const sed of [0, 2]) {
    const ov = { 'baro.gain': g, 'baro.a_v': av, 'baro.a_svr': asvr, 'baro.a_hr': ahr };
    const res: string[] = [];
    for (const reflex of [true, false]) {
      const p0 = makePatient({ layer: 'L1', reflex, overrides: ov, initial: sed ? { infusions: { propofol: sed } } : undefined });
      const loss = 0.15 * p0.k.bv0;
      const p1 = snap(run(p0, 900, [{ t: 0, a: { type: 'perturb', target: 'volume_loss_ml_min', value: loss / 10, rampS: 0 } }, { t: 600, a: { type: 'perturb', target: 'volume_loss_ml_min', value: 0, rampS: 0 } }]));
      res.push(`${reflex?'aan':'uit'}: MAP ${f(p1.map)} HR ${f(p1.hr,0)} CO ${f(p1.co,2)} CVP ${f(p1.cvp)} SVR ${f(p1.svr)}`);
    }
    console.log(`g=${g} aV=${av} aSVR=${asvr} propofol=${sed}`.padEnd(40), res.join(' | '));
  }
}
