// Round 6b-A.6: acceptance criteria A1–A7 of the tuning script (docs/rondes/ronde-6b-A.md, 6b-A.6).
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ENGINE_VERSION } from '@dsim/physio-engine';
import { REGISTER_FILES } from '@dsim/parameters';
import { ScenarioRunner, type Scenario } from '@dsim/scenario';
import { SCENARIOS, scenarioById } from '../index';
import { KALIBRATIE_R6_3, voorspel } from '../kalibratie';
import { casusMet, leesResultaat } from './r6bA4-analyse';
import {
  PROEFCASUSSEN, RAPPORT_PAD, STRAF_PER_DOEL, TE_BEPALEN_SD, TERUGVIND_MARGE, TIJD_BREEDTE_MIN, TWEELING_MARGE, TWEELING_PATROON, Z_ONTBREEKT,
  bepaalbaarheid, breedte, glad, jacobiaan, naarA118, J_STAP, TWEELING_KOSTEN_MAX, richtingen, type Evaluatie, doelenPad, doelfouten, eigen, evalueer, leesDoelen, leesVoorstel, nelderMead, naarWaarden, rapport,
  spiegel, vingerafdruk, voorstelPad, zWaarde, zoekdoelen, zoekruimte, type Doel, type DoelenBestand,
} from './r6bA6-afstel';
import { TWEELING_VRAGEN } from './r6bA6-vragen';
import { sha256Exact } from '../../packages/physio-engine/test/exact';
import { versheid } from './versheid';

// Tegenlezing 6b-A.6 T8: the fingerprint of cases and register before any test of this file computes anything.
const BIJ_LADEN = [sha256Exact(SCENARIOS), sha256Exact(REGISTER_FILES)];

const OPNIEUW = 'npx vite-node scripts/dev/r6bA6_afstellen.ts --casus <casus> (minuten, op de achtergrond)';

describe('6b-A.6 A1: doelen als data, vooraf', () => {
  for (const c of PROEFCASUSSEN) {
    it(`${c}: doelenbestand bestaat en is geldig`, () => {
      expect(existsSync(doelenPad(c)), `${c}: doelen-${c}.json`).toBe(true);
      const d = leesDoelen(c);
      expect(d.casus).toBe(c);
      expect(doelfouten(d)).toEqual([]);
      expect(d.doelen.every((g) => g.herkomst_antwoord === 'tweeling')).toBe(true);
      expect(zoekdoelen(d.doelen).length).toBeGreaterThan(0);
    });
  }
  it('V2: de vragen zijn die van vragenlijst R6-3, ongewijzigd', () => {
    const d = leesDoelen('V2');
    const r63 = KALIBRATIE_R6_3.vragen.filter((q) => q.model.casus === 'V2');
    expect(d.doelen.map((g) => g.vraag)).toEqual(r63);
    expect(d.doelen.every((g) => g.herkomst_vraag === 'vragenlijst')).toBe(true);
  });
  it('V1: de vragen zijn de eigen vragen uit r6bA6-vragen.ts', () => {
    expect(leesDoelen('V1').doelen.map((g) => g.vraag)).toEqual(TWEELING_VRAGEN.V1?.map((x) => x.vraag));
  });
  it('doelfouten vangt een fout doelenbestand (mutaties)', () => {
    const goed: DoelenBestand = leesDoelen('V2');
    const mut = (f: (d: DoelenBestand) => void) => {
      const d = structuredClone(goed);
      f(d);
      return doelfouten(d);
    };
    expect(mut((d) => ((d as { placeholder: unknown }).placeholder = false))).not.toEqual([]);
    expect(mut((d) => ((d.doelen[0] as Doel).vraag.model.casus = 'V7'))).not.toEqual([]);
    expect(mut((d) => ((d.doelen[0] as Doel).antwoord.waarde = { typisch: 5, laag: 6, hoog: 7 }))).not.toEqual([]);
    expect(mut((d) => ((d.doelen[0] as Doel).antwoord.waarde = { typisch: 5, laag: 4 }))).not.toEqual([]);
    expect(mut((d) => delete (d.doelen[0] as Doel).antwoord.waarde)).not.toEqual([]);
    expect(mut((d) => ((d.doelen[0] as Doel).herkomst_antwoord = 'gevoel' as never))).not.toEqual([]);
    expect(mut((d) => d.doelen.push(structuredClone(d.doelen[0] as Doel)))).not.toEqual([]);
    expect(mut((d) => ((d.doelen[0] as Doel).antwoord.begin_min = { typisch: 1 }))).not.toEqual([]); // A1 asks no times
  });
});

