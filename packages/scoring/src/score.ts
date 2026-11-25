import { DRUG_IDS, judge, optionLabel, requiredAnswers, type DrugId, type InterpretableTest, type Judgement, type LabResult } from '@dsim/physio-engine';
import { matchContexts, matches, TEST_NAME, type ActionMatch, type Consult, type MatchContext, type MdoRecord, type LoggedAction, type Order, type OrderKind, type RunnerAction, type Scenario, type ScenarioRunner, type TrendPoint, type EndReason, type LogEntry, type AlarmEpisode } from '@dsim/scenario';

/**
 * Status of an expected action. Windows start at an anchor: a recognisable event (the onset of the problem, a
 * cardiac arrest, the first shock, return of circulation) or the start of the scenario. An action before the anchor
 * does not count ('te vroeg'); an action after the late window is 'later uitgevoerd', not 'niet gedaan'. If the
 * anchor never happened, the action is 'n.v.t.' and does not count at all.
 */
export type ExpectedStatus = 'op tijd' | 'te laat' | 'later uitgevoerd' | 'te vroeg' | 'niet gedaan' | 'n.v.t.';

/** Credit per status (placeholder weighting, method choice of the builder, not a clinical value). */
export const STATUS_CREDIT: Record<ExpectedStatus, number> = { 'op tijd': 1, 'te laat': 0.5, 'later uitgevoerd': 0.25, 'te vroeg': 0, 'niet gedaan': 0, 'n.v.t.': 0 };
/** Safety penalty per weight point for a missed critical step (placeholder). */
const CRITICAL_MISS: Record<ExpectedStatus, number> = { 'op tijd': 0, 'te laat': 0.25, 'later uitgevoerd': 0.5, 'te vroeg': 1, 'niet gedaan': 1, 'n.v.t.': 0 };
const SAFETY_POINTS_PER_WEIGHT = 25;

/** Anchors that come from the engine or from learner actions rather than from the scenario timeline. */
export const ANCHOR_LABEL: Record<string, string> = { start: 'de start van het scenario', arrest: 'de circulatiestilstand', schok: 'de eerste schok', rosc: 'het herstel van de circulatie', 'mdo:gepland': 'het begin van het geplande MDO' };

/** Readable name of an anchor: built-in, a declared signal, or a timeline event ('het signaal: …'). */
export function anchorLabel(scenario: Scenario, anchor: string): string {
  const builtIn = ANCHOR_LABEL[anchor];
  if (builtIn) return builtIn;
  const declared = scenario.anchors.find((a) => a.id === anchor);
  if (declared) return declared.label.charAt(0).toLowerCase() + declared.label.slice(1);
  const ev = scenario.timeline.find((t) => t.id === anchor);
  return ev ? `het signaal (${ev.label.charAt(0).toLowerCase() + ev.label.slice(1)})` : anchor;
}

export interface ExpectedResult {
  id: string;
  label: string;
  weight: number;
  status: ExpectedStatus;
  at: number | null;
  /** Window in scenario time (already shifted by the anchor). */
  window: { start_s: number; end_s: number; late_end_s?: number };
  rationale: string;
  credit: number;
  anchor: string;
  anchorLabel: string;
  /** Time of the anchor, or null when it never happened ('n.v.t.'). */
  anchorT: number | null;
  /** First matching action before the anchor window, if any. */
  earlyAt: number | null;
  critical: boolean;
}

export interface HarmfulResult {
  id: string;
  label: string;
  weight: number;
  at: number;
  rationale: string;
  consequence: string;
}

export interface ScoreReport {
  scenarioId: string;
  scenarioVersion: string;
  outcome: EndReason | 'running';
  endT: number;
  expected: ExpectedResult[];
  harmful: HarmfulResult[];
  /** beloop is null when the course went outside the model (round 4): it is then neither credited nor punished. */
  subscores: { handelingen: number; veiligheid: number; beloop: number | null };
  /** Critical steps that were missed or late (they lower the safety subscore). */
  criticalMissed: ExpectedResult[];
  total: number;
  timeInTargetPct: number;
  firstAlarmT: number | null;
  firstExpectedT: number | null;
  /** Placeholder weighting, shown with every total (§10.6: never a total without subscores). */
  weightsNote: string;
  /** Round 3: each interpretation, judged against the state at the sampling time of the result. */
  interpretations: InterpretationResult[];
  /** Results (not physical examination) that were available but never interpreted. */
  uninterpreted: { labId: number; test: InterpretableTest; sampledAt: number }[];
  /** Round 4: moments from which the course is outside what the model computes. */
  outOfModel: { t: number; reason: string }[];
  /** Round 4: every order, with its start and whether the learner reassessed afterwards. */
  orders: OrderResult[];
  /** Round 4: recognising, ordering, carrying out and reassessing, apart. */
  werkwijze: Werkwijze;
}

