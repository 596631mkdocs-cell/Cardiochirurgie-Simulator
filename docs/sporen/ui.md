# Werkstand UI-spoor

Bijgewerkt: 30 november 2026.

## Waar we zijn

U0 (inventaris en voorstellen) is samengevoegd. U1 (de basis en het startmenu volgens voorstel A, in één pull request
op verzoek van de gebruiker) is gebouwd op branch `claude/relaxed-edison-gatidk` (de cloudsessie schrijft alleen naar
die branch; geen `ui-1-…`-naam) met een pull request naar `main`. Verslag: `docs/verslag-ui-1.md`;
schermafdrukken voor en na in `docs/ui/u1/`.

- De basis staat in `apps/web/src/basis.css`, geladen na `styles.css` en `icu.css`, omdat PR #8 (OK) en PR #25 (IC)
  die twee bestanden open hadden (A601). #25 is intussen samengevoegd en in deze branch binnengehaald; #8 heeft
  `styles.css` nog open. Daarna kan de basis in `styles.css` op.
- De trainingsbalk wordt één keer getekend in `App.tsx`; `Disclaimer` tekent niets meer, zodat OK-, IC- en
  debriefscherm niet zijn aangepast.
- Het IC-scherm houdt 14 px tot U3 (A600).

## Volgende stap

1. Na de review (CI en het speelmoment van de gebruiker): U2 wordt nu het IC-scherm of de debrief, niet meer het
   startmenu (dat zit in U1). Volgorde zoals eerder voorgesteld:
   - U3: IC aan bed (B) en voorschrijven (B); kan nu, #25 is samengevoegd.
   - U4: debrief (B); kan nu.
   - OK (B) na PR #8.
2. Als PR #8 is samengevoegd: `basis.css` in `styles.css` opnemen en de oude tokens opruimen (eigen kleine PR).

## Open escalaties

Geen. Open uit de tegenlezing (zie `docs/verslag-ui-1.md`): monitorkleuren dimmen 's nachts niet, twee roden voor
HOOG; beide in U3.

## Te beslissen door de gebruiker

1. Speelmoment U1: is het startmenu zo goed, en is de nieuwe alarmkleur (HOOG donkerrood met wit, MIDDEL amber)
   duidelijk genoeg? Zonder antwoord blijft het zo.
2. De casuslijst heeft nu een accentknop per kaart (meerdere hoofdknoppen op één scherm). Voorstel: in U3 of een
   kleine PR de kaartknoppen gewoon maken. Zonder antwoord gebeurt dat in de PR van het IC-scherm.

## Nummers

Aannames A600–A699, vragen V400–V499. Uitgedeeld: A600–A602.
