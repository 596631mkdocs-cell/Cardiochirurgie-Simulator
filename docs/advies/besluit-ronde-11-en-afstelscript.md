# Besluit fysicachat: ronde 11 blijft quasi-statisch; afstelscript en tweede model worden 6b-A.6 en 6b-A.7

Opgesteld 1–2 december 2026 op de branch `claude/determined-heisenberg-ccpn2a` (vanaf `main` `4d370a7`). Alleen
advies en criteria; er is geen productcode veranderd. Alle getallen zijn modelwaarden met placeholders; niets hiervan
is klinisch gevalideerd.

## Lees dit eerst: wat ik niet heb gelezen

De twee projectbestanden `advies-bestaande-engines.md` (versie 3) en `bruikbare-open-bronnen.md` waren vanuit deze
cloudsessie niet te lezen. Ze staan niet in de repo (geen enkele branch), niet bij de artifacts en niet als bijlage; een
cloudsessie ziet de projectkennis van claude.ai niet. Ik ken het advies alleen uit de opdracht: XPBD met iMSTK als
bron, SOFA en het oefenkussen als ijking, en een afstelscript per casus met controletests tegen Pulse en
svZeroDSolver. De besluiten hieronder rusten op de repo, op eigen metingen en op wat bij de bron van de vier engines
te lezen was. Staat er in het advies een argument dat hier niet wordt beantwoord, plak het dan in de fysicachat; dan
leg ik het ernaast.

## Samenvatting

1. **Ronde 11.1 blijft quasi-statisch.** XPBD haalt op dit kussen binnen de rekentijd niet tegelijk een juiste kracht
   en een kracht die niet van de handsnelheid afhangt. Dat is nu ook gemeten met de kracht uit de toestand en met de
   beste afstelling van massa en demping (deel 1.2).
2. **De klacht van het speelmoment gaat over het oude hoogteveld**, niet over quasi-statisch: dat model is nog niet
   gebouwd. Wel klopt de klacht met een zwak punt in de criteria: 11.1 belooft nu "zichtbaar weinig".
3. **De criteria van 11.1 krijgen vijf nieuwe punten (N14–N18)**: de zichtbare weefselreactie komt uit de maas en wordt
   getoetst, zijwaartse beweging is te zien, het speelmoment krijgt een vaste kijklijst, de maas wordt geijkt tegen een
   onafhankelijke FEM-berekening, en het model zegt wanneer lineair rekenen niet meer geldt.
4. **Uit het advies neem ik drie dingen over**: een FEM-referentie als ijking van de maas (met scikit-fem in plaats van
   SOFA: het rekent hetzelfde na en installeert met pip), het oefenkussen als ijking van de registerwaarden, en iMSTK
   als ontwerpvoorbeeld voor de boekhouding van prikken en draad.
5. **XPBD komt terug waar het past**: bij de draad en de knopen van ronde 12, en bij 11.2 als de meting vooraf laat
   zien dat een quasi-statische oplossing voor grote rotaties niet in de rekentijd past.
6. **IC: ja, eigen subdoelen, twee stuks.** 6b-A.6 is het afstelscript, 6b-A.7 de controletest tegen svZeroDSolver.
   6b-A.5 is al vergeven (bevindingen aan de rand). Volgorde: 6b-A.4 → 6b-A.5 → 6b-A.6 → 6b-A.7.
7. **Pulse nu niet.** Het kent alleen volwassenen van 18 tot 65 jaar, heeft geen pip-pakket, en toetst zijn bloeding
   aan hetzelfde leerboekmodel waar onze engine op lijkt. Hooguit later, als handmatige meting.
8. **Eerste proefcasussen**: bloedverlies bij de standaardvolwassene, hetzelfde bij de zuigeling, en daarna de
   bestaande casus V1.

## Beslispunten voor de gebruiker

Antwoord per nummer; "akkoord" betekent alle voorstellen.

1. **Het model van 11.1.** *Voorstel:* quasi-statisch, zoals op 30 november, met de nieuwe criteria N14–N18.
   *Kies je niets:* zo, en de OK-chat zet het in `docs/rondes/ronde-11.md`.
2. **Wat was er onrealistisch aan de huid?** Vijf vragen, ja of nee. (a) Miste je dat het weefsel met de naald
   meebeweegt, opzij en omhoog? (b) Was de deuk te smal of te plaatselijk? (c) Miste je het terugveren op het moment van
   de prik? (d) Miste je de bult vóór de punt aan de overkant uitkomt? (e) Zag het oppervlak er vlak en dood uit, los
   van de beweging? *Voorstel:* alle vijf op de kijklijst van N16. *Kies je niets:* alle vijf. Zeg je bij (a) of (e)
   nee, dan vervalt dat deel van N15.
3. **De subdoelen in het IC-spoor.** *Voorstel:* 6b-A.6 (afstelscript) en 6b-A.7 (controletest tegen svZeroDSolver), na
   6b-A.5; het speelmoment van 6b-A direct na 6b-A.5. *Kies je niets:* zo.
4. **Pulse.** *Voorstel:* niet in R2; na R2 opnieuw bekijken. *Kies je niets:* niet in R2.
5. **De eerste proefcasussen.** *Voorstel:* bloedverlies bij de standaardvolwassene en bij de zuigeling (nieuw, zonder
   tijdlijn), daarna V1. *Kies je niets:* zo.

---

# Deel 1 — Ronde 11

## 1.1 Het besluit

Subdoel 11.1 bouwt het quasi-statische kussen van `docs/rondes/ronde-11.md`, deel A3. De criteria N1–N13 op `main`
blijven staan; N14–N18 komen erbij (1.4). De oplosser komt achter een smalle interface, zodat 11.2 hem kan vervangen
zonder `sim.ts` opnieuw te bouwen.

## 1.2 Waarom