export interface OrderResult {
  id: number;
  kind: OrderKind;
  label: string;
  t: number;
  startedAt: number | null;
  prefilled: boolean;
  outOfModel: string | null;
  /** First examination, result request or interpretation within the reassessment window after the start. */
  reassessedAt: number | null;
  /** End of that window (null when the order did not start). */
  reassessUntil: number | null;
  /** Round 5: withdrawn before the start. */
  cancelledAt: number | null;
}

export interface Werkwijze {
  herkennen: { juist: number; totaal: number; nietGeinterpreteerd: number };
  opdragen: { opTijd: number; totaal: number };
  uitvoeren: { gestart: number; totaal: number; mediaanWachtS: number | null };
  herbeoordelen: { ja: number; totaal: number };
}

/** Weight of a dose above the modelled range in the safety subscore (placeholder, like the other weights). */
const OUT_OF_RANGE_WEIGHT = 2;
const REASSESS_ACTIONS = new Set(['exam', 'lab_request', 'interpret']);

export interface InterpretationResult extends Judgement {
  t: number;
  labId: number;
  test: InterpretableTest;
  testName: string;
  sampledAt: number;
  answers: string[];
  answerLabels: string[];
  truthLabels: string[];
  note?: string;
  basis: string;
}

/** Trend points store saturations in %, conditions use the snapshot convention (fractions). */
export function trendVariable(p: TrendPoint, name: string): number {
  if (name === 'sao2' || name === 'svo2') return p[name] / 100;
  if (name === 'pap_map_ratio') return p.pap / Math.max(1, p.map);
  const v = (p as unknown as Record<string, unknown>)[name];
  return typeof v === 'number' ? v : Number.NaN;
}

export function scoreRun(scenario: Scenario, runner: ScenarioRunner): ScoreReport {
  const level = runner.level;
  const scen = { ...scenario, expected_actions: scenario.expected_actions.filter((e) => !e.levels || e.levels.includes(level)) };
  return scoreFrom(scen, {
    actions: runner.runlog.actions,
    trend: runner.trend,
    outcome: runner.status,
    endT: runner.t,
    log: runner.log,
    alarms: runner.alarmEpisodes,
    weightKg: runner.weightKg,
    baseRr: initialRr(scenario, runner),
    baseVt: scenario.patient.initial.ventilation.mode === 'mechanical' ? scenario.patient.initial.ventilation.vtMl : 0,
    labs: runner.labs,
    orders: runner.orders,
    outOfModel: runner.outOfModel,
    doseWarn: Object.fromEntries(DRUG_IDS.map((d) => [d, runner.patient.p.drugs[d].doseWarn])),
    fluidModelMaxMlKg: runner.patient.p.fluid.modelMaxMlKg,
    reassessS: runner.mp.order.reassess,
    consults: runner.consults,
    mdos: runner.mdos,
    cancelled: runner.orders.filter((o) => o.cancelledAt !== null).map((o) => o.action),
  });
}

function initialRr(scenario: Scenario, runner: ScenarioRunner): number {
  const v = scenario.patient.initial.ventilation;
  return v.mode === 'mechanical' ? v.rr : runner.patient.k.spontRr0;
}

