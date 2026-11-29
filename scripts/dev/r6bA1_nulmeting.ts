// Round 6b-A.1: write the baseline ("nulmeting") on the current code.
// Usage: npx vite-node scripts/dev/r6bA1_nulmeting.ts [--naam r6bA1] [--controle]
//   --naam: which baseline (default r6bA1)
//   --controle: compare with the stored baseline, write nothing; on a difference print where and exit with code 1
// Review R6b-A.1 (B2, B3): exact numbers (exact.ts); the wall-clock time a runlog was created is fixed in the
// baseline and, like the commit, no part of the comparison.
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { baselineRuns, endFingerprint, fingerprint, playBaselineRun, runKey } from '../../content/test/r6bA1-runs';
import { baselineCases, runBaselineCase } from '../../packages/physio-engine/test/r6bA1-cases';
import { diffPaths } from '../../packages/physio-engine/test/exact';

const at = process.argv.indexOf('--naam');
const naam = at > 0 ? (process.argv[at + 1] as string) : 'r6bA1';
if (!/^r6bA\d$/.test(naam)) throw new Error(`onbekende nulmeting ${naam}`);
const RUNS = `content/test/reference/${naam}-nulmeting.json`;
const ENGINE = `packages/physio-engine/test/reference/${naam}-nulmeting.json`;
const commit = execSync('git rev-parse HEAD').toString().trim();
const check = process.argv.includes('--controle');
/** The creation time of every stored runlog: fixed, so two runs on the same code give the same file. */
const CREATED = '1970-01-01T00:00:00.000Z';

const t0 = Date.now();
const runs: Record<string, { outcome_hash: string | null; fingerprint: string; eind: string }> = {};
// The runlogs of the standard patient are stored as well, so the test can replay stored runlogs (M2).
const runlogs: Record<string, unknown> = {};
for (const b of baselineRuns()) {
  const r = playBaselineRun(b);
  runs[runKey(b)] = { outcome_hash: r.runlog.outcome_hash ?? null, fingerprint: fingerprint(r), eind: endFingerprint(r) };
  if (b.variant === 0) runlogs[runKey(b)] = { ...r.runlog, created: CREATED };
}
const t1 = Date.now();
const cases: Record<string, ReturnType<typeof runBaselineCase>> = {};
for (const c of baselineCases()) cases[c.id] = runBaselineCase(c);
const t2 = Date.now();

const runsDoc = { beschrijving: `Nulmeting ${naam}: uitkomst per casus, patiëntnummer en voorbeeldrun (exacte getallen); runlogs van de standaardpatiënt`, commit, runs, runlogs };
const engineDoc = { beschrijving: `Nulmeting ${naam}: engine per laag en populatie (hash over elke snapshot vanaf t = 0 en de volledige eindsnapshot op L5, exacte getallen)`, commit, cases };
const a = JSON.stringify(runsDoc, null, 1) + '\n';
const b = JSON.stringify(engineDoc, null, 1) + '\n';
console.log(`${Object.keys(runs).length} runs in ${((t1 - t0) / 1000).toFixed(0)} s (${(a.length / 1024).toFixed(0)} kB); ${Object.keys(cases).length} enginecases in ${((t2 - t1) / 1000).toFixed(0)} s (${(b.length / 1024).toFixed(0)} kB)`);
if (check) {
  const diff = (p: string, now: unknown) => diffPaths(JSON.parse(readFileSync(p, 'utf8')), JSON.parse(JSON.stringify(now)));
  const dr = diff(RUNS, runsDoc);
  const de = diff(ENGINE, engineDoc);
  console.log(`runs gelijk: ${dr.length === 0}; engine gelijk: ${de.length === 0}`);
  for (const p of dr) console.log(`  verschil in ${RUNS}: ${p}`);
  for (const p of de) console.log(`  verschil in ${ENGINE}: ${p}`);
  if (dr.length || de.length) process.exit(1);
} else {
  writeFileSync(RUNS, a);
  writeFileSync(ENGINE, b);
}
