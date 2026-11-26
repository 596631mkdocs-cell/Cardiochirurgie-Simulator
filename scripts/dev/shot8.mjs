// Ronde 8: schermafdrukken van taak MA (landmarks, één steek bij het rechter trigonum, de rij, anatomie en debrief).
// Gebruik: PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node scripts/dev/shot8.mjs [--loep]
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
await p.waitForTimeout(600);
const suffix = process.argv.includes('--loep') ? '-loep' : '';
const state = () => p.evaluate(() => { const m = window.dsimOk.ma(); const s = m.sim; return { stage: m.stage, phase: s.phase, load: +s.force.tissue.toFixed(2), stitches: m.stitches.length, hits: m.hits.map((h) => h.risk), ev: s.events.slice(-2).map((e) => e.text) }; });
const shot = async (name) => { await p.waitForTimeout(500); await p.screenshot({ path: out + name + suffix + '.png' }); console.log(name, JSON.stringify(await state())); };
await shot('ok-r8-landmarks');
// Point out the landmarks: the real place, except the left trigone (4 mm off).
const canvas = await p.locator('canvas.ok-canvas').boundingBox();
for (let i = 0; i < 6; i++) {
  const at = await p.evaluate(() => { const m = window.dsimOk.ma(); const id = m.currentLandmark; const q = m.annulus.landmarks[id]; return id === 'trigoon_links' ? [q[0] + 4, 0, q[2]] : q; });
  const xy = await p.evaluate((q) => window.dsimOk.project(q), at);
  await p.mouse.click(canvas.x + xy.x, canvas.y + xy.y);
  await p.waitForTimeout(250);
}
await shot('ok-r8-landmarks-klaar');
await p.getByText(/Ruisvloermeting/).waitFor({ state: 'detached', timeout: 40000 }).catch(() => {});
if (process.argv.includes('--loep')) await p.getByRole('radio', { name: /Loep/ }).click();
// One bite at the right trigone through the frame loop.
const plan = await p.evaluate(() => { const m = window.dsimOk.ma(); return window.dsimOk.plan(m.annulus.uRT, m.mv.bandTrigone, 3, -10, 1); });
const pose = (th) => p.evaluate(([b, t]) => window.dsimOk.pose(b.c, t, b.yaw, b.roll), [plan, th]);
const drive = async (from, to, step = 3, wait = 60) => { const n = Math.max(1, Math.ceil(Math.abs(to - from) / step)); for (let i = 1; i <= n; i++) { await pose(from + ((to - from) * i) / n); await p.waitForTimeout(wait); } };
await p.evaluate((b) => window.dsimOk.pose([b.c[0], b.c[1] + 4, b.c[2]], b.phiE - 8, b.yaw, b.roll), plan); await p.waitForTimeout(300);
await pose(plan.phiE - 8); await p.waitForTimeout(300);
await drive(plan.phiE - 8, plan.mid);
await shot('ok-r8-trigonum-in-weefsel');
await drive(plan.mid, plan.phiX + 12);
await drive(plan.phiX + 12, plan.phiX + 190, 4);
await p.keyboard.press(' ');
await shot('ok-r8-trigonum-klaar');
// Most of the row at once (one stitch short of the planned eight), one of them deep and tilted outward (coronary sinus).
for (const [u, r, d, t] of [['uLT', 1, 3, -10], [345, 1.5, 3, -10], [320, 2, 3, 0], [295, 2, 3, 0], [270, 2.5, 5, 35], [245, 2, 3, 0]]) {
  await p.evaluate(([u, r, d, t]) => { const m = window.dsimOk.ma(); return window.dsimOk.bite(u === 'uLT' ? m.annulus.uLT : u, r, d, t); }, [u, r, d, t]);
  await p.waitForTimeout(120);
}
await shot('ok-r8-rij');
await p.getByText('Anatomie onder het oppervlak tonen').click();
await shot('ok-r8-anatomie');
await p.getByRole('button', { name: 'Rij afronden' }).click();
await shot('ok-r8-debrief');
await p.locator('.ok-result').evaluate((el) => { el.scrollTop = el.scrollHeight; });
await shot('ok-r8-debrief-per-steek');
console.log('fouten in de pagina:', errors.length ? errors.join(' | ') : 'geen');
await b.close();
