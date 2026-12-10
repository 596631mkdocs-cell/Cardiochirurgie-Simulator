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
| U5a.1 | Elke token heeft één definitie: de oude set bovenaan `styles.css` is weg, en geen eigenschap wordt twee keer op `:root` of `html` gezet, ook niet in `@media` (uitzondering: `--banner-h`, die per schermbreedte verschilt). De monitorkleuren die alleen in de oude set stonden, werden nergens gebruikt en zijn weg; de monitor leest zijn kleuren uit `COLORS` in `icu/Monitor.tsx` (A611) | e2e "U5a.1" |
| U5a.2 | Het P-merkje is 12 px (`--fs-xs`, de ondergrens van de basis) in plaats van 10 px, met dezelfde regelhoogte (14 px) en niet breder dan op `main` (16,5 px; de binnenruimte gaat van 4 naar 3 px), zodat geen regel hoger wordt en een merkje dat op een smalle tegel al afgesneden werd, niet verder wegvalt; het past in de trainingsbalk | e2e "U5a.2" |
| U5a.3 | De trainingsmelding is een landmark met naam (`aside`, "Trainingsmelding"), zodat een schermlezer hem vindt bij het springen tussen landmarks; alle zichtbare tekst op het startscherm staat in een landmark zoals ARIA die bepaalt (een `section` of region alleen met naam, `header`/`footer` alleen buiten sectie-inhoud) | e2e "U5a.3" |
| U5a.4 | Verder geen verschil: op start, IC-lijst, register, lab, review, MDO en OK is de berekende stijl van elk element gelijk aan `main`, behalve `.pmark` | eigen controle (meetscript, uitkomst in de pull request) |
| U5a.5 | Alle bestaande controles blijven groen | `pnpm check` |

## Tegenlezing U5a

T1 (regelhoogte niet gemeten): U5a.2 meet nu ook regelhoogte en breedte. T2 (P-merkje op de urinetegel van de IC
valt verder weg): het merkje is niet breder dan op `main`; dat merkjes op smalle IC-tegels al afgesneden werden, staat
in de werkstand voor de volgende IC-ronde van het UI-spoor. T3 (`:root` in `@media` niet geteld): U5a.1 telt elke
definitie op `:root` en `html`, ook in `@media`, met `--banner-h` als genoemde uitzondering. T4 (monitortokens
ongebruikt, `COLORS` is de echte bron): de tokens zijn weg, A611. T5 (landmarkcontrole te ruim): de controle volgt nu
de ARIA-regels en meet de tekst zelf, ook onder `display: contents`.

## U5b: startscherm

Criteria volgen in de pull request van U5b, vóór de code.
