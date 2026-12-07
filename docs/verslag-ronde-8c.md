# Verslag ronde 8c (IC-spoor)

Ronde 8c bestaat uit drie subdoelen (`docs/tijdpad-R2.md`, stap 4). Dit verslag groeit per subdoel.

## 8c.1 — Een eigen run exact terugzetten naar een gekozen moment

Criteria W1–W11 en de besluiten staan in `docs/rondes/ronde-8c.md`. De gebruiker koos alle vier voorstellen: 1a (latere
handelingen vervallen), het optionele veld `teruggezet` in `dsim-runlog/1`, de score met melding maar niet in de
leercurve, en het paneel in `apps/web/src/debrief/Rewind.tsx`.

### Wat er veranderde

- **`packages/scenario/src/rewind.ts`** (nieuw). `prepareRewind` controleert een afgeronde run één keer: hetzelfde
  scenario, dezelfde scenario- en engineversie, afgerond, met een uitkomsthash, en de replay van de hele run geeft die
  hash. Het bewaart een eigen kopie van het runlog. `rewindTo` speelt de run opnieuw vanaf 0:00 met alleen de
  handelingen van vóór stap k, elk als kopie, en zet `teruggezet: { outcome_hash, stap }` in het nieuwe runlog.
  `rewind` doet beide. `stepAt` zet een tijd in seconden om naar de stap (een tijd tussen twee stappen gaat naar de
  stap ervoor). Er worden geen tussentoestanden bewaard: het resultaat is exact door de opbouw zelf.
- **Runlog.** Optioneel veld `teruggezet` (beslispunt 2). Oude runlogs blijven geldig en spelen gelijk (W6, W10).
  `describeAction` is nu geëxporteerd, voor de keuzelijst in de debrief.
- **Sessie** (`apps/web/src/sim/session.ts`). `rewindRun` zet de teruggezette runner klaar voor de IC en onthoudt
  de herkomst. De controle per run wordt bewaard, zodat een tweede terugzet naar hetzelfde runlog alleen de prefix
  kost. `icuStartState` geeft het IC-scherm zijn begintoestand:
  - gepauzeerd, behalve bij 0:00;
  - de tips van vóór en op het moment als al getoond;
  - de urimeter van het lopende klokuur zoals het scherm hem op 1× had.

  `finalize` neemt de herkomst over in de afgeronde run, met het label "teruggezet vanaf mm:ss". De hoogste snelheid
  is die van het origineel als die hoger was. `rewoundNote` geeft de melding bij de score (beslispunt 3).
- **IC** (`Icu.tsx`). Een balk "Teruggezet vanaf mm:ss uit je run van …" met de knop "Wat is terugzetten?". De
  urimeter rekent het klokuur met dezelfde functie (`hourIndex`) als de sessie.
- **Debrief** (`Debrief.tsx`, twee regels plus de import). Het paneel "Terugzetten" (`data-testid="rewind"`): "vlak
  vóór" elke stap met eigen handelingen, of een tijd in m:ss. Bij een weigering verschijnt "Terugzetten kan niet:
  <reden>". Een teruggezette run krijgt bij de score de melding "niet vergelijkbaar met een poging van begin tot eind.
  Deze run telt niet mee in de leercurve."
- **Testhaken** voor de end-to-end: `window.dsim.last()` en `window.dsim.lastDisplayAt(k)`. De tweede speelt het
  origineel opnieuw zonder de terugzetcode, als onafhankelijke vergelijking.
- Geen wijziging in `packages/physio-engine`, de scoring of de inhoud van meldingen. `ENGINE_VERSION` blijft 0.5.0.

### Tests

- `content/test/ronde8c.test.ts` heeft 44 tests: W1–W6 en W11a. Per voorbeeldrun (22) wordt elk moment uit W1
  bit voor bit vergeleken: stap 1, elke stap met een handeling en de stap erna, halverwege en één stap vóór het einde.
  Daarna wordt de run tot het einde verder gespeeld. Verder: drie patiëntnummers in drie runs, elk niveau in drie runs,
  dt 0,5 en dt 2, en de JSON-rondgang. De vergelijking staat in `content/test/bitdiff.ts`. Ze gebruikt `Object.is` per
  waarde en neemt Sets en Maps mee. Uitgezonderd zijn alleen het scenarioobject, `runlog.created` en
  `runlog.teruggezet`.
- `apps/web/src/sim/rewind.test.ts` heeft 13 tests: W7–W9, beslispunt 2 en 3, en T1, T5, T6 en T7 van de tegenlezing.
- `e2e/run.mjs`, sectie "Round 8c.1", heeft 9 controles: een eigen V2-run terugzetten vanuit de debrief. Gecontroleerd
  worden de weigering na het einde, en de pauze (de klok staat na 1,5 s nog op het moment). De getoonde HF, MAP en SpO2
  en het aantal logregels en uitslagen zijn gelijk aan het origineel op dat moment. Verder: geen eindvenster, het label
  en de uitleg, de herkomst en de melding na afronden, een identieke replay, en heen en terug: de teruggezette run
  opnieuw terugzetten naar een eerder moment.
- Vóór de code: `ronde8c.test.ts` faalde bij het laden (`rewind` ontbrak) en `rewind.test.ts` had 9 van 9 rood
  (commit "tests eerst").
- `pnpm check` (na de tegenlezing en de rebase op `main` 6181267): 36 testbestanden, 1105 tests groen; lint, typecheck
  en build groen; end-to-end 251/251.

### Mutatieproeven (W11b)

| Mutatie | Rood |
| --- | --- |
| Handelingen van stap k ook uitvoeren (horen bij het verleden) | W1/W2 K1-goed, patiëntnummers, niveaus, W3 "bij k = j", W5 dt |
| Niveau vast op `aios` in plaats van uit het runlog | W1/W2 "op elk niveau" |
| Patiëntnummer genegeerd | W1/W2 "bij drie vaste patiëntnummers" |
| `labRng` één verschoven | W1/W2 (vier tests), W5 dt, W7 "bit voor bit het origineel" |
| Geen kopie van het runlog en van de handelingen | W6 (twee tests) |
| Tip op het moment zelf niet als getoond (`<` in plaats van `≤`) | W8 tips |
| Urimeter begint het uur op 0, of op het moment zelf | W8 urimeter (beide) |
| Niet gepauzeerd na terugzetten | W7 "gepauzeerd en zonder overdracht" |

