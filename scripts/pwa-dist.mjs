// Assemble the installable app (UI round U6a, docs/rondes/ronde-U6.md): dist/app/ with the single-file build as
// index.html, the manifest, the icons and a service worker whose cache name follows the build.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pwa = resolve(root, 'apps/web/pwa');
const out = resolve(root, 'dist/app');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const html = readFileSync(resolve(root, 'apps/web/dist/index.html'));
writeFileSync(resolve(out, 'index.html'), html);
for (const f of ['manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png']) {
  copyFileSync(resolve(pwa, f), resolve(out, f));
}
const version = createHash('sha256').update(html).digest('hex').slice(0, 12);
writeFileSync(resolve(out, 'sw.js'), readFileSync(resolve(pwa, 'sw.js'), 'utf8').replaceAll('__VERSION__', version));
// GitHub Pages: serve files as they are (no Jekyll).
writeFileSync(resolve(out, '.nojekyll'), '');
console.log(`App voor de telefoon: ${out} (cache ${version})`);
