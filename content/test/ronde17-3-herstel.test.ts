// Herstel van review R17.3a (issue #91), B6: bij snelle gepacete ritmes overlappen complex en T-top; de meetproef moet
// dan zeggen dat ze niet betrouwbaar meet, en elders ST en breedte tegen het volledige signaal toetsen.
import { describe, expect, it } from 'vitest';
import { ecg12, ecgComplexGapS, ECG_MIN_GAP_S, type EcgState } from '@dsim/physio-engine';
import { MUTATIONS, caseMoment, caseMoments, check } from './ecg-controle';
import { measure, removeSpikes } from './ecg-meten';

const K6 = caseMoment('K6', 'DDD');
const P = K6.params;
const staat = (mode: 'DDD' | 'VVI', rate: number, ischemia: boolean): EcgState => ({
  rhythm: 'avb3', hr: rate, paced: true, pacing: mode, cpr: false, ischemia, pacedAtria: mode === 'DDD', atrialRate: 140,
});
const RATES = [150, 180, 200, 220, 240, 250];

describe('B6: snelle gepacete ritmen (K6, DDD en VVI, 150–250/min)', () => {
  for (const mode of ['DDD', 'VVI'] as const) {
    it(`${mode}: elke rij van de controle is groen, of staat er expliciet als niet betrouwbaar meetbaar in`, () => {
      for (const rate of RATES) for (const isch of [false, true]) {
        const s = staat(mode, rate, isch);
        const e = ecg12(s, P, 7);
        const rows = check(s, P, measure(e));
        expect(rows.filter((r) => !r.ok).map((r) => `${rate}/${isch}: ${r.check}`)).toEqual([]);
        const gap = ecgComplexGapS(s, P)!;
        const onbetrouwbaar = rows.filter((r) => r.unreliable);
        if (gap < ECG_MIN_GAP_S) {
          expect(onbetrouwbaar.length, `${mode} ${rate}: overlap moet zichtbaar zijn`).toBeGreaterThan(0);
          expect(rows.some((r) => r.check === 'meetbaarheid'), `${mode} ${rate}`).toBe(true);
        } else {
          expect(onbetrouwbaar, `${mode} ${rate}: niets overslaan zolang er ruimte is`).toEqual([]);
        }
      }
    });
    it(`${mode}: waar er ruimte is, komen breedte, spiketelling en ST uit het volledige signaal overeen met het model`, () => {
      for (const rate of RATES) for (const isch of [false, true]) {
        const s = staat(mode, rate, isch);
        if (ecgComplexGapS(s, P)! < ECG_MIN_GAP_S) continue;
        const e = ecg12(s, P, 7);
        const m = measure(e);
        expect(Math.abs(m.qrsMs! - P.ventDurMs), `${mode} ${rate} breedte`).toBeLessThanOrEqual(12);
        const beats = e.schedule.beats.filter((b) => b.tq > 0 && b.tq < 10);
        const waar = beats.filter((b) => b.spikeV !== null).length + beats.filter((b) => b.spikeA !== null).length;
        expect(Math.abs(removeSpikes(e).spikes.length - waar), `${mode} ${rate} spikes`).toBeLessThanOrEqual(1);
        expect(m.pacing, `${mode} ${rate}`).toBe(mode === 'DDD' ? 'A+V' : 'V');
        // The ST level of the full signal, not only the difference with and without ischaemia.
        const zonder = measure(ecg12(staat(mode, rate, false), P, 7)).st!.II;
        if (!isch) expect(Math.abs(m.st!.II), `${mode} ${rate} ST II`).toBeLessThanOrEqual(0.03);
        else expect(m.st!.II - zonder, `${mode} ${rate} ST II verschil`).toBeLessThan(-0.03);
      }
    });
  }
  it('de ruimte uit de engine en die van de controle zijn dezelfde, en de grens ligt tussen 200 en 220/min (DDD, K6)', () => {
    expect(ecgComplexGapS(staat('DDD', 200, false), P)!).toBeGreaterThanOrEqual(ECG_MIN_GAP_S);
    expect(ecgComplexGapS(staat('DDD', 220, false), P)!).toBeLessThan(ECG_MIN_GAP_S);
    expect(ecgComplexGapS({ ...staat('DDD', 150, false), rhythm: 'af' }, P)).toBeNull();
    expect(ecgComplexGapS({ ...staat('DDD', 150, false), rhythm: 'vf' }, P)).toBeNull();
  });
  it('de mutatiemomenten van de proef en alle casusmomenten zijn betrouwbaar meetbaar: de uitzondering verbergt geen mutatie', () => {
    for (const c of caseMoments()) {
      const rows = check(c.input, c.params, measure(ecg12(c.input, c.params, c.seed)));
      expect(rows.filter((r) => r.unreliable).map((r) => `${c.id} ${c.label}: ${r.check}`)).toEqual([]);
    }
    for (const mu of MUTATIONS) {
      const c = caseMoment(mu.on[0], mu.on[1]);
      expect(check(c.input, c.params, measure(mu.make(c))).filter((r) => r.unreliable).map((r) => `${mu.name}: ${r.check}`)).toEqual([]);
    }
  });
});
