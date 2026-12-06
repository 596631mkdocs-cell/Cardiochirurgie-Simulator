# Ronde 11.2 — voorstel van de fysica-ontwerper: snede, greep en eversie

Meting van 3 december 2026 op de branch `ronde-11-2-randen`. Geen productcode: alles staat in `scripts/dev/r11_2/`.
Elke waarde hieronder is een **placeholder** (eigen modelkeuze, geen bron gecontroleerd). Er is geen publicatie
nagelezen; neem dus geen bron op bij dit voorstel. Tijden zijn van Node op deze meetmachine, waar één substitutie op
de maas van 11.1 (6300 vrijheidsgraden, band 236) 3,1 ms kost (`proef8_tijd.ts`).

## 1. Wat ik zag

`proef1_snede.ts` bouwt het kussen van T1 opnieuw op uit het register (zelfde rooster, zelfde ontbinding) en geeft
zonder snede de meting van de bouwer terug: til 1 mm → 1,43 N, kleinste volume 0,862, oppervlak +1,89 mm, overkant
+1,44 mm (bouwer: 1,44 N; 0,862; +1,89; +1,45).

| Maas | Kracht bij 1 mm til (N) | Overkant (mm) | Kleinste volume bij 3 mm til |
| --- | --- | --- | --- |
| 11.1, zonder snede | 1,43 | +1,44 | −0,052 |
| snede door en door, bodem vast | 0,68 | 0,00 | 0,043 |
| snede, onderste laag 20× slapper | 0,10 | 0,00 | 0,810 |
| snede, bodem los over 6 mm per kant | 0,05 | 0,00 | 0,953 |

## 2. Drie verklaringen, en de meting die ze scheidt

1. **De overkant komt mee omdat de maas geen snede heeft.** Meting: knopen op z = 0 verdubbelen. Uitkomst: overkant
   0,00 mm, tilkracht gehalveerd. Bevestigd.
2. **Het oppervlak gaat 1,9× de til omdat het vlekje het gemiddelde over de houddiepte en over de Gaussische vlek
   oplegt, niet de knoop onder het midden.** Meting: hetzelfde met een vlekje aan het oppervlak: 1,59× in plaats van
   1,89×; met snede 1,93×. Het is dus de definitie van het vlekje, geen zwelling. Voor een greep is een Gaussisch
   vlekje over de diepte de verkeerde koppeling: de greep krijgt eigen rijen (deel 3.3).
3. **Bij 3 mm is "het lineaire model op de grens".** Twee mogelijke oorzaken: de lineaire rekenwijze (rotatie wordt
   afschuiving) of het weefsel zelf (4 mm dik, overal vastgelijmd). Meting: dezelfde greep corotationeel uitgerekend
   (`proef2_eversie.ts`). Op het kussen met de bodem vast convergeert ook corotationeel bij 90° niet (kleinste volume
   0,10 met één stijfheid, −0,04 met de onderlaag slap); met de bodem los convergeert het en blijft het heel
   (0,21–0,50). **Beide** spelen dus: de rekenwijze én het weefsel. Een kussen van 4 mm dat overal vastzit, haalt met
   geen enkele rekenwijze 90°; 60° haalt alleen corotationeel nog net (kleinste volume 0,21 bij 1,07 N). Met de
   herbouw kost 30° daar al 0,9 N en klappen vanaf 45° cellen om (`proef5_herbouw.ts stijf`).

## 3. Het voorstel

Kort: **de maas krijgt een snede en een losse strook; het pincet pakt de rand met zes koppelingen; de lineaire
oplossing blijft (één ontbinding, geen iteraties), en de vorm wordt uit rotatie en rek herbouwd. De naald blijft
rekenen op het rustende kussen van 11.1, in het plaatselijke stelsel van het weefsel waar ze aangrijpt.** Zonder greep
is alles letterlijk 11.1.

### 3.1 De snede

- Knopen op z = 0 verdubbelen voor x strikt binnen de wondlengte en van het oppervlak tot de snedediepte; de knopen
  op het scheurfront en aan de uiteinden blijven enkel. Cellen aan de kant z < 0 nemen de kopie (`maas.ts`,
  `WondMaas`). Vlekjes zijn zijde-bewust: knopen aan de overkant van de snede horen er niet bij, een randknoop telt
  voor een halve cel (`WondMaas.patch`).
- Kosten: +104 knopen, band 236 → 251, ontbinden 417 → 442 ms (met losse bodem: band 293, 731 ms). Eén keer per
  taak, gedeeld zoals `meshFor`.
