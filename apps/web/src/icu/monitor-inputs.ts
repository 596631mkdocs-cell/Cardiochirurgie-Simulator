import { beatPlan, dddPacesAtLowerRate, ecgQrsSignII, readEcgParams, type EcgParams } from '@dsim/physio-engine';
import type { ScenarioRunner } from '@dsim/scenario';
import { ST_ISCHEMIA_MV, type SignalInputs } from '../monitor/signals';
import { atrialRateFor } from './Results';

const paramsCache = new WeakMap<object, EcgParams>();
function ecgParamsOf(r: ScenarioRunner): EcgParams {
  const values = r.params.values as object;
  let p = paramsCache.get(values);
  if (!p) { p = readEcgParams(r.params.values); paramsCache.set(values, p); }
  return p;
}

/**
 * Tegenlezing 17.3a (T3): the sign of the wide complex in lead II, from the heart vector of the 12-lead ECG (escape,
 * paced or VT origin, as the beat rules choose it).
 */
export function qrsSignFor(i: Partial<SignalInputs>, p: EcgParams): number {
  const plan = beatPlan(i);
  if (plan.kind === 'vt') return ecgQrsSignII('vt', p);
  if (plan.kind === 'wide') return ecgQrsSignII(plan.spikeV ? 'paced' : 'escape', p);
  return 1;
}

/** The bedside monitor's waveform inputs from the running scenario (moved out of Icu.tsx to test it; hercontrole R6b-A.2). */
export function inputsFrom(r: ScenarioRunner): SignalInputs {
  const d = r.display;
  const s = r.snap;
  const out: SignalInputs = {
    hr: d.hr, sbp: d.sbp, dbp: d.dbp, cvp: d.cvp, spap: d.spap, dpap: d.dpap, spo2: d.spo2, perfusion: d.perfusionIndex,
    etco2: d.etco2, rr: d.rr, mechanical: s.vent.mode === 'mechanical', ppv: d.ppv, vtMl: s.vent.mode === 'mechanical' ? s.vent.vtMl : 0,
    peep: s.peep, ppeak: s.ppeak, pplat: s.pplat, tiFraction: r.patient.p.vent.tiFraction,
    rhythm: d.rhythm, paced: d.paced, pacing: s.support.pacing.mode, pacedAtria: s.pacedAtria, pacingBlock: s.pacingBlock, dddLowerRate: dddPacesAtLowerRate(s.pacingBlock, s.hr, s.atrialRate), cpr: d.cpr, map: d.map,
    // Dissociated atrial activity in AV block: the sinus node rate from the engine.
    atrialRate: atrialRateFor(d.rhythm, d.hr, s.atrialRate),
    // Ischaemia shows as ST depression, the same as on a printed strip.
    st: r.patient.ischemia > r.patient.p.adv.isch.onset ? ST_ISCHEMIA_MV : 0,
  };
  // Test doubles of the runner carry no register values; the monitor then keeps the upright default.
  if (r.params?.values) out.qrsSign = qrsSignFor(out, ecgParamsOf(r));
  return out;
}
