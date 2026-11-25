import { ENGINE_VERSION } from '@dsim/physio-engine';
import { mmss } from '../charts/LineChart';
import { fmt } from '../icu/format';
import type { FinishedRun } from '../sim/session';

const pct = (v: number) => `${fmt(v)} %`;
const num = (x: number) => fmt(x, Math.abs(x) < 10 ? 2 : 0);

export function debriefMarkdown(run: FinishedRun): string {
  const { scenario: s, score, debrief: d, runner: r } = run;
  const L: string[] = [];
  L.push(`# Debrief ${d.title}`, '');
  L.push('> Trainingssimulatie, niet voor klinisch gebruik. Alle klinische waarden zijn placeholders die nog niet door een expert zijn beoordeeld.', '');
  L.push(`- Run: ${run.label} (${run.source})`);
  L.push(`- Uitkomst: ${score.outcome} na ${mmss(score.endT)} simulatietijd`);
  L.push(`- Score (indicatief): ${fmt(score.total)} · handelingen ${pct(score.subscores.handelingen)} · veiligheid ${pct(score.subscores.veiligheid)} · beloop ${score.subscores.beloop === null ? 'telt niet mee (buiten het model)' : pct(score.subscores.beloop)}`);
  L.push(`- ${score.weightsNote}`);
  const w = score.werkwijze;
  L.push(`- Werkwijze: herkennen ${w.herkennen.juist}/${w.herkennen.totaal} juist · opdragen ${w.opdragen.opTijd}/${w.opdragen.totaal} op tijd · uitvoeren ${w.uitvoeren.gestart}/${w.uitvoeren.totaal} gestart · herbeoordelen ${w.herbeoordelen.ja}/${w.herbeoordelen.totaal}`);
  L.push(`- Engine ${ENGINE_VERSION} · scenario ${s.id} versie ${s.version} · patiënt ${r.variant ? `nr. ${r.variant}` : 'standaard'} · seed ${r.runlog.seed} · uitkomsthash ${r.runlog.outcome_hash ?? '–'}`, '');
  L.push('## Samenvatting', '', d.outcomeText, '', d.summary, '');
  L.push('## Deze patiënt', '', d.patient.text, '');
  if (d.patient.properties.length) {
    L.push('| Eigenschap (onbekend aan bed) | Deze patiënt | Typisch | Bij deze casus |', '| --- | --- | --- | --- |');
    for (const p of d.patient.properties) L.push(`| ${p.label}${p.meaning ? `: ${p.meaning}` : ''} | ${num(p.value)}${p.unit && p.unit !== '–' ? ` ${p.unit}` : ''} (${p.direction}) | ${num(p.typical)} | ${num(p.low)} – ${num(p.high)} |`);
    L.push('');
  }
  if (r.variant && d.patient.severitySpread !== null) L.push(`Ernst van het beloop (${d.patient.severityLabel}): factor ${fmt(d.patient.severity, 2)} (bij deze casus ${fmt(1 - d.patient.severitySpread, 2)} – ${fmt(1 + d.patient.severitySpread, 2)}).`, '');
  L.push('De variatie tussen patiënten is een eerste opzet (placeholder).', '');
  L.push('## Verwachte handelingen', '');
  for (const e of score.expected) {
    const win = e.status === 'n.v.t.' ? `niet beoordeeld: ${e.anchorLabel} kwam niet voor` : `venster vanaf ${e.anchorLabel} (${mmss(e.window.start_s)}) tot ${mmss(e.window.end_s)}`;
    L.push(`- ${e.label}${e.critical ? ' (kritiek)' : ''}: **${e.status}**${e.at !== null ? ` (${mmss(e.at)})` : e.earlyAt !== null ? ` (alleen om ${mmss(e.earlyAt)})` : ''}; ${win}. ${e.rationale}`);
  }
  L.push('', '## Schadelijke handelingen', '');
  if (!score.harmful.length) L.push('- Geen.');
  for (const h of score.harmful) L.push(`- ${mmss(h.at)} ${h.label}: ${h.consequence}`);
  L.push('', '## Tijdlijn', '');
  for (const e of d.events) L.push(`- ${mmss(e.t)} [${e.kind}] ${e.title}${e.text ? `: ${e.text}` : ''}`);
  L.push('', '## Jouw beloop', '', ...d.personalPoints.map((x) => `- ${x}`), '');
  L.push('## Overleg: wat je collega hoorde', '');
  if (!d.consults.length) L.push('- Niemand gebeld.');
  for (const c of d.consults) L.push(`- ${mmss(c.t)} ${c.who}: ${c.outcome}. Gehoord: ${c.heard}. Vraag: ${c.request}.${c.wrong.length ? ` Verkeerd genoemd: ${c.wrong.join('; ')}.` : ''}`);
  L.push('');
  L.push('## MDO: besluit met het team', '');
  if (!d.mdos.length) L.push('- Geen MDO.');
  for (const m of d.mdos) {
    L.push(`- ${mmss(m.t ?? m.openedAt)} ${m.kind === 'gepland' ? 'gepland MDO' : 'MDO op jouw verzoek'} (${m.roles}). Vraag: ${m.question}`);
    L.push(`  - Toestand toen: ${m.state}.`);
    L.push(`  - Jouw voorstel: ${m.choice ? `${m.choice}${m.why ? ` („${m.why}”)` : ''}` : m.t === null ? 'het overleg werd niet afgerond' : 'geen'}.`);
    if (m.t !== null) L.push(`  - Het team: ${m.text}${m.executed ? ` ${m.executed}` : ''}`);
    if (m.checks.length) L.push(`  - Overwegingen genoemd: ${m.checks.map((c) => `${c.found ? '✓' : '○'} ${c.label}`).join(', ')}.`);
    for (const o of m.options) L.push(`  - ${o.label}${o.chosen ? ' (jouw voorstel)' : ''}${o.decided ? ' (besluit)' : ''}: voor: ${o.pro.join(' ')} Tegen: ${o.contra.join(' ')}`);
    if (m.panel.length) L.push(`  - Wat het team weegt: ${m.panel.join(' ')}`);
  }
  L.push('');
  L.push('## Opdrachten: opgedragen en gestart', '');
  if (!d.orders.length) L.push('- Geen opdrachten.');
  for (const o of d.orders) L.push(`- ${o.label}: opgedragen ${mmss(o.ordered)}, ${o.started !== null ? `gestart ${mmss(o.started)}` : 'niet gestart'} (${o.wait})${o.reassessed ? `; ${o.reassessed}` : ''}${o.outOfModel ? `; gevolg onbekend (${o.outOfModel})` : ''}.`);
  L.push('');
  L.push('## Jouw interpretaties', '');
  if (!d.interpretations.length) L.push('- Geen uitslagen geïnterpreteerd.');
  for (const i of d.interpretations) {
    L.push(`- ${mmss(i.t)} ${i.result}: **${i.verdict}**. Jij: ${i.yours}${i.note ? ` („${i.note}”)` : ''}. Op dat moment: ${i.truth}. ${i.feedback ? `${i.feedback} ` : ''}${i.basis}`);
  }
  if (d.uninterpreted.length) L.push(`- Niet geïnterpreteerd: ${d.uninterpreted.join('; ')}.`);
  L.push('');
  if (d.decisionMoments.length) {
    L.push('## Beslismomenten', '');
    for (const m of d.decisionMoments) {
      L.push(`- ${mmss(m.t)} · ${m.anchorLabel}: ${m.state}`);
      L.push(`  - Jij deed: ${m.actions.length ? m.actions.map((a) => `${mmss(a.t)} ${a.text}`).join('; ') : 'niets in de minuten erna'}`);
      L.push(`  - Vraag: ${m.question}`);
    }
    L.push('');
  }
  L.push('## Algemene leerpunten', '', ...d.learningPoints.map((x) => `- ${x}`), '');
  L.push('## Beperkingen van het model in dit scenario', '', ...d.limitations.map((x) => `- ${x}`), '');
  L.push('## Achtergrond', '', d.references.length ? d.references.map((x) => `- ${x.title}, ${x.authors}, ${x.source}: ${x.link}`).join('\n') : '- Nog geen achtergrondmateriaal toegevoegd (alleen door de gebruiker aangeleverde of gecontroleerde bronnen, §18).', '');
  L.push(`Klinische review van dit scenario: ${d.review.validation_status}; auteur ${d.review.author}; reviewer ${d.review.reviewer ?? '–'}.`);
  return L.join('\n');
}
