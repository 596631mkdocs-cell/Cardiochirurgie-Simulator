// Reproductie van de proeven uit de externe review van R2 (en eigen controles).
import { ScenarioRunner, playScript } from '../../packages/scenario/src';
import { scoreRun, buildDebrief } from '../../packages/scoring/src';
import { scenarioById } from '../../content/index';
import { OrSim, type OrParams } from '../../apps/web/src/ok/sim';

const sc = (id: string) => scenarioById(id)!;
const run = (id: string, script: { t: number; action: unknown }[], until?: number) => {
  const r = new ScenarioRunner(sc(id));
  let i = 0;
  const end = until ?? sc(id).end_conditions.time_limit_s + 3600;
  while (r.status === 'running' && r.t < end) {
    while (i < script.length && script[i]!.t <= r.t) { r.act(script[i]!.action as never); i++; }
    r.step();
  }
  return r;
};
const at = (id: string, script: { t: number; action: unknown }[], t: number) => run(id, script, t);

// P1 V2: re-exploratie op 5 min versus niets
for (const tt of [600, 900]) {
  const a = at('V2', [], tt).snap, b = at('V2', [{ t: 300, action: { type: 'reexploration' } }], tt).snap;
  console.log(`P1 V2 t=${tt}: zonder MAP ${a.map.toFixed(0)} CO ${a.co.toFixed(2)} | re-exploratie MAP ${b.map.toFixed(0)} CO ${b.co.toFixed(2)}`);
}
// P2 V6: high-flow 20 vs 50 L/min bij FiO2 0,5
for (const flow of [20, 50]) {
  const r = at('V6', [{ t: 60, action: { type: 'o2_device', device: 'highflow', fio2: 0.5, flowLpm: flow } }], 600);
  console.log(`P2 V6 high-flow ${flow} L/min: PaO2 ${r.snap.pao2.toFixed(1)} PaCO2 ${r.snap.paco2.toFixed(1)} PEEP ${r.snap.peep}`);
}
// P3 V6: X-thorax bij geëxtubeerde patiënt
{
  const r = at('V6', [{ t: 10, action: { type: 'lab_request', test: 'cxr' } }], 400);
  console.log('P3 V6 X-thorax:', r.labs.find((l) => l.test === 'cxr')?.text.join(' '));
}
// P4 V8: ritmecontrole op 0 s en op 481 s; P6: niets doen
for (const [label, script] of [['ritmecontrole 0 s', [{ t: 0, action: { type: 'rhythm_check' } }]], ['ritmecontrole 481 s', [{ t: 481, action: { type: 'rhythm_check' } }]], ['niets', []]] as const) {
  const r = playScript(sc('V8'), script as never);
  const s = scoreRun(sc('V8'), r);
  const rc = s.expected.find((e) => e.id === 'ritmecontrole');
  console.log(`P4/P6 V8 ${label}: status ${r.status}, ritmecontrole=${rc?.status}, subscores ${JSON.stringify(s.subscores)}, totaal ${s.total.toFixed(0)}`);
}
// P5 V8: oproep op 0 s, met SBAR en met 'x'
for (const sbar of [{ s: 'Patiënt dag 0 CABG', b: 'drievatslijden', a: 'stabiel', r: 'graag beoordelen' }, { s: 'x', b: 'x', a: 'x', r: 'x' }]) {
  const r = at('V8', [{ t: 0, action: { type: 'call', who: 'supervisor', sbar } }], 60);
  const resp = r.log.find((l) => l.kind === 'oproep');
  console.log(`P5 V8 oproep (${sbar.s === 'x' ? 'x' : 'SBAR'}) op ${resp?.t}s: ${resp?.text.slice(0, 90)} | ritme toen: ${r.patient.out.rhythm}`);
}
// Eigen: debriefleerpunten bij goed / schadelijk / niets
{
  const lp = (script: never[]) => { const r = playScript(sc('V2'), script); const s = scoreRun(sc('V2'), r); return buildDebrief(sc('V2'), r, s).personalPoints.join(' | '); };
  console.log('Eigen V2 persoonlijke punten bij niets doen:', lp([]).slice(0, 160));
}
// P7 OK T1: drie keer 0,18 mm zakken en via hetzelfde gat terug, aan één kant
{
  const P: OrParams = { needleRadius: 4, needleArc: 135, thickness: 4, biteTarget: 3.5, spacingTarget: 4, tolerance: 1.5, entryAngleIdeal: 80, strainPerMm: 0.08, tearStrain: 0.35, blanchStrain: 0.15, noiseFloorS: 0.2, submoveSpeed: 8, t0Targets: 3, t1Stitches: 3, minBite: 1.5, minDepth: 1.5, sameHole: 1, shaftContact: 0.3 };
  const s = new OrSim(P, 'T1');
  for (let i = 0; i < 20; i++) s.update(1 / 60, [0, 5, 6], 270);
  for (let k = 0; k < 3; k++) {
    const x = k * 4;
    // tip at theta 270 is the lowest point: centre height 4 → tip at y=0; dip to -0.18 and back up
    for (const y of [4.1, 3.82, 4.1]) s.update(1 / 60, [x, y, 6], 270);
    s.pullThrough();
  }
  console.log(`P7 OK: ${s.stitches.length} steken, scheuren ${s.tears}, klaar ${s.done}, zijde insteek/uitsteek z=${s.stitches.map((x) => `${x.entry[2].toFixed(1)}/${x.exit?.[2].toFixed(1)}`).join(', ')}`);
}
