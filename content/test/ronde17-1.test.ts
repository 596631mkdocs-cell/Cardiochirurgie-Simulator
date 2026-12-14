// Ronde 17.1, de patiënt aan bed: overdracht en uitgangssituatie (docs/rondes/ronde-17.md).
// F1 R1–R5 (waarom er gebeld wordt), F2 H1–H9 (voorgeschiedenis, OK-verslag, aanwijzingen), F3 L1–L4 (toegangen en
// lumens), F10 S1–S7 (stoppen en stand-by) en N1–N4 (wat niet mag veranderen). Schermcriteria: apps/web/src/icu en e2e.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ENGINE_VERSION } from '@dsim/physio-engine';
import {
  dossierView, findBlindTerms, handoverView, playScript, prepareRewind, replay, rewindTo, whatIf, prepareWhatIf, ScenarioRunner, ScenarioSchema,
  templateVariables, type RunnerAction, type Scenario,
} from '@dsim/scenario';
import { buildDebrief, scoreRun } from '@dsim/scoring';
import { SCENARIOS, scenarioById } from '../index';
import referentie from './reference/r17-1-referentie.json';
import { R17_3_VRIJGESTELD } from './r17-3-vrij';
import { r17Baseline, r17Entry, r17Runs, R17_VARIANTS } from './r17-1-runs';
import { runKey } from './r6bA1-runs';

const sc = (id: string) => scenarioById(id) as Scenario;
const raw = (id: string) => JSON.parse(readFileSync(new URL(`../scenarios/${id}.json`, import.meta.url), 'utf8')) as Record<string, unknown>;
/** Patient 0 (the case as described), 354 (the play moment) and twenty others. */
const PATIENTS = [0, 354, ...Array.from({ length: 20 }, (_, i) => 1000 + i * 37)];
type Step = { t: number; action: RunnerAction };
const yieldToWorker = () => new Promise((r) => setTimeout(r, 0));
const NORA_STOP: RunnerAction = { type: 'infusion_set', drug: 'noradrenaline', dose: 0 };
const NORA_STANDBY: RunnerAction = { type: 'infusion_set', drug: 'noradrenaline', dose: 0, standby: true };
const nora = (dose: number): RunnerAction => ({ type: 'infusion_set', drug: 'noradrenaline', dose });

/** What a claim in the nurse's reason is about, and the variables that can make it true (R5). */
const CLAIMS: { what: string; words: RegExp; vars: string[] }[] = [
  { what: 'ritme', words: /ritme|frequentie|hartslag|pols|tachy|brady|slagen|extrasystol/i, vars: ['hr', 'rhythm'] },
  { what: 'druk', words: /druk|tensie|MAP\b|CVD/i, vars: ['map', 'sbp', 'dbp', 'cvp', 'pap'] },
  { what: 'drains', words: /drain|bloed|lekt/i, vars: ['drainRate'] },
  { what: 'ademhaling', words: /adem|saturatie|zuurstof|benauwd|kortademig|SpO2/i, vars: ['spo2_display', 'rr', 'sao2'] },
  { what: 'huid', words: /huid|koud|klam|bleek|grauw|marmer/i, vars: ['temp', 'tempPeriph'] },
  { what: 'temperatuur', words: /temperatuur|koorts|warm/i, vars: ['temp'] },
  // Tegenlezing T5: what the model cannot show at the bed is not claimed at all (no variable makes it true).
  { what: 'niet in het model', words: /slijm|plas|urine|diurese|onrust/i, vars: [] },
];
/** A placeholder answers for the claim of its category ("de MAP is {map}" is true by construction). */
const PLACEHOLDER_OF: Record<string, string> = { map: 'druk', cvp: 'druk', pap: 'druk', hr: 'ritme', spo2: 'ademhaling', drain: 'drains', temp: 'temperatuur' };

describe('F1 · R1 elke overdracht heeft vorm, reden en vraag', () => {
  it('R1: elke overdracht heeft vorm, reden en vraag', () => {
    expect(SCENARIOS.length).toBe(11);
    for (const s of SCENARIOS) {
      expect(['telefoon', 'aan_bed'], s.id).toContain(s.handover.form);
      expect(s.handover.reason.length, s.id).toBeGreaterThan(0);
      for (const l of s.handover.reason) expect(l.text.trim().length, s.id).toBeGreaterThan(0);
      expect(s.handover.question.trim().length, s.id).toBeGreaterThan(0);
    }
  });
  it('R1: een casus zonder overdracht laadt niet', () => {
    const { handover: _h, ...rest } = raw('V1');
    expect(ScenarioSchema.safeParse(rest).success).toBe(false);
  });
});

describe('F1 · R2 de tekst volgt de vorm (gegevens)', () => {
  it('R2: telefoon begint met "belt je, omdat", aan bed met "Aan bed vertelt de verpleegkundige"; de vraag staat aan het eind', () => {
    for (const s of SCENARIOS) {
      const v = handoverView(new ScenarioRunner(s));
      if (s.handover.form === 'telefoon') expect(v.opening, s.id).toMatch(new RegExp(`^De verpleegkundige van ${s.patient.bed} belt je, omdat `));
      else expect(v.opening, s.id).toMatch(/^Aan bed vertelt de verpleegkundige /);
      expect(v.question, s.id).toBe(s.handover.question);
      expect(v.paragraphs[v.paragraphs.length - 1], s.id).toBe(s.handover.question);
    }
  });
});

describe('F1 · R3 getallen uit het model, alleen zichtbare variabelen', () => {
  it('R3: elk getal in de reden is wat de monitor op t = 0 toont, afgerond zoals de monitor', () => {
    for (const s of SCENARIOS) {
      for (const v of PATIENTS) {
        const r = new ScenarioRunner(s, { variant: v });
        const d = r.display;
        const want: Record<string, string> = {
          map: String(Math.round(d.map)), hr: String(Math.round(d.hr)), cvp: String(Math.round(d.cvp)), pap: String(Math.round(d.pap)),
          spo2: d.spo2 === null ? '?' : String(Math.round(d.spo2)), temp: d.temp.toFixed(1).replace('.', ','), drain: String(Math.round(d.drainMlH)),
        };
        const view = handoverView(r);
        for (const line of s.handover.reason) {
          let expected = line.text;
          for (const k of templateVariables(line.text)) expected = expected.split(`{${k}}`).join(want[k] ?? `?${k}`);
          expect(view.reason, `${s.id} nr. ${v}`).toContain(expected);
        }
      }
    }
  });
  it('R3: een sjabloon met een variabele die niet aan bed te zien is, laadt niet en noemt de casus', () => {
    const v1 = raw('V1') as { handover: { reason: { text: string }[] } };
    v1.handover.reason[0]!.text += ' De SVR is {svr}.';
    const res = ScenarioSchema.safeParse(v1);
    expect(res.success).toBe(false);
    expect(JSON.stringify(res.error?.issues)).toMatch(/V1.*\{svr\}/);
    // Zichtbaar betekent: op de monitor van deze patiënt. V1 heeft geen PA-lijn, dus {pap} mag niet.
    const v1b = raw('V1') as { handover: { reason: { text: string }[] } };
    v1b.handover.reason[0]!.text += ' PAP {pap}.';
    expect(ScenarioSchema.safeParse(v1b).success).toBe(false);
  });
});

