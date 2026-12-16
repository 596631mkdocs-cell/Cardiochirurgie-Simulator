// Ronde 18A, de poortwachter voor een MDO-onderbouwing (docs/rondes/ronde-18.md, A1–A5, A8). Zonder DOM; het scherm
// staat in e2e/run.mjs ("18A").
import { describe, expect, it } from 'vitest';
import {
  findBlindTerms, rationaleCheck, rationaleQuality, rationaleRejectText, ScenarioRunner, RATIONALE_MIN_WORDS,
  type RationaleVerdict, type RunnerAction,
} from '@dsim/scenario';
import { DIENSTEN, RUN_SCRIPTS, SCENARIOS, scenarioById } from '../index';
import { MDO_CASES } from '../../apps/web/src/mdo/cases';

const M2 = MDO_CASES.find((c) => c.id === 'M2')!;
const q = (text: string, keys = M2.keys) => rationaleQuality(keys, text);

/** The four cases of the user (A2), and two more. */
const M2_GOED = 'Twee aanvallen ondanks propranolol zijn een reden om niet af te wachten. De klepring is klein, dus bij correctie is een transannulaire patch waarschijnlijk, met pulmonalisinsufficiëntie op lange termijn.';

describe('18A A1–A2: de vier gevallen van de gebruiker in M2', () => {
  it('onzin ("zxcvghjklasdfgh...") is onzin', () => {
    expect(q('zxcvghjklasdfgh...')).toBe('onzin');
    expect(q('zxcvghjklasdfgh qwrtzxcvbnm sdfghjkl poiuytrewq lkjhgfdsa mnbvcxz')).toBe('onzin');
    expect(q('asdf asdf asdf asdf asdf asdf asdf')).toBe('onzin');
    expect(q('aaaaaaaa bbbbbbbb cccccccc de correctie')).toBe('onzin');
  });
  it('leeg is leeg, ook met alleen spaties of leestekens', () => {
    expect(q('')).toBe('leeg');
    expect(q('   \n ')).toBe('leeg');
    expect(q('... ;; !!')).toBe('leeg');
  });
  it('alleen trefwoorden (losse woorden, geen zin) is geen redenering', () => {
    expect(q('aanval klepring insufficiëntie gewicht leeftijd longslagader')).toBe('losse_woorden');
    // Twee keer hetzelfde voegwoord maakt nog geen zin.
    expect(q('aanval en klepring en insufficiëntie en gewicht')).toBe('losse_woorden');
  });
  it('een goede onderbouwing is te volgen', () => {
    expect(q(M2_GOED)).toBe('te_volgen');
  });
  it('te kort: minder dan zes woorden, ook al staat er een afweging in', () => {
    expect(RATIONALE_MIN_WORDS).toBe(6);
    expect(q('Twee aanvallen ondanks propranolol.')).toBe('te_kort');
  });
  it('de keuze alleen herhaald, of een zin zonder casusafweging, noemt geen afweging', () => {
    expect(q('Ik kies voor primaire correctie, want primaire correctie is het beste voor dit kind.')).toBe('geen_afweging');
    expect(q('Ik denk dat we het met het hele team goed moeten bespreken en dan beslissen.')).toBe('geen_afweging');
  });
  it('de volgorde: leeg, onzin, te kort, losse woorden, geen afweging (A1)', () => {
    // A short nonsense text is nonsense, not too short; a short list of keywords is too short.
    expect(q('qwrtzxcvbnm')).toBe('onzin');
    expect(q('aanval klepring')).toBe('te_kort');
  });
});

