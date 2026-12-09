/**
 * Ronde 12, proef 6: vooruitblik op 12.2. Kan dezelfde draad een worp en een knoop dragen, en een slechte knoop laten
 * slippen?
 *  1. Een worp herkennen: de hoek waarover het lange eind om de as van het instrument draait (aantal slagen en de
 *     draairichting), op gemaakte handbanen met ruis, bij 10 tot 120 beelden per seconde.
 *  2. De knoop als wrijvingselement op de gesloten lus van proef 4: de lus is aangetrokken tot de wond dicht is; de
 *     knoop houdt een spanning tot zijn houdkracht en laat daarboven draad door. De houdkrachten zijn verzonnen
 *     plaatshouders: de proef laat zien dat het mechanisme werkt, niet welke knoop wat houdt.
 *  3. Een knoop van deeltjes (XPBD): gaat een draad die een andere kruist er ongemerkt doorheen?
 * Draai: npx vite-node scripts/dev/r12/proef6_vooruitblik.ts
 */
import { Spandraad } from './spandraad';
import { DRAAD, PAR, maakWeefsel } from './opzet';
import { f3, norm, sub, type V3, type Weefsel } from './weefsel';

let fout = 0;
const eis = (ok: boolean, wat: string) => { if (!ok) { fout++; console.log(`  FOUT: ${wat}`); } };

