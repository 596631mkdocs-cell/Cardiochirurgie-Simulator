# Verslag UI-ronde U3: IC aan bed (B) en voorschrijven (B)

Spoor UI. Eén pull request. Criteria: [`docs/rondes/ronde-U3.md`](rondes/ronde-U3.md). Review: de CI en het speelmoment
van de gebruiker. Uit het speelmoment van 2 december zijn F6, F7 en F10 meegenomen.

## Wat er veranderde

- **Werkbalk links** (`screens/Icu.tsx`, `ic-bed.css`): de zeven acties boven (zelfde namen, korter als label), de
  zeven kijkpanelen eronder als tablijst (Aan bed, Overzicht, Medicatie, Trends, Uitslagen, Logboek, Patiënt), het
  reanimatiesein apart onderaan. Op een laag scherm scrollen alleen de knoppen; het reanimatiesein blijft staan. Het
  sein is uit de kop gehaald, dus de kop heeft meer ruimte voor de alarmbalk.
- **Eén paneel naast de monitor.** Een actie opent als paneel (`DockContext` in `icu/Dialogs.tsx`): zelfde titel,
  inhoud en knoppen, zonder achtergrond; de monitor blijft groot en onbedekt. Sluiten brengt je terug in het
  kijkpaneel van daarvoor. Het paneel kan dicht; dan vult de monitor de breedte ("Monitor vergroten" vervalt).
  Overdracht, MDO, interpretatie, beëindigen en het einde blijven vensters over het scherm (A606).
- **Voorschrijven als lade** (`icu/Prescribe.tsx`): wat loopt staat bovenaan; de rijen staan in twee regels (naam en
  huidige dosis, dan invoer en knoppen); de tweede sluitknop "Klaar" is weg. Zelfde rij, zelfde controles.
- **F10, tab Medicatie**: elke lopende pomp als dezelfde rij als bij voorschrijven (dosis, mL/u, opdragen, stop), een
  knop Stand-by die uit staat met de uitleg dat het nog niet kan (komt met IC 17.1), lopende vochtbolussen, het
  onderhoud ("niet aan te passen in de simulator") en de opdrachten.
- **F6, tab Trends** (`icu/trends.ts`, `icu/Trends.tsx`): per gemeten waarde een trend met de waarde van deze patiënt
  bij aankomst gestippeld; het paneel zegt dat de lijnen uit het model komen, zonder meetruis, en dat de stippellijn
  geen normaalwaarde is (A604).
- **F7, de cartoon** (`icu/Bedside.tsx`): elke lopende pomp is een spuitpomp met spuit, zuiger en naam op het display
  aan de infuuspaal; het onderhoud een volumetrische pomp; een vochtbolus een zak. Alle lijnen lopen naar de centrale
  lijn in de hals. De thoraxdrain gaat naar een drainsysteem op de vloer, de katheter naar de urinezak aan het bed,
  de beademing heeft een scherm, de wond een pleister (A607). De beschrijving voor schermlezers is ongewijzigd.
- Meldingen (toasts) staan op de monitor, linksonder boven de rij kleine tegels (over de trage CO2-curve), niet over
  het paneel of de grote tegels.

## Schermafdrukken

`docs/ui/u3/na/` (`node docs/ui/u3/maak.mjs` na `pnpm build`). Ter vergelijking vóór: `docs/ui/huidig/04`, `06`, `07`
en `11`.

## Controles

- Nieuwe e2e-controles "U3: …" (16, waarvan 5 na de tegenlezing) en Vitest `apps/web/src/icu/trends.test.ts` (6). De
  blindcontrole loopt nu alle zeven kijkpanelen af in plaats van alleen het logboek. Op main falen de e2e-controles
  (werkbalk ontbreekt; het blok loopt vast op de tab "Aan bed").
- Aangepaste bestaande controles: voorschrijven sluiten met "Sluiten"; vóór het lezen van opdrachten en team de tab
  Overzicht openen (dat stond eerst altijd naast het bed); de nachtstand meet het vlak van de werkbalk; de controle
  "trainingsbalk boven een dialoog" gebruikt het venster "Scenario beëindigen?" (voorschrijven heeft geen achtergrond
  meer); "Monitor vergroten" is vervangen door de U3-controles.
