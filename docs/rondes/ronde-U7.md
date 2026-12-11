# UI-ronde U7: het parameterregister (veld Groep, knop Opmerking)

Spoor UI. Reviewtype R0 (de CI plus het speelmoment van de gebruiker). Eén scherm: `screens/Register.tsx` en de
stijlen van het register in `icu.css`.

Aanleiding (werkstand UI, na U5a): twee dingen op het registerscherm.

- **Veld Groep.** De keuzelijst is zo breed als de langste groepstitel (de mitralisannulus, ruim 200 tekens): 1349 px.
  Hij staat daardoor op elk formaat op een eigen regel en loopt rechts buiten de werkbalk, ook op 1920 px; op een
  tablet of telefoon valt het grootste deel weg.
- **Knop Opmerking.** In elke rij staat "Opmerking" vet en in de helderste tekstkleur: het zwaarste element van de rij,
  zwaarder dan de parameter zelf. Een schermlezer hoort 1113 keer dezelfde knop "Opmerking", zonder te weten bij welke
  parameter hij hoort.

## Wat verandert niet

Engine, model, scoring, register en zijn inhoud: de groepstitels, de kolommen, het filter en het exportformaat
(`dsim-register-feedback/1`) blijven gelijk. Andere schermen niet; de werkbalk-stijl (`.toolbar`) wordt alleen binnen
het register aangevuld.

## Criteria

| | Criterium | Controle |
| --- | --- | --- |
| U7.1 | Het veld Groep past: bij 1920×1000, 1366×768, 1024×768, 844×390 en 390×844 is de keuzelijst hooguit 320 px breed, staan label en keuzelijst binnen de werkbalk, en steekt geen element van de werkbalk buiten de werkbalk of het venster uit; de pagina scrolt niet opzij | e2e "U7.1" |
| U7.2 | De keuzelijst toont de gekozen groep (afgekapt als hij niet past) en de volledige titel als tooltip; de opties houden hun volledige titel, en kiezen filtert zoals voorheen (alle zichtbare rijen horen bij die groep, even veel rijen als het register in die groep heeft) | e2e "U7.2" |
| U7.3 | De knop Opmerking zegt in beeld nog steeds "Opmerking", maar heeft voor een schermlezer een eigen naam per rij: "Opmerking bij <id>, <profiel>". Met een opmerking erin toont de knop het begin ervan; het potloodje wordt niet voorgelezen | e2e "U7.3" |
| U7.4 | De knop is rustig: normaal gewicht (400) en de tweede tekstkleur (`--text-2`), niet vetter of helderder dan de parameter-id in dezelfde rij; hij houdt de aanraakhoogte (40 px) | e2e "U7.4" |
| U7.5 | Alle bestaande controles blijven groen, ook het register (zoeken, opmerking, export, 6b-A.1 M7) | `pnpm check` |

## Eigen controle

- Schermafdrukken voor en na op 1366 en 844×390, in de pull request.
- De andere schermen met een `.toolbar` (review, lab) ongewijzigd: de nieuwe regels staan onder `.register`.
