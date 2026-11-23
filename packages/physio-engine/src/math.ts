import { BISECT_EVERY, EPS, ROOT_MAX_ITER, ROOT_TOL, NEWTON_MAX_ITER, NEWTON_TOL } from './numerics';

export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
export const logistic = (x: number) => 1 / (1 + Math.exp(-x));

/** Exact discretisation of dx/dt = (target − x)/τ over a step dt. */
export function relax(x: number, target: number, dt: number, tau: number): number {
  if (tau <= 0) return target;
  return target + (x - target) * Math.exp(-dt / tau);
}

/** Emax model E = Emax·C^h/(EC50^h + C^h) (§8.5). */
export function emax(c: number, eMax: number, ec50: number, hill: number): number {
  if (c <= 0) return 0;
  const ch = Math.pow(c, hill);
  return (eMax * ch) / (Math.pow(ec50, hill) + ch);
}

export interface RootResult {
  x: number;
  iterations: number;
  converged: boolean;
}

/**
 * Bracketed root finder (Illinois variant of regula falsi, bisection fallback).
 * Requires f(a) and f(b) of opposite sign (or zero). Deterministic and robust.
 */
export function findRoot(f: (x: number) => number, a: number, b: number, tol = ROOT_TOL, maxIter = ROOT_MAX_ITER): RootResult {
  let fa = f(a);
  let fb = f(b);
  if (fa === 0) return { x: a, iterations: 0, converged: true };
  if (fb === 0) return { x: b, iterations: 0, converged: true };
  if (fa * fb > 0) {
    // No sign change: return the end with the smallest residual (caller decides what that means).
    return { x: Math.abs(fa) < Math.abs(fb) ? a : b, iterations: 0, converged: false };
  }
  let side = 0;
  let c = a;
  for (let i = 1; i <= maxIter; i++) {
    c = (fa * b - fb * a) / (fa - fb);
    // Fall back to bisection if regula falsi stalls at an end.
    if (!(c > Math.min(a, b) && c < Math.max(a, b))) c = (a + b) / 2;
    const fc = f(c);
    if (Math.abs(fc) < EPS || Math.abs(b - a) < tol * (1 + Math.abs(c))) return { x: c, iterations: i, converged: true };
    if (fc * fb > 0) {
      b = c;
      fb = fc;
      if (side === -1) fa /= 2;
      side = -1;
    } else {
      a = c;
      fa = fc;
      if (side === 1) fb /= 2;
      side = 1;
    }
    // Every few iterations force a bisection to guarantee bracket shrinkage.
    if (i % BISECT_EVERY === 0) {
      const m = (a + b) / 2;
      const fm = f(m);
      if (fm * fa > 0) {
        a = m;
        fa = fm;
      } else {
        b = m;
        fb = fm;
      }
    }
  }
  return { x: c, iterations: maxIter, converged: false };
}

/**
 * Safeguarded Newton iteration on [lo, hi] for an increasing function f with derivative df.
 * Falls back to bisection whenever a Newton step leaves the bracket (§8.4: Newton on the Hill curve).
 */
export function newtonBracketed(
  f: (x: number) => number,
  df: (x: number) => number,
  lo: number,
  hi: number,
  x0: number,
  tol = NEWTON_TOL,
  maxIter = NEWTON_MAX_ITER,
): RootResult {
  let a = lo;
  let b = hi;
  let x = clamp(x0, lo, hi);
  for (let i = 1; i <= maxIter; i++) {
    const fx = f(x);
    if (Math.abs(fx) < tol) return { x, iterations: i, converged: true };
    if (fx > 0) b = x;
    else a = x;
    const d = df(x);
    let xn = d > 0 ? x - fx / d : (a + b) / 2;
    if (!(xn > a && xn < b)) xn = (a + b) / 2;
    if (Math.abs(xn - x) < tol * (1 + Math.abs(x))) return { x: xn, iterations: i, converged: true };
    x = xn;
  }
  return { x, iterations: maxIter, converged: false };
}
