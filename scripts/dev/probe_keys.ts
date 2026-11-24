// Ronde 3: sleutels per scenario in het onbehandelde beloop (controle op klinische plausibiliteit).
import { ScenarioRunner } from '../../packages/scenario/src';
import { SCENARIOS } from '../../content/index';
const T = Number(process.argv[2] ?? 300);
for (const s of SCENARIOS) {
  const r = new ScenarioRunner(s);
  while (r.status === 'running' && r.t < T) r.step();
  if (r.status !== 'running') { console.log(s.id, 'beëindigd', r.status, r.t); continue; }
  for (const test of s.available_actions.tests) if (test !== 'exam') r.act({ type: 'lab_request', test });
  r.step();
  for (const l of r.labsPending.filter((x) => x.sampledAt >= T - 1)) {
    const k = l.key!;
    console.log(`${s.id} ${l.test}: ${k.truth.join(',')}${k.either.length ? ` | één van ${k.either.map((g) => g.join('/')).join('; ')}` : ''}${k.neutral.length ? ` | verdedigbaar ${k.neutral.join(',')}` : ''} — ${k.basis}`);
  }
}
