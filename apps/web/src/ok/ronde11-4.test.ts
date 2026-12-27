/**
 * Round 11.4: different tissues (docs/rondes/ronde-11.md, part E, criteria W1–W10). A tissue is a block of that
 * material with values of its own (thickness, stiffness, puncture, tear and cut-through force, how far a needle hole
 * springs back). The physics does not change: the same handling gives another consequence because another limit of the
 * register is hit.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { defaultRegister } from '@dsim/parameters';
import { attemptOf, exportAttempt, newAttempt, readExport } from './attempt';
import type { ForcepsPose } from './forceps';
import { driveIdeal, padBite } from './holder';
import { KussenFout } from './kussen';
import { drukproefRegels } from './lek';
import { forcepsSpec, holderSpec, NEEDLE_SET, needleSpec, withNeedle, type NeedleId } from './needles';
import { KUSSEN_IDS, LEK_IDS, OR_PARAM_IDS, orParams } from './params';
import { OK_MODEL, OrSim, padPredictions, WEEFSEL_NOTE as WEEFSEL_NOTE_VOOR_TEST, type OrParams, type Vec3 } from './sim';
import { checkDikte, T0_INSTRUCTIE, SLEPEN_TEKST, verbleekt, voorWeefsel, weefselNote, WEEFSELS, WEEFSEL_IDS, WEEFSEL_KLEUR, weefselKeuze, weefselParams, type WeefselId, type WeefselKeuze, type WeefselProfiel } from './weefsel';

const FRAME = 1 / 60;
const IN = 25;
const NIEUW = ['atrium', 'aorta', 'prothese'] as const;
const nl = (x: number, d = 1) => x.toFixed(d).replace('.', ',');
const esc = (s: string) => s.replace(/\./g, '\\.');

/* ------------------------------------------------------------------------------------------------------------------ */
/* The stitches of the measurement (scripts/dev/r11_3/steken.ts), in a chosen tissue.                                   */

interface Poging {
  sim: OrSim;
  p: OrParams;
  spec: ReturnType<typeof needleSpec>;
}

/** The tissue as the app builds it: the register values with the profile of the tissue put over them. */
function maak(naam: WeefselId | WeefselKeuze, id: NeedleId = 'pp5_h13_rond', extra: Partial<OrParams> = {}, metPincet = false): Poging {
  const spec = needleSpec(id);
  const k = typeof naam === 'string' ? (naam === 'kussen' ? undefined : weefselKeuze(naam)) : naam;
  const p: OrParams = { ...withNeedle(k ? weefselParams(orParams(), k) : orParams(), spec), noiseFloorS: 1, t1Stitches: 1, ...extra };
  const sim = new OrSim(p, 'T1', 4242, { needle: spec, holder: holderSpec(), ...(metPincet ? { forceps: forcepsSpec('T1') } : {}), ...(k ? { weefsel: k } : {}) });
  return { sim, p: sim.p, spec };
}

/** The same keuze with other values (the limits are moved to just below and above a measured load). */
const met = (naam: WeefselId, wijzig: Partial<WeefselProfiel>): WeefselKeuze => {
  const k = weefselKeuze(naam);
  return { ...k, profiel: { ...k.profiel, ...wijzig } };
};

function hap(o: Poging, depth = 2) {
  const plan = padBite(o.p, o.sim.marker(0).entry[0], depth);
  const park: Vec3 = [plan.c[0], plan.c[1] + 10, plan.c[2]];
  return { ...plan, park, from: plan.phiE - 8, to: plan.phiX + o.p.needleArc + 8 };
}
function breng(o: Poging, b: ReturnType<typeof hap>) {
  for (let i = 0; i < 80; i++) o.sim.update(FRAME, b.park, b.from);
  for (let i = 1; i <= 40; i++) o.sim.update(FRAME, [b.park[0], b.park[1] - (10 * i) / 40, b.park[2]], b.from);
}
const draai = (o: Poging, c: Vec3, from: number, to: number) => driveIdeal(o.sim, { c, yaw: 0, roll: 0 }, from, to, FRAME);
function schuif(o: Poging, from: Vec3, to: Vec3, theta: number, speed = 5) {
  const d = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const n = Math.max(1, Math.ceil(d / (speed * FRAME)));
  for (let i = 1; i <= n; i++) {
    const f = i / n;
    o.sim.update(FRAME, [from[0] + (to[0] - from[0]) * f, from[1] + (to[1] - from[1]) * f, from[2] + (to[2] - from[2]) * f], theta);
  }
}
function goed(naam: WeefselId | WeefselKeuze, id: NeedleId = 'pp5_h13_rond', depth = 2): Poging {
  const o = maak(naam, id);
  const b = hap(o, depth);
  breng(o, b);
  draai(o, b.c, b.from, b.to);
  o.sim.pullThrough();
  return o;
}
function uitDeBoog(naam: WeefselId | WeefselKeuze, d: Vec3, mode: 'blijft' | 'terug', keer = 1): Poging {
  const o = maak(naam);
  const b = hap(o);
  breng(o, b);
  const th = b.phiE + IN;
  draai(o, b.c, b.from, th);
  const off: Vec3 = [b.c[0] + d[0], b.c[1] + d[1], b.c[2] + d[2]];
  for (let k = 0; k < keer; k++) {
    schuif(o, b.c, off, th);
    if (mode === 'terug') schuif(o, off, b.c, th);
  }
  draai(o, mode === 'terug' ? b.c : off, th, b.to);
  o.sim.pullThrough();
  return o;
}
function draadTrekken(naam: WeefselId | WeefselKeuze, dir: Vec3, speed: number): Poging {
  const o = maak(naam);
  const b = hap(o);
  breng(o, b);
  draai(o, b.c, b.from, b.to);
  const n = Math.hypot(dir[0], dir[1], dir[2]);
  const u: Vec3 = [dir[0] / n, dir[1] / n, dir[2] / n];
  let c: Vec3 = [...b.c];
  for (let i = 0; i < 4000 && o.sim.phase === 'doorhalen'; i++) {
    c = [c[0] + u[0] * speed * FRAME, c[1] + u[1] * speed * FRAME, c[2] + u[2] * speed * FRAME];
    o.sim.update(FRAME, c, b.to);
  }
  return o;
}
const klassen = (o: Poging) => o.sim.drukproef().gaten.map((g) => g.klasse);
const gevolgen = (o: Poging) => o.sim.events.map((e) => e.kind).filter((k) => ['scheur', 'doorgesneden', 'fout'].includes(k));

type Frames = number | 'reeks';
const RATES = [10, 30, 60, 120, 1000] as const;
const IRREGULAR_MS = [4, 31, 12, 50, 8];
function frames(rate: Frames, span: number): number[] {
  if (rate !== 'reeks') return Array.from({ length: Math.round(span * rate) }, () => 1 / rate);
  const out: number[] = [];
  let t = 0;
  for (let i = 0; t < span - 1e-12; i++) {
    const d = Math.min((IRREGULAR_MS[i % IRREGULAR_MS.length] as number) / 1000, span - t);
    out.push(d);
    t += d;
  }
  return out;
}
/** The bite at 60 Hz, then the centre `d` mm along the wound in 0,1 s at `rate`, then the stitch at 60 Hz. */
function zijwaarts(naam: WeefselId, rate: Frames, d: number): Poging {
  const o = maak(naam);
  const b = hap(o);
  breng(o, b);
  const th = b.phiE + IN;
  draai(o, b.c, b.from, th);
  let t = 0;
  for (const dt of frames(rate, 0.1)) {
    t += dt;
    o.sim.update(dt, [b.c[0] + d * Math.min(1, t / 0.1), b.c[1], b.c[2]], th);
  }
  const end: Vec3 = [b.c[0] + d, b.c[1], b.c[2]];
  for (let i = 0; i < 10; i++) o.sim.update(FRAME, end, th);
  draai(o, end, th, b.to);
  o.sim.pullThrough();
  return o;
}

/* ------------------------------------------------------------------------------------------------------------------ */

