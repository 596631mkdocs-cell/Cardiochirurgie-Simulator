/**
 * Ronde 12, proef 3: geeft dezelfde beweging dezelfde uitkomst bij elke beeldsnelheid, en bij elke stapgrootte?
 * De hand trekt de draad een halve seconde door, eerst recht (20 mm/s in het verlengde van het kanaal), dan in een
 * bocht (de trekrichting draait van 'van de wond af' naar 'over de wond'). De vaste stap van 11.1 (N1) verdeelt de
 * beelden in stappen van 1/120 s met de stand van hun eigen moment; een beeld met meer dan 12 stappen wordt afgekapt.
 * Per rekenwijze: de spanning aan de hand en de tilling van het uitsteekgat aan het eind, tegen 120 Hz.
 * Draai: npx vite-node scripts/dev/r12/proef3_beeldsnelheid.ts
 */
import { Spandraad } from './spandraad';
import { Touw } from './touw';
import { DRAAD_MASSA, PAR, REEKSEN, maakWeefsel, speelAf, trekLijn, trekRichting } from './opzet';
import { add, f3, lerp, mul, norm, sub, type V3 } from './weefsel';

const DUUR = 0.5;
const V = 20;
const TAIL = 30;
const w = maakWeefsel('vast', 0);
const iX = w.knopen.length - 1;
const X0 = w.rust(iX);
let fout = 0;
const eis = (ok: boolean, wat: string) => { if (!ok) { fout++; console.log(`  FOUT: ${wat}`); } };

/** Where the hand is at time t. 'recht': straight on; 'bocht': the direction turns by 90° towards the wound. */
function hand(baan: 'recht' | 'bocht', t: number): V3 {
  const draai = baan === 'bocht' ? (90 * t) / DUUR : 0;
  const { u } = draai > 0 ? trekRichting(draai, 'naar') : trekRichting(0, 'af');
  return add(X0, mul(u, 15 + V * t));
}

interface Draad { zet(p: V3): void; stap(h: number): void; T(): number; lift(): number; ok(): boolean }
function maak(soort: 'A' | 'B' | 'C', baan: 'recht' | 'bocht'): Draad {
  const start = hand(baan, 0);
  if (soort === 'C') {
    const d = new Spandraad(w, PAR, { rustA: TAIL });
    d.eindB = { soort: 'hand', pos: start };
    d.rust[d.aantalSpans - 1] = norm(sub(start, X0));
    let alles = true;
    return {
      zet: (p) => { d.eindB = { soort: 'hand', pos: p }; },
      stap: (h) => { if (!d.stap(h).geconvergeerd) alles = false; },
      T: () => d.laatste!.spans[d.aantalSpans - 1]!.T,
      lift: () => d.U[3 * iX + 1]!,
      ok: () => alles,
    };
  }
  const { u } = trekRichting(0, 'af');
  const { lijn, knoopIn } = trekLijn(w, u, 15, TAIL);
  const t = new Touw(w, PAR, lijn, knoopIn, soort === 'A'
    ? { afstand: 0.5, massa: DRAAD_MASSA, massaSchaal: 1e5, substappen: 100, iteraties: 1, snelheid: true, demping: 5 }
    : { afstand: 0.5, massa: DRAAD_MASSA, massaSchaal: 1e5, substappen: 1, iteraties: 200, snelheid: false, demping: 0 });
  t.handB = start;
  let T = 0;
  return { zet: (p) => { t.handB = p; }, stap: (h) => { T = t.stap(h).Tgem; }, T: () => T, lift: () => t.U[3 * iX + 1]!, ok: () => true };
}

function speel(soort: 'A' | 'B' | 'C', baan: 'recht' | 'bocht', dt: (i: number) => number, stapPerS: number, plafond: number) {
  const d = maak(soort, baan);
  let stappen = 0;
  const t0 = performance.now();
  speelAf(DUUR, dt, stapPerS, plafond, (alpha, ta, tb, h) => {
    d.zet(lerp(hand(baan, ta), hand(baan, tb), alpha));
    d.stap(h);
    stappen++;
  });
  return { T: d.T(), lift: d.lift(), stappen, ms: (performance.now() - t0) / stappen, ok: d.ok() };
}

const NAAM = { A: 'A: XPBD-touw (massa × 1e5, 100 substappen)', B: 'B: touw zonder snelheid (200 iteraties)', C: 'C: spandraad' };
for (const baan of ['recht', 'bocht'] as const) {
  console.log(`\n## Baan '${baan}': dezelfde beweging bij elke beeldsnelheid (stap 1/120 s, plafond 12)`);
  console.log('| rekenwijze | beelden | stappen | spanning aan de hand (N) | verschil met 120 Hz | uitsteek getild (mm) | verschil met 120 Hz (mm) |');
  console.log('| --- | --- | --- | --- | --- | --- | --- |');
  for (const soort of ['C', 'B', 'A'] as const) {
    const ref = speel(soort, baan, () => 1 / 120, 120, 12);
    for (const r of REEKSEN) {
      const u = speel(soort, baan, r.dt, 120, 12);
      console.log(`| ${NAAM[soort]} | ${r.naam} | ${u.stappen} | ${f3(u.T, 4)} | ${(u.T - ref.T).toExponential(1)} | ${f3(u.lift, 4)} | ${(u.lift - ref.lift).toExponential(1)} |`);
      if (soort === 'C') {
        eis(u.ok, `spandraad vond bij ${r.naam} niet in elke stap een evenwicht`);
        // Straight on, every tick has the same pose whatever the frames: the same answer to rounding.
        if (baan === 'recht') eis(Math.abs(u.T - ref.T) < 1e-7 && Math.abs(u.lift - ref.lift) < 1e-7, `spandraad bij ${r.naam}: ${u.T} tegen ${ref.T}`);
      }
    }
    // One frame of 250 ms in the middle: 30 ticks, cut off at 12 steps.
    const hik = speel(soort, baan, (i) => (i === 12 ? 0.25 : 1 / 120), 120, 12);
    console.log(`| ${NAAM[soort]} | 120 Hz met één beeld van 250 ms | ${hik.stappen} | ${f3(hik.T, 4)} | ${(hik.T - ref.T).toExponential(1)} | ${f3(hik.lift, 4)} | ${(hik.lift - ref.lift).toExponential(1)} |`);
    if (soort === 'C') eis(hik.ok, 'spandraad vond bij het lange beeld geen evenwicht');
  }
}
console.log('\n## Andere stapgrootte, rechte baan, 1000 beelden per seconde');
console.log('| rekenwijze | stappen per seconde | spanning aan de hand (N) | uitsteek getild (mm) | ms per stap | ms per seconde simulatie |');
console.log('| --- | --- | --- | --- | --- | --- |');
for (const soort of ['C', 'B', 'A'] as const) {
  const uit: number[] = [];
  for (const sps of [60, 120, 240, 1000]) {
    const u = speel(soort, 'recht', () => 1 / 1000, sps, 1000);
    uit.push(u.T);
    console.log(`| ${NAAM[soort]} | ${sps} | ${f3(u.T, 4)} | ${f3(u.lift, 4)} | ${f3(u.ms, 2)} | ${f3(u.ms * sps, 0)} |`);
  }
  if (soort === 'C') eis(Math.max(...uit) - Math.min(...uit) < 0.005, `spandraad hangt van de stapgrootte af: ${uit.join(' ')}`);
}
console.log(fout ? `\n${fout} controle(s) gefaald` : '\nAlle controles geslaagd (de controles gaan over de spandraad; het touw wordt gemeten, niet geëist)');
process.exit(fout ? 1 : 0);
