# Ronde 10 — Twee instrumenten tegelijk: het pincet

Spoor: OK. Opgesteld 28 november 2026, op `main` na ronde 9 (R2.9, commit `a7719c7`).

**Stand:** de acceptatiecriteria van **subdoel 10.1** staan hieronder en wachten op akkoord. Er is nog niets gebouwd.
De subdoelen 10.2 (naald opvangen en overgeven) en 10.3 (tegendruk) krijgen hun criteria in dit bestand zodra 10.1
groen en gereviewd is (`docs/tijdpad-R2.md`). De werkstand `docs/sporen/ok.md` is in deze sessie niet bijgewerkt (de
opdracht was: alleen dit bestand); dat gebeurt bij het akkoord op de criteria.

## Doel

Ronde 10: met naaldvoerder en pincet tegelijk werken (`docs/rondeplan.md`).

Subdoel 10.1: **een tweede hand op de desktop.** Het pincet bewegen, openen en sluiten naast de naaldvoerder. Klaar
als beide instrumenten onafhankelijk te bedienen zijn en een poging met beide exact opnieuw afspeelt.

10.1 is het eerste subdoel omdat het het onzekerste stuk is: twee handen met één muis en één toetsenbord, en een
invoerformaat dat twee instrumenten per beeld vastlegt. Alles van 10.2 en 10.3 bouwt daarop.

## Wat 10.1 wel en niet is

| Wel in 10.1 | Niet in 10.1 |
| --- | --- |
| Het pincet als tweede instrument met een eigen stand: plek, richting, draaiing om zijn as, opening | De naald pakken, opvangen of overgeven (10.2) |
| Bediening voor twee handen op de desktop | Tegendruk die de indrukking en de prikkracht verandert (10.3) |
| Openen en sluiten, zichtbaar en in de tijd | Weefsel vastpakken, eversie (ronde 11) |
| De punten van het pincet kunnen niet door het weefsel: ze drukken het in, zichtbaar en met een kracht | Hoe hard drukken te hard is, en fouten daarvoor (10.3) |
| Beide instrumenten in de invoer, het naspelen en de export | Instrumenten die tegen elkaar botsen; de benen van het pincet als contact |
| Zeggen wat het pincet in deze stap nog niet doet | Forehand en backhand, de hand van boven (V100), het draaibereik van de pols (A164): zie beslispunt 8 |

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
  "forehand en backhand" uit het doel van de ronde en zit in geen van de subdoelen 10.1–10.3 (beslispunt 8).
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
  punten. De maten komen uit het register.
- **De fysica krijgt per beeld beide instrumenten.** De stand van het pincet staat in dezelfde invoerregel als die van
  de naald. Pakken (10.2) en drukken (10.3) volgen later uit die stand; er komen naar verwachting geen nieuwe soorten
  invoer bij.
- **Bediening** (beslispunt 1): een actieve hand. Toets 1 kiest de naaldvoerder, 2 het pincet; er staat ook een knop
  in het paneel. Slepen, W/S of Shift+wiel, wiel of Q/E, A/D en R/F gaan naar de actieve hand. Vaste toetsen werken
  altijd, welke hand ook actief is: G, Z/X en spatie voor de naaldvoerder, C voor het pincet (open of dicht). De hand
  die niet actief is, blijft staan en blijft doen wat hij deed. Tab wordt niet gebruikt: die hoort bij de
  toetsenbordnavigatie van de pagina.
- **Openen en sluiten** (beslispunt 2): C wisselt tussen open en dicht. De opening loopt met een vaste snelheid; een
  tweede C onderweg keert om.
- **Op het weefsel** (beslispunt 4): waar een punt het oppervlak bereikt, drukt hij het in, met de kracht van het
  kussen (k1·δ + k2·δ², dezelfde formule als voor de kaken van de naaldvoerder). Die kracht staat apart in het paneel
  en telt in 10.1 niet mee in de belasting door de naald.

## Acceptatiecriteria 10.1

Unit: `apps/web/src/ok/ronde10.test.ts`. End-to-end: `e2e/run.mjs`, op de build, door de echte beeldlus. De criteria
heten L1–L9; 10.2 en 10.3 nummeren door.

