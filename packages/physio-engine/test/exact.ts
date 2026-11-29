// Review R6b-A.1 (B2, B3): exact serialisation for the baselines, and a difference that names its place.
// JSON alone loses information: NaN and ±Infinity both become null, and -0 becomes 0. Here every number keeps its
// exact value: a finite number other than -0 is written as JSON writes it (the shortest form that reads back to the
// same double, so no bit is lost), and NaN, Infinity, -Infinity and -0 get a tag of their own.
import { createHash } from 'node:crypto';

const TAG = '$getal';

function tag(v: number): unknown {
  if (Object.is(v, -0)) return { [TAG]: '-0' };
  if (!Number.isFinite(v)) return { [TAG]: String(v) };
  return v;
}

/** A plain JSON value with exact numbers (tagged where JSON cannot hold them). */
export function exact<T>(x: T): unknown {
  return JSON.parse(JSON.stringify(x, (_k, v: unknown) => (typeof v === 'number' ? tag(v) : v)));
}

/** JSON text with exact numbers. */
export function exactJson(x: unknown): string {
  return JSON.stringify(exact(x));
}

/** SHA-256 over the exact JSON text. */
export function sha256Exact(x: unknown): string {
  return createHash('sha256').update(exactJson(x)).digest('hex');
}

/** Keys that are no part of the content: the commit a baseline was made on and the wall-clock time of a runlog. */
export const METADATA_KEYS = new Set(['commit', 'created']);

/** Every place where two baselines differ, as a dotted path (metadata keys left out), at most `limit` of them. */
export function diffPaths(a: unknown, b: unknown, limit = 50, path = ''): string[] {
  const out: string[] = [];
  const walk = (x: unknown, y: unknown, p: string) => {
    if (out.length >= limit) return;
    const objX = x !== null && typeof x === 'object';
    const objY = y !== null && typeof y === 'object';
    if (objX && objY && Array.isArray(x) === Array.isArray(y)) {
      const keys = [...new Set([...Object.keys(x as object), ...Object.keys(y as object)])];
      for (const k of keys) {
        if (METADATA_KEYS.has(k)) continue;
        const has = (o: unknown) => Object.prototype.hasOwnProperty.call(o, k);
        const q = p ? `${p}.${k}` : k;
        if (!has(x) || !has(y)) out.push(q);
        else walk((x as Record<string, unknown>)[k], (y as Record<string, unknown>)[k], q);
        if (out.length >= limit) return;
      }
      return;
    }
    if (exactJson(x) !== exactJson(y)) out.push(p);
  };
  walk(a, b, path);
  return out;
}
