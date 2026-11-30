// Merge a pull request on behalf of the coordinating chat ("het overleg"), and only when the conditions in CLAUDE.md
// ("Samenvoegen") hold. Build sessions do not use this script; the hook bewaak-main.mjs blocks every other way to merge.
//   node scripts/werk/samenvoegen.mjs <nr>          check and merge
//   node scripts/werk/samenvoegen.mjs <nr> --droog  check only
// Conditions:
//   1. the pull request is open, targets main and is mergeable;
//   2. CI on its head is completed and green;
//   3. if it changes more than docs, scripts and workflow files: a comment "Akkoord overleg: #<nr>" exists on the pull
//      request or on its review issue, written after the last push. The overleg writes that comment only after it has
//      checked the processed review itself.
import { api, repoSlug } from './gh.mjs';

const nr = Number(process.argv[2]);
const dry = process.argv.includes('--droog');
if (!Number.isInteger(nr) || nr <= 0) {
  console.error('Gebruik: node scripts/werk/samenvoegen.mjs <nummer> [--droog]');
  process.exit(2);
}
const repo = repoSlug();
const LIGHT = /^(docs\/|scripts\/|\.claude\/|\.github\/|AGENTS\.md$|CLAUDE\.md$|README\.md$|\.gitattributes$|\.gitignore$)/;
const problems = [];

const pr = api(`repos/${repo}/pulls/${nr}`);
if (pr.state !== 'open') problems.push(`staat niet open (${pr.state})`);
if (pr.base.ref !== 'main') problems.push(`basis is ${pr.base.ref}, niet main`);
if (pr.mergeable === false) problems.push('heeft conflicten met main');

const runs = api(`repos/${repo}/commits/${pr.head.sha}/check-runs`).check_runs ?? [];
if (!runs.length) problems.push('geen CI op de laatste commit');
else if (runs.some((r) => r.status !== 'completed')) problems.push('CI loopt nog');
else if (!runs.every((r) => ['success', 'skipped', 'neutral'].includes(r.conclusion))) problems.push('CI is rood');

const files = api(`repos/${repo}/pulls/${nr}/files?per_page=100`).map((f) => f.filename);
const heavy = files.filter((f) => !LIGHT.test(f));
if (heavy.length) {
  const lastPush = new Date(api(`repos/${repo}/commits/${pr.head.sha}`).commit.committer.date);
  const marker = new RegExp(`Akkoord overleg: #${nr}\\b`);
  const issueRefs = [nr, ...[...String(pr.body ?? '').matchAll(/issue #(\d+)/gi)].map((m) => Number(m[1]))];
  const ok = issueRefs.some((n) =>
    api(`repos/${repo}/issues/${n}/comments?per_page=100`).some((c) => marker.test(c.body) && new Date(c.created_at) > lastPush),
  );
  if (!ok) problems.push(`raakt ${heavy.length} bestand(en) buiten docs en scripts (bv. ${heavy[0]}) en heeft geen "Akkoord overleg: #${nr}" van na de laatste push`);
}

if (problems.length) {
  console.log(`#${nr} niet samengevoegd: ${problems.join('; ')}.`);
  process.exit(1);
}
if (dry) {
  console.log(`#${nr} voldoet; niet samengevoegd (--droog).`);
  process.exit(0);
}
const res = api(`repos/${repo}/pulls/${nr}/merge`, { method: 'PUT', body: { merge_method: 'merge', sha: pr.head.sha } });
console.log(res.merged ? `#${nr} samengevoegd (${String(res.sha).slice(0, 7)}).` : `#${nr} niet samengevoegd: ${res.message}`);
process.exit(res.merged ? 0 : 1);
