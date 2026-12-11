// Ronde 17.3a: wat de ECG-uitslag toont (docs/rondes/ronde-17.md): A12 (één afleiding II), A13 (3×4 plus ritmestrook in
// de uitslag; wat getoond wordt en wat de debrief toetst, komen uit dezelfde uitslag) en A14 (eerlijke labels).
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { defaultRegister, resolveParameters } from '@dsim/parameters';
import { ECG_LEADS, ecg12, ecg12Seed, ecgLeadVectors, ecgQrsTarget, readEcgParams, type LabResult } from '@dsim/physio-engine';
import { playScript, type ScenarioRunner } from '@dsim/scenario';
import { RUN_SCRIPTS, scenarioById } from '@dsim/content';
import { atrialRateFor, ECG12_LOCKED_NOTE, ECG12_NOTE, ECG12_P_IN_T_NOTE, ECG12_PACING_NOTE, ecgEngineInput, EcgSheet, ecgSheetData, sheetPaths, stripSamples } from './Results';
import { DEFAULT_INPUTS, SignalGenerator, ST_ISCHEMIA_MV } from '../monitor/signals';
import { qrsSignFor } from './monitor-inputs';
import { ecgParams, LabResultCard } from './Panels';

type Ecg = NonNullable<LabResult['ecg']>;
const dot3 = (a: readonly number[], b: readonly number[]) => a.reduce((s, x, i) => s + x * (b[i] as number), 0);
/** Running median over nine samples (36 ms): removes the pacing spikes (6 ms) and keeps the wide complexes (≥ 100 ms). */
const median5 = (v: number[]) => v.map((_, i) => { const w = v.slice(Math.max(0, i - 4), i + 5).sort((a, b) => a - b); return w[Math.floor(w.length / 2)] as number; });
const P = readEcgParams(resolveParameters(defaultRegister(), { population: 'volwassene', ageYears: 60, weightKg: 75 }).values);
const sinus: Ecg = { rhythm: 'sinus', hr: 80, paced: false, pacing: 'uit', cpr: false, ischemia: false, pacedAtria: false, atrialRate: 80 };

/** The K6 example run with its ECG results (the one at 50 s, AV block, and the one after pacing). */
function k6Run(): { runner: ScenarioRunner; labs: LabResult[] } {
  const script = RUN_SCRIPTS.find((x) => x.id === 'K6-goed');
  if (!script) throw new Error('K6-goed ontbreekt');
  const runner = playScript(scenarioById('K6')!, script.actions);
  return { runner, labs: runner.labs.filter((l) => l.test === 'ecg' && l.ecg) };
}

describe('A12: één afleiding II', () => {
  it('de ritmestrook in de uitslag is afleiding II van het 12-afleidingen-ECG, monster voor monster', () => {
    for (const e of [sinus, { ...sinus, rhythm: 'af' as const, hr: 150 }, { ...sinus, rhythm: 'avb3' as const, hr: 60, atrialRate: 140 }, { ...sinus, rhythm: 'avb3' as const, hr: 120, paced: true, pacing: 'DDD' as const, pacedAtria: true }]) {
      const strip = stripSamples(e, P, 7);
      const ii = ecg12(e, P, 7).leads.II;
      expect(strip.v.length).toBe(ii.length);
      expect(strip.v.every((x, i) => Object.is(x, ii[i]))).toBe(true);
      expect(strip.dt).toBe(1 / 500);
    }
  });
  it('de 3×4 en de ritmestrook tekenen hetzelfde signaal: II in de 3×4 is het begin van de ritmestrook', () => {
    const p = sheetPaths(ecgSheetData(sinus, P, 7));
    const ii = p.leads.find((l) => l.lead === 'II')!;
    // Same y values (the strip lies 3 rows lower and has its own baseline), same x for the first 2.5 s.
    const ys = (d: string) => d.slice(1).split('L').map((pt) => Number(pt.split(' ')[1]));
    const a = ys(ii.d);
    const b = ys(p.strip).slice(0, a.length);
    const shift = (b[0] as number) - (a[0] as number);
    expect(a.every((y, i) => Math.abs((b[i] as number) - shift - y) < 1e-9 || y === 0 || y === 24)).toBe(true);
  });
});

