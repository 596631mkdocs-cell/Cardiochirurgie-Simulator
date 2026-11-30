// Hercontrole R6b-A.2 (B2, tegenlezing T2): the bedside monitor gets the lower-rate state from the engine's own rates,
// not from the displayed (noisy) heart rate.
import { describe, expect, it } from 'vitest';
import type { ScenarioRunner } from '@dsim/scenario';
import { inputsFrom } from './monitor-inputs';

const runner = (snapHr: number, atrialRate: number, displayHr: number, pacingBlock?: '2:1' | 'wenckebach') =>
  ({
    display: { hr: displayHr, sbp: 80, dbp: 45, cvp: 8, spap: 30, dpap: 12, spo2: 98, perfusionIndex: 1, etco2: 38, rr: 30, ppv: 5, rhythm: 'avb3', paced: true, cpr: false, map: 60 },
    snap: { hr: snapHr, atrialRate, pacingBlock, pacedAtria: false, vent: { mode: 'mechanical', vtMl: 50 }, peep: 5, ppeak: 20, pplat: 18, support: { pacing: { mode: 'DDD' } } },
    patient: { p: { vent: { tiFraction: 0.33 }, adv: { isch: { onset: 1 } } }, ischemia: 0 },
  }) as unknown as ScenarioRunner;

describe('hercontrole R6b-A.2 · B2 de monitor krijgt de ondergrenstoestand van de engine', () => {
  it('224/120 in 2:1: ondergrenspacing, ook als de getoonde frequentie afwijkt', () => {
    expect(inputsFrom(runner(120, 224, 121, '2:1')).dddLowerRate).toBe(true);
  });
  it('240/120 in 2:1: exact elke tweede P-top, geen ondergrens, ook als de getoonde frequentie 119 is', () => {
    expect(inputsFrom(runner(120, 240, 119, '2:1')).dddLowerRate).toBe(false);
  });
  it('zonder 2:1-blok nooit', () => {
    expect(inputsFrom(runner(190, 205, 190, 'wenckebach')).dddLowerRate).toBe(false);
    expect(inputsFrom(runner(120, 120, 120)).dddLowerRate).toBe(false);
  });
});
