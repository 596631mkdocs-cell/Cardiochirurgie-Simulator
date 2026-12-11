// Round 6b-A.3 (docs/rondes/ronde-6b-A.md), scenario side: the hypoxic breathing drive in V6.
// H5 under fentanyl no tachypnoea, still hypoventilation; H6 untreated V6 is short of breath before the sputum
// retention; H8 only V6 changes against the last baseline; H9 the good run is still read correctly; H10 V6 says
// what is not modelled; H11 every new value has an assumption.
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { scoreRun } from '@dsim/scoring';
import { NEW_IDS_6BA3 } from '../../packages/physio-engine/test/r6bA3-ids';
import { SCENARIOS, scenarioById } from '../index';
import nulmeting from './reference/r6bA2-nulmeting.json';
import { baselineRuns, fingerprint, playBaselineRun, runKey, VARIANTS } from './r6bA1-runs';
import { V6_BEFORE } from './r6bA3-v6-before';
import { R17_3_VRIJGESTELD } from './r17-3-vrij';

const yieldToWorker = () => new Promise((r) => setTimeout(r, 0));
const V6_EVENTS = ['atelectase', 'sputum', 'uitputting', 'sputumretentie_opiaat'];
const eventsOf = (log: { ref?: string; t: number }[]) => Object.fromEntries(V6_EVENTS.flatMap((e) => { const l = log.find((x) => x.ref === e); return l ? [[e, l.t]] : []; }));

describe('ronde 6b-A.3 · H6 V6 onbehandeld is kortademig vóór de sputumretentie', () => {
  for (const v of VARIANTS) {
    it(`V6 onbehandeld: kortademig vóór de sputumretentie: nr. ${v}`, async () => {
      await yieldToWorker();
      let tOver: number | undefined;
      let rrHigh = Number.NaN;
      const r = playBaselineRun({ scenario: 'V6', variant: v, play: 'geen' }, (x) => {
        rrHigh = x.mp.alarm.rrHigh;
        if (tOver === undefined && x.snap.rr > rrHigh) tOver = x.t;
      });
      expect(rrHigh).toBe(30);
      expect(tOver, 'RR boven 30').toBeDefined();
      expect(tOver as number).toBeLessThan(480);
      expect(r.log.some((l) => l.kind === 'alarm' && l.ref === 'rr_high'), 'alarm AF hoog').toBe(true);
      expect(eventsOf(r.log), 'gebeurtenissen op dezelfde tijd als vóór deze ronde').toEqual(V6_BEFORE[`geen#${v}`]?.events);
    });
  }

  for (const v of VARIANTS) {
    it(`het onderzoek van de longen noemt de hulpademhalingsspieren: nr. ${v}`, async () => {
      await yieldToWorker();
      const r = playBaselineRun({ scenario: 'V6', variant: v, play: 'geen' }, (x) => { if (Math.abs(x.t - 500) < 1e-9) x.act({ type: 'exam', part: 'longen' }); });
      const finding = r.log.find((l) => l.kind === 'bevinding' && l.t > 500);
      expect(finding?.text).toMatch(/hulpademhalingsspieren/);
    });
  }
});

describe('ronde 6b-A.3 · H5 fentanyl: geen tachypneu, wel hypoventilatie', () => {
  for (const v of VARIANTS) {
    it(`fentanyl: geen tachypneu, wel hypoventilatie: nr. ${v}`, async () => {
      await yieldToWorker();
      let rrMax = 0, paco2Max = 0, rrHigh = Number.NaN;
      const r = playBaselineRun({ scenario: 'V6', variant: v, play: 'V6-schadelijk' }, (x) => {
        rrHigh = x.mp.alarm.rrHigh;
        if (x.snap.rr > 1) { rrMax = Math.max(rrMax, x.snap.rr); paco2Max = Math.max(paco2Max, x.snap.paco2); }
      });
      const before = V6_BEFORE[`V6-schadelijk#${v}`];
      expect(rrMax).toBeLessThan(rrHigh);
      expect(paco2Max).toBeGreaterThanOrEqual((before?.paco2Max ?? Infinity) - 0.05);
      expect(eventsOf(r.log)).toEqual(before?.events);
    });
  }
});

describe('ronde 6b-A.3 · H9 de goede V6-run wordt goed gelezen', () => {
  for (const v of VARIANTS) {
    it(`bloedgas van de goede run juist gelezen en dezelfde gebeurtenissen: nr. ${v}`, async () => {
      await yieldToWorker();
      const r = playBaselineRun({ scenario: 'V6', variant: v, play: 'V6-goed' });
      expect(scoreRun(scenarioById('V6') as NonNullable<ReturnType<typeof scenarioById>>, r).interpretations.map((i) => i.verdict)).toEqual(['juist']);
      expect(eventsOf(r.log)).toEqual(V6_BEFORE[`V6-goed#${v}`]?.events);
    });
  }
});

