# Werkstand UI-spoor

Bijgewerkt: 2 december 2026.

## Waar we zijn

U1 (basis en startmenu A, #28) en U1.1 (restpunten, #32) zijn samengevoegd. U3 (IC aan bed B en voorschrijven B)
is gebouwd op branch `claude/eloquent-heisenberg-hrm5mt`, pull request #38 (tegenlezing verwerkt, `pnpm check` groen); criteria in `docs/rondes/ronde-U3.md`,
verslag in `docs/verslag-ui-3.md`, schermafdrukken in `docs/ui/u3/voor|na/`.

- De basis staat nog in `apps/web/src/basis.css` (A601) en de werkbalk in `apps/web/src/ic-werkbalk.css` (A604). #31
  is inmiddels samengevoegd; U3 is erop gerebased.

## Volgende stap

1. Review van U3: de CI en het speelmoment van de gebruiker (geen Astra).
2. U4: debrief (B); kan nu, #31 is samengevoegd. Let op: `ronde-8c-3-naast-elkaar` (IC) heeft nog geen pull request;
   kijk met `pnpm stand` of die in `Debrief.tsx` werkt voordat U4 begint.
3. Na U3: `basis.css` en `ic-werkbalk.css` in `styles.css` en `icu.css` opnemen en de oude tokens
   en de ongebruikte regels (`.actionbar`, `.abtn`, `.icu-side`, `.monitor-bar`, `.icu-main.at-bed`) opruimen (eigen
   kleine PR).
4. OK (B) na PR #8.

## Open escalaties

Geen.

## Te beslissen door de gebruiker

1. Speelmoment U3: werkt de werkbalk met panelen aan bed en bij een stilstand? Is voorschrijven als lade (wat loopt
   bovenaan, opdrachten onderaan) duidelijk? Zonder antwoord blijft het zo.
2. Speelmoment U1 (startmenu, alarmkleur) staat nog open; zonder antwoord blijft het zo.

## Nummers

Aannames A600–A699, vragen V400–V499. Uitgedeeld: A600–A606 (A600 vervallen).
