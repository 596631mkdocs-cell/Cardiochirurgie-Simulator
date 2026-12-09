# Ronde 12 — Draad en knopen (OK-spoor)

Opgesteld 5 december 2026 op de branch `claude/stoic-hamilton-8qj6nu` (vanaf `ronde-11-2-randen`, `7ccdfe4`; de
proeven gebruiken de snede uit `scripts/dev/r11_2/`). Dit bestand bevat twee delen: **deel A** is een meting (geen
productcode), **deel B** zijn de criteria voor subdoel **12.1** (`docs/tijdpad-R2.md`: de draad als touw door het
steekkanaal). De subdoelen 12.2 en 12.3 komen hier later bij. Alle getallen zijn modelwaarden met placeholders; niets
hiervan is klinisch gevalideerd.

## Samenvatting

1. De draad kan de wondranden naar elkaar trekken, maar niet als touw van deeltjes (XPBD), zoals het rondeplan aannam.
   Met de echte massa van de draad komt er geen kracht aan (0,000 N waar de draadwet van ronde 7 0,500 N geeft); met
   een opgeschaalde massa hangt de kracht van de instelling af (−100 % tot +309 %) en geeft dezelfde beweging bij een
   andere beeldsnelheid een andere uitkomst (tot 0,2 N verschil).
2. Het voorstel is een **spandraad**: de draad is een pad door een paar knopen (de gaten en vier punten in het
   kanaal), elke stap is een evenwicht met het kussen van 11.1, zonder massa. Op het vaste kussen geeft hij de wet van
   ronde 7 terug (−0,3 % bij rustig trekken; het verschil is het weefsel dat meegeeft) en bij 10, 30, 60, 120 en
   1000 Hz dezelfde uitkomst tot op afronding (verschil hooguit 7e-15 N).
3. Spanning sluit de wond: een spleet van 2 mm is bij de steek dicht na 2,8 mm aantrekken (0,5 N aan het lange eind);
   4 mm naast de steek staat ze dan nog 1,2 mm open. De wanden gaan niet door elkaar.
4. Door het weefsel kan de draad in het kanaal niet: hij zit daar aan het weefsel vast en snijdt er alleen door via de
   grens van ronde 7 (3,5 N). **Plat over het oppervlak is het niet opgelost**: de route over het oppervlak houdt de
   draad zichtbaar boven het weefsel bij rustig bewegen (0,03 mm), maar geeft de druk op het oppervlak niet door, en
   die is dan zo groot als de spanning zelf. Op het losse kussen van 11.2 ontspoort de route.
5. Rekentijd: 2 tot 4 ms per stap van 1/120 s met één steek, in meetcode die niet is geoptimaliseerd. Drie steken aan
   één draad kosten 16 tot 22 ms per stap; dat past zo niet (12.3).
6. Vooruitblik 12.2: een worp is te herkennen aan de draaiing van het lange eind om het instrument (goed vanaf vijf
   meetpunten per slag), en een knoop als wrijvingselement op dezelfde draad laat een lus houden of slippen. Een knoop
   van deeltjes vraagt ruim 2000 deeltjes en ziet bij 100 mm/s zeven van de tien kruisingen niet.
7. Van jou: (1) spandraad in plaats van XPBD, (2) of T1 in 12.1 een wond krijgt die gaapt, (3) of de draad plat op
   het weefsel in 12.1 alleen eerlijk gelabeld wordt, (4) welke uitkomsten van ronde 7 mogen veranderen, (5) dat 12.1
   wacht op het weefsel bij de wond van 11.2. Het losse kussen van 11.2 geeft de draad veel mee: het uitsteekgat tilt
   1,8 mm bij rustig doortrekken.

---

# Deel A — De meting

## A1. Wat er gemeten is, en waarmee

Alles staat in `scripts/dev/r12/`, los van `apps/web/src/ok/`. De ruwe uitvoer staat in
`docs/rondes/ronde-12-meting/`; elk getal hieronder komt daaruit. Overzicht en commando's: `scripts/dev/r12/README.md`.
Elke proef stopt met foutcode 1 als een eigen controle faalt. De controles gaan over de spandraad; het touw van
deeltjes is gemeten, niet geëist.

**Het weefsel** (`weefsel.ts`). Het kussen van T1 uit het prototype van 11.2: 2904 knopen, cellen van 1 mm bij de
wond, E = 0,05 N/mm² (`or.kussen_e_n_mm2`), dikte 4 mm, een snede op z = 0. Twee varianten, zoals in beslispunt 1 van
11.2: **vast** (onderkant overal vastgelijmd) en **los** (6 mm aan weerszijden van de wond ligt los). De wond gaapt
0 of 2 mm; de gaping is een boekhouding (elke helft start de halve gaping van het midden, de wanden raken elkaar
eenzijdig en zonder wrijving).

**De steek.** Eén steek met de standaardnaald van T1 (`pp5_h13_rond`, draad 5-0): hap 3,5 mm (`or.bite_target_mm`),
kanaal op de boog van de naald (straal 4,14 mm). De draad hangt aan het weefsel in zes **draadknopen**: het insteekgat,
vier punten in het kanaal en het uitsteekgat. Elke knoop is een vlek van `or.tent_sigma_mm` (1,5 mm), dezelfde vorm als
de koppelingen van 11.1.

**De draad.** Uit het register: dikte 0,1245 mm, breeksterkte 3,92 N, sleep 0,3 N (`or.thread_drag_n`), snelheidsterm
0,01 N per mm/s, wrijving om de gatrand 0,3. Niet in het register en voor de meting gekozen (A320): rekstijfheid
24,3 N per eenheid rek (een elasticiteitsmodulus van 2000 N/mm²) en massa 1,1e-11 ton per mm (dichtheid 0,9 g/cm³).

**De drie rekenwijzen.**

