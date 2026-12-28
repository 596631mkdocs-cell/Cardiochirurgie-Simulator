/**
 * OK-simulator (§10): one stitch on a flat tissue pad. Pure logic without rendering, so that the physics and the
 * metrics can be tested headless. Units: millimetres, newtons, seconds, degrees.
 *
 * Geometry. The pad surface is the plane y = 0, the tissue fills −thickness ≤ y ≤ 0. The wound runs along the x axis
 * (z = 0). The curved needle lies in a plane through its centre C, spanned by e1 and e2: a point at angle φ on the
 * needle is C + R·(cos φ · e1 + sin φ · e2). By default e1 = ẑ and e2 = ŷ (the plane perpendicular to the wound);
 * round 8 lets the needle turn about the vertical (yaw, to follow a curved annulus) and tilt (roll). The learner moves
 * the centre (translation) and turns the needle in its plane (rotation θ, pronation and supination). The tip is at
 * φ = θ and leads when θ increases; the swage (where the thread is attached) is at φ = θ − arc.
 *
 * Forces (round 7). The model structure follows the lumped models of needle insertion (Okamura et al. 2004: a
 * nonlinear spring before puncture, then cutting at the tip plus friction along the shaft) and of curved suture needles
 * (Jackson & Çavuşoğlu 2012: friction, compression of the tissue the needle sweeps through when it leaves its own
 * curve, cutting at the tip). Every number comes from the register; the angle dependence and the thread model are
 * assumptions of the builder.
 * - Before puncture the surface tents under the tip: F = k1·δ + k2·δ². The tip punctures when F reaches the puncture
 *   force at that angle, F_puncture / sin(angle). A tip flatter than the grip angle does not bite: it slides.
 * - After puncture the force drops to cutting at the tip plus friction along the needle in the tissue.
 * - A needle that does not follow its own curve drags the holes along: lateral load = stiffness × the distance of the
 *   hole from the needle circle. Above the tear force the hole tears along the surface to where the needle now is;
 *   a torn hole is a slit, open along its length (moving within it meets no resistance).
 * - Contact and holes lie where the tip crossed the surface on its way from the pose of the last frame to this one
 *   (review R10.0, B4), so they do not depend on the frame rate, also when the needle is moved instead of turned.
 * - The pad has a back: a tip that goes deeper than the pad is thick has gone through it (a back-wall bite).
 * - On the far side the tip first lifts the surface (a second peak; two peaks, entry and exit: Frick et al. 2001).
 *   Backing out through an existing hole needs no puncture: the hole is already there.
 * - After the needle is out, the thread runs through the track. Pulling it costs a drag (plus a speed term); at the
 *   exit hole the thread bends round the edge (capstan: T_out = T_in·e^(µβ)) and loads the tissue bridge with
 *   |T_out·u − T_in·t|. Above the cut-through force the thread cuts through (artificial skin about 3–4 N; Potter et
 *   al. 2025): towards the wound the stitch is lost, away from the wound the hole tears out.
 *
 * Round 9 (optional, with a needle from the set and a needle holder in the options; without them everything is as in
 * rounds 7 and 8): the needle has the size, point and suture of its combination (needles.ts), and the needle holder
 * holds it at a load position and angle (holder.ts). The jaws press into the tissue when they reach it (a fault deeper
 * than the limit); in the tissue the learner can let go (the needle stays, and a needle pushed off its curve springs
 * back onto its own track) and grasp it again where it is free. The suture breaks above its USP knot-pull strength.
 *
 * Round 10.0 (repair after the review of R2.9):
 * - The jaws stop at the limit: a pose that would take them deeper is followed up to the limit and no further.
 * - Every load shown as load on the tissue is recorded in the same frame in the maximum of its source.
 * - A needle that was let go is graspable, not graspable with these jaws (a free part remains), or wholly in the tissue.
 * - An existing hole is used again only where the needle overlaps the opening (with a needle from the set).
 * - Pulling the thread is followed in short substeps between two frames, so that the first damage and the peaks do not
 *   depend on the frame rate; of two limits passed within one step, the one reached first along the motion counts.
 *
 * After the review of round 10.0 (issue #13):
 * - The jaw limit also holds in the frame in which the tip punctures and before the task starts (B1).
 * - A needle that was let go and cannot be grasped is taken out by the spacebar, also after the tip came out (B2).
 * - A tip makes a hole only with its point leading: coming up from below it is an exit if it points up and moves
 *   forward. Otherwise it leaves by the entry hole it is in, wherever the needle has dragged that hole (a tear if the
 *   lateral load of that moment is above the tear force); so does a needle that is lifted out of the tissue whole. The
 *   tip goes back in through the exit hole only where it overlaps that hole as the needle now holds it, and that undoes
 *   the exit (B5). Before the task starts the needle cannot be in the tissue at all.
 * Known deviation, for the fixed time step of round 11 (B8): how far the tip overshoots the puncture threshold within
 * one frame, and where a hole tears when the needle is pulled sideways, still depend on the frame rate.
 *
 * Round 10.1 (optional, with a forceps in the options): a second instrument with its own pose and opening (forceps.ts),
 * given with every frame next to the needle. Its points press the tissue in with the force of the pad; that force is
 * kept apart from the needle's loads. It grasps nothing yet and changes nothing of the needle's physics: whatever the
 * forceps does, the needle, the stitches and their loads are the same.
 */

import { copyPose, forcepsAxis, forcepsTips, type ForcepsPose, type ForcepsSpec } from './forceps';
import { angleOnNeedle, BASE_FRAME, cross as cross3, deg, dist, distanceToCircle, dot, inFrame, nearestOnCircle, needleFrame, needlePoint, needleTangent, planar, rad, surfaceAngle, type NeedleFrame, type Vec3 } from './geometry';
import { armAxis, bestGrasp, graspCheck, jawLowest, risingSide, type Grip, type HolderSpec, type Hoogte, type NeedleGeom, type NeedlePose } from './holder';
import { KussenFout, KussenToestand, meshFor, meshSpec, type KussenParams } from './kussen';
import { checkDikte, checkParams, checkProfiel, teHardTelt, voorWeefsel, weefselNote, WEEFSEL_NL, type WeefselKeuze } from './weefsel';
import { drukproef, checkLek, DRUKPROEF_NOTE, drukproefRegels, type Drukproef, type Gat, type LekParams, type Zonder } from './lek';
import { uspDiameterId, type NeedleScaling, type NeedleSpec } from './needles';
import { kanteling, poseNaarMateriaal, poseNaarWereld, puntNaarWereld, type Rand } from './naaldrand';
import { KUSSEN_IDS, kussenParams, LEK_IDS, lekParams, OR_PARAM_IDS, WOND_IDS, wondParams } from './params';
import { DrukToestand, type DrukPunt } from './druk';
import { draaiHoek, eversieHoek, rotVec, SAMEN, wondMaasFor, wondSpec, WondToestand, type WondParams, type WondStand, type Zijde } from './wond';

export { BASE_FRAME, distanceToCircle, nearestOnCircle, needleFrame, needlePoint, needleTangent, surfaceAngle };
export type { NeedleFrame, Vec3 };

export interface OrParams {
  needleRadius: number;
  needleArc: number;
  thickness: number;
  biteTarget: number;
  spacingTarget: number;
  tolerance: number;
  entryAngleIdeal: number;
  noiseFloorS: number;
  submoveSpeed: number;
  t0Targets: number;
  t1Stitches: number;
  /** A stitch counts only if entry and exit are at least this far from the wound edge, on opposite sides. */
  minBite: number;
  /** ...and the needle went at least this deep. */
  minDepth: number;
  /** Closer than this to an existing hole, the needle uses that hole (no new puncture). */
  sameHole: number;
  /** The needle body (not the tip) pressing deeper than this into the tissue counts as shaft contact. */
  shaftContact: number;
  /** Stiffness of the pad under the tip before puncture, F = k1·δ + k2·δ² (N/mm, N/mm²). */
  indentK1: number;
  indentK2: number;
  /** Puncture force at a perpendicular entry (N); the exit needs this times the exit factor. */
  punctureForce: number;
  exitFactor: number;
  /** Below this angle between tip and surface the tip slides instead of biting (°). */
  skidAngle: number;
  /** Cutting at the tip (N) and friction per mm of needle in the tissue (N/mm). */
  cuttingForce: number;
  frictionPerMm: number;
  /** Lateral stiffness of the tissue against a needle off its own curve (N/mm), and the tear force (N). */
  lateralK: number;
  tearForce: number;
  /** Load on the tissue above which it visibly blanches (N). */
  blanchForce: number;
  /** Thread: drag through the track (N), extra drag per mm/s of pulling (N/(mm/s)), friction round the hole edge. */
  threadDrag: number;
  threadRate: number;
  holeFriction: number;
  /** Load on the tissue bridge at which the thread cuts through (N), and how far an exit hole tears out (mm). */
  cutThroughForce: number;
  cutStep: number;
  /** Thread pulled through before the simulation ties the knot (mm). */
  pullLength: number;
  /** Width of the tented area round the tip, and how far the tip can drag the surface before it slips (mm). */
  tentSigma: number;
  /** Degrees at the tip that may touch the tissue without counting as shaft contact (the point itself). */
  tipZoneDeg: number;
  /** A thread cut costs the stitch when the load on the tissue bridge points at the wound within this angle (°). */
  cutTowardWoundDeg: number;
}

/**
 * The version of the OK physics, written into every export: an older export may replay differently. 'ok-10.0' was the
 * build of round 10.0 as it went to review; the repairs after that review change the outcome of the same inputs (the
 * jaws in the frame of the puncture, the spacebar after letting go, where the tip crosses the surface), so they have
 * their own version: 'ok-10.0.1' after the first repair, 'ok-10.0.2' after the rule for a tip that comes up was closed
 * (out by the entry hole unless it cuts its way up; a tear when leaving above the tear force). 'ok-11.1': round 11.1, the
 * pad as a quasi-static mesh and the whole physics in fixed steps (prick and tear at their moment within a step).
 * 'ok-11.1.1': the repairs after review R11.1 (T0 judges the first touch, the risk structures per step and along the way,
 * the moment within a step from the recorded motion): the same inputs can give another outcome.
 * 'ok-11.2': round 11.2a, a forceps that closes on a wound edge grasps it (in 11.1 it only pressed); round 11.2b (the
 * needle on the held edge) wrote the same name, so an export named 'ok-11.2' can come from either.
 * 'ok-11.2.1': the repairs after review R11.2 (the walls in contact over their faces, the shape kept at a slip, the grasp
 * read where the way bends and only with contact, the way back by Newton, the exit far from the drawn hole not judged).
 * 'ok-11.3': round 11.3, every hole keeps the largest lateral load it carried and whether the thread lies in it, and a
 * pressure test after T1 says per hole whether it leaks (lek.ts); the stitch itself is computed as in 'ok-11.2.1'.
 * 'ok-11.4': round 11.4 (tissues; no change to the pad) and its repair after review R11.4 (B1): the number of substeps of pulling
 * the thread no longer rounds up a travel of exactly a whole number of substeps, so a manual pull at some frame rates gives
 * another outcome than in 'ok-11.3' (a travel of a multiple of 0,25 mm per frame, near the cut-through limit).
 * 'ok-10.2': subgoal 10.2 (built after 11.4): closing the forceps round the needle grasps it, and a needle nobody holds out
 * of the tissue falls; the same inputs with a forceps can give another outcome than in 'ok-11.4'.
 * 'ok-10.2.1': repair after review R10.2 (B1–B8): with the needle in the forceps a step is cut at the first limit (slip or tear), a
 * needle nobody holds any more goes no further, the difference between the hands counts from the grasp on, closing between two
 * steps grasps, no turn of the wheel is lost, and opening under tension does not move the needle.
 * 'ok-10.3a': subgoal 10.3, first part: in T1 the forceps presses on the cut pad with a table under it (druk.ts) instead of on
 * the pad of 11.1, and pressing too hard is a fault; the needle does not feel the pressed surface yet (10.3b).
 */
export const OK_MODEL = 'ok-10.3a';
/** Round 11.1: what the debrief says about the tissue model (N12). */
export const WEEFSEL_NOTE = 'Het kussen is quasi-statisch en lineair elastisch gerekend: een maas van tetraëders waarin elke rekenstap een evenwicht is, zonder massa en zonder naveren (losgelaten staat het direct terug). Krachten en drempels zijn modelwaarden uit het register (placeholder). De kracht onder de naaldpunt en op de gaten wordt via de maas uitgelezen, elke last alsof hij alleen op het kussen staat; de bek, de schacht en het pincet houden de wet van ronde 7 bij hun diepte. Buiten het werkgebied is de maas grof; daar gelden voor de punt en de gaten ook de krachten van ronde 7 bij hun eigen indrukking. Een tweede instrument verandert de krachten op de naald niet. Grote vervormingen (meer dan enkele millimeters) zijn met een lineair model niet betrouwbaar: wordt een cel van de maas te plat, dan tekent het scherm een kleinere vervorming dan de belasting zou geven; de krachten in het paneel blijven die van de volle belasting. Waar twee instrumenten elkaar vlak naast elkaar tegenwerken (het ene tilt, het andere drukt), is het getekende kussen een benadering: het komt ertussenin uit en volgt de instrumenten daar niet precies; wat weefsel doet dat tussen twee instrumenten klem zit, is niet gemodelleerd.';
/** Round 11.2a: what the panel and the debrief say about the wound and the grasp (P10). */
export const wondNote = (w: Pick<WondParams, 'holdForce' | 'maxAngle' | 'tableSlack' | 'maxVolume' | 'helling'>): string => `De wond is een snede in een eigen maas van het kussen, waar alleen het pincet aan trekt. Ook die is quasi-statisch gerekend: losgelaten staat de rand direct terug, zonder naveren. De rand glipt uit het pincet bij een modelgrens zonder bron: de houdkracht (${nl(w.holdForce, 1)} N), een cel van de maas die te ver wordt samengedrukt of meer dan ${nl(w.maxVolume, 0)} keer haar rustvolume opgerekt, meer dan ${nl(w.maxAngle, 0)}° draaien sinds het sluiten, of de losse bodem meer dan ${nl(w.tableSlack, 1)} mm in de tafel. Onder de losse strook naast de wond ligt in dit model geen tafel: een vastgehouden rand die je aandrukt of naar binnen kantelt, zakt bijna zonder weerstand weg, tot hij bij die grens uit het pincet glipt. De wanden van de wond gaan niet door elkaar: elk punt van een wand bij de greep blijft aan zijn kant van het vlak van de andere wand, gemeten dwars op de wond; het contact duwt alleen dwars op de wond en kent geen wrijving. Hoe ver een rand meegaat voordat hij glipt, hangt ook af van waar langs de wond je pakt (het rooster van de maas). Het weefsel scheurt niet onder het pincet. De naald voelt de vastgehouden rand: een steek wordt gerekend in het plaatselijke stelsel van het weefsel waar de punt drukte (plek en helling van de rand op dat moment), en daar gelden de prik- en scheurwet van ronde 7. Alleen de punt wordt zo star gelezen; lijf en kaken voelen het weefsel waar ze zijn. De greep maakt het weefsel onder de naald niet stijver. Een steek die in de vastgehouden rand begint, wordt helemaal in dat stelsel gerekend, ook het stuk dat de wond over gaat naar de andere rand; een steek die in de andere rand begint, ziet de vastgehouden rand niet. Laat het pincet los terwijl de naald, met een insteek die je in de vastgehouden rand maakte, in het stuk van de rand zit dat het pincet meenam, dan blijft de rand staan zoals het pincet hem liet tot de naald eruit is: hij volgt de naald niet, en opnieuw pakken kan dan niet. Het loslaten zelf scheurt de rand niet; beweegt de naald daarna zijwaarts, dan scheurt de hangende rand volgens dezelfde wet als een vastgehouden rand (hoe een losse rand met de naald meegeeft, zit niet in het model). Gaat zo'n steek de wond over, dan komt de naald op het scherm niet uit waar het uitsteekgat op de overkant getekend wordt: bij een ver gekantelde rand komt de punt in de lucht uit. De app meldt dat bij de uitsteek. Komt de naald binnen de helft van de streefhap van dat gat uit, dan telt de steek; verder weg kan het model niet beoordelen of de naald de andere rand vatte, en dan telt de hap niet als steek en niet als fout. Boven een ver gekantelde rand ziet de naald de rand pas vlak erboven; onder een opgetilde rand ziet ze geen weefsel van die rand. De helling die de naald leest, is gemiddeld over ${nl(w.helling, 1)} mm. Bij het doorhalen rekent het model met een vlakke rand. De naald merkt de snede niet: hij gaat eronder door als door heel weefsel. Eversiehoek, til en kracht van de greep zijn modelwaarden (placeholder); de krachtschaal hangt aan de stijfheid van het kussen, waarvoor geen meting is.`;
/** Round 11.2a: what the forceps does and does not do yet, for the panel (P10). */
export const PINCET_GRENZEN = 'Het pincet beweegt, opent en sluit (C) en drukt het weefsel in. Sluit het in taak T1 op een wondrand, dan pakt het die vast: tillen en kantelen (Shift en het wiel, Q en E) everteert de rand, openen laat los. Ver everteren lukt alleen als je tegelijk tilt en kantelt, alsof de rand om een scharnier naast de wond draait; alleen kantelen of alleen tillen laat de rand eerder glippen. Sluit het in taak T1 om de naald (het deel buiten het weefsel, niet op de punt en niet waar de naaldvoerder hem houdt), dan pakt het de naald, ook als er een wondrand binnen bereik is: één pincet houdt één ding. Houdt alleen het pincet de naald, dan volgt de naald het pincet star, en na de uitsteek draait het wiel hem langs zijn boog; G laadt hem in de naaldvoerder, openen (C) geeft hem over. Houden beide de naald, dan trekken ze aan elkaar: alleen een verschil in plaats telt, niet in draaiing (A347). De naald glipt uit het pincet boven de houdkracht, een modelgrens zonder bron (besluit 18); de naald buigt niet en draait niet in het pincet. Laat niemand de naald vast buiten het weefsel, dan valt hij (één fout). In taak MA pakt het pincet de naald nog niet. Drukt het pincet in taak T1 op het weefsel, dan zakt de rand aan die kant en de overkant niet; de losse rand naast de snede ligt daarbij op een tafel, een harde ondergrond (modelkeuze zonder bron). De naald voelt die druk nog niet: tegendruk verandert de prikkracht en de hoek nog niet. Het weefsel naast het pincet wordt niet stijver, het beschadigt niet onder het pincet en schuift er niet onder weg. Hangt een losgelaten rand nog aan de naald, dan drukt het pincet niet op de snede maar op het hele kussen. De druk in het paneel, waarmee ook te hard wordt beoordeeld, volgt alleen uit de diepte van de diepste punt; dat de losse rand meegeeft of dat er twee punten drukken, telt daarin niet mee. Te hard drukken is één fout per keer, behalve in de prothese; de grens is een modelgrens zonder bron. In T0 en MA drukt het pincet zoals voorheen, op een heel oppervlak en zonder fout voor te hard drukken. De instrumenten raken elkaar nog niet: ze gaan door elkaar heen.';
/** Round 10.2: who holds the needle. */
export type Houder = 'naaldvoerder' | 'beide' | 'pincet' | 'niemand';
export const HOUDER_NL: Record<Houder, string> = { naaldvoerder: 'de naaldvoerder', beide: 'naaldvoerder en pincet', pincet: 'het pincet', niemand: 'niemand' };
/** Round 10.2: whether closing the forceps now would grasp the needle, why not, and where (mm behind the tip). */
export interface PakCheck {
  ok: boolean;
  reden: string | null;
  achterPunt: number | null;
  /** How far the needle crosses the plane of the grasp where it may be grasped (mm), and how far it must. */
  kruis: number;
  nodig: number;
}
/** Round 10.2 (L16): what one stitch did with the forceps, from the same bookkeeping as the panel. */
export interface OpvangSteek {
  opgevangen: boolean;
  /** Where the forceps first held it, mm behind the tip. */
  waar: number | null;
  dubbelTijd: number;
  /** Largest force between the instruments in the double grip (N), per step. */
  kracht: number;
  gevallen: number;
  geglipt: number;
  overgegeven: number;
  overgeslagen: boolean;
}
const leegOpvang = (): OpvangSteek => ({ opgevangen: false, waar: null, dubbelTijd: 0, kracht: 0, gevallen: 0, geglipt: 0, overgegeven: 0, overgeslagen: false });

/**
 * Round 10.2 (L13, L17): the double grip. The two hands want the rigid needle at two places; their difference Δ (in place
 * only, A347) is divided over three springs in series with the needle: the hand on the needle holder (kn), the hand on
 * the forceps (kp) and the tissue at the holes (kw, from the mesh). The needle moves x = kp·Δ/(kn + kp + kw) from where the
 * needle holder puts it; the forceps carries kp·|Δ − x|, the needle holder kn·|x|, the tissue kw·|x|. The simulation and
 * the prediction for the practice pad (docs/kalibratie/R10-dubbele-greep.md) both use this function.
 */
export function verdeelGreep(delta: Vec3, kn: number, kp: number, kw: number): { x: Vec3; pincet: number; naaldvoerder: number; weefsel: number } {
  const k = kn + kp + kw;
  const x: Vec3 = [(kp * delta[0]) / k, (kp * delta[1]) / k, (kp * delta[2]) / k];
  const n = Math.hypot(x[0], x[1], x[2]);
  return { x, pincet: kp * Math.hypot(delta[0] - x[0], delta[1] - x[1], delta[2] - x[2]), naaldvoerder: kn * n, weefsel: kw * n };
}

/** Round 10.2: the forceps as a frame (place and axes) for carrying the needle rigidly (naaldrand.ts). */
function pincetStelsel(f: ForcepsPose): Rand {
  const { a, o } = forcepsAxis(f);
  return { X: [0, 0, 0], s: { at: [f.p[0], f.p[1], f.p[2]], ex: a, ey: o, ez: cross3(a, o) } };
}

/** Round 10.2: how finely the needle is followed where the forceps closes on it (mm along the needle); structural, not a tissue value. */
const PAK_STAP = 0.002;
/** Round 10.2 (tegenlezing T1): the shift with which the stiffness of the holes is read (mm); structural, small against a hole's drag. */
const PEIL_MM = 1e-3;
/** Review R10.2: below this (mm) a difference between the two hands is rounding, not a pull. */
const GEEN_VERSCHIL_MM = 1e-12;
/** Review R10.2: in parts of how much travel (mm) a step with the needle in the forceps is searched for a limit, and at most how many. */
const GRENS_MM = 0.25;
const GRENS_MAX = 32;
const SCHEUR_MM = 0.01;
/** T0: the targets are spread over this field around the middle of the pad (mm). */
export const T0_FIELD = { x: 36, z: 22 };

/** Round 10.0: where a load on the tissue comes from. Each source keeps its own maximum. */
export const LOAD_SOURCES = ['punt', 'overkant', 'zijwaarts', 'draad', 'naaldlijf', 'kaken'] as const;
export type LoadSource = (typeof LOAD_SOURCES)[number];
/** Review R11.3 (B1): the two sources of the load on a hole that have a limit of their own. */
type Bron = 'naald' | 'draad';
export const LOAD_NL: Record<LoadSource, string> = {
  punt: 'punt bij het indrukken',
  overkant: 'punt bij het uitsteken',
  zijwaarts: 'zijwaarts (naald uit zijn boog)',
  draad: 'draad op de weefselbrug',
  naaldlijf: 'naaldlijf op het weefsel',
  kaken: 'kaken van de naaldvoerder',
};

/** Round 10.0: a needle that was let go can be grasped, has a free part these jaws cannot grasp, or is wholly buried. */
export type Reach = 'te_pakken' | 'niet_te_pakken' | 'in_weefsel';

/** T0 targets, T1 interrupted stitches on the pad, MA stitches in the mitral annulus (round 8). */
export type TaskId = 'T0' | 'T1' | 'MA';

/**
 * Round 8b: one input of an attempt, in order. With the same parameters, feeding the same inputs gives the same attempt
 * (the physics has no other source of change), so an attempt can be replayed, restored to before a stitch, or replayed
 * with one stitch changed. 'u' is one frame of the controller (with its duration), 'pull' the spacebar, 'finish' the
 * learner ending the task, 'mark' and 'skip' the landmarks of task MA.
 */
export type OkInput =
  | { k: 'u'; dt: number; c: Vec3; theta: number; yaw: number; roll: number; f?: ForcepsPose }
  | { k: 'pull' }
  | { k: 'finish' }
  | { k: 'mark'; at: Vec3 }
  | { k: 'skip' }
  | { k: 'grip'; at: number; angle: number }
  | { k: 'release' };

/** A task's own rule for a bite that came out: a fault (no stitch) with an explanation, or null (a stitch). */
export type StitchRule = (s: Stitch, exit: Vec3, track: Vec3[]) => { fault: string; text: string } | null;

export interface OrOptions {
  /** Replaces the rule of T1 (both wound edges, deep enough). */
  rule?: StitchRule;
  /** Where a fresh needle is placed after stitch k (default: above the next marker of T1). */
  fresh?: (k: number) => { c: Vec3; theta: number; yaw?: number; roll?: number };
  /** Stitches after which the task is done (default `t1Stitches`). */
  stitchesToFinish?: number;
  /**
   * Review R11.1 (B2): called after every physics step of the task, with the needle at the pose of that step and `t` at
   * its moment. A task layer that judges where the needle is (the risk structures of MA) does so here, not once a frame.
   */
  afterStep?: () => void;
  /** Round 9: the needle and suture from the set; without it, the practice needle of rounds 7 and 8. */
  needle?: NeedleSpec;
  /** Round 9: the needle holder; without it the needle has no holder (rounds 7 and 8). */
  holder?: HolderSpec;
  /** Round 10.1: the forceps; without it there is no second instrument (rounds 7 to 9 and subgoal 10.0). */
  forceps?: ForcepsSpec;
  /** Round 11.1: values of the pad and the fixed step that differ from the register (tests, and the measurement of N8). */
  kussen?: Partial<KussenParams>;
  /** Round 11.2a: values of the wound and the grasp that differ from the register (tests). */
  wond?: Partial<WondParams>;
  /** Round 11.3: values of the pressure test that differ from the register (tests). */
  lek?: Partial<LekParams>;
  /** Review R11.4 (B3): the scaling of the needle the parameters were made with (a replay checks them against it, not against the register of today). */
  naaldschaal?: NeedleScaling;
  /**
   * Round 11.4: the tissue of the block (T0 and T1). The caller has put its values over the parameters (`weefselParams`);
   * the sim checks that they agree, and takes the stiffness of the pad and the spring back of a hole from it. Without it,
   * and for the pad, everything is as before.
   */
  weefsel?: WeefselKeuze;
}

/** Where the needle is in a stitch. */
export type Phase = 'vrij' | 'indrukken' | 'in' | 'uittenten' | 'uitdraaien' | 'doorhalen';
export const PHASE_NL: Record<Phase, string> = {
  vrij: 'boven het weefsel',
  indrukken: 'drukt in, nog niet geprikt',
  in: 'in het weefsel',
  uittenten: 'tilt de overkant op, nog niet uitgestoken',
  uitdraaien: 'uitgestoken, naald nog in het weefsel',
  doorhalen: 'naald eruit, draad doorhalen',
};

/** Why a bite that went in and out is not a stitch. */
export type Fault = 'zijde' | 'oppervlakkig';
/** Review R11.2 (B8): the mark of a bite the model cannot judge (an exit reckoned in the held edge's frame, far from the hole drawn); no fault. */
export const NIET_BEOORDEELD = 'niet_beoordeeld';
/**
 * Review R11.2 (B8), structural: a stitch from the held edge across the wound is judged only if the needle comes out
 * within this fraction of the target bite (`or.bite_target_mm`) of the hole drawn on the other edge (A304). Half the
 * target bite: no tissue property, a limit of what the model can tell.
 */
const OVERKANT_DEEL = 1 / 2;
/** How far from the drawn hole on the other edge the needle may come out for the stitch to be judged (mm). */
export const overkantBereik = (p: Pick<OrParams, 'biteTarget'>): number => p.biteTarget * OVERKANT_DEEL;

export interface Stitch {
  entry: Vec3;
  exit: Vec3 | null;
  /** Angle between needle and surface where the tip first touched (90 = perpendicular). */
  entryAngle: number;
  depth: number;
  passes: number;
  /** Largest load on the tissue during this stitch (lateral load or the thread on the tissue bridge), N. */
  peakForce: number;
  /** Indentation and force at the moment of puncture; null when the needle went in through an existing hole. */
  punctureDepth: number | null;
  punctureForce: number | null;
  /** Force at which the tip came out on the far side; null through an existing hole. */
  exitForce: number | null;
  fault: Fault | string | null;
  tStart: number;
  tEnd: number | null;
  marker: { entry: Vec3; exit: Vec3 };
  /** Round 9: how the needle was loaded when it went in, at its last entry (null without a needle holder). */
  load: Grip | null;
}

export interface OrEvent {
  t: number;
  kind: 'doel' | 'mis' | 'insteek' | 'uitsteek' | 'steek_klaar' | 'scheur' | 'prik' | 'klaar' | 'ruisvloer' | 'fout' | 'schacht' | 'glijdt' | 'terug' | 'doorgesneden' | 'uitgedraaid' | 'verwijderd' | 'risico' | 'landmark' | 'naaldvoerder' | 'draadbreuk' | 'pincet';
  text: string;
}

export interface Pose {
  t: number;
  c: Vec3;
  theta: number;
  /** Round 8: needle plane turned about the vertical and tilted (degrees; 0 in T0 and T1). */
  yaw: number;
  roll: number;
  tip: Vec3;
  /** Round 10.1: the forceps in this frame (only in an attempt with a forceps). */
  f?: ForcepsPose;
}

/** The loads of this moment. */
export interface ForceState {
  /** Load on the tissue (N): indentation, lateral compression, the thread on the tissue bridge, or the shaft. */
  tissue: number;
  /** Resistance the learner works against (N). */
  needle: number;
  kind: 'geen' | 'indrukken' | 'snijden' | 'wrijving' | 'compressie' | 'uittenten' | 'draad' | 'schacht' | 'kaken';
}

/** What the view deforms and colours. */
export interface Deformation {
  /** Tenting round a contact point: positive depth pushes the surface down, negative lifts it. */
  tent: { p: Vec3; depth: number } | null;
  /** Holes dragged by the needle: from the hole towards the needle circle (mm), with the load (N). */
  drags: { p: Vec3; d: Vec3; f: number }[];
  /** Points of the needle body pressing into the surface. */
  shaft: { p: Vec3; depth: number }[];
  /** The thread pressing on the tissue bridge at the exit hole (unit direction and load). */
  bridge: { p: Vec3; d: Vec3; f: number } | null;
  /** Round 9: the jaws of the needle holder pressing into the surface. */
  jaws: { p: Vec3; depth: number } | null;
  /** Round 10.1: the points of the forceps pressing into the surface (one when it is closed, two when it is open). */
  forceps: { p: Vec3; depth: number }[];
}

/** Comparison with a physical pad: what the model predicts for the same needle. */
export interface PadPredictions {
  entry: { angle: number; force: number | null; indent: number | null }[];
  exit: { angle: number; force: number | null; lift: number | null }[];
  /** Lateral deviation (mm) at which a hole tears. */
  tearOffset: number;
  /** Load on the tissue bridge (N) per pulling angle β (°, 0 = along the track), slow and fast. */
  thread: { beta: number; slow: number; fast: number }[];
  speeds: { slow: number; fast: number };
}

