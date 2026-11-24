// Ronde 3, zelf interpreteren: acceptatiecriteria C1–C4 (docs/rondeplan.md). Het interpretatievenster, de
// ritmestrook en de thoraxfoto in beeld staan in e2e/run.mjs; de getekende strook in apps/web/src/icu/results.test.ts.
import { describe, expect, it } from 'vitest';
import { abgKey, coagKey, ecgKey, INTERPRETABLE, INTERPRETATION_OPTIONS, judge, type InterpretableTest, type InterpretationKey, type LabResult } from '@dsim/physio-engine';
import { findBlindTerms, playScript, ScenarioRunner, type RunnerAction } from '@dsim/scenario';
import { buildDebrief, scoreRun } from '@dsim/scoring';
import { RUN_SCRIPTS, SCENARIOS, scenarioById } from '../index';

const sc = (id: string) => scenarioById(id)!;
type Step = { t: number; action: RunnerAction };

function runUntil(id: string, script: Step[], until: number): ScenarioRunner {
  const r = new ScenarioRunner(sc(id));
  while (r.status === 'running' && r.t < until) {
    for (const s of script) if (Math.abs(s.t - r.t) < r.runlog.dt / 2) r.act(s.action);
    r.step();
  }
  return r;
}
const lab = (test: LabResult['test']): RunnerAction => ({ type: 'lab_request', test });
const interpret = (labId: number, answers: string[], note?: string): RunnerAction => ({ type: 'interpret', labId, answers, ...(note ? { note } : {}) });
const results = (r: ScenarioRunner) => [...r.labs, ...r.labsPending].filter((l) => l.test !== 'exam');
const goodScript = (id: string) => RUN_SCRIPTS.find((x) => x.scenario === id && x.kind === 'goed')!.actions as Step[];
const withoutInterpretations = (s: Step[]) => s.filter((x) => x.action.type !== 'interpret');

/** Words that draw a conclusion; a result shows data, the learner draws the conclusion (C1). */
const CONCLUSION = /tamponade|hypovolem|ondervul|overvul|vasopleg|beeld van|past bij|tekenen van|wijst op|atelectase|stuwing|oedeem|pneumothorax|fibrilleren|tachycardie|bradycardie|AV-blok|\bJET\b|junctione|ischemie|acidose|alkalose|hypoxemie|anemie|verminderd|ernstig|normaal|afwijking|van betekenis/iu;

