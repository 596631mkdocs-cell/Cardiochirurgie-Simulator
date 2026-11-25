/**
 * Round 5: what a colleague hears in an SBAR. On the phone a colleague cannot see the monitor: only the values the
 * caller names and the request count. This is a small reader for common Dutch ways of saying them, not free-text
 * understanding; the call dialog shows what it recognised, so the caller can see what the colleague heard.
 */

export interface Sbar {
  s: string;
  b: string;
  a: string;
  r: string;
}

const SBAR_NAMES: Record<keyof Sbar, string> = { s: 'situatie', b: 'achtergrond', a: 'beoordeling', r: 'vraag' };

/** Round 1: every part filled with something that can carry meaning (a number, or a word of two different letters). */
export function sbarQuality(sbar: Sbar): { complete: boolean; missing: string[] } {
  const filled = (x: string) => {
    const t = x.trim();
    if (/\d/.test(t)) return true;
    const letters = t.toLowerCase().replace(/[^\p{L}]/gu, '');
    return /\p{L}{2,}/u.test(t) && new Set(letters).size >= 2;
  };
  const missing = (Object.keys(SBAR_NAMES) as (keyof Sbar)[]).filter((k) => !filled(sbar[k] ?? '')).map((k) => SBAR_NAMES[k]);
  return { complete: missing.length === 0, missing };
}

// ---------------------------------------------------------------------------------------------
// Values

export type ReportKey = 'map' | 'hr' | 'spo2' | 'cvp' | 'pap' | 'drain' | 'rr';
export const REPORT_KEYS: ReportKey[] = ['map', 'hr', 'spo2', 'cvp', 'pap', 'drain', 'rr'];
export const REPORT_LABEL: Record<ReportKey, string> = { map: 'MAP', hr: 'hartfrequentie', spo2: 'saturatie', cvp: 'CVD', pap: 'PAP', drain: 'drainproductie', rr: 'ademfrequentie' };

/** Reading convention: the mean of a pressure written as systolic/diastolic is the diastolic plus a third of the difference. */
const MEAN_FROM_PULSE = 1 / 3;
/** Reading convention: "AF n" below this n is the respiratory rate, from it the ventricular rate in atrial fibrillation. */
const AF_RATE_SPLIT = 100;

const NUM = '(\\d+(?:\\.\\d+)?)';
const PAIR = `${NUM}(?:\\s*\\/\\s*${NUM})?`;
/** Words that may stand between a name and its value: "MAP van 52", "de CVD is nu 14", "sat: 88". */
const LINK = '(?:\\s*(?:van|is|was|nu|rond|ongeveer|circa|ca\\.?|op|al|nog|:|=|-)\\s*|\\s+)*';
const before = '(?<![\\p{L}\\d])';
const after = '(?![\\p{L}])';

function keyRe(names: string, extra = ''): RegExp {
  return new RegExp(`${before}(?:${names})${after}${extra}${LINK}${PAIR}`, 'u');
}

