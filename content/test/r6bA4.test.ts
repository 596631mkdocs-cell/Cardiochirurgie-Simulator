// Round 6b-A.4: sensitivity analysis per case (criteria S1–S13 in docs/rondes/ronde-6b-A.md).
// Most tests read the stored result (docs/kalibratie/R6bA4-gevoeligheid.json); S3 recomputes a sample of it.
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultRegister } from '@dsim/parameters';
import { coagDeficit } from '@dsim/physio-engine';
import { ScenarioRunner } from '@dsim/scenario';
import { SCENARIOS } from '../index';
import {
  DREMPEL, ERNST, KANTEL_MIN, N_TREKKINGEN, ORDENINGEN, bevestig, bevestigingUit, screenRij, type Paar, casusMet, gemeten, kandidaten, kantenEffect, kies, MAX_GEKOZEN, MEETMOMENTEN_S, R2_MIN,
  VARIANTEN, effect, kernvoorwaarden, leesResultaat, modelVingerafdruk, ongeldig, rapport, regressieR2, samenspel, samenspelAsync, screeningIds, soortVan, speel, tekort,
  trekkingen, isBuitenAnalyse, type CasusResultaat, type Uitkomst,
} from './r6bA4-analyse';
import { exactJson } from '../../packages/physio-engine/test/exact';
import { OPNIEUW_ANALYSE, versOfFout, versheid } from './versheid';

const MD = new URL('../../docs/kalibratie/R6bA4-gevoeligheid.md', import.meta.url);
const doc = leesResultaat();
/** Tegenlezing T1: the file belongs to the current model; then every comparison with the code is hard. */
const VERS = exactJson(modelVingerafdruk()) === exactJson(doc.model);
const controle = (wat: string, klopt: boolean, opdracht: string, detail = '') => versOfFout(VERS, wat, klopt, opdracht, detail);
const casus = (id: string): CasusResultaat => {
  const c = doc.casussen[id];
  if (!c) throw new Error(`casus ${id} ontbreekt in het resultaat`);
  return c;
};
const scenario = (id: string) => {
  const s = SCENARIOS.find((x) => x.id === id);
  if (!s) throw new Error(id);
  return s;
};

// The tests of this file compute for about a minute in all. Vitest does not yield to the event loop between tests,
// so without this pause a worker message waits for the whole file and times out after 60 s (seen in pnpm check).
beforeEach(async () => {
  await new Promise((resolve) => setTimeout(resolve, 0));
});

describe('S1: meetmaten vooraf vastgelegd', () => {
  it('meetmaten per casus uit de stabilisatievoorwaarden', () => {
    expect(MEETMOMENTEN_S).toEqual([300, 600, 900]);
    for (const s of SCENARIOS) {
      expect(kernvoorwaarden(s)).toEqual(s.end_conditions.stabilized.all);
      expect(casus(s.id).meetmaten.kern).toEqual(s.end_conditions.stabilized.all);
      expect(casus(s.id).meetmaten.b1_variabele).toBe(s.end_conditions.stabilized.all[0]?.variable);
    }
  });
  it('het tekort is de relatieve afstand tot elke voorwaarde, nul als ze geldt', () => {
    const c = [{ variable: 'map', op: '>=' as const, value: 65 }, { variable: 'hr', op: '<=' as const, value: 110 }];
    expect(tekort(c, { map: 70, hr: 100 })).toBe(0);
    expect(tekort(c, { map: 52, hr: 100 })).toBeCloseTo(0.2, 12);
    expect(tekort(c, { map: 52, hr: 121 })).toBeCloseTo(0.3, 12);
    // A variable that cannot be read counts as fully unmet.
    expect(tekort(c, { map: Number.NaN, hr: 100 })).toBe(1);
  });
});

