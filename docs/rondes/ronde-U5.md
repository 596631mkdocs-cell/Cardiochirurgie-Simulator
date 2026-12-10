# UI-ronde U5: basis opschonen (U5a) en het startscherm (U5b)

Spoor UI. Twee pull requests, gestapeld: U5a (basis, raakt elk scherm maar verandert alleen het P-merkje en de
landmark van de trainingsmelding) en daarop U5b (alleen het startscherm). Review: de CI plus het speelmoment van de
gebruiker (geen review door Astra).

Herkomst: een audit van het startscherm op 7 december 2026 met twee hulpmiddelen, Impeccable (`/audit`, technisch:
toegankelijkheid, schermformaten, tokens) en unslop (sjabloonsporen en een richting). Score van Impeccable 12/20. Het
verslag staat in het project als `ui-audit-startscherm.md`; de takenlijst is een Sheet van de gebruiker. Beslissingen
van de gebruiker (10 december): hoofdletterlabels alleen op het startscherm vervangen (taak 10), en akkoord met de
richting "nuchter, exact, rustig onder druk" met een klein live monitorfragment op het startscherm (taak 11).

## Wat verandert niet

Engine, model, scoring, scenario's, meldingen en debrief. Kleuren, maten en indeling van alle andere schermen dan het
startscherm; in U5a blijft de berekende stijl van elk element gelijk, behalve het P-merkje en de trainingsmelding.

## U5a: basis

| | Criterium | Controle |
| --- | --- | --- |
| U5a.1 | Eén `:root` voor de hele app: elke token heeft één definitie. De oude set bovenaan `styles.css` is weg; de monitorkleuren die alleen daar stonden, staan nu in de basis | e2e "U5a.1" |
| U5a.2 | Het P-merkje is 12 px (`--fs-xs`, de ondergrens van de basis) in plaats van 10 px, met dezelfde regelhoogte (14 px), zodat geen regel met een P-merkje hoger wordt; het past in de trainingsbalk | e2e "U5a.2"; de bestaande controle dat de balk ≤ 30 px hoog is |
| U5a.3 | De trainingsmelding is een landmark met naam (`aside`, "Trainingsmelding"), zodat een schermlezer hem vindt bij het springen tussen landmarks; alle tekst op het startscherm staat in een landmark | e2e "U5a.3" |
| U5a.4 | Verder geen verschil: op start, IC-lijst, register, lab, review, MDO en OK is de berekende stijl van elk element gelijk aan `main`, behalve `.pmark` | eigen controle (meetscript, uitkomst in de pull request) |
| U5a.5 | Alle bestaande controles blijven groen | `pnpm check` |

## U5b: startscherm

Criteria volgen in de pull request van U5b, vóór de code.
