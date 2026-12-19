/**
 * Ronde 10.2, L17 (geen productcode): de voorspelling voor de proef met de dubbele greep op het oefenkussen, uit dezelfde
 * code als de simulatie. Standaardnaald (5-0 H13), T1, registerwaarden. Drie standen: de naald in de lucht (0 gaten), na de
 * insteek (1 gat) en na de uitsteek (2 gaten). Het pincet pakt de naald, daarna schuift het pincet Δ langs de wond (x); de
 * simulatie geeft per vaste stap de verschuiving van de naald en de krachten. Daarnaast `verdeelGreep` zelf met de
 * stijfheid van de gaten die de simulatie las: de twee moeten gelijk zijn.
 * Draai: pnpm exec vite-node scripts/dev/r10_2/proef2_dubbele_greep.ts
 */
import { copyPose, forcepsStart, type ForcepsPose } from '../../../apps/web/src/ok/forceps';
import { driveIdeal, padBite } from '../../../apps/web/src/ok/holder';
import { forcepsSpec, holderSpec, needleSpec, withNeedle } from '../../../apps/web/src/ok/needles';
import { orParams } from '../../../apps/web/src/ok/params';
import { OrSim, needlePoint, verdeelGreep, type Vec3 } from '../../../apps/web/src/ok/sim';

const FRAME = 1 / 60;
const nl = (x: number, d = 2) => x.toFixed(d).replace('.', ',');
const spec = needleSpec('pp5_h13_rond');
const fsp = forcepsSpec('T1');

function stand(holes: 0 | 1 | 2) {
  const p = { ...withNeedle(orParams(), spec), noiseFloorS: 1, t1Stitches: 1 };
  const sim = new OrSim(p, 'T1', 4242, { needle: spec, holder: holderSpec(), forceps: fsp });
  const b = padBite(p, sim.marker(0).entry[0], 2);
  let f: ForcepsPose = copyPose(forcepsStart('T1', fsp.maxOpening));
  for (let i = 0; i < 80; i++) sim.update(FRAME, [b.c[0], b.c[1] + 10, b.c[2]], b.phiE - 8, 0, 0, f);
  if (holes > 0) {
    for (let i = 1; i <= 40; i++) sim.update(FRAME, [b.c[0], b.c[1] + 10 - (10 * i) / 40, b.c[2]], b.phiE - 8, 0, 0, f);
    driveIdeal(sim, { c: b.c, yaw: 0, roll: 0 }, b.phiE - 8, holes === 1 ? b.phiE + 25 : b.phiX + 40, FRAME);
  }
  // Where closing grasps the needle, from the tip back.
  let at: ForcepsPose | null = null;
  for (let u = 1; u >= 0 && !at; u -= 0.005) {
    const q = needlePoint(sim.c, p.needleRadius, sim.theta - p.needleArc * (1 - u), sim.frame);
    for (const turn of [90, 45, 0]) for (const yaw of [35, 90, 0, 140]) {
      const g: ForcepsPose = { ...f, p: q, yaw, turn, pitch: 50 };
      if (!at && sim.pakCheck(g, fsp.maxOpening).ok) at = g;
    }
  }
  if (!at) throw new Error('geen plek');
  const hand = sim.pose();
  const go = (g: ForcepsPose) => sim.update(FRAME, hand.c, hand.theta, hand.yaw, hand.roll, g);
  for (let i = 1; i <= 10; i++) go({ ...at, open: fsp.maxOpening });
  f = { ...at };
  while (f.open > 0) {
    f = { ...f, open: Math.max(0, f.open - 0.5) };
    go(f);
  }
  return { sim, f, go };
}

console.log(`Houdkracht ${nl(fsp.needleHold, 1)} N, hand aan de naaldvoerder ${nl(fsp.kHolder, 1)} N/mm, aan het pincet ${nl(fsp.kForceps, 1)} N/mm (register, placeholder).\n`);
console.log('| Stand | Δ (mm) | k gaten (N/mm) | verschuiving naald (mm) | kracht pincet (N) | kracht naaldvoerder (N) | kracht op de gaten (N) | `verdeelGreep` gelijk | pincet glipt bij Δ (mm) |');
console.log('| --- | --- | --- | --- | --- | --- | --- | --- | --- |');
for (const holes of [0, 1, 2] as const) {
  for (const d of [0.1, 0.25, 0.5]) {
    const s = stand(holes);
    if (s.sim.houder !== 'beide') throw new Error(`niet gepakt (${holes})`);
    const p0 = s.f.p;
    for (let i = 1; i <= 6; i++) s.go({ ...s.f, p: [p0[0] + (d * i) / 6, p0[1], p0[2]] as Vec3 });
    s.go({ ...s.f, p: [p0[0] + d, p0[1], p0[2]] });
    const g = s.sim.dubbel;
    if (!g) throw new Error('geen dubbele greep');
    const v = verdeelGreep(g.delta, fsp.kHolder, fsp.kForceps, g.kw);
    const same = v.x.every((x, i) => x === g.x[i]) && v.pincet === g.pincet;
    const K = fsp.kHolder + fsp.kForceps + g.kw;
    const glip = (fsp.needleHold * K) / (fsp.kForceps * (fsp.kHolder + g.kw));
    const name = holes === 0 ? 'in de lucht (0 gaten)' : holes === 1 ? 'na de insteek (1 gat)' : 'na de uitsteek (2 gaten)';
    console.log(`| ${name} | ${nl(d)} | ${nl(g.kw)} | ${nl(Math.hypot(...g.x), 3)} | ${nl(g.pincet)} | ${nl(g.naaldvoerder)} | ${nl(g.weefsel)} | ${same ? 'ja' : 'nee'} | ${nl(glip)} |`);
  }
}
