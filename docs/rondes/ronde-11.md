# Ronde 11 — Weefsel dat echt vervormt (OK-spoor)

Opgesteld 30 november 2026 op de branch `ronde-11-meting` (vanaf `main`, `a63d4fc`). Dit bestand bevat twee delen:
**deel A** is een meting (geen productcode), **deel B** zijn de criteria voor subdoel **11.1** (`docs/tijdpad-R2.md`,
stap 3). De subdoelen 11.2 tot en met 11.4 komen hier later bij. Alle getallen zijn modelwaarden met placeholders;
niets hiervan is klinisch gevalideerd.

## Samenvatting

1. Een vervormbaar kussen is haalbaar, maar niet met XPBD zoals het rondeplan aannam. XPBD met kleine stappen gaf een
   kracht onder de naald die van 0 tot 3,5 N/mm liep, afhankelijk van stapgrootte, massa en maas.
2. Het voorstel is een **quasi-statisch** kussen: elke stap is een evenwicht, zonder massa en zonder demping. Daarmee
   geeft de proef B8 uit review R10.0 bij 10, 30, 60, 120 en 1000 Hz en bij de onregelmatige reeks dezelfde prik en
   dezelfde scheuren (verschil hooguit 1e-5 mm), bij elke stapgrootte en op elke geteste maas met cellen tot 2 mm.
3. Haalbaar: cellen van **1 mm bij de naald** in een fijne zone van 20 × 10 mm. De fysica kost dan in Chromium
   3,0 ms per beeld (p95 5,1 ms) op de meetmachine, tegen een beeld van 33 ms bij 30 beelden per seconde.
   0,67 mm kost 8,8 ms (p95 21,9) en past alleen op een snelle machine.
4. Headless kan de beeldsnelheid met een echte GPU niet meten: het tekent in software en dat kost 18 tot 25 ms per
   beeld. De meetpagina draait daarom ook zelfstandig; op jouw laptop geopend geeft ze in een halve minuut de echte
   getallen.
5. Voor jou verandert er in 11.1 zichtbaar weinig: het kussen vervormt als geheel, en dezelfde beweging geeft bij elke
   beeldsnelheid dezelfde schade. Randen die everteren komen in 11.2.
6. Besloten op 30 november: quasi-statisch, scheurregel sprong, 1 mm bij de naald, en 11.1 begint pas als pull
   request #8 is samengevoegd. Nog van jou: de meting op je eigen laptop.
7. Op 1 december, met #8 in `main`: de lijst van N5 staat vast (welke verwachte getallen mogen veranderen), en B8 is
   een eigen criterium (N13). De modelkeuze lag even weer open.
8. **Besloten op 3 december:** quasi-statisch blijft; XPBD valt af op de meting (A2). 11.1 wordt gebouwd.

---

# Deel A — De meting

## A1. Wat er gemeten is, en waarmee

Alles staat in `scripts/dev/r11_kussen/`, los van `apps/web/src/ok/`. De ruwe uitvoer staat in
`docs/rondes/ronde-11-meting/`; elk getal hieronder komt daaruit.

| Bestand | Wat het is |
| --- | --- |
| `model.ts` | Eerste model: tetraëdermaas met XPBD in kleine stappen, twee materiaalmodellen, de naald als kernelkoppeling |
| `qs.ts` | Het voorstel van de subagent `fysica-ontwerper`: quasi-statisch kussen, overgenomen zonder inhoudelijke wijziging |
| `proeven.ts` | De proeven op het eerste model; uitvoer in `eerste-model.md` |
| `proeven_qs.ts` | Dezelfde vragen aan het voorstel, plus eigen controles; stopt met foutcode 1 als een controle faalt; uitvoer in `voorstel.md` |
| `browser.mjs`, `pagina.ts` | De beeldsnelheid in headless Chromium, op de bestaande end-to-endopzet (Playwright); uitvoer in `browser.md` |
| `kussen.mjs`, `register.ts` | Het kussen van de meting, en de registerwaarden die de proeven gebruiken |

Opnieuw draaien:

```bash
npx vite-node scripts/dev/r11_kussen/proeven.ts
npx vite-node scripts/dev/r11_kussen/proeven_qs.ts
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node scripts/dev/r11_kussen/browser.mjs
```

**Het kussen.** 40 × 30 mm, dikte uit het register (`or.tissue_thickness_mm`, 4 mm), onderkant vastgelijmd.
Materiaal: E = 0,05 N/mm² en ν = 0,45. Dat zijn placeholders van de meting zonder bron (A260); E is zo gekozen dat de
ruwe stijfheid onder de punt in de orde van `or.indent_k1_n_mm` ligt.

**De naald.** De naald is dunner dan elke haalbare cel. Hij is daarom geen maascontact maar een koppeling aan een
Gauss-gewogen vlekje knopen, met de breedte `or.tent_sigma_mm` (1,5 mm). Prikken gebeurt bij `or.puncture_force_n`
(0,6 N), scheuren bij `or.tear_force_n` (3,5 N).

**De proef B8.** Uit review R10.0, op dit kussen: loodrecht prikken van +1 naar −1 mm in 0,1 s, dan 7,2 mm zijwaarts in
0,2 s, dan stilhouden. De review gebruikte voor het zijwaartse deel een naald die eerst een hap had genomen; hier staat
de naald loodrecht in het weefsel. De eis is dezelfde: dezelfde beweging geeft bij 10, 60 en 1000 Hz dezelfde scheuren.

**De machine.** Node 22.23.5, één draad, Intel Xeon 2,1 GHz (cloudcontainer, 4 kernen). Chromium headless met
softwarerendering (SwiftShader), venster 1366 × 768.

## A2. Eerste model: XPBD met kleine stappen

### Rekentijd

Eén Gauss-Seidel-slag per substap. Het materiaalmodel `neo` (twee beperkingen per tetraëder) kost 113 tot 126 ns per
tetraëder per substap bij cellen van 2 mm en kleiner; `veren` (randveren met hard volumebehoud) 72 tot 77 ns.

| Cel (mm) | Knopen | Tetraëders | ms per substap (`neo`) | Substappen in 8 ms |
| --- | --- | --- | --- | --- |
| 4 | 198 | 400 | 0,065 | 123 |
| 2 | 1008 | 3000 | 0,378 | 21 |
| 1,33 | 2976 | 10 350 | 1,166 | 6 |
| 1 | 6355 | 24 000 | 2,790 | 2 |
| 0,67 | 19 642 | 81 000 | 9,443 | 0 |
| 0,5 | 44 469 | 192 000 | 21,776 | 0 |

Een overal fijne maas past dus niet in een beeld: bij 1 mm blijven er twee substappen per beeld over.

### Stabiliteit

- **Energie.** Een deuk van 1 mm losgelaten, zonder demping. Met de echte massa neemt de energie toe bij elke geteste
  stap: tot 4,9 miljoen keer het begin bij 16,7 ms, 6946 keer bij 1 ms, en nog 1,72 keer bij 0,25 ms. Met de massa
  × 1000 neemt ze af bij stappen van 4,2 ms en kleiner; bij 16,7 ms wordt ze 51 keer zo groot.
- **Trillen.** Met de echte massa en stappen van 1 ms of groter staat het kussen in rust niet stil: 687 tot 1730
  tetraëders klappen om. Met massa × 1000 en 4,2 ms of kleiner is de rms-snelheid in rust hooguit 2,6e-5 mm/s.
- **De kracht hangt van de stap af.** Dezelfde tip 0,4 mm ingedrukt (massa × 1000): 0,022 N bij 16,7 ms, 0,191 N bij
  4,2 ms, 0,334 N bij 1 ms en 0,348 N bij 0,25 ms. Het register geeft 0,400 N.
- **Erdoorheen prikken.** Een bol die knopen radiaal wegduwt, belandt onder de huid bij 20, 100 en 500 mm/s, ook met
  een vaste stap van 1 ms: de knoop onder de bol glipt eromheen en eindigt 1 mm boven het oppervlak. Contact dat alleen
  van boven duwt (eenzijdig), houdt bij alle drie de snelheden.
