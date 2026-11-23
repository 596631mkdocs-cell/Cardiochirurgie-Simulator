// Screenshots of each screen at laptop (1366×768) and large (1920×1080) size (§17.6 checklist).
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const file = 'file://' + new URL('../dist/dienstsimulator-R2.html', import.meta.url).pathname;
const out = new URL('../docs/screenshots/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const only = process.argv.slice(2);
const routes = [
  ['home', '#/'],
  ['lab-L1', '#/lab', async (p) => { await p.waitForTimeout(800); await p.locator('#sl-svr').fill('1.5'); await p.waitForTimeout(2500); }],
  ['lab-L3', '#/lab', async (p) => { await p.getByRole('radio', { name: /L3/ }).click(); await p.waitForTimeout(500); await p.locator('#sl-shunt').fill('0.25'); await p.waitForTimeout(2500); }],
  ['ic-list', '#/ic'],
  ['ic-V1', '#/ic/V1', async (p) => { await p.evaluate(() => window.dsim.fastForward(420)); await p.waitForTimeout(6500); }],
  ['ic-K1', '#/ic/K1', async (p) => { await p.evaluate(() => window.dsim.fastForward(170)); await p.waitForTimeout(6500); }],
  ['ic-V6', '#/ic/V6', async (p) => { await p.evaluate(() => window.dsim.fastForward(200)); await p.waitForTimeout(6500); }],
  ['dlg-med', '#/ic/V3', async (p) => { await p.waitForTimeout(1500); await p.getByRole('button', { name: 'Medicatie' }).click(); await p.waitForTimeout(400); }],
  ['dlg-fluid', '#/ic/V1', async (p) => { await p.waitForTimeout(1500); await p.getByRole('button', { name: 'Vocht en bloed' }).click(); await p.waitForTimeout(400); }],
  ['dlg-vent', '#/ic/K1', async (p) => { await p.waitForTimeout(1500); await p.getByRole('button', { name: 'Beademing' }).click(); await p.waitForTimeout(400); }],
  ['dlg-call', '#/ic/V4', async (p) => { await p.waitForTimeout(1500); await p.getByRole('button', { name: 'Team bellen' }).click(); await p.waitForTimeout(400); }],
  ['ic-V8-arrest', '#/ic/V8', async (p) => { await p.evaluate(() => window.dsim.fastForward(70)); await p.waitForTimeout(5000); }],
  ['ic-K6-avblok', '#/ic/K6', async (p) => { await p.evaluate(() => window.dsim.fastForward(80)); await p.waitForTimeout(5000); }],
  ['ic-V2-tamponade', '#/ic/V2', async (p) => { await p.evaluate(() => window.dsim.fastForward(900)); await p.waitForTimeout(5000); }],
  ['dlg-ritme', '#/ic/V5', async (p) => { await p.evaluate(() => window.dsim.fastForward(60)); await p.waitForTimeout(1500); await p.getByRole('button', { name: 'Ritme en reanimatie' }).click(); await p.waitForTimeout(400); }],
  ['dlg-procedures', '#/ic/V2', async (p) => { await p.waitForTimeout(1500); await p.getByRole('button', { name: 'Procedures' }).click(); await p.waitForTimeout(400); }],
  ['mdo', '#/mdo/M4', async (p) => { await p.waitForTimeout(400); }],
  ['ok-T1', '#/ok', async (p) => { await p.getByRole('radio', { name: /T1/ }).click(); await p.waitForTimeout(12000); }],
  ['debrief', '#/ic', async (p) => { await p.getByRole('button', { name: 'Voorbeeldrun goed' }).first().click(); await p.waitForTimeout(1500); }],
  ['review', '#/review/K1-schadelijk', async (p) => { await p.waitForTimeout(1500); }],
  ['register', '#/register', async (p) => { await p.waitForTimeout(800); }],
  ['ic-V1-herkomst', '#/ic/V1', async (p) => {
    await p.evaluate(() => localStorage.setItem('dsim.r1a.settings', JSON.stringify({ provenance: true })));
    await p.reload();
    await p.waitForTimeout(2500);
    await p.getByRole('button', { name: 'Herkomst van arteriële druk' }).click();
    await p.waitForTimeout(300);
  }],
];
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
for (const [w, h] of [[1366, 768], [1920, 1080]]) {
  for (const [name, hash, act] of routes) {
    if (only.length && !only.includes(name)) continue;
    const p = await b.newPage({ viewport: { width: w, height: h } });
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await p.goto(file + hash);
    await p.waitForTimeout(400);
    if (act) await act(p);
    // Overflow check: nothing may fall outside the viewport.
    const overflow = await p.evaluate(() => {
      const doc = document.documentElement;
      const bad = [];
      for (const el of document.querySelectorAll('body *')) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        const st = getComputedStyle(el);
        if (st.position === 'fixed' || st.visibility === 'hidden') continue;
        if (r.right > window.innerWidth + 1 || r.bottom > window.innerHeight + 1) {
          // ignore elements inside scrollable containers
          let q = el.parentElement, clipped = false;
          while (q) { const s = getComputedStyle(q); if (/(auto|scroll|hidden)/.test(s.overflow + s.overflowY + s.overflowX) && q !== document.body && q !== doc) { const qr = q.getBoundingClientRect(); if (qr.bottom <= window.innerHeight + 1 && qr.right <= window.innerWidth + 1) { clipped = true; break; } } q = q.parentElement; }
          if (!clipped) bad.push(`${el.tagName}.${el.className} ${Math.round(r.right)}x${Math.round(r.bottom)}`);
        }
      }
      return { scrollW: doc.scrollWidth, scrollH: doc.scrollHeight, bad: bad.slice(0, 8) };
    });
    await p.screenshot({ path: `${out}${name}-${w}x${h}.png` });
    console.log(name, `${w}x${h}`, 'errors:', errors.length ? errors : 'none', 'overflow:', JSON.stringify(overflow));
    await p.close();
  }
}
await b.close();
