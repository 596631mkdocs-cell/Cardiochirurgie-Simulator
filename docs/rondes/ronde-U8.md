# UI-ronde U8: het lab en de OK op de telefoon liggend

## Samenvatting

- **U8a, het lab:** op een liggende telefoon staan de schuiven links en één weergave rechts (Guyton, Waarden of
  Verloop). Je ziet het diagram bewegen terwijl je schuift. Nu is daar geen enkele schuif te bereiken.
- **U8b, de OK:** op een telefoon staat er een eerlijke melding dat deze oefening muis en toetsen vraagt, in plaats van
  een scherm dat niet te bedienen is. Er komt geen aanraakbediening en de 3D-scène start niet.
- Eén scherm per pull request: eerst U8a, dan U8b; ze hangen niet van elkaar af.
- Op een laptop of desktop (venster hoger dan 500 px) verandert er niets. Model, waarden en teksten van de uitleg blijven gelijk.
- **Besloten (27 december, onderaan):** een tablet zonder muis krijgt in de OK dezelfde melding, en twee vondsten krijgen
  een eigen kleine pull request: de inkeping van een iPhone (U8c) en het lab op een tablet (U8d).

Spoor UI. Stand: criteria akkoord (27 december); U8a gebouwd (`docs/verslag-ui-8.md`), de rest nog niet. Volgorde: U8a, U8c, U8b, U8d.
Aanleiding: `docs/ui/audit-2026-12-11.md` (P1, lab en OK) en `docs/sporen/ui.md`, punt 8.

## Wat het wel en niet is

**Wel:** de indeling van `screens/Lab.tsx` op een laag scherm, en een melding vóór `screens/Ok.tsx` op een toestel
waarop de oefening niet te bedienen is.

**Niet:**

- aanraakbediening voor de OK (een eigen OK-ronde, ander spoor);
- het IC-bed op de telefoon (vraag 6 in de werkstand);
- kleine tekst, `h1` op het OK-scherm en lege tabelkoppen (U9);
- engine, model, scoring, registers en de tekst van uitleg en meldingen in het lab;
- andere schermen, ook niet via gedeelde stijlen (`.toolbar`, `.panel`, `.demobar`).

## Eerst zelf gekeken

`main` b3c58d5, gebouwd en geopend in Chromium (Playwright, `isMobile` en `hasTouch`), met echte aanraakgebeurtenissen
via CDP. Niet op een echt toestel gekeken.

**Lab, L1.** De trainingsbalk, de kop en een werkbalk van twee of drie regels laten te weinig hoogte over.

| Scherm | Werkbalk | Over voor het lab | Schuivenlijst | Schuiven bereikbaar | Guyton-diagram |
| --- | --- | --- | --- | --- | --- |
| 667×375 | 138 px | 127 px | 0 px hoog | 0 van 4 | 248 px, loopt onder het beeld uit |
| 740×360 | 96 px | 154 px | 0 px hoog | 0 van 4 | idem |
| 844×390 | 96 px | 184 px | 0 px hoog | 0 van 4 | idem |
| 932×430 | 96 px | 224 px | 0 px hoog | 0 van 4 | idem |
| 1366×768 (muis) | 52 px | 606 px | 406 px hoog | 4 van 4 | heel in beeld |

- In L3 is het hetzelfde: 0 van 12 schuiven. De audit noemde overlap; de lijst is in werkelijkheid helemaal weg.
- L0: het paneel is 232 px hoog en de inhoud 346 px, met `overflow: hidden`. Op 844×390 zijn 2 van de 4 schuiven te
  raken, op 667×375 en 740×360 1; naar de rest kun je niet scrollen.
- Het diagram: titel en legenda lopen rechts buiten de tekening (op 844×390 eindigt "uitgangssituatie" op 872 px, de
  tekening op 820 px).
- Demopad (stap 1 is het lab): de demobalk is 98 px hoog op 844×390 en 123 px op 667×375. Voor het lab blijft dan 78 en
  0 px over.
- **Nieuw, niet in de audit:** een verticale veeg die op een schuif begint, scrolt de lijst én verzet de schuif (SVR van
  1 naar 0,80; gemeten op 1024×768, waar de schuif te raken is). Op een scrollende schuivenlijst gebeurt dat steeds.

