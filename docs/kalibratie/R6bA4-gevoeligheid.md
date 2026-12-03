# Gevoeligheidsanalyse per casus (ronde 6b-A.4)

Gegenereerd door `npx vite-node scripts/dev/r6bA4_gevoeligheid.ts` uit `R6bA4-gevoeligheid.json`; niet met de hand bewerken.

Model: engine 0.6.0, commit `54ca9e2`.

**Wat dit is.** Dit rapport toont de gevoeligheid van het model binnen de bereiken van het register. Alle waarden en bereiken zijn placeholder; het is geen klinische waarheid. Het zegt welke waarden het beloop van een casus in het model bepalen, en dus waar het oordeel van een clinicus het meeste uitmaakt.

**Hoe gemeten.** Per casus drie stappen.

1. Screening: elke registerwaarde met een bereik, en de ernst van het beloop, los op de onder- en bovengrens van het bereik voor de populatie van de casus, bij de standaardpatiënt, zonder behandeling en met de goede voorbeeldrun.
2. Bevestiging: de kandidaten (bepalend in de screening, plus de variatielijst van de casus, hooguit 25) bij de 13 vaste patiëntnummers. Bepalend: mediaan effect ten minste 10 %, of de afloop kantelt bij ten minste 3 van de 13. Rangorde: het mediaan effect, waarbij een kantelende afloop telt als ten minste 100 %. Gemeten startwaarden (in de casus gezet en in het register meetbaar) doen niet mee.
3. Samenspel: 200 gezamenlijke trekkingen van alle kandidaten; een lineair model op de gekozen waarden moet ten minste 70 % van de variantie van B1 en B2 verklaren.

Meetmaten, uit de stabilisatievoorwaarden van de casus zelf: **B1** de eerste kernwaarde zonder behandeling, gemiddeld na 5, 10, 15 minuten; **B2** de gemiddelde relatieve afstand tot alle kernvoorwaarden met goed spel, over de tijdslimiet van de casus; **B3** de afloop en het moment waarop de run eindigt. Effect = de grootste relatieve verschuiving van B1, van B2 (gedeeld door de B2 zonder behandeling), of van het eindmoment zonder behandeling of met goed spel.

## Overzicht

| Casus | Gescreend | Exact geen effect | Kandidaten | Bepalend | Gekozen | R² B1 / B2 (gekozen) | R² B1 / B2 (alle kandidaten) | Klein aantal bepaalt het beloop |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| V1 | 808 | 705 | 19 | 14 | 6 | 0,882 / 0,718 | 0,945 / 0,831 | ja |
| V2 | 808 | 694 | 10 | 9 | 6 | 0,699 / 0,655 | 0,734 / 0,662 | nee |
| V3 | 808 | 699 | 19 | 18 | 6 | 0,701 / 0,387 | 0,827 / 0,525 | nee |
| V4 | 808 | 699 | 17 | 15 | 6 | 0,0221 / 0,709 | 0,989 / 0,796 | nee |
| V5 | 808 | 720 | 10 | 6 | 6 | 0,594 / 0,351 | 0,61 / 0,38 | nee |
| V6 | 808 | 716 | 15 | 10 | 6 | 0,868 / 0,861 | 0,876 / 0,908 | ja |
| V7 | 808 | 677 | 15 | 12 | 6 | 0,663 / 0,247 | 0,912 / 0,279 | nee |
| V8 | 807 | 735 | 6 | 5 | 5 | 0,941 / 0,325 | 0,941 / 0,33 | nee |
| K1 | 808 | 687 | 21 | 17 | 6 | 0,192 / 0,39 | 0,585 / 0,543 | nee |
| K6 | 807 | 703 | 17 | 14 | 6 | 0,65 / 0,928 | 0,762 / 0,987 | nee |
| K7 | 808 | 677 | 14 | 10 | 6 | 0,379 / 0,0922 | 0,445 / 0,125 | nee |

## V1: Hypovolemie na CABG

Kernvoorwaarden: map >= 65, hr <= 105, cvp >= 4. Standaardpatiënt zonder behandeling: overleden op 2044 s, B1 = 56,1; met goed spel: gestabiliseerd op 1009 s, B2 = 0,0182.

| Waarde | Soort | Bereik | Mediaan effect | Kantelt bij | Ondergrens (standaardpatiënt) | Bovengrens (standaardpatiënt) |
| --- | --- | --- | --- | --- | --- | --- |
| `ernst` | ernst van het beloop | 0,8–1,2 | 83 % | 13 van 13 | map zonder behandeling +12 %; afstand tot stabiel bij goed spel −2 % (van de afstand zonder behandeling); einde zonder behandeling 1800 s in plaats van 2044 s; einde met goed spel 779 s in plaats van 1009 s; zonder behandeling: tijd verstreken in plaats van overleden | map zonder behandeling −18 %; afstand tot stabiel bij goed spel +22 % (van de afstand zonder behandeling); einde zonder behandeling 1671 s in plaats van 2044 s; einde met goed spel 1800 s in plaats van 1009 s; goed spel: tijd verstreken in plaats van gestabiliseerd |
| `baro.a_v` | modelwaarde | 0,05–0,25 | 51 % | 12 van 13 | map zonder behandeling −25 %; afstand tot stabiel bij goed spel +15 % (van de afstand zonder behandeling); einde zonder behandeling 1639 s in plaats van 2044 s; einde met goed spel 1800 s in plaats van 1009 s; goed spel: tijd verstreken in plaats van gestabiliseerd | map zonder behandeling +7 %; afstand tot stabiel bij goed spel −2 % (van de afstand zonder behandeling); einde zonder behandeling 2338 s in plaats van 2044 s; einde met goed spel 779 s in plaats van 1009 s |
| `hemo.stressed_fraction` | modelwaarde | 0,2–0,35 | 51 % | 11 van 13 | map zonder behandeling −18 %; afstand tot stabiel bij goed spel +12 % (van de afstand zonder behandeling); einde zonder behandeling 1670 s in plaats van 2044 s; einde met goed spel 1800 s in plaats van 1009 s; goed spel: tijd verstreken in plaats van gestabiliseerd | map zonder behandeling +5 %; afstand tot stabiel bij goed spel −2 % (van de afstand zonder behandeling); einde zonder behandeling 2250 s in plaats van 2044 s; einde met goed spel 779 s in plaats van 1009 s |
| `hemo.msfp0` | modelwaarde | 8–25 | 53 % | 9 van 13 | map zonder behandeling +6 %; afstand tot stabiel bij goed spel −2 % (van de afstand zonder behandeling); einde zonder behandeling 2000 s in plaats van 2044 s; einde met goed spel 779 s in plaats van 1009 s | map zonder behandeling −3 %; afstand tot stabiel bij goed spel +6 % (van de afstand zonder behandeling); einde zonder behandeling 2082 s in plaats van 2044 s; einde met goed spel 1800 s in plaats van 1009 s; goed spel: tijd verstreken in plaats van gestabiliseerd |
| `baro.gain` | modelwaarde | 1–6 | 55 % | 8 van 13 | map zonder behandeling −28 %; afstand tot stabiel bij goed spel +18 % (van de afstand zonder behandeling); einde zonder behandeling 1660 s in plaats van 2044 s; einde met goed spel 1800 s in plaats van 1009 s; goed spel: tijd verstreken in plaats van gestabiliseerd | map zonder behandeling +7 %; afstand tot stabiel bij goed spel −1 % (van de afstand zonder behandeling); einde zonder behandeling 2074 s in plaats van 2044 s; einde met goed spel 909 s in plaats van 1009 s |
| `hemo.beta_rv` | modelwaarde | 0,5–2 | 57 % | 8 van 13 | map zonder behandeling −2 %; afstand tot stabiel bij goed spel −2 % (van de afstand zonder behandeling); einde zonder behandeling 2029 s in plaats van 2044 s; einde met goed spel 779 s in plaats van 1009 s | map zonder behandeling +3 %; afstand tot stabiel bij goed spel +13 % (van de afstand zonder behandeling); einde met goed spel 1800 s in plaats van 1009 s; goed spel: tijd verstreken in plaats van gestabiliseerd |

Samenspel: 200 trekkingen, 0 door het model geweigerd.

## V2: Tamponade na hartchirurgie

Kernvoorwaarden: map >= 65, hr <= 110, pPeri <= 2. Standaardpatiënt zonder behandeling: overleden op 2014 s, B1 = 62,2; met goed spel: gestabiliseerd op 1119 s, B2 = 0,325.

**Geen klein aantal waarden bepaalt dit beloop**: de gekozen waarden verklaren 69,9 % (B1) en 65,5 % (B2) van de variantie; alle 10 kandidaten samen 73,4 % en 66,2 %. Ook alle kandidaten samen halen de grens niet lineair: het beloop hangt niet-lineair af van deze waarden (drempels, kantelpunten).

| Waarde | Soort | Bereik | Mediaan effect | Kantelt bij | Ondergrens (standaardpatiënt) | Bovengrens (standaardpatiënt) |
| --- | --- | --- | --- | --- | --- | --- |
| `peri.vref_ml_kg` | modelwaarde | 1,2–2,5 | 30 % | 8 van 13 | map zonder behandeling −14 %; afstand tot stabiel bij goed spel +6 % (van de afstand zonder behandeling); einde zonder behandeling 1617 s in plaats van 2014 s | map zonder behandeling +12 %; afstand tot stabiel bij goed spel −7 % (van de afstand zonder behandeling); einde zonder behandeling 2100 s in plaats van 2014 s; einde met goed spel 779 s in plaats van 1119 s; zonder behandeling: tijd verstreken in plaats van overleden |
| `reexpl.open_s` | proces- of teamtijd | 300–1200 | 54 % | 0 van 13 | map zonder behandeling +0 %; afstand tot stabiel bij goed spel −2 % (van de afstand zonder behandeling); einde met goed spel 819 s in plaats van 1119 s | map zonder behandeling +0 %; afstand tot stabiel bij goed spel +8 % (van de afstand zonder behandeling); einde met goed spel 1719 s in plaats van 1119 s |
| `peri.p0` | modelwaarde | 0,5–2 | 40 % | 1 van 13 | map zonder behandeling +9 %; afstand tot stabiel bij goed spel −7 % (van de afstand zonder behandeling); einde zonder behandeling 2675 s in plaats van 2014 s; einde met goed spel 779 s in plaats van 1119 s | map zonder behandeling −36 %; afstand tot stabiel bij goed spel +16 % (van de afstand zonder behandeling); einde zonder behandeling 1358 s in plaats van 2014 s |
| `peri.drain_strip_gain` | modelwaarde | 0,2–0,8 | 30 % | 0 van 13 | map zonder behandeling +0 %; afstand tot stabiel bij goed spel +10 % (van de afstand zonder behandeling) | map zonder behandeling +0 %; afstand tot stabiel bij goed spel −5 % (van de afstand zonder behandeling); einde met goed spel 779 s in plaats van 1119 s |
| `peri.evac_tau_s` | modelwaarde | 60–600 | 30 % | 0 van 13 | map zonder behandeling +1 %; afstand tot stabiel bij goed spel −5 % (van de afstand zonder behandeling); einde zonder behandeling 2068 s in plaats van 2014 s; einde met goed spel 779 s in plaats van 1119 s | map zonder behandeling −0 %; afstand tot stabiel bij goed spel +5 % (van de afstand zonder behandeling); einde zonder behandeling 2003 s in plaats van 2014 s |
| `ernst` | ernst van het beloop | 0,8–1,2 | 19 % | 1 van 13 | map zonder behandeling +3 %; afstand tot stabiel bij goed spel −1 % (van de afstand zonder behandeling); einde zonder behandeling 2318 s in plaats van 2014 s | map zonder behandeling −4 %; afstand tot stabiel bij goed spel +1 % (van de afstand zonder behandeling); einde zonder behandeling 1781 s in plaats van 2014 s |

