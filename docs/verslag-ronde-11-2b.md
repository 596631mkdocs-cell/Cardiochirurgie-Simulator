# Verslag ronde 11.2b — de naald op de vastgehouden rand (OK-spoor)

Criteria P13–P17 in `docs/rondes/ronde-11.md` (deel C). Basis: 11.2a (`ronde-11-2a-snede-greep`, #66). Besluiten bij het
bouwen: "Bij het bouwen besloten", punt 12 (besluit van 3 december, punt 4).

## Wat er veranderde

- **De naald voelt de vastgehouden rand.** Houdt het pincet een wondrand vast, dan gaat de naaldstand per fysicastap
  star naar het rustkussen van die rand: c_M = X + Qᵀ(c − x(X)), het naaldvlak meegedraaid (`naaldrand.ts`). X is één
  rustpunt per steek: zolang de naald vrij is volgt het de punt (de weg terug), vanaf het indrukken blijft het staan
  waar de punt drukte. Daar gelden de prik-, scheur- en uitsteekwet van ronde 7 en de uitlezing op de maas van 11.1
  ongewijzigd (A296). Na de stap gaat de stand terug naar de wereld voor de tekening.
- **De weg terug** (`WondToestand.terug`): een vaste-punt-iteratie op het oppervlak met een vast aantal rondes uit het
  register (`or.wond_terug_rondes`, 20, bereik 15–40, placeholder), vanaf het vorige rustpunt (A297). Een stelsel
  begint alleen als hij een voetpunt vindt met de punt boven het oppervlak. De helling is gemiddeld over 1 mm
  (`or.wond_helling_mm`, A301).
- **Alleen de punt star** (A303): lijf en kaken worden per punt gelezen waar ze zijn (op de rand langs de normaal van
  hun eigen voetpunt, elders op het kussen). De kaken stoppen op de weg in het stelsel; vrije lengte en de plek om te
  pakken komen na loslaten uit het stelsel.
- **Loslaten met de naald in de rand** (P15): de rand blijft staan zoals het pincet hem liet tot de naald eruit is,
  en staat dan terug; geen scheur door een sprong van de rand (A299). Ook bij glippen. Alleen een insteek die in de
  vastgehouden rand is gemaakt, houdt de rand zo vast.
- **Uitsteek in de andere rand vanuit het stelsel**: de app meldt dat dit deel niet is nagebootst, met de afstand
  tussen de naald en het getekende gat (A302).
- **Debrief** (P14): `pincet_insteek_oppervlak` (kanteling van het oppervlak bij de insteek, op het moment van
  prikken) en `pincet_insteek_hoek` (de eversiehoek bij het pincet op dat moment), elk met wat het niet is.
- **Tekening**: gaten, draad, ringen en gelegde steken worden op de gekantelde rand getekend (`wereldpunt`,
  `threadPath`); de deuken van de naald draaien al mee via `tekenpunt` (11.2a).
- **Labels**: de zin "de naald voelt de gekantelde rand nog niet" is vervangen door wat 11.2b wel en niet doet
  (A296–A300).
- Zonder greep verandert niets: P7 bitgelijk (de lijst van P7 noemt het nieuwe testbestand bij M3).

## Gemeten

Uit een meting in deze sessie, na beide tegenlezingen (helpers van `ronde11-2b.test.ts`, rustpunt 1,3 mm langs de
wond van het pincet, 2,3 mm van de snede, kant A; greep langs de scharnierbaan, zonder naaldvoerder):

| Pincet | Kanteling oppervlak bij de insteek | Naald recht omlaag: hoek met het oppervlak | Kanteling bij de greep |
| --- | --- | --- | --- |
| 30° | 22,9° | 67,1° (prikkracht × 1,09) | 37,3° |
| 60° | 48,3° | 41,7° (prikkracht × 1,50) | 75,5° |
| 90° | 82,8° | glijdt weg | 119,6° |

- P13: een naald die star meedraait met de 60° gekantelde rand prikt met dezelfde diepte, kracht en hoek als op het
  vlakke kussen (verschil onder 1e-9, relatief).
- P17: de weg terug bij 90°, 0,14 mm van het antwoord gestart: na 10 rondes 2,7e-3 mm, na 15 4,4e-4 mm, na 20
  7,1e-5 mm. Daarom 20 rondes, minimum 15.

## Wat nog niet klopt

- De weg terug van ver weg heeft bij 90° meer rondes nodig, en een punt 0,7 mm buiten de sterk gebogen rand heeft een
  tweede voetpunt (A297). Daar ziet de naald de rand pas vlak erboven.
- Een steek die in de vastgehouden rand begint, wordt helemaal in dat stelsel gerekend, ook het stuk in de andere rand
  (A298). Op het scherm komt de naald dan niet uit bij het getekende gat; de app meldt het, de steek telt (A302). De
  naald in beide randen, elk in een eigen stelsel, is niet gebouwd (voorstel: een eigen subdoel).
- Een rand die aan de naald hangt, volgt de naald niet; opnieuw pakken kan dan niet (A299).
- Onder een opgetilde rand ziet de naald geen weefsel van die rand; doorhalen rekent met een vlakke rand (A300).
- De plek om te pakken wordt gezocht met de hoogtes in het stelsel en getoetst per punt: een plek kan gemist worden
  (A303).
- Geen verstijving door de greep (A296, V254).
- De modelnaam blijft `ok-11.2` (P12); een export van 11.2a met een steek in een vastgehouden rand speelt in 11.2b
  anders af zonder melding (beslispunt).

## Tests

`apps/web/src/ok/ronde11-2b.test.ts`: `P13 plaatselijk stelsel`, `P13 kant B`, `P14 twee hoeken`, `P15 overdracht`,
`P16 B8 met greep`, `P17 weg terug`, `P17 naspelen`, plus `label` en `N12 scan` voor `naaldrand.ts`. Alle zes
criteriumtests waren rood op 11.2a (commit b16a345). Mutatie door mijzelf: zonder het hangen van de rand (`hangOp` geeft
altijd false) is `P15 overdracht` rood.

## Tegenlezing

Twee blinde tegenlezingen: de tegenlezer zoals hij is, en dezelfde subagent met het tweede model. Ze zagen elkaars
bevindingen niet; beide gaven elk criterium mutaties.

**Eerste tegenlezing** (zeven punten):

| | Bevinding | Wat ermee gebeurde | Test |
| --- | --- | --- | --- |
| T1 | Een naald ruim boven de geëverteerde rand voelt weefsel | Verwerkt: een stelsel alleen met een voetpunt en de punt erboven | `T1 zweven` |
| T2 | Uitsteek in de andere rand komt in de lucht uit | Gelabeld (A302), later met een melding (tweede T4) | `T4 uitsteek…` |
| T3 | Valse melding "schiet terug" na loslaten van de naaldvoerder | Verwerkt | `T3 naaldvoerder loslaten` |
| T4 | Bij het minimum van het register haalt de weg terug P17 niet | Verwerkt: bereik 15–40, standaard 20 | `T4 bereik` |
| T5 | De helling springt op de celranden | Verwerkt: gemiddeld over 1 mm (A301) | `T5 helling` |
| T6 | Moment van prikken en glippen niet getoetst | Tests erbij | `T6 …` (twee) |
| T7 | Modelnaam blijft `ok-11.2` (les 27) | Beslispunt (rondebestand punt 12f) | – |

**Tweede tegenlezing** (acht punten; twee blokkerend):

| | Bevinding | Wat ermee gebeurde | Test (rood zonder herstel) |
| --- | --- | --- | --- |
| T1 | Kaakstop houdt de naald niet tegen op de gekantelde rand (blokkerend) | Verwerkt: de weg van de kaken begint bij de laatste stand in het stelsel | `T1 kaakstop` |
| T2 | Lijf en kaken botsen op het raakvlak, mm boven het weefsel (blokkerend) | Verwerkt: per punt gelezen (A303). Het geval "glijdt 10,6 mm boven het oppervlak" van P13 was al weg door het herstel van de eerste T1; de test eist nu dat de punt bij het glijden aan het oppervlak is (de probe gaf het glijden op 1e-3 mm) | `T2 geen contact in de lucht` |
| T3 | Andere uitkomst, dezelfde modelnaam | Beslispunt (zie eerste T7) | – |
| T4 | Uitsteek aan de overkant door de lucht telt als steek | Melding met afstand; de steek telt (A302) | `T4 uitsteek in de andere rand` |
| T5 | Vrije lengte en greep na loslaten lezen de wereld | Verwerkt: `inStelsel` | `T5 vrije lengte en greep` |
| T6 | Ringen en gelegde steken niet op de gekantelde rand | Verwerkt in `view.ts`; getoetst op de code en op de verschuiving (geen browser) | `T6 tekening` |
| T7 | Tests meten hun criterium deels (wereldpose, laatste steek, opnieuw pakken, bewegend pincet) | Tests erbij. Daarbij gevonden: een tweede doorgang van dezelfde steek telde niet als insteek voor de debrief; hersteld | `T7 …` (vier) |
| T8 | Bereik, getal uit het criterium, glipmelding | Bereik: minimum 15 haalt P17 (getoetst); getal: rondebestand 12(k); melding hersteld | `T8 glipmelding`, `T4 bereik` |

Mutaties door mijzelf op de herstellingen van de tweede tegenlezing, elk één voor één teruggedraaid: T1, T2, T4, T5,
P13-wereld, P14-laatste, P15-voor-de-greep en T8 maken elk hun test rood. `T7 P16 met bewegend pincet` was op de code
vóór het herstel al groen (de tegenlezer vond het gedrag goed); het is een dekking, geen herstel.

De end-to-endproeven P2 en P4 van 11.2a werden rood op 11.2b: de rand bleef hangen aan een naald die er al vóór de
greep in zat, 8 mm verderop. Opgelost met de regel dat alleen een insteek in de vastgehouden rand hem vasthoudt
(A299); `T7 P15 opnieuw pakken` toetst beide gevallen.

## Buiten het spoor geraakt

`e2e/run.mjs`: de verwachting van P10 over de naald (de zin "voelt de vastgehouden rand"). Verder niets buiten
`apps/web/src/ok/`, het OK-register en de docs van ronde 11. De drie IC-tests die waarden met een bereik tellen
(`r6bA4.test.ts` S2 en S3, `prioriteit.test.ts`) tellen nu twee waarden meer (`or.wond_terug_rondes`,
`or.wond_helling_mm`); zie 11.2a (beslispunt).

## Eigen controle (docs/lessen-uit-reviews.md)

1. Scherm en debrief: de debriefregels komen uit `randInsteken`, bijgeschreven in de stap van de prik (P14).
2. Elke tijdstap: `P16 B8 met greep` bij 10, 30, 60, 120, 1000 Hz en de onregelmatige reeks.
3. Grens houdt tegen of heeft gevolg: de prikgrens en het wegglijden gelden in het stelsel van de rand (P13, ook 90°).
4. Drempel volgt de maat: de prikkracht schaalt met 1/sin van de plaatselijke hoek (P13).
5. Benoem de toestand: de melding bij loslaten zegt dat de rand aan de naald hangt, en de melding erna dat hij los is.
6. Rood kunnen worden: zes tests rood op de basis; mutatie van P15 hierboven.
7. Exacte referenties: niet nieuw; P7 blijft het bestand met hash van 11.2a.
8. Controle die kan falen: `P17 weg terug` eist dat één ronde bij 90° niet genoeg is.
9. Proeven binnen het bereik: de rondes uit het register (20, bereik 15–40); `T4 bereik` draait het minimum.
10. Scanners: `N12 scan` in het testbestand van 11.2b loopt `naaldrand.ts` af.
11. Deler positief: `or.wond_terug_rondes` moet een geheel getal van minstens één zijn (startfout).
12. Structureel of modelkeuze: het aantal rondes staat in het register; `naaldrand.ts` heeft alleen meetkunde.
13. Bronnen: geen nieuwe bron; de waarde is "eigen modelkeuze, geen bron".
14. Getallen uit de uitvoer: de tabel hierboven komt uit een meting in deze sessie.
15. Toestand die eindigt: het hangen eindigt in de stap nadat de naald de rand verliet (`P15`, terug naar buiten).
16. Twee grenzen, beide volgordes: loslaten vóór en na de uitsteek (P15).
17. Wat mag veranderen: de lijst van P7 (M3) noemt het nieuwe testbestand; de verwachting van P10 over 11.2b is
    aangepast in het testbestand van 11.2a.
18. Onafgeronde waarden: alle vergelijkingen op ruwe getallen.
19. End-to-end racet niet: niet van toepassing (geen nieuwe end-to-endcontrole).
20. Tolerantie vervangt mechanisme niet: P13 eist 1e-9 voor de starre steek; de hoek recht omlaag wordt tegen de
    kanteling van het stelsel getoetst, niet tegen een vaste waarde.
21. Grens in elk beeld: het stelsel wordt per fysicastap bepaald.
22. Melding en handeling samen: de melding van het hangen komt in de stap waarin het pincet opent.
23. Zoeker en controle: de weg terug is een zoeker; `P17` toetst hem los en in de steek (`P13`: het gat ligt op het
    rustpunt).
24. Gebeurtenis volgt de beweging: ongewijzigd (de wetten van ronde 7 lopen in het stelsel).
25. Melding op het scherm: de nieuwe labels staan in `wondNote` (paneel en debrief); de end-to-endcontrole P10 leest
    "voelt de vastgehouden rand".
26. Beide kanten op: P13 ook aan kant B (`P13 kant B`); de andere proeven aan kant A.
27. Andere uitkomst, andere versie: niet gedaan; zie "Wat nog niet klopt".
28. Getal in melding uit de boekhouding: de debrief neemt de kanteling uit het stelsel van de stap van de prik.
29. Elke toestand heeft een uitgang: het hangen eindigt als de naald eruit is; zonder dat blijft de rand hangen.
30. Geen drempel op de machine: geen tijden in de tests.
31. Terugkoppeling: het rustpunt van een vrije naald volgt uit het vorige; `P13` toetst dat het convergeert (1e-9).
32. Twee handelingen in één stap: loslaten en uitsteken in hetzelfde beeld (`P15`).
33. Kenmerk geen identiteit: de insteek wordt herkend aan een nieuwe doorgang (een teller in `startPass`), niet aan
    het aantal steken of een nieuw `current` (dat miste een tweede doorgang; tweede tegenlezing T7).
34. Elke kant op haar eigen eindmoment: niet van toepassing.
36. Twee voorwaarden op dezelfde plek: niet van toepassing.
37. Elke laag per stap: stelsel, fysica en terugzetten per stap.
38. Test en meting: de meting van de kanteling rekent uit het stelsel, onafhankelijk van de debrief.
39. Een herstel is zelf een wijziging: de nieuwe zin in het label is getoetst; de oude is weg.
40. Een grens aan beide kanten: de prikkracht recht omlaag is getoetst tegen de prikkracht op het vlakke kussen.

## Review R11.2 verwerkt (14 december 2026)

Issue #85, op branch `ronde-11-2-herstel-r11-2` (vanaf `main` `c0b2ef6`). De review gold voor 11.2a en 11.2b samen.
Elf bevindingen, alle elf verwerkt; geen afgewezen. Elk punt heeft een test in `describe('Review R11.2: herstel')`
(in `ronde11-2.test.ts` of `ronde11-2b.test.ts`) die op `main` faalt, behalve B7 (een aanscherping van P15: het
gedrag blijft, de melding en de uitleg zijn nieuw).

| B | Bevinding | Herstel | Commit |
| --- | --- | --- | --- |
| B1 (blokkerend) | De P8-duw gaat 0,34 mm door de andere wand; `overlap()` zei 0,005 mm | Contact over de vlakken: knopen tegen het vlak van de andere wand en kruisingen van ribben (A305; na de tegenlezing, T1). P1 en P8 meten op de getekende vlakken. De P3-referentie had dezelfde fout (0,17 mm bij 30°), rekent nu met hetzelfde contact en is opnieuw gemaakt; P3 bij 30° 0,131 mm, drempel 0,15 (was 0,1). P4: tafelgrens op de weg naar 12°, rooster 60/60 | `5662c83` |
| B2 | Het pincet pakt boven een ingedrukte rand | Boven wordt gelezen tegen het getekende oppervlak, zonder de indruk van het pincet zelf (A308) | `1936780` |
| B3 | Een korte puls glipt alleen bij de juiste timing | De greep wordt ook gemeten op de knikken van de pincetweg binnen een stap | `7547d8f` |
| B4 | Sluiten op het oppervlak naast de hap: geen uitleg | Uitleg ook als de punten het oppervlak net raken (A308) | `1936780` |
| B5 | Normalen van de wondrij zonder greep niet bitgelijk aan 11.1 | `padvlak.ts`: de normalen van de wondrij als van het hele vlak, beide kanten opgeteld | `9bc034d` |
| B6 (blokkerend) | Bij glippen met de naald erin bevriest de vorm voorbij de grens | De rand blijft hangen in de laatste stand binnen alle grenzen (halveren langs de stap, A307); de melding noemt de grens die net daarna overschreden is (T3) | `a189702` |
| B7 | Een hangende rand scheurt zoals een vastgeklemde | P15 aangescherpt: het loslaten zelf scheurt niet, zijwaarts bewegen wel, net als geklemd (A306, V255); melding en uitleg zeggen het | `a4153e6` |
| B8 (blokkerend) | Uitsteek 7,9 mm naast het gat goedgekeurd; het advies hielp niet | Verder dan de helft van de streefhap (1 mm) van het gat: niet beoordeeld, geen steek en geen fout; een advies dat in die toestand werkt (A304, V256) | `a189702` |
| B9 | Na een kaakstop telt de debrief de gevraagde naaldpunt | Pad en snelheid uit de uitgevoerde pose | `150b553` |
| B10 | De weg terug haalt 0,001 mm niet overal | Newton-stap op de voetpuntvoorwaarde; getoetst op een rooster bij 90° met 15 en 20 rondes. Stopt zodra het voetpunt gevonden is (in `5662c83`, om de rekentijd) | `5b8a0ce` |
| B11 | Een 11.2a-export krijgt geen modelversiemelding | `OK_MODEL` `ok-11.2.1`; exports van 11.2a en 11.2b als vaste bestanden in `reference/` | `9bc034d` |

**Rekentijd.** Gemeten in de cloudomgeving (onrustige machine, alleen als orde): een stap met de greep langs de
scharnierbaan 4,7 ms (was 2,3), de P8-duw 5,5 ms (was 2,6). De eerste versie van het contact kostte 16 ms per stap;
warm starten, kolommen op aanvraag en één contactzoektocht per stap brachten dat terug. Een stilstaand pincet rekent
niet opnieuw. Na de tegenlezing is het contact sneller (zonder de middens van driehoeken en ribben): zie T6 hieronder,
per beeld gemeten.

**Referenties opnieuw gemaakt.** `reference/r11-2-corot.json` (P3), met `scripts/dev/r11_2/referentie.ts --schrijf`:
per Newton-stap een complementariteitsprobleem op de corotationele stijfheid; bij een punt vlak bij een ribbe tussen
twee driehoeken telt het vlak van beide (anders sprong Newton over de knik heen en weer), en vlak voorbij de rand van
de wand het dichtstbijzijnde vlak. Alle 18 tussenstanden convergeren (rest onder 1e-10 N, overlap onder 4e-10 mm).

**Modelwissels.** Voor B1 is de fysica-ontwerper ingezet; die stopte op de limiet van het account zonder antwoord. Het
contactmodel en de referentie zijn daarom door de bouwer zelf ontworpen (open escalatie in de werkstand).

**Wat nog niet klopt.** Het product rekent het contact op het lineaire veld; bij 30° ligt de diepste rij van de snede
daardoor 0,13 mm van de corotationele referentie. Het contact duwt alleen langs z en kent geen wrijving. Een punt dat
over de bovenrand van de andere wand schuift, verliest daar zijn contact (de referentie houdt het 1 % van een
driehoek langer vast). Een hangende rand volgt de naald niet (A306).

### Tegenlezing van het herstel

Blind gelezen door de subagent `tegenlezer` (Opus, high) in een eigen werkmap. Zeven punten:

| T | Gevonden | Gedaan |
| --- | --- | --- |
| T1 | Bij een gedraaide greep gaan de wanden tot 0,06 mm door elkaar, tussen de punten van het contact | Waar twee ribben van de wanden elkaar kruisen, is dat een contact van zichzelf (A305). Twee wanden van vlakke driehoeken gaan het diepst door elkaar op een knoop of op zo'n kruising; de middens van driehoeken en ribben voegden daarna niets toe en zijn weg. Rooster van 144 gedraaide grepen binnen 6 mm: hoogstens 0,033 mm (was 0,086). Buiten het contactbereik (6 mm) blijft 0,06 mm op 7,4 mm: genoteerd in A305 |
| T2 | Een verzwakt contact (één ronde, geen middens) bleef groen | Nieuwe test met een duw in één stap van 1/120 s en een gedraaide greep aan beide kanten; met één ronde faalt hij (0,23 mm), zonder ribkruisingen ook (0,059 en 0,086 mm). Zonder middens blijft hij groen, en dat klopt nu (zie T1) |
| T3 | B6: bij een ruk dwars op de wond ligt geen maat vlak bij haar grens, terwijl de melding "opgerekt" noemt | De vorm springt daar (het contact verandert); de rek gaat in de laatste 2⁻²⁴ van de stap van 1,92 naar boven 2. De melding noemt nu de grens die net voorbij de hangende vorm echt overschreden is, en de test controleert dat. Daarbij gevonden: trekt die ruk het insteekgat zo ver mee dat de naald in dezelfde stap terug uit het gat is, dan stond "teruggetrokken" vóór "de rand hangt aan de naald, de naald zit erin". Het pincet wordt in een stap vóór de naald gerekend; de terugtrekking krijgt nu op zijn vroegst het moment van het glippen |
| T4 | De uitleg zei nog "de steek telt" bij een uitsteek ver van het gat; de debrief telt de niet beoordeelde happen niet | Uitleg bijgewerkt (B8); de debrief telt de happen die het model niet kon beoordelen. Vanaf ongeveer 8° eversie is elke steek vanuit de vastgehouden rand de wond over niet beoordeeld (vraag aan de gebruiker in de werkstand) |
| T5 | De vorm hangt een beetje af van de weg ernaartoe (tot 0,008 mm), niet van de beeldsnelheid alleen | Genoteerd: het contact begint waar het in de vorige stap hield; per beeldsnelheid deterministisch |
| T6 | De rekentijd is ongeveer twee keer die van `main` | Zonder de middens: mediaan per beeld bij 60 Hz 9,4 ms (duw), 6,7 ms (kantelen tot 40°) en 7,8 ms (gedraaid), was 11,8, 13,6 en 14,0 ms; `main` ongeveer 5 ms. Het eerste beeld van een greep is trager (opwarmen, ook op `main`) |
| T7 | B10: in 10 van de 2376 gevallen bij 90° vindt de weg terug een tweede voetpunt | Genoteerd bij A297: bij 90° heeft de rand een scherpe bocht, en vanuit een punt 0,3 mm erboven met een start 0,4 mm naast het antwoord kan de weg terug een ander geldig voetpunt vinden (in het voorbeeld 1,07 mm verderop). Bij 30° en 60° geen afwijkingen |
