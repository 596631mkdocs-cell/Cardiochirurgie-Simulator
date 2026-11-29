# Werkstand IC-spoor

Bijgewerkt: 2026-11-29, na de rebase van beide branches op `main` 1a2e732 (nieuwe werkwijze: skills, `pnpm check`,
`pnpm stand`) (Opus 5.5).

## Waar we zijn

- Rondes 1–6 zijn klaar. Ronde 6b-B (kalibratie met de vragenlijst) wacht op de ingevulde vragenlijst. De geldende
  vastlegging van de voorspelling is nu v2 (`docs/kalibratie/R6-modelvoorspelling-v2.json`, zie hieronder).
- De gebruiker koos de inhoud van **ronde 6b-A**: alle vier subdoelen, in de volgorde van `docs/tijdpad-R2.md`.
- **Stapel IC: PR #5 → PR #6**, beide gerebased op `main` 1a2e732 (alleen werkwijze; engine, register en content
  ongewijzigd, dus de nulmetingen blijven geldig). `pnpm check` groen op beide: 6b-A.1 827 tests en e2e 241/241,
  6b-A.2 1002 tests en e2e 242/242. Koppen: `ronde-6b-A-coefficienten` 49eb258, `ronde-6b-A-effecten` af14c30.
- **Review R6b-A.2 staat klaar** in issue #14 (op kop d747a16, inhoudelijk gelijk aan af14c30). Kern: de
  DDD-beoordeling (het ECG-verslag kan na het wegnemen van de oorzaak van een 2:1-blok nog een blok tonen). Nog niet
  verwerkt.
- **6b-A.1 (coëfficiënten naar het register):** gebouwd op `ronde-6b-A-coefficienten`, PR
  https://github.com/596631mkdocs-cell/Cardiochirurgie-Simulator/pull/5 (volledige review). Die wacht op Astra, die nu
  niet beschikbaar is. **Niet samenvoegen** zonder review.
- **Review R6b-A.1 (issue #7) verwerkt** op `ronde-6b-A-coefficienten` (PR #5): B1–B7, elk eerst als falende test.
  De nulmeting is opnieuw gemaakt met exacte getallen op `main` a7719c7; de branch haalt haar exact. Er zijn vier extra
  registerwaarden (C18–C21, A414–A417, V306–V307). Per punt in `docs/verslag-ronde-6b-A.md` en als reactie in issue #7.
  PR #5 wacht op een herbeoordeling.
- **6b-A.2 (de vier afwijkende effecten):** gebouwd op `ronde-6b-A-effecten`, bovenop de branch van 6b-A.1. De PR heeft
  `ronde-6b-A-coefficienten` als basis, zodat 6b-A.2 niet vóór 6b-A.1 kan worden samengevoegd (eis van de gebruiker).
  PR https://github.com/596631mkdocs-cell/Cardiochirurgie-Simulator/pull/6, volledige review. Na de rebase op de
  herstelde 6b-A.1 alles groen: `pnpm test` (1002), lint, typecheck, build, e2e 242/242. Nulmeting r6bA2 opnieuw
  (exact); de uitkomsten van 6b-A.2 zijn gelijk aan die van vóór de rebase.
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

1. Review R6b-A.2 (issue #14) verwerken met de skill `review-verwerken`, als de gebruiker dat vraagt. Herbeoordeling
   van PR #5 na issue #7 afwachten.
2. **Stapelen:** het IC-spoor heeft twee open pull requests. Volgens `CLAUDE.md` nu alleen criteria en metingen, geen
   nieuw subdoel bouwen. 6b-A.3 (criteria) mag dus wel, met de skill `ronde-criteria`.
3. Vanaf nu vóór elke pull request een tegenlezing door de subagent `tegenlezer`, en `docs/lessen-uit-reviews.md`
   nalopen. PR #5 en #6 zijn van vóór deze afspraak.
   Verandert de review iets aan 6b-A.1, dan 6b-A.2 rebasen en de nulmeting r6bA2 en de vastlegging opnieuw nagaan.
   Zonder engine-wijziging in V7 blijft v2 gelijk; mét zo'n wijziging vóór de antwoorden een v3, met dezelfde werkwijze.
4. Na het samenvoegen van PR #5 wordt de basis van de PR van 6b-A.2 vanzelf `main` (GitHub doet dat bij het
   samenvoegen van de basisbranch, als die branch wordt verwijderd; anders de basis handmatig op `main` zetten).
5. Daarna **6b-A.3** uitwerken (de ademprikkel bij hypoxemie) in `docs/rondes/ronde-6b-A.md`, met criteria en
   beslispunten. Voorleggen vóór het bouwen.

## Te beslissen door de gebruiker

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

Aannames A400–A599, vragen V300–V399. Laatst uitgedeeld: A417, V307 (A414–A417 en V306–V307 bij de review van
6b-A.1).