Samenspel: 200 trekkingen, 0 door het model geweigerd.

## V3: Vasoplegie na langdurige bypass

Kernvoorwaarden: map >= 65. Standaardpatiënt zonder behandeling: overleden op 1271 s, B1 = 36,4; met goed spel: gestabiliseerd op 964 s, B2 = 0,03.

**Geen klein aantal waarden bepaalt dit beloop**: de gekozen waarden verklaren 70,1 % (B1) en 38,7 % (B2) van de variantie; alle 19 kandidaten samen 82,7 % en 52,5 %. Ook alle kandidaten samen halen de grens niet lineair: het beloop hangt niet-lineair af van deze waarden (drempels, kantelpunten).

| Waarde | Soort | Bereik | Mediaan effect | Kantelt bij | Ondergrens (standaardpatiënt) | Bovengrens (standaardpatiënt) |
| --- | --- | --- | --- | --- | --- | --- |
| `baro.gain` | modelwaarde | 1–6 | 93 % | 13 van 13 | map zonder behandeling −34 %; afstand tot stabiel bij goed spel +96 % (van de afstand zonder behandeling); einde zonder behandeling 1063 s in plaats van 1271 s; einde met goed spel 1362 s in plaats van 964 s; goed spel: overleden in plaats van gestabiliseerd | map zonder behandeling +41 %; afstand tot stabiel bij goed spel −3 % (van de afstand zonder behandeling); einde zonder behandeling 1500 s in plaats van 1271 s; einde met goed spel 874 s in plaats van 964 s; zonder behandeling: tijd verstreken in plaats van overleden |
| `ernst` | ernst van het beloop | 0,85–1,15 | 55 % | 13 van 13 | map zonder behandeling +51 %; afstand tot stabiel bij goed spel −4 % (van de afstand zonder behandeling); einde zonder behandeling 1500 s in plaats van 1271 s; einde met goed spel 773 s in plaats van 964 s; zonder behandeling: tijd verstreken in plaats van overleden | map zonder behandeling −24 %; afstand tot stabiel bij goed spel +9 % (van de afstand zonder behandeling); einde zonder behandeling 1173 s in plaats van 1271 s; einde met goed spel 1409 s in plaats van 964 s |
| `isch.cpp_rel_crit` | modelwaarde | 0,45–0,75 | 44 % | 12 van 13 | map zonder behandeling +44 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); einde zonder behandeling 1500 s in plaats van 1271 s; einde met goed spel 950 s in plaats van 964 s; zonder behandeling: tijd verstreken in plaats van overleden | map zonder behandeling −22 %; afstand tot stabiel bij goed spel +4 % (van de afstand zonder behandeling); einde zonder behandeling 1176 s in plaats van 1271 s; einde met goed spel 1109 s in plaats van 964 s |
| `baro.a_svr` | modelwaarde | 0,2–0,6 | 33 % | 10 van 13 | map zonder behandeling −24 %; afstand tot stabiel bij goed spel +5 % (van de afstand zonder behandeling); einde zonder behandeling 1174 s in plaats van 1271 s; einde met goed spel 1098 s in plaats van 964 s | map zonder behandeling +47 %; afstand tot stabiel bij goed spel −2 % (van de afstand zonder behandeling); einde zonder behandeling 1500 s in plaats van 1271 s; einde met goed spel 904 s in plaats van 964 s; zonder behandeling: tijd verstreken in plaats van overleden |
| `hemo.t_sys0` | modelwaarde | 0,25–0,35 | 22 % | 10 van 13 | map zonder behandeling +38 %; afstand tot stabiel bij goed spel −1 % (van de afstand zonder behandeling); einde zonder behandeling 1500 s in plaats van 1271 s; einde met goed spel 942 s in plaats van 964 s; zonder behandeling: tijd verstreken in plaats van overleden | map zonder behandeling −5 %; afstand tot stabiel bij goed spel +2 % (van de afstand zonder behandeling); einde zonder behandeling 1204 s in plaats van 1271 s; einde met goed spel 1024 s in plaats van 964 s |
| `hemo.tsys_hr_exponent` | modelwaarde | 0,3–0,7 | 19 % | 8 van 13 | map zonder behandeling −4 %; afstand tot stabiel bij goed spel +2 % (van de afstand zonder behandeling); einde zonder behandeling 1206 s in plaats van 1271 s; einde met goed spel 1009 s in plaats van 964 s | map zonder behandeling +39 %; afstand tot stabiel bij goed spel −1 % (van de afstand zonder behandeling); einde zonder behandeling 1500 s in plaats van 1271 s; einde met goed spel 946 s in plaats van 964 s; zonder behandeling: tijd verstreken in plaats van overleden |

Samenspel: 200 trekkingen, 0 door het model geweigerd.

## V4: Laag-outputsyndroom na klepvervanging

Kernvoorwaarden: ci >= 2,2, map >= 65, svo2 >= 0,55. Standaardpatiënt zonder behandeling: overleden op 2026 s, B1 = 1,77; met goed spel: gestabiliseerd op 855 s, B2 = 0,0393.

**Geen klein aantal waarden bepaalt dit beloop**: de gekozen waarden verklaren 2,21 % (B1) en 70,9 % (B2) van de variantie; alle 17 kandidaten samen 98,9 % en 79,6 %. Met alle kandidaten samen wel: ook waarden onder de drempel tellen samen mee.

| Waarde | Soort | Bereik | Mediaan effect | Kantelt bij | Ondergrens (standaardpatiënt) | Bovengrens (standaardpatiënt) |
| --- | --- | --- | --- | --- | --- | --- |
| `drug.dobutamine.contractility.ec50` | modelwaarde | 2–10 | 107 % | 13 van 13 | ci zonder behandeling +0 %; afstand tot stabiel bij goed spel −1 % (van de afstand zonder behandeling); einde met goed spel 640 s in plaats van 855 s | ci zonder behandeling +0 %; afstand tot stabiel bij goed spel +4 % (van de afstand zonder behandeling); einde met goed spel 1800 s in plaats van 855 s; goed spel: tijd verstreken in plaats van gestabiliseerd |
| `drug.dobutamine.contractility.emax` | modelwaarde | 0,4–1,2 | 107 % | 13 van 13 | ci zonder behandeling +0 %; afstand tot stabiel bij goed spel +6 % (van de afstand zonder behandeling); einde met goed spel 1800 s in plaats van 855 s; goed spel: tijd verstreken in plaats van gestabiliseerd | ci zonder behandeling +0 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); einde met goed spel 674 s in plaats van 855 s |
| `o2.vo2_per_kg` | modelwaarde | 3–4 | 107 % | 13 van 13 | ci zonder behandeling +0 %; afstand tot stabiel bij goed spel −1 % (van de afstand zonder behandeling); einde met goed spel 853 s in plaats van 855 s | ci zonder behandeling +0 %; afstand tot stabiel bij goed spel +21 % (van de afstand zonder behandeling); einde zonder behandeling 2024 s in plaats van 2026 s; einde met goed spel 1800 s in plaats van 855 s; goed spel: tijd verstreken in plaats van gestabiliseerd |
| `o2.shunt_base` | modelwaarde | 0,02–0,3 | 107 % | 12 van 13 | ci zonder behandeling +0 %; afstand tot stabiel bij goed spel −2 % (van de afstand zonder behandeling); einde met goed spel 853 s in plaats van 855 s | ci zonder behandeling −0 %; afstand tot stabiel bij goed spel +21 % (van de afstand zonder behandeling); einde zonder behandeling 2025 s in plaats van 2026 s; einde met goed spel 1800 s in plaats van 855 s; goed spel: tijd verstreken in plaats van gestabiliseerd |
| `drug.dobutamine.hr.emax` | modelwaarde | 0,1–0,6 | 79 % | 9 van 13 | ci zonder behandeling +0 %; afstand tot stabiel bij goed spel +1 % (van de afstand zonder behandeling); einde met goed spel 1800 s in plaats van 855 s; goed spel: tijd verstreken in plaats van gestabiliseerd | ci zonder behandeling +0 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); einde met goed spel 721 s in plaats van 855 s |
| `drug.dobutamine.svr.emax` | modelwaarde | -0,35–0 | 83 % | 9 van 13 | ci zonder behandeling +0 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); einde met goed spel 718 s in plaats van 855 s | ci zonder behandeling +0 %; afstand tot stabiel bij goed spel +1 % (van de afstand zonder behandeling); einde met goed spel 1800 s in plaats van 855 s; goed spel: tijd verstreken in plaats van gestabiliseerd |

Samenspel: 200 trekkingen, 0 door het model geweigerd.

## V5: Boezemfibrilleren met hypotensie na klepchirurgie

Kernvoorwaarden: map >= 65, hr <= 110. Standaardpatiënt zonder behandeling: tijd verstreken op 2700 s, B1 = 63,2; met goed spel: gestabiliseerd op 479 s, B2 = 0,0374.

