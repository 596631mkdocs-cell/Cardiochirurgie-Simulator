// Review R15.2a (issue #113): B2 (ophangen bij de verpleegkundige rond haar deadline), B3 (elk geaccepteerd gesprek
// heeft een antwoordstap) en B4 (een oproep op stap nul wacht op de overdracht). B1 (de bediening) staat in
// apps/web/src/sim/dienst.test.ts en e2e/run.mjs.
import { describe, expect, it } from 'vitest';
import { Dienst, dienstFouten, speelDienstNa, type DienstContext, type DienstPreset } from '@dsim/scenario';
import { DIENSTEN, scenarioById } from '../index';
import { MDO_CASES } from '../../apps/web/src/mdo/cases';

const ctx: DienstContext = {
  scenario: scenarioById,
  mdoCasus: (id) => {
    const c = MDO_CASES.find((x) => x.id === id);
    return c ? { id: c.id, titel: c.title, opties: c.options.map((o) => o.id), neiging: c.tendency.options[0] } : undefined;
  },
};
const D2 = DIENSTEN.find((d) => d.id === 'D2') as DienstPreset;
type Plan = { stap: number; doe: (d: Dienst) => void }[];
function speel(d: Dienst, plan: Plan, tot = Number.POSITIVE_INFINITY): Dienst {
  while (d.status === 'loopt' && d.stapIndex < tot) {
    for (const p of plan) if (p.stap === d.stapIndex) p.doe(d);
    d.stap();
  }
  return d;
}
const tel = (stap: number, type: 'opnemen' | 'ophangen', id: string): Plan[number] => ({ stap, doe: (d) => { expect(d.handel({ taak: 'telefoon', actie: { type, id } })).toBe(true); } });
const focus = (stap: number, f: string): Plan[number] => ({ stap, doe: (d) => d.kies(f) });

describe('B2: ophangen bij de verpleegkundige rond haar deadline', () => {
  const ID = 'esc-3';
  const DEADLINE = 480;
  const basis = [focus(300, 'mdo'), tel(DEADLINE - 1, 'opnemen', ID)];
  const gevolgen = (d: Dienst) => {
    const x = d.wachtrij.find((y) => y.telefoon === ID);
    expect(x?.deadline).toBe(DEADLINE);
    return d.wachtrij.filter((y) => y.bron === x?.id);
  };
  const naspelen = (d: Dienst) => {
    d.beeindig();
    const r = speelDienstNa(structuredClone(d.log), ctx);
    expect(r.wachtrij).toEqual(d.wachtrij);
    expect(r.log).toEqual(d.log);
  };
  for (const k of [DEADLINE - 1, DEADLINE, DEADLINE + 1, DEADLINE + 10]) {
    it(`opgehangen op ${k}: precies één keer de achterwacht, en de tekst zegt dat er was opgenomen`, () => {
      const d = speel(new Dienst(D2, ctx), [...basis, tel(k, 'ophangen', ID)], 550);
      expect(d.telefoon.gesprek(ID)).toMatchObject({ status: 'afgebroken', opgenomen: DEADLINE - 1, opgehangen: k });
      const g = gevolgen(d);
      expect(g).toHaveLength(1);
      expect(g[0]?.stap).toBe(Math.max(k, DEADLINE));
      expect(g[0]?.tekst).toMatch(/^Achterwacht ingeschakeld voor bed 1: je nam op, maar hing op/);
      expect(g[0]?.tekst).not.toMatch(/niemand nam op/);
      naspelen(d);
    });
    it(`op ${k} van de telefoon naar bed 1 (dat hangt op): geen achterwacht`, () => {
      const d = speel(new Dienst(D2, ctx), [...basis, focus(k, 'ic')], 550);
      expect(d.telefoon.gesprek(ID)?.status).toBe('afgebroken');
      expect(gevolgen(d)).toEqual([]);
      naspelen(d);
    });
    it(`ophangen en in dezelfde stap (${k}) naar bed 1: geen achterwacht`, () => {
      const d = speel(new Dienst(D2, ctx), [...basis, tel(k, 'ophangen', ID), focus(k, 'ic')], 550);
      expect(gevolgen(d)).toEqual([]);
    });
  }
  it('na de deadline naar het MDO in plaats van naar bed: wel de achterwacht', () => {
    const d = speel(new Dienst(D2, ctx), [...basis, focus(DEADLINE + 1, 'mdo')], 550);
    expect(gevolgen(d).map((g) => g.stap)).toEqual([DEADLINE + 1]);
  });
  it('het gesprek uitluisteren tot na de deadline: geen achterwacht (ongewijzigd)', () => {
    const d = speel(new Dienst(D2, ctx), basis, 550);
    expect(d.telefoon.gesprek(ID)?.status).toBe('afgerond');
    expect(gevolgen(d)).toEqual([]);
  });
  it('na de deadline opgehangen terwijl de casus is afgelopen: geen achterwacht', () => {
    const d = speel(new Dienst(D2, ctx), [...basis, { stap: DEADLINE + 1, doe: (x) => x.runner.finish('beëindigd') }, tel(DEADLINE + 2, 'ophangen', ID)], 550);
    expect(gevolgen(d)).toEqual([]);
  });
  it('niet opgenomen: de tekst blijft "niemand nam op"', () => {
    const d = speel(new Dienst(D2, ctx), [focus(300, 'mdo')], 550);
    expect(gevolgen(d).map((g) => g.tekst)).toEqual(['Achterwacht ingeschakeld voor bed 1: niemand nam op toen de verpleegkundige belde']);
  });
});