export interface ScoreInput {
  actions: LoggedAction[];
  trend: TrendPoint[];
  outcome: EndReason | 'running';
  endT: number;
  log: LogEntry[];
  alarms: AlarmEpisode[];
  weightKg: number;
  baseRr: number;
  baseVt: number;
  /** Results that became available (interpretations refer to them). */
  labs: LabResult[];
  /** Round 4: orders and out-of-model moments from the run, the modelled dose limit per drug and the reassessment window. */
  orders: Order[];
  outOfModel: { t: number; reason: string }[];
  doseWarn: Partial<Record<DrugId, number>>;
  /** One bolus of fluid or blood above this volume (mL/kg) is outside the model. */
  fluidModelMaxMlKg: number;
  reassessS: number;
  /** Round 5: the consults as the colleague heard them (a call counts as getting help only if it was informative). */
  consults?: Consult[];
  /** Round 5: the actions of withdrawn orders. */
  cancelled?: RunnerAction[];
  /** Round 5b: the MDOs (a proposal counts as defensible only if the team took it over). */
  mdos?: MdoRecord[];
}

export function scoreFrom(scenario: Scenario, input: ScoreInput): ScoreReport {
  // Round 5: a withdrawn order was never given: it counts neither as treatment nor as harm.
  const withdrawn = new Set(input.cancelled ?? []);
  const x: ScoreInput = { ...input, actions: input.actions.filter((la) => !withdrawn.has(la.action)) };
  // Round 5: a call helps only when the colleague heard enough (all core values, or an arrest).
  const informative = (la: LoggedAction) => {
    if (!x.consults || la.action.type !== 'call') return undefined;
    const who = la.action.who;
    const c = x.consults.find((k) => k.t === la.t && k.who === who);
    return c ? c.kind === 'advies' || c.kind === 'reanimatie' : undefined;
  };
  // Round 5b: an MDO proposal is defensible when the team took it over.
  const adopted = (la: LoggedAction) => {
    if (!x.mdos || la.action.type !== 'mdo') return undefined;
    const a = la.action;
    const m = x.mdos.find((k) => k.t === la.t && k.choice === a.choice);
    return m ? m.adopted : undefined;
  };
  const ctxs = matchContexts(x.actions, x.weightKg, x.baseRr, x.baseVt, x.labs, informative, adopted);
  const matchTimes = (ms: ActionMatch[]) => {
    const out: number[] = [];
    for (let i = 0; i < x.actions.length; i++) {
      const la = x.actions[i] as LoggedAction;
      if (ms.some((m) => matches(m, la.action, ctxs[i] as MatchContext, x.actions.slice(0, i).map((p) => p.action), ctxs.slice(0, i)))) out.push(la.t);
    }
    return out;
  };
  const firstMatch = (ms: ActionMatch[]) => matchTimes(ms)[0] ?? null;
  const anchorT = (anchor: string): number | null => {
    if (anchor === 'start') return 0;
    if (anchor === 'schok') return x.actions.find((a) => a.action.type === 'defibrillate')?.t ?? null;
    return x.log.find((l) => l.ref === anchor)?.t ?? null;
  };
  // An infusion the learner started earlier and that still runs in range at time t (counts from the anchor).
  const runningAt = (ms: ActionMatch[], t: number) =>
    ms.some((m) => m.type === 'infusion_set' && (m.drug ?? []).some((drug) => {
      let last: RunnerAction | null = null;
      for (const la of x.actions) if (la.t < t && la.action.type === 'infusion_set' && la.action.drug === drug) last = la.action;
      return !!last && last.type === 'infusion_set' && last.dose >= (m.min_dose ?? Number.MIN_VALUE) && last.dose <= (m.max_dose ?? Number.POSITIVE_INFINITY);
    }));
  const expected: ExpectedResult[] = scenario.expected_actions.map((e) => {
    const anchor = e.window.anchor ?? 'start';
    const aT = anchorT(anchor);
    const shifted = { start_s: (aT ?? 0) + e.window.start_s, end_s: (aT ?? 0) + e.window.end_s, late_end_s: (aT ?? 0) + (e.window.late_end_s ?? e.window.end_s) };
    const times = matchTimes(e.match);
    const running = aT !== null && anchor !== 'start' && runningAt(e.match, shifted.start_s);
    const inside = aT === null ? [] : times.filter((t) => t >= shifted.start_s);
    const before = running ? [] : times.filter((t) => aT === null || t < shifted.start_s);
    const at = running ? shifted.start_s : inside[0] ?? null;
    let status: ExpectedStatus;
    if (aT === null) status = 'n.v.t.';
    else if (at !== null && at <= shifted.end_s) status = 'op tijd';
    else if (at !== null && at <= shifted.late_end_s) status = 'te laat';
    else if (at !== null) status = 'later uitgevoerd';
    else if (before.length) status = 'te vroeg';
    else status = 'niet gedaan';
    return {
      id: e.id, label: e.label, weight: e.weight, status, at, window: shifted, rationale: e.rationale, credit: STATUS_CREDIT[status],
      anchor, anchorLabel: anchorLabel(scenario, anchor), anchorT: aT, earlyAt: before[0] ?? null, critical: !!e.critical,
    };
  });
  const harmful: HarmfulResult[] = [];
  for (const h of scenario.harmful_actions) {
    const at = firstMatch(h.match);
    if (at !== null) harmful.push({ id: h.id, label: h.label, weight: h.weight, at, rationale: h.rationale, consequence: h.consequence });
  }
  // A dose or a bolus volume above the modelled range is a possible dosing error in every case (unless the scenario
  // names it already).
  const overdose = x.actions.find((la) => {
    const a = la.action;
    if (harmful.some((h) => h.at === la.t)) return false;
    if (a.type === 'fluid_bolus') return a.volumeMl / x.weightKg > x.fluidModelMaxMlKg;
    if (a.type !== 'infusion_set' && a.type !== 'drug_bolus') return false;
    const max = x.doseWarn[a.drug];
    return max !== undefined && a.dose > max;
  });
  if (overdose) {
    const o = x.orders.find((y) => y.t === overdose.t && y.action === overdose.action);
    const volume = overdose.action.type === 'fluid_bolus';
    harmful.push({
      id: 'buiten_bereik', label: `${volume ? 'Bolusvolume' : 'Dosis'} boven het gemodelleerde bereik${o ? `: ${o.label}` : ''}`, weight: OUT_OF_RANGE_WEIGHT, at: overdose.t,
      rationale: volume
        ? 'Een bolus boven het gemodelleerde volume is een mogelijke volume- of gewichtsfout. Controleer volume, inloopduur en gewicht voordat je opdraagt.'
        : 'Een dosis boven het gemodelleerde bereik is een mogelijke doseringsfout. Controleer dosis, eenheid en gewicht voordat je opdraagt.',
      consequence: `Gevolg onbekend: het model berekent niet betrouwbaar wat ${volume ? 'dit volume' : 'deze dosis'} doet; het beloop vanaf de toediening telt niet mee.`,
    });
  }
  const applicable = expected.filter((e) => e.status !== 'n.v.t.');
  const wSum = applicable.reduce((s, e) => s + e.weight, 0);
  const handelingen = wSum > 0 ? (100 * applicable.reduce((s, e) => s + e.weight * e.credit, 0)) / wSum : 100;
  // Safety: harmful actions AND missed critical steps (an untreated cardiac arrest is not 'safe').
  const criticalMissed = applicable.filter((e) => e.critical && CRITICAL_MISS[e.status] > 0);
  const veiligheid = Math.max(
    0,
    100 - SAFETY_POINTS_PER_WEIGHT * (harmful.reduce((s, h) => s + h.weight, 0) + criticalMissed.reduce((s, e) => s + e.weight * CRITICAL_MISS[e.status], 0)),
  );
  // Time in target: share of trend points in the second half of the run that satisfy the stabilisation targets.
  const ec = scenario.end_conditions.stabilized;
  const half = x.trend.filter((p) => p.t >= x.endT / 2);
  const inTarget = half.filter((p) => ec.all.every((c) => {
    const val = trendVariable(p, c.variable);
    if (!Number.isFinite(val)) return false;
    return c.op === '<' ? val < c.value : c.op === '<=' ? val <= c.value : c.op === '>' ? val > c.value : val >= c.value;
  })).length;
  const timeInTargetPct = half.length ? (100 * inTarget) / half.length : 0;
  // Outside the model the course is not computed reliably: no apparent success, and no blame for what the model invents.
  const beloop = x.outOfModel.length ? null : x.outcome === 'gestabiliseerd' ? 100 : x.outcome === 'overleden' ? 0 : x.outcome === 'verslechterd' ? Math.min(40, timeInTargetPct) : timeInTargetPct;
  const total = beloop === null ? (0.5 * handelingen + 0.25 * veiligheid) / 0.75 : 0.5 * handelingen + 0.25 * veiligheid + 0.25 * beloop;
  const firstAlarm = x.alarms.filter((a) => a.priority !== 'low').reduce<number | null>((m, a) => (m === null || a.start < m ? a.start : m), null);
  const firstExpected = expected.reduce<number | null>((m, e) => (e.at !== null && (m === null || e.at < m) ? e.at : m), null);
  const interpretations: InterpretationResult[] = [];
  for (const la of x.actions) {
    const a = la.action;
    if (a.type !== 'interpret') continue;
    const lab = x.labs.find((l) => l.id === a.labId && l.availableAt <= la.t);
    if (!lab?.key || lab.test === 'exam') continue;
    const test = lab.test as InterpretableTest;
    interpretations.push({
      ...judge(lab.key, a.answers), t: la.t, labId: lab.id, test, testName: TEST_NAME[test], sampledAt: lab.sampledAt, answers: a.answers,
      answerLabels: a.answers.map((id) => optionLabel(test, id)), truthLabels: requiredAnswers(lab.key).map((id) => optionLabel(test, id)), note: a.note, basis: lab.key.basis,
    });
  }
  const orders: OrderResult[] = x.orders.map((o) => {
    const until = o.startedAt === null ? null : o.startedAt + x.reassessS;
    const re = until === null ? undefined : x.actions.find((la) => REASSESS_ACTIONS.has(la.action.type) && la.t > (o.startedAt as number) && la.t <= until);
    return { id: o.id, kind: o.kind, label: o.label, t: o.t, startedAt: o.startedAt, prefilled: o.prefilled, outOfModel: o.outOfModel, reassessedAt: re?.t ?? null, reassessUntil: until, cancelledAt: o.cancelledAt ?? null };
  });
  const started = orders.filter((o) => o.startedAt !== null);
  const waits = started.map((o) => (o.startedAt as number) - o.t).sort((a, b) => a - b);
  // Only treatments whose window ended within the run (or that were reassessed) count for reassessment.
  const judged = started.filter((o) => o.reassessedAt !== null || (o.reassessUntil as number) <= x.endT);
  const interpreted = new Set(interpretations.map((i) => i.labId));
  const uninterpreted = x.labs.filter((l) => l.test !== 'exam' && l.key && !interpreted.has(l.id)).map((l) => ({ labId: l.id, test: l.test as InterpretableTest, sampledAt: l.sampledAt }));
  return {
    scenarioId: scenario.id,
    scenarioVersion: scenario.version,
    outcome: x.outcome,
    endT: x.endT,
    expected,
    harmful,
    subscores: { handelingen, veiligheid, beloop },
    criticalMissed,
    total,
    timeInTargetPct,
    firstAlarmT: firstAlarm,
    firstExpectedT: firstExpected,
    weightsNote: `Indicatief: handelingen 50 %, veiligheid 25 % (schadelijke handelingen en gemiste of te late kritieke stappen), beloop 25 %. Tijdvensters starten bij een herkenbaar signaal; een opdracht telt op het moment van opdragen.${beloop === null ? ' Het beloop telt niet mee omdat het buiten het model ging; het totaal is herwogen over handelingen en veiligheid.' : ''} Placeholder-weging, nog niet door experts vastgesteld.`,
    interpretations,
    uninterpreted,
    outOfModel: x.outOfModel,
    orders,
    werkwijze: {
      herkennen: { juist: interpretations.filter((i) => i.verdict === 'juist').length, totaal: interpretations.length, nietGeinterpreteerd: uninterpreted.length },
      opdragen: { opTijd: applicable.filter((e) => e.status === 'op tijd').length, totaal: applicable.length },
      uitvoeren: { gestart: started.length, totaal: orders.filter((o) => o.cancelledAt === null).length, mediaanWachtS: waits.length ? (waits[Math.floor((waits.length - 1) / 2)] as number) : null },
      herbeoordelen: { ja: judged.filter((o) => o.reassessedAt !== null).length, totaal: judged.length },
    },
  };
}
