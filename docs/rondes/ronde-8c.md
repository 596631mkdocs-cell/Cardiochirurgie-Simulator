# Ronde 8c — Vrij oefenen in de IC: wat als (IC-spoor)

Deze ronde bestaat uit drie subdoelen (`docs/tijdpad-R2.md`, stap 4). Dit bestand bevat **8c.1** (gebouwd op
`ronde-8c-1-terugzetten`) en de criteria van **8c.2** (onderaan, branch `ronde-8c-2-wat-als`). 8c.3 (beide beloops
naast elkaar) volgt.

**Besluiten van de gebruiker (30 november 2026):** akkoord met alle vier voorstellen. 1a: latere handelingen vervallen,
je speelt zelf verder. 2: het optionele veld `teruggezet` in `dsim-runlog/1`. 3: de score met een melding, niet in de
leercurve. 4: het paneel in `apps/web/src/debrief/Rewind.tsx`.

## Samenvatting 8c.1 (voor de gebruiker)

1. Wat er komt: in de debrief kies je een moment uit je eigen run. De IC gaat terug naar precies dat moment en jij
   speelt vanaf daar verder.
2. "Precies" betekent bit voor bit dezelfde patiënt, monitor, uitslagen, opdrachten, oproepen, alarmen en toevalsstand.
   Dat is bewezen met een vergelijking van de volledige toestand, niet met een hash.
3. Doe je daarna hetzelfde op dezelfde seconden, dan loopt de run tot het eind exact zoals eerst. Dat geldt bij elke
   casus en elk patiëntnummer.
4. Voor jou verandert: in de debrief komt een paneel "Terugzetten". De IC opent gepauzeerd op het gekozen moment, met een
   label "teruggezet vanaf mm:ss".
5. De simulator rekent of verandert niets anders: geen nieuwe engineversie en geen klinisch getal.
6. Proef op `main`: 22 voorbeeldruns, 269 momenten, 0 afwijkingen. Het mechanisme werkt dus al; wat ontbreekt is de
   bediening, de grenzen en de bewijzen.
7. Beslissing 1: wat er na het moment gebeurt met je latere handelingen (ze vervallen, of het origineel speelt door
   tot jij ingrijpt).
8. Beslissing 2: of het runlog vastlegt dat een run is teruggezet. Dat is een formaatwijziging.
9. Beslissing 3: of een teruggezette run als poging telt, in de score nu en in de leercurve van ronde 14.

## Wat 8c.1 wel en niet is

Wel:
- terugzetten van een afgeronde run naar een gekozen moment, vanuit de debrief;
- daarna zelf verder spelen in de IC. Het resultaat is een nieuwe, volledige run met een eigen debrief;
- dat geldt voor eigen runs en voorbeeldruns die in de debrief staan, zolang de versies kloppen. De logica werkt ook
  op een bewaard of geïmporteerd runlog (W5), maar de app heeft voor zo'n run nog geen weg naar de debrief: een import
  opent in de reviewmodus (tegenlezing T4). Een geïmporteerde teruggezette run houdt wel zijn herkomst en de melding;
- weigeren met een reden als exact terugzetten niet kan.

Niet:
- één handeling veranderen terwijl de rest gelijk blijft: dat is 8c.2;
- twee beloops naast elkaar: dat is 8c.3. Wel bewaart de app de oorspronkelijke run in de sessie, zodat 8c.3 erop kan
  bouwen;
- terugzetten midden in een lopende run. Eerst beëindigen, dan in de debrief terugzetten;
- runs van een andere engine- of scenarioversie. Een latere engineversie, bijvoorbeeld na 6b-A.3, maakt eerder bewaarde
  runs dus niet meer terug te zetten. De app zegt dat;
- iets aan de fysiologie, de scoring of de inhoud van meldingen.

## Eerst zelf gekeken (stand `main`, cc4dd45)

- `replay()` (`packages/scenario/src/runner.ts:1557`) speelt een runlog in één keer helemaal af. Halverwege stoppen en
  daarna live verder spelen kan niet. `replay()` controleert alleen `scenario_id`. `runFromLog()`
  (`apps/web/src/sim/session.ts`) controleert ook de scenarioversie. De engineversie controleert niemand.
- Een handeling komt in het runlog met de stap waarin ze ingaat (`runner.ts:1253`, `step: this.stepIndex` vóór de
  stap). `act()` zet ze alleen in een wachtrij. "Het moment k" is dus de toestand na k stappen, vóór de handelingen van
  stap k.
- Het MDO-besluit (`apps/web/src/screens/Icu.tsx:272`) doet `act` en meteen `step`. In het runlog is dat een gewone
  handeling, en `replay()` volgt dat.
- Alle simulatietoestand zit in de runner: de patiënt met zijn kansgenerator (`rng`), de monitor, de alarmen,
  `labRng`/`labCounter`, de oproepen, de opdrachten, het MDO en de trend. In het IC-scherm staat alleen schermtoestand:
  getoonde tips (`shownHints`), toasts, de hoogste snelheid, open dialogen en de golfvormgenerator. Die laatste loopt
  op de wandklok.
