/**
 * Ronde 8: één steek in de mitralisannulus per plek en per manier van steken, met wat het model ervan maakt
 * (telt de steek, welke fout, de afstanden tot de risicostructuren, geraakt of krap). Voor het verslag en de expert.
 * Gebruik: npx vite-node scripts/dev/ok_r8_probe.ts
 */
import { AnnulusTask, clockHour, driveBite, mvParams, planBite, REGION_NL, RISK_ORDER, type RiskId } from '../../apps/web/src/ok/annulus';

const MV = mvParams();
const FRAME = 1 / 60;
const nl = (x: number, d = 1) => x.toFixed(d).replace('.', ',');
const SHORT: Record<RiskId, string> = { lcx: 'LCx', cs: 'CS', his: 'His', aorta: 'Ao' };

function ready(): AnnulusTask {
  const t = new AnnulusTask(MV, undefined, 1);
  t.skipLandmarks();
  for (let i = 0; i < 80; i++) t.update(FRAME, [0, 20, -2], 200);
  return t;
}

type Case = [label: string, u: number | 'RT' | 'LT', r: number, depth: number, tilt: number];
const an = ready().annulus;
const at = (u: Case[1]) => (u === 'RT' ? an.uRT : u === 'LT' ? an.uLT : u);
const cases: Case[] = [
  ['leerboek: 1 mm, 3 mm diep, 10° naar de ventrikel', 'RT', MV.bandTrigone, 3, -10],
  ['recht, 3 mm diep', 'RT', MV.bandTrigone, 3, 0],
  ['te diep en 20° naar buiten', 'RT', MV.bandTrigone, 5, 20],
  ['leerboek: 1 mm, 3 mm diep, 10° naar de ventrikel', 'LT', MV.bandTrigone, 3, -10],
  ['2 mm, 4,5 mm diep, 25° naar buiten', 'LT', 2, 4.5, 25],
  ['derde steek met zorg: 1,5 mm, 10° naar de ventrikel', 345, 1.5, 3, -10],
  ['gewone posterieure steek: 2 mm, recht', 345, MV.bandPosterior, 3, 0],
  ['1,5 mm, 4,5 mm diep, 25° naar buiten', 345, 1.5, 4.5, 25],
  ['gewone posterieure steek: 2 mm, recht', 270, MV.bandPosterior, 3, 0],
  ['2,5 mm, 5 mm diep, 35° naar buiten', 270, 2.5, 5, 35],
  ['insteek in het blad (−1,5 mm)', 270, -1.5, 3, 0],
  ['insteek te ver (4,5 mm)', 270, 4.5, 3, 0],
  ['gewone posterieure steek: 2 mm, recht', 215, MV.bandPosterior, 3, 0],
  ['2 mm, insteek dicht bij de commissuur (rand van de band 1 ± 1)', 200, MV.bandPosterior, 3, 0],
  ['1 mm, 10° naar de ventrikel', 200, MV.bandTrigone, 3, -10],
  ['volledige ring: 1 mm, 3 mm diep, naar de ventrikel', 90, MV.bandTrigone, 3, -10],
  ['1 mm, 6,5 mm diep, 15° naar buiten', 90, MV.bandTrigone, 6.5, 15],
];

console.log('| Plek | Steek | Telt | In / uit (mm) | Diepte | Bodem | Kleinste afstand (mm) | Geraakt | Krap |');
console.log('| --- | --- | --- | --- | --- | --- | --- | --- | --- |');
for (const [label, u0, r, depth, tilt] of cases) {
  const t = ready();
  const u = at(u0);
  driveBite(t, planBite(t.annulus, t.sim.p.needleRadius, u, r, depth, tilt, 1), FRAME);
  const s = t.stitches[0];
  const fault = Object.keys(t.sim.faults)[0];
  const why = t.sim.events.find((e) => e.kind === 'fout')?.text;
  const place = `${REGION_NL[t.annulus.region(u)]}, ${clockHour(t.annulus, u)} uur`;
  const hits = [...new Set(t.hits.map((h) => SHORT[h.risk]))].join(', ') || '–';
  if (!s) {
    console.log(`| ${place} | ${label} | nee: ${fault ?? 'geen uitsteek'} | – | – | – | – | ${hits} | – |`);
    if (why && process.argv.includes('--tekst')) console.log(`|  | ${why} |  |  |  |  |  |  |  |`);
    continue;
  }
  const clear = RISK_ORDER.map((id) => `${SHORT[id]} ${s.clearance[id] < 0 ? 'erdoor' : nl(s.clearance[id])}`).join(' · ');
  const bottom = Math.abs(s.inward) < 0.1 ? 'recht' : s.inward > 0 ? `${nl(s.inward)} naar ventrikel` : `${nl(-s.inward)} naar buiten`;
  const extra = t.sim.errors.schacht ? ' (schacht)' : '';
  console.log(`| ${place} | ${label} | ja${extra} | ${nl(s.rEntry)} / ${nl(s.rExit)} | ${nl(s.depth)} | ${bottom} | ${clear} | ${hits} | ${s.tight.map((x) => SHORT[x]).join(', ') || '–'} |`);
}