const RE = {
  map: keyRe('map|mean|gemiddelde (?:arteri[eë]le )?druk|gem\\.? (?:art\\.? )?druk'),
  // A blood pressure written as systolic/diastolic; "druk" alone, but not a PA pressure.
  bp: keyRe('rr|bloeddruk|tensie|abp|bd|arteri[eë]le druk|art\\.? druk|(?<!pa-|pa |pulmonalis)druk'),
  hr: keyRe('hf|hr|hartfrequentie|hartslag|polsfrequentie|pols|frequentie|freq\\.?|kamerfrequentie|ventrikelfrequentie'),
  af: keyRe('af'),
  rr: keyRe('ademfrequentie|ademhalingsfrequentie|ah-frequentie|ademt|adem'),
  cvp: keyRe('cvd|cvp|centraal[- ]veneuze druk'),
  pap: keyRe('pap|pa-druk|pa druk|pulmonalisdruk|pulmonaaldruk|pulmonale druk|longslagaderdruk'),
  spo2: keyRe('sat|saturatie|saturaties|spo2|sp02|sao2|zuurstofsaturatie|o2-saturatie'),
  drain: keyRe('drains?|drainproductie|drainage|drainverlies|productie', '(?:\\s*(?:lopen|loopt|geven|geeft|produceren|produceert|samen|totaal)\\s*)?'),
  drainBefore: new RegExp(`${before}${NUM}\\s*(?:ml|cc)\\s*(?:\\/|per)\\s*(?:u|uur|h)${after}[^.;\\n]{0,25}?${before}drain`, 'u'),
  spo2Unknown: new RegExp(`${before}(?:sat|saturatie|spo2|sp02)${after}[^.;\\n]{0,20}?(?:niet (?:te )?meten|niet meetbaar|geen signaal|onbetrouwbaar|onmeetbaar|\\?)|${before}geen (?:saturatie|sat|signaal)${after}`, 'u'),
  drainZero: new RegExp(`${before}drains?${after}[^.;\\n]{0,25}?${before}(?:gestopt|stil|droog|leeg|niets|niks)${after}|${before}geen\\s+drain(?:productie|age|verlies)?${after}`, 'u'),
};

/** Lower case, decimal comma to point. */
function normalise(text: string): string {
  return text.toLowerCase().replace(/(\d),(\d)/g, '$1.$2').replace(/\s+/g, ' ');
}

function pair(m: RegExpMatchArray | null): { a: number; b: number | null } | null {
  if (!m) return null;
  const a = Number(m[1]);
  const b = m[2] !== undefined ? Number(m[2]) : null;
  return Number.isFinite(a) ? { a, b } : null;
}
const mean = (sys: number, dia: number) => dia + (sys - dia) * MEAN_FROM_PULSE;

/** The values a colleague hears in an SBAR (all four parts): MAP (or blood pressure), heart rate, saturation, CVP, PAP, drains, respiratory rate. */
export function heardValues(sbar: Sbar): Partial<Record<ReportKey, number>> {
  const text = normalise([sbar.s, sbar.b, sbar.a, sbar.r].join(' . '));
  const out: Partial<Record<ReportKey, number>> = {};
  const map = pair(text.match(RE.map));
  if (map) out.map = map.b !== null ? mean(map.a, map.b) : map.a;
  else {
    const bp = pair(text.match(RE.bp));
    if (bp && bp.b !== null) out.map = mean(bp.a, bp.b);
  }
  const hr = pair(text.match(RE.hr));
  if (hr) out.hr = hr.a;
  const af = pair(text.match(RE.af));
  if (af) {
    if (af.a < AF_RATE_SPLIT) out.rr = af.a;
    else if (out.hr === undefined) out.hr = af.a;
  }
  const rr = pair(text.match(RE.rr));
  if (rr) out.rr = rr.a;
  const cvp = pair(text.match(RE.cvp));
  if (cvp) out.cvp = cvp.a;
  const pap = pair(text.match(RE.pap));
  if (pap) out.pap = pap.b !== null ? mean(pap.a, pap.b) : pap.a;
  const spo2 = pair(text.match(RE.spo2));
  if (spo2) out.spo2 = spo2.a;
  // Named but not measurable (no signal at low perfusion): the colleague heard it, as unknown.
  else if (RE.spo2Unknown.test(text)) out.spo2 = Number.NaN;
  const drain = pair(text.match(RE.drain)) ?? pair(text.match(RE.drainBefore));
  if (drain) out.drain = drain.a;
  else if (RE.drainZero.test(text)) out.drain = 0;
  return out;
}

// ---------------------------------------------------------------------------------------------
// The request

