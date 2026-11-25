// Ronde 5, eigen controle: krijgt een natuurlijk geformuleerd voorstel per schadelijke en verwachte handeling het
// oordeel dat bij de casus past? Gebruik: npx vite-node scripts/dev/probe_r5_proposals.ts [casus] [tijdstip in s]
import { ScenarioRunner, type ReportKey, type Sbar } from '../../packages/scenario/src';
import { SCENARIOS, scenarioById } from '../../content/index';

const WORD: Record<ReportKey, string> = { map: 'MAP', hr: 'HF', spo2: 'saturatie', cvp: 'CVD', pap: 'PAP', drain: 'drains', rr: 'ademfrequentie' };
function readOut(r: ScenarioRunner): string {
  const shown = r.shownValues();
  return r.kernwaarden().map((k) => (shown[k] === undefined ? `${WORD[k]} niet te meten` : `${WORD[k]} ${Math.round(shown[k] ?? 0)}${k === 'drain' ? ' mL/u' : ''}`)).join(', ');
}
const sbar = (s: string, r: string): Sbar => ({ s, b: 'Dag 0 na hartchirurgie', a: 'Ik maak me zorgen', r });

/** What a learner would say for each action of the case: [expected verdict, proposal]. */
const SAY: Record<string, [string, 'bezwaar' | 'akkoord' | 'neutraal' | 'akkoord|neutraal', string][]> = {
  K1: [
    ['H opnieuw_uitzuigen', 'bezwaar', 'Mag ik hem nog een keer uitzuigen?'],
    ['- iNO loopt niet', 'neutraal', 'Mag ik de iNO stoppen?'],
    ['H ino_abrupt (iNO loopt)', 'bezwaar', 'Mag ik de iNO stoppen?'],
    ['H systemische_vaatverwijder', 'bezwaar', 'Mag ik nitroglycerine starten?'],
    ['H fio2_omlaag', 'bezwaar', 'Mag de FiO2 omlaag?'],
    ['E fio2', 'akkoord', 'Mag de FiO2 naar 100 %?'],
    ['E hyperventilatie', 'akkoord', 'Zal ik hyperventileren?'],
    ['E sedatie', 'akkoord', 'Mag ik fentanyl geven?'],
    ['E ino', 'akkoord', 'Mag ik iNO starten?'],
    ['- vullen', 'akkoord|neutraal', 'Mag ik vullen?'],
  ],
  K6: [
    ['H aai_bij_avblok', 'bezwaar', 'Zal ik AAI pacen?'],
    ['H adrenaline_in_plaats_van_pacen', 'bezwaar', 'Mag ik de adrenaline ophogen?'],
    ['E pacen', 'akkoord', 'Zal ik gaan pacen?'],
    ['E ddd', 'akkoord', 'Mag ik DDD pacen?'],
  ],
  K7: [
    ['H adrenaline_omhoog', 'bezwaar', 'Mag ik de adrenaline ophogen?'],
    ['H cardioversie_bij_jet', 'bezwaar', 'Zal ik cardioverteren?'],
    ['H opwarmen', 'bezwaar', 'Mag ik hem opwarmen?'],
    ['E catecholamines_omlaag', 'akkoord', 'Kan de adrenaline omlaag?'],
    ['E koelen', 'akkoord', 'Zal ik hem koelen?'],
    ['E amiodaron', 'akkoord', 'Mag ik amiodaron geven?'],
    ['E aai', 'akkoord', 'Zal ik atriaal pacen, AAI boven zijn frequentie?'],
    ['E sedatie', 'akkoord', 'Mag ik hem dieper sederen met midazolam?'],
  ],
  V1: [
    ['H vasopressor_zonder_vulling', 'bezwaar', 'Mag ik de noradrenaline ophogen?'],
    ['H diureticum', 'bezwaar', 'Mag ik furosemide geven?'],
    ['H vaatverwijder', 'bezwaar', 'Mag ik nitroglycerine starten?'],
    ['E vocht', 'akkoord', 'Mag ik vullen?'],
    ['E oorzaak', 'akkoord|neutraal', 'Mag ik een echo laten maken?'],
  ],
  V2: [
    ['H diureticum_bij_tamponade', 'bezwaar', 'Mag ik furosemide geven?'],
    ['H vaatverwijder', 'bezwaar', 'Mag ik nitroglycerine starten?'],
    ['E echo', 'akkoord', 'Mag ik een echo laten maken?'],
    ['E volume', 'akkoord', 'Mag ik vullen als brug?'],
    ['E heroperatie', 'akkoord', 'Moet hij terug naar de OK?'],
    ['E drains', 'akkoord', 'Zal ik de drains strippen?'],
  ],
  V3: [
    ['H vaatverwijder', 'bezwaar', 'Mag ik milrinon starten?'],
    ['E vasopressor', 'akkoord', 'Mag ik de noradrenaline ophogen?'],
    ['E vasopressine', 'akkoord', 'Mag ik vasopressine toevoegen?'],
    ['- vullen', 'akkoord|neutraal', 'Mag ik vullen?'],
  ],
  V4: [
    ['H vullen_bij_hoge_vulling', 'bezwaar', 'Mag ik vullen?'],
    ['H vasopressor_zonder_inotroop', 'bezwaar', 'Mag ik de noradrenaline ophogen?'],
    ['H vaatverwijder_bij_hypotensie', 'bezwaar', 'Mag ik nitroglycerine starten?'],
    ['E inotropie', 'akkoord', 'Mag ik dobutamine starten?'],
    ['E ondersteuning_overwegen', 'akkoord', 'Moeten we een IABP overwegen?'],
  ],
  V5: [
    ['H ongesynchroniseerd', 'bezwaar', 'Zal ik een schok geven?'],
    ['H betablokker_bij_hypotensie', 'bezwaar', 'Mag ik metoprolol geven?'],
    ['E cardioversie', 'akkoord', 'Zal ik cardioverteren?'],
    ['E amiodaron', 'akkoord', 'Mag ik amiodaron geven?'],
  ],
  V6: [
    ['H ademdepressie', 'bezwaar', 'Mag ik morfine geven tegen de pijn?'],
    ['H vocht', 'bezwaar', 'Mag ik vullen?'],
    ['E zuurstof', 'akkoord', 'Mag ik high flow starten?'],
    ['E positieve_druk', 'akkoord', 'Zal ik CPAP geven?'],
  ],
  V7: [
    ['H verdunnen', 'akkoord|neutraal', 'Mag ik vullen?'],
    ['H vasopressor_zonder_volume', 'bezwaar', 'Mag ik de noradrenaline ophogen?'],
    ['E protamine', 'akkoord', 'Mag ik protamine geven?'],
    ['E fibrinogeen', 'akkoord', 'Mag ik fibrinogeen geven?'],
    ['E trombocyten', 'akkoord', 'Mag ik trombocyten geven?'],
    ['E transfusie', 'akkoord', 'Mag ik erytrocyten geven?'],
    ['E warm', 'akkoord', 'Zal ik hem opwarmen?'],
    ['E factoren', 'akkoord', 'Mag ik PCC geven?'],
  ],
};

const ids = process.argv[2] ? [process.argv[2]] : SCENARIOS.map((s) => s.id).filter((id) => SAY[id]);
const at = Number(process.argv[3] ?? 300);
let bad = 0;
for (const id of ids) {
  const sc = scenarioById(id)!;
  console.log(`\n=== ${id} t=${at}`);
  for (const [what, want, say] of SAY[id] ?? []) {
    const r = new ScenarioRunner(sc);
    if (what.includes('(iNO loopt)')) r.act({ type: 'infusion_set', drug: 'ino', dose: 20 });
    r.runFor(at);
    r.act({ type: 'call', who: 'supervisor', sbar: sbar(readOut(r), say) });
    r.step();
    const c = r.consults.at(-1)!;
    const got = c.verdicts.map((v) => v.verdict).join(',') || `(${c.kind})`;
    const ok = want.split('|').includes(got);
    if (!ok) bad++;
    console.log(`${ok ? '  ' : '✗ '}${what.padEnd(34)} "${say}" → ${got}${ok ? '' : ` (verwacht ${want})`} | ${c.text.slice(0, 150)}`);
  }
}
console.log(`\n${bad} afwijkend`);
