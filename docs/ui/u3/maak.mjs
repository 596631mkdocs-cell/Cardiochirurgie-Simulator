// U3 screenshots (IC at the bed and prescribing, proposal B). Run from the repo root after `pnpm build`:
//   node docs/ui/u3/maak.mjs
// Writes docs/ui/u3/na/<name>.png. "Before" are the pictures in docs/ui/huidig/ (04, 06, 07, 11).
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
const file = 'file://' + resolve('dist/dienstsimulator.html');
const out = resolve('docs/ui/u3/na') + '/';
mkdirSync(out, { recursive: true });
const bed = async (p) => { const h = p.getByRole('dialog', { name: 'Overdracht' }); if (await h.isVisible().catch(() => false)) await h.getByRole('button', { name: 'Naar bed' }).click(); };
// V1 after 7 minutes, with a dobutamine syringe and a fluid bolus running, so the pole holds three pumps and a bag.
const v1 = async (p) => {
  await bed(p);
  await p.evaluate(() => { const r = window.dsim.runner(); r.act({ type: 'infusion_set', drug: 'dobutamine', dose: 5 }); r.act({ type: 'fluid_bolus', fluid: 'kristalloid', volumeMl: 500, durationS: 900 }); });
  await p.evaluate(() => window.dsim.fastForward(420));
  await p.waitForTimeout(6500);
};
const tab = (name) => async (p) => { await p.getByRole('tab', { name }).click(); await p.waitForTimeout(500); };
const shots = [
  ['01-aan-bed', '#/ic/V1', v1],
  ['02-voorschrijven', '#/ic/V1', async (p) => { await v1(p); await p.getByRole('button', { name: 'Voorschrijven' }).click(); await p.waitForTimeout(500); }],
  ['03-medicatie', '#/ic/V1', async (p) => { await v1(p); await tab('Medicatie')(p); }],
  ['04-trends', '#/ic/V1', async (p) => { await v1(p); await tab('Trends')(p); }],
  ['05-paneel-dicht', '#/ic/V1', async (p) => { await v1(p); await p.getByRole('tabpanel').getByRole('button', { name: 'Sluiten' }).click(); await p.waitForTimeout(6500); }],
  ['06-overzicht', '#/ic/V1', async (p) => { await v1(p); await tab('Overzicht')(p); }],
  ['07-reanimatie', '#/ic/V8', async (p) => { await bed(p); await p.evaluate(() => window.dsim.fastForward(70)); await p.getByRole('button', { name: 'Ritme en reanimatie' }).click(); await p.waitForTimeout(5000); }],
  ['08-collega-bellen', '#/ic/V2', async (p) => { await bed(p); await p.waitForTimeout(1500); await p.getByRole('button', { name: 'Collega bellen' }).click(); await p.waitForTimeout(500); }],
  ['09-aan-bed-1024', '#/ic/V1', v1, [1024, 700]],
];
const b = await chromium.launch();
for (const [name, hash, act, size] of shots) {
  const [width, height] = size ?? [1366, 768];
  const ctx = await b.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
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
