// The priority list for expert review stays equal to what the stored analysis and the register give.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { leesResultaat } from './r6bA4-analyse';
import { prioriteiten, prioriteitRapport } from './prioriteit';
import { OPNIEUW_PRIORITEIT, versheid } from './versheid';

const doc = leesResultaat();

describe('prioriteit voor de expertbeoordeling', () => {
  it('het bestand is gelijk aan wat analyse en register geven (anders een waarschuwing)', () => {
    const md = readFileSync(new URL('../../docs/kalibratie/prioriteit.md', import.meta.url), 'utf8');
    // Freshness (decision 3 December): a stale list warns, it does not fail; the 6b-A chat runs it again.
    versheid('prioriteit.md tegen de analyse en het register', md === prioriteitRapport(doc), OPNIEUW_PRIORITEIT);
  });
  it('elke gekozen waarde van elke casus staat in de lijst (behalve de ernst), en de rangorde volgt de regel', () => {
    const rijen = prioriteiten(doc);
    const ids = rijen.map((r) => r.id);
    for (const c of Object.values(doc.casussen)) for (const g of c.gekozen) if (g.id !== 'ernst') expect(ids).toContain(g.id);
    for (let i = 1; i < rijen.length; i++) {
      const a = rijen[i - 1];
      const b = rijen[i];
      if (!a || !b) continue;
      const voor = a.gekozen.length > b.gekozen.length || (a.gekozen.length === b.gekozen.length && (a.bepalend.length > b.bepalend.length || (a.bepalend.length === b.bepalend.length && a.gewicht >= b.gewicht)));
      expect(voor, `${a.id} vóór ${b.id}`).toBe(true);
    }
  });
});
