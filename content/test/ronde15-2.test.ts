// Ronde 15.2a, de dienst met urgentie, deadline en gevolg, en de telefoon als taak (docs/rondes/ronde-15.md, T1–T13).
// De kern zonder DOM; de web-logica staat in apps/web/src/sim/dienst.test.ts (T14) en het scherm in e2e/run.mjs
// ("15.2 dienst", T15).
import { describe, expect, it } from 'vitest';
import {
  controleerDienstRegister, Dienst, dienstFouten, VERPLEEG_PREFIX as VERPL, playScript, speelDienstNa,
  type DienstContext, type DienstLog, type DienstPreset, type RunnerAction, type WachtrijItem,
} from '@dsim/scenario';
import { ENGINE_VERSION } from '@dsim/physio-engine';
import { defaultRegister } from '@dsim/parameters';
import { DIENSTEN, RUN_SCRIPTS, scenarioById } from '../index';
import { MDO_CASES } from '../../apps/web/src/mdo/cases';
import { bitDiff, RUNNER_SKIP, stateOf } from './bitdiff';

const ctx: DienstContext = {
  scenario: scenarioById,
  mdoCasus: (id) => {
    const c = MDO_CASES.find((x) => x.id === id);
    return c ? { id: c.id, titel: c.title, opties: c.options.map((o) => o.id), neiging: c.tendency.options[0] } : undefined;
  },
};
const D1 = DIENSTEN.find((d) => d.id === 'D1') as DienstPreset;
const D2 = DIENSTEN.find((d) => d.id === 'D2') as DienstPreset;
const reg = (id: string): number => {
  const v = defaultRegister().byId.get(id)?.[0]?.value;
  if (v === undefined) throw new Error(`niet in het register: ${id}`);
  return v;
};
const ESC = { high: reg('dienst.alarm_escalatie_hoog_s'), medium: reg('dienst.alarm_escalatie_middel_s') };
const ACHTER = { high: reg('dienst.achterwacht_hoog_s'), medium: reg('dienst.achterwacht_middel_s') };
const NEIGING_M2 = MDO_CASES.find((c) => c.id === 'M2')?.tendency.options[0];
const WHY = 'Twee aanvallen ondanks propranolol; anatomie en gewicht wegen mee.';
const script = (id: string) => (RUN_SCRIPTS.find((x) => x.id === id) as { actions: { t: number; action: RunnerAction }[] }).actions;

type Plan = { stap: number; doe: (d: Dienst) => void }[];
function speel(d: Dienst, plan: Plan, tot = Number.POSITIVE_INFINITY): Dienst {
  while (d.status === 'loopt' && d.stapIndex < tot) {
    for (const p of plan) if (p.stap === d.stapIndex) p.doe(d);
    d.stap();
  }
  return d;
}
const icPlan = (actions: { t: number; action: RunnerAction }[]): Plan => actions.map((a) => ({ stap: a.t, doe: (d) => d.handel({ taak: 'ic', actie: a.action }) }));
const focus = (stap: number, f: 'ic' | 'mdo' | 'overzicht'): Plan[number] => ({ stap, doe: (d) => d.kies(f) });
const op = (stap: number, gesprek: string): Plan[number] => ({ stap, doe: (d) => { d.handel({ taak: 'telefoon', actie: { type: 'opnemen', gesprek } }); } });
const neer = (stap: number): Plan[number] => ({ stap, doe: (d) => { d.handel({ taak: 'telefoon', actie: { type: 'ophangen' } }); } });
const antw = (stap: number, keuze: string): Plan[number] => ({ stap, doe: (d) => { d.handel({ taak: 'telefoon', actie: { type: 'antwoord', keuze } }); } });

const tel = (over: Partial<NonNullable<DienstPreset['telefoon']>[number]> & { id: string }): NonNullable<DienstPreset['telefoon']>[number] => ({
  beller: 'SEH', tekst: 'Een vraag', urgentie: 'middel', begin_s: 100, deadline_s: 30, duur_s: 20,
  keuzes: [{ id: 'a', label: 'Antwoord a' }, { id: 'b', label: 'Antwoord b' }], gevolg: 'De beller belt de achterwacht.', ...over,
});
/** D1 with the given calls (and nothing else changed). */
const metTel = (calls: NonNullable<DienstPreset['telefoon']>, over: Partial<DienstPreset> = {}): DienstPreset => ({ ...D1, ...over, telefoon: calls });

/** First high-priority alarm that arises with the learner away and still sounds at its deadline. */
function eersteHoog(d: Dienst): WachtrijItem {
  const a = d.wachtrij.find((x) => x.soort === 'alarm' && x.prioriteit === 'high' && (x.eind === null || x.eind > (x.deadline ?? 0)));
  if (!a) throw new Error('geen hoog alarm');
  return a;
}
/** Shift on D2 with the learner in the overview from step 1 (nothing picked up), up to step `tot`. */
const weg = (p: DienstPreset, tot: number, plan: Plan = []) => speel(new Dienst(p, ctx), [focus(1, 'overzicht'), ...plan], tot);

