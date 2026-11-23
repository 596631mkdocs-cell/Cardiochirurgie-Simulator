import { describe, expect, it } from 'vitest';
import { POPULATIONS, defaultRegister, profileDefaults, resolveParameters } from '@dsim/parameters';
import { staticRelations, step, type PatientState, type EngineAction } from '../src';
import { makePatient, run, snap } from './helpers';
import { REF_CASES, REF_KEYS, runRefCase } from './reference-set';
import reference from './reference/l1-reference.json';

const perturb = (target: Extract<EngineAction, { type: 'perturb' }>['target'], value: number, rampS = 0): EngineAction => ({
  type: 'perturb', target, value, rampS,
});
const steady = (s: PatientState, seconds = 600) => snap(run(s, seconds));

describe('L0 statische relaties', () => {
  it('MAP = CO·SVR + CVP en CO = HR·SV', () => {
    const r = staticRelations({ hr: 80, svMl: 70, svrWu: 14, cvp: 6 });
    expect(r.co).toBeCloseTo(5.6, 12);
    expect(r.map).toBeCloseTo(5.6 * 14 + 6, 12);
  });
});

describe('L1 profielen van neonaat tot volwassene', () => {
  const reg = defaultRegister();
  for (const pop of POPULATIONS) {
    it(`${pop}: uitgangstoestand gelijk aan het register en stationair`, () => {
      const d = profileDefaults(reg, pop);
      const r = resolveParameters(reg, { population: pop, ageYears: d.ageYears, weightKg: d.weightKg });
      const p0 = makePatient({ population: pop });
      const s0 = snap(p0);
      expect(s0.hr).toBeCloseTo(r.values['hemo.hr0'] as number, 6);
      expect(s0.map).toBeCloseTo(r.values['hemo.map0'] as number, 6);
      expect(s0.cvp).toBeCloseTo(r.values['hemo.cvp0'] as number, 6);
      expect(s0.ci).toBeCloseTo(r.values['hemo.ci0'] as number, 6);
      const s1 = steady(p0);
      for (const k of ['hr', 'map', 'cvp', 'co'] as const) expect(Math.abs(s1[k] - s0[k])).toBeLessThan(1e-6);
    });
  }
});

describe('L1 invarianten (§8.7 punt 1)', () => {
  const scenarios: [string, { t: number; a: EngineAction }[]][] = [
    ['volumeverlies', [{ t: 0, a: perturb('volume_loss_ml_min', 80) }, { t: 600, a: perturb('volume_loss_ml_min', 0) }]],
    ['vocht en noradrenaline', [{ t: 0, a: { type: 'fluid_bolus', fluid: 'kristalloid', volumeMl: 1000, durationS: 600 } }, { t: 60, a: { type: 'infusion_set', drug: 'noradrenaline', dose: 0.2 } }]],
    ['contractiliteit omlaag', [{ t: 0, a: perturb('contractility_mult', 0.4, 60) }]],
  ];
  for (const [name, actions] of scenarios) {
    it(`${name}: druk-flowrelaties, snijpunt en volumes kloppen op elke stap`, () => {
      let s = makePatient();
      for (let i = 0; i < 900; i++) {
        const due = actions.filter((x) => x.t === s.t).map((x) => x.a);
        s = step(s, 1, due);
        const o = s.out;
        expect(o.map).toBeCloseTo(o.co * o.svr + o.cvp, 9);
        expect(o.co).toBeCloseTo((o.hr * o.sv) / 1000, 9);
        // Guyton intersection: venous return equals cardiac output.
        expect((o.msfp - o.cvp) / s.k.rvrSys).toBeCloseTo(o.co, 6);
        expect(o.co).toBeGreaterThanOrEqual(0);
        expect(o.vs).toBeGreaterThan(0);
        expect(o.vu).toBeGreaterThan(0);
        expect(o.cvp).toBeGreaterThanOrEqual(o.pit - 1e-9);
        expect(o.cvp).toBeLessThanOrEqual(o.msfp + 1e-9);
      }
    });
  }

  it('volumebehoud: volume = start + boluses − herverdeling − verliezen', () => {
    let s = makePatient({ initial: { drainMlH: 120, maintenanceMlH: 80 } });
    s = run(s, 1800, [
      { t: 0, a: { type: 'fluid_bolus', fluid: 'kristalloid', volumeMl: 500, durationS: 300 } },
      { t: 100, a: { type: 'fluid_bolus', fluid: 'colloid', volumeMl: 250, durationS: 300 } },
      { t: 200, a: { type: 'drug_bolus', drug: 'furosemide', dose: 0.5 } },
      { t: 300, a: perturb('volume_loss_ml_min', 20) },
    ]);
    const c = s.cum;
    const expected = s.k.bv0 + (c.fluidIn - c.maintenance) - c.redistributed - c.drain - c.scriptedLoss - c.extraUrine;
    expect(s.vTotal).toBeCloseTo(expected, 6);
    expect(c.extraUrine).toBeGreaterThan(0);
  });
});