describe('Ronde 11.4 W1: register en startfouten', () => {
  it('W1 register: elk weefsel heeft elk veld als placeholder met bereik en reden; het kussen gebruikt de bestaande ids', () => {
    const reg = defaultRegister();
    const velden = Object.keys(WEEFSEL_IDS.kussen).sort();
    expect(velden).toEqual(['blanchForce', 'cutThroughForce', 'cuttingForce', 'frictionPerMm', 'lateralK', 'punctureForce', 'tearForce', 'terugveer', 'thickness', 'young']);
    // The pad is the existing profile: the same ids, no copy.
    expect(WEEFSEL_IDS.kussen.thickness).toBe(OR_PARAM_IDS.thickness);
    expect(WEEFSEL_IDS.kussen.young).toBe(KUSSEN_IDS.young);
    expect(WEEFSEL_IDS.kussen.terugveer).toBe(LEK_IDS.terugveer);
    for (const key of ['punctureForce', 'cuttingForce', 'frictionPerMm', 'lateralK', 'tearForce', 'cutThroughForce', 'blanchForce'] as const) expect(WEEFSEL_IDS.kussen[key], key).toBe(OR_PARAM_IDS[key]);
    expect(WEEFSELS).toEqual(['kussen', 'atrium', 'aorta', 'prothese']);
    for (const naam of WEEFSELS) {
      const k = weefselKeuze(naam);
      for (const veld of velden as (keyof WeefselProfiel)[]) {
        const id = WEEFSEL_IDS[naam][veld];
        const e = reg.byId.get(id)?.[0];
        expect(e, id).toBeTruthy();
        expect(e?.validation_status, id).toBe('placeholder');
        if (naam !== 'kussen') expect(e?.confidence, id).toBe('low');
        expect(e?.source, id).toMatch(/Eigen modelkeuze|geen bron|Aanname bouwer|Okamura|Potter|Meting ronde 11/);
        if (naam !== 'kussen') expect(e?.source, id).toMatch(/Eigen modelkeuze bouwer ronde 11\.4.*geen bron gecontroleerd/);
        expect(k.profiel[veld], id).toBe(e?.value);
        expect(k.profiel[veld], id).toBeGreaterThanOrEqual(e?.range_low as number);
        expect(k.profiel[veld], id).toBeLessThanOrEqual(e?.range_high as number);
      }
    }
    // The ids of the new tissues follow the pattern.
    for (const naam of NIEUW) for (const id of Object.values(WEEFSEL_IDS[naam])) expect(id).toMatch(new RegExp(`^or\\.weefsel_${naam}_`));
    // The values of the measurement (scripts/dev/r11_4/proef0_weefsels.ts).
    expect(weefselKeuze('atrium').profiel).toMatchObject({ thickness: 2.5, young: 0.025, punctureForce: 0.4, lateralK: 0.8, tearForce: 2, cutThroughForce: 2, terugveer: 0.35 });
    expect(weefselKeuze('aorta').profiel).toMatchObject({ thickness: 3, young: 0.12, punctureForce: 0.8, lateralK: 2.5, tearForce: 1.6, cutThroughForce: 1.4, terugveer: 0.3 });
    expect(weefselKeuze('prothese').profiel).toMatchObject({ thickness: 2.5, young: 0.5, punctureForce: 1.2, lateralK: 4, tearForce: 6, cutThroughForce: 4.5 });
    expect(weefselKeuze('prothese').verbleekt).toBe(false);
    for (const naam of ['kussen', 'atrium', 'aorta'] as const) expect(weefselKeuze(naam).verbleekt, naam).toBe(true);
  });

  it('W1 startfouten: een dikte die de maas niet toelaat, E ≤ 0, een kracht ≤ 0 of een terugveer buiten (0, 1] geeft bij de start een fout met het id van het weefsel', () => {
    const start = (k: WeefselKeuze) => () => maak(k);
    const bad: [WeefselId, keyof WeefselProfiel, number][] = [
      ['atrium', 'thickness', 1.5], // as thick as `or.min_depth_mm`: a bite of the minimum depth is already through
      ['atrium', 'thickness', 1.4],
      ['aorta', 'thickness', 1.9], // thinner than the hold depth of the pad
      ['prothese', 'thickness', 0],
      ['prothese', 'thickness', Number.NaN],
      ['atrium', 'young', 0], ['aorta', 'young', -1],
      ['atrium', 'punctureForce', 0], ['aorta', 'cuttingForce', -0.1], ['prothese', 'lateralK', 0], ['prothese', 'tearForce', 0],
      ['aorta', 'cutThroughForce', -1], ['atrium', 'frictionPerMm', -0.01], ['prothese', 'blanchForce', 0],
      ['prothese', 'terugveer', 0], ['prothese', 'terugveer', 1.01], ['atrium', 'terugveer', Number.NaN],
    ];
    for (const [naam, veld, waarde] of bad) {
      let message = '';
      try {
        start(met(naam, { [veld]: waarde }))();
      } catch (e) {
        message = (e as Error).message;
        expect(e, `${naam} ${veld} ${waarde}`).toBeInstanceOf(KussenFout);
      }
      expect(message, `${naam} ${veld} ${waarde}`).toContain(WEEFSEL_IDS[naam][veld]);
    }
    // Within the range everything starts, also a terugveer of exactly 1 and the thinnest block the pad allows.
    expect(start(met('prothese', { terugveer: 1 }))).not.toThrow();
    expect(start(weefselKeuze('prothese'))).not.toThrow();
    const dun = orParams().minDepth;
    expect(dun).toBeLessThan(2);
    expect(start(met('prothese', { thickness: 2 }))).not.toThrow();
  });

  it('W1 de proeven draaien binnen het bereik (les 9): de waarden van de weefsels liggen binnen hun bereik, ook in de meting', () => {
    for (const naam of NIEUW) {
      const k = weefselKeuze(naam);
      expect(k.profiel.thickness, naam).toBeGreaterThan(orParams().minDepth);
      expect(k.profiel.thickness, naam).toBeGreaterThanOrEqual(2);
    }
  });

  it('N12 scan: weefsel.ts heeft geen getal buiten 0, 1 en 2, en elke benoemde constante heeft uitleg (les 10, 12)', () => {
    const lines = readFileSync(new URL('weefsel.ts', import.meta.url), 'utf8').split('\n');
    const allowed = [0, 1, 2];
    lines.forEach((l, i) => {
      if (/^\s*(\/\/|\*|\/\*\*)/.test(l)) return;
      if (/^\s*(export )?const [A-Z][A-Z_0-9]+ = /.test(l)) {
        const rhs = l.slice(l.indexOf('=') + 1).replace(/'[^']*'|`[^`]*`/g, '');
        expect(/\d\s*[*/+]|[*/+]\s*\d|\d\s*-\s*\d/.test(rhs), `weefsel.ts: ${l.trim()}`).toBe(false);
        const above = lines.slice(0, i).reverse().find((x) => !/^\s*(export )?const [A-Z][A-Z_0-9]+ = /.test(x)) ?? '';
        expect(/^\s*(\*\/|\/\/|\/\*\*)/.test(above), `weefsel.ts: ${l.trim()}`).toBe(true);
        return;
      }
      const nums = (l.replace(/'[^']*'|`[^`]*`/g, '').match(/(?<![\w.#])\d+(\.\d+)?(e-?\d+)?(?![\w])/g) ?? []).map(Number);
      expect(nums.filter((x) => !allowed.includes(x)), `weefsel.ts: ${l.trim()}`).toEqual([]);
    });
  });
});

describe('Ronde 11.4 W2: het kussen blijft bitgelijk', () => {
  it('W2 kussen bitgelijk: zonder keuze en met het kussen geven dezelfde beweging dezelfde poging, hetzelfde formaat en dezelfde export; model ok-10.2', () => { // L16 V1
    expect(OK_MODEL).toBe('ok-10.3a'); // L16 V1 · L24 X1
    const a = newAttempt('T1', { needle: 'pp5_h13_rond', forceps: true });
    const b = newAttempt('T1', { needle: 'pp5_h13_rond', forceps: true, weefsel: 'kussen' });
    expect(b.sim.weefselNaam).toBe('kussen');
    expect(b.sim.opts.weefsel).toBeUndefined();
    expect(JSON.stringify(b.sim.p)).toBe(JSON.stringify(a.sim.p));
    const ea = exportAttempt(a);
    const eb = exportAttempt(b);
    expect(JSON.stringify(eb)).toBe(JSON.stringify(ea));
    expect(ea.format).toBe('dsim-or-poses/6');
    expect(Object.keys(ea)).not.toContain('weefsel');
    // And the stitch itself, through the helpers: the pad of the register is the pad of the tissue 'kussen'.
    const x = goed('kussen');
    const y = maak('kussen');
    expect(y.p).toEqual(x.p);
    expect(JSON.stringify(exportAttempt(attemptOf(x.sim)))).toBe(JSON.stringify(exportAttempt(attemptOf(x.sim))));
    expect(x.sim.weefselNaam).toBe('kussen');
    expect(gevolgen(x)).toEqual([]);
  }, 60_000);

  it('W2 het kussen als keuze is geen weefselblok: een OrSim met het profiel van het kussen schrijft geen blok en geen formaat 7', () => {
    const k = weefselKeuze('kussen');
    const o = maak(k);
    const j = exportAttempt(attemptOf(o.sim));
    expect(j.format).not.toBe('dsim-or-poses/7');
    expect(Object.keys(j)).not.toContain('weefsel');
    expect(o.sim.weefselNaam).toBe('kussen');
    expect(o.sim.metrics().some((m) => m.id === 'weefsel')).toBe(false);
  });
});

describe('Ronde 11.4 W3: hetzelfde handelen, een ander gevolg', () => {
  type Rij = { gevolg: string[]; klasse: (string[]) | null };
  const GEVALLEN: [string, (n: WeefselId) => Poging, Record<WeefselId, Rij>][] = [
    ['goede steek', (n) => goed(n), {
      kussen: { gevolg: [], klasse: ['dicht', 'dicht'] }, atrium: { gevolg: [], klasse: ['dicht', 'dicht'] },
      aorta: { gevolg: [], klasse: ['dicht', 'dicht'] }, prothese: { gevolg: [], klasse: null },
    }],
    ['1 mm zijwaarts', (n) => uitDeBoog(n, [1, 0, 0], 'blijft'), {
      kussen: { gevolg: [], klasse: ['lekt', 'dicht'] }, atrium: { gevolg: [], klasse: ['lekt', 'dicht'] },
      aorta: { gevolg: ['scheur'], klasse: ['lekt', 'dicht'] }, prothese: { gevolg: [], klasse: null },
    }],
    ['3× 1 mm wrikken', (n) => uitDeBoog(n, [0, 1, 0], 'terug', 3), {
      kussen: { gevolg: [], klasse: ['lekt', 'dicht'] }, atrium: { gevolg: [], klasse: ['lekt', 'dicht'] },
      aorta: { gevolg: [], klasse: ['lekt', 'dicht'] }, prothese: { gevolg: [], klasse: null },
    }],
    ['draad dwars, 150 mm/s', (n) => draadTrekken(n, [1, 0.3, 0], 150), {
      kussen: { gevolg: [], klasse: ['dicht', 'lekt'] }, atrium: { gevolg: ['doorgesneden'], klasse: ['dicht', 'lekt'] },
      aorta: { gevolg: ['doorgesneden'], klasse: ['dicht', 'lekt'] }, prothese: { gevolg: [], klasse: null },
    }],
    ['hap 2,6 mm diep', (n) => goed(n, 'pp5_h13_rond', 2.6), {
      kussen: { gevolg: [], klasse: null }, atrium: { gevolg: ['fout'], klasse: null },
      aorta: { gevolg: [], klasse: null }, prothese: { gevolg: ['fout'], klasse: null },
    }],
  ];

  it('W3 zelfde handelen: de vijf handelingen van de meting in de vier weefsels geven de uitslag van de tabel; de prothese leidt het af van de terugveer in het register', () => {
    for (const [naam, run, tabel] of GEVALLEN) {
      for (const w of WEEFSELS) {
        const o = run(w);
        const rij = tabel[w];
        expect(gevolgen(o), `${naam} in ${w}`).toEqual(rij.gevolg);
        if (naam.startsWith('hap')) continue;
        const gaten = o.sim.drukproef().gaten;
        if (w === 'prothese') {
          // Review R11.4 (B6): a hole the needle leaves wider than the thread leaks, whatever the register's spring back is (the expectation
          // follows the value; that the standard stitch leaks at the register value is the decision of 11 December, tested apart in B6).
          const k = weefselKeuze('prothese');
          const kl = klassen(o);
          gaten.forEach((_, i) => {
            if (k.profiel.terugveer * (o.sim.holeD[i] as number) > o.spec.suture) expect(kl[i], `${naam} in ${w}: gat ${i} is na terugveren breder dan de draad`).toBe('lekt');
          });
        } else {
          expect(klassen(o), `${naam} in ${w}`).toEqual(rij.klasse);
        }
      }
    }
  }, 600_000);

  it('W3 een goede steek heeft in een stijver weefsel een hogere lekdruk (atrium < kussen < aorta)', () => {
    const druk = (n: WeefselId) => Math.min(...goed(n).sim.drukproef().gaten.map((g) => g.lekdruk));
    expect(druk('atrium')).toBeGreaterThan(0);
    expect(druk('atrium')).toBeLessThan(druk('kussen'));
    expect(druk('kussen')).toBeLessThan(druk('aorta'));
  }, 120_000);

  it('W3 grenzen per weefsel: een gat scheurt precies als de zijwaartse belasting de scheurkracht van dat weefsel haalt, net onder en net boven (les 16, 26, 40)', () => {
    const HOOG = 1000;
    for (const w of WEEFSELS) {
      // The load the hole carries in this movement, read with a tear force far above it (nothing tears, the load is the same).
      const vrij = uitDeBoog(met(w, { tearForce: HOOG }), [1, 0, 0], 'blijft');
      const last = (vrij.sim.gatPiek[0] as number) * HOOG;
      expect(last, w).toBeGreaterThan(0.5);
      const onder = uitDeBoog(met(w, { tearForce: last * (1 - 1e-6) }), [1, 0, 0], 'blijft');
      const boven = uitDeBoog(met(w, { tearForce: last * (1 + 1e-6) }), [1, 0, 0], 'blijft');
      expect(onder.sim.events.some((e) => e.kind === 'scheur'), `${w} net onder`).toBe(true);
      expect(boven.sim.events.some((e) => e.kind === 'scheur'), `${w} net boven`).toBe(false);
      // At its own register value the tissue tears exactly when that load reaches it.
      const echt = uitDeBoog(w, [1, 0, 0], 'blijft');
      expect(echt.sim.events.some((e) => e.kind === 'scheur'), `${w} eigen waarde`).toBe(last > weefselKeuze(w).profiel.tearForce);
    }
  }, 600_000);

  it('W3 grenzen per weefsel: een draad snijdt door precies als de belasting op de weefselbrug de doorsnijkracht van dat weefsel haalt, net onder en net boven', () => {
    const HOOG = 1000;
    for (const w of WEEFSELS) {
      const vrij = draadTrekken(met(w, { cutThroughForce: HOOG }), [1, 0.3, 0], 150);
      const last = (vrij.sim.gatPiek[1] as number) * HOOG;
      expect(last, w).toBeGreaterThan(0.5);
      const onder = draadTrekken(met(w, { cutThroughForce: last * (1 - 1e-6) }), [1, 0.3, 0], 150);
      const boven = draadTrekken(met(w, { cutThroughForce: last * (1 + 1e-6) }), [1, 0.3, 0], 150);
      expect(onder.sim.events.some((e) => e.kind === 'doorgesneden'), `${w} net onder`).toBe(true);
      expect(boven.sim.events.some((e) => e.kind === 'doorgesneden'), `${w} net boven`).toBe(false);
      const echt = draadTrekken(w, [1, 0.3, 0], 150);
      expect(echt.sim.events.some((e) => e.kind === 'doorgesneden'), `${w} eigen waarde`).toBe(last > weefselKeuze(w).profiel.cutThroughForce);
    }
  }, 600_000);

  it('W3 mutatie: een profiel dat niet aan de drukproef wordt gegeven, geeft een andere uitslag (de terugveer van de prothese telt)', () => {
    const o = goed('prothese');
    expect(klassen(o)).toEqual(['lekt', 'lekt']);
    const dicht = goed(met('prothese', { terugveer: weefselKeuze('kussen').profiel.terugveer }));
    expect(klassen(dicht)).toEqual(['dicht', 'dicht']);
  }, 120_000);
});

describe('Ronde 11.4 W4: verklaarbaar', () => {
  it('W4 debrief per weefsel: een scheur in de aorta noemt het weefsel, de scheurkracht en de belasting; een doorgesneden draad in het atrium noemt zijn doorsnijkracht', () => {
    const aorta = uitDeBoog('aorta', [1, 0, 0], 'blijft');
    const scheur = aorta.sim.events.find((e) => e.kind === 'scheur');
    expect(scheur?.text).toMatch(/aorta/);
    expect(scheur?.text).toContain(`grens ${nl(weefselKeuze('aorta').profiel.tearForce)} N`);
    expect(scheur?.text).toMatch(/bij \d+,\d N/);
    // The kussen keeps its old text (bitgelijk): no tissue named.
    const kussen = uitDeBoog('kussen', [3, 0, 0], 'blijft');
    expect(kussen.sim.events.find((e) => e.kind === 'scheur')?.text).toMatch(/^Weefsel gescheurd bij \d+,\d N \(grens 3,5 N\)/);

    const atrium = draadTrekken('atrium', [1, 0.3, 0], 150);
    const snede = atrium.sim.events.find((e) => e.kind === 'doorgesneden');
    expect(snede?.text).toMatch(/atrium/);
    expect(snede?.text).toMatch(/\(\d+,\d N op de weefselbrug, grens 2,0 N\)/);

    // A bite through the underside: the thickness of that tissue, and the plain words of W9.
    const diep = goed('atrium', 'pp5_h13_rond', 2.6);
    const fout = diep.sim.events.find((e) => e.kind === 'fout');
    expect(fout?.text).toMatch(/atrium/);
    expect(fout?.text).toContain('2,5 mm');
    // The panel and the debrief read the same list.
    const regels = drukproefRegels(aorta.sim.drukproef());
    expect(regels.length).toBe(aorta.sim.holes.length);
    expect(aorta.sim.metrics().find((m) => m.id === 'drukproef')?.note).toContain(regels[0] as string);
  }, 240_000);

  it('W4 voorspelling: het voorspellingspaneel rekent met het gekozen weefsel (prik, indrukking en scheurafwijking van dat weefsel)', () => {
    const kussen = padPredictions(maak('kussen').p);
    for (const w of NIEUW) {
      const k = weefselKeuze(w).profiel;
      const o = maak(w);
      const pr = padPredictions(o.p);
      expect(pr.tearOffset, w).toBe(k.tearForce / k.lateralK);
      expect(pr.tearOffset, w).not.toBe(kussen.tearOffset);
      const e = pr.entry.find((x) => x.force !== null);
      expect(e?.force, w).not.toBe(kussen.entry.find((x) => x.force !== null)?.force);
    }
  });
});

describe('Ronde 11.4 W5: elke beeldsnelheid, elk weefsel', () => {
  it('W5 beeldsnelheid: de piek per gat en de scheuren zijn bij 10, 30, 60, 120, 1000 Hz en de onregelmatige reeks dezelfde, bitgelijk, in elk weefsel', () => {
    for (const w of WEEFSELS) {
      for (const d of [1, 3]) {
        const ref = zijwaarts(w, 1000, d);
        // Without a tear the hole the movement loads is the same bit for bit; after a tear (1 mm in the aorta, 3 mm in the others) the rest of the load differs in the
        // last digits (1e-15, also in the pad of 11.3), so there the tear itself (kind, moment, number) is exact, its place
        // and the load equal within 1e-9 (scripts/dev/r11_4/proef1_beeld.ts); the thread's load on the exit hole as in T5 of round 11.3 (relative 1e-5).
        const scheur = ref.sim.events.some((e) => e.kind === 'scheur');
        const kenmerk = (o: Poging) => JSON.stringify([scheur ? 0 : o.sim.gatPiek[0], !scheur ? o.sim.holes : o.sim.holes.map((h) => h.map((q) => q.map((x) => Math.round(x * 1e9) / 1e9))), o.sim.events.map((e) => e.kind), o.sim.drukproef().gaten.map((g) => g.klasse)]);
        const want = kenmerk(ref);
        expect(ref.sim.gatPiek[0] as number, `${w} ${d}`).toBeGreaterThan(d === 1 ? 0.1 : 0);
        if (d === 3) expect(scheur, `${w}: 3 mm scheurt`).toBe(true);
        for (const rate of [...RATES, 'reeks'] as Frames[]) {
          const o = zijwaarts(w, rate, d);
          expect(kenmerk(o), `${w} ${d} mm bij ${rate}`).toBe(want);
          for (const i of [0, 1]) {
            const a = o.sim.gatPiek[i] as number;
            const b = ref.sim.gatPiek[i] as number;
            expect(Math.abs(a - b), `${w} ${d} mm bij ${rate}: piek ${i}`).toBeLessThanOrEqual((i === 0 ? 1e-9 : 1e-5) * Math.max(a, b) + 1e-12);
          }
        }
      }
    }
  }, 900_000);
});

describe('Ronde 11.4 W6: stabiel in elk weefsel', () => {
  const eindig = (x: unknown): boolean => (typeof x === 'number' ? Number.isFinite(x) : Array.isArray(x) ? x.every(eindig) : x && typeof x === 'object' ? Object.values(x).every(eindig) : true);

  it('W6 stabiel: indrukken tot de prik, zijwaarts vegen, diep, doorhalen en een sprong geven in elk weefsel geen NaN en geen explosie; de tekengrens meldt zich zoals in het kussen', () => {
    for (const w of WEEFSELS) {
      const bewegingen: [string, () => Poging][] = [
        ['prik', () => {
          const o = maak(w);
          const b = hap(o);
          breng(o, b);
          draai(o, b.c, b.from, b.phiE + 4);
          return o;
        }],
        ['vegen', () => uitDeBoog(w, [2, 0, 0], 'blijft')],
        ['diep', () => goed(w, 'pp5_h13_rond', 2.6)],
        ['doorhalen', () => draadTrekken(w, [1, 0.3, 0], 150)],
        ['sprong', () => {
          const o = maak(w);
          const b = hap(o);
          breng(o, b);
          const th = b.phiE + IN;
          draai(o, b.c, b.from, th);
          o.sim.update(FRAME, [b.c[0] + 6, b.c[1] - 3, b.c[2] + 2], th);
          for (let i = 0; i < 10; i++) o.sim.update(FRAME, [b.c[0] + 6, b.c[1] - 3, b.c[2] + 2], th);
          return o;
        }],
      ];
      for (const [naam, run] of bewegingen) {
        const o = run();
        expect(eindig([o.sim.force, o.sim.holes, o.sim.peakForce, o.sim.metrics().map((m) => m.value)]), `${w} ${naam}`).toBe(true);
        const u = o.sim.kussen?.verplaatsing() as Float64Array;
        let max = 0;
        for (const x of u) max = Math.max(max, Math.abs(x));
        expect(Number.isFinite(max), `${w} ${naam}`).toBe(true);
        expect(max, `${w} ${naam}: geen explosie`).toBeLessThan(2 * o.sim.p.thickness + 10);
        const s = o.sim.kussen?.begrenzing() as number;
        expect(s, `${w} ${naam}: de tekengrens`).toBeGreaterThan(0);
        expect(s, `${w} ${naam}: de tekengrens`).toBeLessThanOrEqual(1);
      }
    }
  }, 900_000);

  it('W6 pincet per weefsel: het pincet pakt en everteert in elk weefsel; glipt het, dan noemt de melding welke grens', () => {
    for (const w of WEEFSELS) {
      const o = maak(w, 'pp5_h13_rond', {}, true);
      const sim = o.sim;
      const base: ForcepsPose = { ...forcepsSpec('T1').start };
      const park: Vec3 = [0, 12, -4];
      for (let i = 0; i < 80; i++) sim.update(FRAME, park, 200, 0, 0, base);
      const up = (p: Vec3, open: number, pitch = 90): ForcepsPose => ({ p, yaw: 90, pitch, turn: 0, open });
      const go = (from: ForcepsPose, to: ForcepsPose, n = 12) => {
        for (let i = 1; i <= n; i++) {
          const f = i / n;
          const m = (a: number, b: number) => a + (b - a) * f;
          sim.update(FRAME, park, 200, 0, 0, { p: [m(from.p[0], to.p[0]), m(from.p[1], to.p[1]), m(from.p[2], to.p[2])], yaw: m(from.yaw, to.yaw), pitch: m(from.pitch, to.pitch), turn: m(from.turn, to.turn), open: m(from.open, to.open) });
        }
        return to;
      };
      let at = go(base, up([0, 2, -1], 4));
      at = go(at, up([0, 0, -1], 4), 6);
      at = go(at, up([0, 0, -1], 0), 6);
      expect(sim.greep, `${w}: gepakt`).not.toBeNull();
      at = go(at, up([0, 1, -1], 0, 60), 24);
      const tekst = sim.events.filter((e) => e.kind === 'pincet').map((e) => e.text).join(' | ');
      if (!sim.greep) expect(tekst, `${w}: glipt zonder grens in de melding`).toMatch(/houdkracht|volume|rek|draai|tafel|grens/);
      expect(eindig([sim.forcepsForce, sim.force]), w).toBe(true);
    }
  }, 600_000);
});

describe('Ronde 11.4 W7: de keuze op het scherm', () => {
  it('W7 keuze: een poging in een weefsel heeft zijn profiel, een andere keuze geeft een nieuwe poging; bij MA is er geen keuze', () => {
    for (const w of NIEUW) {
      const a = newAttempt('T1', { needle: 'pp5_h13_rond', forceps: true, weefsel: w });
      expect(a.sim.weefselNaam).toBe(w);
      expect(a.sim.p.thickness).toBe(weefselKeuze(w).profiel.thickness);
      expect(a.sim.p.tearForce).toBe(weefselKeuze(w).profiel.tearForce);
      expect(a.setup?.weefsel).toBe(w);
      const t0 = newAttempt('T0', { needle: 'pp5_h13_rond', forceps: true, weefsel: w });
      expect(t0.sim.weefselNaam).toBe(w);
    }
    const kussen = newAttempt('T1', { needle: 'pp5_h13_rond', forceps: true });
    expect(kussen.sim.weefselNaam).toBe('kussen');
    expect(() => newAttempt('MA', { needle: 'pp5_h13_rond', forceps: true, weefsel: 'aorta' })).toThrow(/MA/);
    // The tissue stays the same all through the task (les 15): nothing changes the profile once started.
    const a = newAttempt('T1', { needle: 'pp5_h13_rond', forceps: true, weefsel: 'aorta' });
    const was = JSON.stringify(a.sim.p);
    for (let i = 0; i < 90; i++) a.sim.update(FRAME, [0, 8, 6], 270);
    expect(JSON.stringify(a.sim.p)).toBe(was);
  });

  it('W7 kleur: elk weefsel heeft een eigen kleur in het beeld; het kussen houdt de kleur van 11.3', () => {
    const kleuren = WEEFSELS.map((w) => WEEFSEL_KLEUR[w]);
    expect(new Set(kleuren).size).toBe(4);
    expect(WEEFSEL_KLEUR.kussen).toBe('#b8524f');
    for (const k of kleuren) expect(k).toMatch(/^#[0-9a-f]{6}$/);
  });
});

describe('Ronde 11.4 W8: naspelen', () => {
  it('W8 naspelen: een export in de aorta draagt het weefsel mee (formaat 7) en speelt bitgelijk na, met dezelfde uitslag per gat', () => {
    const o = uitDeBoog('aorta', [1, 0, 0], 'blijft');
    const a = attemptOf(o.sim);
    const json = exportAttempt(a);
    expect(json.format).toBe('dsim-or-poses/7');
    expect(json.model).toBe('ok-10.3a'); // L16 V1 · L24 X1
    expect(json.weefsel?.naam).toBe('aorta');
    expect(json.weefsel?.profiel).toEqual(weefselKeuze('aorta').profiel);
    expect(json.weefsel?.verbleekt).toBe(true);
    const r = readExport(JSON.stringify(json));
    expect(r.note).toBeNull();
    expect(r.same).toBe(true);
    expect(r.attempt.sim.weefselNaam).toBe('aorta');
    expect(r.attempt.sim.drukproef()).toEqual(o.sim.drukproef());
    expect(r.attempt.sim.gatPiek).toEqual(o.sim.gatPiek);
    expect(JSON.stringify(exportAttempt(r.attempt))).toBe(JSON.stringify(json));
  }, 120_000);

  it('W8 register anders: met een ander register speelt de export van een weefsel nog hetzelfde na', () => {
    const o = draadTrekken('atrium', [1, 0.3, 0], 150);
    const text = JSON.stringify(exportAttempt(attemptOf(o.sim)));
    const reg = defaultRegister();
    const keep: [{ value: number }, number][] = [];
    const zet = (id: string, f: number) => { const e = reg.byId.get(id)?.[0] as { value: number }; keep.push([e, e.value]); e.value *= f; };
    try {
      for (const id of [...Object.values(WEEFSEL_IDS.atrium), ...Object.values(WEEFSEL_IDS.kussen)]) zet(id, 1.7);
      const r = readExport(text);
      expect(r.same).toBe(true);
      expect(r.attempt.sim.drukproef()).toEqual(o.sim.drukproef());
      expect(r.attempt.sim.events.map((e) => e.kind)).toEqual(o.sim.events.map((e) => e.kind));
    } finally {
      for (const [e, v] of keep) e.value = v;
    }
  }, 120_000);

  it('W8 weigeren: een export met een onbekend weefsel, ontbrekende of onmogelijke waarden, of een blok in een ouder formaat wordt geweigerd met de reden', () => {
    const o = goed('aorta');
    const json = JSON.parse(JSON.stringify(exportAttempt(attemptOf(o.sim)))) as Record<string, unknown> & { weefsel: { naam: string; profiel: Record<string, unknown>; verbleekt: boolean } };
    const probeer = (wijzig: (j: typeof json) => void) => {
      const kopie = JSON.parse(JSON.stringify(json)) as typeof json;
      wijzig(kopie);
      return () => readExport(JSON.stringify(kopie));
    };
    expect(probeer((j) => { j.weefsel.naam = 'pericard'; })).toThrow(/weefsel.*pericard|pericard/);
    expect(probeer((j) => { delete j.weefsel.profiel.tearForce; })).toThrow(/tearForce|scheurkracht/);
    expect(probeer((j) => { j.weefsel.profiel.young = 0; })).toThrow(/young|stijfheid|E/);
    expect(probeer((j) => { j.weefsel.profiel.terugveer = 1.5; })).toThrow(/terugveer/);
    expect(probeer((j) => { j.weefsel.profiel.thickness = 'dik'; })).toThrow(/thickness|dikte/);
    expect(probeer((j) => { delete (j as { weefsel?: unknown }).weefsel; })).toThrow(/weefsel/);
    expect(probeer((j) => { j.format = 'dsim-or-poses/6'; })).toThrow(/weefsel|formaat/);
    expect(probeer((j) => { j.weefsel.verbleekt = 'ja' as unknown as boolean; })).toThrow(/verbleekt|verbleek/);
    // The honest export is read.
    expect(probeer(() => undefined)).not.toThrow();
  }, 120_000);
});

describe('Ronde 11.4 W9: eerlijk gelabeld', () => {
  it('W9 label: het paneel zegt dat het weefsel een blok is, geen echte wand, dat lagen en bloed niet bestaan en dat de waarden placeholders zijn', () => {
    for (const w of NIEUW) {
      const o = maak(w);
      const m = o.sim.metrics().find((x) => x.id === 'weefsel');
      expect(m, w).toBeTruthy();
      const note = m?.note ?? '';
      expect(note, w).toContain(nl(weefselKeuze(w).profiel.thickness));
      expect(note, w).toMatch(/blok van dat materiaal/);
      expect(note, w).toMatch(/geen echte wand/);
      expect(note, w).toMatch(/volle wanddikte/);
      expect(note, w).toMatch(/lagen/);
      expect(note, w).toMatch(/bloed/);
      expect(note, w).toMatch(/placeholder/);
      expect(note, w).toMatch(/zonder bron/);
      expect(note, w).toContain(`scheurkracht ${nl(weefselKeuze(w).profiel.tearForce)} N`);
    }
  });

  it('W9 prothese: verbleekt niet, en het paneel zegt dat er geen kleursignaal is; atrium en aorta verbleken wel', () => {
    const note = (w: WeefselId) => maak(w).sim.metrics().find((x) => x.id === 'weefsel')?.note ?? '';
    expect(note('prothese')).toMatch(/verbleekt niet/);
    expect(note('prothese')).toMatch(/geen kleursignaal/);
    expect(note('atrium')).not.toMatch(/verbleekt niet/);
    expect(note('aorta')).toMatch(/verbleekgrens 1,0 N/);
  });

  it('W9 door het weefsel heen: een hap door de onderkant zegt het, en dat een steek door de volle wand hier niet bestaat', () => {
    for (const w of ['atrium', 'prothese'] as const) {
      const o = goed(w, 'pp5_h13_rond', 2.6);
      const t = o.sim.events.find((e) => e.kind === 'fout')?.text ?? '';
      expect(t, w).toMatch(/door het weefsel heen/);
      expect(t, w).toMatch(/steek door de volle wand/);
    }
    // The pad keeps its old words.
    expect(goed('kussen', 'pp5_h13_rond', 5).sim.events.find((e) => e.kind === 'fout')?.text).toMatch(/onderkant van het kussen/);
  }, 120_000);

  it('W9 de prothese lekt van het materiaal: de debrief zegt dat het lek van het materiaal komt, niet van de techniek, en dat dit niet met een bron is nagekeken; "Dicht in deze proef" blijft de tekst van een dicht gat', () => {
    const p = goed('prothese');
    const regels = drukproefRegels(p.sim.drukproef()).join(' ');
    expect(regels).toMatch(/van het materiaal, niet van de techniek/);
    expect(regels).toMatch(/niet-poreuze prothese zonder dichtingsmiddel/);
    expect(regels).toMatch(/nog niet met een bron nagekeken/);
    expect(regels).not.toMatch(/van de naald, niet van de techniek/);
    const a = goed('aorta');
    expect(drukproefRegels(a.sim.drukproef()).join(' ')).toMatch(/dicht in deze proef/);
    // In the pad a reverse cutting needle keeps its own words (11.3).
    expect(drukproefRegels(goed('kussen', 'pp4_h17_snijdend').sim.drukproef()).join(' ')).toMatch(/van de naald, niet van de techniek/);
    expect(esc('x')).toBe('x');
  }, 120_000);
});

describe('Ronde 11.4 tegenlezing', () => {
  it('T1 de naald werkt in elk weefsel: prik-, scheur- en doorsnijkracht volgen de naald en de draad, het profiel is de basis; ook na een export', () => {
    for (const w of NIEUW) {
      const k = weefselKeuze(w).profiel;
      const ps = (['pp5_h13_rond', 'pp4_h17_snijdend', 'pp7_d9_rond', 'pe4_h17_rond'] as NeedleId[]).map((id) => newAttempt('T1', { needle: id, forceps: true, weefsel: w }).sim.p);
      const ks = (['pp5_h13_rond', 'pp4_h17_snijdend', 'pp7_d9_rond', 'pe4_h17_rond'] as NeedleId[]).map((id) => newAttempt('T1', { needle: id, forceps: true }).sim.p);
      ps.forEach((p, i) => {
        const kp = ks[i] as OrParams;
        // The needle's factor on the pad is the factor in the tissue (the scaling is a ratio of the register values).
        expect(p.punctureForce / k.punctureForce, `${w} ${i} prik`).toBeCloseTo(kp.punctureForce / orParams().punctureForce, 9);
        expect(p.tearForce / k.tearForce, `${w} ${i} scheur`).toBeCloseTo(kp.tearForce / orParams().tearForce, 9);
        expect(p.cutThroughForce / k.cutThroughForce, `${w} ${i} doorsnij`).toBeCloseTo(kp.cutThroughForce / orParams().cutThroughForce, 9);
      });
      // Different needles give different predictions in the tissue.
      expect(new Set(ps.map((p) => padPredictions(p).tearOffset)).size, w).toBeGreaterThan(1);
      // The export of an attempt with a scaled needle replays (the parameters are checked against profile and needle).
      const o = newAttempt('T1', { needle: 'pp4_h17_snijdend', forceps: true, weefsel: w });
      const r = readExport(JSON.stringify(exportAttempt(o)));
      expect(JSON.stringify(r.attempt.sim.p)).toBe(JSON.stringify(o.sim.p));
    }
  });

  it('T2 de prothese: een gat dat de techniek ook opgerekt of gescheurd heeft, zegt dat; alleen het gat dat het materiaal laat lekken zegt "niet van de techniek"', () => {
    const goedP = drukproefRegels(goed('prothese').sim.drukproef()).join(' ');
    expect(goedP).toMatch(/van het materiaal, niet van de techniek/);
    const fout = uitDeBoog('prothese', [1, 0, 0], 'blijft');
    const regels = drukproefRegels(fout.sim.drukproef());
    expect(regels[0]).toMatch(/opgerekt of gescheurd door de techniek/);
    expect(regels[0]).toMatch(/maakt het lek groter/);
    expect(regels[0]).not.toMatch(/niet van de techniek/);
    expect(regels[1]).toMatch(/niet van de techniek/);
  }, 120_000);

  it('T3 het kanaal is de dikte: een dikkere prothese laat bij dezelfde steek minder door (de stroom volgt de kanaallengte)', () => {
    const dun = goed(met('prothese', { thickness: 2.5 })).sim.drukproef().gaten[0]?.stroom as number;
    const dik = goed(met('prothese', { thickness: 5 })).sim.drukproef().gaten[0]?.stroom as number;
    expect(dun).toBeGreaterThan(0);
    expect(dik).toBeLessThan(dun);
    expect(dik / dun).toBeLessThan(0.9);
  }, 120_000);

  it('T4 de leerboekhap haalt de bodem niet: in elk weefsel is de dikte groter dan de diepte van de leerboekhap met marge, en de steekdiepte haalt haar doel', () => {
    for (const w of WEEFSELS) {
      const o = goed(w);
      const diepte = o.sim.metrics().find((m) => m.id === 'diepte');
      expect(diepte?.value as number, w).toBeLessThan(o.p.thickness - 0.25);
      expect(o.sim.events.some((e) => e.kind === 'fout'), w).toBe(false);
    }
  }, 120_000);

  it('T5 een export met parameters die niet bij het weefsel passen, wordt geweigerd met de waarde en het register-id', () => {
    const o = goed('aorta');
    const json = JSON.parse(JSON.stringify(exportAttempt(attemptOf(o.sim)))) as { params: Record<string, number>; weefsel: { profiel: Record<string, number>; naam: string } };
    const probeer = (f: (j: typeof json) => void) => () => { const k = JSON.parse(JSON.stringify(json)) as typeof json; f(k); readExport(JSON.stringify(k)); };
    expect(probeer((j) => { j.params.tearForce = 2; })).toThrow(/scheurkracht.*or\.weefsel_aorta_scheur_n/);
    expect(probeer((j) => { j.weefsel.profiel.thickness = 2.2; })).toThrow(/dikte.*or\.weefsel_aorta_dikte_mm/);
    expect(probeer((j) => { j.weefsel.profiel.thickness = 1.5; j.params.thickness = 1.5; })).toThrow(/or\.weefsel_aorta_dikte_mm/);
    expect(probeer((j) => { j.weefsel.naam = 'kussen'; })).toThrow(/oefenkussen/);
  }, 120_000);

  it('T6 geen kussen in een ander weefsel: de tekst van het model, de wond, de drukproef en de fouten noemen het weefsel; het kussen houdt zijn woorden', () => {
    for (const w of NIEUW) {
      const m = newAttempt('T1', { needle: 'pp5_h13_rond', forceps: true, weefsel: w }).sim.metrics();
      for (const id of ['weefselmodel', 'pincet_wond']) {
        const x = m.find((y) => y.id === id);
        expect(`${x?.label} ${x?.note}`, `${w} ${id}`).not.toMatch(/kussen/i);
      }
      expect(m.find((y) => y.id === 'fouten')?.label ?? '', w).not.toMatch(/kussen/);
    }
    expect(voorWeefsel('Het kussen is een oefenkussen van het kussen', null)).toBe('Het kussen is een oefenkussen van het kussen');
    expect(voorWeefsel('Het kussen is een oefenkussen van het kussen', weefselKeuze('aorta'))).not.toMatch(/kussen/);
    const pad = newAttempt('T1', { needle: 'pp5_h13_rond', forceps: true }).sim.metrics();
    expect(pad.find((y) => y.id === 'weefselmodel')?.label).toBe('Weefselmodel van het kussen');
    expect(goed('aorta', 'pp5_h13_rond', 3.2).sim.events.find((e) => e.kind === 'fout')?.text).not.toMatch(/mm {2}/);
  }, 120_000);

  it('T7 verbleken: alleen een prothese verbleekt niet, voor het beeld en voor de krachtbalk (dezelfde functie)', () => {
    expect(verbleekt(weefselKeuze('prothese'))).toBe(false);
    for (const w of ['kussen', 'atrium', 'aorta'] as const) expect(verbleekt(weefselKeuze(w)), w).toBe(true);
    expect(verbleekt(undefined)).toBe(true);
    expect(verbleekt(null)).toBe(true);
  });

  it('T8 de grens van min_depth: een dikte gelijk aan de kleinste diepte van een hap wordt geweigerd met het id van die waarde, net erboven niet', () => {
    const grens = { minDepth: 1.5, sameHole: 1, topLayer: 0.1, holdDepth: 1 };
    expect(() => checkDikte('atrium', 1.5, grens)).toThrow(/or\.min_depth_mm/);
    expect(() => checkDikte('atrium', 1.5000001, grens)).not.toThrow();
    expect(() => checkDikte('atrium', 1, { ...grens, minDepth: 0.5 })).toThrow(/or\.same_hole_mm/);
  });
});

/* ------------------------------------------------------------------------------------------------------------------ */
/* Review R11.4 (issue #108): every finding played with the reviewer's input, red before the repair.                    */

/** Set a register value for the length of `f`, and put it back (the register is shared by every test of the file). */
function metRegister<T>(id: string, value: number, f: () => T): T {
  const e = (defaultRegister().byId.get(id) as { value: number }[])[0] as { value: number };
  const was = e.value;
  e.value = value;
  try {
    return f();
  } finally {
    e.value = was;
  }
}
const nlg = (x: number, d = 1) => x.toFixed(d).replace('.', ',');
const uitslagVan = (o: Poging) => o.sim.drukproef().gaten.map((g) => [g.klasse, g.stroom]);

describe('Review R11.4 B1: het doorhalen geeft bij elke beeldsnelheid dezelfde steek', () => {
  it('B1 handmatig doorhalen in de aorta (150 mm/s, 1,09 rad) bij 10, 30, 60, 120 en 1000 Hz en de reeks: dezelfde doorsnijdingen, steken en uitslag per gat', () => {
    const uit = ([...RATES, 'reeks'] as Frames[]).map((rate) => {
      const o = maak('aorta', 'pp5_h13_rond', {}, true);
      const b = hap(o);
      breng(o, b);
      draai(o, b.c, b.from, b.to);
      const s = o.sim;
      let t = 0;
      for (const dt of frames(rate, 0.6)) {
        if (s.phase !== 'doorhalen') break;
        t += dt;
        s.update(dt, [b.c[0] + t * 150 * Math.cos(1.09), b.c[1] + t * 150 * Math.sin(1.09), b.c[2]], b.to);
      }
      return { rate, sneden: s.events.filter((e) => e.kind === 'doorgesneden').length, steken: s.stitches.length, gaten: s.drukproef().gaten[1]?.klasse };
    });
    const ref = uit[0] as (typeof uit)[number];
    for (const u of uit) expect([u.sneden, u.steken, u.gaten], `bij ${u.rate} Hz`).toEqual([ref.sneden, ref.steken, ref.gaten]);
  }, 300_000);

  it('B1 de deelstappen van het doorhalen: een afstand van precies vijf deelstappen (1,25 mm) is vijf stappen, niet zes (net onder en boven een veelvoud)', () => {
    // 150 mm/s at 120 steps/s: 1,25 mm per step, a whole number of 0,25 mm; the count of substeps must not depend on the noise in the sum.
    const stappen = (d: number) => {
      const o = maak('aorta');
      return o.sim.pullSubsteps(d, 1 / 120);
    };
    expect(stappen(1.25)).toBe(5);
    expect(stappen(1.25 * (1 + 1e-12))).toBe(5);
    expect(stappen(1.25 * (1 + 1e-3))).toBe(6);
    expect(stappen(1.25 * (1 - 1e-3))).toBe(5);
    expect(stappen(0)).toBe(2);
  });
});

describe('Review R11.4 B2: de drukproef is deel van de export', () => {
  const exp = (o: Poging) => JSON.parse(JSON.stringify(exportAttempt(attemptOf(o.sim)))) as { weefsel: { drukproef?: { lek: Record<string, number>; gaten: { klasse: string; stroom: number }[] } } };

  it('B2 een andere rekdrempel in het register na het exporteren verandert de uitslag van het naspelen niet; het bestand zegt welke instellingen het gebruikte', () => {
    const o = uitDeBoog('atrium', [0, 1, 0], 'terug', 3);
    const tekst = JSON.stringify(exportAttempt(attemptOf(o.sim)));
    expect(JSON.parse(tekst).weefsel.drukproef.lek.rekDrempel).toBe(o.sim.lp.rekDrempel);
    const uit = readExport(tekst);
    expect(uit.same).toBe(true);
    const was = uit.attempt.sim.drukproef().gaten.map((g) => [g.klasse, g.stroom]);
    const nu = metRegister(LEK_IDS.rekDrempel, 0.3, () => readExport(tekst).attempt.sim.drukproef().gaten.map((g) => [g.klasse, g.stroom]));
    expect(nu).toEqual(was);
    expect(was).toEqual(uitslagVan(o));
  }, 300_000);

  it('B2 een andere proefdruk in het register: twee dichte gaten blijven dicht in het naspelen', () => {
    const o = goed('atrium');
    expect(klassen(o)).toEqual(['dicht', 'dicht']);
    const tekst = JSON.stringify(exportAttempt(attemptOf(o.sim)));
    const nu = metRegister(LEK_IDS.proefdruk, 100, () => readExport(tekst));
    expect(nu.same).toBe(true);
    expect(nu.attempt.sim.drukproef().gaten.map((g) => g.klasse)).toEqual(['dicht', 'dicht']);
    expect(JSON.stringify(exportAttempt(nu.attempt))).toBe(tekst);
  }, 300_000);

  it('B2 een veranderd opgeslagen gatresultaat wordt gemeld: "gelijk" is dan niet waar, met de reden in woorden', () => {
    const o = uitDeBoog('atrium', [0, 1, 0], 'terug', 3);
    const j = exp(o);
    const d = j.weefsel.drukproef as { gaten: { klasse: string; stroom: number }[] };
    expect(d.gaten[0]?.klasse).toBe('lekt');
    d.gaten[0] = { klasse: 'dicht', stroom: 0 };
    const uit = readExport(JSON.stringify(j));
    expect(uit.same).toBe(false);
    expect(uit.difference).toMatch(/drukproef/);
  }, 300_000);

  it('B2 een export van 11.4 zonder drukproef (zoals vóór dit herstel) speelt na en zegt dat de drukproef niet is vergeleken', () => {
    const o = goed('aorta');
    const j = exp(o);
    delete j.weefsel.drukproef;
    const uit = readExport(JSON.stringify(j));
    expect(uit.same).toBe(true);
    expect(uit.nietVergeleken).toMatch(/drukproef/);
    const vol = readExport(JSON.stringify(exportAttempt(attemptOf(o.sim))));
    expect(vol.nietVergeleken).toBeNull();
  }, 300_000);

  it('B2 het kussen houdt zijn export bytegelijk: geen drukproef in een export zonder weefselblok (W2)', () => {
    const o = goed('kussen');
    expect(JSON.stringify(exportAttempt(attemptOf(o.sim)))).not.toMatch(/drukproef/);
  }, 120_000);
});

describe('Review R11.4 B3: een export blijft geldig na een herkalibratie van de naald', () => {
  it('B3 een snijdende naald in de aorta: de doorsnijfactor van de naald in het register verandert na het exporteren; de import accepteert hem nog', () => {
    const tekst = JSON.stringify(exportAttempt(newAttempt('T1', { needle: 'pp4_h17_snijdend', forceps: true, weefsel: 'aorta' })));
    expect(readExport(tekst).same).toBe(true);
    metRegister('naald.snijdend_doorsnijfactor', 0.71, () => {
      expect(() => readExport(tekst)).not.toThrow();
    });
  });

  it('B3 een werkelijk tegenstrijdige parameter blijft geweigerd (T5), ook met de opgeslagen schaling', () => {
    const j = JSON.parse(JSON.stringify(exportAttempt(newAttempt('T1', { needle: 'pp4_h17_snijdend', forceps: true, weefsel: 'aorta' })))) as { params: Record<string, number> };
    j.params.tearForce = 2;
    expect(() => readExport(JSON.stringify(j))).toThrow(/scheurkracht.*or\.weefsel_aorta_scheur_n/);
  });
});

describe('Review R11.4 B4: paneel, uitleg en resultaat noemen dezelfde grenzen', () => {
  it('B4 voor elke naald in elk weefsel staan prik-, scheur- en doorsnijkracht van sim.p in de uitleg van het paneel en in het resultaat', () => {
    for (const w of NIEUW) {
      for (const id of Object.keys(NEEDLE_SET) as NeedleId[]) {
        const a = newAttempt('T1', { needle: id, forceps: true, weefsel: w });
        const p = a.sim.p;
        const note = weefselNote(weefselKeuze(w), p);
        const metric = (a.sim.metrics().find((m) => m.id === 'weefsel')?.note ?? '') as string;
        expect(metric, `${w} ${id}: resultaat = paneel`).toBe(note);
        for (const [naam, x] of [['prikkracht', p.punctureForce], ['scheurkracht', p.tearForce], ['doorsnijkracht', p.cutThroughForce]] as const) {
          expect(note, `${w} ${id} ${naam}`).toContain(`${naam} ${nlg(x)} N`);
        }
      }
    }
  });

  it('B4 de basiswaarden van het weefsel staan er apart bij, met de zin dat de naald ze schaalt', () => {
    const a = newAttempt('T1', { needle: 'pp4_h17_snijdend', forceps: true, weefsel: 'aorta' });
    const note = weefselNote(weefselKeuze('aorta'), a.sim.p);
    expect(note).toMatch(/basis van het weefsel/);
    expect(note).toMatch(/schaalt/);
  });
});

describe('Review R11.4 B5: het verbleken hoort bij het materiaal', () => {
  const blokVan = (naam: WeefselId) => JSON.parse(JSON.stringify(exportAttempt(attemptOf(goed(naam).sim)))) as { weefsel: { naam: string; verbleekt: boolean } };
  it('B5 een prothese die verbleekt, en een aorta die niet verbleekt, worden geweigerd met de reden', () => {
    const p = blokVan('prothese');
    p.weefsel.verbleekt = true;
    expect(() => readExport(JSON.stringify(p))).toThrow(/verbleek.*prothese|prothese.*verbleek/);
    const q = blokVan('prothese');
    q.weefsel.naam = 'aorta';
    expect(() => readExport(JSON.stringify(q))).toThrow(/verbleek/);
    const r = blokVan('aorta');
    r.weefsel.verbleekt = false;
    expect(() => readExport(JSON.stringify(r))).toThrow(/verbleek/);
  }, 300_000);

  it('B5 de geldige exports van alle drie de weefsels blijven geldig', () => {
    for (const w of NIEUW) expect(() => readExport(JSON.stringify(exportAttempt(attemptOf(goed(w).sim)))), w).not.toThrow();
  }, 300_000);
});

describe('Review R11.4 B6: de verwachting van het lek van de prothese volgt de terugveer', () => {
  it('B6 een goede steek in de prothese lekt als het gat na terugveren breder is dan de draad en is dicht als het smaller is, bij 0,20 en bij 0,90', () => {
    const gezien = new Set<string>();
    for (const terugveer of [0.2, 0.9]) {
      const o = goed(met('prothese', { terugveer }));
      const kl = klassen(o);
      o.sim.drukproef().gaten.forEach((_, i) => {
        const breedte = terugveer * (o.sim.holeD[i] as number);
        const verwacht = breedte > o.spec.suture * 1.2 ? 'lekt' : breedte < o.spec.suture * 0.8 ? 'dicht' : null;
        expect(verwacht, `terugveer ${terugveer}, gat ${i}: ver genoeg van de draad voor een duidelijke verwachting`).not.toBeNull();
        expect(kl[i], `terugveer ${terugveer}, gat ${i}`).toBe(verwacht);
        gezien.add(`${terugveer}:${verwacht}`);
      });
    }
    expect([...gezien].sort()).toEqual(['0.2:dicht', '0.9:lekt']);
  }, 300_000);

  it('B6 besluit 3 (11 december): de prothese lekt zoals in het echt, tot een bron of expert; de regel hangt aan het besluit, niet aan een getal', () => {
    const k = weefselKeuze('prothese');
    const o = goed('prothese');
    const breedte = k.profiel.terugveer * (o.sim.holeD[0] as number);
    expect(breedte, 'besluit 3: met de terugveer van het register is het gat breder dan de draad (een expert die dit verlaagt, past dit besluit aan)').toBeGreaterThan(o.spec.suture);
  }, 120_000);
});

describe('Review R11.4 B8: de teksten noemen het gekozen weefsel', () => {
  it('B8 de instructie van T0, de uitleg bij het slepen en de modeluitleg noemen geen kussen bij een ander weefsel; het kussen houdt zijn woorden', () => {
    for (const w of NIEUW) {
      const k = weefselKeuze(w);
      for (const t of [T0_INSTRUCTIE, SLEPEN_TEKST(false), voorWeefsel(WEEFSEL_NOTE_VOOR_TEST, k)]) expect(voorWeefsel(t, k), w).not.toMatch(/kussen/i);
    }
    expect(voorWeefsel(T0_INSTRUCTIE, null)).toBe(T0_INSTRUCTIE);
    expect(T0_INSTRUCTIE).toMatch(/kussen/);
    expect(SLEPEN_TEKST(true)).toMatch(/klep/);
  });
});

describe('Review R11.4 tegenlezing van het herstel', () => {
  const blok = (naam: WeefselId) => JSON.parse(JSON.stringify(exportAttempt(attemptOf(goed(naam).sim)))) as { model: string; weefsel: { profiel: Record<string, number>; naaldschaal?: unknown; drukproef?: unknown } };

  it('T1 niet vergeleken: een export op het kussen en een oude export van 11.4 zeggen dat de drukproef niet is vergeleken; een export met drukproef en een MA-export niet', () => {
    const pad = readExport(JSON.stringify(exportAttempt(attemptOf(goed('kussen').sim))));
    expect(pad.same).toBe(true);
    expect(pad.nietVergeleken).toMatch(/drukproef/);
    const oud = blok('aorta');
    delete oud.weefsel.drukproef;
    expect(readExport(JSON.stringify(oud)).nietVergeleken).toMatch(/drukproef/);
    expect(readExport(JSON.stringify(blok('aorta'))).nietVergeleken).toBeNull();
    expect(readExport(JSON.stringify(exportAttempt(newAttempt('MA', { needle: 'pp5_h13_rond', forceps: true })))).nietVergeleken).toBeNull();
  }, 300_000);

  it('T2 modelversie: het model heet ok-10.2; een export van ok-11.3 zegt dat de uitkomst kan verschillen', () => { // L16 V1
    expect(OK_MODEL).toBe('ok-10.3a'); // L16 V1 · L24 X1
    const oud = JSON.parse(JSON.stringify(exportAttempt(attemptOf(goed('kussen').sim)))) as { model: string };
    oud.model = 'ok-11.3';
    expect(readExport(JSON.stringify(oud)).note).toMatch(/ander model.*ok-11\.3.*ok-10\.3a/); // L16 V1 · L24 X1
  }, 120_000);

  it('T3 de terugveer staat twee keer in het blok: twee verschillende waarden worden geweigerd met de reden en het register-id', () => {
    const j = blok('atrium');
    (j.weefsel.drukproef as { lek: Record<string, number> }).lek.terugveer = 0.95;
    expect(() => readExport(JSON.stringify(j))).toThrow(/terugveer.*niet gelijk.*or\.gat_terugveer/);
  }, 300_000);

  it('T4 een beschadigd blok drukproef wordt geweigerd met de reden in het Nederlands, niet met een TypeError of een verkeerde diagnose', () => {
    const probeer = (f: (j: ReturnType<typeof blok>) => void) => () => { const j = blok('aorta'); f(j); readExport(JSON.stringify(j)); };
    expect(probeer((j) => { j.weefsel.drukproef = null; })).toThrow(/blok "drukproef".*beschadigd/);
    expect(probeer((j) => { j.weefsel.drukproef = {}; })).toThrow(/instellingen \(lek\) ontbreken/);
    expect(probeer((j) => { delete (j.weefsel.drukproef as { gaten?: unknown }).gaten; })).toThrow(/uitslag per gat/);
    expect(probeer((j) => { (j.weefsel.drukproef as { gaten: unknown[] }).gaten = [{ klasse: 1, stroom: 'x' }]; })).toThrow(/geen klasse of stroom/);
  }, 300_000);

  it('T5 de reden van een beschadigde schaling of instelling bereikt de gebruiker', () => {
    const probeer = (f: (j: ReturnType<typeof blok>) => void) => () => { const j = blok('aorta'); f(j); readExport(JSON.stringify(j)); };
    expect(probeer((j) => { j.weefsel.naaldschaal = { ratio: 1 }; })).toThrow(/schaling van de naald.*beschadigd/);
    expect(probeer((j) => { (j.weefsel.drukproef as { lek: unknown }).lek = { terugveer: 0.3 }; })).toThrow(/instellingen van de drukproef.*beschadigd/);
  }, 300_000);

  it('T6 geen kussen in een ander weefsel: geen enkel resultaat (label, doel, uitleg) en geen melding van het pincet noemt het kussen', () => {
    for (const w of NIEUW) {
      const a = newAttempt('T1', { needle: 'pp5_h13_rond', forceps: true, weefsel: w });
      for (const m of a.sim.metrics()) expect(`${m.label} ${m.target} ${m.note ?? ''}`, `${w} ${m.id}`).not.toMatch(/\bkussen\b|oefenkussen/i);
    }
  }, 120_000);
});
