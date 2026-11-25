/**
 * Does a learner action satisfy a criterion of the scenario (expected or harmful action)? Used by the scoring, and
 * since round 5 also by a colleague who weighs a proposal on the phone against the same rules.
 */
import { isRight, type LabResult } from '@dsim/physio-engine';
import type { LoggedAction, RunnerAction } from './runner';
import type { ActionMatch } from './schema';
import { sbarQuality } from './sbar';

export interface MatchContext {
  /** Time of the action. */
  t: number;
  /** Results available in the run (for interpretations: only those already available at t count). */
  labs: LabResult[];
  weightKg: number;
  baseRr: number;
  baseVt: number;
  fluidTotalMl: number;
  lastDose: Record<string, number>;
  /** Round 5, a call: did the colleague hear enough to help (all core values, or a cardiac arrest)? */
  informative?: boolean;
  /** Round 5b, an MDO proposal: did the team take it over (defensible at that moment)? */
  adopted?: boolean;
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
          (!m.sbar_complete || (sbarQuality(a.sbar).complete && ctx.informative !== false)) && (m.come === undefined || !!a.come === m.come)
        );
      case 'decision':
        return a.type === 'decision' && (!m.what || m.what.includes(a.what));
      case 'mdo':
        return a.type === 'mdo' && (!m.choice || m.choice.includes(a.choice)) && (m.defensible === undefined || ctx.adopted === m.defensible);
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
      case 'interpret': {
        if (a.type !== 'interpret') return false;
        const lab = ctx.labs.find((l) => l.id === a.labId && l.availableAt <= ctx.t);
        if (!lab?.key || (m.test && !m.test.includes(lab.test))) return false;
        const key = lab.key;
        // Recognition counts only when the named answer is right for that result (a defensible extra does not count).
        return (m.expect ?? []).every((e) => a.answers.includes(e) && isRight(key, e));
      }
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

/**
 * Walk the runlog once, building the cumulative context per action. `informative` says per call whether the colleague
 * heard enough to help (round 5); without it a complete SBAR counts as before.
 */
export function matchContexts(actions: LoggedAction[], weightKg: number, baseRr: number, baseVt: number, labs: LabResult[], informative?: (la: LoggedAction) => boolean | undefined, adopted?: (la: LoggedAction) => boolean | undefined) {
  const out: MatchContext[] = [];
  let fluid = 0;
  const lastDose: Record<string, number> = {};
  for (const la of actions) {
    const a = la.action;
    if (a.type === 'fluid_bolus') fluid += a.volumeMl;
    // `lastDose` must reflect the dose BEFORE this action (for ino_stop).
    out.push({ t: la.t, labs, weightKg, baseRr, baseVt, fluidTotalMl: fluid, lastDose: { ...lastDose }, informative: a.type === 'call' ? informative?.(la) : undefined, adopted: a.type === 'mdo' ? adopted?.(la) : undefined });
    if (a.type === 'infusion_set') lastDose[a.drug] = a.dose;
  }
  return out;
}