describe('18A A3: bestaande onderbouwingen blijven te volgen', () => {
  it('alle MDO-voorstellen in de scripts en voorbeeldruns', () => {
    let n = 0;
    for (const r of RUN_SCRIPTS as { id: string; scenario: string; actions: { action: RunnerAction }[] }[]) {
      const keys = scenarioById(r.scenario)?.mdo?.keys ?? [];
      for (const { action } of r.actions) {
        if (action.type !== 'mdo') continue;
        n += 1;
        expect(rationaleQuality(keys, action.why), `${r.id}: ${action.why}`).toBe('te_volgen');
      }
    }
    expect(n).toBeGreaterThanOrEqual(3);
  });
  it('de onderbouwingen in de end-to-endcontroles (V4, V1 op verzoek, M1, dienst D1 met M2)', () => {
    const v4 = scenarioById('V4')!.mdo!.keys;
    expect(rationaleQuality(v4, 'De output is laag en het lactaat loopt op; ik wil tijdig ondersteunen voordat het misgaat.')).toBe('te_volgen');
    expect(rationaleQuality([], 'De druk is laag; ik wil de circulatie ondersteunen met een ballonpomp.')).toBe('te_volgen');
    const m1 = MDO_CASES.find((c) => c.id === 'M1')!.keys;
    expect(rationaleQuality(m1, 'De linker ventrikel is nog voorbereid; wachten laat hem deconditioneren als de PVR daalt. Coronairanatomie bepaalt het risico.')).toBe('te_volgen');
    const d1 = DIENSTEN.find((d) => d.id === 'D1')!;
    const m = MDO_CASES.find((c) => c.id === d1.mdo.casus)!;
    expect(rationaleQuality(m.keys, 'Twee aanvallen ondanks propranolol; anatomie en gewicht wegen mee.')).toBe('te_volgen');
  });
  it('elke MDO-casus en elk MDO-moment heeft trefwoorden, zodat "geen afweging" daar telt', () => {
    for (const c of MDO_CASES) expect(c.keys.length, c.id).toBeGreaterThan(0);
    for (const s of SCENARIOS) if (s.mdo?.moment) expect(s.mdo.keys.length, s.id).toBeGreaterThan(0);
  });
});

describe('18A A4: zonder trefwoorden vervalt alleen "geen afweging"', () => {
  it('basiscasus (MDO op verzoek): een algemene zin mag, onzin en losse woorden niet', () => {
    expect(rationaleQuality([], 'Ik denk dat we het met het hele team goed moeten bespreken en dan beslissen.')).toBe('te_volgen');
    expect(rationaleQuality([], 'zxcvghjklasdfgh')).toBe('onzin');
    expect(rationaleQuality([], 'druk laag ballonpomp circulatie ondersteuning nu')).toBe('losse_woorden');
    expect(rationaleQuality([], '')).toBe('leeg');
  });
});

describe('18A A5: de afwijzing', () => {
  const verdicts: RationaleVerdict[] = ['leeg', 'onzin', 'te_kort', 'losse_woorden', 'geen_afweging'];
  it('noemt panel of team, zegt dat het niet te volgen is en vraagt om een nieuwe', () => {
    for (const v of verdicts) {
      expect(rationaleRejectText(v, 'panel')).toMatch(/^Het panel kan je onderbouwing niet volgen: .+ Schrijf een nieuwe onderbouwing/);
      expect(rationaleRejectText(v, 'team')).toMatch(/^Het team kan je onderbouwing niet volgen: /);
    }
    expect(rationaleRejectText('te_volgen', 'team')).toBe('');
  });
  it('verklapt geen trefwoord of label van een afweging, en geen blinde term', () => {
    const allKeys = [...MDO_CASES.flatMap((c) => c.keys), ...SCENARIOS.flatMap((s) => s.mdo?.keys ?? [])];
    const allBlind = [...new Set(SCENARIOS.flatMap((s) => s.blind_terms))];
    for (const v of verdicts) {
      const t = rationaleRejectText(v, 'team');
      expect(findBlindTerms(t, allBlind), v).toEqual([]);
      for (const k of allKeys) {
        expect(t.toLowerCase().includes(k.label.toLowerCase()), `${v}: ${k.label}`).toBe(false);
        // Words of three letters and more (short ones like "ok", "7" and "ct" occur inside ordinary words).
        const hits = rationaleCheck([{ label: k.label, words: k.words.filter((w) => w.trim().length >= 4) }], t).filter((x) => x.found);
        expect(hits, `${v}: ${k.label}`).toEqual([]);
      }
    }
  });
});

describe('18A A8: de runner blijft gelijk', () => {
  it('een MDO-voorstel met een onderbouwing die de poort afwijst, beslist de runner nog steeds (de poort zit ervoor)', () => {
    // The gate lives in the screens; the runner and old runlogs are unchanged, so a replay plays as before.
    const r = new ScenarioRunner(scenarioById('V4')!);
    r.act({ type: 'mdo_request' });
    while (!r.mdoOpen && r.t < 900) r.step();
    expect(r.mdoOpen).not.toBeNull();
    r.act({ type: 'mdo', choice: 'geen_ingreep', why: 'zxcv' });
    r.step();
    expect(r.mdos.at(-1)?.t).not.toBeNull();
  });
});
