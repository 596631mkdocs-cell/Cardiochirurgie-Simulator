/**
 * Ronde 12, proef 0: het weefsel zoals de draad het ziet, zonder draad. Per weefselvariant: de stijfheid onder een
 * draadknoop, wat het kost om de wondranden bij één steek naar elkaar te trekken, en of het antwoord van de
 * compliantie een evenwicht van de volle maas is (zoals N4 van 11.1).
 * Draai: npx vite-node scripts/dev/r12/proef0_weefsel.ts
 */
import { STEEK } from './opzet';
import { Weefsel, f3, type V3 } from './weefsel';

const DIM = 3;
let fout = 0;
const eis = (ok: boolean, wat: string) => { if (!ok) { fout++; console.log(`  FOUT: ${wat}`); } };

for (const variant of ['vast', 'los'] as const) {
  for (const gaping of [2, 0]) {
    const w = new Weefsel({ variant, gaping, steken: [STEEK] });
    const m = w.mesh;
    console.log(`\n## Kussen '${variant}', gaping ${f3(gaping, 1)} mm: ${m.n} knopen, ${m.nd} vrijheidsgraden, band ${m.bw}; ${w.knopen.length} draadknopen, ${w.nc} wandparen; start ${f3(w.startMs, 0)} ms (waarvan ontbinden ${f3(m.factorMs, 0)})`);
    if (gaping === 2) {
      console.log('| draadknoop | plek (x; y; z) | stijfheid omhoog (N/mm) | dwars op de wond (N/mm) | langs de wond (N/mm) |');
      console.log('| --- | --- | --- | --- | --- |');
      w.knopen.forEach((k, q) => {
        const stijf = (c: number) => 1 / w.S[(DIM * q + c) * w.n + DIM * q + c]!;
        console.log(`| ${k.naam} | ${k.P.map((v) => f3(v, 2)).join('; ')} | ${f3(stijf(1))} | ${f3(stijf(2))} | ${f3(stijf(0))} |`);
      });
    }
    // Both holes pulled towards the wound with the same force, at the surface: what closes, and where.
    console.log('| kracht per gat naar de wond (N) | gat schuift (mm, insteek / uitsteek) | spleet bij de steek aan het oppervlak (mm) | spleet 4 mm naast de steek (mm) | wandparen in contact | contactkracht (N) | rest evenwicht |');
    console.log('| --- | --- | --- | --- | --- | --- | --- |');
    const iE = 0; const iX = w.knopen.length - 1;
    for (const kracht of [0.25, 0.5, 1, 2, 3.5]) {
      const F = new Float64Array(w.n);
      F[DIM * iE + 2] = kracht; F[DIM * iX + 2] = -kracht;
      const a = w.antwoord(F);
      const uAll = w.veld(F, a.lamC);
      const spleet = (x: number) => w.gaping + w.opTop(uAll, x, 0, 'B')[2] - w.opTop(uAll, x, 0, 'A')[2];
      const ev = w.evenwicht(F, a.lamC);
      let contact = 0; for (const l of a.lamC) contact += l;
      console.log(`| ${f3(kracht, 2)} | ${f3(a.U[DIM * iE + 2]!)} / ${f3(a.U[DIM * iX + 2]!)} | ${f3(spleet(0))} | ${f3(spleet(4))} | ${a.actief.length} | ${f3(contact, 2)} | ${ev.rest.toExponential(1)} |`);
      eis(ev.rest < 1e-8, `evenwicht rest ${ev.rest}`);
      eis(ev.kleinsteSpleet > -1e-9, `wanden door elkaar: ${ev.kleinsteSpleet}`);
      // The compliance gives the same node displacement as the full field read back through the patch.
      const P: V3 = w.knopen[iE]!.P;
      const terug = w.vlek(P, 'A').reduce((s, [nd, wt]) => s + wt * uAll[DIM * nd + 2]!, 0);
      eis(Math.abs(terug - a.U[DIM * iE + 2]!) < 1e-10, `compliantie ${a.U[DIM * iE + 2]} tegen veld ${terug}`);
    }
  }
}
console.log(fout ? `\n${fout} controle(s) gefaald` : '\nAlle controles geslaagd');
process.exit(fout ? 1 : 0);