/** Points sampled along the needle body (shaft contact, length in the tissue). */
const SHAFT_SAMPLES = 24;
/** Structural: a needle point within this distance of the surface counts as out of the tissue (mm). */
const OUT_EPS = 0.05;
/** Spacing of the recorded track points (mm), for drawing the thread through the tissue. */
const TRACK_STEP = 0.25;
/** Length of the thread tail drawn on the near side of the entry hole (mm, visual only). */
const TAIL_MM = 8;
/** Display: a lateral load above this fraction of the tear force is reported as compression, not as cutting. */
const COMPRESSION_SHOWN = 0.1;
/** Input smoothing of the pulling speed (s); suppresses single-frame jitter of mouse or controller. */
const PULL_SMOOTH_S = 0.03;
/** A cut-through episode ends when the load falls below this fraction of the cut-through force. */
const REARM_FRACTION = 0.8;
/** Structural: decimals kept of the cosine of the register angle (cos 60° must be 0,5 exactly, not 0,5000000000000001). */
const COS_DECIMALS = 1e12;
/** Round 10.0: bisection steps for the pose at which the jaws reach their limit (2⁻⁵⁰ of one frame's motion). */
const JAW_STOP_STEPS = 50;
/** Round 10.0: the way from one pose to the next is checked (the jaws, the tip crossing the surface) at most this far apart (mm, °). */
const JAW_PATH_MM = 0.25;
const JAW_PATH_DEG = 1;
const JAW_PATH_MAX = 720;
/** Round 10.0: pulling the thread is followed in substeps of at most this travel of the swage (mm) and this time (s). */
const PULL_SUB_MM = 0.25;
const PULL_SUB_S = 1 / 240;
const PULL_SUB_MAX = 4000;
/**
 * Review R11.3 (B3): `dt / PULL_SUB_S` of a frame that is a whole number of substeps in exact arithmetic comes out a hair
 * above it when the frame time is a sum of other frame times; that is no extra substep. Rounding noise, not a model value.
 */
const PULL_SUB_ROUND = 1e-6;
/** Round 10.0: points sampled along the needle for the length that is out of the tissue. */
const FREE_SAMPLES = 720;
/** Round 10.0: a source is named in the debrief from half a hundredth of a newton (what the debrief shows as above 0,00 N). */
export const LOAD_SHOWN_N = 0.005;
/** Round 10.0: most loads listed in the debrief before the list is cut short. */
const LOADS_SHOWN = 20;
/** Points sampled per slit segment when looking for where the needle passes through it. */
const SLIT_SAMPLES = 12;
/** T0: the tip touches the pad from this height above the surface (mm); the same value the task has used since round 7. */
const TOUCH_MM = 0.2;
/** Two poses are the same when their coordinates (mm and degrees) differ less than this in sum (rounding). */
const POSE_EPS = 1e-9;
/**
 * Review R11.2 (B6), structural: how often the change of one step is halved to find where a grasp reached its first
 * limit (2⁻²⁴ of the step), for the shape an edge keeps when it slips while the needle holds it.
 */
const LIMIT_HALVINGS = 24;
/** Structural: how far above the surface a needle rests that was held in the pad before the task started (mm; rounding). */
const START_CLEAR = 1e-9;
/** Round 11.1, structural: a step falls on a frame boundary within this fraction of a step (rounding of the frame times). */
const STEP_EPS = 1e-6;
/**
 * Structural: the most times a hole tears again within one fixed step (review tegenlezing T2). Each tear moves the hole's
 * end by at least the tear length of the register, so this covers a drag of that many tear lengths in 1/120 s.
 */
const TEARS_PER_STEP_CAP = 64;
/** Structural: the shortest time a speed is divided by (s), as before round 11. */
const SPEED_DT_MIN = 1e-3;
/** Round 11.2a, structural: gap couplings of the wound that are prepared per frame while the noise floor is measured. */
const WOND_PREP = 2;
/** Round 10.3, structural: the part of the noise floor in which the responses for the pressing forceps are made ahead, and at most how many fours per frame. */
const DRUK_PREP_DEEL = 0.6;
const DRUK_PREP_MAX = 12;
/** Round 10.3, structural: at most this many turns to draw needle and forceps together, and when they are done (mm; far below what is drawn). */
const SAMEN_RONDES = 40;
const SAMEN_KLAAR = 0.01;
/** Round 11.2a: the two edges of the wound in words (the markers put the entry on side A). */
const ZIJDE_NL: Record<Zijde, string> = { A: 'insteekkant', B: 'uitsteekkant' };
/** Round 11.2a: the limits at which an edge slips out of the forceps, in the order in which a tie is decided. */
type Glipgrens = 'houdkracht' | 'volume' | 'rek' | 'hoek' | 'tafel';
/** Round 9: rounds of moving a let-go needle back onto its own track, and the smallest move that is reported (mm). */
const RELAX_ROUNDS = 8;
const RELAX_SHOWN = 0.05;

/** Needle orientation at the start of each stitch: tip pointing down, towards the wound. */
export const START_THETA = 200;
/** Comparison protocol: tip angles (°) and pulling angles (°) and speeds (mm/s) at which the model is read out. */
export const PAD_ANGLES = [90, 60, 45, 30, 20];
export const PULL_ANGLES = [0, 45, 90, 135, 180];
export const PULL_SPEEDS = { slow: 20, fast: 100 };

/** Dutch decimal comma for event texts. */
const nl = (x: number, d = 1) => x.toFixed(d).replace('.', ',');
/** Round 9: a load in words. */
const loadText = (g: Grip) => `${nl(100 * g.at, 0)} % van de draad naar de punt, ${nl(g.angle, 0)}°${Math.abs(g.angle - 90) < 0.5 ? ' (loodrecht)' : ''}`;

/** Force of the pad under the tip at an indentation δ (mm), before puncture. */
export function indentForce(p: Pick<OrParams, 'indentK1' | 'indentK2'>, delta: number): number {
  const d = Math.max(0, delta);
  return p.indentK1 * d + p.indentK2 * d * d;
}

/** Indentation (mm) at which the pad pushes back with force F (inverse of `indentForce`). */
export function indentFor(p: Pick<OrParams, 'indentK1' | 'indentK2'>, force: number): number {
  if (p.indentK2 <= 0) return force / p.indentK1;
  return (-p.indentK1 + Math.sqrt(p.indentK1 * p.indentK1 + 4 * p.indentK2 * force)) / (2 * p.indentK2);
}

/** Force the tip needs to puncture at an angle to the surface (degrees). */
export function punctureThreshold(p: Pick<OrParams, 'punctureForce'>, angleDeg: number): number {
  return p.punctureForce / Math.max(1e-3, Math.sin(rad(angleDeg)));
}

/**
 * Thread pulled at angle β (radians) to the track, at a pulling speed (mm/s). Inside the track the thread carries the
 * drag; round the hole edge friction raises the tension (capstan). The tissue bridge carries the resultant of both.
 */
export function threadLoad(p: Pick<OrParams, 'threadDrag' | 'threadRate' | 'holeFriction'>, beta: number, speed: number) {
  const drag = p.threadDrag + p.threadRate * Math.max(0, speed);
  const tension = drag * Math.exp(p.holeFriction * beta);
  const bridge = Math.sqrt(Math.max(0, tension * tension + drag * drag - 2 * tension * drag * Math.cos(beta)));
  return { drag, tension, bridge };
}

/** What the model predicts for the comparison with a physical pad (`docs/kalibratie/R7-oefenkussen.md`). */
export function padPredictions(p: OrParams): PadPredictions {
  return {
    entry: PAD_ANGLES.map((angle) => {
      if (angle < p.skidAngle) return { angle, force: null, indent: null };
      const force = punctureThreshold(p, angle);
      return { angle, force, indent: indentFor(p, force) };
    }),
    exit: PAD_ANGLES.map((angle) => {
      if (angle < p.skidAngle) return { angle, force: null, lift: null };
      const force = p.exitFactor * punctureThreshold(p, angle);
      return { angle, force, lift: indentFor(p, force) };
    }),
    tearOffset: p.tearForce / p.lateralK,
    thread: PULL_ANGLES.map((beta) => ({
      beta,
      slow: threadLoad(p, rad(beta), PULL_SPEEDS.slow).bridge,
      fast: threadLoad(p, rad(beta), PULL_SPEEDS.fast).bridge,
    })),
    speeds: { ...PULL_SPEEDS },
  };
}

/** Smallest distance from the needle circle to a polyline (a hole or a slit), and the point where it is reached. */
export function nearestOnSlit(poly: Vec3[], c: Vec3, r: number, f: NeedleFrame = BASE_FRAME): { d: number; q: Vec3 } {
  let best = { d: Infinity, q: poly[0] as Vec3 };
  const test = (q: Vec3) => {
    const d = distanceToCircle(q, c, r, f);
    if (d < best.d) best = { d, q };
  };
  if (poly.length === 1) test(poly[0] as Vec3);
  for (let i = 1; i < poly.length; i++) {
    const a = poly[i - 1] as Vec3;
    const b = poly[i] as Vec3;
    for (let k = 0; k <= SLIT_SAMPLES; k++) {
      const f = k / SLIT_SAMPLES;
      test([a[0] + (b[0] - a[0]) * f, 0, a[2] + (b[2] - a[2]) * f]);
    }
  }
  return best;
}

/** Planar distance from a surface point to a polyline. */
function slitDistance(poly: Vec3[], at: Vec3): number {
  if (poly.length === 1) return planar(poly[0] as Vec3, at);
  let best = Infinity;
  for (let i = 1; i < poly.length; i++) {
    const a = poly[i - 1] as Vec3;
    const b = poly[i] as Vec3;
    const ab = [b[0] - a[0], b[2] - a[2]];
    const l2 = ab[0]! * ab[0]! + ab[1]! * ab[1]!;
    const f = l2 > 0 ? Math.max(0, Math.min(1, ((at[0] - a[0]) * ab[0]! + (at[2] - a[2]) * ab[1]!) / l2)) : 0;
    best = Math.min(best, Math.hypot(at[0] - (a[0] + ab[0]! * f), at[2] - (a[2] + ab[1]! * f)));
  }
  return best;
}

export function pathLength(points: Vec3[]): number {
  let s = 0;
  for (let i = 1; i < points.length; i++) s += dist(points[i] as Vec3, points[i - 1] as Vec3);
  return s;
}

/** Count movement units: speed peaks above the threshold, separated by a dip below half of it. */
export function subMovements(speeds: number[], threshold: number): number {
  let n = 0;
  let armed = true;
  for (const v of speeds) {
    if (armed && v > threshold) {
      n++;
      armed = false;
    } else if (!armed && v < threshold / 2) armed = true;
  }
  return n;
}

export function stdDev(xs: number[]): number {
  if (xs.length < 2) return 0;
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) * (b - m), 0) / (xs.length - 1));
}

/** Coefficient of variation in % (regularity). */
export function cv(xs: number[]): number {
  if (xs.length < 2) return 0;
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return m > 0 ? (100 * stdDev(xs)) / m : 0;
}

/** The pose a fraction f of the way from one pose to the next (the hand moves in a straight line between two frames). */
export function mixPose(from: NeedlePose, to: NeedlePose, f: number): NeedlePose {
  return {
    c: [from.c[0] + (to.c[0] - from.c[0]) * f, from.c[1] + (to.c[1] - from.c[1]) * f, from.c[2] + (to.c[2] - from.c[2]) * f],
    theta: from.theta + (to.theta - from.theta) * f, yaw: from.yaw + (to.yaw - from.yaw) * f, roll: from.roll + (to.roll - from.roll) * f,
  };
}

/** In how many steps the way from one pose to the next is looked at. */
function pathSteps(from: NeedlePose, to: NeedlePose): number {
  return Math.min(JAW_PATH_MAX, Math.max(1, Math.ceil(dist(from.c, to.c) / JAW_PATH_MM),
    Math.ceil(Math.max(Math.abs(to.theta - from.theta), Math.abs(to.yaw - from.yaw), Math.abs(to.roll - from.roll)) / JAW_PATH_DEG)));
}

/** How far apart two poses of the needle hand are, in the units of `pathSteps` (for `wayOf`). */
const needleApart = (a: NeedlePose, q: NeedlePose): number[] => [
  (q.c[0] - a.c[0]) / JAW_PATH_MM, (q.c[1] - a.c[1]) / JAW_PATH_MM, (q.c[2] - a.c[2]) / JAW_PATH_MM,
  (q.theta - a.theta) / JAW_PATH_DEG, (q.yaw - a.yaw) / JAW_PATH_DEG, (q.roll - a.roll) / JAW_PATH_DEG,
];
/** The same for two poses of the forceps (round 11.2a); its opening counts as a distance. */
const forcepsApart = (a: ForcepsPose, q: ForcepsPose): number[] => [
  (q.p[0] - a.p[0]) / JAW_PATH_MM, (q.p[1] - a.p[1]) / JAW_PATH_MM, (q.p[2] - a.p[2]) / JAW_PATH_MM,
  (q.yaw - a.yaw) / JAW_PATH_DEG, (q.pitch - a.pitch) / JAW_PATH_DEG, (q.turn - a.turn) / JAW_PATH_DEG, (q.open - a.open) / JAW_PATH_MM,
];
/**
 * Review R11.2 (B3): whether the forceps' way bends at q, between `before` and `after`: q off the straight line between
 * them, or on it but outside the stretch between them (in the units of `forcepsApart`, beyond rounding).
 */
function bends(before: ForcepsPose, q: ForcepsPose, after: ForcepsPose): boolean {
  const a = forcepsApart(before, q);
  const b = forcepsApart(before, after);
  const bb = b.reduce((x, v) => x + v * v, 0);
  const k = bb > 0 ? a.reduce((x, v, i) => x + v * (b[i] as number), 0) / bb : 0;
  // Off the line, or on it but not between the two (the way turns back along itself).
  return Math.hypot(...a.map((v, i) => v - k * (b[i] as number))) > POSE_EPS || (bb > 0 && (k < -POSE_EPS || k > 1 + POSE_EPS));
}
/**
 * Review R11.1 (B5): the way of the hand over one physics step, from the pose of the last step (`trail[0]`) by the frame
 * ends since then to the pose of this step: each with its moment and how far along the straight way from the first to
 * the last pose it lies (0 at the first and 1 at the last; in between it can go back or overshoot). Poses are compared in the
 * units of `pathSteps`. Empty when there
 * is no frame end in between or the hand did not move: the moments are then divided evenly.
 */
function wayOf<P>(trail: { t: number; pose: P }[], t: number, pose: P, apart: (from: P, to: P) => number[]): { t: number; s: number }[] {
  const first = trail[0];
  if (!first || trail.length < 2) return [];
  const diff = (q: P) => apart(first.pose, q);
  const inner = (a: number[], b: number[]) => a.reduce((sum, v, i) => sum + v * (b[i] as number), 0);
  const whole = diff(pose);
  const len2 = inner(whole, whole);
  if (!(len2 > 0)) return [];
  // Not clamped (tegenlezing T8): a hand that overshoots or first goes the other way was at a place the first time its
  // way reached it; `within` reads the first passage.
  const way = trail.map((q, i) => ({ t: q.t, s: i > 0 ? inner(diff(q.pose), whole) / len2 : 0 }));
  way.push({ t, s: 1 });
  return way;
}

/**
 * Round 11.1 (N13): where along the way of a step a load reaches a limit (0 to 1). It was `prev` at fraction `from` of the
 * way (the end of the last step, or where the contact began within this one) and is `now` at its end; linear between.
 */
function crossAt(prev: number, from: number, now: number, limit: number): number {
  if (!(now > prev)) return 1;
  return Math.max(from, Math.min(1, from + ((1 - from) * (limit - prev)) / (now - prev)));
}

/** Review R10.2: a pose with its moment. */
type Punt<P> = { t: number; pose: P };
/** Review R10.2 (B1, B7): where a hand was at moment t on its recorded way (straight between the points). */
function opPad<P>(pad: readonly Punt<P>[], t: number, mix: (a: P, b: P, f: number) => P): P {
  for (let i = 1; i < pad.length; i++) {
    const a = pad[i - 1] as Punt<P>;
    const b = pad[i] as Punt<P>;
    if (t >= b.t && i < pad.length - 1) continue;
    if (t >= b.t) return b.pose;
    return t <= a.t || b.t <= a.t ? a.pose : mix(a.pose, b.pose, (t - a.t) / (b.t - a.t));
  }
  return (pad[pad.length - 1] as Punt<P>).pose;
}
/** The way of a hand over a step: its recorded frame ends since the last step (or where it stood), the start of this frame, and the pose of the step. */
function padNaar<P>(trail: readonly Punt<P>[], start: number, t0: number, from: P, ts: number, now: P): Punt<P>[] {
  const pad: Punt<P>[] = trail.length ? [...trail] : [{ t: start, pose: from }];
  if (t0 > (pad[pad.length - 1] as Punt<P>).t && t0 < ts) pad.push({ t: t0, pose: from });
  pad.push({ t: ts, pose: now });
  return pad;
}
/** The part of a recorded way from t0 up to, not including, t1. */
function deelPad<P>(pad: readonly Punt<P>[], t0: number, t1: number, mix: (a: P, b: P, f: number) => P): Punt<P>[] {
  return [{ t: t0, pose: opPad(pad, t0, mix) }, ...pad.filter((q) => q.t > t0 && q.t < t1)];
}

/** Round 11.1: the forceps a fraction f of the way from one pose to the next (exact at both ends). */
function mixForceps(a: ForcepsPose, b: ForcepsPose, f: number): ForcepsPose {
  const m = (x: number, y: number) => x + (y - x) * f;
  return { p: [m(a.p[0], b.p[0]), m(a.p[1], b.p[1]), m(a.p[2], b.p[2])], yaw: m(a.yaw, b.yaw), pitch: m(a.pitch, b.pitch), turn: m(a.turn, b.turn), open: m(a.open, b.open) };
}

/** Small seeded generator (task layout only). */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface Metric {
  id: string;
  label: string;
  value: number | null;
  unit: string;
  target: string;
  note?: string;
  /** Decimals to show, when the unit's default would hide the value (round 9: hole sizes in hundredths of a mm). */
  digits?: number;
}

/**
 * Where the tip crossed the surface between two frames, the pose there, and whether it was cutting its way up there:
 * pointing up and moving with its point leading. A tip that crosses in any other way makes no hole.
 */
interface TipCrossing {
  at: Vec3;
  pose: NeedlePose;
  cuts: boolean;
  /** Round 11.1: how far along the way of this step the crossing lies (0 to 1). */
  f: number;
}

interface Press {
  p: Vec3;
  skid: boolean;
  angle: number;
}

interface Pull {
  /** Distance swage–exit when the needle came out, and now (mm). */
  start: number;
  len: number;
  /** Smoothed pulling speed (mm/s). */
  speed: number;
  /** Direction of the track where it leaves the exit hole. */
  track: Vec3;
  /** Ready for a new cut-through episode. */
  armed: boolean;
  /** Round 10.0: the swage has come out of the exit hole since the needle counted as out. */
  out: boolean;
  /** Round 10.0: the swage, the thread tension and the load on the tissue bridge at the end of the last substep. */
  sw: Vec3;
  tension: number;
  bridge: number;
}

/** State and rules of one attempt. Call `update` once per frame with the controller state. */
export class OrSim {
  readonly p: OrParams;
  readonly task: TaskId;
  readonly opts: OrOptions;
  readonly seed: number;
  /** Round 8b: every input in order; where the task became ready (noise floor measured), where each stitch was
   * completed, and where the simulation placed a fresh needle (input index after the event). */
  input: OkInput[] = [];
  readyIndex: number | null = null;
  stitchEnds: number[] = [];
  resetAt: number[] = [];
  t = 0;
  c: Vec3;
  theta: number;
  yaw = 0;
  roll = 0;
  frame: NeedleFrame = BASE_FRAME;
  /** T0 targets and the index of the current one. */
  targets: Vec3[] = [];
  targetIdx = 0;
  hits: { t: number; error: number }[] = [];
  misses = 0;
  stitches: Stitch[] = [];
  current: Stitch | null = null;
  phase: Phase = 'vrij';
  /** The load now: that of the last physics step, which is also the state of the pad that is drawn (review R11.1, B4). */
  force: ForceState = { tissue: 0, needle: 0, kind: 'geen' };
  /**
   * The heaviest load on the tissue among the physics steps of the last frame (N10: a limit passed within a frame can be
   * seen). Shown apart from the load now, under its own name; without a step in the frame it is the load now.
   */
  forcePeak: ForceState = { tissue: 0, needle: 0, kind: 'geen' };
  deform: Deformation = { tent: null, drags: [], shaft: [], bridge: null, jaws: null, forceps: [] };
  /** Every hole made in the pad during this attempt; a torn hole is a slit (a polyline along the surface). */
  holes: Vec3[][] = [];
  /** Round 9: the width of each hole as the needle made it (mm; 0 without a needle from the set). */
  holeD: number[] = [];
  /** Round 9: where the jaws hold the needle (null: let go, the needle stays in the tissue), and the load for a fresh
   * needle (the last one the learner chose). Both null without a needle holder. */
  grip: Grip | null = null;
  gripPref: Grip | null = null;
  regrasps = 0;
  releases = 0;
  /** Round 9: how much the forearm tilted (°) and shifted (mm) besides turning, while the needle was in the tissue. */
  armTilt = 0;
  armShift = 0;
  /** Round 9: times the physics itself moved the needle (back onto its track after letting go); the input must follow. */
  moved = 0;
  /** Tears (needle off its curve) and thread cuts, from where to where. */
  tearMarks: { from: Vec3; to: Vec3 }[] = [];
  cutMarks: { from: Vec3; to: Vec3 }[] = [];
  /** Largest load on the tissue over the attempt (N). */
  peakForce = 0;
  tears = 0;
  pricks = 0;
  skids = 0;
  retractions = 0;
  cutThroughs = 0;
  /** T1 technique errors and shaft contact episodes. */
  errors = { zijde: 0, oppervlakkig: 0, zelfde_gat: 0, schacht: 0, doorgesneden: 0, te_diep: 0 };
  /** Round 9: episodes of the jaws pressing into the tissue deeper than the limit, and sutures that broke. */
  jawFaults = 0;
  threadBreaks = 0;
  /** Round 9: needles that disappeared into the tissue completely after letting go (nothing left to grasp). */
  buried = 0;
  /** Round 10.0: needles taken out because the part that was still free could not be grasped with these jaws. */
  unreachable = 0;
  /** Round 10.0: the largest load on the tissue per source, updated in the frame and at the place where it arises. */
  loadPeaks: Record<LoadSource, number> = { punt: 0, overkant: 0, zijwaarts: 0, draad: 0, naaldlijf: 0, kaken: 0 };
  /** Round 10.0: the largest thread tension (N), and the first damage of the last pull with the loads at that moment. */
  peakTension = 0;
  lastDamage: { kind: 'draadbreuk' | 'doorgesneden'; tension: number; bridge: number; pulled: number } | null = null;
  /** Round 10.0: frames in which the jaws stopped the needle short of the pose that was asked; the input must follow. */
  stopped = 0;
  /** Round 10.0: how the needle was loaded at every entry, in order (also of bites that did not become a stitch). */
  loads: Grip[] = [];
  /** Round 10.1: the forceps now (null without one), and the force with which its points press on the tissue (N). */
  forceps: ForcepsPose | null = null;
  forcepsForce = 0;
  /** Round 10.1: the largest of that force, updated in the frame and at the place where it is computed; the path of the
   * working point since the task started (mm); the times the forceps closed. */
  forcepsPeak = 0;
  forcepsPath = 0;
  forcepsClosures = 0;
  /**
   * Round 10.2: the needle in the forceps (null: the forceps does not hold it): its pose in the frame of the forceps, how
   * far the wheel has turned it along its arc since (°), and where the forceps holds it (mm behind the tip).
   */
  pincetNaald: { local: NeedlePose; slide: number; achterPunt: number; nul: Vec3 | null } | null = null;
  /** Round 10.2: counts over the attempt (catches, falls, slips out of the forceps, hand-overs, skipped hand-overs, spacebar). */
  opgevangen = 0;
  gevallen = 0;
  naaldGeglipt = 0;
  overgegeven = 0;
  overgeslagen = 0;
  spaties = 0;
  /** Round 10.2: time in the double grip (s) and the largest force between the instruments (N), per step. */
  dubbelTijd = 0;
  tussenPiek = 0;
  /** Round 10.2: the double grip of the last step: the difference, the needle's shift, the tissue's stiffness and the forces. */
  dubbel: { delta: Vec3; x: Vec3; kw: number; gaten: number; pincet: number; naaldvoerder: number; weefsel: number } | null = null;
  /** Round 10.2: per completed stitch, what the forceps did (L16). */
  opvang: OpvangSteek[] = [];
  private opvangNu: OpvangSteek = leegOpvang();
  /** Round 10.2: the turn of the hand at the last step (the wheel turns a needle held by the forceps alone along its arc). */
  private handTheta = START_THETA;
  /** Round 10.2: the opening at which the forceps began to close, and whether it is closing. */
  private sluitVan = 0;
  private sluitend = false;
  /** Round 10.2: the resistance at the needle at the end of the last step (for the moment of a slip). */
  private weerstandPrev = 0;
  /** Review R10.2 (B4): the forceps at the last physics step; `forceps` is where the hand had it at the end of the frame. */
  private forcepsStap: ForcepsPose | null = null;
  /** Review R10.2 (B5): the turn of the wheel that no step has carried out yet (°). */
  private wielRest = 0;
  /** Review R10.2 (B6): how far the needle stood from the needle holder's hand when the forceps let go; the hand follows at the end of the frame. */
  private greepRest: Vec3 | null = null;
  /** Review R10.2 (B7): up to when the time of the double grip has been counted; null when not both hold the needle. */
  private dubbelTot: number | null = null;
  /** Review R10.2 (B1): the way of the needle holder's hand over the step being played, with its moments. */
  private handPad: Punt<NeedlePose>[] = [];
  /** Round 10.2: the needle left a forceps that is still closed: its closing is not a new closure. */
  private nietSluiten = false;
  /** Tegenlezing T2: the wheel was turned while it does not turn the needle in the forceps (said once per grasp). */
  private wielGemeld = false;
  /** Round 10.2 (L14): how far the thread had been pulled through when the needle last slipped out of the forceps (mm). */
  glipLengte: number | null = null;
  /** Round 10.2 (L12): where the needle was when it last fell (it comes back in the needle holder there). */
  valPlek: NeedlePose | null = null;
  /**
   * Round 11.2a: the wound of T1 with a forceps (null otherwise), and its values. `greep` is the edge the forceps holds
   * now (null: none): the eversion angle at the forceps (°), the lift of the grasped patch (mm), and the force (N) and
   * moment (N·mm) of the grasp, as of the last step. The largest of each, the grasps and the times the edge slipped are
   * written in the step in which they arise.
   */
  readonly wond: WondToestand | null = null;
  /** Round 10.3 (L18): the cut pad with a table under it, pressed by the forceps (T1 with a forceps; null otherwise). */
  readonly druk: DrukToestand | null = null;
  /** Round 10.3 (L22): the times the forceps pressed too hard, whether it does now, and the depth and moment last judged. */
  teHard = 0;
  private teHardNu = false;
  private drukVorig: { t: number; depth: number } | null = null;
  /** Round 10.3: what is drawn while forceps and needle press together (made when first asked for in a step). */
  private samen: { druk: DrukToestand; kussen: KussenToestand } | null = null;
  private samenBeeld: { druk: DrukToestand; kussen: KussenToestand } | null = null;
  private samenKlaar = false;
  readonly wp: WondParams;
  greep: { zijde: Zijde; hoek: number; til: number; kracht: number; moment: number } | null = null;
  greepPiek = { hoek: 0, til: 0, kracht: 0, binnen: 0 };
  grepen = 0;
  /**
   * Round 11.2b: per stitch that began in a held edge, at the moment of the prick: the tilt of the surface at the entry and
   * the eversion angle at the forceps (both degrees).
   */
  randInsteken: { t: number; oppervlak: number; pincet: number | null }[] = [];
  /**
   * Round 11.2b: the frame of the held edge the needle was read in at the last step (null: the pad as it is), on which
   * side, at which rest point, and the needle's pose there.
   */
  private rand: { side: Zijde; r: Rand; xz: [number, number]; pose: NeedlePose } | null = null;
  /** Round 11.2b: the forceps let go while the needle was in the held edge: the edge hangs on the needle, on this side. */
  private hangt: Zijde | null = null;
  /**
   * Tegenlezing of the repair (T3): the moment the edge began to hang on the needle. The forceps is judged before the
   * needle in a step, so a withdrawal the needle makes later in that step is not told before it.
   */
  private hangSinds = -Infinity;
  /** Round 11.2b: the stitch whose entry was made in a held edge (only that one can hold the edge up; P15). */
  private randSteek: Stitch | null = null;
  /** Round 11.2b: how many passes began (each entry into the tissue, also a second pass of the same stitch). */
  private ingangen = 0;
  /**
   * Round 11.2b: while the needle is read in the frame of a held edge (in a step, or in `inStelsel`), that frame and its
   * side: the points of the needle and the jaws are then in its coordinates.
   */
  private actief: { r: Rand; side: Zijde } | null = null;
  geglipt = 0;
  /** Review R11.2 (B8, tegenlezing T4): bites from the held edge across the wound that the model could not judge. */
  nietBeoordeeld = 0;
  /**
   * Tegenlezing of the repair (T3): for the last slip with the needle in the edge, the limit the message names and how
   * far along the step (0 to 1) the shape was past every limit in `over` (for the checks).
   */
  glipGrens: { grens: Glipgrens; voorbij: number; over: Glipgrens[] } | null = null;
  /**
   * Round 11.2a: the grasp as the physics holds it: the working point and the axes of the forceps when it closed, the
   * moment it closed, the dent it had then, and what the grasp measured at the end of the last step.
   */
  private held: { p: Vec3; axes: [Vec3, Vec3, Vec3]; t: number; dent: { p: Vec3; depth: number } | null; prev: { kracht: number; volume: number; grootste: number; draai: number; tafel: number; hoek: number; til: number }; was: { move: Vec3; turn: Vec3 } } | null = null;
  /** Faults of a task's own rule (round 8), by name. */
  faults: Record<string, number> = {};
  /** Counts the times the simulation itself moved the needle (a fresh needle); the input must follow. */
  resets = 0;
  done = false;
  events: OrEvent[] = [];
  poses: Pose[] = [];
  /** Noise floor: positions recorded while the instruments lie still. */
  noise: { until: number; samples: Vec3[]; value: number | null } = { until: 0, samples: [], value: null };
  started = false;
  tStart = 0;
  private track: Vec3[] = [];
  /** Indices in `holes` of the current stitch's entry and exit. */
  private entryIdx = -1;
  private exitIdx = -1;
  private tooDeep = false;
  private press: Press | null = null;
  private exitPress: { p: Vec3 } | null = null;
  private pull: Pull | null = null;
  private tipPath: Vec3[] = [];
  private speeds: number[] = [];
  private lastTip: Vec3 | null = null;
  private lastY = 0;
  private lastTheta = 0;
  private touching = false;
  private pricked = false;
  private shaftDown = false;
  private jawsDown = false;
  private jawStop = false;
  /** Review R10.0 (B1): the needle was out of the tissue when this frame began; the first pose of the hand has been taken. */
  private freeAtStart = true;
  private placed = false;
  /** Review R10.0 (B4): the pose at the end of the last frame (after anything the simulation itself moved). */
  private lastPose: NeedlePose;
  private towardWound: number;
  private lastArm: { c: Vec3; u: Vec3 } | null = null;
  /** Round 11.1: the pad (null in task MA, which keeps its own model), the values of the pad and the fixed step. */
  readonly kussen: KussenToestand | null = null;
  readonly kp: KussenParams;
  /** Round 11.1 (tegenlezing T4): the work area, where the pad is fine enough to read forces through. */
  private work: { x0: number; x1: number; z0: number; z1: number } | null = null;
  /** Real over equivalent indentation of the tip at its last reading (tegenlezing T5: the depth that is reported). */
  private tipRatio = 1;
  /** Round 11.1: fixed steps taken since the task started; where the steps started, how many are due, the last one. */
  stepsTaken = 0;
  private stepT0 = 0;
  private tick = 0;
  private lastStepT = 0;
  /** Round 11.1: the start and length of the step being taken (for the moment of a threshold within it). */
  private stepStart = 0;
  private stepLen = 0;
  /** Review R11.1 (B5): where the hand was since the last physics step: the pose of that step, then each frame end. */
  private trail: { t: number; pose: NeedlePose }[] = [];
  /** The way of the hand over the step being played, as (moment, fraction of the way); empty without a frame end inside it. */
  private stepWay: { t: number; s: number }[] = [];
  /** Round 11.2a: the same for the forceps, which moves on its own way: where it was since the last step, and its way over this one. */
  private fTrail: { t: number; pose: ForcepsPose }[] = [];
  private fStepWay: { t: number; s: number }[] = [];
  /** The way of the needle in the last physics step, with the moments of the hand (see `pathOf`). */
  stepPath: { t: number; pose: NeedlePose }[] = [];
  /** Round 11.1: the hand's pose (and the forceps') at the end of the last frame: the start of this frame's motion. */
  private hand: NeedlePose;
  private handForceps: ForcepsPose | null = null;
  /** Round 11.1: the equivalent indentation under the tip and the lift on the far side at the end of the last step, and
   * where in this step a press or a lift began (0: before it); the load per hole at the end of the last step. */
  private tipPrev = 0;
  private tipFrom = 0;
  private liftPrev = 0;
  private liftFrom = 0;
  private latPrev = new Map<number, number>();
  private holeLoad = new Map<number, number>();
  /**
   * Round 11.3: per hole the largest lateral load it carried, as a part of the limit of that load (the tear force for
   * the needle, the cut-through force for the thread), and the length of its polyline when that was read: a hole whose
   * polyline grew (torn, cut through) starts again from nothing. Read only; nothing in the stitch depends on it.
   */
  private piek: number[] = [];
  private piekLen: number[] = [];
  /** Round 11.3 (tegenlezing T4): the limit the largest load of each hole is a part of. */
  private piekGrens: number[] = [];
  /**
   * Review R11.3 (B1): per hole and per source (needle, thread) the largest load as a part of that source's own limit.
   * The stretch of a hole is the largest of the stretches of the sources: the one `piek` keeps (the largest fraction) can
   * be the smaller stretch when the limits differ, and more load would then leave a hole less stretched.
   */
  private piekBron: Record<Bron, number[]> = { naald: [], draad: [] };
  /** Round 11.3 (tegenlezing T1): why no thread lies in a hole, where the sim knows it. */
  private zonderDraad: (Zonder | undefined)[] = [];
  /** Round 11.3 (tegenlezing T3): holes of a bite the model could not judge (11.2b). */
  private gatNietBeoordeeld: boolean[] = [];
  /** Round 11.3: the holes in which the thread of a completed stitch lies. */
  private draadIn: boolean[] = [];
  /** Round 11.3: the values of the pressure test. */
  readonly lp: LekParams;

