// Round 8c.1 (docs/rondes/ronde-8c.md): a finished IC run is set back exactly to a chosen moment. W1 the state at the
// moment is bit-exact the original's; W2 the same later actions give the same course, score and debrief; W3 the
// boundary of the moment; W4 refusals with a reason; W5 from the stored runlog and at another dt; W6 a complete new
// run, the original untouched; W11 the comparison helper itself can fail.
import { describe, expect, it } from 'vitest';
import { ENGINE_VERSION } from '@dsim/physio-engine';
import {
  playScript, prepareRewind, replay, rewind, rewindTo, ScenarioRunner, stepAt,
  type RunLog, type RunnerAction, type Scenario,
} from '@dsim/scenario';
import { buildDebrief, scoreRun } from '@dsim/scoring';
import { RUN_SCRIPTS, scenarioById } from '../index';
import { bitDiff, RUNNER_SKIP, stateOf } from './bitdiff';

type Script = { t: number; action: RunnerAction }[];
const sc = (id: string) => scenarioById(id) as Scenario;
const yieldToWorker = () => new Promise((r) => setTimeout(r, 0));

/** The original run once more, with a frozen copy of its state at each of the given steps (before that step's actions). */
function originalStates(s: Scenario, log: RunLog, steps: number[]): { states: Map<number, Record<string, unknown>>; end: ScenarioRunner } {
  const want = new Set(steps);
  const byStep = new Map<number, RunnerAction[]>();
  for (const a of log.actions) byStep.set(a.step, [...(byStep.get(a.step) ?? []), a.action]);
  const r = new ScenarioRunner(s, { seed: log.seed, layer: log.layer, dt: log.dt, level: log.level, variant: log.variant ?? 0 });
  const states = new Map<number, Record<string, unknown>>();
  const end = log.end_step ?? Number.POSITIVE_INFINITY;
  while (r.status === 'running' && r.stepIndex < end) {
    if (want.has(r.stepIndex)) states.set(r.stepIndex, stateOf(r));
    for (const a of byStep.get(r.stepIndex) ?? []) r.act(a);
    r.step();
  }
  if (r.status === 'running') r.finish(log.end_reason ?? 'beëindigd');
  return { states, end: r };
}

/** Continue a rewound runner with the original's actions from its own step on, as the original did. */
function playOn(r: ScenarioRunner, log: RunLog) {
  const byStep = new Map<number, RunnerAction[]>();
  for (const a of log.actions) if (a.step >= r.stepIndex) byStep.set(a.step, [...(byStep.get(a.step) ?? []), a.action]);
  const end = log.end_step ?? Number.POSITIVE_INFINITY;
  while (r.status === 'running' && r.stepIndex < end) {
    for (const a of byStep.get(r.stepIndex) ?? []) r.act(a);
    r.step();
  }
  if (r.status === 'running') r.finish(log.end_reason ?? 'beëindigd');
}

/** The moments of W1: step 1, each step with an action and the step after, halfway and one step before the end. */
function moments(log: RunLog): number[] {
  const end = log.end_step as number;
  const m = [1, Math.floor(end / 2), end - 1, ...log.actions.flatMap((a) => [a.step, a.step + 1])];
  return [...new Set(m)].filter((k) => k >= 0 && k < end).sort((a, b) => a - b);
}

function mustRewind(s: Scenario, log: RunLog, k: number): ScenarioRunner {
  const res = rewind(s, log, k);
  if (!res.ok) throw new Error(`terugzetten geweigerd: ${res.reason}`);
  return res.runner;
}

/** W1 and W2 for one finished run: every moment bit-exact; playing on bit-exact to the end. */
async function checkRun(s: Scenario, log: RunLog, ks = moments(log)) {
  const { states, end } = originalStates(s, log, ks);
  const prep = prepareRewind(s, log);
  if (!prep.ok) throw new Error(prep.reason);
  for (const k of ks) {
    const res = rewindTo(prep.source, k);
    if (!res.ok) throw new Error(`stap ${k}: ${res.reason}`);
    const r = res.runner;
    expect(r.stepIndex, `stap ${k}`).toBe(k);
    expect(bitDiff(stateOf(r), states.get(k), { skip: RUNNER_SKIP }), `${log.scenario_id} stap ${k}`).toBeNull();
    playOn(r, log);
    expect(bitDiff(stateOf(r), stateOf(end), { skip: RUNNER_SKIP }), `${log.scenario_id} vanaf stap ${k} tot het eind`).toBeNull();
    expect(r.runlog.outcome_hash).toBe(log.outcome_hash);
    await yieldToWorker();
  }
}