| Lusgrens `r.stepIndex < step` wordt `≤` (tegenlezing) | W3 en meer, via de weigering "liep anders dan het origineel" |

Twee eerste mutaties bleven groen en zijn vervangen (de tegenlezer vond hetzelfde, T2):
- `<` naar `≤` bij het kiezen van de prefix is gelijkwaardig, omdat de lus vóór stap k stopt.
- Alleen de kopie per handeling weghalen wordt al opgevangen door de kopie van het hele runlog in `prepareRewind`, en
  omgekeerd. Elke kopie apart is dus niet als mutatie aan te tonen; pas beide samen maken W6 rood. Twee kopieën die
  elkaar afdekken, zijn bewust: de eerste beschermt tegen latere wijzigingen in het runlog van de aanroeper, de tweede
  tegen gedeelde handelingen tussen twee terugzettingen van dezelfde run.

### Eigen controle in de browser (build)

| Proef | Uitkomst |
| --- | --- |
| V7-schadelijk (5400 stappen) terugzetten naar stap 5399, met de controle van de hele run | 1076 ms; de app toont "Bezig met terugzetten…" |
| V2-goed terugzetten naar stap 130 (end-to-end) | 118 ms |
| V4-goed terugzetten naar de stap van het MDO-besluit (610) | MDO open in de runner en het overlegvenster opent; 279 ms |
| V8-goed terugzetten naar stap 55 (stilstand) | stilstand actief, reanimatiebalk zichtbaar; 170 ms |
| V2-goed op co-assistentniveau terugzetten naar 4:10 | geen tip opnieuw; na verder spelen tot 8:10 komt de tip van 8:00 wel |

In alle proeven waren er geen fouten in de console.

**Laatste `pnpm check`** (na de tegenlezing): lint, typecheck, build en e2e (282/282) groen. In de tests faalde één
geval (1553 van 1554 groen): de testlijst vroeg een halve schokenergie van 7,5 J, en die weigert T3 nu terecht. De
testlijst rondt die nu af op een hele joule; daarna is `ronde8c2.test.ts` opnieuw gedraaid: 56 van 56 groen.

### Tegenlezing

De subagent `tegenlezer` las commit be6dff8 blind. Bevindingen en wat ermee gebeurde:

| | Bevinding | Ernst | Verwerkt |
| --- | --- | --- | --- |
| T1 | Een geïmporteerde teruggezette run verloor `teruggezet` en de melding: `replay()` bouwt een schoon runlog | belangrijk | Hersteld: `replay()` neemt `teruggezet` over (geen invloed op beloop of hash); `rewoundNote` leest het veld als de sessie de herkomst niet kent. Test "T1" eerst rood |
| T2 | Twee mutaties uit W11b konden niet rood worden | klein | Klopt; ze waren al vervangen. Lusgrensmutatie toegevoegd aan de tabel, de dubbele kopie uitgelegd |
| T3 | De hashcontrole vooraf laat een runlog door met een andere seed, ander niveau of een verschoven onderzoek | klein | Eerlijk gelabeld in het rondebestand en A452; geen formaatwijziging |
| T4 | Bewaarde of geïmporteerde runs kun je in de app niet terugzetten | klein | De tekst onder "Wel" aangepast: de logica kan het, de app heeft er nog geen weg voor |
| T5 | "uit je run van" bij een voorbeeldrun | klein | Hersteld: "uit de voorbeeldrun …" en "uit de geïmporteerde run …". Test "T5" eerst rood |
| T6 | Een run die op 0:00 eindigde, bood een tijd aan die altijd werd geweigerd | klein | Hersteld: dan zegt het paneel dat er geen moment is; anders staat de laatste toegestane tijd erbij. Test "T6" eerst rood |
| T7 | Geen test voor een MDO dat openstaat; heen en terug alleen in Vitest | klein | Test "T7" toegevoegd (slaagde meteen: het gedrag klopte); heen en terug staat nu ook in de e2e |

De tegenlezer vond geen fout waarbij de toestand na terugzetten niet exact is. W1 toetst patiëntnummers en niveaus op
drie momenten per run, niet op alle; dat laat ik zo vanwege de testduur.

### Wat nog niet klopt

- **De uitkomsthash dekt niet alles.** Bij K1-goed gaf een handeling één stap later dezelfde hash, en een andere seed
  ook. De hash gaat over de trend van de fysiologie, de eindwaarden, het einde en de labwaarden. Monitorruis en het
  tijdstip van een onderzoek vallen erbuiten. De controle vóór terugzetten vangt dus geen klein verschil in die
  delen. Exactheid steunt daarom ook op dezelfde engine- en scenarioversie (A452). Een sterkere vingerafdruk zou het
  runlogformaat raken.
- **De urimeter van het klokuur** volgt het scherm op 1×. Liep het origineel in dat uur op hogere snelheid, dan nam
  het scherm de eerste waarde van het uur een paar stappen later, en kan het getal iets verschillen (A453).
- **Golfvormen** beginnen opnieuw. Ze worden op de wandklok getekend en zijn geen simulatietoestand (A454).
- **De testduur.** `ronde8c.test.ts` duurt ongeveer 85 s. De zwaarste tests (V7, 9–10 s) blijven binnen de
  testtijdslimiet.

### Lessen uit de reviews, punt voor punt

