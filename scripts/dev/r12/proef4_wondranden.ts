/**
 * Ronde 12, proef 4: trekt spanning de wondranden naar elkaar?
 *  1. Aantrekken: een pincet houdt de staart vast op 10 mm van het insteekgat, de andere hand trekt het lange eind over
 *     de wond heen (10 mm/s, 8 mm). Per mm: de spanning aan beide handen, de spleet bij de steek en 4 mm ernaast, de
 *     last op de weefselbrug, en of het antwoord een evenwicht van de volle maas is.
 *  2. De gelegde steek: de draad als gesloten lus door de steek en bovenlangs over de wond; de lus wordt korter gemaakt
 *     (de knoop wordt aangeschoven). De spleet tegen de luslengte en de spanning.
 * Op het vaste en het losse kussen van 11.2, met een wond die 2 mm gaapt en een die dicht ligt.
 * Draai: npx vite-node scripts/dev/r12/proef4_wondranden.ts
 */
import { Spandraad } from './spandraad';
import { Touw } from './touw';
import { DRAAD_MASSA, OR, PAR, STEEK, maakWeefsel, trekRichting } from './opzet';
import { add, f3, mul, norm, sub, type V3, type Weefsel } from './weefsel';

const H = 1 / 120;
const V = 10;
const REIS = 8;
let fout = 0;
const eis = (ok: boolean, wat: string) => { if (!ok) { fout++; console.log(`  FOUT: ${wat}`); } };
const phi0 = Math.asin(STEEK.hap / STEEK.straal);
const spleet = (w: Weefsel, uAll: Float64Array, x: number) => w.gaping + w.opTop(uAll, x, 0, 'B')[2] - w.opTop(uAll, x, 0, 'A')[2];

