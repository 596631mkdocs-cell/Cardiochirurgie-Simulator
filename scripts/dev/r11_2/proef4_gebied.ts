/**
 * Ronde 11.2, proef 4: waar blijft de getekende maas heel? De greep (zes koppelingen, lineair + draai per knoop) over
 * een rooster van kantelen, tillen en terugtrekken, ook buiten een nette scharnierbaan. Per variant: het deel van het
 * rooster met kleinste volume ≥ 0,2, en de slechtste cel.
 * Draai: npx vite-node scripts/dev/r11_2/proef4_gebied.ts [slap] [los] [dunlos]
 */
import { WondMaas } from './maas';
import { greepDoel, greepLambda, maakGreep, type V3 } from './greep';
import { WOND, f3, specT1, verplaatsing, type Koppeling } from './opzet';

const args = process.argv.slice(2);
const want = (n: string) => !args.length || args.includes(n);

function proef(naam: string, mesh: WondMaas) {
  const g = maakGreep(mesh, { x: 0, side: 'A', sigmaX: 1, bite: 2, depth: 2 });
  console.log(`\n## ${naam}`);
  console.log('| kantelen | til 0 | til 1 | til 2 | til 3 | til 4 | til 5 |   (per vak: kleinste volume bij terugtrekken −1 / 0 / 1 / 2 / 3 mm; kracht in N bij terug 1)');
  console.log('| --- | --- | --- | --- | --- | --- | --- |');
  let ok = 0;
  let all = 0;
  let worstOk = { vmax: 0, at: '' };
  for (const angle of [0, 30, 60, 90]) {
    const cells: string[] = [];
    for (const lift of [0, 1, 2, 3, 4, 5]) {
      const parts: string[] = [];
      let force = 0;
      for (const back of [-1, 0, 1, 2, 3]) {
        const w: V3 = [-(angle * Math.PI) / 180, 0, 0];
        const t: V3 = [0, lift, -back];
        const lam = greepLambda(g, greepDoel(t, w));
        const list: Koppeling[] = g.rows.map((row, q) => ({ row, target: 0, lam: lam[q] as number, active: true }));
        const x = mesh.warp(mesh.full(verplaatsing(mesh, list)));
        const v = mesh.volumes(x);
        all++;
        if (v.min >= 0.2) { ok++; if (v.max > worstOk.vmax) worstOk = { vmax: v.max, at: `${angle}°, til ${lift}, terug ${back}` }; }
        if (back === 1) force = Math.hypot(lam[0] as number, lam[1] as number, lam[2] as number);
        parts.push(v.min >= 0.2 ? f3(v.min, 2) : `**${f3(v.min, 2)}**`);
      }
      cells.push(`${parts.join(' / ')}; ${f3(force, 2)} N`);
    }
    console.log(`| ${angle}° | ${cells.join(' | ')} |`);
  }
  console.log(`- heel (kleinste volume ≥ 0,2) in ${ok} van ${all} standen; grootste cel binnen dat gebied ${f3(worstOk.vmax, 2)} × rust (${worstOk.at})`);
}

if (want('slap')) proef('Kussen 4 mm, onderste laag twintig keer slapper', new WondMaas(specT1({ cut: { ...WOND, depth: 4 }, layerE: [0.05, 1, 1] })));
if (want('los')) proef('Kussen 4 mm, bodem los over 6 mm aan elke kant', new WondMaas(specT1({ cut: { ...WOND, depth: 4 }, freeWidth: 6 })));
if (want('dunlos')) proef('Wand van 2 mm, bodem los over 6 mm aan elke kant', new WondMaas(specT1({ cut: { ...WOND, depth: 2 }, freeWidth: 6 }, [-2, -1, -0.5, 0])));
