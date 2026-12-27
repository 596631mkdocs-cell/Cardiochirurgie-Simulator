// Ronde 15.1, de dienst in de app: urimeter, wachtrijtekst, stilstand, overzicht en herkomst van de IC-run
// (docs/rondes/ronde-15.md, D10, D11, D12, D14, D16). De kern staat in content/test/ronde15.test.ts.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { findBlindTerms, playScript, type Dienst } from '@dsim/scenario';
import { DIENSTEN, RUN_SCRIPTS, SCENARIOS, scenarioById } from '@dsim/content';
import { hourIndex, lastRun, referenceRun, setAppLevel, setLast } from './session';
import { dienstLabel, dienstNoot, dienstOverzicht, klokStilRedenen, openDienstDebrief, sluitDienst, startDienst, startKlok, stopKlok, tipsGezien, uurStart, wachtrijKnop, wachtrijRegel, wachtrijZichtbaar } from './dienst';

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

// Ronde 15.2a (docs/rondes/ronde-15.md, T9 en T14): de dienst met deadlines en gevolgen in de app.
describe('T9: eerlijk over wat geen gevolg heeft', () => {
  it('de zin "nog geen gevolg" is weg; de dienst zegt wat niet gemodelleerd is', () => {
    for (const id of ['D1', 'D2']) {
      const t = dienstLabel(startDienst(id));
      expect(t).not.toMatch(/nog geen gevolg/);
      expect(t).toMatch(/De verpleegkundige handelt niet zelf/);
      expect(t).toMatch(/de achterwacht komt niet aan bed/);
      expect(t).toMatch(/patiënt verandert niet/);
    }
    expect(dienstLabel(startDienst('D1'))).toMatch(/In deze dienst heeft het MDO geen deadline/);
    expect(dienstLabel(startDienst('D2'))).not.toMatch(/geen deadline/);
  });
  it('een item zonder deadline toont in het overzicht "geen deadline in dit model", nooit "op tijd"', () => {
    const d = startDienst('D2');
    d.stil('overdracht', false);
    speel(d, 1800, [{ stap: 1, doe: (x) => x.kies('overzicht') }]);
    const rows = dienstOverzicht(d).filter((r) => r.bron === 'wachtrij');
    const zonder = rows.filter((r) => r.deadline === null);
    expect(zonder.length).toBeGreaterThan(0);
    for (const r of zonder) {
      expect(r.deadlineTekst).toBe('geen deadline in dit model');
      expect(r.teLaatTekst).not.toMatch(/op tijd/);
    }
  });
});

describe('T14: overzicht met deadlines uit de log', () => {
  it('ontstaan, deadline, opgepakt en te laat komen uit de dienst; te laat = (opgepakt − deadline) × dt', () => {
    const d = startDienst('D2');
    d.stil('overdracht', false);
    speel(d, 1800, [{ stap: 300, doe: (x) => x.kies('mdo') }, { stap: 470, doe: (x) => x.kies('ic') }, { stap: 1000, doe: (x) => x.kies('mdo') }]);
    const rows = dienstOverzicht(d).filter((r) => r.bron === 'wachtrij');
    expect(rows.length).toBe(d.wachtrij.length);
    for (const r of rows) {
      const x = d.wachtrij.find((y) => y.id === r.item)!;
      expect(r.stap).toBe(x.stap);
      expect(r.klok).toBe(d.runner.clock(x.stap * d.dt));
      expect(r.deadline).toBe(x.deadline);
      expect(r.deadlineKlok).toBe(x.deadline === null ? null : d.runner.clock(x.deadline * d.dt));
      expect(r.opgepakt).toBe(x.opgepakt);
      expect(r.opgepaktKlok).toBe(x.opgepakt === null ? null : d.runner.clock(x.opgepakt * d.dt));
      expect(r.teLaatS).toBe(x.teLaat === null ? null : x.teLaat * d.dt);
      expect(r.gevolg).toBe(x.gevolg === null ? null : d.wachtrij.find((y) => y.id === x.gevolg)!.tekst);
    }
    // Een alarm dat te laat werd opgepakt, zegt hoeveel seconden.
    const laat = rows.find((r) => r.teLaatS !== null && r.teLaatS > 0);
    expect(laat?.teLaatTekst).toBe(`${laat?.teLaatS} s te laat`);
    // Het MDO besloot zonder jou; het overzicht zegt dat, met de keuze van het panel.
    expect(dienstOverzicht(d).some((r) => r.bron === 'besluit' && /besloot zonder jou/.test(r.tekst))).toBe(true);
  });
  it('een telefoontje en een gevolg in de wachtrij noemen wie belt en wat er gebeurde, met de kloktijd', () => {
    const d = startDienst('D2');
    d.stil('overdracht', false);
    speel(d, 600, [{ stap: 300, doe: (x) => x.kies('mdo') }]);
    const tel = d.wachtrij.find((x) => x.telefoon === 'seh')!;
    expect(wachtrijRegel(d, tel, true)).toMatch(/^10:53 · Telefoon · SEH belt/);
    const esc = d.wachtrij.find((x) => x.soort === 'telefoon' && x.bron !== null)!;
    expect(wachtrijRegel(d, esc, true)).toMatch(/Telefoon · Verpleegkundige bed 1 belt: SpO2/);
    const g = d.wachtrij.find((x) => x.soort === 'gevolg' && x.bron === tel.id)!;
    expect(wachtrijRegel(d, g, true)).toMatch(/· Gevolg · De SEH kreeg geen gehoor/);
  });
});

