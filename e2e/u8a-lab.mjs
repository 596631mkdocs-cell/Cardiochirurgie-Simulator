// UI round U8a (docs/rondes/ronde-U8.md): the physiology lab on a phone held in landscape. Called by run.mjs;
// `node e2e/u8a-lab.mjs` runs only these checks on the current build. The simulation is paused before anything is
// compared over time.
import { chromium } from 'playwright';
import { differences, measure, readRef, startDemo } from './u8a-maat.mjs';

const PHONES = [[667, 375], [740, 360], [844, 390], [932, 430]];
const VIEWS = ['Guyton', 'Waarden', 'Verloop'];
const SLIDER_COUNT = { L1: 4, L2: 6, L3: 12 };
const ROW_COUNT = { L1: 8, L2: 11, L3: 22 };
const CHART_COUNT = { L1: 4, L2: 6, L3: 6 };
const SHORT = 2500;

/** Geometry helpers inside the page: what is really in view, through every clipping ancestor. */
const HELPERS = () => {
  const clip = (e) => {
    const r = e.getBoundingClientRect();
    let [l, t, ri, bo] = [Math.max(0, r.left), Math.max(0, r.top), Math.min(innerWidth, r.right), Math.min(innerHeight, r.bottom)];
    for (let a = e.parentElement; a && a !== document.documentElement; a = a.parentElement) {
      if (getComputedStyle(a).overflowY === 'visible' && getComputedStyle(a).overflowX === 'visible') continue;
      const q = a.getBoundingClientRect();
      l = Math.max(l, q.left); t = Math.max(t, q.top); ri = Math.min(ri, q.right); bo = Math.min(bo, q.bottom);
    }
    return { r, w: ri - l, h: bo - t };
  };
  const whole = (e) => { if (!e) return false; const c = clip(e); return c.r.width > 0 && c.r.height > 0 && c.w >= c.r.width - 1 && c.h >= c.r.height - 1; };
  const hit = (e) => { if (!e) return false; const r = e.getBoundingClientRect(); const x = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!x && (x === e || e.contains(x)); };
  /** A learner can only scroll where overflow is auto or scroll; a script can also scroll a hidden box. */
  const reach = (e) => {
    e.scrollIntoView({ block: 'center' });
    for (let a = e.parentElement; a; a = a.parentElement) if (a.scrollTop > 0 && !/(auto|scroll)/.test(getComputedStyle(a).overflowY)) return false;
    return true;
  };
  window.u8 = { clip, whole, hit, reach, overflow: () => document.documentElement.scrollWidth - innerWidth };
};