describe('S2: volledige screening', () => {
  it('screening dekt elke waarde met een bereik', () => {
    for (const s of SCENARIOS) {
      const c = casus(s.id);
      // Freshness (decision 3 December): a register value that gained or lost a range warns, it does not fail.
      // Values of the OK registers (or, mv, naald) are left out on both sides: a new OK value must not make this file stale.
      const zonderOk = (ids: string[]) => ids.filter((id) => !isBuitenAnalyse(s, id)).sort();
      controle(`screening van ${s.id} tegen het register`, exactJson(zonderOk(Object.keys(c.screening))) === exactJson(zonderOk(screeningIds(s))), OPNIEUW_ANALYSE);
      if (s.variability.course) expect(Object.keys(c.screening)).toContain(ERNST);
      for (const [id, r] of Object.entries(c.screening)) {
        for (const kant of ['lo', 'hi'] as const) {
          const k = r[kant];
          const heeft = k.fout !== undefined || k.ongeldig !== undefined || (k.geen !== undefined && k.goed !== undefined);
          if (!heeft) throw new Error(`${s.id} ${id} ${kant}: geen uitkomst en geen fout`);
        }
      }
    }
  });
});

describe('S3: exact herhaalbaar en vers (versheid waarschuwt, besluit 3 december)', () => {
  it('bestand hoort bij dit model', () => {
    const nu = modelVingerafdruk();
    const anders = (Object.keys(nu) as (keyof typeof nu)[]).filter((k) => exactJson(nu[k]) !== exactJson(doc.model[k]));
    versheid('R6bA4-gevoeligheid.json tegen model, register, casussen en voorbeeldruns', anders.length === 0, OPNIEUW_ANALYSE, anders.length ? `anders: ${anders.join(', ')}` : '');
  });
  // One test per case, so that no single test blocks the worker for minutes (CI of this branch).
  it.each(SCENARIOS.map((s) => [s.id, s] as const))('steekproef gelijk aan het bestand: %s', (_id, s) => {
    {
      const c = casus(s.id);
      const nul = Object.entries(c.screening).filter(([, r]) => r.effect === 0 && r.vergelijkingen === 2).map(([id]) => id).slice(0, 2);
      expect(nul.length).toBe(2);
      for (const id of [...c.gekozen.map((g) => g.id), ...nul]) {
        const r = c.screening[id];
        if (!r) throw new Error(`${s.id} ${id}`);
        for (const kant of ['lo', 'hi'] as const) {
          if (r[kant].fout || r[kant].ongeldig) continue;
          const v = kant === 'lo' ? r.bereik[0] : r.bereik[1];
          const nu = { geen: speel(s, 'geen', 0, [{ id, value: v }]), goed: speel(s, 'goed', 0, [{ id, value: v }]) };
          controle(`steekproef ${s.id} ${id} ${kant}`, exactJson(nu) === exactJson({ geen: r[kant].geen, goed: r[kant].goed }), OPNIEUW_ANALYSE);
        }
      }
    }
  }, 300_000);
  it('de keuze volgt uit de code: kandidaten, bepalend en gekozen opnieuw afgeleid uit het bestand (tegenlezing T4)', () => {
    for (const s of SCENARIOS) {
      const c = casus(s.id);
      // kandidaten and kies read the case (variation list) and the register (measurable) as they are now: freshness.
      controle(`kandidaten van ${s.id}`, exactJson(kandidaten(s, c.screening)) === exactJson(c.kandidaten), OPNIEUW_ANALYSE);
      expect(Object.keys(c.bevestiging).sort(), s.id).toEqual([...c.kandidaten].sort());
      controle(`keuze van ${s.id}`, exactJson(kies(s, c.referentie, c.screening, c.bevestiging)) === exactJson(c.gekozen), OPNIEUW_ANALYSE);
      expect(c.samenspel.ids, s.id).toEqual(c.gekozen.map((g) => g.id));
      for (const [id, r] of Object.entries(c.screening)) {
        const e = [r.lo, r.hi].filter((k) => k.geen && k.goed).map((k) => effect(c.referentie, { geen: k.geen as Uitkomst, goed: k.goed as Uitkomst }));
        expect(r.effect, `${s.id} ${id}`).toBe(Math.max(0, ...e.map((x) => x.effect)));
        expect(r.kantelt, `${s.id} ${id}`).toBe(e.some((x) => x.kantelt));
        expect(r.vergelijkingen, `${s.id} ${id}`).toBe(e.length);
      }
      for (const [id, b] of Object.entries(c.bevestiging)) expect(exactJson(bevestigingUit(b.per_variant)), `${s.id} ${id}`).toBe(exactJson(b));
    }
  });
});

