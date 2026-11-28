import { clamp } from './math';
import type { FindingsHints, LabResult, MonitorParams } from './measurement';
import type { PatientState, Snapshot } from './types';

/**
 * Physical examination per part (round 2). The learner chooses what to examine; each part takes time and its
 * findings follow the model state with thresholds from the register (`exam.*`, `interp.*`). Findings describe what
 * is felt, heard or seen, never a diagnosis.
 */
export type ExamPart = 'indruk' | 'huid' | 'pols_centraal' | 'pols_perifeer' | 'halsvenen' | 'hart' | 'longen' | 'drains' | 'pupillen';

export const EXAM_PARTS: ExamPart[] = ['indruk', 'huid', 'pols_centraal', 'pols_perifeer', 'halsvenen', 'hart', 'longen', 'drains', 'pupillen'];

export const EXAM_LABEL: Record<ExamPart, string> = {
  indruk: 'Algemene indruk en bewustzijn',
  huid: 'Huid en perifere circulatie',
  pols_centraal: 'Centrale pols voelen',
  pols_perifeer: 'Perifere pols voelen',
  halsvenen: 'Halsvenen en lever',
  hart: 'Auscultatie hart',
  longen: 'Ademhaling en auscultatie longen',
  drains: 'Drains en wond',
  pupillen: 'Pupillen',
};

/** Auscultation takes longer than a glance or a palpation. */
const LONG_PARTS: ExamPart[] = ['hart', 'longen'];

export function examDuration(part: ExamPart, mp: MonitorParams): number {
  return LONG_PARTS.includes(part) ? mp.exam.durationLong : mp.exam.durationShort;
}

const isChild = (p: PatientState) => p.population !== 'volwassene' && p.population !== 'adolescent';

export type Skin = 'roze' | 'bleek' | 'grauw' | 'cyanotisch';

/**
 * What anyone standing at the bed can see without touching the patient: skin colour, breathing, restlessness,
 * sweat, the drain fluid and the urine. Shared by the examination texts and the drawing of the patient.
 */
export function appearance(s: Snapshot, patient: PatientState, mp: MonitorParams) {
  const i = mp.interp;
  const e = mp.exam;
  const perf = s.perfusionIndex;
  const noPulse = !s.pulse;
  const skin: Skin = noPulse ? 'grauw' : s.sao2 < e.cyanosisSao2 ? 'cyanotisch' : perf < e.mottledRel ? 'grauw' : s.hb < e.paleHb || perf < i.perfusionLow ? 'bleek' : 'roze';
  const breathing: 'beademd' | 'spontaan' | 'geen' = s.vent.mode === 'mechanical' ? 'beademd' : noPulse || s.rr < 1 ? 'geen' : 'spontaan';
  return {
    skin,
    mottled: !noPulse && perf < e.mottledRel,
    clammy: !noPulse && perf < i.perfusionLow,
    agitated: !noPulse && s.stressEff > e.agitation,
    breathing,
    rr: s.rr,
    laboured: breathing === 'spontaan' && s.rr > mp.alarm.rrHigh,
    drainRed: s.bleedRate > e.drainRedMlKgH * patient.weightKg,
    drainClotted: patient.pert.drain_patency.to < i.drainClottedPatency && patient.support.drainBoost < i.drainStripVisible,
    lowUrine: s.urine < mp.alarm.urineTarget,
  };
}