| Les | Hier |
| --- | --- |
| 1 Scherm = boekhouding | Gedaan: de e2e vergelijkt de getoonde HF met het origineel op het moment; de urimeter gebruikt dezelfde `hourIndex` |
| 2 Elke tijdstap | Gedaan: dt 0,5 en dt 2 in W5 |
| 3 Een grens houdt tegen | Gedaan: een moment op of na het einde wordt geweigerd, er komt geen runner (W4) |
| 4 Drempel naar maat | N.v.t.: geen vangafstand of zoekstraal |
| 5 Benoem de toestand | Gedaan: weigering met "Terugzetten kan niet: <reden>", los van het label van een gelukte terugzet |
| 6 Test kan rood | Gedaan: tests eerst rood; mutatietabel hierboven |
| 7 Exacte referenties | Gedaan: `bitDiff` met `Object.is`, geen JSON of hash als bewijs |
| 8 Controle die kan falen | Gedaan: W11a laat de vergelijking falen op één waarde, NaN/null, −0/0, Set, Map en een ontbrekende sleutel |
| 9 Proeven binnen het bereik | N.v.t.: geen registerwaarde gebruikt |
| 10 Scanners | N.v.t.: geen broncodescanner |
| 11 Deler positief | N.v.t.: alleen `t / dt`, met dt uit een gevalideerd runlog |
| 12 Structureel of modelkeuze | `STEP_EPS` (1e-9) is numeriek (een tijd op de grens van een stap), niet merkbaar voor de cursist |
| 13 Geen bron zonder nalezen | N.v.t.: geen bron |
| 14 Getallen uit de uitvoer | Gedaan: alle getallen hierboven komen uit deze sessie |
| 15 Een toestand die eindigt | Gedaan: W8 heen en terug (terugzetten, eindigen, opnieuw terugzetten), geen eindvenster of logregel van na het moment |
| 16 Twee grenzen | Gedaan: net onder, op en boven het einde, stap j en j + 1 rond een handeling |
| 17 Vrijstelling vooraf | Gedaan: geen bestaande test of referentie aangepast; nulmeting r6bA2 ongewijzigd groen |
| 18 Verschillen op onafgeronde waarden | N.v.t.: geen verschillentabel |
| 19 E2E racet niet | Gedaan: na terugzetten staat de IC gepauzeerd en de e2e controleert dat; de run zelf wordt direct op de runner gespeeld |
| 20 Tolerantie vervangt mechanisme niet | Gedaan: geen marges; exacte vergelijking |

## 8c.2 — Eén handeling anders

Criteria H1–H14 en de besluiten staan in `docs/rondes/ronde-8c.md`. De gebruiker koos alle vier voorstellen: 1a (het
toeval per stap vastgehouden in de runner, de engine ongewijzigd), 2a (doorrekenen tot het eind van de eigen run), 3a
(latere handelingen gebeuren toch en worden gemarkeerd) en 4a (de variant is een berekening in de sessie, geen
formaatwijziging).

### Wat er veranderde

- **`packages/scenario/src/whatif.ts`.** `prepareWhatIf` controleert een afgeronde run zoals bij terugzetten:
  scenario, versies, afgerond, en de replay geeft de opgeslagen uitkomsthash. Daarbij speelt het de run één keer opnieuw
  met een spoor. `whatIf` rekent één variant door: weglaten, verplaatsen of een andere dosis. `doseField` noemt het
  dosisgetal van een handeling. De uitkomst bevat:
  - het eigen einde, of "niet doorgerekend";
  - de latere handelingen die anders uitpakten of niet meer zijn uitgevoerd, met beide teksten en zo nodig beide ritmes;
  - de kansuitkomsten die anders vielen;
  - het eerste moment waarop het ritme verschilt;
  - nieuwe "gevolg onbekend"-meldingen.
- **De runner** (`runner.ts`) krijgt twee opties, die in een gewone run uit staan.
  - `trace` legt per stap de toevalsstand van patiënt en monitor vast, en het ritme. Per handeling legt het vast:
    uitslag- en opdrachtnummer, labtrekking, wat ze in de log en de engine gaf, en het ritme op dat moment.
  - `follow` laat een variant per stap de toevalsstand van het origineel overnemen. Uitslagen, onderzoeken en opdrachten
    krijgen het nummer dat dezelfde handeling in het origineel had, en een aanvraag dezelfde labtrekking.
  - Handelingen zijn bekend aan hun plek in het runlog van het origineel (`act(a, origin)`).
- **`rewind.ts`**: de controles van vóór de replay staan nu in `checkRunlog`. `prepareRewind` gebruikt die ongewijzigd;
  `prepareWhatIf` ook, met de replay met spoor als hashcontrole. Daardoor kost de eerste variant één replay minder.
- **Sessie** (`session.ts`): `whatIfChoices`, `whatIfRun`, `currentWhatIf`, `whatIfSummary`, `describeChange`, label en
  uitleg. Een variant krijgt geen score en geen debrief, wordt niet bewaard en vervangt de vorige variant van dezelfde
  run. Een weigering laat de vorige staan.
- **Debrief**: paneel "Wat als" (`apps/web/src/debrief/WhatIf.tsx`, `data-testid="whatif"`), met één regel in
  `Debrief.tsx`. Je kiest een eigen handeling en daarna weglaten, een andere tijd of een andere dosis. Je ziet de afloop
  en HF, MAP, SpO2 en lactaat van run en variant, plus de lijsten hierboven.
- Geen klinisch getal, geen nieuwe engineversie (0.6.0), geen formaatwijziging. Aannames A455–A462, vragen V352–V354.

### Tests

| Bestand | Wat | Uitkomst in deze sessie |
| --- | --- | --- |
| `content/test/ronde8c2.test.ts` | H1–H9, H12, H13: 370 varianten van de 22 voorbeeldruns (weglaten, 60 s eerder, 60 s later binnen de run, halve dosis), H13 bij dt 0,5 en 2 | groen. Op de basis faalde het bestand bij het laden (`prepareWhatIf` ontbrak) |
| `apps/web/src/sim/whatif.test.ts` | H9–H11, T1, T5 in de sessie | 11 van 11 groen; op de basis rood |
| `e2e/run.mjs`, "ronde 8c.2" | H8–H11 en T5 op de build (6 controles) | groen, 282 van 282 |

**H3 in getallen.** Met het toeval per stap vastgehouden hebben 21 van de 370 varianten een andere kansuitkomst dan de
run (de proef zonder vasthouden gaf 37 van de 371). De vijf varianten die alleen door de verschoven stroom anders
uitkwamen, komen nu uit als de run. Het verschil van één variant met de proef: "60 s later" mag niet voorbij het einde
van de run, en één handeling lag te dicht bij het einde.

**Afwijkingen van de tekst van de criteria.**
- H7b gebruikt geen weggelaten MDO-verzoek: geen voorbeeldrun vraagt een MDO aan. De test laat pacing weg in K6-goed;
  het latere MDO-besluit valt dan zonder overleg.
- H6 kreeg naast vier voorbeeldvarianten een eigen geval: V8-schadelijk met een alarmpauze op 15:00. Bij de
  voorbeeldvarianten met een vroeger einde lag er geen eigen handeling meer na dat einde.
- H7 kreeg een vierde geval (d): een latere schok op hetzelfde ritme met een andere uitkomst. Zonder (d) bleef de
  mutatie M6 groen.

### Mutatieproeven (H14)

