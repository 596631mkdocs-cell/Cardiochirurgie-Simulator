// Ronde 7 eigen controle: hoe gedraagt één steek zich bij verschillende houdingen en bewegingen?
import { OrSim, needlePoint, surfaceAngle, needleTangent, type Vec3 } from '../../apps/web/src/ok/sim';
import { orParams } from '../../apps/web/src/ok/params';

const P = { ...orParams(), noiseFloorS: 0.2, t1Stitches: 1 };
const F = (x: number | null | undefined, d = 2) => (x === null || x === undefined ? '–' : x.toFixed(d));
const ready = () => { const s = new OrSim(P, 'T1'); for (let i = 0; i < 30; i++) s.update(1 / 60, [0, 9, 6], 270); return s; };
const rot = (s: OrSim, c: Vec3, a: number, b: number, n = 300, tr: Vec3 = [0, 0, 0]) => {
  for (let i = 0; i <= n; i++) { const f = i / n; s.update(1 / 60, [c[0] + tr[0] * f, c[1] + tr[1] * f, c[2] + tr[2] * f], a + (b - a) * f); }
};

console.log('1) Draaien om een vast centrum op hoogte cy boven het oppervlak (R = 4 mm), 170° → 400°');
console.log('cy | contacthoek | geprikt | indrukking | prikkracht | diepte | uitsteek | optillen-kracht | fout | glijdt | piek N | scheur');
for (const cy of [-1, 0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5]) {
  const s = ready();
  rot(s, [0, cy, 0], 170, 400);
  const st = s.current ?? s.stitches[0] ?? null;
  const contact = cy < 4 ? 90 - (Math.asin(Math.max(-1, Math.min(1, cy / 4))) * 180) / Math.PI : null;
  console.log(`${cy} | ${F(contact, 0)}° | ${st?.punctureForce != null ? 'ja' : st ? 'gat' : 'nee'} | ${F(st?.punctureDepth)} | ${F(st?.punctureForce)} | ${F(st?.depth)} | ${st?.exit ? 'ja' : 'nee'} | ${F(st?.exitForce)} | ${st?.fault ?? '-'} | ${s.skids} | ${F(s.peakForce)} | ${s.tears} | fase ${s.phase}`);
}

console.log('\n2) Desktopgreep: naald op 200° recht omlaag tot hij prikt (S-toets), dan draaien om dat centrum');
{
  const s = ready();
  const z = -3.5 - 4 * Math.cos((200 * Math.PI) / 180);
  let cy = 3; while (!s.inTissue && cy > -2) { cy -= 0.25; s.update(0.1, [0, cy, z], 200); }
  const st = s.current!;
  console.log(`geprikt bij centrumhoogte ${cy}: indrukking ${F(st.punctureDepth)} mm, ${F(st.punctureForce)} N, hoek ${F(st.entryAngle, 0)}°`);
  let peak = 0; for (let i = 0; i <= 300; i++) { s.update(1 / 60, [0, cy, z], 200 + (200 * i) / 300); peak = Math.max(peak, s.force.tissue); }
  console.log(`na draaien: fase ${s.phase}, uitsteek ${st.exit ? st.exit.map((v) => v.toFixed(1)).join('/') : '-'}, grootste zijwaartse belasting ${F(peak)} N, scheuren ${s.tears}, fout ${st.fault ?? '-'}`);
}

console.log('\n3) Draaien met een trillende hand: ± w mm zijwaarts (x) tijdens de steek');
for (const w of [0.25, 0.5, 1, 2, 3]) {
  const s = ready();
  for (let i = 0; i <= 300; i++) s.update(1 / 60, [w * Math.sin(i / 7), 1, 0], 185 + (175 * i) / 300);
  console.log(`± ${w} mm: piek ${F(s.peakForce)} N, scheuren ${s.tears}, fase ${s.phase}`);
}

console.log('\n4) Schuiven in plaats van draaien: draaien en tegelijk het centrum d mm naar de overkant (z)');
for (const d of [0.5, 1, 2, 4, 8]) {
  const s = ready();
  rot(s, [0, 1, 0], 185, 360, 300, [0, 0, d]);
  console.log(`d = ${d} mm: piek ${F(s.peakForce)} N, scheuren ${s.tears}, uitsteek ${s.current?.exit ? 'ja' : 'nee'}`);
}

console.log('\n5) Doortrekken: naald eruit gedraaid, dan 25 mm trekken in een richting en met een snelheid');
const pullTest = (dir: Vec3, v: number) => {
  const s = ready();
  rot(s, [0, 1, 0], 185, 360); rot(s, [0, 1, 0], 360, 490, 200);
  const n = Math.hypot(...dir); const u = dir.map((x) => x / n) as Vec3;
  const c0 = [...s.c] as Vec3; const dt = 1 / 240; const steps = Math.ceil(25 / (v * dt));
  for (let i = 1; i <= steps; i++) { const f = (25 * i) / steps; s.update(dt, [c0[0] + u[0] * f, c0[1] + u[1] * f, c0[2] + u[2] * f], s.theta); }
  return `piek ${F(s.peakForce)} N, doorgesneden ${s.cutThroughs}, steek ${s.stitches.length ? 'telt' : 'verloren'}${s.stitches[0]?.exit ? `, uitsteek op ${F(s.stitches[0].exit[2], 1)} mm` : ''}`;
};
for (const [name, dir] of [['langs het kanaal', [0, 0.968, 0.25]], ['recht omhoog', [0, 1, 0]], ['schuin over de wond', [0, 0.5, -1]], ['plat over de wond', [0, 0, -1]], ['plat van de wond af', [0, 0, 1]], ['langs de wond (x)', [1, 0.3, 0]]] as [string, Vec3][]) {
  console.log(`${name}: 20 mm/s ${pullTest(dir, 20)} | 100 mm/s ${pullTest(dir, 100)} | 300 mm/s ${pullTest(dir, 300)}`);
}
