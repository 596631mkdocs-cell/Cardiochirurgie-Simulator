// Ronde 15.1, de dienst: één klok met een taakwachtrij (docs/rondes/ronde-15.md, D1–D16). De kern zonder DOM; de
// web-logica staat in apps/web/src/sim/dienst.test.ts en het scherm in e2e/run.mjs ("15.1 dienst").
import { describe, expect, it } from 'vitest';
import {
  DeelstapInvoer, Dienst, DienstFout, dienstFouten, findBlindTerms, playScript, ScenarioRunner, speelDienstNa,
  type DienstContext, type DienstPreset, type DienstTaak, type RunnerAction,
} from '@dsim/scenario';
import { ENGINE_VERSION } from '@dsim/physio-engine';
import { DIENSTEN, RUN_SCRIPTS, SCENARIOS, scenarioById } from '../index';
import { MDO_CASES } from '../../apps/web/src/mdo/cases';
import { bitDiff, RUNNER_SKIP, stateOf } from './bitdiff';

const ctx: DienstContext = {
  scenario: scenarioById,
  mdoCasus: (id) => {
    const c = MDO_CASES.find((x) => x.id === id);
    return c ? { id: c.id, titel: c.title, opties: c.options.map((o) => o.id) } : undefined;
  },
};
const D1 = DIENSTEN.find((d) => d.id === 'D1') as DienstPreset;
type Over = Omit<Partial<DienstPreset>, 'ic' | 'mdo'> & { ic?: Partial<DienstPreset['ic']>; mdo?: Partial<DienstPreset['mdo']> };
const preset = (over: Over = {}): DienstPreset => ({
  ...D1, ...over, ic: { ...D1.ic, ...(over.ic ?? {}) }, mdo: { ...D1.mdo, ...(over.mdo ?? {}) },
});
const script = (id: string) => (RUN_SCRIPTS.find((x) => x.id === id) as { actions: { t: number; action: RunnerAction }[] }).actions;
const WHY = 'Twee aanvallen ondanks propranolol; anatomie en gewicht wegen mee.';

type Plan = { stap: number; doe: (d: Dienst) => void }[];
/** Play a shift step by step: the plan's lines of a time index before that step, as the screen does. */
function speel(d: Dienst, plan: Plan, tot = Number.POSITIVE_INFINITY): Dienst {
  while (d.status === 'loopt' && d.stapIndex < tot) {
    for (const p of plan) if (p.stap === d.stapIndex) p.doe(d);
    d.stap();
  }
  return d;
}
/** The ICU actions of an example run as plan lines (dt = 1 s: the time is the step). */
const icPlan = (actions: { t: number; action: RunnerAction }[]): Plan => actions.map((a) => ({ stap: a.t, doe: (d) => d.handel({ taak: 'ic', actie: a.action }) }));
const focus = (stap: number, f: 'ic' | 'mdo' | 'overzicht'): Plan[number] => ({ stap, doe: (d) => d.kies(f) });

describe('D1: één klok voor alle taken', () => {
  it('na elke stap staan de IC en de dienst op dezelfde tijd, en de tijden van het MDO zijn dienststappen', () => {
    const d = new Dienst(D1, ctx);
    const plan: Plan = [focus(305, 'mdo'), { stap: 320, doe: (x) => x.handel({ taak: 'mdo', actie: { type: 'voorleggen', keuze: 'correctie', waarom: WHY } }) }, focus(330, 'ic')];
    let n = 0;
    while (d.status === 'loopt' && d.stapIndex < 700) {
      for (const p of plan) if (p.stap === d.stapIndex) p.doe(d);
      d.stap();
      n++;
      expect(d.stapIndex).toBe(n);
      expect(d.runner.t).toBe(d.t);
      expect(d.runner.stepIndex).toBe(d.stapIndex);
    }
    expect(d.dt).toBe(d.runner.runlog.dt);
    expect(d.mdo.geopend).toBe(300);
    expect(d.mdo.besluit?.stap).toBe(320);
    expect(Number.isInteger(d.mdo.geopend) && Number.isInteger(d.mdo.besluit?.stap)).toBe(true);
    // De kloktijd komt van de klok van de IC: één klok.
    expect(d.klok(300)).toBe(d.runner.clock(300));
    expect(d.klok(300)).toBe('10:50');
  });
});

describe('D2: de IC loopt door terwijl je in het MDO zit', () => {
  for (const [naam, acties] of [['niets doen', []], ['goed spel', script('V6-goed')]] as const) {
    it(`V6 ${naam}: 300 s in het MDO zijn 300 stappen van de patiënt, en er ontstaat een alarm`, () => {
      const d = speel(new Dienst(D1, ctx), icPlan([...acties]), 300);
      d.kies('mdo');
      const t0 = d.runner.t;
      expect(d.mdo.status).toBe('open');
      speel(d, icPlan([...acties].filter((a) => a.t < 300)), 600);
      expect(d.focus).toBe('mdo');
      expect(d.runner.t - t0).toBe(300);
      const alarms = d.wachtrij.filter((x) => x.soort === 'alarm' && x.stap > 300 && x.stap <= 600);
      expect(alarms.length).toBeGreaterThan(0);
      expect(alarms.every((x) => !x.inBeeld && x.gezien === null)).toBe(true);
    });
  }
});

describe('D3: IC in de dienst is bit voor bit de losse IC', () => {
  const gevallen: [string, DienstPreset, { t: number; action: RunnerAction }[]][] = [
    ['V6 niets doen', D1, []],
    ['V6 goed spel', D1, script('V6-goed')],
    ['V1 goed spel', preset({ ic: { scenario: 'V1' }, duur_s: 4000 }), script('V1-goed')],
  ];
  for (const [naam, p, acties] of gevallen) {
    for (const wissel of [false, true]) {
      it(`${naam}${wissel ? ', elke 10 s van taak wisselen' : ''}`, () => {
        const plan: Plan = icPlan(acties);
        if (wissel) for (let k = 10; k < p.duur_s; k += 10) plan.push(focus(k, (k / 10) % 3 === 1 ? 'mdo' : (k / 10) % 3 === 2 ? 'overzicht' : 'ic'));
        const d = speel(new Dienst(p, ctx), plan);
        const alone = playScript(scenarioById(p.ic.scenario)!, acties, { maxSeconds: d.runner.t });
        if (alone.status === 'running') alone.finish('beëindigd');
        expect(d.runner.status).toBe(alone.status);
        expect(d.runner.runlog.outcome_hash).toBe(alone.runlog.outcome_hash);
        expect(bitDiff(stateOf(d.runner), stateOf(alone), { skip: RUNNER_SKIP })).toBeNull();
      });
    }
  }
});

