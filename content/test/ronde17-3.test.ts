// Ronde 17.3a: twaalf afleidingen uit het model (docs/rondes/ronde-17.md, A1–A11, A15 en N1–N4 voor 17.3a).
// Schermcriteria A12–A13 staan in apps/web/src/icu/ronde17-3.test.ts, A13–A14 ook in e2e/run.mjs (blok "R17.3").
// De meetfunctie (ecg-meten.ts) kent alleen de twaalf signalen; de controle (ecg-controle.ts) zegt uit de toestand wat
// ze moet laten zien. Drempels zijn testconventies van de meetfunctie, geen klinische normen.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { defaultRegister } from '@dsim/parameters';
import { ENGINE_VERSION, ECG_LEADS, beatPlan, ecg12, ecg12Seed, ecgDirection, ecgLeadVectors, readEcgParams, type EcgState } from '@dsim/physio-engine';
const dot = (a: readonly number[], b: readonly number[]) => a.reduce((s, x, i) => s + x * (b[i] as number), 0);
import { ScenarioRunner, type RunnerAction } from '@dsim/scenario';
import { SCENARIOS, scenarioById } from '@dsim/content';
import { check, caseMoment, caseMoments, MUTATIONS, resolveEcgParams, type Case } from './ecg-controle';
import { measure, removeSpikes } from './ecg-meten';
import { r17Baseline, r17Entry, r17Runs } from './r17-1-runs';
import { runKey, VARIANTS } from './r6bA1-runs';
import { R17_3_VRIJGESTELD } from './r17-3-vrij';
import referentie from './reference/r17-3-referentie.json';

const red = (c: Case) => check(c.input, c.params, measure(ecg12(c.input, c.params, c.seed))).filter((r) => !r.ok);
const rows = (c: Case) => check(c.input, c.params, measure(ecg12(c.input, c.params, c.seed)));
const sc = (id: string) => scenarioById(id)!;
const yieldToWorker = () => new Promise((r) => setTimeout(r, 0));
const adult = () => resolveEcgParams('volwassene');
const infant = () => resolveEcgParams('zuigeling');
const base: EcgState = { rhythm: 'sinus', hr: 80, paced: false, pacing: 'uit', cpr: false, ischemia: false, pacedAtria: false, atrialRate: 80 };