**Geen klein aantal waarden bepaalt dit beloop**: de gekozen waarden verklaren 59,4 % (B1) en 35,1 % (B2) van de variantie; alle 10 kandidaten samen 61 % en 38 %. Ook alle kandidaten samen halen de grens niet lineair: het beloop hangt niet-lineair af van deze waarden (drempels, kantelpunten).

| Waarde | Soort | Bereik | Mediaan effect | Kantelt bij | Ondergrens (standaardpatiënt) | Bovengrens (standaardpatiënt) |
| --- | --- | --- | --- | --- | --- | --- |
| `hemo.beta_lv` | modelwaarde | 0,2–1 | 23 % | 9 van 13 | map zonder behandeling −2 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 2098 s in plaats van 2700 s; zonder behandeling: overleden in plaats van tijd verstreken | map zonder behandeling +0 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling) |
| `hemo.tsys_hr_exponent` | modelwaarde | 0,3–0,7 | 59 % | 9 van 13 | map zonder behandeling −14 %; afstand tot stabiel bij goed spel +75 % (van de afstand zonder behandeling); einde zonder behandeling 1977 s in plaats van 2700 s; einde met goed spel 2411 s in plaats van 479 s; zonder behandeling: overleden in plaats van tijd verstreken; goed spel: overleden in plaats van gestabiliseerd | map zonder behandeling +3 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling) |
| `hemo.t_sys0` | modelwaarde | 0,25–0,35 | 24 % | 6 van 13 | map zonder behandeling +3 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling) | map zonder behandeling −10 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 2558 s in plaats van 2700 s; zonder behandeling: overleden in plaats van tijd verstreken |
| `hemo.beta_fail_gain` | modelwaarde | 0–3 | 11 % | 6 van 13 | map zonder behandeling +0 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 2425 s in plaats van 2700 s; zonder behandeling: overleden in plaats van tijd verstreken | map zonder behandeling +0 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling) |
| `isch.cpp_rel_crit` | modelwaarde | 0,45–0,75 | 11 % | 3 van 13 | map zonder behandeling +0 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling) | map zonder behandeling −3 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 3143 s in plaats van 2700 s; zonder behandeling: overleden in plaats van tijd verstreken |
| `baro.gain` | modelwaarde | 1–6 | 6 % | 4 van 13 | map zonder behandeling −5 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling) | map zonder behandeling +2 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling) |

Samenspel: 200 trekkingen, 0 door het model geweigerd.

## V6: Acute hypoxemie na extubatie

Kernvoorwaarden: sao2 >= 0,92, rr <= 26, paco2 <= 50. Standaardpatiënt zonder behandeling: overleden op 1740 s, B1 = 0,751; met goed spel: gestabiliseerd op 833 s, B2 = 0,00606.

| Waarde | Soort | Bereik | Mediaan effect | Kantelt bij | Ondergrens (standaardpatiënt) | Bovengrens (standaardpatiënt) |
| --- | --- | --- | --- | --- | --- | --- |
| `ernst` | ernst van het beloop | 0,85–1,15 | 83 % | 13 van 13 | sao2 zonder behandeling +5 %; afstand tot stabiel bij goed spel −1 % (van de afstand zonder behandeling); einde zonder behandeling 1500 s in plaats van 1740 s; einde met goed spel 740 s in plaats van 833 s; zonder behandeling: tijd verstreken in plaats van overleden | sao2 zonder behandeling −5 %; afstand tot stabiel bij goed spel +4 % (van de afstand zonder behandeling); einde zonder behandeling 1658 s in plaats van 1740 s; einde met goed spel 1500 s in plaats van 833 s; goed spel: tijd verstreken in plaats van gestabiliseerd |
| `o2.atel_tau_recruit` | modelwaarde | 120–900 | 83 % | 13 van 13 | sao2 zonder behandeling +0 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); einde met goed spel 713 s in plaats van 833 s | sao2 zonder behandeling +0 %; afstand tot stabiel bij goed spel +31 % (van de afstand zonder behandeling); einde met goed spel 1500 s in plaats van 833 s; goed spel: tijd verstreken in plaats van gestabiliseerd |
| `o2.shunt_base` | modelwaarde | 0,02–0,3 | 83 % | 13 van 13 | sao2 zonder behandeling +8 %; afstand tot stabiel bij goed spel −1 % (van de afstand zonder behandeling); einde zonder behandeling 1796 s in plaats van 1740 s; einde met goed spel 539 s in plaats van 833 s | sao2 zonder behandeling −40 %; afstand tot stabiel bij goed spel +57 % (van de afstand zonder behandeling); einde zonder behandeling 1540 s in plaats van 1740 s; einde met goed spel 1500 s in plaats van 833 s; goed spel: tijd verstreken in plaats van gestabiliseerd |
| `o2.vo2_per_kg` | modelwaarde | 3–4 | 83 % | 13 van 13 | sao2 zonder behandeling +2 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); einde zonder behandeling 1743 s in plaats van 1740 s; einde met goed spel 766 s in plaats van 833 s | sao2 zonder behandeling −3 %; afstand tot stabiel bij goed spel +18 % (van de afstand zonder behandeling); einde zonder behandeling 1738 s in plaats van 1740 s; einde met goed spel 1500 s in plaats van 833 s; goed spel: tijd verstreken in plaats van gestabiliseerd |
| `o2.atel_max_recruitable` | modelwaarde | 0,4–0,9 | 80 % | 12 van 13 | sao2 zonder behandeling +0 %; afstand tot stabiel bij goed spel +31 % (van de afstand zonder behandeling); einde met goed spel 1500 s in plaats van 833 s; goed spel: tijd verstreken in plaats van gestabiliseerd | sao2 zonder behandeling +0 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); einde met goed spel 771 s in plaats van 833 s |
| `o2.recruit_peep50` | modelwaarde | 3–10 | 79 % | 10 van 13 | sao2 zonder behandeling +0 %; afstand tot stabiel bij goed spel −1 % (van de afstand zonder behandeling); einde met goed spel 728 s in plaats van 833 s | sao2 zonder behandeling +0 %; afstand tot stabiel bij goed spel +20 % (van de afstand zonder behandeling); einde met goed spel 1500 s in plaats van 833 s; goed spel: tijd verstreken in plaats van gestabiliseerd |

Samenspel: 200 trekkingen, 0 door het model geweigerd.

## V7: Nabloeding met stollingsstoornis

Kernvoorwaarden: map >= 65, drainRate <= 150, hb >= 7,5. Standaardpatiënt zonder behandeling: overleden op 5867 s, B1 = 67,5; met goed spel: gestabiliseerd op 2096 s, B2 = 0,0946.

**Geen klein aantal waarden bepaalt dit beloop**: de gekozen waarden verklaren 66,3 % (B1) en 24,7 % (B2) van de variantie; alle 15 kandidaten samen 91,2 % en 27,9 %. Ook alle kandidaten samen halen de grens niet lineair: het beloop hangt niet-lineair af van deze waarden (drempels, kantelpunten).

| Waarde | Soort | Bereik | Mediaan effect | Kantelt bij | Ondergrens (standaardpatiënt) | Bovengrens (standaardpatiënt) |
| --- | --- | --- | --- | --- | --- | --- |
| `bleed.med_max_ml_kg_h` | modelwaarde | 1–8 | 158 % | 13 van 13 | map zonder behandeling +0 %; afstand tot stabiel bij goed spel −1 % (van de afstand zonder behandeling); einde zonder behandeling 5400 s in plaats van 5867 s; einde met goed spel 1511 s in plaats van 2096 s; zonder behandeling: tijd verstreken in plaats van overleden | map zonder behandeling −1 %; afstand tot stabiel bij goed spel +5 % (van de afstand zonder behandeling); einde zonder behandeling 5375 s in plaats van 5867 s; einde met goed spel 5400 s in plaats van 2096 s; goed spel: tijd verstreken in plaats van gestabiliseerd |
| `coag.plt_crit` | modelwaarde | 30–100 | 158 % | 13 van 13 | map zonder behandeling +0 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); einde zonder behandeling 5899 s in plaats van 5867 s; einde met goed spel 1511 s in plaats van 2096 s | map zonder behandeling −0 %; afstand tot stabiel bij goed spel +4 % (van de afstand zonder behandeling); einde zonder behandeling 5792 s in plaats van 5867 s; einde met goed spel 5400 s in plaats van 2096 s; goed spel: tijd verstreken in plaats van gestabiliseerd |
| `coag.fib_crit` | modelwaarde | 1–2 | 156 % | 12 van 13 | map zonder behandeling +0 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); einde zonder behandeling 5964 s in plaats van 5867 s; einde met goed spel 1511 s in plaats van 2096 s | map zonder behandeling +0 %; afstand tot stabiel bij goed spel +5 % (van de afstand zonder behandeling); einde met goed spel 5400 s in plaats van 2096 s; goed spel: tijd verstreken in plaats van gestabiliseerd |
| `coag.plt_adequate` | modelwaarde | 80–150 | 151 % | 8 van 13 | map zonder behandeling +0 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); einde zonder behandeling 5875 s in plaats van 5867 s; einde met goed spel 1746 s in plaats van 2096 s | map zonder behandeling −0 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 5860 s in plaats van 5867 s; einde met goed spel 5400 s in plaats van 2096 s; goed spel: tijd verstreken in plaats van gestabiliseerd |
| `coag.fib_rise_per_mg_kg` | modelwaarde | 0,01–0,025 | 149 % | 8 van 13 | map zonder behandeling +0 %; afstand tot stabiel bij goed spel +49 % (van de afstand zonder behandeling); einde met goed spel 3311 s in plaats van 2096 s | map zonder behandeling +0 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); einde met goed spel 1511 s in plaats van 2096 s |
| `coag.w_fib` | modelwaarde | 0,1–0,5 | 57 % | 3 van 13 | map zonder behandeling +0 %; afstand tot stabiel bij goed spel −1 % (van de afstand zonder behandeling); einde zonder behandeling 5400 s in plaats van 5867 s; einde met goed spel 1511 s in plaats van 2096 s; zonder behandeling: tijd verstreken in plaats van overleden | map zonder behandeling −0 %; afstand tot stabiel bij goed spel +2 % (van de afstand zonder behandeling); einde zonder behandeling 5685 s in plaats van 5867 s; einde met goed spel 3311 s in plaats van 2096 s |

