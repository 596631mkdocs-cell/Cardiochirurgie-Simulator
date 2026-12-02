# Werkstand IC-spoor

Bijgewerkt: 2026-12-02, na het verwerken van review R6b-A.3 (Opus 5.5).

## Waar we zijn

- **Review R6b-A.3 (issue #34) verwerkt** op `claude/bold-fermat-24ezme` (basis `main` 4d370a7), [PR #40](https://github.com/596631mkdocs-cell/Cardiochirurgie-Simulator/pull/40) naar `main`, review en antwoord in issue #34. T1–T4 van de tegenlezing verwerkt.
  B1–B5 verwerkt, elk eerst als falende test: V6-samenvatting en -beperking (B1, B4), bereik `spont.hypoxic_gain`
  0,01–0,03 (B2, A429), `hypoxicShiftLimits` en een geldigheidsmelding bij de start (B3, A430), herkomst van de AF
  (B5). Geen run verandert bij de standaardwaarden. Vragen V317–V318. **Na het samenvoegen moet 6b-A.4 (PR #37) de
  gevoeligheidsanalyse opnieuw draaien** (de vingerafdruk van het register verandert); de lijst staat in de PR.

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

1. PR van 6b-A.3: review door Astra (issue "Review R6b-A.3"); daarna verwerken met de skill `review-verwerken`.
2. Speelmoment: V6 onbehandeld en met high flow (de frequentie stijgt tot boven 30 rond minuut 6 en daalt met zuurstof).
3. **Stapelen:** met één open IC-PR mag hooguit één subdoel erbovenop: 6b-A.4 (gevoeligheidsanalyse), eerst de
   criteria met de skill `ronde-criteria`. Let daar op: de registerbereiken zijn nu stabiel per grens getoetst (H7),
   combinaties alleen in een proef.

- **8c:** review van 8c.1 afwachten. Daarna de criteria van 8c.2 (één handeling anders), met als open ontwerpvraag of
  beide takken hetzelfde toeval krijgen (kansuitkomsten worden per trekking genomen, `model.ts` `draw`). Een bewaard
  of geïmporteerd runlog heeft in de app nog geen weg naar de debrief (tegenlezing T4).

## Te beslissen door de gebruiker

0. **PaCO2 bij shunt in V6 (tegenlezing T1).** Het model geeft eerst een normale PaCO2, het klassieke leerbeeld is een lage.
   a) zo laten, teksten passen nu (voorstel); b) extra ontwerpronde (tweede inzet fysica-ontwerper). Zonder keuze: a.
1. **Getallen in `scenario` en `scoring`** (scoreweging, debriefvensters, teamgewichten; lijst in het verslag van
   6b-A.1). Zonder keuze: niet nu.
2. **De vorm van het polsdeficit bij AF** (kwadraat) als exponent in het register? Zonder keuze: blijft in de code.
3. **Vragenlijst uitzetten.** Bij V2 en V7, twee of drie clinici. Geldend is v2; verandert het model in V2 of V7 vóór
   de antwoorden, dan eerst een nieuwe vastlegging.

## Bewaarde verwijzing

- `bewaar/R6-vastlegging-v2-basis` wijst naar 514dee0, de `commit_basis` van de vastlegging v2 van vóór de rebase. Niet
  verwijderen zolang v2 geldt.

## Open escalaties

(geen)

## Nummers

Aannames A400–A599, vragen V300–V399. Laatst uitgedeeld: A431, V318 (review R6b-A.3; A423–A428 en V314–V316 op de branch van 6b-A.4); A422, V313 (6b-A.3); daarvoor A418, V308 (A414–A417 en V306–V307 bij de review van
6b-A.1).
