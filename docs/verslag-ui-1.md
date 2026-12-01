# Verslag UI-ronde U1: basis en startmenu

Spoor UI. Eén pull request met de basis uit [`docs/ui/basis.md`](ui/basis.md) en het startmenu volgens voorstel A
([`docs/ui/README.md`](ui/README.md) §2). Het OK-scherm (PR #8) en de debrief (PR #25) zijn niet aangepast; ze krijgen
alleen de nieuwe kleuren en de trainingsbalk, zoals elk scherm.

## Wat er veranderde

- **Basis** (`apps/web/src/basis.css`, nieuw): kleuren, tekstmaten, ruimte, knoppen (min. 40 px, hoofdknop in de
  accentkleur, focusrand 3 px), panelen. De bestaande variabelen (`--panel`, `--muted`, ...) wijzen naar de nieuwe
  waarden, zodat `styles.css` en `icu.css` niet hoefden te veranderen (A601).
- **Trainingsbalk**: één vaste balk van 28 px bovenaan elk scherm, boven de navigatie en boven elke dialoog
  (`TrainingBanner` in `ui.tsx`, geplaatst in `App.tsx`). De oude regel per scherm (`Disclaimer`) tekent niets meer;
  de schermen roepen hem nog aan, zodat OK, IC en debrief niet hoefden te veranderen. Tekst ongewijzigd.
- **Alarmen**: HOOG wit op donkerrood en knipperend (niet bij "minder beweging"), MIDDEL donker op amber, LAAG cyaan
  met rand; voor het woord staat het teken ▲ ◆ ●. Een tegel buiten de grens krijgt rand en getint vlak, de waarde
  knippert niet meer (losse punt 2 uit U0). De alarmtekst loopt door op een tweede regel in plaats van afgekapt te
  worden (losse punt 1).
- **Nachtstand**: zonder filter over het hele scherm; vlakken en tekst donkerder, alarmen even fel (A602).
- **Buiten het model**: paars met stippelrand.
- **Startmenu (A)**: rol en de IC-dienst als hoofdknop in één blok; OK, MDO en lab als lijst rechts; review en
  register apart onder "Voor experts"; het demopad als link. De niveau-pil in de kop staat niet meer op het startmenu
  (de rol staat er al). Alle teksten van de modules zijn dezelfde; nieuw zijn alleen de kopjes "Andere oefeningen",
  "Voor experts" en de knoptekst "Dienst beginnen".

## Schermafdrukken

`docs/ui/u1/voor/` (main 584b0ba) en `docs/ui/u1/na/`, met dezelfde stappen gemaakt: `node docs/ui/u1/maak.mjs voor|na`
na `pnpm build`.

## Wat nog niet klopt

- De alarmtekst breekt op woorden af, hooguit drie regels, minstens 8,5 em breed. Onder 1200 px krijgt de alarmbalk
  een eigen rij in de kop (kop 108 px in plaats van 54 bij 1024 px). Een uitzonderlijk lange alarmtekst kan na drie
  regels nog worden afgekapt; de indeling van de kop is aan U3 (IC aan bed).
- De nachtstand dimt de monitorwaarden en golven niet meer (vaste kleuren in `icu/Monitor.tsx` en canvas); vroeger
  deed het filter dat wel, samen met de alarmen. Of de monitor 's nachts een eigen dimstand krijgt: in U3.
- Rood voor HOOG staat nog op twee manieren: `--al-high` (#d42b24, alarmbalk en tegels) en het oude `--alarm-high`
  (#ff4d4d, reanimatiebalk en -knop, OK-meldingen). Het oude rood wordt ook als tekstkleur gebruikt; #d42b24 haalt als
  tekst op donker het contrast niet. Gelijktrekken in U3 en de OK-PR. Amber (MIDDEL) is wel gelijkgetrokken.
- De casuslijst heeft per kaart een hoofdknop in accentkleur: meer dan één hoofdknop per scherm. Hoort bij de
  indeling van de casuslijst, niet bij de basis.
- Het IC-scherm houdt 14 px (A600).
- `pnpm stand` herkent het UI-spoor niet in zijn overzicht (het script is van de werkwijze, niet van dit spoor).

## Tegenlezing

Blind tegengelezen door de subagent `tegenlezer` (eigen werkmap). Wat hij vond en wat ermee gebeurde:

| | Bevinding | Verwerkt |
| --- | --- | --- |
| T1 | De alarmtekst brak per letter af op smallere schermen (1024 px: kop 386 px, monitortegels 0 px hoog). | Afbreken op woorden, hooguit twee regels, minstens 8,5 em breed. Nieuwe e2e-controle bij 1280 en 1024 px; mutatieproef: de oude CSS faalt (tekst 0 px breed). |
| T2 | De nachtstand dimde het IC-scherm nauwelijks: de oude tokennamen werden op `:root` uitgerekend en volgden de nachtwaarden niet. | De aliassen opnieuw gezet in de nachtstand, tekstkleur op het scherm. E2e controleert nu de berekende vlak- en tekstkleur; mutatieproef faalt. Monitorkleuren: zie "Wat nog niet klopt". |
| T3 | De controle "balk boven een dialoog" kon niet falen (de overlay begint onder de balk). | Controle vraagt nu ook positie en z-index boven de hoogste overlay (herkomst-popover, 120). |
| T4 | De herkomst-popover kon onder de balk beginnen. | `prov.tsx` houdt de onderkant van de balk als bovengrens. |
| T5 | Op smallere schermen werd de uitleg van P in de balk afgekapt. | Onder 1180 px loopt de balk over twee regels (46 px). |
| T6 | Twee roden en twee ambers voor dezelfde prioriteit. | Amber gelijkgetrokken; rood niet (contrast als tekst), zie hierboven. |
| T7 | "Voor experts" zat in het landmark "Andere oefeningen". | Twee eigen secties met eigen kop; e2e-controle aangepast. |

## Na de eerste CI

De CI van #28 was rood op "U1: nachtstand …": `cut: true` bij 1366 px. De letters op de CI-runner lopen iets breder
dan lokaal, waardoor "MAP laag: 62 mmHg (grens 65)" in de kolom van 119 px drie regels nodig had en de afkapping op
twee regels hem afsneed. De controle voor smallere schermen bleef groen, omdat die alleen het aantal regels telde en
niet of er tekst werd afgekapt. Herstel:

- De alarmbalk krijgt meer van de kop dan de patiëntregel, en het label en de knop zijn iets smaller. Bij 1366 px is
  de tekstkolom 198 px in plaats van 119.
- De afkapping ligt pas na drie regels, als vangnet.
- Onder 1200 px staat de alarmbalk op een eigen rij. Bij 1024 px viel "Geluid pauzeren" eerst over de klok.
- De controle voor smallere schermen meet nu ook afkappen en overlap met de klok.
- Lokaal nagespeeld met 0,06 em extra letterafstand in de kop, als nabootsing van een bredere letter: bij 1366, 1280 en
  1024 px wordt niets afgekapt.