describe('A1–A9: elk moment van elke casus doorstaat de controle', () => {
  it('de momenten: elke casus op t = 0, elke ritmeomslag binnen 1800 s, K6 met DDD en VVI', () => {
    const m = caseMoments();
    expect(m.filter((c) => c.label === 'start').map((c) => c.id).sort()).toEqual(SCENARIOS.map((s) => s.id).sort());
    expect(m.filter((c) => c.label === 'omslag').map((c) => `${c.id}:${c.input.rhythm}`).sort()).toEqual(['K1:pea', 'K6:avb3', 'K7:jet', 'V1:pea', 'V2:pea', 'V3:vf', 'V4:vt', 'V5:af', 'V6:pea', 'V8:vf']);
  });
  it.each(caseMoments().map((c) => [`${c.id} ${c.label}`, c] as const))('%s', (_n, c) => {
    const r = rows(c);
    expect(r.filter((x) => !x.ok).map((x) => `${x.check}: gemeten ${x.measured}, verwacht ${x.expected}`)).toEqual([]);
    // A1: Einthoven always; the other checks only exist for organised rhythms.
    expect(r.find((x) => x.check === 'Einthoven')?.ok).toBe(true);
  });
  it('A1: Einthoven en Goldberger op elk monster (≤ 1e-9 mV), V1–V6 op één vector (≤ 10 %)', () => {
    const c = caseMoment('V1', 'start');
    const e = ecg12(c.input, c.params, c.seed);
    for (let i = 0; i < e.leads.I.length; i++) {
      expect(Math.abs(e.leads.I[i]! + e.leads.III[i]! - e.leads.II[i]!)).toBeLessThanOrEqual(1e-9);
      expect(Math.abs(e.leads.aVR[i]! + e.leads.aVL[i]! + e.leads.aVF[i]!)).toBeLessThanOrEqual(1e-9);
      // Tegenlezing R17.3a (B7): the identity of each augmented lead, not only their sum.
      expect(Math.abs(e.leads.aVR[i]! + (e.leads.I[i]! + e.leads.II[i]!) / 2)).toBeLessThanOrEqual(1e-9);
      expect(Math.abs(e.leads.aVL[i]! - (e.leads.I[i]! - e.leads.II[i]! / 2))).toBeLessThanOrEqual(1e-9);
      expect(Math.abs(e.leads.aVF[i]! - (e.leads.II[i]! - e.leads.I[i]! / 2))).toBeLessThanOrEqual(1e-9);
    }
    expect(measure(e).chestMisfit!).toBeLessThanOrEqual(0.1);
  });
  it('A2: de frequentie uit afleiding II telt mee zodra het QRS daar ≥ 0,25 mV is (en is dan gelijk aan die uit acht afleidingen)', () => {
    const m = measure(ecg12(caseMoment('K1', 'start').input, caseMoment('K1', 'start').params, caseMoment('K1', 'start').seed));
    expect(m.qrsIIMv!).toBeGreaterThanOrEqual(0.25);
    expect(Math.abs(m.rateII! - m.rate!) / m.rate!).toBeLessThanOrEqual(0.02);
  });
  it('A3: AF blijft onregelmatig en goed gemeten met 20 andere zaden', () => {
    const c = caseMoment('V5', 'omslag');
    const fails: string[] = [];
    for (let k = 1; k <= 20; k++) for (const r of check(c.input, c.params, measure(ecg12(c.input, c.params, c.seed + k)))) if (!r.ok) fails.push(`zaad +${k}: ${r.check}`);
    expect(fails).toEqual([]);
  });
  it('A6: frontale as van het netto QRS-oppervlak is de registeras, ook bij een andere registerwaarde (S4: onderwand, as 10°)', () => {
    const p = { ...adult(), qrsAxisDeg: 10, infarctInferior: true };
    const c: Case = { id: 'S4', label: 'onderwand', t: null, input: { ...base, ischemia: true }, params: p, seed: ecg12Seed(1, 'S4') };
    expect(red(c)).toEqual([]);
    expect(Math.abs(measure(ecg12(c.input, p, c.seed)).axisDeg! - 10)).toBeLessThanOrEqual(8);
  });
  it('A7: afleiding II geeft dezelfde ST-daling als de monitor nu (−0,15 mV ± 0,03), aVR een stijging', () => {
    const c = caseMoment('V1', 'omslag');
    expect(c.input.ischemia).toBe(true);
    const st = measure(ecg12(c.input, c.params, c.seed)).st!;
    expect(Math.abs(st.II - -0.15)).toBeLessThanOrEqual(0.03);
    expect(st.aVR).toBeGreaterThan(0.1);
  });
  it('A9: K7 heeft een RBTB en V8 een oud voorwandinfarct als casuseigenschap; de andere casussen niet', () => {
    for (const s of SCENARIOS) {
      const p = readEcgParams(new ScenarioRunner(s).params.values);
      expect(p.rbbb, s.id).toBe(s.id === 'K7');
      expect(p.infarctAnterior, s.id).toBe(s.id === 'V8');
      expect(p.infarctInferior, s.id).toBe(false);
    }
  });
});

