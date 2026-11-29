// Review R6b-A.1 (issue #7), engine side. Each finding first as a failing test, then the fix.
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { numbersIn, numbersInDir } from './source-numbers';

const values = (code: string) => numbersIn('x.ts', code).map((n) => n.value);

describe('review R6b-A.1 · B5 de scanner vindt ook constante berekeningen en submappen', () => {
  it('positieve proeven: wetenschappelijke notatie, een standaardwaarde, een interpolatie, een macht', () => {
    expect(values('const a = 1.25e-3;')).toContain(1.25e-3);
    expect(values('function f(limit = 0.25) { return limit; }')).toContain(0.25);
    expect(values('const t = `${x * 7}`;')).toContain(7);
    expect(values('const y = x ** 2;')).toContain(2);
  });

  it('negatieve proef: een getal in gewone schermtekst telt niet', () => {
    expect(values('const s = "rr < 3"; const t = `ademfrequentie 7 per minuut`; // 0.5')).toEqual([]);
  });

  it('een volledig constante rekenuitdrukking telt als haar uitkomst', () => {
    expect(values('export function rate(x = 1 / (1 + 1)) { return x ** (1 + 1); }')).toEqual([0.5, 2]);
    expect(values('const t = `${x * (3 + 4)}`;')).toEqual([7]);
    expect(values('const k = -(2 * 3);')).toEqual([-6]);
    // 0 and 1 stay ignorable only when they are the result, not when they hide a value: (2 - 1) is still 1.
    expect(values('const k = 2 - 1;')).toEqual([1]);
  });

  it('een getal in een tekst dat de code omzet, telt ook', () => {
    expect(values('const v = Number("0.5");')).toEqual([0.5]);
    // A conversion is a constant too, so the whole sum folds into one value.
    expect(values("const v = parseFloat('0.75') + parseInt('12', 10);")).toEqual([12.75]);
    expect(values("const v = Number(x);")).toEqual([]);
  });

  it('de scanner loopt de bronboom recursief af', () => {
    const dir = mkdtempSync(join(tmpdir(), 'r6ba1-b5-'));
    mkdirSync(join(dir, 'kliniek'));
    writeFileSync(join(dir, 'kliniek', 'drempel.ts'), 'export const flow = 7;\n');
    const found = numbersInDir(dir);
    expect(found.map((n) => [n.file, n.value])).toEqual([['kliniek/drempel.ts', 7]]);
  });
});
