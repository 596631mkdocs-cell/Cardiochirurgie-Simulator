// Ronde 1, eerlijke beoordeling en terugkoppeling: acceptatiecriteria A1–A8 (docs/rondeplan.md).
// Deze proeven reproduceren de bevindingen uit de externe review van R2 en leggen het gewenste gedrag vast.
import { describe, expect, it } from 'vitest';
import { playScript, ScenarioRunner, type RunnerAction, type Sbar } from '@dsim/scenario';
import { buildDebrief, scoreRun } from '@dsim/scoring';
import { RUN_SCRIPTS, SCENARIOS, scenarioById } from '../index';

const sc = (id: string) => scenarioById(id)!;
type Step = { t: number; action: RunnerAction };
const SBAR: Sbar = { s: 'Patiënt van bed 1, nu MAP 75', b: 'Dag 0 na CABG', a: 'Stabiel, wil overleggen', r: 'Graag advies' };
const X: Sbar = { s: 'x', b: 'x', a: 'x', r: 'x' };

/** Run until t (or the end), with actions at their times. */
function runUntil(id: string, script: Step[], until: number): ScenarioRunner {
  const r = new ScenarioRunner(sc(id));
  while (r.status === 'running' && r.t < until) {
    for (const s of script) if (Math.abs(s.t - r.t) < r.runlog.dt / 2) r.act(s.action);
    r.step();
  }
  return r;
}
const status = (id: string, script: Step[], expectedId: string) => scoreRun(sc(id), playScript(sc(id), script)).expected.find((e) => e.id === expectedId)?.status;
const shock: Step = { t: 45, action: { type: 'defibrillate', joules: 150, sync: false } };

describe('A1: in V8 telt een ritmecontrole alleen na de schok', () => {
  it('ritmecontrole vóór de eerste schok telt niet ("te vroeg")', () => {
    expect(status('V8', [{ t: 0, action: { type: 'rhythm_check' } }, shock], 'ritmecontrole')).toBe('te vroeg');
  });
  it('ritmecontrole kort na de schok is op tijd', () => {
    expect(status('V8', [shock, { t: 50, action: { type: 'rhythm_check' } }], 'ritmecontrole')).toBe('op tijd');
  });
  it('ritmecontrole ruim na het venster is "later uitgevoerd", niet "niet gedaan"', () => {
    expect(status('V8', [shock, { t: 345, action: { type: 'rhythm_check' } }], 'ritmecontrole')).toBe('later uitgevoerd');
  });
});

describe('A2: vensters starten bij een waarneembaar signaal', () => {
  it('V5: een ECG vóór het boezemfibrilleren telt niet; erna wel', () => {
    expect(status('V5', [{ t: 10, action: { type: 'lab_request', test: 'ecg' } }], 'ecg')).toBe('te vroeg');
    expect(status('V5', [{ t: 60, action: { type: 'lab_request', test: 'ecg' } }], 'ecg')).toBe('op tijd');
  });
  it('kwam het anker niet voor, dan is de handeling "n.v.t." en telt ze niet mee', () => {
    const r = playScript(sc('V8'), []);
    const s = scoreRun(sc('V8'), r);
    expect(s.expected.find((e) => e.id === 'ritmecontrole')?.status).toBe('n.v.t.');
    expect(s.expected.find((e) => e.id === 'post_rosc')?.status).toBe('n.v.t.');
    expect(s.subscores.handelingen).toBe(0);
  });
  it('elk venster in de scenario\'s heeft een anker dat bestaat', () => {
    for (const s of SCENARIOS) {
      const known = new Set(['start', 'arrest', 'rosc', 'schok', ...s.timeline.map((t) => t.id), ...s.anchors.map((a) => a.id)]);
      for (const e of s.expected_actions) expect(known.has(e.window.anchor ?? 'start'), `${s.id}.${e.id}`).toBe(true);
    }
  });
});

describe('A3: niets doen is niet veilig', () => {
  it('V8 zonder handelingen: veiligheid onder de 50, met de gemiste kritieke stappen benoemd', () => {
    const r = playScript(sc('V8'), []);
    const s = scoreRun(sc('V8'), r);
    expect(s.subscores.veiligheid).toBeLessThan(50);
    expect(s.criticalMissed.map((e) => e.id).sort()).toEqual(['alarm', 'eerste_schok']);
    expect(s.weightsNote).toMatch(/gemiste of te late kritieke stappen/);
  });
  it('in elk scenario geeft niets doen een lagere veiligheid dan goed spel', () => {
    for (const s of SCENARIOS) {
      const good = RUN_SCRIPTS.find((x) => x.scenario === s.id && x.kind === 'goed')!;
      const none = scoreRun(s, playScript(s, []));
      const ok = scoreRun(s, playScript(s, good.actions));
      expect(none.subscores.veiligheid, s.id).toBeLessThan(ok.subscores.veiligheid);
      expect(s.expected_actions.some((e) => e.critical), `${s.id} heeft een kritieke stap`).toBe(true);
    }
  });
});

