# Werkstand IC-spoor

Bijgewerkt: 2026-11-27, door de opzet van de werkwijze (nog geen bouwsessie op dit spoor).

## Waar we zijn

- Rondes 1–6 zijn klaar. Ronde 6b (kalibratie) wacht voor het hoofddeel op de ingevulde vragenlijst
  (`docs/kalibratie/R6-vooraf-vastgelegd.md`). Ronde 8c (wat als in de IC) staat gepland na de OK-diepteserie, maar
  kan op dit spoor eerder, omdat het IC-spoor nu een eigen bouwer heeft.
- Volgende: **ronde 6b-A — wat zonder vragenlijst kan**. Voorstel, ter goedkeuring door de gebruiker:
  - de modelcoëfficiënten die nog als getal in de engine staan, naar het register (gedrag blijft exact gelijk;
    regressietests en replay bewijzen dat);
  - amiodaron op de sinusfrequentie (V51), baroreflex tegenover het directe effect van een adrenalinebolus bij
    zuigelingen (V52), DDD bij de bovengrens (V53), passief opwarmen in V7 (V76);
  - de ademprikkel bij hypoxemie (te zwak sinds ronde 2);
  - een gevoeligheidsanalyse per casus (`scripts/sensitivity.ts`, `docs/sensitivity.md`): welke parameters de
    uitkomst echt bepalen, zodat experts en de vragenlijst alleen daarover gaan.
  De kalibratie zelf (6b-B) blijft wachten: niets uit de toetsvragen mag hier al gebruikt worden.

## Volgende stap

1. Ronde 6b-A uitwerken in `docs/rondes/ronde-6b-A.md` met acceptatiecriteria (M1, M2, ...) en aan de
   gebruiker voorleggen.
2. Daarna tests, code, verslag `docs/verslag-ronde-6b-A.md`, PR.

## Te beslissen door de gebruiker

1. **Inhoud van 6b-A.** Akkoord met de vier onderdelen hierboven? Zonder keuze: alle vier, in die volgorde.
2. **Vragenlijst.** Wie vult de vragenlijst voor V2 en V7 in, en wanneer? Tot dan blijft 6b-B staan.

## Open escalaties

(geen)

## Nummers

Aannames A400–A599, vragen V300–V399. Laatst uitgedeeld: geen.
