// Ronde 11.1 (N8), herzien na review R11.1 (B7): rekentijd van de fysica van één beeld van 60 Hz in het OK-scherm van
// de build, in het duurste geval: de naaldpunt glijdt over het kussen terwijl het pincet schuift en drukt.
//
// Wat een beeld hier is: precies twee fysicastappen (`sim.update(1/60, …)`) plus één uitlezing van de opgeloste maas
// (`sim.kussen.oppervlak`). De gezamenlijke oplossing van het kussen wordt pas bij die eerste uitlezing gerekend; de
// meting van vóór de review stopte na `sim.update` en miste dat deel. Beide tijden staan in de uitvoer: A (alleen
// `sim.update`) en B (met de uitlezing); B is de maat voor N8.
//
// De opstelling is die van de reviewer: T1, de standaardnaald en het pincet; tijdens de ruisvloer staat de naald op
// x = −6, y = 8, z = 4,2 met θ = 260°; daarna 91 beelden van x = −6 naar +6 met de punt 0,4 mm in het weefsel
// (y = −r·sin 260° − 0,4), het pincet op (x − 4, −1, 6). De eerste zes beelden zijn de opwarming en staan apart.
// Elke ronde rijdt twee keer over hetzelfde stuk: koud (elke vlek van het kussen onder de instrumenten is nieuw en
// wordt dan opgelost en bewaard) en warm (de vlekken zijn er al).
// Het script stopt met een foutcode als de naald niet in elk gemeten beeld drukkend glijdt (fase anders dan indrukken,
// geen deuk in de maas onder de punt, of een insteek), als een beeld niet precies twee stappen rekende, of als het
// pincet niet in elk gemeten beeld drukt.
//
// Met --greep (ronde 11.2a, P12): de rekentijd tijdens een greep. Het pincet sluit op de insteekkant van de wond en
// tilt en kantelt de rand in 91 beelden (til 1,5 mm, 40° kantelen, 1,3 mm terug), de naald hangt erboven. Per beeld
// twee stappen; A is alleen `sim.update`, B met één uitlezing van de getekende wond (`sim.tekenpunt`). Het beeld waarin
// het pincet sluit staat apart. Het script stopt met een foutcode als de rand niet wordt gepakt of onderweg glipt.
//
// Met --druk (ronde 10.3a, L25): de rekentijd met een drukkend, bewegend pincet op de snede met tafel, dicht en open (3 mm), in het
// kussen en het dunne atrium. Het pincet zakt eerst boven het weefsel naar zijn plek; het beeld van het eerste contact staat apart. Dan
// 182 beelden van 60 Hz langs en over de wond (5 mm/s), 0,3 tot 1 mm diep; de naald hangt erboven, of drukt 0,2 mm in (dan tekent het scherm naald en pincet samen). Het
// oppervlak wordt opgelost als iets het leest; de tijd per stap is daarom die van het hele beeld (twee stappen en één uitlezing van
// de tekening) gedeeld door twee. Het script stopt met een foutcode als het pincet niet in elk beeld drukt.
//
// Headless Chromium met softwarerendering; het tekenen zelf is hier niet gemeten. Gebruik:
//   PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node scripts/dev/r11_fysica_ok.mjs [pad/naar/build.html] [--rondes=5] [--greep] [--druk]
import { chromium } from 'playwright';

