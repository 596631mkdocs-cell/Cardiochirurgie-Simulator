// Ronde 4: schermafdrukken van het voorschrijfpaneel, de opdrachten en de melding buiten het model.
// Gebruik: PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node scripts/dev/shot4.mjs [uitvoermap]
import { chromium } from 'playwright';

const out = process.argv[2] ?? '/tmp/shots4';
const file = 'file://' + new URL('../../dist/dienstsimulator.html', import.meta.url).pathname;
const browser = await chromium.launch();
const p = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
const errors = [];
p.on('pageerror', (e) => errors.push(String(e)));
p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

await p.goto(file + '#/ic');
await p.goto(file + '#/ic/V4');
await p.waitForTimeout(300);
await p.getByRole('dialog', { name: 'Overdracht' }).getByRole('button', { name: 'Naar bed' }).click();
await p.getByRole('button', { name: 'Simulatie pauzeren' }).click();
await p.evaluate(() => window.dsim.fastForward(120));
await p.getByRole('button', { name: 'Voorschrijven' }).click();
await p.waitForTimeout(300);
await p.getByRole('dialog', { name: 'Voorschrijven' }).screenshot({ path: `${out}/paneel.png` });
const d = p.getByRole('dialog', { name: 'Voorschrijven' });
await d.getByLabel('Zoek middel of product').fill('dobu');
await d.getByLabel('Dosis Dobutamine in µg/kg/min').fill('5');
await d.locator('tr[data-item="dobutamine"]').getByRole('button', { name: 'Opdragen' }).click();
await d.getByLabel('Zoek middel of product').fill('');
await d.getByRole('radio', { name: 'Ritme en reanimatie' }).click();
await d.getByLabel('Dosis Adenosine (bolus) in µg/kg').fill('100');
await d.locator('tr[data-item="adenosine"]').getByRole('button', { name: 'Opdragen' }).click();
await p.waitForTimeout(200);
await d.screenshot({ path: `${out}/paneel-niet-gemodelleerd.png` });
await d.locator('tr[data-item="adenosine"]').getByRole('button', { name: 'Toch opdragen' }).click();
await d.getByRole('button', { name: 'Klaar' }).click();
await p.evaluate(() => window.dsim.fastForward(200));
await p.waitForTimeout(500);
await p.screenshot({ path: `${out}/ic-opdrachten.png` });
await p.getByRole('button', { name: 'Beëindigen', exact: true }).click();
await p.getByRole('button', { name: 'Beëindigen en naar debrief' }).click();
await p.waitForTimeout(600);
await p.screenshot({ path: `${out}/debrief.png`, fullPage: true });
console.log(errors.length ? `FOUTEN:\n${errors.join('\n')}` : 'geen fouten in de console');
await browser.close();
