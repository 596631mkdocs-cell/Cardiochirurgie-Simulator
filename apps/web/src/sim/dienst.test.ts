// Ronde 15.1, de dienst in de app: urimeter, wachtrijtekst, stilstand, overzicht en herkomst van de IC-run
// (docs/rondes/ronde-15.md, D10, D11, D12, D14, D16). De kern staat in content/test/ronde15.test.ts.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { findBlindTerms, playScript, type Dienst } from '@dsim/scenario';
import { RUN_SCRIPTS, SCENARIOS, scenarioById } from '@dsim/content';
import { hourIndex, lastRun, referenceRun, setAppLevel, setLast } from './session';
import { DIENST_NIET_GEMODELLEERD, dienstNietGemodelleerd, pieperNodig, dienstNoot, dienstOverzicht, klokStilRedenen, openDienstDebrief, sluitDienst, startDienst, startKlok, stopKlok, tipsGezien, uurStart, wachtrijRegel } from './dienst';

const speel = (d: Dienst, tot: number, plan: { stap: number; doe: (x: Dienst) => void }[] = []) => {
  while (d.status === 'loopt' && d.stapIndex < tot) {
    for (const p of plan) if (p.stap === d.stapIndex) p.doe(d);
    d.stap();
  }
  return d;
};

describe('D11: urimeter over een uur weg van de IC', () => {
  it('het begin van het uur is de urine in de eerste stap van dat uur, ook als de IC toen niet in beeld was', () => {
    const d = startDienst('D1');
    d.stil('overdracht', false);
    // V6 begint om 10:45: het hele uur valt op 900 s. Om 600 s weg naar het MDO, terug om 1200 s.
    speel(d, 1200, [{ stap: 600, doe: (x) => x.kies('mdo') }]);
    const s = scenarioById('V6')!;
    expect(hourIndex(s, 900)).toBe(hourIndex(s, 899) + 1);
    const alone = playScript(s, [], { maxSeconds: 900 });
    expect(alone.t).toBe(900);
    expect(uurStart(d)).toEqual({ idx: hourIndex(s, 900), cum: alone.snap.urineCum });
    d.kies('ic');
    expect(uurStart(d).cum).not.toBe(d.runner.snap.urineCum);
  });
  it('ook in het eerste uur: het begin is de urine bij de start (0:00), zoals de losse IC bij 1×', () => {
    const d = startDienst('D1');
    expect(uurStart(d)).toEqual({ idx: hourIndex(d.runner.scenario, 0), cum: d.runner.snap.urineCum });
  });
});

describe('D12: de wachtrij in de app noemt geen blinde term', () => {
  it('met "Monitor benoemt ritmes" uit noemt geen regel een blinde term, in elke basiscasus', () => {
    for (const s of SCENARIOS.filter((x) => x.mdo?.moment === undefined)) {
      const d = startDienst('D1', { ic: { scenario: s.id, patient: 0 }, duur_s: s.end_conditions.time_limit_s + 600, mdo: { casus: 'M2', begin_s: 60 } });
      d.stil('overdracht', false);
      d.kies('mdo');
      const acties = RUN_SCRIPTS.find((x) => x.scenario === s.id && x.kind === 'schadelijk')?.actions ?? [];
      speel(d, Number.POSITIVE_INFINITY, acties.map((a) => ({ stap: a.t, doe: (x) => x.handel({ taak: 'ic', actie: a.action }) })));
      const tekst = d.wachtrij.map((x) => wachtrijRegel(d, x, false)).join(' ');
      expect(findBlindTerms(tekst, s.blind_terms), s.id).toEqual([]);
    }
  });
  it('een regel noemt kloktijd, taak en tekst; een alarm met zijn prioriteit', () => {
    const d = startDienst('D1');
    d.stil('overdracht', false);
    speel(d, 700, [{ stap: 0, doe: (x) => x.kies('mdo') }]);
    const a = d.wachtrij.find((x) => x.soort === 'alarm')!;
    expect(wachtrijRegel(d, a, true)).toMatch(new RegExp(`^${d.klok(a.stap)} · IC · Alarm \\((hoog|middel|laag)\\): ${a.tekst}( \\(voorbij om \\d\\d:\\d\\d\\))?$`));
    const m = d.wachtrij.find((x) => x.soort === 'mdo_begin')!;
    expect(wachtrijRegel(d, m, true)).toBe(`10:50 · MDO · ${m.tekst}`);
  });
});

