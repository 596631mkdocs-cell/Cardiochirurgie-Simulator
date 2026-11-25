// Ronde 5: beeldsnelheid van het IC-scherm (patiënt, monitor, teampaneel) op beide formaten, headless met
// softwarerendering. Gebruik: PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node scripts/dev/fps_icu.mjs [casus]
import { chromium } from 'playwright';
const file = 'file://' + new URL('../../dist/dienstsimulator.html', import.meta.url).pathname;
const id = process.argv[2] ?? 'V2';
const browser = await chromium.launch();
for (const [w, h] of [[1366, 768], [1920, 1080]]) {
  const p = await browser.newPage({ viewport: { width: w, height: h } });
  await p.goto(`${file}#/ic/${id}`);
  const hand = p.getByRole('dialog', { name: 'Overdracht' });
  if (await hand.isVisible().catch(() => false)) await hand.getByRole('button', { name: 'Naar bed' }).click();
  // Speed up to 8× (the speed button cycles).
  for (let i = 0; i < 6; i++) {
    const b = p.getByRole('button', { name: /^Snelheid \d+ keer/ });
    if ((await b.textContent())?.trim() === '8×') break;
    await b.click();
  }
  await p.waitForTimeout(1500);
  const fps = await p.evaluate(() => new Promise((res) => {
    let n = 0;
    const t0 = performance.now();
    const tick = () => { n++; if (performance.now() - t0 < 4000) requestAnimationFrame(tick); else res(n / ((performance.now() - t0) / 1000)); };
    requestAnimationFrame(tick);
  }));
  const speed = await p.getByRole('button', { name: /^Snelheid \d+ keer/ }).textContent();
  console.log(`${w}x${h} ${id} snelheid ${speed?.trim()}: ${Math.round(fps)} beelden/s`);
  await p.close();
}
await browser.close();
