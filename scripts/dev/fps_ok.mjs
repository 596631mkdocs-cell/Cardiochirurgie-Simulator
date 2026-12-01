// Ronde 10.1 (L9): beeldsnelheid van de OK tijdens een steek, voor een of meer builds in dezelfde run (om en om), zodat
// twee versies op dezelfde machine te vergelijken zijn. Headless Chromium met softwarerendering, loep aan.
// Gebruik: PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node scripts/dev/fps_ok.mjs [naam=pad/naar/build.html ...] [--rondes=3]
import { chromium } from 'playwright';
const args = process.argv.slice(2);
const rounds = Number(args.find((a) => a.startsWith('--rondes='))?.split('=')[1] ?? 3);
const builds = args.filter((a) => !a.startsWith('--')).map((a) => { const [name, path] = a.includes('=') ? a.split('=') : ['build', a]; return { name, path }; });
if (!builds.length) builds.push({ name: 'build', path: new URL('../../dist/dienstsimulator.html', import.meta.url).pathname });
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const results = Object.fromEntries(builds.map((x) => [x.name, []]));
async function measure(path) {
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  await p.goto('file://' + (path.startsWith('/') ? path : process.cwd() + '/' + path) + '#/ok');
  await p.getByRole('radio', { name: /T1/ }).click();
  await p.getByText(/Ruisvloermeting/).waitFor({ state: 'detached', timeout: 40000 });
  await p.getByRole('radio', { name: /Loep/ }).click();
  const pose = (c, theta) => p.evaluate(([c, t]) => window.dsimOk.pose(c, t), [c, theta]);
  const plan = await p.evaluate(() => window.dsimOk.planPad(2.0));
  await pose([plan.c[0], plan.c[1] + 5, plan.c[2]], plan.phiE - 10);
  await p.waitForTimeout(500);
  await pose(plan.c, plan.phiE - 10);
  // Count frames while the needle goes through the tissue (the same poses at the same wall-clock times for every build).
  await p.evaluate(() => { window.__f = { n: 0, t0: performance.now(), last: performance.now(), worst: 0, on: true }; const tick = (t) => { const f = window.__f; if (!f.on) return; f.n++; f.worst = Math.max(f.worst, t - f.last); f.last = t; requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
  const steps = 60;
  for (let i = 1; i <= steps; i++) { await pose(plan.c, plan.phiE - 10 + (80 * i) / steps); await p.waitForTimeout(120); }
  const r = await p.evaluate(() => { const f = window.__f; f.on = false; return { fps: (f.n * 1000) / (performance.now() - f.t0), min: 1000 / f.worst }; });
  await p.close();
  return r;
}
for (let k = 0; k < rounds; k++) for (const x of builds) results[x.name].push(await measure(x.path));
for (const x of builds) {
  const rs = results[x.name];
  const avg = rs.reduce((a, r) => a + r.fps, 0) / rs.length;
  console.log(`${x.name}: gemiddeld ${avg.toFixed(1)} beelden/s over ${rs.length} metingen (${rs.map((r) => r.fps.toFixed(1)).join(', ')}); laagste ${Math.min(...rs.map((r) => r.min)).toFixed(1)}`);
}
await b.close();