describe('D10 en D14: wat de klok stilzet, in de dienst en los', () => {
  const base = { dialog: null, mdoOpen: false, handover: false, interpretLab: false };
  it('los: belvenster, MDO-venster, open MDO aan bed, overdracht en interpretatie zetten de klok stil (zoals nu)', () => {
    expect(klokStilRedenen(base, false)).toEqual([]);
    expect(klokStilRedenen({ ...base, dialog: 'call' }, false)).toEqual(['bellen']);
    expect(klokStilRedenen({ ...base, dialog: 'mdo' }, false)).toEqual(['mdo']);
    expect(klokStilRedenen({ ...base, mdoOpen: true }, false)).toEqual(['mdo']);
    expect(klokStilRedenen({ ...base, handover: true }, false)).toEqual(['overdracht']);
    expect(klokStilRedenen({ ...base, interpretLab: true }, false)).toEqual(['interpretatie']);
    expect(klokStilRedenen({ ...base, dialog: 'rx' }, false)).toEqual([]);
  });
  it('in de dienst: bellen en interpretatie; de overdracht hoort bij de dienst zelf; een MDO aan bed bestaat er niet', () => {
    expect(klokStilRedenen({ ...base, dialog: 'call' }, true)).toEqual(['bellen']);
    expect(klokStilRedenen({ ...base, interpretLab: true }, true)).toEqual(['interpretatie']);
    expect(klokStilRedenen({ ...base, handover: true }, true)).toEqual([]);
    expect(klokStilRedenen({ ...base, dialog: 'call', interpretLab: true }, true)).toEqual(['bellen', 'interpretatie']);
  });
  it('een nieuwe dienst begint stil voor de overdracht', () => {
    const d = startDienst('D1');
    expect(d.stilOm).toEqual(['overdracht']);
    expect(d.verstreken(1)).toBe(0);
  });
});

describe('tegenlezing T7: de dienst start zoals de IC los', () => {
  it('het niveau uit het startmenu geldt ook voor de IC in de dienst', () => {
    setAppLevel('co-assistent');
    try {
      expect(startDienst('D1').runner.runlog.level).toBe('co-assistent');
    } finally {
      setAppLevel('aios');
    }
    expect(startDienst('D1').runner.runlog.level).toBe('aios');
  });
});

describe('tegenlezing Fable T7 en T8: wat de dienst bewaart en zegt', () => {
  it('de getoonde tips horen bij de dienst, niet bij één bezoek aan de IC', () => {
    const d = startDienst('D1');
    tipsGezien(d).add(3);
    expect(tipsGezien(d)).toBe(tipsGezien(d));
    expect([...tipsGezien(d)]).toEqual([3]);
    expect([...tipsGezien(startDienst('D1'))]).toEqual([]);
  });
  it('een alarm dat voorbij is, zegt dat in zijn regel', () => {
    const d = startDienst('D1');
    d.stil('overdracht', false);
    speel(d, 700, [{ stap: 0, doe: (x) => x.kies('mdo') }]);
    const voorbij = d.wachtrij.find((x) => x.soort === 'alarm' && x.eind !== null)!;
    expect(wachtrijRegel(d, voorbij, true)).toContain(`voorbij om ${d.klok(voorbij.eind!)}`);
    const loopt = d.wachtrij.find((x) => x.soort === 'alarm' && x.eind === null);
    if (loopt) expect(wachtrijRegel(d, loopt, true)).not.toContain('voorbij');
  });
});

