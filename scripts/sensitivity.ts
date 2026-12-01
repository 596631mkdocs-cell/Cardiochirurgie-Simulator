// Sensitivity analysis (§8.7 point 5): every engine parameter ±20 %, effect on MAP, CO, SaO2 and
// lactate after a standard challenge. Writes docs/sensitivity.md (tornado table, largest effects first).
// Usage: pnpm sensitivity
import { writeFileSync } from 'node:fs';
import { defaultRegister, profileDefaults, resolveParameters, type Population } from '../packages/parameters/src';
import { createPatient, snapshot, step, type EngineAction, type PatientState } from '../packages/physio-engine/src';

const PROFILES: Population[] = ['volwassene', 'zuigeling'];
const DURATION_S = 600;
// Challenge: scripted loss of stressed volume (hypovolaemia, as in V1) — the same for every run.
const LOSS_ML_PER_KG_MIN = 1.5;
const LOSS_MINUTES = 6;
const REL = 0.2;
const GROUPS = ['hemo.', 'baro.', 'o2.', 'pvr.', 'lac.', 'co2.', 'renal.', 'vent.', 'ab.', 'pulm.', 'dyn.', 'stress.', 'sed.'];

interface Out { map: number; co: number; sao2: number; lactate: number }

function run(population: Population, values: Record<string, number>): Out {
  const reg = defaultRegister();
  const d = profileDefaults(reg, population);
  let s: PatientState = createPatient({ layer: 'L3', population, ageYears: d.ageYears, weightKg: d.weightKg, heightCm: d.heightCm, values, seed: 1, reflex: true });
  const start: EngineAction[] = [{ type: 'perturb', target: 'volume_loss_ml_min', value: LOSS_ML_PER_KG_MIN * d.weightKg, rampS: 1 }];
  for (let t = 0; t < DURATION_S; t++) {
    const acts: EngineAction[] = t === 0 ? start : t === LOSS_MINUTES * 60 ? [{ type: 'perturb', target: 'volume_loss_ml_min', value: 0, rampS: 1 }] : [];
    s = step(s, 1, acts);
  }
  const o = snapshot(s);
  return { map: o.map, co: o.co, sao2: o.sao2 * 100, lactate: o.lactate };
}

const lines: string[] = [];
lines.push('# Gevoeligheidsanalyse (§8.7, punt 5)', '');
lines.push('> Deze analyse gaat over één gescripte uitdaging zonder casus. De analyse per casus (ronde 6b-A.4) staat in `docs/kalibratie/R6bA4-gevoeligheid.md`.', '');
lines.push(`Gegenereerd door \`pnpm sensitivity\` op ${new Date().toISOString().slice(0, 10)}. Elke engineparameter uit het register (groepen ${GROUPS.map((g) => g.replace('.', '')).join(', ')}) is ±${REL * 100} % veranderd. Uitdaging: gescript verlies van stressed volume van ${LOSS_ML_PER_KG_MIN} mL/kg/min gedurende ${LOSS_MINUTES} minuten (zoals V1), uitkomst na ${DURATION_S / 60} minuten met baroreflex aan, laag L3.`, '');
lines.push('Lees de tabel als een tornadodiagram: bovenaan staan de parameters die de uitkomst het sterkst sturen en dus als eerste door experts gekalibreerd moeten worden. Alle waarden zijn placeholders; de analyse toont gevoeligheid van het model, geen klinische waarheid.', '');

for (const pop of PROFILES) {
  const reg = defaultRegister();
  const d = profileDefaults(reg, pop);
  const base = resolveParameters(reg, { population: pop, ageYears: d.ageYears, weightKg: d.weightKg });
  const ref = run(pop, base.values);
  const rows: { id: string; lo: Out; hi: Out; score: number }[] = [];
  const skipped: string[] = [];
  for (const id of Object.keys(base.values).filter((k) => GROUPS.some((g) => k.startsWith(g)))) {
    const v = base.values[id] as number;
    if (v === 0) continue;
    try {
      const lo = run(pop, { ...base.values, [id]: v * (1 - REL) });
      const hi = run(pop, { ...base.values, [id]: v * (1 + REL) });
      const rel = (a: number, b: number) => Math.abs(a - b) / Math.max(1e-6, Math.abs(b));
      const score = Math.max(rel(lo.map, ref.map), rel(hi.map, ref.map)) + Math.max(rel(lo.co, ref.co), rel(hi.co, ref.co)) + Math.max(rel(lo.lactate, ref.lactate), rel(hi.lactate, ref.lactate)) / 2;
      rows.push({ id, lo, hi, score });
    } catch {
      skipped.push(id);
    }
  }
  rows.sort((a, b) => b.score - a.score);
  const f = (x: number, d2 = 1) => x.toFixed(d2).replace('.', ',');
  const bar = (x: number) => '█'.repeat(Math.max(0, Math.min(30, Math.round(x * 100))));
  lines.push(`## Profiel ${pop} (${d.weightKg} kg)`, '');
  lines.push(`Referentie na de uitdaging: MAP ${f(ref.map)} mmHg, CO ${f(ref.co, 2)} L/min, SaO2 ${f(ref.sao2)} %, lactaat ${f(ref.lactate, 2)} mmol/L.`, '');
  lines.push('| Parameter | MAP −20 % / +20 % | CO −20 % / +20 % | Lactaat −20 % / +20 % | Gevoeligheid |', '| --- | --- | --- | --- | --- |');
  for (const r of rows.slice(0, 20)) {
    lines.push(`| \`${r.id}\` | ${f(r.lo.map)} / ${f(r.hi.map)} | ${f(r.lo.co, 2)} / ${f(r.hi.co, 2)} | ${f(r.lo.lactate, 2)} / ${f(r.hi.lactate, 2)} | ${bar(r.score)} ${f(r.score * 100, 0)} |`);
  }
  lines.push('', `${rows.length} parameters doorgerekend; de ${Math.max(0, rows.length - 20)} minst gevoelige staan niet in de tabel.${skipped.length ? ` Overgeslagen (model buiten geldigheid bij ±20 %): ${skipped.join(', ')}.` : ''}`, '');
  console.log(pop, 'klaar:', rows.length, 'parameters; top 5:', rows.slice(0, 5).map((r) => r.id).join(', '));
}
lines.push('Gevoeligheid = som van de grootste relatieve verandering in MAP en CO plus de helft van die in lactaat (in %).', '');
writeFileSync(new URL('../docs/sensitivity.md', import.meta.url), lines.join('\n'));
console.log('docs/sensitivity.md geschreven');
