import type { Scenario, ScenarioRunner, TrendPoint } from '@dsim/scenario';
import { herkomst } from '@dsim/parameters';
import { optionLabel } from '@dsim/physio-engine';
import { heardList, MDO_LABEL, MDO_SOURCE_TEXT, nlNumber, rationaleCheck, REPORT_LABEL, TEST_NAME, type Consult } from '@dsim/scenario';
import { anchorLabel, type ExpectedResult, type OrderResult, type ScoreReport } from './score';

export interface DebriefEvent {
  t: number;
  kind: 'verwacht' | 'schadelijk' | 'gebeurtenis' | 'interpretatie';
  title: string;
  text: string;
}

/** A moment in the learner's own run, with the state at that time, what they did next and a question to reflect on. */
export interface DecisionMoment {
  t: number;
  anchor: string;
  anchorLabel: string;
  state: string;
  actions: { t: number; text: string }[];
  question: string;
}

export interface Debrief {
  title: string;
  outcomeText: string;
  summary: string;
  /** Points about this run: what went well, what was missed, late or harmful (in that order of importance). */
  personalPoints: string[];
  /** The scenario's general learning points (the same for every run). */
  learningPoints: string[];
  decisionMoments: DecisionMoment[];
  /** Round 3: the learner's interpretations next to the state at the sampling time. */
  interpretations: InterpretationPoint[];
  /** Results that were available but not interpreted ("ECG (afgenomen 1:30)"). */
  uninterpreted: string[];
  /** Round 4: each order with the moment of ordering and of starting, and the reassessment after it. */
  orders: OrderPoint[];
  /** Round 5: each consult as the colleague heard it: the values (wrong ones next to the monitor), the request and the outcome. */
  consults: ConsultPoint[];
  /** Round 5b: each MDO: the state then, the proposal and rationale, the team's decision and reason, the considerations. */
  mdos: MdoPoint[];
  /** Round 6: which patient this was (the standard patient, or a drawn variant). */
  patient: PatientVariantInfo;
  events: DebriefEvent[];
  /** Round 17.1 (H6): which sentences of history and operation report were a clue, and why (only after the run). */
  clues: { text: string; why: string }[];
  /** Round 17.1 (H9): every request for a clue during play ("Aanwijzing gevraagd om 4:12"). */
  clueRequests: { t: number; text: string }[];
  limitations: string[];
  references: Scenario['references'];
  review: Scenario['clinical_review'];
}

/** Round 6: one drawn property of this patient next to its typical value in this case. */
export interface PatientProperty {
  id: string;
  /** Short name (register labels), or the register description. */
  label: string;
  description: string;
  unit: string;
  value: number;
  typical: number;
  /** The room the draw had in this case. */
  low: number;
  high: number;
  /** Relative difference with the typical value (−0.2: 20 % lower). */
  rel: number;
  direction: 'lager' | 'hoger' | 'typisch';
  /** What the lower or higher value meant for this patient, if the register says so. */
  meaning: string | null;
}

/** Round 6: the patient of this run. */
export interface PatientVariantInfo {
  /** 0: the patient as the case describes; otherwise the patient number. */
  variant: number;
  /** How severe the course was (1: as described). */
  severity: number;
  /** The severity room of this case (0.2: from 0.8 to 1.2), or null if its course does not vary. */
  severitySpread: number | null;
  /** What the severity is about, in words ("hoe snel het in het pericard bloedt"). */
  severityLabel: string | null;
  /** Drawn properties nobody can measure at the bed (herkomst onbekend), in the order of the case's list. */
  properties: PatientProperty[];
  /** Drawn starting values (herkomst gemeten): what the monitor showed at the start. */
  starting: PatientProperty[];
  /** One sentence for the debrief and the report. */
  text: string;
}

export interface ConsultPoint {
  t: number;
  who: string;
  /** "MAP 52, hartfrequentie 110 en saturatie 97 %". */
  heard: string;
  /** "CVD: jij 5, monitor 15". */
  wrong: string[];
  /** Core values that were not named. */
  missing: string[];
  /** "komen; advies; diureticum: bezwaar". */
  request: string;
  outcome: string;
}

