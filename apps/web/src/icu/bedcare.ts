/**
 * IC round 17.1 (docs/rondes/ronde-17.md): what the panels show of the handover, the pumps with their lumen and the
 * stand-by, and the clue on request. Pure functions on the runner, so that the tests read the same rows as the screen.
 */
import { DRUG_IDS, DRUGS, type InfusionDrugId } from '@dsim/physio-engine';
import { handoverView, lumenLabel, MAINTENANCE, type ScenarioRunner } from '@dsim/scenario';
import type { Settings } from '../store';

/** S8: what the model leaves out when a pump stops or stands by. */
export const LINE_NOTE = 'Niet in het model: wat er in de lijn achterblijft; doorspuiten geeft in het echt een bolus';
/** L4: a drug started without a free lumen still runs. */
export const NO_LUMEN_NOTE = 'geen vrij lumen; in het echt eerst een extra toegang (niet gemodelleerd)';

/** R2: the handover in reading order: why she calls (or what she says at the bed), the history, and her question last. */
export function handoverParagraphs(r: ScenarioRunner): string[] {
  return handoverView(r).paragraphs;
}

export interface PumpRow {
  /** Drug id, or "onderhoud" for the maintenance infusion. */
  id: string;
  /** Running dose, or the dose a pump on stand-by keeps (mL/h for the maintenance). */
  dose: number;
  /** "hervat": on stand-by, with a resume ordered that has not started yet (review R17.1 B7). */
  state: 'loopt' | 'stand-by' | 'hervat' | 'stopt';
  /** For "hervat": when the nurse resumes the pump. */
  resumeAt?: number;
  /** For "stopt" (a pump on stand-by with a stop that waits; tegenlezing R17.1 A T6): when the nurse takes it off. */
  stopAt?: number;
  /** "CVC (v. jugularis interna rechts), lumen distaal", or the note that there was no free lumen. */
  lumen: string;
}

/**
 * L5, S4: every pump that runs or stands by, then the maintenance infusion; a stopped pump is not listed. Review R17.1
 * B7: a pump waiting to be resumed is still connected: it stays, with the dose it resumes at and when.
 */
export function pumpRows(r: ScenarioRunner): PumpRow[] {
  const s = r.scenario;
  const lumen = (id: string) => {
    const k = r.lumenOf(id);
    return k ? lumenLabel(s, k) : NO_LUMEN_NOTE;
  };
  const rows: PumpRow[] = [];
  for (const id of DRUG_IDS) {
    if (DRUGS[id].mode === 'bolus' || id === 'ino') continue;
    const dose = r.snap.infusions[id as InfusionDrugId] ?? 0;
    const kept = r.standbyDose(id);
    // Review R17.1 B7, tegenlezing B T6: a syringe at the bed that does not run stays listed until the nurse takes it
    // off: on stand-by, or waiting for its next order (resume, change or stop).
    const next = r.orders.find((o) => o.startedAt === null && o.cancelledAt === null && o.action.type === 'infusion_set' && o.action.drug === id);
    if (dose > 0) rows.push({ id, dose, state: 'loopt', lumen: lumen(id) });
    else if (kept !== null) rows.push({ id, dose: kept, state: 'stand-by', lumen: lumen(id) });
    else if (next && next.action.type === 'infusion_set' && r.pumpAtBed(id as InfusionDrugId)) {
      if (next.action.dose > 0 && !next.action.standby) rows.push({ id, dose: next.action.dose, state: 'hervat', resumeAt: next.readyAt, lumen: lumen(id) });
      else rows.push({ id, dose: 0, state: 'stopt', stopAt: next.readyAt, lumen: lumen(id) });
    }
  }
  if (r.patient.maintenanceMlH > 0) rows.push({ id: MAINTENANCE, dose: r.patient.maintenanceMlH, state: 'loopt', lumen: lumen(MAINTENANCE) });
  return rows;
}

/** H7, H8: the button "Aanwijzing" while playing, only when the setting is on (on every level); null otherwise. */
export function clueButton(settings: Pick<Settings, 'cluesOnRequest'>, r: ScenarioRunner): { label: string; left: number } | null {
  if (!settings.cluesOnRequest) return null;
  return { label: 'Aanwijzing', left: Math.max(0, r.scenario.clues.length - r.cluesGiven().length) };
}

/** L5: where an access enters the body in the drawing at the bed, from its site. */
export type Place = 'hals' | 'borst' | 'lies' | 'arm' | 'been' | 'thorax';
export function accessPlace(site: string): Place {
  const x = site.toLowerCase();
  if (/jugularis|hals/.test(x)) return 'hals';
  if (/subclavia/.test(x)) return 'borst';
  if (/femoralis|lies/.test(x)) return 'lies';
  if (/transthora/.test(x)) return 'thorax';
  if (/voet|been/.test(x)) return 'been';
  return 'arm';
}
