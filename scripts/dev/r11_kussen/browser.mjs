// Ronde 11, meting: frames per second of the deformable pad in headless Chromium, per mesh fineness.
// Usage: node scripts/dev/r11_kussen/browser.mjs [--kort] [--gpu]
//   --kort  two mesh sizes only (a quick check)
//   --gpu   do not force software rendering (for a machine with a real GPU; add --kop to see the window)
// Builds pagina.html into .werk/r11/pagina/ (one file) and writes the numbers to .werk/r11/browser.json.
import { build } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../../..');
const out = resolve(root, '.werk/r11/pagina');
const short = process.argv.includes('--kort');
const realGpu = process.argv.includes('--gpu');
const headed = process.argv.includes('--kop');

await build({
  configFile: false, root: here, base: './', logLevel: 'warn',
  plugins: [viteSingleFile({ removeViteModuleLoader: true })],
  resolve: { alias: { three: resolve(root, 'apps/web/node_modules/three') } },
  build: { outDir: out, emptyOutDir: true, target: 'es2020', assetsInlineLimit: 100_000_000, chunkSizeWarningLimit: 5000, rollupOptions: { input: resolve(here, 'pagina.html') } },
});

// The configurations to measure are listed in kussen.mjs.
const { PAD, QS, BROWSER_CASES } = await import('./kussen.mjs');
const cases = short ? BROWSER_CASES.filter((c) => c.kort) : BROWSER_CASES;

console.log('| Geval | Venster | CPU-rem | Knopen | Driehoeken | Beelden/s | Beeld mediaan (ms) | Beeld p95 (ms) | Fysica per beeld, met scherm (ms) | Fysica per 60 Hz-beeld, mediaan (ms) | Idem, p95 (ms) | Maas bijwerken (ms) | Tekenen (ms) | Beelden/s zonder tekenen | Beelden boven het plafond |');
console.log('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
const browser = await chromium.launch({ headless: !headed, args: realGpu ? ['--ignore-gpu-blocklist', '--enable-gpu'] : [] });
const rows = [];
const variants = [{ throttle: 1, viewport: { width: 1366, height: 768 } }, { throttle: 2, viewport: { width: 1366, height: 768 } }, { throttle: 4, viewport: { width: 1366, height: 768 } }, { throttle: 1, viewport: { width: 640, height: 360 } }];
for (const v of variants) {
  for (const c of cases) {
    if (v.throttle > 1 && !c.rem) continue;
    if (v.viewport.width < 1366 && !c.klein) continue;
    const page = await browser.newPage({ viewport: v.viewport });
    page.on('pageerror', (e) => console.log('paginafout:', e.message));
    await page.goto('file://' + resolve(out, 'pagina.html'));
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: v.throttle });
    const hMs = c.hMs ?? QS.hMs, maxSteps = c.maxSteps ?? QS.maxSteps;
    const opts = { h: hMs / 1000, maxSteps, seconds: short ? 3 : 6, workFrames: short ? 24 : 48, ...(c.qs ? { qs: { mesh: c.qs, young: PAD.young, poisson: PAD.poisson, tearMode: 'glij' } } : { cfg: { ...PAD, ...c.cfg } }) };
    const r = await page.evaluate((o) => window.r11.run(o), opts);
    rows.push({ label: c.label, hMs, throttle: v.throttle, ...r });
    const w = r.withDisplay, k = r.work;
    console.log(`| ${c.label} | ${v.viewport.width}×${v.viewport.height} | ${v.throttle}× | ${r.nodes} | ${r.triangles} | ${w.fps.toFixed(1)} | ${w.frameMsMedian.toFixed(1)} | ${w.frameMsP95.toFixed(1)} | ${w.physicsMs.toFixed(1)} | ${k.physicsMs.toFixed(1)} | ${k.physicsMsP95.toFixed(1)} | ${k.updateMs.toFixed(1)} | ${k.drawMs.toFixed(1)} | ${(1000 / (k.physicsMs + k.updateMs)).toFixed(0)} | ${w.cappedFrames} van ${w.frames} |`);
    if (rows.length === 1) console.log(`(tekenaar: ${r.gpu})`);
    await page.close();
  }
}
await browser.close();
mkdirSync(resolve(root, '.werk/r11'), { recursive: true });
writeFileSync(resolve(root, '.werk/r11/browser.json'), JSON.stringify(rows, null, 1));
console.log('geschreven: .werk/r11/browser.json');
