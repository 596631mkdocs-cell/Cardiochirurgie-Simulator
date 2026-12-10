# Werkstand van het overleg

De chat waarin de gebruiker de twee bouwsporen aanstuurt. Die chat bouwt geen modelcode. Een nieuwe overlegchat
begint hier: lees dit bestand, draai `pnpm stand` (skill `stand`) en ga verder. Werk dit bestand bij als er iets
verandert aan wat op de gebruiker wacht, via een pull request met alleen docs.

Bijgewerkt: 10 december 2026, 20:45 (reviewstrategie).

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

## Tijdelijk besluit van de gebruiker (3 december, zolang het extra tegoed loopt)

De bouwchats kregen op 3 december een afrondprompt. Zolang het extra tegoed loopt, geldt:

- **Stapelen mag verder dan de stapelregel.** Wat hieronder per chat staat, telt niet als overtreding. Elk subdoel een
  eigen branch en pull request, met de vorige als basis. Samenvoegen doet alleen het overleg, van onder naar boven.
- **Twee tegenlezingen** bij elke inhoudelijke pull request (modelgedrag, fysica, scoring, analyse, formaat): de
  tegenlezer (Opus) en dezelfde subagent met model Fable, blind voor elkaars bevindingen, met een mutatieproef per
  criterium. Lukt Fable niet: twee keer de tegenlezer, en dat staat in de pull request.
