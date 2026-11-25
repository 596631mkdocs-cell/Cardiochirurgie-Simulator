// Ronde 5b, het MDO als beslismoment: acceptatiecriteria F1–F4 (docs/rondeplan.md). Het MDO-venster, de lijst
// met basis en complex, de niveaus en de debrief staan ook in e2e/run.mjs.
import { describe, expect, it } from 'vitest';
import { findBlindTerms, MDO_LABEL, MDO_OPTIONS, playScript, rationaleCheck, replay, ScenarioRunner, TEAM_ROLES, type MdoOption, type RunnerAction } from '@dsim/scenario';
import { buildDebrief, scoreRun } from '@dsim/scoring';
import { RUN_SCRIPTS, SCENARIOS, scenarioById } from '../index';

const sc = (id: string) => scenarioById(id)!;
const allBlind = [...new Set(SCENARIOS.flatMap((s) => s.blind_terms))];

/** Run until the planned MDO is open (or the limit). */
function toMdo(id: string, before: { t: number; action: RunnerAction }[] = [], limit = 3000): ScenarioRunner {
  const r = new ScenarioRunner(sc(id));
  while (r.status === 'running' && !r.mdoOpen && r.t < limit) {
    for (const s of before) if (Math.abs(s.t - r.t) < r.runlog.dt / 2) r.act(s.action);
    r.step();
  }
  return r;
}
function propose(r: ScenarioRunner, choice: MdoOption, why = 'Mijn onderbouwing: wat ik zie en wat ik al deed.') {
  r.act({ type: 'mdo', choice, why });
  r.step();
  return r.mdos.at(-1)!;
}
const good = (id: string) => RUN_SCRIPTS.find((x) => x.scenario === id && x.kind === 'goed')!.actions;

describe('F1: geen MDO-niveau meer; de moeilijkheid komt van de casus', () => {
  it('drie niveaus in de scenario\'s, en elke casus is basis of complex', () => {
    for (const s of SCENARIOS) {
      expect(s.levels.every((l) => ['co-assistent', 'aios', 'specialist'].includes(l)), s.id).toBe(true);
      expect(['basis', 'complex'], s.id).toContain(s.complexity);
    }
  });
  it('complex is precies een casus met een gepland MDO-moment: V4, V7 en K6', () => {
    for (const s of SCENARIOS) expect(s.complexity === 'complex', s.id).toBe(s.mdo?.moment !== undefined);
    expect(SCENARIOS.filter((s) => s.complexity === 'complex').map((s) => s.id).sort()).toEqual(['K6', 'V4', 'V7']);
  });
});

describe('F2: het MDO als beslismoment in de casus', () => {
  it('in elke casus dezelfde opties, en vraag en opties noemen geen blinde term', () => {
    expect([...MDO_OPTIONS]).toEqual(['geen_ingreep', 'heroperatie', 'iabp', 'ecmo', 'reintubatie', 'pacemaker']);
    for (const o of MDO_OPTIONS) expect(findBlindTerms(MDO_LABEL[o], allBlind), o).toEqual([]);
    for (const s of SCENARIOS) if (s.mdo?.moment) expect(findBlindTerms(s.mdo.moment.question, s.blind_terms), s.id).toEqual([]);
  });
  it('de rollen van een MDO bestaan in het team en staan aan bed zodra het overleg begint', () => {
    for (const s of SCENARIOS.filter((x) => x.mdo?.moment)) {
      for (const role of s.mdo!.moment!.roles) expect(TEAM_ROLES as readonly string[], s.id).toContain(role);
      const r = toMdo(s.id, good(s.id));
      expect(r.mdoOpen, s.id).not.toBeNull();
      for (const role of s.mdo!.moment!.roles) expect(r.present(role), `${s.id} ${role}`).toBe(true);
      expect(r.log.some((l) => l.ref === 'mdo:gepland'), s.id).toBe(true);
    }
  });
  it('het geplande MDO komt op het vaste moment, of eerder als de casus anders gestabiliseerd zou eindigen', () => {
    const v4 = toMdo('V4');
    expect(v4.mdoOpen?.openedAt).toBe(sc('V4').mdo!.moment!.at_s);
    // K6: good pacing stabilises before the planned time: the team meets before the case ends.
    const k6 = toMdo('K6', good('K6'));
    expect(k6.mdoOpen!.openedAt).toBeLessThan(sc('K6').mdo!.moment!.at_s);
    expect(k6.status).toBe('running');
  });
  it('een casus eindigt niet gestabiliseerd zolang het geplande MDO niet gehouden is', () => {
    const k6 = playScript(sc('K6'), good('K6').filter((a) => a.action.type !== 'mdo'), { maxSeconds: 900 });
    expect(k6.status).not.toBe('gestabiliseerd');
    expect(k6.mdos).toHaveLength(1);
    expect(k6.mdos[0]!.t).toBeNull();
  });
  it('geen MDO tijdens een stilstand', () => {
    const r = new ScenarioRunner(sc('V8'));
    r.act({ type: 'mdo_request' });
    while (r.t < 400 && r.status === 'running') {
      r.step();
      if (r.patient.arrest.active) expect(r.mdoOpen).toBeNull();
    }
  });
  it('zelf het team bijeenroepen kan in elke casus; het overleg begint als supervisor en chirurg er zijn', () => {
    for (const s of SCENARIOS) {
      const r = new ScenarioRunner(s);
      r.runFor(60);
      if (r.patient.arrest.active) continue;
      r.act({ type: 'mdo_request' });
      let opened = -1;
      while (r.t < 900 && r.status === 'running' && opened < 0) {
        r.step();
        if (r.mdoOpen?.kind === 'op_verzoek') opened = r.t;
      }
      if (r.patient.arrest.active) continue;
      expect(opened, s.id).toBeGreaterThan(60);
      expect(r.present('supervisor') && r.present('chirurg'), s.id).toBe(true);
    }
  });
  it('een voorstel zonder open MDO verandert niets', () => {
    const r = new ScenarioRunner(sc('V1'));
    r.runFor(30);
    r.act({ type: 'mdo', choice: 'ecmo', why: 'x' });
    r.runFor(5);
    expect(r.mdos).toHaveLength(0);
    expect(r.snap.support.ecmoTarget).toBe(0);
  });
});

