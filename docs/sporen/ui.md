# Werkstand UI-spoor

Bijgewerkt: 6 december 2026.

## Waar we zijn

U1, U1.1, U3 (#41) en de aanvulling U3.11–U3.15 (#44) zijn samengevoegd. U4 (debrief als verslag in lagen, voorstel B)
is gebouwd op branch `claude/happy-brown-r6d3sl` en staat in een pull request (zie `pnpm stand`). Criteria:
`docs/rondes/ronde-U4.md`; verslag en tegenlezing (T1–T7, alle verwerkt): `docs/verslag-ui-4.md`.

- De basis staat nog in `apps/web/src/basis.css` (A601); U3 voegt `ic-bed.css` toe, U4 `debrief.css` (in die volgorde).
- Alleen de U4-controles draaien: `node e2e/u4-alleen.mjs`. De referentie van de debrieftekst maakt
  `node e2e/u4-debrieftekst.mjs` (op een build van `main` e5ffe7a; zie het verslag).

- **IC 17.1 (bouwspoor, 5a) raakt UI-bestanden** op branch `claude/hopeful-mayer-sw7afz`: `icu/Bedside.tsx` (pomplijnen
  eindigen bij hun toegang, plek uit `accessPlace`; het vaste rechthoekje in de hals is weg), `icu/Prescribe.tsx`
  (knop Stand-by werkt nu, Hervatten, lumen per pomp, eerlijk label), `icu/Panels.tsx` (pomp met lumen en stand-by;
  dossier met voorgeschiedenis, OK-verslag en toegangen), `screens/Icu.tsx` (overdracht, knop Aanwijzing) en
  `screens/Debrief.tsx` (paneel Aanwijzingen). Deze schermen wachten tot die pull request is samengevoegd.

## Volgende stap

1. Review van U4: de CI en het speelmoment van de gebruiker (een voorbeeldrun en een eigen run in de debrief lezen).
2. Eigen kleine PR: `basis.css`, `ic-bed.css` en `debrief.css` opnemen in `styles.css` en `icu.css`.
3. Het IC-scherm wacht tot IC 15.1 is samengevoegd. Daarna: als IC 17.1 stand-by levert, de knop Stand-by in de
   medicatietab aanzetten; als IC 17.3 het 12-afleidingen-ECG levert, een plek voor het grote ECG (F8).
4. Mogelijke volgende ronde: debrief A (tijdlijn als ingang) bovenop B, als het speelmoment daarom vraagt.

## Open escalaties

Geen.

## Te beslissen door de gebruiker

1. Speelmoment U3: werkt de werkbalk met één paneel naast de monitor? Zonder antwoord blijft het zo.
2. V400: referentielijn in de trends bij aankomst (zo gebouwd) of de preoperatieve waarde zodra 17.1 die geeft?
   Zonder antwoord: bij aankomst.
3. Volgorde in de werkbalk (A605): handelen boven, kijken eronder (zo gebouwd), of "Aan bed" helemaal bovenaan zoals
   in de mockup? Zonder antwoord blijft het zo.
4. Speelmoment U4: leest de debrief als verslag, en is de volgorde goed (beslismomenten direct na "In het kort", vóór
   werkwijze en tijdlijn)? Zonder antwoord blijft het zo.

## Nummers

Aannames A600–A699, vragen V400–V499. Uitgedeeld: A600–A609 (A600 vervallen), V400–V401.
