/**
 * Ronde 10.2, meting (geen productcode), proef 0: hoeveel van de naald komt na de uitsteek boven het weefsel voordat de
 * bek van de naaldvoerder stuit, met de naaldvoerder zo ver mogelijk naar achteren, per naald uit de set; en wat het
 * pincet nu doet als het om die punt sluit. Leerboekhap van 2 mm diep op het vlakke kussen (T1), echte OrSim.
 * Draai: pnpm exec vite-node scripts/dev/r10_2/proef0_opvangen.ts
 */
import { copyPose, forcepsStart } from '../../../apps/web/src/ok/forceps';
import { bestGrasp, driveIdeal, jawLowest, padBite } from '../../../apps/web/src/ok/holder';
import { forcepsSpec, holderSpec, needleSpec, NEEDLE_SET, withNeedle, type NeedleId } from '../../../apps/web/src/ok/needles';
import { orParams } from '../../../apps/web/src/ok/params';
import { OrSim, needlePoint, type Vec3 } from '../../../apps/web/src/ok/sim';

const FRAME = 1 / 60;
const nl = (x: number, d = 2) => (Number.isFinite(x) ? x.toFixed(d).replace('.', ',') : '–');

for (const id of Object.keys(NEEDLE_SET) as NeedleId[]) {
  const spec = needleSpec(id);
  const p = { ...withNeedle(orParams(), spec), noiseFloorS: 1, t1Stitches: 1 };
  const h = holderSpec();
  const g = { r: p.needleRadius, arc: p.needleArc };
  const b = padBite(p, 0, 2);
  // The holder as far back as it may go (just past the swage), at the loading angle.
  const length = (p.needleArc * Math.PI * p.needleRadius) / 180;
  const at = bestGrasp({ c: b.c, theta: b.phiX + 1, yaw: 0, roll: 0 }, g, h.grip.angle, h, length, 0, 0.05) ?? (h.jawWidth / 2) / length + 1e-6;
  // Turn on until the jaws reach the contact limit; the tip is past the exit by (theta - phiX) along the arc.
  let last = b.phiX;
  for (let th = b.phiX; th <= b.phiX + p.needleArc; th += 0.05) {
    const y = jawLowest({ c: b.c, theta: th, yaw: 0, roll: 0 }, g, { at, angle: h.grip.angle, side: 1 }, h).y;
    if (y < -h.contact / 2) break;
    last = th;
  }
  const out = ((last - b.phiX) * Math.PI * p.needleRadius) / 180;
  const fsp = forcepsSpec('T1');
  const need = h.pointGuard + fsp.tipWidth;
  console.log(`${id.padEnd(18)} r ${nl(p.needleRadius, 2)} mm, boog ${p.needleArc}°, greep op ${nl(at * 100, 1)} %: punt ${nl(out, 2)} mm voorbij de uitsteek als de bek stuit; pincet vraagt ~${nl(need, 1)} mm: ${out >= need ? 'kan' : 'kan niet'}`);
}

// What closing the forceps round the tip does now (T1, standard needle, after the exit).
{
  const spec = needleSpec('pp5_h13_rond');
  const p = { ...withNeedle(orParams(), spec), noiseFloorS: 1, t1Stitches: 1 };
  const fsp = forcepsSpec('T1');
  const sim = new OrSim(p, 'T1', 4242, { needle: spec, holder: holderSpec(), forceps: fsp });
  const b = padBite(p, sim.marker(0).entry[0], 2);
  for (let i = 0; i < 80; i++) sim.update(FRAME, [b.c[0], b.c[1] + 10, b.c[2]], b.phiE - 8);
  for (let i = 1; i <= 40; i++) sim.update(FRAME, [b.c[0], b.c[1] + 10 - (10 * i) / 40, b.c[2]], b.phiE - 8);
  driveIdeal(sim, { c: b.c, yaw: 0, roll: 0 }, b.phiE - 8, b.phiX + 40, FRAME);
  const tip = sim.tip();
  const back = needlePoint(sim.c, p.needleRadius, sim.theta - 15, sim.frame) as Vec3;
  console.log(`\npunt ${nl(tip[1], 2)} mm, 15° erachter ${nl(back[1], 2)} mm boven het oppervlak; greep naaldvoerder ${sim.grip ? nl(sim.grip.at * 100, 1) + ' %' : 'los'}`);
  const f = copyPose(forcepsStart('T1', fsp.maxOpening));
  f.p = [(tip[0] + back[0]) / 2, (tip[1] + back[1]) / 2, (tip[2] + back[2]) / 2];
  for (let i = 0; i < 30; i++) sim.update(FRAME, sim.c, sim.theta, 0, 0, f);
  const shut = { ...f, open: 0 };
  for (let i = 0; i < 30; i++) sim.update(FRAME, sim.c, sim.theta, 0, 0, shut);
  console.log(`\nfase na 40° voorbij de uitsteek (driveIdeal): ${sim.phase}; punt op y = ${nl(tip[1], 2)} mm`);
  for (const e of sim.events.filter((x) => x.kind === 'pincet' || x.kind === 'fout')) console.log(`  ${e.kind}: ${e.text}`);
  console.log(`  release (naaldvoerder los) met de naald in het pincet: ${sim.release() ? 'gelukt' : 'geweigerd'}, fase ${sim.phase}`);
}
