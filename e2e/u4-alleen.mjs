// Only the U4 checks from e2e/run.mjs, for quick work on the debrief (node e2e/u4-alleen.mjs).
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { debriefTexts } from './u4-debrieftekst.mjs';

const file = 'file://' + new URL('../dist/dienstsimulator.html', import.meta.url).pathname;
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`); };
const b = await chromium.launch();
const errors = [];
const src = readFileSync(new URL('./run.mjs', import.meta.url), 'utf8');
const start = src.indexOf('  // UI round U4 (proposal B');
const block = src.slice(src.lastIndexOf('{', start), src.indexOf("check('geen fouten in de console'"));
await new Function('b', 'errors', 'check', 'file', 'readFileSync', 'debriefTexts', 'U4_REF', `return (async () => ${block})();`)(b, errors, check, file, readFileSync, debriefTexts, new URL('./ref/u4-debrieftekst.json', import.meta.url));
check('geen fouten in de console', errors.length === 0, errors.slice(0, 3).join(' | '));
await b.close();
process.exit(results.some((r) => !r.ok) ? 1 : 0);
