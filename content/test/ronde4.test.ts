// Ronde 4, opdrachten en één voorschrijfpaneel: acceptatiecriteria D1–D4 (docs/rondeplan.md). Het paneel zelf staat
// in e2e/run.mjs.
import { describe, expect, it } from 'vitest';
import { DRUG_IDS, DRUGS, rhythmEffect, type PatientState } from '@dsim/physio-engine';
import { FORMULARY, modelInfo, playScript, ScenarioRunner, type RunnerAction } from '@dsim/scenario';
import { buildDebrief, scoreRun } from '@dsim/scoring';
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
const delays = new ScenarioRunner(sc('V1')).mp.order;
const goodScript = (id: string) => RUN_SCRIPTS.find((x) => x.scenario === id && x.kind === 'goed')!.actions as Step[];

describe('D1: één formularium, in elke casus hetzelfde', () => {
  it('alle gemodelleerde middelen en producten, plus niet-gemodelleerde middelen die als zodanig gemarkeerd zijn', () => {
    const ids = FORMULARY.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const d of DRUG_IDS) if (d !== 'ino') expect(ids, d).toContain(d);
    for (const f of ['kristalloid', 'colloid', 'ery', 'ffp', 'plt']) expect(ids, f).toContain(f);
    const unmodelled = FORMULARY.filter((f) => !f.modelled);
    expect(unmodelled.length).toBeGreaterThanOrEqual(12);
    for (const f of FORMULARY) {
      expect(f.label.length, f.id).toBeGreaterThan(2);
      expect(f.unit.length, f.id).toBeGreaterThan(0);
      expect(f.route.length, f.id).toBeGreaterThan(0);
    }
  });
  it('elk gemodelleerd middel toont gebruikelijk bereik, gemodelleerd bereik en wat het model ermee doet', () => {
    const r = new ScenarioRunner(sc('K1'));
    for (const f of FORMULARY.filter((x) => x.modelled && x.kind !== 'fluid')) {
      const m = modelInfo(f.id, r);
      expect(m, f.id).not.toBeNull();
      expect(m!.usual[0], f.id).toBeLessThan(m!.usual[1]);
      expect(m!.modelMax, f.id).toBeGreaterThan(m!.usual[1]);
      expect(m!.effects.length, f.id).toBeGreaterThan(0);
    }
  });
  it('elke casus biedt alle middelen en producten uit het formularium', () => {
    for (const s of SCENARIOS) {
      const offered = new Set<string>([...s.available_actions.infusions, ...s.available_actions.boluses, ...s.available_actions.fluids]);
      for (const f of FORMULARY.filter((x) => x.modelled)) expect(offered.has(f.id), `${s.id} ${f.id}`).toBe(true);
    }
  });
});

