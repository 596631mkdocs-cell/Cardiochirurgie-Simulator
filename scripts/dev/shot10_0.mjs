// Ronde 10.0: schermafdrukken van het herstel: de kaken stuiten op hun grens (M1), een naald die niet meer te pakken is
// (M3), de debrief met de belasting per bron (M2), en na de review van R10.0 een ingelezen export met de melding over
// een ouder model. Gebruik: PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node scripts/dev/shot10_0.mjs
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const file = 'file://' + new URL('../../dist/dienstsimulator.html', import.meta.url).pathname;
const out = new URL('../../docs/screenshots/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
const errors = [];
p.on('pageerror', (e) => errors.push(String(e)));
await p.goto(file + '#/ok');
await p.getByRole('radio', { name: /T1/ }).click();
await p.getByText(/Ruisvloermeting/).waitFor({ state: 'detached', timeout: 40000 });
await p.getByRole('radio', { name: /Loep/ }).click();
const pose = (c, theta) => p.evaluate(([c, t]) => window.dsimOk.pose(c, t), [c, theta]);
const state = () => p.evaluate(() => { const s = window.dsimOk.sim(); return { phase: s.phase, theta: +s.theta.toFixed(1), load: +s.force.tissue.toFixed(2), jaws: s.jawFaults, stopped: s.stopped, peaks: s.loadPeaks, ev: s.events.slice(-1).map((e) => e.text.slice(0, 110)) }; });
const drive = async (from, to, c, step = 2, wait = 120) => {
  const n = Math.max(1, Math.ceil(Math.abs(to - from) / step));
  for (let i = 1; i <= n; i++) { await pose(c, from + ((to - from) * i) / n); await p.waitForTimeout(wait); }
};
const shot = async (name) => { await p.waitForTimeout(600); await p.screenshot({ path: out + name + '.png' }); console.log(name, JSON.stringify(await state())); };
// M1: the standard needle loaded in the middle, turned on without letting go: the jaws stop at their limit.
const plan = await p.evaluate(() => window.dsimOk.planPad(2.0));
const c = plan.c;
await pose([c[0], c[1] + 6, c[2] - 2], plan.phiE - 10); await p.waitForTimeout(400);
await pose(c, plan.phiE - 10); await p.waitForTimeout(400);
await drive(plan.phiE - 10, plan.phiX, c);
await shot('ok-r10-0-kaken-stuiten');
// M3: the 7-0 needle in the same bite with the routine for regrasping: a free part these jaws cannot grasp.
await p.getByLabel('Naald en draad').selectOption('pp7_d9_rond');
await p.getByText(/Ruisvloermeting/).waitFor({ state: 'detached', timeout: 40000 });
await p.evaluate(() => {
  const s = window.dsimOk.sim();
  const b = window.dsimOk.planPad(2.0);
  // Up to the last letting go: the same motion as the hook for a whole bite, without the spacebar.
  window.dsimOk.pose(b.c, b.phiE - 8);
  return s.stitches.length;
});
await p.waitForTimeout(300);
const plan7 = await p.evaluate(() => window.dsimOk.planPad(2.0));
await drive(plan7.phiE - 8, plan7.phiE + 40, plan7.c, 2, 100);
await p.keyboard.press('g'); await p.waitForTimeout(250);
await p.keyboard.press('g'); await p.waitForTimeout(250);
await drive(plan7.phiE + 40, plan7.phiX, plan7.c, 2, 100);
await p.keyboard.press('g'); await p.waitForTimeout(400);
await shot('ok-r10-0-niet-te-pakken');
await p.keyboard.press(' '); await p.waitForTimeout(400);
await p.evaluate(() => window.dsimOk.finish());
await shot('ok-r10-0-debrief');
// Review R10.0: the same attempt read in as an export without a model version (as an export of R2.9 is): the message
// about the older model stands with the replayed attempt.
const { model, ...older } = JSON.parse(await p.evaluate(() => window.dsimOk.exportJson()));
await p.locator('[data-testid="ok-import-file"]').setInputFiles({ name: 'ok-T1-poses-r2-9.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(older)) });
await p.locator('[data-testid="ok-import"]').waitFor({ timeout: 5000 });
await p.locator('[data-testid="ok-import"]').scrollIntoViewIfNeeded();
console.log('ingelezen (model in de export was', model + '):', await p.locator('[data-testid="ok-import"]').innerText());
await shot('ok-r10-0-export-ingelezen');
console.log('fouten in de pagina:', errors.length ? errors.join(' | ') : 'geen');
await b.close();
