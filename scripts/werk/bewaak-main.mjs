// PreToolUse hook for Bash (see .claude/settings.json). `main` has no branch protection on GitHub, so this is the
// guard: a build session cannot push to `main` or merge a pull request. Merging is done by the user on GitHub,
// after a green CI and a processed review (CLAUDE.md). Exit code 2 blocks the command; stderr goes to the model.
// Anything unexpected lets the command through: this guard must never stop ordinary work.
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';

const BLOCK = 2;
const deny = (why) => {
  console.error(`Geblokkeerd door scripts/werk/bewaak-main.mjs: ${why} Samenvoegen gaat alleen via scripts/werk/samenvoegen.mjs, door het overleg (CLAUDE.md, "Samenvoegen").`);
  process.exit(BLOCK);
};

let input;
try {
  input = JSON.parse(await new Promise((res) => {
    let s = '';
    process.stdin.on('data', (d) => (s += d));
    process.stdin.on('end', () => res(s));
  }));
} catch {
  process.exit(0);
}
const command = String(input?.tool_input?.command ?? '');
if (!command) process.exit(0);

// The overleg merges only through scripts/werk/samenvoegen.mjs, which checks the conditions itself.
if (/\bgh\s+pr\s+merge\b/.test(command) || /pulls\/\d+\/merge\b/.test(command)) {
  deny('een pull request samenvoegen.');
}

let cwd = input.cwd ?? process.cwd();
const isMain = (ref) => ref.replace(/^\+/, '').replace(/^refs\/heads\//, '') === 'main';
for (const segment of command.split(/&&|\|\||;|\||\n/)) {
  const tokens = segment.trim().split(/\s+/).map((t) => t.replace(/^['"]|['"]$/g, ''));
  if (tokens[0] === 'cd' && tokens[1]) cwd = resolve(cwd, tokens[1].replace(/^~/, process.env.HOME ?? '~'));
  const g = tokens.indexOf('git');
  const p = tokens.indexOf('push', g + 1);
  if (g < 0 || p < 0) continue;
  const rest = tokens.slice(p + 1);
  if (rest.some((t) => t === '--all' || t === '--mirror')) deny('alle branches tegelijk pushen.');
  const refspecs = rest.filter((t) => !t.startsWith('-')).slice(1);
  if (refspecs.some((r) => isMain(r.includes(':') ? r.split(':')[1] : r))) deny('pushen naar main.');
  if (!refspecs.length || refspecs.some((r) => r === 'HEAD' || r === '@')) {
    try {
      const branch = execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
      if (branch === 'main') deny('pushen vanaf main.');
    } catch { /* not a git folder: nothing to guard */ }
  }
}
process.exit(0);
