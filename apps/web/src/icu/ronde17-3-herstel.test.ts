// Herstel van review R17.3a (issue #91): B1 en B5 (monitor), B2, B3 en B4 (de afgedrukte uitslag).
import { describe, expect, it } from 'vitest';
import { defaultRegister, resolveParameters } from '@dsim/parameters';
import { angleDiffDeg, ecgParamsProblem, ECG12_FS_HZ, ecg12, ecg12Seed, readEcgParams, type Ecg12, type EcgLead, type LabResult } from '@dsim/physio-engine';
import { ScenarioRunner } from '@dsim/scenario';
import { scenarioById } from '@dsim/content';
import { check } from '../../../../content/test/ecg-controle';
import { measure } from '../../../../content/test/ecg-meten';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { EcgSheet, ecgSheetData, sheetPaths } from './Results';
import { LabResultCard } from './Panels';
import { DEFAULT_INPUTS, SignalGenerator, type SignalInputs } from '../monitor/signals';
import { inputsFrom, qrsSignFor } from './monitor-inputs';

const P = readEcgParams(resolveParameters(defaultRegister(), { population: 'volwassene', ageYears: 60, weightKg: 75 }).values);

describe('B5: een pacingwissel keert een al begonnen monitorcomplex niet om', () => {
  const basis: SignalInputs = { ...DEFAULT_INPUTS, rhythm: 'avb3', hr: 70, atrialRate: 140, pacing: 'uit', paced: false, pacedAtria: false };
  const met = (v: SignalInputs): SignalInputs => ({ ...v, qrsSign: qrsSignFor(v, P) });
  const gepaced: SignalInputs = { ...basis, hr: 120, pacing: 'VVI', paced: true };
  /** Both generators run the same 48 ms; the second one switches inputs; then both are sampled at `na` seconds. */
  function vergelijk(van: SignalInputs, naar: SignalInputs, wissel: number, bemonster: number) {
    const a = new SignalGenerator();
    const b = new SignalGenerator();
    a.inputs = met(van);
    b.inputs = met(van);
    for (let j = 0; j <= 12; j++) { a.advance(j / 250); b.advance(j / 250); }
    b.inputs = met(naar);
    a.advance(wissel + 0.004);
    b.advance(wissel + 0.004);
    return { zonder: a.sample('ecg', bemonster), met: b.sample('ecg', bemonster) };
  }
  it('de lopende escapeslag behoudt zijn polariteit na het inschakelen van VVI (proef van de reviewer)', () => {
    const r = vergelijk(basis, gepaced, 0.048, 0.052);
    expect(Math.sign(r.met)).toBe(Math.sign(r.zonder));
    expect(r.met).toBeCloseTo(r.zonder, 6);
  });
  it('ook de omgekeerde wissel (VVI uit) tijdens de T-top laat de lopende slag ongemoeid', () => {
    const r = vergelijk(gepaced, basis, 0.048, 0.052);
    expect(r.met).toBeCloseTo(r.zonder, 6);
    const t = vergelijk(gepaced, basis, 0.2, 0.204);
    expect(t.met).toBeCloseTo(t.zonder, 6);
  });
});

describe('B1: monitor en ECG volgen de boezemfrequentie van het model, ook bij JET', () => {
  const k7 = (t: number) => {
    const sc = structuredClone(scenarioById('K7')!);
    const r = new ScenarioRunner(sc, { variant: 0 });
    r.runFor(t);
    r.act({ type: 'lab_request', test: 'ecg' });
    r.runFor(100);
    const l = r.labs.find((x) => x.ecg)!;
    return { r, ecg: l.ecg!, params: readEcgParams(r.params!.values), seed: ecg12Seed(r.runlog.seed, l.id) };
  };
  it.each([120, 300])('K7 onbehandeld op %i s: de losse P-toppen op het afgedrukte ECG staan op de opgeslagen boezemfrequentie (± 3 %)', (t) => {
    const { ecg, params, seed } = k7(t);
    expect(ecg.rhythm).toBe('jet');
    const m = measure(ecgSheetData(ecg, params, seed));
    expect(m.atrial?.kind).toBe('los');
    expect(Math.abs(m.atrial!.rate! - ecg.atrialRate) / ecg.atrialRate).toBeLessThanOrEqual(0.03);
    expect(check(ecg, params, m).filter((c) => !c.ok)).toEqual([]);
  });
  it.each([100, 150, 190])('bij JET op 205/min en sinusfrequentie %i/min tekent het ECG de P-toppen daarop', (sinus) => {
    const jet = { rhythm: 'jet' as const, hr: 205, paced: false, pacing: 'uit' as const, cpr: false, ischemia: false, pacedAtria: false, atrialRate: sinus };
    const m = measure(ecgSheetData(jet, P, 4));
    expect(Math.abs(m.atrial!.rate! - sinus) / sinus).toBeLessThanOrEqual(0.03);
  });
  it('de monitor krijgt voor JET dezelfde boezemfrequentie als de opgeslagen uitslag', () => {
    const { r, ecg } = k7(120);
    expect(ecg.rhythm).toBe('jet');
    expect(inputsFrom(r).atrialRate).toBe(r.snap.atrialRate);
    // The stored result and the monitor read the same model value (the run went on 100 s after the request: close, not equal).
    expect(Math.abs((inputsFrom(r).atrialRate ?? Number.NaN) - ecg.atrialRate) / ecg.atrialRate).toBeLessThanOrEqual(0.03);
  });
});