describe('A4, A8: boezems en pacing, ook de blokken van DDD', () => {
  it('A8: AAI in sinusritme geeft een boezemspike vóór elk complex (synthetisch S2)', () => {
    const c: Case = { id: 'S2', label: 'AAI', t: null, input: { ...base, hr: 100, atrialRate: 100, paced: true, pacing: 'AAI', pacedAtria: true }, params: adult(), seed: ecg12Seed(1, 'S2') };
    expect(red(c)).toEqual([]);
    expect(measure(ecg12(c.input, c.params, c.seed)).pacing).toBe('A');
  });
  it('A8: K6 met VVI geeft kamerspikes en losse P-toppen; met DDD boezem- en kamerspikes', () => {
    expect(measure(ecg12(caseMoment('K6', 'VVI').input, caseMoment('K6', 'VVI').params, caseMoment('K6', 'VVI').seed)).pacing).toBe('V');
    expect(measure(ecg12(caseMoment('K6', 'DDD').input, caseMoment('K6', 'DDD').params, caseMoment('K6', 'DDD').seed)).pacing).toBe('A+V');
  });
  it('A8: K6 met AAI na de omslag: de engine pacet de kamers niet en zet geen boezemspike; het ECG volgt de engine', () => {
    const r = new ScenarioRunner(sc('K6'), { variant: 0 });
    while (r.patient.rhythm.kind === 'sinus' && r.t < 1800) r.step();
    r.act({ type: 'pacing_set', mode: 'AAI', rate: 150 } as unknown as RunnerAction);
    r.runFor(30);
    const c: Case = { id: 'K6', label: 'AAI', t: r.t, input: { rhythm: r.snap.rhythm, hr: r.snap.hr, paced: r.snap.paced, pacing: r.patient.support.pacing.mode, cpr: false, ischemia: false, pacedAtria: r.snap.pacedAtria, atrialRate: r.snap.atrialRate }, params: readEcgParams(r.params.values), seed: 7 };
    expect(c.input.paced).toBe(false);
    expect(measure(ecg12(c.input, c.params, c.seed)).pacing).toBe('geen');
  });
  // Pacemaker Wenckebach and 2:1: P waves counted as the difference with the same strip without atrial activity.
  const pCount = (e: EcgState) => {
    const p = infant();
    const a = ecg12(e, p, 3).leads.II;
    const b = ecg12(e, { ...p, pAmpMv: 0 }, 3).leads.II;
    let n = 0;
    let last = -1;
    for (let i = 1; i < a.length - 1; i++) {
      const d = a[i]! - b[i]!;
      if (d > 0.05 && d >= a[i - 1]! - b[i - 1]! && d > a[i + 1]! - b[i + 1]! && (last < 0 || (i - last) / 500 > 0.15)) {
        n++;
        last = i;
      }
    }
    return n;
  };
  const ddd = (hr: number, atrialRate: number, pacingBlock?: 'wenckebach' | '2:1'): EcgState => ({ ...base, rhythm: 'avb3', hr, atrialRate, paced: true, pacing: 'DDD', pacedAtria: false, ...(pacingBlock ? { pacingBlock } : {}) });
  it.each([
    ['1:1 (150/150)', ddd(150, 150), 25],
    ['Wenckebach (180/200)', ddd(180, 200, 'wenckebach'), 200 / 6],
    ['2:1 boven de ondergrens (120/240)', ddd(120, 240, '2:1'), 40],
    ['2:1 op de ondergrens (120/224)', ddd(120, 224, '2:1'), 224 / 6],
  ])('A8: %s: kamerspikes op de kamerfrequentie, P-toppen op de boezemfrequentie', (_n, e, wantP) => {
    const ecg = ecg12(e, infant(), 3);
    const spikes = removeSpikes(ecg).spikes.length;
    expect(Math.abs(spikes - (e.hr * 10) / 60)).toBeLessThanOrEqual(1);
    expect(Math.abs(pCount(e) - wantP)).toBeLessThanOrEqual(1.5);
  });
  it('A8: het slagenrooster van het ECG is dat van de monitor (beatPlan): Wenckebach en ondergrens-2:1 hebben een eigen boezemklok', () => {
    expect(beatPlan({ rhythm: 'avb3', paced: true, pacing: 'DDD', pacedAtria: false, pacingBlock: 'wenckebach' })).toMatchObject({ kind: 'wide', spikeV: true, pSensed: false, ownAtrialClock: true });
    expect(beatPlan({ rhythm: 'avb3', paced: true, pacing: 'DDD', pacedAtria: false, pacingBlock: '2:1', dddLowerRate: true })).toMatchObject({ pSensed: false, pBlockedHalf: false, ownAtrialClock: true });
    expect(beatPlan({ rhythm: 'avb3', paced: true, pacing: 'DDD', pacedAtria: false, pacingBlock: '2:1' })).toMatchObject({ pSensed: true, pBlockedHalf: true, ownAtrialClock: false });
    const src = readFileSync(new URL('../../apps/web/src/monitor/signals.ts', import.meta.url), 'utf8');
    expect(src).toMatch(/const plan = beatPlan\(i\);/);
    expect(src).toMatch(/if \(!beatPlan\(i\)\.ownAtrialClock\)/);
  });
  it('A4: bij borstcompressies staat het compressieartefact in afleiding II, op de registerfrequentie', () => {
    const p = adult();
    const a = ecg12({ ...base, rhythm: 'vf', hr: 0, cpr: true }, p, 4).leads.II;
    const b = ecg12({ ...base, rhythm: 'vf', hr: 0, cpr: false }, p, 4).leads.II;
    let up = 0;
    const d = Array.from(a, (x, i) => x - b[i]!);
    for (let i = 1; i < d.length; i++) if (d[i - 1]! < 0 && d[i]! >= 0) up++;
    expect(Math.abs(up - (p.cprRatePerMin * 10) / 60)).toBeLessThanOrEqual(1);
    expect(Math.max(...d)).toBeGreaterThan(0.4);
  });
});

