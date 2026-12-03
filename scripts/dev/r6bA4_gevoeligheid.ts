// Round 6b-A.4: sensitivity analysis per case (content/test/r6bA4-analyse.ts).
// Usage: npx vite-node scripts/dev/r6bA4_gevoeligheid.ts [--controle] [--rapport] [--casus V2 --uit <file>]
//   (no option)  run every case, one process per case over the cores; write docs/kalibratie/R6bA4-gevoeligheid.json
//                and .md
//   --controle   run everything again, write nothing; on a difference print where and exit with code 1
//   --rapport    only write the .md again from the stored .json
//   --casus X --uit F   (internal) one case, written to F
// A full run takes about an hour on four cores.
import { execSync, spawn } from 'node:child_process';
import { cpus } from 'node:os';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { SCENARIOS } from '../../content/index';
import { analyseer, leesResultaat, modelVingerafdruk, rapport, RESULTAAT_PAD, schrijfbaar, type CasusResultaat, type Resultaat } from '../../content/test/r6bA4-analyse';
import { diffPaths } from '../../packages/physio-engine/test/exact';

const MD_PAD = new URL('../../docs/kalibratie/R6bA4-gevoeligheid.md', import.meta.url);
const arg = (n: string) => {
  const i = process.argv.indexOf(n);
  return i > 0 ? process.argv[i + 1] : undefined;
};

async function main() {
  const casusArg = arg('--casus');
  if (casusArg) {
    const s = SCENARIOS.find((x) => x.id === casusArg);
    if (!s) throw new Error(`onbekende casus ${casusArg}`);
    const t0 = Date.now();
    const r = analyseer(s, (m) => console.log(m));
    writeFileSync(arg('--uit') as string, schrijfbaar(r as unknown as Resultaat));
    console.log(`${s.id} klaar in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    return;
  }
  if (process.argv.includes('--rapport')) {
    writeFileSync(MD_PAD, rapport(leesResultaat()));
    console.log('rapport geschreven');
    return;
  }
  const dir = mkdtempSync(join(tmpdir(), 'r6bA4-'));
  const queue = SCENARIOS.map((s) => s.id);
  const t0 = Date.now();
  const worker = async () => {
    for (let id = queue.shift(); id; id = queue.shift()) {
      const uit = join(dir, `${id}.json`);
      await new Promise<void>((ok, fail) => {
        const p = spawn('npx', ['vite-node', 'scripts/dev/r6bA4_gevoeligheid.ts', '--casus', id, '--uit', uit], { stdio: ['ignore', 'pipe', 'inherit'] });
        p.stdout.on('data', (d: Buffer) => process.stdout.write(d.toString().split('\n').filter((l) => l && !l.startsWith('npm')).map((l) => `${l}\n`).join('')));
        p.on('exit', (code) => (code === 0 ? ok() : fail(new Error(`${id}: exit ${code}`))));
      });
    }
  };
  await Promise.all(Array.from({ length: Math.min(cpus().length, queue.length) }, worker));
  const casussen: Record<string, CasusResultaat> = {};
  for (const s of SCENARIOS) casussen[s.id] = leesResultaat(new URL(`file://${join(dir, `${s.id}.json`)}`)) as unknown as CasusResultaat;
  const doc: Resultaat = {
    beschrijving: 'Ronde 6b-A.4: gevoeligheidsanalyse per casus (screening, bevestiging over 13 patiëntnummers, samenspel); exacte getallen',
    commit: execSync('git rev-parse HEAD').toString().trim(),
    model: modelVingerafdruk(),
    casussen,
  };
  console.log(`alle casussen in ${((Date.now() - t0) / 60000).toFixed(0)} min`);
  if (process.argv.includes('--controle')) {
    const oud = JSON.parse(readFileSync(RESULTAAT_PAD, 'utf8'));
    const verschil = diffPaths(oud, JSON.parse(schrijfbaar(doc)));
    console.log(`gelijk aan het bestand: ${verschil.length === 0}`);
    for (const p of verschil) console.log(`  verschil: ${p}`);
    if (verschil.length) process.exit(1);
    return;
  }
  writeFileSync(RESULTAAT_PAD, schrijfbaar(doc));
  writeFileSync(MD_PAD, rapport(doc));
  console.log('R6bA4-gevoeligheid.json en .md geschreven');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
