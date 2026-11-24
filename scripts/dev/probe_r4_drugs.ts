// Ronde 4, eigen controle: geeft elk gemodelleerd middel via de opdrachtroute het effect dat je verwacht, en wanneer?
// Per middel twee runs met hetzelfde zaad: met en zonder de opdracht. Het verschil is het effect van het middel.
// Gebruik: npx vite-node scripts/dev/probe_r4_drugs.ts
import { ScenarioRunner, FORMULARY, modelInfo, type RunnerAction } from '../../packages/scenario/src';
import { scenarioById } from '../../content/index';

type Key = 'hr' | 'map' | 'cvp' | 'pap' | 'ci' | 'svr' | 'pvr' | 'sao2' | 'svo2' | 'lactate' | 'ph' | 'urine' | 'sedation' | 'rr' | 'hb' | 'fib' | 'plt' | 'factor' | 'heparin' | 'txa' | 'drain';
const KEYS: Key[] = ['hr', 'map', 'cvp', 'pap', 'ci', 'svr', 'pvr', 'sao2', 'svo2', 'lactate', 'ph', 'urine', 'sedation', 'rr', 'hb', 'fib', 'plt', 'factor', 'heparin', 'txa', 'drain'];

function read(r: ScenarioRunner): Record<Key, number> {
  const o = r.patient.out;
  const c = r.patient.coag;
  return { hr: o.hr, map: o.map, cvp: o.cvp, pap: o.pap, ci: o.ci, svr: o.svr, pvr: o.pvr, sao2: o.sao2, svo2: o.svo2, lactate: o.lactate, ph: o.ph, urine: r.patient.urineRate, sedation: o.sedation, rr: o.rr, hb: o.hb, fib: c.fib, plt: c.plt, factor: c.factor, heparin: c.heparin, txa: c.txa, drain: r.snap.drainRate };
}

// Expected direction of the main effect (+ up, − down), from pharmacology in general terms; checked against the model.
const EXPECT: Record<string, Partial<Record<Key, 1 | -1>>> = {
  noradrenaline: { map: 1, svr: 1 },
  adrenaline: { hr: 1, map: 1, ci: 1 },
  vasopressine: { map: 1, svr: 1 },
  dobutamine: { ci: 1, hr: 1 },
  milrinon: { ci: 1, svr: -1 },
  nitroglycerine: { cvp: -1, map: -1 },
  propofol: { map: -1, sedation: 1 },
  midazolam: { sedation: 1 },
  morfine: { sedation: 1 },
  fentanyl: { sedation: 1 },
  furosemide: { urine: 1 },
  bicarbonaat: { ph: 1 },
  adrenaline_bolus: { map: 1, hr: 1 },
  amiodaron: { hr: -1 },
  calcium: { map: 1 },
  metoprolol: { hr: -1 },
  rocuronium: {},
  protamine: { heparin: -1 },
  tranexaminezuur: { txa: 1 },
  fibrinogeen: { fib: 1 },
  pcc: { factor: 1 },
  kristalloid: { cvp: 1, hb: -1 },
  colloid: { cvp: 1 },
  ery: { hb: 1 },
  ffp: { factor: 1 },
  plt: { plt: 1 },
};
const SPONT: Partial<Record<string, Partial<Record<Key, 1 | -1>>>> = {
  morfine: { rr: -1 },
  fentanyl: { rr: -1 },
  midazolam: { rr: -1 },
  rocuronium: { rr: -1 },
};

function actionFor(id: string, r: ScenarioRunner): RunnerAction | null {
  const item = FORMULARY.find((f) => f.id === id)!;
  if (item.kind === 'fluid') {
    const ml = Math.round(r.patient.weightKg * 7);
    return { type: 'fluid_bolus', fluid: id as never, volumeMl: ml, durationS: 600 };
  }
  const info = modelInfo(id, r);
  if (!info) return null;
  // A running infusion is raised (to twice the rate, at most the usual maximum); otherwise the middle of the usual range.
  const running = item.kind === 'infusion' ? r.patient.drugs[id as never as keyof typeof r.patient.drugs].rate : 0;
  const dose = running > 0 ? Math.min(info.usual[1], running * 2) : (info.usual[0] + info.usual[1]) / 2;
  return item.kind === 'infusion' ? { type: 'infusion_set', drug: id as never, dose } : { type: 'drug_bolus', drug: id as never, dose };
}

