// F14 (speelmoment IC V1, 2 December 2026): how fast and how long does the blood pressure respond to a crystalloid
// bolus in V1? Only measures; changes nothing in the model.
// Usage: npx vite-node scripts/dev/f14_vocht_V1.ts [--schrijf]
//   --schrijf  also writes docs/kalibratie/F14-vocht-V1.md
//
// The bolus is that of the good example run: 500 mL crystalloid in 10 minutes, started at t = 200 s. Per 30 s from the
// start of the bolus up to 40 minutes later: MAP, CVP and stroke volume, with the bolus and in the same run without it
// (the difference is what the bolus does). Four situations:
//   V1 zoals de casus     with its escalations: the case lets the loss grow (480 s) and decompensate (780 s) only
//                         when too little fluid was given, so with and without the bolus the timeline differs
//   lek, geen escalatie   the ongoing volume loss of the case ("capillair lek" in the story, 12 mL/min from 20 s),
//                         without the later escalations: the response to the bolus itself, with a leak
//   geen lek              no volume loss and no escalations: the response to the bolus alone
//   lek, snel weg         as "lek, geen escalatie", with the crystalloid leaving the circulation as fast as the
//                         register range allows (fluid.kristalloid.tau and f_loss at their bounds): a proxy for more leak
// The end conditions are switched off (no stabilisation, no time limit), so that every run is measured to the end;
// a death still ends a run.
import { writeFileSync } from 'node:fs';
import { defaultRegister } from '../../packages/parameters/src';
import { ScenarioRunner, type Scenario } from '../../packages/scenario/src';
import { scenarioById } from '../../content/index';

const BOLUS_T_S = 200;
const BOLUS_ML = 500;
const BOLUS_DUUR_S = 600;
const INTERVAL_S = 30;
const VENSTER_S = 2400;
/** The escalations of V1 that depend on how much fluid was given. */
const ESCALATIES = ['verlies_neemt_toe', 'decompensatie', 'lek_voorbij'];
/** Moments (min after the start of the bolus) in the summary table. */
const SAMENVATTING_MIN = [1, 5, 10, 20, 40];

interface Meting { t: number; map: number; cvp: number; sv: number }
interface Run { metingen: Meting[]; log: string[]; einde: string }

const kopie = (s: Scenario) => structuredClone(s);

function zonderEinde(s: Scenario): Scenario {
  const c = kopie(s);
  c.mdo = undefined;
  c.end_conditions.stabilized.not_before_s = Number.POSITIVE_INFINITY;
  c.end_conditions.time_limit_s = Number.POSITIVE_INFINITY;
  return c;
}

function zonderEscalatie(s: Scenario): Scenario {
  const c = kopie(s);
  c.timeline = c.timeline.filter((e) => !ESCALATIES.includes(e.id));
  return c;
}

function zonderLek(s: Scenario): Scenario {
  const c = kopie(s);
  for (const ev of c.timeline) ev.actions = ev.actions.map((a) => (a.type === 'perturb' && a.target === 'volume_loss_ml_min' ? { ...a, value: 0 } : a));
  return c;
}

function snelWeg(s: Scenario): Scenario {
  const c = kopie(s);
  const rij = (id: string) => defaultRegister().byId.get(id)?.[0];
  const tau = rij('fluid.kristalloid.tau');
  const loss = rij('fluid.kristalloid.f_loss');
  if (!tau || !loss) throw new Error('register: fluid.kristalloid.* ontbreekt');
  const o = c.population_profile.parameter_overrides as Record<string, number>;
  o['fluid.kristalloid.tau'] = tau.range_low;
  o['fluid.kristalloid.f_loss'] = loss.range_high;
  return c;
}

function speel(s: Scenario, bolus: boolean): Run {
  const r = new ScenarioRunner(s);
  const metingen: Meting[] = [];
  const end = BOLUS_T_S + VENSTER_S;
  while (r.status === 'running' && r.t < end) {
    if (bolus && r.t === BOLUS_T_S) r.act({ type: 'fluid_bolus', fluid: 'kristalloid', volumeMl: BOLUS_ML, durationS: BOLUS_DUUR_S });
    r.step();
    if (r.t >= BOLUS_T_S && (r.t - BOLUS_T_S) % INTERVAL_S === 0) metingen.push({ t: r.t - BOLUS_T_S, map: r.snap.map, cvp: r.snap.cvp, sv: r.snap.sv });
  }
  const log = r.log.filter((l) => !['actie', 'opdracht', 'alarm'].includes(l.kind) && !l.text.startsWith('Start dienst')).map((l) => `${l.t} s: ${l.text}`);
  return { metingen, log, einde: r.status === 'running' ? 'leeft na 40 minuten' : `${r.status} op ${r.t} s` };
}

const f = (x: number | undefined, d = 1) => (x === undefined || !Number.isFinite(x) ? '–' : x.toFixed(d).replace('.', ','));
const base = scenarioById('V1');
if (!base) throw new Error('V1 ontbreekt');
const situaties: [string, Scenario][] = [
  ['V1 zoals de casus (lek en escalaties)', zonderEinde(base)],
  ['lek, zonder escalaties', zonderEinde(zonderEscalatie(base))],
  ['geen lek, zonder escalaties', zonderEinde(zonderLek(zonderEscalatie(base)))],
  ['lek, zonder escalaties, kristalloïd zo snel mogelijk weg', zonderEinde(snelWeg(zonderEscalatie(base)))],
];

