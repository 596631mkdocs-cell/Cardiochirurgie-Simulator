// Ronde 11, meting: the pad of the measurement, shared by proeven.ts (Node) and browser.mjs (Chromium).
// These are placeholders of the measurement, not register values: nobody has measured a practice pad yet.
// The thickness is read from the register in proeven.ts; here it is repeated only for the browser run.

/** First model: the starting point of the measurement (before the design question). */
export const PAD = {
  cell: 2,
  lx: 40, ly: 4, lz: 30, // mm; ly equals or.tissue_thickness_mm (checked in proeven.ts)
  young: 0.05, // N/mm²: chosen so that the indentation stiffness under the tip is of the order of or.indent_k1_n_mm
  poisson: 0.45,
  density: 1e-6, // kg/mm³ (water)
  massScale: 1000,
  model: 'neo',
  iterations: 1,
  damping: 20, // 1/s
};

/** Mesh sizes of the timing and frame-rate runs (mm). */
export const CELLS = [4, 2, 1.33, 1, 0.67, 0.5];

/** Browser runs: cell, fixed step and the cap on steps per frame. `rem`: also with the CPU slowed down 2× and 4×. */
export const BROWSER_CASES = [
  { label: 'cel 4 mm, stap 1 ms', cfg: { cell: 4 }, hMs: 1, maxSteps: 40 },
  { label: 'cel 2 mm, stap 1 ms', cfg: { cell: 2 }, hMs: 1, maxSteps: 40, rem: true, kort: true },
  { label: 'cel 1,33 mm, stap 1 ms', cfg: { cell: 1.33 }, hMs: 1, maxSteps: 40, rem: true },
  { label: 'cel 1 mm, stap 1 ms', cfg: { cell: 1 }, hMs: 1, maxSteps: 40, rem: true, kort: true },
  { label: 'cel 1 mm, stap 4 ms', cfg: { cell: 1 }, hMs: 4, maxSteps: 10 },
  { label: 'cel 0,67 mm, stap 4 ms', cfg: { cell: 0.67 }, hMs: 4, maxSteps: 10 },
  { label: 'cel 0,5 mm, stap 4 ms', cfg: { cell: 0.5 }, hMs: 4, maxSteps: 10 },
];
