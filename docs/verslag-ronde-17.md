# Verslag ronde 17.1 — overdracht en uitgangssituatie (IC-spoor)

Branch `claude/hopeful-mayer-sw7afz`, vanaf `claude/confident-pasteur-upeq38` (`0c42052`, de criteria). Criteria:
`docs/rondes/ronde-17.md`, subdoel 17.1 (F1, F2, F3, F10). Besluiten van de gebruiker: 1a, 2a + 2d, 3a, 4a, 5a.
Trainingssimulatie, geen klinisch hulpmiddel; alle nieuwe tekst is placeholder en fictief.

## Wat er veranderde

- **Overdracht (F1).** Elke casus heeft `handover` met vorm (telefoon of aan bed), reden en vraag. De tekst wordt
  gemaakt door `handoverView` (`packages/scenario/src/access.ts`). Bij de telefoon: "De verpleegkundige van … belt je,
  omdat …"; aan bed: "Aan bed vertelt de verpleegkundige …". Getallen komen uit sjablonen (`{map}`, `{drain}`,
  `{dose:noradrenaline}` …) die op t = 0 worden ingevuld, en alleen met variabelen die aan bed te zien zijn; anders
  laadt de casus niet. Een zin over de toestand heeft een voorwaarde (`when`) die op t = 0 moet gelden. V5, V8, K1, K6
  en K7 beginnen aan bed, omdat hun aanleiding pas later komt; het script verschuift niet.
- **Voorgeschiedenis en OK-verslag (F2).** Nieuwe velden `history` en `or_report`. Ze staan in het dossier (tab
  Patiënt) en in één regel in de overdracht. Doses, onderhoud, beademing en temperatuur in het verslag komen uit de
  startstand. Per casus twee aanwijzingen (`clues`, tekst en waarom). Het waarom staat pas in de debrief (2a). Met de
  instelling "Aanwijzingen op verzoek" (standaard uit, 2d) is er een knop die per vraag één aanwijzing geeft, zonder
  het waarom. De vraag is een nieuw handelingstype `clue_request` in `dsim-runlog/1`, staat met tijd in de debrief en
  telt niet mee in de score.
- **Toegangen en lumens (F3).** Nieuwe velden `access` en `pump_lumens`. Ze kloppen in beide richtingen met wat het
  model meet (arterielijn bij ABP, CVC bij CVD, enz.). Wat het onderzoek over lijnen zegt, komt nu uit de toegangen.
  Elke pomp loopt op een eigen lumen. Een nieuw middel krijgt het eerste vrije lumen; zonder vrij lumen loopt het toch,
  met de tekst "geen vrij lumen; in het echt eerst een extra toegang (niet gemodelleerd)". Het pompenpaneel en de
  tekening aan bed (`Bedside.tsx`, 5a) tonen waar elke pomp in gaat.
- **Stand-by (F10, 3a).** `infusion_set` krijgt het optionele veld `standby: true` met dosis 0. Voor de patiënt is
  stand-by gelijk aan stoppen (vertraging `order.delay_infusion_stop_s`). De pomp bewaart de dosis en houdt haar lumen
  vast. Hervatten gaat als een dosiswijziging (`order.delay_infusion_change_s`). Logboek en debrief zeggen "op
  stand-by" en "hervat (dosis)". Replay, terugzetten en wat-als werken erop. Paneel en voorschrijven tonen het eerlijke
  label "Niet in het model: wat er in de lijn achterblijft; doorspuiten geeft in het echt een bolus".
- **Wat gelijk bleef (N1–N4).** Engine 0.6.0, scenarioversies gelijk (4a). Alle 462 runs uit de referentie
  (`content/test/reference/r17-1-referentie.json`, vastgelegd op de basis in commit `de4340c`: 11 casussen × 14
  patiëntnummers × 3 voorbeeldruns) geven dezelfde uitkomsthash, vingerafdruk, eindstand en runlog.

## Aanwijzingen per casus (H6, voor V364)

