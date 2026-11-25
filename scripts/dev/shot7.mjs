// Ronde 7: schermafdrukken van één steek (indrukken, in het weefsel, zijwaarts, uitsteken, draad, schuin doorhalen).
// Gebruik: PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node scripts/dev/shot7.mjs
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
if (process.argv.includes('--loep')) await p.getByRole('radio', { name: /Loep/ }).click();
const pose = (c, theta) => p.evaluate(([c, t]) => window.dsimOk.pose(c, t), [c, theta]);
const state = () => p.evaluate(() => { const s = window.dsimOk.sim(); return { phase: s.phase, load: s.force.tissue, needle: s.force.needle, holes: s.holes.length, stitches: s.stitches.length, ev: s.events.slice(-2).map((e) => e.text) }; });
const drive = async (from, to, c, step = 2, wait = 140) => {
  const n = Math.max(1, Math.ceil(Math.abs(to - from) / step));
  for (let i = 1; i <= n; i++) { await pose(c, from + ((to - from) * i) / n); await p.waitForTimeout(wait); }
};
const suffix = process.argv.includes('--loep') ? '-loep' : '';
const shot = async (name) => { await p.waitForTimeout(500); await p.screenshot({ path: out + name + suffix + '.png' }); console.log(name, JSON.stringify(await state())); };
const c = [-4, 1, 0];
await pose([-4, 6, -2], 190); await p.waitForTimeout(400);
await pose(c, 190); await p.waitForTimeout(400);
await drive(190, 201, c, 1);
await shot('ok-r7-indrukken');
await drive(201, 265, c);
await shot('ok-r7-in-weefsel');
for (let i = 1; i <= 8; i++) { await pose([-4 + (1.6 * i) / 8, 1, 0], 265); await p.waitForTimeout(140); }
await shot('ok-r7-zijwaarts');
for (let i = 7; i >= 0; i--) { await pose([-4 + (1.6 * i) / 8, 1, 0], 265); await p.waitForTimeout(140); }
await drive(265, 350, c);
await shot('ok-r7-uittenten');
await drive(350, 490, c, 3);
await shot('ok-r7-draad');
for (let i = 1; i <= 20; i++) { await pose([-4, 1, -0.6 * i], 490); await p.waitForTimeout(160); }
await shot('ok-r7-doorhalen-schuin');
console.log('fouten in de pagina:', errors.length ? errors.join(' | ') : 'geen');
await b.close();
