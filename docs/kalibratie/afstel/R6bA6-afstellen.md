# Afstelscript: voorstellen per proefcasus (ronde 6b-A.6)

> Gegenereerd door `scripts/dev/r6bA6_afstellen.ts` uit `docs/kalibratie/afstel/voorstel-*.json`; niet met de hand
> bewerken. **Placeholder.** Het script past op eigen of tweelingdoelen binnen placeholderbereiken: geen klinische
> waarheid. Het verandert niets aan model, register of casussen; een voorstel toepassen is een eigen stap met review.

Maat: z = (model − typisch) / (hoog − laag), zonder laag en hoog de helft van het typische antwoord (A118); begint na
en maximaal na met een breedte van minstens 1 minuut. Gezocht wordt het minimum van de som van z² over de
kalibratiedoelen, binnen het registerbereik van de waarden die 6b-A.4 voor de casus koos. Toetsdoelen tellen niet mee.
Te bepalen: de standaardafwijking (in delen van het bereik) is hooguit 0.25, als elk antwoord op één
bandbreedte na bekend is; samenhang tussen waarden telt mee.

## V1

Kosten (som z²) 0.00231; 315 evaluaties, waarvan 0 afgewezen (geweigerd of ongeldig); rekentijd 158 s. Engine 0.6.0, commit 6cf075f.

| Waarde | Bereik | Register | Gevonden | sd (samen) | sd (alleen) | Te bepalen | Waarom niet | Tweeling: waar | Teruggevonden |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `ernst` | 0.8–1.2 | 1 | 0.912 | 2.5 | 0.099 | nee | samenhang: de doelen zien deze waarde vooral samen met baro.a_v (correlatie 1.00) | 0.92 | n.v.t. |
| `baro.a_v` | 0.05–0.25 | 0.18 | 0.165 | 14 | 0.17 | nee | samenhang: de doelen zien deze waarde vooral samen met ernst (correlatie 1.00) | 0.19 | n.v.t. |
| `hemo.stressed_fraction` | 0.2–0.35 | 0.3 | 0.277 | 19 | 0.15 | nee | samenhang: de doelen zien deze waarde vooral samen met baro.a_v (correlatie 1.00) | 0.245 | n.v.t. |
| `hemo.msfp0` | 8–25 | 14 | 22.4 | 19 | 0.31 | nee | geen invloed: de doelen verschuiven te weinig met deze waarde | 19.9 | n.v.t. |
| `baro.gain` | 1–6 | 4 | 2.4 | 0.64 | 0.058 | nee | samenhang: de doelen zien deze waarde vooral samen met hemo.msfp0 (correlatie 0.99) | 2.5 | n.v.t. |
| `hemo.beta_rv` | 0.5–2 | 1 | 1.58 | 0.66 | 0.32 | nee | geen invloed: de doelen verschuiven te weinig met deze waarde | 1.55 | n.v.t. |

Combinaties die de doelen wel vastleggen (sd ≤ 0.25; gewichten per waarde, in delen van het bereik):

- sd 0.045: -0.45 × `ernst` + 0.27 × `baro.a_v` + 0.3 × `hemo.stressed_fraction` + -0.15 × `hemo.msfp0` + 0.78 × `baro.gain`; tweeling teruggevonden (0.0055)

| Doel | Split | Antwoord | Model | Typisch | z | Tussen laag en hoog |
| --- | --- | --- | --- | --- | --- | --- |
| T1-1 | kalibratie | waarde | 3.68 | 3.67 | 0.023 | ja |
| T1-2 | kalibratie | waarde | 56.1 | 56 | 0.0096 | ja |
| T1-3 | kalibratie | waarde | 105 | 106 | -0.036 | ja |
| T1-4 | kalibratie | waarde | 2.49 | 2.49 | -0.0055 | ja |
| T1-5 | kalibratie | waarde | 64.5 | 64.4 | 0.0031 | ja |
| T1-5 | kalibratie | begin_min | 1.77 | 1.78 | -0.017 | ja |
| T1-5 | kalibratie | maximaal_min | 8.55 | 8.55 | 0 | ja |
| T1-6 | kalibratie | waarde | 63.7 | 63.6 | 0.0072 | ja |
| T1-7 | toets | waarde | 2.7 | 2.69 | 0.012 | ja |

## V2

Kosten (som z²) 0.0000177; 314 evaluaties, waarvan 0 afgewezen (geweigerd of ongeldig); rekentijd 362 s. Engine 0.6.0, commit 6cf075f.

| Waarde | Bereik | Register | Gevonden | sd (samen) | sd (alleen) | Te bepalen | Waarom niet | Tweeling: waar | Teruggevonden |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `peri.vref_ml_kg` | 1.2–2.5 | 1.4 | 1.7 | ∞ | 0.12 | nee | samenhang: de doelen zien deze waarde vooral samen met peri.p0 (correlatie 1.00) | 1.59 | n.v.t. |
| `reexpl.open_s` | 300–1200 | 600 | 930 | 0.21 | 0.21 | ja |  | 930 | ja (0.00018) |
| `peri.p0` | 0.5–2 | 1 | 1.14 | ∞ | 0.18 | nee | samenhang: de doelen zien deze waarde vooral samen met peri.vref_ml_kg (correlatie 1.00) | 0.95 | n.v.t. |
| `peri.drain_strip_gain` | 0.2–0.8 | 0.5 | 0.626 | ∞ | 0.16 | nee | samenhang: de doelen zien deze waarde vooral samen met peri.evac_tau_s (correlatie 1.00) | 0.62 | n.v.t. |
| `peri.evac_tau_s` | 60–600 | 240 | 226 | ∞ | 0.14 | nee | samenhang: de doelen zien deze waarde vooral samen met peri.drain_strip_gain (correlatie 1.00) | 222 | n.v.t. |
| `hemo.msfp0` | 8–25 | 14 | 19.9 | ∞ | 0.27 | nee | geen invloed: de doelen verschuiven te weinig met deze waarde | 19.9 | n.v.t. |

Combinaties die de doelen wel vastleggen (sd ≤ 0.25; gewichten per waarde, in delen van het bereik):

- sd 0.086: 0.65 × `peri.vref_ml_kg` + -0.43 × `peri.p0` + 0.37 × `peri.drain_strip_gain` + -0.45 × `peri.evac_tau_s` + 0.23 × `hemo.msfp0`; tweeling teruggevonden (0.0016)
- sd 0.12: 0.47 × `peri.vref_ml_kg` + -0.31 × `peri.p0` + -0.52 × `peri.drain_strip_gain` + 0.62 × `peri.evac_tau_s` + 0.16 × `hemo.msfp0`; tweeling teruggevonden (0.0012)
- sd 0.21: 1 × `reexpl.open_s`; tweeling teruggevonden (0.00018)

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
