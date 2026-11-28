# Werkstand OK-spoor

Bijgewerkt: 2026-11-28, na het uitwerken van ronde 10 (criteria, nog geen code). Branch: `ronde-10-pincet`.

## Waar we zijn

- Ronde 9 (naald en naaldvoerder, R2.9) is klaar en staat in `main`.
- Ronde 10 is opgeknipt in 10.0 (herstel na de review van R2.9), 10.1 (pincet op de desktop), 10.2, 10.3 en 10.4
  (hand en richting). Alles staat in `docs/rondes/ronde-10.md`.
- **10.0:** de vier kruisproeven uit de review (issue #4, `Review R2.9`) zijn nagespeeld op `main` en gaven de getallen
  van de reviewer. Criteria M1–M6 met de aanpak staan klaar; beslispunten 10–16 wachten op de gebruiker.
- **10.1:** criteria L1–L9 zijn akkoord (28 november 2026), met de afwijkingen van de gebruiker verwerkt.
- Er is nog niets gebouwd. De proeven van deze sessie staan niet in de repo; ze worden in 10.0 de tests
  `apps/web/src/ok/ronde10-herstel.test.ts` en de proef `scripts/dev/ok_r10_0_kruisproeven.ts`.

## Volgende stap

1. Akkoord van de gebruiker op M1–M6 en beslispunten 10–16.
2. 10.0 bouwen op een eigen branch vanaf `main` (bijvoorbeeld `ronde-10-0-herstel`): eerst de vier kruisproeven als
   falende tests, dan de code. Eigen pull request, volledige review (`Review R10.0`).
3. Na het samenvoegen van 10.0: de referentie-exports voor L7 maken op die commit en de beeldsnelheid meten (L9). Dan
   10.1 bouwen. Na 10.1 een kort speelmoment van de gebruiker, vóór 10.2.

## Te beslissen door de gebruiker

Beslispunten 10–16 in `docs/rondes/ronde-10.md`. Twee ervan raken iets buiten het spoor en gebeuren niet zonder
akkoord: een veld `model` in de export (14) en ESLint op de OK-logica (16).

## Voor de planner

- 10.0 en 10.4 staan nog niet in `docs/tijdpad-R2.md`.
- Uit de review, voor ronde 14: één tijdlijn per poging met afgebroken steken en snelkoppelingen; een naaldwissel die
  de vorige poging bewaart; apparaat en meting in de export.

## Open escalaties

(geen)

## Nummers

Aannames A200–A399, vragen V200–V299. Laatst uitgedeeld: geen.