export type ProposalId =
  | 'vocht' | 'bloed' | 'vasopressor' | 'inotropie' | 'vaatverwijder' | 'diureticum' | 'sedatie' | 'pijnstilling'
  | 'pacing' | 'cardioversie' | 'defibrillatie' | 'antiaritmicum' | 'heroperatie' | 'resternotomie' | 'ondersteuning'
  | 'echo' | 'intubatie' | 'zuurstof' | 'beademing' | 'uitzuigen' | 'ino' | 'koelen' | 'opwarmen' | 'drains' | 'buffer' | 'calcium';

/** One proposal in the request: what, in the caller's own word, which drugs or products if named, and whether it is about stopping. */
export interface ProposalDetail {
  id: ProposalId;
  word: string;
  /** Drug, fluid or device ids the word names (empty: the category in general). */
  items: string[];
  modes: string[];
  stop: boolean;
}

export interface SbarRequest {
  come: boolean;
  advice: boolean;
  proposals: ProposalId[];
  details: ProposalDetail[];
}

/** Words for proposals: the category, and the drugs or products a word names. First match per category counts. */
const PROPOSAL_WORDS: [ProposalId, string, string[]][] = [
  ['vocht', 'vullen|vul|vulling|volume|vocht|vochtbolus|kristallo[iï]d|nacl|ringer|plasmalyte|gelofusine|colloïd|colloid', []],
  ['bloed', 'erytrocyten|ery|bloed|transfusie|transfunderen', ['ery']],
  ['bloed', 'plasma|ffp', ['ffp']],
  ['bloed', 'trombocyten|thrombocyten|plaatjes', ['plt']],
  ['bloed', 'fibrinogeen', ['fibrinogeen']],
  ['bloed', 'pcc|cofact|protrombinecomplex', ['pcc']],
  ['bloed', 'protamine', ['protamine']],
  ['bloed', 'tranexaminezuur|txa|cyklokapron', ['tranexaminezuur']],
  ['bloed', 'stolling|stollingsfactoren', ['ffp', 'fibrinogeen', 'pcc']],
  ['vasopressor', 'noradrenaline|nor', ['noradrenaline']],
  ['vasopressor', 'vasopressine|argipressine', ['vasopressine']],
  ['vasopressor', 'vasopressor|vasopressie|fenylefrine|phenylefrine', ['noradrenaline', 'vasopressine']],
  ['inotropie', 'dobutamine|dobu', ['dobutamine']],
  ['inotropie', 'milrinon|milrinone', ['milrinon']],
  ['inotropie', 'adrenaline|epinefrine|epinephrine', ['adrenaline', 'adrenaline_bolus']],
  ['inotropie', 'inotropie|inotroop|inotropica|levosimendan', ['dobutamine', 'milrinon', 'adrenaline']],
  ['vaatverwijder', 'nitroglycerine|ntg|nitro|nitroprusside', ['nitroglycerine']],
  ['vaatverwijder', 'vaatverwijder|vaatverwijding|vasodilatator|vasodilatatie', ['nitroglycerine']],
  ['diureticum', 'furosemide|lasix|diureticum|diuretica|plastabletten', ['furosemide']],
  ['sedatie', 'propofol', ['propofol']],
  ['sedatie', 'midazolam|dormicum', ['midazolam']],
  ['sedatie', 'sedatie|sederen|sedativum', ['propofol', 'midazolam']],
  ['pijnstilling', 'morfine', ['morfine']],
  ['pijnstilling', 'fentanyl', ['fentanyl']],
  ['pijnstilling', 'opiaat|opio[iï]d|pijnstilling', ['morfine', 'fentanyl']],
  ['pacing', 'pacen|pacing|pacemaker|gangmaker|ddd|vvi|aai', []],
  ['cardioversie', 'cardioversie|cardioverteren|cardioverteer|gesynchroniseerde schok|synchrone schok', []],
  ['defibrillatie', 'defibrilleren|defibrillatie|schok|schokken|shock', []],
  ['antiaritmicum', 'amiodaron|cordarone', ['amiodaron']],
  ['antiaritmicum', 'metoprolol|esmolol|b[eè]tablokker|betablokkade|selokeen', ['metoprolol']],
  ['antiaritmicum', 'antiaritmicum|antiaritmica', ['amiodaron']],
  ['heroperatie', 're-exploratie|reexploratie|heroperatie|heropereren|exploratie|terug naar de ok|naar de ok|ok', []],
  ['resternotomie', 'resternotomie|borst openen|borstkas openen|thorax openen|sternum openen|openen', []],
  ['ondersteuning', 'ecmo|ecls|iabp|ballonpomp|mechanische ondersteuning|ondersteuning|vad', []],
  ['echo', 'echo|echocardiografie|tte|tee', []],
  ['intubatie', 'reïntubatie|reintubatie|reïntuberen|reintuberen|intuberen|intubatie|beademen', []],
  ['zuurstof', 'high ?flow|optiflow|cpap|niv|zuurstof|masker|fio2|fi o2|o2', []],
  ['beademing', 'hyperventileren|hyperventileer|hyperventilatie|(?:adem|beademings)?frequentie van de beademing omhoog|(?:adem|beademings)frequentie (?:omhoog|verhogen|ophogen)|(?:teug|minuut)volume (?:omhoog|verhogen|ophogen)|beademing (?:omhoog|verhogen|ophogen)', []],
  ['uitzuigen', 'uitzuigen|uitzuig|afzuigen|zuigen|suctie|suction', []],
  ['ino', 'ino|stikstofmonoxide', ['ino']],
  ['koelen', 'koelen|koeling|afkoelen|hypothermie', []],
  ['opwarmen', 'opwarmen|verwarmen|warmte', []],
  ['drains', 'strippen|melken|drains vrijmaken', []],
  ['buffer', 'bicarbonaat|natriumbicarbonaat|bicarb|bufferen', ['bicarbonaat']],
  ['calcium', 'calcium|calciumchloride|cacl2', ['calcium']],
];
const COME = `${before}(?:kom|komt|komen|langskomen|langs|aan bed|naar bed|kijken|beoordelen|zien|hierheen)${after}`;
const ADVICE = `${before}(?:advies|adviseer|adviseert|adviseren|raad|help|hulp|suggestie|beleid|aanpak|wat moet|wat zou|wat denk|wat vind|wat nu|wat te doen|wat doen)${after}`;
const STOP = `${before}(?:stop|stoppen|staken|afbouwen|eraf|uitzetten|verlagen|minder|omlaag|terugschroeven|afschalen)${after}`;
const MODES = /(?<![\p{L}])(aai|vvi|ddd)(?![\p{L}])/gu;

