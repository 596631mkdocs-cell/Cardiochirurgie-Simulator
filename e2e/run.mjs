// End-to-end checks per module (§11): drives the static build in a real browser.
// Usage: node e2e/run.mjs   (needs dist/dienstsimulator.html; PLAYWRIGHT_BROWSERS_PATH if browsers live elsewhere)
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { debriefTexts } from './u4-debrieftekst.mjs';

const U4_REF = new URL('./ref/u4-debrieftekst.json', import.meta.url);

const file = 'file://' + new URL('../dist/dienstsimulator.html', import.meta.url).pathname;
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`); };

const TEST = { abg: 'Bloedgas arterieel', vbg: 'Veneus bloedgas (ScvO2)', co: 'Cardiac output', echo: 'Echo hart (metingen)', cxr: 'Thoraxfoto (schematisch beeld)', exam: 'Lichamelijk onderzoek', coag: 'Stolling (PT/INR, APTT, ACT, fibrinogeen, trombocyten)', ecg: 'ECG (12 afleidingen)' };
const DEVICE = { geen: 'Geen zuurstof', neusbril: 'Neusbril', masker: 'Zuurstofmasker', highflow: 'High-flow neusbril', cpap: 'CPAP / NIV-masker' };
const nl = (x) => String(x).replace('.', ',');
const fio2 = (x) => x.toFixed(2).replace('.', ',');

/** Text the learner can see now, without monitor alarm labels, answers after a call and lab results (round 2, B1). */
async function playText(p) {
  return p.evaluate(() => {
    const root = document.querySelector('.screen.icu')?.cloneNode(true);
    if (!root) return '';
    // Round 3: the learner's own interpretations (log, result card) and the fixed answer list are not the case talking.
    root.querySelectorAll('.alarmbar, .toast.t-oproep, .toast.t-uitslag, .log-oproep, .log-uitslag, .log-alarm, .log-scenario, .log-interpretatie, .own-interp, .interp-options, .sr-only').forEach((n) => n.remove());
    return root.textContent ?? '';
  });
}
function blindHits(text, terms) {
  return terms.filter((t) => new RegExp(`(?<![\\p{L}\\p{N}-])${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}-])`, 'iu').test(text));
}

async function clickUntilClosed(p, dialog, names) {
  for (let i = 0; i < 3; i++) {
    if (!(await dialog.isVisible())) return;
    for (const n of names) {
      const b = dialog.getByRole('button', { name: n, exact: true });
      if (await b.count()) { await b.first().click(); break; }
    }
    await p.waitForTimeout(80);
  }
}

async function uiAct(p, a) {
  const bar = p.getByRole('navigation', { name: 'Acties' });
  const vent = async () => { await bar.getByRole('button', { name: 'Beademing en zuurstof' }).click(); return p.getByRole('dialog'); };
  switch (a.type) {
    case 'infusion_set':
    case 'drug_bolus':
    case 'fluid_bolus':
    case 'order_unmodelled': {
      if (a.type === 'infusion_set' && a.drug === 'ino') {
        const d = await vent();
        await d.getByRole('radio', { name: `${a.dose} ppm`, exact: true }).click();
        await clickUntilClosed(p, d, ['Instellingen toepassen']);
        return;
      }
      // Round 4: one prescribing panel; the order goes to the nurse.
      const id = a.drug ?? a.fluid ?? a.item;
      const item = await p.evaluate((x) => window.dsim.formulary(x), id);
      await bar.getByRole('button', { name: 'Voorschrijven' }).click();
      const d = p.getByRole('dialog', { name: 'Voorschrijven' });
      await d.getByLabel('Zoek middel of product').fill(item.label);
      const row = d.locator(`tr[data-item="${id}"]`);
      if (a.type === 'fluid_bolus') {
        await row.getByLabel(`Volume ${item.label} in mL`).fill(String(a.volumeMl));
        await row.getByLabel(`Inloopduur ${item.label}`).selectOption(String(a.durationS / 60));
      } else await row.getByLabel(`Dosis ${item.label} in ${item.unit}`).fill(nl(a.dose));
      for (let i = 0; i < 2; i++) {
        await row.getByRole('button', { name: /^(Opdragen|Toch opdragen)$/ }).click();
        await p.waitForTimeout(60);
        if (await row.getByText(/^Opgedragen/).count()) break;
      }
      await d.getByRole('button', { name: 'Sluiten' }).click(); // U3: the prescribing drawer has one close button
      return;
    }
    case 'vent_set': {
      const d = await vent();
      if (a.fio2 !== undefined) await d.getByRole('radio', { name: fio2(a.fio2), exact: true }).click();
      if (a.rr !== undefined) await d.getByLabel('Frequentie /min').fill(String(a.rr));
      if (a.peep !== undefined) await d.getByLabel('PEEP cmH2O').fill(String(a.peep));
      if (a.vtMl !== undefined) await d.getByLabel('Teugvolume mL').fill(String(a.vtMl));
      await clickUntilClosed(p, d, ['Instellingen toepassen']);
      return;
    }
    case 'o2_device': {
      const d = await vent();
      await d.getByRole('radio', { name: DEVICE[a.device], exact: true }).click();
      if (a.flowLpm !== undefined) await d.getByRole('radio', { name: `${a.flowLpm} L/min`, exact: true }).click();
      if (a.fio2 !== undefined) await d.getByRole('radio', { name: fio2(a.fio2), exact: true }).click();
      if (a.peep !== undefined) await d.getByRole('radiogroup', { name: 'CPAP-druk' }).getByRole('radio', { name: String(a.peep), exact: true }).click();
      await clickUntilClosed(p, d, ['Toepassen']);
      return;
    }
    case 'lab_request': {
      await bar.getByRole('button', { name: 'Onderzoek', exact: true }).click();
      const d = p.getByRole('dialog', { name: 'Onderzoek aanvragen' });
      await d.getByRole('checkbox', { name: TEST[a.test] }).check();
      await d.getByRole('button', { name: /^Aanvragen/ }).click();
      return;
    }
    case 'call': {
      await bar.getByRole('button', { name: 'Collega bellen' }).click();
      const d = p.getByRole('dialog', { name: 'Collega bellen (SBAR)' });
      // Round 5: the same team in every case; the chip may say who is at the bed or on the way.
      const label = await p.evaluate((who) => window.dsim.runner().team.find((c) => c.id === who).label, a.who);
      await d.getByRole('radio', { name: new RegExp(`^${label.replace(/[()]/g, '\\$&')}`) }).click();
      await d.getByPlaceholder(/^Wat is er nu aan de hand/).fill(a.sbar.s);
      await d.getByPlaceholder('Patiënt, ingreep, beloop').fill(a.sbar.b);
      await d.getByPlaceholder('Wat denk je dat er speelt?').fill(a.sbar.a);
      await d.getByPlaceholder(/^Wat vraag je van de ander/).fill(a.sbar.r);
      if (a.come) await d.getByRole('checkbox', { name: 'Vraag om aan bed te komen' }).check();
      await d.getByRole('button', { name: /^Bellen/ }).click();
      return;
    }
    case 'rea_alarm': {
      await p.getByRole('button', { name: 'Reanimatiesein geven' }).click();
      return;
    }
    case 'suction':
    case 'physio': {
      const d = await vent();
      await d.getByRole('button', { name: a.type === 'suction' ? 'Tube uitzuigen' : 'Fysiotherapie en mobilisatie' }).click();
      await d.getByRole('button', { name: 'Sluiten' }).click();
      return;
    }
    case 'defibrillate': {
      await bar.getByRole('button', { name: 'Ritme en reanimatie' }).click();
      const d = p.getByRole('dialog', { name: 'Ritme en reanimatie' });
      await d.getByRole('radiogroup', { name: 'Energie' }).getByRole('radio', { name: new RegExp(`^${a.joules} J`) }).click();
      const sync = d.getByRole('checkbox');
      if ((await sync.isChecked()) !== a.sync) await sync.click();
      await d.getByRole('button', { name: /^Laden voor/ }).click();
      await d.getByRole('button', { name: 'Iedereen los? Schok geven' }).click();
      await d.getByRole('button', { name: 'Klaar' }).click();
      return;
    }
    case 'cpr':
    case 'rhythm_check': {
      await bar.getByRole('button', { name: 'Ritme en reanimatie' }).click();
      const d = p.getByRole('dialog', { name: 'Ritme en reanimatie' });
      await d.getByRole('button', { name: a.type === 'rhythm_check' ? 'Ritme- en pulscontrole' : a.on ? 'Compressies starten' : 'Compressies stoppen' }).click();
      await d.getByRole('button', { name: 'Klaar' }).click();
      return;
    }
    case 'pacing_set': {
      await bar.getByRole('button', { name: 'Pacing' }).click();
      const d = p.getByRole('dialog', { name: /pacemaker/i });
      await d.getByRole('radio', { name: a.mode === 'uit' ? 'Uit' : a.mode, exact: true }).click();
      await d.getByLabel('Pacingfrequentie').fill(String(a.rate));
      await d.getByRole('button', { name: 'Instellen' }).click();
      return;
    }
    case 'interpret': {
      // Round 3: from the result card, through the interpretation dialog.
      await p.getByRole('tab', { name: /^Uitslagen/ }).click();
      const card = p.locator(`.labcard[data-lab-id="${a.labId}"]`);
      await card.getByRole('button', { name: /^(Interpretatie vastleggen|Opnieuw interpreteren)$/ }).click();
      const d = p.getByRole('dialog', { name: /^Interpretatie/ });
      const test = await p.evaluate((id) => window.dsim.runner().labs.find((l) => l.id === id).test, a.labId);
      for (const id of a.answers) {
        const label = await p.evaluate(([t, x]) => window.dsim.optionLabel(t, x), [test, id]);
        await d.getByLabel(label, { exact: true }).check();
      }
      if (a.note) await d.getByLabel('Toelichting (optioneel)').fill(a.note);
      await d.getByRole('button', { name: 'Interpretatie vastleggen' }).click();
      await p.getByRole('tab', { name: 'Overzicht' }).click();
      return;
    }
    case 'exam': {
      const label = await p.evaluate((part) => window.dsim.examLabel(part), a.part);
      await p.getByRole('group', { name: 'Lichamelijk onderzoek' }).getByRole('button', { name: new RegExp(`^${label}`) }).click();
      return;
    }
    case 'drain_strip':
    case 'reexploration':
    case 'resternotomy':
    case 'cooling':
    case 'ecmo':
    case 'iabp': {
      await bar.getByRole('button', { name: 'Procedures en besluiten' }).click();
      const d = p.getByRole('dialog', { name: 'Procedures en besluiten' });
      if (a.type === 'drain_strip') await d.getByRole('button', { name: 'Drains controleren en vrijmaken' }).click();
      else if (a.type === 'reexploration') { await d.getByRole('button', { name: 'Re-exploratie op de OK' }).click(); await d.getByRole('button', { name: 'Bevestig re-exploratie op de OK' }).click(); }
      else if (a.type === 'resternotomy') { await d.getByRole('button', { name: 'Resternotomie op de IC' }).click(); await d.getByRole('button', { name: 'Bevestig resternotomie op de IC' }).click(); }
      else if (a.type === 'cooling') { await d.getByRole('radio', { name: `${a.targetC} °C`, exact: true }).click(); await d.getByRole('button', { name: 'Instellen' }).click(); }
      else if (a.type === 'iabp') await d.getByRole('button', { name: a.on ? 'IABP starten' : 'IABP stoppen' }).click();
      else throw new Error('ecmo via UI niet in de scripts');
      await d.getByRole('button', { name: 'Klaar' }).click();
      return;
    }
    case 'mdo': {
      // Round 5b: the planned MDO opens by itself; propose and justify in the meeting window.
      const d = p.getByRole('dialog', { name: 'Overleg met het team (MDO)' });
      // The meeting window opens by itself within a render cycle; otherwise the bar brings you back to it.
      const opened = await d.waitFor({ timeout: 3000 }).then(() => true).catch(() => false);
      if (!opened) {
        await p.getByRole('button', { name: 'Naar het overleg' }).click({ timeout: 3000 });
        await d.waitFor({ timeout: 3000 });
      }
      const label = await p.evaluate((o) => window.dsim.mdoLabel(o), a.choice);
      await d.getByRole('radio', { name: label }).click();
      await d.getByRole('textbox').fill(a.why);
      await d.getByRole('button', { name: 'Voorleggen aan het team' }).click();
      await d.getByRole('button', { name: 'Terug naar de patiënt' }).click();
      return;
    }
    default:
      throw new Error(`no UI mapping for ${a.type}`);
  }
}

const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1366, height: 768 }, acceptDownloads: true });
const p = await ctx.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

// Home and lab
await p.goto(file + '#/');
check('start: melding “niet voor klinisch gebruik” zichtbaar', await p.getByText('Trainingssimulatie, niet voor klinisch gebruik').first().isVisible());
// UI round U1: the training banner is the first line of the screen; the ICU shift is the one main button.
const u1Banner = await p.locator('.training-banner').boundingBox();
check('U1: trainingsbalk staat bovenaan, over de volle breedte', u1Banner !== null && u1Banner.y === 0 && u1Banner.width === 1366 && u1Banner.height <= 30, JSON.stringify(u1Banner));
{
  // UI round U5a: one token set, a legible P mark, the training notice inside a landmark (docs/rondes/ronde-U5.md).
  const u5a = await p.evaluate(() => {
    // Every custom property set on :root or html, also inside @media; --banner-h is the one responsive exception.
    const defs = {};
    const visit = (rules) => { for (const r of rules) {
      if (r instanceof CSSStyleRule && /^(:root|html)$/.test(r.selectorText)) for (const k of r.style) if (k.startsWith('--')) defs[k] = (defs[k] ?? 0) + 1;
      if (r.cssRules) visit(r.cssRules);
    } };
    for (const sh of document.styleSheets) visit(sh.cssRules);
    const twice = Object.entries(defs).filter(([k, n]) => n > 1 && k !== '--banner-h').map(([k]) => k);
    const pm = document.querySelector('.training-banner .pmark');
    // Landmarks as ARIA computes them: a region only with a name, header/footer only outside sectioning content.
    const isLandmark = (e) => {
      const role = e.getAttribute('role');
      const named = e.hasAttribute('aria-label') || e.hasAttribute('aria-labelledby');
      if (role) return ['banner', 'navigation', 'main', 'complementary', 'contentinfo', 'dialog', 'search', 'form'].includes(role) || (role === 'region' && named);
      const tag = e.tagName.toLowerCase();
      if (['nav', 'main', 'aside', 'dialog'].includes(tag)) return true;
      if (tag === 'section') return named;
      if (tag === 'header' || tag === 'footer') return !e.parentElement?.closest('article, aside, main, nav, section');
      return false;
    };
    const loose = [];
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (!n.textContent.trim() || !n.parentElement || n.parentElement.closest('script, style, template, noscript')) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      if (!range.getClientRects().length) continue; // the text itself is rendered, also under display: contents
      let e = n.parentElement;
      while (e && !isLandmark(e)) e = e.parentElement;
      if (!e) loose.push(n.textContent.trim().slice(0, 30));
    }
    return { roots: twice, pmFont: pm ? getComputedStyle(pm).fontSize : null, pmLine: pm ? getComputedStyle(pm).lineHeight : null, pmWidth: pm ? pm.getBoundingClientRect().width : null, pmBottom: pm ? pm.getBoundingClientRect().bottom : null, bannerBottom: document.querySelector('.training-banner')?.getBoundingClientRect().bottom, loose };
  });
  check('U5a.1: elke token één definitie (behalve --banner-h, die per schermbreedte verschilt)', u5a.roots.length === 0, u5a.roots.join(', '));
  check('U5a.2: P-merkje is 12 px, regelhoogte 14 px, niet breder dan op main, en past in de balk', u5a.pmFont === '12px' && u5a.pmLine === '14px' && u5a.pmWidth <= 16.5 && u5a.pmBottom <= u5a.bannerBottom, `${u5a.pmFont}/${u5a.pmLine}, breed ${u5a.pmWidth}, onderkant ${u5a.pmBottom} / ${u5a.bannerBottom}`);
  const notice = p.getByRole('complementary', { name: 'Trainingsmelding' });
  check('U5a.3: trainingsmelding is een landmark met naam, en alle tekst op het startscherm staat in een landmark', (await notice.count()) === 1 && (await notice.innerText()).includes('Trainingssimulatie, niet voor klinisch gebruik') && u5a.loose.length === 0, u5a.loose.slice(0, 3).join(' | '));
}
{
  // UI round U5b: the start screen without letter tiles, with one live monitor fragment (docs/rondes/ronde-U5.md).
  const u5b = await p.evaluate(() => {
    const before = [...document.querySelectorAll('.start-row, .start-main')].map((e) => getComputedStyle(e, '::before').content).filter((c) => c && c !== 'none' && c !== 'normal');
    const heads = [...document.querySelectorAll('main.start h2')].map((h) => ({ text: h.innerText, tt: getComputedStyle(h).textTransform, ls: getComputedStyle(h).letterSpacing }));
    const box = (sel) => document.querySelector(sel)?.getBoundingClientRect() ?? null;
    const tiles = [...document.querySelectorAll('main.start *')].filter((e) => !e.children.length && /^(OK|MDO|Lab|Rev|Reg|IC)$/.test(e.textContent.trim()) && !e.classList.contains('module-title')).length;
    return { before, tiles, marks: document.querySelectorAll('main.start [data-mark]').length, heads, hero: box('.start-hero'), demo: box('.start-demo'), text: document.querySelector('main.start')?.innerText ?? '' };
  });
  check('U5b.1: geen lettertegels op het startscherm', u5b.before.length === 0 && u5b.marks === 0 && u5b.tiles === 0, `${u5b.before.length} ::before, ${u5b.marks} data-mark, ${u5b.tiles} afkortingen buiten een titel`);
  await p.waitForTimeout(1500);
  // Ink per canvas in the channel's own colour (COLORS in icu/Monitor.tsx), and how much of the height it spans.
  const inkOf = (pg) => pg.evaluate(() => [...document.querySelectorAll('.start-monitor canvas')].map((c, i) => {
    const want = i === 0 ? [0x3d, 0xdc, 0x84] : [0xff, 0x6b, 0x6b];
    const { width: w, height: h } = c;
    const d = c.getContext('2d').getImageData(0, 0, w, h).data;
    let n = 0, top = h, bottom = -1;
    const cols = new Set();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = (y * w + x) * 4;
      if (d[k + 3] < 200 || Math.abs(d[k] - want[0]) > 40 || Math.abs(d[k + 1] - want[1]) > 40 || Math.abs(d[k + 2] - want[2]) > 40) continue;
      n++; top = Math.min(top, y); bottom = Math.max(bottom, y); cols.add(x);
    }
    return { n, span: (bottom - top) / h, clear: top > 1 && bottom < h - 2, width: cols.size / w };
  }));
  const ink = await inkOf(p);
  const fragHidden = await p.evaluate(() => document.querySelector('.start-monitor')?.closest('[aria-hidden="true"]') !== null && !!document.querySelector('.start-main .start-monitor'));
  check('U5b.2: monitorfragment in de IC-tegel: ECG en ABP in hun eigen kleur, binnen de schaal, decoratief', ink.length === 2 && ink.every((c) => c.n > 100 && c.span > 0.25 && c.clear) && fragHidden, `${JSON.stringify(ink.map((c) => ({ n: c.n, span: +c.span.toFixed(2), clear: c.clear })))}; aria-hidden ${fragHidden}`);
  const icHeads = await (async () => {
    const ictx = await b.newContext({ viewport: { width: 1366, height: 768 } });
    const ip = await ictx.newPage();
    await ip.goto(file + '#/ic');
    await ip.waitForTimeout(300);
    const r = await ip.evaluate(() => [...document.querySelectorAll('.start-h')].map((h) => getComputedStyle(h).textTransform));
    await ictx.close();
    return r;
  })();
  check('U5b.4: koppen in gewone zinsopbouw, alleen op het startscherm (de IC-lijst houdt A601)', icHeads.length > 0 && icHeads.every((t) => t === 'uppercase') && u5b.heads.map((h) => h.text).join('|') === 'Kies je rol|Kies een module|Andere oefeningen|Voor experts' && u5b.heads.every((h) => h.tt === 'none' && (h.ls === 'normal' || h.ls === '0px')), `IC-lijst: ${icHeads.join(',')}; ` + u5b.heads.map((h) => `${h.text}/${h.tt}/${h.ls}`).join(' | '));
  check('U5b.5: geen lege band onder de demolink', u5b.hero && u5b.demo && u5b.hero.bottom - u5b.demo.bottom <= 40 && u5b.demo.height <= 48, `vlak tot ${u5b.hero?.bottom}, demolink ${u5b.demo?.top}–${u5b.demo?.bottom}`);
  check('U5b.7: gewone woorden op het startscherm', /placeholder · \d+ beoordeeld · \d+ gevalideerd/.test(u5b.text) && !/technisch bewijs|taak T0|reviewed|validated/.test(u5b.text));
  // U5b.3: reduced motion draws one sweep, then stands still.
  const rctx = await b.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' });
  const rp = await rctx.newPage();
  await rp.goto(file + '#/');
  const settle = async () => { // wait until two shots 1 s apart are equal (the sweep has stopped), at most 20 s
    let prev = null;
    for (let i = 0; i < 20; i++) {
      await rp.waitForTimeout(1000);
      const shot = await rp.locator('.start-monitor').screenshot();
      if (prev && Buffer.compare(prev, shot) === 0) return true;
      prev = shot;
    }
    return false;
  };
  const still1 = await settle();
  const r1 = await inkOf(rp);
  await rp.setViewportSize({ width: 1100, height: 768 });
  const still2 = await settle();
  const r2 = await inkOf(rp);
  const full = (r) => r.length === 2 && r.every((c) => c.width >= 0.85);
  check('U5b.3: bij verminderde beweging één volle sweep en dan stil, ook opnieuw na een andere schermbreedte', still1 && still2 && full(r1) && full(r2), `stil ${still1}/${still2}; breedte ${r1.map((c) => c.width.toFixed(2))} → ${r2.map((c) => c.width.toFixed(2))}`);
  await rctx.close();
  // U5b.6: narrow screens.
  const nres = [];
  for (const [w, h] of [[390, 844], [768, 1024]]) {
    const nctx = await b.newContext({ viewport: { width: w, height: h } });
    const np = await nctx.newPage();
    await np.goto(file + '#/');
    await np.waitForTimeout(300);
    nres.push(await np.evaluate((w) => {
      const cards = [...document.querySelectorAll('.level-card')].map((c) => c.getBoundingClientRect());
      let overlap = 0;
      for (let i = 0; i < cards.length; i++) for (let j = i + 1; j < cards.length; j++) {
        const a = cards[i], c = cards[j];
        if (a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1) overlap++;
      }
      const clipped = [...document.querySelectorAll('.level-card')].filter((c) => c.scrollHeight > c.clientHeight + 1 || [...c.children].some((k) => k.getBoundingClientRect().bottom > c.getBoundingClientRect().bottom + 1)).length;
      const hero = document.querySelector('.start-hero').getBoundingClientRect();
      const side = document.querySelector('.start-side').getBoundingClientRect();
      return { w, overlap, clipped, over: document.documentElement.scrollWidth - window.innerWidth, stacked: side.top >= hero.bottom - 1 };
    }, w));
    await nctx.close();
  }
  const tile = [];
  for (const w of [901, 960, 1024]) {
    const tctx = await b.newContext({ viewport: { width: w, height: 800 } });
    const tp = await tctx.newPage();
    await tp.goto(file + '#/');
    await tp.waitForTimeout(300);
    tile.push(await tp.evaluate((w) => {
      const m = document.querySelector('.start-main'), go = document.querySelector('.start-main-go').getBoundingClientRect();
      return { w, over: m.scrollWidth - m.clientWidth, goOut: Math.round(go.right - m.getBoundingClientRect().right), text: Math.round(document.querySelector('.start-main-text').getBoundingClientRect().width) };
    }, w));
    await tctx.close();
  }
  check('U5b.6b: 901–1024 px: de IC-tegel loopt niet over, de knop staat erin, de tekst houdt ≥ 200 px', tile.every((t) => t.over <= 1 && t.goOut <= 0 && t.text >= 200), JSON.stringify(tile));
  check('U5b.6: smalle schermen: rolkaarten zonder overlap, hele tekst, geen horizontale scroll, één kolom', nres.every((r) => r.overlap === 0 && r.clipped === 0 && r.over <= 0 && r.stacked), JSON.stringify(nres));
}
{
  // UI round U5c: header and training banner on phone and tablet (docs/rondes/ronde-U5.md).
  const chrome = async (w, h, route = '#/') => {
    // Portrait at phone width without touch: a narrow browser window (U6a asks a touch phone held upright to turn).
    const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 900 && w > h });
    const pg = await ctx.newPage();
    await pg.goto(file + route);
    await pg.waitForTimeout(300);
    return { ctx, pg };
  };
  const navState = (pg) => pg.evaluate(() => {
    const vis = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
    const inView = (e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth; };
    const bar = document.querySelector('.appbar').getBoundingClientRect();
    const items = [...document.querySelectorAll('nav[aria-label="Hoofdmenu"] .navbtn')];
    const nav = document.querySelector('nav[aria-label="Hoofdmenu"]').getBoundingClientRect();
    const banner = document.querySelector('.training-banner');
    const main = banner.querySelector('strong');
    return {
      barH: Math.round(bar.height), navH: Math.round(nav.height), menu: vis(document.querySelector('.menu-btn')),
      items: items.length, shown: items.filter(vis).length, allInView: items.every((e) => vis(e) && inView(e)),
      bannerH: Math.round(banner.getBoundingClientRect().height), mainText: main.innerText, mainCut: main.scrollWidth > main.clientWidth + 1,
      extraShown: vis(banner.querySelector('.banner-extra')), uitleg: vis(banner.querySelector('.banner-more')),
      release: document.querySelector('.brand-sub')?.innerText ?? '', title: document.title,
    };
  });
  const phone = [];
  for (const [w, h] of [[390, 844], [844, 390]]) {
    const { ctx, pg } = await chrome(w, h);
    const closed = await navState(pg);
    await pg.getByRole('button', { name: 'Menu' }).click();
    const open = await navState(pg);
    await pg.keyboard.press('Escape');
    const esc = await navState(pg);
    await pg.getByRole('button', { name: 'Menu' }).click();
    await pg.locator('nav[aria-label="Hoofdmenu"]').getByRole('button', { name: 'Fysiologie-lab' }).click();
    await pg.waitForTimeout(200);
    const after = { ...(await navState(pg)), hash: await pg.evaluate(() => location.hash) };
    await pg.getByRole('button', { name: 'Uitleg' }).click();
    const expl = await pg.evaluate(() => { const e = document.querySelector('.banner-extra'); return { shown: !!e && e.getClientRects().length > 0, text: e?.innerText ?? '' }; });
    phone.push({ w, h, closed, open, esc, after, expl });
    await ctx.close();
  }
  check('U5c.1: telefoon: kop één regel ≤ 56 px; navigatie achter "Menu", alle zeven in beeld, keuze navigeert en sluit, Escape sluit', phone.every((r) => r.closed.barH <= 56 && r.closed.menu && r.closed.shown === 0 && r.open.items === 7 && r.open.allInView && r.esc.shown === 0 && r.after.shown === 0 && r.after.hash === '#/lab'), JSON.stringify(phone.map((r) => ({ w: r.w, bar: r.closed.barH, shown: [r.closed.shown, r.open.shown, r.esc.shown, r.after.shown], inView: r.open.allInView, hash: r.after.hash }))));
  check('U5c.2: telefoon: trainingsbalk één regel met de hele hoofdregel; uitleg met één tik', phone.every((r) => r.closed.bannerH <= 30 && r.closed.mainText === 'Trainingssimulatie, niet voor klinisch gebruik' && !r.closed.mainCut && !r.closed.extraShown && r.closed.uitleg && r.expl.shown && /Golfvormen zijn synthetisch/.test(r.expl.text) && /\bP\b/.test(r.expl.text)), JSON.stringify(phone.map((r) => ({ w: r.w, h: r.closed.bannerH, cut: r.closed.mainCut, extra: r.expl.shown }))));
  const tab = await chrome(1024, 768);
  const t1024 = await navState(tab.pg);
  await tab.pg.goto(file + '#/ic');
  await tab.pg.waitForTimeout(300);
  const t1024ic = { ...(await navState(tab.pg)), over: await tab.pg.evaluate(() => document.documentElement.scrollWidth - innerWidth) };
  await tab.ctx.close();
  const desk = await chrome(1366, 768);
  const t1366 = await navState(desk.pg);
  await desk.ctx.close();
  check('U5c.3: 1024 px: navigatie op één regel, kop niet hoger dan op 1366 px, ook met het niveaulabel (IC-lijst)', [t1024, t1024ic].every((t) => t.navH <= 48 && t.shown === 7 && t.barH <= t1366.barH) && t1024ic.over <= 0, `nav ${t1024.navH}/${t1024ic.navH} px, kop ${t1024.barH}/${t1024ic.barH} / ${t1366.barH} px, overloop ${t1024ic.over}`);
  check('U5c.4: 1366 px: zeven navigatieknoppen zichtbaar, geen menuknop, balk met uitleg op één regel', t1366.shown === 7 && !t1366.menu && t1366.extraShown && !t1366.uitleg && t1366.bannerH <= 30, JSON.stringify({ shown: t1366.shown, menu: t1366.menu, h: t1366.bannerH }));
  check('U5c.5: versie uit één bron die niet veroudert', t1366.release === 'Prototype R2, in ontwikkeling' && !/R1a|ronde 9|R2\.9/.test(t1366.title + t1366.release) && t1366.title.startsWith('Dienstsimulator kinder-cardiothoracale chirurgie'), `${t1366.release} | ${t1366.title}`);
}
{
  // UI round U6a: the app on a phone, installable and offline, landscape (docs/rondes/ronde-U6.md).
  const { createServer } = await import('node:http');
  const { readFileSync: rf, existsSync } = await import('node:fs');
  const appDir = new URL('../dist/app/', import.meta.url);
  const types = { html: 'text/html', js: 'text/javascript', webmanifest: 'application/manifest+json', png: 'image/png' };
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html';
    const f = new URL(path, appDir);
    if (path.includes('..') || !existsSync(f)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': types[path.split('.').pop()] ?? 'application/octet-stream' });
    res.end(rf(f));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}/`;
  const man = existsSync(new URL('manifest.webmanifest', appDir)) ? JSON.parse(rf(new URL('manifest.webmanifest', appDir), 'utf8')) : {};
  const icons = ['icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'].every((f) => existsSync(new URL(f, appDir)));
  const actx = await b.newContext({ viewport: { width: 1366, height: 768 } });
  const ap = await actx.newPage();
  const apErrors = [];
  ap.on('pageerror', (e) => apErrors.push(e.message));
  await ap.goto(base);
  const links = await ap.evaluate(() => ({ manifest: document.querySelector('link[rel="manifest"]')?.getAttribute('href'), apple: document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute('href') }));
  check('U6a.1: dist/app met manifest (standalone, liggend), service worker en iconen; de pagina linkt ze', man.short_name === 'Dienstsimulator' && man.name?.startsWith('Dienstsimulator') && man.start_url === './' && man.scope === './' && man.display === 'standalone' && man.orientation === 'landscape' && !!man.background_color && !!man.theme_color && man.icons?.some((i) => i.purpose === 'maskable') && icons && existsSync(new URL('sw.js', appDir)) && links.manifest === './manifest.webmanifest' && links.apple === './apple-touch-icon.png', JSON.stringify({ display: man.display, orientation: man.orientation, icons, links }));
  const sw = await ap.evaluate(async () => {
    const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(() => r(null), 8000))]);
    const keys = await caches.keys();
    const cached = keys.length ? (await (await caches.open(keys[0])).keys()).map((r) => new URL(r.url).pathname) : [];
    return { active: !!reg?.active, keys, cached };
  });
  await actx.setOffline(true);
  await ap.reload();
  await ap.waitForTimeout(500);
  const offlineOk = await ap.getByRole('heading', { name: 'Waar wil je mee oefenen?' }).isVisible().catch(() => false);
  await actx.close();
  const fctx = await b.newContext();
  const fp = await fctx.newPage();
  const fErrors = [];
  fp.on('pageerror', (e) => fErrors.push(e.message));
  fp.on('console', (m) => { if (m.type() === 'error' && /service ?worker|sw\.js/i.test(m.text())) fErrors.push(m.text()); });
  await fp.goto(file + '#/');
  await fp.waitForTimeout(500);
  const fileSw = await fp.evaluate(async () => ('serviceWorker' in navigator ? (await navigator.serviceWorker.getRegistrations()).length : 0)).catch(() => 0);
  await fctx.close();
  check('U6a.2: over http een service worker met de app in de cache, en offline laadt de app; als bestand geen registratie en geen fout', sw.active && sw.keys.length === 1 && /^dienstsimulator-[0-9a-f]{12}$/.test(sw.keys[0]) && ['/', '/index.html', '/manifest.webmanifest'].every((f) => sw.cached.includes(f)) && offlineOk && fileSw === 0 && fErrors.length === 0 && apErrors.length === 0, JSON.stringify({ sw, offlineOk, fileSw, fErrors, apErrors }).slice(0, 300));
  // U6a.3: portrait phone asks to turn; landscape phone and a narrow desktop window do not.
  const rot = [];
  for (const [w, h, mobile] of [[390, 844, true], [844, 390, true], [390, 844, false]]) {
    const rctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile });
    const rp = await rctx.newPage();
    await rp.goto(base);
    await rp.waitForTimeout(300);
    rot.push({ w, h, mobile, hint: await rp.getByTestId('rotate-hint').isVisible(), text: await rp.getByTestId('rotate-hint').innerText().catch(() => ''), banner: await rp.getByRole('complementary', { name: 'Trainingsmelding' }).isVisible(), covered: await rp.evaluate(() => { const r = document.querySelector('.training-banner').getBoundingClientRect(); const el = document.elementFromPoint(r.left + 20, r.top + r.height / 2); return !el?.closest('.training-banner'); }) });
    await rctx.close();
  }
  check('U6a.3: telefoon staand: "Draai je telefoon" onder de zichtbare trainingsbalk; liggend en op een smal desktopvenster niet', rot[0].hint && /Draai je telefoon/.test(rot[0].text) && rot[0].banner && !rot[0].covered && !rot[1].hint && !rot[2].hint, JSON.stringify(rot.map((r) => ({ w: r.w, mobile: r.mobile, hint: r.hint, banner: r.banner, covered: r.covered }))));
  // U6a.4: install control in the settings.
  const inst = {};
  {
    const ictx = await b.newContext({ viewport: { width: 1366, height: 768 } });
    const ip = await ictx.newPage();
    await ip.goto(base);
    await ip.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => { window.__prompted = true; return Promise.resolve(); }; window.dispatchEvent(e); });
    await ip.getByRole('button', { name: 'Instellingen' }).click();
    inst.button = await ip.getByRole('button', { name: 'Installeer als app' }).isVisible();
    await ip.getByRole('button', { name: 'Installeer als app' }).click();
    inst.prompted = await ip.evaluate(() => window.__prompted === true);
    await ictx.close();
  }
  {
    const ictx = await b.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
    const ip = await ictx.newPage();
    await ip.goto(base);
    await ip.getByRole('button', { name: 'Instellingen' }).click();
    inst.ios = await ip.getByTestId('install-state').innerText().catch(() => '');
    await ictx.close();
  }
  {
    const ictx = await b.newContext({ viewport: { width: 844, height: 390 } });
    const ip = await ictx.newPage();
    await ip.addInitScript(() => { const mm = window.matchMedia.bind(window); window.matchMedia = (q) => (q === '(display-mode: standalone)' ? { matches: true, media: q, addEventListener() {}, removeEventListener() {} } : mm(q)); });
    await ip.goto(base);
    await ip.getByRole('button', { name: 'Instellingen' }).click();
    inst.standalone = await ip.getByTestId('install-state').innerText().catch(() => '');
    await ictx.close();
  }
  check('U6a.4: installeren vanuit Instellingen: knop als de browser het aanbiedt, uitleg op een iPhone, melding in de geïnstalleerde app', inst.button && inst.prompted && /Deel, dan .*Zet op beginscherm|Deel.*Zet op beginscherm/.test(inst.ios) && /Geïnstalleerd als app/.test(inst.standalone), JSON.stringify(inst));
  server.close();
}
check('U1: startmenu heeft één hoofdknop (IC-dienst), review en register onder "Voor experts"', (await p.locator('.start-main').count()) === 1 && (await p.locator('.start-main').innerText()).startsWith('IC-dienst') && (await p.getByRole('region', { name: 'Andere oefeningen' }).getByRole('button').allInnerTexts()).map((x) => x.split('\n')[0]).join('|') === 'OK-simulator|MDO|Fysiologie-lab' && (await p.getByRole('region', { name: 'Voor experts' }).getByRole('button').allInnerTexts()).map((x) => x.split('\n')[0]).join('|') === 'Reviewmodus|Parameterregister');
{
  // UI round U1, own context so the setting does not leak: night mode dims surfaces, not the alarms, and a tile
  // outside its limits keeps its value still (frame and tint carry the alarm).
  const nctx = await b.newContext({ viewport: { width: 1366, height: 768 } });
  const np = await nctx.newPage();
  await np.goto(file + '#/');
  await np.evaluate(() => localStorage.setItem('dsim.r1a.settings', JSON.stringify({ night: true })));
  await np.goto(file + '#/ic/V1');
  await np.reload(); // a hash change keeps the page; the setting is read at start
  await np.getByRole('dialog', { name: 'Overdracht' }).getByRole('button', { name: 'Naar bed' }).click();
  await np.evaluate(() => window.dsim.fastForward(420));
  await np.locator('.ntile.alarm-medium, .ntile.alarm-high').first().waitFor({ timeout: 10000 });
  await np.getByRole('button', { name: 'Simulatie pauzeren' }).click(); // measure a still state, not a race with the clock
  const look = await np.evaluate(() => ({
    panel: getComputedStyle(document.querySelector('.werkbalk')).backgroundColor, // var(--panel), U3 tool bar
    ink: getComputedStyle(document.querySelector('.screen.icu')).color,
    night: document.querySelector('.screen.icu')?.classList.contains('night'),
    filter: getComputedStyle(document.querySelector('.screen.icu')).filter,
    size: getComputedStyle(document.querySelector('.screen.icu')).fontSize,
    wave: getComputedStyle(document.querySelector('.screen.icu canvas')).filter,
    calm: getComputedStyle(document.querySelector('.ntile:not(.alarm-high):not(.alarm-medium):not(.alarm-low)')).filter,
    loud: getComputedStyle(document.querySelector('.ntile.alarm-medium, .ntile.alarm-high')).filter,
    rea: getComputedStyle(document.querySelector('.rea-btn')).borderColor,
    bar: getComputedStyle(document.querySelector('.alarmbar')).backgroundColor,
    anim: getComputedStyle(document.querySelector('.ntile.alarm-medium .nval, .ntile.alarm-high .nval')).animationName,
    cut: (() => { const m = document.querySelector('.alarmbar .alarm-main'); return m ? m.scrollWidth > m.clientWidth + 1 || m.scrollHeight > m.clientHeight + 1 : null; })(),
  }));
  check('U1: nachtstand zonder filter maar met donkerder vlakken, tekst en monitor (alarmtegel niet), 15 px, één rood voor HOOG, alarmbalk even fel, alarmwaarde knippert niet, alarmtekst niet afgekapt', look.night === true && look.filter === 'none' && look.size === '15px' && /brightness/.test(look.wave) && /brightness/.test(look.calm) && look.loud === 'none' && look.rea === 'rgb(212, 43, 36)' && look.panel === 'rgb(13, 17, 22)' && look.ink === 'rgb(185, 193, 203)' && /rgb\((246, 196, 67|212, 43, 36)\)/.test(look.bar) && look.anim === 'none' && look.cut === false, JSON.stringify(look));
  // On a narrower screen the alarm text wraps on words, not per letter, and the header keeps its height.
  const narrow = [];
  for (const [w, h] of [[1280, 720], [1024, 700]]) {
    await np.setViewportSize({ width: w, height: h });
    await np.waitForTimeout(300);
    narrow.push(await np.evaluate(() => {
      const m = document.querySelector('.alarmbar .alarm-main');
      return { text: m.getBoundingClientRect().width, head: document.querySelector('.icu-head').getBoundingClientRect().height, lines: Math.round(m.getBoundingClientRect().height / parseFloat(getComputedStyle(m).lineHeight)), cut: m.scrollWidth > m.clientWidth + 1 || m.scrollHeight > m.clientHeight + 1, overlap: (() => { const a = document.querySelector('.alarmbar .mute').getBoundingClientRect(); const c = document.querySelector('.clocks').getBoundingClientRect(); return a.left < c.right - 1 && a.right > c.left + 1 && a.top < c.bottom - 1 && a.bottom > c.top + 1; })() };
    }));
  }
  // 1280 px: one header row. 1024 px: the alarm bar moves to its own row, so the header may be taller there.
  check('U1: smaller scherm: alarmtekst niet afgekapt, minstens 100 px breed, hooguit drie regels, niets over de klok, kop ≤ 80 px (1280) en ≤ 130 px (1024)', narrow.every((x, i) => !x.cut && !x.overlap && x.text >= 100 && x.lines <= 3 && x.head <= (i === 0 ? 80 : 130)), JSON.stringify(narrow));
  await nctx.close();
}
{
  // UI round U3 (proposal B, docs/ui/README.md §2): one tool bar on the left, one panel beside a monitor that stays
  // large; prescribing is a drawer beside the monitor; the medication tab (F10), trends with the patient's own
  // baseline (F6) and a cartoon whose pumps can be recognised (F7). Own context, V1 (two pumps and maintenance).
  const uctx = await b.newContext({ viewport: { width: 1366, height: 768 } });
  const up = await uctx.newPage();
  up.setDefaultTimeout(8000);
  up.on('pageerror', (e) => errors.push(e.message));
  try {
    await up.goto(file + '#/ic/V1');
    await up.getByRole('dialog', { name: 'Overdracht' }).getByRole('button', { name: 'Naar bed' }).click();
    await up.getByRole('button', { name: 'Simulatie pauzeren' }).click();
    const geo = () => up.evaluate(() => {
      const w = (s) => document.querySelector(s)?.getBoundingClientRect() ?? null;
      const main = w('.icu-main');
      const mon = w('.bedside');
      const c = mon ? document.elementFromPoint(mon.left + mon.width / 2, mon.top + mon.height / 2) : null;
      return { main: main?.width ?? 0, mon: mon?.width ?? 0, monFree: !!c?.closest('.bedside'), back: document.querySelectorAll('.modal-back').length, bar: w('.werkbalk') };
    });
    const kijken = up.getByRole('tablist', { name: 'Kijken' });
    const tabs = (await kijken.getByRole('tab').evaluateAll((ts) => ts.map((x) => x.querySelector('.wlab')?.textContent ?? x.textContent ?? ''))).map((x) => x.replace(/\s+/g, ' ').trim()); // the glyphs are decoration
    const acts = (await up.getByRole('navigation', { name: 'Acties' }).getByRole('button').evaluateAll((bs) => bs.map((x) => x.getAttribute('aria-label') ?? x.textContent)));
    const g0 = await geo();
    const reaInBar = await up.locator('.werkbalk').getByRole('button', { name: 'Reanimatiesein geven' }).count();
    check('U3: werkbalk links met kijken, handelen en het reanimatiesein apart', g0.bar !== null && g0.bar.left < 20 && g0.bar.width <= 110 && tabs.map((x) => x.split(' (')[0]).join('|') === 'Aan bed|Overzicht|Medicatie|Trends|Uitslagen|Logboek|Patiënt' && acts.join('|') === 'Voorschrijven|Beademing en zuurstof|Onderzoek|Ritme en reanimatie|Pacing|Procedures en besluiten|Collega bellen' && reaInBar === 1, `${tabs.join('|')} / ${acts.join('|')} / rea ${reaInBar}`);
    const bedSel = await kijken.getByRole('tab', { name: 'Aan bed' }).getAttribute('aria-selected');
    check('U3: aan bed: patiënt en onderzoek in het paneel, monitor houdt minstens 55 % van de breedte', bedSel === 'true' && (await up.locator('section.bedview svg.pt-figure').isVisible()) && g0.mon >= 0.55 * g0.main && g0.monFree, `monitor ${Math.round(g0.mon)} van ${Math.round(g0.main)} px`);
    // F7: one recognisable syringe pump per running infusion, named, on the pole; the maintenance fluid on its own pump.
    const fig = async () => up.evaluate(() => {
      const r = window.dsim.runner();
      const run = Object.entries(r.snap.infusions).filter(([d, v]) => d !== 'ino' && v > 0).map(([d]) => d).sort();
      const pumps = [...document.querySelectorAll('svg.pt-figure [data-pump]')];
      // Tegenlezing T2: the name must be readable on screen, not only present in the DOM (at least 10 px high at 1366 px).
    const textH = Math.min(...pumps.map((g) => g.querySelector('text')?.getBoundingClientRect().height ?? 0));
    return { run, drawn: pumps.map((g) => g.getAttribute('data-pump')).filter((x) => x !== 'onderhoud').sort(), syringes: pumps.filter((g) => g.querySelector('.syringe')).length, named: pumps.filter((g) => (g.textContent ?? '').trim().length > 0).length, n: pumps.length, maint: pumps.some((g) => g.getAttribute('data-pump') === 'onderhoud'), textH: Math.round(textH * 10) / 10 };
    });
    const f0 = await fig();
    await up.evaluate(() => { const r = window.dsim.runner(); r.act({ type: 'infusion_set', drug: 'dobutamine', dose: 5 }); r.runFor(400); });
    await up.waitForTimeout(700);
    const f1 = await fig();
    check('U3 (F7): elke lopende pomp als herkenbare spuitpomp met naam; een nieuwe spuit verschijnt aan de paal', f0.run.length >= 2 && f0.drawn.join() === f0.run.join() && f0.syringes === f0.run.length && f0.named === f0.n && f0.maint && f0.textH >= 10 && f1.drawn.join() === f1.run.join() && f1.drawn.includes('dobutamine'), `${JSON.stringify(f0)} → ${f1.drawn.join(',')}`);
    // Prescribing: a drawer beside the monitor, not a modal over it; what runs comes first; one way to close.
    await up.getByRole('navigation', { name: 'Acties' }).getByRole('button', { name: 'Voorschrijven' }).click();
    const rx = up.getByRole('dialog', { name: 'Voorschrijven' });
    const g1 = await geo();
    const firstRows = await rx.locator('tbody tr').evaluateAll((rs) => rs.slice(0, 3).map((x) => x.getAttribute('data-item')));
    const tilesCut = await up.evaluate(() => [...document.querySelectorAll('.mrow .ntile')].filter((t) => t.scrollHeight > t.clientHeight + 1 || t.scrollWidth > t.clientWidth + 1).map((t) => t.querySelector('.ntile-head')?.textContent));
    check('U3: voorschrijven als lade naast de monitor: monitor zichtbaar en onbedekt, geen achtergrond, elke tegel past', (await rx.isVisible()) && (await rx.getAttribute('aria-modal')) !== 'true' && g1.back === 0 && g1.monFree && g1.mon >= 0.45 * g1.main && tilesCut.length === 0, `monitor ${Math.round(g1.mon)} van ${Math.round(g1.main)} px; afgekapt: ${tilesCut.join(',')}`);
    check('U3: voorschrijven: wat loopt staat bovenaan; één sluitknop', ['noradrenaline', 'propofol', 'dobutamine'].every((x) => firstRows.includes(x)) && (await rx.getByRole('button', { name: 'Klaar' }).count()) === 0 && (await rx.getByRole('button', { name: 'Sluiten' }).count()) === 1, firstRows.join(','));
    // Tegenlezing T6: a pump that starts while the drawer is open does not reorder the rows under the cursor.
    const order0 = await rx.locator('tbody tr').evaluateAll((rs) => rs.map((x) => x.getAttribute('data-item')).join());
    await up.evaluate(() => { const r = window.dsim.runner(); r.act({ type: 'infusion_set', drug: 'milrinon', dose: 0.25 }); r.runFor(600); });
    await up.waitForTimeout(700);
    const order1 = await rx.locator('tbody tr').evaluateAll((rs) => rs.map((x) => x.getAttribute('data-item')).join());
    check('U3 (T6): de rijen van voorschrijven verspringen niet als een pomp start terwijl de lade open is', order0 === order1 && (await up.evaluate(() => (window.dsim.runner().snap.infusions.milrinon ?? 0) > 0)));
    // U3.11–U3.15 (from PR #38): running pumps carry a "loopt" badge; the orders stay in view at the foot of the drawer.
    const rxRun = await up.evaluate(() => Object.entries(window.dsim.runner().snap.infusions).filter(([, v]) => v > 0).map(([k]) => k).sort());
    const rxRows = await rx.locator('tbody tr').evaluateAll((rs) => rs.map((x) => x.getAttribute('data-item')));
    const badged = (await rx.locator('tbody tr:has(.run-badge)').evaluateAll((rs) => rs.map((x) => x.getAttribute('data-item')))).sort();
    const badgeText = await rx.locator('.run-badge').first().textContent().catch(() => '');
    check('U3.15 (uit #38): in voorschrijven draagt elke lopende pomp het label "loopt", een stilstaande niet', badged.length > 0 && badged.join() === rxRows.filter((x) => rxRun.includes(x)).sort().join() && /^loopt/.test(badgeText ?? ''), `${badged.join(',')} / ${rxRun.join(',')}`);
    const ordersBox = await up.evaluate(() => {
      const d = document.querySelector('[role="dialog"][aria-label="Voorschrijven"]');
      const o = d?.querySelector('section[aria-label="Opdrachten"]');
      if (!d || !o) return null;
      const a = o.getBoundingClientRect(); const b = d.getBoundingClientRect();
      return { inDrawer: a.top >= b.top - 1 && a.bottom <= b.bottom + 1 && a.bottom <= window.innerHeight + 1, inFoot: !!o.closest('.modal-foot') };
    });
    check('U3.14 (uit #38): de opdrachten staan onderaan de lade in beeld, zonder scrollen', !!ordersBox && ordersBox.inDrawer && ordersBox.inFoot, JSON.stringify(ordersBox));
    await rx.getByRole('button', { name: 'Sluiten' }).click();
    check('U3: na sluiten terug in het paneel van daarvoor (aan bed)', (await rx.count()) === 0 && (await up.locator('section.bedview').isVisible()));
    // Closing the panel gives the monitor the room; "Aan bed" brings the patient back.
    await up.getByRole('tabpanel').getByRole('button', { name: 'Sluiten' }).click();
    const g2 = await geo();
    const noneSel = (await kijken.getByRole('tab', { selected: true }).count()) === 0;
    await kijken.getByRole('tab', { name: 'Aan bed' }).click();
    check('U3: paneel dicht: monitor over bijna de hele breedte; "Aan bed" opent het weer', g2.mon >= 0.85 * g2.main && noneSel && (await up.locator('section.bedview').isVisible()), `${Math.round((100 * g2.mon) / g2.main)} %`);
    // F10: the medication tab: what runs now, with dose and rate; change the dose or stop at once; stand-by has a place.
    await kijken.getByRole('tab', { name: 'Medicatie' }).click();
    const med = up.getByRole('tabpanel', { name: 'Medicatie' });
    const medRows = await med.locator('tr[data-item]').evaluateAll((rs) => rs.map((x) => x.getAttribute('data-item')).sort());
    const runNow = await up.evaluate(() => Object.entries(window.dsim.runner().snap.infusions).filter(([d, v]) => d !== 'ino' && v > 0).map(([d]) => d).sort());
    const medText = await med.innerText();
    const sb = med.getByRole('button', { name: /^Stand-by/ });
    // IC round 17.1 (S4) replaces the check on the disabled button: stand-by works now (see the block "R17.1").
    check('U3 (F10): medicatietab toont elke lopende pomp met dosis en mL/u, het onderhoud, en per pomp een werkende knop Stand-by', medRows.join() === runNow.join() && /Onderhoud/i.test(medText) && (await sb.count()) === runNow.length && (await sb.first().isEnabled()) && !/nog niet/i.test(medText), `${medRows.join(',')}`);
    // Tegenlezing T8: the column "Nu" gives what the pump does now, in mL/h, for every running row.
    const nowCells = await med.locator('tr[data-item] td:nth-child(2)').allInnerTexts();
    check('U3 (F10, T8): per lopende pomp staat in "Nu" de huidige dosis met mL/u', nowCells.length === medRows.length && nowCells.every((x) => /mL\/u/.test(x)), nowCells.join(' | '));
    const nora = med.locator('tr[data-item="noradrenaline"]');
    await nora.getByLabel(/^Dosis Noradrenaline in/).fill('0,1');
    await nora.getByRole('button', { name: /^(Opdragen|Toch opdragen)$/ }).click();
    await med.locator('tr[data-item="propofol"]').getByRole('button', { name: 'Stop' }).click();
    await up.waitForTimeout(300);
    const q = await up.evaluate(() => window.dsim.runner().queued().map((a) => `${a.type}:${a.drug}:${a.dose}`));
    const ordersInTab = await med.locator('section[aria-label="Opdrachten"]').innerText();
    check('U3 (F10): dosis aanpassen en stoppen vanuit de medicatietab gaan als opdracht naar de verpleegkundige', q.includes('infusion_set:noradrenaline:0.1') && q.includes('infusion_set:propofol:0') && /Noradrenaline/.test(ordersInTab), `${q.join(' | ')}`);
    // Tegenlezing T5: switching panels keeps a half-written SBAR; only "Sluiten" discards it.
    await up.getByRole('navigation', { name: 'Acties' }).getByRole('button', { name: 'Collega bellen' }).click();
    const call = up.getByRole('dialog', { name: 'Collega bellen (SBAR)' });
    await call.getByPlaceholder('Patiënt, ingreep, beloop').fill('Dag 0 na CABG');
    await kijken.getByRole('tab', { name: 'Uitslagen' }).click();
    await up.getByRole('navigation', { name: 'Acties' }).getByRole('button', { name: 'Collega bellen' }).click();
    const kept = await call.getByPlaceholder('Patiënt, ingreep, beloop').inputValue();
    await call.getByRole('button', { name: 'Sluiten' }).click();
    await up.getByRole('navigation', { name: 'Acties' }).getByRole('button', { name: 'Collega bellen' }).click();
    const fresh = await call.getByPlaceholder('Patiënt, ingreep, beloop').inputValue();
    await call.getByRole('button', { name: 'Sluiten' }).click();
    // U3.11–U3.15 (from PR #38): while calling, the clock stands still and the screen says so above the monitor.
    await up.getByRole('navigation', { name: 'Acties' }).getByRole('button', { name: 'Collega bellen' }).click();
    const hold = await up.evaluate(() => {
      const h = document.querySelector('.monitor-wrap > .hold-bar'); const m = document.querySelector('.bedside');
      return h && m ? { text: h.textContent, above: h.getBoundingClientRect().bottom <= m.getBoundingClientRect().top + 1 } : null;
    });
    await kijken.getByRole('tab', { name: 'Logboek' }).click(); // the call panel is kept, but the clock runs again
    const holdKept = await up.locator('.hold-bar').count();
    await up.getByRole('navigation', { name: 'Acties' }).getByRole('button', { name: 'Collega bellen' }).click();
    await call.getByRole('button', { name: 'Sluiten' }).click();
    const holdGone = await up.locator('.hold-bar').count();
    check('U3.12 (uit #38): zolang het belpaneel open is, staat boven de monitor dat de klok stilstaat; achter een ander paneel en na sluiten niet', !!hold && hold.above && /klok staat stil/.test(hold.text ?? '') && holdKept === 0 && holdGone === 0, `${JSON.stringify(hold)} / achter Logboek ${holdKept}`);
    check('U3 (T5): wisselen van paneel bewaart een half geschreven SBAR; sluiten gooit hem weg', kept === 'Dag 0 na CABG' && fresh === '', `${kept} / ${fresh}`);
    // Tegenlezing T4: messages never lie over the panel or its buttons (they sit on the monitor).
    await up.getByRole('navigation', { name: 'Acties' }).getByRole('button', { name: 'Onderzoek', exact: true }).click();
    const labs0 = await up.evaluate(() => window.dsim.runner().log.filter((e) => ['uitslag', 'oproep', 'besluit', 'waarschuwing', 'gebeurtenis'].includes(e.kind)).length); // the kinds that show as a message
    await up.evaluate(() => { const r = window.dsim.runner(); for (const test of ['abg', 'vbg', 'coag', 'cxr', 'ecg']) r.act({ type: 'lab_request', test }); r.runFor(400); });
    await up.locator('.toast').first().waitFor({ timeout: 5000 });
    const toastOver = await up.evaluate(() => {
      const hit = (a, b) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
      const panel = document.querySelector('.icu-panel')?.getBoundingClientRect();
      const bar = document.querySelector('.werkbalk')?.getBoundingClientRect();
      return [...document.querySelectorAll('.toast')].filter((t) => { const r = t.getBoundingClientRect(); return (panel && hit(r, panel)) || (bar && hit(r, bar)); }).length;
    });
    check('U3 (T4): meldingen liggen niet over het paneel of de werkbalk', toastOver === 0, `${toastOver} over het paneel`);
    await up.getByRole('dialog', { name: 'Onderzoek aanvragen' }).getByRole('button', { name: 'Sluiten' }).click();
    // U3.13 (from PR #38, tegenlezing T3 there): a burst of messages shows at most the two newest on the monitor.
    // (the results of the three requests above; more sim time here would reach the planned meeting)
    const nToasts = await up.locator('.toast').count();
    const logged = (await up.evaluate(() => window.dsim.runner().log.filter((e) => ['uitslag', 'oproep', 'besluit', 'waarschuwing', 'gebeurtenis'].includes(e.kind)).length)) - labs0;
    check('U3.13 (uit #38): bij een reeks meldingen staan er hooguit twee tegelijk op de monitor', nToasts >= 1 && nToasts <= 2 && logged >= 3, `${nToasts} meldingen, ${logged} nieuwe meldingen in het logboek`);
    // F6: trend curves of the monitored values with the patient's own value at arrival as reference.
    await up.evaluate(() => window.dsim.runner().runFor(300));
    await kijken.getByRole('tab', { name: 'Trends' }).click();
    await up.waitForTimeout(400);
    const tr = await up.evaluate(() => {
      const r = window.dsim.runner();
      const cards = [...document.querySelectorAll('[role="tabpanel"] .trend-card')];
      return { ids: cards.map((c) => c.getAttribute('data-trend')), dashed: cards.filter((c) => c.querySelector('path[stroke-dasharray]')).length, base: cards.map((c) => c.getAttribute('data-baseline')), hr0: Math.round(r.trend[0].hr), map0: Math.round(r.trend[0].map), text: document.querySelector('[role="tabpanel"]')?.textContent ?? '', ch: r.channels };
    });
    check('U3 (F6): trends van HF, MAP en CVD met de eigen waarde bij aankomst als gestippelde referentie, eerlijk gelabeld', tr.ids.slice(0, 3).join() === 'hr,map,cvp' && tr.dashed === tr.ids.length && tr.base[0] === String(tr.hr0) && tr.base[1] === String(tr.map0) && /bij aankomst/.test(tr.text) && /model/i.test(tr.text), JSON.stringify({ ids: tr.ids, base: tr.base, hr0: tr.hr0, map0: tr.map0 }));
    // Tegenlezing T1: with an alarm (the header grows) every button of the tool bar stays in view, at 1366 and 1024 px.
    const allIn = () => up.evaluate(() => {
      const box = document.querySelector('.werkbalk').getBoundingClientRect();
      return [...document.querySelectorAll('.werkbalk .wbtn')].filter((x) => { const r = x.getBoundingClientRect(); return r.top < box.top - 1 || r.bottom > box.bottom + 1; }).map((x) => x.getAttribute('aria-label') ?? x.textContent);
    });
    const alarmOn = await up.evaluate(() => window.dsim.runner().activeAlarms().length > 0);
    const out1366 = await allIn();
    await up.setViewportSize({ width: 1024, height: 768 });
    await up.waitForTimeout(300);
    const out1024 = await allIn();
    check('U3 (T1): met een alarm staat elke knop van de werkbalk in beeld (1366×768 en 1024×768)', alarmOn && out1366.length === 0 && out1024.length === 0, `${out1366.join(',')} / ${out1024.join(',')}`);
    // At 1024 px the tool bar, a panel and the monitor still fit side by side.
    await up.setViewportSize({ width: 1024, height: 700 });
    await kijken.getByRole('tab', { name: 'Aan bed' }).click();
    await up.waitForTimeout(300);
    const g3 = await geo();
    const over = await up.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check('U3: 1024 px: werkbalk, paneel en monitor naast elkaar, niets breder dan het scherm', g3.monFree && g3.mon >= 0.45 * g3.main && over <= 0, `monitor ${Math.round(g3.mon)} van ${Math.round(g3.main)} px, overloop ${over}`);
    // U3.14 (tegenlezing T1): at 1024×700 with many orders the list above the orders keeps rows in view.
    await up.setViewportSize({ width: 1024, height: 700 });
    await up.evaluate(() => { const r = window.dsim.runner(); for (let k = 0; k < 10; k++) { r.act({ type: 'drug_bolus', drug: 'calcium', dose: 10 }); r.runFor(1); } });
    await up.getByRole('navigation', { name: 'Acties' }).getByRole('button', { name: 'Voorschrijven' }).click();
    await up.waitForTimeout(300);
    const low = await up.evaluate(() => {
      const d = document.querySelector('[role="dialog"][aria-label="Voorschrijven"]'); const body = d.querySelector('.modal-body').getBoundingClientRect();
      const o = d.querySelector('section[aria-label="Opdrachten"]').getBoundingClientRect();
      const rows = [...d.querySelectorAll('tbody tr .rx-name')].filter((r) => { const b = r.getBoundingClientRect(); return b.top >= body.top && b.bottom <= body.bottom; }).length; // a row is tall; its name in view is enough
      return { rows, orders: d.querySelectorAll('section[aria-label="Opdrachten"] li, section[aria-label="Opdrachten"] tr').length, ordersIn: o.bottom <= window.innerHeight + 1 };
    });
    await up.getByRole('dialog', { name: 'Voorschrijven' }).getByRole('button', { name: 'Sluiten' }).click();
    check('U3.14 (uit #38, T1): bij 1024×700 met veel opdrachten blijft in voorschrijven de naam van een middel in beeld boven de opdrachten', low.rows >= 1 && low.orders >= 5 && low.ordersIn, JSON.stringify(low));
    // U3.11–U3.15 (from PR #38): the resuscitation call closes the call panel and is given once, also while the clock stands still.
    await up.setViewportSize({ width: 1366, height: 768 });
    await up.getByRole('navigation', { name: 'Acties' }).getByRole('button', { name: 'Collega bellen' }).click();
    const reaBtn = up.locator('.werkbalk').getByRole('button', { name: 'Reanimatiesein geven' });
    await reaBtn.click();
    const reaAfter = { label: await reaBtn.textContent(), callOpen: await up.getByRole('dialog', { name: 'Collega bellen (SBAR)' }).count(), disabled: await reaBtn.isDisabled(), queued: await up.evaluate(() => window.dsim.runner().queued().filter((a) => a.type === 'rea_alarm').length + window.dsim.runner().runlog.actions.filter((a) => a.action.type === 'rea_alarm').length) };
    check('U3.12 (uit #38): het reanimatiesein sluit het belpaneel en gaat één keer uit, ook als de klok stilstaat; de knop zegt dat het sein gegeven is', /Sein gegeven/.test(reaAfter.label ?? '') && reaAfter.callOpen === 0 && reaAfter.disabled && reaAfter.queued === 1, JSON.stringify(reaAfter));
  } catch (e) {
    check('U3: de controles van U3 liepen door tot het eind', false, String(e.message).split('\n')[0]);
  }
  await uctx.close();
}
check('startmenu: drie niveaus, geen MDO-niveau (ronde 5b)', (await p.getByRole('radiogroup', { name: 'Niveau' }).getByRole('radio').allInnerTexts()).map((x) => x.split('\n')[0]).join('|') === 'Co-assistent|AIOS / ANIOS|Specialist');
await p.getByRole('radio', { name: /^Co-assistent/ }).click();
await p.locator('.module-card').filter({ hasText: /^IC-dienst/ }).click();
await p.waitForTimeout(300);
const coList = await p.locator('.scen-card').count();
// UI round U1: one main action per screen, so the start buttons on the case cards are not in the accent colour.
const cardBtn = await p.locator('.scen-card .btn').first().evaluate((e) => getComputedStyle(e).backgroundColor);
check('U1: casuslijst zonder hoofdknop per kaart', cardBtn !== 'rgb(143, 184, 255)', cardBtn);
check('startmenu: co-assistent ziet alleen de scenario’s van zijn niveau', coList > 0 && coList < 11, `${coList} scenario’s`);
await p.goto(file + '#/');
await p.getByRole('radio', { name: /^AIOS/ }).click();
await p.goto(file + '#/lab');
await p.waitForTimeout(600);
const before = await p.locator('.values').innerText();
await p.locator('#sl-svr').fill('1.6');
await p.waitForTimeout(2500);
check('lab: SVR-schuif verandert de waarden', (await p.locator('.values').innerText()) !== before);

