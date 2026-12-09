// The paired replay in the Chromium of Playwright: opens the built HTML file and prints its result.
//   node scripts/dev/replay-gepaard/build.mjs && node scripts/dev/replay-gepaard/chromium.mjs [file.html]
import { chromium } from 'playwright';
import { resolve } from 'node:path';

const file = resolve(process.argv[2] ?? '.werk/replay/replay-gepaard.html');
const b = await chromium.launch();
const p = await b.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
await p.goto(`file://${file}`);
await p.click('#standaard');
await p.waitForFunction(() => !/Bezig|Nog niets/.test(document.getElementById('uit').textContent), null, { timeout: 120000 });
console.log(`Chromium ${b.version()}`);
console.log(await p.locator('#uit').innerText());
if (errors.length) console.log('Fouten:', errors);
await b.close();
