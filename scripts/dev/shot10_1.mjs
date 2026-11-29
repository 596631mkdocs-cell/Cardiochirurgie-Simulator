// Ronde 10.1: schermafdrukken van het pincet: in de beginstand naast de naaldvoerder, dicht, open op het weefsel (twee
// deuken) en naast de naald bij de uitsteek. Gebruik: PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node scripts/dev/shot10_1.mjs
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
const pose = (c, theta) => p.evaluate(([c, t]) => window.dsimOk.pose(c, t), [c, theta]);
const fpose = (q, yaw, pitch, turn) => p.evaluate(([q, y, t, r]) => window.dsimOk.forcepsPose(q, y ?? undefined, t ?? undefined, r ?? undefined), [q, yaw ?? null, pitch ?? null, turn ?? null]);
const state = () => p.evaluate(() => { const s = window.dsimOk.sim(); return { hand: window.dsimOk.hand(), phase: s.phase, f: s.forceps && { p: s.forceps.p.map((x) => +x.toFixed(2)), open: +s.forceps.open.toFixed(2) }, force: +s.forcepsForce.toFixed(2), dents: s.deform.forceps.length }; });
const shot = async (name) => { await p.waitForTimeout(600); await p.screenshot({ path: out + name + '.png' }); console.log(name, JSON.stringify(await state())); };
const drive = async (from, to, c, step = 2, wait = 110) => { const n = Math.max(1, Math.ceil(Math.abs(to - from) / step)); for (let i = 1; i <= n; i++) { await pose(c, from + ((to - from) * i) / n); await p.waitForTimeout(wait); } };
await shot('ok-r10-1-beginstand');
await p.getByRole('radio', { name: /Loep/ }).click();
const plan = await p.evaluate(() => window.dsimOk.planPad(2.0));
const c = plan.c;
await pose([c[0], c[1] + 6, c[2] - 2], plan.phiE - 10); await p.waitForTimeout(300);
await pose(c, plan.phiE - 10); await p.waitForTimeout(300);
await p.keyboard.press('2');
await fpose([c[0] - 3, 2, 5]);
await shot('ok-r10-1-open');
await p.keyboard.press('c');
await shot('ok-r10-1-dicht');
await p.keyboard.press('c'); await p.waitForTimeout(500);
// Open on the tissue just beyond where the tip will come out: two dents.
await fpose([c[0], -0.8, 5.2], 60, 60, 0);
await shot('ok-r10-1-op-het-weefsel');
// The needle through the tissue with regrasping while the forceps keeps pressing; the tip comes out next to it.
await p.keyboard.press('1');
await drive(plan.phiE - 10, plan.phiE + 40, c);
await p.keyboard.press('g'); await p.waitForTimeout(250);
await p.keyboard.press('g'); await p.waitForTimeout(250);
await drive(plan.phiE + 40, plan.phiX + 22, c);
await shot('ok-r10-1-naast-de-naald-bij-de-uitsteek');
console.log('fouten in de pagina:', errors.length ? errors.join(' | ') : 'geen');
await b.close();
