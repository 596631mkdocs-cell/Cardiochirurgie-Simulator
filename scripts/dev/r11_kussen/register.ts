// Needle thresholds for the measurement come from the parameter register (all placeholder), never from this script.
import or from '../../../packages/parameters/data/or.json';

interface Entry { id: string; rows: [string, number, number, number][] }

/** Value of an OR register parameter (row 'alle'). */
export function reg(id: string): number {
  const list = (Array.isArray(or) ? or : (or as { parameters: Entry[] }).parameters) as Entry[];
  const e = list.find((p) => p.id === id);
  const v = e?.rows[0]?.[1];
  if (typeof v !== 'number') throw new Error(`register: ${id} ontbreekt`);
  return v;
}

export const REGISTER = {
  thickness: reg('or.tissue_thickness_mm'),
  punctureN: reg('or.puncture_force_n'),
  tearN: reg('or.tear_force_n'),
  sigma: reg('or.tent_sigma_mm'),
  indentK1: reg('or.indent_k1_n_mm'),
  indentK2: reg('or.indent_k2_n_mm2'),
  lateralK: reg('or.lateral_k_n_mm'),
};
