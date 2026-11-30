import { dddPacesAtLowerRate } from '@dsim/physio-engine';
import type { ScenarioRunner } from '@dsim/scenario';
import { ST_ISCHEMIA_MV, type SignalInputs } from '../monitor/signals';
import { atrialRateFor } from './Results';

/** The bedside monitor's waveform inputs from the running scenario (moved out of Icu.tsx to test it; hercontrole R6b-A.2). */
export function inputsFrom(r: ScenarioRunner): SignalInputs {
  const d = r.display;
  const s = r.snap;
  return {
    hr: d.hr, sbp: d.sbp, dbp: d.dbp, cvp: d.cvp, spap: d.spap, dpap: d.dpap, spo2: d.spo2, perfusion: d.perfusionIndex,
    etco2: d.etco2, rr: d.rr, mechanical: s.vent.mode === 'mechanical', ppv: d.ppv, vtMl: s.vent.mode === 'mechanical' ? s.vent.vtMl : 0,
    peep: s.peep, ppeak: s.ppeak, pplat: s.pplat, tiFraction: r.patient.p.vent.tiFraction,
    rhythm: d.rhythm, paced: d.paced, pacing: s.support.pacing.mode, pacedAtria: s.pacedAtria, pacingBlock: s.pacingBlock, dddLowerRate: dddPacesAtLowerRate(s.pacingBlock, s.hr, s.atrialRate), cpr: d.cpr, map: d.map,
    // Dissociated atrial activity in AV block: the sinus node rate from the engine.
    atrialRate: atrialRateFor(d.rhythm, d.hr, s.atrialRate),
    // Ischaemia shows as ST depression, the same as on a printed strip.
    st: r.patient.ischemia > r.patient.p.adv.isch.onset ? ST_ISCHEMIA_MV : 0,
  };
}