  constructor(p: OrParams, task: TaskId, seed = 4242, opts: OrOptions = {}) {
    this.p = p;
    this.task = task;
    this.opts = opts;
    this.seed = seed;
    this.c = [0, p.needleRadius + 4, -p.biteTarget - 2];
    this.theta = START_THETA;
    this.lastTheta = START_THETA;
    this.lastPose = this.pose();
    this.towardWound = Math.round(Math.cos(rad(p.cutTowardWoundDeg)) * COS_DECIMALS) / COS_DECIMALS;
    const r = rng(seed);
    if (task === 'T0') {
      for (let i = 0; i < p.t0Targets; i++) this.targets.push([(r() - 0.5) * T0_FIELD.x, 0, (r() - 0.5) * T0_FIELD.z]);
    }
    this.noise.until = p.noiseFloorS;
    if (opts.holder) {
      this.grip = { at: opts.holder.grip.at, angle: opts.holder.grip.angle };
      this.gripPref = { at: opts.holder.grip.at, angle: opts.holder.grip.angle };
    }
    if (opts.forceps) {
      this.forceps = copyPose(opts.forceps.start);
      // Tegenlezing T5 (les 11): the hold force and the stiffnesses divide; the share is a part of the point's width.
      const f = opts.forceps;
      const ids = { needleHold: 'pincet.houdkracht_naald_n', kHolder: 'naaldvoerder.handstijfheid_n_mm', kForceps: 'pincet.handstijfheid_n_mm', crossShare: 'pincet.kruis_deel', pressLimit: 'pincet.drukgrens_n', tipRise: 'pincet.onderkant_oploop' } as const;
      for (const key of Object.keys(ids) as (keyof typeof ids)[]) {
        const v = f[key];
        if (!(typeof v === 'number' && Number.isFinite(v) && v > 0) || (key === 'crossShare' && v > 1)) throw new KussenFout(`De waarde ${v} moet een eindig getal groter dan nul zijn${key === 'crossShare' ? ' en hooguit 1' : ''}: ${ids[key]}.`);
      }
    }
    this.hand = this.pose();
    this.handForceps = this.forceps;
    this.kp = { ...kussenParams(), ...(opts.weefsel ? { young: opts.weefsel.profiel.young } : {}), ...opts.kussen };
    // Round 11.4 (W1): a tissue is checked first, so that its own register ids are the ones in the message.
    if (opts.weefsel) {
      if (task === 'MA') throw new KussenFout('Bij MA is er geen keuze van het weefsel: de mitralisklep heeft zijn eigen model.');
      checkProfiel(opts.weefsel.naam, opts.weefsel.profiel);
      checkDikte(opts.weefsel.naam, opts.weefsel.profiel.thickness, { minDepth: p.minDepth, sameHole: p.sameHole, topLayer: this.kp.topLayer, holdDepth: this.kp.holdDepth });
      checkParams(opts.weefsel, p, opts.needle, opts.naaldschaal);
    }
    if (this.kp.stepsPerS <= 0 || !Number.isFinite(this.kp.stepsPerS)) throw new KussenFout(`De vaste stap moet een positief aantal per seconde zijn (${this.kp.stepsPerS}): ${KUSSEN_IDS.stepsPerS}.`);
    if (!Number.isInteger(this.kp.maxSteps) || this.kp.maxSteps < 1) throw new KussenFout(`Het plafond van stappen per beeld moet een geheel getal van minstens één zijn (${this.kp.maxSteps}): ${KUSSEN_IDS.maxSteps}.`);
    this.wp = { ...wondParams(), ...opts.wond };
    this.lp = { ...lekParams(), ...(opts.weefsel ? { terugveer: opts.weefsel.profiel.terugveer } : {}), ...opts.lek };
    checkLek(this.lp, LEK_IDS);
    if (opts.needle && !(opts.needle.suture > 0 && Number.isFinite(opts.needle.suture))) throw new KussenFout(`De draad moet een dikte groter dan nul hebben (${opts.needle.suture} mm): ${uspDiameterId(opts.needle.usp)}.`);
    // Round 11.3 (les 11): the holes' load is read as a part of these limits, and the stretch divides by the stiffness.
    // Review R11.3 (B6): and finite; infinity passes `> 0` and makes every load a part of nothing.
    for (const key of ['lateralK', 'tearForce', 'cutThroughForce'] as const) if (!(p[key] > 0 && Number.isFinite(p[key]))) throw new KussenFout(`De waarde ${p[key]} moet een eindig getal groter dan nul zijn: ${OR_PARAM_IDS[key]}.`);
    if (task !== 'MA') {
      this.work = this.workArea();
      const spec = meshSpec(this.kp, task, this.work, p.tentSigma, p.thickness, KUSSEN_IDS);
      this.kussen = new KussenToestand(meshFor(spec, KUSSEN_IDS), this.kp.minVolume);
      // Round 11.2a: the wound of T1, for the forceps (its mesh is factored once and shared between attempts).
      if (task === 'T1' && opts.forceps) this.wond = new WondToestand(wondMaasFor(wondSpec(spec, this.wp, p.thickness, WOND_IDS, KUSSEN_IDS.cellT1)), this.wp);
      if (this.wond && opts.forceps) this.druk = new DrukToestand(this.wond.mesh, p.tentSigma, opts.forceps.tipWidth / 2, opts.forceps.tipRise);
    }
  }

  /**
   * Round 11.1 (tegenlezing T4): whether a load at (x, z) is read through the pad. Beyond the work area the pad grows
   * coarse and its stiffness is that of the mesh, not of the tissue (up to twice the law); there the pressed load keeps
   * the law of round 7 at its own deviation, and the pad only gives way under it.
   */
  /**
   * Round 11.1 (N13): where within this step a load reaches a limit; at the end of the step when interpolation is switched
   * off (the mutation of N3, which also takes the pose of the frame's end for every step).
   */
  private cross(prev: number, from: number, now: number, limit: number): number {
    return this.kp.interpolate === false ? 1 : crossAt(prev, from, now, limit);
  }

  private readHere(x: number, z: number): boolean {
    const w = this.work;
    return !!w && x >= w.x0 && x <= w.x1 && z >= w.z0 && z <= w.z1;
  }

  /**
   * Round 11.1: where the needle works, for the fine zone of the pad. T0: the field of the targets. T1: the work area of
   * the register around the wound; the markers must lie in it (a start error with the register id otherwise).
   */
  private workArea(): { x0: number; x1: number; z0: number; z1: number } {
    if (this.task === 'T0') return { x0: -T0_FIELD.x / 2, x1: T0_FIELD.x / 2, z0: -T0_FIELD.z / 2, z1: T0_FIELD.z / 2 };
    const k = this.kp;
    const n = this.opts.stitchesToFinish ?? this.p.t1Stitches;
    for (let i = 0; i < n; i++) {
      const m = this.marker(i);
      for (const q of [m.entry, m.exit]) {
        if (Math.abs(q[0]) > k.workT1X / 2) throw new KussenFout(`Markering ${i + 1} ligt op x = ${q[0]} mm, buiten het werkgebied van ${k.workT1X} mm: ${KUSSEN_IDS.workT1X}.`);
        if (Math.abs(q[2]) > k.workT1Z / 2) throw new KussenFout(`Markering ${i + 1} ligt op z = ${q[2]} mm, buiten het werkgebied van ${k.workT1Z} mm: ${KUSSEN_IDS.workT1Z}.`);
      }
    }
    return { x0: -k.workT1X / 2, x1: k.workT1X / 2, z0: -k.workT1Z / 2, z1: k.workT1Z / 2 };
  }

  /** Round 11.4: the tissue of this attempt; the pad when none was chosen. */
  get weefselNaam(): WeefselKeuze['naam'] {
    return this.opts.weefsel?.naam ?? 'kussen';
  }

  /** Round 11.4: the tissue when it is not the pad (the pad has no block of its own in the export and no extra text). */
  weefselBlok(): WeefselKeuze | null {
    const w = this.opts.weefsel;
    return w && w.naam !== 'kussen' ? w : null;
  }

  /** Round 11.4: " in de aorta" for a message about a consequence; nothing for the pad, so that its messages stay as they were. */
  private inWeefsel(): string {
    const w = this.weefselBlok();
    return w ? ` ${WEEFSEL_NL[w.naam].in}` : '';
  }

  /** The needle is in the tissue: punctured and not yet out. */
  get inTissue(): boolean {
    return this.phase === 'in' || this.phase === 'uittenten' || this.phase === 'uitdraaien';
  }

  /** The tip has come out on the far side. */
  get exited(): boolean {
    return this.phase === 'uitdraaien' || this.phase === 'doorhalen';
  }

  /** Direction of the track at the exit hole while the thread is pulled through. */
  get threadTrack(): Vec3 | null {
    return this.pull ? [...this.pull.track] : null;
  }

  tip(): Vec3 {
    return needlePoint(this.c, this.p.needleRadius, this.theta, this.frame);
  }

  swage(): Vec3 {
    return needlePoint(this.c, this.p.needleRadius, this.theta - this.p.needleArc, this.frame);
  }

  /** The recorded track of the current bite (from the entry hole), for a task's own evaluation. */
  trackPoints(): Vec3[] {
    return this.track.map((q) => [...q] as Vec3);
  }

  /** Marker positions for stitch k of T1. */
  marker(k: number): { entry: Vec3; exit: Vec3 } {
    const n = this.p.t1Stitches;
    const x = (k - (n - 1) / 2) * this.p.spacingTarget;
    return { entry: [x, 0, -this.p.biteTarget], exit: [x, 0, this.p.biteTarget] };
  }

  /**
   * The thread of the current stitch, for drawing: from the tail on the near side through the entry hole and the
   * track to the swage. A single point (the swage) means the thread hangs loose.
   */
  threadPath(): Vec3[] {
    // Round 11.2b: on a held edge the path is made in the frame the needle is read in, and drawn in the world from there.
    const r = this.rand;
    const sw = r ? needlePoint(r.pose.c, this.p.needleRadius, r.pose.theta - this.p.needleArc, needleFrame(r.pose.yaw, r.pose.roll)) : this.swage();
    const path = this.threadIn(sw);
    return r ? path.map((q) => puntNaarWereld(r.r, q)) : path;
  }

  private threadIn(sw: Vec3): Vec3[] {
    const s = this.current;
    if (!s || !(this.inTissue || this.phase === 'doorhalen')) return [sw];
    const tail: Vec3 = [s.entry[0], 0, s.entry[2] - TAIL_MM];
    if (this.phase === 'doorhalen' && s.exit) return [tail, s.entry, ...this.track.slice(1, -1), s.exit, sw];
    // Needle still in the tissue: once the swage is under the surface the thread follows it in through the entry.
    return sw[1] < 0 ? [tail, s.entry, sw] : [sw];
  }

  private log(kind: OrEvent['kind'], text: string, t = this.t) {
    // Kept in the order of their moments (review R11.1, second tegenlezing): something judged after a step, such as a
    // risk structure, can have happened before a limit of that same step.
    let i = this.events.length;
    while (i > 0 && (this.events[i - 1] as OrEvent).t > t) i--;
    this.events.splice(i, 0, { t, kind, text });
  }

  /**
   * Round 11.1 (N13): the moment within this step at fraction a of its way (s). Review R11.1 (B5): a step can span the
   * ends of one or more frames, and the hand need not have moved evenly over it (a fast motion that stops before the step
   * ends). The moment is then read from the recorded way of the hand (`stepWay`); with no frame end inside the step it
   * is the even division of before.
   */
  private within(a: number): number {
    return this.momentOn(this.stepWay, a);
  }

  /** Round 11.2a: the same for something the forceps does (the edge slips): read from the forceps' own recorded way. */
  private withinForceps(a: number): number {
    return this.momentOn(this.fStepWay, a);
  }

  private momentOn(w: { t: number; s: number }[], a: number): number {
    for (let i = 1; i < w.length; i++) {
      const p = w[i - 1] as { t: number; s: number };
      const q = w[i] as { t: number; s: number };
      // The first part of the way that reaches a: the hand was there for the first time.
      if (a <= q.s) return q.s > p.s && a > p.s ? p.t + ((q.t - p.t) * (a - p.s)) / (q.s - p.s) : p.t;
    }
    return w.length ? (w[w.length - 1] as { t: number }).t : this.stepStart + a * this.stepLen;
  }

  /**
   * Round 11.2a: how far along the forceps' way over this step it was at moment t (0 to 1): the inverse of
   * `withinForceps`. Without a recorded way the moments are divided evenly.
   */
  private forcepsWayAt(t: number): number {
    const w = this.fStepWay;
    if (!w.length) return this.stepLen > 0 ? Math.max(0, Math.min(1, (t - this.stepStart) / this.stepLen)) : 0;
    for (let i = 1; i < w.length; i++) {
      const p = w[i - 1] as { t: number; s: number };
      const q = w[i] as { t: number; s: number };
      if (t <= q.t) return q.t > p.t ? p.s + ((q.s - p.s) * Math.max(0, t - p.t)) / (q.t - p.t) : q.s;
    }
    return 1;
  }

  /**
   * Round 11.1: the equivalent indentation under a pressing instrument (mm), read through the pad: its reaction divided by
   * the stiffness in the middle of a whole pad. A positive depth presses down, a negative one lifts (the tip from below).
   * Each instrument is read alone (its own group); without a pad (task MA) it is the depth itself.
   */
  private pressed(role: string, at: Vec3, depth: number): number {
    const k = this.kussen;
    if (!k || depth === 0) return Math.abs(depth);
    k.couple(role, { role, comp: 1, deep: false, x: at[0], z: at[2], target: -depth, oneSided: true });
    const eq = this.readHere(at[0], at[2]) ? k.tipEquivalent(role, role, at[0], at[2]) : Math.abs(depth);
    if (role === 'tip' && eq > 0) this.tipRatio = Math.abs(depth) / eq;
    return eq;
  }

  /**
   * Round 11.1: the equivalent deviation of hole `idx` (mm) that the needle holds at `on`, its place being `q`: the hole
   * is coupled in three directions down to the hold depth, and read like a press. `keep` false: only read (the needle
   * leaves the hole in this step), not left coupled.
   */
  private holeDrag(idx: number, q: Vec3, on: Vec3, keep = true): number {
    const k = this.kussen;
    const d = dist(on, q);
    if (!k) return d;
    const g = keep ? `gat${idx}` : 'los';
    const roles = [`${g}x`, `${g}y`, `${g}z`] as const;
    roles.forEach((role, comp) => k.couple(g, { role, comp: comp as 0 | 1 | 2, deep: true, x: q[0], z: q[2], target: (on[comp] as number) - (q[comp] as number), oneSided: false }));
    const e = this.readHere(q[0], q[2]) ? k.holeEquivalent(g, roles, q[0], q[2]) : d;
    if (!keep) k.clear(g);
    return e;
  }

  /** An event from a task layer on top of the physics (round 8: risk structures, landmarks). */
  logEvent(kind: OrEvent['kind'], text: string, t?: number) {
    this.log(kind, text, t);
  }

  /**
   * Advance by dt with the new needle centre, rotation and orientation (from mouse, keys or a VR controller). Round 10.1:
   * and with the pose of the forceps, if there is one; without it the forceps stays where it was.
   */
  update(dt: number, c: Vec3, theta: number, yaw = 0, roll = 0, f?: ForcepsPose) {
    if (this.done) return;
    const withForceps = !!this.opts.forceps && f !== undefined;
    this.input.push(withForceps ? { k: 'u', dt, c: [c[0], c[1], c[2]], theta, yaw, roll, f: copyPose(f as ForcepsPose) } : { k: 'u', dt, c: [c[0], c[1], c[2]], theta, yaw, roll });
    if (this.noise.value === null) {
      this.beforeTask(dt, c, theta, yaw, roll, withForceps ? (f as ForcepsPose) : undefined);
      return;
    }
    // Round 11.1: fixed steps (N1). The hand moves in a straight line from its pose of the last frame to this one; each
    // step takes the pose of its own moment on that way. A frame longer than the cap is played in the cap's number of
    // equal steps, and the steps it skips are not caught up later.
    const t0 = this.t;
    const t1 = t0 + dt;
    const from = this.hand;
    const to: NeedlePose = { c: [c[0], c[1], c[2]], theta, yaw, roll };
    const fFrom = this.handForceps;
    const fTo = withForceps ? copyPose(f as ForcepsPose) : fFrom;
    const h = 1 / this.kp.stepsPerS;
    const last = Math.floor((t1 - this.stepT0) / h + STEP_EPS);
    const at: number[] = [];
    if (last - this.tick > this.kp.maxSteps) {
      for (let k = 1; k <= this.kp.maxSteps; k++) at.push(k / this.kp.maxSteps);
    } else {
      for (let k = this.tick + 1; k <= last; k++) {
        const a = dt > 0 ? (this.stepT0 + k * h - t0) / dt : 1;
        at.push(a > 1 - STEP_EPS ? 1 : Math.max(0, a));
      }
    }
    this.tick = Math.max(this.tick, last);
    const resets = this.resets;
    const moved = this.moved;
    const stopped = this.stopped;
    const smooth = this.kp.interpolate !== false;
    // Round 10.2: the wheel turns a needle held by the forceps alone by the hand's turn over this frame.
    this.handTheta = from.theta;
    // Round 11.2a: a forceps that opens in this frame leaves its closed state at the frame's start; it lets go there.
    if (this.held && withForceps && fTo && fTo.open > 0) this.laatLos(t0);
    // The largest load of this frame's steps (N10: a limit passed within the frame can be seen), kept apart from the load
    // of the last step (review R11.1, B4).
    let shown: ForceState | null = null;
    for (const a of at) {
      if (this.done) break;
      const ts = t0 + a * dt;
      const q = smooth ? mixPose(from, to, a) : to;
      const fq = withForceps && fFrom && fTo ? (smooth ? mixForceps(fFrom, fTo, a) : fTo) : undefined;
      this.stepStart = this.lastStepT;
      this.stepLen = ts - this.lastStepT;
      this.t = ts;
      this.stepWay = smooth ? wayOf(this.trail, ts, q, needleApart) : [];
      this.fStepWay = smooth && fq ? wayOf(this.fTrail, ts, fq, forcepsApart) : [];
      const before = this.pose();
      this.handPad = padNaar(this.trail, this.stepStart, t0, from, ts, q);
      this.stapMetGrens(this.stepLen, q, fq, fq && fFrom ? padNaar(this.fTrail, this.stepStart, t0, fFrom, ts, fq) : []);
      this.stepPath = this.pathOf(before, q, ts);
      this.lastStepT = ts;
      this.trail = [{ t: ts, pose: q }];
      this.fTrail = fq ? [{ t: ts, pose: fq }] : [];
      this.stepsTaken++;
      for (const [idx, load] of this.holeLoad) this.notePiek(idx, load, this.p.tearForce, 'naald');
      this.opts.afterStep?.();
      if (!shown || this.force.tissue > shown.tissue) shown = { ...this.force };
      // The simulation moved the needle itself (a fresh needle, or back onto its track): the hand must follow first.
      if (this.resets !== resets || this.moved !== moved) break;
    }
    this.t = t1;
    // Review R10.2 (B5): what the wheel turned after the last step of this frame waits for the next one.
    this.wielRest = this.pincetNaald && !this.grip && this.moved === moved && this.resets === resets ? this.wielRest + to.theta - this.handTheta : 0;
    // Review R10.2 (B6): the forceps let go of a needle it held off the holder's hand: the hand takes the needle as it is.
    if (this.greepRest) {
      this.stopped++;
      this.greepRest = null;
    }
    this.forcePeak = shown ?? { ...this.force };
    const letGo = !!this.opts.holder && !this.grip;
    this.hand = this.resets !== resets || this.moved !== moved || this.stopped !== stopped || letGo ? this.pose() : to;
    // The hand at the end of this frame, for a step that ends in a later one (review R11.1, B5).
    if (this.hand !== to) this.trail = [];
    else if (t1 > this.lastStepT) this.trail.push({ t: t1, pose: to });
    // The forceps is where the hand put it at the end of every frame; without one in this frame its way starts anew.
    if (!(withForceps && fTo)) this.fTrail = [];
    else if (t1 > this.lastStepT) this.fTrail.push({ t: t1, pose: fTo });
    this.handForceps = fTo;
    // The forceps has no physics of its own to stop it: at the end of the frame it is where the hand put it (round 10.1),
    // also when the last step fell before the end of the frame; its dents are those of that step.
    if (withForceps && fTo && this.opts.forceps && this.forceps) {
      // Round 10.2: a forceps that holds the needle stays open by the needle's thickness.
      const end = { ...copyPose(fTo), open: this.pincetNaald ? this.draadDikte() : Math.max(0, Math.min(this.opts.forceps.maxOpening, fTo.open)) };
      if (this.started) this.forcepsPath += dist(this.forceps.p, end.p);
      // Review R10.2 (B4): the points can pass the needle's thickness between the last step and the end of the frame.
      if (this.sluitOmNaald(end, () => {
        const b = this.forcepsStap as ForcepsPose;
        const w = this.draadDikte();
        const pad: Punt<ForcepsPose>[] = this.fTrail.length ? this.fTrail : [{ t: this.lastStepT, pose: b }, { t: t1, pose: fTo }];
        for (let i = 1; i < pad.length; i++) {
          const x = pad[i - 1] as Punt<ForcepsPose>;
          const y = pad[i] as Punt<ForcepsPose>;
          if (x.pose.open > w && y.pose.open <= w) return x.t + ((y.t - x.t) * (x.pose.open - w)) / (x.pose.open - y.pose.open);
        }
        return t1;
      }, padNaar(this.trail, this.lastStepT, t0, from, t1, this.hand))) this.forcepsStap = copyPose(end);
      const tips = end.open > 0 ? forcepsTips(end) : [end.p];
      this.closeCheck(this.forceps, end, Math.max(0, ...tips.map((q) => -q[1])));
      this.forceps = end;
    }
    const tip = this.tip();
    this.poses.push(this.forceps ? { t: this.t, c: [...this.c], theta: this.theta, yaw: this.yaw, roll: this.roll, tip, f: copyPose(this.forceps) } : { t: this.t, c: [...this.c], theta: this.theta, yaw: this.yaw, roll: this.roll, tip });
  }

  /**
   * The frames before the task starts, while the noise floor is measured: one pose per frame, no stitch yet. The jaws
   * stop at their limit (review R10.0, B1) and the needle cannot be in the tissue.
   */
  private beforeTask(dt: number, c: Vec3, theta: number, yaw: number, roll: number, f: ForcepsPose | undefined) {
    this.t += dt;
    this.kussen?.begin();
    // Round 10.3: spread over the first part of the noise floor by its time, so that it is done at any frame rate.
    if (this.druk) this.druk.basis.voorbereiden(SAMEN * Math.min(DRUK_PREP_MAX, Math.ceil((this.druk.basis.aantal * dt) / (SAMEN * DRUK_PREP_DEEL * this.p.noiseFloorS))));
    else this.wond?.mesh.voorbereiden(WOND_PREP);
    const dents = this.stepForceps(f);
    if (this.opts.holder && !this.grip) {
      c = this.c;
      theta = this.theta;
      yaw = this.yaw;
      roll = this.roll;
    }
    this.jawStop = false;
    this.freeAtStart = !this.inTissue;
    if (this.opts.holder && this.grip) {
      const at = this.placed ? this.stopAtJaws({ c, theta, yaw, roll }) : this.liftToJaws({ c, theta, yaw, roll });
      if (at) {
        c = at.c;
        theta = at.theta;
        yaw = at.yaw;
        roll = at.roll;
      }
    }
    this.placed = true;
    // Review R10.0: before the task starts nothing can be in the tissue. A needle that would lie below the surface is put
    // straight above it, resting on it; otherwise the task could start with the needle in the pad without a hole.
    const low = this.lowestAt({ c, theta, yaw, roll });
    if (low < START_CLEAR) {
      c = [c[0], c[1] + START_CLEAR - low, c[2]];
      this.stopped++;
    }
    if (yaw !== this.yaw || roll !== this.roll) {
      this.yaw = yaw;
      this.roll = roll;
      this.frame = needleFrame(yaw, roll);
    }
    // Noise floor first (§10.4): the instruments must lie still; samples only, no task yet.
    this.c = c;
    this.theta = theta;
    this.noise.samples.push(this.tip());
    if (this.t >= this.noise.until) {
      const s = this.noise.samples;
      const sd = Math.hypot(stdDev(s.map((x) => x[0])), stdDev(s.map((x) => x[1])), stdDev(s.map((x) => x[2])));
      this.noise.value = sd;
      this.readyIndex = this.input.length;
      this.log('ruisvloer', `Ruisvloer gemeten: ${nl(sd, 2)} mm`);
      this.started = true;
      this.tStart = this.t;
      // Round 11.1: the fixed steps count from here.
      this.stepT0 = this.t;
      this.lastStepT = this.t;
      this.tick = 0;
    }
    this.deform.forceps = dents;
    this.remember();
    this.hand = this.pose();
    this.handForceps = this.forceps;
  }

  /**
   * Review R10.2 (B1, B2, B7): one fixed step, cut at the moments where a limit is reached while the forceps holds the
   * needle. Both hands are followed on their own way in time (`handPad`, `fPad`). Up to the first limit the step is played
   * as it is; there the needle slips out of the forceps, or a hole tears; what is left of the step is played with
   * whoever still holds the needle. So a slip and a tear come in the order of their moments, however large the step,
   * and a needle nobody holds any more is not taken further. Without a limit in it a step is played whole.
   */
  private stapMetGrens(h: number, q: NeedlePose, f: ForcepsPose | undefined, fPad: Punt<ForcepsPose>[]) {
    const end = this.t;
    const pad = this.handPad;
    if (!this.pincetNaald || !f || !fPad.length || f.open > this.draadDikte()) {
      this.step(h, q, f);
      return;
    }
    const trail = this.trail;
    const fTrail = this.fTrail;
    let from = this.stepStart;
    let geknipt = false;
    const deel = (to: number) => {
      geknipt = true;
      const hq = opPad(pad, to, mixPose);
      const fq = opPad(fPad, to, mixForceps);
      this.trail = deelPad(pad, from, to, mixPose);
      this.fTrail = deelPad(fPad, from, to, mixForceps);
      this.stepStart = from;
      this.stepLen = to - from;
      this.t = to;
      this.stepWay = wayOf(this.trail, to, hq, needleApart);
      this.fStepWay = wayOf(this.fTrail, to, fq, forcepsApart);
      this.step(to - from, hq, fq);
      from = to;
    };
    // After a slip in the double grip the holes can still tear in the needle holder's hand.
    for (let i = 0; i < TEARS_PER_STEP_CAP && (this.pincetNaald || this.grip); i++) {
      const g = this.eersteGrens(pad, fPad, from, end);
      if (!g) break;
      const both = !!this.grip;
      const resets = this.resets;
      const moved = this.moved;
      const tears = this.tears;
      if (g.soort === 'scheur' && g.voor > from) deel(g.voor);
      deel(g.t);
      if (g.soort === 'glip' && this.pincetNaald) {
        this.naaldGlipt((this.opts.forceps as ForcepsSpec).needleHold, g.t, both ? 'dubbel' : 'weerstand');
        // The needle holder alone has it again: in the tissue the needle springs back to that hand at once.
        if (both && this.inTissue) deel(g.t);
      }
      if (this.done || this.resets !== resets || this.moved !== moved) break;
      // The jaws stopped the needle before the hole tore: the rest is played as it is.
      if (g.soort === 'scheur' && this.tears === tears) break;
    }
    // Nothing (more) happens: the rest of the step, or the whole of it exactly as it would be without this.
    if (!geknipt) this.step(h, q, f);
    else if (from < end && !this.done) deel(end);
    this.t = end;
    this.trail = trail;
    this.fTrail = fTrail;
  }

