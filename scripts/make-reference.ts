// Regenerate the stored L1 reference values. Only run this after a deliberate model change,
// together with an engine version bump and a note in docs/adr (§6).
import { writeFileSync } from 'node:fs';
import { REF_CASES, runRefCase } from '../packages/physio-engine/test/reference-set';
import { ENGINE_VERSION } from '../packages/physio-engine/src';

const ref: Record<string, Record<string, number>> = {};
for (const c of REF_CASES) ref[c.id] = runRefCase(c, 'L1');
writeFileSync(
  new URL('../packages/physio-engine/test/reference/l1-reference.json', import.meta.url),
  JSON.stringify({ engine_version: ENGINE_VERSION, generated: new Date().toISOString().slice(0, 10), cases: ref }, null, 2) + '\n',
);
console.log('L1-referentie geschreven:', Object.keys(ref).length, 'cases');
