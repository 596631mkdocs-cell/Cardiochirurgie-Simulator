import type { LabTest, MonitorParams } from './measurement';
import type { PacingBlock, RhythmKind } from './types';
import { dddPacesAtLowerRate } from './model';

/**
 * Round 3: results show data, the learner interprets. For every result type there is one fixed list of answer
 * options (the same in every case), and every result carries a key computed from the result at the moment of
 * sampling:
 * - truth: must be named;
 * - either: per group at least one must be named, each member counts as right (a value at a reference limit, or a
 *   mixed picture where more than one reading holds);
 * - neutral: defensible but not required (compensation, the rhythm under pacing, a borderline finding);
 * - basis: the data that decide it, in words (shown in the debrief).
 * A value counts as borderline when it lies within a margin of its reference limit: for laboratory values a number
 * of measurement-noise SDs (interp.borderline_sd), for derived measurements a fraction of the limit
 * (interp.borderline_rel). Both are register placeholders.
 */
export type InterpretableTest = Exclude<LabTest, 'exam'>;
export const INTERPRETABLE: InterpretableTest[] = ['ecg', 'abg', 'vbg', 'co', 'echo', 'cxr', 'coag'];

export interface InterpretationOption {
  id: string;
  label: string;
  /** Options in the same group exclude each other (choose one). */
  group?: string;
}

export interface InterpretationKey {
  truth: string[];
  either: string[][];
  neutral: string[];
  basis: string;
}

export const INTERPRETATION_OPTIONS: Record<InterpretableTest, InterpretationOption[]> = {
  ecg: [
    { id: 'sinusritme', label: 'Sinusritme', group: 'ritme' },
    { id: 'sinustachycardie', label: 'Sinustachycardie', group: 'ritme' },
    { id: 'sinusbradycardie', label: 'Sinusbradycardie', group: 'ritme' },
    { id: 'boezemfibrilleren', label: 'Boezemfibrilleren', group: 'ritme' },
    { id: 'jet', label: 'Junctionele ectope tachycardie (JET)', group: 'ritme' },
    { id: 'totaal_av_blok', label: 'Totaal AV-blok', group: 'ritme' },
    { id: 'ventrikeltachycardie', label: 'Ventrikeltachycardie', group: 'ritme' },
    { id: 'ventrikelfibrilleren', label: 'Ventrikelfibrilleren', group: 'ritme' },
    { id: 'asystolie', label: 'Asystolie', group: 'ritme' },
    { id: 'gepacet', label: 'Gepacet ritme', group: 'ritme' },
    { id: 'st_afwijkingen', label: 'ST-afwijkingen (ischemie)' },
  ],
  abg: [
    { id: 'normaal_zuurbase', label: 'Normaal zuur-base-evenwicht' },
    { id: 'metabole_acidose', label: 'Metabole acidose' },
    { id: 'respiratoire_acidose', label: 'Respiratoire acidose' },
    { id: 'metabole_alkalose', label: 'Metabole alkalose' },
    { id: 'respiratoire_alkalose', label: 'Respiratoire alkalose' },
    { id: 'hypoxemie', label: 'Hypoxemie' },
    { id: 'verhoogd_lactaat', label: 'Verhoogd lactaat' },
    { id: 'anemie', label: 'Anemie' },
  ],
  vbg: [
    { id: 'lage_scvo2', label: 'Lage ScvO2', group: 'scvo2' },
    { id: 'normale_scvo2', label: 'Normale ScvO2', group: 'scvo2' },
    { id: 'hoge_scvo2', label: 'Hoge ScvO2', group: 'scvo2' },
    { id: 'verhoogd_lactaat', label: 'Verhoogd lactaat' },
  ],
  co: [
    { id: 'lage_output', label: 'Lage output (CI)', group: 'output' },
    { id: 'normale_output', label: 'Normale output', group: 'output' },
    { id: 'lage_svr', label: 'Lage vaatweerstand (SVRI)', group: 'svr' },
    { id: 'normale_svr', label: 'Normale vaatweerstand', group: 'svr' },
    { id: 'hoge_svr', label: 'Hoge vaatweerstand', group: 'svr' },
  ],
  echo: [
    { id: 'lv_goed', label: 'Goede LV-functie', group: 'lv' },
    { id: 'lv_verminderd', label: 'Verminderde LV-functie', group: 'lv' },
    { id: 'lv_ernstig', label: 'Ernstig verminderde LV-functie', group: 'lv' },
    { id: 'ondervuld', label: 'Ondervuld', group: 'vulling' },
    { id: 'normale_vulling', label: 'Normale vulling', group: 'vulling' },
    { id: 'overvuld', label: 'Overvuld of gestuwd', group: 'vulling' },
    { id: 'rv_drukbelasting', label: 'Drukbelasting van de RV' },
    { id: 'rv_verminderd', label: 'Verminderde RV-functie' },
    { id: 'pericardvocht', label: 'Pericardvocht' },
    { id: 'tamponadefysiologie', label: 'Tamponadefysiologie' },
    { id: 'geen_contracties', label: 'Geen gecoördineerde contracties' },
  ],
  cxr: [
    { id: 'tube_in_situ', label: 'Endotracheale tube in situ' },
    { id: 'atelectase', label: 'Atelectase' },
    { id: 'longstuwing', label: 'Longstuwing of interstitieel oedeem' },
    { id: 'pleuravocht', label: 'Pleuravocht' },
    { id: 'verbreed_mediastinum', label: 'Verbrede hartschaduw of mediastinum' },
    { id: 'pneumothorax', label: 'Pneumothorax' },
    { id: 'geen_afwijkingen', label: 'Geen afwijkingen in longen of mediastinum' },
  ],
  coag: [
    { id: 'heparine_effect', label: 'Rest-heparine' },
    { id: 'factortekort', label: 'Tekort aan stollingsfactoren' },
    { id: 'laag_fibrinogeen', label: 'Laag fibrinogeen' },
    { id: 'trombocytopenie', label: 'Trombocytopenie' },
    { id: 'normale_stolling', label: 'Normale stolling' },
  ],
};