// --- B2 and B3: what the sheet draws is the sample, point for point --------------------------------------------------
type Ecg = NonNullable<LabResult['ecg']>;
const MM_PER_MV = 10;
/** The y values of a path `Mx yLx y…` (the layout's mm). */
const ys = (d: string): number[] => d.slice(1).split('L').map((p) => Number(p.split(' ')[1]));
const xs = (d: string): number[] => d.slice(1).split('L').map((p) => Number(p.split(' ')[0]));
const TOL_MM = 0.011; // the path is rounded to 0.01 mm
const per = Math.round((ecg12({ rhythm: 'sinus', hr: 80, paced: false, pacing: 'uit', cpr: false, ischemia: false, pacedAtria: false, atrialRate: 80 }, P, 1).leads.II.length) / 4);

/** Every drawn point is its sample (y = base − mV × 10 mm), in every lead and in the strip; nothing is cut off. */
function puntVoorPunt(e: Ecg12, label: string) {
  const sheet = sheetPaths(e);
  const hoogte = sheet.layout.height;
  const layoutLeads = new Map(sheet.leads.map((l) => [l.lead, l]));
  const cols: EcgLead[][] = [['I', 'II', 'III'], ['aVR', 'aVL', 'aVF'], ['V1', 'V2', 'V3'], ['V4', 'V5', 'V6']];
  cols.forEach((col, c) => col.forEach((lead) => {
    const l = layoutLeads.get(lead)!;
    const y = ys(l.d);
    expect(y.length, `${label} ${lead}: aantal punten`).toBe(per);
    let worst = 0;
    y.forEach((v, k) => { worst = Math.max(worst, Math.abs(v - (l.y - e.leads[lead][c * per + k]! * MM_PER_MV))); });
    expect(worst, `${label} ${lead}: grootste afwijking (mm)`).toBeLessThanOrEqual(TOL_MM);
    expect(Math.min(...y), `${label} ${lead}: boven de rand`).toBeGreaterThanOrEqual(0);
    expect(Math.max(...y), `${label} ${lead}: onder de rand`).toBeLessThanOrEqual(hoogte);
  }));
  const y = ys(sheet.strip);
  expect(y.length).toBe(e.leads.II.length);
  let worst = 0;
  y.forEach((v, k) => { worst = Math.max(worst, Math.abs(v - (sheet.layout.stripBase - e.leads.II[k]! * MM_PER_MV))); });
  expect(worst, `${label} strook II: grootste afwijking (mm)`).toBeLessThanOrEqual(TOL_MM);
  expect(Math.min(...y)).toBeGreaterThanOrEqual(0);
  expect(Math.max(...y)).toBeLessThanOrEqual(hoogte);
  expect(xs(sheet.strip).length).toBe(y.length);
}

const basisEcg: Ecg = { rhythm: 'sinus', hr: 80, paced: false, pacing: 'uit', cpr: false, ischemia: false, pacedAtria: false, atrialRate: 80 };
const VOORBEELDEN: [string, Ecg][] = [
  ['sinus', basisEcg],
  ['K6 VVI 120', { ...basisEcg, rhythm: 'avb3', hr: 120, atrialRate: 140, paced: true, pacing: 'VVI' }],
  ['K6 DDD 150', { ...basisEcg, rhythm: 'avb3', hr: 150, atrialRate: 140, paced: true, pacing: 'DDD', pacedAtria: true }],
  ['K7 JET', { ...basisEcg, rhythm: 'jet', hr: 205, atrialRate: 155 }],
  ['VT', { ...basisEcg, rhythm: 'vt', hr: 180 }],
  ['VF', { ...basisEcg, rhythm: 'vf', hr: 0 }],
];

