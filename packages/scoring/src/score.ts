import type { ActionMatch, LoggedAction, RunnerAction, Scenario, ScenarioRunner, TrendPoint, EndReason, LogEntry, AlarmEpisode } from '@dsim/scenario';

export type ExpectedStatus = 'op tijd' | 'te laat' | 'niet gedaan';

export interface ExpectedResult {
  id: string;
  label: string;
  weight: number;
  status: ExpectedStatus;
  at: number | null;
  window: { start_s: number; end_s: number; late_end_s?: number };
  rationale: string;
  credit: number;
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
          (!m.sbar_complete || [a.sbar.s, a.sbar.b, a.sbar.a, a.sbar.r].every((x) => x.trim().length > 0))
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
        return a.type === m.type;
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
  const firstMatch = (ms: ActionMatch[]) => {
    for (let i = 0; i < x.actions.length; i++) {
      const la = x.actions[i] as LoggedAction;
      if (ms.some((m) => matches(m, la.action, ctxs[i] as MatchContext, x.actions.slice(0, i).map((p) => p.action), ctxs.slice(0, i)))) return la.t;
    }
    return null;
  };
  const expected: ExpectedResult[] = scenario.expected_actions.map((e) => {
    const at = firstMatch(e.match);
    const late = e.window.late_end_s ?? e.window.end_s;
    let status: ExpectedStatus = 'niet gedaan';
    let credit = 0;
    if (at !== null && at <= e.window.end_s) { status = 'op tijd'; credit = 1; }
    else if (at !== null && at <= late) { status = 'te laat'; credit = 0.5; }
    return { id: e.id, label: e.label, weight: e.weight, status, at, window: e.window, rationale: e.rationale, credit };
  });
  const harmful: HarmfulResult[] = [];
  for (const h of scenario.harmful_actions) {
    const at = firstMatch(h.match);
    if (at !== null) harmful.push({ id: h.id, label: h.label, weight: h.weight, at, rationale: h.rationale, consequence: h.consequence });
  }
  const wSum = expected.reduce((s, e) => s + e.weight, 0);
  const handelingen = wSum > 0 ? (100 * expected.reduce((s, e) => s + e.weight * e.credit, 0)) / wSum : 100;
  const veiligheid = Math.max(0, 100 - 25 * harmful.reduce((s, h) => s + h.weight, 0));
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
    total,
    timeInTargetPct,
    firstAlarmT: firstAlarm,
    firstExpectedT: firstExpected,
    weightsNote: 'Indicatief: handelingen 50 %, veiligheid 25 %, beloop 25 % (placeholder-weging; gewichten per handeling uit het scenario, nog niet door experts vastgesteld).',
  };
}
