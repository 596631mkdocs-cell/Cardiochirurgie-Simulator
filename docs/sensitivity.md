# Gevoeligheidsanalyse (§8.7, punt 5)

> Deze analyse gaat over één gescripte uitdaging zonder casus. De analyse per casus (ronde 6b-A.4) staat in `docs/kalibratie/R6bA4-gevoeligheid.md`.

Gegenereerd door `pnpm sensitivity` op 2026-11-22. Elke engineparameter uit het register (groepen hemo, baro, o2, pvr, lac, co2, renal, vent, ab, pulm, dyn, stress, sed) is ±20 % veranderd. Uitdaging: gescript verlies van stressed volume van 1.5 mL/kg/min gedurende 6 minuten (zoals V1), uitkomst na 10 minuten met baroreflex aan, laag L3.

Lees de tabel als een tornadodiagram: bovenaan staan de parameters die de uitkomst het sterkst sturen en dus als eerste door experts gekalibreerd moeten worden. Alle waarden zijn placeholders; de analyse toont gevoeligheid van het model, geen klinische waarheid.

## Profiel volwassene (75 kg)

Referentie na de uitdaging: MAP 76,3 mmHg, CO 4,54 L/min, SaO2 99,1 %, lactaat 1,00 mmol/L.

| Parameter | MAP −20 % / +20 % | CO −20 % / +20 % | Lactaat −20 % / +20 % | Gevoeligheid |
| --- | --- | --- | --- | --- |
| `hemo.ci0` | 76,3 / 76,3 | 3,63 / 5,45 | 1,06 / 1,00 | ███████████████████████ 23 |
| `hemo.map0` | 61,0 / 91,6 | 4,55 / 4,53 | 1,00 / 1,00 | ████████████████████ 20 |
| `hemo.bv_per_kg` | 73,3 / 78,1 | 4,21 / 4,75 | 1,01 / 1,00 | ███████████ 11 |
| `lac.l0` | 76,3 / 76,3 | 4,54 / 4,54 | 0,80 / 1,20 | ██████████ 10 |
| `ab.pk` | 76,7 / 74,8 | 4,61 / 4,31 | 1,00 / 1,01 | ███████ 7 |
| `hemo.stressed_fraction` | 75,1 / 77,3 | 4,40 / 4,65 | 1,01 / 1,00 | █████ 5 |
| `hemo.cvp0` | 75,6 / 77,1 | 4,42 / 4,66 | 1,01 / 1,00 | ████ 4 |
| `baro.a_v` | 75,5 / 77,0 | 4,44 / 4,62 | 1,01 / 1,00 | ███ 3 |
| `baro.gain` | 74,8 / 77,4 | 4,48 / 4,58 | 1,00 / 1,00 | ███ 3 |
| `hemo.pit_transmission` | 76,8 / 75,8 | 4,62 / 4,46 | 1,00 / 1,00 | ██ 2 |
| `o2.hb0` | 76,3 / 76,3 | 4,54 / 4,54 | 1,05 / 1,00 | ██ 2 |
| `o2.huefner` | 76,3 / 76,3 | 4,54 / 4,54 | 1,05 / 1,00 | ██ 2 |
| `baro.a_svr` | 75,7 / 76,8 | 4,60 / 4,49 | 1,00 / 1,00 | ██ 2 |
| `vent.peep0` | 76,7 / 75,9 | 4,60 / 4,48 | 1,00 / 1,00 | ██ 2 |
| `hemo.lap0` | 75,9 / 76,7 | 4,49 / 4,59 | 1,00 / 1,00 | ██ 2 |
| `o2.vo2_per_kg` | 76,3 / 76,3 | 4,54 / 4,54 | 1,00 / 1,04 | ██ 2 |
| `hemo.msfp0` | 76,7 / 76,0 | 4,59 / 4,50 | 1,00 / 1,00 | ██ 2 |
| `hemo.beta_rv` | 76,1 / 76,5 | 4,51 / 4,57 | 1,00 / 1,00 | █ 1 |
| `lac.ratio_crit` | 76,3 / 76,3 | 4,54 / 4,54 | 1,00 / 1,02 | █ 1 |
| `ab.vs_ph_ref` | 76,3 / 76,3 | 4,54 / 4,54 | 1,00 / 1,02 | █ 1 |