| | Naam | Wat het is |
| --- | --- | --- |
| A | XPBD-touw | Ketting van deeltjes om de 0,5 mm met massa en snelheid; een stap is verdeeld in substappen. De draad loopt door de steek via zes ogen die langs de ketting kunnen schuiven. Wat het rondeplan aannam |
| B | Touw zonder snelheid | Dezelfde ketting en ogen, maar elke stap begint vanuit stilstand; het aantal iteraties bepaalt hoe dicht de stap bij een evenwicht komt |
| C | Spandraad | Geen deeltjes: een pad door de draadknopen. Tussen twee knopen een rechte overspanning die spanning draagt als ze langer is dan de draad erin. Per stap een evenwicht van draad en weefsel samen |

Bij alle drie geeft het weefsel onder de knopen mee met dezelfde compliantie, en geldt in de knopen dezelfde wrijving:
om een gatrand de kaapstanderwet van ronde 7 (bij A en B als Coulomb-wrijving uit de normaalkracht in het oog, wat
tot op de eerste orde hetzelfde is), in het kanaal de sleep van ronde 7, naar lengte verdeeld.

## A2. Het weefsel onder de draad (proef 0)

| Kussen | Stijfheid onder het uitsteekgat: omhoog / dwars op de wond / langs de wond (N/mm) | Spleet van 2 mm bij de steek dicht bij | Opstart (waarvan de maas ontbinden) |
| --- | --- | --- | --- |
| vast | 1,33 / 0,51 / 0,62 | 0,5 N per gat (4 mm ernaast nog 1,03 mm) | 0,7–0,8 s (0,4–0,5 s) |
| los | 0,17 / 0,27 / 0,36 | 0,25 N per gat (4 mm ernaast nog 0,63 mm) | 1,1–1,2 s (0,7 s) |

Het antwoord van de compliantie is in elke rij een evenwicht van de volle maas (rest hooguit 1,3e-13) en de wanden
gaan niet door elkaar. Twee dingen vallen op:

- **De draad maakt E tot een echte krachtschaal.** In 11.1 bepaalde E alleen hoe ver het kussen indeukt. Nu bepaalt
  hij hoeveel spanning een wond sluit en hoe ver een gat tilt als je doortrekt. E is een placeholder zonder bron
  (A260); dat weegt vanaf 12.1 zwaarder (V270).
- **Het lineaire bereik is op vóór de doorsnijgrens.** Bij 3,5 N per gat schuift een gat 4,4 mm (vast) of 5,6 mm
  (los) in een kussen van 4 mm dik. De krachten blijven die van de volle belasting, zoals in 11.1; de vervorming is
  daar niet meer geloofwaardig.

## A3. Rekenwijze C: de spandraad

### Tegen de draadwet van ronde 7 (proef 1)

Vrije staart; de hand trekt het lange eind een halve seconde door, onder een hoek β met het kanaal. Ronde 7 geeft dan
spanning = (sleep + snelheidsterm) · e^(µβ). De spandraad moet dat teruggeven; het verschil is wat het meegevende
weefsel aan de hoek verandert.

| Kussen | Snelheid | Spanning t.o.v. ronde 7 (acht richtingen) | Uitsteekgat getild | Newton-stappen per stap |
| --- | --- | --- | --- | --- |
| vast | 20 mm/s | −0,3 % (in het verlengde) tot −8,5 % (115° over de wond) | 0,01–0,35 mm | 3,4–4,3 |
| vast | 100 mm/s | −2,8 % tot −21,6 % | 0,09–0,76 mm | 3,9–4,5 |
| los | 20 mm/s | −8,2 % tot +5,1 % | 0,07–2,05 mm | 3,5–4,6 |
| los | 100 mm/s | −27,6 % tot +9,2 % | 2,9–4,8 mm | 4,4–9,4 |

- De eigen controle: in elke stap is de spanning precies de wet van ronde 7 bij de hoek van de **vervormde** stand
  (verschil kleiner dan 1e-8 N). Bij 90° naar de wond wordt de hoek op het vaste kussen 82,9° (20 mm/s) of 74,7°
  (100 mm/s): het gat draait mee met de trek, de last op de weefselbrug daalt 9 % en 22 %.
- Op het vaste kussen vond elke stap een evenwicht. Op het losse kussen bij 100 mm/s één van de 60 stappen niet (in
  één van de acht richtingen); de draad houdt dan zijn vorige stand en de stap meldt het.
- **Het losse kussen geeft veel mee.** In het verlengde van het kanaal tilt het uitsteekgat 1,83 mm bij 20 mm/s en
  4,35 mm bij 100 mm/s, alleen door de sleep van de draad. Dat is meer dan de dikte van het kussen toelaat om nog
  lineair te heten.

### Stilhouden en loslaten (proef 2)

- Stilhouden na het trekken: de spanning zakt in 5 s van 0,498 N naar 0,301 N. Het snelheidsdeel van de sleep valt
  weg en de draad kruipt terug tot wat de sleep bij stilstand houdt. Dat volgt uit de wet van ronde 7 als evenwicht
  gelezen (A326); of het zo voelt, is een vraag (V273).
- Loslaten: de spanning aan de hand is 0, in het kanaal blijft hooguit 0,135 N staan (de draad plakt), het uitsteekgat
  staat 0,010 mm van zijn rustplek.

### Beeldsnelheid en stapgrootte (proef 3)

Dezelfde beweging met de vaste stap van 11.1 (1/120 s, de stand van de hand ertussen geïnterpoleerd, plafond 12).

