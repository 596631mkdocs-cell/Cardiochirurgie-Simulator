// `pnpm stand`: where both build tracks are, in one screen.
// Open pull requests with their base, CI result and review issue; the stacks in merge order; open review issues;
// branches without a pull request. Reads GitHub through `gh api`, because the cloud clones only fetch `main`
// (so `git branch -r` does not show the other branches).
//   --hook   used by the SessionStart hook: never fails, prints a short factual block for the session context.
import { api, git, repoSlug } from './gh.mjs';

const hook = process.argv.includes('--hook');
const repo = repoSlug();

const trackOf = (pr) => {
  const s = `${pr.head.ref} ${pr.title}`;
  if (/^ui-|^UI\b|\bUI U\d/.test(s)) return 'UI';
  if (/ronde-1[0-3]\b|^OK\b|\bOK \d/.test(s)) return 'OK';
  if (/6b|8c|^IC\b|\bIC \d/.test(s)) return 'IC';
  return '-';
};
// "IC 6b-A.1: ..." -> "6b-A.1"; "OK 10.0: ..." -> "10.0"
const subgoalOf = (title) => (/\b(\d+[a-z]?(?:-[A-Z])?\.\d+)\b/.exec(title) ?? [])[1];
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function ciOf(sha) {
  try {
    const runs = api(`repos/${repo}/commits/${sha}/check-runs`).check_runs ?? [];
    if (!runs.length) return 'geen CI';
    if (runs.some((r) => r.status !== 'completed')) return 'CI loopt';
    return runs.every((r) => ['success', 'skipped', 'neutral'].includes(r.conclusion)) ? 'CI groen' : 'CI ROOD';
  } catch {
    return 'CI onbekend';
  }
}

function local() {
  try {
    return `Lokaal: branch ${git(['rev-parse', '--abbrev-ref', 'HEAD'])}, commit ${git(['rev-parse', '--short', 'HEAD'])}`;
  } catch {
    return 'Lokaal: geen git-werkmap';
  }
}

function report() {
  const lines = [];
  const main = api(`repos/${repo}/commits/main`);
  lines.push(`Stand van ${repo} (main ${main.sha.slice(0, 7)}: ${main.commit.message.split('\n')[0]})`);
  lines.push(local());

  const prs = api(`repos/${repo}/pulls?state=open&per_page=100`).sort((a, b) => a.number - b.number);
  const issues = api(`repos/${repo}/issues?state=open&per_page=100`).filter((i) => !i.pull_request);
  const reviews = issues.filter((i) => /^Review R/.test(i.title));
  const reviewFor = (pr) => {
    const sub = subgoalOf(pr.title);
    return sub ? reviews.find((i) => i.title.replace(/^Review R/, '').split(/[\s(]/)[0] === sub) : undefined;
  };

  lines.push('', `Open pull requests (${prs.length})`);
  if (!prs.length) lines.push('  geen');
  for (const pr of prs) {
    const rv = reviewFor(pr);
    const review = rv ? `review in issue #${rv.number} (${plural(rv.comments, 'reactie', 'reacties')})` : 'nog geen review';
    lines.push(`  #${pr.number} [${trackOf(pr)}] ${pr.head.ref} -> ${pr.base.ref} | ${ciOf(pr.head.sha)} | ${review}`);
    lines.push(`      ${pr.title}`);
  }

  // Stacks: a pull request whose base is another open pull request's branch sits on top of it.
  const byHead = new Map(prs.map((p) => [p.head.ref, p]));
  const roots = prs.filter((p) => !byHead.has(p.base.ref));
  const chain = (p) => [p, ...prs.filter((c) => c.base.ref === p.head.ref).flatMap(chain)];
  const stacks = roots.map(chain).filter((c) => c.length > 1);
  if (stacks.length) {
    lines.push('', 'Stapels (samenvoegen van links naar rechts, de onderste eerst)');
    for (const c of stacks) lines.push(`  ${trackOf(c[0])}: ${c.map((p) => `#${p.number}`).join(' -> ')}`);
  }
  const perTrack = {};
  for (const p of prs) perTrack[trackOf(p)] = (perTrack[trackOf(p)] ?? 0) + 1;
  for (const [t, n] of Object.entries(perTrack)) {
    if (t !== '-' && n >= 2) lines.push(`  ${t}-spoor: ${n} open pull requests; volgens CLAUDE.md nu alleen criteria en metingen, niet verder stapelen.`);
  }

  lines.push('', `Open issues (${issues.length})`);
  for (const i of issues) lines.push(`  #${i.number} ${i.title} (${plural(i.comments, 'reactie', 'reacties')})`);

  const branches = api(`repos/${repo}/branches?per_page=100`).map((b) => b.name);
  const loose = branches.filter((b) => b !== 'main' && !byHead.has(b) && /^(ronde-(1\d|6b|8c)|werkwijze|bewaar)/.test(b));
  const stale = new Set(api(`repos/${repo}/pulls?state=closed&per_page=100`).map((p) => p.head.ref));
  const open = loose.filter((b) => !stale.has(b));
  if (open.length) lines.push('', `Branches zonder pull request: ${open.join(', ')}`);

  lines.push('', 'Samenvoegen doet het overleg (scripts/werk/samenvoegen.mjs), na een groene CI en een verwerkte review; reviews plannen: skill review-plannen.');
  return lines.join('\n');
}

try {
  console.log(report());
} catch (e) {
  // No network or no gh login: say so and keep going; a session must never fail on this overview.
  console.log(`GitHub is nu niet bereikbaar (${String(e.message ?? e).split('\n')[0]}).`);
  console.log(local());
  console.log('Draai `pnpm stand` opnieuw als de verbinding er is; lees intussen docs/sporen/<spoor>.md.');
  if (!hook) process.exitCode = 1;
}
