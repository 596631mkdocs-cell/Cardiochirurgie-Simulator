import { describe, expect, it } from 'vitest';
import { acidBase, o2Content, po2FromContent, saturation, step, type EngineAction, type PatientState } from '../src';
import { makePatient, run, snap } from './helpers';
import { REF_CASES, runRefCase } from './reference-set';
import reference from './reference/l1-reference.json';

const perturb = (target: Extract<EngineAction, { type: 'perturb' }>['target'], value: number, rampS = 0): EngineAction => ({ type: 'perturb', target, value, rampS });

/**
 * Documented tolerance of higher layers against the L1 reference (§8.2, §8.7 punt 4).
 * See docs/physiology-model.md §"Regressie over lagen" for the explanation of the deviations.
 */
export const LAYER_TOLERANCE = { map: 0.05, co: 0.1, hr: 0.08, svr: 0.06, sv: 0.15, cvpAbs: 1.5 };

describe('regressie: L2 en L3 binnen gedocumenteerde tolerantie van L1', () => {
  const ref = reference.cases as Record<string, Record<string, number>>;
  for (const layer of ['L2', 'L3'] as const) {
    for (const c of REF_CASES) {
      it(`${layer} ${c.id}`, () => {
        const out = runRefCase(c, layer);
        const r = ref[c.id] as Record<string, number>;
        for (const k of ['map', 'co', 'hr', 'svr', 'sv'] as const) {
          expect(Math.abs((out[k] as number) / (r[k] as number) - 1), `${k}: ${out[k]} vs ${r[k]}`).toBeLessThanOrEqual(LAYER_TOLERANCE[k]);
        }
        expect(Math.abs((out.cvp as number) - (r.cvp as number))).toBeLessThanOrEqual(LAYER_TOLERANCE.cvpAbs);
      });
    }
  }
});

describe('L2 twee ventrikels in serie', () => {
  it('invarianten: MAP = CO·SVR + CVD, PAP = CO·PVR + LAP, beide veneuze returns gelijk aan de CO', () => {
    let s: PatientState = makePatient({ layer: 'L2' });
    const actions: Record<number, EngineAction[]> = {
      0: [perturb('pvr_mult', 3, 60)],
      120: [{ type: 'fluid_bolus', fluid: 'kristalloid', volumeMl: 500, durationS: 300 }],
      300: [perturb('contractility_lv_mult', 0.6, 60)],
    };
    for (let i = 0; i < 600; i++) {
      s = step(s, 1, actions[s.t] ?? []);
      const o = s.out;
      expect(o.map).toBeCloseTo(o.co * o.svr + o.cvp, 6);
      expect(o.pap).toBeCloseTo(o.co * o.pvr + o.lap, 6);
      expect((o.msfp - o.cvp) / s.k.rvrSys).toBeCloseTo(o.co, 4);
      expect((o.vpul / s.k.cPul - o.lap) / s.k.rvrPul).toBeCloseTo(o.co, 4);
      expect(o.vpul).toBeGreaterThan(0);
      expect(o.vpul).toBeLessThan(o.vs);
    }
  });
  it('PVR omhoog geeft hogere CVD, lagere LAP (LV-vulling) en lagere CO', () => {
    const b = snap(makePatient({ layer: 'L2', reflex: false }));
    const a = snap(run(makePatient({ layer: 'L2', reflex: false }), 300, [{ t: 0, a: perturb('pvr_mult', 3) }]));
    expect(a.cvp).toBeGreaterThan(b.cvp);
    expect(a.lap).toBeLessThan(b.lap);
    expect(a.co).toBeLessThan(b.co);
    expect(a.pap).toBeGreaterThan(b.pap);
  });
  it('RV-falen: CVD omhoog, LAP en CO omlaag; LV-falen: LAP omhoog', () => {
    const b = snap(makePatient({ layer: 'L2', reflex: false }));
    const rv = snap(run(makePatient({ layer: 'L2', reflex: false }), 300, [{ t: 0, a: perturb('contractility_rv_mult', 0.5) }]));
    const lv = snap(run(makePatient({ layer: 'L2', reflex: false }), 300, [{ t: 0, a: perturb('contractility_lv_mult', 0.5) }]));
    expect(rv.cvp).toBeGreaterThan(b.cvp);
    expect(rv.lap).toBeLessThan(b.lap);
    expect(rv.co).toBeLessThan(b.co);
    expect(lv.lap).toBeGreaterThan(b.lap);
    expect(lv.co).toBeLessThan(b.co);
  });
  it('werkt voor alle profielen (kind: prominentere PVR)', () => {
    for (const pop of ['neonaat', 'zuigeling', 'kind', 'adolescent', 'volwassene'] as const) {
      const b = snap(makePatient({ population: pop, layer: 'L2', reflex: false }));
      const a = snap(run(makePatient({ population: pop, layer: 'L2', reflex: false }), 300, [{ t: 0, a: perturb('pvr_mult', 2.5) }]));
      expect(a.cvp, pop).toBeGreaterThan(b.cvp);
      expect(a.co, pop).toBeLessThan(b.co);
    }
  });
});