// ---------------------------------------------------------------------------------------------------------------
// 1. Winding of the thread round the instrument.
/** Signed turns of a path round an axis through p with direction d (unit), and the closest it comes to the axis. */
function slagen(pad: V3[], p: V3, d: V3): { slagen: number; dichtst: number } {
  // Two unit vectors across the axis.
  const h: V3 = Math.abs(d[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const e1: V3 = [d[1] * h[2] - d[2] * h[1], d[2] * h[0] - d[0] * h[2], d[0] * h[1] - d[1] * h[0]];
  const n1 = norm(e1); e1[0] /= n1; e1[1] /= n1; e1[2] /= n1;
  const e2: V3 = [d[1] * e1[2] - d[2] * e1[1], d[2] * e1[0] - d[0] * e1[2], d[0] * e1[1] - d[1] * e1[0]];
  let hoek = 0; let vorige: number | null = null; let dichtst = Infinity;
  for (const q of pad) {
    const r = sub(q, p);
    const a = r[0] * e1[0] + r[1] * e1[1] + r[2] * e1[2]; const b = r[0] * e2[0] + r[1] * e2[1] + r[2] * e2[2];
    dichtst = Math.min(dichtst, Math.hypot(a, b));
    const th = Math.atan2(b, a);
    if (vorige !== null) { let dth = th - vorige; while (dth > Math.PI) dth -= 2 * Math.PI; while (dth < -Math.PI) dth += 2 * Math.PI; hoek += dth; }
    vorige = th;
  }
  // Positive: the way the made paths below turn for a positive number of turns ('rechtsom' in the tables).
  return { slagen: -hoek / (2 * Math.PI), dichtst };
}
// A fixed pseudo-random series, so that the proof replays exactly.
let zaad = 12345;
const ruis = () => { zaad = (zaad * 1664525 + 1013904223) % 4294967296; return zaad / 4294967296 - 0.5; };
function baan(slagenEcht: number, straal: number, duur: number, hz: number, ruisMm: number): V3[] {
  const n = Math.max(2, Math.round(duur * hz) + 1);
  const pad: V3[] = [];
  for (let i = 0; i < n; i++) {
    const f = i / (n - 1);
    const th = 2 * Math.PI * slagenEcht * f;
    pad.push([straal * Math.cos(th) + ruisMm * ruis(), 20 + 6 * f + ruisMm * ruis(), straal * Math.sin(th) + ruisMm * ruis()]);
  }
  return pad;
}
console.log('# 1. Een worp herkennen aan de draaiing om het instrument');
console.log('De as van het instrument staat recht boven het veld; de hand met het lange eind draait eromheen (straal, duur en ruis per rij).');
console.log('| gemaakte baan | beelden per s | punten per slag | gemeten slagen | herkend als | dichtst bij de as (mm) | klopt |');
console.log('| --- | --- | --- | --- | --- | --- | --- |');
const AS_P: V3 = [0, 20, 0]; const AS_D: V3 = [0, 1, 0];
const BANEN: [string, number, number, number, number][] = [
  ['één slag rechtsom, straal 6 mm, 0,6 s, ruis 1 mm', 1, 6, 0.6, 1],
  ['één slag linksom, straal 6 mm, 0,6 s, ruis 1 mm', -1, 6, 0.6, 1],
  ['twee slagen rechtsom (dubbele worp), 1,0 s, ruis 1 mm', 2, 6, 1.0, 1],
  ['driekwart slag (niet af), 0,5 s, ruis 1 mm', 0.75, 6, 0.5, 1],
  ['één slag, straal 2 mm, ruis 1 mm (krap om het instrument)', 1, 2, 0.6, 1],
  ['één snelle slag in 0,15 s, straal 6 mm, ruis 1 mm', 1, 6, 0.15, 1],
];
const noem = (s: number) => { const n = Math.floor(Math.abs(s) + 0.1); return n === 0 ? 'geen worp' : `${n === 1 ? 'enkele' : n === 2 ? 'dubbele' : n + '-voudige'} worp ${s > 0 ? 'rechtsom' : 'linksom'}`; };
for (const [naam, echt, straal, duur, rs] of BANEN) for (const hz of [120, 60, 30, 10]) {
  const pad = baan(echt, straal, duur, hz, rs);
  const m = slagen(pad, AS_P, AS_D);
  const perSlag = (pad.length - 1) / Math.abs(echt);
  const goed = noem(m.slagen) === noem(echt);
  console.log(`| ${naam} | ${hz} | ${f3(perSlag, 1)} | ${f3(m.slagen, 2)} | ${noem(m.slagen)} | ${f3(m.dichtst, 1)} | ${goed ? 'ja' : 'NEE'} |`);
  // Required where the path is sampled well and stays clear of the axis; the other rows show where it breaks.
  if (perSlag >= 8 && straal >= 6) eis(goed, `${naam} bij ${hz} Hz: ${m.slagen} slagen`);
}

// ---------------------------------------------------------------------------------------------------------------
// 2. The knot as a friction element on the closed loop.
const H = 1 / 120;
const spleet = (w: Weefsel, uAll: Float64Array, x: number) => w.gaping + w.opTop(uAll, x, 0, 'B')[2] - w.opTop(uAll, x, 0, 'A')[2];
console.log('\n# 2. De knoop als wrijvingselement (vast kussen, wond gaapt 2 mm)');
console.log('De lus wordt 3,5 mm ingekort (de wond is dan dicht), daarna laten de handen los en houdt alleen de knoop de lus.');
const KNOPEN: [string, number][] = [['enkele worp', 0.05], ['dubbele eerste worp', 0.2], ['twee gelijke worpen (oudewijvenknoop)', 0.15], ['twee tegengestelde worpen (platte knoop)', DRAAD.sterkte]];
for (const sleep of [PAR.sleep, 0.05]) {
  console.log(`\n## Sleep van de draad in het kanaal ${f3(sleep, 2)} N${sleep === PAR.sleep ? ' (de waarde van ronde 7)' : ' (lager, om het slippen te laten zien)'}`);
  console.log('| knoop (houdkracht: verzonnen plaatshouder) | houdkracht (N) | spanning in de lus bij loslaten (N) | draad door de knoop geslipt (mm) | spanning bovenlangs daarna (N) | hoogste spanning in het kanaal daarna (N) | spleet bij de steek daarna (mm) | uitkomst |');
  console.log('| --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const [naam, houd] of KNOPEN) {
    const w = maakWeefsel('vast', 2);
    const iX = w.knopen.length - 1;
    const boven0 = norm(sub(w.rust(0), w.rust(iX)));
    const d = new Spandraad(w, { ...PAR, sleep }, { gesloten: true, rustBoven: boven0 });
    const top = d.aantalSpans - 1;
    let uit = d.stap(H);
    for (let k = 1; k <= 14; k++) { d.rust[top] = d.rust[top]! - 0.25; for (let q = 0; q < 6; q++) uit = d.stap(H); }
    const Tvoor = uit.spans[top]!.T;
    // The knot lets thread through while the loop pulls harder than it holds.
    let geslipt = 0;
    for (let k = 0; k < 2000; k++) {
      for (let q = 0; q < 3; q++) uit = d.stap(H);
      const over = uit.spans[top]!.T - houd;
      if (over <= 1e-4) break;
      const stuk = Math.max(0.002, (over * d.rust[top]!) / PAR.EA);
      d.rust[top] = d.rust[top]! + stuk; geslipt += stuk;
    }
    const kr = d.krachten(d.U, d.rust);
    const uAll = w.veld(kr.F, w.antwoord(kr.F).lamC);
    const s0 = spleet(w, uAll, 0);
    const Tkanaal = Math.max(...uit.spans.slice(0, -1).map((sp) => sp.T));
    console.log(`| ${naam} | ${f3(houd, 2)} | ${f3(Tvoor)} | ${f3(geslipt, 2)} | ${f3(uit.spans[top]!.T)} | ${f3(Tkanaal)} | ${f3(s0, 2)} | ${geslipt === 0 ? 'houdt, wond blijft dicht' : s0 > 0.05 ? 'slipt, wond gaat weer open' : 'slipt, maar de draad blijft in het kanaal plakken: wond blijft dicht'} |`);
    eis(uit.geconvergeerd, `${naam}: geen evenwicht`);
    eis(uit.spans[top]!.T <= houd + 1e-3, `${naam}: de lus houdt ${uit.spans[top]!.T} N boven de houdkracht ${houd}`);
    if (houd >= Tvoor) eis(geslipt === 0 && s0 < 0.01, `${naam}: een knoop die genoeg houdt, laat de wond los`);
    else eis(geslipt > 0, `${naam}: een knoop die te weinig houdt, slipt niet`);
    if (sleep < 0.1 && houd < 0.1) eis(s0 > 0.05, `${naam}: bij lage sleep en een knoop die bijna niets houdt, blijft de wond dicht`);
  }
}

// ---------------------------------------------------------------------------------------------------------------
// 3. A knot of particles: does a strand that crosses another pass through unnoticed?
console.log('\n# 3. Een knoop van deeltjes: kruisen twee draden zonder dat het touw het merkt?');
console.log(`Twee strakke draden van ${f3(DRAAD.diameter, 4)} mm dik kruisen haaks; de ene beweegt door de plek van de andere. Het touw kijkt aan het eind van elke substap of ze elkaar raken (afstand kleiner dan de draaddikte). Het deel van 1000 beginstanden waarin de kruising in geen enkele substap gezien wordt:`);
console.log('| snelheid (mm/s) | verplaatsing per stap van 1/120 s (mm) | 1 substap | 4 substappen | 20 substappen | 100 substappen |');
console.log('| --- | --- | --- | --- | --- | --- |');
for (const v of [20, 100, 500]) {
  const cel: string[] = [];
  for (const sb of [1, 4, 20, 100]) {
    const stap = v / 120 / sb;
    let gemist = 0;
    for (let f = 0; f < 1000; f++) {
      // The moving strand goes from y = +1 to y = −1 mm; the other lies at y = 0. First sample at a phase f/1000 of a step.
      let gezien = false;
      for (let y = 1 - (f / 1000) * stap; y > -1; y -= stap) if (Math.abs(y) < DRAAD.diameter) { gezien = true; break; }
      if (!gezien) gemist++;
    }
    cel.push(`${f3(gemist / 10, 0)} %`);
  }
  console.log(`| ${v} | ${f3(v / 120, 2)} | ${cel.join(' | ')} |`);
}
const boog = Math.PI * DRAAD.diameter;
console.log(`\nEen halve slag van de draad om zichzelf is ${f3(boog, 2)} mm lang (π × de draaddikte); een stukje touw in proef 2 is 0,5 mm. Om die boog met zes stukjes te volgen moet een stukje ${f3(boog / 6, 3)} mm zijn: ${Math.round(150 / (boog / 6))} deeltjes voor 150 mm draad, tegen ${Math.round(150 / 0.5)} nu. (Rekensom, geen meting.)`);
console.log(fout ? `\n${fout} controle(s) gefaald` : '\nAlle controles geslaagd');
process.exit(fout ? 1 : 0);
