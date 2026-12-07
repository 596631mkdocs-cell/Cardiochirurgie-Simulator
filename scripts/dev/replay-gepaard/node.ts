// Node command line of the paired replay. Run from the project folder with the Node version under test:
//   pnpm exec vite-node scripts/dev/replay-gepaard/node.ts -- maak <runlog.json> [scenario] [dt]
//   pnpm exec vite-node scripts/dev/replay-gepaard/node.ts -- speel <runlog.json> <uit.json>
//   pnpm exec vite-node scripts/dev/replay-gepaard/node.ts -- staat <runlog.json> <stap> <uit.json>
//   pnpm exec vite-node scripts/dev/replay-gepaard/node.ts -- math <runlog.json> <stap> <uit.json>
//   pnpm exec vite-node scripts/dev/replay-gepaard/node.ts -- alle <runlog.json> <uit.json>      (every distinct Math call)
//   pnpm exec vite-node scripts/dev/replay-gepaard/node.ts -- herreken <alle.json> <uit.json>   (evaluate them here)
//   pnpm exec vite-node scripts/dev/replay-gepaard/node.ts -- reikwijdte <uit.json>   (hash of every example run and case)
//   pnpm exec vite-node scripts/dev/replay-gepaard/node.ts -- vergelijk <a.json> <b.json>
import { readFileSync, writeFileSync } from 'node:fs';
import { RUN_SCRIPTS, SCENARIOS, scenarioById } from '../../../content/index';
import { playScript, type RunLog, type Scenario } from '../../../packages/scenario/src';
import { alleMathAanroepen, eersteVerschil, herreken, mathAanroepen, reikwijdte, staatNa, verschillen, vingerafdruk, type Vingerafdruk } from './kern';

const args = process.argv.slice(2).filter((x) => x !== '--');
const [cmd, ...rest] = args;
const lees = <T>(f: string) => JSON.parse(readFileSync(f, 'utf8')) as T;
const sc = (id: string) => scenarioById(id) as Scenario;
const omgeving = `Node ${process.version}`;

