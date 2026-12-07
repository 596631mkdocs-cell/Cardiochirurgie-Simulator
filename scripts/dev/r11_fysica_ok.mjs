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
// Headless Chromium met softwarerendering; het tekenen zelf is hier niet gemeten. Gebruik:
//   PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node scripts/dev/r11_fysica_ok.mjs [pad/naar/build.html] [--rondes=5]
import { chromium } from 'playwright';

const args = process.argv.slice(2);
const rounds = Number(args.find((a) => a.startsWith('--rondes='))?.split('=')[1] ?? 5);
const path = args.find((a) => !a.startsWith('--')) ?? new URL('../../dist/dienstsimulator.html', import.meta.url).pathname;
const WARM = 6;
const FRAMES = 91;
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const quant = (list, f) => [...list].sort((x, y) => x - y)[Math.min(list.length - 1, Math.floor(f * list.length))];
const fmt = (v) => v.toFixed(2).replace('.', ',');
const all = { koud: { A: [], B: [] }, warm: { A: [], B: [] } };
let failed = false;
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
