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

/** The proposal (quasi-static pad, qs.ts): fixed step, cap on steps per frame, and the meshes in rising fineness. */
export const QS = { hMs: 1000 / 120, maxSteps: 12 };

/**
 * Browser runs. `qs`: the proposal on that mesh, with the needle dragged to and fro (the kernel moves every step:
 * the expensive case). `cfg`: the first model (XPBD) with that cell. `rem`: also with the CPU slowed down 2× and 4×.
 * `klein`: also in a small window, to show how much of the frame is software drawing.
 */
export const BROWSER_CASES = [
  { label: 'voorstel u2 (2 mm overal)', qs: 'u2', rem: true },
  { label: 'voorstel g1.33 (1,33 mm bij de naald)', qs: 'g1.33', rem: true },
  { label: 'voorstel g1 (1 mm bij de naald)', qs: 'g1', rem: true, klein: true, kort: true },
  { label: 'voorstel g1h (1 mm, vier lagen)', qs: 'g1h' },
  { label: 'voorstel g0.67 (0,67 mm bij de naald)', qs: 'g0.67', rem: true },
  { label: 'voorstel g0.5 (0,5 mm bij de naald)', qs: 'g0.5' },
  { label: 'voorstel u1 (1 mm overal)', qs: 'u1' },
  { label: 'eerste model, cel 2 mm, stap 1 ms', cfg: { cell: 2 }, hMs: 1, maxSteps: 40, kort: true },
  { label: 'eerste model, cel 1 mm, stap 1 ms', cfg: { cell: 1 }, hMs: 1, maxSteps: 40 },
];
