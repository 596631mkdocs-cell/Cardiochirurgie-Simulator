/**
 * Round 5b: the MDO (multidisciplinary meeting) as a decision moment in a case. The options are the same in every
 * case (no option hints at the diagnosis); a case adds its own rules for when an option is defensible, what the team
 * weighs and the considerations per option. Everything clinical in the rules is a placeholder for expert review.
 */
export const MDO_OPTIONS = ['geen_ingreep', 'heroperatie', 'iabp', 'ecmo', 'reintubatie', 'pacemaker'] as const;
export type MdoOption = (typeof MDO_OPTIONS)[number];

export const MDO_LABEL: Record<MdoOption, string> = {
  geen_ingreep: 'Geen ingreep nu: beleid voortzetten of bijsturen, en evalueren',
  heroperatie: 'Re-exploratie op de OK',
  iabp: 'Mechanische ondersteuning: IABP',
  ecmo: 'Mechanische ondersteuning: VA-ECMO',
  reintubatie: 'Reïntubatie',
  pacemaker: 'Definitieve pacemaker',
};

/** Short names, for sentences and the logbook. */
export const MDO_SHORT: Record<MdoOption, string> = {
  geen_ingreep: 'geen ingreep nu',
  heroperatie: 're-exploratie op de OK',
  iabp: 'een IABP',
  ecmo: 'VA-ECMO',
  reintubatie: 'reïntubatie',
  pacemaker: 'een definitieve pacemaker',
};

/** Who comes when the learner calls the team together: the meeting starts when they are at the bed. */
export const MDO_REQUEST_ROLES = ['supervisor', 'chirurg'] as const;

/** What the team asks when the learner called the meeting. */
export const MDO_REQUEST_QUESTION = 'Je hebt het team bijeengeroepen. Welk besluit leg je voor, en waarom?';

/** Simple, transparent keyword check of a rationale (which considerations it names; not a judgement of content). */
export function rationaleCheck(keys: { label: string; words: string[] }[], text: string): { label: string; found: boolean }[] {
  const t = text.toLowerCase();
  return keys.map((k) => ({ label: k.label, found: k.words.some((w) => t.includes(w.toLowerCase())) }));
}

/** Full citations for the guideline abbreviations of the MDO cases and moments (checked by the builder; docs/richtlijnen.md). */
export const MDO_SOURCE_TEXT: Record<string, string> = {
  'ESC/EACTS-VHD 2025': 'Praz F, Borger MA, et al. 2025 ESC/EACTS Guidelines for the management of valvular heart disease. Eur Heart J 2025. doi:10.1093/eurheartj/ehaf194',
  'EACTS/ELSO-PC-ECLS 2020': 'Lorusso R, Whitman G, et al. 2020 EACTS/ELSO/STS/AATS expert consensus on post-cardiotomy extracorporeal life support in adult patients. Eur J Cardiothorac Surg 2021;59:12–53. doi:10.1093/ejcts/ezaa283',
  'EACTS-CPB 2024': '2024 EACTS/EACTAIC/EBCP Guidelines on cardiopulmonary bypass in adult cardiac surgery',
};

/**
 * Round 18A: can the panel (or the team at the bed) follow a rationale at all? A gate before any judgement of the
 * choice, not a judgement of content. The checks run in this order; the first that fails is the verdict:
 * - `leeg`: no words;
 * - `onzin`: too many tokens that are not recognisable words (keyboard mashing, one word repeated);
 * - `te_kort`: too few words to hold a consideration;
 * - `losse_woorden`: no sentence, only loose words (hardly any function words: a list of keywords);
 * - `geen_afweging`: none of the case's considerations is named (only when the case has keywords).
 * All limits are structural (counts of words), not clinical values.
 */
export type RationaleVerdict = 'te_volgen' | 'leeg' | 'onzin' | 'te_kort' | 'losse_woorden' | 'geen_afweging';

/** Fewer words than this cannot hold a consideration and a reason. */
export const RATIONALE_MIN_WORDS = 6;
/** Distinct function words a sentence has at least; a list of keywords has (almost) none. */
const MIN_FUNCTION_WORDS = 2;
/** From this share of unrecognisable tokens on, the text counts as nonsense. */
const NONSENSE_SHARE = 0.3;
/** Below this share of distinct words (with at least NONSENSE_MIN_REPEAT words), one word is repeated: nonsense. */
const DISTINCT_SHARE = 0.4;
const NONSENSE_MIN_REPEAT = 4;
/** A run of this many consonants does not occur in a Dutch word (keyboard rows do: "zxcvghjkl"). */
const MAX_CONSONANT_RUN = 6;
/** Tokens without a vowel up to this length are abbreviations (PVR, LV, CVD); longer ones are not words. */
const MAX_ABBREVIATION = 4;
/** Longer than this is not a word, also not a Dutch compound. */
const MAX_WORD = 35;
/** The same letter this often in a row does not occur in a word. */
const MAX_SAME_LETTER = 3;