console.log('# 1. Aantrekken met de staart in het pincet (spandraad)');
for (const variant of ['vast', 'los'] as const) for (const gaping of [2, 0]) {
  const w = maakWeefsel(variant, gaping);
  const iX = w.knopen.length - 1;
  const d = new Spandraad(w, PAR);
  const E0 = w.rust(0); const X0 = w.rust(iX);
  const staart: V3 = [0, Math.sin(phi0), -Math.cos(phi0)];
  const { u } = trekRichting(90, 'naar');
  const A: V3 = add(E0, mul(staart, 10));
  const B0: V3 = add(X0, mul(u, 15));
  d.eindA = { soort: 'hand', pos: A }; d.eindB = { soort: 'hand', pos: B0 };
  d.rust[0] = 10; d.rust[d.aantalSpans - 1] = 15;
  console.log(`\n## Kussen '${variant}', gaping ${gaping} mm`);
  console.log('| hand getrokken (mm) | spanning lange eind (N) | spanning staart (N) | spleet bij de steek (mm) | spleet 4 mm ernaast (mm) | wandparen in contact | brug insteek / uitsteek (N) | draad door de steek (mm) | rest evenwicht | Newton |');
  console.log('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  let vorige = Infinity; let door = 0; let mis = 0; let eersteDicht = -1;
  const stappen = Math.round(REIS / (V * H));
  for (let k = 0; k <= stappen; k++) {
    d.eindB = { soort: 'hand', pos: add(B0, mul(u, V * H * k)) };
    const uit = d.stap(H);
    if (!uit.geconvergeerd) mis++;
    door += uit.slip[iX + 1] ?? 0;
    const reis = V * H * k;
    const kr = d.krachten(d.U, d.rust);
    const a = w.antwoord(kr.F);
    const uAll = w.veld(kr.F, a.lamC);
    const s0 = spleet(w, uAll, 0);
    if (gaping > 0 && eersteDicht < 0 && s0 < 0.01) eersteDicht = reis;
    if (k % Math.round(1 / (V * H)) === 0) {
      const ev = w.evenwicht(kr.F, a.lamC);
      console.log(`| ${f3(reis, 0)} | ${f3(uit.spans[d.aantalSpans - 1]!.T)} | ${f3(uit.spans[0]!.T)} | ${f3(s0)} | ${f3(spleet(w, uAll, 4))} | ${a.actief.length} | ${f3(d.brug(1, kr))} / ${f3(d.brug(iX + 1, kr))} | ${f3(d.rust[d.aantalSpans - 1]! - 15, 2)} | ${ev.rest.toExponential(1)} | ${uit.newton} |`);
      eis(ev.rest < 1e-7, `evenwicht rest ${ev.rest}`);
      eis(ev.kleinsteSpleet > -1e-8, `wanden door elkaar: ${ev.kleinsteSpleet}`);
      if (gaping > 0) eis(s0 <= vorige + 1e-9, `de spleet groeit bij aantrekken: ${vorige} -> ${s0}`);
      vorige = s0;
    }
  }
  if (gaping > 0) console.log(`De spleet bij de steek is dicht (< 0,01 mm) na ${eersteDicht < 0 ? 'meer dan ' + REIS : f3(eersteDicht, 2)} mm trekken.`);
  eis(mis === 0 || variant === 'los', `${mis} stappen zonder evenwicht`);
  if (mis) console.log(`Stappen zonder evenwicht: ${mis} van ${stappen + 1}.`);
  void door;
}

console.log('\n# 2. De gelegde steek: een gesloten lus die korter wordt (spandraad)');
for (const variant of ['vast', 'los'] as const) {
  const gaping = 2;
  const w = maakWeefsel(variant, gaping);
  const iX = w.knopen.length - 1;
  const boven0 = norm(sub(w.rust(0), w.rust(iX)));
  const d = new Spandraad(w, PAR, { gesloten: true, rustBoven: boven0 });
  console.log(`\n## Kussen '${variant}', gaping ${gaping} mm; de lus bovenlangs is in rust ${f3(boven0, 2)} mm`);
  console.log('| lus ingekort (mm) | spanning bovenlangs (N) | spanning in het kanaal (N, laagste – hoogste) | spleet bij de steek (mm) | spleet 4 mm ernaast (mm) | brug per gat (N) | boven de doorsnijgrens van ronde 7 (' + f3(OR.cutThroughForce, 1) + ' N)? | rest evenwicht |');
  console.log('| --- | --- | --- | --- | --- | --- | --- | --- |');
  let vorige = Infinity; let mis = 0;
  for (let k = 0; k <= 16; k++) {
    if (k > 0) d.rust[d.aantalSpans - 1] = d.rust[d.aantalSpans - 1]! - 0.25;
    // A few steps per shortening: the line of the thread over the surface follows the surface one step behind.
    let uit = d.stap(H);
    for (let q = 0; q < 5; q++) uit = d.stap(H);
    if (!uit.geconvergeerd) { mis++; continue; }
    const kr = d.krachten(d.U, d.rust);
    const a = w.antwoord(kr.F);
    const uAll = w.veld(kr.F, a.lamC);
    const s0 = spleet(w, uAll, 0);
    const Tk = uit.spans.slice(0, -1).map((s) => s.T);
    const brug = Math.max(d.brug(0, kr), d.brug(iX, kr));
    if (k % 2 === 0) {
      const ev = w.evenwicht(kr.F, a.lamC);
      console.log(`| ${f3(0.25 * k, 2)} | ${f3(uit.spans[d.aantalSpans - 1]!.T)} | ${f3(Math.min(...Tk))} – ${f3(Math.max(...Tk))} | ${f3(s0)} | ${f3(spleet(w, uAll, 4))} | ${f3(brug)} | ${brug > OR.cutThroughForce ? 'ja' : 'nee'} | ${ev.rest.toExponential(1)} |`);
      eis(ev.rest < 1e-7, `evenwicht rest ${ev.rest}`);
      eis(s0 <= vorige + 1e-9, `de spleet groeit bij inkorten: ${vorige} -> ${s0}`);
      vorige = s0;
    }
  }
  eis(mis === 0, `${mis} stappen zonder evenwicht`);
}

console.log('\n# 3. Hetzelfde aantrekken met het touw van deeltjes (vast kussen, gaping 2 mm), na 8 mm trekken');
console.log('| rekenwijze | spanning lange eind (N) | spleet bij de steek (mm) | spleet 4 mm ernaast (mm) | ms per stap |');
console.log('| --- | --- | --- | --- | --- |');
{
  const w = maakWeefsel('vast', 2);
  const iX = w.knopen.length - 1;
  const staart: V3 = [0, Math.sin(phi0), -Math.cos(phi0)];
  const { u } = trekRichting(90, 'naar');
  const A: V3 = add(w.rust(0), mul(staart, 10));
  const B0: V3 = add(w.rust(iX), mul(u, 15));
  const stappen = Math.round(REIS / (V * H));
  // The spandraad as the reference.
  const d = new Spandraad(w, PAR);
  d.eindA = { soort: 'hand', pos: A }; d.rust[0] = 10; d.rust[d.aantalSpans - 1] = 15;
  let t0 = performance.now();
  let ref = d.stap(H);
  for (let k = 0; k <= stappen; k++) { d.eindB = { soort: 'hand', pos: add(B0, mul(u, V * H * k)) }; ref = d.stap(H); }
  let ms = (performance.now() - t0) / (stappen + 2);
  const kr = d.krachten(d.U, d.rust);
  let uAll = w.veld(kr.F, w.antwoord(kr.F).lamC);
  console.log(`| C: spandraad | ${f3(ref.spans[d.aantalSpans - 1]!.T)} | ${f3(spleet(w, uAll, 0))} | ${f3(spleet(w, uAll, 4))} | ${f3(ms, 2)} |`);
  const INST: [string, boolean, number, number, number][] = [['B: touw zonder snelheid, 200 iteraties', false, 1e5, 1, 200], ['B: touw zonder snelheid, 2000 iteraties', false, 1e5, 1, 2000], ['A: XPBD-touw, massa × 1e5, 100 substappen', true, 1e5, 100, 1], ['A: XPBD-touw, echte massa, 100 substappen', true, 1, 100, 1]];
  for (const [naam, snel, schaal, sb, it] of INST) {
    const lijn: V3[] = [A, ...w.knopen.map((_, q) => w.rust(q)), B0];
    const t = new Touw(w, PAR, lijn, w.knopen.map((_, q) => q + 1), { afstand: 0.5, massa: DRAAD_MASSA, massaSchaal: schaal, substappen: sb, iteraties: it, snelheid: snel, demping: 5 });
    t.handA = A; t.handB = B0;
    let uit = t.stap(H);
    t0 = performance.now();
    for (let k = 0; k <= stappen; k++) { t.handB = add(B0, mul(u, V * H * k)); uit = t.stap(H); }
    ms = (performance.now() - t0) / (stappen + 1);
    uAll = w.veld(t.F, w.antwoord(t.F).lamC);
    console.log(`| ${naam} | ${f3(uit.Tgem)} | ${f3(spleet(w, uAll, 0))} | ${f3(spleet(w, uAll, 4))} | ${f3(ms, 2)} |`);
  }
}
console.log(fout ? `\n${fout} controle(s) gefaald` : '\nAlle controles geslaagd (de controles gaan over de spandraad; het touw wordt gemeten, niet geëist)');
process.exit(fout ? 1 : 0);
