// Review R8c (issue #35), the app side. B1 every attempt has its own review; B2 an imported runlog keeps its own
// version, hash and replay check, and rewinding or a what-if starts from that file; B6 the line of a moved action that
// was not carried out names its planned time and the variant's end; B7 a shock in the panel is chosen from the energies
// the IC screen offers.
import { describe, expect, it } from 'vitest';
import { RUN_SCRIPTS, scenarioById } from '@dsim/content';
import { ENGINE_VERSION } from '@dsim/physio-engine';
import { playScript, ScenarioRunner, shockEnergies, type RunLog, type RunnerAction, type Scenario } from '@dsim/scenario';
import { earlierReviews, finalize, referenceRun, registerReview, reviewKey, reviewSource, rewindRun, runFromLog, whatIfChoices, whatIfFlagText, whatIfRun, type FinishedRun } from './session';

type Script = { t: number; action: RunnerAction }[];

/** V1, standard patient, no actions, ended at 0:10 (the reviewer's B1 run). */
function quiet(): FinishedRun {
  const r = new ScenarioRunner(scenarioById('V1') as Scenario);
  r.runFor(10);
  r.finish();
  return finalize(r, 'eigen run');
}

describe('R8c B1 · elke poging heeft een eigen beoordeling', () => {
  it('een teruggezette poging met dezelfde uitkomsthash deelt de sleutel niet met haar ouder', () => {
    const parent = quiet();
    const back = rewindRun(parent, 5);
    if (!back.ok) throw new Error(back.reason);
    back.runner.runFor(5);
    back.runner.finish();
    const child = finalize(back.runner, 'eigen run');
    // The reviewer's observation: the same outcome hash.
    expect(child.runner.runlog.outcome_hash).toBe(parent.runner.runlog.outcome_hash);
    expect(reviewKey(child)).not.toBe(reviewKey(parent));
    // And the label each review starts with is the attempt's own.
    expect(reviewSource(child).label).toBe(child.label);
    expect(reviewSource(parent).label).toBe(parent.label);
    expect(child.label).not.toBe(parent.label);
  });
  it('twee pogingen van begin tot eind met dezelfde uitkomst hebben elk een eigen sleutel', () => {
    expect(reviewKey(quiet())).not.toBe(reviewKey(quiet()));
  });
  it('een voorbeeldrun houdt haar sleutel (een eerder bewaarde beoordeling blijft gevonden)', () => {
    const a = referenceRun('V1-goed');
    expect(reviewKey(a)).toBe(`review.V1.${a.runner.runlog.outcome_hash}`);
    expect(reviewKey(referenceRun('V1-goed'))).toBe(reviewKey(a));
  });
});

/** The reviewer's B2 run: V1, standard patient, mute at step 0, ended at step 10. */
function b2Log(): RunLog {
  const r = new ScenarioRunner(scenarioById('V1') as Scenario);
  r.act({ type: 'mute' });
  r.runFor(10);
  r.finish();
  return structuredClone(r.runlog);
}

describe('R8c B2 · een ingelezen runlog houdt zijn eigen bewijs', () => {
  const cases: [string, (l: RunLog) => void, RegExp][] = [
    ['een andere hash', (l) => { l.outcome_hash = '00000000'; }, /mislukt/],
    ['een andere engineversie', (l) => { l.engine_version = '0.0.1'; }, /niet mogelijk.*0\.0\.1/],
    ['geen hash', (l) => { l.outcome_hash = null; }, /niet mogelijk.*uitkomsthash/],
  ];
  for (const [name, edit, re] of cases) {
    it(`${name}: versie, hash en controle uit het bestand; terugzetten en wat als weigeren`, () => {
      const log = b2Log();
      edit(log);
      const run = runFromLog(structuredClone(log), 'bestand');
      const src = reviewSource(run);
      expect(src.engine_version).toBe(log.engine_version);
      expect(src.outcome_hash).toBe(log.outcome_hash);
      expect(src.check.ok).toBe(false);
      expect(src.check.text).toMatch(re);
      const back = rewindRun(run, 5);
      expect(back.ok).toBe(false);
      const wi = whatIfRun(run, { kind: 'weglaten', index: 0 });
      expect(wi.ok).toBe(false);
    });
  }
  it('een ongewijzigd bestand: controle geslaagd, terugzetten en wat als kunnen', () => {
    const log = b2Log();
    const run = runFromLog(structuredClone(log), 'bestand');
    const src = reviewSource(run);
    expect(src.engine_version).toBe(ENGINE_VERSION);
    expect(src.outcome_hash).toBe(log.outcome_hash);
    expect(src.check).toMatchObject({ ok: true });
    expect(src.check.text).toMatch(/geslaagd/);
    expect(rewindRun(run, 5).ok).toBe(true);
    expect(whatIfRun(run, { kind: 'weglaten', index: 0 }).ok).toBe(true);
  });
});