describe('D16: overzicht uit de log', () => {
  it('een item dat ontstond met zijn taak in beeld, heet in het overzicht "in beeld bij ontstaan" (D4, tegenlezing T7)', () => {
    const d = startDienst('D1');
    d.stil('overdracht', false);
    speel(d, 700);
    const rows = dienstOverzicht(d).filter((r) => r.bron === 'wachtrij' && r.taak === 'ic');
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) expect(r.inBeeld).toBe(true);
    const e = startDienst('D1');
    e.stil('overdracht', false);
    speel(e, 700, [{ stap: 0, doe: (x) => x.kies('mdo') }]);
    for (const r of dienstOverzicht(e).filter((x) => x.bron === 'wachtrij' && x.taak === 'ic')) expect(r.inBeeld).toBe(false);
  });
  it('de kloktijd van een rij klopt ook op een minuutgrens (tegenlezing T8)', () => {
    // V6 begint om 10:45:00; een MDO om 299 s begint om 10:49:59 en staat dus onder 10:49, niet 10:50.
    const d = startDienst('D1', { mdo: { casus: 'M2', begin_s: 299 } });
    d.stil('overdracht', false);
    speel(d, 301);
    expect(dienstOverzicht(d).find((r) => r.bron === 'wachtrij' && r.taak === 'mdo')?.klok).toBe('10:49');
  });
  it('elk tijdstip in het overzicht is een stap uit de dienst, omgerekend met de klok van de IC', () => {
    const d = startDienst('D1');
    d.stil('overdracht', false);
    speel(d, 1000, [
      { stap: 300, doe: (x) => x.kies('mdo') },
      { stap: 350, doe: (x) => x.handel({ taak: 'mdo', actie: { type: 'voorleggen', keuze: 'correctie', waarom: 'Twee aanvallen ondanks medicatie.' } }) },
      { stap: 420, doe: (x) => x.kies('ic') },
    ]);
    d.beeindig();
    const rows = dienstOverzicht(d);
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) {
      expect(Number.isInteger(r.stap)).toBe(true);
      expect(r.klok).toBe(d.runner.clock(r.stap * d.dt));
      if (r.gezien !== null) {
        expect(r.gezienKlok).toBe(d.runner.clock(r.gezien * d.dt));
        expect(r.gezienNaS).toBe((r.gezien - r.stap) * d.dt);
      } else expect(r.gezienNaS).toBeNull();
    }
    // Precies de items van de wachtrij, de wisselingen uit de log, het besluit en het einde; op volgorde van stap.
    expect(rows.filter((r) => r.bron === 'wachtrij').length).toBe(d.wachtrij.length);
    expect(rows.filter((r) => r.bron === 'wissel').map((r) => r.stap)).toEqual(d.log.regels.filter((x) => x.soort === 'focus').map((x) => x.stap));
    expect(rows.find((r) => r.bron === 'besluit')?.stap).toBe(d.mdo.besluit?.stap);
    expect(rows.at(-1)?.bron).toBe('einde');
    expect(rows.at(-1)?.stap).toBe(d.log.eind_stap);
    expect(rows.map((r) => r.stap)).toEqual([...rows.map((r) => r.stap)].sort((a, b) => a - b));
  });
  it('de IC-debrief van een run uit de dienst zegt dat hij in een dienst is gespeeld', () => {
    const d = startDienst('D1');
    d.stil('overdracht', false);
    speel(d, 200);
    d.beeindig();
    const run = sluitDienst(d);
    expect(run.runner).toBe(d.runner);
    expect(run.dienst).toEqual({ id: 'D1', titel: d.preset.titel });
    expect(dienstNoot(run)).toMatch(/dienst/i);
    expect(run.label).toContain('dienst D1');
    // Een tweede keer sluiten geeft dezelfde run, geen tweede poging.
    expect(sluitDienst(d)).toBe(run);
  });
  it('R15.1 B1: de debriefknop opent de run van de dienst, ook na een andere run ertussen, zonder tweede poging', () => {
    const d = startDienst('D1');
    d.stil('overdracht', false);
    speel(d, 200);
    d.beeindig();
    const run = sluitDienst(d);
    // Tussendoor een voorbeeldrun van een andere patiënt bekijken.
    const ander = referenceRun(RUN_SCRIPTS.find((x) => x.scenario !== d.runner.scenario.id)!.id);
    setLast(ander);
    expect(lastRun()).toBe(ander);
    const open = openDienstDebrief(d);
    expect(open).toBe(run);
    expect(lastRun()).toBe(run);
    expect(lastRun()?.id).toBe(run.id);
    expect(lastRun()?.scenario.id).toBe(d.runner.scenario.id);
    expect(lastRun()?.runner.t).toBe(d.runner.t);
    expect(dienstNoot(lastRun()!)).toMatch(/dienst D1/);
    // Nog eens openen: dezelfde poging.
    expect(openDienstDebrief(d).id).toBe(run.id);
  });
});