/** Label of an option; an either group ('a|b') reads "A of b". */
export function optionLabel(test: InterpretableTest, id: string): string {
  if (id.includes('|')) {
    return id.split('|').map((x, i) => {
      const l = optionLabel(test, x);
      // Lower-case the later members unless they start with an abbreviation (ST-, LV-).
      return i > 0 && l.length > 1 && l.charAt(1) === l.charAt(1).toLowerCase() ? l.charAt(0).toLowerCase() + l.slice(1) : l;
    }).join(' of ');
  }
  return INTERPRETATION_OPTIONS[test].find((o) => o.id === id)?.label ?? id;
}

/** What has to be named: the truths, plus one 'a|b' entry per either group. */
export function requiredAnswers(key: InterpretationKey): string[] {
  return [...key.truth, ...key.either.map((g) => g.join('|'))];
}

/** A named answer that is right (not merely defensible). Expected recognition actions count only these. */
export function isRight(key: InterpretationKey, id: string): boolean {
  return key.truth.includes(id) || key.either.some((g) => g.includes(id));
}

export interface Judgement {
  verdict: 'juist' | 'deels juist' | 'onjuist';
  correct: string[];
  /** Missing truths and unanswered either groups ('a|b'). */
  missed: string[];
  wrong: string[];
}

/**
 * Compare answers with the key. Juist: all truths and one of each either group named, nothing that does not fit.
 * Onjuist: nothing right, and nothing defensible either (or something that does not fit). In between: deels juist,
 * for instance only the compensation, or the rhythm under the pacing without the pacing.
 */
export function judge(key: InterpretationKey, answers: string[]): Judgement {
  const correct = answers.filter((a) => isRight(key, a));
  const missed = [...key.truth.filter((t) => !answers.includes(t)), ...key.either.filter((g) => !g.some((x) => answers.includes(x))).map((g) => g.join('|'))];
  const wrong = answers.filter((a) => !isRight(key, a) && !key.neutral.includes(a));
  const defensible = answers.some((a) => key.neutral.includes(a));
  const verdict = !missed.length && !wrong.length ? 'juist' : !correct.length && (!defensible || wrong.length > 0) ? 'onjuist' : 'deels juist';
  return { verdict, correct, missed, wrong };
}

type Side = 'ja' | 'grens' | 'nee';
/** Below a lower limit: clearly, within the margin u of the limit (borderline), or not. */
const below = (v: number, limit: number, u: number): Side => (v < limit - u ? 'ja' : v <= limit + u ? 'grens' : 'nee');
/** Above an upper limit: clearly, borderline, or not. */
const above = (v: number, limit: number, u: number): Side => (v > limit + u ? 'ja' : v >= limit - u ? 'grens' : 'nee');