describe('R8c B6 · de regel noemt de geplande tijd en het einde van de variant', () => {
  it('V8-schadelijk: compressies van 1:00 naar 20:00', () => {
    const script = RUN_SCRIPTS.find((x) => x.id === 'V8-schadelijk')!;
    const run = finalize(playScript(scenarioById('V8') as Scenario, script.actions as Script), 'eigen run');
    const index = run.runner.runlog.actions.findIndex((a) => a.action.type === 'cpr');
    const res = whatIfRun(run, { kind: 'verplaatsen', index, step: Math.round(1200 / run.runner.runlog.dt) });
    if (!res.ok) throw new Error(res.reason);
    const f = res.flags.find((x) => x.index === index)!;
    const text = whatIfFlagText(res, f);
    expect(text).toMatch(/20:00/);
    expect(text).toMatch(/10:40/);
    expect(text).not.toMatch(/01:00|1:00 /);
  });
});

describe('R8c B7 · de schokstanden in het paneel zijn die van het IC-scherm', () => {
  it('een schok biedt precies de energieën van de defibrillator aan', () => {
    const script = RUN_SCRIPTS.find((x) => x.id === 'V8-goed')!;
    const run = finalize(playScript(scenarioById('V8') as Scenario, script.actions as Script), 'eigen run');
    const shocks = whatIfChoices(run).filter((c) => c.dose?.unit === 'J');
    expect(shocks.length).toBeGreaterThan(0);
    for (const c of shocks) expect(c.dose?.options).toEqual(shockEnergies(run.runner));
    for (const c of whatIfChoices(run).filter((x) => x.dose && x.dose.unit !== 'J')) expect(c.dose?.options).toBeNull();
  });
});

describe('R8c tegenlezing T1 · een eerdere beoordeling bij dezelfde uitkomst blijft te vinden', () => {
  const memory = () => {
    const m = new Map<string, unknown>();
    return { load: <T,>(k: string, f: T) => (m.has(k) ? (m.get(k) as T) : f), save: (k: string, v: unknown) => { m.set(k, structuredClone(v)); return true; }, m };
  };
  const filled = { reviewer: 'x', general: 'alleen ouderrun', marks: [], scores: {} };
  it('een eigen run, daarna hetzelfde runlog ingelezen: de beoordeling van de eigen run wordt aangeboden, niet stil overgenomen', () => {
    const st = memory();
    const own = finalize(b2RunRunner(), 'eigen run');
    st.save(reviewKey(own), { ...filled, run_label: own.label });
    registerReview(own, st);
    const imp = runFromLog(structuredClone(own.runner.runlog), 'geïmporteerd: runlog-V1-1.json');
    expect(reviewKey(imp)).not.toBe(reviewKey(own));
    expect(earlierReviews(imp, st)).toEqual([{ key: reviewKey(own), label: own.label }]);
    expect(earlierReviews(own, st)).toEqual([]);
  });
  it('een beoordeling onder de oude sleutel (uitkomsthash) wordt ook gevonden; een lege niet', () => {
    const st = memory();
    const own = finalize(b2RunRunner(), 'eigen run');
    const legacy = `review.V1.${own.runner.runlog.outcome_hash}`;
    st.save(legacy, { ...filled, run_label: 'oud label' });
    expect(earlierReviews(own, st)).toEqual([{ key: legacy, label: 'oud label' }]);
    st.save(legacy, { reviewer: '', general: '', marks: [], scores: { a: { score: null, text: '' } } });
    expect(earlierReviews(own, st)).toEqual([]);
  });
});

function b2RunRunner(): ScenarioRunner {
  const r = new ScenarioRunner(scenarioById('V1') as Scenario);
  r.act({ type: 'mute' });
  r.runFor(10);
  r.finish();
  return r;
}
