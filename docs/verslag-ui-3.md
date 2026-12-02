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
- Meldingen (toasts) staan linksonder over het paneel in plaats van over de monitortegels.

## Schermafdrukken

`docs/ui/u3/na/` (`node docs/ui/u3/maak.mjs` na `pnpm build`). Ter vergelijking vóór: `docs/ui/huidig/04`, `06`, `07`
en `11`.

## Controles

- Nieuwe e2e-controles "U3: …" (11) en Vitest `apps/web/src/icu/trends.test.ts` (3). Op main falen de e2e-controles
  (werkbalk ontbreekt; het blok loopt vast op de tab "Aan bed").
- Aangepaste bestaande controles: voorschrijven sluiten met "Sluiten"; vóór het lezen van opdrachten en team de tab
  Overzicht openen (dat stond eerst altijd naast het bed); de nachtstand meet het vlak van de werkbalk; de controle
  "trainingsbalk boven een dialoog" gebruikt het venster "Scenario beëindigen?" (voorschrijven heeft geen achtergrond
  meer); "Monitor vergroten" is vervangen door de U3-controles.
- Mutatieproeven (les 6), elk één regel teruggedraaid, gebouwd en het U3-blok gedraaid: zonder sorteren faalt
  "wat loopt staat bovenaan"; een baseline van het laatste punt laat F6 falen; één pomp tekenen laat F7 falen; zonder
  knop Stand-by faalt F10.
- `pnpm check`: zie de pull request.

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
- 25 (melding die de gebruiker ziet): toasts staan nu linksonder; ze bedekken het paneel kort, niet de monitor.
- 26 (beide kanten): de breedtecontroles meten een onder- en een bovengrens (≥ 45/55 % met paneel, ≥ 85 % zonder).

## Wat nog niet klopt

- De sweep van de monitor begint opnieuw als het paneel opent of sluit (bekend uit U0, punt bij "Monitor vergroten").
- De meldingen bedekken kort de onderkant van het paneel.
- Het grote 12-afleidingen-ECG (F8) heeft nog geen plek; dat komt met IC 17.3. Het kan als kijkpaneel of als venster.
- Stand-by werkt pas na IC 17.1; de knop staat er, uit.
- De trends tonen de modeltrend, niet de monitorwaarde (A604); de baseline is de waarde bij aankomst (V400).