| Baan | 10 / 30 / 60 / 1000 Hz en de reeks 4/31/12/50/8 ms, verschil met 120 Hz | Eén beeld van 250 ms (afgekapt op 12 stappen) |
| --- | --- | --- |
| recht, 20 mm/s | spanning hooguit 7,2e-15 N, tilling hooguit 2,1e-15 mm | −1,9e-9 N |
| bocht (de trekrichting draait 90°) | 4,8e-2 N bij 10 Hz, 5,9e-3 bij 30 Hz, 1,2e-3 bij 60 Hz, 5,2e-6 bij 1000 Hz | 7,2e-3 N |

Op de rechte baan heeft elke stap dezelfde stand van de hand, welke beelden er ook zijn: de uitkomst is gelijk tot op
afronding. In de bocht verschilt de baan zelf: tussen twee beelden loopt de hand recht, bij 10 Hz is een bocht dus een
veelhoek. Dat is de regel van 11.1 (N1), geen eigenschap van de draad.

Andere stapgrootte, rechte baan: 60, 120, 240 en 1000 stappen per seconde geven alle vier 0,4983 N en 0,2493 mm.

### Wondranden (proef 4)

**Aantrekken.** Een pincet houdt de staart vast op 10 mm van het insteekgat; de andere hand trekt het lange eind over
de wond heen, 10 mm/s. Vast kussen, de wond gaapt 2 mm:

| Hand getrokken (mm) | Spanning lange eind / staart (N) | Spleet bij de steek (mm) | Spleet 4 mm ernaast (mm) | Brug uitsteek (N) |
| --- | --- | --- | --- | --- |
| 1 | 0,216 / 0,030 | 1,377 | 1,763 | 0,251 |
| 2 | 0,370 / 0,098 | 0,625 | 1,500 | 0,427 |
| 3 | 0,527 / 0,163 | 0,000 | 1,236 | 0,602 |
| 5 | 0,891 / 0,263 | 0,000 | 0,767 | 0,995 |
| 8 | 1,435 / 0,624 | 0,000 | 0,379 | 1,552 |

De spleet bij de steek is dicht na 2,83 mm trekken (los kussen: 3,33 mm). De spleet groeit nergens bij aantrekken, de
wanden gaan niet door elkaar (kleinste spleet boven −1e-8 mm) en het evenwicht van de volle maas klopt (rest hooguit
9,5e-14). Met een wond die al dicht ligt, drukt de draad de wanden op elkaar (36 wandparen in contact).

**De gelegde steek.** De draad als gesloten lus door de steek en bovenlangs over de wond; de lus wordt in stappen van
0,25 mm korter. Vast kussen: de spleet is dicht bij 3,5 mm inkorten, met 0,30 N in de lus en 0,44 N op de brug per gat;
4 mm ernaast staat ze dan nog 1,13 mm open. Los kussen: dicht bij 3,0 mm en 0,21 N.

### Door het weefsel (proef 5)

- **In het kanaal** kan de draad niet door het weefsel: de draadknopen zijn punten van het weefsel en bewegen ermee.
  Erdoor snijden kan alleen als gebeurtenis, bij de grens van ronde 7 op de last op de weefselbrug.
- **Het vrije eind over het oppervlak.** De hand legt het lange eind plat over het kussen en trekt het daarbij door.
  De rechte lijn van gat naar hand snijdt dan door het weefsel dat de draad zelf optilt. De spandraad heeft daarvoor
  een **route**: de kortste lijn die op of boven het oppervlak blijft, één stap achter het oppervlak aan.

| Kussen | Baan | Snelheid | Diepste punt onder het oppervlak: zonder route / met route (mm) | Druk op het oppervlak die niet wordt doorgegeven (N) | Spanning met route (N) |
| --- | --- | --- | --- | --- | --- |
| vast | over de wond | 20 mm/s | 0,76 / 0,03 | 0,31 | 0,81 |
| vast | over de wond | 100 mm/s | 1,10 / 0,00 | 3,13 | 1,83 |
| vast | over de wond | 500 mm/s | 1,21 / 1,10 | 0,70 | 1,50 |
| vast | over de wond | één beeld van 100 ms | 1,14 / 0,00 | 4,56 | 2,26 |
| vast | langs de wond | 20 mm/s | 0,19 / 0,01 | 0,22 | 0,68 |
| vast | langs de wond | 100 mm/s | 0,29 / 0,03 | 2,06 | 1,42 |
| los | over de wond | 100 mm/s | 1,15 / 0,90 | 3,74 | 2,23 |
| los | langs de wond | 100 mm/s | 0,03 / 10,88 | 12,69 | 5,15 |

Wat dit zegt:

- Zonder route ligt de draad tot 1,2 mm in het weefsel. Met route op het vaste kussen tot 100 mm/s hooguit 0,03 mm.
- De route is een tekenhulp met een prijs. De draad buigt over een bult en zou daar met **0,2 tot 4,6 N** op drukken;
  die druk krijgt het weefsel niet. Ze is van de orde van de spanning zelf. De bocht verhoogt bovendien de spanning
  via de kaapstanderwet (1,83 N met route tegen 1,22 N zonder, bij 100 mm/s).
- Bij 500 mm/s loopt de route te ver achter (1,10 mm).
- **Op het losse kussen ontspoort ze**: de draad tilt het weefsel, de bult duwt de route omhoog en niets drukt de bult
  terug. Uitkomst 10,9 mm "diepte" en 5,2 N spanning, terwijl elke stap een evenwicht meldt. Dat is een fout die er
  veilig uitziet; ze mag zo niet in de app.

De goede oplossing is dat een steunpunt een echte draadknoop wordt die op het weefsel drukt. Dat is niet gemeten. Een
nieuwe draadknoop kost 33 tot 51 ms aan opstart (proef 7), dus steunknopen moeten bij het maken van de steek klaar
staan (op de wondranden boven de steek), niet onderweg ontstaan.

### Rekentijd (proef 2, 3 en 7)

Node op de meetmachine; meetcode met volle matrices, niet geoptimaliseerd. De tijden wisselen per run.

