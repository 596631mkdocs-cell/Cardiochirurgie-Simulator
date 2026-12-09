// Round 6b-A.4 (S9b), review R6b-A.4 B5: does a calibration question respond to a register value? The protocol
// (docs/kalibratie/R6-vooraf-vastgelegd.md, "Hoe we vergelijken") calibrates on the main answer and, where a question
// asks for them (`tijden`), on "begint na" and "maximaal na". All three count here, so that dropping a question says
// which answers were weighed.
import type { Scenario } from '@dsim/scenario';
import { scenarioById } from '../index';
import { momentVan, voorspel, type KalibratieVraag, type Voorspelling } from '../kalibratie';
import { DREMPEL, casusMet, ongeldig } from './r6bA4-analyse';

/** Structural: the first simulation step (s); a question moment there means the case starts past it. */
const EERSTE_STAP_S = 1;
/**
 * The protocol counts a time with a width of at least one minute (z = shift / width): a shift in "begint na" or
 * "maximaal na" counts only when it is also at least this many minutes. Structural, from the protocol, not clinical.
 */
export const TIJD_MIN_MIN = 1;

export type Veld = 'waarde' | 'begin_min' | 'maximaal_min';
/** The answers of a question the calibration weighs. */
export function velden(q: KalibratieVraag): Veld[] {
  return q.tijden ? ['waarde', 'begin_min', 'maximaal_min'] : ['waarde'];
}

/**
 * The relative shift of one answer. A time is measured against at least TIJD_MIN_MIN, like the width of the protocol
 * (tegenlezing T6, PR #53): a reference of one simulation step would otherwise turn a shift to 39 minutes into 2354×.
 */
export function verschuiving(veld: Veld, ref: number | null, x: number | null): number {
  if (x === null || ref === null) return x === ref ? 0 : Number.POSITIVE_INFINITY;
  if (veld !== 'waarde') {
    if (Math.abs(x - ref) < TIJD_MIN_MIN) return 0;
    return Math.abs(x - ref) / Math.max(Math.abs(ref), TIJD_MIN_MIN);
  }
  if (ref === 0) return x === 0 ? 0 : Number.POSITIVE_INFINITY;
  return Math.abs(x - ref) / Math.abs(ref);
}

export interface Reactie {
  /** The largest relative shift over the weighed answers and both bounds. */
  grootste: number;
  /** Per answer, the largest relative shift over both bounds. */
  per_veld: Partial<Record<Veld, number>>;
}

const cache = new Map<string, Reactie>();
let refs = new Map<string, Voorspelling>();
function referentie(q: KalibratieVraag): Voorspelling {
  const r = refs.get(q.id) ?? voorspel(q);
  refs.set(q.id, r);
  return r;
}

/**
 * How far the model answer of a question moves at the bounds of a value, measured from the answer at the register
 * value (so that a U-shaped response counts too, tegenlezing T5). A bound at which the case already starts past the
 * question's moment does not count: the question's premise ("at MAP 60") does not hold there (tegenlezing T3). Nor
 * does a bound the model refuses or that breaks the validity rule of the analysis (review R6b-A.4 B1, B2).
 */
export function reactie(q: KalibratieVraag, id: string, bereik: [number, number]): Reactie {
  const key = `${q.id}:${JSON.stringify(q.model)}:${id}:${bereik.join(',')}`;
  const known = cache.get(key);
  if (known) return known;
  const ref = referentie(q);
  const per_veld: Partial<Record<Veld, number>> = {};
  for (const v of bereik) {
    const aanpassen = (s: Scenario) => casusMet(s, [{ id, value: v }]);
    // The validity rule of the analysis (review R6b-A.4 B2), on the case as the question runs it.
    if (ongeldig(aanpassen(scenarioById(q.model.casus) as Scenario), [{ id, value: v }])) continue;
    let t0: number | null;
    let x: Voorspelling;
    try {
      t0 = momentVan(q, aanpassen);
      if (t0 === null || t0 <= EERSTE_STAP_S) continue;
      x = voorspel(q, aanpassen);
    } catch {
      continue; // a bound the model refuses gives no answer, like in the analysis (review R6b-A.4 B1)
    }
    for (const veld of velden(q)) per_veld[veld] = Math.max(per_veld[veld] ?? 0, verschuiving(veld, ref[veld], x[veld]));
  }
  const r = { grootste: Math.max(0, ...Object.values(per_veld)), per_veld };
  cache.set(key, r);
  return r;
}

/** A question responds to a value when one of its weighed answers moves at least DREMPEL at a bound. */
export function reageert(q: KalibratieVraag, id: string, bereik: [number, number]): boolean {
  return reactie(q, id, bereik).grootste >= DREMPEL;
}

/** For tests: forget the cached reference answers (the model of a test may differ). */
export function vergeet(): void {
  cache.clear();
  refs = new Map();
}
