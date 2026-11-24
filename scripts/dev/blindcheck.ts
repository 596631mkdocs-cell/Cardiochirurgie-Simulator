// Ontwikkelhulp ronde 2: welke logregels noemen een blinde term tijdens het spelen?
import { findBlindTerms, playScript } from '../../packages/scenario/src';
import { RUN_SCRIPTS, SCENARIOS } from '../../content/index';
const KINDS = ['gebeurtenis', 'actie', 'bevinding', 'besluit', 'waarschuwing', 'systeem'];
for (const s of SCENARIOS) {
  for (const actions of [...RUN_SCRIPTS.filter((x) => x.scenario === s.id).map((x) => x.actions), []]) {
    const r = playScript(s, actions);
    for (const l of r.log) if (KINDS.includes(l.kind) && findBlindTerms(l.text, s.blind_terms).length) console.log(s.id, l.kind, l.ref, '|', l.text);
  }
}
