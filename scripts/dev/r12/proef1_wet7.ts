/**
 * Ronde 12, proef 1: de spandraad tegen de draadwet van ronde 7. Vrije staart, de draad wordt met een vaste snelheid
 * onder een hoek β met het steekkanaal doorgetrokken. Ronde 7 geeft dan: spanning = (sleep + snelheidsterm)·e^(µβ) en
 * de last op de weefselbrug |T_uit·u − T_in·t|. De spandraad moet dat teruggeven; het verschil is wat het meegevende
 * weefsel aan de hoek verandert.
 * Draai: npx vite-node scripts/dev/r12/proef1_wet7.ts
 */
import { Spandraad } from './spandraad';
import { OR, PAR, maakWeefsel, threadLoad, trekRichting } from './opzet';
import { add, f3, mul, norm, sub, type V3 } from './weefsel';

let fout = 0;
const eis = (ok: boolean, wat: string) => { if (!ok) { fout++; console.log(`  FOUT: ${wat}`); } };

for (const variant of ['vast', 'los'] as const) {
  const w = maakWeefsel(variant, 0);
  console.log(`\n## Kussen '${variant}'`);
  console.log('| β (°) | richting | snelheid (mm/s) | spanning ronde 7 (N) | spandraad (N) | verschil | brug ronde 7 (N) | spandraad (N) | verschil | β in de vervormde stand (°) | uitsteek getild (mm) | Newton per stap | niet geconvergeerd |');
  console.log('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  const GEVALLEN: [number, 'af' | 'naar' | 'langs'][] = [[0, 'af'], [30, 'af'], [45, 'af'], [45, 'naar'], [90, 'naar'], [115, 'naar'], [45, 'langs'], [90, 'langs']];
  for (const [beta, kant] of GEVALLEN) for (const v of [20, 100]) {
    const d = new Spandraad(w, PAR, { rustA: 200 });
    const { u } = trekRichting(beta, kant);
    const iX = d.pad.length - 2;
    const X0 = w.rust(d.pad[iX]!.k);
    const start: V3 = add(X0, mul(u, 15));
    d.eindB = { soort: 'hand', pos: start };
    d.rust[d.aantalSpans - 1] = norm(sub(start, X0));
    const H = 1 / 120;
    let newton = 0; let slecht = 0; let steps = 0;
    let uit = d.stap(H);
    for (let k = 1; k <= 60; k++) {
      d.eindB = { soort: 'hand', pos: add(start, mul(u, v * H * k)) };
      uit = d.stap(H);
      newton += uit.newton; steps++;
      if (!uit.geconvergeerd) slecht++;
    }
    const wet = threadLoad(OR, (beta * Math.PI) / 180, v);
    const kr = { spans: uit.spans };
    const T = uit.spans[d.aantalSpans - 1]!.T;
    const brug = d.brug(iX, kr);
    const fr = d.wrijving(iX, kr, uit.slip[iX]!, H);
    const lift = d.U[3 * d.pad[iX]!.k + 1]!;
    console.log(`| ${beta} | ${{ af: 'van de wond af', naar: 'naar de wond', langs: 'langs de wond' }[kant]} | ${v} | ${f3(wet.tension)} | ${f3(T)} | ${f3((100 * (T - wet.tension)) / wet.tension, 1)} % | ${f3(wet.bridge)} | ${f3(brug)} | ${wet.bridge > 1e-9 ? f3((100 * (brug - wet.bridge)) / wet.bridge, 1) + ' %' : '–'} | ${f3((fr.beta * 180) / Math.PI, 1)} | ${f3(lift, 2)} | ${f3(newton / steps, 1)} | ${slecht} |`);
    // Required on the firm pad, and on the loose pad at 20 mm/s. At 100 mm/s the loose pad is lifted 2 to 5 mm (more
    // than its own thickness allows the linear model to mean): there the count is a finding, not a requirement.
    if (variant === 'vast' || v === 20) eis(slecht === 0, `niet geconvergeerd: ${slecht} stappen`);
    // By construction: the drag of the track, each piece at the speed of its own node, times e^(µβ) at the bend of
    // the deformed state. (Only when the step was not cut up: then the slide per node is that of one step.)
    if (uit.delen === 1) {
      let Tin = 0;
      for (let j = 1; j < iX; j++) Tin += d.wrijving(j, kr, uit.slip[j]!, H).deelB * (PAR.sleep + (PAR.sleepSnelheid * Math.abs(uit.slip[j]!)) / H);
      const Tuit = Tin * Math.exp(PAR.muGat * fr.beta);
      eis(Math.abs(T - Tuit) < 1e-8, `spanning ${T} tegen de wet in de vervormde stand ${Tuit}`);
      const brugZelf = Math.sqrt(Tuit * Tuit + Tin * Tin - 2 * Tuit * Tin * Math.cos(fr.beta));
      eis(Math.abs(brug - brugZelf) < 1e-8, `brug ${brug} tegen de wet in de vervormde stand ${brugZelf}`);
    }
  }
}
console.log(fout ? `\n${fout} controle(s) gefaald` : '\nAlle controles geslaagd (stappen zonder evenwicht op het losse kussen bij 100 mm/s zijn gemeten, niet geëist)');
process.exit(fout ? 1 : 0);