describe('T1 urgentie en deadline', () => {
  it('D2 bestaat; elk item draagt urgentie en deadline volgens zijn soort', () => {
    expect(D2).toBeDefined();
    const d = weg(D2, 1500, icPlan(script('V6-goed')));
    const soorten = new Set(d.wachtrij.map((x) => x.soort));
    for (const s of ['alarm', 'uitslag', 'mdo_begin', 'telefoon']) expect(soorten, s).toContain(s);
    for (const x of d.wachtrij) {
      expect(['hoog', 'middel', 'laag'], `${x.id} ${x.soort}`).toContain(x.urgentie);
      if (x.soort === 'alarm') {
        expect(x.urgentie).toBe({ high: 'hoog', medium: 'middel', low: 'laag' }[x.prioriteit ?? 'low']);
        const esc = x.prioriteit === 'high' ? ESC.high : x.prioriteit === 'medium' ? ESC.medium : null;
        expect(x.deadline).toBe(esc === null ? null : x.stap + esc / d.dt);
      } else if (x.soort === 'mdo_begin') {
        expect(x.deadline).toBe(d.mdo.beginStap + (D2.mdo.deadline_s as number) / d.dt);
      } else if (x.soort === 'uitslag' || x.soort === 'ic_einde') {
        expect(x.urgentie).toBe('laag');
        expect(x.deadline).toBeNull();
      } else if (x.soort === 'telefoon' && x.gesprek && !x.gesprek.startsWith('verpl')) {
        const t = (D2.telefoon ?? []).find((c) => c.id === x.gesprek)!;
        expect(x.urgentie).toBe(t.urgentie);
        expect(x.stap).toBe(t.begin_s / d.dt);
        expect(x.deadline).toBe((t.begin_s + t.deadline_s) / d.dt);
      }
    }
  });
  it('de escalatietijden staan in het register, placeholder, met een bron', () => {
    for (const id of ['dienst.alarm_escalatie_hoog_s', 'dienst.alarm_escalatie_middel_s', 'dienst.achterwacht_hoog_s', 'dienst.achterwacht_middel_s', 'dienst.verpleegkundige_gesprek_s']) {
      const e = defaultRegister().byId.get(id)?.[0];
      expect(e, id).toBeDefined();
      expect(e?.validation_status).toBe('placeholder');
      expect(e!.value).toBeGreaterThan(0);
    }
  });
});

describe('T2 een alarm dat niemand ziet, wordt doorgebeld', () => {
  const ref = weg(D2, 900);
  const A = eersteHoog(ref);
  const D = A.deadline as number;
  it('het eerste hoge alarm heeft zijn deadline na de escalatietijd', () => {
    expect(D).toBe(A.stap + ESC.high / ref.dt);
  });
  for (const [naam, k, esc] of [['net vóór de deadline gezien', D - 1, false], ['op de deadline gezien', D, false], ['net na de deadline gezien', D + 1, true]] as const) {
    it(naam, () => {
      const d = weg(D2, D + 5, [focus(k, 'ic')]);
      const a = d.wachtrij.find((x) => x.id === A.id)!;
      const call = d.wachtrij.find((x) => x.soort === 'telefoon' && x.bron === A.id);
      expect(a.opgepakt).toBe(k);
      expect(a.teLaat).toBe(Math.max(0, k - D));
      expect(!!call).toBe(esc);
      if (call) {
        expect(call.stap).toBe(D);
        expect(call.tekst).toMatch(/^Verpleegkundige bed 1 belt: /);
        expect(call.tekst).toContain(`al ${ESC.high} s`);
        expect(call.alarm).toBe(A.alarm);
        expect(call.deadline).toBe(D + ACHTER.high / d.dt);
        // Je kwam toch: het telefoontje vervalt, geen achterwacht.
        expect(d.telefoon.gesprek(call.gesprek as string)?.status).toBe('vervallen');
        expect(a.gevolg).toBe(call.id);
      }
    });
  }
  it('blijft ook het telefoontje liggen, dan "achterwacht ingeschakeld" op de deadline van het telefoontje', () => {
    const d = weg(D2, D + ACHTER.high + 5);
    const call = d.wachtrij.find((x) => x.soort === 'telefoon' && x.bron === A.id)!;
    const g = d.wachtrij.find((x) => x.soort === 'gevolg' && x.bron === call.id);
    expect(d.telefoon.gesprek(call.gesprek as string)?.status).toBe('niet opgenomen');
    expect(g?.stap).toBe(call.deadline);
    expect(g?.tekst).toMatch(/^Achterwacht ingeschakeld/);
    expect(call.gevolg).toBe(g?.id);
  });
  it('het telefoontje van de verpleegkundige op zijn deadline opnemen is op tijd; erna niet', () => {
    const D3 = D + ACHTER.high / ref.dt;
    const op1 = weg(D2, D3 + 2, [op(D3, `verpl-${A.id}`)]);
    expect(op1.wachtrij.some((x) => x.soort === 'gevolg')).toBe(false);
    const op2 = weg(D2, D3 + 2, [op(D3 + 1, `verpl-${A.id}`)]);
    expect(op2.wachtrij.filter((x) => x.soort === 'gevolg').length).toBe(1);
  });
  it('een alarm dat vóór zijn deadline voorbij is, escaleert niet; een alarm dat dan nog klinkt wel (beide kanten)', () => {
    const d = weg(D1, 1800);
    const alarms = d.wachtrij.filter((x) => x.soort === 'alarm' && x.deadline !== null);
    const voorbij = alarms.filter((x) => x.eind !== null && x.eind <= (x.deadline as number) && x.deadline! < d.stapIndex);
    const icEinde = d.wachtrij.find((y) => y.soort === 'ic_einde')?.stap ?? Number.POSITIVE_INFINITY;
    const klinkt = alarms.filter((x) => (x.eind === null || x.eind > (x.deadline as number)) && (x.deadline as number) < Math.min(d.stapIndex, icEinde));
    expect(voorbij.length).toBeGreaterThan(0);
    expect(klinkt.length).toBeGreaterThan(0);
    for (const a of voorbij) expect(d.wachtrij.some((x) => x.bron === a.id), `alarm ${a.id}`).toBe(false);
    for (const a of klinkt) expect(d.wachtrij.some((x) => x.soort === 'telefoon' && x.bron === a.id), `alarm ${a.id}`).toBe(true);
  });
  it('een alarm van lage prioriteit heeft geen deadline en escaleert niet', () => {
    const d = weg(D1, 1800);
    for (const a of d.wachtrij.filter((x) => x.soort === 'alarm' && x.prioriteit === 'low')) {
      expect(a.deadline).toBeNull();
      expect(d.wachtrij.some((x) => x.bron === a.id)).toBe(false);
    }
  });
});

