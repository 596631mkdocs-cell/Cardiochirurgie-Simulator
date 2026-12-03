// Round 6b-A.1 (M4): the only numbers other than 0 and 1 that may appear in packages/physio-engine/src. Each entry is
// one expression (the parent node of the number, as written), how often it occurs, and why it is no clinical value.
// Clinical and physiological values belong in the register (packages/parameters/data). A new number in the engine,
// or an existing one in a new expression, makes the test fail: put it in the register, or add it here with a reason.

const MIN = 'eenheid: seconden ↔ minuten (of slagen per minuut ↔ seconden per slag)';
const HOUR = 'eenheid: seconden ↔ uren';
const LITRE = 'eenheid: mL ↔ L';
const PERCENT = 'eenheid: fractie ↔ procent';
const NUMERIC = 'numeriek: tolerantie, iteraties, zoekgrens of startwaarde van een nulpuntzoeker; het antwoord hangt er niet van af';
const MATH = 'wiskunde: midden, kwadraat, afgeleide of grondtal';
const FORMAT = 'weergave: aantal decimalen of cijfers in een tekst';
const RNG = 'pseudotoeval (mulberry32, FNV-1a, Box-Muller): vaste constanten van het algoritme';

export interface StructuralNumber {
  file: string;
  value: number;
  /** The parent expression of the number, exactly as the scanner reports it (whitespace collapsed). */
  context: string;
  count?: number;
  reason: string;
}

