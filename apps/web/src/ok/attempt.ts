/**
 * OK round 8b: free practice with an attempt. An attempt is the physics (OrSim) and, for task MA, the annulus task
 * around it. The physics records every input; with the same parameters the same inputs give the same attempt. On that
 * rests everything here: replaying an attempt (also from its export), restoring it to just before a stitch so that the
 * learner can do that stitch again, comparing the earlier attempt with the new one, and "what if": the learner's own
 * movement of one stitch replayed with one change (shifted or tilted), with everything before it the same.
 */
import { AnnulusTask, clockHour, mvParams, MV_FAULT_NL, REGION_NL, RISK_CONSEQUENCE, RISK_NL, needleRelation, type MvParams, type MvStitch, type RiskId } from './annulus';
import type { ForcepsSpec } from './forceps';
import { graspCheck, type HolderSpec } from './holder';
import { forcepsSpec, holderSpec, needleScaling, needleSpec, withGrasp, withNeedle, type NeedleId, type NeedleScaling, type NeedleSpec } from './needles';
import { KussenFout } from './kussen';
import type { LekParams } from './lek';
import { LEK_IDS, orParams } from './params';
import { leesWeefselBlok, weefselKeuze, weefselParams, type WeefselId, type WeefselKeuze } from './weefsel';
import { needleFrame, OK_MODEL, OrSim, type OkInput, type OrParams, type Stitch, type TaskId, type Vec3 } from './sim';

/** Round 9: which needle from the set the attempt uses (the needle holder always comes with it). Round 10.1: with the
 * forceps as a second instrument or without it (the attempts of rounds 7 to 9 and subgoal 10.0). */
export interface OkSetup {
  needle: NeedleId;
  forceps?: boolean;
  /** Round 11.4: the tissue of T0 and T1 (not MA); without it, or the pad, the attempt is as it was before 11.4. */
  weefsel?: WeefselId;
}

export interface Attempt {
  task: TaskId;
  sim: OrSim;
  /** The annulus task (task MA), whose methods drive the physics; null for T0 and T1. */
  ma: AnnulusTask | null;
  /** Round 9: the needle from the set; null is the practice needle of rounds 7 and 8, without a needle holder. */
  setup: OkSetup | null;
}

export function attemptOf(x: OrSim | AnnulusTask): Attempt {
  const sim = x instanceof AnnulusTask ? x.sim : x;
  const setup: OkSetup | null = sim.opts.needle ? { needle: sim.opts.needle.id, ...(sim.opts.forceps ? { forceps: true } : {}), ...(sim.weefselBlok() ? { weefsel: sim.weefselNaam } : {}) } : null;
  return x instanceof AnnulusTask ? { task: 'MA', sim: x.sim, ma: x, setup } : { task: x.task, sim: x, ma: null, setup };
}

/**
 * A new attempt at a task, with the register values. Round 9: with a setup, the chosen needle from the set held by the
 * needle holder (the app always does this); without one, the practice needle of rounds 7 and 8 (the tests of those
 * rounds).
 */
export function newAttempt(task: TaskId, setup?: OkSetup | null): Attempt {
  if (!setup) return task === 'MA' ? attemptOf(new AnnulusTask(mvParams())) : attemptOf(new OrSim(orParams(), task));
  const needle = needleSpec(setup.needle);
  const holder = holderSpec();
  const forceps = setup.forceps ? { forceps: forcepsSpec(task) } : {};
  if (task === 'MA' && setup.weefsel && setup.weefsel !== 'kussen') throw new Error('Bij MA is er geen keuze van het weefsel: de mitralisklep heeft zijn eigen model.');
  if (task === 'MA') return attemptOf(new AnnulusTask(mvParams(), undefined, undefined, { needle, holder, ...forceps }));
  // Round 11.4: another tissue than the pad puts its values over the parameters; the pad stays as it was, bit for bit.
  const weefsel = setup.weefsel && setup.weefsel !== 'kussen' ? weefselKeuze(setup.weefsel) : null;
  // The profile goes over the register values first; the needle then scales the forces, as it does in the pad.
  // Review R11.4 (B3): the scaling of the needle is read once and kept with the attempt; the export carries it.
  const schaal = needleScaling();
  const p = withNeedle(weefsel ? weefselParams(orParams(), weefsel) : orParams(), needle, schaal);
  return attemptOf(new OrSim(p, task, undefined, { needle, holder, ...forceps, ...(weefsel ? { weefsel, naaldschaal: schaal } : {}) }));
}

