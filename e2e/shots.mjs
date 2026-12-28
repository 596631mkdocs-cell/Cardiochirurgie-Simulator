// Screenshots of each screen at laptop (1366×768) and large (1920×1080) size (§17.6 checklist).
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const file = 'file://' + new URL('../dist/dienstsimulator.html', import.meta.url).pathname;
const out = new URL('../docs/screenshots/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const only = process.argv.slice(2);
// Round 2: an IC run starts with the handover; go to the bed first.
const bed = async (p) => { const h = p.getByRole('dialog', { name: 'Overdracht' }); if (await h.isVisible().catch(() => false)) await h.getByRole('button', { name: 'Naar bed' }).click(); };
const routes = [
  ['home', '#/'],
  ['lab-L1', '#/lab', async (p) => { await p.waitForTimeout(800); await p.locator('#sl-svr').fill('1.5'); await p.waitForTimeout(2500); }],
  ['lab-L3', '#/lab', async (p) => { await p.getByRole('radio', { name: /L3/ }).click(); await p.waitForTimeout(500); await p.locator('#sl-shunt').fill('0.25'); await p.waitForTimeout(2500); }],
  ['ic-list', '#/ic'],
  ['ic-handover', '#/ic/V2', async (p) => { await p.waitForTimeout(800); }],
  ['ic-V1', '#/ic/V1', async (p) => { await bed(p); await p.evaluate(() => window.dsim.fastForward(420)); await p.waitForTimeout(6500); }],
  ['ic-K1', '#/ic/K1', async (p) => { await bed(p); await p.evaluate(() => window.dsim.fastForward(170)); await p.waitForTimeout(6500); }],
  ['ic-V6', '#/ic/V6', async (p) => { await bed(p); await p.evaluate(() => window.dsim.fastForward(200)); await p.waitForTimeout(6500); }],
  // Round 4: one prescribing panel, orders on their way, and a course outside the model.
  ['dlg-voorschrijven', '#/ic/V3', async (p) => { await bed(p); await p.waitForTimeout(1500); await p.getByRole('button', { name: 'Voorschrijven' }).click(); await p.waitForTimeout(400); }],
  ['dlg-voorschrijven-bloed', '#/ic/V7', async (p) => { await bed(p); await p.waitForTimeout(1500); await p.getByRole('button', { name: 'Voorschrijven' }).click(); await p.getByRole('radio', { name: 'Stolling en bloed' }).click(); await p.waitForTimeout(400); }],
  ['ic-opdrachten', '#/ic/V7', async (p) => {
    await bed(p);
    await p.getByRole('button', { name: 'Simulatie pauzeren' }).click();
    await p.evaluate(() => { const r = window.dsim.runner(); r.runFor(60); r.act({ type: 'fluid_bolus', fluid: 'ery', volumeMl: 600, durationS: 900 }); r.act({ type: 'drug_bolus', drug: 'protamine', dose: 0.4 }); r.act({ type: 'drug_bolus', drug: 'fibrinogeen', dose: 50 }); r.runFor(120); });
    await p.waitForTimeout(1500);
  }],
  ['ic-buiten-model', '#/ic/V4', async (p) => {
    await bed(p);
    await p.getByRole('button', { name: 'Simulatie pauzeren' }).click();
    await p.evaluate(() => { const r = window.dsim.runner(); r.runFor(60); r.act({ type: 'infusion_set', drug: 'dobutamine', dose: 50 }); r.runFor(240); });
    await p.waitForTimeout(1500);
  }],
  ['dlg-vent', '#/ic/K1', async (p) => { await bed(p); await p.waitForTimeout(1500); await p.getByRole('button', { name: 'Beademing en zuurstof' }).click(); await p.waitForTimeout(400); }],
  // Round 5: the call dialog with what the colleague hears, the team panel with orders, and the resuscitation roles.
  ['dlg-call', '#/ic/V4', async (p) => {
    await bed(p);
    await p.waitForTimeout(1500);
    await p.getByRole('button', { name: 'Collega bellen' }).click();
    const d = p.getByRole('dialog', { name: 'Collega bellen (SBAR)' });
    await d.getByPlaceholder(/^Wat is er nu aan de hand/).fill('Lage druk sinds een uur: MAP 64, HF 96, saturatie 97 %, CVD 13, PAP 28, drains 40 mL/u');
    await d.getByPlaceholder('Patiënt, ingreep, beloop').fill('Dag 0 na AVR en CABG, lange afklemtijd');
    await d.getByPlaceholder('Wat denk je dat er speelt?').fill('Koude extremiteiten, weinig urine');
    await d.getByPlaceholder(/^Wat vraag je van de ander/).fill('Akkoord met dobutamine? Kun je komen kijken?');
    await p.waitForTimeout(300);
  }],
  ['ic-team', '#/ic/V2', async (p) => {
    await bed(p);
    await p.getByRole('button', { name: 'Simulatie pauzeren' }).click();
    await p.evaluate(() => {
      const r = window.dsim.runner();
      r.runFor(120);
      const d = r.display;
      r.act({ type: 'call', who: 'chirurg', sbar: { s: `MAP ${Math.round(d.map)}, HF ${Math.round(d.hr)}, saturatie ${Math.round(d.spo2)}, CVD ${Math.round(d.cvp)}, PAP ${Math.round(d.pap)}, drains ${Math.round(d.drainMlH)} mL/u`, b: 'Dag 0 na AVR en CABG', a: 'Ik maak me zorgen over de vulling', r: 'Kun je komen kijken?' } });
      r.act({ type: 'infusion_set', drug: 'dobutamine', dose: 2.5 });
      r.act({ type: 'infusion_set', drug: 'milrinon', dose: 0.25 });
      r.act({ type: 'fluid_bolus', fluid: 'ery', volumeMl: 300, durationS: 900 });
      r.act({ type: 'reexploration' });
      r.runFor(60);
    });
    await p.waitForTimeout(1500);
  }],
  ['dlg-ritme-team', '#/ic/V8', async (p) => {
    await bed(p);
    await p.evaluate(() => { const r = window.dsim.runner(); r.act({ type: 'rea_alarm' }); r.runFor(45); r.act({ type: 'cpr', on: true }); r.runFor(90); });
    await p.waitForTimeout(1000);
    await p.getByRole('button', { name: 'Ritme en reanimatie' }).click();
    await p.waitForTimeout(400);
  }],
  ['ic-V8-arrest', '#/ic/V8', async (p) => { await bed(p); await p.evaluate(() => window.dsim.fastForward(70)); await p.waitForTimeout(5000); }],
  ['ic-K6-avblok', '#/ic/K6', async (p) => { await bed(p); await p.evaluate(() => window.dsim.fastForward(80)); await p.waitForTimeout(5000); }],
  // Round 4 own check: DDD below the sinus rate follows the atria (own P wave, then the ventricular spike).
  ['ic-K6-ddd-volgt', '#/ic/K6', async (p) => { await bed(p); await p.evaluate(() => { window.dsim.runner().act({ type: 'pacing_set', mode: 'DDD', rate: 100 }); window.dsim.fastForward(120); }); await p.waitForTimeout(5000); }],
  ['dlg-pacing', '#/ic/K6', async (p) => { await bed(p); await p.waitForTimeout(800); await p.getByRole('button', { name: 'Pacing', exact: true }).click(); await p.waitForTimeout(400); }],
  ['ic-V2-tamponade', '#/ic/V2', async (p) => {
    await bed(p);
    await p.evaluate(() => window.dsim.fastForward(600));
    for (const part of [/^Halsvenen/, /^Auscultatie hart/, /^Drains en wond/]) await p.getByRole('group', { name: 'Lichamelijk onderzoek' }).getByRole('button', { name: part }).click();
    await p.evaluate(() => window.dsim.fastForward(40));
    await p.waitForTimeout(5000);
  }],
  // Round 3: results as data, and the interpretation dialog.
  ['ic-uitslagen', '#/ic/V6', async (p) => {
    await bed(p);
    await p.getByRole('button', { name: 'Simulatie pauzeren' }).click();
    await p.evaluate(() => { const r = window.dsim.runner(); r.runFor(60); r.act({ type: 'lab_request', test: 'cxr' }); r.act({ type: 'lab_request', test: 'ecg' }); r.runFor(905); });
    await p.getByRole('tab', { name: /^Uitslagen/ }).click();
    await p.waitForTimeout(1500);
  }],
  ['dlg-interpretatie-ecg', '#/ic/V5', async (p) => {
    await bed(p);
    await p.getByRole('button', { name: 'Simulatie pauzeren' }).click();
    await p.evaluate(() => { const r = window.dsim.runner(); r.runFor(60); r.act({ type: 'lab_request', test: 'ecg' }); r.runFor(100); });
    await p.getByRole('tab', { name: /^Uitslagen/ }).click();
    await p.getByRole('button', { name: 'Interpretatie vastleggen' }).first().click();
    await p.waitForTimeout(600);
  }],
  ['dlg-interpretatie-cxr', '#/ic/V6', async (p) => {
    await bed(p);
    await p.getByRole('button', { name: 'Simulatie pauzeren' }).click();
    await p.evaluate(() => { const r = window.dsim.runner(); r.runFor(60); r.act({ type: 'lab_request', test: 'cxr' }); r.runFor(905); });
    await p.getByRole('tab', { name: /^Uitslagen/ }).click();
    await p.getByRole('button', { name: 'Interpretatie vastleggen' }).first().click();
    await p.waitForTimeout(600);
  }],
  ['dlg-ritme', '#/ic/V5', async (p) => { await bed(p); await p.evaluate(() => window.dsim.fastForward(60)); await p.waitForTimeout(1500); await p.getByRole('button', { name: 'Ritme en reanimatie' }).click(); await p.waitForTimeout(400); }],
  ['dlg-procedures', '#/ic/V2', async (p) => { await bed(p); await p.waitForTimeout(1500); await p.getByRole('button', { name: 'Procedures en besluiten' }).click(); await p.waitForTimeout(400); }],
  ['mdo', '#/mdo/M4', async (p) => { await p.waitForTimeout(400); }],
  ['ok-T1', '#/ok', async (p) => { await p.getByRole('radio', { name: /T1/ }).click(); await p.waitForTimeout(12000); }],
  // Round 7: one stitch under the loupe, needle dragged sideways in the tissue (load above the blanching threshold).
  // Round 10.3a: the forceps pressing on the cut pad with a table, past the exit (closed) and close to the wound (open).
  ...[['ok-r10-3-druk', [0, -1, 5], true], ['ok-r10-3-rand', [0, -1, 1.6], true], ['ok-r10-3-open', [0, -0.8, 3.5], false]].map(([name, q, dicht]) => [name, '#/ok', async (p) => {
    await p.getByRole('radio', { name: /T1/ }).click();
    await p.getByText(/Ruisvloermeting/).waitFor({ state: 'detached', timeout: 60000 });
    await p.evaluate(() => window.dsimOk.pose([0, 14, -4], 200));
    if (dicht) { await p.keyboard.press('c'); await p.waitForTimeout(900); }
    await p.evaluate((x) => window.dsimOk.forcepsPose(x, 60, 60, 0), q);
    await p.waitForTimeout(700);
  }]),
  ['ok-r7-steek', '#/ok', async (p) => {
    await p.getByRole('radio', { name: /T1/ }).click();
    await p.getByText(/Ruisvloermeting/).waitFor({ state: 'detached', timeout: 40000 });
    await p.getByRole('radio', { name: /Loep/ }).click();
    const pose = (c, t) => p.evaluate(([c, t]) => window.dsimOk.pose(c, t), [c, t]);
    await pose([-4, 6, -2], 190); await p.waitForTimeout(300);
    for (let th = 190; th <= 265; th += 2) { await pose([-4, 1, 0], th); await p.waitForTimeout(120); }
    for (let i = 1; i <= 8; i++) { await pose([-4 + (1.6 * i) / 8, 1, 0], 265); await p.waitForTimeout(120); }
    await p.waitForTimeout(600);
  }],
  // Round 5b: difficulty from the case, the MDO at the bed and its decision, and the MDO in the debrief.
  ['ic-list-complex', '#/ic', async (p) => { await p.getByRole('radiogroup', { name: 'Moeilijkheid van de casus' }).getByRole('radio', { name: /^Complex/ }).click(); await p.waitForTimeout(300); }],
  ['dlg-mdo', '#/ic/V4', async (p) => {
    await bed(p);
    await p.evaluate(() => window.dsim.fastForward(600));
    const d = p.getByRole('dialog', { name: 'Overleg met het team (MDO)' });
    await d.waitFor({ timeout: 5000 });
    await d.getByRole('radio', { name: 'Mechanische ondersteuning: IABP' }).click();
    await d.getByRole('textbox').fill('De output is laag en het lactaat stijgt; ik wil tijdig ondersteunen.');
    await p.waitForTimeout(300);
  }],
  ['dlg-mdo-besluit', '#/ic/V4', async (p) => {
    await bed(p);
    await p.evaluate(() => window.dsim.fastForward(600));
    const d = p.getByRole('dialog', { name: 'Overleg met het team (MDO)' });
    await d.waitFor({ timeout: 5000 });
    await d.getByRole('radio', { name: 'Mechanische ondersteuning: IABP' }).click();
    await d.getByRole('textbox').fill('De output is laag en het lactaat stijgt; ik wil tijdig ondersteunen.');
    await d.getByRole('button', { name: 'Voorleggen aan het team' }).click();
    await p.waitForTimeout(400);
  }],
  ['debrief-mdo', '#/ic', async (p) => {
    const card = p.locator('.scen-card').filter({ hasText: /^V4 ·/ });
    await card.locator('details.ref-runs summary').click();
    await card.getByRole('button', { name: 'Voorbeeldrun goed' }).click();
    await p.waitForTimeout(1500);
    await p.getByText('MDO: besluit met het team').first().scrollIntoViewIfNeeded();
    await p.waitForTimeout(300);
  }],
  // Round 6: the patient choice in the list, what is known of this patient, and which patient it was.
  ['ic-patient', '#/ic', async (p) => {
    await p.evaluate(() => window.dsim.start('V2', 4821));
    await p.goto(p.url().replace(/#.*$/, '#/ic/V2'));
    await bed(p);
    await p.getByRole('button', { name: 'Simulatie pauzeren' }).click();
    await p.getByRole('tab', { name: 'Patiënt' }).click();
    await p.waitForTimeout(800);
  }],
  ['debrief-patient', '#/ic', async (p) => {
    await p.evaluate(() => window.dsim.start('V3', 4821));
    await p.goto(p.url().replace(/#.*$/, '#/ic/V3'));
    await bed(p);
    await p.evaluate(() => window.dsim.fastForward(2400));
    await p.waitForTimeout(800);
    await p.getByRole('button', { name: 'Naar debrief' }).click();
    await p.waitForTimeout(1000);
    await p.locator('.pt-variant').scrollIntoViewIfNeeded();
    await p.waitForTimeout(300);
  }],
  ['debrief', '#/ic', async (p) => { await p.locator('details.ref-runs summary').first().click(); await p.getByRole('button', { name: 'Voorbeeldrun goed' }).first().click(); await p.waitForTimeout(1500); }],
  ['review', '#/review/K1-schadelijk', async (p) => { await p.waitForTimeout(1500); }],
  ['register', '#/register', async (p) => { await p.waitForTimeout(800); }],
  ['ic-V1-herkomst', '#/ic/V1', async (p) => {
    await p.evaluate(() => localStorage.setItem('dsim.r1a.settings', JSON.stringify({ provenance: true })));
    await p.reload();
    await bed(p);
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
      // Monitor tiles: the content (head with label and limits, value, sub line) must fit in the tile.
      for (const t of document.querySelectorAll('.mrow .ntile')) {
        if (t.scrollHeight > t.clientHeight + 1 || t.scrollWidth > t.clientWidth + 1) bad.push(`tegel ${t.querySelector('.ntile-head')?.textContent} ${t.scrollWidth}x${t.scrollHeight} in ${t.clientWidth}x${t.clientHeight}`);
      }
      return { scrollW: doc.scrollWidth, scrollH: doc.scrollHeight, bad: bad.slice(0, 8) };
    });
    await p.screenshot({ path: `${out}${name}-${w}x${h}.png` });
    console.log(name, `${w}x${h}`, 'errors:', errors.length ? errors : 'none', 'overflow:', JSON.stringify(overflow));
    await p.close();
  }
}
await b.close();