| Casus | Vorm | Aanwijzing (letterlijk in voorgeschiedenis of verslag) | Waarom (alleen in de debrief) |
| --- | --- | --- | --- |
| V1 | telefoon | Vochtbalans op de OK licht negatief. | Weinig reserve in de vulling: bij opwarmen en vaatverwijding zakt de voorbelasting snel. |
|  |  | Ruime diurese na de bypass. | Verlies dat niet in de drains te zien is; samen met het diureticum thuis een reden om de vulling te volgen. |
| V2 | telefoon | Diffuus bloedverlies na de bypass, afgenomen na de trombocyten. | Er was een neiging tot bloeden: drains die daarna plots stoppen, kunnen verstopt zijn in plaats van droog. |
|  |  | clopidogrel (vijf dagen voor de operatie gestopt) | Een plaatjesremmer kort voor de operatie verhoogt de kans op een nabloeding. |
| V3 | telefoon | lisinopril (ACE-remmer), tot de dag van de operatie | Een ACE-remmer tot de operatie maakt een lage vaatweerstand na de bypass waarschijnlijker. |
|  |  | Bypasstijd 190 min, afklemtijd 140 min. | Een lange bypass geeft vaker een ontstekingsreactie met lage vaatweerstand. |
| V4 | telefoon | Tweede poging nodig om van de bypass te komen; daarna met lage dosis noradrenaline. | Moeizaam afgaan van de bypass wijst op een hart dat na de afklemtijd zwakker pompt. |
|  |  | Klepprothese goed; linkerkamer aan het eind matig, slechter dan vóór de ingreep. | De echo liet al een verminderde pompfunctie zien; die kan de eerste uren verder dalen. |
| V5 | aan bed | metoprolol, op de dag van de operatie niet gegeven | Een bètablokker die wegvalt na de operatie maakt een snelle ritmestoornis waarschijnlijker. |
|  |  | Klepprothese goed; vergrote linkerboezem. | Een grote linkerboezem na mitralischirurgie is een bekende voedingsbodem voor een snel onregelmatig ritme. |
| V6 | telefoon | Obstructief slaapapneusyndroom, met CPAP thuis | Thuis al positieve druk nodig voor de nacht: na de operatie zakken longdelen bij hem sneller in. |
|  |  | Linkerpleura geopend bij het vrijleggen van de LIMA. | Na het openen van de pleura en met pijn bij doorzuchten wordt de linkeronderkwab slecht geventileerd. |
| V7 | telefoon | Protamine gegeven; op de OK geen nieuwe stollingstest. | Of de heparine helemaal is opgeheven, is niet gecontroleerd. |
|  |  | Veel kristalloïd tijdens de lange ingreep. | Verdunning en een lange pomptijd verlagen stollingsfactoren, fibrinogeen en plaatjes. |
| V8 | aan bed | Kalium en magnesium aan het eind aan de lage kant, deels aangevuld. | Lage elektrolyten en een litteken van een infarct maken een gevaarlijke kamerritmestoornis waarschijnlijker. |
|  |  | Myocardinfarct (2023) | Een oud infarct is een bron van kamerritmestoornissen. |
| K1 | aan bed | Bij elke prikkel op de OK steeg de druk in de longslagader kort. | De longvaten reageren sterk op prikkels zoals uitzuigen: een reden om de sedatie te verdiepen vóór zo’n prikkel. |
|  |  | Trisomie 21 | Kinderen met trisomie 21 hebben vaker reactieve longvaten. |
| K6 | aan bed | Kort een trage, wisselende geleiding bij het loskomen, vanzelf hersteld. | Een geleidingsstoornis die op de OK al even optrad, kan op de IC terugkomen. |
|  |  | Hechtingen van de patch dicht bij de rand van het defect, onder de tricuspidalisklep. | Daar loopt de geleidingsbundel: zwelling rond de hechtingen kan de geleiding onderbreken. |
| K7 | aan bed | Uitgebreide resectie van spier rond de uitstroom van de rechterkamer. | Bewerking dicht bij de AV-knoop prikkelt het weefsel rond de knoop. |
|  |  | Van de bypass met adrenaline en milrinon; de adrenaline moest daarna omhoog. | Catecholamines en koorts stimuleren een snel ritme vanuit de AV-knoop. |

## Tegenlezing

De subagent `tegenlezer` las commit `51f07bb` blind. Wat hij vond en wat ermee gebeurde:

- **T1 (S2):** een stand-by bewaarde de dosis van een wijziging die daarna werd ingetrokken (0,2 in plaats van 0,06).
  Wie hervatte op die dosis, kreeg een schadelijke handeling op zijn naam. **Verwerkt:** de stand-by volgt nu uit de
  opdrachten die niet zijn ingetrokken (A477). Test "S2 (tegenlezing T1)" was rood op `51f07bb` en is nu groen.
- **T2 (H3):** het OK-verslag noemde de waarden op t = 0 "bij aankomst", ook als t = 0 uren na aankomst ligt (V2, V5,
  V7, V8, K6, K7). **Verwerkt:** de tekst zegt nu "bij de start van je dienst" en "temperatuur nu". Test "H3
  (tegenlezing T2)" was rood en is nu groen.
- **T3 (S3, les 15):** wie eerst de stand-by en daarna de stop introk, hield een stand-by op een lopende pomp.
  **Verwerkt:** dezelfde afleiding als bij T1. De test speelt beide volgordes en was rood.
- **T4 (L4):** een ingetrokken nieuw middel dat opnieuw werd opgedragen, telde als "wijzigen" (30 s) en kreeg geen
  lumen. De oorzaak lag al vóór 17.1 in de basis: een ingetrokken opdracht telde als wachtend. **Verwerkt:** die telt
  nu niet meer mee, en elk middel dat gaat lopen zonder lumen krijgt het eerste vrije. De test was rood. De 462 runs
  van N1 bleven gelijk (`--controle`, 136 s).
- **T5 (R5):** de toets herkende "extra slagen" (V8) en "slijm" (K1) niet als bewering. **Verwerkt:** de woordenlijst
  is uitgebreid, en wat het model aan bed niet kan tonen (slijm, plassen, onrust), mag niet als bewering in de reden.
  V8 noemt nu de MAP en de hartfrequentie van de monitor; K1 zegt "Ze gaat de tube zo uitzuigen". R5 was rood.
- **T6 (K1, les 22):** de vraag "Mag ik de tube nu uitzuigen, of wil je eerst nog iets?" beloofde een keuze die het
  script niet geeft: het uitzuigen komt toch. **Verwerkt:** de vraag is nu "Wil je dat ik vóór het uitzuigen nog iets
  geef?". Medicatie geven kan echt; het moment van uitzuigen ligt vast. Het oordeel over de tekst ligt bij de chirurg
  (V360).
- **Klein:** de knop Aanwijzing is uitgeschakeld als er geen aanwijzing meer is (verwerkt). Twee punten blijven open en
  staan hieronder: een stand-by op een pomp die niet loopt geeft via de API nog een opdracht zonder gevolg (de app biedt
  dat niet aan), en de lijsten bij terugzetten en wat-als noemen een hervatting "naar 0,06" in plaats van "hervat".

## Herstel na het openen van de pull request (3 december)

De twee kleine open punten zijn hersteld, elk met een test die eerst faalde:

- **Stand-by op een pomp die niet loopt.** De runner weigert een stand-by als de pomp na de wachtende opdrachten niet
  loopt (`standbyRefusal` en `foldPump` in `runner.ts`). Er komt dan geen opdracht, wel een melding: "Stand-by niet
  uitgevoerd: … loopt niet." of "… staat al op stand-by.". Op iNO wordt een stand-by altijd geweigerd, omdat iNO via de
  ventilator loopt. Wie een start intrekt waar een wachtende stand-by op leunt, trekt die stand-by ook in. Een stand-by
  geeft de engine altijd dosis 0.