describe('R15.1 B2: hervatten vlak voor een tik telt de stilstand niet mee', () => {
  afterEach(() => {
    stopKlok();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  const opKlok = () => {
    vi.stubGlobal('window', globalThis);
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'performance'] });
    const d = startDienst('D1');
    d.stil('overdracht', false);
    startKlok(() => {});
    return d;
  };
  it('pauze en hervatten tussen twee tikken: alleen de lopende tijd telt', () => {
    const d = opKlok();
    // Pauze vlak na een tik, hervatten vlak voor een tik.
    vi.advanceTimersByTime(110);
    d.stil('pauze', true);
    vi.advanceTimersByTime(10_080);
    d.stil('pauze', false);
    vi.advanceTimersByTime(10);
    // Lopend: 0–110 ms en 10 190–10 200 ms, samen 0,12 s (zonder herstel telde de tik 10 100–10 200 helemaal).
    expect(d.nu()).toBeCloseTo(0.12, 6);
  });
  it('met een tweede reden: de klok loopt pas weer als beide weg zijn', () => {
    const d = opKlok();
    vi.advanceTimersByTime(110);
    d.stil('pauze', true);
    vi.advanceTimersByTime(3_000);
    d.stil('bellen', true);
    vi.advanceTimersByTime(3_000);
    // Pauze weg terwijl er nog gebeld wordt: de klok blijft staan.
    d.stil('pauze', false);
    vi.advanceTimersByTime(4_070);
    d.stil('bellen', false);
    vi.advanceTimersByTime(20);
    // Lopend: 0–110 ms en 10 180–10 200 ms, samen 0,13 s.
    expect(d.nu()).toBeCloseTo(0.13, 6);
  });
});

describe('R15.1 B8: binnen één stap volgt het overzicht de dienstlog', () => {
  const metVolgorde = (voorstelEerst: boolean) => {
    const d = startDienst('D1');
    d.stil('overdracht', false);
    const voorstel = (x: Dienst) => x.handel({ taak: 'mdo', actie: { type: 'voorleggen', keuze: 'correctie', waarom: 'Twee aanvallen ondanks medicatie.' } });
    speel(d, 360, [
      { stap: 300, doe: (x) => x.kies('mdo') },
      { stap: 350, doe: (x) => { if (voorstelEerst) { voorstel(x); x.kies('ic'); } else { x.kies('overzicht'); x.kies('mdo'); voorstel(x); } } },
    ]);
    d.beeindig();
    return dienstOverzicht(d).filter((r) => r.stap === 350 && r.bron !== 'wachtrij').map((r) => `${r.bron}:${r.tekst}`);
  };
  it('eerst het voorstel, dan naar de IC', () => {
    const rows = metVolgorde(true);
    expect(rows.map((r) => r.split(':')[0])).toEqual(['besluit', 'wissel']);
  });
  it('eerst naar het overzicht en terug, dan het voorstel', () => {
    const rows = metVolgorde(false);
    expect(rows.map((r) => r.split(':')[0])).toEqual(['wissel', 'wissel', 'besluit']);
  });
});

