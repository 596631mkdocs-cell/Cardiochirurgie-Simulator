# Ronde 11, meting: een vervormbaar kussen

Een meting, geen productcode. Staat los van `apps/web/src/ok/`. De uitkomst staat in `docs/rondes/ronde-11.md`, de ruwe
uitvoer in `docs/rondes/ronde-11-meting/`. Draai alles vanuit de projectmap.

| Bestand | Wat | Hoe |
| --- | --- | --- |
| `model.ts` | Eerste model: tetraëdermaas met XPBD in kleine stappen, naald als kernelkoppeling, de beweging B8 | – |
| `proeven.ts` | Rekentijd, energie, trillen, erdoorheen prikken en B8 op het eerste model | `npx vite-node scripts/dev/r11_kussen/proeven.ts [tijd] [energie] [rust] [tunnel] [b8] [stap]` |
| `qs.ts` | Het voorstel van de subagent `fysica-ontwerper`: quasi-statisch lineair kussen | – |
| `proeven_qs.ts` | Dezelfde vragen aan het voorstel, plus de controles van de bouwer; foutcode 1 als een controle faalt | `npx vite-node scripts/dev/r11_kussen/proeven_qs.ts [tijd] [b8] [stap] [stabiel] [evenwicht] [boog] [mutatie]` |
| `browser.mjs` | Beeldsnelheid in headless Chromium per maas; bouwt `pagina.html` in `.werk/r11/pagina/` | `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node scripts/dev/r11_kussen/browser.mjs [--kort] [--gpu] [--kop]` |
| `pagina.ts`, `pagina.html` | De pagina van de browsermeting. Door een mens geopend meet ze uit zichzelf en toont de getallen, voor een laptop met een echte GPU | open `.werk/r11/pagina/pagina.html` |
| `kussen.mjs` | Het kussen van de meting (placeholders) en de gevallen van de browsermeting | – |
| `register.ts` | De registerwaarden die de proeven gebruiken (`or.json`) | – |

Tijdmetingen vragen een rustige machine: draai niets anders tegelijk. Zet geen losse proefscripts in `.werk/`; ESLint
doorzoekt die map.
