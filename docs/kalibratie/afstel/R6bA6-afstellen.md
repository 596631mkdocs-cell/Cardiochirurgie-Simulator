# Afstelscript: voorstellen per proefcasus (ronde 6b-A.6)

> Gegenereerd door `scripts/dev/r6bA6_afstellen.ts` uit `docs/kalibratie/afstel/voorstel-*.json`; niet met de hand
> bewerken. **Placeholder.** Het script past op eigen of tweelingdoelen binnen placeholderbereiken: geen klinische
> waarheid. Het verandert niets aan model, register of casussen; een voorstel toepassen is een eigen stap met review.

Maat: z = (model − typisch) / (hoog − laag), zonder laag en hoog de helft van het typische antwoord (A118); begint na
en maximaal na, en een antwoord in minuten, met een breedte van minstens 1 minuut (A436). Gezocht wordt het minimum van de som van z² over de
kalibratiedoelen, binnen het registerbereik van de waarden die 6b-A.4 voor de casus koos. Toetsdoelen tellen niet mee.
Te bepalen: de standaardafwijking (in delen van het bereik) is hooguit 0.25, als elk antwoord op één
bandbreedte na bekend is; samenhang tussen waarden telt mee. **Dat hangt af van de breedte van de doelen.** De
tweelingdoelen hebben een smalle band (±10 % van het antwoord, breedte 20 %). Echte antwoorden zijn breder: de
kolom "bij A118" geeft hetzelfde oordeel als elk antwoord de breedte van A118 had (de helft van het typische antwoord);
daar ligt minder vast. Zo'n oordeel is een lineaire benadering rond de oplossing (A433).

## V1

Kosten (som z²) 0.00805; 825 evaluaties, waarvan 0 afgewezen (geweigerd of ongeldig); rekentijd 525 s. Engine 0.6.0, commit 11b843a.

Zoeker: start 1: **budget op** (401 evaluaties, niet geconvergeerd), kosten 0.0212; start 2: **budget op** (400 evaluaties, niet geconvergeerd), kosten 0.00805. Langs een richting die de doelen niet vastleggen, drijft de zoeker; daar zegt het gevonden punt niets.

