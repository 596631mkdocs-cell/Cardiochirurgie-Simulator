import type { Channel } from '@dsim/physio-engine';
import type { TrendPoint } from '@dsim/scenario';

/**
 * UI round U3 (F6 from the play session of 2 December): trend curves at the bed, with the patient's own value at
 * arrival as the reference line. Only what the monitor of this case measures is shown (no catheter, no curve). The
 * values are the model's trend (one point per 10 s, see the runner), not the noisy monitor reading (A604).
 *
 * Tegenlezing T3: a noise-free line on a self-scaling axis would show a drift the monitor does not (a CVD rising by
 * 0,9 mmHg filled a third of the chart). So each value is rounded to the resolution of its monitor tile, and the axis
 * spans at least `minSpan` around the baseline. These spans are chart scales (like the monitor scales), not clinical
 * limits. Tegenlezing T8: during a circulatory arrest the monitor shows no heart rate, so the trend has a gap there.
 */
export type TrendId = 'hr' | 'map' | 'cvp' | 'pap' | 'etco2' | 'temp';

export interface TrendSpec {
  id: TrendId;
  title: string;
  /** Unit before the gas profile is applied (etCO2 is stored in mmHg). */
  unit: string;
  decimals: number;
  get: (p: TrendPoint) => number;
  /** Smallest range of the y axis, in the unit above (chart scale). */
  minSpan: number;
  /** The value of this patient at arrival (first trend point). */
  baseline: number;
}

interface Def {
  id: TrendId;
  title: string;
  unit: string;
  decimals: number;
  get: (p: TrendPoint) => number;
  minSpan: number;
  shown: (ch: readonly Channel[], mechanical: boolean) => boolean;
}

const round = (v: number, d: number) => Math.round(v * 10 ** d) / 10 ** d;

/* Chart scales (structural, A604): the minimum height of each axis, so a small drift stays small on screen. */
const SPAN_HR = 40;
const SPAN_MAP = 30;
const SPAN_CVP = 10;
const SPAN_PAP = 20;
const SPAN_ETCO2_MMHG = 15;
const SPAN_TEMP = 2;

const DEFS: Def[] = [
  { id: 'hr', title: 'Hartfrequentie', unit: '/min', decimals: 0, minSpan: SPAN_HR, get: (p) => (p.arrest ? Number.NaN : round(p.hr, 0)), shown: (ch) => ch.includes('ecg') },
  { id: 'map', title: 'MAP', unit: 'mmHg', decimals: 0, minSpan: SPAN_MAP, get: (p) => round(p.map, 0), shown: (ch) => ch.includes('abp') },
  { id: 'cvp', title: 'CVD', unit: 'mmHg', decimals: 0, minSpan: SPAN_CVP, get: (p) => round(p.cvp, 0), shown: (ch) => ch.includes('cvp') },
  { id: 'pap', title: 'PAP gemiddeld', unit: 'mmHg', decimals: 0, minSpan: SPAN_PAP, get: (p) => round(p.pap, 0), shown: (ch) => ch.includes('pap') },
  { id: 'etco2', title: 'etCO2', unit: 'mmHg', decimals: 0, minSpan: SPAN_ETCO2_MMHG, get: (p) => round(p.etco2, 0), shown: (ch, mech) => ch.includes('co2') && mech },
  { id: 'temp', title: 'Temperatuur', unit: '°C', decimals: 1, minSpan: SPAN_TEMP, get: (p) => round(p.temp, 1), shown: (ch) => ch.includes('temp') },
];

export function trendSpecs(trend: readonly TrendPoint[], channels: readonly Channel[], mechanical: boolean): TrendSpec[] {
  const first = trend[0];
  if (!first) return [];
  return DEFS.filter((d) => d.shown(channels, mechanical)).map(({ shown: _shown, ...d }) => ({ ...d, baseline: d.get(first) }));
}
