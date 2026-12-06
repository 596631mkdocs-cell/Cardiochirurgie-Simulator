// Round 6b-A.4 (S9c), review R6b-A.4: what changed between two questionnaires (now R6-2 and R6-3), generated from the
// files, with the unrounded prediction of the registration in force (v4) next to it. The table goes into docs/kalibratie/R6-vooraf-vastgelegd.md.
// Usage: npx vite-node scripts/dev/kalibratie_vragenlijst_verschil.ts
import { readFileSync } from 'node:fs';
import { KALIBRATIE_R6, KALIBRATIE_R6_2, KALIBRATIE_R6_3, verschillenVragenlijst, type KalibratieVraag, type Voorspelling } from '../../content/kalibratie';

const v4 = (JSON.parse(readFileSync('docs/kalibratie/R6-modelvoorspelling-v4.json', 'utf8')) as { voorspellingen: Voorspelling[] }).voorspellingen;
/** Why a question was dropped, where the plain reason is not the whole story (none since the tegenlezing of 6b-A.4). */
const VERVALLEN: Record<string, string> = {};
const nl = (x: number | null | undefined) => (x === null || x === undefined ? '–' : String(x).replace('.', ','));
const veranderd = (a: KalibratieVraag, b: KalibratieVraag): string => {
  const velden = (Object.keys(b) as (keyof typeof b)[]).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
  const extra = b.informeert.filter((e) => !a.informeert.includes(e));
  return velden.map((v) => (v === 'informeert' ? `informeert: + ${extra.map((e) => `\`${e}\``).join(', ')}` : v)).join('; ');
};
const wat = (id: string, status: string): string => {
  const a = KALIBRATIE_R6_2.vragen.find((q) => q.id === id);
  const b = KALIBRATIE_R6_3.vragen.find((q) => q.id === id);
  if (status === 'vervallen') return VERVALLEN[id] ?? 'antwoord reageert op geen bepalende waarde';
  if (status === 'nieuw') {
    // A question of R6-1 that comes back (review R6b-A.4 B5: it responds through begint na or maximaal na).
    const r1 = KALIBRATIE_R6.vragen.find((q) => q.id === id);
    if (r1 && b) return `terug uit R6-1${veranderd(r1, b) ? `; ${veranderd(r1, b)}` : ''}`;
    return 'nieuwe vraag';
  }
  if (status === 'gelijk' || !a || !b) return '–';
  return veranderd(a, b);
};
const rows = verschillenVragenlijst(KALIBRATIE_R6_2, KALIBRATIE_R6_3);
console.log('| Vraag | Doel | Status | Wat er veranderde | Voorspelling v4 (onafgerond) |');
console.log('| --- | --- | --- | --- | --- |');
for (const r of rows) console.log(`| ${r.id} | ${r.split} | ${r.status} | ${wat(r.id, r.status)} | ${r.status === 'vervallen' ? '–' : nl(v4.find((v) => v.id === r.id)?.waarde)} |`);
