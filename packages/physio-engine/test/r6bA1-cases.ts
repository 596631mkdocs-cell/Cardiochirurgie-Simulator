// Round 6b-A.1: engine baseline ("nulmeting") before the model coefficients move to the register.
// Every case is run step by step; we keep a SHA-256 of the whole trajectory (every snapshot, from t = 0 and after every
// step) and, for the L5 cases, the full final snapshot. Review R6b-A.1 (B3): both with exact numbers (NaN, ±Infinity
// and -0 stay apart; see exact.ts). Shared by the test and by scripts/dev/r6bA1_nulmeting.ts.
import { createHash } from 'node:crypto';
import type { Population } from '@dsim/parameters';
import { snapshot, step, type EngineAction, type InitialConditions, type Layer } from '../src';
import { exact, exactJson } from './exact';
import { makePatient } from './helpers';
import { REF_CASES } from './reference-set';

export const LAYERS: Exclude<Layer, 'L0'>[] = ['L1', 'L2', 'L3', 'L4', 'L5'];
export const POPULATIONS: Population[] = ['neonaat', 'zuigeling', 'kind', 'adolescent', 'volwassene'];

export interface BaselineCase {
  id: string;
  population: Population;
  layer: Exclude<Layer, 'L0'>;
  seconds: number;
  actions: (bv0: number, weightKg: number) => { t: number; a: EngineAction }[];
  initial?: InitialConditions;
}

const SPONTANEOUS: InitialConditions = { ventilation: { mode: 'spontaneous', device: 'highflow', flowLpm: 20, fio2: 0.4, peep: 0 } };

/** L5 cases that reach the code paths of C1–C17 (ECMO, CPR, AF, neuromuscular block, ischaemic arrest, bleeding). */
const L5_CASES: Omit<BaselineCase, 'population' | 'layer'>[] = [
  {
    id: 'vf-cpr-ecmo', seconds: 1500,
    actions: () => [
      { t: 0, a: { type: 'rhythm', kind: 'vf', pulseless: true } },
      { t: 10, a: { type: 'cpr', on: true } },
      { t: 30, a: { type: 'ecmo', flowLpm: 2 } },
    ],
  },
  // Review R6b-A.1 (M3): VA-ECMO with a pulse, so the CVP formula of C1 is under the exact baseline too. The ECMO
  // starts after its setup time.
  { id: 'ecmo-met-pols', seconds: 3000, actions: () => [{ t: 0, a: { type: 'ecmo', flowLpm: 2 } }] },
  { id: 'af-160', seconds: 600, actions: () => [{ t: 0, a: { type: 'rhythm', kind: 'af', rate: 160 } }] },
  { id: 'af-90', seconds: 600, actions: () => [{ t: 0, a: { type: 'rhythm', kind: 'af', rate: 90 } }] },
  { id: 'rocuronium-spontaan', seconds: 600, initial: SPONTANEOUS, actions: () => [{ t: 60, a: { type: 'drug_bolus', drug: 'rocuronium', dose: 0.6 } }] },
  { id: 'pompfalen-stilstand', seconds: 2400, actions: () => [{ t: 0, a: { type: 'perturb', target: 'contractility_mult', value: 0.05, rampS: 300 } }] },
  {
    id: 'nabloeding-resternotomie', seconds: 2400, initial: { sternotomy: true, pacingWires: true },
    actions: (_bv0, w) => [
      { t: 0, a: { type: 'perturb', target: 'bleed_ml_h', value: 8 * w, rampS: 0 } },
      { t: 0, a: { type: 'perturb', target: 'drain_patency', value: 0.2, rampS: 600 } },
      { t: 900, a: { type: 'resternotomy' } },
    ],
  },
  {
    id: 'nabloeding-reexploratie', seconds: 2400,
    actions: (_bv0, w) => [
      { t: 0, a: { type: 'perturb', target: 'bleed_ml_h', value: 8 * w, rampS: 0 } },
      { t: 1200, a: { type: 'reexploration' } },
    ],
  },
];

export function baselineCases(): BaselineCase[] {
  const out: BaselineCase[] = [];
  for (const c of REF_CASES) for (const layer of LAYERS) out.push({ ...c, id: `${c.id}@${layer}`, layer });
  for (const population of POPULATIONS) for (const layer of LAYERS) out.push({ id: `rust-${population}@${layer}`, population, layer, seconds: 600, actions: () => [] });
  for (const population of ['volwassene', 'zuigeling'] as Population[]) for (const c of L5_CASES) out.push({ ...c, id: `${c.id}-${population}@L5`, population, layer: 'L5' });
  return out;
}

/**
 * Only the L5 cases keep their full final snapshot (to show where a difference lies); every case keeps the hash of its
 * whole trajectory, which already covers every field of every step exactly. This keeps the baseline file small.
 */
export const keepsSnapshot = (c: BaselineCase) => c.layer === 'L5';

export function runBaselineCase(c: BaselineCase): { trajectory: string; final?: Record<string, unknown> } {
  let s = makePatient({ population: c.population, layer: c.layer, initial: c.initial });
  const acts = c.actions(s.k.bv0, s.weightKg);
  const h = createHash('sha256');
  h.update(exactJson(snapshot(s)));
  for (let i = 0; i < c.seconds; i++) {
    const due = acts.filter((x) => x.t === i).map((x) => x.a);
    s = step(s, 1, due);
    h.update(exactJson(snapshot(s)));
  }
  const trajectory = h.digest('hex');
  return keepsSnapshot(c) ? { trajectory, final: exact(snapshot(s)) as Record<string, unknown> } : { trajectory };
}