Samenspel: 200 trekkingen, 0 door het model geweigerd.

## V8: Ventrikelfibrilleren na hartchirurgie

Kernvoorwaarden: map >= 60, hr >= 50. Standaardpatiënt zonder behandeling: overleden op 640 s, B1 = 18,5; met goed spel: gestabiliseerd op 419 s, B2 = 0,037.

**Geen klein aantal waarden bepaalt dit beloop**: de gekozen waarden verklaren 94,1 % (B1) en 32,5 % (B2) van de variantie; alle 6 kandidaten samen 94,1 % en 33 %. Ook alle kandidaten samen halen de grens niet lineair: het beloop hangt niet-lineair af van deze waarden (drempels, kantelpunten).

| Waarde | Soort | Bereik | Mediaan effect | Kantelt bij | Ondergrens (standaardpatiënt) | Bovengrens (standaardpatiënt) |
| --- | --- | --- | --- | --- | --- | --- |
| `arrest.noflow_death_s` | modelwaarde | 300–900 | 47 % | 0 van 13 | map zonder behandeling +0 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 340 s in plaats van 640 s | map zonder behandeling −0 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 940 s in plaats van 640 s |
| `baro.a_v` | modelwaarde | 0,05–0,25 | 18 % | 0 van 13 | map zonder behandeling −18 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling) | map zonder behandeling +9 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling) |
| `hemo.stressed_fraction` | modelwaarde | 0,2–0,35 | 16 % | 0 van 13 | map zonder behandeling +16 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling) | map zonder behandeling −5 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling) |
| `baro.gain` | modelwaarde | 1–6 | 11 % | 0 van 13 | map zonder behandeling −11 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling) | map zonder behandeling +0 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling) |
| `rhythm.vf_shock_p0` | modelwaarde | 0,5–0,9 | 0 % | 3 van 13 | map zonder behandeling +0 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling) | map zonder behandeling +0 %; afstand tot stabiel bij goed spel −1 % (van de afstand zonder behandeling) |

Samenspel: 200 trekkingen, 0 door het model geweigerd.

## K1: Pulmonale hypertensieve crisis na VSD-sluiting

Kernvoorwaarden: pap_map_ratio < 0,6, sao2 >= 0,92, map >= 45. Standaardpatiënt zonder behandeling: overleden op 1132 s, B1 = 1,01; met goed spel: gestabiliseerd op 488 s, B2 = 0,0786.

**Geen klein aantal waarden bepaalt dit beloop**: de gekozen waarden verklaren 19,2 % (B1) en 39 % (B2) van de variantie; alle 21 kandidaten samen 58,5 % en 54,3 %. Ook alle kandidaten samen halen de grens niet lineair: het beloop hangt niet-lineair af van deze waarden (drempels, kantelpunten).

| Waarde | Soort | Bereik | Mediaan effect | Kantelt bij | Ondergrens (standaardpatiënt) | Bovengrens (standaardpatiënt) |
| --- | --- | --- | --- | --- | --- | --- |
| `drug.ino.pvr.emax` | modelwaarde | -0,7–-0,1 | 123 % | 9 van 13 | pap_map_ratio zonder behandeling +0 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); einde met goed spel 420 s in plaats van 488 s | pap_map_ratio zonder behandeling +0 %; afstand tot stabiel bij goed spel +5 % (van de afstand zonder behandeling); einde met goed spel 1200 s in plaats van 488 s; goed spel: tijd verstreken in plaats van gestabiliseerd |
| `pvr.ph_sensitivity` | modelwaarde | 1–6 | 104 % | 7 van 13 | pap_map_ratio zonder behandeling +1 %; afstand tot stabiel bij goed spel +2 % (van de afstand zonder behandeling); einde zonder behandeling 1157 s in plaats van 1132 s; einde met goed spel 995 s in plaats van 488 s | pap_map_ratio zonder behandeling −2 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); einde zonder behandeling 1130 s in plaats van 1132 s; einde met goed spel 438 s in plaats van 488 s |
| `sed.stress_block` | modelwaarde | 0,5–1 | 89 % | 6 van 13 | pap_map_ratio zonder behandeling −4 %; afstand tot stabiel bij goed spel +8 % (van de afstand zonder behandeling); einde zonder behandeling 1093 s in plaats van 1132 s; einde met goed spel 878 s in plaats van 488 s | pap_map_ratio zonder behandeling +1 %; afstand tot stabiel bij goed spel −1 % (van de afstand zonder behandeling); einde zonder behandeling 1141 s in plaats van 1132 s; einde met goed spel 438 s in plaats van 488 s |
| `pvr.stress_gain` | modelwaarde | 0–2 | 32 % | 0 van 13 | pap_map_ratio zonder behandeling −7 %; afstand tot stabiel bij goed spel −5 % (van de afstand zonder behandeling); einde zonder behandeling 1710 s in plaats van 1132 s; einde met goed spel 419 s in plaats van 488 s | pap_map_ratio zonder behandeling +0 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling) |
| `co2.vd_alv_lowflow` | modelwaarde | 0,05–0,4 | 30 % | 0 van 13 | pap_map_ratio zonder behandeling +1 %; afstand tot stabiel bij goed spel −1 % (van de afstand zonder behandeling); einde zonder behandeling 1150 s in plaats van 1132 s; einde met goed spel 447 s in plaats van 488 s | pap_map_ratio zonder behandeling −1 %; afstand tot stabiel bij goed spel +3 % (van de afstand zonder behandeling); einde zonder behandeling 895 s in plaats van 1132 s; einde met goed spel 594 s in plaats van 488 s |
| `arrest.noflow_death_s` | modelwaarde | 300–900 | 27 % | 0 van 13 | pap_map_ratio zonder behandeling +0 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 832 s in plaats van 1132 s | pap_map_ratio zonder behandeling +0 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 1432 s in plaats van 1132 s |

Samenspel: 200 trekkingen, 0 door het model geweigerd.

## K6: Totaal AV-blok na VSD-sluiting

Kernvoorwaarden: map >= 50, hr >= 110. Standaardpatiënt zonder behandeling: overleden op 1059 s, B1 = 23,1; met goed spel: gestabiliseerd op 431 s, B2 = 0,0121.

**Geen klein aantal waarden bepaalt dit beloop**: de gekozen waarden verklaren 65 % (B1) en 92,8 % (B2) van de variantie; alle 17 kandidaten samen 76,2 % en 98,7 %. Met alle kandidaten samen wel: ook waarden onder de drempel tellen samen mee.

| Waarde | Soort | Bereik | Mediaan effect | Kantelt bij | Ondergrens (standaardpatiënt) | Bovengrens (standaardpatiënt) |
| --- | --- | --- | --- | --- | --- | --- |
| `rhythm.avb_escape_rate` | modelwaarde | 50–85 | 109 % | 11 van 13 | map zonder behandeling −37 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 849 s in plaats van 1059 s | map zonder behandeling +111 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); einde zonder behandeling 1200 s in plaats van 1059 s; zonder behandeling: tijd verstreken in plaats van overleden |
| `baro.a_svr` | modelwaarde | 0,2–0,6 | 92 % | 6 van 13 | map zonder behandeling −25 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 901 s in plaats van 1059 s | map zonder behandeling +97 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); einde zonder behandeling 1200 s in plaats van 1059 s; zonder behandeling: tijd verstreken in plaats van overleden |
| `baro.gain` | modelwaarde | 1–6 | 45 % | 4 van 13 | map zonder behandeling −44 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 883 s in plaats van 1059 s | map zonder behandeling +6 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); einde zonder behandeling 1092 s in plaats van 1059 s |
| `isch.tau_on` | modelwaarde | 45–240 | 41 % | 0 van 13 | map zonder behandeling −37 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 866 s in plaats van 1059 s | map zonder behandeling +19 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); einde zonder behandeling 1372 s in plaats van 1059 s |
| `isch.cpp_rel_crit` | modelwaarde | 0,45–0,75 | 32 % | 1 van 13 | map zonder behandeling +6 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); einde zonder behandeling 1163 s in plaats van 1059 s | map zonder behandeling −23 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 905 s in plaats van 1059 s |
| `arrest.noflow_death_s` | modelwaarde | 300–900 | 28 % | 0 van 13 | map zonder behandeling +0 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 759 s in plaats van 1059 s | map zonder behandeling +0 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 1359 s in plaats van 1059 s |

Samenspel: 200 trekkingen, 0 door het model geweigerd.

## K7: JET na correctie van Fallot

Kernvoorwaarden: map >= 54, ci >= 2,7, hr <= 190. Standaardpatiënt zonder behandeling: overleden op 2360 s, B1 = 56,6; met goed spel: gestabiliseerd op 779 s, B2 = 0,0292.

**Geen klein aantal waarden bepaalt dit beloop**: de gekozen waarden verklaren 37,9 % (B1) en 9,22 % (B2) van de variantie; alle 14 kandidaten samen 44,5 % en 12,5 %. Ook alle kandidaten samen halen de grens niet lineair: het beloop hangt niet-lineair af van deze waarden (drempels, kantelpunten).

