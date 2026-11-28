// Round 6b-A.1: write the baseline ("nulmeting") on the current code, before the coefficients move to the register.
// Usage: npx vite-node scripts/dev/r6bA1_nulmeting.ts [--naam r6bA2] [--controle]
//   --naam: which baseline (default r6bA1, the one before 6b-A.1; r6bA2 is the one after 6b-A.2)
//   --controle: compare, write nothing
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { baselineRuns, fingerprint, playBaselineRun, runKey } from '../../content/test/r6bA1-runs';
import { baselineCases, runBaselineCase } from '../../packages/physio-engine/test/r6bA1-cases';

const at = process.argv.indexOf('--naam');
const naam = at > 0 ? (process.argv[at + 1] as string) : 'r6bA1';
if (!/^r6bA\d$/.test(naam)) throw new Error(`onbekende nulmeting ${naam}`);
const RUNS = `content/test/reference/${naam}-nulmeting.json`;
const ENGINE = `packages/physio-engine/test/reference/${naam}-nulmeting.json`;
const commit = execSync('git rev-parse HEAD').toString().trim();
const check = process.argv.includes('--controle');

const t0 = Date.now();
const runs: Record<string, { outcome_hash: string | null; fingerprint: string }> = {};
// The runlogs of the standard patient are stored as well, so the test can replay stored runlogs (M2).
const runlogs: Record<string, unknown> = {};
for (const b of baselineRuns()) {
  const r = playBaselineRun(b);
  runs[runKey(b)] = { outcome_hash: r.runlog.outcome_hash ?? null, fingerprint: fingerprint(r) };
  if (b.variant === 0) runlogs[runKey(b)] = r.runlog;
}
const t1 = Date.now();
const cases: Record<string, ReturnType<typeof runBaselineCase>> = {};
for (const c of baselineCases()) cases[c.id] = runBaselineCase(c);
const t2 = Date.now();

const runsDoc = { beschrijving: `Nulmeting ${naam}: uitkomst per casus, patiëntnummer en voorbeeldrun; runlogs van de standaardpatiënt`, commit, runs, runlogs };
const engineDoc = { beschrijving: `Nulmeting ${naam}: engine per laag en populatie (hash van het hele beloop en de volledige eindsnapshot)`, commit, cases };
const a = JSON.stringify(runsDoc, null, 1) + '\n';
const b = JSON.stringify(engineDoc, null, 1) + '\n';
if (check) {
  const same = (p: string, now: { [k: string]: unknown }) => JSON.stringify({ ...JSON.parse(readFileSync(p, 'utf8')), commit: '' }) === JSON.stringify({ ...now, commit: '' });
  console.log(`runs gelijk: ${same(RUNS, runsDoc)}; engine gelijk: ${same(ENGINE, engineDoc)}`);
} else {
  writeFileSync(RUNS, a);
  writeFileSync(ENGINE, b);
}
console.log(`${Object.keys(runs).length} runs in ${((t1 - t0) / 1000).toFixed(0)} s (${(a.length / 1024).toFixed(0)} kB); ${Object.keys(cases).length} enginecases in ${((t2 - t1) / 1000).toFixed(0)} s (${(b.length / 1024).toFixed(0)} kB)`);
