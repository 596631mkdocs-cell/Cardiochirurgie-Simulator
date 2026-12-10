import { z } from 'zod';
import { Population, ValidationStatus } from '@dsim/parameters';
import { BOLUS_DRUG_IDS, INFUSION_DRUG_IDS, LAB_TESTS, PERTURB_TARGETS, RHYTHM_KINDS } from '@dsim/physio-engine';
import { MDO_OPTIONS } from './mdo';
import { ACCESS_KINDS, accessErrors, templateErrors } from './access';

const tuple = <T extends string>(arr: readonly T[]) => arr as unknown as [T, ...T[]];

export const FluidId = z.enum(['kristalloid', 'colloid', 'ery', 'ffp', 'plt']);
export const InfusionDrug = z.enum(tuple(INFUSION_DRUG_IDS));
export const BolusDrug = z.enum(tuple(BOLUS_DRUG_IDS));
export const LabTestId = z.enum(tuple(LAB_TESTS));
export const O2DeviceId = z.enum(['geen', 'neusbril', 'masker', 'highflow', 'cpap']);
export const ChannelId = z.enum(['ecg', 'abp', 'cvp', 'pap', 'lap', 'pleth', 'co2', 'temp']);
export const ExamPartId = z.enum(['indruk', 'huid', 'pols_centraal', 'pols_perifeer', 'halsvenen', 'hart', 'longen', 'drains', 'pupillen']);

/** Engine actions a scenario timeline may issue (§7: scenarios steer the engine via parameter changes and events). */
export const EngineActionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('perturb'), target: z.enum(tuple(PERTURB_TARGETS)), value: z.number(), rampS: z.number().nonnegative().optional() }),
  z.object({ type: z.literal('stress'), level: z.number().min(0).max(1) }),
  z.object({ type: z.literal('suction') }),
  z.object({ type: z.literal('physio') }),
  z.object({ type: z.literal('fluid_bolus'), fluid: FluidId, volumeMl: z.number().positive(), durationS: z.number().positive() }),
  z.object({ type: z.literal('infusion_set'), drug: InfusionDrug, dose: z.number().nonnegative() }),
  z.object({ type: z.literal('drug_bolus'), drug: BolusDrug, dose: z.number().positive() }),
  z.object({ type: z.literal('vent_set'), fio2: z.number().optional(), peep: z.number().optional(), rr: z.number().optional(), vtMl: z.number().optional() }),
  z.object({ type: z.literal('rhythm'), kind: z.enum(tuple(RHYTHM_KINDS)), rate: z.number().nonnegative().optional(), pulseless: z.boolean().optional() }),
  z.object({ type: z.literal('coag_set'), heparin: z.number().min(0).max(1).optional(), fib: z.number().nonnegative().optional(), plt: z.number().nonnegative().optional(), factor: z.number().nonnegative().optional() }),
]);

export const LEVELS = ['co-assistent', 'aios', 'specialist'] as const;
export const Level = z.enum(LEVELS);
export type Level = z.infer<typeof Level>;

export const MechanicalVentSchema = z.object({ mode: z.literal('mechanical'), fio2: z.number().min(0.21).max(1), peep: z.number().min(0), rr: z.number().positive(), vtMl: z.number().positive() });
export const SpontaneousVentSchema = z.object({ mode: z.literal('spontaneous'), device: O2DeviceId, flowLpm: z.number().min(0), fio2: z.number().min(0.21).max(1), peep: z.number().min(0) });

export const ConditionSchema = z.object({
  variable: z.string(),
  op: z.enum(['<', '<=', '>', '>=']),
  value: z.number(),
});

/**
 * Round 5b: the MDO of a case. Rules say, per option, when the team (at the bed, seeing the patient) takes it over
 * (`adopt`) or not, with the reason; the first rule whose conditions hold counts. `preference` is the order in which
 * the team chooses itself when the learner's proposal is not taken over.
 */
export const MdoSchema = z.object({
  moment: z.object({ at_s: z.number().positive(), question: z.string(), roles: z.array(z.string()).min(1) }).optional(),
  rules: z.array(z.object({ option: z.enum(MDO_OPTIONS), when: z.array(ConditionSchema).default([]), adopt: z.boolean(), text: z.string() })).default([]),
  preference: z.array(z.enum(MDO_OPTIONS)).optional(),
  options: z.array(z.object({ option: z.enum(MDO_OPTIONS), pro: z.array(z.string()), contra: z.array(z.string()) })).default([]),
  panel: z.array(z.string()).default([]),
  keys: z.array(z.object({ label: z.string(), words: z.array(z.string()).min(1) })).default([]),
  sources: z.array(z.string()).default([]),
});
export type Mdo = z.infer<typeof MdoSchema>;

