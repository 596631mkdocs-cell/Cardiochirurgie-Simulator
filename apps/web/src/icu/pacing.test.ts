// Review R6b-A.2 (B3): the pacing dialog says what DDD does above its limits, in both orders of the two limits.
import { describe, expect, it } from 'vitest';
import { dddLimits } from './pacing';

describe('review R6b-A.2 · B3 het pacingvenster toont de grenzen van DDD', () => {
  it('standaard bij de zuigeling: Wenckebach boven 190, 2:1 vanaf 222/min', () => {
    const t = dddLimits(190, 270);
    expect(t).toMatch(/Wenckebach/);
    expect(t).toMatch(/190\/min/);
    expect(t).toMatch(/222\/min/);
    expect(t).toMatch(/nooit trager dan de ingestelde frequentie/);
  });
  it('een lange refractaire periode: 2:1 vanaf 188/min, onder de bovengrens, zonder Wenckebach', () => {
    const t = dddLimits(190, 320);
    expect(t).toMatch(/onder de bovengrens/);
    expect(t).toMatch(/zonder Wenckebach/);
    expect(t).not.toMatch(/volgt pacemaker-Wenckebach/);
  });
});