describe('ronde 8c.1 · W1 en W2 terugzetten is bit voor bit gelijk, daarna hetzelfde beloop', () => {
  for (const script of RUN_SCRIPTS) {
    it(`W1/W2 ${script.id}: elk moment gelijk, verder spelen gelijk tot het eind`, async () => {
      const s = sc(script.scenario);
      const A = playScript(s, script.actions as Script);
      await checkRun(s, A.runlog);
    });
  }

  it('W1/W2 bij drie vaste patiëntnummers', async () => {
    for (const id of ['V2-goed', 'K7-goed', 'V8-schadelijk']) {
      const script = RUN_SCRIPTS.find((x) => x.id === id)!;
      const s = sc(script.scenario);
      for (const variant of [17, 404, 9001]) {
        const A = playScript(s, script.actions as Script, { variant });
        expect(A.variant).toBe(variant);
        const log = A.runlog;
        await checkRun(s, log, [...new Set([1, log.actions[0]?.step ?? 1, Math.floor((log.end_step as number) / 2)])]);
      }
    }
  });

  it('W1/W2 op elk niveau dat de casus kent', async () => {
    for (const id of ['V1-goed', 'K1-goed', 'V5-goed']) {
      const script = RUN_SCRIPTS.find((x) => x.id === id)!;
      const s = sc(script.scenario);
      expect(s.levels.length).toBeGreaterThan(0);
      for (const level of s.levels) {
        const A = playScript(s, script.actions as Script, { level });
        expect(A.level).toBe(level);
        const log = A.runlog;
        await checkRun(s, log, [...new Set([1, log.actions[1]?.step ?? 1, (log.end_step as number) - 1])]);
      }
    }
  });

  it('W2 ook de score en de debrief zijn gelijk', () => {
    for (const id of ['V4-goed', 'K6-schadelijk', 'V7-goed']) {
      const script = RUN_SCRIPTS.find((x) => x.id === id)!;
      const s = sc(script.scenario);
      const A = playScript(s, script.actions as Script);
      const k = A.runlog.actions[1]?.step as number;
      const r = mustRewind(s, A.runlog, k);
      playOn(r, A.runlog);
      expect(bitDiff(structuredClone(scoreRun(s, r)), structuredClone(scoreRun(s, A))), `${id} score`).toBeNull();
      expect(bitDiff(structuredClone(buildDebrief(s, r, scoreRun(s, r))), structuredClone(buildDebrief(s, A, scoreRun(s, A)))), `${id} debrief`).toBeNull();
    }
  });
});

describe('ronde 8c.1 · W3 net vóór en net na een handeling', () => {
  const s = sc('V1');
  const both: Script = [
    { t: 100, action: { type: 'fluid_bolus', fluid: 'kristalloid', volumeMl: 100, durationS: 600 } },
    { t: 100, action: { type: 'lab_request', test: 'abg' } },
    { t: 300, action: { type: 'exam', part: 'huid' } },
  ];
  const A = playScript(s, both, { maxSeconds: 600 });
  const j = A.runlog.actions[0]!.step;

  it('twee handelingen in dezelfde stap', () => {
    expect(A.runlog.actions.filter((a) => a.step === j)).toHaveLength(2);
  });
  it('bij k = j horen ze bij de toekomst: niet in het runlog en niet in de wachtrij', () => {
    const r = mustRewind(s, A.runlog, j);
    expect(r.runlog.actions.filter((a) => a.step >= j)).toHaveLength(0);
    expect(r.queued()).toHaveLength(0);
  });
  it('bij k = j + 1 horen ze allebei bij het verleden', () => {
    const r = mustRewind(s, A.runlog, j + 1);
    expect(r.runlog.actions.filter((a) => a.step === j)).toHaveLength(2);
    expect(r.runlog.actions.filter((a) => a.step > j)).toHaveLength(0);
    expect(r.queued()).toHaveLength(0);
  });
  it('een tijd tussen twee stappen gaat naar de stap ervoor', () => {
    expect(stepAt(100, 1)).toBe(100);
    expect(stepAt(100.9, 1)).toBe(100);
    expect(stepAt(3, 0.5)).toBe(6);
    expect(stepAt(0.3, 0.1)).toBe(3);
    expect(stepAt(3.2, 0.5)).toBe(6);
  });
});

