/**
 * OK round 9: the needle set. Every technique has its own needle and suture. A combination is named by what it is
 * (material and USP size of the suture, shape and length of the needle, the point), never by a brand or a
 * manufacturer's needle code. Every number is in the register (packages/parameters/data/needles.json); this file
 * names the combinations and says how a needle changes the physics of round 7:
 * - radius and arc follow from the shape (part of a circle) and the length along the curve;
 * - the needle is the suture times the needle-to-suture ratio thick (Sergeant et al. 2016);
 * - puncture and cutting at the tip grow with the needle's thickness (exponent fitted on Jiang et al. 2014), friction
 *   along the needle with its circumference;
 * - a reverse cutting point punctures a little more easily (Maloney et al. 2025), cuts through and tears more easily
 *   (Potter et al. 2025) and makes a larger hole (Jeong et al. 2026);
 * - a thinner suture cuts through the tissue bridge sooner (exponent fitted on Potter et al. 2025) and drags less; a
 *   braided suture drags more; the suture breaks above its USP knot-pull strength (in sim.ts).
 */
import { defaultRegister } from '@dsim/parameters';
import { forcepsStart, type ForcepsSpec } from './forceps';
import type { HolderSpec } from './holder';
import type { OrParams, TaskId } from './sim';

export type NeedlePoint = 'rond' | 'omgekeerd_snijdend';
export type SutureMaterial = 'polypropyleen' | 'polyester';
export const USP_SIZES = ['2-0', '3-0', '4-0', '5-0', '6-0', '7-0'] as const;
export type UspSize = (typeof USP_SIZES)[number];
/** Needle bodies of the set: register keys naald.<key>.lengte_mm and naald.<key>.cirkel. */
export type NeedleBody = 'n9_38' | 'n13_38' | 'n13_12' | 'n17_12' | 'n19_12' | 'n26_12';

export interface NeedleCombo {
  needle: NeedleBody;
  point: NeedlePoint;
  material: SutureMaterial;
  usp: UspSize;
}

/** The combinations of the set (identifiers only; the numbers are in the register). */
export const NEEDLE_SET = {
  pp5_h13_rond: { needle: 'n13_12', point: 'rond', material: 'polypropyleen', usp: '5-0' },
  pp4_h17_rond: { needle: 'n17_12', point: 'rond', material: 'polypropyleen', usp: '4-0' },
  pp4_h17_snijdend: { needle: 'n17_12', point: 'omgekeerd_snijdend', material: 'polypropyleen', usp: '4-0' },
  pe4_h17_rond: { needle: 'n17_12', point: 'rond', material: 'polyester', usp: '4-0' },
  pp6_d13_rond: { needle: 'n13_38', point: 'rond', material: 'polypropyleen', usp: '6-0' },
  pp7_d9_rond: { needle: 'n9_38', point: 'rond', material: 'polypropyleen', usp: '7-0' },
  pe2_h19_rond: { needle: 'n19_12', point: 'rond', material: 'polyester', usp: '2-0' },
  pe2_h26_rond: { needle: 'n26_12', point: 'rond', material: 'polyester', usp: '2-0' },
  pe3_h17_rond: { needle: 'n17_12', point: 'rond', material: 'polyester', usp: '3-0' },
} as const satisfies Record<string, NeedleCombo>;
export type NeedleId = keyof typeof NEEDLE_SET;

const PAD_CHOICES: NeedleId[] = ['pp5_h13_rond', 'pp4_h17_rond', 'pp4_h17_snijdend', 'pe4_h17_rond', 'pp6_d13_rond', 'pp7_d9_rond'];

/**
 * Per task the standard needle and the choice. On the pad (T0, T1) the standard is a needle whose curve fits the bite
 * of round 7 (3,5 mm on each side, about 2 mm deep in a 4 mm pad): a bigger needle enters this thin pad flatter. The
 * annulus (MA) keeps the size of round 8 with a braided 2-0 suture, until a surgeon says which needle belongs there
 * (V97).
 */
export const TASK_NEEDLES: Record<TaskId, { standard: NeedleId; choices: NeedleId[] }> = {
  T0: { standard: 'pp5_h13_rond', choices: PAD_CHOICES },
  T1: { standard: 'pp5_h13_rond', choices: PAD_CHOICES },
  MA: { standard: 'pe2_h19_rond', choices: ['pe2_h19_rond', 'pe2_h26_rond', 'pe3_h17_rond', 'pp4_h17_rond'] },
};

