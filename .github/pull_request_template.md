## Ronde en spoor

- Ronde: <!-- bijvoorbeeld 10 — Twee instrumenten tegelijk -->
- Spoor: <!-- OK of IC -->
- Bouwer: <!-- model en account, bijvoorbeeld Opus 5.5 (account 1) -->
- Reviewtype (voorstel): <!-- R0 (docs, scripts, werkwijze, UI: alleen CI), R1 (afgebakende functie of bugfix), R2 (engine, scoring, OK-fysica, numeriek, formaten) of R3 (nieuw model, architectuur), met één regel reden. Het overleg beslist (skill review-plannen). -->

## Doel

<!-- Eén zin, uit docs/rondeplan.md -->

## Acceptatiecriteria

| | Criterium (kort) | Test | Groen |
| --- | --- | --- | --- |
| | | | |

## Wat is nagespeeld

<!-- Probes en schermafdrukken, met de getallen die ertoe doen -->

## Nieuwe of gewijzigde waarden

<!-- Elke nieuwe registerwaarde: naam, waarde, bron of "aanname", altijd placeholder.
     Geen waarde wordt hier "vast": dat beslist alleen een expert of een meting. -->

## Buiten het spoor geraakt

<!-- Bestanden buiten je spoor (formaten, schema, CLAUDE.md, eslint). Leeg als niets. -->

## Tegenlezing

<!-- Wat de subagent `tegenlezer` vond (T1, T2, ...) en wat je ermee deed: verwerkt met een test, of afgewezen met
     een proef. Welke criteria kregen een mutatieproef. De reviewer leest dit pas in stap 2. -->

## Modelwissels in deze ronde

<!-- Welke subagent werd voor wat ingezet, en wat het opleverde. Fable (fysica-ontwerper): de vraag, en hoe vaak (grens: twee per subdoel). Leeg als niets. -->

## Checklist

- [ ] `pnpm check` groen (test, lint, typecheck, build, end-to-end), lokaal en in de CI
- [ ] `docs/lessen-uit-reviews.md` nagelopen; tegenlezing gedaan en verwerkt
- [ ] De tests van eerdere rondes slagen ongewijzigd, of de wijziging staat hierboven met reden
- [ ] Verslag, aannames (nummers uit de reeks van het spoor) en open vragen bijgewerkt
- [ ] Werkstand `docs/sporen/<spoor>.md` bijgewerkt
- [ ] Bij R1–R3: de externe review is gedaan en volledig; elke bevinding is nagespeeld en verwerkt of met reden afgewezen