describe('aanvulling A2: een vervallen telefoontje van de verpleegkundige', () => {
  it('het overzicht zegt "vervallen", niet "op tijd" of "niet opgepakt"', () => {
    const d = startDienst('D1');
    d.stil('overdracht', false);
    speel(d, 430, [{ stap: 300, doe: (x) => x.kies('mdo') }]);
    const g = d.telefoon.gesprekken.find((x) => x.alarmItem !== null && x.status === 'gaat over')!;
    d.runner.finish('beëindigd');
    speel(d, g.deadlineStap + 5);
    expect(g.status).toBe('vervallen');
    const r = dienstOverzicht(d).find((x) => x.item === g.item)!;
    expect(r.teLaatTekst).toMatch(/^vervallen/);
    expect(r.teLaatTekst).toMatch(/zegt niets over hoe het met de patiënt gaat/);
    expect(wachtrijRegel(d, d.wachtrij.find((x) => x.id === g.item)!, true)).toMatch(/\(vervallen\)$/);
    expect(r.gevolg).toBeNull();
  });
});

describe('review R15.2a B1: elke oproep die overgaat is op te nemen', () => {
  const overgaand = (d: Dienst) => d.telefoon.gesprekken.filter((g) => g.status === 'gaat over').map((g) => g.id);
  const bedienbaar = (d: Dienst) => wachtrijZichtbaar(d).filter((x) => x.soort === 'telefoon' && wachtrijKnop(d, x) !== null).map((x) => x.telefoon);
  it('D2 vanaf 300 s in het MDO: op elke stap staat elk rinkelend telefoontje met een knop in beeld (de afdeling op 1327)', () => {
    const d = startDienst('D2');
    d.stil('overdracht', false);
    const gemist: string[] = [];
    let meer = 0;
    while (d.status === 'loopt') {
      if (d.stapIndex === 300) d.kies('mdo');
      if (d.nieuw().length > 4 && overgaand(d).length > 0) meer++;
      if (d.stapIndex === 1327) expect(overgaand(d)).toContain('afdeling');
      for (const id of overgaand(d)) if (!bedienbaar(d).includes(id)) gemist.push(`${id}@${d.stapIndex}`);
      d.stap();
    }
    expect(meer).toBeGreaterThan(0);
    expect(gemist).toEqual([]);
  });
  it('vijf oproepen tegelijk: alle vijf in beeld, op volgorde; de oudste is als eerste op te nemen', () => {
    const seh = DIENSTEN.find((x) => x.id === 'D2')!.telefoons!.find((t) => t.id === 'seh')!;
    const d = startDienst('D2', { telefoons: [1, 2, 3, 4, 5].map((n) => ({ ...seh, id: `seh-${n}`, begin_s: 10, deadline_s: n === 1 ? 5 : 90 })) });
    d.stil('overdracht', false);
    speel(d, 10);
    expect(bedienbaar(d)).toEqual(['seh-1', 'seh-2', 'seh-3', 'seh-4', 'seh-5']);
    expect(wachtrijKnop(d, wachtrijZichtbaar(d)[0]!)?.doe()).toBe(true);
    expect(d.lijn?.id).toBe('seh-1');
  });
  it('de nieuwste vier items blijven in beeld, zonder dubbele regels', () => {
    const d = startDienst('D2');
    d.stil('overdracht', false);
    speel(d, 1327, [{ stap: 300, doe: (x) => x.kies('mdo') }]);
    const ids = wachtrijZichtbaar(d).map((x) => x.id);
    expect(ids.slice(-4)).toEqual(d.nieuw().slice(-4).map((x) => x.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect([...ids].sort((a, b) => a - b)).toEqual(ids);
  });
});

describe('review R15.2a B4: een oproep op stap nul en de overdracht', () => {
  it('tijdens de overdracht gaat niets over; "Aan het werk" biedt de oproep één keer aan op stap 0', () => {
    const t = structuredClone(DIENSTEN.find((x) => x.id === 'D2')!.telefoons!);
    t[0]!.begin_s = 0;
    const d = startDienst('D2', { telefoons: t });
    expect([d.stilOm, d.telefoon.gesprek('seh')?.status, d.signalen]).toEqual([['overdracht'], 'gepland', 0]);
    d.stil('overdracht', false);
    expect(d.telefoon.gesprek('seh')?.status).toBe('gaat over');
    expect(d.wachtrij.filter((x) => x.telefoon === 'seh').map((x) => [x.stap, x.deadline])).toEqual([[0, 90]]);
  });
});
