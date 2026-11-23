import { describe, expect, it } from 'vitest';
import { makePatient, run, snap } from './helpers';

const adult = (layer: 'L4' | 'L5' = 'L5', initial = {}) =>
  makePatient({ layer, initial: { pacingWires: true, sternotomy: true, ...initial } });

describe('L4 volume, bloeding en stolling', () => {
  it('start stationair: zonder verstoring blijven MAP, Hb en volume gelijk', () => {
    const s0 = adult('L4');
    const s1 = run(s0, 600);
    expect(Math.abs(snap(s1).map - snap(s0).map)).toBeLessThan(1);
    expect(Math.abs(s1.hb - s0.hb)).toBeLessThan(0.05);
    expect(s1.out.bleedRate).toBe(0);
  });

  it('kristalloïd verdunt het Hb (hemodilutie), erytrocyten verhogen het', () => {
    const s0 = adult('L4');
    const d = run(s0, 600, [{ t: 0, a: { type: 'fluid_bolus', fluid: 'kristalloid', volumeMl: 1000, durationS: 300 } }]);
    expect(d.hb).toBeLessThan(s0.hb - 0.5);
    const e = run(s0, 600, [{ t: 0, a: { type: 'fluid_bolus', fluid: 'ery', volumeMl: 600, durationS: 300 } }]);
    expect(e.hb).toBeGreaterThan(s0.hb + 0.5);
  });

  it('een stollingsstoornis geeft bloeding; protamine, fibrinogeen en trombocyten verminderen die', () => {
    const coag = { heparin: 0.8, fib: 1.2, plt: 60 };
    const s0 = adult('L4', { coag });
    const before = run(s0, 60).out.bleedRate;
    expect(before).toBeGreaterThan(100);
    const treated = run(s0, 900, [
      { t: 10, a: { type: 'drug_bolus', drug: 'protamine', dose: 0.5 } },
      { t: 20, a: { type: 'drug_bolus', drug: 'fibrinogeen', dose: 50 } },
      { t: 30, a: { type: 'fluid_bolus', fluid: 'plt', volumeMl: 300, durationS: 600 } },
    ]);
    expect(treated.coag.heparin).toBeLessThan(0.05);
    expect(treated.coag.fib).toBeGreaterThan(1.8);
    expect(treated.out.bleedRate).toBeLessThan(before * 0.4);
  });

  it('bloedverlies laat MAP en CVD dalen en de drainproductie stijgen', () => {
    const s0 = adult('L4');
    const s1 = run(s0, 3600, [{ t: 0, a: { type: 'perturb', target: 'bleed_ml_h', value: 600, rampS: 1 } }]);
    // Bleeding is pressure driven: with a falling MAP the drain output falls below the nominal 600 mL/h.
    expect(snap(s1).drainRate).toBeGreaterThan(350);
    expect(snap(s1).drainRate).toBeLessThan(600 * (s1.out.map / s0.out.map) + 50);
    expect(s1.out.map).toBeLessThan(s0.out.map - 5);
    expect(s1.out.cvp).toBeLessThan(s0.out.cvp);
  });
});

describe('L5 tamponade', () => {
  it('verstopte drains bij een bloeding: pericard loopt vol, CVD stijgt, output daalt; resternotomie ontlast', () => {
    const s0 = adult();
    const acts = [
      { t: 0, a: { type: 'perturb' as const, target: 'bleed_ml_h' as const, value: 400, rampS: 1 } },
      { t: 0, a: { type: 'perturb' as const, target: 'drain_patency' as const, value: 0, rampS: 1 } },
    ];
    const s1 = run(s0, 3600, acts);
    expect(s1.vPeri).toBeGreaterThan(300);
    expect(s1.out.pPeri).toBeGreaterThan(5);
    expect(s1.out.cvp).toBeGreaterThan(s0.out.cvp + 3);
    expect(s1.out.co).toBeLessThan(s0.out.co * 0.8);
    const s2 = run(s1, 600, [{ t: 0, a: { type: 'resternotomy' } }]);
    expect(s2.support.chestOpen).toBe(true);
    expect(s2.vPeri).toBe(0);
  });
});

