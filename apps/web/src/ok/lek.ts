/**
 * Round 11.3: the pressure test after task T1, as pure functions (docs/rondes/ronde-11.md, part D; the measurement of
 * the physics designer in scripts/dev/r11_3/lek.ts). Units: mm, N, s (pressure in N/mm², viscosity in N·s/mm², density
 * in tonne/mm³, flow in mm³/s), shown in mmHg and ml/min. Every value comes from the register (`lekParams`), placeholder.
 *
 * Per hole, from what the sim kept (its width, the length of its slit, the largest load it carried, the thread in it):
 * 1. Permanent stretch below the tear limit: e = rekBlijvend · max(0, u − rekDrempel) · F / k_lateral (mm), with u the
 *    largest load the hole carried since it was made or last tore, as a part of the limit F of that load. The needle and the
 *    thread have each their own limit; the hole keeps the largest stretch of the two (review R11.3, B1): more load never
 *    shortens it.
 * 2. Length of the edge at rest: P = π · terugveer · w + 2 · (s + e), with w the width the needle made and s the slit.
 * 3. Under the test pressure p the hole counts as a round hole with the same edge, stretched elastically:
 *    D(p) = (P / π) · (1 + (1 + ν) · p / E). With the thread in it (thickness d) it is closed while D(p) ≤ d; its leak
 *    pressure is p_open = E / (1 + ν) · (π·d / P − 1). Open, the fluid flows through the ring between thread and wall
 *    (laminar over the thickness of the pad), in series with the loss at the outflow.
 * The test reads; it changes nothing in the attempt.
 */
import { KussenFout } from './kussen';
import { PROTHESE_LEK, PROTHESE_LEK_MEER } from './weefsel';

/** Dutch decimal comma (as the sim writes its numbers). */
const nl = (x: number, d = 1) => x.toFixed(d).replace('.', ',');

/** Pressure of 1 mmHg in N/mm² (a unit conversion, not a model value). */
export const MMHG = 133.322e-6;
/** Seconds per minute, and mm³ per ml: mm³/s to ml/min (unit conversions). */
const S_PER_MIN = 60;
const MM3_PER_ML = 1000;
/** Relative size of a gap that is only the rounding of a circle (a few ulps of a double): a hole that fits the thread is closed. */
const FIT_TOL = 1e-14;
/** Half of a diameter (geometry). */
const HALF = 0.5;
/** Poiseuille's factor for a tube (8 μ ℓ / π R⁴) and its counterpart for the exit loss (ρ Q² / 2 A²): geometry. */
const POISEUILLE = 8;
const EXIT = 2;

/** The values of the pressure test, from the register (round 11.3). */
export interface LekParams {
  /** Part of the needle's width that stays open after the needle is out (0 to 1). */
  terugveer: number;
  /** Load on a hole, as a part of its limit, below which it does not stretch (0 to 1). */
  rekDrempel: number;
  /** Part of the drag beyond the threshold that stays as a longer hole. */
  rekBlijvend: number;
  /** Pressure of the test (mmHg). */
  proefdruk: number;
  /** Viscosity (N·s/mm²) and density (tonne/mm³) of the test fluid. */
  viscositeit: number;
  dichtheid: number;
}

/** The tissue as the pressure test sees it: register values that are there already. */
export interface Weefsel {
  /** Young's modulus (N/mm²) and Poisson's ratio of the pad. */
  young: number;
  nu: number;
  /** Lateral stiffness of a hole (N/mm) and its tear force with this needle (N). */
  lateralK: number;
  tearForce: number;
  /** Length of the channel behind a hole (mm): the thickness of the pad. */
  kanaal: number;
}

/** What the pressure test needs of one hole. */
export interface Gat {
  /** Width the needle made (mm). */
  w: number;
  /** Length of the slit (mm): the polyline of a torn or cut-through hole; 0 for a point. */
  spleet: number;
  /** Largest load the hole carried since it was made or last tore, as a part of the limit of that load (0 to 1). */
  piek: number;
  /** Thickness of the thread in the hole (mm); 0 without a thread. */
  draad: number;
  /** The limit `piek` is a part of (N): the tear force for the needle, the cut-through force for the thread. Default: the tear force. */
  grens?: number;
  /** Review R11.3 (B1): the largest load per source, each as a part of its own limit. When given, the stretch is the largest of them. */
  bronnen?: { piek: number; grens: number }[];
  /** Why no thread lies in it (null or absent: unknown, or a thread lies in it). */
  zonder?: Zonder | null;
  /** The hole comes from a bite the model could not judge (11.2b): no verdict. */
  nietBeoordeeld?: boolean;
}

