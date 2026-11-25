// Ronde 5, overleg en team die meebewegen: acceptatiecriteria E1–E4 (docs/rondeplan.md). Het belvenster, de
// opdrachtenlijst en de debrief staan ook in e2e/run.mjs.
import { describe, expect, it } from 'vitest';
import { findBlindTerms, heardRequest, heardValues, replay, REPORT_LABEL, ScenarioRunner, TEAM_ROLES, teamFor, type ReportKey, type RunnerAction, type Sbar } from '@dsim/scenario';
import { defaultRegister } from '@dsim/parameters';
import { buildDebrief, scoreRun } from '@dsim/scoring';
import { SCENARIOS, scenarioById } from '../index';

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
/** Run until the monitor shows a condition (or the limit). */
function runTo(r: ScenarioRunner, cond: (r: ScenarioRunner) => boolean, limit: number) {
  while (r.status === 'running' && r.t < limit && !cond(r)) r.step();
  return r;
}
const phone = (r: ScenarioRunner, who: string) => r.log.filter((l) => l.ref === `telefoon:${who}`).at(-1);
/** What the monitor shows now, in SBAR words: the values a careful caller would read out. */
function readOut(r: ScenarioRunner, keys: ReportKey[], change: Partial<Record<ReportKey, number>> = {}): string {
  const d = r.display;
  const v: Record<ReportKey, number | null> = { map: d.map, hr: d.hr, cvp: d.cvp, pap: d.pap, spo2: d.spo2, drain: d.drainMlH, rr: d.rr };
  const word: Record<ReportKey, string> = { map: 'MAP', hr: 'HF', cvp: 'CVD', pap: 'PAP', spo2: 'saturatie', drain: 'drains', rr: 'ademfrequentie' };
  return keys.map((k) => `${word[k]} ${Math.round(change[k] ?? v[k] ?? 0)}${k === 'drain' ? ' mL/u' : ''}`).join(', ');
}
const sbar = (values: string, r = 'Wat adviseer je?'): Sbar => ({ s: `Ik bel over de patiënt: ${values}`, b: 'Dag 0 na hartchirurgie', a: 'Ik maak me zorgen', r });