Elke mutatie is één regel. Gedraaid met de tests van 8c.2 en daarna teruggezet.

| | Mutatie | Rood |
| --- | --- | --- |
| M1 | Toeval niet vasthouden (de stand van het origineel niet overnemen) | H1–H4 V2-schadelijk, H3 "de vijf varianten" |
| M2 | Uitslagnummers weer uit de teller | 15 tests: H1–H4 (tien runs), H3 aantal, H7 "geen valse meldingen", H13 (drie) |
| M3 | Opdrachtnummers uit de teller | H5 "de intrekking treft nog steeds de vochtbolus" |
| M4 | Verplaatste handeling vóór de andere in haar stap | 13 tests: H1–H4 en H13 (H2 "precies één verschil") |
| M5 | `<` wordt `≤` bij de eindstap | het hele bestand (de opbouw van H5 weigert: de replay wijkt af) |
| M6 | Alleen de log vergelijken, niet de enginemeldingen | H7d (eerst groen; H7d toegevoegd) |
| M7 | Handelingen niet kopiëren voor de variant | H9 (eerst groen; H9 verandert nu ook een handeling in de variant) |
| M8 | Ritme niet als context | H7c, H7 "de gewijzigde handeling zelf" |
| M9 | Labtrekking niet uit het origineel | H1–H4 (vijf tests) |
| M10 | `fromStep` altijd de oude stap (tegenlezing) | T4 |
| M11 | `rhythmFrom` zeven stappen verschoven (tegenlezing) | T4 |
| M12 | Lijst van kansuitkomsten leeg (tegenlezing) | T2 |

### Eigen controle in de browser (build)

| Proef | Uitkomst |
| --- | --- |
| V7-schadelijk (5400 stappen), eerste variant: controle, replay met spoor en variant | 2433 ms vóór de verbetering, 1332 ms erna; "Bezig met doorrekenen…" in beeld |
| Dezelfde run, tweede variant | 779 ms |
| V8-schadelijk, compressies weggelaten (e2e) | overleden op 10:40 in plaats van 30:41; 69 ms |
| V8-schadelijk, adrenaline 0,005 in plaats van de schadelijke dosis (e2e) | vervangt de eerste variant; status uit dezelfde runner |

### Tegenlezing

De subagent `tegenlezer` las commit fe325c7 blind, in een eigen werkmap. Elke bevinding is nagespeeld en hersteld. Bij
elke bevinding kwam eerst een test die op de oude code faalde.

| | Bevinding | Ernst | Verwerkt |
| --- | --- | --- | --- |
| T1 | Een run die je zelf beëindigde ("Naar debrief"), gaf altijd "een andere afloop", ook als er niets verschilde | blokkerend | Hersteld: is de run beëindigd en loopt de variant op dat moment nog, dan is dat dezelfde afloop. Test "T1" (whatif.test.ts) eerst rood |
| T2 | Een andere schokenergie gaf een valse "kansuitkomst anders": de vergelijking gebruikte de meldtekst, en daarin staat de energie | belangrijk | Hersteld: vergeleken wordt het soort uitkomst (de code). Getoond blijft de tekst. Test "T2" eerst rood. Hij toetst ook een echte andere uitkomst; mutatie M12 (lege lijst) wordt nu rood |
| T3 | Elke schokenergie werd doorgerekend, ook 50 000 J of 0,5 J, zonder "gevolg onbekend" | belangrijk | Hersteld: alleen een hele joule, tot de hoogste energie die de defibrillator in de IC hier aanbiedt. De lijst (`shockEnergies`) komt uit één bron, die het IC-scherm nu ook gebruikt. Test "T3" eerst rood |
| T4 | Het begin van de lijst bij eerder verplaatsen (`fromStep`) en `rhythmFrom` waren niet getoetst | belangrijk | Test "T4" toegevoegd. Hij slaagde op de code, want het gedrag klopte. De mutaties M10 (`fromStep` altijd de oude stap) en M11 (`rhythmFrom` verschoven) maken hem rood |
| T5 | Na een weigering bleef de vorige uitkomst staan, onder de nieuwe keuze | klein | Hersteld: een weigering wist de uitkomst. Test "T5" eerst rood, ook in de e2e |
| T6 | Een verplaatste handeling na het einde van de variant verdween zonder melding | klein | Hersteld: ze staat in de lijst als "niet uitgevoerd". Test "T6" eerst rood |
| T7 | Ging de run zelf buiten het model, dan zei het paneel dat niet | klein | Hersteld: `runOutOfModel` in de uitkomst, met een regel in het paneel. Test "T7" eerst rood |

### Wat nog niet klopt

- **Binnen één stap** kan een trekking verschuiven. Trekt de variant in een stap één keer meer of minder dan de run,
  dan krijgt een latere trekking in dié stap een ander getal (A456). De 21 varianten met een andere kansuitkomst zijn
  niet uit elkaar gehouden: welke komen door de wijziging zelf, en welke hierdoor?
- ~~**Enginemeldingen per stap.**~~ Hersteld na review R8c (B3, A463).
- **Een plotselinge stilstand** heet niet "kans", maar "ritme of circulatie anders vanaf" (A460).
- **Opdrachten.** Wat een opdracht later doet (de start door de verpleegkundige), vergelijkt de app niet per handeling.
  Een andere starttijd zie je wel aan de opdrachtregel ("start om").
- **Bewaarde of geïmporteerde runs** hebben in de app nog geen weg naar de debrief (net als bij 8c.1, T4). Wat als
  werkt daar dus alleen voor runs die in de debrief staan.
- **Testduur.** `ronde8c2.test.ts` duurt ongeveer 4 minuten (370 varianten, H12 en H13); de hele `pnpm test` ongeveer
  7 minuten.

### Lessen uit de reviews, punt voor punt

