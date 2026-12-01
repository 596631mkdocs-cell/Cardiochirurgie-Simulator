# Werkstand van het overleg

De chat waarin de gebruiker de twee bouwsporen aanstuurt. Die chat bouwt geen modelcode. Een nieuwe overlegchat
begint hier: lees dit bestand, draai `pnpm stand` (skill `stand`) en ga verder. Werk dit bestand bij als er iets
verandert aan wat op de gebruiker wacht, via een pull request met alleen docs.

Bijgewerkt: 1 december 2026 (10.0 en 10.1 in `main`; de end-to-endcontrole van L6/L7 hersteld), daarvoor 30 november
2026, 23:15.

## Wat het overleg doet

- Leest wat de bouwers opleveren (rondebestand, pull request, review-issue) en adviseert per beslispunt.
- Geeft de gebruiker per bouwchat één korte opdracht, meestal een skill: `/ronde-criteria`, `/ronde-bouw`,
  `/review-verwerken`.
- Bouwt voor een speelmoment `dist/dienstsimulator.html` van de branch van de pull request en stuurt het bestand.
- Voegt pull requests samen met `scripts/werk/samenvoegen.mjs` (CLAUDE.md, "Samenvoegen"), zonder het te melden.
- Onderhoudt de werkwijze (`CLAUDE.md`, `AGENTS.md`, skills, `scripts/werk/`) in eigen pull requests met alleen docs
  en scripts.
- Draait op Opus, effort medium. Fable is hier alleen nodig voor het ontwerp van de werkwijze zelf of een lastig
  oordeel over fysica; de gebruiker kiest dat dan voor één vraag.

## Stand van de sporen

- **OK:** 10.0 en 10.1 (#8, met hertoets en akkoord) staan sinds 1 december in `main`. **Speelmoment 10.1
  (30 nov):** de bediening is prima, maar de huid reageert nog onvoldoende realistisch op de naald. Besluit van de
  gebruiker: eerst ronde 11 (weefsel), daarna 10.2 en 10.3. Volgende: 11.1.
- **IC:** 6b-A.3 (#26) en 8c.1 (#25) staan in `main`, allebei zonder review door Astra. Volgende: 6b-A.4 (criteria),
  8c.2 (criteria staan op `ronde-8c-2-wat-als`, nog op de oude basis).
- **UI:** U0 klaar. Volgende: U1 (basis en startmenu).

## Wat op de gebruiker wacht

1. **Astra, achteraf:** review van #26 (6b-A.3) en #25 (8c.1), al in `main`. Effort "zeer hoog", niet max.
2. **Vragenlijst R6-1 (casussen V2 en V7)**: nog niet uitzetten; de voorspelling kan tot het einde van 6b-A
   veranderen (6b-A.3 raakte V6).
3. **Issue #10** (planning van de menselijke inbreng): nog niet doorgenomen.
4. **IC-beslispunt PaCO2 bij shunt in V6** (werkstand IC, punt 0): zonder keuze blijft het zo.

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