describe('casusMet: een waarde staat waar ze hoort, ook bij een patiëntvariant (tegenlezing T4)', () => {
  it('met vast houdt een waarde uit de variatielijst exact haar waarde; de andere trekkingen blijven gelijk', () => {
    const v2 = scenario('V2');
    const gewoon = new ScenarioRunner(v2, { variant: 98 });
    const vast = new ScenarioRunner(casusMet(v2, [{ id: 'peri.vref_ml_kg', value: 2.5 }], true), { variant: 98 });
    expect(vast.params.values['peri.vref_ml_kg']).toBe(2.5);
    for (const x of v2.variability.sample) if (x.id !== 'peri.vref_ml_kg') expect(vast.params.values[x.id], x.id).toBe(gewoon.params.values[x.id]);
    expect(gewoon.params.values['peri.vref_ml_kg']).not.toBe(2.5);
  });
  it('de ernst schaalt de gebeurtenissen van het beloop, en met vast trekt de patiënt geen eigen ernst', () => {
    const v2 = scenario('V2');
    const ev = (s: typeof v2, id: string) => s.timeline.find((e) => e.id === id)?.actions[0];
    const hoog = casusMet(v2, [{ id: ERNST, value: 1.2 }], true);
    expect((ev(hoog, 'bloeding') as { value: number }).value).toBeCloseTo(1.2 * (ev(v2, 'bloeding') as { value: number }).value, 12);
    expect(new ScenarioRunner(hoog, { variant: 98 }).severity).toBe(1);
  });
});

describe('S4: de analyse ziet een effect en ziet geen effect', () => {
  it('bekend effect en bekend nul-effect', () => {
    const v2 = casus('V2');
    expect(v2.gekozen.map((g) => g.id)).toContain('peri.vref_ml_kg');
    const nul = v2.screening['drug.milrinon.contractility.ec50'];
    if (!nul) throw new Error('ontbreekt');
    for (const kant of ['lo', 'hi'] as const) {
      expect(exactJson(nul[kant].geen)).toBe(exactJson(v2.referentie.geen));
      expect(exactJson(nul[kant].goed)).toBe(exactJson(v2.referentie.goed));
    }
    expect(nul.effect).toBe(0);
    expect(nul.kantelt).toBe(false);
  });
  it('effect: relatieve verschuiving van B1 en B2, en een kantelende afloop', () => {
    const ref: { geen: Uitkomst; goed: Uitkomst } = { geen: { b1: 60, b2: 0.2, afloop: 'overleden', t: 900 }, goed: { b1: 70, b2: 0.1, afloop: 'gestabiliseerd', t: 500 } };
    expect(effect(ref, ref)).toEqual({ effect: 0, kantelt: false });
    expect(effect(ref, { geen: { ...ref.geen, b1: 54 }, goed: ref.goed }).effect).toBeCloseTo(0.1, 12);
    // B2 is scaled by the untreated B2 (0.2): 0.05 / 0.2.
    expect(effect(ref, { geen: ref.geen, goed: { ...ref.goed, b2: 0.15 } }).effect).toBeCloseTo(0.25, 12);
    expect(effect(ref, { geen: ref.geen, goed: { ...ref.goed, afloop: 'tijd verstreken' } }).kantelt).toBe(true);
    // The end of a run counts as a continuous measure (tegenlezing T1, T2): good play stabilising 60 % later.
    expect(effect(ref, { geen: ref.geen, goed: { ...ref.goed, t: 800 } }).effect).toBeCloseTo(0.6, 12);
    // Without treatment: another outcome counts only when the end moves at least DREMPEL (not at the edge of the clock).
    expect(effect(ref, { geen: { ...ref.geen, afloop: 'tijd verstreken', t: 960 }, goed: ref.goed }).kantelt).toBe(false);
    expect(effect(ref, { geen: { ...ref.geen, afloop: 'tijd verstreken', t: 1200 }, goed: ref.goed }).kantelt).toBe(true);
  });
});

