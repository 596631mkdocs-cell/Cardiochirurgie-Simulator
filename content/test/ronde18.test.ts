// Ronde 18A, de poortwachter voor een MDO-onderbouwing (docs/rondes/ronde-18.md, A1–A5, A8). Zonder DOM; het scherm
// staat in e2e/run.mjs ("18A").
import { describe, expect, it } from 'vitest';
import {
  findBlindTerms, isPlausibleWord, MDO_LABEL, MDO_OPTIONS, rationaleCheck, rationaleQuality, rationaleRejectText, ScenarioRunner, RATIONALE_MIN_WORDS,
  type RationaleVerdict, type RunnerAction,
} from '@dsim/scenario';
import { DIENSTEN, RUN_SCRIPTS, SCENARIOS, scenarioById } from '../index';
import { MDO_CASES } from '../../apps/web/src/mdo/cases';

const M2 = MDO_CASES.find((c) => c.id === 'M2')!;
const q = (text: string, keys = M2.keys) => rationaleQuality(keys, text, M2.options.map((o) => o.label));
const IC_LABELS = MDO_OPTIONS.map((o) => MDO_LABEL[o]);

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
        expect(rationaleQuality(keys, action.why, IC_LABELS), `${r.id}: ${action.why}`).toBe('te_volgen');
      }
    }
    expect(n).toBeGreaterThanOrEqual(3);
  });
  it('de onderbouwingen in de end-to-endcontroles (V4, V1 op verzoek, M1, dienst D1 met M2)', () => {
    const v4 = scenarioById('V4')!.mdo!.keys;
    expect(rationaleQuality(v4, 'De output is laag en het lactaat loopt op; ik wil tijdig ondersteunen voordat het misgaat.', IC_LABELS)).toBe('te_volgen');
    expect(rationaleQuality([], 'De druk is laag; ik wil de circulatie ondersteunen met een ballonpomp.', IC_LABELS)).toBe('te_volgen');
    const m1c = MDO_CASES.find((c) => c.id === 'M1')!;
    const m1 = m1c.keys;
    expect(rationaleQuality(m1, 'De linker ventrikel is nog voorbereid; wachten laat hem deconditioneren als de PVR daalt. Coronairanatomie bepaalt het risico.', m1c.options.map((o) => o.label))).toBe('te_volgen');
    const d1 = DIENSTEN.find((d) => d.id === 'D1')!;
    const m = MDO_CASES.find((c) => c.id === d1.mdo.casus)!;
    expect(rationaleQuality(m.keys, 'Twee aanvallen ondanks propranolol; anatomie en gewicht wegen mee.', m.options.map((o) => o.label))).toBe('te_volgen');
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

// Tegenlezing ronde 18 (T1–T6): proeven van de tegenlezer, eerst rood op 528533f.
const labelsOf = (c: (typeof MDO_CASES)[number]) => c.options.map((o) => o.label);
const BED_LABELS = IC_LABELS;
const caseQ = (id: string, text: string) => {
  const c = MDO_CASES.find((x) => x.id === id)!;
  return rationaleQuality(c.keys, text, labelsOf(c));
};
const bedQ = (id: string, text: string) => rationaleQuality(scenarioById(id)!.mdo!.keys, text, BED_LABELS);

describe('tegenlezing T1: de keuze alleen herhaald is geen afweging, in elke casus', () => {
  it('woorden uit de optielabels tellen niet als afweging', () => {
    expect(caseQ('M1', 'Ik kies een arteriële switch in de komende dagen omdat dat het beste is.')).toBe('geen_afweging');
    expect(caseQ('M2', 'Ik kies afwachten met bètablokker tot 6 maanden, want dat is het beste.')).toBe('geen_afweging');
    expect(caseQ('M3', 'Ik kies transkatheter-aortaklepimplantatie (TAVI), femoraal, want dat is het beste.')).toBe('geen_afweging');
    expect(bedQ('V7', 'Re-exploratie op de OK lijkt me het beste, dat vind ik.')).toBe('geen_afweging');
    expect(bedQ('K6', 'Ik kies een definitieve pacemaker omdat dat het beste is.')).toBe('geen_afweging');
  });
});

describe('tegenlezing T2: een trefwoord telt alleen als woord, en algemene woorden tellen niet', () => {
  it('geen deelstring van een ander woord, geen algemeen woord, geen los getal', () => {
    expect(bedQ('V7', 'Ik vind dit ook de beste keuze voor nu, zeker weten.')).toBe('geen_afweging');
    expect(bedQ('V7', 'Ik denk dat er exact contact nodig is met de familie.')).toBe('geen_afweging');
    expect(bedQ('V4', 'Ik bedoel dat ECMO het beste is voor dit kind nu.')).toBe('geen_afweging');
    expect(bedQ('V4', 'Ik denk dat dit het beste effect heeft voor het kind.')).toBe('geen_afweging');
    expect(caseQ('M3', 'Ik kies voor TAVI want TAVI is correct voor haar.')).toBe('geen_afweging');
    expect(caseQ('M3', 'Ik kies conservatief beleid omdat dat voor deze patiënt het beste is.')).toBe('geen_afweging');
    expect(bedQ('K6', 'Ik denk dat het team het nu zo moet doen, al om 7 uur.')).toBe('geen_afweging');
  });
  it('een trefwoord binnen een samengesteld woord telt wel (pulmonalisinsufficiëntie, drainproductie)', () => {
    expect(caseQ('M2', 'Ik verwacht na de ingreep vooral pulmonalisinsufficiëntie, en daar moet je ouders op voorbereiden.')).toBe('te_volgen');
    expect(bedQ('V7', 'De drainproductie blijft hoog ondanks alles wat ik deed, dus terug naar de chirurg.')).toBe('te_volgen');
  });
});

describe('tegenlezing T3: onzin of alleen functiewoorden komt niet door de poort', () => {
  it('te weinig inhoudswoorden', () => {
    expect(rationaleQuality([], 'en de het een of maar')).not.toBe('te_volgen');
    expect(rationaleQuality([], 'de de de het het en')).not.toBe('te_volgen');
    expect(rationaleQuality([], 'x y z de het en')).not.toBe('te_volgen');
    expect(bedQ('V7', 'ok ok ok de het en')).not.toBe('te_volgen');
    expect(bedQ('K6', 'bla bla 7 en de het')).not.toBe('te_volgen');
  });
  it('korte toetsenbordreeksen zonder klinker in kleine letters zijn geen woorden', () => {
    expect(caseQ('M2', 'asdf jkl qwer zxcv de het en aanval')).toBe('onzin');
  });
});

describe('tegenlezing T4: telegramstijl met een verbindingswoord en leestekens is een redenering', () => {
  it('vijf onderbouwingen zoals clinici ze overdragen', () => {
    expect(caseQ('M2', 'Aanvallen ondanks propranolol; klepring klein; lange termijn: insufficiëntie.')).toBe('te_volgen');
    expect(caseQ('M2', 'Recidiverende hypercyanotische aanvallen ondanks bètablokkade, kleine annulus, transannulaire patch waarschijnlijk')).toBe('te_volgen');
    expect(caseQ('M1', 'LV nog voorbereid, PVR nog hoog, coronairanatomie gunstig: vroege ASO.')).toBe('te_volgen');
    expect(bedQ('V7', 'Drainproductie 10 ml/kg/u ondanks correctie stolling: chirurgische bron, re-exploratie.')).toBe('te_volgen');
    expect(bedQ('V4', 'CI 2,1 ScvO2 48% lactaat 4,5 ondanks dobutamine 10: ECMO.')).toBe('te_volgen');
  });
  it('een lijst trefwoorden zonder verbindingswoord blijft losse woorden, ook met komma\'s', () => {
    expect(caseQ('M2', 'aanval, klepring, insufficiëntie, gewicht, leeftijd, longslagader')).toBe('losse_woorden');
  });
});

describe('tegenlezing T6: elke structurele grens, net onder en net boven', () => {
  it('aandeel onherkenbare woorden onder de inhoudswoorden: 3 van 10 is onzin, 2 van 10 niet', () => {
    const content = ['aanvallen', 'nemen', 'propranolol', 'klepring', 'klein', 'kind', 'groeit', 'goed', 'gewicht', 'reden'];
    const odd = (n: number) => [...['qzxwvb', 'qzxwvc', 'qzxwvd'].slice(0, n), ...content.slice(n)].join(' de ');
    expect(rationaleQuality([], odd(3))).toBe('onzin');
    expect(rationaleQuality([], odd(2))).not.toBe('onzin');
  });
  it('medeklinkers op rij: zes is geen woord, vijf wel', () => {
    expect(isPlausibleWord('abcdfgha', 'abcdfgha')).toBe(false);
    expect(isPlausibleWord('abcdfga', 'abcdfga')).toBe(true);
  });
  it('dezelfde letter: drie op rij is geen woord, twee wel', () => {
    expect(isPlausibleWord('baaab', 'baaab')).toBe(false);
    expect(isPlausibleWord('baab', 'baab')).toBe(true);
  });
  it('afkorting zonder klinker: in hoofdletters tot vier tekens, langer niet', () => {
    expect(isPlausibleWord('pvrs', 'PVRS')).toBe(true);
    expect(isPlausibleWord('pvrsx', 'PVRSX')).toBe(false);
    expect(isPlausibleWord('jkl', 'jkl')).toBe(false);
    expect(isPlausibleWord('ml', 'ml')).toBe(true);
  });
  it('woordlengte: 35 letters mag, 36 niet', () => {
    expect(isPlausibleWord('ab'.repeat(17) + 'a', 'x')).toBe(true);
    expect(isPlausibleWord('ab'.repeat(18), 'x')).toBe(false);
  });
});

describe('review R18 B1: losse getallen vullen het minimum aan inhoudswoorden niet', () => {
  it('de invoer van de reviewer wordt afgewezen in de module (M2), aan bed (V4) en in de dienst (D1 met M2)', () => {
    expect(caseQ('M2', 'de het en aanval 123 456')).toBe('te_kort');
    expect(bedQ('V4', '')).toBe('leeg');
    expect(bedQ('V4', 'de het en lactaat 123 456')).toBe('te_kort');
    // The shift uses the case of its MDO task with the same gate.
    for (const d of DIENSTEN) expect(caseQ(d.mdo.casus, 'de het en aanval 123 456'), d.id).not.toBe('te_volgen');
  });
  it('ook getallen met een komma, een procentteken of een eenheid erachter zijn geen inhoudswoorden', () => {
    expect(caseQ('M2', 'de het en aanval 12,5 45%')).toBe('te_kort');
    expect(caseQ('M2', 'de het en aanval 1234 5678 keer')).toBe('te_kort');
    expect(caseQ('M2', 'de het en aanval 100% 200ml')).toBe('te_kort');
    expect(bedQ('V4', 'en de het lactaat 4 5 6 7 8')).toBe('te_kort');
  });
  it('telegramstijl met meetwaarden blijft te volgen: de woorden dragen de redenering, de getallen horen erbij', () => {
    expect(bedQ('V4', 'CI 2,1 ScvO2 48% lactaat 4,5 ondanks dobutamine 10: ECMO.')).toBe('te_volgen');
    expect(bedQ('V7', 'Drainproductie 10 ml/kg/u ondanks correctie stolling: chirurgische bron, re-exploratie.')).toBe('te_volgen');
    expect(caseQ('M2', 'Saturatie 70 tijdens 2 aanvallen ondanks propranolol, klepring klein.')).toBe('te_volgen');
  });
});
