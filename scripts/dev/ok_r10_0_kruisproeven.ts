/**
 * Ronde 10.0: de vier kruisproeven uit de review van R2.9 (issue #4: K5/K8, K6, K2, K7) met hun getallen, en hoe de
 * andere fasen (prikken, zijwaarts scheuren, kaken) van de tijdstap afhangen. Dezelfde invoer als de tests in
 * apps/web/src/ok/ronde10-herstel.test.ts. Gebruik: npx vite-node scripts/dev/ok_r10_0_kruisproeven.ts
 */
import { attemptOf, replayAttempt } from '../../apps/web/src/ok/attempt';
import { driveIdeal, jawLowest, padBite } from '../../apps/web/src/ok/holder';
import { holderSpec, needleSpec, withNeedle, type NeedleId } from '../../apps/web/src/ok/needles';
import { orParams } from '../../apps/web/src/ok/params';
import { OK_MODEL, OrSim, type Vec3 } from '../../apps/web/src/ok/sim';

const F = 1 / 60;
const nl = (x: number, d = 2) => x.toFixed(d).replace('.', ',');

function setup(id: NeedleId, depth = 2.0, contact?: number, at?: number) {
  const spec = needleSpec(id);
  const h = holderSpec();
  const holder = { ...h, contact: contact ?? h.contact, grip: { ...h.grip, at: at ?? h.grip.at } };
  const p = { ...withNeedle(orParams(), spec), noiseFloorS: 1 };
  const sim = new OrSim(p, 'T1', 4242, { needle: spec, holder });
  const plan = padBite(p, sim.marker(0).entry[0], depth);
  const park: Vec3 = [plan.c[0], plan.c[1] + 10, plan.c[2]];
  for (let i = 0; i < 80; i++) sim.update(F, park, plan.phiE - 8);
  for (let i = 1; i <= 40; i++) sim.update(F, [park[0], park[1] - (10 * i) / 40, park[2]], plan.phiE - 8);
  return { sim, spec, plan, p, holder, g: { r: p.needleRadius, arc: p.needleArc } };
}
const metric = (s: OrSim, id: string) => s.metrics().find((m) => m.id === id);

console.log(`# Kruisproeven ronde 10.0 (model ${OK_MODEL})\n`);

console.log('## K5/K8: 5-0 op een halve cirkel van 13 mm, midden geladen, hap 2 mm, 1° per stap, niet overpakken\n');
{
  const { sim, plan, p, holder, g } = setup('pp5_h13_rond');
  let deepest = 0;
  let shown = 0;
  for (let th = plan.phiE - 8; th <= plan.phiX + p.needleArc + 8; th += 1) {
    sim.update(F, plan.c, th);
    if (sim.grip) deepest = Math.max(deepest, -jawLowest(sim.pose(), g, sim.grip, holder).y);
    shown = Math.max(shown, sim.force.tissue);
  }
  const done = sim.pullThrough();
  console.log(`- kaken diepst ${nl(deepest)} mm (grens ${nl(holder.contact, 1)} mm); de naald staat op ${nl(sim.theta, 1)}° (uitsteek op ${nl(plan.phiX, 1)}°), fase "${sim.phase}", punt ${nl(-sim.tip()[1])} mm diep`);
  console.log(`- spatie geeft ${done ? 'een steek' : 'geen steek'}; steken ${sim.stitches.length}; kaakfouten ${sim.jawFaults}`);
  console.log(`- grootste getoonde belasting ${nl(shown)} N; debrief per bron: ${metric(sim, 'belasting_bronnen')?.note}`);
  console.log(`- debrief zijwaarts en draad: ${nl(sim.peakForce)} N\n`);
}

console.log('## K6: 7-0 op een 3/8 cirkel van 9,4 mm, dezelfde hap, met de routine voor overpakken\n');
{
  const { sim, plan, p } = setup('pp7_d9_rond');
  driveIdeal(sim, { c: plan.c, yaw: 0, roll: 0 }, plan.phiE - 8, plan.phiX + p.needleArc + 8, F);
  console.log(`- losgelaten in fase "${sim.phase}"; vrij ${nl(sim.freeLength())} mm van ${nl(sim.needleLength())} mm; draadaanzet ${nl(sim.swage()[1], 3)} mm boven het oppervlak; toestand: ${sim.reach()}`);
  console.log(`- melding: ${sim.events.filter((e) => e.kind === 'naaldvoerder').at(-1)?.text}`);
  sim.pullThrough();
  console.log(`- na spatie: verdwenen ${sim.buried}, niet te pakken ${sim.unreachable}, steken ${sim.stitches.length}`);
  const b = setup('pp7_d9_rond');
  for (let th = b.plan.phiE - 8; th <= b.plan.phiX + b.p.needleArc + 8; th += 1) b.sim.update(F, b.plan.c, th);
  b.sim.pullThrough();
  console.log(`- zonder overpakken: steken ${b.sim.stitches.length}, kaakfouten ${b.sim.jawFaults}, fase "${b.sim.phase}"\n`);
}

