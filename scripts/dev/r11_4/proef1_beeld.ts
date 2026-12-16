/**
 * Ronde 11.4, meting (geen productcode): verschilt een zijwaartse beweging van 3 mm (een scheur) per beeldsnelheid, ook in
 * het kussen van main? Draai: pnpm exec vite-node scripts/dev/r11_4/proef1_beeld.ts
 */
import { driveIdeal, padBite } from '../../../apps/web/src/ok/holder';
import { holderSpec, needleSpec, withNeedle } from '../../../apps/web/src/ok/needles';
import { orParams } from '../../../apps/web/src/ok/params';
import { OrSim, type Vec3 } from '../../../apps/web/src/ok/sim';

const FRAME = 1 / 60;
function run(rate: number, d: number) {
  const spec = needleSpec('pp5_h13_rond');
  const p = { ...withNeedle(orParams(), spec), noiseFloorS: 1, t1Stitches: 1 };
  const sim = new OrSim(p, 'T1', 4242, { needle: spec, holder: holderSpec() });
  const plan = padBite(p, sim.marker(0).entry[0], 2);
  const park: Vec3 = [plan.c[0], plan.c[1] + 10, plan.c[2]];
  const from = plan.phiE - 8;
  for (let i = 0; i < 80; i++) sim.update(FRAME, park, from);
  for (let i = 1; i <= 40; i++) sim.update(FRAME, [park[0], park[1] - (10 * i) / 40, park[2]], from);
  const th = plan.phiE + 25;
  driveIdeal(sim, { c: plan.c, yaw: 0, roll: 0 }, from, th, FRAME);
  let t = 0;
  const n = Math.round(0.1 * rate);
  for (let i = 0; i < n; i++) {
    t += 1 / rate;
    sim.update(1 / rate, [plan.c[0] + d * Math.min(1, t / 0.1), plan.c[1], plan.c[2]], th);
  }
  return { holes: JSON.stringify(sim.holes), events: sim.events.map((e) => `${e.kind}@${e.t.toFixed(4)}`).join(' '), piek: sim.gatPiek.join(',') };
}
const ref = run(1000, 3);
for (const r of [10, 30, 60, 120]) {
  const o = run(r, 3);
  console.log(r, o.holes === ref.holes ? 'holes gelijk' : 'holes verschillen', '\n  ', o.events, '\n  ', ref.events, '\n  ', o.piek, ref.piek);
  if (o.holes !== ref.holes) console.log('  ', o.holes.slice(0, 300), '\n  ', ref.holes.slice(0, 300));
}
