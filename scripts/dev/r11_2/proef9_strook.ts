/**
 * Ronde 11.2, proef 9: hoe klein mag de strook van de herbouw zijn? De herbouw in een strook rond de greep tegen de
 * herbouw op de hele maas: rekentijd en het grootste verschil in knoopplek, bij 60° en 90° langs de scharnierbaan.
 * Draai: npx vite-node scripts/dev/r11_2/proef9_strook.ts
 */
import { WondMaas, mul3, rotMat } from './maas';
import { greepDoel, greepLambda, maakGreep, type V3 } from './greep';
import { Herbouw } from './herbouw';
import { WOND, f3, specT1 } from './opzet';

const DIM = 3;
const m = new WondMaas(specT1({ cut: { ...WOND, depth: 4 }, freeWidth: 6 }));
const g = maakGreep(m, { x: 0, side: 'A', sigmaX: 1, bite: 2, depth: 2 });
const all = new Herbouw(m);
const kAll = all.kern(g.nodes, g.wt);
const uAll = new Float64Array(DIM * m.n);
const veld = (lam: number[]) => {
  uAll.fill(0);
  g.rows.forEach((r, q) => { const v = r.v as Float64Array; const l = lam[q] as number; for (let d = 0; d < m.nd; d++) { const o = DIM * (m.nodeOf[(d / DIM) | 0] as number) + (d % DIM); uAll[o] = (uAll[o] as number) + l * (v[d] as number); } });
};
console.log('Kussen 4 mm, bodem los over 6 mm; scharnier 3 mm');
console.log('| strook (|x| ≤ ; z van … tot …) | knopen | tetraëders | ms per herbouw | verschil met hele maas bij 60° (mm) | bij 90° (mm) | kleinste volume bij 90° |');
console.log('| --- | --- | --- | --- | --- | --- | --- |');
for (const [hx, z0, z1] of [[10.5, -7, 7], [10.5, -7, 1], [10.5, -9, 1], [8, -7, 7], [8, -7, 1], [6, -7, 1]] as const) {
  const rs = new Herbouw(m, (c) => Math.abs(c[0]) <= hx && c[2] >= z0 && c[2] <= z1);
  const kern = rs.kern(g.nodes, g.wt);
  const diffs: number[] = [];
  let ms = 0; let n = 0; let vmin = 0;
  for (const angle of [60, 90]) {
    const w: V3 = [-(angle * Math.PI) / 180, 0, 0];
    const r: V3 = [0, 0, 3];
    const Rr = mul3(rotMat(w), r);
    const t: V3 = [Rr[0] - r[0], Rr[1] - r[1], Rr[2] - r[2]];
    veld(greepLambda(g, greepDoel(t, w)));
    const at: V3 = [g.c[0] + t[0], g.c[1] + t[1], g.c[2] + t[2]];
    const ref = all.vorm(uAll, undefined, { kern: kAll, at });
    let x = ref;
    for (let q = 0; q < 100; q++) { const t0 = performance.now(); x = rs.vorm(uAll, undefined, { kern, at }); ms += performance.now() - t0; n++; }
    let d = 0;
    for (let a = 0; a < m.n; a++) d = Math.max(d, Math.hypot((x[DIM * a] as number) - (ref[DIM * a] as number), (x[DIM * a + 1] as number) - (ref[DIM * a + 1] as number), (x[DIM * a + 2] as number) - (ref[DIM * a + 2] as number)));
    diffs.push(d);
    vmin = m.volumes(x).min;
  }
  console.log(`| ${hx}; ${z0} … ${z1} | ${rs.ns} | ${rs.tetCount} | ${f3(ms / n, 2)} | ${f3(diffs[0] as number, 2)} | ${f3(diffs[1] as number, 2)} | ${f3(vmin, 2)} |`);
}
