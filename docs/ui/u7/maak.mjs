// Screenshots of the register after U7: node docs/ui/u7/maak.mjs (needs dist/dienstsimulator.html)
import { chromium } from 'playwright';
const file = 'file://' + new URL('../../../dist/dienstsimulator.html', import.meta.url).pathname;
const out = new URL('./', import.meta.url).pathname;
const b = await chromium.launch();
for (const [w, h] of [[1366, 768], [844, 390]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.goto(file + '#/register');
  await p.waitForTimeout(600);
  await p.screenshot({ path: `${out}na-${w}x${h}.png` });
  await p.close();
}
await b.close();
