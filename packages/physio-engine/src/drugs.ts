/**
 * Drug catalogue: structure only (mode, unit, which effects). All numbers (time constants,
 * Emax, EC50, Hill, dose ranges, concentrations) come from the register under `drug.<id>.*`.
 */
export type InfusionDrugId =
  | 'noradrenaline'
  | 'adrenaline'
  | 'vasopressine'
  | 'dobutamine'
  | 'milrinon'
  | 'nitroglycerine'
  | 'propofol'
  | 'midazolam'
  | 'morfine'
  | 'ino';
export type BolusDrugId =
  | 'fentanyl'
  | 'furosemide'
  | 'bicarbonaat'
  // run 2: resuscitation, rhythm, relaxation and haemostasis
  | 'adrenaline_bolus'
  | 'amiodaron'
  | 'calcium'
  | 'metoprolol'
  | 'rocuronium'
  | 'protamine'
  | 'tranexaminezuur'
  | 'fibrinogeen'
  | 'pcc';
export type DrugId = InfusionDrugId | BolusDrugId;

export type EffectTarget =
  | 'svr'
  | 'svr_beta'
  | 'svr_alpha'
  | 'contractility'
  | 'hr'
  /** Round 6b-A.2: the sinus node only (not AF, JET or escape rhythms), e.g. amiodarone in sinus rhythm. */
  | 'sinus_rate'
  | 'vu'
  | 'pvr'
  | 'lactate'
  | 'vo2'
  | 'sedation'
  | 'diuresis'
  | 'antiarrhythmic'
  | 'paralysis';

export interface DrugDef {
  mode: 'infusion' | 'bolus' | 'inhaled';
  /** Dose unit as shown to the user. */
  unit: string;
  /** Pump-rate unit conversion: 'per_min' (dose/kg/min), 'per_h' (dose/kg/h) or 'none'. */
  rateBasis: 'per_min' | 'per_h' | 'none';
  /** Concentration unit (per mL). */
  concUnit: string;
  effects: EffectTarget[];
  /** α-adrenergic vasoconstriction that is blunted in vasoplegia (vasopressor sensitivity). */
  catecholamineSvr?: EffectTarget[];
  label: { nl: string; en: string };
}