describe('D4: wat er op de IC gebeurt als je weg bent', () => {
  it('alarm, uitslag en oproep tijdens afwezigheid worden items met stap, kloktijd, soort en tekst; gezien bij terugkomst', () => {
    const call: RunnerAction = { type: 'call', who: 'supervisor', sbar: { s: 'Patiënt van bed 1', b: 'Dag 1 na CABG', a: 'Zuurstofbehoefte stijgt', r: 'Graag advies' } };
    const d = speel(new Dienst(D1, ctx), [
      ...icPlan(script('V6-goed')), { stap: 290, doe: (x) => x.handel({ taak: 'ic', actie: call }) }, focus(300, 'mdo'), focus(700, 'ic'),
    ], 760);
    const weg = d.wachtrij.filter((x) => x.taak === 'ic' && x.stap > 300 && x.stap <= 700);
    const soorten = new Set(weg.map((x) => x.soort));
    expect(soorten.has('alarm')).toBe(true);
    expect(soorten.has('uitslag')).toBe(true);
    expect(soorten.has('oproep')).toBe(true);
    for (const x of weg) {
      expect(x.inBeeld).toBe(false);
      expect(x.gezien).toBe(700);
      expect(x.tekst.length).toBeGreaterThan(0);
      if (x.soort === 'alarm') {
        expect(['high', 'medium', 'low']).toContain(x.prioriteit);
        const ep = d.runner.alarmEpisodes.find((e) => e.id === x.alarm && e.start === x.stap * d.dt);
        expect(ep?.label).toBe(x.tekst);
        expect(ep?.priority).toBe(x.prioriteit);
      }
    }
    // Elk item met een stap komt overeen met een regel in het logboek van de IC op die tijd.
    for (const x of d.wachtrij.filter((y) => y.taak === 'ic' && y.soort !== 'ic_einde')) expect(d.runner.log.some((e) => e.t === x.stap * d.dt && e.kind === x.soort)).toBe(true);
    // Met de IC in beeld: geen nieuw item, wel "gezien bij ontstaan".
    const inBeeld = d.wachtrij.filter((x) => x.taak === 'ic' && x.stap <= 300);
    expect(inBeeld.length).toBeGreaterThan(0);
    for (const x of inBeeld) {
      expect(x.inBeeld).toBe(true);
      expect(x.gezien).toBe(x.stap);
    }
    expect(d.nieuw().filter((x) => x.taak === 'ic')).toEqual([]);
  });
  it('elk logboekitem van soort alarm, uitslag of oproep wordt precies één item, ook in de laatste stap (les 32)', () => {
    const vrij = speel(new Dienst(D1, ctx), [focus(0, 'mdo')], 700);
    const eerste = vrij.wachtrij.find((x) => x.soort === 'alarm') as { stap: number };
    // Een dienst die precies eindigt in de stap waarin dat alarm ontstaat.
    const d = speel(new Dienst(preset({ duur_s: eerste.stap, mdo: { begin_s: 0 } }), ctx), [focus(0, 'mdo')]);
    expect(d.status).toBe('afgelopen');
    expect(d.log.eind_stap).toBe(eerste.stap);
    expect(d.wachtrij.some((x) => x.soort === 'alarm' && x.stap === eerste.stap)).toBe(true);
    const kinds = d.runner.log.filter((e) => (e.kind === 'alarm' && e.ref !== 'overleden') || e.kind === 'uitslag' || e.kind === 'oproep').length;
    expect(d.wachtrij.filter((x) => x.taak === 'ic' && x.soort !== 'ic_einde').length).toBe(kinds);
  });
  it('overlijdt de patiënt terwijl je weg bent, dan zegt de wachtrij dat de casus is afgelopen (één keer)', () => {
    const d = speel(new Dienst(D1, ctx), [focus(0, 'mdo')]);
    expect(d.runner.status).toBe('overleden');
    const eind = d.wachtrij.filter((x) => x.soort === 'ic_einde');
    expect(eind.length).toBe(1);
    expect(eind[0]!.stap).toBe(d.runner.runlog.end_step);
    expect(eind[0]!.tekst).toContain('overleden');
    expect(eind[0]!.gezien).toBeNull();
    // Een casus die de dienst zelf afsluit (einde van de dienst), krijgt geen item: dat is geen gebeurtenis op de IC.
    const kort = speel(new Dienst(preset({ duur_s: 400 }), ctx), [focus(0, 'mdo')]);
    expect(kort.runner.status).toBe('beëindigd');
    expect(kort.wachtrij.some((x) => x.soort === 'ic_einde')).toBe(false);
  });
  it('een directe bevinding noemt het onderzoek, geen algemeen "onderzoek" (eigen mutatieproef)', () => {
    const d = speel(new Dienst(D1, ctx), [focus(0, 'mdo')], 20);
    // De runner logt een bevinding die meteen klaar is als "Bevinding: <test>" (runner.ts, labaanvraag); hier nagebootst.
    d.runner.log.push({ t: d.runner.t, kind: 'uitslag', text: 'Bevinding: echo', ref: '99' });
    d.stap();
    expect(d.wachtrij.at(-1)?.tekst).toBe('Bevinding beschikbaar: echo');
  });
  it('ook wat de IC logt als de dienst door de cursist wordt beëindigd, telt', () => {
    const d = speel(new Dienst(D1, ctx), [focus(0, 'mdo')], 400);
    d.beeindig();
    const kinds = d.runner.log.filter((e) => e.kind === 'alarm' || e.kind === 'uitslag' || e.kind === 'oproep').length;
    expect(d.wachtrij.filter((x) => x.taak === 'ic').length).toBe(kinds);
    expect(d.log.eind_reden).toBe('beëindigd');
  });
});