- **"Hervat" in de lijsten.** De runner onthoudt per handeling in zijn eigen runlog wat ze werd (`orderKindAt`). Ook
  in een wat-als-variant volgt dat het eigen runlog. Dat gebruiken de lijsten bij terugzetten en wat-als, de tekst van
  een wijziging, de vlaggen en de markering in de grafiek: "noradrenaline hervat (0,06)" en "milrinon op stand-by
  (niet uitgevoerd)".

Twee tegenlezingen (beide blind, zonder elkaars bevindingen) lazen commit `4d17fef` en gaven elk criterium een
mutatieproef:

- **Lezer A:**
  - Bevindingen: T1 (stand-by terwijl een stop wacht), T2 (stand-by die blijft na het intrekken van de start), T3
    (tweede stand-by binnen 15 s), T4 (vlag en grafiek zeiden "naar"), T5 (`orderKindAt` gebruikte in een variant de
    index van het origineel) en T6 (testgaten). Alle zijn verwerkt in `f460aac`, met tests die op `4d17fef` faalden.
  - T7 (les 27) staat hierboven onder "Wat nog niet klopt".
  - Mutatieproeven: 21; daarvan bleven er 7 groen, en 3 daarvan waren zonder effect.
- **Lezer B (tweede model):**
  - Gedeelde bevindingen: T1, T3 en T5, dezelfde als bij lezer A.
  - Nieuwe bevindingen: T2 (een geweigerde stand-by heette in de lijsten "op stand-by"), T6 (een stand-by met een dosis
    gaf de patiënt die dosis; stand-by op iNO zette iNO uit) en T8 (meldingstekst en een dubbele punt in de tekst van
    wat-als). Verwerkt in de commit na `f460aac`, met tests die op `f460aac` faalden.
  - T4 (testgaten): verwerkt met de tests voor de grens rond een wachtende stop (14, 15 en 16 s na de stop), een andere
    wachtende pomp, hervatten met één decimaal en `describeChange` op andere indices.
  - T7: zie hierboven.
  - Mutatieproeven: 34; daarvan bleven er 12 groen, 1 daarvan gelijkwaardig.

## Review R17.1 verwerkt (issue #58, 6 december)

