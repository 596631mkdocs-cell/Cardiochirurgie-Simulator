/**
 * Ronde 12, proef 5: kan de draad nergens door het weefsel?
 * De hand legt het lange eind plat over het kussen en trekt het daarbij door: van 6 mm boven het uitsteekgat naar een
 * punt 0,05 mm boven het oppervlak, 9 tot 11,5 mm van het gat, over de wond heen of langs de wond. De draad staat de
 * hele weg strak; de rechte lijn van gat naar hand snijdt dan door het weefsel dat de draad zelf optilt. Gemeten per stap: hoe diep het diepste punt van de draad onder het oppervlak ligt, met en zonder
 * de route over het oppervlak, bij 20, 100 en 500 mm/s en in één beeld van 100 ms. Daarbij de kracht waarmee de draad
 * op het oppervlak zou drukken en die de rekenwijze niet aan het weefsel doorgeeft.
 * Draai: npx vite-node scripts/dev/r12/proef5_doorheen.ts
 */
import { Spandraad } from './spandraad';
import { Touw } from './touw';
import { DRAAD_MASSA, PAR, maakWeefsel, trekLijn, trekRichting } from './opzet';
import { add, dot, f3, lerp, mul, norm, sub, type V3 } from './weefsel';

const H = 1 / 120;
const TAIL = 200;
/** Distance of the hand from the exit hole at the start (mm). */
const AF = 6;
let fout = 0;
const eis = (ok: boolean, wat: string) => { if (!ok) { fout++; console.log(`  FOUT: ${wat}`); } };
const DOELEN: [string, V3][] = [['over de wond heen', [0, 0.05, -8]], ['langs de wond', [9, 0.05, 3.5]]];

console.log('# Spandraad');
for (const variant of ['vast', 'los'] as const) {
  const w = maakWeefsel(variant, 0);
  const iX = w.knopen.length - 1;
  const X0 = w.rust(iX);
  const start: V3 = add(X0, mul(trekRichting(0, 'af').u, AF));
  console.log(`\n## Kussen '${variant}'`);
  console.log('| doel van de hand | snelheid | route over het oppervlak | diepste punt onder het oppervlak (mm) | grootste druk op het oppervlak die niet wordt doorgegeven (N) | grootste spanning (N) | stappen zonder evenwicht | ms per stap |');
  console.log('| --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const [naam, doel] of DOELEN) for (const snel of [20, 100, 500, 0]) for (const route of [true, false]) {
    const d = new Spandraad(w, PAR, { rustA: TAIL });
    d.route = route;
    d.eindB = { soort: 'hand', pos: start };
    d.rust[d.aantalSpans - 1] = AF;
    d.stap(H);
    const weg = norm(sub(doel, start));
    // snel 0: the whole way in one frame of 100 ms, played in 12 steps.
    const stappen = snel === 0 ? 12 : Math.ceil(weg / (snel * H));
    const h = snel === 0 ? 0.1 / 12 : H;
    let diepst = -Infinity; let druk = 0; let Tmax = 0; let mis = 0;
    const t0 = performance.now();
    for (let k = 1; k <= stappen + 10; k++) {
      d.eindB = { soort: 'hand', pos: lerp(start, doel, Math.min(1, k / stappen)) };
      const uit = d.stap(h);
      if (!uit.geconvergeerd) mis++;
      const kr = d.krachten(d.U, d.rust);
      const uAll = w.veld(kr.F, w.antwoord(kr.F).lamC);
      const span = kr.spans[d.aantalSpans - 1]!;
      // The free span only, and not the first half mm at the hole (the thread comes out of the tissue there).
      const lijn = span.lijn;
      const vrij: V3[] = [];
      for (let q = 0; q + 1 < lijn.length; q++) for (let f = 0; f <= 1; f += 0.02) { const p = lerp(lijn[q]!, lijn[q + 1]!, f); if (norm(sub(p, lijn[0]!)) > 0.5) vrij.push(p); }
      diepst = Math.max(diepst, w.diepsteOnder(uAll, vrij, 0.5).diepte);
      Tmax = Math.max(Tmax, span.T);
      let N = 0;
      for (let q = 1; q + 1 < lijn.length; q++) {
        const a = sub(lijn[q]!, lijn[q - 1]!); const b = sub(lijn[q + 1]!, lijn[q]!);
        const c = Math.max(-1, Math.min(1, dot(a, b) / (norm(a) * norm(b) || 1)));
        N += span.T * 2 * Math.sin(Math.acos(c) / 2);
      }
      druk = Math.max(druk, N);
    }
    const ms = (performance.now() - t0) / (stappen + 10);
    console.log(`| ${naam} | ${snel === 0 ? 'één beeld van 100 ms' : snel + ' mm/s'} | ${route ? 'aan' : 'uit'} | ${f3(Math.max(0, diepst), 2)} | ${route ? f3(druk, 2) : '–'} | ${f3(Tmax, 2)} | ${mis} van ${stappen + 10} | ${f3(ms, 1)} |`);
    eis(Tmax > 0.2, `${naam}, ${snel}: de draad stond niet strak (${Tmax} N), de proef zegt dan niets`);
    // Required only where the route is proposed to be relied on: the firm pad, up to 100 mm/s.
    if (route && variant === 'vast' && snel !== 500) { eis(diepst < 0.1, `${naam}, ${snel}: de draad ligt ${diepst} mm onder het oppervlak`); eis(mis === 0, `${naam}, ${snel}: ${mis} stappen zonder evenwicht`); }
  }
}