/** An attempt from exact parameters (and, from round 9, the exact needle and holder): for replays and exports. */
function exactAttempt(task: TaskId, p: OrParams, seed: number | undefined, mv: MvParams | null, needle?: NeedleSpec, holder?: HolderSpec, forceps?: ForcepsSpec, weefsel?: WeefselKeuze | null, extra?: { naaldschaal?: NeedleScaling; lek?: LekParams }): Attempt {
  const setup = needle && holder ? { needle, holder, ...(forceps ? { forceps } : {}) } : null;
  if (task === 'MA' && mv) return attemptOf(setup ? new AnnulusTask(mv, undefined, undefined, setup, p) : new AnnulusTask(mv, p));
  return attemptOf(new OrSim(p, task, seed, weefsel ? { ...(setup ?? {}), weefsel, ...(extra?.naaldschaal ? { naaldschaal: extra.naaldschaal } : {}), ...(extra?.lek ? { lek: extra.lek } : {}) } : setup ?? {}));
}

/** A new, empty attempt with the same parameters (and the same anatomy for MA). */
export function freshLike(a: Attempt): Attempt {
  return exactAttempt(a.task, a.sim.p, a.sim.seed, a.ma ? a.ma.mv : null, a.sim.opts.needle, a.sim.opts.holder, a.sim.opts.forceps, a.sim.weefselBlok(), a.sim.weefselBlok() ? { ...(a.sim.opts.naaldschaal ? { naaldschaal: a.sim.opts.naaldschaal } : {}), lek: a.sim.lp } : undefined);
}

/**
 * Round 9, what if: a grasp of the learner's own movement may fall where the needle is in the tissue once the movement
 * is shifted. Then the needle holder takes the nearest place where it can grasp (A165).
 */
function nearestGrasp(sim: OrSim, at: number, angle: number): number {
  const h = sim.opts.holder;
  if (!h) return at;
  const g = { r: sim.p.needleRadius, arc: sim.p.needleArc };
  const ok = (x: number) => x >= 0 && x <= 1 && graspCheck(sim.pose(), g, { at: x, angle }, h, sim.needleLength()).ok;
  if (ok(at)) return at;
  for (let d = 0.01; d <= 1; d += 0.01) {
    if (ok(at - d)) return at - d;
    if (ok(at + d)) return at + d;
  }
  return at;
}

/** Feed inputs to an attempt, through the same methods the screen uses. */
export function feed(a: Attempt, events: readonly OkInput[], lenientGrasp = false) {
  const ma = a.ma;
  for (const e of events) {
    if (e.k === 'grip') {
      const at = lenientGrasp && !a.sim.grip ? nearestGrasp(a.sim, e.at, e.angle) : e.at;
      if (ma) ma.grasp(at, e.angle);
      else a.sim.grasp(at, e.angle);
    } else if (e.k === 'release') {
      if (ma) ma.release();
      else a.sim.release();
    } else if (e.k === 'u') {
      const c: Vec3 = [e.c[0], e.c[1], e.c[2]];
      if (ma) ma.update(e.dt, c, e.theta, e.yaw, e.roll, e.f);
      else a.sim.update(e.dt, c, e.theta, e.yaw, e.roll, e.f);
    } else if (e.k === 'pull') {
      if (ma) ma.pullThrough();
      else a.sim.pullThrough();
    } else if (e.k === 'finish') {
      if (ma) ma.finish();
      else a.sim.finish();
    } else if (e.k === 'mark') ma?.markLandmark([e.at[0], e.at[1], e.at[2]]);
    else ma?.skipLandmarks();
  }
}

/** The attempt played again from its inputs (up to input `upto`), as a new attempt; the original is not touched. */
export function replayAttempt(a: Attempt, upto = a.sim.input.length): Attempt {
  const b = freshLike(a);
  feed(b, a.sim.input.slice(0, upto));
  return b;
}

