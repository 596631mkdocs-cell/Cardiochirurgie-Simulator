// Round 8c.2 (docs/rondes/ronde-8c.md), the app side. H9 a second variant leaves nothing of the first; H10 the panel's
// choices and numbers come from the same runner objects (lesson 1); H11 honest labels: a model computation, no score,
// "the same outcome in the model", never "safe"; a refusal does not look like a result.
import { describe, expect, it } from 'vitest';
import { RUN_SCRIPTS, scenarioById } from '@dsim/content';
import { doseField, playScript, ScenarioRunner, type RunnerAction, type Scenario } from '@dsim/scenario';
import { bitDiff } from '../../../../content/test/bitdiff';
import {
  currentWhatIf, finalize, lastRun, referenceRun, savedRuns, WHATIF_EXPLAIN, WHATIF_LABEL, whatIfChoices, whatIfRun, whatIfSummary,
  type FinishedRun,
} from './session';

type Script = { t: number; action: RunnerAction }[];

function own(id: string): FinishedRun {
  const script = RUN_SCRIPTS.find((x) => x.id === id)!;
  const s = scenarioById(script.scenario) as Scenario;
  return finalize(playScript(s, script.actions as Script), 'eigen run');
}

describe('ronde 8c.2 · H10 de keuzes in het paneel', () => {
  it('elke eigen handeling vóór het einde, met tijd, tekst en (als ze er een heeft) de dosis', () => {
    const run = own('V8-goed');
    const log = run.runner.runlog;
    const ch = whatIfChoices(run);
    expect(ch.map((c) => c.index)).toEqual(log.actions.map((_, i) => i));
    for (const c of ch) {
      const a = log.actions[c.index]!;
      expect(c.t).toBe(a.t);
      expect(c.text.length).toBeGreaterThan(3);
      const f = doseField(a.action);
      if (f) expect(c.dose).toMatchObject({ field: f, value: (a.action as unknown as Record<string, number>)[f] });
      else expect(c.dose).toBeNull();
    }
    expect(ch.some((c) => c.dose !== null)).toBe(true);
  });
});

describe('ronde 8c.2 · H10 de getallen komen uit dezelfde runners', () => {
  it('eindstatus, tijd, HF, MAP, SpO2 en lactaat van run en variant', () => {
    const run = own('V8-schadelijk');
    const res = whatIfRun(run, { kind: 'weglaten', index: 0 });
    if (!res.ok) throw new Error(res.reason);
    const sum = whatIfSummary(res);
    for (const [side, r] of [[sum.run, res.original], [sum.variant, res.runner]] as const) {
      expect(side.t).toBe(r.t);
      expect(side.hr).toBe(r.display.hr);
      expect(side.map).toBe(r.display.map);
      expect(side.spo2).toBe(r.display.spo2);
      expect(side.lactate).toBe(r.snap.lactate);
    }
    expect(sum.variant.status).toMatch(/^overleden op \d+:\d\d$/);
    expect(sum.run.status).toMatch(/^overleden op \d+:\d\d$/);
    expect(sum.same).toBe(false);
  });

  it('de oorspronkelijke kant is dezelfde runner als de run in de debrief, aan het eind', () => {
    const run = own('K1-goed');
    const res = whatIfRun(run, { kind: 'weglaten', index: 1 });
    if (!res.ok) throw new Error(res.reason);
    const sum = whatIfSummary(res);
    expect(sum.run.hr).toBe(run.runner.display.hr);
    expect(sum.run.map).toBe(run.runner.display.map);
    expect(sum.run.lactate).toBe(run.runner.snap.lactate);
    expect(sum.run.t).toBe(run.runner.t);
  });
});

describe('ronde 8c.2 · H9 een tweede variant laat niets van de eerste achter', () => {
  it('na A en B is alleen B er, en B is gelijk aan B alleen', () => {
    const run = own('V4-goed');
    const a = whatIfRun(run, { kind: 'weglaten', index: 2 });
    expect(a.ok).toBe(true);
    expect(currentWhatIf(run)).toBe(a);
    const b = whatIfRun(run, { kind: 'verplaatsen', index: 1, step: 5 });
    if (!b.ok) throw new Error(b.reason);
    expect(currentWhatIf(run)).toBe(b);
    const fresh = own('V4-goed');
    const b2 = whatIfRun(fresh, { kind: 'verplaatsen', index: 1, step: 5 });
    if (!b2.ok) throw new Error(b2.reason);
    const strip = (r: typeof b) => (r.ok ? structuredClone({ flags: r.flags, chance: r.chance, end: r.end, sum: whatIfSummary(r) }) : null);
    expect(bitDiff(strip(b), strip(b2))).toBeNull();
  });

  it('T5 na een weigering staat er geen uitkomst meer: de vorige hoort niet bij de nieuwe keuze', () => {
    const run = own('V4-goed');
    expect(whatIfRun(run, { kind: 'weglaten', index: 2 }).ok).toBe(true);
    const bad = whatIfRun(run, { kind: 'verplaatsen', index: 2, step: -5 });
    expect(bad.ok).toBe(false);
    expect('runner' in bad).toBe(false);
    expect(currentWhatIf(run)).toBeNull();
  });
});

