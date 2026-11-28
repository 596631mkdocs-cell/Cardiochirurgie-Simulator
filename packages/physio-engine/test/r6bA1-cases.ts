// Round 6b-A.1: engine baseline ("nulmeting") before the model coefficients move to the register.
// Every case is run step by step; we keep a SHA-256 of the whole trajectory (every snapshot, every step) and the
// full final snapshot. Shared by the test and by scripts/dev/r6bA1_nulmeting.ts, so both compute the same thing.
import { createHash } from 'node:crypto';
import type { Population } from '@dsim/parameters';
import { snapshot, step, type EngineAction, type InitialConditions, type Layer } from '../src';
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

/** JSON round trip: NaN becomes null, numbers keep their exact double value (shortest round-trip form). */
const plain = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

/**
 * Only the L5 cases keep their full final snapshot (to show where a difference lies); every case keeps the hash of its
 * whole trajectory, which already covers every field of every step exactly. This keeps the baseline file small.
 */
export const keepsSnapshot = (c: BaselineCase) => c.layer === 'L5';

export function runBaselineCase(c: BaselineCase): { trajectory: string; final?: Record<string, unknown> } {
  let s = makePatient({ population: c.population, layer: c.layer, initial: c.initial });
  const acts = c.actions(s.k.bv0, s.weightKg);
  const h = createHash('sha256');
  for (let i = 0; i < c.seconds; i++) {
    const due = acts.filter((x) => x.t === i).map((x) => x.a);
    s = step(s, 1, due);
    h.update(JSON.stringify(snapshot(s)));
  }
  const trajectory = h.digest('hex');
  return keepsSnapshot(c) ? { trajectory, final: plain(snapshot(s)) as unknown as Record<string, unknown> } : { trajectory };
}
