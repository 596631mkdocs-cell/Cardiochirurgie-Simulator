// Round 6b-A.1: M3 the engine is exactly equal to the baseline on every layer and population. Exact means bit for
// bit: the SHA-256 over every snapshot of every step, and the full final snapshot compared with toEqual (Object.is
// on numbers, no tolerance). See docs/rondes/ronde-6b-A.md.
import { describe, expect, it } from 'vitest';
import nulmeting from './reference/r6bA1-nulmeting.json';
import { baselineCases, keepsSnapshot, runBaselineCase } from './r6bA1-cases';

const stored = nulmeting as unknown as { commit: string; cases: Record<string, { trajectory: string; final?: Record<string, unknown> }> };

describe('ronde 6b-A.1 · M3 engine exact gelijk aan de nulmeting', () => {
  it('de nulmeting bevat elke case', () => {
    expect(Object.keys(stored.cases).sort()).toEqual(baselineCases().map((c) => c.id).sort());
  });

  for (const c of baselineCases()) {
    it(`snapshots gelijk aan de nulmeting: ${c.id}`, () => {
      const now = runBaselineCase(c);
      const ref = stored.cases[c.id];
      if (keepsSnapshot(c)) expect(now.final).toEqual(ref?.final);
      expect(now.trajectory).toBe(ref?.trajectory);
    });
  }
});
