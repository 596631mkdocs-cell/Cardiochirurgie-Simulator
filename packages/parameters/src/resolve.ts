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
  /** Round 6: a starting value measured in the patient (register flag). */
  measurable?: boolean;
  /** Round 6: a short name, and what a lower or higher value means for the patient. */
  label?: string;
  meaning?: { lager: string; hoger: string };
  /** Round 6: the register value before a case set its own value (kept through overrides). */
  register_value?: number;
  /** Round 6, drawn parameters: the value before the draw and the room the draw had. */
  typical?: number;
  sample_low?: number;
  sample_high?: number;
}

/**
 * Round 6: where a value of this patient comes from. Gemeten: a starting value of this patient that is measured at the
 * bed. Geschat: a population value (profile, interpolation, scaling) or a value the case sets for this kind of patient.
 * Onbekend: differs between patients and was drawn for this run.
 */
export type Herkomst = 'gemeten' | 'geschat' | 'onbekend';
export function herkomst(i: Pick<ParamInfo, 'measurable' | 'method'>): Herkomst {
  if (i.measurable && (i.method === 'scenario' || i.method === 'gesampled')) return 'gemeten';
  return i.method === 'gesampled' ? 'onbekend' : 'geschat';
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
    ...(e.measurable ? { measurable: true } : {}),
    ...(e.label ? { label: e.label } : {}),
    ...(e.meaning ? { meaning: e.meaning } : {}),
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
      register_value: base.register_value ?? base.value,
    };
  }
  return { ...r, values, info };
}

export interface SampleSpec {
  id: string;
  /** Fraction (0–1) of the population's room on either side of the value that a draw may use. */
  spread: number;
}

/** Symmetric triangular draw on [−1, 1] (round 6): most patients lie near the typical value, few near the edge. */
export function triangular(uniform: () => number): number {
  return uniform() + uniform() - 1;
}

/**
 * Seeded sampling of a virtual patient (§8.1 "Variatie binnen bereiken", round 6). A draw is centred on the patient's
 * value, which is the case's own value where the case sets one, and uses `spread` of the population's room on either
 * side. That room is taken relative to the register value, so that a case value outside the population range keeps
 * its meaning: a draw around it is not pulled back into the range of a healthy population.
 */
export function sampleParameters(r: ResolvedParameters, specs: SampleSpec[], uniform: () => number, label = 'getrokken'): ResolvedParameters {
  const values = { ...r.values };
  const info = { ...r.info };
  for (const s of specs) {
    const base = info[s.id];
    if (!base) throw new Error(`Onbekende parameter in variability: ${s.id}`);
    const x = base.value;
    const ref = base.register_value ?? base.value;
    let lo: number;
    let hi: number;
    if (ref > 0 && x > 0) {
      lo = x * (1 - s.spread * (1 - base.range_low / ref));
      hi = x * (1 + s.spread * (base.range_high / ref - 1));
    } else {
      lo = x - s.spread * (ref - base.range_low);
      hi = x + s.spread * (base.range_high - ref);
    }
    const u = triangular(uniform);
    const v = u >= 0 ? x + u * (hi - x) : x + u * (x - lo);
    values[s.id] = v;
    info[s.id] = {
      ...base,
      value: v,
      method: 'gesampled',
      basis: `${base.basis}; ${label} (spreiding ${s.spread})`,
      typical: x,
      sample_low: lo,
      sample_high: hi,
      out_of_range: v < base.range_low || v > base.range_high,
    };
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
