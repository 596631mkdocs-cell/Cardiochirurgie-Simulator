// Open (or update) the pull request for the current branch through the GitHub REST API.
// `gh pr create` does not work in the cloud build sessions (GraphQL is blocked); this does.
//   node scripts/werk/pr.mjs --base <branch> --title "<titel>" --body <bestand.md>
// The branch must be pushed first. Run again with the same branch to update title, body or base.
import { readFileSync } from 'node:fs';
import { api, git, repoSlug } from './gh.mjs';

const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const base = arg('base') ?? 'main';
const title = arg('title');
const bodyFile = arg('body');
if (!title || !bodyFile) {
  console.error('Gebruik: node scripts/werk/pr.mjs --base <branch> --title "<titel>" --body <bestand.md>');
  process.exit(2);
}
const head = git(['rev-parse', '--abbrev-ref', 'HEAD']);
if (head === 'main' || head === 'HEAD') {
  console.error(`Sta op een rondebranch, niet op "${head}".`);
  process.exit(2);
}
if (head === base) {
  console.error('De basis is dezelfde branch als de huidige.');
  process.exit(2);
}
const repo = repoSlug();
const owner = repo.split('/')[0];
const body = readFileSync(bodyFile, 'utf8');
const existing = api(`repos/${repo}/pulls?state=open&head=${owner}:${encodeURIComponent(head)}`);
const pr = existing.length
  ? api(`repos/${repo}/pulls/${existing[0].number}`, { method: 'PATCH', body: { title, body, base } })
  : api(`repos/${repo}/pulls`, { method: 'POST', body: { title, body, head, base } });
console.log(`${existing.length ? 'Bijgewerkt' : 'Geopend'}: #${pr.number} ${head} -> ${pr.base.ref}`);
console.log(pr.html_url);
