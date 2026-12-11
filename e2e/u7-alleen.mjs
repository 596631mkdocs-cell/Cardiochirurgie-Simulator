// Only the U7 checks (register), on the current build: node e2e/u7-alleen.mjs
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

const file = 'file://' + new URL('../dist/dienstsimulator.html', import.meta.url).pathname;
const src = readFileSync(new URL('./run.mjs', import.meta.url), 'utf8');
const start = src.indexOf('  // UI round U7:');
const block = src.slice(src.lastIndexOf('{', start), src.indexOf('\n  await rctx.close();\n}\n', start) + '\n  await rctx.close();\n}\n'.length);
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`); };
const b = await chromium.launch();
await new Function('b', 'file', 'check', `return (async () => ${block})();`)(b, file, check);
await b.close();
process.exit(results.every((r) => r.ok) ? 0 : 1);
