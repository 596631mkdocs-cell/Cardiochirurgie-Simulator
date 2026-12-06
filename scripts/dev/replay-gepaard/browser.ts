// Browser side of the paired replay: replays a runlog in this browser and compares with Node 22 and Node 24.
// Built into one HTML file by build.mjs; open that file in Firefox, Safari or Chromium.
import { RUN_SCRIPTS, SCENARIOS, scenarioById } from '../../../content/index';
import type { RunLog, Scenario } from '../../../packages/scenario/src';
import { eersteVerschil, mathAanroepen, reikwijdte, staatNa, vingerafdruk, type Vingerafdruk } from './kern';
import standaardLog from './data/V1-zonder-handelingen.runlog.json';
import referenties from './data/vingerafdrukken.json';
import pow from './data/pow-gevallen.json';

const refs = referenties as unknown as Record<'22' | '24', Vingerafdruk>;
const $ = (id: string) => document.getElementById(id) as HTMLElement;

function omgeving(): string {
  return navigator.userAgent;
}

function powProef(): { n: number; zoals22: number; zoals24: number; anders: number } {
  let zoals22 = 0;
  let zoals24 = 0;
  let anders = 0;
  for (const [x, y, n22, n24] of pow.gevallen as [number, number, number, number][]) {
    const v = Math.pow(x, y);
    if (Object.is(v, n22)) zoals22++;
    else if (Object.is(v, n24)) zoals24++;
    else anders++;
  }
  return { n: pow.gevallen.length, zoals22, zoals24, anders };
}

function speel(log: RunLog): string {
  const s = scenarioById(log.scenario_id) as Scenario | undefined;
  if (!s) return `Onbekend scenario ${log.scenario_id}.`;
  const t0 = performance.now();
  const v = vingerafdruk(s, log, omgeving());
  const ms = Math.round(performance.now() - t0);
  const regels = [
    `Omgeving: ${v.omgeving}`,
    `Scenario ${v.scenario}, ${v.stappen} stappen, ${ms} ms.`,
    `Uitkomsthash hier: ${v.uitkomst}. In het runlog bewaard: ${v.bewaard ?? '(geen)'}. Gelijk: ${v.gelijk === null ? 'n.v.t.' : v.gelijk ? 'ja' : 'nee'}.`,
  ];
  for (const k of ['22', '24'] as const) {
    const r = refs[k];
    if (r.scenario !== v.scenario || r.stappen !== v.stappen) continue;
    const d = eersteVerschil(r, v);
    regels.push(`Tegen ${r.omgeving}: uitkomst ${r.uitkomst}; ${d === null ? 'elke stap gelijk' : `eerste verschil na stap ${d}`}.`);
  }
  const p = powProef();
  regels.push(`Math.pow op ${p.n} gevallen waarin Node 22 en Node 24 verschillen: ${p.zoals22} zoals Node 22, ${p.zoals24} zoals Node 24, ${p.anders} anders dan beide.`);
  regels.push('', 'JSON (om terug te sturen):', JSON.stringify({ omgeving: v.omgeving, uitkomst: v.uitkomst, stappen: v.stappen, eersteVerschil22: eersteVerschil(refs['22'], v), eersteVerschil24: eersteVerschil(refs['24'], v), pow: p }));
  return regels.join('\n');
}

function toon(log: RunLog) {
  $('uit').textContent = 'Bezig…';
  setTimeout(() => { $('uit').textContent = speel(log); }, 20);
}

$('standaard').addEventListener('click', () => toon(standaardLog as unknown as RunLog));
$('bestand').addEventListener('change', async (e) => {
  const f = (e.target as HTMLInputElement).files?.[0];
  if (f) toon(JSON.parse(await f.text()) as RunLog);
});
(window as unknown as { replayGepaard: unknown }).replayGepaard = { speel: (log: RunLog) => speel(log), standaard: () => speel(standaardLog as unknown as RunLog), powProef, reikwijdte: () => reikwijdte(RUN_SCRIPTS as never, SCENARIOS as Scenario[]), math: (k: number) => { const log = standaardLog as unknown as RunLog; return mathAanroepen(scenarioById(log.scenario_id) as Scenario, log, k); }, staatNa: (k: number) => { const log = standaardLog as unknown as RunLog; return staatNa(scenarioById(log.scenario_id) as Scenario, log, k); } };
