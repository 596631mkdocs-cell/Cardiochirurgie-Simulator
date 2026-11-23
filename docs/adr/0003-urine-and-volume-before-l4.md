# ADR-0003: Urine, onderhoudsinfuus en circulerend volume vóór L4

Datum: 22 november 2026 · Status: aangenomen

## Context

§8.6 zegt dat tot L4 de urine een eenvoudige functie van de MAP is en volumeverlies een gescripte daling van het stressed
volume. Een eerste versie trok alle urine af van het circulerend volume; zonder vochtinname liep de uitgangstoestand dan
langzaam weg (de MAP daalde 0,3 mmHg per 10 minuten) en elke "stationaire" patiënt werd langzaam hypovolemisch.
Een onderhoudsinfuus compenseert dat niet, omdat het herverdelingsmodel voor een bolus (70 % naar het interstitium)
geen model van de vochtbalans in evenwicht is.

## Besluit

- Basale urine en onderhoudsinfuus worden geboekt in de vochtbalans maar veranderen het circulerend volume niet.
- Alleen de extra urine door een diureticum onttrekt volume ("volume omlaag via diurese", §8.5).
- Boluses, transfusie, drainverlies en gescript verlies veranderen het volume wel.

## Gevolgen

De uitgangstoestand is exact stationair (getest voor alle profielen). Een diureticum bij hypovolemie verergert de
hypovolemie, maar pas in de loop van tientallen minuten. In L4 wordt dit vervangen door een echt vochtbalans- en
nierfunctiemodel; dat zal de L1-referentie bewust veranderen (versieverhoging en notitie).
