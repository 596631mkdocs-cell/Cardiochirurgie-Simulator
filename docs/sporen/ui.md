# Werkstand UI-spoor

Bijgewerkt: 2 december 2026.

## Waar we zijn

U1 en U1.1 (basis en startmenu A) zijn samengevoegd. U3 (IC aan bed B en voorschrijven B, met F6, F7 en F10 uit het
speelmoment van 2 december) is gebouwd op branch `claude/magical-brahmagupta-fvp6mo`, met een pull request naar
`main`. Criteria: `docs/rondes/ronde-U3.md`; verslag met tegenlezing: `docs/verslag-ui-3.md`; schermafdrukken:
`docs/ui/u3/na/`. `pnpm check` groen (1560 tests, e2e 303/303).

- De basis staat nog in `apps/web/src/basis.css` (A601); U3 voegt `apps/web/src/ic-bed.css` toe (na `basis.css`).

## Volgende stap

1. Review U3: de CI en het speelmoment van de gebruiker (IC-dienst V1 spelen: werkbalk, voorschrijven naast de
   monitor, tab Medicatie, tab Trends, de cartoon).
2. Daarna U4: debrief (B).
3. Eigen kleine PR: `basis.css` en `ic-bed.css` opnemen in `styles.css` en `icu.css` (#31 is samengevoegd).
4. Als IC 17.1 stand-by levert: de knop Stand-by in de medicatietab aanzetten (staat er nu uit, met uitleg). Als IC
   17.3 het 12-afleidingen-ECG levert: een plek voor het grote ECG (F8), als kijkpaneel of venster.

## Open escalaties

Geen.

## Te beslissen door de gebruiker

1. Speelmoment U3: werkt de werkbalk met één paneel naast de monitor? Zonder antwoord blijft het zo.
2. V400: referentielijn in de trends bij aankomst (zo gebouwd) of de preoperatieve waarde zodra 17.1 die geeft?
   Zonder antwoord: bij aankomst.
3. Volgorde in de werkbalk (A605): handelen boven, kijken eronder (zo gebouwd), of "Aan bed" helemaal bovenaan zoals
   in de mockup? Zonder antwoord blijft het zo.

## Nummers

Aannames A600–A699, vragen V400–V499. Uitgedeeld: A600–A607 (A600 vervallen), V400–V401.