- Mutatieproeven (les 6), elk één regel teruggedraaid, gebouwd en het U3-blok gedraaid: zonder sorteren faalt
  "wat loopt staat bovenaan"; een baseline van het laatste punt laat F6 falen; één pomp tekenen laat F7 falen; zonder
  knop Stand-by faalt F10.
- `pnpm check` na de tegenlezing: test 1560/1560, lint, typecheck, build en e2e 303/303 groen.

## Eigen controle tegen `docs/lessen-uit-reviews.md`

Alleen weergave; de punten over fysica, register en modelversie (2–4, 7, 9–12, 16–18, 20–24, 27–30) zijn niet van
toepassing: er verandert niets aan model, register of formaat.

- 1 (scherm en debrief): de trends tonen modelwaarden, de debrief ook; het paneel zegt dat (A604).
- 5 (benoem de toestand): Stand-by zegt "kan nog niet", niet "veilig"; het onderhoud zegt "niet aan te passen in de
  simulator".
- 6 (test kan rood): vier mutatieproeven, hierboven.
- 8 (controle die kan falen): het U3-blok vangt een vastgelopen stap als FAIL in plaats van het hele e2e te stoppen.
- 13 (bronnen): geen nieuwe bronnen.
- 14 (getallen uit de uitvoer): aantallen hierboven en in de PR komen uit `pnpm check` van deze sessie.
- 15 (een toestand die eindigt): een gestopte pomp verdwijnt van de paal en uit de medicatietab (zelfde filter als
  de pompenlijst).
- 19 (niet racen tegen de klok): het U3-blok pauzeert direct na "Naar bed" en schuift de tijd met `runFor`.
- 25 (melding die de gebruiker ziet): toasts staan op de monitor boven de onderste tegels, niet over het paneel (T4).
- 26 (beide kanten): de breedtecontroles meten een onder- en een bovengrens (≥ 45/55 % met paneel, ≥ 85 % zonder).

## Wat nog niet klopt

- De sweep van de monitor begint opnieuw als het paneel opent of sluit (bekend uit U0, punt bij "Monitor vergroten").
- De meldingen bedekken kort de trage CO2-curve linksonder op de monitor.
- Bij 1024 px is de pompnaam in de cartoon ongeveer 8 px hoog (bij 1366 px 12 px); de controle eist ≥ 10 px bij 1366.
- Het grote 12-afleidingen-ECG (F8) heeft nog geen plek; dat komt met IC 17.3. Het kan als kijkpaneel of als venster.
- Stand-by werkt pas na IC 17.1; de knop staat er, uit.
- De trends tonen de modeltrend, niet de monitorwaarde (A604); de baseline is de waarde bij aankomst (V400).

## Tegenlezing

Blind tegengelezen door de subagent `tegenlezer` (eigen werkmap). Elke bevinding nagespeeld; de controles voor T1,
T2, T4, T5, T6 en T8 faalden eerst op de bouw van vóór het herstel (zeven FAIL), daarna groen.

| | Bevinding | Verwerkt |
| --- | --- | --- |
| T1 | Met een alarm (hogere kop) vielen Logboek en Patiënt onder de rand van de werkbalk, zonder teken | De compacte stand hangt af van de hoogte van de werkbalk zelf (container query), niet van het venster; dunne scrollbalk. e2e "U3 (T1)" bij 1366×768 en 1024×768 met alarm |
| T2 | Pompnamen in de cartoon 5–7 px hoog | Pompen groter, naam op 12 eenheden (12 px bij 1366); e2e eist ≥ 10 px |
| T3 | Ruisvrije trend met zelfschalende as vergroot een verloop dat de monitor niet toont (CVD +0,9 mmHg op een derde van de hoogte) | Waarden afgerond zoals de tegel; minimale as per waarde rond de baseline (A604); tekst in het paneel. Vitest |
| T4 | Meldingen over de knoppen onderaan het paneel | Meldingen op de monitor, boven de kleine tegels; e2e "U3 (T4)": geen melding over paneel of werkbalk |
| T5 | Een half geschreven SBAR (of dosis) ging verloren bij een klik in de werkbalk | Een actiepaneel blijft verborgen bewaard bij wisselen; alleen Sluiten gooit het weg. e2e "U3 (T5)" |
| T6 | Rijen in voorschrijven verspringen als een pomp start terwijl de lade open is | Volgorde vast bij openen en bij zoeken of categorie kiezen. e2e "U3 (T6)" |
| T7 | Belpaneel: "reanimatiesein bovenin" klopt niet meer | Alleen de plaats: "linksonder in de werkbalk" |
| T8 | HF op 0 tijdens VF; etCO2-voorwaarde niet getest; "mL/u" in "Nu" ontbrak; blindcontrole alleen het logboek; telling "onderweg" verborgen | Gat in de HF-trend tijdens een stilstand; Vitest voor etCO2; mL/u van de lopende dosis in "Nu" met e2e per rij; blindcontrole over alle kijkpanelen; "onderweg" voor schermlezers |