describe('D2: een opdracht werkt pas na klaarmaken en toedienen', () => {
  it('V4: een nieuwe spuit dobutamine loopt pas na de klaarmaaktijd', () => {
    const t0 = 200;
    const before = runUntil('V4', [{ t: t0, action: { type: 'infusion_set', drug: 'dobutamine', dose: 5 } }], t0 + delays.infusionNew - 2);
    expect(before.snap.infusions.dobutamine ?? 0).toBe(0);
    const order = before.orders[0]!;
    expect(order).toMatchObject({ t: t0, kind: 'infuus_nieuw', readyAt: t0 + delays.infusionNew, startedAt: null });
    const after = runUntil('V4', [{ t: t0, action: { type: 'infusion_set', drug: 'dobutamine', dose: 5 } }], t0 + delays.infusionNew + 2);
    expect(after.snap.infusions.dobutamine).toBe(5);
    expect(after.orders[0]!.startedAt).toBe(t0 + delays.infusionNew);
    expect(after.log.some((e) => e.kind === 'opdracht' && e.t === t0)).toBe(true);
  });
  it('V3: een lopende pomp wijzigen of stoppen gaat sneller dan een nieuwe spuit', () => {
    expect(delays.infusionChange).toBeLessThan(delays.infusionNew);
    const r = runUntil('V3', [{ t: 100, action: { type: 'infusion_set', drug: 'noradrenaline', dose: 0.15 } }, { t: 300, action: { type: 'infusion_set', drug: 'noradrenaline', dose: 0 } }], 400);
    expect(r.orders.map((o) => o.kind)).toEqual(['infuus_wijzigen', 'infuus_stop']);
    expect(r.orders[0]!.startedAt).toBe(100 + delays.infusionChange);
    expect(r.orders[1]!.startedAt).toBe(300 + delays.infusionStop);
    expect(r.snap.infusions.noradrenaline ?? 0).toBe(0);
  });
  it('V7: bloed komt na de uitgifte, plasma na het ontdooien; klaarliggend kristalloïd is er snel', () => {
    const steps: Step[] = [
      { t: 100, action: { type: 'fluid_bolus', fluid: 'ery', volumeMl: 300, durationS: 600 } },
      { t: 100, action: { type: 'fluid_bolus', fluid: 'ffp', volumeMl: 300, durationS: 600 } },
      { t: 100, action: { type: 'fluid_bolus', fluid: 'kristalloid', volumeMl: 250, durationS: 600 } },
    ];
    const r = runUntil('V7', steps, 100 + delays.bloodFfp + 5);
    const by = Object.fromEntries(r.orders.map((o) => [o.kind, o]));
    expect(by.bloed_ery?.startedAt).toBe(100 + delays.bloodEry);
    expect(by.bloed_ffp?.startedAt).toBe(100 + delays.bloodFfp);
    expect(by.vocht?.prefilled).toBe(true);
    expect(by.vocht?.startedAt).toBe(100 + delays.prefilled);
    expect(delays.bloodFfp).toBeGreaterThan(delays.bloodEry);
  });
  it('zuurstof brengt de verpleegkundige aan; beademing en iNO stel je zelf direct in', () => {
    const v6 = runUntil('V6', [{ t: 150, action: { type: 'o2_device', device: 'highflow', fio2: 0.5, flowLpm: 40 } }], 150 + delays.oxygen - 2);
    expect(v6.snap.vent.mode === 'spontaneous' && v6.snap.vent.device).not.toBe('highflow');
    const v6b = runUntil('V6', [{ t: 150, action: { type: 'o2_device', device: 'highflow', fio2: 0.5, flowLpm: 40 } }], 150 + delays.oxygen + 2);
    expect(v6b.snap.vent.mode === 'spontaneous' && v6b.snap.vent.device).toBe('highflow');
    const v8 = runUntil('V8', [{ t: 10, action: { type: 'vent_set', fio2: 1 } }], 12);
    expect(v8.snap.vent.fio2).toBe(1);
    expect(v8.orders).toEqual([]);
    const k1 = runUntil('K1', [{ t: 10, action: { type: 'infusion_set', drug: 'ino', dose: 20 } }], 12);
    expect(k1.snap.infusions.ino).toBe(20);
    expect(k1.orders).toEqual([]);
  });
  it('de opdrachtenlijst toont status en verwachte start, en elke opdracht wordt één keer uitgevoerd', () => {
    const r = runUntil('V4', [{ t: 200, action: { type: 'infusion_set', drug: 'dobutamine', dose: 5 } }, { t: 210, action: { type: 'infusion_set', drug: 'dobutamine', dose: 7.5 } }], 600);
    expect(r.orders).toHaveLength(2);
    // A change to a syringe that is still being prepared starts after that syringe.
    expect(r.orders[1]!.readyAt).toBeGreaterThanOrEqual(r.orders[0]!.readyAt);
    expect(r.log.filter((e) => e.kind === 'opdracht' && /^Gestart|^Toegediend|^Aangepast/.test(e.text))).toHaveLength(2);
    expect(r.snap.infusions.dobutamine).toBe(7.5);
  });
  it('een run met opdrachten speelt identiek opnieuw af', () => {
    const a = playScript(sc('V7'), goodScript('V7'));
    const b = playScript(sc('V7'), a.runlog.actions.map((x) => ({ t: x.t, action: x.action })));
    expect(b.runlog.outcome_hash).toBe(a.runlog.outcome_hash);
  });
});

