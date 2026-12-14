// Round 8c.2 (docs/rondes/ronde-8c.md, H1–H13): one action of a finished IC run different (left out, moved, another
// dose); everything else stays the same. H1 bit-exact up to the change; H2 exactly one difference in the actions; H3
// chance held per step to the original (beslispunt 1a); H4 results keep their number and their draw; H5 orders keep
// their number; H6 the window ends at the run's own end (beslispunt 2a); H7 later actions that played out differently
// (beslispunt 3a); H8 refusals and the model limit; H9 the original untouched, the variant repeatable; H12 a normal run
// unchanged; H13 another time step.
import { describe, expect, it } from 'vitest';
import { ENGINE_VERSION } from '@dsim/physio-engine';
import {
  diffEvents, doseField, playScript, prepareWhatIf, ScenarioRunner, shockEnergies, whatIf,
  type RunLog, type RunnerAction, type Scenario, type WhatIfBase, type WhatIfChange, type WhatIfResult,
} from '@dsim/scenario';
import { RUN_SCRIPTS, scenarioById } from '../index';
import { bitDiff, RUNNER_SKIP, stateOf } from './bitdiff';
import nulmeting from './reference/r6bA3-nulmeting.json';
import { baselineRuns, fingerprint, playBaselineRun, runKey } from './r6bA1-runs';
import { R17_3_VRIJGESTELD } from './r17-3-vrij';

type Script = { t: number; action: RunnerAction }[];
const sc = (id: string) => scenarioById(id) as Scenario;
const yieldToWorker = () => new Promise((r) => setTimeout(r, 0));
const LONG = 600_000;

/** What a variant runner may differ in from a plain runner, besides RUNNER_SKIP: its trace and its plan. */
const VARIANT_SKIP = (p: string) => RUNNER_SKIP(p) || p === '.trace' || p === '.follow';

/** Chance outcomes of a run (as in the probe of 8c.2): shock and conversion outcomes, and every change of rhythm. */
const CHANCE = new Set(['schok_succes', 'schok_zonder_succes', 'schok_vf', 'schok_ongesync', 'cardioversie_succes', 'cardioversie_zonder_succes', 'conversie']);
function chanceSignature(r: ScenarioRunner): string {
  const ev = r.patient.events.filter((e) => CHANCE.has(e.code)).map((e) => `${e.t}:${e.code}`);
  const rh = (r.trace?.stateAt ?? []).map((x) => x.split('|')[0]);
  const tr: string[] = [];
  rh.forEach((k, i) => { if (i === 0 || rh[i - 1] !== k) tr.push(`${i}:${k}`); });
  return `${ev.join(',')}|${tr.join(',')}`;
}

function mustBase(s: Scenario, log: RunLog): WhatIfBase {
  const p = prepareWhatIf(s, log);
  if (!p.ok) throw new Error(p.reason);
  return p.base;
}
function mustWhatIf(base: WhatIfBase, change: WhatIfChange, opts: Parameters<typeof whatIf>[2] = {}): WhatIfResult {
  const r = whatIf(base, change, opts);
  if (!r.ok) throw new Error(`geweigerd: ${r.reason}`);
  return r;
}

/**
 * The variants of "alle varianten": per own action leave out, 60 s earlier and later (within the run), half the dose;
 * a shock gets the lowest other energy the IC screen offers (review R8c B7: only those).
 */
function variantsOf(log: RunLog, offered: number[]): { name: string; change: WhatIfChange }[] {
  const end = log.end_step as number;
  const per = Math.round(60 / log.dt);
  const out: { name: string; change: WhatIfChange }[] = [];
  log.actions.forEach((a, index) => {
    out.push({ name: `weglaten #${index}`, change: { kind: 'weglaten', index } });
    if (a.step - per >= 0) out.push({ name: `eerder #${index}`, change: { kind: 'verplaatsen', index, step: a.step - per } });
    if (a.step + per <= end - 1) out.push({ name: `later #${index}`, change: { kind: 'verplaatsen', index, step: a.step + per } });
    const f = doseField(a.action);
    const now = (a.action as unknown as Record<string, number>)[f ?? 'dose'] as number;
    const other = offered.find((j) => j !== now) as number;
    if (f) out.push({ name: `dosis/2 #${index}`, change: { kind: 'dosis', index, value: a.action.type === 'defibrillate' ? other : now / 2 } });
  });
  return out.filter((v) => v.change.kind !== 'dosis' || v.change.value > 0);
}