describe('C1: uitslagen tonen gegevens, geen conclusies', () => {
  // Every result type early and later in every case, in the untreated course (the most abnormal states).
  const byScenario = SCENARIOS.map((s) => {
    const tests = s.available_actions.tests.filter((t): t is InterpretableTest => t !== 'exam');
    const script = [60, 420].flatMap((t) => tests.map((test) => ({ t, action: lab(test) })));
    return { s, r: runUntil(s.id, script, 1500) };
  });
  it('geen uitslagtekst noemt een conclusie of een blinde term van de casus', () => {
    for (const { s, r } of byScenario) {
      const texts = [...results(r).flatMap((l) => l.text), ...r.log.filter((e) => e.kind === 'uitslag').map((e) => e.text)];
      expect(texts.length, s.id).toBeGreaterThan(0);
      for (const x of texts) {
        expect(findBlindTerms(x, s.blind_terms), `${s.id}: ${x}`).toEqual([]);
        expect(x, `${s.id}: ${x}`).not.toMatch(CONCLUSION);
      }
    }
  });
  it('elke uitslag die je kunt interpreteren heeft een sleutel uit de vaste keuzelijst van dat type', () => {
    for (const { s, r } of byScenario) {
      for (const l of results(r)) {
        const key = l.key as InterpretationKey;
        expect(key, `${s.id} ${l.test}`).toBeDefined();
        const ids = new Set(INTERPRETATION_OPTIONS[l.test as InterpretableTest].map((o) => o.id));
        for (const id of [...key.truth, ...key.either.flat(), ...key.neutral]) expect(ids.has(id), `${s.id} ${l.test}: ${id}`).toBe(true);
        for (const g of key.either) expect(g.length, `${s.id} ${l.test}`).toBeGreaterThan(1);
        for (const id of key.neutral) expect(key.truth.includes(id) || key.either.flat().includes(id), `${s.id} ${l.test}: ${id} is juist én neutraal`).toBe(false);
        expect(key.basis.length, `${s.id} ${l.test}`).toBeGreaterThan(10);
      }
    }
  });
  it('de keuzelijst is per uitslagtype dezelfde in elke casus, en verklapt dus niets', () => {
    for (const t of INTERPRETABLE) expect(INTERPRETATION_OPTIONS[t].length, t).toBeGreaterThan(2);
  });
  it('ECG, thoraxfoto en echo dragen het beeld als gegevens: strook, scène en metingen', () => {
    const r = runUntil('V6', [{ t: 60, action: lab('ecg') }, { t: 60, action: lab('cxr') }, { t: 60, action: lab('echo') }], 70);
    const [ecg, cxr, echo] = (['ecg', 'cxr', 'echo'] as const).map((t) => results(r).find((l) => l.test === t)!);
    expect(ecg!.ecg?.rhythm).toBe('sinus');
    expect(cxr!.cxr?.atelectasis).toBe(true);
    for (const k of ['lvedd', 'lvef', 'tapse', 'vci', 'vciVar', 'effusion']) expect(Number.isFinite(echo!.values[k]), k).toBe(true);
  });
});

describe('C2: elke interpretatie wordt vastgelegd en staat in de tijdlijn', () => {
  const script: Step[] = [{ t: 60, action: lab('ecg') }, { t: 160, action: interpret(1, ['boezemfibrilleren'], 'onregelmatig, geen P-toppen') }];
  it('V5: de lezing staat in het logboek, in het runlog en in de tijdlijn van de debrief', () => {
    const r = runUntil('V5', script, 170);
    const entry = r.log.find((e) => e.kind === 'interpretatie');
    expect(entry?.t).toBe(160);
    expect(entry?.text).toMatch(/Interpretatie ECG \(afgenomen .+\): Boezemfibrilleren — onregelmatig, geen P-toppen/);
    expect(r.runlog.actions.some((a) => a.action.type === 'interpret')).toBe(true);
    const s = scoreRun(sc('V5'), r);
    const d = buildDebrief(sc('V5'), r, s);
    expect(d.events.some((e) => e.kind === 'interpretatie' && e.t === 160)).toBe(true);
    expect(d.interpretations[0]?.note).toBe('onregelmatig, geen P-toppen');
  });
  it('een run met interpretaties speelt identiek opnieuw af', () => {
    const a = playScript(sc('V5'), [...script, ...goodScript('V5').filter((x) => x.t > 160 && x.action.type !== 'interpret')]);
    const b = playScript(sc('V5'), a.runlog.actions.map((x) => ({ t: x.t, action: x.action })));
    expect(a.runlog.outcome_hash).not.toBeNull();
    expect(b.runlog.outcome_hash).toBe(a.runlog.outcome_hash);
  });
  it('een interpretatie van een uitslag die er nog niet is, wordt gemeld en niet beoordeeld', () => {
    const r = runUntil('V5', [{ t: 60, action: lab('ecg') }, { t: 100, action: interpret(1, ['boezemfibrilleren']) }], 200);
    expect(r.log.find((e) => e.t === 100 && e.kind === 'waarschuwing')?.text).toMatch(/niet beschikbaar/);
    const s = scoreRun(sc('V5'), r);
    expect(s.interpretations).toEqual([]);
    expect(s.uninterpreted.map((u) => u.test)).toEqual(['ecg']);
    expect(s.expected.find((e) => e.id === 'herkenning')?.status).not.toBe('op tijd');
  });
  it('de goede voorbeeldruns interpreteren elke uitslag die binnenkomt, en allemaal juist', () => {
    for (const x of RUN_SCRIPTS.filter((y) => y.kind === 'goed')) {
      const s = scoreRun(sc(x.scenario), playScript(sc(x.scenario), x.actions));
      expect(s.uninterpreted, x.id).toEqual([]);
      for (const i of s.interpretations) expect(i.verdict, `${x.id} uitslag ${i.labId}`).toBe('juist');
    }
  });
});

