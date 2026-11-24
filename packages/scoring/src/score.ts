import { sbarQuality, type ActionMatch, type LoggedAction, type RunnerAction, type Scenario, type ScenarioRunner, type TrendPoint, type EndReason, type LogEntry, type AlarmEpisode } from '@dsim/scenario';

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
export const ANCHOR_LABEL: Record<string, string> = { start: 'de start van het scenario', arrest: 'de circulatiestilstand', schok: 'de eerste schok', rosc: 'het herstel van de circulatie' };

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
  subscores: { handelingen: number; veiligheid: number; beloop: number };
  /** Critical steps that were missed or late (they lower the safety subscore). */
  criticalMissed: ExpectedResult[];
  total: number;
  timeInTargetPct: number;
  firstAlarmT: number | null;
  firstExpectedT: number | null;
  /** Placeholder weighting, shown with every total (§10.6: never a total without subscores). */
  weightsNote: string;
}

interface MatchContext {
  weightKg: number;
  baseRr: number;
  baseVt: number;
  fluidTotalMl: number;
  lastDose: Record<string, number>;
}

/** Does one learner action satisfy one criterion? (cumulative criteria use the running context) */
export function matches(m: ActionMatch, a: RunnerAction, ctx: MatchContext, prior: RunnerAction[], priorCtx: MatchContext[]): boolean {
  const ok = (() => {
    switch (m.type) {
      case 'fluid_bolus':
        return a.type === 'fluid_bolus' && (!m.fluid || m.fluid.includes(a.fluid)) && a.volumeMl / ctx.weightKg >= (m.min_volume_ml_kg ?? 0);
      case 'fluid_total':
        return a.type === 'fluid_bolus' && (!m.fluid || m.fluid.includes(a.fluid)) && ctx.fluidTotalMl / ctx.weightKg >= (m.min_total_ml_kg ?? 0);
      case 'infusion_set':
        return a.type === 'infusion_set' && (!m.drug || m.drug.includes(a.drug)) && a.dose >= (m.min_dose ?? Number.MIN_VALUE) && a.dose <= (m.max_dose ?? Number.POSITIVE_INFINITY);
      case 'drug_bolus':
        return a.type === 'drug_bolus' && (!m.drug || m.drug.includes(a.drug)) && a.dose >= (m.min_dose ?? 0) && a.dose <= (m.max_dose_per_kg ?? Number.POSITIVE_INFINITY);
      case 'vent_set':
        return (
          a.type === 'vent_set' &&
          (m.fio2_min === undefined || (a.fio2 !== undefined && a.fio2 >= m.fio2_min)) &&
          (m.fio2_max === undefined || (a.fio2 !== undefined && a.fio2 <= m.fio2_max)) &&
          (m.rr_rel_min === undefined || (a.rr !== undefined && a.rr >= ctx.baseRr * m.rr_rel_min)) &&
          (m.vt_rel_min === undefined || (a.vtMl !== undefined && a.vtMl >= ctx.baseVt * m.vt_rel_min)) &&
          (m.peep_min === undefined || (a.peep !== undefined && a.peep >= m.peep_min))
        );
      case 'o2_device':
        return (
          a.type === 'o2_device' && (!m.device || m.device.includes(a.device)) &&
          (m.fio2_min === undefined || (a.device === 'masker') || (a.fio2 !== undefined && a.fio2 >= m.fio2_min)) &&
          (m.peep_min === undefined || (a.peep !== undefined && a.peep >= m.peep_min))
        );
      case 'intubate':
        return a.type === 'reintubate';
      case 'suction':
        return a.type === 'suction';
      case 'physio':
        return a.type === 'physio';
      case 'lab_request':
        return a.type === 'lab_request' && (!m.test || m.test.includes(a.test));
      case 'call':
        return (
          a.type === 'call' && (!m.who || m.who.includes(a.who)) &&
          (!m.sbar_complete || sbarQuality(a.sbar).complete) && (m.come === undefined || !!a.come === m.come)
        );
      case 'decision':
        return a.type === 'decision' && (!m.what || m.what.includes(a.what));
      case 'ino_stop':
        return a.type === 'infusion_set' && a.drug === 'ino' && a.dose === 0 && (ctx.lastDose.ino ?? 0) >= (m.from_min_ppm ?? 0);
      case 'defibrillate':
        return a.type === 'defibrillate' && (m.sync === undefined || a.sync === m.sync) && a.joules / ctx.weightKg >= (m.min_joules_per_kg ?? 0);
      case 'cpr':
        return a.type === 'cpr' && a.on;
      case 'pacing_set':
        return a.type === 'pacing_set' && (!m.mode || m.mode.includes(a.mode)) && a.rate >= (m.min_rate ?? 0);
      case 'cooling':
        return a.type === 'cooling' && a.targetC <= (m.max_temp ?? 40) && a.targetC >= (m.min_temp ?? 0);
      case 'ecmo':
        return a.type === 'ecmo' && a.flowLpm > 0;
      case 'iabp':
        return a.type === 'iabp' && a.on;
      case 'resternotomy':
      case 'reexploration':
      case 'drain_strip':
      case 'stop_resus':
      case 'rhythm_check':
      case 'rea_alarm':
        return a.type === m.type;
      case 'exam':
        return a.type === 'exam' && (!m.part || m.part.includes(a.part));
    }
  })();
  if (!ok) return false;
  if (m.without_prior && m.without_prior.length) {
    for (let i = 0; i < prior.length; i++) {
      if ((m.without_prior as ActionMatch[]).some((pm) => matches(pm, prior[i] as RunnerAction, priorCtx[i] as MatchContext, [], []))) return false;
    }
  }
  return true;
}

/** Walk the runlog once, building the cumulative context per action. */
function contexts(actions: LoggedAction[], weightKg: number, baseRr: number, baseVt: number) {
  const out: MatchContext[] = [];
  let fluid = 0;
  const lastDose: Record<string, number> = {};
  for (const la of actions) {
    const a = la.action;
    if (a.type === 'fluid_bolus') fluid += a.volumeMl;
    // `lastDose` must reflect the dose BEFORE this action (for ino_stop).
    out.push({ weightKg, baseRr, baseVt, fluidTotalMl: fluid, lastDose: { ...lastDose } });
    if (a.type === 'infusion_set') lastDose[a.drug] = a.dose;
  }
  return out;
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
}

export function scoreFrom(scenario: Scenario, x: ScoreInput): ScoreReport {
  const ctxs = contexts(x.actions, x.weightKg, x.baseRr, x.baseVt);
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
  const beloop = x.outcome === 'gestabiliseerd' ? 100 : x.outcome === 'overleden' ? 0 : x.outcome === 'verslechterd' ? Math.min(40, timeInTargetPct) : timeInTargetPct;
  const total = 0.5 * handelingen + 0.25 * veiligheid + 0.25 * beloop;
  const firstAlarm = x.alarms.filter((a) => a.priority !== 'low').reduce<number | null>((m, a) => (m === null || a.start < m ? a.start : m), null);
  const firstExpected = expected.reduce<number | null>((m, e) => (e.at !== null && (m === null || e.at < m) ? e.at : m), null);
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
    weightsNote: 'Indicatief: handelingen 50 %, veiligheid 25 % (schadelijke handelingen en gemiste of te late kritieke stappen), beloop 25 %. Tijdvensters starten bij een herkenbaar signaal. Placeholder-weging, nog niet door experts vastgesteld.',
  };
}