if (cmd === 'maak') {
  const [uit, id = 'V1', dt = '1'] = rest;
  const r = playScript(sc(id), [], { dt: Number(dt) });
  writeFileSync(uit as string, JSON.stringify(r.runlog, null, 1));
  console.log(`${omgeving}: ${id}, ${r.runlog.end_step} stappen, hash ${r.runlog.outcome_hash} → ${uit}`);
} else if (cmd === 'speel') {
  const [log, uit] = rest as [string, string];
  const l = lees<RunLog>(log);
  const v = vingerafdruk(sc(l.scenario_id), l, omgeving);
  writeFileSync(uit, JSON.stringify(v));
  console.log(`${omgeving}: ${v.stappen} stappen, uitkomst ${v.uitkomst}, bewaard ${v.bewaard}, gelijk ${v.gelijk}`);
} else if (cmd === 'staat') {
  const [log, k, uit] = rest as [string, string, string];
  const l = lees<RunLog>(log);
  writeFileSync(uit, JSON.stringify(staatNa(sc(l.scenario_id), l, Number(k))));
  console.log(`${omgeving}: staat na stap ${k} → ${uit}`);
} else if (cmd === 'math') {
  const [log, k, uit] = rest as [string, string, string];
  const l = lees<RunLog>(log);
  const calls = mathAanroepen(sc(l.scenario_id), l, Number(k));
  writeFileSync(uit, JSON.stringify({ omgeving, calls }));
  console.log(`${omgeving}: ${calls.length} Math-aanroepen in stap ${k} → ${uit}`);
} else if (cmd === 'alle') {
  const [log, uit] = rest as [string, string];
  const l = lees<RunLog>(log);
  const calls = [...alleMathAanroepen(sc(l.scenario_id), l)];
  writeFileSync(uit, JSON.stringify({ omgeving, calls }));
  console.log(`${omgeving}: ${calls.length} verschillende Math-aanroepen → ${uit}`);
} else if (cmd === 'herreken') {
  const [alle, uit] = rest as [string, string];
  const a = lees<{ omgeving: string; calls: [string, number][] }>(alle);
  const r = herreken(a.calls);
  writeFileSync(uit, JSON.stringify({ daar: a.omgeving, hier: omgeving, ...r }));
  console.log(`${a.omgeving} opnieuw in ${omgeving}:`);
  for (const [f, c] of Object.entries(r.perFunctie)) console.log(`  Math.${f}: ${c.n} aanroepen, ${c.anders} met een andere uitkomst`);
} else if (cmd === 'reikwijdte') {
  const [uit] = rest as [string];
  const r = reikwijdte(RUN_SCRIPTS as never, SCENARIOS as Scenario[]);
  writeFileSync(uit, JSON.stringify({ omgeving, hashes: r }));
  console.log(`${omgeving}: ${Object.keys(r).length} runs → ${uit}`);
} else if (cmd === 'reikwijdtevergelijk') {
  const [a, b] = rest as [string, string];
  const ra = lees<{ omgeving: string; hashes: Record<string, string> }>(a);
  const rb = lees<{ omgeving: string; hashes: Record<string, string> }>(b);
  const ids = Object.keys(ra.hashes);
  const anders = ids.filter((id) => ra.hashes[id] !== rb.hashes[id]);
  const deel = (x: string | undefined, i: number) => (x ?? '').split(' ')[i];
  const afloop = ids.filter((id) => deel(ra.hashes[id], 1) !== deel(rb.hashes[id], 1) || deel(ra.hashes[id], 2) !== deel(rb.hashes[id], 2));
  console.log(`${ra.omgeving} tegen ${rb.omgeving}: ${ids.length - anders.length} van ${ids.length} runs dezelfde hash; ${ids.length - afloop.length} van ${ids.length} dezelfde eindreden en eindstap`);
  for (const id of afloop) console.log(`  ${id}: ${ra.hashes[id]} | ${rb.hashes[id]}`);
  let maxRel = 0;
  for (const id of ids) for (const k of [3, 4]) {
    const x = Number(deel(ra.hashes[id], k)?.split('=')[1]);
    const y = Number(deel(rb.hashes[id], k)?.split('=')[1]);
    if (Number.isFinite(x) && Number.isFinite(y) && x !== 0) maxRel = Math.max(maxRel, Math.abs(x - y) / Math.abs(x));
  }
  console.log(`  grootste relatieve verschil in de laatste MAP en het laatste lactaat (runs met dezelfde eindstap): ${maxRel.toExponential(2)}`);
} else if (cmd === 'mathvergelijk') {
  const [a, b] = rest as [string, string];
  const ca = lees<{ omgeving: string; calls: { f: string; args: number[]; uit: number }[] }>(a);
  const cb = lees<{ omgeving: string; calls: { f: string; args: number[]; uit: number }[] }>(b);
  let shown = 0;
  for (let i = 0; i < Math.min(ca.calls.length, cb.calls.length) && shown < 5; i++) {
    const x = ca.calls[i]!;
    const y = cb.calls[i]!;
    if (x.f !== y.f || JSON.stringify(x.args) !== JSON.stringify(y.args)) { console.log(`aanroep ${i}: andere invoer (${x.f} ${JSON.stringify(x.args)} | ${y.f} ${JSON.stringify(y.args)}): gevolg van een eerder verschil`); shown++; continue; }
    if (!Object.is(x.uit, y.uit)) { console.log(`aanroep ${i}: Math.${x.f}(${x.args.join(', ')}) = ${x.uit} (${ca.omgeving}) | ${y.uit} (${cb.omgeving})`); shown++; }
  }
  console.log(`${ca.calls.length} en ${cb.calls.length} aanroepen`);
} else if (cmd === 'vergelijk') {
  const [a, b] = rest as [string, string];
  const va = lees<Vingerafdruk & { staat?: unknown }>(a);
  const vb = lees<Vingerafdruk & { staat?: unknown }>(b);
  if ('perStap' in va) {
    const k = eersteVerschil(va, vb);
    console.log(`${va.omgeving} tegen ${vb.omgeving}: uitkomst ${va.uitkomst} / ${vb.uitkomst}; eerste verschil na stap ${k ?? 'geen'}`);
  } else {
    for (const d of verschillen(va, vb)) console.log(`${d.pad}: ${JSON.stringify(d.a)} | ${JSON.stringify(d.b)}`);
  }
} else {
  console.log('gebruik: maak | speel | staat | vergelijk (zie de kop van dit bestand)');
}
