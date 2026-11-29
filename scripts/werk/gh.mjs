// Small helpers shared by the workflow scripts in this folder: repository slug and GitHub REST calls via `gh api`.
// REST only: `gh pr create` and other GraphQL-backed commands are not available in the cloud build sessions.
import { execFileSync } from 'node:child_process';

const DEFAULT_REPO = '596631mkdocs-cell/Cardiochirurgie-Simulator';
const CALL_TIMEOUT_MS = 20000;

export function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
}

export function repoSlug() {
  try {
    const m = /github\.com[:/]([^/]+\/[^/]+?)(?:\.git)?$/.exec(git(['remote', 'get-url', 'origin']));
    if (m) return m[1];
  } catch { /* fall through to the default */ }
  return DEFAULT_REPO;
}

/** GET (or another method with a JSON body) on the GitHub REST API; returns parsed JSON. Throws when gh fails. */
export function api(path, { method = 'GET', body } = {}) {
  const args = ['api', path, '--method', method];
  if (body !== undefined) args.push('--input', '-');
  const out = execFileSync('gh', args, {
    encoding: 'utf8',
    input: body === undefined ? undefined : JSON.stringify(body),
    stdio: ['pipe', 'pipe', 'pipe'],
    timeout: CALL_TIMEOUT_MS,
    maxBuffer: 32 * 1024 * 1024,
  });
  return out.trim() ? JSON.parse(out) : null;
}
