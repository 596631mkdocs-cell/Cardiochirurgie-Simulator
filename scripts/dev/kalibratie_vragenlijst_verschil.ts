// Round 6b-A.4 (S9c): what changed between the questionnaires R6-1 and R6-2, generated from the files, with the
// unrounded prediction of registration v3 next to it. The table goes into docs/kalibratie/R6-vooraf-vastgelegd.md.
// Usage: npx vite-node scripts/dev/kalibratie_vragenlijst_verschil.ts
import { readFileSync } from 'node:fs';
import { KALIBRATIE_R6, KALIBRATIE_R6_2, verschillenVragenlijst, type Voorspelling } from '../../content/kalibratie';

const v3 = (JSON.parse(readFileSync('docs/kalibratie/R6-modelvoorspelling-v3.json', 'utf8')) as { voorspellingen: Voorspelling[] }).voorspellingen;
/** Why a question was dropped, where the plain reason is not the whole story (measured in round 6b-A.4). */
const VERVALLEN: Record<string, string> = {
  A8: 'gaat over noradrenaline, in V2 niet bepalend; reageert 11 % op `peri.vref_ml_kg`, dat A1, A4, A5 en A9 sterker dekken',
  B1: 'reageert 8 % op `bleed.med_max_ml_kg_h`, dat B2, B3 en B13 sterker dekken',
};
const nl = (x: number | null | undefined) => (x === null || x === undefined ? '–' : String(x).replace('.', ','));
const wat = (id: string, status: string): string => {
  const a = KALIBRATIE_R6.vragen.find((q) => q.id === id);
  const b = KALIBRATIE_R6_2.vragen.find((q) => q.id === id);
  if (status === 'vervallen') return VERVALLEN[id] ?? 'antwoord reageert op geen bepalende waarde';
  if (status === 'nieuw') return 'nieuwe vraag';
  if (status === 'gelijk' || !a || !b) return '–';
  const velden = (Object.keys(b) as (keyof typeof b)[]).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
  const extra = b.informeert.filter((e) => !a.informeert.includes(e));
  return velden.map((v) => (v === 'informeert' ? `informeert: + ${extra.map((e) => `\`${e}\``).join(', ')}` : v)).join('; ');
};
const rows = verschillenVragenlijst(KALIBRATIE_R6, KALIBRATIE_R6_2);
console.log('| Vraag | Doel | Status | Wat er veranderde | Voorspelling v3 (onafgerond) |');
console.log('| --- | --- | --- | --- | --- |');
for (const r of rows) console.log(`| ${r.id} | ${r.split} | ${r.status} | ${wat(r.id, r.status)} | ${r.status === 'vervallen' ? '–' : nl(v3.find((v) => v.id === r.id)?.waarde)} |`);