export const STRUCTURAL_NUMBERS: StructuralNumber[] = [
  // drugs.ts
  { file: 'drugs.ts', value: 60, context: 'dose * weightKg * 60', reason: `${MIN}: dosis per minuut naar mL per uur` },
  // gas.ts
  { file: 'gas.ts', value: 2, context: 'Math.pow(pn + p50n, 2)', reason: `${MATH}: afgeleide van de Hill-vergelijking` },
  { file: 'gas.ts', value: 2, context: 'PO2_SEARCH_MIN * 2', reason: NUMERIC },
  { file: 'gas.ts', value: 2, context: 'a.po2 / 2', reason: NUMERIC },
  { file: 'gas.ts', value: 10, context: 'Math.pow(10, p.o2.bohr * (p.ab.vsPhRef - ph))', reason: `${MATH}: 10 als grondtal van de pH-schaal` },
  // guyton.ts
  { file: 'guyton.ts', value: 60, context: 'n = 60', reason: 'weergave: aantal punten van de Guyton-grafiek' },
  // hemodynamics.ts
  { file: 'hemodynamics.ts', value: 1000, context: '(x.hr * x.svMl) / 1000', reason: LITRE },
  { file: 'hemodynamics.ts', value: 60, context: '60 / Math.max(hr, 1)', reason: MIN },
  { file: 'hemodynamics.ts', value: 1000, context: '(x.hr * x.svCap * x.fill * g * (1 - Math.exp(-(p - x.pit) / x.k))) / 1000', reason: LITRE },
  { file: 'hemodynamics.ts', value: 2, context: '(s.rv.co + s.lv.co) / 2', reason: `${MATH}: gemiddelde van de twee kamers` },
  // interpretation.ts
  { file: 'interpretation.ts', value: 2, context: 'nl(ph, 2)', reason: FORMAT },
  { file: 'interpretation.ts', value: 100, context: '100 * e.lvefRef', count: 2, reason: PERCENT },
  // math.ts
  { file: 'math.ts', value: 2, context: '(a + b) / 2', count: 4, reason: `${MATH}: bisectie` },
  { file: 'math.ts', value: -1, context: 'side === -1', reason: 'numeriek: kant van het interval in de Illinois-methode' },
  { file: 'math.ts', value: -1, context: 'side = -1', reason: 'numeriek: kant van het interval in de Illinois-methode' },
  { file: 'math.ts', value: 2, context: 'fa /= 2', reason: 'numeriek: halvering in de Illinois-methode' },
  { file: 'math.ts', value: 2, context: 'fb /= 2', reason: 'numeriek: halvering in de Illinois-methode' },
  // measurement.ts
  { file: 'measurement.ts', value: 100, context: 'sao2 * 100', reason: PERCENT },
  { file: 'measurement.ts', value: 100, context: 's.sao2 * 100', count: 2, reason: PERCENT },
  { file: 'measurement.ts', value: 100, context: 'clamp(Math.round(spo2Filtered + n.spo2 * nSpo2), 0, 100)', reason: `${PERCENT}: een saturatie ligt tussen 0 en 100 %` },
  { file: 'measurement.ts', value: -1, context: 'mutedUntil: -1', reason: 'structureel: "nooit gedempt" (een tijd vóór de start)' },
  { file: 'measurement.ts', value: 2, context: 'low: 2', reason: 'structureel: volgorde van de alarmprioriteiten' },
  { file: 'measurement.ts', value: 10, context: 'length: 10', reason: 'structureel: aantal ruistrekkingen per uitslag (een ander aantal verandert de toevalsstroom)' },
  { file: 'measurement.ts', value: 100, context: 'clamp(s.sao2 * 100 + n.sat * (z7 as number), 0, 100)', reason: `${PERCENT}: een saturatie ligt tussen 0 en 100 %` },
  { file: 'measurement.ts', value: 100, context: 's.svo2 * 100', reason: PERCENT },
  { file: 'measurement.ts', value: 100, context: 'clamp(s.svo2 * 100 + n.sat * (z0 as number), 0, 100)', reason: `${PERCENT}: een saturatie ligt tussen 0 en 100 %` },
  { file: 'measurement.ts', value: 100, context: '100 * clamp(e.lvefRef * s.contractilityLV, e.efMin, e.efMax)', reason: PERCENT },
  // model.ts
  { file: 'model.ts', value: 0.5, context: 'TRIANGLE_MEAN = 0.5', reason: `${MATH}: gemiddelde van een lineaire drukstijging (oppervlakte van een driehoek)` },
  { file: 'model.ts', value: 0.5, context: 'PAO2_GUESS_FRACTION = 0.5', reason: NUMERIC },
  { file: 'model.ts', value: 1000, context: 'co0 * 1000', reason: LITRE },
  { file: 'model.ts', value: 1000, context: '(vent.rr * (vent.vtMl - vdAnat - vent.vtMl * p.co2.vdAlvBase)) / 1000', reason: LITRE },
  // Twice: the calibration at the start and the resting tidal volume of hypoxicShiftLimits (review R6b-A.3 B3).
  { file: 'model.ts', value: 1000, context: 'va * 1000', reason: LITRE, count: 2 },
  { file: 'model.ts', value: 60, context: '60 / h.hr0', reason: MIN },
  { file: 'model.ts', value: 4, context: 'v.toPrecision(4)', reason: FORMAT },
  { file: 'model.ts', value: 4, context: 'c.toPrecision(4)', reason: FORMAT },
  { file: 'model.ts', value: 3, context: 'shift.floorMl.toPrecision(3)', reason: FORMAT },
  { file: 'model.ts', value: 3, context: 'shift.restMl.toPrecision(3)', reason: FORMAT },
  { file: 'model.ts', value: 60, context: '(s.t - s.arrest.since) / 60', reason: MIN },
  { file: 'model.ts', value: 3600, context: '(s.maintenanceMlH * dt) / 3600', reason: HOUR },
  { file: 'model.ts', value: 3600, context: '(s.urineRate * W * dt) / 3600', reason: HOUR },
  { file: 'model.ts', value: 3600, context: '(Math.max(0, s.urineRate - s.urineBaseRate) * W * dt) / 3600', reason: HOUR },
  { file: 'model.ts', value: 3600, context: "(pv('drain_ml_h') * dt) / 3600", reason: HOUR },
  { file: 'model.ts', value: 60, context: "(pv('volume_loss_ml_min') * dt) / 60", reason: MIN },
  { file: 'model.ts', value: 3600, context: '(bleedRate * dt) / 3600', reason: HOUR },
  { file: 'model.ts', value: 3600, context: 'evac * 3600', reason: HOUR },
  { file: 'model.ts', value: 1000, context: 'co * 1000', reason: LITRE },
  { file: 'model.ts', value: 1000, context: 'prevOut.ve / 1000', reason: LITRE },
  { file: 'model.ts', value: 1000, context: 've / 1000', reason: LITRE },
  { file: 'model.ts', value: 1000, context: 'Math.max(0, rr * (vt - vdAnat - vdAlv)) / 1000', reason: LITRE },
  { file: 'model.ts', value: 3600, context: '(-p.lac.kClear * dt) / 3600', reason: HOUR },
  { file: 'model.ts', value: 1000, context: 'vt / 1000', reason: LITRE },
  { file: 'model.ts', value: 60, context: '60 / rr', reason: MIN },
  { file: 'model.ts', value: 60, context: '60 / Math.max(1, h)', reason: MIN },
  { file: 'model.ts', value: 60, context: '(adv.rhythm.vtVfHazard * (adv.isch.onset + s.ischemia) * dt) / 60', reason: `${MIN}: kans per minuut naar kans per stap` },
  { file: 'model.ts', value: 60, context: '(adv.isch.arrestHazard * ((s.ischemia - adv.isch.onset) / (1 - adv.isch.onset)) * dt) / 60', reason: `${MIN}: kans per minuut naar kans per stap` },
  { file: 'model.ts', value: 3600, context: '(adv.arrest.lactateMmolH * Math.max(0, 1 - flowTotal / k.co0) * dt) / 3600', reason: HOUR },
  { file: 'model.ts', value: 60, context: '(adv.rhythm.amioConvPerMin * fx.antiarrhythmic * dt) / 60', reason: `${MIN}: kans per minuut naar kans per stap` },
  { file: 'model.ts', value: 2, context: 'hrSinus / 2', reason: `${MATH}: bij 2:1-geleiding volgt de kamer elke tweede boezemslag` },
  { file: 'model.ts', value: 2, context: 'atrialRate / 2', reason: `${MATH}: dddPacesAtLowerRate vergelijkt met dezelfde helft als rhythmEffect (hercontrole R6b-A.2)` },
  // numerics.ts: numerical settings, unit conversions and one natural constant
  { file: 'numerics.ts', value: 1e-10, context: 'ROOT_TOL = 1e-10', reason: NUMERIC },
  { file: 'numerics.ts', value: 200, context: 'ROOT_MAX_ITER = 200', reason: NUMERIC },
  { file: 'numerics.ts', value: 8, context: 'BISECT_EVERY = 8', reason: NUMERIC },
  { file: 'numerics.ts', value: 1e-9, context: 'COUPLING_TOL = 1e-9', reason: NUMERIC },
  { file: 'numerics.ts', value: 80, context: 'COUPLING_MAX_ITER = 80', reason: NUMERIC },
  { file: 'numerics.ts', value: 1e-10, context: 'NEWTON_TOL = 1e-10', reason: NUMERIC },
  { file: 'numerics.ts', value: 80, context: 'NEWTON_MAX_ITER = 80', reason: NUMERIC },
  { file: 'numerics.ts', value: 40, context: 'SUPPLY_ITER = 40', reason: NUMERIC },
  { file: 'numerics.ts', value: 1e-9, context: 'SUPPLY_TOL = 1e-9', reason: NUMERIC },
  { file: 'numerics.ts', value: 1e-12, context: 'EPS = 1e-12', reason: NUMERIC },
  { file: 'numerics.ts', value: 0.73556, context: 'CMH2O_TO_MMHG = 0.73556', reason: 'eenheid: cmH2O ↔ mmHg' },
  { file: 'numerics.ts', value: 80, context: 'WOOD_TO_DYN = 80', reason: 'eenheid: Wood-eenheden ↔ dyn·s·cm⁻⁵' },
  { file: 'numerics.ts', value: 10, context: 'ML_PER_DL_PER_L = 10', reason: 'eenheid: mL/dL ↔ mL/L' },
  { file: 'numerics.ts', value: 273.15, context: 'KELVIN_OFFSET = 273.15', reason: 'eenheid: °C ↔ K' },
  { file: 'numerics.ts', value: 6, context: 'PH_SEARCH_MIN = 6.0', reason: NUMERIC },
  { file: 'numerics.ts', value: 8.6, context: 'PH_SEARCH_MAX = 8.6', reason: NUMERIC },
  { file: 'numerics.ts', value: 3600, context: 'MOSTELLER_DIVISOR = 3600', reason: 'formule: de noemer van de Mosteller-formule voor het lichaamsoppervlak' },
  { file: 'numerics.ts', value: 0.01, context: 'PO2_SEARCH_MIN = 0.01', reason: NUMERIC },
  { file: 'numerics.ts', value: 60000, context: 'MS_PER_MIN = 60000', reason: 'eenheid: milliseconden ↔ minuten' },
  { file: 'numerics.ts', value: 3600, context: 'SECONDS_PER_HOUR = 3600', reason: HOUR },
  { file: 'numerics.ts', value: 0.21, context: 'ROOM_AIR_FIO2 = 0.21', reason: 'natuurconstante: zuurstoffractie van kamerlucht' },
  { file: 'numerics.ts', value: 0.1, context: 'MIN_PRESSURE_SPAN = 0.1', reason: 'numeriek: ondergrens van een drukverschil in een noemer (delen door nul)' },
  // rng.ts
  { file: 'rng.ts', value: 1831565813, context: 'state + 0x6d2b79f5', reason: RNG },
  { file: 'rng.ts', value: 15, context: 'a >>> 15', reason: RNG },
  { file: 'rng.ts', value: 7, context: 't >>> 7', reason: RNG },
  { file: 'rng.ts', value: 61, context: '61 | t', reason: RNG },
  { file: 'rng.ts', value: 14, context: 't >>> 14', reason: RNG },
  { file: 'rng.ts', value: 4294967296, context: '((t ^ (t >>> 14)) >>> 0) / 4294967296', reason: RNG },
  { file: 'rng.ts', value: 2166136261, context: '0x811c9dc5 ^ (seed | 0)', reason: RNG },
  { file: 'rng.ts', value: 16777619, context: 'Math.imul(h, 0x01000193)', reason: RNG },
  { file: 'rng.ts', value: -2, context: '-2 * Math.log(u1)', reason: RNG },
  { file: 'rng.ts', value: 2, context: '2 * Math.PI', reason: RNG },
];
