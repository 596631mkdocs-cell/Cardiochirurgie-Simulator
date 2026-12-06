// Builds one self-contained HTML file for the paired replay in a browser.
//   node scripts/dev/replay-gepaard/build.mjs [uit.html]      (default .werk/replay/replay-gepaard.html)
import { build } from 'vite';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const hier = dirname(fileURLToPath(import.meta.url));
const uit = process.argv[2] ?? '.werk/replay/replay-gepaard.html';
// Vite (already a dependency of the project) in library mode, one IIFE, nothing written to disk.
const r = await build({
  configFile: false,
  logLevel: 'warn',
  build: { write: false, minify: true, target: 'es2020', lib: { entry: `${hier}/browser.ts`, formats: ['iife'], name: 'replayGepaardBundle' }, rollupOptions: { output: { inlineDynamicImports: true } } },
});
const out = (Array.isArray(r) ? r[0] : r).output[0];
const js = out.code.replace(/<\/script/gi, '<\\/script');
const html = `<!DOCTYPE html>
<html lang="nl"><head><meta charset="utf-8"><title>Gepaard naspelen — dienstsimulator (meting)</title>
<style>body{font:15px system-ui,sans-serif;max-width:52rem;margin:2rem auto;padding:0 1rem}pre{white-space:pre-wrap;background:#f3f3f3;padding:1rem}</style></head>
<body>
<h1>Gepaard naspelen</h1>
<p><strong>Trainingssimulatie, geen klinisch hulpmiddel.</strong> Dit is een meting van de rekenomgeving: speelt deze browser een runlog bit voor bit na zoals Node 22 en Node 24?</p>
<p><button id="standaard">Speel V1 zonder handelingen (runlog uit Node 22)</button> of kies een runlog (JSON): <input type="file" id="bestand" accept=".json,application/json"></p>
<pre id="uit">Nog niets gespeeld.</pre>
<script>${js}</script>
</body></html>`;
mkdirSync(dirname(uit), { recursive: true });
writeFileSync(uit, html);
console.log(`${uit} (${Math.round(html.length / 1024)} kB)`);