export const DRUGS: Record<DrugId, DrugDef> = {
  noradrenaline: {
    mode: 'infusion', unit: 'µg/kg/min', rateBasis: 'per_min', concUnit: 'µg/mL',
    effects: ['svr', 'contractility', 'hr', 'vu', 'pvr'], catecholamineSvr: ['svr'],
    label: { nl: 'Noradrenaline', en: 'Noradrenaline' },
  },
  adrenaline: {
    mode: 'infusion', unit: 'µg/kg/min', rateBasis: 'per_min', concUnit: 'µg/mL',
    effects: ['contractility', 'hr', 'svr_beta', 'svr_alpha', 'lactate', 'vo2'], catecholamineSvr: ['svr_alpha'],
    label: { nl: 'Adrenaline', en: 'Adrenaline' },
  },
  vasopressine: {
    mode: 'infusion', unit: 'mIE/kg/min', rateBasis: 'per_min', concUnit: 'mIE/mL',
    effects: ['svr'], label: { nl: 'Vasopressine', en: 'Vasopressin' },
  },
  dobutamine: {
    mode: 'infusion', unit: 'µg/kg/min', rateBasis: 'per_min', concUnit: 'µg/mL',
    effects: ['contractility', 'hr', 'svr'], label: { nl: 'Dobutamine', en: 'Dobutamine' },
  },
  milrinon: {
    mode: 'infusion', unit: 'µg/kg/min', rateBasis: 'per_min', concUnit: 'µg/mL',
    effects: ['contractility', 'svr', 'pvr'], label: { nl: 'Milrinon', en: 'Milrinone' },
  },
  nitroglycerine: {
    mode: 'infusion', unit: 'µg/kg/min', rateBasis: 'per_min', concUnit: 'µg/mL',
    effects: ['vu', 'svr', 'pvr'], label: { nl: 'Nitroglycerine', en: 'Nitroglycerin' },
  },
  propofol: {
    mode: 'infusion', unit: 'mg/kg/u', rateBasis: 'per_h', concUnit: 'mg/mL',
    effects: ['sedation', 'svr', 'contractility'], label: { nl: 'Propofol', en: 'Propofol' },
  },
  midazolam: {
    mode: 'infusion', unit: 'mg/kg/u', rateBasis: 'per_h', concUnit: 'mg/mL',
    effects: ['sedation', 'svr'], label: { nl: 'Midazolam', en: 'Midazolam' },
  },
  morfine: {
    mode: 'infusion', unit: 'µg/kg/u', rateBasis: 'per_h', concUnit: 'µg/mL',
    effects: ['sedation'], label: { nl: 'Morfine', en: 'Morphine' },
  },
  ino: {
    mode: 'inhaled', unit: 'ppm', rateBasis: 'none', concUnit: 'ppm',
    effects: ['pvr'], label: { nl: 'Stikstofmonoxide (iNO)', en: 'Inhaled nitric oxide' },
  },
  fentanyl: {
    mode: 'bolus', unit: 'µg/kg', rateBasis: 'none', concUnit: 'µg/mL',
    effects: ['sedation', 'svr'], label: { nl: 'Fentanyl (bolus)', en: 'Fentanyl (bolus)' },
  },
  furosemide: {
    mode: 'bolus', unit: 'mg/kg', rateBasis: 'none', concUnit: 'mg/mL',
    effects: ['diuresis'], label: { nl: 'Furosemide (bolus)', en: 'Furosemide (bolus)' },
  },
  bicarbonaat: {
    mode: 'bolus', unit: 'mmol/kg', rateBasis: 'none', concUnit: 'mmol/mL',
    effects: [], label: { nl: 'Natriumbicarbonaat', en: 'Sodium bicarbonate' },
  },
  adrenaline_bolus: {
    mode: 'bolus', unit: 'µg/kg', rateBasis: 'none', concUnit: 'µg/mL',
    effects: [], label: { nl: 'Adrenaline (bolus)', en: 'Adrenaline (bolus)' },
  },
  amiodaron: {
    mode: 'bolus', unit: 'mg/kg', rateBasis: 'none', concUnit: 'mg/mL',
    effects: ['antiarrhythmic', 'svr', 'contractility', 'sinus_rate'], label: { nl: 'Amiodaron (bolus)', en: 'Amiodarone (bolus)' },
  },
  calcium: {
    mode: 'bolus', unit: 'mg/kg', rateBasis: 'none', concUnit: 'mg/mL',
    effects: ['contractility', 'svr'], label: { nl: 'Calciumchloride (bolus)', en: 'Calcium chloride (bolus)' },
  },
  metoprolol: {
    mode: 'bolus', unit: 'mg/kg', rateBasis: 'none', concUnit: 'mg/mL',
    effects: ['hr', 'contractility'], label: { nl: 'Metoprolol (bolus)', en: 'Metoprolol (bolus)' },
  },
  rocuronium: {
    mode: 'bolus', unit: 'mg/kg', rateBasis: 'none', concUnit: 'mg/mL',
    effects: ['paralysis'], label: { nl: 'Rocuronium (spierverslapper)', en: 'Rocuronium (neuromuscular blocker)' },
  },
  protamine: {
    mode: 'bolus', unit: 'mg/kg', rateBasis: 'none', concUnit: 'mg/mL',
    effects: ['svr'], label: { nl: 'Protamine', en: 'Protamine' },
  },
  tranexaminezuur: {
    mode: 'bolus', unit: 'mg/kg', rateBasis: 'none', concUnit: 'mg/mL',
    effects: [], label: { nl: 'Tranexaminezuur', en: 'Tranexamic acid' },
  },
  fibrinogeen: {
    mode: 'bolus', unit: 'mg/kg', rateBasis: 'none', concUnit: 'mg/mL',
    effects: [], label: { nl: 'Fibrinogeenconcentraat', en: 'Fibrinogen concentrate' },
  },
  pcc: {
    mode: 'bolus', unit: 'E/kg', rateBasis: 'none', concUnit: 'E/mL',
    effects: [], label: { nl: 'Protrombinecomplex (PCC)', en: 'Prothrombin complex (PCC)' },
  },
};

/** Drugs that act on coagulation (handled by the L4 coagulation model, not by the PD model). */
export const HAEMOSTATIC_DRUGS: BolusDrugId[] = ['protamine', 'tranexaminezuur', 'fibrinogeen', 'pcc'];

export const DRUG_IDS = Object.keys(DRUGS) as DrugId[];
export const INFUSION_DRUG_IDS = DRUG_IDS.filter((d) => DRUGS[d].mode !== 'bolus') as InfusionDrugId[];
export const BOLUS_DRUG_IDS = DRUG_IDS.filter((d) => DRUGS[d].mode === 'bolus') as BolusDrugId[];

/** Pump rate in mL/h for a weight-based dose (structural unit arithmetic only). */
export function pumpRateMlH(drug: DrugId, dose: number, weightKg: number, conc: number): number | null {
  const d = DRUGS[drug];
  if (conc <= 0) return null;
  if (d.rateBasis === 'per_min') return (dose * weightKg * 60) / conc;
  if (d.rateBasis === 'per_h') return (dose * weightKg) / conc;
  return null;
}
