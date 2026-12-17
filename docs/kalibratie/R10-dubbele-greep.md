# R10: proef voor de dubbele greep op het oefenkussen (subdoel 10.2, L17)

Wat de simulator voorspelt als naaldvoerder en pincet tegelijk de naald vasthouden, en hoe je dat op een oefenkussen
naast de simulator meet. De voorspelling komt uit dezelfde code als de simulatie: de functie `verdeelGreep` in
`apps/web/src/ok/sim.ts`, met de stijfheid van de gaten zoals de simulatie die per vaste stap uit de maas leest. De test
`ronde10-2.test.ts` (L17) controleert dat beide gelijk zijn; `scripts/dev/r10_2/proef2_dubbele_greep.ts` maakt de tabel.

Alle getallen zijn modelwaarden met placeholders (A346, A347). Er is geen bron voor de houdkracht van een pincet op een
naald of voor de stijfheid van een hand; daarvoor is deze proef bedoeld.

## Het model in het kort

- De twee handen willen het punt van de naald waar het pincet hem vasthoudt op twee plekken. Het verschil Δ telt alleen in
  plaats, niet in draaiing (A347).
- Δ wordt verdeeld over drie veren: de hand aan de naaldvoerder (k_n), de hand aan het pincet (k_p) en het weefsel bij de
  gaten waar de naald doorheen gaat (k_w, uit de maas). De naald verschuift x = k_p·Δ / (k_n + k_p + k_w) van waar de
  naaldvoerder hem zet.
- Het pincet draagt k_p·|Δ − x|, de naaldvoerder k_n·|x|, de gaten samen k_w·|x|. Boven de houdkracht glipt de naald uit
  het pincet; dat gebeurt bij Δ = houdkracht · (k_n + k_p + k_w) / (k_p · (k_n + k_w)).
- Houdt alleen het pincet de naald, dan glipt hij eruit zodra de draad of het weefsel harder trekt dan de houdkracht.

## De voorspelling (standaardnaald 5-0 H13, T1, registerwaarden)

Houdkracht 2,0 N, hand aan de naaldvoerder 2,0 N/mm, aan het pincet 1,0 N/mm. Het pincet schuift Δ langs de wond.

| Stand | Δ (mm) | k gaten (N/mm) | verschuiving naald (mm) | kracht pincet (N) | kracht naaldvoerder (N) | kracht op de gaten (N) | `verdeelGreep` gelijk | pincet glipt bij Δ (mm) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| in de lucht (0 gaten) | 0,10 | 0,00 | 0,033 | 0,07 | 0,07 | 0,00 | ja | 3,00 |
| in de lucht (0 gaten) | 0,25 | 0,00 | 0,083 | 0,17 | 0,17 | 0,00 | ja | 3,00 |
| in de lucht (0 gaten) | 0,50 | 0,00 | 0,167 | 0,33 | 0,33 | 0,00 | ja | 3,00 |
| na de insteek (1 gat) | 0,10 | 1,51 | 0,022 | 0,08 | 0,04 | 0,03 | ja | 2,57 |
| na de insteek (1 gat) | 0,25 | 1,51 | 0,055 | 0,19 | 0,11 | 0,08 | ja | 2,57 |
| na de insteek (1 gat) | 0,50 | 1,51 | 0,111 | 0,39 | 0,22 | 0,17 | ja | 2,57 |
| na de uitsteek (2 gaten) | 0,10 | 3,01 | 0,017 | 0,08 | 0,03 | 0,05 | ja | 2,40 |
| na de uitsteek (2 gaten) | 0,25 | 3,01 | 0,042 | 0,21 | 0,08 | 0,13 | ja | 2,40 |
| na de uitsteek (2 gaten) | 0,50 | 3,01 | 0,083 | 0,42 | 0,17 | 0,25 | ja | 2,40 |

Glippen met alleen het pincet: bij een trekkracht van de draad van 2,0 N (de houdkracht), los van de snelheid en de
beeldsnelheid (L14).

## Protocol voor het oefenkussen

Doel: twee getallen die het model nu zonder bron aanneemt.

1. **Hoeveel van een verschil tussen de handen bij het gat aankomt.** Een standaardnaald 5-0 in een hap van 2 mm op het
   kussen, punt aan de overkant uit. Naaldvoerder vast op een statief (de hand aan de naaldvoerder zo stijf mogelijk),
   pincet om de naald net voorbij de uitsteek, aan een krachtmeter (0–5 N). Schuif het pincet in stappen van 0,1 mm langs
   de wond (micrometertafel of schuifmaat) tot de naald glipt. Meet per stap de kracht op het pincet en, met een
   loep of foto boven het kussen, hoeveel het uitsteekgat meeschuift. Herhaal met de naald alleen in de lucht (geen gaten)
   en na de insteek (één gat).
   Vergelijk met de tabel: de verhouding tussen de kracht op het pincet en de verschuiving van het gat volgt uit k_w; de
   kracht bij het glippen is de houdkracht.
2. **Bij welke trekkracht een naald uit het pincet glipt.** Naald in het pincet (zonder naaldvoerder), draad door het
   kussen, aan de draad een krachtmeter; trek langzaam en noteer de kracht waarbij de naald uit het pincet schuift. Vijf
   keer per pincet en per naald.

Noteer per meting: pincet (merk, type, punt), naald en draad, kussen, wie mat, de datum, en de ruwe waarden. Leg de
uitkomsten vast als vraag of antwoord bij V279 en V280 in `docs/open-questions.md`; pas pas daarna het register aan, met
de meting als bron.
