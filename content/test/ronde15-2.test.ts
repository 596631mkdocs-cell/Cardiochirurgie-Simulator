// Ronde 15.2a, de dienst met urgentie, deadline en gevolg, en de telefoon als taak (docs/rondes/ronde-15.md, T1–T13).
// De kern zonder DOM; de web-logica (T9, T14) staat in apps/web/src/sim/dienst.test.ts en het scherm (T15) in
// e2e/run.mjs ("15.2 dienst").
import { describe, expect, it } from 'vitest';
import {
  DeelstapInvoer, Dienst, dienstFouten, findBlindTerms, playScript, speelDienstNa,
  type DienstContext, type DienstPreset, type DienstTaak, type RunnerAction, type WachtrijItem,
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
const kopie = (p: DienstPreset): DienstPreset => structuredClone(p);
const script = (id: string) => (RUN_SCRIPTS.find((x) => x.id === id) as { actions: { t: number; action: RunnerAction }[] }).actions;
const WHY = 'Twee aanvallen ondanks propranolol; anatomie en gewicht wegen mee.';
const reg = (id: string): number => (defaultRegister().byId.get(id)?.[0]?.value as number);
const HOOG = reg('dienst.alarm_escalatie_hoog_s');
const MIDDEL = reg('dienst.alarm_escalatie_middel_s');
const ACHTERWACHT = reg('dienst.achterwacht_s');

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
const opnemen = (stap: number, id: string): Plan[number] => ({ stap, doe: (d) => { d.handel({ taak: 'telefoon', actie: { type: 'opnemen', id } }); } });
const antwoord = (stap: number, id: string, keuze: string): Plan[number] => ({ stap, doe: (d) => { d.handel({ taak: 'telefoon', actie: { type: 'antwoord', id, keuze } }); } });
const ophangen = (stap: number, id: string): Plan[number] => ({ stap, doe: (d) => { d.handel({ taak: 'telefoon', actie: { type: 'ophangen', id } }); } });
const voorleggen = (stap: number, keuze = 'correctie'): Plan[number] => ({ stap, doe: (d) => { d.handel({ taak: 'mdo', actie: { type: 'voorleggen', keuze, waarom: WHY } }); } });
const item = (d: Dienst, f: (x: WachtrijItem) => boolean): WachtrijItem => {
  const x = d.wachtrij.find(f);
  if (!x) throw new Error(`geen item: ${d.wachtrij.map((y) => `${y.soort}@${y.stap}`).join(', ')}`);
  return x;
};
/** The first high-priority alarm item that arose while the learner was in the MDO (V6: SpO2 kritisch laag on 360 s). */
const hoogInMdo = (d: Dienst) => item(d, (x) => x.soort === 'alarm' && x.prioriteit === 'high' && !x.inBeeld);

describe('T1: urgentie en deadline op elk item', () => {
  it('alarm uit de prioriteit met deadline uit het register; MDO uit de preset; telefoon uit de preset; uitslag en einde laag zonder deadline', () => {
    const d = speel(new Dienst(D2, ctx), [focus(300, 'mdo')], 1300);
    for (const x of d.wachtrij) {
      expect(['hoog', 'middel', 'laag'], `${x.soort}@${x.stap}`).toContain(x.urgentie);
      if (x.soort === 'alarm') {
        expect(x.urgentie).toBe(({ high: 'hoog', medium: 'middel', low: 'laag' } as const)[x.prioriteit ?? 'low']);
        const s = x.prioriteit === 'high' ? HOOG : x.prioriteit === 'medium' ? MIDDEL : null;
        expect(x.deadline).toBe(s === null ? null : x.stap + s);
      }
      if (x.soort === 'uitslag' || x.soort === 'ic_einde' || x.soort === 'oproep') {
        expect(x.urgentie).toBe('laag');
        expect(x.deadline).toBeNull();
      }
    }
    const mdo = item(d, (x) => x.soort === 'mdo_begin');
    expect([mdo.urgentie, mdo.deadline]).toEqual(['middel', 300 + 600]);
    const seh = item(d, (x) => x.telefoon === 'seh');
    expect([seh.soort, seh.taak, seh.stap, seh.urgentie, seh.deadline]).toEqual(['telefoon', 'telefoon', 480, 'hoog', 480 + 90]);
    expect(d.wachtrij.some((x) => x.soort === 'alarm' && x.prioriteit === 'high')).toBe(true);
  });
  it('de escalatietijden staan in het register, placeholder', () => {
    for (const id of ['dienst.alarm_escalatie_hoog_s', 'dienst.alarm_escalatie_middel_s', 'dienst.achterwacht_s', 'dienst.gesprek_verpleegkundige_s']) {
      const e = defaultRegister().byId.get(id)?.[0];
      expect(e?.validation_status, id).toBe('placeholder');
      expect(e?.value, id).toBeGreaterThan(0);
    }
  });
  it('een MDO zonder deadline in de preset (D1) heeft geen deadline en geen gevolg', () => {
    const d = speel(new Dienst(D1, ctx), [], 1500);
    const mdo = item(d, (x) => x.soort === 'mdo_begin');
    expect(mdo.deadline).toBeNull();
    expect(d.mdo.status).toBe('open');
  });
});

describe('T2: een alarm dat niemand ziet, wordt doorgebeld', () => {
  const inMdo = (terug: number | null) => speel(new Dienst(D1, ctx), [focus(300, 'mdo'), ...(terug === null ? [] : [focus(terug, 'ic')])], 700);
  it('niet gezien: op de deadline belt de verpleegkundige van bed 1, met het alarm en hoe lang al; daarna de achterwacht', () => {
    const d = inMdo(null);
    const a = hoogInMdo(d);
    const tel = item(d, (x) => x.soort === 'telefoon' && x.bron === a.id);
    expect(tel.stap).toBe(a.deadline);
    expect(tel.taak).toBe('telefoon');
    expect(tel.beller).toBe('Verpleegkundige bed 1');
    expect(tel.tekst).toMatch(/SpO2 kritisch laag/);
    expect(tel.tekst).toMatch(new RegExp(`al ${HOOG / 60} minu`));
    expect(tel.deadline).toBe((a.deadline as number) + ACHTERWACHT);
    expect(a.gevolg).toBe(tel.id);
    const aw = item(d, (x) => x.soort === 'gevolg' && x.bron === tel.id);
    expect(aw.stap).toBe(tel.deadline);
    expect(aw.tekst).toMatch(/[Aa]chterwacht ingeschakeld/);
    expect(d.telefoon.gesprek(tel.telefoon as string)?.status).toBe('niet opgenomen');
  });
  for (const [naam, delta, esc] of [['net vóór', -1, false], ['op', 0, false], ['net na', 1, true]] as const) {
    it(`de IC openen ${naam} de deadline: ${esc ? 'wel' : 'geen'} telefoontje, te laat ${esc ? 1 : 0}`, () => {
      const ref = inMdo(null);
      const dl = hoogInMdo(ref).deadline as number;
      const d = inMdo(dl + delta);
      const a = hoogInMdo(d);
      expect(a.opgepakt).toBe(dl + delta);
      expect(a.teLaat).toBe(Math.max(0, delta));
      expect(d.wachtrij.some((x) => x.soort === 'telefoon' && x.bron === a.id)).toBe(esc);
      // Bij een escalatie haalt de IC openen ook het telefoontje op (je bent aan bed).
      if (esc) expect(d.telefoon.gesprek(`esc-${a.id}`)?.status).toBe('aan bed');
      expect(d.wachtrij.some((x) => x.soort === 'gevolg')).toBe(false);
    });
  }
  it('een alarm dat vóór zijn deadline voorbij is, escaleert niet; een dat nog loopt wel (beide kanten)', () => {
    // V6 niets doen, vanaf 1 s weg van de IC: "SpO2 laag" (182 s) gaat op 360 s over in "SpO2 kritisch laag", vóór zijn
    // deadline; het kritische alarm loopt door tot na de zijne.
    const d = speel(new Dienst(D1, ctx), [focus(1, 'overzicht')], 1500);
    const alarmen = d.wachtrij.filter((x) => x.soort === 'alarm' && x.deadline !== null && (x.deadline as number) < 1500);
    const voorbij = alarmen.filter((x) => x.eind !== null && x.eind <= (x.deadline as number));
    const lopend = alarmen.filter((x) => x.eind === null || x.eind > (x.deadline as number));
    expect(voorbij.length).toBeGreaterThan(0);
    expect(lopend.length).toBeGreaterThan(0);
    for (const x of voorbij) expect(x.gevolg, `${x.tekst}@${x.stap}`).toBeNull();
    for (const x of lopend) expect(x.gevolg, `${x.tekst}@${x.stap}`).not.toBeNull();
  });
  it('een alarm met lage prioriteit wordt niet doorgebeld', () => {
    const d = speel(new Dienst(D1, ctx), [focus(1, 'mdo')], 1700);
    for (const x of d.wachtrij.filter((y) => y.soort === 'alarm' && y.prioriteit === 'low')) {
      expect(x.deadline).toBeNull();
      expect(x.gevolg).toBeNull();
    }
  });
});

describe('T3: het MDO besluit zonder jou', () => {
  it('nooit binnen geweest: op begin + deadline besluit het panel met zijn neiging; daarna kan voorleggen niet meer', () => {
    const d = speel(new Dienst(D2, ctx), [], 901);
    expect(d.mdo.status).toBe('besloten zonder jou');
    expect(d.mdo.zonderJou).toEqual({ stap: 900, keuze: 'correctie', aanwezig: false });
    expect(d.mdo.besluit).toBeNull();
    expect(d.mdo.kanVoorleggen).toBe(false);
    d.kies('mdo');
    expect(d.handel({ taak: 'mdo', actie: { type: 'voorleggen', keuze: 'palliatie', waarom: WHY } })).toBe(false);
    expect(d.mdo.waaromNiet).toMatch(/zonder jou/);
    const g = item(d, (x) => x.soort === 'gevolg' && x.taak === 'mdo');
    expect(g.stap).toBe(900);
    expect(item(d, (x) => x.soort === 'mdo_begin').gevolg).toBe(g.id);
  });
  it('binnen geweest en weggegaan zonder besluit: dezelfde deadline', () => {
    const d = speel(new Dienst(D2, ctx), [focus(310, 'mdo'), focus(350, 'ic')], 901);
    expect(d.mdo.status).toBe('besloten zonder jou');
    expect(d.mdo.zonderJou?.stap).toBe(900);
    expect(item(d, (x) => x.soort === 'mdo_begin').opgepakt).toBe(310);
  });
  it('een voorstel in de stap van de deadline telt nog (oppakken gaat vóór); een stap later niet', () => {
    const op = speel(new Dienst(D2, ctx), [focus(300, 'mdo'), voorleggen(900)], 905);
    expect(op.mdo.status).toBe('besloten');
    expect(op.mdo.besluit?.stap).toBe(900);
    expect(op.wachtrij.some((x) => x.soort === 'gevolg' && x.taak === 'mdo')).toBe(false);
    const na = speel(new Dienst(D2, ctx), [focus(300, 'mdo'), voorleggen(901)], 905);
    expect(na.mdo.status).toBe('besloten zonder jou');
  });
});

describe('T4: oppakken per soort', () => {
  it('alarm: de IC openen; telefoon: opnemen; MDO: binnengaan. Te laat in stappen na de deadline', () => {
    const d = speel(new Dienst(D2, ctx), [focus(300, 'mdo'), focus(320, 'ic'), opnemen(500, 'seh'), focus(950, 'mdo')], 960);
    const a = d.wachtrij.filter((x) => x.soort === 'alarm' && !x.inBeeld && x.stap >= 300 && x.stap <= 320);
    for (const x of a) expect([x.opgepakt, x.gezien, x.teLaat]).toEqual([320, 320, 0]);
    const seh = item(d, (x) => x.telefoon === 'seh');
    expect([seh.opgepakt, seh.teLaat]).toEqual([500, 0]);
    const mdo = item(d, (x) => x.soort === 'mdo_begin');
    expect([mdo.opgepakt, mdo.teLaat]).toEqual([300, 0]);
    // Te laat binnen: het MDO is al besloten zonder jou; het item bewaart hoe laat.
    const laat = speel(new Dienst(D2, ctx), [focus(950, 'mdo')], 960);
    const m2 = item(laat, (x) => x.soort === 'mdo_begin');
    expect([m2.opgepakt, m2.teLaat]).toEqual([950, 50]);
  });
  it('een item heet "opgepakt", nooit "afgehandeld"', () => {
    const d = speel(new Dienst(D2, ctx), [focus(300, 'mdo')], 1000);
    expect(JSON.stringify(d.wachtrij)).not.toMatch(/afgehandeld/);
    expect(Object.keys(d.wachtrij[0] as object)).toContain('opgepakt');
  });
});

describe('T5: een telefoontje opnemen en beantwoorden', () => {
  it('gaat over van begin tot deadline; opnemen zet de focus op de telefoon; na de duur een antwoord, één keer', () => {
    const d = speel(new Dienst(D2, ctx), [], 479);
    const g = () => d.telefoon.gesprek('seh')!;
    expect(g().status).toBe('gepland');
    d.stap();
    expect(d.stapIndex).toBe(480);
    expect(g().status).toBe('gaat over');
    speel(d, [], 490);
    expect(d.handel({ taak: 'telefoon', actie: { type: 'opnemen', id: 'seh' } })).toBe(true);
    expect(d.focus).toBe('telefoon');
    expect(g().status).toBe('aan de lijn');
    expect(d.lijn?.id).toBe('seh');
    // Vóór de duur (45 s) kan antwoorden niet.
    speel(d, [], 534);
    expect(d.handel({ taak: 'telefoon', actie: { type: 'antwoord', id: 'seh', keuze: 'komen' } })).toBe(false);
    d.stap();
    expect(d.stapIndex).toBe(535);
    expect(d.handel({ taak: 'telefoon', actie: { type: 'antwoord', id: 'seh', keuze: 'bestaat-niet' } })).toBe(false);
    expect(d.handel({ taak: 'telefoon', actie: { type: 'antwoord', id: 'seh', keuze: 'komen' } })).toBe(true);
    expect(d.handel({ taak: 'telefoon', actie: { type: 'antwoord', id: 'seh', keuze: 'cardioloog' } })).toBe(false);
    expect(g().status).toBe('beantwoord');
    expect(g().antwoord).toEqual({ stap: 535, keuze: 'komen' });
    expect(d.klok(535)).toBe(d.runner.clock(535));
    expect(d.lijn).toBeNull();
    expect(d.log.regels.filter((r) => r.soort === 'handeling' && r.taak === 'telefoon').length).toBe(2);
    speel(d, [], 700);
    expect(d.wachtrij.some((x) => x.soort === 'gevolg' && x.bron === item(d, (y) => y.telefoon === 'seh').id)).toBe(false);
  });
  it('niet opgenomen vóór de deadline: het gevolg uit de preset, als item', () => {
    const d = speel(new Dienst(D2, ctx), [], 600);
    expect(d.telefoon.gesprek('seh')?.status).toBe('niet opgenomen');
    const seh = item(d, (x) => x.telefoon === 'seh');
    const g = item(d, (x) => x.soort === 'gevolg' && x.bron === seh.id);
    expect(g.stap).toBe(570);
    expect(g.tekst).toBe(D2.telefoons?.find((t) => t.id === 'seh')?.gevolg);
    expect(seh.gevolg).toBe(g.id);
    expect(d.handel({ taak: 'telefoon', actie: { type: 'opnemen', id: 'seh' } })).toBe(false);
  });
  it('opnemen op de deadline telt nog; een stap later niet meer', () => {
    const op = speel(new Dienst(D2, ctx), [opnemen(570, 'seh')], 580);
    expect(op.telefoon.gesprek('seh')?.status).toBe('aan de lijn');
    const na = speel(new Dienst(D2, ctx), [opnemen(571, 'seh')], 580);
    expect(na.telefoon.gesprek('seh')?.status).toBe('niet opgenomen');
    expect(na.focus).toBe('ic');
  });
});

describe('T6: één lijn: wachten of afbreken', () => {
  it('het tweede telefoontje gaat over terwijl je belt; het loopt zijn deadline af als het gesprek te lang duurt', () => {
    const p = kopie(D2);
    const lab = p.telefoons!.find((t) => t.id === 'lab')!;
    lab.begin_s = 500;
    lab.deadline_s = 20;
    const d = speel(new Dienst(p, ctx), [opnemen(490, 'seh')], 530);
    expect(d.telefoon.gesprek('lab')?.status).toBe('niet opgenomen');
    expect(d.handel({ taak: 'telefoon', actie: { type: 'opnemen', id: 'lab' } })).toBe(false);
    expect(d.lijn?.id).toBe('seh');
    const l = item(d, (x) => x.telefoon === 'lab');
    expect(l.deadline).toBe(520);
    expect(d.wachtrij.some((x) => x.soort === 'gevolg' && x.bron === l.id)).toBe(true);
  });
  it('opnemen terwijl je aan de lijn bent kan niet; ophangen vóór de duur mag, dan is het gesprek afgebroken en kan antwoorden niet meer', () => {
    const p = kopie(D2);
    p.telefoons!.find((t) => t.id === 'lab')!.begin_s = 500;
    const d = speel(new Dienst(p, ctx), [opnemen(490, 'seh')], 505);
    expect(d.handel({ taak: 'telefoon', actie: { type: 'opnemen', id: 'lab' } })).toBe(false);
    expect(d.handel({ taak: 'telefoon', actie: { type: 'ophangen', id: 'seh' } })).toBe(true);
    expect(d.telefoon.gesprek('seh')?.status).toBe('afgebroken');
    expect(d.telefoon.gesprek('seh')?.opgehangen).toBe(505);
    expect(d.handel({ taak: 'telefoon', actie: { type: 'antwoord', id: 'seh', keuze: 'komen' } })).toBe(false);
    expect(d.handel({ taak: 'telefoon', actie: { type: 'opnemen', id: 'lab' } })).toBe(true);
    expect(d.lijn?.id).toBe('lab');
  });
  it('naar een andere taak gaan tijdens een gesprek hangt op (afgebroken)', () => {
    const d = speel(new Dienst(D2, ctx), [opnemen(490, 'seh'), focus(500, 'ic')], 510);
    expect(d.telefoon.gesprek('seh')?.status).toBe('afgebroken');
    expect(d.focus).toBe('ic');
  });
});

describe('T7: elk gevolg staat in wachtrij, log en overzicht', () => {
  it('escalatie, achterwacht, MDO zonder jou en een niet opgenomen telefoontje: elk een item en een logregel', () => {
    const d = speel(new Dienst(D2, ctx), [focus(300, 'overzicht')]);
    const gevolgen = d.wachtrij.filter((x) => x.soort === 'gevolg' || (x.soort === 'telefoon' && x.bron !== null));
    const regels = d.log.regels.filter((r) => r.soort === 'gevolg');
    expect(gevolgen.length).toBeGreaterThanOrEqual(4);
    expect(regels.map((r) => (r as { item: number }).item).sort((a, b) => a - b)).toEqual(gevolgen.map((x) => x.id).sort((a, b) => a - b));
    for (const g of gevolgen) {
      const r = regels.find((x) => (x as { item: number }).item === g.id) as { stap: number; bron: number };
      expect(r.stap).toBe(g.stap);
      expect(r.bron).toBe(g.bron);
      const bron = d.wachtrij.find((x) => x.id === g.bron)!;
      expect(bron.gevolg).toBe(g.id);
      expect(g.stap).toBe(bron.deadline);
      expect(g.inBeeld).toBe(false);
    }
    expect(new Set(gevolgen.map((g) => d.wachtrij.find((x) => x.id === g.bron)!.soort))).toEqual(new Set(['alarm', 'telefoon', 'mdo_begin']));
  });
});

describe('T8: escalatie raakt de patiënt niet', () => {
  const gevallen: [string, DienstPreset, Plan, { t: number; action: RunnerAction }[]][] = [
    ['D1 in het MDO, alarmen escaleren', D1, [focus(300, 'mdo')], []],
    ['D2 niets opnemen', D2, [focus(300, 'mdo')], []],
    ['D2 goed spel, telefoontjes roepen je weg', D2, [opnemen(480, 'seh'), antwoord(530, 'seh', 'komen'), focus(540, 'ic'), opnemen(905, 'lab'), ophangen(910, 'lab'), focus(911, 'mdo'), voorleggen(920), focus(930, 'ic')], script('V6-goed')],
  ];
  for (const [naam, p, plan, acties] of gevallen) {
    it(naam, () => {
      const d = speel(new Dienst(p, ctx), [...icPlan(acties), ...plan]);
      expect(d.wachtrij.some((x) => x.soort === 'gevolg' || x.soort === 'telefoon')).toBe(true);
      const alone = playScript(scenarioById(p.ic.scenario)!, acties, { maxSeconds: d.runner.t });
      if (alone.status === 'running') alone.finish('beëindigd');
      expect(d.runner.runlog.outcome_hash).toBe(alone.runlog.outcome_hash);
      expect(bitDiff(stateOf(d.runner), stateOf(alone), { skip: RUNNER_SKIP })).toBeNull();
      expect(d.runner.log.length).toBe(alone.log.length);
    });
  }
  it('ENGINE_VERSION blijft 0.6.0', () => expect(ENGINE_VERSION).toBe('0.6.0'));
});

describe('T9: eerlijk over wat geen gevolg heeft', () => {
  it('een uitslag of het einde van de casus heeft geen deadline en geen gevolg, ook lang na ontstaan', () => {
    const d = speel(new Dienst(D2, ctx), [focus(1, 'overzicht')]);
    const zonder = d.wachtrij.filter((x) => x.soort === 'uitslag' || x.soort === 'ic_einde' || x.soort === 'oproep');
    expect(zonder.length).toBeGreaterThan(0);
    for (const x of zonder) expect([x.deadline, x.gevolg, x.teLaat]).toEqual([null, null, null]);
  });
});

describe('T10: replay en beeldreeks met deadlines', () => {
  const plan: Plan = [
    ...icPlan(script('V6-goed')), focus(300, 'mdo'), opnemen(430, 'esc-'), opnemen(490, 'seh'), ophangen(500, 'seh'),
    focus(505, 'ic'), opnemen(905, 'lab'), antwoord(936, 'lab', 'controle'), focus(940, 'mdo'), focus(1300, 'ic'),
  ];
  // The nurse's call has an id that depends on the alarm item; the plan fills it in when it is due.
  const echt = (p: Plan): Plan => p.map((x) => (x.stap === 430 ? { stap: 430, doe: (d: Dienst) => { const t = d.telefoon.gesprekken.find((g) => g.status === 'gaat over' && g.id.startsWith('esc-')); if (t) d.handel({ taak: 'telefoon', actie: { type: 'opnemen', id: t.id } }); } } : x));
  it('een dienstlog van D2 speelt exact na: wachtrij, MDO, antwoorden en gevolgen', () => {
    const d = speel(new Dienst(D2, ctx), echt(plan));
    expect(d.log.formaat).toBe('dsim-dienst-intern/2');
    expect(d.log.regels.some((r) => r.soort === 'gevolg')).toBe(true);
    expect(d.telefoon.gesprekken.some((g) => g.status === 'afgebroken')).toBe(true);
    expect(d.telefoon.gesprek('lab')?.antwoord?.keuze).toBe('controle');
    const r = speelDienstNa(structuredClone(d.log), ctx);
    expect(r.wachtrij).toEqual(d.wachtrij);
    expect(r.log).toEqual(d.log);
    expect(r.mdo.status).toBe(d.mdo.status);
    expect(r.mdo.zonderJou).toEqual(d.mdo.zonderJou);
    expect(r.telefoon.gesprekken).toEqual(d.telefoon.gesprekken);
    expect(r.runner.runlog.outcome_hash).toBe(d.runner.runlog.outcome_hash);
  });
  it('een log van het oude formaat (/1) wordt geweigerd met een melding', () => {
    const d = speel(new Dienst(D1, ctx), [], 5);
    d.beeindig();
    expect(() => speelDienstNa({ ...structuredClone(d.log), formaat: 'dsim-dienst-intern/1' } as unknown as typeof d.log, ctx)).toThrow(/formaat/);
  });
  it('dezelfde handelingen bij brokken van 1/10, 1/60, 1/144 s en onregelmatig: dezelfde dienst', () => {
    let seed = 11;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    const reeksen: (() => number)[] = [() => 1 / 10, () => 1 / 60, () => 1 / 144, () => (rnd() < 0.1 ? 1 + rnd() * 2 : rnd() * 0.2)];
    const ref = speel(new Dienst(D2, ctx), echt(plan), 1400);
    for (const f of reeksen) {
      const d = new Dienst(D2, ctx);
      const p = echt(plan);
      let gedaan = -1;
      while (d.status === 'loopt' && d.stapIndex < 1400) {
        if (gedaan !== d.stapIndex) {
          gedaan = d.stapIndex;
          for (const x of p) if (x.stap === d.stapIndex) x.doe(d);
        }
        d.verstreken(Math.min(f(), (1400 - d.stapIndex) * d.dt, 3));
      }
      expect([d.stapIndex, d.status]).toEqual([ref.stapIndex, ref.status]);
      expect(d.wachtrij).toEqual(ref.wachtrij);
      expect(d.telefoon.gesprekken).toEqual(ref.telefoon.gesprekken);
      expect(d.log.regels).toEqual(ref.log.regels);
    }
  });
  it('een deadline en twee keer oppakken in dezelfde stap: oppakken gaat vóór, in beide volgordes', () => {
    // De deadline van het eerste hoge alarm in het MDO; op diezelfde stap loopt ook de deadline van de SEH af.
    const ref = speel(new Dienst(D1, ctx), [focus(300, 'mdo')], 700);
    const dl = hoogInMdo(ref).deadline as number;
    const p = kopie(D2);
    const seh = p.telefoons!.find((t) => t.id === 'seh')!;
    seh.begin_s = dl - seh.deadline_s;
    const naar = (eerst: 'ic' | 'tel') => (d: Dienst) => {
      const ic = () => d.kies('ic');
      const tel = () => d.handel({ taak: 'telefoon', actie: { type: 'opnemen', id: 'seh' } });
      if (eerst === 'ic') { ic(); tel(); } else { tel(); ic(); }
    };
    const a = speel(new Dienst(p, ctx), [focus(300, 'mdo'), { stap: dl, doe: naar('ic') }], dl + 5);
    const b = speel(new Dienst(p, ctx), [focus(300, 'mdo'), { stap: dl, doe: naar('tel') }], dl + 5);
    for (const d of [a, b]) {
      expect(item(d, (x) => x.telefoon === 'seh').deadline).toBe(dl);
      expect(hoogInMdo(d).teLaat).toBe(0);
      expect(item(d, (x) => x.telefoon === 'seh').teLaat).toBe(0);
      expect(d.wachtrij.some((x) => x.bron !== null && x.bron !== hoogInMdo(d).id && x.bron !== item(d, (y) => y.telefoon === 'seh').id)).toBe(false);
      expect(d.wachtrij.some((x) => x.bron === hoogInMdo(d).id)).toBe(false);
    }
    const kern = (d: Dienst) => d.wachtrij.filter((x) => x.soort !== 'gevolg').map((x) => [x.id, x.soort, x.opgepakt, x.teLaat]);
    expect(kern(b)).toEqual(kern(a));
    // Aanvulling A1: opnemen en meteen ophangen (b) is geen antwoord; de SEH krijgt dan het gevolg op de deadline.
    expect(a.wachtrij.some((x) => x.soort === 'gevolg')).toBe(false);
    expect(b.wachtrij.filter((x) => x.soort === 'gevolg').map((x) => x.tekst)).toEqual([expect.stringMatching(/zonder antwoord/)]);
    // Wat wel van de volgorde afhangt, is waar je eindigt: eerst opnemen en dan naar de IC hangt op (één lijn).
    expect([a.focus, a.telefoon.gesprek('seh')?.status]).toEqual(['telefoon', 'aan de lijn']);
    expect([b.focus, b.telefoon.gesprek('seh')?.status]).toEqual(['ic', 'afgebroken']);
  });
  it('binnengaan in het MDO op zijn deadline is geen besluit: het panel besluit dan zonder jou', () => {
    const p = kopie(D2);
    p.mdo.deadline_s = 120;
    const d = speel(new Dienst(p, ctx), [focus(1, 'overzicht'), focus(420, 'mdo')], 425);
    expect(item(d, (x) => x.soort === 'mdo_begin').teLaat).toBe(0);
    expect(d.mdo.status).toBe('besloten zonder jou');
  });
});

describe('T11: geen deadline verloopt bij stilstand', () => {
  for (const reden of ['pauze', 'overdracht', 'bellen', 'interpretatie']) {
    it(`${reden}: geen telefoon gaat over en geen deadline verloopt; daarna op dezelfde stap`, () => {
      const d = speel(new Dienst(D2, ctx), [], 479);
      const n = d.wachtrij.length;
      d.stil(reden, true);
      for (let i = 0; i < 400; i++) d.verstreken(1 / 4);
      expect(d.stapIndex).toBe(479);
      expect(d.wachtrij.length).toBe(n);
      expect(d.telefoon.gesprek('seh')?.status).toBe('gepland');
      d.stil(reden, false);
      speel(d, [], 571);
      expect(item(d, (x) => x.telefoon === 'seh').deadline).toBe(570);
      expect(d.telefoon.gesprek('seh')?.status).toBe('niet opgenomen');
    });
  }
});

describe('T12: einde over alle taken', () => {
  it('"alles klaar" wacht op een telefoontje dat nog overgaat of aan de lijn is', () => {
    const p = kopie(D2);
    p.telefoons = [p.telefoons!.find((t) => t.id === 'seh')!];
    // IC gestabiliseerd (833 s, goed spel) en MDO besloten op 320; de SEH belt pas op 900.
    p.telefoons[0]!.begin_s = 900;
    const d = speel(new Dienst(p, ctx), [...icPlan(script('V6-goed')), focus(300, 'mdo'), voorleggen(320), focus(330, 'ic'), opnemen(910, 'seh')], 950);
    expect(d.runner.status).toBe('gestabiliseerd');
    expect(d.mdo.status).toBe('besloten');
    expect(d.status).toBe('loopt');
    speel(d, [antwoord(955, 'seh', 'komen')]);
    expect([d.log.eind_reden, d.log.eind_stap]).toEqual(['alles klaar', 956]);
  });
  it('een telefoontje dat bij het einde nog overgaat of aan de lijn is, heet "niet beantwoord"; een dat nog moest komen "niet begonnen"', () => {
    const a = speel(new Dienst(D2, ctx), [], 500);
    a.beeindig();
    expect(a.telefoon.gesprek('seh')?.status).toBe('niet beantwoord');
    expect(a.telefoon.gesprek('lab')?.status).toBe('niet begonnen');
    const b = speel(new Dienst(D2, ctx), [opnemen(490, 'seh')], 500);
    b.beeindig();
    expect(b.telefoon.gesprek('seh')?.status).toBe('niet beantwoord');
  });
});

describe('T13: schema van D2', () => {
  it('D1 en D2 zijn geldig', () => {
    expect(dienstFouten(D1, ctx)).toEqual([]);
    expect(dienstFouten(D2, ctx)).toEqual([]);
  });
  const fout = (f: (p: DienstPreset) => void) => {
    const p = kopie(D2);
    f(p);
    return dienstFouten(p, ctx).map((x) => x.veld);
  };
  it('telefoontje buiten de dienst, deadline of duur ≤ 0, gesprek langer dan de dienst, geen keuzes, MDO-deadline ≤ 0: fout met het veld', () => {
    expect(fout((p) => { p.telefoons![0]!.begin_s = 1800; })).toContain('telefoons.0.begin_s');
    expect(fout((p) => { p.telefoons![0]!.begin_s = -1; })).toContain('telefoons.0.begin_s');
    expect(fout((p) => { p.telefoons![1]!.deadline_s = 0; })).toContain('telefoons.1.deadline_s');
    expect(fout((p) => { p.telefoons![1]!.duur_s = 0; })).toContain('telefoons.1.duur_s');
    expect(fout((p) => { p.telefoons![2]!.duur_s = 2000; })).toContain('telefoons.2.duur_s');
    expect(fout((p) => { p.telefoons![2]!.keuzes = []; })).toContain('telefoons.2.keuzes');
    expect(fout((p) => { p.mdo.deadline_s = 0; })).toContain('mdo.deadline_s');
    expect(fout((p) => { p.telefoons![1]!.id = 'seh'; })).toContain('telefoons.1.id');
  });
  it('een preset die niet kan, start niet', () => {
    const p = kopie(D2);
    p.telefoons![0]!.keuzes = [];
    expect(() => new Dienst(p, ctx)).toThrow(/telefoons\.0\.keuzes/);
  });
  it('D2 noemt geen blinde term van zijn casus', () => {
    const s = scenarioById(D2.ic.scenario)!;
    expect(findBlindTerms(JSON.stringify(D2), s.blind_terms ?? [])).toEqual([]);
  });
});

describe('15.2b: het contract voor een extra taak (de OK-oproep, OK-spoor)', () => {
  class Oproep implements DienstTaak {
    readonly id = 'proef-ok';
    klaar = false;
    item: number | null = null;
    constructor(private d: () => Dienst) {}
    stap(k: number): void {
      if (k === 100) this.item = this.d().meld(this.id, { tekst: 'De OK roept', urgentie: 'hoog', deadline_s: 30, gevolg: 'De OK start met de achterwacht' });
    }
    einde(): void {}
  }
  it('een extra taak meldt een item met urgentie, deadline en gevolg; oppakken is de taak openen', () => {
    const houder: { d?: Dienst } = {};
    const t = new Oproep(() => houder.d as Dienst);
    const d = new Dienst(D1, ctx, [t]);
    houder.d = d;
    speel(d, [], 200);
    const x = item(d, (y) => y.id === t.item);
    expect([x.taak, x.urgentie, x.stap, x.deadline]).toEqual(['proef-ok', 'hoog', 100, 130]);
    expect(item(d, (y) => y.bron === x.id).tekst).toBe('De OK start met de achterwacht');
    const h2: { d?: Dienst } = {};
    const u = new Oproep(() => h2.d as Dienst);
    const e = new Dienst(D1, ctx, [u]);
    h2.d = e;
    speel(e, [{ stap: 120, doe: (z) => z.kies('proef-ok') }], 200);
    expect(item(e, (y) => y.id === u.item).opgepakt).toBe(120);
    expect(e.wachtrij.some((y) => y.soort === 'gevolg')).toBe(false);
  });
  it('V373 punt 5: de deelstap van een taak is een geheel getal k·n + j vanaf de dienststap', () => {
    const inv = new DeelstapInvoer<number>(120);
    for (let k = 0; k <= 1800; k += 7) for (let j = 0; j < 120; j++) expect(inv.index(k + j / 120, 1)).toBe(k * 120 + j);
  });
});

// Tegenlezing van 15.2a (blind, Opus): elke bevinding eerst als falende test.
describe('tegenlezing T1: elk gevolg geeft een signaal (pieper), ook aan de telefoon', () => {
  it('de teller van signalen stijgt bij elk gevolg, ook als tegelijk een telefoontje ophoudt met overgaan', () => {
    const e = new Dienst(D2, ctx);
    expect(e.signalen).toBe(0);
    let vorige = e.signalen;
    let gevolgen = 0;
    const gemist: number[] = [];
    while (e.status === 'loopt') {
      if (e.stapIndex === 300) e.kies('mdo');
      const n = e.wachtrij.length;
      e.stap();
      const nieuw = e.wachtrij.slice(n).filter((x) => x.bron !== null).length;
      gevolgen += nieuw;
      if (nieuw > 0 && e.signalen <= vorige) gemist.push(e.stapIndex);
      vorige = e.signalen;
    }
    expect(gevolgen).toBeGreaterThan(3);
    expect(gemist).toEqual([]);
  });
  it('een gevolg dat ontstaat terwijl je belt of na een gesprek op de telefoon staat, is niet "in beeld" en staat nieuw in de wachtrij', () => {
    // Om 570 (deadline van de SEH) ben je aan de lijn met de verpleegkundige of met het lab.
    const p = kopie(D2);
    p.telefoons!.find((t) => t.id === 'lab')!.begin_s = 560;
    const d = speel(new Dienst(p, ctx), [opnemen(565, 'lab')], 575);
    expect(d.lijn?.id).toBe('lab');
    const g = item(d, (x) => x.soort === 'gevolg' && x.bron === item(d, (y) => y.telefoon === 'seh').id);
    expect([g.inBeeld, g.gezien, g.opgepakt]).toEqual([false, null, null]);
    expect(d.nieuw().map((x) => x.id)).toContain(g.id);
  });
});

describe('tegenlezing T2: met het overzicht open is een gevolg van de telefoon gezien', () => {
  it('ontstaat het met het overzicht in beeld, dan is het gezien bij ontstaan', () => {
    const d = speel(new Dienst(D2, ctx), [focus(300, 'overzicht')], 575);
    const g = item(d, (x) => x.soort === 'gevolg' && x.bron === item(d, (y) => y.telefoon === 'seh').id);
    expect(g.gezien).toBe(570);
    expect(d.nieuw().map((x) => x.id)).not.toContain(g.id);
  });
});

describe('tegenlezing T3: opnemen en ophangen is geen oplossing', () => {
  it('ophangen bij de verpleegkundige zonder naar bed te gaan: de achterwacht volgt alsnog op haar deadline', () => {
    const d = speel(new Dienst(D1, ctx), [focus(300, 'mdo'), { stap: 425, doe: (x) => { const g = x.telefoon.gesprekken.find((y) => y.status === 'gaat over'); if (g) { x.handel({ taak: 'telefoon', actie: { type: 'opnemen', id: g.id } }); x.handel({ taak: 'telefoon', actie: { type: 'ophangen', id: g.id } }); } } }], 700);
    const tel = item(d, (x) => x.soort === 'telefoon' && x.bron === hoogInMdo(d).id);
    expect(d.telefoon.gesprek(tel.telefoon as string)?.status).toBe('afgebroken');
    const aw = item(d, (x) => x.soort === 'gevolg' && x.bron === tel.id);
    expect(aw.stap).toBe(tel.deadline);
  });
  it('wie na het ophangen vóór de deadline naar bed gaat, krijgt geen achterwacht', () => {
    const d = speel(new Dienst(D1, ctx), [focus(300, 'mdo'), { stap: 425, doe: (x) => { const g = x.telefoon.gesprekken.find((y) => y.status === 'gaat over'); if (g) { x.handel({ taak: 'telefoon', actie: { type: 'opnemen', id: g.id } }); x.handel({ taak: 'telefoon', actie: { type: 'ophangen', id: g.id } }); } } }, focus(430, 'ic')], 700);
    expect(d.wachtrij.some((x) => x.soort === 'gevolg')).toBe(false);
  });
});

describe('tegenlezing T5: aanwezig in het MDO maar geen voorstel', () => {
  it('het besluit zonder jou legt vast dat je erbij was, en de tekst zegt "zonder jouw voorstel"', () => {
    const d = speel(new Dienst(D2, ctx), [focus(300, 'mdo')], 905);
    expect(d.mdo.zonderJou).toEqual({ stap: 900, keuze: 'correctie', aanwezig: true });
    expect(item(d, (x) => x.soort === 'gevolg' && x.taak === 'mdo').tekst).toMatch(/zonder jouw voorstel/);
    const weg = speel(new Dienst(D2, ctx), [], 905);
    expect(weg.mdo.zonderJou?.aanwezig).toBe(false);
  });
});

describe('tegenlezing T6: na het einde van de IC-casus escaleert geen alarm meer', () => {
  it('een ongezien alarm van een casus die eindigde, geeft geen telefoontje', () => {
    const d = speel(new Dienst(D2, ctx), [focus(300, 'mdo'), { stap: 365, doe: (x) => x.runner.finish('beëindigd') }], 700);
    expect(d.wachtrij.some((x) => x.soort === 'telefoon' && x.bron !== null)).toBe(false);
  });
});

describe('tegenlezing T7: meld weigert een deadline die geen positief aantal seconden is', () => {
  it('−5, 0, NaN en oneindig geven een fout', () => {
    const d = new Dienst(D1, ctx);
    for (const s of [-5, 0, Number.NaN, Number.POSITIVE_INFINITY]) expect(() => d.meld('ic', { tekst: 'x', urgentie: 'laag', deadline_s: s })).toThrow(/deadline/);
  });
});
