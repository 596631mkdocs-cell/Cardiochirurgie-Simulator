/**
 * Ronde 11.2, proef 5: dezelfde greep (zes koppelingen) en dezelfde lineaire oplossing, maar de vorm herbouwd uit
 * rotatie en rek (herbouw.ts) in plaats van per knoop gedraaid. Langs de scharnierbaan en over het rooster van proef 4.
 * Draai: npx vite-node scripts/dev/r11_2/proef5_herbouw.ts [slap] [los] [dunlos] [stijf]
 */
import { WondMaas, mul3, rotMat } from './maas';
import { greepDoel, greepLambda, maakGreep, type V3 } from './greep';
import { Herbouw } from './herbouw';
import { WOND, f3, specT1, verplaatsing, type Koppeling } from './opzet';

const DIM = 3;
const args = process.argv.slice(2);
const want = (n: string) => !args.length || args.includes(n);

function kanteling(m: WondMaas, x: Float64Array, xi: number, z0: number, z1: number): number {
  const { xs, zs } = m.spec;
  const near = (arr: number[], v: number) => arr.reduce((b, q, n) => (Math.abs(q - v) < Math.abs((arr[b] as number) - v) ? n : b), 0);
  const a = m.nodeOn(near(xs, xi), m.ny, near(zs, z0), 'A');
  const b = m.nodeOn(near(xs, xi), m.ny, near(zs, z1), 'A');
  return (Math.atan2((x[DIM * b + 1] as number) - (x[DIM * a + 1] as number), (x[DIM * b + 2] as number) - (x[DIM * a + 2] as number)) * 180) / Math.PI;
}

function overlap(m: WondMaas, x: Float64Array): number {
  let worst = 0;
  for (let g = 0; g < m.n0; g++) { const a = m.copyA[g] as number; if (a >= 0) worst = Math.max(worst, (x[DIM * a + 2] as number) - (x[DIM * g + 2] as number)); }
  return worst;
}

function proef(naam: string, mesh: WondMaas) {
  const g = maakGreep(mesh, { x: 0, side: 'A', sigmaX: 1, bite: 2, depth: 2 });
  const t0 = performance.now();
  const rs = new Herbouw(mesh);
  const tStart = performance.now() - t0;
  const kern = rs.kern(g.nodes, g.wt);
  const near = (t: number) => { const q = mesh.centre(t); return Math.abs(q[0]) <= 6 && q[2] >= -8 && q[2] <= 0; };
  const state = (angle: number, t: V3) => {
    const w: V3 = [-(angle * Math.PI) / 180, 0, 0];
    const lam = greepLambda(g, greepDoel(t, w));
    const list: Koppeling[] = g.rows.map((row, q) => ({ row, target: 0, lam: lam[q] as number, active: true }));
    const uAll = mesh.full(verplaatsing(mesh, list));
    const at: V3 = [g.c[0] + t[0], g.c[1] + t[1], g.c[2] + t[2]];
    return { lam, uAll, x: rs.vorm(uAll, undefined, { kern, at }) };
  };
  console.log(`\n## ${naam}\nherbouw: ${rs.ns} knopen, band ${rs.bw}, ontbinden ${f3(tStart, 0)} ms`);
  for (const hinge of [3, 5]) {
    console.log(`\nScharnier ${hinge} mm achter de greep`);
    console.log('| kantelen pincet | til / terug (mm) | kleinste vol. | grootste vol. | volume bij de rand | omgeklapt | kracht (N) | moment (N·mm) | overlap wanden (mm) | kanteling rand bij het pincet / 2 mm / 4 mm ernaast |');
    console.log('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
    for (const angle of [15, 30, 45, 60, 75, 90]) {
      const w: V3 = [-(angle * Math.PI) / 180, 0, 0];
      const r: V3 = [0, 0, hinge];
      const Rr = mul3(rotMat(w), r);
      const t: V3 = [Rr[0] - r[0], Rr[1] - r[1], Rr[2] - r[2]];
      const { lam, x } = state(angle, t);
      const v = mesh.volumes(x);
      const vn = mesh.volumes(x, near);
      const tilt = [0.5, 2.5, 4.5].map((xi) => f3(kanteling(mesh, x, xi, -2, 0), 0) + '°').join(' / ');
      console.log(`| ${angle}° | ${f3(t[1], 2)} / ${f3(-t[2], 2)} | ${f3(v.min)} | ${f3(v.max)} | ${f3(vn.total)} | ${v.flipped} | ${f3(Math.hypot(lam[0] as number, lam[1] as number, lam[2] as number), 2)} | ${f3(Math.hypot(lam[3] as number, lam[4] as number, lam[5] as number), 2)} | ${f3(overlap(mesh, x), 2)} | ${tilt} |`);
    }
  }
  console.log('\nRooster (kleinste volume bij terugtrekken −1 / 0 / 1 / 2 / 3 mm)');
  console.log('| kantelen | til 0 | til 1 | til 2 | til 3 | til 4 | til 5 |');
  console.log('| --- | --- | --- | --- | --- | --- | --- |');
  let ok = 0; let all = 0; let vmax = 0; let where = '';
  let ms = 0; let n = 0;
  for (const angle of [0, 30, 60, 90]) {
    const cells: string[] = [];
    for (const lift of [0, 1, 2, 3, 4, 5]) {
      const parts: string[] = [];
      for (const back of [-1, 0, 1, 2, 3]) {
        const s = state(angle, [0, lift, -back]);
        const tt = performance.now();
        rs.vorm(s.uAll);
        ms += performance.now() - tt; n++;
        const v = mesh.volumes(s.x);
        all++;
        if (v.min >= 0.2) { ok++; if (v.max > vmax) { vmax = v.max; where = `${angle}°, til ${lift}, terug ${back}`; } }
        parts.push(v.min >= 0.2 ? f3(v.min, 2) : `**${f3(v.min, 2)}**`);
      }
      cells.push(parts.join(' / '));
    }
    console.log(`| ${angle}° | ${cells.join(' | ')} |`);
  }
  console.log(`- heel (kleinste volume ≥ 0,2) in ${ok} van ${all} standen; grootste cel binnen dat gebied ${f3(vmax, 2)} × rust (${where}); herbouwen kost ${f3(ms / n, 2)} ms per keer (hele maas, ${rs.tetCount} tetraëders)`);
}

if (want('stijf')) proef('Kussen van 11.1 met snede (bodem vast, één stijfheid)', new WondMaas(specT1({ cut: { ...WOND, depth: 4 } })));
if (want('slap')) proef('Kussen 4 mm, onderste laag twintig keer slapper', new WondMaas(specT1({ cut: { ...WOND, depth: 4 }, layerE: [0.05, 1, 1] })));
if (want('los')) proef('Kussen 4 mm, bodem los over 6 mm aan elke kant', new WondMaas(specT1({ cut: { ...WOND, depth: 4 }, freeWidth: 6 })));
if (want('dunlos')) proef('Wand van 2 mm, bodem los over 6 mm aan elke kant', new WondMaas(specT1({ cut: { ...WOND, depth: 2 }, freeWidth: 6 }, [-2, -1, -0.5, 0])));
