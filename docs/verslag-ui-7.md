# Verslag UI-ronde U7: het parameterregister

Criteria: `docs/rondes/ronde-U7.md`. Eén scherm (`screens/Register.tsx`) en de registerstijlen in `icu.css`.

## Wat er veranderde

- **Veld Groep.** De keuzelijst is hooguit 320 px breed (was 1349 px, zo breed als de titel van de groep
  mitralisannulus). De werkbalk is op 1366 px twee regels in plaats van drie, en niets loopt meer buiten de werkbalk of
  het venster, ook niet op 1024, 844×390 en 390×844. Een lange titel is in de gesloten lijst afgekapt; de volledige
  titel staat in de tooltip en in de opengeklapte lijst. De titels zelf zijn niet veranderd.
- **Knop Opmerking.** Normaal gewicht en de tweede tekstkleur, zodat de parameter het zwaarste in de rij is. Voor een
  schermlezer heet de knop "Opmerking bij <id>, <profiel>" (verborgen tekst achter het zichtbare woord, zodat de
  zichtbare tekst in de naam blijft). Met een opmerking erin toont hij het begin ervan, gevolgd door "opmerking bij …";
  het potloodje wordt niet voorgelezen.
- Alleen de U7-controles draaien: `node e2e/u7-alleen.mjs` (leest het U7-blok uit `e2e/run.mjs`).
- Schermafdrukken na de ronde: `docs/ui/u7/` (maken met `node docs/ui/u7/maak.mjs`).

- **Gevonden in de audit na de pull request:** de verborgen rijnaam (`.sr-only`, `position: absolute`) ontsnapte aan
  het scrollvak van de tabel, waardoor de hele pagina op 844 px 177 px en op 390 px 631 px opzij scrolde. Het
  scrollvak is nu hun bevattend blok (`position: relative`); U7.1 controleert ook dat de pagina niet opzij scrolt.

## Wat nog niet klopt

- De tabel zelf is minstens 1073 px breed; op een tablet of telefoon scrolt hij binnen zijn vak horizontaal. Dat was zo
  en hoort niet bij deze ronde (zie de audit).
- De opengeklapte lijst Groep is op een desktop nog steeds zo breed als de langste titel; dat tekent de browser.

## Tegenlezing

Niet gedaan: R0 (alleen scherm en stijlen), de werkwijze vraagt er dan geen.

## Controle

`pnpm check` lokaal: test, lint, typecheck, build en e2e groen (401/401, ook U7.1–U7.4). `test:zwaar` rood met 888 van
888 tests geslaagd en één fout van Vitest zelf ("Timeout calling onTaskUpdate"); daar gaat #84 over. U7 raakt geen
package.
