// End-to-end checks per module (§11): drives the static build in a real browser.
// Usage: node e2e/run.mjs   (needs dist/dienstsimulator.html; PLAYWRIGHT_BROWSERS_PATH if browsers live elsewhere)
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

const file = 'file://' + new URL('../dist/dienstsimulator.html', import.meta.url).pathname;
const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`); };

const FLUID = { kristalloid: 'Kristalloïd (gebalanceerd)', colloid: 'Colloïd', ery: 'Erytrocytenconcentraat', ffp: 'Plasma (FFP)', plt: 'Trombocytenconcentraat' };
const DRUG = { noradrenaline: 'Noradrenaline', adrenaline: 'Adrenaline', vasopressine: 'Vasopressine', dobutamine: 'Dobutamine', milrinon: 'Milrinon', nitroglycerine: 'Nitroglycerine', propofol: 'Propofol', midazolam: 'Midazolam', morfine: 'Morfine', fentanyl: 'Fentanyl (bolus)', furosemide: 'Furosemide (bolus)', bicarbonaat: 'Natriumbicarbonaat', adrenaline_bolus: 'Adrenaline (bolus)', amiodaron: 'Amiodaron (bolus)', calcium: 'Calciumchloride (bolus)', metoprolol: 'Metoprolol (bolus)', rocuronium: 'Rocuronium (spierverslapper)', protamine: 'Protamine', tranexaminezuur: 'Tranexaminezuur', fibrinogeen: 'Fibrinogeenconcentraat', pcc: 'Protrombinecomplex (PCC)', ino: 'Stikstofmonoxide (iNO)' };
const TEST = { abg: 'Bloedgas arterieel', vbg: 'Veneus bloedgas (ScvO2)', co: 'Cardiac output', echo: 'Echo (tekstuele bevinding)', cxr: 'Thoraxfoto (tekstuele bevinding)', exam: 'Lichamelijk onderzoek', coag: 'Stolling (PT/INR, APTT, ACT, fibrinogeen, trombocyten)', ecg: '12-afleidingen-ECG (tekstuele beoordeling)' };
const DEVICE = { geen: 'Geen zuurstof', neusbril: 'Neusbril', masker: 'Zuurstofmasker', highflow: 'High-flow neusbril', cpap: 'CPAP / NIV-masker' };
const nl = (x) => String(x).replace('.', ',');
const fio2 = (x) => x.toFixed(2).replace('.', ',');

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
  const vent = async () => { await bar.getByRole('button', { name: /^(Beademing|Ademhaling en zuurstof)$/ }).click(); return p.getByRole('dialog'); };
  switch (a.type) {
    case 'fluid_bolus': {
      await bar.getByRole('button', { name: 'Vocht en bloed' }).click();
      const d = p.getByRole('dialog', { name: 'Vocht en bloed' });
      await d.getByRole('radio', { name: FLUID[a.fluid], exact: true }).click();
      await d.getByLabel('Volume in mL').fill(String(a.volumeMl));
      await d.getByRole('radio', { name: `${a.durationS / 60} min`, exact: true }).click();
      await clickUntilClosed(p, d, ['Toedienen', 'Toch toedienen']);
      return;
    }
    case 'infusion_set':
    case 'drug_bolus': {
      if (a.drug === 'ino') {
        const d = await vent();
        await d.getByRole('radio', { name: `${a.dose} ppm`, exact: true }).click();
        await clickUntilClosed(p, d, ['Instellingen toepassen']);
        return;
      }
      await bar.getByRole('button', { name: 'Medicatie' }).click();
      const d = p.getByRole('dialog', { name: 'Medicatie' });
      const re = new RegExp(`^Nieuwe dosis ${DRUG[a.drug].replace(/[()]/g, '\\$&')} in`);
      await d.getByLabel(re).fill(nl(a.dose));
      const row = d.locator('tr').filter({ has: p.getByLabel(re) });
      for (let i = 0; i < 2; i++) {
        const btn = row.getByRole('button', { name: /^(Instellen|Geven|Toch geven)$/ });
        await btn.click();
        await p.waitForTimeout(60);
        if (await row.getByText(/gegeven|ingesteld|gestopt/).count()) break;
      }
      await d.getByRole('button', { name: 'Klaar' }).click();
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
      const label = await p.evaluate((who) => window.dsim.runner().scenario.available_actions.calls.find((c) => c.id === who).label, a.who);
      await d.getByRole('radio', { name: label }).click();
      await d.getByPlaceholder('Wat is er nu aan de hand?').fill(a.sbar.s);
      await d.getByPlaceholder('Patiënt, ingreep, beloop').fill(a.sbar.b);
      await d.getByPlaceholder('Wat denk je dat er speelt?').fill(a.sbar.a);
      await d.getByPlaceholder('Wat vraag je van de ander?').fill(a.sbar.r);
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
    case 'drain_strip':
    case 'reexploration':
    case 'resternotomy':
    case 'cooling':
    case 'ecmo':
    case 'iabp': {
      await bar.getByRole('button', { name: 'Procedures' }).click();
      const d = p.getByRole('dialog', { name: 'Procedures en ondersteuning' });
      if (a.type === 'drain_strip') await d.getByRole('button', { name: 'Drains controleren en vrijmaken' }).click();
      else if (a.type === 'reexploration') { await d.getByRole('button', { name: 'Re-exploratie op de OK' }).click(); await d.getByRole('button', { name: 'Bevestig re-exploratie op de OK' }).click(); }
      else if (a.type === 'resternotomy') { await d.getByRole('button', { name: 'Resternotomie op de IC' }).click(); await d.getByRole('button', { name: 'Bevestig resternotomie op de IC' }).click(); }
      else if (a.type === 'cooling') { await d.getByRole('radio', { name: `${a.targetC} °C`, exact: true }).click(); await d.getByRole('button', { name: 'Instellen' }).click(); }
      else if (a.type === 'iabp') await d.getByRole('button', { name: a.on ? 'IABP starten' : 'IABP stoppen' }).click();
      else throw new Error('ecmo via UI niet in de scripts');
      await d.getByRole('button', { name: 'Klaar' }).click();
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
check('startmenu: vier niveaus', (await p.getByRole('radiogroup', { name: 'Niveau' }).getByRole('radio').count()) === 4);
await p.getByRole('radio', { name: /^Co-assistent/ }).click();
await p.locator('.module-card').filter({ hasText: /^IC-dienst/ }).click();
await p.waitForTimeout(300);
const coList = await p.locator('.scen-card').count();
check('startmenu: co-assistent ziet alleen de scenario’s van zijn niveau', coList > 0 && coList < 11, `${coList} scenario’s`);
await p.goto(file + '#/');
await p.getByRole('radio', { name: /^AIOS/ }).click();
await p.goto(file + '#/lab');
await p.waitForTimeout(600);
const before = await p.locator('.values').innerText();
await p.locator('#sl-svr').fill('1.6');
await p.waitForTimeout(2500);
check('lab: SVR-schuif verandert de waarden', (await p.locator('.values').innerText()) !== before);

// ICU: every scenario twice (good and harmful) through the real dialogs
const only = process.argv.slice(2);
const scripts = (await p.evaluate(() => window.dsim.scripts())).filter((x) => !only.length || only.includes(x.id));
for (const sc of scripts) {
  await p.goto(file + `#/ic`);
  await p.goto(file + `#/ic/${sc.scenario}`);
  await p.waitForTimeout(300);
  await p.evaluate(() => { window.dsim.runner(); });
  await p.getByRole('button', { name: 'Simulatie pauzeren' }).click();
  if (sc === scripts[0]) {
    await p.getByRole('button', { name: 'Geluid uit' }).click();
    await p.waitForTimeout(1500);
    check('geluid: aanzetten werkt zonder fouten (pulstoon, alarm, beademing)', (await p.getByRole('button', { name: 'Geluid aan' }).getAttribute('aria-pressed')) === 'true' && errors.length === 0);
  }
  // restart cleanly at t = 0
  const t0 = await p.evaluate(() => window.dsim.runner().t);
  if (t0 !== 0) throw new Error('scenario niet op t=0');
  for (const step of sc.actions) {
    await p.evaluate((t) => { const r = window.dsim.runner(); r.runFor(t - r.t); }, step.t);
    await uiAct(p, step.action);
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
  await p.getByRole('button', { name: 'Replay controleren' }).click();
  await p.waitForTimeout(300);
  check(`replay ${sc.id}: identiek in de app`, (await p.getByRole('status').filter({ hasText: 'Replay' }).innerText()).startsWith('Replay identiek'));
}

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