describe('L1 monotoniciteit met reflex uit (§8.7 punt 2)', () => {
  const open = () => makePatient({ reflex: false });
  it('SVR omhoog geeft MAP omhoog en CO omlaag', () => {
    const b = steady(open());
    const a = snap(run(open(), 300, [{ t: 0, a: perturb('svr_mult', 1.4) }]));
    expect(a.map).toBeGreaterThan(b.map);
    expect(a.co).toBeLessThan(b.co);
    expect(a.hr).toBeCloseTo(b.hr, 9);
  });
  it('vocht geeft CVD en CO omhoog, met afnemende winst (plateau)', () => {
    let s = open();
    const cos: number[] = [snap(s).co];
    const cvps: number[] = [snap(s).cvp];
    for (let i = 0; i < 6; i++) {
      s = run(s, 1, [{ t: 0, a: { type: 'perturb', target: 'vu_shift_ml', value: -(i + 1) * 400, rampS: 0 } }]);
      s = run(s, 60);
      cos.push(snap(s).co);
      cvps.push(snap(s).cvp);
    }
    for (let i = 1; i < cos.length; i++) {
      expect(cos[i] as number).toBeGreaterThan(cos[i - 1] as number);
      expect(cvps[i] as number).toBeGreaterThan(cvps[i - 1] as number);
    }
    const gains = cos.slice(1).map((c, i) => c - (cos[i] as number));
    expect(gains[gains.length - 1] as number).toBeLessThan((gains[0] as number) * 0.6);
  });
  it('contractiliteit omhoog geeft CO omhoog en CVD omlaag', () => {
    const b = steady(open());
    const a = snap(run(open(), 300, [{ t: 0, a: perturb('contractility_mult', 1.3) }]));
    expect(a.co).toBeGreaterThan(b.co);
    expect(a.cvp).toBeLessThan(b.cvp);
  });
  it('bij neonaten hangt de CO sterker af van de hartfrequentie dan bij volwassenen', () => {
    const rel = (pop: 'neonaat' | 'volwassene') => {
      const b = steady(makePatient({ population: pop, reflex: false }));
      const a = snap(run(makePatient({ population: pop, reflex: false }), 300, [{ t: 0, a: perturb('hr_mult', 0.8) }]));
      return a.co / b.co;
    };
    const neo = rel('neonaat');
    const adult = rel('volwassene');
    expect(neo).toBeLessThan(adult - 0.02);
  });
});

describe('L1 baroreflex (§8.4, §8.7 punt 3)', () => {
  const lossRun = (reflex: boolean, fraction: number, extra?: Parameters<typeof makePatient>[0]) => {
    const p0 = makePatient({ reflex, ...extra });
    return snap(run(p0, 900, [
      { t: 0, a: perturb('volume_loss_ml_min', (fraction * p0.k.bv0) / 10) },
      { t: 600, a: perturb('volume_loss_ml_min', 0) },
    ]));
  };
  it('bij volumeverlies stijgen HR en SVR en daalt de MAP minder dan zonder reflex', () => {
    const base = steady(makePatient());
    const on = lossRun(true, 0.15);
    const off = lossRun(false, 0.15);
    expect(on.hr).toBeGreaterThan(base.hr * 1.1);
    expect(on.svr).toBeGreaterThan(base.svr * 1.1);
    expect(off.hr).toBeCloseTo(base.hr, 6);
    expect(base.map - on.map).toBeLessThan((base.map - off.map) * 0.5);
  });
  it('de compensatie is begrensd: bij groot verlies daalt de MAP toch fors', () => {
    const base = steady(makePatient());
    const severe = lossRun(true, 0.35);
    const p = makePatient().p;
    expect(severe.hr).toBeLessThanOrEqual(base.hr * (1 + p.baro.aHr) + 1e-6);
    expect(severe.map).toBeLessThan(base.map * 0.65);
  });
  it('sedatie verkleint de reflexrespons', () => {
    const plain = lossRun(true, 0.15);
    const sedated = lossRun(true, 0.15, { initial: { infusions: { propofol: 3 } } });
    const b0 = steady(makePatient());
    const b1 = steady(makePatient({ initial: { infusions: { propofol: 3 } } }));
    expect(sedated.hr / b1.hr).toBeLessThan(plain.hr / b0.hr);
  });
  it('de reflex reageert binnen seconden (HR-tijdconstante)', () => {
    let s = makePatient();
    s = run(s, 1, [{ t: 0, a: perturb('vu_shift_ml', 600, 0) }]);
    const hr0 = snap(makePatient()).hr;
    const after20 = snap(run(s, 20)).hr;
    expect(after20).toBeGreaterThan(hr0 + 3);
  });
});