describe('T3 het MDO besluit zonder jou', () => {
  const DL = 300 + (D2.mdo.deadline_s ?? NaN);
  const geval = (naam: string, plan: Plan) => it(naam, () => {
    const d = weg(D2, DL + 3, plan);
    expect(d.mdo.status).toBe('besloten zonder jou');
    expect(d.mdo.besluit).toEqual({ stap: DL, keuze: NEIGING_M2, waarom: '', zonderJou: true });
    expect(d.mdo.kanVoorleggen).toBe(false);
    expect(d.handel({ taak: 'mdo', actie: { type: 'voorleggen', keuze: 'correctie', waarom: WHY } })).toBe(false);
    const g = d.wachtrij.filter((x) => x.soort === 'gevolg' && x.taak === 'mdo');
    expect(g.length).toBe(1);
    expect(g[0]?.stap).toBe(DL);
    expect(g[0]?.tekst).toMatch(/besloten zonder jou/i);
    expect(d.wachtrij.find((x) => x.soort === 'mdo_begin')?.gevolg).toBe(g[0]?.id);
  });
  geval('nooit binnen geweest', []);
  geval('binnen geweest en weggegaan zonder besluit', [focus(400, 'mdo'), focus(450, 'overzicht')]);
  geval('binnen op de deadline, zonder voorstel (aanname A507)', [focus(400, 'mdo')]);
  it('een voorstel op de deadline is van jou; een stap later is het besloten zonder jou', () => {
    const vl = (k: number): Plan[number] => ({ stap: k, doe: (x) => { x.handel({ taak: 'mdo', actie: { type: 'voorleggen', keuze: 'palliatie', waarom: WHY } }); } });
    const a = weg(D2, DL + 3, [focus(400, 'mdo'), vl(DL)]);
    expect(a.mdo.status).toBe('besloten');
    expect(a.mdo.besluit).toEqual({ stap: DL, keuze: 'palliatie', waarom: WHY });
    expect(a.wachtrij.some((x) => x.soort === 'gevolg' && x.taak === 'mdo')).toBe(false);
    const b = weg(D2, DL + 3, [focus(400, 'mdo'), vl(DL + 1)]);
    expect(b.mdo.status).toBe('besloten zonder jou');
  });
  it('D1 heeft geen MDO-deadline: het MDO blijft open tot het einde (15.1 ongewijzigd)', () => {
    const d = weg(D1, 1800);
    expect(d.mdo.status).toBe('niet afgerond');
    expect(d.wachtrij.find((x) => x.soort === 'mdo_begin')?.deadline).toBeNull();
  });
});

describe('T4 oppakken per soort', () => {
  it('alarm: de IC openen; MDO: binnengaan; telefoon: opnemen. Opgepakt is niet afgehandeld', () => {
    const seh = (D2.telefoon ?? [])[0]!;
    const b = seh.begin_s;
    const d = weg(D2, b + 40, [focus(320, 'mdo'), focus(330, 'ic'), op(b + 5, seh.id)]);
    const mdo = d.wachtrij.find((x) => x.soort === 'mdo_begin')!;
    expect(mdo.opgepakt).toBe(320);
    expect(mdo.teLaat).toBe(0);
    for (const x of d.wachtrij.filter((y) => y.soort === 'alarm' && y.stap <= 330)) expect(x.opgepakt).toBe(x.inBeeld ? x.stap : Math.max(330, x.stap));
    const t = d.wachtrij.find((x) => x.gesprek === seh.id)!;
    expect(t.opgepakt).toBe(b + 5);
    expect(t.teLaat).toBe(0);
    // Naar de IC gaan pakt een telefoontje niet op.
    for (const x of d.wachtrij) expect(Object.keys(x)).not.toContain('afgehandeld');
  });
  it('te laat is het aantal stappen na de deadline; zonder deadline is het leeg', () => {
    const d = weg(D2, 800, [focus(700, 'mdo')]);
    const mdo = d.wachtrij.find((x) => x.soort === 'mdo_begin')!;
    expect(mdo.opgepakt).toBe(700);
    expect(mdo.teLaat).toBe(0);
    const late = weg(D2, 1000, [focus(950, 'mdo')]).wachtrij.find((x) => x.soort === 'mdo_begin')!;
    expect(late.teLaat).toBe(950 - (late.deadline as number));
    const s0 = weg(D2, 900, icPlan(script('V6-goed'))).wachtrij.find((x) => x.soort === 'uitslag')!.stap;
    const u = weg(D2, s0 + 10, [...icPlan(script('V6-goed')), focus(s0 + 5, 'ic')]).wachtrij.find((x) => x.soort === 'uitslag')!;
    expect(u.opgepakt).toBe(s0 + 5);
    expect(u.teLaat).toBeNull();
  });
});