export interface MdoPoint {
  kind: 'gepland' | 'op_verzoek';
  openedAt: number;
  /** When the decision fell (null: the case ended first). */
  t: number | null;
  question: string;
  /** "kinderintensivist (supervisor), kindercardioloog en ...". */
  roles: string;
  /** The patient at the decision: "MAP 67, HF 103, CVD 12, saturatie 97 %, CI 2,2, lactaat 2,6, drains 40 mL/u". */
  state: string;
  choice: string | null;
  why: string;
  adopted: boolean;
  decision: string | null;
  text: string;
  executed: string;
  /** The case's considerations per option (the learner's choice and the decision marked). */
  options: { label: string; pro: string[]; contra: string[]; chosen: boolean; decided: boolean }[];
  panel: string[];
  /** Which considerations the rationale named (a keyword check, not a judgement of content). */
  checks: { label: string; found: boolean }[];
  sources: string[];
}

export interface OrderPoint {
  label: string;
  ordered: number;
  started: number | null;
  /** "3:00 later", "ligt klaar: 0:20 later", "niet gestart vóór het einde". */
  wait: string;
  /** "opnieuw beoordeeld na 2:10", "niet opnieuw beoordeeld binnen 10:00", or '' (window not over). */
  reassessed: string;
  outOfModel: string | null;
}

export interface InterpretationPoint {
  t: number;
  /** "ECG, afgenomen 1:30" */
  result: string;
  verdict: 'juist' | 'deels juist' | 'onjuist';
  yours: string;
  truth: string;
  basis: string;
  /** "Gemist: …; niet passend bij de uitslag: …" (empty when juist). */
  feedback: string;
  note?: string;
}

const OUTCOME_TEXT: Record<string, string> = {
  gestabiliseerd: 'De patiënt is gestabiliseerd: de doelwaarden werden gedurende de ingestelde tijd gehaald.',
  verslechterd: 'De patiënt verslechterde tot voorbij de drempels.',
  overleden: 'De patiënt is overleden. In de tijdlijn zie je wanneer de circulatie stilviel en wat er daarna gebeurde.',
  'tijd verstreken': 'De tijd is verstreken zonder dat de doelwaarden stabiel werden gehaald.',
  beëindigd: 'Het scenario is handmatig beëindigd.',
  running: 'Het scenario loopt nog.',
};

/** How long after a decision moment the learner's actions are shown (presentation choice, not a clinical value). */
const DECISION_SPAN_S = 180;
/** At most this many actions per decision moment. */
const DECISION_MAX_ACTIONS = 6;

const RHYTHM_NL: Record<string, string> = {
  sinus: 'sinusritme', af: 'boezemfibrilleren', jet: 'JET', avb3: 'totaal AV-blok', vt: 'ventrikeltachycardie', vf: 'ventrikelfibrilleren', asystole: 'asystolie', pea: 'PEA',
};