/** The step from which a change can matter: the old step, or the new one when it is earlier. */
const fromStep = (log: RunLog, c: WhatIfChange) => (c.kind === 'verplaatsen' ? Math.min(c.step, log.actions[c.index]!.step) : log.actions[c.index]!.step);

/** The actions the variant should have, written independently of the code: the original with exactly one difference. */
function expectedActions(log: RunLog, c: WhatIfChange): { step: number; action: RunnerAction }[] {
  const rest = log.actions.map((a, i) => ({ step: a.step, action: a.action, i })).filter((a) => a.i !== c.index);
  const a = log.actions[c.index]!;
  if (c.kind === 'weglaten') return rest.map(({ step, action }) => ({ step, action }));
  const moved = c.kind === 'verplaatsen' ? { step: c.step, action: a.action, i: -1 } : { step: a.step, action: { ...a.action, [doseField(a.action) as string]: c.value } as RunnerAction, i: c.index };
  const all = c.kind === 'verplaatsen' ? [...rest, moved] : log.actions.map((x, i) => (i === c.index ? moved : { step: x.step, action: x.action, i }));
  // A moved action comes after what already stood in its new step (stable sort by step).
  return all.map((x, k) => ({ ...x, k })).sort((p, q) => p.step - q.step || p.k - q.k).map(({ step, action }) => ({ step, action }));
}

/** The state of the original at the given steps (before that step's actions), played independently of the code. */
function originalStates(s: Scenario, log: RunLog, steps: number[]): Map<number, Record<string, unknown>> {
  const want = new Set(steps);
  const byStep = new Map<number, RunnerAction[]>();
  for (const a of log.actions) byStep.set(a.step, [...(byStep.get(a.step) ?? []), a.action]);
  const r = new ScenarioRunner(s, { seed: log.seed, layer: log.layer, dt: log.dt, level: log.level, variant: log.variant ?? 0 });
  const states = new Map<number, Record<string, unknown>>();
  const end = log.end_step as number;
  while (r.status === 'running' && r.stepIndex < end) {
    if (want.has(r.stepIndex)) states.set(r.stepIndex, stateOf(r));
    for (const a of byStep.get(r.stepIndex) ?? []) r.act(a);
    r.step();
  }
  return states;
}

const allLabs = (r: ScenarioRunner) => [...r.labs, ...r.labsPending];

/** H1, H2, H3a and H4 for one variant; returns its chance signature. */
function checkVariant(id: string, s: Scenario, base: WhatIfBase, states: Map<number, Record<string, unknown>>, v: { name: string; change: WhatIfChange }): string {
  const log = base.log;
  const k0 = fromStep(log, v.change);
  let at: Record<string, unknown> | null = null;
  const res = mustWhatIf(base, v.change, { onStep: (r) => { if (r.stepIndex === k0 && !at) at = stateOf(r); } });
  const tag = `${id} ${v.name}`;
  // H1: at the step of the change, the whole runner state is the original's.
  expect(at, `${tag}: stap ${k0} niet bereikt`).not.toBeNull();
  expect(bitDiff(at, states.get(k0), { skip: VARIANT_SKIP }), `${tag} stap ${k0}`).toBeNull();
  // H2: exactly one action different, the rest the same step, time, content and order.
  const got = res.runner.runlog.actions.map((a) => ({ step: a.step, t: a.t, action: a.action }));
  const exp = expectedActions(log, v.change).filter((a) => a.step < res.runner.stepIndex).map((a) => ({ ...a, t: a.step * log.dt }));
  expect(bitDiff(got, exp), `${tag} handelingen`).toBeNull();
  // H3a: the monitor stream and the patient's chance stream at the start of each step are the original's.
  const tr = res.runner.trace!;
  const ot = base.original.trace!;
  for (let k = 0; k < tr.rngAt.length; k++) {
    if (tr.rngAt[k] !== ot.rngAt[k] || tr.monitorAt[k] !== ot.monitorAt[k]) throw new Error(`${tag}: toeval wijkt af op stap ${k}`);
  }
  // H4: a request keeps its number and its draw; leaving out a request leaves a gap and changes no other result.
  const a = log.actions[v.change.index]!.action;
  if (a.type === 'lab_request' || a.type === 'exam') {
    const omittedId = ot.actions[v.change.index]?.labId;
    if (v.change.kind === 'weglaten') {
      const want = allLabs(base.original).filter((l) => l.id !== omittedId);
      const got2 = allLabs(res.runner);
      expect(bitDiff(structuredClone(got2.slice().sort((p, q) => p.id - q.id)), structuredClone(want.slice().sort((p, q) => p.id - q.id))), `${tag} uitslagen`).toBeNull();
      for (const x of res.runner.runlog.actions) {
        if (x.action.type !== 'interpret' || x.action.labId === omittedId) continue;
        const labId = x.action.labId;
        expect(allLabs(res.runner).find((l) => l.id === labId)?.test, `${tag} interpretatie van ${labId}`).toBe(allLabs(base.original).find((l) => l.id === labId)?.test);
      }
    } else {
      expect(tr.actions[v.change.index]?.labId, `${tag} nummer`).toBe(ot.actions[v.change.index]?.labId);
      expect(tr.actions[v.change.index]?.labRng, `${tag} trekking`).toBe(ot.actions[v.change.index]?.labRng);
    }
  }
  return chanceSignature(res.runner);
}

