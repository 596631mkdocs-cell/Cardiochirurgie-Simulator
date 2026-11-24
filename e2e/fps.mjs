// Rough frame-rate check of the IC screen (headless Chromium, software rendering): frames per second over 4 s.
import { chromium } from 'playwright';
const file = 'file://' + new URL('../dist/dienstsimulator.html', import.meta.url).pathname;
const b = await chromium.launch();
for (const [w, h] of [[1366, 768], [1920, 1080]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.goto(file + '#/ic/K1');
  await p.getByRole('dialog', { name: 'Overdracht' }).getByRole('button', { name: 'Naar bed' }).click();
  await p.waitForTimeout(1500);
  await p.getByRole('button', { name: /Snelheid/ }).click(); // 2×
  await p.getByRole('button', { name: /Snelheid/ }).click(); // 4×
  await p.getByRole('button', { name: /Snelheid/ }).click(); // 8×
  const fps = await p.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = (t) => { n++; if (t - t0 < 4000) requestAnimationFrame(f); else res((n * 1000) / (t - t0)); }; requestAnimationFrame(f); }));
  console.log(`${w}x${h}: ${fps.toFixed(1)} beelden/s bij 8× simulatiesnelheid`);
  await p.close();
}
await b.close();