describe('A10: elke mutatie uit de proef maakt de controle rood', () => {
  it.each(MUTATIONS.map((m) => [m.name, m] as const))('%s', (_n, mu) => {
    const c = caseMoment(mu.on[0], mu.on[1]);
    expect(red(c)).toEqual([]);
    const after = check(c.input, c.params, measure(mu.make(c))).filter((r) => !r.ok).map((r) => r.check);
    for (const want of mu.red) expect(after, `${mu.name}: ${want}`).toContain(want);
  });
});

describe('A11: naspeelbaar, zonder trekking uit de engine en zonder nieuw veld', () => {
  it('twee keer tekenen geeft bit voor bit hetzelfde; een ander zaad geeft bij AF een andere strook', () => {
    for (const c of caseMoments()) {
      const a = ecg12(c.input, c.params, c.seed);
      const b = ecg12(c.input, c.params, c.seed);
      for (const l of ECG_LEADS) expect(a.leads[l].every((v, i) => Object.is(v, b.leads[l][i])), `${c.id} ${c.label} ${l}`).toBe(true);
    }
    const af = caseMoment('V5', 'omslag');
    expect(ecg12(af.input, af.params, af.seed).leads.II.every((v, i) => v === ecg12(af.input, af.params, af.seed + 1).leads.II[i])).toBe(false);
  });
  it('het zaad komt uit het zaad van de run en het id van de uitslag', () => {
    expect(ecg12Seed(6604, 3)).toBe(ecg12Seed(6604, '3'));
    expect(ecg12Seed(6604, 3)).not.toBe(ecg12Seed(6604, 4));
    expect(ecg12Seed(6604, 3)).not.toBe(ecg12Seed(6605, 3));
  });
  it('de ECG-uitslag bewaart dezelfde velden als op de basis; de module trekt niet uit de engine', () => {
    const r = new ScenarioRunner(sc('K7'), { variant: 0 });
    r.act({ type: 'lab_request', test: 'ecg' });
    r.runFor(600);
    const l = r.labs.find((x) => x.test === 'ecg' && x.ecg);
    expect(l).toBeDefined();
    expect(Object.keys(l!.ecg!).sort()).toEqual(['atrialRate', 'cpr', 'hr', 'ischemia', 'paced', 'pacedAtria', 'pacing', 'rhythm']);
    const src = readFileSync(new URL('../../packages/physio-engine/src/ecg12.ts', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    expect(src).not.toMatch(/Math\.random|Date\.now|performance\.now|labRng|patient\.rng/);
  });
});

describe('A15: K6 laat de dissociatie zien (beslispunt 5a)', () => {
  // Measured on the moment of the change itself: an ECG asked for at the alarm. Ten seconds later the baroreflex has
  // raised the sinus rate (138 → 171 in nr. 0) and the dissociation is visible anyway; the earliest ECG is the hard one.
  it('op het moment van de omslag verschuift de P-top in 10 s minstens 80 ms tegen het QRS (14 patiëntnummers)', () => {
    for (const variant of [...VARIANTS, 354]) {
      const r = new ScenarioRunner(sc('K6'), { variant });
      while (r.patient.rhythm.kind === 'sinus' && r.t < 1800) r.step();
      const c: Case = { id: 'K6', label: 'omslag', t: r.t, input: { rhythm: r.snap.rhythm, hr: r.snap.hr, paced: false, pacing: 'uit', cpr: false, ischemia: false, pacedAtria: false, atrialRate: r.snap.atrialRate }, params: readEcgParams(r.params.values), seed: 11 };
      expect(c.input.rhythm, `nr. ${variant}`).toBe('avb3');
      const a = measure(ecg12(c.input, c.params, c.seed)).atrial!;
      expect(a.kind, `nr. ${variant}`).toBe('los');
      expect(a.driftMs!, `nr. ${variant}: ${c.input.hr.toFixed(1)} tegen ${c.input.atrialRate.toFixed(1)}`).toBeGreaterThanOrEqual(80);
    }
  });
  it('K6 heeft een eigen escapefrequentie in de casus (override, placeholder), binnen het registerbereik', () => {
    const b = sc('K6').patient.baseline as Record<string, number>;
    const row = defaultRegister().byId.get('rhythm.avb_escape_rate')!.find((x) => x.population === 'zuigeling')!;
    expect(b['rhythm.avb_escape_rate']).toBeDefined();
    expect(b['rhythm.avb_escape_rate']).not.toBe(row.value);
    expect(b['rhythm.avb_escape_rate']).toBeGreaterThanOrEqual(row.range_low);
    expect(b['rhythm.avb_escape_rate']).toBeLessThanOrEqual(row.range_high);
  });
});

describe('N1–N4 (17.3a): wat niet mag veranderen', () => {
  const ref = referentie as unknown as { commit: string; runs: Record<string, ReturnType<typeof r17Entry>> };
  it('N1: de referentie is vastgelegd op de basis (main 4af1913) en dekt elke casus, patiëntnummer en voorbeeldrun', () => {
    expect(ref.commit).toBe('4af191327c85e42355154dafc34caf017318a531');
    expect(Object.keys(ref.runs).sort()).toEqual(r17Baseline().map(runKey).sort());
  });
  it('N1: de vrijgestelde runs liggen vooraf vast, op casus en spel: alleen K6', () => {
    const vrij = r17Baseline().filter(R17_3_VRIJGESTELD);
    expect(new Set(vrij.map((b) => b.scenario))).toEqual(new Set(['K6']));
    expect(vrij.length).toBe(r17Baseline().filter((b) => b.scenario === 'K6').length);
  });
  // Patiënt 0 en 354 hier; `npx vite-node scripts/dev/r17_3_referentie.ts --controle` toetst alle 462.
  for (const v of [0, 354]) {
    it(`N1: voorbeeldruns bit voor bit gelijk aan de referentie, behalve de vrijgestelde: nr. ${v}`, async () => {
      await yieldToWorker();
      let changed = 0;
      for (const { key, b, run } of r17Runs((x) => x.variant === v)) {
        if (R17_3_VRIJGESTELD(b)) changed += JSON.stringify(r17Entry(run)) === JSON.stringify(ref.runs[key]) ? 0 : 1;
        else expect(r17Entry(run), key).toEqual(ref.runs[key]);
      }
      // The exemption is real: the K6 runs do change (lesson 17, no exemption that hides nothing).
      expect(changed).toBeGreaterThan(0);
    });
  }
  it('N3: de engine blijft 0.6.0 (17.3a verandert de engine niet, alleen K6 als casus)', () => {
    expect(ENGINE_VERSION).toBe('0.6.0');
  });
  it('N3 (les 27): K6 krijgt een nieuwe scenarioversie, de andere casussen niet', () => {
    expect(Object.fromEntries(SCENARIOS.map((s) => [s.id, s.version]))).toEqual({ V1: '0.8.0', V2: '0.8.0', V3: '0.8.0', V4: '0.8.0', V5: '0.8.0', V6: '0.8.0', V7: '0.9.0', V8: '0.8.0', K1: '0.8.0', K6: '0.9.0', K7: '0.8.0' });
  });
  it('N4: elke ecg.*-waarde staat in het register als placeholder met een bron', () => {
    const ids = [...defaultRegister().byId.keys()].filter((id) => id.startsWith('ecg.'));
    expect(ids.length).toBe(51);
    for (const id of ids) for (const e of defaultRegister().byId.get(id)!) {
      expect(e.validation_status, id).toBe('placeholder');
      expect(e.source, id).toMatch(/17\.3a/);
    }
    // Every field of the ECG parameters is read from the register.
    const src = readFileSync(new URL('../../packages/physio-engine/src/ecg12.ts', import.meta.url), 'utf8');
    for (const id of ids) expect(src, id).toContain(id.startsWith('ecg.lead.v') && id.endsWith('_azimuth_deg') ? 'ecg.lead.v${k}_azimuth_deg' : `'${id}'`);
  });
});

describe('tegenlezing 17.3a: T1 K6 over 100 patiëntnummers, T2 ST bij brede complexen', () => {
  it('T1: op het moment van de omslag is de dissociatie te zien (≥ 80 ms), of het ECG zegt dat de P-top stil lijkt te staan; 5 s later altijd te zien', () => {
    for (let variant = 0; variant < 100; variant++) {
      const r = new ScenarioRunner(sc('K6'), { variant });
      while (r.patient.rhythm.kind === 'sinus' && r.t < 1800) r.step();
      const at = () => ({ rhythm: r.snap.rhythm, hr: r.snap.hr, paced: false, pacing: 'uit' as const, cpr: false, ischemia: false, pacedAtria: false, atrialRate: r.snap.atrialRate });
      const params = readEcgParams(r.params.values);
      const e0 = ecg12(at(), params, 11);
      const a0 = measure(e0).atrial;
      expect(a0?.kind === 'los' && (a0.driftMs ?? 0) >= 80 || e0.schedule.pLocked, `nr. ${variant}`).toBe(true);
      const t0 = r.t;
      while (r.t < t0 + 5) r.step();
      const a5 = measure(ecg12(at(), params, 11)).atrial;
      expect(a5?.kind, `nr. ${variant} +5 s`).toBe('los');
      expect(a5?.driftMs ?? 0, `nr. ${variant} +5 s`).toBeGreaterThanOrEqual(80);
    }
  });
  it('T1: "P-top lijkt stil te staan" alleen als de afstand P–complex in 10 s minder varieert dan het PR-interval; beide kanten', () => {
    const p = resolveEcgParams('zuigeling');
    const base = { rhythm: 'avb3' as const, paced: false, pacing: 'uit' as const, cpr: false, ischemia: false, pacedAtria: false };
    expect(ecg12({ ...base, hr: 66, atrialRate: 132 }, p, 3).schedule.pLocked).toBe(true);
    expect(ecg12({ ...base, hr: 66, atrialRate: 142 }, p, 3).schedule.pLocked).toBe(false);
    expect(ecg12({ ...base, rhythm: 'sinus', hr: 120, atrialRate: 120 }, p, 3).schedule.pLocked).toBe(false);
  });
  it('T2: ischemie geeft ook bij brede complexen (escape, gepacet, VT) een ST-verschuiving in II, de projectie van de ST-vector', () => {
    const p = resolveEcgParams('volwassene');
    const stII = p.stIschemiaMv * dot(ecgDirection(p.stAxisDeg, p.stAnteriorDeg), ecgLeadVectors(p).II);
    for (const e of [
      { rhythm: 'avb3' as const, hr: 45, paced: false, pacing: 'uit' as const, atrialRate: 90 },
      { rhythm: 'avb3' as const, hr: 80, paced: true, pacing: 'VVI' as const, atrialRate: 90 },
      { rhythm: 'vt' as const, hr: 160, paced: false, pacing: 'uit' as const, atrialRate: 90 },
    ]) {
      const s = { ...e, cpr: false, pacedAtria: false };
      const a = ecg12({ ...s, ischemia: true }, p, 5).leads.II;
      const b = ecg12({ ...s, ischemia: false }, p, 5).leads.II;
      const d = a.map((x, i) => x - (b[i] as number));
      const extreme = d.reduce((m, x) => (Math.abs(x) > Math.abs(m) ? x : m), 0);
      expect(Math.abs(extreme - stII), e.rhythm + e.pacing).toBeLessThanOrEqual(0.03);
    }
  });
});
