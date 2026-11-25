// Ronde 6: de modelvoorspelling per vraag van de vragenlijst, vooraf vastgelegd. Schrijft
// docs/kalibratie/R6-modelvoorspelling.json en drukt de SHA-256 af. Gebruik:
//   npx vite-node scripts/dev/kalibratie_voorspel.ts [--schrijf]
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { ENGINE_VERSION } from '../../packages/physio-engine/src';
import { KALIBRATIE_R6, voorspelAlle } from '../../content/kalibratie';
import { scenarioById } from '../../content/index';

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
    vastgelegd_op: KALIBRATIE_R6.vastgelegd_op,
    engine: ENGINE_VERSION,
    scenarioversies: Object.fromEntries(casussen.map((c) => [c, scenarioById(c)!.version])),
    commit_basis: commit,
    afronding: 'onafgerond; de vergelijking rondt pas af bij het rapporteren',
    voorspellingen: p,
  };
  const text = JSON.stringify(out, null, 1) + '\n';
  writeFileSync('docs/kalibratie/R6-modelvoorspelling.json', text);
  console.log('sha256', createHash('sha256').update(text).digest('hex'));
}
