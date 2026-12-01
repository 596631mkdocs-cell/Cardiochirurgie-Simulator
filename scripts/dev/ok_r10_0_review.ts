/**
 * Ronde 10.0: de proeven uit Review R10.0 (issue #13: B1–B8) met de invoer van de reviewer en hun getallen. Dezelfde
 * invoer als de tests in apps/web/src/ok/ronde10-review.test.ts. Gebruik: npx vite-node scripts/dev/ok_r10_0_review.ts
 */
import { jawLowest, padBite, type HolderSpec } from '../../apps/web/src/ok/holder';
import { holderSpec, needleSpec, withNeedle, type NeedleId } from '../../apps/web/src/ok/needles';
import { orParams } from '../../apps/web/src/ok/params';
import { OK_MODEL, OrSim, type OrParams, type TaskId, type Vec3 } from '../../apps/web/src/ok/sim';

const F = 1 / 60;
const RATES = [10, 30, 60, 120];
const nl = (x: number, d = 3) => x.toFixed(d).replace('.', ',');

function make(id: NeedleId, at?: number, task: TaskId = 'T1') {
  const spec = needleSpec(id);
  const h0 = holderSpec();
  const holder: HolderSpec = { ...h0, grip: { ...h0.grip, at: at ?? h0.grip.at } };
  const p: OrParams = { ...withNeedle(orParams(), spec), noiseFloorS: 1 };
  const sim = new OrSim(p, task, 4242, { needle: spec, holder });
  return { sim, spec, p, holder, g: { r: p.needleRadius, arc: p.needleArc } };
}
/** Hold a pose still until the noise floor is measured. */
function hold(sim: OrSim, c: Vec3, theta: number, roll = 0) {
  for (let i = 0; i < 80; i++) sim.update(F, c, theta, 0, roll);
}
/** A fixed bite on the pad: from 10 mm above onto the centre, 8° before the entry. */
function bite(id: NeedleId, depth: number, at?: number, start?: number) {
  const m = make(id, at);
  const plan = padBite(m.p, m.sim.marker(0).entry[0], depth);
  const park: Vec3 = [plan.c[0], plan.c[1] + 10, plan.c[2]];
  const from = start ?? plan.phiE - 8;
  hold(m.sim, park, from);
  for (let i = 1; i <= 40; i++) m.sim.update(F, [park[0], park[1] - (10 * i) / 40, park[2]], from);
  return { ...m, plan };
}
/** Turn about a fixed centre from `from` in `n` steps of `step` degrees (the reviewer's rounded start angles). */
function turnSteps(sim: OrSim, c: Vec3, from: number, n: number, step = 0.25) {
  for (let i = 0; i <= n; i++) sim.update(F, c, from + step * i);
}
const jaws = (sim: OrSim, g: { r: number; arc: number }, h: HolderSpec) => (sim.grip ? -jawLowest(sim.pose(), g, sim.grip, h).y : NaN);
const lastNote = (sim: OrSim) => sim.events.filter((e) => e.kind === 'naaldvoerder').at(-1)?.text;

console.log(`# Proeven uit Review R10.0 (model ${OK_MODEL})\n`);

console.log('## B1: 5-0, midden geladen; centrum [0, 0.1, R-3.5], theta 180, roll -30; in 0,1 s naar y = -0,6 en roll +30\n');
for (const hz of RATES) {
  const { sim, p, holder, g } = make('pp5_h13_rond');
  const z = p.needleRadius - 3.5;
  hold(sim, [0, 0.1, z], 180, -30);
  let deepest = -Infinity;
  for (let i = 1; i <= hz / 10; i++) {
    const f = i / (hz / 10);
    sim.update(1 / hz, [0, 0.1 - 0.7 * f, z], 180, 0, -30 + 60 * f);
    deepest = Math.max(deepest, jaws(sim, g, holder));
  }
  console.log(`- ${hz} Hz: kaken diepst ${nl(deepest)} mm, aan het eind ${nl(jaws(sim, g, holder))} mm (grens ${nl(holder.contact, 1)}); fouten ${sim.jawFaults}, begrensde updates ${sim.stopped}, fase "${sim.phase}", gaten ${sim.holes.length}`);
}
{
  const { sim, holder, g } = make('pp5_h13_rond');
  hold(sim, [0, 2, 6], 360);
  console.log(`- start: centrum [0,2,6], theta 360 stilgehouden tijdens de ruisvloer: kaken ${nl(jaws(sim, g, holder))} mm diep, fouten ${sim.jawFaults}, naald op y = ${nl(sim.c[1])}`);
  sim.update(F, [0, 2, 6], 360);
  console.log(`  na één beeld van de taak: kaken ${nl(jaws(sim, g, holder))} mm, fouten ${sim.jawFaults}\n`);
}