| Steken aan één draad | Onbekenden | Opstart (ms) | ms per stap zonder / met route (traagste stap) | Newton per stap |
| --- | --- | --- | --- | --- |
| 1 | 18 | 764 | 2,56 / 2,97 (26) | 3,6 |
| 2 | 36 | 953 | 6,02 / 7,73 (42) | 4,0 |
| 3 | 54 | 1045 | 15,92 / 21,65 (106) | 3,9–4,2 |

- Eén steek: 2 tot 4 ms per stap van 1/120 s over de proeven heen (1,6 ms in proef 4, 4,3 ms in proef 2), dus 8 tot
  16 ms per beeld bij 30 beelden per seconde, bovenop de 3,0 ms
  van het kussen (11.1, N8). Dat is te veel om zo over te nemen; de bouw moet het meten in de build en omlaag brengen
  (de afgeleiden van de bocht worden nu met verschillen bepaald, en de route tast het oppervlak om de 0,25 mm af).
- Drie steken aan één draad passen niet in een stap van 8,3 ms. Voor 12.3 moet een gelegde steek uit de berekening
  kunnen (vastgezet als lus), of de oplosser moet ijl worden.
- De opstart per steek (0,3 s boven het ontbinden van de maas) valt op het moment dat de naald uit het weefsel komt.

### Wat de spandraad niet doet

- Geen massa, geen zwaai, geen slappe lus die valt: een stuk draad zonder spanning is een rechte lijn tussen twee
  knopen. Een losse draad die er als draad uitziet, vraagt een tekenlaag erbovenop; die draagt geen kracht.
- Geen buigstijfheid en geen torsie.
- De draad drukt niet op het oppervlak (zie hierboven) en raakt zichzelf niet.
- Het weefsel is lineair: boven ongeveer 1 mm verplaatsing van een gat zijn de krachten die van de volle belasting,
  de vorm is het niet meer.
- De oplosser vindt niet altijd een evenwicht (los kussen, 100 mm/s: 1 op 60 stappen in één richting; de route op het
  losse kussen: 10 van 22). Een stap wordt dan in tweeën gedeeld (hooguit vier keer); lukt het niet, dan houdt de
  draad zijn vorige stand en meldt de stap dat. In de reeks waarin 10 van de 22 stappen
  mislukten, kostte een stap gemiddeld 92 ms.
- Is de staart op, dan is er geen evenwicht meer. De bouw heeft daar een gebeurtenis of een grens voor nodig.

## A4. Rekenwijzen A en B: het touw van deeltjes (proef 2, 3, 4, 5)

Dezelfde trek als in A3 (in het verlengde van het kanaal, 20 mm/s, vast kussen). De wet geeft 0,500 N, de spandraad
0,498 N en 0,249 mm tilling.

| Rekenwijze | Massa × | Substappen × iteraties | Spanning aan de hand (N) | T.o.v. de wet | Getild (mm) | Grootste rek | ms per stap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A | 1 (echt) | 1 × 1 | 0,000 | −100 % | 0,000 | 98 % | 0,5 |
| A | 1 (echt) | 100 × 1 | 0,000 | −100 % | 0,000 | 106 % | 1,9 |
| A | 1e3 | 100 × 1 | 0,167 | −67 % | 0,111 | 63 % | 3,1 |
| A | 1e5 | 20 × 1 | 0,175 | −65 % | 0,130 | 19 % | 0,5 |
| A | 1e5 | 100 × 1 | 0,179 | −64 % | −0,222 | 3 % | 2,4 |
| A | 1e5 | 20 × 10 | 0,285 | −43 % | 0,128 | 3 % | 3,4 |
| A | 1e7 | 20 × 1 | 2,047 | +309 % | 0,367 | 11 % | 0,8 |
| B | 1e5 | 1 × 20 | 0,054 | −89 % | 0,027 | 104 % | 0,4 |
| B | 1e5 | 1 × 200 | 0,265 | −47 % | 0,117 | 87 % | 4,2 |
| B | 1e5 | 1 × 2000 | 0,508 | +2 % | 0,200 | 7 % | 36 |
| B | 1e6 | 1 × 2000 | 1,817 | +263 % | 0,545 | 8 % | 39 |

- **Met de echte massa komt er geen kracht aan.** Een stukje draad van 0,5 mm weegt 5,5e-12 ton. De kracht in een
  XPBD-verbinding is de correctie maal massa gedeeld door de stap in het kwadraat; bij deze massa is dat nul, hoe klein
  de stap ook is. De draad rekt bij de hand tot het dubbele en het weefsel merkt niets.
- **Met een opgeschaalde massa hangt de kracht van de instelling af.** De massa werkt dan als rekenhulp, niet als
  fysica: te licht en de kracht komt niet door, te zwaar en de traagheid van de draad trekt zelf aan het weefsel
  (+309 %). Er is geen instelling waarbij A binnen 10 % van de wet komt.
- **B gaat met genoeg iteraties naar hetzelfde antwoord als C** (+2 % in spanning bij 2000 iteraties, de tilling 20 %
  te laag), maar kost dan 36 ms per stap tegen 2 tot 4. Dat bevestigt dat ketting en ogen hetzelfde probleem
  oplossen als de spandraad, alleen veel trager.
- **Beeldsnelheid** (proef 3, rechte baan, waar elke stap dezelfde stand heeft): B met 200 iteraties verschilt tot
  1,3e-2 N tussen beeldsnelheden, A tot 0,22 N. Een verschil van 1e-15 in de invoer groeit uit, omdat plakken en
  glijden in een niet uitgerekende stap omslaan. Bij een andere stapgrootte loopt B van 0,10 N (60 per s) naar 1,47 N
  (1000 per s).