describe('L3 zuurstoftransport en gasuitwisseling', () => {
  it('Hill-curve en inhoud: saturaties tussen 0 en 1, Newton convergeert', () => {
    for (const hb of [5, 10, 15, 20]) {
      for (const p50 of [20, 26.5, 32]) {
        for (const po2 of [5, 20, 40, 60, 100, 300, 600]) {
          const s = saturation(po2, p50, 2.7);
          expect(s).toBeGreaterThanOrEqual(0);
          expect(s).toBeLessThanOrEqual(1);
          const c = o2Content(po2, hb, p50, 2.7, 1.34, 0.0031);
          const inv = po2FromContent(c, hb, p50, 2.7, 1.34, 0.0031, 700, 50);
          expect(inv.converged).toBe(true);
          expect(inv.po2).toBeCloseTo(po2, 5);
          expect(inv.iterations).toBeLessThan(60);
        }
      }
    }
  });
  it('invarianten van het zuurstoftransport en de shuntvergelijking', () => {
    let s = makePatient({ layer: 'L3' });
    s = run(s, 600, [{ t: 0, a: perturb('shunt_atel', 0.2, 60) }, { t: 200, a: perturb('contractility_mult', 0.6, 60) }]);
    const o = s.out;
    expect(o.sao2).toBeGreaterThan(o.svo2);
    expect(o.cao2).toBeGreaterThan(o.cvo2);
    expect(o.vo2).toBeCloseTo(o.co * (o.cao2 - o.cvo2) * 10, 6);
    expect(o.do2).toBeCloseTo(o.co * o.cao2 * 10, 6);
    expect(o.o2er).toBeCloseTo(o.vo2 / o.do2, 9);
    const cc = o2Content(o.pao2Alv, o.hb, o.p50, s.p.o2.hillN, s.p.o2.huefner, s.p.o2.solubility);
    expect((cc - o.cao2) / (cc - o.cvo2)).toBeCloseTo(o.shunt, 4);
  });
  const l3 = (actions: { t: number; a: EngineAction }[] = [], seconds = 600, extra: Parameters<typeof makePatient>[0] = {}) =>
    snap(run(makePatient({ layer: 'L3', reflex: false, ...extra }), seconds, actions));
  it('FiO2 omhoog geeft PaO2 omhoog', () => {
    expect(l3([{ t: 0, a: { type: 'vent_set', fio2: 0.8 } }]).pao2).toBeGreaterThan(l3().pao2 + 100);
  });
  it('Hb omlaag geeft DO2 en SvO2 omlaag', () => {
    const a = l3([{ t: 0, a: perturb('hb_mult', 0.6) }]);
    const b = l3();
    expect(a.do2).toBeLessThan(b.do2);
    expect(a.svo2).toBeLessThan(b.svo2);
  });
  it('shunt omhoog geeft PaO2 omlaag; PEEP rekruteert en verbetert de oxygenatie', () => {
    const atel = l3([{ t: 0, a: perturb('shunt_atel', 0.25) }]);
    const peep = l3([{ t: 0, a: perturb('shunt_atel', 0.25) }, { t: 0, a: { type: 'vent_set', peep: 12 } }], 1200);
    expect(atel.pao2).toBeLessThan(l3().pao2);
    expect(peep.pao2).toBeGreaterThan(atel.pao2);
  });
  it('meer ventilatie geeft lagere PaCO2 en hogere pH; het base excess blijft gelijk', () => {
    const b = l3();
    const a = l3([{ t: 0, a: { type: 'vent_set', rr: b.rr * 1.6 } }], 900);
    expect(a.paco2).toBeLessThan(b.paco2 - 8);
    expect(a.ph).toBeGreaterThan(b.ph + 0.05);
    expect(Math.abs(a.sbe - b.sbe)).toBeLessThan(0.05);
  });
  it('laag aanbod (laag-output) geeft lage SvO2 en stijgend lactaat met dalende pH en BE', () => {
    const b = l3();
    const a = l3([{ t: 0, a: perturb('contractility_mult', 0.35, 60) }, { t: 0, a: perturb('hb_mult', 0.7, 60) }], 1800);
    expect(a.svo2).toBeLessThan(b.svo2 - 0.15);
    expect(a.do2 / a.vo2Demand).toBeLessThan(2.6);
    expect(a.lactate).toBeGreaterThan(b.lactate + 1);
    expect(a.sbe).toBeLessThan(b.sbe - 1);
    expect(a.ph).toBeLessThan(b.ph);
  });
  it('bij normaal aanbod blijft het lactaat stabiel', () => {
    expect(Math.abs(l3([], 1800).lactate - l3([], 1).lactate)).toBeLessThan(1e-3);
  });
  it('de PVR stijgt bij alveolaire hypoxie en bij acidose; iNO verlaagt de PVR selectief', () => {
    const b = l3([], 300, { population: 'zuigeling' });
    const hyp = l3([{ t: 0, a: { type: 'vent_set', fio2: 0.21 } }, { t: 0, a: perturb('shunt_atel', 0.0) }], 300, { population: 'zuigeling' });
    const acid = l3([{ t: 0, a: { type: 'vent_set', rr: b.rr * 0.5 } }], 900, { population: 'zuigeling' });
    const no = l3([{ t: 0, a: { type: 'infusion_set', drug: 'ino', dose: 20 } }], 600, { population: 'zuigeling' });
    expect(hyp.pvr).toBeGreaterThan(b.pvr);
    expect(acid.ph).toBeLessThan(b.ph);
    expect(acid.pvr).toBeGreaterThan(b.pvr);
    expect(no.pvr).toBeLessThan(b.pvr * 0.8);
    expect(no.svr).toBeCloseTo(b.svr, 6);
  });
  it('abrupt stoppen van iNO na gewenning geeft een rebound boven de uitgangswaarde', () => {
    let s = run(makePatient({ layer: 'L3', reflex: false, population: 'zuigeling' }), 3600, [{ t: 0, a: { type: 'infusion_set', drug: 'ino', dose: 20 } }]);
    const base = snap(makePatient({ layer: 'L3', reflex: false, population: 'zuigeling' }));
    s = run(s, 300, [{ t: 0, a: { type: 'infusion_set', drug: 'ino', dose: 0 } }]);
    expect(snap(s).pvr).toBeGreaterThan(base.pvr * 1.05);
  });
  it('zuur-base: pH volgt PaCO2 en lactaat; BE volgens Van Slyke klopt met de toestand', () => {
    const p = makePatient({ layer: 'L3' }).p;
    const n = acidBase(0, 40, p);
    expect(n.ph).toBeGreaterThan(7.38);
    expect(n.ph).toBeLessThan(7.42);
    const resp = acidBase(0, 60, p);
    const met = acidBase(-8, 40, p);
    expect(resp.ph).toBeLessThan(n.ph);
    expect(resp.hco3).toBeGreaterThan(n.hco3);
    expect(met.ph).toBeLessThan(n.ph);
    expect(met.hco3).toBeLessThan(n.hco3);
    for (const [sbe, pco2] of [[0, 60], [-8, 40], [5, 30]] as const) {
      const r = acidBase(sbe, pco2, p);
      const be = 0.93 * (r.hco3 - 24.4 + 14.8 * (r.ph - 7.4));
      expect(be).toBeCloseTo(sbe, 6);
    }
  });
  it('spontane ademhaling: sedatie geeft hypoventilatie en hypercapnie', () => {
    const initial = { ventilation: { mode: 'spontaneous' as const, device: 'neusbril' as const, flowLpm: 2, fio2: 0.21, peep: 0 } };
    const b = l3([], 600, { initial });
    const sed = l3([{ t: 0, a: { type: 'drug_bolus', drug: 'fentanyl', dose: 2 } }], 600, { initial });
    expect(Math.abs(b.paco2 - 40)).toBeLessThan(0.5);
    expect(sed.paco2).toBeGreaterThan(b.paco2 + 3);
    expect(sed.ve).toBeLessThan(b.ve);
  });
  it('is deterministisch', () => {
    const go = () => JSON.stringify(l3([{ t: 0, a: perturb('shunt_atel', 0.2) }, { t: 30, a: { type: 'infusion_set', drug: 'adrenaline', dose: 0.1 } }], 900));
    expect(go()).toBe(go());
  });
});
