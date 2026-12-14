/**
 * Ronde 11.3, meting (geen productcode): de gedeelde opzet. De proeven sturen de echte OK-fysica aan (`OrSim`, T1, met
 * een naald uit de set en de naaldvoerder) en lezen van buitenaf mee wat het product in 11.3 zelf zou bijhouden: per gat
 * de grootste belasting, en in welke gaten de draad ligt. Het product wordt niet gewijzigd; het meelezen gebeurt met de
 * haak `afterStep` en door drie methoden van dit ene exemplaar te omwikkelen.
 */
import { driveIdeal, padBite } from '../../../apps/web/src/ok/holder';
import { holderSpec, needleSpec, withNeedle, type NeedleId, type NeedleSpec } from '../../../apps/web/src/ok/needles';
import { kussenParams, orParams } from '../../../apps/web/src/ok/params';
import { OrSim, type OrOptions, type OrParams, type Vec3 } from '../../../apps/web/src/ok/sim';
import { gatUitslag, type Gat, type GatUitslag, type LekWaarden, type Weefsel } from './lek';

export const FRAME = 1 / 60;

/**
 * The values of the measurement (all placeholders, model choices without a checked source). Viscosity and density are
 * those of water at room temperature in the units of the model (1 mPa·s = 1e-9 N·s/mm²; 1000 kg/m³ = 1e-9 tonne/mm³).
 */
export const LEK: LekWaarden = {
  terugveer: 0.3,
  rekDrempel: 0.15,
  rekBlijvend: 0.5,
  proefdruk: 30,
  viscositeit: 1e-9,
  dichtheid: 1e-9,
  lekDrempel: 0,
};

/** The tissue as the leak model sees it, from the register values that are already there. */
export function weefsel(p: OrParams): Weefsel {
  const k = kussenParams();
  return { young: k.young, nu: k.poisson, lateralK: p.lateralK, tearForce: p.tearForce, kanaal: p.thickness };
}

/** What the product would keep per hole in 11.3, read along from outside. */
export interface Meelezer {
  /** Largest load each hole carried since it was made or last tore, as a part of the limit of that load (0 to 1). */
  piek: number[];
  /** Whether the thread of a completed stitch lies in the hole. */
  draad: boolean[];
}

type Inside = {
  holeLoad: Map<number, number>;
  holeLoadAt: (idx: number, pose: unknown) => { load: number; h: unknown };
  note: (source: string, f: number) => void;
  completeStitch: () => void;
  entryIdx: number;
  exitIdx: number;
};

export interface Opzet {
  sim: OrSim;
  p: OrParams;
  spec: NeedleSpec;
  mee: Meelezer;
}

export function maak(id: NeedleId = 'pp5_h13_rond', opts: Partial<OrOptions> = {}, stitches = 1): Opzet {
  const spec = needleSpec(id);
  const p: OrParams = { ...withNeedle(orParams(), spec), noiseFloorS: 1, t1Stitches: stitches };
  const mee: Meelezer = { piek: [], draad: [] };
  const len: number[] = [];
  let sim: OrSim;
  const carry = (idx: number, load: number, limit: number) => {
    const hole = sim.holes[idx];
    if (!hole) return;
    // A hole that tore since the last look starts again from nothing (the tear took the stretch).
    if ((len[idx] ?? 1) !== hole.length) mee.piek[idx] = 0;
    len[idx] = hole.length;
    mee.piek[idx] = Math.max(mee.piek[idx] ?? 0, Math.min(1, load / limit));
  };
  const afterStep = () => {
    for (const [idx, load] of (sim as unknown as Inside).holeLoad) carry(idx, load, p.tearForce);
  };
  sim = new OrSim(p, 'T1', 4242, { needle: spec, holder: holderSpec(), ...opts, afterStep });
  const inside = sim as unknown as Inside;
  const loadAt = inside.holeLoadAt.bind(sim);
  inside.holeLoadAt = (idx, pose) => {
    const r = loadAt(idx, pose);
    carry(idx, r.load, p.tearForce);
    return r;
  };
  const note = inside.note.bind(sim);
  inside.note = (source, f) => {
    // The thread loads the tissue bridge at the exit hole (below the cut-through force it only stretches the hole).
    if (source === 'draad' && inside.exitIdx >= 0) carry(inside.exitIdx, f, p.cutThroughForce);
    note(source, f);
  };
  const complete = inside.completeStitch.bind(sim);
  inside.completeStitch = () => {
    for (const idx of [inside.entryIdx, inside.exitIdx]) if (idx >= 0) mee.draad[idx] = true;
    complete();
  };
  return { sim, p, spec, mee };
}

/** The textbook bite at marker k (or at x), `depth` deep, and where the needle waits above it. */
export function hap(o: Opzet, depth = 2, x = o.sim.marker(0).entry[0]) {
  const plan = padBite(o.p, x, depth);
  const park: Vec3 = [plan.c[0], plan.c[1] + 10, plan.c[2]];
  return { ...plan, park, from: plan.phiE - 8, to: plan.phiX + o.p.needleArc + 8 };
}

/** Bring the needle from its park place down to the centre of the bite. */
export function breng(o: Opzet, b: ReturnType<typeof hap>) {
  for (let i = 0; i < 80; i++) o.sim.update(FRAME, b.park, b.from);
  for (let i = 1; i <= 40; i++) o.sim.update(FRAME, [b.park[0], b.park[1] - (10 * i) / 40, b.park[2]], b.from);
}

/** Turn about a centre from one angle to another, letting go and grasping again where the jaws would touch. */
export function draai(o: Opzet, c: Vec3, from: number, to: number) {
  driveIdeal(o.sim, { c, yaw: 0, roll: 0 }, from, to, FRAME);
}

/** Move the centre in a straight line at a fixed angle, `speed` mm/s. */
export function schuif(o: Opzet, from: Vec3, to: Vec3, theta: number, speed = 5) {
  const d = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const n = Math.max(1, Math.ceil(d / (speed * FRAME)));
  for (let i = 1; i <= n; i++) {
    const f = i / n;
    o.sim.update(FRAME, [from[0] + (to[0] - from[0]) * f, from[1] + (to[1] - from[1]) * f, from[2] + (to[2] - from[2]) * f], theta);
  }
}

const polyLength = (h: Vec3[]) => h.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - (h[i] as Vec3)[0], q[1] - (h[i] as Vec3)[1], q[2] - (h[i] as Vec3)[2]), 0);

/** The holes of an attempt as the pressure test needs them. */
export function gaten(o: Opzet): Gat[] {
  return o.sim.holes.map((h, i) => ({
    w: o.sim.holeD[i] ?? 0,
    spleet: polyLength(h),
    piek: o.mee.piek[i] ?? 0,
    draad: o.mee.draad[i] ? o.spec.suture : 0,
  }));
}

export function proef(o: Opzet, w: LekWaarden = LEK, t: Weefsel = weefsel(o.p)): { gat: Gat; uit: GatUitslag }[] {
  return gaten(o).map((gat) => ({ gat, uit: gatUitslag(gat, t, w) }));
}

export const nl = (x: number, d = 2) => (Number.isFinite(x) ? x.toFixed(d).replace('.', ',') : '∞');
