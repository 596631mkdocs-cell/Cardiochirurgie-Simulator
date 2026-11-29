# Werkstand OK-spoor

Bijgewerkt: 2026-11-29, na het verwerken van de review van R10.0 (issue #13). Branch: `ronde-10-0-herstel` (pull
request #8 naar `main`). De nieuwste werkstand van het spoor staat op de bovenste branch van de stapel:
`ronde-10-1-pincet` (pull request #9).

## Waar we zijn

- Ronde 9 (naald en naaldvoerder, R2.9) is klaar en staat in `main`.
- Ronde 10 is opgeknipt in 10.0 (herstel na de review van R2.9), 10.1 (pincet op de desktop), 10.2 (opvangen en
  overgeven), 10.3 (tegendruk) en 10.4 (hand en richting). Alles staat in `docs/rondes/ronde-10.md`.
- **10.0 is gebouwd en de review van R10.0 is verwerkt.** De branch is opnieuw op `main` gezet (na #5, #12 en #15).
  B1 tot en met B7 zijn hersteld, elk met de proef van de reviewer als test (`ronde10-review.test.ts`, 35 tests;
  `scripts/dev/ok_r10_0_review.ts` drukt de getallen af). B8 (prikken en scheuren hangen af van de beeldsnelheid) is
  bewust niet hersteld: het staat als bekende afwijking (`it.fails`) in de tests en in `docs/rondes/ronde-10.md` onder
  "Voor ronde 11 (vaste tijdstap): B8". Het OK-scherm heeft de knop "Export inlezen", met de melding over een ouder
  model. De blinde tegenlezing vond vijf punten (één blokkerend); alle vijf verwerkt. Model van de OK-fysica:
  `ok-10.0.1` (de beoordeelde bouw schreef `ok-10.0`). Lokaal groen: 881 tests, lint, typecheck, build, 253 van 253
  end-to-endcontroles. Het antwoord per bevinding staat in issue #13. Verslag: `docs/verslag-ronde-10.md`, "Na de
  review van R10.0".

## Volgende stap

1. De reviewer kijkt opnieuw naar pull request #8 (er waren blokkerende bevindingen: B1, B2, B5; en B3 en B4 kregen
   een andere rekenwijze). Daarna voegt de gebruiker samen.
2. Verder op `ronde-10-1-pincet`; zie de werkstand daar.

Niet zelf samenvoegen. Niet aan 10.2 of 10.3 beginnen vóór de gebruiker het zegt.

## Te beslissen door de gebruiker

- De releasenaam in de app (`apps/web/src/i18n.ts`, "Release R2.9 · ronde 9") delen beide sporen; niet aangepast.
  `README.md` en `docs/test-report.md` noemen ook nog R2.9.
- De vragen V200–V203 en (uit deze review) V207–V208 in `docs/open-questions.md`.

## Voor de planner

- 10.0 en 10.4 staan nog niet in `docs/tijdpad-R2.md`.
- Voor ronde 11: B8 uit Review R10.0 (de vaste tijdstap ook voor prikken en zijwaarts scheuren), met de proef en de
  getallen in `docs/rondes/ronde-10.md`.
- Uit de review van R2.9, voor ronde 14: één tijdlijn per poging met afgebroken steken en snelkoppelingen; een
  naaldwissel die de vorige poging bewaart; apparaat en meting in de export.

## Open escalaties

(geen)

## Nummers

Aannames A200–A399, vragen V200–V299. Op deze branch: A200–A206 en A213–A220, V200–V203 en V207–V208. De nummers
A207–A212 en V204–V206 zijn uitgedeeld in subdoel 10.1. Laatst uitgedeeld in het spoor: A220 en V208.
