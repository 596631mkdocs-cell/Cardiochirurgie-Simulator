import { RegisterEntry, RegisterFile, RegisterLabelsFile, type RowPopulation } from './schema';
import anthropometry from '../data/anthropometry.json';
import hemodynamics from '../data/hemodynamics.json';
import pulmonary from '../data/pulmonary.json';
import baroreflex from '../data/baroreflex.json';
import oxygen from '../data/oxygen.json';
import ventilation from '../data/ventilation.json';
import acidbaseLactate from '../data/acidbase-lactate.json';
import renalFluids from '../data/renal-fluids.json';
import drugs from '../data/drugs.json';
import stressSedation from '../data/stress-sedation.json';
import monitorLab from '../data/monitor-lab.json';
import alarmsSafety from '../data/alarms-safety.json';
import interpretation from '../data/interpretation.json';
import advanced from '../data/advanced.json';
import drugsR2 from '../data/drugs-r2.json';
import orSim from '../data/or.json';
import mitral from '../data/mv.json';
import needles from '../data/needles.json';
import exam from '../data/exam.json';
import results from '../data/results.json';
import orders from '../data/orders.json';
import team from '../data/team.json';
import dienst from '../data/dienst.json';
import ecg from '../data/ecg.json';
import labels from '../data/labels.json';

/** Raw register files in a fixed order (order matters only for display). */
export const REGISTER_FILES: unknown[] = [
  anthropometry,
  hemodynamics,
  pulmonary,
  baroreflex,
  oxygen,
  ventilation,
  acidbaseLactate,
  renalFluids,
  drugs,
  stressSedation,
  monitorLab,
  alarmsSafety,
  interpretation,
  advanced,
  drugsR2,
  orSim,
  mitral,
  needles,
  exam,
  results,
  orders,
  team,
  dienst,
  ecg,
];

export interface Register {
  /** Flat entries, one per (id, population), with the §8.3 fields. */
  entries: RegisterEntry[];
  /** Entries grouped by parameter id. */
  byId: Map<string, RegisterEntry[]>;
  groups: { group: string; title: string; ids: string[] }[];
}

/** Expand and validate register files. Throws with a readable message on any error. */
export function buildRegister(files: unknown[] = REGISTER_FILES, labelFile: unknown = labels): Register {
  const entries: RegisterEntry[] = [];
  const byId = new Map<string, RegisterEntry[]>();
  const groups: Register['groups'] = [];
  const seen = new Set<string>();
  for (const raw of files) {
    const file = RegisterFile.parse(raw);
    const ids: string[] = [];
    for (const p of file.parameters) {
      if (seen.has(p.id)) throw new Error(`Register: dubbele parameter-id ${p.id}`);
      seen.add(p.id);
      ids.push(p.id);
      const rows: RegisterEntry[] = [];
      const pops = new Set<RowPopulation>();
      for (const row of p.rows) {
        const r = Array.isArray(row)
          ? { population: row[0], value: row[1], range_low: row[2], range_high: row[3] }
          : row;
        if (pops.has(r.population)) throw new Error(`Register: ${p.id} heeft twee rijen voor ${r.population}`);
        pops.add(r.population);
        const entry = RegisterEntry.parse({
          id: p.id,
          description: p.description,
          unit: p.unit,
          value: r.value,
          range_low: r.range_low,
          range_high: r.range_high,
          population: r.population,
          source: ('source' in r && r.source) || p.source,
          confidence: ('confidence' in r && r.confidence) || p.confidence,
          reviewed_by: 'reviewed_by' in r && r.reviewed_by !== undefined ? r.reviewed_by : p.reviewed_by,
          reviewed_on: 'reviewed_on' in r && r.reviewed_on !== undefined ? r.reviewed_on : p.reviewed_on,
          validation_status: ('validation_status' in r && r.validation_status) || p.validation_status,
          group: file.group,
          allometric_exponent: p.allometric_exponent,
          reference_weight_kg: p.reference_weight_kg,
          measurable: p.measurable,
          notes: ('notes' in r && r.notes) || p.notes,
        });
        rows.push(entry);
        entries.push(entry);
      }
      byId.set(p.id, rows);
    }
    groups.push({ group: file.group, title: file.title, ids });
  }
  // Round 6: short names and meanings, on every row of the parameter.
  for (const l of RegisterLabelsFile.parse(labelFile).labels) {
    const rows = byId.get(l.id);
    if (!rows) throw new Error(`Register: naam voor onbekende parameter ${l.id}`);
    for (const e of rows) {
      e.label = l.label;
      if (l.lager !== undefined && l.hoger !== undefined) e.meaning = { lager: l.lager, hoger: l.hoger };
    }
  }
  return { entries, byId, groups };
}

let cached: Register | null = null;
/** The default register shipped with the app. */
export function defaultRegister(): Register {
  if (!cached) cached = buildRegister();
  return cached;
}

/** Summary counts per validation status (shown in the UI). */
export function statusSummary(reg: Register): Record<string, number> {
  const out: Record<string, number> = { placeholder: 0, reviewed: 0, validated: 0 };
  for (const e of reg.entries) out[e.validation_status] = (out[e.validation_status] ?? 0) + 1;
  return out;
}