class KeyBuilder {
  truth: string[] = [];
  either: string[][] = [];
  neutral: string[] = [];
  /** A finding that is present or not: right when clearly present, defensible when borderline. */
  flag(id: string, side: Side) {
    if (side === 'ja') this.truth.push(id);
    else if (side === 'grens') this.neutral.push(id);
  }
  /** Ordered levels (low, normal, high): at a limit both neighbouring levels count. */
  level([low, normal, high]: [string, string, string?], lo: Side, hi: Side = 'nee') {
    if (lo === 'ja') this.truth.push(low);
    else if (lo === 'grens') this.either.push([low, normal]);
    else if (high && hi === 'ja') this.truth.push(high);
    else if (high && hi === 'grens') this.either.push([normal, high]);
    else this.truth.push(normal);
  }
  done(basis: string): InterpretationKey {
    const groups = this.either.map((g) => [...new Set(g)]);
    // A group of one is simply a truth.
    const truth = [...new Set([...this.truth, ...groups.filter((g) => g.length === 1).map((g) => g[0] as string)])];
    const either = groups.filter((g) => g.length > 1);
    const right = new Set([...truth, ...either.flat()]);
    return { truth, either, neutral: [...new Set(this.neutral)].filter((x) => !right.has(x)), basis };
  }
}

const nl = (x: number, d = 0) => (Number.isFinite(x) ? x.toFixed(d).replace('.', ',') : '–');
/** Words for the debrief: "laag", "hoog", "grenswaarde" or "normaal". */
const word = (lo: Side | null, hi: Side | null) => (lo === 'ja' ? 'laag' : hi === 'ja' ? 'hoog' : lo === 'grens' || hi === 'grens' ? 'grenswaarde' : 'normaal');
const num = (v: Record<string, number>, k: string) => v[k] ?? Number.NaN;

const UNDERLYING: Record<RhythmKind, string> = {
  sinus: 'sinusritme', af: 'boezemfibrilleren', jet: 'jet', avb3: 'totaal_av_blok', vt: 'ventrikeltachycardie', vf: 'ventrikelfibrilleren', asystole: 'asystolie', pea: 'sinusritme',
};
const STRIP: Record<RhythmKind, string> = {
  sinus: 'regelmatig; voor elk QRS-complex een P-top; smalle QRS-complexen',
  pea: 'regelmatig georganiseerd ritme met P-toppen (de pols beoordeel je apart)',
  af: 'onregelmatig onregelmatig; geen P-toppen, wel een golvende basislijn; smalle QRS-complexen',
  jet: 'regelmatig en snel; smalle QRS-complexen; P-toppen trager dan en los van de QRS-complexen',
  avb3: 'brede QRS-complexen in een traag ritme; P-toppen in een eigen, sneller ritme zonder geleiding',
  vt: 'regelmatige brede complexen zonder herkenbare P-toppen',
  vf: 'chaotische lijn zonder herkenbare complexen',
  asystole: 'vrijwel vlakke lijn',
};

/**
 * ECG: the rhythm at sampling. Sinus tachycardia and bradycardia use the monitor's alarm limits for this age group;
 * a strip during chest compressions cannot be read, so then only the underlying rhythm is defensible.
 */
/**
 * Review R6b-A.2 (B3): the text follows the computed ratio. In a 2:1 block the ventricles follow every second P wave;
 * when half the atrial rate is below the set rate, the pacemaker paces at its set (lower) rate instead.
 */
function pacingBlockText(block: PacingBlock, hr: number, atrialRate: number): string {
  if (block === 'wenckebach') return 'pacemaker-Wenckebach: de boezems gaan sneller dan de bovengrens, af en toe valt een kamerslag weg';
  // Hercontrole R6b-A.2 (B3): the computed pacing state decides, not a margin around half the atrial rate. Without a
  // known atrial rate neither branch can be told apart, so the text claims neither (tegenlezing T6).
  if (!Number.isFinite(atrialRate)) return '2:1-geleiding van de pacemaker: niet elke P-top wordt gevolgd';
  return dddPacesAtLowerRate(block, hr, atrialRate)
    ? `2:1-geleiding van de pacemaker: elke tweede P-top valt in de refractaire periode; de kamer wordt op de ingestelde ondergrens gepacet (boezems ca. ${nl(atrialRate)}/min)`
    : `2:1-geleiding van de pacemaker: alleen elke tweede P-top wordt gevolgd, de kamerfrequentie halveert (boezems ca. ${nl(atrialRate)}/min)`;
}