- **Tussen de knopen door.** Een bol van 0,15 mm raakt bij contact per knoop meestal niets: 92,6 % van de plekken bij
  cellen van 1 mm, 77,0 % bij 0,5 mm. Dun gereedschap kan dus nooit per knoop botsen.

### B8

Kussen met cellen van 2 mm, massa × 1000, demping 20/s.

| Stappen | 10 Hz | 30 Hz | 60 Hz | 120 Hz | 1000 Hz | Reeks 4/31/12/50/8 ms |
| --- | --- | --- | --- | --- | --- | --- |
| Per beeld, 1 substap | geen prik | geen prik | geen prik | geen prik | 1 scheur | 1 scheur |
| Per beeld, 8 substappen | geen prik | 3 scheuren | 6 scheuren | 8 scheuren | 3100 scheuren | 4 scheuren |
| Vaste stap 1 ms, pose geïnterpoleerd | 1 scheur | 1 scheur | 1 scheur | 1 scheur | 1 scheur | 3 scheuren |

- Per beeld gestapt hangt alles van de beeldsnelheid af. Bij 1000 Hz met acht substappen loopt de zijwaartse kracht op
  tot 6733 N: de pose springt per beeld en de harde koppeling maakt daar een traagheidsklap van.
- Met een vaste stap van 1 ms zijn 10 tot 1000 Hz gelijk tot op 9e-16 mm: prik bij 0,700 mm, één scheur op 5,940 mm
  bij 3,51 N. De onregelmatige reeks geeft drie scheuren in plaats van één.
- De vaste stap lost de stapgrootte en de maas niet op:

| Vaste stap (ms) | Cel (mm) | Prik bij (mm) | Scheuren | Eerste scheur (mm) | Piek zijwaarts (N) |
| --- | --- | --- | --- | --- | --- |
| 4,17 | 2 | geen prik | 0 | – | 0,00 |
| 2,08 | 2 | 0,791 | 1 | 6,223 | 3,51 |
| 1 | 2 | 0,700 | 1 | 5,940 | 3,51 |
| 0,5 | 2 | 0,010 | 27 | 5,868 | 541 |
| 0,25 | 2 | 0,005 | 430 | 0,009 | 2394 |
| 1 | 4 | 0,020 | 3 | 5,868 | 4,51 |
| 1 | 1,33 | 0,780 | 3 | 4,968 | 4,64 |
| 1 | 1 | 0,860 | 3 | 6,876 | 16,37 |

**Conclusie over het eerste model.** Met de echte massa is XPBD bij stappen van milliseconden instabiel. Met
massaschaling is het stabiel, maar wordt elke harde koppeling een traagheidsklap en is de gemeten kracht geen
elastische kracht meer. Dit model haalt B8 niet.

## A3. Het voorstel: een quasi-statisch kussen

De ontwerpvraag ging met deze getallen naar de subagent `fysica-ontwerper` (zie "Modelwissels"). Zijn voorstel, in
eigen woorden; het is een eigen modelkeuze, geen bron gecontroleerd.

- **Geen traagheid.** Het weefsel is op de tijdschaal van een hand in evenwicht. Het model lost per stap dat evenwicht
  op en geen golven. Er is geen massa, geen demping en geen grens aan de stapgrootte.
- **Lineair elastisch.** De stijfheid van de maas in rust wordt één keer bij de start ontbonden (Cholesky, bandvorm).
  Daarna kost een stap geen iteraties.
- **De naald is een harde koppeling** aan het gewogen vlekje. De reactiekracht volgt exact uit het evenwicht en is een
  toestandsgrootheid: ze hangt af van waar de naald is, niet van hoe snel hij er kwam.
- **De wet van ronde 7 blijft de bron van de drempels.** Bij de start meet het model de stijfheid van de maas in het
  midden van een heel kussen. De reactie, gedeeld door die referentie, is de indrukking of afwijking waarmee de
  registerwet wordt uitgelezen. In het midden van een heel kussen geldt de wet van ronde 7 zo op elke maas. De maas
  levert de vervorming en het verschil per plek (rand, wond, een tweede instrument). E en ν tellen voor de
  naalddrempels dus niet mee (A262).
- **Het moment van een drempel** wordt tussen twee stappen geïnterpoleerd, zodat het niet van de stap afhangt.
- **Twee scheurregels**, beide gemeten. *Sprong*: het gat scheurt open tot waar de naald was toen de kracht de grens
  passeerde; dat is de regel van ronde 7 en 10. *Glijden*: het kanaal schuift door het weefsel bij de scheurkracht; dat
  geeft één scheur met een lengte.
- **Stapschema.** Vaste stap van 1/120 s met de pose geïnterpoleerd tussen twee beelden. Hooguit 12 stappen per beeld;
  een langer beeld wordt in 12 gelijke stappen afgespeeld en niet later ingehaald.
- **Maas.** Fijn bij de naald, grof erbuiten. `g1` heeft cellen van 1 mm in een zone van 20 × 10 mm en drie lagen:
  1836 knopen. `u…` is overal even fijn.

### Rekentijd in Node

| Maas | Cel bij de naald (mm) | Knopen | Start (ms) | Per beeld, vlekje staat stil (ms) | Per beeld, vlekje beweegt (ms) | Slechtste beeld (ms) |
| --- | --- | --- | --- | --- | --- | --- |
| u2 | 2 | 1008 | 81 | 0,39 | 1,26 | 1,45 |
| g1.33 | 1,33 | 1320 | 124 | 0,77 | 2,73 | 3,13 |
| g1 | 1 | 1836 | 171 | 1,22 | 4,35 | 5,07 |
| g1h (vier lagen) | 1 | 2295 | 357 | 2,10 | 7,49 | 8,50 |
| g0.67 | 0,67 | 3744 | 602 | 3,36 | 12,73 | 15,42 |
| g0.5 | 0,5 | 5684 | 1453 | 6,28 | 27,91 | 33,88 |
| u1.33 | 1,33 overal | 2976 | 457 | 2,51 | 9,01 | 9,99 |
| u1 | 1 overal | 6355 | 2715 | 12,88 | 38,50 | 41,88 |

- "Start" is ontbinden plus ijken, eenmalig. Een beeld is twee stappen bij 60 Hz, inclusief de knoopposities.
- De kosten zitten in het verplaatsen van een vlekje: per vlekje, per richting, per stap één substitutie (1,40 ms op
  g1). In de proef beweegt één vlekje in twee richtingen. Staan alle vlekjes stil, dan kost een beeld alleen het
  berekenen van de posities.
- De tijd schommelt per run: het bewegende geval op g1 mat ik tussen 4,2 en 7,7 ms.

### B8

Maas g1, vaste stap 8,33 ms. De registerwet zelf geeft een prik bij 0,5565 mm en een scheur per 2,3333 mm afwijking.

| Scheurregel | Prik bij (mm) | Scheuren | Plaats (mm) | Lengte (mm) | Piek zijwaarts (N) |
| --- | --- | --- | --- | --- | --- |
| Sprong | 0,5569 | 3 | 2,330; 4,658; 6,982 | 2,330; 2,328; 2,324 | 3,500 |
| Glijden | 0,5569 | 1 | 2,330 | 4,877 | 3,500 |

- Bij 10, 30, 60, 120 en 1000 Hz is dit gelijk tot op 1,1e-16 (mm of N). Bitgelijk is het niet: de geïnterpoleerde
  pose rondt per beeldsnelheid anders af.
- Bij de reeks 4/31/12/50/8 ms: zelfde aantal; het grootste verschil is 1,1e-16 bij sprong en 1,1e-5 mm bij glijden.
- **Stapgrootte.** 16,67, 8,33, 4,17 en 1 ms geven op vier decimalen hetzelfde.
- **Maas.** Op u2, u1.33, u1, g1.33, g1, g1h, g0.67 en g0.5: steeds drie scheuren, de prik binnen 0,38 % en de eerste
  scheur binnen 0,67 % van de registerwet. Op u4 (cellen van 4 mm) niet: prik bij 1,0000 mm en twee scheuren, omdat
  het vlekje van 1,5 mm dan niet meer wordt opgelost.