// B1: the IC menu shows patients, not diagnoses
const terms = await p.evaluate(() => window.dsim.blindTerms());
await p.goto(file + '#/ic');
await p.getByLabel('Alle niveaus tonen').check();
await p.waitForTimeout(200);
const menuHits = blindHits(await p.locator('main').innerText(), Object.values(terms).flat());
check('blind: het IC-menu noemt geen diagnose (titels en leerdoelen verborgen)', menuHits.length === 0 && (await p.locator('.scen-card').count()) === 11, menuHits.join(', '));
const barLabels = new Set();

{
  // IC round 17.1 (docs/rondes/ronde-17.md): the handover says why she calls (R2), the file holds history, operation
  // report and accesses (H2, L5), the medication tab puts a pump on stand-by and resumes it (S4, S8), the drawing
  // follows the accesses (L5), the clue on request (H7, H8) and the clues in the debrief (H6, H9). Own context.
  const qctx = await b.newContext({ viewport: { width: 1366, height: 768 } });
  const q = await qctx.newPage();
  q.setDefaultTimeout(8000);
  q.on('pageerror', (e) => errors.push(e.message));
  try {
    await q.goto(file + '#/ic');
    await q.evaluate(() => window.dsim.start('V1', 0));
    await q.goto(file + '#/ic/V1');
    await q.waitForTimeout(300);
    const ho = q.getByRole('dialog', { name: 'Overdracht' });
    const ps = await ho.locator('[data-testid="handover"] p').allInnerTexts();
    const hoText = await ho.innerText();
    const hr0 = await q.evaluate(() => Math.round(window.dsim.runner().display.map));
    check('R17.1 overdracht V1: "belt je, omdat …" met de MAP van de monitor, de voorgeschiedenis, en haar vraag als laatste', /^De verpleegkundige van bed 4 belt je, omdat de patiënt/.test(ps[0] ?? '') && (ps[0] ?? '').includes(`De MAP is nu ${hr0}`) && !/belt je over de patiënt/.test(hoText) && /^Voorgeschiedenis: /.test(ps[1] ?? '') && ps[ps.length - 1] === 'Wil je komen kijken en zeggen welke doelen je voor de nacht wilt?' && /Fictieve patiënt/.test(hoText) && /trainingssimulatie/i.test(hoText), ps.join(' | ').slice(0, 300));
    await ho.getByRole('button', { name: 'Naar bed' }).click();
    await q.getByRole('button', { name: 'Simulatie pauzeren' }).click();
    const kijken = q.getByRole('tablist', { name: 'Kijken' });
    // H2, L5, N5: the file shows history, operation report and accesses; fictional patient.
    await kijken.getByRole('tab', { name: 'Patiënt' }).click();
    const hist = await q.locator('[data-testid="dossier-history"]').innerText();
    const rep = await q.locator('[data-testid="dossier-report"]').innerText();
    const acc = await q.locator('[data-testid="dossier-access"]').innerText();
    const file1 = await q.locator('.patient-file').innerText();
    check('R17.1 dossier V1: voorgeschiedenis, OK-verslag met de startdoses uit het model, toegangen; fictieve patiënt', /Thuismedicatie/.test(hist) && /Allergieën/.test(hist) && /Overdracht naar de IC/.test(rep) && /noradrenaline 0,06 µg\/kg\/min/.test(rep) && !/\{/.test(rep) && /Arterielijn/.test(acc) && /Centrale veneuze lijn: v\. jugularis interna rechts \(lumen distaal, lumen mediaal, lumen proximaal\)/.test(acc) && /Fictieve patiënt/.test(file1) && blindHits(hist + rep + acc, terms.V1).length === 0, acc.replace(/\n/g, ' | ').slice(0, 200));
    // L5: the pumps panel and the medication tab give each pump its lumen.
    await kijken.getByRole('tab', { name: 'Overzicht' }).click();
    const pumpLumen = await q.locator('[data-pump-row]').evaluateAll((rs) => rs.map((x) => `${x.getAttribute('data-pump-row')}=${x.querySelector('.pump-lumen')?.textContent ?? ''}`));
    check('R17.1 toegangen V1: elke pomp in het pompenpaneel met zijn lumen', pumpLumen.length === 3 && pumpLumen[0] === 'noradrenaline=CVC (v. jugularis interna rechts), lumen distaal' && pumpLumen[2] === 'onderhoud=Perifeer infuus (onderarm links), enkel lumen', pumpLumen.join(' | '));
    await kijken.getByRole('tab', { name: 'Aan bed' }).click();
    const lines1 = await q.locator('svg.pt-figure [data-line]').evaluateAll((ls) => ls.map((x) => `${x.getAttribute('data-line')}>${x.getAttribute('data-to')}`));
    const hubs1 = await q.locator('svg.pt-figure [data-access-place]').evaluateAll((ls) => ls.map((x) => x.getAttribute('data-access-place')).sort());
    check('R17.1 toegangen V1: de tekening trekt elke pomplijn naar zijn eigen toegang', lines1.join() === 'noradrenaline>hals,propofol>hals,onderhoud>arm' && hubs1.join() === 'arm,hals', `${lines1.join()} / ${hubs1.join()}`);
    // S4, S8: stand-by from the medication tab; the pump stays with its dose and "Hervatten"; then resume.
    await kijken.getByRole('tab', { name: 'Medicatie' }).click();
    const med = q.getByRole('tabpanel', { name: 'Medicatie' });
    const medText0 = await med.innerText();
    const sbBtn = med.locator('tr[data-item="noradrenaline"]').getByRole('button', { name: 'Stand-by' });
    check('R17.1 stand-by V1: de knop Stand-by werkt, "kan nog niet" is weg, en het eerlijke label staat erbij', (await med.getByRole('button', { name: 'Stand-by' }).count()) === 2 && (await sbBtn.isEnabled()) && !/nog niet/i.test(medText0) && /Niet in het model: wat er in de lijn achterblijft; doorspuiten geeft in het echt een bolus/.test(medText0) && /CVC \(v\. jugularis interna rechts\), lumen distaal/.test(medText0));
    await sbBtn.click();
    await q.evaluate(() => window.dsim.runner().runFor(60));
    await q.waitForTimeout(400);
    const row = med.locator('tr[data-item="noradrenaline"]');
    const rowText = await row.innerText();
    const st = await q.evaluate(() => { const r = window.dsim.runner(); return { kept: r.standbyDose('noradrenaline'), rate: r.snap.infusions.noradrenaline ?? 0, log: r.log.map((l) => l.text).filter((x) => /noradrenaline/i.test(x)) }; });
    check('R17.1 stand-by V1: de pomp staat als "stand-by" met de bewaarde dosis en een knop Hervatten; het logboek zegt "op stand-by"', st.kept === 0.06 && st.rate === 0 && /stand-by \(0,06 µg\/kg\/min\)/.test(rowText) && (await row.getByRole('button', { name: 'Hervatten' }).isEnabled()) && st.log.some((x) => /Noradrenaline op stand-by/.test(x)) && !st.log.some((x) => /gestopt|nieuwe spuit/i.test(x)), `${rowText.replace(/\n/g, ' | ')} / ${JSON.stringify(st)}`);
    await row.getByRole('button', { name: 'Hervatten' }).click();
    await q.waitForTimeout(200);
    const plan = await q.evaluate(() => { const r = window.dsim.runner(); r.step(); const o = r.orders[r.orders.length - 1]; return { kind: o.kind, wait: o.readyAt - o.t, change: r.mp.order.infusionChange, label: o.label }; });
    await q.evaluate(() => window.dsim.runner().runFor(60));
    await q.waitForTimeout(400);
    // Lesson 19: the row redraws after the step that took the order; wait for it instead of racing the render.
    await med.locator('tr[data-item="noradrenaline"]').getByRole('button', { name: 'Hervatten' }).waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
    const after = await q.evaluate(() => ({ rate: window.dsim.runner().snap.infusions.noradrenaline ?? 0, kept: window.dsim.runner().standbyDose('noradrenaline') }));
    check('R17.1 stand-by V1: hervatten gaat als een dosiswijziging naar de dosis van vóór de stand-by', plan.kind === 'infuus_hervat' && plan.wait === plan.change && plan.label === 'Noradrenaline hervat (0,06 µg/kg/min)' && after.rate === 0.06 && after.kept === null && (await med.locator('tr[data-item="noradrenaline"]').getByRole('button', { name: 'Hervatten' }).count()) === 0, `${JSON.stringify(plan)} → ${JSON.stringify(after)}`);
    // H7: the clue button is off by default.
    check('R17.1 aanwijzing uit: standaard geen knop Aanwijzing', (await q.locator('[data-testid="clue-btn"]').count()) === 0);
    // H6, H9 in the debrief (without a request: no request listed).
    await q.evaluate(() => window.dsim.fastForward(window.dsim.runner().scenario.end_conditions.time_limit_s + 3600));
    await q.waitForTimeout(400);
    await q.getByRole('dialog', { name: /Scenario afgelopen|overleden/ }).getByRole('button', { name: 'Naar debrief' }).click();
    await q.waitForTimeout(300);
    const clues = await q.locator('[data-testid="debrief-clues"] li').allInnerTexts();
    check('R17.1 debrief V1: "Aanwijzingen in de overdracht" met de zinnen en waarom; geen vraag om een aanwijzing', clues.length === 2 && clues[0].startsWith('Vochtbalans op de OK licht negatief.') && (await q.getByText('Aanwijzingen in de overdracht').count()) >= 1 && (await q.locator('[data-testid="debrief-clue-requests"]').count()) === 0, clues.join(' | ').slice(0, 200));
    // H8: the setting on; one clue per press, on the specialist level as well; no blind term; the request in the debrief.
    await q.goto(file + '#/ic');
    await q.waitForTimeout(300);
    await q.getByRole('button', { name: 'Instellingen' }).click();
    await q.getByLabel(/^Aanwijzingen op verzoek/).check();
    await q.getByRole('button', { name: 'Instellingen' }).click();
    await q.evaluate(() => window.dsim.start('V1', 0, 'specialist'));
    await q.goto(file + '#/ic/V1');
    await q.waitForTimeout(300);
    await q.getByRole('dialog', { name: 'Overdracht' }).getByRole('button', { name: 'Naar bed' }).click();
    await q.getByRole('button', { name: 'Simulatie pauzeren' }).click();
    await q.evaluate(() => window.dsim.runner().runFor(100));
    await q.locator('[data-testid="clue-btn"]').click();
    await q.evaluate(() => window.dsim.runner().step());
    await q.waitForTimeout(400);
    const given = await q.evaluate(() => ({ level: window.dsim.runner().level, clues: window.dsim.runner().cluesGiven().map((c) => c.text), log: window.dsim.runner().log.filter((l) => l.ref === 'aanwijzing').map((l) => l.text) }));
    await kijken.getByRole('tab', { name: 'Logboek' }).click();
    const logText = await q.getByRole('tabpanel', { name: 'Logboek' }).innerText();
    check('R17.1 aanwijzing aan: één aanwijzing per vraag, ook als specialist, zonder het waarom en zonder blinde term', given.level === 'specialist' && given.clues.length === 1 && given.log[0] === `Aanwijzing: ${given.clues[0]}` && logText.includes(given.clues[0]) && !/voorbelasting/.test(logText) && blindHits(logText, terms.V1).length === 0, JSON.stringify(given));
    await q.evaluate(() => window.dsim.fastForward(window.dsim.runner().scenario.end_conditions.time_limit_s + 3600));
    await q.waitForTimeout(400);
    await q.getByRole('dialog', { name: /Scenario afgelopen|overleden/ }).getByRole('button', { name: 'Naar debrief' }).click();
    await q.waitForTimeout(300);
    const reqs = await q.locator('[data-testid="debrief-clue-requests"] li').allInnerTexts();
    check('R17.1 debrief V1: de vraag om een aanwijzing staat in de debrief met het tijdstip', reqs.length === 1 && /^Aanwijzing gevraagd om 1:4\d$/.test(reqs[0] ?? ''), reqs.join(' | '));
    // R2, L5 for a child: K1 starts at the bed; no central line in the neck, the lines go to the groin.
    await q.goto(file + '#/ic');
    await q.evaluate(() => window.dsim.start('K1', 0));
    await q.goto(file + '#/ic/K1');
    await q.waitForTimeout(300);
    const k1 = await q.getByRole('dialog', { name: 'Overdracht' }).locator('[data-testid="handover"] p').allInnerTexts();
    await q.getByRole('dialog', { name: 'Overdracht' }).getByRole('button', { name: 'Naar bed' }).click();
    await q.getByRole('button', { name: 'Simulatie pauzeren' }).click();
    const lines2 = await q.locator('svg.pt-figure [data-line]').evaluateAll((ls) => ls.map((x) => `${x.getAttribute('data-line')}>${x.getAttribute('data-to')}`));
    const hubs2 = await q.locator('svg.pt-figure [data-access-place]').evaluateAll((ls) => ls.map((x) => x.getAttribute('data-access-place')).sort());
    check('R17.1 toegangen K1: aan bed vertelt de verpleegkundige; geen lijn in de hals, de pomplijnen gaan naar de lies', /^Aan bed vertelt de verpleegkundige dat ze je het kind overdraagt/.test(k1[0] ?? '') && k1[k1.length - 1] === 'Wil je dat ik vóór het uitzuigen nog iets geef?' && !hubs2.includes('hals') && lines2.filter((x) => x.endsWith('>lies')).length === 3 && lines2.includes('onderhoud>arm'), `${k1[0]} / ${lines2.join()} / ${hubs2.join()}`);
    // Review R17.1 (issue #58): B8, B2, B7 and B5 in the browser, with the reviewer's click sequences.
    await q.goto(file + '#/ic');
    await q.evaluate(() => window.dsim.start('V1', 0));
    await q.goto(file + '#/ic/V1');
    await q.waitForTimeout(300);
    await q.getByRole('dialog', { name: 'Overdracht' }).getByRole('button', { name: 'Naar bed' }).click();
    await q.getByRole('button', { name: 'Simulatie pauzeren' }).click();
    await kijken.getByRole('tab', { name: 'Medicatie' }).click();
    const medR = q.getByRole('tabpanel', { name: 'Medicatie' });
    const maintMed = await medR.locator('[data-testid="med-maintenance"]').innerText();
    check('R17.1 review B8: de medicatietab noemt het lumen van het onderhoudsinfuus, zoals het overzicht', /Perifeer infuus \(onderarm links\), enkel lumen/.test(maintMed), maintMed);
    // B2: 0,12 typed, ordered and withdrawn; then stand-by and resume without new input: resumes at 0,06.
    const noraRow = () => medR.locator('tr[data-item="noradrenaline"]');
    await noraRow().getByLabel(/^Dosis Noradrenaline/).fill('0,12');
    await noraRow().getByRole('button', { name: 'Opdragen' }).click();
    await q.evaluate(() => window.dsim.runner().step());
    await q.waitForTimeout(200);
    await medR.getByRole('button', { name: /^Intrekken: Noradrenaline/ }).click();
    await q.evaluate(() => window.dsim.runner().step());
    await q.waitForTimeout(200);
    await noraRow().getByRole('button', { name: 'Stand-by' }).click();
    await q.evaluate(() => window.dsim.runner().runFor(60));
    await q.waitForTimeout(400);
    const fieldSb = await noraRow().getByLabel(/^Dosis Noradrenaline/).inputValue();
    // B7: during stand-by the syringe and its line stay in the drawing, light off.
    await kijken.getByRole('tab', { name: 'Aan bed' }).click();
    const drawSb = await q.locator('svg.pt-figure [data-pump="noradrenaline"]').getAttribute('data-state').catch(() => null);
    const lineSb = await q.locator('svg.pt-figure [data-line="noradrenaline"]').count();
    await kijken.getByRole('tab', { name: 'Medicatie' }).click();
    await noraRow().getByRole('button', { name: 'Hervatten' }).click();
    await q.evaluate(() => window.dsim.runner().runFor(5));
    await q.waitForTimeout(300);
    await kijken.getByRole('tab', { name: 'Overzicht' }).click();
    const waitRow = await q.locator('[data-pump-row="noradrenaline"]').innerText().catch(() => '');
    await kijken.getByRole('tab', { name: 'Aan bed' }).click();
    const drawWait = await q.locator('svg.pt-figure [data-pump="noradrenaline"]').count();
    await q.evaluate(() => window.dsim.runner().runFor(120));
    await q.waitForTimeout(300);
    const rateB2 = await q.evaluate(() => window.dsim.runner().snap.infusions.noradrenaline ?? 0);
    check('R17.1 review B2: na een ingetrokken 0,12 neemt het veld bij stand-by 0,06 over, en hervatten loopt op 0,06', fieldSb === '0,06' && rateB2 === 0.06, `veld ${fieldSb}, dosis ${rateB2}`);
    check('R17.1 review B7: tijdens stand-by blijven spuit en lijn in de tekening; tijdens het wachten op hervatten blijft de pomp in overzicht en tekening', drawSb === 'stand-by' && lineSb === 1 && /hervat om/.test(waitRow) && /lumen distaal/.test(waitRow) && drawWait === 1, `${drawSb} / ${lineSb} / ${waitRow.replace(/\n/g, ' | ')} / ${drawWait}`);
    // B2, second round (reviewer's follow-up, issue #58): stand-by again, wait 60 s, type 0,09; the field keeps 0,09 and
    // resuming runs at 0,09. Then a third stand-by with 0,08 typed while the stand-by order still waits (the clock
    // paused): the stand-by taking effect later must not overwrite it either.
    await kijken.getByRole('tab', { name: 'Medicatie' }).click();
    await noraRow().getByRole('button', { name: 'Stand-by' }).click();
    await q.evaluate(() => window.dsim.runner().runFor(60));
    await q.waitForTimeout(700);
    const fieldSb2 = await noraRow().getByLabel(/^Dosis Noradrenaline/).inputValue();
    await noraRow().getByLabel(/^Dosis Noradrenaline/).fill('0,09');
    await q.evaluate(() => window.dsim.runner().runFor(5));
    await q.waitForTimeout(700);
    const fieldTyped2 = await noraRow().getByLabel(/^Dosis Noradrenaline/).inputValue();
    await noraRow().getByRole('button', { name: 'Hervatten' }).click();
    await q.evaluate(() => window.dsim.runner().runFor(120));
    await q.waitForTimeout(700);
    const rateB2b = await q.evaluate(() => window.dsim.runner().snap.infusions.noradrenaline ?? 0);
    check('R17.1 review B2 (vervolg): bij een tweede stand-by blijft een getypte 0,09 staan en hervatten loopt op 0,09', fieldSb2 === '0,06' && fieldTyped2 === '0,09' && rateB2b === 0.09, `veld bij stand-by ${fieldSb2}, na typen ${fieldTyped2}, dosis ${rateB2b}`);
    await noraRow().getByRole('button', { name: 'Stand-by' }).click();
    await q.waitForTimeout(700);
    const fieldSb3 = await noraRow().getByLabel(/^Dosis Noradrenaline/).inputValue();
    await noraRow().getByLabel(/^Dosis Noradrenaline/).fill('0,08');
    await q.evaluate(() => window.dsim.runner().runFor(60));
    await q.waitForTimeout(700);
    const fieldTyped3 = await noraRow().getByLabel(/^Dosis Noradrenaline/).inputValue();
    await noraRow().getByRole('button', { name: 'Hervatten' }).click();
    await q.evaluate(() => window.dsim.runner().runFor(120));
    await q.waitForTimeout(700);
    const rateB2c = await q.evaluate(() => window.dsim.runner().snap.infusions.noradrenaline ?? 0);
    check('R17.1 review B2 (vervolg): een dosis getypt terwijl de stand-by nog wacht, blijft staan als de stand-by ingaat; hervatten loopt op die dosis', fieldSb3 === '0,09' && fieldTyped3 === '0,08' && rateB2c === 0.08, `veld na klik ${fieldSb3}, na ingaan ${fieldTyped3}, dosis ${rateB2c}`);
    // B5: clue on request while paused, then end straight away (no internal clock step).
    await q.goto(file + '#/ic');
    await q.evaluate(() => window.dsim.start('V1', 0, 'specialist'));
    await q.goto(file + '#/ic/V1');
    await q.waitForTimeout(300);
    await q.getByRole('dialog', { name: 'Overdracht' }).getByRole('button', { name: 'Naar bed' }).click();
    await q.getByRole('button', { name: 'Simulatie pauzeren' }).click();
    await q.locator('[data-testid="clue-btn"]').click();
    await q.waitForTimeout(300);
    const btnLabel = await q.locator('[data-testid="clue-btn"]').getAttribute('aria-label');
    const b5 = await q.evaluate(() => ({ clues: window.dsim.runner().cluesGiven().length, queued: window.dsim.runner().queued().length, logged: window.dsim.runner().runlog.actions.filter((a) => a.action.type === 'clue_request').length }));
    await q.getByRole('button', { name: /Beëindigen/ }).first().click();
    await q.waitForTimeout(300);
    const endBtn = q.getByRole('button', { name: 'Beëindigen en naar debrief' });
    if (await endBtn.count()) await endBtn.click();
    await q.waitForTimeout(400);
    const reqsB5 = await q.locator('[data-testid="debrief-clue-requests"] li').allInnerTexts();
    check('R17.1 review B5: een aanwijzing tijdens pauze telt meteen (knop, runlog) en staat in de debrief na direct beëindigen', btnLabel === 'Aanwijzing (nog 1)' && b5.clues === 1 && b5.queued === 0 && b5.logged === 1 && reqsB5.length === 1 && /^Aanwijzing gevraagd om 0:00$/.test(reqsB5[0] ?? ''), `${btnLabel} / ${JSON.stringify(b5)} / ${reqsB5.join(' | ')}`);
  } catch (e) {
    check('R17.1: de controles van R17.1 liepen door tot het eind', false, String(e.message).split('\n')[0]);
  }
  await qctx.close();
}
// ICU: every scenario twice (good and harmful) through the real dialogs
const only = process.argv.slice(2);
const scripts = (await p.evaluate(() => window.dsim.scripts())).filter((x) => !only.length || only.includes(x.id));
for (const sc of scripts) {
  await p.goto(file + `#/ic`);
  await p.goto(file + `#/ic/${sc.scenario}`);
  await p.waitForTimeout(300);
  await p.evaluate(() => { window.dsim.runner(); });
  // Round 2 (B3): the shift starts with the handover; the clock waits until the learner goes to the bed.
  const handover = p.getByRole('dialog', { name: 'Overdracht' });
  if (sc === scripts[0]) {
    await p.waitForTimeout(1200);
    check('aan bed: de overdracht staat open en de klok wacht', (await handover.isVisible()) && (await p.evaluate(() => window.dsim.runner().t)) === 0);
  }
  await handover.getByRole('button', { name: 'Naar bed' }).click();
  // Pause at once: from here the clock runs in real time (one step per second of wall time), and the checks below must
  // not depend on how fast this machine is. Before, the layout checks came first; on a slow CI runner they took over a
  // second and the scenario had taken a step before the pause (round 6b-A.2, CI after the rebase on main). What remains
  // is one click within a second of going to the bed (a probe with 8x CPU throttling stays at t = 0). The pause button
  // cannot be used earlier: the handover is a modal dialog.
  await p.getByRole('button', { name: 'Simulatie pauzeren' }).click();
  if (sc === scripts[0]) {
    // UI round U3: the bed is the first panel; the monitor is never smaller than the panel (the U3 checks measure more).
    const w = await p.evaluate(() => {
      const main = document.querySelector('.icu-main')?.getBoundingClientRect().width ?? 0;
      const mon = document.querySelector('.monitor-wrap')?.getBoundingClientRect().width ?? 0;
      return { main, mon, bed: !!document.querySelector('section.bedview svg.pt-figure') };
    });
    check('aan bed: patiënt zichtbaar in het paneel, monitor ernaast en groter', w.bed && w.mon >= 0.5 * w.main, `monitor ${Math.round(w.mon)} van ${Math.round(w.main)} px`);
  }
  barLabels.add(JSON.stringify(await p.getByRole('navigation', { name: 'Acties' }).getByRole('button').allInnerTexts()));
  if (sc === scripts[0]) {
    await p.getByRole('button', { name: 'Geluid uit' }).click();
    await p.waitForTimeout(1500);
    check('geluid: aanzetten werkt zonder fouten (pulstoon, alarm, beademing)', (await p.getByRole('button', { name: 'Geluid aan' }).getAttribute('aria-pressed')) === 'true' && errors.length === 0);
  }
  // restart cleanly at t = 0
  const t0 = await p.evaluate(() => window.dsim.runner().t);
  if (t0 !== 0) throw new Error(`scenario niet op t=0 (t=${t0}): de pauze kwam te laat`);
  if (sc.id === 'V8-goed') {
    // The resuscitation bar appears once the learner acts on the arrest, not when the arrest starts.
    await p.evaluate(() => { const r = window.dsim.runner(); r.runFor(42 - r.t); });
    await p.waitForTimeout(300);
    const st = await p.evaluate(() => ({ arrest: window.dsim.runner().snap.arrestInfo.active, bar: document.querySelectorAll('.resus-bar').length }));
    check('V8: geen reanimatiebalk voordat de cursist de stilstand herkent', st.arrest && st.bar === 0);
  }
  let resusPlaced = null;
  for (const step of sc.actions) {
    await p.evaluate((t) => { const r = window.dsim.runner(); r.runFor(t - r.t); }, step.t);
    await uiAct(p, step.action);
    // U3.11–U3.15 (from PR #38): the resuscitation bar sits above the monitor, inside its column, and leaves it uncovered.
    if (sc.id === 'V8-goed' && resusPlaced === null && (await p.locator('.resus-bar').count()) > 0) {
      resusPlaced = await p.evaluate(() => {
        const r = document.querySelector('.resus-bar').getBoundingClientRect(); const m = document.querySelector('.bedside').getBoundingClientRect();
        return { inWrap: !!document.querySelector('.monitor-wrap > .resus-bar'), above: r.bottom <= m.top + 1, side: r.left >= m.left - 1 && r.right <= m.right + 1, h: Math.round(r.height), mon: Math.round(m.height) };
      });
    }
  }
  if (sc.id === 'V8-goed') check('U3.11 (uit #38): de reanimatiebalk staat boven de monitor, in de kolom van de monitor, op één regel (T2)', !!resusPlaced && resusPlaced.inWrap && resusPlaced.above && resusPlaced.side && resusPlaced.h <= 44, JSON.stringify(resusPlaced));
  // B1: during play nothing names what the learner has to recognise (logbook included).
  if (await p.evaluate(() => window.dsim.runner().status === 'running')) {
    // U3 (tegenlezing T8): every view panel, not only the log (before U3 the bed and the overview were always in view).
    const hits = [];
    for (const name of ['Aan bed', 'Overzicht', 'Medicatie', 'Trends', /^Uitslagen/, 'Logboek', 'Patiënt']) {
      await p.getByRole('tab', { name }).click();
      await p.waitForTimeout(100);
      for (const h of blindHits(await playText(p), terms[sc.scenario])) if (!hits.includes(h)) hits.push(h);
    }
    await p.getByRole('tab', { name: 'Overzicht' }).click();
    check(`blind ${sc.id}: tijdens het spelen geen diagnose in beeld`, hits.length === 0, hits.join(', '));
  }
  await p.evaluate(() => window.dsim.fastForward(window.dsim.runner().scenario.end_conditions.time_limit_s + 3600));
  await p.waitForTimeout(400);
  const ui = await p.evaluate(() => { const r = window.dsim.runner(); return { status: r.status, hash: r.runlog.outcome_hash, actions: r.runlog.actions.length, log: r.runlog.actions.map((a) => `${a.t}:${JSON.stringify(a.action)}`) }; });
  const ref = await p.evaluate((id) => window.dsim.reference(id), sc.id);
  check(`IC ${sc.id}: via de dialogen gespeeld, zelfde beloop als het script`, ui.hash === ref.hash && ui.status === ref.status, `ui ${ui.status}/${ui.actions} acties, script ${ref.status}/${ref.actions}`);
  if (ui.hash !== ref.hash) console.log('   ui-acties:', ui.log.join(' | '), '\n   script:', sc.actions.map((x) => `${x.t}:${JSON.stringify(x.action)}`).join(' | '));
  check(`IC ${sc.id}: verwachte uitkomst (${sc.kind})`, sc.kind === 'goed' ? ui.status === 'gestabiliseerd' : ui.status !== 'gestabiliseerd' || sc.scenario === 'V6', ui.status);
  await p.getByRole('dialog', { name: /Scenario afgelopen|overleden/ }).getByRole('button', { name: 'Naar debrief' }).click();
  await p.waitForTimeout(300);
  const deb = await p.locator('main').innerText();
  check(`debrief ${sc.id}: uitkomst en beperkingen zichtbaar`, deb.includes(ui.status) && deb.includes('Beperkingen van het model'.toUpperCase()) || deb.includes('Beperkingen van het model'));
  if (sc.kind === 'schadelijk') check(`debrief ${sc.id}: schadelijke actie uitgelegd`, /schadelijk/i.test(deb));
  check(`debrief ${sc.id}: persoonlijke punten en beslismomenten`, /Jouw beloop: wat ging goed, wat niet/i.test(deb) && /Beslismomenten in jouw beloop/i.test(deb), deb.slice(0, 0));
  if (sc.actions.some((x) => x.action.type === 'interpret')) {
    const own = await p.locator('.interps').innerText();
    check(`debrief ${sc.id}: eigen interpretaties beoordeeld tegen het afnamemoment`, /✓ juist/.test(own) && !/onjuist|deels juist/.test(own), own.split('\n')[0]);
  }
  await p.getByRole('button', { name: 'Replay controleren' }).click();
  await p.waitForTimeout(300);
  check(`replay ${sc.id}: identiek in de app`, (await p.getByRole('status').filter({ hasText: 'Replay' }).innerText()).startsWith('Replay identiek'));
}

check('gelijke keuzes: de actiebalk is in elke casus dezelfde, zonder knop die een behandeling voorstelt', barLabels.size === 1 && ![...barLabels][0].match(/overwegen/i), [...barLabels].join(' | ').slice(0, 200));

// Review mode on the last run
await p.goto(file + '#/review/laatste');
await p.waitForTimeout(500);
check('review: tijdreeks eerst blind', await p.getByText('Tijdreeks (blind: zonder verwachte handelingen)').isVisible());
for (const item of ['Herkenbaarheid', 'Plausibiliteit van het beloop', 'Reactie op interventies', 'Ontbrekende elementen']) {
  await p.getByRole('radiogroup', { name: item }).getByRole('radio', { name: '4' }).click();
}
await p.getByLabel('Beoordelaar (pseudoniem)').fill('e2e-test');
const chart = p.locator('.trend-stack svg').first();
const box = await chart.boundingBox();
await p.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.6);
await p.getByLabel(/^Opmerking bij/).first().fill('MAP daalt hier te snel (test)');
await p.getByRole('button', { name: 'Scorekaart vastleggen en verwachte handelingen tonen' }).click();
check('review: na vastleggen verwachte handelingen zichtbaar', await p.getByText('Tijdreeks met verwachte handelingen').isVisible());
const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Exporteer JSON' }).click()]);
const json = JSON.parse(readFileSync(await dl.path(), 'utf8'));
check('review: export JSON met scorekaart en markering', json.format === 'dsim-review/1' && json.marks.length === 1 && json.scores.herkenbaarheid.score === 4 && json.revealed === true);
const [dl2] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Exporteer verslag' }).click()]);
check('review: leesbaar verslag', readFileSync(await dl2.path(), 'utf8').includes('# Expertreview'));