describe('S5: bevestigd over patiënten', () => {
  it('kandidaten over 13 patiëntnummers, met de regel voor bepalend', () => {
    expect(VARIANTEN.length).toBe(13);
    for (const s of SCENARIOS) {
      const c = casus(s.id);
      for (const s2 of s.variability.sample) {
        if (!gemeten(s, s2.id)) controle(`variatielijst van ${s.id}: ${s2.id}`, s2.id in c.bevestiging, OPNIEUW_ANALYSE);
      }
      for (const [id, b] of Object.entries(c.bevestiging)) {
        expect(b.per_variant.length, `${s.id} ${id}`).toBe(VARIANTEN.length);
        const bepalend = b.mediaan_effect >= DREMPEL || b.kantelingen >= KANTEL_MIN;
        expect(b.bepalend, `${s.id} ${id}`).toBe(bepalend);
        // Only patients with at least one bound that gave an outcome count (review R6b-A.4 B1).
        const sorted = b.per_variant.filter((p) => p.vergelijkingen > 0).map((p) => (p.kantelt ? Math.max(1, p.effect) : p.effect)).sort((x, y) => x - y);
        const m = Math.floor(sorted.length / 2);
        const med = sorted.length % 2 ? sorted[m] : ((sorted[m - 1] as number) + (sorted[m] as number)) / 2;
        if (sorted.length) expect(b.gewicht, `${s.id} ${id}`).toBe(med);
      }
    }
  });
  it('V8: de schokkans krijgt een uitkomst over de patiënten, niet nul door één trekking', () => {
    const b = casus('V8').bevestiging['rhythm.vf_shock_p0'];
    if (!b) throw new Error('ontbreekt');
    expect(b.per_variant.some((p) => p.effect > 0 || p.kantelt)).toBe(true);
  });
});

describe('S6: de paar verklaren het beloop', () => {
  it('R² per casus en het label passen bij de regel', () => {
    for (const s of SCENARIOS) {
      const c = casus(s.id);
      expect(c.samenspel.trekkingen).toBeGreaterThan(0);
      const r2 = Math.min(c.samenspel.r2_b1, c.samenspel.r2_b2);
      expect(c.samenspel.klein_aantal, s.id).toBe(r2 >= R2_MIN);
    }
  });
  it('regressie: een exacte lineaire samenhang geeft R² 1, ruis zonder samenhang bijna 0', () => {
    const x = [[1, 0], [2, 1], [3, 0], [4, 1], [5, 0]];
    expect(regressieR2(x, x.map(([a, b]) => 2 * (a as number) - (b as number) + 3))).toBeCloseTo(1, 12);
    expect(regressieR2([[1], [2], [3], [4]], [5, 5, 5, 5])).toBe(1);
  });
});

describe('S7: de keuze per casus', () => {
  it('keuze per casus volgt de regels', () => {
    const reg = defaultRegister();
    for (const s of SCENARIOS) {
      const c = casus(s.id);
      expect(c.gekozen.length).toBeLessThanOrEqual(MAX_GEKOZEN);
      const w = c.gekozen.map((g) => g.gewicht);
      expect(w).toEqual([...w].sort((a, b) => b - a));
      for (const g of c.gekozen) {
        expect(c.bevestiging[g.id]?.bepalend, `${s.id} ${g.id}`).toBe(true);
        expect(gemeten(s, g.id)).toBe(false);
        expect(g.gewicht).toBe(c.bevestiging[g.id]?.gewicht);
        expect(g.soort).toBe(soortVan(g.id));
        expect(g.lager.length).toBeGreaterThan(0);
        expect(g.hoger.length).toBeGreaterThan(0);
        if (g.id !== ERNST) {
          const e = reg.byId.get(g.id);
          expect(e, g.id).toBeDefined();
          for (const row of e ?? []) expect(row.validation_status).toBe('placeholder');
        }
      }
    }
  });
  it('gemeten startwaarde: in de casus gezet en in het register meetbaar', () => {
    const v4 = scenario('V4');
    expect(gemeten(v4, 'hemo.map0')).toBe(true);
    expect(gemeten(v4, 'o2.vo2_per_kg')).toBe(false); // set by the case, but not measured at the bed
    expect(gemeten(v4, 'peri.vref_ml_kg')).toBe(false);
  });
  it('soort naar wie de vraag kan beantwoorden', () => {
    expect(soortVan('safety.res_rel_max')).toBe('geldigheidsgrens');
    expect(soortVan('order.delay_oxygen_s')).toBe('proces- of teamtijd');
    expect(soortVan('reexpl.open_s')).toBe('proces- of teamtijd');
    expect(soortVan('alarm.map_low')).toBe('meting of weergave');
    expect(soortVan('peri.vref_ml_kg')).toBe('modelwaarde');
    expect(soortVan(ERNST)).toBe('ernst van het beloop');
  });
});

