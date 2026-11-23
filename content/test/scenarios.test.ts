import { describe, expect, it } from 'vitest';
import { ScenarioSchema, playScript, replay, ScenarioRunner } from '@dsim/scenario';
import { buildDebrief, scoreRun } from '@dsim/scoring';
import { RUN_SCRIPTS, SCENARIOS, scenarioById } from '../index';

describe('scenarioformaat (§7)', () => {
  it('bevat de elf IC-scenario\'s van run 2 en elk scenario valideert met het schema', () => {
    expect(SCENARIOS.map((s) => s.id)).toEqual(['V1', 'V2', 'V3', 'V4', 'V5', 'V6', 'V7', 'V8', 'K1', 'K6', 'K7']);
    for (const s of SCENARIOS) {
      expect(() => ScenarioSchema.parse(s)).not.toThrow();
      expect(s.clinical_review.validation_status).toBe('placeholder');
      expect(s.known_limitations.length).toBeGreaterThan(0);
      expect(s.references).toEqual([]);
    }
  });
  it('weigert een scenario met een fout (ontbrekende eindcondities)', () => {
    const bad = { ...SCENARIOS[0], end_conditions: undefined };
    expect(() => ScenarioSchema.parse(bad)).toThrow();
  });
  it('elk scenario start in een stationaire toestand en gebruikt alleen bekende registerparameters', () => {
    for (const s of SCENARIOS) {
      const r = new ScenarioRunner(s);
      expect(r.patient.warnings).toEqual([]);
      expect(Number.isFinite(r.snap.map)).toBe(true);
    }
  });
});

describe('elk scenario twee keer gespeeld: goed en met een schadelijke actie', () => {
  for (const s of SCENARIOS) {
    const good = RUN_SCRIPTS.find((x) => x.scenario === s.id && x.kind === 'goed');
    const bad = RUN_SCRIPTS.find((x) => x.scenario === s.id && x.kind === 'schadelijk');
    it(`${s.id}: goed spel stabiliseert, alle verwachte kernacties op tijd, geen schade`, () => {
      expect(good).toBeDefined();
      const r = playScript(s, good!.actions);
      const sc = scoreRun(s, r);
      expect(r.status).toBe('gestabiliseerd');
      expect(sc.harmful).toEqual([]);
      const core = s.expected_actions.filter((e) => e.weight >= 2 && (!e.levels || e.levels.includes(r.level))).map((e) => e.id);
      for (const id of core) expect(sc.expected.find((e) => e.id === id)?.status, `${s.id}.${id}`).toBe('op tijd');
      expect(sc.total).toBeGreaterThan(80);
      const d = buildDebrief(s, r, sc);
      expect(d.limitations.length).toBeGreaterThan(0);
      expect(d.events.some((e) => e.kind === 'verwacht')).toBe(true);
    });
    it(`${s.id}: schadelijk spel wordt herkend, scoort lager en verloopt slechter`, () => {
      expect(bad).toBeDefined();
      const r = playScript(s, bad!.actions);
      const sc = scoreRun(s, r);
      const rg = playScript(s, good!.actions);
      const sg = scoreRun(s, rg);
      expect(sc.harmful.length).toBeGreaterThan(0);
      expect(sc.total).toBeLessThan(sg.total);
      expect(sc.subscores.veiligheid).toBeLessThan(100);
      expect(r.status).not.toBe('gestabiliseerd');
      const d = buildDebrief(s, r, sc);
      expect(d.events.some((e) => e.kind === 'schadelijk')).toBe(true);
    });
  }
  it('zonder ingrijpen stabiliseert geen enkel scenario, en op V5 na overlijdt de patiënt', () => {
    for (const s of SCENARIOS) {
      const r = playScript(s, []);
      expect(r.status, s.id).not.toBe('gestabiliseerd');
      // V5: severe low output without death within the time limit (see its known limitations).
      if (s.id !== 'V5') expect(r.status, s.id).toBe('overleden');
    }
  });
  it('elk scenario heeft niveaus, en scenario\'s voor co-assistenten hebben hints', () => {
    for (const s of SCENARIOS) {
      expect(s.levels.length, s.id).toBeGreaterThan(0);
      if (s.levels.includes('co-assistent')) expect(s.hints.length, s.id).toBeGreaterThan(0);
    }
  });
});

describe('replay (§6): zelfde runlog geeft exact dezelfde uitkomst', () => {
  for (const script of RUN_SCRIPTS) {
    it(script.id, () => {
      const s = scenarioById(script.scenario)!;
      const r = playScript(s, script.actions);
      const rep = replay(s, JSON.parse(JSON.stringify(r.runlog)));
      expect(rep.identical).toBe(true);
      expect(rep.runner.trend).toEqual(r.trend);
      expect(rep.runner.labs).toEqual(r.labs);
      expect(rep.runner.status).toBe(r.status);
    });
  }
  it('een ander seed of een gewijzigde actie geeft een andere hash', () => {
    const s = scenarioById('V1')!;
    const r = playScript(s, RUN_SCRIPTS[0]!.actions);
    const log = JSON.parse(JSON.stringify(r.runlog));
    log.actions[0].action.volumeMl = 250;
    expect(replay(s, log).identical).toBe(false);
  });
});
