/**
 * Ronde 12, meting (geen productcode): de gedeelde opzet van de proeven. De draadwaarden komen uit het register waar
 * ze er al staan (ronde 7 en 9); wat er nog niet staat, is hier een modelkeuze van de meting (placeholder).
 */
import { OR as OR_BASIS } from '../r11_2/opzet';
import { TASK_NEEDLES, needleSpec, withNeedle } from '../../../apps/web/src/ok/needles';
import { threadLoad } from '../../../apps/web/src/ok/sim';
import { Weefsel, type V3, type WeefselOpties } from './weefsel';
import type { DraadPar } from './spandraad';

/** The standard needle of T1 with its suture (5-0 polypropylene), and the pad values as that needle sees them. */
export const NAALD = needleSpec(TASK_NEEDLES.T1.standard);
export const OR = withNeedle(OR_BASIS, NAALD);

export const DRAAD = {
  diameter: NAALD.suture,
  sterkte: NAALD.strength,
  /** Model choice of the measurement (placeholder, no source checked): Young's modulus of the thread, N/mm². */
  young: 2000,
  /** Model choice of the measurement: density of polypropylene, tonne/mm³ (0,9 g/cm³). */
  dichtheid: 0.9e-9,
};
export const DRAAD_OPP = (Math.PI * DRAAD.diameter * DRAAD.diameter) / 4;
export const DRAAD_EA = DRAAD.young * DRAAD_OPP;
/** Mass per mm of thread (tonne/mm; the unit that goes with mm, N and s). */
export const DRAAD_MASSA = DRAAD.dichtheid * DRAAD_OPP;

export const PAR: DraadPar = { EA: DRAAD_EA, sleep: OR.threadDrag, sleepSnelheid: OR.threadRate, muGat: OR.holeFriction, muKanaal: 0 };

export const STEEK = { x: 0, hap: OR.biteTarget, straal: OR.needleRadius };


export function maakWeefsel(variant: 'vast' | 'los', gaping: number, extra: Partial<WeefselOpties> = {}): Weefsel {
  return new Weefsel({ variant, gaping, steken: [STEEK], ...extra });
}

/**
 * Direction of the track at the exit hole at rest (unit: up and away from the wound), and a pull direction at angle
 * beta to it. 'af' and 'naar' turn in the plane across the wound, away from it or towards and over it; 'langs' turns
 * towards the direction of the wound.
 */
export function trekRichting(betaDeg: number, kant: 'af' | 'naar' | 'langs' = 'af'): { track: V3; u: V3 } {
  const phi0 = Math.asin(STEEK.hap / STEEK.straal);
  const track: V3 = [0, Math.sin(phi0), Math.cos(phi0)];
  const b = (betaDeg * Math.PI) / 180;
  if (kant === 'langs') return { track, u: [Math.sin(b), Math.cos(b) * track[1], Math.cos(b) * track[2]] };
  const a = phi0 + (kant === 'naar' ? b : -b);
  return { track, u: [0, Math.sin(a), Math.cos(a)] };
}

export { threadLoad };

/** The frame series of B8 (ronde 11): frames per second, and the irregular series 4/31/12/50/8 ms. */
export const REEKSEN: { naam: string; dt: (i: number) => number }[] = [
  { naam: '10 Hz', dt: () => 1 / 10 },
  { naam: '30 Hz', dt: () => 1 / 30 },
  { naam: '60 Hz', dt: () => 1 / 60 },
  { naam: '120 Hz', dt: () => 1 / 120 },
  { naam: '1000 Hz', dt: () => 1 / 1000 },
  { naam: 'reeks 4/31/12/50/8 ms', dt: (i) => [0.004, 0.031, 0.012, 0.05, 0.008][i % 5]! },
];

/**
 * The fixed step of 11.1 (N1), as apps/web/src/ok/sim.ts plays it: the clock ticks every 1/stapPerS; a frame takes
 * the ticks that fall in it, each with the pose of its own moment on the straight way from the last frame's pose to
 * this one's. A frame with more ticks than `plafond` is played in `plafond` equal steps and the rest is not caught up.
 * `stap(alpha, t0, t1, h)`: alpha is the place of the step in the frame (0 to 1), h the time since the last step.
 */
export function speelAf(duur: number, dt: (i: number) => number, stapPerS: number, plafond: number, stap: (alpha: number, t0: number, t1: number, h: number) => void) {
  const H = 1 / stapPerS;
  const EPS = 1e-9;
  let t = 0; let tick = 0; let i = 0; let lastT = 0;
  while (t < duur - 1e-12) {
    const d = Math.min(dt(i++), duur - t);
    const t0 = t; const t1 = t + d;
    const last = Math.floor(t1 / H + EPS);
    const at: number[] = [];
    if (last - tick > plafond) for (let k = 1; k <= plafond; k++) at.push(k / plafond);
    else for (let k = tick + 1; k <= last; k++) { const a = (k * H - t0) / d; at.push(a > 1 - EPS ? 1 : Math.max(0, a)); }
    tick = Math.max(tick, last);
    for (const a of at) { const ts = t0 + a * d; stap(a, t0, t1, ts - lastT); lastT = ts; }
    t = t1;
  }
}

/** Length of the free tail in the pull proofs (mm): enough for half a second at 100 mm/s. */
export const STAART = 200;

/**
 * The pull proof as a line for the particle rope: a straight tail out of the entry hole, the track nodes, and the
 * straight piece to the hand at `afstand` mm from the exit hole in direction u. Returns the line and where the thread
 * nodes of the tissue are in it.
 */
export function trekLijn(w: Weefsel, u: V3, afstand: number, staart: number): { lijn: V3[]; knoopIn: number[]; hand: V3 } {
  const phi0 = Math.asin(STEEK.hap / STEEK.straal);
  const e = w.rust(0);
  const x = w.rust(w.knopen.length - 1);
  const lijn: V3[] = [[e[0], e[1] + staart * Math.sin(phi0), e[2] - staart * Math.cos(phi0)]];
  const knoopIn: number[] = [];
  w.knopen.forEach((_, q) => { knoopIn.push(lijn.length); lijn.push(w.rust(q)); });
  const hand: V3 = [x[0] + afstand * u[0], x[1] + afstand * u[1], x[2] + afstand * u[2]];
  lijn.push(hand);
  return { lijn, knoopIn, hand };
}