export function fmtClock(t: number): string {
  const s = Math.max(0, Math.round(t));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Duration in words: "40 s" or "3:20 min". */
function fmtSpan(s: number): string {
  const r = Math.max(0, Math.round(s));
  return r < 60 ? `${r} s` : `${fmtClock(r)} min`;
}

/** The state just after a moment (the first trend point after it): what the learner saw once the signal was there. */
function after(trend: TrendPoint[], t: number): TrendPoint | undefined {
  return trend.find((p) => p.t > t) ?? trend[trend.length - 1];
}

function stateText(p: TrendPoint | undefined): string {
  if (!p) return 'geen gegevens';
  const n = (v: number) => (Number.isFinite(v) ? String(Math.round(v)) : '–');
  const lac = `lactaat ${Number.isFinite(p.lactate) ? p.lactate.toFixed(1).replace('.', ',') : '–'} mmol/L`;
  // Without output there is no pressure, pulse rate or saturation to read: say so instead of showing model values.
  if (p.arrest) return ['geen output (circulatiestilstand)', `CVD ${n(p.cvp)} mmHg`, lac, RHYTHM_NL[p.rhythm] ?? p.rhythm].join(' · ');
  const parts = [`MAP ${n(p.map)} mmHg`, `frequentie ${n(p.hr)}/min`, `CVD ${n(p.cvp)} mmHg`, `SaO2 ${n(p.sao2)} %`];
  if (Number.isFinite(p.pap) && p.pap > 0) parts.push(`PAP ${n(p.pap)} mmHg`);
  parts.push(lac);
  parts.push(RHYTHM_NL[p.rhythm] ?? p.rhythm);
  return parts.join(' · ');
}

/** One sentence per expected action that did not go as intended, and one for the critical steps that did. */
function expectedPoint(e: ExpectedResult): string | null {
  const since = (t: number) => (e.anchorT !== null ? fmtSpan(t - e.anchorT) : fmtClock(t));
  const why = e.rationale ? ` ${e.rationale}` : '';
  switch (e.status) {
    case 'op tijd':
      return e.critical ? `Goed: ${lc(e.label)}, ${since(e.at ?? 0)} na ${e.anchorLabel}.` : null;
    case 'te laat':
      return `${e.label}: pas ${since(e.at ?? 0)} na ${e.anchorLabel}; het venster liep tot ${since(e.window.end_s)}.${why}`;
    case 'later uitgevoerd':
      return `${e.label}: pas ${since(e.at ?? 0)} na ${e.anchorLabel}, ruim na het venster (tot ${since(e.window.late_end_s ?? e.window.end_s)}).${why}`;
    case 'te vroeg':
      return `${e.label}: alleen gedaan vóór ${e.anchorLabel} (om ${fmtClock(e.earlyAt ?? 0)}) en daarna niet meer; dat telt niet voor deze stap.${why}`;
    case 'niet gedaan':
      return `${e.label}: niet gedaan${e.critical ? ' (een kritieke stap: dit telt ook mee in de veiligheid)' : ''}.${why}`;
    case 'n.v.t.':
      return null;
  }
}

const lc = (x: string) => x.charAt(0).toLowerCase() + x.slice(1);

function personalPoints(score: ScoreReport): string[] {
  const out: string[] = [];
  for (const h of score.harmful) out.push(`Schadelijk: ${lc(h.label)} om ${fmtClock(h.at)}. ${[h.rationale, h.consequence].filter(Boolean).join(' ')}`.trim());
  const order: ExpectedResult['status'][] = ['niet gedaan', 'te vroeg', 'later uitgevoerd', 'te laat'];
  const byImportance = [...score.expected].sort((a, b) => Number(b.critical) - Number(a.critical) || order.indexOf(a.status) - order.indexOf(b.status));
  for (const e of byImportance) {
    if (e.status === 'op tijd' || e.status === 'n.v.t.') continue;
    const p = expectedPoint(e);
    if (p) out.push(p);
  }
  for (const e of score.expected) {
    if (e.status !== 'op tijd') continue;
    const p = expectedPoint(e);
    if (p) out.push(p);
  }
  const otherOnTime = score.expected.filter((e) => e.status === 'op tijd' && !e.critical).map((e) => lc(e.label));
  if (otherOnTime.length) out.push(`Op tijd: ${otherOnTime.join('; ')}.`);
  const na = score.expected.filter((e) => e.status === 'n.v.t.');
  if (na.length) out.push(`Niet beoordeeld, omdat het moment in jouw beloop niet voorkwam: ${na.map((e) => `${lc(e.label)} (na ${e.anchorLabel})`).join('; ')}.`);
  const interp = interpretationSummary(score);
  if (interp) out.push(interp);
  out.push(...orderSummary(score));
  if (!out.length) out.push('Er zijn in dit beloop geen verwachte handelingen beoordeeld.');
  return out;
}

const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

function interpretationPoints(score: ScoreReport): InterpretationPoint[] {
  return score.interpretations.map((i) => {
    const names = (ids: string[]) => ids.map((id) => optionLabel(i.test, id)).join(', ');
    const feedback = [i.missed.length ? `gemist: ${names(i.missed)}` : '', i.wrong.length ? `niet passend bij de uitslag: ${names(i.wrong)}` : ''].filter(Boolean).join('; ');
    return {
      t: i.t, result: `${cap(i.testName)}, afgenomen ${fmtClock(i.sampledAt)}`, verdict: i.verdict, yours: i.answerLabels.join(', ') || 'geen keuze',
      truth: i.truthLabels.join(', ') || 'geen afwijkingen', basis: i.basis, feedback: feedback ? cap(feedback) + '.' : '', note: i.note,
    };
  });
}

function orderPoints(score: ScoreReport): OrderPoint[] {
  return score.orders.map((o: OrderResult) => ({
    label: o.label,
    ordered: o.t,
    started: o.startedAt,
    wait: o.cancelledAt !== null ? `ingetrokken na ${fmtSpan(o.cancelledAt - o.t)}` : o.startedAt === null ? 'niet gestart vóór het einde' : `${o.prefilled ? 'lag klaar: ' : ''}${fmtSpan(o.startedAt - o.t)} later`,
    reassessed: o.startedAt === null ? '' : o.reassessedAt !== null ? `opnieuw beoordeeld ${fmtSpan(o.reassessedAt - o.startedAt)} na de start` : o.reassessUntil !== null && o.reassessUntil <= score.endT ? `niet opnieuw beoordeeld binnen ${fmtSpan(o.reassessUntil - o.startedAt)}` : '',
    outOfModel: o.outOfModel,
  }));
}

const CONSULT_OUTCOME: Record<Consult['kind'], string> = {
  reanimatie: 'korte melding tijdens een stilstand',
  onvolledig: 'SBAR niet ingevuld: wedervraag zonder advies',
  wedervraag: 'wedervraag zonder advies',
  advies: 'je collega kon helpen',
};
const nl0 = (x: number | undefined) => (x === undefined ? '–' : nlNumber(Math.round(x)));

/** Round 5: what the colleague heard in each consult. */
function consultPoints(runner: ScenarioRunner): ConsultPoint[] {
  return runner.consults.map((c) => ({
    t: c.t,
    who: c.label,
    heard: heardList(c.heard),
    wrong: c.wrong.map((k) => `${REPORT_LABEL[k]}: jij ${nl0(c.heard[k])}, monitor ${nl0(c.shown[k])}`),
    missing: c.missing.map((k) => REPORT_LABEL[k]),
    request: [c.request.come ? 'komen' : '', c.request.advice ? 'advies' : '', ...c.verdicts.map((v) => `${v.proposal}: ${v.verdict.replace('_', ' ')}`)].filter(Boolean).join('; ') || 'geen herkenbare vraag',
    outcome: `${c.kind === 'wedervraag' && c.missing.length ? `wedervraag: ${c.missing.map((k) => REPORT_LABEL[k]).join(', ')} ${c.missing.length === 1 ? 'ontbrak' : 'ontbraken'}` : CONSULT_OUTCOME[c.kind]}${c.comes ? '; komt naar je toe' : ''}`,
  }));
}

const fmtDec = (x: number, d = 1) => nlNumber(Math.round(x * 10 ** d) / 10 ** d);

/** Round 5b: each MDO with the case's considerations. */
function mdoPoints(s: Scenario, runner: ScenarioRunner): MdoPoint[] {
  const m = s.mdo;
  return runner.mdos.map((r) => {
    const st = r.state;
    const state = [`MAP ${nl0(st.map)}`, `HF ${nl0(st.hr)}`, `CVD ${nl0(st.cvp)}`, st.spo2 === null ? 'saturatie niet te meten' : `saturatie ${nl0(st.spo2)} %`, `CI ${fmtDec(st.ci)}`, `lactaat ${fmtDec(st.lactate)}`, `drains ${nl0(st.drain)} mL/u`].join(', ');
    return {
      kind: r.kind, openedAt: r.openedAt, t: r.t, question: r.question,
      roles: r.roles.map((x) => lc(runner.team.find((tm) => tm.id === x)?.label ?? x)).join(', '),
      state, choice: r.choice ? MDO_LABEL[r.choice] : null, why: r.why, adopted: r.adopted,
      decision: r.decision ? MDO_LABEL[r.decision] : null, text: r.text, executed: r.executed,
      options: (m?.options ?? []).map((o) => ({ label: MDO_LABEL[o.option], pro: o.pro, contra: o.contra, chosen: o.option === r.choice, decided: o.option === r.decision })),
      panel: m?.panel ?? [], checks: r.choice ? rationaleCheck(m?.keys ?? [], r.why) : [], sources: (m?.sources ?? []).map((x) => MDO_SOURCE_TEXT[x] ?? x),
    };
  });
}

/** Round 5b: personal points about each MDO: taken over, not taken over (and why), or not finished. */
function mdoSummary(runner: ScenarioRunner): string[] {
  return runner.mdos.map((r) => {
    const at = fmtClock(r.t ?? r.openedAt);
    if (r.t === null) return `MDO ${at}: het overleg werd niet afgerond.`;
    if (!r.choice) return `MDO ${at}: je deed geen voorstel.`;
    return r.adopted
      ? `MDO ${at}: het team nam je voorstel (${MDO_LABEL[r.choice].toLowerCase()}) over.`
      : `MDO ${at}: het team nam je voorstel (${MDO_LABEL[r.choice].toLowerCase()}) niet over${r.decision ? `, en koos: ${MDO_LABEL[r.decision].toLowerCase()}` : ''}.`;
  });
}

/** Round 5: personal points about consulting: wrongly named values and calls the colleague could not help with. */
function consultSummary(runner: ScenarioRunner): string[] {
  const out: string[] = [];
  for (const c of runner.consults) {
    if (c.wrong.length) out.push(`Overleg ${fmtClock(c.t)} met ${lc(c.label)}: je noemde ${c.wrong.map((k) => `${REPORT_LABEL[k]} ${nl0(c.heard[k])} (monitor ${nl0(c.shown[k])})`).join(', ')}. Je collega ging uit van jouw getallen.`);
    else if (c.kind === 'wedervraag' && c.missing.length) out.push(`Overleg ${fmtClock(c.t)} met ${lc(c.label)}: ${c.missing.map((k) => REPORT_LABEL[k]).join(', ')} ${c.missing.length === 1 ? 'ontbrak' : 'ontbraken'}, dus je collega kon nog niet helpen.`);
  }
  return out;
}

/** Personal points about the orders: what went outside the model, and reassessment after treatments. */
function orderSummary(score: ScoreReport): string[] {
  const out: string[] = [];
  if (score.outOfModel.length) {
    out.push(`Buiten het model vanaf ${fmtClock(score.outOfModel[0]!.t)}: ${score.outOfModel.map((x) => x.reason).join('; ')}. Het gevolg is onbekend; het beloop vanaf dat moment telt niet mee.`);
  }
  const h = score.werkwijze.herbeoordelen;
  if (h.totaal) out.push(`Herbeoordeling: na ${h.ja} van ${h.totaal} gestarte opdrachten heb je binnen het venster opnieuw onderzocht, een uitslag aangevraagd of geïnterpreteerd.`);
  return out;
}

/** One personal point about interpreting: a count, plus the results that were not interpreted. */
function interpretationSummary(score: ScoreReport): string | null {
  const n = (v: string) => score.interpretations.filter((i) => i.verdict === v).length;
  const parts: string[] = [];
  if (score.interpretations.length) parts.push(`Interpretaties: ${n('juist')} juist, ${n('deels juist')} deels juist, ${n('onjuist')} onjuist (zie 'Jouw interpretaties').`);
  if (score.uninterpreted.length) parts.push(`Niet geïnterpreteerd: ${score.uninterpreted.map((u) => `${TEST_NAME[u.test]} (afgenomen ${fmtClock(u.sampledAt)})`).join('; ')}.`);
  return parts.length ? parts.join(' ') : null;
}

/** Anchor time in this run (same rules as the scoring windows, plus 'na:<id>' = the learner's own expected action). */
function anchorTime(anchor: string, runner: ScenarioRunner, score: ScoreReport): number | null {
  if (anchor.startsWith('na:')) return score.expected.find((e) => e.id === anchor.slice(3))?.at ?? null;
  if (anchor === 'start') return 0;
  if (anchor === 'schok') return runner.runlog.actions.find((a) => a.action.type === 'defibrillate')?.t ?? null;
  return runner.log.find((l) => l.ref === anchor)?.t ?? null;
}

function momentLabel(scenario: Scenario, score: ScoreReport, anchor: string): string {
  if (!anchor.startsWith('na:')) return anchorLabel(scenario, anchor);
  const e = score.expected.find((x) => x.id === anchor.slice(3));
  return e ? `jouw handeling: ${lc(e.label)}` : anchor;
}

function decisionMoments(scenario: Scenario, runner: ScenarioRunner, score: ScoreReport): DecisionMoment[] {
  const moments = scenario.debrief.decision_moments
    .map((m) => ({ m, t: anchorTime(m.anchor, runner, score) }))
    .filter((x): x is { m: (typeof x)['m']; t: number } => x.t !== null)
    .sort((a, b) => a.t - b.t);
  return moments.map(({ m, t }, i) => {
    const next = moments[i + 1]?.t;
    const until = Math.min(t + DECISION_SPAN_S, next !== undefined && next > t ? next : Number.POSITIVE_INFINITY);
    // What the learner did: direct actions and orders (at the moment of ordering).
    const actions = runner.log.filter((l) => (l.kind === 'actie' || (l.kind === 'opdracht' && l.ref?.startsWith('opdracht:'))) && l.t >= t && l.t < until).slice(0, DECISION_MAX_ACTIONS).map((l) => ({ t: l.t, text: l.text }));
    return { t, anchor: m.anchor, anchorLabel: momentLabel(scenario, score, m.anchor), state: stateText(after(runner.trend, t)), actions, question: m.question };
  });
}

/** Debrief generator (§7, §9.1): one timeline with values, actions and expected actions, plus limitations. */
export function buildDebrief(scenario: Scenario, runner: ScenarioRunner, score: ScoreReport): Debrief {
  const events: DebriefEvent[] = [];
  const explain = (ref: string) => scenario.debrief.events.find((e) => e.ref === ref)?.text;
  // Only scenario events that actually happened (conditional escalations may not fire), at their real time.
  for (const entry of runner.log) {
    const ev = entry.ref ? scenario.timeline.find((x) => x.id === entry.ref) : undefined;
    if (ev && (entry.kind === 'gebeurtenis' || entry.kind === 'scenario')) events.push({ t: entry.t, kind: 'gebeurtenis', title: ev.label, text: explain(ev.id) ?? '' });
    const sig = entry.ref && entry.kind === 'scenario' ? scenario.anchors.find((a) => a.id === entry.ref) : undefined;
    if (sig) events.push({ t: entry.t, kind: 'gebeurtenis', title: sig.label, text: explain(sig.id) ?? '' });
  }
  for (const e of score.expected) {
    if (e.status === 'n.v.t.') continue;
    events.push({
      t: e.at ?? e.earlyAt ?? e.window.end_s,
      kind: 'verwacht',
      title: `${e.label} — ${e.status}`,
      text: [explain(e.id), e.rationale].filter(Boolean).join(' '),
    });
  }
  for (const h of score.harmful) {
    events.push({ t: h.at, kind: 'schadelijk', title: h.label, text: [h.consequence, explain(h.id)].filter(Boolean).join(' ') });
  }
  const interpretations = interpretationPoints(score);
  for (const i of interpretations) {
    events.push({ t: i.t, kind: 'interpretatie', title: `Interpretatie ${lc(i.result)} — ${i.verdict}`, text: `Jij: ${i.yours}. Op dat moment: ${i.truth}.` });
  }
  events.sort((a, b) => a.t - b.t);
  return {
    title: `${scenario.id} · ${scenario.title}`,
    outcomeText: `${OUTCOME_TEXT[score.outcome] ?? ''}${score.outOfModel.length ? ` Let op: vanaf ${fmtClock(score.outOfModel[0]!.t)} ging het beloop buiten het model (${score.outOfModel[0]!.reason}); wat daarna gebeurde, is niet betrouwbaar.` : ''}`,
    summary: scenario.debrief.summary,
    personalPoints: [...personalPoints(score), ...consultSummary(runner), ...mdoSummary(runner)],
    learningPoints: scenario.debrief.learning_points,
    decisionMoments: decisionMoments(scenario, runner, score),
    interpretations,
    uninterpreted: score.uninterpreted.map((u) => `${cap(TEST_NAME[u.test])}, afgenomen ${fmtClock(u.sampledAt)}`),
    orders: orderPoints(score),
    consults: consultPoints(runner),
    mdos: mdoPoints(scenario, runner),
    patient: patientVariant(scenario, runner),
    events,
    clues: scenario.clues.map((c) => ({ text: c.text, why: c.why })),
    clueRequests: runner.runlog.actions.filter((a) => a.action.type === 'clue_request').map((a) => ({ t: a.t, text: `Aanwijzing gevraagd om ${fmtClock(a.t)}` })),
    limitations: scenario.known_limitations,
    references: scenario.references,
    review: scenario.clinical_review,
  };
}

/** Structural: a draw within a fifth of its room around the typical value reads as "typisch". */
const TYPICAL_POSITION = 0.2;
const SEVERITY_DECIMALS = 2;

/** Round 6: which patient the learner had, drawn property by drawn property. */
export function patientVariant(scenario: Scenario, runner: ScenarioRunner): PatientVariantInfo {
  const props: PatientProperty[] = [];
  const start: PatientProperty[] = [];
  for (const x of scenario.variability.sample) {
    const i = runner.params.info[x.id];
    if (!i || i.method !== 'gesampled' || i.typical === undefined) continue;
    const typical = i.typical;
    const low = i.sample_low ?? typical;
    const high = i.sample_high ?? typical;
    const room = i.value >= typical ? high - typical : typical - low;
    const pos = room > 0 ? (i.value - typical) / room : 0;
    const direction: PatientProperty['direction'] = Math.abs(pos) < TYPICAL_POSITION ? 'typisch' : pos < 0 ? 'lager' : 'hoger';
    const p: PatientProperty = {
      id: i.id, label: i.label ?? i.description, description: i.description, unit: i.unit, value: i.value, typical, low, high,
      rel: typical !== 0 ? i.value / typical - 1 : 0,
      direction,
      meaning: direction === 'typisch' || !i.meaning ? null : i.meaning[direction],
    };
    (herkomst(i) === 'gemeten' ? start : props).push(p);
  }
  const course = scenario.variability.course;
  const spread = course?.spread ?? null;
  const variant = runner.variant;
  let text: string;
  if (!variant) text = 'Standaardpatiënt: de casus zoals beschreven, zonder trekking.';
  else {
    const what = course ? ` (${course.label})` : '';
    const f = fmtDec(runner.severity, SEVERITY_DECIMALS);
    const sev = spread === null ? '' : runner.severity > 1 + TYPICAL_POSITION * spread ? ` Het beloop${what} was ernstiger dan beschreven (factor ${f}).`
      : runner.severity < 1 - TYPICAL_POSITION * spread ? ` Het beloop${what} was milder dan beschreven (factor ${f}).` : ` Het beloop${what} was ongeveer zoals beschreven.`;
    const off = props.filter((p) => p.direction !== 'typisch').map((p) => `${/^[A-Z][a-z]/.test(p.label) ? lc(p.label) : p.label} ${p.direction}${p.meaning ? ` (${p.meaning})` : ''}`);
    text = `Patiënt nr. ${variant}.${sev}${off.length ? ` Anders dan typisch: ${off.join('; ')}.` : ' De eigenschappen die je aan bed niet meet, lagen dicht bij typisch.'}`;
  }
  return { variant, severity: runner.severity, severitySpread: spread, severityLabel: course?.label ?? null, properties: props, starting: start, text };
}
