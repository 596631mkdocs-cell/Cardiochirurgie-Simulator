# Werkstand van het overleg

De chat waarin de gebruiker de twee bouwsporen aanstuurt. Die chat bouwt geen modelcode. Een nieuwe overlegchat
begint hier: lees dit bestand, draai `pnpm stand` (skill `stand`) en ga verder. Werk dit bestand bij als er iets
verandert aan wat op de gebruiker wacht, via een pull request met alleen docs.

Bijgewerkt: 28 december 2026, ronde 06:00 UTC (#134, OK 10.3a, open en in de wachtrij; #129 meldt bij GitHub een conflict met main); eerder 28 december (R10.2-herstel #131 en R18-herstel #132 in `main`, #132 nagespeeld door het overleg; U8a-speelmoment klaargezet); eerder 27 december (R15.2a-herstel #126 in `main` en nagespeeld; reviews R10.2 (#124) en R18 (#122) binnen; criteria 10.3 en U8 in `main`).

## Wat het overleg doet

- Leest wat de bouwers opleveren (rondebestand, pull request, review-issue) en adviseert per beslispunt.
- Geeft de gebruiker per bouwchat één korte opdracht, meestal een skill: `/ronde-criteria`, `/ronde-bouw`,
  `/review-verwerken`.
- Bouwt voor een speelmoment `dist/dienstsimulator.html` van de branch van de pull request en stuurt het bestand.
- Voegt pull requests samen met `scripts/werk/samenvoegen.mjs` (CLAUDE.md, "Samenvoegen"), zonder het te melden.
- Plant de externe reviews (skill `review-plannen`): reviewtype, model en reasoning, de wachtrij hieronder, en de
  Codex-prompt zodra een review aan de beurt is, zonder dat de gebruiker erom vraagt.
- Onderhoudt de werkwijze (`CLAUDE.md`, `AGENTS.md`, skills, `scripts/werk/`) in eigen pull requests met alleen docs
  en scripts.
- Draait op Opus, effort medium. Fable is hier alleen nodig voor het ontwerp van de werkwijze zelf of een lastig
  oordeel over fysica; de gebruiker kiest dat dan voor één vraag.

## Besluit van 17 december: meldingen en statusvorm

De gebruiker vond de meldingen onduidelijk (wanneer is zijn input nodig?) en de status minder overzichtelijk dan
vroeger. Besloten:
- De geplande ronde (elke drie uur, frequentie blijft) volgt de skill `ctc-overleg-ronde` en voor de tijdlijn
  `ctc-r2-tijdlijn`; zonder Visualizer staat de tijdlijn als tekst, per spoor één regel.
- Elke melding begint met "Jij bent aan zet: N punt(en)." en daarna "Wat nu van jou nodig is": genummerd, per punt
  de chat of Codex, model en effort, en de prompt. Kort en krachtig; geen uitleg van wat het overleg deed. Een punt
  dat nog openstaat komt terug met "(nog open)".
- Later op 17 december (18:35): de status staat voortaan op de pagina Stand R2 (artifact
  https://claude.ai/artifact/66NiZK4JPc14cRoQa7hV59), niet alleen inline; werk die elke ronde bij. In de chat staat
  alleen "Jij bent aan zet" met de prompts, en hooguit twee zinnen over wat veranderde.
- Lees bij elke status eerst alle chats in het claude.ai-project (`recent_chats`): een chat die al voor een subdoel
  loopt, krijgt geen nieuwe prompt en staat op de pagina onder "Loopt al". Van bouwchats is vaak alleen de titel en
  het tijdstip te lezen; Claude Code-sessies zijn niet direct te lezen en volgen uit branches, pull requests,
  issues en de werkstanden.
- Een geplande ronde mag geen scheduled task aanmaken (dat vraagt goedkeuring). Kan een spoor door, dan staat de
  prompt voor die bouwchat als punt in de melding.

## Besluit van 10 december: terug naar de gewone regels

Het extra tegoed is op; de gebruiker zit weer op het gewone Max-abonnement. Het tijdelijke besluit van 3 december
vervalt:
- de stapelregel uit `CLAUDE.md` geldt weer (hooguit één subdoel verder, twee open pull requests: alleen criteria);
- **één tegenlezing** (de subagent `tegenlezer`, Opus); een tweede, blinde lezing met Fable alleen bij R3;
- beslispunten gaan weer langs de gebruiker, gebundeld.

Wat blijft: de **nummerblokken** die toen zijn uitgedeeld, zodat geen nummer dubbel wordt:
- ronde 17: A470–A479 en A510–A529, V360–V369 en V380–V389;
- 6b: A480–A481, daarna A432–A449, en V319–V349;
- ronde 15: A490–A509 en V370–V379;
- 8c: A570–A579 en V357–V359;
- ronde 12: A320–A339 en V270–V279.

## Stand van de sporen (28 december)

- 28 dec: `main` `68eb844`. #131 (R10.2) en #132 (R18) samengevoegd. Open: #129 (U8a, wacht op speelmoment gebruiker) en #130 (U8c-criteria). Een geplande ronde mag geen bouwsessies starten (auto-modus weigert create_trigger): prompts voor OK 10.3a (`/ronde-bouw 10.3a`, voorstellen gelden) en IC 15.3-criteria staan op de pagina Stand R2.

- `main` `ed8f5fd`, geen open pull requests.
- **OK:** eerst de review R10.2 verwerken (#124: B1 en B2 blokkerend). Criteria 10.3 staan in `main` (#125), met drie
  beslispunten voor de gebruiker; zonder keuze gelden de voorstellen. Bouwen van 10.3 pas na het herstel; daarna het
  speelmoment van 10.2.
- **IC:** R15.2a is hersteld (#126). Volgende: review R18 verwerken (#122: B1 en B2 blokkerend; B2: een opgeslagen proxy
  ontvangt de persoonlijke sleutel). Tot dat herstel geen echte sleutel in de app invullen.
- **UI:** criteria U8 staan in `main` (#123); volgende is U8a bouwen. De drie beslispunten zijn klein: de voorstellen gelden.
- **Nieuw nummerblok voor ronde 15** (het oude is op): A530–A549 en V340–V348 (V340–V348 komt uit het blok van 6b).
- `pnpm test` slaat de zware analyse- en replaybestanden over (`vitest.zwaar.ts`); `pnpm test:zwaar` draait ze apart.
- Open besluit met standaard: V320 (vragenlijst R6-4 met vast venster). Standaard: nu niets doen.

## Reviewwachtrij

Eén overzicht van de externe reviews (CLAUDE.md, "Review naar gewicht"; skill `review-plannen`). Bovenaan staat wat
nu aan de beurt is. Prioriteit: blokkerend, belangrijk, uitstelbaar.

| | Review | Spoor | PR en commit | Type | Prioriteit | Model | Reasoning | Afhankelijk van | Blokkeert | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | R11.2 (11.2a en 11.2b, achteraf) | OK | #66 en #69; herstel in #92, `main` `c7220cc` | R2, bundel | afgehandeld | Astra | High | – | – | 14 dec: de OK-chat verwerkte alle elf bevindingen (issue #85), de gebruiker voegde #92 samen om 15:10 UTC, vóór mijn akkoord. Hercontrole door het overleg op `main` (14 dec): de herstel-tests B1, B3, B6, B7, B8, B9, B10, B11 slagen. B6 faalt zonder herstel op `c0b2ef6` met een echte uitkomst (−0,115 mm waar ≥ 0,1 verwacht); B1 en B8 zijn alleen door de tests van de bouwer gedekt (op `c0b2ef6` ontbreken hun helpers, dus geen eigen falende proef). Een tweede OK-chat verwerkte dezelfde review op `claude/dazzling-johnson-j9c1nk` zonder PR: dubbel werk, niet gebruiken |
| – | RH R15.1 (issue #61), achteraf | IC | #59, in `main` als `4af1913` | RH | afgehandeld | het overleg zelf | – | – | – | 26 dec: hercontrole van B1 (blokkerend) op `main`: de 93 tests van `dienst.test.ts` en `ronde15.test.ts` slagen; zonder het herstel (`setLast` uit `openDienstDebrief`) faalt de B1-test, de debrief krijgt dan de voorbeeldrun in plaats van de eigen run. Alleen met Vitest nagespeeld, niet in Chromium |
| 2 | R17.3a (twaalf afleidingen uit het model), achteraf | IC | #80, samengevoegd als `f2a570e`; herstel #99, `main` `fbc2f1a` | R3 | afgehandeld | Astra 6.3 | High | – | – | 16 dec: de IC-chat verwerkte B1–B7 (issue #91, #99). Hercontrole door het overleg: de 34 herstelproeven falen op `main` zonder herstel met echte uitkomsten (B1 142,49 i.p.v. 155,30; B5 +0,97 i.p.v. −0,67; B4 uitzondering; B2, B3, B6 rood) en slagen op de branch; akkoord geplaatst, V380 blijft een vraag voor de chirurg |
| – | R15.2a (urgentie, deadline, gevolg; de telefoon), achteraf | IC | #110; herstel #126, `main` `ed8f5fd` | R2, herstel RH | afgehandeld | Astra | onbekend | – | – | 27 dec: issue #113 verwerkt in #126 (samengevoegd 17:24 door de gebruiker, vóór de hercontrole). Hercontrole door het overleg: de B1-, B2- en B4-tests falen zonder herstel (4 en 6 rood) en slagen op `main` (51/51) |
| – | R11.4 (andere weefsels, achteraf) | OK | #98; herstel #112, `main` `7746f3e` | R2 | afgehandeld | Astra 6.3 | High | – | – | 17 dec: issue #108, B1 blokkerend (een aortasteek hing van de beeldsnelheid af). De OK-chat verwerkte B1–B6 en B8 in #112; hercontrole door het overleg: de twee B1-tests rood op `main` zonder herstel (bij 120 Hz `[0, 1, 'lekt']` waar de andere snelheden `[1, 0, 'lekt']` geven), groen met herstel; akkoord geplaatst en samengevoegd. Geen R3-hercontrole. V279 (welke uitkomst fysisch juist is vlak onder de grens) blijft open. 10.2 kan bouwen |
| 4 | R11.3 (gaten die lekken) | OK | #93, `ec85a48`; herstel #105 `262136b` | R2 | afgehandeld | Astra 6.3 | High | – | – | 16 dec: issue #104 (B1–B6, geen blokkerende; advies eerst herstellen). De OK-chat verwerkte alles in #105; hercontrole door het overleg: de herstelproeven falen op `main` zonder herstel (7 rood) en slagen erop; akkoord geplaatst en samengevoegd. V261 blijft een vraag voor de chirurg |
| – | R18 (MDO-feedback, taalmodel-adapter), achteraf | IC | #102, in `main` als `caf3b78` | R2 | blokkerend | Astra 6.3 | Medium | – | 15.2b | 27 dec: issue #122, B1 en B2 blokkerend, B3–B6 belangrijk; IC-chat `/review-verwerken R18` |
| 1 | R10.3a (pincet drukt op de snede, tafel, te hard is een fout) | OK | #134, `2a8b6f4` (basis `a3ca412`) | R2 | blokkerend | Astra | High | – | 10.3b | 28 dec: nieuwe contactoplosser en meerdere mechanismen (tafel, grens, rekentijd), dus High; de bouwer stelt R2 voor. Atrium met open pincet haalt de 4 ms niet (4,70 ms): bekend in de PR. Codex-prompt op de pagina Stand R2 |
| – | R10.2 (naald opvangen en overgeven met het pincet), achteraf | OK | #116, in `main` als `5df9a04` | R2 | blokkerend | Astra 6.3 | High | – | bouwen van 10.3 | 27 dec: issue #124, B1 en B2 blokkerend, B3–B7 belangrijk, B8–B9 klein; OK-chat `/review-verwerken R10.2` |

Waarom R11.2 R2 High en geen R3: een snede, een greep en de naald op de rand zijn nieuwe mechanismen in het bestaande
quasi-statische kussen van 11.1, geen nieuw model. Twee gestapelde pull requests in dezelfde module: één bundel. Van
de 23.762 toegevoegde regels van #66 zijn er ruim 20.000 een gegenereerd JSON-bestand; de opdracht sluit dat uit.

Waarom R17.3a R3 High: een nieuw fysiologisch tekenmodel (`ecg12.ts`, één hartvector voor twaalf afleidingen), de
slagregels van de monitor (`beatPlan`) verhuizen naar de engine, en K6 verandert van beloop (42 van 42 vrijgestelde
runs). Dat raakt engine, monitor en content; geen Extra High: er is geen eerdere review die dit onderdeel miste. De
opdracht sluit `docs/kalibratie/R6bA4-gevoeligheid.json` (177.000 regels, gegenereerd) en de referentie-JSON uit.

Waarom R11.3 R2 High: een drukproef, blijvende oprekking en piek per gat zijn nieuwe mechanismen in het bestaande quasi-statische kussen (11.1/11.2), geen nieuw model; meerdere mechanismen en numeriek subtiele grenzen (les 16, 26) vragen High. De opdracht sluit gegenereerde bestanden en tests als hoofdlezing uit; `or.json` telt wel.

Waarom R10.2 R2 High (eerst Medium): drie mechanismen (dubbele greep, glippen, vallen) met een volgorde binnen de vaste
stap; in dezelfde module vond R11.4 een blokkerende fout die van de beeldsnelheid afhing.

Verwerkt en in `main` (de issues mogen dicht): R2.9, R6b-A.1, R6b-A.2, R10.0, R6b-A.3, R8c, R6b-A.4, R8c.3, R11.1,
R17.1.

## Evaluatie reviewstrategie

Vanaf 10 december, de eerste tien externe reviews. De verdeling over modellen en reasoning is een voorlopige
hypothese; pas haar pas na tien reviews aan, met de reden. Verzin geen ontbrekende gegevens: "onbekend". Steekproef:
twee keer (één R1, één R2) dezelfde commit nog eens, blind, één niveau hoger.

| Datum | Review | Type | Model en reasoning | Duur | Verbruik | Bevindingen (blok./bel./klein) | Niet door de tegenlezer gevonden | Escalatie | Herstelwerk | Achteraf ontdekt |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 11 dec | R11.2 | R2, bundel | Astra High | onbekend | onbekend | 3 blokkerend, 6 belangrijk, 2 klein | onbekend (de bouwer noemt in de PR geen tegenlezing met aantallen) | geen | alle 11 verwerkt in #92 (14 dec) | – |
| 14 dec | R17.3a | R3 | Astra 6.3 High | onbekend | onbekend | 0 blokkerend, 6 belangrijk, 1 klein | onbekend | geen | volgt (IC-chat) | – |
| 27 dec | R10.2 | R2 | Astra High | onbekend | onbekend | 2 blokkerend, 5 belangrijk, 2 klein | onbekend | geen | volgt (OK-chat) | – |
| 27 dec | R18 | R2 | Astra, reasoning onbekend | onbekend | onbekend | 2 blokkerend, 4 belangrijk | onbekend | geen | volgt (IC-chat) | – |
| 17 dec | R15.2a | R2 | Astra, reasoning onbekend | onbekend | onbekend | 0 blokkerend, 3 belangrijk, 1 klein | B1, B3 en B4 (de review noemt ze als niet gedekt door de tegenlezing) | geen | volgt (IC-chat) | – |

## Wat op de gebruiker wacht

1. **OK-chat starten:** `/review-verwerken R10.2`.
2. **IC-chat starten:** `/review-verwerken R18`.
3. **Beslispunten 10.3** (drie; zonder keuze gelden de voorstellen).
4. **UI-chat starten, mag wachten:** U8a bouwen.
5. **Zonder haast:** de probe van ronde 18 (pas na het herstel van B2; zie `docs/sporen/ic-18.md`); vragenlijst R6 nog
   niet uitzetten; issue #10 nog niet doorgenomen.

## Staat open, zonder haast

- `docs/tijdpad-R2.md` noemt de subdoelen 10.0 (herstel) en 10.4 (hand en richting) nog niet.
- De releasenaam in de app, `README.md` en `docs/test-report.md` noemen nog R2.9; dat raakt beide sporen.
- `docs/werkplan.md` beschrijft de werkwijze van vóór de skills en de modelroutering.
- Bescherming van `main` op GitHub (vraagt GitHub Pro of het Student Developer Pack); tot dan bewaakt de hook.
- K3 als extra casus; canulatie (ronde 13) wacht op een chirurg die de procedurekaart beoordeelt.
- Procedurekaart voor knopen (MMCTS, tutorial 1671) vóór ronde 12.

## Nog niet in het echt gezien

- Of een nieuwe sessie op Opus start (`.claude/settings.json`), of de stand bij de start verschijnt (hook), of de
  skills als commando werken, en wat de subagent `tegenlezer` vindt. De eerste nieuwe bouwchats laten dat zien;
  noteer hier wat niet werkte.
- Of een hele bouwsessie op Fable beter is dan Opus met `fysica-ontwerper`: uit de reviews van 10.0 (Fable) en
  6b-A.2 (Opus) valt het niet af te leiden.

## Na R2

De gebruiker wil R2 zo snel mogelijk af hebben en daarna de hele werkwijze doorlichten: waar zit winst. Verzamel
daarvoor onderweg in dit bestand wat stroef liep (korte regels, met datum), zodat die doorlichting op feiten rust.

- 29 nov: twee OK-chats werkten zonder het te weten op dezelfde branch; GitHub weigerde de tweede push.
- 29 nov: PR's werden samengevoegd voordat hun review was verwerkt (#6, #9); daarna samenvoegen door het overleg.
- 29 nov: Codex-limiet drie keer op in een paar uur door reviews op effort max.
- 29–30 nov: een bouwchat bleef uren stil zonder push; nieuwe berichten wachten tot de huidige stap klaar is.
- 30 nov: een bouwchat draaide op Haiku voor meetkundig zwaar werk.
- 30 nov: #26 en #25 zijn samengevoegd zonder review door Astra (vanaf het account van de gebruiker); de review komt
  nu achteraf.
- 30 nov: een merge van `main` in #8 na het akkoord maakte het akkoord ongeldig; het moest opnieuw.
- 30 nov: end-to-endcontrole 10.1 L6/L7 eist meer dan 300 beelden en faalt op een tragere runner (275).
- 30 nov: `pnpm stand` zegt nog "Samenvoegen doet de gebruiker op GitHub"; dat is het overleg.
- 1 dec: #8 kwam in `main` terwijl de CI op #8 rood stond (twee keer, 275 en 289 beelden). De branch van #27 (alleen
  docs) was op #8 gebouwd en was op een snellere runner groen (390 beelden); met #27 kwamen 10.0 en 10.1 mee.
- 1 dec: de drempel van 300 beelden is weg: de controle toetst de tijd die de beelden beslaan (les 30). Ze viel drie
  keer rood (30 nov, 06:45, 21:45 en 22:09 UTC) voordat ze werd hersteld; de eerste keer werd ze na een nieuwe push
  vanzelf groen.
- 2 dec: #31 (8c.2) is samengevoegd vóór de review van Astra; derde keer na #25 en #26.
- 2 dec: 6b-A.4 lag een nacht gebouwd zonder pull request.
- 7–8 dec: #50, #59, #60 en #67 stonden na #53 en #62 een dag in conflict met `main`; de bouwchats pushten niet.
- 9 dec: #66 (11.2a) is samengevoegd vóór de review van Astra; vierde keer na #25, #26 en #31.
- 9 dec: #66 en #69 zijn vóór de review van Astra samengevoegd (de vierde keer); de review
  komt dan achteraf.
- 9 dec: de CI van `main` was rood door een Vitest-time-out (alle tests groen). Meer en minder workers (#71, #72)
  losten het niet op; splitsen van de zware tests (#73) is de oplossing. Kostte een halve dag.
- 10 dec: #59 (15.1) is samengevoegd vóór de hercontrole van B1; vijfde keer. De hercontrole komt achteraf.
- 11 dec: #80 (17.3a, R3) is door de gebruiker samengevoegd vóór de review van Astra, de vijfde keer (na #66, #69, #59 en #62); de review komt achteraf.
- 17 dec: de geplande overlegronde kon geen bouwsessies starten (create_trigger vraagt in een geplande run goedkeuring); beide sporen stonden een dag stil. Elke ronde opent een eigen chat: veel chats. Meldingen waren niet duidelijk genoeg over wat de gebruiker moest doen; vorm aangepast (besluit 17 december).
- 17 dec: het overleg gaf om 18:30 prompts voor 10.2 en #102 terwijl daarvoor al chats liepen ("Ronde 10.2 bouwen", "PR #102 merge en check"); het had de projectchats niet gelezen. Vanaf nu elke ronde.
- 17 dec: #117 (wat #111 had en #110 mist: A1 gevolg na ophangen, A2 vervallen telefoontje, A3 gesprek op dienstende) is door het overleg samengevoegd als R1 met groene CI en nagespeelde tests (21:20 UTC).
- 17 dec: 15.2a is door twee IC-chats tegelijk gebouwd (#110 en #111); #111 is gesloten als dubbel werk. #110 kwam in `main` vóór de review van Astra (zesde keer); de review (#113) vraagt herstel.

- 19 dec: de gebruiker voegde #102 en #116 samen vóór de review; een geplande ronde mag geen sessies starten (create_trigger vraagt goedkeuring), dus IC (R15.2a herstel, sinds 17 dec) en OK (criteria 10.3) wachten op een chat van de gebruiker.
- 26 dec: een week zonder voortgang: alle volgende stappen wachtten op een chat of Codex-opdracht van de gebruiker. De
  hercontrole R15.1 lag sinds 10 december bij het overleg zelf en was blijven liggen.
- 27 dec: #126 is samengevoegd vóór de hercontrole (zevende keer vóór review of hercontrole); achteraf nagespeeld.