describe('F1 · R5 de reden is waar op t = 0', () => {
  it('R5: elke bewering heeft een voorwaarde op de toestand, of zegt alleen wat de monitor toont', () => {
    for (const s of SCENARIOS) {
      for (const line of s.handover.reason) {
        const own = templateVariables(line.text).map((k) => PLACEHOLDER_OF[k]);
        for (const c of CLAIMS) {
          if (!c.words.test(line.text.replace(/\{\w+\}/g, ''))) continue;
          if (own.includes(c.what)) continue;
          expect(line.when.some((w) => c.vars.includes(w.variable)), `${s.id}: "${line.text}" (${c.what}) zonder voorwaarde`).toBe(true);
        }
      }
    }
  });
  it('R5: elke voorwaarde geldt op t = 0 voor patiënt 0, 354 en twintig andere; de reden toont dan elke zin', () => {
    for (const s of SCENARIOS) {
      for (const v of PATIENTS) {
        const r = new ScenarioRunner(s, { variant: v });
        for (const line of s.handover.reason) for (const c of line.when) expect(r.holdsAtStart(c), `${s.id} nr. ${v}: ${line.text} (${c.variable} ${c.op} ${c.value})`).toBe(true);
        expect(handoverView(r).reasonShown, `${s.id} nr. ${v}`).toBe(s.handover.reason.length);
      }
    }
  });
  it('R5 (mutatie): "het ritme is snel" in V5 faalt, met en zonder voorwaarde', () => {
    const s = structuredClone(sc('V5'));
    s.handover.reason.push({ text: 'Het ritme is snel.', when: [{ variable: 'hr', op: '>', value: 120 }] });
    const r = new ScenarioRunner(s);
    expect(r.holdsAtStart({ variable: 'hr', op: '>', value: 120 })).toBe(false);
    expect(handoverView(r).reasonShown).toBe(s.handover.reason.length - 1);
  });
  it('R5: casussen waarvan de aanleiding later komt (V5, V8, K1, K6, K7) beginnen aan bed; het script verschuift niet', () => {
    for (const id of ['V5', 'V8', 'K1', 'K6', 'K7']) expect(sc(id).handover.form, id).toBe('aan_bed');
    expect(sc('V5').timeline.find((e) => e.log?.includes('175/min'))?.t_s).toBe(40);
    expect(sc('V8').timeline.find((e) => e.log?.includes('vlak'))?.t_s).toBe(40);
  });
});

