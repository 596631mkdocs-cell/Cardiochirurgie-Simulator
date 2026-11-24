import { EXAM_LABEL, type ExamPart, optionLabel, type InterpretableTest } from '@dsim/physio-engine';
import { RUN_SCRIPTS, scenarioById, SCENARIOS } from '@dsim/content';
import { playScript, replay, ScenarioRunner, type Level, type RunLog, type Scenario, formularyItem } from '@dsim/scenario';
import { buildDebrief, scoreRun, type Debrief, type ScoreReport } from '@dsim/scoring';
import { load, save } from '../storage';

/** In-memory session: the running scenario and the last finished run (for debrief and review). */
export interface FinishedRun {
  scenario: Scenario;
  runner: ScenarioRunner;
  score: ScoreReport;
  debrief: Debrief;
  source: 'eigen run' | 'voorbeeldrun' | 'geïmporteerd';
  label: string;
  /** Highest simulation speed used during an own run (time scores are less comparable above 1×). */
  maxSpeed?: number;
}

let current: ScenarioRunner | null = null;
let last: FinishedRun | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** The scenario level that best fits the level chosen in the start menu. */
export function levelFor(s: Scenario, app: string): Level {
  if ((s.levels as string[]).includes(app)) return app as Level;
  if (app === 'mdo' && s.levels.includes('specialist')) return 'specialist';
  return s.levels.includes('aios') ? 'aios' : (s.levels[0] as Level);
}

let appLevel = 'aios';
/** Set by the UI when the user picks a level in the start menu. */
export function setAppLevel(l: string) {
  appLevel = l;
}

export function startScenario(id: string, level?: Level): ScenarioRunner {
  const s = scenarioById(id);
  if (!s) throw new Error(`Onbekend scenario ${id}`);
  current = new ScenarioRunner(s, { level: level ?? levelFor(s, appLevel) });
  emit();
  return current;
}

export function currentRunner(id?: string): ScenarioRunner | null {
  if (current && (!id || current.scenario.id === id)) return current;
  return null;
}

export function finalize(runner: ScenarioRunner, source: FinishedRun['source'] = 'eigen run', label?: string, opts: { maxSpeed?: number } = {}): FinishedRun {
  const score = scoreRun(runner.scenario, runner);
  const run: FinishedRun = {
    scenario: runner.scenario,
    runner,
    score,
    debrief: buildDebrief(runner.scenario, runner, score),
    source,
    label: label ?? `${runner.scenario.id} · ${source} · ${new Date().toLocaleString('nl-NL')}`,
    maxSpeed: opts.maxSpeed,
  };
  last = run;
  if (source === 'eigen run') storeRunlog(runner.runlog, run.label);
  emit();
  return run;
}

export function lastRun(): FinishedRun | null {
  return last;
}

export function referenceRun(scriptId: string): FinishedRun {
  const sc = RUN_SCRIPTS.find((s) => s.id === scriptId);
  if (!sc) throw new Error(`Onbekende voorbeeldrun ${scriptId}`);
  const s = scenarioById(sc.scenario) as Scenario;
  const r = playScript(s, sc.actions);
  const score = scoreRun(s, r);
  return { scenario: s, runner: r, score, debrief: buildDebrief(s, r, score), source: 'voorbeeldrun', label: sc.label };
}

export function runFromLog(log: RunLog, label: string): FinishedRun {
  const s = scenarioById(log.scenario_id);
  if (!s) throw new Error(`Scenario ${log.scenario_id} niet gevonden`);
  if (s.version !== log.scenario_version) throw new Error(`Runlog hoort bij scenarioversie ${log.scenario_version}, de app heeft ${s.version}`);
  const rep = replay(s, log);
  const score = scoreRun(s, rep.runner);
  return { scenario: s, runner: rep.runner, score, debrief: buildDebrief(s, rep.runner, score), source: 'geïmporteerd', label };
}

export function setLast(run: FinishedRun) {
  last = run;
  emit();
}

// Saved runlogs (local only, §11).
export interface SavedRun {
  label: string;
  log: RunLog;
}
export function savedRuns(): SavedRun[] {
  return load<SavedRun[]>('runs', []);
}
function storeRunlog(log: RunLog, label: string) {
  const runs = savedRuns();
  runs.unshift({ label, log });
  save('runs', runs.slice(0, 20));
}
export function deleteSavedRuns() {
  save('runs', []);
}

export { SCENARIOS, RUN_SCRIPTS };

/** Test hook for the end-to-end checks (fast-forward the running scenario); harmless in use. */
if (typeof window !== 'undefined') {
  (window as unknown as { dsim: unknown }).dsim = {
    runner: () => current,
    fastForward: (seconds: number) => current?.runFor(seconds),
    reference: (scriptId: string) => {
      const r = referenceRun(scriptId).runner;
      return { status: r.status, hash: r.runlog.outcome_hash, actions: r.runlog.actions.length };
    },
    scripts: () => RUN_SCRIPTS,
    blindTerms: () => Object.fromEntries(SCENARIOS.map((s) => [s.id, s.blind_terms])),
    examLabel: (part: ExamPart) => EXAM_LABEL[part],
    optionLabel: (test: InterpretableTest, id: string) => optionLabel(test, id),
    formulary: (id: string) => formularyItem(id),
  };
}