- **Proef** (tijdelijk script, niet gecommit). De 22 voorbeeldruns zijn getoetst op de momenten stap 1, elke stap met
  een handeling, die stap + 1 en halverwege, samen 269 momenten. Daarbij is de run opnieuw afgespeeld met alleen de
  handelingen van vóór k. Uitkomst: de volledige runnertoestand op k is bit voor bit gelijk aan het origineel. De
  vergelijking gaat met `Object.is` per waarde, met Sets en Maps, en alleen `created` is uitgezonderd. Verder gespeeld
  met de rest van de handelingen is de eindtoestand ook bit voor bit gelijk, met dezelfde uitkomsthash. **0
  afwijkingen.** Een 270e moment lag op het einde van K6-goed zelf (stap 431). Daar bestaat geen toestand "vóór de
  stap", dus dat moet een geweigerd moment zijn.
- **Duur.** Opnieuw rekenen vanaf nul kost in Node: V7-schadelijk (5400 stappen) 755 ms, V5-schadelijk (2700) 575 ms,
  K1-goed (488) 71 ms. In de browser is dat nog niet gemeten.
- **Tijdstap.** Met dt 0,5 en dt 2 is `replay()` ook identiek (V7, V5, K1). De app gebruikt dt 1.
- **Toeval na het moment.** Kansuitkomsten worden per trekking genomen, alleen als de toestand erom vraagt
  (`physio-engine/src/model.ts:328`, `draw`: slaagt een schok, VT naar VF, cardioversie door amiodaron). Wie na het
  moment anders handelt, kan daardoor een andere uitkomst trekken. Voor 8c.1 vraagt dat alleen eerlijk labelen. Voor
  8c.2 is het een ontwerpvraag: krijgen beide takken hetzelfde toeval?
- `outcomeHash()` (`runner.ts:1388`) gaat via `JSON.stringify`. NaN en null tellen daar als gelijk (les 7). De hash is
  dus geen bewijs van exactheid; de tests vergelijken de toestand zelf.
- De debrief heeft al "Replay controleren" en het exporteren van het runlog (`Debrief.tsx:41`, `:265`). Eigen runs
  worden lokaal bewaard, de laatste 20 (`session.ts`, `storeRunlog`).
- Het UI-spoor noemt de debrief als scherm dat het nu mag herindelen (`docs/sporen/ui.md`).
- `ENGINE_VERSION` is 0.5.0.

## Acceptatiecriteria

Engine-, scenario- en sessielogica in Vitest, het scherm end-to-end op de build. "Bit voor bit" betekent: een
vergelijkingshulp die elke waarde met `Object.is` vergelijkt (NaN, −0), Sets en Maps meeneemt en een verschil met het
pad meldt. Uitgezonderd zijn alleen `runlog.created` en de verwijzing naar het scenarioobject. Geen JSON en geen hash
als bewijs (les 7).