| Waarde | Soort | Bereik | Mediaan effect | Kantelt bij | Ondergrens (standaardpatiënt) | Bovengrens (standaardpatiënt) |
| --- | --- | --- | --- | --- | --- | --- |
| `hemo.t_sys0` | modelwaarde | 0,17–0,27 | 31 % | 10 van 13 | map zonder behandeling +2 %; afstand tot stabiel bij goed spel −1 % (van de afstand zonder behandeling); einde zonder behandeling 2100 s in plaats van 2360 s; zonder behandeling: tijd verstreken in plaats van overleden | map zonder behandeling −12 %; afstand tot stabiel bij goed spel +4 % (van de afstand zonder behandeling); einde zonder behandeling 1638 s in plaats van 2360 s |
| `hemo.tsys_hr_exponent` | modelwaarde | 0,3–0,7 | 11 % | 4 van 13 | map zonder behandeling −3 %; afstand tot stabiel bij goed spel +1 % (van de afstand zonder behandeling); einde zonder behandeling 1960 s in plaats van 2360 s | map zonder behandeling +2 %; afstand tot stabiel bij goed spel −1 % (van de afstand zonder behandeling); einde zonder behandeling 2100 s in plaats van 2360 s; zonder behandeling: tijd verstreken in plaats van overleden |
| `isch.cpp_rel_crit` | modelwaarde | 0,45–0,75 | 10 % | 5 van 13 | map zonder behandeling +0 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 2100 s in plaats van 2360 s; zonder behandeling: tijd verstreken in plaats van overleden | map zonder behandeling −0 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 2069 s in plaats van 2360 s |
| `baro.gain` | modelwaarde | 1–6 | 9 % | 4 van 13 | map zonder behandeling −4 %; afstand tot stabiel bij goed spel +1 % (van de afstand zonder behandeling); einde zonder behandeling 2140 s in plaats van 2360 s | map zonder behandeling +1 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); einde zonder behandeling 2538 s in plaats van 2360 s |
| `hemo.beta_lv` | modelwaarde | 0,2–1 | 7 % | 5 van 13 | map zonder behandeling −0 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 2226 s in plaats van 2360 s | map zonder behandeling +0 %; afstand tot stabiel bij goed spel −1 % (van de afstand zonder behandeling); einde zonder behandeling 2100 s in plaats van 2360 s; zonder behandeling: tijd verstreken in plaats van overleden |
| `rhythm.atrial_kick` | modelwaarde | 0,15–0,25 | 6 % | 3 van 13 | map zonder behandeling +5 %; afstand tot stabiel bij goed spel −3 % (van de afstand zonder behandeling); einde zonder behandeling 2100 s in plaats van 2360 s; zonder behandeling: tijd verstreken in plaats van overleden | map zonder behandeling +2 %; afstand tot stabiel bij goed spel −2 % (van de afstand zonder behandeling); einde zonder behandeling 2100 s in plaats van 2360 s; zonder behandeling: tijd verstreken in plaats van overleden |

Samenspel: 200 trekkingen, 0 door het model geweigerd.

## Dekking van de vragenlijst

Welke kalibratievraag van R6-1 noemt een gekozen waarde in `informeert`? Uit `content/kalibratie/R6-vragen.json`.

| Casus | Gekozen waarde | Soort | Gedekt door |
| --- | --- | --- | --- |
| V2 | `peri.vref_ml_kg` | modelwaarde | A1, A3, A5 |
| V2 | `reexpl.open_s` | proces- of teamtijd | A12 |
| V2 | `peri.p0` | modelwaarde | A1, A3, A5 |
| V2 | `peri.drain_strip_gain` | modelwaarde | A9 |
| V2 | `peri.evac_tau_s` | modelwaarde | A9 |
| V2 | `ernst` | ernst van het beloop | geen |
| V7 | `bleed.med_max_ml_kg_h` | modelwaarde | B1 |
| V7 | `coag.plt_crit` | modelwaarde | B3 |
| V7 | `coag.fib_crit` | modelwaarde | B2 |
| V7 | `coag.plt_adequate` | modelwaarde | B3 |
| V7 | `coag.fib_rise_per_mg_kg` | modelwaarde | B2, B6 |
| V7 | `coag.w_fib` | modelwaarde | B2 |

| Kalibratievraag | Casus | Noemt een gekozen waarde |
| --- | --- | --- |
| A1 | V2 | `peri.vref_ml_kg`, `peri.p0` |
| A3 | V2 | `peri.vref_ml_kg`, `peri.p0` |
| A4 | V2 | nee |
| A5 | V2 | `peri.vref_ml_kg`, `peri.p0` |
| A8 | V2 | nee |
| A9 | V2 | `peri.drain_strip_gain`, `peri.evac_tau_s` |
| A10 | V2 | nee |
| A12 | V2 | `reexpl.open_s` |
| B1 | V7 | `bleed.med_max_ml_kg_h` |
| B2 | V7 | `coag.fib_crit`, `coag.fib_rise_per_mg_kg`, `coag.w_fib` |
| B3 | V7 | `coag.plt_crit`, `coag.plt_adequate` |
| B4 | V7 | nee |
| B6 | V7 | `coag.fib_rise_per_mg_kg` |
| B7 | V7 | nee |
| B8 | V7 | nee |
| B9 | V7 | nee |
| B12 | V7 | nee |

### Concept voor de andere casussen

Wat een clinicus per gekozen waarde kan inschatten: de richting en grootteorde van het gevolg dat de meting laat zien. Alleen een concept; deze vragen staan niet in de vragenlijst.