const delen: string[] = [];
const samenvatting: string[] = [];
for (const [naam, s] of situaties) {
  const met = speel(s, true);
  const zonder = speel(s, false);
  const eff = met.metingen.map((m) => {
    const z = zonder.metingen.find((x) => x.t === m.t);
    return { t: m.t, map: z ? m.map - z.map : Number.NaN, cvp: z ? m.cvp - z.cvp : Number.NaN, sv: z ? m.sv - z.sv : Number.NaN };
  });
  const D: string[] = [`## ${naam}`, '', `Met bolus: ${met.einde}. Zonder bolus: ${zonder.einde}.`, ''];
  D.push('| t na start bolus (min) | MAP | ΔMAP | CVD | ΔCVD | SV (mL) | ΔSV |', '| --- | --- | --- | --- | --- | --- | --- |');
  met.metingen.forEach((m, i) => D.push(`| ${f(m.t / 60)} | ${f(m.map)} | ${f(eff[i]?.map)} | ${f(m.cvp)} | ${f(eff[i]?.cvp)} | ${f(m.sv)} | ${f(eff[i]?.sv)} |`));
  const alleenMet = met.log.filter((x) => !zonder.log.includes(x));
  const alleenZonder = zonder.log.filter((x) => !met.log.includes(x));
  if (alleenMet.length || alleenZonder.length) {
    D.push('', 'Wat in de casus anders loopt met en zonder bolus:', '');
    for (const g of alleenMet) D.push(`- alleen met bolus: ${g}`);
    for (const g of alleenZonder) D.push(`- alleen zonder bolus: ${g}`);
  }
  const geldig = eff.filter((x) => Number.isFinite(x.map));
  const piek = geldig.reduce((a, b) => (b.map > a.map ? b : a), { t: 0, map: Number.NEGATIVE_INFINITY, cvp: 0, sv: 0 });
  const half = geldig.find((x) => x.t > piek.t && x.map <= piek.map / 2);
  D.push('', `Grootste ΔMAP ${f(piek.map)} mmHg na ${f(piek.t / 60)} min; gehalveerd ${half ? `na ${f(half.t / 60)} min` : 'niet binnen 40 minuten'}.`, '');
  delen.push(D.join('\n'));
  const op = (min: number) => geldig.find((x) => x.t === min * 60);
  samenvatting.push(`| ${naam} | ${SAMENVATTING_MIN.map((m) => `${f(op(m)?.map)} / ${f(op(m)?.sv)}`).join(' | ')} | ${f(piek.map)} na ${f(piek.t / 60)} min | ${half ? `${f(half.t / 60)} min` : 'niet binnen 40 min'} |`);
  console.log(`${naam}: piek ΔMAP ${f(piek.map)} na ${f(piek.t / 60)} min; gehalveerd ${half ? `${f(half.t / 60)} min` : 'niet'}; met: ${met.einde}; zonder: ${zonder.einde}`);
}

const L: string[] = [];
L.push('# F14: vochtbolus in V1, gemeten (alleen meting, model ongewijzigd)', '');
L.push('Gegenereerd door `npx vite-node scripts/dev/f14_vocht_V1.ts --schrijf`. Standaardpatiënt V1, 500 mL kristalloïd in 10 minuten vanaf t = 200 s (zoals de goede voorbeeldrun), elke 30 s gemeten tot 40 minuten na de start. "Effect" (Δ) is de waarde met bolus min dezelfde run zonder bolus. Eindvoorwaarden uit (geen stabiliseren of tijdslimiet); overlijden beëindigt een run wel.', '');
L.push('"Lek" is in V1 het doorlopende volumeverlies uit de tijdlijn van de casus (`volume_loss_ml_min`, 12 mL/min vanaf 20 s); een aparte modelwaarde voor capillair lek bestaat niet. De casus laat het verlies op 480 s toenemen en op 780 s decompenseren als er dan nog te weinig vocht is gegeven ("escalaties"). Met en zonder bolus loopt de casus daardoor anders, en dat verschil is niet het effect van de bolus zelf. De drie situaties zonder escalaties meten de bolus zuiver. "Zo snel mogelijk weg" zet `fluid.kristalloid.tau` op de ondergrens en `fluid.kristalloid.f_loss` op de bovengrens van het register: een benadering van meer lek, geen model ervan.', '');
L.push('## Samenvatting', '', 'ΔMAP (mmHg) / ΔSV (mL) door de bolus, op de genoemde minuut na de start.', '');
L.push(`| Situatie | ${SAMENVATTING_MIN.map((m) => `${m} min`).join(' | ')} | Piek ΔMAP | Gehalveerd na |`, `| --- | ${SAMENVATTING_MIN.map(() => '---').join(' | ')} | --- | --- |`, ...samenvatting, '');
L.push(...delen);
const md = `${L.join('\n').replace(/\n+$/, '')}\n`;
if (process.argv.includes('--schrijf')) {
  writeFileSync(new URL('../../docs/kalibratie/F14-vocht-V1.md', import.meta.url), md);
  console.log('docs/kalibratie/F14-vocht-V1.md geschreven');
} else console.log(md);
