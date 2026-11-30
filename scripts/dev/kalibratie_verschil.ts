// Review R6b-A.2 (B6): the differences between two registrations of the model prediction, generated from the files:
// every question that differs, unrounded, with its purpose (calibration or test) and the rounded difference apart.
// Usage: npx vite-node scripts/dev/kalibratie_verschil.ts [oud.json] [nieuw.json]
import { readFileSync } from 'node:fs';
import { KALIBRATIE_R6, verschillen, type Voorspelling } from '../../content/kalibratie';

const [oudPad = 'docs/kalibratie/R6-modelvoorspelling.json', nieuwPad = 'docs/kalibratie/R6-modelvoorspelling-v2.json'] = process.argv.slice(2);
const load = (p: string) => (JSON.parse(readFileSync(p, 'utf8')) as { voorspellingen: Voorspelling[] }).voorspellingen;
const d = verschillen(load(oudPad), load(nieuwPad));
const eenheid = (id: string) => KALIBRATIE_R6.vragen.find((q) => q.id === id)?.eenheid ?? '';
const nl = (x: number | null, digits?: number) => (x === null ? '–' : (digits === undefined ? String(x) : x.toFixed(digits)).replace('.', ','));
const sig = (x: number) => { const a = Math.abs(x); const digits = a >= 0.1 ? 2 : a >= 0.001 ? 4 : 8; return `${x > 0 ? '+' : x < 0 ? '−' : '±'}${nl(Math.abs(x), digits)}`; };
console.log(`${d.length} van de ${KALIBRATIE_R6.vragen.length} vragen verschillen (${d.filter((x) => x.split === 'toets').length} toetsvragen).\n`);
console.log('| Vraag | Doel | Eerste vastlegging (onafgerond) | v2 (onafgerond) | Verschil (afgerond) | Ook veranderd |');
console.log('| --- | --- | --- | --- | --- | --- |');
for (const x of d) {
  const delta = x.oud.waarde !== null && x.nieuw.waarde !== null ? `${sig(x.nieuw.waarde - x.oud.waarde)} ${eenheid(x.id)}` : '–';
  const ook = x.velden.filter((v) => v !== 'waarde').map((v) => `${v}: ${nl(x.oud[v] as number | null, 2)} → ${nl(x.nieuw[v] as number | null, 2)}`).join('; ') || '–';
  console.log(`| ${x.id} | ${x.split} | ${nl(x.oud.waarde)} | ${nl(x.nieuw.waarde)} | ${delta} | ${ook} |`);
}