describe('6b-A.6 A2: zoekruimte uit 6b-A.4', () => {
  for (const c of PROEFCASUSSEN) {
    it(`${c}: de gekozen waarden van de analyse, met hun registerbereik`, () => {
      const z = zoekruimte(c);
      expect(z.map((x) => x.id)).toEqual(leesResultaat().casussen[c]?.gekozen.map((g) => g.id));
      const s = scenarioById(c) as Scenario;
      const info = new ScenarioRunner(s).params.info;
      for (const w of z) {
        if (w.id === 'ernst') {
          const sp = s.variability.course?.spread as number;
          expect(w.bereik).toEqual([1 - sp, 1 + sp]);
          continue;
        }
        expect(w.bereik).toEqual([info[w.id]?.range_low, info[w.id]?.range_high]);
        expect(w.register).toBe(info[w.id]?.value);
      }
    });
  }
  it('een waarde die 6b-A.4 niet koos, of een waarde buiten het bereik, geeft een fout', () => {
    expect(() => zoekruimte('V2', ['hemo.hr0'])).toThrow(/niet gekozen/);
    const z = zoekruimte('V2');
    expect(() => naarWaarden(z, z.map(() => 1.01))).toThrow(/buiten het bereik/);
    expect(() => naarWaarden(z, z.map(() => -0.01))).toThrow(/buiten het bereik/);
    expect(naarWaarden(z, z.map(() => 1)).map((x) => x.value)).toEqual(z.map((w) => w.bereik[1]));
  });
});

describe('6b-A.6 A3: de maat van de vastlegging', () => {
  it('z volgens het protocol (handgerekend)', () => {
    expect(zWaarde('waarde', 13, { typisch: 10, laag: 8, hoog: 14 })).toBeCloseTo(0.5, 12);
    expect(zWaarde('waarde', 7, { typisch: 10, laag: 8, hoog: 14 })).toBeCloseTo(-0.5, 12);
    expect(zWaarde('waarde', 15, { typisch: 10 })).toBeCloseTo(1, 12); // A118: width = half the typical answer
    expect(breedte('begin_min', { typisch: 1 })).toBe(TIJD_BREEDTE_MIN); // half of 1 min, at least one minute
    expect(zWaarde('begin_min', 3, { typisch: 1 })).toBeCloseTo(2, 12);
    expect(zWaarde('maximaal_min', 12, { typisch: 10, laag: 9.8, hoog: 10.2 })).toBeCloseTo(2, 12); // 0.4 → 1 min
    expect(zWaarde('maximaal_min', 12, { typisch: 10, laag: 8, hoog: 12 })).toBeCloseTo(0.5, 12);
    expect(zWaarde('waarde', null, { typisch: 10 })).toBe(Z_ONTBREEKT);
    // Tegenlezing T7 (A436): a main answer in minutes also counts with a width of at least one minute.
    expect(breedte('waarde', { typisch: 3.67, laag: 3.3, hoog: 4.03 }, 'min')).toBe(TIJD_BREEDTE_MIN);
    expect(breedte('waarde', { typisch: 3.67, laag: 3.3, hoog: 4.03 }, 'mmHg')).toBeCloseTo(0.73, 12);
  });
  it('tegenlezing T4: een band met breedte 0 is een fout van de doelen, geen weigering van het model', () => {
    const d = structuredClone(leesDoelen('V2'));
    const doel = d.doelen.find((g) => g.vraag.id === 'A3') as Doel; // CVD in mmHg; a time in minutes keeps 1 minute
    doel.antwoord.waarde = { typisch: 0 };
    expect(doelfouten(d).join(' ')).toMatch(/A3.*breedte 0/);
    const z = zoekruimte('V2', ['peri.p0']);
    expect(() => evalueer('V2', z, [0.5], [doel])).toThrow(/breedte 0/);
  });
  it('een toetsdoel in de zoekset geeft een fout; toetsdoelen tellen niet mee in de kosten', () => {
    const d = leesDoelen('V2');
    const z = zoekruimte('V2');
    expect(() => evalueer('V2', z, z.map(() => 0.5), d.doelen)).toThrow(/toetsdoel/);
    expect(zoekdoelen(d.doelen).every((g) => g.vraag.split === 'kalibratie')).toBe(true);
  });
});