/** The request (R): come, advice, and proposals in the order they were named. */
export function heardRequest(r: string): SbarRequest {
  const text = normalise(r);
  const come = new RegExp(COME, 'u').test(text);
  const found: { at: number; d: ProposalDetail }[] = [];
  for (const [id, words, items] of PROPOSAL_WORDS) {
    if (found.some((f) => f.d.id === id)) {
      // A second word in the same category adds its items (for example "noradrenaline of vasopressine").
      const m = new RegExp(`${before}(?:${words})${after}`, 'u').exec(text);
      const f = found.find((x) => x.d.id === id);
      if (m && f) f.d.items = [...new Set([...f.d.items, ...items])];
      continue;
    }
    const m = new RegExp(`${before}(?:${words})${after}`, 'u').exec(text);
    if (!m) continue;
    const near = text.slice(Math.max(0, m.index - 25), m.index + m[0].length + 25);
    found.push({ at: m.index, d: { id, word: m[0], items: [...items], modes: [...(id === 'pacing' ? text.matchAll(MODES) : [])].map((x) => (x[1] ?? '').toUpperCase()), stop: new RegExp(STOP, 'u').test(near) } });
  }
  found.sort((a, b) => a.at - b.at);
  const details = found.map((f) => f.d);
  const advice = new RegExp(ADVICE, 'u').test(text) || (!come && !details.length && text.includes('?'));
  return { come, advice, proposals: details.map((d) => d.id), details };
}
