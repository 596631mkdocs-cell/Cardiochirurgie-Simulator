import { useEffect, useMemo, useRef } from 'react';
import { MonitorRuntime } from '../monitor/signals';
import { Sweep } from '../monitor/Sweep';
import { COLORS } from '../icu/Monitor';

/** Seconds per sweep, as on the ICU monitor (ECG at 25 mm/s ≈ 6 s over the trace). */
const SWEEP_S = 6;
/**
 * Display ranges, the same as the ICU monitor draws them for the generator's default inputs: ECG_RANGE in
 * icu/Monitor.tsx (mV), and the arterial scale that monitorScales gives for those inputs (0 to 175 mmHg).
 * Display scales only, no clinical values.
 */
const ECG_RANGE = { lo: -0.45, hi: 1.25 };
const ABP_RANGE = { lo: 0, hi: 175 };

/**
 * The start screen's one moment (UI round U5b, docs/ui/basis.md "Richting"): a small live monitor fragment with ECG
 * and arterial pressure from the app's own signal generator, on black as on the monitor. Decorative: the training
 * banner already says the waveforms are synthetic.
 *
 * With reduced motion it draws one full sweep, counted in signal time (not wall time, so a slow machine still
 * completes it), and then stands still. A resize clears the canvases, so it then draws one sweep again; so does a
 * change of the motion setting while the screen is open.
 */
export function StartMonitor() {
  const runtime = useMemo(() => new MonitorRuntime(), []);
  const box = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let t0: number | null = null;
    // Subscribed after the two sweeps (child effects run first), so the last frame is drawn before the stop.
    const unsub = runtime.subscribe((f) => {
      if (!reduce?.matches || !f.t.length) return;
      if (t0 === null) t0 = f.t[0] as number;
      if ((f.t[f.t.length - 1] as number) - t0 >= SWEEP_S) runtime.stop();
    });
    const again = () => {
      t0 = null;
      runtime.start();
    };
    const ro = new ResizeObserver(again);
    if (box.current) ro.observe(box.current);
    reduce?.addEventListener?.('change', again);
    runtime.start();
    return () => {
      unsub();
      ro.disconnect();
      reduce?.removeEventListener?.('change', again);
      runtime.stop();
    };
  }, [runtime]);
  return (
    <span ref={box} className="start-monitor" aria-hidden="true">
      <Sweep runtime={runtime} channel="ecg" color={COLORS.ecg} sweepS={SWEEP_S} lo={ECG_RANGE.lo} hi={ECG_RANGE.hi} ariaLabel="" lineWidth={1.5} />
      <Sweep runtime={runtime} channel="abp" color={COLORS.abp} sweepS={SWEEP_S} lo={ABP_RANGE.lo} hi={ABP_RANGE.hi} ariaLabel="" lineWidth={1.5} />
    </span>
  );
}