describe('6b-A.6: zoeker en bepaalbaarheid (mutatieproeven op bekende functies)', () => {
  it('spiegel houdt elk punt in [0, 1]', () => {
    expect([spiegel(-0.1), spiegel(1.1), spiegel(0.4), spiegel(2.3), spiegel(-1.2)].map((x) => Number(x.toFixed(12)))).toEqual([0.1, 0.9, 0.4, 0.3, 0.8]);
  });
  it('tweede tegenlezing T6: een plateau heet plateau, geen convergentie; krimpen werkt', () => {
    const p = nelderMead((x) => ((x[0] as number) < 0.4 ? ((x[0] as number) - 0.3) ** 2 : 1), [0.5], 400);
    expect(p.gestopt).toBe('plateau');
    const q = nelderMead((x) => ((x[0] as number) - 0.3) ** 2 + ((x[1] as number) - 0.8) ** 2, [0.5, 0.5], 400);
    expect(['kosten', 'grootte']).toContain(q.gestopt);
    // A kink: only shrinking gets the simplex around it.
    const k = nelderMead((x) => Math.abs((x[0] as number) - 0.37) + 2 * Math.abs((x[1] as number) - 0.61), [0.9, 0.1], 400);
    expect(Math.abs((k.x[0] as number) - 0.37)).toBeLessThan(1e-3);
    expect(Math.abs((k.x[1] as number) - 0.61)).toBeLessThan(1e-3);    // Without the shrink step this one runs into the budget (402 evaluations); with it, it stops after 18.
    const c3 = nelderMead((x) => Math.max(Math.abs((x[0] as number) - 0.37), 2 * Math.abs((x[1] as number) - 0.61), 3 * Math.abs((x[2] as number) - 0.2)), [0.9, 0.9, 0.9], 400);
    expect(c3.gestopt).not.toBe('budget');
  });
  it('tweede tegenlezing T3: een rij van J is glad als de halve stap hetzelfde geeft', () => {
    expect(glad([10, -4, 0.1], [10.5, -4.2, 0.3])).toBe(true);
    expect(glad([28, 0], [3, 0])).toBe(false);
  });
  it('Nelder–Mead vindt het minimum binnen en aan de rand van de doos', () => {
    const r = nelderMead((x) => ((x[0] as number) - 0.3) ** 2 + ((x[1] as number) - 0.8) ** 2, [0.5, 0.5], 400);
    expect(Math.abs((r.x[0] as number) - 0.3)).toBeLessThan(1e-3);
    expect(Math.abs((r.x[1] as number) - 0.8)).toBeLessThan(1e-3);
    const rand = nelderMead((x) => ((x[0] as number) - 1.4) ** 2, [0.5], 400);
    expect(rand.x[0]).toBeGreaterThan(0.99);
    expect(rand.x[0]).toBeLessThanOrEqual(1);
    // deterministic
    expect(nelderMead((x) => ((x[0] as number) - 0.3) ** 2 + ((x[1] as number) - 0.8) ** 2, [0.5, 0.5], 400)).toEqual(r);
  });
  it('eigen ontbindt een symmetrische matrix', () => {
    const a = [[4, 1, 0], [1, 3, 1], [0, 1, 2]];
    const { waarden, vectoren } = eigen(a);
    for (let k = 0; k < 3; k++) {
      for (let i = 0; i < 3; i++) {
        const av = a[i]!.reduce((s, aij, j) => s + aij * (vectoren[j]![k] as number), 0);
        expect(av).toBeCloseTo((waarden[k] as number) * (vectoren[i]![k] as number), 10);
      }
    }
  });
  it('tegenlezing T1: de Jacobiaan van een lineaire functie is haar matrix, ook aan de rand', () => {
    const a = [[2, -1, 0], [0.5, 3, 4]];
    const f = (x: number[]): Evaluatie => ({ kosten: 0, doelen: a.map((rij, k) => ({ id: `d${k}`, split: 'kalibratie', veld: 'waarde', model: 0, typisch: 0, z: rij.reduce((s2, c, i) => s2 + c * (x[i] as number), 0), binnen: null })) });
    for (const x of [[0.5, 0.5, 0.5], [0, 1, 0.02]]) {
      const ref = a.map((rij) => rij.reduce((s2, c, i) => s2 + c * (x[i] as number), 0));
      const j = jacobiaan(f, x, ref);
      for (let k = 0; k < 2; k++) for (let i = 0; i < 3; i++) expect(j[k]?.[i]).toBeCloseTo(a[k]?.[i] as number, 10);
    }
  });
  it('bepaalbaarheid: los te bepalen, zonder invloed, en samenhang', () => {
    const los = bepaalbaarheid(['a', 'b'], [[10, 0], [0, 10]]);
    expect(los.map((b) => b.te_bepalen)).toEqual([true, true]);
    expect(los[0]?.sd).toBeCloseTo(0.1, 12);
    const zonder = bepaalbaarheid(['a', 'b'], [[10, 0], [0, 0]]);
    expect(zonder.map((b) => b.te_bepalen)).toEqual([true, false]);
    expect(zonder[1]?.reden).toMatch(/geen invloed/);
    // Tegenlezing T3: a value that moves the targets, but too little alone, is not "geen invloed".
    const weinig = bepaalbaarheid(['a', 'b'], [[10, 1], [0, 2]]);
    expect(weinig[1]?.te_bepalen).toBe(false);
    expect(weinig[1]?.reden).toMatch(/te weinig invloed alleen.*2\.2 bandbreedtes/);
    const samen = bepaalbaarheid(['a', 'b'], [[10, 10]]); // one target sees only a + b
    expect(samen.map((b) => b.te_bepalen)).toEqual([false, false]);
    expect(samen[0]?.reden).toMatch(/samenhang.*b/);
    const zwak = bepaalbaarheid(['a', 'b'], [[10, 10], [10, 11]]); // almost the same direction
    expect(zwak.every((b) => b.sd > TE_BEPALEN_SD)).toBe(true);
    // coupled values: the sum is fixed, the difference not
    const r = richtingen(['a', 'b'], [[10, 10]]);
    expect(r.length).toBe(1);
    expect(r[0]?.sd).toBeCloseTo(1 / Math.sqrt(200), 12);
    expect(r[0]?.gewichten.a).toBeCloseTo(Math.SQRT1_2, 10);
    expect(r[0]?.gewichten.b).toBeCloseTo(Math.SQRT1_2, 10);
    expect(richtingen(['a', 'b'], [[10, 0], [0, 0]]).map((x) => x.gewichten.a)).toEqual([1]);
    expect(richtingen(['a'], [[0.99 / TE_BEPALEN_SD]])).toEqual([]);
    // the border of the rule
    expect(bepaalbaarheid(['a'], [[1 / TE_BEPALEN_SD]])[0]?.te_bepalen).toBe(true);
    expect(bepaalbaarheid(['a'], [[0.99 / TE_BEPALEN_SD]])[0]?.te_bepalen).toBe(false);
  });
});

