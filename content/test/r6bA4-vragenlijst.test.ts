// Round 6b-A.4, choice 2b: the questionnaire follows the values that decide the course (S9b), registered again before
// anyone answers (S9c). Review R6b-A.4: after the fixed analysis R6-3 and registration v4 are in force; R6-1, R6-2 and
// the registrations v1, v2 and v3 stay unchanged next to them.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { KALIBRATIE_R6, KALIBRATIE_R6_2, KALIBRATIE_R6_3, verschillenVragenlijst, voorspel, voorspelAlle, type KalibratieVraag, type Voorspelling } from '../kalibratie';
import { DREMPEL, leesResultaat, noemt } from './r6bA4-analyse';
import { TIJD_MIN_MIN, reactie as reactieVan, velden, verschuiving } from './r6bA4-vragen';

const read = (p: string) => readFileSync(new URL(p, import.meta.url));
const sha = (p: string) => createHash('sha256').update(read(p)).digest('hex');
const prereg = read('../../docs/kalibratie/R6-vooraf-vastgelegd.md').toString();
const V2_PAD = '../../docs/kalibratie/R6-modelvoorspelling-v2.json';
const V3_PAD = '../../docs/kalibratie/R6-modelvoorspelling-v3.json';
const V4_PAD = '../../docs/kalibratie/R6-modelvoorspelling-v4.json';
/** The questionnaire in force (review R6b-A.4). */
const GELDEND = KALIBRATIE_R6_3;
type Stored = { vragenlijst: string; vastgelegd_op: string; vervangt?: string; reden?: string; voorspellingen: Voorspelling[] };
const load = (p: string) => JSON.parse(read(p).toString()) as Stored;
const doc = leesResultaat();

// The tests of this file compute for about a minute in all. Vitest does not yield to the event loop between tests,
// so without this pause a worker message waits for the whole file and times out after 60 s (seen in pnpm check).
beforeEach(async () => {
  await new Promise((resolve) => setTimeout(resolve, 0));
});

