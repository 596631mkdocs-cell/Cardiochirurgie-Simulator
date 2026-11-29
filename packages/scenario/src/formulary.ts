import { DRUGS, DRUG_IDS, type DrugId, type EffectTarget, type FluidId, type O2Device } from '@dsim/physio-engine';
import type { ScenarioRunner } from './runner';

/*
 * Round 4: one formulary for every case. It holds the drugs and products the model computes, and common drugs of a
 * cardiac ICU that it does not compute (marked): ordering those is possible, with a visible "gevolg onbekend". Only
 * structure lives here (names, units, route, category); doses and times come from the register.
 */
export type FormularyCategory = 'vasoactief' | 'sedatie' | 'ritme' | 'stolling' | 'vocht' | 'overig';
export const CATEGORY_LABEL: Record<FormularyCategory, string> = {
  vasoactief: 'Vasoactief en inotroop',
  sedatie: 'Sedatie, pijn en verslapping',
  ritme: 'Ritme en reanimatie',
  stolling: 'Stolling en bloed',
  vocht: 'Vocht',
  overig: 'Overig',
};
export const CATEGORIES = Object.keys(CATEGORY_LABEL) as FormularyCategory[];

export interface FormularyItem {
  id: string;
  label: string;
  kind: 'infusion' | 'bolus' | 'fluid';
  /** Dose unit as entered (mL for fluids). */
  unit: string;
  category: FormularyCategory;
  /** Does the model compute an effect? */
  modelled: boolean;
  route: string;
}

export const FLUID_NAME: Record<FluidId, string> = {
  kristalloid: 'Kristalloïd (gebalanceerd)',
  colloid: 'Colloïd',
  ery: 'Erytrocytenconcentraat',
  ffp: 'Plasma (FFP)',
  plt: 'Trombocytenconcentraat',
};
export const O2_NAME: Record<O2Device, string> = {
  geen: 'Geen zuurstof',
  neusbril: 'Neusbril',
  masker: 'Zuurstofmasker',
  highflow: 'High-flow neusbril',
  cpap: 'CPAP / NIV-masker',
};

const DRUG_CATEGORY: Record<Exclude<DrugId, 'ino'>, FormularyCategory> = {
  noradrenaline: 'vasoactief', adrenaline: 'vasoactief', vasopressine: 'vasoactief', dobutamine: 'vasoactief', milrinon: 'vasoactief', nitroglycerine: 'vasoactief',
  propofol: 'sedatie', midazolam: 'sedatie', morfine: 'sedatie', fentanyl: 'sedatie', rocuronium: 'sedatie',
  adrenaline_bolus: 'ritme', amiodaron: 'ritme', metoprolol: 'ritme', calcium: 'ritme',
  protamine: 'stolling', tranexaminezuur: 'stolling', fibrinogeen: 'stolling', pcc: 'stolling',
  furosemide: 'overig', bicarbonaat: 'overig',
};
const FLUID_CATEGORY: Record<FluidId, FormularyCategory> = { kristalloid: 'vocht', colloid: 'vocht', ery: 'stolling', ffp: 'stolling', plt: 'stolling' };

const IV = 'intraveneus';
/** Common drugs of a cardiac ICU that the model does not compute (structure only). */
const UNMODELLED: Omit<FormularyItem, 'modelled' | 'route'>[] = [
  { id: 'levosimendan', label: 'Levosimendan', kind: 'infusion', unit: 'µg/kg/min', category: 'vasoactief' },
  { id: 'dopamine', label: 'Dopamine', kind: 'infusion', unit: 'µg/kg/min', category: 'vasoactief' },
  { id: 'fenylefrine', label: 'Fenylefrine (bolus)', kind: 'bolus', unit: 'µg/kg', category: 'vasoactief' },
  { id: 'alprostadil', label: 'Alprostadil (PGE1)', kind: 'infusion', unit: 'µg/kg/min', category: 'vasoactief' },
  { id: 'sildenafil', label: 'Sildenafil', kind: 'bolus', unit: 'mg/kg', category: 'vasoactief' },
  { id: 'adenosine', label: 'Adenosine (bolus)', kind: 'bolus', unit: 'µg/kg', category: 'ritme' },
  { id: 'esmolol', label: 'Esmolol', kind: 'infusion', unit: 'µg/kg/min', category: 'ritme' },
  { id: 'digoxine', label: 'Digoxine', kind: 'bolus', unit: 'µg/kg', category: 'ritme' },
  { id: 'magnesiumsulfaat', label: 'Magnesiumsulfaat', kind: 'bolus', unit: 'mg/kg', category: 'ritme' },
  { id: 'ketamine', label: 'Ketamine (bolus)', kind: 'bolus', unit: 'mg/kg', category: 'sedatie' },
  { id: 'dexmedetomidine', label: 'Dexmedetomidine', kind: 'infusion', unit: 'µg/kg/u', category: 'sedatie' },
  { id: 'clonidine', label: 'Clonidine', kind: 'infusion', unit: 'µg/kg/u', category: 'sedatie' },
  { id: 'cisatracurium', label: 'Cisatracurium', kind: 'infusion', unit: 'µg/kg/min', category: 'sedatie' },
  { id: 'paracetamol', label: 'Paracetamol', kind: 'bolus', unit: 'mg/kg', category: 'sedatie' },
  { id: 'heparine', label: 'Heparine', kind: 'infusion', unit: 'E/kg/u', category: 'stolling' },
  { id: 'kaliumchloride', label: 'Kaliumchloride', kind: 'infusion', unit: 'mmol/kg/u', category: 'overig' },
  { id: 'hydrocortison', label: 'Hydrocortison', kind: 'bolus', unit: 'mg/kg', category: 'overig' },
];

