/**
 * Ronde 11.3, meting (geen productcode): het lekmodel per gat, als pure functies. Eenheden: mm, N, s (druk in N/mm²,
 * viscositeit in N·s/mm², dichtheid in tonne/mm³, stroom in mm³/s). Elke waarde in `LekWaarden` is een modelkeuze van de
 * meting (placeholder, geen bron gecontroleerd); in het product horen ze in het register.
 *
 * Het model in drie stappen:
 * 1. Oprekking onder de scheurgrens: e = blijvend · max(0, u − drempel) · F_scheur / k_zijwaarts (mm), met u de grootste
 *    belasting die het gat droeg sinds het ontstond of voor het laatst scheurde, als deel van de grens die erbij hoort
 *    (de scheurkracht voor de naald, de doorsnijkracht voor de draad).
 * 2. Randlengte in rust: P = π · terugveer · w + 2 · (s + e), met w de breedte die de naald maakte (`holeD`) en s de
 *    lengte van de spleet (scheur of doorsnijding; de polylijn van het gat).
 * 3. Drukproef: het gat telt als een rond gat met dezelfde randlengte, dat onder druk p elastisch oprekt:
 *    D(p) = (P / π) · (1 + (1 + ν) · p / E). Met de draad erin (dikte d) is het dicht zolang D(p) ≤ d; de lekdruk is
 *    p_open = E / (1 + ν) · (π·d / P − 1). Is het open, dan stroomt er vloeistof door de ring tussen draad en wand
 *    (laminair, kanaallengte ℓ), in serie met het verlies bij uitstromen.
 */

/** Pressure of 1 mmHg in N/mm² (a unit conversion, not a model value). */
export const MMHG = 133.322e-6;
/** mm³/s to ml/min (a unit conversion). */
export const ML_MIN = 60 / 1000;

export interface LekWaarden {
  /** Part of the needle's width that stays open after the needle is out (0 to 1). */
  terugveer: number;
  /** Load on a hole, as a part of its limit (tear force, cut-through force), below which it does not stretch (0 to 1). */
  rekDrempel: number;
  /** Part of the drag beyond the threshold that stays as a longer hole (0 to 1). */
  rekBlijvend: number;
  /** Pressure of the test (mmHg). */
  proefdruk: number;
  /** Viscosity (N·s/mm²) and density (tonne/mm³) of the test fluid. */
  viscositeit: number;
  dichtheid: number;
  /** Flow above which an open hole counts as leaking (ml/min); below it, it weeps. 0: every open hole leaks. */
  lekDrempel: number;
}

export interface Weefsel {
  /** Young's modulus (N/mm²) and Poisson's ratio of the tissue (register: or.kussen_e_n_mm2, or.kussen_nu). */
  young: number;
  nu: number;
  /** Lateral stiffness of a hole (N/mm; register: or.lateral_k_n_mm) and its tear force with this needle (N). */
  lateralK: number;
  tearForce: number;
  /** Length of the channel behind a hole (mm): here the thickness of the pad. */
  kanaal: number;
}

/** What the pressure test needs of one hole. */
export interface Gat {
  /** Width the needle made (mm): `holeD`. */
  w: number;
  /** Length of the slit (mm): the polyline of a torn or cut-through hole; 0 for a point. */
  spleet: number;
  /** Largest load the hole carried since it was made or last tore, as a part of the limit of that load (0 to 1). */
  piek: number;
  /** Thickness of the thread in the hole (mm); 0 without a thread. */
  draad: number;
}

export type LekKlasse = 'dicht' | 'zweet' | 'lekt';

export interface GatUitslag {
  /** Permanent stretch (mm), edge length at rest (mm), and that length as a part of the thread's circumference. */
  rek: number;
  rand: number;
  pas: number;
  /** Equivalent diameter at rest and under the test pressure (mm). */
  d0: number;
  dProef: number;
  /** Pressure above which the hole opens round the thread (mmHg); 0 when it is open at rest. */
  lekdruk: number;
  /** Free area (mm²) and flow (ml/min) at the test pressure. */
  opening: number;
  stroom: number;
  klasse: LekKlasse;
}

/** Hoop strain of a round hole in a large elastic body under pressure p on its wall (Lamé, plane strain): u/R. */
export const drukRek = (t: Weefsel, p: number) => ((1 + t.nu) * p) / t.young;

/** Laminar flow (mm³/s) through the ring between a wall of diameter D and a thread of diameter d, in series with the exit loss. */
export function ringStroom(D: number, d: number, lengte: number, p: number, w: Pick<LekWaarden, 'viscositeit' | 'dichtheid'>): number {
  if (D <= d || p <= 0) return 0;
  const R = D / 2;
  const r = d / 2;
  const a2 = R * R - r * r;
  // Annulus: R⁴ − r⁴ − (R² − r²)² / ln(R / r); without a thread the last term vanishes (a round tube).
  const shape = r > 0 ? R ** 4 - r ** 4 - (a2 * a2) / Math.log(R / r) : R ** 4;
  const area = Math.PI * a2;
  const viscous = (8 * w.viscositeit * lengte) / (Math.PI * Math.max(shape, 0));
  if (!Number.isFinite(viscous)) return 0;
  // p = viscous · Q + ρ · Q² / (2 A²), solved for Q in the form that does not cancel.
  return (2 * p) / (viscous + Math.sqrt(viscous * viscous + (2 * w.dichtheid * p) / (area * area)));
}

export function gatUitslag(g: Gat, t: Weefsel, w: LekWaarden, druk = w.proefdruk): GatUitslag {
  const p = druk * MMHG;
  const rek = (w.rekBlijvend * Math.max(0, g.piek - w.rekDrempel) * t.tearForce) / t.lateralK;
  const rand = Math.PI * w.terugveer * g.w + 2 * (g.spleet + rek);
  const d0 = rand / Math.PI;
  const dProef = d0 * (1 + drukRek(t, p));
  const pas = g.draad > 0 ? d0 / g.draad : Infinity;
  const lekdruk = g.draad > 0 && d0 < g.draad ? ((t.young / (1 + t.nu)) * (g.draad / d0 - 1)) / MMHG : 0;
  const opening = dProef > g.draad ? (Math.PI * (dProef * dProef - g.draad * g.draad)) / 4 : 0;
  const stroom = ringStroom(dProef, g.draad, t.kanaal, p, w) * ML_MIN;
  const klasse: LekKlasse = opening <= 0 ? 'dicht' : stroom < w.lekDrempel ? 'zweet' : 'lekt';
  return { rek, rand, pas, d0, dProef, lekdruk, opening, stroom, klasse };
}
