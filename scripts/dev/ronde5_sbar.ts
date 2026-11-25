// Ronde 5: wat de monitor toont op het moment dat een goede voorbeeldrun belt, voor de kernwaarden van die patiënt.
// De goede runs noemen die waarden in hun SBAR (zoals een zorgvuldige beller ze afleest). Bellen verandert niets aan
// de patiënt, dus het moment en de waarden blijven gelijk. Uitvoer: JSON per run, per oproep.
// Gebruik: npx vite-node scripts/dev/ronde5_sbar.ts (vanuit ronde5_content.py)
import { ScenarioRunner } from '../../packages/scenario/src';
import { RUN_SCRIPTS, scenarioById } from '../../content/index';

const out: Record<string, { t: number; arrest: boolean; values: Record<string, number> }[]> = {};
for (const script of RUN_SCRIPTS.filter((x) => x.kind === 'goed')) {
  const sc = scenarioById(script.scenario)!;
  const r = new ScenarioRunner(sc);
  const calls = script.actions.filter((a) => a.action.type === 'call').map((a) => a.t);
  if (!calls.length) continue;
  const last = Math.max(...calls);
  const seen: { t: number; arrest: boolean; values: Record<string, number> }[] = [];
  while (r.status === 'running' && r.t <= last) {
    for (const a of script.actions) {
      if (Math.abs(a.t - r.t) >= r.runlog.dt / 2) continue;
      if (a.action.type === 'call') {
        const shown = r.shownValues();
        const values: Record<string, number> = {};
        for (const k of r.kernwaarden()) if (shown[k] !== undefined) values[k] = Math.round(shown[k] as number);
        seen.push({ t: a.t, arrest: r.patient.arrest.active, values });
      }
      r.act(a.action);
    }
    r.step();
  }
  out[script.id] = seen;
}
console.log(JSON.stringify(out));