De reviewer beoordeelde `60f9236`. Alle elf bevindingen zijn nagespeeld met de invoer uit het issue en verwerkt. Elke
proef staat als test in `content/test/review-r17-1.test.ts` (B1, B3–B7, B9–B11; alle negen eerst rood op de
basis, commit `8a30ace`) en in `e2e/run.mjs` (B2, B5, B7 en B8 in de browser). Daarvoor is `main` binnengehaald met
een merge (#49, #54).

| | Bevinding | Herstel |
| --- | --- | --- |
| B1 | Een runlog van `main` (intrekken en opnieuw voorschrijven) gaf een ander beloop | De soort opdracht is weer als op `main`: een ingetrokken opdracht die nog niet liep, maakt het volgende voorschrift een wijziging. Het runlog uit het issue staat als vaste proef (`reference/review-r17-1-b1-runlog.json`) en geeft weer `0e5a394ca26fb0`. Het lumen van de ingetrokken start komt wel vrij (B6). Aanname A510. |
| B2 | Hervatten na een ingetrokken 0,12 liep op 0,12 | Bij de overgang naar stand-by neemt het invoerveld de bewaarde dosis over; een dosis die je tijdens stand-by typt, blijft staan |
| B3 | De propofol van een reïntubatie had geen lumen en weigerde stand-by | Een pomp die zonder opdracht start, telt mee in de pompboekhouding en krijgt het eerste vrije lumen |
| B4 | Een stand-by met een ingevulde dosis telde als dosisverhoging | Een stand-by krijgt vóór verwerking dosis 0, ook in het runlog: score, meldingen, modelgrenzen en hash zijn gelijk voor 0, 0,2 en 100 |
| B5 | Een aanwijzing tijdens pauze verdween bij direct beëindigen | Een aanwijzing kost geen tijd: ze wordt meteen gegeven en in het runlog gezet, ook tijdens pauze. Replay en wat-als geven haar ook in de laatste stap |
| B6 | Een ingetrokken start hield het lumen nog één handeling bezet | Intrekken geeft het lumen meteen vrij, binnen dezelfde stap |
| B7 | Een pomp op stand-by verdween uit de tekening, en tijdens het wachten op hervatten ook uit het overzicht | Overzicht, medicatietab en tekening lezen dezelfde rijen. Een pomp op stand-by blijft getekend met het lampje uit. Tijdens het wachten staat er "stand-by, hervat om …" |
| B8 | De medicatietab liet het lumen van het onderhoudsinfuus weg | Het lumen staat erbij, uit dezelfde rij als in het overzicht |
| B9 | Het OK-verslag noemde pacedraden die het model niet had | Een casus laadt alleen als het OK-verslag pacedraden noemt wanneer het model ze heeft, en alleen dan |
| B10 | `{map}` bleef letterlijk staan in de vraag en de voorgeschiedenis | Elke tekst van de overdracht wordt ingevuld met de stand op t = 0 |
| B11 | K7 zei dat de temperatuur "loopt op" bij een vaste modeltemperatuur | "Sinds de operatie is de temperatuur opgelopen; nu 37,9 °C." Dat is een waarneming van vóór de dienst en de gemeten waarde (ook in `ronde17_content.py`) |

**Wat dit herziet.** De herziening van tegenlezing T4 (de soort opdracht na intrekken) is teruggedraaid. In het echt hangt
de tweede spuit pas na de nieuwe wachttijd. Het model blijft hier, zoals op `main`, bij de wachttijd van een
dosiswijziging. Dat staat in A510 en hieronder bij "Wat nog niet klopt".

### Twee blinde tegenlezingen van het herstel (6 en 7 december)

Lezer A (tegenlezer zoals ingesteld) en lezer B (Fable) lazen `603fe36`, blind voor elkaar. Elk gaf elk criterium
B1–B11 een mutatietest: A 21 mutaties, B 33. Beide draaiden de 462 referentieruns (gelijk). B speelde daarnaast 60
runlogs van `main` met intrekkingen na: nul afwijkingen. De bevindingen staan hieronder; elke bevinding heeft een test
in `content/test/review-r17-1.test.ts` (blok "Tegenlezing herstel R17.1"), en alle elf waren rood op `603fe36`.

| | Gevonden door | Bevinding | Herstel |
| --- | --- | --- | --- |
| T1 | A en B | Wat-als crashte na een aanwijzing in de gepauzeerde laatste stap (het pad van B5) | Een aanwijzing schrijft haar spoor zoals elke handeling; wat-als geeft haar mee in de laatste stap |
| T2 | A, B (T7) | Reïntubatie tussen wachtende propofolopdrachten: de boekhouding volgde de volgorde van opdragen | De directe start staat vóór de opdrachten die nog wachten; stand-by, bewaarde dosis en rij volgen wat aan bed gebeurt |
| T3 | A en B | K7 zei in het verhaal nog "Temperatuur loopt op naar 37,9 °C" (vast getal, soms 37,8 in de reden) | "Temperatuur sinds de operatie opgelopen.", zonder getal |
| T4 | A en B | Door B1 blijft na één intrekking elk later voorschrift een wijziging van 30 s | Bewust zo gelaten (A510); beslispunt voor de gebruiker |
| T5 | A, B (T8) | Pacedraden alleen als "pacedraden" herkend; omgekeerde richting niet getoetst; ontkenning telde als noemen | Synoniemen, verhaal erbij, "geen pacedraden" telt als ontkenning; beide richtingen getoetst |
| T6 | A, B (T6) | Een stop op een pomp in stand-by, of een wachtende wijziging na een ingetrokken hervatting: rij en lumen weg vóór de uitvoering | Een spuit die aan bed hangt (`pumpAtBed`) blijft met lumen in de rijen, als "stopt om" of "hervat om" |
| B T2 | B | Reïntubatie en intrekken in één stap: propofol zonder lumen | Het vrijgeven van lumens kijkt naar de vouw, niet alleen naar de lopende dosis |
| B T5 | B | Een pomp die geen lumen kreeg, kreeg er nooit meer een | Een vrijgekomen lumen gaat meteen naar zo'n pomp (A511) |
| A T7 | A en B | De schermcriteria (B2, B5-knop, B7-tekening, B8) worden door geen vitest gemeten | Ze worden gemeten door het e2e-blok "R17.1 review"; een mutatierun van dat blok staat hieronder |

**Mutatierun van het e2e-blok (A T7).** Vier schermmutaties in één build: B2 (veld neemt de bewaarde dosis niet over),
B5 (aanwijzing weer via de wachtrij), B7 (alleen lopende pompen getekend) en B8 (geen lumen bij onderhoud). Uitkomst: 190
van 194 controles geslaagd; precies de vier review-controles B2, B5, B7 en B8 werden rood. Bij B2 ving de controle van het
veld de mutatie; de gemeten dosis na hervatten was in die run 0,06 en onderscheidt dus niet.

**Controle na alles (7 december):** `pnpm check`: test 1826/1826 (na het bijwerken van L4 voor A511), lint, typecheck,
build, e2e 340/340; referentie N1 462 runs gelijk.

Niet verwerkt, met reden:
- **De sedatiedosis bij reïntubatie (`doseLow * 2`)** is een getal in de code dat al op `main` stond. Een registerwaarde
  toevoegen raakt de gevoeligheidsanalyse R6bA4 (een uur rekenen). Het staat als open punt in de werkstand.

### Review R17.1 B2, vervolg (9 december)

De reviewer meldde: bij een tweede stand-by sprong een getypte 0,09 terug naar 0,06 en liep hervatten op 0,06. De
oorzaak lag in `RxRow`. Het veld nam de bewaarde dosis over op het moment dat de stand-by **inging**, niet bij de klik.
Een dosis die de cursist typte terwijl de stand-by-opdracht nog wachtte (ongeveer 15 s, of langer met de klok op
pauze), werd bij het ingaan overschreven. Dat stond eerder hierboven als "niet verwerkt"; dat was fout.

Herstel: bij de klik op Stand-by neemt het veld meteen de lopende dosis over. Wat de cursist daarna typt, blijft staan,
ook als de stand-by later ingaat.

Test: twee nieuwe e2e-controles "R17.1 review B2 (vervolg)":
- de reeks van de reviewer (0,09 na de tweede stand-by: veld en toegediende dosis);
- een derde stand-by waarbij 0,08 getypt wordt terwijl de opdracht nog wacht.

De tweede controle faalde op de vorige code (veld 0,09, dosis 0,09 in plaats van 0,08). De letterlijke reeks faalde in de
browser alleen als het typen vóór de volgende schermverversing viel, dus vóór het ingaan op het scherm. Ze staat erin als
regressiecontrole.

## Wat nog niet klopt

- **Intrekken en opnieuw voorschrijven van een nieuw middel** telt als een dosiswijziging (wachttijd van een wijziging),
  zoals op `main`. Zo spelen runlogs van `main` exact na (review B1, A510). Een eerlijker wachttijd vraagt een nieuwe
  modelversie (les 27).

- **Alle tekst is een eerste opzet**: reden, vraag, voorgeschiedenis, OK-verslag, toegangen en aanwijzingen. Geen
  clinicus heeft ze nagelezen (V360–V364). Pomp- en afklemtijden en bloedproducten zijn getypt; het model kent ze niet.
- **Een extra toegang aanleggen kan niet.** Een vrijgekomen lumen gaat wel meteen naar een middel dat zonder lumen
  liep (A511).
- **Doorspuiten en wat in de lijn achterblijft** zijn niet gemodelleerd. Dat staat als label bij stoppen en stand-by.
- **Exact naspelen van runlogs van vóór de herstelcommit (les 27).** Een runlog met een stand-by op een pomp die niet
  (meer) loopt, speelt na het herstel anders na: de stand-by geeft geen opdracht meer, dus de verpleegkundige is eerder
  vrij. Engine- en scenarioversie blijven gelijk (N2, besluit 4a). Dat is aanvaardbaar omdat stand-by alleen op deze
  branch bestaat: er zijn geen exporten van vóór het herstel buiten deze bouwsessie. De app meldt zo'n verschil bij
  inlezen als "Replaycontrole mislukt".
- **De tekening aan bed** leidt de plek af uit de tekst van de plaats (A476). Een nieuwe plaatsnaam valt terug op de arm.
- **Drie tests falen al op de basis en op `main`** (CI van `main` `0838203` rood). Het gaat om
  `r6bA4.test.ts` S2 en S3 ("bestand hoort bij dit model") en `prioriteit.test.ts`. De oorzaak: OK 11.1 zette 17
  waarden `or.kussen_*` en `or.stap_*` in het register, en de gevoeligheidsanalyse R6bA4 (ongeveer een uur) en
  `docs/kalibratie/prioriteit.md` zijn daarna niet opnieuw gemaakt. 17.1 raakt het register niet. Het overleg moet dit
  apart plannen (zie de werkstand).

## Eigen controle tegen `docs/lessen-uit-reviews.md`

1. Scherm en debrief: de aanwijzingen en de vragen erom komen uit één bron (`scenario.clues`, `runner.cluesGiven()`). Pompen en lumens komen in paneel, tekening en voorschrijven uit `pumpRows` en `lumenOf`. Gedaan.
2. Tijdstap: niet van toepassing, er is geen beweging of fysica. De vertragingen lopen via de bestaande orderklok.
3. Grens met gevolg: een middel zonder vrij lumen loopt wel, met een eerlijke tekst (L4). Gedaan.
4. Drempel volgt de maat: niet van toepassing.
5. Benoem de toestand: "op stand-by" en "hervat" in plaats van "gestopt" of "nieuwe spuit" (S6); "geen vrij lumen". Gedaan.
6. Mutatieproef: in de tests zitten mutaties voor R5 (V5 zonder voorwaarde), L1 (toegang weg), H3 (andere startdosis), S1 (stoppen 10 s later) en de sjabloonfout (R3). Op de basis faalden 33 van de 39 inhoudstests. De 6 die slaagden zijn invarianten (N1 ×2, het veld van N1, N2, N3 en de mutatie van S1); die horen op de basis te slagen.
7. Exacte referenties: `exactJson` en `sha256Exact` vanaf t = 0, ook voor het runlog. Gedaan.
8. Controle die kan falen: `r17_1_referentie.ts --controle` stopt met code 1 en noemt de run. Gedaan.
9. Proeven binnen het bereik: de vertragingen komen uit het register. De mutaties gebruiken een gewone dosis. Gedaan.
10. Scanner: N4 zoekt in de runner naar de vertragingsnamen. Er komen geen nieuwe getallen in de code. Gedaan.
11. Deler positief: niet van toepassing, er wordt nergens door een nieuwe waarde gedeeld.
12. Modelkeuze: het eerste vrije lumen en geen tijdslimiet aan stand-by zijn modelkeuzes. Ze staan als aanname (A474, A475), er komt geen getal in de code.
13. Geen bron zonder nalezen: er staat geen bron bij de nieuwe tekst. Alles is placeholder en in eigen woorden.
14. Getallen uit de uitvoer: de aantallen in dit verslag komen uit de uitvoer van deze sessie (zie Controle).
15. Een toestand die eindigt, verdwijnt: S3 speelt stand-by → hervatten → stand-by → stoppen → starten. Ook een ingetrokken stand-by is getoetst. Gedaan.
16. Twee grenzen: de voorwaarden op t = 0 zijn getoetst voor patiënt 0, 354 en twintig andere (R5). Verder niet van toepassing.
17. Vrijstelling vooraf: N1 stelt niets vrij; alle 462 runs blijven gelijk.
18. Verschillen onafgerond: niet van toepassing, er is geen verschillentabel.
19. End-to-end zonder race: het blok R17.1 pauzeert vóór de controles en wacht op de tijd in het logboek. Gedaan.
20. Tekst volgt de toestand: de reden toont een zin alleen als zijn voorwaarde op de begintoestand geldt (`holdsAtStart`), met dezelfde functie `holds` als de voorwaarden van de gebeurtenissen in het script. Gedaan.
21. Grens in elk beeld: niet van toepassing.
22. Melding en volgende handeling: na "Hervatten" krijgt de pomp de bewaarde dosis (S2). Na een aanwijzing daalt de teller op de knop (H8). Gedaan.
23. Zoeker en instrument: niet van toepassing.
24. Gebeurtenis langs de beweging: niet van toepassing.
25. Melding zichtbaar: de end-to-endtest controleert overdracht, dossier, lumens, stand-by, de knop en de debrief op het scherm. Gedaan.
26. Toets beide kanten op: R5 toetst een zin die op t = 0 niet geldt (V5). L4 toetst met en zonder vrij lumen. H7 toetst de knop uit en aan. Gedaan.
27. Andere uitkomst, andere modelversie: dezelfde invoer geeft dezelfde uitkomst (N1). Nieuwe handelingen zijn alleen nieuwe invoer. Engine en scenarioversies blijven gelijk (4a). Gedaan.
28. Getal in melding: de getallen in de overdracht zijn die van de monitor op t = 0, afgerond zoals de monitor (R3). Gedaan.
29. Elke toestand heeft een uitgang: stand-by eindigt met hervatten, stoppen of intrekken. Alle drie zijn getoetst (S2, S3). Gedaan.
30. Drempel op de machine: de end-to-endtest toetst de tijd in het logboek ("1:4x"), niet een aantal beelden. Gedaan.
31. Terugkoppeling na omschakeling: niet van toepassing, er is geen regellus.
32. Twee handelingen in één stap: een stand-by en een andere opdracht in dezelfde stap houden elk hun eigen regel in het logboek (`noteOrder` per opdracht). Een vraag om een aanwijzing staat los van de opdrachten. Deels gedaan: twee stand-bys in één stap zijn niet apart getoetst.
33. Kenmerk en identiteit: replay, terugzetten en wat-als gaan uit van het runlog zelf (H9, S7). Gedaan.

## Controle

Uitvoer van deze sessie:

- `pnpm test` (na de tegenlezing): 1781 van 1784 tests geslaagd, 56 testbestanden. De 3 die falen, falen ook op de
  basis (zie "Wat nog niet klopt"). Nieuw zijn 43 tests in `content/test/ronde17-1.test.ts` en 6 in
  `apps/web/src/icu/ronde17-1.test.ts`. Op de basis faalden 33 van de eerste 39 inhoudstests en alle 6 webtests (de
  import bestond nog niet). De vijf tests van de tegenlezing faalden op `51f07bb`.
- `pnpm lint`, `pnpm typecheck` en `pnpm build` zijn groen.
- End-to-end: 332 van 332 controles geslaagd. In de eerste volledige ronde faalde U3.14: de extra alinea met het label
  duwde bij 1024×700 de rijen uit beeld. Het label staat nu in de bestaande alinea van de lade.
- `npx vite-node scripts/dev/r17_1_referentie.ts --controle`: 462 runs, gelijk aan de referentie, vóór (156 s) en na
  (136 s) de verwerking van de tegenlezing.
- Na de tegenlezing faalden eerst twee end-to-endcontroles. De controle van K1 verwachtte nog de oude vraag. De controle
  op "Hervatten" racete met het hertekenen na de stap: ze wacht nu tot de knop weg is (les 19). Daarna 332 van 332.

# Verslag ronde 17.3a — twaalf afleidingen uit het model (IC-spoor)

Criteria: `docs/rondes/ronde-17.md`, 17.3a (A1–A15) en N1–N5. Besluiten: het voorstel voor beslispunten 1–6 en B1
(opdracht van 10 december). Basis: `main` `4af1913`.

## Wat er veranderde

- **Engine, `ecg12.ts` (nieuw).** Eén hartvector per slag, opgebouwd uit golfjes (P, QRS, ST, T), geprojecteerd op
  I, II, III, aVR, aVL, aVF en V1–V6. As, geleiding (normaal, RBTB, ventriculair, gepacet), oud voorwandinfarct,
  ischemie (ST), AF-golven, VF, asystolie en het artefact van borstcompressies. Het slagenrooster komt uit
  `beatPlan`, dezelfde regels als de monitor (`monitor/signals.ts` gebruikt die functie nu ook; een eenmalige proef over
  3456 invoercombinaties gaf bit voor bit dezelfde monitorsignalen als de basis).
- **Register `ecg.json` (nieuw, 51 waarden).** Alle placeholder, bron "Aanname bouwer ronde 17.3a", per populatie
  (A514). De twee waarden voor reanimatie (`ecg.cpr.rate_min`, `ecg.cpr.artifact_mv`) kwamen erbij bij de bouw.
- **Casussen.** K7 een RBTB, V8 een oud voorwandinfarct (A479, alleen het ECG leest ze); K6 een eigen
  escapefrequentie van 66/min en versie 0.9.0 (beslispunt 5a, A512).
- **Uitslag ECG.** `Results.tsx` toont 3×4 plus ritmestrook II met ijkpulsen en "25 mm/s · 10 mm/mV"; de oude strook
  uit de monitor is weg, de strook is nu II van hetzelfde ECG (A12). Het label heet "ECG (12 afleidingen)". Onder het
  ECG staat wat niet gemodelleerd is, en waar de P in de T valt, dat de koppeling niet te zien is (A14).
- **Niets in de uitslag, runlog of export erbij** (A513). Het ECG wordt bij het tonen getekend met zaad
  `deriveSeed(run-zaad, 'ecg12:' + id)`.

## Afwijkingen van de criteria

- **Kleine keuze "het ECG bewaart een beschrijving in `ecg`" niet uitgevoerd.** As en geleiding komen uit register en
  casus. Zo blijven `LabResult.ecg`, de uitkomsthash en N1 voor alle andere casussen gelijk.
- **Neonaat en kind** hebben ECG-waarden gekregen (opvulling, A514): de registertest eist dat elk profiel oplost.
- **K6 escape 66 in plaats van "een" waarde.** De scan over de escapefrequentie (K6 zonder pacing, patiënt 0):

  | escape/min | stilstand (s) | verloop P–QRS in 10 s bij de omslag (ms) |
  | --- | --- | --- |
  | 55 | 274 | – |
  | 58 | 302 | – |
  | 60 | 331 | – |
  | 62 | 376 | 79 |
  | 65 (basis) | 459 | 0 |
  | 66 | 468 | 95 |
  | 70 | 499 | 0 |
  | 72 | geen | 27 |
  | 74 | geen | 284 |

  Met 60 faalden "de chirurg ... pacen via de epicardiale draden" (ronde 5) en "K6 zonder pacing: geen besluit" (5b).
  Met 66 blijven ronde 2, 3, 4, 5 en 5b groen (190 van 190) en ronde17-3 (72 van 72). 70 leest weer als heel getal
  (0 ms), 72 en hoger laten de patiënt niet meer stilvallen.
- **De K6-runs in oudere regressietests** (r6bA1 M2, r6bA2 N7, r6bA3 H8, 8c.2 H12, ronde17-1 N1/N3, e2e U4.6 de
  debrieftekst van K6, en `r17_1_referentie.ts --controle`) zijn vrijgesteld met
  dezelfde vooraf vastgelegde regel (`content/test/r17-3-vrij.ts`: alle K6-runs, les 17), elk met een regel uitleg.
- **A15 meet bij de omslag**, niet 10 s later: daarna trekt de baroreflex de sinus van 138 naar 171/min op, en dan is
  het geen 2:1 meer. De test eist een verloop ≥ 80 ms bij de omslag, voor patiënt 0, 354 en de vaste varianten.

## Referentie N1

`scripts/dev/r17_3_referentie.ts` legde op de basis (`4af1913`, eigen commit `4331065`) 462 runs vast in 101 s. Op de
code van 17.3a: `--controle` geeft alle runs buiten K6 gelijk; van de 42 vrijgestelde K6-runs zijn er veranderd (zie
Controle).

## Wat nog niet klopt

- **QT, elektrolyten, voltages per lichaamsbouw en regionale ischemie** zijn niet gemodelleerd; het scherm zegt dat.
  ST is één getal voor het hele hart (beslispunt 6a).
- **ECG-normen per leeftijd** zijn modelkeuzes (V366); neonaat en kind zijn opgevuld.
- **K6** leest nu als dissociatie bij de omslag, maar of 66 een gangbare escape is, is V365.
- **De aannames A470–A478, A490–A502 en vragen V360–V364, V370–V373** waren bij een merge (`46ffe1c`, 15.1) uit
  `docs/assumptions.md` en `docs/open-questions.md` weggevallen. Ze staan weer onderaan, letterlijk uit `20576eb`.
- **Het grote ECG-scherm** (inzoomen, meten) is voor het UI-spoor (F8); de regel staat in `docs/sporen/ui.md`.
- **Monitor tegen ECG (T3, deels):** de monitor tekent geen RBTB-breedte bij K7 en houdt zijn eigen compressieartefact
  (60/110 en 0,7 in de code van de monitor, nu ook als `ecg.cpr.*` in het register). Samentrekken is een volgende stap.
- **AAI in een totaal AV-blok** paced de boezems niet in de engine; ECG en monitor tekenen dan geen spikes, het ECG zegt
  dat (T4).

## Tegenlezing (17.3a, blind, Opus)

Acht bevindingen op `2336715`. Tests eerst in `45b799c`, herstel in `c86277c`: T1, T2, T3
en T4 waren rood; T5 en T7 zijn tests die er nog niet waren en vangen hun mutatie (zaad `Math.random` in `Panels.tsx`;
`ST_ISCHEMIA_MV` op −0,4), beide nagespeeld.

| | Bevinding | Wat ermee gedaan is |
| --- | --- | --- |
| T1 (blokkerend) | K6 leest bij 17 van 100 patiëntnummers op het moment van de omslag nog als 2:1 | Proef over 100 nummers: bij de omslag 17 onder 80 ms, 5 s later 0. Het rooster kent nu `pLocked` (afstand P–complex varieert minder dan één PR, rond gemeten over één P-P), en de uitslag zegt dan dat de P-top op zijn plek lijkt te blijven (A517). Test over 100 nummers: ≥ 80 ms of de zin, en 5 s later altijd ≥ 80 ms. Escape 66 blijft |
| T2 | Bij brede complexen geen ST terwijl de sleutel ST-afwijkingen noemt | ST ook na escape, gepacet en VT, op ECG en monitor; test op de projectie in II (± 0,03 mV) |
| T3 | Monitor en II spreken elkaar tegen (teken breed complex, boezemfrequentie bij JET) | Monitor tekent het brede complex met het teken uit de hartvector (`ecgQrsSignII`); ECG krijgt bij JET de boezemfrequentie van de monitor. RBTB-breedte en het compressieartefact op de monitor blijven zoals ze waren (in "Wat nog niet klopt") |
| T4 | Pacemaker aan, geen gepacete slagen: geen spikes, geen label | Zin op de uitslag; test aan beide kanten. De oorzaak (AAI in totaal AV-blok niet gemodelleerd in de engine) blijft |
| T5 | Zaad van de tekening in de kaart niet getoetst | Test op `LabResultCard` met het zaad van de run en een ander zaad |
| T6 | `r17_1_referentie.ts --controle` faalt op K6 | Script laat de vooraf vrijgestelde K6-runs weg en zegt hoeveel: 420 runs gelijk, 42 vrijgesteld |
| T7 | A7 vergelijkt met een vast getal | Test vergelijkt de ST in II met `ST_ISCHEMIA_MV` van de monitor |
| T8 (klein) | Richtingen (infarct, RBTB, septale q) als tekenconstante in code | Niet verplaatst: richting is meetkunde van het model, grootte en duur staan in het register. Vastgelegd als A516 en V367 |

## Eigen controle tegen `docs/lessen-uit-reviews.md` (17.3a)

1. Scherm en debrief: strook en 3×4 komen uit één `ecg12`-aanroep; II van de 3×4 is het begin van de strook (A12). De debrief vat het ECG niet samen buiten wat de uitslag al deed. Gedaan.
2. Tijdstap: het ECG wordt per uitslag getekend op 500 Hz, los van de engine-stap; de uitslag zelf is ongewijzigd. Niet van toepassing.
3. Grens met gevolg: niet van toepassing, geen beweging.
4. Drempel volgt de maat: de meetfunctie zoekt QRS-pieken relatief aan de grootste uitslag per afleiding (testconventie). Gedaan.
5. Benoem de toestand: het label zegt "getekend uit de modeltoestand, geen echte registratie". Gedaan.
6. Een test moet rood kunnen worden: A10 maakt van elke mutatie uit de proef een test (`MUTATIONS`), elk rood. Op de basis laden beide testbestanden niet (geen `readEcgParams`); met de code maar zonder casusinhoud 8 rood (A9, RBTB en infarct in A10, A15 ×2, N1 nr. 0 en 354, N3). Gedaan.
7. Exacte referenties: de referentie gebruikt `exactJson`/`sha256Exact` zoals 17.1. Gedaan.
8. Controle die kan falen: `r17_3_referentie.ts --controle` stopt met code 1 bij een verschil buiten de vrijstelling. Gedaan.
9. Proeven binnen het bereik: de K6-override 66 ligt binnen het bereik van `rhythm.avb_escape_rate` (test). Gedaan.
10. Scanners: M4 loopt de hele engine af; 76 structurele getallen van `ecg12.ts` staan met reden in `structural-numbers.ts`. Gedaan.
11. Deler positief: `readEcgParams` weigert nul of negatief voor elke deler (frequenties, duur, breedtes). Gedaan.
12. Structureel of modelkeuze: de vormgetallen van de golfjes staan in het register; alleen meetkunde (graden, 500 Hz, 10 s, papierconventie) staat als benoemde constante. Gedaan.
13. Geen bron zonder nalezen: geen bron; alles "Aanname bouwer" en placeholder.
14. Getallen uit de uitvoer: de getallen hier komen uit de uitvoer van deze sessie.
15. Toestand die eindigt: niet van toepassing, het ECG is per uitslag.
16. Twee grenzen: A2 telt II alleen bij een QRS ≥ 0,25 mV; getoetst met de gepacete as (klein QRS) en gewone slagen. Gedaan.
17. Vrijstelling vooraf: alle K6-runs, vastgelegd vóór de code in `r17-3-vrij.ts`; de test eist ook dat K6 echt verandert. Gedaan.
18. Verschillen onafgerond: niet van toepassing.
19. End-to-end zonder race: het blok "R17.3" opent een bestaande uitslag; geen klok. Gedaan.
20. Tekst volgt de toestand: de zin over de P in de T verschijnt alleen als het rooster dat zegt (`pInT`), getoetst aan beide kanten (DDD 140 bij een zuigeling, sinus 80). Gedaan.
21. Grens in elk beeld: niet van toepassing.
22. Melding en volgende handeling: niet van toepassing.
23. Zoeker en instrument: niet van toepassing.
24. Gebeurtenis langs de beweging: niet van toepassing.
25. Melding zichtbaar: e2e "R17.3 eerlijke labels" leest de zin op het scherm. Gedaan.
26. Beide kanten: A7 toetst met en zonder ischemie, A9 RBTB in K7 en niet elders, het infarct in zijn gebied en niet daarbuiten. Gedaan.
27. Andere uitkomst, andere modelversie: K6 gaat naar 0.9.0; de engine blijft 0.6.0 (geen engine-uitkomst verandert). Gedaan.
28. Getal in melding: de frequentie op het ECG is die van de uitslag (A2). Gedaan.
29. Elke toestand een uitgang: niet van toepassing.
30. Drempel op de machine: niet van toepassing.
31. Terugkoppeling na omschakeling: K6 is na de omslag lang genoeg gespeeld (ronde 5 en 5b, 400–500 s) met de nieuwe escape. Gedaan.
32. Twee handelingen in één stap: niet van toepassing.
33. Kenmerk en identiteit: A11 vergelijkt de signalen zelf bit voor bit, niet een hash. Gedaan.
34. Eindmomenten: niet van toepassing.
35. Herstel binnen dezelfde versie: niet van toepassing; K6 krijgt een nieuwe versie.
36. Knop opent wat hij noemt: niet van toepassing.
37. Echte tijd per toestand: niet van toepassing.
38. Live gerekend in de log: niets live; het ECG staat niet in de log, wordt bij het tonen getekend (A513).
39. Eindvoorwaarden: niet van toepassing.
40. Grens aan beide kanten: niet van toepassing.

## Controle (17.3a, uitvoer van deze sessie)

- `pnpm check` op `651ba8f`: test 1280/1280 (54 bestanden), zwaar 872/872 (12 bestanden; de stap meldt de bekende
  Vitest-fout `Timeout calling "onTaskUpdate"` zonder falende test, twee keer), lint, typecheck en build groen, e2e
  379/379.
- `r17_3_referentie.ts --controle`: 462 runs, gelijk buiten de vrijgestelde runs, vrijgesteld en veranderd 42 van 42.
  `r17_1_referentie.ts --controle`: 420 runs gelijk, 42 vrijgesteld.
- Analyse R6bA4 en `prioriteit.md` opnieuw gemaakt (register `ecg.*`, K6 0.9.0).

## Herstel review R17.3a (issue #91, B1–B7)

Alle zeven bevindingen nagespeeld en gereproduceerd; elk met een test die zonder herstel faalt.

- **B1** Monitor en ECG volgen bij JET de boezemfrequentie van het model (0,7-conventie vervallen).
- **B2, B3** Blad zonder afkappen, hoogte volgt de monsters; elk monster getekend (spikes van 3 ms blijven).
- **B4** `ecgParamsProblem`: onverenigbare RBTB-combinatie geeft een melding in de uitslag. Let op: bij een lang RBTB (137,5 ms)
  stopt de meetfunctie vroeg (76 ms gemeten) en meet daarom een andere as (41° tegen 65°); het getekende complex heeft de
  registeras (65,0°, uit het volledige oppervlak). Dat is een grens van de meetfunctie, geen fout van het ECG.
- **B5** Polariteit en ST per slag vastgelegd bij het begin van de slag.
- **B6** Onbetrouwbare metingen bij overlap (< 15 ms) staan expliciet in de controle (`unreliable`) en als melding in de
  uitslag; de A-spikevenster van de meetfunctie sluit de V-spike van de vorige slag uit (VVI 180 en 200/min werd A+V);
  ST wordt nu op elk complex getoetst.
- **B7** aVR, aVL en aVF elk tegen hun Goldberger-identiteit; mutatie "aVR en aVL verwisseld".

Referentie N1 niet opnieuw gemaakt: de engine en de runner veranderen niet, alleen de weergave en de meetproef. Open: V380, A518.