describe('B2: de uitslag tekent elk monster, ook de extreme waarden, op 25 mm/s en 10 mm/mV', () => {
  it.each(VOORBEELDEN)('%s: elk getekend punt is zijn monster (± 0,01 mm) en past binnen het blad', (naam, ecg) => {
    puntVoorPunt(ecgSheetData(ecg, P, 11), naam);
  });
  it('II in de 3×4 is het begin van de ritmestrook, punt voor punt na correctie van het basislijnverschil', () => {
    for (const [naam, ecg] of VOORBEELDEN.slice(0, 5)) {
      const sheet = sheetPaths(ecgSheetData(ecg, P, 11));
      const rij = ys(sheet.leads.find((l) => l.lead === 'II')!.d);
      const strook = ys(sheet.strip);
      const verschil = sheet.layout.stripBase - sheet.leads.find((l) => l.lead === 'II')!.y;
      rij.forEach((v, k) => expect(Math.abs(v + verschil - (strook[k] as number)), `${naam} punt ${k}`).toBeLessThanOrEqual(2 * TOL_MM));
    }
  });
  it('de proef van de reviewer: VVI met een diepe S in V2 (−2 mV) wordt niet afgeplat', () => {
    const e = ecgSheetData(VOORBEELDEN[1]![1], P, 11);
    const v2 = Math.min(...e.leads.V2);
    expect(v2).toBeLessThan(-1.0);
    const l = sheetPaths(e).leads.find((x) => x.lead === 'V2')!;
    expect(Math.max(...ys(l.d))).toBeCloseTo(l.y - v2 * MM_PER_MV, 1);
  });
});

describe('B3: kamerspikes blijven in het getekende pad, ook bij 3 ms', () => {
  const PACE: [string, Ecg][] = [
    ['VVI', { ...basisEcg, rhythm: 'avb3', hr: 125, atrialRate: 140, paced: true, pacing: 'VVI' }],
    ['DDD', { ...basisEcg, rhythm: 'avb3', hr: 125, atrialRate: 140, paced: true, pacing: 'DDD', pacedAtria: true }],
    ['AAI', { ...basisEcg, hr: 100, atrialRate: 100, paced: true, pacing: 'AAI', pacedAtria: true }],
  ];
  const zaden = [1, 2, 3, 4, 5, -534879276, 777, 4242];
  for (const [naam, ecg] of PACE) {
    for (const ms of [3, 4, 5]) {
      it(`${naam}, spike ${ms} ms: het pad verschilt van het pad zonder spikes, voor elk zaad`, () => {
        for (const zaad of zaden) {
          const met = sheetPaths(ecgSheetData(ecg, { ...P, spikeMs: ms }, zaad));
          const zonder = sheetPaths(ecgSheetData(ecg, { ...P, spikeMs: ms, spikeMv: 0 }, zaad));
          expect(JSON.stringify(met.strip) !== JSON.stringify(zonder.strip), `strook, zaad ${zaad}`).toBe(true);
          // Count the spikes in the raw signal and in the drawn strip: the same number.
          const ruw = ecg12(ecg, { ...P, spikeMs: ms }, zaad).leads.II;
          const stil = ecg12(ecg, { ...P, spikeMs: ms, spikeMv: 0 }, zaad).leads.II;
          const getekend = ys(met.strip);
          const gewenst = new Set<number>();
          ruw.forEach((v, i) => { if (Math.abs(v - stil[i]!) > P.spikeMv / 2) gewenst.add(i); });
          const bijgetekend = getekend.filter((y, i) => Math.abs(y - (met.layout.stripBase - stil[i]! * MM_PER_MV)) > P.spikeMv / 2 * MM_PER_MV * 0.9).length;
          expect(bijgetekend, `zaad ${zaad}`).toBe(gewenst.size);
          expect(gewenst.size).toBeGreaterThan(0);
        }
      });
    }
  }
  it('sampling: 500 Hz, elk punt getekend', () => { expect(ECG12_FS_HZ).toBe(500); });
});

