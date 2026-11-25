// Ronde 5b (F1, F4): geen MDO-niveau meer; de MDO-module houdt de voorbesprekingen, M4 zit in V4.
import { describe, expect, it } from 'vitest';
import { APP_LEVELS, normaliseLevel } from './store';
import { MDO_CASES } from './mdo/cases';

describe('niveaus en MDO-module (ronde 5b)', () => {
  it('drie niveaus; een bewaard MDO-niveau wordt specialist, iets onbekends de standaard', () => {
    expect(APP_LEVELS).toEqual(['co-assistent', 'aios', 'specialist']);
    expect(normaliseLevel('mdo')).toBe('specialist');
    expect(normaliseLevel('co-assistent')).toBe('co-assistent');
    expect(normaliseLevel(undefined)).toBe('aios');
    expect(normaliseLevel('iets')).toBe('aios');
  });
  it('de MDO-module houdt de voorbesprekingen M1–M3; M4 is het MDO-moment van V4 geworden', () => {
    expect(MDO_CASES.map((c) => c.id)).toEqual(['M1', 'M2', 'M3']);
  });
});
