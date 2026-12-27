// Screenshots of the lab on a phone after U8a: node docs/ui/u8/maak.mjs (needs dist/dienstsimulator.html)
import { chromium } from 'playwright';
const file = 'file://' + new URL('../../../dist/dienstsimulator.html', import.meta.url).pathname;
const out = new URL('./', import.meta.url).pathname;
const b = await chromium.launch();
for (const [w, h] of [[844, 390], [667, 375]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
  const p = await ctx.newPage();
  await p.goto(file + '#/lab');
  await p.locator('#sl-svr').fill('1.6');
  await p.waitForTimeout(3000);
  await p.screenshot({ path: `${out}lab-guyton-${w}x${h}.png` });
  if (w === 844) {
    await p.getByRole('radio', { name: /^L3/ }).click();
    await p.getByRole('radio', { name: 'Verloop' }).click();
    await p.locator('#sl-svr').fill('1.6');
    await p.waitForTimeout(6000);
    await p.screenshot({ path: `${out}lab-verloop-${w}x${h}.png` });
  }
  await ctx.close();
}
await b.close();
