// Round 17.1 (N1): the reference of every example run on the base of the build branch, written before any change.
// For every case, patient numbers 0, 354 and the 12 fixed numbers of round 6, without treatment and with each example
// run: the outcome hash, the fingerprint of round 6b-A.1 (end state, whole log, monitor and alarms per step) and a
// hash of the runlog (exact numbers, without its wall-clock time).
// Usage: npx vite-node scripts/dev/r17_1_referentie.ts [--controle]
//   --controle: compare with the stored reference, write nothing; on a difference print where and exit with code 1
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { r17Runs, r17Entry } from '../../content/test/r17-1-runs';
import { diffPaths } from '../../packages/physio-engine/test/exact';

const FILE = 'content/test/reference/r17-1-referentie.json';
const check = process.argv.includes('--controle');
const commit = execSync('git rev-parse HEAD').toString().trim();
const t0 = Date.now();
const runs: Record<string, ReturnType<typeof r17Entry>> = {};
for (const { key, run } of r17Runs()) runs[key] = r17Entry(run);
const doc = { beschrijving: 'Referentie R17.1 (N1): uitkomsthash, vingerafdruk en runloghash per casus, patiëntnummer en voorbeeldrun, op de basis', commit, runs };
console.log(`${Object.keys(runs).length} runs in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
if (check) {
  const stored = JSON.parse(readFileSync(FILE, 'utf8')) as unknown;
  const d = diffPaths(stored, doc);
  if (d.length) {
    console.error(`VERSCHIL met ${FILE}:\n${d.join('\n')}`);
    process.exit(1);
  }
  console.log('gelijk aan de referentie');
} else {
  writeFileSync(FILE, JSON.stringify(doc, null, 1) + '\n');
  console.log(`geschreven: ${FILE}`);
}