/**
 * Where an attempt stands just before stitch k (0-based): just after stitch k − 1 was completed, or for the first
 * stitch just after the noise floor (and the landmarks of task MA). Null if there is no such stitch.
 */
export function restorePoint(a: Attempt, k: number): number | null {
  if (!Number.isInteger(k) || k < 0 || k >= a.sim.stitches.length) return null;
  const point = k === 0 ? a.sim.readyIndex : a.sim.stitchEnds[k - 1];
  return point ?? null;
}

/** A new attempt restored to just before stitch k, with a fresh needle; that stitch and everything after it are gone. */
export function restoreBefore(a: Attempt, k: number): Attempt | null {
  const point = restorePoint(a, k);
  return point === null ? null : replayAttempt(a, point);
}

/** Round 8b: the changes a what-if can make to one stitch. */
export const STITCH_CHANGES = ['naar_buiten', 'naar_binnen', 'dieper', 'ondieper', 'naar_ventrikel', 'kantel_naar_buiten'] as const;
export type StitchChange = (typeof STITCH_CHANGES)[number];
/** Size of one what-if step: a builder's choice for comparing side by side (A153), not a clinical value. */
const STEP_MM = 1;
const STEP_DEG = 10;
export const CHANGE_NL: Record<StitchChange, string> = {
  naar_buiten: `${STEP_MM} mm verder naar buiten (de atriumwand in)`,
  naar_binnen: `${STEP_MM} mm dichter bij de aanhechting`,
  dieper: `${STEP_MM} mm dieper`,
  ondieper: `${STEP_MM} mm ondieper`,
  naar_ventrikel: `${STEP_DEG}° meer naar de ventrikel gekanteld`,
  kantel_naar_buiten: `${STEP_DEG}° meer naar buiten gekanteld`,
};

export interface WhatIf {
  k: number;
  change: StitchChange;
  label: string;
  /** The stitch as the learner set it. */
  original: MvStitch;
  /** The stitches before it in the what-if (the same as in the attempt). */
  before: MvStitch[];
  /** The changed stitch, if it counted. */
  stitch: MvStitch | null;
  /** Why it did not count (a fault of the band rule, or no stitch at all). */
  fault: string | null;
  /** Structures the needle went through during the changed stitch, also if it did not count. */
  hits: RiskId[];
  /** Smallest clearance to each structure during the changed stitch. */
  clearance: Record<RiskId, number> | null;
  text: string;
}

const nl = (x: number, d = 1) => x.toFixed(d).replace('.', ',');
/** Inputs of the middle of a list (where the needle usually is in the tissue). */
const middle = <T>(xs: T[]): T | undefined => xs[Math.floor(xs.length / 2)];

/** The inputs of stitch k: from the last fresh needle before it was completed, to its completion. */
function stitchSpan(a: Attempt, k: number): { start: number; end: number } {
  const end = a.sim.stitchEnds[k];
  const from = restorePoint(a, k);
  if (end === undefined || from === null) throw new Error(`Steek ${k + 1} bestaat niet`);
  const resets = a.sim.resetAt.filter((r) => r >= from && r < end);
  return { start: Math.max(from, ...resets), end };
}

/** The inputs of one stitch with one change: the whole movement shifted, or the needle plane tilted. */
function changed(a: Attempt, k: number, span: OkInput[], change: StitchChange): OkInput[] {
  const ma = a.ma as AnnulusTask;
  const orig = ma.stitches[k] as MvStitch;
  const n = ma.annulus.normal(orig.u);
  const shift = (dx: number, dy: number, dz: number) => (e: OkInput): OkInput => (e.k === 'u' ? { ...e, c: [e.c[0] + dx, e.c[1] + dy, e.c[2] + dz] } : e);
  if (change === 'naar_buiten') return span.map(shift(STEP_MM * n[0], 0, STEP_MM * n[2]));
  if (change === 'naar_binnen') return span.map(shift(-STEP_MM * n[0], 0, -STEP_MM * n[2]));
  if (change === 'dieper') return span.map(shift(0, -STEP_MM, 0));
  if (change === 'ondieper') return span.map(shift(0, STEP_MM, 0));
  // Tilt: which way the roll moves the bottom of the bite outward depends on the direction the needle travels; take it
  // from the middle of the stitch's movement and use it for the whole stitch.
  const frames = span.filter((e): e is Extract<OkInput, { k: 'u' }> => e.k === 'u');
  const mid = middle(frames);
  if (!mid) return span;
  const out = (roll: number) => needleRelation(ma.annulus, mid.c, mid.c, needleFrame(mid.yaw, roll)).tiltOut;
  const outward = out(mid.roll + 1) >= out(mid.roll) ? 1 : -1;
  const d = (change === 'kantel_naar_buiten' ? 1 : -1) * outward * STEP_DEG;
  return span.map((e) => (e.k === 'u' ? { ...e, roll: e.roll + d } : e));
}

