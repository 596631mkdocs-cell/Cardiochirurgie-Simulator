// U1 before/after screenshots (1366x768). Run from the repo root after `pnpm build`:
//   node docs/ui/u1/maak.mjs <voor|na>
// Writes docs/ui/u1/<voor|na>/<name>.png. The same steps run on both builds, so the pictures compare one to one.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
const which = process.argv[2];
if (which !== 'voor' && which !== 'na') throw new Error('gebruik: node docs/ui/u1/maak.mjs <voor|na>');
const file = 'file://' + resolve('dist/dienstsimulator.html');
const out = resolve('docs/ui/u1', which) + '/';
mkdirSync(out, { recursive: true });
const bed = async (p) => { const h = p.getByRole('dialog', { name: 'Overdracht' }); if (await h.isVisible().catch(() => false)) await h.getByRole('button', { name: 'Naar bed' }).click(); };
// Settings live in localStorage under dsim.r1a.settings (apps/web/src/storage.ts); unknown fields fall back to defaults.
const night = (on) => async (p) => { await p.evaluate((v) => { const k = 'dsim.r1a.settings'; const s = JSON.parse(localStorage.getItem(k) ?? '{}'); s.night = v; localStorage.setItem(k, JSON.stringify(s)); }, on); };
const shots = [
  ['01-startmenu', '#/'],
  ['02-ic-casuslijst', '#/ic'],
  ['03-ic-overdracht', '#/ic/V2', async (p) => { await p.waitForTimeout(800); }],
  ['04-ic-aan-bed', '#/ic/V1', async (p) => { await bed(p); await p.evaluate(() => window.dsim.fastForward(420)); await p.waitForTimeout(6500); }],
  ['05-voorschrijven', '#/ic/V3', async (p) => { await bed(p); await p.waitForTimeout(1500); await p.getByRole('button', { name: 'Voorschrijven' }).click(); await p.waitForTimeout(400); }],
  ['06-reanimatie-arrest', '#/ic/V8', async (p) => { await bed(p); await p.evaluate(() => window.dsim.fastForward(70)); await p.waitForTimeout(5000); }],
  ['07-ic-nachtstand', '#/ic/V1', async (p) => { await night(true)(p); await p.reload(); await p.waitForTimeout(400); await bed(p); await p.evaluate(() => window.dsim.fastForward(420)); await p.waitForTimeout(6500); }],
  ['08-debrief', '#/ic', async (p) => { await p.locator('details.ref-runs summary').first().click(); await p.getByRole('button', { name: 'Voorbeeldrun goed' }).first().click(); await p.waitForTimeout(1500); }],
  ['09-lab', '#/lab', async (p) => { await p.waitForTimeout(800); await p.locator('#sl-svr').fill('1.5'); await p.waitForTimeout(2500); }],
  ['10-register', '#/register', async (p) => { await p.waitForTimeout(800); }],
];
const b = await chromium.launch();
for (const [name, hash, act] of shots) {
  const ctx = await b.newContext({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 });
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
