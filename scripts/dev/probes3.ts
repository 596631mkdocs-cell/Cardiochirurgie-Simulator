// Ronde 3: welke uitslagen de goede scripts opleveren, met de sleutel op het afnamemoment, en hoe hun interpretaties
// en de verwachte herkenning worden beoordeeld.
import { playScript } from '../../packages/scenario/src';
import { scoreRun } from '../../packages/scoring/src';
import { scenarioById } from '../../content/index';
import scripts from '../../content/runs/scripts.json';

const only = process.argv[2];
for (const r of scripts as { id: string; scenario: string; kind: string; actions: { t: number; action: never }[] }[]) {
  if (r.kind !== 'goed' || (only && r.scenario !== only)) continue;
  const sc = scenarioById(r.scenario)!;
  const run = playScript(sc, r.actions);
  const score = scoreRun(sc, run);
  const h = score.expected.find((e) => e.id === 'herkenning');
  console.log(`\n${r.id}: ${run.status} na ${run.t} s, totaal ${score.total.toFixed(0)}${h ? `, herkenning ${h.status}` : ''}`);
  for (const l of [...run.labs, ...run.labsPending]) {
    if (l.test === 'exam') continue;
    console.log(`  #${l.id} ${l.test} afgenomen ${l.sampledAt} beschikbaar ${l.availableAt}: truth=${l.key?.truth.join(',')} either=${JSON.stringify(l.key?.either)} neutral=${l.key?.neutral.join(',')}`);
  }
  for (const i of score.interpretations) console.log(`  interpretatie #${i.labId}: ${i.verdict} (${i.answers.join(',')})`);
  if (score.uninterpreted.length) console.log('  niet geïnterpreteerd:', score.uninterpreted.map((u) => `${u.test}#${u.labId}`).join(', '));
}