describe('B3: elk geaccepteerd gesprek is bij direct opnemen te beantwoorden', () => {
  const preset = (begin: number, duur: number, dienst: number): DienstPreset => {
    const p = structuredClone(D2);
    p.telefoons = [{ ...p.telefoons.find((t) => t.id === 'seh')!, begin_s: begin, duur_s: duur }];
    p.duur_s = dienst;
    return p;
  };
  // Begin, gespreksduur en de kortste dienst (hele seconden) die mag. Een fractionele tijd rondt af naar de volgende stap.
  for (const [begin, duur, kortst] of [[480, 45, 526], [479.5, 45, 526], [480.5, 45, 527], [480.2, 44.2, 527]] as const) {
    it(`begin ${begin} s, duur ${duur} s: dienst ${kortst - 1} geeft een fout op duur_s, ${kortst} start en heeft een antwoordstap`, () => {
      expect(dienstFouten(preset(begin, duur, kortst - 1), ctx).map((f) => f.veld)).toEqual(['telefoons.0.duur_s']);
      expect(dienstFouten(preset(begin, duur, kortst), ctx)).toEqual([]);
      const d = new Dienst(preset(begin, duur, kortst), ctx);
      const start = Math.ceil(begin);
      const klaar = start + Math.ceil(duur);
      speel(d, [tel(start, 'opnemen', 'seh')], klaar);
      expect(d.status).toBe('loopt');
      expect(d.handel({ taak: 'telefoon', actie: { type: 'antwoord', id: 'seh', keuze: 'komen' } })).toBe(true);
    });
  }
});

describe('B4: een oproep op stap nul wacht tot de klok wordt vrijgegeven', () => {
  const p = structuredClone(D2);
  p.telefoons[0]!.begin_s = 0;
  const stil = () => new Dienst(p, ctx, [], { stil: ['overdracht'] });
  const items = (d: Dienst) => d.wachtrij.filter((x) => x.telefoon === 'seh');
  it('tijdens de overdracht gepland; bij vrijgeven één keer aangeboden, op stap 0 met dezelfde deadline', () => {
    const d = stil();
    expect([d.telefoon.gesprek('seh')?.status, items(d).length, d.signalen]).toEqual(['gepland', 0, 0]);
    expect(d.handel({ taak: 'telefoon', actie: { type: 'opnemen', id: 'seh' } })).toBe(false);
    d.stil('pauze', true);
    d.stil('overdracht', false);
    expect(items(d)).toHaveLength(0);
    d.stil('pauze', false);
    expect(d.telefoon.gesprek('seh')?.status).toBe('gaat over');
    expect(items(d).map((x) => [x.stap, x.deadline])).toEqual([[0, 90]]);
    d.stil('pauze', true);
    d.stil('pauze', false);
    speel(d, [], 5);
    expect(items(d)).toHaveLength(1);
    expect(d.signalen).toBe(1);
  });
  it('de dienst met overdracht is dezelfde als zonder, en speelt exact na', () => {
    const a = stil();
    a.stil('overdracht', false);
    speel(a, [focus(20, 'mdo'), tel(30, 'opnemen', 'seh')], 200);
    a.beeindig();
    const b = speel(new Dienst(p, ctx), [focus(20, 'mdo'), tel(30, 'opnemen', 'seh')], 200);
    b.beeindig();
    expect(a.wachtrij).toEqual(b.wachtrij);
    expect(speelDienstNa(structuredClone(a.log), ctx).wachtrij).toEqual(a.wachtrij);
  });
  it('stappen of beëindigen zonder vrijgeven laat de oproep niet verdwijnen of verschuiven, en speelt exact na', () => {
    const a = stil();
    a.stap();
    expect(items(a).map((x) => [x.stap, x.deadline])).toEqual([[0, 90]]);
    const b = stil();
    b.beeindig();
    const r = speelDienstNa(structuredClone(b.log), ctx);
    expect(r.wachtrij).toEqual(b.wachtrij);
    expect(r.telefoon.gesprekken).toEqual(b.telefoon.gesprekken);
  });
});