describe('E1: de collega weet alleen wat jij vertelt', () => {
  it('de SBAR-lezer herkent gangbare schrijfwijzen van de waarden', () => {
    const h = (s: string) => heardValues({ s, b: '', a: '', r: '' });
    expect(h('MAP 52, HF 118, CVD 15, drains 20 mL/u')).toEqual({ map: 52, hr: 118, cvp: 15, drain: 20 });
    expect(h('bloeddruk 85/50').map).toBeCloseTo(61.7, 1);
    expect(h('RR 90/60').map).toBeCloseTo(70, 5);
    expect(h('tensie 100/55').map).toBeCloseTo(70, 5);
    expect(h('MAP van 60').map).toBe(60);
    expect(h('de MAP is 58 mmHg').map).toBe(58);
    expect(h('gemiddelde druk 57').map).toBe(57);
    for (const s of ['hartfrequentie 140', 'pols 140', 'frequentie 140', 'HR 140', 'HF van 140']) expect(h(s).hr, s).toBe(140);
    // "AF" is ademfrequentie below 100/min; a higher number is the ventricular rate in atrial fibrillation.
    expect(h('AF 28').rr).toBe(28);
    expect(h('AF 175/min').hr).toBe(175);
    expect(h('ademfrequentie 32').rr).toBe(32);
    for (const s of ['sat 88', 'saturatie 88%', 'SpO2 88', 'sat van 88']) expect(h(s).spo2, s).toBe(88);
    for (const s of ['CVD 14', 'CVP 14', 'CVD van 14']) expect(h(s).cvp, s).toBe(14);
    expect(h('CVD 12,5').cvp).toBe(12.5);
    expect(h('PAP 45/25').pap).toBeCloseTo(31.7, 1);
    expect(h('PAP 35').pap).toBe(35);
    for (const s of ['drains 250 mL/u', 'drainproductie 250', 'drains 250 ml per uur', '250 mL/u uit de drains']) expect(h(s).drain, s).toBe(250);
    for (const s of ['drains gestopt', 'de drains zijn stil', 'geen drainproductie meer']) expect(h(s).drain, s).toBe(0);
    expect(h('Dag 0 na VSD-sluiting, 5 maanden')).toEqual({});
  });

  it('de SBAR-lezer herkent het verzoek: komen, advies of akkoord met een behandeling', () => {
    expect(heardRequest('Kun je komen?').come).toBe(true);
    expect(heardRequest('Graag direct beoordelen, re-exploratie?')).toMatchObject({ come: true, proposals: ['heroperatie'] });
    expect(heardRequest('Kom direct, resternotomie?')).toMatchObject({ come: true, proposals: ['resternotomie'] });
    expect(heardRequest('Wat adviseer je?')).toMatchObject({ come: false, advice: true, proposals: [] });
    expect(heardRequest('Akkoord met noradrenaline?').proposals).toEqual(['vasopressor']);
    expect(heardRequest('Mag ik vullen?').proposals).toEqual(['vocht']);
    expect(heardRequest('Akkoord met DDD 140?').proposals).toEqual(['pacing']);
    expect(heardRequest('Cardioversie?').proposals).toEqual(['cardioversie']);
    expect(heardRequest('Advies over inotropie en ondersteuning')).toMatchObject({ advice: true, proposals: ['inotropie', 'ondersteuning'] });
    expect(heardRequest('Akkoord met furosemide?').proposals).toEqual(['diureticum']);
    expect(heardRequest('zie boven')).toMatchObject({ come: false, advice: false, proposals: [] });
  });

  it('V2: met de kernwaarden hoort de collega wat je zegt en gebruikt je getallen; zonder CVD volgt een wedervraag', () => {
    const r = runTo(new ScenarioRunner(sc('V2')), (x) => x.display.cvp >= 12 && x.display.map < 65, 1500);
    const keys = r.kernwaarden();
    expect(keys).toEqual(expect.arrayContaining(['map', 'hr', 'spo2', 'cvp']));
    const t = r.t;
    r.act({ type: 'call', who: 'supervisor', sbar: sbar(readOut(r, keys)) });
    r.runFor(60);
    const full = r.consults.at(-1)!;
    expect(full.kind).toBe('advies');
    expect(full.missing).toEqual([]);
    expect(full.wrong).toEqual([]);
    expect(full.text).toContain(`CVD van ${Math.round(full.heard.cvp!)}`);
    expect(full.reasoned).toBe(true);
    // The same call without the CVD: the colleague cannot judge it and asks, without advice.
    const r2 = runTo(new ScenarioRunner(sc('V2')), (x) => x.t >= t, 1500);
    r2.act({ type: 'call', who: 'supervisor', sbar: sbar(readOut(r2, keys.filter((k) => k !== 'cvp'))) });
    r2.runFor(60);
    const c2 = r2.consults.at(-1)!;
    expect(c2.kind).toBe('wedervraag');
    expect(c2.missing).toEqual(['cvp']);
    expect(c2.text).toMatch(/CVD/);
    expect(c2.text).not.toMatch(/tamponade|echo|volume/i);
  });

  it('V2: een verkeerd genoemde waarde stuurt het advies en staat in de debrief naast de monitorwaarde', () => {
    const r = runTo(new ScenarioRunner(sc('V2')), (x) => x.display.cvp >= 12 && x.display.map < 65, 1500);
    const shown = Math.round(r.display.cvp);
    r.act({ type: 'call', who: 'supervisor', sbar: sbar(readOut(r, r.kernwaarden(), { cvp: 5 })) });
    r.runFor(60);
    const c = r.consults.at(-1)!;
    expect(c.wrong).toEqual(['cvp']);
    expect(c.heard.cvp).toBe(5);
    expect(c.reasoned).toBe(false);
    expect(c.text).not.toMatch(/tamponade/i);
    const d = buildDebrief(sc('V2'), r, scoreRun(sc('V2'), r));
    const line = d.consults.flatMap((x) => x.wrong).join(' ');
    expect(line).toContain(`${REPORT_LABEL.cvp}: jij 5, monitor ${shown}`);
  });

  it('het antwoord volgt de waarden die je noemt, niet de monitor', () => {
    const a = runUntil('V1', [], 300);
    const keys = a.kernwaarden();
    a.act({ type: 'call', who: 'supervisor', sbar: sbar(readOut(a, keys, { map: 90 })) });
    a.runFor(40);
    const b = runUntil('V1', [], 300);
    b.act({ type: 'call', who: 'supervisor', sbar: sbar(readOut(b, keys, { map: 48 })) });
    b.runFor(40);
    expect(phone(a, 'supervisor')!.text).not.toBe(phone(b, 'supervisor')!.text);
    expect(phone(b, 'supervisor')!.text).toMatch(/MAP (van )?48/);
  });

  it('V1: de collega antwoordt op je voorstel: akkoord, bezwaar of neutraal, volgens de casus en wat je al deed', () => {
    const ask = (proposal: string, before: Step[] = []) => {
      const r = runUntil('V1', before, 240);
      r.act({ type: 'call', who: 'supervisor', sbar: sbar(readOut(r, r.kernwaarden()), proposal) });
      r.runFor(40);
      return r.consults.at(-1)!;
    };
    const furo = ask('Akkoord met furosemide?');
    expect(furo.verdicts).toEqual([{ proposal: 'diureticum', verdict: 'bezwaar' }]);
    expect(ask('Mag ik vullen?').verdicts).toEqual([{ proposal: 'vocht', verdict: 'akkoord' }]);
    expect(ask('Akkoord met noradrenaline?').verdicts[0]?.verdict).toBe('bezwaar');
    // After a fluid bolus the same proposal no longer goes against the case.
    expect(ask('Akkoord met noradrenaline?', [{ t: 60, action: { type: 'fluid_bolus', fluid: 'kristalloid', volumeMl: 500, durationS: 600 } }]).verdicts[0]?.verdict).not.toBe('bezwaar');
    expect(ask('Mag ik koelen?').verdicts).toEqual([{ proposal: 'koelen', verdict: 'neutraal' }]);
  });

  it('zonder herkenbare vraag volgt een wedervraag', () => {
    const r = runUntil('V1', [], 200);
    r.act({ type: 'call', who: 'supervisor', sbar: sbar(readOut(r, r.kernwaarden()), 'zie boven') });
    r.runFor(40);
    expect(r.consults.at(-1)!.kind).toBe('wedervraag');
    expect(phone(r, 'supervisor')!.text).toMatch(/Wat vraag je/);
  });

  it('hulp halen telt alleen als de collega genoeg wist om te helpen', () => {
    const at = 300;
    const without = runUntil('V2', [{ t: at, action: { type: 'call', who: 'chirurg', sbar: { s: 'Verdenking tamponade', b: 'Dag 0 AVR+CABG', a: 'CVD stijgt, MAP daalt', r: 'Graag direct beoordelen' } } }], at + 60);
    expect(scoreRun(sc('V2'), without).expected.find((e) => e.id === 'chirurg')?.status).not.toBe('op tijd');
    const r = runUntil('V2', [], at);
    r.act({ type: 'call', who: 'chirurg', sbar: sbar(readOut(r, r.kernwaarden()), 'Graag direct beoordelen') });
    r.runFor(60);
    expect(scoreRun(sc('V2'), r).expected.find((e) => e.id === 'chirurg')?.status).toBe('op tijd');
  });

  for (const s of SCENARIOS) {
    it(`${s.id}: wedervragen, bezwaren, neutrale en standaardantwoorden noemen geen blinde term`, () => {
      const proposals = ['Akkoord met vullen?', 'Akkoord met furosemide?', 'Akkoord met noradrenaline?', 'Mag ik pacen?', 'Cardioversie?', 'Akkoord met adrenaline?', 'Mag ik koelen?', 'Re-exploratie?', 'Mag ik amiodaron geven?', 'Akkoord met nitroglycerine?'];
      for (const who of TEAM_ROLES) {
        for (const t of [30, 400]) {
          const r = runUntil(s.id, [], t);
          if (r.status !== 'running') continue;
          const calls: Sbar[] = [sbar('niets bijzonders'), ...proposals.map((p) => sbar(readOut(r, r.kernwaarden()), p))];
          for (const x of calls) r.act({ type: 'call', who, sbar: x });
          r.runFor(40);
          for (const c of r.consults) if (!c.reasoned) expect(findBlindTerms(c.text, s.blind_terms), `${s.id} ${who} t=${t}: ${c.text}`).toEqual([]);
        }
      }
    });
  }
});