- **Wondranden** (proef 4, na 8 mm aantrekken; de spandraad geeft 1,435 N en een dichte spleet): B met 200 iteraties
  0,348 N en de spleet nog 0,77 mm open; B met 2000 iteraties 0,019 N; A met de echte massa 0,000 N en de spleet
  onveranderd 2,00 mm.
- **Door het weefsel** (proef 5): de deeltjes buiten de steek worden boven het oppervlak gehouden. Een deeltje komt
  hooguit 0,12 mm onder het oppervlak; een stukje tussen twee deeltjes 0,27 mm. Dat is beter dan de spandraad zonder
  route en vergelijkbaar met de route. De druk op het weefsel geeft ook dit touw niet door.

**Wat hier wel en niet uit volgt.** Dat de echte massa geen kracht doorgeeft en dat een niet uitgerekende stap geen
betrouwbare kracht heeft, hangt aan de rekenwijze. De glijdende ogen zijn mijn eigen uitwerking; bij het aantrekken
met twee handen ontspoorden ze eerst (de ogen liepen naar het eind van de ketting), tot ik de sprong van een oog per
iteratie begrensde. Een betere uitwerking van het oog kan B dichter bij C brengen; de prijs van 2000 iteraties per
stap verandert daar niet door.

## A5. Vooruitblik op 12.2 (proef 6)

**Een worp herkennen.** De hoek waarover het lange eind om de as van het instrument draait, geteld in slagen met
draairichting. Op gemaakte handbanen met 1 mm ruis:

| Baan | 120 / 60 / 30 Hz | 10 Hz |
| --- | --- | --- |
| één slag rechtsom of linksom, straal 6 mm, 0,6 s | herkend (0,98–1,01 slag) | herkend (6 punten per slag) |
| twee slagen (dubbele worp), 1,0 s | herkend (2,00–2,01) | herkend (2,02; 5 punten per slag) |
| driekwart slag (niet af) | geen worp (0,74–0,76) | geen worp |
| één slag krap om het instrument (straal 2 mm) | herkend (0,96–1,01) | herkend |
| één snelle slag in 0,15 s | herkend | **gemist** (2 punten per slag: 0,01 slag) |

De telling werkt vanaf ongeveer vijf meetpunten per slag. Een snelle slag bij een lage beeldsnelheid wordt gemist; dat
ligt aan de invoer, niet aan de telling, en de app moet het dan zeggen in plaats van "geen worp".

**De knoop als wrijvingselement.** Op de gesloten lus van proef 4 (wond dicht, 0,30 N in de lus) houdt de knoop een
spanning tot zijn houdkracht en laat daarboven draad door. De houdkrachten zijn verzonnen plaatshouders (A327, V274);
de proef laat het mechanisme zien, niet welke knoop wat houdt.

| Knoop | Houdkracht (verzonnen) | Sleep 0,30 N (ronde 7) | Sleep 0,05 N |
| --- | --- | --- | --- |
| enkele worp | 0,05 N | slipt 0,76 mm, wond blijft dicht | slipt 2,06 mm, **wond 1,01 mm open** |
| dubbele eerste worp | 0,20 N | slipt 0,09 mm, wond blijft dicht | slipt 0,06 mm, wond blijft dicht |
| twee gelijke worpen | 0,15 N | slipt 0,14 mm, wond blijft dicht | slipt 0,11 mm, wond blijft dicht |
| twee tegengestelde worpen | 3,92 N (draadsterkte) | houdt | houdt |

- Dezelfde draad kan dus een knoop dragen die houdt of slipt, en een geslipte knoop laat de wond weer open gaan.
- **Met de sleep van ronde 7 blijft de wond dicht zonder knoop**: de draad plakt in het kanaal (0,31 N) en houdt de
  wondranden zelf bij elkaar. Of dat bij 5-0 polypropyleen in huid klopt, is een vraag voor de chirurg (V271). Klopt
  het niet, dan moet de sleep bij stilstand omlaag, en dat verandert ronde 7.

**Een knoop van deeltjes** (rekensommen op de maten, geen simulatie van een knoop):

- Kruisen twee draden van 0,1245 mm, dan ziet een touw dat aan het eind van elke substap kijkt de kruising niet in
  70 % van de gevallen bij 100 mm/s met één substap, en in 94 % (één substap) of 76 % (vier substappen) bij
  500 mm/s.
  Vanaf 20 substappen ziet het ze alle.
- Een halve slag van de draad om zichzelf is 0,39 mm lang; een stukje touw is nu 0,5 mm. Zes stukjes per halve slag
  vraagt stukjes van 0,065 mm: 2301 deeltjes voor 150 mm draad, tegen 300 nu.

Een knoop die uit het touw zelf ontstaat, is daarmee geen haalbaar pad. Het voorstel voor 12.2 is: worpen tellen aan
de winding, de knoop als element op de spandraad met een houdkracht per knooptype uit het register.

## A6. Het voorstel

1. **Rekenwijze C, de spandraad**, voor alle krachten en gebeurtenissen van de draad. Zes draadknopen per steek, de
   wrijving van ronde 7, per stap een evenwicht met het kussen, dezelfde vaste stap als 11.1.
2. **Geen touw van deeltjes voor krachten.** Een losse draad die er als draad uitziet (slap, hangend) mag een
   tekenlaag zijn die niets terugzegt tegen het model; of die er in 12.1 komt, is een kleine keuze van de bouwer.
3. **De route over het oppervlak alleen als tekening**, op het kussen dat 11.2 kiest, met een grens op wat ze aan de
   spanning mag doen (criterium D7), en eerlijk gelabeld. Draad die op het weefsel drukt, komt als steunknoop in 12.2
   (de lus over de wondrand heeft dat nodig).
4. **12.2**: worpen tellen aan de winding om het instrument; de knoop als wrijvingselement met een houdkracht per
   knooptype.