console.log('\n# Touw van deeltjes, vast kussen, 20 mm/s (de deeltjes buiten de steek worden boven het oppervlak gehouden)');
console.log('| rekenwijze | doel van de hand | diepste deeltje onder het oppervlak (mm) | diepste punt van een stukje tussen twee deeltjes (mm) | ms per stap |');
console.log('| --- | --- | --- | --- | --- |');
{
  const w = maakWeefsel('vast', 0);
  const u = trekRichting(0, 'af').u;
  for (const [soort, snelheid, sb, it] of [['B: touw zonder snelheid, 200 iteraties', false, 1, 200], ['A: XPBD-touw, massa × 1e5, 20 substappen', true, 20, 1]] as [string, boolean, number, number][]) for (const [naam, doel] of DOELEN) {
    const { lijn, knoopIn, hand } = trekLijn(w, u, AF, 30);
    const t = new Touw(w, PAR, lijn, knoopIn, { afstand: 0.5, massa: DRAAD_MASSA, massaSchaal: 1e5, substappen: sb, iteraties: it, snelheid, demping: 5, oppervlak: true });
    t.handB = hand; t.stap(H);
    const stappen = Math.ceil(norm(sub(doel, hand)) / (20 * H));
    let diepDeel = -Infinity; let diepStuk = -Infinity;
    const t0 = performance.now();
    for (let k = 1; k <= stappen + 10; k++) {
      t.handB = lerp(hand, doel, Math.min(1, k / stappen));
      t.stap(H);
      if (k % 4) continue;
      const uAll = w.veld(t.F, w.antwoord(t.F).lamC);
      diepDeel = Math.max(diepDeel, -t.onderOppervlak(uAll));
      const na = Math.ceil(t.ogen[t.ogen.length - 1]!.s) + 2;
      const stuk: V3[] = [];
      for (let i = na; i < t.n; i++) stuk.push([t.x[3 * i]!, t.x[3 * i + 1]!, t.x[3 * i + 2]!]);
      diepStuk = Math.max(diepStuk, w.diepsteOnder(uAll, stuk, 0.1).diepte);
    }
    console.log(`| ${soort} | ${naam} | ${f3(Math.max(0, diepDeel), 2)} | ${f3(Math.max(0, diepStuk), 2)} | ${f3((performance.now() - t0) / (stappen + 10), 1)} |`);
  }
}
console.log(fout ? `\n${fout} controle(s) gefaald` : '\nAlle controles geslaagd (de controles gaan over de spandraad op het vaste kussen tot 100 mm/s; de rest is gemeten, niet geëist)');
process.exit(fout ? 1 : 0);