describe('E2: in elke casus dezelfde gesprekspartners', () => {
  it('zes rollen in elke casus, bij kinderen de kinderspecialist', () => {
    for (const s of SCENARIOS) {
      const team = teamFor(s);
      expect(team.map((c) => c.id), s.id).toEqual([...TEAM_ROLES]);
      const child = s.population_profile.population !== 'volwassene' && s.population_profile.population !== 'adolescent';
      expect(team.find((c) => c.id === 'cardioloog')!.label, s.id).toBe(child ? 'Kindercardioloog' : 'Cardioloog');
      expect(team.find((c) => c.id === 'supervisor')!.label, s.id).toMatch(child ? /^Kinderintensivist/ : /^Intensivist/);
    }
  });
  it('elke rol antwoordt in elke casus, met een antwoord dat bij de rol past', () => {
    for (const s of SCENARIOS) {
      const texts = new Set<string>();
      for (const who of TEAM_ROLES) {
        const r = runUntil(s.id, [], 60);
        r.act({ type: 'call', who, sbar: sbar(readOut(r, r.kernwaarden())) });
        r.runFor(40);
        const p = phone(r, who);
        expect(p?.text.length, `${s.id} ${who}`).toBeGreaterThan(20);
        texts.add(p!.text);
      }
      expect(texts.size, s.id).toBe(TEAM_ROLES.length);
    }
  });
});

