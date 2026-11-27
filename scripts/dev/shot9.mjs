// Ronde 9: schermafdrukken van naald en naaldvoerder: laden, in het weefsel, kaken bij het weefsel, loslaten en
// overpakken, uitdraaien, en de naaldkeuze. Gebruik: PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node scripts/dev/shot9.mjs [--loep]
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
const loep = process.argv.includes('--loep');
if (loep) await p.getByRole('radio', { name: /Loep/ }).click();
const pose = (c, theta) => p.evaluate(([c, t]) => window.dsimOk.pose(c, t), [c, theta]);
const state = () => p.evaluate(() => { const s = window.dsimOk.sim(); return { phase: s.phase, load: +s.force.tissue.toFixed(2), grip: s.grip, regrasps: s.regrasps, jaws: s.jawFaults, ev: s.events.slice(-2).map((e) => e.text.slice(0, 90)), sizes: window.dsimOk.sizes() }; });
const drive = async (from, to, c, step = 2, wait = 120) => {
  const n = Math.max(1, Math.ceil(Math.abs(to - from) / step));
  for (let i = 1; i <= n; i++) { await pose(c, from + ((to - from) * i) / n); await p.waitForTimeout(wait); }
};
const suffix = loep ? '-loep' : '';
const shot = async (name) => { await p.waitForTimeout(500); await p.screenshot({ path: out + name + suffix + '.png' }); console.log(name, JSON.stringify(await state())); };
const plan = await p.evaluate(() => window.dsimOk.planPad(2.6));
const c = plan.c;
await pose([c[0], c[1] + 6, c[2] - 2], plan.phiE - 10); await p.waitForTimeout(400);
await pose(c, plan.phiE - 10); await p.waitForTimeout(400);
await shot('ok-r9-geladen');
await drive(plan.phiE - 10, plan.phiE + 60, c);
await shot('ok-r9-in-weefsel');
await drive(plan.phiE + 60, plan.phiE + 84, c, 1);
await shot('ok-r9-kaken-bij-weefsel');
await p.keyboard.press('g'); await p.waitForTimeout(300);
await shot('ok-r9-losgelaten');
await p.keyboard.press('g'); await p.waitForTimeout(300);
await drive(plan.phiE + 84, plan.phiX + 25, c);
await shot('ok-r9-uitgestoken');
await p.keyboard.press('g'); await p.waitForTimeout(300);
await p.keyboard.press('g'); await p.waitForTimeout(300);
await drive(plan.phiX + 25, plan.phiX + 190, c, 3);
await shot('ok-r9-uitgedraaid');
await p.keyboard.press(' '); await p.waitForTimeout(500);
await shot('ok-r9-steek-klaar');
console.log('fouten in de pagina:', errors.length ? errors.join(' | ') : 'geen');
await b.close();