// Ronde 15.2a (docs/rondes/ronde-15.md, T7, T9, T14).
describe('T14 overzicht met deadlines uit de log', () => {
  const speelD2 = (tot: number, plan: { stap: number; doe: (x: Dienst) => void }[] = []) => {
    const d = startDienst('D2');
    d.stil('overdracht', false);
    return speel(d, tot, [{ stap: 1, doe: (x) => x.kies('overzicht') }, ...plan]);
  };
  it('elke rij van de wachtrij toont ontstaan, deadline, opgepakt, te laat en gevolg uit de dienst zelf', () => {
    const d = speelD2(1500, [{ stap: 950, doe: (x) => x.kies('mdo') }]);
    const rows = dienstOverzicht(d).filter((r) => r.bron === 'wachtrij');
    expect(rows.length).toBe(d.wachtrij.length);
    for (const [i, x] of d.wachtrij.entries()) {
      const r = rows.find((y) => y.item === x.id)!;
      expect(r, `item ${i}`).toBeDefined();
      expect(r.klok).toBe(d.klok(x.stap));
      expect(r.deadline).toBe(x.deadline);
      expect(r.deadlineKlok).toBe(x.deadline === null ? null : d.klok(x.deadline));
      expect(r.opgepakt).toBe(x.opgepakt);
      expect(r.opgepaktKlok).toBe(x.opgepakt === null ? null : d.klok(x.opgepakt));
      expect(r.teLaatS).toBe(x.opgepakt === null || x.deadline === null ? null : Math.max(0, x.opgepakt - x.deadline) * d.dt);
      // Het gevolg is het item zelf, met het alarmlabel zoals de monitor het geeft (de regel zonder kloktijd en taak).
      expect(r.gevolg).toBe(x.gevolg === null ? null : wachtrijRegel(d, d.wachtrij.find((y) => y.id === x.gevolg)!, true).split(' · ').slice(2).join(' · '));
    }
    // Te laat in het MDO: binnengegaan op 950, deadline 900; het panel besloot op 900 zonder jou.
    const mdo = rows.find((r) => d.wachtrij.find((x) => x.id === r.item)?.soort === 'mdo_begin')!;
    expect(mdo.teLaatS).toBe(50 * d.dt);
    expect(mdo.gevolg).toMatch(/besloten zonder jou/i);
    expect(dienstOverzicht(d).some((r) => r.bron === 'einde' || r.tekst.includes('besloten zonder jou'))).toBe(true);
  });
  it('een telefoontje dat je beantwoordt, staat met je antwoord in het overzicht', () => {
    const d = speelD2(700, [
      { stap: 601, doe: (x) => { x.handel({ taak: 'telefoon', actie: { type: 'opnemen', gesprek: 'seh' } }); } },
      { stap: 650, doe: (x) => { x.handel({ taak: 'telefoon', actie: { type: 'antwoord', keuze: 'echo' } }); } },
    ]);
    const r = dienstOverzicht(d).find((y) => y.bron === 'antwoord');
    expect(r?.stap).toBe(650);
    expect(r?.tekst).toMatch(/^Antwoord aan SEH: /);
  });
});