- V1, `ernst` (ernst van het beloop): bij de ondergrens map zonder behandeling +12 %; afstand tot stabiel bij goed spel −2 % (van de afstand zonder behandeling); einde zonder behandeling 1800 s in plaats van 2044 s; einde met goed spel 779 s in plaats van 1009 s; zonder behandeling: tijd verstreken in plaats van overleden; bij de bovengrens map zonder behandeling −18 %; afstand tot stabiel bij goed spel +22 % (van de afstand zonder behandeling); einde zonder behandeling 1671 s in plaats van 2044 s; einde met goed spel 1800 s in plaats van 1009 s; goed spel: tijd verstreken in plaats van gestabiliseerd.
- V1, `baro.a_v` (modelwaarde): bij de ondergrens map zonder behandeling −25 %; afstand tot stabiel bij goed spel +15 % (van de afstand zonder behandeling); einde zonder behandeling 1639 s in plaats van 2044 s; einde met goed spel 1800 s in plaats van 1009 s; goed spel: tijd verstreken in plaats van gestabiliseerd; bij de bovengrens map zonder behandeling +7 %; afstand tot stabiel bij goed spel −2 % (van de afstand zonder behandeling); einde zonder behandeling 2338 s in plaats van 2044 s; einde met goed spel 779 s in plaats van 1009 s.
- V1, `hemo.stressed_fraction` (modelwaarde): bij de ondergrens map zonder behandeling −18 %; afstand tot stabiel bij goed spel +12 % (van de afstand zonder behandeling); einde zonder behandeling 1670 s in plaats van 2044 s; einde met goed spel 1800 s in plaats van 1009 s; goed spel: tijd verstreken in plaats van gestabiliseerd; bij de bovengrens map zonder behandeling +5 %; afstand tot stabiel bij goed spel −2 % (van de afstand zonder behandeling); einde zonder behandeling 2250 s in plaats van 2044 s; einde met goed spel 779 s in plaats van 1009 s.
- V1, `hemo.msfp0` (modelwaarde): bij de ondergrens map zonder behandeling +6 %; afstand tot stabiel bij goed spel −2 % (van de afstand zonder behandeling); einde zonder behandeling 2000 s in plaats van 2044 s; einde met goed spel 779 s in plaats van 1009 s; bij de bovengrens map zonder behandeling −3 %; afstand tot stabiel bij goed spel +6 % (van de afstand zonder behandeling); einde zonder behandeling 2082 s in plaats van 2044 s; einde met goed spel 1800 s in plaats van 1009 s; goed spel: tijd verstreken in plaats van gestabiliseerd.
- V1, `baro.gain` (modelwaarde): bij de ondergrens map zonder behandeling −28 %; afstand tot stabiel bij goed spel +18 % (van de afstand zonder behandeling); einde zonder behandeling 1660 s in plaats van 2044 s; einde met goed spel 1800 s in plaats van 1009 s; goed spel: tijd verstreken in plaats van gestabiliseerd; bij de bovengrens map zonder behandeling +7 %; afstand tot stabiel bij goed spel −1 % (van de afstand zonder behandeling); einde zonder behandeling 2074 s in plaats van 2044 s; einde met goed spel 909 s in plaats van 1009 s.
- V1, `hemo.beta_rv` (modelwaarde): bij de ondergrens map zonder behandeling −2 %; afstand tot stabiel bij goed spel −2 % (van de afstand zonder behandeling); einde zonder behandeling 2029 s in plaats van 2044 s; einde met goed spel 779 s in plaats van 1009 s; bij de bovengrens map zonder behandeling +3 %; afstand tot stabiel bij goed spel +13 % (van de afstand zonder behandeling); einde met goed spel 1800 s in plaats van 1009 s; goed spel: tijd verstreken in plaats van gestabiliseerd.
- V3, `baro.gain` (modelwaarde): bij de ondergrens map zonder behandeling −34 %; afstand tot stabiel bij goed spel +96 % (van de afstand zonder behandeling); einde zonder behandeling 1063 s in plaats van 1271 s; einde met goed spel 1362 s in plaats van 964 s; goed spel: overleden in plaats van gestabiliseerd; bij de bovengrens map zonder behandeling +41 %; afstand tot stabiel bij goed spel −3 % (van de afstand zonder behandeling); einde zonder behandeling 1500 s in plaats van 1271 s; einde met goed spel 874 s in plaats van 964 s; zonder behandeling: tijd verstreken in plaats van overleden.
- V3, `ernst` (ernst van het beloop): bij de ondergrens map zonder behandeling +51 %; afstand tot stabiel bij goed spel −4 % (van de afstand zonder behandeling); einde zonder behandeling 1500 s in plaats van 1271 s; einde met goed spel 773 s in plaats van 964 s; zonder behandeling: tijd verstreken in plaats van overleden; bij de bovengrens map zonder behandeling −24 %; afstand tot stabiel bij goed spel +9 % (van de afstand zonder behandeling); einde zonder behandeling 1173 s in plaats van 1271 s; einde met goed spel 1409 s in plaats van 964 s.
- V3, `isch.cpp_rel_crit` (modelwaarde): bij de ondergrens map zonder behandeling +44 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); einde zonder behandeling 1500 s in plaats van 1271 s; einde met goed spel 950 s in plaats van 964 s; zonder behandeling: tijd verstreken in plaats van overleden; bij de bovengrens map zonder behandeling −22 %; afstand tot stabiel bij goed spel +4 % (van de afstand zonder behandeling); einde zonder behandeling 1176 s in plaats van 1271 s; einde met goed spel 1109 s in plaats van 964 s.
- V3, `baro.a_svr` (modelwaarde): bij de ondergrens map zonder behandeling −24 %; afstand tot stabiel bij goed spel +5 % (van de afstand zonder behandeling); einde zonder behandeling 1174 s in plaats van 1271 s; einde met goed spel 1098 s in plaats van 964 s; bij de bovengrens map zonder behandeling +47 %; afstand tot stabiel bij goed spel −2 % (van de afstand zonder behandeling); einde zonder behandeling 1500 s in plaats van 1271 s; einde met goed spel 904 s in plaats van 964 s; zonder behandeling: tijd verstreken in plaats van overleden.
- V3, `hemo.t_sys0` (modelwaarde): bij de ondergrens map zonder behandeling +38 %; afstand tot stabiel bij goed spel −1 % (van de afstand zonder behandeling); einde zonder behandeling 1500 s in plaats van 1271 s; einde met goed spel 942 s in plaats van 964 s; zonder behandeling: tijd verstreken in plaats van overleden; bij de bovengrens map zonder behandeling −5 %; afstand tot stabiel bij goed spel +2 % (van de afstand zonder behandeling); einde zonder behandeling 1204 s in plaats van 1271 s; einde met goed spel 1024 s in plaats van 964 s.
- V3, `hemo.tsys_hr_exponent` (modelwaarde): bij de ondergrens map zonder behandeling −4 %; afstand tot stabiel bij goed spel +2 % (van de afstand zonder behandeling); einde zonder behandeling 1206 s in plaats van 1271 s; einde met goed spel 1009 s in plaats van 964 s; bij de bovengrens map zonder behandeling +39 %; afstand tot stabiel bij goed spel −1 % (van de afstand zonder behandeling); einde zonder behandeling 1500 s in plaats van 1271 s; einde met goed spel 946 s in plaats van 964 s; zonder behandeling: tijd verstreken in plaats van overleden.
- V4, `drug.dobutamine.contractility.ec50` (modelwaarde): bij de ondergrens ci zonder behandeling +0 %; afstand tot stabiel bij goed spel −1 % (van de afstand zonder behandeling); einde met goed spel 640 s in plaats van 855 s; bij de bovengrens ci zonder behandeling +0 %; afstand tot stabiel bij goed spel +4 % (van de afstand zonder behandeling); einde met goed spel 1800 s in plaats van 855 s; goed spel: tijd verstreken in plaats van gestabiliseerd.
- V4, `drug.dobutamine.contractility.emax` (modelwaarde): bij de ondergrens ci zonder behandeling +0 %; afstand tot stabiel bij goed spel +6 % (van de afstand zonder behandeling); einde met goed spel 1800 s in plaats van 855 s; goed spel: tijd verstreken in plaats van gestabiliseerd; bij de bovengrens ci zonder behandeling +0 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); einde met goed spel 674 s in plaats van 855 s.
- V4, `o2.vo2_per_kg` (modelwaarde): bij de ondergrens ci zonder behandeling +0 %; afstand tot stabiel bij goed spel −1 % (van de afstand zonder behandeling); einde met goed spel 853 s in plaats van 855 s; bij de bovengrens ci zonder behandeling +0 %; afstand tot stabiel bij goed spel +21 % (van de afstand zonder behandeling); einde zonder behandeling 2024 s in plaats van 2026 s; einde met goed spel 1800 s in plaats van 855 s; goed spel: tijd verstreken in plaats van gestabiliseerd.
- V4, `o2.shunt_base` (modelwaarde): bij de ondergrens ci zonder behandeling +0 %; afstand tot stabiel bij goed spel −2 % (van de afstand zonder behandeling); einde met goed spel 853 s in plaats van 855 s; bij de bovengrens ci zonder behandeling −0 %; afstand tot stabiel bij goed spel +21 % (van de afstand zonder behandeling); einde zonder behandeling 2025 s in plaats van 2026 s; einde met goed spel 1800 s in plaats van 855 s; goed spel: tijd verstreken in plaats van gestabiliseerd.
- V4, `drug.dobutamine.hr.emax` (modelwaarde): bij de ondergrens ci zonder behandeling +0 %; afstand tot stabiel bij goed spel +1 % (van de afstand zonder behandeling); einde met goed spel 1800 s in plaats van 855 s; goed spel: tijd verstreken in plaats van gestabiliseerd; bij de bovengrens ci zonder behandeling +0 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); einde met goed spel 721 s in plaats van 855 s.
- V4, `drug.dobutamine.svr.emax` (modelwaarde): bij de ondergrens ci zonder behandeling +0 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); einde met goed spel 718 s in plaats van 855 s; bij de bovengrens ci zonder behandeling +0 %; afstand tot stabiel bij goed spel +1 % (van de afstand zonder behandeling); einde met goed spel 1800 s in plaats van 855 s; goed spel: tijd verstreken in plaats van gestabiliseerd.
- V5, `hemo.beta_lv` (modelwaarde): bij de ondergrens map zonder behandeling −2 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 2098 s in plaats van 2700 s; zonder behandeling: overleden in plaats van tijd verstreken; bij de bovengrens map zonder behandeling +0 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling).
- V5, `hemo.tsys_hr_exponent` (modelwaarde): bij de ondergrens map zonder behandeling −14 %; afstand tot stabiel bij goed spel +75 % (van de afstand zonder behandeling); einde zonder behandeling 1977 s in plaats van 2700 s; einde met goed spel 2411 s in plaats van 479 s; zonder behandeling: overleden in plaats van tijd verstreken; goed spel: overleden in plaats van gestabiliseerd; bij de bovengrens map zonder behandeling +3 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling).
- V5, `hemo.t_sys0` (modelwaarde): bij de ondergrens map zonder behandeling +3 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); bij de bovengrens map zonder behandeling −10 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 2558 s in plaats van 2700 s; zonder behandeling: overleden in plaats van tijd verstreken.
- V5, `hemo.beta_fail_gain` (modelwaarde): bij de ondergrens map zonder behandeling +0 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 2425 s in plaats van 2700 s; zonder behandeling: overleden in plaats van tijd verstreken; bij de bovengrens map zonder behandeling +0 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling).
- V5, `isch.cpp_rel_crit` (modelwaarde): bij de ondergrens map zonder behandeling +0 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); bij de bovengrens map zonder behandeling −3 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 3143 s in plaats van 2700 s; zonder behandeling: overleden in plaats van tijd verstreken.
- V5, `baro.gain` (modelwaarde): bij de ondergrens map zonder behandeling −5 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); bij de bovengrens map zonder behandeling +2 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling).
- V6, `ernst` (ernst van het beloop): bij de ondergrens sao2 zonder behandeling +5 %; afstand tot stabiel bij goed spel −1 % (van de afstand zonder behandeling); einde zonder behandeling 1500 s in plaats van 1740 s; einde met goed spel 740 s in plaats van 833 s; zonder behandeling: tijd verstreken in plaats van overleden; bij de bovengrens sao2 zonder behandeling −5 %; afstand tot stabiel bij goed spel +4 % (van de afstand zonder behandeling); einde zonder behandeling 1658 s in plaats van 1740 s; einde met goed spel 1500 s in plaats van 833 s; goed spel: tijd verstreken in plaats van gestabiliseerd.
- V6, `o2.atel_tau_recruit` (modelwaarde): bij de ondergrens sao2 zonder behandeling +0 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); einde met goed spel 713 s in plaats van 833 s; bij de bovengrens sao2 zonder behandeling +0 %; afstand tot stabiel bij goed spel +31 % (van de afstand zonder behandeling); einde met goed spel 1500 s in plaats van 833 s; goed spel: tijd verstreken in plaats van gestabiliseerd.
- V6, `o2.shunt_base` (modelwaarde): bij de ondergrens sao2 zonder behandeling +8 %; afstand tot stabiel bij goed spel −1 % (van de afstand zonder behandeling); einde zonder behandeling 1796 s in plaats van 1740 s; einde met goed spel 539 s in plaats van 833 s; bij de bovengrens sao2 zonder behandeling −40 %; afstand tot stabiel bij goed spel +57 % (van de afstand zonder behandeling); einde zonder behandeling 1540 s in plaats van 1740 s; einde met goed spel 1500 s in plaats van 833 s; goed spel: tijd verstreken in plaats van gestabiliseerd.
- V6, `o2.vo2_per_kg` (modelwaarde): bij de ondergrens sao2 zonder behandeling +2 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); einde zonder behandeling 1743 s in plaats van 1740 s; einde met goed spel 766 s in plaats van 833 s; bij de bovengrens sao2 zonder behandeling −3 %; afstand tot stabiel bij goed spel +18 % (van de afstand zonder behandeling); einde zonder behandeling 1738 s in plaats van 1740 s; einde met goed spel 1500 s in plaats van 833 s; goed spel: tijd verstreken in plaats van gestabiliseerd.
- V6, `o2.atel_max_recruitable` (modelwaarde): bij de ondergrens sao2 zonder behandeling +0 %; afstand tot stabiel bij goed spel +31 % (van de afstand zonder behandeling); einde met goed spel 1500 s in plaats van 833 s; goed spel: tijd verstreken in plaats van gestabiliseerd; bij de bovengrens sao2 zonder behandeling +0 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); einde met goed spel 771 s in plaats van 833 s.
- V6, `o2.recruit_peep50` (modelwaarde): bij de ondergrens sao2 zonder behandeling +0 %; afstand tot stabiel bij goed spel −1 % (van de afstand zonder behandeling); einde met goed spel 728 s in plaats van 833 s; bij de bovengrens sao2 zonder behandeling +0 %; afstand tot stabiel bij goed spel +20 % (van de afstand zonder behandeling); einde met goed spel 1500 s in plaats van 833 s; goed spel: tijd verstreken in plaats van gestabiliseerd.
- V8, `arrest.noflow_death_s` (modelwaarde): bij de ondergrens map zonder behandeling +0 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 340 s in plaats van 640 s; bij de bovengrens map zonder behandeling −0 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 940 s in plaats van 640 s.
- V8, `baro.a_v` (modelwaarde): bij de ondergrens map zonder behandeling −18 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); bij de bovengrens map zonder behandeling +9 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling).
- V8, `hemo.stressed_fraction` (modelwaarde): bij de ondergrens map zonder behandeling +16 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); bij de bovengrens map zonder behandeling −5 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling).
- V8, `baro.gain` (modelwaarde): bij de ondergrens map zonder behandeling −11 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); bij de bovengrens map zonder behandeling +0 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling).
- V8, `rhythm.vf_shock_p0` (modelwaarde): bij de ondergrens map zonder behandeling +0 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); bij de bovengrens map zonder behandeling +0 %; afstand tot stabiel bij goed spel −1 % (van de afstand zonder behandeling).
- K1, `drug.ino.pvr.emax` (modelwaarde): bij de ondergrens pap_map_ratio zonder behandeling +0 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); einde met goed spel 420 s in plaats van 488 s; bij de bovengrens pap_map_ratio zonder behandeling +0 %; afstand tot stabiel bij goed spel +5 % (van de afstand zonder behandeling); einde met goed spel 1200 s in plaats van 488 s; goed spel: tijd verstreken in plaats van gestabiliseerd.
- K1, `pvr.ph_sensitivity` (modelwaarde): bij de ondergrens pap_map_ratio zonder behandeling +1 %; afstand tot stabiel bij goed spel +2 % (van de afstand zonder behandeling); einde zonder behandeling 1157 s in plaats van 1132 s; einde met goed spel 995 s in plaats van 488 s; bij de bovengrens pap_map_ratio zonder behandeling −2 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); einde zonder behandeling 1130 s in plaats van 1132 s; einde met goed spel 438 s in plaats van 488 s.
- K1, `sed.stress_block` (modelwaarde): bij de ondergrens pap_map_ratio zonder behandeling −4 %; afstand tot stabiel bij goed spel +8 % (van de afstand zonder behandeling); einde zonder behandeling 1093 s in plaats van 1132 s; einde met goed spel 878 s in plaats van 488 s; bij de bovengrens pap_map_ratio zonder behandeling +1 %; afstand tot stabiel bij goed spel −1 % (van de afstand zonder behandeling); einde zonder behandeling 1141 s in plaats van 1132 s; einde met goed spel 438 s in plaats van 488 s.
- K1, `pvr.stress_gain` (modelwaarde): bij de ondergrens pap_map_ratio zonder behandeling −7 %; afstand tot stabiel bij goed spel −5 % (van de afstand zonder behandeling); einde zonder behandeling 1710 s in plaats van 1132 s; einde met goed spel 419 s in plaats van 488 s; bij de bovengrens pap_map_ratio zonder behandeling +0 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling).
- K1, `co2.vd_alv_lowflow` (modelwaarde): bij de ondergrens pap_map_ratio zonder behandeling +1 %; afstand tot stabiel bij goed spel −1 % (van de afstand zonder behandeling); einde zonder behandeling 1150 s in plaats van 1132 s; einde met goed spel 447 s in plaats van 488 s; bij de bovengrens pap_map_ratio zonder behandeling −1 %; afstand tot stabiel bij goed spel +3 % (van de afstand zonder behandeling); einde zonder behandeling 895 s in plaats van 1132 s; einde met goed spel 594 s in plaats van 488 s.
- K1, `arrest.noflow_death_s` (modelwaarde): bij de ondergrens pap_map_ratio zonder behandeling +0 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 832 s in plaats van 1132 s; bij de bovengrens pap_map_ratio zonder behandeling +0 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 1432 s in plaats van 1132 s.
- K6, `rhythm.avb_escape_rate` (modelwaarde): bij de ondergrens map zonder behandeling −37 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 849 s in plaats van 1059 s; bij de bovengrens map zonder behandeling +111 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); einde zonder behandeling 1200 s in plaats van 1059 s; zonder behandeling: tijd verstreken in plaats van overleden.
- K6, `baro.a_svr` (modelwaarde): bij de ondergrens map zonder behandeling −25 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 901 s in plaats van 1059 s; bij de bovengrens map zonder behandeling +97 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); einde zonder behandeling 1200 s in plaats van 1059 s; zonder behandeling: tijd verstreken in plaats van overleden.
- K6, `baro.gain` (modelwaarde): bij de ondergrens map zonder behandeling −44 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 883 s in plaats van 1059 s; bij de bovengrens map zonder behandeling +6 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); einde zonder behandeling 1092 s in plaats van 1059 s.
- K6, `isch.tau_on` (modelwaarde): bij de ondergrens map zonder behandeling −37 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 866 s in plaats van 1059 s; bij de bovengrens map zonder behandeling +19 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); einde zonder behandeling 1372 s in plaats van 1059 s.
- K6, `isch.cpp_rel_crit` (modelwaarde): bij de ondergrens map zonder behandeling +6 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); einde zonder behandeling 1163 s in plaats van 1059 s; bij de bovengrens map zonder behandeling −23 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 905 s in plaats van 1059 s.
- K6, `arrest.noflow_death_s` (modelwaarde): bij de ondergrens map zonder behandeling +0 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 759 s in plaats van 1059 s; bij de bovengrens map zonder behandeling +0 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 1359 s in plaats van 1059 s.
- K7, `hemo.t_sys0` (modelwaarde): bij de ondergrens map zonder behandeling +2 %; afstand tot stabiel bij goed spel −1 % (van de afstand zonder behandeling); einde zonder behandeling 2100 s in plaats van 2360 s; zonder behandeling: tijd verstreken in plaats van overleden; bij de bovengrens map zonder behandeling −12 %; afstand tot stabiel bij goed spel +4 % (van de afstand zonder behandeling); einde zonder behandeling 1638 s in plaats van 2360 s.
- K7, `hemo.tsys_hr_exponent` (modelwaarde): bij de ondergrens map zonder behandeling −3 %; afstand tot stabiel bij goed spel +1 % (van de afstand zonder behandeling); einde zonder behandeling 1960 s in plaats van 2360 s; bij de bovengrens map zonder behandeling +2 %; afstand tot stabiel bij goed spel −1 % (van de afstand zonder behandeling); einde zonder behandeling 2100 s in plaats van 2360 s; zonder behandeling: tijd verstreken in plaats van overleden.
- K7, `isch.cpp_rel_crit` (modelwaarde): bij de ondergrens map zonder behandeling +0 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 2100 s in plaats van 2360 s; zonder behandeling: tijd verstreken in plaats van overleden; bij de bovengrens map zonder behandeling −0 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 2069 s in plaats van 2360 s.
- K7, `baro.gain` (modelwaarde): bij de ondergrens map zonder behandeling −4 %; afstand tot stabiel bij goed spel +1 % (van de afstand zonder behandeling); einde zonder behandeling 2140 s in plaats van 2360 s; bij de bovengrens map zonder behandeling +1 %; afstand tot stabiel bij goed spel −0 % (van de afstand zonder behandeling); einde zonder behandeling 2538 s in plaats van 2360 s.
- K7, `hemo.beta_lv` (modelwaarde): bij de ondergrens map zonder behandeling −0 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 2226 s in plaats van 2360 s; bij de bovengrens map zonder behandeling +0 %; afstand tot stabiel bij goed spel −1 % (van de afstand zonder behandeling); einde zonder behandeling 2100 s in plaats van 2360 s; zonder behandeling: tijd verstreken in plaats van overleden.
- K7, `rhythm.atrial_kick` (modelwaarde): bij de ondergrens map zonder behandeling +5 %; afstand tot stabiel bij goed spel −3 % (van de afstand zonder behandeling); einde zonder behandeling 2100 s in plaats van 2360 s; zonder behandeling: tijd verstreken in plaats van overleden; bij de bovengrens map zonder behandeling +2 %; afstand tot stabiel bij goed spel −2 % (van de afstand zonder behandeling); einde zonder behandeling 2100 s in plaats van 2360 s; zonder behandeling: tijd verstreken in plaats van overleden.