5. **12.3**: een gelegde steek gaat uit de berekening (vastgezet als lus) zodat er steeds één steek wordt uitgerekend.

## A7. Bronnen

Geen publicatie nagelezen voor deze meting. De kaapstanderwet is een leerboekformule en stond al in ronde 7; de
draadwaarden komen uit het register (ronde 7 en 9, met hun eigen bronvermelding daar). Alles wat de meting toevoegt
(rekstijfheid en dichtheid van de draad, het aantal draadknopen, de verdeling van de sleep over het kanaal, de
houdkrachten van knopen) is **eigen modelkeuze, geen bron gecontroleerd**, vertrouwen laag (A320–A329).

---

# Deel B — Criteria voor 12.1: de draad door het steekkanaal

## Wat 12.1 wel en niet is

**Wel.**

- De draad van de lopende steek is een toestand in de simulatie: een pad door zes draadknopen van het weefsel, met
  een spanning per overspanning. Elke stap van 1/120 s is een evenwicht van draad en kussen samen.
- De draad trekt aan het weefsel: gaten schuiven, wondranden komen naar elkaar toe en drukken op elkaar.
- De gebeurtenissen van ronde 7 en 9 (doorsnijden, draadbreuk) vallen op de spanning en de brugbelasting van de
  spandraad.
- Paneel en debrief tonen de spanning aan de hand en de last op de weefselbrug uit dezelfde boekhouding, en zeggen
  wat niet gemodelleerd is.

**Niet.**

- Geen knoop en geen worpen (12.2). De simulatie legt de knoop nog zelf, na `or.pull_length_mm` doortrekken.
- Geen tweede steek aan dezelfde draad (12.3).
- Geen draad die op het weefsel drukt of zichzelf raakt; geen massa, zwaai of buigstijfheid.
- Geen nieuwe scoreregel of fout: wat er in de debrief bijkomt, is een meetwaarde.
- Geen wijziging van runlog, replay- of exportformaat zonder beslispunt (nu: geen voorzien).

## Eerst zelf gekeken

In `main` (`0838203`), `apps/web/src/ok/`:

- De draad is geen object. `threadLoad` (`sim.ts`, regel 366) rekent uit hoek en treksnelheid een spanning en een last
  op de weefselbrug; `pullStep` (regel 1893) volgt de zwaai van de naald in substappen en laat `draadbreuk` en
  `doorgesneden` vallen op het moment van de grens binnen de substap. Na 20 mm doortrekken (`or.pull_length_mm`)
  roept hij `completeStitch()` aan: de simulatie legt de knoop.
- De draad belast het kussen niet. De brugbelasting staat in `deform.bridge` en wordt alleen door `view.ts` gebruikt;
  in `kussen.ts` komt ze niet voor. Het weefsel beweegt dus niet als je aan de draad trekt.
- `threadPath()` (regel 795) geeft de lijn voor het tekenen: staart, kanaalpunten, het aanhechtpunt aan de naald. De
  staart is een vaste lengte, alleen voor het oog.
- In het register van T1 staat geen gaping; de wond ligt dicht.
- Nagespeeld in de meting met dezelfde `threadLoad`: 0,500 N bij 20 mm/s en 1,300 N bij 100 mm/s in het verlengde van
  het kanaal, 0,801 N en 2,083 N bij 90° (`docs/rondes/ronde-12-meting/proef1_wet7.txt`, kolom "spanning ronde 7").
