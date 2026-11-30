# Ronde 8c — Vrij oefenen in de IC: wat als (IC-spoor)

Deze ronde bestaat uit drie subdoelen (`docs/tijdpad-R2.md`, stap 4). Dit bestand bevat nu **8c.1** (gebouwd op
`ronde-8c-1-terugzetten`). 8c.2 (één handeling anders) en 8c.3 (beide beloops naast elkaar) volgen.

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