console.log('## B2: 7-0, 10 % geladen, hap 1,9 mm; draaien in stappen van 0,25° tot 330,418318°, loslaten, spatie\n');
{
  const { sim, plan } = bite('pp7_d9_rond', 1.9, 0.1, 203.668318);
  console.log(`- insteek ${nl(plan.phiE, 6)}°, uitsteek ${nl(plan.phiX, 6)}°`);
  turnSteps(sim, plan.c, 203.668318, 507);
  console.log(`- vóór loslaten: theta ${nl(sim.theta, 6)}°, fase "${sim.phase}", kaakfouten ${sim.jawFaults}`);
  console.log(`- loslaten: ${sim.release()}; toestand ${sim.reach()}; vrij ${nl(sim.freeLength())} mm`);
  console.log(`- melding: ${lastNote(sim)}`);
  const ok = sim.pullThrough();
  console.log(`- spatie geeft ${ok}; steken ${sim.stitches.length}; niet te pakken ${sim.unreachable}; verdwenen ${sim.buried}\n`);
}

console.log('## B3: 7-0, 10 % geladen, hap 2 mm; draaien in stappen van 0,25° tot 327,500077°, loslaten\n');
for (const proef of ['greep op 5,5 %', 'spatie'] as const) {
  const { sim, plan } = bite('pp7_d9_rond', 2, 0.1, 202.000077);
  turnSteps(sim, plan.c, 202.000077, 502);
  const released = sim.release();
  const reach = sim.reach();
  const free = sim.freeLength();
  if (proef === 'spatie') {
    const ok = sim.pullThrough();
    console.log(`- ${proef}: theta ${nl(sim.theta, 6)}°, losgelaten ${released}, toestand ${reach}, vrij ${nl(free)} mm; spatie ${ok}, niet te pakken ${sim.unreachable}, steken ${sim.stitches.length}`);
  } else {
    const ok = sim.grasp(0.055, 90);
    console.log(`- ${proef}: losgelaten ${released}, toestand ${reach}, vrij ${nl(free)} mm; grasp(0.055, 90) geeft ${ok}`);
  }
}
console.log('');

console.log('## B4: 7-0, theta 180, centrum [0, y, R-3.5]; y van +1 naar -1,2 en terug op 1000 Hz, dan dezelfde prik opnieuw\n');
for (const hz of [...RATES, 1000]) {
  const { sim, p } = make('pp7_d9_rond');
  const z = p.needleRadius - 3.5;
  hold(sim, [0, 1, z], 180);
  for (let i = 1; i <= 100; i++) sim.update(1 / 1000, [0, 1 - (2.2 * i) / 100, z], 180);
  for (let i = 1; i <= 100; i++) sim.update(1 / 1000, [0, -1.2 + (2.2 * i) / 100, z], 180);
  const pricks = sim.events.filter((e) => e.kind === 'insteek').length;
  for (let i = 1; i <= hz / 10; i++) sim.update(1 / hz, [0, 1 - (2.2 * i) / (hz / 10), z], 180);
  console.log(`- ${hz} Hz: gaten ${sim.holes.length} (z = ${sim.holes.map((h) => nl((h[0] as Vec3)[2], 6)).join(' en ')}); insteken ${pricks} + ${sim.events.filter((e) => e.kind === 'insteek').length - pricks}: ${sim.events.filter((e) => e.kind === 'insteek').at(-1)?.text}`);
}
console.log('');

console.log('## B5: 5-0, 20 % geladen, hap 2 mm; tot vlak voor phiX + 9°, dan 20° terug in 0,4 s op 120 Hz, spatie\n');
{
  const { sim, plan } = bite('pp5_h13_rond', 2, 0.2);
  let th = plan.phiE - 8;
  for (; th < plan.phiX + 9; th += 1) sim.update(F, plan.c, th);
  const top = th - 1;
  console.log(`- vóór het terugdraaien: theta ${nl(sim.theta)}° (uitsteek ${nl(plan.phiX)}°), fase "${sim.phase}", punt ${nl(sim.tip()[1])} mm boven het oppervlak, kaakfouten ${sim.jawFaults}`);
  for (let i = 1; i <= 48; i++) sim.update(1 / 120, plan.c, top - (20 * i) / 48);
  console.log(`- na 20° terug: fase "${sim.phase}", punt ${nl(-sim.tip()[1])} mm onder het oppervlak`);
  const ok = sim.pullThrough();
  console.log(`- spatie geeft ${ok}; steken ${sim.stitches.length}`);
  console.log(`- laatste gebeurtenissen: ${sim.events.slice(-3).map((e) => `[${e.kind}] ${e.text}`).join(' | ')}\n`);
}
{
  const { sim, p, spec } = make('pp7_d9_rond');
  const z = p.needleRadius - 3.5;
  hold(sim, [0, 1, z], 180);
  for (let i = 1; i <= 200; i++) sim.update(F, [0, 1 - (2.2 * i) / 200, z], 180);
  for (let i = 1; i <= 80; i++) sim.update(F, [(0.8 * i) / 80, -1.2, z], 180);
  for (let i = 1; i <= 200; i++) sim.update(F, [0.8, -1.2 + (2.2 * i) / 200, z], 180);
  console.log(`- tweede proef (7-0, loodrecht in, 0,8 mm opzij onder het oppervlak, daar terug): gat ${nl(spec.hole, 4)} mm, scheuren ${sim.tears}, teruggetrokken ${sim.retractions}, gaten ${sim.holes.length}, zijwaarts hoogstens ${nl(sim.loadPeaks.zijwaarts)} N (scheurgrens ${nl(p.tearForce, 1)} N), fase "${sim.phase}"`);
  console.log(`  log: ${sim.events.filter((e) => e.kind === 'terug' || e.kind === 'uitsteek' || e.kind === 'fout').map((e) => e.text).join(' | ')}\n`);
}