// Register
await p.goto(file + '#/register');
await p.getByLabel('Zoeken').fill('baro.gain');
await p.waitForTimeout(200);
const n = await p.locator('.regtable tbody tr').count();
check('register: zoeken filtert', n > 0 && n < 10, `${n} regels`);
await p.locator('.regtable tbody tr').first().getByRole('button', { name: 'Opmerking' }).click();
await p.getByLabel('Opmerking baro.gain').fill('lijkt hoog (test)');
await p.getByRole('button', { name: 'Klaar' }).click();
const [dl3] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: /Feedback exporteren/ }).click()]);
check('register: feedback exporteerbaar', JSON.stringify(JSON.parse(readFileSync(await dl3.path(), 'utf8'))).includes('lijkt hoog'));
// Round 6b-A.1 (M7): a coefficient that moved from the engine to the register is visible there, as a placeholder.
await p.getByLabel('Zoeken').fill('ecmo.cvp_drain_fraction');
await p.waitForTimeout(200);
const r6bRow = await p.locator('.regtable tbody tr').first().innerText();
check('ronde 6b-A.1 (M7): registerscherm toont ecmo.cvp_drain_fraction als placeholder, zonder verzonnen bron', (await p.locator('.regtable tbody tr').count()) === 1 && /placeholder/.test(r6bRow) && /geen bron gecontroleerd/.test(r6bRow), r6bRow.replace(/\s+/g, ' ').slice(0, 160));
{
  // UI round U7: the register's Groep field fits the toolbar, and each Opmerking button names its row.
  const rctx = await b.newContext();
  const rp = await rctx.newPage();
  const fit = [];
  for (const [w, h] of [[1920, 1000], [1366, 768], [1024, 768], [844, 390], [390, 844]]) {
    await rp.setViewportSize({ width: w, height: h });
    await rp.goto(file + '#/register');
    await rp.waitForTimeout(300);
    fit.push(await rp.evaluate(() => {
      const bar = document.querySelector('.register .toolbar').getBoundingClientRect();
      const sel = [...document.querySelectorAll('.register .toolbar label')].find((l) => l.textContent.trim().startsWith('Groep')).querySelector('select');
      const lab = sel.closest('label').getBoundingClientRect();
      const s = sel.getBoundingClientRect();
      const inside = (r) => r.left >= bar.left - 0.5 && r.right <= bar.right + 0.5 && r.top >= bar.top - 0.5 && r.bottom <= bar.bottom + 0.5;
      const out = [...document.querySelectorAll('.register .toolbar > *')].filter((e) => { const r = e.getBoundingClientRect(); return !inside(r) || r.right > innerWidth + 0.5; }).map((e) => e.textContent.slice(0, 20));
      return { w: innerWidth, selW: Math.round(s.width), groupInside: inside(lab) && inside(s), out, barRight: Math.round(bar.right), pageOverflow: document.documentElement.scrollWidth - innerWidth };
    }));
  }
  check('U7.1: register: veld Groep hooguit 320 px en binnen de werkbalk; niets steekt buiten werkbalk of venster, de pagina scrolt niet opzij', fit.every((f) => f.selW <= 320 && f.groupInside && f.out.length === 0 && f.barRight <= f.w && f.pageOverflow <= 0), JSON.stringify(fit));
  // U7.2: tooltip with the full title, full option texts, and the filter as before.
  await rp.setViewportSize({ width: 1366, height: 768 });
  await rp.goto(file + '#/register');
  await rp.waitForTimeout(300);
  const groupSel = rp.getByLabel('Groep');
  const opts = await groupSel.locator('option').allInnerTexts();
  const longest = opts.reduce((a, o) => (o.length > a.length ? o : a), '');
  const all = await rp.locator('.regtable tbody th[scope="row"]').evaluateAll((ths) => ths.map((t) => t.querySelectorAll('div')[1]?.textContent ?? ''));
  const pick = opts.find((o) => o.startsWith('Kleine circulatie'));
  await groupSel.selectOption({ label: pick });
  await rp.waitForTimeout(200);
  const picked = await rp.locator('.regtable tbody th[scope="row"]').evaluateAll((ths) => ths.map((t) => t.querySelectorAll('div')[1]?.textContent ?? ''));
  const tipPick = await groupSel.getAttribute('title');
  await groupSel.selectOption({ label: longest });
  await rp.waitForTimeout(200);
  const tipLong = await groupSel.getAttribute('title');
  const longW = await groupSel.evaluate((e) => e.getBoundingClientRect().width);
  check('U7.2: register: Groep toont de keuze met de volle titel als tooltip, opties volledig, filter zoals voorheen', longest.length > 150 && tipLong === longest && longW <= 320 && tipPick === pick && picked.length > 0 && picked.every((g) => g === pick) && picked.length === all.filter((g) => g === pick).length, JSON.stringify({ longest: longest.length, tipLong: tipLong?.length, longW, tipPick, picked: picked.length, inAll: all.filter((g) => g === pick).length }));
  // U7.3 and U7.4: a name per row for the Opmerking button; a quiet button.
  await groupSel.selectOption({ label: 'alle' });
  await rp.getByLabel('Zoeken').fill('anthro.age_default_y');
  await rp.waitForTimeout(200);
  const names = await rp.locator('.regtable tbody .fbcell button').evaluateAll((bs) => bs.map((x) => ({ text: [...x.childNodes].filter((c) => !c.classList?.contains('sr-only')).map((c) => c.textContent).join('').trim(), row: x.closest('tr').querySelector('code').textContent + ', ' + x.closest('tr').children[1].textContent })));
  const accNames = [];
  for (const btn of await rp.locator('.regtable tbody .fbcell button').all()) accNames.push(await btn.evaluate((x) => x.textContent.replace(/\s+/g, ' ').trim()));
  const uniqueOk = names.length > 1 && new Set(accNames).size === names.length && names.every((x, i) => x.text === 'Opmerking' && accNames[i] === `Opmerking bij ${x.row}`);
  const firstRow = names[0].row;
  await rp.getByRole('button', { name: `Opmerking bij ${firstRow}`, exact: true }).click({ timeout: 5000 });
  await rp.getByLabel('Opmerking anthro.age_default_y').fill('lijkt hoog (test U7)');
  await rp.getByRole('button', { name: 'Klaar' }).click();
  const withNote = await rp.locator('.regtable tbody tr').first().locator('.fbcell button');
  const noteText = (await withNote.innerText()).trim();
  const noteSnap = await rp.locator('.regtable tbody tr').first().locator('.fbcell').ariaSnapshot();
  check('U7.3: register: knop Opmerking heet per rij "Opmerking bij <id>, <profiel>"; met opmerking het begin ervan, potlood niet voorgelezen', uniqueOk && /lijkt hoog/.test(noteText) && /lijkt hoog \(test U7\)/.test(noteSnap) && noteSnap.toLowerCase().includes(`opmerking bij ${firstRow}`) && !noteSnap.includes('✎'), JSON.stringify({ n: names.length, acc: accNames.slice(0, 2), noteText, noteSnap }));
  await rp.mouse.move(0, 0);
  const look = await rp.evaluate(() => {
    const row = document.querySelectorAll('.regtable tbody tr')[1];
    const btn = row.querySelector('.fbcell button'); const code = row.querySelector('code');
    const bs = getComputedStyle(btn); const cs = getComputedStyle(code);
    const probe = document.createElement('span'); probe.style.color = 'var(--text-2)'; row.appendChild(probe);
    const t2 = getComputedStyle(probe).color; probe.remove();
    return { weight: bs.fontWeight, color: bs.color, text2: t2, codeWeight: cs.fontWeight, h: btn.getBoundingClientRect().height };
  });
  check('U7.4: register: knop Opmerking rustig (gewicht 400, tweede tekstkleur, niet vetter dan de id) en 40 px hoog', look.weight === '400' && look.color === look.text2 && Number(look.weight) <= Number(look.codeWeight) && look.h >= 40, JSON.stringify(look));
  await rctx.close();
}

// Round 3: results show data and the learner interprets them (C1–C4 in the browser)
await p.goto(file + '#/ic');
await p.goto(file + '#/ic/V6');
await p.waitForTimeout(300);
await p.getByRole('dialog', { name: 'Overdracht' }).getByRole('button', { name: 'Naar bed' }).click();
await p.getByRole('button', { name: 'Simulatie pauzeren' }).click();
await p.evaluate(() => { const r = window.dsim.runner(); r.runFor(60 - r.t); });
await uiAct(p, { type: 'lab_request', test: 'cxr' });
await uiAct(p, { type: 'lab_request', test: 'ecg' });
await p.evaluate(() => window.dsim.fastForward(905));
await p.waitForTimeout(400);
await p.getByRole('tab', { name: /^Uitslagen/ }).click();
await p.waitForTimeout(200);
const shown = await p.evaluate(() => ({
  cxr: !!document.querySelector('.labcard svg.cxr'),
  strip: !!document.querySelector('.labcard svg.ecg-strip path.trace'),
  exam: [...document.querySelectorAll('.labcard strong')].some((x) => x.textContent === 'Lichamelijk onderzoek'),
  text: document.querySelector('.labs')?.textContent ?? '',
}));
check('uitslag: ritmestrook en thoraxfoto als beeld, zonder conclusie in de tekst', shown.cxr && shown.strip && !shown.exam && !blindHits(shown.text, terms.V6).length && !/sinusritme|verdichting/i.test(shown.text));
// IC round 17.3a (A13, A14): the ECG result is a 12-lead ECG (3×4 plus a rhythm strip II) with its honest labels.
const ecg12Shown = await p.evaluate(() => {
  const svg = document.querySelector('.labcard svg[data-testid="ecg12"]');
  const card = svg?.closest('.labcard');
  return {
    leads: svg ? [...svg.querySelectorAll('g[data-lead]')].map((g) => g.getAttribute('data-lead')) : [],
    traces: svg ? [...svg.querySelectorAll('g[data-lead] path.trace')].filter((x) => (x.getAttribute('d') ?? '').split('L').length > 100).length : 0,
    scale: svg?.textContent?.includes('25 mm/s · 10 mm/mV') ?? false,
    text: card?.textContent ?? '',
  };
});
check('R17.3 ECG V6: de ECG-uitslag toont twaalf afleidingen in 3×4 en een ritmestrook II, met papiersnelheid en ijking', ecg12Shown.leads.join() === 'I,II,III,aVR,aVL,aVF,V1,V2,V3,V4,V5,V6,II-ritme' && ecg12Shown.traces === 13 && ecg12Shown.scale, `${ecg12Shown.leads.join()} / ${ecg12Shown.traces}`);
check('R17.3 eerlijke labels: de uitslag zegt wat het ECG niet modelleert (QT, elektrolyten, voltages, regionale ischemie), niet meer "overige afleidingen niet gemodelleerd"', /Niet gemodelleerd: het QT-interval/.test(ecg12Shown.text) && /elektrolyten/.test(ecg12Shown.text) && /voltages/.test(ecg12Shown.text) && /regionale ischemie/.test(ecg12Shown.text) && !/overige afleidingen/.test(ecg12Shown.text) && /trainingssimulatie/i.test(await p.locator('body').innerText()), ecg12Shown.text.slice(0, 200));
const cxrId = await p.evaluate(() => window.dsim.runner().labs.find((l) => l.test === 'cxr').id);
await p.getByRole('button', { name: 'Simulatie hervatten' }).click();
await p.locator(`.labcard[data-lab-id="${cxrId}"]`).getByRole('button', { name: 'Interpretatie vastleggen' }).click();
const tOpen = await p.evaluate(() => window.dsim.runner().t);
await p.waitForTimeout(1500);
const idlg = p.getByRole('dialog', { name: /^Interpretatie/ });
check('interpretatie: de klok staat stil zolang het venster open is, met het beeld groot erbij', (await p.evaluate(() => window.dsim.runner().t)) === tOpen && (await idlg.locator('svg.cxr.large').count()) === 1);
await idlg.getByLabel('Atelectase', { exact: true }).check();
await idlg.getByRole('button', { name: 'Interpretatie vastleggen' }).click();
await p.getByRole('button', { name: 'Simulatie pauzeren' }).click();
await p.waitForTimeout(200);
check('interpretatie: ook bij pauze direct zichtbaar bij de uitslag', (await p.locator(`.labcard[data-lab-id="${cxrId}"] .own-interp`).count()) === 1);
await p.evaluate(() => window.dsim.fastForward(1));
await p.waitForTimeout(300);
check('interpretatie: eigen lezing bij de uitslag en in het logboek', (await p.locator(`.labcard[data-lab-id="${cxrId}"] .own-interp`).innerText()).includes('Atelectase') && (await p.evaluate(() => window.dsim.runner().log.some((e) => e.kind === 'interpretatie' && /thoraxfoto/.test(e.text)))));
await p.getByRole('button', { name: 'Beëindigen', exact: true }).click();
await p.getByRole('button', { name: 'Beëindigen en naar debrief' }).click();
await p.waitForTimeout(400);
const interps = await p.locator('.interps').innerText();
const notInterp = await p.locator('main').innerText();
check('debrief: lezing beoordeeld tegen het afnamemoment, niet-geïnterpreteerde uitslag genoemd', /✓ juist/.test(interps) && /Op dat moment: Atelectase/.test(interps) && /Niet geïnterpreteerd: ECG/i.test(notInterp));

