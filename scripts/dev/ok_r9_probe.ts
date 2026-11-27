/**
 * Ronde 9: eigen controle van naald en naaldvoerder. Per naald uit de set de maten en de krachten; per kussennaald de
 * leerboeksteek (3,5 mm aan elke kant, zo'n 2 mm diep) met in het midden geladen, achterin geladen en schuin geladen; de
 * draad bij hard en zacht doortrekken. Gebruik: npx vite-node scripts/dev/ok_r9_probe.ts
 */
import { AnnulusTask, driveBite, mvParams, planBite } from '../../apps/web/src/ok/annulus';
import { driveIdeal, padBite, pronate, type Grip, type NeedlePose } from '../../apps/web/src/ok/holder';
import { holderSpec, NEEDLE_SET, needleSpec, TASK_NEEDLES, withNeedle, type NeedleId } from '../../apps/web/src/ok/needles';
import { orParams } from '../../apps/web/src/ok/params';
import { OrSim, threadLoad, type Vec3 } from '../../apps/web/src/ok/sim';

const F = 1 / 60;
const nl = (x: number, d = 2) => x.toFixed(d).replace('.', ',');
const rad = (d: number) => (d * Math.PI) / 180;

console.log('## Naalden uit de set\n');
console.log('| Naald en draad | straal (mm) | boog (°) | naalddikte (mm) | prikkracht loodrecht (N) | doorsnijgrens (N) | sleepkracht draad (N) | draad breekt boven (N) | gat (mm) |');
console.log('| --- | --- | --- | --- | --- | --- | --- | --- | --- |');
for (const id of Object.keys(NEEDLE_SET) as NeedleId[]) {
  const n = needleSpec(id);
  const p = withNeedle(orParams(), n);
  console.log(`| ${n.label} | ${nl(n.radius, 1)} | ${n.arc} | ${nl(n.wire)} | ${nl(p.punctureForce)} | ${nl(p.cutThroughForce)} | ${nl(p.threadDrag)} | ${nl(n.strength, 1)} | ${nl(n.hole)} |`);
}

function padRun(id: NeedleId, depth: number, grip: Partial<Grip>, mode: 'ideaal' | 'pols' | 'met_overpakken') {
  const n = needleSpec(id);
  const h = holderSpec();
  const p = { ...withNeedle(orParams(), n), noiseFloorS: 1 };
  const sim = new OrSim(p, 'T1', 4242, { needle: n, holder: { ...h, grip: { ...h.grip, ...grip } } });
  const plan = padBite(p, 0, depth);
  for (let i = 0; i < 70; i++) sim.update(F, [plan.c[0], plan.c[1] + 10, plan.c[2]], plan.phiE - 8);
  for (let i = 0; i <= 30; i++) sim.update(F, [plan.c[0], plan.c[1] + 10 * (1 - i / 30), plan.c[2]], plan.phiE - 8);
  const to = plan.phiX + p.needleArc + 8;
  if (mode === 'met_overpakken') driveIdeal(sim, { c: plan.c, yaw: 0, roll: 0 }, plan.phiE - 8, to, F);
  else if (mode === 'ideaal') for (let th = plan.phiE - 8; th <= to; th += 1) sim.update(F, plan.c, th);
  else {
    let pose: NeedlePose = { c: [...plan.c] as Vec3, theta: plan.phiE - 8, yaw: 0, roll: 0 };
    for (let i = 0; i < to - (plan.phiE - 8); i++) {
      if (sim.grip) pose = pronate(pose, { r: p.needleRadius, arc: p.needleArc }, sim.grip, 1);
      sim.update(F, pose.c, pose.theta, pose.yaw, pose.roll);
    }
  }
  if (sim.phase === 'doorhalen') sim.pullThrough();
  const st = sim.stitches[0];
  const insteek = sim.events.find((e) => e.kind === 'insteek')?.text.match(/hoek (\d+)°/)?.[1] ?? '–';
  return { stitch: !!st, insteek, regrasps: sim.regrasps, jaws: sim.jawFaults, tears: sim.tears, peak: sim.peakForce, tilt: sim.armTilt, faults: sim.events.filter((e) => e.kind === 'fout').map((e) => e.text.slice(0, 40)), skid: sim.skids, buried: sim.buried, phase: sim.phase };
}