| Waarde | Bereik | Register | Gevonden | sd (samen) | sd (alleen) | Te bepalen | Waarom niet | Te bepalen bij A118 (sd) | Tweeling: waar | Teruggevonden |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ernst` | 0.8–1.2 | 1 | 0.938 | > 0.25 | 0.099 | nee | samenhang: de doelen zien deze waarde vooral samen met hemo.stressed_fraction (correlatie 1.00) | nee (> 0.25) | 0.92 | n.v.t. |
| `baro.a_v` | 0.05–0.25 | 0.18 | 0.15 | > 0.25 | 0.16 | nee | samenhang: de doelen zien deze waarde vooral samen met hemo.stressed_fraction (correlatie 1.00) | nee (> 0.25) | 0.19 | n.v.t. |
| `hemo.stressed_fraction` | 0.2–0.35 | 0.3 | 0.29 | > 0.25 | 0.15 | nee | samenhang: de doelen zien deze waarde vooral samen met baro.a_v (correlatie 1.00) | nee (> 0.25) | 0.245 | n.v.t. |
| `hemo.msfp0` | 8–25 | 14 | 21 | > 0.25 | 0.25 | nee | samenhang: de doelen zien deze waarde vooral samen met hemo.stressed_fraction (correlatie 1.00) | nee (> 0.25) | 19.9 | n.v.t. |
| `baro.gain` | 1–6 | 4 | 2.52 | > 0.25 | 0.063 | nee | samenhang: de doelen zien deze waarde vooral samen met hemo.msfp0 (correlatie 0.99) | nee (> 0.25) | 2.5 | n.v.t. |
| `hemo.beta_rv` | 0.5–2 | 1 | 1.55 | > 0.25 | > 0.25 | nee | te weinig invloed alleen: over het hele bereik verschuiven de doelen samen 3.3 bandbreedtes (nodig: 4) | nee (> 0.25) | 1.55 | n.v.t. |

Combinaties die de doelen wel vastleggen (sd ≤ 0.25; gewichten per waarde, in delen van het bereik):

- sd 0.047: -0.47 × `ernst` + 0.29 × `baro.a_v` + 0.32 × `hemo.stressed_fraction` + -0.19 × `hemo.msfp0` + 0.74 × `baro.gain` + 0.1 × `hemo.beta_rv`; tweeling teruggevonden (0.0082)

Bij de breedte van A118: 1 combinatie(s) vast (sd 0.048).

| Doel | Split | Antwoord | Model | Typisch | z | Tussen laag en hoog |
| --- | --- | --- | --- | --- | --- | --- |
| T1-1 | kalibratie | waarde | 3.75 | 3.67 | 0.083 | ja |
| T1-2 | kalibratie | waarde | 56.1 | 56 | 0.01 | ja |
| T1-3 | kalibratie | waarde | 106 | 106 | 0.0023 | ja |
| T1-4 | kalibratie | waarde | 2.49 | 2.49 | 0.00079 | ja |
| T1-5 | kalibratie | waarde | 64.4 | 64.4 | -0.0059 | ja |
| T1-5 | kalibratie | begin_min | 1.78 | 1.78 | 0 | ja |
| T1-5 | kalibratie | maximaal_min | 8.52 | 8.55 | -0.019 | ja |
| T1-6 | kalibratie | waarde | 63.9 | 63.6 | 0.024 | ja |
| T1-7 | toets | waarde | 2.71 | 2.69 | 0.034 | ja |

Toets (achteraf, niet in de zoektocht): 1 van 1 antwoorden tussen laag en hoog.
Alle kalibratieantwoorden zijn glad rond de oplossing (J bij de halve stap gelijk binnen de marge).

## V2

Kosten (som z²) 0.0000177; 371 evaluaties, waarvan 0 afgewezen (geweigerd of ongeldig); rekentijd 586 s. Engine 0.6.0, commit 11b843a.

Zoeker: start 1: geconvergeerd (grootte, 194 evaluaties), kosten 0.000062; start 2: geconvergeerd (grootte, 153 evaluaties), kosten 0.0000177. Langs een richting die de doelen niet vastleggen, drijft de zoeker; daar zegt het gevonden punt niets.

| Waarde | Bereik | Register | Gevonden | sd (samen) | sd (alleen) | Te bepalen | Waarom niet | Te bepalen bij A118 (sd) | Tweeling: waar | Teruggevonden |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `peri.vref_ml_kg` | 1.2–2.5 | 1.4 | 1.7 | > 0.25 | 0.12 | nee | samenhang: de doelen zien deze waarde vooral samen met peri.p0 (correlatie 1.00) | nee (> 0.25) | 1.59 | n.v.t. |
| `reexpl.open_s` | 300–1200 | 600 | 930 | 0.21 | 0.21 | ja |  | nee (> 0.25) | 930 | ja (0.00018) |
| `peri.p0` | 0.5–2 | 1 | 1.14 | > 0.25 | 0.18 | nee | samenhang: de doelen zien deze waarde vooral samen met peri.vref_ml_kg (correlatie 1.00) | nee (> 0.25) | 0.95 | n.v.t. |
| `peri.drain_strip_gain` | 0.2–0.8 | 0.5 | 0.626 | > 0.25 | 0.16 | nee | samenhang: de doelen zien deze waarde vooral samen met peri.evac_tau_s (correlatie 1.00) | nee (> 0.25) | 0.62 | n.v.t. |
| `peri.evac_tau_s` | 60–600 | 240 | 226 | > 0.25 | 0.14 | nee | samenhang: de doelen zien deze waarde vooral samen met peri.drain_strip_gain (correlatie 1.00) | nee (> 0.25) | 222 | n.v.t. |
| `hemo.msfp0` | 8–25 | 14 | 19.9 | > 0.25 | > 0.25 | nee | te weinig invloed alleen: over het hele bereik verschuiven de doelen samen 3.7 bandbreedtes (nodig: 4) | nee (> 0.25) | 19.9 | n.v.t. |

Combinaties die de doelen wel vastleggen (sd ≤ 0.25; gewichten per waarde, in delen van het bereik):

- sd 0.086: 0.65 × `peri.vref_ml_kg` + -0.43 × `peri.p0` + 0.37 × `peri.drain_strip_gain` + -0.45 × `peri.evac_tau_s` + 0.23 × `hemo.msfp0`; tweeling teruggevonden (0.0016)
- sd 0.12: 0.47 × `peri.vref_ml_kg` + -0.31 × `peri.p0` + -0.52 × `peri.drain_strip_gain` + 0.62 × `peri.evac_tau_s` + 0.16 × `hemo.msfp0`; tweeling teruggevonden (0.0012)
- sd 0.21: 1 × `reexpl.open_s`; tweeling teruggevonden (0.00018)

Bij de breedte van A118: 1 combinatie(s) vast (sd 0.21).

| Doel | Split | Antwoord | Model | Typisch | z | Tussen laag en hoog |
| --- | --- | --- | --- | --- | --- | --- |
| A1 | kalibratie | waarde | 22.8 | 22.8 | 0 | ja |
| A2 | toets | waarde | 35.5 | 35 | 0.067 | ja |
| A3 | kalibratie | waarde | 14.8 | 14.8 | -0.00065 | ja |
| A5 | kalibratie | waarde | 306 | 306 | -0.0041 | ja |
| A6 | toets | waarde | 60.4 | 60.3 | 0.0067 | ja |
| A6 | toets | begin_min | 0.0333 | 0.0333 | 0 | ja |
| A6 | toets | maximaal_min | 1.2 | 0.6 | 0.6 | nee |
| A7 | toets | waarde | 14.5 | 13.8 | 0.22 | ja |
| A9 | kalibratie | waarde | 180 | 180 | -0.00083 | ja |
| A11 | toets | waarde | 68.1 | 68.1 | 0.0036 | ja |
| A11 | toets | begin_min | 0.0167 | 0.0167 | 0 | ja |
| A11 | toets | maximaal_min | 0.267 | 0.267 | 0 | ja |
| A12 | kalibratie | waarde | 15.5 | 15.5 | 0 | ja |

Toets (achteraf, niet in de zoektocht): 7 van 8 antwoorden tussen laag en hoog.
Alle kalibratieantwoorden zijn glad rond de oplossing (J bij de halve stap gelijk binnen de marge).
