---
name: ronde-bouw
description: Bouw één subdoel waarvan de criteria akkoord zijn, van falende tests tot en met de pull request. Gebruik bij "bouw <subdoel>", "akkoord, bouw 10.2" of /ronde-bouw <subdoel>.
argument-hint: "[subdoel, bijvoorbeeld 10.2 of 6b-A.3]"
---

# Eén subdoel bouwen

Subdoel: $ARGUMENTS

Voorwaarde: de criteria staan in `docs/rondes/ronde-<N>.md` en de gebruiker heeft de beslispunten beantwoord. Is
dat niet zo, gebruik dan eerst de skill `ronde-criteria`.

1. **Stand en branch.** `pnpm stand`. Staan er al twee open pull requests van je spoor, bouw dan niet (CLAUDE.md,
   "Stapelen") en zeg dat. Bouwt het subdoel op een open pull request, maak je branch vanaf die branch en onthoud
   haar als basis; anders vanaf `main`. Zet de besluiten van de gebruiker in het rondebestand.
2. **Referentie eerst**, als een criterium "blijft gelijk" zegt: maak de nulmeting of referentie-export op de code
   van de basis, in een eigen commit, vóór elke wijziging. Exacte getallen (geen JSON voor NaN, Infinity en −0), en
   een controle die bij een verschil met een foutcode stopt.
3. **Tests eerst.** Schrijf per criterium de test. Laat zien dat ze op de basis falen (aantal en reden) en commit
   ze apart. Een test die al slaagt vóór de code, meet het criterium niet.
4. **Code.** Geen klinisch getal in code: naar het register, placeholder, met bron of "eigen modelkeuze". Blijf in
   je spoor; iets daarbuiten vraag je eerst.
5. **Controle.** `pnpm check --snel` tijdens het werk, `pnpm check` aan het eind. Lees alleen de samenvatting; de
   volledige uitvoer staat in `.werk/check/`.
6. **Eigen controle.** Loop `docs/lessen-uit-reviews.md` punt voor punt na tegen je wijziging en schrijf per punt
   één regel in het verslag: gedaan, of niet van toepassing met reden.
7. **Tegenlezing.** Commit alles en geef de subagent `tegenlezer` (geen toestemming nodig): de commit, de basis,
   het pad van het rondebestand en het subdoel. Speel elke bevinding na; verwerk haar met een test die eerst
   faalt, of wijs haar af met een proef. Zet de bevindingen en wat je ermee deed in de pull request onder
   "Tegenlezing".
8. **Verslag en werkstand.** `docs/verslag-ronde-<N>.md`, aannames en vragen met nummers uit je reeks,
   `docs/sporen/<spoor>.md`. Getallen in het verslag komen uit de uitvoer van deze sessie, niet uit het hoofd.
9. **Pull request.** Haal de basis binnen en rebase, draai `pnpm check` opnieuw, push, en open de pull request
   met het sjabloon:
   `node scripts/werk/pr.mjs --base <basis> --title "<OK of IC> <subdoel>: <doel>" --body <bestand.md>`
   (`gh pr create` werkt in deze omgeving niet.) Schrijf de tekst in een bestand buiten de repo.
10. **Meld** in je antwoord: het nummer van de pull request, in vijf regels wat er veranderde, wat de tegenlezer
    vond, en wat de gebruiker moet doen (spelen, beslissen, review laten doen).

Faalt dezelfde fysica- of numerieke test na twee echte pogingen met elk een andere verklaring, of is de simulatie
numeriek instabiel en hielp één poging niet, geef die ene vraag dan aan de subagent `fysica-ontwerper` (Fable): de
testnaam met de uitvoer, de bestanden en wat je probeerde. Dat mag zonder vragen, hooguit twee keer per subdoel;
daarna vraag je de gebruiker (CLAUDE.md, "Modelkeuze"). Mechanisch werk (schermafdrukken, probes over veel patiëntnummers, opmaak)
geef je aan de subagent `uitvoerder`.