describe('A4: de thoraxfoto beschrijft wat er echt in de patiënt zit', () => {
  // The report is made at the moment of the request (it becomes visible after the register delay).
  const cxr = (id: string, script: Step[], until: number) => {
    const r = runUntil(id, [...script, { t: until - 5, action: { type: 'lab_request', test: 'cxr' } }], until);
    return [...r.labs, ...r.labsPending].find((l) => l.test === 'cxr')?.text.join(' ') ?? '';
  };
  it('V6 (geëxtubeerd): geen tube, wel de lijnen, drains, pacedraden en sternumcerclages', () => {
    const t = cxr('V6', [], 400);
    expect(t).toMatch(/Geen endotracheale tube/);
    expect(t).not.toMatch(/Tube, lijnen en drains in goede positie/);
    expect(t).toMatch(/centraal veneuze lijn/);
    expect(t).toMatch(/mediastinale drains/);
    expect(t).toMatch(/epicardiale pacedraden/);
    expect(t).toMatch(/Sternumcerclages/);
  });
  it('V8 (beademd): de tube staat erin, geen pulmonaliskatheter (niet gemonitord)', () => {
    const t = cxr('V8', [], 30);
    expect(t).toMatch(/endotracheale tube met de tip boven de carina/);
    expect(t).not.toMatch(/pulmonaliskatheter/);
  });
  it('K1 (zuigeling met een PA-lijn): een transthoracale lijn, geen volwassen pulmonaliskatheter', () => {
    const t = cxr('K1', [], 30);
    expect(t).toMatch(/transthoracale lijn naar de longslagader/);
  });
});

describe('A5: high flow hangt af van de flow', () => {
  it('V6: 50 L/min geeft meer positieve druk en een andere PaO2 en PaCO2 dan 20 L/min', () => {
    const at = (flowLpm: number) => runUntil('V6', [{ t: 60, action: { type: 'o2_device', device: 'highflow', fio2: 0.5, flowLpm } }], 600).snap;
    const lo = at(20);
    const hi = at(50);
    expect(hi.peep).toBeGreaterThan(lo.peep);
    expect(hi.pao2).toBeGreaterThan(lo.pao2);
    expect(Math.abs(hi.paco2 - lo.paco2)).toBeGreaterThan(0.2);
    // Below the patient's peak inspiratory flow room air is entrained: the alveolar FiO2 is lower than set.
    expect(lo.fio2).toBeLessThan(0.5);
    expect(hi.fio2).toBeGreaterThan(lo.fio2);
  });
});

describe('A6: een collega antwoordt op wat er op dat moment te zien is, en op de kwaliteit van de SBAR', () => {
  const phone = (r: ScenarioRunner, who: string) => r.log.find((l) => l.ref === `telefoon:${who}`);
  const arrival = (r: ScenarioRunner, who: string) => r.log.find((l) => l.ref === `aankomst:${who}`);
  it('V8: wie vóór het VF belt, hoort niets over VF of een schok', () => {
    const r = runUntil('V8', [{ t: 0, action: { type: 'call', who: 'supervisor', sbar: SBAR } }], 30);
    const a = phone(r, 'supervisor');
    expect(a).toBeDefined();
    expect(a!.text).not.toMatch(/VF|schok|output|stilstand/i);
  });
  it('V8: wie tijdens het VF belt, krijgt reanimatieadvies en de collega komt', () => {
    const r = runUntil('V8', [{ t: 60, action: { type: 'call', who: 'supervisor', sbar: { s: 'VF', b: 'CABG', a: 'Stilstand', r: 'Kom' } } }], 300);
    expect(phone(r, 'supervisor')!.text).toMatch(/drie schokken/);
    expect(arrival(r, 'supervisor')).toBeDefined();
  });
  it('de aankomst beschrijft de toestand bij aankomst, niet bij het bellen', () => {
    const r = runUntil('V8', [{ t: 0, action: { type: 'call', who: 'chirurg', sbar: SBAR, come: true } }], 300);
    expect(phone(r, 'chirurg')!.text).not.toMatch(/stilstand|VF/);
    expect(arrival(r, 'chirurg')!.text).toMatch(/circulatiestilstand/);
  });
  it('een SBAR van "x" geeft een wedervraag, geen advies, en niemand komt', () => {
    const r = runUntil('V2', [{ t: 60, action: { type: 'call', who: 'chirurg', sbar: X, come: true } }], 600);
    expect(phone(r, 'chirurg')!.text).toMatch(/Ik mis nog de situatie, achtergrond, beoordeling, vraag/);
    expect(phone(r, 'chirurg')!.text).not.toMatch(/re-exploratie|tamponade/);
    expect(arrival(r, 'chirurg')).toBeUndefined();
    // ...en zo'n oproep telt niet als 'de chirurg inschakelen'.
    expect(scoreRun(sc('V2'), r).expected.find((e) => e.id === 'chirurg')?.status).not.toBe('op tijd');
  });
  it('het antwoord volgt de waarden op de monitor (geen vaste tekst)', () => {
    const early = runUntil('V1', [{ t: 10, action: { type: 'call', who: 'supervisor', sbar: SBAR } }], 60);
    const late = runUntil('V1', [{ t: 400, action: { type: 'call', who: 'supervisor', sbar: SBAR } }], 450);
    expect(phone(early, 'supervisor')!.text).not.toBe(phone(late, 'supervisor')!.text);
    expect(phone(late, 'supervisor')!.text).toMatch(/MAP (van )?\d+/);
  });
});

