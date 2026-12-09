// `pnpm check`: the five checks that define "a round is done" (CLAUDE.md), with a short summary instead of the
// full output. Complete logs go to .werk/check/<step>.log, so a build session reads only what failed.
//   --snel            test, zwaar (long-running tests), lint and typecheck only (no build, no end-to-end)
//   --alleen=a,b      only the named steps (test, zwaar, lint, typecheck, build, e2e)
import { spawnSync } from 'node:child_process';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const logDir = resolve(root, '.werk/check');
const fast = process.argv.includes('--snel');
const only = process.argv.find((a) => a.startsWith('--alleen='))?.slice('--alleen='.length).split(',');
const PW = '/opt/pw-browsers';
const env = { ...process.env, CI: process.env.CI ?? '1', FORCE_COLOR: '0', NO_COLOR: '1' };
if (!env.PLAYWRIGHT_BROWSERS_PATH && existsSync(PW)) env.PLAYWRIGHT_BROWSERS_PATH = PW;

const TAIL_LINES = 30;
const MAX_FAIL_LINES = 25;
const MS_PER_S = 1000;

const steps = [
  { name: 'test', cmd: ['pnpm', 'test'], summary: /^\s*(Test Files|Tests)\s/ },
  { name: 'zwaar', cmd: ['pnpm', 'test:zwaar'], summary: /^\s*(Test Files|Tests)\s/ },
  { name: 'lint', cmd: ['pnpm', 'lint'], summary: /problems?\b/ },
  { name: 'typecheck', cmd: ['pnpm', 'typecheck'], summary: /error TS/ },
  { name: 'build', cmd: ['pnpm', 'build'], summary: /Statische build|built in/, slow: true },
  { name: 'e2e', cmd: ['node', 'e2e/run.mjs'], summary: /end-to-end checks geslaagd/, slow: true, needs: 'build' },
].filter((s) => (only ? only.includes(s.name) : !(fast && s.slow)));

// eslint-disable-next-line no-control-regex
const clean = (s) => s.replace(/\u001b\[[0-9;]*m/g, '');
const failLine = /(^\s*(FAIL|×|✗|✘)\s)|\bAssertionError\b|error TS\d+|^\s*\d+:\d+\s+error\s|NIET geslaagd|^not ok\b/;

mkdirSync(logDir, { recursive: true });
const failed = new Set();
console.log(`pnpm check${fast ? ' --snel' : ''} (volledige uitvoer in .werk/check/)`);
for (const step of steps) {
  if (step.needs && failed.has(step.needs)) {
    console.log(`- ${step.name}: overgeslagen (${step.needs} faalde)`);
    failed.add(step.name);
    continue;
  }
  const logPath = resolve(logDir, `${step.name}.log`);
  const fd = openSync(logPath, 'w');
  const t0 = Date.now();
  const r = spawnSync(step.cmd[0], step.cmd.slice(1), { cwd: root, env, stdio: ['ignore', fd, fd] });
  closeSync(fd);
  const secs = Math.round((Date.now() - t0) / MS_PER_S);
  const lines = clean(readFileSync(logPath, 'utf8')).split('\n');
  const ok = r.status === 0;
  const note = lines.filter((l) => step.summary.test(l)).map((l) => l.trim()).slice(-2).join('; ');
  console.log(`- ${step.name}: ${ok ? 'groen' : 'ROOD'} (${secs} s)${note ? `: ${note}` : ''}`);
  if (!ok) {
    failed.add(step.name);
    const hits = lines.filter((l) => failLine.test(l)).slice(0, MAX_FAIL_LINES);
    const show = hits.length ? hits : lines.filter((l) => l.trim()).slice(-TAIL_LINES);
    for (const l of show) console.log(`    ${l.trimEnd()}`);
    console.log(`    (meer in .werk/check/${step.name}.log)`);
  }
}
console.log(failed.size ? `ROOD: ${[...failed].join(', ')}` : 'Alles groen.');
process.exit(failed.size ? 1 : 0);