| | Acceptatiecriterium | Test | `main` nu |
| --- | --- | --- | --- |
| W1 | **Exact terug.** `rewind(scenario, runlog, k)` in `packages/scenario` geeft een runner waarvan de volledige toestand op stap k bit voor bit gelijk is aan die van het origineel op stap k. Getoetst over alle 22 voorbeeldruns, op stap 1, elke stap met een handeling, die stap + 1, halverwege en één stap vóór het einde. Ook bij drie vaste patiëntnummers (≠ 0) en op elk niveau dat de casus kent | `content/test/ronde8c.test.ts`, "W1 terugzetten is bit voor bit gelijk" | geen functie; de proef met opnieuw afspelen geeft 269/269 gelijk |
| W2 | **Daarna exact zoals eerst.** De teruggezette runner, met de latere handelingen van het origineel op dezelfde stappen, eindigt bit voor bit gelijk aan het origineel. Ook de uitkomsthash, de score (`scoreRun`) en de debrief (`buildDebrief`) zijn gelijk | idem, "W2 verder spelen geeft hetzelfde beloop" | proef gelijk; score en debrief niet getoetst |
| W3 | **Grens van het moment.** Handelingen met stap < k horen bij het verleden, die op stap k en later vervallen. Toets het met een handeling op stap j: bij k = j staat ze niet in het runlog en niet in de wachtrij, bij k = j + 1 wel. Twee handelingen in dezelfde stap gaan samen mee of samen niet | idem, "W3 net vóór en net na een handeling" | niet aanwezig |
| W4 | **Weigeren met een reden.** Er komt geen runner, wel een melding met de reden, bij: k < 0; k ≥ `end_step`; een ander `scenario_id`; een andere `scenario_version`; een andere `engine_version`; een runlog waarvan de replay niet de opgeslagen `outcome_hash` geeft. Een tijd in mm:ss die tussen twee stappen valt, gaat naar de stap ervoor. Toets net onder, op en net boven het einde (les 16, 20) | idem, "W4 ongeldige momenten en runs" | `replay()` controleert alleen het scenario-id |
| W5 | **Uit het bewaarde runlog.** Terugzetten na de JSON-rondgang, zoals de app een run bewaart en exporteert, is bit voor bit gelijk aan terugzetten uit het geheugen. Dat geldt ook bij dt 0,5 en dt 2 (les 2) | idem, "W5 uit opgeslagen runlog en bij andere dt" | niet aanwezig |
| W6 | **Een volledige nieuwe run, het origineel onaangetast.** Het runlog van de nieuwe run bevat de handelingen van vóór k met hun oorspronkelijke stap en tijd. `replay()` van dat runlog geeft de uitkomst van de nieuwe run. Het origineel deelt geen objecten met de nieuwe run: na verder spelen in de nieuwe run zijn het runlog, de log en de trend van het origineel ongewijzigd | idem, "W6 nieuwe run is los van het origineel" | niet aanwezig |
| W7 | **In de app.** De debrief heeft een paneel "Terugzetten" (`data-testid="rewind"`). Je kiest "vlak vóór" een eigen handeling uit een lijst, of een tijd in mm:ss. De IC opent gepauzeerd op dat moment. Er komt geen overdrachtsdialoog, behalve bij 0:00. Monitorwaarden, log, uitslagen, opdrachten, lopende oproepen en alarmen zijn die van het origineel op dat moment (les 1). Een MDO dat op dat moment openstond, opent | `apps/web/src/sim/rewind.test.ts` (sessie) en e2e in `e2e/run.mjs`, "Ronde 8c.1". De e2e vergelijkt de getoonde HF, MAP en SpO2 met `window.dsim` op het moment, en pauzeert vóór de controles (les 19) | niet aanwezig |
| W8 | **Geen resten van de toekomst** (les 15). Na terugzetten verschijnt nergens iets van na het moment: geen uitslag, logregel, alarm, oproep, toast, eindstatus of knop van een afgeronde run. Tips van vóór het moment komen niet opnieuw. Toets het heen en terug: terugzetten, verder spelen en eindigen, dan opnieuw terugzetten naar een eerder moment | `rewind.test.ts` en e2e | niet aanwezig |
| W9 | **Eerlijk labelen.** In de IC staat zichtbaar "Teruggezet vanaf mm:ss uit je run van …". Met de knop "Wat is terugzetten?" lees je: tot het moment is alles hetzelfde (patiënt, ruis, toeval); wat je daarna anders doet, kan ook een kansuitkomst anders laten vallen. De debrief van de nieuwe run zegt dat hij is teruggezet (zie beslispunt 3). Een geweigerd terugzetten noemt de reden en lijkt niet op een gelukt terugzetten (les 5). De melding "trainingssimulatie" blijft staan | e2e (teksten) en `rewind.test.ts` | niet aanwezig |
| W10 | **Niets anders verandert** (les 17). Alle bestaande tests slagen ongewijzigd, de nulmeting r6bA2 en de replay van de opgeslagen runlogs blijven gelijk, en `ENGINE_VERSION` blijft 0.5.0 | bestaande tests, `content/test/r6bA1.test.ts`, `r6bA2.test.ts` | groen |
| W11 | **De tests kunnen rood worden** (les 6, 8). (a) De vergelijkingshulp faalt bij één gewijzigde waarde, NaN tegen null, −0 tegen 0, een extra element in een Set en een ontbrekende sleutel. (b) Mutatieproeven die elk een genoemde test rood maken: `<` wordt `≤` bij het kiezen van de handelingen; `labRng` niet meenemen; het niveau uit de instellingen in plaats van uit het runlog; het patiëntnummer negeren; de handelingen van het origineel niet kopiëren. Welke test rood werd, komt in het verslag | `ronde8c.test.ts`, "W11 vergelijkingshulp", en de mutatielijst in `docs/verslag-ronde-8c.md` | niet aanwezig |

Eigen controle aan het eind: de duur van terugzetten in de browser naar het laatste moment van de langste run
(V7-schadelijk, 90 minuten). Is die meer dan ongeveer 0,3 s, dan toont de app "bezig met terugzetten". Verder een eigen
run in de browser op 1× en op 8×, een MDO-moment, een reanimatiemoment en een run op co-assistentniveau met tips.

## Vooraf door experts vast te leggen

Klinisch niets: dit subdoel voegt geen klinisch of fysiologisch getal toe. Didactisch, voor een opleider:
- telt een teruggezette run als poging, en zijn tijdscores na terugzetten zinvol (zie beslispunt 3);
- naar welke momenten wil een cursist vooral terug: vlak vóór een eigen handeling, vlak vóór een alarm, vlak vóór een
  uitslag? Nu kies je vlak vóór een eigen handeling, of een vrije tijd.

Tot er een antwoord is, zijn dat aannames van de bouwer. Ze krijgen bij het bouwen een nummer uit A400–A599 en
V300–V399. De nummers deel ik nu niet uit, omdat een andere IC-sessie tegelijk aan 6b-A.3 werkt.

## Beslispunten

1. **Wat er na het moment gebeurt met je latere handelingen.**
   (a) Ze vervallen, en je speelt zelf verder vanaf het moment, zoals "opnieuw vanaf hier" in de OK (ronde 8b, J2).
   (b) Het origineel speelt verder met je eigen handelingen tot jij zelf iets doet. Vanaf je eerste eigen handeling
   vervalt de rest.
   Voorstel: **a**. Dat is eenvoudig en eerlijk, en "exact zoals eerst" bewijzen W1 en W2. (b) hoort beter bij 8c.2,
   waar de rest juist gelijk moet blijven.
   Zonder keuze: a.
2. **Herkomst in het runlog.** Ik stel een optioneel veld voor in `dsim-runlog/1`: `teruggezet: { outcome_hash, stap }`,
   met de hash van de oorspronkelijke run en het moment. Oude runlogs blijven geldig en spelen gelijk. Het runlogformaat
   raakt volgens `CLAUDE.md` ook het andere spoor; daarom is dit jouw keuze. Zonder dit veld ziet een export van een
   teruggezette run eruit als een gewone poging van begin tot eind, en kan ronde 14 de twee niet uit elkaar houden.
   Voorstel: ja, het veld komt erin.
   Zonder keuze: geen formaatwijziging. De herkomst staat dan alleen in de app (sessie en label), niet in de export.