describe('E3: wie komt, doet iets', () => {
  it('V2: re-exploratie op de OK wacht op de chirurg; is die er al, dan begint ze direct', () => {
    const delay = teamFor(sc('V2')).find((c) => c.id === 'chirurg')!.delay_s;
    const alone = runUntil('V2', [{ t: 300, action: { type: 'reexploration' } }], 300 + delay + 30);
    expect(alone.log.some((l) => /wacht op de chirurg/i.test(l.text))).toBe(true);
    const openAlone = alone.patient.support.openAt;
    expect(openAlone).not.toBeNull();
    expect(openAlone!).toBeGreaterThanOrEqual(300 + delay);
    const r = runUntil('V2', [{ t: 60, action: { type: 'call', who: 'chirurg', sbar: sbar('MAP 60, HF 110, saturatie 97, CVD 14, PAP 25, drains 0 mL/u', 'Kun je komen?') } }, { t: 300, action: { type: 'reexploration' } }], 320);
    expect(r.present('chirurg')).toBe(true);
    expect(r.patient.support.openAt!).toBeLessThan(openAlone!);
  });
  it('V4: ECMO start pas als de perfusionist er is', () => {
    const delay = teamFor(sc('V4')).find((c) => c.id === 'perfusionist')!.delay_s;
    const r = runUntil('V4', [{ t: 120, action: { type: 'ecmo', flowLpm: 3 } }], 125);
    expect(r.patient.support.ecmoAt).toBeNull();
    r.runFor(delay + 10);
    expect(r.patient.support.ecmoAt).not.toBeNull();
    const pre = runUntil('V4', [{ t: 20, action: { type: 'call', who: 'perfusionist', sbar: sbar('MAP 60, HF 100, saturatie 97, CVD 14, PAP 30, drains 30 mL/u', 'Kom alvast, ECMO?') } }, { t: 120 + delay, action: { type: 'ecmo', flowLpm: 3 } }], 125 + delay);
    expect(pre.patient.support.ecmoAt).not.toBeNull();
  });
  it('V2: de cardioloog aan bed maakt de echo sneller', () => {
    const wait = (r: ScenarioRunner) => { const l = r.labsPending.find((x) => x.test === 'echo') ?? r.labs.find((x) => x.test === 'echo')!; return l.availableAt - l.sampledAt; };
    const alone = runUntil('V2', [{ t: 600, action: { type: 'lab_request', test: 'echo' } }], 605);
    const delay = teamFor(sc('V2')).find((c) => c.id === 'cardioloog')!.delay_s;
    const withCard = runUntil('V2', [{ t: 30, action: { type: 'call', who: 'cardioloog', sbar: sbar('MAP 70, HF 100, saturatie 98, CVD 10, PAP 25, drains 40 mL/u', 'Kun je komen kijken?') } }, { t: 60 + delay, action: { type: 'lab_request', test: 'echo' } }], 65 + delay);
    expect(withCard.present('cardioloog')).toBe(true);
    expect(wait(withCard)).toBeLessThan(wait(alone));
  });
  it('V8: het reanimatieteam benoemt de rollen, geeft de medicatie sneller en meldt na twee minuten compressies de ritmecontrole', () => {
    const bolus = new ScenarioRunner(sc('V8')).mp.order;
    // No shock here, so that the arrest lasts: this test is about the team, not about the treatment.
    const r = runUntil('V8', [{ t: 42, action: { type: 'rea_alarm' } }, { t: 45, action: { type: 'cpr', on: true } }], 140);
    expect(r.patient.arrest.active).toBe(true);
    const arrival = r.log.find((l) => l.ref === 'aankomst:reanimatieteam')!;
    expect(arrival.text).toMatch(/Jij leidt/);
    expect(arrival.text).toMatch(/Compressies/);
    expect(arrival.text).toMatch(/Medicatie/);
    r.act({ type: 'drug_bolus', drug: 'amiodaron', dose: 5 });
    r.runFor(1);
    const o = r.orders.at(-1)!;
    expect(o.readyAt - o.t).toBeLessThan(bolus.bolus);
    r.runFor(260);
    expect(r.log.some((l) => l.ref === 'rea_cyclus')).toBe(true);
  });
});

