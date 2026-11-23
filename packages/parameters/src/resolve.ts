import type { Register } from './register';
import type { Population, RegisterEntry, ValidationStatus, Confidence } from './schema';

export interface PatientDescriptor {
  population: Population;
  ageYears: number;
  weightKg: number;
}

export type ResolveMethod = 'direct' | 'alle' | 'interpolatie' | 'allometrisch' | 'dichtstbijzijnd' | 'scenario' | 'gesampled';

/** Where a resolved value comes from; shown in the review mode (§9.5). */
export interface ParamInfo {
  id: string;
  description: string;
  unit: string;
  value: number;
  range_low: number;
  range_high: number;
  method: ResolveMethod;
  basis: string;
  source: string;
  confidence: Confidence;
  validation_status: ValidationStatus;
  reviewed_by: string | null;
  reviewed_on: string | null;
  group: string;
  out_of_range?: boolean;
}

export interface ResolvedParameters {
  descriptor: PatientDescriptor;
  values: Record<string, number>;
  info: Record<string, ParamInfo>;
}

const ORDER: Population[] = ['neonaat', 'zuigeling', 'kind', 'adolescent', 'volwassene'];
// Age band used for adolescent interpolation (§8.3: 12–18 years). Structural, not clinical.
const ADOLESCENT_FROM_Y = 12;
const ADOLESCENT_TO_Y = 18;

function infoFrom(e: RegisterEntry, value: number, lo: number, hi: number, method: ResolveMethod, basis: string): ParamInfo {
  return {
    id: e.id,
    description: e.description,
    unit: e.unit,
    value,
    range_low: Math.min(lo, hi),
    range_high: Math.max(lo, hi),
    method,
    basis,
    source: e.source,
    confidence: e.confidence,
    validation_status: e.validation_status,
    reviewed_by: e.reviewed_by,
    reviewed_on: e.reviewed_on,
    group: e.group,
  };
}

/** Weight of the population used as reference for allometric scaling. */
function referenceWeight(reg: Register, e: RegisterEntry): number {
  if (e.reference_weight_kg) return e.reference_weight_kg;
  const w = reg.byId.get('anthro.weight_default_kg')?.find((r) => r.population === e.population);
  if (!w) throw new Error(`Register: geen referentiegewicht voor ${e.id}`);
  return w.value;
}

/**
 * Resolve every register parameter for one patient (§8.3):
 * exact population row → adolescent interpolation (kind↔volwassene) → shared `alle` row →
 * allometric scaling X = X_ref·(W/W_ref)^b → nearest population (flagged).
 */
export function resolveParameters(reg: Register, d: PatientDescriptor): ResolvedParameters {
  const values: Record<string, number> = {};
  const info: Record<string, ParamInfo> = {};
  for (const [id, rows] of reg.byId) {
    const find = (p: string) => rows.find((r) => r.population === p);
    let res: ParamInfo | null = null;
    const exact = find(d.population);
    if (exact) {
      res = infoFrom(exact, exact.value, exact.range_low, exact.range_high, 'direct', d.population);
    } else if (d.population === 'adolescent' && find('kind') && find('volwassene')) {
      const k = find('kind') as RegisterEntry;
      const v = find('volwassene') as RegisterEntry;
      const t = Math.min(1, Math.max(0, (d.ageYears - ADOLESCENT_FROM_Y) / (ADOLESCENT_TO_Y - ADOLESCENT_FROM_Y)));
      const lerp = (a: number, b: number) => a + (b - a) * t;
      res = infoFrom(v, lerp(k.value, v.value), lerp(k.range_low, v.range_low), lerp(k.range_high, v.range_high), 'interpolatie', `kind↔volwassene (t=${t.toFixed(2)})`);
      // Interpolated rows inherit the weakest status of both sources.
      if (k.validation_status === 'placeholder') res.validation_status = 'placeholder';
    } else if (find('alle')) {
      const a = find('alle') as RegisterEntry;
      res = infoFrom(a, a.value, a.range_low, a.range_high, 'alle', 'alle profielen');
    } else if (rows[0]?.allometric_exponent !== undefined) {
      const ref = find('volwassene') ?? (rows[0] as RegisterEntry);
      const b = ref.allometric_exponent as number;
      const f = Math.pow(d.weightKg / referenceWeight(reg, ref), b);
      res = infoFrom(ref, ref.value * f, ref.range_low * f, ref.range_high * f, 'allometrisch', `${ref.population} × (W/Wref)^${b}`);
    } else {
      const idx = ORDER.indexOf(d.population);
      const sorted = [...rows].sort(
        (x, y) => Math.abs(ORDER.indexOf(x.population as Population) - idx) - Math.abs(ORDER.indexOf(y.population as Population) - idx),
      );
      const n = sorted[0] as RegisterEntry;
      res = infoFrom(n, n.value, n.range_low, n.range_high, 'dichtstbijzijnd', n.population);
    }
    values[id] = res.value;
    info[id] = res;
  }
  return { descriptor: d, values, info };
}

/**
 * Apply patient- or scenario-specific overrides. Values outside the register range are allowed
 * (pathology), but flagged so the review mode can show them.
 */
export function applyOverrides(
  r: ResolvedParameters,
  overrides: Record<string, number> | undefined,
  basis: string,
  status: ValidationStatus = 'placeholder',
): ResolvedParameters {
  if (!overrides) return r;
  const values = { ...r.values };
  const info = { ...r.info };
  for (const [id, v] of Object.entries(overrides)) {
    const base = info[id];
    if (!base) throw new Error(`Onbekende parameter in override: ${id}`);
    if (!Number.isFinite(v)) throw new Error(`Override ${id} is geen getal`);
    values[id] = v;
    info[id] = {
      ...base,
      value: v,
      method: 'scenario',
      basis,
      validation_status: status,
      out_of_range: v < base.range_low || v > base.range_high,
    };
  }
  return { ...r, values, info };
}

export interface SampleSpec {
  id: string;
  /** Fraction (0–1) of the half-range around the value that may be used. */
  spread: number;
}

/** Seeded sampling of a virtual patient within the register ranges (§8.1 "Variatie binnen bereiken"). */
export function sampleParameters(r: ResolvedParameters, specs: SampleSpec[], uniform: () => number): ResolvedParameters {
  const values = { ...r.values };
  const info = { ...r.info };
  for (const s of specs) {
    const base = info[s.id];
    if (!base) throw new Error(`Onbekende parameter in variability: ${s.id}`);
    const u = uniform() * 2 - 1;
    const half = u >= 0 ? base.range_high - base.value : base.value - base.range_low;
    const v = Math.min(base.range_high, Math.max(base.range_low, base.value + u * s.spread * half));
    values[s.id] = v;
    info[s.id] = { ...base, value: v, method: 'gesampled', basis: `${base.basis}; seed-sample (spreiding ${s.spread})` };
  }
  return { ...r, values, info };
}

/** Lab-profile defaults (age, weight, height) for a population. */
export function profileDefaults(reg: Register, population: Population): { ageYears: number; weightKg: number; heightCm: number } {
  const r = resolveParameters(reg, { population, ageYears: 0, weightKg: 1 });
  const age = r.values['anthro.age_default_y'] as number;
  const r2 = resolveParameters(reg, { population, ageYears: age, weightKg: r.values['anthro.weight_default_kg'] as number });
  return {
    ageYears: age,
    weightKg: r2.values['anthro.weight_default_kg'] as number,
    heightCm: r2.values['anthro.height_default_cm'] as number,
  };
}
