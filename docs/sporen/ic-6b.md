# Werkstand IC-spoor, 6b (gevoeligheid en kalibratie)

Bijgewerkt: 2026-12-06, na de merge van `main` in #53 (met #49 en #54), het bijwerken van #55 en het bouwen van 6b-A.6.
Andere IC-chats werken aan 17.1, 15.1 en 8c; hun stand staat in `docs/sporen/ic.md` en `docs/sporen/ic-8c.md`.

## Waar we zijn

Stapel, van onder naar boven. Samenvoegen gaat in deze volgorde:

1. **#53** `claude/magical-newton-x4fxg4` → `main`: herstel van review R6b-A.4 (B1–B6), vragenlijst R6-3 en
   vastlegging v4.
   - Beide tegenlezingen zijn verwerkt.
   - `main` is binnengehaald met een merge (#49, #51, #52, #54). Daarna zijn de analyse r6bA4 (39 min) en
     `prioriteit.md` opnieuw gedraaid. De uitkomsten zijn gelijk; alleen de commit verandert.
   - `pnpm check` is groen op 38e62cc. Gemeld in issue #47.
   - Wacht op de review door Astra.
2. **#55** `ronde-6b-A-5-6-criteria` → #53: de criteria van 6b-A.5 en 6b-A.6, met het advies over het afstelscript.
   Alleen docs. Bijgewerkt met #53 (a618b3c).
3. **6b-A.6** `ronde-6b-A-6-afstelscript` → #55: het afstelscript is gebouwd. Pull request: zie hieronder.
   - Alleen scripts, tests en docs. Model en register zijn ongewijzigd.
   - Tweelingproef V1: kosten 0,0080, één combinatie vast. V1 loopt tegen het budget van 400 evaluaties aan.
   - Tweelingproef V2: kosten 0,000018. `reexpl.open_s` en drie combinaties liggen vast.
   - Bij de breedte van A118 ligt minder vast.
   - Twee tegenlezingen verwerkt (T1–T8 en T1–T7). Daarna zijn 13 mutaties opnieuw geprobeerd; alle 13 maken een test
     rood.
4. **6b-A.5** (rand van de bereiken): de criteria staan in #55. **Nog niet gebouwd**, op opdracht van de gebruiker.

Het IC-spoor heeft meer dan twee open pull requests (zie `pnpm stand`). Stapel niet verder; schrijf alleen criteria of
doe metingen tot #53 is samengevoegd.

## Eigenaarschap en versheid (besluit gebruiker, 3 december 2026)

- Deze chat (6b-A) is de enige eigenaar van `docs/kalibratie/R6bA4-gevoeligheid.{json,md}` en
  `docs/kalibratie/prioriteit.md`.
- De versheidscontrole blokkeert de CI niet meer, maar waarschuwt (`content/test/versheid.ts`; in GitHub Actions ook als
  annotatie "Versheid r6bA4/prioriteit"). Dat geldt voor: de vingerafdruk van het bestand, de steekproef die runs
  opnieuw rekent, de screening tegen het register, kandidaten en keuze tegen casus en register, de variatielijsten, de
  ongeldige V7-trekkingen, het rapport en de prioriteitenlijst. Wat het bestand tegen zichzelf of tegen de code toetst,
  blijft een harde test.
- **Na elke samengevoegde PR die het register verandert** (ook model, casussen of voorbeeldruns): `main` binnenhalen,
  `npx vite-node scripts/dev/r6bA4_gevoeligheid.ts` (ongeveer 40 min, op de achtergrond), dan
  `npx vite-node scripts/dev/prioriteit.ts`, `pnpm check`, en de bijgewerkte bestanden in een eigen PR (alleen CI) naar
  `main`. Verandert daardoor de keuze in V2 of V7, kijk dan of de vragenlijst R6-3 de gekozen waarden nog dekt
  (`r6bA4-vragenlijst.test.ts` blijft hard) en leg de gebruiker een besluit voor.

## Volgende stap

1. Review van #53 door Astra (issue #47). Verwerken met `/review-verwerken R6b-A.4` als er een nieuwe review komt.
2. Na het samenvoegen van #53: #55 en daarna de pull request van 6b-A.6. Elke merge van `main` in de stapel gaat met
   een merge, niet met een rebase. Gegenereerde bestanden worden altijd opnieuw gemaakt door hun script, nooit met de
   hand overgenomen.
3. 6b-A.5 bouwen pas na de beslispunten hieronder en na een opdracht van de gebruiker.
4. 6b-B (afstellen op echte antwoorden). Het rapport van 6b-A.6 laat zien dat de vijf kalibratievragen van V2 geen
   enkele pericardwaarde afzonderlijk vastleggen. Daarvoor zijn vragen nodig die de samenhang breken.

## Open escalaties

- Geen modelwissel gevraagd.
- De tweede tegenlezing van 6b-A.6 (subagent `tegenlezer` met model fable) stopte twee keer op de verbruiksgrens. Ze
  is hervat en afgerond.

## Te beslissen door de gebruiker

1. **V319**: de fibrinogeendrempels bij de zuigeling zijn gelijk (1,5 / 1,5 g/L) en de bereiken overlappen.
   - Voorstel: een vraag aan de stollingsexpert; de engine laat een omgekeerde combinatie dan ook melden.
   - Zonder keuze: alleen de analyse sluit de combinatie uit; het model blijft zoals het is.
2. **V320**: B1/B4 "maximaal na" groeit mee met het meetvenster.
   - Voorstel: vragenlijst R6-4 met een vast venster.
   - Zonder keuze: R6-3 blijft gelden en B4 hangt aan 3,3 s marge.
3. **6b-A.5, drie beslispunten** (zie `docs/rondes/ronde-6b-A.md`, 6b-A.5). Zonder keuze geldt het voorstel daar zodra
   6b-A.5 gebouwd wordt.
4. **Samenvoegen**: #53 → #55 → 6b-A.6, van onder naar boven.
