/**
 * Ronde 10.1 (L7): referentie-exports van pogingen zonder pincet, gemaakt op de code van subdoel 10.0. Ze moeten na 10.1
 * tot dezelfde steken, gaten, gebeurtenissen en maten naspelen, en opnieuw geëxporteerd bytegelijk zijn.
 * Gebruik: npx vite-node scripts/dev/ok_r10_referenties.ts            (vergelijkt met de bewaarde bestanden)
 *          npx vite-node scripts/dev/ok_r10_referenties.ts --schrijf  (legt ze opnieuw vast; alleen op de code van 10.0,
 *          of na een rebase op een gewijzigde 10.0, en dan met de reden in het verslag)
 */
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { AnnulusTask, driveBite, mvParams, planBite } from '../../apps/web/src/ok/annulus';
import { attemptOf, exportAttempt, type Attempt } from '../../apps/web/src/ok/attempt';
import { driveIdeal, padBite } from '../../apps/web/src/ok/holder';
import { holderSpec, needleSpec, TASK_NEEDLES, withNeedle } from '../../apps/web/src/ok/needles';
import { orParams } from '../../apps/web/src/ok/params';
import { OrSim, type Vec3 } from '../../apps/web/src/ok/sim';

const F = 1 / 60;
const dir = new URL('../../apps/web/src/ok/reference/', import.meta.url).pathname;

/** Format 4: the practice needle of rounds 7 and 8 (no needle set, no holder), one textbook stitch, the thread pulled by hand. */
function practiceStitch(): Attempt {
  const p = { ...orParams(), noiseFloorS: 1, t1Stitches: 2 };
  const s = new OrSim(p, 'T1');
  const cy = 0.25 * p.needleRadius;
  const a = (Math.asin(cy / p.needleRadius) * 180) / Math.PI;
  const c: Vec3 = [s.marker(0).entry[0], cy, 0];
  for (let i = 0; i < 70; i++) s.update(F, [c[0], c[1] + 8, c[2]], 180 + a - 5);
  for (let i = 1; i <= 30; i++) s.update(F, [c[0], c[1] + 8 - (8 * i) / 30, c[2]], 180 + a - 5);
  for (let th = 180 + a - 5; th <= 360 - a + p.needleArc + 10; th += 1) s.update(F, c, th);
  const t = s.threadTrack as Vec3;
  const c0: Vec3 = [...s.c];
  for (let i = 1; i <= 90 && s.phase === 'doorhalen'; i++) s.update(F, [c0[0] + (t[0] * 30 * i) / 90, c0[1] + (t[1] * 30 * i) / 90, c0[2] + (t[2] * 30 * i) / 90 - (4 * i) / 90], s.theta);
  s.finish();
  return attemptOf(s);
}

/** Format 5: the standard needle for the pad in the needle holder, two stitches with regrasping; one thread pulled by hand. */
function padStitches(): Attempt {
  const spec = needleSpec(TASK_NEEDLES.T1.standard);
  const p = { ...withNeedle(orParams(), spec), noiseFloorS: 1 };
  const s = new OrSim(p, 'T1', 4242, { needle: spec, holder: holderSpec() });
  for (let k = 0; k < 2; k++) {
    const b = padBite(p, s.marker(k).entry[0], 2.0);
    for (let i = 0; i < (k === 0 ? 70 : 10); i++) s.update(F, [b.c[0], b.c[1] + 10, b.c[2]], b.phiE - 8);
    for (let i = 1; i <= 30; i++) s.update(F, [b.c[0], b.c[1] + 10 - (10 * i) / 30, b.c[2]], b.phiE - 8);
    driveIdeal(s, { c: b.c, yaw: 0, roll: 0 }, b.phiE - 8, b.phiX + p.needleArc + 8, F);
    if (k === 0) {
      const t = s.threadTrack as Vec3;
      const c0: Vec3 = [...s.c];
      for (let i = 1; i <= 120 && s.phase === 'doorhalen'; i++) s.update(F, [c0[0] + (t[0] * 30 * i) / 120, c0[1] + (t[1] * 30 * i) / 120, c0[2] + (t[2] * 30 * i) / 120 - (6 * i) / 120], s.theta);
    } else s.pullThrough();
  }
  s.finish();
  return attemptOf(s);
}

/** Format 5: the annulus with its standard needle, the two trigone bites with regrasping. */
function annulusBites(): Attempt {
  const mv = mvParams();
  const t = new AnnulusTask(mv, undefined, 1, { needle: needleSpec(TASK_NEEDLES.MA.standard), holder: holderSpec() });
  t.skipLandmarks();
  for (let i = 0; i < 70; i++) t.update(F, [0, 20, 0], 200);
  for (const u of [t.annulus.uRT, t.annulus.uLT]) driveBite(t, planBite(t.annulus, t.sim.p.needleRadius, u, mv.bandTrigone, 3, -10, 1), F);
  t.finish();
  return attemptOf(t);
}

export const REFERENCES: Record<string, () => Attempt> = {
  'r10-0-oefennaald-formaat4': practiceStitch,
  'r10-0-kussen-formaat5': padStitches,
  'r10-0-annulus-formaat5': annulusBites,
};

const write = process.argv.includes('--schrijf');
const commit = (() => {
  try {
    return execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
  } catch {
    return 'onbekend';
  }
})();
let same = true;
for (const [name, make] of Object.entries(REFERENCES)) {
  const a = make();
  const body = { export: JSON.parse(JSON.stringify(exportAttempt(a))), metrics: JSON.parse(JSON.stringify(a.ma ? a.ma.metrics() : a.sim.metrics())) };
  const file = `${dir}${name}.json`;
  if (write) {
    writeFileSync(file, JSON.stringify({ made_on: `code van subdoel 10.0, commit ${commit}`, ...body }) + '\n');
    console.log(`${name}: vastgelegd (${a.sim.stitches.length} steken, ${a.sim.holes.length} gaten, ${a.sim.events.length} gebeurtenissen, ${a.sim.input.length} invoerregels, formaat ${body.export.format})`);
  } else {
    const ref = JSON.parse(readFileSync(file, 'utf8'));
    const ok = JSON.stringify(ref.export) === JSON.stringify(body.export) && JSON.stringify(ref.metrics) === JSON.stringify(body.metrics);
    same &&= ok;
    console.log(`${name}: ${ok ? 'gelijk aan de referentie' : 'ANDERS dan de referentie'} (${ref.made_on})`);
  }
}
if (!write && !same) process.exit(1);