describe('S9b: de geldende vragenlijst (R6-3)', () => {
  it('R6-2 zegt wat ze vervangt en waarom; R6-1 blijft staan', () => {
    const r2 = KALIBRATIE_R6_2 as typeof KALIBRATIE_R6_2 & { vervangt?: string; reden?: string };
    expect(r2.vervangt).toBe('R6-vragen.json');
    expect(r2.reden).toMatch(/6b-A\.4/);
    expect(r2.versie).not.toBe(KALIBRATIE_R6.versie);
    expect(KALIBRATIE_R6.vragen.length).toBe(24);
    expect(GELDEND.vervangt).toBe('R6-vragen-v2.json');
    expect(GELDEND.reden).toMatch(/R6b-A\.4/);
  });

  it('toetsvragen gelijk aan R6-1', () => {
    const t1 = KALIBRATIE_R6.vragen.filter((q) => q.split === 'toets');
    for (const set of [KALIBRATIE_R6_2, GELDEND]) expect(set.vragen.filter((q) => q.split === 'toets')).toEqual(t1);
  });

  it('R6-3 dekt de gekozen waarden van V2 en V7', () => {
    const kal = GELDEND.vragen.filter((q) => q.split === 'kalibratie');
    for (const casus of ['V2', 'V7']) {
      const c = doc.casussen[casus];
      if (!c) throw new Error(casus);
      for (const g of c.gekozen) {
        if (g.soort !== 'modelwaarde' && g.soort !== 'proces- of teamtijd') continue;
        const dekt = kal.filter((q) => q.model.casus === casus && q.informeert.some((e) => noemt(e, g.id)));
        expect(dekt.length, `${casus} ${g.id}`).toBeGreaterThan(0);
      }
    }
  });

  // A question responds to a value when, at a bound of that value, one of the answers the calibration weighs (the main
  // answer, and "begint na" and "maximaal na" where the question asks for them) moves at least DREMPEL away from the
  // answer at the register value (content/test/r6bA4-vragen.ts; review R6b-A.4 B5).
  const reactie = (q: KalibratieVraag, id: string, bereik: [number, number]): number => reactieVan(q, id, bereik).grootste;
  const kal = GELDEND.vragen.filter((q) => q.split === 'kalibratie');
  const gekozen = ['V2', 'V7'].flatMap((casus) => (doc.casussen[casus]?.gekozen ?? []).filter((g) => g.soort === 'modelwaarde' || g.soort === 'proces- of teamtijd').map((g) => ({ casus, g })));

  it.each(gekozen.map((x) => [`${x.casus} ${x.g.id}`, x] as const))('een vraag reageert echt op %s', (_n, { casus, g }) => {
    const dekt = kal.filter((q) => q.model.casus === casus && q.informeert.some((e) => noemt(e, g.id)));
    const reageert = dekt.filter((q) => reactie(q, g.id, g.bereik) >= DREMPEL).map((q) => q.id);
    expect(reageert, `${casus} ${g.id}: noemt ${dekt.map((q) => q.id).join(', ')}`).not.toEqual([]);
  }, 300_000);

  it.each(kal.map((q) => [q.id, q] as const))('kalibratievraag %s reageert op een gekozen waarde die ze noemt', (_id, q) => {
    const c = doc.casussen[q.model.casus];
    const genoemd = (c?.gekozen ?? []).filter((g) => q.informeert.some((e) => noemt(e, g.id)));
    expect(genoemd.some((g) => reactie(q, g.id, g.bereik) >= DREMPEL), q.id).toBe(true);
  }, 300_000);

  it('elke kalibratievraag dekt een gekozen waarde, of staat erin met een reden', () => {
    for (const q of GELDEND.vragen.filter((x) => x.split === 'kalibratie')) {
      const c = doc.casussen[q.model.casus];
      const dekt = (c?.gekozen ?? []).some((g) => q.informeert.some((e) => noemt(e, g.id)));
      const reden = (q as typeof q & { reden_zonder_bepalende_waarde?: string }).reden_zonder_bepalende_waarde;
      expect(dekt || (typeof reden === 'string' && reden.length > 0), q.id).toBe(true);
    }
  });

  // Review R6b-A.4 B5: a calibration question of R6-1 or R6-2 that left responds, with every answer weighed, to no
  // chosen value of its case.
  const vervallen = [...KALIBRATIE_R6.vragen, ...KALIBRATIE_R6_2.vragen]
    .filter((q, i, a) => q.split === 'kalibratie' && a.findIndex((x) => x.id === q.id) === i && !GELDEND.vragen.some((x) => x.id === q.id));
  it.each(vervallen.map((q) => [q.id, q] as const))('vervallen vraag %s reageert op geen gekozen waarde', (_id, q) => {
    const c = gekozen.filter((x) => x.casus === q.model.casus);
    const hits = c.filter(({ g }) => reactie(q, g.id, g.bereik) >= DREMPEL).map(({ g }) => g.id);
    expect(hits, q.id).toEqual([]);
  }, 300_000);

  it('B5: de oude vraag B1 reageert via maximaal na op bleed.med_max_ml_kg_h en staat weer in de lijst', () => {
    const b1 = GELDEND.vragen.find((q) => q.id === 'B1');
    if (!b1) throw new Error('B1 ontbreekt in R6-3');
    const r = reactieVan(b1, 'bleed.med_max_ml_kg_h', [1, 8]);
    expect(r.per_veld.waarde ?? 0).toBeLessThan(DREMPEL);
    expect(r.per_veld.maximaal_min ?? 0).toBeGreaterThanOrEqual(DREMPEL);
  }, 300_000);

  it('tegenlezing T2: de dekkingsregel slaat een grens over die de geldigheidsregel breekt (B2, coag.fib_adequate)', () => {
    const b2 = GELDEND.vragen.find((q) => q.id === 'B2');
    if (!b2) throw new Error('B2 ontbreekt in R6-3');
    // The lower bound 1.5 g/L equals fib_crit in V7: not run. Only the upper bound counts (about 0.11, not 0.21).
    const r = reactieVan(b2, 'coag.fib_adequate', [1.5, 2.5]);
    const alleenBoven = reactieVan(b2, 'coag.fib_adequate', [2.5, 2.5]);
    expect(r).toEqual(alleenBoven);
    expect(r.per_veld.waarde ?? 0).toBeGreaterThanOrEqual(DREMPEL);
    expect(r.per_veld.waarde ?? 0).toBeLessThan(0.15);
  }, 300_000);

  it('tweede lezing T6: de dekkingsregel weegt bij een vraag met tijden ook begint na', () => {
    const met = GELDEND.vragen.find((q) => q.tijden);
    const zonder = GELDEND.vragen.find((q) => !q.tijden);
    if (!met || !zonder) throw new Error('geen vraag met en zonder tijden');
    expect(velden(met)).toEqual(['waarde', 'begin_min', 'maximaal_min']);
    expect(velden(zonder)).toEqual(['waarde']);
  });

  it('tegenlezing T6: een tijd verschuift gemeten tegen minstens één minuut, zoals de breedte van het protocol', () => {
    expect(verschuiving('maximaal_min', 1 / 60, 39.25)).toBeCloseTo(39.25 - 1 / 60, 10);
    expect(verschuiving('maximaal_min', 51.12, 45.95)).toBeCloseTo(5.17 / 51.12, 10);
    expect(verschuiving('begin_min', 2, 2 + TIJD_MIN_MIN / 2)).toBe(0);
    expect(verschuiving('waarde', 0.5, 0.6)).toBeCloseTo(0.2, 12);
  });

  it('B14 meet de tijd tot de eenheid trombocyten loopt, via de bestelroute', () => {
    const b14 = GELDEND.vragen.find((q) => q.id === 'B14');
    if (!b14) throw new Error('B14 ontbreekt');
    const bij = (v: number) => voorspel(b14, (s) => ({ ...s, population_profile: { ...s.population_profile, parameter_overrides: { ...s.population_profile.parameter_overrides, 'order.delay_blood_plt_s': v } } })).waarde as number;
    expect(bij(1800) - bij(600)).toBeCloseTo(20, 6);
  }, 300_000);

  it('elke vraag van R6-3 heeft een berekenbare tegenhanger in het model', () => {
    for (const v of voorspelAlle(GELDEND)) expect(Number.isFinite(v.waarde), v.id).toBe(true);
  });
});

