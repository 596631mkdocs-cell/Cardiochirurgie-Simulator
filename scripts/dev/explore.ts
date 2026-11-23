import { makePatient, run, snap } from '../../packages/physio-engine/test/helpers';
const f = (x: number, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : '–');
const show = (label: string, s: ReturnType<typeof snap>) =>
  console.log(label.padEnd(34), `HR ${f(s.hr,0)} MAP ${f(s.map)} (${f(s.sbp,0)}/${f(s.dbp,0)}) CVP ${f(s.cvp)} LAP ${f(s.lap)} PAP ${f(s.pap)} CO ${f(s.co,2)} CI ${f(s.ci,2)} SV ${f(s.sv)} SVR ${f(s.svr)} PVR ${f(s.pvr,2)} PaO2 ${f(s.pao2,0)} SaO2 ${f(s.sao2*100)} SvO2 ${f(s.svo2*100)} PaCO2 ${f(s.paco2)} pH ${f(s.ph,3)} BE ${f(s.sbe)} lac ${f(s.lactate,2)} PPV ${f(s.ppv)} urine ${f(s.urine,2)}`);
for (const pop of ['neonaat','zuigeling','kind','adolescent','volwassene'] as const) {
  for (const layer of ['L1','L2','L3'] as const) {
    const p0 = makePatient({ population: pop, layer });
    show(`${pop} ${layer} t=0`, snap(p0));
    const p1 = run(p0, 600);
    show(`${pop} ${layer} t=600`, snap(p1));
  }
}
// adult L1: volume loss 15% BV over 10 min, reflex on vs off
for (const reflex of [true, false]) {
  const p0 = makePatient({ layer: 'L1', reflex });
  const loss = 0.15 * p0.k.bv0;
  const p1 = run(p0, 900, [{ t: 0, a: { type: 'perturb', target: 'volume_loss_ml_min', value: loss / 10, rampS: 0 } }, { t: 600, a: { type: 'perturb', target: 'volume_loss_ml_min', value: 0, rampS: 0 } }]);
  show(`adult L1 loss15% reflex=${reflex}`, snap(p1));
}
// fluid bolus 500 mL over 10 min
{ const p0 = makePatient({ layer: 'L1' }); const p1 = run(p0, 900, [{ t: 0, a: { type: 'fluid_bolus', fluid: 'kristalloid', volumeMl: 500, durationS: 600 } }]); show('adult L1 +500mL t=15min', snap(p1)); }
// SVR x1.5 reflex off
{ const p0 = makePatient({ layer: 'L1', reflex: false }); const p1 = run(p0, 300, [{ t: 0, a: { type: 'perturb', target: 'svr_mult', value: 1.5 } }]); show('adult L1 SVRx1.5 open', snap(p1)); }
{ const p0 = makePatient({ layer: 'L2', reflex: false }); const p1 = run(p0, 300, [{ t: 0, a: { type: 'perturb', target: 'svr_mult', value: 1.5 } }]); show('adult L2 SVRx1.5 open', snap(p1)); }
{ const p0 = makePatient({ layer: 'L2', reflex: false }); const p1 = run(p0, 300, [{ t: 0, a: { type: 'perturb', target: 'pvr_mult', value: 3 } }]); show('adult L2 PVRx3 open', snap(p1)); }
{ const p0 = makePatient({ layer: 'L1' }); const p1 = run(p0, 600, [{ t: 0, a: { type: 'infusion_set', drug: 'noradrenaline', dose: 0.1 } }]); show('adult L1 NA 0.1', snap(p1)); }
const t0 = performance.now(); run(makePatient({ layer: 'L3' }), 1800); console.log('L3 1800 steps ms', (performance.now() - t0).toFixed(0));