const args = process.argv.slice(2);
const rounds = Number(args.find((a) => a.startsWith('--rondes='))?.split('=')[1] ?? 5);
const path = args.find((a) => !a.startsWith('--')) ?? new URL('../../dist/dienstsimulator.html', import.meta.url).pathname;
const WARM = 6;
const FRAMES = 91;
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const GREEP = args.includes('--greep');
const quant = (list, f) => [...list].sort((x, y) => x - y)[Math.min(list.length - 1, Math.floor(f * list.length))];
const fmt = (v) => v.toFixed(2).replace('.', ',');
const all = { koud: { A: [], B: [] }, warm: { A: [], B: [] } };
let failed = false;
if (args.includes('--druk')) {
  const alle = [];
  for (const weefsel of ['kussen', 'atrium']) for (const [open, naald] of [[0, false], [3, false], [0, true]]) {
    const st = [];
    const bb = [];
    const eerste = [];
    for (let k = 0; k < rounds; k++) {
      const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
      await p.goto('file://' + (path.startsWith('/') ? path : process.cwd() + '/' + path) + '#/ok');
      await p.getByRole('radio', { name: /T1/ }).click();
      await p.waitForFunction(() => !!window.dsimOk.sim().druk);
      if (weefsel !== 'kussen') await p.getByLabel('Weefsel van het blok').selectOption(weefsel);
      await p.evaluate(() => window.dsimOk.pose([0, 14, -4], 200));
      await p.getByText(/Ruisvloermeting/).waitFor({ state: 'detached', timeout: 60000 });
      const r = await p.evaluate(([gap, naald]) => {
        const s = window.dsimOk.sim();
        const klaar = s.druk.basis.voorbereiden(0);
        const f = (i) => { const a = i / 182; return { p: [-7.5 + 15 * a, -(0.65 + 0.35 * Math.sin(9 * a)), 1 + 4 * Math.cos(5 * a)], yaw: 90, pitch: 90, turn: 0, open: gap }; };
        const r0 = s.p.needleRadius; const hand = naald ? [0, -0.2, -4 + r0] : [0, 14, -4]; const hoek = naald ? 180 : 200; const one = (q) => { const t0 = performance.now(); const n = s.stepsTaken; s.update(1 / 60, hand, hoek, 0, 0, q); s.tekenpunt(0, 3, 'B'); return { b: performance.now() - t0, n: s.stepsTaken - n, drukt: s.druk.drukt }; };
        if (naald) for (let i = 0; i < 30; i++) s.update(1 / 60, [0, 2 - (2.2 * i) / 29, -4 + r0], 180, 0, 0, { ...f(0), p: [-7.5, 2, 5] });
        for (let i = 0; i < 12; i++) one({ ...f(0), p: [f(0).p[0], 0.5, f(0).p[2]] });
        const eerste = one(f(0));
        const uit = [];
        for (let i = 1; i <= 182; i++) uit.push(one(f(i)));
        return { klaar, eerste: eerste.b, uit };
      }, [open, naald]);
      if (!r.uit.every((q) => q.n === 2 && q.drukt)) failed = true;
      st.push(...r.uit.map((q) => q.b / 2));
      bb.push(...r.uit.map((q) => q.b));
      eerste.push(`${fmt(r.eerste)}${r.klaar ? '' : ' (reacties nog niet allemaal klaar)'}`);
      await p.close();
    }
    const g = st.reduce((x, y) => x + y, 0) / st.length;
    alle.push(g);
    console.log(`${weefsel}, pincet ${open ? `${open} mm open` : 'dicht'}${naald ? ', naald 0,2 mm in het weefsel' : ''} (n = ${st.length} beelden): per stap gemiddeld ${fmt(g)} ms (L25: hoogstens 4 ms), mediaan ${fmt(quant(st, 0.5))}, p95 ${fmt(quant(st, 0.95))}, hoogste ${fmt(Math.max(...st))} ms; per beeld met uitlezing gemiddeld ${fmt(bb.reduce((x, y) => x + y, 0) / bb.length)}, p95 ${fmt(quant(bb, 0.95))} ms; het beeld van het eerste contact ${eerste.join(' / ')} ms`);
  }
  await b.close();
  if (failed) console.error('De meting is niet geldig: niet in elk beeld twee stappen met een drukkend pincet.');
  process.exit(failed ? 1 : 0);
}
if (GREEP) {
  const steps = [];
  const B = [];
  const close = [];
  for (let k = 0; k < rounds; k++) {
    const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
    await p.goto('file://' + (path.startsWith('/') ? path : process.cwd() + '/' + path) + '#/ok');
    const tClick = Date.now();
    await p.getByRole('radio', { name: /T1/ }).click();
    await p.waitForFunction(() => !!window.dsimOk.sim().wond);
    const build = Date.now() - tClick;
    await p.evaluate(() => window.dsimOk.pose([0, 12, -4], 200));
    await p.getByText(/Ruisvloermeting/).waitFor({ state: 'detached', timeout: 40000 });
    const r = await p.evaluate(([frames]) => {
      const s = window.dsimOk.sim();
      const park = [0, 12, -4];
      const x = 4;
      const up = (y, z, pitch, open) => ({ p: [x, y, z], yaw: 90, pitch, turn: 0, open });
      const one = (f) => { const t0 = performance.now(); const n = s.stepsTaken; s.update(1 / 60, park, 200, 0, 0, f); return { ms: performance.now() - t0, steps: s.stepsTaken - n }; };
      for (let i = 1; i <= 12; i++) one(up(2 - (2 * i) / 12, -1, 90, 4));
      const closing = one(up(0, -1, 90, 0));
      const held = !!s.greep;
      const a = [];
      const bb = [];
      const stepCount = [];
      for (let i = 1; i <= frames; i++) {
        const f = i / frames;
        const t0 = performance.now();
        const n = s.stepsTaken;
        s.update(1 / 60, park, 200, 0, 0, up(1.5 * f, -1 - 1.3 * f, 90 - 40 * f, 0));
        const t1 = performance.now();
        s.tekenpunt(x, -0.5, 'A');
        const t2 = performance.now();
        a.push(t1 - t0);
        bb.push(t2 - t0);
        stepCount.push(s.stepsTaken - n);
      }
      return { closing: closing.ms, held, a, b: bb, stepCount, greep: s.greep, geglipt: s.geglipt, grepen: s.grepen };
    }, [FRAMES]);
    const ok = r.held && !!r.greep && r.geglipt === 0 && r.stepCount.every((n) => n === 2);
    if (!ok) failed = true;
    steps.push(...r.a.map((v) => v / 2));
    B.push(...r.b);
    close.push(r.closing);
    console.log(`ronde ${k + 1} greep: ${r.held ? 'gepakt' : 'NIET GEPAKT'}, ${r.geglipt ? 'GEGLIPT' : 'niet geglipt'}, ${r.stepCount.every((n) => n === 2) ? '2 stappen per beeld' : 'STAPPEN KLOPPEN NIET'}; eind: hoek ${r.greep ? fmt(r.greep.hoek) : '–'}°, til ${r.greep ? fmt(r.greep.til) : '–'} mm, kracht ${r.greep ? fmt(r.greep.kracht) : '–'} N; het beeld van het sluiten ${fmt(r.closing)} ms; van de klik op T1 tot de taak met de wondmaas er staat ${build} ms`);
    console.log(`  per stap (sim.update / 2, n = ${r.a.length}): gemiddeld ${fmt(r.a.reduce((x, y) => x + y, 0) / r.a.length / 2)}, mediaan ${fmt(quant(r.a, 0.5) / 2)}, p95 ${fmt(quant(r.a, 0.95) / 2)}, hoogste ${fmt(Math.max(...r.a) / 2)} ms | per beeld met uitlezing: mediaan ${fmt(quant(r.b, 0.5))}, p95 ${fmt(quant(r.b, 0.95))}, hoogste ${fmt(Math.max(...r.b))} ms`);
    await p.close();
  }
  console.log(`alle rondes greep (n = ${steps.length} beelden): per stap gemiddeld ${fmt(steps.reduce((x, y) => x + y, 0) / steps.length)} ms (P12: hoogstens 4 ms), p95 ${fmt(quant(steps, 0.95))} ms; per beeld met uitlezing p95 ${fmt(quant(B, 0.95))} ms, hoogste ${fmt(Math.max(...B))} ms; het beeld van het sluiten: ${close.map(fmt).join(' / ')} ms`);
  await b.close();
  if (failed) {
    console.error('De meting is niet geldig: zie de regels met NIET GEPAKT, GEGLIPT of STAPPEN KLOPPEN NIET.');
    process.exit(1);
  }
  process.exit(0);
}
for (let k = 0; k < rounds; k++) {
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  await p.goto('file://' + (path.startsWith('/') ? path : process.cwd() + '/' + path) + '#/ok');
  await p.getByRole('radio', { name: /T1/ }).click();
  // The needle where the slide starts, while the noise floor is measured.
  await p.evaluate(() => window.dsimOk.pose([-6, 8, 4.2], 260));
  await p.getByText(/Ruisvloermeting/).waitFor({ state: 'detached', timeout: 40000 });
  const pass = () => p.evaluate(([frames]) => {
    const s = window.dsimOk.sim();
    const radius = s.p.needleRadius;
    const y = -radius * Math.sin((260 * Math.PI) / 180) - 0.4;
    // Back to the start, above the pad (not measured).
    for (let i = 0; i < 12; i++) s.update(1 / 60, [-6, 8, 4.2], 260, 0, 0, s.forceps ? { ...s.forceps, p: [-10, 2, 6] } : undefined);
    const a = [];
    const bb = [];
    const steps = [];
    const phases = [];
    const pressed = [];
    const dents = [];
    const events0 = s.events.length;
    let slid = 0;
    let last = null;
    for (let i = 0; i < frames; i++) {
      const x = -6 + (12 * i) / (frames - 1);
      const f = s.forceps ? { ...s.forceps, p: [x - 4, -1, 6] } : undefined;
      const n = s.stepsTaken;
      const t0 = performance.now();
      s.update(1 / 60, [x, y, 4.2], 260, 0, 0, f);
      const t1 = performance.now();
      const u = s.kussen.oppervlak(x, 4.2 - radius * Math.cos((260 * Math.PI) / 180));
      const t2 = performance.now();
      a.push(t1 - t0);
      bb.push(t2 - t0);
      steps.push(s.stepsTaken - n);
      phases.push(s.phase);
      pressed.push(s.forcepsForce);
      dents.push(u[1]);
      const tip = s.tip();
      if (last) slid += Math.abs(tip[0] - last[0]);
      last = tip;
    }
    return {
      a, b: bb, steps, phases, pressed, dents, slid, forceps: !!s.forceps, forcepsForce: s.forcepsForce, load: s.force,
      kinds: [...new Set(s.events.slice(events0).map((e) => e.kind))], tipY: s.tip()[1],
    };
  }, [FRAMES]);
  // Twice over the same stretch of the pad: the first time every patch of the pad under the instruments is new (its
  // kernel is solved then and kept), the second time they are there.
  for (const name of ['koud', 'warm']) {
    const r = await pass();
    const twoSteps = r.steps.every((n) => n === 2);
    // Every measured frame (after the warm-up) must be the state the measurement is about (tegenlezing T5): the point
    // presses on the tissue and slides, the mesh under it is dented, and the forceps presses.
    const measured = (list) => list.slice(WARM);
    const notPressing = measured(r.phases).filter((ph) => ph !== 'indrukken').length;
    const notDented = measured(r.dents).filter((y) => !(y < 0)).length;
    const slides = notPressing === 0 && notDented === 0 && !r.kinds.includes('insteek') && r.slid > 11;
    const forcepsIdle = measured(r.pressed).filter((f) => !(f > 0)).length;
    const presses = r.forceps && forcepsIdle === 0;
    if (!twoSteps || !slides || !presses) failed = true;
    const phaseSet = [...new Set(r.phases)];
    const dent = Math.min(...r.dents);
    const A = r.a.slice(WARM);
    const B = r.b.slice(WARM);
    all[name].A.push(...A);
    all[name].B.push(...B);
    console.log(`ronde ${k + 1} ${name}: ${r.a.length} beelden van 2 stappen (${twoSteps ? 'klopt' : 'KLOPT NIET: ' + [...new Set(r.steps)].join('/')}); fase ${phaseSet.join('/')} (gemeten beelden niet in indrukken: ${notPressing}, zonder deuk: ${notDented}), punt ${fmt(r.tipY)} mm, ${fmt(r.slid)} mm gegleden (${slides ? 'glijdt' : 'GLIJDT NIET'}; gebeurtenissen: ${r.kinds.join(', ') || 'geen'}); pincet ${!r.forceps ? 'ONTBREEKT' : forcepsIdle ? 'DRUKT NIET in ' + forcepsIdle + ' beelden' : fmt(r.forcepsForce) + ' N'}; diepste punt van de maas onder de naald ${fmt(dent)} mm`);
    console.log(`  opwarming (eerste ${WARM} beelden): A hoogste ${fmt(Math.max(...r.a.slice(0, WARM)))} ms, B hoogste ${fmt(Math.max(...r.b.slice(0, WARM)))} ms`);
    console.log(`  daarna (n = ${A.length}): A alleen sim.update: mediaan ${fmt(quant(A, 0.5))}, p95 ${fmt(quant(A, 0.95))}, hoogste ${fmt(Math.max(...A))} ms | B met uitlezing van de maas: mediaan ${fmt(quant(B, 0.5))}, p95 ${fmt(quant(B, 0.95))}, hoogste ${fmt(Math.max(...B))} ms`);
  }
  await p.close();
}
for (const name of ['koud', 'warm']) {
  const { A, B } = all[name];
  console.log(`alle rondes ${name}, na de opwarming (n = ${B.length}): A p95 ${fmt(quant(A, 0.95))} ms; B p95 ${fmt(quant(B, 0.95))} ms (N8: hooguit 8 ms), mediaan ${fmt(quant(B, 0.5))}, hoogste ${fmt(Math.max(...B))} ms; beelden boven 8 ms: ${B.filter((v) => v > 8).length}`);
}
await b.close();
if (failed) {
  console.error('De meting is niet geldig: zie de regels met KLOPT NIET, GLIJDT NIET, DRUKT NIET of ONTBREEKT.');
  process.exit(1);
}
