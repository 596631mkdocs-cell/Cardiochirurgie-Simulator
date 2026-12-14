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

## Review R11.2 verwerkt (issue #85, B6–B11)

- **B6, blokkerend, verwerkt.** Glipt de rand met de naald erin, dan blijft hij hangen in de vorm van de laatste stand
  binnen alle grenzen (A308). Test `B6 hangen op de grens`: +8 en +4 mm in één stap; volumes, kracht en tafel blijven
  binnen de grenzen, ook in de tien stappen daarna.
- **B7, verwerkt.** Hangt de rand aan de naald, dan wordt het insteekgat niet op scheuren beoordeeld, en de app meldt
  dat één keer (A309, V255). Een vastgeklemde rand scheurt nog zoals in ronde 7. Test `B7 hangende rand`. Beslispunt:
  zo laten, of de rand laten meegaan met de naald (nieuw subdoel).
- **B8, blokkerend, verwerkt.** Een uitsteek die in een ander stelsel gerekend wordt dan de rand waar hij uitkomt, en
  verder dan 0,5 mm (`or.wond_uitsteek_afwijking_mm`) van het getekende gat ligt, telt niet als steek en niet als fout.
  Daarbij hoort een eigen melding met de afstand en met wat wel kan; dat geldt ook omgekeerd (A305, V256). Test `B8`
  met en zonder pincet en omgekeerd. T4 is bijgewerkt.
- **B9, verwerkt** (292459e). Na een kaakstop rekent de debrief met de getekende punt.
- **B10, verwerkt** (292459e). De weg terug gebruikt Newtonstappen; het minimum is 20 rondes (A304).
- **B11, verwerkt.** Het model heet nu `ok-11.2.1`. Twee referentie-exports met het model `ok-11.2`, één van 11.2a
  (06219c1) en één van 11.2b (c0b2ef6), krijgen bij het inlezen de melding dat het een ander model is. Ze spelen na met
  de uitkomst die de test vastlegt. Regels met de markering `// P7 M1` zijn aangepast, en ook de end-to-end.