/**
 * The inputs of stitch k as the learner made them, and with one change (for the what-if). Only the needle changes: the
 * forceps of every frame stays as it was (round 10.1).
 */
export function changedStitchInputs(a: Attempt, k: number, change: StitchChange): { original: OkInput[]; changed: OkInput[] } {
  const { start, end } = stitchSpan(a, k);
  const original = a.sim.input.slice(start, end);
  return { original, changed: changed(a, k, original, change) };
}

/** One stitch in words, for the comparison and the what-if. */
export function stitchVerdict(s: MvStitch): string {
  if (s.hits.length) return `geraakt: ${s.hits.map((id) => `${RISK_NL[id]} (${RISK_CONSEQUENCE[id]})`).join(', ')}`;
  if (s.tight.length) return `krap langs ${s.tight.map((id) => `de ${RISK_NL[id]}`).join(' en ')}`;
  return 'goed: vrij van de risicostructuren';
}

/**
 * What if stitch k (task MA) had been set with one change? The learner's own movement of that stitch is replayed with
 * the change, after everything before it exactly as it was. A calculation of the model, not a prediction.
 */
export function whatIfStitch(a: Attempt, k: number, change: StitchChange): WhatIf {
  const ma = a.ma;
  if (!ma) throw new Error('Wat als is er voor steken in de annulus (taak MA)');
  const original = ma.stitches[k];
  if (!original) throw new Error(`Steek ${k + 1} bestaat niet`);
  const { start, end } = stitchSpan(a, k);
  const b = replayAttempt(a, start);
  const bm = b.ma as AnnulusTask;
  const hitsBefore = bm.hits.length;
  const faultsBefore = { ...b.sim.faults };
  feed(b, changed(a, k, a.sim.input.slice(start, end), change), true);
  const stitch = bm.stitches.length > k ? (bm.stitches[k] as MvStitch) : null;
  const hits = [...new Set(bm.hits.slice(hitsBefore).map((h) => h.risk))];
  const newFault = Object.keys(b.sim.faults).find((f) => (b.sim.faults[f] ?? 0) > (faultsBefore[f] ?? 0)) ?? null;
  const fault = stitch ? null : newFault ?? (b.sim.inTissue ? 'niet_uit' : 'geen_steek');
  const clearance = stitch ? stitch.clearance : bm.passClearance();
  const label = CHANGE_NL[change];
  const head = `Wat als steek ${k + 1} ${label} had gelegen (modelberekening met placeholderwaarden: je eigen beweging van die steek, verschoven of gekanteld; alles ervoor gelijk):`;
  let verdict: string;
  if (stitch) {
    const bottom = Math.abs(stitch.inward) < 0.1 ? 'recht onder de insteek' : stitch.inward > 0 ? `${nl(stitch.inward)} mm naar de ventrikel` : `${nl(-stitch.inward)} mm naar buiten`;
    verdict = `de steek telt, ${REGION_NL[stitch.region]} ${clockHour(ma.annulus, stitch.u)} uur; in en uit ${nl(stitch.rEntry)} en ${nl(stitch.rExit)} mm van de aanhechting (band ${nl(stitch.band, 0)} ± ${nl(ma.mv.bandTolerance, 0)} mm), ${nl(stitch.depth)} mm diep, bodem ${bottom}; ${stitchVerdict(stitch)}.`;
  } else {
    const why = fault === 'niet_uit' ? 'de naald kwam met deze beweging niet meer uit het weefsel' : fault === 'geen_steek' ? 'met deze beweging ontstaat geen steek' : (MV_FAULT_NL[fault as string] ?? fault);
    verdict = `Geen steek: ${why}${hits.length ? `; toch geraakt: ${hits.map((id) => `${RISK_NL[id]} (${RISK_CONSEQUENCE[id]})`).join(', ')}` : ''}.`;
  }
  return { k, change, label, original, before: bm.stitches.slice(0, k), stitch, fault, hits, clearance, text: `${head} ${verdict}` };
}