describe('L5 ritme en pacing', () => {
  it('boezemfibrilleren: verlies van atriale bijdrage, snelle frequentie, lagere MAP; cardioversie herstelt', () => {
    const s0 = adult();
    const af = run(s0, 300, [{ t: 0, a: { type: 'rhythm', kind: 'af', rate: 150 } }]);
    expect(af.out.rhythm).toBe('af');
    expect(af.out.hr).toBeGreaterThan(130);
    expect(af.out.sv).toBeLessThan(0.7 * s0.out.sv);
    // The seeded event stream makes the result deterministic; try a few shocks.
    let cur = af;
    for (let i = 0; i < 3 && cur.rhythm.kind === 'af'; i++) cur = run(cur, 5, [{ t: 0, a: { type: 'defibrillate', joules: 150, sync: true } }]);
    expect(cur.rhythm.kind).toBe('sinus');
  });

  it('compleet AV-blok: trage escape; ventriculaire pacing herstelt frequentie en output', () => {
    const s0 = makePatient({ population: 'zuigeling', layer: 'L5', initial: { pacingWires: true, sternotomy: true } });
    const blk = run(s0, 300, [{ t: 0, a: { type: 'rhythm', kind: 'avb3' } }]);
    expect(blk.out.hr).toBeLessThan(80);
    const pacedRun = run(blk, 300, [{ t: 0, a: { type: 'pacing_set', mode: 'DDD', rate: 140 } }]);
    expect(pacedRun.out.hr).toBe(140);
    expect(pacedRun.out.paced).toBe(true);
    expect(pacedRun.out.co).toBeGreaterThan(blk.out.co * 1.2);
  });

  it('JET: koelen en amiodaron verlagen de frequentie; atriale pacing herstelt AV-synchronie', () => {
    const s0 = makePatient({ population: 'zuigeling', layer: 'L5', initial: { pacingWires: true, sternotomy: true } });
    const jet = run(s0, 120, [{ t: 0, a: { type: 'rhythm', kind: 'jet', rate: 210 } }]);
    const cooled = run(jet, 1800, [{ t: 0, a: { type: 'cooling', targetC: 35 } }, { t: 10, a: { type: 'drug_bolus', drug: 'amiodaron', dose: 5 } }]);
    expect(cooled.out.hr).toBeLessThan(jet.out.hr * 0.85);
    const ap = run(cooled, 120, [{ t: 0, a: { type: 'pacing_set', mode: 'AAI', rate: Math.round(cooled.out.hr + 10) } }]);
    expect(ap.out.paced).toBe(true);
  });
});

describe('L5 circulatiestilstand, reanimatie en overlijden', () => {
  it('VF: geen output; zonder reanimatie overlijdt de patiënt', () => {
    const s0 = adult();
    const vf = run(s0, 30, [{ t: 0, a: { type: 'rhythm', kind: 'vf' } }]);
    expect(vf.arrest.active).toBe(true);
    expect(vf.out.co).toBe(0);
    const dead = run(vf, 900);
    expect(dead.arrest.dead).toBe(true);
  });

  it('VF met directe schokken (tot drie gestapeld) en CPR: terugkeer van circulatie', () => {
    const s0 = adult();
    let cur = run(s0, 5, [{ t: 0, a: { type: 'rhythm', kind: 'vf' } }]);
    for (let i = 0; i < 3 && cur.rhythm.kind === 'vf'; i++) cur = run(cur, 10, [{ t: 0, a: { type: 'defibrillate', joules: 150, sync: false } }]);
    cur = run(cur, 300, [{ t: 0, a: { type: 'cpr', on: true } }]);
    expect(cur.arrest.active).toBe(false);
    expect(cur.out.pulse).toBe(true);
    expect(cur.events.some((e) => e.code === 'rosc')).toBe(true);
  });

  it('borstcompressies geven een beperkte output, interne massage meer', () => {
    const s0 = adult();
    const ext = run(s0, 60, [{ t: 0, a: { type: 'rhythm', kind: 'asystole' } }, { t: 5, a: { type: 'cpr', on: true } }]);
    expect(ext.out.co).toBeGreaterThan(0.1 * s0.out.co);
    expect(ext.out.co).toBeLessThan(0.4 * s0.out.co);
    const open = run(ext, 400, [{ t: 0, a: { type: 'resternotomy' } }]);
    if (open.arrest.active) expect(open.out.co).toBeGreaterThan(ext.out.co);
  });

  it('ernstige onbehandelde hypovolemie leidt via ischemie tot een circulatiestilstand', () => {
    const s0 = adult();
    const s1 = run(s0, 7200, [{ t: 0, a: { type: 'perturb', target: 'bleed_ml_h', value: 1500, rampS: 1 } }]);
    expect(s1.events.some((e) => e.code === 'arrest')).toBe(true);
    expect(s1.arrest.dead).toBe(true);
  });

  it('apneu door spierverslapping zonder beveiligde luchtweg leidt tot hypoxie en arrest', () => {
    const s0 = makePatient({ layer: 'L5', initial: { ventilation: { mode: 'spontaneous', device: 'neusbril', flowLpm: 2, fio2: 0.21, peep: 0 } } });
    const s1 = run(s0, 900, [{ t: 0, a: { type: 'drug_bolus', drug: 'rocuronium', dose: 1 } }]);
    expect(s1.out.sao2 < 0.7 || s1.arrest.active || s1.events.some((e) => e.code === 'arrest')).toBe(true);
  });

  it('determinisme: dezelfde acties en seed geven exact dezelfde reanimatie-uitkomst', () => {
    const play = () => {
      let cur = run(adult(), 5, [{ t: 0, a: { type: 'rhythm', kind: 'vf' } }]);
      cur = run(cur, 20, [{ t: 0, a: { type: 'defibrillate', joules: 150, sync: false } }, { t: 5, a: { type: 'cpr', on: true } }]);
      return run(cur, 200);
    };
    const a = play();
    const b = play();
    expect(a.rhythm).toEqual(b.rhythm);
    expect(a.out.map).toBe(b.out.map);
  });
});
