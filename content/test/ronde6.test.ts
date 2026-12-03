// Round 6: a different patient per run (G1–G3), where each value comes from (G4) and the questionnaire on the
// expected course with its pre-registered model predictions (G5).
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { herkomst } from '@dsim/parameters';
import { playScript, replay, scaleSeverity, ScenarioRunner, severityScales, type RunnerAction, type Scenario } from '@dsim/scenario';
import { buildDebrief, scoreRun } from '@dsim/scoring';
import type { PerturbTarget } from '@dsim/physio-engine';
import { RUN_SCRIPTS, SCENARIOS, scenarioById } from '../index';
import { KALIBRATIE_R6, verschillen, voorspelAlle, type Voorspelling } from '../kalibratie';

/** Fixed patient numbers for the robustness tests. */
const VARIANTS = [1, 98, 195, 292, 389, 486, 583, 680, 777, 874, 971, 1068];
const script = (id: string) => (RUN_SCRIPTS.find((x) => x.id === id) as { actions: { t: number; action: RunnerAction }[] }).actions;
const sc = (id: string) => scenarioById(id) as Scenario;

/**
 * Titration of the main treatment after the example run's last action, as a learner would: more volume, a higher dose,
 * another shock. Only for the cases where a fixed example run cannot cover every patient.
 */
type Titration = { every: number; act: (r: ScenarioRunner) => RunnerAction[]; /** Start (default: the run's last action). */ from?: number };
const TITRATE: Record<string, Titration> = {
  V1: {
    every: 300,
    act: (r) => ((r.snap.map < 65 || r.snap.hr > 100 || r.snap.cvp < 5) && r.snap.cvp < 12 ? [{ type: 'fluid_bolus', fluid: 'kristalloid', volumeMl: 500, durationS: 600 }] : []),
  },
  V3: {
    every: 180,
    act: (r) => (r.snap.map < 65 ? [{ type: 'infusion_set', drug: 'noradrenaline', dose: Math.min(0.5, (r.snap.infusions.noradrenaline ?? 0) + 0.05) }] : []),
  },
  V4: {
    every: 300,
    act: (r) => (r.snap.ci < 2.2 || r.snap.svo2 < 0.55 ? [{ type: 'infusion_set', drug: 'dobutamine', dose: Math.min(15, (r.snap.infusions.dobutamine ?? 0) + 2.5) }] : []),
  },
  // Cardiac arrest after cardiac surgery: shocks, compressions, and after three shocks amiodarone and a resternotomy.
  V8: {
    every: 120,
    from: 85,
    act: (r) => {
      const ai = r.snap.arrestInfo;
      if (!ai.active) return ai.cpr ? [{ type: 'cpr', on: false }] : [];
      const shockable = r.snap.rhythmInfo.kind === 'vf' || (r.snap.rhythmInfo.kind === 'vt' && r.snap.rhythmInfo.pulseless);
      const acts: RunnerAction[] = [{ type: 'rhythm_check' }, ...(shockable ? [{ type: 'defibrillate', joules: 150, sync: false } as RunnerAction] : []), { type: 'cpr', on: true }];
      if (ai.shocks >= 3 && !r.snap.support.chestOpen) acts.push({ type: 'drug_bolus', drug: 'amiodaron', dose: 3.3 }, { type: 'resternotomy' });
      return acts;
    },
  },
};

function playTitrated(s: Scenario, actions: { t: number; action: RunnerAction }[], variant: number): ScenarioRunner {
  const rule = TITRATE[s.id];
  const r = new ScenarioRunner(s, { variant });
  const last = rule?.from ?? actions.reduce((m, a) => Math.max(m, a.t), 0);
  const max = s.end_conditions.time_limit_s + 3600;
  while (r.status === 'running' && r.t < max) {
    for (const a of actions) if (Math.abs(a.t - r.t) < r.runlog.dt / 2) r.act(a.action);
    if (rule && r.t > last && (r.t - last) % rule.every === 0) for (const a of rule.act(r)) r.act(a);
    r.step();
  }
  if (r.status === 'running') r.finish('beëindigd');
  return r;
}

