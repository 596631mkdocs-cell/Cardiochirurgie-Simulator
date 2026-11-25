# Kalibratie ronde 6: vooraf vastgelegd

Vastgelegd op 25 november 2026, voordat er antwoorden zijn. Dit document zegt welke vragen voor kalibratie en welke
voor toetsing zijn, wat het model per vraag berekent en hoe we straks vergelijken. Wat het model voorspelt, staat in
een apart bestand dat de invuller pas na het invullen ziet.

## Wat vastligt

| Onderdeel | Bestand | SHA-256 |
| --- | --- | --- |
| Vragenlijst R6-1 | `content/kalibratie/R6-vragen.json` | `8703e05a731191eeae06221e0c018f39af23f60a6b8e8b8fc0843ed957eca98f` |
| Modelvoorspelling | `docs/kalibratie/R6-modelvoorspelling.json` | `c26533fc6908f83782d8ce9ff652bed72502465094e81b4c7cbf4029b5394c27` |

Het model is dat van release R2.5b: engine 0.4.0, scenario's V2 en V7 versie 0.7.0, commit `9386fd1`. De
voorspelling is opnieuw te berekenen met `npx vite-node scripts/dev/kalibratie_voorspel.ts`; de test in
`content/test/ronde6.test.ts` bewaakt dat beide bestanden niet meer veranderen.

## Hoe het model een vraag beantwoordt

- Het model draait de casus zoals de leerling die krijgt, met dezelfde gebeurtenissen in de tijdlijn. Het MDO en het
  einde van de casus staan uit, zodat de meting niet afbreekt.
- Een ingreep loopt direct, zonder de tijd van de opdracht aan de verpleegkundige of het wachten op een collega. Zo
  telt de vragenlijst ook: vanaf het moment dat de ingreep loopt.
- Bij de vragen over de stolling (B1–B7, B12) valt de geplande escalatie van de nabloeding weg (`naadlijn`): de
  vraag sluit een nieuwe chirurgische bron uit. Bij B8–B11 is de bloeding gestopt door de stolling normaal te zetten.
- Begint na en maximaal na: het moment waarop de verandering 10% en 90% van haar grootste waarde bereikt.
- Een eenheid erytrocyten is 275 mL en een eenheid trombocyten 300 mL (aanname A117).

| Vraag | Doel | Wat het model meet | Informeert |
| --- | --- | --- | --- |
| A1 | kalibratie | Tijd vanaf de start tot de MAP onder 60 | bloeding in het pericard (V2), `peri.*` |
| A2 | toets | Tijd vanaf de start tot de stilstand | bloeding en escalatie, `peri.*`, stilstand |
| A3 | kalibratie | CVD bij MAP 60 | `peri.p0`, `peri.vref_ml_kg` |
| A4 | kalibratie | Hartfrequentie bij MAP 60 | `baro.gain` |
| A5 | kalibratie | Volume in het pericard bij MAP 60 | `peri.*`, pericardvolume bij de start |
| A6 | toets | Hoogste MAP in 30 min na 500 mL kristalloïd bij MAP 60 | vulling bij tamponade |
| A7 | toets | Tijd vanaf de start van die bolus tot MAP onder 50 | vulling bij tamponade, bloeding |
| A8 | kalibratie | Hoogste MAP in 15 min na noradrenaline 0,08 → 0,20 bij MAP 60 | noradrenaline |
| A9 | kalibratie | Extra drainvolume in 10 min na strippen bij MAP 60 (tegen dezelfde run zonder) | `peri.drain_strip_*`, `peri.evac_tau_s` |
| A10 | kalibratie | Tijd van besluit tot open pericard bij resternotomie | `resternotomy.duration_s` |
| A11 | toets | MAP 2 min na het openen bij MAP 50 | herstel na ontlasten |
| A12 | kalibratie | Tijd van besluit tot open borstkas op de OK | `reexpl.open_s` |
| B1 | kalibratie | Drainproductie na 30 min als % van nu, na alleen protamine | `coag.w_heparin`, `bleed.med_max_ml_kg_h` |
| B2 | kalibratie | Idem, na alleen fibrinogeenconcentraat 4 g | `coag.w_fib`, drempels fibrinogeen |
| B3 | kalibratie | Idem, na alleen 1 eenheid trombocyten | `coag.w_plt`, drempels trombocyten |
| B4 | kalibratie | Idem, na alleen temperatuur 36,8 °C | `coag.temp_loss_per_c`, `coag.w_factor` |
| B5 | toets | Drainproductie na 60 min na alles tegelijk | stollingsmodel als geheel |
| B6 | kalibratie | Stijging fibrinogeen 15 min na 4 g | `coag.fib_rise_per_mg_kg` |
| B7 | kalibratie | Stijging trombocyten 1 uur na de start van 1 eenheid | `blood.plt_conc`, `fluid.plt.*` |
| B8 | kalibratie | Stijging Hb 1 uur na de start van 1 eenheid erytrocyten, zonder bloeding | `blood.rbc_hb`, `fluid.ery.*` |
| B9 | kalibratie | Hb aan het eind van 1000 mL kristalloïd in 30 min, zonder bloeding | `fluid.kristalloid.*` |
| B10 | toets | MAP na 1000 mL bloedverlies in 30 min, niets vervangen | circulatie bij bloedverlies |
| B11 | toets | Hartfrequentie in dezelfde situatie | `baro.gain` |
| B12 | kalibratie | Tijd van besluit tot bloeding onder controle bij re-exploratie | `reexpl.duration_s` |

## Waarom deze verdeling

De kalibratievragen gaan elk over één mechanisme of één tijd: de druk-volumerelatie van het pericard, één
stollingsproduct, één proces. De toetsvragen gaan over het beloop dat uit die onderdelen samen volgt: hoe lang tot
een stilstand, wat een bolus bij tamponade doet, wat alle stollingsmaatregelen samen doen, en hoe de circulatie op
bloedverlies reageert. B11 toetst daarbij de baroreflex die met A4 is gekalibreerd, in een andere casus.

## Hoe we vergelijken

1. Per vraag de afwijking z = (model − typisch) / (hoog − laag). Zonder laag en hoog geldt als breedte de helft van
   het typische antwoord (aanname A118). Begint na en maximaal na tellen op dezelfde manier, met een breedte van
   minstens 1 minuut.
2. Kalibratie (ronde 6b): alleen de parameters die bij de kalibratievragen staan, binnen hun registerbereik. We
   minimaliseren de som van z² over de kalibratievragen. Een waarde buiten het bereik alleen met een vastgelegde
   reden, als aanname en open vraag.
3. Toets: met het gekalibreerde model per toetsvraag of de voorspelling tussen laag en hoog valt. De toets is
   geslaagd als dat bij minstens 5 van de 7 toetsvragen zo is.
4. Op toetsvragen wordt niet bijgesteld. Faalt de toets, dan rapporteren we welke vragen en waarom. Een aanpassing
   daarna is een nieuwe kalibratie en vraagt nieuwe toetsvragen.
5. Bij meer clinici telt per waarde de mediaan. Niemand ziet andermans antwoorden of de modelvoorspelling voor het
   eigen invullen af is.
6. De grenzen laag en hoog bepalen in ronde 6b ook de spreiding tussen patiënten in V2 en V7.
