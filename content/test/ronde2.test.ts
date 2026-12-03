// Ronde 2, de patiënt aan bed: acceptatiecriteria B1, B2 en B4 (docs/rondeplan.md). B3 (scherm) staat in e2e/run.mjs.
import { describe, expect, it } from 'vitest';
import { dossierView, EXAM_LABEL, EXAM_PARTS, examDuration, examFindings, findBlindTerms, handoverText, handoverView, playScript, publicCard, ScenarioRunner, type ExamPart, type LogEntry, type RunnerAction, type Scenario } from '@dsim/scenario';
import { scoreRun } from '@dsim/scoring';
import { RUN_SCRIPTS, SCENARIOS, scenarioById } from '../index';

const sc = (id: string) => scenarioById(id)!;
type Step = { t: number; action: RunnerAction };

function runUntil(id: string, script: Step[], until: number): ScenarioRunner {
  const r = new ScenarioRunner(sc(id));
  while (r.status === 'running' && r.t < until) {
    for (const s of script) if (Math.abs(s.t - r.t) < r.runlog.dt / 2) r.act(s.action);
    r.step();
  }
  return r;
}
const exam = (r: ScenarioRunner, part: ExamPart) => examFindings(part, r.snap, r.patient, r.mp, { ...r.scenario.findings_hints, lines: { cvc: true, drains: true } }).join(' ');

/**
 * Log entries the learner reads during play. Not checked here, on purpose: answers of colleagues after a call
 * (help that was asked for), lab results (interpretation follows in round 3), monitor alarm labels (a real monitor
 * classifies rhythms too) and hidden entries (shown only after the run).
 */
const PLAY_KINDS: LogEntry['kind'][] = ['gebeurtenis', 'actie', 'bevinding', 'besluit', 'waarschuwing', 'systeem'];

describe('B1: de casus verklapt zichzelf niet', () => {
  it('elk scenario heeft blinde termen', () => {
    for (const s of SCENARIOS) expect(s.blind_terms.length, s.id).toBeGreaterThan(0);
  });
  it('menukaart en overdracht noemen geen blinde term, geen titel en geen leerdoelen', () => {
    const allTerms = SCENARIOS.flatMap((s) => s.blind_terms);
    for (const s of SCENARIOS) {
      const c = publicCard(s);
      // Ronde 17.1 (R4, H5): ook de reden en de vraag van de verpleegkundige, de voorgeschiedenis en het OK-verslag.
      const r = new ScenarioRunner(s);
      const h = handoverView(r);
      const d = dossierView(r);
      const text = [c.heading, c.title, ...c.lines, handoverText(s), h.opening, h.reason, h.question, h.historyLine, ...d.history.map((x) => x.text), ...d.report.map((x) => x.text)].join(' ');
      expect(findBlindTerms(text, allTerms), s.id).toEqual([]);
      expect(text).not.toContain(s.title);
      for (const o of s.learning_objectives) expect(text).not.toContain(o);
    }
  });
  it('meldingen en hints noemen geen blinde term van het eigen scenario', () => {
    for (const s of SCENARIOS) {
      for (const t of s.timeline) expect(findBlindTerms(t.log ?? '', s.blind_terms), `${s.id}.${t.id}`).toEqual([]);
      for (const h of s.hints) expect(findBlindTerms(h.text, s.blind_terms), `${s.id} hint ${h.t_s}`).toEqual([]);
    }
  });
  for (const s of SCENARIOS) {
    it(`${s.id}: wat tijdens het spelen in het logboek komt (goed, schadelijk, niets doen), noemt geen blinde term`, () => {
      const scripts = [...RUN_SCRIPTS.filter((x) => x.scenario === s.id).map((x) => x.actions), []];
      for (const actions of scripts) {
        const r = playScript(s, actions);
        const seen = r.log.filter((l) => PLAY_KINDS.includes(l.kind)).map((l) => l.text).join(' ');
        expect(findBlindTerms(seen, s.blind_terms), s.id).toEqual([]);
      }
    });
  }
  it('na de run staat het volledige verhaal er wel (bijv. het ritme in V8)', () => {
    const r = playScript(sc('V8'), []);
    const arrest = r.log.find((l) => l.ref === 'arrest')!;
    expect(arrest.kind).toBe('scenario');
    expect(arrest.text).toMatch(/Ventrikelfibrilleren/i);
  });
});

