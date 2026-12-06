/**
 * Ronde 11.2, proef 3: de greep als zes koppelingen (gemiddelde verplaatsing en rotatie van een vlekje aan de rand),
 * de lineaire oplossing met de draai per knoop, langs een scharnierbaan. Per weefselvariant: tot welke hoek blijft de
 * getekende maas heel, wat kost het aan kracht en moment, hoe ver kantelt het oppervlak naast het pincet.
 * Draai: npx vite-node scripts/dev/r11_2/proef3_greep.ts [stijf] [slap] [los] [dun] [dunlos]
 */
import { WondMaas, mul3, rotMat } from './maas';
import { greepDoel, greepLambda, maakGreep, type V3 } from './greep';
import { WOND, f3, specT1, verplaatsing, type Koppeling } from './opzet';

const DIM = 3;
const args = process.argv.slice(2);
const want = (n: string) => !args.length || args.includes(n);

/** Tilt (degrees) of the warped surface about the wound direction at (x, z) of side A: from the nodes in front and behind. */
function kanteling(m: WondMaas, x: Float64Array, xi: number, z0: number, z1: number): number {
  const { xs, zs } = m.spec;
  const i = xs.reduce((b, q, n) => (Math.abs(q - xi) < Math.abs((xs[b] as number) - xi) ? n : b), 0);
  const k0 = zs.reduce((b, q, n) => (Math.abs(q - z0) < Math.abs((zs[b] as number) - z0) ? n : b), 0);
  const k1 = zs.reduce((b, q, n) => (Math.abs(q - z1) < Math.abs((zs[b] as number) - z1) ? n : b), 0);
  const a = m.nodeOn(i, m.ny, k0, 'A');
  const b = m.nodeOn(i, m.ny, k1, 'A');
  const dy = (x[DIM * b + 1] as number) - (x[DIM * a + 1] as number);
  const dz = (x[DIM * b + 2] as number) - (x[DIM * a + 2] as number);
  return (Math.atan2(dy, dz) * 180) / Math.PI;
}

function overlap(m: WondMaas, x: Float64Array): number {
  let worst = 0;
  for (let g = 0; g < m.n0; g++) { const a = m.copyA[g] as number; if (a >= 0) worst = Math.max(worst, (x[DIM * a + 2] as number) - (x[DIM * g + 2] as number)); }
  return worst;
}

function proef(naam: string, mesh: WondMaas, hinge: number) {
  const t0 = performance.now();
  const g = maakGreep(mesh, { x: 0, side: 'A', sigmaX: 1, bite: 2, depth: 2 });
  const tg = performance.now() - t0;
  const near = (t: number) => { const q = mesh.centre(t); return Math.abs(q[0]) <= 6 && q[2] >= -8 && q[2] <= 0; };
  console.log(`\n## ${naam}; scharnier ${hinge} mm achter de greep\n${mesh.n} knopen, band ${mesh.bw}, ontbinden ${f3(mesh.factorMs, 0)} ms; greep ${g.nodes.length} knopen rond (${g.c.map((v) => f3(v, 2)).join('; ')}), zes rijen in ${f3(tg, 0)} ms`);
  console.log('| kantelen pincet | til / terug (mm) | kleinste vol. | grootste vol. | volume bij de rand | omgeklapt | kracht (N) | moment (N·mm) | overlap wanden (mm) | kanteling rand bij het pincet / 2 mm ernaast / 4 mm ernaast |');
  console.log('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const angle of [15, 30, 45, 60, 75, 90]) {
    const w: V3 = [-(angle * Math.PI) / 180, 0, 0];
    // The grasp centre turns about a hinge line `hinge` mm behind it, at its own height.
    const r: V3 = [0, 0, hinge];
    const Rr = mul3(rotMat(w), r);
    const t: V3 = [Rr[0] - r[0], Rr[1] - r[1], Rr[2] - r[2]];
    const lam = greepLambda(g, greepDoel(t, w));
    const list: Koppeling[] = g.rows.map((row, q) => ({ row, target: 0, lam: lam[q] as number, active: true }));
    const uAll = mesh.full(verplaatsing(mesh, list));
    const x = mesh.warp(uAll);
    const v = mesh.volumes(x);
    const vn = mesh.volumes(x, near);
    const tilt = [0.5, 2.5, 4.5].map((xi) => f3(kanteling(mesh, x, xi, -2, 0), 0) + '°').join(' / ');
    console.log(`| ${angle}° | ${f3(t[1], 2)} / ${f3(-t[2], 2)} | ${f3(v.min)} | ${f3(v.max)} | ${f3(vn.total)} | ${v.flipped} | ${f3(Math.hypot(lam[0] as number, lam[1] as number, lam[2] as number), 2)} | ${f3(Math.hypot(lam[3] as number, lam[4] as number, lam[5] as number), 2)} | ${f3(overlap(mesh, x), 2)} | ${tilt} |`);
  }
}

const cut = { ...WOND, depth: 4 };
for (const hinge of [3, 5]) {
  if (want('stijf')) proef('Kussen van 11.1 met snede (bodem vast, één stijfheid)', new WondMaas(specT1({ cut })), hinge);
  if (want('slap')) proef('Onderste laag (2 mm) twintig keer slapper', new WondMaas(specT1({ cut, layerE: [0.05, 1, 1] })), hinge);
  if (want('los')) proef('Bodem los over 6 mm aan elke kant', new WondMaas(specT1({ cut, freeWidth: 6 })), hinge);
  if (want('dun')) proef('Vier lagen (−4, −2, −1, −0,5, 0), onder −2 twintig keer slapper', new WondMaas(specT1({ cut, layerE: [0.05, 1, 1, 1] }, [-4, -2, -1, -0.5, 0])), hinge);
  if (want('dunlos')) proef('Wand van 2 mm (−2, −1, −0,5, 0), bodem los over 6 mm aan elke kant', new WondMaas(specT1({ cut: { ...WOND, depth: 2 }, freeWidth: 6 }, [-2, -1, -0.5, 0])), hinge);
}