const T_ORDER = 120;
const AFTER = [60, 300, 900];
function probe(scenarioId: string, ids: string[], spont = false, pre: RunnerAction[] = []) {
  const base = scenarioById(scenarioId)!;
  // The probe looks at drug effects, not at the case: a stable patient must not end the run.
  const sc = { ...base, end_conditions: { ...base.end_conditions, time_limit_s: 1e6, stabilized: { ...base.end_conditions.stabilized, hold_s: 1e9 } } };
  console.log(`\n=== ${scenarioId}: ${sc.title} (${spont ? 'spontaan ademend' : 'beademd'})${pre.length ? `, eerst: ${pre.map((x) => x.type).join(', ')}` : ''} ===`);
  let bad = 0;
  for (const id of ids) {
    const a = new ScenarioRunner(sc, {});
    const b = new ScenarioRunner(sc, {});
    for (const x of pre) { a.act(x); b.act(x); }
    a.runFor(T_ORDER);
    b.runFor(T_ORDER);
    const act = actionFor(id, a);
    if (!act) { console.log(`${id}: geen actie`); continue; }
    a.act(act);
    a.step();
    b.step();
    const order = a.orders[a.orders.length - 1];
    while (a.status === 'running' && order && order.startedAt === null && a.t < T_ORDER + 3000) { a.step(); b.step(); }
    const start = order?.startedAt ?? a.t;
    const rows: string[] = [];
    const exp = { ...EXPECT[id], ...(spont ? SPONT[id] : {}) };
    const verdict: string[] = [];
    // Judge a bolus after 60 s, an infusion or fluid after 300 s; never after an arrest or death in either run.
    const judgeAt = act.type === 'drug_bolus' ? 0 : 1;
    let last: Record<Key, number> | null = null;
    let lastB: Record<Key, number> | null = null;
    let dead = false;
    for (const [i, dt] of AFTER.entries()) {
      while (a.status === 'running' && b.status === 'running' && a.t < start + dt) { a.step(); b.step(); }
      const va = read(a);
      const vb = read(b);
      if (i === judgeAt) { last = va; lastB = vb; dead = a.status !== 'running' || b.status !== 'running' || a.patient.arrest.active || b.patient.arrest.active; }
      const diffs = KEYS.map((k) => [k, va[k] - vb[k], vb[k]] as const).filter(([, d, base]) => Math.abs(d) > Math.max(0.02 * Math.abs(base), 1e-3));
      rows.push(`  +${dt}s: ${diffs.map(([k, d]) => `${k} ${d > 0 ? '+' : ''}${d.toFixed(Math.abs(d) < 1 ? 2 : 0)}`).join(', ') || '(geen verschil)'}${a.status !== 'running' || b.status !== 'running' ? ` [met: ${a.status}, zonder: ${b.status}]` : ''}`);
    }
    const running0 = act.type === 'infusion_set' ? b.patient.drugs[act.drug].rate : 0;
    const flip = act.type === 'infusion_set' && running0 > act.dose ? -1 : 1;
    if (dead) verdict.push(`n.v.t.: run gestopt of in arrest op het beoordelingsmoment (met: ${a.status}, zonder: ${b.status})`);
    else for (const [k, sign0] of Object.entries(exp) as [Key, 1 | -1][]) {
      const sign = sign0 * flip;
      const d = last![k] - lastB![k];
      // At the last sample or any earlier one: take the first sample with a clear difference.
      const ok = Math.sign(d) === sign && Math.abs(d) > 1e-3;
      if (!ok) { verdict.push(`${k} verwacht ${sign > 0 ? 'omhoog' : 'omlaag'}, model ${d.toFixed(3)}`); bad++; }
    }
    console.log(`${id} ${JSON.stringify(act).replace(/"type":/, '').slice(0, 90)} — opgedragen ${T_ORDER}, gestart ${start} (+${start - T_ORDER}s)${order?.prefilled ? ' klaar' : ''}${verdict.length ? '  ✗ ' + verdict.join('; ') : '  ✓'}`);
    rows.forEach((x) => console.log(x));
  }
  return bad;
}

const vasoactive = ['noradrenaline', 'adrenaline', 'vasopressine', 'dobutamine', 'milrinon', 'nitroglycerine', 'propofol', 'midazolam', 'morfine', 'fentanyl', 'furosemide', 'bicarbonaat', 'adrenaline_bolus', 'amiodaron', 'calcium', 'metoprolol', 'rocuronium', 'kristalloid', 'colloid', 'ery'];
const coag = ['protamine', 'tranexaminezuur', 'fibrinogeen', 'pcc', 'ffp', 'plt', 'ery', 'kristalloid'];
let bad = 0;
bad += probe('V1', vasoactive);
// K6 untreated (complete AV block) arrests within about ten minutes: stabilise with pacing first. DDD below the sinus
// rate, so the pacemaker follows the atria and chronotropes still act on the heart rate (round 4 own check).
bad += probe('K6', vasoactive, false, [{ type: 'pacing_set', mode: 'DDD', rate: 100 } as RunnerAction]);
bad += probe('V7', coag);
bad += probe('V6', ['morfine', 'fentanyl', 'midazolam', 'rocuronium', 'propofol'], true);
console.log(`\n${bad} afwijkingen van de verwachte richting`);