export type Condition = z.infer<typeof ConditionSchema>;

/**
 * Round 17.1 (F1): why the nurse calls, or what she tells at the bed. Each sentence of the reason may carry conditions
 * on the state at t = 0 (`when`, as for the colleagues' answers): what she says is true when she says it (R5).
 */
export const HandoverSchema = z.object({
  form: z.enum(['telefoon', 'aan_bed']),
  reason: z.array(z.object({ text: z.string().min(1), when: z.array(ConditionSchema).default([]) })).min(1),
  question: z.string().min(1),
});
/** Round 17.1 (F2): the history as the patient file gives it. */
export const HistorySchema = z.object({
  conditions: z.array(z.string().min(1)).min(1),
  medication: z.array(z.string().min(1)).min(1),
  allergies: z.array(z.string().min(1)).min(1),
  function: z.string().min(1),
});
/** Round 17.1 (F2): the operation report; values the model knows come in through templates (H3). */
export const OrReportSchema = z.object({
  procedure: z.string().min(1), times: z.string().min(1), weaning: z.string().min(1), blood: z.string().min(1),
  echo: z.string().min(1), particulars: z.string().min(1), transfer: z.string().min(1),
});
/** Round 17.1 (F3): one access (line, drain, tube) with its lumens. */
export const AccessSchema = z.object({ id: z.string().regex(/^[a-z0-9_]+$/), kind: z.enum(ACCESS_KINDS), site: z.string().min(1), lumens: z.array(z.string().regex(/^[a-z0-9_]+$/)).default([]) });

/** Criteria that recognise a learner action (used for expected and harmful actions). */
export const ActionMatchSchema = z.object({
  type: z.enum([
    'fluid_bolus', 'fluid_total', 'infusion_set', 'drug_bolus', 'vent_set', 'o2_device', 'intubate', 'suction', 'physio', 'lab_request', 'call', 'decision', 'ino_stop',
    'defibrillate', 'cpr', 'pacing_set', 'resternotomy', 'reexploration', 'drain_strip', 'ecmo', 'iabp', 'cooling', 'stop_resus', 'rhythm_check',
    'rea_alarm', 'exam', 'interpret', 'mdo',
  ]),
  sync: z.boolean().optional(),
  min_joules_per_kg: z.number().optional(),
  max_dose_per_kg: z.number().optional(),
  mode: z.array(z.enum(['uit', 'AAI', 'VVI', 'DDD'])).optional(),
  min_rate: z.number().optional(),
  max_temp: z.number().optional(),
  min_temp: z.number().optional(),
  fluid: z.array(FluidId).optional(),
  drug: z.array(z.union([InfusionDrug, BolusDrug])).optional(),
  min_dose: z.number().optional(),
  max_dose: z.number().optional(),
  min_volume_ml_kg: z.number().optional(),
  min_total_ml_kg: z.number().optional(),
  fio2_min: z.number().optional(),
  fio2_max: z.number().optional(),
  rr_rel_min: z.number().optional(),
  vt_rel_min: z.number().optional(),
  peep_min: z.number().optional(),
  device: z.array(O2DeviceId).optional(),
  test: z.array(LabTestId).optional(),
  who: z.array(z.string()).optional(),
  what: z.array(z.string()).optional(),
  sbar_complete: z.boolean().optional(),
  /** Call: the colleague was asked to come to the bedside. */
  come: z.boolean().optional(),
  /** Physical examination: which parts count. */
  part: z.array(ExamPartId).optional(),
  /** Interpretation: these answers must be given and be right (or defensible) for the result at its sampling time. */
  expect: z.array(z.string()).optional(),
  from_min_ppm: z.number().optional(),
  /** Round 5b, MDO: the learner proposed one of these options. */
  choice: z.array(z.enum(MDO_OPTIONS)).optional(),
  /** Round 5b, MDO: the team took the learner's proposal over (it was defensible at that moment). */
  defensible: z.boolean().optional(),
  /** The match only counts if no earlier learner action matched this. */
  without_prior: z.lazy((): z.ZodTypeAny => z.array(ActionMatchSchema)).optional(),
});
export type ActionMatch = z.infer<typeof ActionMatchSchema>;

/**
 * Time window relative to an anchor: 'start' (default), a timeline event id, a declared anchor id, or an engine or
 * learner event ('arrest', 'rosc', 'schok' = first defibrillation).
 */
const Window = z.object({ start_s: z.number().nonnegative(), end_s: z.number().positive(), late_end_s: z.number().positive().optional(), anchor: z.string().optional() });