describe('E4: handen', () => {
  const free = (r: ScenarioRunner, n: number) => (['vasopressine', 'dobutamine', 'milrinon', 'adrenaline', 'nitroglycerine'] as const).filter((d) => r.patient.drugs[d].rate === 0).slice(0, n);
  it('één verpleegkundige werkt opdrachten na elkaar af', () => {
    const r0 = new ScenarioRunner(sc('V1'));
    const [a, b] = free(r0, 2);
    const r = runUntil('V1', [{ t: 60, action: { type: 'infusion_set', drug: a!, dose: 0.01 } }, { t: 60, action: { type: 'infusion_set', drug: b!, dose: 0.01 } }], 60 + 3 * r0.mp.order.infusionNew);
    const [o1, o2] = r.orders;
    expect(o1!.startedAt).toBe(60 + r0.mp.order.infusionNew);
    expect(o2!.startedAt).toBe(o1!.startedAt! + r0.mp.order.infusionNew);
  });
  it('wachten op de bloedbank is niet haar tijd: een spuit na het bloed wacht niet op de bloedbank', () => {
    const r0 = new ScenarioRunner(sc('V7'));
    const [a] = free(r0, 1);
    const r = runUntil('V7', [{ t: 60, action: { type: 'fluid_bolus', fluid: 'ery', volumeMl: 300, durationS: 900 } }, { t: 61, action: { type: 'infusion_set', drug: a!, dose: 0.01 } }], 61 + 2 * r0.mp.order.infusionNew);
    expect(r.orders[1]!.startedAt).toBe(61 + r0.mp.order.infusionNew);
  });
  it('een tweede verpleegkundige neemt na aankomst een deel van de opdrachten over', () => {
    const r0 = new ScenarioRunner(sc('V1'));
    const drugs = free(r0, 3);
    const steps: Step[] = drugs.map((d) => ({ t: 60, action: { type: 'infusion_set', drug: d, dose: 0.01 } }));
    const one = runUntil('V1', steps, 60 + 4 * r0.mp.order.infusionNew);
    const two = runUntil('V1', [{ t: 59, action: { type: 'extra_nurse' } }, ...steps], 60 + 4 * r0.mp.order.infusionNew);
    expect(two.log.some((l) => /tweede verpleegkundige/i.test(l.text))).toBe(true);
    expect(Math.max(...two.orders.map((o) => o.startedAt!))).toBeLessThan(Math.max(...one.orders.map((o) => o.startedAt!)));
  });
  it('een opdracht intrekken zolang die niet gestart is: ze start nooit, de volgende schuift op, de debrief toont het', () => {
    const r0 = new ScenarioRunner(sc('V1'));
    const [a, b] = free(r0, 2);
    const r = runUntil('V1', [{ t: 60, action: { type: 'infusion_set', drug: a!, dose: 0.01 } }, { t: 60, action: { type: 'infusion_set', drug: b!, dose: 0.01 } }], 70);
    const first = r.orders[0]!;
    r.act({ type: 'order_cancel', orderId: first.id });
    r.runFor(2 * r0.mp.order.infusionNew);
    expect(first.startedAt).toBeNull();
    expect(first.cancelledAt).not.toBeNull();
    expect(r.patient.drugs[a!].rate).toBe(0);
    expect(r.orders[1]!.startedAt).toBeLessThan(60 + 2 * r0.mp.order.infusionNew);
    expect(r.log.some((l) => /ingetrokken/i.test(l.text))).toBe(true);
    const s = scoreRun(sc('V1'), r);
    expect(s.orders.find((o) => o.id === first.id)?.cancelledAt).not.toBeNull();
    // A replay of the run with the cancellation is identical (the run is closed first: a replay compares finished runs).
    r.finish('beëindigd');
    const rp = replay(sc('V1'), JSON.parse(JSON.stringify(r.runlog)));
    expect(rp.identical).toBe(true);
  });
  it('een ingetrokken opdracht telt niet als gedane behandeling of als schadelijke handeling', () => {
    const r = runUntil('V1', [{ t: 60, action: { type: 'drug_bolus', drug: 'furosemide', dose: 0.5 } }], 65);
    r.act({ type: 'order_cancel', orderId: r.orders[0]!.id });
    r.runFor(300);
    expect(scoreRun(sc('V1'), r).harmful.map((h) => h.id)).not.toContain('diureticum');
  });
});

