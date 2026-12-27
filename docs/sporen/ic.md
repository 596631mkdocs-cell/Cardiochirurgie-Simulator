# Werkstand IC-spoor

Bijgewerkt: 2026-12-27, na het verwerken van review R18.

## Waar we zijn

- **Review R18 (issue #122) verwerkt** op `ronde-18-herstel` (basis `main` 1b40628; ronde 18 stond al in `main`).
  B1–B6 nagespeeld, alle zes kloppen en zijn hersteld, elk eerst als falende test of proef: getallen vullen de poort
  niet (B1), een proxy krijgt de sleutel nooit en Instellingen toont de bestemming (B2), een antwoord hoort bij zijn
  aanvraag (B3), lege modelantwoorden vallen terug (B4), na de deadline in de dienst geen vraag om een nieuwe
  onderbouwing (B5), wissen meldt de uitkomst (B6). A587–A588, lessen 64–66. Verslag: `docs/verslag-ronde-18.md`.
  Hercontrole (RH) door het overleg; samenvoegen doet het overleg. **B9 staat open:** vijf echte M2-antwoorden van het
  taalmodel, met een echte sleutel; pas na het samenvoegen van dit herstel.

- **15.2a (urgentie, deadline en gevolg; de telefoon): gebouwd** op `claude/project-thread-agb6a3` (basis `main`
  3cad160), besluiten 1–4 voorstel a. T1–T15 groen, blinde tegenlezing verwerkt (T1–T7 hersteld met tests, T8 als
  aanname). A507–A509, V374–V376. Pull request met reviewtype R2 (dienstkern en nieuw intern logformaat). De andere
  open IC-PR is #102 (ronde 18): die raakt ook `Dienst.tsx` en `e2e/run.mjs`; wie als tweede samengevoegd wordt, haalt
  `main` binnen. 15.2b (de OK-oproep) is van het OK-spoor; het contract is `Dienst.meld`; V373 punten 3, 4 en 6 staan
  open voor dat spoor.

- **Review R6b-A.3 (issue #34) verwerkt** in [PR #40](https://github.com/596631mkdocs-cell/Cardiochirurgie-Simulator/pull/40), samengevoegd in `main` 136f903; review en antwoord in issue #34. T1–T4 van de tegenlezing verwerkt.
  B1–B5 verwerkt, elk eerst als falende test: V6-samenvatting en -beperking (B1, B4), bereik `spont.hypoxic_gain`
  0,01–0,03 (B2, A429), `hypoxicShiftLimits` en een geldigheidsmelding bij de start (B3, A430), herkomst van de AF
  (B5). Geen run verandert bij de standaardwaarden. Vragen V317–V318. 6b-A.4 is daarna opnieuw gedraaid (zie hieronder).
- **F14** (speelmoment V1, 2 december): meting van een kristalloïdbolus in V1 op branch `ic-f14-vochtbolus` (vanaf
  `main`, alleen `scripts/dev/f14_vocht_V1.ts` en `docs/kalibratie/F14-vocht-V1.md`; nog geen PR). Zonder lek en zonder
  de escalaties van de casus: MAP +0,7 mmHg na 1 min, +4,0 na 5, +7,0 aan het eind van de bolus, +5,1 na 40 min;
  slagvolume +12 mL. In V1 zoals de casus lijkt het effect +57 mmHg, omdat de casus zonder vocht decompenseert. Vraag
  voor de intensivist: grootte en duur (het effect halveert niet binnen 40 minuten).
- **`docs/kalibratie/prioriteit.md`** (lijst voor de expertbeoordeling, F15): gegenereerd uit de analyse na het
  herstel van R6b-A.3; PR #43 is op 3 december samengevoegd in de branch van #37 en gaat dus met #37 mee naar `main`.

- **6b-A.4 (gevoeligheidsanalyse per casus): gebouwd** op `ronde-6b-A-gevoeligheid` (basis `main`, laatst
  samengevoegd 4d370a7), besluiten 1a, 2b, 3a, 4c. PR https://github.com/596631mkdocs-cell/Cardiochirurgie-Simulator/pull/37 (volledige review door Astra).
  - Analyse `content/test/r6bA4-analyse.ts`, script `scripts/dev/r6bA4_gevoeligheid.ts` (46 minuten op 4 kernen),
    resultaat en rapport `docs/kalibratie/R6bA4-gevoeligheid.{json,md}`. Het model verandert niet (nulmeting r6bA3
    identiek, `ENGINE_VERSION` 0.6.0).
  - Per casus hooguit zes gekozen waarden; alleen in V1 en V6 verklaren ze het beloop lineair voor 70 % of meer, elders
    hangt het via kantelpunten van deze waarden af (A428).
  - **Vragenlijst R6-2** (`content/kalibratie/R6-vragen-v2.json`) en **vastlegging v3** vervangen R6-1 en v2 (die
    blijven ongewijzigd staan): 9 kalibratievragen (A1, A3, A5, A9, A12; B2, B3, B6, nieuw B13) en de 7 toetsvragen.
    Geldend is nu v3.
  - Tegenlezing T1–T6 verwerkt (het eindmoment telt mee; dekking per geldige grens; keuze in de test opnieuw
    afgeleid). A423–A428, V314–V316. Verslag: `docs/verslag-ronde-6b-A.md` (deel 6b-A.4).
  - Na het herstel van R6b-A.3 (PR #40) opnieuw gedraaid (3 december): alleen de rij van `spont.hypoxic_gain`
    verandert; keuze, samenspel en R² zijn gelijk; v3 en R6-2 blijven ongewijzigd.
  - `main` c758d0c (met het herstel van 8c in `runner.ts`) is in #37 binnengehaald (6184141). Nagespeeld: alle 62
    tests van 6b-A.4 en de prioriteitenlijst slagen, ook de steekproef die runs opnieuw rekent; de analyse hoeft niet
    opnieuw. Let op: de vingerafdruk van de analyse dekt de code van de runner niet, alleen de steekproef merkt een
    gedragswijziging daar.

- **6b-A.3 (ademprikkel bij hypoxemie): gebouwd** op `ronde-6b-A-ademprikkel` (basis `main` e572d7c), besluiten 1b
  en 2a. Snel en oppervlakkig ademen onder de PaO2-drempel bij gelijk ademminuutvolume; alleen V6 verandert (39 runs),
  nulmeting r6bA3, `ENGINE_VERSION` 0.6.0, A419–A421, V311–V312. Verslag: `docs/verslag-ronde-6b-A.md` (deel 6b-A.3).
  PR https://github.com/596631mkdocs-cell/Cardiochirurgie-Simulator/pull/26 (volledige review door Astra). Ontwerp door
  `fysica-ontwerper` (één inzet). Tegenlezing T1–T5 verwerkt (A422, V313).

- Rondes 1–6 zijn klaar. Ronde 6b-B (kalibratie met de vragenlijst) wacht op de ingevulde vragenlijst. De geldende
  vastlegging van de voorspelling is na 6b-A.4 v3 (`docs/kalibratie/R6-modelvoorspelling-v3.json`, voor R6-2).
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

0. **15.2a**: review R2 laten plannen door het overleg; daarna verwerken met `review-verwerken`. Twee open IC-PR's
   (#102 en 15.2a): alleen criteria schrijven of meten tot er één is samengevoegd. Volgend IC-subdoel: 15.3
   (presets en score op prioriteren), eerst de criteria.

1. **PR #37 (6b-A.4, met daarin #43)**: review door Astra (issue "Review R6b-A.4"); daarna verwerken met de skill
   `review-verwerken`. Niets nieuws beginnen tot dan (besluit gebruiker, 3 december).
   Draai na een wijziging aan analyse, model, register, casussen of voorbeeldruns de analyse opnieuw
   (`npx vite-node scripts/dev/r6bA4_gevoeligheid.ts`, ongeveer een uur, op de achtergrond); de test "bestand hoort bij
   dit model" faalt anders.
2. **Stapelen:** met één open IC-PR mag hooguit één subdoel erbovenop: de criteria van **6b-A.5** (bevindingen aan de
   rand, invoer S13 in het rapport: goede voorbeeldruns die aan een registergrens niet meer stabiliseren, de
   geldigheidsgrenzen in K1 en K7, startdrukken die niet los kunnen bewegen, en in V2 het vaste startvolume in het
   pericard waardoor de casus aan de rand al onder MAP 60 begint).
3. Speelmoment: V6 onbehandeld en met high flow (nog open uit 6b-A.3).
4. PaCO2 bij shunt in V6 (tegenlezing T1 van 6b-A.3): besloten 30 november 2026, blijft zo (0a).

## Te beslissen door de gebruiker

1. **Getallen in `scenario` en `scoring`** (scoreweging, debriefvensters, teamgewichten; lijst in het verslag van
   6b-A.1). Besloten 30 november 2026: niet nu.
2. **De vorm van het polsdeficit bij AF** (kwadraat) als exponent in het register? Besloten 30 november 2026: niet
   nu, blijft in de code.
3. **Vragenlijst uitzetten.** Besloten 30 november 2026: niet nu. Bij V2 en V7, twee of drie clinici. Geldend is na 6b-A.4 de vragenlijst R6-2 met vastlegging v3; verandert het model in V2 of V7 vóór
   de antwoorden, dan eerst een nieuwe vastlegging.

## Bewaarde verwijzing

- `bewaar/R6-vastlegging-v2-basis` wijst naar 514dee0, de `commit_basis` van de vastlegging v2 van vóór de rebase. Niet
  verwijderen zolang v2 geldt.

## Open escalaties

(geen)

## Nummers

Aannames A400–A599, vragen V300–V399. Ronde 15: A490–A509 en V370–V379 (laatst A509, V376; het blok A is vol, een volgend IC-blok via het overleg). Laatst uitgedeeld: A431, V318 (review R6b-A.3; A423–A428 en V314–V316 op de branch van 6b-A.4); A422, V313 (6b-A.3); daarvoor A418, V308 (A414–A417 en V306–V307 bij de review van
6b-A.1).