describe('S8–S10, S13: rapport', () => {
  const md = readFileSync(MD, 'utf8');
  it('rapport gelijk aan de gegenereerde tekst', () => {
    controle('R6bA4-gevoeligheid.md tegen het bestand en het register', md === rapport(doc), 'npx vite-node scripts/dev/r6bA4_gevoeligheid.ts --rapport');
    expect(md).toContain('geen klinische waarheid');
    expect(readFileSync(new URL('../../docs/sensitivity.md', import.meta.url), 'utf8')).toContain('R6bA4-gevoeligheid.md');
  });
  it('dekkingstabel uit de bestanden', () => {
    expect(md).toContain('## Dekking van de vragenlijst');
    for (const id of casus('V2').gekozen.map((g) => g.id)) expect(md).toContain(`| V2 | \`${id}\` |`);
  });
  it('vergelijking met de variatielijsten', () => {
    expect(md).toContain('## Variatielijsten');
    for (const s of SCENARIOS) expect(md).toContain(`| ${s.id} | `);
  });
  it('rapport noemt de bevindingen aan de rand', () => {
    expect(md).toContain('## Bevindingen aan de rand (voor 6b-A.5)');
    expect(md).toContain('safety.res_rel_max');
  });
});

describe('Tegenlezing PR #53: de code van de analyse zelf, niet alleen het bestand', () => {
  const v7 = () => scenario('V7');
  it('T2: de screening draait geen grens die de geldigheidsregel breekt', () => {
    const s = v7();
    const ref = casus('V7').referentie as Paar;
    const r = screenRij(s, ref, 'coag.fib_crit'); // hi = 2.0 g/L, above fib_adequate 1.5 in V7
    expect(r.hi.ongeldig).toMatch(/coag.fib_crit/);
    expect(r.hi.geen).toBeUndefined();
    expect(r.lo.geen).toBeDefined();
    expect(r.vergelijkingen).toBe(1);
  }, 120_000);
  it('T2: de bevestiging draait geen grens die de geldigheidsregel breekt, bij geen enkele patiënt', () => {
    const s = v7();
    const ref = casus('V7').referentie as Paar;
    // Only the invalid-marking is checked here; the effects need the patients' own references and are not read.
    const refs = new Map(VARIANTEN.map((v) => [v, ref]));
    const b = bevestig(s, 'coag.fib_adequate', refs); // lo = 1.5 g/L, not above fib_crit 1.5 in V7
    expect(b.per_variant.length).toBe(VARIANTEN.length);
    for (const p of b.per_variant) {
      expect(p.ongeldig, `patiënt ${p.variant}`).toMatch(/coag.fib_crit/);
      expect(p.vergelijkingen).toBe(1);
    }
  }, 300_000);
  it('samenspelAsync rekent precies hetzelfde als samenspel (CI van #59: alleen de pauzes verschillen)', async () => {
    const s = v7();
    const c = casus('V7');
    const gekozen = c.gekozen.map((g) => g.id);
    expect(exactJson(await samenspelAsync(s, c.kandidaten, gekozen, 16))).toBe(exactJson(samenspel(s, c.kandidaten, gekozen, 16)));
  }, 300_000);
  it('T2 en T3: samenspel slaat ongeldige trekkingen over en de R² van het eindmoment komt uit de goede runs', () => {
    const s = v7();
    const c = casus('V7');
    const n = 16; // the first 16 draws of the same sequence; draws 3, 11 and 14 break the rule
    const gekozen = c.gekozen.map((g) => g.id);
    const x = samenspel(s, c.kandidaten, gekozen, n);
    const alle = trekkingen(s, c.kandidaten, n);
    const geldig = alle.filter((inst) => !ongeldig(s, inst));
    expect(x.ongeldig).toBe(alle.length - geldig.length);
    expect(x.ongeldig).toBeGreaterThan(0);
    expect(x.trekkingen + x.geweigerd).toBe(geldig.length);
    // Independent: the end times of the good and of the untreated runs, regressed on the chosen values.
    const xs: number[][] = [];
    const tGoed: number[] = [];
    const tGeen: number[] = [];
    for (const inst of geldig) {
      const goed = speel(s, 'goed', 0, inst);
      const geen = speel(s, 'geen', 0, inst);
      xs.push(gekozen.map((id) => {
        const g = c.gekozen.find((k) => k.id === id) as { bereik: [number, number] };
        return ((inst.find((i) => i.id === id) as { value: number }).value - g.bereik[0]) / (g.bereik[1] - g.bereik[0]);
      }));
      tGoed.push(goed.t);
      tGeen.push(geen.t);
    }
    expect(x.r2_t_goed).toBe(regressieR2(xs, tGoed));
    expect(x.r2_t_geen).toBe(regressieR2(xs, tGeen));
    expect(x.spreiding_t).toEqual({ geen: new Set(tGeen).size > 1, goed: new Set(tGoed).size > 1 });
    expect(x.klein_aantal).toBe(Math.min(x.r2_b1, x.r2_b2) >= R2_MIN);
  }, 600_000);
  it('tweede lezing T3: een grens die het model weigert, telt in screening en bevestiging niet mee (V8, hemo.msfp0)', () => {
    const s = scenario('V8');
    const c = casus('V8');
    const r = screenRij(s, c.referentie as Paar, 'hemo.msfp0');
    expect(r.lo.fout).toBeDefined();
    expect(r.vergelijkingen).toBe(1);
    expect(r.effect).toBeGreaterThan(0);
    expect(exactJson(r)).toBe(exactJson(c.screening['hemo.msfp0']));
    // The other patients' references only steer the effect; the refused bound must stay out of every patient.
    const b = bevestig(s, 'hemo.msfp0', new Map(VARIANTEN.map((v) => [v, c.referentie as Paar])));
    for (const p of b.per_variant) {
      expect(p.fout, `patiënt ${p.variant}`).toBeDefined();
      expect(p.vergelijkingen, `patiënt ${p.variant}`).toBe(1);
    }
    expect(b.gewicht).toBeGreaterThan(0);
  }, 300_000);
  it('tweede lezing T3: de geldigheidsregel kent de drie paren van de stolling', () => {
    expect(ORDENINGEN).toEqual([
      ['coag.fib_crit', 'coag.fib_adequate'],
      ['coag.plt_crit', 'coag.plt_adequate'],
      ['coag.factor_crit', 'coag.factor_adequate'],
    ]);
  });
  it('T4: zonder spreiding in het eindmoment toont het rapport geen R² van 1', () => {
    const md = rapport(doc);
    for (const [id, c] of Object.entries(doc.casussen)) {
      expect(c.samenspel.spreiding_t, id).toBeDefined();
      const regel = md.split('\n').find((l) => l.startsWith(`| ${id} |`)) ?? '';
      if (!c.samenspel.spreiding_t.goed) expect(regel, id).toMatch(/geen spreiding \|/);
    }
  });
  it('T5: de dekking in het rapport is die van de geldende vragenlijst R6-3', () => {
    const md = rapport(doc);
    const dekking = md.slice(md.indexOf('## Dekking van de vragenlijst'), md.indexOf('### Concept'));
    expect(dekking).toContain('R6-3');
    expect(dekking).toMatch(/\| V2 \| `hemo.msfp0` \| [^|]+ \| A1/);
    expect(dekking).toMatch(/\| B14 \| V7 \|/);
  });
});

