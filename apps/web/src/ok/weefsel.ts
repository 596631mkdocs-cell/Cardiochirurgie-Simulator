/**
 * Round 11.4: different tissues (docs/rondes/ronde-11.md, part E). A tissue is a block of that material with values of
 * its own: thickness, stiffness, puncture, cutting and tear force, lateral stiffness, cut-through force, blanching and how
 * far a needle hole springs back (11.3). The physics does not change: the same handling hits another limit. Every value
 * comes from the register (placeholder, own model choice); the pad is the existing profile, with its existing ids.
 */
import { defaultRegister } from '@dsim/parameters';
import { KussenFout } from './kussen';
import { KUSSEN_IDS, LEK_IDS, OR_PARAM_IDS } from './params';
import { withNeedle, type NeedleScaling, type NeedleSpec } from './needles';
import type { OrParams } from './sim';

export type WeefselId = 'kussen' | 'atrium' | 'aorta' | 'prothese';

/** The tissues the learner can choose before T0 and T1, the pad first (the default). */
export const WEEFSELS: WeefselId[] = ['kussen', 'atrium', 'aorta', 'prothese'];

/** The values of one tissue. */
export interface WeefselProfiel {
  /** Thickness of the block (mm). */
  thickness: number;
  /** Young's modulus (N/mm²). */
  young: number;
  punctureForce: number;
  cuttingForce: number;
  frictionPerMm: number;
  lateralK: number;
  tearForce: number;
  cutThroughForce: number;
  blanchForce: number;
  /** The part of the width of a needle hole that stays open when the needle is out (round 11.3). */
  terugveer: number;
}

/** A chosen tissue: its name, its values and whether it blanches (a prosthesis does not: colour change belongs to living tissue). */
export interface WeefselKeuze {
  naam: WeefselId;
  profiel: WeefselProfiel;
  verbleekt: boolean;
}

/** Whether a tissue blanches where it is pressed too hard (a property of the material, not a value of the model). */
const VERBLEEKT: Record<WeefselId, boolean> = { kussen: true, atrium: true, aorta: true, prothese: false };

/**
 * Round 10.3 (A358): whether pressing too hard with the forceps is a fault in a tissue. In the prosthesis the limit is reached
 * after a fraction of a millimetre, almost at a touch: there it does not count.
 */
const TE_HARD_TELT: Record<WeefselId, boolean> = { kussen: true, atrium: true, aorta: true, prothese: false };
export const teHardTelt = (k: WeefselKeuze | null | undefined): boolean => TE_HARD_TELT[k ? k.naam : 'kussen'];

/** The words for a tissue: its name, and where a consequence happened ("in de aorta"). */
export const WEEFSEL_NL: Record<WeefselId, { naam: string; titel: string; in: string }> = {
  kussen: { naam: 'oefenkussen', titel: 'Oefenkussen', in: 'in het oefenkussen' },
  atrium: { naam: 'dun atrium', titel: 'Dun atrium', in: 'in het dunne atrium' },
  aorta: { naam: 'kwetsbare aorta', titel: 'Kwetsbare aorta', in: 'in de kwetsbare aorta' },
  prothese: { naam: 'prothese', titel: 'Prothese', in: 'in de prothese' },
};

/** The colour of each tissue in the 3D view, to tell them apart (the colour means nothing else; the panel says the tissue in words). */
export const WEEFSEL_KLEUR: Record<WeefselId, string> = {
  kussen: '#b8524f',
  atrium: '#d9908a',
  aorta: '#a8603f',
  prothese: '#c9c3b6',
};

const SUFFIX: Record<keyof WeefselProfiel, string> = {
  thickness: 'dikte_mm',
  young: 'e_n_mm2',
  punctureForce: 'prik_n',
  cuttingForce: 'snij_n',
  frictionPerMm: 'wrijving_n_mm',
  lateralK: 'zijwaarts_n_mm',
  tearForce: 'scheur_n',
  cutThroughForce: 'doorsnij_n',
  blanchForce: 'verbleek_n',
  terugveer: 'terugveer',
};

/** The name of each value for the learner and in messages. */
export const WEEFSEL_VELD_NL: Record<keyof WeefselProfiel, string> = {
  thickness: 'dikte',
  young: 'stijfheid E',
  punctureForce: 'prikkracht',
  cuttingForce: 'snijkracht',
  frictionPerMm: 'wrijving',
  lateralK: 'zijwaartse stijfheid',
  tearForce: 'scheurkracht',
  cutThroughForce: 'doorsnijkracht',
  blanchForce: 'verbleekkracht',
  terugveer: 'terugveer',
};

