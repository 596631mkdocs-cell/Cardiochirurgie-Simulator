/**
 * Ronde 11.2, proef 1: de meting van de bouwer (een vlekje aan de wondrand optillen) op de maas zonder en met snede.
 * Draai: npx vite-node scripts/dev/r11_2/proef1_snede.ts
 */
import { WondMaas } from './maas';
import { KP, OR, WOND, f3, losOp, opOppervlak, specT1, verplaatsing, type Koppeling } from './opzet';

function proef(naam: string, mesh: WondMaas, deep: boolean) {
  console.log(`\n${naam}: ${mesh.n} knopen, ${mesh.nd} vrijheidsgraden, band ${mesh.bw}, ontbinden ${f3(mesh.factorMs, 0)} ms`);
  const p = mesh.patch(0, -0.6, OR.tentSigma, deep, KP.holdDepth);
  const rows = [0, 1, 2].map((comp) => mesh.row(p.nodes, p.wt, comp));
  console.log('| til (mm) | kleinste volume | kracht y (N) | kracht z (N) | oppervlak onder vlekje (mm) | overkant z=+0,6 (mm) |');
  console.log('| --- | --- | --- | --- | --- | --- |');
  for (const til of [0.5, 1, 2, 3]) {
    const list: Koppeling[] = rows.map((row, comp) => ({ row, target: comp === 1 ? til : comp === 2 ? -0.5 * til : 0 }));
    const lam = losOp(mesh, list);
    const u = mesh.full(verplaatsing(mesh, list));
    const v = mesh.volumes(mesh.positions(u));
    console.log(`| ${f3(til, 1)} | ${f3(v.min)} | ${f3(lam[1] as number, 2)} | ${f3(lam[2] as number, 2)} | ${f3(opOppervlak(mesh, u, 0, -0.6)[1], 2)} | ${f3(opOppervlak(mesh, u, 0, 0.6)[1], 2)} |`);
  }
}

const dicht = new WondMaas(specT1());
proef('Zonder snede, vlekje tot de houddiepte (zoals de bouwer)', dicht, true);
proef('Zonder snede, vlekje aan het oppervlak', dicht, false);
for (const depth of [2, 4]) {
  const m = new WondMaas(specT1({ cut: { ...WOND, depth } }));
  proef(`Snede ${depth} mm diep, vlekje tot de houddiepte`, m, true);
}
const los = new WondMaas(specT1({ cut: { ...WOND, depth: 4 }, layerE: [0.05, 1, 1] }));
proef('Snede 4 mm, onderlaag 20x slapper (E/20), vlekje tot de houddiepte', los, true);
const vrij = new WondMaas(specT1({ cut: { ...WOND, depth: 4 }, freeWidth: 6 }));
proef('Snede 4 mm, bodem los over 6 mm aan elke kant', vrij, true);
