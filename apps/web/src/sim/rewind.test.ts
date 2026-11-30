// Round 8c.1 (docs/rondes/ronde-8c.md), the app side. W7 rewinding from the debrief opens the IC at the moment, with
// the state of the original; W8 nothing from after the moment (tips, urimeter); W9 honest labels; beslispunt 2 and 3:
// the origin in the runlog and the note on the score.
import { describe, expect, it } from 'vitest';
import { RUN_SCRIPTS, scenarioById } from '@dsim/content';
import { playScript, ScenarioRunner, type RunLog, type RunnerAction, type Scenario } from '@dsim/scenario';
import { bitDiff, RUNNER_SKIP, stateOf } from '../../../../content/test/bitdiff';
import {
  currentRunner, finalize, hourIndex, lastRewindStep, runFromLog, icuStartState, referenceRun, REWIND_EXPLAIN, rewindChoices, rewindLabel,
  rewindOrigin, rewindRun, rewoundNote, type FinishedRun,
} from './session';

type Script = { t: number; action: RunnerAction }[];
const mmssRe = (t: number) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;

/** The original run, played from 0:00 with its own actions up to step k (independent of the rewind code). */
function playTo(run: FinishedRun, k: number, onStep?: (r: ScenarioRunner) => void): ScenarioRunner {
  const log = run.runner.runlog;
  const byStep = new Map<number, RunnerAction[]>();
  for (const a of log.actions) byStep.set(a.step, [...(byStep.get(a.step) ?? []), a.action]);
  const r = new ScenarioRunner(run.scenario, { seed: log.seed, layer: log.layer, dt: log.dt, level: log.level, variant: log.variant ?? 0 });
  while (r.stepIndex < k) {
    for (const a of byStep.get(r.stepIndex) ?? []) r.act(a);
    r.step();
    onStep?.(r);
  }
  return r;
}

function ok(run: FinishedRun, step: number): ScenarioRunner {
  const res = rewindRun(run, step);
  if (!res.ok) throw new Error(res.reason);
  return res.runner;
}

describe('ronde 8c.1 · W7 terugzetten vanuit de debrief', () => {
  const run = referenceRun('V1-goed');
  const log = run.runner.runlog;

  it('de keuzes zijn de stappen met eigen handelingen, vóór het einde, met tijd en tekst', () => {
    const ch = rewindChoices(run);
    const steps = [...new Set(log.actions.map((a) => a.step))].filter((s) => s < (log.end_step as number));
    expect(ch.map((c) => c.step)).toEqual(steps);
    for (const c of ch) {
      expect(c.t).toBe(c.step * log.dt);
      expect(c.text.length).toBeGreaterThan(0);
    }
  });

  it('de IC krijgt de teruggezette runner; die is bit voor bit het origineel op het moment', () => {
    const k = log.actions[2]!.step;
    const r = ok(run, k);
    expect(currentRunner(run.scenario.id)).toBe(r);
    expect(r.stepIndex).toBe(k);
    expect(r.status).toBe('running');
    const ref = playTo(run, k);
    expect(bitDiff(stateOf(r), stateOf(ref), { skip: RUNNER_SKIP })).toBeNull();
  });

  it('de IC opent gepauzeerd en zonder overdracht; bij 0:00 met overdracht en niet gepauzeerd', () => {
    const r = ok(run, log.actions[0]!.step);
    expect(icuStartState(r)).toMatchObject({ paused: true, handover: false });
    const r0 = ok(run, 0);
    expect(icuStartState(r0)).toMatchObject({ paused: false, handover: true });
  });

  it('een geweigerd terugzetten geeft een reden en laat de lopende runner staan', () => {
    const before = currentRunner();
    const bad: FinishedRun = { ...run, runner: { ...run.runner, runlog: { ...log, engine_version: '0.0.1' } } as ScenarioRunner };
    const res = rewindRun(bad, 10);
    expect(res.ok).toBe(false);
    expect(res.ok ? '' : res.reason).toMatch(/engineversie/);
    expect(currentRunner()).toBe(before);
    const late = rewindRun(run, log.end_step as number);
    expect(late.ok ? '' : late.reason).toMatch(/einde/);
  });
});

describe('ronde 8c.1 · W8 geen resten van de toekomst', () => {
  it('tips van vóór en op het moment gelden als getoond, latere niet', () => {
    const s = scenarioById('V2') as Scenario;
    const A = playScript(s, (RUN_SCRIPTS.find((x) => x.id === 'V2-goed')!.actions as Script), { level: 'co-assistent' });
    const run = finalize(A, 'eigen run', 'V2 test');
    const hints = s.hints.map((h) => h.t_s);
    expect(hints).toContain(240);
    const r = ok(run, 240);
    const shown = icuStartState(r).hintsShown;
    expect([...shown].sort()).toEqual(hints.map((t, i) => (t <= 240 ? i : -1)).filter((i) => i >= 0));
    const r2 = ok(run, 239);
    expect([...icuStartState(r2).hintsShown]).not.toContain(hints.indexOf(240));
  });

  it('de urimeter van dit uur loopt door zoals in het origineel op 1×, ook na een uurgrens', () => {
    const s = scenarioById('V7') as Scenario;
    const script = RUN_SCRIPTS.find((x) => x.id === 'V7-goed')!.actions as Script;
    // The original at 1×: the screen renders every step and takes the urine at the first step of a new hour.
    const A = playScript(s, script);
    const run = finalize(A, 'eigen run', 'V7 test');
    for (const k of [300, 700, 1500]) {
      const r = ok(run, k);
      const start = playTo(run, 0);
      const ref = { idx: hourIndex(s, 0), cum: start.snap.urineCum };
      playTo(run, k, (o) => {
        const h = hourIndex(s, o.t);
        if (h !== ref.idx) { ref.idx = h; ref.cum = o.snap.urineCum; }
      });
      expect(icuStartState(r).hour, `stap ${k}`).toEqual(ref);
      expect(hourIndex(s, r.t)).toBe(ref.idx);
    }
    expect(hourIndex(s, 0)).not.toBe(hourIndex(s, 700));
  });

  it('heen en terug: terugzetten, verder spelen en eindigen, dan de nieuwe run terugzetten naar een eerder moment', () => {
    const run = referenceRun('K7-goed');
    const log = run.runner.runlog;
    const k = log.actions[3]!.step;
    const r = ok(run, k);
    r.act({ type: 'fluid_bolus', fluid: 'kristalloid', volumeMl: 50, durationS: 300 });
    r.runFor(200);
    r.finish('beëindigd');
    const second = finalize(r, 'eigen run', undefined, { maxSpeed: 2 });
    const k2 = log.actions[1]!.step;
    const a = ok(second, k2);
    const b = ok(run, k2);
    expect(bitDiff(stateOf(a), stateOf(b), { skip: RUNNER_SKIP })).toBeNull();
    expect(a.status).toBe('running');
    expect(a.log.some((e) => e.kind === 'systeem' && e.text.startsWith('Einde scenario'))).toBe(false);
  });
});