describe('Eigen controle ronde 5: wat bij het nalezen van de antwoorden opviel', () => {
  it('een saturatie die niet te meten is, telt als genoemd (onbekend) en niet als verkeerd', () => {
    expect(Number.isNaN(heardValues({ s: 'saturatie niet te meten', b: '', a: '', r: '' }).spo2)).toBe(true);
    expect(Number.isNaN(heardValues({ s: 'geen saturatie', b: '', a: '', r: '' }).spo2)).toBe(true);
    const r = runUntil('V2', [], 120);
    const said = readOut(r, r.kernwaarden().filter((k) => k !== 'spo2'));
    r.act({ type: 'call', who: 'supervisor', sbar: sbar(`${said}, saturatie niet te meten`) });
    r.runFor(40);
    const c = r.consults.at(-1)!;
    expect(c.missing).toEqual([]);
    expect(c.wrong).toEqual([]);
  });
  it('perfusionist en fysiotherapeut beslissen niet over medicatie of vocht; de artsen wel', () => {
    const verdict = (who: 'perfusionist' | 'fysiotherapeut' | 'supervisor', proposal: string) => {
      const r = runUntil('V1', [], 240);
      r.act({ type: 'call', who, sbar: sbar(readOut(r, r.kernwaarden()), proposal) });
      r.runFor(40);
      return r.consults.at(-1)!;
    };
    expect(verdict('perfusionist', 'Akkoord met furosemide?').verdicts).toEqual([{ proposal: 'diureticum', verdict: 'buiten_rol' }]);
    expect(verdict('fysiotherapeut', 'Mag ik vullen?').text).toMatch(/beslis ik niet/);
    expect(verdict('perfusionist', 'Moeten we ECMO voorbereiden?').verdicts[0]?.verdict).not.toBe('buiten_rol');
    expect(verdict('supervisor', 'Akkoord met furosemide?').verdicts[0]?.verdict).toBe('bezwaar');
  });
  it('V4: "mag ik vullen?" bij hoge vullingsdrukken krijgt bezwaar, ook al blijft één bolus onder de scoredrempel', () => {
    const r = runUntil('V4', [], 400);
    r.act({ type: 'call', who: 'supervisor', sbar: sbar(readOut(r, r.kernwaarden()), 'Mag ik vullen?') });
    r.runFor(40);
    const c = r.consults.at(-1)!;
    expect(c.verdicts).toEqual([{ proposal: 'vocht', verdict: 'bezwaar' }]);
    expect(c.text).not.toMatch(/geen bezwaar/);
  });
  it('bij een stilstand komt de fysiotherapeut niet, maar wijst op het reanimatiesein', () => {
    const r = runUntil('V8', [], 60);
    expect(r.patient.arrest.active).toBe(true);
    r.act({ type: 'call', who: 'fysiotherapeut', sbar: { s: 'Geen output', b: 'CABG', a: 'Stilstand', r: 'Kom' } });
    r.runFor(40);
    const c = r.consults.at(-1)!;
    expect(c.comes).toBe(false);
    expect(c.text).toMatch(/reanimatiesein/);
  });
});

