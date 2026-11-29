# Verslag ronde 10: twee instrumenten tegelijk

Ronde 10 is opgeknipt in subdoelen (`docs/rondes/ronde-10.md`). Elk subdoel krijgt hier zijn eigen deel.

# 10.0 — Herstel na de review van R2.9

Doel: de vier afwijkingen herstellen die de reviewer in R2.9 kon opwekken terwijl alle tests groen waren (issue #4,
`Review R2.9`, §3), en ze als regressietest bewaren. Ze bepalen welke techniek de cursist leert en wat de debrief
eraan toeschrijft, en ronde 10 bouwt erop. Model van de OK-fysica na dit subdoel: `ok-10.0`.

## Eerst nagespeeld

De vier kruisproeven zijn op `main` (R2.9) nagespeeld met de invoer van de reviewer en gaven zijn getallen. Ze staan
in `docs/rondes/ronde-10.md` onder "Nagespeeld". De tests zijn eerst geschreven en faalden op R2.9 (18 van de 19; de
negentiende is de controle dat dezelfde hap met overpakken wel lukt), in een eigen commit vóór de code.

## Wat er veranderde

**De kaken stuiten (M1, kruisproef K5).** De kaken van de naaldvoerder kunnen niet dieper in het weefsel dan de grens
uit het register (`naaldvoerder.contact_mm`, 0,5 mm, placeholder). Een beweging die ze dieper zou brengen, wordt
gevolgd tot de grens: de simulatie loopt de weg van de vorige naar de gevraagde stand af en zoekt door halveren de
stand waarin de kaken op de grens staan. Daar blijven naald en naaldvoerder staan tot de hand terug beweegt of de
cursist loslaat. Het bereiken van de grens is één fout per keer, met de melding om los te laten en over te pakken. Het
scherm laat de hand de stilstaande naald volgen, zodat terugdraaien meteen werkt. In de kruisproef staat de naald nu
stil op 299,0° (de uitsteek ligt op 328,9°), met de punt 1,48 mm diep; spatie geeft geen steek. Tot R2.9 gingen de
kaken 2,43 mm diep en kwam de steek af.

**Wat getoond wordt, telt mee (M2, kruisproef K8).** Elke belasting die het paneel als belasting van het weefsel toont,
wordt in hetzelfde beeld bijgeschreven in het maximum van haar bron, op de plek waar ze ontstaat: de punt bij het
indrukken, de punt bij het uitsteken, zijwaarts, de draad op de weefselbrug, het naaldlijf en de kaken. De debrief
heeft een nieuwe regel met het grootste maximum en per bron de waarde. "Grootste belasting van het weefsel" hield haar
betekenis (zijwaarts en draad, tegen de scheurgrens) en heet nu "Grootste zijwaartse belasting en draadbelasting van
het weefsel". Een druk van het naaldlijf wordt nu ook getoond als hij de grootste belasting van dat beeld is. In de
kruisproef met een ruime kaakgrens staat de 4,89 N van het paneel nu ook in de debrief (was 0,02 N).

**Drie toestanden na het loslaten (M3, kruisproef K6).** De simulator onderscheidt: te pakken; een vrij stuk dat met
deze bek en deze laadhoek niet te pakken is; en helemaal in het weefsel. De melding en het paneel noemen welke, en bij
de tweede hoeveel millimeter uitsteekt. De debrief telt "naald niet meer te pakken" apart van "naald in het weefsel
verdwenen". In beide gevallen haalt spatie de naald eruit en telt de hap niet. In de kruisproef (1,05 mm van 9,42 mm
vrij) is de toestand nu "niet te pakken"; tot R2.9 heette dat "helemaal in het weefsel".

**Een gat is zo groot als het is (M4, kruisproef K2).** Met een naald uit de set wordt een bestaand gat alleen
hergebruikt waar de naald de opening overlapt: dichterbij dan de halve gatbreedte plus de halve naalddikte, bij een
insteek van boven en bij een uitsteek door een ander gat. Met de ronde 7-0 ligt de omslag bij 0,131 mm (was 1 mm). Op
0,8 mm afstand geeft een tweede insteek nu een tweede prik en een tweede gat. Terugtrekken langs het eigen kanaal gaat
nog steeds door het eigen gat. Zonder naald uit de set (de tests van rondes 7 tot en met 8b) blijft de zoekstraal 1 mm.