export const FORMULARY: FormularyItem[] = [
  ...DRUG_IDS.filter((d): d is Exclude<DrugId, 'ino'> => d !== 'ino').map((d) => ({
    id: d, label: DRUGS[d].label.nl, kind: DRUGS[d].mode === 'bolus' ? ('bolus' as const) : ('infusion' as const), unit: DRUGS[d].unit, category: DRUG_CATEGORY[d], modelled: true, route: IV,
  })),
  ...(Object.keys(FLUID_NAME) as FluidId[]).map((f) => ({ id: f, label: FLUID_NAME[f], kind: 'fluid' as const, unit: 'mL', category: FLUID_CATEGORY[f], modelled: true, route: IV })),
  ...UNMODELLED.map((u) => ({ ...u, modelled: false, route: IV })),
];

export function formularyItem(id: string): FormularyItem | undefined {
  return FORMULARY.find((f) => f.id === id);
}

const EFFECT_NL: Record<EffectTarget, string> = {
  svr: 'systemische vaatweerstand',
  svr_beta: 'vaatverwijding (bèta)',
  svr_alpha: 'vaatvernauwing (alfa)',
  contractility: 'contractiliteit',
  hr: 'hartfrequentie',
  sinus_rate: 'sinusfrequentie',
  vu: 'veneuze capaciteit (voorbelasting)',
  pvr: 'longvaatweerstand',
  lactate: 'lactaatproductie',
  vo2: 'zuurstofverbruik',
  sedation: 'sedatie en pijnstilling',
  diuresis: 'diurese',
  antiarrhythmic: 'ritmecontrole',
  paralysis: 'spierverslapping',
};
/** Round 6b-A.2: what the model does not compute for a drug, shown with what it does. */
export const MODEL_LIMITS: Partial<Record<DrugId, string[]>> = {
  amiodaron: ['het effect op de AV-geleiding is niet gemodelleerd (het model kent geen PQ-tijd)'],
};
/** Effects the model computes outside the drug-effect table (acid-base, clotting, resuscitation). */
const EXTRA_EFFECTS: Partial<Record<DrugId, string[]>> = {
  bicarbonaat: ['buffer (base excess)'],
  adrenaline_bolus: ['werkt als adrenaline: contractiliteit, hartfrequentie, vaatweerstand'],
  protamine: ['heparine neutraliseren'],
  tranexaminezuur: ['fibrinolyse remmen'],
  fibrinogeen: ['fibrinogeen aanvullen'],
  pcc: ['stollingsfactoren aanvullen'],
};

export interface ModelInfo {
  /** Usual dose range (register). */
  usual: [number, number];
  /** Up to this dose the model computes the effect; above it the consequence is unknown. */
  modelMax: number;
  unit: string;
  effects: string[];
  /** Round 6b-A.2: what the model leaves out for this drug (honest labelling). */
  limits: string[];
}

/** What the model does with a drug, for the prescribing panel (null for fluids and unmodelled items). */
export function modelInfo(id: string, r: ScenarioRunner): ModelInfo | null {
  if (!(id in DRUGS)) return null;
  const d = id as DrugId;
  const p = r.patient.p.drugs[d];
  return { usual: [p.doseLow, p.doseHigh], modelMax: p.doseWarn, unit: DRUGS[d].unit, effects: [...(EXTRA_EFFECTS[d] ?? []), ...DRUGS[d].effects.map((e) => EFFECT_NL[e])], limits: MODEL_LIMITS[d] ?? [] };
}

/** "0,15" (Dutch decimals, at most three). */
export function nlNumber(x: number): string {
  return String(Math.round(x * 1000) / 1000).replace('.', ',');
}