/** Why no thread lies in a hole: the needle was withdrawn, the bite removed, the stitch lost, or the stitch not finished. */
export type Zonder = 'teruggetrokken' | 'weggehaald' | 'verloren' | 'naald_in';

/** Why a hole leaks: no thread in it, a slit (torn or cut through), stretched, or only the size the needle made. */
export type Oorzaak = 'geen_draad' | 'spleet' | 'oprekking' | 'naald';

export interface GatUitslag {
  /** Permanent stretch (mm) and length of the edge at rest (mm). */
  rek: number;
  rand: number;
  /** Equivalent diameter at rest and under the test pressure (mm). */
  d0: number;
  dProef: number;
  /** Pressure above which the hole opens round the thread (mmHg); 0 when it is open at rest. */
  lekdruk: number;
  /** Free area (mm²) and flow (ml/min) at the test pressure. */
  opening: number;
  stroom: number;
  /** Every opening counts as a leak (a lower limit is a clinical choice, for the experts); a hole of a bite the model could not judge gets no verdict. */
  klasse: 'dicht' | 'lekt' | 'niet_beoordeeld';
  /** For a leaking hole, what made it leak; null when it is closed. */
  oorzaak: Oorzaak | null;
  /** Whether the thread of a completed stitch lies in it, and if not, why. */
  draad: boolean;
  zonder: Zonder | null;
  /** Length of the slit (mm). */
  spleet: number;
}

export interface Drukproef {
  /** The test pressure (mmHg). */
  druk: number;
  gaten: GatUitslag[];
  /** How many holes leak. */
  lekken: number;
  /** The message of the test: how many holes leak, and what the test is and is not. */
  melding: string;
  /** Round 11.4: the material, where it changes what a leak says (a prosthesis leaks from its material). */
  materiaal?: 'prothese';
}

const LABELS: Record<keyof LekParams, string> = {
  terugveer: 'de terugveer van een gat moet tussen 0 en 1 liggen',
  rekDrempel: 'de rekdrempel moet nul of meer zijn en kleiner dan 1',
  rekBlijvend: 'het blijvende deel van de oprekking moet nul of meer zijn',
  proefdruk: 'de proefdruk moet groter dan nul zijn',
  viscositeit: 'de viscositeit van de proefvloeistof moet groter dan nul zijn',
  dichtheid: 'de dichtheid van de proefvloeistof moet groter dan nul zijn',
};

/** Start errors (round 11.3, Q9): a value outside what the model can use names its register id. */
export function checkLek(p: LekParams, ids: Record<keyof LekParams, string>) {
  for (const key of Object.keys(LABELS) as (keyof LekParams)[]) if (!Number.isFinite(p[key])) throw new KussenFout(`De waarde ${p[key]} is geen eindig getal: ${ids[key]}.`);
  const ok: Record<keyof LekParams, boolean> = {
    terugveer: p.terugveer > 0 && p.terugveer <= 1,
    rekDrempel: p.rekDrempel >= 0 && p.rekDrempel < 1,
    rekBlijvend: p.rekBlijvend >= 0,
    proefdruk: p.proefdruk > 0,
    viscositeit: p.viscositeit > 0,
    dichtheid: p.dichtheid > 0,
  };
  for (const key of Object.keys(LABELS) as (keyof LekParams)[]) if (!ok[key]) throw new KussenFout(`${LABELS[key][0]?.toUpperCase()}${LABELS[key].slice(1)} (${p[key]}): ${ids[key]}.`);
}

/** Hoop strain of a round hole in a large elastic body under pressure p on its wall (Lamé, plane strain). */
const drukRek = (t: Weefsel, p: number) => ((1 + t.nu) * p) / t.young;

/** Below this u the shape factor of a ring is taken from its series: the closed form loses all digits to cancellation. */
const SERIES_BELOW = 0.01;
/** Denominators of the series of f(u) = eᵘ + 1 − 2(eᵘ − 1)/u from u² on: u²/6 + u³/12 + u⁴/40 + u⁵/180 (analysis). */
const SERIES = [6, 12, 40, 180];

/**
 * Shape factor of the ring between a wall of radius R and a thread of radius r, over r⁴: with u = 2 ln(R / r),
 * (R⁴ − r⁴ − (R² − r²)² / ln(R / r)) / r⁴ = (eᵘ − 1) · f(u). For a narrow ring the closed form cancels; the series does not.
 */
function annulus(u: number): number {
  const f = u < SERIES_BELOW ? SERIES.reduce((a, den, k) => a + u ** (k + 2) / den, 0) : Math.exp(u) + 1 - (2 * Math.expm1(u)) / u;
  return Math.expm1(u) * f;
}

