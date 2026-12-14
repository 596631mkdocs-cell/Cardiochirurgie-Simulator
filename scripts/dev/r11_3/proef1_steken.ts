/**
 * Ronde 11.3, meting (geen productcode), proef 1: welke steek lekt. Elke steek gaat door de echte OK-fysica; de
 * drukproef is het model van `lek.ts` met de waarden van `opzet.ts` (alle placeholder).
 * Draai: npx vite-node scripts/dev/r11_3/proef1_steken.ts
 */
import { LEK, nl, proef, weefsel, type Opzet } from './opzet';
import { draadTrekken, goed, teruggetrokken, uitDeBoog } from './steken';

let failed = false;
const eis = (ok: boolean, text: string) => {
  if (!ok) failed = true;
  console.log(`  ${ok ? 'ok ' : 'FOUT'} ${text}`);
};

function toon(naam: string, o: Opzet) {
  const rows = proef(o);
  const kinds = o.sim.events.map((e) => e.kind).filter((k) => ['scheur', 'terug', 'fout', 'doorgesneden', 'draadbreuk', 'steek_klaar'].includes(k));
  console.log(`\n${naam}  [${o.spec.label}; naald ${nl(o.spec.wire, 3)} mm, draad ${nl(o.spec.suture, 3)} mm]  gebeurtenissen: ${kinds.join(', ') || '–'}`);
  const st = o.sim.stitches[0];
  if (st) console.log(`  insteekhoek ${nl(st.entryAngle, 0)}°: opening aan het oppervlak ${nl(o.spec.hole, 2)} × ${nl(o.spec.hole / Math.sin((st.entryAngle * Math.PI) / 180), 2)} mm (alleen getekend; telt niet in de drukproef)`);
  console.log('  gat  breedte  spleet  piek N  rek mm  rand/draad  D(p) mm  lekdruk mmHg  opening mm²  stroom ml/min  uitslag');
  rows.forEach(({ gat, uit }, i) => {
    console.log(`  ${String(i).padEnd(3)}  ${nl(gat.w, 3).padStart(7)}  ${nl(gat.spleet, 2).padStart(6)}  ${nl(gat.piek * o.p.tearForce, 2).padStart(6)}  ${nl(uit.rek, 3).padStart(6)}  ${(gat.draad > 0 ? nl(uit.pas, 2) : 'geen draad').padStart(10)}  ${nl(uit.dProef, 3).padStart(7)}  ${nl(uit.lekdruk, 0).padStart(12)}  ${nl(uit.opening, 4).padStart(11)}  ${nl(uit.stroom, 2).padStart(13)}  ${uit.klasse}`);
  });
  return rows.map((r) => r.uit);
}

const dicht = (u: { klasse: string }[]) => u.every((x) => x.klasse === 'dicht');
const lekt = (u: { klasse: string }[]) => u.some((x) => x.klasse === 'lekt');

const t = weefsel(goed().p);
console.log(`Waarden van de meting (placeholder): terugveer ${LEK.terugveer}, rekdrempel ${LEK.rekDrempel} × de scheurkracht (${nl(LEK.rekDrempel * t.tearForce, 2)} N), blijvend ${LEK.rekBlijvend}, proefdruk ${LEK.proefdruk} mmHg; weefsel E ${t.young} N/mm², ν ${t.nu}, k ${t.lateralK} N/mm, kanaal ${t.kanaal} mm.`);

eis(dicht(toon('A1 goede steek 5-0 rond', goed())), 'A1 dicht');
eis(dicht(toon('A2 goede steek 4-0 rond', goed('pp4_h17_rond'))), 'A2 dicht');
eis(dicht(toon('A3 goede steek 6-0 rond', goed('pp6_d13_rond'))), 'A3 dicht');
eis(lekt(toon('B1 goede beweging, 4-0 omgekeerd snijdend', goed('pp4_h17_snijdend'))), 'B1 lekt');
for (const d of [0.25, 0.5, 1, 2]) {
  const u = toon(`C zijwaarts ${nl(d, 2)} mm langs de wond, steek afgemaakt om het verschoven midden`, uitDeBoog([d, 0, 0], 'blijft'));
  if (d <= 0.25) eis(dicht(u), `C ${d} mm dicht`);
  if (d >= 1) eis(!dicht(u), `C ${d} mm niet dicht`);
}
eis(lekt(toon('C zijwaarts 3 mm (scheurt)', uitDeBoog([3, 0, 0], 'blijft'))), 'C 3 mm lekt');
eis(!dicht(toon('D1 zijwaarts 1 mm en terug, daarna langs de boog', uitDeBoog([1, 0, 0], 'terug'))), 'D1 niet dicht');
for (const d of [0.25, 0.5, 1]) {
  const u = toon(`E wrikken: ${nl(d, 2)} mm omhoog en terug, drie keer`, uitDeBoog([0, d, 0], 'terug', 3));
  if (d >= 1) eis(!dicht(u), `E ${d} mm niet dicht`);
}
toon('E wrikken: 1 mm naar de wond toe en terug, drie keer', uitDeBoog([0, 0, 1], 'terug', 3));
eis(!dicht(toon('F teruggetrokken door het insteekgat, steek 1,5 mm verder', teruggetrokken())), 'F niet dicht (gat zonder draad)');
toon('G1 draad met de hand doorgehaald langs het kanaal, 20 mm/s', draadTrekken([0, 1, 1], 20));
toon('G2 draad dwars doorgehaald (langs de wond), 20 mm/s', draadTrekken([1, 0.2, 0], 20));
toon('G3 draad dwars doorgehaald, 150 mm/s', draadTrekken([1, 0.2, 0], 150));
toon('G4 draad naar de wond toe doorgehaald, 150 mm/s', draadTrekken([0, 0.2, -1], 150));

if (failed) process.exit(1);
