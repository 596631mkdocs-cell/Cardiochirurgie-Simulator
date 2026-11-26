/**
 * Ronde 8b: wat als bij één steek. Een rij van vier steken (rechter en linker trigonum, posterieur bij de
 * anterolaterale commissuur en midden posterieur), en per steek elke verandering: telt de steek nog, waar liggen in- en
 * uitsteek, de kleinste afstand tot elke risicostructuur, geraakt of krap. Plus een controle dat naspelen en
 * terugzetten de poging precies teruggeven.
 * Gebruik: npx vite-node scripts/dev/ok_r8b_wat_als.ts
 */
import { AnnulusTask, driveBite, mvParams, planBite, RISK_ORDER, type MvStitch, type RiskId } from '../../apps/web/src/ok/annulus';
import { attemptOf, CHANGE_NL, replayAttempt, restoreBefore, STITCH_CHANGES, whatIfStitch } from '../../apps/web/src/ok/attempt';

const MV = mvParams();
const FRAME = 1 / 60;
const nl = (x: number, d = 1) => x.toFixed(d).replace('.', ',');
const SHORT: Record<RiskId, string> = { lcx: 'Cx', cs: 'CS', his: 'His', aorta: 'Ao' };

const t = new AnnulusTask(MV, undefined, 1);
t.skipLandmarks();
for (let i = 0; i < 80; i++) t.update(FRAME, [0, 20, -2], 200);
const R = t.sim.p.needleRadius;
const row: [string, number, number, number, number][] = [
  ['rechter trigonum, leerboek', t.annulus.uRT, MV.bandTrigone, 3, -10],
  ['linker trigonum, leerboek', t.annulus.uLT, MV.bandTrigone, 3, -10],
  ['posterieur bij de AL-commissuur, 2 mm recht', 345, MV.bandPosterior, 3, 0],
  ['midden posterieur, 2 mm recht', 270, MV.bandPosterior, 3, 0],
];
const holesAfter: number[] = [0];
for (const [, u, r, d, tilt] of row) {
  driveBite(t, planBite(t.annulus, R, u, r, d, tilt), FRAME);
  holesAfter.push(t.sim.holes.length);
}
const a = attemptOf(t);

const line = (s: MvStitch | null, clearance: Record<RiskId, number> | null, hits: RiskId[], fault: string | null) => {
  const cl = clearance ? RISK_ORDER.map((id) => `${SHORT[id]} ${clearance[id] < 0 ? 'erdoor' : nl(clearance[id])}`).join(' · ') : '–';
  if (!s) return `| nee: ${fault} | – | – | – | ${cl} | ${hits.map((h) => SHORT[h]).join(', ') || '–'} | – |`;
  const bottom = s.inward >= 0 ? `${nl(s.inward)} naar ventrikel` : `${nl(-s.inward)} naar buiten`;
  return `| ja | ${nl(s.rEntry)} / ${nl(s.rExit)} | ${nl(s.depth)} | ${bottom} | ${cl} | ${s.hits.map((h) => SHORT[h]).join(', ') || '–'} | ${s.tight.map((h) => SHORT[h]).join(', ') || '–'} |`;
};

console.log('| Steek | Verandering | Telt | In / uit (mm) | Diepte | Bodem | Kleinste afstand (mm) | Geraakt | Krap |');
console.log('| --- | --- | --- | --- | --- | --- | --- | --- | --- |');
row.forEach(([label], k) => {
  const s = t.stitches[k] as MvStitch;
  console.log(`| ${k + 1}: ${label} | zoals gezet ${line(s, s.clearance, s.hits, null)}`);
  for (const c of STITCH_CHANGES) {
    const w = whatIfStitch(a, k, c);
    console.log(`|  | ${CHANGE_NL[c]} ${line(w.stitch, w.clearance, w.hits, w.fault)}`);
  }
});

// Replaying gives the attempt back exactly; restoring before each stitch gives the earlier stitches and holes back
// (stitch 3 comes out through the entry hole of stitch 2 here, so a stitch does not always add two holes).
const b = replayAttempt(a);
const same = JSON.stringify(b.ma?.stitches) === JSON.stringify(t.stitches) && JSON.stringify(b.sim.metrics()) === JSON.stringify(t.sim.metrics());
console.log(`\nNaspelen identiek: ${same ? 'ja' : 'NEE'} (${t.sim.input.length} invoerstappen)`);
for (let k = 0; k < t.stitches.length; k++) {
  const r = restoreBefore(a, k);
  const ok = r && JSON.stringify(r.ma?.stitches) === JSON.stringify(t.stitches.slice(0, k)) && r.sim.holes.length === holesAfter[k];
  console.log(`Terug tot vóór steek ${k + 1}: ${ok ? 'ja' : 'NEE'} (${r?.ma?.stitches.length} steken, ${r?.sim.holes.length} gaten, t = ${nl(r?.sim.t ?? 0, 2)} s)`);
}
