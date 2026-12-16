# Werkafspraken voor dit project

Dienstsimulator kinder-cardiothoracale chirurgie: een trainingsprototype voor de cardio-IC en de OK. Lees dit
bestand aan het begin van elke ronde.

## Vaste regels

- **Trainingssimulatie, geen klinisch hulpmiddel.** Dat blijft op elk scherm zichtbaar.
- **Geen klinische getallen in code.** Elke klinische of fysiologische waarde staat in het parameterregister
  (`packages/parameters/data/*.json`) met bron, bereik, vertrouwen en `validation_status`. ESLint bewaakt dit voor
  de engine (`no-magic-numbers`). Structurele constanten mogen als benoemde constante met uitleg.
- **Alle waarden blijven `placeholder`** tot een klinisch expert ze heeft beoordeeld, ook als er een richtlijn als
  bron staat.
- **Geen echte patiëntgegevens.** Alle patiënten zijn fictief.
- **Bronnen.** Alleen publicaties die je zelf hebt gecontroleerd (titel, jaar, tijdschrift, DOI). Nooit een bron
  verzinnen. Geen tekst uit richtlijnen of MMCTS overnemen; regels en drempels in eigen woorden. Overzicht in
  `docs/richtlijnen.md`.
- **Eerlijk labelen.** Wat niet gemodelleerd is, zegt de app; een uitblijvende reactie mag niet als veilig
  overkomen.

## Werkwijze in rondes

1. Eén ronde heeft één doel. Het rondeplan staat in `docs/rondeplan.md`.
2. Schrijf de acceptatiecriteria eerst als tests (Vitest of end-to-end), daarna de code.
3. Een ronde is af als `pnpm check` slaagt. Dat draait `pnpm test`, `pnpm test:zwaar`, `pnpm lint`, `pnpm typecheck`, `pnpm build` en
   `node e2e/run.mjs` en toont alleen de samenvatting; de volledige uitvoer staat in `.werk/check/`.
4. Werk op een branch per ronde (`ronde-N-korte-naam`) en push die naar GitHub
   (`596631mkdocs-cell/Cardiochirurgie-Simulator`, privé). Samenvoegen in `main` gaat via een pull request als de CI
   groen is en de review verwerkt is (zie "Twee sporen"). Nooit geheimen committen.
5. Leg aan het eind vast: wat er veranderde, wat nog niet klopt (`docs/verslag-*.md`), nieuwe aannames
   (`docs/assumptions.md`) en vragen voor experts (`docs/open-questions.md`).

## Twee sporen, meerdere bouwers

Er werken twee bouwsessies tegelijk, elk op een eigen spoor. Zie `docs/werkplan.md` voor het waarom.

| Spoor | Rondes | Werkt vooral in | Nummers aannames / vragen |
| --- | --- | --- | --- |
| OK | 10, 11, 12, 13 | `apps/web/src/ok/`, `packages/parameters/data/needles.json` en nieuwe OK-registers | A200–A399 / V200–V299 |
| IC | 6b (deel zonder vragenlijst), 8c | `packages/physio-engine`, `packages/scenario`, `packages/scoring`, `content/`, IC-registers | A400–A599 / V300–V399 |
| UI | indeling en uiterlijk (ronde U1 en verder) | `apps/web/src/screens/`, stijlen, `docs/ui/` | A600–A699 / V400–V499 |

- **Begin elke sessie** met `pnpm stand` en de werkstand `docs/sporen/<spoor>.md`. Staat er voor je spoor een branch
  die nog niet in `main` zit, werk dan verder op die branch: daar staat de nieuwste werkstand. De clone haalt alleen
  `main` op, dus `git branch -r` toont de andere branches niet; `pnpm stand` wel, en je haalt er één op met
  `git fetch origin +refs/heads/<branch>:refs/remotes/origin/<branch>`.
  Eindig elke sessie met het bijwerken van de werkstand (waar je bent, de volgende stap, open escalaties, wat de
  gebruiker moet beslissen) en push hem. De werkstand is het enige geheugen tussen sessies en accounts; zet niets
  belangrijks alleen in een chat.
- **Eén bestand per ronde.** Acceptatiecriteria, eigen controle en "vooraf door experts vast te leggen" van een nieuwe
  ronde staan in `docs/rondes/ronde-<N>.md`. In `docs/rondeplan.md` zet je alleen de regel van je ronde in het
  overzicht bovenaan; zo werken twee sporen niet in dezelfde alinea's. Rondes 1–9 blijven in het rondeplan staan.