| Les | Hier |
| --- | --- |
| 1 Scherm = boekhouding | Gedaan: `whatIfSummary` leest de getallen uit dezelfde runners; de e2e vergelijkt ze met `window.dsim` |
| 2 Elke tijdstap | Gedaan: H13 bij dt 0,5 en 2 |
| 3 Een grens houdt tegen | Gedaan: een moment buiten de run of een ongeldige dosis wordt geweigerd. Er komt dan geen variant (H6, H8) |
| 4 Drempel naar maat | N.v.t. |
| 5 Benoem de toestand | Gedaan: "niet verder doorgerekend dan je run", "in het model dezelfde afloop", nooit "veilig". Een weigering heet "Doorrekenen kan niet" en laat geen nieuwe uitkomst zien (H11) |
| 6 Test kan rood | Gedaan: tests eerst rood; mutatietabel. M6 en M7 bleven eerst groen; daarom zijn er tests bij gekomen |
| 7 Exacte referenties | Gedaan: `bitDiff` met `Object.is`; H12 tegen de nulmeting r6bA3 (exacte vingerafdruk) |
| 8 Controle die kan falen | Gedaan: de vergelijkingshulp uit 8c.1 (W11a); de mutaties maken haar rood |
| 9 Proeven binnen het bereik | Gedaan: H8 gebruikt de modelgrens `doseWarn` uit het register, net onder, op en net boven |
| 10 Scanners | N.v.t. |
| 11 Deler positief | N.v.t.: alleen `t / dt` uit een gecontroleerd runlog |
| 12 Structureel of modelkeuze | N.v.t.: geen nieuwe grens die de cursist merkt |
| 13 Geen bron zonder nalezen | N.v.t.: geen bron |
| 14 Getallen uit de uitvoer | Gedaan: alle getallen hierboven komen uit deze sessie |
| 15 Een toestand die eindigt | Gedaan: een tweede variant vervangt de eerste; een weigering laat de eerste staan en toont geen nieuwe uitkomst (H9, e2e) |
| 16 Twee grenzen | Gedaan: 0:00, één stap vóór het einde, het einde, ervoor en ertussen; dosis onder, op en boven de modelgrens |
| 17 Vrijstelling vooraf | Gedaan: geen bestaande test of referentie aangepast. H12 vergelijkt 66 runs met de nulmeting r6bA3 |
| 18 Verschillen op onafgeronde waarden | N.v.t.: de app rondt pas bij het tonen af |
| 19 E2E racet niet | Gedaan: de debrief loopt niet; de run zelf wordt direct op de runner gespeeld |
| 20 Tolerantie vervangt mechanisme niet | Gedaan: "zelfde afloop" vergelijkt eindreden en stap exact |
| 21–24, 26, 29 (OK-meetkunde) | N.v.t.: geen meetkunde of beweging |
| 22 Melding en handeling | Gedaan: het paneel toont de wijziging (`whatif-change`) uit dezelfde verandering als de berekening |
| 25 Melding zichtbaar | Gedaan: de e2e toetst label, uitleg, weigering en uitkomst op het scherm |
| 27 Andere uitkomst, andere versie | Gedaan: een gewone run verandert niet (H12), dus de engine houdt 0.6.0 |
| 28 Getal in een melding | Gedaan: de status en waarden komen uit `whatIfSummary` |
| 30 Geen drempel op de machine | Gedaan: de e2e toetst geen tijd of beeldaantal; de duur staat alleen in de uitvoer |

## Review R8c verwerkt (issue #35)

Branch `ronde-8c-herstel-r8c`, vanaf `main` (8c.1 en 8c.2 waren al samengevoegd). Twee commits: de scenariokant
(B3, B4, B6, B7, B8) en de app-kant (B1, B2, B5, B6, B7). Elke bevinding is eerst nagespeeld met de invoer van de
reviewer; alle acht klopten.

| | Bevinding | Herstel | Toets (eerst rood op `main`) |
| --- | --- | --- | --- |
| B1 | Teruggezette poging erfde de beoordeling van de ouder (zelfde hash, één sleutel) | Elke poging een eigen kenmerk; sleutel en label per poging; voorbeeldruns houden hun sleutel (A465) | `r8c-review.test.ts` (app) 3 tests; e2e "review R8c (B1)" |
| B2 | Inlezen verving versie en hash door een herberekening; terugzetten slaagde daarna | Het bestand blijft bij de run met de replaycontrole; terugzetten en wat als gaan uit van het bestand (A466) | 3 gewijzigde bestanden en een ongewijzigd bestand |
| B3 | Koelen in dezelfde stap kreeg schokmelding en ROSC | Meldingen per handeling uit haar eigen engineacties; meldingen van de stap één keer bij het tijdstip (A463) | Beide volgordes van schok en koelen |
| B4 | Ritmeverschil na de laatste stap verdween | De eindtoestand telt mee | dt 1 (verschil op 1:41), 0,5 en 2 |
| B5 | Na onleesbare invoer bleef de vorige uitkomst | Onleesbare invoer ruimt op zoals een weigering | e2e: 1:99, lege en niet-numerieke dosis |
| B6 | Niet-uitgevoerde verplaatste handeling op de oude tijd | Geplande tijd en het einde van de variant in de regel | Unit en e2e: 20:00 en 10:40 |
| B7 | Tussenwaarden en waarden onder de laagste stand werden doorgerekend | Alleen de aangeboden standen; in het paneel een keuzelijst (A464) | Volwassene (twee patiëntnummers) en zuigeling (K1) |
| B8 | Twee gelijke kansuitkomsten op één tijdstip telden als één | Uitkomsten één op één gepaard (`diffEvents`) | 2→1, 1→2, 2→2 en de proef van de reviewer |

Gevolgen voor bestaande tests: varianten met een "halve" schokenergie bestaan niet meer (B7); `variantsOf` neemt nu
de laagste andere aangeboden stand, en T2 toetst de vergelijking op code rechtstreeks. Over alle varianten van de 22
voorbeeldruns: **20 van 370** met een andere kansuitkomst (was 21). Een gewone run verandert niet: H12 gelijk aan de
nulmeting r6bA3, `ENGINE_VERSION` blijft 0.6.0. Geen nulmeting of referentie opnieuw gemaakt.

Niet verwerkt: de overdraagbaarheid tussen Node 22 en Node 24 (andere hash bij replay; uit "Testdekking en grenzen" van
de review, geen B-nummer). Dat staat als open punt in de werkstand.

Noot: de aannames A455–A462 uit 8c.2 worden in verslag en vragen genoemd, maar staan niet in `docs/assumptions.md`.

### Tegenlezing van het herstel