describe('B2: lichamelijk onderzoek per onderdeel, dat de toestand volgt', () => {
  it('negen onderdelen; elk kost tijd, auscultatie langer dan voelen of kijken', () => {
    expect(EXAM_PARTS.length).toBe(9);
    const r = new ScenarioRunner(sc('V1'));
    for (const p of EXAM_PARTS) {
      expect(examDuration(p, r.mp)).toBeGreaterThan(0);
      expect(exam(r, p).length).toBeGreaterThan(5);
    }
    expect(examDuration('hart', r.mp)).toBeGreaterThan(examDuration('pols_centraal', r.mp));
  });
  it('een onderdeel geeft pas na de onderzoekstijd een bevinding, in het logboek en als telbare handeling', () => {
    const r = runUntil('V2', [{ t: 40, action: { type: 'exam', part: 'halsvenen' } }], 45);
    expect(r.labs.some((l) => l.part === 'halsvenen')).toBe(false);
    const later = runUntil('V2', [{ t: 40, action: { type: 'exam', part: 'halsvenen' } }], 60);
    expect(later.labs.find((l) => l.part === 'halsvenen')?.sampledAt).toBe(40);
    expect(later.log.some((l) => l.kind === 'bevinding' && l.text.startsWith(EXAM_LABEL.halsvenen))).toBe(true);
  });
  it('V8: zonder output geen pols en geen harttonen; na een paar minuten wijde, lichtstijve pupillen', () => {
    const before = runUntil('V8', [], 20);
    expect(exam(before, 'pols_centraal')).toMatch(/goed voelbaar, regelmatig/);
    const vf = runUntil('V8', [], 60);
    expect(exam(vf, 'pols_centraal')).toMatch(/geen pols voelbaar/);
    expect(exam(vf, 'hart')).toMatch(/Geen harttonen/);
    expect(exam(vf, 'pupillen')).toMatch(/reageren op licht/);
    expect(exam(runUntil('V8', [], 300), 'pupillen')).toMatch(/lichtstijf/);
  });
  it('V5: bij de snelle onregelmatige tachycardie is de pols onregelmatig en telt hij lager dan de monitor', () => {
    const r = runUntil('V5', [], 120);
    const t = exam(r, 'pols_centraal');
    expect(t).toMatch(/onregelmatig/);
    const counted = Number(/telt ca\. (\d+)/.exec(t)?.[1]);
    expect(counted).toBeLessThan(r.snap.hr - 10);
    expect(exam(r, 'hart')).toMatch(/^Onregelmatig/);
  });
  it('V1: bij dalende vulling platte halsvenen en een koudere huid met een tragere refill dan bij de start', () => {
    const start = runUntil('V1', [], 5);
    const late = runUntil('V1', [], 700);
    expect(exam(late, 'halsvenen')).toMatch(/plat/);
    const crt = (x: string) => Number(/refill (?:meer dan )?(\d+) s/.exec(x)?.[1]);
    expect(crt(exam(late, 'huid'))).toBeGreaterThan(crt(exam(start, 'huid')));
    expect(exam(late, 'huid')).toMatch(/koude handen en voeten/);
  });
  it('V2: veel vocht rond het hart geeft gedempte harttonen en stuwing', () => {
    const r = runUntil('V2', [], 900);
    expect(exam(r, 'hart')).toMatch(/gedempte harttonen/);
    expect(exam(r, 'halsvenen')).toMatch(/gestuwd/);
    expect(exam(runUntil('V8', [], 20), 'hart')).toMatch(/goed hoorbaar/);
  });
  it('V6: spontaan ademend met verminderd ademgeruis; K1: onrustig na het uitzuigen; K6: de pols telt wat de monitor zegt', () => {
    const v6 = runUntil('V6', [], 300);
    expect(exam(v6, 'longen')).toMatch(/Ademfrequentie \d+\/min/);
    expect(exam(v6, 'longen')).toMatch(/Verminderd ademgeruis/);
    expect(exam(runUntil('K1', [], 60), 'indruk')).toMatch(/Onrustig/);
    const k6 = runUntil('K6', [], 120);
    const counted = Number(/telt ca\. (\d+)/.exec(exam(k6, 'pols_centraal'))?.[1]);
    expect(Math.abs(counted - k6.snap.hr)).toBeLessThan(3);
  });
  it('onderzoek telt in de score: V2 de halsvenen kort na de melding is "op tijd"', () => {
    const s = scoreRun(sc('V2'), playScript(sc('V2'), [{ t: 40, action: { type: 'exam', part: 'halsvenen' } }]));
    expect(s.expected.find((e) => e.id === 'onderzoek')?.status).toBe('op tijd');
  });
});

