// Ronde 6: de modelvoorspelling per vraag van de vragenlijst, vooraf vastgelegd. Gebruik:
//   npx vite-node scripts/dev/kalibratie_voorspel.ts [--schrijf]
// Review R6b-A.4: geldend is v4, voor de vragenlijst R6-3 (v3, voor R6-2, is vervangen). Ronde 6b-A.2: passief opwarmen in V7 veranderde het model vóór er antwoorden waren. De eerste vastlegging
// (docs/kalibratie/R6-modelvoorspelling.json) is vervangen en wordt nooit meer geschreven; --schrijf schrijft de
// geldende vastlegging docs/kalibratie/R6-modelvoorspelling-v4.json (v2 en v3 zijn vervangen) en drukt de SHA-256 af. Bestaat dat bestand al,
// dan schrijft het niets en meldt het of het model nog dezelfde waarden voorspelt (exitcode 1 als dat niet zo is).
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { ENGINE_VERSION } from '../../packages/physio-engine/src';
import { KALIBRATIE_R6_3, voorspelAlle } from '../../content/kalibratie';
import { scenarioById } from '../../content/index';

/**
 * The registration in force. A new one gets a new file; an earlier one is never overwritten. Earlier: v1
 * (R6-modelvoorspelling.json, 25 November 2026) and v2 (R6-modelvoorspelling-v2.json, 28 November 2026, round 6b-A.2:
 * passive rewarming in V7), both for questionnaire R6-1; v3 (R6-modelvoorspelling-v3.json, 1 December 2026, round
 * 6b-A.4) for R6-2.
 */
const VASTLEGGING = {
  bestand: 'docs/kalibratie/R6-modelvoorspelling-v4.json',
  vastgelegd_op: '2026-12-03',
  vervangt: 'R6-modelvoorspelling-v3.json',
  reden: 'Review R6b-A.4: de vragenlijst is vervangen door R6-3, na het herstel van de gevoeligheidsanalyse (andere gekozen waarden in V2 en V7, en begint na en maximaal na tellen mee). Het model is niet veranderd; de voorspelling van elke vraag die ook in R6-2 of R6-1 stond, is gelijk aan v3 of v2. Vastgelegd voordat iemand de vragenlijst heeft ingevuld of gezien.',
};
const SET = KALIBRATIE_R6_3;

const p = voorspelAlle(SET);
for (const v of p) {
  const q = SET.vragen.find((x) => x.id === v.id)!;
  console.log(`${v.id.padEnd(4)} ${q.split.padEnd(10)} ${v.waarde === null ? '–' : v.waarde.toFixed(2)} ${q.eenheid}  begin ${v.begin_min?.toFixed(1) ?? '–'} max ${v.maximaal_min?.toFixed(1) ?? '–'} ${v.opmerking ?? ''}`);
}
if (process.argv.includes('--schrijf')) {
  const commit = execSync('git rev-parse HEAD').toString().trim();
  const casussen = [...new Set(SET.vragen.map((q) => q.model.casus))];
  const out = {
    vragenlijst: SET.versie,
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
  // Review R6b-A.2 (B6): a registration is never overwritten. A model change before the answers gets a new file
  // (v3, ...) with its own fingerprint; this script then needs a new VASTLEGGING block.
  if (existsSync(VASTLEGGING.bestand)) {
    const stored = JSON.parse(readFileSync(VASTLEGGING.bestand, 'utf8')) as { voorspellingen: unknown[] };
    const same = JSON.stringify(stored.voorspellingen) === JSON.stringify(JSON.parse(JSON.stringify(p)));
    console.error(`${VASTLEGGING.bestand} bestaat al en wordt niet overschreven; het model voorspelt ${same ? 'nog exact dezelfde waarden' : 'ANDERE waarden: leg een nieuwe versie vast'}.`);
    process.exit(same ? 0 : 1);
  }
  writeFileSync(VASTLEGGING.bestand, text);
  console.log(VASTLEGGING.bestand, 'sha256', createHash('sha256').update(text).digest('hex'));
}