describe('F3: het team beslist mee op de toestand van dat moment, en het besluit heeft gevolgen', () => {
  it('V4 met inotropie en een herstellende output: geen ingreep wordt overgenomen, VA-ECMO niet', () => {
    const r1 = toMdo('V4', good('V4').filter((a) => a.action.type !== 'mdo'));
    const a = propose(r1, 'geen_ingreep');
    expect(a.adopted).toBe(true);
    expect(a.decision).toBe('geen_ingreep');
    const r2 = toMdo('V4', good('V4').filter((a) => a.action.type !== 'mdo'));
    const b = propose(r2, 'ecmo');
    expect(b.adopted).toBe(false);
    r2.runFor(5);
    expect(r2.snap.support.ecmoTarget).toBe(0);
  });
  it('V4 zonder inotropie: ondersteuning nog niet; het team zegt waarom, zonder blinde term', () => {
    const r = toMdo('V4');
    const m = propose(r, 'iabp');
    expect(m.adopted).toBe(false);
    expect(m.decision).toBe('geen_ingreep');
    expect(m.text).toMatch(/inotropie/);
    expect(findBlindTerms(m.text, sc('V4').blind_terms)).toEqual([]);
  });
  it('V4 met inotropie en een te lage output: de IABP wordt overgenomen en geplaatst; "geen ingreep" niet', () => {
    // A token dose of an inotrope (it runs, it does little) and a vasopressor raised high: the output stays low.
    const lowOutput: { t: number; action: RunnerAction }[] = [
      { t: 10, action: { type: 'infusion_set', drug: 'adrenaline', dose: 0.01 } },
      { t: 20, action: { type: 'infusion_set', drug: 'noradrenaline', dose: 0.3 } },
    ];
    const r = toMdo('V4', lowOutput);
    expect(r.snap.ci).toBeLessThan(1.8);
    const m = propose(r, 'iabp');
    expect(m.adopted).toBe(true);
    r.runFor(3);
    expect(r.snap.support.iabp).toBe(true);
    const r2 = toMdo('V4', lowOutput);
    const n = propose(r2, 'geen_ingreep');
    expect(n.adopted).toBe(false);
    expect(['iabp', 'ecmo']).toContain(n.decision);
  });
  it('V7: zonder behandeling bij een hoge productie kiest het team voor re-exploratie, en de patiënt gaat naar de OK', () => {
    const r = toMdo('V7');
    expect(r.snap.drainRate).toBeGreaterThanOrEqual(400);
    const m = propose(r, 'geen_ingreep');
    expect(m.adopted).toBe(false);
    expect(m.decision).toBe('heroperatie');
    r.runFor(3);
    expect(r.snap.support.controlAt).not.toBeNull();
  });
  it('V7 na correctie van de stolling en een dalende productie: geen ingreep is verdedigbaar, re-exploratie niet', () => {
    const before = good('V7').filter((a) => a.action.type !== 'mdo');
    const m = propose(toMdo('V7', before), 'geen_ingreep');
    expect(m.adopted).toBe(true);
    const n = propose(toMdo('V7', before), 'heroperatie');
    expect(n.adopted).toBe(false);
    expect(n.decision).toBe('geen_ingreep');
  });
  it('K6 met pacing: tijdelijk pacen en afwachten; een definitieve pacemaker is te vroeg en wordt geen gevolg in de casus', () => {
    const before = good('K6').filter((a) => a.action.type !== 'mdo');
    const m = propose(toMdo('K6', before), 'geen_ingreep');
    expect(m.adopted).toBe(true);
    const n = propose(toMdo('K6', before), 'pacemaker');
    expect(n.adopted).toBe(false);
    expect(n.text).toMatch(/7 tot 10 dagen/);
  });
  it('K6 zonder pacing: geen besluit; eerst pacen', () => {
    const r = toMdo('K6', [{ t: 200, action: { type: 'infusion_set', drug: 'adrenaline', dose: 0.2 } }]);
    expect(r.mdoOpen?.kind).toBe('gepland');
    const m = propose(r, 'geen_ingreep');
    expect(m.adopted).toBe(false);
    expect(m.decision).toBeNull();
    expect(m.text).toMatch(/[Pp]ace/);
  });
  it('een definitieve pacemaker neemt het team nu nergens over: te vroeg na de operatie, en buiten de casus', () => {
    const r = new ScenarioRunner(sc('V1'));
    r.runFor(30);
    r.act({ type: 'mdo_request' });
    while (!r.mdoOpen && r.t < 900) r.step();
    const m = propose(r, 'pacemaker');
    expect(m.adopted).toBe(false);
    expect(m.executed).toBe('');
  });
  it('voorstellen die niet worden overgenomen, noemen in geen enkele casus een blinde term', () => {
    for (const s of SCENARIOS) {
      for (const o of MDO_OPTIONS) {
        const r = new ScenarioRunner(s);
        r.runFor(60);
        if (r.patient.arrest.active) break;
        r.act({ type: 'mdo_request' });
        while (!r.mdoOpen && r.t < 900 && r.status === 'running') r.step();
        if (!r.mdoOpen) continue;
        const m = propose(r, o);
        if (!m.adopted) expect(findBlindTerms(m.text, s.blind_terms), `${s.id} ${o}: ${m.text}`).toEqual([]);
      }
    }
  });
  it('de vaste besluitteksten zijn weg', () => {
    for (const s of SCENARIOS) expect(s.available_actions.decisions, s.id).toEqual([]);
  });
});

