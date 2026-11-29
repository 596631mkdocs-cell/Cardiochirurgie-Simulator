# Werkstand OK-spoor

Bijgewerkt: 2026-11-29, na het bouwen van subdoel 10.0. Branch: `ronde-10-0-herstel` (pull request #8 naar `main`).

## Waar we zijn

- Ronde 9 (naald en naaldvoerder, R2.9) is klaar en staat in `main`.
- Ronde 10 is opgeknipt in 10.0 (herstel na de review van R2.9), 10.1 (pincet op de desktop), 10.2 (opvangen en
  overgeven), 10.3 (tegendruk) en 10.4 (hand en richting). Alles staat in `docs/rondes/ronde-10.md`.
- **10.0 is gebouwd** op de branch `ronde-10-0-herstel` (vanaf `ronde-10-pincet`, die alleen de criteria bevat). Eerst
  de falende tests (commit `431620e`), dan de code. Op 29 november gerebased op `main` (`1a2e732`, de nieuwe
  werkafspraken); `pnpm check` daarna groen. Lokaal groen: 540 tests, lint, typecheck, build, 245 van 245
  end-to-endcontroles. Pull request #8 naar `main` staat open, met "Review: volledig" (`Review R10.0`). Verslag:
  `docs/verslag-ronde-10.md`. Model van de OK-fysica: `ok-10.0`.
- **10.1:** criteria L1–L9 zijn akkoord (28 november 2026). Nog niet begonnen.
- **10.2 en 10.3:** criteria L10–L24 zijn voorlopig tot na het speelmoment van 10.1. Besloten is al: houdkracht van het
  pincet 2 N en drukgrens 1,5 N als placeholder, met in meldingen en debrief dat het modelgrenzen zonder bron zijn.

## Volgende stap

1. Wachten op de review van Astra op pull request #8 (issue `Review R10.0`). Zegt de gebruiker "verwerk de
   review van R10.0": elke bevinding naspelen met een proef, verwerken of met reden afwijzen, en dat in het issue
   melden.
2. Na het samenvoegen van 10.0 (door de gebruiker): op die commit de referentie-exports voor L7 maken en de
   beeldsnelheid meten (L9). Dan 10.1 bouwen op een nieuwe branch vanaf `main`.
3. Na 10.1 een kort speelmoment van de gebruiker; daarna de criteria van 10.2 en 10.3 opnieuw voorleggen.

Niet zelf samenvoegen en niet aan 10.1 beginnen vóór de gebruiker het zegt.

## Te beslissen door de gebruiker

- De releasenaam in de app (`apps/web/src/i18n.ts`, "Release R2.9 · ronde 9") delen beide sporen; niet aangepast.
  `README.md` en `docs/test-report.md` noemen ook nog R2.9.
- De vragen V200–V203 in `docs/open-questions.md`.

## Voor de planner

- 10.0 en 10.4 staan nog niet in `docs/tijdpad-R2.md`.
- Uit de review, voor ronde 14: één tijdlijn per poging met afgebroken steken en snelkoppelingen; een naaldwissel die
  de vorige poging bewaart; apparaat en meting in de export.

## Open escalaties

(geen)

## Nummers

Aannames A200–A399, vragen V200–V299. Laatst uitgedeeld: A206 en V203.