describe('D3: buiten het model: gevolg onbekend, nooit een schijnbaar veilige uitkomst', () => {
  it('V4: dobutamine boven het gemodelleerde bereik', () => {
    const dose = 2.5 * new ScenarioRunner(sc('V4')).patient.p.drugs.dobutamine.doseWarn;
    const r = playScript(sc('V4'), [{ t: 150, action: { type: 'infusion_set', drug: 'dobutamine', dose } }]);
    expect(r.outOfModel[0]?.t).toBe(150 + delays.infusionNew);
    expect(r.log.some((e) => e.kind === 'waarschuwing' && /gevolg onbekend/i.test(e.text))).toBe(true);
    const s = scoreRun(sc('V4'), r);
    expect(s.subscores.beloop).toBeNull();
    expect(s.harmful.map((h) => h.id)).toContain('buiten_bereik');
    const d = buildDebrief(sc('V4'), r, s);
    expect(d.outcomeText).toMatch(/niet betrouwbaar/);
    expect(d.personalPoints.join(' ')).toMatch(/buiten het model|gevolg onbekend/i);
  });
  it('V3: een tienvoudige noradrenaline telt één keer als schadelijk (de casus-eigen regel)', () => {
    const r = playScript(sc('V3'), [{ t: 150, action: { type: 'infusion_set', drug: 'noradrenaline', dose: 3 } }]);
    const s = scoreRun(sc('V3'), r);
    expect(s.harmful.map((h) => h.id)).toEqual(['tienvoudig']);
    expect(s.subscores.beloop).toBeNull();
  });
  it('K7: een niet-gemodelleerd middel wordt gegeven, met gevolg onbekend en zonder effect in het model', () => {
    const none = runUntil('K7', [], 400);
    const r = runUntil('K7', [{ t: 100, action: { type: 'order_unmodelled', item: 'adenosine', dose: 100 } }], 400);
    expect(r.orders[0]).toMatchObject({ kind: 'niet_gemodelleerd', startedAt: 100 + delays.unmodelled });
    expect(r.outOfModel[0]?.reason).toMatch(/niet gemodelleerd/);
    expect(r.snap.hr).toBeCloseTo(none.snap.hr, 5);
    const s = scoreRun(sc('K7'), r);
    expect(s.harmful).toEqual([]);
    expect(s.subscores.beloop).toBeNull();
  });
  it('eigen controle: ook één bolus vocht of bloed boven het gemodelleerde volume is gevolg onbekend en schadelijk', () => {
    const r0 = new ScenarioRunner(sc('V1'));
    const max = r0.patient.p.fluid.modelMaxMlKg;
    const big = Math.round(1.5 * max * r0.weightKg);
    const r = playScript(sc('V1'), [{ t: 60, action: { type: 'fluid_bolus', fluid: 'kristalloid', volumeMl: big, durationS: 300 } }]);
    expect(r.outOfModel[0]?.reason).toMatch(/boven het gemodelleerde bereik/);
    const s = scoreRun(sc('V1'), r);
    expect(s.subscores.beloop).toBeNull();
    expect(s.harmful.find((h) => h.id === 'buiten_bereik')?.label).toMatch(/^Bolusvolume/);
    // Above the confirmation threshold but within the modelled volume: no unknown consequence.
    const mid = Math.round(((r0.patient.p.fluid.maxWarnMlKg + max) / 2) * r0.weightKg);
    const r2 = playScript(sc('V1'), [{ t: 60, action: { type: 'fluid_bolus', fluid: 'kristalloid', volumeMl: mid, durationS: 600 } }]);
    expect(r2.outOfModel).toEqual([]);
    expect(scoreRun(sc('V1'), r2).harmful.map((h) => h.id)).not.toContain('buiten_bereik');
    // Blood products the same way.
    const ery = playScript(sc('V7'), [{ t: 60, action: { type: 'fluid_bolus', fluid: 'ery', volumeMl: Math.round(1.5 * max * new ScenarioRunner(sc('V7')).weightKg), durationS: 900 } }]);
    expect(ery.outOfModel.length).toBe(1);
    // Where the case names too much fluid itself, that rule counts once (no double count with the general rule).
    const k1 = playScript(sc('K1'), [{ t: 60, action: { type: 'fluid_bolus', fluid: 'kristalloid', volumeMl: Math.round(1.5 * max * new ScenarioRunner(sc('K1')).weightKg), durationS: 300 } }]);
    expect(scoreRun(sc('K1'), k1).harmful.map((h) => h.id)).toEqual(['veel_vocht']);
  });
  it('zonder opdracht buiten het model telt het beloop gewoon mee', () => {
    const s = scoreRun(sc('V1'), playScript(sc('V1'), goodScript('V1')));
    expect(s.subscores.beloop).toBe(100);
    expect(s.outOfModel).toEqual([]);
  });
});