// The five variants of the probe whose chance outcome differed only through a shifted stream.
const SHIFT_ONLY = [['V3-schadelijk', 0], ['V4-schadelijk', 0], ['V2-schadelijk', 0], ['V2-schadelijk', 1], ['K7-schadelijk', 0]] as const;
const chanceCount = { varianten: 0, anders: 0 };

describe('ronde 8c.2 · H1–H4 alle varianten van de 22 voorbeeldruns', () => {
  for (const script of RUN_SCRIPTS) {
    it(`H1 tot de wijziging gelijk, H2 precies één verschil, H3 toeval per stap gelijk, H4 uitslagen houden nummer en ruis: ${script.id}`, async () => {
      const s = sc(script.scenario);
      const log = playScript(s, script.actions as Script).runlog;
      const base = mustBase(s, log);
      const vs = variantsOf(log, shockEnergies(base.original));
      const states = originalStates(s, log, [...new Set(vs.map((v) => fromStep(log, v.change)))]);
      const orig = chanceSignature(base.original);
      for (const v of vs) {
        const sig = checkVariant(script.id, s, base, states, v);
        chanceCount.varianten++;
        if (sig !== orig) chanceCount.anders++;
        await yieldToWorker();
      }
    }, LONG);
  }

  it('H3 de vijf varianten die alleen door een verschoven stroom anders uitkwamen, komen nu uit als het origineel', () => {
    for (const [id, index] of SHIFT_ONLY) {
      const script = RUN_SCRIPTS.find((x) => x.id === id)!;
      const s = sc(script.scenario);
      const base = mustBase(s, playScript(s, script.actions as Script).runlog);
      const res = mustWhatIf(base, { kind: 'weglaten', index });
      expect(chanceSignature(res.runner), `${id} #${index}`).toBe(chanceSignature(base.original));
    }
  }, LONG);

  it('H3 over alle varianten niet meer met een andere kansuitkomst dan de 21 uit de proef', () => {
    expect(chanceCount.varianten).toBeGreaterThan(300);
    console.log(`8c.2 H3: ${chanceCount.anders} van ${chanceCount.varianten} varianten met een andere kansuitkomst`);
    expect(chanceCount.anders).toBeLessThanOrEqual(21);
  });
});

describe('ronde 8c.2 · H4 en H7 een uitslag weglaten', () => {
  it('H4 de interpretaties wijzen naar dezelfde uitslag (V1-goed, aanvraag 1 weg)', () => {
    const script = RUN_SCRIPTS.find((x) => x.id === 'V1-goed')!;
    const s = sc('V1');
    const base = mustBase(s, playScript(s, script.actions as Script).runlog);
    const index = base.log.actions.findIndex((a) => a.action.type === 'lab_request');
    const res = mustWhatIf(base, { kind: 'weglaten', index });
    const omitted = base.original.trace!.actions[index]!.labId!;
    for (const l of allLabs(res.runner)) expect(l.id).not.toBe(omitted);
    expect(allLabs(res.runner).length).toBe(allLabs(base.original).length - 1);
  });

  it('H7 geen valse meldingen: alleen de interpretaties van de weggelaten uitslag staan in de lijst, als "niet vastgelegd"', () => {
    let seen = 0;
    for (const script of RUN_SCRIPTS) {
      const s = sc(script.scenario);
      const base = mustBase(s, playScript(s, script.actions as Script).runlog);
      base.log.actions.forEach((a, index) => {
        if (a.action.type !== 'lab_request' && a.action.type !== 'exam') return;
        const res = mustWhatIf(base, { kind: 'weglaten', index });
        const omitted = base.original.trace!.actions[index]!.labId;
        const want = base.log.actions.map((x, i) => ({ x, i })).filter(({ x }) => x.action.type === 'interpret' && x.action.labId === omitted).map(({ i }) => i);
        expect(res.flags.filter((f) => f.kind === 'anders').map((f) => f.index), `${script.id} #${index}`).toEqual(want);
        for (const f of res.flags) {
          expect(f.variant.join(' ')).toMatch(/niet vastgelegd/);
          seen++;
        }
      });
    }
    expect(seen).toBeGreaterThan(0);
  }, LONG);
});

