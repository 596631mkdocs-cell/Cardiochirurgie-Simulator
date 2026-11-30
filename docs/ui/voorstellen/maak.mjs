// Screenshots of the static mockups: node docs/ui/voorstellen/maak.mjs [scherm ...]
// Writes <scherm>/<a|b|c>.png next to each HTML file (1366x768, the note box hidden).
import { chromium } from 'playwright';
import { readdirSync, existsSync } from 'node:fs';
const root = new URL('.', import.meta.url).pathname;
const only = process.argv.slice(2);
const b = await chromium.launch();
for (const dir of readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory())) {
  if (only.length && !only.includes(dir.name)) continue;
  for (const f of readdirSync(root + dir.name).filter((x) => /^[abc]\.html$/.test(x))) {
    const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto('file://' + root + dir.name + '/' + f);
    await p.addStyleTag({ content: '.note{display:none!important} *{animation:none!important}' });
    await p.waitForTimeout(200);
    const out = root + dir.name + '/' + f.replace('.html', '.png');
    await p.screenshot({ path: out });
    const over = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    console.log(dir.name + '/' + f, errors.length ? errors : 'ok', over ? 'HORIZONTAAL TE BREED' : '');
    await p.close();
  }
}
if (existsSync(root + '../basis-voorbeeld.html') && (!only.length || only.includes('basis'))) {
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  await p.goto('file://' + root + '../basis-voorbeeld.html');
  await p.screenshot({ path: root + '../basis-voorbeeld.png', fullPage: true });
  console.log('basis-voorbeeld ok');
}
await b.close();