describe('Review R6b-A.4', () => {
  const ref: { geen: Uitkomst; goed: Uitkomst } = { geen: { b1: 60, b2: 0.2, afloop: 'overleden', t: 900 }, goed: { b1: 70, b2: 0.1, afloop: 'gestabiliseerd', t: 500 } };

  describe('B1: een geweigerde grens verbergt het effect aan de andere grens niet', () => {
    it('effect uit de grens die wel een uitkomst gaf', () => {
      const r = kantenEffect(ref, [{ fout: 'Kalibratie mislukt' }, { geen: { ...ref.geen, b1: 90 }, goed: ref.goed }]);
      expect(r.effect).toBeCloseTo(0.5, 12);
      expect(r.vergelijkingen).toBe(1);
      expect(kantenEffect(ref, [{ fout: 'x' }, { ongeldig: 'y' }])).toEqual({ effect: 0, kantelt: false, vergelijkingen: 0 });
    });
    it('bevestiging: een patiënt zonder geldige grens telt niet mee in de mediaan', () => {
      const b = bevestigingUit([
        { variant: 0, effect: 0.4, kantelt: false, vergelijkingen: 1, fout: 'x' },
        { variant: 1, effect: 0, kantelt: false, vergelijkingen: 0, fout: 'x' },
        { variant: 2, effect: 0.2, kantelt: false, vergelijkingen: 2 },
      ]);
      expect(b.mediaan_effect).toBeCloseTo(0.3, 12);
      expect(b.bepalend).toBe(true);
      expect(bevestigingUit([{ variant: 0, effect: 0, kantelt: false, vergelijkingen: 0, fout: 'x' }]).bepalend).toBe(false);
    });
    it('V2 en V8: hemo.msfp0 (ondergrens geweigerd) is kandidaat en het effect aan de bovengrens telt', () => {
      for (const id of ['V2', 'V8']) {
        const r = casus(id).screening['hemo.msfp0'];
        if (!r) throw new Error(id);
        expect(r.lo.fout, id).toMatch(/Kalibratie mislukt/);
        expect(r.vergelijkingen, id).toBe(1);
        expect(r.effect, id).toBeGreaterThanOrEqual(DREMPEL);
        expect(casus(id).kandidaten, id).toContain('hemo.msfp0');
        expect(casus(id).bevestiging['hemo.msfp0']?.bepalend, id).toBe(true);
      }
      // The reviewer's numbers: untreated B1 in V8 from 18.46 to 30.70 mmHg at the upper bound.
      const v8 = casus('V8');
      expect(v8.referentie.geen.b1).toBeCloseTo(18.46, 2);
      expect(v8.screening['hemo.msfp0']?.hi.geen?.b1).toBeCloseTo(30.70, 2);
    });
  });

  describe('B2: geldige combinaties van de stollingsdrempels', () => {
    const v7 = scenario('V7');
    const c7 = casus('V7');
    const cap = new ScenarioRunner(v7).params.values['coag.deficit_cap'] as number;
    it('de regel: kritisch onder adequaat, met de waarden van de patiënt', () => {
      expect(ongeldig(v7, [{ id: 'coag.fib_crit', value: 2 }])).toMatch(/coag\.fib_crit/);
      expect(ongeldig(v7, [{ id: 'coag.plt_crit', value: 100 }])).toMatch(/coag\.plt_crit/);
      expect(ongeldig(v7, [{ id: 'coag.fib_crit', value: 1 }])).toBeUndefined();
      expect(ongeldig(v7, [{ id: 'hemo.msfp0', value: 25 }])).toBeUndefined();
    });
    it('V7: de screening draait een ongeldige grens niet', () => {
      for (const id of ['coag.fib_crit', 'coag.plt_crit']) {
        const r = c7.screening[id];
        expect(r?.hi.ongeldig, id).toBeDefined();
        expect(r?.hi.geen, id).toBeUndefined();
      }
    });
    it('V7: ongeldige trekkingen apart geteld, niet in de R²; elke geldige trekking heeft tekort 0 bij adequaat en 1 bij kritisch', () => {
      const tr = trekkingen(v7, c7.kandidaten);
      const fout = tr.filter((i) => ongeldig(v7, i) !== undefined);
      // With the candidate list before the fix the reviewer counted 34 (reproduced); the new list draws other values.
      expect(fout.length).toBeGreaterThan(0);
      controle('ongeldige trekkingen van V7 tegen het register', c7.samenspel.ongeldig === fout.length, OPNIEUW_ANALYSE);
      expect(c7.samenspel.trekkingen + c7.samenspel.geweigerd + c7.samenspel.ongeldig).toBe(N_TREKKINGEN);
      for (const inst of tr.filter((i) => ongeldig(v7, i) === undefined)) {
        const v = new ScenarioRunner(casusMet(v7, inst)).params.values;
        for (const [crit, adeq] of ORDENINGEN) {
          const c = v[crit] as number;
          const a = v[adeq] as number;
          expect(coagDeficit(a, a, c, cap)).toBe(0);
          expect(coagDeficit(c, a, c, cap)).toBeCloseTo(1, 12);
        }
      }
    });
  });

  describe('B3: V4, het label geldt voor de gekozen zes', () => {
    it('het rapport zegt dat andere combinaties niet gezocht zijn', () => {
      const md = readFileSync(MD, 'utf8');
      const v4 = md.slice(md.indexOf('## V4:'), md.indexOf('## V5:'));
      if (!casus('V4').samenspel.klein_aantal) {
        expect(v4).toContain('De gekozen waarden verklaren dit beloop niet lineair');
        expect(v4).toContain('andere combinaties van kandidaten zijn niet gezocht');
      }
      expect(md).not.toContain('Geen klein aantal waarden bepaalt dit beloop');
    });
    it('regressie: vijf andere waarden halen in dezelfde trekkingen wel de grens', async () => {
      const v4 = scenario('V4');
      // Async: this one computes for about a minute and must give way to the test runner in between (CI of #59).
      const r = await samenspelAsync(v4, casus('V4').kandidaten, ['drug.dobutamine.contractility.ec50', 'drug.dobutamine.contractility.emax', 'o2.shunt_base', 'o2.vo2_per_kg', ERNST]);
      expect(r.klein_aantal).toBe(true);
      expect(r.r2_b1).toBeGreaterThan(0.98);
    }, 600_000);
  });

  describe('B4: het label van het samenspel noemt B1 en B2; het eindmoment staat ernaast', () => {
    it('R² van het eindmoment per casus, en de kolomkop noemt B1 en B2', () => {
      const md = readFileSync(MD, 'utf8');
      expect(md).toContain('De gekozen waarden verklaren B1 en B2 |');
      expect(md).toContain('R² eindmoment zonder / met goed spel (gekozen)');
      for (const s of SCENARIOS) {
        const sp = casus(s.id).samenspel;
        expect(Number.isFinite(sp.r2_t_geen) && Number.isFinite(sp.r2_t_goed), s.id).toBe(true);
        expect(Object.values(sp.afloop_goed).reduce((a, b) => a + b, 0), s.id).toBe(sp.trekkingen);
      }
      // The reviewer's V6 numbers: the label is about B1/B2 (0.87 / 0.86); the end time with good play much less.
      const v6 = casus('V6').samenspel;
      expect(v6.klein_aantal).toBe(true);
      expect(v6.r2_t_goed).toBeLessThan(R2_MIN);
    });
  });
});

