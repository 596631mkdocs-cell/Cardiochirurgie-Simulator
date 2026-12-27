// Review R15.2a (issue #113), B1–B4: replays the reviewer's probes on the current code and prints what happens.
//   npx vite-node scripts/dev/r15-2a-review.ts
import { Dienst, dienstFouten, type DienstPreset } from '../../packages/scenario/src/index';
import { DIENSTEN } from '../../content/index';
import { DIENST_CONTEXT as ctx, startDienst } from '../../apps/web/src/sim/dienst';

const D2 = DIENSTEN.find((d) => d.id === 'D2') as DienstPreset;
const kopie = () => structuredClone(D2);
const tot = (d: Dienst, k: number, plan: Record<number, () => void> = {}) => {
  while (d.status === 'loopt' && d.stapIndex < k) {
    plan[d.stapIndex]?.();
    d.stap();
  }
};
const tel = (d: Dienst, type: 'opnemen' | 'ophangen', id: string) => d.handel({ taak: 'telefoon', actie: { type, id } });

console.log('B1');
{
  const d = new Dienst(D2, ctx);
  tot(d, 1327, { 300: () => d.kies('mdo') });
  console.log('  1327 nieuw:', d.nieuw().map((x) => `${x.id}:${x.soort}@${x.stap}${x.telefoon ? `(${x.telefoon})` : ''}`).join(' '));
  console.log('  gaat over:', d.telefoon.gesprekken.filter((g) => g.status === 'gaat over').map((g) => `${g.id} item ${g.item} tot ${g.deadlineStap}`).join(', '));
  console.log('  laatste vier:', d.nieuw().slice(-4).map((x) => x.id).join(' '));
}
console.log('B2');
for (const k of [479, 480, 481]) {
  const d = new Dienst(D2, ctx);
  tot(d, 550, { 300: () => d.kies('mdo'), 479: () => { tel(d, 'opnemen', 'esc-3'); if (k === 479) tel(d, 'ophangen', 'esc-3'); }, ...(k === 479 ? {} : { [k]: () => tel(d, 'ophangen', 'esc-3') }) });
  const x = d.wachtrij.find((y) => y.telefoon === 'esc-3');
  const g = d.telefoon.gesprek('esc-3');
  console.log(`  ophangen ${k}: status ${g?.status}, opgenomen ${g?.opgenomen}, deadline ${g?.deadlineStap}, gevolg ${x?.gevolg}:`, d.wachtrij.filter((y) => y.bron === x?.id).map((y) => `@${y.stap} ${y.tekst}`).join(' | ') || 'geen');
}
console.log('B3');
for (const [begin, duur, dienst] of [[480, 45, 525], [480, 45, 526], [479.5, 45, 525], [479.5, 45, 526], [480.5, 45, 526], [480.5, 45, 527], [480, 44.5, 525], [480, 45, 525.5], [480.2, 44.2, 526], [480.2, 44.2, 527]] as const) {
  const p = kopie();
  p.telefoons = [{ ...(p.telefoons.find((t) => t.id === 'seh')!), begin_s: begin, duur_s: duur }];
  p.duur_s = dienst;
  const f = dienstFouten(p, ctx).map((x) => x.veld).join(',');
  let uit = '';
  if (!f) {
    const d = new Dienst(p, ctx);
    const g = d.telefoon.gesprek('seh')!;
    let ok: number | null = null;
    while (d.status === 'loopt') {
      if (g.status === 'gaat over') tel(d, 'opnemen', 'seh');
      if (ok === null && d.handel({ taak: 'telefoon', actie: { type: 'antwoord', id: 'seh', keuze: 'komen' } })) ok = d.stapIndex;
      d.stap();
    }
    uit = `start; opgenomen ${g.opgenomen}, eerste antwoord ${ok}, einde ${d.log.eind_stap}`;
  }
  console.log(`  begin ${begin} duur ${duur} dienst ${dienst}: ${f || uit}`);
}
console.log('B4');
{
  const t = kopie().telefoons;
  t[0]!.begin_s = 0;
  const d = startDienst('D2', { telefoons: t });
  const g = d.telefoon.gesprek('seh')!;
  const toon = (w: string) => console.log(`  ${w}: stap ${d.stapIndex}, stil [${d.stilOm}], SEH ${g.status}, items ${d.wachtrij.filter((x) => x.telefoon === 'seh').length}, signalen ${d.signalen}, deadline ${g.deadlineStap}`);
  toon('overdracht');
  d.stil('overdracht', false);
  toon('aan het werk');
}