export function ecgKey(rhythm: RhythmKind, hr: number, paced: boolean, ischemia: boolean, cpr: boolean, mp: MonitorParams, pacingBlock?: PacingBlock, atrialRate = Number.NaN): InterpretationKey {
  const a = mp.alarm;
  const rel = mp.interp.borderlineRel;
  const k = new KeyBuilder();
  if (cpr) {
    k.neutral.push(UNDERLYING[rhythm]);
    return k.done(`Strook tijdens borstcompressies: het ritme is niet te beoordelen (onderliggend ${STRIP[rhythm]}).`);
  }
  if (paced) {
    k.truth.push('gepacet');
    k.neutral.push(UNDERLYING[rhythm]);
  } else if (rhythm === 'sinus' || rhythm === 'pea') {
    const hi = above(hr, a.hrHigh, rel * a.hrHigh);
    const lo = below(hr, a.hrLow, rel * a.hrLow);
    if (hi === 'ja') k.truth.push('sinustachycardie');
    else if (hi === 'grens') k.either.push(['sinusritme', 'sinustachycardie']);
    else if (lo === 'ja') k.truth.push('sinusbradycardie');
    else if (lo === 'grens') k.either.push(['sinusritme', 'sinusbradycardie']);
    else k.truth.push('sinusritme');
    // A sinus tachycardia or bradycardia is still a sinus rhythm.
    k.neutral.push('sinusritme');
  } else k.truth.push(UNDERLYING[rhythm]);
  if (ischemia) k.truth.push('st_afwijkingen');
  const rate = NO_RATE.includes(rhythm) ? 'geen frequentie te bepalen' : `frequentie ca. ${nl(hr)}/min`;
  // Round 6b-A.2: DDD above its upper rate. Only then is there text, so other readings stay as they were.
  const block = paced && pacingBlock ? `; ${pacingBlockText(pacingBlock, hr, atrialRate)}` : '';
  return k.done(`${rate.charAt(0).toUpperCase()}${rate.slice(1)}; ${paced ? 'pacingspikes gevolgd door complexen' : STRIP[rhythm]}${block}${ischemia ? '; ST-segmentdepressie' : ''}.`);
}

/** Rhythms without countable complexes. */
export const NO_RATE: RhythmKind[] = ['vf', 'asystole'];

const ACID = ['metabole_acidose', 'respiratoire_acidose'];
const ALKALI = ['metabole_alkalose', 'respiratoire_alkalose'];

/**
 * Arterial blood gas. With a clear acidaemia or alkalaemia the processes in that direction are primary (both when
 * pCO2 and BE point that way: mixed) and the opposite ones are compensation. Without a clearly abnormal pCO2 or BE
 * either reading in that direction counts. With a normal pH a clearly abnormal pCO2 or BE is a compensated or mixed
 * disorder: at least one has to be named, and "normal" does not fit.
 */
export function abgKey(v: Record<string, number>, mp: MonitorParams): InterpretationKey {
  const r = mp.lab.ref;
  const n = mp.lab.noise;
  const sd = mp.interp.borderlineSd;
  const ph = num(v, 'ph');
  const pco2 = num(v, 'pco2');
  const be = num(v, 'be');
  const po2 = num(v, 'po2');
  const lac = num(v, 'lactate');
  const hb = num(v, 'hb');
  const phLo = below(ph, r.ph[0], sd * n.ph);
  const phHi = above(ph, r.ph[1], sd * n.ph);
  const co2Lo = below(pco2, r.pco2[0], sd * n.pco2);
  const co2Hi = above(pco2, r.pco2[1], sd * n.pco2);
  const beLo = below(be, r.be[0], sd * n.hco3);
  const beHi = above(be, r.be[1], sd * n.hco3);
  const process: Record<string, Side> = { metabole_acidose: beLo, respiratoire_acidose: co2Hi, metabole_alkalose: beHi, respiratoire_alkalose: co2Lo };
  const clear = (ids: string[]) => ids.filter((id) => process[id] === 'ja');
  const plausible = (ids: string[]) => ids.filter((id) => process[id] !== 'nee');
  const k = new KeyBuilder();
  const primary = (dir: string[], opposite: string[]) => {
    const c = clear(dir);
    if (c.length) k.truth.push(...c);
    else k.either.push(plausible(dir).length ? plausible(dir) : dir);
    k.neutral.push(...plausible(dir), ...plausible(opposite));
  };
  if (phLo === 'ja') primary(ACID, ALKALI);
  else if (phHi === 'ja') primary(ALKALI, ACID);
  else {
    const all = [...ACID, ...ALKALI];
    const c = clear(all);
    if (c.length) k.either.push(c);
    else if ((phLo === 'grens' || phHi === 'grens') && plausible(all).length) k.either.push(['normaal_zuurbase', ...plausible(all)]);
    else k.truth.push('normaal_zuurbase');
    k.neutral.push(...plausible(all));
  }
  const po2Lo = below(po2, r.po2[0], sd * n.po2);
  const lacHi = above(lac, r.lactateHigh, sd * n.lactate);
  const hbLo = below(hb, r.hb[0], sd * n.hb);
  k.flag('hypoxemie', po2Lo);
  k.flag('verhoogd_lactaat', lacHi);
  k.flag('anemie', hbLo);
  return k.done(
    `pH ${nl(ph, 2)} (${word(phLo, phHi)}), pCO2 ${nl(pco2)} mmHg (${word(co2Lo, co2Hi)}), BE ${be > 0 ? '+' : ''}${nl(be)} (${word(beLo, beHi)}), ` +
      `pO2 ${nl(po2)} mmHg (${word(po2Lo, null)}), lactaat ${nl(lac, 1)} mmol/L (${word(null, lacHi)}), Hb ${nl(hb, 1)} g/dL (${word(hbLo, null)}).`,
  );
}