describe('ronde 8c.2 · H5 intrekken treft dezelfde opdracht', () => {
  const s = sc('V1');
  const script: Script = [
    { t: 10, action: { type: 'drug_bolus', drug: 'adrenaline_bolus', dose: 0.01 } },
    { t: 20, action: { type: 'fluid_bolus', fluid: 'kristalloid', volumeMl: 100, durationS: 600 } },
    { t: 30, action: { type: 'order_cancel', orderId: 2 } },
  ];
  const base = mustBase(s, playScript(s, script, { maxSeconds: 600 }).runlog);

  it('het origineel trekt de vochtbolus in', () => {
    expect(base.original.orders.find((o) => o.id === 2)?.cancelledAt).toBe(30);
    expect(base.original.orders.find((o) => o.id === 2)?.action.type).toBe('fluid_bolus');
  });

  it('de eerste opdracht weggelaten: de intrekking treft nog steeds de vochtbolus, die zijn nummer houdt', () => {
    const res = mustWhatIf(base, { kind: 'weglaten', index: 0 });
    const o = res.runner.orders.find((x) => x.action.type === 'fluid_bolus');
    expect(o?.id).toBe(2);
    expect(o?.cancelledAt).toBe(30);
    expect(res.runner.orders.some((x) => x.id === 1)).toBe(false);
    expect(res.flags.filter((f) => f.kind === 'anders')).toEqual([]);
  });

  it('juist de ingetrokken opdracht weggelaten: de intrekking doet niets en staat in de lijst', () => {
    const res = mustWhatIf(base, { kind: 'weglaten', index: 1 });
    expect(res.runner.orders.some((x) => x.cancelledAt !== null)).toBe(false);
    const f = res.flags.find((x) => x.index === 2);
    expect(f?.kind).toBe('anders');
    expect(f?.original.join(' ')).toMatch(/Ingetrokken/);
    expect(f?.variant.join(' ')).not.toMatch(/Ingetrokken/);
  });
});

describe('ronde 8c.2 · H6 venster en grenzen', () => {
  const run = (id: string) => {
    const script = RUN_SCRIPTS.find((x) => x.id === id)!;
    const s = sc(script.scenario);
    return mustBase(s, playScript(s, script.actions as Script).runlog);
  };

  it('eerder een eigen einde: de variant stopt daar, en latere handelingen heten "niet meer uitgevoerd"', () => {
    let notRun = 0;
    for (const [id, change] of [['V8-schadelijk', { kind: 'weglaten', index: 0 }], ['K1-schadelijk', { kind: 'weglaten', index: 4 }], ['K6-schadelijk', { kind: 'weglaten', index: 1 }], ['V7-goed', { kind: 'weglaten', index: 5 }]] as const) {
      const base = run(id);
      const res = mustWhatIf(base, change);
      const E = base.log.end_step as number;
      expect(res.end.kind, id).toBe('eigen_einde');
      expect(res.runner.status, id).not.toBe('running');
      expect(res.runner.stepIndex, id).toBeLessThan(E);
      expect(res.end.t).toBe(res.runner.t);
      const want = base.log.actions.map((a, i) => ({ a, i })).filter(({ a, i }) => i !== change.index && a.step >= res.runner.stepIndex).map(({ i }) => i);
      expect(res.flags.filter((f) => f.kind === 'niet_uitgevoerd').map((f) => f.index), id).toEqual(want);
      notRun += want.length;
    }
    // Leaving out the compressions in V8 ends the variant before an alarm pause at 15:00 that the run did carry out.
    const v8 = RUN_SCRIPTS.find((x) => x.id === 'V8-schadelijk')!;
    const base = mustBase(sc('V8'), playScript(sc('V8'), [...(v8.actions as Script), { t: 900, action: { type: 'mute' } }]).runlog);
    const later = base.log.actions.length - 1;
    expect(base.log.actions[later]!.step).toBe(900);
    const res = mustWhatIf(base, { kind: 'weglaten', index: 0 });
    expect(res.end.kind).toBe('eigen_einde');
    expect(res.runner.stepIndex).toBeLessThan(900);
    const f = res.flags.find((x) => x.index === later);
    expect(f?.kind).toBe('niet_uitgevoerd');
    expect(f?.variant).toEqual([]);
    notRun += res.flags.filter((x) => x.kind === 'niet_uitgevoerd').length;
    expect(notRun).toBeGreaterThan(0);
  }, LONG);

  it('nog niet stil aan het eind van de run: "niet verder doorgerekend", niet gestabiliseerd en niet beëindigd', () => {
    const base = run('V1-goed');
    const res = mustWhatIf(base, { kind: 'weglaten', index: 0 });
    const E = base.log.end_step as number;
    expect(res.end).toEqual({ kind: 'niet_doorgerekend', t: E * base.log.dt });
    expect(res.runner.status).toBe('running');
    expect(res.runner.stepIndex).toBe(E);
    expect(res.originalEnd).toEqual({ reason: 'gestabiliseerd', t: E * base.log.dt });
  });

  it('nooit verder dan het eind van de run', () => {
    const base = run('V2-goed');
    const res = mustWhatIf(base, { kind: 'weglaten', index: 3 });
    expect(res.runner.stepIndex).toBeLessThanOrEqual(base.log.end_step as number);
  });

  it('grenzen: naar 0:00 en naar één stap vóór het einde mag; ervoor, op het einde en tussen twee stappen niet', () => {
    const base = run('K1-goed');
    const E = base.log.end_step as number;
    const i = 3;
    expect(whatIf(base, { kind: 'verplaatsen', index: i, step: 0 }).ok).toBe(true);
    expect(whatIf(base, { kind: 'verplaatsen', index: i, step: E - 1 }).ok).toBe(true);
    for (const step of [-1, E, E + 1, 1.5, Number.NaN]) {
      const r = whatIf(base, { kind: 'verplaatsen', index: i, step });
      expect(r.ok, `stap ${step}`).toBe(false);
      if (!r.ok) expect(r.reason.length).toBeGreaterThan(10);
    }
  });
});

