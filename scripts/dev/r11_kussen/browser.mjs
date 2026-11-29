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

// The configurations to measure: [label, cell (mm), fixed step (ms)]. The pad model is the one of proeven.ts.
const { PAD, BROWSER_CASES } = await import('./kussen.mjs');
const cases = short ? BROWSER_CASES.filter((c) => c.kort) : BROWSER_CASES;

const browser = await chromium.launch({ headless: !headed, args: realGpu ? ['--ignore-gpu-blocklist', '--enable-gpu'] : [] });
const rows = [];
for (const viewport of [{ width: 1366, height: 768 }]) {
  for (const throttle of [1, 2, 4]) {
    for (const c of cases) {
      if (throttle > 1 && !c.rem) continue;
      const page = await browser.newPage({ viewport });
      page.on('pageerror', (e) => console.log('paginafout:', e.message));
      await page.goto('file://' + resolve(out, 'pagina.html'));
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
      const r = await page.evaluate((o) => window.r11.run(o), { cfg: { ...PAD, ...c.cfg }, h: c.hMs / 1000, maxSteps: c.maxSteps, seconds: short ? 3 : 5, workFrames: short ? 20 : 40 });
      rows.push({ label: c.label, hMs: c.hMs, throttle, ...r });
      const w = r.withDisplay, k = r.work;
      console.log(`${c.label} | rem ${throttle}× | ${r.nodes} knopen ${r.tets} tets ${r.triangles} driehoeken | beeld: ${w.fps.toFixed(1)}/s (mediaan ${w.frameMsMedian.toFixed(1)} ms, p95 ${w.frameMsP95.toFixed(1)} ms, afgekapt ${w.cappedFrames}/${w.frames}, simulatiesnelheid ${w.simSpeed.toFixed(2)}×) | werk per 60 Hz-beeld: fysica ${k.physicsMs.toFixed(2)} ms (${k.stepsPerFrame} stappen), maas bijwerken ${k.updateMs.toFixed(2)} ms, tekenen ${k.drawMs.toFixed(2)} ms | ${r.gpu}`);
      await page.close();
    }
  }
}
await browser.close();
mkdirSync(resolve(root, '.werk/r11'), { recursive: true });
writeFileSync(resolve(root, '.werk/r11/browser.json'), JSON.stringify(rows, null, 1));
console.log('geschreven: .werk/r11/browser.json');