describe('D5: gezien is gezien, niet afgehandeld', () => {
  it('heen en terug: elk item zijn eigen "gezien"; niets blijft nieuw na het openen van de IC', () => {
    const d = new Dienst(D1, ctx);
    speel(d, [focus(0, 'mdo')], 700);
    const eersteRonde = d.nieuw().filter((x) => x.taak === 'ic');
    expect(eersteRonde.length).toBeGreaterThan(0);
    d.kies('ic');
    expect(d.nieuw().filter((x) => x.taak === 'ic')).toEqual([]);
    for (const x of eersteRonde) expect(x.gezien).toBe(700);
    d.kies('mdo');
    speel(d, [], 1400);
    const tweede = d.nieuw().filter((x) => x.taak === 'ic');
    expect(tweede.length).toBeGreaterThan(0);
    expect(tweede.every((x) => x.stap > 700)).toBe(true);
    for (const x of eersteRonde) expect(x.gezien).toBe(700);
    d.kies('ic');
    expect(d.nieuw()).toEqual([]);
    for (const x of tweede) expect(x.gezien).toBe(1400);
    // Tegenlezing T4: een tweede bezoek overschrijft het eerste "gezien" niet.
    for (const x of eersteRonde) expect(x.gezien).toBe(700);
    // Het overzicht openen telt niet als de IC zien.
    d.kies('overzicht');
    speel(d, [], 1500);
    for (const x of d.wachtrij.filter((y) => y.stap > 1400 && y.taak === 'ic')) expect(x.gezien).toBeNull();
    expect(Object.keys(d.wachtrij[0] as object)).not.toContain('afgehandeld');
  });
  it('het overzicht openen met ongeziene IC-items laat ze ongezien (tegenlezing T4)', () => {
    const d = speel(new Dienst(D1, ctx), [focus(0, 'mdo')], 700);
    const open = d.nieuw().filter((x) => x.taak === 'ic');
    expect(open.length).toBeGreaterThan(0);
    d.kies('overzicht');
    for (const x of open) expect(x.gezien).toBeNull();
    d.kies('ic');
    for (const x of open) expect(x.gezien).toBe(700);
  });
});

describe('D6: het MDO op de dienstklok', () => {
  it('vóór de begintijd gepland en niet voor te leggen; op de begintijd een item; één besluit met stap', () => {
    const d = new Dienst(D1, ctx);
    d.kies('mdo');
    speel(d, [], 299);
    expect(d.mdo.status).toBe('gepland');
    expect(d.handel({ taak: 'mdo', actie: { type: 'voorleggen', keuze: 'correctie', waarom: WHY } })).toBe(false);
    expect(d.wachtrij.some((x) => x.soort === 'mdo_begin')).toBe(false);
    d.stap();
    expect(d.stapIndex).toBe(300);
    expect(d.mdo.status).toBe('open');
    const item = d.wachtrij.find((x) => x.soort === 'mdo_begin');
    expect(item?.stap).toBe(300);
    expect(item?.tekst).toContain('MDO begint');
    // Weggaan en terugkomen mag.
    d.kies('ic');
    speel(d, [], 330);
    d.kies('mdo');
    expect(d.handel({ taak: 'mdo', actie: { type: 'voorleggen', keuze: 'bestaat_niet', waarom: WHY } })).toBe(false);
    expect(d.handel({ taak: 'mdo', actie: { type: 'voorleggen', keuze: 'correctie', waarom: WHY } })).toBe(true);
    // Twee keer voorleggen in dezelfde stap: het eerste telt.
    expect(d.handel({ taak: 'mdo', actie: { type: 'voorleggen', keuze: 'palliatie', waarom: WHY } })).toBe(false);
    d.stap();
    expect(d.mdo.besluit).toEqual({ stap: 330, keuze: 'correctie', waarom: WHY });
    expect(d.mdo.status).toBe('besloten');
    expect(d.handel({ taak: 'mdo', actie: { type: 'voorleggen', keuze: 'palliatie', waarom: WHY } })).toBe(false);
    expect(d.log.regels.filter((r) => r.soort === 'handeling' && r.taak === 'mdo').length).toBe(1);
  });
  it('eindigt de dienst eerder, dan is het MDO "niet afgerond" (gepland of open)', () => {
    const open = speel(new Dienst(D1, ctx), [], 400);
    open.beeindig();
    expect(open.mdo.status).toBe('niet afgerond');
    expect(open.mdo.besluit).toBeNull();
    const gepland = speel(new Dienst(D1, ctx), [], 100);
    gepland.beeindig();
    expect(gepland.mdo.status).toBe('niet afgerond');
    // Een voorstel dat nog in de wachtrij stond, wordt niet alsnog een besluit.
    const wacht = speel(new Dienst(D1, ctx), [], 400);
    expect(wacht.handel({ taak: 'mdo', actie: { type: 'voorleggen', keuze: 'correctie', waarom: WHY } })).toBe(true);
    wacht.beeindig();
    expect(wacht.mdo.status).toBe('niet afgerond');
    expect(wacht.mdo.besluit).toBeNull();
  });
  it('het MDO begint ook als zijn begintijd niet op een hele stap valt, op de eerste stap erna', () => {
    const d = speel(new Dienst(preset({ mdo: { begin_s: 300.4 } }), ctx), [], 302);
    expect(d.mdo.geopend).toBe(301);
  });
});

describe('D7: de knop in de wachtrij doet wat het item zegt', () => {
  it('na "MDO begint" kan het MDO open en kan je voorleggen; na een alarm opent de IC met dat alarm nog actief', () => {
    const d = speel(new Dienst(D1, ctx), [focus(0, 'ic')], 300);
    const mdo = d.nieuw().find((x) => x.soort === 'mdo_begin');
    expect(mdo).toBeDefined();
    d.kies(mdo!.taak);
    expect(d.mdo.kanVoorleggen).toBe(true);
    expect(d.nieuw().some((x) => x.soort === 'mdo_begin')).toBe(false);
    speel(d, [], 380);
    const alarm = d.nieuw().find((x) => x.soort === 'alarm');
    expect(alarm).toBeDefined();
    d.kies(alarm!.taak);
    expect(d.focus).toBe('ic');
    expect(d.runner.activeAlarms().some((a) => a.id === alarm!.alarm)).toBe(true);
  });
});

