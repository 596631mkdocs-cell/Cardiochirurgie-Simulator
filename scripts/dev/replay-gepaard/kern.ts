// Paired replay (measurement for R8c, "overdraagbaarheid"): replay one runlog step by step and keep a fingerprint of the
// whole state after every step. Pure: runs the same in Node and in a browser (see browser.ts and build.mjs).
import { hashString, playScript, ScenarioRunner, type RunLog, type RunnerAction, type Scenario } from '../../../packages/scenario/src';

export interface Vingerafdruk {
  omgeving: string;
  scenario: string;
  stappen: number;
  /** Per step k: the hash of the state after step k (patient, snapshot, monitor and display). */
  perStap: string[];
  /** The hash of the state before step 0. */
  start: string;
  uitkomst: string;
  bewaard: string | null;
  gelijk: boolean | null;
}

/**
 * Everything the runner carries between steps (patient, snapshot, monitor, display, orders, labs, log, trend, runlog,
 * chance states), so that no hidden difference can wait unseen until a later step. Left out: the scenario itself (the
 * same input in every environment) and the moment the runlog was made (`created`, a clock time).
 */
export function staat(r: ScenarioRunner): unknown {
  return JSON.parse(JSON.stringify(r, (k, v: unknown) => (k === 'scenario' || k === 'created' ? undefined : v)));
}

function stapper(scenario: Scenario, log: RunLog) {
  const r = new ScenarioRunner(scenario, { seed: log.seed, layer: log.layer, dt: log.dt, level: log.level, variant: log.variant ?? 0 });
  const byStep = new Map<number, RunnerAction[]>();
  for (const a of log.actions) byStep.set(a.step, [...(byStep.get(a.step) ?? []), a.action]);
  const end = log.end_step ?? Number.POSITIVE_INFINITY;
  return {
    r,
    klaar: () => !(r.status === 'running' && r.stepIndex < end),
    stap: () => {
      for (const a of byStep.get(r.stepIndex) ?? []) r.act(structuredClone(a));
      r.step();
    },
    sluit: () => {
      if (r.status === 'running') r.finish((log.end_reason as Parameters<ScenarioRunner['finish']>[0]) ?? 'beëindigd');
    },
  };
}

/** Replay as `replay()` does, with a fingerprint per step. */
export function vingerafdruk(scenario: Scenario, log: RunLog, omgeving: string): Vingerafdruk {
  const s = stapper(scenario, log);
  const start = hashString(JSON.stringify(staat(s.r)));
  const perStap: string[] = [];
  while (!s.klaar()) {
    s.stap();
    perStap.push(hashString(JSON.stringify(staat(s.r))));
  }
  s.sluit();
  const uitkomst = s.r.outcomeHash();
  return { omgeving, scenario: scenario.id, stappen: perStap.length, perStap, start, uitkomst, bewaard: log.outcome_hash, gelijk: log.outcome_hash ? uitkomst === log.outcome_hash : null };
}

/** The full state after step k (k = -1: before step 0), with every number as JSON writes it (exact for doubles). */
export function staatNa(scenario: Scenario, log: RunLog, k: number): unknown {
  const s = stapper(scenario, log);
  for (let i = 0; i <= k && !s.klaar(); i++) s.stap();
  return JSON.parse(JSON.stringify(staat(s.r)));
}

/** The first step where two fingerprints differ (-1: already the start), or null. */
export function eersteVerschil(a: Vingerafdruk, b: Vingerafdruk): number | null {
  if (a.start !== b.start) return -1;
  const n = Math.max(a.perStap.length, b.perStap.length);
  for (let k = 0; k < n; k++) if (a.perStap[k] !== b.perStap[k]) return k;
  return null;
}

/** Every path where two JSON values differ, with both values. */
export function verschillen(a: unknown, b: unknown, pad = ''): { pad: string; a: unknown; b: unknown }[] {
  if (Object.is(a, b)) return [];
  if (typeof a === 'object' && a !== null && typeof b === 'object' && b !== null) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...keys].flatMap((k) => verschillen((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], `${pad}.${k}`));
  }
  return [{ pad, a, b }];
}