| | Bevinding | Ernst | Verwerkt |
| --- | --- | --- | --- |
| T1 | Na B1 vond de reviewmodus een beoordeling van een eigen run niet meer terug als je daarna het geëxporteerde runlog inlas (andere sleutel); ook oude beoordelingen onder de hashsleutel raakten zoek | belangrijk | Hersteld: per uitkomsthash een lijst van beoordelingen; heeft een poging nog niets, dan biedt de reviewmodus een eerdere beoordeling bij dezelfde uitkomst aan ("Overnemen"), ook onder de oude sleutel. Niet stil overgenomen (B1). Twee tests eerst rood (A467) |
| T2 | Wat de gewijzigde handeling zelf in de variant gaf, stond nergens (compressies naar 0:20, vóór de stilstand: "gestart bij een patiënt met circulatie") | belangrijk | Hersteld: `changeResult` en de regel "Je gewijzigde handeling gaf in de variant: …". Test eerst rood; e2e |
| T3 | De JSON-export van de beoordeling noemt de replaycontrole niet | klein | Open: een nieuw veld in `dsim-review/1` is een formaatwijziging; voorgelegd aan de gebruiker. Scherm en leesbaar verslag noemen de controle wel |

Mutatieproeven van de tegenlezer: B3 (2 tests rood), B4 (3), B6 (1), B7 (3), B8 (2). Voor B1 en B5 geen mutatie.

# 8c.3 — Beide beloops naast elkaar

Branch `ronde-8c-3-naast-elkaar`, gestapeld op `ronde-8c-herstel-r8c` (PR #39). Besluiten 1a (grafieken in het paneel
"Wat als"), 2a (tabel en grafiek allebei modelwaarden uit de trend), 3a (CI, tegenlezer en speelmoment).

## Wat er veranderde

- Onder de uitkomst van een variant staat per reeks van de debrief (MAP, HF, CVD, SaO2, CI, lactaat, en PAP of PaCO2
  als de casus die heeft) een grafiek: je run doorgetrokken, de variant gestippeld, over 0:00 tot het einde van je run.
- Alles komt uit één zuivere functie, `whatIfSeries` (`apps/web/src/sim/whatifChart.ts`), die het paneel en
  `window.dsim.whatIfTrend()` allebei lezen. De punten zijn de trendpunten van `res.original` en `res.runner`.
- Per reeks in woorden één van drie: "De lijnen vallen samen: in het model geen verschil in deze waarde", "Verschil te
  klein om te zien (grootste verschil …)" of "Anders vanaf mm:ss, grootste verschil … op mm:ss". Eindigt de variant
  eerder, dan staat er "(tot mm:ss, waar de variant eindigt)" bij.
- Markeringen: de wijziging (oud en nieuw moment), de start van een opdracht in run en variant (uit de log), "Opdracht
  in de variant niet gegeven" of "niet gestart", de kansuitkomsten en het eerste ritmeverschil (de woorden van de lijst
  van 8c.2), en het einde van de variant. Banden: "gelijk aan je run tot mm:ss" (grijs), circulatiestilstand in je run
  (rood) en in de variant (oranje). `LineChart` kreeg daarvoor één optionele prop: een eigen kleur per band.
- Onder elke grafiek een uitklapbare tabel met tijd, je run en variant, uit dezelfde punten.
- De tabel van 8c.2 toont nu modelwaarden (het laatste trendpunt): HF, MAP, SaO2 (was SpO2 van de monitor) en lactaat.
  Bij circulatiestilstand staat dat bij de afloop. Precies die test (H10 in `whatif.test.ts`) en de twee e2e-regels
  die de tabel lezen, zijn aangepast, zoals N14 vooraf noemde.

## Criteria

| | Test | Uitkomst |
| --- | --- | --- |
| N1 | `ronde8c3.test.ts`, 22 voorbeeldruns, 370 varianten | de lijn van de run is bit voor bit de trend van de debrief; beide lijnen zijn de trendpunten |
| N2 | `ronde8c3.test.ts` (V7-goed, handeling 5 weg: einde 25:11, buiten het raster; dt 1, 0,5, 2) en `whatifChart.test.ts` | gekoppeld op tijd |
| N3 | `ronde8c3.test.ts` | over 370 varianten nooit een verschil vóór de wijziging |
| N4 | `whatifChart.test.ts` (V3-goed, vasopressine 7:00 weg en 60 s later) | oud en nieuw moment, start in run en variant, "niet gegeven" |
| N5 | `whatifChart.test.ts` (grens 0 en 1 decimaal, net onder, op en boven; een verschil over een afrondingsgrens) en telling | 370 varianten: **gelijk 166, anders 204**; per reeks gelijk 1365, te klein 276, anders 1319 |
| N6 | `whatifChart.test.ts` (V8-schadelijk zonder compressies: variant overleden 10:40) | lijn stopt op 10:40, run loopt door tot 30:41 |
| N7 | `whatifChart.test.ts` | banden uit de trend, apart per kant |
| N8 | `whatifChart.test.ts` (V8-goed, schok 1:12 weg) | elke kansuitkomst en het ritmeverschil als markering |
| N9 | e2e | titel, legenda in woorden, placeholdermarkering, geen "veilig" |
| N10 | `whatif.test.ts` H10, e2e | tabel = laatste trendpunt |
| N11 | `whatifChart.test.ts`, e2e | elk punt van beide lijnen in de tabel |
| N12 | `whatif.test.ts`, e2e | A dan B toont B; na een weigering geen grafieken, `whatIfTrend()` geeft `null` |
| N13 | e2e | aantal grafieken en de woorden gelijk aan `window.dsim.whatIfTrend()` |
| N14 | alle tests | alleen de vooraf genoemde tabeltest gewijzigd; `whatIf`, runlog en engine onveranderd |

De telling bij N5 wijkt af van de proef in de criteria (159 gelijk, 18 te klein). Gelijk: de varianten "andere
schokenergie" gebruiken sinds review R8c B7 een aangeboden stand, en die geeft in het model dezelfde uitkomst. Te klein:
na tegenlezing T1 geldt "te klein om te zien" alleen als nergens een ander getal op het scherm staat; per variant heeft
nu elke variant met een verschil minstens één reeks die zichtbaar anders is.

## Mutatieproeven (N15)

