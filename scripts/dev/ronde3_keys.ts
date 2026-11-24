// Ronde 3 (hulpscript voor ronde3_content.py): speelt elk goed script af en geeft per uitslag die nog binnen de run
// beschikbaar komt de juiste interpretatie (alle 'truth', en per either-groep het eerste lid), op het moment van
// beschikbaar worden plus een leestijd. Uitvoer: JSON op stdout.
import { playScript } from '../../packages/scenario/src';
import { scenarioById } from '../../content/index';
import { readFileSync } from 'node:fs';

/** Reading time after a result becomes available (script convention, not a clinical value). */
const READ_S = 10;
const scripts = JSON.parse(readFileSync(new URL('../../content/runs/scripts.json', import.meta.url), 'utf8')) as {
  id: string; scenario: string; kind: string; actions: { t: number; action: { type: string } }[];
}[];
const out: Record<string, { t: number; action: { type: 'interpret'; labId: number; answers: string[] } }[]> = {};
for (const r of scripts) {
  if (r.kind !== 'goed') continue;
  const sc = scenarioById(r.scenario);
  if (!sc) throw new Error(`onbekend scenario ${r.scenario}`);
  const actions = r.actions.filter((a) => a.action.type !== 'interpret');
  const run = playScript(sc, actions as never);
  out[r.id] = [...run.labs, ...run.labsPending]
    .filter((l) => l.test !== 'exam' && l.key && l.availableAt + READ_S < run.t)
    .map((l) => ({ t: l.availableAt + READ_S, action: { type: 'interpret' as const, labId: l.id, answers: [...l.key!.truth, ...l.key!.either.map((g) => g[0]!)] } }));
}
process.stdout.write(JSON.stringify(out));
