# Ronde 12 — meting voor de draad (geen productcode)

Drie rekenwijzen voor de draad door het steekkanaal, op het quasi-statische kussen van 11.1 met de snede van het
prototype van 11.2 (`scripts/dev/r11_2/`). Het voorstel met de getallen staat in `docs/rondes/ronde-12.md`, deel A; de
ruwe uitvoer van elke proef in `docs/rondes/ronde-12-meting/`. Niets hiervan wordt door de app geladen. Alle waarden
zijn modelkeuzes van de meting (placeholder, geen bron gecontroleerd).

| Bestand | Wat het is |
| --- | --- |
| `weefsel.ts` | Het weefsel zoals de draad het ziet: draadknopen van een steek, hun compliantie, de gaping als boekhouding en het wandcontact |
| `opzet.ts` | De gedeelde opzet: draad- en kussenwaarden uit het register, trekrichtingen, de vaste stap van 11.1 |
| `spandraad.ts` | Rekenwijze C: de draad als pad door knopen, per stap een evenwicht (Newton, plakken of glijden per knoop) |
| `touw.ts` | Rekenwijzen A en B: de draad als ketting van deeltjes (XPBD met snelheid, en dezelfde projectie zonder snelheid) |
| `proef0_weefsel.ts` | Het weefsel zonder draad: stijfheid onder een draadknoop, wat het kost om de wondranden te sluiten |
| `proef1_wet7.ts` | De spandraad tegen de draadwet van ronde 7, acht trekrichtingen, twee snelheden, beide kussens |
| `proef2_touw.ts` | Het touw (A, B) tegen de spandraad en de wet: kracht, stilhouden, loslaten, rekentijd per instelling |
| `proef3_beeldsnelheid.ts` | Dezelfde beweging bij 10, 30, 60, 120 en 1000 Hz en de onregelmatige reeks; andere stapgrootte |
| `proef4_wondranden.ts` | Trekt spanning de wondranden naar elkaar: aantrekken met de staart in het pincet, en de gesloten lus |
| `proef5_doorheen.ts` | Kan de draad door het weefsel: het lange eind plat over het kussen, met en zonder route over het oppervlak |
| `proef6_vooruitblik.ts` | Vooruitblik op 12.2: een worp herkennen, de knoop als wrijvingselement, een knoop van deeltjes |
| `proef7_kosten.ts` | Rekentijd en opstart bij één, twee en drie steken aan dezelfde draad |

Opnieuw draaien, vanuit de projectmap (elke proef stopt met foutcode 1 als een eigen controle faalt):

```bash
for p in proef0_weefsel proef1_wet7 proef2_touw proef3_beeldsnelheid proef4_wondranden proef5_doorheen proef6_vooruitblik proef7_kosten; do npx vite-node scripts/dev/r12/$p.ts > docs/rondes/ronde-12-meting/$p.txt; done
```

De controles gaan over de spandraad (het voorstel). Het touw van deeltjes wordt gemeten, niet geëist. De rekentijden
hangen van de machine af; de andere getallen zijn bij elke run gelijk.