| | Acceptatiecriterium | Test |
| --- | --- | --- |
| L1 | **Het pincet bestaat.** Een tweede instrument met een eigen stand: werkpunt, richting, draaiing om zijn as en opening. De twee punten volgen uit die stand: bij opening 0 liggen ze tegen elkaar, bij opening d liggen ze d mm uit elkaar, loodrecht op het pincet. Alle maten (puntbreedte, puntdikte, grootste opening, lengte) staan in het register als placeholder. In beeld op ware maat met twee benen; de opening in beeld is de opening in het model. Het pincet staat in T0, T1 en de annulus, aan de kant tegenover de naaldvoerder; in de beginstand kruisen de instrumenten elkaar niet | Unit: de punten uit de stand bij vijf standen en drie openingen (afstand = opening binnen 1e-9 mm; het werkpunt is het midden); elke maat komt uit het register met `validation_status` placeholder; `drawSizes` geeft de maten van het pincet. E2E: het pincet is zichtbaar in de drie taken; de twee punten op het scherm (via `project`) liggen bij open verder uit elkaar dan bij dicht, in de verhouding van het model |
| L2 | **Onafhankelijk.** Invoer voor het pincet verandert niets aan naald en naaldvoerder, en andersom. In 10.1 geldt dat ook als het pincet het weefsel indrukt of zich om de naald sluit. Beide mogen in hetzelfde beeld veranderen. Elke combinatie is te bereiken: pincet open of dicht, vrij of op het weefsel, in elke fase van de steek en ook als de naald is losgelaten. Een nieuwe naald na een steek verplaatst het pincet niet | Unit: dezelfde naaldinvoer (een hele steek met twee keer overpakken) twee keer afgespeeld, één keer met een stilstaand en één keer met een bewegend, drukkend en sluitend pincet: steken, gaten, krachten per beeld, gebeurtenissen van de naald en naaldmaten zijn gelijk als JSON. Omgekeerd: dezelfde pincetinvoer bij twee verschillende steken geeft dezelfde standen en krachten van het pincet. Per fase (vrij, indrukken, in, uittenten, uitdraaien, doorhalen, losgelaten): pincet verplaatsen, sluiten en openen lukt, en fase, stand en greep van de naald blijven gelijk |
| L3 | **Twee handen op de desktop.** Er is een actieve hand, te kiezen met 1 en 2 en met een knop; het paneel en het beeld tonen welke. Slepen, W/S of Shift+wiel, wiel of Q/E, A/D en R/F gaan naar de actieve hand; G, Z/X en spatie altijd naar de naaldvoerder, C altijd naar het pincet. Wisselen verplaatst niets, ook niet bij de eerste sleep erna. De niet-actieve hand houdt zijn stand: dicht blijft dicht, drukken blijft drukken. Tijdens het slepen van de ene hand werken de vaste toetsen van de andere. Bij de start is de naaldvoerder actief: wie het pincet niet aanraakt, merkt geen verschil met ronde 9 | E2E met echte muis- en toetsgebeurtenissen: de naald slepen; 2; slepen verplaatst het werkpunt van het pincet over de verwachte afstand (binnen 0,2 mm) en de naald blijft bitgelijk; Shift+wiel laat het pincet zakken; C sluit; 1; het wiel draait de pols en het pincet blijft bitgelijk en dicht; C tijdens een sleep van de naald opent het pincet; G tijdens een sleep van het pincet laat de naald los. Stand van beide vóór en na elke wissel gelijk. Het paneel noemt de actieve hand; de toetsenlijst noemt beide handen. Alle OK-controles van rondes 7–9 slagen ongewijzigd |
| L4 | **Openen en sluiten.** De opening loopt met een vaste snelheid van open naar dicht en terug, zonder sprong; C onderweg keert om. De opening van elk beeld ligt vast in de invoer. Sluiten pakt in 10.1 niets: sluit het pincet zich om de naald of op het weefsel, dan gebeurt er niets, en de app zegt dat één keer per keer dat het gebeurt | Unit: de opening is per beeld monotoon tot het doel, de duur is opening gedeeld door snelheid (binnen één beeld), ook bij wisselende beeldduur; omkeren halverwege; dicht om de naald geeft één melding dat pakken in 10.2 komt en verandert de naald niet. E2E: de melding staat in het paneel |
| L5 | **Niet door het weefsel.** Waar een punt het oppervlak bereikt, deukt het weefsel in: één deuk bij een gesloten pincet, twee bij een open pincet. De kracht is die van het kussen bij die indrukking en staat in newton in het paneel, in een eigen regel, als modelwaarde. Boven de verbleekgrens verbleekt het weefsel zoals bij andere belasting. De punten liggen in beeld nooit onder het oppervlak. Er wordt in 10.1 geen fout geteld; de app zegt dat de grens voor te hard drukken in 10.3 komt | Unit: de kracht is gelijk aan `indentForce` bij de diepte van de diepste punt, voor vier dieptes; het aantal deuken en hun plek bij open en dicht; boven het weefsel geen deuk en geen kracht; de foutentelling verandert niet. E2E: de regel in het paneel loopt op als het pincet zakt en is 0 erboven; een schermafdruk met twee deuken |
| L6 | **Exact naspelen met twee instrumenten.** De invoer legt per beeld beide instrumenten vast, met de beeldduur. Naspelen geeft dezelfde poging: steken, gaten, gebeurtenissen, maten, en per beeld de stand, de opening en de kracht van het pincet. Dat geldt ook na opslaan en inlezen van de export, en bij wisselende beeldduur. Opnieuw vanaf steek k zet ook het pincet terug waar het toen was. Een wat als (annulus) verandert de invoer van het pincet niet | Unit: een poging met drie steken waarin het pincet beweegt, sluit, drukt en loslaat terwijl de naald steekt en overpakt, met beeldduren tussen 4 en 50 ms: `replayAttempt` en `fromExport(JSON.parse(JSON.stringify(export)))` geven dezelfde JSON voor alles hierboven; `restoreBefore(a, 1)` geeft het pincet van dat moment; `whatIfStitch` laat de pincetinvoer gelijk. E2E: na de bediening van L3 geeft `replaySame()` waar, met het pincet in de vergelijking |
| L7 | **Formaat.** Een poging met een pincet exporteert als `dsim-or-poses/6`: formaat 5 plus de maten van het pincet als getallen en de stand van het pincet in de invoer en de poses. Een poging zonder pincet exporteert bytegelijk aan nu (formaat 4 of 5). `fromExport` leest 4, 5 en 6 (afhankelijk van beslispunt 5) | Unit: het formaat en de velden van een export met en zonder pincet; twee referentie-exports die vóór het bouwen op `main` zijn gemaakt (formaat 4 en 5, de leerboeksteek en een annulushap met overpakken) spelen na tot dezelfde steken, gaten, gebeurtenissen en maten |
| L8 | **Eerlijk labelen en debrief.** Het paneel "Pincet" zegt wat het pincet in deze stap doet (bewegen, openen en sluiten, het weefsel indrukken) en wat nog niet: de naald pakken (10.2), de prikkracht veranderen (10.3), weefsel vastpakken (ronde 11); en dat instrumenten elkaar nog niet raken. De zin dat de taken voor VR bedoeld zijn, is vervangen door wat nu geldt. De debrief krijgt, alleen bij een poging met pincet, drie regels ter informatie: weglengte van de pincetpunt, keren gesloten, grootste druk van het pincet op het weefsel (modelwaarde). Ze tellen niet mee in de fouten; de bestaande maten houden hun vorm, volgorde en waarde. Trainingssimulatie en placeholder blijven op het scherm staan | Unit: de drie nieuwe maten met hun waarden na een bekende beweging; zonder pincet zijn de maten gelijk aan ronde 9 (dezelfde id's in dezelfde volgorde); de foutentelling is met en zonder pincetbeweging gelijk. E2E: de teksten van het paneel, de vervangen zin, de drie regels in het resultaat |
| L9 | **Niets van eerdere rondes verandert, en het blijft vlot.** De testbestanden van rondes 7, 8, 8b en 9 slagen zonder wijziging. De beeldsnelheid tijdens een steek met het pincet in beeld is op dezelfde machine niet lager dan 90 % van R2.9 (headless softwarerendering gaf in ronde 9 gemiddeld 10 beelden per seconde, minimaal 7) | `pnpm test` zonder wijziging in `sim.test.ts`, `ronde7.test.ts`, `annulus.test.ts`, `ronde8b.test.ts`, `ronde9.test.ts`; `node e2e/run.mjs`. De beeldsnelheid op `main` en op de branch in dezelfde run gemeten en in het verslag gezet; geen harde grens in de CI, omdat die machine wisselt |

10.1 is af als L1–L9 slagen en `pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm build` en `node e2e/run.mjs` groen
zijn. De pull request krijgt een volledige blinde review (issue `Review R10.1`): 10.1 verandert modelgedrag en een
formaat.

## Vooraf door experts vast te leggen

Tot die er zijn: aannames van de bouwer, allemaal placeholder, met een bereik in het register. Aannames krijgen bij
het bouwen nummers vanaf A200, vragen vanaf V200.

- Welk pincet je bij welke taak gebruikt, en zijn maten: breedte en dikte van de punt, grootste opening, lengte. De app
  noemt het bij wat het is ("atraumatisch pincet"), zonder merk.
- Hoe je het vasthoudt: van welke kant het komt, hoe steil het op het weefsel staat, en of de hand ergens steunt.
- Welke hand de naaldvoerder houdt en in welke richting je op een oefenkussen steekt: naar je toe of van je af
  (zie "Eerst zelf gekeken").
- In de annulus: waar het pincet staat bij welke steek (V93 vraagt al naar tegentractie aan het blad).

Voorlopige waarden, zonder bron: punt 1,5 mm breed (bereik 1,0–2,0) en per been 0,8 mm dik (0,5–1,2), grootste opening
tussen de punten 8 mm (5–12), 60 mm van het pincet getekend (zoals de schacht van de naaldvoerder).

## Eigen controle aan het eind

Volgt na het bouwen, in `docs/verslag-ronde-10.md`: een proef `scripts/dev/ok_r10_probe.ts` (de leerboeksteek met een
pincet dat in elke fase beweegt, sluit en drukt; naspelen; de export) en schermafdrukken `ok-r10-*` (pincet open, dicht,
op het weefsel, naast de naaldvoerder bij de uitsteek).

## Beslispunten

1. **De bediening voor twee handen.**
   Voorstel: een actieve hand, gekozen met 1 (naaldvoerder) en 2 (pincet) of de knop in het paneel; de muis en de
   bewegingstoetsen gaan naar de actieve hand, de vaste toetsen (G, Z/X, spatie, C) werken altijd. Dit werkt ook op
   het touchpad van een laptop.
   Alternatieven: (a) linkermuisknop sleept de naaldvoerder, rechtermuisknop het pincet; vlotter met een muis, lastig
   op een touchpad. (b) De muis voor de naaldvoerder, pijltjestoetsen voor het pincet; echt tegelijk, maar grof.
   Zonder keuze: het voorstel.

2. **Openen en sluiten.**
   Voorstel: C wisselt tussen open en dicht. Een echt pincet veert open en je knijpt het dicht, maar een toets
   ingedrukt houden terwijl je naar de andere hand wisselt en met de naaldvoerder werkt (10.2, 10.3) is niet te doen.
   Alternatief: C ingedrukt houden is knijpen, loslaten is open.
   Zonder keuze: het voorstel.

3. **Welke hand houdt wat.**
   Nu komt de naaldvoerder op het kussen van links (zie "Eerst zelf gekeken"); met een pincet erbij ziet dat eruit als
   een linkshandige chirurg.
   Voorstel: een voorkeurshand, standaard rechts: de naaldvoerder komt van rechts, het pincet van links; links
   spiegelt dat. Ik pas alleen de keuze aan die de code maakt als de naaldvoerder vlak ligt. De fysica is dan
   spiegelsymmetrisch; een test laat zien dat de steken van ronde 9 gelijk blijven. De hand die van boven komt (V100)
   blijft buiten 10.1.
   Zonder keuze: de naaldvoerder blijft waar hij is en het pincet komt van rechts, de vrije kant. Er verandert dan
   niets aan ronde 9.

4. **Het pincet op het weefsel in 10.1.**
   Voorstel: de punten drukken het weefsel in, zichtbaar en met een kracht in het paneel, zonder invloed op de naald
   en zonder fout (L5). Anders zou het pincet zonder gevolg door het weefsel kunnen, zoals de naaldvoerder vóór ronde 9.
   Alternatief: het pincet stopt op het oppervlak en drukken komt pas in 10.3.
   Zonder keuze: het voorstel.

5. **Een nieuw exportformaat, `dsim-or-poses/6`.**
   `CLAUDE.md` vraagt jouw akkoord voor een formaatwijziging. Het formaat wordt alleen door de OK gelezen; de IC
   gebruikt het niet. Formaat 4 en 5 blijven leesbaar en ongewijzigd (L7).
   Voorstel: akkoord.
   Zonder keuze: ik bouw 10.1 tot en met het naspelen in de app, maar de export blijft formaat 5 zonder pincet. L7 en
   het exportdeel van L6 blijven dan open en 10.1 is niet af.

6. **Waar de maten van het pincet staan.**
   Voorstel: in `packages/parameters/data/needles.json`, het register van mijn spoor, onder `pincet.*`.
   Alternatief: een eigen bestand `forceps.json`; dat vraagt één importregel in `packages/parameters/src/register.ts`,
   en dat bestand delen de sporen.
   Zonder keuze: het voorstel.

7. **De voorlopige maten van het pincet.**
   Voorstel: de waarden onder "Vooraf door experts vast te leggen", als placeholder met de vraag aan jou welk pincet
   en welke maten kloppen.
   Zonder keuze: die waarden, placeholder.

8. **Forehand en backhand, de hand van boven (V100) en het draaibereik van de pols (A164).**
   Ze staan in het doel van ronde 10 en in de werkstand, maar in geen van de subdoelen 10.1–10.3 van het tijdpad.
   Voorstel: een subdoel 10.4 "hand en richting" na 10.3, vóór het speelmoment; de planner zet het in het tijdpad.
   Zonder keuze: ze blijven open staan in de werkstand en ik bouw ze niet in ronde 10.

9. **Een kort speelmoment na 10.1.**
   De bediening is het onzekerste stuk, en een test meet niet of het prettig werkt.
   Voorstel: jij probeert 10.1 vijf minuten (wisselen, pincet plaatsen en sluiten, dan een steek) vóór ik aan 10.2
   begin. Bevindingen worden een aanpassing van 10.1.
   Zonder keuze: ik ga door met 10.2 zodra de CI groen is en de review verwerkt is, zoals het tijdpad zegt.
