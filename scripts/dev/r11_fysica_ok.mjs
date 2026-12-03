// Ronde 11.1 (N8): rekentijd van de fysica per beeld in het OK-scherm van de build, in het duurste geval: de naaldpunt
// glijdt over het kussen terwijl het pincet schuift en drukt. Meet `sim.update` zelf (niet het tekenen), per beeld.
// Headless Chromium met softwarerendering. Gebruik:
//   PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node scripts/dev/r11_fysica_ok.mjs [pad/naar/build.html] [--rondes=3]
import { chromium } from 'playwright';
const args = process.argv.slice(2);
const rounds = Number(args.find((a) => a.startsWith('--rondes='))?.split('=')[1] ?? 3);
const path = args.find((a) => !a.startsWith('--')) ?? new URL('../../dist/dienstsimulator.html', import.meta.url).pathname;
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const all = [];
const perStep = [];
for (let k = 0; k < rounds; k++) {
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  await p.goto('file://' + (path.startsWith('/') ? path : process.cwd() + '/' + path) + '#/ok');
  await p.getByRole('radio', { name: /T1/ }).click();
  await p.getByText(/Ruisvloermeting/).waitFor({ state: 'detached', timeout: 40000 });
  // Time every call of the physics of a frame.
  await p.evaluate(() => {
    const s = window.dsimOk.sim();
    const orig = s.update.bind(s);
    window.__ms = [];
    window.__steps = [];
    s.update = (...a) => { const n = s.stepsTaken; const t = performance.now(); orig(...a); window.__ms.push(performance.now() - t); window.__steps.push(s.stepsTaken - n); };
  });
  const hasForceps = await p.evaluate(() => !!window.dsimOk.forceps());
  // The tip flat on the pad (theta 200°: too flat to bite, so it slides), about 0,4 mm in; the forceps beside it, 1 mm in.
  const pose = (c, theta) => p.evaluate(([c, t]) => window.dsimOk.pose(c, t), [c, theta]);
  const fpose = (q) => p.evaluate((q) => window.dsimOk.forcepsPose(q), q);
  await p.evaluate(() => { window.__ms.length = 0; window.__steps.length = 0; });
  const n = 90;
  for (let i = 0; i <= n; i++) {
    const x = -6 + (12 * i) / n;
    await pose([x, 1.0, 4.2], 200);
    if (hasForceps) await fpose([x - 4, -1, 6]);
    await p.waitForTimeout(33);
  }
  const r = await p.evaluate(() => ({ ms: window.__ms, steps: window.__steps, phase: window.dsimOk.sim().phase, f: window.dsimOk.sim().forcepsForce, load: window.dsimOk.sim().force }));
  r.ms.slice(5).forEach((m, i) => { const n = r.steps[i + 5]; if (n > 0) perStep.push(m / n); });
  all.push(...r.ms.slice(5));
  console.log(`ronde ${k + 1}: ${r.ms.length} beelden, stappen per beeld ${Math.min(...r.steps)}–${Math.max(...r.steps)}, fase ${r.phase}, pincet ${hasForceps ? r.f.toFixed(2) + ' N' : 'geen'}, belasting ${r.load.tissue.toFixed(2)} N (${r.load.kind})`);
  await p.close();
}
all.sort((a, c) => a - c);
const q = (f) => all[Math.min(all.length - 1, Math.floor(f * all.length))];
perStep.sort((a, c) => a - c);
const qs = (f) => perStep[Math.min(perStep.length - 1, Math.floor(f * perStep.length))];
console.log(`fysica per stap: gemiddeld ${(perStep.reduce((a, c) => a + c, 0) / perStep.length).toFixed(2)} ms, p95 ${qs(0.95).toFixed(2)}; een beeld van 60 Hz is 2 stappen: p95 ongeveer ${(2 * qs(0.95)).toFixed(2)} ms`);
console.log(`fysica per beeld (zoals gemeten, met de stappen van dit trage beeld): gemiddeld ${(all.reduce((a, c) => a + c, 0) / all.length).toFixed(2)} ms, mediaan ${q(0.5).toFixed(2)}, p95 ${q(0.95).toFixed(2)}, hoogste ${all.at(-1).toFixed(2)} (n = ${all.length})`);
await b.close();
