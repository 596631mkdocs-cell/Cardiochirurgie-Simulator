# Werkstand OK-spoor

Bijgewerkt: 2026-11-28, na het uitwerken van ronde 10 tot en met 10.3 (criteria, nog geen code). Branch: `ronde-10-pincet`.

## Waar we zijn

- Ronde 9 (naald en naaldvoerder, R2.9) is klaar en staat in `main`.
- Ronde 10 is opgeknipt in 10.0 (herstel na de review van R2.9), 10.1 (pincet op de desktop), 10.2 (opvangen en
  overgeven), 10.3 (tegendruk) en 10.4 (hand en richting). Alles staat in `docs/rondes/ronde-10.md`, met bovenaan een
  samenvatting van tien regels.
- **Er is nog niets gebouwd, ook 10.0 niet.** Op GitHub staat geen branch of pull request van 10.0 (nagekeken op 28
  november; de enige open pull request is #5 van het IC-spoor). De gebruiker ging ervan uit dat 10.0 al op review
  wachtte; dat staat als beslispunt 17 in het rondebestand.
- **10.0:** de vier kruisproeven uit de review (issue #4) zijn nagespeeld op `main`. Criteria M1–M7 en de aanpak staan
  klaar. De kleine keuzes (10–13, 15, 16) heeft de bouwer gemaakt, op verzoek van de gebruiker.
- **10.1:** criteria L1–L9 zijn akkoord (28 november 2026).
- **10.2 en 10.3:** criteria L10–L17 en L18–L24 zijn uitgewerkt, met rekenvoorbeelden; nog niet beoordeeld.
- De proeven van deze sessie staan niet in de repo. Ze worden bij het bouwen de tests `ronde10-herstel.test.ts`,
  `ronde10-2.test.ts`, `ronde10-3.test.ts` en de proef `scripts/dev/ok_r10_0_kruisproeven.ts`.

## Volgende stap

1. Het startsein van de gebruiker voor 10.0 (beslispunt 17) en zijn antwoord op 14, 18 en 19.
2. 10.0 bouwen op een eigen branch vanaf `main` (bijvoorbeeld `ronde-10-0-herstel`): eerst de kruisproeven als falende
   tests, dan de code. Eigen pull request, volledige review (`Review R10.0`).
3. Na het samenvoegen van 10.0: de referentie-exports voor L7 maken op die commit en de beeldsnelheid meten (L9). Dan
   10.1; daarna een kort speelmoment van de gebruiker; dan 10.2 en 10.3, elk een eigen pull request.

## Te beslissen door de gebruiker

In `docs/rondes/ronde-10.md`, onder "Open: van jou": 17 (10.0 bouwen), 14 (veld `model` in de export; raakt het
formaat), 18 (houdkracht van het pincet tegenover het weefsel), 19 (waar tegendruk, en wat te hard is).

## Voor de planner

- 10.0 en 10.4 staan nog niet in `docs/tijdpad-R2.md`.
- Uit de review, voor ronde 14: één tijdlijn per poging met afgebroken steken en snelkoppelingen; een naaldwissel die
  de vorige poging bewaart; apparaat en meting in de export.

## Open escalaties

(geen)

## Nummers

Aannames A200–A399, vragen V200–V299. Laatst uitgedeeld: geen.