export const ScenarioSchema = z
  .object({
    id: z.string().regex(/^[A-Z][0-9]+$/),
    version: z.string().regex(/^\d+\.\d+\.\d+$/),
    title: z.string(),
    language: z.literal('nl'),
    module: z.enum(['icu', 'mdo', 'communication', 'or']),
    population_profile: z.object({ population: Population, parameter_overrides: z.record(z.number()).default({}) }),
    difficulty: z.object({ level: z.enum(['basis', 'gevorderd', 'expert']), parameters: z.record(z.number()).default({}) }),
    variability: z.object({
      seed: z.number().int(),
      /** Round 6: properties that differ between patients, drawn per patient variant (not for the standard patient). */
      sample: z.array(z.object({ id: z.string(), spread: z.number().min(0).max(1) })).default([]),
      /**
       * Round 6: how much the course differs between patients. One severity factor per patient variant scales the
       * perturbations of the listed timeline events: rates and amounts linearly, multipliers on their log scale.
       */
      course: z.object({ spread: z.number().min(0).max(1), events: z.array(z.string()).min(1), label: z.string().min(3) }).optional(),
    }),
    learning_objectives: z.array(z.string()).min(1),
    patient: z.object({
      label: z.string(),
      bed: z.string(),
      age_text: z.string(),
      age_years: z.number().nonnegative(),
      weight_kg: z.number().positive(),
      height_cm: z.number().positive(),
      diagnosis: z.string(),
      procedure: z.string(),
      story: z.string(),
      shift: z.string(),
      clock_start: z.string().regex(/^\d\d:\d\d$/),
      baseline: z.record(z.number()).default({}),
      initial: z.object({
        infusions: z.record(InfusionDrug, z.number().nonnegative()).default({}),
        ventilation: z.discriminatedUnion('mode', [MechanicalVentSchema, SpontaneousVentSchema]),
        lactate: z.number().nonnegative().optional(),
        sbe: z.number().optional(),
        temperature: z.number().optional(),
        /** Round 6b-A.2: passive rewarming towards this temperature (°C), at the register rate. */
        passiveRewarmToC: z.number().optional(),
        drainMlH: z.number().nonnegative().optional(),
        maintenanceMlH: z.number().nonnegative().optional(),
        stress: z.number().min(0).max(1).optional(),
        pacingWires: z.boolean().optional(),
        sternotomy: z.boolean().optional(),
        pericardialMl: z.number().nonnegative().optional(),
        coag: z.object({ heparin: z.number().optional(), fib: z.number().optional(), plt: z.number().optional(), factor: z.number().optional() }).optional(),
      }),
    }),
    monitor: z.object({ channels: z.array(ChannelId).min(1) }),
    timeline: z.array(z.object({ id: z.string(), t_s: z.number().nonnegative(), label: z.string(), log: z.string().optional(), actions: z.array(EngineActionSchema), when: z.array(ConditionSchema).optional(), every_s: z.number().positive().optional(), until_s: z.number().positive().optional(), once: z.boolean().optional() })),
    available_actions: z.object({
      fluids: z.array(FluidId),
      infusions: z.array(InfusionDrug),
      boluses: z.array(BolusDrug),
      tests: z.array(LabTestId),
      ventilation: z.boolean(),
      o2_devices: z.array(O2DeviceId).default([]),
      procedures: z.array(z.enum(['suction', 'physio', 'intubate', 'drain_strip', 'reexploration', 'resternotomy', 'pacing', 'ecmo', 'iabp', 'cooling'])).default([]),
      calls: z.array(z.object({
        /** Round 5: without `response` or `delay_s` the role's general answer and the register's arrival time apply. */
        id: z.string(), label: z.string(), response: z.string().optional(), delay_s: z.number().nonnegative().optional(),
        /** State-dependent answers: the first whose conditions hold when the colleague answers; else `response`. */
        responses: z.array(z.object({ when: z.array(ConditionSchema).min(1), text: z.string(), comes: z.boolean().optional() })).default([]),
      })),
      /** Before round 5b: fixed decision texts. Kept for old run logs; the MDO replaces them. */
      decisions: z.array(z.object({ id: z.string(), label: z.string(), response: z.string() })).default([]),
    }),
    levels: z.array(Level).min(1).default(['aios']),
    /** Round 5b: difficulty comes from the case; complex = a case with a planned MDO moment. */
    complexity: z.enum(['basis', 'complex']).default('basis'),
    /** Round 5b: the MDO as a decision moment (rules for every case; a planned moment in complex cases). */
    mdo: MdoSchema.optional(),
    layer: z.enum(['L3', 'L4', 'L5']).default('L5'),
    hints: z.array(z.object({ t_s: z.number().nonnegative(), text: z.string() })).default([]),
    expected_actions: z.array(z.object({ id: z.string(), label: z.string(), match: z.array(ActionMatchSchema).min(1), window: Window, weight: z.number().positive(), rationale: z.string(), levels: z.array(Level).optional(), critical: z.boolean().optional() })),
    /** Recognisable signals (first time the conditions hold on the monitor or in the patient) used as window anchors. */
    anchors: z.array(z.object({ id: z.string(), label: z.string(), when: z.array(ConditionSchema).min(1) })).default([]),
    harmful_actions: z.array(z.object({
      id: z.string(), label: z.string(), match: z.array(ActionMatchSchema).min(1), weight: z.number().positive(), rationale: z.string(), consequence: z.string(),
      /** Round 5: what a colleague says on the phone when the caller proposes this (no blind term). */
      phone: z.string().optional(),
      /** Round 5: a proposal in this direction meets the objection whatever the amount (thresholds are for the score). */
      phone_always: z.boolean().optional(),
    })),
    end_conditions: z.object({
      stabilized: z.object({ all: z.array(ConditionSchema).min(1), hold_s: z.number().positive(), not_before_s: z.number().nonnegative().default(0) }),
      deteriorated: z.object({ any: z.array(ConditionSchema), hold_s: z.number().positive() }).default({ any: [], hold_s: 60 }),
      time_limit_s: z.number().positive(),
    }),
    known_limitations: z.array(z.string()).min(1),
    debrief: z.object({
      summary: z.string(), learning_points: z.array(z.string()).min(1), events: z.array(z.object({ ref: z.string(), text: z.string() })).default([]),
      /** Questions for the learner at moments in their own run (anchor = timeline event, declared anchor, arrest…). */
      decision_moments: z.array(z.object({ anchor: z.string(), question: z.string() })).default([]),
    }),
    findings_hints: z.object({ atelectasisSide: z.string().optional() }).default({}),
    /** Round 17.1 (F1): the nurse's reason and question at the start. */
    handover: HandoverSchema,
    /** Round 17.1 (F2): the history. */
    history: HistorySchema,
    /** Round 17.1 (F2): the operation report. */
    or_report: OrReportSchema,
    /**
     * Round 17.1 (H6, beslispunt 2a): which sentences of history and report are a clue, and why. Shown in the debrief
     * after the run; during play only one at a time, on request, when the setting allows it (2d).
     */
    clues: z.array(z.object({ text: z.string().min(1), why: z.string().min(1) })).min(1),
    /** Round 17.1 (F3): lines, drains, tube and catheter; one source for what the patient has. */
    access: z.array(AccessSchema).min(1),
    /** Round 17.1 (L3): the lumen of every pump at the start: infusion drug id or "onderhoud" → "access id/lumen". */
    pump_lumens: z.record(z.string()).default({}),
    /**
     * Words that name what the learner has to recognise (diagnosis, rhythm). They must not appear in anything the
     * learner sees during play before a result or a colleague could tell them (checked in tests).
     */
    blind_terms: z.array(z.string()).default([]),
  /** Round 4: drugs and products that lie ready at the bed (prefilled syringe, connected bag): faster to give. */
  prefilled: z.array(z.string()).default([]),
    references: z.array(z.object({ title: z.string(), authors: z.string(), source: z.string(), link: z.string().url() })).default([]),
    clinical_review: z.object({ author: z.string(), reviewer: z.string().nullable(), date: z.string(), sources: z.array(z.string()), validation_status: ValidationStatus }),
  })
  .superRefine((s, ctx) => {
    const ids = new Set<string>();
    for (const list of [s.expected_actions, s.harmful_actions, s.timeline, s.anchors]) {
      for (const x of list) {
        if (ids.has(x.id)) ctx.addIssue({ code: 'custom', message: `dubbele id ${x.id}` });
        ids.add(x.id);
      }
    }
    for (const e of s.expected_actions) {
      if (e.window.late_end_s !== undefined && e.window.late_end_s < e.window.end_s) ctx.addIssue({ code: 'custom', message: `${e.id}: late_end_s < end_s` });
    }
    // Round 17.1: templates name only what can be seen at the bed (R3, H4); access and model agree (L1, L3); clues
    // stand in the text (H6).
    for (const m of [...templateErrors(s), ...accessErrors(s)]) ctx.addIssue({ code: 'custom', message: m });
    const source = [...s.history.conditions, ...s.history.medication, ...s.history.allergies, s.history.function, ...Object.values(s.or_report)].join('\n');
    for (const c of s.clues) if (!source.includes(c.text)) ctx.addIssue({ code: 'custom', message: `${s.id}: aanwijzing staat niet in voorgeschiedenis of verslag: "${c.text}"` });
  });
export type Scenario = z.infer<typeof ScenarioSchema>;