  /**
   * Review R10.2: the first moment after `from` in this step at which the forceps' hold force is reached ('glip') or a
   * hole's tear force ('scheur'), or null. The ways are looked at in parts of at most `GRENS_MM` of travel: over such a part a
   * load does not pass a limit and come back (a torn hole can give way in the middle of a longer motion).
   */
  private eersteGrens(pad: Punt<NeedlePose>[], fPad: Punt<ForcepsPose>[], from: number, end: number): { voor: number; t: number; soort: 'glip' | 'scheur' } | null {
    const hold = (this.opts.forceps as ForcepsSpec).needleHold;
    const at = (t: number) => {
      const x = this.lastOp(opPad(pad, t, mixPose), opPad(fPad, t, mixForceps));
      return { glip: x.pincet > hold, scheur: x.gat > this.p.tearForce };
    };
    // Before the moment both took hold there is no difference between the hands (B3).
    const t0 = Math.max(from, this.dubbelTot ?? from);
    const ends = [t0, ...[...new Set([...pad, ...fPad].map((x) => x.t).filter((t) => t > t0 && t < end))].sort((a, b) => a - b), end];
    const knots: number[] = [];
    for (let i = 1; i < ends.length; i++) {
      const [a, b] = [ends[i - 1] as number, ends[i] as number];
      const way = Math.max(dist(opPad(pad, a, mixPose).c, opPad(pad, b, mixPose).c), dist(opPad(fPad, a, mixForceps).p, opPad(fPad, b, mixForceps).p));
      const n = Math.min(GRENS_MAX, Math.max(1, Math.ceil(way / GRENS_MM)));
      for (let k = 1; k <= n; k++) knots.push(k < n ? a + ((b - a) * k) / n : b);
    }
    let lo = t0;
    for (const t of knots) {
      const e = at(t);
      if (!e.glip && !e.scheur) {
        lo = t;
        continue;
      }
      let hi = t;
      for (let i = 0; i < JAW_STOP_STEPS; i++) {
        const mid = (lo + hi) / 2;
        const m = at(mid);
        if (m.glip || m.scheur) hi = mid;
        else lo = mid;
      }
      // The slip at its limit. The tear just past it: over `SCHEUR_MM` of travel, so that holes that give way together are
      // one tear event (rule N13), unless the needle slips within that.
      if (!at(hi).scheur) return { voor: lo, t: lo, soort: 'glip' };
      const way = Math.max(dist(opPad(pad, hi, mixPose).c, opPad(pad, t, mixPose).c), dist(opPad(fPad, hi, mixForceps).p, opPad(fPad, t, mixForceps).p));
      const past = way > SCHEUR_MM ? hi + ((t - hi) * SCHEUR_MM) / way : t;
      return { voor: lo, t: at(past).glip || !at(past).scheur ? hi : past, soort: 'scheur' };
    }
    return null;
  }

  /**
   * Review R10.2: what the forceps and the most loaded hole would carry with the hands at `q` and `f` (N), only read.
   * Alone, the forceps carries the resistance at the needle as the physics gives it: friction, cutting, the hole and the tip.
   */
  private lastOp(q: NeedlePose, f: ForcepsPose): { pincet: number; gat: number } {
    if (!this.pincetNaald) return { pincet: 0, gat: this.gatLast(q) };
    if (this.grip) {
      const g = this.greepOp(f, q);
      const x = g.v ? g.v.x : ([0, 0, 0] as Vec3);
      const pose: NeedlePose = { ...q, c: [q.c[0] + x[0], q.c[1] + x[1], q.c[2] + x[2]] };
      return { pincet: g.v?.pincet ?? 0, gat: this.gatLast(pose) };
    }
    if (!this.inTissue) return { pincet: 0, gat: 0 };
    const g = this.pincetNaald as NonNullable<OrSim['pincetNaald']>;
    const world = this.naaldUitPincet(f, this.schuifNaar(g, q.theta - this.handTheta + this.wielRest));
    const gat = this.gatLast(world);
    const pose = this.rand ? poseNaarMateriaal(this.rand.r, world) : world;
    const p = this.p;
    const frame = needleFrame(pose.yaw, pose.roll);
    const tip = needlePoint(pose.c, p.needleRadius, pose.theta, frame);
    let res = gat + p.frictionPerMm * this.lengthInTissue(pose, frame);
    if (this.phase === 'in' && tip[1] < 0 && pose.theta >= this.lastTheta) res += p.cuttingForce;
    const tent = this.phase === 'uitdraaien' ? -tip[1] : tip[1];
    if (tent > 0) {
      const k = this.kussen;
      const a = this.phase === 'uittenten' && this.exitPress && planar(tip, this.exitPress.p) <= p.tentSigma ? this.exitPress.p : tip;
      let eq = tent;
      if (k) {
        k.couple('peiltip', { role: 'peiltip', comp: 1, deep: false, x: a[0], z: a[2], target: this.phase === 'uitdraaien' ? -tent : tent, oneSided: true });
        if (this.readHere(a[0], a[2])) eq = k.tipEquivalent('peiltip', 'peiltip', a[0], a[2]);
        k.clear('peiltip');
      }
      res += indentForce(p, eq);
    }
    return { pincet: res, gat };
  }

  /** Review R10.2: the largest load on a hole with the needle at a pose in the world (N), only read (as `lateral`). */
  private gatLast(world: NeedlePose): number {
    const s = this.current;
    if (!s || !this.inTissue) return 0;
    const pose = this.rand ? poseNaarMateriaal(this.rand.r, world) : world;
    let worst = 0;
    for (const idx of s.exit ? [this.entryIdx, this.exitIdx] : [this.entryIdx]) {
      const h = this.holeOnNeedle(idx, pose);
      if (h && this.doorGat(h.q, pose, h.frame)) worst = Math.max(worst, this.p.lateralK * this.holeDrag(idx, h.q, h.on, false));
    }
    return worst;
  }

  /** Round 11.1: one fixed step of the physics (or a part of one), with the pose of the hand (and of the forceps) at its end. */
  private step(h: number, q: NeedlePose, f: ForcepsPose | undefined) {
    let { c, theta, yaw, roll } = q;
    // Review R11.2 (B2): a forceps that closes in this step meets the surface as the other instruments left it in the last
    // step (the needle may hold it down); its own points, rigid, cannot leave air under its working point.
    this.sluitOppervlak = 0;
    const k = this.kussen;
    if (k && f && this.forceps && this.forceps.open > 0 && f.open <= 0) {
      k.clear('pincet0');
      k.clear('pincet1');
      this.sluitOppervlak = k.verplaatsingOnder(f.p[0], f.p[2]);
    }
    this.kussen?.begin();
    this.hangAf();
    // The forceps first, and apart: nothing below reads what it does.
    const dents = this.stepForceps(f);
    // Round 9: a needle that was let go stays where the tissue holds it, whatever the hand does.
    if (this.opts.holder && !this.grip) {
      c = this.c;
      theta = this.theta;
      yaw = this.yaw;
      roll = this.roll;
    }
    // Round 10.2: the wheel's turn in this step (used when the forceps alone holds the needle).
    const dTheta = q.theta - this.handTheta;
    this.handTheta = q.theta;
    // Round 10.2: a needle in the forceps alone follows the forceps rigidly; in both, the hands pull at each other (L11, L13).
    this.dubbel = null;
    const fNu = this.forceps;
    if (this.pincetNaald && fNu && this.opts.forceps) {
      if (!this.grip) {
        this.schuif(dTheta + this.wielRest);
        this.wielRest = 0;
        ({ c, theta, yaw, roll } = this.naaldUitPincet(fNu));
      } else {
        const x = this.dubbeleGreep(fNu, { c, theta, yaw, roll });
        if (x) c = [c[0] + x[0], c[1] + x[1], c[2] + x[2]];
      }
    } else if (this.grip && this.greepRest) c = [c[0] + this.greepRest[0], c[1] + this.greepRest[1], c[2] + this.greepRest[2]];
    // Round 11.2b: on the held edge the needle is read in the rest coordinates of the tissue there (P13).
    const lastW = this.rand ? this.randTipW : this.lastTip;
    const rand = this.randVoor({ c, theta, yaw, roll });
    this.actief = rand ? { r: rand.r, side: rand.side } : null;
    if (rand) {
      const m = this.opts.holder && !this.vast() && this.rand ? this.rand.pose : poseNaarMateriaal(rand.r, { c, theta, yaw, roll });
      c = m.c;
      theta = m.theta;
      yaw = m.yaw;
      roll = m.roll;
    }
    // Round 10.0: the jaws cannot press deeper into the tissue than their limit; the needle stops there.
    this.jawStop = false;
    this.freeAtStart = !this.inTissue;
    if (this.opts.holder && this.grip) {
      // Tweede tegenlezing T1: in a frame the way of the jaws starts at the last pose in that frame, not in the world.
      const at = this.stopAtJaws({ c, theta, yaw, roll }, rand ? this.lastPose : this.pose());
      if (at) {
        c = at.c;
        theta = at.theta;
        yaw = at.yaw;
        roll = at.roll;
      }
    }
    if (yaw !== this.yaw || roll !== this.roll) {
      this.yaw = yaw;
      this.roll = roll;
      this.frame = needleFrame(yaw, roll);
    }
    this.c = [c[0], c[1], c[2]];
    this.theta = theta;
    const tip = this.tip();
    // The path and the speed of the tip are those in the world (round 11.2b: also on a held edge, where they are
    // recorded below, from the pose that was carried out: review R11.2, B9).
    const record = (seen: Vec3) => {
      if (lastW && h > 0) this.speeds.push(dist(seen, lastW) / Math.max(SPEED_DT_MIN, h));
      this.tipPath.push(seen);
    };
    if (!rand) record(tip);
    // Tweede tegenlezing T7: an entry is a new pass (also a second pass of the same stitch after backing out).
    const passesBefore = this.ingangen;
    this.force = { tissue: 0, needle: 0, kind: 'geen' };
    this.deform = { tent: null, drags: [], shaft: [], bridge: null, jaws: null, forceps: dents };
    this.holeLoad.clear();
    if (this.task === 'T0') this.updateT0(tip);
    else this.updateT1(tip, h);
    this.checkShaft();
    this.checkJaws();
    this.trackArm();
    this.latPrev = new Map(this.holeLoad);
    this.remember();
    if (rand) {
      if (this.current && this.ingangen !== passesBefore) {
        this.randInsteken.push({ t: this.t, oppervlak: kanteling(rand.r.s), pincet: this.greep ? this.greep.hoek : null });
        this.randSteek = this.current;
      }
      // The needle is drawn where its pose in the frame puts it in the world.
      const pose = this.pose();
      rand.pose = pose;
      const w = poseNaarWereld(rand.r, pose);
      this.c = w.c;
      this.theta = w.theta;
      this.yaw = w.yaw;
      this.roll = w.roll;
      this.frame = needleFrame(w.yaw, w.roll);
      this.randTipW = this.tip();
      record(this.randTipW);
    }
    this.rand = rand;
    this.actief = null;
    this.naStap();
  }

  /**
   * Round 11.2b (tweede tegenlezing T5): run `f` with the needle where it was last read: in the frame of the held edge, if
   * it was read in one. Between the steps (letting go, grasping) the holes and the tissue are then where the needle is.
   */
  private inStelsel<T>(f: () => T): T {
    const r = this.rand;
    if (!r || this.actief) return f();
    const world = this.pose();
    const frame = this.frame;
    const m = r.pose;
    this.c = [m.c[0], m.c[1], m.c[2]];
    this.theta = m.theta;
    this.yaw = m.yaw;
    this.roll = m.roll;
    this.frame = needleFrame(m.yaw, m.roll);
    this.actief = { r: r.r, side: r.side };
    try {
      return f();
    } finally {
      this.c = world.c;
      this.theta = world.theta;
      this.yaw = world.yaw;
      this.roll = world.roll;
      this.frame = frame;
      this.actief = null;
    }
  }

  /**
   * Round 11.2b (tweede tegenlezing T2): how high a point of the needle or the jaws is above the tissue (mm; below 0: in
   * it), and where it presses in the rest coordinates. In a frame only the tip is read rigidly; every other point is read
   * where it is: on the held edge along the normal of its own foot (the way back), elsewhere on the pad as it is. Without
   * a frame, its y.
   */
  private hoogte(q: Vec3): { y: number; at: Vec3 } {
    const a = this.actief;
    const w = this.wond;
    if (!a || !w) return { y: q[1], at: q };
    const p = puntNaarWereld(a.r, q);
    const back = w.terug(p, a.side, w.p.terugRondes, [q[0], q[2]]);
    if (back.geldig) return { y: back.h, at: [back.x, back.h, back.z] };
    return { y: p[1], at: p };
  }

  private readonly hoogteVan: Hoogte = (q) => this.hoogte(q).y;

  /** Round 11.2b: where the last way back ended, on which side (its start for the next step). */
  private randZoek: { side: Zijde; xz: [number, number] } | null = null;

  /** Round 11.2b: the tip in the world at the end of the last step read on a held edge. */
  private randTipW: Vec3 | null = null;
  /** Review R11.2 (B2): the height of the drawn surface under a forceps that closes in this step (mm; 0 otherwise). */
  private sluitOppervlak = 0;

  /**
   * Round 11.2b: the frame of the held edge for this step, or null. While the needle is free its rest point follows the
   * tip (the way back from where the tip is, from the last rest point on); from the moment it presses, it stays where it
   * pressed until the needle is free again (voorstel §3.4: each load in the frame of its point of pressing). The
   * remembered pose of the last step is carried into the new frame where the frame begins or ends, so that a change of
   * frame is not a motion of the needle.
   */
  private randVoor(q: NeedlePose): { side: Zijde; r: Rand; xz: [number, number]; pose: NeedlePose } | null {
    const w = this.wond;
    const side = this.held ? (this.greep?.zijde ?? null) : this.hangt;
    const prev = this.rand && this.rand.side === side ? this.rand : null;
    let next: { side: Zijde; r: Rand; xz: [number, number]; pose: NeedlePose } | null = null;
    if (w && side && w.vast === side) {
      let xz: [number, number] | null = null;
      if (this.phase !== 'vrij') {
        if (prev) xz = prev.xz;
        else {
          // Grasped with the needle already in: the frame of its entry, if that is on the held side.
          const e = this.current?.entry;
          if (e && (side === 'A' ? e[2] <= 0 : e[2] >= 0)) xz = [e[0], e[2]];
        }
      } else {
        const tip = needlePoint(q.c, this.p.needleRadius, q.theta, needleFrame(q.yaw, q.roll));
        // The way back starts where the last one ended, also when that found no foot: over the steps it gets there.
        const from = prev ? prev.xz : this.randZoek && this.randZoek.side === side ? this.randZoek.xz : undefined;
        const back = w.terug(tip, side, w.p.terugRondes, from);
        this.randZoek = { side, xz: [back.x, back.z] };
        // Tegenlezing T1: only where the tip lies on the normal of a point of the held edge (not over the cut, not past
        // the mesh); and a frame does not begin with the tip already under that surface (it would be inside unseen).
        if (back.geldig && (prev || back.h >= 0)) xz = [back.x, back.z];
      }
      if (xz) next = { side, r: { X: [xz[0], 0, xz[1]], s: w.naaldStelsel(xz[0], xz[1], side) }, xz, pose: q };
    }
    const was = this.rand;
    if (was && !next) this.carry((x) => poseNaarWereld(was.r, x));
    else if (!was && next) this.carry((x) => poseNaarMateriaal(next.r, x));
    else if (was && next && was.side !== next.side) this.carry((x) => poseNaarMateriaal(next.r, poseNaarWereld(was.r, x)));
    return next;
  }

  /** Round 11.2b: the remembered pose of the last step, into another frame. */
  private carry(f: (q: NeedlePose) => NeedlePose) {
    const q = f(this.lastPose);
    this.lastPose = q;
    this.lastTheta = q.theta;
    this.lastTip = needlePoint(q.c, this.p.needleRadius, q.theta, needleFrame(q.yaw, q.roll));
    this.lastY = this.lastTip[1];
  }

  /**
   * Round 11.2b: where a point of the rest coordinates (a hole, a point of the track) is drawn. In the frame the needle is
   * read in, when there is one; otherwise on the held edge where it lies; otherwise where it is.
   */
  wereldpunt(p: Vec3, side?: Zijde): Vec3 {
    const w = this.wond;
    const s = side ?? (p[2] > 0 ? 'B' : 'A');
    if (!w || w.vast !== s) return [p[0], p[1], p[2]];
    return puntNaarWereld({ X: [p[0], 0, p[2]], s: w.stelsel(p[0], p[2], s) }, p);
  }

  /** Round 11.2b: the frame the needle is read in now, or null (the pad as it is). */
  get naaldRand(): Rand | null {
    return this.rand ? this.rand.r : null;
  }

  /**
   * Round 10.1: one frame of the forceps. It takes the pose that is asked (the opening within its range), counts its
   * path and its closures, and presses the tissue in where its points are below the surface: one dent when it is closed,
   * two when it is open, with the force of the pad at the depth of the deepest point. That force and its maximum are
   * kept here, apart from the needle's loads. Round 11.2a: a forceps that holds a wound edge moves the wound with it and
   * does not press; the dent it closed with stays as it was until it lets go. Returns the dents for the view.
   */
  private stepForceps(f: ForcepsPose | undefined): { p: Vec3; depth: number }[] {
    const spec = this.opts.forceps;
    const prev = this.forceps;
    if (!spec || !prev) return [];
    const next = f ? { ...copyPose(f), open: Math.max(0, Math.min(spec.maxOpening, f.open)) } : prev;
    if (this.started) this.forcepsPath += dist(prev.p, next.p);
    this.forceps = next;
    // Round 10.2: where the forceps began to close (what lies between its points then is what it closes on).
    // Review R10.2 (B4): seen from the last step, not from the end of the last frame.
    const stap = this.forcepsStap ?? prev;
    if (next.open < stap.open) {
      if (!this.sluitend) this.sluitVan = stap.open;
      this.sluitend = true;
    } else this.sluitend = false;
    const wire = this.draadDikte();
    if (this.pincetNaald) {
      // Opening past the needle's thickness lets go; otherwise the points stay on the needle.
      if (f && f.open > wire) {
        // Review R10.2 (B6): the needle stays where it is; the needle holder's hand takes it over from there.
        const x = this.grip ? this.dubbel?.x : null;
        if (x && Math.hypot(x[0], x[1], x[2]) > 0) this.greepRest = [x[0], x[1], x[2]];
        this.laatNaaldLos(this.t, 'Het pincet gaat open en laat de naald los.');
      }
      else next.open = wire;
    } else if (this.nietSluiten) {
      if (next.open > wire) this.nietSluiten = false;
    } else this.sluitOmNaald(next, (a) => this.withinForceps(a), this.handPad);
    this.forcepsStap = copyPose(next);
    if (this.held && next.open > 0) this.laatLos(this.t);
    if (this.held) this.beweegGreep(next);
    const dents: { p: Vec3; depth: number }[] = [];
    let deepest = 0;
    // Round 10.3 (L18): on the cut pad with its table; not while the wound's mesh carries a held edge or one that hangs on the needle.
    const opSnede = this.druk && !this.held && !this.hangt ? this.druk : null;
    const punten: DrukPunt[] = [];
    this.samenKlaar = false;
    if (this.held) {
      const dent = this.held.dent;
      if (dent) {
        dents.push({ p: [dent.p[0], dent.p[1], dent.p[2]], depth: dent.depth });
        // Round 10.3: the dent stays the surface it closed on (only drawn), so that nothing jumps when it closes.
        if (this.druk) punten.push({ x: dent.p[0], z: dent.p[2], depth: dent.depth });
        else this.pressed('pincet0', dent.p, dent.depth);
      }
    } else {
      const tips = next.open > 0 ? forcepsTips(next) : [next.p];
      tips.forEach((tip, i) => {
        if (tip[1] >= 0 || (this.druk && !this.druk.opBlok(tip[0], tip[2]))) return;
        dents.push({ p: [tip[0], 0, tip[2]], depth: -tip[1] });
        deepest = Math.max(deepest, -tip[1]);
        // Round 11.1: each point presses its own patch of the pad (the tissue gives way under it); the forceps does not
        // change the needle's forces.
        if (opSnede) punten.push({ x: tip[0], z: tip[2], depth: -tip[1] });
        else this.pressed(`pincet${i}`, [tip[0], 0, tip[2]], -tip[1]);
      });
    }
    this.druk?.zet(punten);
    this.forcepsForce = indentForce(this.p, deepest);
    if (this.forcepsForce > this.forcepsPeak) this.forcepsPeak = this.forcepsForce;
    this.drukWeg(next, deepest);
    this.closeCheck(prev, next, deepest);
    return dents;
  }

  /**
   * Round 10.3 (L22): the way of the forceps over this step, judged against the limit of pressing. Every bend of the way counts,
   * also a pulse shorter than a step; a new time counts only after the force was below the limit. The moment is where the way
   * reaches the limit. A held edge is not pressed.
   */
  private drukWeg(next: ForcepsPose, deepest: number) {
    const spec = this.opts.forceps;
    if (!this.druk || !spec || !this.started) return;
    const max = spec.maxOpening;
    const diep = (f: ForcepsPose): number => {
      const g = { ...f, open: this.pincetNaald ? this.draadDikte() : Math.max(0, Math.min(max, f.open)) };
      return Math.max(0, ...(g.open > 0 ? forcepsTips(g) : [g.p]).filter((q) => this.druk?.opBlok(q[0], q[2])).map((q) => -q[1]));
    };
    const vorig = this.drukVorig;
    // Tegenlezing T5: up to the moment an edge is held.
    const weg = this.fTrail.filter((q) => (!vorig || q.t > vorig.t) && (!this.held || q.t < this.held.t)).map((q) => ({ t: q.t, depth: diep(q.pose) }));
    weg.push({ t: this.t, depth: this.held ? 0 : deepest });
    let a = vorig;
    for (const b of weg) {
      const f = indentForce(this.p, b.depth);
      if (f > this.forcepsPeak) this.forcepsPeak = f;
      if (f <= spec.pressLimit) this.teHardNu = false;
      else if (!this.teHardNu) {
        this.teHardNu = true;
        if (teHardTelt(this.opts.weefsel)) {
          const grens = indentFor(this.p, spec.pressLimit);
          const t = a && b.depth > a.depth && a.depth < grens ? a.t + ((b.t - a.t) * (grens - a.depth)) / (b.depth - a.depth) : b.t;
          this.teHard++;
          this.log('fout', `Het pincet drukt te hard op het weefsel: ${nl(f, 2)} N, meer dan ${nl(spec.pressLimit, 1)} N (modelgrens zonder bron). Til het pincet iets op.`, t);
        }
      }
      a = b;
    }
    this.drukVorig = a;
  }

  /**
   * Round 10.3 (L18): the pad as it is drawn while the forceps presses on the cut pad and the needle on the pad of 11.1. Each has
   * its own mesh and their displacements add up, so each instrument is brought to its place on top of what the other does:
   * by turns, until neither moves the other any more. Only drawn; the forces do not read it. Null while the forceps does not press.
   */
  private getekend(): { druk: DrukToestand; kussen: KussenToestand } | null {
    const d = this.druk;
    const k = this.kussen;
    if (!d || !k || !d.drukt) return null;
    // The needle leaves the pad alone: the forceps' own surface is the drawing.
    if (k.leeg) return { druk: d, kussen: k };
    if (this.samenKlaar && this.samenBeeld) return this.samenBeeld;
    if (!this.samen) this.samen = { druk: new DrukToestand(d.mesh, d.sigma, d.halveBreedte, d.oploop), kussen: new KussenToestand(k.mesh, k.minVolume) };
    const s = this.samen;
    const kant = (z: number): Zijde => (z > 0 ? 'B' : 'A');
    // Tegenlezing T4: the forceps' own surface first; where the needle does not move it, no other solution is needed.
    let nuDruk = d;
    let vorig = d.stand;
    for (let round = 0; round < SAMEN_RONDES; round++) {
      k.naar(s.kussen, (p) => nuDruk.verplaatsing(p.x, p.z, kant(p.z))[p.comp]);
      const nu = d.stand.map((q) => ({ ...q, depth: Math.max(0, q.depth + s.kussen.oppervlak(q.x, q.z)[1]) }));
      const move = Math.max(...nu.map((q, i) => Math.abs(q.depth - (vorig[i] as DrukPunt).depth)));
      if (move < SAMEN_KLAAR) break;
      s.druk.zet(nu);
      nuDruk = s.druk;
      vorig = nu;
    }
    this.samenKlaar = true;
    this.samenBeeld = { druk: nuDruk, kussen: s.kussen };
    return this.samenBeeld;
  }

  /**
   * Round 10.2 (L10): the forceps closes on the needle at the moment its opening reaches the needle's thickness, on its way
   * from the last step to `next`. Review R10.2 (B4): that can also be between the last step and the end of a frame. Returns
   * whether it grasped (`next` is then open by the needle's thickness).
   */
  private sluitOmNaald(next: ForcepsPose, moment: (a: number) => number, pad: readonly Punt<NeedlePose>[]): boolean {
    const wire = this.draadDikte();
    const stap = this.forcepsStap;
    if (!stap || this.nietSluiten || !this.kanNaaldPakken() || !(stap.open > wire && next.open <= wire)) return false;
    const a = (stap.open - wire) / (stap.open - next.open);
    const at = mixForceps(stap, next, a);
    const chk = this.pakCheck(at, this.sluitend ? this.sluitVan : stap.open);
    if (!chk.ok) return false;
    this.pakNaald(at, chk, moment(a), pad);
    next.open = wire;
    return true;
  }

  /**
   * Round 10.1: what closing does, once per closure. Round the needle it grasps nothing yet. Round 11.2a: on a wound edge
   * of T1 (the working point on or below the surface, within the bite of an edge) it grasps that edge; on tissue
   * elsewhere it grasps nothing, and the simulation says why.
   */
  private closeCheck(prev: ForcepsPose, next: ForcepsPose, deepest: number) {
    const spec = this.opts.forceps;
    if (!spec) return;
    if (prev.open > 0 && next.open === 0 && this.nietSluiten) return;
    if (prev.open > 0 && next.open === 0) {
      this.forcepsClosures++;
      // Round 10.2: round the needle (the working point within half a point's width of it) without grasping it: why not.
      if (this.forcepsToNeedle(next.p) <= spec.tipWidth / 2) {
        const why = this.pakCheck(next, this.sluitVan).reden ?? 'de naald ligt niet tussen de punten';
        this.log('pincet', `Het pincet sluit zich bij de naald, maar pakt hem niet: ${why}.`);
      }
      const w = this.wond;
      const can = w && this.started ? w.kanPakken(next.p, spec.tipWidth, this.sluitOppervlak) : null;
      if (w && this.hangt && (can === 'A' || can === 'B')) this.log('pincet', 'Het pincet sluit op de wond, maar pakt niets: de rand hangt nog aan de naald (opnieuw pakken terwijl de naald erin zit, is niet gemodelleerd).');
      else if (w && (can === 'A' || can === 'B')) this.pak(w, next, can);
      // Review R11.2 (B4): also when the working point closes right on the surface (no depth, but contact).
      else if (deepest > 0 || can === 'naast' || can === 'buiten') {
        const why = !w ? 'in deze taak is er geen wondrand om te pakken'
          : !this.started ? 'de taak is nog niet begonnen (de ruisvloer wordt gemeten)'
            : can === 'buiten' ? `het model kan de rand alleen vastpakken in het middelste stuk van de wond, tot ${nl(w.pakBereik()[1], 1)} mm van het midden`
              : `het pakt een wondrand als het sluit binnen ${nl(w.p.graspBite + spec.tipWidth / 2, 2)} mm van de wond`;
        this.log('pincet', `Het pincet sluit op het weefsel, maar pakt niets vast: ${why}.`);
      }
    }
  }

  /** Round 11.2a: the forceps closes on a wound edge and holds it from here. */
  private pak(w: WondToestand, f: ForcepsPose, side: Zijde) {
    w.pak(f.p[0], side);
    const { a, o } = forcepsAxis(f);
    this.held = {
      p: [f.p[0], f.p[1], f.p[2]], axes: [a, o, cross3(a, o)], t: this.t,
      dent: f.p[1] < 0 ? { p: [f.p[0], 0, f.p[2]], depth: -f.p[1] } : null,
      prev: { kracht: 0, volume: 1, grootste: 1, draai: 0, tafel: 0, hoek: 0, til: 0 },
      was: { move: [0, 0, 0], turn: [0, 0, 0] },
    };
    this.grepen++;
    this.greep = { zijde: side, hoek: 0, til: 0, kracht: 0, moment: 0 };
    this.log('pincet', `Het pincet pakt de rand van de wond vast (${ZIJDE_NL[side]}). Tillen en kantelen everteert de rand; openen (C) laat los.`);
  }

  /** Round 11.2a: the forceps opens: the edge is free and the tissue is at rest again, in this step. */
  private laatLos(t: number) {
    const side = this.greep?.zijde ?? null;
    this.held = null;
    this.greep = null;
    if (this.hangOp(side)) {
      this.hangSinds = t;
      this.log('pincet', 'Het pincet laat de wondrand los, maar de naald zit erin: de rand hangt aan de naald tot de naald hem verlaat (hij staat zo stil als het pincet hem liet). Beweeg je de naald zijwaarts, dan volgt de rand niet en scheurt hij uit zoals een vastgehouden rand.', t);
      return;
    }
    this.wond?.los();
    this.log('pincet', 'Het pincet laat de wondrand los; de rand staat direct terug (geen naveren in dit model).', t);
  }

  /**
   * Round 11.2b (P15): the forceps lets go of the edge of `side`, or the edge slips. With the needle in that edge, the edge
   * stays where it is, hanging on the needle, until the needle has left it; otherwise false.
   */
  private hangOp(side: Zijde | null): boolean {
    if (!side || !this.inTissue || !this.rand || this.rand.side !== side) return false;
    // Only a stitch made in the held edge holds it up: a needle that went in before the grasp was in the edge at rest.
    if (!this.current || this.current !== this.randSteek) return false;
    // Only where the grasp carried the edge (the rebuilt strip); elsewhere along the wound it barely moved.
    const w = this.wond;
    const at = w?.plek;
    if (!w || !at || Math.abs(this.rand.xz[0] - at.x) > w.p.stripAlong || Math.abs(this.rand.xz[1]) > w.p.stripInto) return false;
    this.hangt = side;
    return true;
  }

  /** Round 11.2b: the needle has left the edge that hung on it: the edge is free and at rest. */
  private hangAf() {
    if (!this.hangt || this.inTissue) return;
    this.hangt = null;
    this.wond?.los();
    this.log('pincet', 'De naald heeft de wondrand verlaten; de rand staat direct terug.');
  }

  /**
   * Round 11.2a: one step of a grasp. The forceps carries the grasped patch as a rigid body from where it closed: the
   * wound takes that place and turn, and the grasp is measured. Past a limit the edge slips out of the forceps, at the
   * moment within the step at which the first limit was reached (the measured values run linearly over the step).
   */
  private beweegGreep(f: ForcepsPose) {
    const g = this.held;
    if (!g) return;
    // Review R11.2 (B3): where the forceps' way bends within this step (a short pulse between two step ends), the grasp is
    // measured at the bend as well: whether a limit is passed must not depend on where the step ends fall. A straight way
    // is measured at its end only, as before (the values run linearly along it).
    const trail = this.fTrail;
    let tPrev = g.t;
    for (let i = 1; i < trail.length; i++) {
      const q = trail[i] as { t: number; pose: ForcepsPose };
      if (!(q.t > g.t)) continue;
      const before = (trail[i - 1] as { pose: ForcepsPose }).pose;
      const after = i + 1 < trail.length ? (trail[i + 1] as { pose: ForcepsPose }).pose : f;
      if (!bends(before, q.pose, after)) continue;
      const t0 = tPrev;
      if (this.greepNaar(q.pose, 0, (x) => t0 + (q.t - t0) * x)) return;
      tPrev = q.t;
    }
    const from = this.forcepsWayAt(tPrev);
    this.greepNaar(f, from, tPrev > g.t ? (x) => tPrev + (this.t - tPrev) * ((x - from) / (1 - from || 1)) : (x) => this.withinForceps(x));
  }