describe('B4: geen keuze die de casus voorzegt', () => {
  const lists = (s: Scenario) => {
    const a = s.available_actions;
    return JSON.stringify({ f: a.fluids, i: a.infusions, b: a.boluses, t: a.tests, o: a.o2_devices, p: a.procedures, v: a.ventilation, d: a.decisions.map((d) => [d.id, d.label]) });
  };
  it('elke casus biedt dezelfde middelen, onderzoeken, procedures en besluiten', () => {
    const first = lists(SCENARIOS[0] as Scenario);
    for (const s of SCENARIOS) expect(lists(s), s.id).toBe(first);
  });
  it('lichamelijk onderzoek is niet meer één knop met een vaste tekst', () => {
    for (const s of SCENARIOS) expect(s.available_actions.tests).not.toContain('exam');
  });
  it('geen besluit dat een behandeling voorstelt in de naam van het scenario ("overwegen")', () => {
    for (const s of SCENARIOS) for (const d of s.available_actions.decisions) expect(d.label).not.toMatch(/overwegen/i);
  });
  for (const s of SCENARIOS) {
    it(`${s.id}: elke beschikbare handeling kan zonder fouten worden uitgeprobeerd`, () => {
      const a = s.available_actions;
      const probe = new ScenarioRunner(s);
      const tries: RunnerAction[] = [
        ...a.infusions.map((drug): RunnerAction => ({ type: 'infusion_set', drug, dose: probe.patient.p.drugs[drug].doseHigh })),
        ...a.boluses.map((drug): RunnerAction => ({ type: 'drug_bolus', drug, dose: probe.patient.p.drugs[drug].doseHigh })),
        ...a.fluids.map((fluid): RunnerAction => ({ type: 'fluid_bolus', fluid, volumeMl: 10 * probe.weightKg, durationS: 300 })),
        { type: 'suction' }, { type: 'physio' }, { type: 'reintubate' }, { type: 'drain_strip' }, { type: 'reexploration' }, { type: 'resternotomy' },
        { type: 'pacing_set', mode: 'DDD', rate: 100 }, { type: 'ecmo', flowLpm: 1 }, { type: 'iabp', on: true }, { type: 'cooling', targetC: 35 },
        ...EXAM_PARTS.map((part): RunnerAction => ({ type: 'exam', part })),
        ...a.decisions.map((d): RunnerAction => ({ type: 'decision', what: d.id })),
      ];
      for (const act of tries) {
        const r = new ScenarioRunner(s);
        expect(() => {
          r.act(act);
          for (let i = 0; i < 90 && r.status === 'running'; i++) r.step();
        }, `${s.id} ${JSON.stringify(act)}`).not.toThrow();
        expect(Number.isFinite(r.snap.map) && Number.isFinite(r.snap.cvp), `${s.id} ${JSON.stringify(act)}`).toBe(true);
      }
    });
  }
});
