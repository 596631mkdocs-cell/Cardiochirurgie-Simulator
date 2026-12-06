// Review R8c (issue #35), the scenario side. B3 engine events of one step go to the action that caused them, and an
// event of the step itself is shown once at its time; B4 a rhythm difference after the last step counts; B6 a moved
// action that was not carried out keeps its planned time; B7 a shock energy is one the IC screen offers; B8 two equal
// chance outcomes at one moment count as two.
import { describe, expect, it } from 'vitest';
import { diffEvents, prepareWhatIf, ScenarioRunner, shockEnergies, whatIf, type RunLog, type RunnerAction, type Scenario, type WhatIfBase, type WhatIfChange, type WhatIfResult } from '@dsim/scenario';
import { RUN_SCRIPTS, scenarioById } from '../index';
import { playScript } from '@dsim/scenario';

const sc = (id: string) => scenarioById(id) as Scenario;
const shock = { type: 'defibrillate', joules: 150, sync: false } as const;
const cooling = { type: 'cooling', targetC: 36 } as const;

function mustBase(s: Scenario, log: RunLog): WhatIfBase {
  const p = prepareWhatIf(s, log);
  if (!p.ok) throw new Error(p.reason);
  return p.base;
}
function must(base: WhatIfBase, change: WhatIfChange): WhatIfResult {
  const r = whatIf(base, change);
  if (!r.ok) throw new Error(`geweigerd: ${r.reason}`);
  return r;
}

/** The reviewer's V8 run: arrest alarm at 45 s, a shock at 70 s, at 100 s a shock and cooling in one step, end at 101 s. */
function reviewRun(order: 'schok-eerst' | 'koelen-eerst', dt = 1): ScenarioRunner {
  const run = new ScenarioRunner(sc('V8'), { dt });
  run.runFor(45);
  run.act({ type: 'rea_alarm' });
  run.runFor(25);
  run.act(shock);
  run.runFor(30);
  const both: RunnerAction[] = order === 'schok-eerst' ? [shock, cooling] : [cooling, shock];
  for (const a of both) run.act(a);
  run.step();
  run.finish();
  return run;
}

describe('R8c B3 · een enginemelding hoort bij de handeling die haar gaf', () => {
  for (const order of ['schok-eerst', 'koelen-eerst'] as const) {
    it(`koelen in dezelfde stap als de schok krijgt geen schokmelding en geen ROSC (${order})`, () => {
      const run = reviewRun(order);
      const base = mustBase(sc('V8'), run.runlog);
      const log = base.log.actions;
      const iShock = log.findIndex((a, k) => k > 1 && a.action.type === 'defibrillate');
      const iCool = log.findIndex((a) => a.action.type === 'cooling');
      const tr = base.original.trace!.actions;
      // In the run: the shock outcome belongs to the shock, cooling has no engine event of its own.
      expect(tr[iShock]!.events.join(' ')).toMatch(/Schok 150 J/);
      expect(tr[iCool]!.events).toEqual([]);
      for (const a of tr) expect((a?.events ?? []).join(' ')).not.toMatch(/ROSC/);
      const res = must(base, { kind: 'weglaten', index: iShock });
      // Cooling played out the same: it is not in the list of later actions that played out differently.
      expect(res.flags.map((f) => f.index)).not.toContain(iCool);
      for (const f of res.flags) expect([...f.original, ...f.variant].join(' ')).not.toMatch(/Schok|ROSC/);
      // The ROSC of the run is an event of that moment, shown once at its time.
      const rosc = res.events.filter((e) => /ROSC/.test(`${e.original ?? ''}${e.variant ?? ''}`));
      expect(rosc.length).toBe(1);
      expect(rosc[0]!.original).toMatch(/ROSC/);
      expect(rosc[0]!.variant).toBeNull();
    });
  }
});

describe('R8c B4 · een ritmeverschil na de laatste stap telt mee', () => {
  it('V8, dt 1: de run eindigt in sinusritme, de variant in VF met stilstand; het verschil staat op 1:40 (de stap waarin het ontstond; tegenlezing R8c.3 T2)', () => {
    const run = reviewRun('schok-eerst');
    const res = must(mustBase(sc('V8'), run.runlog), { kind: 'weglaten', index: 2 });
    expect(res.original.patient.rhythm.kind).toBe('sinus');
    expect(res.original.patient.arrest.active).toBe(false);
    expect(res.runner.patient.rhythm.kind).toBe('vf');
    expect(res.runner.patient.arrest.active).toBe(true);
    expect(res.rhythmFrom).toBe(100);
  });
  for (const dt of [0.5, 2]) {
    it(`dt ${dt}: rhythmFrom is gezet zodra een toestand verschilt, ook de eindtoestand`, () => {
      const run = reviewRun('schok-eerst', dt);
      const res = must(mustBase(sc('V8'), run.runlog), { kind: 'weglaten', index: 2 });
      const state = (r: ScenarioRunner) => `${r.patient.rhythm.kind}|${r.patient.arrest.active ? 1 : 0}`;
      const o = [...res.original.trace!.stateAt, state(res.original)];
      const v = [...res.runner.trace!.stateAt, state(res.runner)];
      const k = v.findIndex((x, i) => x !== o[i]);
      expect(res.rhythmFrom).toBe(k < 0 ? null : Math.max(0, k - 1) * dt);
      if (state(res.original) !== state(res.runner)) expect(res.rhythmFrom).not.toBeNull();
    });
  }
});

