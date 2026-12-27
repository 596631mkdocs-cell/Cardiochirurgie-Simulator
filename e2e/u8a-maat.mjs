// UI round U8a: the layout of the lab on desktop and tablet, and of the demo bar on the review screen, as measured on the
// code before U8a. `node e2e/u8a-maat.mjs --schrijf` writes the reference (only on the base of the round);
// without the flag it compares the current build with it and stops with an error code on a difference.
// The base build can be given with `--build=<path to dienstsimulator.html>`.
//
// The parts of the lab follow the grid, so their places are the same on every machine. The parts of the demo bar follow
// the width of their text, and that differs per machine (font hinting: 293.1 px here, 296 px in the CI, for the same
// code). Their reference is therefore the old bar itself: its elements with their styles, frozen on the base, and laid
// out in the page under test, in the same browser and on the same spot as the bar of today.
import { chromium } from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';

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

const BAR_PARTS = { step: '.demo-step', text: '.demo-text', time: '.demo-time', next: '.demobar .btn.primary', stop: '.demobar .btn.ghost' };
/** What decides the place and size of the demo bar and its parts; sizes that follow from the text are left out. */
const LAYOUT = ['display', 'position', 'box-sizing', 'flex-direction', 'flex-wrap', 'flex-grow', 'flex-shrink', 'flex-basis', 'align-items', 'align-self', 'align-content', 'justify-content', 'order', 'row-gap', 'column-gap',
  'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left', 'border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width', 'border-top-style', 'border-right-style', 'border-bottom-style', 'border-left-style',
  'min-width', 'min-height', 'max-width', 'max-height', 'overflow-x', 'overflow-y', 'vertical-align', 'float', 'transform',
  'font-family', 'font-size', 'font-weight', 'font-style', 'font-stretch', 'font-variant-numeric', 'font-feature-settings', 'font-kerning', 'line-height', 'letter-spacing', 'word-spacing', 'text-transform', 'text-indent', 'text-align', 'white-space', 'overflow-wrap', 'word-break', 'hyphens'];

/** The demo bar as a tree of elements, each with its own layout styles and text. */
const freezeBar = (p) => p.evaluate(({ parts, layout }) => {
  const freeze = (e) => {
    const s = getComputedStyle(e);
    const part = Object.keys(parts).find((k) => e.matches(parts[k]));
    return { tag: e.tagName.toLowerCase(), ...(part ? { part } : {}), style: Object.fromEntries(layout.map((k) => [k, s.getPropertyValue(k)])), nodes: [...e.childNodes].map((n) => (n.nodeType === 3 ? n.textContent : freeze(n))) };
  };
  return freeze(document.querySelector('.demobar'));
}, { parts: BAR_PARTS, layout: LAYOUT });

/** The bar of today and the frozen bar, laid out one after the other on the same spot of the same page. */
const bothBars = (p, frozen) => p.evaluate(({ parts, frozen }) => {
  const bar = document.querySelector('.demobar');
  const round = (e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map((v) => Math.round(v * 10) / 10); };
  const now = { bar: round(bar) };
  for (const [k, s] of Object.entries(parts)) { const e = document.querySelector(s); if (e?.getClientRects().length) now[k] = round(e); }
  const found = {};
  const build = (n) => {
    const e = document.createElement(n.tag);
    for (const [k, v] of Object.entries(n.style)) e.style.setProperty(k, v, 'important');
    // The clock runs: the old bar gets the time that the bar of today shows.
    if (n.part === 'time') e.textContent = document.querySelector(parts.time).textContent;
    else e.append(...n.nodes.map((c) => (typeof c === 'string' ? c : build(c))));
    if (n.part) found[n.part] = e;
    return e;
  };
  const old = build(frozen);
  const display = bar.style.display;
  bar.style.display = 'none';
  bar.before(old);
  const ref = { bar: round(old) };
  for (const [k, e] of Object.entries(found)) ref[k] = round(e);
  old.remove();
  bar.style.display = display;
  return { ref, now };
}, { parts: BAR_PARTS, frozen });

/** `frozen`: the bars of the base; without it (writing the reference) the bars of this build are frozen. */
export async function measure(b, file, frozen) {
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
    const name = `${w}x${h} demobalk review`;
    out[name] = frozen ? await bothBars(p, frozen[name]) : await freezeBar(p);
    await ctx.close();
  }
  return out;
}

/** Every place that differs, is missing or is new. */
export function differences(ref, now) {
  const out = [];
  for (const k of new Set([...Object.keys(ref), ...Object.keys(now)])) {
    // A demo bar carries its own reference, measured in the same browser.
    const [old, cur] = now[k]?.ref ? [now[k].ref, now[k].now] : [ref[k] ?? {}, now[k] ?? {}];
    for (const s of new Set([...Object.keys(old), ...Object.keys(cur)])) {
      const a = old[s], c = cur[s];
      if (!a || !c || a.some((v, i) => Math.abs(v - c[i]) > TOLERANCE)) out.push(`${k} ${s}: ${JSON.stringify(a ?? null)} -> ${JSON.stringify(c ?? null)}`);
    }
  }
  return out;
}

export const readRef = () => JSON.parse(readFileSync(REF, 'utf8'));

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const b = await chromium.launch({ args: process.argv.filter((a) => a.startsWith('--font-')) });
  const build = process.argv.find((a) => a.startsWith('--build='))?.slice('--build='.length) ?? new URL('../dist/dienstsimulator.html', import.meta.url).pathname;
  const write = process.argv.includes('--schrijf');
  const now = await measure(b, `file://${build}`, write ? undefined : readRef());
  await b.close();
  if (write) {
    writeFileSync(REF, JSON.stringify(now, null, 1) + '\n');
    console.log(`Referentie geschreven: ${Object.keys(now).length} schermen`);
  } else {
    const diff = differences(readRef(), now);
    console.log(diff.length ? diff.join('\n') : 'Gelijk aan de referentie');
    process.exit(diff.length ? 1 : 0);
  }
}