describe('ronde 8c.1 · W4 ongeldige momenten en runs', () => {
  const s = sc('K1');
  const script = RUN_SCRIPTS.find((x) => x.id === 'K1-goed')!;
  const A = playScript(s, script.actions as Script);
  const log = A.runlog;
  const end = log.end_step as number;
  const refused = (res: ReturnType<typeof rewind>) => (res.ok ? '' : res.reason);

  it('vóór de start en op of na het einde: geweigerd; één stap vóór het einde mag', () => {
    expect(refused(rewind(s, log, -1))).toMatch(/moment/i);
    expect(refused(rewind(s, log, end))).toMatch(/einde/i);
    expect(refused(rewind(s, log, end + 1))).toMatch(/einde/i);
    expect(rewind(s, log, end - 1).ok).toBe(true);
    expect(rewind(s, log, 0).ok).toBe(true);
    expect(refused(rewind(s, log, 2.5))).toMatch(/hele stap/i);
    expect(refused(rewind(s, log, Number.NaN))).toMatch(/moment/i);
  });
  it('ander scenario, andere scenarioversie, andere engineversie', () => {
    expect(refused(rewind(sc('V1'), log, 10))).toMatch(/scenario K1/);
    expect(refused(rewind(s, { ...log, scenario_version: `${log.scenario_version}-x` }, 10))).toMatch(/scenarioversie/);
    expect(refused(rewind(s, { ...log, engine_version: '0.0.1' }, 10))).toMatch(new RegExp(`engineversie 0\\.0\\.1.*${ENGINE_VERSION.replace(/\./g, '\\.')}`));
  });
  it('een run die niet is afgerond of geen uitkomsthash heeft', () => {
    expect(refused(rewind(s, { ...log, end_step: null }, 10))).toMatch(/niet afgerond/);
    expect(refused(rewind(s, { ...log, outcome_hash: null }, 10))).toMatch(/uitkomsthash/);
  });
  it('een runlog waarvan de replay afwijkt', () => {
    // The same run without its actions: another course, so the stored outcome hash no longer fits. (Shifting one action
    // by a step, or another seed, kept the hash of K1-goed: the hash covers the physiology and lab values, not all state.)
    const tampered: RunLog = { ...structuredClone(log), actions: [] };
    expect(refused(rewind(s, tampered, 10))).toMatch(/replay wijkt af/i);
  });
  it('geweigerd geeft geen runner', () => {
    const res = rewind(s, log, end);
    expect(res.ok).toBe(false);
    expect('runner' in res).toBe(false);
  });
});

describe('ronde 8c.1 · W5 uit opgeslagen runlog en bij andere dt', () => {
  it('na de JSON-rondgang (zoals bewaard en geëxporteerd) gelijk aan terugzetten uit het geheugen', () => {
    for (const id of ['V3-goed', 'V8-goed']) {
      const script = RUN_SCRIPTS.find((x) => x.id === id)!;
      const s = sc(script.scenario);
      const A = playScript(s, script.actions as Script);
      const stored = JSON.parse(JSON.stringify(A.runlog)) as RunLog;
      for (const k of [1, A.runlog.actions[2]!.step, (A.runlog.end_step as number) - 1]) {
        const a = mustRewind(s, A.runlog, k);
        const b = mustRewind(s, stored, k);
        expect(bitDiff(stateOf(a), stateOf(b), { skip: RUNNER_SKIP }), `${id} stap ${k}`).toBeNull();
      }
    }
  });
  it('bij dt 0,5 en dt 2 net zo exact', async () => {
    for (const dt of [0.5, 2]) {
      const script = RUN_SCRIPTS.find((x) => x.id === 'K1-goed')!;
      const s = sc(script.scenario);
      const A = playScript(s, script.actions as Script, { dt });
      expect(A.runlog.dt).toBe(dt);
      const log = A.runlog;
      await checkRun(s, log, [...new Set([1, log.actions[0]!.step, log.actions[0]!.step + 1, (log.end_step as number) - 1])]);
    }
  });
});

