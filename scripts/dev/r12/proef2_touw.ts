/**
 * Ronde 12, proef 2: het touw van deeltjes (rekenwijze A met snelheid, B zonder) tegen de spandraad (C) en de draadwet
 * van ronde 7, op dezelfde trek: vrije staart, de draad in het verlengde van het steekkanaal doorgetrokken met
 * 20 mm/s, een halve seconde lang, op het vaste kussen. Daarna 100 stappen stilhouden en 100 stappen loslaten.
 * Per instelling: de spanning aan de hand, hoe ver het uitsteekgat getild is, de grootste rek van een stukje draad en
 * wat een stap kost. Een touw dat klopt, geeft de spanning van de wet (0,500 N) en de tilling van de spandraad.
 * Draai: npx vite-node scripts/dev/r12/proef2_touw.ts
 */
import { Spandraad } from './spandraad';
import { Touw } from './touw';
import { DRAAD_MASSA, OR, PAR, maakWeefsel, threadLoad, trekLijn, trekRichting } from './opzet';
import { add, f3, mul, norm, sub, type V3 } from './weefsel';

const H = 1 / 120;
const V = 20;
const STAPPEN = 60;
const TAIL = 30;
const w = maakWeefsel('vast', 0);
const { u } = trekRichting(0, 'af');
const iX = w.knopen.length - 1;
const wet = threadLoad(OR, 0, V).tension;
let fout = 0;
const eis = (ok: boolean, wat: string) => { if (!ok) { fout++; console.log(`  FOUT: ${wat}`); } };

// Reference: the spandraad on the same pull.
const d = new Spandraad(w, PAR, { rustA: TAIL });
const X0 = w.rust(iX);
const start: V3 = add(X0, mul(u, 15));
d.eindB = { soort: 'hand', pos: start };
d.rust[d.aantalSpans - 1] = norm(sub(start, X0));
d.stap(H);
let t0 = performance.now();
let ref = d.stap(H);
for (let k = 1; k <= STAPPEN; k++) { d.eindB = { soort: 'hand', pos: add(start, mul(u, V * H * k)) }; ref = d.stap(H); }
const msC = (performance.now() - t0) / STAPPEN;
const Tc = ref.spans[d.aantalSpans - 1]!.T;
const liftC = d.U[3 * iX + 1]!;
const doorC = d.rust[d.aantalSpans - 1]! - 15;
let houdC = ref;
for (let k = 0; k < 600; k++) houdC = d.stap(H);
const TcHoud = houdC.spans[d.aantalSpans - 1]!.T;
const TcHoud100 = TcHoud;
d.eindB = { soort: 'vrij' };
let losC = d.stap(H);
for (let k = 0; k < 20; k++) losC = d.stap(H);
const restC = Math.max(...losC.spans.map((s) => s.T));
const wetStil = threadLoad(OR, 0, 0).tension;
console.log(`Draadwet ronde 7: ${f3(wet)} N bij ${V} mm/s en ${f3(wetStil)} N bij stilstand. Spandraad (C): ${f3(Tc)} N, uitsteek getild ${f3(liftC)} mm, ${f3(doorC, 2)} mm draad door het uitsteekgat van de ${f3(V * H * STAPPEN, 1)} mm die de hand trok, ${f3(msC, 2)} ms per stap; na 5 s stilhouden ${f3(TcHoud)} N (het snelheidsdeel van de sleep valt weg en de draad kruipt terug tot wat de sleep bij stilstand houdt); na loslaten aan de hand 0 N, in het kanaal blijft hooguit ${f3(restC)} N staan en het uitsteekgat staat ${f3(d.U[3 * iX + 1]!)} mm van zijn rustplek.`);
eis(losC.geconvergeerd && houdC.geconvergeerd, 'spandraad: stilhouden of loslaten vond geen evenwicht');
eis(TcHoud100 <= Tc + 1e-9 && TcHoud100 >= wetStil * 0.95, `spandraad: spanning bij stilhouden ${TcHoud100} ligt niet tussen de sleep bij stilstand en de spanning bij trekken`);
eis(losC.spans[d.aantalSpans - 1]!.T === 0 && restC <= PAR.sleep / 2 + 1e-6, `spandraad: na loslaten blijft ${restC} N staan`);
eis(Math.abs(d.U[3 * iX + 1]!) < 0.05, 'spandraad: na loslaten staat het weefsel niet terug');