/** The suture size the register's cut-through force and thread drag belong to (or.json, round 7: Potter et al. 2025). */
const REFERENCE_SUTURE: UspSize = '5-0';

/** One needle with its suture, all numbers resolved from the register. Lengths in mm, angles in degrees. */
export interface NeedleSpec {
  id: NeedleId;
  label: string;
  needle: NeedleBody;
  /** Length along the curve, part of a circle, and the radius and arc that follow from them. */
  length: number;
  fraction: number;
  radius: number;
  arc: number;
  /** Thickness of the needle: the suture times the needle-to-suture ratio. */
  wire: number;
  ratio: number;
  point: NeedlePoint;
  material: SutureMaterial;
  usp: UspSize;
  /** Thickness of the suture and the force above which it breaks (USP knot-pull, lower limit). */
  suture: number;
  strength: number;
  /** Width of the hole the needle makes. */
  hole: number;
}

/** What the physics gets for round 9: the needle with its suture, and the needle holder; round 10.1: the forceps. */
export interface SimSetup {
  needle: NeedleSpec;
  holder: HolderSpec;
  forceps?: ForcepsSpec;
}

/** How a needle changes the physics of the pad (all from the register). */
export interface NeedleScaling {
  ratio: number;
  refWire: number;
  refSuture: number;
  punctureExp: number;
  frictionExp: number;
  cutExp: number;
  dragExp: number;
  braidedDrag: number;
  rcPuncture: number;
  rcCut: number;
  rcHole: number;
}

function reg(id: string): number {
  const e = defaultRegister().byId.get(id)?.[0];
  if (!e) throw new Error(`Parameter ontbreekt in het register: ${id}`);
  return e.value;
}

const uspKey = (s: UspSize) => s.replace('-', '_');
export const uspDiameterId = (s: UspSize) => `draad.usp_${uspKey(s)}.diameter_mm`;
export const uspStrengthId = (s: UspSize) => `draad.usp_${uspKey(s)}.knoopsterkte_n`;

export function needleScaling(): NeedleScaling {
  return {
    ratio: reg('naald.verhouding_naald_draad'),
    refWire: reg('naald.referentie_dikte_mm'),
    refSuture: reg(uspDiameterId(REFERENCE_SUTURE)),
    punctureExp: reg('naald.prik_exponent'),
    frictionExp: reg('naald.wrijving_exponent'),
    cutExp: reg('draad.doorsnij_exponent'),
    dragExp: reg('draad.sleep_exponent'),
    braidedDrag: reg('draad.gevlochten_sleepfactor'),
    rcPuncture: reg('naald.snijdend_prikfactor'),
    rcCut: reg('naald.snijdend_doorsnijfactor'),
    rcHole: reg('naald.snijdend_gatfactor'),
  };
}

/** Dutch number: whole millimetres without decimals, otherwise one. */
const mm = (x: number) => (Math.abs(x - Math.round(x)) < 1e-9 ? String(Math.round(x)) : x.toFixed(1).replace('.', ','));
const SHAPE_NL: Record<string, string> = { '0.375': '3/8 cirkel', '0.5': 'halve cirkel' };
export const MATERIAL_NL: Record<SutureMaterial, string> = { polypropyleen: 'polypropyleen', polyester: 'gevlochten polyester' };
export const POINT_NL: Record<NeedlePoint, string> = { rond: 'rond', omgekeerd_snijdend: 'omgekeerd snijdend' };

/** The generic name of a combination, e.g. "polypropyleen 4-0 · halve cirkel, 22 mm · rond". */
export function needleLabel(c: NeedleCombo, length: number, fraction: number): string {
  const shape = SHAPE_NL[String(fraction)] ?? `${fraction} cirkel`;
  return `${MATERIAL_NL[c.material]} ${c.usp} · ${shape}, ${mm(length)} mm · ${POINT_NL[c.point]}`;
}