export async function u8aChecks(b, file, check) {
  const open = async (w, h, layer = 'L1', opts = {}) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, ...opts });
    const p = await ctx.newPage();
    p.setDefaultTimeout(SHORT);
    await p.addInitScript(HELPERS);
    await p.goto(file + '#/lab');
    await p.locator('.toolbar').waitFor();
    if (layer !== 'L1') await p.getByRole('radio', { name: new RegExp(`^${layer}`) }).click();
    await p.waitForTimeout(250);
    return { ctx, p };
  };
  const view = (p, name) => p.getByRole('radiogroup', { name: 'Weergave' }).getByRole('radio', { name, exact: true });
  /** One criterion: `bad` collects what is wrong; an exception (a missing control) is a failure, not a crash. */
  const criterion = async (name, run) => {
    const bad = [];
    const info = [];
    try { await run(bad, info); } catch (e) { bad.push(`afgebroken: ${e.message.split('\n')[0]}`); }
    check(name, bad.length === 0, (bad.length ? bad.slice(0, 6) : info).join('; '));
  };
  const swipe = async (p, x0, y0, x1, y1) => {
    const c = await p.context().newCDPSession(p);
    const steps = 12;
    await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
    for (let i = 1; i <= steps; i++) await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + ((x1 - x0) * i) / steps, y: y0 + ((y1 - y0) * i) / steps }] });
    await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.waitForTimeout(250);
  };
  const pause = (p) => p.getByRole('button', { name: 'Pauzeer' }).click();

  await criterion('U8a.1: lab op de telefoon: minstens twee hele schuiven naast elke weergave, geen overlap, niets buiten beeld', async (bad, info) => {
    for (const [w, h] of PHONES) for (const layer of ['L1', 'L2', 'L3']) {
      const { ctx, p } = await open(w, h, layer);
      for (const v of VIEWS) {
        await view(p, v).click();
        await p.waitForTimeout(120);
        const m = await p.evaluate(() => {
          const rows = [...document.querySelectorAll('.lab-grid .slider-row')].filter((e) => window.u8.whole(e) && window.u8.hit(e.querySelector('input'))).length;
          const parts = [...document.querySelectorAll('.demobar, .appbar, .toolbar, .lab-grid > *')].map((e) => e.getBoundingClientRect());
          const overlap = parts.some((a, i) => parts.some((c, j) => j > i && a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1));
          return { rows, parts: parts.length, overlap, below: parts.some((r) => r.bottom > innerHeight + 0.5 || r.right > innerWidth + 0.5), over: window.u8.overflow() };
        });
        if (m.rows < 2 || m.overlap || m.below || m.over > 0) bad.push(`${w}x${h} ${layer} ${v}: ${JSON.stringify(m)}`);
        if (layer === 'L1' && v === 'Guyton') info.push(`${w}x${h}: ${m.rows} schuiven`);
      }
      await ctx.close();
    }
  });

  await criterion('U8a.2: lab op de telefoon: elke schuif is na scrollen te raken, minstens 40 px hoog', async (bad) => {
    for (const [w, h] of PHONES) for (const layer of ['L1', 'L2', 'L3']) {
      const { ctx, p } = await open(w, h, layer);
      const m = await p.evaluate(() => [...document.querySelectorAll('.lab-grid input[type=range]')].map((e) => ({ id: e.id, reach: window.u8.reach(e), whole: window.u8.whole(e), hit: window.u8.hit(e), h: e.getBoundingClientRect().height })));
      const wrong = m.filter((s) => !s.reach || !s.whole || !s.hit || s.h < 40);
      if (m.length !== SLIDER_COUNT[layer] || wrong.length) bad.push(`${w}x${h} ${layer}: ${m.length} schuiven, ${wrong.length} niet goed (${JSON.stringify(wrong[0])})`);
      await ctx.close();
    }
  });

  await criterion('U8a.3: lab op de telefoon: één weergave tegelijk (Guyton, Waarden, Verloop), ook met het toetsenbord', async (bad) => {
    for (const [w, h] of PHONES) for (const layer of ['L1', 'L2', 'L3']) {
      const { ctx, p } = await open(w, h, layer);
      const at = `${w}x${h} ${layer}`;
      const shown = () => p.evaluate(() => ({ guyton: document.querySelectorAll('.guyton-panel svg').length, rows: document.querySelectorAll('.values tbody tr').length, charts: document.querySelectorAll('.charts-stack .chart').length }));
      const checked = async () => (await Promise.all(VIEWS.map(async (v) => ((await view(p, v).getAttribute('aria-checked')) === 'true' ? v : '')))).filter(Boolean).join();
      const first = await shown();
      if ((await checked()) !== 'Guyton' || first.guyton !== 1 || first.rows || first.charts) bad.push(`${at} begin: ${await checked()} ${JSON.stringify(first)}`);
      await view(p, 'Waarden').focus();
      await p.keyboard.press('Enter');
      const values = await shown();
      if ((await checked()) !== 'Waarden' || values.rows !== ROW_COUNT[layer] || values.guyton || values.charts) bad.push(`${at} Waarden: ${JSON.stringify(values)}`);
      await view(p, 'Verloop').click();
      const charts = await shown();
      if ((await checked()) !== 'Verloop' || charts.charts !== CHART_COUNT[layer] || charts.guyton || charts.rows) bad.push(`${at} Verloop: ${JSON.stringify(charts)}`);
      if (layer === 'L3') {
        await p.getByRole('radio', { name: /gas/i }).click();
        const text = await p.locator('.charts-stack').innerText();
        if ((await shown()).charts !== CHART_COUNT.L3 || !/PaCO2/.test(text)) bad.push(`${at} gas: ${text.slice(0, 40)}`);
      }
      // By keyboard to the end of what does not fit.
      for (const [v, last] of [['Waarden', '.values tbody tr:last-child'], ['Verloop', '.charts-stack .chart:last-child']]) {
        await view(p, v).click();
        const box = await p.evaluate((s) => { let e = document.querySelector(s); while (e && !(/(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 1)) e = e.parentElement; e?.setAttribute('data-u8-box', ''); return e ? { tab: e.tabIndex, name: e.getAttribute('aria-label') } : null; }, last);
        if (box) {
          if (box.tab !== 0 || !box.name) { bad.push(`${at} ${v}: scrollvak niet te bereiken ${JSON.stringify(box)}`); continue; }
          await p.locator('[data-u8-box]').focus();
          await p.keyboard.press('End');
          await p.waitForTimeout(350);
        }
        if (!(await p.evaluate((s) => window.u8.whole(document.querySelector(s)), last))) bad.push(`${at} ${v}: het einde komt niet in beeld`);
        await p.evaluate(() => document.querySelector('[data-u8-box]')?.removeAttribute('data-u8-box'));
      }
      await ctx.close();
    }
  });

  await criterion('U8a.4: lab op de telefoon: het Guyton-diagram heel in beeld, minstens 180 px hoog, alle tekst erin', async (bad, info) => {
    for (const [w, h] of PHONES) for (const layer of ['L1', 'L3']) {
      const { ctx, p } = await open(w, h, layer);
      const look = (what) => p.evaluate((what) => {
        const svg = document.querySelector('.guyton-panel svg');
        const s = svg.getBoundingClientRect();
        const texts = [...svg.querySelectorAll('text')].map((t) => ({ t: t.textContent, r: t.getBoundingClientRect() }));
        const out = texts.filter(({ r }) => r.left < s.left - 0.5 || r.right > s.right + 0.5 || r.top < s.top - 0.5 || r.bottom > s.bottom + 0.5).map((x) => x.t);
        // Legend entries may not run into each other or into the name of the vertical axis.
        const names = ['Veneuze terugstroom', 'Hartfunctie', 'reflex uit', 'uitgangssituatie', 'Flow (L/min)', 'CVD (mmHg)'];
        const legend = names.map((n) => texts.find((x) => x.t === n)).filter(Boolean);
        const clash = legend.filter((a, i) => legend.some((c, j) => j > i && a.r.left < c.r.right && c.r.left < a.r.right && a.r.top < c.r.bottom - 2 && c.r.top < a.r.bottom - 2)).map((x) => x.t);
        const plot = svg.querySelector('[data-testid="guyton-vlak"]')?.getBoundingClientRect();
        return { what, h: s.height, whole: window.u8.whole(svg), hit: window.u8.hit(svg), out, clash, legend: legend.map((x) => x.t), plot: plot?.height ?? 0, name: svg.getAttribute('aria-label') };
      }, what);
      const judge = (m, compare) => {
        const want = compare ? 6 : 5;
        if (m.h < 180 || !m.whole || !m.hit || m.out.length || m.clash.length || m.legend.length !== want || m.plot < 100 || !/^Guyton-diagram/.test(m.name)) bad.push(`${w}x${h} ${layer} ${JSON.stringify(m)}`);
      };
      const on = await look('met vergelijken');
      judge(on, true);
      if (layer === 'L1') info.push(`${w}x${h}: ${Math.round(on.h)} px, assen ${Math.round(on.plot)} px`);
      await p.getByRole('button', { name: 'Meer', exact: true }).click();
      await p.getByLabel('Vergelijk met reflex uit').uncheck();
      await p.keyboard.press('Escape');
      judge(await look('zonder vergelijken'), false);
      await ctx.close();
    }
  });

  await criterion('U8a.5: lab op de telefoon: werkbalk één regel van hooguit 48 px, de rest achter "Meer"', async (bad, info) => {
    for (const [w, h] of PHONES) {
      const { ctx, p } = await open(w, h);
      const more = p.getByRole('button', { name: 'Meer', exact: true });
      const bar = await p.evaluate(() => {
        const t = document.querySelector('.toolbar');
        const r = t.getBoundingClientRect();
        const ctrls = [...t.querySelectorAll('button, select, input')].filter((e) => e.getClientRects().length);
        return { h: r.height, over: t.scrollWidth - t.clientWidth, small: ctrls.filter((e) => e.getBoundingClientRect().height < 40).map((e) => e.textContent), out: ctrls.filter((e) => !window.u8.whole(e) || !window.u8.hit(e) || e.getBoundingClientRect().right > r.right).map((e) => e.textContent) };
      });
      if (bar.h > 48 || bar.over > 0 || bar.small.length || bar.out.length) bad.push(`${w}x${h} balk ${JSON.stringify(bar)}`);
      for (const n of ['L0 statisch', 'L1 Guyton', 'L2 RV en LV', 'L3 zuurstof']) if (!(await p.getByRole('radio', { name: n, exact: true }).isVisible())) bad.push(`${w}x${h}: geen knop ${n}`);
      if (!(await p.getByRole('combobox', { name: 'Profiel' }).isVisible()) || !(await p.getByRole('button', { name: 'Pauzeer', exact: true }).isVisible())) bad.push(`${w}x${h}: profiel of Pauzeer ontbreekt`);
      const inside = [p.getByRole('checkbox', { name: 'Vergelijk met reflex uit' }), p.getByRole('radio', { name: '30×', exact: true }), p.getByRole('button', { name: 'Herstel', exact: true }), p.getByText(/^\d\d:\d\d:\d\d$/)];
      const visible = async () => (await Promise.all(inside.map((l) => l.isVisible()))).filter(Boolean).length;
      if ((await visible()) !== 0 || (await more.getAttribute('aria-expanded')) !== 'false') bad.push(`${w}x${h}: "Meer" is al open`);
      await more.click();
      const pop = await p.evaluate(() => {
        const e = document.getElementById(document.querySelector('.toolbar button[aria-controls]').getAttribute('aria-controls'));
        const ctrls = [...e.querySelectorAll('button, label')];
        return { whole: window.u8.whole(e), small: ctrls.filter((c) => c.getBoundingClientRect().height < 40).map((c) => c.textContent), out: ctrls.filter((c) => !window.u8.whole(c) || !window.u8.hit(c)).map((c) => c.textContent) };
      });
      if ((await visible()) !== 4 || !pop.whole || pop.small.length || pop.out.length) bad.push(`${w}x${h} Meer ${await visible()} ${JSON.stringify(pop)}`);
      await p.keyboard.press('Escape');
      if ((await visible()) !== 0) bad.push(`${w}x${h}: Escape sluit "Meer" niet`);
      if (!(await more.evaluate((e) => e === document.activeElement))) bad.push(`${w}x${h}: na Escape staat de focus niet op "Meer"`);
      await more.click();
      await p.getByRole('radio', { name: '30×', exact: true }).click();
      if ((await visible()) !== 4) bad.push(`${w}x${h}: een keuze binnen "Meer" sluit het`);
      await p.touchscreen.tap(w / 4, h - 30);
      await p.waitForTimeout(100);
      if ((await visible()) !== 0) bad.push(`${w}x${h}: een tik ernaast sluit "Meer" niet`);
      info.push(`${w}: ${bar.h} px`);
      await ctx.close();
    }
  });

  await criterion('U8a.6: lab op de telefoon: een verticale veeg over een schuif scrolt en verzet niets; horizontaal slepen verzet hem en het diagram volgt', async (bad, info) => {
    for (const [w, h] of PHONES) for (const layer of ['L1', 'L3', 'L0']) {
      const { ctx, p } = await open(w, h, layer);
      if (layer !== 'L0') await pause(p);
      const id = layer === 'L0' ? '#l0-sv' : '#sl-svr';
      const state = () => p.evaluate((id) => {
        const e = document.querySelector(id);
        let a = e; while (a && a.scrollTop === 0) a = a.parentElement;
        return { all: [...document.querySelectorAll('main input[type=range]')].map((x) => x.value).join(), shown: e.closest('.slider-row').querySelector('.slider-val').textContent, value: Number(e.value), scroll: a?.scrollTop ?? 0, curve: document.querySelectorAll('.guyton-panel svg path')[2]?.getAttribute('d') ?? document.querySelector('.l0-formula')?.textContent };
      }, id);
      const box = async () => { const r = await p.locator(id).boundingBox(); return { x: r.x + r.width * 0.25, y: r.y + r.height / 2, w: r.width }; };
      await p.locator(id).evaluate((e) => window.u8.reach(e));
      const s0 = await state();
      const r0 = await box();
      if (!(await p.locator(id).evaluate((e) => window.u8.hit(e)))) bad.push(`${w}x${h} ${layer}: de veeg begint niet op de schuif`);
      await swipe(p, r0.x, r0.y, r0.x + 4, r0.y - 90);
      const s1 = await state();
      if (s1.all !== s0.all || s1.shown !== s0.shown || s1.curve !== s0.curve || !(s1.scroll > s0.scroll)) bad.push(`${w}x${h} ${layer} veeg: ${JSON.stringify([s0.shown, s1.shown, s1.scroll])}`);
      await p.locator(id).evaluate((e) => window.u8.reach(e));
      const r1 = await box();
      await swipe(p, r1.x, r1.y, r1.x + r1.w * 0.6, r1.y + 3);
      if (layer !== 'L0') {
        // The curves follow the model, so the simulation has to run; wait for the change, not for a time.
        await p.getByRole('button', { name: 'Hervat' }).click();
        await p.waitForFunction((d) => document.querySelectorAll('.guyton-panel svg path')[2].getAttribute('d') !== d, s1.curve);
      }
      const s2 = await state();
      if (!(s2.value > s0.value) || s2.shown === s0.shown || s2.curve === s0.curve) bad.push(`${w}x${h} ${layer} slepen: ${s0.shown} -> ${s2.shown}, diagram ${s2.curve === s0.curve ? 'gelijk' : 'volgt'}`);
      if (layer === 'L1') info.push(`${w}: ${s0.shown} -> ${s2.shown}`);
      await ctx.close();
    }
  });

  await criterion('U8a.7: lab op de telefoon: de uitleg staat onder de laatst gebruikte schuif, helemaal te lezen, met de tekst van de desktop', async (bad) => {
    const desk = await open(1366, 768, 'L3', { hasTouch: false, isMobile: false });
    const want = {};
    for (const id of ['volume', 'vo2']) { await desk.p.locator(`#sl-${id}`).focus(); await desk.p.waitForTimeout(150); want[id] = (await desk.p.locator('#lab-explain').textContent()).trim(); }
    await desk.ctx.close();
    for (const [w, h] of PHONES) {
      const { ctx, p } = await open(w, h, 'L3');
      for (const id of ['volume', 'vo2']) {
        await p.locator(`#sl-${id}`).evaluate((e) => window.u8.reach(e));
        const r = await p.locator(`#sl-${id}`).boundingBox();
        await swipe(p, r.x + r.width * 0.3, r.y + r.height / 2, r.x + r.width * 0.7, r.y + r.height / 2);
        const m = await p.evaluate((id) => {
          const e = document.getElementById('lab-explain');
          const row = document.getElementById(`sl-${id}`).closest('.slider-row');
          const gap = e.getBoundingClientRect().top - row.getBoundingClientRect().bottom;
          return { n: document.querySelectorAll('#lab-explain').length, text: e.textContent.trim(), gap, next: row.nextElementSibling === e || row.contains(e), reach: window.u8.reach(e), whole: window.u8.whole(e), hit: window.u8.hit(e), cut: e.scrollHeight - e.clientHeight };
        }, id);
        if (m.n !== 1 || m.text !== want[id] || !m.next || m.gap > 12 || !m.reach || !m.whole || !m.hit || m.cut > 1) bad.push(`${w}x${h} ${id}: ${JSON.stringify({ ...m, text: m.text === want[id] ? 'gelijk' : m.text.slice(0, 40) })}`);
      }
      await ctx.close();
    }
  });

  await criterion('U8a.8: lab op de telefoon: L0 met alle vier de schuiven te bereiken en CO en MAP steeds in beeld', async (bad) => {
    for (const [w, h] of PHONES) {
      const { ctx, p } = await open(w, h, 'L0');
      const m = await p.evaluate(() => [...document.querySelectorAll('.l0-grid input[type=range]')].map((e) => ({
        id: e.id, reach: window.u8.reach(e), whole: window.u8.whole(e), hit: window.u8.hit(e), h: e.getBoundingClientRect().height,
        results: [...document.querySelectorAll('.l0-formula .num.big')].filter((x) => window.u8.whole(x) && window.u8.whole(x.querySelector('.unit')) && x.scrollWidth <= x.clientWidth + 1).length,
      })));
      const wrong = m.filter((s) => !s.reach || !s.whole || !s.hit || s.h < 40 || s.results !== 2);
      if (m.length !== 4 || wrong.length) bad.push(`${w}x${h}: ${JSON.stringify(wrong)}`);
      if ((await p.evaluate(() => window.u8.overflow())) > 0) bad.push(`${w}x${h}: scrolt opzij`);
      await ctx.close();
    }
  });

  await criterion('U8a.9: lab op de telefoon: weergave, "Meer" en draaien laten profiel, laag, schuiven, tijd en keuzes staan', async (bad, info) => {
    for (const [w, h] of PHONES) {
      const { ctx, p } = await open(w, h, 'L2');
      await p.getByRole('combobox', { name: 'Profiel' }).selectOption({ index: 1 });
      await p.locator('#sl-pvr').fill('2.5');
      await p.getByRole('button', { name: 'Meer', exact: true }).click();
      await p.waitForFunction(() => { const t = [...document.querySelectorAll('.tb-time')].at(-1)?.textContent ?? ''; return Number(t.split(':').join('')) >= 5; });
      await p.keyboard.press('Escape');
      await pause(p);
      const state = async () => {
        await p.getByRole('button', { name: 'Meer', exact: true }).click();
        const s = await p.evaluate(() => JSON.stringify({ profile: document.querySelector('.toolbar select').value, sliders: [...document.querySelectorAll('main input[type=range]')].map((e) => `${e.id}=${e.value}`), on: [...document.querySelectorAll('.toolbar [role=radio][aria-checked=true]')].map((e) => e.getAttribute('aria-label') ?? e.textContent), time: document.querySelector('.tb-time').textContent }));
        await p.keyboard.press('Escape');
        return s;
      };
      await view(p, 'Waarden').click();
      const before = await state();
      await view(p, 'Verloop').click();
      await view(p, 'Guyton').click();
      await view(p, 'Waarden').click();
      const switched = await state();
      await p.setViewportSize({ width: h, height: w });
      await p.waitForTimeout(250);
      if (!(await p.getByTestId('rotate-hint').isVisible())) bad.push(`${w}x${h}: staand geen "Draai je telefoon"`);
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(250);
      const turned = await state();
      if (switched !== before || turned !== before || !/pvr=2.5/.test(before) || /00:00:00/.test(before)) bad.push(`${w}x${h}: ${before} | ${switched} | ${turned}`);
      info.push(JSON.parse(before).time);
      await ctx.close();
    }
  });

  await criterion('U8a.10: demopad in het lab op de telefoon: demobalk één regel, opdracht achter een knop, schuif en diagram zichtbaar', async (bad, info) => {
    for (const [w, h] of PHONES) {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
      const p = await ctx.newPage();
      p.setDefaultTimeout(SHORT);
      await p.addInitScript(HELPERS);
      await startDemo(p, file);
      await p.waitForTimeout(250);
      const text = p.locator('.demo-text');
      const m = await p.evaluate(() => {
        const bar = document.querySelector('.demobar');
        const svg = document.querySelector('.guyton-panel svg');
        return { h: bar.getBoundingClientRect().height, buttons: [...bar.querySelectorAll('button')].filter((e) => e.getClientRects().length).map((e) => ({ t: e.textContent, ok: window.u8.whole(e) && window.u8.hit(e) && e.getBoundingClientRect().height >= 40 })), rows: [...document.querySelectorAll('.slider-row')].filter((e) => window.u8.whole(e) && window.u8.hit(e.querySelector('input'))).length, svg: svg.getBoundingClientRect().height, whole: window.u8.whole(svg), over: window.u8.overflow() };
      });
      if (m.h > 48 || m.buttons.some((x) => !x.ok) || !m.buttons.some((x) => x.t === 'Volgende stap') || m.rows < 1 || m.svg < 130 || !m.whole || m.over > 0) bad.push(`${w}x${h}: ${JSON.stringify(m)}`);
      if (await text.isVisible()) bad.push(`${w}x${h}: opdracht staat al open`);
      await p.getByRole('button', { name: 'Opdracht', exact: true }).click();
      const t = await p.evaluate(() => { const e = document.querySelector('.demo-text'); return { whole: window.u8.whole(e), hit: window.u8.hit(e), text: e.textContent, time: document.querySelector('.demo-time').getClientRects().length > 0 }; });
      if (!t.whole || !t.hit || !t.time || !/verschuif alleen de SVR/.test(t.text)) bad.push(`${w}x${h} opdracht: ${JSON.stringify(t)}`);
      await p.keyboard.press('Escape');
      if (await text.isVisible()) bad.push(`${w}x${h}: Escape sluit de opdracht niet`);
      info.push(`${w}: balk ${Math.round(m.h)} px, diagram ${Math.round(m.svg)} px`);
      await ctx.close();
    }
  });

  await criterion('U8a.11: lab op desktop en tablet en de demobalk op andere schermen: dezelfde plaatsen als vóór U8a, zonder weergavekeuze of "Meer"', async (bad, info) => {
    const ref = readRef();
    const now = await measure(b, file, ref);
    bad.push(...differences(ref, now));
    for (const [w, h] of [[1366, 768], [1920, 1080], [1024, 768]]) {
      const { ctx, p } = await open(w, h);
      if ((await p.getByRole('radiogroup', { name: 'Weergave' }).count()) || (await p.getByRole('button', { name: 'Meer', exact: true }).count())) bad.push(`${w}x${h}: telefoonbediening op een groot scherm`);
      await ctx.close();
    }
    // Both sides of the limit of the phone layout.
    for (const [h, want] of [[500, 1], [501, 0]]) {
      const { ctx, p } = await open(844, h);
      const n = await p.getByRole('radiogroup', { name: 'Weergave' }).count();
      if (n !== want) bad.push(`${h} px hoog: ${n} weergavekeuzes in plaats van ${want}`);
      await ctx.close();
    }
    info.push(`${Object.values(now).reduce((n, x) => n + Object.keys(x.now ?? x).length, 0)} plaatsen`);
  });
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const b = await chromium.launch();
  let failed = 0;
  await u8aChecks(b, 'file://' + new URL('../dist/dienstsimulator.html', import.meta.url).pathname, (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`); });
  await b.close();
  process.exit(failed ? 1 : 0);
}