describe('C3: de debrief beoordeelt de lezing tegen de toestand op het moment van afname', () => {
  it('V5: het ECG van vóór de cardioversie is boezemfibrilleren, ook als de patiënt al in sinusritme is', () => {
    const steps = [...withoutInterpretations(goodScript('V5')), { t: 320, action: interpret(2, ['boezemfibrilleren']) }, { t: 330, action: interpret(2, ['sinusritme']) }];
    const r = runUntil('V5', steps, 340);
    expect(r.snap.rhythm).toBe('sinus');
    const s = scoreRun(sc('V5'), r);
    expect(s.interpretations.map((i) => i.verdict)).toEqual(['juist', 'onjuist']);
    expect(s.expected.find((e) => e.id === 'herkenning')?.status).toBe('op tijd');
    const d = buildDebrief(sc('V5'), r, s);
    expect(d.interpretations[1]?.truth).toBe('Boezemfibrilleren');
    expect(d.interpretations[1]?.feedback).toMatch(/Gemist: boezemfibrilleren; niet passend bij de uitslag: sinusritme/i);
  });
  it('V6: de thoraxfoto toont de verdichting; pneumothorax of "geen afwijkingen" past niet', () => {
    const verdict = (answers: string[]) => {
      const r = runUntil('V6', [{ t: 60, action: lab('cxr') }, { t: 970, action: interpret(1, answers) }], 975);
      expect(r.status).toBe('running');
      return scoreRun(sc('V6'), r).interpretations[0]?.verdict;
    };
    expect(verdict(['atelectase'])).toBe('juist');
    expect(verdict(['atelectase', 'pleuravocht'])).toBe('juist');
    expect(verdict(['atelectase', 'pneumothorax'])).toBe('deels juist');
    expect(verdict(['pneumothorax'])).toBe('onjuist');
    expect(verdict(['geen_afwijkingen'])).toBe('onjuist');
  });
  it('V2: de herkenning vraagt het pericardvocht; tamponadefysiologie volgt de druk in het pericard', () => {
    const early = runUntil('V2', [{ t: 100, action: lab('echo') }], 105).labsPending[0]!.key!;
    const late = runUntil('V2', [{ t: 400, action: lab('echo') }], 405).labsPending[0]!.key!;
    expect(early.truth).toContain('pericardvocht');
    expect(early.truth).not.toContain('tamponadefysiologie');
    expect(late.truth).toEqual(expect.arrayContaining(['pericardvocht', 'tamponadefysiologie']));
    const status = (answers: string[]) => {
      const r = runUntil('V2', [{ t: 400, action: lab('echo') }, { t: 1010, action: interpret(1, answers) }], 1015);
      return scoreRun(sc('V2'), r).expected.find((e) => e.id === 'herkenning')?.status;
    };
    expect(status(['pericardvocht', 'tamponadefysiologie'])).toBe('op tijd');
    expect(status(['tamponadefysiologie'])).not.toBe('op tijd');
  });
  it('K6: onder pacing is het onderliggende AV-blok verdedigbaar maar telt het niet als herkenning', () => {
    const steps: Step[] = [{ t: 50, action: { type: 'pacing_set', mode: 'DDD', rate: 140 } }, { t: 60, action: lab('ecg') }, { t: 160, action: interpret(1, ['totaal_av_blok']) }];
    const r = runUntil('K6', steps, 170);
    const key = r.labs[0]!.key!;
    expect(key.truth).toEqual(['gepacet']);
    expect(key.neutral).toContain('totaal_av_blok');
    const s = scoreRun(sc('K6'), r);
    expect(s.interpretations[0]?.verdict).toBe('deels juist');
    expect(s.expected.find((e) => e.id === 'herkenning')?.status).not.toBe('op tijd');
    // The good script takes the strip before pacing: recognised on time.
    expect(scoreRun(sc('K6'), playScript(sc('K6'), goodScript('K6'))).expected.find((e) => e.id === 'herkenning')?.status).toBe('op tijd');
  });
});