console.log('\n| rekenwijze | massa × | substappen × iteraties | spanning aan de hand (N) | t.o.v. de wet | spreiding laatste 20 stappen (N) | uitsteek getild (mm; C: ' + f3(liftC) + ') | draad door het uitsteekgat (mm; C: ' + f3(doorC, 2) + ') | grootste rek | na 100 stappen stilhouden (N) | na 100 stappen loslaten: spanning (N) / getild (mm) / bewegingsenergie (N·mm) | ms per stap | oordeel |');
console.log('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
type Inst = [naam: 'A' | 'B', schaal: number, sub: number, it: number];
const INST: Inst[] = [
  ['A', 1, 1, 1], ['A', 1, 20, 1], ['A', 1, 100, 1], ['A', 1e3, 20, 1], ['A', 1e3, 100, 1], ['A', 1e5, 1, 1], ['A', 1e5, 20, 1], ['A', 1e5, 100, 1], ['A', 1e5, 20, 10], ['A', 1e7, 20, 1],
  ['B', 1e3, 1, 20], ['B', 1e3, 1, 200], ['B', 1e5, 1, 1], ['B', 1e5, 1, 20], ['B', 1e5, 1, 200], ['B', 1e5, 1, 2000], ['B', 1e6, 1, 200], ['B', 1e6, 1, 2000],
];
for (const [naam, schaal, sb, it] of INST) {
  const { lijn, knoopIn, hand } = trekLijn(w, u, 15, TAIL);
  const t = new Touw(w, PAR, lijn, knoopIn, { afstand: 0.5, massa: DRAAD_MASSA, massaSchaal: schaal, substappen: sb, iteraties: it, snelheid: naam === 'A', demping: 5 });
  t.handB = hand;
  let uit = t.stap(H);
  const s0 = t.ogen[iX]!.s;
  const Ts: number[] = [];
  t0 = performance.now();
  for (let k = 1; k <= STAPPEN; k++) { t.handB = add(hand, mul(u, V * H * k)) as V3; uit = t.stap(H); Ts.push(uit.Tgem); }
  const ms = (performance.now() - t0) / STAPPEN;
  const last = Ts.slice(-20);
  const gem = last.reduce((a, b) => a + b, 0) / last.length;
  const spr = Math.sqrt(last.reduce((a, b) => a + (b - gem) * (b - gem), 0) / last.length);
  const lift = t.U[3 * iX + 1]!;
  const door = (s0 - t.ogen[iX]!.s) * t.l0;
  const rek = uit.rek;
  let houd = uit;
  for (let k = 0; k < 100; k++) houd = t.stap(H);
  t.handB = null;
  let los = houd;
  for (let k = 0; k < 100; k++) los = t.stap(H);
  const eindig = [gem, lift, rek, houd.Tgem, los.kinetisch].every(Number.isFinite);
  const afw = (gem - wet) / wet;
  const oordeel = !eindig || Math.abs(gem) > 10 * wet ? 'ontspoort'
    : spr > 0.5 * wet ? 'schokt'
    : Math.abs(afw) < 0.1 && Math.abs(lift - liftC) < 0.1 * Math.abs(liftC) + 0.02 ? 'klopt binnen 10 %'
    : gem < 0.1 * wet ? 'kracht komt niet aan' : 'kracht klopt niet';
  console.log(`| ${naam} | ${schaal.toExponential(0)} | ${sb} × ${it} | ${f3(gem)} | ${f3(100 * afw, 0)} % | ${f3(spr)} | ${f3(lift)} | ${f3(door, 2)} | ${f3(100 * rek, 1)} % | ${f3(houd.Tgem)} | ${f3(los.Tgem)} / ${f3(t.U[3 * iX + 1]!)} / ${los.kinetisch.toExponential(1)} | ${f3(ms, 2)} | ${oordeel} |`);
}
console.log(fout ? `\n${fout} controle(s) gefaald` : '\nAlle controles geslaagd (de controles gaan over de spandraad; het touw wordt gemeten, niet geëist)');
process.exit(fout ? 1 : 0);