describe('ronde 8c.1 · W9 eerlijk labelen en de herkomst (beslispunt 2 en 3)', () => {
  const run = referenceRun('V8-goed');
  const log = run.runner.runlog;
  const k = log.actions[1]!.step;

  it('label en uitleg in de IC', () => {
    const r = ok(run, k);
    const o = rewindOrigin(r);
    expect(o).not.toBeNull();
    expect(rewindLabel(o!)).toBe(`Teruggezet vanaf ${mmssRe(k)} uit de voorbeeldrun ${run.label}`);
    expect(REWIND_EXPLAIN).toMatch(/patiënt/);
    expect(REWIND_EXPLAIN).toMatch(/toeval/);
    expect(REWIND_EXPLAIN).toMatch(/kansuitkomst/);
    expect(REWIND_EXPLAIN).toMatch(/vervallen/);
    expect(rewindOrigin(run.runner)).toBeNull();
  });

  it('na afronden: herkomst in het runlog, melding bij de score, hoogste snelheid telt mee', () => {
    const parent: FinishedRun = { ...run, maxSpeed: 8 };
    const r = ok(parent, k);
    r.runFor(60);
    r.finish('beëindigd');
    const done = finalize(r, 'eigen run', undefined, { maxSpeed: 1 });
    expect(done.runner.runlog.teruggezet).toEqual({ outcome_hash: log.outcome_hash, stap: k });
    expect(done.rewound).toMatchObject({ step: k, t: k * log.dt, parentLabel: run.label });
    expect(done.rewound?.parent).toBe(parent);
    expect(done.maxSpeed).toBe(8);
    expect(rewoundNote(done)).toBe(`Teruggezet vanaf ${mmssRe(k)}: niet vergelijkbaar met een poging van begin tot eind. Deze run telt niet mee in de leercurve.`);
    expect(rewoundNote(run)).toBeNull();
    expect(done.label).toMatch(/teruggezet vanaf/);
  });
});

describe('ronde 8c.1 · tegenlezing', () => {
  it('T1 een geïmporteerde teruggezette run houdt zijn herkomst en de melding bij de score', () => {
    const run = referenceRun('V8-goed');
    const r = ok(run, 55);
    r.runFor(60);
    r.finish('beëindigd');
    const done = finalize(r, 'eigen run');
    const imp = runFromLog(JSON.parse(JSON.stringify(done.runner.runlog)) as RunLog, 'geïmporteerd: x.json');
    expect(imp.runner.runlog.teruggezet).toEqual({ outcome_hash: run.runner.runlog.outcome_hash, stap: 55 });
    expect(rewoundNote(imp)).toMatch(/^Teruggezet vanaf 0:55: niet vergelijkbaar/);
    expect(JSON.parse(JSON.stringify(imp.runner.runlog)).teruggezet).toEqual(done.runner.runlog.teruggezet);
  });

  it('T5 het label noemt een voorbeeldrun of een geïmporteerde run bij naam, niet "je run"', () => {
    const ex = referenceRun('V8-goed');
    expect(rewindLabel(rewindOrigin(ok(ex, 55))!)).toBe(`Teruggezet vanaf 0:55 uit de voorbeeldrun ${ex.label}`);
    const own = finalize(playScript(ex.scenario, []), 'eigen run', 'V8 eigen');
    expect(rewindLabel(rewindOrigin(ok(own, 30))!)).toBe('Teruggezet vanaf 0:30 uit je run van V8 eigen');
  });

  it('T6 een run zonder geldig moment biedt geen tijd aan', () => {
    const s = scenarioById('V1') as Scenario;
    const empty = finalize(playScript(s, [], { maxSeconds: 0 }), 'eigen run', 'leeg');
    expect(empty.runner.runlog.end_step).toBe(0);
    expect(lastRewindStep(empty)).toBeNull();
    const run = referenceRun('K1-goed');
    expect(lastRewindStep(run)).toBe((run.runner.runlog.end_step as number) - 1);
  });

  it('T7 een MDO dat op het moment openstond, staat na terugzetten weer open', () => {
    const run = referenceRun('V4-goed');
    const mdo = run.runner.runlog.actions.find((a) => a.action.type === 'mdo');
    expect(mdo).toBeDefined();
    const r = ok(run, mdo!.step);
    expect(r.mdoOpen).not.toBeNull();
    expect(playTo(run, mdo!.step).mdoOpen).not.toBeNull();
    expect(ok(run, mdo!.step + 1).mdoOpen).toBeNull();
  });
});