**Dezelfde beweging, dezelfde schade (M5, kruisproef K7).** In de doorhaalfase volgt de simulatie de beweging tussen
twee beelden in deelstappen (hooguit 0,25 mm weg van de draadaanzet en hooguit 1/240 s). Het snelheidsfilter krijgt
zijn exacte antwoord over een deelstap. Per deelstap bepaalt interpolatie welke grens het eerst wordt bereikt: de
sterkte van de draad of de doorsnijgrens van de weefselbrug. De schade wordt vastgelegd met de belasting van dat
moment. Het paneel toont de grootste belasting van het beeld. In de kruisproef is de eerste schade nu bij 10, 30, 60,
120, 240 en 1000 stappen per seconde doorsnijden, bij 3,83 N op de weefselbrug, 3,65 N trekkracht en 4,29 mm
doorgetrokken draad (was: draadbreuk bij 10 en 30, doorsnijden bij 60 en 120, met 6,44 tot 4,07 N trekkracht).

**Drie kleine punten (M7).** De debrief toont het laden bij elke insteek in volgorde, ook van happen die geen steek
werden. De twee beoordelingsregels uit de code staan in het register met dezelfde waarden (`or.tip_zone_deg` 12°,
`or.cut_toward_wound_deg` 60°, placeholder), en het debriefdoel voor het laden volgt de standaardlading uit het
register. De melding bij terugveren zegt hoeveel de naald terugschoot en dat hij uit zijn boog was geduwd, zonder dat
aan het laden toe te schrijven.

**De versie van het model in de export (beslispunt 14).** Elke export krijgt het veld `model` (`ok-10.0`). De
formaatnummers blijven 4 en 5. `modelNote` zegt bij een export zonder dat veld, of met een andere versie, dat de
uitkomst van het naspelen kan verschillen. Parameters die een oudere export nog niet heeft, komen uit het register.
De app heeft nog geen knop om een export in te lezen; de melding is er voor de plek waar dat komt.

## Wat er voor oude exports verandert

Vier exports gemaakt met de code van R2.9 en nagespeeld met `ok-10.0`:

| Poging van R2.9 | Nagespeeld met `ok-10.0` |
| --- | --- |
| T1, drie leerboeksteken met overpakken en spatie | Dezelfde steken, gaten en gebeurtenissen. De grootste draadbelasting verschilt in de vierde decimaal (0,0253 tegen 0,0252 N) door het exacte snelheidsfilter |
| T1, de draad met de hand schuin doorgehaald | Dezelfde steek, gaten en gebeurtenissen; hetzelfde kleine verschil |
| T1, midden geladen en doorgedraaid zonder overpakken | Anders, zoals bedoeld: de naald stopt op de grens en er komt geen steek (R2.9: één steek) |
| Annulus, vier happen met overpakken | Dezelfde steken, gaten en gebeurtenissen; hetzelfde kleine verschil |

## Eigen controle

`scripts/dev/ok_r10_0_kruisproeven.ts` drukt de vier kruisproeven af en meet de andere fasen bij vijf tijdstappen.
`scripts/dev/shot10_0.mjs` maakt de schermafdrukken `ok-r10-0-*`.

De andere fasen bij 10, 30, 60, 120 en 240 stappen per seconde, met dezelfde beweging (5-0 op een halve cirkel van
13 mm):

| Stappen per seconde | Prikkracht (N) | Indrukking (mm) | Uitsteekkracht (N) | Scheur bij (N) | Verschoven bij de scheur (mm) | Kaken stuiten op (°) |
| --- | --- | --- | --- | --- | --- | --- |
| 10 | 0,399 | 0,399 | 0,265 | 3,6 | 2,40 | 299,01 |
| 30 | 0,387 | 0,389 | 0,265 | 3,6 | 2,40 | 299,01 |
| 60 | 0,382 | 0,385 | 0,267 | 3,5 | 2,33 | 299,01 |
| 120 | 0,379 | 0,382 | 0,268 | 3,5 | 2,33 | 299,01 |
| 240 | 0,379 | 0,382 | 0,268 | 3,5 | 2,35 | 299,01 |

Gevonden en opgelost tijdens het bouwen:
- De eerste versie van het stuiten keek alleen naar de gevraagde stand. Vroeg de hand een stand waarin de kaken aan de
  overkant weer uit het weefsel waren, dan sprong de naald door het verboden stuk heen. Nu loopt de simulatie de weg
  af, in stappen van hooguit 1° en 0,25 mm.