export interface Comparison {
  /** The first stitch that was done again (0-based). */
  from: number;
  metrics: { id: string; label: string; unit: string; before: number | null; after: number | null }[];
  stitches: { k: number; before: string | null; after: string | null }[];
}

const metricsOf = (a: Attempt) => (a.ma ? a.ma.metrics() : a.sim.metrics());

/** A stitch of task T1 in words. */
function padStitch(s: Stitch): string {
  const e = Math.abs(s.entry[2]);
  const x = s.exit ? Math.abs(s.exit[2]) : null;
  return `insteek ${nl(e)} mm${x !== null ? `, uitsteek ${nl(x)} mm` : ''} van de wondrand, ${nl(s.depth)} mm diep`;
}

/** One stitch of an attempt in words (null if there is no such stitch). */
export function stitchSummary(a: Attempt, k: number): string | null {
  if (a.ma) {
    const s = a.ma.stitches[k];
    return s ? `${REGION_NL[s.region]}, ${clockHour(a.ma.annulus, s.u)} uur: in/uit ${nl(s.rEntry)}/${nl(s.rExit)} mm, ${nl(s.depth)} mm diep; ${stitchVerdict(s)}` : null;
  }
  const s = a.sim.stitches[k];
  return s ? padStitch(s) : null;
}

/** The earlier attempt next to the new one, which was restored to before stitch `from` and done again. */
export function compareAttempts(prev: Attempt, now: Attempt, from: number): Comparison {
  const before = new Map(metricsOf(prev).map((m) => [m.id, m]));
  const after = metricsOf(now);
  const metrics = after.filter((m) => m.id !== 'ruisvloer').map((m) => ({ id: m.id, label: m.label, unit: m.unit, before: before.get(m.id)?.value ?? null, after: m.value }));
  const n = Math.max(prev.sim.stitches.length, now.sim.stitches.length);
  const stitches: Comparison['stitches'] = [];
  for (let k = from; k < n; k++) stitches.push({ k, before: stitchSummary(prev, k), after: stitchSummary(now, k) });
  return { from, metrics, stitches };
}

/**
 * Round 8b: the export of an attempt, with its inputs, so that it can be replayed. Round 9 (format 5): with the needle
 * and suture from the set and the needle holder, as numbers, so that the replay does not depend on the register.
 */
/** The block of the export: the name, every value of the profile (also E and the spring back) and whether it blanches. */
const weefselBlok = (sim: OrSim) => {
  const k = sim.weefselBlok() as WeefselKeuze;
  return {
    naam: k.naam,
    profiel: { ...k.profiel },
    verbleekt: k.verbleekt,
    // Review R11.4 (B3): the scaling of the needle the parameters were made with, so that a replay checks them against it and not against today's register.
    ...(sim.opts.naaldschaal ? { naaldschaal: sim.opts.naaldschaal } : {}),
    // Review R11.4 (B2): the settings of the pressure test and its outcome per hole; a replay uses the settings and compares the outcome.
    drukproef: { lek: { ...sim.lp }, gaten: uitslagVan(sim) },
  };
};
/** The outcome of the pressure test per hole as the export keeps it (class and flow at the test pressure). */
const uitslagVan = (sim: OrSim) => sim.drukproef().gaten.map((g) => ({ klasse: g.klasse, stroom: g.stroom }));