describe('F4: de debrief toont elk MDO', () => {
  it('toestand, voorstel, onderbouwing, besluit en reden, afwegingen per optie en de genoemde overwegingen', () => {
    const s = sc('V4');
    const r = playScript(s, good('V4'));
    const d = buildDebrief(s, r, scoreRun(s, r));
    expect(d.mdos).toHaveLength(1);
    const p = d.mdos[0]!;
    expect(p.kind).toBe('gepland');
    expect(p.choice).toBe(MDO_LABEL.geen_ingreep);
    expect(p.why.length).toBeGreaterThan(20);
    expect(p.decision).toBe(MDO_LABEL.geen_ingreep);
    expect(p.adopted).toBe(true);
    expect(p.text.length).toBeGreaterThan(20);
    expect(p.state).toMatch(/MAP \d+/);
    expect(p.options.map((o) => o.label)).toContain(MDO_LABEL.iabp);
    expect(p.panel.length).toBeGreaterThan(2);
    expect(p.checks.some((c) => c.found)).toBe(true);
  });
  it('de goede voorbeeldruns van de complexe casussen halen 100 en stabiliseren', () => {
    for (const id of ['V4', 'V7', 'K6']) {
      const s = sc(id);
      const r = playScript(s, good(id));
      expect(r.status, id).toBe('gestabiliseerd');
      expect(scoreRun(s, r).total, id).toBe(100);
      expect(r.mdos[0]?.adopted, id).toBe(true);
    }
  });
  it('een MDO speelt identiek opnieuw af', () => {
    for (const id of ['V4', 'V7', 'K6']) {
      const s = sc(id);
      const r = playScript(s, good(id));
      expect(replay(s, JSON.parse(JSON.stringify(r.runlog))).identical, id).toBe(true);
    }
  });
  it('de trefwoordcontrole ziet welke overwegingen je noemde', () => {
    const keys = sc('V7').mdo!.keys;
    const c = rationaleCheck(keys, 'De stolling is gecorrigeerd met fibrinogeen; de productie is 160 mL/u.');
    expect(c.find((k) => k.label === 'Stolling')?.found).toBe(true);
    expect(c.find((k) => k.label === 'Chirurgische bron')?.found).toBe(false);
  });
});

