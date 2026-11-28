# Ronde 10 — Twee instrumenten tegelijk: het pincet

Spoor: OK. Opgesteld 28 november 2026, op `main` na ronde 9 (R2.9, commit `a7719c7`). Bijgewerkt op dezelfde dag na
jouw akkoord en na de review van R2.9 (issue #4, `Review R2.9`).

**Stand:** nog niets gebouwd.
- **Subdoel 10.0 (herstel, nieuw):** de vier kruisproeven uit de review zijn nagespeeld en staan hieronder als
  criteria M1–M6 met tests die nu falen. De aanpak en de beslispunten 10–16 wachten op akkoord.
- **Subdoel 10.1 (pincet):** criteria L1–L9 zijn akkoord, met jouw afwijkingen verwerkt. Bouwen begint na 10.0.
- **Subdoelen 10.2, 10.3 en 10.4:** krijgen hun criteria in dit bestand als het subdoel ervoor groen en gereviewd is.

**Wat er sinds de eerste versie veranderde**
- Nieuw: subdoel 10.0, en subdoel 10.4 in het overzicht.
- Beslispunten 1–9 zijn besloten; de uitkomst staat in een tabel onderaan.
- L1: het pincet komt van rechts; de naaldvoerder blijft waar hij is. De voorkeurshand en het spiegelen gaan naar 10.4.
- L5 en L8: de grootste druk van het pincet wordt per beeld bijgehouden.
- L7 en L9: de referenties worden pas na 10.0 vastgelegd.

## Doel en subdoelen

Ronde 10: met naaldvoerder en pincet tegelijk werken (`docs/rondeplan.md`).

| Subdoel | Inhoud | Klaar als |
| --- | --- | --- |
| 10.0 | Herstel na de review van R2.9: kaakcontact, bereikbaarheid van de naald, herkenning van gaten, volgorde van schade | De vier kruisproeven slagen als test en blijven als regressietest staan |
| 10.1 | Een tweede hand op de desktop: het pincet bewegen, openen en sluiten naast de naaldvoerder | Beide instrumenten onafhankelijk te bedienen; een poging met beide speelt exact opnieuw af |
| 10.2 | De naald bij de punt opvangen met het pincet en overgeven | Zie `docs/tijdpad-R2.md` |
| 10.3 | Tegendruk met het pincet op het huidige weefsel | Zie `docs/tijdpad-R2.md` |
| 10.4 | Hand en richting: voorkeurshand en spiegelen, een naderingszijde die niet omklapt, forehand en backhand, de hand van boven (V100), het draaibereik van de pols (A164) | Criteria volgen na 10.3 |

Elk subdoel is een eigen pull request. 10.0 en 10.1 veranderen modelgedrag en krijgen een volledige blinde review.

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

Unit: `apps/web/src/ok/ronde10-herstel.test.ts`. De tests worden eerst geschreven en moeten op `main` falen met de
getallen uit "Nagespeeld"; daarna de code. Ze blijven daarna staan als regressietest.

| | Acceptatiecriterium | Test (en wat `main` nu geeft) |
| --- | --- | --- |
| M1 | **De kaken stuiten (K5).** De kaken van de naaldvoerder kunnen niet dieper in het weefsel dan de grens uit het register. Een beweging die ze dieper zou brengen, wordt gevolgd tot de grens en niet verder: naald en naaldvoerder blijven daar staan tot de hand terug beweegt of de cursist loslaat. Eén fout per keer dat de grens wordt bereikt, met de melding dat loslaten en overpakken nodig is. Dat geldt voor draaien en voor verschuiven, met de naald in of boven het weefsel. Waar de naald stopt, hangt niet af van de stapgrootte | De kruisproef K5: de kaken zijn in geen enkel beeld dieper dan de grens (nu 2,43 mm); de naald blijft in het weefsel staan en spatie geeft geen steek (nu een voltooide steek); één kaakfout. Dezelfde hap met stappen van 0,25°, 1° en 5°: dezelfde eindstand binnen 0,05°. De naaldvoerder recht omlaag duwen stopt op de grens. Met de routine voor overpakken lukt dezelfde hap zonder kaakfout (zoals nu). Naspelen geeft dezelfde poging. E2E: doordraaien met het wiel brengt de kaken niet dieper, het paneel toont nooit meer dan de grens, en terugdraaien werkt meteen |
| M2 | **Wat getoond wordt, telt mee (K8).** Elke belasting die het paneel als belasting van het weefsel toont, wordt in hetzelfde beeld bijgeschreven in het maximum van haar bron, op de plek waar ze wordt berekend: punt (indrukken), overkant (optillen), zijwaarts, draad op de weefselbrug, naaldlijf, kaken. De debrief toont die maxima per bron. Niets wordt achteraf herberekend | Voor vier vaste pogingen (de leerboeksteek, zijwaarts trekken tot een scheur, schuin doorhalen, en K5 met een ruime kaakgrens) geldt in elk beeld: de getoonde belasting is niet groter dan het bijgehouden maximum van haar bron; en na afloop is het grootste bijgehouden maximum bitgelijk aan de grootste belasting die in enig beeld is getoond (nu bij K5: 4,89 N getoond tegen 0,02 N in de debrief). De debrief noemt elke bron die boven 0 kwam |
| M3 | **Drie toestanden na het loslaten (K6).** De simulator onderscheidt: te pakken; een vrij stuk dat met deze bek en deze laadhoek niet te pakken is; en helemaal in het weefsel. De melding noemt welke, en bij de tweede hoeveel millimeter vrij is. De debrief telt ze apart: "naald in het weefsel verdwenen" alleen als er niets uitsteekt, en een eigen regel voor "niet meer te pakken". In beide gevallen haalt spatie de naald eruit en telt de hap niet | Dezelfde naald en bek in drie standen. De kruisproef K6 (1,04 mm vrij): de toestand is "niet te pakken", de melding noemt het vrije stuk, verdwenen blijft 0 (nu: "helemaal in het weefsel" en verdwenen 1). Dezelfde naald in een hap van 2,8 mm diep, zo ver gedraaid dat de hele boog onder het oppervlak ligt: "helemaal in het weefsel", verdwenen 1. Dezelfde naald na de uitsteek met genoeg vrij: te pakken. De indeling volgt in elke stand de meetkunde: verdwenen dan en alleen dan als geen punt van de naald boven het oppervlak ligt. Zonder overpakken lukt de hap van K6 niet meer (M1) |
| M4 | **Een gat is zo groot als het is (K2).** Een punt die op heel weefsel landt, moet prikken. Een bestaand gat wordt alleen hergebruikt als de naald de opening overlapt: de afstand tot het gat of de scheur is kleiner dan de helft van gatbreedte plus naalddikte. Terugtrekken langs het eigen kanaal blijft door het eigen gat gaan (ronde 7, H3). Zonder naald uit de set (de tests van rondes 7 tot en met 8b) blijft de zoekstraal van 1 mm | De kruisproef K2: op 0 mm hergebruik zonder prik (één gat); op 0,8 mm een tweede prik met eigen indrukking en kracht, twee gaten van 0,131 mm (nu één gat tot 0,99 mm). De omslag ligt bij 0,131 mm, getoetst op 0,10 en 0,16 mm. Met de omgekeerd snijdende naald ligt de omslag verder, volgens zijn bredere gat. Langs een scheur: hergebruik over de hele lengte, erbuiten niet. De tests van H3 slagen ongewijzigd |
| M5 | **Dezelfde beweging, dezelfde schade (K7).** Bij het doorhalen hangen de eerste schade en de piek niet af van de beeldsnelheid. Maat, vooraf gekozen: ten opzichte van dezelfde beweging met 1000 stappen per seconde is de eerste schade gelijk, wijken de grootste trekkracht en de grootste belasting van de weefselbrug tot die schade hooguit 5 % af, en de doorgetrokken lengte hooguit 0,5 mm; bij 10, 30, 60 en 120 stappen per seconde en bij een onregelmatige reeks. Gaan beide grenzen binnen één beeld over, dan telt de schade die langs de beweging het eerst haar grens bereikt | De kruisproef K7 bij vijf tijdstappen: overal dezelfde eerste schade (nu draadbreuk bij 10 en 30, doorsnijden bij 60 en 120) en pieken binnen 5 % (nu 6,44 tot 4,07 N). Twee opgezette gevallen waarin beide grenzen binnen één stap van 0,1 s worden gepasseerd: één waarin de weefselbrug eerst is, één waarin de draad eerst is; de uitkomst volgt de volgorde, bij elke tijdstap. De proef meet ook de andere fasen (prikken, zijwaarts scheuren, kaken) bij dezelfde tijdstappen; die getallen komen in het verslag |
| M6 | **Regressie en eerlijkheid.** De vier kruisproeven staan als tests in de repo, met een proef die de getallen afdrukt. De tests van eerdere rondes slagen ongewijzigd, behalve die waarvan het gedrag met reden verandert; elke wijziging staat in de pull request. Naspelen blijft exact. Het verslag zegt wat er voor oude exports verandert | `pnpm test`, `node e2e/run.mjs`; `scripts/dev/ok_r10_0_kruisproeven.ts`. Verwachte wijzigingen in oude tests: de test van ronde 9 voor de verdwenen naald (wordt "niet te pakken", zie "Nagespeeld"); mogelijk getallen in de draadtests van rondes 7 en 9. Verder geen |

10.0 is af als M1–M6 slagen en `pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm build` en `node e2e/run.mjs` groen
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

Mijn voorstel waar elk punt heen gaat; zie beslispunten 15 en 16.

| Punt uit de review | Voorstel |
| --- | --- |
| §3: de debrief toont alleen de unieke laadstanden van voltooide steken, niet het laden bij elke insteek | 10.0, als het mag (beslispunt 15) |
| §3: beoordelingsregels in de code (`TIP_ZONE_DEG`, `TOWARD_WOUND`, het debriefdoel "midden, 90°") | Naar het register, in 10.0 als het mag (beslispunt 15) |
| §2: de melding bij terugveren schrijft het aan het laden toe, terwijl een zijwaartse verplaatsing het ook geeft | De tekst aanpassen, in 10.0 als het mag (beslispunt 15) |
| §3: ESLint bewaakt de OK-logica niet | Eigen pull request; `eslint.config.js` is gedeeld en vraagt jouw akkoord (beslispunt 16) |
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

# Beslispunten

## Open, voor 10.0

10. **De kaken: stuiten of schade.**
    De reviewer laat twee uitwegen: de voortzetting begrenzen, of schade expliciet modelleren.
    Voorstel: stuiten (M1), op de grens die er al is (0,5 mm, `naaldvoerder.contact_mm`). Zonder haptiek is stilstaan
    de enige eerlijke terugmelding, en het dwingt de techniek af die je wilt leren: loslaten en overpakken.
    Alternatief: de kaken gaan door en laten een kneuzing achter die de steek ongeldig maakt; dat vraagt een nieuw getal
    voor de kneusgrens.
    Zonder keuze: het voorstel.

11. **Het maximum in de debrief.**
    Voorstel: maxima per bron (M2). "Grootste belasting van het weefsel" houdt haar betekenis (zijwaarts en draad) en
    krijgt een naam die dat zegt; de tests van ronde 7 blijven dan gelijk.
    Alternatief: één maximum over alles wat het paneel toont. Dan verandert de waarde bij elke steek (de prikkracht
    telt mee) en wijzigen de tests van ronde 7 die bij een goede steek een belasting van bijna 0 eisen.
    Zonder keuze: het voorstel.

12. **Wanneer een gat wordt hergebruikt.**
    Voorstel: de overlapregel van M4 (halve gatbreedte plus halve naalddikte), zonder nieuw getal.
    Alternatief: een vangfactor in het register (gatbreedte maal een factor), voor het geval weefsel een punt naar een
    gat toe leidt; dat is een aanname zonder bron.
    Zonder keuze: het voorstel.

13. **Hoe ver de tijdstap wordt aangepakt, en met welke maat.**
    Voorstel: alleen de doorhaalfase (M5), met de maat 5 % en 0,5 mm, getoetst van 10 tot 120 stappen per seconde. De
    andere fasen worden gemeten en gemeld. Een vaste fysicatijdstap voor alles komt in ronde 11, waar het vervormbare
    weefsel hem toch vraagt.
    Alternatief: nu al een vaste tijdstap voor de hele OK-fysica; groter, en het raakt elke test van rondes 7–9.
    Zonder keuze: het voorstel.

14. **De versie van het model in de export.**
    Na 10.0 kan een export van R2.9 anders naspelen waar hij een van de vier mechanismen raakt, en de app kan dat nu
    niet zien.
    Voorstel: de export krijgt een veld `model` met de versie van de OK-fysica. De formaatnummers blijven: 4 en 5 met
    één veld erbij, 6 voor een poging met pincet. Een export zonder dat veld speelt nog af, met de melding dat hij met
    een ouder model is gemaakt en de uitkomst kan verschillen. Dit is een wijziging van het exportformaat en vraagt
    jouw akkoord.
    Zonder keuze: geen veld. Het verslag zegt dan dat oude exports anders kunnen naspelen; de app meldt het niet.

15. **Drie kleine punten uit de review erbij in 10.0.**
    (a) De debrief toont het laden bij elke insteek, ook van afgebroken happen. (b) De drie beoordelingsregels uit de
    code gaan naar het register van mijn spoor, met dezelfde waarden, als placeholder. (c) De melding bij terugveren
    zegt wat er gebeurde zonder het aan het laden toe te schrijven.
    Voorstel: alle drie, als M7. Ze zitten in dezelfde debrief en dezelfde bestanden.
    Zonder keuze: niet in 10.0; ze blijven in de werkstand staan tot na 10.3.

16. **De rest van de review.**
    Voorstel: zoals in de tabel "Wat de review verder noemt". Eén punt vraagt jouw akkoord omdat het buiten mijn spoor
    ligt: ESLint ook de OK-logica laten bewaken (`eslint.config.js`), in een eigen pull request.
    Zonder keuze: de tabel geldt; ESLint blijft zoals het is.

## Besloten op 28 november 2026 (10.1)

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