describe('6b-A.6 A4: tweelingproef', () => {
  for (const c of PROEFCASUSSEN) {
    it(`${c}: elke waarde die het script te bepalen noemt, is teruggevonden; de andere hebben een reden`, () => {
      expect(existsSync(voorstelPad(c)), `voorstel-${c}.json`).toBe(true);
      const v = leesVoorstel(c);
      const d = leesDoelen(c);
      expect(v.tweeling?.x).toEqual(d.tweeling?.x);
      expect(d.tweeling?.x).toEqual(v.zoekruimte.map((_, i) => TWEELING_PATROON[i % TWEELING_PATROON.length]));
      const pw = v.tweeling?.per_waarde ?? [];
      expect(pw.length).toBe(v.zoekruimte.length);
      const pr = v.tweeling?.per_richting ?? [];
      expect(pr.length, `${c}: geen enkele combinatie te bepalen: de proef zegt niets`).toBeGreaterThan(0);
      expect(pr.length).toBe(v.richtingen.length);
      for (const r of pr) expect(r.verschil, `${c} richting sd ${r.sd}`).toBeLessThanOrEqual(TERUGVIND_MARGE);
      // Tegenlezing T1: the judgement follows from the stored J, at the bands of the targets and at A118.
      expect(v.bepaalbaarheid).toEqual(bepaalbaarheid(v.zoekruimte.map((z) => z.id), v.j));
      expect(v.richtingen).toEqual(richtingen(v.zoekruimte.map((z) => z.id), v.j));
      const a118 = naarA118(d.doelen, v.j);
      expect(v.bij_a118).toEqual({ bepaalbaarheid: bepaalbaarheid(v.zoekruimte.map((z) => z.id), a118), richtingen: richtingen(v.zoekruimte.map((z) => z.id), a118) });
      expect(v.j.length).toBe(v.doelen.filter((x) => x.split === 'kalibratie').length);
      // Tweede tegenlezing T1: a twin has no noise; the search must have brought the costs down, not the start point.
      expect(v.beste.kosten, `${c}: kosten`).toBeLessThanOrEqual(TWEELING_KOSTEN_MAX);
      expect(Array.isArray(v.niet_glad)).toBe(true);
      // Tegenlezing T6: the proposal says why each start stopped.
      for (const z of v.zoekruns) expect(['kosten', 'grootte', 'budget', 'plateau']).toContain(z.gestopt);
      for (const [i, p] of pw.entries()) {
        expect(p.te_bepalen).toBe(v.bepaalbaarheid[i]?.te_bepalen);
        if (p.te_bepalen) expect(p.verschil, `${c} ${p.id}`).toBeLessThanOrEqual(TERUGVIND_MARGE);
        else expect(v.bepaalbaarheid[i]?.reden, `${c} ${p.id}`).toMatch(/^(geen invloed|te weinig invloed alleen: .* \d+(\.\d+)? bandbreedtes|samenhang)/);
      }
    });
  }
  it('tegenlezing T5: de criteria liggen vast (A4: ±10 %, terugvinden binnen 0,05; te bepalen bij sd ≤ 0,25)', () => {
    expect(TWEELING_MARGE).toBe(0.1);
    expect(TERUGVIND_MARGE).toBe(0.05);
    expect(TE_BEPALEN_SD).toBe(0.25);
    expect(TWEELING_PATROON).toEqual([0.3, 0.7]);
    expect(J_STAP).toBe(0.05);
    expect(TWEELING_KOSTEN_MAX).toBe(0.01);
  });
  it('tegenlezing T5: de tweelingdoelen van V2 zijn het modelantwoord bij de verschoven waarden, met een band van ±10 %', () => {
    const d = leesDoelen('V2');
    const z = zoekruimte('V2');
    const e = evalueer('V2', z, d.tweeling?.x as number[], d.doelen, false);
    expect(e.afgewezen).toBeUndefined();
    for (const u of e.doelen) expect(u.z, `${u.id}.${u.veld}`).toBe(0);
    for (const g of d.doelen) {
      const b = g.antwoord.waarde as { typisch: number; laag: number; hoog: number };
      expect(b.hoog - b.typisch).toBeCloseTo(TWEELING_MARGE * Math.abs(b.typisch), 10);
      expect(b.typisch - b.laag).toBeCloseTo(TWEELING_MARGE * Math.abs(b.typisch), 10);
    }
  }, 120_000);
  it('tegenlezing T1: één kolom van J opnieuw gerekend (V2, reexpl.open_s) is gelijk aan het voorstel', () => {
    const v = leesVoorstel('V2');
    const d = leesDoelen('V2');
    const i = v.zoekruimte.findIndex((w) => w.id === 'reexpl.open_s');
    const kal = zoekdoelen(d.doelen);
    const at = (f: number) => {
      const x = [...v.beste.x];
      x[i] = f;
      return evalueer('V2', v.zoekruimte, x, kal).doelen.map((u) => u.z);
    };
    const xi = v.beste.x[i] as number;
    const hi = Math.min(1, xi + 0.05);
    const lo = Math.max(0, xi - 0.05);
    const kol = at(hi).map((zh, k) => (zh - (at(lo)[k] as number)) / (hi - lo));
    const opgeslagen = v.j.map((rij) => rij[i] as number);
    if (v.model.engine_version === ENGINE_VERSION) expect(kol).toEqual(opgeslagen);
  }, 120_000);
  it('kleine tweeling die hier rekent: V2, reexpl.open_s uit A12', () => {
    const z = zoekruimte('V2', ['reexpl.open_s']);
    const q = KALIBRATIE_R6_3.vragen.find((x) => x.id === 'A12');
    if (!q) throw new Error('A12 ontbreekt');
    const waar = 0.3;
    const p = voorspel(q, (s) => casusMet(s, naarWaarden(z, [waar])));
    const m = p.waarde as number;
    const doel: Doel = { vraag: q, herkomst_vraag: 'vragenlijst', herkomst_antwoord: 'tweeling', antwoord: { waarde: { typisch: m, laag: 0.9 * m, hoog: 1.1 * m } } };
    const f = (x: number[]) => evalueer('V2', z, x, [doel]).kosten;
    expect(f([waar])).toBe(0);
    expect(f([0.7])).toBeGreaterThan(1); // a wrong sign or width would not give this
    const r = nelderMead(f, [0.5], 40);
    expect(Math.abs((r.x[0] as number) - waar)).toBeLessThanOrEqual(TERUGVIND_MARGE);
    // one target removed: nothing left to find, the cost is flat
    expect(evalueer('V2', z, [0.7], []).kosten).toBe(0);
  });
});

