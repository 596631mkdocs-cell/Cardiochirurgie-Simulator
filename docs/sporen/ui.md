# Werkstand UI-spoor

Bijgewerkt: 1 december 2026.

## Waar we zijn

U1 (basis en startmenu A) is samengevoegd (#28). U1.1 werkt de restpunten uit het verslag af (alarmtekst nooit
afgekapt, nachtstand dimt de monitor, één rood voor HOOG, casuslijst zonder hoofdknop per kaart, IC op 15 px, `pnpm
stand` kent het UI-spoor), op branch `claude/relaxed-edison-gatidk` met een nieuwe pull request. Verslag onderaan
`docs/verslag-ui-1.md`.

- De basis staat nog in `apps/web/src/basis.css` (A601): #31 (IC) heeft `icu.css` open.

## Volgende stap

1. Na de review (CI en het speelmoment van de gebruiker): U2 wordt nu het IC-scherm of de debrief, niet meer het
   startmenu (dat zit in U1). Volgorde zoals eerder voorgesteld:
   - U3: IC aan bed (B) en voorschrijven (B); kan nu, #25 is samengevoegd.
   - U4: debrief (B); kan nu.
   - OK (B) na PR #8.
2. Als #31 is samengevoegd: `basis.css` in `styles.css` en `icu.css` opnemen en de oude tokens opruimen (eigen kleine
   PR).

## Open escalaties

Geen.

## Te beslissen door de gebruiker

1. Speelmoment U1: is het startmenu zo goed, en is de nieuwe alarmkleur (HOOG donkerrood met wit, MIDDEL amber)
   duidelijk genoeg? Zonder antwoord blijft het zo.

## Nummers

Aannames A600–A699, vragen V400–V499. Uitgedeeld: A600–A603 (A600 vervallen).