102 parameters doorgerekend; de 82 minst gevoelige staan niet in de tabel.

## Profiel zuigeling (7 kg)

Referentie na de uitdaging: MAP 56,7 mmHg, CO 1,04 L/min, SaO2 99,5 %, lactaat 1,00 mmol/L.

| Parameter | MAP −20 % / +20 % | CO −20 % / +20 % | Lactaat −20 % / +20 % | Gevoeligheid |
| --- | --- | --- | --- | --- |
| `ab.pk` | 57,4 / 50,6 | 1,08 / 0,79 | 1,00 / 1,03 | ██████████████████████████████ 36 |
| `hemo.ci0` | 56,7 / 56,7 | 0,83 / 1,25 | 1,01 / 1,00 | █████████████████████ 21 |
| `hemo.map0` | 45,3 / 68,1 | 1,05 / 1,04 | 1,00 / 1,00 | ████████████████████ 20 |
| `lac.l0` | 56,7 / 56,7 | 1,04 / 1,04 | 0,80 / 1,20 | ██████████ 10 |
| `hemo.bv_per_kg` | 54,9 / 57,7 | 0,98 / 1,09 | 1,00 / 1,00 | █████████ 9 |
| `hemo.cvp0` | 56,0 / 57,3 | 1,01 / 1,08 | 1,00 / 1,00 | █████ 5 |
| `hemo.stressed_fraction` | 55,9 / 57,3 | 1,02 / 1,07 | 1,00 / 1,00 | ████ 4 |
| `hemo.pit_transmission` | 57,1 / 56,2 | 1,06 / 1,02 | 1,00 / 1,00 | ███ 3 |
| `baro.gain` | 55,8 / 57,3 | 1,03 / 1,05 | 1,00 / 1,00 | ███ 3 |
| `baro.a_v` | 56,2 / 57,1 | 1,03 / 1,06 | 1,00 / 1,00 | ███ 3 |
| `vent.peep0` | 57,0 / 56,3 | 1,06 / 1,03 | 1,00 / 1,00 | ██ 2 |
| `hemo.msfp0` | 57,0 / 56,4 | 1,06 / 1,04 | 1,00 / 1,00 | ██ 2 |
| `baro.a_svr` | 56,3 / 57,0 | 1,06 / 1,03 | 1,00 / 1,00 | ██ 2 |
| `hemo.lap0` | 56,5 / 56,9 | 1,04 / 1,05 | 1,00 / 1,00 | █ 1 |
| `hemo.beta_rv` | 56,5 / 56,8 | 1,04 / 1,05 | 1,00 / 1,00 | █ 1 |
| `hemo.k_rv` | 56,8 / 56,6 | 1,05 / 1,04 | 1,00 / 1,00 | █ 1 |
| `hemo.hr0` | 56,7 / 56,5 | 1,05 / 1,04 | 1,00 / 1,00 | █ 1 |
| `vent.compliance_per_kg` | 56,5 / 56,7 | 1,04 / 1,05 | 1,00 / 1,00 | █ 1 |
| `vent.ti_fraction` | 56,8 / 56,6 | 1,05 / 1,04 | 1,00 / 1,00 | █ 1 |
| `vent.vt_per_kg` | 56,7 / 56,6 | 1,05 / 1,04 | 1,00 / 1,00 | █ 1 |

102 parameters doorgerekend; de 82 minst gevoelige staan niet in de tabel.

Gevoeligheid = som van de grootste relatieve verandering in MAP en CO plus de helft van die in lactaat (in %).
