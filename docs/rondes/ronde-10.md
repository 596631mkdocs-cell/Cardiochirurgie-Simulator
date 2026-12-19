# Ronde 10 — Twee instrumenten tegelijk: het pincet

Spoor: OK. Opgesteld 28 november 2026, op `main` na ronde 9 (R2.9, commit `a7719c7`). Bijgewerkt na jouw akkoord op
10.1, na de review van R2.9 (issue #4, `Review R2.9`), met de criteria van 10.2 en 10.3, op 29 november na het
bouwen van 10.0 en 10.1, en dezelfde dag na het verwerken van de review van R10.0 (issue #13).

## Samenvatting (30 november 2026, na het verwerken van de review van R10.0)

**Wat er is**

1. 10.0 is gebouwd (pull request #8). De review van R10.0 (issue #13) is verwerkt: B1 tot en met B7 hersteld, elk met
   de proef van de reviewer als test; B8 staat als bekende afwijking klaar voor ronde 11 (zie "Na de review van
   R10.0"). Er waren blokkerende bevindingen, dus de reviewer kijkt opnieuw.
2. 10.1 is gebouwd op de code van 10.0: het pincet als tweede hand, met criteria L1–L9 groen. Pull request #9 (10.1) is
   op 29 november op GitHub samengevoegd in de branch van 10.0, dus **pull request #8 bevat nu 10.0 en 10.1**. Het
   herstel na de review staat daar bovenop (samenvoegcommits, geen force-push), `main` is binnengehaald, en de
   referenties van L7 en de meting van L9 zijn opnieuw gemaakt. 10.1 heeft nog geen review gehad.
3. Het verslag van beide staat in `docs/verslag-ronde-10.md`.

**Wat er komt**

4. Jouw speelmoment met 10.1. Daarna de criteria van 10.2 en 10.3 opnieuw; die zijn tot dan **voorlopig**.
5. De hertoets van 10.0 en de eerste review van 10.1, allebei op pull request #8.

**Wat er voor jou verandert**

6. Er is een tweede hand: toets 2 maakt het pincet actief, toets 1 de naaldvoerder. De muis en de bewegingstoetsen
   gaan naar de actieve hand; C opent en sluit het pincet, altijd.
7. Het pincet pakt nog niets en verandert de steek nog niet; het drukt het weefsel wel in, met een kracht in beeld.
7a. Uit de review van 10.0: spatie haalt een losgelaten naald die niet te pakken is ook ná de uitsteek weg, zonder steek
   (daar is in 10.2 het pincet voor). Het OK-scherm heeft de knop "Export inlezen", die bij een oudere export de melding
   over het model toont en zegt of het naspelen dezelfde uitkomst geeft. Het model heet na de review `ok-10.0.2`; de
   beoordeelde bouw schreef `ok-10.0`.

**Van jou**

8. Het speelmoment: wat je moet proberen staat in de beschrijving van pull request #9 en in V206.
9. De hertoets van 10.0 en de review van 10.1 door Astra, nu op dezelfde pull request (#8), en daarna het samenvoegen.
10. De vragen V200–V208 in `docs/open-questions.md`.

**Stand per subdoel**

| Subdoel | Criteria | Stand |
| --- | --- | --- |
| 10.0 herstel | M1–M7 | Gebouwd; review R10.0 verwerkt (B1–B7 hersteld, B8 naar ronde 11); pull request #8 wacht op hertoets en samenvoegen |
| 10.1 pincet | L1–L9 | Gebouwd op de herstelde code van 10.0, groen; samengevoegd in de branch van 10.0 (pull request #8); wacht op review en speelmoment |
| 10.2 opvangen en overgeven | L10–L17 | Gebouwd op 17 december op `ronde-10-2-opvangen` (vanaf `main` met 11.4), groen; wacht op review (voorstel R2) |
| 10.3 tegendruk | L18–L24 | Voorlopig, tot na het speelmoment van 10.1 |
| 10.4 hand en richting | volgt na 10.3 | |

## Doel en subdoelen

Ronde 10: met naaldvoerder en pincet tegelijk werken (`docs/rondeplan.md`).

| Subdoel | Inhoud | Klaar als |
| --- | --- | --- |
| 10.0 | Herstel na de review van R2.9: kaakcontact, bereikbaarheid van de naald, herkenning van gaten, volgorde van schade | De vier kruisproeven slagen als test en blijven als regressietest staan |
| 10.1 | Een tweede hand op de desktop: het pincet bewegen, openen en sluiten naast de naaldvoerder | Beide instrumenten onafhankelijk te bedienen; een poging met beide speelt exact opnieuw af |
| 10.2 | De naald bij de punt opvangen met het pincet en overgeven | Overgeven lukt zonder de naald te laten vallen; allebei tegelijk aan de naald geeft belasting en zo nodig een scheur |
| 10.3 | Tegendruk met het pincet op het huidige weefsel | Tegendruk verandert indrukking en prikkracht zichtbaar en meetbaar; eversie volgt in ronde 11 |
| 10.4 | Hand en richting: voorkeurshand en spiegelen, een naderingszijde die niet omklapt, forehand en backhand, de hand van boven (V100), het draaibereik van de pols (A164) | Criteria volgen na 10.3 |

Elk subdoel is een eigen pull request. 10.0 tot en met 10.3 veranderen modelgedrag en krijgen elk een volledige
blinde review.

Voor de planner: 10.0 en 10.4 staan nog niet in `docs/tijdpad-R2.md`.

---

# Subdoel 10.0 — Herstel na de review van R2.9

## Waar het vandaan komt

De review (issue #4) beoordeelde R2.9 op commit `9a2355f`. Alle 100 OK-tests waren groen, en toch waren vier
afwijkingen op te wekken (§3 van de review). De reviewer raadt aan die eerst te herstellen: ze bepalen welke techniek
de cursist leert en wat de debrief eraan toeschrijft. Ronde 10 bouwt er bovendien op: het pincet neemt in 10.2 de
naald over die de naaldvoerder niet meer kan pakken, en drukt in 10.3 op hetzelfde weefsel als de kaken.

## Nagespeeld

Met een eigen proef op `main` (`a7719c7`), dezelfde invoer als in de review. Alle vier kwamen uit op de getallen van
de reviewer.

| Kruisproef | Invoer | Gezien op `main` |
| --- | --- | --- |
| K5/K8 | T1, polypropyleen 5-0 op een halve cirkel van 13 mm, geladen in het midden, hap 2 mm diep, 1° per stap om een vast middelpunt, niet overpakken, dan spatie | De kaken raken het weefsel bij 292°, staan bij 299° op de grens van 0,5 mm (de punt zit dan nog 1,5 mm diep in het weefsel) en gaan door tot 2,43 mm diep. Eén kaakfout en een voltooide steek. Het paneel toont tot 4,89 N (kaken); de debrief geeft als grootste belasting 0,02 N |
| K6 | T1, polypropyleen 7-0 op een 3/8 cirkel van 9,4 mm, dezelfde hap, met de routine voor overpakken | Bij de laatste loslating steekt 1,04 mm van de 9,42 mm naald boven het weefsel uit; de draadaanzet staat 0,965 mm boven het oppervlak. Nergens een geldige greep. De melding zegt dat de naald helemaal in het weefsel zit; na spatie telt de debrief één verdwenen naald. Zonder overpakken lukt dezelfde hap wel, met één kaakfout |
| K2 | Dezelfde 7-0, loodrecht insteken, terug door hetzelfde gat, opnieuw insteken op een zijafstand | Op 0, 0,2, 0,8 en 0,99 mm: één gat van 0,131 mm en de melding "Terug in een bestaand gat". Pas op 1,01 mm een tweede prik. De zoekstraal is 1 mm, los van de gatbreedte |
| K7 | T1, gevlochten polyester 4-0, hap 2 mm met overpakken; bij het doorhalen het naaldcentrum 30 mm verplaatsen, 85° ten opzichte van het kanaal, naar de wond toe, met 175 mm/s; alleen de tijdstap varieert | Eerste schade: draadbreuk bij 10 en 30 stappen per seconde, doorsnijden bij 60, 120 en 240. Grootste trekkracht 6,44 / 5,92 / 5,12 / 4,07 / 3,92 N. De draad breekt boven 5,88 N, de doorsnijgrens is 3,83 N |

Twee dingen die de review niet noemt en die uit het naspelen volgen:
- Bij K7 wijst de fijnste tijdstap naar doorsnijden als juiste eerste schade: de belasting van de weefselbrug gaat
  eerder over haar grens dan de trekkracht over de sterkte van de draad. Bij grove stappen gaan beide in dezelfde stap
  over hun grens en behandelt de code de draadbreuk eerst.
- De test van ronde 9 voor een "verdwenen" naald (annulus, hap van 5 mm diep) is zelf een geval van K6: daar steekt
  nog 0,84 mm van de 18,85 mm naald uit het weefsel. Die test verandert dus in 10.0.

## Acceptatiecriteria 10.0

Unit: `apps/web/src/ok/ronde10-herstel.test.ts`. De tests zijn eerst geschreven en faalden op `main` met de getallen
uit "Nagespeeld" (18 van de 19; de negentiende is de controle dat overpakken wel werkt); daarna de code. Ze blijven
staan als regressietest. Uitkomst en eigen controle: `docs/verslag-ronde-10.md`.

| | Acceptatiecriterium | Test (en wat `main` nu geeft) |
| --- | --- | --- |
| M1 | **De kaken stuiten (K5).** De kaken van de naaldvoerder kunnen niet dieper in het weefsel dan de grens uit het register. Een beweging die ze dieper zou brengen, wordt gevolgd tot de grens en niet verder: naald en naaldvoerder blijven daar staan tot de hand terug beweegt of de cursist loslaat. Eén fout per keer dat de grens wordt bereikt, met de melding dat loslaten en overpakken nodig is. Dat geldt voor draaien en voor verschuiven, met de naald in of boven het weefsel. Waar de naald stopt, hangt niet af van de stapgrootte | De kruisproef K5: de kaken zijn in geen enkel beeld dieper dan de grens (nu 2,43 mm); de naald blijft in het weefsel staan en spatie geeft geen steek (nu een voltooide steek); één kaakfout. Dezelfde hap met stappen van 0,25°, 1° en 5°: dezelfde eindstand binnen 0,05°. De naaldvoerder recht omlaag duwen stopt op de grens. Met de routine voor overpakken lukt dezelfde hap zonder kaakfout (zoals nu). Naspelen geeft dezelfde poging. E2E: doordraaien met het wiel brengt de kaken niet dieper, het paneel toont nooit meer dan de grens, en terugdraaien werkt meteen |
| M2 | **Wat getoond wordt, telt mee (K8).** Elke belasting die het paneel als belasting van het weefsel toont, wordt in hetzelfde beeld bijgeschreven in het maximum van haar bron, op de plek waar ze wordt berekend: punt (indrukken), overkant (optillen), zijwaarts, draad op de weefselbrug, naaldlijf, kaken. De debrief toont die maxima per bron. Niets wordt achteraf herberekend | Voor vier vaste pogingen (de leerboeksteek, zijwaarts trekken tot een scheur, schuin doorhalen, en K5 met een ruime kaakgrens) geldt in elk beeld: de getoonde belasting is niet groter dan het bijgehouden maximum van haar bron; en na afloop is het grootste bijgehouden maximum bitgelijk aan de grootste belasting die in enig beeld is getoond (nu bij K5: 4,89 N getoond tegen 0,02 N in de debrief). De debrief noemt elke bron die boven 0 kwam |
| M3 | **Drie toestanden na het loslaten (K6).** De simulator onderscheidt: te pakken; een vrij stuk dat met deze bek en deze laadhoek niet te pakken is; en helemaal in het weefsel. De melding noemt welke, en bij de tweede hoeveel millimeter vrij is. De debrief telt ze apart: "naald in het weefsel verdwenen" alleen als er niets uitsteekt, en een eigen regel voor "niet meer te pakken". In beide gevallen haalt spatie de naald eruit en telt de hap niet | Dezelfde naald en bek in drie standen. De kruisproef K6 (1,04 mm vrij): de toestand is "niet te pakken", de melding noemt het vrije stuk, verdwenen blijft 0 (nu: "helemaal in het weefsel" en verdwenen 1). Dezelfde naald in een hap van 2,8 mm diep, zo ver gedraaid dat de hele boog onder het oppervlak ligt (met een ruime kaakgrens, omdat de kaken anders eerder stuiten): "helemaal in het weefsel", verdwenen 1. Dezelfde naald na de uitsteek met genoeg vrij: te pakken. De indeling volgt in elke stand de meetkunde: verdwenen dan en alleen dan als geen punt van de naald boven het oppervlak ligt. Zonder overpakken lukt de hap van K6 niet meer (M1) |
| M4 | **Een gat is zo groot als het is (K2).** Een punt die op heel weefsel landt, moet prikken. Een bestaand gat wordt alleen hergebruikt als de naald de opening overlapt: de afstand tot het gat of de scheur is kleiner dan de helft van gatbreedte plus naalddikte. Terugtrekken langs het eigen kanaal blijft door het eigen gat gaan (ronde 7, H3). Zonder naald uit de set (de tests van rondes 7 tot en met 8b) blijft de zoekstraal van 1 mm | De kruisproef K2: op 0 mm hergebruik zonder prik (één gat); op 0,8 mm een tweede prik met eigen indrukking en kracht, twee gaten van 0,131 mm (nu één gat tot 0,99 mm). De omslag ligt bij 0,131 mm, getoetst op 0,10 en 0,16 mm. Met de omgekeerd snijdende naald ligt de omslag verder, volgens zijn bredere gat. Langs een scheur: hergebruik over de hele lengte, erbuiten niet. De tests van H3 slagen ongewijzigd |
| M5 | **Dezelfde beweging, dezelfde schade (K7).** Bij het doorhalen hangen de eerste schade en de piek niet af van de beeldsnelheid. Maat, vooraf gekozen: ten opzichte van dezelfde beweging met 1000 stappen per seconde is de eerste schade gelijk, wijken de grootste trekkracht en de grootste belasting van de weefselbrug tot die schade hooguit 5 % af, en de doorgetrokken lengte hooguit 0,5 mm; bij 10, 30, 60 en 120 stappen per seconde en bij een onregelmatige reeks. Gaan beide grenzen binnen één beeld over, dan telt de schade die langs de beweging het eerst haar grens bereikt | De kruisproef K7 bij vijf tijdstappen: overal dezelfde eerste schade (nu draadbreuk bij 10 en 30, doorsnijden bij 60 en 120) en pieken binnen 5 % (nu 6,44 tot 4,07 N). Twee opgezette gevallen waarin beide grenzen binnen één stap van 0,1 s worden gepasseerd: één waarin de weefselbrug eerst is, één waarin de draad eerst is; de uitkomst volgt de volgorde, bij elke tijdstap. De proef meet ook de andere fasen (prikken, zijwaarts scheuren, kaken) bij dezelfde tijdstappen; die getallen komen in het verslag |
| M7 | **Drie kleine punten uit de review.** De debrief toont het laden bij elke insteek, ook van afgebroken happen, in volgorde. De drie beoordelingsregels uit de code (het deel van de punt dat het weefsel mag raken, de richting waarbij doorsnijden de steek kost, het debriefdoel voor het laden) staan in het register, met dezelfde waarden, als placeholder. De melding bij terugveren zegt hoeveel de naald terugschoot en dat hij uit zijn boog was geduwd, zonder dat aan het laden toe te schrijven | Een poging met twee steken met dezelfde lading en één afgebroken hap met een andere: de debrief noemt drie ladingen in volgorde (nu één). De drie waarden komen uit het register en het gedrag van de bestaande tests is gelijk. De melding bevat het woord laden niet meer |
| M6 | **Regressie en eerlijkheid.** De vier kruisproeven staan als tests in de repo, met een proef die de getallen afdrukt. De tests van eerdere rondes slagen ongewijzigd, behalve die waarvan het gedrag met reden verandert; elke wijziging staat in de pull request. Naspelen blijft exact. Het verslag zegt wat er voor oude exports verandert | `pnpm test`, `node e2e/run.mjs`; `scripts/dev/ok_r10_0_kruisproeven.ts`. Verwachte wijzigingen in oude tests: de test van ronde 9 voor de verdwenen naald (wordt "niet te pakken", zie "Nagespeeld"); mogelijk getallen in de draadtests van rondes 7 en 9. Verder geen |

10.0 is af als M1–M7 slagen en `pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm build` en `node e2e/run.mjs` groen
zijn, met een volledige blinde review (issue `Review R10.0`).

## Aanpak

- **M1.** Vóór de fysica van een beeld: zou de gevraagde stand de kaken dieper dan de grens brengen, dan zoekt de
  simulatie tussen de vorige en de gevraagde stand het verste punt waar ze op de grens staan (halveren, een vast aantal
  keren, dus exact na te spelen) en gebruikt dat. Het scherm volgt de stand van de simulatie, zoals het nu al doet bij
  een nieuwe naald; daardoor hoeft de cursist niet eerst terug te draaien wat hij te ver draaide. Geen nieuw getal: de
  grens is `naaldvoerder.contact_mm` (0,5 mm, placeholder).
- **M2.** Eén plek die per beeld de belastingen per bron bijschrijft, aangeroepen waar elke kracht ontstaat. "Grootste
  belasting van het weefsel" houdt haar betekenis en waarde (zijwaarts en draad, tegen de scheur- en de doorsnijgrens)
  en zegt dat nu in haar naam; de andere bronnen krijgen een eigen regel. Zo blijven de tests van ronde 7 gelijk. Het
  pincet van 10.1 wordt een bron in dezelfde boekhouding.
- **M3.** De toestand volgt uit twee vragen: ligt er een punt van de naald boven het oppervlak, en is er een plek waar
  de greepcontrole slaagt. Een eigen teller en eigen teksten; de bestaande teller "verdwenen" wordt strenger.
- **M4.** Bij een insteek van boven en bij een uitsteek door een ander gat geldt de overlapregel met de breedte van
  dat gat en de dikte van deze naald. De controles langs het eigen kanaal veranderen niet. Gaten die elkaar bijna raken
  vloeien niet samen; dat hoort bij de gaten met een grootte van ronde 11 en staat in het verslag.
- **M5.** Alleen in de doorhaalfase: de beweging tussen twee beelden wordt in korte deelstappen gevolgd (begrensd in
  weg en in tijd), het snelheidsfilter krijgt zijn exacte antwoord over een deelstap, en per deelstap bepaalt
  interpolatie welke grens het eerst wordt bereikt. De rest van de fysica houdt de stap per beeld.

## Wat de review verder noemt

Waar elk punt heen gaat. De keuzes hierin zijn van de bouwer (zie "Kleine keuzes"), behalve de versie van het model
in de export (beslispunt 14).

| Punt uit de review | Voorstel |
| --- | --- |
| §3: de debrief toont alleen de unieke laadstanden van voltooide steken, niet het laden bij elke insteek | 10.0 (M7) |
| §3: beoordelingsregels in de code (`TIP_ZONE_DEG`, `TOWARD_WOUND`, het debriefdoel "midden, 90°") | Naar het register, in 10.0 (M7) |
| §2: de melding bij terugveren schrijft het aan het laden toe, terwijl een zijwaartse verplaatsing het ook geeft | De tekst aanpassen, in 10.0 (M7) |
| §3: ESLint bewaakt de OK-logica niet | Blijft zoals het is: `eslint.config.js` is gedeeld en ligt buiten mijn spoor |
| §2 en §5.1: de naderingszijde klapt 180° om tussen −1° en +1° kanteling | 10.4 |
| §2: de schacht van de naaldvoerder botst nergens; de greepplek wordt voorgesteld | 10.4 (schacht); de voorgestelde greep blijft, de tijdlijn hieronder maakt hem zichtbaar |
| §5.2: twee instrumenten die één rand steunen, loslaten en overdragen; "twee aan de naald geeft een scheur" vraagt een mechanisme en een proef | In de criteria van 10.2 en 10.3 |
| §5.3: een vaste fysicatijdstap en kalibratie van krachten en verplaatsingen per materiaal | Ronde 11 |
| §1: per fit de figuur of tabel, meetpunten, eenheden en bereik bewaren; een meetplan voor het oefenlab | Alleen docs, een eigen pull request na 10.0 |
| §6: V97–V101 als vraag om een demonstratie of meting | `docs/open-questions.md` bij het bouwen van 10.0 |
| Aanvullend: één tijdlijn per poging met afgebroken steken en snelkoppelingen; een naaldwissel bewaart de vorige poging; apparaat en meting in de export | Voor de planner, bij ronde 14 (leercurven) |
| Aanvullend: de versie van het model in de export | Beslispunt 14 |

Vragen uit de review die jouw oordeel als chirurg vragen: welke naald bij welke techniek en patiëntgrootte (V97);
wat een aanvaardbare en wat een beschadigende aanraking van de kaken is, en waar je een naald mag opvangen en
vastklemmen (V98); laden en overpakken in beperkte ruimte (V99); van welke kant de schacht in het linker atrium komt
(V100).

## Na de review van R10.0 (issue #13)

De reviewer bevestigde de vier oorspronkelijke kruisproeven en vond acht nieuwe punten. Elk is nagespeeld met zijn
invoer (`scripts/dev/ok_r10_0_review.ts`) en gaf zijn getallen. De proeven staan als tests in
`apps/web/src/ok/ronde10-review.test.ts`; vóór het herstel faalden er 19 van de 28.

| Bevinding | Wat er was | Wat er nu geldt | Test |
| --- | --- | --- | --- |
| B1 (blokkerend) | Bij 10 Hz de kaken 1,363 mm diep in het beeld waarin de punt prikt; bij de start 2,538 mm diep als de hand de kaken tijdens de ruisvloermeting in het weefsel hield | De zijde van de naaldvoerder is in het prikbeeld die van de toegepaste stand, dezelfde als waarmee de grens is getoetst. De grens geldt ook tijdens de ruisvloermeting; de eerste stand van de hand wordt recht omhoog tot de grens gezet, en de naald zelf kan vóór de taak begint niet in het weefsel. Bij 10, 30, 60 en 120 Hz dezelfde eindstand | Vijf tests, waaronder willekeurige bewegingen met willekeurige tijdstappen: in geen enkel beeld dieper dan de grens |
| B2 (blokkerend) | Na de uitsteek: de melding belooft dat spatie de naald weghaalt, maar spatie boekte een steek | Spatie haalt een losgelaten naald die niet te pakken is weg, vóór en na de uitsteek; de hap telt niet, "niet meer te pakken" +1 | Drie tests: na de uitsteek, dezelfde vrijgave ervoor, en een naald die wel te pakken is |
| B5 (blokkerend) | 20° terugdraaien door het uitsteekgat: de fase bleef "uitdraaien" en spatie boekte een steek. Terugtrekken werd getoetst op een vaste 1 mm | Terug door het uitsteekgat laat de uitsteek vervallen; dat vraagt overlap met het gat waar de naald het nu houdt. Een punt maakt alleen een gat met zijn punt voorop: van onderen bovenkomen is een uitsteek als de punt omhoog wijst en voorop gaat; anders verlaat de naald het weefsel door het insteekgat, waar hij dat gat nu houdt (ook als de hele naald wordt opgetild). De melding noemt hoeveel het gat was meegetrokken, met de zijwaartse belasting van dat moment; boven de scheurgrens scheurt het gat uit | Dertien tests: bij vijf tijdstappen; opnieuw naar voren door hetzelfde gat; 0,8 mm, 1,5 mm en 0 mm opzij; scheef achteruit; naar voren 2,6 mm naast het gat; omlaag duwen na de uitsteek, in en naast het gat; optillen na de insteek; een raster van sprongen; scheuren bij het verlaten; achteruit aan de uitsteekkant |
| B3 | "Niet te pakken" terwijl een greep op 5,5 % lukte: de zoeker liep in hele procenten | De zoeker is exact en gebruikt dezelfde controle als de greep | Drie tests, waaronder ruim duizend standen tegen een fijn raster |
| B4 | Dezelfde loodrechte prik maakte bij 10 Hz een tweede gat (regressie) | Het raakpunt ligt waar de punt het oppervlak kruiste op de weg tussen twee beelden | Vier tests: hergebruik bij vijf tijdstappen, de eerste prik, 0,8 mm apart, twee bijna rakende gaten |
| B6 | De debrief toonde alleen de lading van de eerste insteek van een steek | Elke insteek legt zijn lading vast | Twee tests |
| B7 | T0 toonde een belasting die in de debrief ontbrak | De debrief van T0 heeft de rij per bron | Twee tests |
| B8 | Prikpiek en scheuren hangen af van de beeldsnelheid (bestond al op R2.9) | Niet hersteld in 10.0; zie hieronder | Twee tests als bekende afwijking (`it.fails`) |

Ook verwerkt: de melding over een ouder model bereikt de gebruiker nu echt. Het OK-scherm heeft de knop "Export
inlezen"; de nagespeelde poging toont de melding, en of het naspelen de uitkomst uit de export geeft. Omdat het herstel
de uitkomst van dezelfde invoer verandert, heet het model nu `ok-10.0.2`; een export van de beoordeelde bouw
(`ok-10.0`) krijgt de melding.

Twee blinde tegenlezingen (de tweede op de combinatie met 10.1 en `main`) vonden samen twaalf punten, waarvan twee
blokkerend, beide in het herstel van B5: de eerste versie toetste in feite niets, de tweede liet een opgetilde naald
hangen in "uittenten". Alle twaalf zijn verwerkt, zie het verslag.

### Voor ronde 11 (vaste tijdstap): B8

Meenemen in de acceptatiecriteria van ronde 11, samen met het punt "een vaste fysicatijdstap" uit de review van R2.9
(§5.3). De proef van de reviewer staat klaar in `ronde10-review.test.ts`, onder "B8 (bekende afwijking …)", als
`it.fails`: de tests slagen zolang de afwijking bestaat en worden rood op de dag dat ze weg is. Haal dan `.fails` weg.

| Proef (5-0, registerwaarden) | 10 Hz | 60 Hz | 1000 Hz |
| --- | --- | --- | --- |
| Loodrecht prikken (theta 180°, y van +1 naar −1 mm in 0,1 s): de puntpiek die het paneel toont; de geregistreerde prikdrempel is steeds 0,3003 N | 1,300 N | 0,322 N | 0,307 N |
| Vaste hap van 2 mm, in stappen van 1° tot vlak voor de insteek + 25°, dan het middelpunt 7,2 mm zijwaarts in 0,2 s: aantal scheuren; de eerste scheur | 2; bij 3,60 mm en 5,4 N | 3; bij 2,40 mm en 3,6 N | 3; bij 2,34 mm en 3,5 N |

Wat ronde 11 hiervoor moet waarmaken: het prikken en het zijwaarts scheuren worden, net als het doorhalen nu, gevolgd
langs de beweging tussen twee beelden (of met een vaste fysicatijdstap), zodat piek, plaats en aantal bij 10, 30, 60
en 120 Hz en bij een onregelmatige reeks gelijk zijn binnen een vooraf gekozen maat. De maat van M5 (5 % en 0,5 mm)
gold alleen voor de doorhaalfase.

---

# Subdoel 10.1 — Een tweede hand op de desktop

Het pincet bewegen, openen en sluiten naast de naaldvoerder. 10.1 is het onzekerste stuk van het pincet: twee handen
met één muis en één toetsenbord, en een invoerformaat dat twee instrumenten per beeld vastlegt. Alles van 10.2 en 10.3
bouwt daarop.

## Wat 10.1 wel en niet is

| Wel in 10.1 | Niet in 10.1 |
| --- | --- |
| Het pincet als tweede instrument met een eigen stand: plek, richting, draaiing om zijn as, opening | De naald pakken, opvangen of overgeven (10.2) |
| Bediening voor twee handen op de desktop | Tegendruk die de indrukking en de prikkracht verandert (10.3) |
| Openen en sluiten, zichtbaar en in de tijd | Weefsel vastpakken, eversie (ronde 11) |
| De punten van het pincet kunnen niet door het weefsel: ze drukken het in, zichtbaar en met een kracht | Hoe hard drukken te hard is, en fouten daarvoor (10.3) |
| Beide instrumenten in de invoer, het naspelen en de export | Instrumenten die tegen elkaar botsen; de benen van het pincet als contact |
| Zeggen wat het pincet in deze stap nog niet doet | Voorkeurshand en spiegelen, forehand en backhand, de hand van boven (V100), het draaibereik van de pols (A164): 10.4 |

De vraag uit de werkstand (eerst ronde 10 of eerst ronde 11) is met het tijdpad beantwoord: ronde 10 werkt op het
weefsel van nu (hoogteveld), eversie volgt in ronde 11.

## Eerst zelf gekeken (stand R2.9)

Gelezen: `apps/web/src/ok/sim.ts`, `holder.ts`, `attempt.ts`, `view.ts`, `needles.ts`, `scale.ts`,
`apps/web/src/screens/Ok.tsx`, de tests van ronde 9 en de OK-controles in `e2e/run.mjs`. Nagespeeld met een proef (de
leerboeksteek op het kussen met de standaardnaald, 2 mm diep) en met de schermafdrukken `ok-r9-*`.

**Er is één hand.**
- De fysica kent één instrument: `update(dt, c, theta, yaw, roll)` krijgt de stand van de naald. De invoer heeft zeven
  soorten gebeurtenissen (`u`, `pull`, `finish`, `mark`, `skip`, `grip`, `release`); geen ervan gaat over een tweede
  instrument. In de toestand van de simulatie staat niets over een pincet.
- Het scherm houdt één stand bij (`input`). Slepen, het wiel en alle toetsen (Q/E, W/S, A/D, R/F, G, Z/X, spatie, L bij
  de annulus) gaan naar de naald. Het slepen maakt geen onderscheid tussen muisknoppen.
- De ruisvloer, de weglengte en de deelbewegingen worden alleen aan de naaldpunt gemeten.

**Het pincet is er niet.**
- In de weergave is het pincet één cilinder van 60 mm op een vaste plek, zonder benen en zonder opening. Sinds ronde 9
  is het verborgen zodra er een naald uit de set is, en dat is in de app altijd: er is nu geen pincet in beeld.
- De vervorming van het weefsel heeft één plek voor de kaken van de naaldvoerder (`deform.jaws`) en één voor de punt
  (`deform.tent`); voor een tweede instrument is er niets.

**Waar de naaldvoerder staat.** Dit bepaalt waar een tweede hand ruimte heeft.
- Op het kussen ligt de naaldvoerder vlak (0° helling) langs de wond, loodrecht op het naaldvlak. De schacht loopt in
  beeld naar links. Gezien vanaf de camera (die aan de kant van de chirurg staat) is dat de linkerkant van de chirurg.
  Het oude pincet stond rechts. Het beeld is nu dus dat van een naaldvoerder in de linkerhand. Dat volgt uit A166: de
  naaldvoerder komt van de kant waar hij naar de hand oploopt, en ligt hij vlak, dan kiest de code één vaste kant.
- Tijdens de leerboeksteek komen de kaken twee keer tot aan het weefsel en vraagt de steek twee keer overpakken. De
  rij steken (x = −4, 0, +4 mm) loopt naar de hand van de naaldvoerder toe: de volgende steken liggen onder de schacht.
- De naald gaat van de voorkant (insteek op z = −3,5 mm) naar de achterkant (uitsteek op z = +3,5 mm): van de kijker
  af. De uitsteek, waar het pincet in 10.2 de punt opvangt, ligt vrij in beeld, rechts achter.
- Afleiding van de bouwer, graag jouw oordeel: met een naaldvoerder die langs de wond ligt, is van de kijker af steken
  voor beide handen de pronerende richting (backhand). Een forehandsteek zou naar de kijker toe lopen. Dit hoort bij
  "forehand en backhand" en gaat naar 10.4.
- In de annulus komt de naaldvoerder schuin van opzij en loopt hij licht op naar de hand (10° bij de hap aan het
  rechter trigonum uit de end-to-endtest). Van welke kant hij in het echt komt, is vraag V100.

**Naspelen.**
- Een poging is exact na te spelen uit de invoer, ook uit de export (formaat `dsim-or-poses/5` met naaldset, `/4`
  zonder); de tests van rondes 8b en 9 bewaken dat. De 100 OK-tests slagen op `main`. De leerboeksteek is 440
  invoerregels bij 60 beelden per seconde, de ruisvloer meegeteld.
- Het formaat wordt alleen door de OK gelezen (`attempt.ts`, de tests van rondes 8b en 9, `e2e/run.mjs`); de IC
  gebruikt het niet.

**Wat de app nu zegt en niet meer klopt.**
- "Desktopbediening is voor ontwikkeling en meekijken; de taken zijn bedoeld voor VR." VR ligt stil (besluit november
  2026); de desktop is nu de bediening.
- De toetsenlijst noemt geen tweede hand.

## Ontwerp in het kort

Dit is wat de criteria veronderstellen; details volgen bij het bouwen.

- **Het pincet** heeft een werkpunt (het midden tussen de twee punten), een richting naar de hand (draaiing om de
  verticaal en helling), een draaiing om zijn eigen as (in welk vlak de benen opengaan) en een opening in mm tussen de
  punten. De maten komen uit het register (`needles.json`, onder `pincet.*`).
- **Van welke kant.** De naaldvoerder blijft waar hij is. Het pincet komt van rechts in beeld, de vrije kant.
- **De fysica krijgt per beeld beide instrumenten.** De stand van het pincet staat in dezelfde invoerregel als die van
  de naald. Pakken (10.2) en drukken (10.3) volgen later uit die stand; er komen naar verwachting geen nieuwe soorten
  invoer bij.
- **Bediening:** een actieve hand. Toets 1 kiest de naaldvoerder, 2 het pincet; er staat ook een knop in het paneel.
  Slepen, W/S of Shift+wiel, wiel of Q/E, A/D en R/F gaan naar de actieve hand. Vaste toetsen werken altijd, welke
  hand ook actief is: G, Z/X en spatie voor de naaldvoerder, C voor het pincet (open of dicht). De hand die niet actief
  is, blijft staan en blijft doen wat hij deed. Tab wordt niet gebruikt: die hoort bij de toetsenbordnavigatie van de
  pagina.
- **Openen en sluiten:** C wisselt tussen open en dicht. De opening loopt met een vaste snelheid; een tweede C
  onderweg keert om.
- **Op het weefsel:** waar een punt het oppervlak bereikt, drukt hij het in, met de kracht van het kussen
  (k1·δ + k2·δ², dezelfde formule als voor de kaken van de naaldvoerder). Die kracht staat apart in het paneel, telt in
  10.1 niet mee in de belasting door de naald, en is een bron in de boekhouding van M2.

## Acceptatiecriteria 10.1

Unit: `apps/web/src/ok/ronde10.test.ts`. End-to-end: `e2e/run.mjs`, op de build, door de echte beeldlus. De criteria
heten L1–L9; 10.2 en 10.3 nummeren door.

| | Acceptatiecriterium | Test |
| --- | --- | --- |
| L1 | **Het pincet bestaat.** Een tweede instrument met een eigen stand: werkpunt, richting, draaiing om zijn as en opening. De twee punten volgen uit die stand: bij opening 0 liggen ze tegen elkaar, bij opening d liggen ze d mm uit elkaar, loodrecht op het pincet. Alle maten (puntbreedte, puntdikte, grootste opening, lengte) staan in het register als placeholder. In beeld op ware maat met twee benen; de opening in beeld is de opening in het model. Het pincet staat in T0, T1 en de annulus en komt van rechts in beeld; de naaldvoerder blijft waar hij in ronde 9 staat. In de beginstand kruisen de instrumenten elkaar niet | Unit: de punten uit de stand bij vijf standen en drie openingen (afstand = opening binnen 1e-9 mm; het werkpunt is het midden); elke maat komt uit het register met `validation_status` placeholder; `drawSizes` geeft de maten van het pincet; in de beginstand ligt het pincet aan de andere kant van het naaldvlak dan de naaldvoerder. E2E: het pincet is zichtbaar in de drie taken, rechts van de naald op het scherm; de twee punten op het scherm (via `project`) liggen bij open verder uit elkaar dan bij dicht, in de verhouding van het model |
| L2 | **Onafhankelijk.** Invoer voor het pincet verandert niets aan naald en naaldvoerder, en andersom. In 10.1 geldt dat ook als het pincet het weefsel indrukt of zich om de naald sluit. Beide mogen in hetzelfde beeld veranderen. Elke combinatie is te bereiken: pincet open of dicht, vrij of op het weefsel, in elke fase van de steek en ook als de naald is losgelaten. Een nieuwe naald na een steek verplaatst het pincet niet | Unit: dezelfde naaldinvoer (een hele steek met twee keer overpakken) twee keer afgespeeld, één keer met een stilstaand en één keer met een bewegend, drukkend en sluitend pincet: steken, gaten, krachten per beeld, gebeurtenissen van de naald en naaldmaten zijn gelijk als JSON. Omgekeerd: dezelfde pincetinvoer bij twee verschillende steken geeft dezelfde standen en krachten van het pincet. Per fase (vrij, indrukken, in, uittenten, uitdraaien, doorhalen, losgelaten): pincet verplaatsen, sluiten en openen lukt, en fase, stand en greep van de naald blijven gelijk |
| L3 | **Twee handen op de desktop.** Er is een actieve hand, te kiezen met 1 en 2 en met een knop; het paneel en het beeld tonen welke. Slepen, W/S of Shift+wiel, wiel of Q/E, A/D en R/F gaan naar de actieve hand; G, Z/X en spatie altijd naar de naaldvoerder, C altijd naar het pincet. Wisselen verplaatst niets, ook niet bij de eerste sleep erna. De niet-actieve hand houdt zijn stand: dicht blijft dicht, drukken blijft drukken. Tijdens het slepen van de ene hand werken de vaste toetsen van de andere. Bij de start is de naaldvoerder actief: wie het pincet niet aanraakt, merkt geen verschil met de stand na 10.0 | E2E met echte muis- en toetsgebeurtenissen: de naald slepen; 2; slepen verplaatst het werkpunt van het pincet over de verwachte afstand (binnen 0,2 mm) en de naald blijft bitgelijk; Shift+wiel laat het pincet zakken; C sluit; 1; het wiel draait de pols en het pincet blijft bitgelijk en dicht; C tijdens een sleep van de naald opent het pincet; G tijdens een sleep van het pincet laat de naald los. Stand van beide vóór en na elke wissel gelijk. Het paneel noemt de actieve hand; de toetsenlijst noemt beide handen. De OK-controles zoals ze na 10.0 zijn, slagen ongewijzigd |
| L4 | **Openen en sluiten.** De opening loopt met een vaste snelheid van open naar dicht en terug, zonder sprong; C onderweg keert om. De opening van elk beeld ligt vast in de invoer. Sluiten pakt in 10.1 niets: sluit het pincet zich om de naald of op het weefsel, dan gebeurt er niets, en de app zegt dat één keer per keer dat het gebeurt | Unit: de opening is per beeld monotoon tot het doel, de duur is opening gedeeld door snelheid (binnen één beeld), ook bij wisselende beeldduur; omkeren halverwege; dicht om de naald geeft één melding dat pakken in 10.2 komt en verandert de naald niet. E2E: de melding staat in het paneel |
| L5 | **Niet door het weefsel.** Waar een punt het oppervlak bereikt, deukt het weefsel in: één deuk bij een gesloten pincet, twee bij een open pincet. De kracht is die van het kussen bij die indrukking en staat in newton in het paneel, in een eigen regel, als modelwaarde. De grootste druk wordt in elk beeld bijgewerkt, op de plek waar de kracht wordt berekend (M2), en niet achteraf herberekend. Boven de verbleekgrens verbleekt het weefsel zoals bij andere belasting. De punten liggen in beeld nooit onder het oppervlak. Er wordt in 10.1 geen fout geteld; de app zegt dat de grens voor te hard drukken in 10.3 komt | Unit: de kracht is gelijk aan `indentForce` bij de diepte van de diepste punt, voor vier dieptes; het aantal deuken en hun plek bij open en dicht; boven het weefsel geen deuk en geen kracht; de foutentelling verandert niet. In elk beeld van een poging waarin het pincet drie keer drukt en loslaat: de getoonde druk is niet groter dan het bijgehouden maximum, en het maximum na afloop is bitgelijk aan de grootste druk die in enig beeld is getoond. E2E: de regel in het paneel loopt op als het pincet zakt en is 0 erboven; een schermafdruk met twee deuken |
| L6 | **Exact naspelen met twee instrumenten.** De invoer legt per beeld beide instrumenten vast, met de beeldduur. Naspelen geeft dezelfde poging: steken, gaten, gebeurtenissen, maten, en per beeld de stand, de opening en de kracht van het pincet. Dat geldt ook na opslaan en inlezen van de export, en bij wisselende beeldduur. Opnieuw vanaf steek k zet ook het pincet terug waar het toen was. Een wat als (annulus) verandert de invoer van het pincet niet | Unit: een poging met drie steken waarin het pincet beweegt, sluit, drukt en loslaat terwijl de naald steekt en overpakt, met beeldduren tussen 4 en 50 ms: `replayAttempt` en `fromExport(JSON.parse(JSON.stringify(export)))` geven dezelfde JSON voor alles hierboven, ook voor de grootste druk van het pincet; `restoreBefore(a, 1)` geeft het pincet van dat moment; `whatIfStitch` laat de pincetinvoer gelijk. E2E: na de bediening van L3 geeft `replaySame()` waar, met het pincet in de vergelijking |
| L7 | **Formaat.** Een poging met een pincet exporteert als `dsim-or-poses/6`: formaat 5 plus de maten van het pincet als getallen en de stand van het pincet in de invoer en de poses. Een poging zonder pincet exporteert bytegelijk aan de stand na 10.0 (formaat 4 of 5). `fromExport` leest 4, 5 en 6 | Unit: het formaat en de velden van een export met en zonder pincet. Twee referentie-exports (formaat 4 en 5, de leerboeksteek en een annulushap met overpakken) worden gemaakt op de commit waarmee 10.0 in `main` komt, vóór het bouwen van 10.1, en als testbestand bewaard; ze spelen in 10.1 na tot dezelfde steken, gaten, gebeurtenissen en maten |
| L8 | **Eerlijk labelen en debrief.** Het paneel "Pincet" zegt wat het pincet in deze stap doet (bewegen, openen en sluiten, het weefsel indrukken) en wat nog niet: de naald pakken (10.2), de prikkracht veranderen (10.3), weefsel vastpakken (ronde 11); en dat instrumenten elkaar nog niet raken. De zin dat de taken voor VR bedoeld zijn, is vervangen door wat nu geldt. De debrief krijgt, alleen bij een poging met pincet, drie regels ter informatie: weglengte van de pincetpunt, keren gesloten, grootste druk van het pincet op het weefsel (modelwaarde, per beeld bijgehouden, zie L5). Ze tellen niet mee in de fouten; de bestaande maten houden hun vorm, volgorde en waarde. Trainingssimulatie en placeholder blijven op het scherm staan | Unit: de drie nieuwe maten met hun waarden na een bekende beweging; zonder pincet zijn de maten gelijk aan de stand na 10.0 (dezelfde id's in dezelfde volgorde); de foutentelling is met en zonder pincetbeweging gelijk. E2E: de teksten van het paneel, de vervangen zin, de drie regels in het resultaat |
| L9 | **Niets van eerdere rondes verandert, en het blijft vlot.** De referentie is de stand na 10.0: 10.0 mag tests van eerdere rondes met reden wijzigen, 10.1 wijzigt ze niet. De testbestanden van rondes 7, 8, 8b en 9 en `ronde10-herstel.test.ts` slagen in 10.1 zonder wijziging. De beeldsnelheid tijdens een steek met het pincet in beeld is op dezelfde machine niet lager dan 90 % van de stand na 10.0 | `pnpm test` zonder wijziging in `sim.test.ts`, `ronde7.test.ts`, `annulus.test.ts`, `ronde8b.test.ts`, `ronde9.test.ts` en `ronde10-herstel.test.ts` ten opzichte van de commit van 10.0; `node e2e/run.mjs`. De beeldsnelheid op `main` na 10.0 en op de branch van 10.1 in dezelfde run gemeten en in het verslag gezet; geen harde grens in de CI, omdat die machine wisselt |

10.1 is af als L1–L9 slagen en `pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm build` en `node e2e/run.mjs` groen
zijn, met een volledige blinde review (issue `Review R10.1`). Daarna volgt jouw korte speelmoment (besluit 9), vóór
10.2 begint.

**Gebouwd op 29 november 2026**, op de code van 10.0 (de review van 10.0 liep nog). Drie dingen wijken af van de letter
van de criteria, met reden:
- L7 en L9: de referenties zijn gemaakt op de branch van 10.0 (nu commit `d1808b4`; vóór de rebase op `main` was dat `f25f7ed`), niet op de commit waarmee 10.0 in
  `main` komt, op jouw verzoek. Verandert 10.0 nog door de review, dan worden ze opnieuw gemaakt.
- L3: twee end-to-endcontroles van na 10.0 eisten formaat 5 van een poging in de app. Elke poging in de app heeft nu
  een pincet en dus formaat 6 (L7); die twee controles zijn aangepast. Alle andere slagen ongewijzigd.
- L5 en L8: de grootste druk van het pincet staat in een eigen veld, niet tussen de bronnen van M2. Anders zou de
  bestaande regel "belasting per bron" van waarde veranderen, en dat verbiedt L8.

## Vooraf door experts vast te leggen

Tot die er zijn: aannames van de bouwer, allemaal placeholder, met een bereik in het register. Aannames krijgen bij
het bouwen nummers vanaf A200, vragen vanaf V200.

- Welk pincet je bij welke taak gebruikt, en zijn maten: breedte en dikte van de punt, grootste opening, lengte. De app
  noemt het bij wat het is ("atraumatisch pincet"), zonder merk.
- Hoe je het vasthoudt: van welke kant het komt, hoe steil het op het weefsel staat, en of de hand ergens steunt.
- Welke hand de naaldvoerder houdt en in welke richting je op een oefenkussen steekt: naar je toe of van je af
  (zie "Eerst zelf gekeken"; wordt gebouwd in 10.4).
- In de annulus: waar het pincet staat bij welke steek (V93 vraagt al naar tegentractie aan het blad).

Voorlopige waarden, zonder bron: punt 1,5 mm breed (bereik 1,0–2,0) en per been 0,8 mm dik (0,5–1,2), grootste opening
tussen de punten 8 mm (5–12), 60 mm van het pincet getekend (zoals de schacht van de naaldvoerder).

## Eigen controle aan het eind

Volgt na het bouwen, in `docs/verslag-ronde-10.md`. Voor 10.0: `scripts/dev/ok_r10_0_kruisproeven.ts` (de vier
kruisproeven met hun getallen vóór en na, en de andere fasen bij vijf tijdstappen). Voor 10.1: een proef
`scripts/dev/ok_r10_probe.ts` (de leerboeksteek met een pincet dat in elke fase beweegt, sluit en drukt; naspelen; de
export) en schermafdrukken `ok-r10-*` (pincet open, dicht, op het weefsel, naast de naaldvoerder bij de uitsteek).

---

# Subdoel 10.2 — De naald opvangen en overgeven

Criteria herschreven op 11 december 2026 op de branch `ronde-10-2-criteria` (vanaf `main`, `7ddd718`), op het weefsel
van ronde 11 (11.1, 11.2a en 11.2b in `main`). Ze vervangen de voorlopige criteria van 29 november; de besluiten van
toen (beslispunt 18: houdkracht 2 N als placeholder; kleine keuzes 20–27) blijven gelden, tenzij hieronder anders.
Nog niets gebouwd. Alle getallen zijn modelwaarden met placeholders.

## Samenvatting

1. Het pincet kan de naald pakken: sluit het met de naald tussen de punten, dan houdt het hem vast. Zo vang je de punt op
   waar hij uit het weefsel komt, laat de naaldvoerder los, draai je de naald er met het pincet uit en geef je hem terug.
2. Houden beide instrumenten de naald, dan trekken ze aan elkaar: het verschil tussen je handen belast de gaten in het
   weefsel en het pincet; boven de houdkracht glipt het pincet, boven de scheurgrens scheurt het gat.
3. Valt de naald (pincet open of geglipt terwijl niemand anders hem houdt, buiten het weefsel), dan is dat één fout; de
   simulatie geeft hem terug in de naaldvoerder.
4. Nieuw ten opzichte van november: alles per vaste rekenstap (ronde 11), de gaten lezen hun belasting uit de maas, en
   het pincet kan sinds 11.2a ook een wondrand pakken. Sluiten om de naald gaat dan voor de rand.
5. Gemeten: met de standaardnaald steekt de punt 3,6 mm uit als de bek van de naaldvoerder stuit, genoeg voor het pincet
   (ongeveer 2 mm). De 7-0 haalt 0,1 mm: daar kan opvangen niet, en de app zegt waarom.
6. De spatie blijft de snelkoppeling; de debrief telt hoe vaak je hem gebruikte.
7. Van jou: of sluiten om de naald voorgaat op de wondrand (1), en de volgorde van bouwen (2).

## Wat 10.2 wel en niet is

Wel (taak T1, met naaldvoerder en pincet):
- Het pincet pakt de naald, houdt hem, stuurt hem, laat hem glippen of vallen, en geeft hem terug aan de naaldvoerder.
- De dubbele greep met belasting op de gaten (uit de maas) en op het pincet, per vaste stap.
- Paneel, debrief en export; de proef voor het oefenkussen (L17).

Niet:
- Tegendruk met het pincet op het weefsel (10.3) en hand en richting (10.4).
- Instrumenten die elkaar raken, een naald die buigt of in het pincet draait.
- Opvangen in taak MA: die heeft haar eigen model van de klep; het paneel zegt daar dat het pincet de naald nog niet pakt.
- Een draad als touw (ronde 12): de draad blijft de sleep van ronde 7.
- Het pincet de naald laten pakken en tegelijk een wondrand vasthouden: één pincet houdt één ding.

## Eerst zelf gekeken

Op `main` (`7ddd718`, met 11.2b), proef `scripts/dev/r10_2/proef0_opvangen.ts`: echte `OrSim`, T1, leerboekhap van 2 mm
diep, naaldvoerder zo ver mogelijk naar achteren.

| Naald | Straal, boog | Punt voorbij de uitsteek als de bek stuit | Pincet (~2,0 mm) |
| --- | --- | --- | --- |
| 5-0 H13 rond (standaard) | 4,14 mm, 180° | 3,57 mm | kan |
| 4-0 H17 (rond, snijdend, polyester) | 5,41 mm, 180° | 6,39 mm | kan |
| 6-0 D13 | 5,52 mm, 135° | 2,31 mm | kan, krap |
| 7-0 D9 | 4,00 mm, 135° | 0,13 mm | kan niet |
| 2-0 H19 / H26, 3-0 H17 | 6,0–8,3 mm, 180° | 6,4–13,2 mm | kan |

"~2,0 mm" is de vrije punt (`naald.punt_vrij_mm` 0,5) plus de puntbreedte van het pincet (`pincet.punt_breedte_mm`
1,5). In november, op de code van R2.9, waren het 3,8, 6,7, 2,6 en 0,3 mm; de verschillen komen van de kaken van 10.0
en de stap van 0,05° in deze proef.

Wat de code nu doet:
- **Sluiten om de naald pakt niets.** Na de uitsteek (`driveIdeal` tot 40° voorbij de uitsteek, punt 2,78 mm boven het
  oppervlak) het pincet om de punt en sluiten: melding "Het pincet sluit zich om de naald, maar pakt de naald nog niet:
  opvangen en overgeven komen in subdoel 10.2" (`closeCheck` in `sim.ts`; test `ronde10.test.ts`, L4;
  `PINCET_GRENZEN` in `ronde11-2.test.ts`).
- **Sluiten vlak bij de wond pakt de rand, ook om de naald heen.** In een eerste poging zat de punt nog in het weefsel
  (1,48 mm onder het oppervlak) en sloot het pincet daar: het gaf beide meldingen, "sluit zich om de naald, pakt niet" en
  "pakt de rand van de wond vast (uitsteekkant)". Dat is de botsing van beslispunt 1.
- **Loslaten (G) kan alleen in het weefsel** (`release`), ook met het pincet om de naald: de naald blijft staan.
  Daarbuiten weigert de app ("daarbuiten zou hij vallen").
- **De naaldvoerder heeft geen eigen stand.** De hand stuurt de naald; losgelaten blijft de naald staan tot G hem weer
  pakt. In de lucht laadt G de naald op een plek en hoek.
- **De belasting van een gat komt uit de maas** (`holeLoadAt`, `holeLoad`), per vaste stap van 1/120 s, met prik,
  scheur en uitsteek op hun moment binnen de stap (N13). In november was dat nog `or.lateral_k_n_mm` maal de
  verschuiving; het ontwerp van de dubbele greep moet die uitlezing gebruiken.
- **Een rand die aan de naald hangt** (11.2b: losgelaten terwijl de naald in het meegenomen stuk zat) kan het pincet
  niet opnieuw pakken; de melding zegt waarom (`ronde11-2b.test.ts`, T7 P15).
- Het pincet houdt een wondrand met `or.greep_houdkracht_n` (1 N). Een houdkracht voor de naald bestaat nog niet
  (besluit 18: 2 N, placeholder).

## Ontwerp in het kort

Zoals in november, aangepast aan ronde 11:
- **Vier toestanden:** alleen de naaldvoerder, beide, alleen het pincet, niemand.
- **Pakken.** Sluit het pincet zich met de naald tussen de punten, dan stopt de opening op de naalddikte en houdt het
  hem vast. Voorwaarden, meetkundig: het deel van de naald buiten het weefsel, niet op de punt, niet waar de kaken
  zitten, en de naald kruist het greepvlak over ten minste de helft van de puntbreedte. Het moment van pakken is het
  moment binnen de vaste stap waarop de opening de naalddikte haalt (les 24, 37). Ligt er ook een wondrand binnen
  bereik, dan pakt het de naald (beslispunt 1).
- **Sturen.** Wie de naald alleen houdt, stuurt hem: met alleen het pincet volgt de naald het pincet star; het wiel
  draait hem langs zijn eigen boog (kleine keuze 21).
- **Dubbele greep.** Twee handen willen de starre naald op twee plekken. Het verschil Δ (alleen in plaats, kleine keuze
  26) wordt per vaste stap verdeeld over drie veren: de hand aan de naaldvoerder (k_n), de hand aan het pincet (k_p) en
  het weefsel bij de gaten. Voor het weefsel geldt de stijfheid die de maas voor die gaten geeft, met dezelfde
  uitlezing als de belasting van een gat; de belasting op elk gat en de scheurwet zijn die van ronde 11. Het pincet
  draagt k_p·(Δ − x) en glipt boven zijn houdkracht.
- **Glippen en vallen.** Houdt alleen het pincet de naald en is de weerstand aan de naald of de trekkracht van de
  draad groter dan de houdkracht, dan glipt de naald eruit. In het weefsel blijft hij staan, erbuiten valt hij.
- **Terug naar de naaldvoerder.** Terwijl het pincet de naald houdt, kiest de cursist plek en hoek (Z, X) en pakt met
  G: laden uit het pincet. Daarna opent C het pincet.
- **In een vastgehouden rand (11.2b).** Een naald die in het stelsel van een rand loopt, wordt door het pincet in
  dezelfde wereldstand gepakt; de rand blijft hangen tot de naald eruit is, zoals nu.

Nieuwe registerwaarden in `needles.json`, alle placeholder, eigen modelkeuze zonder bron: houdkracht van het pincet op
de naald (2 N; 0,5–5; besluit 18), handstijfheid aan de naaldvoerder (2 N/mm; 0,5–5) en aan het pincet (1 N/mm;
0,5–5), het deel van de puntbreedte dat de naald moet kruisen (0,5; 0,25–1).

## Acceptatiecriteria 10.2

Unit: `apps/web/src/ok/ronde10-2.test.ts`. End-to-end: `e2e/run.mjs`. De nummers blijven die van november; de inhoud is
herzien.

| | Criterium | Test | `main` nu |
| --- | --- | --- | --- |
| L10 | **Het pincet pakt de naald.** Sluiten met de naald tussen de punten pakt hem: de opening stopt op de naalddikte en het paneel zegt waar hij vastzit (mm achter de punt). Alleen buiten het weefsel, niet op de punt, niet op de kaken, en de naald kruist het greepvlak over ten minste de helft van de puntbreedte; anders zegt de melding waarom. Vóór het sluiten toont het beeld of sluiten zou pakken; het pincet wordt nergens heen getrokken (kleine keuze 20). Met een wondrand binnen bereik pakt het de naald (beslispunt 1) | Unit: zes standen rond de naald (ertussen; 0,1 mm ernaast; op de punt; op het deel in het weefsel; op de kaken; de naald evenwijdig aan de lijn tussen de punten), net binnen en net buiten de helft van de puntbreedte (les 16, 40); de aanwijzing is waar dan en alleen dan als sluiten pakt (les 23); naald en rand tegelijk binnen bereik. De 7-0 bij een hap van 2 mm: geen plek, met de reden. E2E: aanwijzing en paneel na C | Sluiten om de naald pakt niets (melding "nog niet") |
| L11 | **Wie de naald houdt, stuurt hem, zonder sprong.** Met alleen het pincet volgt de naald het pincet star; het wiel voert hem langs zijn boog. G laat de naaldvoerder los zodra het pincet de naald houdt, ook buiten het weefsel; terwijl het pincet hem houdt, laadt G hem op de gekozen plek en hoek. De kring naaldvoerder, beide, pincet, beide, naaldvoerder lukt in het weefsel, erboven en in een vastgehouden rand (11.2b), en bij elke overgang verspringt de naald minder dan 1e-9 mm en graden | Unit: de kring in drie situaties; uitdraaien met het wiel in het pincet geeft dezelfde belasting op de gaten als met de naaldvoerder loodrecht geladen. E2E met echte toetsen: uitsteek, pincet om de punt, C, G, wiel tot de naald eruit is, G op een gekozen plek, C, doorhalen, steek klaar | Loslaten buiten het weefsel geweigerd; pincet stuurt niets |
| L12 | **Vallen.** Een naald die niemand houdt en niet in het weefsel zit, valt: één fout met een melding; de simulatie geeft hem terug in de naaldvoerder op de plek waar hij viel, draad en lopende steek blijven. G in de lucht zonder pincet blijft geweigerd (kleine keuze 22). De goede volgorde geeft nul keer vallen | Unit: de goede volgorde: 0. Drie verkeerde volgordes (pincet open vóór de naaldvoerder pakt; glippen in de lucht; pincet open na loslaten in de doorhaalfase): elk precies 1, stand vóór en na gelijk, de steek gaat door. In het weefsel opent het pincet zonder vallen | – |
| L13 | **Dubbele greep, per vaste stap.** Zolang beide de naald houden, verdeelt elke vaste stap het verschil over de drie veren, met de stijfheid van de gaten uit de maas. Zonder verschil is alles bitgelijk aan de naaldvoerder alleen. Kracht en verschuiving groeien met het verschil; met meer gaten verschuift de naald minder. Boven de houdkracht glipt het pincet, boven de scheurgrens scheurt het gat, elk op zijn moment binnen de stap; welke eerst komt, volgt uit de getallen. Dezelfde beweging geeft bij 10, 30, 60, 120 en 1000 beelden per seconde en de onregelmatige reeks dezelfde eerste gebeurtenis, op hetzelfde moment, bitgelijk (les 2, 37) | Unit: verschil 0 bitgelijk; de verdeling klopt met de formule binnen 1e-9 voor 0, 1 en 2 gaten; twee parametersets binnen het bereik (les 9): eerst glippen, eerst scheuren; beeldsnelheid. Met de registerwaarden: de test legt vast wat het model geeft | – |
| L14 | **Het pincet houdt minder stevig vast.** Met de naald alleen in het pincet glipt hij eruit als de weerstand aan de naald of de trekkracht van de draad de houdkracht haalt; net onder en net boven (les 16, 26). In het weefsel blijft hij staan, erbuiten valt hij (L12). De melding noemt de kracht en de houdkracht, en zegt dat die een modelgrens zonder bron is (besluit 18) | Unit: hard aan de draad trekken met het pincet: glippen bij de houdkracht, bij vijf beeldsnelheden op dezelfde doorgetrokken lengte; rustig trekken: de steek komt af | – |
| L15 | **Na de steek.** Klaar met de naald in de naaldvoerder: de laatste lading geldt voor de nieuwe naald. Klaar met de naald nog in het pincet: de simulatie laadt, en de debrief zegt dat het overgeven is overgeslagen (kleine keuze 24). De spatie blijft de snelkoppeling; de debrief telt hoe vaak | Unit: beide gevallen met de lading van de nieuwe naald en de teller | – |
| L16 | **Naspelen, debrief en labels.** Geen nieuwe soort invoer; het formaat blijft 6 en de nieuwe maten staan als getallen in de export (`setup.forceps`); een export van vóór 10.2 zonder die maten krijgt ze uit het register en de melding over het model (les 27). Naspelen, opnieuw vanaf een steek en wat als geven dezelfde toestanden, ook wie de naald hield. De debrief noemt per steek: opgevangen, waar gepakt, tijd met dubbele greep, grootste kracht tussen de instrumenten (per stap bijgehouden), gevallen, geglipt, overgegeven of overgeslagen, uit dezelfde boekhouding als het paneel (les 1, 28). Het paneel zegt wat niet gemodelleerd is. Wat in eerdere tests mag veranderen, staat vooraf vast: de meldingen van L4 en `PINCET_GRENZEN`, de modelnaam en de lijsten met hashes die hem noemen (les 17) | Unit: een poging met opvangen, dubbele greep, glippen, vallen en overgeven: `replayAttempt` en de export geven dezelfde JSON; een export van 10.1 speelt na met de melding; `restoreBefore` zet terug wie de naald hield. E2E: `replaySame()` na de steek van L11 | – |
| L17 | **Een proef voor de dubbele greep.** Een protocol voor het oefenkussen: hoeveel van een verschil tussen de handen bij het gat aankomt, en bij welke trekkracht een naald uit het pincet glipt. De voorspelling komt uit dezelfde code als de simulatie | Unit: voorspelling gelijk aan de simulatie. `docs/kalibratie/R10-dubbele-greep.md` | – |

Lessen nagelopen: 1, 2, 9, 16, 17, 23, 24, 26, 27, 28, 37 en 40 staan hierboven. 3 (grens heeft gevolg): glippen en
scheuren. 5 (benoem de toestand): "gevallen", "geglipt", "overgeslagen". 6: elke test eerst rood, plus een mutatie
per criterium. 15 (toestand die eindigt): wie de naald houdt, wordt bij elke overgang gezet en gewist (L11). 19:
de end-to-end pauzeert vóór de controles. 21 en 22 (grens in elk beeld; melding belooft de volgende handeling): L10
en L11. 29 (elke toestand een uitgang): de kring van L11 en de drie volgordes van L12. 32 (wat samen in één stap
gebeurt): sluiten en glippen in dezelfde stap krijgen elk hun eigen moment. 33: een gat wordt herkend aan zijn index.
36 (twee voorwaarden op dezelfde plek): naald en wondrand tegelijk binnen bereik (L10). Niet van toepassing: 4, 7, 8,
10–14, 18, 20, 25, 30, 31, 34, 35, 38, 39.

## Vooraf door experts vast te leggen

- Waar je een naald met het pincet opvangt en waar je hem daarna met de naaldvoerder vastklemt (V98).
- Hoe stevig een pincet een naald houdt, en wat er gebeurt als beide instrumenten de naald houden: glipt het pincet,
  buigt de naald, of beweegt het weefsel mee (besluit 18).
- Of je na het uithalen de naald uit het pincet laadt, of neerlegt en opnieuw pakt.
- Of een pincet dat om de naald sluit vlak bij de wondrand ook weefsel meepakt (beslispunt 1).

## Beslispunten 10.2

1. **Naald of wondrand.** Sluit het pincet met de naald tussen de punten terwijl ook een wondrand binnen bereik is, dan
   pakt het nu (11.2a) de rand. Voorstel: dan pakt het de naald, en de melding zegt dat de rand niet is gepakt. Dat
   verandert wat een sluiting in 11.2a deed, maar alleen als de naald tussen de punten zit. Alternatief: de rand gaat
   voor, en opvangen kan alleen weg van de wond. Kies je niets: het voorstel.
2. **Volgorde van bouwen.** 10.2 raakt dezelfde bestanden als 11.3 en 11.4 (`sim.ts`, de export, de debrief).
   Voorstel: 11.3, dan 11.4, dan 10.2, elk vanaf de vorige; 10.3 (tegendruk) daarna. Alternatief: 10.2 vóór 11.4, als
   je het overgeven eerder wilt spelen. Kies je niets: het voorstel.

## Besloten door de gebruiker (14 december 2026): de beslispunten van 10.2

"Akkoord": beide voorstellen.
1. Sluit het pincet met de naald tussen de punten terwijl ook een wondrand binnen bereik is, dan pakt het de naald; de
   melding zegt dat de rand niet is gepakt.
2. Volgorde van bouwen: 11.3, dan 11.4, dan 10.2, elk vanaf de vorige; 10.3 daarna.

## Kleine keuzes, door de bouwer gemaakt (10.2, 11 december)

De kleine keuzes 20–27 van 29 november gelden nog. Erbij:

| Keuze | Reden |
| --- | --- |
| Alleen T1; in MA pakt het pincet de naald nog niet, en het paneel zegt dat | MA heeft zijn eigen klepmodel zonder maas |
| Het weefsel in de dubbele greep is de stijfheid van de maas bij de gaten, niet `or.lateral_k_n_mm` | Sinds 11.1 komt de belasting van een gat uit de maas; één boekhouding |
| Pakken op het moment binnen de stap waarop de opening de naalddikte haalt | Vaste stap (ronde 11, les 37); anders hangt pakken van de beeldsnelheid af |
| Eén pincet houdt één ding: naald of rand | Twee grepen tegelijk is geen handeling die een pincet kan |
| Houdkracht op de naald los van die op de rand (2 N tegen 1 N) | Staal tegen weefsel; beide modelgrens zonder bron, beide gelabeld |
| De nieuwe maten in `setup.forceps`, formaat 6 | Zoals de maten van 10.1; geen nieuwe soort invoer, dus geen nieuw formaat |
| Nieuwe modelnaam `ok-10.2` | Sluiten om de naald pakt nu: dezelfde invoer geeft een andere uitkomst (les 27) |
| Geen inzet van de fysica-ontwerper bij de criteria | De dubbele greep is drie lineaire veren met de bestaande uitlezing van de maas; blijkt hij bij het bouwen instabiel, dan mag het (CLAUDE.md, Modelkeuze) |
| Reviewtype R2 | OK-fysica (dubbele greep, glippen) binnen het bestaande stapmodel; geen nieuw fysisch model |
| De meting staat in `scripts/dev/r10_2/` | Naspeelbaar, zoals de metingen van ronde 11 |

## Bij het bouwen van 10.2 (17 december 2026)

Gebouwd op `ronde-10-2-opvangen`, vanaf `main` `7746f3e`. Verslag: `docs/verslag-ronde-10.md`, deel 10.2. Aannames
A346–A351, vragen V281 en V282.

Kleine keuzes en afwijkingen van de criteria, met reden; elk is terug te draaien:

1. **De lijst van L16** (les 17): elke veranderde regel in de oude OK-testbestanden draagt `L16 V<n>` (V1 modelnaam, V2 het
   nieuwe testbestand bekend, V3 de hashes in N5, P7 en Q7, V4 de nieuwe debriefregels en exportgetallen buiten de
   vergelijkingen, V5 sluiten om de naald pakt). De test "L16 lijst" bewaakt de rest tegen de basis.
2. **Pakken op de kaken wordt altijd geweigerd** (A348), ook als er naast de kaken genoeg vrij is: de punten zouden op
   het staal sluiten.
3. **De aanwijzing is ook een kleur**: het pincet kleurt groen als sluiten nu zou pakken (kleine keuze 20), naast de regel
   in het paneel.
4. **L13 "bitgelijk"**: het moment van de eerste gebeurtenis is gelijk binnen 1e-9 s (gemeten 1e-15), de tekst exact; zie
   "Wat nog niet klopt" in het verslag. **L14**: de doorgetrokken lengte bij glippen is gelijk binnen 0,05 mm.
5. **L14 in het weefsel** is getoetst als mechanisme met een houdkracht van 0,05 N (buiten het bereik): met de
   registerwaarden komt de weerstand bij het uitdraaien niet boven de houdkracht.
6. **`restoreBefore`** (L16) is getoetst vóór steek 1: daar houdt de naaldvoerder de naald en is niets geteld, terwijl de
   poging eindigt met de naald in beide instrumenten.

---

# Subdoel 10.3 — Tegendruk

**Voorlopig.** Deze criteria worden na het speelmoment van 10.1 opnieuw bekeken en dan pas voorgelegd.

Het pincet drukt op het weefsel bij de uitsteek, zodat de punt er eerder en loodrechter doorheen komt. Op het weefsel
van nu (hoogteveld); vastpakken en everteren van de rand volgen in ronde 11.

## Eerst zelf gekeken

- **De deuk is alleen tekening.** De weergave deukt het kussen in onder de kaken en straks onder het pincet, maar de
  fysica rekent met een vlak oppervlak op hoogte 0. De naald merkt niets van een deuk ernaast.
- **De uitsteek nu.** Komt de punt van onderen bij het oppervlak, dan tilt hij het op tot de kracht de uitsteekkracht
  bij die hoek haalt (0,8 × prikkracht / sin hoek). Vlakker dan 25° glijdt hij weg. Met de standaardnaald en een hap
  van 2 mm: hoek 59°, 0,28 N, 0,30 mm optillen.
- **De hoek doet ertoe.** De prikkracht groeit met 1/sin van de hoek tussen punt en oppervlak. Wie het oppervlak ter
  plaatse kantelt, verandert dus de kracht.

## Ontwerp in het kort

- **Eén oppervlak.** De fysica krijgt een functie voor het oppervlak zoals het pincet het indrukt: de hoogte en de
  helling op elke plek, uit de diepte van de pincetpunten en de bestaande breedte van een deuk (`or.tent_sigma_mm`).
  De weergave tekent met dezelfde functie. Wat je ziet, is wat de naald voelt.
- **De naald ziet dat oppervlak.** Bij de insteek en bij de uitsteek telt de plaatselijke hoogte (wanneer de punt het
  oppervlak raakt en hoeveel hij het indrukt of optilt) en de plaatselijke helling (de hoek, en daarmee de kracht en
  het wegglijden). Er komt geen nieuw getal bij voor het effect zelf.
- **Alleen het pincet telt mee.** De deuken van de kaken en van het naaldlijf blijven tekening tot ronde 11.
- **Te hard.** Boven een drukgrens (nieuw, placeholder, voorstel 1,5 N) is het één fout per keer. Het weefsel
  verbleekt al vanaf de bestaande verbleekgrens (1 N).

**Rekenvoorbeeld** (uit de formules, met de standaardnaald; de deuk heeft de breedte uit het register):

| Hap | Pincet | Hoek bij de uitsteek | Uitsteekkracht | De punt komt door op |
| --- | --- | --- | --- | --- |
| 2 mm | geen | 59° | 0,28 N | 0,30 mm boven het vlak |
| 2 mm | 0,5 mm diep (0,5 N), 1,5 mm voorbij de uitsteek | 70° | 0,26 N | 0,03 mm onder het vlak |
| 2 mm | 1 mm diep (1,3 N), 1,5 mm voorbij de uitsteek | 81° | 0,24 N | 0,35 mm onder het vlak |
| 2 mm | 1 mm diep, 1,5 mm vóór de uitsteek (wondkant) | 37° | 0,40 N | 0,21 mm onder het vlak |
| 2 mm | 1 mm diep, 4,5 mm voorbij de uitsteek | 60° | 0,28 N | 0,28 mm boven het vlak |
| 1 mm | geen | 41° | 0,37 N | 0,37 mm boven het vlak |
| 1 mm | 1 mm diep, 1,5 mm voorbij de uitsteek | 63° | 0,27 N | 0,32 mm onder het vlak |
| 1 mm | 1 mm diep, 1,5 mm vóór de uitsteek | 19° | glijdt weg | |

Tegendruk op de goede plek scheelt hier 13 tot 27 % in kracht en 0,65 mm in optillen; op de verkeerde plek kost het
kracht of glijdt de punt weg; op 4,5 mm afstand doet het niets meer.

## Acceptatiecriteria 10.3

Unit: `apps/web/src/ok/ronde10-3.test.ts`. End-to-end: `e2e/run.mjs`.

| | Acceptatiecriterium | Test |
| --- | --- | --- |
| L18 | **Eén oppervlak.** De fysica heeft één functie voor de hoogte en de helling van het oppervlak onder de druk van het pincet, en de weergave tekent ermee. Raakt het pincet het weefsel niet, dan is het oppervlak overal vlak en is alles bitgelijk aan de stand na 10.2 | Unit: de hoogte onder een punt is min de indrukking; de helling is de afgeleide van de hoogte (numeriek nagerekend op twintig plekken); twee punten tellen op; zonder contact hoogte en helling 0. Dezelfde steek met het pincet erboven en zonder pincet: bitgelijk. De weergave en de fysica geven op een rooster van punten dezelfde hoogte |
| L19 | **Tegendruk bij de uitsteek.** De punt begint het oppervlak op te tillen waar het oppervlak nu ligt, en komt erdoor als de kracht de uitsteekkracht bij de plaatselijke hoek haalt. Druk voorbij de uitsteek geeft minder optillen en minder kracht; hoe dieper, hoe meer; hoe verder weg, hoe minder. Druk vóór de uitsteek, aan de wondkant, maakt de hoek vlakker en de kracht groter. Een uitsteek die zonder tegendruk wegglijdt, grijpt met tegendruk op de goede plek; een die zonder tegendruk grijpt, kan met druk op de verkeerde plek wegglijden | Unit: de acht rijen van het rekenvoorbeeld door de simulatie gespeeld: hoek, kracht en hoogte van doorkomen gelijk aan de formule binnen 1e-6. Monotoon in de diepte (0, 0,25, 0,5, 0,75, 1 mm) en in de afstand (1 tot 5 mm); verder dan drie keer de deukbreedte is het verschil kleiner dan 0,001 N en 0,001 mm. De hap van 1 mm met druk vóór de uitsteek glijdt weg; een vlakke hap die zonder pincet wegglijdt, komt met tegendruk door. Bij 10, 60 en 120 stappen per seconde dezelfde uitsteek binnen 0,05 mm en 1 % |
| L20 | **Dezelfde regel bij de insteek.** Ook daar tellen de plaatselijke hoogte en hoek. Druk achter de insteek maakt de insteek loodrechter, druk ervoor vlakker. Gespiegeld geeft gespiegelde getallen | Unit: de insteek van de standaardhap met het pincet 1 mm diep op 1,5 mm achter en vóór de insteek: indrukking en prikkracht volgens de formule; de gespiegelde opstelling bij de uitsteek geeft dezelfde verandering van hoek |
| L21 | **Tegendruk en opvangen in één beweging.** Staat het open pincet met een punt aan elke kant van de uitsteek, dan komt de naaldpunt ertussen omhoog en pakt sluiten hem (L10). Komt de naaldpunt onder een pincetpunt uit, dan is dat één fout per keer (de punt tegen het staal), met een melding; de naald komt er wel door | Unit: open pincet over de uitsteek, 0,8 mm diep: de punt komt tussen de punten door en C pakt hem; met een pincetpunt recht op de uitsteek: één fout. E2E met echte toetsen: pincet open over de uitsteek, naald doordraaien, C, G, wiel, steek klaar; een schermafdruk |
| L22 | **Te hard.** Boven de drukgrens telt het als fout, één per keer, met de kracht en de grens in de melding. Het paneel toont de druk met een balk tot de grens en het streepje van de verbleekgrens. De zin uit 10.1 dat de grens in 10.3 komt, is weg | Unit: net onder de grens geen fout, net erboven één; drie keer te hard is drie fouten; de grootste druk per beeld bijgehouden (L5). E2E: de balk en de melding |
| L23 | **Meetbaar in de debrief.** Per steek: tegendruk bij de uitsteek ja of nee, waar (mm voorbij of vóór de uitsteek) en hoe hard (N); het optillen en de uitsteekkracht mét tegendruk; en dezelfde steek zonder tegendruk, nagespeeld met het pincet van het weefsel af. Dat laatste heet een modelberekening met placeholders (zoals J5) | Unit: een steek met en een zonder tegendruk: de regels en hun waarden; de vergelijking zonder tegendruk is gelijk aan dezelfde naaldinvoer zonder pincet; de tekst noemt modelberekening en placeholder |
| L24 | **Proef, naspelen en wat gelijk blijft.** Het protocol van het oefenkussen krijgt een deel over tegendruk: met de weegschaal onder het kussen de druk van het pincet, en het optillen bij de uitsteek met en zonder; de voorspelling komt uit dezelfde code en staat in de app bij "Vergelijken met een oefenkussen". Naspelen blijft exact en het formaat blijft 6. De tests van eerdere subdoelen slagen ongewijzigd, behalve het deel van L2 waarin het pincet op het weefsel drukt | Unit: `padPredictions` geeft de tabel met tegendruk en die is gelijk aan wat de simulatie doet; `replayAttempt` en de export na een steek met tegendruk. `docs/kalibratie/R7-oefenkussen.md`, nieuw deel. `pnpm test`, `node e2e/run.mjs` |

10.3 is af als L18–L24 slagen en de vijf commando's groen zijn, met een volledige blinde review (`Review R10.3`).
Daarna volgt het speelmoment van de ronde: een steek met twee handen voelt als hoe je het in het echt doet.

## Vooraf door experts vast te leggen

- Waar je het pincet zet bij de uitsteek: voorbij de uitsteek, eroverheen met een punt aan elke kant, of anders; en of
  je bij de insteek ook steunt (beslispunt 19).
- Vanaf welke druk het pincet het weefsel beschadigt, en waaraan je dat ziet.
- Of de richting klopt: komt de naald er bij jou met tegendruk merkbaar eerder en makkelijker door?

---

# Beslispunten

## Open

Geen. De beslispunten van 10.2 zijn op 14 december besloten; de criteria van 10.3 komen na 10.2 opnieuw langs.

## Besloten door jou op 29 november 2026

| | Punt | Besluit |
| --- | --- | --- |
| 17 | 10.0 bouwen | Ja; gebouwd op de branch `ronde-10-0-herstel` |
| 14 | De versie van het model in de export | Akkoord: het veld `model`; de formaatnummers blijven 4 en 5, en 6 met pincet |
| 16 | ESLint op de OK-logica | `eslint.config.js` blijft ongewijzigd |
| 18 | Dubbele greep: houdkracht van het pincet | Het voorstel (2 N) als placeholder; meldingen en debrief zeggen dat het een modelgrens zonder bron is |
| 19 | Tegendruk: waar, en wat te hard is | Het voorstel (de richting uit het model; te hard boven 1,5 N) als placeholder; meldingen en debrief zeggen dat het een modelgrens zonder bron is |

Voor 10.2 en 10.3 betekent 18 en 19: elke melding en elke debriefregel die de houdkracht of de drukgrens noemt, zegt
erbij dat het een modelgrens zonder bron is. Dat komt als eis in L13, L14, L16 en L22 als die criteria definitief worden.

## Kleine keuzes, door de bouwer gemaakt

Je hoeft hier niets mee; zeg het als je er een anders wilt.

| | Keuze | Reden |
| --- | --- | --- |
| 10 | 10.0: de kaken stuiten op de bestaande grens van 0,5 mm; geen kneuzing als schade | Zonder haptiek is stilstaan de eerlijke terugmelding; het dwingt loslaten en overpakken af; geen nieuw getal |
| 11 | 10.0: maxima per bron; "grootste belasting van het weefsel" houdt haar betekenis en krijgt een naam die dat zegt | De tests van ronde 7 blijven gelijk; paneel en debrief kunnen elkaar niet meer tegenspreken |
| 12 | 10.0: een gat wordt hergebruikt als de naald de opening overlapt | Meetkunde, geen aanname zonder bron |
| 13 | 10.0: alleen de doorhaalfase krijgt deelstappen; maat 5 % en 0,5 mm; de andere fasen worden gemeten | Klein en gericht op waar twee soorten schade concurreren; de vaste tijdstap voor alles hoort bij ronde 11 |
| 15 | 10.0: de drie kleine reviewpunten gaan mee als M7 | Zelfde debrief en zelfde bestanden, binnen mijn spoor |
| 16 | ESLint blijft zoals het is; de rest van de review volgt de tabel bij 10.0 | `eslint.config.js` is gedeeld; ik kom er alleen op terug als jij erom vraagt |
| 20 | 10.2: het beeld wijst aan of sluiten zou pakken; het pincet klikt nergens vast | Eén camera geeft geen diepte, dus een aanwijzing is nodig; de reviewer wil niet dat de software de handeling overneemt |
| 21 | 10.2: houdt het pincet de naald, dan voert het wiel hem langs zijn boog | Anders is uitdraaien met een muis niet te doen; hoe de hand het echt doet, hoort bij 10.4 |
| 22 | 10.2: vallen kan alleen via het pincet; G in de lucht zonder pincet blijft geweigerd | Gelijk aan ronde 9; een verkeerde toets is geen techniekfout |
| 23 | 10.2: een gevallen naald komt terug in de naaldvoerder op dezelfde plek, als één fout | Geen sprong in beeld, de draad blijft kloppen |
| 24 | 10.2: is de steek klaar met de naald in het pincet, dan laadt de simulatie en meldt de debrief dat | De oefening loopt door; wat de simulatie overnam, blijft zichtbaar |
| 25 | 10.2: pakken op de punt wordt geweigerd met een melding, zonder fout | Zoals bij de naaldvoerder; waar het precies mag, is vraag V98 |
| 26 | 10.2: alleen een verschil in plaats telt bij de dubbele greep, niet in draaiing | Een pincet brengt weinig draaimoment over op een ronde naald; staat als aanname in de app |
| 27 | 10.2 en 10.3: geen nieuwe soorten invoer; het formaat blijft 6 | Pakken en drukken volgen uit de stand van het pincet, die 10.1 al vastlegt |
| 28 | 10.3: de naald ziet het oppervlak zoals het pincet het indrukt (hoogte en helling) | Eén regel geeft beide effecten uit het tijdpad, zonder nieuwe factor zonder bron |
| 29 | 10.3: alleen de deuken van het pincet tellen in de fysica; die van de kaken en het naaldlijf blijven tekening | De tests van rondes 7–9 en 10.0 blijven gelijk; ronde 11 vervangt het hoogteveld |
| 30 | 10.3: de naaldpunt tegen een pincetpunt is een fout, geen blokkade | Eenvoudig en zichtbaar; een punt die langs staal schuift, vraagt contact tussen instrumenten |
| 31 | 10.3: te hard drukken is een fout per keer, geen blokkade | Drukken is de functie van het pincet; het moet kunnen, met gevolg |

## Besloten door jou op 28 november 2026 (10.1)

| | Punt | Besluit |
| --- | --- | --- |
| 1 | Bediening voor twee handen | Een actieve hand met 1 en 2 en een knop; vaste toetsen G, Z/X, spatie en C |
| 2 | Openen en sluiten | C wisselt tussen open en dicht |
| 3 | Welke hand houdt wat | De naaldvoerder blijft waar hij is, het pincet komt van rechts. Voorkeurshand en spiegelen gaan naar 10.4 |
| 4 | Het pincet op het weefsel | Drukt in, met een kracht in het paneel, zonder invloed op de naald en zonder fout. De grootste druk wordt per beeld bijgehouden, niet achteraf berekend |
| 5 | Exportformaat | Akkoord met `dsim-or-poses/6` |
| 6 | Waar de maten staan | In `needles.json`, onder `pincet.*` |
| 7 | Voorlopige maten | De waarden onder "Vooraf door experts vast te leggen", placeholder |
| 8 | Forehand en backhand, hand van boven, draaibereik van de pols | Subdoel 10.4 |
| 9 | Kort speelmoment na 10.1 | Ja, vóór 10.2 |