  /**
   * Round 11.2a: the grasp carried to forceps pose f, from where it was at fraction `from` of this part of the way; `when`
   * gives the moment of a fraction. True when the edge slipped (and the grasp ended).
   */
  private greepNaar(f: ForcepsPose, from: number, when: (a: number) => number): boolean {
    const w = this.wond;
    const g = this.held;
    const at = w?.plek;
    if (!w || !g || !at) return true;
    const { a, o } = forcepsAxis(f);
    const now: [Vec3, Vec3, Vec3] = [a, o, cross3(a, o)];
    // R takes the axes at closing to the axes now.
    const R = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (let e = 0; e < 3; e++) for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) R[3 * i + k] = (R[3 * i + k] as number) + ((now[e] as Vec3)[i] as number) * ((g.axes[e] as Vec3)[k] as number);
    const turn = rotVec(R);
    const arm: Vec3 = [at.c[0] - g.p[0], at.c[1] - g.p[1], at.c[2] - g.p[2]];
    const move: Vec3 = [0, 0, 0];
    for (let i = 0; i < 3; i++) move[i] = f.p[i as 0 | 1 | 2] - g.p[i as 0 | 1 | 2] + (R[3 * i] as number) * arm[0] + (R[3 * i + 1] as number) * arm[1] + (R[3 * i + 2] as number) * arm[2] - (arm[i] as number);
    // Tegenlezing of the repair (T3): the state this step starts from, so that a slip with the needle in the edge can find
    // the last shape within the limits from the same start as this step.
    const start = w.bewaar();
    const m = w.zet(move, turn);
    const side = w.vast as Zijde;
    const val = { kracht: m.kracht, volume: m.volume, grootste: m.grootste, draai: draaiHoek(turn), tafel: m.onderTafel, hoek: eversieHoek(turn, side), til: move[1] };
    const prev = g.prev;
    const p = w.p;
    let first: { grens: Glipgrens; a: number } | null = null;
    const reach = (grens: Glipgrens, past: boolean, was: number, is: number, limit: number) => {
      if (!past) return;
      const x = this.cross(was, from, is, limit);
      if (!first || x < first.a) first = { grens, a: x };
    };
    reach('houdkracht', !(val.kracht < p.holdForce), prev.kracht, val.kracht, p.holdForce);
    reach('volume', !(val.volume >= this.kp.minVolume), -prev.volume, -val.volume, -this.kp.minVolume);
    reach('rek', !(val.grootste <= p.maxVolume), prev.grootste, val.grootste, p.maxVolume);
    reach('hoek', !(val.draai <= p.maxAngle), prev.draai, val.draai, p.maxAngle);
    reach('tafel', !(val.tafel <= p.tableSlack), prev.tafel, val.tafel, p.tableSlack);
    const slip = first as { grens: Glipgrens; a: number } | null;
    // How far along this step's change the values are written: all of it, or up to where the edge slipped.
    const part = slip ? (from < 1 ? (slip.a - from) / (1 - from) : 1) : 1;
    const mix = (was: number, is: number) => (Number.isFinite(is) ? was + (is - was) * part : was);
    const kracht = slip?.grens === 'houdkracht' ? p.holdForce : mix(prev.kracht, val.kracht);
    const hoek = mix(prev.hoek, val.hoek);
    const til = mix(prev.til, val.til);
    if (hoek > this.greepPiek.hoek) this.greepPiek.hoek = hoek;
    if (-hoek > this.greepPiek.binnen) this.greepPiek.binnen = -hoek;
    if (til > this.greepPiek.til) this.greepPiek.til = til;
    if (kracht > this.greepPiek.kracht) this.greepPiek.kracht = kracht;
    if (!slip) {
      g.prev = val;
      g.was = { move, turn };
      this.greep = { zijde: side, hoek: val.hoek, til: val.til, kracht: val.kracht, moment: m.moment };
      return false;
    }
    const why: Record<Glipgrens, string> = {
      houdkracht: `de kracht van de greep haalde de houdkracht van ${nl(p.holdForce, 1)} N`,
      volume: 'het weefsel bij de greep werd verder vervormd dan het model kan tonen (een cel van de maas onder de volumegrens)',
      rek: `een cel van de maas werd meer dan ${nl(p.maxVolume, 0)} keer haar rustvolume opgerekt`,
      hoek: `het pincet draaide meer dan ${nl(p.maxAngle, 0)}° sinds het sluiten`,
      tafel: `de losse bodem van het kussen werd meer dan ${nl(p.tableSlack, 1)} mm in de tafel geduwd`,
    };
    const heldSide = this.greep?.zijde ?? null;
    this.held = null;
    this.greep = null;
    this.geglipt++;
    // Review R11.2 (B6): an edge that stays on the needle keeps the shape it had when the first limit was reached, not the
    // shape past it at the end of the step: along this step's change of the forceps (from where it was), the last place
    // within every limit.
    const hangs = this.hangOp(heldSide);
    const grens = hangs ? this.greepTotGrens(w, start, g.was, move, turn, slip.grens) : slip.grens;
    if (!hangs) w.los();
    else this.hangSinds = when(slip.a);
    this.log('pincet', `De wondrand glipt uit het pincet: ${voorWeefsel(why[grens], this.weefselBlok())} (modelgrens, placeholder). ${hangs ? 'De naald zit erin: de rand hangt aan de naald tot de naald hem verlaat; pas daarna kan het pincet hem opnieuw pakken. Beweeg je de naald zijwaarts, dan volgt de rand niet en scheurt hij uit zoals een vastgehouden rand.' : 'De rand staat direct terug; open en sluit het pincet om opnieuw te pakken.'}`, when(slip.a));
    return true;
  }

  /**
   * Review R11.2 (B6): sets the grasp at the last place along the change from `was` to (move, turn) at which the tissue
   * is within every limit of the grasp (by halving; the start of the change was within them).
   */
  private greepTotGrens(w: WondToestand, start: WondStand, was: { move: Vec3; turn: Vec3 }, move: Vec3, turn: Vec3, named: Glipgrens): Glipgrens {
    const p = w.p;
    const at = (s: number): [Vec3, Vec3] => [
      [was.move[0] + (move[0] - was.move[0]) * s, was.move[1] + (move[1] - was.move[1]) * s, was.move[2] + (move[2] - was.move[2]) * s],
      [was.turn[0] + (turn[0] - was.turn[0]) * s, was.turn[1] + (turn[1] - was.turn[1]) * s, was.turn[2] + (turn[2] - was.turn[2]) * s],
    ];
    // The limits the tissue is past at s, in the order of the messages.
    const past = (s: number): Glipgrens[] => {
      const [mv, tv] = at(s);
      // Every trial from the state the step started from: the shape of a pose depends a little on the start (the
      // contacts of the walls start where they held), so the shape that hangs is the one that was checked.
      w.herstel(start);
      const m = w.zet(mv, tv);
      const out: Glipgrens[] = [];
      if (!(m.kracht < p.holdForce)) out.push('houdkracht');
      if (!(m.volume >= this.kp.minVolume)) out.push('volume');
      if (!(m.grootste <= p.maxVolume)) out.push('rek');
      if (!(draaiHoek(tv) <= p.maxAngle)) out.push('hoek');
      if (!(m.onderTafel <= p.tableSlack)) out.push('tafel');
      return out;
    };
    let lo = 0;
    let hi = 1;
    for (let k = 0; k < LIMIT_HALVINGS; k++) {
      const mid = (lo + hi) / 2;
      if (past(mid).length === 0) lo = mid;
      else hi = mid;
    }
    // Tegenlezing of the repair (T3): where the shape jumps (the contacts of the walls change), the limit just past the
    // last shape within them can be another than the one the end of the step suggested; the message names that one.
    const beyond = past(hi);
    this.glipGrens = { grens: beyond.includes(named) ? named : (beyond[0] ?? named), voorbij: hi, over: beyond };
    const [mv, tv] = at(lo);
    w.herstel(start);
    w.zet(mv, tv);
    return this.glipGrens.grens;
  }


  /**
   * Round 11.2a: where the surface of the pad is drawn. The displacement of the point that lies at (x, 0, z) at rest, on a
   * side of the wound (it matters on the wound itself). Without a grasp it is the pad of round 11.1, unchanged. With one,
   * the point is carried by the wound, and what the pad of 11.1 adds there (a dent, a hole that is dragged) turns with it.
   */
  tekenpunt(x: number, z: number, side: Zijde): Vec3 {
    const k = this.kussen;
    if (!k) return [0, 0, 0];
    const g = this.getekend();
    const u = (g?.kussen ?? k).oppervlak(x, z);
    if (g) g.druk.verplaatsing(x, z, side).forEach((v, c) => { u[c] = (u[c] as number) + v; });
    const w = this.wond;
    if (!w || !w.vast) return u;
    const s = w.stelsel(x, z, side);
    return [
      s.at[0] - x + s.ex[0] * u[0] + s.ey[0] * u[1] + s.ez[0] * u[2],
      s.at[1] + s.ex[1] * u[0] + s.ey[1] * u[1] + s.ez[1] * u[2],
      s.at[2] - z + s.ex[2] * u[0] + s.ey[2] * u[1] + s.ez[2] * u[2],
    ];
  }

  /**
   * Round 11.2a: the cut face of a wound edge while a grasp holds the wound, for drawing: rows of points from the surface
   * down, along the wound. Null without a grasp (the wound is closed then).
   */
  wondwand(side: Zijde): Vec3[][] | null {
    const w = this.wond;
    const k = this.kussen;
    if (!w || !k) return null;
    const rest = w.wandRust();
    // Round 10.3: a pressed edge sinks beside the other one, so the cut faces show.
    const g = this.getekend();
    const deuk = g?.druk.wand(side) ?? null;
    if (g && deuk && !w.vast) return deuk.map((row) => row.map((q, i) => {
      const u = g.kussen.oppervlak(rest[i] as number, 0);
      return [q[0] + u[0], q[1] + u[1], q[2] + u[2]] as Vec3;
    }));
    if (!w.vast) return null;
    const rows = w.wand(side);
    const stil = w.wandInRust(side);
    return rows.map((row, r) => row.map((q, i) => {
      const x = rest[i] as number;
      const u = (g?.kussen ?? k).oppervlak(x, 0);
      if (deuk) for (let c = 0; c < u.length; c++) u[c] = (u[c] as number) + (deuk[r]?.[i]?.[c] as number) - (stil[r]?.[i]?.[c] as number);
      const s = w.stelsel(x, 0, side);
      return [q[0] + s.ex[0] * u[0] + s.ey[0] * u[1] + s.ez[0] * u[2], q[1] + s.ex[1] * u[0] + s.ey[1] * u[1] + s.ez[1] * u[2], q[2] + s.ex[2] * u[0] + s.ey[2] * u[1] + s.ez[2] * u[2]] as Vec3;
    }));
  }

  /** Round 10.1: distance from a point to the needle (the part of its circle that the needle occupies), mm. */
  private forcepsToNeedle(q: Vec3): number {
    const p = this.p;
    const phi = angleOnNeedle(q, this.c, this.frame);
    // The angle behind the tip, kept within the needle.
    const behind = (((this.theta - phi) % 360) + 360) % 360;
    const on = behind <= p.needleArc ? behind : behind - p.needleArc < 360 - behind ? p.needleArc : 0;
    return dist(q, needlePoint(this.c, p.needleRadius, this.theta - on, this.frame));
  }

  /** Round 10.2: the needle is held, by the needle holder, the forceps or both. */
  private vast(): boolean {
    return !!this.grip || !!this.pincetNaald;
  }

  /** Round 10.2: who holds the needle now. */
  get houder(): Houder {
    if (this.grip) return this.pincetNaald ? 'beide' : 'naaldvoerder';
    return this.pincetNaald ? 'pincet' : 'niemand';
  }

  /** Round 10.2: the thickness of the needle (mm), where the forceps' points stop when they hold it. */
  private draadDikte(): number {
    return this.opts.needle?.wire ?? 0;
  }

  /** Round 10.2: the forceps can grasp the needle in this attempt (T1, with a needle from the set and a needle holder). */
  private naaldPakbaar(): boolean {
    return this.task === 'T1' && !!this.opts.needle && !!this.opts.holder && !!this.opts.forceps;
  }

  /** Round 10.2: closing now could grasp the needle: the task has started and the forceps holds nothing. */
  private kanNaaldPakken(): boolean {
    return this.naaldPakbaar() && this.started && !this.done && !this.held && !this.pincetNaald;
  }

  /**
   * Round 10.2 (L10): whether the forceps, closing at pose `f` from opening `opening`, grasps the needle, and where. The
   * needle is followed along its arc; a piece counts where it lies between the points (within half the opening, across
   * the plane of the grasp) and over the face of a point (the point's width along the forceps and across it). Of that, only
   * the part out of the tissue, not on the point and not in the jaws of the needle holder may be grasped, measured as how far
   * it crosses the plane of the grasp (a needle along the line between the points crosses it over nothing). It is grasped
   * when that is at least the register's share of the point's width. Geometry only; the forceps is not pulled anywhere.
   */
  pakCheck(f: ForcepsPose, opening = f.open): PakCheck {
    const spec = this.opts.forceps;
    const h = this.opts.holder;
    const w = spec?.tipWidth ?? 0;
    const nodig = (spec?.crossShare ?? 0) * w;
    const nee = (reden: string): PakCheck => ({ ok: false, reden, achterPunt: null, kruis: 0, nodig });
    if (this.task === 'MA') return nee('in taak MA pakt het pincet de naald nog niet (de klep heeft haar eigen model, zonder maas)');
    if (!spec || !h || !this.opts.needle || this.task !== 'T1') return nee('in deze oefening pakt het pincet de naald niet');
    const p = this.p;
    const R = p.needleRadius;
    const len = rad(p.needleArc) * R;
    const nl_ = this.needleLength();
    const { a, o } = forcepsAxis(f);
    const b = cross3(a, o);
    const n = Math.max(1, Math.ceil(len / PAK_STAP));
    const ds = len / n;
    const jaw = this.grip ? this.grip.at * nl_ : null;
    let binnen = 0;
    let raak = false;
    let goed = 0;
    let som = 0;
    const weg = { weefsel: 0, punt: 0, kaken: 0 };
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      const phi = this.theta - p.needleArc * (1 - u);
      const pt = needlePoint(this.c, R, phi, this.frame);
      const d: Vec3 = [pt[0] - f.p[0], pt[1] - f.p[1], pt[2] - f.p[2]];
      if (Math.abs(dot(d, o)) > opening / 2 || Math.abs(dot(d, a)) > w / 2 || Math.abs(dot(d, b)) > w / 2) continue;
      const t = needleTangent(phi, this.frame);
      const across = ds * Math.sqrt(Math.max(0, 1 - dot(t, o) ** 2));
      raak = true;
      binnen += across;
      const achter = (1 - u) * len;
      if (achter < h.pointGuard) weg.punt += across;
      else if (jaw !== null && Math.abs(u * nl_ - jaw) <= h.jawWidth / 2) weg.kaken += across;
      else if (this.hoogte(pt).y <= 0) weg.weefsel += across;
      else {
        goed += across;
        som += achter * across;
      }
    }
    // The points would close on the jaws of the needle holder: no grasp there, however much needle is free beside them.
    if (weg.kaken > 0) return { ok: false, reden: 'daar houdt de naaldvoerder hem vast', achterPunt: null, kruis: goed, nodig };
    if (goed >= nodig && goed > 0) return { ok: true, reden: null, achterPunt: som / goed, kruis: goed, nodig };
    let reden = `de naald kruist het greepvlak over ${nl(goed, 2)} mm waar hij gepakt mag worden; nodig is ${nl(nodig, 2)} mm (${nl(100 * spec.crossShare, 0)} % van de puntbreedte)`;
    if (!raak) reden = 'de naald ligt niet tussen de punten';
    else if (binnen < nodig && Object.values(weg).every((x) => x === 0)) reden = `de naald loopt bijna langs de lijn tussen de punten en kruist het greepvlak over ${nl(goed, 2)} mm; nodig is ${nl(nodig, 2)} mm`;
    else {
      const [waar, hoeveel] = (Object.entries(weg) as [keyof typeof weg, number][]).reduce((x, y) => (y[1] > x[1] ? y : x));
      if (hoeveel > 0 && goed + hoeveel >= nodig) reden = waar === 'weefsel' ? 'dat deel van de naald zit in het weefsel' : waar === 'punt' ? `daar is het de punt (de eerste ${nl(h.pointGuard, 1)} mm; die wordt bot)` : 'daar houdt de naaldvoerder hem vast';
    }
    return { ok: false, reden, achterPunt: null, kruis: goed, nodig };
  }

  /** Round 10.2 (L10, kleine keuze 20): what the view shows before closing: would closing now grasp the needle. */
  aanwijzing(): PakCheck | null {
    if (!this.forceps || !this.kanNaaldPakken()) return null;
    return this.pakCheck(this.forceps, this.forceps.open);
  }

  /** Round 10.2: the forceps closes on the needle (at moment `t`, at forceps pose `f`) and holds it from here. */
  private pakNaald(f: ForcepsPose, chk: PakCheck, t: number, pad: readonly Punt<NeedlePose>[]) {
    const achter = chk.achterPunt as number;
    let pose = this.pose();
    const hand = this.grip && pad.length ? opPad(pad, t, mixPose) : null;
    if (hand) {
      // The needle where the needle holder had it at that moment, not where the last step left it.
      const q0 = (pad[0] as Punt<NeedlePose>).pose;
      pose = { c: [pose.c[0] + hand.c[0] - q0.c[0], pose.c[1] + hand.c[1] - q0.c[1], pose.c[2] + hand.c[2] - q0.c[2]], theta: pose.theta + hand.theta - q0.theta, yaw: pose.yaw + hand.yaw - q0.yaw, roll: pose.roll + hand.roll - q0.roll };
    }
    this.pincetNaald = { local: poseNaarMateriaal(pincetStelsel(f), pose), slide: 0, achterPunt: achter, nul: null };
    this.wielRest = 0;
    this.dubbelTot = null;
    if (hand) {
      // Review R10.2 (B3): from this moment on every difference between the hands counts.
      this.pincetNaald.nul = this.rauwVerschil(f, hand);
      this.dubbelTot = t;
    }
    this.forcepsClosures++;
    this.opgevangen++;
    this.wielGemeld = false;
    if (!this.opvangNu.opgevangen) {
      this.opvangNu.opgevangen = true;
      this.opvangNu.waar = achter;
    }
    this.weerstandPrev = 0;
    const w = this.wond;
    const rand = w ? w.kanPakken(f.p, this.opts.forceps?.tipWidth ?? 0, this.sluitOppervlak) : null;
    const randNiet = rand === 'A' || rand === 'B' ? ` De wondrand (${ZIJDE_NL[rand]}) is niet gepakt: sluiten om de naald gaat voor, één pincet houdt één ding.` : '';
    const wie = this.grip ? ' De naaldvoerder houdt hem ook: beweeg je de handen verschillend, dan trekken ze aan de naald.' : ' Alleen het pincet houdt hem: de naald volgt het pincet, en na de uitsteek draait het wiel hem langs zijn boog.';
    this.log('pincet', `Het pincet pakt de naald, ${nl(achter, 1)} mm achter de punt.${randNiet}${wie}`, t);
  }

  /** Round 10.2: the forceps no longer holds the needle. */
  private laatNaaldLos(t: number, text: string | null) {
    this.telDubbel(t);
    this.dubbelTot = null;
    this.pincetNaald = null;
    this.dubbel = null;
    this.weerstandPrev = 0;
    if (text) this.log('pincet', text, t);
  }

  /** Round 10.2 (L13, L14): the needle slips out of the forceps at `force`; the forceps stays closed on nothing. */
  private naaldGlipt(force: number, t: number, door: 'dubbel' | 'weerstand' | 'draad') {
    const hold = this.opts.forceps?.needleHold ?? 0;
    this.naaldGeglipt++;
    this.opvangNu.geglipt++;
    this.nietSluiten = true;
    const waarom = door === 'dubbel' ? 'de twee handen trekken de naald uit elkaar' : door === 'draad' ? 'de draad trekt harder dan het pincet de naald houdt' : 'het weefsel houdt de naald harder vast dan het pincet';
    const daarna = this.grip ? ' De naaldvoerder houdt hem nog.' : this.inTissue ? ' Hij blijft in het weefsel staan.' : '';
    this.laatNaaldLos(t, `De naald glipt uit het pincet (${nl(force, 2)} N; houdkracht ${nl(hold, 1)} N, een modelgrens zonder bron): ${waarom}.${daarna}`);
  }

  /** Round 10.2 (L12): a needle nobody holds, out of the tissue, falls: one fault; it comes back in the needle holder where it fell. */
  private valCheck() {
    if (!this.naaldPakbaar() || !this.started || this.done || this.vast() || this.inTissue) return;
    const h = this.opts.holder as HolderSpec;
    const pref = this.gripPref ?? h.grip;
    this.gevallen++;
    this.opvangNu.gevallen++;
    this.valPlek = this.pose();
    this.grip = { at: pref.at, angle: pref.angle };
    this.lastArm = null;
    this.jawsDown = false;
    this.moved++;
    this.log('fout', `De naald valt: niemand houdt hem vast en hij zit niet in het weefsel (één fout). De simulatie geeft hem terug in de naaldvoerder waar hij viel, geladen zoals je laatst laadde (${loadText(pref)}); de draad en de steek blijven. Pak de naald eerst met de naaldvoerder (G) en open dan pas het pincet.`);
  }

  /** Review R10.2 (B7): the time of the double grip, counted up to moment `t`, from the moment both took hold. */
  private telDubbel(t: number) {
    if (this.dubbelTot === null || !(t > this.dubbelTot)) return;
    this.dubbelTijd += t - this.dubbelTot;
    this.opvangNu.dubbelTijd += t - this.dubbelTot;
    this.dubbelTot = t;
  }

  /** Round 10.2 (kleine keuze 21): the wheel turns a needle held by the forceps alone along its arc, within the needle. */
  private schuif(dTheta: number) {
    const g = this.pincetNaald;
    if (!g || dTheta === 0) return;
    // Tegenlezing T2: the wheel is for turning the needle out after the exit; before it the forceps would drive the needle
    // like a needle holder. Elsewhere the needle in the forceps goes only where the forceps takes it.
    if (this.phase !== 'uitdraaien' && this.phase !== 'doorhalen') {
      if (!this.wielGemeld) this.log('pincet', 'Het wiel draait de naald in het pincet alleen na de uitsteek, om hem uit te draaien. Daarvoor gaat hij waar het pincet hem brengt; steken doe je met de naaldvoerder.');
      this.wielGemeld = true;
      return;
    }
    g.slide = this.schuifNaar(g, dTheta);
  }

  /** Round 10.2: how far along its arc the needle would be turned in the forceps after a turn of `dTheta` (only read). */
  private schuifNaar(g: NonNullable<OrSim['pincetNaald']>, dTheta: number): number {
    if (dTheta === 0 || (this.phase !== 'uitdraaien' && this.phase !== 'doorhalen')) return g.slide;
    const R = this.p.needleRadius;
    const base = deg(g.achterPunt / R);
    const lo = deg((this.opts.holder?.pointGuard ?? 0) / R) - base;
    const hi = this.p.needleArc - base;
    return Math.max(Math.min(lo, 0), Math.min(Math.max(hi, 0), g.slide + dTheta));
  }

  /** Review R10.2 (B8): where the forceps holds the needle now (mm behind the tip); the wheel moves it along the arc. */
  get pincetAchterPunt(): number | null {
    return this.pincetNaald ? rad(this.achterGraden()) * this.p.needleRadius : null;
  }

  /** Round 10.2: where the forceps holds the needle now, in degrees behind the tip. */
  private achterGraden(): number {
    const g = this.pincetNaald;
    return g ? deg(g.achterPunt / this.p.needleRadius) + g.slide : 0;
  }

  /** Round 10.2: the needle as the forceps at pose `f` carries it. */
  private naaldUitPincet(f: ForcepsPose, slide?: number): NeedlePose {
    const g = this.pincetNaald as NonNullable<OrSim['pincetNaald']>;
    return poseNaarWereld(pincetStelsel(f), { ...g.local, theta: g.local.theta + (slide ?? g.slide) });
  }

  /**
   * Round 10.2 (L13): one step of the double grip. The difference between where the forceps and where the needle holder
   * want the point the forceps holds (from the moment both held it), divided over the three springs; the needle moves by
   * x from the needle holder's pose. At the hold force the needle slips out of the forceps: `stapMetGrens` ends the step
   * there (review R10.2). Without a difference nothing changes.
   */
  private dubbeleGreep(f: ForcepsPose, q: NeedlePose): Vec3 | null {
    const spec = this.opts.forceps as ForcepsSpec;
    const { delta, kw, gaten, v } = this.greepOp(f, q);
    this.telDubbel(this.t);
    if (!v) {
      this.dubbel = { delta, x: [0, 0, 0], kw: 0, gaten: 0, pincet: 0, naaldvoerder: 0, weefsel: 0 };
      return null;
    }
    const xn = Math.hypot(v.x[0], v.x[1], v.x[2]);
    this.dubbel = { delta, x: v.x, kw, gaten, pincet: v.pincet, naaldvoerder: spec.kHolder * xn, weefsel: kw * xn };
    this.tussenPiek = Math.max(this.tussenPiek, v.pincet);
    this.opvangNu.kracht = Math.max(this.opvangNu.kracht, v.pincet);
    return v.x;
  }

  /** Round 10.2: where the forceps and where the needle holder want the point of the needle the forceps holds: the difference. */
  private rauwVerschil(f: ForcepsPose, q: NeedlePose): Vec3 {
    const R = this.p.needleRadius;
    const pf = this.naaldUitPincet(f);
    const behind = this.achterGraden();
    const Pf = needlePoint(pf.c, R, pf.theta - behind, needleFrame(pf.yaw, pf.roll));
    const Pn = needlePoint(q.c, R, q.theta - behind, needleFrame(q.yaw, q.roll));
    return [Pf[0] - Pn[0], Pf[1] - Pn[1], Pf[2] - Pn[2]];
  }

  /** Round 10.2 (L13): the double grip with the hands at `f` and `q`, only read; `v` is null without a difference. */
  private greepOp(f: ForcepsPose, q: NeedlePose): { delta: Vec3; kw: number; gaten: number; v: ReturnType<typeof verdeelGreep> | null } {
    const spec = this.opts.forceps as ForcepsSpec;
    const nul = (this.pincetNaald as NonNullable<OrSim['pincetNaald']>).nul ?? ([0, 0, 0] as Vec3);
    const raw = this.rauwVerschil(f, q);
    const delta: Vec3 = [raw[0] - nul[0], raw[1] - nul[1], raw[2] - nul[2]];
    const dn = Math.hypot(delta[0], delta[1], delta[2]);
    if (dn < GEEN_VERSCHIL_MM) return { delta: [0, 0, 0], kw: 0, gaten: 0, v: null };
    const { kw, gaten } = this.weefselStijfheid(q, [delta[0] / dn, delta[1] / dn, delta[2] / dn]);
    return { delta, kw, gaten, v: verdeelGreep(delta, spec.kHolder, spec.kForceps, kw) };
  }

  /**
   * Round 10.2 (L13): how stiff the tissue holds the needle against a shift along unit direction `u` (N/mm): for every hole
   * the needle passes through, the load the pad gives for a shift of 1 mm of that hole (the same reading as the load on a
   * hole, `holeDrag`, linear in the shift), times the lateral stiffness. Out of the tissue: 0.
   */
  private weefselStijfheid(q: NeedlePose, u: Vec3): { kw: number; gaten: number } {
    const s = this.current;
    if (!s || !this.inTissue) return { kw: 0, gaten: 0 };
    let gaten = 0;
    const R = this.p.needleRadius;
    const frame = needleFrame(q.yaw, q.roll);
    // A small shift: where the needle's circle meets a hole does not move linearly with a large one.
    const moved: Vec3 = [q.c[0] + u[0] * PEIL_MM, q.c[1] + u[1] * PEIL_MM, q.c[2] + u[2] * PEIL_MM];
    const probes: { idx: number; at: Vec3; d: Vec3; dn: number }[] = [];
    for (const idx of s.exit ? [this.entryIdx, this.exitIdx] : [this.entryIdx]) {
      const hole = this.holes[idx];
      if (!hole) continue;
      const { q: at } = nearestOnSlit(hole, q.c, R, frame);
      // Tegenlezing T1: only a hole the needle passes through, and only the part of the shift that moves the needle's
      // circle at the hole (a shift along the needle slides through the hole), as `lateral` reads it.
      if (!this.doorGat(at, q, frame)) continue;
      gaten++;
      const on0 = nearestOnCircle(at, q.c, R, frame);
      const on1 = nearestOnCircle(at, moved, R, frame);
      const d: Vec3 = [on1[0] - on0[0], on1[1] - on0[1], on1[2] - on0[2]];
      const dn = Math.hypot(d[0], d[1], d[2]);
      if (dn > 0) probes.push({ idx, at, d, dn });
    }
    // The holes are read together, as the physics loads them together (the pad couples them): each hole's load for that
    // shift, and the part of it along u, is the tissue's spring in the direction of the difference.
    const k = this.kussen;
    const groups = probes.map((pr) => {
      const g = `peil${pr.idx}`;
      const roles = [`${g}x`, `${g}y`, `${g}z`] as const;
      if (k) roles.forEach((role, comp) => k.couple(g, { role, comp: comp as 0 | 1 | 2, deep: true, x: pr.at[0], z: pr.at[2], target: pr.d[comp] as number, oneSided: false }));
      return { g, roles };
    });
    let kw = 0;
    probes.forEach((pr, i) => {
      const { g, roles } = groups[i] as (typeof groups)[number];
      const e = k && this.readHere(pr.at[0], pr.at[2]) ? k.holeEquivalent(g, roles, pr.at[0], pr.at[2]) : pr.dn;
      kw += (this.p.lateralK * e * dot(pr.d, u)) / (pr.dn * PEIL_MM);
    });
    if (k) for (const { g } of groups) k.clear(g);
    return { kw: Math.max(0, kw), gaten };
  }

  /** Round 10.2: whether the needle at pose `q` passes through the hole at `at` (as `through`, at another pose). */
  private doorGat(at: Vec3, q: NeedlePose, frame: NeedleFrame): boolean {
    const { v, w } = inFrame(at, q.c, frame);
    const behind = (((q.theta - deg(Math.atan2(v, w))) % 360) + 360) % 360;
    return behind <= this.p.needleArc;
  }

  /** Round 10.2: after the physics of a step: a slip out of the forceps, and a fall. */
  private naStap() {
    const spec = this.opts.forceps;
    if (!spec || !this.naaldPakbaar()) return;
    // Tegenlezing T1: what the holes carry in the double grip is what the physics put on them in this step.
    if (this.dubbel) {
      let sum = 0;
      for (const load of this.holeLoad.values()) sum += load;
      this.dubbel.weefsel = sum;
    }
    // The slips themselves are found beforehand (`stapMetGrens`); this one is for a load that reading did not foresee.
    if (this.pincetNaald && !this.grip && this.inTissue) {
      // L14: the forceps alone holds the needle in the tissue; the resistance at the needle above the hold force makes it slip.
      const res = this.force.needle;
      if (res > spec.needleHold) this.naaldGlipt(res, this.within(crossAt(this.weerstandPrev, 0, res, spec.needleHold)), 'weerstand');
      else this.weerstandPrev = res;
    } else this.weerstandPrev = 0;
    this.valCheck();
  }

  /** Round 10.1: the forceps in the debrief, for information only (not in the count of faults). Empty without a forceps. */
  forcepsMetrics(): Metric[] {
    if (!this.opts.forceps) return [];
    return [
      { id: 'pincet_weg', label: 'Weglengte van de pincetpunt', value: this.forcepsPath, unit: 'mm', target: 'ter informatie' },
      { id: 'pincet_gesloten', label: 'Keren dat het pincet sloot', value: this.forcepsClosures, unit: 'n', target: 'ter informatie' },
      { id: 'pincet_druk', label: 'Grootste druk van het pincet op het weefsel (modelwaarde, per beeld bijgehouden)', value: this.forcepsPeak, unit: 'N', digits: 2, target: 'ter informatie', note: voorWeefsel('de kracht van het kussen bij de indrukking van de diepste punt; telt niet mee in de belasting door de naald', this.weefselBlok()) },
      ...this.teHardMetrics(),
      ...this.greepMetrics(),
      ...this.opvangMetrics(),
    ];
  }

  /** Round 10.3 (L22): pressing too hard in the debrief: a fault, except in the prosthesis, which says so. Only in T1. */
  teHardMetrics(): Metric[] {
    const spec = this.opts.forceps;
    if (!spec || !this.druk) return [];
    const telt = teHardTelt(this.opts.weefsel);
    const note = telt ? `meer dan ${nl(spec.pressLimit, 1)} N, een modelgrens zonder bron; telt als fout, één per keer` : 'in de prothese telt te hard drukken niet als fout: de grens van de andere weefsels is daar al bijna een aanraking';
    return [{ id: 'pincet_te_hard', label: 'Keren dat het pincet te hard op het weefsel drukte', value: telt ? this.teHard : null, unit: 'n', target: telt ? '0' : 'telt hier niet', note }];
  }

  /**
   * Round 10.2 (L16): catching and handing over in the debrief, per stitch and over the attempt, from the bookkeeping the
   * panel shows (written in the step in which it happens). Empty where the forceps cannot grasp the needle.
   */
  opvangMetrics(): Metric[] {
    const spec = this.opts.forceps;
    if (!spec || !this.naaldPakbaar()) return [];
    const info = 'ter informatie';
    const grens = `houdkracht ${nl(spec.needleHold, 1)} N, een modelgrens zonder bron`;
    const steek = (o: OpvangSteek, i: number) => {
      const delen = [
        o.opgevangen ? `opgevangen ${nl(o.waar as number, 1)} mm achter de punt` : 'niet opgevangen',
        `dubbele greep ${nl(o.dubbelTijd, 2)} s`,
        `grootste kracht tussen de instrumenten ${nl(o.kracht, 2)} N`,
        `gevallen ${o.gevallen}`,
        `geglipt ${o.geglipt}`,
        o.overgeslagen ? 'overgeven overgeslagen (de simulatie laadde)' : o.overgegeven ? `overgegeven ${o.overgegeven}×` : 'niet overgegeven',
      ];
      return `steek ${i + 1}: ${delen.join(', ')}`;
    };
    return [
      { id: 'opvang_per_steek', label: 'Opvangen en overgeven per steek', value: null, unit: '–', target: info, note: this.opvang.length ? this.opvang.map(steek).join(' · ') : 'nog geen steek af' },
      { id: 'opvang_opgevangen', label: 'Keren dat het pincet de naald pakte', value: this.opgevangen, unit: 'n', target: info },
      { id: 'opvang_overgegeven', label: 'Keren overgegeven (uit het pincet geladen)', value: this.overgegeven, unit: 'n', target: info },
      { id: 'opvang_overgeslagen', label: 'Steken klaar met de naald nog in het pincet (de simulatie laadde)', value: this.overgeslagen, unit: 'n', target: '0', note: 'het overgeven is overgeslagen: de simulatie laadde de nieuwe naald zoals je laatst laadde' },
      { id: 'opvang_gevallen', label: 'Keren dat de naald viel', value: this.gevallen, unit: 'n', target: '0', note: 'telt als fout; de simulatie gaf hem terug in de naaldvoerder' },
      { id: 'opvang_geglipt', label: 'Keren dat de naald uit het pincet glipte', value: this.naaldGeglipt, unit: 'n', target: info, note: grens },
      { id: 'opvang_dubbel_tijd', label: 'Tijd met de naald in naaldvoerder en pincet tegelijk', value: this.dubbelTijd, unit: 's', digits: 2, target: info },
      { id: 'opvang_dubbel_kracht', label: 'Grootste kracht tussen de instrumenten bij de dubbele greep (modelwaarde, per rekenstap bijgehouden)', value: this.tussenPiek, unit: 'N', digits: 2, target: `onder de ${grens}`, note: 'alleen een verschil in plaats tussen de handen telt, niet in draaiing (A347); handstijfheden en houdkracht zijn modelwaarden (placeholder)' },
      { id: 'opvang_spatie', label: 'Keren de spatie gebruikt (de simulatie draait de naald eruit en haalt door)', value: this.spaties, unit: 'n', target: info },
    ];
  }

  /** Round 11.2a: the grasps in the debrief, for information only (P9; decision 3: slipping is no fault). Empty without a wound. */
  greepMetrics(): Metric[] {
    const w = this.wond;
    if (!w) return [];
    const info = 'ter informatie';
    const last = this.randInsteken[this.randInsteken.length - 1] ?? null;
    return [
      { id: 'pincet_grepen', label: 'Keren dat het pincet een wondrand vastpakte', value: this.grepen, unit: 'n', target: info },
      { id: 'pincet_geglipt', label: 'Keren dat de rand uit het pincet glipte (modelgrens bereikt)', value: this.geglipt, unit: 'n', target: `${info}; telt niet als fout zolang er geen bron voor de grens is` },
      { id: 'pincet_niet_beoordeeld', label: 'Happen vanuit een vastgehouden rand die het model niet kon beoordelen', value: this.nietBeoordeeld, unit: 'n', target: `${info}; geen steek en geen fout`, note: `de naald kwam verder dan de helft van de streefhap (${nl(overkantBereik(this.p), 1)} mm) van het getekende uitsteekgat uit; of ze de andere rand vatte, kan het model niet zeggen. Laat de rand zakken of los vóór je prikt om beide randen in één steek te vatten` },
      { id: 'pincet_greep_hoek', label: 'Grootste eversiehoek bij het pincet (modelwaarde, per rekenstap bijgehouden)', value: this.grepen ? this.greepPiek.hoek : null, unit: '°', target: info, note: 'hoe ver het vastgehouden vlakje sinds het sluiten uit het vlak is gekanteld, naar buiten positief; niet de hoek van het weefsel bij de insteek' },
      { id: 'pincet_greep_binnen', label: 'Grootste kanteling naar binnen bij het pincet (modelwaarde, per rekenstap bijgehouden)', value: this.grepen ? this.greepPiek.binnen : null, unit: '°', target: info, note: 'hoe ver het vastgehouden vlakje sinds het sluiten naar de wond toe is gekanteld (inversie); het paneel toont dat als een negatieve eversiehoek' },
      { id: 'pincet_greep_til', label: 'Grootste til van de vastgehouden rand (modelwaarde)', value: this.grepen ? this.greepPiek.til : null, unit: 'mm', target: info },
      { id: 'pincet_greep_kracht', label: 'Grootste kracht van de greep (modelwaarde)', value: this.grepen ? this.greepPiek.kracht : null, unit: 'N', digits: 2, target: `${info}; bij ${nl(w.p.holdForce, 1)} N glipt de rand (houdkracht, modelgrens zonder bron)` },
      { id: 'pincet_insteek_oppervlak', label: 'Kanteling van het oppervlak bij de insteek in een vastgehouden rand, op het moment van prikken (modelwaarde, laatste steek)', value: last ? last.oppervlak : null, unit: '°', target: info, note: 'hoe schuin het weefsel lag waar de naald prikte, gemeten tegen het horizontale vlak; niet de hoek van het pincet. De naald prikt loodrecht als ze even ver is meegedraaid' },
      { id: 'pincet_insteek_hoek', label: 'Eversiehoek bij het pincet op het moment van die insteek (modelwaarde)', value: last ? last.pincet : null, unit: '°', target: info, note: 'hoe ver het pincet het vastgehouden vlakje had gekanteld; niet de hoek van het oppervlak bij de insteek, die verderop van de greep anders is' },
      { id: 'pincet_wond', label: 'Model van de wond en de greep', value: null, unit: '–', target: info, note: voorWeefsel(wondNote(w.p), this.weefselBlok()) },
    ];
  }

  /** The needle's pose now. */
  pose(): NeedlePose {
    return { c: [this.c[0], this.c[1], this.c[2]], theta: this.theta, yaw: this.yaw, roll: this.roll };
  }

  private geom(): NeedleGeom {
    return { r: this.p.needleRadius, arc: this.p.needleArc };
  }

  /** Length of the needle along its curve (mm). */
  needleLength(): number {
    return this.opts.needle ? this.opts.needle.length : rad(this.p.needleArc) * this.p.needleRadius;
  }

  /** Record a load on the tissue in the maximum of its source (round 10.0), where the load arises. */
  private note(source: LoadSource, f: number) {
    if (source === 'draad' && this.exitIdx >= 0) this.notePiek(this.exitIdx, f, this.p.cutThroughForce, 'draad');
    if (f > this.loadPeaks[source]) this.loadPeaks[source] = f;
  }

  /** Round 11.3: hole `idx` carried `load` against `limit`; a hole whose polyline grew since it was last read starts again. */
  private notePiek(idx: number, load: number, limit: number, bron: Bron) {
    const hole = this.holes[idx];
    if (!hole) return;
    if ((this.piekLen[idx] ?? 1) !== hole.length) {
      this.piek[idx] = 0;
      this.piekBron.naald[idx] = 0;
      this.piekBron.draad[idx] = 0;
    }
    this.piekLen[idx] = hole.length;
    const u = Math.min(1, load / limit);
    if (u > (this.piekBron[bron][idx] ?? 0)) this.piekBron[bron][idx] = u;
    if (u > (this.piek[idx] ?? 0)) {
      this.piek[idx] = u;
      this.piekGrens[idx] = limit;
    }
  }

  /** Round 11.3: per hole the largest lateral load since it was made or last tore, as a part of its limit (0 to 1). */
  get gatPiek(): number[] {
    return this.holes.map((h, i) => ((this.piekLen[i] ?? 1) === h.length ? (this.piek[i] ?? 0) : 0));
  }

  /** Round 11.3: per hole whether the thread of a completed stitch lies in it. */
  get gatDraad(): boolean[] {
    return this.holes.map((_, i) => this.draadIn[i] === true);
  }

  /**
   * Round 11.3: the pressure test of the holes of this attempt (lek.ts), from the pad's stiffness, the lateral stiffness
   * and tear force of the holes and the thickness of the thread. It only reads: the attempt does not change.
   */
  drukproef(): Drukproef {
    const piek = this.gatPiek;
    const draad = this.gatDraad;
    const suture = this.opts.needle ? this.opts.needle.suture : 0;
    const busy = this.phase !== 'vrij';
    const gaten: Gat[] = this.holes.map((h, i) => ({
      w: this.holeD[i] ?? 0,
      spleet: h.slice(1).reduce((a, q, k) => a + dist(h[k] as Vec3, q), 0),
      piek: piek[i] ?? 0,
      grens: (piek[i] ?? 0) > 0 ? this.piekGrens[i] : undefined,
      bronnen: (this.piekLen[i] ?? 1) === h.length ? [{ piek: this.piekBron.naald[i] ?? 0, grens: this.p.tearForce }, { piek: this.piekBron.draad[i] ?? 0, grens: this.p.cutThroughForce }] : [],
      draad: draad[i] ? suture : 0,
      zonder: draad[i] ? null : busy && (i === this.entryIdx || i === this.exitIdx) ? 'naald_in' : (this.zonderDraad[i] ?? 'teruggetrokken'),
      // Review R11.3 (B2): a thread of a completed stitch lies in it, so the stitch was judged; an earlier bite the model could not judge stays counted apart.
      nietBeoordeeld: this.gatNietBeoordeeld[i] === true && !draad[i],
    }));
    return drukproef(gaten, { young: this.kp.young, nu: this.kp.poisson, lateralK: this.p.lateralK, tearForce: this.p.tearForce, kanaal: this.p.thickness }, this.lp, this.opts.weefsel?.naam === 'prothese' ? 'prothese' : undefined);
  }

  /** How deep the jaws would press into the tissue at a pose (mm; negative: above it). */
  private jawDepth(pose: NeedlePose): number {
    const g = this.grip as Grip;
    // While the needle is free the holder comes from the side where it rises towards the hand; in the tissue that side
    // stays. `checkJaws` takes the side in the same way, also in the frame in which the tip punctures (review R10.0, B1).
    const grip: Grip = this.inTissue ? g : { at: g.at, angle: g.angle };
    return -jawLowest(pose, this.geom(), grip, this.opts.holder as HolderSpec, this.hoogteVan).y;
  }

  /**
   * Round 10.0: the jaws stop at their limit. If the pose that is asked would take them deeper, the needle goes as far
   * along the way from where it is as the jaws allow (found by halving, a fixed number of times, so that a replay gives
   * the same) and no further. Returns the pose to use, or null if the asked pose is allowed.
   */
  private stopAtJaws(to: NeedlePose, from: NeedlePose = this.pose()): NeedlePose | null {
    const limit = (this.opts.holder as HolderSpec).contact;
    const mix = (f: number): NeedlePose => mixPose(from, to, f);
    // The hand goes from where the needle is to the pose that is asked; the jaws stop at the first place on that way
    // where they would go deeper than the limit, also if the asked pose itself lies beyond the tissue again.
    const m = pathSteps(from, to);
    let lo = 0;
    let hi = -1;
    for (let i = 1; i <= m; i++) {
      if (this.jawDepth(mix(i / m)) > limit) {
        hi = i / m;
        break;
      }
      lo = i / m;
    }
    if (hi < 0) return null;
    const d0 = this.jawDepth(from);
    // Already beyond the limit (a grasp or a fresh needle put the jaws there): moving out is followed.
    if (d0 > limit && this.jawDepth(to) < d0) return null;
    this.jawStop = true;
    this.stopped++;
    if (d0 >= limit) return from;
    for (let i = 0; i < JAW_STOP_STEPS; i++) {
      const mid = (lo + hi) / 2;
      if (this.jawDepth(mix(mid)) <= limit) lo = mid;
      else hi = mid;
    }
    return mix(lo);
  }

  /**
   * Review R10.0 (B1): the first pose of the hand. Nothing says where the hand came from, so there is no way to follow:
   * if this pose has the jaws deeper than the limit, the needle is put straight above it with the jaws on the limit
   * (the depth of the jaws follows the height of the needle one to one). Returns the pose to use, or null.
   */
  private liftToJaws(to: NeedlePose): NeedlePose | null {
    const over = this.jawDepth(to) - (this.opts.holder as HolderSpec).contact;
    if (over <= 0) return null;
    this.jawStop = true;
    this.stopped++;
    return { c: [to.c[0], to.c[1] + over, to.c[2]], theta: to.theta, yaw: to.yaw, roll: to.roll };
  }

  /**
   * Round 9: the jaws of the needle holder must stay out of the tissue. Where they reach it they press it in (with the
   * force of the pad). Round 10.0: they stop at the limit (`stopAtJaws`); reaching it is one fault per episode. While the
   * needle is free, the holder comes from the side where it rises towards the hand; in the tissue that side stays.
   */
  private checkJaws() {
    const h = this.opts.holder;
    if (!h || !this.grip) {
      this.jawsDown = false;
      return;
    }
    // Review R10.0 (B1): a needle that was free when this frame began has the side of the pose it has now, also if the tip
    // punctured in this frame: that is the side the limit was checked with (`stopAtJaws`), and it stays from here on.
    if (!this.inTissue || this.freeAtStart) this.grip.side = risingSide(this.pose(), this.geom(), this.grip);
    const low = jawLowest(this.pose(), this.geom(), this.grip, h, this.hoogteVan);
    if (low.y >= 0) {
      this.jawsDown = false;
      return;
    }
    const depth = -low.y;
    const at = this.hoogte(low.at).at;
    this.deform.jaws = { p: [at[0], 0, at[2]], depth };
    this.pressed('kaken', [at[0], 0, at[2]], depth);
    const f = indentForce(this.p, depth);
    this.note('kaken', f);
    if (f > this.force.tissue) this.force = { tissue: f, needle: this.force.needle + f, kind: 'kaken' };
    const down = this.jawStop || depth > h.contact;
    if (down && !this.jawsDown) {
      this.jawFaults++;
      this.log('naaldvoerder', `De naaldvoerder drukt in het weefsel en kan niet verder (${nl(depth, 1)} mm, grens ${nl(h.contact, 1)} mm): de kaken kunnen er niet doorheen. Laat los (G) en pak de naald verder naar achteren of, als de punt eruit is, tussen de uitsteek en de punt.`);
    }
    // A new episode starts only after the jaws have come clearly back from the limit.
    if (down) this.jawsDown = true;
    else if (depth < REARM_FRACTION * h.contact) this.jawsDown = false;
  }

  /** Round 9: how far the forearm's axis (through the needle's centre, along the holder) tilts and shifts in the tissue. */
  private trackArm() {
    if (!this.opts.holder || !this.grip || !this.inTissue) {
      this.lastArm = null;
      return;
    }
    const ax = armAxis(this.pose(), this.geom(), this.grip);
    const last = this.lastArm;
    if (last) {
      this.armTilt += deg(Math.acos(Math.max(-1, Math.min(1, dot(ax.u, last.u)))));
      const d: Vec3 = [ax.c[0] - last.c[0], ax.c[1] - last.c[1], ax.c[2] - last.c[2]];
      const along = dot(d, ax.u);
      this.armShift += Math.hypot(d[0] - along * ax.u[0], d[1] - along * ax.u[1], d[2] - along * ax.u[2]);
    }
    this.lastArm = ax;
  }

  /**
   * Round 9: let go of the needle. Only in the tissue (elsewhere it would fall); it stays where it is. A needle that was
   * pushed off its own curve springs back onto its track (the check of the load from the procedure card: a needle that
   * moves after letting go was not loaded the way it wanted to go).
   */
  release(): boolean {
    if (this.done || !this.opts.holder) return false;
    this.input.push({ k: 'release' });
    if (!this.grip) return false;
    // Round 10.2 (L11): with the needle in the forceps the needle holder lets go anywhere; the forceps holds it from here.
    if (this.pincetNaald && this.forceps) {
      this.grip = null;
      this.releases++;
      this.lastArm = null;
      this.jawsDown = false;
      this.dubbel = null;
      this.telDubbel(this.t);
      this.dubbelTot = null;
      this.wielRest = 0;
      this.weerstandPrev = 0;
      // Where the forceps holds it now, and the needle as it is (the double grip may have shifted it): no jump.
      const achter = rad(this.achterGraden()) * this.p.needleRadius;
      this.pincetNaald = { local: poseNaarMateriaal(pincetStelsel(this.forceps), this.pose()), slide: 0, achterPunt: achter, nul: null };
      this.log('naaldvoerder', 'Naaldvoerder los; het pincet houdt de naald. Het wiel draait hem langs zijn boog; G laadt hem weer in de naaldvoerder op de gekozen plek en hoek.');
      return true;
    }
    if (!this.inTissue) {
      this.log('naaldvoerder', 'Loslaten kan alleen als de naald in het weefsel zit; daarbuiten zou hij vallen. Laden kan wel: kies plek en hoek.');
      return false;
    }
    this.grip = null;
    this.releases++;
    this.lastArm = null;
    this.jawsDown = false;
    this.log('naaldvoerder', 'Naald losgelaten; hij blijft in het weefsel staan. Kies waar je hem opnieuw pakt (Z en X) en pak met G.');
    this.relax();
    const reach = this.reach();
    if (reach === 'in_weefsel') this.log('naaldvoerder', 'Er is geen deel van de naald meer vrij om te pakken: hij zit helemaal in het weefsel. Spatie haalt hem eruit; de hap telt dan niet.');
    else if (reach === 'niet_te_pakken') this.log('naaldvoerder', `Er steekt nog ${nl(this.freeLength(), 1)} mm van de naald uit het weefsel, maar met deze bek en deze laadhoek is hij daar niet te pakken. Spatie haalt hem eruit; de hap telt dan niet.`);
    return true;
  }

  /** The lowest point of the needle at a pose (mm above the surface; negative: below it). */
  private lowestAt(pose: NeedlePose): number {
    const r = this.p.needleRadius;
    const arc = this.p.needleArc;
    const f = needleFrame(pose.yaw, pose.roll);
    let low = Math.min(needlePoint(pose.c, r, pose.theta, f)[1], needlePoint(pose.c, r, pose.theta - arc, f)[1]);
    // The height along the needle is c_y + R·sin φ·e2_y: its lowest point lies at φ = 270° (or 90° if the plane hangs over).
    const e2y = f.e2[1];
    const nadir = e2y >= 0 ? 270 : 90;
    const behind = (((pose.theta - nadir) % 360) + 360) % 360;
    if (behind <= arc) low = Math.min(low, pose.c[1] - r * Math.abs(e2y));
    return low;
  }

  /** Round 10.0: the highest point of the needle (mm above the surface; not above 0: nothing sticks out). */
  private topHeight(): number {
    let top = Math.max(this.tip()[1], this.swage()[1]);
    // The height along the needle is c_y + R·sin φ·e2_y: its highest point lies at φ = 90° (or 270° if the plane hangs over).
    const e2y = this.frame.e2[1];
    const apex = e2y >= 0 ? 90 : 270;
    const behind = (((this.theta - apex) % 360) + 360) % 360;
    if (behind <= this.p.needleArc) top = Math.max(top, this.c[1] + this.p.needleRadius * Math.abs(e2y));
    return top;
  }

  /** Round 10.0: length of needle out of the tissue (mm), along its curve. */
  freeLength(): number {
    return this.inStelsel(() => {
      if (!this.actief && this.topHeight() <= 0) return 0;
      const p = this.p;
      let n = 0;
      for (let i = 0; i < FREE_SAMPLES; i++) if (this.hoogte(needlePoint(this.c, p.needleRadius, this.theta - (p.needleArc * (i + 0.5)) / FREE_SAMPLES, this.frame)).y > 0) n++;
      return (n / FREE_SAMPLES) * rad(p.needleArc) * p.needleRadius;
    });
  }

  /**
   * Round 10.0: what the needle holder can do with the needle now: grasp it; nothing, although a part is out of the
   * tissue (too short for these jaws at this load angle); or nothing because the needle is wholly in the tissue.
   */
  reach(): Reach {
    return this.inStelsel(() => {
      if (this.graspable()) return 'te_pakken';
      const out = this.actief ? this.freeLength() > 0 : this.topHeight() > 0;
      return out ? 'niet_te_pakken' : 'in_weefsel';
    });
  }

  /** Round 9: some place on the needle where the needle holder could grasp it now. */
  private graspable(): boolean {
    const h = this.opts.holder;
    if (!h) return false;
    return bestGrasp(this.pose(), this.geom(), this.gripPref?.angle ?? h.grip.angle, h, this.needleLength(), 0, 1, this.hoogteVan) !== null;
  }

  /**
   * Round 9: grasp the needle at `at` (fraction of the arc from the swage to the tip) with the jaws at `angle`. In the
   * air this loads the needle (and becomes the load for the next needles); in the tissue only after letting go, and only
   * where the needle is free: not on the point, not past the swage, not where it is in the tissue.
   */
  grasp(at: number, angle: number): boolean {
    const h = this.opts.holder;
    if (this.done || !h) return false;
    this.input.push({ k: 'grip', at, angle });
    if (this.grip && this.inTissue) {
      this.log('naaldvoerder', 'De naald zit in het weefsel en in de naaldvoerder: laat eerst los (G) om hem elders te pakken.');
      return false;
    }
    const check = this.inStelsel(() => graspCheck(this.pose(), this.geom(), { at, angle }, h, this.needleLength(), this.hoogteVan));
    if (!check.ok) {
      this.log('naaldvoerder', `Daar kan de naaldvoerder de naald niet pakken: ${check.reason}.`);
      return false;
    }
    const again = this.grip === null;
    this.grip = { at, angle, side: check.side };
    this.lastArm = null;
    this.jawsDown = false;
    // Round 10.2 (L11): from the forceps. Out of the tissue this is loading (and the load for the next needles): a hand-over.
    if (again && this.pincetNaald) {
      // Review R10.2 (B3): the difference is zero now, not at the first step after the hands have moved on.
      this.pincetNaald.nul = this.forceps ? this.rauwVerschil(this.forceps, this.pose()) : null;
      this.dubbelTot = this.t;
      this.wielRest = 0;
      if (!this.inTissue) {
        this.gripPref = { at, angle };
        this.overgegeven++;
        this.opvangNu.overgegeven++;
        this.log('naaldvoerder', `Naald uit het pincet geladen op ${nl(100 * at, 0)} % van de draad naar de punt, ${nl(angle, 0)}°${Math.abs(angle - 90) < 0.5 ? ' (loodrecht)' : ''}. Open het pincet (C) om hem over te geven.`);
        return true;
      }
    }
    if (again) {
      this.regrasps++;
      this.log('naaldvoerder', `Naald opnieuw gepakt op ${nl(100 * at, 0)} % van de draad naar de punt, ${nl(angle, 0)}°.`);
    } else {
      this.gripPref = { at, angle };
      this.log('naaldvoerder', `Naald geladen op ${nl(100 * at, 0)} % van de draad naar de punt, ${nl(angle, 0)}°${Math.abs(angle - 90) < 0.5 ? ' (loodrecht)' : ''}.`);
    }
    return true;
  }

  /** The offsets of the holes the needle passes through, from each hole to the needle circle. */
  private holeOffsets(): Vec3[] {
    const s = this.current;
    if (!s) return [];
    const out: Vec3[] = [];
    for (const idx of s.exit ? [this.entryIdx, this.exitIdx] : [this.entryIdx]) {
      const hole = this.holes[idx];
      if (!hole) continue;
      const { q } = nearestOnSlit(hole, this.c, this.p.needleRadius, this.frame);
      if (!this.through(q)) continue;
      const on = nearestOnCircle(q, this.c, this.p.needleRadius, this.frame);
      out.push([on[0] - q[0], on[1] - q[1], on[2] - q[2]]);
    }
    return out;
  }

  /** Move a let-go needle (translation only) until its circle passes through its holes again. */
  private relax() {
    // Round 11.2b (tegenlezing T3): in a held edge the holes are in its rest coordinates and the needle in the world; the
    // needle stays in its frame where it is (the next step takes its pose there).
    if (this.rand) return;
    const from: Vec3 = [...this.c];
    for (let i = 0; i < RELAX_ROUNDS; i++) {
      const offs = this.holeOffsets();
      if (!offs.length) break;
      const m: Vec3 = [0, 0, 0];
      for (const o of offs) for (let k = 0; k < 3; k++) m[k] = (m[k] as number) + (o[k] as number) / offs.length;
      this.c = [this.c[0] - m[0], this.c[1] - m[1], this.c[2] - m[2]];
    }
    const d = dist(from, this.c);
    if (d <= RELAX_SHOWN) {
      this.c = from;
      return;
    }
    this.moved++;
    this.lastTip = this.tip();
    this.lastY = this.lastTip[1];
    this.lastPose = this.pose();
this.log('naaldvoerder', `Na het loslaten schiet de naald ${nl(d, 1)} mm terug naar zijn eigen spoor: hij was uit zijn boog geduwd, door schuiven, zijwaarts trekken of een scheve greep.`);
  }

  /** Remember this frame's pose (after any fresh needle the simulation placed). */
  private remember() {
    const tip = this.tip();
    this.lastTip = tip;
    this.lastY = tip[1];
    this.lastTheta = this.theta;
    this.lastPose = this.pose();
  }

  /**
   * Review R11.1 (B3): where and when within this step the tip first came down to the touch height of T0, or null if it
   * did not. The way of the tip is that of the hand: from the pose of the last step by the ends of the frames since then
   * to the pose of this step (tegenlezing T1: a hand that goes down and then sideways within one step touches where it
   * came down, and a tick down and up again is a touch). On each straight part the first moment is found like the
   * crossing of the surface (`tipCrossing`). A tip that was already that low when the step began touches at its start.
   */
  private touchAt(tip: Vec3): { at: Vec3; t: number } | null {
    if (this.kp.interpolate === false) return tip[1] <= TOUCH_MM ? { at: tip, t: this.t } : null;
    if (this.lastY <= TOUCH_MM) return { at: this.lastTip ?? tip, t: this.stepStart };
    const way = this.needleWay();
    for (let k = 1; k < way.length; k++) {
      const from = way[k - 1] as { t: number; pose: NeedlePose };
      const to = way[k] as { t: number; pose: NeedlePose };
      const low = (f: number) => this.tipOn(from.pose, to.pose, f)[1] <= TOUCH_MM;
      const m = pathSteps(from.pose, to.pose);
      let lo = 0;
      let hi = -1;
      for (let i = 1; i <= m; i++) {
        if (low(i / m)) {
          hi = i / m;
          break;
        }
        lo = i / m;
      }
      if (hi < 0) continue;
      for (let i = 0; i < JAW_STOP_STEPS; i++) {
        const mid = (lo + hi) / 2;
        if (low(mid)) hi = mid;
        else lo = mid;
      }
      return { at: this.tipOn(from.pose, to.pose, hi), t: from.t + (to.t - from.t) * hi };
    }
    return null;
  }

  /**
   * The way of the needle over the step being played, while it follows the hand freely: the recorded poses of the hand
   * since the last step, then the needle now. If the needle was not where the hand was at the last step (the tissue or
   * the jaws held it), only the straight way from its own last pose is known.
   */
  /**
   * Review R11.1 (second tegenlezing): the way the needle went in the step just taken, for whoever judges after the step
   * (the risk structures of the annulus): from its pose before the step by the poses of the hand at the frame ends inside
   * the step to its pose now, each with its moment. Only when the needle was with the hand at both ends; otherwise (the
   * holder stopped it, it was let go, the simulation placed it) the straight way from before to now.
   */
  private pathOf(before: NeedlePose, hand: NeedlePose, t: number): { t: number; pose: NeedlePose }[] {
    const now = this.pose();
    const same = (a: NeedlePose, b: NeedlePose) => Math.abs(a.c[0] - b.c[0]) + Math.abs(a.c[1] - b.c[1]) + Math.abs(a.c[2] - b.c[2])
      + Math.abs(a.theta - b.theta) + Math.abs(a.yaw - b.yaw) + Math.abs(a.roll - b.roll) < POSE_EPS;
    const first = this.trail[0];
    if (first && this.trail.length > 1 && same(first.pose, before) && same(hand, now)) return [...this.trail, { t, pose: now }];
    return [{ t: this.stepStart, pose: before }, { t, pose: now }];
  }

  private needleWay(): { t: number; pose: NeedlePose }[] {
    const now = { t: this.t, pose: this.pose() };
    const first = this.trail[0];
    const last = this.lastPose;
    const same = !!first && Math.abs(first.pose.c[0] - last.c[0]) + Math.abs(first.pose.c[1] - last.c[1]) + Math.abs(first.pose.c[2] - last.c[2])
      + Math.abs(first.pose.theta - last.theta) + Math.abs(first.pose.yaw - last.yaw) + Math.abs(first.pose.roll - last.roll) < POSE_EPS;
    if (same && this.trail.length > 1) return [...this.trail, now];
    return [{ t: this.stepStart, pose: last }, now];
  }

  /** The tip at fraction f of the way from one pose to the next. */
  private tipOn(from: NeedlePose, to: NeedlePose, f: number): Vec3 {
    const q = mixPose(from, to, f);
    return needlePoint(q.c, this.p.needleRadius, q.theta, needleFrame(q.yaw, q.roll));
  }

  private updateT0(tip: Vec3) {
    const target = this.targets[this.targetIdx];
    if (!target) return;
    const p = this.p;
    // Review R11.1 (B3): the touch comes first in time (the tip reaches the touch height before it presses), and is judged
    // where and when it happened within the step, not where the step ended. The task ends after the rest of this step:
    // a prick in the same motion as the last touch still counts.
    let last = false;
    const g = this.touching ? null : this.touchAt(tip);
    if (g) {
      this.touching = true;
      const e = Math.hypot(g.at[0] - target[0], g.at[2] - target[2]);
      if (e <= p.tolerance) {
        this.hits.push({ t: g.t, error: e });
        this.log('doel', `Doel ${this.targetIdx + 1} geraakt (${nl(e, 1)} mm van het midden).`, g.t);
        this.targetIdx++;
        last = this.targetIdx >= this.targets.length;
      } else {
        this.misses++;
        this.log('mis', `Naast het doel (${nl(e, 1)} mm).`, g.t);
      }
    }
    // Up again at the end of the step (also after a tick within it): the next touch is a new one.
    if (tip[1] > 1) this.touching = false;
    if (tip[1] < 0) {
      if (!this.pricked) {
        // Touching may indent the pad; pressing on until the tip punctures is a prick (T0 asks only to touch).
        const t = needleTangent(this.theta, this.frame);
        const angle = surfaceAngle(t);
        const at: Vec3 = [tip[0], 0, tip[2]];
        // Round 11.1 (N13): pressed in from above in this step, the press began where the tip crossed the surface.
        if (this.lastY >= 0) {
          this.tipPrev = 0;
          this.tipFrom = this.lastY / (this.lastY - tip[1]);
        }
        const f = indentForce(p, this.pressed('tip', at, -tip[1]));
        const thr = punctureThreshold(p, angle);
        if (t[1] < 0 && angle >= p.skidAngle && f >= thr) {
          // The pad gives way the moment the force reaches the threshold, within this step: that is what is shown.
          const a = this.cross(this.tipPrev, this.tipFrom, f, thr);
          this.kussen?.clear('tip');
          this.note('punt', thr);
          this.force = { tissue: thr, needle: thr, kind: 'indrukken' };
          this.pricked = true;
          this.pricks++;
          // Review R11.1 (B3): the hole is where the tip was at that moment, not where the step ended.
          const q = a < 1 ? this.tipOn(this.lastPose, this.pose(), a) : tip;
          this.addHole([q[0], 0, q[2]]);
          this.log('prik', `Naaldpunt door het oppervlak geprikt na ${nl(indentFor(p, thr) * this.tipRatio, 1)} mm indrukken (${nl(thr, 2)} N); T0 vraagt alleen aanraken.`, this.within(a));
        } else {
          this.note('punt', f);
          this.force = { tissue: f, needle: f, kind: 'indrukken' };
          this.deform.tent = { p: at, depth: -tip[1] };
          this.tipPrev = f;
          this.tipFrom = 0;
        }
      } else this.force = { tissue: 0, needle: p.cuttingForce, kind: 'snijden' };
    } else this.pricked = false;
    if (last) this.end();
  }

  private updateT1(tip: Vec3, dt: number) {
    const t = needleTangent(this.theta, this.frame);
    const angle = surfaceAngle(t);
    switch (this.phase) {
      case 'vrij': {
        if (!(tip[1] < 0 && this.lastY >= 0)) break;
        const at = this.tipCrossing(true).at;
        const hole = this.holeNear(at);
        if (hole) {
          this.reenter(hole.at, hole.idx);
          break;
        }
        this.press = { p: at, skid: false, angle };
        this.phase = 'indrukken';
        this.tipPrev = 0;
        this.tipFrom = this.tipCrossing(true).f;
        this.indent(tip, t, angle);
        break;
      }
      case 'indrukken':
        this.indent(tip, t, angle);
        break;
      case 'in':
        this.inTissueStep(tip);
        break;
      case 'uittenten':
        this.lift(tip, t, angle);
        break;
      case 'uitdraaien':
        this.outStep(tip);
        break;
      case 'doorhalen':
        this.pullStep(dt);
        break;
    }
  }

  /**
   * Review R10.0 (B4): where the tip crossed the surface on its way from the pose of the last frame to this one (going
   * down, or coming up from below), and the pose the needle had there. The hand moves in a straight line between two
   * frames; the first crossing on that way is found by looking along it in short steps and then halving (a fixed number
   * of times, so that a replay gives the same). For a needle turned about a fixed centre this is where its own arc
   * crosses the surface; for a needle that is moved it is where the tip went through, whatever the frame rate. `cuts`
   * says whether the tip pointed up there and moved with its point leading (the only way it can make an exit).
   */
  private tipCrossing(down: boolean): TipCrossing {
    const from = this.lastPose;
    const to = this.pose();
    const r = this.p.needleRadius;
    const tipAt = (q: NeedlePose) => needlePoint(q.c, r, q.theta, needleFrame(q.yaw, q.roll));
    const beyond = (f: number) => (tipAt(mixPose(from, to, f))[1] < 0) === down;
    const m = pathSteps(from, to);
    let lo = 0;
    let hi = 1;
    for (let i = 1; i <= m; i++) {
      if (beyond(i / m)) {
        hi = i / m;
        break;
      }
      lo = i / m;
    }
    // Which way the tip moved in the short step in which it crossed: with its point leading, or not.
    const a = tipAt(mixPose(from, to, lo));
    const b = tipAt(mixPose(from, to, hi));
    for (let i = 0; i < JAW_STOP_STEPS; i++) {
      const mid = (lo + hi) / 2;
      if (beyond(mid)) hi = mid;
      else lo = mid;
    }
    const pose = mixPose(from, to, hi);
    const tip = tipAt(pose);
    const t = needleTangent(pose.theta, needleFrame(pose.yaw, pose.roll));
    return { at: [tip[0], 0, tip[2]], pose, cuts: t[1] > 0 && dot([b[0] - a[0], b[1] - a[1], b[2] - a[2]], t) > 0, f: hi };
  }

  /**
   * A hole of the current stitch as the needle holds it at a pose: the point of the hole (or slit) nearest to the needle
   * (`q`), where the needle has it (`on`, the nearest point of the needle circle), and how far the needle has dragged it
   * from its own place (`d`, the distance the lateral load is reckoned with).
   */
  private holeOnNeedle(idx: number, pose: NeedlePose): { q: Vec3; on: Vec3; d: number; frame: NeedleFrame } | null {
    const hole = this.holes[idx];
    if (!hole) return null;
    const frame = needleFrame(pose.yaw, pose.roll);
    const { q, d } = nearestOnSlit(hole, pose.c, this.p.needleRadius, frame);
    return { q, on: nearestOnCircle(q, pose.c, this.p.needleRadius, frame), d, frame };
  }

  /**
   * Review R10.0 (B5): the tip came up from below at `x`. Did it come up where the needle passes the surface on the side
   * of its entry hole? The needle circle crosses the surface twice; the tip is at the crossing nearest to the hole (or
   * the two crossings lie closer together than needle and opening overlap). This is not a measure of how near the hole's
   * own place is: the needle may have dragged the hole along, for which the tissue carries the lateral load.
   */
  private atEntrySide(x: TipCrossing): boolean {
    const h = this.holeOnNeedle(this.entryIdx, x.pose);
    return !!h && planar(x.at, this.surfaceOnCircle(h.q, x.pose.c, h.frame)) < this.capture(this.entryIdx);
  }

  /**
   * Review R10.0 (B5): the needle leaves the tissue by its entry hole, at a pose. The hole goes with the needle; the
   * lateral load of that moment is recorded like every load that is shown, and above the tear force the hole tears out to
   * where the needle left (`to`, by default where the needle passes the surface nearest to the hole).
   */
  private leaveByEntry(pose: NeedlePose, to?: Vec3, at = this.t) {
    const p = this.p;
    const when = this.hangt ? Math.max(at, this.hangSinds) : at;
    const s = this.current as Stitch;
    const { load: read, h } = this.holeLoadAt(this.entryIdx, pose);
    const dragged = h ? h.d : 0;
    const torn = !!h && read > p.tearForce;
    // Round 11.1 (N13): a hole that tears gives way at the tear force; that is what is shown.
    const load = Math.min(read, p.tearForce);
    this.note('zijwaarts', load);
    s.peakForce = Math.max(s.peakForce, load);
    this.peakForce = Math.max(this.peakForce, load);
    if (h && torn) {
      const end = to ?? this.surfaceOnCircle(h.q, pose.c, h.frame);
      const hole = this.holes[this.entryIdx] as Vec3[];
      this.tears++;
      this.log('scheur', this.tearText(load), when);
      this.tearMarks.push({ from: [...h.q], to: [...end] });
      if (planar(h.q, hole[0] as Vec3) < planar(h.q, hole[hole.length - 1] as Vec3)) hole.unshift([...end]);
      else hole.push([...end]);
    }
    this.retractions++;
    this.errors.zelfde_gat++;
    s.exit = null;
    this.exitPress = null;
    this.track = [];
    this.phase = 'vrij';
    this.log('terug', torn
      ? `Naald uit het weefsel getrokken; het insteekgat${this.inWeefsel()} is daarbij ${nl(dragged, 1)} mm uitgescheurd (${nl(load, 1)} N zijwaarts, grens ${nl(p.tearForce, 1)} N): een scheur zonder steek.`
      : dragged > RELAX_SHOWN
      ? `Naald teruggetrokken door het insteekgat, dat de naald ${nl(dragged, 1)} mm had meegetrokken (${nl(load, 1)} N zijwaarts op dat moment): een gat zonder steek, en weefsel dat opzij is getrokken.`
      : 'Naald langs de boog teruggetrokken door het insteekgat: geen nieuwe kracht, wel een gat zonder steek.', when);
  }

  /**
   * Review R10.0 (B5): the tip went down through the surface at `x` after the exit. Did it go back in through the exit
   * hole? Only if it crossed within the overlap of needle and opening (`capture`) of where the needle now holds that
   * hole; a tip that dips into the surface further on, with the needle still through the hole, presses on whole tissue.
   * Returns how far the needle had dragged the hole (mm), or null.
   */
  private reentersExit(x: TipCrossing): number | null {
    const h = this.holeOnNeedle(this.exitIdx, x.pose);
    return h && dist(x.at, h.on) < this.capture(this.exitIdx) ? h.d : null;
  }

  /** Round 11.1: the lateral load on hole `idx` as the needle holds it at a pose, read through the pad (not kept coupled). */
  private holeLoadAt(idx: number, pose: NeedlePose): { load: number; h: ReturnType<OrSim['holeOnNeedle']> } {
    const h = this.holeOnNeedle(idx, pose);
    const load = h ? this.p.lateralK * this.holeDrag(idx, h.q, h.on, false) : 0;
    this.notePiek(idx, load, this.p.tearForce, 'naald');
    return { load, h };
  }

  /**
   * Round 10.0: how close to hole `idx` the needle uses that hole again. With a needle from the set: where the needle
   * overlaps the opening (half the width of the hole plus half the thickness of the needle). Without one (the practice
   * needle of rounds 7 and 8, whose holes have no width): the same-hole distance of the register.
   */
  private capture(idx: number): number {
    const n = this.opts.needle;
    return n ? ((this.holeD[idx] ?? 0) + n.wire) / 2 : this.p.sameHole;
  }

  /** An existing hole (or slit) that the needle overlaps here: its index and the nearest point on it. */
  private holeNear(at: Vec3): { idx: number; at: Vec3 } | null {
    let best: { idx: number; d: number } | null = null;
    this.holes.forEach((h, idx) => {
      const d = slitDistance(h, at);
      if (d < this.capture(idx) && (!best || d < best.d)) best = { idx, d };
    });
    if (!best) return null;
    const hole = this.holes[(best as { idx: number }).idx] as Vec3[];
    // Re-enter at the point of the hole nearest to where the needle now crosses the surface.
    let q = hole[0] as Vec3;
    for (const pt of hole) if (planar(pt, at) < planar(q, at)) q = pt;
    return { idx: (best as { idx: number }).idx, at: hole.length === 1 ? [...q] : [...at] };
  }

  private addHole(at: Vec3): number {
    this.holes.push([[...at]]);
    this.holeD.push(this.opts.needle ? this.opts.needle.hole : 0);
    return this.holes.length - 1;
  }

  private newStitch(at: Vec3, angle: number, delta: number | null, f: number | null): Stitch {
    return {
      entry: [...at], exit: null, entryAngle: angle, depth: 0, passes: 1, peakForce: 0, punctureDepth: delta, punctureForce: f,
      exitForce: null, fault: null, tStart: this.t, tEnd: null, marker: this.marker(this.stitches.length),
      load: this.grip ? { at: this.grip.at, angle: this.grip.angle } : null,
    };
  }

  /** A new pass of the current stitch (or the first) starting at a hole. */
  private startPass(at: Vec3, angle: number, delta: number | null, f: number | null, idx: number) {
    this.ingangen++;
    this.entryIdx = idx;
    this.exitIdx = -1;
    this.tooDeep = false;
    // Review R10.0 (B6): every entry is recorded with its load, also a second entry of the same stitch after backing out.
    if (this.grip) this.loads.push({ at: this.grip.at, angle: this.grip.angle });
    const s = this.current;
    if (!s) this.current = this.newStitch(at, angle, delta, f);
    else {
      s.passes++;
      s.load = this.grip ? { at: this.grip.at, angle: this.grip.angle } : null;
      s.entry = [...at];
      s.exit = null;
      s.fault = null;
      s.depth = 0;
      if (f !== null) {
        s.entryAngle = angle;
        s.punctureDepth = delta;
        s.punctureForce = f;
      }
    }
    this.track = [[...at]];
    this.press = null;
    this.phase = 'in';
  }

  /** Back into an existing hole from above: no puncture needed. */
  private reenter(hole: Vec3, idx: number) {
    this.startPass(hole, surfaceAngle(needleTangent(this.theta, this.frame)), null, null, idx);
    this.log('insteek', 'Terug in een bestaand gat: geen nieuwe prik nodig.');
  }

  /** The tip presses the surface in before it punctures. */
  private indent(tip: Vec3, t: Vec3, angle: number) {
    const p = this.p;
    const press = this.press as Press;
    const delta = -tip[1];
    if (delta <= 0) {
      this.phase = 'vrij';
      this.press = null;
      return;
    }
    const flat = angle < p.skidAngle;
    // A tip that is too flat does not bite and slides along; a gripping tip drags the surface until it slips.
    if (flat || planar(tip, press.p) > p.tentSigma) press.p = [tip[0], 0, tip[2]];
    if (flat && !press.skid) {
      this.skids++;
      this.log('glijdt', `De naaldpunt grijpt niet en glijdt weg over het oppervlak: hoek ${nl(angle, 0)}°, vlakker dan ${nl(p.skidAngle, 0)}°.`);
    }
    press.skid = flat;
    const f = indentForce(p, this.pressed('tip', press.p, delta));
    this.deform.tent = { p: press.p, depth: delta };
    const thr = punctureThreshold(p, angle);
    if (!flat && t[1] < 0 && f >= thr) {
      // The pad gives way the moment the force reaches the threshold (round 11.1, N13: at that moment within the fixed
      // step, read from the force of the last step and this one); a deeper tip is motion, not force.
      const a = this.cross(this.tipPrev, this.tipFrom, f, thr);
      this.note('punt', thr);
      this.force = { tissue: thr, needle: thr, kind: 'indrukken' };
      const at: Vec3 = [...press.p];
      // Tegenlezing T5: the depth the tip really went in at that moment, as drawn (the law's depth where the pad reads it).
      const depth = indentFor(p, thr) * this.tipRatio;
      const when = this.within(a);
      this.startPass(at, press.angle, depth, thr, this.addHole(at));
      (this.current as Stitch).tStart = Math.min((this.current as Stitch).tStart, when);
      const where = this.opts.rule ? 'Insteek' : `Insteek op ${nl(Math.abs(at[2]), 1)} mm van de wondrand`;
      this.log('insteek', `${where}, hoek ${nl(press.angle, 0)}°: geprikt na ${nl(depth, 1)} mm indrukken bij ${nl(thr, 2)} N.`, when);
      return;
    }
    this.note('punt', f);
    this.force = { tissue: f, needle: f, kind: 'indrukken' };
    this.tipPrev = f;
    this.tipFrom = 0;
  }

  private addTrack(pt: Vec3, force = false) {
    const last = this.track[this.track.length - 1];
    if (force || !last || dist(last, pt) >= TRACK_STEP) this.track.push([...pt]);
  }

  /** The needle cuts on through the tissue (forwards) or slides back along its own track (backwards). */
  private inTissueStep(tip: Vec3) {
    const p = this.p;
    const s = this.current as Stitch;
    const back = this.theta < this.lastTheta;
    if (tip[1] < 0) {
      s.depth = Math.max(s.depth, -tip[1]);
      if (!back) this.addTrack(tip);
      if (-tip[1] > p.thickness && !this.tooDeep) {
        this.tooDeep = true;
        this.errors.te_diep++;
        this.log('fout', this.weefselBlok()
          ? `De naaldpunt gaat door het weefsel heen (${nl(-tip[1], 1)} mm, dikte ${nl(p.thickness, 1)} mm${this.inWeefsel()}): te diep. Een steek door de volle wand bestaat in deze oefening niet: het weefsel is een blok, geen wand met een achterkant.`
          : `De naaldpunt gaat door de onderkant van het kussen (${nl(-tip[1], 1)} mm, kussen ${nl(p.thickness, 1)} mm): te diep; in een vaatwand is dit een steek door de achterwand.`);
      }
    }
    const lat = this.tearCheck(this.lateral());
    this.note('zijwaarts', lat);
    const friction = p.frictionPerMm * this.lengthInTissue();
    this.force = {
      tissue: lat, needle: (back ? 0 : p.cuttingForce) + friction + lat,
      kind: lat > COMPRESSION_SHOWN * p.tearForce ? 'compressie' : back ? 'wrijving' : 'snijden',
    };
    if (tip[1] < 0) return;
    // The tip has reached the surface from below.
    const x = this.tipCrossing(false);
    const at = x.at;
    // Review R10.0 (B5): a tip makes an exit only with its point leading and pointing up. A tip that comes up in any
    // other way on the side of its entry hole leaves by that hole (it cannot cut backwards or sideways).
    if (!x.cuts && this.atEntrySide(x)) {
      // At the moment the hand had the tip at the surface (review R11.1, second tegenlezing), not at the end of the step.
      this.leaveByEntry(x.pose, at, this.within(x.f));
      return;
    }
    const hole = this.holeNear(at);
    if (hole) {
      this.emerge(hole.at, null, 0, hole.idx);
      return;
    }
    this.exitPress = { p: at };
    this.phase = 'uittenten';
    this.liftPrev = 0;
    this.liftFrom = x.f;
    const t = needleTangent(this.theta, this.frame);
    this.lift(tip, t, surfaceAngle(t));
  }

  /** On the far side the tip lifts the surface before it comes out (the second peak). */
  private lift(tip: Vec3, t: Vec3, angle: number) {
    const p = this.p;
    const ep = this.exitPress as { p: Vec3 };
    const up = tip[1];
    // Review R10.0 (B5): lifted out of the tissue whole, the needle has left by its entry hole (the only hole it has).
    if (this.needleOut()) {
      this.leaveByEntry(this.pose());
      return;
    }
    if (up <= 0) {
      this.phase = 'in';
      this.exitPress = null;
      return;
    }
    const flat = angle < p.skidAngle;
    if (flat || planar(tip, ep.p) > p.tentSigma) ep.p = [tip[0], 0, tip[2]];
    const f = indentForce(p, this.pressed('tip', ep.p, -up));
    const raw = this.lateral();
    this.deform.tent = { p: ep.p, depth: -up };
    const thr = p.exitFactor * punctureThreshold(p, angle);
    // The tip comes out only with its point leading; held still or dragged backwards or sideways it lifts the tissue.
    const last = this.lastTip;
    const advancing = !!last && dot([tip[0] - last[0], tip[1] - last[1], tip[2] - last[2]], t) > 0;
    const out = !flat && t[1] > 0 && advancing && f >= thr;
    // Round 11.1 (N2): two limits in one step: what comes first along the way of the step happens first.
    const aOut = out ? this.cross(this.liftPrev, this.liftFrom, f, thr) : Infinity;
    const aTear = this.tearFraction();
    let lat = raw;
    if (aTear <= aOut) lat = this.tearCheck(raw);
    const lifted = out ? thr : f;
    this.note('overkant', lifted);
    if (out) {
      this.kussen?.clear('tip');
      this.emerge(ep.p, thr, indentFor(p, thr), this.addHole(ep.p), this.within(aOut));
    } else {
      this.liftPrev = f;
      this.liftFrom = 0;
    }
    if (aTear > aOut) lat = this.tearCheck(raw);
    this.note('zijwaarts', lat);
    this.force = { tissue: Math.max(lifted, lat), needle: lifted + p.frictionPerMm * this.lengthInTissue() + lat, kind: 'uittenten' };
  }

  /** The tip is out on the far side. It is a stitch only if it took both wound edges, deep enough. */
  private emerge(at: Vec3, f: number | null, up: number, idx: number, when = this.t) {
    const p = this.p;
    const s = this.current as Stitch;
    this.exitIdx = idx;
    s.exit = [...at];
    if (f !== null) s.exitForce = f;
    this.addTrack(at, true);
    this.exitPress = null;
    this.phase = 'uitdraaien';
    const before = s.fault;
    if (this.opts.rule) {
      // A task's own rule (round 8): a fault means no stitch, with the task's explanation.
      const verdict = this.opts.rule(s, at, this.trackPoints());
      s.fault = verdict ? verdict.fault : null;
      if (verdict && verdict.fault !== before) {
        this.faults[verdict.fault] = (this.faults[verdict.fault] ?? 0) + 1;
        this.log('fout', `${verdict.text} Draai de naald terug of eruit; spatie haalt de misplaatste hap weg.`);
      } else if (!verdict) this.log('uitsteek', f !== null ? `Uitsteek na ${nl(up, 1)} mm optillen bij ${nl(f, 2)} N.` : 'Uitsteek door een bestaand gat.', when);
      return;
    }
    const across = Math.sign(s.entry[2]) !== Math.sign(at[2]) && Math.abs(s.entry[2]) >= p.minBite && Math.abs(at[2]) >= p.minBite;
    s.fault = !across ? 'zijde' : s.depth < p.minDepth ? 'oppervlakkig' : null;
    if (s.fault && s.fault !== before) {
      this.errors[s.fault as Fault]++;
      this.log('fout', (s.fault === 'zijde'
        ? `Geen steek: in- en uitsteek moeten aan weerszijden van de wond liggen, elk minstens ${nl(p.minBite, 1)} mm van de rand (insteek ${nl(s.entry[2], 1)} mm, uitsteek ${nl(at[2], 1)} mm).`
        : `Geen steek: te oppervlakkig (${nl(s.depth, 1)} mm, minstens ${nl(p.minDepth, 1)} mm).`) + ' Draai de naald terug of eruit; spatie haalt de misplaatste hap weg.', when);
    } else if (!s.fault) {
      // Review R11.2 (B8): an exit the model cannot judge is no stitch and no fault.
      if (this.overkantInStelsel(at, when)) {
        if (before !== NIET_BEOORDEELD) this.nietBeoordeeld++;
        s.fault = NIET_BEOORDEELD;
        for (const i of [this.entryIdx, idx]) if (i >= 0) this.gatNietBeoordeeld[i] = true;
        return;
      }
      this.log('uitsteek', f !== null
        ? `Uitsteek op ${nl(Math.abs(at[2]), 1)} mm van de wondrand, na ${nl(up, 1)} mm optillen bij ${nl(f, 2)} N.`
        : `Uitsteek door een bestaand gat op ${nl(Math.abs(at[2]), 1)} mm van de wondrand.`, when);
    }
  }

  /**
   * Round 11.2b (tweede tegenlezing T4): an exit in the other edge, reckoned in the frame of the held edge, is not where the
   * needle is in the world: the other edge is not turned with it. The model does not reckon that (one frame per stitch,
   * A298); it says so, with how far the needle is from the hole that is drawn.
   */
  private overkantInStelsel(at: Vec3, when: number): boolean {
    const a = this.actief;
    const w = this.wond;
    if (!a || !w || (a.side === 'A' ? at[2] <= 0 : at[2] >= 0)) return false;
    const d = dist(puntNaarWereld(a.r, at), this.wereldpunt(at));
    const how = 'deze uitsteek in de andere wondrand is gerekend alsof die rand met de vastgehouden rand meedraait';
    const reach = overkantBereik(this.p);
    if (d <= reach) {
      this.log('pincet', `Let op, modelgrens (11.2b): ${how}. In beeld komt de naald ${nl(d, 1)} mm van het getekende gat uit, binnen ${nl(reach, 1)} mm: de steek telt.`, when);
      return false;
    }
    // Review R11.2 (B8): far from the drawn hole the model does not know whether the needle took the other edge. Letting
    // go now does not help (the stitch stays in the frame it began in); letting go before the prick does.
    this.log('pincet', `Modelgrens (11.2b): ${how}. In beeld komt de naald ${nl(d, 1)} mm van het getekende gat uit, verder dan ${nl(reach, 1)} mm: het model kan niet beoordelen of de naald de andere rand vatte. Deze hap telt niet als steek en niet als fout. Een steek die in de vastgehouden rand begint, blijft in dat stelsel, ook als je daarna loslaat. Wil je beide randen in één steek vatten, laat de rand dan zakken of los vóór je prikt.`, when);
    return true;
  }

  /** Tip out, needle still through the tissue: rotate it out along its curve. */
  private outStep(tip: Vec3) {
    const p = this.p;
    const s = this.current as Stitch;
    const lat = this.tearCheck(this.lateral());
    this.note('zijwaarts', lat);
    this.force = { tissue: lat, needle: p.frictionPerMm * this.lengthInTissue() + lat, kind: lat > COMPRESSION_SHOWN * p.tearForce ? 'compressie' : 'wrijving' };
    if (tip[1] < 0) {
      const x0 = this.tipCrossing(true);
      const dragged = this.lastY >= 0 ? this.reentersExit(x0) : null;
      if (dragged !== null) {
        // Review R10.0 (B5): the tip went back in through the exit hole, so the exit is undone: the needle is in the
        // tissue again, and the spacebar has no exit to complete until the tip comes out again.
        s.exit = null;
        const load = Math.min(this.holeLoadAt(this.exitIdx, x0.pose).load, p.tearForce);
        for (const i of [this.entryIdx, this.exitIdx]) if (i >= 0) this.gatNietBeoordeeld[i] = false;
        this.exitIdx = -1;
        this.phase = 'in';
        this.note('zijwaarts', load);
        s.peakForce = Math.max(s.peakForce, load);
        this.peakForce = Math.max(this.peakForce, load);
        this.log('terug', `De punt is door het uitsteekgat terug het weefsel in gegaan${dragged > RELAX_SHOWN ? `, dat de naald ${nl(dragged, 1)} mm had meegetrokken (${nl(load, 1)} N zijwaarts op dat moment)` : ''}: de uitsteek vervalt. Draai opnieuw naar voren om uit te steken, of verder terug om de naald eruit te halen.`);
        return;
      }
      // Elsewhere the threaded needle can only press the surface.
      const f = indentForce(p, this.pressed('tip', [tip[0], 0, tip[2]], -tip[1]));
      this.note('punt', f);
      this.deform.tent = { p: [tip[0], 0, tip[2]], depth: -tip[1] };
      if (f > this.force.tissue) this.force = { tissue: f, needle: this.force.needle + f, kind: 'indrukken' };
      return;
    }
    if (!this.needleOut()) return;
    if (s.fault) {
      this.discard(s.fault === NIET_BEOORDEELD ? 'De hap die het model niet kon beoordelen, is uit het weefsel; de simulatie haalt de draad weg (geen fout). Nieuwe naald.' : 'De misplaatste hap is uit het weefsel; de simulatie haalt de draad weg. Nieuwe naald.');
      return;
    }
    const exit = s.exit as Vec3;
    const { v, w } = inFrame(exit, this.c, this.frame);
    const phiExit = deg(Math.atan2(v, w));
    const sw = this.swage();
    const len = dist(sw, exit);
    const track = needleTangent(phiExit, this.frame);
    // The thread at rest: the drag in the track and the bend round the hole edge, before anything is pulled.
    const out = sw[1] >= exit[1];
    const u: Vec3 = out && len > 1e-6 ? [(sw[0] - exit[0]) / len, (sw[1] - exit[1]) / len, (sw[2] - exit[2]) / len] : [...track];
    const rest = threadLoad(p, Math.acos(Math.max(-1, Math.min(1, dot(u, track)))), 0);
    this.pull = { start: len, len, speed: 0, track, armed: true, out, sw, tension: rest.tension, bridge: rest.bridge };
    this.lastDamage = null;
    this.phase = 'doorhalen';
    this.log('uitgedraaid', 'Naald langs de boog uit het weefsel gedraaid; de draad loopt door het steekkanaal.');
  }

  /**
   * Direction of the free thread from the exit hole to the swage. While the swage is still in the hole (the needle counts
   * as out a little before its end passes the surface), the thread lies in the track: there is no bend yet.
   */
  private threadDir(pull: Pull, sw: Vec3, exit: Vec3, len: number): Vec3 {
    if (!pull.out && sw[1] >= exit[1]) pull.out = true;
    if (len <= 1e-6 || !pull.out) return [...pull.track];
    return [(sw[0] - exit[0]) / len, (sw[1] - exit[1]) / len, (sw[2] - exit[2]) / len];
  }

  /**
   * The needle is out; pulling it away draws the thread through the track. Round 10.0: the motion between two frames is
   * followed in short substeps (the swage in a straight line), the pulling speed is smoothed with its exact response
   * over a substep, and of the two limits (the suture's strength, the cut-through force of the tissue bridge) the one
   * that is reached first along the motion counts, at the load it had at that moment. What the panel shows is the
   * largest load of the frame.
   */
  /**
   * How many substeps one frame of pulling is followed in: the travel of the swage and the frame time each in whole
   * substeps. Review R11.3 (B3) rounded the time term; review R11.4 (B1): the distance term has the same rounding noise
   * (a travel of exactly five substeps comes out a hair above it as a sum of frame times), so it needs the same margin.
   */
  pullSubsteps(dist_: number, dt: number): number {
    return Math.min(PULL_SUB_MAX, Math.max(1, Math.ceil(dist_ / PULL_SUB_MM - PULL_SUB_ROUND), Math.ceil(dt / PULL_SUB_S - PULL_SUB_ROUND)));
  }

  private pullStep(dt: number) {
    const p = this.p;
    const s = this.current as Stitch;
    const pull = this.pull as Pull;
    const sw0 = pull.sw;
    const sw1 = this.swage();
    const n = this.pullSubsteps(dist(sw0, sw1), dt);
    const h = dt / n;
    const strength = this.opts.needle?.strength;
    const tr = pull.track;
    let shownT = 0;
    let shownB = 0;
    let dirShown: Vec3 = [...tr];
    const show = () => {
      this.force = { tissue: shownB, needle: shownT, kind: 'draad' };
      this.deform.bridge = { p: s.exit as Vec3, d: dirShown, f: shownB };
    };
    for (let k = 1; k <= n; k++) {
      const f = k / n;
      const sw: Vec3 = [sw0[0] + (sw1[0] - sw0[0]) * f, sw0[1] + (sw1[1] - sw0[1]) * f, sw0[2] + (sw1[2] - sw0[2]) * f];
      const exit = s.exit as Vec3;
      const len0 = pull.len;
      const len = dist(sw, exit);
      const v = Math.max(0, (len - len0) / Math.max(1e-9, h));
      // First-order smoothing of the pulling speed, exact for a constant speed over the substep.
      pull.speed = v + (pull.speed - v) * Math.exp(-h / PULL_SMOOTH_S);
      pull.len = len;
      const u = this.threadDir(pull, sw, exit, len);
      const beta = Math.acos(Math.max(-1, Math.min(1, dot(u, tr))));
      const load = threadLoad(p, beta, pull.speed);
      // The thread presses on the hole edge towards T_out·u − T_in·t.
      const dir: Vec3 = [load.tension * u[0] - load.drag * tr[0], load.tension * u[1] - load.drag * tr[1], load.tension * u[2] - load.drag * tr[2]];
      const dn = Math.hypot(dir[0], dir[1], dir[2]) || 1;
      const t0 = pull.tension;
      const b0 = pull.bridge;
      const t1 = load.tension;
      const b1 = load.bridge;
      // Where in this substep each limit is reached (0 to 1), by interpolation; null if it is not.
      const fBreak = strength !== undefined && t1 > strength ? (t0 >= strength ? 0 : (strength - t0) / (t1 - t0)) : null;
      const fCut = pull.armed && b1 > p.cutThroughForce ? (b0 >= p.cutThroughForce ? 0 : (p.cutThroughForce - b0) / (b1 - b0)) : null;
      // Round 10.2 (L14): the forceps alone holds the needle; the thread pulling harder than its hold force pulls it out.
      const hold = this.pincetNaald && !this.grip ? (this.opts.forceps as ForcepsSpec).needleHold : null;
      const fGlip = hold !== null && t1 > hold ? (t0 >= hold ? 0 : (hold - t0) / (t1 - t0)) : null;
      if (fGlip !== null && (fBreak === null || fGlip < fBreak) && (fCut === null || fGlip < fCut)) {
        // The needle leaves the forceps where the thread had it at that moment; the pull stops there.
        const tension = t0 + (t1 - t0) * fGlip;
        const at = (k - 1 + fGlip) / n;
        pull.len = len0 + (len - len0) * fGlip;
        pull.tension = tension;
        if (tension > shownT) shownT = tension;
        this.peakTension = Math.max(this.peakTension, tension);
        const pose = mixPose(this.lastPose, this.pose(), at);
        this.c = pose.c;
        this.theta = pose.theta;
        this.yaw = pose.yaw;
        this.roll = pose.roll;
        this.frame = needleFrame(pose.yaw, pose.roll);
        pull.sw = this.swage();
        this.glipLengte = pull.len - pull.start;
        show();
        this.naaldGlipt(tension, this.within(at), 'draad');
        this.moved++;
        return;
      }
      let first: 'breuk' | 'snede' | null = null;
      if (fBreak !== null && fCut !== null) {
        // Reached at the same moment: the one that is furthest over its limit at the end of the substep.
        if (fBreak !== fCut) first = fBreak < fCut ? 'breuk' : 'snede';
        else first = t1 / (strength as number) > b1 / p.cutThroughForce ? 'breuk' : 'snede';
      } else if (fBreak !== null) first = 'breuk';
      else if (fCut !== null) first = 'snede';
      const at = first === 'breuk' ? (fBreak as number) : first === 'snede' ? (fCut as number) : 1;
      // The loads at the moment of the damage, or at the end of the substep.
      const tension = t0 + (t1 - t0) * at;
      const bridge = b0 + (b1 - b0) * at;
      const pulled = len0 + (len - len0) * at - pull.start;
      pull.tension = t1;
      pull.bridge = b1;
      if (tension > shownT) shownT = tension;
      if (bridge >= shownB) {
        shownB = bridge;
        dirShown = [dir[0] / dn, dir[1] / dn, dir[2] / dn];
      }
      this.note('draad', bridge);
      this.peakTension = Math.max(this.peakTension, tension);
      s.peakForce = Math.max(s.peakForce, bridge);
      this.peakForce = Math.max(this.peakForce, bridge);
      if (first === 'breuk') {
        // Round 9: the suture breaks above its knot-pull strength (the USP lower limit); the stitch is lost.
        show();
        this.threadBreaks++;
        if (!this.lastDamage) this.lastDamage = { kind: 'draadbreuk', tension, bridge, pulled };
        this.markZonder('verloren');
        this.log('draadbreuk', `De draad breekt (${nl(tension, 1)} N trekkracht, sterkte ${nl(strength as number, 1)} N voor ${this.opts.needle?.usp}): de steek is verloren. Trek rustiger en in de richting van het steekkanaal.`);
        this.discard(null);
        return;
      }
      if (first === 'snede') {
        pull.armed = false;
        this.cutThroughs++;
        if (!this.lastDamage) this.lastDamage = { kind: 'doorgesneden', tension, bridge, pulled };
        const hh = Math.hypot(dir[0], dir[2]);
        const side = Math.sign(exit[2]) || 1;
        const hx = hh > 1e-9 ? dir[0] / hh : 0;
        const hz = hh > 1e-9 ? dir[2] / hh : -side;
        if (-side * hz > this.towardWound) {
          show();
          this.cutMarks.push({ from: [...exit], to: [exit[0], 0, 0] });
          this.holes[this.exitIdx]?.push([exit[0], 0, 0]);
          this.errors.doorgesneden++;
          this.markZonder('verloren');
          this.log('doorgesneden', `De draad snijdt door de wondrand${this.inWeefsel()} (${nl(bridge, 1)} N op de weefselbrug, grens ${nl(p.cutThroughForce, 1)} N): de steek is verloren. Trek rustig en in de richting van het steekkanaal.`);
          this.discard(null);
          return;
        }
        const to: Vec3 = [exit[0] + hx * p.cutStep, 0, exit[2] + hz * p.cutStep];
        this.cutMarks.push({ from: [...exit], to });
        this.holes[this.exitIdx]?.push([...to]);
        s.exit = to;
        pull.len = dist(sw, to);
        this.log('doorgesneden', `De draad scheurt het uitsteekgat${this.inWeefsel()} ${nl(p.cutStep, 1)} mm uit (${nl(bridge, 1)} N op de weefselbrug${this.weefselBlok() ? `, grens ${nl(p.cutThroughForce, 1)} N` : ''}). Trek rustiger en langs het steekkanaal.`);
      } else if (b1 < REARM_FRACTION * p.cutThroughForce) pull.armed = true;
      if (pull.len - pull.start >= p.pullLength) {
        show();
        this.completeStitch();
        return;
      }
    }
    pull.sw = sw1;
    show();
  }

  /** The needle passes through hole h now (the hole lies on the part of the circle that the needle occupies). */
  private through(h: Vec3): boolean {
    const { v, w } = inFrame(h, this.c, this.frame);
    const phi = deg(Math.atan2(v, w));
    const behind = (((this.theta - phi) % 360) + 360) % 360;
    return behind <= this.p.needleArc;
  }

  /** Lateral load of this moment: the holes the needle passes through, dragged off their place by the needle. */
  private lateral(): number {
    const s = this.current;
    if (!s) return 0;
    const p = this.p;
    let worst = 0;
    for (const idx of s.exit ? [this.entryIdx, this.exitIdx] : [this.entryIdx]) {
      const hole = this.holes[idx];
      if (!hole) continue;
      const { d, q } = nearestOnSlit(hole, this.c, p.needleRadius, this.frame);
      if (!this.through(q)) continue;
      const on = nearestOnCircle(q, this.c, p.needleRadius, this.frame);
      // Round 11.1: the hole is held by the needle where it has it, and read through the pad.
      const load = p.lateralK * this.holeDrag(idx, q, on);
      this.holeLoad.set(idx, load);
      worst = Math.max(worst, load);
      if (d > 0) this.deform.drags.push({ p: q, d: [on[0] - q[0], on[1] - q[1], on[2] - q[2]], f: load });
    }
    return worst;
  }

  /** Where the needle circle now passes through the surface, nearest to h (a torn hole ends up there). */
  private surfaceOnCircle(h: Vec3, c: Vec3 = this.c, frame: NeedleFrame = this.frame): Vec3 {
    const r = this.p.needleRadius;
    // The needle's axis e1 stays horizontal, so the height on the circle is c_y + R·sin φ·e2_y.
    const e2y = frame.e2[1];
    const sn = Math.abs(e2y) > 1e-6 ? -c[1] / (r * e2y) : Infinity;
    if (Math.abs(sn) > 1) {
      const on = nearestOnCircle(h, c, r, frame);
      return [on[0], 0, on[2]];
    }
    const a1 = deg(Math.asin(sn));
    const p1 = needlePoint(c, r, a1, frame);
    const p2 = needlePoint(c, r, 180 - a1, frame);
    const near = planar(h, p1) <= planar(h, p2) ? p1 : p2;
    return [near[0], 0, near[2]];
  }

  private tearText(load: number): string {
    return `Weefsel gescheurd${this.inWeefsel()} bij ${nl(load, 1)} N (grens ${nl(this.p.tearForce, 1)} N): de naald werd geschoven of zijwaarts getrokken in plaats van langs zijn boog gedraaid.`;
  }

  /**
   * Round 11.1 (N13): where along the way of this step the first hole reaches the tear force (0 to 1), read from its load at
   * the end of the last step and now; Infinity if none tears.
   */
  private tearFraction(): number {
    const p = this.p;
    let first = Infinity;
    for (const [idx, load] of this.holeLoad) if (load > p.tearForce) first = Math.min(first, this.cross(this.latPrev.get(idx) ?? 0, 0, load, p.tearForce));
    return first;
  }

  /**
   * A hole loaded above the tear force tears along the surface. Round 11.1 (N13, rule "sprong"): it tears open to where the
   * needle passed the surface at the moment the load reached the tear force within this step, and the load shown is the
   * tear force itself. Holes that tear in one step tear in the order of their moments; it is one tear event. Returns the
   * load to show.
   */
  private tearCheck(lat: number): number {
    const s = this.current;
    if (!s) return lat;
    const p = this.p;
    let torn: { idx: number; a: number }[] = [];
    for (const [idx, load] of this.holeLoad) if (load > p.tearForce) torn.push({ idx, a: this.cross(this.latPrev.get(idx) ?? 0, 0, load, p.tearForce) });
    if (!torn.length) {
      s.peakForce = Math.max(s.peakForce, lat);
      this.peakForce = Math.max(this.peakForce, lat);
      return lat;
    }
    const from = this.lastPose;
    const now = this.pose();
    let after = 0;
    // Review tegenlezing T2: a hole torn open to where the needle was at that moment carries the rest of the step's way
    // again; it tears again within the step, at the moment that rest reaches the tear force, until the load stays below.
    for (let round = 0; torn.length && round < TEARS_PER_STEP_CAP; round++) {
      torn.sort((a, b) => a.a - b.a);
      this.tears++;
      this.log('scheur', this.tearText(p.tearForce), this.within((torn[0] as { a: number }).a));
      for (const { idx, a } of torn) {
        const hole = this.holes[idx];
        if (!hole) continue;
        // The overloaded hole tears into a slit, from where the needle pressed on it to where the needle passed then.
        const at = mixPose(from, now, a);
        const frame = needleFrame(at.yaw, at.roll);
        const { q } = nearestOnSlit(hole, at.c, p.needleRadius, frame);
        const to = this.surfaceOnCircle(q, at.c, frame);
        this.tearMarks.push({ from: [...q], to });
        if (planar(q, hole[0] as Vec3) < planar(q, hole[hole.length - 1] as Vec3)) hole.unshift(to);
        else hole.push(to);
        if (idx === this.entryIdx) s.entry = to;
        if (idx === this.exitIdx && s.exit) s.exit = to;
      }
      // What the torn holes carry now, from their new ends: from nothing at their moment to this at the end of the step.
      const when = new Map(torn.map((x) => [x.idx, x.a]));
      this.holeLoad.clear();
      this.deform.drags = [];
      after = this.lateral();
      torn = [];
      for (const [idx, load] of this.holeLoad) {
        const a0 = when.get(idx);
        if (a0 !== undefined && a0 < 1 && load > p.tearForce) torn.push({ idx, a: this.cross(0, a0, load, p.tearForce) });
      }
    }
    const shown = Math.max(p.tearForce, after);
    s.peakForce = Math.max(s.peakForce, shown);
    this.peakForce = Math.max(this.peakForce, shown);
    return shown;
  }

  /** Length of needle below the surface (mm): what friction acts on. */
  private lengthInTissue(q: { c: Vec3; theta: number } = this, frame: NeedleFrame = this.frame): number {
    const p = this.p;
    const seg = (rad(p.needleArc) * p.needleRadius) / SHAFT_SAMPLES;
    let n = 0;
    for (let i = 0; i < SHAFT_SAMPLES; i++) {
      const a = needlePoint(q.c, p.needleRadius, q.theta - (p.needleArc * i) / SHAFT_SAMPLES, frame);
      const b = needlePoint(q.c, p.needleRadius, q.theta - (p.needleArc * (i + 1)) / SHAFT_SAMPLES, frame);
      if (a[1] < 0 && b[1] < 0) n++;
    }
    return n * seg;
  }

  /** The whole needle is above the surface. */
  private needleOut(): boolean {
    const p = this.p;
    for (let i = 0; i <= SHAFT_SAMPLES; i++) if (needlePoint(this.c, p.needleRadius, this.theta - (p.needleArc * i) / SHAFT_SAMPLES, this.frame)[1] < -OUT_EPS) return false;
    return true;
  }

  /**
   * Shaft contact: with the tip above the surface, a part of the needle body below it. It presses the surface in
   * (shown, with the force of the pad) and counts once per episode when deeper than the limit.
   */
  private checkShaft() {
    if (this.task === 'T0') return;
    if (this.phase !== 'vrij' && this.phase !== 'doorhalen') {
      this.shaftDown = false;
      return;
    }
    const p = this.p;
    let deepest = 0;
    let where: Vec3 = [0, 0, 0];
    for (let i = 0; i <= SHAFT_SAMPLES; i++) {
      const phi = this.theta - p.tipZoneDeg - ((p.needleArc - p.tipZoneDeg) * i) / SHAFT_SAMPLES;
      const pt = this.hoogte(needlePoint(this.c, p.needleRadius, phi, this.frame));
      if (pt.y < 0) {
        this.deform.shaft.push({ p: [pt.at[0], 0, pt.at[2]], depth: -pt.y });
        if (-pt.y > deepest) where = [pt.at[0], 0, pt.at[2]];
        deepest = Math.max(deepest, -pt.y);
      }
    }
    if (deepest > 0) {
      // Round 11.1: the deepest point of the body presses the pad (one patch); its force stays the law at that depth
      // (the jaws and the forceps likewise): only the tip and the holes are read through the pad (N5).
      this.pressed('schacht', where, deepest);
      const f = indentForce(p, deepest);
      this.note('naaldlijf', f);
      // Round 10.0: shown whenever it is the largest load of this frame, so that what is recorded was also shown.
      if (this.force.kind === 'geen' || f > this.force.tissue) this.force = { tissue: f, needle: this.force.kind === 'geen' ? f : this.force.needle + f, kind: 'schacht' };
    }
    const down = deepest > p.shaftContact;
    if (down && !this.shaftDown) {
      this.errors.schacht++;
      this.log('schacht', 'De naaldschacht drukt op het weefsel (strijken met de schacht): weefselschade zonder steek.');
    }
    this.shaftDown = down;
  }

  /** A fresh needle above marker k (after a stitch, or after a lost or misplaced one). */
  private freshNeedle(k: number) {
    const f = this.opts.fresh?.(k);
    if (f) {
      this.c = [...f.c];
      this.theta = f.theta;
      this.yaw = f.yaw ?? 0;
      this.roll = f.roll ?? 0;
      this.frame = needleFrame(this.yaw, this.roll);
    } else {
      const m = this.marker(k);
      this.c = [m.entry[0], this.p.needleRadius + 4, m.entry[2] - 2];
      this.theta = START_THETA;
    }
    if (this.opts.holder && this.gripPref) this.grip = { at: this.gripPref.at, angle: this.gripPref.angle };
    // Round 10.2: the forceps does not hold the fresh needle; a closed forceps stays closed on nothing.
    if (this.pincetNaald) {
      this.laatNaaldLos(this.t, null);
      this.nietSluiten = true;
    }
    // Review R10.0 (B4): the next frame starts from where the fresh needle is (for where the tip crosses the surface).
    // Round 11.1: and so does the hand, also when the fresh needle comes between two frames (pulling through).
    this.lastPose = this.pose();
    this.hand = this.pose();
    this.trail = [];
    this.lastArm = null;
    this.jawsDown = false;
    this.resets++;
    this.resetAt.push(this.input.length);
  }

  /** Round 11.3 (tegenlezing T1): why the holes of the current bite will hold no thread (the first reason stays). */
  private markZonder(why: Zonder) {
    for (const i of [this.entryIdx, this.exitIdx]) if (i >= 0 && !this.zonderDraad[i]) this.zonderDraad[i] = why;
  }

  private discard(text: string | null) {
    this.markZonder('weggehaald');
    if (text) this.log('verwijderd', text);
    this.entryIdx = -1;
    this.exitIdx = -1;
    this.current = null;
    this.phase = 'vrij';
    this.pull = null;
    this.press = null;
    this.exitPress = null;
    this.track = [];
    this.freshNeedle(this.stitches.length);
  }

  private completeStitch() {
    const s = this.current as Stitch;
    for (const idx of [this.entryIdx, this.exitIdx]) if (idx >= 0) {
      this.draadIn[idx] = true;
      this.gatNietBeoordeeld[idx] = false;
    }
    this.entryIdx = -1;
    this.exitIdx = -1;
    s.tEnd = this.t;
    this.stitches.push(s);
    // Round 10.2 (L15): done with the needle still in the forceps alone: the simulation loads it; the hand-over was skipped.
    if (this.pincetNaald && !this.grip) {
      this.overgeslagen++;
      this.opvangNu.overgeslagen = true;
    }
    this.opvang.push(this.opvangNu);
    this.opvangNu = leegOpvang();
    this.log('steek_klaar', this.opts.rule
      ? `Steek ${this.stitches.length} klaar; beide draadeinden gaan in volgorde naar de rand van het veld.`
      : `Steek ${this.stitches.length} klaar; de simulatie legt de knoop.`);
    this.current = null;
    this.phase = 'vrij';
    this.pull = null;
    this.track = [];
    this.stitchEnds.push(this.input.length);
    this.freshNeedle(this.stitches.length);
    if (this.stitches.length >= (this.opts.stitchesToFinish ?? this.p.t1Stitches)) this.end();
  }

  /**
   * Shortcut after the exit: rotate the needle out along its curve and pull the thread through along the track (the
   * ideal motion, so without load on the tissue bridge). A misplaced bite is removed instead (no stitch).
   */
  pullThrough(): boolean {
    // After the end nothing happens any more (and nothing is recorded, so that a replay stays the same).
    if (this.done) return false;
    this.input.push({ k: 'pull' });
    const s = this.current;
    if (this.opts.holder && !this.vast() && s && this.inTissue && !this.graspable()) {
      this.spaties++;
      // Round 9: a needle that cannot be grasped any more is taken out by the simulation; the bite does not count.
      // Round 10.0: wholly in the tissue, or a free part that these jaws cannot grasp: counted and named apart.
      // Review R10.0 (B2): also after the tip came out. The shortcut stands for a motion the learner could make, and
      // with nothing to grasp there is none; the message on letting go says the same.
      if (this.reach() === 'in_weefsel') {
        this.buried++;
        this.discard('De naald zat helemaal in het weefsel en was niet meer te pakken: de simulatie haalt hem eruit en de hap telt niet. Laad de naald zo dat er genoeg buiten het weefsel blijft, of neem een grotere naald.');
      } else {
        this.unreachable++;
        this.discard(`Er stak nog ${nl(this.freeLength(), 1)} mm van de naald uit het weefsel, te weinig om met deze bek te pakken: de simulatie haalt hem eruit en de hap telt niet. Laad de naald zo dat er genoeg buiten het weefsel blijft, of neem een grotere naald.`);
      }
      return false;
    }
    if (this.task === 'T0' || !s || !s.exit || !this.exited) return false;
    if (s.fault) {
      this.spaties++;
      this.discard(s.fault === NIET_BEOORDEELD ? 'De hap die het model niet kon beoordelen, is weggehaald: geen steek en geen fout. Nieuwe naald.' : 'De misplaatste hap is weggehaald: geen steek. Nieuwe naald.');
      return false;
    }
    this.spaties++;
    this.completeStitch();
    return true;
  }

  /** The learner ends the task (recorded as an input). */
  finish() {
    if (this.done) return;
    this.input.push({ k: 'finish' });
    this.end();
  }

  /** Round 8b: an input from a task layer on top of the physics (the landmarks of task MA). */
  recordInput(e: OkInput) {
    if (!this.done) this.input.push(e);
  }

  /** The task is over: by the learner, or because the planned number of stitches or targets is reached. */
  private end() {
    if (this.done) return;
    this.done = true;
    this.log('klaar', 'Taak afgerond.');
  }

  /**
   * Round 9: the needle, the suture and the needle holder in the debrief (only with a needle from the set). All model
   * values with placeholders.
   */
  needleMetrics(): Metric[] {
    const n = this.opts.needle;
    const h = this.opts.holder;
    if (!n || !h) return [];
    const all = this.loads.map((l, i) => `${i + 1}: ${loadText(l)}`);
    const loads = all.length > LOADS_SHOWN ? [...all.slice(0, LOADS_SHOWN), `… en nog ${all.length - LOADS_SHOWN}`] : all;
    const pref = this.gripPref ? loadText(this.gripPref) : null;
    const holes = this.holeD.filter((d) => d > 0);
    return [
      {
        id: 'naald', label: 'Naald en draad', value: null, unit: '–', target: 'passend bij de techniek',
        note: `${n.label} · draad ${nl(n.suture, 2)} mm (USP ${n.usp}), knoopsterkte ${nl(n.strength, 1)} N · naald ${nl(n.wire, 2)} mm dik (${nl(n.ratio, 1)} × de draad, aanname) · modelwaarden, alle placeholder`,
      },
      {
        id: 'laden', label: 'Laden bij elke insteek, in volgorde, ook van happen die geen steek werden (plek van de draad naar de punt, hoek tussen naald en bek)', value: null, unit: '–', target: `standaard: ${loadText(h.grip)} (register, placeholder; procedurekaart)`,
        note: loads.length ? loads.join('; ') : pref ? `nog geen insteek; geladen: ${pref}` : undefined,
      },
      { id: 'overpakken', label: 'Keren overgepakt (losgelaten en opnieuw gepakt)', value: this.regrasps, unit: 'n', target: 'zo weinig als de hap toelaat' },
      { id: 'arm_kanteling', label: 'Kanteling van de onderarm naast de polsdraaiing, in het weefsel (modelwaarde)', value: this.armTilt, unit: '°', target: '≈ 0 bij loodrecht laden', note: 'de pols draait om een as langs de naaldvoerder door het middelpunt van de naald; wat daarbuiten beweegt, doet de arm' },
      { id: 'arm_verschuiving', label: 'Verschuiving van de onderarm in het weefsel (modelwaarde)', value: this.armShift, unit: 'mm', target: '≈ 0: draaien, niet duwen' },
      { id: 'gatgrootte', label: 'Gatgrootte zoals de naald het maakt (gemiddeld, modelwaarde)', value: holes.length ? holes.reduce((a, b) => a + b, 0) / holes.length : null, unit: 'mm', digits: 2, target: 'klein: dunne, ronde naald', note: n.point === 'omgekeerd_snijdend' ? 'omgekeerd snijdend: groter gat dan rond (aanname uit de literatuur)' : undefined },
    ];
  }

  /**
   * Round 10.0: the largest load on the tissue per source, as the panel showed it (recorded in the frame it arose in).
   * The value is the largest of all sources; the note names every source that came above zero.
   */
  loadMetric(): Metric {
    const used = LOAD_SOURCES.filter((src) => this.loadPeaks[src] >= LOAD_SHOWN_N);
    return {
      id: 'belasting_bronnen', label: 'Grootste belasting van het weefsel per bron, zoals het paneel haar toonde (modelwaarde)',
      value: Math.max(...LOAD_SOURCES.map((src) => this.loadPeaks[src])), unit: 'N', target: 'elke bron onder haar eigen grens',
      note: used.length ? used.map((src) => `${LOAD_NL[src]} ${nl(this.loadPeaks[src], 2)} N`).join(' · ') : 'geen belasting',
    };
  }

  /** Core metrics (§10.5 level 1); targets are placeholders from the register. */
  metrics(): Metric[] {
    const p = this.p;
    const time = this.started ? this.t - this.tStart : 0;
    const path = pathLength(this.tipPath);
    const noise = this.noise.value;
    const out: Metric[] = [
      { id: 'tijd', label: 'Totale taaktijd', value: time, unit: 's', target: 'zo kort als veilig kan' },
      { id: 'weglengte', label: 'Weglengte naaldpunt', value: path, unit: 'mm', target: 'kort' },
      { id: 'deelbewegingen', label: 'Aantal deelbewegingen', value: subMovements(this.speeds, p.submoveSpeed), unit: 'n', target: 'laag' },
    ];
    if (this.task === 'T0') {
      let straight = 0;
      let from: Vec3 = this.tipPath[0] ?? [0, 0, 0];
      for (const tg of this.targets.slice(0, this.hits.length)) {
        straight += dist(from, tg);
        from = tg;
      }
      out.push({ id: 'padratio', label: 'Padratio (weg / rechte lijn)', value: straight > 0 ? path / straight : null, unit: '–', target: 'dicht bij 1' });
      out.push({ id: 'nauwkeurigheid', label: 'Gemiddelde afstand tot het doelmidden', value: this.hits.length ? this.hits.reduce((a, h) => a + h.error, 0) / this.hits.length : null, unit: 'mm', target: `< ${p.tolerance} mm` });
      out.push({ id: 'fouten', label: 'Fouten (naast het doel, door het oppervlak geprikt)', value: this.misses + this.pricks, unit: 'n', target: '0' });
      // Review R10.0 (B7): what the panel showed in T0 (the tip pressing in, the needle body, the jaws) is in the debrief too.
      out.push(this.loadMetric());
    } else {
      const s = this.stitches;
      const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
      const known = (xs: (number | null)[]) => xs.filter((x): x is number => x !== null);
      const spacing = s.slice(1).map((x, i) => Math.abs(x.entry[0] - (s[i] as Stitch).entry[0]));
      const bites = s.flatMap((x) => [Math.abs(x.entry[2]), x.exit ? Math.abs(x.exit[2]) : 0]);
      out.push({ id: 'tijd_per_steek', label: 'Tijd per steek', value: mean(s.map((x) => (x.tEnd ?? x.tStart) - x.tStart)), unit: 's', target: 'kort' });
      out.push({ id: 'insteekhoek', label: 'Insteekhoek (90° = loodrecht)', value: mean(s.map((x) => x.entryAngle)), unit: '°', target: `≈ ${p.entryAngleIdeal}°` });
      out.push({ id: 'prikkracht', label: 'Kracht bij het prikken (modelwaarde)', value: mean(known(s.map((x) => x.punctureForce))), unit: 'N', target: `≈ ${nl(p.punctureForce, 1)} N loodrecht; schuiner vraagt meer` });
      out.push({ id: 'indrukking', label: 'Indrukking vóór het prikken (modelwaarde)', value: mean(known(s.map((x) => x.punctureDepth))), unit: 'mm', target: `≈ ${nl(indentFor(p, p.punctureForce), 1)} mm loodrecht` });
      out.push({ id: 'passages', label: 'Naaldpassages per steek', value: mean(s.map((x) => x.passes)), unit: 'n', target: '1' });
      out.push({ id: 'diepte', label: 'Steekdiepte', value: mean(s.map((x) => x.depth)), unit: 'mm', target: `< ${p.thickness} mm (niet door het ${this.weefselBlok() ? 'weefsel' : 'kussen'})` });
      out.push({ id: 'steekafstand', label: 'Steekafstand', value: mean(spacing), unit: 'mm', target: `≈ ${p.spacingTarget} mm` });
      out.push({ id: 'randafstand', label: 'Afstand in- en uitsteek tot de wondrand', value: mean(bites), unit: 'mm', target: `≈ ${p.biteTarget} mm` });
      out.push({ id: 'regelmaat', label: 'Regelmaat (variatiecoëfficiënt randafstand)', value: bites.length > 1 ? cv(bites) : null, unit: '%', target: 'laag' });
      out.push({ id: 'piekkracht', label: 'Grootste zijwaartse belasting en draadbelasting van het weefsel (modelwaarde)', value: this.peakForce, unit: 'N', target: `< ${nl(p.tearForce, 1)} N (scheurgrens)` });
      out.push(this.loadMetric());
      out.push(...this.needleMetrics());
      if (this.task === 'T1' && this.opts.needle && this.done) {
        const d = this.drukproef();
        out.push({ id: 'drukproef', label: `Drukproef van de steekgaten bij ${nl(d.druk, 0)} mmHg (modelwaarde)`, value: d.lekken, unit: 'n', target: 'ter informatie; een lekkend gat telt niet als fout', note: [d.melding, ...drukproefRegels(d)].join(' · ') });
        out.push({ id: 'drukproef_model', label: 'Wat de drukproef test', value: null, unit: '–', target: 'ter informatie', note: voorWeefsel(DRUKPROEF_NOTE, this.weefselBlok()) });
      }
      const e = this.errors;
      const r9 = !!this.opts.holder;
      out.push({
        id: 'fouten', label: `Fouten (scheuren, teruggetrokken, geen wondrand gevat, te oppervlakkig, door het ${this.weefselBlok() ? 'weefsel' : 'kussen'}, schachtcontact, draad doorgesneden${r9 ? ', naaldvoerder in het weefsel, draad gebroken' : ''})`,
        value: this.tears + e.zelfde_gat + e.zijde + e.oppervlakkig + e.te_diep + e.schacht + this.cutThroughs + this.jawFaults + this.threadBreaks + this.buried + this.unreachable + this.gevallen + this.teHard, unit: 'n', target: '0',
        note: `scheuren ${this.tears} · teruggetrokken ${e.zelfde_gat} · wondrand niet gevat ${e.zijde} · te oppervlakkig ${e.oppervlakkig} · door het ${this.weefselBlok() ? 'weefsel' : 'kussen'} ${e.te_diep} · schacht ${e.schacht} · draad doorgesneden ${this.cutThroughs} (steek verloren ${e.doorgesneden})${r9 ? ` · naaldvoerder in het weefsel ${this.jawFaults} · draad gebroken ${this.threadBreaks} · naald in het weefsel verdwenen ${this.buried} · naald niet meer te pakken ${this.unreachable}` : ''}${this.naaldPakbaar() ? ` · naald gevallen ${this.gevallen}` : ''}${this.druk && teHardTelt(this.opts.weefsel) ? ` · te hard gedrukt met het pincet ${this.teHard}` : ''} · weggegleden zonder te prikken ${this.skids} (telt niet als fout)`,
      });
    }
    out.push(...this.forcepsMetrics());
    const blok = this.weefselBlok();
    if (blok) out.push({ id: 'weefsel', label: `Weefsel: ${WEEFSEL_NL[blok.naam].naam}`, value: null, unit: '–', target: 'ter informatie', note: weefselNote(blok, this.p) });
    if (this.kussen) out.push({ id: 'weefselmodel', label: this.weefselBlok() ? 'Weefselmodel van het blok' : 'Weefselmodel van het kussen', value: null, unit: '–', target: 'ter informatie', note: voorWeefsel(WEEFSEL_NOTE, this.weefselBlok()) });
    out.push({
      id: 'ruisvloer', label: 'Ruisvloer van de invoer', value: noise, unit: 'mm', target: 'informatief',
      note: 'Muis op een desktop: geen trackingruis. Maten die niet duidelijk boven de ruisvloer uitkomen (zoals tremor) worden niet getoond.',
    });
    return out;
  }
}
