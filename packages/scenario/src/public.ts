import type { Scenario } from './schema';

/**
 * What a learner may see of a scenario before and during play (round 2): the patient, the shift and the handover —
 * never the title, the learning objectives or the guideline basis, because those name what has to be recognised.
 * The full title stays for the debrief and the review mode.
 */
export interface PublicCard {
  heading: string;
  title: string;
  lines: string[];
}

const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

export function publicCard(s: Scenario): PublicCard {
  const p = s.patient;
  return {
    heading: `${s.id} · ${p.bed}`,
    title: `${cap(p.age_text)}, ${p.procedure}`,
    lines: [`${p.shift}, ${p.clock_start}`, `Voorgeschiedenis: ${p.diagnosis}`],
  };
}

/** The nurse's call at the start of the shift: the story as handed over, without interpretation. */
export function handoverText(s: Scenario): string {
  return s.patient.story;
}

/** Whole-word, case-insensitive search for the scenario's blind terms (used by tests and the review mode). */
export function findBlindTerms(text: string, terms: string[]): string[] {
  return terms.filter((t) => new RegExp(`(?<![\\p{L}\\p{N}-])${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}-])`, 'iu').test(text));
}