describe('T5 een telefoontje opnemen en beantwoorden', () => {
  const p = metTel([tel({ id: 'seh', begin_s: 100, deadline_s: 30, duur_s: 20 })]);
  it('gaat over vanaf zijn begin; opnemen zet de focus op de telefoon voor de duur; daarna één antwoord', () => {
    // Zoals het MDO: het gaat over vanaf de stap van zijn begin.
    const d = speel(new Dienst(p, ctx), [focus(1, 'mdo')], 99);
    expect(d.telefoon.gesprek('seh')?.status).toBe('gepland');
    expect(d.wachtrij.some((x) => x.soort === 'telefoon')).toBe(false);
    d.stap();
    expect(d.telefoon.gesprek('seh')?.status).toBe('gaat over');
    expect(d.wachtrij.find((x) => x.gesprek === 'seh')?.stap).toBe(100);
    speel(d, [], 110);
    expect(d.handel({ taak: 'telefoon', actie: { type: 'opnemen', gesprek: 'seh' } })).toBe(true);
    expect(d.focus).toBe('telefoon');
    expect(d.telefoon.lijn?.id).toBe('seh');
    // Je ziet de IC niet zolang je belt: wisselen en IC-handelingen worden geweigerd.
    d.kies('ic');
    expect(d.focus).toBe('telefoon');
    expect(d.handel({ taak: 'ic', actie: { type: 'exam', part: 'longen' } })).toBe(false);
    speel(d, [], 129);
    expect(d.handel({ taak: 'telefoon', actie: { type: 'antwoord', keuze: 'a' } })).toBe(false);
    d.stap();
    expect(d.handel({ taak: 'telefoon', actie: { type: 'antwoord', keuze: 'x' } })).toBe(false);
    expect(d.handel({ taak: 'telefoon', actie: { type: 'antwoord', keuze: 'b' } })).toBe(true);
    const g = d.telefoon.gesprek('seh')!;
    expect(g.status).toBe('beantwoord');
    expect(g.antwoord).toEqual({ stap: 130, keuze: 'b' });
    expect(d.klok(g.antwoord!.stap)).toBe(d.runner.clock(130));
    expect(d.handel({ taak: 'telefoon', actie: { type: 'antwoord', keuze: 'a' } })).toBe(false);
    expect(d.focus).toBe('mdo');
    expect(d.log.regels.filter((r) => r.soort === 'handeling' && r.taak === 'telefoon').map((r) => r.stap)).toEqual([110, 130]);
  });
  it('niet opgenomen vóór de deadline: het gevolg uit de preset, als item', () => {
    const d = speel(new Dienst(p, ctx), [focus(1, 'mdo')], 140);
    expect(d.telefoon.gesprek('seh')?.status).toBe('niet opgenomen');
    const g = d.wachtrij.find((x) => x.soort === 'gevolg');
    expect(g?.stap).toBe(130);
    expect(g?.tekst).toContain('De beller belt de achterwacht.');
    expect(d.handel({ taak: 'telefoon', actie: { type: 'opnemen', gesprek: 'seh' } })).toBe(false);
  });
  it('een gesprek zonder vraag (de verpleegkundige) eindigt na zijn duur en zet de focus terug', () => {
    const ref = weg(D2, 900);
    const A = eersteHoog(ref);
    const D = A.deadline as number;
    const d = weg(D2, D + 2);
    d.handel({ taak: 'telefoon', actie: { type: 'opnemen', gesprek: `verpl-${A.id}` } });
    expect(d.focus).toBe('telefoon');
    speel(d, [], D + 2 + reg('dienst.verpleegkundige_gesprek_s') / d.dt);
    expect(d.telefoon.gesprek(`verpl-${A.id}`)?.status).toBe('beantwoord');
    expect(d.focus).toBe('overzicht');
    expect(d.telefoon.lijn).toBeNull();
  });
});