describe('F2 · H1–H6 voorgeschiedenis, OK-verslag en aanwijzingen', () => {
  it('H1: elke casus heeft voorgeschiedenis en OK-verslag', () => {
    for (const s of SCENARIOS) {
      const h = s.history;
      for (const k of ['conditions', 'medication', 'allergies'] as const) expect(h[k].length, `${s.id}.${k}`).toBeGreaterThan(0);
      expect(h.function.trim(), s.id).not.toBe('');
      for (const k of ['procedure', 'times', 'weaning', 'blood', 'echo', 'particulars', 'transfer'] as const) expect(s.or_report[k].trim(), `${s.id}.${k}`).not.toBe('');
      const d = dossierView(new ScenarioRunner(s));
      expect(d.history.map((x) => x.label)).toEqual(['Ziekten', 'Thuismedicatie', 'Allergieën', 'Functie vóór de operatie']);
      expect(d.report.map((x) => x.label)).toEqual(['Ingreep', 'Tijden', 'Afgaan van de bypass', 'Bloedproducten en protamine', 'Echo aan het eind', 'Bijzonderheden', 'Overdracht naar de IC']);
    }
  });
  it('H3 (tegenlezing T2): wat uit de startstand komt, heet de stand bij de start van de dienst, niet die bij aankomst', () => {
    for (const s of SCENARIOS) {
      const r = new ScenarioRunner(s);
      for (const [k, text] of Object.entries(s.or_report)) {
        if (templateVariables(text).length === 0) continue;
        expect(text, `${s.id} ${k}`).not.toMatch(/aankomst|overgenomen met/i);
      }
      expect(dossierView(r).report.map((x) => x.text).join(' '), s.id).not.toMatch(/bij aankomst \d/i);
    }
  });
  it('H2: de overdracht noemt de voorgeschiedenis in één regel en verwijst naar het verslag', () => {
    for (const s of SCENARIOS) {
      const v = handoverView(new ScenarioRunner(s));
      expect(v.historyLine, s.id).toMatch(/^Voorgeschiedenis: /);
      expect(v.historyLine.includes('\n'), s.id).toBe(false);
      for (const c of s.history.conditions) expect(v.historyLine, s.id).toContain(c);
      expect(v.reportNote, s.id).toMatch(/OK-verslag/);
    }
  });
  it('H3: doses, onderhoud, beademing en temperatuur in het verslag komen uit de startstand (mutatie: andere startdosis)', () => {
    const s = sc('V1');
    expect(templateVariables(s.or_report.transfer)).toEqual(expect.arrayContaining(['dose:noradrenaline', 'dose:propofol', 'vent']));
    const a = dossierView(new ScenarioRunner(s)).report.find((x) => x.label === 'Overdracht naar de IC')!.text;
    expect(a).toContain('noradrenaline 0,06 µg/kg/min');
    const m = structuredClone(s);
    m.patient.initial.infusions.noradrenaline = 0.08;
    const b = dossierView(new ScenarioRunner(m)).report.find((x) => x.label === 'Overdracht naar de IC')!.text;
    expect(b).toContain('noradrenaline 0,08 µg/kg/min');
    expect(b).not.toBe(a);
    // Geen getypt getal voor wat het model kent: de startdoses staan nergens letterlijk in het verslag.
    for (const x of SCENARIOS) {
      const text = Object.values(x.or_report).join(' ');
      for (const [drug, dose] of Object.entries(x.patient.initial.infusions)) {
        expect(new RegExp(`${drug}\\s+${String(dose).replace('.', '[.,]')}\\b`, 'i').test(text), `${x.id}: ${drug} ${dose} getypt`).toBe(false);
      }
    }
  });
  it('H4: niets wat getrokken is: de tekst is voor 21 patiënten gelijk op de getallen van zichtbare variabelen na', () => {
    for (const s of SCENARIOS) {
      const strip = (r: ScenarioRunner) => {
        const h = handoverView(r);
        const d = dossierView(r);
        return [h.opening, h.reason, h.question, h.historyLine, ...d.history.map((x) => x.text), ...d.report.map((x) => x.text)].join('\n').replace(/\d+(,\d+)?/g, '#');
      };
      const base = strip(new ScenarioRunner(s));
      for (const v of PATIENTS.slice(2)) expect(strip(new ScenarioRunner(s, { variant: v })), `${s.id} nr. ${v}`).toBe(base);
    }
  });
  it('H4/H5: geen blinde term, titel of leerdoel in reden, vraag, voorgeschiedenis, verslag en aanwijzingen', () => {
    const allTerms = SCENARIOS.flatMap((s) => s.blind_terms);
    for (const s of SCENARIOS) {
      const r = new ScenarioRunner(s);
      const h = handoverView(r);
      const d = dossierView(r);
      const text = [h.opening, h.reason, h.question, h.historyLine, ...d.history.map((x) => x.text), ...d.report.map((x) => x.text), ...s.clues.map((c) => c.text)].join(' ');
      expect(findBlindTerms(text, allTerms), s.id).toEqual([]);
      expect(text, s.id).not.toContain(s.title);
      for (const o of s.learning_objectives) expect(text, s.id).not.toContain(o);
    }
  });
  it('H6: elke casus noemt aanwijzingen met waarom; elke zin staat letterlijk in voorgeschiedenis of verslag', () => {
    for (const s of SCENARIOS) {
      expect(s.clues.length, s.id).toBeGreaterThan(0);
      const source = [...s.history.conditions, ...s.history.medication, ...s.history.allergies, s.history.function, ...Object.values(s.or_report)].join('\n');
      for (const c of s.clues) {
        expect(source, `${s.id}: ${c.text}`).toContain(c.text);
        expect(c.why.trim().length, s.id).toBeGreaterThan(0);
      }
    }
    const bad = raw('V1') as { clues: { text: string; why: string }[] };
    bad.clues.push({ text: 'Deze zin staat nergens.', why: 'test' });
    expect(ScenarioSchema.safeParse(bad).success).toBe(false);
  });
  it('H6: de aanwijzingen staan na afloop in de debrief, met waarom; tijdens het spelen niet in het logboek', () => {
    const s = sc('V1');
    const r = playScript(s, []);
    expect(r.log.map((l) => l.text).join(' ')).not.toContain(s.clues[0]!.text);
    const d = buildDebrief(s, r, scoreRun(s, r));
    expect(d.clues).toEqual(s.clues.map((c) => ({ text: c.text, why: c.why })));
  });
});

describe('F2 · H8–H9 om een aanwijzing vragen', () => {
  const ask: RunnerAction = { type: 'clue_request' };
  it('H8: één aanwijzing per vraag, op elk niveau; zonder het waarom; geen blinde term', () => {
    for (const level of ['co-assistent', 'aios', 'specialist'] as const) {
      const s = sc('V1');
      const r = new ScenarioRunner(s, { level });
      for (let i = 0; i < s.clues.length + 1; i++) {
        r.act(ask);
        r.step();
      }
      const given = r.cluesGiven();
      expect(given.map((g) => g.text)).toEqual(s.clues.map((c) => c.text));
      const logText = r.log.filter((l) => l.ref === 'aanwijzing').map((l) => l.text);
      expect(logText.length).toBe(s.clues.length + 1);
      expect(logText[0]).toBe(`Aanwijzing: ${s.clues[0]!.text}`);
      expect(logText[logText.length - 1]).toMatch(/geen aanwijzingen meer/i);
      for (const c of s.clues) expect(logText.join(' ')).not.toContain(c.why);
      expect(findBlindTerms(logText.join(' '), s.blind_terms)).toEqual([]);
    }
  });
  it('H9: de vraag staat in het runlog en de debrief; de score verandert niet', () => {
    const s = sc('V1');
    const script: Step[] = [{ t: 100, action: ask }, { t: 252, action: ask }];
    const a = playScript(s, script);
    const b = playScript(s, []);
    expect(a.runlog.actions.filter((x) => x.action.type === 'clue_request').map((x) => x.t)).toEqual([100, 252]);
    const sa = scoreRun(s, a);
    const sb = scoreRun(s, b);
    expect(sa.total).toBe(sb.total);
    expect(sa.expected.map((e) => e.status)).toEqual(sb.expected.map((e) => e.status));
    expect(a.runlog.outcome_hash).toBe(b.runlog.outcome_hash);
    const d = buildDebrief(s, a, sa);
    expect(d.clueRequests.map((x) => x.text)).toEqual(['Aanwijzing gevraagd om 1:40', 'Aanwijzing gevraagd om 4:12']);
  });
  it('H9: replay, terugzetten en wat als blijven exact met een vraag om een aanwijzing', () => {
    const s = sc('V1');
    const a = playScript(s, [{ t: 100, action: ask }, { t: 200, action: { type: 'fluid_bolus', fluid: 'kristalloid', volumeMl: 500, durationS: 600 } }]);
    const log = JSON.parse(JSON.stringify(a.runlog));
    expect(replay(s, log).identical).toBe(true);
    const prep = prepareRewind(s, log);
    expect(prep.ok).toBe(true);
    if (!prep.ok) return;
    const back = rewindTo(prep.source, 150);
    expect(back.ok && back.runner.cluesGiven().length).toBe(1);
    const w = prepareWhatIf(s, log);
    expect(w.ok).toBe(true);
    if (!w.ok) return;
    // Zonder de vraag om een aanwijzing: hetzelfde beloop.
    const v = whatIf(w.base, { kind: 'weglaten', index: 0 });
    expect(v.ok).toBe(true);
    if (v.ok) expect(v.runner.trend).toEqual(v.original.trend);
  });
});

