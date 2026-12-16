# Verslag ronde 11.3 — gaten die lekken: de drukproef (OK-spoor)

Criteria Q1–Q11 in `docs/rondes/ronde-11.md` (deel D), besluiten van 10 december 2026. Gebouwd op 14 december 2026 op
`ronde-11-3-gaten`, gestapeld op het herstel van review R11.2 (`ronde-11-2-herstel-r11-2`, #92). Model `ok-11.3`.

## Wat er veranderde

- **De drukproef na T1.** Is de taak klaar, dan krijgt elk steekgat de uitslag "dicht in deze proef" of "lekt". Een
  dicht gat krijgt de druk waarboven het lekt; een lekkend gat de stroom bij de proefdruk en de oorzaak:
  - geen draad, met de reden: teruggetrokken, weggehaald, steek verloren, of de steek was niet af;
  - de maat die de naald zelf maakt ("van de naald, niet van de techniek");
  - een spleet (gescheurd of doorgesneden);
  - blijvende oprekking.
  Gaten van een hap die 11.2b niet kon beoordelen, krijgen geen uitslag en tellen niet mee.
- **Het lekmodel.** Het staat in `lek.ts` als zuivere functies, de productversie van de meting in
  `scripts/dev/r11_3/lek.ts`. De randlengte na terugveren plus oprekking en spleet rekt elastisch op onder de
  proefdruk, en wordt vergeleken met de omtrek van de draad. Staat het gat open, dan stroomt het proefvocht laminair
  door de ring tussen draad en wand, in serie met het verlies bij het uitstromen.
  - De stroom door een smalle ring komt uit een reeks, waar de gesloten vorm uitdooft.
  - De overgang ligt bij u = 0,01; de stroom loopt daar continu door (verschil 5e-11).
- **Per gat bijgehouden in `sim.ts`:**
  - `gatPiek`: de grootste zijwaartse belasting als deel van de grens die erbij hoort. Voor de naald is dat de
    scheurkracht, voor de draad de doorsnijkracht. De piek wordt bijgewerkt na elke vaste stap, bij het uitlezen als
    de naald een gat verlaat, en bij het doorhalen. Bewaard wordt ook met welke grens ze is gemeten.
  - Een gat waarvan de polylijn groeit (scheur, doorgesneden), begint opnieuw te tellen.
  - `gatDraad`: of de draad van een voltooide steek erin ligt. Zo niet, waarom niet.
  - De steek zelf verandert niet: de drukproef leest alleen.
- **Paneel en debrief** komen uit dezelfde functie (`drukproefRegels`):
  - het paneel "Drukproef" (`ok-drukproef`, `ok-drukproef-gaten`, `ok-drukproef-model`);
  - de maat `drukproef`: het aantal lekkende gaten, "telt niet als fout" (besluit 1);
  - de maat `drukproef_model`: wat de proef niet test.
  Beide verschijnen alleen als de taak klaar is.
- **Register.** Zes waarden in `or.json`: terugveer, rekdrempel, blijvende rek, proefdruk, en viscositeit en dichtheid
  van de proefvloeistof. Alle zes zijn placeholder en eigen modelkeuze (A309–A311). `LEK_IDS` en `lekParams()` staan
  in `params.ts`.
- **Startfouten** geven een melding met het id bij:
  - een waarde van de drukproef buiten wat het model kan gebruiken (proefdruk groter dan 0);
  - een draad zonder dikte;
  - (les 11) een zijwaartse stijfheid, scheurkracht of doorsnijkracht van nul of minder.
- **Modelnaam** `ok-11.3` (besluit 2). De lijst van Q7 noemt elke regel van de testbestanden die daardoor veranderde.
- **End-to-end**: `OK ronde 11.3 (Q5)` en `OK ronde 11.3 (Q6)`, en de modelnaam op vier plekken.

## Gemeten

Uit een meting in deze sessie op het product (`sim.drukproef()`, de steken van `scripts/dev/r11_3/steken.ts`,
standaardwaarden). De piek staat als deel van de grens, per gat: insteek / uitsteek.

| Steek | Piek | Uitslag |
| --- | --- | --- |
| goed, 4-0 rond | 0,000 / 0,010 | dicht tot 133 mmHg / dicht tot 133 mmHg |
| goed, 5-0 rond | 0,000 / 0,007 | dicht tot 133 mmHg / dicht tot 133 mmHg |
| goed, 6-0 rond | 0,000 / 0,006 | dicht tot 133 mmHg / dicht tot 133 mmHg |
| goed, 4-0 omgekeerd snijdend | 0,000 / 0,010 | lekt 0,238 ml/min (naald) / lekt 0,238 ml/min (naald) |
| 0,25 mm zijwaarts | 0,108 / 0,007 | dicht tot 133 mmHg / dicht tot 133 mmHg |
| 1 mm zijwaarts | 0,431 / 0,007 | lekt 3,29 ml/min (oprekking) / dicht tot 133 mmHg |
| 1 mm wrikken naar de wond (3×) | 0,380 / 0,007 | lekt 1,54 ml/min (oprekking) / dicht tot 133 mmHg |
| scheur (3 mm zijwaarts) | 0,292 / 0,007 | lekt 449 ml/min (spleet) / dicht tot 133 mmHg |
| teruggetrokken, 1,5 mm verder gezet | 0 / 0 / 0,007 | lekt 0,103 ml/min (geen draad: teruggetrokken) / dicht / dicht |
| draad doorgesneden | 0 / 0 | lekt 0,103 ml/min / lekt 901 ml/min (beide geen draad: steek verloren; het tweede ook gescheurd) |

- **De piek bij een scheur en bij doorsnijden.** Na de scheur droeg het gat weinig (0,29). Het doorgesneden gat begon
  opnieuw en droeg daarna niets meer.
- **De vastgehouden rand (Q10).** Dezelfde steek, star meegedraaid, geeft dezelfde uitslag per gat. De piek wijkt
  1,6e-4 relatief af en de stroom 9e-4. De oorzaak: de vastgehouden rand is elastisch en wordt per punt gelezen
  (11.2b), waardoor de uitsteek in de andere rand 1,2 µm anders ligt.
- **De piek van de draad per beeldsnelheid** (T5) is gelijk binnen 6e-7 relatief bij 10, 30, 60, 120 en 1000 Hz en
  bij de onregelmatige reeks. De piek van de naald is bitgelijk (Q1).
- **Rekentijd:** de drukproef van 20 gaten kost minder dan 1 ms (Q11).

## Wat nog niet klopt

- **Alles is placeholder.** Terugveer, rekdrempel, blijvende rek en proefdruk hebben geen bron (V257–V259). Aan de
  onderkant van het bereik van E lekt de goede steek al bij 30 mmHg; de debrief toont de lekdruk, zodat dat zichtbaar
  is.
- **Alleen de steekgaten.** De wondlijn tussen de steken telt als dicht tot ronde 12, die de draad als touw bouwt.
- **Gelijke behandeling in het model.** Twee draden in één gat tellen als één draad. Een schuine insteek en herhaald
  wrikken lekken alleen als ze het gat zijwaarts belastten (A312, V260).
- **Een spleet telt als rond gat met dezelfde randlengte.** De stroom erdoor is een bovengrens; de tekst zegt het.
- **Export afhankelijk van het register.** De waarden van de drukproef en de E van het kussen staan niet in de
  export. Een oude export speelt bij een ander register anders af (zie A288: dezelfde keuze voor de wond).
- **Een gat in de tests van 11.2b.** Een mutatie die het meenemen van de laatste stand bij een wissel van stelsel
  uitschakelt (`carry` in `sim.ts`), laat alle OK-tests groen, ook die van 11.2b. Gevonden doordat een methode van
  11.3 eerst dezelfde naam had en die van 11.2b verving; typecheck ving het, de tests niet. Hersteld (nu `notePiek`),
  maar een test voor de wissel zelf ontbreekt nog. Voorstel: meenemen in het eerstvolgende subdoel dat aan 11.2b
  werkt (11.2c).
- **De IC-versheidstest is rood.** De zes nieuwe registerwaarden veranderen de vingerafdruk van het register. Daardoor
  faalt in `content/test/r6bA4.test.ts` de regel `expect(VERS).toBe(true)`. Die analyse is van het IC-spoor; zie de
  vraag aan de gebruiker in de werkstand.

## Tests

`apps/web/src/ok/ronde11-3.test.ts` bevat Q1–Q11 en de tegenlezing T1–T7: 25 tests. De OK-suite telt 307 tests.

Correcties ná de tests-eerst-commit, elk met reden:
- **Q9** las `min` en `max`, maar het register heet `range_low` en `range_high`. Het deel dat het bereik toetste, mat
  daardoor niets.
- **Q10** eiste een gelijke piek binnen 1e-9. De vastgehouden rand is elastisch, zie "Gemeten". De tolerantie is nu
  1e-3 voor de piek en 1 % voor de stroom; de gaten liggen binnen 0,01 mm.
- **Q7** miste drie regels:
  - `ronde10-herstel.test.ts` 431 noemt de modelnaam als `/^ok-11\.2/` (R1);
  - twee referentievergelijkingen van debriefmaten kregen de nieuwe maten (R4).
  De lijst in het rondebestand is aangevuld.

Mutatieproeven, elk een regel die het criterium breekt:
- **Rood, zoals bedoeld:**
  - zonder piek per stap: 8 tests rood;
  - zonder piek bij het uittrekken (M1): rood na de extra test "Q1 bij het uittrekken";
  - zonder draadpiek: rood;
  - zonder herstart na een scheur: rood;
  - zonder draad in het gat: 4 tests rood;
  - zonder spleet: rood;
  - een omgedraaide drempel: 8 tests rood;
  - omgedraaide oorzaken: rood;
  - de draad tegen de scheurkracht gemeten: rood (T4);
  - "spleet" vóór "naald" in de volgorde: rood (T2);
  - zonder eigen grens per gat: rood;
  - zonder "weggehaald": rood na de extra test;
  - zonder "niet beoordeeld": rood;
  - zonder "verloren" bij een breuk: rood.
- **Blijft groen:** de reeks uitzetten (`SERIES_BELOW = 0`). Dat is geen fout: de gesloten vorm wijkt daar maar
  0,19 % af, en Q4 toetst alleen of de stroom groter is dan 0 (zie de tegenlezing).

## Tegenlezing

Eén tegenlezing met de subagent `tegenlezer`, blind, op e307655. Zeven bevindingen, alle verwerkt met een test die
eerst faalde, behalve T5. Die test slaagde al: hij legt vast wat er nog niet getoetst was.

| Nr | Bevinding | Ernst | Wat er gebeurde |
| --- | --- | --- | --- |
| T1 | Een gat zonder draad kreeg altijd "teruggetrokken naald of weggehaalde hap", ook bij een doorgesneden of gebroken draad, of met de naald nog erin | belangrijk | Per gat de reden; een spleet wordt ook dan genoemd (ook zelf gevonden bij de meting) |
| T2 | Bij een omgekeerd snijdende naald werd een kleine oprekking de oorzaak, en verdween "van de naald" | belangrijk | De naald is de oorzaak als hetzelfde gat zonder rek en spleet ook lekt |
| T3 | Een hap die 11.2b niet kon beoordelen, kreeg toch een lek (les 43) | belangrijk | "Niet beoordeeld", buiten de telling |
| T4 | Een piek van de draad werd teruggerekend met de scheurkracht | klein (belangrijk voor 11.4) | Per gat de grens van de piek; getoetst met scheur 2,5 N en doorsnijden 4,5 N |
| T5 | De piek van de draad is niet bitgelijk tussen beeldsnelheden (tot 6e-7) en niet getoetst | klein | Test met een vooraf gekozen tolerantie van 1e-5 |
| T6 | Het label "een spleet is een bovengrens" ontbrak | klein | In de tekst, in Q6 en end-to-end |
| T7 | Bij een proefdruk van 0 "lekte" een gat met stroom 0 | klein | Startfout |

## Buiten het spoor geraakt

- `content/test/r6bA4.test.ts` faalt (zie "Wat nog niet klopt"); niets aan veranderd.
- `e2e/run.mjs`: de modelnaam en twee nieuwe controles. Het bestand wordt gedeeld, maar deze controles zijn van het
  OK-spoor.

## Modelwissels

Geen bij het bouwen. De meting bij de criteria gebruikte de `fysica-ontwerper` één keer (rondebestand, "Modelwissels
11.3").

## Eigen controle (docs/lessen-uit-reviews.md)

1. Paneel en debrief komen uit `drukproefRegels`; de end-to-endcontrole legt de regels van het paneel tegen de notitie van de debrief.
2. Piek van de naald bitgelijk bij 10–1000 Hz en de onregelmatige reeks (Q1); draad binnen 1e-5 (T5).
3. Niet van toepassing: de drukproef houdt niets tegen; een lek is een uitslag, geen grens.
4. De drempel volgt het gat: rek als deel van de eigen grens, randlengte uit de breedte die de naald maakte.
5. "Dicht in deze proef", nooit "veilig"; een niet beoordeelde hap heet zo (T3).
6. Mutatieproeven, zie "Tests"; drie extra tests waar een mutatie groen bleef (M1, M-Z, T1–T4).
7. Niet van toepassing: geen nieuwe referentiebestanden; Q8 vergelijkt het naspelen exact (`toEqual` op de getallen).
8. De lijsten van Q7, N5 en P7 melden per bestand wat verschilt; geprobeerd met een vergeten regel (R1 in `ronde10-herstel`).
9. Proeven binnen het registerbereik (T4: scheur 2,5 en doorsnijden 4,5 N); de startfouten toetsen bewust waarden buiten het bereik.
10. De N12-scan loopt `lek.ts` af, ook constante rekenuitdrukkingen; het nieuwe bestand staat in de map die de bestaande scans aflopen.
11. Delers: E, ν, zijwaartse stijfheid, scheurkracht, doorsnijkracht, viscositeit, dichtheid en proefdruk geven een startfout.
12. De reeksgrens van de ringstroom (u < 0,01) is structureel: de stroom loopt erdoor met een verschil van 5e-11, wat de cursist niet merkt.
13. Geen bron genoemd; alle zes waarden "eigen modelkeuze, geen bron gecontroleerd".
14. De getallen in dit verslag komen uit de uitvoer van deze sessie.
15. Een gat dat scheurt of doorgesneden wordt, begint opnieuw: de piek verdwijnt en de grens gaat mee.
16. Rekdrempel en lekdruk aan beide kanten getoetst (Q2, Q4); naald tegen oprekking aan beide kanten (T2).
17. De lijst van Q7 lag vooraf vast; de drie toevoegingen staan met reden in het rondebestand.
18. Niet van toepassing: geen verschillentabel.
19. De end-to-endcontrole leest na de taak (de simulatie staat stil).
20. De tekst volgt de berekende klasse en oorzaak; geen marge in de tekst.
21. Niet van toepassing: de drukproef is geen grens per beeld.
22. De melding ("1 van de 2 gaten lekt") en de telling in de debrief komen uit hetzelfde resultaat (Q5).
23. Niet van toepassing: geen zoeker.
24. De piek volgt de beweging: per vaste stap, plus de uitlezing op het moment dat de naald een gat verlaat (M1).
25. End-to-end: de melding staat op het scherm (Q5).
26. Q4 vergelijkt net onder en net boven de lekdruk; Q2 net onder, op en boven de drempel.
27. Nieuwe uitkomst bij dezelfde invoer: model `ok-11.3`.
28. Paneel en debrief lezen dezelfde `Drukproef`.
29. Niet van toepassing: de drukproef heeft geen toestand die kan vastlopen.
30. De end-to-endcontrole telt geen beelden.
31. Niet van toepassing: geen terugkoppeling.
32. Twee oorzaken in één gat: de naald gaat vóór rek en spleet; "geen draad" noemt een spleet erbij.
33. Niet van toepassing: geen ingelezen bestand.
34. Niet van toepassing: geen tijdlijn.
35. Een export van ok-11.2.1 speelt na met de melding over een ander model (de bestaande controles).
36. Niet van toepassing: geen knop.
37. Niet van toepassing: geen klok.
38. Niet van toepassing: de drukproef rekent niet live.
39. Niet van toepassing: geen eindvoorwaarde.
40. Startfouten aan beide kanten: terugveer groter dan 0 en hooguit 1, rekdrempel 0 tot onder 1.
41. Q10 meet met een onafhankelijke proef (de steek star meegedraaid, niet de eigen maat van het stelsel).
42. Niet van toepassing: niets begrensd of uitgevoerd anders dan gevraagd.
43. Een uitkomst die het model niet kan beoordelen, krijgt "niet beoordeeld" (T3).
44. Niet van toepassing: geen contact.

## Review R11.3 verwerkt (16 december 2026)

Issue #104 (Astra, High, over `ec85a48`). Branch `ronde-11-3-herstel`, gestapeld op #93. Zes bevindingen, alle zes
nagespeeld zoals beschreven en alle zes verwerkt, elk met een test in `ronde11-3.test.ts` (blok "review R11.3") die
vóór het herstel faalde. Aannames A313–A316, vraag V261, lessen 50–53.

| Nr | Nagespeeld | Herstel | Wat de test zag |
| --- | --- | --- | --- |
| B1 | Ja: 3 mm/s lekt met rek 0,051128 mm, 4 mm/s daalt naar 0,035840 mm | `sim.ts` bewaart per gat de piek per bron (naald, draad); `lek.ts` neemt de grootste rek | Rek daalt nooit en beide pogingen lekken |
| B2 | Ja: twee gaten, `gatDraad=[true,true]`, klasse `niet_beoordeeld`, geen uitslag | Een gat met draad van een voltooide steek is niet "niet beoordeeld"; de vlag gaat uit bij `completeStitch` | `lekt, lekt`, melding "2 van de 2 gaten lekken", de teller van de eerdere hap blijft 1; omgekeerde volgorde ook |
| B3 | Ja: 10 Hz piek 0,189571970 tegenover 1000 Hz 0,189565917 | `Math.ceil(dt / PULL_SUB_S - PULL_SUB_ROUND)` met 1e-6 | Spreiding 1,7e-13 bij 10,464 mm/s en 9,3e-8 bij 150 mm/s, over alle zes reeksen |
| B4 | Ja: "lekt, 0,00 ml/min" bij 0,0003 ml/min, lekdruk ontbreekt | Elke regel noemt proefdruk, lekdruk en stroom; positief onder 0,01 staat als "< 0,01"; de placeholdertekst noemt alle zes | Beide eenheden in beide klassen, geen nul bij een positieve waarde |
| B5 | Ja: dicht, lekt, lekt op de eigen lekdruk; "lekt" bij nul druk door afrondingsruis | Eén vergelijking in mmHg (`druk > lekdruk`), gelijk binnen 1e-12 relatief | dicht, dicht, lekt voor p−1e-8, p, p+1e-8; precies passend is dicht bij 0 en lekt erboven |
| B6 | Ja: oneindig startte | `Number.isFinite` bij de delers, id in de fout | Fout met id voor alle drie |

**Steek zelf (Q7).** Alle OK-testbestanden van de basis (hashes van `Q7 lijst`) en de referenties van P7 en N11 slagen
ongewijzigd; geen referentie opnieuw gemaakt. De enige verandering aan de steek is B3 (een deelstap minder in een
haarlijngeval van de beeldtijd). Elders bleef het bitgelijk. Gemeld in de PR.

**Niet verwerkt, wel gezien.** De reviewer merkte op dat de constructor voor rekdrempel en blijvend deel nul accepteert en
dat registergrenzen geen harde startgrenzen zijn (110 mmHg, blijvend deel 1,1 starten). Dat is ontwerp (Q9 vraagt de
fout bij ongeldige waarden, niet bij het bereik); niet gewijzigd. Rekentijd (Q11): niet opnieuw gemeten in de browser;
het herstel verandert de drukproef met een `max` over twee getallen per gat.

**Tegenlezing van het herstel (T1–T3).** T1 (belangrijk): het terugzetten van de piek per bron na een scheur was niet
getoetst; test toegevoegd (rek 0,976 mm zonder reset tegenover 0,166 mm). T3 (klein): een gat een ulp boven zijn lekdruk
"lekt" met stroom 0 en toonde `0 ml/min`; de regel toont nu "< 0,01", en "open bij elke druk" bij lekdruk 0. T2 (klein,
niet gebouwd, gelabeld): na een doorsnijstap van 1 mm kan de berekende stroom lager zijn dan vlak ervoor (de spleet
telt de rek niet mee), met `tearForce` 4,5 en `cutThroughForce` 3 van de B1-test; bij de standaardwaarden klopt de
volgorde net. Dit is een verschil in modelkeuze (V261), geen fout in B1. De tolerantie `PULL_SUB_ROUND` is aan de
bovenkant niet vastgelegd door een test; een echt geval dat erdoor verstopt raakt is niet gevonden.

