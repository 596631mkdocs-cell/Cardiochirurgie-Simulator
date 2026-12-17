/**
 * Ronde 11.4 (W10), meting (geen productcode): de rekentijd per weefsel in Node. Twee dingen: de start van de taak (de
 * maas van dat weefsel één keer opbouwen, `meshFor` houdt hem bij per spec; dus de eerste poging van een weefsel is de
 * duurste) en de fysicastap tijdens een steek (gemiddeld en p95 per vaste stap van 1/120 s, twee stappen per beeld van
 * 60 Hz). Geen harde grens in de CI (les 30); de start moet onder 1 s blijven op de meetmachine.
 * Draai: pnpm exec vite-node scripts/dev/r11_4/proef2_rekentijd.ts
 */
import { newAttempt } from '../../../apps/web/src/ok/attempt';
import { driveIdeal, padBite } from '../../../apps/web/src/ok/holder';
import { WEEFSELS, type WeefselId } from '../../../apps/web/src/ok/weefsel';
import type { Vec3 } from '../../../apps/web/src/ok/sim';

const FRAME = 1 / 60;
const fmt = (v: number) => v.toFixed(1).replace('.', ',');
const quant = (l: number[], f: number) => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(f * l.length))] as number;

for (const w of WEEFSELS as WeefselId[]) {
  const t0 = performance.now();
  const a = newAttempt('T1', { needle: 'pp5_h13_rond', forceps: true, ...(w === 'kussen' ? {} : { weefsel: w }) });
  const start = performance.now() - t0;
  const sim = a.sim;
  const second = (() => { const t = performance.now(); newAttempt('T1', { needle: 'pp5_h13_rond', forceps: true, ...(w === 'kussen' ? {} : { weefsel: w }) }); return performance.now() - t; })();
  const park: Vec3 = [0, 8, 6];
  for (let i = 0; i < Math.ceil(sim.p.noiseFloorS * 60) + 20; i++) sim.update(FRAME, park, 270);
  const plan = padBite(sim.p, sim.marker(0).entry[0], 2);
  const above: Vec3 = [plan.c[0], plan.c[1] + 10, plan.c[2]];
  for (let i = 0; i < 40; i++) sim.update(FRAME, above, plan.phiE - 8);
  const ms: number[] = [];
  const t = () => performance.now();
  for (let i = 1; i <= 40; i++) { const s = t(); sim.update(FRAME, [above[0], above[1] - (10 * i) / 40, above[2]], plan.phiE - 8); ms.push(t() - s); }
  const s0 = sim.stepsTaken;
  const t1 = t();
  driveIdeal(sim, { c: plan.c, yaw: 0, roll: 0 }, plan.phiE - 8, plan.phiX + sim.p.needleArc + 8, FRAME);
  const drive = t() - t1;
  const steps = sim.stepsTaken - s0;
  console.log(`${w.padEnd(9)} start ${fmt(start)} ms (tweede keer ${fmt(second)} ms) · steek: ${steps} stappen in ${fmt(drive)} ms = ${fmt(drive / steps)} ms per stap (grens van P12: 4 ms) · neerlaten p95 ${fmt(quant(ms, 0.95))} ms per beeld`);
}
