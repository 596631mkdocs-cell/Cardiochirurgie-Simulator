// Round 6b-A.4, choice 2b: the questionnaire follows the values that decide the course (S9b), registered again before
// anyone answers (S9c). R6-1 and the registrations v1 and v2 stay unchanged next to it.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import { KALIBRATIE_R6, KALIBRATIE_R6_2, verschillenVragenlijst, voorspelAlle, type KalibratieVraag, type Voorspelling } from '../kalibratie';
import { DREMPEL, leesResultaat, noemt } from './r6bA4-analyse';
import { reactie as reactieVan } from './r6bA4-vragen';

const read = (p: string) => readFileSync(new URL(p, import.meta.url));
const sha = (p: string) => createHash('sha256').update(read(p)).digest('hex');
const prereg = read('../../docs/kalibratie/R6-vooraf-vastgelegd.md').toString();
const V2_PAD = '../../docs/kalibratie/R6-modelvoorspelling-v2.json';
const V3_PAD = '../../docs/kalibratie/R6-modelvoorspelling-v3.json';
type Stored = { vragenlijst: string; vastgelegd_op: string; vervangt?: string; reden?: string; voorspellingen: Voorspelling[] };
const load = (p: string) => JSON.parse(read(p).toString()) as Stored;
const doc = leesResultaat();

// The tests of this file compute for about a minute in all. Vitest does not yield to the event loop between tests,
// so without this pause a worker message waits for the whole file and times out after 60 s (seen in pnpm check).
beforeEach(async () => {
  await new Promise((resolve) => setTimeout(resolve, 0));
});

describe('S9b: nieuwe vragenlijst R6-2', () => {
  it('R6-2 zegt wat ze vervangt en waarom; R6-1 blijft staan', () => {
    const r2 = KALIBRATIE_R6_2 as typeof KALIBRATIE_R6_2 & { vervangt?: string; reden?: string };
    expect(r2.vervangt).toBe('R6-vragen.json');
    expect(r2.reden).toMatch(/6b-A\.4/);
    expect(r2.versie).not.toBe(KALIBRATIE_R6.versie);
    expect(KALIBRATIE_R6.vragen.length).toBe(24);
  });

  it('toetsvragen gelijk aan R6-1', () => {
    const t1 = KALIBRATIE_R6.vragen.filter((q) => q.split === 'toets');
    const t2 = KALIBRATIE_R6_2.vragen.filter((q) => q.split === 'toets');
    expect(t2).toEqual(t1);
  });

  it('R6-2 dekt de gekozen waarden van V2 en V7', () => {
    const kal = KALIBRATIE_R6_2.vragen.filter((q) => q.split === 'kalibratie');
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
  const kal = KALIBRATIE_R6_2.vragen.filter((q) => q.split === 'kalibratie');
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
    for (const q of KALIBRATIE_R6_2.vragen.filter((x) => x.split === 'kalibratie')) {
      const c = doc.casussen[q.model.casus];
      const dekt = (c?.gekozen ?? []).some((g) => q.informeert.some((e) => noemt(e, g.id)));
      const reden = (q as typeof q & { reden_zonder_bepalende_waarde?: string }).reden_zonder_bepalende_waarde;
      expect(dekt || (typeof reden === 'string' && reden.length > 0), q.id).toBe(true);
    }
  });

  it('elke vraag van R6-2 heeft een berekenbare tegenhanger in het model', () => {
    for (const v of voorspelAlle(KALIBRATIE_R6_2)) expect(Number.isFinite(v.waarde), v.id).toBe(true);
  });
});

describe('S9c: vastlegging v3, vóór iemand invult', () => {
  it('vingerafdrukken in de vastlegging; R6-1 en v2 staan als vervangen, R6-2 en v3 niet', () => {
    const row = (h: string) => prereg.split('\n').find((l) => l.includes(h)) ?? '';
    for (const p of ['../kalibratie/R6-vragen.json', V2_PAD]) expect(row(sha(p)), p).toMatch(/vervangen/i);
    for (const p of ['../kalibratie/R6-vragen-v2.json', V3_PAD]) {
      expect(row(sha(p)), p).not.toBe('');
      expect(row(sha(p)), p).not.toMatch(/vervangen/i);
    }
  });

  it('v3 zegt wat ze vervangt, hoort bij R6-2, en het model voorspelt nu v3', () => {
    const v2 = load(V2_PAD);
    const v3 = load(V3_PAD);
    expect(v3.vervangt).toBe('R6-modelvoorspelling-v2.json');
    expect(v3.reden).toMatch(/6b-A\.4/);
    expect(v3.vragenlijst).toBe(KALIBRATIE_R6_2.versie);
    expect(v3.vastgelegd_op >= v2.vastgelegd_op).toBe(true);
    expect(JSON.parse(JSON.stringify(voorspelAlle(KALIBRATIE_R6_2)))).toEqual(v3.voorspellingen);
  });

  it('toetsvoorspelling gelijk aan v2 (het model verandert niet)', () => {
    const v2 = Object.fromEntries(load(V2_PAD).voorspellingen.map((v) => [v.id, v]));
    for (const q of KALIBRATIE_R6_2.vragen.filter((x) => x.split === 'toets')) {
      expect(load(V3_PAD).voorspellingen.find((v) => v.id === q.id), q.id).toEqual(v2[q.id]);
    }
  });

  it('de tabel van v3 in de vastlegging komt uit de bestanden: elke vraag, met doel en wat er veranderde', () => {
    const section = prereg.slice(prereg.indexOf('## Opnieuw vastgelegd op 1 december 2026 (v3)'));
    expect(section.length).toBeLessThan(prereg.length);
    const rows = section.split('\n').filter((l) => /^\| [AB]\d+ \| (kalibratie|toets) \|/.test(l));
    const verwacht = verschillenVragenlijst(KALIBRATIE_R6, KALIBRATIE_R6_2);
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
  });
});