- **De fijne zone moet het vlekje bevatten.** Met een fijne zone van 16 × 8 mm (g0.67k) schuift de eerste scheur naar
  2,311 mm; met 20 × 10 mm ligt ze op 2,326 mm. Dit vond ik bij het nameten.
- **De derde scheur ligt dicht bij het eind.** Bij sprong valt ze op 6,96 tot 7,01 mm van de 7,2 mm. Een stijfheid die
  ongeveer 3 % afwijkt, maakt er twee scheuren van. De telling van B8 is dus gevoelig, de plaats niet.

### Stabiliteit

Op u2 en g1, uit `voorstel.md`:

- Geen omgeklapte tetraëders tijdens B8. Het kleinste volume van een tetraëder is 0,61 keer het rustvolume bij sprong
  en 0,46 keer bij glijden.
- Met stilstaande naald neemt de energie niet toe (grootste toename 1,5e-13 van 1376 mN·mm).
- Bij stilhouden en in rust beweegt geen enkele knoop (snelheid 0). Losgelaten staat het kussen in één stap in rust.
- **Lange beelden.** 10 Hz met een plafond van 12, 6 of 3 stappen, en één beeld van 100 ms midden in het trekken:
  hetzelfde als 1000 Hz (verschil hooguit 8,9e-16). Met een plafond van 1 stap niet: de derde scheur komt op 7,200 in
  plaats van 6,982 mm en de prik wordt 22 ms te vroeg gemeld.

### Controles van de bouwer

Deze komen niet uit het voorstel; ze staan in `proeven_qs.ts`.

- **Is elke stap echt een evenwicht?** Ik reken de elastische kracht uit de getekende knoopposities en trek de
  koppelkrachten eraf. De rest is hooguit 1,3e-12 van de grootste knoopkracht; het gat volgt de naald op 6e-15 mm.
- **Kan de vergelijking rood worden?** Zonder interpolatie van de pose tussen twee beelden komt de derde scheur bij
  10 Hz op 7,200 mm; de vergelijking met 1000 Hz faalt dan (verschil 0,22 mm).
- **Een gebogen baan.** Trekt de naald dezelfde 7,2 mm langs een kwartcirkel, dan krijgt de fysica alleen de pose per
  beeld en verbindt die met rechte stukken. Bij 30 Hz en hoger blijven het drie scheuren, binnen 0,016 mm. Bij 10 Hz
  zijn het er twee. Een vaste stap herstelt geen invoer die er niet is: de eis van B8 geldt voor dezelfde bemonsterde
  beweging, niet voor een bocht die bij 10 Hz niet gezien is.

### Wat het voorstel niet doet

- **Grote rotaties.** Lineair rekenen geeft zwelling als weefsel wordt opgetild of omgeklapt (pincet, wondrand). Niet
  gemeten. De niet-lineaire variant in `qs.ts` haalt de maat niet (met één iteratie vier scheuren waar de lineaire variant
  er één geeft) en is te duur. Dit raakt 11.2.
- **Geen naveren.** Het weefsel staat na loslaten direct terug. Of dat er goed uitziet, is niet beoordeeld (V242).
- **Een snede in de maas** vraagt opnieuw ontbinden (0,1 tot 1,5 s, afhankelijk van de maas). Niet gemeten.
- **Bek, schacht en pincet** als contact op dit kussen zijn niet gebouwd. Uit A2 volgt wel de eis: eenzijdig, nooit
  per knoop radiaal.
- **Draadkrachten.** Daar telt E wel mee. Niet gebouwd; dat is ronde 12.
- **De ruwe stijfheid van de maas** verschilt per maas: 0,705 N/mm onder de punt op u1 en g1h, 0,778 op g1. Drie lagen
  zijn 10 % te stijf. De ijking haalt dat er voor de naald uit, voor de rest niet.

## A4. Beeldsnelheid in de browser, en wat headless niet kan meten

Headless Chromium, 1366 × 768. De naald prikt en wordt heen en weer getrokken met de regel glijden: het dure geval.

| Maas | Beelden/s | Fysica per beeld (ms), mediaan | p95 | Maas bijwerken (ms) | Tekenen (ms) | Beelden/s zonder tekenen |
| --- | --- | --- | --- | --- | --- | --- |
| u2 | 38,6 | 1,0 | 2,6 | 0,1 | 17,6 | 909 |
| g1.33 | 34,7 | 1,8 | 4,2 | 0,1 | 18,2 | 526 |
| g1 | 32,0 | 3,0 | 5,1 | 0,2 | 19,3 | 313 |
| g1h | 27,7 | 5,4 | 8,5 | 0,2 | 20,1 | 179 |
| g0.67 | 19,8 | 8,8 | 21,9 | 0,4 | 23,9 | 109 |
| g0.5 | 11,3 | 14,2 | 26,3 | 0,4 | 23,9 | 68 |
| u1 | 5,7 | 15,7 | 42,3 | 0,4 | 24,9 | 62 |
| Eerste model, cel 2 mm, stap 1 ms | 25,6 | 7,3 | 7,8 | 0,2 | 20,2 | 133 |
| Eerste model, cel 1 mm, stap 1 ms | 6,9 | 43,5 | 51,3 | 0,4 | 25,6 | 23 |

"Fysica per beeld" is het werk van één beeld van 60 Hz. "Zonder tekenen" is 1000 gedeeld door fysica plus bijwerken.

Met de processor kunstmatig vertraagd (Chromium, hele pagina):

| Maas | 2× trager: fysica mediaan / p95 (ms) | 4× trager: fysica mediaan / p95 (ms) |
| --- | --- | --- |
| u2 | 2,0 / 5,4 | 3,2 / 6,9 |
| g1.33 | 3,8 / 7,4 | 8,3 / 17,1 |
| g1 | 6,5 / 19,2 | 12,4 / 33,2 |
| g0.67 | 17,0 / 48,2 | 32,8 / 89,0 |

**Wat headless wel meet.** De rekentijd van de fysica en van het bijwerken van de maas in de JavaScript-machine van
Chromium. Die komen overeen met Node.

**Wat headless niet meet.**

- **Het tekenen op een GPU.** Headless tekent in software (SwiftShader): 17,6 tot 24,9 ms per beeld voor 880 tot 3600
  driehoeken. In een venster van 640 × 360 kost hetzelfde beeld 5,5 ms en haalt g1 57 beelden per seconde. De tijd
  schaalt dus met het aantal pixels, niet met de maas: dit is de softwaretekenaar en zegt niets over een GPU.
- **De beeldsnelheid zelf.** De 32 beelden per seconde van g1 is fysica plus softwaretekenen. Het is geen ondergrens
  en geen voorspelling voor een laptop.
- **De rest van het OK-scherm.** De meetpagina tekent alleen het kussen en een naald, zonder loep, instrumenten, paneel
  of React. Het bestaande OK-scherm haalt headless ongeveer 12 beelden per seconde onder de loep
  (`docs/verslag-ronde-10.md` op de branch van 10.1); ook dat is softwaretekenen.
- **De processor van een gewone laptop.** Eén draad van deze cloudmachine is geen laptop. De vertraging van 2× en 4×
  laat zien hoeveel marge er is, niet waar een laptop staat.
- **Warmte, accustand, het echte scherm (60 of 120 Hz), andere browsers.**

**Zelf meten op een laptop.** `pagina.html` meet uit zichzelf als een mens haar opent: vier mazen, ongeveer een halve
minuut, daarna staan de getallen in beeld. Het bestand gaat mee in het bericht bij deze branch; opnieuw bouwen kan
met `node scripts/dev/r11_kussen/browser.mjs --kort` (uitvoer in `.werk/r11/pagina/pagina.html`).

## A5. Wat haalbaar is boven 30 beelden per seconde

Een beeld bij 30 per seconde duurt 33,3 ms. Wat ik uit de meting kan zeggen:

| Fijnheid bij de naald | Oordeel | Waarop het rust |
| --- | --- | --- |
| 2 mm (u2) | Haalbaar, ruim | Fysica 1,0 ms; op een 4× tragere processor p95 6,9 ms. Het vlekje van 1,5 mm wordt nog net opgelost |
| 1,33 mm (g1.33) | Haalbaar, ruim | Fysica 1,8 ms (p95 4,2); 4× trager p95 17,1 ms |
| **1 mm (g1)** | **Haalbaar; mijn voorstel** | Fysica 3,0 ms (p95 5,1); 2× trager p95 19,2 ms; 4× trager p95 33,2 ms, en dan is er geen ruimte meer voor het tekenen |
| 1 mm met vier lagen (g1h) | Haalbaar met minder marge | Fysica 5,4 ms (p95 8,5); 2× en 4× trager niet gemeten |
| 0,67 mm (g0.67) | Alleen op een machine zo snel als de meetmachine | Fysica 8,8 ms (p95 21,9); 2× trager p95 48,2 ms |
| 0,5 mm (g0.5) | Niet haalbaar zonder sneller rekenwerk | Fysica 14,2 ms (p95 26,3) op de meetmachine |
| 1 mm overal (u1) | Niet haalbaar | Fysica 15,7 ms (p95 42,3); start 2,7 s |

Voorbehouden, eerlijk:

- Dit geldt voor **één bewegend vlekje**. Glijdt de punt over het oppervlak terwijl ook het pincet schuift, dan komen
  er substituties bij (1,40 ms per stuk op g1). Twee instrumenten die tegelijk over het weefsel schuiven zijn niet
  gemeten; dat is criterium N8.
- Het tekenen op een GPU is niet gemeten. Voor een maas van 1336 driehoeken verwacht ik dat het weinig kost, maar dat
  is een verwachting en geen meting.
- Sneller rekenwerk (één stap per beeld, een slimmere ontbinding, WebAssembly) is niet geprobeerd. De uitkomst hangt
  niet van de stap af, dus één stap per beeld is de eerste knop als het te traag blijkt.

## A6. Bronnen

