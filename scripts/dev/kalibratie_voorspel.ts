// Ronde 6: de modelvoorspelling per vraag van de vragenlijst, vooraf vastgelegd. Gebruik:
//   npx vite-node scripts/dev/kalibratie_voorspel.ts [--schrijf]
// Ronde 6b-A.2: passief opwarmen in V7 veranderde het model vóór er antwoorden waren. De eerste vastlegging
// (docs/kalibratie/R6-modelvoorspelling.json) is vervangen en wordt nooit meer geschreven; --schrijf schrijft de
// geldende vastlegging docs/kalibratie/R6-modelvoorspelling-v2.json en drukt de SHA-256 af.
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { ENGINE_VERSION } from '../../packages/physio-engine/src';
import { KALIBRATIE_R6, voorspelAlle } from '../../content/kalibratie';
import { scenarioById } from '../../content/index';

/** The registration in force. A new one gets a new file; an earlier one is never overwritten. */
const VASTLEGGING = {
  bestand: 'docs/kalibratie/R6-modelvoorspelling-v2.json',
  vastgelegd_op: '2026-11-28',
  vervangt: 'R6-modelvoorspelling.json',
  reden: 'Ronde 6b-A.2: V7 warmt passief op (V76), zoals de casus vertelt. Dat verandert de voorspelling van de nabloedingsvragen; zonder passief opwarmen is elke voorspelling gelijk aan de eerste vastlegging. Opnieuw vastgelegd voordat iemand de vragenlijst heeft ingevuld of gezien.',
};

const p = voorspelAlle();
for (const v of p) {
  const q = KALIBRATIE_R6.vragen.find((x) => x.id === v.id)!;
  console.log(`${v.id.padEnd(4)} ${q.split.padEnd(10)} ${v.waarde === null ? '–' : v.waarde.toFixed(2)} ${q.eenheid}  begin ${v.begin_min?.toFixed(1) ?? '–'} max ${v.maximaal_min?.toFixed(1) ?? '–'} ${v.opmerking ?? ''}`);
}
if (process.argv.includes('--schrijf')) {
  const commit = execSync('git rev-parse HEAD').toString().trim();
  const casussen = [...new Set(KALIBRATIE_R6.vragen.map((q) => q.model.casus))];
  const out = {
    vragenlijst: KALIBRATIE_R6.versie,
    vastgelegd_op: VASTLEGGING.vastgelegd_op,
    vervangt: VASTLEGGING.vervangt,
    reden: VASTLEGGING.reden,
    engine: ENGINE_VERSION,
    scenarioversies: Object.fromEntries(casussen.map((c) => [c, scenarioById(c)!.version])),
    commit_basis: commit,
    afronding: 'onafgerond; de vergelijking rondt pas af bij het rapporteren',
    voorspellingen: p,
  };
  const text = JSON.stringify(out, null, 1) + '\n';
  writeFileSync(VASTLEGGING.bestand, text);
  console.log(VASTLEGGING.bestand, 'sha256', createHash('sha256').update(text).digest('hex'));
}
