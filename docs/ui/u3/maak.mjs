// U3 before/after screenshots (IC at the bed and prescribing). Run from the repo root after `pnpm build`:
//   node docs/ui/u3/maak.mjs <voor|na>
// Writes docs/ui/u3/<voor|na>/<name>.png. The same steps run on both builds; where the old and the new screen differ
// (monitor enlarged vs. panel closed), the step tries the new control first and falls back to the old one.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
const which = process.argv[2];
if (which !== 'voor' && which !== 'na') throw new Error('gebruik: node docs/ui/u3/maak.mjs <voor|na>');
const file = 'file://' + resolve('dist/dienstsimulator.html');
const out = resolve('docs/ui/u3', which) + '/';
mkdirSync(out, { recursive: true });
const bed = async (p) => { const h = p.getByRole('dialog', { name: 'Overdracht' }); if (await h.isVisible().catch(() => false)) await h.getByRole('button', { name: 'Naar bed' }).click(); };
const btn = (p, name) => p.getByRole('button', { name, exact: true }).first().click();
const first = async (p, names) => { for (const n of names) { const b = p.getByRole('button', { name: n, exact: true }); if (await b.count()) { await b.first().click(); return; } } };
const shots = [
  ['01-aan-bed', '#/ic/V1', [1366, 768], async (p) => { await bed(p); await p.evaluate(() => window.dsim.fastForward(420)); await p.waitForTimeout(6500); }],
  ['02-voorschrijven', '#/ic/V3', [1366, 768], async (p) => { await bed(p); await p.evaluate(() => { const r = window.dsim.runner(); r.act({ type: 'infusion_set', drug: 'dobutamine', dose: 5 }); }); await p.evaluate(() => window.dsim.fastForward(300)); await p.waitForTimeout(1500); await btn(p, 'Voorschrijven'); await p.waitForTimeout(3000); }],
  ['03-ritme-bij-stilstand', '#/ic/V8', [1366, 768], async (p) => { await bed(p); await p.evaluate(() => window.dsim.fastForward(70)); await p.waitForTimeout(1000); await p.getByRole('button', { name: 'Reanimatiesein geven' }).click(); await p.waitForTimeout(500); await btn(p, 'Ritme en reanimatie'); await p.waitForTimeout(4000); }],
  ['04-beademing', '#/ic/V2', [1366, 768], async (p) => { await bed(p); await p.waitForTimeout(1500); await btn(p, 'Beademing en zuurstof'); await p.waitForTimeout(3000); }],
  ['05-collega-bellen', '#/ic/V2', [1366, 768], async (p) => { await bed(p); await p.waitForTimeout(1500); await btn(p, 'Collega bellen'); await p.waitForTimeout(800); }],
  ['06-overzicht', '#/ic/V2', [1366, 768], async (p) => { await bed(p); await p.evaluate(() => window.dsim.fastForward(300)); await p.getByRole('tab', { name: 'Overzicht' }).click(); await p.waitForTimeout(4000); }],
  ['07-monitor-alleen', '#/ic/V1', [1366, 768], async (p) => { await bed(p); await p.evaluate(() => window.dsim.fastForward(420)); await first(p, ['Paneel sluiten', 'Monitor vergroten']); await p.waitForTimeout(6500); }],
  ['08-aan-bed-1024', '#/ic/V1', [1024, 700], async (p) => { await bed(p); await p.evaluate(() => window.dsim.fastForward(420)); await p.waitForTimeout(6500); }],
  ['09-voorschrijven-1024', '#/ic/V3', [1024, 700], async (p) => { await bed(p); await p.waitForTimeout(1500); await btn(p, 'Voorschrijven'); await p.waitForTimeout(3000); }],
];
const b = await chromium.launch();
for (const [name, hash, [w, h], act] of shots) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  try {
    await p.goto(file + hash);
    await p.waitForTimeout(400);
    if (act) await act(p);
    await p.screenshot({ path: out + name + '.png' });
    console.log(name, 'ok');
  } catch (e) { console.log(name, 'MISLUKT', String(e.message).split('\n')[0]); }
  await ctx.close();
}
await b.close();
