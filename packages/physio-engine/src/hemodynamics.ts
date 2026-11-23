import { findRoot } from './math';
import { COUPLING_MAX_ITER, COUPLING_TOL } from './numerics';

/** L0 (§8.4): static relations without time. MAP = CO·SVR + CVP, CO = HR·SV. */
export function staticRelations(x: { hr: number; svMl: number; svrWu: number; cvp: number }) {
  const co = (x.hr * x.svMl) / 1000;
  const map = co * x.svrWu + x.cvp;
  return { co, map };
}

/**
 * Diastolic filling factor relative to baseline. Systole shortens with the RR interval
 * (t_sys = t_sys0·(RR/RR0)^e); filling is 1 − exp(−t_dia/τ_fill), normalised to 1 at baseline.
 */
export function fillFactor(hr: number, rr0: number, tSys0: number, tauFill: number, exponent: number): number {
  const rr = 60 / Math.max(hr, 1);
  const tSys = tSys0 * Math.pow(rr / rr0, exponent);
  const tDia = Math.max(rr - tSys, 0);
  const tDia0 = Math.max(rr0 - tSys0, 0);
  const f = 1 - Math.exp(-tDia / tauFill);
  const f0 = 1 - Math.exp(-tDia0 / tauFill);
  return f0 > 0 ? f / f0 : 0;
}

/** Afterload factor g(P) = 1 / max(floor, 1 + β·(P/Pref − 1)); g(Pref) = 1. */
export function afterload(p: number, pRef: number, beta: number, floor: number): number {
  return 1 / Math.max(floor, 1 + beta * (p / pRef - 1));
}

/** The failing heart is more afterload-sensitive: β_eff = β·(1 + gain·max(0, 1 − c)). */
export function betaEffective(beta: number, contractility: number, failGain: number): number {
  return beta * (1 + failGain * Math.max(0, 1 - contractility));
}

export interface SideInput {
  /** Mean filling pressure of the compartment that feeds this ventricle (MSFP or pulmonary). */
  mfp: number;
  /** Resistance to venous return of that compartment (mmHg·min/L). */
  rvr: number;
  hr: number;
  fill: number;
  /** SVmax × contractility (mL). */
  svCap: number;
  k: number;
  beta: number;
  pRef: number;
  floor: number;
  pit: number;
  /** Afterload pressure as a function of this ventricle's output (L/min). */
  afterloadOf: (co: number) => number;
}

export interface SideResult {
  co: number;
  /** Filling pressure (CVP for the RV / L1 heart, LAP for the LV). */
  p: number;
  iterations: number;
}

/**
 * One ventricle fed by one venous compartment (Guyton): find the filling pressure where the
 * ventricular function curve meets the venous-return line (§8.4: "het snijpunt").
 * H(p) = HR·SVcap·fill·g(afterload)·(1 − e^{−(p − Pit)/k}); VR(p) = (MFP − p)/Rvr.
 */
export function solveSide(x: SideInput): SideResult {
  if (x.mfp <= x.pit || x.svCap <= 0 || x.hr <= 0) return { co: 0, p: x.mfp, iterations: 0 };
  const residual = (p: number) => {
    const vr = (x.mfp - p) / x.rvr;
    const g = afterload(x.afterloadOf(vr), x.pRef, x.beta, x.floor);
    const h = (x.hr * x.svCap * x.fill * g * (1 - Math.exp(-(p - x.pit) / x.k))) / 1000;
    return h - vr;
  };
  const r = findRoot(residual, x.pit, x.mfp);
  return { co: Math.max(0, (x.mfp - r.x) / x.rvr), p: r.x, iterations: r.iterations };
}

export interface HemoInput {
  hr: number;
  fill: number;
  pit: number;
  floor: number;
  svr: number;
  // L1 / RV
  svmaxRV: number;
  kRV: number;
  betaRV: number;
  papRef: number;
  contractRV: number;
  // L1 heart afterload / LV
  svmaxLV: number;
  kLV: number;
  betaLV: number;
  mapRef: number;
  contractLV: number;
  // circulation
  cSys: number;
  rvrSys: number;
  pvr: number;
  cPul: number;
  rvrPul: number;
}

