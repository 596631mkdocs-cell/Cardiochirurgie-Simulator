import { defaultRegister, resolveParameters, applyOverrides, profileDefaults, type Population } from '@dsim/parameters';
import { createPatient, step, snapshot, type EngineAction, type InitialConditions, type Layer, type PatientState } from '../src';

export function makePatient(opts: {
  population?: Population;
  layer?: Exclude<Layer, 'L0'>;
  overrides?: Record<string, number>;
  initial?: InitialConditions;
  reflex?: boolean;
  seed?: number;
} = {}): PatientState {
  const reg = defaultRegister();
  const population = opts.population ?? 'volwassene';
  const d = profileDefaults(reg, population);
  let r = resolveParameters(reg, { population, ageYears: d.ageYears, weightKg: d.weightKg });
  r = applyOverrides(r, opts.overrides, 'test');
  return createPatient({
    layer: opts.layer ?? 'L1', population, ageYears: d.ageYears, weightKg: d.weightKg, heightCm: d.heightCm,
    values: r.values, seed: opts.seed ?? 1, reflex: opts.reflex ?? true, initial: opts.initial,
  });
}

/** Run for `seconds` with optional actions at given times (s). */
export function run(s: PatientState, seconds: number, actions: { t: number; a: EngineAction }[] = [], dt = 1): PatientState {
  let cur = s;
  const t0 = s.t;
  const n = Math.round(seconds / dt);
  for (let i = 0; i < n; i++) {
    const now = cur.t;
    const due = actions.filter((x) => Math.abs(t0 + x.t - now) < dt / 2).map((x) => x.a);
    cur = step(cur, dt, due);
  }
  return cur;
}

export const snap = snapshot;