// Round 4: one prescribing panel; an order starts after the nurse has prepared it; outside the model is visible
await p.goto(file + '#/ic');
await p.goto(file + '#/ic/V4');
await p.waitForTimeout(300);
await p.getByRole('dialog', { name: 'Overdracht' }).getByRole('button', { name: 'Naar bed' }).click();
await p.getByRole('button', { name: 'Simulatie pauzeren' }).click();
await p.evaluate(() => { const r = window.dsim.runner(); r.runFor(100 - r.t); });
await p.getByRole('navigation', { name: 'Acties' }).getByRole('button', { name: 'Voorschrijven' }).click();
const rx = p.getByRole('dialog', { name: 'Voorschrijven' });
// UI round U1: an open dialog does not cover or dim the training banner.
// The banner must also stay above overlays that do reach the top (the provenance pop-up is a portal at z-index 120).
// U3: prescribing is a panel without a backdrop now; the confirmation to end is a modal with one.
await p.getByRole('button', { name: 'Beëindigen', exact: true }).click();
check('U1: trainingsbalk blijft boven een open dialoog en boven elke overlay', await p.evaluate(() => {
  const bn = document.querySelector('.training-banner');
  const r = bn.getBoundingClientRect();
  const el = document.elementFromPoint(r.left + 40, r.top + r.height / 2);
  const cs = getComputedStyle(bn);
  const back = document.querySelector('.modal-back').getBoundingClientRect();
  return !!el && !!el.closest('.training-banner') && cs.position !== 'static' && Number(cs.zIndex) > 120 && back.top >= r.bottom - 1;
}));
await p.getByRole('button', { name: 'Doorgaan met spelen' }).click();
await rx.getByLabel('Zoek middel of product').fill('adenosine');
const adeno = rx.locator('tr[data-item="adenosine"]');
check('voorschrijven: één paneel, doorzoekbaar, met niet-gemodelleerde middelen gemarkeerd', (await rx.locator('tbody tr').count()) === 1 && (await adeno.getByText('niet gemodelleerd').count()) === 1);
await rx.getByLabel('Zoek middel of product').fill('');
const nAll = await rx.locator('tbody tr').count();
await rx.getByRole('radio', { name: 'Stolling en bloed' }).click();
const nBlood = await rx.locator('tbody tr').count();
await rx.getByRole('radio', { name: 'Alle' }).click();
check('voorschrijven: categorieën filteren en elk gemodelleerd middel toont wat het model doet', nBlood > 0 && nBlood < nAll && (await rx.locator('tr[data-item="dobutamine"] details.rx-model').count()) === 1, `${nBlood} van ${nAll}`);
// Round 6b-A.2 (N2): amiodarone says that its effect on AV conduction is not modelled.
await rx.getByLabel('Zoek middel of product').fill('amiodaron');
const amioText = (await rx.locator('tr[data-item="amiodaron"]').textContent()) ?? '';
check('ronde 6b-A.2 (N2): amiodaron: AV-geleiding niet gemodelleerd, in "Wat het model doet"', /AV-geleiding[^.]*niet gemodelleerd/.test(amioText), amioText.replace(/\s+/g, ' ').slice(0, 200));
await rx.getByLabel('Zoek middel of product').fill('');
const dobu = rx.locator('tr[data-item="dobutamine"]');
await dobu.getByLabel('Dosis Dobutamine in µg/kg/min').fill('50');
await dobu.getByRole('button', { name: 'Opdragen' }).click();
const armedOk = (await dobu.getByRole('button', { name: 'Toch opdragen' }).count()) === 1 && (await dobu.getByText(/gemodelleerde bereik/).count()) > 0;
await dobu.getByRole('button', { name: 'Toch opdragen' }).click();
check('voorschrijven: boven het gemodelleerde bereik eerst een waarschuwing en een bevestiging', armedOk);
await rx.getByRole('button', { name: 'Sluiten' }).click();
const delayNew = await p.evaluate(() => window.dsim.runner().mp.order.infusionNew);
await p.getByRole('tab', { name: 'Overzicht' }).click(); // U3: the orders are in the overview panel
const ordersBox = p.locator('section[aria-label="Opdrachten"]').first();
await p.waitForTimeout(700);
const pausedText = await ordersBox.innerText();
check('opdracht: ook in pauze staat een opdracht meteen in de lijst, met de verwachte start', /Dobutamine/.test(pausedText) && /start \d{2}:\d{2}/.test(pausedText), pausedText.split('\n').slice(0, 3).join(' | '));
await p.evaluate((n) => window.dsim.fastForward(n), delayNew - 10);
await p.waitForTimeout(700);
const pendingText = await ordersBox.innerText();
const notYet = await p.evaluate(() => (window.dsim.runner().snap.infusions.dobutamine ?? 0) === 0);
check('opdracht: vóór de start loopt de pomp nog niet, de opdrachtenlijst toont de verwachte start', notYet && /start \d{2}:\d{2}/.test(pendingText), pendingText.split('\n').slice(0, 3).join(' | '));
await p.evaluate(() => window.dsim.fastForward(20));
await p.waitForTimeout(700);
const banner = await p.locator('.out-of-model').count();
const tilesCut = await p.evaluate(() => [...document.querySelectorAll('.mrow .ntile')].filter((t) => t.scrollHeight > t.clientHeight + 1 || t.scrollWidth > t.clientWidth + 1).map((t) => t.querySelector('.ntile-head')?.textContent));
check('monitor: op 1366×768 met de melding erboven past elke tegel (label, grenzen, waarde, MAP en PPV)', tilesCut.length === 0, tilesCut.join(', '));
check('buiten het model: na de start loopt de pomp en meldt het scherm dat het beloop niet betrouwbaar is', (await p.evaluate(() => window.dsim.runner().snap.infusions.dobutamine)) === 50 && banner === 1);
await p.getByRole('button', { name: 'Beëindigen', exact: true }).click();
await p.getByRole('button', { name: 'Beëindigen en naar debrief' }).click();
await p.waitForTimeout(500);
const deb4 = await p.locator('main').innerText();
check('debrief: opgedragen en gestart als twee momenten, werkwijze apart, beloop telt niet mee buiten het model', /Opdrachten: opgedragen en gestart/i.test(deb4) && /opgedragen \d+:\d{2} · gestart \d+:\d{2}/.test(deb4) && /Werkwijze/i.test(deb4) && /n\.v\.t\./.test(deb4) && /niet betrouwbaar/.test(deb4));

// Round 5: the colleague hears what you say; the same team everywhere; withdrawing orders and a second nurse
await p.goto(file + '#/ic');
await p.goto(file + '#/ic/V2');
await p.waitForTimeout(300);
await p.getByRole('dialog', { name: 'Overdracht' }).getByRole('button', { name: 'Naar bed' }).click();
await p.getByRole('button', { name: 'Simulatie pauzeren' }).click();
await p.evaluate(() => { const r = window.dsim.runner(); r.runFor(120 - r.t); });
const bar5 = p.getByRole('navigation', { name: 'Acties' });
await bar5.getByRole('button', { name: 'Collega bellen' }).click();
const cd = p.getByRole('dialog', { name: 'Collega bellen (SBAR)' });
const chips = await cd.getByRole('radio').allInnerTexts();
check('overleg: zes vaste gesprekspartners, ook in een casus zonder ritmeprobleem', chips.length === 6 && chips.some((x) => /^Cardioloog/.test(x)) && chips.some((x) => /^Perfusionist/.test(x)), chips.join(' | '));
await cd.getByRole('radio', { name: /^Intensivist/ }).click();
await cd.getByPlaceholder(/^Wat is er nu aan de hand/).fill('De bloeddruk zakt, MAP 61 en HF 105');
await cd.getByPlaceholder('Patiënt, ingreep, beloop').fill('Dag 0 na AVR en CABG');
await cd.getByPlaceholder('Wat denk je dat er speelt?').fill('Ik twijfel');
await cd.getByPlaceholder(/^Wat vraag je van de ander/).fill('Akkoord met furosemide?');
const heardLine = await cd.locator('.heard').innerText();
check('belvenster: toont vóór het bellen wat de collega hoort (waarden en vraag)', /MAP 61/.test(heardLine) && /hartfrequentie 105/.test(heardLine) && /furosemide/.test(heardLine), heardLine);
await cd.getByRole('button', { name: /^Bellen/ }).click();
await p.evaluate(() => window.dsim.fastForward(40));
await p.waitForTimeout(700);
const ask = await p.evaluate(() => window.dsim.runner().log.filter((l) => l.ref === 'telefoon:supervisor').map((l) => l.text).join(' '));
check('overleg: zonder de kernwaarden vraagt de collega ernaar, zonder advies', /Ik mis nog/.test(ask) && /CVD/.test(ask) && !/tamponade/i.test(ask), ask);
// Two new syringes: one nurse works them one after the other; withdraw the first, ask a second nurse.
await p.evaluate(() => { const r = window.dsim.runner(); r.act({ type: 'infusion_set', drug: 'dobutamine', dose: 2.5 }); r.act({ type: 'infusion_set', drug: 'milrinon', dose: 0.25 }); r.runFor(1); });
await p.waitForTimeout(700);
await p.getByRole('tab', { name: 'Overzicht' }).click(); // U3: the orders and the team are in the overview panel
const box5 = p.locator('section[aria-label="Opdrachten"]').first();
const starts = await p.evaluate(() => window.dsim.runner().orders.slice(-2).map((o) => o.readyAt - o.t));
check('opdrachten: één verpleegkundige werkt ze na elkaar af', starts.length === 2 && starts[1] > starts[0], starts.join(' en '));
await box5.getByRole('button', { name: /^Intrekken: Dobutamine/ }).click();
await box5.getByRole('button', { name: 'Tweede verpleegkundige vragen' }).click();
await p.waitForTimeout(700);
const boxText = await box5.innerText();
check('opdrachten: intrekken en een tweede verpleegkundige vragen, ook in pauze direct zichtbaar', /wordt ingetrokken|ingetrokken/.test(boxText) && /tweede verpleegkundige is onderweg/i.test(boxText), boxText.split('\n').slice(0, 6).join(' | '));
await p.evaluate(() => window.dsim.fastForward(200));
await p.waitForTimeout(700);
const dobu5 = await p.evaluate(() => { const r = window.dsim.runner(); const o = r.orders.find((x) => x.action.drug === 'dobutamine'); return { cancelled: o?.cancelledAt !== null, rate: r.patient.drugs.dobutamine.rate, nurses: r.nurses }; });
check('opdrachten: de ingetrokken spuit start nooit; de tweede verpleegkundige is er', dobu5.cancelled && dobu5.rate === 0 && dobu5.nurses === 2, JSON.stringify(dobu5));
// The surgeon asked to come shows in the team panel; a re-exploration waits for him.
await p.evaluate(() => { const r = window.dsim.runner(); const d = r.display; r.act({ type: 'call', who: 'chirurg', sbar: { s: `MAP ${Math.round(d.map)}, HF ${Math.round(d.hr)}, saturatie ${Math.round(d.spo2)}, CVD 5, PAP ${Math.round(d.pap)}, drains ${Math.round(d.drainMlH)} mL/u`, b: 'Dag 0 na AVR en CABG', a: 'Ik maak me zorgen', r: 'Kun je komen?' } }); r.runFor(1); });
await p.waitForTimeout(700);
const teamText = await p.locator('section[aria-label="Team"]').innerText().catch(() => '');
check('team: wie onderweg is, staat in het overzicht met de verwachte aankomst', /chirurg/i.test(teamText) && /onderweg, ca\. \d{2}:\d{2}/.test(teamText), teamText.replace(/\n/g, ' | '));
await p.getByRole('button', { name: 'Beëindigen', exact: true }).click();
await p.getByRole('button', { name: 'Beëindigen en naar debrief' }).click();
await p.waitForTimeout(500);
const deb5 = await p.locator('main').innerText();
check('debrief: per gesprek wat de collega hoorde, de vraag, de uitkomst en een verkeerd genoemde waarde naast de monitor', /Overleg: wat je collega hoorde/i.test(deb5) && /Gehoord: MAP 61/.test(deb5) && /Verkeerd genoemd: CVD: jij 5, monitor \d+/.test(deb5) && /ingetrokken/.test(deb5), (deb5.match(/Overleg: wat je collega hoorde[\s\S]{0,300}/i) ?? [''])[0].replace(/\n/g, ' | '));

// Round 5b: difficulty from the case, and the MDO as a decision moment in the case.
await p.goto(file + '#/ic');
await p.waitForTimeout(300);
await p.getByLabel('Alle niveaus tonen').check();
await p.getByRole('radiogroup', { name: 'Moeilijkheid van de casus' }).getByRole('radio', { name: /^Complex/ }).click();
await p.waitForTimeout(200);
const cxCards = await p.locator('.scen-card').count();
const cxBadges = await p.locator('.cx-badge.complex').count();
check('IC-lijst: filter op complex toont de drie casussen met een MDO-moment, met hun label', cxCards === 3 && cxBadges === 3, `${cxCards} kaarten, ${cxBadges} labels`);
await p.getByRole('radiogroup', { name: 'Moeilijkheid van de casus' }).getByRole('radio', { name: 'Alle casussen' }).click();
await p.getByLabel('Alle niveaus tonen').uncheck();
await p.goto(file + '#/ic/V4');
await p.waitForTimeout(300);
await p.getByRole('dialog', { name: 'Overdracht' }).getByRole('button', { name: 'Naar bed' }).click();
await p.evaluate(() => window.dsim.fastForward(600));
const md = p.getByRole('dialog', { name: 'Overleg met het team (MDO)' });
await md.waitFor({ timeout: 5000 }).catch(() => {});
const mdQ = await md.innerText().catch(() => '');
check('MDO: het geplande overleg opent zelf, met de vraag en wie er aan bed staan, zonder blinde term', /overleg over de circulatie/.test(mdQ) && /Aan bed:/.test(mdQ) && blindHits(mdQ, terms.V4).length === 0, mdQ.split('\n').slice(0, 3).join(' | '));
const tA = await p.evaluate(() => window.dsim.runner().t);
await p.waitForTimeout(1500);
const tB = await p.evaluate(() => window.dsim.runner().t);
check('MDO: de klok staat stil zolang het overleg loopt', tA === tB, `${tA} → ${tB}`);
await md.getByRole('radio', { name: 'Mechanische ondersteuning: VA-ECMO' }).click();
await md.getByRole('textbox').fill('De output is laag en het lactaat loopt op; ik wil tijdig ondersteunen voordat het misgaat.');
await md.getByRole('button', { name: 'Voorleggen aan het team' }).click();
await p.waitForTimeout(200);
const mdR = await md.innerText();
check('MDO: het team neemt een voorstel dat nu niet past niet over, zegt waarom en wat het kiest', /niet over/.test(mdR) && /inotropie/.test(mdR) && /Besluit van het team: geen ingreep nu/.test(mdR), mdR.split('\n').slice(0, 5).join(' | '));
await md.getByRole('button', { name: 'Terug naar de patiënt' }).click();
await p.waitForTimeout(1500);
const tC = await p.evaluate(() => window.dsim.runner().t);
check('MDO: na het overleg loopt de klok weer, zonder ECMO', tC > tB && (await p.evaluate(() => window.dsim.runner().snap.support.ecmoTarget)) === 0, `${tB} → ${tC}`);
await p.getByRole('button', { name: 'Beëindigen', exact: true }).click();
await p.getByRole('button', { name: 'Beëindigen en naar debrief' }).click();
await p.waitForTimeout(500);
const deb5b = await p.locator('main').innerText();
check('debrief: het MDO met de toestand toen, je voorstel, het besluit en de afwegingen per optie', /MDO: besluit met het team/i.test(deb5b) && /Gepland MDO/.test(deb5b) && /Toestand toen: MAP \d+/.test(deb5b) && /Jouw voorstel: Mechanische ondersteuning: VA-ECMO/.test(deb5b) && /Mechanische ondersteuning: IABP/.test(deb5b), (deb5b.match(/MDO: besluit met het team[\s\S]{0,300}/i) ?? [''])[0].replace(/\n/g, ' | '));
// In a basis case you call the team together yourself; the meeting starts when the supervisor and the surgeon are there.
await p.goto(file + '#/ic/V1');
await p.waitForTimeout(300);
await p.getByRole('dialog', { name: 'Overdracht' }).getByRole('button', { name: 'Naar bed' }).click();
await p.evaluate(() => window.dsim.fastForward(60));
await p.getByRole('navigation', { name: 'Acties' }).getByRole('button', { name: 'Procedures en besluiten' }).click();
const pd = p.getByRole('dialog', { name: 'Procedures en besluiten' });
await pd.getByRole('button', { name: 'Team bijeenroepen voor een besluit' }).click();
await pd.getByRole('button', { name: 'Klaar' }).click();
await p.getByRole('tab', { name: 'Overzicht' }).click(); // U3: the team is in the overview panel
await p.waitForTimeout(700);
const team5b = await p.locator('section[aria-label="Team"]').innerText().catch(() => '');
check('MDO op verzoek: het team komt bij elkaar, met de verwachte tijd', /komt bij elkaar voor een besluit \(MDO\), ca\. \d{2}:\d{2}/.test(team5b), team5b.replace(/\n/g, ' | '));
await p.evaluate(() => window.dsim.fastForward(240));
await md.waitFor({ timeout: 5000 }).catch(() => {});
const mdQ2 = await md.innerText().catch(() => '');
await md.getByRole('radio', { name: 'Mechanische ondersteuning: IABP' }).click();
await md.getByRole('textbox').fill('De druk is laag; ik wil de circulatie ondersteunen met een ballonpomp.');
await md.getByRole('button', { name: 'Voorleggen aan het team' }).click();
await p.waitForTimeout(200);
const mdR2 = await md.innerText();
check('MDO op verzoek: opent als het team er is; een ondersteuning zonder reden neemt het team niet over, zonder iets te verklappen', /Je hebt het team bijeengeroepen/.test(mdQ2) && /niet over/.test(mdR2) && /geen reden/.test(mdR2) && blindHits(mdR2, terms.V1).length === 0, mdR2.split('\n').slice(0, 4).join(' | '));
await md.getByRole('button', { name: 'Terug naar de patiënt' }).click();
await p.goto(file + '#/mdo');
await p.waitForTimeout(300);
const mdoList = await p.locator('main').innerText();
check('MDO-module: de voorbesprekingen M1–M3; M4 is opgegaan in een IC-casus', /M1 ·/.test(mdoList) && /M3 ·/.test(mdoList) && !/M4 ·/.test(mdoList), '');

// Round 6: a different patient per start, where each value comes from, and which patient it was.
await p.goto(file + '#/ic');
await p.waitForTimeout(300);
const ptChoice = p.getByRole('radiogroup', { name: 'Patiënt bij de start' });
check('IC-lijst: kiezen tussen een nieuwe patiënt en de standaardpatiënt; standaard een nieuwe', (await ptChoice.getByRole('radio', { name: 'Elke start een nieuwe patiënt' }).getAttribute('aria-checked')) === 'true');
// Provenance on for this run (the settings live in the app bar of the list).
await p.getByRole('button', { name: 'Instellingen' }).click();
await p.getByLabel('Herkomst tonen').check();
await p.getByRole('button', { name: 'Instellingen' }).click();
const v5card = p.locator('.scen-card').filter({ hasText: /^V5 ·/i });
await v5card.getByRole('button', { name: /^Start scenario/ }).click();
await p.waitForTimeout(300);
const var1 = await p.evaluate(() => window.dsim.runner().variant);
const nr1 = await p.locator('.pt-nr').innerText();
check('nieuwe patiënt: een patiëntnummer, in beeld en in het runlog', var1 > 0 && nr1 === `nr. ${var1}` && (await p.evaluate(() => window.dsim.runner().runlog.variant)) === var1, `${nr1}, runlog ${var1}`);
await p.getByRole('dialog', { name: 'Overdracht' }).getByRole('button', { name: 'Naar bed' }).click();
await p.getByRole('button', { name: 'Simulatie pauzeren' }).click();
await p.getByRole('tab', { name: 'Patiënt' }).click();
const know = await p.locator('section[aria-label="Wat weet je van deze patiënt"]').innerText();
check('tabblad Patiënt: gemeten, geschat en onbekend; tijdens het spelen geen namen of waarden van wat onbekend is', /gemeten/.test(know) && /geschat/.test(know) && /onbekend/.test(know) && /na afloop in de debrief/.test(know) && !/amiodaron|cardioversie|boezem/i.test(know) && blindHits(know, terms.V5).length === 0, know.replace(/\n/g, ' | ').slice(0, 200));
await p.getByRole('tab', { name: 'Overzicht' }).click();
// The drawn chance of a cardioversion stays hidden during play; a measured starting value is shown.
await p.getByRole('button', { name: 'Herkomst van hartfrequentie' }).click();
const popHr = await p.getByRole('dialog', { name: 'Herkomst van hartfrequentie' }).innerText();
await p.keyboard.press('Escape');
await p.getByRole('navigation', { name: 'Acties' }).getByRole('button', { name: 'Ritme en reanimatie' }).click();
await p.getByRole('button', { name: 'Herkomst van kans op succes van een schok' }).click();
const popCv = await p.getByRole('dialog', { name: 'Herkomst van kans op succes van een schok' }).innerText();
await p.getByRole('button', { name: 'Herkomst van kans op succes van een schok' }).click();
const rhythmDlg = p.getByRole('dialog', { name: 'Ritme en reanimatie' });
if (await rhythmDlg.isVisible()) await rhythmDlg.getByRole('button', { name: 'Klaar' }).click();
check('herkomst: per parameter gemeten, geschat of onbekend; een getrokken onbekende waarde blijft tot na de run verborgen', /Herkomst/.test(popHr) && /gemeten/.test(popHr) && /geschat/.test(popHr) && /onbekend/.test(popCv) && /verborgen tot na de run/.test(popCv), `${popHr.replace(/\n/g, ' | ').slice(0, 120)} … ${popCv.replace(/\n/g, ' | ').slice(0, 160)}`);
await p.getByRole('button', { name: 'Beëindigen', exact: true }).click();
await p.getByRole('button', { name: 'Beëindigen en naar debrief' }).click();
await p.waitForTimeout(500);
const ptPanel = await p.locator('.pt-variant').innerText();
check('debrief: welke patiënt het was, met de getrokken eigenschappen tegen typisch en de ernst van het beloop', ptPanel.includes(`Patiënt nr. ${var1}`) && /Typisch/.test(ptPanel) && /Bij deze casus/.test(ptPanel) && /Ernst van het beloop/.test(ptPanel) && /Kans dat cardioversie boezemfibrilleren beëindigt/.test(ptPanel), ptPanel.replace(/\n/g, ' | ').slice(0, 220));
await p.locator('.pt-variant').getByRole('button', { name: 'Zelfde patiënt opnieuw' }).click();
await p.waitForTimeout(300);
const var2 = await p.evaluate(() => window.dsim.runner().variant);
await p.getByRole('dialog', { name: 'Overdracht' }).getByRole('button', { name: 'Naar bed' }).click();
await p.getByRole('button', { name: 'Beëindigen', exact: true }).click();
await p.getByRole('button', { name: 'Beëindigen en naar debrief' }).click();
await p.waitForTimeout(300);
await p.locator('.pt-variant').getByRole('button', { name: 'Nieuwe patiënt' }).click();
await p.waitForTimeout(300);
const var3 = await p.evaluate(() => window.dsim.runner().variant);
check('debrief: zelfde patiënt opnieuw en een nieuwe patiënt', var2 === var1 && var3 > 0 && var3 !== var1, `${var1} → ${var2} → ${var3}`);
await p.goto(file + '#/ic');
await p.waitForTimeout(300);
const again = await p.locator('.scen-card').filter({ hasText: /^V5 ·/i }).getByRole('button', { name: /^Zelfde patiënt opnieuw/ }).innerText();
await ptChoice.getByRole('radio', { name: 'Standaardpatiënt (zoals beschreven)' }).click();
await p.locator('.scen-card').filter({ hasText: /^V5 ·/i }).getByRole('button', { name: /^Start scenario/ }).click();
await p.waitForTimeout(300);
const var4 = await p.evaluate(() => window.dsim.runner().variant);
check('IC-lijst: per casus de laatste patiënt opnieuw; standaardpatiënt geeft nummer 0', again.includes(`nr. ${var3}`) && var4 === 0 && (await p.locator('.pt-nr').innerText()) === 'standaard', `${again}; standaard ${var4}`);
// Review R6b-A.3 B5: the provenance of the respiratory rate also shows the hypoxic drive and its pattern shift
// (threshold, gain, pattern scale and tidal-volume floor), for the standard V6 patient (an adult).
await p.goto(file + '#/ic');
await p.waitForTimeout(300);
await p.locator('.scen-card').filter({ hasText: /^V6 ·/i }).getByRole('button', { name: /^Start scenario/ }).click();
await p.waitForTimeout(300);
await p.getByRole('dialog', { name: 'Overdracht' }).getByRole('button', { name: 'Naar bed' }).click();
await p.getByRole('button', { name: 'Simulatie pauzeren' }).click();
await p.getByRole('button', { name: 'Herkomst van ademfrequentie' }).click();
const rrRows = await p.getByRole('dialog', { name: 'Herkomst van ademfrequentie' }).locator('tbody tr').evaluateAll((rows) => rows.map((r) => r.textContent ?? ''));
await p.keyboard.press('Escape');
const rrRow = (id) => rrRows.find((r) => r.startsWith(id)) ?? '';
const v6Variant = await p.evaluate(() => window.dsim.runner().variant);
check('review R6b-A.3 B5: herkomst van de AF noemt drempel, versterking, patroonschaal (10 mmHg) en VT-vloer (1,6 × dode ruimte)',
  v6Variant === 0 && ['spont.rr0', 'spont.co2_gain', 'spont.resp_depression', 'spont.hypoxic_threshold', 'spont.hypoxic_gain', 'co2.vd_anat_per_kg'].every((id) => rrRow(id) !== '') &&
  /mmHg/.test(rrRow('spont.hypoxic_pattern_scale')) && /\)10 mmHg/.test(rrRow('spont.hypoxic_pattern_scale')) && /\)1,60? /.test(rrRow('spont.hypoxic_vt_floor')),
  rrRows.map((r) => r.slice(0, 60)).join(' | ').slice(0, 400));
await p.goto(file + '#/ic');
await ptChoice.getByRole('radio', { name: 'Elke start een nieuwe patiënt' }).click();
await p.getByRole('button', { name: 'Instellingen' }).click();
await p.getByLabel('Herkomst tonen').uncheck();
await p.getByRole('button', { name: 'Instellingen' }).click();

// Round 3: with "Monitor benoemt ritmes" off the monitor gives a rhythm alarm without naming the rhythm
await p.goto(file + '#/');
await p.getByRole('button', { name: 'Instellingen' }).click();
await p.getByLabel(/^Monitor benoemt ritmes/).uncheck();
await p.goto(file + '#/ic');
await p.goto(file + '#/ic/V8');
await p.waitForTimeout(300);
await p.getByRole('dialog', { name: 'Overdracht' }).getByRole('button', { name: 'Naar bed' }).click();
await p.getByRole('button', { name: 'Simulatie pauzeren' }).click();
await p.evaluate(() => window.dsim.fastForward(60));
await p.waitForTimeout(400);
const bar = await p.locator('.alarmbar').innerText();
check('monitor zonder ritmenamen: "Ritmealarm" in plaats van VF/VT', /Ritmealarm/.test(bar) && !/VF\/VT/.test(bar), bar);
await p.goto(file + '#/');
await p.getByRole('button', { name: 'Instellingen' }).click();
await p.getByLabel(/^Monitor benoemt ritmes/).check();

// Demo path
await p.goto(file + '#/');
await p.getByRole('button', { name: /^Demopad van tien minuten/ }).click();
await p.waitForTimeout(400);
check('demopad: stap 1 lab', p.url().endsWith('#/lab') && (await p.getByRole('region', { name: 'Demopad' }).isVisible()));
await p.getByRole('button', { name: 'Volgende stap' }).click();
await p.waitForTimeout(300);
check('demopad: stap 2 scenario V1 op 4×', p.url().endsWith('#/ic/V1') && (await p.getByRole('button', { name: /Snelheid 4 keer/ }).isVisible()));
await p.getByRole('dialog', { name: 'Overdracht' }).getByRole('button', { name: 'Naar bed' }).click();
await p.evaluate(() => window.dsim.fastForward(240));
await p.getByRole('button', { name: 'Volgende stap' }).click();
await p.waitForTimeout(300);
check('demopad: stap 3 debrief', p.url().endsWith('#/debrief') && (await p.getByText('Debrief · V1').isVisible()));
await p.getByRole('button', { name: 'Volgende stap' }).click();
await p.waitForTimeout(300);
check('demopad: stap 4 review', p.url().includes('#/review'));
await p.getByRole('button', { name: 'Demopad afronden' }).click();
check('demopad: terug naar start', p.url().endsWith('#/home'));

// MDO
await p.goto(file + '#/mdo/M1');
await p.waitForTimeout(300);
await p.getByRole('radio', { name: 'Arteriële switch in de komende dagen' }).click();
await p.getByRole('textbox').fill('De linker ventrikel is nog voorbereid; wachten laat hem deconditioneren als de PVR daalt. Coronairanatomie bepaalt het risico.');
await p.getByRole('button', { name: 'Voorleggen aan het panel' }).click();
await p.waitForTimeout(200);
const mdoText = await p.locator('main').innerText();
check('MDO: paneloverwegingen en trefwoordcontrole na voorleggen', /wat het panel afweegt/i.test(mdoText) && mdoText.includes('✓ Conditie van de linker ventrikel'), mdoText.slice(0, 0));