describe('C3: grenswaarden en gemengde beelden', () => {
  const mp = new ScenarioRunner(sc('V1')).mp;
  const abg = (ph: number, pco2: number, be: number, extra: Record<string, number> = {}) => abgKey({ ph, pco2, be, po2: 95, lactate: 1, hb: 13, ...extra }, mp);
  const v = (key: InterpretationKey, answers: string[]) => judge(key, answers).verdict;
  it('bloedgas: een duidelijke metabole acidose; "normaal" past niet', () => {
    const k = abg(7.25, 40, -8);
    expect(k.truth).toEqual(['metabole_acidose']);
    expect(v(k, ['metabole_acidose'])).toBe('juist');
    expect(v(k, ['normaal_zuurbase'])).toBe('onjuist');
  });
  it('bloedgas: gemengd respiratoir en metabool: beide horen erbij', () => {
    expect(abg(7.2, 60, -8).truth).toEqual(['metabole_acidose', 'respiratoire_acidose']);
  });
  it('bloedgas: acidemie zonder duidelijk afwijkende pCO2 of BE: beide lezingen tellen', () => {
    const k = abg(7.33, 46, -2);
    expect(k.either).toEqual([['metabole_acidose', 'respiratoire_acidose']]);
    expect(v(k, ['metabole_acidose'])).toBe('juist');
    expect(v(k, ['respiratoire_acidose'])).toBe('juist');
    expect(v(k, ['normaal_zuurbase'])).toBe('onjuist');
  });
  it('bloedgas: normale pH met duidelijk afwijkende pCO2 en BE is gecompenseerd, niet normaal', () => {
    const k = abg(7.4, 30, -6);
    expect(k.either).toEqual([['metabole_acidose', 'respiratoire_alkalose']]);
    expect(v(k, ['metabole_acidose'])).toBe('juist');
    expect(v(k, ['normaal_zuurbase'])).toBe('onjuist');
  });
  it('bloedgas: een waarde binnen de meetfout van de grens is verdedigbaar, niet verplicht', () => {
    const k = abg(7.4, 40, 0, { lactate: mp.lab.ref.lactateHigh + 0.05 });
    expect(k.truth).toEqual(['normaal_zuurbase']);
    expect(k.neutral).toContain('verhoogd_lactaat');
    expect(v(k, ['normaal_zuurbase'])).toBe('juist');
    expect(v(k, ['normaal_zuurbase', 'verhoogd_lactaat'])).toBe('juist');
  });
  it('stolling: een lange APTT alleen past bij heparine of een factortekort; "normaal" past niet', () => {
    const r = mp.lab.ref;
    const k = coagKey({ act: r.actHigh * 0.9, aptt: r.apttHigh * 1.5, inr: r.inrHigh * 0.9, fib: r.fibLow * 1.5, plt: r.pltLow * 1.5 }, mp);
    expect(k.either).toEqual([['heparine_effect', 'factortekort']]);
    expect(v(k, ['factortekort'])).toBe('juist');
    expect(v(k, ['normale_stolling'])).toBe('onjuist');
  });
  it('stolling: alleen grenswaarden: "normaal" of de afwijking, allebei goed', () => {
    const r = mp.lab.ref;
    const k = coagKey({ act: r.actHigh, aptt: r.apttHigh * 0.8, inr: 1, fib: r.fibLow * 1.5, plt: r.pltLow }, mp);
    expect(k.truth).toEqual([]);
    expect(v(k, ['normale_stolling'])).toBe('juist');
    expect(v(k, ['trombocytopenie'])).toBe('juist');
    expect(v(k, ['laag_fibrinogeen'])).toBe('onjuist');
  });
  it('ECG: frequentie rond de grens, pacing en compressies', () => {
    const hi = mp.alarm.hrHigh;
    expect(ecgKey('sinus', hi * 0.99, false, false, false, mp).either).toEqual([['sinusritme', 'sinustachycardie']]);
    const tachy = ecgKey('sinus', hi * 1.2, false, false, false, mp);
    expect(tachy.truth).toEqual(['sinustachycardie']);
    expect(v(tachy, ['sinusritme'])).toBe('deels juist');
    const paced = ecgKey('avb3', 120, true, false, false, mp);
    expect(paced.truth).toEqual(['gepacet']);
    expect(v(paced, ['totaal_av_blok'])).toBe('deels juist');
    const cpr = ecgKey('vf', 0, false, false, true, mp);
    expect(v(cpr, ['ventrikelfibrilleren'])).toBe('juist');
    expect(v(cpr, ['asystolie'])).toBe('onjuist');
  });
});