- **Zelf beslissen, breed vragen.** Een kleine of afgebakende keuze neem je zelf: naamgeving, volgorde, een waarde
  binnen een bestaand mechanisme, de vorm van een test, de keuze tussen twee redelijke uitvoeringen. Kies je eigen
  voorstel, leg het vast in `docs/assumptions.md` en bouw door; wacht niet op een "ja". De gebruiker vraag je alleen
  bij een brede keuze: de richting of stroomlijn van het project, een fysisch of fysiologisch uitgangspunt met gevolgen
  voor meer dan één mechanisme of spoor, een breed aanvaard begrip waarover deskundigen moeten oordelen, de werkwijze
  of een formaat (zie "Blijf in je spoor"), of iets wat niet terug te draaien is. Bij twijfel over de grens: is het
  binnen een dag terug te draaien, dan beslis je zelf.
- **Beslissingen bundelen.** Leg vragen aan de gebruiker in één bericht voor, genummerd, elk met jouw voorstel en wat
  er gebeurt als hij niets kiest. Verzamel ze tot een paar vaste momenten, zodat de gebruiker niet over de dag
  verspreid keer op keer wordt gevraagd; werk intussen door aan wat niet wacht. De gebruiker is de beperkende
  factor, niet de rekentijd.
- **Meld alleen wat de gebruiker moet doen.** Een bericht aan de gebruiker zegt wat hij moet doen: in welke chat, met
  welk model en welke effort, en de prompt. Staat het werk stil omdat jij op hem wacht, zeg dat dan in één zin met
  wat het hem kost. Geen "ik zou dit of dat doen", en geen statusbericht zonder verandering. Wat jij zelf kunt
  (naspelen, samenvoegen, plannen, een prompt klaarzetten) doe je, en meld je pas achteraf.
- **Blijf in je spoor.** Moet je iets buiten je spoor veranderen (bijvoorbeeld de runlog, het exportformaat, het
  registerschema, `eslint.config.js`, deze `CLAUDE.md`), stop dan en vraag het de gebruiker eerst; dat raakt het
  andere spoor.
- **Nummers.** Nieuwe aannames en vragen krijgen een nummer uit de reeks van je spoor, zodat twee branches nooit
  hetzelfde nummer uitdelen. Voeg ze onderaan toe; herschrijf geen regels van het andere spoor.
- **Samenvoegen via een pull request**, niet meer rechtstreeks in `main`: push de rondebranch, open een PR met het
  sjabloon, en voeg pas samen als de CI groen is en de review verwerkt is. Haal vóór de PR `main` binnen
  (`git fetch` en rebase; `.gitattributes` voegt aannames en vragen van beide sporen samen) en draai alles opnieuw.
- **Review naar gewicht.** Elke pull request krijgt een reviewtype; het domein bepaalt het minimum, de omvang de
  afbakening. **R0**: docs, scripts, werkwijze en het UI-spoor, alleen de CI (UI plus het speelmoment). **R1**: een
  afgebakende functie, bugfix of registerwaarde binnen een bestaand mechanisme (GPT-6.2 Sol, High). **R2**: engine,
  scoring, OK-fysica, numeriek werk of formaten (Astra, Medium of High). **R3**: een nieuw fysisch of fysiologisch
  model of een architectuurwijziging (Astra, High; Extra High alleen met een vastgelegde reden, nooit Max). **RH**:
  hercontrole van een herstel, eerst door het overleg zelf. Zet in de PR het type dat jij voorstelt, met één regel
  reden; het overleg beslist en plant de review (skill `review-plannen`, wachtrij in `docs/sporen/overleg.md`). Een
  afgebroken of onvolledige review is geen goedkeuring.
- **Review verwerken.** Zegt de gebruiker "verwerk de review van R<ronde>", zoek dan in dezelfde repo het issue
  `Review R<ronde>` en lees het issue met de reacties (`gh api repos/596631mkdocs-cell/Cardiochirurgie-Simulator/issues`).
  Meld daarna in datzelfde issue welke punten zijn verwerkt (B1, B2, ...), in welke commit, wat je hebt getest en welke
  vragen nog een oordeel van de chirurg vragen. Wijs een bevinding je niet toe, zeg dan waarom, met een proef.
  De stappen staan in de skill `review-verwerken`.
- **Tegenlezing vóór de pull request.** Laat een gebouwd subdoel eerst lezen door de subagent `tegenlezer` (blind,
  in een eigen werkmap) en verwerk wat hij vindt. De reviewer heeft weinig berichten; wat de tegenlezer vangt, hoeft
  de reviewer niet meer te vinden. De tegenlezing vervangt de review niet. Eén tegenlezing (Opus) is genoeg; een
  tweede, blinde lezing met Fable alleen bij R3. Bij R0 is ze niet nodig.
