import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { formatNumber } from '@dsim/parameters';

export interface Series {
  id: string;
  label: string;
  color: string;
  dashed?: boolean;
  points: [number, number][];
}

export interface Marker {
  t: number;
  label: string;
  kind?: 'action' | 'harm' | 'event' | 'alarm' | 'note';
}

export interface Band {
  t0: number;
  t1: number;
  label: string;
  /** Round 8c.3: an own fill for this band (optional; default the light blue of the debrief). */
  color?: string;
}

interface Props {
  title: string;
  unit?: string;
  series: Series[];
  x0: number;
  x1: number;
  height?: number;
  decimals?: number;
  yHint?: [number, number];
  markers?: Marker[];
  bands?: Band[];
  cursorT?: number | null;
  onHoverT?: (t: number | null) => void;
  onClickT?: (t: number) => void;
  formatT?: (t: number) => string;
  /** Small badge next to the title, e.g. the placeholder marker. */
  badge?: ReactNode;
  showTable?: boolean;
  /** Hide the per-chart legend when a shared legend is shown for a stack of small multiples. */
  legend?: boolean;
  /**
   * Review R8c.3 B3, B4: 'measured' reads at the cursor the last point at or before it, with that point's time, and no
   * value after a series has ended (what-if); 'nearest' (default) the nearest point.
   */
  cursor?: 'nearest' | 'measured';
}

const SURFACE = '#11151b';
const GRID = '#262c35';
const MUTED = '#a8b0ba';
const TEXT = '#e8ecf1';
/** Review R8c.3 B2: a short period (one step on a long axis) stays visible as a band at least this wide. */
const MIN_BAND_PX = 3;

function niceTicks(lo: number, hi: number, count = 3): number[] {
  const span = hi - lo || 1;
  const raw = span / count;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  const step = (norm >= 5 ? 10 : norm >= 2 ? 5 : norm >= 1 ? 2 : 1) * mag;
  const start = Math.ceil(lo / step) * step;
  const out: number[] = [];
  for (let v = start; v <= hi + step * 1e-9; v += step) out.push(Number(v.toPrecision(12)));
  return out;
}

export const mmss = (t: number) => {
  const s = Math.max(0, Math.round(t));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

function valueAt(points: [number, number][], t: number): number | null {
  if (points.length === 0) return null;
  let lo = 0;
  let hi = points.length - 1;
  if (t <= (points[0] as [number, number])[0]) return (points[0] as [number, number])[1];
  if (t >= (points[hi] as [number, number])[0]) return (points[hi] as [number, number])[1];
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if ((points[mid] as [number, number])[0] <= t) lo = mid;
    else hi = mid;
  }
  const a = points[lo] as [number, number];
  const b = points[hi] as [number, number];
  return Math.abs(t - a[0]) <= Math.abs(b[0] - t) ? a[1] : b[1];
}

/**
 * Review R8c.3 B3, B4: the last point at or before t, or null before the first point and after the last one (a series
 * that has ended has no value any more). Never a value from later than the cursor.
 */
export function pointAtOrBefore(points: readonly [number, number][], t: number): [number, number] | null {
  let found: [number, number] | null = null;
  for (const pt of points) {
    if (pt[0] > t) break;
    found = pt;
  }
  const last = points[points.length - 1];
  if (!found || !last || t > last[0]) return null;
  return found;
}