/**
 * A deterministic task with 120 sub-steps per step and stamped input (for the contract the OR needs in round 15.2). With
 * `tot` it computes ahead to the continuous clock (OK-spoor, #59 point 1); without it only on the step boundary.
 */
class ProefTaak implements DienstTaak {
  readonly id = 'proef';
  x = 0;
  v = 0;
  pad: number[] = [];
  /** Global sub-steps computed so far. */
  gerekend = 0;
  readonly invoer = new DeelstapInvoer<number>(120);
  klaar = false;
  readonly tot?: (tau: number, dt: number) => void;
  constructor(metTot = true) {
    if (metTot) this.tot = (tau, dt) => this.reken(this.invoer.index(tau, dt), dt);
  }
  private reken(totG: number, dt: number): void {
    const h = dt / this.invoer.n;
    for (; this.gerekend < totG; this.gerekend++) {
      for (const nv of this.invoer.neem(this.gerekend, dt)) this.v = nv;
      this.x += this.v * h;
    }
  }
  stap(k: number, dt: number): void {
    this.reken((k + 1) * this.invoer.n, dt);
    this.pad.push(this.x);
  }
  einde(): void {}
}

/**
 * A task whose input is a state, not an event (#59 point 2): samples of a hand position. A sub-step uses the latest
 * sample at or before its end, so it can only be computed once a sample at or after its end is there; on the step
 * boundary the task finishes with the last sample it has.
 */
class ProefStand implements DienstTaak {
  readonly id = 'stand';
  x = 0;
  pad: number[] = [];
  gerekend = 0;
  readonly n = 120;
  private monsters: { tau: number; pos: number }[] = [];
  klaar = false;
  readonly tot?: (tau: number, dt: number) => void;
  constructor(metTot = true) {
    if (metTot) this.tot = (tau, dt) => {
      const laatste = this.monsters.at(-1)?.tau ?? -1;
      this.reken(Math.floor((Math.min(tau, laatste) * this.n) / dt + 1e-9), dt);
    };
  }
  monster(tau: number, pos: number): void {
    this.monsters.push({ tau, pos });
  }
  private reken(totG: number, dt: number): void {
    const h = dt / this.n;
    for (; this.gerekend < totG; this.gerekend++) {
      const eind = ((this.gerekend + 1) * dt) / this.n;
      const m = [...this.monsters].reverse().find((x) => x.tau <= eind + 1e-12);
      this.x += (m?.pos ?? 0) * h;
    }
  }
  stap(k: number, dt: number): void {
    this.reken((k + 1) * this.n, dt);
    this.pad.push(this.x);
  }
  einde(): void {}
}

describe('taakcontract: een taak rekent vooruit tot nu() (OK-spoor, #59 punt 1 en 2)', () => {
  it('na een half beeld van 0,5 s zijn de 60 deelstappen tot nu() gerekend; de grens maakt de stap af', () => {
    const p = new ProefTaak();
    const d = new Dienst(D1, ctx, [p]);
    d.verstreken(0.5);
    expect(p.gerekend).toBe(60);
    expect(p.pad).toEqual([]);
    d.verstreken(0.5);
    expect(p.gerekend).toBe(120);
    expect(p.pad.length).toBe(1);
  });
  it('met tot per beeld hetzelfde pad als zonder tot, bij elke beeldreeks, met invoer gestempeld op nu()', () => {
    let seed = 11;
    const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
    for (const f of [() => 1 / 10, () => 1 / 60, () => 1 / 144, () => rnd() * 0.3]) {
      const reeks = Array.from({ length: 900 }, f);
      const speelMet = (metTot: boolean) => {
        const p = new ProefTaak(metTot);
        const d = new Dienst(D1, ctx, [p]);
        reeks.forEach((c, i) => {
          if (i % 7 === 0) expect(p.invoer.voegToe(d.nu(), (i % 5) - 2)).toBe(true);
          d.verstreken(c);
        });
        return p;
      };
      const met = speelMet(true);
      const zonder = speelMet(false);
      expect(met.pad.length).toBeGreaterThan(5);
      expect(met.pad).toEqual(zonder.pad);
    }
  });
  it('een taak met een stand als invoer mag minder ver komen dan nu(); met en zonder tot hetzelfde pad', () => {
    const reeks = Array.from({ length: 600 }, (_, i) => (i % 3 === 0 ? 1 / 30 : 1 / 50));
    const speelMet = (metTot: boolean) => {
      const p = new ProefStand(metTot);
      const d = new Dienst(D1, ctx, [p]);
      let tussen = 0;
      reeks.forEach((c, i) => {
        p.monster(d.nu(), Math.sin(i / 10));
        d.verstreken(c);
        if (metTot && d.nu() > 0) tussen = Math.max(tussen, p.gerekend - d.stapIndex * p.n);
      });
      return { p, tussen };
    };
    const met = speelMet(true);
    const zonder = speelMet(false);
    expect(met.tussen).toBeGreaterThan(0);
    expect(met.p.pad).toEqual(zonder.p.pad);
  });
  it('met de klok stil rekent geen taak vooruit', () => {
    const p = new ProefTaak();
    const d = new Dienst(D1, ctx, [p]);
    d.stil('pauze', true);
    d.verstreken(0.5);
    expect(p.gerekend).toBe(0);
  });
});