**De klacht gaat niet over dit model.** Het speelmoment van 10.1 draaide op `main`: een vlak rooster met per belasting
een Gauss-deukje, alleen verticaal (`docs/rondes/ronde-11.md`, "Eerst zelf gekeken"; `docs/sporen/ok.md`, "Speelmoment
10.1"). Het quasi-statische kussen bestaat alleen als proef in `scripts/dev/r11_kussen/`.

**Wat de maas anders laat zien dan het hoogteveld** (maas g1, quasi-statisch, eigen meting):

| | Hoogteveld van nu | Quasi-statische maas |
| --- | --- | --- |
| Deuk op 2 mm van de punt, bij 0,56 mm indrukken van het vlekje | 0,23 mm | 0,49 mm |
| Deuk op 4 mm | 0,02 mm | 0,06 mm |
| Tot waar het oppervlak 0,02 mm of meer beweegt | ongeveer 4 mm (uit de Gauss-vorm berekend) | 12 mm |
| Naald 2 mm zijwaarts in het gat | een vlek die met het gat meeschuift, halve breedte 1,8 mm, zonder bult of deuk | een vlek van 3,7 mm halve breedte, met 0,42 mm bult ervoor en 0,42 mm deuk erachter; beweging tot 25 mm |

De maas geeft dus een bredere kuil, een kussen dat als geheel meegeeft, en bij zijwaarts trekken een bult en een deuk
die het hoogteveld niet tekent.

**Een gebrek in de proef dat de criteria moeten vangen.** De proef koppelt de naald aan het gewogen gemiddelde van een
vlekje. Het midden van dat vlekje beweegt dan verder dan de naald: 1,76 keer zo diep bij indrukken en 1,56 keer zo ver
bij zijwaarts trekken. Vlak vóór de prik ligt het oppervlak dus 0,42 mm onder de punt, en bij 2 mm zijwaarts ligt het
getekende gat 1,1 mm vóór de naald. Voor de krachten maakt dat niet uit (die worden geijkt), voor het beeld wel: de
punt zweeft boven een kuil. N14 eist daarom dat het oppervlak op de naald ligt.

**Het scherm en het model lopen nu uit elkaar.** Op `main` (model `ok-10.0.2`) steekt de punt in 13 beelden boven het
getekende oppervlak uit terwijl de fase nog "in" is, als het pincet 1,0 mm diep op de uitsteekplaats drukt; de punt
komt dan tot 0,94 mm boven het getekende oppervlak zonder uitsteek. De deuk van het pincet wordt getekend, maar het
model van de naald weet er niets van. Met één maas als toestand kan dat niet meer.

**XPBD haalt de maat niet, ook niet goed opgezet.** De meting van 30 november las de kracht uit de multiplicator van
de koppeling (`model.ts`, regels 234–238); dat is bij stijve stappen een traagheidskracht. Daarom opnieuw gemeten met
de kracht uit de toestand (de som van de elastische krachten op het vlekje), één slag per substap, en het aantal slagen
dat in 8 ms past. Op maas g1 zijn dat 13 slagen per beeld van 60 Hz (0,59 ms per slag in Node op deze machine).

| Massa × | Rustkracht ten opzichte van het statische evenwicht | Grootste afwijking tijdens indrukken met 2 / 5 / 20 mm/s | Inslingeren tot 1 % |
| --- | --- | --- | --- |
| 24 630 | +3 % | +22 % / +67 % / +273 % | 251 ms |
| 3 464 | +23 % | −2 % / +19 % / +87 % | 179 ms |
| 684 | +94 % | +2 % / +2 % / +27 % | 112 ms |
| 328 | +147 % | +5 % / +4 % / +17 % | 103 ms |

Zonder demping, tip 0,4 mm ingedrukt; de afwijking tijdens het indrukken is ten opzichte van de eigen rustkracht van
dezelfde instelling. Met demping wordt het inslingeren korter en de snelheidsafhankelijkheid groter. Geen instelling
geeft tegelijk een rustkracht dicht bij het evenwicht en een kracht die niet van de handsnelheid afhangt; N2 vraagt
1 %. Op de grovere maas u2 met 21 slagen is het beeld hetzelfde (rustkracht +3 % tot +73 %). De oorzaak is bekend uit
de bron: XPBD convergeert niet sneller dan PBD, en te weinig iteraties geven kunstmatige slapte of, hier, een evenwicht
dat van stap en massa afhangt (Macklin e.a. 2016, §7).

**De fysica is quasi-statisch.** Een hand beweegt in tienden van seconden; een golf loopt in milliseconden door een
kussen van 4 mm. Traagheid speelt dus geen rol, en een model dat per stap het evenwicht oplost, rekent precies wat er
gebeurt. De drempels (prik, scheur) hangen dan alleen af van de weg van de naald, niet van de tijd. Daarom geeft B8 bij
elke beeldsnelheid dezelfde schade (N2, N13).

**De specificatie vraagt dit, niet XPBD als zodanig.** §10.7 zegt "Begin eenvoudig: positiegebaseerde dynamica (XPBD)
voor draad en weefsel, een vaste fysicatijdstap … en een beeldsnelheid die de headset bijhoudt (72 tot 90 fps)" en
"Geen haptiek: gebruik visuele krachtfeedback (weefsel verbleekt bij rek), geluid en zichtbare vervorming, en label dat
eerlijk". De zichtbare vervorming is dus de krachtfeedback. Dan moeten beeld en kracht uit dezelfde toestand komen
(N10), en moet de kracht kloppen. Op een headset is er nog minder rekentijd dan op een laptop; een oplosser die per
stap bijna niets kost, past daar beter dan 13 slagen over 6240 tetraëders.

**iMSTK laat niet zien dat XPBD dit kan.** Bij de bron gelezen (GitHub-spiegel `Kitware/iMSTK`, 1 december 2026):

- De README opent met "SUNSET NOTICE": ontwikkeling en ondersteuning zijn gestopt per 2 mei 2025. Licentie Apache 2.0;
  laatste release 7.0.0.
- De binding van naald en draad aan het weefsel is in iMSTK geen XPBD maar gewone PBD met een stijfheid van 0,2, met
  de opmerking "this stiffness times the iteration count needs to be one" (`imstkNeedlePbdCH.h`).
- De voorbeelden rekenen met de tijdstap van het beeld (`m_dt = sceneManager->getDt()`). Een eis als B8 komt er niet in
  voor.
- De gebogen naald prikt op een hoek (|naaldrichting · normaal| > 0,8), niet op een kracht; de bron noemt dat zelf "a
  short term solution".
- De draad verplaatst het weefsel niet ("Tissue is not currently moved"); "hechten" is een knopdruk die de gaten naar
  hun zwaartepunt trekt.
- Een vergelijking van krachten met FEM of metingen staat niet in de documentatie.

**De herbouwkosten zijn klein als 11.2 een andere oplosser vraagt.** De oplosser van de proef is 650 regels (`qs.ts`);
`sim.ts` is 2029 regels. Het meeste werk van 11.1 zit in de vaste stap in alle fasen, het tekenen uit de maas en de
tests. Dat blijft bij elke oplosser staan.

## 1.3 Wat ik uit het advies overneem, en wat niet

**Overgenomen**

- **Een FEM-referentie als ijking van de maas** (N17). Eigen controle met scikit-fem 12.0.2 (BSD-licentie, met pip
  geïnstalleerd in deze container): dezelfde maas en hetzelfde vlekje geven dezelfde ruwe stijfheid als de proef: g1
  0,778 N/mm, g1h 0,707, u1 0,705. De proef rekent dus goed. Dezelfde berekening laat zien hoe ver de maas van een
  fijne oplossing af zit: bij cellen van 0,25 mm overal 0,69 tot 0,70 N/mm (die verfijning kostte de afgebroken lezer
  drie minuten rekentijd en is door mij niet opnieuw gedraaid). g1 is dus ruw ongeveer 12 % te stijf, g1h ongeveer
  3 %. Voor de naalddrempels haalt de ijking op de registerwet dat eruit; voor de vorm van de vervorming niet.
  SOFA zelf is hiervoor niet nodig: de licentie (LGPL, delen GPL) is geen bezwaar voor rekenen buiten de app, maar het
  staat niet op PyPI, en of het in deze omgeving te installeren is, is niet vastgesteld.
- **Het oefenkussen als ijking van de registerwaarden.** Het protocol `docs/kalibratie/R7-oefenkussen.md` blijft de
  weg voor `or.*`. Voor de maas komen er twee metingen bij (zie "Vooraf door experts").
- **iMSTK als ontwerpvoorbeeld**, met verwijzing naar tag v7.0.0: een prikregister per gat met de toestanden
  verwijderd, raakt en ingestoken; het prikpunt als punt dat met het weefsel meebeweegt; de binding gesplitst in dwars
  (vasthouden) en langs (vrij, met een wrijvingswet uit het eigen register); contact uit zodra de naald erin zit; en
  voor ronde 12 de overdracht van gaten van de naald naar de draad.

**Niet overgenomen**

- XPBD als rekenmodel voor het kussen in 11.1 (1.2).
- Code of getallen uit iMSTK: de getallen hebben geen bron, en overgezette code is een afgeleid werk met de plichten
  van Apache 2.0 (licentietekst, vermelding van wijzigingen, de regels uit `NOTICE.txt`).

**Wanneer XPBD wel**

- **Ronde 12, de draad.** Een touw door gaten, met knopen, is waar positiegebaseerde methoden goed in zijn. De
  spanning van de draad grijpt dan als kracht aan op de gaten in de maas. Die keuze hoort bij de criteria van 12.1.
- **11.2, alleen na een meting.** Zie N18 en 1.5.

## 1.4 Wat er in de criteria van 11.1 verandert

Ten opzichte van `docs/rondes/ronde-11.md` op `main` (`4d370a7`, met N13 en de lijst van N5).

**Tekst**

- Samenvatting, punt 5 wordt: "Voor jou verandert in 11.1: het kussen vervormt als geheel en in drie richtingen. De
  kuil onder de punt is breder en veert terug bij de prik, het weefsel schuift mee als de naald buiten zijn boog komt,
  het bolt op vóór de punt uitkomt, en pincet en naald beïnvloeden elkaars deuk. Dezelfde beweging geeft bij elke
  beeldsnelheid dezelfde schade. Randen die everteren komen in 11.2."
- Samenvatting, punt 7 en het kopje "1 december 2026" onder de besluiten: de modelkeuze is quasi-statisch, besloten
  door de fysicachat, met een verwijzing naar dit bestand.
- "Wel": erbij "De getekende vervorming, ook zijwaarts, komt uit de knopen van de maas" en "Het oppervlak heeft een
  fijne structuur die met het weefsel meebeweegt". "Niet": erbij "Wrijving die van de snelheid afhangt" en "Grote
  rotaties: het model meldt wanneer het daarbuiten komt (N18)".
- N13, laatste alinea ("Met XPBD hangt de kracht wel van de stap af …") vervalt.
- Lijst van N5, L2: de zin "Alleen bij XPBD: hooguit 0,01 mm" vervalt.
- N12: de tekst in paneel en debrief noemt ook "geen wrijving die van de snelheid afhangt".

**Nieuwe criteria**

| | Criterium | Test | Nu |
| --- | --- | --- | --- |
| N14 | **De weefselreactie die je ziet, komt uit de maas.** Het getekende oppervlak is de toestand van de knopen van dezelfde stap; er worden geen losse deukjes meer bijgeteld. Bij de leerboeksteek op T1: (a) vóór de prik ligt het oppervlak onder de punt op de punt (binnen 0,05 mm, niet eronder en niet erboven), en na de prik ligt het getekende gat op de naald (binnen 0,05 mm); op 2 mm afstand is de kuil ten minste 0,3 keer zo diep als onder de punt; (b) in de stap van de prik veert het oppervlak onder de punt voor ten minste de helft terug; (c) bij 2 mm afwijking van de naaldboog beweegt het oppervlak bij het gat mee en is er een bult ervoor en een deuk erachter; (d) vóór de uitsteek bolt het oppervlak boven de punt op; (e) met het pincet op de uitsteekplaats verandert de indrukking waarbij de punt uitkomt. In geen enkel beeld ligt een deel van de naald boven het getekende oppervlak terwijl het model zegt dat het erin zit, of andersom | `N14 beeld uit de maas`: de getekende hoekpunten zijn de knoopposities (zelfde array); `N14 vijf gedragingen`, elk met een getal uit de toestand; `N14 naald en oppervlak`, over de proeven van ronde 7, B8 en het raster van N13; mutatie: met de oude deukjes erbij wordt de test rood | Hoogteveld. Meting op `main`: 13 beelden met de punt tot 0,94 mm boven het getekende oppervlak in fase "in" (pincet 1,0 mm op de uitsteekplaats). Meting op de proef: het oppervlak 0,42 mm onder de punt vlak vóór de prik |
| N15 | **Zijwaartse beweging is te zien.** Het oppervlak draagt een fijne structuur (specificatie §17.3) die aan het weefsel vastzit, en de belichting volgt de vervormde maas. Bij 2 mm afwijking verschuift de structuur bij het gat zichtbaar | `N15 structuur volgt de knopen` (de coördinaten van de structuur zijn rustposities); end-to-end: het beeld rond het gat verschilt bij 0 en 2 mm afwijking over een gebied van ten minste 3 mm, met de simulatie gepauzeerd (les 19) | De hoekpunten schuiven mee met een gat; of het oppervlak genoeg tekening heeft om dat te zien, is niet nagekeken |
| N16 | **Een vaste kijklijst voor het speelmoment.** De lijst hieronder ligt vast vóór het bouwen (les 17). De gebruiker geeft per regel "klopt", "klopt niet" of "niet te zien". Geen regel die voor 11.1 is beloofd, staat op "niet te zien". Wat "klopt niet" krijgt, wordt een extra subdoel of gaat naar 11.2, met de reden | Het speelmoment; de uitkomst komt in het verslag | Speelmoment 10.1: "de huid reageert nog onvoldoende realistisch", zonder lijst |
| N17 | **De maas is geijkt tegen een onafhankelijke FEM-berekening.** Een referentiebestand in de repo, gemaakt met een vastgepinde versie buiten de app en de CI, bevat voor het kussen van de app: de ruwe stijfheid onder het vlekje (loodrecht en zijwaarts) en de verplaatsing van het oppervlak op 1, 2, 4 en 8 mm, op de maas van de app en op een fijne maas. De maas van de app rekent de eigen maas na binnen 0,5 %; de afwijking van de fijne maas staat in het verslag en in de aanname bij E en ν. Het bestand noemt gereedschap, versie, invoer en vingerafdruk. Het register zegt welke Lamé-waarden het model gebruikt (de proef rekent met μ en λ − μ, wat overeenkomt met ν = 0,444 en E = 0,0498) | `N17 referentie`, leest alleen het bestand; `N17 vers`: faalt als maas of materiaal niet meer bij het bestand horen (les 8); het script staat in `scripts/dev/` | Eigen controle: g1 0,778, g1h 0,707 N/mm, gelijk aan scikit-fem op dezelfde maas; fijne maas 0,69–0,70 |
| N18 | **Het model zegt wanneer lineair niet meer geldt.** Per stap wordt de grootste rotatie van een tetraëder bepaald. Boven een grens uit het register (placeholder, aanname) zegt het paneel dat de vervorming buiten het geldige gebied van het lineaire model ligt, en telt de debrief hoe lang. Bij de proeven van ronde 7, de leerboeksteek en B8 blijft de rotatie onder de grens; de gemeten waarden staan in het verslag | `N18 rotatie`, per proef; `N18 melding`, net onder en net boven de grens (les 16, 20); end-to-end: de tekst staat op het scherm (les 25) | Niet gemeten |

**Kijklijst van N16**

1. Onder de punt groeit een kuil; het diepste punt ligt tegen de naald en de kuil vlakt binnen enkele millimeters af.
2. Op het moment van de prik veert het oppervlak terug.
3. Draaien langs de eigen boog beweegt het weefsel weinig; duwen of trekken buiten de boog schuift de steekplaats
   zichtbaar mee.
4. Vóór de punt aan de overkant uitkomt, bolt het oppervlak op; daarna zakt het terug.
5. Het pincet en de naald beïnvloeden elkaars vervorming.
6. Na loslaten staat het kussen direct terug, zonder natrillen; alleen het gaatje blijft.
7. Indrukken geeft geen zwelling elders die er vreemd uitziet.
8. Het oppervlak ziet eruit als weefsel: structuur en glans bewegen mee.

Wat het model niet toont en dus niet op de lijst staat: meeslepen dat van de snelheid afhangt, naveren, en randen die
omklappen.

**Kleine keuzes, voor de bouwer**

| Keuze | Reden |
| --- | --- |
| De oplosser achter een interface (toestand, koppelingen, stap, knoopposities, krachten) | 11.2 kan hem vervangen; de tests N2–N4, N6, N10, N11 gelden voor elke oplosser |
| g1 of g1h | g1h is ruw 3 % te stijf in plaats van 12 %, en kost 5,4 tegen 3,0 ms per beeld (meting 30 november). De bouwer kiest na de meting op de laptop van de gebruiker en zet het in het verslag |
| N14 (c) en (d) gebruiken de bestaande krachtwetten van ronde 7; er komt geen nieuwe wrijvingswet in 11.1 | `or.friction_n_per_mm` bestaat al; een stick-slip langs de schacht is een eigen mechanisme en hoort bij 11.2 of later |
| Lessen: 1 (N14), 6 (mutatie in N14), 8 (N17), 16 en 20 (N18), 17 (N16), 19 en 25 (N15, N18) | `docs/lessen-uit-reviews.md` |

**Vooraf door experts vast te leggen (erbij)**

- **V243 uitgebreid.** Bij het protocol van het oefenkussen twee metingen voor de maas: tot hoe ver van de naald het
  oppervlak zichtbaar meedeukt vlak vóór de prik (stippenraster op het kussen, foto van opzij), en hoe ver de
  steekplaats meeschuift voordat het gat inscheurt. Die twee toetsen de vorm van de vervorming, niet alleen de kracht.
- **Materiaal.** De placeholder E = 0,05 N/mm² ligt tussen de zachte siliconen uit een open meetbestand van trekproeven
  (secantmodulus bij 50 % rek: 0,034 tot 0,106 N/mm² voor drie zachte gietsiliconen; Marechal e.a. 2020, alleen de
  meetbestanden gelezen). Welk materiaal het oefenkussen van de gebruiker is, weet ik niet.

## 1.5 Voor 11.2: eerst een meting

Lineair rekenen geeft onechte zwelling als weefsel sterk draait, zoals een wondrand die omklapt (Müller en Gross 2004).
Hoe groot dat hier is, is niet gemeten: de lezer die dat zou doen, is afgebroken op de verbruiksgrens. De criteria van
11.2 beginnen daarom met een meting in `scripts/dev/`, zoals ronde 11 zelf begon:

- een wondrand die het pincet 2, 4 en 6 mm optilt en 30, 60 en 90 graden draait, lineair gerekend: de volumefout en de
  grootste rotatie (de grens van N18 volgt hieruit);
- dezelfde proef met ten minste één quasi-statische niet-lineaire variant met een vaste ontbinding, en met XPBD, elk
  tegen N2 (zelfde schade bij elke beeldsnelheid), N4 of een gelijkwaardige maat, en de rekentijd van N8.

Wat die proef haalt, wordt de oplosser van 11.2. Zo beslist de meting, niet de voorkeur. De wond zelf is geen snede die
tijdens het spel ontstaat: hij zit er vanaf de start in, dus de maas kan hem met dubbele knopen bevatten zonder opnieuw
te ontbinden.

## 1.6 Wat ik niet weet

- Wat de gebruiker precies onrealistisch vond (beslispunt 2).
- De grootte van de rotatiefout in het lineaire model, en of een niet-lineaire quasi-statische variant in de rekentijd
  past (1.5).
- De rekentijd met twee instrumenten tegelijk en het tekenen op een GPU (staat al open in N8).
- De XPBD-proef hierboven draaide op de proefopstelling van een afgebroken lezer (`xmodel.ts`, een kopie van
  `model.ts` met de maas en het vlekje van `qs.ts`). Ik heb de proeven opnieuw gedraaid en de opzet gelezen, niet elke
  regel nagerekend.
- De publicaties over naaldkrachten in `docs/richtlijnen.md` (Okamura, Jackson, Frick, Potter) zijn in deze sessie niet
  opnieuw nagelezen: uitgevers en indexen waren niet bereikbaar.

---

# Deel 2 — IC: afstelscript en controletests

## 2.1 Het besluit

Ja, het wordt eigen werk in 6b-A, in twee subdoelen:

- **6b-A.6 — Afstelscript.** Een script dat voor een casus de bepalende waarden binnen hun registerbereik zo kiest dat
  vooraf vastgelegde doelen worden gehaald, en dat rapporteert wat het vindt. Het verandert zelf niets aan model,
  register of casussen.
- **6b-A.7 — Controletest tegen een tweede model.** De reactie van de circulatie op een vaste verstoring, naast
  svZeroDSolver gelegd, als vastgelegde meting buiten de CI.

Pulse komt niet in R2.

## 2.2 Waarom zo

**Het nummer.** 6b-A.5 is op 1 december vergeven aan de bevindingen aan de rand (keuze 4c bij 6b-A.4, op de branch
`ronde-6b-A-gevoeligheid`).

**De volgorde volgt uit wat elk subdoel nodig heeft.**

| Stap | Levert | Nodig voor |
| --- | --- | --- |
| 6b-A.4 (gebouwd, nog geen pull request) | Per casus hooguit zes bepalende waarden; vragenlijst R6-2 en vastlegging v3 | De zoekruimte van het afstelscript |
| 6b-A.5 | Voorbeeldruns die niet kantelen aan de rand van een bereik; startdrukken die samen bewegen | Een zoeker loopt anders vast op combinaties die het model weigert |
| 6b-A.6 | Het afstelscript, met een proef waarin het bekende waarden terugvindt | 6b-B (kalibratie met de vragenlijst) is dan een druk op de knop; 6b-A.7 gebruikt het om het tweede model op onze uitgangstoestand te zetten |
| 6b-A.7 | De controletest | Bevindingen voor de experts |

Het speelmoment van 6b-A (V2, V4 en K7 voelen geloofwaardiger) hoort na 6b-A.5: dat is het laatste subdoel dat verandert
hoe een casus speelt.

**Wat de engine is, bepaalt wat er af te stellen valt.** De circulatie is een evenwicht per stap volgens Guyton
(snijpunt van hartfunctie en veneuze terugstroom), zonder elastantie, kleppen of pulsatie. Bij het aanmaken van een
patiënt worden de weerstanden en complianties zo afgeleid dat de startwaarden van de casus exact een evenwicht zijn. De
uitgangstoestand hoeft dus nooit afgesteld te worden. Afstellen gaat over de reactie op een verstoring en over de
gebeurtenissen in de tijdlijn. Nu gebeurt dat met de hand, met proefscripts als `scripts/dev/tune.ts` en `course.ts`;
een zoeker bestaat niet.

**Het afstelscript is het gereedschap van 6b-B.** De vastlegging zegt: "We minimaliseren de som van z² over de
kalibratievragen", binnen het registerbereik. Dat is precies wat dit script doet. Het nu bouwen, zonder antwoorden,
past bij de titel van 6b-A ("wat van de kalibratie zonder vragenlijst kan"), en het laat vooraf zien of de vragenlijst
de waarden wel kan terugvinden. Dat is niet vanzelfsprekend: volgens de gevoeligheidsanalyse bepaalt alleen in V1 en V6
een klein aantal waarden het beloop; in V2 verklaren de zes gekozen waarden 70 % en 66 % van de variantie
(`R6bA4-gevoeligheid.md` op de branch van 6b-A.4).

**svZeroDSolver werkt hier en zegt iets.** Versie 3.2, licentie BSD-3-Clause, installeert met `pip install svzerod` in
een halve minuut. Het is een pulsatiel circuit zonder reflexen, gaswisseling, middelen, pericard of ritmestoornissen.
Proef (reflex uit, laag L2, het hart van het voorbeeldmodel afgesteld op onze uitgangstoestand, door mij nagedraaid):

| Verstoring | Volwassene: engine | svZeroD | Neonaat: engine | svZeroD |
| --- | --- | --- | --- | --- |
| 10 % van het stressed volume weg: hartminuutvolume | −7,3 % | −7,7 % | −5,6 % | −7,5 % |
| idem: MAP | −7,7 % | −7,7 % | −6,5 % | −7,5 % |
| 20 % weg: hartminuutvolume | −15,9 % | −15,3 % | −13,1 % | −15,0 % |
| SVR × 1,5: hartminuutvolume / MAP | −5,1 % / +40,2 % | −6,0 % / +38,4 % | −3,3 % / +40,7 % | −4,3 % / +38,8 % |
| 10 % weg: CVD | −0,71 mmHg | −0,38 | −0,73 | −0,38 |

Hartminuutvolume en MAP liggen binnen 2 procentpunt. De CVD verschilt een factor twee, en bij de SVR-stap van teken:
een lineaire elastantie vult anders dan onze verzadigende hartfunctiecurve, en onze engine telt geen volume in hart en
slagaders mee (1672 tegen 2184 mL stressed volume). Dat is een verschil in bouw, geen bewezen fout, en het is het
soort bevinding waar de controletest voor dient.

**Pulse niet nu.** Wat bij de bron te lezen was, kwam uit een kopie van derden van versie 4.3.2; de site en de repo van
Kitware waren niet bereikbaar. Daarin staat: alleen patiënten van 18 tot 65 jaar ("We do not model pediatrics"); geen
aangeboren afwijkingen, geen AF, AV-blok of pacing, geen stolling, geen milrinon, dobutamine of vasopressine;
pericardvocht wel, maar zonder drains. Er is geen pip-pakket (de namen `pulse` en `pulse-engine` op PyPI zijn iets
anders); bouwen uit de bron kost volgens een derde een tot twee uur. En de bloeding is getoetst aan het leerboek van
Guyton, terwijl onze engine zelf Guyton-achtig is: overeenstemming zou weinig bewijzen. Voor een kindersimulator met
alleen zuigelingen als kinderen levert Pulse te weinig voor wat het kost.

**De regels die blijven gelden.** Een tweede model is geen bron. Zijn uitkomst komt nooit als waarde of bron in het
register en verandert geen `validation_status`. De specificatie (§8.7) noemt een tweede model niet als
validatiestap; het komt erbij als controle van de bouw, naast de expert-acceptatietest, niet in plaats daarvan.

## 2.3 Conceptcriteria 6b-A.6 (afstelscript)

De IC-chat werkt ze uit met `/ronde-criteria 6b-A.6`; letters en nummers kiest die chat.

| | Criterium | Test |
| --- | --- | --- |
| a | **Doelen als data, vooraf.** Per casus een bestand met doelen: wat het model meet (dezelfde meetsoorten als de vragenlijst), de waarde, laag en hoog, en de herkomst: "verhaal van de casus", "vragenlijst" of "eigen keuze". Gecommit vóór de eerste zoekrun (les 17). Alles placeholder | Het bestand valideert; de commitvolgorde in de review |
| b | **Zoekruimte uit 6b-A.4.** Alleen de gekozen waarden van de casus en de ernst van het beloop, binnen het registerbereik van de populatie. Gemeten startwaarden, voorbeeldruns en al het andere bewegen niet | De zoekruimte komt uit `R6bA4-gevoeligheid.json`; een waarde daarbuiten geeft een fout |
| c | **Dezelfde maat als de vastlegging.** Het script minimaliseert de som van z² zoals `R6-vooraf-vastgelegd.md` die definieert. Toetsvragen doen nooit mee in de zoektocht; het script weigert ze en rapporteert ze achteraf (5 van de 7) | Een doel met het etiket toets in de zoekset geeft een fout |
| d | **Tweelingproef.** Doelen gemaakt door het model zelf, met bekende, verschoven waarden: het script vindt die terug binnen een vooraf gekozen maat waar ze te bepalen zijn, en zegt eerlijk welke niet te bepalen zijn (samenhang tussen waarden, een waarde op de rand). Voor V1, en voor V2 met de kalibratievragen van R6-2 | De proef per casus; mutatie: met één doel weggelaten of de maat verkeerd wordt de test rood (les 6) |
| e | **Het script verandert niets.** Geen registerwaarde, geen casus, geen voorbeeldrun. De uitvoer is een voorstel in een eigen bestand met engineversie, vingerafdruk van het register en commit. De nulmeting blijft identiek en `ENGINE_VERSION` gelijk. Een voorstel toepassen is een eigen stap met review, een nieuwe nulmeting, en bij V2 of V7 een nieuwe vastlegging | De bestaande nulmetingstest; `git diff` toont alleen scripts, tests, docs en het voorstelbestand |
| f | **Herhaalbaar en vers.** Vaste beginpunten, geen toeval zonder seed; `--controle` rekent opnieuw en stopt met foutcode 1 bij een verschil (les 8); de test faalt als engine of register niet meer bij het bestand horen | Geprobeerd met één gewijzigde waarde |
| g | **Eerlijk.** Het rapport zegt bovenaan dat het past op eigen doelen binnen placeholderbereiken, geen klinische waarheid | Het rapport is gegenereerd uit het bestand |

Review: het model verandert niet, maar het script wordt het gereedschap van de kalibratie. Voorstel: tegenlezing plus
CI voor 6b-A.6; volledige review door Astra zodra een voorstel wordt toegepast.

## 2.4 Conceptcriteria 6b-A.7 (controletest tegen svZeroDSolver)

| | Criterium | Test |
| --- | --- | --- |
| a | **Buiten de CI, vastgelegd in de repo.** Een script in `scripts/dev/` draait svZeroDSolver met een vastgepinde versie (`svzerod==3.2`) en schrijft een referentiebestand met versie, invoer en vingerafdruk. De CI blijft alleen Node: de test leest het bestand | De test draait zonder Python; `--controle` vergelijkt opnieuw |
| b | **Eerst gelijkzetten, dan toetsen.** Het tweede model wordt met het afstelscript op onze uitgangstoestand gezet (hartminuutvolume en de veneuze drukken). Getoetst wordt alleen de reactie op een verstoring die daar niet in zat. De uitgangswaarden en (MAP − CVD)/CO = SVR tellen niet als bewijs: die kloppen per constructie | De vertaaltabel van onze waarden naar het circuit staat als data in de repo, met de keuzes erbij |
| c | **Vooraf vastgelegde proeven en banden** (les 17): volumeverlies van 5, 10 en 20 % van het stressed volume en SVR × 1,5, reflex uit, laag L2, voor de standaardvolwassene en de zuigeling; hartminuutvolume en MAP als percentage van de eigen uitgang. De band ligt vast vóór de run | De test vergelijkt engine en bestand; mutatie: een andere stressed fraction of een omgekeerd teken maakt hem rood |
| d | **Verschillen worden gemeld, niet weggeregeld.** Een verschil buiten de band wordt een aanname of een vraag voor de experts (de CVD-reactie staat er al). Het leidt niet vanzelf tot een modelwijziging | Het verslag noemt elk verschil met de vermoedelijke oorzaak |
| e | **Geen bron.** Geen registerwaarde krijgt het tweede model als bron; het rapport heet "tweede model, geen klinische bron" | Een scan van het register op de naam |

Review: alleen docs, scripts en een test; de CI en een tegenlezing.

## 2.5 De eerste proefcasussen

1. **Bloedverlies bij de standaardvolwassene** (nieuw, zonder tijdlijn): 10 en 20 % van het bloedvolume in 30 minuten,
   geen behandeling, reflex aan en uit. Eén mechanisme, weinig bepalende waarden, en beide subdoelen kunnen ermee
   werken. Ter oriëntatie rekent de engine nu bij 20 % verlies, beademd, met reflex: MAP 69, hartfrequentie 99,
   hartminuutvolume 3,8 L/min (meting van een lezer, niet nagedraaid).
2. **Hetzelfde bij de zuigeling** (standaardprofiel). Het is een kindersimulator en alle K-casussen zijn zuigelingen.
   Hier bestaat alleen svZeroDSolver als tweede model, met een volwassen hart dat is geschaald; dat moet zo heten.
3. **V1, hypovolemie na CABG** (bestaand). Volwassen, niet in de vragenlijst, en een van de twee casussen waarin een
   klein aantal waarden het beloop bepaalt. Pas na 6b-A.5, omdat goed spel in V1 nu kantelt aan de rand van een bereik.

Daarna, alleen als proef zonder iets te wijzigen: V2 met de kalibratievragen van R6-2 (criterium d van 6b-A.6).

**Waar het niet eerlijk is, en wat daarom de regel is.** De toetsvragen B10 en B11 gaan over precies dit mechanisme
(MAP en hartfrequentie na 1000 mL bloedverlies in V7), en A3 tot A5 kalibreren het pericard. Op toetsvragen wordt niet
bijgesteld. De proefcasussen rapporteren dus alleen; verandert er daarna toch iets aan het model dat V2 of V7 raakt,
dan eerst een nieuwe vastlegging, met de vermelding dat dit mechanisme met een tweede model is vergeleken.

## 2.6 Wat ik niet weet

- Wat het advies precies onder "afstelscript" verstaat: bijstellen of alleen controleren. Hier is gekozen voor
  voorstellen zonder iets te wijzigen.
- De lezer die de rondestructuur van 6b-A zou uitzoeken, is afgebroken; dat deel heb ik zelf gelezen (rondebestand op
  beide branches, werkstand, vastlegging, gevoeligheidsrapport), zonder de scripts regel voor regel na te lopen.
- svZeroDSolver: de afsteller uit de repo (svZeroDTuner) is niet gedraaid; de keuze van de arteriële compliantie in de
  proef (2 % van de systemische) heeft geen bron, en de gevoeligheid van de tabel daarvoor is niet gemeten.
- Pulse: niets bij Kitware zelf gelezen; alles via een kopie van derden.
- Twee dingen die een lezer onderweg zag en die niet zijn uitgezocht: bij spontaan ademen op kamerlucht is de
  ademfrequentie op t = 0 27,5 per minuut en vanaf t = 1 s 16; en `hemo.stressed_fraction` heet in het register een
  deel van het systemische volume, terwijl de code het van het totale bloedvolume neemt.

---

# Bronnen

**Zelf geopend in deze sessie** (alleen wat op GitHub stond was bereikbaar)

- iMSTK, GitHub-spiegel `Kitware/iMSTK`, master en tag v7.0.0: `README.md`, `LICENSE`, `NOTICE.txt`,
  `Docs/Needles.md`, `Docs/Dynamical_Models/PbdModel.md`, `Source/Needle/imstkNeedlePbdCH.{h,cpp}`,
  `Source/Needle/imstkPuncture.h` en de voorbeelden onder `Examples/PBD/`.
- svZeroDSolver, `SimVascular/svZeroDSolver`: `README.md`, `LICENSE.txt`, de bron van 3.2; PyPI-metadata van `svzerod`.
- SOFA, `sofa-framework/sofa`: `README.md` (licenties).
- Macklin, Müller, Chentanez. *XPBD: Position-Based Simulation of Compliant Constrained Dynamics.* Motion in Games
  2016. DOI 10.1145/2994258.2994272 (pdf van de auteur; samenvatting, inleiding en §7 gelezen).
- Macklin e.a. *Small Steps in Physics Simulation.* SCA 2019. DOI 10.1145/3309486.3340247 (pdf van de auteur).
- Chentanez e.a. *Interactive Simulation of Surgical Needle Insertion and Steering.* SIGGRAPH 2009 (pdf van een auteur,
  volledige tekst; geen DOI gezien).
- Müller en Gross. *Interactive Virtual Materials.* 2004 (pdf van de auteur; plaats van verschijnen niet eenduidig).
- De productspecificatie v0.3, §8.7, §10.5, §10.7 en §17.3.

**Niet gecontroleerd, dus geen onderbouwing**

- Menon e.a., svZeroDSolver, Journal of Open Source Software 2025, DOI 10.21105/joss.07595: alleen de depositie in
  `openjournals/joss-papers` gezien, niet de pagina van het tijdschrift.
- Bray e.a. 2019, Pulse Physiology Engine: alleen in de publicatielijst van de kopie.
- Macklin en Müller 2021, neo-Hooke met beperkingen: de pdf gelezen, de DOI niet kunnen controleren. De opsplitsing
  `neo` in `model.ts` is die van dit artikel.
- Marechal e.a. 2020, materialendatabase: alleen de README en de meetbestanden.
- Een publicatie over iMSTK (Frontiers in Virtual Reality 2023): alleen een zoekresultaat.
- Alles van Kitware over Pulse, de site van SOFA, en de artikelen over naaldkrachten.

Geen van deze regels staat al in `docs/richtlijnen.md`; dat doet de chat die het subdoel bouwt, met dezelfde etiketten.

# Naspelen

De proeven staan in de scratchmap van de sessie en gaan verloren als die wordt opgeruimd. Wie ze wil bewaren, zet ze
onder `scripts/dev/` in het eigen spoor.

| Meting | Bestand | Commando (vanuit de repo) |
| --- | --- | --- |
| Verplaatsingsveld van de maas | `ok-huidig/qs_vorm.ts` | `npx vite-node -c <scratch>/xpbd-audit/vite.config.mjs <scratch>/ok-huidig/qs_vorm.ts` |
| Punt boven het getekende oppervlak | `ok-huidig/deuk_uitsteek.ts` | idem met `deuk_uitsteek.ts` |
| XPBD met de kracht uit de toestand | `xpbd-audit/b_ramp.ts` | `… b_ramp.ts g1 neo 13 0.15,0.4,0.9,1.3 1,0.93,0.7,0` en `… b_ramp.ts u2 neo 21` |
| Slagen per 8 ms | `xpbd-audit/c_tijd.ts` | `… c_tijd.ts` |
| FEM-controle | `sofa-fem-referentie/ref.py` | `venv/bin/python -I ref.py proto` |
| svZeroDSolver naast de engine | `svzerod/run/vergelijk.py` | `venv/bin/python -I run/vergelijk.py out/engine_l2.json tuner_ex/regazzoni/model.json volwassene neonaat` |

`<scratch>` is
`/tmp/claude-0/-home-user-Cardiochirurgie-Simulator/836598d9-bef1-57d6-bc22-4d65fc006166/scratchpad`.

# Voor de andere chats

- **OK-chat:** zet 1.4 in `docs/rondes/ronde-11.md` (tekst, N14–N18, kijklijst, kleine keuzes, experts) en de regel
  van ronde 11 in het rondeplan op quasi-statisch; daarna 11.1 bouwen met `ronde-bouw`. Nieuwe aannames en vragen uit
  de eigen reeks.
- **IC-chat:** na 6b-A.5 `/ronde-criteria 6b-A.6` met 2.3 en 2.5 als invoer, daarna 6b-A.7 met 2.4. De twee subdoelen
  komen in `docs/tijdpad-R2.md` onder stap 2.
- **Overleg:** dit bestand staat op een branch zonder pull request. Samenvoegen is alleen docs.

## Modelwissels en verbruik

Deze chat draaide op Fable. Op 1 december zijn tien lezers tegelijk gestart; na ongeveer twintig minuten was de
verbruiksgrens van vijf uur bereikt. Vijf rapporten waren toen af (iMSTK, de IC-engine met de casussen, de
naald-weefselliteratuur, svZeroDSolver, Pulse); vijf lezers zijn afgebroken (de huidige weergave, de XPBD-controle, de
quasi-statische controle, de structuur van 6b-A, SOFA en de FEM-referentie). Van drie daarvan lagen de proeven al
klaar; die heb ik op 2 december zelf nagedraaid. De andere twee onderwerpen heb ik zelf gelezen, minder diep. Een
blinde tegenlezing van dit bestand is niet gedaan.
