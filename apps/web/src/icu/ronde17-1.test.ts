// Ronde 17.1: wat de panelen tonen (docs/rondes/ronde-17.md): R2 (de overdracht volgt de vorm), L4 (geen vrij lumen),
// S4 (stand-by in het pompenpaneel en de medicatietab), S8 (eerlijk label bij stoppen) en H7 (aanwijzingen standaard uit).
import { describe, expect, it } from 'vitest';
import { ScenarioRunner, type RunnerAction } from '@dsim/scenario';
import { SCENARIOS, scenarioById } from '@dsim/content';
import { DEFAULT_SETTINGS } from '../store';
import { clueButton, handoverParagraphs, LINE_NOTE, NO_LUMEN_NOTE, pumpRows } from './bedcare';

const sc = (id: string) => scenarioById(id)!;
const STANDBY: RunnerAction = { type: 'infusion_set', drug: 'noradrenaline', dose: 0, standby: true };

describe('R2: de overdracht volgt de vorm', () => {
  it('R2: tekst volgt de vorm en eindigt met de vraag', () => {
    for (const s of SCENARIOS) {
      const p = handoverParagraphs(new ScenarioRunner(s));
      if (s.handover.form === 'telefoon') expect(p[0], s.id).toMatch(/belt je, omdat /);
      else expect(p[0], s.id).toMatch(/^Aan bed vertelt de verpleegkundige /);
      expect(p.join(' '), s.id).not.toMatch(/belt je over de patiënt/);
      expect(p[p.length - 1], s.id).toBe(s.handover.question);
      expect(p.some((x) => x.startsWith('Voorgeschiedenis: ')), s.id).toBe(true);
    }
  });
});

describe('L3–L5 en S4: pompen met lumen en stand-by', () => {
  it('L5: elke lopende pomp en het onderhoud tonen hun lumen', () => {
    const r = new ScenarioRunner(sc('V1'));
    const rows = pumpRows(r);
    expect(rows.map((x) => x.id)).toEqual(['noradrenaline', 'propofol', 'onderhoud']);
    for (const x of rows) expect(x.lumen, x.id).toMatch(/lumen/);
    expect(rows.find((x) => x.id === 'noradrenaline')?.lumen).toMatch(/CVC/);
  });
  it('L4: een middel zonder vrij lumen loopt, met de tekst "geen vrij lumen"', () => {
    const r = new ScenarioRunner(sc('V1'));
    r.act({ type: 'infusion_set', drug: 'dobutamine', dose: 5 });
    r.act({ type: 'infusion_set', drug: 'milrinon', dose: 0.3 });
    r.runFor(600);
    const mil = pumpRows(r).find((x) => x.id === 'milrinon');
    expect(mil?.state).toBe('loopt');
    expect(mil?.lumen).toBe(NO_LUMEN_NOTE);
    expect(NO_LUMEN_NOTE).toBe('geen vrij lumen; in het echt eerst een extra toegang (niet gemodelleerd)');
  });
  it('S4: een pomp op stand-by staat er met de bewaarde dosis; een gestopte pomp verdwijnt', () => {
    const r = new ScenarioRunner(sc('V1'));
    r.act(STANDBY);
    r.act({ type: 'infusion_set', drug: 'propofol', dose: 0 });
    r.runFor(60);
    const rows = pumpRows(r);
    const n = rows.find((x) => x.id === 'noradrenaline');
    expect(n?.state).toBe('stand-by');
    expect(n?.dose).toBe(0.06);
    expect(rows.some((x) => x.id === 'propofol')).toBe(false);
    // Hervatten: de pomp loopt weer; daarna stoppen: weg.
    r.act({ type: 'infusion_set', drug: 'noradrenaline', dose: 0.06 });
    r.runFor(60);
    expect(pumpRows(r).find((x) => x.id === 'noradrenaline')?.state).toBe('loopt');
    r.act({ type: 'infusion_set', drug: 'noradrenaline', dose: 0 });
    r.runFor(60);
    expect(pumpRows(r).some((x) => x.id === 'noradrenaline')).toBe(false);
  });
  it('S8: eerlijk label bij stoppen en stand-by', () => {
    expect(LINE_NOTE).toBe('Niet in het model: wat er in de lijn achterblijft; doorspuiten geeft in het echt een bolus');
  });
});

describe('H7: aanwijzingen op verzoek', () => {
  it('H7: standaard uit; uit is er geen knop', () => {
    expect(DEFAULT_SETTINGS.cluesOnRequest).toBe(false);
    const r = new ScenarioRunner(sc('V1'));
    expect(clueButton(DEFAULT_SETTINGS, r)).toBe(null);
    for (const level of ['co-assistent', 'aios', 'specialist'] as const) {
      const q = new ScenarioRunner(sc('V1'), { level });
      expect(clueButton({ ...DEFAULT_SETTINGS, cluesOnRequest: true }, q)).toEqual({ label: 'Aanwijzing', left: sc('V1').clues.length });
    }
  });
});
