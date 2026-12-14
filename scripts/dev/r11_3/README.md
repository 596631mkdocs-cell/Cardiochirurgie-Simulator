# Ronde 11.3 — meting voor gaten die lekken (geen productcode)

Een prototype van het lekmodel per gat, van de fysica-ontwerper. De proeven sturen de echte OK-fysica aan (`OrSim`, T1,
naald uit de set) en lezen van buitenaf mee wat het product in 11.3 zelf zou bijhouden (per gat de grootste belasting, en
of de draad erin ligt). Niets hiervan wordt door de app geladen. Alle waarden zijn modelkeuzes van de meting
(placeholder, geen bron gecontroleerd).

| Bestand | Wat het is |
| --- | --- |
| `lek.ts` | Het model als pure functies: oprekking, randlengte, lekdruk, opening en stroom per gat |
| `opzet.ts` | De waarden van de meting, de meelezer op `OrSim` en hulpfuncties voor de beweging |
| `steken.ts` | De steken van de proeven: goed, uit de boog (zijwaarts, wrikken), teruggetrokken, draad doorhalen, onrustige hand |
| `proef1_steken.ts` | Welke steek lekt: per gat breedte, spleet, piek, rek, lekdruk, opening, stroom |
| `proef2_gevoeligheid.ts` | Eén waarde tegelijk anders (terugveer, rekdrempel, blijvend deel, proefdruk, E, kanaallengte); onrust van de hand |
| `proef3_beeldsnelheid.ts` | Dezelfde beweging bij 10–1000 beelden per seconde en de onregelmatige reeks; naspelen bit voor bit; rekentijd |

Draaien vanuit de projectmap (een proef stopt met foutcode 1 als een eigen controle faalt):

```bash
for p in proef1_steken proef2_gevoeligheid proef3_beeldsnelheid; do npx vite-node scripts/dev/r11_3/$p.ts; done
```

De rekentijd hangt van de machine af; de andere getallen zijn bij elke run gelijk.
