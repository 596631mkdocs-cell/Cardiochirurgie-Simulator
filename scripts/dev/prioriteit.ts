// Writes docs/kalibratie/prioriteit.md: register values ordered by their influence on the course, per case, for the
// expert review (from the sensitivity analysis of round 6b-A.4). Usage: npx vite-node scripts/dev/prioriteit.ts
import { writeFileSync } from 'node:fs';
import { leesResultaat } from '../../content/test/r6bA4-analyse';
import { prioriteitRapport } from '../../content/test/prioriteit';

writeFileSync(new URL('../../docs/kalibratie/prioriteit.md', import.meta.url), prioriteitRapport(leesResultaat()));
console.log('docs/kalibratie/prioriteit.md geschreven');
