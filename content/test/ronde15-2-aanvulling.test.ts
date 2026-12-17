// Ronde 15.2a, aanvulling na de vergelijking met de tweede bouw (#111): drie gaten in het gevolg van de telefoon.
// A1 opnemen en ophangen zonder antwoord heeft het gevolg van niet opnemen; A2 het telefoontje van de
// verpleegkundige vervalt als haar alarm stopt of de casus eindigt; A3 een gesprek dat pas op het einde van de dienst
// klaar is, kan niet beantwoord worden en start niet.
import { describe, expect, it } from 'vitest';
import { Dienst, dienstFouten, speelDienstNa, type DienstContext, type DienstPreset, type WachtrijItem } from '@dsim/scenario';
import { DIENSTEN, scenarioById } from '../index';
import { MDO_CASES } from '../../apps/web/src/mdo/cases';

const ctx: DienstContext = {
  scenario: scenarioById,
  mdoCasus: (id) => {
    const c = MDO_CASES.find((x) => x.id === id);
    return c ? { id: c.id, titel: c.title, opties: c.options.map((o) => o.id), neiging: c.tendency.options[0] } : undefined;
  },
};
const D1 = DIENSTEN.find((d) => d.id === 'D1') as DienstPreset;
const D2 = DIENSTEN.find((d) => d.id === 'D2') as DienstPreset;
const kopie = (p: DienstPreset): DienstPreset => structuredClone(p);
const SEH = D2.telefoons?.find((t) => t.id === 'seh');

type Plan = { stap: number; doe: (d: Dienst) => void }[];
function speel(d: Dienst, plan: Plan, tot = Number.POSITIVE_INFINITY): Dienst {
  while (d.status === 'loopt' && d.stapIndex < tot) {
    for (const p of plan) if (p.stap === d.stapIndex) p.doe(d);
    d.stap();
  }
  return d;
}
const focus = (stap: number, f: 'ic' | 'mdo' | 'overzicht'): Plan[number] => ({ stap, doe: (d) => d.kies(f) });
const opnemen = (stap: number, id: string): Plan[number] => ({ stap, doe: (d) => { d.handel({ taak: 'telefoon', actie: { type: 'opnemen', id } }); } });
const ophangen = (stap: number, id: string): Plan[number] => ({ stap, doe: (d) => { d.handel({ taak: 'telefoon', actie: { type: 'ophangen', id } }); } });
const antwoord = (stap: number, id: string, keuze: string): Plan[number] => ({ stap, doe: (d) => { d.handel({ taak: 'telefoon', actie: { type: 'antwoord', id, keuze } }); } });
const item = (d: Dienst, f: (x: WachtrijItem) => boolean): WachtrijItem => {
  const x = d.wachtrij.find(f);
  if (!x) throw new Error(`geen item: ${d.wachtrij.map((y) => `${y.soort}@${y.stap}`).join(', ')}`);
  return x;
};
const gevolgVan = (d: Dienst, x: WachtrijItem) => d.wachtrij.filter((y) => y.soort === 'gevolg' && y.bron === x.id);
/** The nurse's call that rings now (D1 with the learner in the MDO: SpO2 kritisch laag from 360 s, call at 420 s). */
const verpleegkundige = (d: Dienst) => d.telefoon.gesprekken.find((g) => g.alarmItem !== null && g.status === 'gaat over');