describe('S9c: vastleggingen v3 en v4, vóór iemand invult', () => {
  it('vingerafdrukken in de vastlegging; R6-1, R6-2, v2 en v3 staan als vervangen, R6-3 en v4 niet', () => {
    const row = (h: string) => prereg.split('\n').find((l) => l.includes(h)) ?? '';
    for (const p of ['../kalibratie/R6-vragen.json', '../kalibratie/R6-vragen-v2.json', V2_PAD, V3_PAD]) expect(row(sha(p)), p).toMatch(/vervangen/i);
    for (const p of ['../kalibratie/R6-vragen-v3.json', V4_PAD]) {
      expect(row(sha(p)), p).not.toBe('');
      expect(row(sha(p)), p).not.toMatch(/vervangen/i);
    }
  });

  it('v3 zegt wat ze vervangt en hoort bij R6-2; het model voorspelt R6-2 nog exact als v3', () => {
    const v3 = load(V3_PAD);
    expect(v3.vervangt).toBe('R6-modelvoorspelling-v2.json');
    expect(v3.reden).toMatch(/6b-A\.4/);
    expect(v3.vragenlijst).toBe(KALIBRATIE_R6_2.versie);
    expect(JSON.parse(JSON.stringify(voorspelAlle(KALIBRATIE_R6_2)))).toEqual(v3.voorspellingen);
  });

  it('v4 zegt wat ze vervangt, hoort bij R6-3, en het model voorspelt nu v4', () => {
    const v3 = load(V3_PAD);
    const v4 = load(V4_PAD);
    expect(v4.vervangt).toBe('R6-modelvoorspelling-v3.json');
    expect(v4.reden).toMatch(/R6b-A\.4/);
    expect(v4.vragenlijst).toBe(GELDEND.versie);
    expect(v4.vastgelegd_op >= v3.vastgelegd_op).toBe(true);
    expect(JSON.parse(JSON.stringify(voorspelAlle(GELDEND)))).toEqual(v4.voorspellingen);
  });

  it('het model verandert niet: elke vraag die al in v2 of v3 stond, heeft dezelfde voorspelling', () => {
    const eerder = Object.fromEntries([...load(V2_PAD).voorspellingen, ...load(V3_PAD).voorspellingen].map((v) => [v.id, v]));
    for (const v of load(V4_PAD).voorspellingen) if (eerder[v.id]) expect(v, v.id).toEqual(eerder[v.id]);
  });

  it('de tabel van v3 in de vastlegging komt uit de bestanden: elke vraag, met doel en wat er veranderde', () => {
    const section = prereg.slice(prereg.indexOf('## Opnieuw vastgelegd op 1 december 2026 (v3)'), prereg.indexOf('## Opnieuw vastgelegd op 3 december 2026 (v4)'));
    expect(section.length).toBeLessThan(prereg.length);
    const rows = section.split('\n').filter((l) => /^\| [AB]\d+ \| (kalibratie|toets) \|/.test(l));
    const verwacht = verschillenVragenlijst(KALIBRATIE_R6, KALIBRATIE_R6_2);
    expect(rows.map((l) => l.split('|')[1]?.trim())).toEqual(verwacht.map((v) => v.id));
    for (const v of verwacht) expect(rows.find((l) => l.startsWith(`| ${v.id} |`)), v.id).toContain(`| ${v.split} | ${v.status} |`);
  });

  it('de tabel van v4 komt uit de bestanden: R6-2 tegen R6-3', () => {
    const section = prereg.slice(prereg.indexOf('## Opnieuw vastgelegd op 3 december 2026 (v4)'));
    expect(section.length).toBeLessThan(prereg.length);
    const rows = section.split('\n').filter((l) => /^\| [AB]\d+ \| (kalibratie|toets) \|/.test(l));
    const verwacht = verschillenVragenlijst(KALIBRATIE_R6_2, GELDEND);
    expect(rows.map((l) => l.split('|')[1]?.trim())).toEqual(verwacht.map((v) => v.id));
    for (const v of verwacht) expect(rows.find((l) => l.startsWith(`| ${v.id} |`)), v.id).toContain(`| ${v.split} | ${v.status} |`);
  });

  it('review R6b-A.4 B6: één geldende combinatie, dezelfde in tabel, alinea en voorspelscript', () => {
    const script = read('../../scripts/dev/kalibratie_voorspel.ts').toString();
    const doel = /bestand: '([^']+)'/.exec(script)?.[1] ?? '';
    expect(doel).not.toBe('');
    const tabel = prereg.slice(prereg.indexOf('## Wat vastligt'), prereg.indexOf('**Geldend**'));
    const geldend = tabel.split('\n').filter((l) => l.startsWith('| ') && /`[^`]+\.json`/.test(l) && !/vervangen/i.test(l));
    const voorspelling = geldend.filter((l) => l.includes('modelvoorspelling'));
    expect(voorspelling.length).toBe(1);
    expect(voorspelling[0]).toContain(doel);
    const alinea = prereg.slice(prereg.indexOf('**Geldend**'), prereg.indexOf('**Geschiedenis.**'));
    expect(alinea).toContain(doel);
    expect(prereg).not.toMatch(/De geldende vastlegging \(v2\)/);
    expect(prereg).not.toMatch(/schrijft alleen nog v2/);
    // Tweede lezing #53 (T5): the script predicts the questionnaire in force, and the old table says it is R6-1.
    expect(script).toMatch(/KALIBRATIE_R6_3\b/);
    expect(script).not.toMatch(/KALIBRATIE_R6_2\b|KALIBRATIE_R6\b(?!_)/);
    const oud = prereg.slice(prereg.indexOf('## Hoe het model een vraag beantwoordt'), prereg.indexOf('| Vraag | Doel |'));
    expect(oud).toMatch(/eerste vastlegging \(R6-1\)/);
    expect(oud).toMatch(/R6-3/);
    expect(oud).toMatch(/B14/);
  });
});