- **Beslispunten:** voor wat een chat nu bouwt, geldt het voorstel van de bouwer, vastgelegd als besluit van 3 december.
- **Per chat:**
  - **8c (#49):** gaat voor; draait de analyse r6bA4 en `prioriteit.md` opnieuw, zodat `main` weer groen wordt (17
    registerwaarden van 11.1). Daarna een meting (alleen docs en scripts): waarom de replay op Node 24 anders uitkomt
    dan op Node 22.
  - **OK:** bouwt 11.2a en 11.2b, gestapeld op #51, zonder op review R11.1 te wachten (akkoord met de vijf voorstellen).
    Verschijnt Review R11.1, dan eerst dat herstel vanaf `main`.
  - **IC 17.1 (#50):** twee kleine herstellingen, daarna de criteria van 17.3 (17.3a–d) met een ECG-prototype van de
    fysica-ontwerper. 17.3 nog niet bouwen.
  - **IC 15.1:** bouwt 15.1 gestapeld op #50, vóór ronde 14 (beslispunt 4 van 15.1).
  - **6b (#53):** doet alsnog beide tegenlezingen, schrijft de criteria van 6b-A.5 en 6b-A.6 en bouwt 6b-A.6 (alleen
    scripts en docs; model en register blijven gelijk). 6b-A.5 niet bouwen.
  - **UI:** maakt af wat loopt; U4 begint na #49; van het IC-scherm af tot 15.1 is samengevoegd.
- **Nummerblokken:**
  - ronde 17: A470–A479 en A510–A529, V360–V369 en V380–V389;
  - 6b: A480–A481, daarna A432–A449, en V319–V349;
  - ronde 15: A490–A509 en V370–V379;
  - 8c: A570–A579 en V357–V359;
  - ronde 12: A320–A339 en V270–V279.
- **Reviews door Astra, per stapel, in deze volgorde:** R11.1 (achteraf, #46) → #50 met 15.1 → #53 → 11.2a met 11.2b.
- **OK leest mee met 15.1:** zodra de pull request van 15.1 er is, leest het OK-spoor het taakcontract mee (de klok en
  de taakwachtrij raken straks ook de OK).

## Stand van de sporen (10 december, 00:10)

- `main`: #53 (6b-A.4), #65 (6b-A.6), #56 (8c), #68, #66 (OK 11.2a), #69 (OK 11.2b), #60 (OK 12.1 meting), #71 en #73
  (testconfiguratie) zijn samengevoegd. #66 en #69 zijn door de gebruiker samengevoegd vóór een review van Astra; de
  review "Review R11.2" komt achteraf en is nog niet verschenen.
- **Nieuwe testopzet (#73):** `pnpm test` slaat de zware analyse- en replaybestanden over (lijst in `vitest.zwaar.ts`);
  `pnpm test:zwaar` draait ze apart, ook als eigen CI-stap. Reden: Vitest meldde `Timeout calling "onTaskUpdate"` bij
  bestanden van meer dan 60 s. Alle tests slaagden, maar de run faalde. Bouwchats halen `main` binnen voor deze config.
  Valt de zware stap zelf op die time-out, dan is het voorstel `dangerouslyIgnoreUnhandledErrors` alleen in
  `vitest.zwaar.config.ts`; dat beslist de gebruiker.
- Open, met de volgende stap:
  - #50 IC 17.1: B2 (getypte 0,09 blijft niet staan na een tweede stand-by) is nog open; de IC-chat repareert dat. Het
    overleg speelt daarna na in Chromium en zet dan het akkoord.
  - #59 IC 15.1 en #67 IC 17.3 (criteria): gestapeld op #50. Review R15.1 (#61) nog niet verwerkt.
  - OK: `/ronde-criteria 11.3`. UI: stap 2 (CSS samenvoegen).
- Elke pull request die het register uitbreidt, maakt `main` na het samenvoegen weer rood op `r6bA4.test.ts` en
  `prioriteit.test.ts`; de 6b-chat draait die dan opnieuw.
- Open besluit met standaard: V320 (vragenlijst R6-4 met vast venster). Standaard: nu niets doen.

## Reviewwachtrij

Eén overzicht van de externe reviews (CLAUDE.md, "Review naar gewicht"; skill `review-plannen`). Bovenaan staat wat
nu aan de beurt is. Prioriteit: blokkerend, belangrijk, uitstelbaar.

| | Review | Spoor | PR en commit | Type | Prioriteit | Model | Reasoning | Afhankelijk van | Blokkeert | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | R11.2 (11.2a en 11.2b, achteraf) | OK | #66 en #69, diff `c9a153e`..`f765dfd` | R2, bundel | blokkerend | Astra | High | – | de bouw van 11.3 | 10 dec: prompt gegeven; wacht op Codex |
| 2 | RH R15.1 (issue #61) | IC | #59, `46ffe1c` | RH | blokkerend | het overleg zelf | – | CI van #59 groen | samenvoegen van #59 | wacht op de IC-chat (CI rood); daarna speelt het overleg B1 na |

Waarom R11.2 R2 High en geen R3: een snede, een greep en de naald op de rand zijn nieuwe mechanismen in het bestaande
quasi-statische kussen van 11.1, geen nieuw model. Twee gestapelde pull requests in dezelfde module: één bundel. Van
de 23.762 toegevoegde regels van #66 zijn er ruim 20.000 een gegenereerd JSON-bestand; de opdracht sluit dat uit.

Verwerkt en in `main` (de issues mogen dicht): R2.9, R6b-A.1, R6b-A.2, R10.0, R6b-A.3, R8c, R6b-A.4, R8c.3, R11.1,
R17.1.

## Evaluatie reviewstrategie

Vanaf 10 december, de eerste tien externe reviews. De verdeling over modellen en reasoning is een voorlopige
hypothese; pas haar pas na tien reviews aan, met de reden. Verzin geen ontbrekende gegevens: "onbekend". Steekproef:
twee keer (één R1, één R2) dezelfde commit nog eens, blind, één niveau hoger.

| Datum | Review | Type | Model en reasoning | Duur | Verbruik | Bevindingen (blok./bel./klein) | Niet door de tegenlezer gevonden | Escalatie | Herstelwerk | Achteraf ontdekt |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |

## Wat op de gebruiker wacht

1. **Speelmoment IC V1 (2 dec):** feedback verwerkt in `docs/speelmomenten/2026-12-02-ic-V1.md`, met een voorstel voor
   ronde 17 (de patiënt aan bed) en drie beslispunten: wat binnen R2, bronnen voor beelden en geluid, het ECG.
2. **Fysicachat:** quasi-statisch of XPBD voor ronde 11, en het afstelsubdoel in 6b-A. Tot dan bouwt het OK-spoor niet.
3. **Codex:** de review die bovenaan de reviewwachtrij staat, met de prompt die het overleg gaf.
4. **Vragenlijst R6-1**: nog niet uitzetten. **Issue #10**: nog niet doorgenomen.
5. **Twee tegenlezingen (besluit 3 december).** Elke inhoudelijke pull request krijgt nu een tegenlezing door Opus én
   door Fable. Fable is het duurste deel van de interne controle, en of de tweede lezing iets vindt wat de eerste en
   de reviewer missen, is niet gemeten. Voorstel: één tegenlezing (Opus) als standaard; de tweede (Fable) alleen bij
   R3. De evaluatie hierboven laat zien of dat iets kost. *Kies je niets:* het besluit van 3 december blijft gelden
   zolang het extra tegoed loopt.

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
