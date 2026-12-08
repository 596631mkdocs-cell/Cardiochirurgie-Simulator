// Evaluate every distinct Math call of a Node replay (node.ts -- alle) again in the Chromium of Playwright.
//   node scripts/dev/replay-gepaard/chromium-herreken.mjs <alle.json> <uit.json>
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';

const [alle, uit] = process.argv.slice(2);
const a = JSON.parse(readFileSync(alle, 'utf8'));
const b = await chromium.launch();
const p = await b.newPage();
const perFunctie = {};
const anders = [];
const CHUNK = 50000;
for (let i = 0; i < a.calls.length; i += CHUNK) {
  const part = a.calls.slice(i, i + CHUNK);
  const r = await p.evaluate((calls) => {
    const out = [];
    for (const [key, daar] of calls) {
      const bar = key.indexOf('|');
      const f = key.slice(0, bar);
      const args = JSON.parse(key.slice(bar + 1));
      const hier = Math[f](...args);
      out.push(Object.is(hier, daar) ? null : hier);
    }
    return out;
  }, part);
  part.forEach(([key, daar], j) => {
    const f = key.slice(0, key.indexOf('|'));
    const c = (perFunctie[f] ??= { n: 0, anders: 0 });
    c.n++;
    if (r[j] !== null) { c.anders++; anders.push({ f, args: JSON.parse(key.slice(key.indexOf('|') + 1)), daar, hier: r[j] }); }
  });
}
const omgeving = `Chromium ${b.version()}`;
await b.close();
writeFileSync(uit, JSON.stringify({ daar: a.omgeving, hier: omgeving, perFunctie, anders }));
console.log(`${a.omgeving} opnieuw in ${omgeving}:`);
for (const [f, c] of Object.entries(perFunctie)) console.log(`  Math.${f}: ${c.n} aanroepen, ${c.anders} met een andere uitkomst`);
