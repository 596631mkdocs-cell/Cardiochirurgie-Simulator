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

- Op 1366 px breed loopt de alarmtekst nu over drie regels ("MAP laag: 62 mmHg (grens 65)"): leesbaar, maar krap. De
  alarmbalk krijgt meer breedte in U3 (IC aan bed).
- De casuslijst heeft per kaart een hoofdknop in accentkleur: meer dan één hoofdknop per scherm. Hoort bij de
  indeling van de casuslijst, niet bij de basis.
- Het IC-scherm houdt 14 px (A600).
- `pnpm stand` herkent het UI-spoor niet in zijn overzicht (het script is van de werkwijze, niet van dit spoor).