/** Common Dutch function words (articles, pronouns, prepositions, conjunctions, auxiliaries, adverbs). */
const FUNCTION_WORDS = new Set([
  'de', 'het', 'een', 'en', 'of', 'maar', 'want', 'dus', 'omdat', 'als', 'dan', 'dat', 'die', 'dit', 'deze', 'wat', 'wie',
  'welke', 'waar', 'waarom', 'hoe', 'is', 'zijn', 'was', 'waren', 'wordt', 'worden', 'werd', 'kan', 'kunnen', 'moet',
  'moeten', 'wil', 'willen', 'zou', 'zouden', 'zal', 'zullen', 'heeft', 'hebben', 'had', 'ik', 'je', 'jij', 'we', 'wij',
  'hij', 'zij', 'ze', 'hem', 'haar', 'ons', 'onze', 'mijn', 'hun', 'zich', 'er', 'hier', 'daar', 'niet', 'geen', 'wel',
  'ook', 'nog', 'al', 'nu', 'toch', 'zo', 'meer', 'minder', 'eerst', 'later', 'sinds', 'in', 'op', 'aan', 'met', 'van',
  'voor', 'na', 'bij', 'tot', 'om', 'te', 'door', 'over', 'onder', 'naar', 'uit', 'zonder', 'tegen', 'ondanks', 'mee',
  'tijdens', 'binnen', 'vanwege', 'daarom', 'daarna', 'eerder', 'zodat', 'terwijl', 'tenzij', 'wanneer', 'alleen', 'veel',
  'weinig', 'alle', 'elke', 'iets', 'niets', 'erg', 'zeer', 'heel',
]);

const VOWEL = /[aeiouyàáâäèéêëìíîïòóôöùúûü]/u;
const LETTERS = /^\p{L}+$/u;

function plausibleWord(w: string): boolean {
  if (!LETTERS.test(w)) return true; // numbers and mixed tokens (7, ScvO2, 160): not judged
  if (w.length > MAX_WORD) return false;
  if (!VOWEL.test(w) && w.length > MAX_ABBREVIATION) return false;
  let run = 0;
  for (const ch of w) {
    run = VOWEL.test(ch) ? 0 : run + 1;
    if (run >= MAX_CONSONANT_RUN) return false;
  }
  return !new RegExp(`(\\p{L})\\1{${MAX_SAME_LETTER - 1}}`, 'u').test(w);
}

/** Round 18A: the gate. `keys` are the case's considerations (empty: that check is skipped). */
export function rationaleQuality(keys: { label: string; words: string[] }[], text: string): RationaleVerdict {
  const words = text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  if (words.length === 0) return 'leeg';
  const odd = words.filter((w) => !plausibleWord(w)).length;
  const distinct = new Set(words).size;
  if (odd / words.length >= NONSENSE_SHARE || (words.length >= NONSENSE_MIN_REPEAT && distinct / words.length < DISTINCT_SHARE)) return 'onzin';
  if (words.length < RATIONALE_MIN_WORDS) return 'te_kort';
  if (new Set(words.filter((w) => FUNCTION_WORDS.has(w))).size < MIN_FUNCTION_WORDS) return 'losse_woorden';
  if (keys.length > 0 && !rationaleCheck(keys, text).some((k) => k.found)) return 'geen_afweging';
  return 'te_volgen';
}

const REASON: Record<Exclude<RationaleVerdict, 'te_volgen'>, string> = {
  leeg: 'er staat geen onderbouwing',
  onzin: 'de tekst bestaat niet uit herkenbare woorden',
  te_kort: `de onderbouwing is te kort (minder dan ${RATIONALE_MIN_WORDS} woorden) om een afweging in te lezen`,
  losse_woorden: 'het zijn losse woorden, geen redenering',
  geen_afweging: 'je noemt geen van de afwegingen die in deze casus spelen; alleen een keuze of een algemene zin is geen onderbouwing',
};

/**
 * Round 18A: what the panel (module, shift) or the team (at the bed) says when it cannot follow the rationale. Names
 * the reason in plain words; never a consideration or keyword of the case.
 */
export function rationaleRejectText(verdict: RationaleVerdict, who: 'panel' | 'team'): string {
  if (verdict === 'te_volgen') return '';
  const subject = who === 'panel' ? 'Het panel' : 'Het team';
  return `${subject} kan je onderbouwing niet volgen: ${REASON[verdict]}. Schrijf een nieuwe onderbouwing: wat zie je, wat weeg je af, en waarom kies je dit boven het alternatief?`;
}
