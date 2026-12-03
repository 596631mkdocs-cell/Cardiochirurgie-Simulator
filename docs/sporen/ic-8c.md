# Werkstand IC-spoor, ronde 8c (wat als)

Eigen werkstand voor ronde 8c, naast `docs/sporen/ic.md`. Daar werkt tegelijk een tweede IC-chat aan 6b-A.4, en dit
bestand voorkomt dat beide chats in hetzelfde bestand schrijven. Bijgewerkt: 2026-12-02.

## Waar we zijn

- **8c.1 (een run exact terugzetten):** samengevoegd in `main` (PR #25).
- **8c.2 (één handeling anders):** samengevoegd in `main` (PR #31).
- **Review R8c (issue #35, B1–B8):** alle acht nagespeeld en verwerkt op `ronde-8c-herstel-r8c` (vanaf `main`). B3 was
  blokkerend. Verslag: "Review R8c verwerkt" in `docs/verslag-ronde-8c.md`; aannames A463–A466; lessen 32 en 33 (na de merge met main: 31 is van R6b-A.3).
  Pull request #39 (basis `main`), main binnengehaald na #40; antwoord per bevinding in issue #35. De reviewer moet B3 opnieuw bekijken (blokkerend).
- **Eerder (8c.2):**
  - Besluiten 1a, 2a, 3a en 4a zoals voorgesteld.
  - Volledige review door Astra: de wijziging raakt de runner (opties `trace` en `follow`) en de werking van wat als.
    Een gewone run verandert niet; `ENGINE_VERSION` blijft 0.6.0.
  - Criteria in `docs/rondes/ronde-8c.md`, verslag in `docs/verslag-ronde-8c.md` (deel 8c.2).
  - Aannames A455–A462, vragen V352–V354.

- **8c.3 (beide beloops naast elkaar):** gebouwd op `ronde-8c-3-naast-elkaar`, gestapeld op `ronde-8c-herstel-r8c`
  (PR #39). Besluiten 1a, 2a, 3a. Grafieken per reeks uit `whatIfSeries` (`apps/web/src/sim/whatifChart.ts`); de tabel
  van 8c.2 toont modelwaarden. Verslag: "8c.3" in `docs/verslag-ronde-8c.md`. Aannames A468–A469, vragen V355–V356.
  Pull request #42 (basis `ronde-8c-herstel-r8c`). Tegenlezing T1–T3 verwerkt. Review: CI, tegenlezer en het speelmoment
  van de gebruiker (3a).

## Volgende stap

1. Review van het herstel R8c afwachten (B3 opnieuw); daarna samenvoegen (overleg of gebruiker).
2. **8c.3:** speelmoment van de gebruiker (zelf uitzoeken wat een andere keuze had gedaan); samenvoegen na #39, van
   onder naar boven. Daarmee is ronde 8c af. Er staan nu twee open pull requests van dit spoor (#39 en 8c.3) naast
   #37 van de andere IC-chat: alleen nog criteria of metingen.
3. Open uit 8c.2 (zie "Wat nog niet klopt" in het verslag):
   - verschuiving van trekkingen binnen één stap;
   - een plotselinge stilstand heet nu niet "kans";
   - overdraagbaarheid: de reviewer zag op Node 24 een andere replayhash dan op Node 22 (V1, geen handelingen). Een
     gepaarde replay van hetzelfde JSON-bestand in de ondersteunde browsers zou de reikwijdte bepalen; nog niet gedaan;
   - A455–A462 worden genoemd maar staan niet in `docs/assumptions.md`.
4. De tegenlezing (T1–T7) is verwerkt.

## Te beslissen door de gebruiker

1. **Replaycontrole in de JSON-export van een beoordeling** (review R8c B2, tegenlezing T3). Voorstel: een optioneel veld
   `replay_check: { ok, text }` in `dsim-review/1`; oude bestanden blijven geldig. Zonder keuze: geen formaatwijziging;
   de controle staat op het scherm en in het leesbare verslag.
2. **Speelmoment 8c.3** (PR #42): zelf in de debrief een handeling veranderen en de grafieken lezen.

## Open escalaties

(geen)

## Nummers

Blok van ronde 8c: A450–A469 en V350–V359. Uitgedeeld: A450–A469 en V350–V356. Het A-blok van 8c is op; een volgende aanname vraagt een nieuw blok uit A400–A599.