- **Stapelen.** Wacht een pull request op review, bouw dan hooguit één subdoel verder: op een branch vanaf die
  pull request, en met die branch als basis van de nieuwe. Staan er twee open pull requests van je spoor, schrijf dan
  alleen criteria of doe metingen. De review mag per stapel; samenvoegen gaat van onder naar boven.
- **UI-spoor.** Verandert waar en hoe iets op het scherm staat, niet wat de simulator berekent of zegt: geen wijziging
  in engine, model, scoring of de inhoud van meldingen en debrief. Houd `data-testid`'s heel en pas de end-to-endcontroles
  mee aan. Eén scherm per pull request. Review: R0, de CI plus het speelmoment van de gebruiker.
  Een scherm waar een bouwspoor nu in werkt (zie `pnpm stand`) wacht tot die pull request is samengevoegd.
- **`main` is afgesloten voor bouwsessies.** Een hook (`scripts/werk/bewaak-main.mjs`) blokkeert pushen naar `main`
  en elke andere manier van samenvoegen dan het script hieronder. Een bouwsessie voegt nooit samen, ook niet haar eigen
  pull request.
- **Samenvoegen** doet het overleg (de chat die de sporen aanstuurt, `docs/sporen/overleg.md`) met
  `node scripts/werk/samenvoegen.mjs <nr>`, zonder het de gebruiker te melden. Het script eist een groene CI en een
  pull request zonder conflicten naar `main`. Raakt de pull request meer dan docs, scripts en werkwijze, dan eist het
  ook een reactie "Akkoord overleg: #<nr>" op de pull request of het review-issue, van na de laatste push. Die schrijft
  het overleg pas als de review beantwoord is en het de blokkerende bevindingen zelf heeft nagespeeld. Zegt een review
  "niet opgelost", of vraagt een subdoel een speelmoment, dan beslist de gebruiker. De gebruiker kan altijd zelf op
  GitHub samenvoegen.

## Hulpmiddelen

De stappen van het werk staan in skills (`.claude/skills/`); ze laden alleen als je ze gebruikt. De gebruiker roept
ze aan met een korte opdracht, en jij gebruikt ze ook zelf als de situatie past.

| Wat | Hoe | Waarvoor |
| --- | --- | --- |
| Criteria van één subdoel | skill `ronde-criteria`, `/ronde-criteria 10.2` | Rondebestand met samenvatting, criteria en beslispunten; bouwt niets |
| Eén subdoel bouwen | skill `ronde-bouw`, `/ronde-bouw 10.2` | Referentie, tests eerst, code, controle, tegenlezing, pull request |
| Een review verwerken | skill `review-verwerken`, `/review-verwerken R10.0` | Per bevinding naspelen, test, herstel, antwoord in het issue |
| Waar staan we | skill `stand`, `pnpm stand` | Open pull requests, CI, reviews, stapels; ook bij het begin van elke sessie |
| Reviews plannen (overleg) | skill `review-plannen`, `/review-plannen 59` | Reviewtype, model en reasoning, wachtrij, de Codex-prompt |
| De vijf controles | `pnpm check` (`--snel` zonder build en end-to-end; `--alleen=test,lint` voor losse stappen) | Korte samenvatting; logs in `.werk/check/` |
| Pull request openen | `node scripts/werk/pr.mjs --base <basis> --title "…" --body <bestand>` | `gh pr create` werkt in de cloudsessies niet |
| Lessen uit reviews | `docs/lessen-uit-reviews.md` | Controlelijst bij criteria, eigen controle en tegenlezing |

Subagents (`.claude/agents/`): `tegenlezer`, `uitvoerder` en `fysica-ontwerper`; wanneer je welke inzet, staat
onder "Modelkeuze". Geef een subagent wat hij nodig heeft in de opdracht zelf; hij kent dit gesprek niet.

## Modelkeuze

Het model volgt het werk; de gebruiker hoeft per chat niets in te stellen. Een sessie start op **Opus 5.5, effort
medium** (`.claude/settings.json`). Zwaarder of lichter werk gaat naar een subagent met zijn eigen model, of naar een
skill met een hogere effort:

| Werk | Model en effort | Hoe het daar komt |
| --- | --- | --- |
| Bouwen volgens vastgelegde criteria, een review verwerken | Opus, medium | de sessie zelf |
| Criteria en beslispunten schrijven | Opus, high | skill `ronde-criteria` |
| Een fysisch of numeriek model ontwerpen; een vastgelopen fysicatest; numerieke instabiliteit | Fable, high | subagent `fysica-ontwerper`, één afgebakende vraag |
| Blind tegenlezen vóór de pull request | Opus, high | subagent `tegenlezer` |
| Schermafdrukken, probes over veel patiëntnummers, opmaak, herhalend testwerk | Sonnet, medium | subagent `uitvoerder` |

