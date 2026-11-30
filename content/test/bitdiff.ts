/**
 * Round 8c.1: bit-exact deep comparison (lesson 7: no JSON, no hash as proof). Numbers compare with Object.is (NaN
 * equals NaN, −0 differs from 0); Sets and Maps compare in insertion order; objects by their own keys, whatever their
 * class. Returns the path of the first difference, or null when equal.
 */
export function bitDiff(a: unknown, b: unknown, opts: { skip?: (path: string) => boolean } = {}, path = ''): string | null {
  if (opts.skip?.(path)) return null;
  if (typeof a === 'number' || typeof b === 'number') return typeof a === typeof b && Object.is(a, b) ? null : `${path || '.'}: ${String(a)} ≠ ${String(b)}`;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') {
    if (typeof a === 'function' && typeof b === 'function') return a === b ? null : `${path}: andere functie`;
    return a === b ? null : `${path || '.'}: ${String(a)} ≠ ${String(b)}`;
  }
  if (Array.isArray(a) !== Array.isArray(b)) return `${path}: array tegen object`;
  if (a instanceof Set || b instanceof Set) {
    if (!(a instanceof Set && b instanceof Set)) return `${path}: Set tegen iets anders`;
    return bitDiff([...a], [...b], opts, `${path}<set>`);
  }
  if (a instanceof Map || b instanceof Map) {
    if (!(a instanceof Map && b instanceof Map)) return `${path}: Map tegen iets anders`;
    return bitDiff([...a], [...b], opts, `${path}<map>`);
  }
  const ka = Object.keys(a).sort();
  const kb = Object.keys(b).sort();
  if (ka.join('\u0000') !== kb.join('\u0000')) {
    const only = [...ka.filter((k) => !kb.includes(k)).map((k) => `+${k}`), ...kb.filter((k) => !ka.includes(k)).map((k) => `-${k}`)];
    const relevant = only.filter((k) => !opts.skip?.(`${path}.${k.slice(1)}`));
    if (relevant.length) return `${path || '.'}: sleutels verschillen (${relevant.join(', ')})`;
  }
  for (const k of ka) {
    if (!kb.includes(k)) continue;
    const d = bitDiff((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], opts, `${path}.${k}`);
    if (d) return d;
  }
  return null;
}

/** What a rewound runner may differ in: the scenario object, the creation time and the origin of the run. */
export const RUNNER_SKIP = (p: string) => p === '.scenario' || p === '.runlog.created' || p === '.runlog.teruggezet';

/** A frozen copy of a runner's state (structuredClone keeps NaN, −0, Sets and Maps). */
export function stateOf(r: object): Record<string, unknown> {
  const { scenario: _s, ...rest } = r as Record<string, unknown>;
  return structuredClone(rest);
}
