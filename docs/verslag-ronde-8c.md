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
