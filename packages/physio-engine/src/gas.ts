import { clamp, findRoot, newtonBracketed } from './math';
import { EPS, ML_PER_DL_PER_L, PH_SEARCH_MAX, PH_SEARCH_MIN, PO2_SEARCH_MIN, SUPPLY_ITER, SUPPLY_TOL } from './numerics';
import type { ModelParams } from './params';

/** Hill saturation S = P^n/(P^n + P50^n) (§8.4). */
export function saturation(po2: number, p50: number, n: number): number {
  if (po2 <= 0) return 0;
  const a = Math.pow(po2, n);
  return a / (a + Math.pow(p50, n));
}

/** O2 content (mL/dL) = 1.34·Hb·S + 0.0031·PO2 (§8.4). */
export function o2Content(po2: number, hb: number, p50: number, n: number, huefner: number, sol: number): number {
  return huefner * hb * saturation(po2, p50, n) + sol * po2;
}

/** Invert the content curve with a safeguarded Newton iteration on the Hill curve. */
export function po2FromContent(c: number, hb: number, p50: number, n: number, huefner: number, sol: number, hi: number, guess: number) {
  const f = (p: number) => o2Content(p, hb, p50, n, huefner, sol) - c;
  const df = (p: number) => {
    const pn = Math.pow(p, n);
    const p50n = Math.pow(p50, n);
    const dS = (n * Math.pow(p, n - 1) * p50n) / Math.pow(pn + p50n, 2);
    return huefner * hb * dS + sol;
  };
  const top = Math.max(hi, PO2_SEARCH_MIN * 2);
  if (f(PO2_SEARCH_MIN) >= 0) return { po2: PO2_SEARCH_MIN, iterations: 0, converged: true };
  if (f(top) <= 0) return { po2: top, iterations: 0, converged: true };
  const r = newtonBracketed(f, df, PO2_SEARCH_MIN, top, guess);
  return { po2: r.x, iterations: r.iterations, converged: r.converged };
}

/** Alveolar gas equation PAO2 = FiO2·(Patm − PH2O) − PaCO2/RQ (§8.4). */
export function alveolarPo2(fio2: number, paco2: number, p: ModelParams): number {
  return Math.max(PO2_SEARCH_MIN, fio2 * (p.o2.pAtm - p.o2.pH2o) - paco2 / p.o2.rq);
}

export interface OxygenInput {
  fio2: number;
  paco2: number;
  hb: number;
  p50: number;
  co: number;
  coFloor: number;
  shunt: number;
  vo2Demand: number;
  pao2Guess: number;
}

export interface OxygenResult {
  pao2Alv: number;
  pao2: number;
  sao2: number;
  cao2: number;
  cvo2: number;
  svo2: number;
  pvo2: number;
  do2: number;
  vo2: number;
  o2er: number;
  iterations: number;
  converged: boolean;
}

/**
 * Oxygen transport with venous admixture. With Qs/Qt = (Cc − Ca)/(Cc − Cv) and Cv = Ca − VO2/(10·CO):
 * Ca = Cc − (Qs/(1 − Qs))·VO2/(10·CO). VO2 becomes supply-dependent above the maximal extraction.
 */
export function oxygen(x: OxygenInput, p: ModelParams): OxygenResult {
  const { hillN: n, huefner, solubility: sol } = p.o2;
  const co = Math.max(x.co, x.coFloor);
  const pao2Alv = alveolarPo2(x.fio2, x.paco2, p);
  const cc = o2Content(pao2Alv, x.hb, x.p50, n, huefner, sol);
  const qs = x.shunt;
  let vo2 = x.vo2Demand;
  let ca = cc;
  for (let i = 0; i < SUPPLY_ITER; i++) {
    ca = Math.max(0, cc - (qs / (1 - qs)) * (vo2 / (ML_PER_DL_PER_L * co)));
    const do2 = ML_PER_DL_PER_L * co * ca;
    const next = Math.min(x.vo2Demand, p.o2.erMax * do2);
    if (Math.abs(next - vo2) < SUPPLY_TOL) {
      vo2 = next;
      break;
    }
    vo2 = next;
  }
  ca = Math.max(0, cc - (qs / (1 - qs)) * (vo2 / (ML_PER_DL_PER_L * co)));
  const a = po2FromContent(ca, x.hb, x.p50, n, huefner, sol, pao2Alv, x.pao2Guess);
  const cv = Math.max(0, ca - vo2 / (ML_PER_DL_PER_L * co));
  const v = po2FromContent(cv, x.hb, x.p50, n, huefner, sol, a.po2, a.po2 / 2);
  const do2 = ML_PER_DL_PER_L * co * ca;
  return {
    pao2Alv,
    pao2: a.po2,
    sao2: saturation(a.po2, x.p50, n),
    cao2: ca,
    cvo2: cv,
    svo2: saturation(v.po2, x.p50, n),
    pvo2: v.po2,
    do2,
    vo2,
    o2er: do2 > 0 ? vo2 / do2 : 1,
    iterations: a.iterations + v.iterations,
    converged: a.converged && v.converged,
  };
}

/** Bohr effect on P50: log10 P50 shifts by `bohr` per pH unit. */
export function p50Effective(p50: number, ph: number, p: ModelParams): number {
  return p50 * Math.pow(10, p.o2.bohr * (p.ab.vsPhRef - ph));
}

/**
 * Acid–base (§8.4 and ADR-0002): the metabolic state is the standard base excess (lactate lowers it
 * one-to-one); pH and HCO3 follow from Henderson–Hasselbalch and the Van Slyke relation
 * BE = 0,93·(HCO3 − 24,4 + 14,8·(pH − 7,4)), solved together. Pure respiratory changes keep BE constant.
 */
export function acidBase(sbe: number, paco2: number, p: ModelParams): { ph: number; hco3: number } {
  const { pk, sCo2, vsHco3Ref, vsBeta, vsFactor, vsPhRef } = p.ab;
  const hco3Of = (ph: number) => vsHco3Ref + sbe / vsFactor - vsBeta * (ph - vsPhRef);
  const f = (ph: number) => {
    const h = Math.max(hco3Of(ph), EPS);
    return pk + Math.log10(h / (sCo2 * paco2)) - ph;
  };
  const r = findRoot(f, PH_SEARCH_MIN, PH_SEARCH_MAX);
  const ph = clamp(r.x, PH_SEARCH_MIN, PH_SEARCH_MAX);
  return { ph, hco3: Math.max(0, hco3Of(ph)) };
}

/** Hypoxic pulmonary vasoconstriction factor, normalised to 1 at the reference alveolar PO2. */
export function hpvFactor(pao2Alv: number, ref: number, p: ModelParams): number {
  const h = (x: number) => 1 / (1 + Math.pow(x / p.pvr.hpvP50, p.pvr.hpvN));
  return (1 + p.pvr.hpvGain * h(pao2Alv)) / (1 + p.pvr.hpvGain * h(ref));
}

/** Acidosis raises PVR: exp(−s·(pH − pH_ref)). */
export function phPvrFactor(ph: number, ref: number, p: ModelParams): number {
  return Math.exp(-p.pvr.phSensitivity * (ph - ref));
}

/** Recruitable fraction of lung for a given end-expiratory pressure (0–1). */
export function recruitment(peep: number, p: ModelParams): number {
  return 1 - Math.exp(-Math.max(0, peep) / p.o2.recruitPeep50);
}
