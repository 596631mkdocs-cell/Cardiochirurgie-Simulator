import { describeAction, tijd, type TrendPoint, type WhatIfResult } from '@dsim/scenario';

export { tijd };

/**
 * Round 8c.3 (docs/rondes/ronde-8c.md, N1–N8, N11): run and variant side by side. One pure function turns a what-if
 * result into lines, markers, bands and words; the panel and `window.dsim.whatIfTrend()` both read it. Nothing is
 * recomputed: the points are the trend points of the original and of the variant (N1).
 */
export interface ChartDef {
  id: string;
  title: string;
  unit: string;
  decimals: number;
  get: (p: TrendPoint) => number;
}

export type LineState =
  | { kind: 'gelijk' }
  | { kind: 'te_klein'; maxDiff: number }
  | { kind: 'anders'; from: number; maxDiff: number; maxAt: number };

export interface WhatIfLine {
  id: string;
  title: string;
  unit: string;
  decimals: number;
  run: [number, number][];
  variant: [number, number][];
  state: LineState;
  text: string;
  /** N11: every moment of either line, with the run's and the variant's value (null where that line has no point). */
  rows: { t: number; run: number | null; variant: number | null }[];
}

export interface ChartMarker {
  t: number;
  label: string;
  kind: 'action' | 'event' | 'alarm' | 'harm';
}

export interface ChartBand {
  t0: number;
  t1: number;
  label: string;
  side: 'run' | 'variant' | 'gelijk';
}

export interface WhatIfChart {
  /** The axis runs from 0:00 to the end of the run (besluit 2a of 8c.2). */
  x1: number;
  /** The moment from which the change can matter; before it the lines are the run's. */
  sameUntil: number;
  lines: WhatIfLine[];
  markers: ChartMarker[];
  bands: ChartBand[];
  /** How the variant ended, in words. */
  end: string;
  /** The periods of circulatory arrest in words, or null when neither side had one. */
  arrest: string | null;
}

const mmss = tijd;
/** A value as the panel shows it: rounded to the series' decimals (the table and the chart labels). */
export const shown = (x: number, decimals: number) => x.toFixed(decimals);
const nl = (x: number, d: number) => x.toFixed(d).replace('.', ',');
/** A small difference written with enough digits to be seen (two significant digits). */
const small = (x: number) => String(Number(x.toPrecision(2))).replace('.', ',');

/**
 * N5: how the variant's line compares with the run's, on the moments both have (paired on time, N2), on the values as
 * they are (les 18): exactly equal; different, but nowhere a different number on the screen (tegenlezing T1: a
 * difference smaller than half a decimal can still cross a rounding boundary, 4,4 against 4,6 shows as 4 and 5); or
 * otherwise. `from` is the first moment the values differ at all.
 */
export function lineState(run: readonly [number, number][], variant: readonly [number, number][], decimals: number): LineState {
  const at = new Map(run.map(([t, v]) => [t, v]));
  let from: number | null = null;
  let maxDiff = 0;
  let maxAt = 0;
  let visible = false;
  for (const [t, v] of variant) {
    const r = at.get(t);
    if (r === undefined || Object.is(r, v)) continue;
    const d = Math.abs(r - v);
    if (from === null) from = t;
    if (shown(r, decimals) !== shown(v, decimals)) visible = true;
    if (d > maxDiff) {
      maxDiff = d;
      maxAt = t;
    }
  }
  if (from === null) return { kind: 'gelijk' };
  if (!visible) return { kind: 'te_klein', maxDiff };
  return { kind: 'anders', from, maxDiff, maxAt };
}

function lineText(s: LineState, unit: string, decimals: number, variantEnd: number | null): string {
  const u = unit ? ` ${unit}` : '';
  const upTo = variantEnd === null ? '' : ` (tot ${mmss(variantEnd)}, waar de variant eindigt)`;
  if (s.kind === 'gelijk') return `De lijnen vallen samen: in het model geen verschil in deze waarde${upTo}.`;
  if (s.kind === 'te_klein') return `Verschil te klein om te zien (grootste verschil ${small(s.maxDiff)}${u})${upTo}.`;
  const diff = s.maxDiff < 10 ** -decimals ? small(s.maxDiff) : nl(s.maxDiff, decimals);
  return `Anders vanaf ${mmss(s.from)}, grootste verschil ${diff}${u} op ${mmss(s.maxAt)}.`;
}

/**
 * N7, review R8c.3 B2: the periods of circulatory arrest, from the state per moment k·dt (the start of every step and
 * after the last one), not from the trend points: an arrest between two trend points is a period as well. A change
 * between moment k−1 and k happened in step k−1 and carries that step's time, as the engine's own messages do.
 */
export function arrestPeriods(states: readonly boolean[], dt: number, side: 'run' | 'variant'): ChartBand[] {
  const out: ChartBand[] = [];
  const label = side === 'run' ? 'Circulatiestilstand in je run' : 'Circulatiestilstand in de variant';
  const at = (k: number) => Math.max(0, k - 1) * dt;
  let start: number | null = null;
  states.forEach((arrest, k) => {
    if (arrest && start === null) start = at(k);
    if (!arrest && start !== null) {
      out.push({ t0: start, t1: at(k), label, side });
      start = null;
    }
  });
  if (start !== null && states.length > 0) out.push({ t0: start, t1: (states.length - 1) * dt, label, side });
  return out;
}