- **Het weefsel is het echte beslispunt.** Kantelen langs een scharnierbaan (scharnier 3 mm achter de greep), vorm
  herbouwd, `proef5_herbouw.ts`:

  | Weefsel | Heel tot | Kleinste / grootste volume bij 60° | bij 90° | Kracht bij 60° / 90° (N) | Kanteling van de rand 2 mm naast het pincet bij 60° / 90° | Rooster van 120 standen heel |
  | --- | --- | --- | --- | --- | --- | --- |
  | 11.1 met snede, bodem vast | 30° (0,28) | −0,54 / 2,62 (13 omgeklapt) | −1,71 (54) | 1,81 / 2,71 | 17° / 27° | 17 |
  | onderste laag 20× slapper | 60° | 0,62 / 3,08 | −1,01 (5) | 0,23 / 0,35 | 27° / 35° | 67 |
  | 4 mm, bodem los over 6 mm | 90° | 0,67 / 1,35 | 0,36 / 1,62 | 0,23 / 0,35 | 37° / 53° | 89 |
  | wand 2 mm, bodem los over 6 mm | 90° | 0,82 / 1,28 | 0,61 / 1,62 | 0,07 / 0,10 | 44° / 65° | 108 |

  Voorstel: **4 mm, bodem los over 6 mm aan elke kant van de wond** (nieuw: `or.wond_los_mm` 6, `or.wond_diepte_mm`
  = dikte, `or.wond_lengte_mm` 42 = de getekende balk), omdat de dikte van T1 dan blijft. De dunne wand evertert
  ruimer, maar is een ander weefsel en hoort bij een eigen taak. Dit is een vraag voor de chirurg (deel 5).
- **Contact tussen de wanden** (`proef7_contact.ts`): per knopenpaar op de snede binnen 6 mm van de greep één
  eenzijdige koppeling (spleet u_B,z − u_A,z ≥ 0), met K⁻¹c vooraf. Per stap alleen een klein stelsel met een actieve
  set. Gemeten op 4 mm los: overlap 0,30 / 0,38 / 0,24 mm bij 15° / 30° / 45° → 0,00; de rand 1,5 mm over de wond
  geduwd 1,79 → 0,01 mm; 13–28 actieve paren, 2–3 rondes, 0,1–0,7 ms per stap. Vooraf 48 paren × 7,4 ms = 0,36 s en
  2,9 MB. Het contact werkt op het lineaire veld; na het herbouwen blijft hooguit 0,04 mm overlap.
- De losse strook heeft geen tafel onder zich. Alleen de greep kan haar omlaag duwen (de naald rekent op de maas van
  11.1). Voorstel: de bewaking (3.3) telt een bodemknoop onder het tafelvlak als "te ver". Niet gemeten.

### 3.2 Grote rotatie

Dezelfde greep (star vlekje van 12 knopen, til 1 / 2 / 3 mm bij 30° / 60° / 90°), vier rekenwijzen, `proef2_eversie.ts`.
Verschil = grootste afstand van een knoop tot de corotationele oplossing, binnen 6 mm van de greep.

| Weefsel | Rekenwijze | 30°: kleinste–grootste volume; verschil | 60° | 90° |
| --- | --- | --- | --- | --- |
| wand 2 mm, los | lineair (11.1) | 0,93–1,34; 0,16 mm | 0,98–2,30; 0,60 | 0,97–3,97; 1,25 |
| | lineair + draai per knoop | 0,74–1,14; 0,10 | 0,47–1,62; 0,38 | 0,35–3,98; 1,21 |
| | **lineair + herbouw** | 0,80–1,09; **0,04** | 0,65–1,21; **0,16** | 0,53–1,28; **0,51** |
| | corotationeel (referentie) | 0,82–1,07 | 0,67–1,15 | 0,50–1,24 |
| 4 mm, los | lineair + draai per knoop | 0,70–1,16; 0,15 | 0,39–2,01; 0,77 | −0,04–4,43; 2,25 (1 omgeklapt) |
| | **lineair + herbouw** | 0,75–1,07; **0,05** | 0,55–1,17; **0,24** | 0,22–1,27; **0,70** |
| | corotationeel (referentie) | 0,77–1,08 | 0,56–1,15 | 0,21–1,22 |

