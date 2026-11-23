import { useEffect, useRef } from 'react';
import type { MonitorRuntime, WaveChannel } from './signals';

interface Props {
  runtime: MonitorRuntime;
  channel: WaveChannel;
  color: string;
  /** Seconds per full sweep (ECG 25 mm/s ≈ 6 s over the trace; CO2 6,25 mm/s ≈ 24 s). */
  sweepS: number;
  lo: number;
  hi: number;
  ariaLabel: string;
  /** Dashed reference lines (e.g. a zero line on the flow curve). */
  refLines?: number[];
  lineWidth?: number;
}

/**
 * Sweep trace with an erase bar: the trace is drawn left to right on a persistent canvas and a
 * small gap ahead of the pen erases the previous sweep, as on a bedside monitor.
 */
export function Sweep({ runtime, channel, color, sweepS, lo, hi, ariaLabel, refLines, lineWidth = 2 }: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scale = useRef({ lo, hi });
  scale.current = { lo, hi };

  useEffect(() => {
    const el = canvas.current;
    const box = wrap.current;
    if (!el || !box) return;
    const ctx = el.getContext('2d');
    if (!ctx) return;
    let w = 0;
    let h = 0;
    let lastX: number | null = null;
    let lastY = 0;
    const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    const resize = () => {
      const r = box.getBoundingClientRect();
      w = Math.max(10, Math.floor(r.width));
      h = Math.max(10, Math.floor(r.height));
      el.width = w * dpr;
      el.height = h * dpr;
      el.style.width = `${w}px`;
      el.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      lastX = null;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(box);
    const pad = 3;
    const unsub = runtime.subscribe((f) => {
      const vals = f.values[channel];
      const { lo: l, hi: hh } = scale.current;
      const span = Math.max(1e-6, hh - l);
      const gap = Math.max(10, Math.round(w * 0.025));
      ctx.lineWidth = lineWidth;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.strokeStyle = color;
      let x = lastX ?? 0;
      for (let k = 0; k < f.t.length; k++) {
        const t = f.t[k] as number;
        x = ((t % sweepS) / sweepS) * w;
        const v = vals[k] as number;
        const y = pad + (1 - Math.min(1.04, Math.max(-0.04, (v - l) / span))) * (h - 2 * pad);
        if (lastX === null || x < lastX) {
          // Wrap: clear the start of the screen so the new sweep begins on black.
          ctx.clearRect(0, 0, gap, h);
          lastX = x;
          lastY = y;
          continue;
        }
        ctx.clearRect(x + 1, 0, gap, h);
        ctx.beginPath();
        ctx.moveTo(lastX, lastY);
        ctx.lineTo(x, y);
        ctx.stroke();
        lastX = x;
        lastY = y;
      }
      if (refLines?.length) {
        ctx.save();
        ctx.strokeStyle = 'rgba(168,176,186,0.35)';
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 4]);
        for (const r of refLines) {
          const y = pad + (1 - (r - l) / span) * (h - 2 * pad);
          ctx.beginPath();
          ctx.moveTo(Math.max(0, x - 20), y);
          ctx.lineTo(x, y);
          ctx.stroke();
        }
        ctx.restore();
      }
    });
    return () => {
      unsub();
      ro.disconnect();
    };
  }, [runtime, channel, color, sweepS, lineWidth, refLines]);

  return (
    <div ref={wrap} className="sweep" role="img" aria-label={ariaLabel}>
      <canvas ref={canvas} />
    </div>
  );
}