describe('A1: opnemen en ophangen zonder antwoord is geen antwoord', () => {
  it('opgehangen vóór de deadline: op de deadline het gevolg uit de preset, met de zin dat er geen antwoord kwam', () => {
    const d = speel(new Dienst(D2, ctx), [opnemen(490, 'seh'), ophangen(500, 'seh')], 600);
    const seh = item(d, (x) => x.telefoon === 'seh');
    expect(d.telefoon.gesprek('seh')?.status).toBe('afgebroken');
    const g = gevolgVan(d, seh);
    expect(g).toHaveLength(1);
    expect(g[0]?.stap).toBe(seh.deadline);
    expect(g[0]?.tekst).toMatch(/zonder antwoord/);
    expect(g[0]?.tekst).toContain(SEH?.gevolg);
    expect(seh.gevolg).toBe(g[0]?.id);
  });
  it('net vóór de deadline opgehangen: gevolg op de deadline; na de deadline opgehangen: gevolg meteen', () => {
    const voor = speel(new Dienst(D2, ctx), [opnemen(560, 'seh'), ophangen(569, 'seh')], 600);
    expect(gevolgVan(voor, item(voor, (x) => x.telefoon === 'seh'))[0]?.stap).toBe(570);
    const na = speel(new Dienst(D2, ctx), [opnemen(565, 'seh'), ophangen(580, 'seh')], 600);
    const seh = item(na, (x) => x.telefoon === 'seh');
    expect(gevolgVan(na, seh)).toHaveLength(1);
    expect(gevolgVan(na, seh)[0]?.stap).toBe(580);
  });
  it('wie antwoordt, krijgt geen gevolg; een gesprek zonder keuzes (de verpleegkundige) volgt zijn eigen regel', () => {
    const d = speel(new Dienst(D2, ctx), [opnemen(490, 'seh'), antwoord(535, 'seh', 'komen')], 700);
    expect(gevolgVan(d, item(d, (x) => x.telefoon === 'seh'))).toHaveLength(0);
  });
  it('speelt exact na', () => {
    const d = speel(new Dienst(D2, ctx), [opnemen(490, 'seh'), ophangen(500, 'seh'), opnemen(565, 'lab'), focus(570, 'ic'), ophangen(590, 'lab')], 700);
    d.beeindig();
    const r = speelDienstNa(structuredClone(d.log), ctx);
    expect(r.wachtrij).toEqual(d.wachtrij);
    expect(r.telefoon.gesprekken).toEqual(d.telefoon.gesprekken);
  });
});

describe('A2: het telefoontje van de verpleegkundige vervalt als haar reden weg is', () => {
  it('de casus eindigt terwijl ze belt: het telefoontje vervalt, geen achterwacht', () => {
    const d = speel(new Dienst(D1, ctx), [focus(300, 'mdo')], 430);
    const g = verpleegkundige(d);
    expect(g).toBeDefined();
    d.runner.finish('beëindigd');
    speel(d, [], (g?.deadlineStap ?? 0) + 5);
    expect(g?.status).toBe('vervallen');
    expect(d.wachtrij.some((x) => x.soort === 'gevolg')).toBe(false);
    expect(d.telefoon.klaar).toBe(true);
  });
  it('opgehangen en daarna eindigt de casus: geen achterwacht', () => {
    const d = speel(new Dienst(D1, ctx), [focus(300, 'mdo'), { stap: 425, doe: (x) => { const g = verpleegkundige(x); if (g) { x.handel({ taak: 'telefoon', actie: { type: 'opnemen', id: g.id } }); x.handel({ taak: 'telefoon', actie: { type: 'ophangen', id: g.id } }); } } }, { stap: 440, doe: (x) => x.runner.finish('beëindigd') }], 700);
    expect(d.telefoon.gesprekken.find((g) => g.alarmItem !== null)?.status).toBe('afgebroken');
    expect(d.wachtrij.some((x) => x.soort === 'gevolg')).toBe(false);
  });
  it('het alarm stopt terwijl ze belt: het telefoontje vervalt in die stap; loopt het door, dan de achterwacht (beide kanten)', () => {
    // SpO2 laag (middel) klinkt in V6 van 182 tot 360 s. Met een escalatietijd van 150 s belt de verpleegkundige om 332 s.
    const d = new Dienst(D2, ctx);
    d.escalatie.middel = 150 / d.dt;
    speel(d, [focus(1, 'overzicht')], 400);
    const a = item(d, (x) => x.soort === 'alarm' && x.prioriteit === 'medium' && x.stap === 182 / d.dt);
    const g = d.telefoon.gesprekken.find((x) => x.alarmItem === a.id);
    expect(g?.beginStap).toBe(332 / d.dt);
    expect(g?.deadlineStap).toBeGreaterThan(a.eind ?? 0);
    expect(g?.status).toBe('vervallen');
    const tel = item(d, (x) => x.telefoon === g?.id);
    expect(gevolgVan(d, tel)).toHaveLength(0);
    // The other side: the high alarm of 360 s escalates on its own and still sounds at its nurse's deadline, so the
    // backup is called. The lapsed call is not the end of the matter (tegenlezing aanvulling T3).
    speel(d, [], 500);
    const hoog = d.telefoon.gesprekken.find((x) => x.alarmItem !== null && x.alarmItem !== a.id);
    expect(hoog).toBeDefined();
    expect(hoog?.status).toBe('niet opgenomen');
    expect(gevolgVan(d, item(d, (x) => x.telefoon === hoog?.id))).toHaveLength(1);
  });
  it('opgehangen bij de verpleegkundige en daarna stopt haar alarm vóór haar deadline: geen achterwacht (tegenlezing T4)', () => {
    const d = new Dienst(D2, ctx);
    d.escalatie.middel = 150 / d.dt;
    speel(d, [focus(1, 'overzicht'), { stap: 340, doe: (x) => { const g = verpleegkundige(x); if (g) { x.handel({ taak: 'telefoon', actie: { type: 'opnemen', id: g.id } }); x.handel({ taak: 'telefoon', actie: { type: 'ophangen', id: g.id } }); } } }], 400);
    const g = d.telefoon.gesprekken.find((x) => x.beginStap === 332 / d.dt);
    expect(g?.status).toBe('afgebroken');
    expect(gevolgVan(d, item(d, (x) => x.telefoon === g?.id))).toHaveLength(0);
  });
  for (const delta of [-1, 0]) {
    it(`de casus eindigt ${delta === 0 ? 'in de stap van' : 'een stap vóór'} de deadline van de verpleegkundige: vervallen, geen achterwacht (tegenlezing T2)`, () => {
      const d = speel(new Dienst(D1, ctx), [focus(300, 'mdo')], 430);
      const g = verpleegkundige(d)!;
      speel(d, [], g.deadlineStap + delta);
      d.runner.finish('beëindigd');
      speel(d, [], g.deadlineStap + 5);
      expect(g.status).toBe('vervallen');
      expect(d.wachtrij.some((x) => x.soort === 'gevolg')).toBe(false);
    });
  }
});

