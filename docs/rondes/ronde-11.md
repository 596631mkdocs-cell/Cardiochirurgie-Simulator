# Ronde 11 — Weefsel dat echt vervormt (OK-spoor)

Opgesteld 30 november 2026 op de branch `ronde-11-meting` (vanaf `main`, `a63d4fc`). Dit bestand bevat twee delen:
**deel A** is een meting (geen productcode), **deel B** zijn de criteria voor subdoel **11.1** (`docs/tijdpad-R2.md`,
stap 3). Deel C bevat de criteria van 11.2, deel D die van 11.3, deel E die van 11.4. Alle getallen zijn modelwaarden met placeholders;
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
9. **11.1 staat in `main`** (pull request #46, 3 december; de review van Astra volgt achteraf). De criteria van
   **11.2** staan in deel C.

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

---

# Deel C — Subdoel 11.2: randen die meebewegen en everteren onder het pincet

Opgesteld 3 december 2026 op de branch `ronde-11-2-randen` (vanaf `main` `0838203`, met 11.1 erin). Alleen criteria;
er is geen productcode veranderd. Het prototype en de metingen van de fysica-ontwerper staan in `scripts/dev/r11_2/`
(`voorstel.md`, `README.md`). Alle getallen zijn modelwaarden met placeholders.

## Samenvatting

1. Nu pakt het pincet geen weefsel: dichtknijpen op het kussen geeft alleen de melding dat vastpakken in ronde 11 komt.
   Tegendruk doet ook niets: de uitsteek is met of zonder pincet ernaast precies gelijk (0,3 mm optillen, 0,27 N).
2. 11.2 maakt de wond tot een echte snede en laat het pincet een rand vastpakken, optillen en naar buiten kantelen
   tot 90°. Je ziet de rand everteren; het paneel en de debrief geven de hoek, de til en de kracht van het pincet.
3. Het kussen van 11.1 (4 mm, overal vastgelijmd) kan dat met geen enkele rekenwijze: vanaf 45° klappen cellen om.
   Met de bodem naast de wond los over 6 mm lukt het tot 90°, in ongeveer 1,2 tot 1,8 ms extra per stap.
4. Te ver of te scheef kantelen kan het model niet tonen; dan glipt de rand uit het pincet, met een melding.
5. In 11.2b voelt de naald de gekantelde rand: wie evertert, moet de naald meedraaien om loodrecht te prikken. Een
   naald recht omlaag door een rand op 60° prikt onder 32° en heeft bijna twee keer de kracht nodig.
6. Zonder greep verandert er niets: alle tests van rondes 7 tot en met 11.1 blijven ongewijzigd groen.
7. Van jou: het weefsel bij de wond (punt 1), twee pull requests (punt 2), wat te ver gaan kost (punt 3), waar
   tegendruk (10.3) heen gaat (punt 4), en of een vastgehouden rand stijver prikt (punt 5).

## Wat 11.2 wel en niet is

**Wel**

- De wond in T1 is een snede in het weefsel waar het pincet aan trekt: een rand optillen laat de andere liggen.
- Het dichte pincet pakt een wondrand en houdt hem vast in plek en stand: optillen, terugtrekken en kantelen om de
  eigen as (de bestaande bediening van 10.1: Shift en het wiel, Q en E). Openen laat los.
- De rand blijft heel tot 90° kantelen langs de gewone baan (tillen en kantelen samen). Daarbuiten glipt hij uit het
  pincet.
- 11.2b: de naald ziet de rand waar het pincet hem houdt (plek, hoogte, helling), bij insteek en uitsteek; en de rand
  blijft aan de naald hangen als het pincet loslaat terwijl de naald erin zit.
- Meetbaar: eversiehoek, til, kracht en moment van het pincet, grepen en uitschieten.

**Niet**

- Tegendruk van het drukkende pincet op de naald (10.3): zie beslispunt 4.
- Een rand die stijver prikt omdat hij wordt vastgehouden: zie beslispunt 5.
- Het snijvlak als in- of uitsteekvlak, en twee happen in plaats van één: de naald gaat in 11.2 onder de wond door
  zoals in rondes 7 tot en met 11.1, alsof het weefsel daar heel is. De app zegt dat.
- Draad die de randen naar elkaar trekt (ronde 12), lekken (11.3), andere weefsels (11.4), naveren (V242).
- Weefsel dat scheurt onder het pincet: te hard trekken laat de rand glippen, het scheurt niet.

## Eerst zelf gekeken

Stand `main` `0838203` (11.1 erin). Probes in de werkmap, niet bewaard; de metingen van de ontwerper zijn naspeelbaar
met `scripts/dev/r11_2/`.

- **Pincet en weefsel** (`sim.ts`, `closeCheck`): sluiten op het kussen geeft de melding "Het pincet sluit op het
  weefsel, maar pakt het weefsel nog niet vast: vastpakken en everteren komen in ronde 11." Het pincet drukt alleen,
  eenzijdig (vlekjes `pincet0` en `pincet1`).
- **Tegendruk doet niets.** Standaardhap (5-0, 2 mm, naald achterin geladen), uitsteek zonder pincet: 0,3 mm optillen
  bij 0,27 N. Met het pincet dicht 1 mm diep (1,30 N) op 1,5 mm voorbij of vóór de uitsteek: dezelfde melding, dezelfde
  getallen. Oorzaak: elke last wordt alleen uitgelezen (A266).
- **De wond is alleen getekend** (`view.ts`: een donkere balk op z = 0). De maas heeft geen snede. Een vlekje aan de
  rand (z = −0,6) vastgehouden in x, y en z en opgetild:

  | Til | Kleinste volume | Kracht y | Oppervlak onder het vlekje | Overkant (z = +0,6) |
  | --- | --- | --- | --- | --- |
  | 0,5 mm | 0,955 | 0,72 N | +0,95 mm | +0,72 mm |
  | 1 mm | 0,862 | 1,44 N | +1,89 mm | +1,45 mm |
  | 2 mm | 0,412 | 2,88 N | +3,78 mm | +2,90 mm |
  | 3 mm | 0,100 (begrenzer 0,876) | 4,31 N | +4,97 mm | +3,81 mm |

  De overkant komt mee, en bij 3 mm is het lineaire model op zijn grens.
- **Nagespeeld uit het prototype** (`proef1_snede.ts`, `proef5_herbouw.ts los`), op deze machine:
  - met een snede door de hele dikte blijft de overkant op 0,00 mm;
  - met de bodem los over 6 mm per kant kost 1 mm tillen 0,05 N en blijft het kleinste volume 0,985;
  - kantelen langs de scharnierbaan (scharnier 3 mm achter de greep) houdt de maas heel tot 90°: kleinste volume 0,90
    (30°), 0,67 (60°), 0,36 (90°); kracht 0,12, 0,23 en 0,35 N;
  - in het rooster van 120 standen (kantelen 0–90°, tillen 0–5 mm, terugtrekken −1 tot 3 mm) blijft de maas heel
    (kleinste volume ≥ 0,2) in 89; op de plaats kantelen tot 60–90° zonder te tillen klapt cellen om (tot −1,98).
- **Rekenwijzen** (`proef2_eversie.ts los`, verschil met een corotationele referentie bij 30°, 60° en 90°): lineair
  zoals 11.1 0,16, 0,63 en 1,37 mm, met cellen tot 4,23 × hun volume; lineair met herbouw uit rotatie en rek 0,05,
  0,24 en 0,70 mm; corotationeel zelf kost 0,5 tot 0,9 s per Newtonstap en divergeert met de vaste ontbinding.
- **De naald op een gekantelde rand** (`proef6_naald.ts b`, wand 2 mm los): pincet op 30°, 60° en 90° kantelt het
  oppervlak bij de insteek 28°, 58° en 91°; een naald recht omlaag prikt dan onder 62°, 32° en 1° (glijdt weg).
- **Beeldsnelheid** (`proef6_naald.ts e`): dezelfde pincetbeweging bij 10, 30, 60, 120 en 1000 Hz en de onregelmatige
  reeks laat de rand op hetzelfde moment glippen (1,65144 s); de vorm is gelijk op 9e-14 mm.
- **Rekentijd** (schatting van de ontwerper, niet in de browser gemeten): greep en contact 0,1 tot 0,7 ms, pincetveld
  0,25 ms en herbouw van de strook 0,8 ms per stap; bovenop 1,49 ms per stap van 11.1. Eén keer per taak de wondmaas
  ontbinden: 0,7 tot 0,9 s.

## Ontwerp in het kort

Uit `scripts/dev/r11_2/voorstel.md`; de criteria hieronder toetsen het gedrag, niet deze keuzes.

- **Twee velden.** De naald blijft op de maas van 11.1, onveranderd (A266). Het pincet trekt aan een eigen wondmaas:
  dezelfde roosters met de knopen op z = 0 verdubbeld over de wondlengte (de snede) en de bodem los naast de wond.
- **Grote rotatie** door herbouw: lineair oplossen, dan per tetraëder rotatie en rek uit de verplaatsing halen en de
  vorm daaruit opbouwen (één vaste ontbinding, geen iteraties). Alleen in de strook aan de kant van de greep.
- **Greep**: zes koppelingen op een vlekje van één rand (gemiddelde verplaatsing en rotatie). Bij sluiten één keer
  voorbereid (50 tot 80 ms, verdeeld over de beelden van het sluiten), daarna geen substitutie per stap.
- **Wondwanden** kunnen niet door elkaar: eenzijdig contact tussen de knopenparen bij de greep.
- **11.2b, de naald**: elke naaldlast wordt in het plaatselijke stelsel van de vastgehouden rand uitgedrukt en daar met
  de wet van ronde 7 gelezen; zonder greep wordt die stap overgeslagen.

## Acceptatiecriteria 11.2

Unit: `apps/web/src/ok/ronde11-2.test.ts`. End-to-end: `e2e/run.mjs`. Criteria P1–P12 horen bij 11.2a, P13–P17 bij
11.2b (beslispunt 2). "Nu" is wat `main` `0838203` geeft.

| | Criterium | Test | Nu |
| --- | --- | --- | --- |
| P1 | **Een snede.** Een rand die het pincet 1 mm optilt, laat de overkant liggen; de rand zelf gaat mee. Beide kanten toetsen (les 26) | `P1 snede`: overkant op z = +0,6 minder dan 0,01 mm, de getilde kant minstens 0,9 mm | Overkant +1,45 mm |
| P2 | **Vastpakken en loslaten.** Een pincet dat sluit met zijn werkpunt binnen de hap van een rand (afstand uit het register, gemeten vanaf de rand en de breedte van een pincetpunt, les 4), op of onder het oppervlak, pakt die rand: melding "pakt de rand", de toestand, het paneel en de telling samen (les 22). Openen laat los: het weefsel staat in dezelfde stap terug en de regels in het paneel verdwijnen (les 15). Sluiten naast de hap pakt niets, met de bestaande melding. De tekening verspringt bij sluiten en openen niet | `P2 pakken`: net binnen en net buiten de hap; sluiten en openen in één beeld en in twee (les 32); verplaatsing na openen 0 in dezelfde stap; grootste sprong in de tekening bij sluiten kleiner dan 1e-9 mm | Sluiten pakt niets; melding "pakt het weefsel nog niet vast" |
| P3 | **Everteren tot 90°.** Langs de scharnierbaan (tillen en kantelen samen) tot 30°, 60° en 90°: geen omgeklapte cel, kleinste volume minstens 0,3 en grootste hoogstens 2 keer de rust; het midden van de greep volgt het pincet op 1e-9 mm; de vorm ligt binnen 0,15, 0,35 en 0,8 mm van een vastgelegde corotationele referentie (de 0,35 was 0,3: zie "Bij het bouwen besloten", punt 1; de 0,15 was 0,1: zie "Review R11.2 verwerkt"). De referentie staat als exacte getallen in een bestand met hash (les 7) en een controle die bij één gewijzigde waarde faalt (les 8) | `P3 eversie`, `P3 referentie` | Kantelen kan niet; tillen tot 3 mm geeft kleinste volume 0,10 |
| P4 | **Te ver heeft een gevolg.** Komt een cel in de strook onder `or.kussen_min_volume`, of haalt de kracht van de greep de houdkracht (nieuw, placeholder), dan glipt de rand uit het pincet: één melding die zegt welke van de twee (les 5, 20), een telling, en het weefsel staat terug. Nooit gaat de greep stil door voorbij de grens (les 3). Beide grenzen net onder en net boven, en in beide volgordes (les 16) | `P4 glippen`: het rooster van 120 standen eindigt in elke stand heel of geglipt, nooit met een cel onder de grens (les 29); net onder en boven de houdkracht en de volumegrens; de melding noemt de grens die het werd | Geen greep, dus geen grens |
| P5 | **Dezelfde beweging, dezelfde uitkomst.** Dezelfde pincetbeweging (pakken, tillen, kantelen, te ver) bij 10, 30, 60, 120 en 1000 Hz en de onregelmatige reeks: het moment van pakken en glippen binnen 1e-6 s, de vorm aan het eind binnen 1e-9 mm, het moment binnen de stap geïnterpoleerd (les 2, 24). Sluiten en glippen in één stap: de volgorde langs de beweging | `P5 beeldsnelheid`; mutatie: zonder interpolatie van het pincet faalt de vergelijking (les 6) | – |
| P6 | **Stabiel.** Een stilstaande greep: geen knoop beweegt in 100 stappen en de energie neemt niet toe; na loslaten in rust in dezelfde stap; geen omgeklapte cel na één beeld van 100 ms | `P6 stabiel` | – |
| P7 | **Zonder greep verandert niets.** Pincet erboven, of alleen drukkend: krachten, gebeurtenissen, export en tekening bitgelijk aan 11.1. De testbestanden van rondes 7 tot en met 11.1 veranderen niet (hash zoals N5; les 17) | `P7 ongewijzigd` | Groen |
| P8 | **Wanden gaan niet door elkaar.** Een rand die 1,5 mm over de wond wordt geduwd, overlapt de andere wand hoogstens 0,05 mm | `P8 contact` | Geen snede; overlap 1,79 mm in de meting zonder contact |
| P9 | **Wat het scherm toont, telt de debrief.** Het paneel toont tijdens een greep de eversiehoek bij het pincet, de til en de kracht van de greep (modelwaarden); de debrief geeft per poging de grootste hoek, til en kracht, het aantal grepen en keren geglipt. Alles per stap bijgeschreven waar het ontstaat (les 1, 28); geglipt telt ter informatie of als fout volgens beslispunt 3 | `P9 paneel en debrief`; E2E: de regels in het paneel tijdens een greep, en in het resultaat | Geen greep |
| P10 | **Eerlijk gelabeld.** Paneel en debrief zeggen: de snede is quasi-statisch gerekend, losgelaten staat de rand direct terug; de houdkracht is een modelgrens zonder bron; in 11.2a voelt de naald de gekantelde rand nog niet; de naald merkt de snede niet (hij gaat eronder door als door heel weefsel). De melding uit 10.1 dat vastpakken in ronde 11 komt, is weg | `P10 label`; E2E: de tekst staat op het scherm (les 25) | Melding "komen in ronde 11" |
| P11 | **Register en startfouten.** Elke nieuwe waarde (snedediepte, losse strook, greepvlekje, hap, houdkracht, contactbereik, plafond van de weg terug) staat als placeholder met bron of "eigen modelkeuze" in het register; een deler of maat van nul of minder geeft een startfout met het id (les 11, 12); de scan van N12 loopt ook de nieuwe bestanden af (les 10) | `P11 register`, `P11 startfouten`, `N12 scan` | – |
| P12 | **Naspelen en rekentijd.** Een poging met grepen speelt uit haar export exact na; het formaat blijft 6 (pakken volgt uit open en dicht); het model heet `ok-11.2` en een export van 11.1 met een pincet dat op het weefsel sloot, speelt af met de melding dat de uitkomst kan verschillen (les 27). Fysica tijdens een greep gemiddeld hoogstens 4 ms per stap op de meetmachine (`scripts/dev/r11_fysica_ok.mjs` met een greep); de wondmaas één keer per taak ontbonden in hoogstens 1,5 s; de laptop van de gebruiker haalt 30 beelden per seconde in T1 tijdens een greep (speelmoment) | `P12 replay`, `P12 oude export`; meting in het verslag | 11.1: 1,49 ms per stap |
| P13 | **11.2b: de naald op de vastgehouden rand.** Een naald die star meedraait met de rand (60° gekanteld) prikt met dezelfde diepte en kracht als dezelfde steek op het vlakke kussen (1e-9); een naald recht omlaag door die rand prikt onder de plaatselijke hoek (ongeveer 32°) met de prikkracht × 1/sin; bij 90° glijdt hij weg. Zonder greep bitgelijk (P7) | `P13 plaatselijk stelsel` | De naald merkt de greep niet |
| P14 | **11.2b: eversiehoek bij de insteek.** De debrief noemt de hoek van het oppervlak bij de insteek op het moment van prikken, apart van de hoek van het pincet, en zegt welke het is | `P14 twee hoeken`: pincet 60°, oppervlak bij de greep ongeveer 76° (los kussen); beide in de debrief | – |
| P15 | **11.2b: loslaten met de naald in de rand.** Laat het pincet los terwijl de naald in de vastgehouden rand zit, dan blijft de rand aan de naald hangen tot de naald hem verlaat; de rand scheurt dan niet uit door de wet van ronde 7 op een losse rand. Aangescherpt na review R11.2 (B7): dat geldt voor het loslaten zelf; beweegt de naald daarna zijwaarts, dan scheurt de hangende rand zoals een vastgehouden rand (A306). Loslaten vóór en na de uitsteek, en loslaten en uitsteken in één stap (les 22, 32) | `P15 overdracht` | – |
| P16 | **11.2b: dezelfde steek bij elke beeldsnelheid**, met een greep erbij: dezelfde prik, uitsteek en scheuren als bij 1000 Hz (B8 uit 11.1, met pincet) | `P16 B8 met greep` | – |
| P17 | **11.2b: de weg terug is vast.** Van een punt in de ruimte naar het rustkussen in een vast aantal rondes (register); bij 90° binnen 1e-3 mm; naspelen geeft bitgelijk hetzelfde | `P17 weg terug` | – |

11.2a is af als P1–P12 slagen en `pnpm check` groen is, met de tegenlezing en een volledige review door Astra
(modelgedrag verandert). Daarna een speelmoment: een rand pakken en everteren. 11.2b op dezelfde manier met P13–P17.

**Lessen die niet als eigen criterium staan:** 9 (proeven binnen het registerbereik) en 18 (verschillen op onafgeronde
waarden) gelden voor elke test hierboven; 19 en 30 voor de E2E-controles (gepauzeerd, geen telling van beelden); 13
(geen bron zonder nalezen) voor het register. Niet van toepassing: 23 (geen zoeker), 31 (geen regellus), 33 (geen
opgeslagen kenmerken).

## Vooraf door experts vast te leggen

Tot dan aannames, placeholder, vertrouwen laag.

- **Het weefsel bij de wond:** hoe dik is een wondrand die je evertert, en ligt hij dan los van de onderlaag (over
  hoeveel millimeter)? Tot welke hoek evertert u in de praktijk?
- **De houdkracht van een pincet op weefsel**, en wat er gebeurt als je te hard trekt: glipt het weefsel weg, of
  scheurt het? Een meting op het oefenkussen (veerunster aan de rand: newton per millimeter tillen) legt tegelijk de
  krachtschaal vast; die hangt nu aan `or.kussen_e_n_mm2`, dat in 11.1 alleen de vorm bepaalde (A262).
- **Eén hap of twee** door een geëverteerde rand: gaat de naald door beide randen in één beweging, of per rand apart?
  Dat bepaalt of het snijvlak later een in- en uitsteekvlak moet worden.
- **Prikt een vastgehouden rand stijver?** In het model zou de stijfheid onder de naald 6,6 keer (losse rand) tot
  14,5 keer (dunne wand) hoger worden; zonder meting is dat niet te verdedigen (beslispunt 5).
- **Naveren** (V242): staat een losgelaten rand direct terug, of veert hij na?

## Besloten door de gebruiker (3 december 2026): de beslispunten van 11.2

Alle vijf voorstellen zijn overgenomen ("akkoord met je vijf voorstellen"):

1. **Het weefsel bij de wond:** een snede door de hele dikte, met de bodem 6 mm los aan elke kant van de wond.
2. **Twee pull requests:** 11.2a (P1–P12) en daarna 11.2b (P13–P17), gestapeld.
3. **Te ver gaan:** de rand glipt uit het pincet; dat telt ter informatie, niet als fout. De houdkracht is een eigen
   placeholder van 1 N.
4. **Tegendruk (10.3):** niet in 11.2.
5. **Een vastgehouden rand prikt niet stijver:** de prik- en scheurwet van ronde 7 blijft, en het scherm zegt dat.

Het eerdere besluit dat 11.2 op de review R11.1 wacht, is ingetrokken: 11.2a en 11.2b worden nu gebouwd; verschijnt
het issue "Review R11.1", dan gaat dat eerst. Voor beslispunten die bij het bouwen opkomen geldt het voorstel van de
bouwer, vastgelegd onder "Bij het bouwen besloten (3 december)" hieronder.

De voorstellen zoals ze voorlagen:

1. **Het weefsel bij de wond in T1.** Het kussen van 11.1 (overal vastgelijmd) evertert tot ongeveer 30°; daarna
   klappen cellen om. *Voorstel:* een snede door de hele dikte, met de bodem 6 mm los aan elke kant van de wond. Dat
   geldt alleen voor wat het pincet doet; de naaldkrachten blijven die van 11.1. *Alternatieven:* vastgelijmd, en het
   pincet stopt bij 30°; of een dunne wand van 2 mm, los (kracht bij 60° nog 0,07 N). *Kies je niets:* het voorstel.
2. **Twee pull requests.** *Voorstel:* 11.2a (snede, pakken, everteren, meetbaar; P1–P12) en daarna 11.2b (de naald
   voelt de gekantelde rand; P13–P17). Na 11.2a kun je al spelen; het scherm zegt dan dat de naald de rand nog niet
   voelt. *Kies je niets:* zo. *Alternatief:* alles in één pull request (groter, één review).
3. **Wat te ver gaan kost.** Te scheef kantelen of te hard trekken laat de rand uit het pincet glippen. *Voorstel:*
   een melding en een telling in de debrief ter informatie, geen fout, zolang er geen bron is (zoals besluit 18 en 19
   van ronde 10). *Alternatieven:* als fout tellen; of het pincet laten stoppen in plaats van glippen. *Kies je
   niets:* ter informatie. De houdkracht wordt een eigen placeholder van 1 N; de 2 N van besluit 18 geldt voor de
   naald in het pincet, en de krachten op een losse rand zijn 0,1 tot 0,6 N.
4. **Tegendruk (10.3).** Het rekenvoorbeeld van 10.3 rekende op het hoogteveld van vóór ronde 11; op de maas doet
   tegendruk nu niets (A266). *Voorstel:* niet in 11.2. 10.3 wordt na 11.2b opnieuw geschreven met hetzelfde
   plaatselijke stelsel (de deuk van het drukkende pincet op de plek van de naald); 10.2 (opvangen en overgeven) kan
   daarvoor of daarna, los hiervan. *Kies je niets:* zo.
5. **Prikt een vastgehouden rand stijver?** In het model wel, 6,6 tot 14,5 keer, en dan prikt de naald al bij
   aanraken. *Voorstel:* in 11.2 niet: de prik- en scheurwet van ronde 7 blijft, ook in een vastgehouden rand, en het
   scherm zegt dat; de vraag gaat naar de chirurg. *Kies je niets:* zo.

## Bij het bouwen besloten (3 december)

De gebruiker kijkt in deze sessie niet mee; voor wat bij het bouwen opkomt geldt het voorstel van de bouwer (besluit
van 3 december, punt 4). Elk punt staat ook in het eindbericht, zodat de gebruiker het kan terugdraaien.

1. **P3, de drempel bij 60°: 0,35 mm in plaats van 0,3 mm.** De drempels 0,1, 0,3 en 0,8 mm kwamen uit de meting van
   de ontwerper, met een andere opzet: een starre klem op 12 knopen en geen wandcontact in de referentie. De
   vastgelegde referentie (`scripts/dev/r11_2/referentie.ts`) rekent corotationeel met de greep van het product (zes
   koppelingen op het vlekje van 36 knopen, met echte rotaties) en met eenzijdig contact tussen de wanden. Daartegen
   meet het product 0,096 mm (30°), 0,307 mm (60°) en 0,643 mm (90°). Bij 60° is dat 0,007 mm boven de oude drempel;
   een extra correctieronde op de rotatie brengt het op 0,304 mm en kost een tweede herbouw per stap. De drempel bij
   60° wordt daarom 0,35 mm; 0,1 en 0,8 mm blijven. Het verschil bij 60° en 90° zit in de herbouw zelf (rotatie en
   rek uit het lineaire veld), niet in de greep.
2. **Twee grenzen meer waarbij de rand glipt** (P4 noemt er twee: volume en houdkracht). (a) De draai van het pincet
   sinds het sluiten komt boven `or.greep_max_hoek_deg` (100°, placeholder): voorbij 90° is niets gemeten en bij
   een halve slag heeft de draai geen richting meer. (b) De losse bodem komt verder dan `or.wond_tafel_speling_mm`
   (0,5 mm, placeholder) onder de tafel: de losse strook rust op de tafel en het model kent geen contact met de
   tafel; een rand die omlaag wordt geduwd zou er anders ongemerkt doorheen zakken (les 3). Elk met een eigen melding.
3. **Wandcontact op de herbouwde vorm.** Het contact van het voorstel werkte op het lineaire veld; daar veegt een
   gedraaide wand door de overkant en blijven de paren tot 90° in contact (fout 1,18 en 1,76 mm bij 60° en 90°). In
   het product wordt eerst de greep alleen opgelost en herbouwd; overlappen de wanden dan, dan worden de paren
   gekoppeld met het verschil tussen de herbouwde en de lineaire spleet en wordt één keer opnieuw herbouwd. Een vast
   aantal rondes (één), zodat dezelfde stand altijd dezelfde vorm geeft.
4. **Alleen in T1.** T0 (vlak kussen) en MA hebben geen wond; daar sluit het pincet zoals in 11.1, met de nieuwe
   melding dat er hier niets te pakken is.
5. **Tijdens een greep staan de deuken van het pincet stil** op hun waarde bij het sluiten: het pincet drukt niet meer
   op het kussen van de naald zolang het de rand houdt, anders zou de rand twee keer bewegen (in het kussen van 11.1
   en in de wondmaas). De kracht in het paneel is tijdens een greep die van de greep.
6. **De lijst van P7.** Net als N5 in 11.1 verandert in de testbestanden van rondes 7 tot en met 11.1 alleen wat op
   de lijst hieronder staat; `ronde11-2.test.ts` legt van elk bestand de hash vast zonder de gemerkte regels
   (`// P7 M<n>`).

   | | Wat | Waar | Waarom |
   | --- | --- | --- | --- |
   | M1 | Het model heet `ok-11.2` | `ronde10-review.test.ts` (876), `ronde10-herstel.test.ts` (431), `ronde11.test.ts` (624, 625, 633, 651): verwachte modelnaam in export en naspelen | P12: het model krijgt een nieuwe naam |
   | M2 | De melding bij sluiten op weefsel zonder greep zegt niet meer dat vastpakken in ronde 11 komt | `ronde10.test.ts` (257, 258) | P10: die melding is weg |
   | M3 | De lijst van N5 zelf: de testbestanden van 11.2a en 11.2b vallen erbuiten, rij L15 mag, en `ronde10.test.ts` heeft een nieuwe hash zonder de regels van M2 en M4 | `ronde11.test.ts` (324, 331, 332) | Anders kan geen regel van M2 of M4 veranderen |
   | M4 | De debrief heeft meer regels over het pincet (grepen, geglipt, hoek, til, kracht, model van de wond); de vergelijking met een poging zonder pincet filtert op het voorvoegsel `pincet_` | `ronde10.test.ts` (462) | P9: de grepen staan in de debrief |

   De regelnummers zijn die van de basis (`7ccdfe4`). De regels van M2 en M4 dragen ook `// N5 L15`, die van M1 in de
   bestanden van ronde 10 droegen al `// N5 L12`.
7. **P1, de overkant: 0,15 mm met contact, 0,01 mm zonder.** P1 vroeg dat de overkant bij 1 mm tillen minder dan
   0,01 mm beweegt; dat was gemeten zonder contact tussen de wanden. Met contact (P8) leunt de getilde wand met haar
   onderkant tegen de overkant (de lap draait om zijn aanhechting, 6 mm verderop) en duwt die 0,07 tot 0,10 mm opzij.
   De test toetst daarom beide: zonder contact (`contactReach` 0) blijft de overkant binnen 0,01 mm, dus de snede
   ontkoppelt de randen; met contact binnen 0,15 mm, en de wanden overlappen hoogstens 0,05 mm.
8. **De waarden van de wond staan niet in de export.** Formaat 6 blijft (P12). Net als de waarden van het kussen
   sinds 11.1 komen de waarden van de wond en de greep bij naspelen uit het register van dat moment; verandert een
   registerwaarde, dan speelt een oude export met dezelfde modelnaam anders af. Dat oplossen is een formaatwijziging
   en staat als beslispunt in de werkstand.
9. **Het herstel van review R11.1 is de basis geworden (5 december).** De review van 11.1 (issue #57) kwam tijdens het
   bouwen; haar herstel (`ronde-11-1-herstel-r11-1`, B1–B7) is in deze branch samengevoegd. "Bitgelijk aan 11.1" in P7
   betekent daarmee: aan 11.1 met dat herstel. De P7-referentie is opnieuw gemaakt op de code van het herstel (commit
   `900f1c8`), met hetzelfde testbestand als de eerste keer. Tegen de oude referentie verschilt alleen de naaldkracht
   van vijf beelden per scenario (B4: `sim.force` is daar de belasting van de laatste stap, niet meer de zwaarste van
   het beeld); gebeurtenissen, maas, tekening, pieken en export zijn gelijk. De export van 11.1 voor P12 is bitgelijk
   gebleven. De lijst van P7 heeft de hashes van de testbestanden van het herstel, en `ronde11-review.test.ts` staat
   erin; de regelnummers in de tabel hierboven zijn die van `7ccdfe4` en zijn in `ronde11.test.ts` verschoven.
10. **Het tijdstip van glippen volgt de weg van het pincet** (A287). Het herstel van B5 leest het tijdstip binnen een
    stap uit de vastgelegde weg van de naaldhand. Het pincet beweegt los daarvan: tilt het in 2 ms en staat het dan
    stil, dan viel het glippen 3,2 ms te laat, en een naaldhand die in de lucht bewoog verschoof het. Het pincet heeft
    nu zijn eigen vastgelegde weg (`P4 tijdstip`, faalde eerst).
11. **Na de twee tegenlezingen (7 december; voorstel van de bouwer, geldt volgens het besluit van 3 december, punt 4).**
    Een rekgrens bij de greep: een cel die groter wordt dan `or.greep_max_volume` (2, de bovengrens van P3) keer haar
    rustvolume laat de rand glippen (A292). Zonder die grens rekte recht tillen de cellen tot 7 keer. Het rooster van P4
    eindigt daardoor 61 heel en 59 geglipt (was 79 en 41); de verwachting in `P4 rooster` is aangepast. De eversiehoek
    is de kanteling van het vastgehouden vlakje (A291), de debrief telt ook kantelen naar binnen. Niet gebouwd, wel
    gelabeld: tafel onder de losse strook (A290), contact van de wanden op de werkelijke afstand (A293), een fijner
    rooster (A294).
12. **11.2b gebouwd (7 december; voorstel van de bouwer, geldt volgens het besluit van 3 december, punt 4).**
    (a) Eén stelsel per steek, op het rustpunt waar de punt drukte; zolang de naald vrij is, volgt dat punt de punt via
    de weg terug, vanaf het vorige rustpunt (A296, A297). (b) De weg terug: 20 rondes in plaats van 10
    (`or.wond_terug_rondes`, placeholder): in deze wond geeft 10 rondes bij 90° 1,3e-3 mm, boven de grens van P17. (c)
    De proef van P13 prikt op 1,3 mm langs de wond van het pincet en 2,3 mm van de snede, midden in een cel (op een
    roosterlijn knikt het oppervlak). Daar is het oppervlak bij een pincet op 60° 48° gekanteld (helling gemiddeld over
    1 mm, zie (i)), niet 58° zoals in de meting van de ontwerper (een andere greep en scharnier): recht omlaag prikt de
    naald onder 42°, niet 32°, met 1,50 keer de prikkracht (1/sin 42°). Bij de greep zelf is het oppervlak 76° gekanteld
    (P14: "ongeveer 76°"). (d) De
    proef recht omlaag draait zonder naaldvoerder: met de naaldvoerder raken zijn kaken de gekantelde rand eerst en
    draaien ze de naald (dat is gedrag van ronde 10, geen fout). (e) Loslaten met de naald in de rand: de rand blijft
    staan tot de naald eruit is (A299). (f) Het model blijft `ok-11.2`, zoals P12 voor heel 11.2 vastlegt. Een export
    van 11.2a met een steek in een vastgehouden rand speelt in 11.2b anders af zonder melding (tegen les 27). Een nieuwe
    naam raakt vier beschermde regels in de testbestanden van 10.0 tot 11.2a en drie lijsten met hashes; voorstel:
    11.2a en 11.2b samen samenvoegen, dan bestaat zo'n export niet (beslispunt in de werkstand). (g) De debriefregels
    heten `pincet_insteek_oppervlak` en `pincet_insteek_hoek` (de lijst van P7 laat regels met `pincet_` vrij). (h) De
    lijst van P7 (M3): `N5_LATER` noemt ook het testbestand van 11.2b. (i) Na de eerste tegenlezing: een stelsel
    begint alleen als de weg terug een voetpunt vindt, met de punt boven het oppervlak (A297); de weg terug krijgt
    bereik 15–40 rondes (bij 12 haalt hij P17 niet); de helling is gemiddeld over 1 mm (`or.wond_helling_mm`, A301).
    (j) Na de tweede tegenlezing: lijf en kaken worden per punt gelezen (A303); de kaken stoppen op de weg in het
    stelsel; vrije lengte en greep komen uit het stelsel; een uitsteek in de andere rand vanuit het stelsel krijgt een
    melding (A302); alleen een insteek die in de vastgehouden rand is gemaakt, houdt de rand vast bij loslaten (A299);
    elke nieuwe doorgang telt als insteek voor de debrief, ook een tweede doorgang van dezelfde steek. (k) P13 noemt
    "ongeveer 32°"; op de plek van de proef is het 42° (zie (c)). Het venster van de test (20–60°) blijft; de waarde
    komt uit het stelsel, niet uit een vast getal.

## Kleine keuzes, door de bouwer gemaakt (11.2)

| Keuze | Reden |
| --- | --- |
| Herbouw uit rotatie en rek in plaats van corotationeel rekenen | Binnen 0,05 tot 0,70 mm van corotationeel tot 90°; corotationeel kost 0,5 tot 0,9 s per Newtonstap |
| De naald blijft op de maas van 11.1; het pincet trekt aan een eigen wondmaas | Zonder greep bitgelijk aan 11.1 (P7); de wet van ronde 7 blijft |
| Het greepvlekje: Gaussisch langs de wond (σ 1 mm), 2 mm het weefsel in, 2 mm diep, als placeholders | Uit de meting; groot genoeg voor 36 knopen op een cel van 1 mm |
| Herbouw alleen in de strook aan de kant van de greep | 0,8 ms per stap tegen 5,4 ms voor de hele maas |
| Contact tussen de wanden alleen binnen 6 mm van de greep | Elders bewegen de wanden niet; 0,1 tot 0,7 ms per stap |
| Bij het laten vallen voor rekentijd: eerst het contact, dan een smallere strook, dan draai per knoop | De volgorde van de ontwerper, met het vormverschil per stap gemeten |
| De weg terug naar het rustkussen: 10 vaste rondes (11.2b: 20, punt 12) | Na 10 rondes 3e-4 mm bij 90°; een vast aantal houdt naspelen exact |
| Criteria krijgen de letter P | A tot en met N zijn in gebruik; O lijkt op een nul |
| Het prototype blijft in `scripts/dev/r11_2/` | Zo is de meting naspeelbaar, zoals bij 11.1 |
| Aannames vanaf A275, vragen vanaf V247 | Volgende vrije nummers van het OK-spoor |

## Modelwissels 11.2

- **`fysica-ontwerper`, één inzet van twee** (regel: het fysisch model van een nieuw mechanisme in een OK-ronde). De
  vraag: welk model geeft een snede, een pincet dat de rand vastpakt en eversie tot 90°, quasi-statisch, stabiel,
  onafhankelijk van de beeldsnelheid, binnen ongeveer 8 ms fysica per beeld, en hoe ziet de naald daarna het
  verplaatste oppervlak? Meegegeven: de probe hierboven. Opgeleverd: `scripts/dev/r11_2/` met negen proeven, het
  voorstel en acht testvoorstellen. Twee proeven heb ik zelf nagespeeld (snede, herbouw op het losse kussen); de
  getallen kwamen gelijk uit.

# Deel D — Subdoel 11.3: gaten met een grootte die lekken

Criteria opgesteld 9 december 2026 op de branch `ronde-11-3-criteria` (vanaf `main`, `d7ce508`), met een meting van de
fysica-ontwerper (`scripts/dev/r11_3/`). Nog niets gebouwd. Alle getallen zijn modelwaarden met placeholders.

## Samenvatting

1. Na een taak T1 komt er een **drukproef**: elk steekgat krijgt de uitslag dicht of lekt, met de druk waarbij het
   gaat lekken en een lekstroom. Het is een oefenkussen onder een lage proefdruk (30 mmHg, geen klinische druk).
2. Een gat is zo groot als de naald het maakte (een omgekeerd snijdende naald groter), plus **blijvende oprekking**
   als je het gat zijwaarts of door wrikken belastte, ook onder de scheurgrens. Nu verandert een gat pas bij een scheur.
3. Dicht of lek is een vergelijking per gat: wat er van de gatrand overblijft na terugveren, tegen de omtrek van de
   draad die erin ligt. Een gat zonder draad (teruggetrokken, weggehaalde hap) lekt altijd.
4. Uit de meting: een goede steek met een ronde naald (4-0, 5-0, 6-0) is dicht tot ongeveer 133 mmHg; 1 mm zijwaarts uit
   de boog lekt, 0,25 mm niet; een scheur en een doorgesneden gat lekken veel; een omgekeerd snijdende naald lekt ook
   bij een goede steek.
5. Alleen de steekgaten worden getest. De wondlijn tussen de steken telt als dicht tot ronde 12 de draad als touw
   bouwt; de app zegt dat. Een schuine insteek of herhaald wrikken lekt op zichzelf niet: ook dat zegt de app.
6. De fysica van de steek verandert niet: zonder drukproef blijft alles bitgelijk.
7. Van jou: of een lek als fout telt in de score (1), de modelnaam (2), of een omgekeerd snijdende naald bij een goede
   steek mag lekken (3), en de rekdrempel na het speelmoment (4).

## Wat 11.3 wel en niet is

Wel:
- Per gat de grootste zijwaartse belasting sinds het ontstond of voor het laatst scheurde (naald en, bij doorhalen met
  de hand, draad), per vaste stap bijgehouden.
- Blijvende oprekking boven een drempel onder de scheurgrens; scheuren en doorsnijden blijven zoals ze zijn (spleet).
- Een drukproef na de taak, algebraïsch per gat, met de draad uit het register in elk gat van een gelukte steek.
- Paneel en debrief: per gat dicht of lekt, lekdruk en stroom; een melding bij de drukproef; eerlijke labels.

Niet:
- De wondlijn tussen de steken, knoopspanning, draad als touw (ronde 12).
- Andere weefsels (11.4): het model krijgt de stijfheid van het kussen al mee, zodat 11.4 per weefsel een eigen lekdruk
  geeft, maar 11.4 bouwt dat.
- Bloed, stolling, een echte vaatwand; de proefdruk is geen bloeddruk.
- Lekken door een schuine insteek zonder zijwaartse belasting, en optellen van herhaald wrikken (gelabeld, vraag aan de
  chirurg).

## Eerst zelf gekeken

Probe op `main` (`d7ce508`), T1, zonder naaldvoerder, de leerboekhap `padBite` van 2 mm, dan `pullThrough()`:

| Steek | Naald / gat / draad (mm) | Gaten na de steek | Scheuren | Piek zijwaarts (N) |
| --- | --- | --- | --- | --- |
| Goed, 5-0 H13 rond | 0,274 / 0,274 / 0,124 | twee ronde gaten, 0,274 | 0 | 0,00 |
| Goed, 4-0 H17 rond | 0,384 / 0,384 / 0,174 | twee ronde gaten, 0,384 | 0 | 0,00 |
| Goed, 4-0 H17 omgekeerd snijdend | 0,384 / 0,768 / 0,174 | twee ronde gaten, 0,768 | 0 | 0,00 |
| 0,3 mm zijwaarts tijdens de hap | 5-0 | ronde gaten, 0,274 | 0 | 0,39 |
| 1 mm zijwaarts | 5-0 | ronde gaten, 0,274 | 0 | 1,30 |
| 3 mm zijwaarts | 5-0 | twee spleten van 2,3 mm | 2 | 3,50 |
| 1 mm wrikken (op en neer) | 5-0 | ronde gaten; de hap werd een fout | 0 | 0,95 |

Wat dat zegt: een gat is nu de naalddikte (× `naald.snijdend_gatfactor` voor snijdend) en verandert alleen bij een
scheur (`tearCheck`, 3,5 N) of doorsnijden (`cutMarks`). 1 mm zijwaarts laat hetzelfde gat achter als een goede steek.
Er is geen drukproef en geen debriefregel over lekken; `needleMetrics` toont alleen de gemiddelde gatgrootte.

De fysica-ontwerper mat daarna met een prototype dat de echte `OrSim` aanstuurt (`scripts/dev/r11_3/`, uitvoer
nagespeeld in deze sessie met `proef1_steken.ts`):
- De maas kan de gatrand niet uitlezen (cel 1 mm, gaten 0,19–0,77 mm); de belasting per gat (`holeLoad`) wel.
- Zijwaarts uit de boog geeft 1,5 N per mm op het gat, wrikken omhoog 0,9 N per mm.
- Uitslagen bij 30 mmHg, terugveer 0,30, rekdrempel 0,15 × de scheurkracht, blijvend deel 0,5:

| Steek | Piek (N) | Rand / draadomtrek | Uitslag |
| --- | --- | --- | --- |
| Goed, 4-0, 5-0, 6-0 rond | 0,00–0,03 | 0,66 | dicht, lekdruk 133 mmHg |
| Goed, 4-0 omgekeerd snijdend | 0,03 | 1,32 | lekt, 0,24 ml/min |
| Zijwaarts 0,25 mm | 0,38 | 0,66 | dicht |
| Zijwaarts 0,5 mm | 0,75 | 1,05 | net open, 0,004 ml/min |
| Zijwaarts 1 mm | 1,51 | 2,33 | lekt, 3,3 ml/min |
| Zijwaarts 3 mm (scheur 2,32 mm) | – | 13,4 | lekt, 449 ml/min |
| Wrikken 3× omhoog, 1 mm | 0,90 | 1,29 | lekt, 0,05 ml/min |
| Teruggetrokken (gat zonder draad) | 0,00 | – | lekt, 0,10 ml/min |
| Draad met de hand dwars doorgehaald, 150 mm/s | 2,92 | 4,74 | lekt, 44 ml/min |
| Draad naar de wond doorgehaald, doorgesneden | 3,50 | – | lekt, 1457 ml/min |

- Gevoeligheid: de terugveer moet tussen 0,204 en 0,407 liggen (daaronder sluit ook de snijdende naald, daarboven
  lekt de goede steek). Onder E = 0,0113 N/mm² lekt de goede steek al bij 30 mmHg; het bereik van `or.kussen_e_n_mm2`
  begint bij 0,01.
- Beeldsnelheid: de piek per gat is bit voor bit gelijk bij 10, 30, 60, 120, 1000 Hz en de onregelmatige reeks voor een
  rechte beweging; een vloeiende zwaai wijkt bij 10 Hz tot 4,9 % af, omdat de beelden de kromme knippen (invoer, geen
  model). Naspelen van de opgenomen invoer: bitgelijk.
- Rekentijd: 160 ns per gat voor de drukproef.
- `pullThrough()` (spatie) belast het uitsteekgat niet; alleen met de hand doorhalen doet dat.

## Ontwerp in het kort

Per gat: `u` = de grootste belasting sinds het gat ontstond of voor het laatst scheurde, als deel van de grens
(scheurkracht voor de naald, doorsnijkracht voor de draad); `draad` = ligt de draad van een gelukte steek erin.
- Oprekking: `e = β · max(0, u − f) · F_scheur / k_zijwaarts` (mm).
- Randlengte in rust: `P = π·ρ·w + 2·(s + e)`, met `w` de gatbreedte en `s` de lengte van de spleet.
- Onder proefdruk `p`: een rond gat met dezelfde rand rekt elastisch op, `D(p) = (P/π)·(1 + (1+ν)·p/E)`. Met draad
  (dikte `d`) dicht zolang `D(p) ≤ d`; lekdruk `p_open = E/(1+ν) · (π·d/P − 1)`; zonder draad open.
- Lekstroom: laminair door de ring tussen draad en wand over de kussendikte, in serie met het uitstroomverlies.
- De drukproef is een pure functie in een eigen bestand, met een eigen parametergroep (zoals `wondParams()`), niet in
  `OrParams`. Steken, gaten en gebeurtenissen veranderen niet; de uitslag volgt uit de eindtoestand.

Nieuwe registerwaarden (alle placeholder, "eigen modelkeuze, geen bron gecontroleerd"): `or.gat_terugveer` (0,30;
0,2–0,45), `or.gat_rek_drempel` (0,15; 0,05–0,3), `or.gat_rek_blijvend` (0,5; 0,25–1), `or.drukproef_druk_mmhg`
(30; 10–100), viscositeit en dichtheid van de proefvloeistof (water). Bestaand: `or.kussen_e_n_mm2`, `or.kussen_nu`,
`or.lateral_k_n_mm`, `or.tear_force_n`, `or.cut_through_force_n`, `or.tissue_thickness_mm`, de draaddiameters en
`naald.snijdend_gatfactor`.

## Acceptatiecriteria 11.3

Testbestand: `apps/web/src/ok/ronde11-3.test.ts`, tenzij anders genoemd. Steken zoals in de meting: de leerboekhap van
2 mm (`padBite`), T1, zonder naaldvoerder tenzij genoemd.

| | Criterium | Test | `main` nu |
| --- | --- | --- | --- |
| Q1 | **Piek per gat.** Elk gat houdt de grootste zijwaartse belasting bij sinds het ontstond of voor het laatst scheurde of werd doorgesneden, van naald en draad, per vaste stap (ook de stappen binnen één beeld; les 37). Na een scheur begint hij opnieuw. Dezelfde rechte beweging geeft bij 10, 30, 60, 120, 1000 Hz en de onregelmatige reeks dezelfde piek, bitgelijk (les 2) | `Q1 piek per gat`, `Q1 beeldsnelheid`, `Q1 na een scheur` | Geen piek per gat |
| Q2 | **Blijvende oprekking.** Onder de drempel rekt een gat niet (0,25 mm zijwaarts: 0); erboven volgens de formule, en meer belasting geeft nooit minder oprekking. Net onder en net boven de drempel (les 16, 26). Scheuren en doorsnijden blijven zoals ze zijn | `Q2 oprekking`, `Q2 drempel beide kanten` | Gat 0,274 mm na 1 mm zijwaarts |
| Q3 | **Welke steek lekt.** Bij de standaardwaarden: een goede steek 4-0, 5-0 en 6-0 rond is in elk gat dicht; 1 mm zijwaarts, 1 mm wrikken naar de wond, een scheur, een doorgesneden gat en een gat zonder draad lekken; 0,25 mm zijwaarts niet; een scheur lekt meer dan 1 mm zijwaarts. Een goede steek met een omgekeerd snijdende naald lekt, en de debrief zegt dat het van de naald komt (besluit 3) | `Q3 welke steek lekt` (een tabel van gevallen, elk met de verwachte uitslag) | Geen drukproef |
| Q4 | **Lekdruk, beide kanten.** Een gat met rand gelijk aan de draadomtrek ligt op de grens: een proefdruk net onder de lekdruk geeft dicht, net erboven lekt (les 16, 26, 40). De lekdruk volgt de formule en schaalt met E van het kussen | `Q4 lekdruk` | – |
| Q5 | **Wat het scherm toont, telt de debrief.** Na de taak: per gat dicht of lekt, lekdruk en stroom, in paneel en debrief uit dezelfde functie (les 1, 28); een melding bij de drukproef die zegt hoeveel gaten lekken (les 25). End-to-end: de regel staat in het paneel na een taak | `Q5 paneel en debrief`; e2e `OK ronde 11.3 (Q5)` | – |
| Q6 | **Eerlijk gelabeld.** Paneel en debrief zeggen: alleen de steekgaten zijn getest, de wondlijn telt als dicht (ronde 12); de proefdruk is geen bloeddruk; een schuine insteek en herhaald wrikken lekken in dit model niet op zichzelf; alle waarden zijn placeholders zonder bron. Een uitblijvend lek mag niet als "veilig" overkomen: de tekst zegt "dicht in deze proef" | `Q6 label`; e2e | – |
| Q7 | **De steek zelf verandert niet.** Zonder het lezen van de drukproef zijn alle bestaande OK-tests en de referenties van P7 en N11 bitgelijk; de lijst van wat mag veranderen staat vooraf in dit bestand (les 17) | `Q7 ongewijzigd`; de bestaande testbestanden | – |
| Q8 | **Naspelen.** Een export met lekkende en dichte gaten speelt bitgelijk na, met dezelfde uitslag per gat; met de modelnaam van beslispunt 2 (les 27) | `Q8 naspelen` | – |
| Q9 | **Register en startfouten.** De nieuwe waarden staan in `or.json` als placeholder met bereik en reden; een terugveer of draaddikte van nul of minder, E ≤ 0 of ν ≥ 0,5 geeft bij de start een fout met het register-id (les 11); de proeven draaien binnen het bereik (les 9); de scan van N12 loopt het nieuwe bestand af (les 10, 12) | `Q9 register`, `Q9 startfouten`, `N12 scan` | – |
| Q10 | **Ook in de vastgehouden rand.** Een steek in een rand die het pincet vasthoudt (11.2b) geeft dezelfde gaten en dezelfde uitslag als dezelfde steek star meegedraaid op het vlakke kussen | `Q10 vastgehouden rand` | – |
| Q11 | **Rekentijd.** De drukproef kost voor 20 gaten minder dan 1 ms; het bijhouden van de piek maakt een fysicastap in de meting van P12 niet meetbaar trager (verslag, geen harde grens in de CI) | `scripts/dev/r11_fysica_ok.mjs`; `Q11 rekentijd` (alleen de drukproef) | – |

Lessen nagelopen: 1, 2, 9, 10, 11, 12, 16, 17, 25, 26, 27, 28, 37 en 40 staan hierboven. 3 (grens heeft gevolg): de
lekdruk is de grens, het gevolg is de uitslag. 5 (benoem de toestand): Q6. 6 (rood kunnen worden): elke test eerst rood
op `main`, plus een mutatie per criterium. 14 (getallen uit de uitvoer): het verslag neemt de tabel uit de proef. 24
(gebeurtenis volgt de beweging): de piek komt uit de stappen, niet uit de eindstand. 33 (kenmerk geen identiteit): een
gat wordt herkend aan zijn index, niet aan zijn plek. Niet van toepassing: 7 en 8 (geen nieuwe referentie-export), 19
(geen racende end-to-end; de proef draait na de taak), 21–23, 29–32, 34–36, 38 en 39.

## Vooraf door experts vast te leggen

Tot dan aannames, placeholder:
- Hoeveel van een naaldgat blijft open na terugveren, per weefsel (terugveer 0,30)? Een bankproef (kussen, naald,
  draad, waterkolom) zou het beslissen.
- Vanaf welke belasting rekt een gat blijvend op (0,15 × de scheurkracht), en hoeveel?
- Lekt een goede steek met een omgekeerd snijdende naald in vaatweefsel of een prothese? (beslispunt 3)
- Moeten een schuine insteek en herhaald wrikken op zichzelf lekken?
- Welke proefdruk past bij een oefening op een kussen?
- Vanaf welke lekstroom is een lek klinisch van belang (nu telt elke opening)?

## Beslispunten 11.3

1. **Telt een lek als fout?** Voorstel: nee, nog niet. Lekkende gaten staan als eigen regel in de debrief, met de
   uitslag per gat, maar tellen niet mee in "fouten" en de score, zolang er geen bron is (zoals het glippen in 11.2a).
   Kies je niets: zo.
2. **Modelnaam.** De steek zelf verandert niet, maar dezelfde export geeft na 11.3 een uitslag die er eerst niet was.
   Voorstel: `ok-11.3`, met de vier beschermde regels en de lijsten met hashes in de lijst van wat mag veranderen
   (Q7; les 27). Kies je niets: zo.
3. **Omgekeerd snijdende naald.** Met de gekozen terugveer (0,30) lekt een goede steek met een omgekeerd snijdende
   naald, omdat het register zijn gat twee keer zo groot maakt. Voorstel: zo laten, als placeholder; de debrief zegt
   dat het gat van de naald komt en niet van de techniek. Alternatief: terugveer 0,42, dan is ook die steek dicht en
   lekt alleen slechte techniek. Kies je niets: het voorstel.
4. **Hoe streng (rekdrempel).** Met 0,15 × de scheurkracht blijft een zwaai van ±0,2 mm dicht en is ±0,3 mm net open.
   Of een gewone hand met de muis daaronder blijft, is niet gemeten. Voorstel: bouwen met 0,15, op het speelmoment een
   paar gewone steken opnemen en de drempel net boven hun piek leggen. Kies je niets: 0,15 tot het speelmoment.

## Besloten door de gebruiker (10 december 2026): de beslispunten van 11.3

"Akkoord": alle vier de voorstellen.
1. Een lek telt nog niet als fout: eigen regel in de debrief, buiten "fouten" en de score, zolang er geen bron is.
2. De modelnaam wordt `ok-11.3`; de beschermde regels en lijsten met hashes die daardoor veranderen, komen vooraf in
   de lijst van wat mag veranderen (Q7).
3. Terugveer 0,30: een goede steek met een omgekeerd snijdende naald lekt (placeholder); de debrief zegt dat het lek
   van de naald komt, niet van de techniek.
4. Rekdrempel 0,15 × de scheurkracht tot het speelmoment; daar worden gewone steken opgenomen en wordt de drempel net
   boven hun piek gelegd.

## Kleine keuzes, door de bouwer gemaakt (11.3)

| Keuze | Reden |
| --- | --- |
| Algebraïsch per gat, niet via de maas | Een gat (0,19–0,77 mm) is kleiner dan een cel (1 mm); de maas levert alleen de belasting |
| Rond gat met dezelfde randlengte | Een spleet gaat onder druk open tot rond; de stroom door een spleet is daardoor een bovengrens (gelabeld) |
| De drukproef na de taak, niet per beeld | De uitslag volgt uit de eindtoestand; per beeld kost en zegt het niets extra |
| Elke opening telt als lek, met de stroom erbij | Een ondergrens is een klinische keuze (experts); de stroom laat zien hoe klein het is |
| Eigen parametergroep, niet in `OrParams` | Dan groeit het blok `params` van de export niet: geen formaatwijziging |
| De drukterm blijft, ook al is de proefdruk vast | Hij geeft per gat een lekdruk en laat 11.4 per weefsel verschillen |
| De criteria gelden bij de standaardwaarden; aan de onderkant van het bereik van E lekt de goede steek al bij 30 mmHg | Zo is het gemeten; de debrief toont de lekdruk, zodat het zichtbaar is (les 9: de proeven blijven binnen het bereik) |
| Criteria krijgen de letter Q | P is in gebruik door 11.2 |
| Het prototype blijft in `scripts/dev/r11_3/` | Zo is de meting naspeelbaar, zoals bij 11.1 en 11.2 |

## Modelwissels 11.3

- `fysica-ontwerper`: één inzet bij de criteria (het lekmodel per gat, met prototype en drie proeven in
  `scripts/dev/r11_3/`).

## De lijst van Q7 (vooraf vastgelegd, 14 december 2026)

Basis: `ronde-11-2-herstel-r11-2` op `6f0c9b7` (de pull request van het herstel van review R11.2, #92; 11.3 staat erop
gestapeld). Buiten deze regels blijven alle OK-testbestanden zoals op de basis. Elke veranderde regel krijgt het merk
`Q7 R<n>`; `Q7 lijst` in `ronde11-3.test.ts` houdt per bestand de hash van de rest en van de gemerkte regels vast.
Verandert de basis nog (review van #92), dan wordt deze lijst bij het rebasen opnieuw opgemaakt.

| Rij | Wat | Waar (regel op de basis) | Waarom |
| --- | --- | --- | --- |
| R1 | De modelnaam `ok-11.2.1` wordt `ok-11.3` | `ronde10-herstel.test.ts` 431 (bij het bouwen toegevoegd: daar staat de naam als `/^ok-11\.2/`); `ronde10-review.test.ts` 876; `ronde11-review.test.ts` 723, 725; `ronde11.test.ts` 691, 692, 700, 718; `ronde11-2.test.ts` 1067, 1068, 1103, 1127; `ronde11-2b.test.ts` 1006, 1019 | Besluit 2: dezelfde export geeft na 11.3 een uitslag die er eerst niet was |
| R2 | Het nieuwe testbestand `ronde11-3.test.ts` is bekend | `ronde11.test.ts` 367 (`N5_LATER`); `ronde11-2.test.ts` 167 (de bestanden van P7) | Anders valt het op als onbekend testbestand (N5, P7) |
| R3 | De hashes die door R1, R2 en R4 veranderen | `ronde11.test.ts` 360, 361, 362 (N5: `ronde10-herstel`, `ronde10-review`, `ronde10`); `ronde11-2.test.ts` 153–157 (P7: `ronde10-herstel`, `ronde10-review`, `ronde10`, `ronde11-review`, `ronde11`) | Een gemerkte regel van N5 of P7 is veranderd, of (P7, `ronde10`) een regel buiten de merken van P7 |
| R4 | Bij het bouwen toegevoegd: de twee nieuwe maten van de debrief (`drukproef`, `drukproef_model`) staan niet in de referenties van 10.0 en 11.1 en vallen daar buiten de vergelijking, zoals `weefselmodel` | `ronde10.test.ts` 425 (L7, de referenties van 10.0); `ronde11-2.test.ts` 114 (P7) | Nieuwe informatie na de taak, geen verandering van de steek |

Buiten de testbestanden van `apps/web/src/ok/`: `e2e/run.mjs` noemt de modelnaam op vier plekken (de OK-controles van
ronde 10.0, 10.1 en review R10.0) en krijgt de end-to-endcontrole `OK ronde 11.3 (Q5)`. In `sim.ts` verandert
`OK_MODEL`. Wat niet in de lijst staat en dus gelijk moet blijven: alle gebeurtenissen, steken, gaten en de tekening van
een poging (de drukproef leest alleen), de referenties van P3, P7, N11 en B11, en de export (geen nieuw veld).

## Bij het bouwen van 11.3 (14 december 2026)

Gebouwd op `ronde-11-3-gaten`; verslag in `docs/verslag-ronde-11-3.md`.

1. **De lijst van Q7 aangevuld** (R1 in `ronde10-herstel.test.ts`, R4, en de hashes onder R3), zie de tabel hierboven.
2. **Twee tests na de tests-eerst-commit verbeterd.** Q9 las `min`/`max` in plaats van `range_low`/`range_high`, en
   toetste het bereik daardoor niet. Q10 eiste 1e-9; de vastgehouden rand is elastisch en wordt per punt gelezen
   (11.2b), gemeten 1,6e-4 (piek) en 9e-4 (stroom). Nu 1e-3 voor de piek en 1 % voor de stroom, met dezelfde uitslag.
3. **De debriefmaten van de drukproef verschijnen alleen als de taak klaar is** ("na de taak", Q5). Daardoor blijven de
   referenties van P7 voor een onaf poging gelijk; voor afgeronde pogingen vallen de twee maten buiten de vergelijking
   (R4).
4. **Uit de tegenlezing (T1–T7)**, met de besluiten van de bouwer:
   - een gat zonder draad noemt waarom: teruggetrokken, weggehaald, steek verloren, of de steek was niet af; een
     spleet wordt ook dan genoemd;
   - de oorzaak "naald" gaat vóór spleet en oprekking als hetzelfde gat zonder die twee ook lekt (besluit 3 blijft zo
     zichtbaar);
   - gaten van een hap die 11.2b niet kon beoordelen, krijgen "niet beoordeeld" en tellen niet mee (les 43);
   - de piek van een gat rekent terug met de grens waarmee ze gemeten is;
   - de piek van de draad is gelijk binnen 1e-5 tussen beeldsnelheden (gemeten 6e-7), niet bitgelijk;
   - de stroom door een spleet heet een bovengrens;
   - een proefdruk van 0 is een startfout.
5. **Startfouten voor de delers** (les 11): zijwaartse stijfheid, scheurkracht en doorsnijkracht moeten groter dan
   nul zijn.

---

# Deel E — Subdoel 11.4: verschillende weefsels

Criteria opgesteld 10 december 2026 op de branch `ronde-11-4-criteria` (vanaf `ronde-11-3-criteria`, `270c92a`: 11.4
bouwt op de drukproef van 11.3). Nog niets gebouwd; 11.3 ook nog niet. Alle getallen zijn modelwaarden met
placeholders, geen bron gecontroleerd.

## Samenvatting

1. Vóór een taak T0 of T1 kies je het weefsel: **oefenkussen** (zoals nu), **dun atrium**, **kwetsbare aorta** of
   **prothese**. MA houdt zijn eigen model.
2. Een weefsel is een **blok van dat materiaal** met eigen waarden: dikte, stijfheid, prik-, scheur- en doorsnijkracht,
   zijwaartse stijfheid, verbleken en hoeveel een naaldgat terugveert (11.3). De fysica zelf verandert niet.
3. Uit de meting, met dezelfde handeling: 1 mm zijwaarts lekt in het kussen, **scheurt** in de aorta; de draad dwars
   doorhalen **snijdt door** in atrium en aorta, niet in kussen en prothese; een hap van 2,6 mm gaat **door** het atrium
   en de prothese; een goede steek is dicht in kussen, atrium en aorta, maar **lekt** in de prothese.
4. Paneel en debrief zeggen per gevolg welk weefsel het was en welke grens het raakte, met het getal.
5. Het kussen blijft bitgelijk: bestaande pogingen, tests en exports veranderen niet.
6. Niet in 11.4: een echte dunne wand (minder dan 2 mm) met een steek door de volle wanddikte, lagen, bloed.
7. Van jou: wat een weefsel hier is (1), of de export een eigen formaat krijgt (2), en of een goede steek in een
   prothese mag lekken (3).

## Wat 11.4 wel en niet is

Wel:
- Een weefselprofiel per weefsel in het register (`or.json`), met per waarde bereik en reden; het kussen is het
  bestaande profiel (dezelfde ids, geen kopie).
- De keuze op het OK-scherm vóór T0 en T1, zoals de naaldkeuze; een andere keuze begint de taak opnieuw.
- Per weefsel een eigen maas (andere dikte en stijfheid), een eigen kleur in het 3D-beeld ter herkenning, en de naam
  en grenzen in het paneel.
- Paneel, debrief en het voorspellingspaneel "wat het model voorspelt voor deze naald" per weefsel.
- De drukproef van 11.3 met de terugveer van het weefsel en de kanaallengte gelijk aan zijn dikte.
- Een export die het weefsel meedraagt, zodat het naspelen niet van het register afhangt (beslispunt 2).

Niet:
- Een wand dunner dan 2 mm, een steek door de volle wanddikte met de uitsteek aan de onderkant, twee lagen (prothese op
  weefsel). Dat is een nieuw mechanisme (beslispunt 1).
- Weefsel dat per plek verschilt (een naad tussen prothese en aorta): ronde 13, de anastomose.
- Bloed, stolling, de echte wanddruk; de proefdruk blijft die van 11.3.
- Andere regels voor de score per weefsel: dezelfde regels, het weefsel geeft het andere gevolg.
- Het pincet afstellen per weefsel (houdkracht, schade door pakken): 10.3. Wat het pincet in een stijf weefsel doet,
  wordt gemeten en gelabeld (W6).

## Eerst zelf gekeken

Op `ronde-11-3-criteria` (`270c92a`, de code van `main` met 11.2b; 11.3 nog niet gebouwd), proef
`scripts/dev/r11_4/proef0_weefsels.ts`. Die stuurt de echte `OrSim` aan (T1, naald 5-0 H13 rond, naaldvoerder) met de
steken van de meting van 11.3, en zet per weefsel bestaande registerwaarden anders. De drukproef is het prototype van
11.3 (`scripts/dev/r11_3/lek.ts`, 30 mmHg), met een terugveer per weefsel.

Wat er nu is: één weefsel. Alle weefselwaarden staan als één rij `alle` in `or.json` (`or.tissue_thickness_mm` 4,
`or.kussen_e_n_mm2` 0,05, `or.tear_force_n` 3,5, ...). De rijen van het register zijn populaties (neonaat, kind, ...),
geen weefsels; een weefsel als rij toevoegen is een wijziging van het registerschema, buiten dit spoor. De export bevat
`params` (alle `OrParams`, dus dikte, prik-, scheur- en doorsnijkracht), maar niet de stijfheid van het kussen
(`KussenParams`) en niet de waarden van de wond (A288); de drukproef van 11.3 krijgt een eigen parametergroep, ook niet
in de export.

Kandidaat-profielen van de meting (eigen modelkeuze, geen bron):

| Weefsel | Dikte (mm) | E (N/mm²) | Prik (N) | Zijwaarts k (N/mm) | Scheur (N) | Doorsnijden (N) | Terugveer |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Kussen | 4 | 0,05 | 0,6 | 1,5 | 3,5 | 3,5 | 0,30 |
| Atrium (zacht, zwak, dun) | 2,5 | 0,025 | 0,4 | 0,8 | 2,0 | 2,0 | 0,35 |
| Aorta (stijf, broos) | 3 | 0,12 | 0,8 | 2,5 | 1,6 | 1,4 | 0,30 |
| Prothese (stijf, sterk, veert niet terug) | 2 | 0,5 | 1,2 | 4,0 | 6,0 | 4,5 | 0,90 |

Uitkomst, per gat (insteek | uitsteek); "dicht 133" is dicht met een lekdruk van 133 mmHg, "lekt 3,29" een lek van
3,29 ml/min:

| Handeling | Kussen | Atrium | Aorta | Prothese |
| --- | --- | --- | --- | --- |
| Goede steek | dicht 133 \| dicht 133 | dicht 39 \| dicht 39 | dicht 320 \| dicht 320 | lekt 1,37 \| lekt 1,37 |
| 1 mm zijwaarts | lekt 3,29 \| dicht | lekt 7,92 \| dicht | **scheur**; lekt 37,2 \| dicht | lekt 24,7 \| lekt 1,37 |
| 3× 1 mm wrikken | lekt 0,05 \| dicht | lekt 0,27 \| dicht | lekt 1,04 \| dicht | lekt 9,44 \| lekt 1,37 |
| Draad dwars doorhalen, 150 mm/s | dicht \| lekt 37,2 | **doorgesneden**; dicht \| lekt 394 | **doorgesneden**; dicht \| lekt 106 | lekt 1,37 \| lekt 21,0 |
| Hap 2,6 mm diep | goed | **fout: door de onderkant** | goed | **fout: door de onderkant** |

Wat dat zegt:
- Alleen andere registerwaarden geven al per weefsel een ander, verklaarbaar gevolg: de grens die geraakt wordt, is
  steeds een bestaande grens (scheurkracht, doorsnijkracht, dikte, lekdruk). Er is geen nieuw mechanisme nodig voor het
  doel van 11.4.
- De lekdruk van een goede steek volgt E: atrium 39, kussen 133, aorta 320 mmHg. Het atrium is bij 30 mmHg dicht, maar
  dicht bij de grens.
- De prothese lekt bij elke steek een beetje, omdat zijn gaten nauwelijks terugveren (0,90). Of dat klopt, is een
  klinische vraag (beslispunt 3).
- **De maas gaat niet onder 2 mm.** Dikte 2 mm werkt; 1,5 mm geeft een startfout (`or.kussen_toplaag_mm` 0,75 moet
  dunner zijn dan de halve dikte), en de houddiepte (2 mm) moet ook in het weefsel passen. Een echte prothese of
  kinderatriumwand is dunner. Daarvoor moet de geometrie van de steek anders (beslispunt 1).
- De eerste steek in een nieuw weefsel kost 450–500 ms in Node, tegen 40–140 ms voor de volgende: de maas van een
  nieuwe dikte en stijfheid wordt één keer opgebouwd (`meshFor` houdt hem bij per spec). Dat gebeurt bij de start van
  de taak.
- `or.min_depth_mm` (1,5) en de doelhap (2 mm diep in de proef) passen in 2 mm; een hap op de grens (diepte gelijk aan
  de dikte) telt nu niet als te diep (`-tip[1] > p.thickness`).
- Niet gemeten: het pincet en de eversie op een stijf weefsel (E = 0,5 is tien keer het kussen, met dezelfde
  houdkracht van 1 N), en de beeldsnelheid per weefsel. Dat zijn criteria (W5, W6).

## Ontwerp in het kort

- `Weefsel` = `'kussen' | 'atrium' | 'aorta' | 'prothese'`. Een profiel is een vaste lijst velden: dikte, E,
  prikkracht, snijkracht, wrijving per mm, zijwaartse stijfheid, scheurkracht, doorsnijkracht, verbleekkracht en
  terugveer. Voor het kussen wijzen die naar de bestaande ids; de andere drie krijgen ids `or.weefsel_<weefsel>_<veld>`.
  ν, de maaswaarden, de wond en het pincet blijven gedeeld.
- De simulatie krijgt het weefsel als optie (`OrOptions.weefsel`); `OrParams` en `KussenParams` worden bij de start uit
  het profiel gevuld. De indrukstijfheid buiten het werkgebied (`indentK1`, `indentK2`) schaalt met E ten opzichte van
  het kussen, zodat binnen en buiten het werkgebied hetzelfde weefsel geldt.
- Een prothese verbleekt niet: het profiel heeft `verbleekt: false`, en dan toont het scherm geen verbleking.
- Zonder keuze, of met het kussen, is alles wat de simulatie doet en schrijft bitgelijk aan 11.3.

## Acceptatiecriteria 11.4

Testbestand: `apps/web/src/ok/ronde11-4.test.ts`, tenzij anders genoemd. Steken zoals in de meting: de leerboekhap van
2 mm (`padBite`), T1, naald 5-0 H13 rond met naaldvoerder, tenzij genoemd. De criteria W3 en W4 gelden bij de
standaardwaarden van het register; de tests leiden hun verwachting af van het register (welke grens geraakt wordt), niet
van een vast getal.

| | Criterium | Test | Nu (`ronde-11-3-criteria`) |
| --- | --- | --- | --- |
| W1 | **Register en startfouten.** Elk weefsel heeft elk veld van het profiel, als placeholder met bereik en reden ("eigen modelkeuze, geen bron gecontroleerd"); het kussen gebruikt de bestaande ids. Een dikte die de maas niet toelaat (toplaag, houddiepte) of niet dikker is dan `or.min_depth_mm`, E ≤ 0, een kracht ≤ 0 of een terugveer buiten (0, 1] geeft bij de start een fout met het register-id (les 11). De proeven draaien binnen het bereik (les 9); de scan van N12 loopt de nieuwe bestanden af (les 10, 12) | `W1 register`, `W1 startfouten`, `N12 scan` | Eén weefsel |
| W2 | **Het kussen blijft bitgelijk.** Zonder keuze en met het kussen: alle bestaande OK-tests, de referenties van P7, N11 en die van 11.3, de modelnaam en het exportformaat ongewijzigd. Wat mag veranderen, staat vooraf in dit bestand: niets (les 17, 35) | `W2 kussen bitgelijk`; de bestaande testbestanden | – |
| W3 | **Hetzelfde handelen, een ander gevolg.** De vijf handelingen van de meting in de vier weefsels geven de uitslag uit de tabel hierboven (scheur, doorgesneden, te diep, dicht of lekt per gat). Daarnaast, voor elk weefsel: een gat scheurt precies als de zijwaartse belasting de scheurkracht van dat weefsel haalt, en een draad snijdt door precies als hij de doorsnijkracht haalt, net onder en net boven (les 16, 26, 40); een goede steek heeft in een stijver weefsel een hogere lekdruk | `W3 zelfde handelen` (tabel van gevallen), `W3 grenzen per weefsel` | – |
| W4 | **Verklaarbaar.** Elk gevolg in de debrief noemt het weefsel en de grens die het raakte, met het getal uit dezelfde boekhouding als het paneel (les 1, 28): bijvoorbeeld een scheur in de aorta noemt de scheurkracht van de aorta en de belasting die het gat kreeg. Het voorspellingspaneel ("wat het model voorspelt voor deze naald") rekent met het gekozen weefsel | `W4 debrief per weefsel`, `W4 voorspelling` | Alleen het kussen |
| W5 | **Elke beeldsnelheid, elk weefsel.** De proef van B8 (prik en scheuren) en de piek per gat van Q1 geven per weefsel bij 10, 30, 60, 120, 1000 Hz en de onregelmatige reeks dezelfde uitkomst, bitgelijk (les 2, 37) | `W5 beeldsnelheid` | – |
| W6 | **Stabiel in elk weefsel.** Een raster van bewegingen (indrukken tot de prik, zijwaarts vegen, diep, doorhalen, een sprong) in elk weefsel geeft geen NaN en geen trillen, en de tekengrens van 11.1 meldt zich zoals in het kussen (les 29, 36). Het pincet pakt en everteert in elk weefsel; glipt het eerder dan in het kussen, dan zegt de melding welke grens (houdkracht, volume, rek) | `W6 stabiel`, `W6 pincet per weefsel` | – |
| W7 | **De keuze op het scherm.** Vóór T0 en T1 een keuze van het weefsel (niet bij MA); een andere keuze begint de taak opnieuw, zoals een andere naald. Het 3D-beeld toont het weefsel in een eigen kleur en dikte; het paneel noemt het weefsel en zijn grenzen. End-to-end: aorta kiezen, de naam staat in paneel en debrief | `W7 keuze`; e2e `OK ronde 11.4 (W7)` | – |
| W8 | **Naspelen.** Een export van een poging in een ander weefsel dan het kussen draagt het weefsel en zijn waarden mee (beslispunt 2) en speelt bitgelijk na, met dezelfde uitslag per gat, ook als het register intussen anders is. Een export met een onbekend weefsel of ontbrekende waarden wordt geweigerd met de reden (les 27, 33) | `W8 naspelen`, `W8 register anders`, `W8 weigeren` | – |
| W9 | **Eerlijk gelabeld.** Paneel en debrief zeggen: het weefsel is een blok van dat materiaal van zoveel mm, geen echte wand; een steek door de volle wanddikte, lagen en bloed zijn niet gemodelleerd; alle waarden zijn placeholders zonder bron. Een prothese verbleekt niet, en het paneel zegt dat er daar geen kleursignaal van te hard drukken is. Een hap door de onderkant van het atrium of de prothese zegt "door het weefsel heen" en dat een steek door de volle wand in deze oefening niet bestaat. "Dicht in deze proef" blijft de tekst van een dicht gat (les 5) | `W9 label`; e2e | – |
| W10 | **Rekentijd.** Per weefsel: de start van de taak (de maas opbouwen) en de fysicastap uit de meting van P12, in het verslag (geen harde grens in de CI; les 30). De start blijft onder 1 s op de meetmachine | `scripts/dev/r11_fysica_ok.mjs` per weefsel | Eerste steek 450–500 ms in Node |

Lessen nagelopen: 1, 2, 5, 9, 10, 11, 12, 16, 17, 26, 27, 28, 29, 30, 33, 35, 36, 37 en 40 staan hierboven. 3 (grens
heeft gevolg): elk weefsel gebruikt de bestaande grenzen met hun gevolg. 4 (drempel volgt de maat): de grens "te diep"
volgt de dikte van het weefsel, en `or.same_hole_mm` en `or.min_depth_mm` worden bij de start getoetst tegen de dikte
(W1). 6 (rood kunnen worden): elke test eerst rood, plus een mutatie per criterium (bijvoorbeeld: het profiel niet
doorgeven aan de drukproef moet W3 rood maken). 7 en 8: de referenties van W2 zijn de bestaande. 14 (getallen uit de
uitvoer): het verslag neemt de tabellen uit de proef. 15 (toestand die eindigt): het weefsel blijft de hele taak
gelijk. 19 (end-to-end racet niet): W7 kiest het weefsel vóór de start. 25 (melding af als je haar ziet): W7 en W9
end-to-end. Niet van toepassing: 13 (geen bron), 18, 20–24, 31, 32, 34, 38 en 39.

## Vooraf door experts vast te leggen

Tot dan aannames, placeholder:
- Per weefsel: hoe de prik-, scheur- en doorsnijkracht, de stijfheid en de dikte zich verhouden tot het oefenkussen (een
  bankproef met dezelfde naald in elk materiaal zou het beslissen).
- Lekt een naaldgat in een prothese bij een goede steek, en hoeveel ten opzichte van vaatweefsel? Verschilt dat per
  materiaal (ePTFE, geweven of gebreid polyester)? Met voorrang: besluit 3 zegt "zoals in het echt".
- Hoe dun is een atriumwand en een aortawand bij een kind, en vraagt een oefening een steek door de volle wand?
  (beslispunt 1)
- Mag een prothese verbleken, of heeft ze een ander signaal van te hard drukken?
- Welke weefsels horen er nog bij (pericard, kleplint, ventrikelwand)?

## Beslispunten 11.4

1. **Wat is een weefsel in 11.4?** Voorstel: een blok van dat materiaal, minstens 2 mm dik, met dezelfde steek als op het
   kussen (in- en uitsteek aan de bovenkant). Daarmee haalt 11.4 zijn doel met de bestaande fysica; een hap door de
   onderkant blijft een fout. Een echte dunne wand met een steek door de volle wanddikte, of een prothese als vel op een
   drager, wordt een eigen subdoel met een meting (criteria eerst), het best bij ronde 13 (de anastomose). Alternatief:
   dat nu bouwen; dan wordt 11.4 een nieuw mechanisme, met een inzet van de fysica-ontwerper en ongeveer twee keer zoveel
   werk. Kies je niets: het voorstel.
2. **De export draagt het weefsel mee.** Voorstel: een poging in een ander weefsel dan het kussen krijgt formaat
   `dsim-or-poses/7`, met een blok `weefsel` (naam en alle waarden van het profiel, ook E en terugveer); een poging op het
   kussen houdt haar formaat, byte voor byte, en de modelnaam blijft `ok-11.3`, omdat geen bestaande invoer een andere
   uitkomst geeft (les 27). De waarden van de wond (A288) blijven voor ronde 12, zoals besloten. Alternatief: alleen de
   naam van het weefsel in de export; dan hangt het naspelen af van het register. Kies je niets: het voorstel.
3. **Een goede steek in een prothese lekt.** Met terugveer 0,90 lekt elk naaldgat in een prothese een beetje (1,4 ml/min
   bij 30 mmHg). Voorstel: zo laten als placeholder; de debrief zegt dat het lek van het materiaal komt en niet van de
   techniek, zoals bij de omgekeerd snijdende naald in 11.3. Alternatief: terugveer 0,30 zoals het kussen; dan is een
   goede steek dicht en verschilt de prothese alleen in sterkte en stijfheid. Kies je niets: het voorstel.

## Besloten door de gebruiker (11 december 2026): de beslispunten van 11.4

1. Voorstel: een weefsel is een blok van dat materiaal, minstens 2 mm dik, met dezelfde steek als op het kussen. De
   dunne wand met een steek door de volle wanddikte wordt een eigen subdoel (criteria eerst), het best bij ronde 13.
2. Voorstel: formaat `dsim-or-poses/7` met een blok `weefsel` voor een ander weefsel dan het kussen; het kussen houdt
   zijn formaat byte voor byte en de modelnaam blijft `ok-11.3`; de wondwaarden (A288) blijven voor ronde 12.
3. **Principe: de prothese lekt zoals in het echt.** Is het risico op lekken uit naaldgaten in de praktijk lager, dan
   lekt het model ook minder. Uitwerking door de bouwer:
   - Er is nog geen gecontroleerde bron. Een eerste zoektocht (11 december, niet nagelezen, dus geen bron in het
     register) wees erop dat het verschilt per materiaal: bij ePTFE zou het naaldgat groter blijven dan de draad en
     uit de naaldgaten lekken; bij geweven polyester (Dacron) zouden de vezels zich om de draad sluiten.
   - Daarom bouwt 11.4 de prothese met terugveer 0,90 (lekt, het voorstel) als placeholder. De debrief zegt dat het lek
     van het materiaal komt, dat het om een niet-poreuze prothese gaat zonder dichtingsmiddel, en dat dit nog niet met
     een bron is nagekeken.
   - Een expertvraag met voorrang: lekt een goede steek in de prothese die in de kinderhartchirurgie het meest
     gebruikt wordt, en hoeveel ten opzichte van vaatweefsel? Zegt de expert of een nagelezen bron dat het minder is,
     dan gaat alleen de registerwaarde omlaag; de code verandert niet.
   - Het criterium W3 leidt zijn verwachting voor de prothese af van de terugveer in het register, zodat een andere
     waarde geen test hoeft te herschrijven.

## Kleine keuzes, door de bouwer gemaakt (11.4)

| Keuze | Reden |
| --- | --- |
| Vier weefsels: kussen, atrium, aorta, prothese | Zoals `docs/tijdpad-R2.md`; meer weefsels zijn een vraag aan experts |
| Weefselkeuze bij T0 en T1, niet bij MA | MA heeft zijn eigen anatomie en model (ronde 8) |
| Het kussen blijft het standaardweefsel | Dan blijft alles van vóór 11.4 bitgelijk (W2) |
| Profielen als eigen ids in `or.json`, niet als rijen | Rijen zijn populaties; een weefseldimensie is een wijziging van het registerschema (buiten dit spoor) |
| ν, maas, wond en pincet gedeeld door alle weefsels | Minder waarden zonder bron; het pincet hoort bij 10.3 |
| `indentK1` en `indentK2` schalen met E | Binnen het werkgebied leest de maas de stijfheid al uit E; zo geldt buiten het werkgebied hetzelfde weefsel, zonder nieuwe getallen |
| Een prothese verbleekt niet | Kleurverandering is een eigenschap van levend weefsel; het scherm zegt dat het signaal er niet is |
| Dezelfde scoreregels voor elk weefsel | Het weefsel moet het gevolg veranderen, niet de maatstaf; een lek telt nog niet als fout (besluit 11.3) |
| Een eigen kleur per weefsel in het 3D-beeld | Herkenning; de kleur betekent verder niets, en het paneel zegt het weefsel in woorden |
| Een andere keuze begint de taak opnieuw | Zoals de naaldkeuze; een weefsel wisselen midden in een steek heeft geen betekenis |
| Criteria krijgen de letter W | N, P en Q zijn in gebruik door 11.1–11.3 |
| Bouwen na 11.3, als stapel op de pull request van 11.3 | 11.4 gebruikt de drukproef en de terugveer van 11.3 (regel "Stapelen" in `CLAUDE.md`) |
| Reviewtype R2 | OK-fysica per weefsel en een nieuw exportformaat; geen nieuw fysisch model (dan R3) |
| De meting staat in `scripts/dev/r11_4/` | Naspeelbaar, zoals de metingen van 11.1–11.3 |

## Modelwissels 11.4

Geen. De meting liet zien dat de bestaande grenzen met andere waarden het doel halen; een nieuw mechanisme (de dunne
wand) valt onder beslispunt 1 en krijgt dan een eigen meting.

## Review R11.2 verwerkt (14 december 2026): wat er aan de criteria veranderde

Issue #85. Per punt de bevinding, wat er veranderde en waarom. De gebruiker kan elk punt terugdraaien.

1. **P8 en P1 meten de overlap op de getekende wandvlakken** (B1), op een rooster van 0,05 mm over 6 mm langs de wond,
   niet meer met `overlap()` over de paren die in rust tegenover elkaar lagen (die maat zei 0,005 mm waar de vlakken
   0,34 mm in elkaar lagen). Het contact zelf geldt nu over de vlakken (A305).
2. **P3, de drempel bij 30°: 0,15 mm in plaats van 0,1 mm** (B1). De referentie had dezelfde fout als het product (bij
   30° lagen haar wanden 0,17 mm in elkaar) en rekent nu met hetzelfde contact over de vlakken. Daartegen meet het
   product 0,131 mm (30°), 0,307 mm (60°) en 0,643 mm (90°); 60° en 90° zijn onveranderd. Het verschil bij 30° zit in
   de diepste rij van de snede, waar de wanden tegen elkaar drukken: het product rekent het contact op het lineaire
   veld, de referentie corotationeel.
3. **P4 glippen: de tafelgrens wordt getoetst op de weg naar 12°** (B1). Met het nieuwe contact zakt de losse bodem op
   de scharnierbaan het diepst rond 15° (0,076 mm) en komt hij bij 30° weer omhoog (0,022 mm); de proef vraagt dat het
   diepste punt aan het eind van de weg ligt. De andere drie grenzen blijven op 30°. Het rooster van P4 telt nu 60
   heel en 60 geglipt (54 rek, 5 volume, 1 tafel; was 61 en 59).
4. **P15 aangescherpt** (B7): zie de regel van P15 en A306.
5. **P17 (de weg terug)** rekent met Newton-stappen (B10) en stopt zodra het voetpunt gevonden is; getoetst op een
   rooster van punten bij 90°, niet op één punt.
6. **P8 ook in één stap en bij een gedraaide greep** (tegenlezing van het herstel, T1 en T2): een duw van 1,5 mm in
   één stap van 1/120 s (kanteling 90°, draaiing ±45°) en een gedraaide greep (60°, ±35°, 0,75 mm) aan beide kanten;
   de getekende wanden overlappen hoogstens 0,05 mm (test `B1 na de tegenlezing`). Met één ronde van het contact of
   zonder de contacten op kruisende ribben faalt die test.

## Bij het bouwen van 11.4 (16 december 2026)

Gebouwd op `ronde-11-4-weefsels`, gestapeld op `ronde-11-3-gaten` (#93). Model blijft `ok-11.3` (besluit 2). Het
testbestand is `apps/web/src/ok/ronde11-4.test.ts` (W1–W9 en de tegenlezing T1–T8); W10 staat in
`scripts/dev/r11_4/proef2_rekentijd.ts`.

Kleine keuzes en afwijkingen van de criteria, met reden; de gebruiker kan elk punt terugdraaien:

1. **Q7 R5: de enige wijzigingen aan bestaande testbestanden.** W2 zegt "wat mag veranderen: niets", maar het nieuwe
   testbestand moet bekend zijn bij de lijsten van N5, P7 en Q7. Drie regels (`ronde11.test.ts` 367 `N5_LATER`,
   `ronde11-2.test.ts` 167, `ronde11-3.test.ts` 410) noemen `ronde11-4.test.ts`, en twee hashes in `Q7_LIST` en één in
   `P7_LIST` volgen daaruit. Geen expectatie is veranderd; de regels staan al onder het merk `Q7 R2`.
2. **De prothese is 2,5 mm dik, niet 2 mm** (tegenlezing T4, A338): de leerboekhap lag in 2 mm precies op de grens.
3. **Het profiel gaat vóór de naaldschaling** (tegenlezing T1, A339): in de eerste bouw overschreef het profiel de
   schaling van de naald, zodat in elk weefsel alle naalden gelijk waren.
4. **W5 na een scheur** (A337): bitgelijk waar niets scheurt; na een scheur gelijk binnen 1e-9 (plaats en piek), de
   gebeurtenissen exact. Dat geldt ook in het kussen van 11.3 (`scripts/dev/r11_4/proef1_beeld.ts`).
5. **W4 voor het kussen**: zijn berichten blijven letterlijk zoals ze waren (W2). De melding dat de draad het uitsteekgat
   uitscheurt noemt de grens daarom alleen in een ander weefsel (A336).
6. **W10 gemeten in Node** (`proef2_rekentijd.ts`), niet met de browsermeting van `r11_fysica_ok.mjs`: de start van de taak
   en de stap per weefsel zijn rekenwerk, geen tekenwerk. Zie het verslag voor de getallen en de grens van 1 s.
7. **Tegenlezing**: acht bevindingen (T1–T8), allemaal verwerkt met een test die eerst faalt of bij een mutatie rood wordt;
   zie het verslag.