// Round 18: MDO feedback on the rationale. 18A: a rationale the panel or team cannot follow gets no verdict on the
// choice; 18B: feedback by a language model beside the keyword check (the API is imitated here; no real call).
{
  const c18 = await b.newContext({ viewport: { width: 1366, height: 768 } });
  const r = await c18.newPage();
  r.on('pageerror', (e) => errors.push(e.message));
  r.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  try {
    const html = readFileSync(new URL('../dist/dienstsimulator.html', import.meta.url), 'utf8');
    // The SDK names the variable ANTHROPIC_API_KEY in its own code (unused in the browser); a key itself must not be there.
    check('18B B5: geen API-sleutel in de build', !/sk-ant-[A-Za-z0-9_-]{8,}/.test(html), '');
    // M2, the case of the user: nonsense, empty, only keywords, then a good rationale.
    await r.goto(file + '#/mdo/M2');
    await r.getByRole('radio', { name: 'Primaire correctie nu' }).click();
    const tries = [
      ['onzin', 'zxcvghjklasdfgh...', /^Het panel kan je onderbouwing niet volgen: de tekst bestaat niet uit herkenbare woorden\. Schrijf een nieuwe onderbouwing/],
      ['leeg', '', /^Het panel kan je onderbouwing niet volgen: er staat geen onderbouwing\./],
      ['alleen trefwoorden', 'aanval klepring insufficiëntie gewicht leeftijd longslagader', /losse woorden, geen redenering/],
      ['alleen de keuze', 'Ik kies voor primaire correctie, want primaire correctie is het beste voor dit kind.', /geen van de afwegingen/],
    ];
    for (const [name, text, re] of tries) {
      await r.getByRole('textbox', { name: /Onderbouwing/ }).fill(text);
      await r.getByRole('button', { name: 'Voorleggen aan het panel' }).click();
      const alert = await r.locator('[data-testid="mdo-niet-te-volgen"]').innerText().catch(() => '');
      const main = await r.locator('main').innerText();
      check(`18A A6 M2 ${name}: het panel kan de onderbouwing niet volgen; geen oordeel over de keuze`, re.test(alert) && !/verdedigbaar/.test(main) && (await r.locator('.mdo-panel').count()) === 0 && (await r.getByRole('textbox', { name: /Onderbouwing/ }).isEnabled()), alert);
    }
    await r.getByRole('textbox', { name: /Onderbouwing/ }).fill('Twee aanvallen ondanks propranolol zijn een reden om niet af te wachten. De klepring is klein, dus bij correctie is een transannulaire patch waarschijnlijk, met pulmonalisinsufficiëntie op lange termijn.');
    await r.getByRole('button', { name: 'Voorleggen aan het panel' }).click();
    const oordeel = await r.locator('[data-testid="mdo-oordeel-keuze"]').innerText().catch(() => '');
    const uitleg = await r.locator('[data-testid="mdo-oordeel-uitleg"]').innerText().catch(() => '');
    const kop = await r.locator('.mdo-panel h3', { hasText: 'Oordeel over je keuze' }).count();
    check('18A A6/A7 M2 goed: het oordeel staat onder "Oordeel over je keuze" en zegt dat het over de keuze gaat, niet over de onderbouwing', /verdedigbaar/.test(oordeel) && kop === 1 && /gaat over de keuze, niet over je onderbouwing/.test(uitleg) && (await r.locator('[data-testid="mdo-niet-te-volgen"]').count()) === 0, `${oordeel.slice(0, 60)} | ${uitleg}`);
    const llm0 = await r.locator('[data-testid="mdo-llm"]').innerText().catch(() => '');
    check('18B B4/B8 M2 zonder sleutel: naast de trefwoordcontrole de terugval met reden, de vraag van het panel en de eerdere afwijzingen', /Geen feedback door een taalmodel: geen sleutel/.test(llm0) && /Het panel vraagt nog:/.test(llm0) && /kon eerder 4 onderbouwingen niet volgen/.test(llm0) && (await r.locator('.mdo-check').count()) === 1, llm0.replace(/\n/g, ' | ').slice(0, 200));
    // Settings: the key field; the key stays in its own localStorage entry, not in the settings.
    await r.getByRole('button', { name: 'Instellingen' }).click();
    const fs = r.locator('[data-testid="llm-sleutel"]');
    await fs.getByRole('textbox', { name: 'API-sleutel voor het taalmodel' }).fill('sk-ant-e2e-nep-sleutel');
    await fs.getByRole('button', { name: 'Opslaan' }).click();
    const stand = await fs.locator('[data-testid="llm-sleutel-stand"]').innerText();
    const ls = await r.evaluate(() => ({ eigen: localStorage.getItem('dsim.taalmodel'), rest: Object.keys(localStorage).filter((k) => k !== 'dsim.taalmodel').map((k) => localStorage.getItem(k)).join('') }));
    check('18B B5: de sleutel in de instellingen: alleen in een eigen localStorage-item, niet bij de instellingen', /Sleutel ingesteld/.test(stand) && /sk-ant-e2e-nep-sleutel/.test(ls.eigen ?? '') && !ls.rest.includes('sk-ant-e2e'), stand);
    await r.getByRole('button', { name: 'Sluiten' }).click().catch(() => {});
    // An imitated API: the language model answers for M2 (four considerations).
    let calls = 0;
    let body = '';
    await c18.route('https://api.anthropic.com/**', async (route) => {
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST' } });
      calls += 1;
      body = route.request().postData() ?? '';
      const answer = { afwegingen: [{ id: 'A1', status: 'inhoudelijk_juist', toelichting: 'Twee aanvallen: niet afwachten.' }, { id: 'A2', status: 'genoemd', toelichting: 'Klepring genoemd, longslagaders niet.' }, { id: 'A3', status: 'ontbreekt', toelichting: 'Niets over gewicht en ervaring.' }, { id: 'A4', status: 'inhoudelijk_juist', toelichting: 'Insufficiëntie op termijn.' }], klopt_niet: [], vervolgvraag: 'Past deze ingreep bij de ervaring van het centrum met zuigelingen van 4,8 kg?', samenvatting: 'Een goede kern; gewicht en ervaring ontbreken.' };
      return route.fulfill({ status: 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' }, body: JSON.stringify({ id: 'msg_e2e', type: 'message', role: 'assistant', model: 'claude-haiku-5-5', stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: 'text', text: JSON.stringify(answer) }] }) });
    });
    await r.getByRole('button', { name: 'Opnieuw' }).click();
    await r.getByRole('radio', { name: 'Primaire correctie nu' }).click();
    await r.getByRole('textbox', { name: /Onderbouwing/ }).fill('Twee aanvallen ondanks propranolol zijn een reden om niet af te wachten. De klepring is klein, dus bij correctie is een transannulaire patch waarschijnlijk, met pulmonalisinsufficiëntie op lange termijn.');
    await r.getByRole('button', { name: 'Voorleggen aan het panel' }).click();
    await r.locator('[data-testid="llm-label"]').waitFor({ timeout: 5000 }).catch(() => {});
    const llm1 = await r.locator('[data-testid="mdo-llm"]').innerText().catch(() => '');
    check('18B B7/B1 M2 met sleutel: "Feedback door een taalmodel, niet gevalideerd", per afweging de stand, de vraag en de samenvatting', /Feedback door een taalmodel \(claude-haiku-5-5\), niet gevalideerd/.test(llm1) && /genoemd en inhoudelijk juist/.test(llm1) && /○ ontbreekt/.test(llm1) && /ervaring van het centrum/.test(llm1) && /Een goede kern/.test(llm1) && calls === 1 && /claude-haiku-5-5/.test(body) && body.includes('<onderbouwing>'), llm1.replace(/\n/g, ' | ').slice(0, 220));
    // The API refuses the key: back to the keyword check, with the reason.
    await c18.unroute('https://api.anthropic.com/**');
    await c18.route('https://api.anthropic.com/**', (route) => route.request().method() === 'OPTIONS'
      ? route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST' } })
      : route.fulfill({ status: 401, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' }, body: JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } }) }));
    await r.getByRole('button', { name: 'Opnieuw' }).click();
    await r.getByRole('radio', { name: 'Primaire correctie nu' }).click();
    await r.getByRole('textbox', { name: /Onderbouwing/ }).fill('Twee aanvallen ondanks propranolol zijn een reden om niet af te wachten, ook bij een kleine klepring.');
    await r.getByRole('button', { name: 'Voorleggen aan het panel' }).click();
    await r.locator('[data-testid="llm-terugval"]').waitFor({ timeout: 5000 }).catch(() => {});
    const llm2 = await r.locator('[data-testid="mdo-llm"]').innerText().catch(() => '');
    check('18B B4 M2: een geweigerde sleutel valt terug op de trefwoordcontrole, met de reden', /Geen feedback door een taalmodel: de sleutel werd geweigerd/.test(llm2) && /verdedigbaar/.test(await r.locator('[data-testid="mdo-oordeel-keuze"]').innerText()), llm2.replace(/\n/g, ' | ').slice(0, 160));
    await c18.unroute('https://api.anthropic.com/**');
    await r.evaluate(() => localStorage.removeItem('dsim.taalmodel'));
    // IC V4: the team at the bed. A rationale it cannot follow does not reach the runner; the clock stands still.
    await r.goto(file + '#/ic/V4');
    await r.waitForTimeout(300);
    await r.getByRole('dialog', { name: 'Overdracht' }).getByRole('button', { name: 'Naar bed' }).click();
    await r.evaluate(() => window.dsim.fastForward(600));
    const md18 = r.getByRole('dialog', { name: 'Overleg met het team (MDO)' });
    await md18.waitFor({ timeout: 5000 });
    const terms18 = await r.evaluate(() => window.dsim.blindTerms());
    const n0 = await r.evaluate(() => window.dsim.runner().runlog.actions.length);
    const t0 = await r.evaluate(() => window.dsim.runner().t);
    await md18.getByRole('radio', { name: 'Geen ingreep nu: beleid voortzetten of bijsturen, en evalueren' }).click();
    const alerts = [];
    for (const text of ['zxcvghjklasdfgh', 'Ik denk dat we het met het hele team goed moeten bespreken en dan beslissen.']) {
      await md18.getByRole('textbox').fill(text);
      await md18.getByRole('button', { name: 'Voorleggen aan het team' }).click();
      alerts.push(await md18.locator('[data-testid="mdo-niet-te-volgen"]').innerText().catch(() => ''));
    }
    await r.waitForTimeout(1200);
    const after = await r.evaluate(() => ({ n: window.dsim.runner().runlog.actions.length, t: window.dsim.runner().t, open: window.dsim.runner().mdoOpen !== null }));
    check('18A A8 V4: het team kan een onzinnige of algemene onderbouwing niet volgen; niets in het runlog, overleg open, klok stil, geen blinde term', /^Het team kan je onderbouwing niet volgen: de tekst bestaat niet/.test(alerts[0]) && /geen van de afwegingen/.test(alerts[1]) && after.n === n0 && after.t === t0 && after.open && blindHits(alerts.join(' '), terms18.V4).length === 0 && (await md18.getByRole('button', { name: 'Terug naar de patiënt' }).count()) === 0, `${alerts.map((a) => a.slice(0, 60)).join(' | ')} | acties ${n0}→${after.n}, t ${t0}→${after.t}`);
    await md18.getByRole('textbox').fill('Sinds de dobutamine stijgen CI en ScvO2, en het lactaat loopt niet verder op. Geen ondersteuning nu; CI, ScvO2 en lactaat blijven volgen.');
    await md18.getByRole('button', { name: 'Voorleggen aan het team' }).click();
    const res18 = await md18.innerText();
    const n1 = await r.evaluate(() => window.dsim.runner().runlog.actions.filter((a) => a.action.type === 'mdo').length);
    check('18A A8 V4: na een goede onderbouwing beslist het team zoals voorheen, één MDO-handeling in het runlog; de feedback volgt in de debrief', /Jouw voorstel: Geen ingreep nu/.test(res18) && n1 === 1 && /Feedback op je onderbouwing staat in de debrief/.test(res18), res18.split('\n').slice(0, 4).join(' | '));
    await md18.getByRole('button', { name: 'Terug naar de patiënt' }).click();
    await r.getByRole('button', { name: 'Beëindigen', exact: true }).click();
    await r.getByRole('button', { name: 'Beëindigen en naar debrief' }).click();
    await r.waitForSelector('main.debrief .outcome');
    const dmdo = await r.locator('#d-mdo').innerText();
    check('18B B8 debrief V4: naast de trefwoordcontrole het blok feedback (zonder sleutel de terugval) met de twee afgewezen onderbouwingen', /Overwegingen in je onderbouwing \(trefwoorden/.test(dmdo) && /Feedback op je onderbouwing/.test(dmdo) && /Geen feedback door een taalmodel: geen sleutel/.test(dmdo) && /Het team kon eerder 2 onderbouwingen niet volgen/.test(dmdo), (dmdo.match(/Feedback op je onderbouwing[\s\S]{0,200}/) ?? [''])[0].replace(/\n/g, ' | '));
  } catch (e) {
    check('18: de controles van ronde 18 liepen door', false, e.message.split('\n')[0]);
  }
  await c18.close();
}

// OK simulator: scene, noise floor, then a target hit through the mouse
await p.goto(file + '#/ok');
await p.waitForTimeout(800);
check('OK: 3D-scène tekent (canvas met WebGL)', await p.evaluate(() => { const c = document.querySelector('canvas.ok-canvas'); return !!c && c.width > 100; }));
check('OK: ruisvloermeting loopt eerst', await p.getByText(/Ruisvloermeting/).isVisible());
const t0Forceps = await p.evaluate(() => ({ f: window.dsimOk.forceps(), sizes: window.dsimOk.sizes()?.forceps ?? null, hand: window.dsimOk.hand() }));
check('OK ronde 10.1 (L1): in T0 staat het pincet open in beeld, op ware maat; de naaldvoerder is de actieve hand', !!t0Forceps.f && t0Forceps.f.open === 8 && t0Forceps.sizes?.tipWidth === 1.5 && t0Forceps.sizes?.tipThickness === 0.8 && t0Forceps.hand === 'naaldvoerder', JSON.stringify(t0Forceps.sizes));
await p.getByText(/Ruisvloermeting/).waitFor({ state: 'detached', timeout: 40000 }).catch(() => {});
await p.waitForTimeout(600);
const okText = await p.locator('aside.ok-side').innerText();
const fpsM = okText.match(/(\d+) fps/);
check('OK: na de ruisvloer start de taak; beeldsnelheid gemeten', /0,00 mm/.test(okText) && !!fpsM, fpsM ? `${fpsM[1]} fps (headless, software-WebGL)` : okText.slice(0, 80));

// Round 7 (H5) and round 9 (K1–K6): one stitch through the real frame loop with the standard needle for the pad in the
// needle holder: the phase, the loads in N and the events on screen; letting go and grasping again with G.
await p.getByRole('radio', { name: /T1/ }).click();
await p.getByText(/Ruisvloermeting/).waitFor({ state: 'detached', timeout: 40000 }).catch(() => {});
await p.getByRole('radio', { name: /Loep/ }).click();
const needleOpts = await p.getByLabel('Naald en draad').locator('option').allTextContents();
check('OK ronde 9 (K1): naald en draad per techniek met generieke namen, zonder merk of naaldcode; standaard voor het kussen 5-0 op een halve cirkel van 13 mm', needleOpts.length >= 5 && /^polypropyleen 5-0 · halve cirkel, 13 mm · rond \(standaard\)$/.test(needleOpts[0] ?? '') && needleOpts.some((o) => /gevlochten polyester/.test(o)) && needleOpts.some((o) => /omgekeerd snijdend/.test(o)) && needleOpts.every((o) => !/prolene|ethibond|ethicon|gore|surgipro|\b(rb|sh|bb|bv|ps|pc)-?\d/i.test(o)), needleOpts.join(' | '));
const okNeedle = await p.locator('[data-testid="ok-needle"]').innerText();
const okSizes = await p.evaluate(() => window.dsimOk.sizes());
const okNote = await p.locator('[data-testid="ok-thread-note"]').count();
check('OK ronde 9 (K1, K3): de naald met haar maten uit het register; naald, kaken, schacht en draad op ware maat in beeld (dunner dan een pixel staat erbij)', /straal 4,1 mm, naald 0,27 mm dik, draad 0,12 mm \(USP 5-0\), breekt boven 3,9 N/.test(okNeedle) && /ware maat/.test(okNeedle) && Math.abs(okSizes.wireR - 0.137) < 0.001 && okSizes.jaw.width === 1 && okSizes.jaw.length === 8 && okSizes.threadR >= 0.06225 - 1e-9 && (okSizes.threadThickened ? okNote === 1 : okSizes.threadR === 0.06225 && okNote === 0), `${okNeedle.slice(0, 120)} · ${JSON.stringify(okSizes)}`);
const okPose = (c, theta) => p.evaluate(([c, t]) => window.dsimOk.pose(c, t), [c, theta]);
const okDrive = async (from, to, c, step = 2) => { const n = Math.ceil(Math.abs(to - from) / step); for (let i = 1; i <= n; i++) { await okPose(c, from + ((to - from) * i) / n); await p.waitForTimeout(140); } };
const okSide = () => p.locator('aside.ok-side').innerText();
const okHolder = () => p.locator('[data-testid="ok-holder"]').innerText();
const okPlan = await p.evaluate(() => window.dsimOk.planPad(2.6));
const okC = okPlan.c;
await okPose([okC[0], okC[1] + 5, okC[2] - 2], okPlan.phiE - 10); await p.waitForTimeout(300);
await okPose(okC, okPlan.phiE - 10); await p.waitForTimeout(300);
await okDrive(okPlan.phiE - 10, okPlan.phiE + 3, okC, 1);
await p.waitForTimeout(400);
let okNow = await okSide();
const okModelNote = await p.locator('[data-testid="ok-weefselmodel"]').innerText().catch(() => '');
check('OK ronde 11.1 (N12): het paneel van T1 zegt dat het kussen quasi-statisch en lineair gerekend is, zonder naveren, met modelwaarden', /quasi-statisch/.test(okModelNote) && /lineair/.test(okModelNote) && /naveren/.test(okModelNote) && /modelwaarden/.test(okModelNote), okModelNote.slice(0, 120));
check('OK ronde 7: vóór het prikken deukt de punt in; fase, prikgrens bij deze hoek en belasting in N in beeld', /drukt in, nog niet geprikt/.test(okNow) && /Prikgrens bij deze hoek/.test(okNow) && /\d,\d\d N/.test(okNow) && /modelwaarde/.test(okNow), okNow.slice(0, 0));
await okDrive(okPlan.phiE + 3, okPlan.phiE + 50, okC);
await p.waitForTimeout(400);
okNow = await okSide();
check('OK ronde 7: na het prikken in het weefsel, met de indrukking en de kracht in het logboek', /in het weefsel/.test(okNow) && /geprikt na \d,\d mm indrukken bij \d,\d\d N/.test(okNow), okNow.match(/Insteek[^\n]*/)?.[0] ?? okNow.slice(0, 120));
for (let i = 1; i <= 8; i++) { await okPose([okC[0] + (1.6 * i) / 8, okC[1], okC[2]], okPlan.phiE + 50); await p.waitForTimeout(140); }
await p.waitForTimeout(400);
const okBar = await p.locator('[data-testid="ok-load"] .ok-bar').getAttribute('class');
const okLoad = await p.locator('[data-testid="ok-load"]').innerText();
check('OK ronde 7: zijwaarts trekken belast het weefsel boven de verbleekgrens (balk en waarde)', /ok-bar-blanch|ok-bar-over/.test(okBar ?? '') && parseFloat(okLoad.replace(',', '.')) > 1, `${okLoad} · ${okBar}`);
// Review R11.1 (B4): the load now and the largest load within the frame are two named values.
const okLoadPeak = await p.locator('[data-testid="ok-load-peak"]').innerText();
const okLoadNames = await okSide();
check('OK review R11.1 (B4): het paneel noemt de belasting nu en de grootste belasting binnen het beeld apart; stilgehouden zijn ze gelijk', /Belasting van het weefsel nu/.test(okLoadNames) && /Grootste belasting binnen dit beeld/.test(okLoadNames) && parseFloat(okLoadPeak.replace(',', '.')) === parseFloat(okLoad.replace(',', '.')), `nu ${okLoad.split('\n')[0]} · piek ${okLoadPeak}`);
for (let i = 7; i >= 0; i--) { await okPose([okC[0] + (1.6 * i) / 8, okC[1], okC[2]], okPlan.phiE + 50); await p.waitForTimeout(140); }
// Round 9 (K5, K6): loaded in the middle, the jaws come to the tissue before the tip is out: let go and grasp further back.
await okDrive(okPlan.phiE + 50, okPlan.phiE + 82, okC, 1);
await p.waitForTimeout(300);
const jawsNear = await okHolder();
await p.keyboard.press('g');
await p.waitForTimeout(300);
const letGo = await okHolder();
const held = await p.evaluate(() => { const s = window.dsimOk.sim(); return { c: [...s.c], theta: s.theta }; });
await okDrive(okPlan.phiE + 82, okPlan.phiE + 92, okC, 2);
const stayed = await p.evaluate((h) => { const s = window.dsimOk.sim(); return Math.hypot(s.c[0] - h.c[0], s.c[1] - h.c[1], s.c[2] - h.c[2]) < 1e-9 && Math.abs(s.theta - h.theta) < 1e-9; }, held);
await p.keyboard.press('g');
await p.waitForTimeout(300);
const regrasped = await okHolder();
check('OK ronde 9 (K5, K6): de kaken naderen het weefsel; G laat los en de naald blijft staan, G pakt hem achter de insteek opnieuw', /kaken \d,\d mm (boven|in) het weefsel/.test(jawsNear) && /Naald losgelaten/.test(letGo) && stayed && /vast op \d+ % van de draad naar de punt/.test(regrasped) && /opnieuw gepakt/.test(await okSide()), `${jawsNear} | ${letGo} | ${stayed} | ${regrasped}`);
await okDrive(okPlan.phiE + 82, okPlan.phiX + 25, okC);
await p.waitForTimeout(400);
okNow = await okSide();
check('OK ronde 7: aan de overkant eerst optillen, dan uitsteken (tweede piek in het logboek)', /na \d,\d mm optillen bij \d,\d\d N/.test(okNow) && /uitgestoken, naald nog in het weefsel/.test(okNow), okNow.match(/Uitsteek[^\n]*/)?.[0] ?? okNow.slice(0, 120));
await p.keyboard.press('g');
await p.waitForTimeout(300);
await p.keyboard.press('g');
await p.waitForTimeout(300);
await okDrive(okPlan.phiX + 25, okPlan.phiX + 190, okC, 3);
await p.waitForTimeout(400);
okNow = await okSide();
const okHold = await p.evaluate(() => { const s = window.dsimOk.sim(); return { regrasps: s.regrasps, jaws: s.jawFaults, tears: s.tears }; });
check('OK ronde 7 en 9: na de uitsteek bij de punt overgepakt en de naald langs de boog eruit gedraaid, zonder kaken in het weefsel; de draad loopt door het steekkanaal', /naald eruit, draad doorhalen/.test(okNow) && /draad loopt door het steekkanaal/.test(okNow) && okHold.regrasps === 2 && okHold.jaws === 0 && okHold.tears === 0, JSON.stringify(okHold));
await p.keyboard.press(' ');
await p.waitForTimeout(600);
okNow = await okSide();
check('OK ronde 7: spatie trekt ideaal door; steek 1 klaar en een nieuwe naald boven de volgende markering', /Steek 1 klaar/.test(okNow) && /2 van 3/.test(okNow) && /boven het weefsel/.test(okNow));
await p.getByText('Vergelijken met een oefenkussen').click();
const okPad = await p.locator('details.ok-pad').innerText();
const okPuncture = (await p.evaluate(() => window.dsimOk.sim().p.punctureForce)).toFixed(2).replace('.', ',');
check('OK ronde 7 en 9: vergelijken met een oefenkussen toont de voorspelling voor deze naald per hoek en per doortrekhoek', /glijdt weg/.test(okPad) && okPad.includes(`${okPuncture} N`) && /polypropyleen 5-0/.test(okPad) && /Doortrekhoek/.test(okPad), okPad.slice(0, 120));

// Round 8b (J2) on the pad: end the T1 attempt after its first stitch and do that stitch again.
await p.evaluate(() => window.dsimOk.finish());
await p.waitForTimeout(400);
await p.getByLabel('Kies een steek').selectOption('0');
await p.getByRole('button', { name: 'Opnieuw vanaf steek 1' }).click();
await p.waitForTimeout(500);
const padRedo = await p.evaluate(() => { const s = window.dsimOk.sim(); return { stitches: s.stitches.length, holes: s.holes.length, done: s.done, noise: s.noise.value !== null }; });
check('OK ronde 8b (J2): T1 opnieuw vanaf steek 1: terug tot na de ruisvloer, geen steek en geen gat, nieuwe naald', padRedo.stitches === 0 && padRedo.holes === 0 && !padRedo.done && padRedo.noise && /Je doet steek 1 opnieuw/.test(await okSide()), JSON.stringify(padRedo));
// Round 9 (K1, K2): another needle for the pad starts again with that needle; its physics follows the needle.
await p.getByLabel('Naald en draad').selectOption('pp7_d9_rond');
await p.waitForTimeout(400);
const fine = await p.evaluate(() => { const s = window.dsimOk.sim(); return { id: s.opts.needle?.id, r: s.p.needleRadius, arc: s.p.needleArc, stitches: s.stitches.length, holes: s.holes.length }; });
check('OK ronde 9 (K1, K2): een andere naald kiezen begint opnieuw met die naald: 7-0 op 3/8 cirkel van 9,4 mm (straal 4 mm, boog 135°)', fine.id === 'pp7_d9_rond' && Math.abs(fine.r - 4) < 1e-3 && fine.arc === 135 && fine.stitches === 0 && fine.holes === 0 && /polypropyleen 7-0 · 3\/8 cirkel, 9,4 mm · rond/.test(await p.locator('[data-testid="ok-needle"]').innerText()), JSON.stringify(fine));

// Round 10.0 (M1–M7, repair after the review of R2.9), with the 7-0 needle on the pad through the real frame loop.
await p.getByText(/Ruisvloermeting/).waitFor({ state: 'detached', timeout: 40000 }).catch(() => {});
await p.waitForTimeout(400);
// M3: the bite of cross-probe K6 with the routine for regrasping ends with a free part these jaws cannot grasp.
await p.evaluate(() => window.dsimOk.bitePad(2.0));
await p.waitForTimeout(500);
const k6 = await p.evaluate(() => { const s = window.dsimOk.sim(); return { unreachable: s.unreachable, buried: s.buried, stitches: s.stitches.length, phase: s.phase }; });
okNow = await okSide();
check('OK ronde 10.0 (M3): een vrij stuk dat met deze bek niet te pakken is, heet zo en telt apart van een verdwenen naald', k6.unreachable === 1 && k6.buried === 0 && k6.stitches === 0 && /Er stak nog 1,0 mm van de naald uit het weefsel, te weinig om met deze bek te pakken/.test(okNow) && !/zat helemaal in het weefsel/.test(okNow), JSON.stringify(k6));
// M1: loaded in the middle, turning on with the real wheel does not take the jaws deeper than their limit; turning back works at once.
const r10Plan = await p.evaluate(() => window.dsimOk.planPad(2.0));
await okPose([r10Plan.c[0], r10Plan.c[1] + 5, r10Plan.c[2]], r10Plan.phiE - 10); await p.waitForTimeout(300);
await okPose(r10Plan.c, r10Plan.phiE - 10); await p.waitForTimeout(300);
await okDrive(r10Plan.phiE - 10, r10Plan.phiE + 50, r10Plan.c, 3);
const r10Box = await p.locator('canvas.ok-canvas').boundingBox();
await p.mouse.move(r10Box.x + r10Box.width / 2, r10Box.y + r10Box.height / 2);
const jawState = () => p.evaluate(() => {
  const s = window.dsimOk.sim();
  const txt = document.querySelector('[data-testid="ok-holder"]')?.textContent ?? '';
  return { theta: s.theta, faults: s.jawFaults, phase: s.phase, stopped: s.stopped, limit: s.opts.holder.contact, shown: parseFloat((txt.match(/kaken (\d,\d) mm in het weefsel/)?.[1] ?? '0').replace(',', '.')), txt };
});
let jawMaxShown = 0;
for (let i = 0; i < 8; i++) { await p.mouse.wheel(0, 100); await p.waitForTimeout(350); jawMaxShown = Math.max(jawMaxShown, (await jawState()).shown); }
await p.waitForTimeout(400);
const stuck = await jawState();
await p.mouse.wheel(0, -100);
await p.waitForTimeout(700);
const backed = await jawState();
check('OK ronde 10.0 (M1): doordraaien met het wiel brengt de kaken niet dieper dan de grens; de naald blijft in het weefsel staan, met de melding om over te pakken', stuck.stopped > 0 && stuck.faults === 1 && stuck.phase === 'in' && jawMaxShown <= stuck.limit + 1e-9 && stuck.theta < r10Plan.phiX - 20 && /stuiten op de grens van 0,5 mm/.test(stuck.txt) && /kan niet verder/.test(await okSide()), `θ ${stuck.theta.toFixed(1)}° (uitsteek ${r10Plan.phiX.toFixed(1)}°), getoond ${jawMaxShown} mm, ${stuck.txt.slice(0, 90)}`);
check('OK ronde 10.0 (M1): terugdraaien werkt meteen (de hand volgt de stilstaande naald)', backed.theta < stuck.theta - 3 && backed.theta > stuck.theta - 9, `${stuck.theta.toFixed(2)}° → ${backed.theta.toFixed(2)}°`);
// M2, M3, M7 in the debrief; the version of the model in the export; the attempt replays exactly.
await p.evaluate(() => window.dsimOk.finish());
await p.waitForTimeout(500);
const r10Result = await p.getByRole('dialog', { name: 'Resultaat' }).innerText();
const r10Export = await p.evaluate(() => { const j = JSON.parse(window.dsimOk.exportJson()); return { model: j.model, format: j.format, same: window.dsimOk.replaySame() }; });
check('OK ronde 10.0 (M2, M3, M7): de debrief toont de belasting per bron (ook de kaken), noemt het laden bij elke insteek en telt "niet meer te pakken" apart', /Grootste belasting van het weefsel per bron/.test(r10Result) && /kaken van de naaldvoerder 0,5\d N/.test(r10Result) && /zijwaartse belasting en draadbelasting/.test(r10Result) && /Laden bij elke insteek/.test(r10Result) && /1: 50 % van de draad naar de punt, 90° \(loodrecht\); 2: 50 %/.test(r10Result) && /naald niet meer te pakken 1/.test(r10Result) && /naaldvoerder in het weefsel 1/.test(r10Result), r10Result.match(/kaken van de naaldvoerder[^\n·]*/)?.[0] ?? r10Result.slice(0, 120));
// Round 10.1 (L7): the attempts of the app now have the forceps, so their export is format 6; without a forceps it stays 5.
check('OK ronde 10.0 (beslispunt 14): de export noemt de versie van het model; de poging speelt exact na (met pincet formaat 6)', r10Export.model === 'ok-10.3a' && r10Export.format === 'dsim-or-poses/6' && r10Export.same === true, JSON.stringify(r10Export));

// Round 10.1 (L1–L8): the forceps as a second hand on the desktop, with real mouse and key events through the frame loop.
await p.getByRole('button', { name: 'Nog een poging' }).click();
await p.getByLabel('Naald en draad').selectOption('pp5_h13_rond');
await p.getByText(/Ruisvloermeting/).waitFor({ state: 'detached', timeout: 40000 }).catch(() => {});
await p.waitForTimeout(500);
// Choosing the needle may have scrolled the page to the select; the mouse works on the canvas where it is measured here.
await p.evaluate(() => window.scrollTo(0, 0));
await p.waitForTimeout(150);
const both = () => p.evaluate(() => {
  const s = window.dsimOk.sim();
  const f = s.forceps;
  const tips = window.dsimOk.forcepsTips().map((t) => window.dsimOk.project(t));
  return { hand: window.dsimOk.hand(), needle: JSON.stringify([s.c, s.theta, s.yaw, s.roll, s.grip, s.phase]), forceps: JSON.stringify(f), c: [...s.c], theta: s.theta, f, grip: s.grip, px: Math.hypot(tips[0].x - tips[1].x, tips[0].y - tips[1].y), fx: window.dsimOk.project(f.p).x, nx: window.dsimOk.project(s.c).x, force: s.forcepsForce, dents: s.deform.forceps.length };
});
/** Drag with the real mouse from one point in the scene to another (both at the height of the point that is dragged). */
const dragScene = async (from, to, release = true) => {
  const a = await p.evaluate((q) => window.dsimOk.project(q), from);
  const b = await p.evaluate((q) => window.dsimOk.project(q), to);
  // Where the canvas is now: an earlier step may have scrolled the page.
  const box = await p.locator('canvas.ok-canvas').boundingBox();
  await p.mouse.move(box.x + a.x, box.y + a.y);
  await p.mouse.down();
  await p.mouse.move(box.x + b.x, box.y + b.y, { steps: 6 });
  await p.waitForTimeout(250);
  if (release) await p.mouse.up();
  await p.waitForTimeout(250);
};
const near = (a, b, tol) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) <= tol;
const h0 = await both();
check('OK ronde 10.1 (L1): het pincet staat in T1 open in beeld, rechts van de naald; de punten liggen op het scherm zo ver uit elkaar als het model zegt', h0.f.open === 8 && h0.px > 20 && h0.fx > h0.nx && h0.hand === 'naaldvoerder' && /Pincet: open \(8,0 mm\)/.test(await okSide()), `${h0.px.toFixed(0)} px bij 8 mm`);
// The needle holder is the active hand: dragging moves the needle, not the forceps.
const nTo = [h0.c[0] + 2, h0.c[1], h0.c[2] + 1.5];
await dragScene(h0.c, nTo);
const h1 = await both();
// 2: the forceps becomes the active hand; nothing moves. Dragging now moves the forceps over the expected distance.
await p.keyboard.press('2');
await p.waitForTimeout(300);
const h2 = await both();
const fTo = [h2.f.p[0] + 3, h2.f.p[1], h2.f.p[2] - 2];
await dragScene(h2.f.p, fTo);
const h3 = await both();
check('OK ronde 10.1 (L3): slepen beweegt de actieve hand: eerst de naald, na toets 2 het pincet over de verwachte afstand; de andere hand blijft bitgelijk, en wisselen verplaatst niets', near(h1.c, nTo, 0.2) && h1.forceps === h0.forceps && h2.hand === 'pincet' && h2.needle === h1.needle && h2.forceps === h1.forceps && near(h3.f.p, fTo, 0.2) && h3.needle === h2.needle && /Actieve hand: pincet/.test(await p.locator('[data-testid="ok-hand"]').innerText()), `naald ${h1.c.map((x) => x.toFixed(2))} → doel ${nTo.map((x) => x.toFixed(2))}; pincet ${h3.f.p.map((x) => x.toFixed(2))} → doel ${fTo.map((x) => x.toFixed(2))}`);
// Shift+wheel lowers the forceps; C closes it; the needle stays as it is.
await p.keyboard.down('Shift');
for (let i = 0; i < 4; i++) { await p.mouse.wheel(0, 100); await p.waitForTimeout(120); }
await p.keyboard.up('Shift');
await p.waitForTimeout(300);
const h4 = await both();
await p.keyboard.press('c');
// While it closes: the opening on the screen follows the opening of the model.
let mid = null;
for (let i = 0; i < 25 && !mid; i++) { const q = await both(); if (q.f.open > 0.5 && q.f.open < 7.5) mid = q; else if (q.f.open === 0) break; }
await p.waitForTimeout(700);
const h5 = await both();
check('OK ronde 10.1 (L3, L4): Shift+wiel laat het pincet zakken en C sluit het zonder sprong; de naald blijft bitgelijk', Math.abs(h4.f.p[1] - (h3.f.p[1] - 1)) < 1e-9 && h4.needle === h3.needle && h5.f.open === 0 && h5.px < 1 && h5.needle === h3.needle && (!mid || Math.abs(mid.px / mid.f.open - h4.px / h4.f.open) / (h4.px / h4.f.open) < 0.1) && /Pincet: dicht/.test(await okSide()), `hoogte ${h3.f.p[1].toFixed(2)} → ${h4.f.p[1].toFixed(2)} mm; onderweg ${mid ? `${mid.f.open.toFixed(1)} mm = ${mid.px.toFixed(0)} px` : 'niet gevangen'}`);
// 1: back to the needle holder. The wheel turns the wrist; the forceps stays closed where it is.
await p.keyboard.press('1');
await p.waitForTimeout(200);
const h6 = await both();
const scrollBefore = await p.evaluate(() => window.scrollY);
await p.mouse.wheel(0, 100); await p.waitForTimeout(150); await p.mouse.wheel(0, 100);
await p.waitForTimeout(700);
const h7 = await both();
// The page can scroll here (the side panel is taller than the window), so a wheel that was not held back would move it.
const canScroll = await p.evaluate(() => document.documentElement.scrollHeight - window.innerHeight - window.scrollY);
check('OK: het echte muiswiel boven het 3D-beeld draait de pols en scrolt de pagina niet mee (de pagina kan hier wel scrollen)', canScroll >= 200 && (await p.evaluate(() => window.scrollY)) === scrollBefore && Math.abs(h7.theta - h6.theta - 12) < 0.01, `scroll ${scrollBefore} → ${await p.evaluate(() => window.scrollY)}, ruimte om te scrollen ${canScroll} px, θ +${(h7.theta - h6.theta).toFixed(1)}°`);
// C while the needle is being dragged opens the forceps.
await dragScene(h7.c, [h7.c[0] - 1, h7.c[1], h7.c[2]], false);
await p.keyboard.press('c');
await p.waitForTimeout(700);
await p.mouse.up();
const h8 = await both();
check('OK ronde 10.1 (L3): na toets 1 draait het wiel de pols en blijft het pincet bitgelijk en dicht; C tijdens het slepen van de naald opent het pincet', h6.hand === 'naaldvoerder' && h6.needle === h5.needle && h6.forceps === h5.forceps && Math.abs(h7.theta - h6.theta - 12) < 0.01 && h7.forceps === h6.forceps && h8.f.open === 8 && Math.abs(h8.c[0] - (h7.c[0] - 1)) < 0.2 && JSON.stringify(h8.f.p) === JSON.stringify(h7.f.p), `θ ${h6.theta.toFixed(1)}° → ${h7.theta.toFixed(1)}°; opening ${h7.f.open} → ${h8.f.open} mm`);
// The needle into the tissue (hook), then G while the forceps is being dragged lets the needle go.
const hPlan = await p.evaluate(() => window.dsimOk.planPad(2.0));
await okPose([hPlan.c[0], hPlan.c[1] + 5, hPlan.c[2]], hPlan.phiE - 10); await p.waitForTimeout(300);
await okPose(hPlan.c, hPlan.phiE - 10); await p.waitForTimeout(300);
await okDrive(hPlan.phiE - 10, hPlan.phiE + 40, hPlan.c, 3);
await p.keyboard.press('2');
await p.waitForTimeout(200);
const h9 = await both();
await dragScene(h9.f.p, [h9.f.p[0], h9.f.p[1], h9.f.p[2] + 2], false);
await p.keyboard.press('g');
await p.waitForTimeout(400);
await p.mouse.up();
const h10 = await both();
const keys = await p.locator('dl.ok-keys').innerText();
check('OK ronde 10.1 (L3): G tijdens het slepen van het pincet laat de naald los; de toetsenlijst noemt beide handen', h9.grip !== null && h10.grip === null && h10.hand === 'pincet' && near(h10.f.p, [h9.f.p[0], h9.f.p[1], h9.f.p[2] + 2], 0.2) && /Naald losgelaten/.test(await okHolder()) && /actieve hand kiezen: naaldvoerder of pincet/.test(keys) && /pincet openen of sluiten \(werkt altijd/.test(keys) && /naald loslaten in het weefsel, of opnieuw pakken \(werkt altijd\)/.test(keys), `${h9.grip ? 'vast' : 'los'} → ${h10.grip ? 'vast' : 'los'}`);
await p.keyboard.press('g');
await p.waitForTimeout(300);
// L5: on the tissue the points dent it, with a force in its own row; above it nothing. Open: two dents.
const fLoad = async () => parseFloat((await p.locator('[data-testid="ok-forceps-load"]').innerText()).replace(',', '.'));
const fPlace = async (q) => { await p.evaluate((q) => window.dsimOk.forcepsPose(q, 60, 60, 0), q); await p.waitForTimeout(500); };
await fPlace([hPlan.c[0] + 5, 1, 6]);
const above = { load: await fLoad(), ...(await both()) };
await fPlace([hPlan.c[0] + 5, -0.4, 6]);
const shallow = { load: await fLoad(), ...(await both()) };
await fPlace([hPlan.c[0] + 5, -0.8, 6]);
const deep = { load: await fLoad(), ...(await both()), side: await okSide() };
check('OK ronde 10.1 (L5): het pincet kan niet door het weefsel: het deukt in, twee deuken bij een open pincet, met een kracht in een eigen regel die oploopt met de indrukking', above.load === 0 && above.dents === 0 && shallow.load > 0.3 && deep.load > shallow.load && Math.abs(deep.load - 0.96) < 0.011 && deep.dents === 2 && /drukt het weefsel 0,8 mm in \(0,96 N, modelwaarde\)/.test(deep.side) && /Druk van het pincet op het weefsel/.test(deep.side) && deep.needle === above.needle, `${above.load} → ${shallow.load} → ${deep.load} N`);
// L4: closing round the needle or on the tissue grasps nothing yet, and the app says so.
await p.keyboard.press('c');
await p.waitForTimeout(700);
const closedOnTissue = await okSide();
const tipOfNeedle = await p.evaluate(() => window.dsimOk.needleAt(0.15));
await p.keyboard.press('c');
await p.waitForTimeout(600);
await fPlace(tipOfNeedle);
const beforeGrab = await both();
await p.keyboard.press('c');
await p.waitForTimeout(700);
const afterGrab = await both();
const grabSide = await okSide();
// Round 10.2 changed what closing round the needle does: it grasps the needle where it may (the points stop on it), or it
// says why not; either way the needle does not move.
const grabbed = /Het pincet pakt de naald, \d+,\d mm achter de punt/.test(grabSide);
check('OK ronde 10.1 (L4, L8; sinds 10.2): sluiten op het weefsel pakt niets en zegt dat; om de naald pakt het de naald of zegt waarom niet, en de naald blijft zoals hij was', /sluit op het weefsel, maar pakt niets vast: het pakt een wondrand als het sluit binnen \d,\d\d mm van de wond/.test(closedOnTissue) && (grabbed ? afterGrab.f.open > 0 : /sluit zich bij de naald, maar pakt hem niet: /.test(grabSide) && afterGrab.f.open === 0) && afterGrab.needle === beforeGrab.needle, (grabSide.match(/Het pincet (pakt de naald|sluit zich bij de naald)[^\n]*/)?.[0] ?? '').slice(0, 90));
const limits = await p.locator('[data-testid="ok-forceps-limits"]').innerText();
const okTop = await okSide();
check('OK ronde 10.1 (L8): het paneel zegt wat het pincet doet en nog niet doet; de zin over VR is vervangen', /Sluit het in taak T1 op een wondrand, dan pakt het die vast/.test(limits) && /Sluit het in taak T1 om de naald [^.]*, dan pakt het de naald/.test(limits) && /tegendruk verandert de prikkracht en de hoek nog niet/.test(limits) && !/ronde 11\)/.test(limits) && /gaan door elkaar heen/.test(limits) && /Te hard drukken is één fout per keer/.test(limits) && /placeholder/.test(limits) && /VR ligt stil/.test(okTop) && !/bedoeld voor VR/.test(okTop) && /Geen haptiek/.test(okTop), limits.slice(0, 80));
// Round 11.2a (P2, P9, P10): the forceps closes on a wound edge and holds it; lifting opens the wound on screen; the
// panel shows angle, lift and force of the grasp; opening lets go; too hard a pull and the edge slips.
const greep = () => p.locator('[data-testid="ok-greep"]').innerText();
const gap = () => p.evaluate(() => window.dsimOk.woundGap());
const gx = hPlan.c[0] + 8;
await p.keyboard.press('c');
await p.waitForTimeout(500);
await fPlace([gx, -0.3, -1]);
const g0 = { text: await greep(), gap: await gap(), open: (await both()).f.open };
await p.keyboard.press('c');
await p.waitForTimeout(700);
const g1 = { text: await greep(), gap: await gap(), side: await okSide() };
await fPlace([gx, 1.7, -1]);
await p.waitForTimeout(400);
const g2 = { text: await greep(), gap: await gap(), held: await p.evaluate(() => window.dsimOk.sim().greep), lift: await p.evaluate(() => window.dsimOk.woundLift()), forceps: await p.locator('[data-testid="ok-forceps"]').innerText() };
// Tilt outwards: lower the pitch (the hand goes towards the tissue of this edge; tegenlezing 11.2a).
await p.evaluate(([x]) => window.dsimOk.forcepsPose([x, 1.7, -1], 60, 45, 0), [gx]);
await p.waitForTimeout(600);
const g3 = { text: await greep(), held: await p.evaluate(() => window.dsimOk.sim().greep) };
await p.keyboard.press('c');
await p.waitForTimeout(700);
const g4 = { text: await greep(), gap: await gap(), side: await okSide() };
check('OK ronde 11.2a (P2): het pincet sluit op de wondrand en pakt hem vast; het paneel zegt welke kant', g0.open > 0 && /houdt geen wondrand vast\. 0× gepakt, 0× geglipt/.test(g0.text) && /houdt de insteekkant van de wond vast/.test(g1.text) && /pakt de rand van de wond vast \(insteekkant\)/.test(g1.side), `${g0.text} → ${g1.text}`);
check('OK ronde 11.2a (P1, P3, P9): tillen opent de wond op het scherm; het paneel toont eversiehoek, til en kracht van de greep als modelwaarden; kantelen naar buiten maakt de hoek groter', !!g2.held && Math.abs(g2.held.til - 2) < 0.05 && /til 2,0 mm/.test(g2.text) && /Eversiehoek bij het pincet -?\d+°/.test(g2.text) && /kracht van de greep \d,\d\d N \(modelwaarden; bij \d,\d N glipt de rand\)/.test(g2.text) && g2.text.includes(`kracht van de greep ${g2.held.kracht.toFixed(2).replace('.', ',')} N`) && g2.text.includes(`Eversiehoek bij het pincet ${g2.held.hoek.toFixed(0)}°`) && g2.gap > 0.5 && !!g3.held && g3.held.hoek - g2.held.hoek > 5, `${g2.text} · wond ${g2.gap.toFixed(2)} mm open · na kantelen ${g3.held ? g3.held.hoek.toFixed(1) : '–'}°`);
check('OK ronde 11.2a (P1, P9; tegenlezing): de getilde kant van de wond is ook de getekende kant, en de pincetregel zegt dat het pincet de rand vasthoudt', !!g2.lift && g2.lift.A > 1 && g2.lift.B < 0.3 && /houdt een wondrand vast \(zie de greep hieronder\)/.test(g2.forceps), `getekend A ${g2.lift ? g2.lift.A.toFixed(2) : '–'} mm, B ${g2.lift ? g2.lift.B.toFixed(2) : '–'} mm · ${g2.forceps}`);
check('OK ronde 11.2a (P2): openen laat de rand los; de wond is weer dicht en het paneel telt de greep', /houdt geen wondrand vast\. 1× gepakt, 0× geglipt/.test(g4.text) && g4.gap < 1e-3 && /laat de wondrand los; de rand staat direct terug \(geen naveren in dit model\)/.test(g4.side), `${g4.text} · wond ${g4.gap.toFixed(4)} mm`);
await fPlace([gx, -0.3, -1]);
await p.keyboard.press('c');
await p.waitForTimeout(700);
await fPlace([gx, 16, -1]);
await p.waitForTimeout(500);
const g5 = { text: await greep(), gap: await gap(), side: await okSide() };
check('OK ronde 11.2a (P4): te hard trekken en de rand glipt uit het pincet; de melding noemt de modelgrens en het paneel telt het', /houdt geen wondrand vast\. 2× gepakt, 1× geglipt/.test(g5.text) && g5.gap < 1e-3 && /De wondrand glipt uit het pincet: .*\(modelgrens, placeholder\)/.test(g5.side), `${g5.text} · ${g5.side.match(/De wondrand glipt[^\n]*/)?.[0] ?? ''}`);
const wondModel = await p.locator('[data-testid="ok-wondmodel"]').innerText();
check('OK ronde 11.2a (P10): het paneel zegt dat de snede quasi-statisch is gerekend, dat de houdkracht een modelgrens zonder bron is, dat de naald de vastgehouden rand voelt (11.2b) en de snede niet', /quasi-statisch gerekend/.test(wondModel) && /staat de rand direct terug/.test(wondModel) && /modelgrens zonder bron: de houdkracht/.test(wondModel) && /voelt de vastgehouden rand/.test(wondModel) && /merkt de snede niet/.test(wondModel), wondModel.slice(0, 120));
await p.keyboard.press('c');
await p.waitForTimeout(400);
// L6, L7, L8: the attempt with both instruments replays exactly; the export is format 6; three rows in the debrief.
await p.evaluate(() => window.dsimOk.finish());
await p.waitForTimeout(500);
const hResult = await p.getByRole('dialog', { name: 'Resultaat' }).innerText();
const hExport = await p.evaluate(() => { const j = JSON.parse(window.dsimOk.exportJson()); const u = j.input.filter((e) => e.k === 'u'); return { format: j.format, model: j.model, same: window.dsimOk.replaySame(), withForceps: u.filter((e) => e.f).length, frames: u.length, seconds: Math.round(10 * u.reduce((s, e) => s + e.dt, 0)) / 10, spec: j.setup.forceps, posesWith: j.poses.filter((q) => q.f).length, poses: j.poses.length }; });
// How many frames this attempt has is the frame rate of the machine times the time the steps above took: 275 to 390 on
// the CI runners (4 to 8 frames a second), about 550 in a cloud session (14). A number of frames is therefore no
// threshold here, as with L9. The time the frames span together (every frame carries its duration in the input, L6)
// does not get shorter on a slower machine: the fixed waits of the steps above alone add up to 14 s, and measured it
// was 38 s at 14 frames a second and 67 to 73 s at 3 to 5, where the steps themselves take longer.
check('OK ronde 10.1 (L6, L7): de poging met twee instrumenten speelt exact na; de export is formaat 6 met het pincet in elk beeld en zijn maten als getallen', hExport.same === true && hExport.format === 'dsim-or-poses/6' && hExport.model === 'ok-10.3a' && hExport.withForceps === hExport.frames && hExport.seconds > 10 && hExport.posesWith === hExport.poses && hExport.spec.tipWidth === 1.5 && hExport.spec.maxOpening === 8 && Array.isArray(hExport.spec.start.p), JSON.stringify({ ...hExport, spec: undefined }));
check('OK ronde 10.1 (L8): de debrief heeft drie regels over het pincet, ter informatie', /Weglengte van de pincetpunt/.test(hResult) && /Keren dat het pincet sloot/.test(hResult) && /Grootste druk van het pincet op het weefsel \(modelwaarde, per beeld bijgehouden\)/.test(hResult) && /0,96 N/.test(hResult) && !/komt in subdoel 10\.3/.test(hResult) && /te hard op het weefsel drukte/.test(hResult), hResult.match(/Keren dat het pincet sloot[^\n]*\n?[^\n]*/)?.[0]?.replace(/\n/g, ' ') ?? '');
check('OK ronde 11.2a (P9, P10): de debrief telt de grepen en de keren geglipt, geeft de grootste hoek, til en kracht, en beschrijft het model van de wond', /Keren dat het pincet een wondrand vastpakte/.test(hResult) && /Keren dat de rand uit het pincet glipte \(modelgrens bereikt\)/.test(hResult) && /Grootste eversiehoek bij het pincet/.test(hResult) && /Grootste til van de vastgehouden rand/.test(hResult) && /Grootste kracht van de greep/.test(hResult) && /Model van de wond en de greep/.test(hResult) && /quasi-statisch gerekend/.test(hResult), (hResult.match(/Keren dat het pincet een wondrand[^\n]*\n?[^\n]*/)?.[0] ?? '').replace(/\n/g, ' '));

// Round 11.3 (Q5, Q6): after the task the panel holds the pressure test, the same lines as the debrief, and its label.
const dp = await p.evaluate(() => { const s = window.dsimOk.sim(); return { holes: s.holes.length, regels: s.metrics().find((m) => m.id === 'drukproef')?.note ?? '' }; });
const dpPanel = await p.locator('[data-testid="ok-drukproef"]').innerText();
const dpGaten = dp.holes > 0 ? await p.locator('[data-testid="ok-drukproef-gaten"]').innerText() : '';
const dpModel = await p.locator('[data-testid="ok-drukproef-model"]').innerText();
check('OK ronde 11.3 (Q5): na de taak staat de drukproef in het paneel, per gat dicht of lekt, dezelfde regels als in de debrief', /^Drukproef \(\d+ mmHg\): /.test(dpPanel) && (dp.holes === 0 ? /geen steekgaten/.test(dpPanel) : new RegExp(`van de ${dp.holes} gat`).test(dpPanel)) && dp.regels.startsWith(dpPanel) && dpGaten.split('\n').filter(Boolean).every((r) => dp.regels.includes(r)) && dpGaten.split('\n').filter(Boolean).length === dp.holes && /Drukproef van de steekgaten/.test(hResult), `${dpPanel} · ${dpGaten.replace(/\n/g, ' · ')}`);
check('OK ronde 11.3 (Q6): paneel en debrief zeggen wat de drukproef niet test, en nergens "veilig"', /Alleen de steekgaten/.test(dpModel) && /wondlijn/.test(dpModel) && /ronde 12/.test(dpModel) && /geen bloeddruk/.test(dpModel) && /schuine insteek/.test(dpModel) && /wrikken/.test(dpModel) && /placeholders/.test(dpModel) && /bovengrens/.test(dpModel) && /Wat de drukproef test/.test(hResult) && !/\bveilig\b/i.test(`${dpPanel} ${dpGaten} ${dpModel}`), dpModel.slice(0, 120));

// Review R10.0: reading an export in. The message about an older model of the OK physics reaches the learner, through
// the real file input; the replayed attempt is the exported one; a file that is no export is refused with the reason.
const r10Json = await p.evaluate(() => window.dsimOk.exportJson());
const r10Key = () => p.evaluate(() => { const s = window.dsimOk.sim(); return JSON.stringify([s.stitches, s.holes, s.events, s.metrics()]); });
const r10Before = await r10Key();
const { model: r10Model, ...r10Old } = JSON.parse(r10Json);
const importFile = p.locator('[data-testid="ok-import-file"]');
await importFile.setInputFiles({ name: 'poging-r2-9.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(r10Old)) });
await p.locator('[data-testid="ok-import"]').waitFor({ timeout: 5000 });
const importOld = await p.locator('[data-testid="ok-import"]').innerText();
check('OK review R10.0: een export zonder modelversie inlezen toont de melding over een ouder model, en speelt dezelfde poging na', /poging-r2-9\.json/.test(importOld) && /ouder model van de OK-fysica \(vóór ok-10\.3a, zonder versie\)/.test(importOld) && /kan verschillen van de oorspronkelijke poging/.test(importOld) && /uitkomst van het naspelen is gelijk aan die in de export/.test(importOld) && (await r10Key()) === r10Before && r10Model === 'ok-10.3a' && (await p.getByRole('dialog', { name: 'Resultaat' }).count()) === 1, importOld);
await importFile.setInputFiles({ name: 'poging-nu.json', mimeType: 'application/json', buffer: Buffer.from(r10Json) });
await p.getByText(/poging-nu\.json/).waitFor({ timeout: 5000 });
const importNow = await p.locator('[data-testid="ok-import"]').innerText();
check('OK review R10.0: een export van dit model inlezen geeft geen waarschuwing', /gemaakt met dit model van de OK-fysica/.test(importNow) && !/kan verschillen/.test(importNow) && (await r10Key()) === r10Before, importNow);
await importFile.setInputFiles({ name: 'iets-anders.json', mimeType: 'application/json', buffer: Buffer.from('{"format":"dsim-runlog/1"}') });
await p.locator('[data-testid="ok-import-error"]').waitFor({ timeout: 5000 });
const importBad = await p.locator('[data-testid="ok-import-error"]').innerText();
check('OK review R10.0: een bestand dat geen OK-export is, wordt geweigerd met de reden; de poging op het scherm blijft', /Inlezen is niet gelukt/.test(importBad) && /geen export van de OK-simulator/.test(importBad) && (await r10Key()) === r10Before, importBad);
// An export of the build as it went to review says ok-10.0: the repairs after the review have their own version.
await importFile.setInputFiles({ name: 'beoordeelde-bouw.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ ...JSON.parse(r10Json), model: 'ok-10.0' })) });
await p.getByText(/beoordeelde-bouw\.json/).waitFor({ timeout: 5000 });
const importReviewed = await p.locator('[data-testid="ok-import"]').innerText();
check('OK review R10.0: een export van de beoordeelde bouw (ok-10.0) krijgt de melding over een ander model', /ander model van de OK-fysica \(ok-10\.0; dit is ok-10\.3a\)/.test(importReviewed), importReviewed);
const { setup: r10Setup, ...r10Four } = JSON.parse(r10Json);
await importFile.setInputFiles({ name: 'formaat-4.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ ...r10Four, format: 'dsim-or-poses/4' })) });
await p.getByText(/formaat-4\.json/).waitFor({ timeout: 5000 });
await p.waitForTimeout(400);
const importFour = await p.locator('[data-testid="ok-needle"]').innerText();
check('OK review R10.0: een export zonder naald uit de set (formaat 4) zegt dat, in plaats van de gekozen naald te tonen', /oefennaald van rondes 7 en 8/.test(importFour) && !!r10Setup, importFour.slice(0, 80));
const r10Other = JSON.parse(r10Json);
await importFile.setInputFiles({ name: 'andere-uitkomst.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ ...r10Other, stitches: [{}, {}, {}] })) });
await p.getByText(/andere-uitkomst\.json/).waitFor({ timeout: 5000 });
const importDiff = await p.locator('[data-testid="ok-import"]').innerText();
check('OK review R10.0: wijkt het naspelen af van de uitkomst in de export, dan staat dat erbij met de aantallen', /andere uitkomst dan in de export staat: daar 3 steken/.test(importDiff) && /nu 0 steken/.test(importDiff), importDiff);
await p.getByRole('button', { name: 'Opnieuw beginnen' }).click();
await p.waitForTimeout(400);
check('OK review R10.0: opnieuw beginnen haalt de melding van de ingelezen poging weg', (await p.locator('[data-testid="ok-import"]').count()) === 0 && (await p.locator('[data-testid="ok-import-error"]').count()) === 0 && /polypropyleen/.test(await p.locator('[data-testid="ok-needle"]').innerText()) && (await p.evaluate(() => { const s = window.dsimOk.sim(); return !s.done && s.stitches.length === 0 && s.holes.length === 0; })));

// Round 10.2 (L10, L11, L16): catching and handing over with the real keys and wheel. A fresh T1 attempt with the
// standard needle; loaded at the back (as far as the jaws may go), the textbook bite turned past the exit.
await p.getByText(/Ruisvloermeting/).waitFor({ state: 'detached', timeout: 40000 }).catch(() => {});
await p.waitForTimeout(400);
const vPlan = await p.evaluate(() => window.dsimOk.planPad(2.0));
await p.evaluate(() => window.dsimOk.grasp(0.06, 90));
await okPose([vPlan.c[0], vPlan.c[1] + 5, vPlan.c[2]], vPlan.phiE - 10); await p.waitForTimeout(300);
await okPose(vPlan.c, vPlan.phiE - 10); await p.waitForTimeout(300);
await okDrive(vPlan.phiE - 10, vPlan.phiX + 30, vPlan.c, 3);
await p.waitForTimeout(300);
const vState = () => p.evaluate(() => { const s = window.dsimOk.sim(); return { houder: s.houder, phase: s.phase, stitches: s.stitches.length, opvang: s.opgevangen, over: s.overgegeven, gevallen: s.gevallen, open: s.forceps?.open ?? -1, wire: s.opts.needle?.wire ?? 0 }; });
const vPlace = await p.evaluate(() => window.dsimOk.pakPlek());
if (vPlace) await p.evaluate((q) => window.dsimOk.forcepsPose(q.p, q.yaw, q.pitch, q.turn), vPlace);
await p.waitForTimeout(500);
const vHint = vPlace ? await p.locator('[data-testid="ok-aanwijzing"]').innerText() : '';
await p.keyboard.press('c');
await p.waitForTimeout(800);
const vCaught = await vState();
const vPanel = await p.locator('[data-testid="ok-houder"]').innerText();
check('OK ronde 10.2 (L10): vóór het sluiten zegt het paneel dat sluiten de naald pakt; na C houdt het pincet de naald, de punten op de naald, en het paneel zegt waar', !!vPlace && /Sluit je nu \(C\), dan pakt het pincet de naald, \d+,\d mm achter de punt/.test(vHint) && vCaught.houder === 'beide' && vCaught.open === vCaught.wire && /Naald in: naaldvoerder en pincet; het pincet houdt hem \d+,\d mm achter de punt/.test(vPanel), `${vHint.slice(0, 60)} | ${vPanel.slice(0, 80)}`);
await p.keyboard.press('g');
await p.waitForTimeout(400);
const vAlone = await vState();
// The wheel over the scene turns the needle in the forceps along its arc until it is out.
const vBox = await p.locator('canvas.ok-canvas').boundingBox();
await p.mouse.move(vBox.x + vBox.width / 2, vBox.y + vBox.height / 2);
for (let i = 0; i < 80 && (await vState()).phase !== 'doorhalen'; i++) { await p.mouse.wheel(0, 120); await p.waitForTimeout(120); }
await p.waitForTimeout(400);
const vOut = await vState();
const vTurned = await p.locator('[data-testid="ok-houder"]').innerText();
const vMm = (t) => parseFloat((/houdt hem (\d+,\d) mm achter de punt/.exec(t)?.[1] ?? 'NaN').replace(',', '.'));
check('OK review R10.2 (B8): na het draaien met het wiel noemt het paneel waar het pincet de naald nu houdt', vMm(vTurned) > vMm(vPanel) + 0.5, `${vMm(vPanel)} mm bij het pakken, ${vMm(vTurned)} mm na het uitdraaien`);
// The place chosen when the needle holder let go lay near the point; Z moves it back along the needle (0,02 per press).
for (let i = 0; i < 10; i++) await p.keyboard.press('z');
await p.keyboard.press('g');
await p.waitForTimeout(400);
const vLoaded = await vState();
const vLoadText = await okSide();
await p.keyboard.press('c');
await p.waitForTimeout(800);
const vGiven = await vState();
await p.keyboard.press(' ');
await p.waitForTimeout(500);
const vDone = await vState();
check('OK ronde 10.2 (L11): G laat de naaldvoerder los, het wiel draait de naald in het pincet eruit, G laadt hem op de gekozen plek, C geeft over, de spatie maakt de steek af; niets valt', vAlone.houder === 'pincet' && vOut.phase === 'doorhalen' && vOut.houder === 'pincet' && vLoaded.houder === 'beide' && /Naald uit het pincet geladen op \d+ %/.test(vLoadText) && vGiven.houder === 'naaldvoerder' && vDone.stitches === 1 && vDone.gevallen === 0 && vDone.over === 1, JSON.stringify([vAlone.houder, vOut.phase, vLoaded.houder, vGiven.houder, vDone.stitches, vDone.gevallen]));
check('OK ronde 10.2 (L16): de poging met opvangen en overgeven speelt exact na', await p.evaluate(() => window.dsimOk.replaySame()));

// Round 10.3a (L18, L22, L24): the forceps presses on the cut pad with a table: the edge on its side sinks, the other does not and
// the cut faces show; the panel shows the force against the limit, too hard is one fault per time, and the labels say what is not there.
await p.getByRole('radio', { name: /T0/ }).click();
await p.getByRole('radio', { name: /T1/ }).click();
await p.getByText(/Ruisvloermeting/).waitFor({ state: 'detached', timeout: 40000 }).catch(() => {});
await okPose([0, 14, -4], 200);
await p.keyboard.press('c');
await p.waitForTimeout(900);
const zPlace = async (y, z = 5) => { await p.evaluate((q) => window.dsimOk.forcepsPose(q, 60, 60, 0), [0, y, z]); await p.waitForTimeout(500); };
const zRead = async () => ({ text: await p.locator('[data-testid="ok-druk-grens"]').innerText(), ...(await p.evaluate(() => { const s = window.dsimOk.sim(); return { n: s.teHard, punt: s.tekenpunt(0, 5, 'B')[1], over: s.tekenpunt(0, -1, 'A')[1], open: s.forceps.open }; })) });
await zPlace(-1);
const z1 = await zRead();
await zPlace(-1.4);
const z2 = await zRead();
const z2Side = await okSide();
await zPlace(-0.5);
await zPlace(-1.4);
const z3 = await zRead();
check('OK ronde 10.3a (L18): het weefsel ligt onder de punt zo diep als de punt en de overkant van de wond zakt niet mee', z1.open === 0 && Math.abs(z1.punt + 1) < 0.05 && z1.over > -0.05, JSON.stringify(z1));
check('OK ronde 10.3a (L22): het paneel toont de druk met een balk tot de grens; boven 1,5 N is het één fout per keer, met een melding', /1,30 N/.test(z1.text) && /Te hard boven 1,5 N: een modelgrens zonder bron; 0× te hard/.test(z1.text) && z1.n === 0 && z2.n === 1 && /1× te hard/.test(z2.text) && /Het pincet drukt te hard op het weefsel: \d,\d\d N, meer dan 1,5 N \(modelgrens zonder bron\)/.test(z2Side) && z3.n === 2 && (await p.locator('[data-testid="ok-druk-grens"] .ok-bar').count()) === 1, `${z1.text} | ${z2.text} | ${z3.n}`);
const zLimits = await p.locator('[data-testid="ok-forceps-limits"]').innerText();
check('OK ronde 10.3a (L24): het paneel zegt dat er een tafel onder ligt en wat er nog niet is (de naald voelt de druk niet, niet stijver, geen schade, T0 en MA)', /op een tafel/.test(zLimits) && /De naald voelt die druk nog niet/.test(zLimits) && /wordt niet stijver/.test(zLimits) && /beschadigt niet/.test(zLimits) && /In T0 en MA/.test(zLimits), zLimits.slice(0, 80));
check('OK ronde 10.3a (L24): de poging met drukken en te hard speelt exact na', await p.evaluate(() => window.dsimOk.replaySame()));
await p.keyboard.press('c');
await p.waitForTimeout(600);

// Round 11.4 (W7, W9): the aorta chosen before T1. The panel and the debrief name the tissue, its limits and what the model does not do;
// another choice starts the task again; the export carries the tissue (format 7) and replays the same.
await p.getByLabel('Weefsel van het blok').selectOption('aorta');
await p.getByText(/Ruisvloermeting/).waitFor({ state: 'detached', timeout: 40000 }).catch(() => {});
await p.waitForTimeout(400);
const w7 = await p.evaluate(() => { const s = window.dsimOk.sim(); return { naam: s.weefselNaam, dikte: s.p.thickness, scheur: s.p.tearForce, doorsnij: s.p.cutThroughForce, stitches: s.stitches.length }; });
const w7Panel = await p.locator('[data-testid="ok-weefsel"]').innerText();
const w7Label = await p.locator('[data-testid="ok-weefsel-label"]').innerText();
check('OK ronde 11.4 (W7): aorta kiezen begint de taak opnieuw in dat weefsel; het paneel noemt het weefsel met zijn dikte en grenzen', w7.naam === 'aorta' && w7.stitches === 0 && w7Panel.includes('Kwetsbare aorta') && w7Panel.includes(`${w7.dikte.toFixed(1).replace('.', ',')} mm dik`) && w7Panel.includes(`scheurgrens ${w7.scheur.toFixed(1).replace('.', ',')} N`) && w7Panel.includes(`doorsnijgrens ${w7.doorsnij.toFixed(1).replace('.', ',')} N`), w7Panel);
check('OK ronde 11.4 (W9): het paneel zegt dat het weefsel een blok is en geen echte wand, wat niet gemodelleerd is en dat de waarden placeholders zonder bron zijn', /blok van dat materiaal/.test(w7Label) && /geen echte wand/.test(w7Label) && /volle wanddikte/.test(w7Label) && /lagen/.test(w7Label) && /bloed/.test(w7Label) && /placeholders zonder bron/.test(w7Label), w7Label.slice(0, 120));
// Review R11.4 (B4, B8): the panel head and the explanation name the same limits (those of the needle in this tissue), and no text calls the tissue a pad.
const w7Model = await p.locator('[data-testid="ok-weefselmodel"]').innerText();
const w7Scheur = /scheurgrens ([\d,]+) N/.exec(w7Panel)?.[1];
const w7Doorsnij = /doorsnijgrens ([\d,]+) N/.exec(w7Panel)?.[1];
check('OK ronde 11.4 (R11.4 B4): de kop van het paneel en de uitleg noemen dezelfde scheur- en doorsnijkracht', !!w7Scheur && !!w7Doorsnij && w7Label.includes(`scheurkracht ${w7Scheur} N`) && w7Label.includes(`doorsnijkracht ${w7Doorsnij} N`), `${w7Scheur} ${w7Doorsnij}`);
check('OK ronde 11.4 (R11.4 B8): de modeluitleg bij de aorta noemt het kussen niet', w7Model.length > 50 && !/kussen/i.test(w7Model), w7Model.slice(0, 80));
await p.evaluate(() => window.dsimOk.bitePad(2.0));
await p.waitForTimeout(500);
await p.evaluate(() => window.dsimOk.finish());
await p.waitForTimeout(500);
const w7Result = await p.getByRole('dialog', { name: 'Resultaat' }).innerText();
const w7Export = await p.evaluate(() => { const j = JSON.parse(window.dsimOk.exportJson()); return { format: j.format, model: j.model, naam: j.weefsel?.naam, tear: j.weefsel?.profiel?.tearForce, same: window.dsimOk.replaySame() }; });
check('OK ronde 11.4 (W7, W9): de debrief noemt de kwetsbare aorta en zijn grenzen, en dat een steek door de volle wand niet bestaat', /Weefsel: kwetsbare aorta/.test(w7Result) && /blok van dat materiaal/.test(w7Result) && /scheurkracht 1,6 N/.test(w7Result) && /geen echte wand/.test(w7Result), (w7Result.match(/Weefsel: kwetsbare aorta[^\n]*/)?.[0] ?? '').slice(0, 120));
check('OK ronde 11.4 (W8): de export van de aorta is formaat 7 met het weefsel erin en speelt exact na; model ok-10.3a', w7Export.format === 'dsim-or-poses/7' && w7Export.model === 'ok-10.3a' && w7Export.naam === 'aorta' && w7Export.tear === w7.scheur && w7Export.same === true, JSON.stringify(w7Export));
// Review (T7): a prosthesis does not blanch: the panel says so and the force bar has no blanching mark.
await p.getByLabel('Weefsel van het blok').selectOption('prothese');
await p.getByText(/Ruisvloermeting/).waitFor({ state: 'detached', timeout: 40000 }).catch(() => {});
await p.waitForTimeout(400);
const w7Pro = await p.locator('[data-testid="ok-weefsel"]').innerText();
const w7ProLabel = await p.locator('[data-testid="ok-weefsel-label"]').innerText();
const w7Marks = await p.locator('.ok-bar-mark').count();
check('OK ronde 11.4 (W9, T7): een prothese verbleekt niet: het paneel zegt het, er is geen kleursignaal en de krachtbalk heeft geen verbleekstreepje', /verbleekt niet/.test(w7Pro) && /geen kleursignaal/.test(w7ProLabel) && w7Marks === 0, `${w7Pro} · streepjes ${w7Marks}`);
await p.getByLabel('Weefsel van het blok').selectOption('kussen');
await p.getByText(/Ruisvloermeting/).waitFor({ state: 'detached', timeout: 40000 }).catch(() => {});
await p.waitForTimeout(400);
const w7Pad = await p.evaluate(() => { const s = window.dsimOk.sim(); return { naam: s.weefselNaam, dikte: s.p.thickness, format: JSON.parse(window.dsimOk.exportJson()).format }; });
check('OK ronde 11.4 (W2, W7): terug naar het oefenkussen is de taak zoals vóór 11.4 (dikte van het register, export in formaat 6)', w7Pad.naam === 'kussen' && w7Pad.dikte !== w7.dikte && w7Pad.format === 'dsim-or-poses/6', JSON.stringify(w7Pad));

// Round 8 (I1–I6): task MA. Landmarks by clicking the real canvas, one bite at the right trigone through the frame loop,
// the rest of the row through the hook, the anatomy below the surface, and the debrief per stitch.
await p.getByRole('radio', { name: /MA/ }).click();
await p.waitForTimeout(500);
let maSide = await okSide();
const maForceps = await p.evaluate(() => { const f = window.dsimOk.forceps(); const s = window.dsimOk.sim(); return f ? { open: f.open, right: window.dsimOk.project(f.p).x > window.dsimOk.project(s.c).x, hand: window.dsimOk.hand() } : null; });
check('OK ronde 10.1 (L1): ook in de annulus staat het pincet open in beeld, rechts van de naald', !!maForceps && maForceps.open === 8 && maForceps.right && maForceps.hand === 'naaldvoerder' && /Pincet: open/.test(maSide), JSON.stringify(maForceps));
check('OK ronde 8 (I2): taak MA vraagt eerst de landmarks; de naald wacht', /Landmark 1 van 6: klik op de anterolaterale commissuur/.test(maSide) && /De naald wacht/.test(maSide), maSide.slice(0, 0));
const maBox = await p.locator('canvas.ok-canvas').boundingBox();
for (let i = 0; i < 6; i++) {
  const at = await p.evaluate(() => { const m = window.dsimOk.ma(); const id = m.currentLandmark; const q = m.annulus.landmarks[id]; return id === 'trigoon_links' ? [q[0] + 5, 0, q[2]] : q; });
  const xy = await p.evaluate((q) => window.dsimOk.project(q), at);
  await p.mouse.click(maBox.x + xy.x, maBox.y + xy.y);
  await p.waitForTimeout(200);
}
const maAns = await p.evaluate(() => window.dsimOk.ma().answers.map((a) => [a.id, a.ok, a.error]));
check('OK ronde 8 (I2): zes landmarks met de muis aangewezen; vijf goed, het linker trigonum 5 mm ernaast niet', maAns.length === 6 && maAns.filter((a) => a[1]).length === 5 && maAns.find((a) => a[0] === 'trigoon_links')?.[1] === false && maAns.every((a) => a[0] === 'trigoon_links' || a[2] < 0.3), JSON.stringify(maAns.map((a) => [a[0], a[1], a[2]?.toFixed(2)])));
await p.getByText(/Ruisvloermeting/).waitFor({ state: 'detached', timeout: 40000 }).catch(() => {});
await p.waitForTimeout(300);
const maPlan = await p.evaluate(() => { const m = window.dsimOk.ma(); return window.dsimOk.plan(m.annulus.uRT, m.mv.bandTrigone, 3, -10, 1); });
const maPose = (th) => p.evaluate(([b, t]) => window.dsimOk.pose(b.c, t, b.yaw, b.roll), [maPlan, th]);
const maDrive = async (from, to, step = 3) => { const n = Math.ceil(Math.abs(to - from) / step); for (let i = 1; i <= n; i++) { await maPose(from + ((to - from) * i) / n); await p.waitForTimeout(60); } };
await p.evaluate((b) => window.dsimOk.pose([b.c[0], b.c[1] + 4, b.c[2]], b.phiE - 8, b.yaw, b.roll), maPlan);
await p.waitForTimeout(300);
await maPose(maPlan.phiE - 8);
await p.waitForTimeout(300);
await maDrive(maPlan.phiE - 8, maPlan.mid);
await p.waitForTimeout(300);
maSide = await okSide();
check('OK ronde 8 (I3): in het weefsel bij het rechter trigonum; plek, naaldvlak langs de annulus en kanteling naar de ventrikel in beeld', /in het weefsel/.test(maSide) && /rechter trigonum, \d+ uur/.test(maSide) && /langs de annulus/.test(maSide) && /kanteling 10° naar de ventrikel/.test(maSide), (maSide.match(/Naaldpunt boven[^\n]*\n[^\n]*/)?.[0] ?? '') + ' | ' + (maSide.match(/Naaldvlak\n[^\n]*/)?.[0] ?? ''));
// Round 9 (K6): with the annulus needle loaded in the middle the jaws reach the annulus before the tip is out: let go and
// grasp further back, and after the exit between the exit and the point.
await maDrive(maPlan.mid, maPlan.phiE + 80);
await p.keyboard.press('g'); await p.waitForTimeout(250);
await p.keyboard.press('g'); await p.waitForTimeout(250);
await maDrive(maPlan.phiE + 80, maPlan.phiX + 40);
await p.keyboard.press('g'); await p.waitForTimeout(250);
await p.keyboard.press('g'); await p.waitForTimeout(250);
await maDrive(maPlan.phiX + 40, maPlan.phiX + 190, 4);
const maHold = await p.evaluate(() => { const s = window.dsimOk.sim(); return { regrasps: s.regrasps, jaws: s.jawFaults, needle: s.opts.needle?.label }; });
check('OK ronde 9 (K1, K6): de annulus met gevlochten polyester 2-0 (maat van ronde 8); twee keer overgepakt, zonder kaken in het weefsel', maHold.regrasps === 2 && maHold.jaws === 0 && maHold.needle === 'gevlochten polyester 2-0 · halve cirkel, 18,8 mm · rond', JSON.stringify(maHold));
await p.keyboard.press(' ');
await p.waitForTimeout(500);
maSide = await okSide();
check('OK ronde 8 (I3): spatie trekt door; steek 1 telt en de draadeinden gaan naar de rand van het veld', /Steek 1 klaar; beide draadeinden/.test(maSide) && /Steek\s+2 van 8/.test(maSide), maSide.match(/Steek 1[^\n]*/)?.[0] ?? maSide.slice(0, 80));
// Round 9: the deep, outward tilted bite that hits the coronary sinus is 4 mm deep instead of 5: with a real needle holder a
// half circle of 18,8 mm cannot go 5 mm deep tilted 35° without disappearing into the tissue.
// Review R10.0 (B2): 3,5 mm instead of 4. At 4 mm, tilted 35°, the routine ends with the needle let go and 2,3 mm of the
// point out, too little for these jaws; the spacebar then takes the needle out without a stitch, as the message says
// (it used to count the stitch). At 3,5 mm the needle holder can finish the bite, still through the coronary sinus.
for (const [u, r, d, t] of [['uLT', 1, 3, -10], [345, 1.5, 3, -10], [320, 2, 3, 0], [295, 2, 3, 0], [270, 2.5, 3.5, 35], [245, 2, 3, 0]]) {
  await p.evaluate(([u, r, d, t]) => { const m = window.dsimOk.ma(); return window.dsimOk.bite(u === 'uLT' ? m.annulus.uLT : u, r, d, t); }, [u, r, d, t]);
  await p.waitForTimeout(100);
}
await p.getByText('Anatomie onder het oppervlak tonen').click();
await p.waitForTimeout(300);
const maLegend = await p.locator('ul.ok-legend').innerText();
check('OK ronde 8 (I1): anatomie onder het oppervlak op verzoek, met de naam bij elke kleur', /circumflexa/.test(maLegend) && /sinus coronarius/.test(maLegend) && /geleidingsweefsel/.test(maLegend) && /aortaklep/.test(maLegend), maLegend.replace(/\n/g, ' · '));
await p.getByRole('button', { name: 'Rij afronden' }).click();
await p.waitForTimeout(500);
const maRes = await p.locator('.ok-result').innerText();
const maRows = await p.locator('[data-testid="ok-ma-debrief"] tbody tr').count();
const maState = await p.evaluate(() => { const m = window.dsimOk.ma(); return { order: m.orderDeviations(), hits: m.hits.map((h) => h.risk), stage: m.stage }; });
check('OK ronde 8 (I5, I6): debrief met een rij per steek (plek, afstanden, diepte, richting, afstand tot elke risicostructuur, bron), de volgorde en het gevolg van de geraakte sinus coronarius', maRows === 7 && maState.stage === 'klaar' && maState.order === 0 && maState.hits.join() === 'cs' && /rechter trigonum, \d+ uur/.test(maRes) && /naar de ventrikel/.test(maRes) && /geraakt: sinus coronarius, bloeding/.test(maRes) && /Landmarks goed aangewezen/.test(maRes) && /Afwijkingen van de volgorde/.test(maRes) && /Cx [\d,]+ · CS [\d,]+ · His [\d,]+ · Ao [\d,]+/.test(maRes) && /CS erdoor/.test(maRes) && /parameterregister \(groep mv\)/.test(maRes), `${maRows} rijen · ${JSON.stringify(maState)}`);
// Round 8b (J1): the attempt above (landmark clicks, a bite through the real frame loop with its own frame times, the
// spacebar, hook bites and the finish) replays exactly from its recorded inputs, also from its export.
const maReplay = await p.evaluate(() => ({ same: window.dsimOk.replaySame(), input: JSON.parse(window.dsimOk.exportJson()).input.length, format: JSON.parse(window.dsimOk.exportJson()).format }));
check('OK ronde 8b (J1): de poging speelt exact na uit de vastgelegde invoer; de export bevat die invoer', maReplay.same === true && maReplay.input > 100 && maReplay.format === 'dsim-or-poses/6', JSON.stringify(maReplay));
await p.getByRole('button', { name: 'Nog een poging' }).click();
await p.waitForTimeout(400);
check('OK ronde 8: nog een poging begint weer bij de landmarks', /Landmark 1 van 6/.test(await okSide()));

// Round 8b (J2–J4): a row of four, then what if for stitch 3, doing stitch 3 again, and the comparison.
await p.getByRole('button', { name: /Landmarks overslaan/ }).click();
await p.getByText(/Ruisvloermeting/).waitFor({ state: 'detached', timeout: 40000 }).catch(() => {});
await p.waitForTimeout(300);
const hookBite = (u, r, d, t) => p.evaluate(([u, r, d, t]) => { const m = window.dsimOk.ma(); return window.dsimOk.bite(u === 'uRT' ? m.annulus.uRT : u === 'uLT' ? m.annulus.uLT : u, r, d, t); }, [u, r, d, t]);
for (const x of [['uRT', 1, 3, -10], ['uLT', 1, 3, -10], [345, 2, 3, 0], [270, 2, 3, 0]]) { await hookBite(...x); await p.waitForTimeout(100); }
await p.getByRole('button', { name: 'Rij afronden' }).click();
await p.waitForTimeout(400);
await p.getByLabel('Kies een steek').selectOption('2');
await p.getByLabel('Kies een verandering').selectOption('naar_buiten');
await p.getByRole('button', { name: 'Berekenen' }).click();
await p.waitForTimeout(300);
const whatIf = await p.locator('[data-testid="ok-whatif"]').innerText();
check('OK ronde 8b (J4, J5): wat als steek 3 1 mm verder naar buiten: naast de echte steek, met de circumflexa geraakt, als modelberekening', /Zoals je hem zette/.test(whatIf) && /krap langs de circumflexa/.test(whatIf) && /geraakt: circumflexa/.test(whatIf) && /modelberekening met placeholderwaarden/.test(whatIf) && /je eigen beweging/.test(whatIf), whatIf.replace(/\s+/g, ' ').slice(0, 160));
await p.getByRole('button', { name: 'Opnieuw vanaf steek 3' }).click();
await p.waitForTimeout(500);
let redoSide = await okSide();
const redoState = await p.evaluate(() => { const m = window.dsimOk.ma(); return { stitches: m.stitches.length, stage: m.stage, holes: m.sim.holes.length, done: m.sim.done }; });
check('OK ronde 8b (J2): opnieuw vanaf steek 3: twee steken en hun gaten blijven, nieuwe naald, de rest vervalt', redoState.stitches === 2 && redoState.stage === 'steken' && !redoState.done && /Je doet steek 3 opnieuw/.test(redoSide) && /Steek\s+3 van 8/.test(redoSide), JSON.stringify(redoState));
for (const x of [[345, 1.5, 3, -10], [270, 2, 3, 0]]) { await hookBite(...x); await p.waitForTimeout(100); }
await p.getByRole('button', { name: 'Rij afronden' }).click();
await p.waitForTimeout(400);
const cmp = await p.locator('[data-testid="ok-compare"]').innerText();
check('OK ronde 8b (J3): de vorige poging naast de nieuwe: steek 3 eerst krap, nu goed; de kernmaten ernaast', /Vorige poging/.test(cmp) && /krap langs de circumflexa/.test(cmp) && /goed: vrij van de risicostructuren/.test(cmp) && /Steken krap langs een risicostructuur\s+1 n\s+0 n/.test(cmp), cmp.replace(/\s+/g, ' ').slice(0, 200));

// Round 8c.1 (W7–W9): a finished own run set back to a moment from the debrief, and played on from there.
{
  const sc = scripts.find((x) => x.id === 'V2-goed') ?? (await p.evaluate(() => window.dsim.scripts())).find((x) => x.id === 'V2-goed');
  await p.goto(file + '#/ic');
  await p.evaluate(() => window.dsim.start('V2', 0));
  await p.goto(file + '#/ic/V2');
  await p.waitForTimeout(300);
  await p.getByRole('dialog', { name: 'Overdracht' }).getByRole('button', { name: 'Naar bed' }).click();
  await p.getByRole('button', { name: 'Simulatie pauzeren' }).click();
  // The actions straight on the runner at their script times (the dialogs are checked above); then to the end.
  for (const step of sc.actions) await p.evaluate(([t, a]) => { const r = window.dsim.runner(); r.runFor(t - r.t); r.act(a); }, [step.t, step.action]);
  await p.evaluate(() => window.dsim.fastForward(window.dsim.runner().scenario.end_conditions.time_limit_s + 3600));
  await p.waitForTimeout(400);
  await p.getByRole('dialog', { name: /Scenario afgelopen|overleden/ }).getByRole('button', { name: 'Naar debrief' }).click();
  await p.waitForTimeout(300);
  const parent = await p.evaluate(() => window.dsim.last());
  check('ronde 8c.1 (W7): de debrief heeft een paneel Terugzetten met de eigen handelingen; geen melding van terugzetten', await p.locator('[data-testid="rewind"]').isVisible() && (await p.locator('[data-testid="rewind-choice"]').count()) > 1 && (await p.locator('[data-testid="rewound-note"]').count()) === 0);
  // Refused: a time after the end gives a reason, and stays on the debrief.
  await p.getByLabel('Of naar een tijd (m:ss)').fill('999:00');
  await p.locator('[data-testid="rewind-time-go"]').click();
  await p.locator('[data-testid="rewind-error"]').waitFor({ timeout: 5000 });
  check('ronde 8c.1 (W4, W9): een moment na het einde wordt geweigerd met een reden', /Terugzetten kan niet: .*einde/.test(await p.locator('[data-testid="rewind-error"]').innerText()) && (await p.locator('[data-testid="rewind"]').isVisible()));
  const choice = p.locator('[data-testid="rewind-choice"]').nth(2);
  const k = Number(await choice.getAttribute('data-step'));
  const t0 = Date.now();
  await choice.click();
  await p.locator('[data-testid="rewound-label"]').waitFor({ timeout: 10000 });
  const ms = Date.now() - t0;
  // Paused at the moment: wait more than a step of wall time and check the clock did not move (lesson 19: paused first).
  await p.waitForTimeout(1500);
  const st = await p.evaluate(() => { const r = window.dsim.runner(); return { t: r.t, step: r.stepIndex, status: r.status, queued: r.queued().length, log: r.log.length, labs: r.labs.length, actions: r.runlog.actions.length, hr: r.display.hr, map: r.display.map, spo2: r.display.spo2 }; });
  const orig = await p.evaluate((kk) => window.dsim.lastDisplayAt(kk), k);
  const shown = await p.evaluate(() => ({ hr: document.querySelector('.bedside .nval.xl')?.textContent ?? '', paused: !!document.querySelector('.paused-tag'), handover: !!document.querySelector('[role="dialog"]') }));
  const fmt0 = (x) => String(Math.round(x));
  check('ronde 8c.1 (W7): de IC staat gepauzeerd op het gekozen moment, zonder overdracht, met de waarden van het origineel', st.step === k && st.status === 'running' && shown.paused && !shown.handover && st.hr === orig.display.hr && st.map === orig.display.map && st.spo2 === orig.display.spo2 && shown.hr === fmt0(orig.display.hr) && st.log === orig.logLength && st.labs === orig.labs && st.queued === 0, `stap ${k}, HF ${shown.hr} (origineel ${fmt0(orig.display.hr)}), ${ms} ms`);
  check('ronde 8c.1 (W6): alleen de handelingen van vóór het moment staan in de nieuwe run', st.actions === parent.runlog.actions.filter((a) => a.step < k).length, `${st.actions} van ${parent.runlog.actions.length}`);
  await p.getByRole('tab', { name: 'Logboek' }).click();
  await p.waitForTimeout(150);
  const logText = await p.locator('.side-body').innerText();
  await p.getByRole('tab', { name: 'Overzicht' }).click();
  check('ronde 8c.1 (W8): niets van na het moment in beeld (geen einde, geen eindvenster)', !/Einde scenario/.test(logText) && (await p.getByRole('dialog', { name: /Scenario afgelopen|overleden/ }).count()) === 0);
  const label = await p.locator('[data-testid="rewound-label"]').innerText();
  await p.getByRole('button', { name: 'Wat is terugzetten?' }).click();
  const explain = await p.locator('[data-testid="rewind-explain"]').innerText();
  check('ronde 8c.1 (W9): het label en de uitleg (zelfde toeval tot het moment, daarna kan een kansuitkomst anders vallen)', /^Teruggezet vanaf \d+:\d\d uit je run van /.test(label) && /kansuitkomst/.test(explain) && /vervallen/.test(explain) && /geen voorspelling/.test(explain) && /trainingssimulatie/i.test(await p.locator('body').innerText()), label);
  // Play on and end: the debrief says it was rewound; the runlog keeps the origin.
  await p.getByRole('button', { name: 'Simulatie hervatten' }).click();
  await p.evaluate(() => window.dsim.fastForward(60));
  await p.getByRole('button', { name: 'Beëindigen', exact: true }).click();
  await p.getByRole('button', { name: 'Beëindigen en naar debrief' }).click();
  await p.waitForTimeout(400);
  const child = await p.evaluate(() => window.dsim.last());
  const note = await p.locator('[data-testid="rewound-note"]').innerText().catch(() => '');
  check('ronde 8c.1 (beslispunt 2, 3): de nieuwe run heeft de herkomst in het runlog en een melding bij de score', child.runlog.teruggezet?.stap === k && child.runlog.teruggezet?.outcome_hash === parent.runlog.outcome_hash && /niet vergelijkbaar met een poging van begin tot eind/.test(note) && /teruggezet vanaf/.test(child.label), note);
  await p.getByRole('button', { name: 'Replay controleren' }).click();
  await p.waitForTimeout(300);
  check('ronde 8c.1 (W6): de replay van de teruggezette run is identiek', (await p.getByRole('status').filter({ hasText: 'Replay' }).innerText()).startsWith('Replay identiek'));
  // W8 there and back: set the new run back to an earlier moment; nothing of the first ending or of the second remains.
  const first = p.locator('[data-testid="rewind-choice"]').first();
  const k2 = Number(await first.getAttribute('data-step'));
  await first.click();
  await p.locator('[data-testid="rewound-label"]').waitFor({ timeout: 10000 });
  await p.waitForTimeout(300);
  const back = await p.evaluate(() => { const r = window.dsim.runner(); return { step: r.stepIndex, status: r.status, ends: r.log.filter((e) => e.text.startsWith('Einde scenario')).length, from: r.runlog.teruggezet }; });
  const orig2 = await p.evaluate((kk) => window.dsim.lastDisplayAt(kk), k2);
  const hr2 = await p.evaluate(() => document.querySelector('.bedside .nval.xl')?.textContent ?? '');
  check('ronde 8c.1 (W8): heen en terug: de teruggezette run opnieuw terugzetten naar een eerder moment', k2 < k && back.step === k2 && back.status === 'running' && back.ends === 0 && back.from?.outcome_hash === child.runlog.outcome_hash && hr2 === String(Math.round(orig2.display.hr)) && (await p.getByRole('dialog', { name: /Scenario afgelopen|overleden/ }).count()) === 0, `stap ${k2}`);
}

// Round 8c.2 (H10, H11): one action of a finished own run different, computed from the debrief.
{
  const sc = (await p.evaluate(() => window.dsim.scripts())).find((x) => x.id === 'V8-schadelijk');
  await p.goto(file + '#/ic');
  await p.evaluate(() => window.dsim.start('V8', 0));
  await p.goto(file + '#/ic/V8');
  await p.waitForTimeout(300);
  await p.getByRole('dialog', { name: 'Overdracht' }).getByRole('button', { name: 'Naar bed' }).click();
  await p.getByRole('button', { name: 'Simulatie pauzeren' }).click();
  for (const step of sc.actions) await p.evaluate(([t, a]) => { const r = window.dsim.runner(); r.runFor(t - r.t); r.act(a); }, [step.t, step.action]);
  await p.evaluate(() => window.dsim.fastForward(window.dsim.runner().scenario.end_conditions.time_limit_s + 3600));
  await p.waitForTimeout(400);
  await p.getByRole('dialog', { name: /Scenario afgelopen|overleden/ }).getByRole('button', { name: 'Naar debrief' }).click();
  await p.waitForTimeout(300);
  const runLabel = (await p.evaluate(() => window.dsim.last())).label;
  const panel = p.locator('[data-testid="whatif"]');
  check('ronde 8c.2 (H10, H11): de debrief heeft een paneel Wat als, gelabeld als modelberekening; nog geen uitkomst', await panel.isVisible() && /modelberekening met placeholderwaarden, geen voorspelling/.test(await panel.innerText()) && (await p.locator('[data-testid="whatif-result"]').count()) === 0 && (await p.locator('[data-testid="whatif-action"] option').count()) === sc.actions.length);
  // Refused: a time after the end gives a reason, and no result.
  await p.locator('[data-testid="whatif-action"]').selectOption('0');
  await panel.getByLabel('Naar een andere tijd').check();
  await p.locator('[data-testid="whatif-time"]').fill('999:00');
  await p.locator('[data-testid="whatif-go"]').click();
  await p.locator('[data-testid="whatif-error"]').waitFor({ timeout: 5000 });
  check('ronde 8c.2 (H8, H11): een tijd na het einde wordt geweigerd met een reden, zonder uitkomst', /^Doorrekenen kan niet: .*einde/.test(await p.locator('[data-testid="whatif-error"]').innerText()) && (await p.locator('[data-testid="whatif-result"]').count()) === 0);
  // Leave out the first action (compressions): the patient dies earlier in the model.
  await panel.getByLabel('Weglaten').check();
  const t0 = Date.now();
  await p.locator('[data-testid="whatif-go"]').click();
  await p.locator('[data-testid="whatif-result"]').waitFor({ timeout: 15000 });
  const ms = Date.now() - t0;
  const sum = await p.evaluate(() => window.dsim.whatIf());
  const cell = async (side, k) => (await p.locator(`[data-testid="whatif-${side}-${k}"]`).innerText()).trim();
  const fmt0 = (x) => (x === null || !Number.isFinite(x) ? '–' : String(Math.round(x)));
  const fmt1 = (x) => (Number.isFinite(x) ? x.toFixed(1).replace('.', ',') : '–');
  // Tegenlezing 8c.3 T3: during an arrest HF, MAP and SaO2 read "– (stilstand)" instead of a value.
  const arr = (v, x) => (v.arrest ? '– (stilstand)' : fmt0(x));
  let same = true;
  const shown = [];
  for (const side of ['run', 'variant']) {
    const v = sum[side];
    const got = { status: await cell(side, 'status'), hr: await cell(side, 'hr'), map: await cell(side, 'map'), sao2: await cell(side, 'sao2'), lactate: await cell(side, 'lactate') };
    shown.push(`${side}: ${got.status}, HF ${got.hr}`);
    // Round 8c.3, N10: model values (the last trend point); during an arrest the status says so.
    same &&= got.status === `${v.status}${v.arrest ? ' (circulatiestilstand: modelwaarden zonder circulatie)' : ''}` && got.hr === arr(v, v.hr) && got.map === arr(v, v.map) && got.sao2 === arr(v, v.sao2) && got.lactate === fmt1(v.lactate);
  }
  check('ronde 8c.2 (H10): eindstatus en kernwaarden van run en variant komen uit dezelfde runners', same && /^overleden op 10:40$/.test(sum.variant.status) && /^overleden op /.test(sum.run.status), `${shown.join(' | ')}, ${ms} ms`);
  // Round 8c.3 (N9, N11, N13): the charts of run and variant, from the same function as window.dsim.whatIfTrend().
  {
    const charts = p.locator('[data-testid="whatif-charts"]');
    const trend = await p.evaluate(() => window.dsim.whatIfTrend());
    const texts = await p.locator('[data-testid="whatif-chart-text"]').allInnerTexts();
    const head = await charts.innerText();
    const rows = await p.locator('[data-testid="whatif-chart-table"]').first().locator('tbody tr').count();
    check('ronde 8c.3 (N9, N13): per waarde een grafiek met je run en de variant; de woorden komen uit dezelfde functie', await charts.isVisible() && Array.isArray(trend) && trend.length === (await p.locator('.whatif-chart').count()) && trend.length === texts.length && texts.join('|') === trend.map((x) => x.text).join('|') && /Je run en de variant naast elkaar: modelberekening met placeholderwaarden, geen voorspelling/.test(head) && /Doorgetrokken lijn = je run, gestippelde lijn = variant/.test(head) && !/veilig|geen effect|had niet uitgemaakt/i.test(head), `${trend?.length} grafieken; ${texts[0]}`);
    const map = trend.find((x) => x.id === 'map');
    // Review R8c.3 B6: what is drawn, read back from the SVG: per chart the path of the run and of the variant must be
    // the expected points under the chart's own scale, and the drawn lines may not part before the change.
    const drawn = await p.evaluate(() => [...document.querySelectorAll('[data-testid^="whatif-chart-"].whatif-chart')].map((el) => {
      const svg = el.querySelector('svg[data-scale]');
      return { id: el.getAttribute('data-testid').replace('whatif-chart-', ''), scale: JSON.parse(svg?.getAttribute('data-scale') ?? 'null'), run: el.querySelector('path[data-series="run"]')?.getAttribute('d') ?? null, variant: el.querySelector('path[data-series="variant"]')?.getAttribute('d') ?? null };
    }));
    const pathOf = (pts, sc) => pts.filter(([t, v]) => t >= sc.x0 - 1 && t <= sc.x1 + 1 && Number.isFinite(v)).map(([t, v], i) => `${i ? 'L' : 'M'}${(sc.padL + ((t - sc.x0) / Math.max(1e-9, sc.x1 - sc.x0)) * sc.iw).toFixed(1)} ${(sc.padT + (1 - (v - sc.y0) / Math.max(1e-9, sc.y1 - sc.y0)) * sc.ih).toFixed(1)}`).join('');
    const parse = (d) => [...(d ?? '').matchAll(/[ML]([-\d.]+) ([-\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
    const bad = [];
    for (const x of trend) {
      const g = drawn.find((d) => d.id === x.id);
      if (!g || !g.scale) { bad.push(`${x.id}: geen grafiek`); continue; }
      const rp = parse(g.run);
      const vp = parse(g.variant);
      if (rp.length !== x.run || vp.length !== x.variant) bad.push(`${x.id}: ${rp.length}/${x.run} run- en ${vp.length}/${x.variant} variantpunten getekend`);
      if (g.run !== pathOf(x.runPts, g.scale) || g.variant !== pathOf(x.variantPts, g.scale)) bad.push(`${x.id}: getekende lijn wijkt af van de gegevens`);
      // The first drawn point where the lines part: never before the change.
      const sameX = g.scale.padL + (x.sameUntil / g.scale.x1) * g.scale.iw;
      const ry = new Map(rp.map(([px, py]) => [px, py]));
      const part = vp.find(([px, py]) => ry.has(px) && ry.get(px) !== py);
      if (part && part[0] < sameX - 0.1) bad.push(`${x.id}: lijnen uiteen op x=${part[0]} vóór de wijziging (x=${sameX.toFixed(1)})`);
      if (x.state.kind === 'anders' && !part) bad.push(`${x.id}: "anders", maar de getekende lijnen vallen samen`);
    }
    check('review R8c.3 (B6): de getekende lijnen van run en variant zijn de punten van de gegevens; ze lopen niet uiteen vóór de wijziging', bad.length === 0 && drawn.length === trend.length, bad.slice(0, 3).join('; ') || `${drawn.length} grafieken, MAP ${map.run}/${map.variant} punten getekend`);
    // Review R8c.3 B4: the axis ends at the run's end; after the variant's end the cursor gives no value for it.
    const mapChart = p.locator('[data-testid="whatif-chart-map"]');
    const axisEnd = (await mapChart.locator('svg[data-scale] > text').evaluateAll((els) => els.map((e) => e.textContent))).at(-1);
    const sc = drawn.find((d) => d.id === 'map').scale;
    await mapChart.scrollIntoViewIfNeeded();
    const hoverAt = async (t) => {
      const box = await mapChart.locator('svg[data-scale]').boundingBox();
      await p.mouse.move(box.x + sc.padL + (t / sc.x1) * sc.iw, box.y + sc.padT + sc.ih / 2);
      await p.waitForTimeout(50);
      return (await mapChart.locator('.tooltip').innerText()).replace(/\s+/g, ' ');
    };
    const lastVar = map.variantPts.at(-1);
    const px = (sc.x1 - sc.x0) / sc.iw;
    const atEnd = await hoverAt(lastVar[0] - 2 * px);
    const after = await hoverAt(lastVar[0] + 3 * px);
    await p.mouse.move(0, 0);
    check('review R8c.3 (B4): de as eindigt bij het einde van je run; na het einde van de variant geeft de cursor voor haar geen waarde', axisEnd === sum.run.status.replace(/^.* op /, '') && /Variant: \d+ \(gemeten 10:[0-3]0\)/.test(atEnd) && /Variant: geen waarde: lijn geëindigd om 10:40/.test(after) && /Je run: \d+ \(gemeten /.test(after), `as tot ${axisEnd} (run: ${sum.run.status}); op het einde: ${atEnd}; erna: ${after}`);
    check('ronde 8c.3 (N6, N11): de variant stopt op haar einde (10:40), de tabel heeft elk tijdstip van beide lijnen', /De variant eindigt om 10:40: overleden/.test(head) && map.variant < map.run && rows >= map.run, `MAP: run ${map.run} punten, variant ${map.variant}, tabel ${rows} rijen`);
  }
  const headline = await p.locator('[data-testid="whatif-headline"]').innerText();
  await panel.getByRole('button', { name: 'Wat is wat als?' }).click();
  const explain = await p.locator('[data-testid="whatif-explain"]').innerText();
  check('ronde 8c.2 (H11): andere afloop, de uitleg, geen score en geen nieuwe run; trainingssimulatie blijft', /^In het model een andere afloop/.test(headline) && /dezelfde seconden/.test(explain) && /kansuitkomst/.test(explain) && /niet verder dan je eigen run/.test(explain) && (await p.evaluate(() => window.dsim.last())).label === runLabel && /trainingssimulatie/i.test(await p.locator('body').innerText()) && !/veilig/i.test(await panel.innerText()), headline);
  // A second variant (another dose of adrenaline) replaces the first: nothing of the first remains (lesson 15).
  const bolus = sc.actions.findIndex((x) => x.action.type === 'drug_bolus');
  await p.locator('[data-testid="whatif-action"]').selectOption(String(bolus));
  await panel.getByLabel('Andere dosis').check();
  await p.locator('[data-testid="whatif-dose"]').fill('0,005');
  await p.locator('[data-testid="whatif-go"]').click();
  await p.waitForFunction(() => /Andere dosis/.test(document.querySelector('[data-testid="whatif-change"]')?.textContent ?? ''), null, { timeout: 15000 });
  const sum2 = await p.evaluate(() => window.dsim.whatIf());
  const change2 = await p.locator('[data-testid="whatif-change"]').innerText();
  check('ronde 8c.2 (H9, H10): een tweede variant vervangt de eerste; de getoonde status is die van de tweede', (await p.locator('[data-testid="whatif-result"]').count()) === 1 && /0,005/.test(change2) && !/Weglaten/.test(change2) && (await cell('variant', 'status')) === `${sum2.variant.status}${sum2.variant.arrest ? ' (circulatiestilstand: modelwaarden zonder circulatie)' : ''}` && (await cell('variant', 'hr')) === arr(sum2.variant, sum2.variant.hr), `${change2} · ${sum2.variant.status}`);
  // Tegenlezing T5: a refused change after a result leaves no result under the new choice.
  await panel.getByLabel('Naar een andere tijd').check();
  await p.locator('[data-testid="whatif-time"]').fill('999:00');
  await p.locator('[data-testid="whatif-go"]').click();
  await p.locator('[data-testid="whatif-error"]').waitFor({ timeout: 5000 });
  check('ronde 8c.2 (T5): na een weigering staat er geen uitkomst van een eerdere keuze meer', (await p.locator('[data-testid="whatif-result"]').count()) === 0 && (await p.evaluate(() => window.dsim.whatIf())) === null);
  check('ronde 8c.3 (N12): na een weigering staan er geen grafieken meer', (await p.locator('[data-testid="whatif-charts"]').count()) === 0 && (await p.evaluate(() => window.dsim.whatIfTrend())) === null);
  // Review R8c B5: input that cannot be read clears a valid result as well (a time, an empty dose, a dose that is no number).
  const gone = async () => (await p.locator('[data-testid="whatif-result"]').count()) === 0 && (await p.evaluate(() => window.dsim.whatIf())) === null && (await p.locator('[data-testid="whatif-error"]').count()) === 1;
  const valid = async () => {
    await p.locator('[data-testid="whatif-action"]').selectOption('0');
    await panel.getByLabel('Weglaten').check();
    await p.locator('[data-testid="whatif-go"]').click();
    await p.locator('[data-testid="whatif-result"]').waitFor({ timeout: 15000 });
  };
  const b5 = [];
  await valid();
  await panel.getByLabel('Naar een andere tijd').check();
  await p.locator('[data-testid="whatif-time"]').fill('1:99');
  await p.locator('[data-testid="whatif-go"]').click();
  b5.push(await gone());
  for (const d of ['', 'abc']) {
    await valid();
    await p.locator('[data-testid="whatif-action"]').selectOption(String(bolus));
    await panel.getByLabel('Andere dosis').check();
    await p.locator('[data-testid="whatif-dose"]').fill(d);
    await p.locator('[data-testid="whatif-go"]').click();
    b5.push(await gone());
  }
  check('review R8c (B5): na een geldige uitkomst verdwijnt die bij 1:99, een lege en een niet-numerieke dosis', b5.every(Boolean), b5.join(','));
  // Review R8c B6: compressions from 1:00 to 20:00; the variant ends at 10:40.
  const cpr = sc.actions.findIndex((x) => x.action.type === 'cpr');
  await p.locator('[data-testid="whatif-action"]').selectOption(String(cpr));
  await panel.getByLabel('Naar een andere tijd').check();
  await p.locator('[data-testid="whatif-time"]').fill('20:00');
  await p.locator('[data-testid="whatif-go"]').click();
  await p.locator('[data-testid="whatif-result"]').waitFor({ timeout: 15000 });
  const moved = (await p.locator('[data-testid="whatif-flag"]').allInnerTexts()).find((x) => /gepland om/.test(x)) ?? '';
  const ownResult = await p.locator('[data-testid="whatif-change-result"]').innerText();
  check('tegenlezing R8c (T2): wat de gewijzigde handeling zelf gaf, staat erbij (hier: niet uitgevoerd)', /^Je gewijzigde handeling gaf in de variant: niet uitgevoerd\. In je run: /.test(ownResult), ownResult);
  check('review R8c (B6): de verplaatste handeling die niet aan bod kwam, staat op 20:00 met het einde van de variant (10:40)', /^20:00 · /.test(moved) && /gepland om 20:00/.test(moved) && /eindigde al om 10:40/.test(moved), moved);
  // Review R8c B7: a shock is chosen from the energies the IC screen offers.
  const shockAt = sc.actions.findIndex((x) => x.action.type === 'defibrillate');
  {
    await p.locator('[data-testid="whatif-action"]').selectOption(String(shockAt));
    await panel.getByLabel('Andere dosis').check();
    const opts = (await p.locator('[data-testid="whatif-shock"] option').allInnerTexts()).slice(1);
    const want = (await p.evaluate(() => window.dsim.shockEnergies())).filter((j) => j !== sc.actions[shockAt].action.joules).map((j) => `${j} J`);
    check('review R8c (B7): bij een schok kiest het paneel uit de standen van het IC-scherm, zonder vrij getal', shockAt >= 0 && want.length === 2 && opts.join('|') === want.join('|') && (await p.locator('[data-testid="whatif-dose"]').count()) === 0, opts.join('|'));
  }
}

// Review R8c B1: a rewound attempt has its own review; the parent's note stays with the parent.
{
  const endAt = async (secs) => {
    await p.evaluate((x) => window.dsim.runner().runFor(x - window.dsim.runner().t), secs);
    await p.getByRole('button', { name: 'Beëindigen', exact: true }).click();
    await p.getByRole('button', { name: 'Beëindigen en naar debrief' }).click();
    await p.waitForTimeout(300);
  };
  await p.goto(file + '#/ic');
  await p.evaluate(() => window.dsim.start('V1', 0));
  await p.goto(file + '#/ic/V1');
  await p.waitForTimeout(300);
  await p.getByRole('dialog', { name: 'Overdracht' }).getByRole('button', { name: 'Naar bed' }).click();
  await p.getByRole('button', { name: 'Simulatie pauzeren' }).click();
  await endAt(10);
  const parentLabel = (await p.evaluate(() => window.dsim.last())).label;
  await p.goto(file + '#/review/laatste');
  await p.waitForTimeout(300);
  await p.getByLabel('Algemene opmerking').fill('alleen ouderrun');
  await p.goto(file + '#/debrief');
  await p.waitForTimeout(300);
  await p.getByLabel('Of naar een tijd (m:ss)').fill('0:05');
  await p.locator('[data-testid="rewind-time-go"]').click();
  await p.locator('[data-testid="rewound-label"]').waitFor({ timeout: 10000 });
  await endAt(10);
  const child = await p.evaluate(() => window.dsim.last());
  await p.goto(file + '#/review/laatste');
  await p.waitForTimeout(300);
  const childNote = await p.getByLabel('Algemene opmerking').inputValue();
  await p.getByLabel('Algemene opmerking').fill('alleen kindrun');
  await p.waitForTimeout(100);
  const stored = await p.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('dsim.r1a.review.V1.')).map((k) => ({ k, v: JSON.parse(localStorage.getItem(k)) })));
  const mine = stored.filter((x) => x.v.general === 'alleen ouderrun');
  const theirs = stored.filter((x) => x.v.general === 'alleen kindrun');
  check('review R8c (B1): de teruggezette poging begint met een lege beoordeling; ouder en kind elk een eigen sleutel en label', child.runlog.outcome_hash === child.runlog.teruggezet?.outcome_hash && childNote === '' && mine.length === 1 && theirs.length === 1 && mine[0].k !== theirs[0].k && mine[0].v.run_label === parentLabel && theirs[0].v.run_label === child.label, `${mine.map((x) => x.k)} | ${theirs.map((x) => x.k)}`);
}

{
  // IC round 15.1 (docs/rondes/ronde-15.md, D15): the shift. One clock outside the task screens: the ICU goes on while
  // the learner is in the MDO; what arises on the ICU enters the queue. Checks pause the clock and step it with the
  // test hook (lesson 19), never by waiting for a number of frames (lesson 30). Own context.
  const dctx = await b.newContext({ viewport: { width: 1366, height: 768 } });
  const q = await dctx.newPage();
  q.setDefaultTimeout(8000);
  q.on('pageerror', (e) => errors.push(e.message));
  q.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const st = () => q.evaluate(() => window.dsim.dienst.state());
  try {
    await q.goto(file + '#/ic');
    await q.locator('[data-testid="naar-dienst"]').click();
    await q.locator('[data-testid="dienst-start"]').click();
    const ho = q.getByRole('dialog', { name: 'Overdracht van de dienst' });
    const agenda = await ho.locator('[data-testid="dienst-agenda"]').innerText();
    const verslagNoot = (await ho.locator('[data-testid="dienst-verslag-noot"]').innerText()).trim();
    await q.waitForTimeout(1200);
    const s0 = await st();
    check('15.1 dienst: de overdracht noemt de IC-patiënt en het MDO om 10:50; de klok staat stil tot je aan het werk gaat', /^Om 10:50 MDO-bespreking: /.test(agenda) && (await ho.locator('[data-testid="handover"]').count()) === 1 && s0.stap === 0 && s0.stil.join() === 'overdracht' && verslagNoot.length > 0, `${agenda} | stap ${s0.stap} | ${s0.stil} | ${verslagNoot}`);
    await ho.getByRole('button', { name: 'Aan het werk' }).click();
    // The clock runs outside the screens: in the MDO view (the ICU screen is closed) the patient goes on.
    await q.locator('[data-testid="taak-mdo"]').click();
    const a0 = await st();
    await q.waitForTimeout(2500);
    const a1 = await st();
    check('15.1 dienst: "MDO gepland om 10:50" staat bij de wachtrij zolang het MDO nog niet begon (tegenlezing T7)', a1.mdo.status === 'gepland' && (await q.locator('[data-testid="mdo-gepland"]').innerText()) === 'MDO gepland om 10:50.');
    check('15.1 dienst: met het MDO in beeld loopt de klok door, en de IC loopt mee (één klok)', a1.stap > a0.stap && a1.icT === a1.stap && a1.focus === 'mdo' && a1.stil.length === 0, `${a0.stap} → ${a1.stap}, IC ${a1.icT}`);
    await q.locator('[data-testid="dienst-pauze"]').click();
    await q.locator('[data-testid="taak-ic"]').click();
    const k = await st();
    await q.evaluate((n) => window.dsim.dienst.stappen(n), 300 - k.stap);
    await q.waitForTimeout(250);
    const items300 = await q.locator('[data-testid="wachtrij-item"]').allInnerTexts();
    check('15.1 dienst: om 10:50 staat "MDO begint" in de wachtrij met kloktijd en een knop naar het MDO', items300.some((x) => /^10:50 · MDO · MDO begint: /.test(x) && x.includes('Naar het MDO')), items300.join(' | '));
    await q.locator('[data-testid="wachtrij-item"][data-soort="mdo_begin"] button').click();
    await q.locator('[data-testid="dienst-mdo"]').waitFor();
    await q.evaluate(() => window.dsim.dienst.stappen(100));
    await q.waitForTimeout(250);
    const s4 = await st();
    const qItems = await q.locator('[data-testid="wachtrij-item"][data-soort="alarm"]').allInnerTexts();
    const fromState = s4.wachtrij.filter((x) => x.taak === 'ic' && !x.inBeeld && x.gezien === null);
    check('15.1 dienst: in het MDO verschijnt het SpO2-alarm van de IC in de wachtrij; de IC is 100 s verder', s4.focus === 'mdo' && s4.icT === 400 && s4.stap === 400 && qItems.some((x) => /· IC · Alarm \(hoog\): SpO2 kritisch laag/.test(x)) && fromState.length >= 1 && fromState.every((x) => x.stap > 300), qItems.join(' | '));
    const alarm = fromState.find((x) => x.soort === 'alarm');
    await q.locator('[data-testid="wachtrij-item"][data-soort="alarm"] button').first().click();
    await q.locator('.alarmbar').waitFor();
    const bar = await q.locator('.alarmbar').innerText();
    const active = await q.evaluate(() => window.dsim.dienst.activeAlarms());
    const s5 = await st();
    check('15.1 dienst: de knop bij het alarm opent de IC met dat alarm op de monitor; de IC-items zijn dan gezien', s5.focus === 'ic' && active.includes(alarm?.alarm) && /SpO2 kritisch laag/.test(bar) && s5.wachtrij.filter((x) => x.taak === 'ic').every((x) => x.gezien !== null) && (await q.locator('[data-testid="wachtrij-item"][data-soort="alarm"]').count()) === 0, `${bar.replace(/\n/g, ' ')} | ${active}`);
    await q.locator('[data-testid="taak-mdo"]').click();
    await q.getByRole('radio', { name: /Primaire correctie/ }).click();
    await q.locator('[data-testid="taak-ic"]').click();
    await q.locator('[data-testid="taak-mdo"]').click();
    const kept = await q.getByRole('radio', { name: /Primaire correctie/ }).getAttribute('aria-checked');
    // Round 18A A9: a rationale the panel cannot follow is not put forward (no "recorded next second", no decision).
    await q.locator('[data-testid="mdo-waarom"]').fill('aanval klepring gewicht');
    await q.locator('[data-testid="mdo-voorleggen"]').click();
    const nietTeVolgen = await q.locator('[data-testid="mdo-niet-te-volgen"]').innerText().catch(() => '');
    const s18 = await st();
    check('18A A9 dienst: een te korte onderbouwing legt het panel niet voor; geen besluit, de reden in beeld', /^Het panel kan je onderbouwing niet volgen: de onderbouwing is te kort/.test(nietTeVolgen) && /De dienstklok loopt door/.test(nietTeVolgen) && s18.mdo.status === 'open' && !s18.mdo.besluit && (await q.getByText('Je voorstel wordt vastgelegd in de volgende seconde van de klok.').count()) === 0, `${nietTeVolgen.slice(0, 80)} | ${s18.mdo.status}`);
    await q.locator('[data-testid="mdo-waarom"]').fill('Twee aanvallen ondanks propranolol; anatomie en gewicht wegen mee.');
    await q.locator('[data-testid="mdo-voorleggen"]').click();
    await q.evaluate(() => window.dsim.dienst.stappen(1));
    await q.waitForTimeout(250);
    const s6 = await st();
    const status = await q.locator('[data-testid="mdo-status"]').innerText();
    check('15.1 dienst: je keuze blijft staan als je even naar de IC gaat; voorleggen legt het besluit vast met zijn stap', kept === 'true' && s6.mdo.status === 'besloten' && s6.mdo.besluit?.keuze === 'correctie' && s6.mdo.besluit?.stap === 400 && status === 'Voorgelegd om 10:51.', `${kept} | ${JSON.stringify(s6.mdo.besluit)} | ${status}`);
    // Tegenlezing T1: in de dienst kan het team niet aan bed bijeenkomen (besluit 1a); de knop is er niet, de reden wel.
    await q.locator('[data-testid="taak-ic"]').click();
    const acties = q.getByRole('navigation', { name: 'Acties' });
    await acties.getByRole('button', { name: 'Procedures en besluiten' }).click();
    const proc = q.getByRole('dialog', { name: 'Procedures en besluiten' });
    const geenBed = await proc.locator('[data-testid="mdo-bed-niet-in-dienst"]').count();
    const bijeen = await proc.getByRole('button', { name: /Team bijeenroepen/ }).count();
    check('15.1 dienst: geen MDO aan bed in de dienst: geen knop "Team bijeenroepen", wel de reden (tegenlezing T1)', geenBed === 1 && bijeen === 0, `${geenBed} / ${bijeen}`);
    await proc.getByRole('button', { name: 'Sluiten' }).click();
    // Tegenlezing T2: het belvenster op de IC zet de hele dienst stil, met de echte klok (niet de testhaak).
    await acties.getByRole('button', { name: 'Collega bellen' }).click();
    await q.getByRole('dialog', { name: 'Collega bellen (SBAR)' }).waitFor();
    await q.locator('[data-testid="dienst-pauze"]').click();
    const b0 = await st();
    await q.waitForTimeout(1600);
    const b1 = await st();
    await q.locator('[data-testid="dienst-pauze"]').click();
    check('15.1 dienst: met het belvenster open staat de hele dienst stil, ook na de pauze (tegenlezing T2)', b0.stil.includes('bellen') && !b0.stil.includes('pauze') && b1.stap === b0.stap && b1.icT === b0.icT, `${b0.stap} → ${b1.stap} | ${b0.stil}`);
    await q.getByRole('dialog', { name: 'Collega bellen (SBAR)' }).getByRole('button', { name: 'Sluiten' }).click();
    // Tegenlezing T3: de urimeter op het scherm na een heel uur (11:00, stap 900) weg van de IC.
    await q.locator('[data-testid="taak-mdo"]').click();
    const u0 = await st();
    await q.evaluate((n) => window.dsim.dienst.stappen(n), 1000 - u0.stap);
    await q.locator('[data-testid="taak-ic"]').click();
    await q.getByRole('tab', { name: /^Overzicht/ }).click();
    const urTekst = await q.locator('.drain-col', { hasText: 'Urine dit uur' }).locator('.vval').innerText();
    const u1 = await st();
    const shown = Number(urTekst.replace(/[^0-9,.-]/g, '').replace(',', '.'));
    check('15.1 dienst: de urimeter na een uur weg toont de urine sinds 11:00 uit de runner (tegenlezing T3)', u1.stap === 1000 && u1.uur.cum > 0 && Math.abs(shown - (u1.urineCum - u1.uur.cum)) < 1 && shown > 0, `${urTekst} | ${u1.urineCum} - ${u1.uur.cum}`);
    // Fable T4: een handeling op de IC via het scherm gaat door de dienst (dienstlog, replay), niet buiten haar om.
    await acties.getByRole('button', { name: 'Onderzoek', exact: true }).click();
    const ond = q.getByRole('dialog', { name: 'Onderzoek aanvragen' });
    await ond.getByRole('checkbox', { name: 'ECG (12 afleidingen)' }).check();
    await ond.getByRole('button', { name: /^Aanvragen/ }).click();
    const h0 = await st();
    await q.evaluate(() => window.dsim.dienst.stappen(1));
    const h1 = await st();
    const regel = h1.log.regels.at(-1);
    check('15.1 dienst: een IC-handeling op het scherm staat in de dienstlog met haar stap (Fable T4)', regel?.soort === 'handeling' && regel.taak === 'ic' && regel.actie?.type === 'lab_request' && regel.stap === h0.stap, JSON.stringify(regel));
    // Fable: buiten het dienstscherm staat de klok stil met die reden, niet zonder reden.
    await q.goto(file + '#/ic');
    await q.locator('[data-testid="naar-dienst"]').waitFor();
    const w0 = await st();
    await q.goto(file + '#/dienst/D1');
    await q.locator('[data-testid="dienst-balk"]').waitFor();
    const w1 = await st();
    check('15.1 dienst: buiten het dienstscherm staat de dienst stil met die reden; terug loopt hij weer (Fable)', w0.stil.includes('buiten het dienstscherm') && !w1.stil.includes('buiten het dienstscherm') && w1.stap === w0.stap, `${w0.stil} → ${w1.stil}`);
    const label = await q.locator('[data-testid="dienst-balk"]').innerText();
    check('15.1 dienst: trainingsbalk en de zin over wat nog niet gemodelleerd is staan in beeld', (await q.getByText('Trainingssimulatie, niet voor klinisch gebruik').first().isVisible()) && label.includes('In deze dienst heeft het MDO geen deadline') && !label.includes('nog geen gevolg'));
    await q.locator('[data-testid="dienst-einde"]').click();
    await q.locator('[data-testid="dienst-einde-ja"]').click();
    await q.locator('[data-testid="dienst-overzicht"]').waitFor();
    const s7 = await st();
    const rows = await q.locator('[data-testid="dienst-tijdlijn"] tbody tr').evaluateAll((trs) => trs.map((tr) => ({ stap: Number(tr.getAttribute('data-stap')), bron: tr.getAttribute('data-bron'), klok: tr.children[0]?.textContent, taak: tr.children[1]?.textContent })));
    const same = rows.length === s7.overzicht.length && rows.every((r, i) => r.stap === s7.overzicht[i].stap && r.bron === s7.overzicht[i].bron && r.klok === s7.overzicht[i].klok);
    check('15.1 dienst: het overzicht toont beide taken op één tijdlijn, met dezelfde stappen als de dienstlog', s7.status === 'afgelopen' && same && rows.some((r) => r.taak === 'IC') && rows.some((r) => r.taak === 'MDO') && rows.at(-1)?.bron === 'einde' && rows.find((r) => r.bron === 'besluit')?.stap === 400, `${rows.length} rijen`);
    await q.locator('[data-testid="dienst-debrief"]').click();
    await q.locator('[data-testid="dienst-noot"]').waitFor();
    const noot = await q.locator('[data-testid="dienst-noot"]').innerText();
    const lastRun = await q.evaluate(() => window.dsim.last());
    check('15.1 dienst: de IC-debrief zegt dat de run in de dienst is gespeeld; het IC-runlog is gewoon het runlog', /Gespeeld in de dienst D1/.test(noot) && lastRun.runlog.end_step === s7.log.eind_stap && lastRun.label.includes('dienst D1'), `${noot} | ${lastRun.label}`);
    // Review R15.1 B1, B3, B7: another run in between, then back to the ended shift.
    await q.goto(file + '#/ic');
    await q.locator('details.ref-runs summary').first().click();
    await q.getByRole('button', { name: 'Voorbeeldrun goed' }).first().click();
    await q.waitForFunction(() => window.dsim.last() && !window.dsim.last().label.includes('dienst D1'));
    const tussen = await q.evaluate(() => window.dsim.last());
    await q.goto(file + '#/dienst/D1');
    await q.locator('[data-testid="dienst-overzicht"]').waitFor();
    const knoppen = await q.locator('[data-testid="wachtrij"] button').count();
    check('15.1 review B7: na het einde biedt de wachtrij geen knoppen die niets doen', knoppen === 0, `${knoppen} knoppen`);
    const gezienVoor = JSON.stringify((await st()).wachtrij.map((x) => x.gezien));
    await q.locator('[data-testid="taak-mdo"]').click();
    await q.locator('[data-testid="dienst-mdo"]').waitFor();
    const panel = await q.locator('.mdo-panel').count();
    const s8 = await st();
    check('15.1 review B3: na het einde is het MDO met de paneltekst terug te lezen; de dienstlog en "gezien" veranderen niet', panel === 1 && JSON.stringify(s8.wachtrij.map((x) => x.gezien)) === gezienVoor && s8.log.regels.length === s7.log.regels.length, `${panel} | ${s8.log.regels.length}/${s7.log.regels.length}`);
    await q.locator('[data-testid="taak-overzicht"]').click();
    await q.locator('[data-testid="dienst-debrief"]').click();
    await q.locator('[data-testid="dienst-noot"]').waitFor();
    const terug = await q.evaluate(() => window.dsim.last());
    check('15.1 review B1: de debriefknop van de dienst opent de dienstrun, ook na een andere run ertussen', !tussen.label.includes('dienst D1') && terug.label === lastRun.label && terug.runlog.end_step === s7.log.eind_stap, `${tussen.label} → ${terug.label}`);
  } catch (e) {
    check('15.1 dienst: het blok liep zonder fout', false, String(e).slice(0, 300));
  }
  await dctx.close();

  // IC round 15.2a (docs/rondes/ronde-15.md, T15): urgency, deadline and consequence; the phone. D2: stay in the MDO,
  // the SpO2 alarm is phoned through by the nurse; pick up, hang up, go to the ICU; let the ED's call ring out; the
  // panel decides without you. The clock is paused and stepped with the test hook (lessons 19 and 30).
  const tctx = await b.newContext({ viewport: { width: 1366, height: 768 } });
  const r = await tctx.newPage();
  r.setDefaultTimeout(8000);
  r.on('pageerror', (e) => errors.push(e.message));
  r.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const rs = () => r.evaluate(() => window.dsim.dienst.state());
  const stap = async (tot) => { const k = await rs(); await r.evaluate((n) => window.dsim.dienst.stappen(n), tot - k.stap); await r.waitForTimeout(250); return rs(); };
  try {
    await r.goto(file + '#/ic');
    await r.locator('[data-testid="naar-dienst-D2"]').click();
    const startLabel = await r.locator('.dienst-start').innerText();
    await r.locator('[data-testid="dienst-start"]').click();
    const ho = r.getByRole('dialog', { name: 'Overdracht van de dienst' });
    const agenda = await ho.locator('[data-testid="dienst-agenda"]').innerText();
    check('15.2 dienst: de overdracht van D2 noemt het MDO om 10:50 en dat het panel om 11:00 besluit, met of zonder jou', /^Om 10:50 MDO-bespreking: .*Om 11:00 besluit het panel, met of zonder jou\./.test(agenda) && !startLabel.includes('nog geen gevolg'), agenda);
    await ho.getByRole('button', { name: 'Aan het werk' }).click();
    await r.locator('[data-testid="dienst-pauze"]').click();
    await stap(300);
    await r.locator('[data-testid="wachtrij-item"][data-soort="mdo_begin"] [data-testid="wachtrij-knop"]').click();
    await r.locator('[data-testid="dienst-mdo"]').waitFor();
    const m0 = await rs();
    const s1 = await stap(421);
    const esc = s1.wachtrij.find((x) => x.soort === 'telefoon' && x.bron !== null);
    const alarm = s1.wachtrij.find((x) => x.id === esc?.bron);
    const telItems = await r.locator('[data-testid="wachtrij-item"][data-soort="telefoon"]').allInnerTexts();
    check('15.2 dienst: in het MDO escaleert het SpO2-alarm tot een telefoontje van bed 1, nieuw in de wachtrij met een knop om op te nemen', m0.focus === 'mdo' && alarm?.soort === 'alarm' && esc.stap === alarm.deadline && s1.nieuw.includes(esc.id) && telItems.some((x) => /^10:52 · Telefoon · Verpleegkundige bed 1 belt: SpO2 kritisch laag, al 1 minuut/.test(x) && x.includes('Opnemen')), telItems.join(' | '));
    await r.locator(`[data-testid="wachtrij-item"][data-item="${esc.id}"] [data-testid="wachtrij-knop"]`).click();
    await r.locator('[data-testid="dienst-telefoon"]').waitFor();
    const s2 = await rs();
    const vraag = await r.locator('[data-testid="telefoon-vraag"]').innerText();
    check('15.2 dienst: opnemen zet je aan de lijn met de verpleegkundige; het item is opgepakt op die stap', s2.focus === 'telefoon' && s2.lijn === esc.telefoon && s2.wachtrij.find((x) => x.id === esc.id)?.opgepakt === s2.stap && /SpO2 kritisch laag/.test(vraag), `${s2.focus} ${s2.lijn}`);
    await r.locator('[data-testid="telefoon-ophangen"]').click();
    const s3 = await rs();
    check('15.2 dienst: ophangen vóór het einde van het gesprek: afgebroken (daarna naar bed 1, dus geen achterwacht)', s3.telefoon.find((g) => g.id === esc.telefoon)?.status === 'afgebroken' && s3.lijn === null);
    await r.locator('[data-testid="taak-ic"]').click();
    await r.locator('.alarmbar').waitFor();
    const s4 = await stap(571);
    const seh = s4.wachtrij.find((x) => x.telefoon === 'seh');
    const sehGevolg = s4.wachtrij.find((x) => x.soort === 'gevolg' && x.bron === seh?.id);
    const gevolgItems = await r.locator('[data-testid="wachtrij-item"][data-soort="gevolg"]').allInnerTexts();
    check('15.2 dienst: de SEH gaat over tot haar deadline; daarna het gevolg als item in de wachtrij', s4.focus === 'ic' && s4.telefoon.find((g) => g.id === 'seh')?.status === 'niet opgenomen' && sehGevolg?.stap === seh?.deadline && gevolgItems.some((x) => /· Gevolg · De SEH kreeg geen gehoor en belt de achterwacht\./.test(x)), gevolgItems.join(' | '));
    const s5 = await stap(901);
    await r.locator('[data-testid="taak-mdo"]').click();
    await r.locator('[data-testid="mdo-waarom-niet"]').waitFor();
    const waaromNiet = await r.locator('[data-testid="mdo-waarom-niet"]').innerText();
    const voorleggen = await r.locator('[data-testid="mdo-voorleggen"]').isDisabled();
    check('15.2 dienst: na de deadline besloot het panel zonder jou; voorleggen kan niet meer en de knop zegt waarom', s5.mdo.status === 'besloten zonder jou' && s5.mdo.zonderJou?.stap === 900 && voorleggen && /zonder jou besloten/.test(waaromNiet), waaromNiet);
    const label = await r.locator('[data-testid="dienst-label"]').innerText();
    check('15.2 dienst: de eerlijke zin staat in beeld (de verpleegkundige handelt niet zelf, de achterwacht komt niet aan bed); "nog geen gevolg" is weg', /De verpleegkundige handelt niet zelf en de achterwacht komt niet aan bed\./.test(label) && !label.includes('nog geen gevolg') && (await r.getByText('Trainingssimulatie, niet voor klinisch gebruik').first().isVisible()), label);
    await r.locator('[data-testid="dienst-einde"]').click();
    await r.locator('[data-testid="dienst-einde-ja"]').click();
    await r.locator('[data-testid="dienst-overzicht"]').waitFor();
    const s6 = await rs();
    const rows = await r.locator('[data-testid="dienst-tijdlijn"] tbody tr').evaluateAll((trs) => trs.map((tr) => ({ stap: Number(tr.getAttribute('data-stap')), bron: tr.getAttribute('data-bron'), item: tr.getAttribute('data-item'), wat: tr.children[2]?.textContent, deadline: tr.children[4]?.textContent, telaat: tr.children[6]?.textContent, gevolg: tr.children[7]?.textContent })));
    const rij = (id) => rows.find((x) => x.item === String(id));
    const same = rows.length === s6.overzicht.length && rows.every((x, i) => x.stap === s6.overzicht[i].stap && x.bron === s6.overzicht[i].bron);
    check('15.2 dienst: het overzicht toont beide gevolgen, "besloten zonder jou" en "geen deadline in dit model", met de stappen van de dienstlog', same
      && /Verpleegkundige bed 1 belt/.test(rij(alarm.id)?.gevolg ?? '') && /De SEH kreeg geen gehoor/.test(rij(seh.id)?.gevolg ?? '')
      && rows.some((x) => x.bron === 'besluit' && /besloot zonder jou/.test(x.wat ?? '')) && rows.some((x) => x.bron === 'wachtrij' && x.deadline === 'geen deadline in dit model' && x.telaat === ''),
      JSON.stringify([rij(alarm.id), rij(seh.id)]));
  } catch (e) {
    check('15.2 dienst: het blok liep zonder fout', false, String(e).slice(0, 300));
  }
  await tctx.close();

  // Review R18 (issue #122) B5: a rationale the panel could not follow, then the deadline passes without leaving the
  // MDO. Before the deadline only the rejection shows (a new attempt is possible); after it only the reason that
  // putting a proposal is over. Own context; the clock is paused and stepped with the test hook.
  const r18ctx = await b.newContext({ viewport: { width: 1366, height: 768 } });
  const r18 = await r18ctx.newPage();
  r18.setDefaultTimeout(8000);
  r18.on('pageerror', (e) => errors.push(e.message));
  r18.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  try {
    const st = () => r18.evaluate(() => window.dsim.dienst.state());
    const naar = async (tot) => { const k = await st(); await r18.evaluate((n) => window.dsim.dienst.stappen(n), tot - k.stap); await r18.waitForTimeout(250); return st(); };
    await r18.goto(file + '#/ic');
    await r18.locator('[data-testid="naar-dienst-D2"]').click();
    await r18.locator('[data-testid="dienst-start"]').click();
    await r18.locator('[data-testid="dienst-aan-het-werk"]').click();
    await r18.locator('[data-testid="dienst-pauze"]').click();
    await naar(300);
    await r18.locator('[data-testid="wachtrij-item"][data-soort="mdo_begin"] [data-testid="wachtrij-knop"]').click();
    await r18.locator('[data-testid="dienst-mdo"]').waitFor();
    await r18.locator('[data-testid="dienst-mdo"] .mdo-options [role="radio"]').first().click();
    await r18.locator('[data-testid="mdo-waarom"]').fill('aanval klepring gewicht');
    await r18.locator('[data-testid="mdo-voorleggen"]').click();
    const afwijzing = r18.locator('[data-testid="mdo-niet-te-volgen"]');
    const waarom = r18.locator('[data-testid="mdo-waarom-niet"]');
    await afwijzing.waitFor();
    const voor = { afwijzing: await afwijzing.count(), waarom: await waarom.count(), tekst: await afwijzing.innerText() };
    check('R18 B5 dienst D2: vóór de deadline staat alleen de afwijzing, met de vraag om een nieuwe onderbouwing', voor.afwijzing === 1 && voor.waarom === 0 && /Schrijf een nieuwe onderbouwing/.test(voor.tekst), JSON.stringify(voor));
    const na = await naar(901);
    await waarom.waitFor();
    const daarna = { afwijzing: await afwijzing.count(), waarom: await waarom.count(), tekst: await waarom.innerText(), knop: await r18.locator('[data-testid="mdo-voorleggen"]').isDisabled(), paneel: await r18.locator('[data-testid="dienst-mdo"] .mdo-you').innerText() };
    check('R18 B5 dienst D2: na de deadline, zonder weg te gaan, staat alleen de reden dat voorleggen niet meer kan; niets vraagt nog om een nieuwe onderbouwing',
      na.mdo.status === 'besloten zonder jou' && na.focus === 'mdo' && daarna.afwijzing === 0 && daarna.waarom === 1 && daarna.knop && /zonder jouw voorstel besloten; voorleggen kan niet meer/.test(daarna.tekst) && !/nieuwe onderbouwing/.test(daarna.paneel),
      JSON.stringify({ status: na.mdo.status, focus: na.focus, ...daarna, paneel: undefined }));
  } catch (e) {
    check('R18 B5 dienst D2: het blok liep zonder fout', false, String(e).slice(0, 300));
  }
  await r18ctx.close();

  // Review R15.2a (issue #113): B1, every ringing call can be picked up on the screen, also behind more than four new
  // items; B4, nothing rings during the handover. Own context; the clock is paused and stepped with the test hook.
  const vctx = await b.newContext({ viewport: { width: 1366, height: 768 } });
  const v = await vctx.newPage();
  v.setDefaultTimeout(8000);
  v.on('pageerror', (e) => errors.push(e.message));
  v.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  const vs = () => v.evaluate(() => window.dsim.dienst.state());
  const vstap = async (tot) => { const k = await vs(); await v.evaluate((n) => window.dsim.dienst.stappen(n), tot - k.stap); await v.waitForTimeout(250); return vs(); };
  const knopVan = (id) => v.locator(`[data-testid="wachtrij-item"][data-item="${id}"] [data-testid="wachtrij-knop"]`);
  try {
    await v.goto(file + '#/ic');
    await v.locator('[data-testid="naar-dienst-D2"]').click();
    await v.locator('[data-testid="dienst-start"]').click();
    await v.locator('[data-testid="dienst-aan-het-werk"]').click();
    await v.locator('[data-testid="dienst-pauze"]').click();
    await vstap(300);
    await v.locator('[data-testid="taak-mdo"]').click();
    const w = await vstap(1327);
    const afd = w.wachtrij.find((x) => x.telefoon === 'afdeling');
    const plek = w.nieuw.length - w.nieuw.indexOf(afd?.id);
    const regels = await v.locator('[data-testid="wachtrij-item"]').count();
    const meer = await v.locator('[data-testid="wachtrij"]').innerText();
    await knopVan(afd.id).click();
    const w1 = await vs();
    check('review R15.2a B1: op 1327 is de afdeling, ouder dan de laatste vier items, op te nemen met haar knop in de wachtrij', plek > 4 && w1.lijn === 'afdeling' && w1.focus === 'telefoon' && meer.includes(`en ${w.nieuw.length - regels} eerder`), `plek ${plek} van achteren, ${regels} regels, lijn ${w1.lijn}`);

    // Five calls at once, all from 10 s; the first gives up after 5 s.
    await v.goto(file + '#/ic');
    const seh = w.log.preset.telefoons.find((t) => t.id === 'seh');
    const vijf = [1, 2, 3, 4, 5].map((n) => ({ ...seh, id: `seh-${n}`, begin_s: 10, deadline_s: n === 1 ? 5 : 90 }));
    await v.evaluate((t) => window.dsim.dienst.start('D2', { telefoons: t }), vijf);
    await v.goto(file + '#/dienst/D2');
    await v.locator('[data-testid="dienst-aan-het-werk"]').click();
    await v.locator('[data-testid="dienst-pauze"]').click();
    const f0 = await vstap(10);
    const knoppen = await v.locator('[data-testid="wachtrij-item"][data-soort="telefoon"] [data-testid="wachtrij-knop"]').count();
    await v.locator('[data-testid="wachtrij-item"][data-soort="telefoon"] [data-testid="wachtrij-knop"]').first().click();
    const f1 = await vs();
    check('review R15.2a B1: vijf oproepen tegelijk geven vijf knoppen; de oudste is als eerste op te nemen', f0.stap === 10 && f0.telefoon.filter((g) => g.status === 'gaat over').length === 5 && knoppen === 5 && f1.lijn === 'seh-1', `${knoppen} knoppen, lijn ${f1.lijn}`);

    await v.goto(file + '#/ic');
    await v.evaluate((t) => window.dsim.dienst.start('D2', { telefoons: t }), [{ ...seh, begin_s: 0 }]);
    await v.goto(file + '#/dienst/D2');
    await v.locator('[data-testid="dienst-aan-het-werk"]').waitFor();
    const o0 = await vs();
    const rinkelt = await v.locator('[data-testid="taak-telefoon"]').count();
    await v.locator('[data-testid="dienst-aan-het-werk"]').click();
    await v.locator('[data-testid="dienst-pauze"]').click();
    const o1 = await vs();
    const oproep = o1.wachtrij.filter((x) => x.telefoon === 'seh');
    check('review R15.2a B4: een oproep op stap 0 gaat niet over tijdens de overdracht; na "Aan het werk" één keer, op stap 0 met deadline 90', o0.telefoon[0].status === 'gepland' && o0.wachtrij.length === 0 && rinkelt === 0 && o1.telefoon[0].status === 'gaat over' && oproep.length === 1 && oproep[0].stap === 0 && oproep[0].deadline === 90, `${o0.telefoon[0].status} | ${rinkelt} | ${JSON.stringify(oproep)}`);
  } catch (e) {
    check('review R15.2a: het blok liep zonder fout', false, String(e).slice(0, 300));
  }
  await vctx.close();
}

// Review R8c.3 B1, B3, B4 (tegenlezing T3, T4): a short run (V8, skin exam at 0:05, ended at 0:45), the exam left out.
{
  await p.goto(file + '#/ic');
  await p.evaluate(() => window.dsim.start('V8', 0));
  await p.goto(file + '#/ic/V8');
  await p.waitForTimeout(300);
  await p.getByRole('dialog', { name: 'Overdracht' }).getByRole('button', { name: 'Naar bed' }).click();
  await p.getByRole('button', { name: 'Simulatie pauzeren' }).click();
  await p.evaluate(() => { const r = window.dsim.runner(); r.runFor(5 - r.t); r.act({ type: 'exam', part: 'huid' }); r.runFor(45 - r.t); });
  await p.getByRole('button', { name: 'Beëindigen', exact: true }).click();
  await p.getByRole('button', { name: 'Beëindigen en naar debrief' }).click();
  await p.waitForTimeout(400);
  await p.locator('[data-testid="whatif-action"]').selectOption('0');
  await p.locator('[data-testid="whatif"]').getByLabel('Weglaten').check();
  await p.locator('[data-testid="whatif-go"]').click();
  await p.locator('[data-testid="whatif-result"]').waitFor({ timeout: 15000 });
  const cellsOf = async (side) => Promise.all(['hr', 'map', 'sao2'].map(async (k) => (await p.locator(`[data-testid="whatif-${side}-${k}"]`).innerText()).trim()));
  const runCells = await cellsOf('run');
  const varCells = await cellsOf('variant');
  check('review R8c.3 (B1): korte run tot 0:45 in stilstand; beide kolommen tonen "– (stilstand)"', [...runCells, ...varCells].every((x) => x === '– (stilstand)'), `run ${runCells.join(', ')}; variant ${varCells.join(', ')}`);
  const mapChart = p.locator('[data-testid="whatif-chart-map"]');
  const axisEnd = (await mapChart.locator('svg[data-scale] > text').evaluateAll((els) => els.map((e) => e.textContent))).at(-1);
  const g = await mapChart.evaluate((el) => ({ scale: JSON.parse(el.querySelector('svg[data-scale]').getAttribute('data-scale')), run: el.querySelector('path[data-series="run"]').getAttribute('d'), variant: el.querySelector('path[data-series="variant"]').getAttribute('d') }));
  const pts = (d) => [...d.matchAll(/[ML]([-\d.]+) ([-\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
  const x5 = (g.scale.padL + (5 / g.scale.x1) * g.scale.iw).toFixed(1);
  const rp = pts(g.run);
  const vp = pts(g.variant);
  const at5 = (ps) => ps.find(([x]) => x.toFixed(1) === x5);
  const before = (ps) => JSON.stringify(ps.filter(([x]) => x <= Number(x5)));
  check('review R8c.3 (B3, B4): de as eindigt op 0:45; beide lijnen hebben een getekend punt op 0:05 en zijn tot daar gelijk; beide eindigen op 0:45', axisEnd === '0:45' && g.scale.x1 === 45 && at5(rp) !== undefined && before(rp) === before(vp) && rp.at(-1)[0] === vp.at(-1)[0] && Math.abs(rp.at(-1)[0] - (g.scale.padL + g.scale.iw)) < 0.11, `as tot ${axisEnd}; punt op 0:05 run ${JSON.stringify(at5(rp))} variant ${JSON.stringify(at5(vp))}; laatste x ${rp.at(-1)?.[0]}/${vp.at(-1)?.[0]}`);
}
{
  // UI round U4 (proposal B, docs/ui/README.md §2, docs/rondes/ronde-U4.md): the debrief as one readable column with
  // a table of contents; "In het kort" on top, the decision moments straight after; every word as on main (e5ffe7a).
  const ORDER = ['d-kort', 'd-momenten', 'd-werkwijze', 'd-tijdlijn', 'd-gebeurd', 'd-opdrachten', 'd-interpretaties', 'd-overleg', 'd-mdo', 'd-patient', 'd-terugzetten', 'd-watals', 'd-aanwijzingen', 'd-leerpunten', 'd-beperkingen', 'd-achtergrond', 'd-replay'];
  const dctx = await b.newContext({ viewport: { width: 1366, height: 768 } });
  const dp = await dctx.newPage();
  dp.setDefaultTimeout(8000);
  dp.on('pageerror', (e) => errors.push(e.message));
  const layout = () => dp.evaluate(() => {
    const col = document.querySelector('main.debrief');
    const nav = document.querySelector('nav[aria-label="Inhoud van de debrief"]');
    const secs = col ? [...col.querySelectorAll('section[id^="d-"]:not(:empty)')] : [];
    const links = nav ? [...nav.querySelectorAll('[data-target]')] : [];
    const r = (e) => e.getBoundingClientRect();
    return {
      nav: nav ? r(nav).width : null,
      ids: secs.map((s) => s.id),
      toc: links.map((l) => l.getAttribute('data-target')),
      lefts: [...new Set(secs.map((s) => Math.round(r(s).left)))],
      widest: Math.max(0, ...secs.map((s) => r(s).width)),
      over: Math.max(document.documentElement.scrollWidth - window.innerWidth, col ? col.scrollWidth - col.clientWidth : 0),
      navRight: nav ? r(nav).right : 0,
      colLeft: col ? r(col).left : 0,
    };
  });
  try {
    await dp.goto(file + '#/ic');
    await dp.locator('details.ref-runs summary').first().click();
    await dp.getByRole('button', { name: 'Voorbeeldrun goed' }).first().click();
    await dp.waitForSelector('main.debrief .outcome');
    const l0 = await layout();
    check('U4.1: inhoudsopgave links, ≤ 240 px, één link per onderdeel in de volgorde van de pagina', l0.nav !== null && l0.nav <= 240 && l0.ids.length >= 12 && l0.toc.join() === l0.ids.join() && l0.navRight <= l0.colLeft + 1, `nav ${l0.nav} px; ${l0.ids.join(',')} / ${l0.toc.join(',')}`);
    const inOrder = l0.ids.every((x) => ORDER.includes(x)) && l0.ids.map((x) => ORDER.indexOf(x)).every((v, i, a) => i === 0 || v > a[i - 1]);
    check('U4.5: volgorde: in het kort, beslismomenten, werkwijze, tijdlijn … naslag en replay onderaan', inOrder && l0.ids[0] === 'd-kort' && l0.ids[1] === 'd-momenten' && l0.ids.at(-1) === 'd-replay', l0.ids.join(','));
    check('U4.3: één kolom: alle onderdelen met dezelfde linkerkant, hooguit 960 px breed', l0.lefts.length === 1 && l0.widest <= 960, `linkerkanten ${l0.lefts.join(',')}; breedste ${Math.round(l0.widest)} px`);
    const kort = await dp.evaluate(() => {
      const col = document.querySelector('main.debrief');
      const fs = (s) => parseFloat(getComputedStyle(document.querySelector(s)).fontSize);
      const li = document.querySelector('#d-kort .personal li');
      const k = document.querySelector('#d-kort');
      const lr = li?.getBoundingClientRect(); const cr = col.getBoundingClientRect();
      return { top: col.scrollTop, outcome: fs('#d-kort .outcome strong'), score: fs('#d-kort .score-total strong'), liIn: !!lr && lr.height > 0 && lr.top >= cr.top && lr.bottom <= cr.bottom && li.checkVisibility({ visibilityProperty: true, opacityProperty: true }), hasBeloop: !!k?.querySelector('section[aria-label="Jouw beloop: wat ging goed, wat niet"]') };
    });
    check('U4.4: in het kort: uitkomst groter dan de placeholderscore; het eerste punt van "Jouw beloop" zonder scrollen in beeld', kort.top === 0 && kort.hasBeloop && kort.outcome > kort.score && kort.liIn, JSON.stringify(kort));
    const nav = dp.getByRole('navigation', { name: 'Inhoud van de debrief' });
    const jumpTo = async (id) => {
      await nav.locator(`[data-target="${id}"]`).click();
      await dp.waitForTimeout(400);
      return dp.evaluate((x) => {
        const col = document.querySelector('main.debrief');
        const r = document.getElementById(x).getBoundingClientRect(); const c = col.getBoundingClientRect();
        return { dy: Math.round(r.top - c.top), inView: r.top >= c.top - 1 && r.top < c.bottom, cur: document.querySelector('nav[aria-label="Inhoud van de debrief"] [aria-current]')?.getAttribute('data-target') ?? null, focus: document.activeElement?.id ?? document.activeElement?.tagName };
      }, id);
    };
    const mid = await jumpTo('d-tijdlijn');
    const last = await jumpTo('d-replay');
    await dp.evaluate(() => { const col = document.querySelector('main.debrief'); col.scrollTop = document.querySelector('#d-werkwijze').offsetTop - col.offsetTop; });
    await dp.waitForTimeout(400);
    const cur2 = await dp.evaluate(() => document.querySelector('nav[aria-label="Inhoud van de debrief"] [aria-current]')?.getAttribute('data-target') ?? null);
    check('U4.2: een link brengt het onderdeel bovenaan in beeld (het laatste: in beeld), markeert die link en geeft het onderdeel de focus; scrollen verplaatst de markering mee', Math.abs(mid.dy) <= 2 && mid.cur === 'd-tijdlijn' && mid.focus === 'd-tijdlijn' && last.inView && last.cur === 'd-replay' && last.focus === 'd-replay' && cur2 === 'd-werkwijze', `${JSON.stringify(mid)} / ${JSON.stringify(last)} → ${cur2}`);
    // Tegenlezing T3: on a low screen the table of contents scrolls itself; the marked link stays in view.
    await dp.setViewportSize({ width: 1024, height: 600 });
    await dp.evaluate(() => { const col = document.querySelector('main.debrief'); col.scrollTop = col.scrollHeight; });
    await dp.waitForTimeout(400);
    const low = await dp.evaluate(() => {
      const n = document.querySelector('nav[aria-label="Inhoud van de debrief"]'); const a = n.querySelector('[aria-current]');
      const r = a?.getBoundingClientRect(); const b = n.getBoundingClientRect();
      return { cur: a?.getAttribute('data-target') ?? null, inView: !!r && r.top >= b.top - 1 && r.bottom <= b.bottom + 1 };
    });
    check('U4.2 (T3): bij 1024×600 onderaan de kolom staat de gemarkeerde link in beeld in de inhoudsopgave', low.cur === 'd-replay' && low.inView, JSON.stringify(low));
    await dp.setViewportSize({ width: 1366, height: 768 });
    // An own (short) run also has Terugzetten and Wat als; they get a link too.
    await dp.goto(file + '#/ic');
    await dp.evaluate(() => window.dsim.start('V1', 0));
    await dp.goto(file + '#/ic/V1');
    await dp.getByRole('dialog', { name: 'Overdracht' }).getByRole('button', { name: 'Naar bed' }).click();
    await dp.getByRole('button', { name: 'Simulatie pauzeren' }).click();
    await dp.evaluate(() => { const r = window.dsim.runner(); r.act({ type: 'exam', part: 'huid' }); r.runFor(30); });
    await dp.getByRole('button', { name: 'Beëindigen', exact: true }).click();
    await dp.getByRole('button', { name: 'Beëindigen en naar debrief' }).click();
    await dp.waitForSelector('main.debrief .outcome');
    const l1 = await layout();
    check('U4.1: een eigen run: ook Terugzetten en Wat als staan in de inhoudsopgave, op hun plek', l1.toc.join() === l1.ids.join() && l1.ids.includes('d-terugzetten') && l1.ids.includes('d-watals') && l1.ids.map((x) => ORDER.indexOf(x)).every((v, i, a) => v >= 0 && (i === 0 || v > a[i - 1])), l1.ids.join(','));
    await dp.setViewportSize({ width: 1024, height: 768 });
    await dp.waitForTimeout(300);
    const l2 = await layout();
    check('U4.7: 1024 px: inhoudsopgave en kolom naast elkaar, geen horizontale overloop', l2.nav !== null && l2.navRight <= l2.colLeft + 1 && l2.over <= 0 && l2.lefts.length === 1, `overloop ${l2.over}; nav tot ${Math.round(l2.navRight)}, kolom vanaf ${Math.round(l2.colLeft)}`);
    // U4.6: every word of every example run's debrief as on main; no panel closed.
    const ref = JSON.parse(readFileSync(U4_REF, 'utf8'));
    await dp.setViewportSize({ width: 1366, height: 768 });
    const now = await debriefTexts(dp);
    const diff = [];
    // IC 17.3a (beslispunt 5a) changes the course of K6 (own escape rate, K6 0.9.0), fixed beforehand by case: its texts
    // may differ from the reference, but every part must still be there.
    const CHANGED_BY_IC_17_3 = (run) => run.includes('· K6 ·');
    for (const [run, parts] of Object.entries(ref)) for (const [k, v] of Object.entries(parts)) if (now[run]?.[k] !== v && !(CHANGED_BY_IC_17_3(run) && typeof now[run]?.[k] === 'string')) diff.push(`${run} / ${k}`);
    // IC 17.1 added one panel after the reference was written on main: it is content of 17.1, not layout. It must be in
    // every run; every other part must still match the reference word for word.
    const ADDED_BY_IC = ['Aanwijzingen in de overdracht'];
    for (const [run, parts] of Object.entries(now)) for (const k of Object.keys(parts)) if (!(k in (ref[run] ?? {})) && !ADDED_BY_IC.includes(k)) diff.push(`nieuw: ${run} / ${k}`);
    for (const [run, parts] of Object.entries(now)) for (const k of ADDED_BY_IC) if (!parts[k]) diff.push(`ontbreekt: ${run} / ${k}`);
    const closed = await dp.evaluate(() => document.querySelectorAll('main.debrief details:not([open]) section.panel, main.debrief section.panel[hidden]').length);
    check('U4.6: debrieftekst van alle 22 voorbeeldruns woord voor woord gelijk aan main; geen paneel dicht', Object.keys(ref).length === 22 && Object.keys(now).length === 22 && diff.length === 0 && closed === 0, `${diff.length} verschillen${diff.length ? ': ' + diff.slice(0, 3).join(' | ') : ''}; dicht ${closed}`);
  } catch (e) {
    check('U4: de controles van de debrief liepen door', false, e.message.split('\n')[0]);
  }
  await dctx.close();
}
check('geen fouten in de console', errors.length === 0, errors.slice(0, 3).join(' | '));
await b.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} end-to-end checks geslaagd`);
process.exit(failed.length ? 1 : 0);