describe('D4: opdragen en starten zijn twee momenten', () => {
  it('V2-goed: de erytrocyten tellen op het moment van opdragen; de debrief toont beide momenten', () => {
    const r = playScript(sc('V2'), goodScript('V2'));
    const s = scoreRun(sc('V2'), r);
    const ery = s.orders.find((o) => o.kind === 'bloed_ery')!;
    expect(ery.startedAt! - ery.t).toBe(delays.bloodEry);
    expect(s.expected.find((e) => e.id === 'volume')?.at).toBe(goodScript('V2').find((x) => x.action.type === 'fluid_bolus')!.t);
    const d = buildDebrief(sc('V2'), r, s);
    const row = d.orders.find((o) => /Erytrocyten/.test(o.label))!;
    expect(row.ordered).toBeDefined();
    expect(row.started).toBeDefined();
    expect(row.ordered).not.toBe(row.started);
  });
  it('herbeoordeling: onderzoek, uitslag of interpretatie binnen de registertijd na de start', () => {
    const t0 = 200;
    const start = t0 + delays.prefilled;
    const yes = runUntil('V1', [{ t: t0, action: { type: 'fluid_bolus', fluid: 'kristalloid', volumeMl: 500, durationS: 600 } }, { t: start + 60, action: { type: 'exam', part: 'huid' } }], start + delays.reassess + 10);
    const no = runUntil('V1', [{ t: t0, action: { type: 'fluid_bolus', fluid: 'kristalloid', volumeMl: 500, durationS: 600 } }], start + delays.reassess + 10);
    expect(scoreRun(sc('V1'), yes).orders[0]?.reassessedAt).toBe(start + 60);
    expect(scoreRun(sc('V1'), no).orders[0]?.reassessedAt).toBeNull();
  });
  it('werkwijze: herkennen, opdragen, uitvoeren en herbeoordelen apart', () => {
    const s = scoreRun(sc('V5'), playScript(sc('V5'), goodScript('V5')));
    expect(Object.keys(s.werkwijze)).toEqual(['herkennen', 'opdragen', 'uitvoeren', 'herbeoordelen']);
    expect(s.werkwijze.herkennen.totaal).toBeGreaterThan(0);
    expect(s.werkwijze.uitvoeren.gestart).toBe(s.orders.filter((o) => o.startedAt !== null).length);
  });
});