describe('ronde 8c.2 · H7 lijst van anders uitgepakt', () => {
  it('(a) uitslag weg: de interpretatie is niet vastgelegd, met beide teksten', () => {
    const script = RUN_SCRIPTS.find((x) => x.id === 'V1-goed')!;
    const s = sc('V1');
    const base = mustBase(s, playScript(s, script.actions as Script).runlog);
    const index = base.log.actions.findIndex((a) => a.action.type === 'lab_request');
    const res = mustWhatIf(base, { kind: 'weglaten', index });
    const f = res.flags.find((x) => base.log.actions[x.index]?.action.type === 'interpret');
    expect(f?.kind).toBe('anders');
    expect(f?.original.join(' ')).toMatch(/^Interpretatie/);
    expect(f?.variant.join(' ')).toMatch(/niet vastgelegd/);
    expect(f?.t).toBe(base.log.actions[f!.index]!.t);
  });

  it('(b) een MDO-besluit zonder overleg in de variant (K6-goed, pacing weggelaten)', () => {
    const script = RUN_SCRIPTS.find((x) => x.id === 'K6-goed')!;
    const s = sc('K6');
    const base = mustBase(s, playScript(s, script.actions as Script).runlog);
    const index = base.log.actions.findIndex((a) => a.action.type === 'pacing_set');
    const res = mustWhatIf(base, { kind: 'weglaten', index });
    const f = res.flags.find((x) => base.log.actions[x.index]?.action.type === 'mdo');
    expect(f?.kind).toBe('anders');
    expect(f?.variant.join(' ')).toMatch(/geen overleg/);
  });

  it('(c) een latere schok valt in de variant op een ander ritme: beide ritmes en beide uitkomsten', () => {
    const s = sc('V8');
    const script: Script = [
      { t: 45, action: { type: 'rea_alarm' } },
      { t: 70, action: { type: 'defibrillate', joules: 150, sync: false } },
      { t: 100, action: { type: 'defibrillate', joules: 150, sync: false } },
      { t: 130, action: { type: 'defibrillate', joules: 150, sync: false } },
    ];
    const base = mustBase(s, playScript(s, script).runlog);
    expect(base.original.patient.events.some((e) => e.t === 100 && e.code === 'schok_succes')).toBe(true);
    const res = mustWhatIf(base, { kind: 'weglaten', index: 2 });
    const f = res.flags.find((x) => x.index === 3);
    expect(f?.kind).toBe('anders');
    expect(f?.context?.original).toMatch(/sinus/);
    expect(f?.context?.variant).toMatch(/fibrilleren/);
    expect(f?.original.join(' ')).not.toBe(f?.variant.join(' '));
    expect(f?.variant.join(' ')).toMatch(/Schok/);
  });

  it('(d) een latere schok op hetzelfde ritme met een andere uitkomst staat in de lijst, zonder ander ritme', () => {
    const s = sc('V8');
    const script: Script = [
      { t: 45, action: { type: 'rea_alarm' } },
      { t: 50, action: { type: 'cpr', on: true } },
      { t: 60, action: { type: 'drug_bolus', drug: 'adrenaline_bolus', dose: 0.01 } },
      { t: 100, action: { type: 'defibrillate', joules: 150, sync: false } },
      { t: 180, action: { type: 'defibrillate', joules: 150, sync: false } },
    ];
    const base = mustBase(s, playScript(s, script).runlog);
    const res = mustWhatIf(base, { kind: 'weglaten', index: 1 });
    const f = res.flags.find((x) => x.index === 4);
    expect(f?.kind).toBe('anders');
    expect(f?.context).toBeNull();
    expect(f?.original.join(' ')).toMatch(/ritme georganiseerd/);
    expect(f?.variant.join(' ')).not.toMatch(/ritme georganiseerd/);
  });

  it('de gewijzigde handeling zelf staat niet in de lijst', () => {
    const script = RUN_SCRIPTS.find((x) => x.id === 'V8-goed')!;
    const s = sc('V8');
    const base = mustBase(s, playScript(s, script.actions as Script).runlog);
    const res = mustWhatIf(base, { kind: 'weglaten', index: 3 });
    expect(res.flags.some((f) => f.index === 3)).toBe(false);
    expect(res.flags.length).toBeGreaterThan(0);
  });
});