describe('taakcontract: invoer die te laat komt of geen tijd is (tegenlezing Fable T2)', () => {
  it('een stempel in een deelstap die al gerekend is, wordt geweigerd in plaats van stil later toegepast', () => {
    const inv = new DeelstapInvoer<number>(120);
    expect(inv.voegToe(0.5, 1)).toBe(true);
    expect(inv.neem(119, 1)).toEqual([1]);
    expect(inv.voegToe(0.9, 2)).toBe(false);
    expect(inv.voegToe(119 / 120, 3)).toBe(false);
    expect(inv.voegToe(1, 4)).toBe(true);
    expect(inv.voegToe(Number.NaN, 5)).toBe(false);
    expect(inv.voegToe(-1, 6)).toBe(false);
    expect(inv.neem(120, 1)).toEqual([4]);
  });
  it('twee stempels in dezelfde deelstap: in de volgorde waarin ze gegeven zijn', () => {
    const inv = new DeelstapInvoer<number>(120);
    inv.voegToe(1.004, 7);
    inv.voegToe(1.001, 5);
    expect(inv.neem(120, 1)).toEqual([7, 5]);
  });
  it('invoer gestempeld met nu() van de dienst komt nooit te laat, bij elke beeldreeks', () => {
    for (const brok of [1 / 10, 1 / 7, 1 / 60, 0.7]) {
      const p = new ProefTaak();
      const d = new Dienst(D1, ctx, [p]);
      for (let i = 0; i < 300; i++) {
        d.verstreken(brok);
        if (i % 3 === 0) expect(p.invoer.voegToe(d.nu(), i), `${brok} beeld ${i}`).toBe(true);
      }
    }
  });
});

describe('D8: een dienst speelt exact na', () => {
  const plan = (volgorde: 'ic-eerst' | 'mdo-eerst'): Plan => {
    const ic = { stap: 360, doe: (x: Dienst) => x.handel({ taak: 'ic', actie: { type: 'o2_device', device: 'highflow', fio2: 0.6, flowLpm: 50 } }) };
    const mdo = { stap: 360, doe: (x: Dienst) => x.handel({ taak: 'mdo', actie: { type: 'voorleggen', keuze: 'palliatie', waarom: WHY } }) };
    return [...icPlan(script('V6-goed')), focus(300, 'mdo'), ...(volgorde === 'ic-eerst' ? [ic, mdo] : [mdo, ic]), focus(400, 'ic'), focus(900, 'mdo'), { stap: 1000, doe: (x: Dienst) => x.beeindig() }];
  };
  it('IC-hash, MDO-besluit en de hele wachtrij zijn gelijk na replay', () => {
    const d = speel(new Dienst(D1, ctx), plan('ic-eerst'));
    expect(d.status).toBe('afgelopen');
    const r = speelDienstNa(structuredClone(d.log), ctx);
    expect(r.runner.runlog.outcome_hash).toBe(d.runner.runlog.outcome_hash);
    expect(r.mdo.besluit).toEqual(d.mdo.besluit);
    expect(r.mdo.status).toBe(d.mdo.status);
    expect(r.wachtrij).toEqual(d.wachtrij);
    expect(r.log).toEqual(d.log);
    expect(bitDiff(stateOf(r.runner), stateOf(d.runner), { skip: RUNNER_SKIP })).toBeNull();
  });
  it('een dienst die de cursist beëindigt, met een wissel en een IC-handeling in de eindstap, speelt exact na (tegenlezing T5)', () => {
    const d = speel(new Dienst(D1, ctx), [focus(300, 'mdo')], 450);
    d.kies('ic');
    d.handel({ taak: 'ic', actie: { type: 'o2_device', device: 'highflow', fio2: 0.6, flowLpm: 50 } });
    d.beeindig();
    expect([d.log.eind_stap, d.log.eind_reden]).toEqual([450, 'beëindigd']);
    const r = speelDienstNa(structuredClone(d.log), ctx);
    expect(r.log).toEqual(d.log);
    expect(r.wachtrij).toEqual(d.wachtrij);
    expect(r.runner.runlog.outcome_hash).toBe(d.runner.runlog.outcome_hash);
  });
  it('de dienstlog draagt de seed van de IC-patiënt; een log met een andere seed speelt niet na (tegenlezing T5)', () => {
    const d = speel(new Dienst(D1, ctx), [], 10);
    d.beeindig();
    expect(d.log.seed).toBe(d.runner.runlog.seed);
    expect(() => speelDienstNa({ ...structuredClone(d.log), seed: d.log.seed + 1 }, ctx)).toThrow(/seed/);
  });
  it('een IC-handeling en een MDO-besluit in dezelfde stap: beide volgordes dezelfde uitkomst (les 32)', () => {
    const a = speel(new Dienst(D1, ctx), plan('ic-eerst'));
    const b = speel(new Dienst(D1, ctx), plan('mdo-eerst'));
    expect(b.runner.runlog.outcome_hash).toBe(a.runner.runlog.outcome_hash);
    expect(b.mdo.besluit).toEqual(a.mdo.besluit);
    expect(b.wachtrij).toEqual(a.wachtrij);
  });
  it('een replay van een dienst die vanzelf eindigde (alles klaar of de tijd), eindigt op dezelfde stap en reden', () => {
    const tijd = speel(new Dienst(preset({ duur_s: 500 }), ctx), [focus(300, 'mdo')]);
    expect(tijd.log.eind_reden).toBe('tijd verstreken');
    const rt = speelDienstNa(tijd.log, ctx);
    expect([rt.log.eind_stap, rt.log.eind_reden]).toEqual([500, 'tijd verstreken']);
    const klaar = speel(new Dienst(D1, ctx), [...icPlan(script('V6-goed')), focus(300, 'mdo'), { stap: 310, doe: (x) => x.handel({ taak: 'mdo', actie: { type: 'voorleggen', keuze: 'correctie', waarom: WHY } }) }]);
    expect(klaar.log.eind_reden).toBe('alles klaar');
    const rk = speelDienstNa(klaar.log, ctx);
    expect([rk.log.eind_stap, rk.log.eind_reden]).toEqual([klaar.log.eind_stap, 'alles klaar']);
    expect(rk.runner.status).toBe(klaar.runner.status);
  });
});