export function exportAttempt(a: Attempt) {
  const sim = a.sim;
  return {
    // Round 10.1: format 6 is format 5 with the forceps: its sizes and waiting pose in the setup, its pose in the inputs
    // and the poses. An attempt without a forceps keeps format 4 or 5, byte for byte.
    // Round 11.4 (format 7): format 6 with the tissue, when it is not the pad. An attempt in the pad keeps its format, byte for byte.
    format: sim.weefselBlok() ? ('dsim-or-poses/7' as const) : sim.opts.forceps ? ('dsim-or-poses/6' as const) : sim.opts.needle ? ('dsim-or-poses/5' as const) : ('dsim-or-poses/4' as const),
    // Round 10.0: the version of the OK physics that made this attempt; a replay with another version may differ.
    model: OK_MODEL,
    task: a.task,
    params: sim.p,
    seed: sim.seed,
    mv: a.ma ? a.ma.mv : null,
    setup: sim.opts.needle && sim.opts.holder ? { needle: sim.opts.needle.id, spec: sim.opts.needle, holder: sim.opts.holder, ...(sim.opts.forceps ? { forceps: sim.opts.forceps } : {}) } : null,
    ...(sim.weefselBlok() ? { weefsel: weefselBlok(sim) } : {}),
    noise_floor_mm: sim.noise.value,
    events: sim.events,
    stitches: sim.stitches,
    holes: sim.holes,
    poses: sim.poses,
    ...(a.ma ? { annulus: { landmarks: a.ma.answers, stitches: a.ma.stitches, hits: a.ma.hits, faults: sim.faults } } : {}),
    input: sim.input,
  };
}

/**
 * Round 10.0: what to say about an export before replaying it: null if it was made with this version of the OK physics,
 * otherwise that the outcome may differ (an export without a version was made before round 10.0).
 */
export function modelNote(json: { model?: string }): string | null {
  if (json.model === OK_MODEL) return null;
  if (json.model === undefined) return `Deze export is gemaakt met een ouder model van de OK-fysica (vóór ${OK_MODEL}, zonder versie): de uitkomst van het naspelen kan verschillen van de oorspronkelijke poging.`;
  return `Deze export is gemaakt met een ander model van de OK-fysica (${json.model}; dit is ${OK_MODEL}): de uitkomst van het naspelen kan verschillen van de oorspronkelijke poging.`;
}

/** What an export must have to be replayed. */
export interface OkExport {
  format?: string;
  task: TaskId;
  params: OrParams;
  seed?: number;
  mv: MvParams | null;
  input: OkInput[];
  setup?: { spec: NeedleSpec; holder: HolderSpec; forceps?: ForcepsSpec } | null;
  model?: string;
  /** Round 11.4 (format 7): the tissue and its values, so that a replay does not depend on the register. */
  weefsel?: { naam: string; profiel: Record<string, number>; verbleekt: boolean; naaldschaal?: object; drukproef?: { lek: object; gaten: { klasse: string; stroom: number }[] } };
  /** The outcome as it was when the export was made (not used for the replay, only compared with it). */
  stitches?: unknown[];
  holes?: unknown[];
  events?: unknown[];
}

/** What reading an export in gives: the replayed attempt, and what must be said about it. */
export interface ReadExport {
  attempt: Attempt;
  /** `modelNote`: made with an older or another version of the OK physics, or null. */
  note: string | null;
  /** Whether the replay gives the stitches, holes and events the export recorded; null if the export has none. */
  same: boolean | null;
  /** In words, when the replay differs from what the export recorded. */
  difference: string | null;
  /** Review R11.4 (B2): what could not be compared because the export does not keep it (the pressure test of an export without it), or null. */
  nietVergeleken: string | null;
}

