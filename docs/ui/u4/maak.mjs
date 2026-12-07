// Screenshots of the debrief after U4 (docs/rondes/ronde-U4.md). Usage: node docs/ui/u4/maak.mjs (needs the build).
import { chromium } from 'playwright';

const file = 'file://' + new URL('../../../dist/dienstsimulator.html', import.meta.url).pathname;
const out = new URL('.', import.meta.url).pathname;
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
await p.goto(file + '#/ic');
await p.locator('details.ref-runs summary').first().click();
await p.getByRole('button', { name: 'Voorbeeldrun goed' }).first().click();
await p.waitForSelector('main.debrief .outcome');
await p.mouse.move(1300, 700);
await p.waitForTimeout(600);
await p.screenshot({ path: `${out}01-in-het-kort.png` });
await p.locator('[data-target="d-tijdlijn"]').click();
await p.mouse.move(1300, 700);
await p.waitForTimeout(400);
await p.screenshot({ path: `${out}02-tijdlijn-via-inhoud.png` });
await b.close();
console.log('2 schermafdrukken in', out);