/** Which channel or start value a kind of access stands for (L1). */
const KIND_MODEL: Record<string, (s: Scenario) => boolean> = {
  arterielijn: (s) => s.monitor.channels.includes('abp'),
  cvc: (s) => s.monitor.channels.includes('cvp'),
  pac: (s) => s.monitor.channels.includes('pap'),
  la_lijn: (s) => s.monitor.channels.includes('lap'),
  pacedraden: (s) => !!s.patient.initial.pacingWires,
  drain: (s) => s.patient.initial.drainMlH !== undefined,
  tube: (s) => s.patient.initial.ventilation.mode === 'mechanical',
};

describe('F3 · L1–L4 toegangen en lumens', () => {
  it('L1: toegangen kloppen met het model, in beide richtingen', () => {
    for (const s of SCENARIOS) {
      for (const [kind, has] of Object.entries(KIND_MODEL)) expect(s.access.some((a) => a.kind === kind), `${s.id} ${kind}`).toBe(has(s));
    }
  });
  it('L1 (mutatie): één regel weg geeft een fout met casus en soort', () => {
    const v1 = raw('V1') as { access: { kind: string }[] };
    v1.access = v1.access.filter((a) => a.kind !== 'arterielijn');
    const res = ScenarioSchema.safeParse(v1);
    expect(res.success).toBe(false);
    expect(JSON.stringify(res.error?.issues)).toMatch(/V1.*arterielijn/);
    const v6 = raw('V6') as { access: { id: string; kind: string; site: string; lumens: string[] }[] };
    v6.access.push({ id: 'tube', kind: 'tube', site: 'mond', lumens: [] });
    expect(JSON.stringify(ScenarioSchema.safeParse(v6).error?.issues)).toMatch(/V6.*tube/);
  });
  it('L2: één bron voor lijnen: wat het onderzoek over lijnen zegt, komt uit de toegangen', () => {
    const s = structuredClone(sc('V1'));
    expect(new ScenarioRunner(s).findingsLines()).toEqual({ cvc: true, pac: false, la: false, drains: true });
    s.access = s.access.filter((a) => a.kind !== 'drain');
    expect(new ScenarioRunner(s).findingsLines().drains).toBe(false);
    expect(new ScenarioRunner(sc('K1')).findingsLines()).toEqual({ cvc: true, pac: true, la: false, drains: true });
  });
  it('L3: elke startpomp en het onderhoud staan op een eigen lumen dat bestaat', () => {
    for (const s of SCENARIOS) {
      const r = new ScenarioRunner(s);
      const want = [...Object.entries(s.patient.initial.infusions).filter(([, d]) => d > 0).map(([k]) => k), ...(s.patient.initial.maintenanceMlH ? ['onderhoud'] : [])];
      const used = want.map((k) => r.lumenOf(k));
      for (const [i, k] of want.entries()) expect(used[i], `${s.id} ${k}`).toBeTruthy();
      expect(new Set(used).size, s.id).toBe(used.length);
      const all = s.access.flatMap((a) => a.lumens.map((l) => `${a.id}/${l}`));
      for (const u of used) expect(all, s.id).toContain(u);
    }
    const bad = raw('V1') as { pump_lumens: Record<string, string> };
    bad.pump_lumens.noradrenaline = 'cvc/bestaat-niet';
    expect(JSON.stringify(ScenarioSchema.safeParse(bad).error?.issues)).toMatch(/V1.*noradrenaline/);
  });
  it('L4: een nieuw middel krijgt het eerste vrije lumen; zonder vrij lumen loopt het toch, zonder lumen', () => {
    const s = sc('V1');
    const r = new ScenarioRunner(s);
    const free = s.access.flatMap((a) => a.lumens.map((l) => `${a.id}/${l}`)).filter((k) => !Object.values(s.pump_lumens).includes(k));
    expect(free.length).toBe(1);
    r.act({ type: 'infusion_set', drug: 'dobutamine', dose: 5 });
    r.act({ type: 'infusion_set', drug: 'milrinon', dose: 0.3 });
    r.step();
    expect(r.lumenOf('dobutamine')).toBe(free[0]);
    expect(r.lumenOf('milrinon')).toBe(null);
    r.runFor(600);
    expect(r.snap.infusions.milrinon).toBe(0.3);
    expect(r.lumenOf('milrinon')).toBe(null);
    // Stoppen geeft het lumen vrij; stand-by houdt het vast.
    r.act({ type: 'infusion_set', drug: 'dobutamine', dose: 0 });
    r.act(NORA_STANDBY);
    r.runFor(60);
    expect(r.lumenOf('dobutamine')).toBe(null);
    expect(r.lumenOf('noradrenaline')).toBe(s.pump_lumens.noradrenaline);
    // Tegenlezing R17.1 B T5 (A511, vervangt A474): het vrijgekomen lumen gaat meteen naar milrinon, dat zonder lumen liep;
    // een volgend nieuw middel krijgt er dan geen.
    expect(r.lumenOf('milrinon')).toBe(free[0]);
    r.act({ type: 'infusion_set', drug: 'vasopressine', dose: 0.02 });
    r.step();
    expect(r.lumenOf('vasopressine')).toBe(null);
  });
});