describe('ronde 6 · G1 een andere patiënt per start', () => {
  it('elke casus heeft een variatielijst: het startbeeld, de baroreflex en wat voor het probleem telt', () => {
    for (const s of SCENARIOS) {
      const ids = s.variability.sample.map((x) => x.id);
      expect(ids, s.id).toEqual(expect.arrayContaining(['hemo.hr0', 'hemo.map0', 'baro.gain']));
      expect(ids.length, s.id).toBeGreaterThanOrEqual(5);
      expect(new Set(ids).size, s.id).toBe(ids.length);
      for (const x of s.variability.sample) expect(x.spread, `${s.id} ${x.id}`).toBeGreaterThan(0);
      // Every listed property exists in the register (a runner would throw otherwise).
      expect(() => new ScenarioRunner(s, { variant: 1 }), s.id).not.toThrow();
    }
  });

  it('de ernst van het beloop hoort bij gebeurtenissen met een verstoring die kan schalen', () => {
    for (const s of SCENARIOS) {
      const c = s.variability.course;
      if (!c) continue;
      for (const id of c.events) {
        const ev = s.timeline.find((e) => e.id === id);
        expect(ev, `${s.id} ${id}`).toBeDefined();
        expect(ev?.actions.some((a) => a.type === 'perturb' && severityScales((a as { target: PerturbTarget }).target)), `${s.id} ${id}`).toBe(true);
      }
    }
    // Where a scripted bleeding, vasoplegia, pump failure, atelectasis or crisis drives the course, the course varies.
    for (const id of ['V1', 'V2', 'V3', 'V4', 'V6', 'V7', 'K1']) expect(sc(id).variability.course, id).toBeDefined();
  });

  it('de standaardpatiënt (nummer 0) is de casus zoals beschreven, ook voor de voorbeeldruns', () => {
    for (const s of SCENARIOS) {
      const a = new ScenarioRunner(s);
      const b = new ScenarioRunner(s, { variant: 0 });
      expect(a.variant, s.id).toBe(0);
      expect(a.severity, s.id).toBe(1);
      expect(a.runlog.variant, s.id).toBe(0);
      expect(Object.values(a.params.info).some((i) => i.method === 'gesampled'), s.id).toBe(false);
      expect(b.params.values, s.id).toEqual(a.params.values);
      const good = playScript(s, script(`${s.id}-goed`));
      const good0 = playScript(s, script(`${s.id}-goed`), { variant: 0 });
      expect(good0.runlog.outcome_hash, s.id).toBe(good.runlog.outcome_hash);
    }
  });

  it('hetzelfde nummer geeft dezelfde patiënt, een ander nummer een andere; een replay speelt dezelfde patiënt', () => {
    const s = sc('V2');
    const a = new ScenarioRunner(s, { variant: 4821 });
    const b = new ScenarioRunner(s, { variant: 4821 });
    const c = new ScenarioRunner(s, { variant: 4822 });
    expect(b.params.values).toEqual(a.params.values);
    expect(b.severity).toBe(a.severity);
    expect(c.params.values).not.toEqual(a.params.values);
    const r = playScript(s, script('V2-goed'), { variant: 4821 });
    expect(r.runlog.variant).toBe(4821);
    const again = replay(s, JSON.parse(JSON.stringify(r.runlog)));
    expect(again.identical).toBe(true);
    expect(again.runner.variant).toBe(4821);
  });

  it('een runlog zonder patiëntnummer (vóór ronde 6) speelt de standaardpatiënt', () => {
    const s = sc('V1');
    const r = playScript(s, script('V1-goed'));
    const old = { ...JSON.parse(JSON.stringify(r.runlog)) };
    delete old.variant;
    const again = replay(s, old);
    expect(again.identical).toBe(true);
    expect(again.runner.variant).toBe(0);
  });

  it('getrokken waarden liggen rond de waarde van de casus, ook als die buiten het populatiebereik ligt', () => {
    for (const s of SCENARIOS) {
      const std = new ScenarioRunner(s);
      for (const v of VARIANTS) {
        const r = new ScenarioRunner(s, { variant: v });
        for (const x of s.variability.sample) {
          const i = r.params.info[x.id];
          expect(i?.method, `${s.id} v${v} ${x.id}`).toBe('gesampled');
          expect(i?.typical, `${s.id} v${v} ${x.id}`).toBeCloseTo(std.params.values[x.id] as number, 9);
          expect(i?.value, `${s.id} v${v} ${x.id}`).toBeGreaterThanOrEqual(i?.sample_low as number);
          expect(i?.value, `${s.id} v${v} ${x.id}`).toBeLessThanOrEqual(i?.sample_high as number);
        }
        if (s.variability.course) expect(Math.abs(r.severity - 1), `${s.id} v${v}`).toBeLessThanOrEqual(s.variability.course.spread + 1e-12);
      }
    }
    // K1: the case's reactive pulmonary vasculature (2.0, at the top of the infant range) stays reactive.
    const k1 = VARIANTS.map((v) => new ScenarioRunner(sc('K1'), { variant: v }).params.values['pvr.stress_gain'] as number);
    expect(Math.min(...k1)).toBeGreaterThan(1.3);
    expect(Math.max(...k1)).toBeGreaterThan(2.0);
  });

  it('de ernst schaalt snelheden lineair en vermenigvuldigers op hun logschaal; temperatuur en draindoorgankelijkheid blijven', () => {
    expect(scaleSeverity('bleed_ml_h', 400, 1.2)).toBeCloseTo(480, 9);
    expect(scaleSeverity('svr_mult', 0.42, 1.2)).toBeCloseTo(Math.pow(0.42, 1.2), 12);
    expect(scaleSeverity('pvr_mult', 3, 0.9)).toBeCloseTo(Math.pow(3, 0.9), 12);
    expect(scaleSeverity('svr_mult', 0.16, 1.2)).toBeGreaterThan(0);
    expect(scaleSeverity('temperature', 36.9, 1.2)).toBe(36.9);
    expect(scaleSeverity('drain_patency', 0.03, 1.5)).toBe(0.03);
    expect(scaleSeverity('shunt_atel', 0.9, 1.2)).toBeLessThan(1);
    // In the run: the bleeding into the pericardium of V2 follows this patient's severity.
    const v = VARIANTS.find((x) => new ScenarioRunner(sc('V2'), { variant: x }).severity > 1.05) as number;
    const r = new ScenarioRunner(sc('V2'), { variant: v });
    while (r.t < 5) r.step();
    expect(r.patient.pert.bleed_ml_h.to).toBeCloseTo(400 * r.severity, 6);
  });
});

