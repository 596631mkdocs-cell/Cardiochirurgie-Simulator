import { z } from 'zod';

/** Population profiles (§8.3). `alle` is a shared row used when no specific row exists. */
export const POPULATIONS = ['neonaat', 'zuigeling', 'kind', 'adolescent', 'volwassene'] as const;
export const Population = z.enum(POPULATIONS);
export type Population = z.infer<typeof Population>;
export const RowPopulation = z.enum([...POPULATIONS, 'alle']);
export type RowPopulation = z.infer<typeof RowPopulation>;

export const ValidationStatus = z.enum(['placeholder', 'reviewed', 'validated']);
export type ValidationStatus = z.infer<typeof ValidationStatus>;
export const Confidence = z.enum(['low', 'medium', 'high']);
export type Confidence = z.infer<typeof Confidence>;

/** Compact row as stored in the JSON files: [population, value, range_low, range_high]. */
const CompactRow = z.tuple([RowPopulation, z.number(), z.number(), z.number()]);
/** Row with per-row review fields (used once a row has been reviewed by an expert). */
const ObjectRow = z.object({
  population: RowPopulation,
  value: z.number(),
  range_low: z.number(),
  range_high: z.number(),
  source: z.string().optional(),
  confidence: Confidence.optional(),
  reviewed_by: z.string().nullable().optional(),
  reviewed_on: z.string().nullable().optional(),
  validation_status: ValidationStatus.optional(),
  notes: z.string().optional(),
});

export const RegisterParameterFile = z.object({
  id: z.string().regex(/^[a-z0-9_]+(\.[a-z0-9_]+)+$/, 'id: kleine letters, cijfers, _ en punten'),
  description: z.string().min(3),
  unit: z.string(),
  source: z.string().min(3),
  confidence: Confidence,
  reviewed_by: z.string().nullable(),
  reviewed_on: z.string().nullable(),
  validation_status: ValidationStatus,
  /** Optional allometric exponent b in X = X_ref·(W/W_ref)^b (§8.3). */
  allometric_exponent: z.number().optional(),
  reference_weight_kg: z.number().positive().optional(),
  /** Round 6: a starting value that is measured in the patient (monitor, catheter or lab), not a model property. */
  measurable: z.boolean().optional(),
  notes: z.string().optional(),
  rows: z.array(z.union([CompactRow, ObjectRow])).min(1),
});

export const RegisterFile = z.object({
  group: z.string(),
  title: z.string(),
  row_format: z.tuple([z.literal('population'), z.literal('value'), z.literal('range_low'), z.literal('range_high')]),
  parameters: z.array(RegisterParameterFile),
});
export type RegisterFile = z.infer<typeof RegisterFile>;

/** Flat register entry with exactly the fields of §8.3 (plus scaling metadata). */
export const RegisterEntry = z
  .object({
    id: z.string(),
    description: z.string(),
    unit: z.string(),
    value: z.number().finite(),
    range_low: z.number().finite(),
    range_high: z.number().finite(),
    population: RowPopulation,
    source: z.string(),
    confidence: Confidence,
    reviewed_by: z.string().nullable(),
    reviewed_on: z.string().nullable(),
    validation_status: ValidationStatus,
    group: z.string(),
    allometric_exponent: z.number().optional(),
    reference_weight_kg: z.number().optional(),
    measurable: z.boolean().optional(),
    /** Round 6: a short name, and what a lower or higher value meant for the patient (labels.json). */
    label: z.string().optional(),
    meaning: z.object({ lager: z.string(), hoger: z.string() }).optional(),
    notes: z.string().optional(),
  })
  .refine((e) => e.range_low <= e.value && e.value <= e.range_high, {
    message: 'waarde valt buiten [range_low, range_high]',
  });
export type RegisterEntry = z.infer<typeof RegisterEntry>;

/** Round 6: short names for the patient variation, kept beside the register files (data/labels.json). */
export const RegisterLabelsFile = z.object({
  title: z.string(),
  labels: z.array(
    z.object({ id: z.string(), label: z.string().min(3), lager: z.string().min(3).optional(), hoger: z.string().min(3).optional() })
      .refine((l) => (l.lager === undefined) === (l.hoger === undefined), { message: 'lager en hoger horen bij elkaar' }),
  ),
});
