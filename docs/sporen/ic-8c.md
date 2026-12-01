# Werkstand IC-spoor, ronde 8c (wat als)

Eigen werkstand voor ronde 8c, naast `docs/sporen/ic.md`. Daar werkt tegelijk een tweede IC-chat aan 6b-A.4, en dit
bestand voorkomt dat beide chats in hetzelfde bestand schrijven. Bijgewerkt: 2026-12-01 (8c.3 criteria).

## Waar we zijn

- **8c.1 (een run exact terugzetten):** samengevoegd in `main` (PR #25).
- **8c.2 (één handeling anders):** gebouwd op `ronde-8c-2-wat-als`, met `main` als basis. Pull request
  https://github.com/596631mkdocs-cell/Cardiochirurgie-Simulator/pull/31.
  - Besluiten 1a, 2a, 3a en 4a zoals voorgesteld.
  - Volledige review door Astra: de wijziging raakt de runner (opties `trace` en `follow`) en de werking van wat als.
    Een gewone run verandert niet; `ENGINE_VERSION` blijft 0.6.0.
  - Criteria in `docs/rondes/ronde-8c.md`, verslag in `docs/verslag-ronde-8c.md` (deel 8c.2).
  - Aannames A455–A462, vragen V352–V354.

- **8c.3 (beide beloops naast elkaar):** criteria geschreven op `ronde-8c-3-naast-elkaar`, gestapeld op
  `ronde-8c-2-wat-als`. Criteria N1–N15 en drie beslispunten (waar de grafieken staan, één bron voor tabel en grafiek,
  de review) onderaan `docs/rondes/ronde-8c.md`. Nog niet gebouwd. Proef: 370 varianten; 159 met exact gelijke trend,
  85 met het eerste verschil meer dan 60 s na de wijziging (opdrachtvertraging).

## Volgende stap

1. Review van 8c.2 afwachten; daarna samenvoegen (overleg of gebruiker).
2. 8c.3: antwoord van de gebruiker op beslispunten 1–3 afwachten. Bouwen (skill `ronde-bouw 8c.3`) op
   `ronde-8c-3-naast-elkaar`, met `ronde-8c-2-wat-als` als basis van de pull request; daarna zijn er twee open pull
   requests van dit spoor en mag er alleen nog criteria of meetwerk bij.
3. Open uit 8c.2 (zie "Wat nog niet klopt" in het verslag):
   - verschuiving van trekkingen binnen één stap;
   - een plotselinge stilstand heet nu niet "kans".
4. De tegenlezing (T1–T7) is verwerkt.

## Te beslissen door de gebruiker

8c.3, beslispunten in `docs/rondes/ronde-8c.md` (zonder keuze telt het voorstel):
1. Waar de grafieken staan. Voorstel a: in het paneel "Wat als".
2. Eén bron voor tabel en grafiek. Voorstel a: modelwaarden, ook in de tabel van 8c.2.
3. De review. Voorstel a: CI, tegenlezer en speelmoment, geen Astra.

## Open escalaties

(geen)

## Nummers

Blok van ronde 8c: A450–A469 en V350–V359. Uitgedeeld: A450–A462 en V350–V354. 8c.3 begint bij A463 en V355.
