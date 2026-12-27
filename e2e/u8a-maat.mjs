// UI round U8a: the layout of the lab on desktop and tablet, and of the demo bar on the review screen, as measured on the
// code before U8a. `node e2e/u8a-maat.mjs --schrijf` writes the reference (only on the base of the round);
// without the flag it compares the current build with it and stops with an error code on a difference.
import { chromium } from 'playwright';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

export const REF = new URL('./ref/u8a-lab.json', import.meta.url);
/** Largest difference that still counts as the same place (px). */
const TOLERANCE = 1;
const SIZES = [[1366, 768, false], [1920, 1080, false], [1024, 768, true]];
const PARTS = ['.toolbar', '.lab-grid', '.lab-controls', '.lab-sliders', '.explain', '.guyton-panel', '.guyton-panel svg', '.values-panel', '.lab-charts', '.charts-stack', '.l0-grid', '.l0-result'];

const rects = (p, sels) => p.evaluate((sels) => {
  const round = (e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 10) / 10); };
  const out = {};
  for (const s of sels) { const e = document.querySelector(s); if (e) out[s] = round(e); }
  document.querySelectorAll('.lab-controls input[type=range]').forEach((e) => { out[`#${e.id}`] = round(e); });
  return out;
}, sels);

/** Start the demo path from the home screen (its first step is the lab). */
export async function startDemo(p, file) {
  await p.goto(file + '#/');
  await p.locator('.start-demo').click();
  await p.locator('.demobar').waitFor();
}

export async function measure(b, file) {
  const out = {};
  for (const [w, h, touch] of SIZES) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch });
    const p = await ctx.newPage();
    await p.goto(file + '#/lab');
    for (const layer of ['L0', 'L1', 'L3']) {
      await p.getByRole('radio', { name: new RegExp(`^${layer}`) }).click();
      await p.waitForTimeout(400);
      out[`${w}x${h} ${layer}`] = await rects(p, PARTS);
    }
    await ctx.close();
  }
  for (const [w, h] of [[844, 390], [1366, 768]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage();
    await startDemo(p, file);
    for (const hash of ['#/ic/V1', '#/debrief', '#/review']) {
      await p.getByRole('button', { name: 'Volgende stap' }).click();
      await p.waitForFunction((x) => location.hash.startsWith(x), hash);
      if (hash === '#/ic/V1') await p.getByRole('dialog', { name: 'Overdracht' }).getByRole('button', { name: 'Naar bed' }).click();
    }
    await p.waitForTimeout(400);
    out[`${w}x${h} demobalk review`] = await rects(p, ['.demobar', '.demo-step', '.demo-text', '.demobar .btn.primary', '.demobar .btn.ghost']);
    await ctx.close();
  }
  return out;
}

/** Every place that differs, is missing or is new. */
export function differences(ref, now) {
  const out = [];
  for (const k of new Set([...Object.keys(ref), ...Object.keys(now)])) {
    for (const s of new Set([...Object.keys(ref[k] ?? {}), ...Object.keys(now[k] ?? {})])) {
      const a = ref[k]?.[s], c = now[k]?.[s];
      if (!a || !c || a.some((v, i) => Math.abs(v - c[i]) > TOLERANCE)) out.push(`${k} ${s}: ${JSON.stringify(a ?? null)} -> ${JSON.stringify(c ?? null)}`);
    }
  }
  return out;
}

export const readRef = () => JSON.parse(readFileSync(REF, 'utf8'));

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const b = await chromium.launch();
  const now = await measure(b, 'file://' + new URL('../dist/dienstsimulator.html', import.meta.url).pathname);
  await b.close();
  if (process.argv.includes('--schrijf')) {
    writeFileSync(REF, JSON.stringify(now, null, 1) + '\n');
    console.log(`Referentie geschreven: ${Object.keys(now).length} schermen`);
  } else {
    const diff = existsSync(REF) ? differences(readRef(), now) : ['geen referentie'];
    console.log(diff.length ? diff.join('\n') : 'Gelijk aan de referentie');
    process.exit(diff.length ? 1 : 0);
  }
}