describe('ronde 8c.2 · tegenlezing T2–T4, T6, T7', () => {
  const v8 = () => {
    const script = RUN_SCRIPTS.find((x) => x.id === 'V8-goed')!;
    return mustBase(sc('V8'), playScript(sc('V8'), script.actions as Script).runlog);
  };

  it('T2 een andere schokenergie met dezelfde uitkomst is geen kansuitkomst die anders viel; een andere uitkomst wel', () => {
    const base = v8();
    const low = mustWhatIf(base, { kind: 'dosis', index: 1, value: Math.min(...shockEnergies(base.original)) });
    expect(low.chance).toEqual([]);
    // Review R8c B7: every energy the IC screen offers an adult has the same chance in the model, so a different
    // outcome through the dose alone no longer occurs; the comparison by code is checked on the outcomes directly.
    const o = [{ t: 72, code: 'schok_succes', text: 'Schok 150 J: ritme georganiseerd' }];
    const v = [{ t: 72, code: 'schok_zonder_succes', text: 'Schok 120 J: nog steeds ventrikelfibrilleren' }];
    expect(diffEvents(o, v)).toEqual([{ t: 72, original: o[0]!.text, variant: v[0]!.text }]);
    expect(diffEvents(o, [{ ...o[0]!, text: 'Schok 120 J: ritme georganiseerd' }])).toEqual([]);
  });

  it('T3 een schokenergie buiten wat het IC-scherm aanbiedt, of geen hele joule, wordt geweigerd', () => {
    const base = v8();
    const max = Math.max(...shockEnergies(base.original));
    expect(whatIf(base, { kind: 'dosis', index: 1, value: max }).ok).toBe(true);
    for (const value of [max + 1, 50000, 0.5, 50]) {
      const r = whatIf(base, { kind: 'dosis', index: 1, value });
      expect(r.ok, `${value} J`).toBe(false);
      if (!r.ok) expect(r.reason).toMatch(/J/);
    }
  });

  it('T4 de lijst begint bij de nieuwe stap als de handeling eerder komt; het eerste ander ritme klopt', () => {
    const script = RUN_SCRIPTS.find((x) => x.id === 'V6-schadelijk')!;
    const base = mustBase(sc('V6'), playScript(sc('V6'), script.actions as Script).runlog);
    const old = base.log.actions[1]!.step;
    const res = mustWhatIf(base, { kind: 'verplaatsen', index: 1, step: old - 60 });
    expect(res.fromStep).toBe(old - 60);
    const between = res.flags.filter((f) => base.log.actions[f.index]!.step >= old - 60 && base.log.actions[f.index]!.step < old);
    expect(between.length).toBeGreaterThan(0);
    const r = mustWhatIf(v8(), { kind: 'weglaten', index: 3 });
    const ot = r.original.trace!.stateAt;
    const first = r.runner.trace!.stateAt.findIndex((x, k) => x !== ot[k]);
    expect(first).toBeGreaterThan(72);
    expect(r.rhythmFrom).toBe((first - 1) * r.runner.runlog.dt);
  });

  it('T6 een verplaatste handeling na het einde van de variant heet "niet meer uitgevoerd"', () => {
    const script = RUN_SCRIPTS.find((x) => x.id === 'V8-schadelijk')!;
    const base = mustBase(sc('V8'), playScript(sc('V8'), script.actions as Script).runlog);
    const E = base.log.end_step as number;
    const res = mustWhatIf(base, { kind: 'verplaatsen', index: 0, step: E - 1 });
    expect(res.runner.stepIndex).toBeLessThan(E - 1);
    expect(res.flags.find((f) => f.index === 0)?.kind).toBe('niet_uitgevoerd');
  });

  it('T7 als de run zelf buiten het model ging, staat dat in de uitkomst', () => {
    const script = RUN_SCRIPTS.find((x) => x.id === 'V5-goed')!;
    const base = mustBase(sc('V5'), playScript(sc('V5'), [{ t: 20, action: { type: 'order_unmodelled', item: 'paracetamol', dose: 100 } }, ...(script.actions as Script)]).runlog);
    expect(base.original.outOfModel.length).toBe(1);
    const index = base.log.actions.findIndex((a) => a.action.type === 'lab_request');
    const res = mustWhatIf(base, { kind: 'weglaten', index });
    expect(res.runOutOfModel).toEqual(base.original.outOfModel);
  });
});