/** Venous gas: ScvO2 low, normal or high; lactate. */
export function vbgKey(v: Record<string, number>, mp: MonitorParams): InterpretationKey {
  const r = mp.lab.ref;
  const n = mp.lab.noise;
  const sd = mp.interp.borderlineSd;
  const svo2 = num(v, 'svo2');
  const lac = num(v, 'lactate');
  const lo = below(svo2, r.svo2[0], sd * n.sat);
  const hi = above(svo2, r.svo2[1], sd * n.sat);
  const lacHi = above(lac, r.lactateHigh, sd * n.lactate);
  const k = new KeyBuilder();
  k.level(['lage_scvo2', 'normale_scvo2', 'hoge_scvo2'], lo, hi);
  k.flag('verhoogd_lactaat', lacHi);
  return k.done(`ScvO2 ${nl(svo2)} % (${word(lo, hi)}), lactaat ${nl(lac, 1)} mmol/L (${word(null, lacHi)}).`);
}

/** Output measurement: CI and SVRI against the age-group references; the margin follows the method's noise. */
export function coKey(v: Record<string, number>, mp: MonitorParams): InterpretationKey {
  const r = mp.lab.ref;
  const u = mp.interp.borderlineSd * mp.lab.noise.coRel;
  const ci = num(v, 'ci');
  const svri = num(v, 'svri');
  const ciLo = below(ci, r.ciLow, u * r.ciLow);
  const sLo = below(svri, r.svri[0], u * r.svri[0]);
  const sHi = above(svri, r.svri[1], u * r.svri[1]);
  const k = new KeyBuilder();
  k.level(['lage_output', 'normale_output'], ciLo);
  // Without output there is no vascular resistance to compute: no reading of it is required or wrong.
  if (Number.isFinite(svri)) k.level(['lage_svr', 'normale_svr', 'hoge_svr'], sLo, sHi);
  else k.neutral.push('lage_svr', 'normale_svr', 'hoge_svr');
  return k.done(`CI ${nl(ci, 1)} L/min/m² (${word(ciLo, null)}), SVRI ${Number.isFinite(svri) ? `${nl(svri)} dyn·s·cm⁻⁵·m² (${word(sLo, sHi)})` : 'niet te berekenen zonder output'}.`);
}

/**
 * Clotting. A clearly long ACT points to residual heparin; a long APTT alone fits heparin or a factor deficiency
 * (one of both has to be named). "Normal" fits only when nothing is clearly abnormal.
 */