3. **Telt een teruggezette run als poging?**
   Voorstel: de score wordt berekend en getoond, met de melding "teruggezet vanaf mm:ss: niet vergelijkbaar met een
   poging van begin tot eind". In de leercurve van ronde 14 telt de run niet mee. Wie terugzet, weet al hoe het afliep.
   Zonder keuze: zo.
4. **De debrief raakt het UI-spoor.** Het UI-spoor mag de debrief nu herindelen, en volgens `CLAUDE.md` wacht een
   scherm waar een bouwspoor in werkt.
   Voorstel: het paneel komt in een eigen component (`apps/web/src/debrief/Rewind.tsx`), met één regel in `Debrief.tsx`
   en een label in `Icu.tsx`. Het UI-spoor mag het paneel verplaatsen, zolang `data-testid="rewind"` heel blijft. Het
   UI-spoor hoeft zo niet op 8c.1 te wachten.
   Zonder keuze: zo.

## Kleine keuzes, door de bouwer gemaakt

| Keuze | Reden |
| --- | --- |
| Terugzetten rekent opnieuw vanaf 0:00 met dezelfde handelingen; er worden geen tussentoestanden bewaard | Exact door de opbouw zelf, en de proef geeft 269/269; de langste run kost 0,75 s in Node |
| Het moment valt op een hele stap (1 s). Een tijd tussen twee stappen gaat naar de stap ervoor | Dan klopt "vlak vóór" altijd |
| Het laatste toegestane moment is één stap vóór het einde | Op het einde zelf bestaat geen toestand vóór de stap (K6-goed, stap 431) |
| Na terugzetten staat de IC op pauze | Je kunt eerst rondkijken, zoals bij een overdracht |
| Niveau, patiëntnummer, seed en dt komen uit het runlog, niet uit de huidige instellingen | Anders is het geen exacte terugzet |
| De hoogste snelheid van de oorspronkelijke run telt mee in de nieuwe run | Hoe snel het stuk vóór het moment liep, staat niet in het runlog; de melding in de debrief is dan voorzichtig |
| Tips op co-assistentniveau van vóór het moment gelden als al getoond | Ze kwamen in het origineel al |
| Terugzetten alleen vanuit de debrief, niet midden in een run | Eén plek; midden in een run eerst beëindigen |
| Ook 0:00 mag; dat is gelijk aan "opnieuw" met dezelfde patiënt, met overdracht | Geen uitzondering in de bediening |
| Voor terugzetten wordt eerst gecontroleerd of de replay van de hele run de opgeslagen uitkomsthash geeft | Vangt een andere engine of een ander beloop; de hash dekt niet de monitorruis, het niveau of het tijdstip van een onderzoek, dus een runlog dat daarin is veranderd gaat erdoor (A452, tegenlezing T3). Teruggezet wordt dan exact ten opzichte van de replay van dat runlog |
| De golfvormen op de monitor beginnen opnieuw | Ze worden op de wandklok getekend en zijn geen simulatietoestand; in het verslag genoemd |
| De oorspronkelijke run blijft in de sessie bewaard naast de nieuwe | Nodig voor 8c.3; geen formaatwijziging |

---

# 8c.2 — Eén handeling anders

