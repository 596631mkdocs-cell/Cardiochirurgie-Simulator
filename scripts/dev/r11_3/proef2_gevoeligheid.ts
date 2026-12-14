/**
 * Ronde 11.3, meting (geen productcode), proef 2: gevoeligheid. Dezelfde steken als proef 1 (de fysica draait één keer
 * per steek), de drukproef met telkens één waarde anders. Daarna: hoeveel onrust van de hand een goede steek verdraagt.
 * Draai: npx vite-node scripts/dev/r11_3/proef2_gevoeligheid.ts
 */
import { gatUitslag, type LekWaarden, type Weefsel } from './lek';
import { gaten, LEK, nl, weefsel, type Opzet } from './opzet';
import { goed, onrust, teruggetrokken, uitDeBoog } from './steken';

const steken: [string, Opzet][] = [
  ['goed 5-0', goed()],
  ['snijdend 4-0', goed('pp4_h17_snijdend')],
  ['zij 0,25', uitDeBoog([0.25, 0, 0], 'blijft')],
  ['zij 0,5', uitDeBoog([0.5, 0, 0], 'blijft')],
  ['zij 1', uitDeBoog([1, 0, 0], 'blijft')],
  ['wrik 1', uitDeBoog([0, 1, 0], 'terug', 3)],
  ['terug', teruggetrokken()],
  ['scheur', uitDeBoog([3, 0, 0], 'blijft')],
];
const t0 = weefsel(steken[0]![1].p);

/** The worst hole of a stitch: its class and flow. */
function uitslag(o: Opzet, w: LekWaarden, t: Weefsel): string {
  let worst = { stroom: 0, klasse: 'dicht', lekdruk: Infinity };
  for (const g of gaten(o)) {
    const u = gatUitslag(g, t, w);
    if (u.opening > 0 && u.stroom >= worst.stroom) worst = u;
    else if (worst.klasse === 'dicht') worst = { ...worst, lekdruk: Math.min(worst.lekdruk, u.lekdruk) };
  }
  return worst.klasse === 'dicht' ? `dicht(${nl(worst.lekdruk, 0)})` : `${nl(worst.stroom, 2)}`;
}

function tabel(titel: string, waarden: number[], met: (x: number) => { w: LekWaarden; t: Weefsel }) {
  console.log(`\n${titel}   (per steek het ergste gat: "dicht(lekdruk mmHg)" of de stroom in ml/min)`);
  console.log(`  ${'waarde'.padEnd(8)}${steken.map(([n]) => n.padStart(14)).join('')}`);
  for (const x of waarden) {
    const { w, t } = met(x);
    console.log(`  ${nl(x, 3).padEnd(8)}${steken.map(([, o]) => uitslag(o, w, t).padStart(14)).join('')}`);
  }
}

tabel('Terugveer (blijvend deel van het naaldgat)', [0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.6], (x) => ({ w: { ...LEK, terugveer: x }, t: t0 }));
tabel('Rekdrempel (deel van de scheurkracht van 3,5 N)', [0, 0.05, 0.1, 0.15, 0.2, 0.3, 0.45], (x) => ({ w: { ...LEK, rekDrempel: x }, t: t0 }));
tabel('Blijvend deel van de rek', [0.1, 0.25, 0.5, 0.75, 1], (x) => ({ w: { ...LEK, rekBlijvend: x }, t: t0 }));
tabel('Proefdruk (mmHg)', [0, 10, 30, 60, 77, 100, 150], (x) => ({ w: { ...LEK, proefdruk: x }, t: t0 }));
tabel('Elasticiteitsmodulus van het kussen (N/mm²; register 0,01–0,5)', [0.01, 0.02, 0.05, 0.1, 0.5], (x) => ({ w: LEK, t: { ...t0, young: x } }));
tabel('Kanaallengte (mm)', [1, 2, 4, 8], (x) => ({ w: LEK, t: { ...t0, kanaal: x } }));

console.log('\nOnrust van de hand: het midden zwaait langs de wond terwijl de naald draait (zonder naaldvoerder)');
console.log('  amplitude mm   Hz   piek N (insteek, uitsteek)   uitslag');
for (const hz of [1, 3, 8]) {
  for (const amp of [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.75]) {
    const o = onrust(amp, hz);
    const g = gaten(o);
    console.log(`  ${nl(amp, 2).padStart(8)}   ${String(hz).padStart(4)}   ${g.map((x) => nl(x.piek * o.p.tearForce, 2)).join(', ').padEnd(26)}   ${o.sim.stitches.length ? uitslag(o, LEK, t0) : 'geen steek'}`);
  }
}
