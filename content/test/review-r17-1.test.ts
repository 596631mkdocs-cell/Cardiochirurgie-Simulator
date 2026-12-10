// Review R17.1 (issue #58): the proofs of the reviewer as tests. Each test failed on 60f9236 (the reviewed commit)
// before the fix. Screen-level proofs (B2, B5 in the browser, B7 drawing, B8) are in e2e/run.mjs, block "R17.1 review".
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildDebrief, scoreRun } from '@dsim/scoring';
import { handoverText, handoverView, prepareWhatIf, replay, ScenarioRunner, ScenarioSchema, whatIf, type RunLog, type Scenario } from '@dsim/scenario';
import { scenarioById } from '../index';
import { pumpRows } from '../../apps/web/src/icu/bedcare';

const sc = (id: string) => structuredClone(scenarioById(id) as Scenario);
const fixture = (name: string) => JSON.parse(readFileSync(new URL(`./reference/${name}`, import.meta.url), 'utf8')) as RunLog;

describe('Review R17.1', () => {
  it('B1: een runlog van main (intrekken en opnieuw voorschrijven) speelt bit voor bit na', () => {
    const log = fixture('review-r17-1-b1-runlog.json');
    const rep = replay(sc('V1'), log);
    expect(rep.hash).toBe('0e5a394ca26fb0');
    expect(rep.identical).toBe(true);
    // As on main: the second order is a change of the pump the first one would have started, ready at t = 40 s.
    const second = rep.runner.orders[1]!;
    expect(second.kind).toBe('infuus_wijzigen');
    expect(second.startedAt).toBe(40);
  });

  it('B3: de propofol die bij reïntubatie start, krijgt een vrij lumen en kan op stand-by en weer hervat', () => {
    const r = new ScenarioRunner(sc('V6'));
    r.act({ type: 'reintubate' });
    r.runFor(5);
    expect(r.snap.infusions.propofol).toBeGreaterThan(0);
    const dose = r.snap.infusions.propofol!;
    expect(r.lumenOf('propofol')).toBe('cvc/distaal');
    expect(pumpRows(r).find((x) => x.id === 'propofol')!.lumen).toMatch(/lumen distaal/);
    r.act({ type: 'infusion_set', drug: 'propofol', dose: 0, standby: true });
    r.runFor(120);
    expect(r.log.some((l) => /Stand-by niet uitgevoerd/.test(l.text))).toBe(false);
    expect(r.snap.infusions.propofol ?? 0).toBe(0);
    expect(r.standbyDose('propofol')).toBe(dose);
    expect(r.lumenOf('propofol')).toBe('cvc/distaal');
    r.act({ type: 'infusion_set', drug: 'propofol', dose });
    r.runFor(120);
    expect(r.snap.infusions.propofol).toBe(dose);
    expect(r.lumenOf('propofol')).toBe('cvc/distaal');
  });

  it('B4: een stand-by is voor runlog, herkenning, score en modelgrenzen een dosis van nul, wat er ook ingevuld is', () => {
    const out = [0, 0.2, 100].map((d) => {
      const s = sc('V1');
      const r = new ScenarioRunner(s);
      r.runFor(100);
      r.act({ type: 'infusion_set', drug: 'noradrenaline', dose: d, standby: true });
      r.runFor(60);
      r.finish();
      const score = scoreRun(s, r);
      return { harmful: JSON.stringify(score.harmful), oom: r.outOfModel.length, snap: JSON.stringify(r.snap), dose: (r.runlog.actions[0]!.action as { dose: number }).dose, hash: r.runlog.outcome_hash };
    });
    expect(out[0]!.harmful).toBe('[]');
    for (const o of out) {
      expect(o.dose).toBe(0);
      expect(o.harmful).toBe(out[0]!.harmful);
      expect(o.oom).toBe(0);
      expect(o.snap).toBe(out[0]!.snap);
      expect(o.hash).toBe(out[0]!.hash);
    }
  });

  it('B5: een aanwijzing tijdens pauze wordt meteen gegeven en vastgelegd, ook als de run daarna direct eindigt', () => {
    const s = sc('V1');
    const r = new ScenarioRunner(s);
    r.runFor(100);
    r.requestClue();
    expect(r.cluesGiven().length).toBe(1);
    expect(r.queued().length).toBe(0);
    r.finish();
    expect(r.runlog.actions.map((a) => a.action.type)).toEqual(['clue_request']);
    const d = buildDebrief(s, r, scoreRun(s, r));
    expect(d.clueRequests.map((c) => c.text)).toEqual(['Aanwijzing gevraagd om 1:40']);
    const rep = replay(s, structuredClone(r.runlog));
    expect(rep.identical).toBe(true);
    expect(rep.runner.cluesGiven()).toEqual(r.cluesGiven());
    // Pressed during the run: the same, given at the time of the press.
    const r2 = new ScenarioRunner(sc('V1'));
    r2.runFor(30);
    r2.requestClue();
    r2.runFor(30);
    r2.finish();
    const rep2 = replay(sc('V1'), structuredClone(r2.runlog));
    expect(rep2.runner.cluesGiven()).toEqual(r2.cluesGiven());
    expect(r2.cluesGiven()[0]!.t).toBe(30);
  });

  it('B6: een ingetrokken start geeft zijn lumen meteen vrij, binnen één stap en één stap uit elkaar', () => {
    for (const gap of [0, 1]) {
      const r = new ScenarioRunner(sc('V1'));
      r.act({ type: 'infusion_set', drug: 'dobutamine', dose: 5 });
      r.runFor(5);
      r.act({ type: 'order_cancel', orderId: r.orders[0]!.id });
      if (gap) r.step();
      r.act({ type: 'infusion_set', drug: 'milrinon', dose: 0.3 });
      r.runFor(600);
      expect(r.lumenOf('milrinon'), `gap ${gap}`).toBe('cvc/proximaal');
      expect(r.lumenOf('dobutamine'), `gap ${gap}`).toBe(null);
    }
  });

  it('B7: tijdens het wachten op hervatten blijft de pomp in het overzicht, met zijn lumen; ingetrokken hervatten is weer stand-by', () => {
    const r = new ScenarioRunner(sc('V1'));
    r.act({ type: 'infusion_set', drug: 'noradrenaline', dose: 0, standby: true });
    r.runFor(60);
    const sb = pumpRows(r).find((x) => x.id === 'noradrenaline');
    expect(sb).toMatchObject({ state: 'stand-by', dose: 0.06 });
    r.act({ type: 'infusion_set', drug: 'noradrenaline', dose: 0.06 });
    r.runFor(5);
    const waiting = pumpRows(r).find((x) => x.id === 'noradrenaline');
    expect(waiting).toMatchObject({ state: 'hervat', dose: 0.06 });
    expect(waiting!.lumen).toMatch(/lumen distaal/);
    expect(waiting!.resumeAt).toBe(r.orders[1]!.readyAt);
    r.act({ type: 'order_cancel', orderId: r.orders[1]!.id });
    r.step();
    expect(pumpRows(r).find((x) => x.id === 'noradrenaline')).toMatchObject({ state: 'stand-by', dose: 0.06 });
    r.act({ type: 'infusion_set', drug: 'noradrenaline', dose: 0.06 });
    r.runFor(120);
    expect(pumpRows(r).find((x) => x.id === 'noradrenaline')).toMatchObject({ state: 'loopt', dose: 0.06 });
  });

  it('B9: een casus waarvan het OK-verslag pacedraden noemt zonder pacedraden in het model, laadt niet; de casussen laden', () => {
    const raw = sc('K6') as unknown as { patient: { initial: { pacingWires?: boolean } }; access: { kind: string }[] };
    raw.patient.initial.pacingWires = false;
    raw.access = raw.access.filter((a) => a.kind !== 'pacedraden');
    const res = ScenarioSchema.safeParse(raw);
    expect(res.success).toBe(false);
    expect(JSON.stringify(res.error?.issues)).toMatch(/pacedraden/);
    for (const id of ['V1', 'V2', 'V3', 'V4', 'V5', 'V6', 'V7', 'V8', 'K1', 'K6', 'K7']) expect(ScenarioSchema.safeParse(sc(id)).success, id).toBe(true);
  });

  it('B10: sjablonen in de vraag en de voorgeschiedenis worden ingevuld met de start-MAP van de monitor', () => {
    const raw = sc('V1') as unknown as { handover: { question: string }; history: { conditions: string[] } };
    raw.handover.question = 'Wat vind je van de MAP van {map}?';
    raw.history.conditions.push('Start-MAP {map}');
    const r = new ScenarioRunner(ScenarioSchema.parse(raw) as Scenario);
    const ps = handoverView(r).paragraphs;
    const map = String(Math.round(r.display.map));
    expect(ps.join(' ')).not.toMatch(/[{}]/);
    expect(ps[ps.length - 1]).toBe(`Wat vind je van de MAP van ${map}?`);
    expect(ps[1]).toContain(`Start-MAP ${map}`);
  });

  it('B11: K7 noemt de gemeten temperatuur en de stijging als iets van vóór de dienst, niet als lopende trend', () => {
    const r = new ScenarioRunner(sc('K7'));
    const reason = handoverView(r).reason;
    expect(reason).not.toMatch(/loopt op/);
    expect(reason).toMatch(/opgelopen; nu 37,9 °C/);
    const t0 = r.snap.temp;
    r.runFor(300);
    expect(r.snap.temp).toBe(t0);
  });
});