/** Drive a shift with real time in chunks; the plan's lines are applied when the time index is reached. */
function rijd(chunks: () => number, plan: Plan, tot: number, extra: DienstTaak[] = [], invoer: { tau: number; v: number }[] = []): Dienst {
  const d = new Dienst(D1, ctx, extra);
  const proef = extra[0] as ProefTaak | undefined;
  const todo = [...invoer];
  let gedaan = -1;
  let guard = 0;
  while (d.stapIndex < tot && guard++ < 1e7) {
    if (gedaan !== d.stapIndex) {
      gedaan = d.stapIndex;
      for (const p of plan) if (p.stap === d.stapIndex) p.doe(d);
    }
    const c = Math.min(chunks(), 3);
    // Stamped input is given once the continuous clock has reached its stamp, whatever the frame boundaries.
    const until = d.nu() + c;
    while (todo.length && (todo[0] as { tau: number }).tau <= until) {
      const it = todo.shift() as { tau: number; v: number };
      proef?.invoer.voegToe(it.tau, it.v);
    }
    // Never step past `tot` in one call (the test compares at the same time index).
    const room = (tot - d.stapIndex) * d.dt;
    d.verstreken(Math.min(c, room));
  }
  return d;
}

describe('D9: elke beeldreeks dezelfde dienst, ook met deelstappen', () => {
  const plan: Plan = [...icPlan(script('V6-goed')), focus(300, 'mdo'), { stap: 340, doe: (x) => x.handel({ taak: 'mdo', actie: { type: 'voorleggen', keuze: 'correctie', waarom: WHY } }) }, focus(360, 'ic')];
  const invoer = [{ tau: 0.004, v: 1 }, { tau: 2.5, v: -2 }, { tau: 7 + 1 / 3, v: 0.5 }, { tau: 9.999, v: 3 }, { tau: 12, v: 0 }, { tau: 13 + 5 / 120, v: 4 }];
  let seed = 7;
  const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const reeksen: [string, () => number][] = [
    ['10 Hz', () => 1 / 10], ['30 Hz', () => 1 / 30], ['60 Hz', () => 1 / 60], ['144 Hz', () => 1 / 144],
    ['onregelmatig, ook brokken van meer dan 1 s', () => (rnd() < 0.1 ? 1 + rnd() * 2 : rnd() * 0.2)],
  ];
  const ref = (() => { const p = new ProefTaak(); const d = rijd(() => 1 / 60, plan, 420, [p], invoer); return { d, p }; })();
  for (const [naam, f] of reeksen) {
    it(naam, () => {
      const p = new ProefTaak();
      const d = rijd(f, plan, 420, [p], invoer);
      expect(d.stapIndex).toBe(420);
      expect(d.runner.t).toBe(420);
      expect(bitDiff(stateOf(d.runner), stateOf(ref.d.runner), { skip: RUNNER_SKIP })).toBeNull();
      expect(d.wachtrij).toEqual(ref.d.wachtrij);
      expect(d.mdo.besluit).toEqual(ref.d.mdo.besluit);
      expect(p.pad).toEqual(ref.p.pad);
    });
  }
  it('de proeftaak past invoer toe in de deelstap van haar stempel: analytisch na te rekenen', () => {
    // v = 1 vanaf 0.004 s → deelstap 0 (0..1/120); v = −2 vanaf 2.5 s → deelstap 300; enz. Positie na 3 s:
    const h = 1 / 120;
    const expectAt3 = 1 * 300 * h + -2 * 60 * h;
    expect(ref.p.pad[2]).toBeCloseTo(expectAt3, 12);
    // Een stempel precies op een grens (12 s, deelstap 1440) hoort bij de deelstap die daar begint.
    const inv = new DeelstapInvoer<number>(120);
    expect(inv.index(12, 1)).toBe(1440);
    expect(inv.index(13 + 5 / 120, 1)).toBe(1565);
    // Een stempel binnen een deelstap hoort bij die deelstap, ook vlak voor de volgende grens (afronden is fout).
    expect(inv.index(9.999, 1)).toBe(1199);
    expect(inv.index(0.75 / 120, 1)).toBe(0);
    // Fable T6: 123/120 is in drijvende komma 122,99999999999999 deelstappen; de stempel hoort bij deelstap 123.
    expect(inv.index(123 / 120, 1)).toBe(123);
    expect(() => new DeelstapInvoer<number>(0)).toThrow();
  });
  it('de klok verliest of wint geen tijd bij brokken die niet op een stap uitkomen (tegenlezing T6)', () => {
    for (const brok of [0.3, 1 / 7, 0.7, 0.45]) {
      const d = new Dienst(D1, ctx);
      let echt = 0;
      for (let i = 0; i < 200; i++) { d.verstreken(brok); echt += brok; expect(d.stapIndex, `${brok} na ${i + 1}`).toBe(Math.floor(echt + 1e-9)); }
    }
  });
  it('de klok verliest of wint geen tijd door afronding: 600 brokken van 1/60 s zijn 10 stappen', () => {
    const d = new Dienst(D1, ctx);
    for (let i = 0; i < 600; i++) d.verstreken(1 / 60);
    expect(d.stapIndex).toBe(10);
    const e = new Dienst(D1, ctx);
    for (let i = 0; i < 1440; i++) e.verstreken(1 / 144);
    expect(e.stapIndex).toBe(10);
  });
});

describe('D10: stilstand geldt voor alle taken', () => {
  for (const reden of ['pauze', 'overdracht', 'bellen', 'interpretatie']) {
    it(`${reden}: geen enkele taak gaat vooruit, ook niet in het beeld waarin het MDO begint`, () => {
      const p = new ProefTaak();
      p.invoer.voegToe(0, 1);
      const d = speel(new Dienst(D1, ctx, [p]), [], 299);
      d.verstreken(0.99);
      expect(d.stapIndex).toBe(299);
      const before = { t: d.runner.t, x: p.x, mdo: d.mdo.status, q: d.wachtrij.length, nu: d.nu() };
      d.stil(reden, true);
      expect(d.staatStil).toBe(true);
      for (let i = 0; i < 300; i++) expect(d.verstreken(1 / 10)).toBe(0);
      expect({ t: d.runner.t, x: p.x, mdo: d.mdo.status, q: d.wachtrij.length, nu: d.nu() }).toEqual(before);
      // De tijd die al op de volgende stap was gespaard, gaat tijdens de stilstand niet verloren en komt er niet bij.
      d.stil(reden, false);
      d.verstreken(0.01);
      expect(d.stapIndex).toBe(300);
      expect(d.mdo.status).toBe('open');
    });
  }
  it('twee redenen tegelijk: pas als beide weg zijn, loopt de klok', () => {
    const d = new Dienst(D1, ctx);
    d.stil('pauze', true);
    d.stil('bellen', true);
    d.stil('pauze', false);
    expect(d.verstreken(1)).toBe(0);
    d.stil('bellen', false);
    expect(d.verstreken(1)).toBe(1);
  });
  it('het MDO zelf zet de klok niet stil', () => {
    const d = speel(new Dienst(D1, ctx), [focus(300, 'mdo')], 310);
    expect(d.mdo.status).toBe('open');
    expect(d.staatStil).toBe(false);
    expect(d.verstreken(1)).toBe(1);
  });
});

