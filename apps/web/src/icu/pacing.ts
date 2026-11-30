import { MS_PER_MIN } from '@dsim/physio-engine';
import { fmt } from './format';
/**
 * Review R6b-A.2 (B3): what DDD does above its limits, from the register values for this patient, so the learner sees it
 * when setting the pacemaker. The 2:1 point is 60000 divided by the total atrial refractory period (TARP, ms).
 */
export function dddLimits(upper: number, tarpMs: number): string {
  const twoToOne = MS_PER_MIN / tarpMs;
  return twoToOne > upper
    ? `Boven ${fmt(upper)}/min volgt pacemaker-Wenckebach (de kamer blijft op ${fmt(upper)}/min); vanaf ${fmt(twoToOne)}/min (refractaire periode ${fmt(tarpMs)} ms) wordt alleen elke tweede P-top gevolgd (2:1), nooit trager dan de ingestelde frequentie.`
    : `Vanaf ${fmt(twoToOne)}/min (refractaire periode ${fmt(tarpMs)} ms, onder de bovengrens) wordt alleen elke tweede P-top gevolgd (2:1), zonder Wenckebach, nooit trager dan de ingestelde frequentie.`;
}
