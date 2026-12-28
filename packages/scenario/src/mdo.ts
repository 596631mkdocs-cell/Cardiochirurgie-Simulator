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
 * - `onzin`: too many of the content tokens are not recognisable words (keyboard mashing), or one word is repeated;
 * - `te_kort`: too few words, or too few distinct content words, to hold a consideration (numbers are not words);
 * - `losse_woorden`: no sentence, only loose words: no function word at all, or one without any punctuation that links
 *   parts (telegram style with ";", ":" or "," and one linking word such as "ondanks" does pass);
 * - `geen_afweging`: none of the case's considerations is named (only when the case has keywords). A keyword counts
 *   only as a word (see `gateHits`), and keywords that are part of an option label, generic or a bare number do not
 *   count, so repeating the choice is not a consideration.
 * All limits are structural (counts of words and letters), not clinical values.
 */
export type RationaleVerdict = 'te_volgen' | 'leeg' | 'onzin' | 'te_kort' | 'losse_woorden' | 'geen_afweging';

/** Fewer words than this cannot hold a consideration and a reason. */
export const RATIONALE_MIN_WORDS = 6;
/** Fewer distinct content words (not a function word, at least MIN_CONTENT_LENGTH characters) than this: too short. */
const MIN_CONTENT_WORDS = 3;
const MIN_CONTENT_LENGTH = 3;
/** From this share of unrecognisable tokens among the content tokens on, the text counts as nonsense. */
const NONSENSE_SHARE = 0.3;
/** Below this share of distinct words (with at least NONSENSE_MIN_REPEAT words), one word is repeated: nonsense. */
const DISTINCT_SHARE = 0.4;
const NONSENSE_MIN_REPEAT = 4;
/** A run of this many consonants does not occur in a Dutch word (keyboard rows do: "zxcvghjkl"). */
const MAX_CONSONANT_RUN = 6;
/** Tokens without a vowel written in capitals up to this length are abbreviations (PVR, LV, CVD). */
const MAX_ABBREVIATION = 4;
/** Longer than this is not a word, also not a Dutch compound. */
const MAX_WORD = 35;
/** The same letter this often in a row does not occur in a word. */
const MAX_SAME_LETTER = 3;
/** Keywords up to this length count only as a whole word ("ok" not in "ook", "act" not in "exact"). */
const KEY_WHOLE_WORD = 3;
/** Keywords of this length count at the start or end of a word ("klep" in "hartklep"); longer ones anywhere
 *  (Dutch compounds: "drain" in "drainproductie"). */
const KEY_EDGE = 4;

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

/** Lower-case tokens without a vowel that are still words: units and abbreviations as clinicians type them. */
const NO_VOWEL_WORDS = new Set([
  'ml', 'mg', 'kg', 'mm', 'cm', 'h', 's', 'n', 't', 'mmhg', 'ddd', 'vvi', 'ecg', 'ekg', 'ct', 'lv', 'rv', 'pvr', 'svr',
  'cvd', 'hf', 'hb', 'tr', 'mr', 'pr', 'st', 'vsd', 'asd', 'pda',
]);

/** Keywords too general to show a consideration of the case ("effect", "het doel", "de patiënt", "samen"). */
const GENERIC_KEYS = new Set(['patient', 'effect', 'doel', 'risico', 'samen', 'blijft']);

/** Punctuation that links parts of a telegram-style rationale. */
const LINKING_PUNCTUATION = /[,;:→=()]/u;

const VOWEL = /[aeiouyàáâäèéêëìíîïòóôöùúûü]/u;
const LETTERS = /^\p{L}+$/u;
const TOKEN = /[\p{L}\p{N}]+/gu;
/** A token that starts with a digit is a number or a measurement (123, 200ml), not a word (ScvO2 is). */
const STARTS_WITH_DIGIT = /^\p{N}/u;

/** Lower case without diacritics, so "bètablokker" and "betablokker" are one keyword. */
function fold(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
}

/**
 * Round 18A: is a token a recognisable word? `lower` is the token in lower case, `original` as typed (capitals mark an
 * abbreviation). Numbers and mixed tokens (7, ScvO2) are not judged.
 */
