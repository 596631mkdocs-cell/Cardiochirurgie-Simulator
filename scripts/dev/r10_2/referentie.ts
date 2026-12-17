/**
 * Ronde 10.2, referentie (geen productcode): een export van een poging met het pincet, gemaakt op de basis vóór 10.2
 * (`main` met 11.4, model ok-11.4). De leerboekhap op het kussen (T1, standaardnaald), na de uitsteek het pincet om de punt
 * en sluiten (pakt toen niets), daarna weer open en de spatie. L16: zo'n export van vóór 10.2 speelt na met de melding
 * over het model, en zijn instellingen van het pincet missen de maten van 10.2 (die komen uit het register).
 * Draai op de basis: pnpm exec vite-node scripts/dev/r10_2/referentie.ts > apps/web/src/ok/reference/r10-2-voor-opvangen.json
 */
import { exportAttempt, attemptOf } from '../../../apps/web/src/ok/attempt';
import { copyPose, forcepsStart } from '../../../apps/web/src/ok/forceps';
import { driveIdeal, padBite } from '../../../apps/web/src/ok/holder';
import { forcepsSpec, holderSpec, needleSpec, withNeedle } from '../../../apps/web/src/ok/needles';
import { orParams } from '../../../apps/web/src/ok/params';
import { OrSim, needlePoint } from '../../../apps/web/src/ok/sim';

const FRAME = 1 / 60;
const spec = needleSpec('pp5_h13_rond');
const p = { ...withNeedle(orParams(), spec), noiseFloorS: 1, t1Stitches: 1 };
const fsp = forcepsSpec('T1');
const sim = new OrSim(p, 'T1', 4242, { needle: spec, holder: holderSpec(), forceps: fsp });
const b = padBite(p, sim.marker(0).entry[0], 2);
const wait = copyPose(forcepsStart('T1', fsp.maxOpening));
for (let i = 0; i < 80; i++) sim.update(FRAME, [b.c[0], b.c[1] + 10, b.c[2]], b.phiE - 8, 0, 0, wait);
for (let i = 1; i <= 40; i++) sim.update(FRAME, [b.c[0], b.c[1] + 10 - (10 * i) / 40, b.c[2]], b.phiE - 8, 0, 0, wait);
driveIdeal(sim, { c: b.c, yaw: 0, roll: 0 }, b.phiE - 8, b.phiX + 40, FRAME);
const tip = sim.tip();
const back = needlePoint(sim.c, p.needleRadius, sim.theta - 15, sim.frame);
const f = copyPose(wait);
f.p = [(tip[0] + back[0]) / 2, (tip[1] + back[1]) / 2, (tip[2] + back[2]) / 2];
for (let i = 0; i < 30; i++) sim.update(FRAME, sim.c, sim.theta, 0, 0, f);
for (let i = 1; i <= 30; i++) sim.update(FRAME, sim.c, sim.theta, 0, 0, { ...f, open: Math.max(0, fsp.maxOpening - i) });
for (let i = 1; i <= 30; i++) sim.update(FRAME, sim.c, sim.theta, 0, 0, { ...f, open: Math.min(fsp.maxOpening, i) });
sim.pullThrough();
process.stdout.write(JSON.stringify(exportAttempt(attemptOf(sim))));
