import { displayUnit, formatNumber, type UnitProfile } from '@dsim/parameters';
import { DRUGS, pumpRateMlH, type DrugId, type FluidId, type LabTest, type O2Device } from '@dsim/physio-engine';

/** Number in Dutch notation; values that round to zero show as 0, never as −0. */
export const fmt = (v: number | null | undefined, d = 0) => formatNumber(v !== null && v !== undefined && Math.abs(v) < 0.5 * 10 ** -d ? 0 : v, d);

/** Gas tension in the unit profile (kPa or mmHg) from mmHg. */
export function gas(mmHg: number | null | undefined, units: UnitProfile, decimals?: number) {
  const du = displayUnit('gas', units);
  return { text: mmHg === null || mmHg === undefined ? '–' : formatNumber(mmHg * du.factor, decimals ?? du.decimals), unit: du.unit, factor: du.factor, decimals: decimals ?? du.decimals };
}

/** Haemoglobin in the unit profile (mmol/L or g/dL) from g/dL. */
export function hb(gdl: number | null | undefined, units: UnitProfile) {
  const du = displayUnit('hb', units);
  return { text: gdl === null || gdl === undefined ? '–' : formatNumber(gdl * du.factor, du.decimals), unit: du.unit, factor: du.factor, decimals: du.decimals };
}

export const FLUID_LABEL: Record<FluidId, string> = {
  kristalloid: 'Kristalloïd (gebalanceerd)',
  colloid: 'Colloïd',
  ery: 'Erytrocytenconcentraat',
  ffp: 'Plasma (FFP)',
  plt: 'Trombocytenconcentraat',
};

export const TEST_LABEL: Record<LabTest, string> = {
  abg: 'Bloedgas arterieel',
  vbg: 'Veneus bloedgas (ScvO2)',
  co: 'Cardiac output',
  echo: 'Echo hart (metingen)',
  cxr: 'Thoraxfoto (schematisch beeld)',
  exam: 'Lichamelijk onderzoek',
  coag: 'Stolling (PT/INR, APTT, ACT, fibrinogeen, trombocyten)',
  ecg: 'ECG-ritmestrook (afleiding II)',
};

/** Requests that exist on a real ICU but are not modelled before L4 (shown disabled, honestly). */
export const NOT_MODELLED_TESTS = ['Kalium en elektrolyten', 'Creatinine', 'Troponine'];

export const DEVICE_LABEL: Record<O2Device, string> = {
  geen: 'Geen zuurstof',
  neusbril: 'Neusbril',
  masker: 'Zuurstofmasker',
  highflow: 'High-flow neusbril',
  cpap: 'CPAP / NIV-masker',
};

export const drugLabel = (d: DrugId) => DRUGS[d].label.nl;
export const drugUnit = (d: DrugId) => DRUGS[d].unit;

/** Dose formatting: small doses get more decimals (0,05 µg/kg/min), large ones fewer. */
export function doseText(dose: number): string {
  if (dose === 0) return '0';
  const a = Math.abs(dose);
  return formatNumber(dose, a < 0.1 ? 3 : a < 1 ? 2 : a < 10 ? 1 : 0).replace(/(,\d*?[1-9])0+$/, '$1');
}

export function pumpText(drug: DrugId, dose: number, weightKg: number, conc: number): string {
  const r = pumpRateMlH(drug, dose, weightKg, conc);
  return r === null ? '–' : `${formatNumber(r, r < 10 ? 1 : 0)} mL/u`;
}

export function concText(drug: DrugId, conc: number): string {
  const u = DRUGS[drug].concUnit;
  return `${formatNumber(conc, conc < 1 ? 2 : conc < 10 ? 1 : 0)} ${u}`;
}

/** hh:mm:ss for scenario time. */
export function hms(t: number): string {
  const s = Math.max(0, Math.floor(t));
  return `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function flag(v: number, lo: number | null, hi: number | null): '↑' | '↓' | '' {
  if (hi !== null && v > hi) return '↑';
  if (lo !== null && v < lo) return '↓';
  return '';
}

export const PRIORITY_NL = { high: 'HOOG', medium: 'MIDDEL', low: 'LAAG' } as const;

/** Alarms that name a rhythm; with "Monitor benoemt ritmes" off they read "Ritmealarm" (the learner reads the ECG). */
const RHYTHM_ALARMS = new Set(['asystole', 'vf_vt']);
export function alarmLabel(a: { id: string; label: string }, namesRhythms: boolean): string {
  return !namesRhythms && RHYTHM_ALARMS.has(a.id) ? 'Ritmealarm' : a.label;
}