## Variatielijsten

Ronde 6 trekt per patiëntnummer de waarden van de variatielijst. Vergelijking met de bepalende waarden (gemeten startwaarden niet meegeteld). De lijsten veranderen in 6b-A.4 niet.

| Casus | Bepalend en in de lijst | Alleen in de lijst | Alleen bepalend (gekozen) |
| --- | --- | --- | --- |
| V1 | `baro.gain`, `hemo.stressed_fraction`, `hemo.k_lv` | `fluid.kristalloid.f_loss` | `ernst`, `baro.a_v`, `hemo.msfp0`, `hemo.beta_rv` |
| V2 | `baro.gain`, `peri.vref_ml_kg` | `hemo.k_rv` | `reexpl.open_s`, `peri.p0`, `peri.drain_strip_gain`, `peri.evac_tau_s`, `ernst` |
| V3 | `baro.gain`, `drug.noradrenaline.svr.ec50`, `drug.vasopressine.svr.ec50` | `fluid.kristalloid.f_loss` | `ernst`, `isch.cpp_rel_crit`, `baro.a_svr`, `hemo.t_sys0`, `hemo.tsys_hr_exponent` |
| V4 | `baro.gain`, `drug.dobutamine.contractility.ec50`, `hemo.k_lv` | `drug.adrenaline.contractility.ec50`, `drug.milrinon.contractility.ec50` | `drug.dobutamine.contractility.emax`, `o2.vo2_per_kg`, `o2.shunt_base`, `drug.dobutamine.hr.emax`, `drug.dobutamine.svr.emax` |
| V5 | `baro.gain` | `rhythm.atrial_kick`, `rhythm.amio_rate_reduction`, `rhythm.amio_conversion_per_min`, `rhythm.af_cv_success` | `hemo.beta_lv`, `hemo.tsys_hr_exponent`, `hemo.t_sys0`, `hemo.beta_fail_gain`, `isch.cpp_rel_crit` |
| V6 | – | `baro.gain`, `vent.compliance_per_kg`, `spont.co2_gain`, `spont.resp_depression`, `pvr.hpv_gain` | `ernst`, `o2.atel_tau_recruit`, `o2.shunt_base`, `o2.vo2_per_kg`, `o2.atel_max_recruitable`, `o2.recruit_peep50` |
| V7 | `bleed.med_max_ml_kg_h` | `baro.gain`, `coag.temp_loss_per_c`, `hemo.stressed_fraction` | `coag.plt_crit`, `coag.fib_crit`, `coag.plt_adequate`, `coag.fib_rise_per_mg_kg`, `coag.w_fib` |
| V8 | `baro.gain`, `rhythm.vf_shock_p0` | `rhythm.vf_shock_decay_min` | `arrest.noflow_death_s`, `baro.a_v`, `hemo.stressed_fraction` |
| K1 | `baro.gain`, `pvr.stress_gain`, `pvr.ph_sensitivity`, `drug.ino.pvr.ec50` | – | `drug.ino.pvr.emax`, `sed.stress_block`, `co2.vd_alv_lowflow`, `arrest.noflow_death_s` |
| K6 | `baro.gain`, `rhythm.avb_escape_rate` | `hemo.k_lv` | `baro.a_svr`, `isch.tau_on`, `isch.cpp_rel_crit`, `arrest.noflow_death_s` |
| K7 | `baro.gain`, `rhythm.atrial_kick` | `rhythm.jet_cooling_per_c`, `rhythm.amio_rate_reduction` | `hemo.t_sys0`, `hemo.tsys_hr_exponent`, `isch.cpp_rel_crit`, `hemo.beta_lv` |

