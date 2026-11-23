import type { PatientState } from './types';

export interface GuytonCurves {
  /** Systemic venous return line (CVP, flow L/min). */
  venousReturn: [number, number][];
  /** Ventricular function curve feeding from the systemic veins, afterload frozen at the current value. */
  cardiacFunction: [number, number][];
  operatingPoint: [number, number];
  msfp: number;
  pit: number;
}

/**
 * Curves for the Guyton diagram in the lab (§8.4: "het snijpunt van de hartfunctiecurve en de
 * veneuze-returncurve"). The function curve is scaled so that it passes exactly through the
 * current operating point (afterload held at its current value).
 */
export function guytonCurves(s: PatientState, xMax: number, n = 60): GuytonCurves {
  const o = s.out;
  const k = s.p.hemo.kRv;
  const x0 = Math.max(o.cvp - o.pit, Number.EPSILON);
  const capacity = o.co / (1 - Math.exp(-x0 / k));
  const venousReturn: [number, number][] = [];
  const cardiacFunction: [number, number][] = [];
  const lo = Math.min(0, o.pit);
  for (let i = 0; i <= n; i++) {
    const cvp = lo + ((xMax - lo) * i) / n;
    const vr = (o.msfp - cvp) / s.k.rvrSys;
    if (vr >= 0) venousReturn.push([cvp, vr]);
    cardiacFunction.push([cvp, cvp <= o.pit ? 0 : capacity * (1 - Math.exp(-(cvp - o.pit) / k))]);
  }
  return { venousReturn, cardiacFunction, operatingPoint: [o.cvp, o.co], msfp: o.msfp, pit: o.pit };
}