Basis: `main` (8c.1 is samengevoegd, PR #25); branch `ronde-8c-2-wat-als`.

**Besluiten van de gebruiker (1 december 2026):** akkoord met alle vier voorstellen: 1a (toeval per stap vastgehouden
in de runner, engine ongewijzigd), 2a (doorrekenen tot het eind van de eigen run), 3a (latere handelingen gebeuren
toch en worden gemarkeerd), 4a (de variant is een berekening in de sessie, geen formaatwijziging).
De proef is herhaald op `main` met engine 0.6.0 (na 6b-A.3): dezelfde getallen (37 en 21; 27 van 34).

## Samenvatting 8c.2 (voor de gebruiker)

1. Wat er komt: in de debrief kies je één eigen handeling en verander je die: weglaten, naar een ander moment, of een
   andere dosis. De app rekent de run opnieuw door. Al je andere handelingen gebeuren op dezelfde seconden.
2. Je ziet hoe het in het model afloopt: eindstatus en tijd, kernwaarden aan het eind, en welke latere handelingen
   anders uitpakten. Beide beloops naast elkaar komt pas in 8c.3.
3. Tot de wijziging is alles bit voor bit gelijk aan je run. Uitslagen houden hun nummer en hun eigen meetruis.
4. Proef op 22 voorbeeldruns (371 varianten): zonder maatregelen klopt "de rest blijft gelijk" niet. Laat je een
   uitslag weg, dan wijzen 27 van 34 latere interpretaties naar een andere uitslag. In 16 varianten valt een kans
   (schok, ritme) anders uit, alleen doordat de toevalsreeks verschuift.
5. Beslissing 1: hoe het toeval gelijk blijft. Voorstel: per stap vasthouden aan je eigen run, zonder de engine te
   veranderen. De 22 voorbeeldruns blijven bit voor bit gelijk.
6. Beslissing 2: hoe ver de app doorrekent. Voorstel: tot het eind van je eigen run.
7. Beslissing 3: wat er gebeurt met latere handelingen die niet meer passen, zoals een schok terwijl de patiënt in de
   variant geen VF heeft. Voorstel: ze gebeuren toch en de app markeert ze.
8. Beslissing 4: of de variant een run is met een score en een export, of alleen een berekening. Voorstel: alleen een
   berekening. Dan verandert het runlogformaat niet.

## Wat 8c.2 wel en niet is

Wel:
- vanuit de debrief van een afgeronde run precies één eigen handeling veranderen:
  - **weglaten**;
  - **verplaatsen** naar een ander moment (eerder of later), op een hele seconde tussen 0:00 en één stap vóór het einde
    van de run;
  - **een andere dosis** voor een bolus medicatie, een infuusstand, het volume van een vochtbolus en de energie van een
    schok;
- de variant doorrekenen met dezelfde patiënt, seed, niveau en dt. Al het andere blijft gelijk, binnen wat het model
  toelaat;
- een korte uitkomst van de variant naast die van de run, en een lijst van latere handelingen die anders uitpakten;
- eerlijk labelen: een modelberekening met placeholderwaarden, geen voorspelling.

Niet:
- beide beloops in grafieken naast elkaar (8c.3);
- twee of meer wijzigingen tegelijk, een nieuwe handeling toevoegen, of een variant van een variant;
- andere velden veranderen dan de dosis, zoals beademingsinstellingen of het zuurstofdebiet;
- een kansverdeling over veel trekkingen ("in 7 van de 10 gevallen"). Dat hoort bij het predictiemodel, na de
  kalibratie;
- iets aan de fysiologie, de engine, de scoring of de inhoud van meldingen;
- zelf verder spelen vanuit de variant. Dat kan al met terugzetten (8c.1).

## Eerst zelf gekeken (stand `ronde-8c-1-terugzetten`, 0e11a59)

Proef met tijdelijke scripts in `.werk/probe/`, niet gecommit. Over de 22 voorbeeldruns (`content/runs/scripts.json`,
113 eigen handelingen) zijn varianten doorgerekend:
- 113 keer één handeling weglaten;
- 102 keer 60 s eerder (alleen als dat na 0:00 valt);
- 113 keer 60 s later;
- 43 keer de halve dosis.

Samen zijn dat 371 varianten. Elke variant speelt de andere handelingen op hun eigen stap, tot hooguit de eindstap van
het origineel.

- **Drie toevalsbronnen, drie gedragingen.**
  - *Monitor* (`measurement.ts:150`): vast 18 trekkingen per stap. Die stroom loopt in een variant vanzelf gelijk.
  - *Patiënt* (`model.ts:328`, `draw`): het model trekt alleen als de toestand erom vraagt. Dat gebeurt bij een
    schok (`:544`, `:555`, `:563`), bij VT die naar VF kan gaan (`:982`), bij het risico op plotselinge arrest bij
    ischemie (`:989`, één trekking per stap zolang dat risico bestaat) en bij omslag van AF door amiodaron
    (`:1043`). In 28 van de 371 varianten is aan het eind het aantal trekkingen anders. Elke latere kansuitkomst
    gebruikt dan een ander getal.
  - *Lab* (`runner.ts:1403-1408`): één stroom `labRng` en één teller `labCounter` voor uitslagen en onderzoek, op
    volgorde van aanvragen.
- **Uitslagen schuiven op.** Een uitslag of onderzoek weglaten verschuift het nummer van alle latere uitslagen. Bij 25
  keer weglaten wijzen **27 van de 34 latere interpretaties** naar een andere uitslag of naar niets. Voorbeeld:
  V1-goed, aanvraag 1 weg, de interpretatie van uitslag 1 (was bloedgas) wijst nu naar het onderzoek. Een
  interpretatie die verkeerd wijst, wordt beoordeeld tegen de verkeerde uitslag. Ook de meetruis van latere uitslagen
  verschuift: in 11 van de 25 gevallen komt er daarna nog een uitslag. Een aanvraag weglaten verandert de fysiologie
  niet. Die latere uitslagen horen dus bit voor bit gelijk te blijven.
- **Opdrachten hebben hetzelfde risico.** Opdrachten krijgen een nummer uit `orderCounter` (`runner.ts:631`). Een
  intrekking (`order_cancel`) wijst naar dat nummer. Geen voorbeeldrun trekt een opdracht in, dus de proef dekt dit
  niet; er komt een eigen test.
- **Drie manieren om het toeval gelijk te houden**, vergeleken op "een kansuitkomst valt anders dan in het origineel"
  (een schok- of conversie-uitkomst, of een ritmewissel op een andere stap):

  | Werkwijze | Varianten met een andere kansuitkomst | Originele runs bit voor bit gelijk |
  | --- | --- | --- |
  | Zoals nu: één doorlopende stroom | 37 | 22 van 22 |
  | Engine trekt per stap en per soort uit een eigen sleutel | 25 | **16 van 22**: zes voorbeeldruns krijgen een andere uitkomst. V8-goed overlijdt op stap 672 in plaats van te stabiliseren op 419, V8-schadelijk stabiliseert |
  | Runner zet de patiëntstroom bij het begin van elke stap op de stand van het origineel op die stap | **21**, een deelverzameling van de 37: 16 minder, geen enkele nieuwe | 22 van 22 (de engine verandert niet) |

  De 21 die overblijven, verschillen door de wijziging zelf. Dat is ook zo als binnen één stap een andere soort
  trekking eerst komt.
- **Latere handelingen in een andere toestand.** Een niet-gesynchroniseerde schok op een georganiseerd ritme kan VF
  geven (`model.ts:555`). Een schok die in de run bij VF viel, kan in de variant dus schade doen die de cursist nooit
  zou kiezen. Verder in de proef:
  - "Interpretatie niet vastgelegd" komt vaker voor in 20 (eerder) en 15 (later) varianten. De uitslag is er dan nog
    niet;
  - "Er is nu geen overleg" komt erbij in 4 varianten;
  - einde of eindreden is anders in 30 van de 371 varianten.
- **Duur.** Eén variant doorrekenen van 0:00 tot het einde kost in Node hooguit 681 ms (V7-schadelijk). Alle 371
  samen kosten ongeveer 70 s. In de browser is dat nog niet gemeten.
- 8c.1 levert al wat 8c.2 nodig heeft:
  - `prepareRewind` controleert versies en uitkomsthash;
  - `rewindTo` zet bit voor bit terug;
  - de vergelijkingshulp `content/test/bitdiff.ts` vergelijkt toestanden;
  - de oorspronkelijke run blijft in de sessie bewaard.
- `ENGINE_VERSION` is 0.5.0 op deze basis.

## Acceptatiecriteria

Logica in Vitest (`content/test/ronde8c2.test.ts`, de sessie in `apps/web/src/sim/whatif.test.ts`), het scherm
end-to-end op de build (`e2e/run.mjs`, sectie "Ronde 8c.2"). "Bit voor bit" betekent hetzelfde als bij 8c.1: de
hulp `bitDiff`, geen JSON en geen hash als bewijs (les 7). "Alle varianten" betekent: de 22 voorbeeldruns, en per
eigen handeling weglaten, 60 s eerder (als dat kan), 60 s later en de halve dosis (als die handeling een dosis heeft).

| | Acceptatiecriterium | Test | Op de basis nu |
| --- | --- | --- | --- |
| H1 | **Tot de wijziging bit voor bit gelijk.** De variant is een terugzet naar de vroegste stap die de wijziging raakt (de oude of de nieuwe stap van de handeling), en vanaf daar doorgerekend. Op die stap is de volledige runnertoestand gelijk aan die van het origineel. Getoetst over alle varianten | `ronde8c2.test.ts`, "H1 tot de wijziging gelijk" | geen functie |
| H2 | **Precies één handeling anders.** Het runlog van de variant bevat dezelfde handelingen, met dezelfde stap, tijd en inhoud en in dezelfde volgorde, op precies één verschil na: weggelaten, verplaatst, of één dosisveld anders. Een verplaatste handeling komt in haar nieuwe stap ná de handelingen die daar al stonden | idem, "H2 precies één verschil" | geen functie |
| H3 | **Toeval vastgehouden** (beslispunt 1). (a) Op elke stap tot het einde van het venster is de monitorstroom gelijk aan die van het origineel. Dat geldt ook voor de patiëntstroom bij het begin van de stap. (b) Bij de vijf varianten die nu alleen door een verschoven stroom anders uitkomen, is de kansuitkomst gelijk aan het origineel (V3-schadelijk #0, V4-schadelijk #0, V2-schadelijk #0 en #1, K7-schadelijk #0, telkens weglaten). (c) Over alle varianten zijn er niet meer varianten met een andere kansuitkomst dan de 21 uit de proef. Het getal in het verslag komt uit de uitvoer (les 14) | idem, "H3 toeval per stap gelijk" | 37 varianten anders; de vijf genoemde wijken af |
| H4 | **Uitslagen houden hun nummer en hun ruis.** In de variant krijgt een aanvraag hetzelfde uitslagnummer en dezelfde ruistrekking als in het origineel. Een weggelaten aanvraag laat een gat in de nummers; latere nummers schuiven niet op. Een uitslag of onderzoek weglaten verandert de fysiologie niet. Daarom zijn alle andere uitslagen dan bit voor bit gelijk aan het origineel, en wijst elke interpretatie naar dezelfde uitslag. Een verplaatste aanvraag gebruikt dezelfde ruistrekking op de toestand van het nieuwe moment | idem, "H4 uitslagen houden nummer en ruis" | 27 van 34 interpretaties wijzen verkeerd; latere uitslagen anders in 11 van 25 |
| H5 | **Opdrachten houden hun nummer.** Een intrekking in de variant treft dezelfde opdracht als in het origineel, ook als een eerdere opdracht is weggelaten. Toets het met een eigen script: twee opdrachten, de tweede ingetrokken, de eerste weggelaten. Wordt juist de ingetrokken opdracht weggelaten, dan doet de intrekking niets en staat ze in de lijst van H7 | idem, "H5 intrekken treft dezelfde opdracht" | niet aanwezig; geen voorbeeldrun trekt in |
| H6 | **Venster en einde** (beslispunt 2). De variant stopt bij haar eigen einde (gestabiliseerd, verslechterd, overleden) of bij de eindstap van het origineel, wat het eerst komt. Staat ze daar nog niet stil, dan heet de status "niet verder doorgerekend dan je run (mm:ss)". Ze heet dan niet "gestabiliseerd" of "beëindigd" (les 5). Handelingen na het eigen einde van de variant staan in de lijst als "niet meer uitgevoerd". Grenzen (les 16): verplaatsen naar 0:00 en naar één stap vóór het einde mag; naar −0:01 en naar het einde zelf wordt geweigerd | idem, "H6 venster en grenzen" | niet aanwezig |
| H7 | **Wat anders uitpakte** (beslispunt 3). Bij elke latere handeling vergelijkt de app twee dingen met het origineel op dezelfde stap: (1) de log- en enginemeldingen die de handeling gaf; (2) ritme en arrest op dat moment. Verschilt een van beide, dan staat de handeling in de lijst, met beide teksten. Getoetst met drie eigen gevallen: (a) uitslag weg, dan "interpretatie niet vastgelegd"; (b) MDO-verzoek weg, dan "geen overleg"; (c) een schok die in de variant op een ander ritme valt, met beide ritmes. Geen valse meldingen: als je een uitslag weglaat, is de lijst leeg op de interpretaties van die uitslag na | idem, "H7 lijst van anders uitgepakt" | niet aanwezig |
| H8 | **Weigeren met een reden.** Geen variant, wel een reden bij: een onbekende handeling; een moment buiten het venster (H6); een dosis die geen getal is of ≤ 0; een andere dosis bij een handeling zonder dosis; dezelfde waarde als het origineel ("dat is geen wijziging"). Daarnaast alle weigeringen van `prepareRewind`. Een dosis boven de modelgrens (`doseWarn`) mag wel. De variant krijgt dan de bestaande melding "gevolg onbekend", en die staat ook in de uitkomst. Toets net onder, op en net boven `doseWarn` (les 16, 20) | idem, "H8 weigeringen en de modelgrens" | niet aanwezig |
| H9 | **Het origineel blijft onaangetast, en de variant is herhaalbaar.** Na het doorrekenen zijn het runlog, de log en de trend van het origineel ongewijzigd. Dezelfde variant twee keer doorrekenen geeft bit voor bit dezelfde uitkomst. Na variant A rekent de app variant B door; daarna staat er niets meer van A in de uitkomst, de lijst of de sessie (les 15) | idem en `whatif.test.ts`, "H9 los en herhaalbaar" | niet aanwezig |
| H10 | **In de app.** De debrief krijgt een paneel "Wat als" (`data-testid="whatif"`). Daarin kies je een eigen handeling uit een lijst, en dan weglaten, een andere tijd (m:ss) of een andere dosis. Je ziet voor de run en voor de variant: eindstatus en tijd, en HF, MAP, SpO2 en lactaat aan het eind van het venster. Je ziet ook de lijst van H7 en de kansuitkomsten die anders vielen. Alle getallen komen uit dezelfde runnerobjecten (les 1). De e2e vergelijkt ze met `window.dsim` en pauzeert eerst (les 19) | `whatif.test.ts` en e2e "Ronde 8c.2" | niet aanwezig |
| H11 | **Eerlijk labelen.** Het paneel noemt de uitkomst "modelberekening met placeholderwaarden, geen voorspelling". "Wat is wat als?" legt uit: <ul><li>je andere handelingen gebeuren op dezelfde seconden, ook als de patiënt er dan anders bij ligt;</li><li>het toeval is per stap gelijk gehouden, maar een kansuitkomst kan toch anders vallen;</li><li>de app rekent niet verder dan je eigen run.</li></ul> Zonder verschil zegt de app "in het model dezelfde uitkomst", nooit "veilig" of "had niet uitgemaakt" (les 5). Een variant krijgt geen score en geen debrief. Een geweigerde variant lijkt niet op een gelukte. De melding "trainingssimulatie" blijft staan | e2e (teksten) en `whatif.test.ts` | niet aanwezig |
| H12 | **Niets anders verandert** (les 17). Alle bestaande tests slagen ongewijzigd, ook die van 8c.1, de nulmeting r6bA2 en de replay van de opgeslagen runlogs. `ENGINE_VERSION` blijft wat het op de basis is, en het runlogformaat verandert niet (beslispunt 4). Een run die zonder variant wordt gespeeld, is bit voor bit gelijk aan de basis: de nieuwe runneropties staan dan uit | bestaande tests; `ronde8c2.test.ts`, "H12 gewone run ongewijzigd" | groen |
| H13 | **Ook bij een andere tijdstap** (les 2). H1, H2 en H4 gelden ook bij dt 0,5 en dt 2, voor V7-schadelijk, V5-goed en K1-goed | idem, "H13 andere dt" | niet aanwezig |
| H14 | **De tests kunnen rood worden** (les 6, 8). Elke mutatie hieronder maakt de genoemde test rood: <ul><li>het toeval niet vasthouden → H3;</li><li>uitslagnummers weer uit de teller → H4;</li><li>opdrachtnummers uit de teller → H5;</li><li>een verplaatste handeling vóór de andere in haar stap → H2;</li><li>`<` wordt `≤` bij de eindstap → H6;</li><li>alleen de log vergelijken, niet de enginemeldingen → H7c;</li><li>het origineel niet kopiëren → H9.</li></ul> Welke test rood werd, komt in het verslag | de mutatielijst in `docs/verslag-ronde-8c.md` | niet aanwezig |

Eigen controle aan het eind:
- de duur van een variant van V7-schadelijk in de browser. Is die meer dan ongeveer 0,3 s, dan toont het paneel
  "bezig met doorrekenen";
- één eigen run in de browser, met elk van de drie soorten wijziging;
- een variant waarin de patiënt eerder overlijdt dan in de run;
- een variant waarin een latere schok op een ander ritme valt.

## Vooraf door experts vast te leggen

Klinisch niets nieuws: 8c.2 voegt geen klinisch of fysiologisch getal toe. De dosisgrenzen zijn de bestaande
registerwaarden. Didactisch, voor een opleider:
- Is het leerzaam dat latere handelingen op dezelfde seconde gebeuren, ook als de patiënt er in de variant anders
  bij ligt? Of verwart dat ("die schok had ik dan nooit gegeven")? Zie beslispunt 3.
- Welke wijzigingen wil een cursist vooral proberen: weglaten, timing of dosis? En is één wijziging per keer genoeg?
- Hoe toon je een kansuitkomst die in de variant anders viel, zonder dat de cursist het als voorspelling leest?

Tot er een antwoord is, zijn dat aannames van de bouwer. Ze krijgen bij het bouwen een nummer uit het blok van 8c
(vanaf A455 en V352).

## Beslispunten

1. **Hoe het toeval gelijk blijft.**
   (a) De runner zet de toevalsstand van de patiënt bij het begin van elke stap op die van je eigen run. Uitslagen en
   opdrachten houden hun eigen nummer en ruistrekking (H3–H5). De engine verandert niet. Je bewaarde runs blijven
   terug te zetten en de 22 voorbeeldruns blijven bit voor bit gelijk. In de proef valt het aantal varianten met een
   andere kansuitkomst van 37 naar 21.
   (b) Niets doen aan het toeval, alleen labelen dat een kansuitkomst anders kan vallen. De nummers van uitslagen en
   opdrachten moeten dan toch worden hersteld (H4, H5): dat is een fout, geen keuze.
   (c) De engine trekt per stap en per soort uit een eigen sleutel. Dat geeft 25 in plaats van 21, maar zes van de 22
   voorbeeldruns krijgen een andere uitkomst (V8-goed overlijdt). Dan volgen een nieuwe engineversie, nieuwe
   referenties en een nieuwe nulmeting, en bewaarde runs zijn niet meer terug te zetten.
   Voorstel: **a**.
   Zonder keuze: a.
2. **Hoe ver de app doorrekent.**
   (a) Tot het eind van je eigen run. Staat de variant dan nog niet stil, dan heet het "niet verder doorgerekend". Run
   en variant beslaan zo hetzelfde venster; dat is eerlijk voor 8c.3.
   (b) Door tot de tijdslimiet van de casus, zonder handelingen na het eind van je run. Je ziet dan meer, maar de
   variant krijgt tijd zonder behandeling die de run niet had, en daar is het toeval niet meer vast te houden.
   Voorstel: **a**.
   Zonder keuze: a.
3. **Latere handelingen die niet meer passen.**
   (a) Ze gebeuren toch, op dezelfde seconde, en de app markeert wat anders uitpakte (H7). Zo blijft "alleen die
   handeling verschilt" letterlijk waar.
   (b) Ze vervallen als ze niet meer passen. Daarvoor is per handeling een klinische regel nodig over wanneer ze
   past. Die regels heeft nog niemand vastgelegd.
   Voorstel: **a**, met de vraag aan een opleider hierboven.
   Zonder keuze: a.
4. **Wat de variant is.**
   (a) Een berekening in de sessie. Ze is opnieuw te maken uit je run en de wijziging. Ze krijgt geen score, telt
   niet mee in de leercurve en heeft geen eigen export. Het runlogformaat blijft zoals het is.
   (b) Een run met een optioneel veld `wat_als` in `dsim-runlog/1`, zodat je hem kunt exporteren. Een replay heeft dan
   ook het origineel nodig (door 1a), en het formaat raakt ook het OK-spoor.
   Voorstel: **a**. 8c.3 bouwt op de berekening in de sessie.
   Zonder keuze: a.

## Kleine keuzes, door de bouwer gemaakt

| Keuze | Reden |
| --- | --- |
| Het paneel komt in een eigen component (`apps/web/src/debrief/WhatIf.tsx`), met één regel in `Debrief.tsx`. `data-testid="whatif"` blijft heel; het UI-spoor mag het paneel verplaatsen | Zoals besluit 4 van 8c.1; het UI-spoor hoeft niet te wachten |
| De logica komt in `packages/scenario/src/whatif.ts`, bovenop `prepareRewind` en `rewindTo`. De runner krijgt opties voor de toevalsstand per stap en voor de nummers van uitslagen en opdrachten. Die staan uit in een gewone run | Eén package raakt zijn API; een gewone run verandert niet (H12) |
| Eerder en later zijn één bediening: "naar een andere tijd" | Eenvoudiger; dezelfde grenzen als bij terugzetten |
| Een andere dosis alleen voor bolus medicatie, infuusstand, vochtvolume en schokenergie, binnen wat het bestelscherm in de IC accepteert | Dat zijn de handelingen met één dosisgetal. Een infuus op 0 is "gestopt" en blijft mogelijk |
| Een variant gaat altijd uit van je eigen run, niet van een andere variant; ook een teruggezette run (8c.1) mag als bron | Eén wijziging per keer, zoals het tijdpad zegt |
| De ritmewissel van een plotselinge arrest heet in de uitkomst "ritme anders vanaf mm:ss", zonder het woord kans | De engine meldt die trekking niet als gebeurtenis, en de engine verandert niet |
| Doorrekenen gebeurt in de hoofdthread, met "bezig" als het lang duurt | Een variant kost hooguit ongeveer 0,7 s in Node; een worker is pas nodig als de browser veel trager is |
| Alleen eigen handelingen zijn te veranderen, geen scenariogebeurtenissen | Het tijdpad vraagt "één handeling anders" |