describe('C4: strook, beeld en metingen volgen de toestand', () => {
  it('ECG: ritme, pacing en ischemie zoals op het moment van afname', () => {
    const v5 = runUntil('V5', [{ t: 60, action: lab('ecg') }], 70);
    expect(v5.labsPending[0]?.ecg?.rhythm).toBe('af');
    const after = runUntil('V5', [...withoutInterpretations(goodScript('V5')), { t: 320, action: lab('ecg') }], 330);
    expect(results(after).find((l) => l.sampledAt === 320)?.ecg?.rhythm).toBe('sinus');
    const k6 = runUntil('K6', [{ t: 50, action: lab('ecg') }, { t: 70, action: { type: 'pacing_set', mode: 'DDD', rate: 140 } }, { t: 90, action: lab('ecg') }], 100);
    const [before, paced] = results(k6);
    expect(before?.ecg).toMatchObject({ rhythm: 'avb3', paced: false });
    expect(paced?.ecg).toMatchObject({ paced: true, pacing: 'DDD' });
    const isch = runUntil('V5', [], 30);
    isch.patient.ischemia = 0.9;
    isch.act(lab('ecg'));
    isch.step();
    const st = isch.labsPending[0]!;
    expect(st.ecg?.ischemia).toBe(true);
    expect(st.key?.truth).toContain('st_afwijkingen');
  });
  it('thoraxfoto: wat in de patiënt zit en wat de longen doen', () => {
    const v6 = runUntil('V6', [{ t: 60, action: lab('cxr') }], 70).labsPending[0]!.cxr!;
    expect(v6).toMatchObject({ tube: false, atelectasis: true, side: 'links', congestion: false, sternotomy: true });
    const v8 = runUntil('V8', [{ t: 10, action: lab('cxr') }], 20).labsPending[0]!.cxr!;
    expect(v8.tube).toBe(true);
  });
  it('echo bij tamponade: de ventrikels worden kleiner, het vocht neemt toe en de collaps verschijnt', () => {
    const echo = (t: number) => runUntil('V2', [{ t, action: lab('echo') }], t + 5).labsPending[0]!;
    const [a, b] = [echo(100), echo(700)];
    expect(b.values.lvedd).toBeLessThan(a.values.lvedd as number);
    expect(b.values.effusion).toBeGreaterThan(a.values.effusion as number);
    expect(b.values.vci).toBeGreaterThanOrEqual(a.values.vci as number);
    expect(a.text.join(' ')).not.toMatch(/Collaps/);
    expect(b.text.join(' ')).toMatch(/Collaps van het rechter atrium/);
  });
});
