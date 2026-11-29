# Werkstand IC-spoor

Bijgewerkt: 2026-11-29, na het verwerken van review R6b-A.1 (issue #7) op deze branch (Opus 5.5).

## Waar we zijn

- Rondes 1–6 zijn klaar. Ronde 6b-B (kalibratie met de vragenlijst) wacht op de ingevulde vragenlijst
  (`docs/kalibratie/R6-vooraf-vastgelegd.md`).
- De gebruiker koos de inhoud van **ronde 6b-A**: alle vier subdoelen, in de volgorde van `docs/tijdpad-R2.md`. De
  zes beslispunten van 6b-A.1 zijn besloten zoals voorgesteld (zie `docs/rondes/ronde-6b-A.md`).
- **6b-A.1 (modelcoëfficiënten naar het register) is gebouwd** op de branch `ronde-6b-A-coefficienten`. De PR is
  open (https://github.com/596631mkdocs-cell/Cardiochirurgie-Simulator/pull/5), met een volledige review. Alles groen: `pnpm test` (806), lint, typecheck, build, e2e 241/241.
  - De nulmeting staat in een eigen commit vóór de wijziging (53db1f2). Runs: 93 kB. Engine: 96 kB, met een hash over
    elke stap van alle 84 cases en volledige eindsnapshots alleen op L5.
  - 27 registerparameters, allemaal `placeholder`, vertrouwen laag, bron "Eigen modelkeuze, geen bron gecontroleerd".
  - Het gedrag is bit voor bit gelijk: dezelfde uitkomsthash, vingerafdruk en replay voor elke casus, elk vast
    patiëntnummer en elke voorbeeldrun.
  - Verslag: `docs/verslag-ronde-6b-A.md`. Aannames A400–A408, vragen V300–V302.

- **Review R6b-A.1 (issue #7) verwerkt:** B1–B7, elk eerst als falende test. De nulmeting is opnieuw gemaakt met
  exacte getallen op `main` a7719c7; de branch haalt haar exact. Vier extra registerwaarden (C18–C21, A414–A417,
  V306–V307). Overzicht per punt in `docs/verslag-ronde-6b-A.md` en in issue #7. Groen: 827 tests, e2e 241/241.

## Volgende stap

1. Review van de PR van 6b-A.1 verwerken ("verwerk de review van R6b-A"; issue `Review R6b-A`).
2. Na het samenvoegen: **6b-A.2** uitwerken in `docs/rondes/ronde-6b-A.md` (de vier afwijkende effecten: amiodaron op
   de sinusfrequentie V51, adrenalinebolus bij de zuigeling V52, DDD bij de bovengrens V53, passief opwarmen V76), met
   acceptatiecriteria en beslispunten. Daarna voorleggen.
3. De nulmeting van 6b-A.1 blijft bruikbaar als vangnet. Vanaf 6b-A.2 verandert het gedrag bewust; maak dan een nieuwe
   nulmeting met `scripts/dev/r6bA1_nulmeting.ts` en zeg in de PR welke hashes veranderden en waarom.

## Te beslissen door de gebruiker

1. **Getallen in `scenario` en `scoring`.** Er staan didactische getallen in: scoreweging, debriefvensters,
   teamgewichten en de standaard maximale temperatuur (lijst in het verslag). Moeten die ook naar een register? Zonder
   keuze: niet nu; ze staan als kandidaat in het verslag.
2. **De vorm van het polsdeficit bij AF** (kwadraat) als exponent in het register? Zonder keuze: blijft in de code,
   meenemen in 6b-A.2 als het gedrag daar toch verandert.
3. **Vragenlijst.** Wie vult de vragenlijst voor V2 en V7 in, en wanneer? Tot dan blijft 6b-B staan.

## Open escalaties

(geen)

## Nummers

Aannames A400–A599, vragen V300–V399. Laatst uitgedeeld: A408, V302.
