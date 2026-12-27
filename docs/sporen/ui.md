# Werkstand UI-spoor

Bijgewerkt: 27 december 2026 (U8a gebouwd).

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
- **U5 (audit startscherm, 7 december, unslop en Impeccable):** criteria in `docs/rondes/ronde-U5.md`.
  U5a (#78), U5b (#79) en U5c (#82, kop en trainingsbalk op telefoon en tablet) zijn samengevoegd.
- **U6a (de app op de telefoon):** criteria in `docs/rondes/ronde-U6.md`, branch `ui-u6a-app`. Installeerbare web-app
  in `dist/app/` (manifest, service worker, iconen; bron in `apps/web/pwa/`), "Draai je telefoon" staand op een
  touchscherm, "Installeer als app" in Instellingen, workflow `.github/workflows/pages.yml` publiceert na een groene CI
  op `main`. Samengevoegd (#83) en gepubliceerd. Takenlijst van de gebruiker: een Sheet "Takenlijst UI startscherm CTC sim".
- **U7 (het register):** criteria in `docs/rondes/ronde-U7.md`, verslag `docs/verslag-ui-7.md`, branch
  `claude/gallant-mendel-7pe7fu`. Veld Groep hooguit 320 px (was 1349 px, liep op elk formaat buiten beeld), knop
  Opmerking rustig en met een naam per rij voor een schermlezer. Alleen de U7-controles: `node e2e/u7-alleen.mjs`.
- **U8 (lab en OK op de telefoon liggend):** criteria in `docs/rondes/ronde-U8.md` (#123), akkoord op 27 december.
  U8a is gebouwd op branch `ronde-U8a-lab` (verslag `docs/verslag-ui-8.md`; alleen deze controles:
  `node e2e/u8a-lab.mjs`, de desktopreferentie: `node e2e/u8a-maat.mjs`). Volgorde: U8a lab, U8c de inkeping van een iPhone (alle schermen, vóór het speelmoment van U8a), U8b
  de melding in de OK, U8d het lab op een tablet. U8c en U8d hebben nog geen criteria.
- **Gevonden in de tegenlezing van U5a (T2), voor de IC-ronde van dit spoor:** op smalle IC-tegels (urine en andere
  met een herkomstknop) wordt het P-merkje afgesneden door `.ntile { overflow: hidden }` en
  `.ntile-head { white-space: nowrap }`; op 800 px valt er één helemaal weg. Bestond al op `main`; U5a maakt het niet
  erger (merkje smaller dan op `main`). Het IC-scherm wacht op IC 15.1.

## Volgende stap

0. **De telefoon ligt stil (besluit gebruiker, 27 december); de tablet gaat door.** U8a (#129) wordt nog afgerond. U8c (de
   inkeping, criteria in #130) en U8b op de telefoon wachten tot de gebruiker de telefoon weer oppakt.
   Volgende: criteria voor U8d, het lab op een tablet (`/ronde-criteria U8d`). Al gemeten (27 december, met aanraking):
   1024×768: 1 van 4 schuiven heel in beeld, waardentabel 20 px hoog en over de grafieken; 768×1024: 2 van 4 schuiven,
   2 van 8 rijen; 1133×744, 820×1180 en 1180×820: L1 (bijna) heel, L3 scrolt; 1366×1024: goed. Op alle maten verzet een
   verticale veeg over een schuif de waarde (1 → 0,85), zoals op de telefoon vóór U8a.
1. De audit van alle schermen staat in `docs/ui/audit-2026-12-11.md` (14/20, Goed; zwak:
   de telefoon liggend). Voorstel daaruit: U8 lab en OK op de telefoon liggend, U9 kleine tekst en kleine doelen
   buiten de IC, en na #80 het IC-bed liggend (vraag 6) met de IC-punten uit de audit. Zie vraag 8.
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
   Gekozen (11 december): (a) eerst, in U6a; (b) kan later op dezelfde code.

8. Beslist (27 december): deze volgorde, en voor de OK alleen de melding, ook op een tablet zonder muis (zie
   `docs/rondes/ronde-U8.md`). De vraag was: audit 11 december: volgorde van de volgende rondes (U8 lab en OK op de telefoon, U9 kleine tekst en doelen, daarna
   het IC-bed liggend na #80), en voor de OK op de telefoon: alleen een eerlijke melding "deze oefening vraagt muis en
   toetsen" (voorstel), of ook een aanraakbediening (een eigen OK-ronde, ander spoor). Zonder antwoord: deze volgorde
   en alleen de melding.

9. Speelmoment U8a, op een echte telefoon, na U8c: zie je schuif en diagram tegelijk, en kun je scrollen zonder iets te
   verzetten? Is het diagram groot genoeg? Zonder antwoord blijft het zo.

## Nummers

Aannames A600–A699, vragen V400–V499. Uitgedeeld: A600–A616 (A600 vervallen), V400–V401.