// Two blind counter-readings of the fix (tegenlezing A and B, 6 December); each test failed on 603fe36.
describe('Tegenlezing herstel R17.1', () => {
  it('A T1: wat-als werkt als de run eindigt met een aanwijzing in de gepauzeerde laatste stap', () => {
    const s = sc('V1');
    const r = new ScenarioRunner(s);
    r.act({ type: 'infusion_set', drug: 'milrinon', dose: 0.3 });
    r.runFor(100);
    r.requestClue();
    r.finish();
    const prep = prepareWhatIf(s, structuredClone(r.runlog));
    expect(prep.ok).toBe(true);
    if (!prep.ok) return;
    for (const change of [{ kind: 'weglaten', index: 0 }, { kind: 'dosis', index: 0, value: 0.5 }, { kind: 'verplaatsen', index: 0, step: 50 }] as const) {
      const w = whatIf(prep.base, change);
      expect(w.ok, JSON.stringify(change)).toBe(true);
      if (!w.ok) continue;
      expect(w.flags.some((f) => f.index === 1), JSON.stringify(change)).toBe(false);
      expect(w.runner.cluesGiven()).toEqual(w.original.cluesGiven());
    }
  });

  it('A T2: een propofolopdracht die bij de reïntubatie nog wacht, volgt de directe start (boekhouding = uitvoering)', () => {
    // A: a new syringe of 1 ordered just before the reintubation runs after it; stand-by keeps 1.
    const a = new ScenarioRunner(sc('V6'));
    a.act({ type: 'infusion_set', drug: 'propofol', dose: 1 });
    a.step();
    a.act({ type: 'reintubate' });
    a.runFor(900);
    expect(a.snap.infusions.propofol).toBe(1);
    a.act({ type: 'infusion_set', drug: 'propofol', dose: 0, standby: true });
    a.runFor(120);
    expect(a.standbyDose('propofol')).toBe(1);
    // B: a stand-by that waits during a reintubation keeps the dose of the reintubation, with its lumen.
    const b = new ScenarioRunner(sc('V6'));
    b.act({ type: 'reintubate' });
    b.runFor(5);
    const dose = b.snap.infusions.propofol!;
    b.act({ type: 'infusion_set', drug: 'propofol', dose: 0, standby: true });
    b.step();
    b.act({ type: 'reintubate' });
    b.runFor(600);
    expect(b.snap.infusions.propofol ?? 0).toBe(0);
    expect(b.standbyDose('propofol')).toBe(dose);
    expect(b.lumenOf('propofol')).toBe('cvc/distaal');
    // C2: a stop that waits during the reintubation stops it; a later stand-by is refused.
    const c = new ScenarioRunner(sc('V6'));
    c.act({ type: 'reintubate' });
    c.runFor(60);
    c.act({ type: 'infusion_set', drug: 'propofol', dose: 0 });
    c.step();
    c.act({ type: 'reintubate' });
    c.runFor(600);
    expect(c.snap.infusions.propofol ?? 0).toBe(0);
    c.act({ type: 'infusion_set', drug: 'propofol', dose: 0, standby: true });
    c.runFor(120);
    expect(c.standbyDose('propofol')).toBe(null);
    expect(c.log.some((l) => /Stand-by niet uitgevoerd: Propofol loopt niet/.test(l.text))).toBe(true);
  });

  it('A T3: K7 zegt nergens op het overdrachtsscherm dat de temperatuur "loopt op"', () => {
    const r = new ScenarioRunner(sc('K7'));
    const v = handoverView(r);
    for (const text of [handoverText(sc('K7')), ...v.paragraphs]) expect(text).not.toMatch(/loopt op/i);
  });

  it('A T5: pacedraden onder elke naam, in verslag en verhaal, moeten bij het model passen; beide richtingen', () => {
    type Raw = { patient: { story: string; initial: { pacingWires?: boolean } }; access: { kind: string }[]; or_report: Record<string, string> };
    const noWires = () => {
      const raw = sc('K6') as unknown as Raw;
      raw.patient.initial.pacingWires = false;
      raw.access = raw.access.filter((a) => a.kind !== 'pacedraden');
      return raw;
    };
    for (const name of ['pacemakerdraden', 'pacing-draden', 'epicardiale draden']) {
      const raw = noWires();
      for (const k of Object.keys(raw.or_report)) raw.or_report[k] = raw.or_report[k]!.replace(/pacedraden/gi, name);
      raw.patient.story = raw.patient.story.replace(/pacedraden/gi, name);
      expect(ScenarioSchema.safeParse(raw).success, name).toBe(false);
    }
    // Only the story names them.
    const story = noWires();
    for (const k of Object.keys(story.or_report)) story.or_report[k] = story.or_report[k]!.replace(/[^.;]*pacedraden[^.;]*[.;]?/gi, '');
    expect(ScenarioSchema.safeParse(story).success).toBe(false);
    // The other way: the model has wires, the report names none.
    const silent = sc('V1') as unknown as Raw;
    for (const k of Object.keys(silent.or_report)) silent.or_report[k] = silent.or_report[k]!.replace(/[^.;]*pacedraden[^.;]*[.;]?/gi, '');
    silent.patient.story = silent.patient.story.replace(/[^.;]*pacedraden[^.;]*[.;]?/gi, '');
    const res = ScenarioSchema.safeParse(silent);
    expect(res.success).toBe(false);
    expect(JSON.stringify(res.error?.issues)).toMatch(/noemt ze niet/);
  });

  it('A T6: een stop op een pomp in stand-by houdt rij en lumen tot de verpleegkundige stopt', () => {
    const r = new ScenarioRunner(sc('V1'));
    r.act({ type: 'infusion_set', drug: 'noradrenaline', dose: 0, standby: true });
    r.runFor(60);
    r.act({ type: 'infusion_set', drug: 'noradrenaline', dose: 0 });
    r.step();
    const stop = r.orders[r.orders.length - 1]!;
    expect(pumpRows(r).find((x) => x.id === 'noradrenaline')).toMatchObject({ state: 'stopt', stopAt: stop.readyAt });
    expect(r.lumenOf('noradrenaline')).toBe('cvc/distaal');
    r.act({ type: 'infusion_set', drug: 'milrinon', dose: 0.3 });
    r.step();
    expect(r.lumenOf('milrinon')).toBe('cvc/proximaal');
    r.runFor(120);
    expect(pumpRows(r).find((x) => x.id === 'noradrenaline')).toBeUndefined();
    expect(r.lumenOf('noradrenaline')).toBe(null);
  });

  it('B T2: reïntubatie en intrekken in één stap geven propofol in beide volgordes een lumen', () => {
    for (const order of ['reint-eerst', 'intrek-eerst']) {
      const r = new ScenarioRunner(sc('V6'));
      r.act({ type: 'infusion_set', drug: 'milrinon', dose: 0.3 });
      r.runFor(5);
      const cancel = { type: 'order_cancel', orderId: r.orders[0]!.id } as const;
      if (order === 'reint-eerst') { r.act({ type: 'reintubate' }); r.act(cancel); } else { r.act(cancel); r.act({ type: 'reintubate' }); }
      r.step();
      expect(r.lumenOf('propofol'), order).toMatch(/^cvc\//);
      r.runFor(600);
      expect(r.lumenOf('propofol'), order).toMatch(/^cvc\//);
    }
  });

  it('B T5: een pomp zonder lumen krijgt er een zodra er een vrijkomt, in elke volgorde', () => {
    // 1: in one step, first milrinon, then withdraw dobutamine (which held the last lumen).
    const a = new ScenarioRunner(sc('V1'));
    a.act({ type: 'infusion_set', drug: 'dobutamine', dose: 5 });
    a.runFor(5);
    a.act({ type: 'infusion_set', drug: 'milrinon', dose: 0.3 });
    a.act({ type: 'order_cancel', orderId: a.orders[0]!.id });
    a.runFor(600);
    expect(a.lumenOf('milrinon')).toBe('cvc/proximaal');
    // 2: both run, dobutamine is stopped: milrinon gets its lumen within the step the stop is carried out.
    const b = new ScenarioRunner(sc('V1'));
    b.act({ type: 'infusion_set', drug: 'dobutamine', dose: 5 });
    b.act({ type: 'infusion_set', drug: 'milrinon', dose: 0.3 });
    b.runFor(400);
    expect(b.lumenOf('milrinon')).toBe(null);
    b.act({ type: 'infusion_set', drug: 'dobutamine', dose: 0 });
    b.runFor(200);
    expect(b.snap.infusions.dobutamine ?? 0).toBe(0);
    expect(b.lumenOf('milrinon')).toBe('cvc/proximaal');
  });

  it('B T6: stand-by, stop opdragen en intrekken: rij en lumen blijven; hervat, wijziging en ingetrokken hervatting: de rij blijft', () => {
    const r = new ScenarioRunner(sc('V1'));
    r.act({ type: 'infusion_set', drug: 'noradrenaline', dose: 0, standby: true });
    r.runFor(60);
    r.act({ type: 'infusion_set', drug: 'noradrenaline', dose: 0 });
    r.runFor(3);
    expect(pumpRows(r).find((x) => x.id === 'noradrenaline')).toMatchObject({ state: 'stopt' });
    expect(r.lumenOf('noradrenaline')).toBe('cvc/distaal');
    r.act({ type: 'order_cancel', orderId: r.orders[1]!.id });
    r.runFor(3);
    expect(pumpRows(r).find((x) => x.id === 'noradrenaline')).toMatchObject({ state: 'stand-by', dose: 0.06, lumen: expect.stringMatching(/lumen distaal/) });
    r.act({ type: 'infusion_set', drug: 'noradrenaline', dose: 0.06 });
    r.runFor(400);
    expect(r.lumenOf('noradrenaline')).toBe('cvc/distaal');
    const q = new ScenarioRunner(sc('V1'));
    q.act({ type: 'infusion_set', drug: 'noradrenaline', dose: 0, standby: true });
    q.runFor(60);
    q.act({ type: 'infusion_set', drug: 'noradrenaline', dose: 0.09 });
    q.step();
    q.act({ type: 'infusion_set', drug: 'noradrenaline', dose: 0.03 });
    q.step();
    q.act({ type: 'order_cancel', orderId: q.orders[1]!.id });
    for (let i = 0; i < 120 && (q.snap.infusions.noradrenaline ?? 0) === 0; i++) {
      q.step();
      expect(pumpRows(q).find((x) => x.id === 'noradrenaline'), `t ${q.t}`).toBeDefined();
    }
    expect(q.snap.infusions.noradrenaline).toBe(0.03);
  });

  it('B T7: reïntubatie tussen opdrachten van propofol volgt wat aan bed gebeurt; op een pomp in stand-by loopt hij weer', () => {
    // A stand-by that waits during a second reintubation keeps the dose and the row.
    const a = new ScenarioRunner(sc('V6'));
    a.act({ type: 'reintubate' });
    a.runFor(30);
    a.act({ type: 'infusion_set', drug: 'propofol', dose: 0, standby: true });
    a.runFor(3);
    a.act({ type: 'reintubate' });
    a.runFor(200);
    expect(a.standbyDose('propofol')).toBe(a.patient.p.drugs.propofol.doseLow * 2);
    expect(pumpRows(a).find((x) => x.id === 'propofol')).toMatchObject({ state: 'stand-by' });
    // A new syringe of 3 that waits during a reintubation: stand-by keeps 3.
    const b = new ScenarioRunner(sc('V6'));
    b.act({ type: 'infusion_set', drug: 'propofol', dose: 3 });
    b.step();
    b.act({ type: 'reintubate' });
    b.runFor(400);
    expect(b.snap.infusions.propofol).toBe(3);
    b.act({ type: 'infusion_set', drug: 'propofol', dose: 0, standby: true });
    b.runFor(120);
    expect(b.standbyDose('propofol')).toBe(3);
    // A reintubation on a pump on stand-by: it runs again, no stand-by left.
    const c = new ScenarioRunner(sc('V6'));
    c.act({ type: 'reintubate' });
    c.runFor(30);
    c.act({ type: 'infusion_set', drug: 'propofol', dose: 0, standby: true });
    c.runFor(120);
    c.act({ type: 'reintubate' });
    c.runFor(5);
    expect(c.standbyDose('propofol')).toBe(null);
    expect(pumpRows(c).find((x) => x.id === 'propofol')).toMatchObject({ state: 'loopt' });
  });

  it('B T8: "geen pacedraden" bij een model met pacedraden laadt niet; zonder pacedraden laadt het wel', () => {
    type Raw = { patient: { story: string; initial: { pacingWires?: boolean } }; access: { kind: string }[]; or_report: Record<string, string> };
    const deny = (raw: Raw) => {
      for (const k of Object.keys(raw.or_report)) raw.or_report[k] = raw.or_report[k]!.replace(/[^.;]*pacedraden[^.;]*[.;]?/gi, '');
      raw.patient.story = raw.patient.story.replace(/[^.;]*pacedraden[^.;]*[.;]?/gi, '');
      raw.or_report.particulars = `${raw.or_report.particulars} Geen pacedraden achtergelaten.`;
      return raw;
    };
    const withWires = deny(sc('V1') as unknown as Raw);
    expect(ScenarioSchema.safeParse(withWires).success).toBe(false);
    const without = deny(sc('V1') as unknown as Raw);
    without.patient.initial.pacingWires = false;
    without.access = without.access.filter((a) => a.kind !== 'pacedraden');
    expect(ScenarioSchema.safeParse(without).success).toBe(true);
  });

  it('B T3: K7 noemt in het verhaal geen vast temperatuurgetal dat van de patiëntvariant kan afwijken', () => {
    expect(handoverText(sc('K7'))).not.toMatch(/\d+,\d\s*°C/);
  });
});