export function isPlausibleWord(lower: string, original: string): boolean {
  if (!LETTERS.test(lower)) return true;
  if (lower.length > MAX_WORD) return false;
  if (!VOWEL.test(lower)) {
    const capitals = original === original.toUpperCase() && original !== original.toLowerCase();
    return NO_VOWEL_WORDS.has(lower) || (capitals && original.length <= MAX_ABBREVIATION);
  }
  let run = 0;
  for (const ch of lower) {
    run = VOWEL.test(ch) ? 0 : run + 1;
    if (run >= MAX_CONSONANT_RUN) return false;
  }
  return !new RegExp(`(\\p{L})\\1{${MAX_SAME_LETTER - 1}}`, 'u').test(lower);
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
}

/** Does one (folded) keyword occur in a (folded) text, by the gate's word rules? */
function keyInText(key: string, text: string, tokens: string[]): boolean {
  if (!LETTERS.test(key)) {
    return new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegExp(key)}(?![\\p{L}\\p{N}])`, 'u').test(text);
  }
  if (key.length <= KEY_WHOLE_WORD) return tokens.includes(key);
  if (key.length === KEY_EDGE) return tokens.some((t) => t.startsWith(key) || t.endsWith(key));
  return text.includes(key);
}

/**
 * Round 18A: which considerations does the rationale name, for the gate? Stricter than `rationaleCheck` (which the
 * screens show and which stays as it was): a keyword counts only as a word (see KEY_WHOLE_WORD, KEY_EDGE), and
 * keywords that occur in one of the option labels, generic keywords and bare numbers do not count.
 */
export function gateHits(keys: { label: string; words: string[] }[], text: string, labels: readonly string[] = []): boolean[] {
  const folded = fold(text);
  const tokens = folded.match(TOKEN) ?? [];
  const labelTexts = labels.map((l) => {
    const f = fold(l);
    return { f, tokens: f.match(TOKEN) ?? [] };
  });
  return keys.map((k) =>
    k.words.some((w) => {
      const key = fold(w).trim();
      if (key === '' || GENERIC_KEYS.has(key) || !/\p{L}/u.test(key)) return false;
      if (labelTexts.some((l) => keyInText(key, l.f, l.tokens))) return false;
      return keyInText(key, folded, tokens);
    }),
  );
}

/**
 * Round 18A: the gate. `keys` are the case's considerations (empty: that check is skipped); `labels` the option labels
 * of the case, whose words do not count as a consideration.
 */
export function rationaleQuality(keys: { label: string; words: string[] }[], text: string, labels: readonly string[] = []): RationaleVerdict {
  const originals = text.match(TOKEN) ?? [];
  const words = originals.map((w) => w.toLowerCase());
  if (words.length === 0) return 'leeg';
  const content = words.map((w, i) => ({ w, o: originals[i]! })).filter((t) => !FUNCTION_WORDS.has(t.w));
  const odd = content.filter((t) => !isPlausibleWord(t.w, t.o)).length;
  const distinct = new Set(words).size;
  if ((content.length > 0 && odd / content.length >= NONSENSE_SHARE) || (words.length >= NONSENSE_MIN_REPEAT && distinct / words.length < DISTINCT_SHARE)) return 'onzin';
  if (words.length < RATIONALE_MIN_WORDS) return 'te_kort';
  // Review R18 B1: only words fill this minimum. A bare number (123, 45) or a number with a unit glued on (200ml)
  // belongs to a rationale but carries none of it, so padding a single keyword with numbers stays too short.
  if (new Set(content.map((t) => t.w).filter((w) => w.length >= MIN_CONTENT_LENGTH && !STARTS_WITH_DIGIT.test(w))).size < MIN_CONTENT_WORDS) return 'te_kort';
  const functionWords = new Set(words.filter((w) => FUNCTION_WORDS.has(w))).size;
  if (functionWords === 0 || (functionWords === 1 && !LINKING_PUNCTUATION.test(text))) return 'losse_woorden';
  if (keys.length > 0 && !gateHits(keys, text, labels).some(Boolean)) return 'geen_afweging';
  return 'te_volgen';
}

const REASON: Record<Exclude<RationaleVerdict, 'te_volgen'>, string> = {
  leeg: 'er staat geen onderbouwing',
  onzin: 'de tekst bestaat niet uit herkenbare woorden',
  te_kort: `de onderbouwing is te kort om een afweging in te lezen (minder dan ${RATIONALE_MIN_WORDS} woorden, of bijna alleen kleine woorden)`,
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