describe('A7: het reanimatiesein is één handeling, los van overleg', () => {
  it('V8: geen "reanimatieteam" meer in de bellijst; het sein haalt het team en telt als alarm', () => {
    expect(sc('V8').available_actions.calls.map((c) => c.id)).not.toContain('reanimatieteam');
    const r = playScript(sc('V8'), [{ t: 42, action: { type: 'rea_alarm' } }, shock]);
    const team = r.log.find((l) => l.ref === 'aankomst:reanimatieteam');
    expect(team).toBeDefined();
    expect(team!.t).toBeGreaterThan(42);
    expect(scoreRun(sc('V8'), r).expected.find((e) => e.id === 'alarm')?.status).toBe('op tijd');
  });
  it('een overleg met de supervisor is geen reanimatiesein', () => {
    const r = playScript(sc('V8'), [{ t: 42, action: { type: 'call', who: 'supervisor', sbar: SBAR } }, shock]);
    expect(scoreRun(sc('V8'), r).expected.find((e) => e.id === 'alarm')?.status).toBe('niet gedaan');
  });
});

describe('A8: de debrief gaat over dit beloop', () => {
  for (const s of SCENARIOS) {
    it(`${s.id}: leerpunten verschillen tussen goed, schadelijk en niets doen; 2–3 eigen beslismomenten`, () => {
      const pts = (kind: 'goed' | 'schadelijk' | 'geen') => {
        const script = kind === 'geen' ? [] : RUN_SCRIPTS.find((x) => x.scenario === s.id && x.kind === kind)!.actions;
        const r = playScript(s, script);
        return buildDebrief(s, r, scoreRun(s, r));
      };
      const good = pts('goed');
      const bad = pts('schadelijk');
      const none = pts('geen');
      const key = (d: typeof good) => d.personalPoints.join('|');
      expect(key(good)).not.toBe(key(bad));
      expect(key(good)).not.toBe(key(none));
      expect(key(bad)).not.toBe(key(none));
      expect(bad.personalPoints.some((p) => p.startsWith('Schadelijk:'))).toBe(true);
      expect(good.decisionMoments.length).toBeGreaterThanOrEqual(2);
      expect(good.decisionMoments.length).toBeLessThanOrEqual(3);
      for (const m of good.decisionMoments) {
        expect(Number.isFinite(m.t)).toBe(true);
        expect(m.state).toMatch(/frequentie|geen output/);
        expect(m.question.length).toBeGreaterThan(20);
      }
    });
  }
  it('V8: de beslismomenten liggen op de eigen tijden (schok, herstel) en tonen wat de cursist toen deed', () => {
    const good = RUN_SCRIPTS.find((x) => x.scenario === 'V8' && x.kind === 'goed')!;
    const r = playScript(sc('V8'), good.actions);
    const d = buildDebrief(sc('V8'), r, scoreRun(sc('V8'), r));
    const schok = d.decisionMoments.find((m) => m.anchor === 'schok');
    expect(schok?.t).toBe(good.actions.find((a) => a.action.type === 'defibrillate')!.t);
    expect(d.decisionMoments.find((m) => m.anchor === 'vf')!.actions.some((a) => /Reanimatiesein/.test(a.text))).toBe(true);
    const none = playScript(sc('V8'), []);
    expect(buildDebrief(sc('V8'), none, scoreRun(sc('V8'), none)).decisionMoments.map((m) => m.anchor)).toEqual(['vf']);
  });
});