- Macklin, Müller, Chentanez. *XPBD: Position-Based Simulation of Compliant Constrained Dynamics.* Motion in Games
  (MIG '16), 2016, p. 49–54. DOI 10.1145/2994258.2994272.
- Macklin, Storey, Lu, Terdiman, Chentanez, Jeschke, Müller. *Small Steps in Physics Simulation.* ACM
  SIGGRAPH/Eurographics Symposium on Computer Animation (SCA '19), 2019. DOI 10.1145/3309486.3340247.

Van beide heb ik titel, jaar, congres en DOI gecontroleerd en de samenvatting gelezen, niet de volledige tekst. Ze
beschrijven de methode van het eerste model; de getallen hier zijn eigen metingen. De opsplitsing per tetraëder in
`model.ts` lijkt op een gepubliceerde formulering waarvan ik de DOI niet kon controleren; ze staat hier daarom als
eigen modelkeuze, zonder bron. Het quasi-statische voorstel is een eigen modelkeuze, geen bron gecontroleerd. Deze
twee regels staan nog niet in `docs/richtlijnen.md` (zie "Stand en vervolg").

---

# Deel B — Subdoel 11.1: een vervormbaar kussen dat stabiel blijft

Doel uit het tijdpad: geen trillen of exploderen bij de proeven van ronde 7, en vlot genoeg op een gewone laptop. Lukt
dat niet, dan eerst de prestaties en pas daarna 11.2.

## Wat 11.1 wel en niet is

**Wel**

- Het oefenkussen van T0 en T1 wordt een quasi-statische maas volgens A3. De vervorming die je ziet komt uit die maas
  en niet meer uit losse deukjes.
- De hele OK-fysica loopt op een vaste stap met geïnterpoleerde pose, in alle fasen. Dat is de vraag van review
  R10.0, B8.
- De krachten en drempels blijven de wet van ronde 7, uitgelezen via de maas.
- Schacht, bek en pincet drukken het kussen eenzijdig in.

**Niet**

- Wondranden die bewegen en everteren, en tegendruk die de steek verandert: 11.2. De wond is in 11.1 nog geen snede in
  de maas.
- Gaten met een grootte die lekken: 11.3. Andere weefsels: 11.4. Draad die de randen naar elkaar trekt: ronde 12.
- De mitralisannulus (taak MA) houdt zijn eigen model.
- Naveren van weefsel, en weefsel dat scheurt als maas.

## Eerst zelf gekeken

Stand `main` (`a63d4fc`, release R2.9); ronde 10 staat nog op branches. Op 1 december nagekeken op `main` `8f5412d`,
met 10.0 en 10.1 erin: de punten hieronder gelden nog. Wat 10.0 toevoegde: het doorhalen loopt in deelstappen van
hooguit 1/240 s en 0,25 mm (`PULL_SUB_S`, `PULL_SUB_MM` in `sim.ts`), en de kaken en het kruisen van het oppervlak
worden langs de weg tussen twee beelden gevolgd (`JAW_PATH_MM`, `JAW_PATH_DEG`). Prikken en zijwaarts scheuren nog niet.

- **Het kussen vervormt niet als geheel.** `apps/web/src/ok/view.ts` tekent een vlak rooster en telt er per belasting
  een Gauss-deukje bij op (`tentSigma`, regels 518–550). Twee deukjes weten niets van elkaar en de rand van het kussen
  beweegt nooit mee.
- **De krachten zijn formules per fase** in `apps/web/src/ok/sim.ts`: indrukken met k1·δ + k2·δ², zijwaarts met
  `lateralK`, scheuren boven `tearForce` (`tearCheck`, regel 1228). Er is geen weefseltoestand tussen twee beelden.
- **De stap is het beeld.** `update(dt, …)` rekent één keer per beeld. Review R10.0, B8, mat daardoor bij dezelfde
  beweging twee scheuren bij 10 Hz, drie bij 60 Hz, en een puntpiek van 1,300 N tegen 0,322 N. 10.0 volgt alleen het
  doorhalen van de draad in deelstappen.
- **De export bewaart per beeld de duur en de pose** (`attempt.ts`). Een vaste stap binnen `update` verandert het
  formaat dus niet.
- **De meting** staat in deel A: het eerste model haalt B8 niet, het voorstel wel, op elke maas met cellen tot 2 mm.

## Acceptatiecriteria

Tests komen in `apps/web/src/ok/ronde11.test.ts`, tenzij anders vermeld. "Nu" is `main`, of de meting waar dat erbij
staat.

| | Criterium | Test | Nu |
| --- | --- | --- | --- |
| N1 | **Vaste stap, overal.** Elke fase van de OK rekent in stappen van 1/120 s met de pose geïnterpoleerd tussen twee beelden. Hooguit 12 stappen per beeld; een langer beeld wordt in 12 gelijke stappen afgespeeld en niet ingehaald. Stap en plafond staan in het register | `N1 vaste stap`: het aantal stappen bij beelden van 1, 8,3, 16,7, 100 en 500 ms; een beeld van 500 ms laat geen achterstand na | Eén berekening per beeld |
| N2 | **B8: dezelfde beweging, dezelfde schade.** De twee proeven van review R10.0, B8, letterlijk (loodrechte prik; hap van 2 mm en dan 7,2 mm zijwaarts in 0,2 s) bij 10, 30, 60, 120 en 1000 Hz en bij de reeks 4/31/12/50/8 ms. Ten opzichte van 1000 Hz: zelfde prik en zelfde aantal scheuren; plaats binnen 0,01 mm; prikkracht, puntpiek en scheurkracht binnen 1 %. Passeert de beweging in één stap twee grenzen, dan telt wat langs de beweging het eerst komt | `N2 B8 prik` en `N2 B8 zijwaarts`, elk over zes beeldreeksen; `N2 twee grenzen in één stap` in beide volgordes | 2 scheuren bij 10 Hz, 3 bij 60 Hz; puntpiek 1,300 tegen 0,322 N (review R10.0) |
| N3 | **De test van N2 kan rood worden.** Zonder interpolatie van de pose faalt de vergelijking | `N3 mutatie`: dezelfde vergelijking met de interpolatie uitgezet moet een verschil melden | In de meting: 0,22 mm verschil |
| N4 | **Elke stap is een evenwicht.** De elastische kracht van de maas en de krachten van de koppelingen heffen elkaar op (rest hooguit 1e-8 van de grootste knoopkracht); elk gekoppeld vlekje volgt zijn instrument op 1e-9 mm | `N4 evenwicht`, tijdens de leerboeksteek en tijdens B8 | Geen maas. Meting: 1,3e-12 en 6e-15 mm |
| N5 | **De proeven van ronde 7 blijven staan.** In `ronde7.test.ts` en `sim.test.ts` blijven alle gebeurtenissen gelijk (prik, uitsteek, scheur, fout, steek). Krachten op een heel kussen wijken hooguit 1 % af van de registerwet. Welke verwachte getallen mogen veranderen, staat vóór het bouwen in een lijst in dit bestand ("De lijst van N5"); een test buiten die lijst verandert niet, ook niet in de andere testbestanden van de OK | De bestaande bestanden; `N5 lijst` vergelijkt de gewijzigde verwachtingen met de lijst | Alle tests groen op formules zonder maas; de lijst heeft zes regels in deze twee bestanden en vijf daarbuiten |
| N6 | **Stabiel.** Bij de proeven van ronde 7, de leerboeksteek, B8, een trillende hand en een pincet dat drukt: geen omgeklapte tetraëder; met stilstaande instrumenten neemt de energie niet toe en beweegt geen knoop; na loslaten is het kussen in rust. Eén beeld van 100 ms en een sprong van de pose over de hele dikte veranderen dat niet | `N6 stabiel`, per proef; `N6 lang beeld` | Meting: kleinste volume 0,46; energietoename 1,5e-13; snelheid 0 |
| N7 | **Onafhankelijk van de maas.** Dezelfde proeven op u2, g1.33 en g1: zelfde gebeurtenissen; prik en eerste scheur binnen 2 % van de registerwet. De fijne zone bevat het werkgebied plus drie keer de vlekbreedte; een vlekje dat buiten de fijne zone valt, een cel groter dan 0,9 keer de vlekbreedte, of een referentiestijfheid van nul of minder geeft bij de start een fout met het register-id | `N7 maas`; `N7 startfouten`, drie gevallen | Meting: 0,38 % en 0,67 %; een te kleine fijne zone gaf 0,96 % |
| N8 | **Vlot genoeg.** De fysica van één beeld van 60 Hz kost in Chromium op de meetmachine hooguit 8 ms (p95), in het duurste geval: de punt glijdt over het oppervlak terwijl het pincet schuift. De beeldsnelheid van het OK-scherm is op dezelfde machine niet lager dan 90 % van de stand na ronde 10. Geen harde grens in de CI, want die machine wisselt; de getallen komen in het verslag. Op de laptop van de gebruiker: minstens 30 beelden per seconde in T1 | `scripts/dev/fps_ok.mjs`, beide builds in één run; `scripts/dev/r11_kussen/browser.mjs` met het geval "twee instrumenten"; het speelmoment | Meting: 3,0 ms (p95 5,1) met één bewegend vlekje op g1; twee instrumenten niet gemeten |
| N9 | **Bek, schacht en pincet duwen eenzijdig.** Bij 20, 100 en 500 mm/s en bij één beeld van 100 ms eindigt geen instrument onder het oppervlak zonder gevolg: het weefsel wijkt, of de bestaande fout volgt. De grenzen van 10.0 blijven gelden | `N9 eenzijdig`, negen gevallen; de tests van `ronde10-herstel.test.ts` ongewijzigd | Meting: radiaal contact per knoop faalt bij alle drie de snelheden, eenzijdig houdt |
| N10 | **Wat het scherm toont, telt de debrief.** De getekende vervorming, het paneel en de debrief komen uit dezelfde toestand van dezelfde stap. De grootste paneelwaarde van een poging is de debriefwaarde | `N10 paneel en debrief`, bij T0 en T1 en bij 10 en 60 Hz | Paneel en debrief delen de boekhouding sinds 10.0, zonder maas |
| N11 | **Naspelen.** Een poging met het nieuwe model speelt uit haar export exact opnieuw af: gebeurtenissen, krachten en knoopposities bitgelijk. Het exportformaat verandert niet; de modelversie wordt `ok-11.1`. Een oudere export speelt af met de bestaande melding dat de uitkomst kan verschillen | `N11 replay`, bij T1 met en zonder pincet; `N11 oude export`, met een export van ronde 10 | Formaat 4, 5 en 6; model `ok-10.x` |
| N13 | **B8: de vaste stap ook voor prikken en zijwaarts scheuren.** Het moment waarop de punt prikt en waarop een gat scheurt, komt uit de vaste stap van N1 met de geïnterpoleerde pose, niet uit het beeld. Het doorhalen (nu deelstappen van 1/240 s) en de weg van de kaken (nu langs de weg tussen twee beelden) gaan op dezelfde stap over, of houden hun fijnere onderverdeling binnen die stap; de proeven van M5 en B1 blijven binnen hun maat. Uitgewerkt onder "B8 in 11.1" | `ronde10-review.test.ts`: de twee `it.fails` van B8 worden gewone tests met de maat van N2; `N13 sprong in één beeld`; `N13 geen afrondingsdrift`; de tests van M5 en B1 ongewijzigd | Puntpiek 1,300 N bij 10 Hz tegen 0,322 N bij 60 Hz; 2 scheuren bij 10 Hz, 3 bij 1000 Hz; 34 van 1710 paren in het raster van de tegenlezer lopen anders af in één beeld dan in twaalf |
| N12 | **Geen getal in de code, en eerlijk gelabeld.** E, ν, vlekbreedte en houddiepte, stap, plafond en de maasmaten staan in een OK-register als placeholder met bron of "aanname". Het paneel en de debrief zeggen dat het weefsel quasi-statisch en lineair is gerekend, zonder naveren, en dat het modelwaarden zijn | `N12 register`: een scan van de nieuwe bestanden, submappen inbegrepen, ook op rekenuitdrukkingen; e2e: de tekst staat in het paneel van T1 | De meting heeft de waarden in `kussen.mjs` |

Lessen uit `docs/lessen-uit-reviews.md` die hier in zitten: 1 (N10), 2 (N2), 3 (N9), 4 (N7: de fijne zone volgt de
vlekbreedte), 6 (N3), 7 (N11: bitgelijk, geen JSON voor de vergelijking), 9 (N7: mazen binnen het bereik), 10 en 12
(N12), 11 (N7: startfouten), 14 (verslag), 17 (N5: de lijst ligt vooraf vast), 19 (N8: geen harde tijdgrens in de CI).

N13 staat in de tabel boven N12, zodat de twee criteria over de tijdstap (N1–N3 en N13) bij elkaar staan; het nummer
is nieuw omdat N1–N12 al zijn besproken.

## B8 in 11.1

Uit review R10.0 (issue #13), bevinding B8: bij dezelfde beweging hangen de puntpiek en het aantal scheuren af van de
beeldsnelheid. 10.0 loste dat alleen op voor het doorhalen; de proef staat als `it.fails` in
`apps/web/src/ok/ronde10-review.test.ts` (regels 801–845 op `8f5412d`). De getallen van nu staan in
`docs/rondes/ronde-10.md`, "Voor ronde 11 (vaste tijdstap): B8". N1 en N2 dekken het grootste deel; N13 maakt het
af. Wat 11.1 voor B8 moet waarmaken:

1. **De twee bekende afwijkingen worden gewone tests.** In `ronde10-review.test.ts` gaat `.fails` weg bij "de
   puntpiek voor het paneel is bij 10 Hz gelijk aan die bij 60 Hz" en bij "zijwaarts trekken geeft bij 10 Hz evenveel
   scheuren als bij 1000 Hz". Hun maat (5 % en 0,5 mm) blijft als ondergrens staan; N2 legt de strengere maat erbovenop
   (1 % en 0,01 mm, bij zes beeldreeksen). De test "de geregistreerde prikdrempel is bij elke tijdstap dezelfde"
   blijft ongewijzigd.
2. **Prikken op de vaste stap.** De prik valt in de stap waarin de kracht onder de punt de prikgrens passeert, op het
   geïnterpoleerde moment binnen die stap. De prikkracht, de puntpiek op het paneel en de prikdiepte zijn die van dat
   moment, niet van het eind van het beeld. Bij 10 Hz is een prik van 0,1 s één beeld: dat beeld wordt in 12 stappen
   afgespeeld (N1).
3. **Zijwaarts scheuren op de vaste stap.** Met de regel sprong scheurt het gat open tot de plek van de naald op het
   moment dat de kracht de scheurgrens passeert. De piek op het paneel is dan de scheurgrens zelf (binnen 1 %), niet
   wat het beeld erboven liet oplopen. Twee grenzen in één stap: wat langs de beweging het eerst komt (N2).
4. **Een sprong in één beeld loopt af als dezelfde sprong in twaalf beelden.** Het raster in
   `ronde10-review.test.ts` (regel 616, "na een sprong vanuit het weefsel …": 216 combinaties van naald, stand en
   sprong, elk in 1 of 12 beelden van samen 0,1 s) toetst nu alleen dat de naald niet blijft hangen. `N13 sprong in
   één beeld` neemt hetzelfde raster en vergelijkt per paar: dezelfde fase, hetzelfde aantal gaten, scheuren en
   terugtrekkingen, en dezelfde fouten. De tweede tegenlezing van R10.0 vond in een groter raster 34 van 1710 paren
   die anders afliepen (bij 10 Hz door het insteekgat eruit, bij 120 Hz een tweede gat of een uitsteek); dat raster
   staat niet in de repo. Hoeveel paren van de 216 nu verschillen, telt de bouwer eerst (de test moet op `8f5412d`
   rood zijn, anders toetst hij niets).
5. **Het doorhalen en de kaken.** Het doorhalen rekent nu met eigen deelstappen van hooguit 1/240 s en 0,25 mm, de
   kaken met een eigen weg tussen twee beelden. 11.1 brengt ze onder de ene vaste stap van N1; een fijnere
   onderverdeling binnen een stap mag blijven als die nodig is. De tests van M5 (dezelfde schade bij het doorhalen) en
   van B1 (de kaken nooit dieper dan hun grens, ook bij willekeurige tijdstappen) veranderen niet.
6. **Geen afrondingsdrift.** Beelden van precies twee stappen (1/60 s) geven twee stappen per beeld, ook na 10 000
   beelden; een beeld korter dan een stap (1/240 s, zoals `move` in de tests) geeft om en om nul en één stap, en de
   toestand na een beeld zonder stap is die van de laatste stap. Test: `N13 geen afrondingsdrift`. De tests van
   ronde 7 lezen de toestand na elk beeld (lijst van N5, "Wat niet in de lijst staat").
7. **Eerlijk.** Het verslag noemt per proef van B8 de getallen vóór en na, en wat de vaste stap niet herstelt: een
   bocht die bij 10 Hz niet bemonsterd is, blijft een rechte lijn tussen twee beelden (A3, "Een gebogen baan").

Geldt voor beide modellen: N13 vraagt niets van de maas. Met XPBD hangt de kracht wel van de stap af (A2), zodat de
maat van punt 1 en 3 bij XPBD eerst opnieuw moet worden gemeten.

## De lijst van N5

Opgesteld op 1 december 2026 op `main` `8f5412d` (10.0 en 10.1 erin), vóór het bouwen. Elke verwachting die in 11.1
verandert, staat hieronder met de regel op `8f5412d`, de waarde van nu en wat ervoor in de plaats mag komen. Een
verwachting die hier niet staat, verandert niet; dat geldt voor alle testbestanden in `apps/web/src/ok/`. De invoer van
een test (beelden, standen, snelheden) verandert nooit. `N5 lijst` in `ronde11.test.ts` houdt deze tabel als data bij
en vergelijkt hem met `git diff` van de testbestanden tegen `8f5412d`.

Waarom er iets mag veranderen, steeds om een van twee redenen:

- **Uitlezen via de maas.** De kracht onder de punt en zijwaarts is de reactie van het kussen, gedeeld door de
  stijfheid die bij de start in het midden van een heel kussen is gemeten (A3). Daar geldt de registerwet binnen de
  maat van N5 (1 %), maar niet tot op zes decimalen; buiten het midden wijkt de stijfheid wat af. Gemeten: de prik
  binnen 0,38 % en de eerste scheur binnen 0,67 % van de wet.
- **Het moment van de grens (N13).** Prik en scheur vallen op het geïnterpoleerde moment, niet aan het eind van het
  beeld. Een piek is dan de grens zelf; nu ligt hij er een beeld boven.

### In `ronde7.test.ts` en `sim.test.ts`

| # | Test (regel op `8f5412d`) | Verwachting nu | Nu gemeten | Mag worden | Reden |
| --- | --- | --- | --- | --- | --- |
| L1 | `ronde7.test.ts:38`, H1 "loodrecht: het kussen deukt in tot de prikkracht" | `x.needle` gelijk aan `indentForce(P, −y)` op 6 decimalen, per beeld in de fase indrukken | Gelijk (de formule zelf) | Relatief hooguit 1 % van `indentForce(P, −y)`, per beeld | Uitlezen via de maas; de proef prikt op z = −3,5 mm, niet in het midden |
| L2 | `ronde7.test.ts:39`, dezelfde test | `x.tent` gelijk aan de indrukking van de punt op 6 decimalen | Gelijk | Ongewijzigd bij quasi-statisch (de koppeling volgt de punt op 1e-9 mm, N4). Alleen bij XPBD: hooguit 0,01 mm | Bij XPBD is de koppeling niet hard |
| L3 | `ronde7.test.ts:116`, H2 "schuiven in het weefsel" | `force.tissue` gelijk aan `lateralK × afwijking` op 6 decimalen, per beeld vóór de scheur | Gelijk | Relatief hooguit 1 % van `lateralK × afwijking` (en absoluut hooguit 1e-6 N bij afwijking 0) | Uitlezen via de maas |
| L4 | `ronde7.test.ts:124`, dezelfde test | In het beeld van de scheur is `lateralK × afwijking` groter dan `tearForce` | 3,528 tegen 3,5 N; het beeld ervoor 3,499 N | Groter dan 0,99 × `tearForce` | Met een maas die 1 % stijver uitleest, kan de scheur één beeld eerder vallen; het beeld ervoor ligt nu 0,04 % onder de grens |
| L5 | `ronde7.test.ts:125`, dezelfde test | Het gescheurde gat ligt op de naaldboog van de pose aan het eind van het scheurbeeld (op 1e-6 mm) | 0 mm | Het gat ligt op de naaldboog van de geïnterpoleerde pose op het scheurmoment (op 1e-6 mm), en hooguit één beeld beweging (0,02 mm) van de boog aan het eind van het beeld | Sprong naar het grensmoment (N13, punt 3) |
| L6 | `sim.test.ts:42` "T1: … schuiven in het weefsel scheurt" en `sim.test.ts:140` "zijwaarts trekken tijdens de steek" | `peakForce` groter dan `tearForce` | 3,528 en 3,525 N | Minstens `tearForce` − 1e-9 N en hooguit 1,01 × `tearForce` | De piek is de grens zelf (N13, punt 3); de bovengrens houdt de overshoot van nu buiten |

Twee regels in L6 omdat het dezelfde verwachting is in twee tests; samen zes regels in deze twee bestanden.

### In de andere testbestanden van de OK

Dezelfde twee redenen raken vijf verwachtingen buiten `ronde7.test.ts` en `sim.test.ts`. N5 noemt alleen die twee
bestanden, maar de regel "een test buiten de lijst verandert niet" geldt voor alle testbestanden, dus staan ze hier.

| # | Test (regel op `8f5412d`) | Verwachting nu | Mag worden | Reden |
| --- | --- | --- | --- | --- |
| L7 | `ronde10-herstel.test.ts:171` | `loadPeaks.zijwaarts` groter dan `tearForce` | Als L6 | Als L6 |
| L8 | `ronde10-review.test.ts:650`, "terugtrekken met een zijwaartse belasting boven de scheurgrens …, bij 10, 120 en 1000 Hz" | `loadPeaks.zijwaarts` groter dan `tearForce` | Als L6 | Als L6 |
| L9 | `ronde10-review.test.ts:655–658`, dezelfde test bij één beeld | De melding noemt "3,9 N zijwaarts, grens 3,5 N"; `loadPeaks.zijwaarts` 3,91 op 2 decimalen | De melding noemt "3,5 N zijwaarts, grens 3,5 N"; `loadPeaks.zijwaarts` gelijk aan `tearForce` binnen 1 %. De rest van de test (één scheur, twee gaten, de melding als bron van de debrief) blijft | Bij 10 Hz liep de belasting in één beeld op tot 3,9 N; bij 120 en 1000 Hz niet. Dat is B8 |
| L10 | `ronde10-review.test.ts:830` en `:838`, B8 | `it.fails` | `it`, met de maat van de test zelf (N13, punt 1) | B8 is opgelost |
| L11 | `annulus.test.ts:145`, "de naald in het weefsel verdraaien … scheurt het boven de grens" | `peak` groter dan `tearForce` | Als L6, alleen als de vaste stap ook de taak MA rekent. Houdt MA zijn eigen stap, dan ongewijzigd | De mitralisannulus houdt zijn eigen model (zie "Niet"); N1 zegt "elke fase van de OK". De bouwer kiest en zet het in het verslag |

### Gevonden bij het bouwen (3 december 2026)

Bij het bouwen bleken nog vier verwachtingen te veranderen die niet in de lijst stonden. Ze staan hier, met dezelfde
twee redenen of de modelversie, en dragen in de tests hun label (`// N5 L<n>`). `N5 lijst` houdt per bestand de oude
regels en een hash van de rest bij; de regelnummers zijn die op `c758d0c` (de testbestanden van de OK zijn daar gelijk
aan `8f5412d`).

| # | Test (regel op `c758d0c`) | Verwachting nu | Wordt | Reden |
| --- | --- | --- | --- | --- |
| L3 | `ronde7.test.ts:120` (niet 116) | Zoals in de lijst | Zoals in de lijst | Alleen het regelnummer in de lijst was fout |
| L9 | `ronde10-review.test.ts:653–656`, dezelfde test als L9 | Bij één beeld toont het paneel niets (0) en de melding van het terugtrekken noemt "3,9 N zijwaarts" | Het paneel toont de grootste belasting van de stappen van dat beeld, gelijk aan de debrief; de scheur is een eigen melding "gescheurd bij 3,5 N (grens 3,5 N)" | Het beeld van 0,1 s is nu twaalf stappen: het gat scheurt al in het weefsel, op dezelfde plek als bij 120 Hz, en niet pas bij het terugtrekken. Dat is B8 |
| L12 | `ronde10-herstel.test.ts:431` en `ronde10-review.test.ts:876` | De modelversie begint met `ok-10.0`; de melding noemt "dit is ok-10.0.2" | `ok-11.1` | N11: de modelversie wordt `ok-11.1` |
| L13 | `ronde10.test.ts:417–425`, de referenties van 10.0 | Spelen bitgelijk na en exporteren bytegelijk | Zelfde gebeurtenissen, gaten, steken en fouten; prikkracht binnen 1 %; zelfde formaat; het model in de export is een ander | N11: een oudere export speelt af met de melding dat de uitkomst kan verschillen; de maas en de vaste stap veranderen de krachten |
| L14 | `ronde10-review.test.ts:785` en `:790`, B7 | Het paneel van T0 toont bij de prik 0,525 N | De prikgrens zelf, 0,30 N (binnen 1 %) | N13, punt 2: de prik valt op het moment van de grens; 0,525 N was de overschrijding van één beeld |
| L16 | `annulus.test.ts:143`, `ronde10-herstel.test.ts:113–114`, `ronde10-review.test.ts:484`, `:646`, `:782`, `:810` (review R11.1, B4) | De test leest de grootste getoonde belasting van een beeld uit `sim.force` | Uit `sim.forcePeak` | `sim.force` is na B4 de belasting van de laatste stap (de getekende maas); de grootste belasting binnen het beeld staat er apart naast. De verwachte getallen veranderen niet |

Twee eigen tests van 11.1 zijn bij het bouwen rechtgezet, zonder de maat te veranderen: `N6 lang beeld` liet de naald
4 mm boven het kussen beginnen (bij 180° ligt de punt op de hoogte van het middelpunt), zodat er niets prikte; en
`N9 eenzijdig` vergeleek de verplaatsing onder het midden van het pincet met zijn diepte, terwijl de koppeling het
gewogen gemiddelde van het vlekje vastlegt. Die test leest nu het vlekje (op 1e-6 mm) en eist dat het midden dieper
gaat. De schacht in `N9` gaat 1,2 mm in plaats van 2 mm omlaag, zodat de punt boven het kussen blijft.

Na de tegenlezing (3 december 2026) zijn vier eigen tests scherper gemaakt; de maat is niet ruimer geworden:

- **N3 mutatie.** Door het herstel van T2 geeft een rechte sleep bij 10 Hz zonder interpolatie van de pose dezelfde
  scheuren: het moment binnen de stap vangt dat nu exact op (ook een gebogen sleep maakte geen verschil tussen
  interpolatie aan en uit). De mutatie zet daarom beide interpolaties uit, de pose en het moment binnen de stap
  (`interpolate: false`); dan meldt de vergelijking het verschil.
- **N7 maas** vergelijkt nu de werkelijke diepte van de punt bij de prik en de plek van de eerste scheur met de wet, in
  plaats van waarden die per definitie gelijk zijn aan de wet (T3).
- **N9 eenzijdig**: de bek raakt het kussen nu echt (voorin geladen, door de hap gedraaid) en de test leest het vlekje
  van de bek zelf (T6).
- **N13 sprong** vergelijkt één beeld van 0,1 s met honderd beelden van 1 ms in plaats van twaalf van 1/120 s, want
  dat waren dezelfde stappen (T8).

### Wat niet in de lijst staat, en waarom

- **Gebeurtenissen.** Geen enkele prik, uitsteek, scheur, fout of steek verandert in aantal of soort. De telling van
  `tears` in "een gescheurd gat is een spleet" (2) en het aantal gaten (3) blijven, ook met de sprong naar het
  grensmoment: de spleet loopt dan tot de plek van de grens in plaats van een fractie verder, en de naald komt er
  binnen de 3 mm van de proef niet meer 2,33 mm buiten.
- **Krachten met een ruime maat.** `toBeCloseTo(…, 1)` (0,05 N of mm) op prikkracht en prikdiepte (H1, H7) en de
  zijwaartse kracht in beeld 20 (`sim.test.ts:139`, 1,5 N) blijven: 1 % valt daarbinnen.
- **De prikkracht in de metrics** (`sim.test.ts:37`, groter dan `punctureForce`). Nu 0,655 N bij een insteekhoek van
  74,9°; op het grensmoment wordt dat de prikgrens bij die hoek, 0,621 N. Nog 3,5 % boven 0,6 N, dus ongewijzigd.
- **De draad.** `threadLoad`, `padPredictions` en de tabel van het protocol zijn formules zonder maas; de tests van H4
  en H7 veranderen niet. `move` rijdt met beelden van 1/240 s; de eindtoestand mag hooguit één stap achterlopen, en
  alle verwachtingen daar gaan over gebeurtenissen die eerder vallen (N13, punt 6).
- **De vorm van de toestand.** `deform.tent.depth`, `deform.shaft`, `force.kind`, `force.needle` en `force.tissue`
  blijven bestaan met dezelfde betekenis; ze worden uit de maas afgeleid. Verandert de betekenis (bijvoorbeeld
  `tent.depth` als verplaatsing van de knoop onder de punt in plaats van het gekoppelde vlekje), dan is dat een
  ontwerpkeuze die eerst in deze lijst komt.
- **De proef van T0** (`sim.test.ts:44`) prikt met de punt op x = 20, z = 16,2 mm: binnen het getekende kussen
  (60 × 40 mm), buiten het kussen van de meting (40 × 30 mm) en 3,8 mm van de rand. De maas moet het getekende kussen
  zijn, en de prik moet daar blijven vallen (nu bij 0,57 mm indrukken). Dicht bij de rand is het kussen slapper; de
  wet geldt daar niet binnen 1 %, en dat hoeft ook niet ("op een heel kussen"). Of de fijne zone voor T0 de hele
  doelzone dekt (ongeveer 45 × 31 mm met de marge van N7) of meeschuift met de naald, beslist de bouwer; de rekentijd
  daarvan is nog niet gemeten (N8).

## Vooraf door experts vast te leggen

Tot er een antwoord is, zijn het aannames en blijven de waarden placeholder.

- **V240.** Is 0,8 N/mm (`or.indent_k1_n_mm`) de hele stijfheid onder de naaldpunt op het oefenkussen, of komt er een
  lokaal kuiltje bij de vervorming van het kussen als geheel? Het model neemt nu het eerste aan (A262). Wat beslist:
  het protocol van ronde 7 op een fysiek kussen, met de indrukking erbij.
- **V241.** Een naald die 7 mm zijwaarts door weefsel wordt getrokken: is dat voor de beoordeling één scheur met een
  lengte, of meerdere scheuren? Dit bepaalt de telling in de debrief (beslispunt 2).
- **V242.** Moet weefsel na loslaten zichtbaar naveren, of is direct terugstaan geloofwaardig genoeg op deze schaal?
- **V243.** Stijfheid, dikte en bevestiging van het fysieke oefenkussen. E en ν zijn nu gekozen zonder meting (A260).

## Besloten door de gebruiker (30 november 2026)

De gebruiker is akkoord met de vier beslispunten zoals voorgesteld:

1. Het model is het quasi-statische kussen van A3, niet XPBD. Het rondeplan krijgt die wijziging bij de pull request
   van 11.1.
2. De scheurregel in 11.1 is sprong; V241 blijft open voor de chirurg.
3. De fijnheid is 1 mm bij de naald (g1), met 1,33 mm als terugval. De meting op de laptop van de gebruiker volgt nog;
   tot dan houdt N8 het voorbehoud dat het tekenen op een GPU niet gemeten is.
4. **Er wordt nog niets gebouwd.** 11.1 begint als pull request #8 (10.0) is samengevoegd, op een branch vanaf dat
   punt. Staat 10.1 (het pincet) dan nog niet in `main`, dan geldt het pincet-deel van N8 en N9 pas zodra het er is.

De beslispunten zoals ze zijn voorgelegd, staan hieronder.

**1 december 2026.** De modelkeuze (punt 1) ligt weer open: de fysicachat beslist of 11.1 quasi-statisch blijft of
XPBD wordt. Tot dan wordt er niet gebouwd.

**3 december 2026, besluit van de gebruiker.** Quasi-statisch blijft, zoals op 30 november. XPBD valt af op de meting
in A2: met de echte massa instabiel, en het haalt B8 niet. 11.1 wordt gebouwd vanaf `main` volgens deel B; de lijst
van N5 geldt zoals ze er staat.

## Beslispunten

1. **Het model: quasi-statisch in plaats van XPBD.** Het rondeplan en de specificatie (§10.7) noemen XPBD. De meting
   laat zien dat XPBD de eis van B8 niet haalt. *Voorstel:* het quasi-statische kussen van A3. *Kies je niets:* het
   voorstel, en het rondeplan krijgt die wijziging bij de pull request van 11.1.
2. **De scheurregel.** *Sprong* houdt de telling van ronde 7 en 10 (drie scheuren in B8), maar de derde ligt zo dicht
   bij het eind dat 3 % andere stijfheid de telling verandert. *Glijden* geeft één scheur met een lengte en is niet
   gevoelig, maar verandert de fouttelling en dus de score. *Voorstel:* sprong in 11.1, zodat de score niet verandert,
   en de vraag aan de chirurg (V241). *Kies je niets:* sprong.
3. **Fijnheid en de meting op je laptop.** *Voorstel:* 1 mm bij de naald in een zone van 20 × 10 mm, drie lagen (g1),
   met 1,33 mm als terugval. Open het bestand `pagina.html` uit dit bericht op de laptop waarop je speelt en stuur de
   regels die verschijnen. *Kies je niets:* g1, en N8 houdt het voorbehoud dat de GPU niet gemeten is.
4. **Wanneer 11.1 begint.** N1 verandert `sim.ts` in alle fasen, en daar werkt de bouwer van ronde 10 nu in.
   *Voorstel:* 11.1 begint pas als 10.0 en 10.1 zijn samengevoegd, op een branch vanaf dat punt; oude exports spelen
   dan met de melding dat de uitkomst kan verschillen. *Kies je niets:* zo.

## Kleine keuzes, door de bouwer gemaakt

| Keuze | Reden |
| --- | --- |
| Het prototype van de fysica-ontwerper is overgenomen in `scripts/dev/r11_kussen/qs.ts` | De map `.werk/` staat niet in git; zo is zijn meting naspeelbaar |
| De fijne zone is voor elke fijne maas 20 × 10 mm gemaakt | Met een kleinere zone valt het vlekje erbuiten en verschuift de scheur |
| Lineair elastisch in 11.1 | Haalt de maat en kost geen iteraties; grote rotaties horen bij 11.2 |
| De wet van ronde 7 blijft de bron van de drempels, via een ijking per maas | Zo blijven de krachten van ronde 7 staan en telt de maas alleen voor de vervorming |
| Vaste stap 1/120 s, plafond 12 | Uit het voorstel; de uitkomst hangt niet van de stap af, het plafond moet 10 Hz dekken |
| Criteria krijgen de letter N | A tot en met M zijn in gebruik |
| Aannames vanaf A260, vragen vanaf V240 | De bouwer van ronde 10 deelt op dit spoor uit vanaf A213 en V207 |
| `docs/rondeplan.md`, `docs/sporen/ok.md`, `scripts/dev/README.md` en `docs/richtlijnen.md` zijn niet aangeraakt | De branches van ronde 10 wijzigen dezelfde regels; zie "Stand en vervolg" |

## Modelwissels

- **`fysica-ontwerper`, één inzet** (regel: het fysisch model van een nieuw mechanisme in een OK-ronde). De vraag:
  welk model geeft op dit kussen een tipkracht, een prikmoment en een scheurtelling die onafhankelijk zijn van substap,
  maas en beeldsnelheid, binnen ongeveer 8 ms fysica per beeld, en welke fijnheid is daarmee haalbaar? Meegegeven: de
  getallen van A2. Opgeleverd: het voorstel van A3 met een prototype en 21 eigen controles.
- De eerste poging brak af op de verbruiksgrens van het account en liet niets achter; na de reset is dezelfde subagent
  hervat. Ik tel dat als één inzet.
- Wat ik daarna zelf deed: het prototype overnemen, alles opnieuw meten, de evenwichtscontrole, de mutatieproef, de
  gebogen baan, de fijne zone, en de browsermeting. Zijn rekentijden kwamen bij mij hoger uit (g1 tijdens glijden 4,2
  tot 7,7 ms tegen zijn 4,1 ms); zijn uitkomsten voor B8 kloppen.

## Stand en vervolg

- **Branch:** `ronde-11-meting`, gepusht, geen pull request. Er is geen productcode veranderd. `pnpm check --snel`
  is groen (827 tests, lint, typecheck); de build en de end-to-endcontroles zijn niet gedraaid, omdat `scripts/dev/`
  daar niet in zit.
- **Bijgewerkt op 1 december** (branch `claude/hopeful-hypatia-tb6zro`, alleen docs): de regel van ronde 11 in het
  overzicht van `docs/rondeplan.md`, de regel in `scripts/dev/README.md`, de twee bronnen in `docs/richtlijnen.md`, de
  lijst van N5, N13, en de werkstand. De aparte werkstand van de meting is opgenomen in `docs/sporen/ok.md`. Het doel
  van ronde 11 in het rondeplan noemt nog XPBD; dat volgt de modelkeuze.
- **Volgende stap:** de fysicachat beslist of 11.1 quasi-statisch blijft of XPBD wordt. Quasi-statisch: 11.1 bouwen
  met `ronde-bouw` volgens deel B. XPBD: eerst de criteria N2, N4, N6 en de toleranties van de lijst van N5 opnieuw
  vastleggen. De meting op de laptop van de gebruiker volgt.