## Bevindingen aan de rand (voor 6b-A.5)

Uit de screening van de standaardpatiënt. Hier verandert in 6b-A.4 niets aan; dit is de invoer voor 6b-A.5.

### V1

- Goed spel kantelt: `hemo.hr0` (gemeten startwaarde), bovengrens 100: tijd verstreken.
- Goed spel kantelt: `hemo.map0` (gemeten startwaarde), ondergrens 70: tijd verstreken.
- Goed spel kantelt: `hemo.cvp0` (gemeten startwaarde), ondergrens 2: tijd verstreken.
- Goed spel kantelt: `hemo.stressed_fraction`, ondergrens 0,2: tijd verstreken.
- Goed spel kantelt: `hemo.msfp0`, bovengrens 25: tijd verstreken.
- Goed spel kantelt: `hemo.k_rv`, ondergrens 3: tijd verstreken.
- Goed spel kantelt: `hemo.beta_rv`, bovengrens 2: tijd verstreken.
- Goed spel kantelt: `hemo.pit_transmission`, ondergrens 0,2: tijd verstreken.
- Goed spel kantelt: `baro.gain`, ondergrens 1: tijd verstreken.
- Goed spel kantelt: `baro.a_v`, ondergrens 0,05: tijd verstreken.
- Goed spel kantelt: `ernst`, bovengrens 1,2: tijd verstreken.
- Het model weigert: `hemo.mpap0` (gemeten startwaarde): Kalibratie mislukt: PVR (mPAP > LAP) = 0 (controleer de uitgangswaarden).
- Het model weigert: `hemo.spap0` (gemeten startwaarde): Kalibratie mislukt: pulmonale polsdruk (sPAP > mPAP) = 0 (controleer de uitgangswaarden).

### V2

- Het model weigert: `hemo.mpap0` (gemeten startwaarde): Kalibratie mislukt: PVR (mPAP > LAP) = -0.4316765723187317 (controleer de uitgangswaarden).
- Het model weigert: `hemo.spap0` (gemeten startwaarde): Kalibratie mislukt: pulmonale polsdruk (sPAP > mPAP) = -5.997001499250374 (controleer de uitgangswaarden).
- Het model weigert: `hemo.msfp0`: Kalibratie mislukt: Rvr (MSFP > CVD) = -0.4316765723187317 (controleer de uitgangswaarden).

### V3

- Goed spel kantelt: `baro.gain`, ondergrens 1: overleden.
- Het model weigert: `hemo.mpap0` (gemeten startwaarde): Kalibratie mislukt: PVR (mPAP > LAP) = -0.16282815803715817 (controleer de uitgangswaarden).
- Het model weigert: `hemo.spap0` (gemeten startwaarde): Kalibratie mislukt: pulmonale polsdruk (sPAP > mPAP) = -1.4992503748125936 (controleer de uitgangswaarden).
- Het model weigert: `hemo.msfp0`: Kalibratie mislukt: Rvr (MSFP > CVD) = -0.16282815803715817 (controleer de uitgangswaarden).

### V4

- Goed spel kantelt: `o2.vo2_per_kg`, bovengrens 4: tijd verstreken.
- Goed spel kantelt: `o2.shunt_base`, bovengrens 0,3: tijd verstreken.
- Goed spel kantelt: `drug.dobutamine.contractility.emax`, ondergrens 0,4: tijd verstreken.
- Goed spel kantelt: `drug.dobutamine.contractility.ec50`, bovengrens 10: tijd verstreken.
- Goed spel kantelt: `drug.dobutamine.hr.emax`, ondergrens 0,1: tijd verstreken.
- Goed spel kantelt: `drug.dobutamine.svr.emax`, bovengrens 0: tijd verstreken.
- Het model weigert: `hemo.map0` (gemeten startwaarde): Kalibratie mislukt: polsdruk (SBP > MAP) = -11.994002998500749 (controleer de uitgangswaarden).
- Het model weigert: `hemo.cvp0` (gemeten startwaarde): Kalibratie mislukt: transmurale CVD (CVD > intrathoracale druk) = -0.13658545882352957 (controleer de uitgangswaarden).
- Het model weigert: `hemo.mpap0` (gemeten startwaarde): Kalibratie mislukt: PVR (mPAP > LAP) = -1.6259625244346283 (controleer de uitgangswaarden).
- Het model weigert: `hemo.spap0` (gemeten startwaarde): Kalibratie mislukt: pulmonale polsdruk (sPAP > mPAP) = -14.992503748125936 (controleer de uitgangswaarden).
- Het model weigert: `hemo.msfp0`: Kalibratie mislukt: Rvr (MSFP > CVD) = -0.9291214425340734 (controleer de uitgangswaarden).

### V5

- Goed spel kantelt: `hemo.tsys_hr_exponent`, ondergrens 0,3: overleden.
- Het model weigert: `hemo.cvp0` (gemeten startwaarde): Kalibratie mislukt: transmurale CVD (CVD > intrathoracale druk) = -0.12655649999999996 (controleer de uitgangswaarden).
- Het model weigert: `hemo.mpap0` (gemeten startwaarde): Kalibratie mislukt: PVR (mPAP > LAP) = -0.8557701414002139 (controleer de uitgangswaarden).
- Het model weigert: `hemo.spap0` (gemeten startwaarde): Kalibratie mislukt: pulmonale polsdruk (sPAP > mPAP) = -11.994002998500749 (controleer de uitgangswaarden).
- Het model weigert: `hemo.msfp0`: Kalibratie mislukt: Rvr (MSFP > CVD) = -0.42788507070010695 (controleer de uitgangswaarden).

### V6

- Goed spel kantelt: `o2.vo2_per_kg`, bovengrens 4: tijd verstreken.
- Goed spel kantelt: `o2.shunt_base`, bovengrens 0,3: tijd verstreken.
- Goed spel kantelt: `o2.recruit_peep50`, bovengrens 10: tijd verstreken.
- Goed spel kantelt: `o2.atel_max_recruitable`, ondergrens 0,4: tijd verstreken.
- Goed spel kantelt: `o2.atel_tau_recruit`, bovengrens 900: tijd verstreken.
- Goed spel kantelt: `ernst`, bovengrens 1,15: tijd verstreken.
- Het model weigert: `hemo.mpap0` (gemeten startwaarde): Kalibratie mislukt: PVR (mPAP > LAP) = 0 (controleer de uitgangswaarden).
- Het model weigert: `hemo.spap0` (gemeten startwaarde): Kalibratie mislukt: pulmonale polsdruk (sPAP > mPAP) = -2.998500749625187 (controleer de uitgangswaarden).

### V7

- Goed spel kantelt: `bleed.med_max_ml_kg_h`, bovengrens 8: tijd verstreken.
- Goed spel kantelt: `coag.fib_crit`, bovengrens 2: tijd verstreken.
- Goed spel kantelt: `coag.plt_adequate`, bovengrens 150: tijd verstreken.
- Goed spel kantelt: `coag.plt_crit`, bovengrens 100: tijd verstreken.
- Het model weigert: `hemo.map0` (gemeten startwaarde): Kalibratie mislukt: polsdruk (SBP > MAP) = -2.998500749625187 (controleer de uitgangswaarden).
- Het model weigert: `hemo.spap0` (gemeten startwaarde): Kalibratie mislukt: pulmonale polsdruk (sPAP > mPAP) = -2.998500749625187 (controleer de uitgangswaarden).

### V8

- Goed spel kantelt: `hemo.cvp0` (gemeten startwaarde), ondergrens 2: overleden.
- Het model weigert: `hemo.mpap0` (gemeten startwaarde): Kalibratie mislukt: PVR (mPAP > LAP) = -0.18598505205213783 (controleer de uitgangswaarden).
- Het model weigert: `hemo.spap0` (gemeten startwaarde): Kalibratie mislukt: pulmonale polsdruk (sPAP > mPAP) = -2.998500749625187 (controleer de uitgangswaarden).
- Het model weigert: `hemo.msfp0`: Kalibratie mislukt: Rvr (MSFP > CVD) = 0 (controleer de uitgangswaarden).

### K1

- Goed spel kantelt: `drug.ino.pvr.emax`, bovengrens -0,1: tijd verstreken.
- Geldigheidsgrens raakt het beloop (effect 6 %): `safety.res_rel_max`; ondergrens: pap_map_ratio zonder behandeling +5 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); einde zonder behandeling 1200 s in plaats van 1132 s; zonder behandeling: tijd verstreken in plaats van overleden; bovengrens: pap_map_ratio zonder behandeling +0 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling).
- Het model weigert: `hemo.spap0` (gemeten startwaarde): Kalibratie mislukt: pulmonale polsdruk (sPAP > mPAP) = -8.995502248875562 (controleer de uitgangswaarden).
- Het model weigert: `hemo.msfp0`: Kalibratie mislukt: Rvr (MSFP > CVD) = -0.9076667644828936 (controleer de uitgangswaarden).

### K6

- Goed spel kantelt: `hemo.map0` (gemeten startwaarde), ondergrens 50: tijd verstreken.
- Het model weigert: `hemo.spap0` (gemeten startwaarde): Kalibratie mislukt: pulmonale polsdruk (sPAP > mPAP) = 0 (controleer de uitgangswaarden).
- Het model weigert: `hemo.msfp0`: Kalibratie mislukt: Rvr (MSFP > CVD) = -0.9643959372630746 (controleer de uitgangswaarden).

### K7

- Goed spel kantelt: `hemo.map0` (gemeten startwaarde), ondergrens 50: tijd verstreken.
- Geldigheidsgrens raakt het beloop (effect 0 %): `safety.contractility_max`; ondergrens: map zonder behandeling −0 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling); bovengrens: map zonder behandeling +0 %; afstand tot stabiel bij goed spel +0 % (van de afstand zonder behandeling).
- Het model weigert: `hemo.spap0` (gemeten startwaarde): Kalibratie mislukt: pulmonale polsdruk (sPAP > mPAP) = 0 (controleer de uitgangswaarden).
- Het model weigert: `hemo.msfp0`: Kalibratie mislukt: Rvr (MSFP > CVD) = -2.676598420472823 (controleer de uitgangswaarden).