describe('D12: wachtrij zonder blinde termen', () => {
  const basis = SCENARIOS.filter((s) => s.mdo?.moment === undefined);
  it('de preset noemt geen blinde term van zijn casus', () => {
    for (const p of DIENSTEN) {
      const s = scenarioById(p.ic.scenario)!;
      expect(findBlindTerms(`${p.titel} ${p.beschrijving}`, s.blind_terms), p.id).toEqual([]);
    }
  });
  for (const s of basis) {
    it(`${s.id}: uitslagen, oproepen en het MDO-item noemen geen blinde term (goed, schadelijk, niets doen)`, () => {
      const scripts = [...RUN_SCRIPTS.filter((x) => x.scenario === s.id).map((x) => x.actions), []];
      for (const acties of scripts) {
        const d = speel(new Dienst(preset({ ic: { scenario: s.id }, duur_s: s.end_conditions.time_limit_s + 600, mdo: { begin_s: 60 } }), ctx), [focus(0, 'mdo'), ...icPlan(acties)]);
        const tekst = d.wachtrij.filter((x) => x.soort !== 'alarm').map((x) => x.tekst).join(' ');
        expect(findBlindTerms(tekst, s.blind_terms), s.id).toEqual([]);
        // Een alarm draagt het label van de monitor, niets meer (de weergave volgt de instelling "Monitor benoemt ritmes").
        for (const x of d.wachtrij.filter((y) => y.soort === 'alarm')) expect(d.runner.alarmEpisodes.some((e) => e.id === x.alarm && e.label === x.tekst)).toBe(true);
      }
    });
  }
});

describe('D13 en besluit 1a: geen MDO aan bed in de dienst (tegenlezing T1)', () => {
  it('bijeenroepen en een besluit aan bed worden geweigerd; de runner opent geen MDO; één klok en replay blijven', () => {
    const d = new Dienst(D1, ctx);
    expect(d.handel({ taak: 'ic', actie: { type: 'mdo_request' } })).toBe(false);
    expect(d.handel({ taak: 'ic', actie: { type: 'mdo', choice: 'heroperatie', why: WHY } })).toBe(false);
    speel(d, [], 400);
    expect(d.runner.mdoOpen).toBeNull();
    expect(d.runner.mdoGathering).toBe(false);
    expect(d.runner.t).toBe(d.stapIndex * d.dt);
    expect(d.log.regels).toEqual([]);
  });
});

describe('D13: randen van het schema (tegenlezing Fable T6)', () => {
  it('een oneindige duur en een onbekend niveau geven elk een fout met hun veld', () => {
    expect(dienstFouten(preset({ duur_s: Number.POSITIVE_INFINITY }), ctx).map((f) => f.veld)).toEqual(['duur_s']);
    expect(dienstFouten(preset({ ic: { niveau: 'specialist' } }), ctx).map((f) => f.veld)).toEqual(['ic.niveau']);
  });
});

describe('D7 en les 15: een alarm dat voorbij is (tegenlezing Fable T8)', () => {
  it('een alarmitem krijgt de stap waarop het alarm eindigde; een lopend alarm heeft er geen', () => {
    const d = speel(new Dienst(D1, ctx), [focus(0, 'mdo')], 700);
    const laag = d.wachtrij.find((x) => x.alarm === 'spo2_low');
    const ep = d.runner.alarmEpisodes.find((e) => e.id === 'spo2_low');
    expect(laag).toBeDefined();
    expect(ep?.end).not.toBeNull();
    expect(laag?.eind).toBe(Math.round((ep?.end ?? 0) / d.dt));
    for (const x of d.wachtrij.filter((y) => y.soort === 'alarm')) {
      const loopt = d.runner.activeAlarms().some((a) => a.id === x.alarm);
      if (loopt) expect(x.eind).toBeNull();
    }
  });
});

describe('D8 en review R17.1 B5: een aanwijzing in de dienst', () => {
  it('wordt meteen gegeven (ook met de klok stil), staat in de dienstlog en speelt exact na', () => {
    const d = speel(new Dienst(D1, ctx), [], 50);
    d.stil('pauze', true);
    expect(d.handel({ taak: 'ic', actie: { type: 'clue_request' } })).toBe(true);
    expect(d.runner.runlog.actions.at(-1)).toMatchObject({ step: 50, action: { type: 'clue_request' } });
    expect(d.log.regels.at(-1)).toMatchObject({ stap: 50, soort: 'handeling', taak: 'ic' });
    d.stil('pauze', false);
    speel(d, [], 120);
    d.beeindig();
    const r = speelDienstNa(structuredClone(d.log), ctx);
    expect(r.runner.runlog.outcome_hash).toBe(d.runner.runlog.outcome_hash);
    expect(r.runner.runlog.actions).toEqual(d.runner.runlog.actions);
  });
});