/** What the examiner finds for one part, from the state at the moment of examining. */
export function examFindings(part: ExamPart, s: Snapshot, patient: PatientState, mp: MonitorParams, hints: FindingsHints): string[] {
  const i = mp.interp;
  const e = mp.exam;
  const a = mp.alarm;
  const k = patient.k;
  const child = isChild(patient);
  const mech = s.vent.mode === 'mechanical';
  const noPulse = !s.pulse;
  const perf = s.perfusionIndex;
  const irregular = s.rhythm === 'af';
  switch (part) {
    case 'indruk': {
      if (noPulse) return [mech ? 'Reageert niet op aanspreken of pijnprikkels.' : 'Reageert niet en ademt niet.'];
      const look = appearance(s, patient, mp);
      const glance = `Ziet er ${look.skin === 'roze' ? 'goed doorbloed' : look.skin === 'cyanotisch' ? 'blauw' : look.skin} uit${look.clammy ? ' en zweet' : ''}.`;
      if (mech) {
        if (look.agitated) return ['Onrustig ondanks de sedatie, ademt tegen de beademing in.', glance];
        return [s.sedation > e.sedated ? 'Gesedeerd en beademd; reageert niet op aanspreken.' : 'Licht gesedeerd; opent de ogen op aanspreken.', glance];
      }
      if (s.paco2 > e.drowsyPaco2 || s.sao2 < e.drowsySao2) return ['Suf, reageert traag op aanspreken.', glance];
      if (s.rr > a.rrHigh) return [child ? 'Onrustig en kortademig.' : 'Wakker maar kortademig en angstig; praat in korte zinnen.', glance];
      return [child ? 'Wakker en rustig.' : 'Wakker, aanspreekbaar en rustig.', glance];
    }
    case 'huid': {
      if (noPulse) return ['Grauw en koud; geen capillaire refill.'];
      const look = appearance(s, patient, mp);
      const colour = look.skin === 'cyanotisch' ? 'cyanotisch (lippen en nagelbedden)' : look.skin === 'grauw' ? 'grauw en gemarmerd' : look.skin;
      const warmth = s.svr / k.svr0Obs < i.svrLowRel ? 'warm tot aan de vingertoppen' : perf < i.perfusionLow ? 'koude handen en voeten, klam' : 'normaal warm';
      const crt = clamp(e.crtNormal / Math.max(perf, e.crtNormal / e.crtMax), 1, e.crtMax);
      const crtText = crt >= e.crtMax ? `meer dan ${Math.round(e.crtMax)} s` : `${Math.round(crt)} s`;
      return [`Huid ${colour}, ${warmth}; capillaire refill ${crtText}.`];
    }
    case 'pols_centraal': {
      const site = child ? 'A. brachialis en femoralis' : 'A. femoralis';
      if (noPulse) return [`${site}: geen pols voelbaar.`];
      const strength = s.sbp < e.sbpCentralWeak ? 'zwak voelbaar' : 'goed voelbaar';
      const counted = irregular && s.hr > e.afDeficitHr ? s.hr * (1 - e.afDeficitFrac) : s.hr;
      return [`${site}: ${strength}, ${irregular ? 'onregelmatig en wisselend van sterkte' : 'regelmatig'}, telt ca. ${Math.round(counted)}/min.`];
    }
    case 'pols_perifeer': {
      const site = child ? 'A. tibialis posterior en dorsalis pedis' : 'A. radialis';
      if (noPulse || s.sbp < e.sbpPeripheralAbsent || perf < e.perfPeripheralAbsent) return [`${site}: niet voelbaar.`];
      if (s.ecmoFlow > 0 && s.sbp - s.dbp < e.ecmoNonPulsatilePp) return [`${site}: nauwelijks pulsatiel.`];
      const strength = s.sbp < e.sbpPeripheralWeak || perf < i.perfusionLow ? 'zwak voelbaar' : 'goed voelbaar';
      return [`${site}: ${strength}${irregular ? ', onregelmatig' : ''}.`];
    }
    case 'halsvenen': {
      // Neck veins follow the measured central venous pressure (absolute thresholds, per age group).
      const veins = s.cvp < e.cvpFlat ? 'plat, niet zichtbaar' : s.cvp > e.cvpDistended ? 'gestuwd' : 'niet gestuwd';
      const liver = s.cvp > e.cvpDistended ? 'vergroot palpabel, stevig' : 'niet vergroot';
      return child
        ? [`Lever ${liver}. Halsvenen zijn bij een kind van deze leeftijd niet goed te beoordelen.`]
        : [`Halsvenen ${veins}. Lever ${liver}.`];
    }
    case 'hart': {
      if (s.cpr) return ['Tijdens de borstcompressies niet te beoordelen.'];
      if (noPulse) return ['Geen harttonen hoorbaar.'];
      const rate = s.hr > a.hrHigh ? ', snel' : s.hr < a.hrLow ? ', traag' : '';
      const tones = s.vPeri > i.periFluidMlKg * patient.weightKg ? 'gedempte harttonen' : 'harttonen goed hoorbaar';
      return [`${irregular ? 'Onregelmatig' : 'Regelmatig'}${rate}; ${tones}.`, 'Souffles en pericardwrijven worden in deze versie niet gemodelleerd.'];
    }
    case 'longen': {
      if (noPulse && !mech) return ['Geen ademhaling.'];
      const atel = s.shunt > 0 && patient.pert.shunt_atel.to > i.atelShunt;
      const congestion = Number.isFinite(s.lap) && s.lap > i.congLap;
      const breathing = mech
        ? 'Beademd; de borstkas beweegt symmetrisch mee.'
        : `Ademfrequentie ${Math.round(s.rr)}/min${s.rr > a.rrHigh ? (child ? ', intrekkingen en neusvleugelen' : ', gebruik van hulpademhalingsspieren') : ''}.`;
      const sound = atel ? `Verminderd ademgeruis ${hints.atelectasisSide ?? 'basaal'}.` : congestion ? 'Crepitaties beiderzijds basaal.' : mech ? 'Beademingsgeruis beiderzijds gelijk.' : 'Vesiculair ademgeruis beiderzijds.';
      return [breathing, sound];
    }
    case 'drains': {
      const out: string[] = [];
      if (hints.lines?.drains === false) out.push('Geen drains.');
      else {
        const look = appearance(s, patient, mp);
        out.push(`Drains: ca. ${Math.round(s.drainRate)} mL/u, ${look.drainRed ? 'helderrood' : 'serosanguinolent'}; ${look.drainClotted ? 'stolsels in de slangen, de vloeistofkolom schommelt niet' : 'de vloeistofkolom schommelt met de ademhaling'}.`);
      }
      out.push(patient.support.chestOpen ? 'Sternum open, steriel afgedekt.' : s.bleedRate > i.woundBleedingMlH ? 'Wondverband doorgelekt, wond bloederig.' : 'Wond rustig, verband droog.');
      return out;
    }
    case 'pupillen': {
      const ar = patient.arrest;
      if (ar.active && s.t - ar.since > e.pupilsFixedS) return ['Wijd en lichtstijf.'];
      return ['Isocoor, reageren op licht.'];
    }
  }
}

/** Examine one part now; the finding is available after the examination time (no random draws: replay stays aligned). */
export function sampleExam(part: ExamPart, s: Snapshot, patient: PatientState, mp: MonitorParams, id: number, hints: FindingsHints = {}): LabResult {
  return { id, test: 'exam', part, sampledAt: s.t, availableAt: s.t + examDuration(part, mp), values: {}, text: examFindings(part, s, patient, mp, hints) };
}
