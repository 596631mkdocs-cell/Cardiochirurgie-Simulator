// Inventory of screenshots of the current app (1366x768). Run from the repo root: node docs/ui/huidig/maak.mjs [nr ...]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
const file = 'file://' + resolve('dist/dienstsimulator.html');
const out = resolve('docs/ui/huidig') + '/';
mkdirSync(out, { recursive: true });
const only = process.argv.slice(2);
const bed = async (p) => { const h = p.getByRole('dialog', { name: 'Overdracht' }); if (await h.isVisible().catch(() => false)) await h.getByRole('button', { name: 'Naar bed' }).click(); };
const pause = (p) => p.getByRole('button', { name: 'Simulatie pauzeren' }).click();
const tab = (p) => p.getByRole('tab', { name: /^Uitslagen/ }).click();
const debrief = async (p) => { await p.locator('details.ref-runs summary').first().click(); await p.getByRole('button', { name: 'Voorbeeldrun goed' }).first().click(); await p.waitForTimeout(1500); };
const okStart = async (p) => { await p.getByRole('radio', { name: /T1/ }).click(); await p.getByText(/Ruisvloermeting/).waitFor({ state: 'detached', timeout: 40000 }); await p.getByRole('radio', { name: /Loep/ }).click(); };
const okStitch = async (p) => {
  await okStart(p);
  const pose = (c, t) => p.evaluate(([c, t]) => window.dsimOk.pose(c, t), [c, t]);
  await pose([-4, 6, -2], 190); await p.waitForTimeout(300);
  for (let th = 190; th <= 265; th += 2) { await pose([-4, 1, 0], th); await p.waitForTimeout(120); }
  for (let i = 1; i <= 8; i++) { await pose([-4 + (1.6 * i) / 8, 1, 0], 265); await p.waitForTimeout(120); }
  await p.waitForTimeout(600);
};
// [nr, name, hash, act, opts]
const shots = [
  [1, 'startmenu', '#/'],
  [2, 'ic-casuslijst', '#/ic'],
  [3, 'ic-overdracht', '#/ic/V2', async (p) => { await p.waitForTimeout(800); }],
  [4, 'ic-aan-bed', '#/ic/V1', async (p) => { await bed(p); await p.evaluate(() => window.dsim.fastForward(420)); await p.waitForTimeout(6500); }],
  [5, 'ic-monitor-klein', '#/ic/V1', async (p) => { await bed(p); await p.evaluate(() => window.dsim.fastForward(420)); await p.waitForTimeout(6500); }],
  [6, 'ic-monitor-groot', '#/ic/V1', async (p) => { await bed(p); await p.evaluate(() => window.dsim.fastForward(420)); await p.waitForTimeout(3000); await p.getByRole('button', { name: 'Monitor vergroten' }).click(); await p.waitForTimeout(3500); }],
  [7, 'voorschrijven', '#/ic/V3', async (p) => { await bed(p); await p.waitForTimeout(1500); await p.getByRole('button', { name: 'Voorschrijven' }).click(); await p.waitForTimeout(400); }],
  [8, 'voorschrijven-dobutamine', '#/ic/V3', async (p) => {
    await bed(p); await p.waitForTimeout(1500); await p.getByRole('button', { name: 'Voorschrijven' }).click();
    const rx = p.getByRole('dialog', { name: 'Voorschrijven' });
    await rx.getByLabel('Zoek middel of product').fill('dobutamine');
    await rx.locator('tr[data-item="dobutamine"]').getByLabel('Dosis Dobutamine in µg/kg/min').fill('5');
    await p.waitForTimeout(400);
  }],
  [9, 'uitslagen', '#/ic/V6', async (p) => { await bed(p); await pause(p); await p.evaluate(() => { const r = window.dsim.runner(); r.runFor(60); r.act({ type: 'lab_request', test: 'cxr' }); r.act({ type: 'lab_request', test: 'ecg' }); r.runFor(905); }); await tab(p); await p.waitForTimeout(1500); }],
  [10, 'interpretatie-dialoog', '#/ic/V6', async (p) => { await bed(p); await pause(p); await p.evaluate(() => { const r = window.dsim.runner(); r.runFor(60); r.act({ type: 'lab_request', test: 'cxr' }); r.runFor(905); }); await tab(p); await p.getByRole('button', { name: 'Interpretatie vastleggen' }).first().click(); await p.waitForTimeout(600); }],
  [11, 'reanimatie-arrest', '#/ic/V8', async (p) => { await bed(p); await p.evaluate(() => window.dsim.fastForward(70)); await p.waitForTimeout(5000); }],
  [12, 'dialoog-ritme-reanimatie', '#/ic/V8', async (p) => { await bed(p); await p.evaluate(() => { const r = window.dsim.runner(); r.act({ type: 'rea_alarm' }); r.runFor(45); r.act({ type: 'cpr', on: true }); r.runFor(90); }); await p.waitForTimeout(1000); await p.getByRole('button', { name: 'Ritme en reanimatie' }).click(); await p.waitForTimeout(400); }],
  [13, 'pacing-avblok', '#/ic/K6', async (p) => { await bed(p); await p.evaluate(() => window.dsim.fastForward(80)); await p.waitForTimeout(5000); }],
  [14, 'dialoog-pacing', '#/ic/K6', async (p) => { await bed(p); await p.waitForTimeout(800); await p.getByRole('button', { name: 'Pacing', exact: true }).click(); await p.waitForTimeout(400); }],
  [15, 'scenario-afgelopen', '#/ic/V1', async (p) => { await bed(p); await p.evaluate(() => window.dsim.fastForward(window.dsim.runner().scenario.end_conditions.time_limit_s + 3600)); await p.getByRole('dialog', { name: /Scenario afgelopen|overleden/ }).waitFor({ timeout: 8000 }); await p.waitForTimeout(500); }],
  [16, 'debrief-bovenaan', '#/ic', debrief],
  [17, 'debrief-volledig', '#/ic', async (p) => { await debrief(p); const h = await p.evaluate(() => document.querySelector('main.debrief').scrollHeight); await p.setViewportSize({ width: 1366, height: h + 120 }); await p.waitForTimeout(800); }], // the debrief scrolls in an inner <main>, so fullPage does not work: grow the viewport instead
  [18, 'mdo-scherm', '#/mdo/M4', async (p) => { await p.waitForTimeout(600); }],
  [19, 'mdo-dialoog-aan-bed', '#/ic/V4', async (p) => {
    await bed(p); await p.evaluate(() => window.dsim.fastForward(600));
    const d = p.getByRole('dialog', { name: 'Overleg met het team (MDO)' }); await d.waitFor({ timeout: 5000 });
    await d.getByRole('radio', { name: 'Mechanische ondersteuning: IABP' }).click();
    await d.getByRole('textbox').fill('De output is laag en het lactaat stijgt; ik wil tijdig ondersteunen.'); await p.waitForTimeout(300);
  }],
  [20, 'ok-taakkeuze', '#/ok', async (p) => { await p.waitForTimeout(1500); }, { gl: true }],
  [21, 'ok-steek', '#/ok', okStitch, { gl: true }],
  [22, 'ok-resultaat', '#/ok', async (p) => { await okStitch(p); await p.evaluate(() => window.dsimOk.finish()); await p.getByRole('dialog', { name: 'Resultaat' }).waitFor({ timeout: 8000 }); await p.waitForTimeout(800); }, { gl: true }],
  [23, 'register', '#/register', async (p) => { await p.waitForTimeout(800); }],
  [24, 'review', '#/review/K1-schadelijk', async (p) => { await p.waitForTimeout(1500); }],
  [25, 'lab', '#/lab', async (p) => { await p.waitForTimeout(800); await p.locator('#sl-svr').fill('1.5'); await p.waitForTimeout(2500); }],
];
const plain = await chromium.launch();
const gl = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const report = [];
for (const [nr, name, hash, act, opts = {}] of shots) {
  if (only.length && !only.includes(String(nr))) continue;
  const fname = `${String(nr).padStart(2, '0')}-${name}.png`;
  let ok = false, last = '';
  for (let attempt = 1; attempt <= 2 && !ok; attempt++) {
    const p = await (opts.gl ? gl : plain).newPage({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1 });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    try {
      await p.goto(file + hash);
      await p.waitForTimeout(400);
      if (act) await act(p);
      await p.screenshot({ path: out + fname, fullPage: !!opts.fullPage });
      ok = true;
    } catch (e) { last = String(e.message).split('\n')[0]; }
    report.push({ nr, fname, attempt, ok, err: ok ? undefined : last, console: errors });
    await p.close();
  }
  console.log(fname, ok ? 'ok' : 'MISLUKT: ' + last, JSON.stringify(report.filter((r) => r.nr === nr).flatMap((r) => r.console)));
}
await plain.close(); await gl.close();