describe('A13: 3×4 plus ritmestrook in de uitslag', () => {
  it('de ECG-uitslag van een run toont twaalf afleidingen in 3×4, een ritmestrook II, ijkpulsen en de papiersnelheid', () => {
    const { runner, labs } = k6Run();
    expect(labs.length).toBeGreaterThanOrEqual(1);
    const html = renderToStaticMarkup(createElement(LabResultCard, { l: labs[0]!, runner, units: 'nl' }));
    expect(html).toContain('data-testid="ecg12"');
    for (const l of ECG_LEADS) expect(html, l).toContain(`data-lead="${l}"`);
    expect(html).toContain('data-lead="II-ritme"');
    expect(html).toContain('25 mm/s · 10 mm/mV');
    // A calibration pulse on each of the three rows and on the rhythm strip.
    expect((html.match(/H2V/g) ?? []).length).toBe(4);
  });
  it('wat getoond wordt en wat de debrief toetst, komen uit dezelfde uitslag: K6 bij 50 s is een totaal AV-blok in de sleutel én op het ECG', () => {
    const { runner, labs } = k6Run();
    const l = labs[0]!;
    expect(l.ecg!.rhythm).toBe('avb3');
    expect(l.key!.truth.join(' ')).toMatch(/av/i);
    const e = ecg12(l.ecg!, ecgParams(runner), ecg12Seed(runner.runlog.seed, l.id));
    // Drawn from the stored result: dissociated P waves on the atrial rate of the result, a wide escape complex.
    expect(e.schedule.looseP.length).toBeGreaterThan(0);
    expect(e.schedule.beats.every((b) => b.origin === 'escape')).toBe(true);
    // The register values of the run (case properties included) are those of the drawing.
    expect(ecgParams(runner)).toEqual(readEcgParams(runner.params.values));
  });
  it('het zaad van de tekening is dat van de run en het id van de uitslag: dezelfde uitslag geeft dezelfde tekening', () => {
    const { runner, labs } = k6Run();
    const l = labs[0]!;
    const a = renderToStaticMarkup(createElement(EcgSheet, { ecg: l.ecg!, params: ecgParams(runner), seed: ecg12Seed(runner.runlog.seed, l.id) }));
    const b = renderToStaticMarkup(createElement(EcgSheet, { ecg: { ...l.ecg! }, params: readEcgParams(runner.params.values), seed: ecg12Seed(runner.runlog.seed, l.id) }));
    expect(a).toBe(b);
  });
});

describe('A14: eerlijke labels', () => {
  it('de uitslag zegt wat het ECG niet modelleert, en niet meer dat de overige afleidingen ontbreken', () => {
    const { runner, labs } = k6Run();
    const html = renderToStaticMarkup(createElement(LabResultCard, { l: labs[0]!, runner, units: 'nl' }));
    expect(html).toContain(ECG12_NOTE);
    for (const w of ['QT', 'elektrolyten', 'voltages', 'regionale ischemie']) expect(ECG12_NOTE, w).toContain(w);
    expect(html).not.toMatch(/overige afleidingen worden niet gemodelleerd/);
  });
  it('valt de P-top in de T-top, dan zegt de uitslag dat de koppeling niet te zien is; anders niet', () => {
    const fast: Ecg = { ...sinus, rhythm: 'avb3', hr: 140, atrialRate: 140, paced: true, pacing: 'DDD', pacedAtria: false };
    const inf = readEcgParams(resolveParameters(defaultRegister(), { population: 'zuigeling', ageYears: 0.5, weightKg: 6 }).values);
    expect(ecgSheetData(fast, inf, 1).pInT).toBe(true);
    expect(renderToStaticMarkup(createElement(EcgSheet, { ecg: fast, params: inf, seed: 1 }))).toContain(ECG12_P_IN_T_NOTE);
    expect(ecgSheetData(sinus, P, 1).pInT).toBe(false);
    expect(renderToStaticMarkup(createElement(EcgSheet, { ecg: sinus, params: P, seed: 1 }))).not.toContain(ECG12_P_IN_T_NOTE);
  });
});