/** Single-axis line chart with crosshair tooltip, legend for ≥2 series and selective end labels. */
export function LineChart(p: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(400);
  const [hoverT, setHoverT] = useState<number | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver((e) => setW(Math.max(160, e[0]?.contentRect.width ?? 400)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const h = p.height ?? 110;
  const legend = p.series.length >= 2 && p.legend !== false;
  const padL = 40;
  const padR = 58;
  const padT = legend ? 30 : 20;
  const padB = 18;
  const iw = Math.max(10, w - padL - padR);
  const ih = Math.max(10, h - padT - padB);
  const dec = p.decimals ?? 0;
  const fmtT = p.formatT ?? mmss;

  const [y0, y1] = useMemo(() => {
    let lo = Number.POSITIVE_INFINITY;
    let hi = Number.NEGATIVE_INFINITY;
    for (const s of p.series) for (const [t, v] of s.points) if (t >= p.x0 && t <= p.x1 && Number.isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    if (p.yHint) { lo = Math.min(lo, p.yHint[0]); hi = Math.max(hi, p.yHint[1]); }
    if (!Number.isFinite(lo)) return [0, 1];
    const pad = Math.max((hi - lo) * 0.12, Math.abs(hi) * 0.02, Math.pow(10, -dec));
    return [lo - pad, hi + pad];
  }, [p.series, p.x0, p.x1, p.yHint, dec]);

  const sx = (t: number) => padL + ((t - p.x0) / Math.max(1e-9, p.x1 - p.x0)) * iw;
  const sy = (v: number) => padT + (1 - (v - y0) / Math.max(1e-9, y1 - y0)) * ih;
  const ticks = niceTicks(y0, y1, 3).filter((v) => v >= y0 && v <= y1);
  const tickStep = ticks.length > 1 ? Math.abs((ticks[1] as number) - (ticks[0] as number)) : y1 - y0;
  const tickDec = tickStep >= 1 ? 0 : tickStep >= 0.1 ? 1 : 2;
  const shownT = p.cursorT ?? hoverT;

  const path = (pts: [number, number][]) => {
    let d = '';
    let pen = false;
    for (const [t, v] of pts) {
      if (t < p.x0 - 1 || t > p.x1 + 1 || !Number.isFinite(v)) { pen = false; continue; }
      d += `${pen ? 'L' : 'M'}${sx(t).toFixed(1)} ${sy(v).toFixed(1)}`;
      pen = true;
    }
    return d;
  };

  const tToX = (clientX: number) => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return null;
    const x = clientX - r.left;
    if (x < padL || x > padL + iw) return null;
    return p.x0 + ((x - padL) / iw) * (p.x1 - p.x0);
  };

  const last = p.series.map((s) => {
    const pts = s.points.filter(([t, v]) => t <= p.x1 && Number.isFinite(v));
    return pts.length ? (pts[pts.length - 1] as [number, number]) : null;
  });
  const summary = p.series.map((s, i) => `${s.label}: ${last[i] ? formatNumber(last[i]?.[1], dec) : '–'}`).join(', ');

  return (
    <div ref={ref} className="chart" style={{ position: 'relative', height: h }}>
      <svg
        width={w}
        height={h}
        role="img"
        data-scale={JSON.stringify({ padL, iw, padT, ih, x0: p.x0, x1: p.x1, y0, y1 })}
        aria-label={`${p.title}${p.unit ? ` (${p.unit})` : ''}. ${summary}`}
        onMouseMove={(e) => { const t = tToX(e.clientX); setHoverT(t); p.onHoverT?.(t); }}
        onMouseLeave={() => { setHoverT(null); p.onHoverT?.(null); }}
        onClick={(e) => { const t = tToX(e.clientX); if (t !== null) p.onClickT?.(t); }}
        style={{ display: 'block', cursor: p.onClickT ? 'crosshair' : 'default' }}
      >
        <text x={padL} y={13} fill={TEXT} fontSize={12} fontWeight={600}>
          {p.title}
          {p.unit ? <tspan fill={MUTED} fontWeight={400}>{`  ${p.unit}`}</tspan> : null}
        </text>
        {legend && (
          <g transform={`translate(${padL}, 22)`}>
            {p.series.map((s, i) => (
              <g key={s.id} transform={`translate(${i * 120}, 0)`}>
                <line x1={0} x2={16} y1={0} y2={0} stroke={s.color} strokeWidth={2} strokeDasharray={s.dashed ? '4 3' : undefined} />
                <text x={20} y={4} fill={MUTED} fontSize={11}>{s.label}</text>
              </g>
            ))}
          </g>
        )}
        {(p.bands ?? []).map((b, i) => (
          <rect key={i} data-band={b.label} x={sx(Math.max(b.t0, p.x0))} y={padT} width={Math.max(b.t1 > b.t0 ? MIN_BAND_PX : 0, sx(Math.min(b.t1, p.x1)) - sx(Math.max(b.t0, p.x0)))} height={ih} fill={b.color ?? '#6fb3ff'} opacity={0.1}>
            <title>{b.label}</title>
          </rect>
        ))}
        {ticks.map((v) => (
          <g key={v}>
            <line x1={padL} x2={padL + iw} y1={sy(v)} y2={sy(v)} stroke={GRID} strokeWidth={1} />
            <text x={padL - 6} y={sy(v) + 4} fill={MUTED} fontSize={11} textAnchor="end" className="tab">{formatNumber(v, tickDec)}</text>
          </g>
        ))}
        <text x={padL} y={h - 4} fill={MUTED} fontSize={11} className="tab">{fmtT(p.x0)}</text>
        <text x={padL + iw} y={h - 4} fill={MUTED} fontSize={11} textAnchor="end" className="tab">{fmtT(p.x1)}</text>
        {(p.markers ?? []).filter((m) => m.t >= p.x0 && m.t <= p.x1).map((m, i) => (
          <g key={i}>
            <line x1={sx(m.t)} x2={sx(m.t)} y1={padT} y2={padT + ih} stroke={m.kind === 'harm' ? '#ff4d4d' : m.kind === 'note' ? '#f2c744' : '#8a94a0'} strokeWidth={1} strokeDasharray={m.kind === 'alarm' ? '2 3' : undefined} />
            <title>{`${fmtT(m.t)} ${m.label}`}</title>
          </g>
        ))}
        {p.series.map((s) => (
          <path key={s.id} data-series={s.id} d={path(s.points)} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.dashed ? '5 4' : undefined} />
        ))}
        {p.series.length <= 4 &&
          p.series.map((s, i) => {
            const l = last[i];
            if (!l) return null;
            return (
              <g key={s.id}>
                <circle cx={sx(l[0])} cy={sy(l[1])} r={4} fill={s.color} stroke={SURFACE} strokeWidth={2} />
                <text x={sx(l[0]) + 8} y={sy(l[1]) + 4 + (p.series.length > 1 ? (i === 0 ? -6 : 6) : 0)} fill={TEXT} fontSize={12} className="tab">{formatNumber(l[1], dec)}</text>
              </g>
            );
          })}
        {shownT !== null && shownT !== undefined && shownT >= p.x0 && shownT <= p.x1 && (
          <line x1={sx(shownT)} x2={sx(shownT)} y1={padT} y2={padT + ih} stroke={MUTED} strokeWidth={1} />
        )}
      </svg>
      {shownT !== null && shownT !== undefined && shownT >= p.x0 && shownT <= p.x1 && (
        <div className="tooltip" style={{ left: Math.min(w - 150, sx(shownT) + 10), top: padT }}>
          {/* Tegenlezing R8c.3 T5: in 'measured' mode every row carries its own measured time; no rounded cursor time above it. */}
          {p.cursor !== 'measured' && <div className="tooltip-t">{fmtT(shownT)}</div>}
          {p.series.map((s) => (
            <div key={s.id} className="tooltip-row">
              <span className="key" style={{ background: s.color }} />
              {s.label}: {p.cursor === 'measured' ? (() => {
                const pt = pointAtOrBefore(s.points, shownT);
                const end = s.points[s.points.length - 1];
                if (pt) return <><strong>{formatNumber(pt[1], dec)}</strong> <span className="muted">(gemeten {fmtT(pt[0])})</span></>;
                return <span className="muted">{end && shownT > end[0] ? `geen waarde: lijn geëindigd om ${fmtT(end[0])}` : 'geen waarde'}</span>;
              })() : <strong>{formatNumber(valueAt(s.points, shownT), dec)}</strong>}
            </div>
          ))}
        </div>
      )}
      {p.showTable && (
        <table className="sr-table">
          <caption>{p.title}</caption>
          <tbody>
            {p.series.map((s) => (
              <tr key={s.id}><th>{s.label}</th><td>{summary}</td></tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
