# Werkstand IC-spoor, ronde 8c (wat als)

Eigen werkstand voor ronde 8c, naast `docs/sporen/ic.md`. Daar werkt tegelijk een tweede IC-chat aan 6b-A.4, en dit
bestand voorkomt dat beide chats in hetzelfde bestand schrijven. Bijgewerkt: 2026-12-05 (merge met main na #49).

## Waar we zijn

- **8c.1 (een run exact terugzetten):** samengevoegd in `main` (PR #25).
- **8c.2 (één handeling anders):** samengevoegd in `main` (PR #31).
- **Review R8c (issue #35, B1–B8):** alle acht nagespeeld en verwerkt op `ronde-8c-herstel-r8c` (vanaf `main`). B3 was
  blokkerend. Verslag: "Review R8c verwerkt" in `docs/verslag-ronde-8c.md`; aannames A463–A466; lessen 32 en 33 (na de merge met main: 31 is van R6b-A.3).
  Pull request #39: samengevoegd in `main` op 2026-12-03, na een merge met main (lessenconflict, zie issue #35).
- **Eerder (8c.2):**
  - Besluiten 1a, 2a, 3a en 4a zoals voorgesteld.
  - Volledige review door Astra: de wijziging raakt de runner (opties `trace` en `follow`) en de werking van wat als.
    Een gewone run verandert niet; `ENGINE_VERSION` blijft 0.6.0.
  - Criteria in `docs/rondes/ronde-8c.md`, verslag in `docs/verslag-ronde-8c.md` (deel 8c.2).
  - Aannames A455–A462, vragen V352–V354.

- **8c.3 (beide beloops naast elkaar):** gebouwd op `ronde-8c-3-naast-elkaar`, gestapeld op `ronde-8c-herstel-r8c`
  (PR #39). Besluiten 1a, 2a, 3a. Grafieken per reeks uit `whatIfSeries` (`apps/web/src/sim/whatifChart.ts`); de tabel
  van 8c.2 toont modelwaarden. Verslag: "8c.3" in `docs/verslag-ronde-8c.md`. Aannames A468–A469, vragen V355–V356.
  Tegenlezing T1–T3 verwerkt. **Let op:** PR #42 is samengevoegd in `ronde-8c-herstel-r8c` nádat #39 al in `main`
  zat; 8c.3 staat daardoor nog niet in `main`. Main (tot #44) is op 2026-12-03 binnengehaald op de branch, zonder
  conflict. Nieuwe pull request: #45 (`ronde-8c-3-naast-elkaar` → `main`). Review: wacht op R8c.3 van Astra.

- **Review R8c.3 (issue #48, B1–B7):** 8c.3 zit in `main` (#45). Alle zeven nagespeeld en verwerkt op
  `ronde-8c-herstel-r8c3` (vanaf `main`). B1 was blokkerend. Verslag: "Review R8c.3 verwerkt" in
  `docs/verslag-ronde-8c.md`; aanname A570; les 34. Tegenlezing T1–T5 verwerkt. Pull request #49, samengevoegd in
  `main` (e5ffe7a), met de analyse R6b-A.4 en `prioriteit.md` opnieuw gedraaid.

## Volgende stap

1. **R8c.3:** #49 staat in `main`. Nog open: het speelmoment van de gebruiker; daarmee is ronde 8c af.
   De tweede tegenlezing met Fable vervalt (besluit 10 december).
2. **Meting overdraagbaarheid:** pull request #56 (zie onder); daarna het besluit over het herstel.
3. Open uit 8c.2 (zie "Wat nog niet klopt" in het verslag):
   - verschuiving van trekkingen binnen één stap;
   - een plotselinge stilstand heet nu niet "kans";
   - overdraagbaarheid: gemeten in #56 (Node 22, Node 24, Chromium); Firefox en Safari nog door de gebruiker.
4. De tegenlezing (T1–T7) is verwerkt.

## Te beslissen door de gebruiker

1. **Replaycontrole in de JSON-export van een beoordeling** (review R8c B2, tegenlezing T3). Voorstel: een optioneel veld
   `replay_check: { ok, text }` in `dsim-review/1`; oude bestanden blijven geldig. Zonder keuze: geen formaatwijziging;
   de controle staat op het scherm en in het leesbare verslag.
2. **Speelmoment 8c.3** (PR #42): zelf in de debrief een handeling veranderen en de grafieken lezen.

## Open escalaties

- Tegenlezingen die op de verbruiksgrens afbraken (zie "Meting overdraagbaarheid"): opnieuw draaien.

## Nummers

Blok van ronde 8c: A450–A469 en V350–V359; tweede A-blok A570–A579 (gekozen ver van de andere IC-chats, die vanaf
A423 oplopen). Besluit van 3 december: 8c heeft A570–A579 en V357–V359. Uitgedeeld: A450–A469, A570, A571 en V350–V357.

## Meting overdraagbaarheid (3 december)

- Branch `ronde-8c-meting-replay-node`, pull request #56 (vanaf `main`, alleen scripts en docs): waarom Node 24 een andere replayhash
  geeft. Uitkomst in `docs/meting-replay-omgevingen.md`: één bit uit `Math.pow` in `p50Effective` na stap 5; in
  Chromium 158 ook `exp`, `log`, `log10`, `cos` en `tanh`. 0 van 33 runs dezelfde hash, 33 van 33 dezelfde afloop.
  Voorstel A (eigen `dmath`) met criteria E1–E8, niet gebouwd. A455–A462 teruggezet; A571, V357.
- Tegenlezingen (besluit van 3 december: twee, Opus en Fable): beide voor de meting, en de tweede (Fable) voor #49,
  braken af op de verbruiksgrens (3 december, ~22:45 UTC, herstel 23:00 UTC), zonder bevindingen. Zonder hen verder.
  Eigen controles in de plaats: de vingerafdruk omvat de hele runner; dezelfde omgeving tweemaal geeft geen verschil;
  een geplante ulp vanaf stap 100 wordt op stap 100 gevonden; de Math-aanroepen van de start en stap 0–4 vergeleken.
  Open: beide tegenlezingen opnieuw zodra het verbruik het toelaat.
- Wacht op de gebruiker: Firefox en Safari zelf naspelen (`node scripts/dev/replay-gepaard/build.mjs`); besluit over
  het herstel (A, C of beide, welke browsers, V357).
