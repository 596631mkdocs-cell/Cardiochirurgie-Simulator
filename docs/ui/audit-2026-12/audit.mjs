// Rendered audit of every screen: axe (WCAG 2.2 AA), overflow, small targets, small text, screenshots,
// and the Impeccable detector attached over CDP to the same page state. Not part of pnpm check.
// Usage: in a scratch folder `npm i impeccable axe-core`; serve dist/ over http (python3 -m http.server 8765);
//   IMPTOOL=<scratch folder> CI=1 node docs/ui/audit-2026-12/audit.mjs http://127.0.0.1:8765/dienstsimulator.html [screen ...]
// Writes report.json and shots/ next to OUT (default: the current folder).
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const TOOL = process.env.IMPTOOL ?? '.';
const AXE = readFileSync(`${TOOL}/node_modules/axe-core/axe.min.js`, 'utf8');
const IMP = `${TOOL}/node_modules/.bin/impeccable`;
const base = process.argv[2]; // http://127.0.0.1:PORT/dienstsimulator.html
const out = (process.env.OUT ?? process.cwd()) + '/';
mkdirSync(out + 'shots', { recursive: true });
const bed = async (p) => { const h = p.getByRole('dialog', { name: 'Overdracht' }); if (await h.isVisible().catch(() => false)) await h.getByRole('button', { name: 'Naar bed' }).click(); };
const screens = [
  ['start', '#/'],
  ['ic-lijst', '#/ic'],
  ['ic-overdracht', '#/ic/V2', async (p) => { await p.waitForTimeout(800); }],
  ['ic-bed', '#/ic/V1', async (p) => { await bed(p); await p.evaluate(() => window.dsim.fastForward(420)); await p.waitForTimeout(3000); }],
  ['debrief', '#/ic', async (p) => { await p.locator('details.ref-runs summary').first().click(); await p.getByRole('button', { name: 'Voorbeeldrun goed' }).first().click(); await p.waitForTimeout(1500); }],
  ['mdo', '#/mdo/M4', async (p) => { await p.waitForTimeout(400); }],
  ['ok', '#/ok', async (p) => { await p.waitForTimeout(3000); }],
  ['lab', '#/lab', async (p) => { await p.waitForTimeout(1500); }],
  ['review', '#/review/K1-schadelijk', async (p) => { await p.waitForTimeout(1500); }],
  ['register', '#/register', async (p) => { await p.waitForTimeout(800); }],
  ['dienst', '#/dienst', async (p) => { await p.waitForTimeout(800); }],
];
const sizes = [[1366, 768], [1920, 1080], [1024, 768], [844, 390]];
const only = process.argv.slice(3);
const b = await chromium.launch({ args: ['--remote-debugging-port=9333', '--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const report = {};
for (const [name, hash, act] of screens) {
  if (only.length && !only.includes(name)) continue;
  report[name] = {};
  for (const [w, h] of sizes) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    await p.goto(base + hash);
    await p.waitForTimeout(500);
    try { if (act) await act(p); } catch (e) { errors.push('act: ' + e.message.split('\n')[0]); }
    await p.screenshot({ path: `${out}shots/${name}-${w}x${h}.png` });
    await p.addScriptTag({ content: AXE });
    const axe = await p.evaluate(async () => {
      const r = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] } });
      return r.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, help: v.help, eg: v.nodes.slice(0, 3).map((x) => x.target.join(' ') + ' :: ' + (x.failureSummary || '').split('\n').slice(1, 2).join(' ')) }));
    });
    const geo = await p.evaluate(() => {
      const vis = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; };
      const docOverflow = document.documentElement.scrollWidth - innerWidth;
      const ctrls = [...document.querySelectorAll('button, a[href], input, select, textarea, [role=button], [role=tab], [role=radio], summary')].filter(vis);
      const small = ctrls.filter((e) => { const r = e.getBoundingClientRect(); return (r.width < 24 || r.height < 24) && !(e.tagName === 'INPUT' && ['checkbox', 'radio', 'range'].includes(e.type)); }).map((e) => { const r = e.getBoundingClientRect(); return `${e.tagName.toLowerCase()}.${[...e.classList].join('.')} "${(e.innerText || e.value || e.getAttribute('aria-label') || '').trim().slice(0, 24)}" ${Math.round(r.width)}x${Math.round(r.height)}`; });
      const under44 = ctrls.filter((e) => { const r = e.getBoundingClientRect(); return r.height < 40; }).length;
      const texts = [];
      const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const seen = new Set();
      while (tw.nextNode()) { const el = tw.currentNode.parentElement; if (!el || seen.has(el) || !tw.currentNode.textContent.trim() || !vis(el)) continue; seen.add(el); const fs = parseFloat(getComputedStyle(el).fontSize); if (fs < 12 && !el.closest('.sr-only')) texts.push(`${el.tagName.toLowerCase()}.${[...el.classList].join('.')} ${fs}px "${tw.currentNode.textContent.trim().slice(0, 20)}"`); }
      const clipped = [...document.querySelectorAll('body *')].filter((e) => { if (!vis(e)) return false; const r = e.getBoundingClientRect(); return r.right > innerWidth + 1 && getComputedStyle(e).position !== 'fixed'; }).filter((e) => { let a = e.parentElement; while (a && a !== document.body) { const s = getComputedStyle(a); if (/(auto|scroll|hidden)/.test(s.overflowX)) { const ar = a.getBoundingClientRect(); if (ar.right <= innerWidth + 1) return false; } a = a.parentElement; } return true; }).slice(0, 5).map((e) => `${e.tagName.toLowerCase()}.${[...e.classList].join('.')} r=${Math.round(e.getBoundingClientRect().right)}`);
      return { docOverflow, ctrls: ctrls.length, small: [...new Set(small)].slice(0, 12), smallN: small.length, under40: under44, tinyText: [...new Set(texts)].slice(0, 10), tinyN: texts.length, clipped };
    });
    let imp = null;
    if (w === 1366 || w === 844) {
      try {
        const marker = `audit-${name}-${w}`;
        await p.evaluate((m) => { document.title = m; }, marker);
        const res = execFileSync(IMP, ['detect', '--cdp', '9333', '--target', marker, '--json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 120000 });
        imp = JSON.parse(res);
      } catch (e) { const so = e.stdout?.toString() ?? ''; try { imp = JSON.parse(so); } catch { imp = { error: (e.stderr?.toString() || e.message).slice(0, 300) }; } }
      if (Array.isArray(imp)) imp = imp.map((f) => ({ rule: f.antipattern ?? f.rule ?? f.id, snippet: (f.snippet ?? '').slice(0, 120), sel: f.selector ?? f.element ?? '' }));
    }
    report[name][`${w}x${h}`] = { errors, axe, geo, imp };
    console.log(name, w, 'axe', axe.map((v) => `${v.id}:${v.n}`).join(' '), '| overflow', geo.docOverflow, '| small', geo.smallN, '| tiny', geo.tinyN, '| imp', Array.isArray(imp) ? imp.length : JSON.stringify(imp)?.slice(0, 80), errors.length ? '| ERR ' + errors.join(';').slice(0, 120) : '');
    await ctx.close();
  }
}
writeFileSync(`${out}report.json`, JSON.stringify(report, null, 1));
await b.close();
