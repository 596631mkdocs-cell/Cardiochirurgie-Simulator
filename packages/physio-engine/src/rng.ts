/**
 * Seeded, serialisable PRNG (mulberry32). The state is a single 32-bit integer so it can live
 * inside the (JSON-serialisable) patient state; same seed → same sequence (§6 determinism).
 * Exempt from `no-magic-numbers`: the constants define the generator, not physiology.
 */
export function nextUniform(state: number): [value: number, next: number] {
  let a = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  const v = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  a = a | 0;
  return [v, a];
}

/** Derive an independent stream seed from a base seed and a label (FNV-1a mix). */
export function deriveSeed(seed: number, label: string): number {
  let h = 0x811c9dc5 ^ (seed | 0);
  for (let i = 0; i < label.length; i++) {
    h ^= label.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h | 0;
}

/** Mutable wrapper used inside one step; the integer state is written back afterwards. */
export class Rng {
  constructor(public state: number) {}
  uniform(): number {
    const [v, n] = nextUniform(this.state);
    this.state = n;
    return v;
  }
  /** Standard normal via Box–Muller; always consumes exactly two uniforms. */
  gauss(): number {
    const u1 = 1 - this.uniform();
    const u2 = this.uniform();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  }
}