describe('R8c B6 · een verplaatste handeling die niet meer aan bod kwam, houdt haar geplande tijd', () => {
  it('V8-schadelijk: compressies van 1:00 naar 20:00, de variant eindigt eerder', () => {
    const script = RUN_SCRIPTS.find((x) => x.id === 'V8-schadelijk')!;
    const base = mustBase(sc('V8'), playScript(sc('V8'), script.actions as { t: number; action: RunnerAction }[]).runlog);
    const index = base.log.actions.findIndex((a) => a.action.type === 'cpr');
    const step = Math.round(1200 / base.log.dt);
    expect(step).toBeLessThan(base.log.end_step as number);
    const res = must(base, { kind: 'verplaatsen', index, step });
    const f = res.flags.find((x) => x.index === index)!;
    expect(f.kind).toBe('niet_uitgevoerd');
    expect(f.t).toBe(1200);
    expect(res.runner.t).toBeLessThan(1200);
  });
});

describe('R8c B7 · een schok in de variant is een stand die het IC-scherm aanbiedt', () => {
  for (const [label, variant] of [['volwassene of standaard', 0], ['een ander patiëntnummer', 3]] as const) {
    it(`alleen de aangeboden standen (${label})`, () => {
      const run = new ScenarioRunner(sc('V8'), { variant });
      run.runFor(45);
      run.act({ type: 'rea_alarm' });
      run.runFor(25);
      const offered = shockEnergies(run);
      run.act({ ...shock, joules: offered[1]! });
      run.runFor(10);
      run.finish();
      const base = mustBase(sc('V8'), run.runlog);
      const index = base.log.actions.findIndex((a) => a.action.type === 'defibrillate');
      for (const j of [offered[0]!, offered[2]!]) expect(whatIf(base, { kind: 'dosis', index, value: j }).ok, `${j} J`).toBe(true);
      const between = Math.round((offered[0]! + offered[1]!) / 2);
      for (const j of [between, Math.max(1, offered[0]! - 1), offered[2]! + 1, 1]) {
        if (offered.includes(j)) continue;
        const r = whatIf(base, { kind: 'dosis', index, value: j });
        expect(r.ok, `${j} J`).toBe(false);
        if (!r.ok) expect(r.reason).toContain(offered.join(', '));
      }
    });
  }
  it('een kind: de standen uit J/kg, en geen tussenwaarde', () => {
    const child = sc('K1');
    const run = new ScenarioRunner(child);
    const offered = shockEnergies(run);
    run.act({ ...shock, joules: offered[1]! });
    run.runFor(5);
    run.finish();
    const base = mustBase(child, run.runlog);
    expect(whatIf(base, { kind: 'dosis', index: 0, value: offered[2]! }).ok).toBe(true);
    expect(offered[1]! + 1).toBeLessThan(offered[2]!);
    for (const j of [offered[1]! + 1, Math.max(1, offered[0]! - 1) === offered[0] ? offered[2]! + 1 : offered[0]! - 1]) {
      expect(whatIf(base, { kind: 'dosis', index: 0, value: j }).ok, `${j} J`).toBe(false);
    }
  });
});

describe('R8c B8 · gelijke kansuitkomsten op één tijdstip tellen elk', () => {
  const e = (t: number, code: string, text = code) => ({ t, code, text });
  it('2→1, 1→2 en 2→2 met dezelfde uitkomstcode', () => {
    const two = [e(55, 'schok_zonder_succes', 'Schok A'), e(55, 'schok_zonder_succes', 'Schok B')];
    const one = [e(55, 'schok_zonder_succes', 'Schok A')];
    expect(diffEvents(two, one)).toEqual([{ t: 55, original: 'Schok B', variant: null }]);
    expect(diffEvents(one, two)).toEqual([{ t: 55, original: null, variant: 'Schok B' }]);
    expect(diffEvents(two, two)).toEqual([]);
  });
  it('de proef van de reviewer: V8, patiënt 4, twee schokken op 55 s, de tweede weggelaten', () => {
    const run = new ScenarioRunner(sc('V8'), { variant: 4 });
    run.runFor(55);
    run.act(shock);
    run.act(shock);
    run.runFor(2);
    run.finish();
    const base = mustBase(sc('V8'), run.runlog);
    const codes = (r: ScenarioRunner) => r.patient.events.filter((x) => x.t === 55 && x.code.startsWith('schok')).map((x) => x.code);
    const res = must(base, { kind: 'weglaten', index: 1 });
    const o = codes(res.original);
    const v = codes(res.runner);
    expect(o.length).toBe(2);
    expect(v.length).toBe(1);
    expect(res.chance.length).toBe(1);
    expect(res.chance[0]!.t).toBe(55);
    expect(res.chance[0]!.variant).toBeNull();
  });
});

describe('R8c tegenlezing T2 · wat de gewijzigde handeling zelf gaf', () => {
  it('V8-schadelijk: compressies naar 0:20, vóór de stilstand: de variant zegt dat er nog circulatie was', () => {
    const script = RUN_SCRIPTS.find((x) => x.id === 'V8-schadelijk')!;
    const base = mustBase(sc('V8'), playScript(sc('V8'), script.actions as { t: number; action: RunnerAction }[]).runlog);
    const res = must(base, { kind: 'verplaatsen', index: 0, step: 20 });
    expect(res.changeResult).not.toBeNull();
    expect(res.changeResult!.variant!.join(' ')).toMatch(/bij een patiënt met circulatie/);
    expect(res.changeResult!.original.join(' ')).not.toMatch(/bij een patiënt met circulatie/);
    expect(must(base, { kind: 'weglaten', index: 0 }).changeResult).toBeNull();
  });
});