describe('D13: schema van de dienst', () => {
  const fout = (p: unknown) => dienstFouten(p, ctx).map((f) => f.veld);
  it('D1 is geldig', () => {
    expect(dienstFouten(D1, ctx)).toEqual([]);
  });
  it('onbekende casus, casus met MDO aan bed, MDO buiten de dienst, niet-positieve duur: fout met het veld', () => {
    expect(fout(preset({ ic: { scenario: 'V99' } }))).toContain('ic.scenario');
    for (const id of ['V4', 'V7', 'K6']) expect(fout(preset({ ic: { scenario: id } })), id).toContain('ic.scenario');
    expect(fout(preset({ mdo: { casus: 'M9' } }))).toContain('mdo.casus');
    expect(fout(preset({ mdo: { begin_s: 1800 } }))).toContain('mdo.begin_s');
    expect(fout(preset({ mdo: { begin_s: -1 } }))).toContain('mdo.begin_s');
    // Review R15.1 B6: het MDO moet in een speelbare stap beginnen, niet alleen vóór het einde in seconden.
    expect(fout(preset({ duur_s: 301, mdo: { begin_s: 300.4 } }))).toContain('mdo.begin_s');
    expect(() => new Dienst(preset({ duur_s: 301, mdo: { begin_s: 300.4 } }), ctx)).toThrow(/mdo\.begin_s/);
    expect(fout(preset({ duur_s: 301, mdo: { begin_s: 300 } }))).toEqual([]);
    expect(new Dienst(preset({ duur_s: 301, mdo: { begin_s: 300 } }), ctx).mdo.beginStap).toBe(300);
    expect(fout(preset({ duur_s: 0 }))).toContain('duur_s');
    expect(fout(preset({ duur_s: -10 }))).toContain('duur_s');
    expect(fout(preset({ duur_s: Number.NaN }))).toContain('duur_s');
    expect(fout(preset({ ic: { scenario: 'V6', niveau: 'co-assistent' } })).length).toBeLessThanOrEqual(1);
    expect(fout({ ...D1, ic: undefined })).toContain('ic');
  });
  it('de dienst start niet met een ongeldige preset, en de fout noemt het veld', () => {
    expect(() => new Dienst(preset({ ic: { scenario: 'V4' } }), ctx)).toThrow(DienstFout);
    expect(() => new Dienst(preset({ ic: { scenario: 'V4' } }), ctx)).toThrow(/ic\.scenario/);
  });
});

describe('D14: de losse IC verandert niet', () => {
  it('ENGINE_VERSION blijft 0.6.0', () => {
    expect(ENGINE_VERSION).toBe('0.6.0');
  });
  it('de runner stapt los gewoon door met een open MDO aan bed (het stilzetten is een keuze van het scherm)', () => {
    const r = new ScenarioRunner(scenarioById('V4')!);
    while (!r.mdoOpen && r.t < 3000) r.step();
    expect(r.mdoOpen).not.toBeNull();
    const t = r.t;
    r.step();
    expect(r.t).toBe(t + r.runlog.dt);
  });
});

describe('R15.1 B4: eindigen tussen twee stappen geeft dezelfde naspeling', () => {
  const proef = (echt: number[]) => {
    const live = new ProefTaak();
    const terug = new ProefTaak();
    live.v = terug.v = 1;
    const d = new Dienst(D1, ctx, [live]);
    d.stil('overdracht', false);
    for (const s of echt) d.verstreken(s);
    d.beeindig();
    const r = speelDienstNa(structuredClone(d.log), ctx, [terug]);
    return { d, r, live, terug };
  };
  it('op 0,5 s: de naspeling rekent tot dezelfde deelstap', () => {
    const { d, r, live, terug } = proef([0.5]);
    expect(d.nu()).toBeCloseTo(0.5, 9);
    expect([r.nu(), terug.gerekend, terug.x]).toEqual([d.nu(), live.gerekend, live.x]);
    expect(live.x).toBeCloseTo(0.5, 9);
  });
  it('op een hele seconde en daarna nog een halve', () => {
    for (const echt of [[1], [1, 0.25], [0.75, 0.75]]) {
      const { d, r, live, terug } = proef(echt);
      expect([r.nu(), terug.gerekend, terug.x, r.stapIndex]).toEqual([d.nu(), live.gerekend, live.x, d.stapIndex]);
    }
  });
  it('een einde door de klok of door "alles klaar" rekent niet voorbij de laatste stap', () => {
    const live = new ProefTaak();
    live.v = 1;
    const d = new Dienst({ ...D1, duur_s: 3, mdo: { ...D1.mdo, begin_s: 1 } }, ctx, [live]);
    d.stil('overdracht', false);
    d.verstreken(1);
    d.verstreken(1);
    d.verstreken(1);
    expect(d.log.eind_reden).toBe('tijd verstreken');
    expect(live.gerekend).toBe(3 * live.invoer.n);
  });
});

describe('R15.1 B5: "alles klaar" geldt voor alle taken', () => {
  class Open implements DienstTaak {
    readonly id = 'open';
    klaar = false;
    gestapt = 0;
    constructor(readonly klaarOp: number | null) {}
    stap(k: number): void {
      this.gestapt++;
      if (this.klaarOp !== null && k + 1 >= this.klaarOp) this.klaar = true;
    }
    einde(): void {}
  }
  const klaarPlan = () => [...icPlan(script('V6-goed')), focus(300, 'mdo'), { stap: 310, doe: (x: Dienst) => x.handel({ taak: 'mdo', actie: { type: 'voorleggen', keuze: 'correctie', waarom: WHY } }) }];
  it('een derde taak die nog loopt, houdt de dienst open tot de tijd om is', () => {
    const t = new Open(null);
    const d = speel(new Dienst(D1, ctx, [t]), klaarPlan());
    expect(d.ic.klaar && d.mdo.klaar).toBe(true);
    expect([d.log.eind_reden, d.log.eind_stap]).toEqual(['tijd verstreken', d.duurStappen]);
    expect(t.gestapt).toBe(d.duurStappen);
  });
  it('een derde taak die zelf eindigt op 1750 s: dan is alles klaar', () => {
    const t = new Open(1750);
    const d = speel(new Dienst(D1, ctx, [t]), klaarPlan());
    expect([d.log.eind_reden, d.log.eind_stap]).toEqual(['alles klaar', 1750]);
    const r = speelDienstNa(structuredClone(d.log), ctx, [new Open(1750)]);
    expect([r.log.eind_reden, r.log.eind_stap]).toEqual(['alles klaar', 1750]);
  });
});
