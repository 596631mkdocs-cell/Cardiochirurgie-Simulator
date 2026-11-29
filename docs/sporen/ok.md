# Werkstand OK-spoor

Bijgewerkt: 2026-11-29, na het bouwen van subdoel 10.1. Branches: `ronde-10-0-herstel` (pull request #8 naar `main`) en
`ronde-10-1-pincet` (pull request #9 naar `ronde-10-0-herstel`).

## Waar we zijn

- Ronde 9 (naald en naaldvoerder, R2.9) is klaar en staat in `main`.
- Ronde 10 is opgeknipt in 10.0 (herstel na de review van R2.9), 10.1 (pincet op de desktop), 10.2 (opvangen en
  overgeven), 10.3 (tegendruk) en 10.4 (hand en richting). Alles staat in `docs/rondes/ronde-10.md`; het verslag in
  `docs/verslag-ronde-10.md`.
- **Beide branches zijn op 29 november gerebased op `main`** (`1a2e732`, de nieuwe werkafspraken: skills, `pnpm check`,
  `pnpm stand`, tegenlezer), de onderste eerst; `pnpm check` daarna groen op allebei. De commit-id's hieronder zijn die
  van na de rebase.
- **10.0 is gebouwd** op de branch `ronde-10-0-herstel`: pull request #8 naar `main`, CI groen, wacht op de review van
  Astra (`Review R10.0`; Codex was op 29 november tijdelijk niet beschikbaar). Model van de OK-fysica: `ok-10.0`.
- **10.1 is gebouwd** op de branch `ronde-10-1-pincet`, vanaf `ronde-10-0-herstel`. Pull request #9 heeft
  `ronde-10-0-herstel` als basis, niet `main`, zodat 10.1 niet vóór 10.0 kan worden samengevoegd. Volgorde van de
  commits: eerst de referenties op de code van 10.0 (`059c4fd`), dan de falende tests (`53435f1`), dan de code. Lokaal
  groen: 559 tests, lint, typecheck, build, 257 van 257 end-to-endcontroles. Review: volledig (`Review R10.1`).
- **10.2 en 10.3:** criteria L10–L24 zijn voorlopig tot na het speelmoment van 10.1. Besloten is al: houdkracht van het
  pincet 2 N en drukgrens 1,5 N als placeholder, met in meldingen en debrief dat het modelgrenzen zonder bron zijn.

## Volgende stap

1. Wachten op de review van Astra op 10.0 (pull request #8) en op 10.1 (pull request #9), en op het speelmoment van de gebruiker met
   10.1. Zegt de gebruiker "verwerk de review van R10.0" of "R10.1": elke bevinding naspelen met een proef, verwerken
   of met reden afwijzen, en dat in het issue melden.
2. **Verandert 10.0 door de review:** `ronde-10-1-pincet` rebasen op de nieuwe `ronde-10-0-herstel`; de referenties
   opnieuw maken op de code van 10.0 (de branch van 10.0 uitchecken, `npx vite-node scripts/dev/ok_r10_referenties.ts
   --schrijf`, en de beeldsnelheid meten met `scripts/dev/fps_ok.mjs`); alle controles opnieuw draaien; aan de gebruiker
   melden wat er verschilt.
3. Na het speelmoment: bevindingen worden een aanpassing van 10.1. Daarna de criteria van 10.2 en 10.3 opnieuw
   voorleggen.

Niet zelf samenvoegen en niet aan 10.2 of 10.3 beginnen vóór de gebruiker het zegt. Er staan twee open pull requests
van dit spoor (#8 en #9): volgens `CLAUDE.md` ("Stapelen") nu alleen criteria en metingen, niet verder bouwen.

De pull requests #8 en #9 zijn geopend vóór de afspraak over de tegenlezing; de subagent `tegenlezer` heeft ze niet
gelezen. Dat kan alsnog als de gebruiker het vraagt.

## Te beslissen door de gebruiker

- De releasenaam in de app (`apps/web/src/i18n.ts`, "Release R2.9 · ronde 9") delen beide sporen; niet aangepast.
  `README.md` en `docs/test-report.md` noemen ook nog R2.9.
- De vragen V200–V206 in `docs/open-questions.md`; V206 is de vraag van het speelmoment (werkt de actieve hand, is de
  diepte te zien).

## Voor de planner

- 10.0 en 10.4 staan nog niet in `docs/tijdpad-R2.md`.
- Uit de review, voor ronde 14: één tijdlijn per poging met afgebroken steken en snelkoppelingen; een naaldwissel die
  de vorige poging bewaart; apparaat en meting in de export.

## Open escalaties

(geen)

## Nummers

Aannames A200–A399, vragen V200–V299. Laatst uitgedeeld: A212 en V206.