describe('T6 één lijn: wachten of afbreken', () => {
  const p = metTel([tel({ id: 'a', begin_s: 100, deadline_s: 30, duur_s: 60 }), tel({ id: 'b', beller: 'Afdeling', begin_s: 110, deadline_s: 20, duur_s: 10 })]);
  it('het tweede gaat over terwijl je belt en loopt zijn deadline af', () => {
    const d = speel(new Dienst(p, ctx), [op(100, 'a'), { stap: 115, doe: (x) => { expect(x.handel({ taak: 'telefoon', actie: { type: 'opnemen', gesprek: 'b' } })).toBe(false); } }], 140);
    expect(d.telefoon.gesprek('b')?.status).toBe('niet opgenomen');
    expect(d.wachtrij.find((x) => x.soort === 'gevolg')?.stap).toBe(130);
    expect(d.telefoon.gesprek('a')?.status).toBe('aan de lijn');
  });
  it('ophangen vóór de duur om mag: afgebroken, geen antwoord meer; dan kan het tweede', () => {
    const d = speel(new Dienst(p, ctx), [op(100, 'a'), neer(120), antw(121, 'a'), op(125, 'b')], 140);
    const a = d.telefoon.gesprek('a')!;
    expect(a.status).toBe('afgebroken');
    expect(a.antwoord).toBeNull();
    expect(d.telefoon.gesprek('b')?.status).toBe('aan de lijn');
    // Tegenlezing T1: afbreken zonder antwoord ontloopt het gevolg niet; de beller heeft nog steeds geen antwoord.
    const ga = d.wachtrij.find((x) => x.id === d.wachtrij.find((y) => y.gesprek === 'a')?.gevolg);
    expect(ga?.soort).toBe('gevolg');
    expect(ga?.stap).toBe(120);
    expect(ga?.tekst).toMatch(/afgebroken/);
    expect(d.wachtrij.filter((x) => x.soort === 'gevolg').length).toBe(1);
  });
  it('tegenlezing T3: het gevolg van het tweede telefoontje terwijl je belt, is nieuw (niet "in beeld")', () => {
    const d = speel(new Dienst(p, ctx), [op(100, 'a')], 140);
    const g = d.wachtrij.find((x) => x.soort === 'gevolg')!;
    expect(g.inBeeld).toBe(false);
    expect(g.gezien).toBeNull();
    expect(d.nieuw()).toContainEqual(g);
  });
});

describe('tegenlezing T1: opnemen en meteen ophangen ontloopt geen gevolg', () => {
  it('de verpleegkundige: afgebroken gesprek, het alarm nog niet gezien: op de oude deadline de achterwacht', () => {
    const A = eersteHoog(weg(D2, 900));
    const D = A.deadline as number;
    const id = `${VERPL}${A.id}`;
    const d = weg(D2, D + ACHTER.high + 3, [op(D + 1, id), neer(D + 1)]);
    expect(d.telefoon.gesprek(id)?.status).toBe('afgebroken');
    const g = d.wachtrij.find((x) => x.soort === 'gevolg' && x.taak === 'ic');
    expect(g?.stap).toBe(D + ACHTER.high);
    expect(g?.tekst).toMatch(/^Achterwacht ingeschakeld/);
  });
  it('een volledig gesprek met de verpleegkundige: geen achterwacht (zij weet dat je het weet)', () => {
    const A = eersteHoog(weg(D2, 900));
    const D = A.deadline as number;
    const d = weg(D2, D + ACHTER.high + 3, [op(D + 1, `${VERPL}${A.id}`)]);
    expect(d.telefoon.gesprek(`${VERPL}${A.id}`)?.status).toBe('beantwoord');
    expect(d.wachtrij.some((x) => x.soort === 'gevolg' && x.taak === 'ic')).toBe(false);
  });
  it('een telefoontje van buiten dat je afbreekt, geeft het gevolg; elk gesprek in P5-stijl laat iets zien', () => {
    const plan: Plan = [focus(300, 'mdo')];
    const d = new Dienst(D2, ctx);
    while (d.status === 'loopt' && d.stapIndex < 1800) {
      for (const x of plan) if (x.stap === d.stapIndex) x.doe(d);
      for (const g of d.telefoon.gesprekken.filter((y) => y.status === 'gaat over')) {
        d.handel({ taak: 'telefoon', actie: { type: 'opnemen', gesprek: g.id } });
        d.handel({ taak: 'telefoon', actie: { type: 'ophangen' } });
      }
      d.stap();
    }
    const extern = d.telefoon.gesprekken.filter((g) => !g.id.startsWith(VERPL));
    expect(extern.length).toBe(3);
    for (const g of extern) expect(d.wachtrij.find((x) => x.id === g.item)?.gevolg, g.id).not.toBeNull();
    expect(d.wachtrij.some((x) => x.soort === 'gevolg' && x.taak === 'ic')).toBe(true);
  });
});

describe('tegenlezing T5: na het einde van de casus belt niemand meer door', () => {
  it('K1 goed: een telefoontje van de verpleegkundige dat nog overgaat, vervalt bij het einde van de casus; geen achterwacht', () => {
    const s = scenarioById('K1')!;
    const p = { ...D1, ic: { ...D1.ic, scenario: 'K1' }, duur_s: s.end_conditions.time_limit_s + 600 };
    const d = speel(new Dienst(p, ctx), [focus(1, 'overzicht'), ...icPlan(script('K1-goed'))]);
    const einde = d.wachtrij.find((x) => x.soort === 'ic_einde')!.stap;
    expect(d.runner.status).toBe('gestabiliseerd');
    expect(d.wachtrij.some((x) => x.soort === 'gevolg' && x.stap > einde)).toBe(false);
    const verpl = d.telefoon.gesprekken.filter((g) => g.id.startsWith(VERPL));
    expect(verpl.length).toBeGreaterThan(0);
    for (const g of verpl) expect(g.status === 'gaat over' || g.status === 'niet opgenomen' && (g.einde as number) > einde, g.id).toBe(false);
    // Het MDO van D1 blijft open (geen voorstel), dus de dienst loopt tot de tijd om is; de telefoon houdt hem niet open.
    expect(d.telefoon.gesprekken.filter((g) => g.id.startsWith(VERPL)).every((g) => (g.einde as number) <= einde)).toBe(true);
  });
});