/** The scaling of the needle of an export (review R11.4, B3): all its numbers, or nothing; a damaged one is refused. */
function leesSchaal(x: unknown): NeedleScaling | undefined {
  if (x === undefined) return undefined;
  const keys = Object.keys(needleScaling());
  const o = x as Record<string, unknown>;
  if (!x || typeof x !== 'object' || keys.some((k) => typeof o[k] !== 'number' || !Number.isFinite(o[k] as number))) throw new KussenFout('de schaling van de naald in het blok "weefsel" is beschadigd.');
  return Object.fromEntries(keys.map((k) => [k, o[k]])) as unknown as NeedleScaling;
}
/** The settings of the pressure test of an export (review R11.4, B2): all six, or nothing (then the register's); a damaged block is refused. */
function leesLek(x: unknown): LekParams | undefined {
  if (x === undefined) return undefined;
  const keys = Object.keys(LEK_IDS);
  const o = x as Record<string, unknown>;
  if (!x || typeof x !== 'object' || keys.some((k) => typeof o[k] !== 'number' || !Number.isFinite(o[k] as number))) throw new KussenFout('de instellingen van de drukproef in het blok "weefsel" zijn beschadigd.');
  return Object.fromEntries(keys.map((k) => [k, o[k]])) as unknown as LekParams;
}

/** The block `drukproef` of an export: settings and an outcome (class, flow) per hole; anything else is refused with the reason (tegenlezing T4). */
function leesDrukproef(x: unknown): void {
  const waarom = 'Deze export kan niet worden nagespeeld: het blok "drukproef" in het blok "weefsel" is beschadigd';
  if (!x || typeof x !== 'object') throw new Error(`${waarom} (geen object).`);
  const d = x as { lek?: unknown; gaten?: unknown };
  if (d.lek === undefined || d.lek === null || typeof d.lek !== 'object') throw new Error(`${waarom}: de instellingen (lek) ontbreken.`);
  if (!Array.isArray(d.gaten)) throw new Error(`${waarom}: de uitslag per gat (gaten) ontbreekt.`);
  for (const g of d.gaten as { klasse?: unknown; stroom?: unknown }[]) {
    if (!g || typeof g.klasse !== 'string' || typeof g.stroom !== 'number' || !Number.isFinite(g.stroom)) throw new Error(`${waarom}: een gat heeft geen klasse of stroom.`);
  }
}

/** An attempt replayed from its export (format 4, 5 or 6). Parameters the export does not have yet come from the register. */
export function fromExport(json: OkExport): Attempt {
  const weefsel = json.weefsel ? leesWeefselBlok(json.weefsel) : null;
  const extra = json.weefsel ? { naaldschaal: leesSchaal(json.weefsel.naaldschaal), lek: leesLek(json.weefsel.drukproef?.lek) } : undefined;
  // Review R11.4 (tegenlezing T3): the spring back is in the block twice (the profile and the settings of the test); two values contradict each other.
  if (weefsel && extra?.lek && extra.lek.terugveer !== weefsel.profiel.terugveer) throw new KussenFout(`de terugveer van het weefsel ${weefsel.naam} (${weefsel.profiel.terugveer}) en die van de drukproef (${extra.lek.terugveer}) in het blok "weefsel" zijn niet gelijk (${LEK_IDS.terugveer}).`);
  const a = exactAttempt(json.task, { ...orParams(), ...json.params }, json.seed, json.mv, json.setup?.spec, json.setup?.holder, json.setup?.forceps ? withGrasp(json.setup.forceps) : undefined, weefsel, extra);
  feed(a, json.input);
  return a;
}

const EXPORT_FORMAT = /^dsim-or-poses\/[4567]$/;
const TASKS: TaskId[] = ['T0', 'T1', 'MA'];

/**
 * Round 10.0 (review R10.0): reading an export, as text. The attempt comes back together with what must be said about
 * it (`modelNote`: made with an older or another version of the OK physics), so that whoever reads an export in cannot
 * replay it without that message; and with whether the replay gives the outcome the export recorded (an older model
 * may not). Text that is not an export of the OK simulator is refused with the reason (Dutch, for the screen).
 */
