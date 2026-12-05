# Werkstand OK-spoor, ronde 12 (tweede chat, naast de chat van 11.2)

Bijgewerkt: 2026-12-05. Branch: `claude/stoic-hamilton-8qj6nu` (vanaf `ronde-11-2-randen`, `7ccdfe4`). Alleen docs en
scripts; geen productcode. Nummers van deze chat: aannames A320–A339 (gebruikt tot A329), vragen V270–V279 (gebruikt
tot V275). De werkstand van de chat van 11.2 staat in `docs/sporen/ok.md`.

## Waar we zijn

- **De meting voor 12.1 is gedaan** (`docs/rondes/ronde-12.md`, deel A). Acht naspeelbare proeven in
  `scripts/dev/r12/` (overzicht in de README daar), ruwe uitvoer in `docs/rondes/ronde-12-meting/`.
- Uitkomst: de draad wordt een **spandraad** (pad door zes draadknopen, per stap een evenwicht met het kussen), niet
  een touw van deeltjes. Het touw geeft met de echte massa geen kracht door en met een opgeschaalde massa een kracht
  die van de instelling en de beeldsnelheid afhangt.
- **De criteria van 12.1 staan in deel B** (D1–D19, vijf beslispunten).
- **Pull request #60** (`claude/stoic-hamilton-8qj6nu` naar `ronde-11-2-randen`, gestapeld op #51): alleen docs en
  scripts, review: de CI. `pnpm check --snel` op 5 december: lint en typecheck groen, test 1732 geslaagd en 3 gefaald
  (de drie van het IC-spoor, zie "Open escalaties").
- De sessie stond op Fable (gezet door de gebruiker); de subagent `fysica-ontwerper` is niet ingezet.

## Wat de gebruiker moet beslissen

De vijf beslispunten van 12.1 in `docs/rondes/ronde-12.md`:

1. Spandraad in plaats van XPBD (verandert het rondeplan).
2. Of T1 in 12.1 een wond krijgt die gaapt (voorstel: nee, de spleet komt in T3).
3. Draad plat op het weefsel: in 12.1 alleen tekenen en eerlijk labelen (voorstel), of nu al laten drukken.
4. Welke uitkomsten van ronde 7 mogen veranderen (voorstel: spanning, brugbelasting, pieken en het moment van
   draadbreuk en doorsnijden).
5. 12.1 wordt gebouwd na 11.2a, op het weefsel bij de wond dat daar gekozen wordt.

## Voor de chat van 11.2 (beslispunt 1 daar: weefsel bij de wond)

- Op het **losse** kussen (6 mm los) tilt het uitsteekgat 1,83 mm als je de draad rustig doortrekt (20 mm/s) en
  4,35 mm bij 100 mm/s, alleen door de sleep van de draad. Op het **vaste** kussen 0,25 en 0,57 mm.
- De route van de draad over het oppervlak ontspoort op het losse kussen (proef 5).
- Advies van deze chat: vast, of los met een smallere strook, tot V270 beantwoord is.

## Open escalaties

- **De CI is rood op `main`** om een reden buiten dit spoor: `content/test/r6bA4.test.ts` (2) en
  `content/test/prioriteit.test.ts` (1) falen sinds #46 zeventien OK-registerwaarden toevoegde (de screening van het
  IC-spoor telt 807 waarden met een bereik, het register heeft er 824). Daardoor is ook de CI van #51 en van de pull
  request van deze meting rood. Herstel hoort bij het IC-spoor of het overleg; deze chat heeft het niet aangeraakt.
- De rekentijd van de spandraad (2 tot 4 ms per stap met één steek, 16 tot 22 ms met drie) is meetcode. Of het in de
  build binnen de helft van een stap van 8,3 ms komt, blijkt pas bij het bouwen (criterium D18).

## Volgende stap

1. De gebruiker beantwoordt de vijf beslispunten ("akkoord" is alle voorstellen).
2. Na 11.2a in `main`: `ronde-bouw 12.1` vanaf `main`. Eerst de lijst van D15 per test uitschrijven (zoals N5 in 11.1),
   dan de tests D1–D19, dan `apps/web/src/ok/draad.ts` naar het voorbeeld van `scripts/dev/r12/spandraad.ts`.
3. Daarna `ronde-criteria 12.2`; deel A5 van het rondebestand is de opzet (worpen tellen aan de winding, de knoop als
   wrijvingselement, steunknopen die op de wondrand drukken).