/** Laminar flow (mm³/s) through the ring between a wall of diameter D and a thread of diameter d, in series with the exit loss. */
function ringStroom(D: number, d: number, lengte: number, p: number, w: Pick<LekParams, 'viscositeit' | 'dichtheid'>): number {
  if (D <= d || p <= 0) return 0;
  const R = D * HALF;
  const r = d * HALF;
  const a2 = (R - r) * (R + r);
  const shape = r > 0 ? r ** 4 * annulus(Math.log1p((R - r) / r) * 2) : R ** 4;
  const area = Math.PI * a2;
  const viscous = (POISEUILLE * w.viscositeit * lengte) / (Math.PI * Math.max(shape, 0));
  if (!Number.isFinite(viscous)) return 0;
  // p = viscous · Q + ρ · Q² / (2 A²), solved for Q in the form that does not cancel.
  return (EXIT * p) / (viscous + Math.sqrt(viscous * viscous + (EXIT * w.dichtheid * p) / (area * area)));
}

/** The verdict on one hole at pressure `druk` (mmHg; the test pressure of the register unless given). */
export function gatUitslag(g: Gat, t: Weefsel, w: LekParams, druk = w.proefdruk): GatUitslag {
  const p = druk * MMHG;
  const rekVan = (piek: number, grens: number) => (w.rekBlijvend * Math.max(0, piek - w.rekDrempel) * grens) / t.lateralK;
  const rek = g.bronnen && g.bronnen.length > 0 ? Math.max(...g.bronnen.map((b) => rekVan(b.piek, b.grens))) : rekVan(g.piek, g.grens ?? t.tearForce);
  const rand = Math.PI * w.terugveer * g.w + 2 * (g.spleet + rek);
  const d0 = rand / Math.PI;
  const dProef = d0 * (1 + drukRek(t, p));
  // One comparison for class, leak pressure, opening and flow (review R11.3, B5). A hole as long as the thread is thick is
  // closed at no pressure and opens above it; the rounding of the circle (a few ulps) is not a gap.
  const threaded = g.draad > 0;
  const openAtRest = threaded ? d0 > g.draad * (1 + FIT_TOL) : rand > 0;
  const lekdruk = threaded && !openAtRest ? Math.max(0, ((t.young / (1 + t.nu)) * (g.draad / d0 - 1)) / MMHG) : 0;
  const isOpen = openAtRest || (threaded && druk > lekdruk);
  const opening = isOpen ? Math.max(0, (Math.PI * (dProef * dProef - g.draad * g.draad)) / 4) : 0;
  const stroom = isOpen ? (ringStroom(dProef, g.draad, t.kanaal, p, w) * S_PER_MIN) / MM3_PER_ML : 0;
  const klasse = g.nietBeoordeeld ? 'niet_beoordeeld' : isOpen ? 'lekt' : 'dicht';
  // The hole as the needle alone made it, under the same pressure: if that leaks round the thread, the needle made the leak
  // (tegenlezing T2); only otherwise do a slit or the stretch.
  const needleOnly = w.terugveer * g.w * (1 + drukRek(t, p));
  const oorzaak: Oorzaak | null = klasse !== 'lekt' ? null : g.draad <= 0 ? 'geen_draad' : needleOnly > g.draad ? 'naald' : g.spleet > 0 ? 'spleet' : 'oprekking';
  return { rek, rand, d0, dProef, lekdruk, opening, stroom, klasse, oorzaak, draad: g.draad > 0, zonder: g.draad > 0 ? null : (g.zonder ?? null), spleet: g.spleet };
}

/** What the test is and is not (Q6): said with every result, in the panel and in the debrief. */
export const DRUKPROEF_NOTE = 'Alleen de steekgaten zijn getest: de wondlijn tussen de steken telt als dicht tot ronde 12 de draad als touw bouwt. De proefdruk is een lage druk op een oefenkussen, geen bloeddruk. Een schuine insteek of herhaald wrikken lekt in dit model niet op zichzelf, alleen als het het gat zijwaarts belastte. Een gescheurd of doorgesneden gat telt als rond gat met dezelfde rand: de stroom erdoor is een bovengrens. Elke opening telt als lek; terugveer, rekdrempel, blijvende rek, proefdruk, viscositeit en dichtheid zijn placeholders zonder bron. "Dicht in deze proef" zegt niets over een echte naad.';