/** The values of a profile, in the order of the table above. */
const VELDEN = Object.keys(SUFFIX) as (keyof WeefselProfiel)[];

/** Register id per value of each tissue: the pad has the existing ids, the others `or.weefsel_<tissue>_<value>`. */
export const WEEFSEL_IDS: Record<WeefselId, Record<keyof WeefselProfiel, string>> = {
  kussen: {
    thickness: OR_PARAM_IDS.thickness,
    young: KUSSEN_IDS.young,
    punctureForce: OR_PARAM_IDS.punctureForce,
    cuttingForce: OR_PARAM_IDS.cuttingForce,
    frictionPerMm: OR_PARAM_IDS.frictionPerMm,
    lateralK: OR_PARAM_IDS.lateralK,
    tearForce: OR_PARAM_IDS.tearForce,
    cutThroughForce: OR_PARAM_IDS.cutThroughForce,
    blanchForce: OR_PARAM_IDS.blanchForce,
    terugveer: LEK_IDS.terugveer,
  },
  atrium: idsVan('atrium'),
  aorta: idsVan('aorta'),
  prothese: idsVan('prothese'),
};

function idsVan(naam: string): Record<keyof WeefselProfiel, string> {
  const out = {} as Record<keyof WeefselProfiel, string>;
  for (const v of VELDEN) out[v] = `or.weefsel_${naam}_${SUFFIX[v]}`;
  return out;
}

/** The profile of a tissue from the register. */
export function weefselKeuze(naam: WeefselId): WeefselKeuze {
  const reg = defaultRegister();
  const profiel = {} as WeefselProfiel;
  for (const v of VELDEN) {
    const e = reg.byId.get(WEEFSEL_IDS[naam][v])?.[0];
    if (!e) throw new Error(`Parameter ontbreekt in het register: ${WEEFSEL_IDS[naam][v]}`);
    profiel[v] = e.value;
  }
  return { naam, profiel, verbleekt: VERBLEEKT[naam] };
}

/** The fields of `OrParams` a tissue sets. */
const OR_VELDEN = ['thickness', 'punctureForce', 'cuttingForce', 'frictionPerMm', 'lateralK', 'tearForce', 'cutThroughForce', 'blanchForce'] as const;

/**
 * The parameters of a task in this tissue: the values of the profile over the register values, and the stiffness of the
 * pad outside the work area (`indentK1`, `indentK2`) scaled with the stiffness of the tissue relative to the pad, so that
 * inside and outside the work area the same tissue holds. For the pad itself nothing changes.
 */
export function weefselParams(p: OrParams, k: WeefselKeuze): OrParams {
  const f = k.profiel;
  const ratio = f.young / weefselKeuze('kussen').profiel.young;
  const out: OrParams = { ...p, indentK1: p.indentK1 * ratio, indentK2: p.indentK2 * ratio };
  for (const v of OR_VELDEN) out[v] = f[v];
  return out;
}

/** The register id and the name of a value, for a message. */
const veld = (naam: WeefselId, v: keyof WeefselProfiel) => `${WEEFSEL_VELD_NL[v]} (${v}; ${WEEFSEL_IDS[naam][v]})`;

/**
 * Whether the values of a profile are possible (finite, above zero, a spring back in (0, 1]); an error with the register
 * id otherwise (lesson 11).
 */
export function checkProfiel(naam: WeefselId, f: WeefselProfiel): void {
  for (const v of VELDEN) {
    const x = f[v] as unknown;
    if (typeof x !== 'number') throw new KussenFout(`Het weefsel ${naam} mist een getal voor de ${veld(naam, v)}.`);
    if (!(x > 0) || !Number.isFinite(x)) throw new KussenFout(`De ${veld(naam, v)} van het weefsel ${naam} moet een getal groter dan nul zijn (${x}).`);
  }
  if (f.terugveer > 1) throw new KussenFout(`De ${veld(naam, 'terugveer')} van het weefsel ${naam} ligt buiten (0, 1] (${f.terugveer}).`);
}

/**
 * Whether the block fits the pad: thicker than the shallowest bite and the same-hole distance, a top layer thinner than
 * half the thickness, and the hold depth inside it. The error names the register id of the thickness.
 */