// --- B4: allowed register values that cannot be drawn together --------------------------------------------------------
describe('B4: een onverenigbare combinatie van toegestane RBTB-waarden geeft een melding, geen foutmelding', () => {
  const labMet = (over: Record<string, number>) => {
    const sc = structuredClone(scenarioById('K7')!);
    Object.assign(sc.patient.baseline, over);
    const r = new ScenarioRunner(sc, { variant: 0 });
    r.runFor(0);
    r.act({ type: 'lab_request', test: 'ecg' });
    r.runFor(100);
    const l = r.labs.find((x) => x.ecg)!;
    return { runner: r, l, p: readEcgParams(r.params!.values), seed: ecg12Seed(r.runlog.seed, l.id) };
  };
  it('de standaardwaarden van K7 hebben geen probleem', () => {
    expect(ecgParamsProblem(labMet({}).p)).toBeNull();
  });
  it('de proef van de reviewer (137,5 ms en 0,438 samen, QRS 60 ms): de combinatie wordt vooraf herkend', () => {
    const { p } = labMet({ 'ecg.rbbb.dur_ms': 137.5, 'ecg.rbbb.terminal_rel': 0.438, 'ecg.qrs.dur_ms': 60 });
    expect(ecgParamsProblem(p)).toMatch(/niet te tekenen/i);
  });
  it('alle hoeken van het toegestane bereik van QRS-duur, RBTB-duur en terminale vector (zuigeling): een melding, of een eindig signaal met de registeras', () => {
    for (const q of [45, 75]) for (const dur of [82.5, 137.5]) for (const rel of [0.262, 0.438]) {
      const naam = `QRS ${q}, RBTB ${dur}, rel ${rel}`;
      const { l, p, seed } = labMet({ 'ecg.qrs.dur_ms': q, 'ecg.rbbb.dur_ms': dur, 'ecg.rbbb.terminal_rel': rel });
      expect(() => renderToStaticMarkup(createElement(EcgSheet, { ecg: l.ecg!, params: p, seed })), naam).not.toThrow();
      if (ecgParamsProblem(p)) continue;
      const e = ecg12(l.ecg!, p, seed);
      for (const lead of Object.keys(e.leads) as EcgLead[]) expect(e.leads[lead].every(Number.isFinite), `${naam} ${lead}`).toBe(true);
      // Axis of the drawn complex: the net area over the whole complex (the measuring function stops early on a slow
      // terminal wave, so it is not the judge here).
      const b = e.schedule.beats.find((x) => x.tq > 2 && x.tq < 6)!;
      let aI = 0;
      let aF = 0;
      for (let j = Math.round(b.tq * ECG12_FS_HZ); j <= Math.round((b.tq + p.rbbbDurMs / 1000) * ECG12_FS_HZ); j++) { aI += e.leads.I[j]! / ECG12_FS_HZ; aF += e.leads.aVF[j]! / ECG12_FS_HZ; }
      const axis = (Math.atan2((aF * 2) / Math.sqrt(3), aI) * 180) / Math.PI;
      expect(Math.abs(angleDiffDeg(axis, p.qrsAxisDeg)), `${naam}: as`).toBeLessThanOrEqual(8);
    }
  });
  it('de uitslagkaart blijft bruikbaar: geen uitzondering, een melding in plaats van de tekening, en de rest van de kaart', () => {
    const { runner, l } = labMet({ 'ecg.rbbb.dur_ms': 137.5, 'ecg.rbbb.terminal_rel': 0.438, 'ecg.qrs.dur_ms': 60 });
    let html = '';
    expect(() => { html = renderToStaticMarkup(createElement(LabResultCard, { l, runner, units: 'nl' })); }).not.toThrow();
    expect(html).toContain('data-testid="ecg12-onverenigbaar"');
    expect(html).not.toContain('data-testid="ecg12"');
    expect(html).toContain('data-lab-id');
    expect(html).toMatch(/ECG/);
  });
  it('met alleen één van de twee grenswaarden tekent de uitslag gewoon', () => {
    const { runner, l } = labMet({ 'ecg.rbbb.dur_ms': 137.5, 'ecg.qrs.dur_ms': 60 });
    const html = renderToStaticMarkup(createElement(LabResultCard, { l, runner, units: 'nl' }));
    expect(html).toContain('data-testid="ecg12"');
    expect(html).not.toContain('ecg12-onverenigbaar');
  });
});

describe('B6 (leerling): bij overlappende complexen zegt de uitslag dat breedte en ST niet af te lezen zijn', () => {
  const DDD = (rate: number): Ecg => ({ ...basisEcg, rhythm: 'avb3', hr: rate, atrialRate: 140, paced: true, pacing: 'DDD', pacedAtria: true });
  it('bij 220/min staat de melding er, bij 150/min niet', () => {
    expect(renderToStaticMarkup(createElement(EcgSheet, { ecg: DDD(220), params: P, seed: 3 }))).toContain('data-testid="ecg12-overlap"');
    expect(renderToStaticMarkup(createElement(EcgSheet, { ecg: DDD(150), params: P, seed: 3 }))).not.toContain('ecg12-overlap');
    expect(renderToStaticMarkup(createElement(EcgSheet, { ecg: basisEcg, params: P, seed: 3 }))).not.toContain('ecg12-overlap');
  });
});