describe('tegenlezing 17.3a: T3 monitor en ECG, T4 pacing zonder spikes, T5 zaad in de kaart, T7 ST tegen de monitor', () => {
  it('T5: de uitslagkaart tekent met het zaad van de run en het id van de uitslag, niet met een ander zaad', () => {
    const { runner, labs } = k6Run();
    const l = labs[0]!;
    const card = renderToStaticMarkup(createElement(LabResultCard, { l, runner, units: 'nl' }));
    const sheet = (seed: number) => renderToStaticMarkup(createElement(EcgSheet, { ecg: l.ecg!, params: ecgParams(runner), seed }));
    expect(card).toContain(sheet(ecg12Seed(runner.runlog.seed, l.id)));
    expect(card).not.toContain(sheet(ecg12Seed(runner.runlog.seed, l.id) + 1));
  });
  it('T7: de ST-daling in II van het ECG is die van de monitor (± 0,03 mV)', () => {
    const a = ecg12({ ...sinus, ischemia: true }, P, 3).leads.II;
    const b = ecg12(sinus, P, 3).leads.II;
    const extreme = a.map((x, i) => x - (b[i] as number)).reduce((m, x) => (Math.abs(x) > Math.abs(m) ? x : m), 0);
    expect(Math.abs(extreme - ST_ISCHEMIA_MV)).toBeLessThanOrEqual(0.03);
  });
  it('T3: bij JET tekent het ECG de P-toppen op dezelfde boezemfrequentie als de monitor', () => {
    const jet: Ecg = { ...sinus, rhythm: 'jet', hr: 200, atrialRate: 150 };
    const sch = ecg12(ecgEngineInput(jet), P, 4).schedule;
    const pp = (sch.looseP[2] as number) - (sch.looseP[1] as number);
    expect(60 / pp).toBeCloseTo(atrialRateFor('jet', 200, 150), 6);
    expect(sheetPaths(ecgSheetData(jet, P, 4)).strip).toBe(sheetPaths(ecg12(ecgEngineInput(jet), P, 4)).strip);
  });
  it('T3: een breed complex staat op de monitor met hetzelfde teken als het QRS in II van het ECG', () => {
    const { runner } = k6Run();
    const params = ecgParams(runner);
    const signs: number[] = [];
    for (const [origin, inputs] of [
      ['escape', { rhythm: 'avb3' as const, hr: 60, atrialRate: 130, paced: false, pacing: 'uit' as const }],
      ['paced', { rhythm: 'avb3' as const, hr: 120, atrialRate: 130, paced: true, pacing: 'VVI' as const }],
    ] as const) {
      const sign = Math.sign(dot3(ecgQrsTarget(origin, params), ecgLeadVectors(params).II));
      const g = new SignalGenerator();
      g.inputs = { ...DEFAULT_INPUTS, ...inputs, qrsSign: qrsSignFor(inputs, params) };
      const raw: number[] = [];
      for (let k = 0; k < 6 * 250; k++) { const t = k / 250; g.advance(t); raw.push(g.sample('ecg', t)); }
      const v = median5(raw);
      const mx = Math.max(...v), mn = Math.min(...v);
      expect(Math.sign(mx + mn), origin).toBe(sign);
      signs.push(sign);
    }
    // The paced complex points away from II (register axis −70°): the case where the old upright drawing was wrong.
    expect(signs).toContain(-1);
  });
  it('T4: staat de pacemaker aan zonder gepacete slagen, dan zegt de uitslag dat er geen spikes getekend zijn; anders niet', () => {
    const aai: Ecg = { ...sinus, rhythm: 'avb3', hr: 66, atrialRate: 177, pacing: 'AAI', paced: false };
    expect(renderToStaticMarkup(createElement(EcgSheet, { ecg: aai, params: P, seed: 1 }))).toContain(ECG12_PACING_NOTE);
    expect(renderToStaticMarkup(createElement(EcgSheet, { ecg: { ...aai, pacing: 'uit' }, params: P, seed: 1 }))).not.toContain(ECG12_PACING_NOTE);
    expect(renderToStaticMarkup(createElement(EcgSheet, { ecg: { ...aai, pacing: 'VVI', paced: true, hr: 100 }, params: P, seed: 1 }))).not.toContain(ECG12_PACING_NOTE);
  });
  it('T1: lijkt de P-top stil te staan tegen het complex, dan zegt de uitslag dat de dissociatie op deze strook niet te zien is', () => {
    const inf = readEcgParams(resolveParameters(defaultRegister(), { population: 'zuigeling', ageYears: 0.5, weightKg: 6 }).values);
    const locked: Ecg = { ...sinus, rhythm: 'avb3', hr: 66, atrialRate: 132 };
    expect(renderToStaticMarkup(createElement(EcgSheet, { ecg: locked, params: inf, seed: 1 }))).toContain(ECG12_LOCKED_NOTE);
    expect(renderToStaticMarkup(createElement(EcgSheet, { ecg: { ...locked, atrialRate: 142 }, params: inf, seed: 1 }))).not.toContain(ECG12_LOCKED_NOTE);
  });
});