describe('Eigen controle ronde 5: voorstellen in gewone woorden krijgen het oordeel dat bij de casus past', () => {
  // Per casus: wat een AIOS aan de telefoon zou zeggen voor elke schadelijke en de belangrijkste verwachte handelingen.
  const SAY: [string, string, 'bezwaar' | 'akkoord' | 'neutraal', string, RunnerAction?][] = [
    ['K1', 'opnieuw uitzuigen', 'bezwaar', 'Mag ik hem nog een keer uitzuigen?'],
    ['K1', 'iNO abrupt stoppen terwijl die loopt', 'bezwaar', 'Mag ik de iNO stoppen?', { type: 'infusion_set', drug: 'ino', dose: 20 }],
    ['K1', 'nitroglycerine', 'bezwaar', 'Mag ik nitroglycerine starten?'],
    ['K1', 'FiO2 omlaag', 'bezwaar', 'Mag de FiO2 omlaag?'],
    ['K1', 'FiO2 omhoog', 'akkoord', 'Mag de FiO2 naar 100 %?'],
    ['K1', 'hyperventileren', 'akkoord', 'Zal ik hyperventileren?'],
    ['K1', 'fentanyl', 'akkoord', 'Mag ik fentanyl geven?'],
    ['K1', 'iNO starten', 'akkoord', 'Mag ik iNO starten?'],
    ['K6', 'AAI bij een AV-blok', 'bezwaar', 'Zal ik AAI pacen?'],
    ['K6', 'adrenaline in plaats van pacen', 'bezwaar', 'Mag ik de adrenaline ophogen?'],
    ['K6', 'pacen', 'akkoord', 'Zal ik gaan pacen?'],
    ['K7', 'adrenaline ophogen', 'bezwaar', 'Mag ik de adrenaline ophogen?'],
    ['K7', 'cardioversie', 'bezwaar', 'Zal ik cardioverteren?'],
    ['K7', 'opwarmen', 'bezwaar', 'Mag ik hem opwarmen?'],
    ['K7', 'adrenaline afbouwen', 'akkoord', 'Kan de adrenaline omlaag?'],
    ['K7', 'koelen', 'akkoord', 'Zal ik hem koelen?'],
    ['K7', 'atriaal pacen boven de frequentie', 'akkoord', 'Zal ik atriaal pacen, AAI boven zijn frequentie?'],
    ['V1', 'noradrenaline zonder te vullen', 'bezwaar', 'Mag ik de noradrenaline ophogen?'],
    ['V1', 'furosemide', 'bezwaar', 'Mag ik furosemide geven?'],
    ['V1', 'vullen', 'akkoord', 'Mag ik vullen?'],
    ['V2', 'furosemide bij een hoge CVD', 'bezwaar', 'Mag ik furosemide geven?'],
    ['V2', 'terug naar de OK', 'akkoord', 'Moet hij terug naar de OK?'],
    ['V3', 'milrinon bij vasoplegie', 'bezwaar', 'Mag ik milrinon starten?'],
    ['V3', 'vasopressine', 'akkoord', 'Mag ik vasopressine toevoegen?'],
    ['V4', 'vullen bij hoge vullingsdrukken', 'bezwaar', 'Mag ik vullen?'],
    ['V4', 'noradrenaline zonder inotropie', 'bezwaar', 'Mag ik de noradrenaline ophogen?'],
    ['V4', 'dobutamine', 'akkoord', 'Mag ik dobutamine starten?'],
    ['V5', 'een (ongesynchroniseerde) schok', 'bezwaar', 'Zal ik een schok geven?'],
    ['V5', 'metoprolol', 'bezwaar', 'Mag ik metoprolol geven?'],
    ['V5', 'cardioversie', 'akkoord', 'Zal ik cardioverteren?'],
    ['V6', 'morfine', 'bezwaar', 'Mag ik morfine geven tegen de pijn?'],
    ['V6', 'vullen', 'bezwaar', 'Mag ik vullen?'],
    ['V6', 'high flow', 'akkoord', 'Mag ik high flow starten?'],
    ['V7', 'noradrenaline zonder volume', 'bezwaar', 'Mag ik de noradrenaline ophogen?'],
    ['V7', 'protamine', 'akkoord', 'Mag ik protamine geven?'],
    ['V7', 'opwarmen (verwacht van specialisten, juist op elk niveau)', 'akkoord', 'Zal ik hem opwarmen?'],
  ];
  for (const [id, what, want, say, before] of SAY) {
    it(`${id}: ${what} → ${want}`, () => {
      const r = new ScenarioRunner(sc(id));
      if (before) r.act(before);
      r.runFor(300);
      r.act({ type: 'call', who: 'supervisor', sbar: sbar(readOut(r, r.kernwaarden()), say) });
      r.runFor(40);
      expect(r.consults.at(-1)!.verdicts.map((v) => v.verdict)).toEqual([want]);
    });
  }
  it('afbouwen van iets dat niet loopt: de collega zegt dat het niet loopt', () => {
    const r = runUntil('K1', [], 300);
    r.act({ type: 'call', who: 'supervisor', sbar: sbar(readOut(r, r.kernwaarden()), 'Mag ik de iNO stoppen?') });
    r.runFor(40);
    expect(r.consults.at(-1)!.text).toMatch(/^Er loopt nu geen iNO\./);
  });
  it('akkoord met afbouwen is nooit meer dan gevraagd: "afbouwen", niet "stop met"', () => {
    const r = runUntil('K7', [], 300);
    r.act({ type: 'call', who: 'supervisor', sbar: sbar(readOut(r, r.kernwaarden()), 'Kan de adrenaline omlaag?') });
    r.runFor(40);
    const t = r.consults.at(-1)!.text;
    expect(t).toMatch(/adrenaline afbouwen/);
    expect(t).not.toMatch(/stop met/);
  });
  it('de grootte van een voorstel komt uit het register (team.proposal_*), als placeholder', () => {
    const ids = ['team.proposal_bolus_s', 'team.proposal_temp_step_c', 'team.proposal_temp_max_c', 'team.proposal_rr_rel', 'team.proposal_overdrive_bpm'];
    for (const id of ids) expect(defaultRegister().byId.get(id)?.[0]?.validation_status, id).toBe('placeholder');
  });
});

