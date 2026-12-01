/**
 * OK round 9 (K3): what the view draws at true size. The needle, the jaws and shaft of the needle holder, the suture
 * and the holes have their real size (from the needle set and the register). What is thinner than a pixel at the
 * current magnification is drawn one pixel wide, and the view says so: the screen must not suggest more than there is.
 */
import type { OrSim } from './sim';

/** Narrowest a thread or hole is drawn (pixels); thinner would vanish between the pixels. */
const MIN_PX = 1;
/** The practice needle of rounds 7 and 8 (no needle set): drawn as before (mm). */
const LEGACY_WIRE = 0.44;
const LEGACY_THREAD = 0.3;

export interface DrawSizes {
  /** Radius of the needle wire and of the suture as drawn (mm). */
  wireR: number;
  threadR: number;
  /** The suture is drawn thicker than it is, because it would be thinner than a pixel. */
  threadThickened: boolean;
  jaw: { width: number; thickness: number; length: number } | null;
  shaftR: number | null;
  /** Round 10.1: the forceps at its true size, and how far it is open now (mm); null without a forceps. */
  forceps: { tipWidth: number; tipThickness: number; length: number; opening: number } | null;
  /** Radius of the holes as drawn (mm), at least a pixel. */
  holeR: (i: number) => number;
  /** What the view says about it, or null. */
  note: string | null;
}

/** Sizes for drawing, at `worldPerPx` millimetres per pixel. */
export function drawSizes(sim: OrSim, worldPerPx: number): DrawSizes {
  const n = sim.opts.needle;
  const h = sim.opts.holder;
  const minR = (MIN_PX * worldPerPx) / 2;
  const trueThread = (n ? n.suture : LEGACY_THREAD) / 2;
  const thickened = trueThread < minR;
  return {
    wireR: (n ? n.wire : LEGACY_WIRE) / 2,
    threadR: Math.max(trueThread, minR),
    threadThickened: thickened,
    jaw: h ? { width: h.jawWidth, thickness: h.jawThickness, length: h.jawLength } : null,
    shaftR: h ? h.shaft / 2 : null,
    forceps: sim.opts.forceps && sim.forceps ? { tipWidth: sim.opts.forceps.tipWidth, tipThickness: sim.opts.forceps.tipThickness, length: sim.opts.forceps.length, opening: sim.forceps.open } : null,
    holeR: (i: number) => Math.max((sim.holeD[i] ?? 0) / 2, minR),
    note: thickened ? `De draad (${(2 * trueThread).toFixed(2).replace('.', ',')} mm) is dunner dan een pixel bij deze vergroting en is op één pixel breed getekend.` : null,
  };
}
