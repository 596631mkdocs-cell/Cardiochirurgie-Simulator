# Werkstand IC-spoor, ronde 8c (wat als)

Eigen werkstand voor ronde 8c, naast `docs/sporen/ic.md`. Daar werkt tegelijk een tweede IC-chat aan 6b-A.4, en dit
bestand voorkomt dat beide chats in hetzelfde bestand schrijven. Bijgewerkt: 2026-12-02.

## Waar we zijn

- **8c.1 (een run exact terugzetten):** samengevoegd in `main` (PR #25).
- **8c.2 (één handeling anders):** samengevoegd in `main` (PR #31).
- **Review R8c (issue #35, B1–B8):** alle acht nagespeeld en verwerkt op `ronde-8c-herstel-r8c` (vanaf `main`). B3 was
  blokkerend. Verslag: "Review R8c verwerkt" in `docs/verslag-ronde-8c.md`; aannames A463–A466; lessen 32 en 33 (na de merge met main: 31 is van R6b-A.3).
  Pull request: zie `pnpm stand`. De reviewer moet B3 opnieuw bekijken (blokkerend).
- **Eerder (8c.2):**
  - Besluiten 1a, 2a, 3a en 4a zoals voorgesteld.
  - Volledige review door Astra: de wijziging raakt de runner (opties `trace` en `follow`) en de werking van wat als.
    Een gewone run verandert niet; `ENGINE_VERSION` blijft 0.6.0.
  - Criteria in `docs/rondes/ronde-8c.md`, verslag in `docs/verslag-ronde-8c.md` (deel 8c.2).
  - Aannames A455–A462, vragen V352–V354.

## Volgende stap

1. Review van het herstel R8c afwachten (B3 opnieuw); daarna samenvoegen (overleg of gebruiker).
2. **8c.3** (beide beloops naast elkaar) bouwen op een branch vanaf `ronde-8c-herstel-r8c`. Criteria en besluiten 1a,
   2a, 3a staan op `ronde-8c-3-naast-elkaar`.
3. Open uit 8c.2 (zie "Wat nog niet klopt" in het verslag):
   - verschuiving van trekkingen binnen één stap;
   - een plotselinge stilstand heet nu niet "kans";
   - overdraagbaarheid: de reviewer zag op Node 24 een andere replayhash dan op Node 22 (V1, geen handelingen). Een
     gepaarde replay van hetzelfde JSON-bestand in de ondersteunde browsers zou de reikwijdte bepalen; nog niet gedaan;
   - A455–A462 worden genoemd maar staan niet in `docs/assumptions.md`.
4. De tegenlezing (T1–T7) is verwerkt.

## Te beslissen door de gebruiker

(niets open voor 8c)

## Open escalaties

(geen)

## Nummers

Blok van ronde 8c: A450–A469 en V350–V359. Uitgedeeld: A450–A467 en V350–V354.