describe('ronde 8c.2 · H8 weigeringen en de modelgrens', () => {
  const script = RUN_SCRIPTS.find((x) => x.id === 'V1-schadelijk')!;
  const s = sc('V1');
  const log = playScript(s, script.actions as Script).runlog;
  const base = mustBase(s, log);
  const inf = log.actions.findIndex((a) => a.action.type === 'infusion_set' && a.action.dose > 0);
  const nonDose = log.actions.findIndex((a) => doseField(a.action) === null);

  it('weigeren met een reden', () => {
    const bad: WhatIfChange[] = [
      { kind: 'weglaten', index: -1 },
      { kind: 'weglaten', index: log.actions.length },
      { kind: 'weglaten', index: 0.5 },
      { kind: 'dosis', index: inf, value: Number.NaN },
      { kind: 'dosis', index: inf, value: Number.POSITIVE_INFINITY },
      { kind: 'dosis', index: inf, value: -1 },
      { kind: 'dosis', index: inf, value: (log.actions[inf]!.action as { dose: number }).dose },
      { kind: 'dosis', index: nonDose, value: 1 },
      { kind: 'verplaatsen', index: inf, step: log.actions[inf]!.step },
    ];
    for (const c of bad) {
      const r = whatIf(base, c);
      expect(r.ok, JSON.stringify(c)).toBe(false);
      if (!r.ok) expect(r.reason, JSON.stringify(c)).toMatch(/\w{4,}/);
    }
    const same = whatIf(base, { kind: 'verplaatsen', index: inf, step: log.actions[inf]!.step });
    expect(!same.ok && same.reason).toMatch(/geen wijziging/);
  });

  it('een bolus en een vochtvolume moeten > 0; een infuus mag op 0 (gestopt)', () => {
    const v8 = RUN_SCRIPTS.find((x) => x.id === 'V8-schadelijk')!;
    const b8 = mustBase(sc('V8'), playScript(sc('V8'), v8.actions as Script).runlog);
    const bolus = b8.log.actions.findIndex((a) => a.action.type === 'drug_bolus');
    expect(whatIf(b8, { kind: 'dosis', index: bolus, value: 0 }).ok).toBe(false);
    expect(whatIf(base, { kind: 'dosis', index: inf, value: 0 }).ok).toBe(true);
  });

  it('de weigeringen van terugzetten gelden ook: een andere engineversie', () => {
    const r = prepareWhatIf(s, { ...structuredClone(log), engine_version: '0.0.1' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/engineversie/);
  });

  it('net onder, op en net boven de modelgrens: alleen erboven "gevolg onbekend", ook in de uitkomst', () => {
    const a = log.actions[inf]!.action as { type: 'infusion_set'; drug: string; dose: number };
    const warn = (base.original.patient.p.drugs as Record<string, { doseWarn: number }>)[a.drug]!.doseWarn;
    expect(base.original.outOfModel).toEqual([]);
    const at = (value: number) => mustWhatIf(base, { kind: 'dosis', index: inf, value });
    for (const value of [warn * 0.999, warn]) {
      if (value === a.dose) continue;
      const r = at(value);
      expect(r.outOfModel, `dosis ${value}`).toEqual([]);
      expect(r.runner.outOfModel).toEqual([]);
    }
    const above = at(warn * 1.001);
    expect(above.outOfModel.length).toBe(1);
    expect(above.outOfModel[0]!.reason).toMatch(/boven het gemodelleerde bereik/);
    expect(above.runner.log.some((e) => /^Gevolg onbekend/.test(e.text))).toBe(true);
  });
});

describe('ronde 8c.2 · H9 los en herhaalbaar', () => {
  it('het origineel blijft onaangetast; dezelfde variant twee keer is bit voor bit gelijk', () => {
    const script = RUN_SCRIPTS.find((x) => x.id === 'V4-goed')!;
    const s = sc('V4');
    const log = playScript(s, script.actions as Script).runlog;
    const keep = structuredClone(log);
    const base = mustBase(s, log);
    const before = stateOf(base.original);
    const a = mustWhatIf(base, { kind: 'weglaten', index: 2 });
    mustWhatIf(base, { kind: 'verplaatsen', index: 1, step: 5 });
    const b = mustWhatIf(base, { kind: 'weglaten', index: 2 });
    expect(bitDiff(stateOf(base.original), before)).toBeNull();
    expect(bitDiff(log, keep)).toBeNull();
    expect(bitDiff(base.log, keep)).toBeNull();
    expect(bitDiff(stateOf(a.runner), stateOf(b.runner), { skip: (p) => p === '.runlog.created' })).toBeNull();
    const strip = (r: WhatIfResult) => structuredClone({ flags: r.flags, chance: r.chance, end: r.end, outOfModel: r.outOfModel, rhythmFrom: r.rhythmFrom });
    expect(bitDiff(strip(a), strip(b))).toBeNull();
    // The variant shares no objects with the original.
    a.runner.runlog.actions.push({ step: 0, t: 0, action: { type: 'mute' } });
    const first = a.runner.runlog.actions[0]!.action as unknown as Record<string, unknown>;
    first.type = 'veranderd';
    a.runner.log.length = 0;
    expect(bitDiff(stateOf(base.original), before)).toBeNull();
    expect(bitDiff(base.log, keep)).toBeNull();
  });
});

describe('ronde 8c.2 · H12 gewone run ongewijzigd', () => {
  const stored = nulmeting as unknown as { runs: Record<string, { fingerprint: string }> };
  it('alle voorbeeldruns en onbehandelde runs van de standaardpatiënt en patiënt 1 zijn gelijk aan de nulmeting r6bA3', async () => {
    // Round 17.3a (beslispunt 5a) changes every K6 run (own escape rate); ronde17-3 N1 checks K6 instead.
    const runs = baselineRuns().filter((b) => (b.variant === 0 || b.variant === 1) && !R17_3_VRIJGESTELD(b));
    expect(runs.length).toBeGreaterThan(40);
    for (const b of runs) {
      expect(fingerprint(playBaselineRun(b)), runKey(b)).toBe(stored.runs[runKey(b)]?.fingerprint);
      await yieldToWorker();
    }
  }, LONG);

  it('de engineversie en het runlogformaat blijven gelijk; een gewone run heeft geen spoor en geen plan', () => {
    expect(ENGINE_VERSION).toBe('0.6.0');
    const r = playScript(sc('K1'), (RUN_SCRIPTS.find((x) => x.id === 'K1-goed')!.actions) as Script);
    expect(Object.keys(r.runlog).sort()).toEqual(['actions', 'created', 'dt', 'end_reason', 'end_step', 'engine_version', 'format', 'layer', 'level', 'outcome_hash', 'scenario_id', 'scenario_version', 'seed', 'variant']);
    expect(r.trace).toBeNull();
    expect(r.follow).toBeNull();
  });
});

describe('ronde 8c.2 · H13 andere dt', () => {
  for (const dt of [0.5, 2]) {
    for (const id of ['V7-schadelijk', 'V5-goed', 'K1-goed']) {
      it(`H1, H2 en H4 bij dt ${dt}: ${id}`, async () => {
        const script = RUN_SCRIPTS.find((x) => x.id === id)!;
        const s = sc(script.scenario);
        const log = playScript(s, script.actions as Script, { dt }).runlog;
        expect(log.dt).toBe(dt);
        const base = mustBase(s, log);
        const vs = variantsOf(log, shockEnergies(base.original)).filter((v) => v.change.kind !== 'dosis');
        const states = originalStates(s, log, [...new Set(vs.map((v) => fromStep(log, v.change)))]);
        for (const v of vs) {
          checkVariant(`${id} dt ${dt}`, s, base, states, v);
          await yieldToWorker();
        }
      }, LONG);
    }
  }
});