- **Lineair zoals 11.1** zwelt: een cel bij de greep wordt bij 90° vier keer zo groot (1 + ω² voor een starre draai).
- **Corotationeel** geeft de goede vorm maar valt af op rekentijd: 39–146 Newton-stappen per 30°, elk 0,5–0,9 s
  (opnieuw ontbinden): 24–78 s per 30°. Met de vaste ontbinding van de ruststand divergeert het na 3–17 iteraties
  (17–24 ms per iteratie), of het is na 300 iteraties niet geconvergeerd, al bij één graad verder vanaf 30°. Dat is een factor 1000 boven het budget, en het is een iteratie met geheugen
  (risico voor B8).
- **Een gereduceerd model** (scharnierende strook met een verzonnen gewichtsveld) is niet gebouwd: het zou de vorm
  schilderen in plaats van uitrekenen, en de herbouw haalt de referentie al.
- **Lineair + herbouw** (`herbouw.ts`) is het voorstel. De lineaire oplossing u levert per tetraëder ∇u = ε + ω
  (symmetrisch + scheef). De getekende vorm krijgt per tetraëder F = exp(ω)·(I + ε): de echte rotatie met dezelfde
  rek. De knoopposities zijn de kleinste-kwadratenoplossing van ∇x = F: één scalair Poisson-stelsel per coördinaat
  met een vaste ontbinding (2490 knopen, band 97, 54 ms bij de start). Het gewogen midden van de greep wordt daarbij
  op de plek van het pincet gezet. Geen iteraties, geen geheugen: een toestandsfunctie van de stand van het pincet.
- Het doel van de greep in het lineaire model is u* = R̃(w)⁻¹·t met R̃(w) = ∫₀¹ exp(s·[w]×) ds, w de rotatievector en t
  de verplaatsing van het pincet sinds het sluiten. Voor een scharnierbeweging is dat precies de gelineariseerde
  rotatie, dus zonder rek in het deel dat star meedraait.
- **Draai per knoop** (x = X + R̃(w_i)·u_i, twintig regels) is de terugvaloptie: tien keer goedkoper, maar cellen naast
  het pincet zwellen 2–4× bij 60–90° en buiten een nette baan tot 16–26×.

### 3.3 Vastpakken en loslaten

- **Greep = zes koppelingen** op een vlekje knopen van één rand (`greep.ts`): de gewogen gemiddelde verplaatsing (3)
  en de kleinste-kwadratenrotatie ω = J⁻¹ Σ wᵢ rᵢ × uᵢ (3). Het vlekje: Gaussisch langs de wond (σ 1 mm), van de rand
  2 mm het weefsel in, 2 mm diep (nieuw: `pincet.greep_sigma_mm`, `pincet.greep_hap_mm`, `pincet.greep_diepte_mm`).
  36 knopen. Het pincet legt dus ook het kantelen op: een dicht pincet is een klem.
- **Bij het sluiten** worden de zes rijen gemaakt, elk met hun volledige oplossing K⁻¹c: 50–80 ms, één keer per greep.
  Spreid dat over de beelden waarin het pincet dichtgaat (één rij per beeld) of neem één lang beeld. Daarna kost een
  stap **geen substitutie**: λ = S⁻¹·doel (6 × 6), het veld is Σ λ_q·v_q.
- Het pincet pakt als het sluit met het werkpunt binnen de hap van een wondrand, op of onder het oppervlak. Staat er
  op dat moment een deuk van het drukkende pincet, dan begint t bij die deuk, zodat het weefsel niet verspringt.
- **Loslaten** (openen): λ = 0, het weefsel staat in dezelfde stap terug (quasi-statisch, geen naveren; zo labelen).
- **Uitschieten**: boven een houdkracht (nieuw: `pincet.weefsel_houdkracht_n`) laat het weefsel los, met een melding
  en een telling; het moment wordt binnen de stap geïnterpoleerd zoals N13. Let op: de krachten in dit model zijn
  0,1–0,6 N op het losse kussen. Een grens van 2 N (beslispunt 18 van ronde 10) wordt dan nooit gehaald. De schaal
  hangt aan `or.kussen_e_n_mm2`, dat tot nu toe alleen de vorm bepaalde (A262): die aanname moet worden aangevuld.
- **Bewaking**: komt een cel in de herbouwde strook onder `or.kussen_min_volume`, of een losse bodemknoop onder het
  tafelvlak, dan schiet het weefsel ook uit het pincet ("verder dan het model kan tonen"), eerlijk gemeld. Op het
  losse kussen van 4 mm is dat buiten de gewone banen: op de plaats 60–90° kantelen zonder te tillen, of 5 mm tillen
  bij 90° (31 van 120 roosterstanden).