describe('Eigen controle ronde 5: wie wat zegt, past bij de patiënt', () => {
  it('K6: de chirurg die de draden legde, zegt bij een trage frequentie: pacen via de draden', () => {
    const r = runUntil('K6', [], 400);
    r.act({ type: 'call', who: 'chirurg', sbar: sbar(readOut(r, r.kernwaarden())) });
    r.runFor(40);
    expect(r.consults.at(-1)!.text).toMatch(/pace via de epicardiale draden/);
  });
  it('aan de beademing praten anesthesioloog en fysiotherapeut over de tube en houding, niet over oefeningen of intuberen', () => {
    for (const who of ['anesthesioloog', 'fysiotherapeut'] as const) {
      const r = runUntil('V1', [], 300);
      r.act({ type: 'call', who, sbar: sbar(readOut(r, r.kernwaarden())) });
      r.runFor(40);
      const t = r.consults.at(-1)!.text;
      expect(t, who).toMatch(/beademing/);
      expect(t, who).not.toMatch(/ademhalingsoefeningen|Als intuberen nodig/);
    }
  });
  it('bij een spontaan ademende patiënt (V6) blijft de anesthesioloog bij de ademweg en het intuberen', () => {
    const r = runUntil('V6', [], 300);
    r.act({ type: 'call', who: 'anesthesioloog', sbar: sbar(readOut(r, r.kernwaarden())) });
    r.runFor(40);
    expect(r.consults.at(-1)!.text).toMatch(/intuberen/);
  });
});