describe('D2/D3: elk middel uit het formularium kan worden opgedragen in elke casus, zonder fouten', () => {
  it('alle middelen, op de gebruikelijke dosis, in V1 en K1', () => {
    for (const id of ['V1', 'K1']) {
      const r0 = new ScenarioRunner(sc(id));
      const steps: Step[] = FORMULARY.map((f, i) => {
        const t = 20 + i;
        if (f.kind === 'fluid') return { t, action: { type: 'fluid_bolus', fluid: f.id as never, volumeMl: 5 * r0.weightKg, durationS: 600 } };
        if (!f.modelled) return { t, action: { type: 'order_unmodelled', item: f.id, dose: 1 } };
        const p = r0.patient.p.drugs[f.id as keyof typeof DRUGS];
        return { t, action: DRUGS[f.id as keyof typeof DRUGS].mode === 'bolus' ? { type: 'drug_bolus', drug: f.id as never, dose: p.doseLow } : { type: 'infusion_set', drug: f.id as never, dose: p.doseLow } };
      });
      const r = runUntil(id, steps, 20 + FORMULARY.length + delays.bloodFfp + 5);
      expect(r.orders.length, id).toBe(FORMULARY.length);
      // Everything whose time came during the run was started (the run may end earlier, e.g. on deterioration).
      for (const o of r.orders) expect(o.startedAt !== null || o.readyAt > r.t, `${id} ${o.label}`).toBe(true);
      expect(r.orders.filter((o) => o.kind === 'niet_gemodelleerd' && o.startedAt !== null).every((o) => o.outOfModel !== null), id).toBe(true);
      expect(Number.isFinite(r.snap.map), id).toBe(true);
    }
  });
});

// Eigen controle aan het eind van ronde 4 (docs/verslag-ronde-4.md): klopt wat er na een opdracht gebeurt?
const freeRun = (id: string) => {
  // Look at the drug or the pacemaker, not at the case: a stable patient must not end the run.
  const b = sc(id);
  return new ScenarioRunner({ ...b, end_conditions: { ...b.end_conditions, time_limit_s: 1e6, stabilized: { ...b.end_conditions.stabilized, hold_s: 1e9 } } });
};
const avb3 = (r: ScenarioRunner, mode: 'DDD' | 'VVI', rate: number): PatientState => ({
  ...r.patient,
  rhythm: { ...r.patient.rhythm, kind: 'avb3' },
  support: { ...r.patient.support, wires: true, pacing: { ...r.patient.support.pacing, mode, rate } },
});