export function checkDikte(naam: WeefselId, dikte: number, grens: { minDepth: number; sameHole: number; topLayer: number; holdDepth: number }): void {
  const id = veld(naam, 'thickness');
  if (!(dikte > grens.minDepth)) throw new KussenFout(`De ${id} van het weefsel ${naam} (${dikte} mm) moet groter zijn dan de kleinste diepte van een hap (${grens.minDepth} mm): ${OR_PARAM_IDS.minDepth}.`);
  if (!(dikte > grens.sameHole)) throw new KussenFout(`De ${id} van het weefsel ${naam} (${dikte} mm) moet groter zijn dan de afstand voor hetzelfde gat (${grens.sameHole} mm): ${OR_PARAM_IDS.sameHole}.`);
  if (!(grens.topLayer < dikte / 2)) throw new KussenFout(`De ${id} van het weefsel ${naam} (${dikte} mm) laat de toplaag van het kussen (${grens.topLayer} mm) niet toe: ${KUSSEN_IDS.topLayer}.`);
  if (grens.holdDepth > dikte) throw new KussenFout(`De ${id} van het weefsel ${naam} (${dikte} mm) is dunner dan de houddiepte van het kussen (${grens.holdDepth} mm): ${KUSSEN_IDS.holdDepth}.`);
}

/**
 * Whether the parameters of a task are those of the tissue with the needle's scaling on top (a replay must not mix them
 * up): the profile goes over the register values first and the needle scales the forces after, as the app builds them.
 */
export function checkParams(k: WeefselKeuze, p: OrParams, needle?: NeedleSpec, schaal?: NeedleScaling): void {
  const f = k.profiel;
  const met = { ...p, thickness: f.thickness, punctureForce: f.punctureForce, cuttingForce: f.cuttingForce, frictionPerMm: f.frictionPerMm, lateralK: f.lateralK, tearForce: f.tearForce, cutThroughForce: f.cutThroughForce, blanchForce: f.blanchForce };
  // Review R11.4 (B3): with the scaling the parameters were made with (an export carries it); today's register only when there is none.
  const want = needle ? withNeedle(met, needle, schaal) : met;
  for (const v of OR_VELDEN) {
    if (p[v] !== want[v]) throw new KussenFout(`De parameters van de poging (${veld(k.naam, v)}: ${p[v]}) passen niet bij het weefsel ${k.naam} (${want[v]}).`);
  }
}

/** The block of a tissue as the export writes it, read back with the reason when it cannot be used (format 7). */
export function leesWeefselBlok(blok: unknown): WeefselKeuze {
  if (!blok || typeof blok !== 'object') throw new Error('Deze export noemt geen weefsel dat het formaat 7 vraagt: het blok "weefsel" ontbreekt.');
  const b = blok as { naam?: unknown; profiel?: unknown; verbleekt?: unknown };
  const naam = b.naam as WeefselId;
  if (typeof naam !== 'string' || !WEEFSELS.includes(naam) || naam === 'kussen') throw new Error(naam === 'kussen' ? 'Deze export heeft een blok "weefsel" voor het oefenkussen: een poging op het kussen heeft geen blok en heeft niet het formaat 7.' : `Deze export noemt een weefsel dat de OK-simulator niet kent: ${String(b.naam)} (bekend: ${WEEFSELS.filter((w) => w !== 'kussen').join(', ')}).`);
  if (!b.profiel || typeof b.profiel !== 'object') throw new Error(`Deze export kan niet worden nagespeeld: de waarden van het weefsel ${naam} ontbreken.`);
  if (typeof b.verbleekt !== 'boolean') throw new Error(`Deze export kan niet worden nagespeeld: bij het weefsel ${naam} staat niet of het verbleekt (verbleekt).`);
  // Review R11.4 (B5): whether a tissue blanches is a property of the material, not a free value: a prothesis that blanches (or an aorta that does not) is a contradiction.
  if (b.verbleekt !== VERBLEEKT[naam]) throw new Error(`Deze export kan niet worden nagespeeld: het weefsel ${naam} ${VERBLEEKT[naam] ? 'verbleekt' : 'verbleekt niet'}, maar de export zegt dat het ${b.verbleekt ? 'verbleekt' : 'niet verbleekt'} (verbleekt).`);
  const profiel = {} as WeefselProfiel;
  for (const v of VELDEN) profiel[v] = (b.profiel as Record<string, number>)[v] as number;
  try {
    checkProfiel(naam, profiel);
  } catch (e) {
    throw new Error(`Deze export kan niet worden nagespeeld: ${e instanceof Error ? e.message : 'de waarden van het weefsel kloppen niet.'}`);
  }
  return { naam, profiel, verbleekt: b.verbleekt };
}