export function whatIfSeries(res: WhatIfResult, defs: readonly ChartDef[]): WhatIfChart {
  const o = res.original;
  const v = res.runner;
  const dt = o.runlog.dt;
  const sameUntil = res.fromStep * dt;
  const variantEnd = res.end.kind === 'eigen_einde' && res.end.t < o.t ? res.end.t : null;
  // Review R8c.3 B3: both lines pass through the patient at the moment of the change (the same in both), so that drawn
  // as straight segments they part only after it, not from the trend point before it.
  const withChange = (trend: readonly TrendPoint[]) =>
    trend.some((p) => p.t === sameUntil) ? [...trend] : [...trend, res.atChange].sort((a, b) => a.t - b.t);
  const runTrend = withChange(o.trend);
  const varTrend = withChange(v.trend);
  const lines = defs.map((d): WhatIfLine => {
    const run = runTrend.map((p) => [p.t, d.get(p)] as [number, number]);
    const variant = varTrend.map((p) => [p.t, d.get(p)] as [number, number]);
    const state = lineState(run, variant, d.decimals);
    const byT = new Map<number, { t: number; run: number | null; variant: number | null }>();
    for (const [t, x] of run) byT.set(t, { t, run: x, variant: null });
    for (const [t, x] of variant) byT.set(t, { ...(byT.get(t) ?? { t, run: null }), variant: x });
    const rows = [...byT.values()].sort((a, b) => a.t - b.t);
    return { id: d.id, title: d.title, unit: d.unit, decimals: d.decimals, run, variant, state, text: lineText(state, d.unit, d.decimals, variantEnd), rows };
  });

  // N4: the changed action at its old and its new moment, and the start of an order in run and variant (from the log).
  const scenario = o.scenario;
  const log = o.runlog;
  const a = log.actions[res.change.index];
  const markers: ChartMarker[] = [];
  if (a) {
    const text = describeAction(a.action, scenario, scenario.patient.weight_kg, o.orderKindAt(res.change.index));
    markers.push({ t: a.t, label: `Je run: ${text} (${mmss(a.t)})`, kind: 'action' });
    if (res.change.kind === 'verplaatsen') {
      // Review R8c.3 B5: a moved action the variant never reached was planned, not carried out.
      const tNew = res.change.step * dt;
      const done = v.trace?.actions[res.change.index] !== undefined;
      const label = done ? `Variant: ${text} (${mmss(tNew)})` : `Variant: ${text} gepland op ${mmss(tNew)}, niet uitgevoerd: de variant eindigde al om ${mmss(v.t)}`;
      markers.push({ t: tNew, label, kind: 'action' });
    }
    if (res.change.kind === 'dosis') markers.push({ t: a.t, label: `Variant: andere dosis (${mmss(a.t)})`, kind: 'action' });
    const id = o.trace?.actions[res.change.index]?.orderId;
    if (id !== undefined) {
      const ref = `gestart:${id}`;
      const ro = o.log.find((l) => l.ref === ref);
      const rv = v.log.find((l) => l.ref === ref);
      if (ro) markers.push({ t: ro.t, label: `Start van de opdracht in je run (${mmss(ro.t)})`, kind: 'event' });
      if (rv) markers.push({ t: rv.t, label: `Start van de opdracht in de variant (${mmss(rv.t)})`, kind: 'event' });
      else if (res.change.kind === 'weglaten') markers.push({ t: a.t, label: 'Opdracht in de variant niet gegeven', kind: 'event' });
      else markers.push({ t: v.t, label: `Opdracht in de variant niet gestart (de variant liep tot ${mmss(v.t)})`, kind: 'event' });
    }
  }
  // N8: the chance outcomes and the first rhythm difference, with the words of the list of 8c.2.
  for (const c of res.chance) markers.push({ t: c.t, label: `Kanstrekking anders: in je run ${c.original ?? 'niets'}; in de variant ${c.variant ?? 'niets'}`, kind: 'alarm' });
  if (res.rhythmFrom !== null) markers.push({ t: res.rhythmFrom, label: `Ritme of circulatie anders vanaf ${mmss(res.rhythmFrom)}`, kind: 'alarm' });
  // N6: the variant's own end.
  if (res.end.kind === 'eigen_einde') markers.push({ t: res.end.t, label: `Variant: ${res.end.reason} om ${mmss(res.end.t)}`, kind: 'harm' });

  // N3, N7: the part before the change, and the periods of arrest of each side.
  const runArrest = arrestPeriods(res.arrestAt.original, dt, 'run');
  const varArrest = arrestPeriods(res.arrestAt.variant, dt, 'variant');
  const bands: ChartBand[] = [];
  if (sameUntil > 0) bands.push({ t0: 0, t1: sameUntil, label: `Gelijk aan je run tot ${mmss(sameUntil)}`, side: 'gelijk' });
  bands.push(...runArrest, ...varArrest);
  const periods = (b: ChartBand[]) => b.map((x) => `${mmss(x.t0)}–${mmss(x.t1)}`).join(', ') || 'geen';
  const arrest = runArrest.length || varArrest.length ? `Circulatiestilstand: in je run ${periods(runArrest)}; in de variant ${periods(varArrest)}.` : null;
  // Tegenlezing 8c.3 T2: only a variant that ends before the run leaves the run going on alone.
  const end = res.end.kind === 'niet_doorgerekend'
    ? `De variant is niet verder doorgerekend dan je run (${mmss(res.end.t)}).`
    : res.end.t < o.t
      ? `De variant eindigt om ${mmss(res.end.t)}: ${res.end.reason}. Daarna loopt alleen je run door.`
      : `De variant eindigt ook om ${mmss(res.end.t)}: ${res.end.reason}.`;
  return { x1: o.t, sameUntil, lines, markers, bands, end, arrest };
}
