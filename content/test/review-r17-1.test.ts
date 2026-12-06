// Review R17.1 (issue #58): the proofs of the reviewer as tests. Each test failed on 60f9236 (the reviewed commit)
// before the fix. Screen-level proofs (B2, B5 in the browser, B7 drawing, B8) are in e2e/run.mjs, block "R17.1 review".
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildDebrief, scoreRun } from '@dsim/scoring';
import { handoverView, replay, ScenarioRunner, ScenarioSchema, type RunLog, type Scenario } from '@dsim/scenario';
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
