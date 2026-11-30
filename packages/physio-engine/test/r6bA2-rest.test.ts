// Review R6b-A.2, hercontrole (issue #14): the remaining points of B2 and B3, engine side. First failing, then fixed.
import { describe, expect, it } from 'vitest';
import { defaultRegister } from '@dsim/parameters';
import { dddPacesAtLowerRate, ecgKey, readMonitorParams, rhythmEffect, sampleLab, snapshot, step, type PatientState } from '../src';
import { makePatient } from './helpers';

const mp = (() => {
  const reg = defaultRegister();
  const pick = (rows: { population: string; value: number }[]) => (rows.find((x) => x.population === 'zuigeling') ?? rows.find((x) => x.population === 'alle') ?? rows[0])?.value as number;
  return readMonitorParams(Object.fromEntries([...reg.byId].map(([id, rows]) => [id, pick(rows)])));
})();

/** Infant, complete AV block, DDD with set (lower) rate 120; TARP 270 ms (2:1 from 222.2/min). */
function infant(): PatientState {
  let s = makePatient({ population: 'zuigeling', layer: 'L5', initial: { pacingWires: true, sternotomy: true, rhythm: { kind: 'avb3' } } });
  s = step(s, 1, [{ type: 'pacing_set', mode: 'DDD', rate: 120 }]);
  return s;
}

describe('hercontrole R6b-A.2 · B3 de tekst volgt de berekende pacingtoestand, zonder tolerantie', () => {
  const s = infant();
  const text = (sinus: number) => {
    const r = rhythmEffect(s, sinus, 1, 0, s.p.temp0);
    return { r, basis: ecgKey('avb3', r.hr, r.paced, false, false, mp, r.pacingBlock, sinus).basis };
  };

  it.each([238, 239, 239.9])('sinus %s/min bij ondergrens 120: ondergrenspacing, geen halvering', (sinus) => {
    const { r, basis } = text(sinus);
    expect(r).toMatchObject({ hr: 120, pacingBlock: '2:1' });
    expect(dddPacesAtLowerRate(r.pacingBlock, r.hr, sinus)).toBe(true);
    expect(basis).toMatch(/ondergrens/);
    expect(basis).not.toMatch(/halveert/);
  });

  it.each([240, 241])('sinus %s/min bij ondergrens 120: elke tweede P-top wordt gevolgd, de kamerfrequentie halveert', (sinus) => {
    const { r, basis } = text(sinus);
    expect(r).toMatchObject({ hr: sinus / 2, pacingBlock: '2:1' });
    expect(dddPacesAtLowerRate(r.pacingBlock, r.hr, sinus)).toBe(false);
    expect(basis).toMatch(/halveert/);
    expect(basis).not.toMatch(/ondergrens/);
  });

  it('ook via de echte stap en het ECG-labverslag: boezems tussen het 2:1-punt en 240/min geven ondergrenspacing', () => {
    // The baroreflex pulls the sinus rate down after the step (tegenlezing T4), so the check uses the rate it reaches,
    // and asserts against the set rate itself, not against dddPacesAtLowerRate.
    let x = infant();
    const base = snapshot(x).atrialRate;
    x = step(x, 1, [{ type: 'perturb', target: 'hr_mult', value: 239 / base, rampS: 0 }]);
    while (x.t < 40) x = step(x, 1, []);
    const o = snapshot(x);
    expect(o.atrialRate).toBeGreaterThan(60000 / x.p.adv.rhythm.dddTarpMs);
    expect(o.atrialRate).toBeLessThan(240);
    expect(o).toMatchObject({ hr: 120, pacingBlock: '2:1' });
    const basis = sampleLab('ecg', o, x, mp, 1, 1).result.key?.basis ?? '';
    expect(basis).toMatch(/ondergrens/);
    expect(basis).not.toMatch(/halveert/);
  });

  it('zonder bekende boezemfrequentie claimt de tekst geen halvering en geen ondergrens (tegenlezing T6)', () => {
    const basis = ecgKey('avb3', 120, true, false, false, mp, '2:1').basis;
    expect(basis).toMatch(/2:1/);
    expect(basis).not.toMatch(/halveert|ondergrens/);
  });

  it('zonder 2:1-blok paceert DDD nooit "op de ondergrens" in deze zin', () => {
    expect(dddPacesAtLowerRate(undefined, 120, 100)).toBe(false);
    expect(dddPacesAtLowerRate('wenckebach', 190, 205)).toBe(false);
  });
});