/** Dutch decimal comma. */
const nl = (x: number, d = 1) => x.toFixed(d).replace('.', ',');

/**
 * What the panel and the debrief say about the tissue (W9): a block of that material, not a real wall; what is not
 * modelled; the limits with their numbers; whether it blanches; and that every value is a placeholder without a source.
 * Review R11.4 (B4): the limits are those of this attempt (`p`: the profile with the needle's scaling on top, what the
 * physics uses and the messages name); the values of the tissue itself, before the needle, stand apart as its basis.
 */
export function weefselNote(k: WeefselKeuze, p?: Pick<OrParams, 'thickness' | 'punctureForce' | 'lateralK' | 'tearForce' | 'cutThroughForce' | 'blanchForce'>): string {
  const f = k.profiel;
  const e = p ?? f;
  const verbleek = k.verbleekt
    ? `Het weefsel verbleekt waar je het te hard indrukt (verbleekgrens ${nl(e.blanchForce)} N).`
    : 'Een prothese verbleekt niet: er is hier geen kleursignaal van te hard drukken, alleen de krachtbalk.';
  const basis = p ? ` De naald schaalt de krachten van het weefsel; de basis van het weefsel zelf, zonder naald: prikkracht ${nl(f.punctureForce)} N, scheurkracht ${nl(f.tearForce)} N, doorsnijkracht ${nl(f.cutThroughForce)} N.` : '';
  return `${WEEFSEL_NL[k.naam].titel}: een blok van dat materiaal van ${nl(e.thickness)} mm dik, geen echte wand. Een steek door de volle wanddikte, lagen (een prothese op weefsel) en bloed zijn niet gemodelleerd. Grenzen van dit weefsel met deze naald (modelwaarden): prikkracht ${nl(e.punctureForce)} N, zijwaartse stijfheid ${nl(e.lateralK)} N/mm, scheurkracht ${nl(e.tearForce)} N, doorsnijkracht ${nl(e.cutThroughForce)} N, stijfheid E ${nl(f.young, 3)} N/mm², een naaldgat veert tot ${nl(f.terugveer, 2)} van zijn breedte terug.${basis} ${verbleek} Alle waarden zijn placeholders zonder bron (eigen modelkeuze), door geen expert beoordeeld.`;
}

/** What the debrief says about a hole in the prosthesis that leaks without the technique being at fault (decision 3 of 11 December). */
export const PROTHESE_LEK = 'het gat zoals deze prothese het laat staan is groter dan de draad dicht kan houden: dat komt van het materiaal, niet van de techniek; het gaat om een niet-poreuze prothese zonder dichtingsmiddel, en dat is nog niet met een bron nagekeken';

/** Same, for a hole of the prosthesis that the technique also stretched or tore: the material leaks anyway, the technique made it worse. */
export const PROTHESE_LEK_MEER = 'dit gat lekte in een prothese al zonder fout (het veert niet terug: dat komt van het materiaal), maar is daarbij ook opgerekt of gescheurd door de techniek, en dat maakt het lek groter; het gaat om een niet-poreuze prothese zonder dichtingsmiddel, en dat is nog niet met een bron nagekeken';

/**
 * Text about the pad, said for another tissue: "het kussen" becomes "het weefsel" (the panel and the debrief must not call
 * a prosthesis a pad). For the pad (no block) the text is returned as it is.
 */
export function voorWeefsel(text: string, k: WeefselKeuze | null): string {
  if (!k) return text;
  return text.replace(/\bHet kussen\b/g, 'Het weefsel').replace(/\bhet kussen\b/g, 'het weefsel').replace(/\bhet getekende kussen\b/g, 'het getekende weefsel').replace(/\boefenkussen\b/g, 'blok van dat weefsel');
}

/** Whether a tissue blanches under load (the pad and every attempt without a block: yes). */
export function verbleekt(k: WeefselKeuze | null | undefined): boolean {
  return k ? k.verbleekt : true;
}

/** The instruction of task T0 on the screen (the pad as the text says it; `voorWeefsel` puts another tissue in its place). */
export const T0_INSTRUCTIE = 'Raak met de naaldpunt de gele doelen aan, één voor één. Aanraken deukt het kussen in; wie doordrukt tot de prikgrens, prikt erin.';

/** The help line for dragging (the valve in the mitral task, the pad otherwise). */
export const SLEPEN_TEKST = (ma: boolean): string => `de actieve hand bewegen over ${ma ? 'de klep' : 'het kussen'} (muisknop ingedrukt)${ma ? '; bij de landmarks: klikken' : ''}`;
