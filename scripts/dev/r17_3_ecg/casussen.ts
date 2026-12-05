// Round 17.3a (measurement, no product code): the engine states the 12-lead prototype is drawn from.
// Per case (variant 0, no treatment): t = 0 and the first rhythm change (runner stepped until
// runner.patient.rhythm.kind changes, at most MAX_S seconds). Two extra moments show pacing in K6.
import { SCENARIOS } from '../../../content/index';
import { ScenarioRunner, type RunnerAction } from '../../../packages/scenario/src/index';
import type { EcgInput } from './model';

const MAX_S = 1800;
/** Seconds of pacing before the paced moment is sampled (structural: lets the engine settle on the paced rate). */
const PACED_SETTLE_S = 30;

export interface Moment {
  caseId: string;
  label: string;
  t: number;
  /** Seed of the run; the ECG stream derives from it and from the moment label (in the app: the lab id). */
  seed: number;
  input: EcgInput;
  population: string;
  ageYears: number;
}

/** What a stored ECG result holds today (measurement.ts, case 'ecg'), read from the runner at this moment. */
export function ecgInput(r: ScenarioRunner): EcgInput {
  const s = r.snap;
  const p = r.patient;
  const rhythm = s.rhythm;
  return {
    rhythm, hr: s.hr, paced: s.paced, pacing: p.support.pacing.mode, cpr: s.cpr,
    ischemia: p.ischemia > p.p.adv.isch.onset && rhythm !== 'vf' && rhythm !== 'asystole',
    pacedAtria: s.pacedAtria, atrialRate: s.atrialRate, ...(s.pacingBlock ? { pacingBlock: s.pacingBlock } : {}),
  };
}

function moment(r: ScenarioRunner, label: string): Moment {
  const sc = r.scenario;
  return { caseId: sc.id, label, t: r.t, seed: r.runlog.seed, input: ecgInput(r), population: sc.population_profile.population, ageYears: sc.patient.age_years };
}

export function moments(): Moment[] {
  const out: Moment[] = [];
  for (const sc of SCENARIOS) {
    const r = new ScenarioRunner(sc, { variant: 0 });
    out.push(moment(r, 'start'));
    const k0 = r.patient.rhythm.kind;
    while (r.patient.rhythm.kind === k0 && r.t < MAX_S && r.status === 'running') r.step();
    if (r.patient.rhythm.kind !== k0) out.push(moment(r, 'omslag'));
  }
  // Pacing is what K6 is about: the same design has to carry the paced pictures.
  const k6 = SCENARIOS.find((s) => s.id === 'K6');
  if (k6) {
    for (const [label, act] of [
      ['DDD', { type: 'pacing_set', mode: 'DDD', rate: 150 }],
      ['VVI', { type: 'pacing_set', mode: 'VVI', rate: 120 }],
    ] as const) {
      const r = new ScenarioRunner(k6, { variant: 0 });
      while (r.patient.rhythm.kind === 'sinus' && r.t < MAX_S && r.status === 'running') r.step();
      r.act(act as unknown as RunnerAction);
      r.runFor(PACED_SETTLE_S);
      out.push(moment(r, label));
    }
  }
  return out;
}