describe('6b-A.6 A5–A6: het script verandert niets, herhaalbaar en vers', () => {
  for (const c of PROEFCASUSSEN) {
    it(`${c}: het voorstel noemt waarmee het gemaakt is`, () => {
      const v = leesVoorstel(c);
      const d = leesDoelen(c);
      expect(v.casus).toBe(c);
      expect(v.commit).toMatch(/^[0-9a-f]{40}$/);
      expect(v.model.doelen).toBe(sha256Exact(d)); // the targets themselves: hard
      const nu = vingerafdruk(c, d);
      versheid(`voorstel-${c}.json tegen model en register`, v.model.engine_version === ENGINE_VERSION && v.model.register === nu.register && v.model.scenario === nu.scenario, OPNIEUW);
    });
    it(`${c}: één evaluatie opnieuw gerekend is exact gelijk aan het voorstel`, () => {
      const v = leesVoorstel(c);
      const d = leesDoelen(c);
      const nu = vingerafdruk(c, d);
      const e = evalueer(c, v.zoekruimte, v.beste.x, d.doelen, false);
      const vers = v.model.engine_version === ENGINE_VERSION && v.model.register === nu.register && v.model.scenario === nu.scenario;
      if (vers) {
        expect(e.doelen).toEqual(v.doelen);
        // Tweede tegenlezing T5: the costs are the sum of z² over the calibration answers only, and they are the stored ones.
        const kal = e.doelen.filter((u) => u.split === 'kalibratie');
        expect(e.kosten).toBe(kal.reduce((a, u) => a + u.z * u.z, 0));
        expect(evalueer(c, v.zoekruimte, v.beste.x, zoekdoelen(d.doelen)).kosten).toBe(v.beste.kosten);
      }
      else versheid(`voorstel-${c}.json: steekproef`, JSON.stringify(e.doelen) === JSON.stringify(v.doelen), OPNIEUW);
      expect(v.beste.waarden).toEqual(naarWaarden(v.zoekruimte, v.beste.x));
    });
  }
  it('rekenen verandert geen casus en geen register', () => {
    const voor = BIJ_LADEN;
    const z = zoekruimte('V2');
    const d = leesDoelen('V2');
    evalueer('V2', z, z.map(() => 0.9), zoekdoelen(d.doelen));
    expect([sha256Exact(SCENARIOS), sha256Exact(REGISTER_FILES)]).toEqual(voor);
  });
  it('tweede tegenlezing T5: de geldigheidsregel van 6b-A.4 geldt in de zoekruimte (V7, coag.fib_adequate)', () => {
    const z = zoekruimte('V7', ['coag.fib_adequate']);
    const e = evalueer('V7', z, [0], []); // 1.5 g/L, not above fib_crit in V7
    expect(e.afgewezen).toMatch(/^ongeldig: coag.fib_crit/);
    expect(evalueer('V7', z, [1], []).afgewezen).toBeUndefined();
  });
  it('een geweigerde of ongeldige combinatie krijgt de straf en wordt genoemd', () => {
    const z = zoekruimte('V2');
    const d = leesDoelen('V2');
    const i = z.findIndex((w) => w.id === 'hemo.msfp0');
    expect(i).toBeGreaterThanOrEqual(0);
    const x = z.map((w, k) => (k === i ? 0 : 0.5)); // hemo.msfp0 at its lower bound: the model refuses (6b-A.4)
    const e = evalueer('V2', z, x, zoekdoelen(d.doelen));
    expect(e.afgewezen).toMatch(/geweigerd|ongeldig/);
    expect(e.kosten).toBe(STRAF_PER_DOEL * zoekdoelen(d.doelen).length);
  });
});

describe('6b-A.6 A7: eerlijk rapport', () => {
  it('het rapport is gelijk aan de gegenereerde tekst en zegt wat het is', () => {
    const tekst = rapport(PROEFCASUSSEN.map((c) => leesVoorstel(c)));
    expect(readFileSync(RAPPORT_PAD, 'utf8')).toBe(tekst);
    expect(tekst).toMatch(/Placeholder/);
    expect(tekst).toMatch(/geen klinische\s*(>\s*)?waarheid/);
    for (const c of PROEFCASUSSEN) for (const w of leesVoorstel(c).zoekruimte) expect(tekst).toContain(`\`${w.id}\``);
  });
});
