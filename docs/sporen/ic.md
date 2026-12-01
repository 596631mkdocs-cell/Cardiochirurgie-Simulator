# Werkstand IC-spoor

Bijgewerkt: 2026-11-30, na de criteria van 6b-A.4 (Opus 5.5).

## Waar we zijn

- **6b-A.4 (gevoeligheidsanalyse per casus): criteria klaar** op `ronde-6b-A-gevoeligheid` (basis `main` 584b0ba),
  in `docs/rondes/ronde-6b-A.md`. Besloten op 1 december 2026: 1a, 2b (nieuwe vragenlijst R6-2 over V2 en V7 en
  vastlegging v3, in dezelfde PR, volledige review), 3a, 4c (nieuw subdoel 6b-A.5 direct daarna). De proef (alle ~800 waarden, 11 casussen) staat in
  "Eerst zelf gekeken". 6b-A.3 is samengevoegd (PR #26).

- **6b-A.3 (ademprikkel bij hypoxemie): gebouwd** op `ronde-6b-A-ademprikkel` (basis `main` e572d7c), besluiten 1b
  en 2a. Snel en oppervlakkig ademen onder de PaO2-drempel bij gelijk ademminuutvolume; alleen V6 verandert (39 runs),
  nulmeting r6bA3, `ENGINE_VERSION` 0.6.0, A419–A421, V311–V312. Verslag: `docs/verslag-ronde-6b-A.md` (deel 6b-A.3).
  PR https://github.com/596631mkdocs-cell/Cardiochirurgie-Simulator/pull/26 (volledige review door Astra). Ontwerp door
  `fysica-ontwerper` (één inzet). Tegenlezing T1–T5 verwerkt (A422, V313).

- Rondes 1–6 zijn klaar. Ronde 6b-B (kalibratie met de vragenlijst) wacht op de ingevulde vragenlijst. De geldende
  vastlegging van de voorspelling is nu v2 (`docs/kalibratie/R6-modelvoorspelling-v2.json`, zie hieronder).
- De gebruiker koos de inhoud van **ronde 6b-A**: alle vier subdoelen, in de volgorde van `docs/tijdpad-R2.md`.
- **PR #5 (6b-A.1) is samengevoegd** in `main`. PR #6 (6b-A.2) heeft nu `main` als basis.
- **Review R6b-A.2 (issue #14) verwerkt:** B1–B6 hersteld, elk eerst als falende test; het bijeffect van de
  reflexgrens is vastgelegd (A418, V308). Rode CI van PR #6 hersteld: een race in de e2e-test, niet door 6b-A.2.
  `pnpm check` groen: 1033 tests, e2e 242/242. De nulmeting r6bA2 is ongewijzigd. Antwoord per punt in issue #14.
- **6b-A.1 (coëfficiënten naar het register):** samengevoegd (PR #5, na verwerking van review R6b-A.1, issue #7).
- **6b-A.2 (de vier afwijkende effecten):** op `ronde-6b-A-effecten`, PR
  https://github.com/596631mkdocs-cell/Cardiochirurgie-Simulator/pull/6 (basis `main`, volledige review).
  - Besloten: 1a (V7 warmt passief op, de voorspelling is opnieuw vastgelegd; de vragenlijst was nog niet uitgezet),
    2a (DDD: Wenckebach en 2:1) en 3a (bouwen bovenop PR #5).
  - **Afwijking van het plan:** bij de adrenalinebolus werkte een tragere reflex (`baro.tau_hr`) niet. Nu heeft de
    reflex een aparte, kleinere grens voor vertragen bij neonaat en zuigeling (`baro.a_hr_down`). Uitleg in het
    verslag.
  - Nieuwe vastlegging v2: alleen V7-vragen veranderen, en alleen door passief opwarmen (zonder opwarmen is alles
    exact de eerste vastlegging). De eerste vastlegging is ongewijzigd bewaard en in
    `docs/kalibratie/R6-vooraf-vastgelegd.md` als vervangen gemarkeerd.
  - Nieuwe nulmeting r6bA2. De tests van 6b-A.1 (M2, M3) vergelijken daartegen; N7 vergelijkt 6b-A.2 met de nulmeting
    van 6b-A.1.
  - Verslag: `docs/verslag-ronde-6b-A.md`. Aannames A409–A413, vragen V303–V305. `ENGINE_VERSION` 0.5.0.

## Volgende stap

1. **6b-A.4 bouwen** met de skill `ronde-bouw` (beslispunten besloten). Begin met S1 (meetmaten als data,
   gecommit vóór de eerste volledige run) en S11 (nulmeting r6bA3 blijft identiek). De volledige analyse duurt op vier
   kernen ongeveer een uur; draai hem op de achtergrond.
2. Speelmoment: V6 onbehandeld en met high flow (de frequentie stijgt tot boven 30 rond minuut 6 en daalt met zuurstof).
3. 6b-A.4 staat op een branch vanaf `main`; het raakt 8c niet.
4. Daarna de criteria van **6b-A.5** (bevindingen aan de rand, invoer S13 van 6b-A.4).
5. PaCO2 bij shunt in V6 (tegenlezing T1 van 6b-A.3): besloten 30 november 2026, blijft zo (0a).

- **8c:** review van 8c.1 afwachten. Daarna de criteria van 8c.2 (één handeling anders), met als open ontwerpvraag of
  beide takken hetzelfde toeval krijgen (kansuitkomsten worden per trekking genomen, `model.ts` `draw`). Een bewaard
  of geïmporteerd runlog heeft in de app nog geen weg naar de debrief (tegenlezing T4).

## Te beslissen door de gebruiker

1. **Getallen in `scenario` en `scoring`** (scoreweging, debriefvensters, teamgewichten; lijst in het verslag van
   6b-A.1). Besloten 30 november 2026: niet nu.
2. **De vorm van het polsdeficit bij AF** (kwadraat) als exponent in het register? Besloten 30 november 2026: niet
   nu, blijft in de code.
3. **Vragenlijst uitzetten.** Besloten 30 november 2026: niet nu. Bij V2 en V7, twee of drie clinici. Geldend is v2, na 6b-A.4 de vragenlijst R6-2 met vastlegging v3; verandert het model in V2 of V7 vóór
   de antwoorden, dan eerst een nieuwe vastlegging.

## Bewaarde verwijzing

- `bewaar/R6-vastlegging-v2-basis` wijst naar 514dee0, de `commit_basis` van de vastlegging v2 van vóór de rebase. Niet
  verwijderen zolang v2 geldt.

## Open escalaties

(geen)

## Nummers

Aannames A400–A599, vragen V300–V399. Laatst uitgedeeld: A422, V313 (6b-A.3); 6b-A.4 neemt A423 en V314 en verder (gereserveerd in de criteria: V314–V316); daarvoor A418, V308 (A414–A417 en V306–V307 bij de review van
6b-A.1).