describe('versheid: waarschuwen in plaats van falen (besluit gebruiker, 3 december 2026)', () => {
  it('een verouderd bestand geeft een waarschuwing met de opdracht om opnieuw te draaien, geen fout', async () => {
    const { versheid: v, gegeven } = await import('./versheid');
    // Silenced here, so that this self-test adds no warning or CI annotation of its own.
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    try {
      const voor = gegeven.length;
      expect(v('proef', true, 'x')).toBe(true);
      expect(gegeven.length).toBe(voor);
      expect(v('proef', false, OPNIEUW_ANALYSE)).toBe(false);
      expect(gegeven[gegeven.length - 1]).toContain('r6bA4_gevoeligheid.ts');
      expect(gegeven[gegeven.length - 1]).toContain('6b-A');
      expect(warn).toHaveBeenCalledTimes(1);
      gegeven.pop();
    } finally {
      warn.mockRestore();
      log.mockRestore();
    }
  });
  it('tegenlezing T1: bij een vers bestand is een verschil met de code een fout, geen waarschuwing', async () => {
    const { versOfFout: vf, gegeven } = await import('./versheid');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    try {
      const voor = gegeven.length;
      expect(vf(true, 'proef', true, 'x')).toBe(true);
      expect(() => vf(true, 'proef', false, 'x')).toThrow(/fout in de code/);
      expect(gegeven.length).toBe(voor);
      expect(vf(false, 'proef', false, 'x')).toBe(false);
      expect(gegeven.length).toBe(voor + 1);
      gegeven.pop();
    } finally {
      warn.mockRestore();
      log.mockRestore();
    }
    // This file is fresh now: the comparisons above were hard (VERS).
    expect(VERS).toBe(true);
  });
});