const MATH_FNS = ['pow', 'exp', 'log', 'log10', 'log2', 'log1p', 'expm1', 'sqrt', 'cbrt', 'sin', 'cos', 'tan', 'atan', 'atan2', 'tanh', 'sinh', 'cosh', 'asin', 'acos', 'hypot'] as const;

/**
 * Every call of a Math function during step k, with arguments and result as exact JSON. Comparing two environments
 * call by call shows the first operation that gives another double for the same input.
 */
export function mathAanroepen(scenario: Scenario, log: RunLog, k: number): { f: string; args: number[]; uit: number }[] {
  const calls: { f: string; args: number[]; uit: number }[] = [];
  const m = Math as unknown as Record<string, (...a: number[]) => number>;
  const orig = Object.fromEntries(MATH_FNS.map((f) => [f, m[f] as (...a: number[]) => number]));
  const wrap = () => { for (const f of MATH_FNS) m[f] = (...a: number[]) => { const uit = (orig[f] as (...a: number[]) => number)(...a); calls.push({ f, args: a, uit }); return uit; }; };
  // k = -1: the calls while the runner is made (the start state).
  if (k < 0) wrap();
  try {
    const s = stapper(scenario, log);
    if (k >= 0) {
      for (let i = 0; i < k && !s.klaar(); i++) s.stap();
      wrap();
      s.stap();
    }
  } finally {
    for (const f of MATH_FNS) m[f] = orig[f] as (...a: number[]) => number;
  }
  return calls;
}

/** Every distinct Math call of a whole replay (function, arguments, result), for evaluating them again elsewhere. */
export function alleMathAanroepen(scenario: Scenario, log: RunLog): Map<string, number> {
  const s = stapper(scenario, log);
  const seen = new Map<string, number>();
  const m = Math as unknown as Record<string, (...a: number[]) => number>;
  const orig = Object.fromEntries(MATH_FNS.map((f) => [f, m[f] as (...a: number[]) => number]));
  for (const f of MATH_FNS) m[f] = (...a: number[]) => { const uit = (orig[f] as (...a: number[]) => number)(...a); seen.set(`${f}|${JSON.stringify(a)}`, uit); return uit; };
  try {
    while (!s.klaar()) s.stap();
  } finally {
    for (const f of MATH_FNS) m[f] = orig[f] as (...a: number[]) => number;
  }
  return seen;
}

/** Evaluate recorded calls again here; per function: how many, and the ones that give another double. */
export function herreken(calls: [string, number][]): { perFunctie: Record<string, { n: number; anders: number }>; anders: { f: string; args: number[]; daar: number; hier: number }[] } {
  const m = Math as unknown as Record<string, (...a: number[]) => number>;
  const perFunctie: Record<string, { n: number; anders: number }> = {};
  const anders: { f: string; args: number[]; daar: number; hier: number }[] = [];
  for (const [key, daar] of calls) {
    const [f, a] = key.split('|') as [string, string];
    const args = JSON.parse(a) as number[];
    const hier = (m[f] as (...a: number[]) => number)(...args);
    const c = (perFunctie[f] ??= { n: 0, anders: 0 });
    c.n++;
    if (!Object.is(hier, daar)) {
      c.anders++;
      anders.push({ f, args, daar, hier });
    }
  }
  return { perFunctie, anders };
}

/**
 * Scope: every example run and every case without actions, played here; per run the outcome hash. Comparing the
 * lists of two environments shows how many runs replay the same.
 */
export function reikwijdte(scripts: { id: string; scenario: string; actions: unknown[] }[], scenarios: Scenario[]): Record<string, string> {
  const out: Record<string, string> = {};
  const kort = (r: ScenarioRunner) => {
    const last = r.trend[r.trend.length - 1];
    return `${r.runlog.outcome_hash} ${r.status} ${r.runlog.end_step} map=${last?.map} lact=${last?.lactate}`;
  };
  for (const sc of scenarios) out[`${sc.id} zonder handelingen`] = kort(playScript(sc, []));
  for (const s of scripts) {
    const sc = scenarios.find((x) => x.id === s.scenario);
    if (sc) out[s.id] = kort(playScript(sc, s.actions as { t: number; action: RunnerAction }[]));
  }
  return out;
}