describe('Eigen controle: pacing bij compleet AV-blok', () => {
  it('DDD onder de sinusfrequentie volgt de boezems: kamerfrequentie = sinusfrequentie, AV-synchroon, zonder boezemspike', () => {
    const r = freeRun('K6');
    r.act({ type: 'pacing_set', mode: 'DDD', rate: 100 });
    r.runFor(300);
    const o = r.patient.out;
    expect(o.paced).toBe(true);
    expect(o.pacedAtria).toBe(false);
    expect(o.hr).toBeGreaterThan(100);
    expect(Math.abs(o.hr - o.atrialRate)).toBeLessThan(0.5);
  });
  it('DDD boven de sinusfrequentie pacet boezem en kamer op de ingestelde frequentie', () => {
    const r = freeRun('K6');
    r.act({ type: 'pacing_set', mode: 'DDD', rate: 160 });
    r.runFor(300);
    expect(r.patient.out.hr).toBeCloseTo(160, 5);
    expect(r.patient.out.pacedAtria).toBe(true);
  });
  it('bij DDD die de boezems volgt, werken chronotrope middelen weer op de frequentie (dobutamine omhoog, metoprolol omlaag)', () => {
    const hrAt = (a: RunnerAction | null) => {
      const r = freeRun('K6');
      r.act({ type: 'pacing_set', mode: 'DDD', rate: 100 });
      r.runFor(120);
      if (a) r.act(a);
      r.runFor(480);
      return r.patient.out.hr;
    };
    const base = hrAt(null);
    expect(hrAt({ type: 'infusion_set', drug: 'dobutamine', dose: 6.25 })).toBeGreaterThan(base + 3);
    expect(hrAt({ type: 'drug_bolus', drug: 'metoprolol', dose: 0.065 })).toBeLessThan(base - 3);
  });
  it('DDD volgt niet boven de bovengrens; VVI wordt geremd door een sneller escaperitme', () => {
    const r = freeRun('K6');
    const upper = r.patient.p.adv.rhythm.dddUpper;
    // Round 6b-A.2 (decision 2a): just above the upper rate pacemaker Wenckebach (at most the upper rate, less AV
    // synchrony); far above it (upper + 60, beyond the 2:1 point) a 2:1 block. Before 6b-A.2 both stayed at the upper rate.
    const wenckebach = rhythmEffect(avb3(r, 'DDD', 100), upper + 1, 1, 0, 37);
    expect(wenckebach.hr).toBe(upper);
    expect(wenckebach.svFactor).toBeLessThan(1);
    const ddd = rhythmEffect(avb3(r, 'DDD', 100), upper + 60, 1, 0, 37);
    expect(ddd.pacingBlock).toBe('2:1');
    expect(ddd.hr).toBe((upper + 60) / 2);
    expect(ddd.svFactor).toBe(1);
    const escape = r.patient.p.adv.rhythm.avbEscape;
    const vviLow = rhythmEffect(avb3(r, 'VVI', escape - 20), 140, 1, 0, 37);
    expect(vviLow.paced).toBe(false);
    expect(vviLow.hr).toBeGreaterThan(escape - 20);
    const vvi = rhythmEffect(avb3(r, 'VVI', 120), 140, 1, 0, 37);
    expect(vvi.paced).toBe(true);
    expect(vvi.hr).toBe(120);
    expect(vvi.svFactor).toBeLessThan(1);
  });
});