describe('ronde 6b-A.3 · H8 alleen V6 verandert', () => {
  // Fixed in advance, by case (les 17): V6 is the only case that breathes spontaneously, and every V6 run comes below
  // the PaO2 threshold while breathing (the lowest: nr. 874 harmful, 59,55 mmHg at t = 210).
  const MAY_CHANGE = (b: { scenario: string }) => b.scenario === 'V6';
  const stored = nulmeting as unknown as { runs: Record<string, { outcome_hash: string | null; fingerprint: string }> };
  for (const s of SCENARIOS.filter((x) => x.id !== 'V6')) for (const v of VARIANTS) {
    it(`alleen V6 verandert: ${s.id} nr. ${v}`, async () => {
      await yieldToWorker();
      // Round 17.3a (beslispunt 5a) changes every K6 run (own escape rate); ronde17-3 N1 checks K6 instead.
      for (const b of baselineRuns().filter((x) => x.scenario === s.id && x.variant === v && !R17_3_VRIJGESTELD(x))) {
        expect(fingerprint(playBaselineRun(b)), runKey(b)).toBe(stored.runs[runKey(b)]?.fingerprint);
      }
    });
  }
  it('de vrijgestelde runs zijn precies de runs die tussen de nulmetingen r6bA2 en r6bA3 veranderen', () => {
    const path = new URL('./reference/r6bA3-nulmeting.json', import.meta.url);
    expect(existsSync(path), 'nulmeting r6bA3 bestaat').toBe(true);
    const after = JSON.parse(readFileSync(path, 'utf8')) as { runs: Record<string, { fingerprint: string }> };
    const changed = Object.keys(stored.runs).filter((k) => stored.runs[k]?.fingerprint !== after.runs[k]?.fingerprint).sort();
    expect(changed).toEqual(baselineRuns().filter(MAY_CHANGE).map(runKey).sort());
  });
});

describe('ronde 6b-A.3 · H10 V6 noemt wat niet gemodelleerd is', () => {
  it('V6 noemt dat de snelle ademhaling alleen uit het zuurstoftekort komt en dat ademarbeid en uitputting ontbreken', () => {
    const text = (scenarioById('V6')?.known_limitations ?? []).join(' ');
    expect(text).toMatch(/zuurstoftekort/);
    expect(text).toMatch(/Brengt extra zuurstof de PaO2 boven de drempel/);
    expect(text).toMatch(/[Aa]demarbeid, vermoeidheid en uitputting worden niet gemodelleerd/);
  });
});

describe('tegenlezing T1 · wat V6 over de PaCO2 zegt, past bij het model', () => {
  it('de casus belooft geen dalende of lage PaCO2 bij shunt, maar een normale of lage', () => {
    const s = scenarioById('V6') as NonNullable<ReturnType<typeof scenarioById>>;
    const text = JSON.stringify([s.debrief, s.expected_actions, s.learning_objectives]);
    expect(text).not.toMatch(/PaCO2 juist daalt/);
    expect(text).not.toMatch(/lage PaO2, lage PaCO2/);
    expect(text).not.toMatch(/Lage PaO2 met een lage PaCO2/);
    expect(text).toMatch(/normale of lage PaCO2/);
  });
  for (const v of VARIANTS) {
    it(`V6 onbehandeld: eerst een normale PaCO2, later licht lager: nr. ${v}`, async () => {
      await yieldToWorker();
      let at600 = Number.NaN, min = Infinity, ref = Number.NaN;
      playBaselineRun({ scenario: 'V6', variant: v, play: 'geen' }, (x) => {
        ref = x.patient.k.paco2Ref;
        if (Math.abs(x.t - 600) < 1e-9) at600 = x.snap.paco2;
        if (x.snap.rr > 1) min = Math.min(min, x.snap.paco2);
      });
      expect(Math.abs(at600 - ref), 'normaal op t600').toBeLessThan(3);
      expect(min, 'later lager').toBeLessThan(ref - 3);
    });
  }
});

describe('ronde 6b-A.3 · H11 elke nieuwe waarde in een aanname', () => {
  it('elke waarde in een aanname A419–A599', () => {
    const text = readFileSync(new URL('../../docs/assumptions.md', import.meta.url), 'utf8');
    const own = text.split(/\n(?=- \*\*A)/).filter((b) => /^- \*\*A(419|4[2-9]\d|5\d\d)\*\*/.test(b)).join('\n');
    for (const id of [...NEW_IDS_6BA3, 'spont.hypoxic_gain']) expect(own, id).toContain(`\`${id}\``);
  });
});
