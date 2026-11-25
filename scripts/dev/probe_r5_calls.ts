// Ronde 5, eigen controle: wat zegt elke collega in elke casus bij een goede SBAR, bij een voorstel en bij een
// ontbrekende waarde? Gebruik: npx vite-node scripts/dev/probe_r5_calls.ts [casus] [tijdstip in s]
import { ScenarioRunner, TEAM_ROLES, type ReportKey, type Sbar } from '../../packages/scenario/src';
import { SCENARIOS, scenarioById } from '../../content/index';

const WORD: Record<ReportKey, string> = { map: 'MAP', hr: 'HF', spo2: 'saturatie', cvp: 'CVD', pap: 'PAP', drain: 'drains', rr: 'ademfrequentie' };
function readOut(r: ScenarioRunner, drop: ReportKey[] = []): string {
  const shown = r.shownValues();
  return r.kernwaarden().filter((k) => !drop.includes(k)).map((k) => `${WORD[k]} ${Math.round(shown[k] ?? 0)}${k === 'drain' ? ' mL/u' : ''}`).join(', ');
}
const sbar = (s: string, r: string): Sbar => ({ s, b: 'Dag 0 na hartchirurgie', a: 'Ik maak me zorgen', r });

const ids = process.argv[2] ? [process.argv[2]] : SCENARIOS.map((s) => s.id);
const at = Number(process.argv[3] ?? 400);
for (const id of ids) {
  const sc = scenarioById(id)!;
  const base = new ScenarioRunner(sc);
  base.runFor(at);
  console.log(`\n=== ${id} t=${base.t} ${readOut(base)}${base.patient.arrest.active ? ' (stilstand)' : ''} ===`);
  const harm = sc.harmful_actions[0];
  const proposal = harm ? `Akkoord met ${harm.label.split(' ')[0]!.toLowerCase()}?` : 'Mag ik vullen?';
  for (const who of TEAM_ROLES) {
    for (const [name, s] of [
      ['goed', sbar(readOut(base), 'Wat adviseer je?')],
      ['voorstel', sbar(readOut(base), proposal)],
      ['zonder CVD', sbar(readOut(base, ['cvp']), 'Wat adviseer je?')],
    ] as const) {
      const r = new ScenarioRunner(sc);
      r.runFor(at);
      r.act({ type: 'call', who, sbar: s });
      r.step();
      const c = r.consults.at(-1)!;
      console.log(`${who.padEnd(14)} ${name.padEnd(10)} [${c.kind}${c.reasoned ? ', redeneert' : ''}${c.comes ? ', komt' : ''}${c.verdicts.length ? `, ${c.verdicts.map((v) => `${v.proposal}: ${v.verdict}`).join(', ')}` : ''}] ${c.text}`);
    }
  }
}
