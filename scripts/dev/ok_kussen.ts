// Ronde 7: de modelvoorspelling voor de vergelijking met een fysiek oefenkussen (registerwaarden), als markdown.
// Plak de uitvoer in docs/kalibratie/R7-oefenkussen.md; ronde7.test.ts controleert dat de tabel daar klopt.
import { padPredictions } from '../../apps/web/src/ok/sim';
import { padTableMarkdown } from '../../apps/web/src/ok/pad';
import { orParams } from '../../apps/web/src/ok/params';

const p = orParams();
console.log(`Naald: straal ${p.needleRadius} mm, boog ${p.needleArc}°. Kussen ${p.thickness} mm dik.\n`);
for (const line of padTableMarkdown(padPredictions(p))) console.log(line);
