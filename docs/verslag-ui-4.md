# Verslag UI-ronde U4: debrief als verslag in lagen (B)

Spoor UI. Eén pull request. Criteria: [`docs/rondes/ronde-U4.md`](rondes/ronde-U4.md). Review: de CI en het speelmoment
van de gebruiker.

## Wat er veranderde

- **Inhoudsopgave links** (`screens/Debrief.tsx`, `DebriefToc`): een `nav` "Inhoud van de debrief" van 200 px met een
  link per onderdeel, in drie groepen (Terugkijken, Opnieuw, Naslag), met aantallen waar dat helpt ("Beslismomenten
  (3)", "Opdrachten (2)"). Een klik brengt het onderdeel bovenaan de kolom; de huidige plek is gemarkeerd
  (`aria-current`) en schuift mee bij scrollen, ook bij een andere venstermaat. De focus gaat mee naar het gekozen
  onderdeel, zodat Tab en een schermlezer daar verder gaan. Op een laag scherm scrolt de inhoudsopgave zelf mee, zodat
  de gemarkeerde link in beeld blijft. Onderaan de kolom (waar de laatste onderdelen niet tot bovenaan komen) is het
  gekozen onderdeel gemarkeerd als het in beeld is, anders het laatste (A609). De lijst wordt uit de pagina zelf gelezen, dus onderdelen die er niet
  zijn (geen beslismomenten) staan er ook niet in (A608).
- **Eén kolom** van hooguit 920 px in plaats van twee kolommen; het lege vlak onder de tijdlijn is weg.
- **In het kort bovenaan**: titel, uitkomst (het grootste woord, 28 px), de indicatieve score kleiner (20 px, was 32
  px) met subscores en weging, en direct daaronder "Jouw beloop: wat ging goed, wat niet". Bij 1366×768 staat het hele
  beloop van V1 zonder scrollen in beeld.
- **Volgorde**: beslismomenten direct na "In het kort", dan werkwijze, tijdlijn, wat gebeurde er, opdrachten,
  interpretaties, overleg, MDO; daarna "Opnieuw" (deze patiënt, terugzetten, wat als) en "Naslag" (leerpunten,
  beperkingen, achtergrond, replay en export).
- **Stijl** in een eigen bestand `apps/web/src/debrief.css`, na `ic-bed.css`; het reviewscherm deelt `icu.css` en is
  niet veranderd.
- **Ongewijzigd**: elke paneeltitel, alle tekst, alle knoppen, het Markdown-verslag (`debrief/report.ts`), engine,
  scoring en scenario's. Geen paneel is dichtgeklapt.

## Controles

- Referentie eerst: `node e2e/u4-debrieftekst.mjs` op de build van `main` e5ffe7a, eigen commit, twee keer gedraaid en
  byte-gelijk: 22 debriefs (goed en schadelijk van elk scenario), 396 onderdelen. Na de tegenlezing (T5) opnieuw
  gemaakt op e5ffe7a met de titel en de regel eronder ("Voorbeeldrun (gescript), geen eigen poging. …"): 440
  onderdelen, weer twee keer gedraaid en byte-gelijk.
- De e2e-controles U4.1–U4.7 (acht controles) zijn eerst geschreven en faalden op `main` (geen inhoudsopgave, geen
  kolom; het blok brak af bij de eerste klik). `node e2e/u4-alleen.mjs` draait alleen dit blok.
- Mutatieproeven (in een eigen werkmap): een link die naar het eind springt in plaats van naar het onderdeel → U4.2
  rood; "Jouw beloop" verborgen met CSS → U4.4 rood; het label "Voorbeeldrun (gescript) …" weggelaten → U4.6 rood
  (22 verschillen, alle op "label").
- `pnpm check`: zie de pull request.

## Eigen controle (docs/lessen-uit-reviews.md)

- 1–5, 9, 11, 12, 15, 16, 20–24: niet van toepassing; U4 raakt geen model, register, grens of fysica.
- 6 (test moet rood kunnen worden): gedaan; de U4-controles faalden op `main` en de drie mutatieproeven hierboven maken
  U4.2, U4.4 en U4.6 rood.
- 7 (exacte referenties): de referentie is tekst, geen getallen; JSON is daar exact.
- 8 (controle die kan falen): U4.6 noemt per verschil de run en het onderdeel, en faalt ook op een onderdeel dat er
  nieuw bij komt.
- 10 (scanners): niet van toepassing, geen broncodescan.
- 13 (geen bron zonder nalezen): geen bronnen toegevoegd.
- 14 (getallen uit de uitvoer): 22 debriefs, 396 en 440 onderdelen, de px-maten en de mutatie-uitkomsten komen uit
  de uitvoer van deze sessie.
- 17 (wat mag veranderen ligt vooraf vast): U4.6 laat niets vrij; alleen het nieuwe `aria-label="In het kort"` is
  geen paneel en telt niet als onderdeel.
- 18 (verschillen op onafgeronde waarden): niet van toepassing.
- 19 (e2e racet niet tegen de klok): de debrief heeft geen lopende klok; de eigen run in de controle wordt gepauzeerd
  en met `runFor` gespeeld.
- 25 (melding pas af als de gebruiker haar ziet): de controles lezen het scherm (zichtbaarheid, positie, focus), niet
  alleen de DOM.
- 26 (toets beide kanten op): T4 vond dat U4.4 niet kon vallen (een verborgen regel heeft bottom 0); nu eist de
  controle hoogte, positie binnen de kolom en `checkVisibility`.

## Tegenlezing

Blind, in een eigen werkmap, op commit 36dfb8b. Zeven bevindingen; alle nagespeeld en verwerkt in 0607ebc, met tests
die eerst faalden (commit ervoor).

| | Bevinding | Wat ermee gebeurde |
| --- | --- | --- |
| T1 | U4.2 klikte alleen het laatste onderdeel, waar "naar het eind" en "naar boven" samenvallen; een link die altijd naar het eind sprong bleef groen | De controle klikt nu ook "Tijdlijn" en eist daar dy ≤ 2 px; de mutatie maakt haar rood |
| T2 | Met het toetsenbord bleef de focus in de inhoudsopgave na het kiezen | De focus gaat naar het onderdeel (`tabIndex=-1`, `focus({ preventScroll })`), met een focusrand bij toetsenbordgebruik; de controle eist de focus |
| T3 | Bij 1024×600 viel de markering buiten de inhoudsopgave (die scrolt zelf) | De inhoudsopgave scrolt de gemarkeerde link in beeld; nieuwe controle bij 1024×600 |
| T4 | U4.4 slaagde ook als "Jouw beloop" verborgen was | De controle eist hoogte, positie in de kolom en `checkVisibility`; de mutatie maakt haar rood |
| T5 | U4.6 dekte de titel en het label "Voorbeeldrun (gescript), geen eigen poging." niet | Beide als onderdeel in de referentie, opnieuw gemaakt op e5ffe7a; de mutatie maakt U4.6 rood |
| T6 | Een leeg vlak van 435 px onder het laatste onderdeel (de min-hoogte om het bovenaan te krijgen) | Min-hoogte weg; onderaan de kolom geldt de regel van A609 |
| T7 | De markering werd niet herberekend bij een andere venstermaat | Ook bij `resize` herberekend |

De tegenlezer vergeleek daarnaast alle tekst (ook de zichtbare), knoppen en `data-testid`'s van de 22 voorbeeldruns
tussen `main` en de branch (gelijk), en de andere schermen (review, register, lab, MDO, IC) element voor element
(gelijk).

## Wat nog niet klopt

- De bovenbalk met navigatie staat er nog (60 px); dat is een keuze voor alle schermen, niet voor U4.
- Debrief A (tijdlijn als ingang, een moment kiezen) is niet gebouwd; de koppeling tussen tijdlijn, "Wat gebeurde er"
  en beslismomenten bestaat nog alleen in de data.
