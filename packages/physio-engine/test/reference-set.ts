import type { EngineAction, Layer } from '../src';
import type { Population } from '@dsim/parameters';
import { makePatient, run, snap } from './helpers';

/**
 * Fixed regression set (§6 "Lagen breken elkaar niet", §8.7 punt 4): the same perturbations are run
 * on every layer and compared with stored L1 reference values.
 */
export interface RefCase {
  id: string;
  population: Population;
  seconds: number;
  actions: (bv0: number, weightKg: number) => { t: number; a: EngineAction }[];
}

export const REF_CASES: RefCase[] = [
  { id: 'baseline-volwassene', population: 'volwassene', seconds: 600, actions: () => [] },
  { id: 'baseline-zuigeling', population: 'zuigeling', seconds: 600, actions: () => [] },
  {
    id: 'volumeverlies-15pct', population: 'volwassene', seconds: 900,
    actions: (bv0) => [
      { t: 0, a: { type: 'perturb', target: 'volume_loss_ml_min', value: (0.15 * bv0) / 10, rampS: 0 } },
      { t: 600, a: { type: 'perturb', target: 'volume_loss_ml_min', value: 0, rampS: 0 } },
    ],
  },
  {
    id: 'vochtbolus-10mlkg', population: 'volwassene', seconds: 900,
    actions: (_bv0, w) => [{ t: 0, a: { type: 'fluid_bolus', fluid: 'kristalloid', volumeMl: 10 * w, durationS: 600 } }],
  },
  { id: 'svr-x1.5', population: 'volwassene', seconds: 300, actions: () => [{ t: 0, a: { type: 'perturb', target: 'svr_mult', value: 1.5 } }] },
  { id: 'contractiliteit-x0.6', population: 'volwassene', seconds: 300, actions: () => [{ t: 0, a: { type: 'perturb', target: 'contractility_mult', value: 0.6 } }] },
  { id: 'noradrenaline-0.1', population: 'volwassene', seconds: 600, actions: () => [{ t: 0, a: { type: 'infusion_set', drug: 'noradrenaline', dose: 0.1 } }] },
  { id: 'dobutamine-5', population: 'volwassene', seconds: 600, actions: () => [{ t: 0, a: { type: 'infusion_set', drug: 'dobutamine', dose: 5 } }] },
  {
    id: 'kind-volumeverlies-15pct', population: 'kind', seconds: 900,
    actions: (bv0) => [
      { t: 0, a: { type: 'perturb', target: 'volume_loss_ml_min', value: (0.15 * bv0) / 10, rampS: 0 } },
      { t: 600, a: { type: 'perturb', target: 'volume_loss_ml_min', value: 0, rampS: 0 } },
    ],
  },
];

export const REF_KEYS = ['map', 'co', 'cvp', 'hr', 'svr', 'sv'] as const;

export function runRefCase(c: RefCase, layer: Exclude<Layer, 'L0'>) {
  const p0 = makePatient({ population: c.population, layer });
  const end = snap(run(p0, c.seconds, c.actions(p0.k.bv0, p0.weightKg)));
  const out: Record<string, number> = {};
  for (const k of REF_KEYS) out[k] = end[k];
  return out;
}
