// Ronde 3: schermafdrukken van de nieuwe uitslagweergaven (ECG-strook, thoraxfoto, echo) en het interpretatievenster.
// Gebruik: PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node scripts/dev/shot3.mjs [uitvoermap]
import { chromium } from 'playwright';

const out = process.argv[2] ?? '/tmp/shots3';
const file = 'file://' + new URL('../../dist/dienstsimulator.html', import.meta.url).pathname;
const browser = await chromium.launch();
const p = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const errors = [];
p.on('pageerror', (e) => errors.push(String(e)));
p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

async function open(id) {
  await p.goto(file + '#/ic');
  await p.goto(file + `#/ic/${id}`);
  await p.waitForTimeout(300);
  await p.getByRole('dialog', { name: 'Overdracht' }).getByRole('button', { name: 'Naar bed' }).click();
  await p.getByRole('button', { name: 'Simulatie pauzeren' }).click();
}
async function run(steps) {
  for (const s of steps) {
    if (s.ff) await p.evaluate((n) => window.dsim.fastForward(n), s.ff);
    if (s.act) await p.evaluate((a) => window.dsim.runner().act(a), s.act);
  }
  await p.waitForTimeout(400);
}
async function shot(name, id, steps) {
  await open(id);
  await run(steps);
  await p.getByRole('tab', { name: /Uitslagen/ }).click();
  await p.waitForTimeout(300);
  await p.locator('.icu-side').screenshot({ path: `${out}/${name}-paneel.png` });
  const btn = p.getByRole('button', { name: 'Interpretatie vastleggen' }).first();
  if (await btn.count()) {
    await btn.click();
    await p.waitForTimeout(300);
    await p.getByRole('dialog').screenshot({ path: `${out}/${name}-venster.png` });
    await p.getByRole('button', { name: 'Annuleren' }).click();
  }
}
await shot('V5-ecg', 'V5', [{ ff: 60, act: { type: 'lab_request', test: 'ecg' } }, { ff: 100 }]);
await shot('K6-ecg', 'K6', [{ ff: 50, act: { type: 'lab_request', test: 'ecg' } }, { ff: 100 }]);
await shot('K7-ecg', 'K7', [{ ff: 60, act: { type: 'lab_request', test: 'ecg' } }, { ff: 100 }]);
await shot('K6-gepacet', 'K6', [{ ff: 50, act: { type: 'pacing_set', mode: 'DDD', rate: 120 } }, { ff: 10, act: { type: 'lab_request', test: 'ecg' } }, { ff: 100 }]);
await shot('V8-ecg', 'V8', [{ ff: 40, act: { type: 'lab_request', test: 'ecg' } }, { ff: 100 }]);
await shot('V6-cxr', 'V6', [{ ff: 60, act: { type: 'lab_request', test: 'cxr' } }, { ff: 910 }]);
await shot('K1-cxr', 'K1', [{ ff: 10, act: { type: 'lab_request', test: 'cxr' } }, { ff: 910 }]);
await shot('V2-echo', 'V2', [{ ff: 200, act: { type: 'lab_request', test: 'echo' } }, { ff: 610 }]);
await shot('V4-co', 'V4', [{ ff: 60, act: { type: 'lab_request', test: 'co' } }, { ff: 130 }]);
console.log(errors.length ? `FOUTEN:\n${errors.join('\n')}` : 'geen fouten in de console');
await browser.close();