- De criteria van 11.2 (pull request #51) zijn nog niet beslist; het weefsel bij de wond (vast of los) ligt open.

## Ontwerp in het kort

- `apps/web/src/ok/draad.ts` (nieuw): de spandraad van deel A als productcode, met het kussen van 11.1 (en de snede
  van 11.2) als weefsel. De zes draadknopen ontstaan als de naald uit het weefsel is, op het vastgelegde kanaal.
- Het kussen krijgt de draadkrachten als koppelingen erbij; andere lasten op het kussen (naald, pincet) verplaatsen de
  draadknopen mee. Dat is optellen, het kussen is lineair.
- Het lange eind zit aan de naald (het aanhechtpunt), de staart is vrij en heeft een lengte uit het register.
- De automatische knoop van ronde 7 blijft: na `or.pull_length_mm` wordt de steek afgemaakt zoals nu.

## Acceptatiecriteria

Tests in `apps/web/src/ok/ronde12.test.ts` (nieuw), tenzij anders vermeld. "Nu" is wat `main` geeft.

| | Criterium | Test | Nu |
| --- | --- | --- | --- |
| D1 | **Elke stap een evenwicht.** Na elke stap met de draad onder spanning is de rest van het evenwicht van de volle maas, met de draadkrachten erbij, kleiner dan 1e-8 N | `D1 evenwicht van draad en kussen` | de draad belast het kussen niet |
| D2 | **Ronde 7 komt terug.** Op een kussen dat niet meegeeft (de draadknopen vastgezet) zijn spanning en brugbelasting die van `threadLoad`, verschil kleiner dan 1e-6 N, bij 0°, 45° en 90° en bij 20 en 100 mm/s. Op het echte kussen zijn ze `threadLoad` bij de hoek van de vervormde stand (1e-8 N) | `D2 draadwet van ronde 7` | `threadLoad` rechtstreeks |
| D3 | **Dezelfde beweging, dezelfde uitkomst** bij 10, 30, 60, 120 en 1000 Hz en bij de reeks 4/31/12/50/8 ms: op een rechte trek spanning, brugbelasting en verplaatsing van het uitsteekgat gelijk binnen 1e-9; `draadbreuk` en `doorgesneden` in dezelfde stap met dezelfde getallen (les 2) | `D3 beeldsnelheid` | geldt voor ronde 7 sinds 10.0, zonder weefsel |
| D4 | **Spanning trekt de wondranden naar elkaar.** Op een testkussen met een wond die 2 mm gaapt: de spleet bij de steek daalt bij aantrekken en groeit nergens; ze is dicht (kleiner dan 0,01 mm) binnen 4 mm trekken; 4 mm naast de steek is ze dan nog open. De wanden gaan niet door elkaar (kleinste spleet boven −1e-8 mm), ook niet in een beeld van 100 ms (les 21) | `D4 wondranden` | het weefsel beweegt niet door de draad |
| D5 | **Een wond die dicht ligt** wordt door de draad op elkaar gedrukt: de aandrukkracht van de wanden stijgt met de spanning en is 0 zonder spanning | `D5 aandrukkracht` | bestaat niet |
| D6 | **In het kanaal kan de draad niet door het weefsel.** De draadknopen blijven op hun punt van de maas (afstand 0 tot op afronding) bij elke belasting; de draad verlaat het weefsel alleen via `doorgesneden`, op het moment van de grens binnen de stap (les 24) | `D6 kanaal` | de lijn van `threadPath` volgt het kanaal van ronde 7 |
| D7 | **Het vrije eind boven het oppervlak**, op het kussen dat 11.2 kiest: bij 20 en 100 mm/s en in één beeld van 100 ms ligt het diepste punt van de getekende draad hooguit 0,1 mm onder het oppervlak. De route verandert de spanning niet: krachten en gebeurtenissen komen uit de rechte overspanning (zo kan de bult van proef 5 de spanning niet opdrijven) | `D7 vrije eind` | de lijn loopt recht van gat naar naald |
| D8 | **Eerlijk gelabeld.** Ligt de draad onder spanning op het weefsel (de rechte lijn zou meer dan 0,1 mm onder het oppervlak komen), dan zegt het paneel "draad ligt op het weefsel: de druk op het weefsel is niet gemodelleerd" en noemt de debrief het. De melding verdwijnt als de toestand eindigt (les 5, 15, 25) | `D8 label draad op weefsel`, end-to-end in `e2e/run.mjs` | geen melding |
| D9 | **Geen evenwicht is zichtbaar.** Vindt een stap geen evenwicht, dan wordt hij opgedeeld; lukt dat niet, dan houdt de draad zijn vorige stand, telt een teller en zegt het paneel het. In de referentieruns en in het raster van D12 gebeurt dat nul keer (les 3) | `D9 stap zonder evenwicht` | bestaat niet |
| D10 | **Stilhouden en loslaten.** Stilhouden: de spanning zakt naar de wet bij stilstand en niet lager. Loslaten: de spanning aan de hand is 0, in het kanaal blijft hooguit de helft van de sleep staan, het uitsteekgat komt binnen 0,05 mm van zijn rustplek | `D10 stilhouden en loslaten` | de spanning volgt de afgevlakte treksnelheid |
| D11 | **Wat het paneel toont, telt de debrief.** Spanning aan de hand, last op de weefselbrug en de piek per steek komen uit de spandraad, onafgerond, dezelfde getallen in paneel, melding en debrief (les 1, 28) | `D11 één boekhouding` | uit `threadLoad` |
| D12 | **Elke toestand heeft een uitgang.** Een raster van bewegingen van het lange eind (acht richtingen, 5 tot 500 mm/s, sprongen van één beeld, terugkeren, loslaten en weer pakken): geen NaN, geen stap zonder evenwicht tot 100 mm/s, de steek eindigt in knoop, `draadbreuk` of `doorgesneden` (les 29) | `D12 raster` | – |
| D13 | **De staart raakt niet op** vóór de automatische knoop: de staartlengte uit het register is groter dan `or.pull_length_mm` plus wat het weefsel meegeeft; het register weigert een kleinere waarde (les 11, 16) | `D13 staart`, `packages/parameters` | de staart is een tekening |
| D14 | **Andere lasten bewegen de draad mee.** Een pincet of naald die naast de steek op het kussen drukt, verplaatst de draadknopen; de spanning verandert mee en D1 blijft gelden | `D14 andere lasten` | – |
| D15 | **Wat mag veranderen, ligt vooraf vast** (les 17). Runs zonder doortrekken geven dezelfde export, byte voor byte. In runs met doortrekken veranderen alleen de velden op de lijst van beslispunt 4. De lijst wordt bij het begin van de bouw per test uitgeschreven, zoals N5 in 11.1 | `ok_r10_referenties.ts`, `ronde7.test.ts` | – |
| D16 | **Andere uitkomst, andere modelversie** (les 27): de modelversie van de OK gaat omhoog en oude runs spelen met hun eigen versie na | `D16 modelversie` | – |
| D17 | **Register.** Elke nieuwe waarde (rekstijfheid van de draad, staartlengte, aantal draadknopen per kant) staat in `packages/parameters/data/` met bron of "aanname", bereik, `placeholder`; delers zijn positief (les 11); een structurele constante heeft een naam en uitleg (les 12) | `packages/parameters`, ESLint | – |
| D18 | **Rekentijd gemeten in de build.** `sim.update` per beeld tijdens het doortrekken, met `scripts/dev/r11_fysica_ok.mjs` uitgebreid: gemiddeld, mediaan en p95, met en zonder draad om en om. Geen drempel op wat de machine bepaalt (les 30); wel de eis dat een stap van de draad in de mediaan minder dan de helft van 8,3 ms kost op de meetmachine, anders stopt de bouw en komt er een beslispunt | probe, in het verslag | 3,0 ms per beeld voor het kussen (11.1) |
| D19 | **Elke test kan rood worden** (les 6, 26): per criterium een mutatie die de test laat falen, genoemd in de pull request | pull request | – |

## Vooraf door experts vast te leggen

Tot een expert antwoordt, zijn dit aannames en blijven de waarden placeholder.

| | Vraag | Waarvoor |
| --- | --- | --- |
| V270 | Hoeveel spanning sluit een huidwond van 2 mm bij één steek, en hoe ver tilt de huid als je een 5-0 draad doortrekt? Het model zegt 0,3 tot 0,5 N en 0,25 mm (vast) of 1,8 mm (los) | de krachtschaal E, D4 |
| V271 | Blijft een wond dicht door de wrijving van de draad alleen, zonder knoop? In het model wel (sleep 0,3 N) | sleep bij stilstand, 12.2 |
| V272 | Hoeveel rekt 5-0 polypropyleen bij 1 N (bron gezocht)? | rekstijfheid, D17 |
| V273 | Zakt de spanning als je stilhoudt, en hoe snel? | D10 |
| V275 | Met hoeveel kracht trekt een chirurg een steek aan, en wanneer is het te strak? | D5, een latere scoreregel |

## Beslispunten

1. **Spandraad in plaats van XPBD.** Het rondeplan zegt "de draad als echt touw (XPBD)". De meting zegt dat een touw
   van deeltjes de kracht niet betrouwbaar doorgeeft (A4). *Voorstel:* de spandraad (A6). *Kies je niets:* 12.1 wordt
   niet gebouwd.
2. **Wat de cursist in T1 ziet.** De wond van T1 ligt dicht; "wondranden naar elkaar" is daar een aandrukkracht en
   een gat dat schuift, geen spleet die sluit. *Voorstel:* T1 blijft zoals het is; de spleet die sluit wordt in 12.1
   bewezen op een testkussen (D4) en komt voor de cursist in T3 (12.3). *Anders:* T1 krijgt een wond die 2 mm gaapt;
   dat verandert de taak en de referentieruns van T1. *Kies je niets:* het voorstel.
3. **Draad plat op het weefsel.** De druk van de draad op het oppervlak is niet gemodelleerd en is dan zo groot als
   de spanning (proef 5). *Voorstel:* in 12.1 alleen tekenen en eerlijk labelen (D7, D8); steunknopen die drukken
   komen in 12.2, waar de lus over de wondrand ze nodig heeft. *Anders:* nu al in 12.1; dat is ongemeten ontwerp en
   maakt 12.1 ruwweg anderhalf keer zo groot. *Kies je niets:* het voorstel.
4. **Wat van ronde 7 mag veranderen.** Het weefsel geeft mee, dus de hoek om de gatrand wordt kleiner: op het vaste
   kussen −0,3 % tot −9 % in spanning bij 20 mm/s en tot −22 % bij 100 mm/s. `draadbreuk` en `doorgesneden` vallen
   daardoor later of niet. *Voorstel:* dat mag: de definities van ronde 7 blijven, toegepast op de vervormde stand;
   spanning, brugbelasting, pieken en het moment van die twee gebeurtenissen mogen veranderen, verder niets (D15).
   *Anders:* de sleep zo bijstellen dat de oude getallen terugkomen; dan klopt de draad niet meer met het weefsel.
   *Kies je niets:* het voorstel.
5. **Volgorde: eerst het weefsel bij de wond.** 12.1 bouwt op de snede van 11.2 en op de keuze vast of los
   (beslispunt 1 van 11.2). Op het losse kussen tilt het gat 1,8 mm bij rustig doortrekken en 4,3 mm bij 100 mm/s, en
   ontspoort de route. *Voorstel:* 12.1 wordt gebouwd na 11.2a; de chat van 11.2 krijgt deze meting mee, en ik raad
   voor dat punt **vast** aan, of los met een smallere strook, tot V270 beantwoord is. *Kies je niets:* 12.1 wacht op
   11.2a en neemt het kussen dat daar gekozen wordt.

## Kleine keuzes, door de bouwer gemaakt

| Keuze | Reden |
| --- | --- |
| Zes draadknopen per steek (gaten en twee punten per kant) | Genoeg om de bocht van het kanaal te volgen; de richting bij het gat komt uit de eerste twee koorden (anders 12° fout in de hoek) |
| Wrijving in de bochten van het kanaal 0, de sleep naar lengte verdeeld | Zo komt de wet van ronde 7 precies terug |
| De route één stap achter het oppervlak, niet tot ze stilstaat | Uitrekenen tot ze stilstaat vond plat over het losse kussen in tientallen stappen geen evenwicht (eerdere run; die uitvoer is niet bewaard) |
| Plakken of glijden: één knoop per ronde wisselen, vanuit een evenwicht | Alle overbelaste knopen tegelijk laten glijden gaf patronen zonder evenwicht |
| Stap opdelen in tweeën, hooguit vier keer; daarna de vorige stand houden | Een grens die tegenhoudt of een gevolg heeft (les 3); zichtbaar via D9 |
| De staart is vrij en lang genoeg; geen nieuwe fout "staart doorgetrokken" | Een nieuwe fout raakt score en export; dat is buiten 12.1 |
| De automatische knoop van ronde 7 blijft tot 12.2 | Anders is er in 12.1 geen einde van de steek |
| Het touw van deeltjes is in proef 3 tot 5 met één of twee instellingen gemeten | De volledige reeks staat in proef 2; de andere instellingen gaven daar geen bruikbare kracht |

## Modelwissels

De gebruiker heeft deze sessie zelf op Fable gezet (effort High). De subagent `fysica-ontwerper` is niet ingezet: het
ontwerp van de spandraad, het touw en de proeven is in de sessie zelf gemaakt. Geen tegenlezing: dit is een meting met
criteria, geen gebouwd subdoel.

## Stand en vervolg

- Deel A en de criteria van 12.1 staan in één pull request met alleen docs en scripts (review: de CI).
- Na de beslispunten en na 11.2a: `ronde-bouw 12.1`. De lijst van D15 wordt dan eerst per test uitgeschreven.
- De criteria van 12.2 volgen als 12.1 gebouwd is; A5 is de opzet.
