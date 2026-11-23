import { defaultRegister, profileDefaults, resolveParameters, type Population } from '@dsim/parameters';
import { createPatient, type Layer, type PatientState } from '@dsim/physio-engine';

/** Standard lab patient per profile, straight from the register (no scenario overrides). */
export function labPatient(population: Population, layer: Exclude<Layer, 'L0'>, reflex: boolean): PatientState {
  const reg = defaultRegister();
  const d = profileDefaults(reg, population);
  const r = resolveParameters(reg, { population, ageYears: d.ageYears, weightKg: d.weightKg });
  return createPatient({ layer, population, ageYears: d.ageYears, weightKg: d.weightKg, heightCm: d.heightCm, values: r.values, seed: 1, reflex });
}

export const POPULATION_LABELS: Record<Population, { nl: string; en: string }> = {
  neonaat: { nl: 'Neonaat', en: 'Neonate' },
  zuigeling: { nl: 'Zuigeling', en: 'Infant' },
  kind: { nl: 'Kind', en: 'Child' },
  adolescent: { nl: 'Adolescent', en: 'Adolescent' },
  volwassene: { nl: 'Volwassene', en: 'Adult' },
};