export function coagKey(v: Record<string, number>, mp: MonitorParams): InterpretationKey {
  const r = mp.lab.ref;
  const u = (limit: number) => mp.interp.borderlineSd * mp.lab.coagNoiseRel * limit;
  const act = above(num(v, 'act'), r.actHigh, u(r.actHigh));
  const aptt = above(num(v, 'aptt'), r.apttHigh, u(r.apttHigh));
  const inr = above(num(v, 'inr'), r.inrHigh, u(r.inrHigh));
  const fib = below(num(v, 'fib'), r.fibLow, u(r.fibLow));
  const plt = below(num(v, 'plt'), r.pltLow, u(r.pltLow));
  const k = new KeyBuilder();
  k.flag('heparine_effect', act);
  k.flag('factortekort', inr);
  k.flag('laag_fibrinogeen', fib);
  k.flag('trombocytopenie', plt);
  if (aptt === 'ja' && act !== 'ja' && inr !== 'ja') k.either.push(['heparine_effect', 'factortekort']);
  else if (aptt !== 'nee') k.neutral.push('heparine_effect', 'factortekort');
  if (!k.truth.length && !k.either.length) {
    const borderline = [...new Set(k.neutral)];
    if (borderline.length) k.either.push(['normale_stolling', ...borderline]);
    else k.truth.push('normale_stolling');
  }
  return k.done(
    `ACT ${nl(num(v, 'act'))} s (${word(null, act)}), APTT ${nl(num(v, 'aptt'))} s (${word(null, aptt)}), INR ${nl(num(v, 'inr'), 1)} (${word(null, inr)}), ` +
      `fibrinogeen ${nl(num(v, 'fib'), 1)} g/L (${word(fib, null)}), trombocyten ${nl(num(v, 'plt'))} ×10⁹/L (${word(plt, null)}).`,
  );
}

/** Reference values that go with the echo measurements (from the same register thresholds as the key). */
export function echoReferences(mp: MonitorParams) {
  const i = mp.interp;
  const e = mp.echo;
  return {
    lvedd: [e.lveddRef * Math.cbrt(i.fillingLowRel), e.lveddRef * Math.cbrt(i.fillingHighRel)] as [number, number],
    lvefLow: 100 * e.lvefRef * i.functionReduced,
    lvefSevere: 100 * e.lvefRef * i.functionSevere,
    tapseLow: e.tapseRef * i.functionReduced,
    vci: [e.vciRef * Math.sqrt(i.fillingLowRel), e.vciRef * Math.sqrt(i.fillingHighRel)] as [number, number],
    effusion: e.effusionMmPerMlKg * i.periFluidMlKg,
  };
}

/** What the sonographer describes in words (observations, not conclusions). */
export interface EchoObservation {
  arrest: boolean;
  septumFlat: boolean;
  rightCollapse: boolean;
}

/** Echo: LV function from the EF, filling from the IVC, RV from TAPSE and the septum, pericardial fluid in mm. */
export function echoKey(v: Record<string, number>, o: EchoObservation, mp: MonitorParams): InterpretationKey {
  const ref = echoReferences(mp);
  const rel = mp.interp.borderlineRel;
  const k = new KeyBuilder();
  if (o.arrest) {
    k.truth.push('geen_contracties');
    k.neutral.push(...INTERPRETATION_OPTIONS.echo.map((x) => x.id).filter((x) => x !== 'geen_contracties' && x !== 'lv_goed'));
    return k.done('Geen gecoördineerde contracties.');
  }
  const ef = num(v, 'lvef');
  const severe = below(ef, ref.lvefSevere, rel * ref.lvefSevere);
  const reduced = below(ef, ref.lvefLow, rel * ref.lvefLow);
  if (severe === 'ja') k.truth.push('lv_ernstig');
  else if (severe === 'grens') k.either.push(['lv_verminderd', 'lv_ernstig']);
  else k.level(['lv_verminderd', 'lv_goed'], reduced);
  const vci = num(v, 'vci');
  const vLo = below(vci, ref.vci[0], rel * ref.vci[0]);
  const vHi = above(vci, ref.vci[1], rel * ref.vci[1]);
  k.level(['ondervuld', 'normale_vulling', 'overvuld'], vLo, vHi);
  const tapse = below(num(v, 'tapse'), ref.tapseLow, rel * ref.tapseLow);
  k.flag('rv_verminderd', tapse);
  if (o.septumFlat) k.truth.push('rv_drukbelasting');
  const eff = num(v, 'effusion');
  const fluid = above(eff, ref.effusion, rel * ref.effusion);
  if (o.rightCollapse) {
    k.truth.push('pericardvocht', 'tamponadefysiologie');
    // The compressed ventricles are small: calling them underfilled is defensible, though the caval vein is wide.
    k.neutral.push('ondervuld');
  } else k.flag('pericardvocht', fluid);
  return k.done(
    `LVEF ${nl(ef)} % (${word(reduced, null)}), VCI ${nl(vci)} mm (${word(vLo, vHi)}), TAPSE ${nl(num(v, 'tapse'))} mm (${word(tapse, null)}), ` +
      `pericardvocht ${nl(eff)} mm${o.rightCollapse ? ' met diastolische collaps rechts' : ''}${o.septumFlat ? ', afgeplat septum' : ''}.`,
  );
}