console.log('\n## De leerboeksteek op het kussen per naald (2 mm diep)\n');
console.log('| Naald | insteekhoek | ideaal gedraaid, midden geladen | met overpakken, midden geladen | met overpakken, achterin (20%) |');
console.log('| --- | --- | --- | --- | --- |');
for (const id of TASK_NEEDLES.T1.choices) {
  const a = padRun(id, 2, { at: 0.5 }, 'ideaal');
  const b = padRun(id, 2, { at: 0.5 }, 'met_overpakken');
  const c = padRun(id, 2, { at: 0.2 }, 'met_overpakken');
  const txt = (r: ReturnType<typeof padRun>) => r.stitch ? `steek; ${r.regrasps}× overgepakt, kaken ${r.jaws}, scheuren ${r.tears}` : `geen steek (${r.phase}${r.skid ? ', glijdt weg' : ''}${r.buried ? ', naald verdwenen' : ''}${r.faults.length ? `, ${r.faults[0]}` : ''})`;
  console.log(`| ${needleSpec(id).label} | ${a.insteek}° | ${txt(a)} | ${txt(b)} | ${txt(c)} |`);
}

console.log('\n## Schuin laden: alleen de pols, of de arm beweegt mee (standaardnaald, achterin geladen)\n');
console.log('| Laadhoek | alleen pols: grootste belasting (N) | alleen pols: fouten | arm beweegt mee: kanteling onderarm (°) | arm beweegt mee: belasting (N) |');
console.log('| --- | --- | --- | --- | --- |');
for (const angle of [90, 80, 70, 60]) {
  const w = padRun(TASK_NEEDLES.T1.standard, 2, { at: 0.2, angle }, 'pols');
  const a = padRun(TASK_NEEDLES.T1.standard, 2, { at: 0.2, angle }, 'met_overpakken');
  console.log(`| ${angle}° | ${nl(w.peak)} | ${w.faults.length ? w.faults.join('; ') : w.stitch ? 'geen' : `geen steek (${w.phase})`} | ${nl(a.tilt, 0)} | ${nl(a.peak)} |`);
}

console.log('\n## Doortrekken: trekkracht op de draad tegen zijn sterkte\n');
console.log('| Draad | 20 mm/s langs het kanaal | 100 mm/s haaks | 150 mm/s schuin terug (150°) | sterkte |');
console.log('| --- | --- | --- | --- | --- |');
for (const id of ['pe2_h19_rond', 'pp4_h17_rond', 'pp5_h13_rond', 'pp6_d13_rond', 'pp7_d9_rond'] as NeedleId[]) {
  const n = needleSpec(id);
  const p = withNeedle(orParams(), n);
  const t = (beta: number, v: number) => { const x = threadLoad(p, rad(beta), v).tension; return `${nl(x)}${x > n.strength ? ' breekt' : ''}`; };
  console.log(`| ${n.usp} ${n.material} | ${t(0, 20)} | ${t(90, 100)} | ${t(150, 150)} | ${nl(n.strength, 1)} |`);
}

console.log('\n## Annulus: de rij van de end-to-endtest met de standaardnaald\n');
const ma = new AnnulusTask(mvParams(), undefined, 1, { needle: needleSpec(TASK_NEEDLES.MA.standard), holder: holderSpec() });
ma.skipLandmarks();
for (let i = 0; i < 70; i++) ma.update(F, [0, 20, 0], 200);
for (const [u0, r, d, tilt] of [['uRT', 1, 3, -10], ['uLT', 1, 3, -10], [345, 1.5, 3, -10], [270, 2.5, 4, 35], [270, 2.5, 5, 35]] as const) {
  const u = u0 === 'uRT' ? ma.annulus.uRT : u0 === 'uLT' ? ma.annulus.uLT : u0;
  const before = ma.stitches.length;
  const regr = ma.sim.regrasps;
  driveBite(ma, planBite(ma.annulus, ma.sim.p.needleRadius, u, r, d, tilt, 1), F);
  if (ma.sim.inTissue) ma.pullThrough();
  const s = ma.stitches.length > before ? ma.stitches[before] : null;
  console.log(`- ${u0}, ${r} mm, ${d} mm diep, ${tilt}°: ${s ? `steek, geraakt ${s.hits.join(',') || 'niets'}` : `geen steek (${ma.sim.buried ? 'naald verdwenen in het weefsel' : ma.sim.phase})`}; ${ma.sim.regrasps - regr}× overgepakt, kaken ${ma.sim.jawFaults}`);
}