describe('L1 interventies (§8.5)', () => {
  it('vochtbolus: CVD, CO en MAP omhoog; effect neemt daarna af door herverdeling', () => {
    const p0 = makePatient({ reflex: false });
    const b = snap(p0);
    const mid = run(p0, 600, [{ t: 0, a: { type: 'fluid_bolus', fluid: 'kristalloid', volumeMl: 500, durationS: 600 } }]);
    const late = run(mid, 3600);
    expect(mid.out.cvp).toBeGreaterThan(b.cvp);
    expect(mid.out.co).toBeGreaterThan(b.co);
    expect(mid.out.map).toBeGreaterThan(b.map);
    expect(late.out.co).toBeLessThan(mid.out.co);
    expect(late.out.co).toBeGreaterThan(b.co);
  });
  it('noradrenaline: SVR en MAP omhoog met aanslag in minuten', () => {
    const p0 = makePatient({ reflex: false });
    const b = snap(p0);
    const at60 = snap(run(p0, 60, [{ t: 0, a: { type: 'infusion_set', drug: 'noradrenaline', dose: 0.15 } }]));
    const at600 = snap(run(p0, 600, [{ t: 0, a: { type: 'infusion_set', drug: 'noradrenaline', dose: 0.15 } }]));
    expect(at600.svr).toBeGreaterThan(b.svr * 1.3);
    expect(at600.map).toBeGreaterThan(b.map + 10);
    expect(at60.map - b.map).toBeLessThan((at600.map - b.map) * 0.5);
  });
  it('dobutamine: CO en HR omhoog; bij een falend hart is de winst relatief groter', () => {
    const gain = (overrides?: Record<string, number>, failing = false) => {
      let p0 = makePatient({ reflex: false, overrides });
      if (failing) p0 = run(p0, 300, [{ t: 0, a: perturb('contractility_mult', 0.5) }]);
      const b = snap(p0);
      const a = snap(run(p0, 900, [{ t: 0, a: { type: 'infusion_set', drug: 'dobutamine', dose: 7.5 } }]));
      expect(a.hr).toBeGreaterThan(b.hr);
      return a.co / b.co;
    };
    const normal = gain();
    const failing = gain(undefined, true);
    expect(normal).toBeGreaterThan(1.05);
    expect(failing).toBeGreaterThan(normal);
  });
  it('nitroglycerine: preload (CVD) en MAP omlaag', () => {
    const p0 = makePatient({ reflex: false });
    const a = snap(run(p0, 600, [{ t: 0, a: { type: 'infusion_set', drug: 'nitroglycerine', dose: 2 } }]));
    expect(a.cvp).toBeLessThan(snap(p0).cvp);
    expect(a.map).toBeLessThan(snap(p0).map);
  });
  it('waarschuwt bij een onrealistische (tienvoudige) dosis', () => {
    const s = run(makePatient(), 2, [{ t: 0, a: { type: 'infusion_set', drug: 'noradrenaline', dose: 1.5 } }]);
    expect(s.warnings.some((w) => w.code === 'dosis:noradrenaline')).toBe(true);
  });
});

describe('numeriek (§8.7 punt 6)', () => {
  const hemorrhage = (dt: number) => {
    const p0 = makePatient();
    return snap(run(p0, 900, [
      { t: 0, a: perturb('volume_loss_ml_min', 70) },
      { t: 600, a: perturb('volume_loss_ml_min', 0) },
      { t: 300, a: { type: 'infusion_set', drug: 'noradrenaline', dose: 0.1 } },
    ], dt));
  };
  it('convergeert bij een kleinere tijdstap', () => {
    const a = hemorrhage(1);
    const b = hemorrhage(0.5);
    const c = hemorrhage(0.25);
    expect(Math.abs(a.map - c.map)).toBeLessThan(0.5);
    expect(Math.abs(b.map - c.map)).toBeLessThan(Math.abs(a.map - c.map) + 1e-9);
    expect(Math.abs(a.hr - c.hr)).toBeLessThan(0.5);
  });
  it('is deterministisch: dezelfde invoer geeft bitgelijke uitkomst', () => {
    expect(JSON.stringify(hemorrhage(1))).toBe(JSON.stringify(hemorrhage(1)));
  });
  it('blijft binnen veiligheidsgrenzen en logt een waarschuwing bij extreem verlies', () => {
    const p0 = makePatient();
    const s = run(p0, 900, [{ t: 0, a: perturb('volume_loss_ml_min', 400) }]);
    const o = snap(s);
    for (const v of [o.map, o.co, o.cvp, o.hr]) expect(Number.isFinite(v)).toBe(true);
    expect(s.warnings.some((w) => w.code.startsWith('grens:'))).toBe(true);
  });
});

describe('L1-referentiewaarden (regressie, §6)', () => {
  const ref = reference.cases as Record<string, Record<string, number>>;
  for (const c of REF_CASES) {
    it(`${c.id} komt overeen met de opgeslagen L1-referentie`, () => {
      const out = runRefCase(c, 'L1');
      for (const k of REF_KEYS) expect(out[k], `${c.id}.${k}`).toBeCloseTo(ref[c.id]?.[k] as number, 6);
    });
  }
});
