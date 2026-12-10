# Werkstand UI-spoor

Bijgewerkt: 9 december 2026.

## Waar we zijn

U1, U1.1, U3 (#41), de aanvulling U3.11–U3.15 (#44) en U4 (debrief als verslag in lagen) zijn samengevoegd.
Criteria U4: `docs/rondes/ronde-U4.md`; verslag en tegenlezing: `docs/verslag-ui-4.md`.

- Stijlen samengevoegd (stap 2, branch `claude/wonderful-dijkstra-5uyg52`, pull request #75): `basis.css` staat nu
  achteraan in `styles.css`, `ic-bed.css` en `debrief.css` achteraan in `icu.css` (A601 uitgevoerd). De declaraties
  in `icu.css` die de basis altijd overschreef, zijn weg. Bewijs: dezelfde DOM met de oude vijf en de nieuwe twee
  bestanden geeft op 14 schermen (1100, 1366 en 1920 px, ook nacht en verminderde beweging) 0 verschillen in de
  berekende stijl. Het meetscript staat niet in de repo; de werkwijze staat in de pull request.
- Alleen de U4-controles draaien: `node e2e/u4-alleen.mjs`. De referentie van de debrieftekst maakt
  `node e2e/u4-debrieftekst.mjs` (op een build van `main` e5ffe7a; zie het verslag).

- **IC 17.1 (bouwspoor, 5a) raakt UI-bestanden** op branch `claude/hopeful-mayer-sw7afz`: `icu/Bedside.tsx` (pomplijnen
  eindigen bij hun toegang, plek uit `accessPlace`; het vaste rechthoekje in de hals is weg), `icu/Prescribe.tsx`
  (knop Stand-by werkt nu, Hervatten, lumen per pomp, eerlijk label), `icu/Panels.tsx` (pomp met lumen en stand-by;
  dossier met voorgeschiedenis, OK-verslag en toegangen), `screens/Icu.tsx` (overdracht, knop Aanwijzing) en
  `screens/Debrief.tsx` (paneel Aanwijzingen). Deze schermen wachten tot die pull request is samengevoegd.

- **IC 17.3a (bouwspoor, 4a) raakt UI-bestanden** op branch `claude/elegant-sagan-kz5uas`: `icu/Results.tsx` (de
  ECG-uitslag toont 3×4 plus ritmestrook II, `EcgSheet`, met eerlijke zin eronder; de oude `EcgStrip` is weg),
  `icu/Panels.tsx` (de uitslagkaart tekent het ECG) en `icu/format.ts` (label "ECG (12 afleidingen)"). Het grote,
  inzoombare ECG-scherm (F8) blijft voor het UI-spoor; de gegevens komen uit `ecg12()` in de engine.

## Volgende stap

1. Speelmoment U4 (zie hieronder, vraag 4).
2. Pull request #75 (stijlsamenvoeging): alleen de CI.
3. Het IC-scherm wacht tot IC 15.1 en 17.1 zijn samengevoegd. Daarna: als IC 17.1 stand-by levert, de knop Stand-by in de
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
