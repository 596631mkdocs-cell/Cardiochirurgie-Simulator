// Round 17.3 (N1): the reference of every example run on the base of the build branch, written before any change.
// Same runs and entries as round 17.1 (r17-1-runs.ts): for every case, patient numbers 0, 354 and the 12 fixed numbers
// of round 6, without treatment and with each example run: the outcome hash, the fingerprint of round 6b-A.1, the end
// fingerprint and a hash of the runlog (exact numbers, without its wall-clock time).
// What may differ is fixed beforehand (lesson 17) in R17_3_VRIJGESTELD (content/test/r17-3-vrij.ts), by case and play only.
// Usage: npx vite-node scripts/dev/r17_3_referentie.ts [--controle]
//   --controle: compare with the stored reference (metadata and exempted runs ignored), write nothing; on a difference
//   print where and exit with code 1
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { r17Runs, r17Entry } from '../../content/test/r17-1-runs';
import { R17_3_VRIJGESTELD } from '../../content/test/r17-3-vrij';
import { diffPaths } from '../../packages/physio-engine/test/exact';

const FILE = 'content/test/reference/r17-3-referentie.json';
const check = process.argv.includes('--controle');
const commit = execSync('git rev-parse HEAD').toString().trim();
const t0 = Date.now();
const runs: Record<string, ReturnType<typeof r17Entry>> = {};
const vrij = new Set<string>();
for (const { key, b, run } of r17Runs()) {
  runs[key] = r17Entry(run);
  if (R17_3_VRIJGESTELD(b)) vrij.add(key);
}
console.log(`${Object.keys(runs).length} runs in ${((Date.now() - t0) / 1000).toFixed(0)} s; vrijgesteld: ${vrij.size}`);
if (check) {
  const stored = (JSON.parse(readFileSync(FILE, 'utf8')) as { runs: Record<string, unknown> }).runs;
  if (Object.keys(stored).sort().join() !== Object.keys(runs).sort().join()) {
    console.error('VERSCHIL: andere verzameling runs dan de referentie');
    process.exit(1);
  }
  const d: string[] = [];
  let veranderd = 0;
  for (const k of Object.keys(runs)) {
    const diff = diffPaths(stored[k], runs[k]);
    if (vrij.has(k)) veranderd += diff.length ? 1 : 0;
    else d.push(...diff.map((p) => `${k}: ${p}`));
  }
  if (d.length) {
    console.error(`VERSCHIL met ${FILE} buiten de vrijgestelde runs:\n${d.join('\n')}`);
    process.exit(1);
  }
  console.log(`gelijk aan de referentie buiten de vrijgestelde runs; vrijgesteld en veranderd: ${veranderd} van ${vrij.size}`);
} else {
  writeFileSync(FILE, JSON.stringify({ beschrijving: 'Referentie R17.3 (N1): uitkomsthash, vingerafdruk en runloghash per casus, patiëntnummer en voorbeeldrun, op de basis', commit, runs }, null, 1) + '\n');
  console.log(`geschreven: ${FILE}`);
}