**OK.** Het tekstpaneel is op 844×390 44 px hoog met 1725 px inhoud; geen van de 14 bedieningselementen daarin is
direct te raken. De 3D-scène draait wel. Aanraken doet iets, maar niets bruikbaars: een sleep van 140 px verschuift de
naald 3,7 mm, daarna breekt de browser de sleep af (`pointercancel` na twee bewegingen). Naald draaien, hoogte, pakken en
doortrekken hebben alleen wiel en toetsen. Nergens staat dat dit toestel niet geschikt is.

**Is het haalbaar?** Een wegwerpproef (stijlen in de geopende pagina, niet in de repo) met de werkbalk op één regel van
44 px gaf 221, 206, 236 en 276 px voor het lab op de vier telefoonmaten, met 2, 2, 2 en 3 hele schuiven naast het hele
diagrampaneel. Op 667×375 kwam de werkbalk nog 22 px tekort: daar is het krap. `touch-action: pan-y` alleen loste de
verticale veeg niet op (de schuif versprong nog steeds van 1 naar 0,75 tot 0,85).

## U8a: het lab (eerste pull request)

"Telefoonmaten": 667×375, 740×360, 844×390 en 932×430, met aanraking. De telefoonindeling geldt bij een hoogte van
hooguit 500 px, dezelfde grens als de kop (A612). Alle controles komen in `e2e/run.mjs`, met de naam uit de eerste kolom.

| | Criterium | Controle | `main` nu |
| --- | --- | --- | --- |
| U8a.1 | Schuiven en resultaat samen: op elke telefoonmaat staan in L1, L2 en L3 minstens twee hele schuiven (naam, waarde en schuif) in beeld naast de gekozen weergave. Geen paneel ligt over een ander of loopt onder het beeld uit, en de pagina scrolt niet opzij | e2e "U8a.1": rechthoeken, en `elementFromPoint` op het midden van elke schuif | 0 schuiven |
| U8a.2 | Elke schuif is bereikbaar: na scrollen in de lijst is elk van de 4 (L1), 6 (L2) en 12 (L3) schuiven te raken, met een raakvlak van minstens 40 px hoog | e2e "U8a.2" | 0; 22 px |
| U8a.3 | Rechts één weergave tegelijk, te kiezen met Guyton, Waarden en Verloop. Guyton is de beginstand; de keuze werkt met aanraken en toetsenbord en zegt een schermlezer wat gekozen is. Waarden toont alle rijen van de laag (8, 11 en 22), Verloop alle grafieken met in L3 de keuze hemodynamiek of gas. Wat langer is dan het beeld, scrolt binnen zijn weergave en is met het toetsenbord te bereiken | e2e "U8a.3" | geen keuze; Waarden 20 px hoog |
| U8a.4 | Het Guyton-diagram past: de tekening is minstens 180 px hoog en heel in beeld, met minstens 100 px tussen de assen. Titel, astitels en alle legendateksten vallen binnen de tekening; de titel mag wegvallen als de weergaveknop hem draagt, de toegankelijke naam blijft | e2e "U8a.4": rechthoek van elke tekst tegen die van de `svg`, met vergelijken aan en uit | legenda 52 px buiten de tekening |
| U8a.5 | Eén regel werkbalk, hooguit 48 px, met profiel, laag, weergave en Pauzeer. Vergelijk met reflex uit, snelheid, Herstel en de simulatietijd staan achter één knop "Meer", die met Escape en een tik ernaast sluit. Alle knoppen houden hun naam en zijn minstens 40 px hoog | e2e "U8a.5" | 96 tot 138 px |
| U8a.6 | Scrollen verzet niets: een verticale veeg die op een schuif begint, scrolt de lijst en laat de waarde staan. Horizontaal slepen verzet de schuif wel, en het diagram volgt | e2e "U8a.6" met aanraakgebeurtenissen via CDP, beide richtingen | veeg: 1 → 0,80 |
| U8a.7 | De uitleg hoort bij de schuif: de uitleg van de laatst gebruikte schuif staat in de lijst direct onder die schuif, is helemaal te lezen (zo nodig na scrollen) en ligt nergens overheen. De tekst is woordelijk die van de desktop | e2e "U8a.7", voor de eerste en de laatste schuif van L3 | uitleg afgedekt |
| U8a.8 | L0: alle vier de schuiven zijn te bereiken, en CO en MAP staan met hun eenheid heel in beeld terwijl je schuift | e2e "U8a.8" | 1 tot 3 van de 4 |
| U8a.9 | Wisselen kost niets: een andere weergave, "Meer" open en dicht, en de telefoon staand en weer liggend houden laten profiel, laag, schuifstanden en simulatietijd staan (de tijd begint niet opnieuw) | e2e "U8a.9", met de simulatie gepauzeerd | niet van toepassing |
| U8a.10 | Demopad in het lab: de demobalk is op een telefoon één regel van hooguit 48 px, de opdracht staat achter een knop en "Volgende stap" blijft in beeld. Minstens één hele schuif en het hele diagram (minstens 130 px hoog) blijven zichtbaar. Andere schermen houden hun demobalk | e2e "U8a.10", op de vier maten en op het reviewscherm | 0 tot 78 px voor het lab |
| U8a.11 | Desktop en tablet blijven gelijk: op 1366×768, 1920×1080 en 1024×768 hebben werkbalk, schuiven, diagram, waarden en grafieken in L0, L1 en L3 dezelfde rechthoeken als `main` (hooguit 1 px verschil), en is er geen weergavekeuze of knop "Meer" | e2e "U8a.11", tegen maten die vóór het bouwen op `main` zijn vastgelegd | de referentie |
| U8a.12 | Alle bestaande controles blijven groen, ook "lab: SVR-schuif verandert de waarden" en het demopad | `pnpm check` | groen in de CI |