- **Overdracht aan de naald.** Laat het pincet los terwijl de naald in de vastgehouden rand zit, dan zou de wet van
  ronde 7 het gat laten scheuren (2 mm optillen = 3 N op een vastgelijmd kussen), terwijl de losse rand in dit model
  0,1–0,3 N weegt. Voorstel: de rand blijft dan in de stand van het loslaten aan de naald hangen tot de naald die
  rand verlaat, en de greepkracht van dat moment telt bij de zijwaartse last van dat gat. Niet gebouwd; modelkeuze.

### 3.4 De naald op het verplaatste oppervlak

- **A266 blijft, met één toevoeging.** Elke naaldlast wordt alleen uitgelezen, op de maas van 11.1, ongewijzigd. Nieuw
  is alleen het stelsel waarin de last wordt uitgedrukt: het plaatselijke stelsel van het weefsel zoals het pincet het
  houdt. Per last één stelsel: de punt in het stelsel van haar druk- of uitsteekpunt, elk gat in het stelsel van dat
  gat. Het stelsel is een plek (x_f van het materiaalpunt) en drie assen uit de raakvlakken van het herbouwde
  oppervlak (langs de wond, de normaal, dwars). De naaldpose gaat star mee terug:
  c_M = X_s + Qᵀ·(c − x_f(X_s)), het naaldvlak gedraaid met Qᵀ (yaw en roll via `frameAngles`).
- In materiaalcoördinaten is het kussen vlak en in rust: hoogte, hoek, wegglijden, afstand tot de rand, diepte,
  prik- en scheurwet zijn die van ronde 7. Zonder greep is Q = I en wordt de stap overgeslagen: bitgelijk.
- De weg terug van een punt in de ruimte naar het rustkussen is een vaste-punt-iteratie met een vast aantal rondes
  (zodat naspelen hetzelfde geeft): na 4 rondes 2e-5 / 4e-3 / 9e-2 mm bij 30° / 60° / 90°, na 10 rondes
  4e-12 / 3e-7 / 3e-4 mm (`proef6_naald.ts b`).
- Wat de speler ervan merkt (wand 2 mm los, scharnier 3 mm, insteek op 2 mm van de rand, 1,5 mm naast het pincet):

  | Pincet gekanteld | Oppervlak bij de insteek: plek (y; z) | Kanteling | Naald recht omlaag: hoek met het oppervlak |
  | --- | --- | --- | --- |
  | 30° | +0,98; −2,56 | 28° | 62° |
  | 60° | +1,60; −3,51 | 58° | 32° (prikkracht × 1,9) |
  | 90° | +1,72; −4,62 | 91° | 1° (glijdt weg) |

  Wie evertert, moet de naald dus meedraaien om loodrecht te blijven: dat is het leerdoel.
- **Tekenen.** x = x_f(X) + R_f(X)·u_n(X): de vorm van het pincetveld plus de naalddeuken van 11.1, gedraaid met de
  plaatselijke rotatie. Zonder greep is dat X + u_n: de tekening van 11.1. De overgang bij sluiten en openen is
  continu (de greep begint bij t = 0).
- **Tegendruk (het drukkende pincet, 10.3)** past in dezelfde functie: de deuk van `pincet0/1` op de plek van de
  naald is S_NP·λ_P (alleen inproducten van kernen die er al zijn). Niet gemeten; eigen criterium of eigen subdoel.
- **Geen verstijving in 11.2.** De stijfheid onder de naald met de rand vastgehouden, gedeeld door alleen
  (`proef6_naald.ts a`, pincet op 1,5 / 3 / 5 / 8 mm): punt × 1,75 / 1,19 / 1,03 / 1,00 op het vaste kussen, maar
  × 6,6 / 2,9 / 1,6 / 1,15 op het losse en × 14,5 op de dunne wand. Als factor op de wet van ronde 7 zou dat de naald
  bij aanraken laten prikken; in absolute zin is de vastgehouden losse rand (0,57 N/mm) nog slapper dan het
  referentiekussen (0,80 N/mm). Dat vraagt eerst een meting op een kussen.

### 3.5 Wat meetbaar is