- Met deelstappen kwam er aan het begin van het doorhalen 1,07 N op de weefselbrug, bij een naald die netjes langs
  zijn boog was uitgedraaid. De naald telt als uit het weefsel vlak voordat de draadaanzet het oppervlak passeert; in
  die deelstappen wees de draad schijnbaar terug het gat in. Zolang de draadaanzet nog in het uitsteekgat zit, ligt de
  draad nu in het kanaal, zonder bocht.
- Een bron met alleen rekenruis (10⁻¹⁵ N) kwam als "0,00 N" in de debrief. Een bron wordt nu genoemd vanaf 0,005 N.
- Een test van ronde 9 (pakken alleen op het vrije deel) rekende erop dat een in het midden geladen naald tot voorbij
  de uitsteek kon draaien. Dat ging alleen doordat de kaken door het weefsel gingen. De test laadt nu verder naar
  achteren.

## Wat nog niet klopt

- **De andere fasen hangen licht van de tijdstap af.** De prikkracht verschilt 5 % tussen 10 en 240 stappen per
  seconde, omdat de hoek van de insteek wordt genomen op het beeld waarin de punt het oppervlak raakt. Een scheur wordt
  gemeld bij de belasting van het beeld waarin de grens werd gepasseerd (3,6 tegen 3,5 N). Alleen de doorhaalfase is
  aangepakt; een vaste tijdstap voor alles hoort bij ronde 11.
- **Een naald helemaal in het weefsel komt met de standaardgrens niet meer voor.** De kaken stuiten voordat de
  draadaanzet onder het oppervlak verdwijnt. De toestand bestaat nog en is getest met een ruime kaakgrens; in 10.2 kan
  het pincet hem weer veroorzaken.
- **De kracht van de kaken** volgt de formule van het kussen onder een naaldpunt. Een stompe bek is in het echt
  stijver. De grens van 0,5 mm is een aanname zonder bron (V98).
- **Gaten die elkaar bijna raken, vloeien niet samen.** Twee gaten op 0,16 mm van elkaar blijven twee gaten. Dat hoort
  bij de gaten met een grootte van ronde 11.
- **De schacht van de naaldvoerder** botst nog nergens, en de naderingszijde klapt om tussen −1° en +1° kanteling
  (review §2). Beide gaan naar subdoel 10.4.
- **De volgorde bij exact gelijktijdig bereiken** van beide grenzen is een keuze van de bouwer (A204). In de praktijk
  komt het niet voor.
- **De releasenaam in de app** staat nog op R2.9. Die tekst delen beide sporen; ik heb hem niet aangepast.

Aannames A200–A206 in `docs/assumptions.md`, vragen V200–V203 in `docs/open-questions.md`.

## Tests

- `apps/web/src/ok/ronde10-herstel.test.ts`, 19 tests: M1 (stuiten zonder overpakken; onafhankelijk van de
  stapgrootte; recht omlaag duwen; met overpakken lukt het en speelt het exact na), M2 (in elk beeld getoond ≤
  bijgehouden en na afloop bitgelijk, voor vier pogingen), M3 (de drie toestanden met dezelfde naald en bek), M4 (het
  midden, 0,8 mm, de omslag, de omgekeerd snijdende naald, een scheur), M5 (de kruisproef bij vijf tijdstappen tegen
  1000 stappen per seconde; beide volgordes van de twee grenzen), M7 (laden per insteek, het register, de melding) en
  de versie van het model in de export.
- Gewijzigd in eerdere tests, met reden: twee tests in `ronde9.test.ts` (pakken op het vrije deel laadt verder naar
  achteren; de "verdwenen" naald heet nu "niet te pakken") en twee velden erbij in de vaste parameterset van
  `test-helpers.ts`. Verder slagen de tests van rondes 7 tot en met 9 ongewijzigd.
- End-to-end, vijf nieuwe controles door de echte beeldlus: de hap van K6 eindigt als "niet te pakken"; doordraaien
  met het echte muiswiel brengt de kaken niet dieper dan de grens; terugdraaien werkt meteen; de debrief toont de
  belasting per bron, het laden per insteek en de aparte telling; de export noemt het model en speelt exact na.
- Stand: 540 tests in 23 bestanden, lint en typecheck zonder meldingen, build, 245 van 245 end-to-endcontroles.
