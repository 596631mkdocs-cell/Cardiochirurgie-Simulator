# Werkstand UI-spoor

Bijgewerkt: 11 december 2026.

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

- **U5 (audit startscherm, 7 december, unslop en Impeccable):** criteria in `docs/rondes/ronde-U5.md`.
  U5a (#78) en U5b (#79) zijn samengevoegd. U5c (kop en trainingsbalk op telefoon en tablet: menuknop, balk van één
  regel met "Uitleg", navigatie op één regel bij 1024 px, versie "Prototype R2, in ontwikkeling") op `ui-u5c-kop`. Takenlijst van de gebruiker: een Sheet "Takenlijst UI startscherm CTC sim".
- **Gevonden in de tegenlezing van U5a (T2), voor de IC-ronde van dit spoor:** op smalle IC-tegels (urine en andere
  met een herkomstknop) wordt het P-merkje afgesneden door `.ntile { overflow: hidden }` en
  `.ntile-head { white-space: nowrap }`; op 800 px valt er één helemaal weg. Bestond al op `main`; U5a maakt het niet
  erger (merkje smaller dan op `main`). Het IC-scherm wacht op IC 15.1.

## Volgende stap

1. U5c: speelmoment gedaan (11 december, "ziet er beter uit"); samenvoegen zodra de CI groen is. De rest later, in
   deze volgorde: de app op de telefoon (vraag 7), het IC-bed liggend (vraag 6), het register (veld Groep, knop
   Opmerking) en een nieuwe Impeccable-audit.
2. Speelmoment U4 (zie hieronder, vraag 4).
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
5. Speelmoment U5: leest het startscherm rustig, en klopt het monitorfragment in de IC-tegel? Zonder antwoord blijft het
   zo.
6. Beslist (11 december): het IC-bed is op de telefoon alleen liggend beschikbaar (optie a), met een compacte monitor
   en in staande stand een melding "draai je telefoon". Bouwen later; de gebruiker wil de rest nu niet.
7. Beslist (11 december): op de telefoon moet het een app zijn, niet een pagina in de browser. Nog te kiezen hoe:
   (a) een installeerbare web-app (PWA: icoon op het beginscherm, volledig scherm, liggend vastgezet op Android; op
   iPhone zet de browser liggend niet vast, daar blijft de melding "draai je telefoon"; nodig: de build op een vaste
   https-plek, bijvoorbeeld GitHub Pages, en een manifest en service worker), of (b) een echte app via Capacitor
   (App Store en Play Store, liggend overal vast; nodig: Xcode, een Apple-ontwikkelaarsaccount en bouwen per platform).
   Voorstel (a) eerst; (b) kan later op dezelfde code. Zonder antwoord (a).

## Nummers

Aannames A600–A699, vragen V400–V499. Uitgedeeld: A600–A612 (A600 vervallen), V400–V401.