| Maat | Definitie | Waarom robuust |
| --- | --- | --- |
| Eversiehoek bij het pincet | de component van w langs de wondrichting | invoer van de greep, exact |
| Eversiehoek bij de insteek | hoek tussen de normaal van het plaatselijke stelsel en ŷ, in het vlak dwars op de wond, op het moment van prikken | uit de raakvlakken over één cel, dus een gemiddelde over 1 mm |
| Randtil | y van x_f op de randknoop bij de insteek; en het maximum langs de wond | positie, geen afgeleide |
| Kracht en moment van het pincet | \|λ₁..₃\| (N) en \|λ₄..₆\| (N·mm), per stap, maximum per poging | multipliers van het evenwicht, toestandsgrootheid |
| Insteekhoek ten opzichte van het weefsel | de hoek van ronde 7, in materiaalcoördinaten | dezelfde code als nu |
| Greepduur, aantal grepen, uitschieten | gebeurtenissen met een geïnterpoleerd moment | gelijk bij elke beeldsnelheid |

De twee eversiehoeken zijn niet hetzelfde getal: de greep legt het gemiddelde over haar vlekje op (2 mm diep), het
oppervlak ernaast kan verder kantelen. Op het losse kussen van 4 mm is het oppervlak bij de greep 76° bij een pincet
op 60° en 120° bij 90°; op de wand van 2 mm 63° en 98°. Noem in de debrief daarom welke van de twee het is.

### 3.6 Stabiliteit, beeldsnelheid en rekentijd

- Toestandsfunctie: dezelfde stand twee keer gerekend verschilt 0 mm; stilstaan kan geen energie toevoegen; na
  loslaten is u = 0 in dezelfde stap.
- B8 (`proef6_naald.ts e`): dezelfde handbeweging bij 10, 30, 60, 120, 1000 Hz en de reeks 4/31/12/50/8 ms: uitschieten
  op 1,65144 s bij alle zes (verschil 0,000 ms), de vorm bij 60° gelijk op 9e-14 mm. Bij de onregelmatige reeks 8e-3 mm:
  daar valt de knik van de hand tussen twee beelden, dus de hand zelf is anders bemonsterd (zelfde voorbehoud als de
  gebogen baan in ronde 11).
- Rekentijd per stap tijdens een greep (prototype, niet geoptimaliseerd):

  | Onderdeel | ms |
  | --- | --- |
  | λ van de greep (6 × 6) en het contact (actieve set) | 0,1–0,7 |
  | pincetveld uit zes oplossingen (hele maas) | 0,22–0,28 |
  | herbouw in de strook aan de kant van de greep (\|x\| ≤ 10,5, z van −7 tot +1: 620 knopen, 2520 tetraëders) | 0,8 |
  | herbouw in de strook aan beide kanten (\|z\| ≤ 7: 1080 knopen, 4410 tetraëders) | 1,6–2,0 |
  | herbouw van de hele maas (ter vergelijking) | 4,4–4,9 |
  | draai per knoop + volumes, hele maas (terugvaloptie) | 1,0–1,4 |

  Samen ongeveer 1,2–1,8 ms per stap, 2,4–3,6 ms per beeld van 60 Hz, bovenop 11.1 (per stap gemiddeld 1,49 ms en p95
  4,08 ms volgens de bouwer). Gemiddeld past dat binnen 8 ms per beeld (ongeveer 5,4–6,6 ms); de p95 van 11.1 alleen zit al op de grens.
  Zonder greep: 0 ms extra.
- De strook wijkt 0,12 mm (60°) tot 0,26 mm (90°) af van de herbouw op de hele maas, omdat de rand van de strook
  X + u houdt (`proef9_strook.ts`). Eén kant of beide kanten van de wond maakt geen verschil. Smaller langs de wond
  kost meer: \|x\| ≤ 8 geeft 0,28 / 0,61 mm, \|x\| ≤ 6 geeft 0,51 / 1,13 mm, want de kanteling loopt langs de wond ver
  door (op 4 mm naast het pincet nog 20–29°). De strook is één vaste definitie voor rekenen en tekenen.

### 3.7 Risico's, en wat valt als de rekentijd niet past

1. **Het weefsel.** Zonder losse strook is er geen eversie boven 30°. Dat is een inhoudelijke keuze, geen
   rekenkwestie.
2. **De naald in beide randen.** Met één rand gekanteld gaat de punt in de ruimte door de open wond. In 11.2 loopt
   de fase "in" door in materiaalcoördinaten (de wond is daar dicht); het snijvlak is geen in- of uitsteekvlak. De
   plaatselijke stelsels zijn gemeten, de inbouw in `sim.ts` niet.