## U8b: de OK (eigen pull request, na U8c)

De melding verschijnt als aanraken de hoofdbediening is (`pointer: coarse`) en het scherm hooguit 500 px hoog is
(telefoon), of er geen muis of trackpad is (tablet, besluit 1).

Voorstel voor de tekst:

> **Deze oefening vraagt een muis en toetsen**
> Je bedient naaldvoerder en pincet met muis, muiswiel en toetsen. Aanraken werkt hier niet. Open de OK op een laptop
> of computer.
> [Terug naar het startscherm]

| | Criterium | Controle | `main` nu |
| --- | --- | --- | --- |
| U8b.1 | Op elke telefoonmaat toont `#/ok` de melding, met de kop als `h1` en de knop heel in beeld zonder scrollen. De trainingsbalk en het menu blijven zichtbaar en werken; de knop gaat naar het startscherm | e2e "U8b.1" | geen melding |
| U8b.2 | De melding belooft niets wat niet bestaat: ze zegt dat aanraken niet werkt, noemt geen datum of latere aanraakversie, en er staat geen knop die de oefening toch opent | e2e "U8b.2", op de tekst en de knoppen | niet van toepassing |
| U8b.3 | Achter de melding draait niets: er is geen `canvas`, geen 3D-scène, geen ruisvloermeting en geen lopende poging (`window.dsimOk` bestaat niet) | e2e "U8b.3" | scène draait |
| U8b.4 | Wie de oefening kan bedienen, krijgt haar: geen melding op 1366×768 met muis, op 844×390 met muis (een klein venster) en op een laptop met aanraakscherm (`pointer: fine`) | e2e "U8b.4" | oefening |
| U8b.5 | Tablet, 1024×768 met aanraking: zonder muis de melding, met muis of trackpad (`any-pointer: fine`) de oefening. Sluit je een muis aan, dan verschijnt de oefening zonder herladen | e2e "U8b.5", met een nagebootste `matchMedia` en haar `change` | altijd oefening |
| U8b.6 | Een lopende poging gaat niet verloren: valt de muis weg tijdens een poging, dan ligt de melding eroverheen; komt hij terug, dan staan taak, steken en naald er nog | e2e "U8b.6": de export vóór en na heeft dezelfde steken en gebeurtenissen | niet van toepassing |
| U8b.7 | Alle bestaande controles blijven groen, ook alle OK-controles | `pnpm check` | groen in de CI |