describe('tegenlezing T7: grenzen die de tests eerst niet raakten', () => {
  it('de deadline van het telefoontje is de achterwachttijd, niet de escalatietijd (verschillende waarden binnen het bereik)', () => {
    const d = new Dienst(D2, ctx);
    d.runner.params.values['dienst.achterwacht_hoog_s'] = 90;
    speel(d, [focus(1, 'overzicht')], 900);
    const call = d.wachtrij.find((x) => x.soort === 'telefoon' && x.alarm)!;
    expect(call.deadline).toBe(call.stap + 90);
  });
  // Het eerste alarm van V6 (SpO2 laag, middel) klinkt 178 s (probe in deze ronde: 182–360 s in D1 en D2).
  const vroeg = () => weg(D1, 400).wachtrij.find((x) => x.soort === 'alarm' && x.prioriteit === 'medium' && x.eind !== null)!;
  it('een alarm dat eindigt op de stap van zijn deadline escaleert niet; een stap later wel (les 16)', () => {
    const A = vroeg();
    const duur = (A.eind as number) - A.stap;
    expect(duur).toBeGreaterThan(60);
    for (const [esc, verwacht] of [[duur, false], [duur - 1, true]] as const) {
      const d = new Dienst(D1, ctx);
      d.runner.params.values['dienst.alarm_escalatie_middel_s'] = esc;
      speel(d, [focus(1, 'overzicht')], (A.eind as number) + 2);
      const a = d.wachtrij.find((x) => x.stap === A.stap && x.alarm === A.alarm)!;
      expect(a.deadline).toBe(A.stap + esc);
      expect(d.wachtrij.some((x) => x.soort === 'telefoon' && x.bron === a.id), `escalatie ${esc}`).toBe(verwacht);
    }
  });
  it('het telefoontje van de verpleegkundige vervalt als het alarm stopt, ook ongezien', () => {
    const A = vroeg();
    const d = new Dienst(D1, ctx);
    d.runner.params.values['dienst.alarm_escalatie_middel_s'] = 100;
    speel(d, [focus(1, 'overzicht')], (A.eind as number) + 2);
    const g = d.telefoon.gesprekken.find((x) => x.bron === d.wachtrij.find((y) => y.stap === A.stap && y.alarm === A.alarm)?.id)!;
    expect(g.begin).toBe(A.stap + 100);
    expect(g.status).toBe('vervallen');
    expect(g.einde).toBe(A.eind);
    expect(d.wachtrij.some((x) => x.soort === 'gevolg')).toBe(false);
  });
  it('de urgentie van het MDO komt uit de preset', () => {
    const d = weg({ ...D2, mdo: { ...D2.mdo, urgentie: 'hoog' } }, 310);
    expect(d.wachtrij.find((x) => x.soort === 'mdo_begin')?.urgentie).toBe('hoog');
  });
  it('tegenlezing T6: een gesprek dat pas op de laatste stap klaar is, kan nooit beantwoord worden: fout', () => {
    expect(dienstFouten(metTel([tel({ id: 'a', begin_s: 1780, duur_s: 20 })]), ctx).map((f) => f.veld)).toContain('telefoon.0.duur_s');
    expect(dienstFouten(metTel([tel({ id: 'a', begin_s: 1779, duur_s: 20 })]), ctx)).toEqual([]);
  });
  it('tegenlezing T8: een ontbrekende dienst-tijd in het register geeft een fout bij de start, geen stille escalatie', () => {
    const d = new Dienst(D2, ctx);
    const v = d.runner.params.values;
    expect(() => controleerDienstRegister({ ...v, 'dienst.achterwacht_middel_s': Number.NaN })).toThrow(/dienst\.achterwacht_middel_s/);
    expect(() => controleerDienstRegister(v)).not.toThrow();
  });
});

describe('T7 elk gevolg staat in wachtrij en log', () => {
  it('MDO, telefoon en achterwacht: elk een nieuw item en een regel in de dienstlog met dezelfde stap', () => {
    const d = weg(D2, 1800);
    const g = d.wachtrij.filter((x) => x.soort === 'gevolg');
    expect(new Set(g.map((x) => x.taak))).toEqual(new Set(['ic', 'mdo', 'telefoon']));
    for (const x of g) {
      expect(d.nieuw()).toContainEqual(x);
      expect(d.log.regels).toContainEqual({ stap: x.stap, soort: 'gevolg', item: x.id, tekst: x.tekst });
    }
    expect(d.log.regels.filter((r) => r.soort === 'gevolg').length).toBe(g.length);
  });
});