/** A combination of the set with all its numbers. */
export function needleSpec(id: NeedleId, s: NeedleScaling = needleScaling()): NeedleSpec {
  const c: NeedleCombo = NEEDLE_SET[id];
  const length = reg(`naald.${c.needle}.lengte_mm`);
  const fraction = reg(`naald.${c.needle}.cirkel`);
  const suture = reg(uspDiameterId(c.usp));
  const wire = suture * s.ratio;
  return {
    id,
    label: needleLabel(c, length, fraction),
    needle: c.needle,
    length,
    fraction,
    radius: length / (2 * Math.PI * fraction),
    arc: 360 * fraction,
    wire,
    ratio: s.ratio,
    point: c.point,
    material: c.material,
    usp: c.usp,
    suture,
    strength: reg(uspStrengthId(c.usp)),
    hole: wire * (c.point === 'omgekeerd_snijdend' ? s.rcHole : 1),
  };
}

/**
 * The physics parameters with this needle: its radius and arc, and the forces of round 7 scaled to its thickness,
 * point and suture. The tissue itself (stiffness, lateral stiffness) does not change.
 */
export function withNeedle(p: OrParams, n: NeedleSpec, s: NeedleScaling = needleScaling()): OrParams {
  const thick = n.wire / s.refWire;
  const fine = n.suture / s.refSuture;
  const rc = n.point === 'omgekeerd_snijdend';
  const tip = thick ** s.punctureExp * (rc ? s.rcPuncture : 1);
  const drag = fine ** s.dragExp * (n.material === 'polyester' ? s.braidedDrag : 1);
  return {
    ...p,
    needleRadius: n.radius,
    needleArc: n.arc,
    punctureForce: p.punctureForce * tip,
    cuttingForce: p.cuttingForce * tip,
    frictionPerMm: p.frictionPerMm * thick ** s.frictionExp,
    cutThroughForce: p.cutThroughForce * fine ** s.cutExp * (rc ? s.rcCut : 1),
    tearForce: p.tearForce * (rc ? s.rcCut : 1),
    threadDrag: p.threadDrag * drag,
    threadRate: p.threadRate * drag,
  };
}

/** The needle holder (jaws, shaft, how deep the jaws may press, the part of the point not to grasp, the standard load). */
export function holderSpec(): HolderSpec {
  return {
    jawWidth: reg('naaldvoerder.bek_breedte_mm'),
    jawThickness: reg('naaldvoerder.bek_dikte_mm'),
    jawLength: reg('naaldvoerder.bek_lengte_mm'),
    shaft: reg('naaldvoerder.schacht_mm'),
    contact: reg('naaldvoerder.contact_mm'),
    pointGuard: reg('naald.punt_vrij_mm'),
    grip: { at: reg('naaldvoerder.laadpositie'), angle: reg('naaldvoerder.laadhoek_deg') },
  };
}

/** Round 10.1: the forceps (the size of a point, the largest opening, the length drawn) and where it waits in this task. */
export function forcepsSpec(task: TaskId): ForcepsSpec {
  const maxOpening = reg('pincet.opening_max_mm');
  return {
    tipWidth: reg('pincet.punt_breedte_mm'),
    tipThickness: reg('pincet.punt_dikte_mm'),
    maxOpening,
    length: reg('pincet.lengte_mm'),
    start: forcepsStart(task, maxOpening),
    ...forcepsGrasp(),
  };
}

/** Round 10.2: the values of grasping the needle with the forceps and of the double grip, from the register (A346); round 10.3: when pressing is too hard (A358). */
export function forcepsGrasp(): Pick<ForcepsSpec, 'needleHold' | 'kHolder' | 'kForceps' | 'crossShare' | 'pressLimit' | 'tipRise'> {
  return {
    needleHold: reg('pincet.houdkracht_naald_n'),
    kHolder: reg('naaldvoerder.handstijfheid_n_mm'),
    kForceps: reg('pincet.handstijfheid_n_mm'),
    crossShare: reg('pincet.kruis_deel'),
    pressLimit: reg('pincet.drukgrens_n'),
    tipRise: reg('pincet.onderkant_oploop'),
  };
}

/**
 * Round 10.2 (L16): the forceps of an export. One made before 10.2 has no values for grasping the needle, one before 10.3 no values for pressing; they come from the
 * register (the replay also carries the message about the model, since the export names an older one).
 */
export function withGrasp(f: Omit<ForcepsSpec, 'needleHold' | 'kHolder' | 'kForceps' | 'crossShare' | 'pressLimit' | 'tipRise'> & Partial<ForcepsSpec>): ForcepsSpec {
  return { ...forcepsGrasp(), ...f };
}
