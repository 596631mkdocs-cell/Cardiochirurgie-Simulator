import { DienstPresetSchema, ScenarioSchema, type DienstPreset, type Scenario, type RunnerAction } from '@dsim/scenario';
import v1 from './scenarios/V1.json';
import v3 from './scenarios/V3.json';
import v4 from './scenarios/V4.json';
import v6 from './scenarios/V6.json';
import k1 from './scenarios/K1.json';
import v2 from './scenarios/V2.json';
import v5 from './scenarios/V5.json';
import v7 from './scenarios/V7.json';
import v8 from './scenarios/V8.json';
import k6 from './scenarios/K6.json';
import k7 from './scenarios/K7.json';

/** Scenarios are data (§7), validated with the schema when loaded. */
export const SCENARIOS: Scenario[] = [v1, v2, v3, v4, v5, v6, v7, v8, k1, k6, k7].map((s) => ScenarioSchema.parse(s));

export function scenarioById(id: string): Scenario | undefined {
  return SCENARIOS.find((s) => s.id === id);
}

export interface RunScript {
  id: string;
  scenario: string;
  label: string;
  kind: 'goed' | 'schadelijk' | 'geen';
  actions: { t: number; action: RunnerAction }[];
}

import scripts from './runs/scripts.json';
/** Fixed example runs (good and harmful) per scenario: used by the tests and as reference runs in review mode. */
export const RUN_SCRIPTS: RunScript[] = scripts as RunScript[];

import d1 from './diensten/D1.json';
import d2 from './diensten/D2.json';
/** Round 15.1: shift presets (data); the shift itself checks them against the cases when it starts. */
export const DIENSTEN: DienstPreset[] = [d1, d2].map((d) => DienstPresetSchema.parse(d));
