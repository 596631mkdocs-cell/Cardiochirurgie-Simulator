# Werkstand UI-spoor

Bijgewerkt: 3 december 2026.

## Waar we zijn

U1, U1.1 en U3 zijn samengevoegd (U3 als #41). #38, een tweede bouw van U3 door een andere sessie, is gesloten als
vervangen; wat daar beter was (U3.11–U3.15: reanimatiebalk boven de monitor, klokbalk bij bellen, sein één keer,
twee meldingen, opdrachten onderaan voorschrijven, label "loopt") staat in pull request #44 op branch
`claude/magical-brahmagupta-fvp6mo`. Criteria onderaan `docs/rondes/ronde-U3.md`; verslag en tegenlezing in
`docs/verslag-ui-3.md`.

- De basis staat nog in `apps/web/src/basis.css` (A601); U3 voegt `apps/web/src/ic-bed.css` toe (na `basis.css`).

- **IC 17.1 (bouwspoor, 5a) raakt UI-bestanden** op branch `claude/hopeful-mayer-sw7afz`: `icu/Bedside.tsx` (pomplijnen
  eindigen bij hun toegang, plek uit `accessPlace`; het vaste rechthoekje in de hals is weg), `icu/Prescribe.tsx`
  (knop Stand-by werkt nu, Hervatten, lumen per pomp, eerlijk label), `icu/Panels.tsx` (pomp met lumen en stand-by;
  dossier met voorgeschiedenis, OK-verslag en toegangen), `screens/Icu.tsx` (overdracht, knop Aanwijzing) en
  `screens/Debrief.tsx` (paneel Aanwijzingen). Deze schermen wachten tot die pull request is samengevoegd.

## Volgende stap

1. Review van de aanvulling U3.11–U3.15: de CI en het speelmoment (U3 en de aanvulling samen spelen: V1 en V8).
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