describe('T8 escalatie raakt de patiënt niet', () => {
  for (const [naam, p, acties, extra] of [
    ['D2 weg in het MDO, niets op de IC', D2, [], [focus(300, 'mdo')]],
    ['D2 goed spel met telefoontjes', D2, script('V6-goed'), [focus(300, 'mdo'), focus(360, 'ic')]],
    ['D1 weg, alarmen escaleren', D1, [], [focus(1, 'overzicht')]],
  ] as const) {
    it(naam, () => {
      const plan: Plan = [...icPlan([...acties]), ...extra];
      for (const c of p.telefoon ?? []) plan.push(op(c.begin_s + 1, c.id), antw(c.begin_s + 1 + c.duur_s, c.keuzes[0]!.id));
      const d = speel(new Dienst(p, ctx), plan);
      expect(d.wachtrij.some((x) => x.soort === 'telefoon')).toBe(true);
      const ok = acties.filter((a) => d.log.regels.some((r) => r.soort === 'handeling' && r.taak === 'ic' && r.stap === a.t));
      const alone = playScript(scenarioById(p.ic.scenario)!, [...ok], { maxSeconds: d.runner.t });
      if (alone.status === 'running') alone.finish('beëindigd');
      expect(d.runner.runlog.outcome_hash).toBe(alone.runlog.outcome_hash);
      expect(bitDiff(stateOf(d.runner), stateOf(alone), { skip: RUNNER_SKIP })).toBeNull();
    });
  }
  it('ENGINE_VERSION blijft 0.6.0', () => {
    expect(ENGINE_VERSION).toBe('0.6.0');
  });
});

describe('T9 eerlijk over wat geen gevolg heeft', () => {
  it('uitslag en einde van de casus hebben geen deadline en geen te laat; geen gevolg', () => {
    const d = weg(D2, 1800, icPlan(script('V6-goed')));
    for (const x of d.wachtrij.filter((y) => y.soort === 'uitslag' || y.soort === 'ic_einde' || y.soort === 'oproep')) {
      expect(x.deadline).toBeNull();
      expect(x.teLaat).toBeNull();
      expect(x.gevolg).toBeNull();
    }
  });
});

describe('T10 replay en beeldreeks met deadlines', () => {
  const plan: Plan = [
    ...icPlan(script('V6-goed')), focus(300, 'mdo'),
    op(601, 'seh'), neer(610), focus(611, 'ic'), op(1005, 'afdeling'), antw(1040, 'langs'), focus(800, 'mdo'),
  ];
  it('een dienstlog van D2 met opnemen, antwoorden, ophangen en wisselen speelt exact na', () => {
    const d = speel(new Dienst(D2, ctx), [...plan, { stap: 1300, doe: (x) => x.beeindig() }]);
    expect(d.log.formaat).toBe('dsim-dienst-intern/2');
    expect(d.log.regels.some((r) => r.soort === 'handeling' && r.taak === 'telefoon')).toBe(true);
    const r = speelDienstNa(structuredClone(d.log), ctx);
    expect(r.wachtrij).toEqual(d.wachtrij);
    expect(r.mdo.status).toBe(d.mdo.status);
    expect(r.mdo.besluit).toEqual(d.mdo.besluit);
    expect(r.telefoon.gesprekken).toEqual(d.telefoon.gesprekken);
    expect(r.log).toEqual(d.log);
    expect(r.runner.runlog.outcome_hash).toBe(d.runner.runlog.outcome_hash);
  });
  it('een log van formaat /1 wordt geweigerd met een melding', () => {
    const d = speel(new Dienst(D1, ctx), [], 10);
    d.beeindig();
    const oud = { ...structuredClone(d.log), formaat: 'dsim-dienst-intern/1' } as unknown as DienstLog;
    expect(() => speelDienstNa(oud, ctx)).toThrow(/dsim-dienst-intern\/1/);
  });
  let seed = 11;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const rijd = (f: () => number, tot: number) => {
    const d = new Dienst(D2, ctx);
    let gedaan = -1;
    while (d.status === 'loopt' && d.stapIndex < tot) {
      if (gedaan < d.stapIndex) {
        for (const p of plan) if (p.stap === d.stapIndex) p.doe(d);
        gedaan = d.stapIndex;
      }
      d.verstreken(f());
    }
    return d;
  };
  const ref = speel(new Dienst(D2, ctx), plan, 1200);
  for (const [naam, f] of [['1/10 s', () => 1 / 10], ['1/60 s', () => 1 / 60], ['1/144 s', () => 1 / 144], ['onregelmatig', () => (rnd() < 0.1 ? 1 + rnd() : rnd() * 0.2)]] as const) {
    it(`brokken van ${naam} geven dezelfde dienst`, () => {
      const d = rijd(f, 1200);
      expect(d.stapIndex).toBe(1200);
      expect(d.wachtrij).toEqual(ref.wachtrij);
      expect(d.telefoon.gesprekken).toEqual(ref.telefoon.gesprekken);
      expect(d.mdo.besluit).toEqual(ref.mdo.besluit);
      expect(d.log).toEqual(ref.log);
    });
  }
  it('oppakken gaat vóór een deadline in dezelfde stap, in beide volgordes van invoer', () => {
    const A = eersteHoog(weg(D2, 900));
    const D = A.deadline as number;
    const vl: Plan[number] = { stap: D, doe: (x) => { x.handel({ taak: 'mdo', actie: { type: 'voorleggen', keuze: 'correctie', waarom: WHY } }); } };
    const a = weg(D2, D + 3, [focus(300, 'mdo'), focus(D, 'ic'), vl]);
    const b = weg(D2, D + 3, [focus(300, 'mdo'), vl, focus(D, 'ic')]);
    expect(a.wachtrij.some((x) => x.bron === A.id)).toBe(false);
    expect(a.wachtrij).toEqual(b.wachtrij);
    expect(a.mdo.besluit).toEqual(b.mdo.besluit);
  });
});