// Demo path
await p.goto(file + '#/');
await p.getByRole('button', { name: /^Demopad van tien minuten/ }).click();
await p.waitForTimeout(400);
check('demopad: stap 1 lab', p.url().endsWith('#/lab') && (await p.getByRole('region', { name: 'Demopad' }).isVisible()));
await p.getByRole('button', { name: 'Volgende stap' }).click();
await p.waitForTimeout(300);
check('demopad: stap 2 scenario V1 op 4×', p.url().endsWith('#/ic/V1') && (await p.getByRole('button', { name: /Snelheid 4 keer/ }).isVisible()));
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

// OK simulator: scene, noise floor, then a target hit through the mouse
await p.goto(file + '#/ok');
await p.waitForTimeout(800);
check('OK: 3D-scène tekent (canvas met WebGL)', await p.evaluate(() => { const c = document.querySelector('canvas.ok-canvas'); return !!c && c.width > 100; }));
check('OK: ruisvloermeting loopt eerst', await p.getByText(/Ruisvloermeting/).isVisible());
await p.getByText(/Ruisvloermeting/).waitFor({ state: 'detached', timeout: 40000 }).catch(() => {});
await p.waitForTimeout(600);
const okText = await p.locator('aside.ok-side').innerText();
const fpsM = okText.match(/(\d+) fps/);
check('OK: na de ruisvloer start de taak; beeldsnelheid gemeten', /0,00 mm/.test(okText) && !!fpsM, fpsM ? `${fpsM[1]} fps (headless, software-WebGL)` : okText.slice(0, 80));

check('geen fouten in de console', errors.length === 0, errors.slice(0, 3).join(' | '));
await b.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} end-to-end checks geslaagd`);
process.exit(failed.length ? 1 : 0);