| Mutatie | Rood |
| --- | --- |
| M1 koppelen op volgnummer | eerst **niet** rood; daarna een gerichte N2-test in `whatifChart.test.ts` toegevoegd, die nu rood wordt |
| M2 vergelijken op afgeronde waarden | N5 |
| M3 grens `<` wordt `≤` | N5 (vóór T1; de grens is nu "geen ander getal op het scherm", getoetst met net onder, op en boven en 4,4 tegen 4,6) |
| M4 laatste waarde van de variant doortrekken | N6 |
| M5 stilstand uit de monitor | n.v.t.: `whatIfSeries` kent alleen de trend |
| M6 grafieken laten staan na een weigering | niet als mutatie gedraaid; de e2e (N12) leest `whatIfTrend()` na een weigering |
| M7 tabel uit `display` | H10 (2 tests) |

## Tegenlezing

| | Bevinding | Ernst | Verwerkt |
| --- | --- | --- | --- |
| T1 | "Te klein om te zien" terwijl de tabel twee getallen toonde (157 van 370 varianten; V1-goed CVD 4 tegen 5) | belangrijk | Hersteld: "te klein" alleen als geen getoond getal verschilt. Tests eerst rood (4,4 tegen 4,6; de V1-goed-proef) |
| T2 | "Daarna loopt alleen je run door" ook als de run op hetzelfde moment eindigde (281 van 308); de N6-test stopte vóór de bewering | belangrijk | Hersteld: "De variant eindigt ook om …" bij hetzelfde einde; de N6-test gebruikt een variant die echt niet verder is doorgerekend. Tests eerst rood |
| T3 | Bij stilstand stond de waarde in de tabel naast het label, niet in plaats ervan (V1-schadelijk: SaO2 96 bij een overleden patiënt) | klein | Hersteld: HF, MAP en SaO2 tonen "– (stilstand)"; lactaat blijft. Test eerst rood; e2e aangepast |
| — | `lastChart` bleef na het verlaten van de debrief staan (niet nagespeeld door de tegenlezer) | — | Hersteld: wordt leeggemaakt als het paneel verdwijnt |

Mutaties door de tegenlezer: N5 (`<` → `≤`), N2 (volgnummer) en N10 (`display`) werden rood.

## Eigen controle

- Schermafdruk van V8-schadelijk zonder compressies: titel, legenda, einde en stilstand in woorden; MAP "Anders vanaf
  1:10, grootste verschil 32 mmHg op 2:30"; lactaat "grootste verschil 0,3 mmol/L op 10:40".
- Op telefoonbreedte (390 px) scrolt de pagina niet horizontaal. De laatste waarde rechts van een grafiek valt daar
  deels buiten beeld (bestaand gedrag van `LineChart`).
- Duur in de browser niet apart gemeten; de e2e rekent en tekent binnen de bestaande wachttijd van 15 s.

## Lessen uit de reviews, punt voor punt

| Les | Hier |
| --- | --- |
| 1, 28 Scherm = boekhouding | Gedaan: één functie voor scherm en `window.dsim`; tabel = laatste trendpunt |
| 2 Elke tijdstap | Gedaan: N2 bij dt 1, 0,5 en 2 |
| 5 Benoem de toestand | Gedaan: drie toestanden, nooit "veilig"; een eerder einde staat erbij |
| 6, 8, 26 Test kan rood | Gedaan: tests eerst rood (module ontbrak); mutatietabel; M1 leidde tot een extra test |
| 7, 18 Exact, onafgerond | Gedaan: `bitDiff` en `Object.is` op de onafgeronde waarden |
| 14 Getallen uit de uitvoer | Gedaan: 166, 18, 186 uit deze sessie |
| 15 Toestand die eindigt | Gedaan: N12 |
| 16 Twee grenzen | Gedaan: net onder, op en boven bij 0 en 1 decimaal |
| 17 Vrijstelling vooraf | Gedaan: alleen de tabeltest, zoals N14 noemde |
| 19, 30 E2E | Gedaan: geen drempel op duur of beeldaantal |
| 22 Melding en handeling | Gedaan: markeringen met de woorden van de lijst van 8c.2 |
| 27 Andere uitkomst, andere versie | N.v.t.: `whatIf` en de engine veranderen niet |
| 32, 33 (R8c) | Gedaan: de lijnen koppelen op tijd; niets wordt opnieuw berekend |
| Overige (OK-meetkunde, scanners, bronnen) | N.v.t. |

## Wat nog niet klopt

- Tijdens circulatiestilstand tonen de lijnen modelwaarden (SaO2 rond 94 % zonder circulatie), zoals de tijdlijn van de
  debrief. De band en de tabel zeggen dat er een stilstand is; of de lijn leeg moet blijven, is een vraag (V355).
- De markeringen staan in alle grafieken; bij veel kansuitkomsten wordt het druk.


# Review R8c.3 verwerkt (issue #48)