export function readExport(text: string): ReadExport {
  let json: Partial<OkExport>;
  try {
    json = JSON.parse(text) as Partial<OkExport>;
  } catch {
    throw new Error('Dit bestand is geen geldige JSON.');
  }
  if (!json || typeof json !== 'object' || typeof json.format !== 'string' || !EXPORT_FORMAT.test(json.format)) {
    throw new Error('Dit bestand is geen export van de OK-simulator (verwacht: "format": "dsim-or-poses/4", "/5", "/6" of "/7").');
  }
  if (!json.task || !TASKS.includes(json.task)) throw new Error('Deze export noemt geen taak die de OK-simulator kent (T0, T1 of MA).');
  if (!json.params || typeof json.params !== 'object') throw new Error('Deze export kan niet worden nagespeeld: de parameters ontbreken.');
  if (!Array.isArray(json.input)) throw new Error('Deze export kan niet worden nagespeeld: de invoer ontbreekt (een export van vóór ronde 8b).');
  // Round 11.4: the block of the tissue belongs to format 7 and is read with the reason when it cannot be used.
  if (json.format === 'dsim-or-poses/7') leesWeefselBlok(json.weefsel);
  else if (json.weefsel !== undefined) throw new Error('Deze export heeft een blok "weefsel" maar niet het formaat dsim-or-poses/7: het weefsel hoort bij dat formaat.');
  // Review R11.4 (tegenlezing T4): a block of the pressure test is whole (settings and an outcome per hole) or it is refused with the reason.
  if (json.weefsel?.drukproef !== undefined) leesDrukproef(json.weefsel.drukproef);
  if (json.task === 'MA' && json.weefsel !== undefined) throw new Error('Deze export noemt een weefsel bij taak MA: daar is geen keuze van het weefsel.');
  if (json.task === 'MA' && !json.mv) throw new Error('Deze export kan niet worden nagespeeld: de anatomie van de mitralisklep ontbreekt.');
  const exp = json as OkExport;
  let attempt: Attempt;
  try {
    attempt = fromExport({ ...exp, mv: exp.mv ?? null });
  } catch (e) {
    // Round 11.4: a tissue that does not fit its parameters says which value, with its register id.
    if (exp.weefsel !== undefined && e instanceof KussenFout) throw new Error(`Deze export kan niet worden nagespeeld: ${e.message}`);
    throw new Error('Deze export kan niet worden nagespeeld: de parameters of de invoer zijn beschadigd.');
  }
  const sim = attempt.sim;
  let same: boolean | null = null;
  let difference: string | null = null;
  let nietVergeleken: string | null = null;
  if (Array.isArray(exp.stitches) && Array.isArray(exp.holes) && Array.isArray(exp.events)) {
    // The same text form on both sides: what the export wrote, and what this replay would write.
    const bouwGelijk = JSON.stringify([exp.stitches, exp.holes, exp.events]) === JSON.stringify([sim.stitches, sim.holes, sim.events]);
    // Review R11.4 (B2): the pressure test is part of what is compared, where the export keeps it; where it does not, that is said.
    const proefGelijk = exp.weefsel?.drukproef === undefined || JSON.stringify(exp.weefsel.drukproef.gaten) === JSON.stringify(uitslagVan(sim));
    same = bouwGelijk && proefGelijk;
    if (exp.weefsel?.drukproef === undefined && exp.task !== 'MA') nietVergeleken = 'De drukproef is niet vergeleken: deze export bewaart haar uitslag niet (gemaakt vóór het herstel van review R11.4, of een poging op het kussen); alleen de steken, de gaten en de gebeurtenissen zijn vergeleken.';
    if (!bouwGelijk) {
      const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
      const was = `${count(exp.stitches.length, 'steek', 'steken')}, ${count(exp.holes.length, 'gat', 'gaten')} en ${count(exp.events.length, 'gebeurtenis', 'gebeurtenissen')}`;
      const now = `${count(sim.stitches.length, 'steek', 'steken')}, ${count(sim.holes.length, 'gat', 'gaten')} en ${count(sim.events.length, 'gebeurtenis', 'gebeurtenissen')}`;
      difference = was === now
        ? `Het naspelen geeft een andere uitkomst dan in de export staat: de aantallen zijn gelijk (${now}), maar plaatsen, krachten of meldingen verschillen.`
        : `Het naspelen geeft een andere uitkomst dan in de export staat: daar ${was}, nu ${now}.`;
    } else if (!proefGelijk) {
      difference = 'Het naspelen geeft een andere uitslag van de drukproef dan in de export staat: een gat is dicht of lekt anders, of de stroom verschilt.';
    }
  }
  return { attempt, note: modelNote(exp), same, difference, nietVergeleken };
}