console.log('## B6: 7-0, 50 % geladen, theta 180; loodrecht in, terug, boven het kussen op 30 % laden, 0,8 mm verder opnieuw\n');
{
  const { sim, p } = make('pp7_d9_rond', 0.5);
  const z = p.needleRadius - 3.5;
  hold(sim, [0, 1, z], 180);
  for (let i = 1; i <= 200; i++) sim.update(F, [0, 1 - (2.2 * i) / 200, z], 180);
  for (let i = 1; i <= 200; i++) sim.update(F, [0, -1.2 + (2.2 * i) / 200, z], 180);
  const ok = sim.grasp(0.3, 90);
  for (let i = 1; i <= 40; i++) sim.update(F, [(0.8 * i) / 40, 1, z], 180);
  for (let i = 1; i <= 200; i++) sim.update(F, [0.8, 1 - (2.2 * i) / 200, z], 180);
  console.log(`- tweede greep ${ok}; insteken in het log ${sim.events.filter((e) => e.kind === 'insteek').length}; gaten ${sim.holes.length}; passages ${sim.current?.passes}`);
  console.log(`- debrief laden: ${sim.metrics().find((m) => m.id === 'laden')?.note}\n`);
}

console.log('## B7: T0, 5-0; [0,1,4], theta 180 stil, in 0,1 s naar [0,-0.5,4], afsluiten\n');
{
  const { sim } = make('pp5_h13_rond', undefined, 'T0');
  hold(sim, [0, 1, 4], 180);
  let shown = 0;
  for (let i = 1; i <= 6; i++) {
    sim.update(F, [0, 1 - (1.5 * i) / 6, 4], 180);
    shown = Math.max(shown, sim.force.tissue);
  }
  sim.finish();
  const row = sim.metrics().find((m) => m.id === 'belasting_bronnen');
  console.log(`- paneel hoogstens ${nl(shown)} N; puntpiek ${nl(sim.loadPeaks.punt)} N; prikken ${sim.pricks}; debriefrij: ${row ? `${nl(row.value ?? NaN)} N (${row.note})` : 'ontbreekt'}\n`);
}

console.log('## B8 (bestond op R2.9, hoort bij de vaste tijdstap van ronde 11): 5-0, loodrechte prik en zijwaarts scheuren\n');
for (const hz of [10, 60, 1000]) {
  const { sim, p } = make('pp5_h13_rond');
  const z = p.needleRadius - 3.5;
  hold(sim, [0, 1, z], 180);
  let shown = 0;
  for (let i = 1; i <= hz / 10; i++) {
    sim.update(1 / hz, [0, 1 - (2 * i) / (hz / 10), z], 180);
    shown = Math.max(shown, sim.force.tissue);
  }
  console.log(`- prik op ${hz} Hz: geregistreerde prikdrempel ${nl(sim.current?.punctureForce ?? NaN, 4)} N; puntpiek voor het paneel ${nl(sim.loadPeaks.punt)} N (getoond ${nl(shown)} N)`);
}
for (const hz of [10, 60, 1000]) {
  const { sim, plan } = bite('pp5_h13_rond', 2);
  let th = plan.phiE - 8;
  for (; th < plan.phiE + 25; th += 1) sim.update(F, plan.c, th);
  const theta = th - 1;
  const n = Math.round(0.2 * hz);
  for (let i = 1; i <= n; i++) sim.update(1 / hz, [plan.c[0] + (7.2 * i) / n, plan.c[1], plan.c[2]], theta);
  const first = sim.tearMarks[0];
  console.log(`- zijwaarts 7,2 mm in 0,2 s op ${hz} Hz: scheuren ${sim.tears}; eerste: ${sim.events.find((e) => e.kind === 'scheur')?.text.slice(0, 32)}, tot x = ${first ? nl(first.to[0] - plan.c[0], 2) : '–'} mm`);
}