describe('T9 eerlijk over wat geen gevolg heeft (app)', () => {
  it('zonder deadline zegt het overzicht "geen deadline in dit model", nooit "op tijd"', () => {
    const d = startDienst('D2');
    d.stil('overdracht', false);
    speel(d, 500, [{ stap: 0, doe: (x) => x.handel({ taak: 'ic', actie: { type: 'lab_request', test: 'abg' } }) }, { stap: 1, doe: (x) => x.kies('overzicht') }, { stap: 450, doe: (x) => x.kies('ic') }]);
    const u = dienstOverzicht(d).find((r) => r.bron === 'wachtrij' && d.wachtrij.find((x) => x.id === r.item)?.soort === 'uitslag')!;
    expect(u.deadlineTekst).toBe('geen deadline in dit model');
    expect(u.teLaatS).toBeNull();
  });
  it('de zin "nog geen gevolg" is weg; het scherm zegt wat niet gemodelleerd is', () => {
    const d2 = dienstNietGemodelleerd(startDienst('D2'));
    expect(d2).not.toMatch(/nog geen gevolg/);
    expect(d2).toMatch(/verpleegkundige handelt niet zelf/);
    expect(d2).toMatch(/achterwacht komt niet aan bed/);
    expect(DIENST_NIET_GEMODELLEERD).not.toMatch(/nog geen gevolg/);
  });
  it('een telefoontje van de verpleegkundige noemt het alarm zonder blinde term', () => {
    const d = startDienst('D2');
    d.stil('overdracht', false);
    speel(d, 900, [{ stap: 1, doe: (x) => x.kies('overzicht') }]);
    const t = d.wachtrij.find((x) => x.soort === 'telefoon' && x.alarm)!;
    expect(wachtrijRegel(d, t, false)).toMatch(/· Telefoon · Verpleegkundige bed 1 belt: .*, al \d+ s/);
  });
});

describe('tegenlezing T4 en T8: de status van een gesprek in het overzicht', () => {
  it('afgebroken, niet opgenomen, vervallen en niet beantwoord staan in de tekst van de telefoonrij', () => {
    const d = startDienst('D2');
    d.stil('overdracht', false);
    speel(d, 1350, [
      { stap: 1, doe: (x) => x.kies('overzicht') },
      { stap: 601, doe: (x) => { x.handel({ taak: 'telefoon', actie: { type: 'opnemen', gesprek: 'seh' } }); x.handel({ taak: 'telefoon', actie: { type: 'ophangen' } }); } },
      { stap: 1301, doe: (x) => { x.handel({ taak: 'telefoon', actie: { type: 'opnemen', gesprek: 'lab' } }); } },
    ]);
    d.beeindig();
    const rows = dienstOverzicht(d);
    const rij = (g: string) => rows.find((r) => r.bron === 'wachtrij' && r.item === d.telefoon.gesprek(g)?.item)!;
    expect(rij('seh').tekst).toMatch(/afgebroken/);
    expect(rij('afdeling').tekst).toMatch(/niet opgenomen/);
    expect(rij('lab').tekst).toMatch(/niet beantwoord/);
    // Aan de telefoon: opnemen en het einde van het gesprek staan als wissel in het overzicht.
    expect(rows.some((r) => r.bron === 'wissel' && r.stap === 601 && /^Telefoon opgenomen: SEH/.test(r.tekst))).toBe(true);
  });
  it('de overdracht van een dienst zonder telefoontjes noemt toch de verpleegkundige die kan bellen', () => {
    expect(DIENST_NIET_GEMODELLEERD).toMatch(/belt de verpleegkundige door/);
  });
});

describe('tegenlezing T2: de pieper gaat bij elk gevolg', () => {
  it('D2 de hele dienst in het MDO, één stap per tik: elke stap met een nieuw gevolg laat de pieper gaan', () => {
    const d = startDienst('D2');
    d.stil('overdracht', false);
    const bekend = new Set<number>();
    pieperNodig(d, bekend);
    const gemist: number[] = [];
    let n = 0;
    while (d.status === 'loopt') {
      if (d.stapIndex === 300) d.kies('mdo');
      const voor = d.wachtrij.length;
      d.stap();
      const piep = pieperNodig(d, bekend);
      const gevolgen = d.wachtrij.slice(voor).filter((x) => x.soort === 'gevolg' && !x.inBeeld);
      n += gevolgen.length;
      if (gevolgen.length && !piep) gemist.push(d.stapIndex);
    }
    expect(n).toBeGreaterThan(3);
    expect(gemist).toEqual([]);
  });
});

