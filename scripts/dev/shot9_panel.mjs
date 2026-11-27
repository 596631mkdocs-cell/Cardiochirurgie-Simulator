// Ronde 9: het paneel naald en naaldvoerder (schermafdruk van de zijbalk).
import { chromium } from 'playwright';
const file = 'file://' + new URL('../../dist/dienstsimulator.html', import.meta.url).pathname;
const out = new URL('../../docs/screenshots/', import.meta.url).pathname;
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1366, height: 900 } });
await p.goto(file + '#/ok');
await p.getByRole('radio', { name: /T1/ }).click();
await p.getByText(/Ruisvloermeting/).waitFor({ state: 'detached', timeout: 40000 });
const panel = p.locator('section, div').filter({ has: p.getByLabel('Naald en draad') }).last();
await p.getByLabel('Naald en draad').scrollIntoViewIfNeeded();
await p.waitForTimeout(400);
await p.locator('aside.ok-side').screenshot({ path: out + 'ok-r9-paneel.png' });
console.log(await p.getByLabel('Naald en draad').locator('option').allTextContents());
console.log(await p.locator('[data-testid="ok-needle"]').innerText());
console.log(await p.locator('[data-testid="ok-holder"]').innerText());
await b.close();