/** Long tests yield between runs, so that the test worker keeps answering. */
const tick = () => new Promise((r) => setTimeout(r, 0));

describe('ronde 6 · G2 robuust over patiënten', () => {
  for (const s of SCENARIOS) {
    it(`${s.id}: niets doen stabiliseert niemand; goed spel overleeft, scoort hoger dan niets doen en schadelijk spel; met bijsturen stabiliseert elke patiënt`, async () => {
      const notStable: number[] = [];
      for (const v of VARIANTS) {
        await tick();
        const none = playScript(s, [], { variant: v });
        const good = playScript(s, script(`${s.id}-goed`), { variant: v });
        const harm = playScript(s, script(`${s.id}-schadelijk`), { variant: v });
        expect(none.status, `${s.id} v${v} zonder behandeling`).not.toBe('gestabiliseerd');
        const sNone = scoreRun(s, none).total;
        const sGood = scoreRun(s, good).total;
        const sHarm = scoreRun(s, harm).total;
        expect(sGood, `${s.id} v${v} goed tegen niets doen`).toBeGreaterThan(sNone);
        expect(sGood, `${s.id} v${v} goed tegen schadelijk`).toBeGreaterThan(sHarm);
        if (s.id !== 'V8') expect(good.status, `${s.id} v${v} goed`).not.toBe('overleden');
        const titrated = TITRATE[s.id] ? playTitrated(s, script(`${s.id}-goed`), v) : good;
        if (titrated.status !== 'gestabiliseerd') notStable.push(v);
      }
      expect(notStable, `${s.id}: niet gestabiliseerd met bijsturen`).toEqual([]);
    });
  }

  it('de patiënten verschillen echt: het beloop zonder behandeling of met goed spel verschilt merkbaar', async () => {
    for (const s of SCENARIOS) {
      let maxDiff = 0;
      for (const actions of [[], script(`${s.id}-goed`)]) {
        const std = playScript(s, actions);
        const at = new Map(std.trend.map((p) => [p.t, p.map]));
        for (const v of VARIANTS.slice(0, 6)) {
          await tick();
          for (const p of playScript(s, actions, { variant: v }).trend) {
            const q = at.get(p.t);
            if (q !== undefined) maxDiff = Math.max(maxDiff, Math.abs(p.map - q));
          }
        }
      }
      expect(maxDiff, s.id).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('ronde 6 · G4 herkomst per parameter', () => {
  it('gemeten, geschat of onbekend, voor elke parameter van elke casus', () => {
    for (const s of SCENARIOS) {
      const r = new ScenarioRunner(s, { variant: 7 });
      for (const i of Object.values(r.params.info)) {
        const h = herkomst(i);
        expect(['gemeten', 'geschat', 'onbekend'], `${s.id} ${i.id}`).toContain(h);
        if (h === 'onbekend') expect(i.method).toBe('gesampled');
        if (h === 'gemeten') expect(i.measurable).toBe(true);
      }
    }
    const v4 = new ScenarioRunner(sc('V4'), { variant: 7 }).params.info;
    expect(herkomst(v4['hemo.map0']!)).toBe('gemeten');
    expect(herkomst(v4['hemo.cvp0']!)).toBe('gemeten');
    expect(herkomst(v4['hemo.beta_lv']!)).toBe('geschat');
    expect(herkomst(v4['hemo.k_rv']!)).toBe('geschat');
    expect(herkomst(v4['drug.dobutamine.contractility.ec50']!)).toBe('onbekend');
  });

  it('elke getrokken eigenschap heeft een korte naam en, als je hem aan bed niet meet, wat lager of hoger betekende', () => {
    for (const s of SCENARIOS) {
      const r = new ScenarioRunner(s, { variant: 7 });
      for (const x of s.variability.sample) {
        const i = r.params.info[x.id];
        expect(i?.label, `${s.id} ${x.id}`).toBeTruthy();
        expect(i?.label, `${s.id} ${x.id}`).not.toMatch(/[σ=]/);
        if (!i?.measurable) expect(i?.meaning, `${s.id} ${x.id}`).toBeDefined();
      }
    }
  });

  it('de debrief zegt welke patiënt je had: getrokken eigenschap tegen typisch en de ernst van het beloop', () => {
    const s = sc('V3');
    const r = playScript(s, script('V3-goed'), { variant: 98 });
    const d = buildDebrief(s, r, scoreRun(s, r));
    expect(d.patient.variant).toBe(98);
    expect(d.patient.severity).toBeCloseTo(r.severity, 12);
    expect(d.patient.severityLabel).toBe(s.variability.course?.label);
    expect(d.patient.text).toMatch(/^Patiënt nr\. 98\./);
    const ids = d.patient.properties.map((p) => p.id);
    expect(ids).toEqual(expect.arrayContaining(['baro.gain', 'drug.noradrenaline.svr.ec50']));
    expect(ids).not.toContain('hemo.map0');
    for (const p of d.patient.properties) {
      expect(p.value).toBe(r.params.values[p.id]);
      expect(p.typical).toBeCloseTo(r.params.info[p.id]?.typical as number, 12);
      expect(['lager', 'hoger', 'typisch']).toContain(p.direction);
    }
    const std = playScript(s, script('V3-goed'));
    const d0 = buildDebrief(s, std, scoreRun(s, std));
    expect(d0.patient.variant).toBe(0);
    expect(d0.patient.properties).toEqual([]);
  });
});

describe('ronde 6 · G5 vragenlijst verwacht beloop, vooraf vastgelegd', () => {
  const read = (p: string) => readFileSync(new URL(p, import.meta.url));
  const sha = (p: string) => createHash('sha256').update(read(p)).digest('hex');
  const prereg = read('../../docs/kalibratie/R6-vooraf-vastgelegd.md').toString();

  it('24 vragen in twee delen, met de vooraf vastgelegde verdeling over kalibratie en toets', () => {
    const q = KALIBRATIE_R6.vragen;
    expect(q.map((x) => x.id)).toEqual([...Array.from({ length: 12 }, (_, i) => `A${i + 1}`), ...Array.from({ length: 12 }, (_, i) => `B${i + 1}`)]);
    expect(q.filter((x) => x.split === 'toets').map((x) => x.id)).toEqual(['A2', 'A6', 'A7', 'A11', 'B5', 'B10', 'B11']);
    for (const x of q) {
      expect(['kalibratie', 'toets']).toContain(x.split);
      expect(x.informeert.length, x.id).toBeGreaterThan(0);
      if (x.tijden) expect(['hoogste', 'procent', 'waarde'], x.id).toContain(x.model.meting.soort);
      expect(prereg, x.id).toContain(`| ${x.id} | ${x.split} |`);
    }
  });

  // Round 6b-A.2 (N6): passive rewarming in V7 changed the model before anyone answered, so the prediction was
  // registered again (v2). The first registration stays, unchanged and marked as replaced.
  const OLD = '../../docs/kalibratie/R6-modelvoorspelling.json';
  const NEW = '../../docs/kalibratie/R6-modelvoorspelling-v2.json';
  const OLD_SHA = 'c26533fc6908f83782d8ce9ff652bed72502465094e81b4c7cbf4029b5394c27';
  type Stored = { vastgelegd_op: string; engine: string; scenarioversies: Record<string, string>; vervangt?: string; reden?: string; voorspellingen: { id: string }[] };
  const load = (p: string) => JSON.parse(read(p).toString()) as Stored;

  it('vingerafdrukken van vragenlijst en modelvoorspelling zijn die van de vastlegging', () => {
    expect(prereg).toContain(sha('../kalibratie/R6-vragen.json'));
    expect(prereg).toContain(sha(NEW));
    // The first registration is unchanged, still listed, and marked as replaced on the same table row.
    expect(sha(OLD)).toBe(OLD_SHA);
    const oldRow = prereg.split('\n').find((l) => l.includes(OLD_SHA)) ?? '';
    expect(oldRow).toMatch(/vervangen/i);
    // Round 6b-A.4 (choice 2b): v2 is replaced in turn by v3, for the questionnaire R6-2 (content/test/r6bA4-vragenlijst.test.ts).
    expect(prereg.split('\n').find((l) => l.includes(sha(NEW))) ?? '').toMatch(/vervangen/i);
  });

  it('de nieuwe vastlegging zegt wat ze vervangt en waarom; alleen de nabloedingsvragen (V7) verschillen', () => {
    const o = load(OLD);
    const n = load(NEW);
    expect(n.vervangt).toBe('R6-modelvoorspelling.json');
    expect(n.reden).toMatch(/opwarm/);
    expect(n.vastgelegd_op > o.vastgelegd_op).toBe(true);
    expect(n.scenarioversies.V2).toBe(scenarioById('V2')?.version);
    expect(n.scenarioversies.V7).toBe(scenarioById('V7')?.version);
    expect(n.scenarioversies.V7).not.toBe(o.scenarioversies.V7);
    const byId = (x: Stored) => Object.fromEntries(x.voorspellingen.map((v) => [v.id, v]));
    const ob = byId(o);
    const nb = byId(n);
    for (const q of KALIBRATIE_R6.vragen) {
      if (q.model.casus === 'V2') expect(nb[q.id], q.id).toEqual(ob[q.id]);
    }
    expect(KALIBRATIE_R6.vragen.filter((q) => q.model.casus === 'V7').some((q) => JSON.stringify(nb[q.id]) !== JSON.stringify(ob[q.id]))).toBe(true);
  });

  it('de verschillentabel in de vastlegging is uit de bestanden gegenereerd: elke gewijzigde vraag, met haar doel (review R6b-A.2, B6)', () => {
    const changed = verschillen(load(OLD).voorspellingen as Voorspelling[], load(NEW).voorspellingen as Voorspelling[]);
    // Only the section of v2 (round 6b-A.4 added the section of v3 after it).
    const section = prereg.slice(prereg.indexOf('## Opnieuw vastgelegd op 28 november'), prereg.indexOf('## Opnieuw vastgelegd op 1 december'));
    const rows = section.split('\n').filter((l) => /^\| [AB]\d+ \| (kalibratie|toets) \|/.test(l));
    expect(rows.map((l) => l.split('|')[1]?.trim())).toEqual(changed.map((c) => c.id));
    for (const c of changed) expect(rows.find((l) => l.startsWith(`| ${c.id} |`)), c.id).toContain(`| ${c.split} |`);
    expect(changed.map((c) => c.id)).toContain('B5');
  });

  it('elke vraag heeft een berekenbare tegenhanger in het model, en die is nog dezelfde als bij de vastlegging', () => {
    const now = voorspelAlle();
    for (const v of now) expect(Number.isFinite(v.waarde), v.id).toBe(true);
    // The predictions are reproducible against the registration in force (v2, until the calibration of 6b-B).
    expect(JSON.parse(JSON.stringify(now))).toEqual(load(NEW).voorspellingen);
  });
});