## Aanvulling uit pull request #38 (U3.11–U3.15)

Pull request #38 bouwde U3 tegelijk met #41; na het samenvoegen van #41 botsten 14 bestanden. De gebruiker koos:
#38 sluiten en wat daar beter was overnemen. Overgenomen:

- **U3.11** De reanimatiebalk staat boven de monitor, in de kolom van de monitor (stond onder het hele scherm).
- **U3.12** Een balk "De klok staat stil zolang je belt" boven de monitor zolang het belpaneel in beeld is. Het
  reanimatiesein sluit het belpaneel en gaat één keer uit: op `main` kon het in pauze of tijdens het bellen twee keer
  in de wachtrij komen (nagespeeld: twee seinen in de runlog). De knop zegt dan "Sein gegeven, klok staat stil".
- **U3.13** Hooguit twee meldingen tegelijk op de monitor (was vier); een tip wijkt als laatste.
- **U3.14** De opdrachten onderaan de voorschrijflade, met een eigen scrollvak.
- **U3.15** Label "loopt" bij lopende gemodelleerde pompen in voorschrijven.

Niet overgenomen uit #38: de kolom "Nu" weghalen (de medicatietab gebruikt hem voor mL/u), de knop "Wijzigen" (de
end-to-endcontroles en de voorbeeldruns spelen via "Opdragen"), het stilzetten van de golven tijdens het bellen.

Controles: elk punt een end-to-endcontrole "U3.1x (uit #38)"; op de bouw van `main` falen ze alle zes.

### Tegenlezing van de aanvulling

| | Bevinding | Verwerkt |
| --- | --- | --- |
| T1 | Bij 1024×700 met twaalf opdrachten drukte de voet de lijst helemaal weg | Voet hooguit 14 % van de hoogte; e2e bij 1024×700 met tien opdrachten eist de naam van een middel in beeld |
| T2 | De reanimatiebalk liep in de smallere kolom over twee regels; monitor bij 1366×768 kleiner dan op `main` | Compacte balk (12 px, kop zonder hoofdletters) op één regel: 36 px hoog bij 1366 (was 66); e2e eist ≤ 44 px |
| T3 | Een tip (niet in het logboek) werd binnen een seconde verdrongen | Een tip wijkt als laatste |
| T4 | Uitgeschakelde reanimatieknop zonder uitleg zolang het sein in de wachtrij staat | Label "Sein gegeven, klok staat stil"; e2e |
| T5 | Een niet-gemodelleerd infuus krijgt geen "loopt" | Criterium U3.15 zegt nu "gemodelleerde pomp"; de opdracht toont al "gevolg onbekend" |
| T6 | Tests meten de klokbalk achter een ander paneel en de nieuwe uitslagen niet | e2e wisselt naar Logboek (balk weg); telt alleen nieuwe uitslagen |

Nog open (ook op `main`): bij 1024×700 neemt het filter van voorschrijven 214 px en een rij 185 px, dus past er geen hele rij zonder scrollen; alleen de naam van het eerste middel. Verder valt de knop "Tweede verpleegkundige vragen" valt bij veel opdrachten in het scrollvak van de voet.
