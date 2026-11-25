# Ronde 7: dezelfde steek op een fysiek oefenkussen

Doel: de naald en het kussen van de OK-simulator naast een echt oefenkussen leggen, zodat een expert de
registerwaarden `or.*` kan bevestigen, bijstellen of verwerpen. Alle waarden in de simulator zijn placeholders; dit
protocol is bedoeld voor de expertreview en is nog niet uitgevoerd.

De voorspelling van het model hieronder komt uit dezelfde code als de simulatie (`padPredictions` in
`apps/web/src/ok/sim.ts`, tabel via `npx vite-node scripts/dev/ok_kussen.ts`). Een test controleert dat de tabel hier
bij de huidige registerwaarden hoort: verandert het register, dan moet deze tabel opnieuw worden gemaakt.

## Wat je nodig hebt

- Een oefenkussen van ongeveer 4 mm dik (noteer materiaal, dikte en, als bekend, hardheid; geen merknaam nodig).
- Een naald van 3/8 cirkel met een straal van ongeveer 4 mm (boog ongeveer 9 mm), met draad. Noteer de draaddikte en
  het type punt (rond of snijdend).
- Een digitale keukenweegschaal, liefst met 0,1 g resolutie. 1 g komt overeen met 0,0098 N, dus 100 g is ongeveer 1 N.
- Een liniaal of schuifmaat, een hoekmal (90°, 60°, 45°, 30°, 20°) en een telefoon voor video van opzij, bij voorkeur
  vertraagd.
- Naaldvoerder en pincet.

## Metingen

Herhaal elke meting vijf keer, steeds op een nieuwe plek, en noteer de mediaan en de spreiding.

1. **Prikkracht en indrukking per hoek.** Kussen op de weegschaal, tarreren. Zet de punt onder de hoek uit de mal op
   het oppervlak en duw langzaam in de richting van de punt tot hij erdoor gaat. De hoogste waarde vlak vóór het
   prikken is de kracht loodrecht op het kussen: precies wat het model "prikkracht" noemt. Lees uit de video af hoe
   diep het oppervlak was ingedeukt. Noteer bij welke hoek de punt wegglijdt in plaats van te grijpen.
2. **Uitsteken.** Steek loodrecht in en draai door tot de punt aan de overkant van onderen tegen het oppervlak drukt.
   De punt trekt het kussen dan omhoog: de weegschaal zakt onder nul, en dat verschil is de kracht. Lees uit de video
   af hoe ver het oppervlak opbolde vóór de punt doorkwam.
3. **Schuiven in plaats van draaien.** Steek loodrecht in tot halverwege de boog en schuif de naald langzaam opzij,
   zonder te draaien. Meet hoe ver je kunt schuiven voordat het gat zichtbaar inscheurt.
4. **Draad doortrekken.** Draai na een steek de naald langs de boog eruit. Trek de draad dan recht langs het
   steekkanaal omhoog, langzaam (ongeveer 2 cm per seconde) en snel (ongeveer 10 cm per seconde): de daling op de
   weegschaal is de sleepkracht. Trek daarna onder 45°, 90°, 135° en 180° ten opzichte van het kanaal (180° is terug
   over de wond) en noteer per hoek en snelheid: geen effect, de wondrand verbleekt, het uitsteekgat rekt op, of de
   draad snijdt door.
5. **Strijken met de schacht.** Druk het lijf van de naald (niet de punt) plat op het kussen en noteer bij welke
   indrukking het oppervlak beschadigt.

## Wat het model nu voorspelt

Naald: straal 4 mm, boog 135°. Kussen 4 mm dik. Registerwaarden van ronde 7 (allemaal placeholder).

| Hoek van de punt met het oppervlak | Prikkracht (N) | Indrukking vóór het prikken (mm) | Kracht bij het uitsteken (N) | Optillen vóór het uitsteken (mm) |
| --- | --- | --- | --- | --- |
| 90° | 0,60 | 0,56 | 0,48 | 0,46 |
| 60° | 0,69 | 0,62 | 0,55 | 0,52 |
| 45° | 0,85 | 0,73 | 0,68 | 0,61 |
| 30° | 1,20 | 0,94 | 0,96 | 0,80 |
| 20° | glijdt weg | – | glijdt weg | – |

Afwijking van de naaldboog waarbij een gat scheurt: 2,3 mm.

| Doortrekhoek ten opzichte van het steekkanaal | Belasting van de wondrand bij 20 mm/s (N) | Bij 100 mm/s (N) |
| --- | --- | --- |
| 0° | 0,00 | 0,00 |
| 45° | 0,45 | 1,17 |
| 90° | 0,94 | 2,46 |
| 135° | 1,41 | 3,67 |
| 180° | 1,78 | 4,64 |

Om de tweede tabel te lezen: boven 1,0 N verbleekt de wondrand in de simulator, boven 3,5 N snijdt de draad door (de
doorscheurkracht van kunsthuid ligt rond 3,3–4,1 N; Potter et al. 2025, zie `packages/parameters/data/or.json`). Bij
het fysieke kussen is alleen het effect te zien, niet de belasting zelf; de sleepkracht uit meting 4 is wel te wegen.

## Wat elke meting in het register bepaalt

| Meting | Registerwaarde |
| --- | --- |
| Prikkracht bij 90° | `or.puncture_force_n` |
| Indrukking en kracht bij 90°, 60°, 45° en 30° | `or.indent_k1_n_mm`, `or.indent_k2_n_mm2` (de veer F = k1·δ + k2·δ²) en de hoekafhankelijkheid F / sin(hoek), een aanname die hiermee wordt getoetst |
| Hoek waarbij de punt wegglijdt | `or.skid_angle_deg` |
| Kracht en opbollen bij het uitsteken | `or.exit_puncture_factor` |
| Schuifafstand tot inscheuren | de verhouding `or.tear_force_n` / `or.lateral_k_n_mm` (los van elkaar alleen met een krachtmeter) |
| Sleepkracht langzaam en snel | `or.thread_drag_n`, `or.thread_rate_n_per_mm_s` |
| Effect per doortrekhoek en snelheid | `or.thread_hole_friction`, `or.blanch_force_n`, `or.cut_through_force_n` |
| Strijken met de schacht | `or.shaft_contact_mm` |

## Wat deze vergelijking niet kan

- Een keukenweegschaal meet alleen de kracht loodrecht op het kussen, en de snelheid van de hand is een schatting.
- De simulator kent één naald en één kussen. Met een andere naald of een ander kussen gelden andere waarden; noteer
  dan beide, zodat ze later als aparte keuze kunnen worden toegevoegd.
- Weefsel is geen kussen. Voor vaatwand, annulus of myocard zijn andere waarden nodig (ronde 8).

## Resultaten

| Meting | Mediaan | Spreiding | Opmerking |
| --- | --- | --- | --- |
| Prikkracht 90° (N) | | | |
| Indrukking 90° (mm) | | | |
| Prikkracht 60° (N) | | | |
| Prikkracht 45° (N) | | | |
| Prikkracht 30° (N) | | | |
| Hoek waarbij de punt wegglijdt (°) | | | |
| Kracht bij het uitsteken (N) | | | |
| Opbollen vóór het uitsteken (mm) | | | |
| Schuifafstand tot inscheuren (mm) | | | |
| Sleepkracht langzaam / snel (N) | | | |
| Doortrekken: effect per hoek en snelheid | | | |
| Strijken met de schacht | | | |

Uitgevoerd door: — · Datum: — · Naald en kussen: —
