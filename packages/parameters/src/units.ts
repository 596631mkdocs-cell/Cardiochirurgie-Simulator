/**
 * Units profile (§8.6). The engine computes in fixed internal units (Hb g/dL, gases mmHg,
 * pressures mmHg); display follows a profile. Default is Dutch: Hb mmol/L, pO2/pCO2 kPa.
 * The factors below are unit definitions, not clinical values.
 */
export type UnitProfile = 'nl' | 'internationaal';

export const HB_GDL_TO_MMOLL = 0.6206; // §8.6
export const MMHG_TO_KPA = 0.133322; // §8.6 (0,1333)

export type Quantity = 'hb' | 'gas' | 'pressure' | 'lactate' | 'none';

export interface DisplayUnit {
  unit: string;
  factor: number;
  decimals: number;
}

export function displayUnit(q: Quantity, profile: UnitProfile): DisplayUnit {
  switch (q) {
    case 'hb':
      return profile === 'nl' ? { unit: 'mmol/L', factor: HB_GDL_TO_MMOLL, decimals: 1 } : { unit: 'g/dL', factor: 1, decimals: 1 };
    case 'gas':
      return profile === 'nl' ? { unit: 'kPa', factor: MMHG_TO_KPA, decimals: 1 } : { unit: 'mmHg', factor: 1, decimals: 0 };
    case 'pressure':
      return { unit: 'mmHg', factor: 1, decimals: 0 };
    case 'lactate':
      return { unit: 'mmol/L', factor: 1, decimals: 1 };
    default:
      return { unit: '', factor: 1, decimals: 0 };
  }
}

export function convert(value: number, q: Quantity, profile: UnitProfile): number {
  return value * displayUnit(q, profile).factor;
}

/** Locale-aware number formatting; Dutch uses a decimal comma and a true minus sign. */
export function formatNumber(value: number | null | undefined, decimals: number, locale: 'nl' | 'en' = 'nl'): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '–';
  const s = value.toLocaleString(locale === 'nl' ? 'nl-NL' : 'en-GB', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
    useGrouping: false,
  });
  return s.replace('-', '−');
}

export function formatQuantity(value: number | null | undefined, q: Quantity, profile: UnitProfile, locale: 'nl' | 'en' = 'nl', decimals?: number): string {
  if (value === null || value === undefined) return '–';
  const du = displayUnit(q, profile);
  return formatNumber(value * du.factor, decimals ?? du.decimals, locale);
}
