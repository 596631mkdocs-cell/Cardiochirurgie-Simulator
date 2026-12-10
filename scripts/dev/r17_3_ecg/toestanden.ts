// Prints the engine states the prototype draws from. Usage: npx vite-node scripts/dev/r17_3_ecg/toestanden.ts
import { moments } from './casussen';

for (const m of moments()) console.log(m.caseId.padEnd(3), m.label.padEnd(7), `t=${String(m.t).padStart(4)}`, m.population.padEnd(11), JSON.stringify(m.input));
