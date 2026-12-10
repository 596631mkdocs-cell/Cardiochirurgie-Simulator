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

Alleen `screens/Home.tsx`, de stijlen van het startscherm en de teksten van het startscherm. De kop (navigatie en
versielabel) hoort bij elk scherm en volgt in een eigen kleine ronde (U5c).

| | Criterium | Controle |
| --- | --- | --- |
| U5b.1 | Geen lettertegels: de rijen onder "Andere oefeningen" en "Voor experts" en de IC-tegel tonen geen afgekorte titel als icoon ("OK", "MDO", "Lab", "Rev", "Reg", de grote letters "IC"); geen `data-mark`, geen `::before`-inhoud | e2e "U5b.1" |
| U5b.2 | Het moment van het scherm: links in de IC-tegel een klein monitorfragment met twee lopende curves (ECG en arteriële druk) uit de eigen `MonitorRuntime`, op zwart zoals de monitor. Na 1,5 s staan er pixels in de kleur van beide curves. Het is decoratief (`aria-hidden`); de trainingsbalk zegt al dat golfvormen synthetisch zijn | e2e "U5b.2" |
| U5b.3 | Bij verminderde beweging tekent het fragment één sweep en staat dan stil (twee schermafdrukken met 1 s ertussen zijn gelijk) | e2e "U5b.3" |
| U5b.4 | Labels in gewone zinsopbouw: de koppen lezen "Kies je rol", "Kies een module", "Andere oefeningen", "Voor experts", zonder hoofdletters of letterafstand (A601 blijft voor de andere schermen; beslissing van de gebruiker, 10 december) | e2e "U5b.4" |
| U5b.5 | Geen lege band: het linkervlak eindigt hooguit 40 px onder de demolink, en de demolink is niet hoger dan twee regels tekst (was 130 px door de minimumhoogte van een modulekaart) | e2e "U5b.5" |
| U5b.6 | Smalle schermen: bij 390×844 en 768×1024 overlappen de rolkaarten niet, elke rolkaart toont zijn hele tekst, en er is geen horizontale scroll; onder 900 px staan beide kolommen onder elkaar | e2e "U5b.6" |
| U5b.7 | Gewone woorden: de regel bij het register is Nederlands ("… placeholder · … beoordeeld · … gevalideerd") en "technisch bewijs + taak T0" staat niet meer op het startscherm | e2e "U5b.7" |
| U5b.8 | Alle bestaande controles blijven groen, ook U1 (één hoofdknop, de twee lijsten) | `pnpm check` |