describe('Eigen controle ronde 5b: wat bij het nalezen van de antwoorden van het team opviel', () => {
  it('een MDO dat je in een complexe casus zelf eerder bijeenroept, vervangt het geplande: geen tweede overleg', () => {
    const r = new ScenarioRunner(sc('K6'));
    for (const a of good('K6').filter((x) => x.action.type !== 'mdo')) {
      r.runFor(a.t - r.t);
      r.act(a.action);
    }
    r.runFor(300 - r.t);
    r.act({ type: 'mdo_request' });
    while (!r.mdoOpen && r.t < 900) r.step();
    expect(r.mdoOpen?.kind).toBe('op_verzoek');
    for (const role of sc('K6').mdo!.moment!.roles) expect(r.present(role), role).toBe(true);
    expect(r.log.some((l) => l.ref === 'mdo:gepland')).toBe(true);
    propose(r, 'geen_ingreep');
    r.runFor(60);
    expect(r.mdos).toHaveLength(1);
    expect(r.status).toBe('gestabiliseerd');
  });
  it('een re-exploratie die al op de chirurg wacht, telt als aangevraagd', () => {
    const r = new ScenarioRunner(sc('V2'));
    r.runFor(300);
    r.act({ type: 'reexploration' });
    r.act({ type: 'mdo_request' });
    while (!r.mdoOpen && r.t < 900) r.step();
    // The surgeon is there for the meeting: the waiting re-exploration starts now.
    const m = propose(r, 'heroperatie');
    expect(m.text).toMatch(/al aangevraagd/);
    r.runFor(3);
    expect(r.snap.support.controlAt).not.toBeNull();
  });
  it('reïntubatie: bij een lage saturatie zonder opgeschaalde ondersteuning eerst zuurstof en ademondersteuning; bij een zeer lage saturatie wel', () => {
    const r = new ScenarioRunner(sc('V6'));
    r.runFor(300);
    r.act({ type: 'mdo_request' });
    while (!r.mdoOpen && r.t < 900) r.step();
    expect(r.snap.sao2 * 100).toBeLessThan(85);
    const m = propose(r, 'reintubatie');
    expect(m.adopted).toBe(false);
    expect(m.text).toMatch(/high flow of CPAP/);
    expect(r.snap.vent.mode).toBe('spontaneous');
    const late = new ScenarioRunner(sc('V6'));
    late.runFor(900);
    late.act({ type: 'mdo_request' });
    while (!late.mdoOpen && late.t < 1500) late.step();
    const n = propose(late, 'geen_ingreep');
    expect(n.decision).toBe('reintubatie');
  });
  it('de antwoorden van het team herhalen zich niet en beginnen niet met een tweede "akkoord"', () => {
    for (const id of ['V4', 'V7', 'K6', 'V1', 'V6']) {
      for (const o of MDO_OPTIONS) {
        const r = new ScenarioRunner(sc(id));
        r.runFor(240);
        r.act({ type: 'mdo_request' });
        while (!r.mdoOpen && r.t < 900 && r.status === 'running') r.step();
        if (!r.mdoOpen) continue;
        const m = propose(r, o);
        expect(m.text, `${id} ${o}`).not.toMatch(/Akkoord/);
        const parts = m.text.split(/(?<=\.)\s+/);
        expect(new Set(parts).size, `${id} ${o}: ${m.text}`).toBe(parts.length);
      }
    }
  });
  it('een definitieve pacemaker zonder geleidingsprobleem: het team ziet geen reden', () => {
    const r = new ScenarioRunner(sc('V1'));
    r.runFor(60);
    r.act({ type: 'mdo_request' });
    while (!r.mdoOpen && r.t < 900) r.step();
    expect(propose(r, 'pacemaker').text).toMatch(/geen reden voor een definitieve pacemaker/);
  });
});