**Fable zonder vragen, met een grens.** Je zet `fysica-ontwerper` zelf in als een van deze geldt, hooguit **twee keer
per subdoel**:
- dezelfde fysica- of numerieke test faalt na twee echte pogingen met elk een andere verklaring;
- de simulatie is numeriek instabiel (energie neemt toe, XPBD explodeert, trillen, tunneling) en één poging hielp niet;
- je ontwerpt het fysisch model van een nieuw mechanisme in een OK-ronde (10, 11, 12) of van de kalibratie;
- een wijziging raakt meer dan één package in hun API, of het runlog-, replay- of exportformaat.

Noem elke inzet in de pull request onder "Modelwissels", met de vraag en wat het opleverde. Het resultaat van een
subagent is een voorstel: jij voert het uit en bewijst het met tests.

**Nooit Fable voor**: gewone implementatie volgens een vastgelegd plan, een enkele falende test, of uit gewoonte.

**Meer nodig dan de grens, of de hele sessie op een ander model?** Dat beslist de gebruiker. Je wisselt je eigen model
niet. Pauzeer en stuur één bericht in deze vorm, en wacht op "ja" of "nee":

```
Modelwissel voorstellen
- Wat: <de afgebakende vraag of taak>
- Waarom: <welke regel hierboven, met het bewijs: testnaam, foutmelding, aantal pogingen>
- Hoe: een derde keer fysica-ontwerper, of /model voor de hele sessie
- Verwacht verbruik: klein / middel / groot (Fable verbruikt ongeveer 2 tot 5 keer zoveel als Opus)
- Zonder wissel: <wat je anders doet>
```

Geen antwoord, of de sessie draait zonder toezicht: werk door op wat zonder wissel kan, en zet het voorstel onder
"Open escalaties" in de werkstand. Vraag nooit twee keer in dezelfde sessie om hetzelfde. Zet de gebruiker de sessie
zelf met `/model` op een ander model, dan geldt zijn keuze voor die sessie (Fable op effort High, niet Max: Max kost
een veelvoud voor nauwelijks betere uitkomsten); leg vóór het wisselen de stand vast in de werkstand.

**Wat je de fysica-ontwerper meegeeft.** Eén vraag, de testnaam of probe met de uitvoer, de bestanden die ertoe doen
en wat je al geprobeerd hebt. Geen "kijk eens naar de OK". Zijn antwoord is een voorstel: jij voert het uit en bewijst
het met de tests; noteer in de werkstand wat hij vond.

**Verbruik.** Je ziet het verbruik van het account niet. Vraag de gebruiker bij het begin van een grote ronde hoe het
weekverbruik staat (`/usage`); staat het boven ongeveer 70 %, stel dan voor de ronde op te knippen. Richtlijn: niet
meer dan een kwart van het weekbudget naar Fable, zodat beide sporen de week halen.

## Commando's

```bash
pnpm install
pnpm test        # Vitest: register, engine, scenario's, scoring, web-logica (zonder de zware bestanden)
pnpm test:zwaar  # Vitest: de zware analyse- en replaybestanden (lijst in vitest.zwaar.ts); eigen CI-stap
pnpm lint        # ESLint
pnpm typecheck   # TypeScript strict
pnpm build       # dist/dienstsimulator.html (één bestand)
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node e2e/run.mjs   # end-to-end op de build
pnpm check       # alle vijf hierboven, met een korte samenvatting (--snel: zonder build en end-to-end)
pnpm stand       # open pull requests, CI, reviews en stapels van beide sporen
```

Hulpscripts voor het afstellen staan in `scripts/dev/`, met een overzicht per ronde in `scripts/dev/README.md`.
Draai ze met `npx vite-node scripts/dev/<naam>.ts` vanuit de projectmap. Een nieuw script zet je onder je eigen
spoor in die README, niet hier.

## Structuur

| Pad | Inhoud |
| --- | --- |
| `packages/parameters` | Register en profielen |
| `packages/physio-engine` | Fysiologie L0–L5 zonder DOM; meet-, alarm- en labmodel |
| `packages/scenario` | Scenarioschema, runner, runlog, replay |
| `packages/scoring` | Herkenning van handelingen, score, debrief |
| `apps/web` | React-app (IC, MDO, OK met Three.js, lab, review, register) |
| `content/` | Scenario's en voorbeeldruns als data |
| `docs/` | Plan, aannames, open vragen, richtlijnen, verslagen, schermafbeeldingen |

## Taal

UI, scenario's en documentatie in het Nederlands; code en codecommentaar in het Engels.