console.log('## K2: ronde 7-0, loodrecht in, terug door hetzelfde gat, opnieuw op een zijafstand\n');
{
  const spec = needleSpec('pp7_d9_rond');
  const p = { ...withNeedle(orParams(), spec), noiseFloorS: 1 };
  console.log(`- gat ${nl(spec.hole, 3)} mm, naald ${nl(spec.wire, 3)} mm: omslag bij ${nl((spec.hole + spec.wire) / 2, 3)} mm\n`);
  console.log('| zijafstand (mm) | gaten | laatste insteek |');
  console.log('| --- | --- | --- |');
  for (const dx of [0, 0.1, 0.16, 0.2, 0.8, 0.99, 1.01]) {
    const sim = new OrSim(p, 'T1', 4242, { needle: spec, holder: holderSpec() });
    const z0 = -3.5 + p.needleRadius;
    const at = (x: number, y: number): Vec3 => [x, y, z0];
    for (let i = 0; i < 80; i++) sim.update(F, at(-4, 6), 180);
    const down = (x: number) => { for (let y = 6; y >= -1.2 && sim.phase !== 'in'; y -= 0.01) sim.update(F, at(x, y), 180); };
    down(-4);
    for (let y = sim.c[1]; y <= 3; y += 0.01) sim.update(F, at(-4, y), 180);
    for (let i = 1; i <= 40; i++) sim.update(F, at(-4 + (dx * i) / 40, 3), 180);
    down(-4 + dx);
    console.log(`| ${nl(dx)} | ${sim.holes.length} | ${sim.events.filter((e) => e.kind === 'insteek').at(-1)?.text} |`);
  }
  console.log('');
}

console.log('## K7: gevlochten polyester 4-0, hap 2 mm met overpakken; doorhalen 30 mm op 85° naar de wond met 175 mm/s\n');
{
  const { sim, plan, p } = setup('pe4_h17_rond');
  driveIdeal(sim, { c: plan.c, yaw: 0, roll: 0 }, plan.phiE - 8, plan.phiX + p.needleArc + 8, F);
  const t = sim.threadTrack as Vec3;
  let m: Vec3 = [0, -t[2], t[1]];
  if (m[2] > 0) m = [0, t[2], -t[1]];
  const a = (85 * Math.PI) / 180;
  const dir: Vec3 = [0, Math.cos(a) * t[1] + Math.sin(a) * m[1], Math.cos(a) * t[2] + Math.sin(a) * m[2]];
  console.log(`- de draad breekt boven ${nl(sim.opts.needle?.strength ?? 0)} N; de doorsnijgrens is ${nl(p.cutThroughForce)} N\n`);
  console.log('| stappen per seconde | eerste schade | trekkracht (N) | weefselbrug (N) | doorgetrokken (mm) |');
  console.log('| --- | --- | --- | --- | --- |');
  for (const hz of [10, 30, 60, 120, 240, 1000]) {
    const b = replayAttempt(attemptOf(sim)).sim;
    const c0: Vec3 = [...b.c];
    const total = 30 / 175;
    let time = 0;
    while (time < total - 1e-12 && b.phase === 'doorhalen') {
      const dt = Math.min(1 / hz, total - time);
      time += dt;
      const s = 175 * time;
      b.update(dt, [c0[0] + dir[0] * s, c0[1] + dir[1] * s, c0[2] + dir[2] * s], b.theta);
    }
    const d = b.lastDamage;
    console.log(`| ${hz} | ${d?.kind ?? 'geen'} | ${d ? nl(d.tension, 3) : '–'} | ${d ? nl(d.bridge, 3) : '–'} | ${d ? nl(d.pulled, 3) : '–'} |`);
  }
  console.log('');
}

console.log('## De andere fasen bij verschillende tijdstappen (dezelfde beweging, 5-0 op een halve cirkel van 13 mm)\n');
console.log('De insteek en de uitsteek liggen op de naaldboog en hangen niet van de tijdstap af; zijwaarts scheuren en de kaken worden per beeld bekeken.\n');
console.log('| stappen per seconde | prikkracht (N) | indrukking (mm) | uitsteekkracht (N) | scheur bij (N) | zijwaarts verschoven bij de scheur (mm) | kaken stuiten op (°) |');
console.log('| --- | --- | --- | --- | --- | --- | --- |');
for (const hz of [10, 30, 60, 120, 240]) {
  const dt = 1 / hz;
  // The bite with regrasping, turning at 60°/s.
  const a = setup('pp5_h13_rond', 2.0, undefined, 0.2);
  for (let th = a.plan.phiE - 8; th <= a.plan.phiX + 12; th += 60 * dt) a.sim.update(dt, a.plan.c, th);
  const st = a.sim.current;
  // Sideways at 4 mm/s with the needle in the tissue, until it tears.
  const b = setup('pp5_h13_rond');
  for (let th = b.plan.phiE - 8; th <= b.plan.phiE + 30; th += 1) b.sim.update(F, b.plan.c, th);
  let moved = 0;
  let tearAt: number | null = null;
  const events = b.sim.events.length;
  while (moved < 4 && b.sim.tears === 0) {
    moved += 4 * dt;
    b.sim.update(dt, [b.plan.c[0] + moved, b.plan.c[1], b.plan.c[2]], b.plan.phiE + 30);
  }
  const tear = b.sim.events.slice(events).find((e) => e.kind === 'scheur')?.text.match(/bij (\d+,\d+) N/)?.[1] ?? null;
  if (b.sim.tears) tearAt = moved;
  // The jaws, loaded in the middle, turning at 60°/s.
  const c = setup('pp5_h13_rond');
  for (let th = c.plan.phiE - 8; th <= c.plan.phiX; th += 60 * dt) c.sim.update(dt, c.plan.c, th);
  console.log(`| ${hz} | ${st?.punctureForce != null ? nl(st.punctureForce, 3) : '–'} | ${st?.punctureDepth != null ? nl(st.punctureDepth, 3) : '–'} | ${st?.exitForce != null ? nl(st.exitForce, 3) : '–'} | ${tear ?? '–'} | ${tearAt !== null ? nl(tearAt, 2) : '–'} | ${nl(c.sim.theta, 2)} |`);
}
