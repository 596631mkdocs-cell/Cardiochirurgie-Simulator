# ADR-0002: Zuur-base met het base excess als toestand

Datum: 22 november 2026 · Status: aangenomen · Afwijking van §8.4 (vereenvoudiging)

## Context

§8.4 geeft `[HCO3] ≈ [HCO3]0 − ΔL`, `pH = 6,1 + log10(HCO3/(0,03·PaCO2))` en `BE ≈ 0,93·(HCO3 − 24,4 + 14,8·(pH − 7,4))`.
Als het bicarbonaat los van de PaCO2 wordt berekend, krijgt een zuiver respiratoire acidose een negatief base excess
(bijvoorbeeld −2,8 mmol/L bij PaCO2 60 mmHg). Een clinicus die het bloedgas leest, ziet dat direct als fout: bij een
acute respiratoire verandering hoort het (standard) base excess gelijk te blijven en stijgt het bicarbonaat licht.

## Besluit

Het metabole deel is de toestand: het standard base excess (SBE). Lactaat verlaagt het SBE één op één
(`ab.lactate_be_ratio`, §8.4), natriumbicarbonaat verhoogt het. pH en HCO3 worden samen opgelost uit
Henderson-Hasselbalch en dezelfde Van Slyke-vergelijking uit §8.4 (bisectie op de pH; uniek, monotoon).
Alle constanten staan in het register.

## Gevolgen

- Respiratoire veranderingen houden het BE constant; het HCO3 verandert met de buffering mee.
- Een lactaatstijging van 5 mmol/L verlaagt het HCO3 met ca. 4,3 mmol/L in plaats van exact 5 (niet-bicarbonaatbuffers
  dragen bij). Dat wijkt licht af van de letterlijke tekst in §8.4 en ligt dichter bij de fysiologie.
- Een expert moet de constanten (24,4; 14,8; 0,93; 6,1; 0,03) bevestigen; ze staan als placeholder in het register.