/** The pressure test of all holes of an attempt. */
export function drukproef(gaten: Gat[], t: Weefsel, w: LekParams, materiaal?: 'prothese'): Drukproef {
  const uit = gaten.map((g) => gatUitslag(g, t, w));
  const lekken = uit.filter((u) => u.klasse === 'lekt').length;
  const open = uit.filter((u) => u.klasse === 'niet_beoordeeld').length;
  const n = uit.length - open;
  const telGaten = (k: number) => `${k} ${k === 1 ? 'gat' : 'gaten'}`;
  const head = `Drukproef (${nl(w.proefdruk, 0)} mmHg): `;
  const rest = open > 0 ? `${telGaten(open)} niet beoordeeld (een hap die het model niet kon beoordelen)` : '';
  const melding = uit.length === 0
    ? `${head}er zijn geen steekgaten om te testen.`
    : n === 0
    ? `${head}${rest}; geen uitslag.`
    : `${head}${lekken} van de ${telGaten(n)} ${lekken === 1 ? 'lekt' : 'lekken'}${lekken === 0 ? `; ${open > 0 ? 'de beoordeelde' : 'alle'} gaten zijn dicht in deze proef` : ''}${rest ? `; ${rest}` : ''}.`;
  return { druk: w.proefdruk, gaten: uit, lekken, melding, ...(materiaal ? { materiaal } : {}) };
}

const WHY: Record<Oorzaak, string> = {
  geen_draad: 'er ligt geen draad in',
  spleet: 'het gat is gescheurd of doorgesneden',
  oprekking: 'het gat is blijvend opgerekt doordat de naald of de draad het zijwaarts belastte',
  naald: 'het gat zoals deze naald het maakt is groter dan de draad dicht kan houden: dat komt van de naald, niet van de techniek',
};

/** Why no thread lies in a hole (tegenlezing T1). */
const ZONDER: Record<Zonder, string> = {
  teruggetrokken: 'er ligt geen draad in: de naald werd teruggetrokken',
  weggehaald: 'er ligt geen draad in: de hap werd weggehaald',
  verloren: 'er ligt geen draad in: de steek ging verloren (draad doorgesneden of gebroken)',
  naald_in: 'er ligt nog geen draad in: de steek was niet af toen de taak eindigde',
};

function why(u: GatUitslag, materiaal?: 'prothese'): string {
  const o = u.oorzaak as Oorzaak;
  // Round 11.4 (decision 3): a prosthesis leaks from its material, not from the technique or the needle.
  if (o === 'naald' && materiaal === 'prothese') return u.rek > 0 || u.spleet > 0 ? PROTHESE_LEK_MEER : PROTHESE_LEK;
  if (o === 'geen_draad') return `${u.zonder ? ZONDER[u.zonder] : WHY.geen_draad}${u.spleet > 0 ? '; het gat is bovendien gescheurd of doorgesneden' : ''}`;
  if (o === 'naald' && (u.rek > 0 || u.spleet > 0)) return `${WHY.naald}; het gat is daarbij ook opgerekt of gescheurd`;
  return WHY[o];
}

/** A pressure or a flow in the lines: a positive value never reads as nothing (review R11.3, B4). */
function maat(x: number, eenheid: string, d: number): string {
  // The smallest value the digits can show: a one in the last place.
  const kleinste = Number(`0.${'0'.repeat(d - 1)}1`);
  if (x > 0 && nl(x, d) === nl(0, d)) return `< ${nl(kleinste, d)} ${eenheid}`;
  return `${x === 0 ? '0' : nl(x, d)} ${eenheid}`;
}
/** Display only: below this a pressure shows two decimals, above it one; below one ml/min the flow shows two. */
const FINE_BELOW_MMHG = 100;
const FINE_BELOW_ML = 1;
const mmHg = (x: number) => maat(x, 'mmHg', x < FINE_BELOW_MMHG ? 2 : 1);
const mlMin = (x: number) => maat(x, 'ml/min', x < FINE_BELOW_ML ? 2 : 1);

/** One line per hole, the same in the panel and in the debrief (Q5): of a judged hole always the leak pressure and the flow. */
export function drukproefRegels(d: Drukproef): string[] {
  return d.gaten.map((u, i) => {
    const head = `Gat ${i + 1}`;
    if (u.klasse === 'niet_beoordeeld') return `${head}: niet beoordeeld: deze hap kwam uit een vastgehouden rand ver van het getekende gat uit; of en waar ze de andere rand raakte, kan het model niet zeggen.`;
    if (u.klasse === 'dicht') return `${head}: dicht in deze proef; lekt boven ${mmHg(u.lekdruk)} (modelwaarde) · stroom ${mlMin(u.stroom)}.`;
    return `${head}: lekt bij ${nl(d.druk, 0)} mmHg · lekdruk ${mmHg(u.lekdruk)}${u.lekdruk === 0 ? ' (open in rust)' : ''} · ${mlMin(u.stroom)} (modelwaarde): ${why(u, d.materiaal)}.`;
  });
}