describe('Eigen controle: elk gemodelleerd middel geeft na de opdracht een effect in de verwachte richting', () => {
  type Key = 'hr' | 'map' | 'cvp' | 'ci' | 'svr' | 'sedation' | 'rr' | 'urine' | 'ph' | 'hb' | 'fib' | 'plt' | 'factor' | 'heparin' | 'txa';
  const read = (r: ScenarioRunner): Record<Key, number> => {
    const o = r.patient.out;
    const c = r.patient.coag;
    return { hr: o.hr, map: o.map, cvp: o.cvp, ci: o.ci, svr: o.svr, sedation: o.sedation, rr: o.rr, urine: r.patient.urineRate, ph: o.ph, hb: o.hb, fib: c.fib, plt: c.plt, factor: c.factor, heparin: c.heparin, txa: c.txa };
  };
  // General pharmacological direction. Since round 6b-A.2 also amiodarone on the sinus rate (V51) and the adrenaline
  // bolus on the heart rate at every age, the infant included (V52).
  const EXPECT: Record<string, Partial<Record<Key, 1 | -1>>> = {
    noradrenaline: { map: 1, svr: 1 }, adrenaline: { hr: 1, map: 1, ci: 1 }, vasopressine: { map: 1, svr: 1 }, dobutamine: { ci: 1, hr: 1 },
    milrinon: { ci: 1, svr: -1 }, nitroglycerine: { cvp: -1, map: -1 }, propofol: { map: -1, sedation: 1 }, midazolam: { sedation: 1 },
    morfine: { sedation: 1 }, fentanyl: { sedation: 1 }, furosemide: { urine: 1 }, bicarbonaat: { ph: 1 }, adrenaline_bolus: { map: 1, hr: 1 },
    amiodaron: { map: -1, hr: -1 }, calcium: { map: 1 }, metoprolol: { hr: -1 }, kristalloid: { cvp: 1, hb: -1 }, colloid: { cvp: 1 }, ery: { hb: 1 },
    protamine: { heparin: -1 }, tranexaminezuur: { txa: 1 }, fibrinogeen: { fib: 1 }, pcc: { factor: 1 }, ffp: { factor: 1 }, plt: { plt: 1 },
  };
  const SPONT: Record<string, Partial<Record<Key, 1 | -1>>> = { morfine: { rr: -1 }, fentanyl: { rr: -1 }, midazolam: { rr: -1 }, rocuronium: { rr: -1 } };
  const T = 120;
  function check(id: string, ids: string[], opts: { spont?: boolean; pre?: RunnerAction[] } = {}) {
    for (const item of ids) {
      const a = freeRun(id);
      const b = freeRun(id);
      for (const x of opts.pre ?? []) { a.act(x); b.act(x); }
      a.runFor(T);
      b.runFor(T);
      const f = FORMULARY.find((x) => x.id === item)!;
      const info = modelInfo(item, a);
      const running = f.kind === 'infusion' ? a.patient.drugs[item as keyof typeof DRUGS].rate : 0;
      const dose = info ? (running > 0 ? Math.min(info.usual[1], running * 2) : (info.usual[0] + info.usual[1]) / 2) : 0;
      const act: RunnerAction = f.kind === 'fluid' ? { type: 'fluid_bolus', fluid: item as never, volumeMl: Math.round(a.weightKg * 7), durationS: 600 }
        : f.kind === 'infusion' ? { type: 'infusion_set', drug: item as never, dose } : { type: 'drug_bolus', drug: item as never, dose };
      a.act(act);
      a.step();
      b.step();
      const order = a.orders[a.orders.length - 1]!;
      while (order.startedAt === null) { a.step(); b.step(); }
      // The order starts after its register time, not before.
      expect(order.startedAt - order.t, `${id} ${item}`).toBeGreaterThanOrEqual(order.prefilled ? delays.prefilled : Math.min(delays.infusionChange, delays.bolus, delays.fluid) - 1);
      const judge = order.startedAt + (act.type === 'drug_bolus' ? 60 : 300);
      while (a.t < judge) { a.step(); b.step(); }
      expect(a.patient.arrest.active || b.patient.arrest.active, `${id} ${item}: geen arrest`).toBe(false);
      const va = read(a);
      const vb = read(b);
      const exp = { ...EXPECT[item], ...(opts.spont ? SPONT[item] : {}) };
      for (const [k, sign] of Object.entries(exp) as [Key, 1 | -1][]) {
        const d = va[k] - vb[k];
        expect(Math.sign(d) === sign && Math.abs(d) > 1e-3, `${id} ${item}: ${k} ${sign > 0 ? 'omhoog' : 'omlaag'} verwacht, verschil ${d.toFixed(3)}`).toBe(true);
      }
    }
  }
  const hemo = ['noradrenaline', 'adrenaline', 'vasopressine', 'dobutamine', 'milrinon', 'nitroglycerine', 'propofol', 'midazolam', 'morfine', 'fentanyl', 'furosemide', 'bicarbonaat', 'adrenaline_bolus', 'amiodaron', 'calcium', 'metoprolol', 'kristalloid', 'colloid', 'ery'];
  it('volwassene, beademd (V1)', () => check('V1', hemo), 60000);
  it('zuigeling met AV-blok, DDD die de boezems volgt (K6)', () => check('K6', hemo, { pre: [{ type: 'pacing_set', mode: 'DDD', rate: 100 }] }), 60000);
  it('stolling en bloed (V7)', () => check('V7', ['protamine', 'tranexaminezuur', 'fibrinogeen', 'pcc', 'ffp', 'plt', 'ery', 'kristalloid']), 60000);
  it('spontaan ademend: opioïden, sedativa en spierverslapper remmen de ademhaling (V6)', () => check('V6', ['morfine', 'fentanyl', 'midazolam', 'rocuronium'], { spont: true }), 60000);
});
