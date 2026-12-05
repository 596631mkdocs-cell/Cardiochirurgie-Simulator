/**
 * Ronde 12, proef 7: wat kost de spandraad bij meer steken (vooruitblik op doorlopend hechten, 12.3)?
 * Eén draad door 1, 2 en 3 steken op 4 mm van elkaar; tussen twee steken loopt hij bovenlangs over de wond. De hand
 * trekt het lange eind met 20 mm/s door. Gemeten: de opstart per steek (de rijen van de compliantie), de rekentijd per
 * stap met en zonder route over het oppervlak, en de spanning die de hand nodig heeft.
 * Draai: npx vite-node scripts/dev/r12/proef7_kosten.ts
 */
import { Spandraad } from './spandraad';
import { PAR, STEEK, trekRichting } from './opzet';
import { Weefsel, add, f3, mul, type V3 } from './weefsel';

const H = 1 / 120;
let fout = 0;
const eis = (ok: boolean, wat: string) => { if (!ok) { fout++; console.log(`  FOUT: ${wat}`); } };
console.log('| steken | draadknopen | onbekenden (verplaatsingen) | opstart (ms) | waarvan de maas ontbinden (ms) | per draadknoop (ms) | route | ms per stap (gemiddeld / traagste) | Newton per stap | spanning aan de hand (N) | stappen zonder evenwicht |');
console.log('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
for (const aantal of [1, 2, 3]) {
  const steken = Array.from({ length: aantal }, (_, i) => ({ ...STEEK, x: 4 * (i - (aantal - 1) / 2) }));
  const w = new Weefsel({ variant: 'vast', gaping: 0, steken });
  for (const route of [false, true]) {
    const d = new Spandraad(w, PAR, { rustA: 200 });
    d.route = route;
    const iX = w.knopen.length - 1;
    const { u } = trekRichting(0, 'af');
    const start: V3 = add(w.rust(iX), mul(u, 15));
    d.eindB = { soort: 'hand', pos: start };
    d.rust[d.aantalSpans - 1] = 15;
    d.stap(H);
    let som = 0; let traag = 0; let newton = 0; let mis = 0; let uit = d.laatste!;
    const N = 60;
    for (let k = 1; k <= N; k++) {
      d.eindB = { soort: 'hand', pos: add(start, mul(u, 20 * H * k)) };
      const t0 = performance.now();
      uit = d.stap(H);
      const ms = performance.now() - t0;
      som += ms; traag = Math.max(traag, ms); newton += uit.newton;
      if (!uit.geconvergeerd) mis++;
    }
    console.log(`| ${aantal} | ${w.knopen.length} | ${w.n} | ${f3(w.startMs, 0)} | ${f3(w.mesh.factorMs, 0)} | ${f3((w.startMs - w.mesh.factorMs) / w.knopen.length, 0)} | ${route ? 'aan' : 'uit'} | ${f3(som / N, 2)} / ${f3(traag, 1)} | ${f3(newton / N, 1)} | ${f3(uit.spans[d.aantalSpans - 1]!.T)} | ${mis} |`);
    eis(mis === 0, `${aantal} steken, route ${route}: ${mis} stappen zonder evenwicht`);
  }
}
console.log(fout ? `\n${fout} controle(s) gefaald` : '\nAlle controles geslaagd');
process.exit(fout ? 1 : 0);