describe('T11 geen deadline verloopt bij stilstand', () => {
  it('met de klok stil vlak vóór een deadline verloopt er niets en gaat geen telefoon over; daarna als zonder pauze', () => {
    const A = eersteHoog(weg(D2, 900));
    const D = A.deadline as number;
    const zonder = weg(D2, D + 10);
    const d = weg(D2, D - 1);
    const voor = structuredClone(d.wachtrij);
    d.stil('pauze', true);
    for (let i = 0; i < 500; i++) d.verstreken(1);
    expect(d.stapIndex).toBe(D - 1);
    expect(d.wachtrij).toEqual(voor);
    expect(d.telefoon.gesprekken.every((g) => g.status === 'gepland' || g.status === 'gaat over')).toBe(true);
    d.stil('pauze', false);
    speel(d, [], D + 10);
    expect(d.wachtrij).toEqual(zonder.wachtrij);
  });
});

describe('T12 einde over alle taken', () => {
  it('"alles klaar" wacht op een telefoontje dat nog overgaat; daarna eindigt de dienst', () => {
    const p = metTel([tel({ id: 'laat', begin_s: 820, deadline_s: 100, duur_s: 20 })]);
    const d = speel(new Dienst(p, ctx), [...icPlan(script('V6-goed')), focus(300, 'mdo'), { stap: 320, doe: (x) => x.handel({ taak: 'mdo', actie: { type: 'voorleggen', keuze: 'correctie', waarom: WHY } }) }, focus(330, 'ic')]);
    expect(d.runner.status).toBe('gestabiliseerd');
    expect(d.runner.t).toBeLessThan(900);
    expect(d.log.eind_reden).toBe('alles klaar');
    // De deadline (920) verloopt in stap 920; de dienst eindigt daarna.
    expect(d.log.eind_stap).toBe(921);
    expect(d.telefoon.gesprek('laat')?.status).toBe('niet opgenomen');
  });
  it('wacht ook op een gesprek aan de lijn', () => {
    const p = metTel([tel({ id: 'laat', begin_s: 820, deadline_s: 100, duur_s: 20 })]);
    const d = speel(new Dienst(p, ctx), [...icPlan(script('V6-goed')), focus(300, 'mdo'), { stap: 320, doe: (x) => x.handel({ taak: 'mdo', actie: { type: 'voorleggen', keuze: 'correctie', waarom: WHY } }) }, focus(330, 'ic'), op(830, 'laat'), antw(860, 'a')]);
    expect(d.log.eind_stap).toBe(860 + 1);
    expect(d.telefoon.gesprek('laat')?.status).toBe('beantwoord');
  });
  it('bij het einde van de dienst heet een telefoontje zonder antwoord "niet beantwoord", ook aan de lijn', () => {
    const p = metTel([tel({ id: 'x', begin_s: 100, deadline_s: 300 }), tel({ id: 'y', begin_s: 100, deadline_s: 300, duur_s: 50 })]);
    const d = speel(new Dienst(p, ctx), [op(110, 'y'), { stap: 120, doe: (z) => z.beeindig() }]);
    expect(d.telefoon.gesprek('x')?.status).toBe('niet beantwoord');
    expect(d.telefoon.gesprek('y')?.status).toBe('niet beantwoord');
    expect(d.telefoon.lijn).toBeNull();
  });
});

describe('T13 schema van D2', () => {
  const fout = (p: unknown) => dienstFouten(p, ctx).map((f) => f.veld);
  it('D1 en D2 zijn geldig', () => {
    expect(dienstFouten(D1, ctx)).toEqual([]);
    expect(dienstFouten(D2, ctx)).toEqual([]);
    expect((D2.telefoon ?? []).length).toBe(3);
  });
  it('wat niet kan, geeft een fout met het veld', () => {
    expect(fout(metTel([tel({ id: 'a', begin_s: 1800 })]))).toContain('telefoon.0.begin_s');
    expect(fout(metTel([tel({ id: 'a', begin_s: -1 })]))).toContain('telefoon.0.begin_s');
    expect(fout(metTel([tel({ id: 'a', deadline_s: 0 })]))).toContain('telefoon.0.deadline_s');
    expect(fout(metTel([tel({ id: 'a', duur_s: 0 })]))).toContain('telefoon.0.duur_s');
    expect(fout(metTel([tel({ id: 'a', begin_s: 1790, duur_s: 20 })]))).toContain('telefoon.0.duur_s');
    expect(fout(metTel([tel({ id: 'a', keuzes: [] })]))).toContain('telefoon.0.keuzes');
    expect(fout(metTel([tel({ id: 'a' }), tel({ id: 'a' })]))).toContain('telefoon.1.id');
    expect(fout(metTel([tel({ id: 'verpl-1' })]))).toContain('telefoon.0.id');
    expect(fout({ ...D2, mdo: { ...D2.mdo, deadline_s: 0 } })).toContain('mdo.deadline_s');
    const zonderNeiging: DienstContext = { ...ctx, mdoCasus: (id) => { const c = ctx.mdoCasus(id); return c ? { ...c, neiging: undefined } : undefined; } };
    expect(dienstFouten(D2, zonderNeiging).map((f) => f.veld)).toContain('mdo.deadline_s');
    expect(fout(metTel([tel({ id: 'a', begin_s: 1700, duur_s: 20 })]))).toEqual([]);
  });
});
