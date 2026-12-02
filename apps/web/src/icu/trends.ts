import type { Channel } from '@dsim/physio-engine';
import type { TrendPoint } from '@dsim/scenario';

/**
 * UI round U3 (F6 from the play session of 2 December): trend curves at the bed, with the patient's own value at
 * arrival as the reference line. Only what the monitor of this case measures is shown (no catheter, no curve). The
 * values are the model's trend (one point per 10 s, see the runner), not the noisy monitor reading (A604).
 */
export type TrendId = 'hr' | 'map' | 'cvp' | 'pap' | 'etco2' | 'temp';

export interface TrendSpec {
  id: TrendId;
  title: string;
  /** Unit before the gas profile is applied (etCO2 is stored in mmHg). */
  unit: string;
  decimals: number;
  get: (p: TrendPoint) => number;
  /** The value of this patient at arrival (first trend point). */
  baseline: number;
}

interface Def {
  id: TrendId;
  title: string;
  unit: string;
  decimals: number;
  get: (p: TrendPoint) => number;
  shown: (ch: readonly Channel[], mechanical: boolean) => boolean;
}

const DEFS: Def[] = [
  { id: 'hr', title: 'Hartfrequentie', unit: '/min', decimals: 0, get: (p) => p.hr, shown: (ch) => ch.includes('ecg') },
  { id: 'map', title: 'MAP', unit: 'mmHg', decimals: 0, get: (p) => p.map, shown: (ch) => ch.includes('abp') },
  { id: 'cvp', title: 'CVD', unit: 'mmHg', decimals: 0, get: (p) => p.cvp, shown: (ch) => ch.includes('cvp') },
  { id: 'pap', title: 'PAP gemiddeld', unit: 'mmHg', decimals: 0, get: (p) => p.pap, shown: (ch) => ch.includes('pap') },
  { id: 'etco2', title: 'etCO2', unit: 'mmHg', decimals: 0, get: (p) => p.etco2, shown: (ch, mech) => ch.includes('co2') && mech },
  { id: 'temp', title: 'Temperatuur', unit: '°C', decimals: 1, get: (p) => p.temp, shown: (ch) => ch.includes('temp') },
];

export function trendSpecs(trend: readonly TrendPoint[], channels: readonly Channel[], mechanical: boolean): TrendSpec[] {
  const first = trend[0];
  if (!first) return [];
  return DEFS.filter((d) => d.shown(channels, mechanical)).map(({ shown: _shown, ...d }) => ({ ...d, baseline: d.get(first) }));
}