export interface HemoResult {
  co: number;
  cvp: number;
  lap: number;
  map: number;
  pap: number;
  msfp: number;
  vpul: number;
  converged: boolean;
}

/** L1: one heart (RV-shaped preload curve, systemic afterload) and the systemic Guyton circuit. */
export function solveL1(x: HemoInput, vsSys: number, betaFailGain: number): HemoResult {
  const msfp = vsSys / x.cSys;
  const beta = betaEffective(x.betaLV, x.contractLV, betaFailGain);
  const side = solveSide({
    mfp: msfp, rvr: x.rvrSys, hr: x.hr, fill: x.fill, svCap: x.svmaxRV * x.contractLV, k: x.kRV,
    beta, pRef: x.mapRef, floor: x.floor, pit: x.pit,
    // MAP = CO·SVR + CVP, with CVP = MSFP − CO·Rvr on the venous-return line.
    afterloadOf: (co) => co * x.svr + (msfp - co * x.rvrSys),
  });
  const co = side.co;
  const cvp = side.p;
  return { co, cvp, lap: Number.NaN, map: co * x.svr + cvp, pap: Number.NaN, msfp, vpul: Number.NaN, converged: true };
}

/**
 * L2: RV and LV in series with a systemic and a pulmonary compartment sharing the stressed volume.
 * Equilibrium: find the pulmonary stressed volume where RV output equals LV output (both sides solved
 * as Guyton intersections, coupled through PAP = CO·PVR + LAP and MAP = CO·SVR + CVP).
 */
export function solveL2(x: HemoInput, vsTotal: number, betaFailGain: number, warm: { cvp: number; lap: number }): HemoResult {
  const betaRV = betaEffective(x.betaRV, x.contractRV, betaFailGain);
  const betaLV = betaEffective(x.betaLV, x.contractLV, betaFailGain);
  let cvp = warm.cvp;
  let lap = warm.lap;
  let coupled = true;
  const sides = (vpul: number) => {
    const msfp = (vsTotal - vpul) / x.cSys;
    const mpfp = vpul / x.cPul;
    let rv: SideResult = { co: 0, p: cvp, iterations: 0 };
    let lv: SideResult = { co: 0, p: lap, iterations: 0 };
    for (let i = 0; i < COUPLING_MAX_ITER; i++) {
      const lapPrev = lap;
      const cvpPrev = cvp;
      rv = solveSide({
        mfp: msfp, rvr: x.rvrSys, hr: x.hr, fill: x.fill, svCap: x.svmaxRV * x.contractRV, k: x.kRV,
        beta: betaRV, pRef: x.papRef, floor: x.floor, pit: x.pit, afterloadOf: (co) => co * x.pvr + lap,
      });
      cvp = rv.p;
      lv = solveSide({
        mfp: mpfp, rvr: x.rvrPul, hr: x.hr, fill: x.fill, svCap: x.svmaxLV * x.contractLV, k: x.kLV,
        beta: betaLV, pRef: x.mapRef, floor: x.floor, pit: x.pit, afterloadOf: (co) => co * x.svr + cvp,
      });
      lap = lv.p;
      if (Math.abs(lap - lapPrev) + Math.abs(cvp - cvpPrev) < COUPLING_TOL) break;
      if (i === COUPLING_MAX_ITER - 1) coupled = false;
    }
    return { rv, lv, msfp, mpfp };
  };
  if (vsTotal <= 0) {
    return { co: 0, cvp: 0, lap: 0, map: 0, pap: 0, msfp: 0, vpul: 0, converged: false };
  }
  const root = findRoot((vpul) => {
    const s = sides(vpul);
    return s.rv.co - s.lv.co;
  }, 0, vsTotal);
  const s = sides(root.x);
  const co = (s.rv.co + s.lv.co) / 2;
  const map = co * x.svr + s.rv.p;
  const pap = co * x.pvr + s.lv.p;
  return { co, cvp: s.rv.p, lap: s.lv.p, map, pap, msfp: s.msfp, vpul: root.x, converged: root.converged && coupled };
}