describe('ronde 8c.2 · H11 eerlijk labelen', () => {
  it('het label en de uitleg', () => {
    expect(WHATIF_LABEL).toMatch(/modelberekening met placeholderwaarden, geen voorspelling/);
    expect(WHATIF_EXPLAIN).toMatch(/dezelfde seconden/);
    expect(WHATIF_EXPLAIN).toMatch(/anders bij ligt/);
    expect(WHATIF_EXPLAIN).toMatch(/toeval/);
    expect(WHATIF_EXPLAIN).toMatch(/kansuitkomst/);
    expect(WHATIF_EXPLAIN).toMatch(/niet verder dan je eigen run/);
  });

  it('zonder verschil in afloop: "in het model dezelfde afloop", nooit "veilig" of "had niet uitgemaakt"', () => {
    const run = own('V5-goed');
    const exam = run.runner.runlog.actions.findIndex((a) => a.action.type === 'exam');
    const res = whatIfRun(run, { kind: 'weglaten', index: exam });
    if (!res.ok) throw new Error(res.reason);
    const sum = whatIfSummary(res);
    expect(sum.same).toBe(true);
    expect(sum.headline).toMatch(/^In het model dezelfde afloop/);
    for (const text of [sum.headline, sum.run.status, sum.variant.status, WHATIF_EXPLAIN, WHATIF_LABEL]) expect(text).not.toMatch(/veilig|niet uitgemaakt|maakt niet uit/i);
  });

  it('T1 een run die je zelf beëindigde: zonder verschil "dezelfde afloop"', () => {
    const script = RUN_SCRIPTS.find((x) => x.id === 'V5-goed')!;
    const s = scenarioById('V5') as Scenario;
    const r = new ScenarioRunner(s);
    while (r.t < 300) {
      for (const a of script.actions) if (a.t === r.t) r.act(a.action as RunnerAction);
      r.step();
    }
    r.finish('beëindigd');
    const run = finalize(r, 'eigen run');
    const index = r.runlog.actions.findIndex((a) => a.action.type === 'lab_request');
    const res = whatIfRun(run, { kind: 'weglaten', index });
    if (!res.ok) throw new Error(res.reason);
    const sum = whatIfSummary(res);
    expect(sum.same).toBe(true);
    expect(sum.headline).toMatch(/^In het model dezelfde afloop/);
    const other = whatIfRun(run, { kind: 'weglaten', index: 0 });
    if (!other.ok) throw new Error(other.reason);
    expect(whatIfSummary(other).headline).toMatch(/^In het model/);
  });

  it('niet verder doorgerekend heet zo, niet gestabiliseerd of beëindigd', () => {
    const run = own('V1-goed');
    const res = whatIfRun(run, { kind: 'weglaten', index: 0 });
    if (!res.ok) throw new Error(res.reason);
    const sum = whatIfSummary(res);
    expect(sum.variant.status).toMatch(/^niet verder doorgerekend dan je run \(\d+:\d\d\)$/);
    expect(sum.variant.status).not.toMatch(/gestabiliseerd|beëindigd/);
    expect(sum.headline).toMatch(/^In het model een andere afloop/);
  });

  it('een variant krijgt geen score, geen debrief en wordt niet bewaard', () => {
    const run = own('V8-goed');
    const before = savedRuns().length;
    const res = whatIfRun(run, { kind: 'weglaten', index: 1 });
    expect(res.ok).toBe(true);
    expect(lastRun()).toBe(run);
    expect(savedRuns().length).toBe(before);
    expect(res).not.toHaveProperty('score');
    expect(res).not.toHaveProperty('debrief');
  });

  it('ook vanuit een voorbeeldrun', () => {
    const run = referenceRun('V2-goed');
    const res = whatIfRun(run, { kind: 'weglaten', index: 0 });
    expect(res.ok).toBe(true);
  });
});