describe('ronde 8c.1 · W6 nieuwe run is los van het origineel', () => {
  const script = RUN_SCRIPTS.find((x) => x.id === 'V2-goed')!;
  const s = sc(script.scenario);
  const A = playScript(s, script.actions as Script);
  const before = structuredClone(stateOf(A));
  const k = A.runlog.actions[3]!.step;
  const r = mustRewind(s, A.runlog, k);

  it('het runlog van de nieuwe run bevat de handelingen van vóór het moment met hun stap en tijd, en de herkomst', () => {
    const prefix = A.runlog.actions.filter((a) => a.step < k);
    expect(prefix.length).toBeGreaterThan(0);
    expect(bitDiff(structuredClone(r.runlog.actions), structuredClone(prefix))).toBeNull();
    expect(r.runlog.teruggezet).toEqual({ outcome_hash: A.runlog.outcome_hash, stap: k });
    for (let i = 0; i < prefix.length; i++) {
      expect(r.runlog.actions[i]!.action).not.toBe(prefix[i]!.action);
      expect(r.runlog.actions[i]).not.toBe(prefix[i]);
    }
  });
  it('anders verder spelen: de replay van het nieuwe runlog geeft de nieuwe uitkomst; het origineel blijft gelijk', () => {
    r.act({ type: 'fluid_bolus', fluid: 'kristalloid', volumeMl: 200, durationS: 300 });
    r.runFor(300);
    r.finish('beëindigd');
    const rep = replay(s, JSON.parse(JSON.stringify(r.runlog)) as RunLog);
    expect(rep.identical).toBe(true);
    expect(r.runlog.outcome_hash).not.toBe(A.runlog.outcome_hash);
    expect(bitDiff(stateOf(A), before)).toBeNull();
    // Changing the new run's own copy of an earlier action does not reach the original.
    (r.runlog.actions[0]!.action as unknown as Record<string, unknown>).probe = 1;
    expect('probe' in A.runlog.actions[0]!.action).toBe(false);
  });
  it('de herkomst verandert niets aan replay van oude runlogs zonder het veld', () => {
    const old = JSON.parse(JSON.stringify(A.runlog)) as RunLog;
    expect('teruggezet' in old).toBe(false);
    expect(replay(s, old).identical).toBe(true);
  });
});

describe('ronde 8c.1 · W11 de vergelijkingshulp kan falen', () => {
  const base = { a: 1, b: [1, 2, { c: 3 }], s: new Set([1, 2]), m: new Map([['x', 1]]), n: Number.NaN, z: 0, t: 'x' };
  const copy = () => structuredClone(base);
  it('gelijk is gelijk, ook NaN', () => {
    expect(bitDiff(base, copy())).toBeNull();
  });
  it('één gewijzigde waarde, diep', () => {
    const c = copy();
    (c.b[2] as { c: number }).c = 3.0000000000000004;
    expect(bitDiff(base, c)).toMatch(/\.b\.2\.c/);
  });
  it('NaN tegen null, −0 tegen 0', () => {
    expect(bitDiff(base, { ...copy(), n: null })).toMatch(/\.n/);
    expect(bitDiff(base, { ...copy(), z: -0 })).toMatch(/\.z/);
  });
  it('een extra element in een Set, een andere waarde in een Map, een ontbrekende sleutel', () => {
    const c1 = copy();
    c1.s.add(3);
    expect(bitDiff(base, c1)).toMatch(/\.s/);
    const c2 = copy();
    c2.m.set('x', 2);
    expect(bitDiff(base, c2)).toMatch(/\.m/);
    const { t: _t, ...c3 } = copy();
    expect(bitDiff(base, c3)).toMatch(/sleutels/);
  });
  it('de uitzonderingen gelden alleen voor scenario, aanmaaktijd en herkomst', () => {
    expect(RUNNER_SKIP('.scenario')).toBe(true);
    expect(RUNNER_SKIP('.runlog.created')).toBe(true);
    expect(RUNNER_SKIP('.runlog.teruggezet')).toBe(true);
    expect(RUNNER_SKIP('.runlog.actions')).toBe(false);
    expect(RUNNER_SKIP('.labRng')).toBe(false);
  });
});