Branch `ronde-8c-herstel-r8c3`, vanaf `main` (8c.3 zat al in `main` via #45). Alle zeven bevindingen nagespeeld met de
invoer van de reviewer (`scripts/dev/review-r8c3.ts`); alle zeven klopten. B1 was blokkerend.

| | Bevinding | Herstel | Toets (eerst rood op `main`) |
| --- | --- | --- | --- |
| B1 | Variant die bij de tijdsgrens nog liep, had geen laatste trendpunt: eindtabel toonde 0:40 (circulatie) op 0:45 (stilstand) | `ScenarioRunner.closeTrend()`: een variant die bij het einde van de run nog loopt, krijgt daar een trendpunt, zoals een geëindigde run. Eindtabel, grafiek en tabel lezen dat punt | Proef van de reviewer: `45, 45, true, true`; drie cellen "– (stilstand)" aan beide kanten; geen lege variantcel op 0:45 |
| B2 | Korte stilstand tussen twee trendpunten: "in je run geen" | Periodes uit de toestand per stap (`arrestAt`), niet uit de trendpunten; een band is minstens 3 px breed (A570) | Proef van de reviewer (patiënt 1, schok op 0:41): run 0:40–0:41, variant 0:40–1:00, ook in de tekst |
| B3 | Lijnen liepen al vanaf 1:00 uiteen bij een wijziging op 1:09; cursor op 1:07 gaf de waarden van 1:10 | Beide lijnen krijgen het punt van de patiënt op het moment van de wijziging (`atChange`, in beide gelijk). De cursor van Wat als geeft de laatste meting op of vóór de cursor, met haar tijd ("gemeten 1:00") | Punt op 1:09 gelijk in beide en gelijk aan een onafhankelijke replay tot 1:09; eerste verschil 1:10; `pointAtOrBefore` |
| B4 | Cursor gaf waarden na het einde van een lijn; as liep tot minstens 1:00 | Na het laatste punt van een lijn: "geen waarde: lijn geëindigd om …". De as eindigt bij het einde van de run (geen minimum van 60 s meer) | e2e: as tot 30:41; vlak vóór 10:40 een waarde, erna geen |
| B5 | Marker "Variant: compressies gestart (20:00)" terwijl de variant op 10:40 overleed | De marker leest of de handeling in de variant werd uitgevoerd: "gepland op 20:00, niet uitgevoerd: de variant eindigde al om 10:40" | Deze proef en een verplaatsing naar 1:10 die wel wordt uitgevoerd |
| B6 | Browsertest bleef groen zonder getekende variantlijnen | De e2e leest de getekende paden uit de SVG en vergelijkt ze met de punten onder de schaal van de grafiek; ook het eerste getekende verschilpunt | Mutatie `points: []`: B6 rood ("0/65 variantpunten getekend"), daarna hersteld en groen |
| B7 | 69,5 s heette 1:09 in de tekst en 01:10 op de as | Eén tijdnotatie `tijd()` (uit `@dsim/scenario`) voor tekst, markers, as, tabel en cursor; een halve seconde als ",5" (1:09,5) | Markering, eindtekst, kop en grijze band bij dt 0,5 |

Gevolgen voor bestaande tests: N1 ("de punten zijn de trendpunten") toetst nu de trendpunten plus, waar de trend er
geen heeft, het punt op het moment van de wijziging, dat in beide lijnen gelijk is. Over 370 varianten: gelijk 166,
anders 204 (onveranderd); per reeks gelijk 1365, te klein 272, anders 1323 (was 276 en 1319): vier reeksen verschillen
nu op het eindpunt van een variant die bij het einde van de run nog liep (B1). Een gewone run verandert niet:
`closeTrend` en `trendPoint` worden alleen door wat als gebruikt; `ENGINE_VERSION` blijft 0.6.0. Geen nulmeting of
referentie opnieuw gemaakt.

`LineChart` kreeg een optie `cursor="measured"` (alleen Wat als gebruikt die) en `data-series`/`data-scale` voor de
browsertest. De minimale bandbreedte van 3 px geldt in elke grafiek met banden.

Niet verwerkt: de didactische keuze rond modelwaarden tijdens stilstand (V355–V356) wacht nog op een speelmoment.

### Tegenlezing van het herstel R8c.3

Mutatieproeven van de tegenlezer: B1, B2 (3 tests rood), B3 en B5 gevangen; de as van B4 niet (T3).

| | Bevinding | Ernst | Verwerkt |
| --- | --- | --- | --- |
| T1 | Kop "dezelfde afloop" terwijl de variant op 1:00 in stilstand eindigt en de run niet (bestond al; sinds B1 spreekt de tabel eronder het tegen) | belangrijk | Hersteld: zelfde eindmoment en reden maar een andere toestand heet "andere afloop", met circulatie of stilstand per kant. Test eerst rood |
| T2 | Band en tekst "0:40–0:42", markering "ritme anders vanaf 0:43" | klein | Hersteld: `rhythmFrom` krijgt de tijd van de stap waarin het verschil ontstond (A570). Dat past bij R8c B4 ("uiterlijk op het eindtijdstip"): de V8-proef van toen geeft nu 1:40 in plaats van 1:41. Test eerst rood bij dt 0,5, 1 en 2 |
| T3 | De astoets van B4 slaagde ook op de oude code | klein | Hersteld: e2e met een korte run (0:45): as tot 0:45 |
| T4 | De e2e voor "niet uiteen vóór de wijziging" had een wijziging op een trendmoment | klein | Dezelfde korte e2e: wijziging op 0:05, getekend punt op 0:05, lijnen tot daar gelijk |
| T5 | Cursorkop rondde af naar beneden ("cursor 1:09", "gemeten 1:09,5"); invoer nam 1:09,5 niet aan | klein | Hersteld: in Wat als geen cursorkop meer (elke regel heeft haar meettijd); de tijdinvoer leest 1:09,5 |

Los van dit herstel: `content/test/r6bA4.test.ts` (S2, S3) en `content/test/prioriteit.test.ts` falen ook op schone
`main` (0838203): het register heeft 824 waarden met een bereik, de analyse 807. Dat hoort bij het werk aan R6b-A.4.

# Meting: exact naspelen per omgeving (open punt uit review R8c)

Branch `ronde-8c-meting-replay-node`, alleen scripts en docs. Volledig verslag: `docs/meting-replay-omgevingen.md`.

- **Oorzaak bij Node 24.** Eerste verschil na stap 5 van V1 (zonder handelingen): één bit in `p50`, uit
  `Math.pow(10, 0.03246327070923882)` in `p50Effective` (Bohr-effect). Node 24 rondt juist af, Node 22 niet. Over de
  hele replay verschilt alleen `Math.pow` (3747 van 55 372 verschillende aanroepen, elk 1 ulp).
  Al vanaf de begintoestand geeft `pow` andere bits (Hill-exponenten 2,7 en 1,7 in een Newton-iteratie). Die komen
  niet in de toestand: de iteratie komt op dezelfde double uit. Het eerste verschil in de toestand komt na stap 5.
- **Chromium 158** (de end-to-endtests) wijkt al bij de begintoestand af, door `Math.exp`. Ook `log`, `log10`, `cos`
  en `tanh` verschillen daar; alleen `sqrt` is overal gelijk.
- **Reikwijdte.** 33 runs (22 voorbeeldruns, 11 casussen zonder handelingen): in elke omgeving een andere hash, maar
  overal dezelfde eindreden en eindstap. De waarden verschillen relatief hooguit 1,5·10⁻¹².
- **Belofte.** Exact naspelen geldt binnen dezelfde omgeving. Een runlog uit een andere browser of van na een update
  wordt bij terugzetten, wat als en inlezen geweigerd, met een melding die de oorzaak niet noemt (A571, V357).
- **Voorstel** (niet gebouwd): eigen deterministische `dmath` in de engine (A), eventueel met de omgeving in het runlog
  (C). De criteria E1–E8 staan in het meetverslag.
- Firefox en Safari zijn niet gemeten; `node scripts/dev/replay-gepaard/build.mjs` maakt een pagina om dat zelf te doen.
- A455–A462 uit 8c.2 staan weer in `docs/assumptions.md`: ze vielen bij een merge weg (commit `fe325c7`).
