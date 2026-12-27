import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

/**
 * The lab on a phone held in landscape (UI round U8a, docs/rondes/ronde-U8.md): a low screen gets its own layout.
 * The limit is the one of the phone header (A612, styles.css).
 */
const LOW_SCREEN = '(max-height: 500px)';

export function useLowScreen(): boolean {
  const [low, setLow] = useState(() => window.matchMedia?.(LOW_SCREEN).matches === true);
  useEffect(() => {
    const m = window.matchMedia?.(LOW_SCREEN);
    if (!m) return;
    const onChange = () => setLow(m.matches);
    onChange();
    m.addEventListener('change', onChange);
    return () => m.removeEventListener('change', onChange);
  }, []);
  return low;
}

/** A finger that has moved less than this (px) has not chosen a direction yet; lifted there, it is a tap. */
const DIRECTION_PX = 6;
/** After the browser took the touch for scrolling, the slider may still send a last change (ms). */
const AFTER_SCROLL_MS = 60;

interface SliderProps {
  id: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onValue: (v: number) => void;
  /** The learner has used this slider: at once by mouse and keyboard, by touch when the finger is lifted. */
  onUsed?: () => void;
  describedBy?: string;
  /** On a phone the list of sliders scrolls: a vertical swipe that starts on a slider must not change it (U8a.6). */
  guardTouch: boolean;
}

/**
 * A range input that, under touch, only takes a value once the finger moves sideways or is lifted without moving.
 * The browser sets a slider as soon as a finger lands on it, also when that finger goes on to scroll the list.
 */
export function Slider({ id, min, max, step, value, onValue, onUsed, describedBy, guardTouch }: SliderProps) {
  const touch = useRef<{ x: number; y: number; mode: 'open' | 'drag' | 'scroll'; pending: number | null } | null>(null);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const guards = guardTouch
    ? {
        onPointerDown: (e: React.PointerEvent) => {
          window.clearTimeout(timer.current);
          touch.current = e.pointerType === 'touch' ? { x: e.clientX, y: e.clientY, mode: 'open' as const, pending: null } : null;
        },
        onPointerMove: (e: React.PointerEvent) => {
          const t = touch.current;
          if (!t || t.mode !== 'open') return;
          const dx = Math.abs(e.clientX - t.x);
          const dy = Math.abs(e.clientY - t.y);
          if (Math.max(dx, dy) < DIRECTION_PX) return;
          t.mode = dx > dy ? 'drag' : 'scroll';
        },
        onPointerUp: () => {
          const t = touch.current;
          touch.current = null;
          if (!t || t.mode === 'scroll') return;
          if (t.mode === 'open' && t.pending !== null) onValue(t.pending);
          onUsed?.();
        },
        onPointerCancel: () => {
          if (!touch.current) return;
          touch.current.mode = 'scroll';
          timer.current = window.setTimeout(() => { touch.current = null; }, AFTER_SCROLL_MS);
        },
      }
    : {};
  return (
    <input id={id} type="range" min={min} max={max} step={step} value={value} aria-describedby={describedBy}
      onChange={(e) => {
        const v = Number(e.target.value);
        const t = touch.current;
        if (t && t.mode !== 'drag') {
          t.pending = v;
          return;
        }
        onValue(v);
        if (!t) onUsed?.();
      }}
      onFocus={() => { if (!touch.current) onUsed?.(); }}
      {...guards} />
  );
}

/** "Meer": the controls that do not fit in the one-line toolbar. Escape or a tap outside closes it. */
export function MoreMenu({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !open) return;
    setOpen(false);
    button.current?.focus();
  };
  return (
    <div className="lab-more" ref={wrap} onKeyDown={onKeyDown}>
      <button ref={button} type="button" className="btn" aria-expanded={open} aria-controls="lab-more" onClick={() => setOpen((o) => !o)}>{label}</button>
      <div id="lab-more" className="lab-more-pop" hidden={!open}>{children}</div>
    </div>
  );
}
