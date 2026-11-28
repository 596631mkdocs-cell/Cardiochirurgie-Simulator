import { DRUGS, DRUG_IDS, type DrugId } from './drugs';
import { emax, relax } from './math';
import type { ModelParams } from './params';
import type { DrugState } from './types';

export interface DrugEffects {
  svr: number;
  contractility: number;
  hr: number;
  /** Round 6b-A.2: multiplier on the sinus node rate only. */
  sinus: number;
  vu: number;
  pvr: number;
  vo2: number;
  /** Extra lactate production (mmol/L/h). */
  lactate: number;
  /** Combined sedation/analgesia level 0–1 (response additivity). */
  sedation: number;
  diuresis: number;
  /** Absolute iNO effect on PVR (0–1), used for adaptation/rebound. */
  inoEffect: number;
  /** Antiarrhythmic effect 0–1 (amiodarone). */
  antiarrhythmic: number;
  /** Neuromuscular block 0–1. */
  paralysis: number;
  /** Effect per drug and target, for the review mode and debrief. */
  detail: Partial<Record<DrugId, Record<string, number>>>;
}

/** First-order PK (asymmetric on/off time constants) and an effect compartment (§8.5). */
export function advanceDrugs(drugs: Record<DrugId, DrugState>, dt: number, p: ModelParams): void {
  for (const id of DRUG_IDS) {
    if (id === 'bicarbonaat') continue;
    const d = drugs[id];
    const dp = p.drugs[id];
    if (DRUGS[id].mode === 'bolus') {
      d.cp = relax(d.cp, 0, dt, dp.tauOff);
    } else {
      const tau = d.rate > d.cp ? dp.tauOn : dp.tauOff;
      d.cp = relax(d.cp, d.rate, dt, tau);
    }
    d.ce = relax(d.ce, d.cp, dt, dp.tauE0);
  }
}

/** Combine all drug effects into multipliers on model parameters. */
export function drugEffects(drugs: Record<DrugId, DrugState>, p: ModelParams, vasopressorSensitivity: number): DrugEffects {
  const fx: DrugEffects = { svr: 1, contractility: 1, hr: 1, sinus: 1, vu: 1, pvr: 1, vo2: 1, lactate: 0, sedation: 0, diuresis: 1, inoEffect: 0, antiarrhythmic: 0, paralysis: 0, detail: {} };
  let notSedated = 1;
  for (const id of DRUG_IDS) {
    const def = DRUGS[id];
    const ce = drugs[id].ce;
    if (ce <= 0 || def.effects.length === 0) continue;
    const detail: Record<string, number> = {};
    for (const target of def.effects) {
      const e = p.drugs[id].effects[target];
      if (!e) continue;
      let v = emax(ce, e.emax, e.ec50, e.hill);
      if (def.catecholamineSvr?.includes(target)) v *= vasopressorSensitivity;
      detail[target] = v;
      switch (target) {
        case 'svr':
        case 'svr_beta':
        case 'svr_alpha':
          fx.svr *= 1 + v;
          break;
        case 'contractility':
          fx.contractility *= 1 + v;
          break;
        case 'hr':
          fx.hr *= 1 + v;
          break;
        case 'sinus_rate':
          fx.sinus *= 1 + v;
          break;
        case 'vu':
          fx.vu *= 1 + v;
          break;
        case 'pvr':
          fx.pvr *= 1 + v;
          if (id === 'ino') fx.inoEffect = Math.abs(v);
          break;
        case 'vo2':
          fx.vo2 *= 1 + v;
          break;
        case 'lactate':
          fx.lactate += v;
          break;
        case 'sedation':
          notSedated *= 1 - Math.min(1, Math.max(0, v));
          break;
        case 'diuresis':
          fx.diuresis *= 1 + v;
          break;
        case 'antiarrhythmic':
          fx.antiarrhythmic = Math.min(1, fx.antiarrhythmic + v);
          break;
        case 'paralysis':
          fx.paralysis = Math.min(1, fx.paralysis + v);
          break;
      }
    }
    fx.detail[id] = detail;
  }
  fx.sedation = 1 - notSedated;
  return fx;
}