describe('tegenlezing aanvulling T1: "alles klaar" wacht op het gevolg van een opgehangen telefoontje', () => {
  it('opgehangen zonder antwoord terwijl de rest klaar is: de dienst loopt door tot de deadline en geeft het gevolg', () => {
    const p = kopie(D2);
    p.telefoons = p.telefoons!.filter((t) => t.id === 'seh');
    const plan = [focus(300, 'mdo'), { stap: 301, doe: (x: Dienst) => { x.handel({ taak: 'mdo', actie: { type: 'voorleggen', keuze: 'correctie', waarom: 'Twee aanvallen ondanks propranolol; anatomie en gewicht wegen mee.' } }); } }, { stap: 470, doe: (x: Dienst) => x.runner.finish('beëindigd') }, opnemen(481, 'seh'), ophangen(482, 'seh')];
    const d = speel(new Dienst(p, ctx), plan);
    const seh = item(d, (x) => x.telefoon === 'seh');
    expect(gevolgVan(d, seh)).toHaveLength(1);
    expect(gevolgVan(d, seh)[0]?.stap).toBe(seh.deadline);
    expect(d.log.eind_reden).toBe('alles klaar');
    expect(d.log.eind_stap).toBeGreaterThan(seh.deadline ?? 0);
  });
});

describe('A3: een gesprek moet vóór het einde van de dienst beantwoord kunnen worden', () => {
  it('een gesprek dat pas op de laatste stap klaar is, geeft een fout met het veld; een stap eerder mag', () => {
    const p = kopie(D2);
    const t = p.telefoons![2]!;
    t.begin_s = p.duur_s - t.duur_s;
    expect(dienstFouten(p, ctx).map((x) => x.veld)).toContain('telefoons.2.duur_s');
    t.begin_s = p.duur_s - t.duur_s - 1;
    expect(dienstFouten(p, ctx).map((x) => x.veld)).not.toContain('telefoons.2.duur_s');
    const d = speel(new Dienst(p, ctx), [opnemen(t.begin_s, t.id), antwoord(t.begin_s + t.duur_s, t.id, t.keuzes[0]!.id)]);
    expect(d.telefoon.gesprek(t.id)?.status).toBe('beantwoord');
  });
});
