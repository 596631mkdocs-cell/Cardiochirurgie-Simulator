/**
 * Ronde 10.2, meting (geen productcode), proef 1: de kring van L11 op het kussen (T1, standaardnaald, leerboekhap 2 mm):
 * uitsteek, pincet om de punt, sluiten, naaldvoerder los, met het wiel uitdraaien, laden uit het pincet, pincet open,
 * doorhalen. Drukt per overgang af wie de naald houdt, de sprong van de naald en de meldingen.
 * Draai: pnpm exec vite-node scripts/dev/r10_2/proef1_kring.ts
 */
import { copyPose, forcepsStart, type ForcepsPose } from '../../../apps/web/src/ok/forceps';
import { driveIdeal, padBite } from '../../../apps/web/src/ok/holder';
import { forcepsSpec, holderSpec, needleSpec, withNeedle } from '../../../apps/web/src/ok/needles';
import { orParams } from '../../../apps/web/src/ok/params';
import { OrSim, needlePoint, type Vec3 } from '../../../apps/web/src/ok/sim';

const FRAME = 1 / 60;
const nl = (x: number, d = 2) => (Number.isFinite(x) ? x.toFixed(d).replace('.', ',') : '–');
const spec = needleSpec('pp5_h13_rond');
const p = { ...withNeedle(orParams(), spec), noiseFloorS: 1, t1Stitches: 1 };
const fsp = forcepsSpec('T1');
const sim = new OrSim(p, 'T1', 4242, { needle: spec, holder: holderSpec(), forceps: fsp });
const b = padBite(p, sim.marker(0).entry[0], 2);
const wait = copyPose(forcepsStart('T1', fsp.maxOpening));
for (let i = 0; i < 80; i++) sim.update(FRAME, [b.c[0], b.c[1] + 10, b.c[2]], b.phiE - 8, 0, 0, wait);
for (let i = 1; i <= 40; i++) sim.update(FRAME, [b.c[0], b.c[1] + 10 - (10 * i) / 40, b.c[2]], b.phiE - 8, 0, 0, wait);
driveIdeal(sim, { c: b.c, yaw: 0, roll: 0 }, b.phiE - 8, b.phiX + 40, FRAME);
console.log(`fase ${sim.phase}, houder ${sim.houder}, punt y ${nl(sim.tip()[1])}`);
const tip = sim.tip();
const back = needlePoint(sim.c, p.needleRadius, sim.theta - 15, sim.frame) as Vec3;
const mid: Vec3 = [(tip[0] + back[0]) / 2, (tip[1] + back[1]) / 2, (tip[2] + back[2]) / 2];
for (const turn of [0, 45, 90]) {
  for (const yaw of [35, 90, 0]) {
    const f: ForcepsPose = { ...copyPose(wait), p: mid, yaw, turn, pitch: 50 };
    const c = sim.pakCheck(f, fsp.maxOpening);
    console.log(`turn ${turn} yaw ${yaw}: ${c.ok ? `pakt, ${nl(c.achterPunt as number)} mm achter de punt` : `niet: ${c.reden}`} (kruis ${nl(c.kruis)})`);
  }
}
let f: ForcepsPose = { ...copyPose(wait), p: mid, yaw: 35, turn: 90, pitch: 50 };
const hold = (n: number, g: ForcepsPose, theta = sim.theta) => {
  for (let i = 0; i < n; i++) sim.update(FRAME, sim.c, theta, sim.yaw, sim.roll, g);
};
hold(20, f);
console.log('aanwijzing', sim.aanwijzing());
for (let i = 1; i <= 20; i++) hold(1, { ...f, open: Math.max(0, fsp.maxOpening - (30 * i) / 60) });
f = { ...f, open: 0 };
hold(5, f);
console.log(`na sluiten: houder ${sim.houder}, opening ${nl(sim.forceps?.open ?? -1, 3)}`);
const before = sim.pose();
sim.release();
hold(3, f);
const after = sim.pose();
console.log(`na G: houder ${sim.houder}, sprong ${Math.hypot(after.c[0] - before.c[0], after.c[1] - before.c[1], after.c[2] - before.c[2])} mm, ${after.theta - before.theta}°`);
for (let i = 0; i < 300 && sim.phase !== 'doorhalen'; i++) sim.update(FRAME, sim.c, sim.theta + 1, sim.yaw, sim.roll, f);
console.log(`na het wiel: fase ${sim.phase}, houder ${sim.houder}, swage y ${nl(sim.swage()[1])}`);
console.log('laden:', sim.grasp(0.5, 90), sim.houder);
for (let i = 1; i <= 20; i++) hold(1, { ...f, open: Math.min(fsp.maxOpening, (30 * i) / 60) });
console.log(`na openen: houder ${sim.houder}, gevallen ${sim.gevallen}`);
for (const e of sim.events.filter((x) => x.kind === 'pincet' || x.kind === 'naaldvoerder' || x.kind === 'fout')) console.log(`  ${nl(e.t)} ${e.kind}: ${e.text}`);