describe('F10 · S1–S8 stoppen en stand-by', () => {
  it('S1: stand-by is voor de patiënt stoppen: bit voor bit gelijk tot er iets anders gebeurt', () => {
    for (const id of ['V1', 'K7']) {
      const s = sc(id);
      const drug = Object.keys(s.patient.initial.infusions)[0] as 'noradrenaline';
      const a = playScript(s, [{ t: 60, action: { type: 'infusion_set', drug, dose: 0 } }], { maxSeconds: 600 });
      const b = playScript(s, [{ t: 60, action: { type: 'infusion_set', drug, dose: 0, standby: true } }], { maxSeconds: 600 });
      // De runner weet dat het een stand-by is (de pomp bewaart de dosis); de patiënt merkt het verschil niet.
      expect(b.standbyDose(drug), id).toBe(s.patient.initial.infusions[drug]);
      expect(a.standbyDose(drug), id).toBe(null);
      expect(b.trend, id).toEqual(a.trend);
      expect(b.snap, id).toEqual(a.snap);
      expect(b.runlog.outcome_hash, id).toBe(a.runlog.outcome_hash);
      const stopAt = b.orders[0]!.readyAt;
      expect(stopAt - 60, id).toBe(a.orders[0]!.readyAt - 60);
      expect(stopAt - 60, id).toBe(b.mp.order.infusionStop);
    }
  });
  it('S1 (mutatie): stoppen 10 s later geeft een andere uitkomst', () => {
    const s = sc('V1');
    const a = playScript(s, [{ t: 60, action: NORA_STANDBY }], { maxSeconds: 600 });
    const b = playScript(s, [{ t: 70, action: NORA_STOP }], { maxSeconds: 600 });
    expect(b.runlog.outcome_hash).not.toBe(a.runlog.outcome_hash);
  });
  it('S2: hervatten gaat als een wijziging (30 s), op de dosis van vóór de stand-by; na stoppen is starten een nieuwe spuit', () => {
    const s = sc('V1');
    const r = new ScenarioRunner(s);
    r.act(NORA_STANDBY);
    r.runFor(60);
    expect(r.snap.infusions.noradrenaline ?? 0).toBe(0);
    expect(r.standbyDose('noradrenaline')).toBe(0.06);
    const plan = r.planOrder(nora(0.06))!;
    expect(plan.kind).toBe('infuus_hervat');
    expect(plan.readyAt - r.t).toBe(r.mp.order.infusionChange);
    expect(plan.label).toBe('Noradrenaline hervat (0,06 µg/kg/min)');
    expect(r.planOrder(nora(0.1))!.kind).toBe('infuus_hervat');
    r.act(nora(0.06));
    r.runFor(r.mp.order.infusionChange + 2);
    expect(r.snap.infusions.noradrenaline).toBe(0.06);
    expect(r.standbyDose('noradrenaline')).toBe(null);
    // Na stoppen: een nieuwe spuit (180 s).
    const q = new ScenarioRunner(s);
    q.act(NORA_STOP);
    q.runFor(60);
    const p2 = q.planOrder(nora(0.06))!;
    expect(p2.kind).toBe('infuus_nieuw');
    expect(p2.readyAt - q.t).toBe(q.mp.order.infusionNew);
    expect(p2.label).toMatch(/nieuwe spuit/);
  });
  it('S3: heen en terug: stand-by → hervatten → stand-by → stoppen → starten', () => {
    const s = sc('V1');
    const r = new ScenarioRunner(s);
    const kinds: string[] = [];
    const step = (a: RunnerAction) => { kinds.push(r.planOrder(a)!.kind); r.act(a); r.runFor(200); };
    step(NORA_STANDBY);
    expect(r.standbyDose('noradrenaline')).toBe(0.06);
    step(nora(0.06));
    expect(r.standbyDose('noradrenaline')).toBe(null);
    expect(r.snap.infusions.noradrenaline).toBe(0.06);
    step(NORA_STANDBY);
    expect(r.standbyDose('noradrenaline')).toBe(0.06);
    step(NORA_STOP);
    expect(r.standbyDose('noradrenaline')).toBe(null);
    expect(r.lumenOf('noradrenaline')).toBe(null);
    step(nora(0.06));
    expect(kinds).toEqual(['infuus_standby', 'infuus_hervat', 'infuus_standby', 'infuus_stop', 'infuus_nieuw']);
    expect(r.snap.infusions.noradrenaline).toBe(0.06);
  });
  it('S3: een ingetrokken stand-by is geen stand-by meer', () => {
    const r = new ScenarioRunner(sc('V1'));
    r.act(NORA_STANDBY);
    r.step();
    expect(r.standbyDose('noradrenaline')).toBe(0.06);
    r.act({ type: 'order_cancel', orderId: r.orders[0]!.id });
    r.step();
    expect(r.standbyDose('noradrenaline')).toBe(null);
    expect(r.planOrder(nora(0.1))!.kind).toBe('infuus_wijzigen');
  });
  it('S2 (tegenlezing T1): stand-by na een wijziging die wordt ingetrokken, bewaart de dosis waarop de pomp liep', () => {
    const r = new ScenarioRunner(sc('V1'));
    r.act(nora(0.2));
    r.step();
    r.act(NORA_STANDBY);
    r.step();
    r.act({ type: 'order_cancel', orderId: r.orders[0]!.id });
    r.step();
    expect(r.standbyDose('noradrenaline')).toBe(0.06);
    r.runFor(100);
    expect(r.snap.infusions.noradrenaline ?? 0).toBe(0);
    expect(r.standbyDose('noradrenaline')).toBe(0.06);
    expect(r.planOrder(nora(0.06))!.label).toMatch(/hervat \(0,06/);
  });
  it('S3 (tegenlezing T3): stand-by en stop intrekken, in beide volgordes: de pomp loopt zonder stand-by', () => {
    for (const order of [[0, 1], [1, 0]]) {
      const r = new ScenarioRunner(sc('V1'));
      r.act(NORA_STANDBY);
      r.act(NORA_STOP);
      r.step();
      const ids = r.orders.map((o) => o.id);
      for (const i of order) {
        r.act({ type: 'order_cancel', orderId: ids[i]! });
        r.step();
      }
      r.runFor(60);
      expect(r.snap.infusions.noradrenaline, `volgorde ${order.join()}`).toBe(0.06);
      expect(r.standbyDose('noradrenaline'), `volgorde ${order.join()}`).toBe(null);
      expect(r.planOrder(nora(0.1))!.kind, `volgorde ${order.join()}`).toBe('infuus_wijzigen');
    }
  });
  // Review R17.1 B1: the kind stays as on main (a change), so that runlogs from main replay; the lumen part of T4 stays.
  it('L4 (tegenlezing T4, herzien na review B1): een ingetrokken nieuw middel, opnieuw opgedragen, krijgt een vrij lumen; de soort blijft als op main', () => {
    const s = sc('V1');
    const r = new ScenarioRunner(s);
    const dobu: RunnerAction = { type: 'infusion_set', drug: 'dobutamine', dose: 5 };
    r.act(dobu);
    r.step();
    const lumen = r.lumenOf('dobutamine');
    expect(lumen).not.toBe(null);
    r.act({ type: 'order_cancel', orderId: r.orders[0]!.id });
    r.step();
    expect(r.lumenOf('dobutamine')).toBe(null);
    expect(r.planOrder(dobu)!.kind).toBe('infuus_wijzigen');
    r.act(dobu);
    r.runFor(400);
    expect(r.snap.infusions.dobutamine).toBe(5);
    expect(r.lumenOf('dobutamine')).toBe(lumen);
  });
  it('S3 (open punt verslag): stand-by op een pomp die niet loopt, geeft geen opdracht en een melding; de patiënt merkt niets', () => {
    const plain = new ScenarioRunner(sc('V1'));
    const r = new ScenarioRunner(sc('V1'));
    r.act({ type: 'infusion_set', drug: 'milrinon', dose: 0, standby: true });
    r.step();
    plain.step();
    expect(r.orders.length).toBe(0);
    expect(r.standbyDose('milrinon')).toBe(null);
    expect(r.log.some((l) => /op stand-by/.test(l.text))).toBe(false);
    expect(r.log.filter((l) => l.kind === 'waarschuwing' && /Stand-by niet uitgevoerd: Milrinon loopt niet/.test(l.text)).length).toBe(1);
    expect(r.runlog.actions.length).toBe(1);
    r.runFor(300);
    plain.runFor(300);
    expect(r.snap).toEqual(plain.snap);
    // A second stand-by on a pump already on stand-by is refused as well; the kept dose stays.
    const q = new ScenarioRunner(sc('V1'));
    q.act(NORA_STANDBY);
    q.runFor(60);
    q.act(NORA_STANDBY);
    q.step();
    expect(q.orders.length).toBe(1);
    expect(q.standbyDose('noradrenaline')).toBe(0.06);
    // A stand-by while a new syringe is pending is an order (the pump is about to run).
    const p = new ScenarioRunner(sc('V1'));
    p.act({ type: 'infusion_set', drug: 'milrinon', dose: 0.3 });
    p.step();
    p.act({ type: 'infusion_set', drug: 'milrinon', dose: 0, standby: true });
    p.step();
    expect(p.orders.length).toBe(2);
    expect(p.standbyDose('milrinon')).toBe(0.3);
  });
  it('S3 (herstel, lezer A, T1/T3/T6): geen stand-by op een pomp die na de wachtende opdrachten niet loopt', () => {
    const refused = (r: ScenarioRunner, drug: string) => r.log.filter((l) => l.kind === 'waarschuwing' && l.text.startsWith(`Stand-by niet uitgevoerd: ${drug}`)).length;
    const MILRI_SB: RunnerAction = { type: 'infusion_set', drug: 'milrinon', dose: 0, standby: true };
    // T1: a stop still waits; a stand-by after it keeps nothing.
    const a = new ScenarioRunner(sc('V1'));
    a.act(NORA_STOP);
    a.step();
    a.act(NORA_STANDBY);
    a.runFor(120);
    expect(a.orders.map((o) => o.kind)).toEqual(['infuus_stop']);
    expect(refused(a, 'Noradrenaline')).toBe(1);
    expect(a.log.some((l) => /Uitgevoerd: Noradrenaline op stand-by/.test(l.text))).toBe(false);
    // T3: a second stand-by within the delay of the first.
    const b = new ScenarioRunner(sc('V1'));
    b.act(NORA_STANDBY);
    b.step();
    b.act(NORA_STANDBY);
    b.runFor(120);
    expect(b.orders.map((o) => o.kind)).toEqual(['infuus_standby']);
    expect(refused(b, 'Noradrenaline')).toBe(1);
    expect(b.standbyDose('noradrenaline')).toBe(0.06);
    // M5: the pump ran, was stopped (carried out), then a stand-by.
    const c = new ScenarioRunner(sc('V1'));
    c.act(NORA_STOP);
    c.runFor(60);
    c.act(NORA_STANDBY);
    c.step();
    expect(c.orders.length).toBe(1);
    expect(refused(c, 'Noradrenaline')).toBe(1);
    // M3: a new syringe ordered and withdrawn, then a stand-by.
    const d = new ScenarioRunner(sc('V1'));
    d.act({ type: 'infusion_set', drug: 'milrinon', dose: 0.3 });
    d.step();
    d.act({ type: 'order_cancel', orderId: d.orders[0]!.id });
    d.step();
    d.act(MILRI_SB);
    d.step();
    expect(d.orders.length).toBe(1);
    expect(refused(d, 'Milrinon')).toBe(1);
  });
  it('S3 (herstel, lezer A, T2): de start intrekken waarop een wachtende stand-by leunt, trekt de stand-by ook in', () => {
    const r = new ScenarioRunner(sc('V1'));
    r.act({ type: 'infusion_set', drug: 'milrinon', dose: 0.3 });
    r.step();
    r.act({ type: 'infusion_set', drug: 'milrinon', dose: 0, standby: true });
    r.step();
    expect(r.standbyDose('milrinon')).toBe(0.3);
    r.act({ type: 'order_cancel', orderId: r.orders[0]!.id });
    r.step();
    r.runFor(300);
    expect(r.orders.map((o) => o.cancelledAt !== null)).toEqual([true, true]);
    expect(r.standbyDose('milrinon')).toBe(null);
    expect(r.log.filter((l) => /^Ingetrokken: Milrinon op stand-by .*de pomp gaat niet lopen/.test(l.text)).length).toBe(1);
    expect(r.log.some((l) => /Uitgevoerd: Milrinon op stand-by/.test(l.text))).toBe(false);
    // The order of a withdrawn order is withdrawn first in the log, then what follows from it.
    const i = r.log.findIndex((l) => /^Ingetrokken: Milrinon 0,3/.test(l.text));
    const j = r.log.findIndex((l) => /^Ingetrokken: Milrinon op stand-by/.test(l.text));
    expect(i).toBeGreaterThanOrEqual(0);
    expect(j).toBeGreaterThan(i);
  });
  it('S7 (herstel, lezer A, T5/T6): in een wat-als-variant volgt orderKindAt het eigen runlog; de geweigerde stand-by staat in het resultaat', () => {
    const r = new ScenarioRunner(sc('V1'));
    r.act({ type: 'infusion_set', drug: 'milrinon', dose: 0, standby: true }); // refused
    r.runFor(30);
    r.act(NORA_STANDBY);
    r.runFor(120);
    r.act(nora(0.06)); // resume
    r.runFor(120);
    r.finish();
    expect([0, 1, 2].map((i) => r.orderKindAt(i))).toEqual(['geweigerd', 'infuus_standby', 'infuus_hervat']);
    const base = prepareWhatIf(sc('V1'), r.runlog);
    if (!base.ok) throw new Error(base.reason);
    const left = whatIf(base.base, { kind: 'weglaten', index: 0 });
    if (!left.ok) throw new Error(left.reason);
    expect(left.runner.runlog.actions.length).toBe(2);
    expect([0, 1].map((i) => left.runner.orderKindAt(i))).toEqual(['infuus_standby', 'infuus_hervat']);
    // Without the stand-by the resume is an ordinary change in the variant: its flag names what it was in the run.
    const noSb = whatIf(base.base, { kind: 'weglaten', index: 1 });
    if (!noSb.ok) throw new Error(noSb.reason);
    const f2 = noSb.flags.filter((f) => f.index === 2);
    expect(f2.length).toBeGreaterThan(0);
    for (const f of f2) expect(f.text).toBe('noradrenaline hervat (0,06)');
    const moved = whatIf(base.base, { kind: 'verplaatsen', index: 0, step: r.runlog.actions[0]!.step + 10 });
    if (!moved.ok) throw new Error(moved.reason);
    expect(moved.changeResult?.variant?.join(' ')).toMatch(/Stand-by niet uitgevoerd: Milrinon loopt niet/);
    expect(moved.changeResult?.original.join(' ')).toMatch(/Stand-by niet uitgevoerd: Milrinon loopt niet/);
  });
  it('S3 (herstel, lezer B, T1/T4/T6/T8): stop dan stand-by op elk moment, een andere wachtende pomp, iNO en een dosis bij stand-by', () => {
    const msgs = (r: ScenarioRunner) => r.log.filter((l) => l.kind === 'waarschuwing' && l.text.startsWith('Stand-by niet uitgevoerd')).map((l) => l.text);
    // T1: stop at 60 s; a stand-by 14, 15 and 16 s later (the stop is carried out at 75 s) is refused every time.
    for (const dt of [14, 15, 16]) {
      const r = new ScenarioRunner(sc('V1'));
      r.runFor(60);
      r.act(NORA_STOP);
      r.runFor(dt);
      r.act(NORA_STANDBY);
      r.runFor(120);
      expect(r.orders.map((o) => o.kind), `${dt} s`).toEqual(['infuus_stop']);
      expect(msgs(r), `${dt} s`).toEqual(['Stand-by niet uitgevoerd: Noradrenaline loopt niet.']);
    }
    // T4 (M7): another pump that waits does not make this one run.
    const o = new ScenarioRunner(sc('V1'));
    o.act({ type: 'infusion_set', drug: 'dobutamine', dose: 5 });
    o.step();
    o.act({ type: 'infusion_set', drug: 'milrinon', dose: 0, standby: true });
    o.step();
    expect(o.orders.length).toBe(1);
    expect(msgs(o)).toEqual(['Stand-by niet uitgevoerd: Milrinon loopt niet.']);
    // T8: a pump already on stand-by says so.
    const q = new ScenarioRunner(sc('V1'));
    q.act(NORA_STANDBY);
    q.runFor(60);
    q.act(NORA_STANDBY);
    q.step();
    expect(msgs(q)).toEqual(['Stand-by niet uitgevoerd: Noradrenaline staat al op stand-by.']);
    // T6: iNO runs at the ventilator: no stand-by, and it keeps running.
    const n = new ScenarioRunner(sc('V1'));
    n.act({ type: 'infusion_set', drug: 'ino', dose: 20 });
    n.runFor(10);
    n.act({ type: 'infusion_set', drug: 'ino', dose: 0, standby: true });
    n.runFor(60);
    expect(n.snap.infusions.ino).toBe(20);
    expect(msgs(n)).toEqual(['Stand-by niet uitgevoerd: Stikstofmonoxide (iNO) loopt via de ventilator, niet via een pomp.']);
    expect(n.orderKindAt(1)).toBe('geweigerd');
    // T6: a stand-by that carries a dose still stops the pump and keeps the dose it ran at.
    const d = new ScenarioRunner(sc('V1'));
    d.act({ type: 'infusion_set', drug: 'noradrenaline', dose: 0.2, standby: true });
    d.runFor(60);
    expect(d.snap.infusions.noradrenaline ?? 0).toBe(0);
    expect(d.standbyDose('noradrenaline')).toBe(0.06);
  });
  it('S6 (open punt verslag): de runner weet per handeling uit het runlog welke opdracht ze werd', () => {
    const r = new ScenarioRunner(sc('V1'));
    r.act(NORA_STANDBY);
    r.runFor(120);
    r.act(nora(0.06));
    r.runFor(60);
    r.act({ type: 'drug_bolus', drug: 'calcium', dose: 10 });
    r.runFor(60);
    expect([0, 1, 2, 3].map((i) => r.orderKindAt(i))).toEqual(['infuus_standby', 'infuus_hervat', 'bolus', null]);
  });
  it('S5: voor de herkenning is stand-by stoppen en hervatten het zetten van die dosis', () => {
    const k7 = sc('K7');
    const stop = scoreRun(k7, playScript(k7, [{ t: 120, action: { type: 'infusion_set', drug: 'adrenaline', dose: 0 } }]));
    const sb = scoreRun(k7, playScript(k7, [{ t: 120, action: { type: 'infusion_set', drug: 'adrenaline', dose: 0, standby: true } }]));
    const e = (x: typeof stop) => x.expected.find((y) => y.id === 'catecholamines_omlaag');
    expect(e(sb)?.status).toBe(e(stop)?.status);
    expect(e(sb)?.at).toBe(120);
    const v1 = sc('V1');
    const up = scoreRun(v1, playScript(v1, [{ t: 100, action: NORA_STANDBY }, { t: 200, action: nora(0.2) }]));
    expect(up.harmful.map((h) => h.id)).toContain('vasopressor_zonder_vulling');
    const same = scoreRun(v1, playScript(v1, [{ t: 100, action: NORA_STANDBY }, { t: 200, action: nora(0.06) }]));
    expect(same.harmful.map((h) => h.id)).not.toContain('vasopressor_zonder_vulling');
  });
  it('S6: logboek en debrief zeggen "op stand-by" en "hervat (dosis)", niet "gestopt" of "nieuwe spuit"', () => {
    const s = sc('V1');
    const r = playScript(s, [{ t: 100, action: NORA_STANDBY }, { t: 300, action: nora(0.06) }], { maxSeconds: 900 });
    const lines = r.log.filter((l) => /noradrenaline/i.test(l.text)).map((l) => l.text);
    expect(lines.some((x) => /noradrenaline op stand-by/i.test(x))).toBe(true);
    expect(lines.some((x) => /noradrenaline hervat \(0,06 µg\/kg\/min\)/i.test(x))).toBe(true);
    for (const x of lines) expect(x).not.toMatch(/gestopt|stoppen|nieuwe spuit/i);
    const d = buildDebrief(s, r, scoreRun(s, r));
    const orders = d.orders.map((o) => o.label).join(' | ');
    expect(orders).toMatch(/Noradrenaline op stand-by/);
    expect(orders).toMatch(/Noradrenaline hervat \(0,06 µg\/kg\/min\)/);
    expect(orders).not.toMatch(/gestopt|stoppen|nieuwe spuit/i);
  });
  it('S7: een runlog met stand-by speelt exact na; terugzetten en wat als werken erop', () => {
    const s = sc('V1');
    const a = playScript(s, [{ t: 100, action: NORA_STANDBY }, { t: 300, action: nora(0.06) }, { t: 400, action: { type: 'lab_request', test: 'abg' } }]);
    const log = JSON.parse(JSON.stringify(a.runlog));
    expect(log.actions[0].action).toEqual(NORA_STANDBY);
    expect(replay(s, log).identical).toBe(true);
    const prep = prepareRewind(s, log);
    expect(prep.ok).toBe(true);
    if (!prep.ok) return;
    // Terugzetten na de stand-by en het hervatten, en dezelfde handelingen opnieuw: exact dezelfde run.
    const back = rewindTo(prep.source, 350);
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    const r = back.runner;
    expect(r.standbyDose('noradrenaline')).toBe(null);
    while (r.status === 'running') {
      if (r.t === 400) r.act({ type: 'lab_request', test: 'abg' });
      r.step();
      if (r.t > s.end_conditions.time_limit_s + 3600) break;
    }
    if (r.status === 'running') r.finish('beëindigd');
    expect(r.runlog.outcome_hash).toBe(a.runlog.outcome_hash);
    // Terugzetten tussen stand-by en hervatten: de pomp staat op stand-by.
    const mid = rewindTo(prep.source, 200);
    expect(mid.ok && mid.runner.standbyDose('noradrenaline')).toBe(0.06);
    const w = prepareWhatIf(s, log);
    expect(w.ok).toBe(true);
    if (!w.ok) return;
    // Het onderzoek weglaten verandert het beloop niet; de stand-by later zetten wel.
    const left = whatIf(w.base, { kind: 'weglaten', index: 2 });
    expect(left.ok).toBe(true);
    if (left.ok) expect(left.runner.trend).toEqual(left.original.trend.slice(0, left.runner.trend.length));
    const moved = whatIf(w.base, { kind: 'verplaatsen', index: 0, step: 150 });
    expect(moved.ok).toBe(true);
    if (moved.ok) expect(moved.runner.trend).not.toEqual(moved.original.trend);
    // Een stand-by heeft geen dosis om te veranderen.
    const dose = whatIf(w.base, { kind: 'dosis', index: 0, value: 0.1 });
    expect(dose.ok).toBe(false);
  });
});

describe('N1–N4 wat niet mag veranderen', () => {
  const ref = referentie as unknown as { commit: string; runs: Record<string, ReturnType<typeof r17Entry>> };
  it('N1: de referentie is vastgelegd op de basis en dekt elke casus, patiëntnummer en voorbeeldrun', () => {
    expect(ref.commit).toBe('0c4205225ba411b3ef79be4205509d297ec61969');
    expect(Object.keys(ref.runs).sort()).toEqual(r17Baseline().map(runKey).sort());
    expect(Object.keys(ref.runs).length).toBe(462);
    expect(R17_VARIANTS).toContain(354);
  });
  // Patiënt 0 en 354 hier; de twaalf vaste nummers van ronde 6 toetst M2 (r6bA1.test.ts) met dezelfde vingerafdruk.
  // `npx vite-node scripts/dev/r17_1_referentie.ts --controle` toetst alle 462.
  for (const v of [0, 354]) {
    it(`N1: voorbeeldruns bit voor bit gelijk aan de referentie: nr. ${v}`, async () => {
      await yieldToWorker();
      // IC 17.3a (beslispunt 5a): K6 has its own escape rate since then; its runs follow the reference of 17.3
      // (ronde17-3.test.ts, N1), which exempts exactly K6. Every other run still equals the reference of 17.1.
      for (const { key, b, run } of r17Runs((x) => x.variant === v && !R17_3_VRIJGESTELD(x))) expect(r17Entry(run), `${key} (${b.play})`).toEqual(ref.runs[key]);
    });
  }
  it('N1: een runlog zonder stand-by heeft geen nieuw veld', () => {
    const r = playScript(sc('V1'), [{ t: 60, action: NORA_STOP }]);
    expect(Object.keys(r.runlog.actions[0]!.action).sort()).toEqual(['dose', 'drug', 'type']);
    expect(Object.keys(r.runlog).sort()).toEqual(['actions', 'created', 'dt', 'end_reason', 'end_step', 'engine_version', 'format', 'layer', 'level', 'outcome_hash', 'scenario_id', 'scenario_version', 'seed', 'variant']);
  });
  it('N2: de engine blijft 0.6.0', () => {
    expect(ENGINE_VERSION).toBe('0.6.0');
  });
  it('N3 (4a): de scenarioversies blijven gelijk', () => {
    // IC 17.3a (les 27): K6 went to 0.9.0 with its own escape rate; 17.1 itself changed no version.
    expect(Object.fromEntries(SCENARIOS.map((s) => [s.id, s.version]))).toEqual({ V1: '0.8.0', V2: '0.8.0', V3: '0.8.0', V4: '0.8.0', V5: '0.8.0', V6: '0.8.0', V7: '0.9.0', V8: '0.8.0', K1: '0.8.0', K6: '0.9.0', K7: '0.8.0' });
  });
  it('N4: de nieuwe inhoud is placeholder, en de vertragingen komen uit het register', () => {
    for (const s of SCENARIOS) expect(s.clinical_review.validation_status, s.id).toBe('placeholder');
    const src = readFileSync(new URL('../../packages/scenario/src/runner.ts', import.meta.url), 'utf8');
    expect(src).toMatch(/kind = 'infuus_hervat';\s*delay = d\.infusionChange;/);
    expect(src).toMatch(/kind = 'infuus_standby';\s*delay = d\.infusionStop;/);
  });
});