## Lessen die hier gelden

Uit `docs/lessen-uit-reviews.md`:

- **6, een test moet rood kunnen worden.** Draai de nieuwe controles eerst op `main`. U8a.1, .2, .4 tot en met .8, .10 en
  U8b.1 en .3 horen daar te falen. U8a.11 en U8b.4 slagen er al: geef die een mutatieproef.
- **19 en 30, niet tegen de klok of de beeldsnelheid.** Pauzeer het lab vóór metingen; wacht op een toestand, niet op een
  aantal beelden.
- **25, een melding is pas af als de gebruiker haar ziet.** U8b.1 meet de rechthoek en `elementFromPoint`, niet alleen of
  de tekst in de pagina staat.

## Speelmoment (de gebruiker, op een echte telefoon)

De controles draaien in een nagebootste telefoon. Op een echt toestel, liggend en als geïnstalleerde app:

1. Lab: verzet de SVR en kijk naar het diagram. Zie je beide tegelijk, en kun je scrollen zonder iets te verzetten?
2. Lab: is het diagram groot genoeg om het snijpunt te volgen?
3. OK: is de melding duidelijk?

## Vooraf door experts vast te leggen

Niets: er komt geen klinische waarde of uitspraak bij.

## Kleine keuzes, door de bouwer gemaakt

| Keuze | Reden |
| --- | --- |
| Twee kolommen met een weergavekeuze, niet één lange kolom | De oefening is schuiven en tegelijk het diagram zien; in één kolom schuift dat uit beeld |
| De telefoonindeling hangt aan de hoogte (≤ 500 px), niet aan aanraken | Dezelfde grens als de kop (A612); een laag venster op een laptop heeft hetzelfde probleem |
| De melding in de OK vervangt het scherm en ligt niet over een werkende scène | Bespaart accu en rekentijd, en er loopt geen poging die niemand bedient. Alleen bij een lopende poging ligt ze eroverheen (U8b.6) |
| De melding komt in een omhulsel om het OK-scherm | Zo blijft `Ok.tsx`, waar het OK-spoor in werkt, vrijwel ongemoeid. Kijk vóór het bouwen met `pnpm stand` of daar een pull request op openstaat |
| Een telefoon krijgt de melding ook met een gekoppelde muis | Op 390 px hoogte is het tekstpaneel met de instructies niet te lezen |
| Hoe U8a.6 wordt opgelost, kiest de bouwer | `pan-y` alleen is niet genoeg; pas de waarde bijvoorbeeld pas toe als de beweging horizontaal blijkt |
| Reviewtype R0 voor deze pull request, U8a en U8b | Docs en UI-spoor: de CI plus het speelmoment |

## Beslispunten: alle drie akkoord

De gebruiker koos op 27 december 2026 alle voorstellen. U8c en U8d krijgen eigen criteria voordat ze worden gebouwd.
U8c komt vóór het speelmoment van U8a.

1. **De OK op een tablet zonder muis: dezelfde melding?** Je uitgangspunt noemde alleen de telefoon. Op een tablet past
   het scherm wel, maar draaien, hoogte, pakken en doortrekken kunnen ook daar niet zonder wiel of toetsen.
   *Besluit:* ja, met de oefening zodra er een muis of trackpad is (U8b.5 en U8b.6).
2. **Het lab op een tablet (1024×768).** Gevonden bij het meten: de waardentabel is daar 20 px hoog en 2 van de 4
   schuiven zijn direct te raken. De audit noemde de tablet goed. *Besluit:* niet in U8a, wel een eigen kleine pull
   request erna (U8d).
3. **De inkeping van een iPhone.** De app vraagt het hele scherm (`viewport-fit=cover`), maar geen stijl houdt rekening
   met de veilige rand (`safe-area-inset`). Liggend kan de inkeping dus op elk scherm over de linker- of rechterrand
   vallen. Uit de code gelezen, niet op een iPhone gezien. *Besluit:* een eigen kleine pull request voor alle schermen,
   vóór het speelmoment van U8a (U8c).
