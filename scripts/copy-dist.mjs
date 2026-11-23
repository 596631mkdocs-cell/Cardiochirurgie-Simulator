// Copy the single-file build to /dist with a versioned, shareable name.
import { copyFileSync, mkdirSync, statSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = resolve(root, 'apps/web/dist/index.html');
const outDir = resolve(root, 'dist');
mkdirSync(outDir, { recursive: true });
const out = resolve(outDir, 'dienstsimulator-R2.html');
copyFileSync(src, out);
console.log(`Statische build: ${out} (${(statSync(out).size / 1024).toFixed(0)} kB)`);
