// Ronde 17.3a: wat de ECG-uitslag toont (docs/rondes/ronde-17.md): A12 (één afleiding II), A13 (3×4 plus ritmestrook in
// de uitslag; wat getoond wordt en wat de debrief toetst, komen uit dezelfde uitslag) en A14 (eerlijke labels).
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { defaultRegister, resolveParameters } from '@dsim/parameters';
import { ECG_LEADS, ecg12, ecg12Seed, readEcgParams, type LabResult } from '@dsim/physio-engine';
import { playScript, type ScenarioRunner } from '@dsim/scenario';
import { RUN_SCRIPTS, scenarioById } from '@dsim/content';
import { ECG12_NOTE, ECG12_P_IN_T_NOTE, EcgSheet, ecgSheetData, sheetPaths, stripSamples } from './Results';
import { ecgParams, LabResultCard } from './Panels';

type Ecg = NonNullable<LabResult['ecg']>;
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
