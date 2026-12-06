/**
 * Ronde 11.2, proef 8: de maat van deze machine. Eén terugsubstitutie op de maas van 11.1 (zonder snede) en op de
 * maas met snede, zodat de tijden van proef 6 te vergelijken zijn met de meting van 11.1 (N8).
 * Draai: npx vite-node scripts/dev/r11_2/proef8_tijd.ts
 */
import { WondMaas } from './maas';
import { WOND, f3, specT1 } from './opzet';

for (const [naam, m] of [
  ['11.1 (zonder snede)', new WondMaas(specT1())],
  ['snede, bodem vast', new WondMaas(specT1({ cut: { ...WOND, depth: 4 } }))],
  ['snede, bodem los over 6 mm', new WondMaas(specT1({ cut: { ...WOND, depth: 4 }, freeWidth: 6 }))],
] as [string, WondMaas][]) {
  const v = new Float64Array(m.nd);
  const N = 200;
  let tb = 0; let tf = 0;
  for (let q = 0; q < N; q++) {
    for (let d = 0; d < m.nd; d++) v[d] = Math.sin(d + q);
    let t0 = performance.now();
    m.forward(v, v, 0);
    tf += performance.now() - t0;
    t0 = performance.now();
    m.backward(v);
    tb += performance.now() - t0;
  }
  console.log(`${naam}: ${m.nd} vrijheidsgraden, band ${m.bw}, ontbinden ${f3(m.factorMs, 0)} ms; voorwaarts ${f3(tf / N, 2)} ms, terug ${f3(tb / N, 2)} ms`);
}
