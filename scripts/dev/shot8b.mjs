// Ronde 8b: schermafdrukken van vrij oefenen in de OK (wat als bij één steek, opnieuw vanaf een steek, vergelijken).
// Gebruik: PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node scripts/dev/shot8b.mjs
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const file = 'file://' + new URL('../../dist/dienstsimulator.html', import.meta.url).pathname;
const out = new URL('../../docs/screenshots/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
const errors = [];
p.on('pageerror', (e) => errors.push(String(e)));
p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await p.goto(file + '#/ok');
await p.getByRole('radio', { name: /MA/ }).click();
await p.waitForTimeout(500);
await p.getByRole('button', { name: /Landmarks overslaan/ }).click();
await p.getByText(/Ruisvloermeting/).waitFor({ state: 'detached', timeout: 40000 }).catch(() => {});
const bite = (u, r, d, t) => p.evaluate(([u, r, d, t]) => { const m = window.dsimOk.ma(); return window.dsimOk.bite(u === 'uRT' ? m.annulus.uRT : u === 'uLT' ? m.annulus.uLT : u, r, d, t); }, [u, r, d, t]);
for (const x of [['uRT', 1, 3, -10], ['uLT', 1, 3, -10], [345, 2, 3, 0], [270, 2, 3, 0]]) { await bite(...x); await p.waitForTimeout(100); }
await p.getByRole('button', { name: 'Rij afronden' }).click();
await p.waitForTimeout(400);
await p.getByLabel('Kies een steek').selectOption('2');
await p.getByLabel('Kies een verandering').selectOption('naar_buiten');
await p.getByRole('button', { name: 'Berekenen' }).click();
await p.waitForTimeout(300);
await p.locator('[data-testid="ok-whatif"]').scrollIntoViewIfNeeded();
await p.screenshot({ path: out + 'ok-r8b-wat-als.png' });
console.log('wat als:', (await p.locator('[data-testid="ok-whatif"]').innerText()).replace(/\s+/g, ' ').slice(0, 300));
await p.getByRole('button', { name: 'Opnieuw vanaf steek 3' }).click();
await p.waitForTimeout(500);
await p.screenshot({ path: out + 'ok-r8b-opnieuw.png' });
console.log('zijkant:', (await p.locator('aside.ok-side').innerText()).match(/Je doet steek[^\n]*/)?.[0]);
for (const x of [[345, 1.5, 3, -10], [270, 2, 3, 0]]) { await bite(...x); await p.waitForTimeout(100); }
await p.getByRole('button', { name: 'Rij afronden' }).click();
await p.waitForTimeout(400);
await p.locator('[data-testid="ok-compare"]').scrollIntoViewIfNeeded();
await p.screenshot({ path: out + 'ok-r8b-vergelijken.png' });
console.log('vergelijken:', (await p.locator('[data-testid="ok-compare"]').innerText()).replace(/\s+/g, ' ').slice(0, 400));
console.log('fouten in de pagina:', errors.length ? errors.join(' | ') : 'geen');
await b.close();
