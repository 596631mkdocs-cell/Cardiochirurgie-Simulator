// Round 6b-A.6: the tuning script (content/test/r6bA6-afstel.ts). Changes nothing in model, register or cases.
// Usage: npx vite-node scripts/dev/r6bA6_afstellen.ts <option>
//   --maak-tweeling V1   write docs/kalibratie/afstel/doelen-V1.json from the model at shifted values (never overwrites)
//   --casus V1           search, write docs/kalibratie/afstel/voorstel-V1.json and the report
//   --controle V1        search again, write nothing; on a difference print where and exit with code 1
//   --rapport            only write the report again from the stored proposals
// A search takes minutes per case (V2 about 1 s per evaluation); run it in the background.
import { execSync } from 'node:child_process';
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { AFSTEL_MAP, RAPPORT_PAD, afstellen, doelenPad, leesDoelen, leesVoorstel, maakTweeling, rapport, schrijfbaar, voorstelPad } from '../../content/test/r6bA6-afstel';
import { TWEELING_UITLEG, TWEELING_VRAGEN, VASTGELEGD_OP } from '../../content/test/r6bA6-vragen';
import { diffPaths, exact } from '../../packages/physio-engine/test/exact';

/** Keys that differ between two runs without a different result. */
const NIET_VERGELIJKEN = ['commit', 'rekentijd_s'];

const arg = (n: string) => {
  const i = process.argv.indexOf(n);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const commit = () => execSync('git rev-parse HEAD').toString().trim();
const zonder = (v: object) => Object.fromEntries(Object.entries(exact(v) as Record<string, unknown>).filter(([k]) => !NIET_VERGELIJKEN.includes(k)));

function schrijfRapport() {
  const casussen = readdirSync(fileURLToPath(AFSTEL_MAP)).filter((f) => /^voorstel-.*\.json$/.test(f)).map((f) => f.slice('voorstel-'.length, -'.json'.length)).sort();
  writeFileSync(RAPPORT_PAD, rapport(casussen.map((c) => leesVoorstel(c))));
  console.log(`rapport geschreven (${casussen.join(', ')})`);
}

function main() {
  const tw = arg('--maak-tweeling');
  if (tw) {
    const pad = doelenPad(tw);
    if (existsSync(pad)) throw new Error(`${fileURLToPath(pad)} bestaat al: doelen worden niet overschreven`);
    const vragen = TWEELING_VRAGEN[tw];
    if (!vragen) throw new Error(`geen tweelingvragen voor ${tw}`);
    writeFileSync(pad, `${JSON.stringify(maakTweeling(tw, vragen, VASTGELEGD_OP, TWEELING_UITLEG[tw] ?? []), null, 1)}\n`);
    console.log(`doelen geschreven: ${fileURLToPath(pad)}`);
    return;
  }
  if (process.argv.includes('--rapport')) return schrijfRapport();
  const casus = arg('--casus') ?? arg('--controle');
  if (!casus) throw new Error('gebruik: --maak-tweeling X | --casus X | --controle X | --rapport');
  const d = leesDoelen(casus);
  const v = afstellen(d, { log: (m) => console.log(m), commit: commit() });
  if (process.argv.includes('--controle')) {
    const diff = diffPaths(zonder(leesVoorstel(casus)), zonder(v));
    if (diff.length) {
      console.log(`${casus}: verschil met het opgeslagen voorstel:\n  ${diff.join('\n  ')}`);
      process.exit(1);
    }
    console.log(`${casus}: gelijk aan het opgeslagen voorstel`);
    return;
  }
  writeFileSync(voorstelPad(casus), schrijfbaar(v));
  console.log(`${casus}: voorstel geschreven (kosten ${v.beste.kosten}, ${v.evaluaties} evaluaties, ${v.rekentijd_s} s)`);
  schrijfRapport();
}

main();
