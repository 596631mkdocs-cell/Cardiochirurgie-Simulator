/**
 * Numerical tolerances and unit definitions for the engine.
 * Nothing in this file is a clinical value: clinical numbers live in the parameter register.
 * (This file is exempt from the `no-magic-numbers` lint rule for that reason.)
 */
export const ROOT_TOL = 1e-10;
export const ROOT_MAX_ITER = 200;
/** Force a bisection step every N Illinois iterations (guaranteed bracket shrinkage). */
export const BISECT_EVERY = 8;
export const COUPLING_TOL = 1e-9;
export const COUPLING_MAX_ITER = 80;
export const NEWTON_TOL = 1e-10;
export const NEWTON_MAX_ITER = 80;
export const SUPPLY_ITER = 40;
export const SUPPLY_TOL = 1e-9;
export const EPS = 1e-12;

/** Unit definitions. */
export const CMH2O_TO_MMHG = 0.73556;
export const WOOD_TO_DYN = 80; // 1 WU = 80 dyn·s·cm⁻⁵ (§8.4)
export const ML_PER_DL_PER_L = 10; // DO2 = CO·CaO2·10
export const KELVIN_OFFSET = 273.15;

/** Search interval for the pH solver (well outside the safety limits from the register). */
export const PH_SEARCH_MIN = 6.0;
export const PH_SEARCH_MAX = 8.6;

/** Anthropometry: Mosteller body surface area √(cm·kg/3600). */
export const MOSTELLER_DIVISOR = 3600;

/** Milliseconds per minute (a refractory period in ms to a rate per minute). */
export const MS_PER_MIN = 60000;

/** Seconds per hour (a rate per hour to a duration in seconds). */
export const SECONDS_PER_HOUR = 3600;

/** Lowest PO2 used when inverting the oxygen content curve (mmHg); purely numerical. */
export const PO2_SEARCH_MIN = 0.01;

/** FiO2 of room air (physical constant). */
export const ROOM_AIR_FIO2 = 0.21;

/** Smallest pressure span used as a denominator in relative interpretations (mmHg; numerical guard). */
export const MIN_PRESSURE_SPAN = 0.1;
