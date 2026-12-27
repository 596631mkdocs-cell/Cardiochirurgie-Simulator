import { useEffect, useRef, useState } from 'react';
import { formatNumber } from '@dsim/parameters';
import type { GuytonCurves } from '@dsim/physio-engine';

const SURFACE = '#11151b';
const GRID = '#262c35';
const MUTED = '#a8b0ba';
const TEXT = '#e8ecf1';
const VR = '#6fb3ff';
const CF = '#ff6b6b';
const BASE = '#6b7480';

interface Props {
  current: GuytonCurves;
  baseline: GuytonCurves;
  open?: GuytonCurves | null;
  xMax: number;
  yMax: number;
  labels: { title: string; vr: string; cf: string; base: string; x: string; y: string; open: string };
  height?: number;
  /** UI round U8a (phone): fill the parent, wrap the legend, and leave the title to the button that shows this view. */
  fill?: boolean;
}

/** Lines of the wrapped legend and the smallest drawing in `fill` mode (px). */
const LEGEND_LINE = 15;
const FILL_MIN_HEIGHT = 120;

/** Guyton diagram: venous return line and cardiac function curve, one axis pair (§8.4). */
export function GuytonPlot({ current, baseline, open, xMax, yMax, labels, height: fixedHeight = 250, fill = false }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(420);
  const [boxHeight, setBoxHeight] = useState(fixedHeight);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver((e) => {
      setW(Math.max(220, e[0]?.contentRect.width ?? 420));
      setBoxHeight(e[0]?.contentRect.height ?? fixedHeight);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [fixedHeight]);
  const height = fill ? Math.max(FILL_MIN_HEIGHT, boxHeight) : fixedHeight;
  // Legend positions from approximate text widths (11px Inter ≈ 6 px per character).
  const legendDefs = [
    { label: labels.vr, color: VR, w: 2, dash: undefined as string | undefined },
    { label: labels.cf, color: CF, w: 2, dash: undefined as string | undefined },
    ...(open ? [{ label: labels.open, color: MUTED, w: 1.5, dash: '2 3' }] : []),
    { label: labels.base, color: BASE, w: 2, dash: '5 4' },
  ];
  let lx = 0;
  let line = 0;
  const legendItems = legendDefs.map((d) => {
    const width = 30 + d.label.length * 6;
    if (fill && lx > 0 && lx + width > w - 8) {
      lx = 0;
      line += 1;
    }
    const item = { ...d, x: lx, y: line * LEGEND_LINE };
    lx += width;
    return item;
  });
  const legendX = fill ? 4 : 40, legendY = fill ? 8 : 30;
  // Below the legend there is one line for the name of the vertical axis.
  const padL = 40, padR = 16, padT = fill ? legendY + line * LEGEND_LINE + 26 : 56, padB = fill ? 30 : 34;
  const iw = w - padL - padR;
  const ih = height - padT - padB;
  const x0 = Math.min(0, current.pit, baseline.pit);
  const sx = (x: number) => padL + ((x - x0) / (xMax - x0)) * iw;
  const sy = (y: number) => padT + (1 - y / yMax) * ih;
  const d = (pts: [number, number][]) => pts.filter(([, y]) => y <= yMax * 1.05).map(([x, y], i) => `${i ? 'L' : 'M'}${sx(x).toFixed(1)} ${sy(Math.max(0, y)).toFixed(1)}`).join('');
  const xt: number[] = [];
  for (let x = 0; x <= xMax; x += xMax > 20 ? 5 : 2) xt.push(x);
  const yt: number[] = [];
  const ys = yMax > 4 ? (yMax > 8 ? 2 : 1) : yMax > 1.5 ? 0.5 : 0.2;
  for (let y = 0; y <= yMax + 1e-9; y += ys) yt.push(Number(y.toFixed(2)));
  const at = (pts: [number, number][], x: number) => {
    let best: [number, number] | null = null;
    for (const p of pts) if (!best || Math.abs(p[0] - x) < Math.abs(best[0] - x)) best = p;
    return best?.[1] ?? null;
  };
  const dot = (g: GuytonCurves, fill: string, ring = SURFACE) => (
    <circle cx={sx(g.operatingPoint[0])} cy={sy(g.operatingPoint[1])} r={5} fill={fill} stroke={ring} strokeWidth={2} />
  );
  const lastVr = current.venousReturn[Math.floor(current.venousReturn.length * 0.15)];
  const lastCf = current.cardiacFunction[current.cardiacFunction.length - 1];
  return (
    <div ref={ref} className="chart" style={fill ? { position: 'relative', flex: '1 1 0', minHeight: 0, overflow: 'hidden' } : { position: 'relative', height }}>
      <svg width={w} height={height} role="img"
        aria-label={`${labels.title}. CVD ${formatNumber(current.operatingPoint[0], 1)} mmHg, flow ${formatNumber(current.operatingPoint[1], 2)} L/min, MSFP ${formatNumber(current.msfp, 1)} mmHg`}
        onMouseMove={(e) => { const r = ref.current?.getBoundingClientRect(); if (!r) return; const x = x0 + ((e.clientX - r.left - padL) / iw) * (xMax - x0); setHover(x >= x0 && x <= xMax ? x : null); }}
        onMouseLeave={() => setHover(null)} style={{ display: 'block' }}>
        {!fill && <text x={padL} y={14} fill={TEXT} fontSize={12} fontWeight={600}>{labels.title}</text>}
        <rect data-testid="guyton-vlak" x={padL} y={padT} width={iw} height={ih} fill="none" />
        <g transform={`translate(${legendX}, ${legendY})`} fontSize={11} fill={MUTED}>
          {legendItems.map((it) => (
            <g key={it.label} transform={`translate(${it.x}, ${it.y})`}>
              <line x1={0} x2={16} y1={0} y2={0} stroke={it.color} strokeWidth={it.w} strokeDasharray={it.dash} />
              <text x={20} y={4}>{it.label}</text>
            </g>
          ))}
        </g>
        {yt.map((y) => (
          <g key={y}>
            <line x1={padL} x2={padL + iw} y1={sy(y)} y2={sy(y)} stroke={GRID} />
            <text x={padL - 6} y={sy(y) + 4} fontSize={11} fill={MUTED} textAnchor="end">{formatNumber(y, ys < 1 ? 1 : 0)}</text>
          </g>
        ))}
        {xt.map((x) => (
          <text key={x} x={sx(x)} y={padT + ih + 14} fontSize={11} fill={MUTED} textAnchor="middle">{x}</text>
        ))}
        <text x={padL + iw} y={height - 4} fontSize={11} fill={MUTED} textAnchor="end">{labels.x}</text>
        <text x={4} y={padT - 10} fontSize={11} fill={MUTED}>{labels.y}</text>
        <path d={d(baseline.venousReturn)} stroke={BASE} strokeWidth={2} fill="none" strokeDasharray="5 4" />
        <path d={d(baseline.cardiacFunction)} stroke={BASE} strokeWidth={2} fill="none" strokeDasharray="5 4" />
        <path d={d(current.venousReturn)} stroke={VR} strokeWidth={2} fill="none" />
        <path d={d(current.cardiacFunction)} stroke={CF} strokeWidth={2} fill="none" />
        {open && <path d={d(open.venousReturn)} stroke={VR} strokeWidth={1.5} fill="none" strokeDasharray="2 3" opacity={0.8} />}
        {open && <path d={d(open.cardiacFunction)} stroke={CF} strokeWidth={1.5} fill="none" strokeDasharray="2 3" opacity={0.8} />}
        {dot(baseline, BASE)}
        {open && <circle cx={sx(open.operatingPoint[0])} cy={sy(open.operatingPoint[1])} r={5} fill={SURFACE} stroke={MUTED} strokeWidth={2}><title>{labels.open}</title></circle>}
        {dot(current, TEXT)}
        {lastVr && <text x={sx(lastVr[0]) + 6} y={sy(lastVr[1]) - 6} fontSize={11} fill={TEXT}>{labels.vr}</text>}
        {lastCf && <text x={sx(lastCf[0]) - 4} y={sy(Math.min(lastCf[1], yMax)) + 16} fontSize={11} fill={TEXT} textAnchor="end">{labels.cf}</text>}
        <text x={sx(current.msfp)} y={sy(0) - 6} fontSize={11} fill={MUTED} textAnchor="middle">MSFP</text>
        {hover !== null && <line x1={sx(hover)} x2={sx(hover)} y1={padT} y2={padT + ih} stroke={MUTED} />}
      </svg>
      {hover !== null && (
        <div className="tooltip" style={{ left: Math.min(w - 170, sx(hover) + 10), top: padT }}>
          <div className="tooltip-t">CVD {formatNumber(hover, 1)} mmHg</div>
          <div className="tooltip-row"><span className="key" style={{ background: VR }} />{labels.vr}: <strong>{formatNumber(Math.max(0, at(current.venousReturn, hover) ?? 0), 2)}</strong></div>
          <div className="tooltip-row"><span className="key" style={{ background: CF }} />{labels.cf}: <strong>{formatNumber(at(current.cardiacFunction, hover), 2)}</strong></div>
        </div>
      )}
    </div>
  );
}