3. **Naalddeuken over de wond.** De naald rekent en tekent op de maas van 11.1: drukt ze op rand A, dan gaat rand B
   nog mee (ongeveer 0,75× op 1,2 mm afstand), ook als de wond open staat. Dit oplossen kost per nieuwe roosterkern
   een substitutie heen en terug op de wondmaas (7–8 ms hier). Niet in 11.2.
4. **Krachtschaal.** E krijgt een tweede rol (deel 3.3).
5. Volgorde van laten vallen: (a) het contact weg, met de bewaking op overlap (scheelt 0,1–0,7 ms); (b) de strook
   smaller langs de wond (\|x\| ≤ 8: 0,6 ms, vormverschil 0,6 mm bij 90°); (c) herbouw → draai per knoop ( zwelling 2–4× naast het pincet, vormfout 0,4 / 1,2 mm bij 60° / 90°). **Nooit**: een substitutie op de wondmaas per stap of per beeld (3,6–4,4 ms per stuk).

## 4. Tests die het aantonen (rood vóór, groen na)

| | Test | Nu | Na |
| --- | --- | --- | --- |
| 1 | Rand 1 mm getild: de overkant op z = +0,6 beweegt minder dan 0,01 mm | +1,45 mm | 0,00 |
| 2 | Scharnierbaan tot 30°, 60°, 90°: geen omgeklapte cel, kleinste volume ≥ 0,3, grootste ≤ 2; het midden van de greep volgt het pincet op 1e-9 mm | −0,05 bij 3 mm til | 0,36–0,90 / 1,62 |
| 3 | Vorm tegen de vastgelegde corotationele referentie (uit `proef2_eversie.ts los`): ≤ 0,1 / 0,3 / 0,8 mm bij 30° / 60° / 90° | – | 0,05 / 0,24 / 0,70 |
| 4 | Dezelfde pincetbeweging bij 10, 60, 1000 Hz en de onregelmatige reeks: zelfde moment van uitschieten (1e-6 s), zelfde vorm (1e-9 mm) | – | 0 / 9e-14 |
| 5 | Stilstaan 100 stappen: geen knoop beweegt; loslaten: u = 0 in dezelfde stap | – | 0 |
| 6 | Zonder greep: export, krachten en tekening bitgelijk aan 11.1 (pincet erboven, en pincet dat alleen drukt) | groen | groen |
| 7 | Naald star meegedraaid met het plaatselijke stelsel van een 60° gekantelde rand: prikdiepte en prikkracht gelijk aan dezelfde steek op het vlakke kussen (1e-9); naald recht omlaag: hoek 32°, prikkracht × 1/sin | – | – |
| 8 | Rand 1,5 mm over de wond geduwd: overlap ≤ 0,05 mm | 1,79 | 0,01 |

Daarna de bestaande testbestanden van rondes 7 tot en met 11.1 ongewijzigd groen (test 6 is de bewaking daarvan).
In deze meting is geen productcode geraakt; `pnpm check --alleen=typecheck,lint` is groen met de scripts erbij.

## 5. Wat niet vaststaat

- **Welk weefsel T1 is bij de wond** (los over hoeveel millimeter, hoe dik): de chirurg. Vraag: "Tot welke hoek
  evertert u een rand van deze dikte, en ligt die rand dan los van de onderlaag?"
- **De houdkracht van het pincet op weefsel**, en of uitschieten of uitscheuren het gevolg is: de chirurg, plus een
  meting op het oefenkussen (een veerunster aan de rand: newton per millimeter tillen). Die meting legt ook E vast.
- **Eén hap door beide randen bij een gekantelde rand, of twee happen**: de chirurg; bepaalt of het snijvlak een
  in- en uitsteekvlak moet worden.
- **De inbouw van de plaatselijke stelsels in `sim.ts`** en de overdracht aan de naald zijn niet geprototypeerd.
- **Rekentijd in de browser** en na optimaliseren: `scripts/dev/r11_fysica_ok.mjs` op de build.
- **De tafel onder de losse strook** is niet gemeten.

## 6. Bestanden

| Bestand | Wat |
| --- | --- |
| `maas.ts` | het kussen van 11.1 met snede, lagen, losse strook; ontbinding; draai per knoop; corotationele kracht en tangent |
| `opzet.ts` | het rooster van T1 uit het register (via `meshSpec` van het product); koppelingen oplossen |
| `greep.ts` | de zes rijen van de greep, het doel R̃⁻¹·t |
| `herbouw.ts` | de vorm uit rotatie en rek (Poisson per coördinaat), met de greep op haar plek |
| `proef1_snede.ts` … `proef9_strook.ts` | de metingen; zie `README.md` |
