// Review R6b-A.3 (issue #34), scenario side.
// B1 the generated debrief fits the course of the learner's own patient, untreated and after fentanyl;
// B4 V6 says under which condition oxygen takes the hypoxic drive away, and both oxygen steps show that condition.
import { describe, expect, it } from 'vitest';
import { buildDebrief, scoreRun } from '@dsim/scoring';
import type { ScenarioRunner } from '@dsim/scenario';
import { scenarioById } from '../index';
import { playBaselineRun } from './r6bA1-runs';

const V6 = scenarioById('V6') as NonNullable<ReturnType<typeof scenarioById>>;
const yieldToWorker = () => new Promise((r) => setTimeout(r, 0));

/** Respiratory rate and PaCO2 at 600 s and the highest PaCO2 while breathing, for one played V6 run. */
function course(play: 'geen' | 'V6-schadelijk') {
  let rr600 = Number.NaN, paco2At600 = Number.NaN, paco2Max = 0, ref = Number.NaN;
  const r = playBaselineRun({ scenario: 'V6', variant: 0, play }, (x) => {
    ref = x.patient.k.paco2Ref;
    if (Math.abs(x.t - 600) < 1e-9) { rr600 = x.snap.rr; paco2At600 = x.snap.paco2; }
    if (x.snap.rr > 1) paco2Max = Math.max(paco2Max, x.snap.paco2);
  });
  return { r, rr600, paco2At600, paco2Max, ref };
}
const debriefOf = (r: ScenarioRunner) => buildDebrief(V6, r, scoreRun(V6, r));
const allText = (d: ReturnType<typeof debriefOf>) => [d.summary, ...d.events.map((e) => `${e.title} ${e.text}`)].join(' ');

describe('review R6b-A.3 B1 · de debrief past bij het beloop van de eigen patiënt', () => {
  it('onbehandeld: normale PaCO2 en tachypneu, en de samenvatting zegt dat dit het beloop zonder behandeling is', async () => {
    await yieldToWorker();
    const c = course('geen');
    expect(c.rr600, 'tachypneu op 600 s').toBeGreaterThan(30);
    expect(Math.abs(c.paco2At600 - c.ref), 'normale PaCO2 op 600 s').toBeLessThan(3);
    const d = debriefOf(c.r);
    expect(d.summary).toMatch(/[Zz]onder behandeling/);
    expect(d.summary).toMatch(/PaCO2 blijft daarbij eerst normaal/);
    expect(d.events.some((e) => e.kind === 'schadelijk'), 'geen schadelijke handeling').toBe(false);
  });

  it('na fentanyl: trage ademhaling en een stijgende PaCO2, en geen tekst in de debrief zegt dat een hoge PaCO2 niet past', async () => {
    await yieldToWorker();
    const c = course('V6-schadelijk');
    const none = course('geen');
    expect(c.rr600, 'trage ademhaling op 600 s').toBeLessThan(20);
    expect(c.paco2Max, 'PaCO2 hoger dan zonder handelingen').toBeGreaterThan(none.paco2Max + 5);
    const d = debriefOf(c.r);
    const text = allText(d);
    // The summary explains the opioid path itself, and the harmful action says the PaCO2 rises.
    expect(d.summary).toMatch(/opioïd of sedativum/);
    expect(d.summary).toMatch(/stijgt de PaCO2/);
    expect(d.events.find((e) => e.kind === 'schadelijk')?.text).toMatch(/PaCO2 stijgt/);
    // No sentence anywhere that contradicts the high PaCO2 of this patient.
    expect(text).not.toMatch(/hoge PaCO2 past niet/);
  });
});

describe('review R6b-A.3 B4 · zuurstof neemt de prikkel alleen weg als de PaO2 boven de drempel komt', () => {
  it('de casus noemt die voorwaarde en belooft niet zonder meer dat de snelle ademhaling met zuurstof verdwijnt', () => {
    const text = (V6.known_limitations ?? []).join(' ');
    expect(text).not.toMatch(/met zuurstof verdwijnt ze/);
    expect(text).toMatch(/Brengt extra zuurstof de PaO2 boven de drempel, dan verdwijnt de extra ademprikkel door hypoxemie/);
    expect(text).toMatch(/[Bb]lijft de PaO2 eronder, dan blijft de ademhaling snel/);
  });

  it('neusbril 4 L/min op 420 s: PaO2 onder de drempel en snel; high flow 60 L/min met FiO2 1: erboven en rustig', async () => {
    await yieldToWorker();
    const at600 = (action: Record<string, unknown>) => {
      let pao2 = Number.NaN, rr = Number.NaN, thr = Number.NaN, rrHigh = Number.NaN;
      playBaselineRun({ scenario: 'V6', variant: 0, play: 'geen' }, (x) => {
        if (Math.abs(x.t - 420) < 1e-9) x.act(action as Parameters<ScenarioRunner['act']>[0]);
        if (Math.abs(x.t - 600) < 1e-9) { pao2 = x.snap.pao2; rr = x.snap.rr; thr = x.patient.p.spont.hypoxicThreshold; rrHigh = x.mp.alarm.rrHigh; }
      });
      return { pao2, rr, thr, rrHigh };
    };
    const nasal = at600({ type: 'o2_device', device: 'neusbril', flowLpm: 4 });
    const hf = at600({ type: 'o2_device', device: 'highflow', flowLpm: 60, fio2: 1 });
    expect(nasal.pao2, 'neusbril: onder de drempel').toBeLessThan(nasal.thr);
    expect(nasal.rr, 'neusbril: nog boven de alarmgrens').toBeGreaterThan(nasal.rrHigh);
    expect(hf.pao2, 'high flow: boven de drempel').toBeGreaterThan(hf.thr);
    expect(hf.rr, 'high flow: onder de alarmgrens').toBeLessThan(hf.rrHigh);
  });
});
