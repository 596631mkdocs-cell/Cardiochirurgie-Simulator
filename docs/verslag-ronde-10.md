# Verslag ronde 10: twee instrumenten tegelijk

Ronde 10 is opgeknipt in subdoelen (`docs/rondes/ronde-10.md`). Elk subdoel krijgt hier zijn eigen deel.

# 10.0 — Herstel na de review van R2.9

Doel: de vier afwijkingen herstellen die de reviewer in R2.9 kon opwekken terwijl alle tests groen waren (issue #4,
`Review R2.9`, §3), en ze als regressietest bewaren. Ze bepalen welke techniek de cursist leert en wat de debrief
eraan toeschrijft, en ronde 10 bouwt erop. Model van de OK-fysica na dit subdoel: `ok-10.0`; na het
verwerken van de review `ok-10.0.2` (zie "Na de review van R10.0").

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

**De versie van het model in de export (beslispunt 14).** Elke export krijgt het veld `model` (`ok-10.0`, na de
review `ok-10.0.2`). De
formaatnummers blijven 4 en 5. `modelNote` zegt bij een export zonder dat veld, of met een andere versie, dat de
uitkomst van het naspelen kan verschillen. Parameters die een oudere export nog niet heeft, komen uit het register.
Na de review van R10.0 heeft het OK-scherm de knop "Export inlezen", die de melding bij de nagespeelde poging toont
(zie "Na de review van R10.0").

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

- **De andere fasen hangen van de tijdstap af**, bij een snelle beweging meer dan "licht" (review R10.0, B8). In mijn
  langzame proef verschilt de prikkracht 5 % tussen 10 en 240 stappen per seconde, omdat de hoek van de insteek wordt
  genomen op het beeld waarin de punt het oppervlak raakt, en wordt een scheur gemeld bij de belasting van het beeld
  waarin de grens werd gepasseerd (3,6 tegen 3,5 N). In de snelle proef van de reviewer toont het paneel bij 10 Hz een
  puntpiek van 1,300 N tegen 0,322 N bij 60 Hz, en geeft zijwaarts trekken twee scheuren tegen drie. Alleen de
  doorhaalfase is aangepakt; dit hoort bij de vaste tijdstap van ronde 11 en staat daar als bekende afwijking klaar.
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

Aannames A200–A206 en (na de review van R10.0) A213–A221 in `docs/assumptions.md`, vragen V200–V203 en V207–V208 in
`docs/open-questions.md`. De nummers A207–A212 en V204–V206 zijn van subdoel 10.1.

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

## Na de review van R10.0 (issue #13)

De reviewer speelde de vier oorspronkelijke kruisproeven blind na en bevestigde ze. In aanvullende proeven vond hij
acht punten, drie blokkerend. Elk punt is eerst nagespeeld met zijn invoer (`scripts/dev/ok_r10_0_review.ts`) en gaf
zijn getallen; daarna als test geschreven (19 van de 28 rood op de beoordeelde code), hersteld en opnieuw gedraaid.
Geen bevinding is afgewezen. Het model heet na het herstel `ok-10.0.2`: dezelfde invoer loopt nu anders af (B1, B2,
B4, B5), en een export van de beoordeelde bouw (`ok-10.0`) moet dus de melding krijgen. (`ok-10.0.1` was de stand na de
eerste tegenlezing; de tweede veranderde de regel van B5 nog een keer, zie "Tweede tegenlezing".)

**B1 — de kaken in het beeld waarin de punt prikt.** De grens werd getoetst met de zijde waar de naaldvoerder vandaan
komt zolang de naald vrij is, en het contact daarna met de zijde van het beeld ervoor. Prikte de punt in het beeld
waarin het naaldvlak omklapte, dan stonden de kaken 1,363 mm diep. Nu geldt in dat beeld de zijde van de toegepaste
stand, dezelfde als bij het toetsen. Dezelfde beweging eindigt bij 10, 30, 60 en 120 Hz met de kaken 2,637 mm boven het
weefsel, zonder fout. De grens geldt nu ook tijdens de ruisvloermeting: de eerste stand van de hand wordt recht omhoog
tot de grens gezet (er is dan nog geen weg om te volgen), daarna stuit de naald zoals altijd. Wie de kaken bij de start
in het weefsel houdt, begint op 0,500 mm met één fout en de melding (was 2,538 mm).

**B2 — spatie na het loslaten.** Was de punt al uitgestoken, dan sloeg spatie het weghalen over en boekte een steek,
terwijl de melding zei dat de hap niet zou tellen. Nu haalt spatie een losgelaten naald die niet te pakken is altijd
weg, vóór en na de uitsteek. Een losgelaten naald die wel te pakken is, mag spatie nog doorhalen.

**B3 — te pakken.** De zoeker liep de naald af in hele procenten en miste een geldige plek tussen 5 en 6 %. Hij is nu
exact. Schuift de greep langs de naald, dan beweegt elke hoek van de bek over een cirkel; de laagste hoek ligt het
hoogst aan een eind van het toegestane stuk, op de top van één hoek of waar twee hoeken even hoog liggen. Die plekken
worden geprobeerd met dezelfde controle als de greep zelf. De routine voor overpakken en het voorstel op het scherm
pakken daardoor op de exacte beste plek in plaats van op een heel procent.

**B4 — het raakpunt.** Het raakpunt werd berekend op de naaldboog van de eindstand van het beeld. Bij een naald die
verschuift in plaats van draait, lag het bij 10 Hz 0,18 mm naast de baan en ontstond een tweede gat. Nu is het raakpunt
de plek waar de punt het oppervlak kruiste op de rechte weg van de vorige stand naar deze (afgelopen in stappen van
hooguit 1° en 0,25 mm, dan halveren). Voor een naald die om een vast middelpunt draait is dat dezelfde plek als
voorheen. Dezelfde loodrechte prik hergebruikt het gat nu bij elke tijdstap.

**B5 — terug door een gat.** De kruising werd gezocht langs de boog achter de punt, ook bij terugdraaien; daardoor werd
"terug door het uitsteekgat" niet herkend en boekte spatie een steek met de punt 0,678 mm onder het oppervlak. Nu wordt
de kruising langs de beweging gezocht (B4) en vervalt de uitsteek als de punt terug door het uitsteekgat gaat; draait
de cursist opnieuw naar voren, dan komt de punt door hetzelfde gat. De vaste afstand van 1 mm is weg. Een gat waar de
naald in steekt, gaat met de naald mee (het weefsel draagt daarvoor de zijwaartse belasting en scheurt boven de
scheurgrens). De regels die de millimeter vervangen, in hun eindvorm na twee tegenlezingen:

- *Een punt maakt alleen een gat met zijn punt voorop.* Komt de punt van onderen boven, dan is dat een uitsteek als hij
  omhoog wijst en met zijn punt voorop beweegt; ook het optillen van het weefsel aan de overkant loopt alleen dan uit
  op een uitsteek. Een punt die achteruit of opzij wordt bewogen, tilt het weefsel op maar komt er niet door.
- *Anders verlaat de naald het weefsel door het insteekgat.* Komt de punt boven aan de kant van het insteekgat zonder
  dat hij zich een weg snijdt (teruggedraaid, opgetild, schuin teruggetrokken), dan is dat door het insteekgat, waar de
  naald dat gat nu houdt. Ligt de hele naald boven het weefsel, dan is hij er door het insteekgat uit. De zijwaartse
  belasting van dat moment staat in de melding en de debrief; ligt ze boven de scheurgrens, dan scheurt het gat uit.
- *Terug door het uitsteekgat* gaat de punt alleen als hij het oppervlak kruist binnen de overlap van naald en opening
  van het gat waar de naald het nu houdt. Anders drukt hij op heel weefsel en blijft de uitsteek staan.

In de tweede proef van de reviewer (0,8 mm opzij onder het oppervlak, daar terug) komt de naald dus nog steeds door
zijn eigen gat, maar de melding zegt nu dat het gat 0,8 mm was meegetrokken, met 1,2 N zijwaarts; dat getal is de
zijwaartse belasting van dat moment en staat ook in de debrief. Hetzelfde geldt bij 1,5 mm, waar de punt zich voorheen
een tweede gat moest prikken naast zijn eigen gat.

**B6 en B7 — de debrief.** Elke insteek legt zijn lading vast, ook een tweede insteek van dezelfde steek. De debrief
van T0 heeft de rij met de belasting per bron.

**B8 — niet hersteld, bewust.** Zie "Wat nog niet klopt" en `docs/rondes/ronde-10.md`, "Voor ronde 11".

**De melding bij het inlezen.** `fromExport` las het veld `model` niet; de melding bestond alleen als losse functie.
Nu geeft `readExport` de nagespeelde poging, de melding en een vergelijking met de uitkomst uit de export samen terug.
Het OK-scherm heeft de knop "Export inlezen". Bij de nagespeelde poging staat uit welk bestand ze komt, de melding over
een ouder of ander model, en of het naspelen dezelfde steken, gaten en gebeurtenissen geeft als in de export staan; bij
een verschil met de aantallen van toen en nu. Een bestand dat geen OK-export is, wordt geweigerd met de reden. Een
export zonder naald uit de set (formaat 4) zegt dat in het naaldpaneel.

### Wat er door het herstel verandert in eerdere tests

- `ronde9.test.ts`, de MA-proef met te weinig vrije naald: 0,7 mm vrij in plaats van 0,8 mm. De routine pakt op de
  exacte beste plek en draait één graad verder voor ze moet loslaten (B3).
- `ronde10-herstel.test.ts`, kruisproef K6: de draadaanzet eindigt op 0,90 mm in plaats van 0,96 mm (B3). De
  toestand, de melding (1,0 mm vrij) en de tellers zijn gelijk.
- End-to-end, de rij in de annulus: de schuine hap door de sinus coronarius is 3,5 mm diep in plaats van 4 mm. Op 4 mm
  eindigt de routine met een losgelaten naald waarvan 2,3 mm uitsteekt, te weinig voor deze bek; die hap telde alleen
  als steek door de fout van B2. Op 3,5 mm maakt de naaldvoerder de hap af, nog steeds door de sinus coronarius.
- De tabel met de andere fasen bij vijf tijdstappen hierboven is opnieuw afgedrukt en gelijk gebleven.

### Wat de tegenlezer vond

De subagent `tegenlezer` las het herstel blind (commit `5f748a7` tegen de beoordeelde code) en deed mutatieproeven op
B1, B2, B3, B6, B7 en het inlezen; die werden alle rood, zoals het hoort. Hij vond vijf punten. Alle vijf zijn
nagespeeld met zijn proeven en verwerkt in commit `f6a510c`.

| | Wat hij vond | Wat eraan gedaan is |
| --- | --- | --- |
| T1 (blokkerend) | Mijn eerste herstel van B5 toetste "overlap met het gat waar het nu is", maar die afstand is bij het kruisen altijd 0 of de koorde van de hap: de toets was leeg. Een punt die naar voren 2,6 mm naast het insteekgat bovenkwam (hap 1 mm, het middelpunt 3 mm verschoven), telde als "teruggetrokken door het insteekgat". De beoordeelde code gaf daar terecht "uittenten" | De twee regels hierboven: richting voor het insteekgat, echte overlap voor het uitsteekgat. Zijn proef geeft nu bij 10, 60 en 120 Hz "uittenten" en nul terugtrekkingen. Mutatieproef: zonder de richting wordt de nieuwe test rood |
| T2 | Het herstel verandert de uitkomst, maar het model heette nog `ok-10.0`: een export van de beoordeelde bouw speelde anders na zonder melding | Het model kreeg een nieuwe versie (toen `ok-10.0.1`, nu `ok-10.0.2`); zo'n export krijgt de melding over een ander model (unit en end-to-end) |
| T3 | De melding bij terugtrekken noemde K maal de verschuiving langs het oppervlak (2,6 N waar het paneel 2,36 N toonde; in het geval van T1 zelfs "3,9 N, onder de scheurgrens van 3,5 N") | De melding noemt de zijwaartse belasting van dat moment (de afstand van het gat tot de naald), en die wordt bijgeschreven in het maximum van haar bron. Test bij 0,5, 1, 1,5 en 2 mm scheef terugtrekken |
| T4 | De tests van B4 prikten alleen recht omlaag; dan ligt elk punt van de weg op dezelfde plek en bleef een mutatie van de weg groen | Een schuine prik als test (omlaag en 2 mm opzij): het gat ligt bij elke tijdstap op −3,5 + 2/2,2 mm. Met zijn mutatie wordt die test rood |
| T5 | Zit de punt tijdens de ruisvloermeting al in het kussen, dan bleef de fase "vrij" en veegde de naald door het weefsel zonder gat, scheur of melding (bestond al vóór het herstel) | Bij de start drukt zo'n punt daar in: loodrecht prikt hij meteen, vlak glijdt hij, met de indrukkracht in paneel en debrief |

Ook uit zijn lezing: een export met beschadigde invoer wordt geweigerd met een Nederlandse reden.

Eén geval dat hij noemde, blijft zoals het is en is als test vastgelegd. Wie na de uitsteek de naaldvoerder omlaag
duwt (4-0, 20° voorbij de uitsteek, 2 mm omlaag), brengt de punt terug onder het oppervlak op 0,89 mm van de eigen plek
van het uitsteekgat. De naald steekt dan nog door dat gat en heeft het 0,8 mm mee naar buiten geduwd; de punt kruist op
0,35 mm van waar de naald het gat houdt, binnen de overlap van 0,38 mm. Dat telt dus als terug door het uitsteekgat. De
melding zegt nu "gegaan" in plaats van "gedraaid" en noemt hoeveel het gat was meegetrokken. Voor de overlap aan de
uitsteekkant heb ik geen beweging gevonden waarin de punt ernaast in het weefsel duikt: een starre naald die door zijn
uitsteekgat steekt, komt met zijn punt vrijwel altijd neer waar hij het gat houdt (de kaken stuiten eerder). Een
mutatie van die overlap blijft daarom groen; dat is een grens van wat hier te toetsen valt. (De tweede tegenlezing
vond die beweging wel, met een ruime kaakgrens; zie hieronder.)

### Samengevoegd met 10.1 en `main`

Terwijl de review werd verwerkt, is pull request #9 (10.1) op GitHub samengevoegd in de branch van 10.0. Het herstel
is daar zonder force-push bovenop gezet met een samenvoegcommit (`fb050b4`); daarna is `main` binnengehaald met een
samenvoegcommit. Pull request #8 bevat sindsdien 10.0 en 10.1. Wat dat voor 10.1 betekende, staat bij 10.1 onder
"Op de herstelde 10.0".

### Tweede tegenlezing (op de combinatie)

Een tweede blinde tegenlezing, op de combinatie van het herstel, 10.1 en `main` (commit `318c656`), bevestigde L2, L6
en L7 met een bewegend pincet in de proeven van B1, B2 en B5 (alles bitgelijk), en de greepzoeker op 3000 willekeurige
standen. Ze vond zeven punten; verwerkt in commit `21d61c7`.

| | Wat hij vond | Wat eraan gedaan is |
| --- | --- | --- |
| T1 (blokkerend) | Vlak na de insteek de naald 1 mm optillen en 2 mm naar voren: de punt wijst omlaag en beweegt bijna dwars, met een kleine voorwaartse component. Dat telde als uitsteek: fase "uittenten" met de hele naald 0,49 mm boven het weefsel, 3,30 N op het paneel zolang hij stil werd gehouden, en een spatie die niets deed. In een raster van sprongen eindigden 602 van 3420 runs "in het weefsel" met de naald erboven | De regels hierboven: een uitsteek vraagt een punt die omhoog wijst én voorop gaat; anders door het insteekgat; en het vangnet "de hele naald is eruit". Zijn proeven geven nu "teruggetrokken door het insteekgat" met de belasting van dat moment; in zijn raster blijft geen run hangen (0 van 1710 paren) |
| T2 | Terugtrekken met een zijwaartse belasting boven de scheurgrens: bij 10 Hz noemde de melding 3,9 N (grens 3,5 N) en scheurde er niets; bij 120 en 1000 Hz wel | Bij het verlaten wordt de belasting van dat moment aan de scheurgrens getoetst: één scheur bij 10, 120 en 1000 Hz, en de melding zegt dat het gat is uitgescheurd |
| T3 | Geen test bewaakte de overlap aan de uitsteekkant | Test met een ruime kaakgrens: 30° voorbij de uitsteek, 3 mm omlaag gaat de punt terug door het gat; 3,5 mm omlaag en 1 mm naar voren duikt hij ernaast in het weefsel en blijft de uitsteek staan. Mutatie rood |
| T4 | Een punt die achteruit beweegt en aan de uitsteekkant bovenkomt, prikte een tweede gat | Zo'n punt tilt het weefsel op maar komt er niet door; getrokken tot de naald eruit is, verlaat hij het weefsel door het insteekgat. Test, twee mutaties rood |
| T5 | Twee details zonder test: de kracht uit de melding in de debrief bij 10 Hz, en de richting in het kruisstapje | De eerste is getest (bij 10 Hz komt de 3,9 N alleen via dit moment in de debrief). De tweede niet: ik vond geen beweging waarin de richting over het hele beeld en in het kruisstapje een andere uitkomst geven |
| T6 | Bij de start de punt omhoog en 2 mm onder het oppervlak (oefennaald): bleef "indrukken" en veegde door het weefsel | Vóór de taak begint kan de naald niet in het weefsel: tijdens de ruisvloermeting rust hij op het oppervlak. Dat vervangt het "indrukken bij de start" van de eerste tegenlezing |
| T7 | De lessen 15–20 bestonden na het samenvoegen met `main` twee keer | De lessen van het OK-spoor zijn 21–29 geworden |

Zeven mutaties op de eindvorm maken elk een test rood: de kant van het insteekgat genegeerd, de overlap aan de
uitsteekkant genegeerd, uitsteken zonder punt voorop, geen vangnet voor de naald die eruit is, geen scheur bij het
verlaten, de kracht niet bijgeschreven, en de naald in het weefsel tijdens de ruisvloermeting. Omdat de uitkomst van
dezelfde invoer opnieuw kan veranderen, heet het model `ok-10.0.2`.

Wat blijft: stuurt de hand in één beeld van 0,1 s een sprong, dan kan de uitkomst nog verschillen van dezelfde sprong
in twaalf beelden (34 van 1710 paren in het raster van de tegenlezer: bij 10 Hz door het insteekgat eruit, bij 120 Hz
een tweede gat of een uitsteek). Dat is dezelfde familie als B8 en hoort bij de vaste tijdstap van ronde 11. En met de
oefennaald zonder naaldvoerder kan een punt die omhoog wijst tijdens de taak in het kussen worden geduwd en daar
blijven "indrukken" terwijl het naaldlijf door het weefsel schuift; het naaldlijf telt alleen in de fase "vrij".

### Tests na de review

- `apps/web/src/ok/ronde10-review.test.ts`, 40 tests: B1 (vijf, waaronder willekeurige bewegingen en de naald die vóór
  de taak niet in het weefsel kan), B2 (drie), B3 (drie), B4 (vijf, waaronder de schuine prik), B5 (dertien), B6
  (twee), B7 (twee), B8 (één die slaagt en twee bekende afwijkingen) en het inlezen (vier).
- End-to-end: negen nieuwe controles voor het inlezen, via de echte bestandskiezer; één voor het echte muiswiel boven
  het 3D-beeld; en één aangepaste (de schuine hap in de annulus, zie hierboven).
- Stand van de combinatie met 10.1 en `main`: 1126 tests in 37 bestanden, lint en typecheck zonder meldingen, build,
  267 van 267 end-to-endcontroles.

# 10.1 — Een tweede hand op de desktop

Doel: het pincet bewegen, openen en sluiten naast de naaldvoerder. Klaar als beide instrumenten onafhankelijk te
bedienen zijn en een poging met beide exact opnieuw afspeelt (criteria L1–L9). Gebouwd op de code van subdoel 10.0,
terwijl de review van 10.0 nog loopt; de pull request heeft de branch van 10.0 als basis.

## Eerst de referenties en de tests

- De referenties voor L7 en L9 zijn gemaakt op de code van 10.0 (nu commit `d1808b4`; vóór de rebase op `main` was dat
  `f25f7ed`), vóór enige wijziging van 10.1, in
  een eigen commit: drie exports zonder pincet (`apps/web/src/ok/reference/r10-0-*.json`, formaat 4 en 5) en de
  beeldsnelheid van de build van 10.0.
- Daarna de tests van L1–L8 (`ronde10.test.ts`), die op de code van 10.0 faalden omdat het pincet niet bestond, in een
  eigen commit. Daarna de code.

## Wat er veranderde

**Het pincet bestaat (L1).** Een tweede instrument met een eigen stand (`apps/web/src/ok/forceps.ts`): het werkpunt (het
midden tussen de twee punten), de richting naar de hand (om de verticaal en omhoog), de draaiing om zijn eigen as en de
opening in millimeters. De twee punten volgen uit die stand. De maten staan in het register (`pincet.*` in
`needles.json`, placeholder, zonder bron): punt 1,5 × 0,8 mm, grootste opening 8 mm, 60 mm getekend. In beeld twee benen
op ware maat; de opening in beeld is de opening van het model. Het staat in T0, T1 en de annulus en komt van rechts; de
naaldvoerder blijft waar hij in ronde 9 staat.

**Onafhankelijk (L2).** De fysica krijgt per beeld beide instrumenten: `update(dt, c, theta, yaw, roll, pincet)`. Het
pincet wordt eerst en apart afgehandeld, en niets van de naald leest wat het pincet doet. Dezelfde steek met een
stilstaand en met een bewegend, drukkend en sluitend pincet geeft dezelfde steken, gaten, krachten per beeld en maten.
Een nieuwe naald na een steek verplaatst het pincet niet.

**Twee handen op de desktop (L3).** Er is een actieve hand, te kiezen met 1 (naaldvoerder) en 2 (pincet) of met de knop
"Actieve hand". Slepen, W/S of Shift+wiel, wiel of Q/E, A/D en R/F gaan naar de actieve hand. G, Z/X en spatie gaan
altijd naar de naaldvoerder, C altijd naar het pincet. De andere hand blijft staan en blijft doen wat hij deed. Het
instrument van de actieve hand licht een beetje op en het paneel noemt de hand. Bij de start is de naaldvoerder actief.

**Openen en sluiten (L4).** C wisselt tussen open en dicht; de opening loopt met 30 mm/s, en C onderweg keert om.
Sluiten pakt nog niets. Sluit het pincet zich om de naald of op het weefsel, dan zegt de simulator één keer per keer
dat dat in subdoel 10.2 of in ronde 11 komt.

**Niet door het weefsel (L5).** Waar een punt het oppervlak bereikt, deukt het weefsel in: één deuk bij een gesloten
pincet, twee bij een open pincet. De kracht is die van het kussen bij de indrukking van de diepste punt en staat in
een eigen regel in het paneel. De grootste druk wordt bijgewerkt in het beeld en op de plek waar de kracht wordt
berekend, niet achteraf. Ze telt niet mee in de belasting door de naald en niet als fout.

**Naspelen en formaat (L6, L7).** De stand van het pincet staat in dezelfde invoerregel als die van de naald, en in de
poses. Een poging met pincet exporteert als `dsim-or-poses/6`, met de maten en de beginstand van het pincet als
getallen. Een poging zonder pincet exporteert als formaat 4 of 5, bytegelijk aan 10.0. Het model van 10.0 blijft (na de review
`ok-10.0.2`): de fysica van de naald is niet veranderd. Opnieuw vanaf een steek zet ook het pincet terug; een wat als laat de invoer van
het pincet ongemoeid.

**Eerlijk labelen en debrief (L8).** Het paneel "Pincet" zegt wat het pincet doet en wat nog niet, en dat de
instrumenten nog door elkaar heen gaan. De zin dat de taken voor VR bedoeld zijn, is vervangen. De debrief heeft bij
een poging met pincet drie regels ter informatie: weglengte van de pincetpunt, keren gesloten, grootste druk.

## Eigen controle

- **Referenties (L7).** `npx vite-node scripts/dev/ok_r10_referenties.ts`: de drie referenties van de code van 10.0
  zijn op de code van 10.1 gelijk, ook als opnieuw gemaakte export, byte voor byte.
- **Beeldsnelheid (L9).** `scripts/dev/fps_ok.mjs`, de builds van 10.0 en 10.1 om en om in dezelfde run, drie metingen
  elk, tijdens een steek onder de loep (headless softwarerendering): 12,1 tegen 12,0 beelden per seconde, laagste 8,6
  bij beide. Dat is 99 %. Opnieuw gemeten na de review, zie "Op de herstelde 10.0".
- **Schermafdrukken.** `scripts/dev/shot10_1.mjs`: `ok-r10-1-*` (beginstand, open, dicht, op het weefsel met twee
  deuken, naast de naald bij de uitsteek).
- **Bediening.** De end-to-endtest speelt de bediening met echte muis- en toetsgebeurtenissen: slepen van elke hand over
  de verwachte afstand, wisselen zonder sprong, Shift+wiel, C en G tijdens het slepen van de andere hand.

Gevonden en opgelost tijdens het bouwen:
- Sommige browsers melden het wiel met Shift ingedrukt als zijwaarts scrollen. De hoogte met Shift+wiel leest nu beide
  richtingen, voor het pincet en voor de naald. In de testbrowser kwam het als gewoon scrollen binnen; of het op jouw
  computer anders was, heb ik niet kunnen nagaan.
- Twee end-to-endcontroles eisten formaat 5 van een poging in de app. De app geeft elke poging nu een pincet, dus
  formaat 6; die twee controles zijn aangepast. Formaat 5 zonder pincet wordt in de unit-tests bewaakt.

## Wat nog niet klopt

- **Het pincet pakt niets.** Niet de naald (10.2) en niet het weefsel (ronde 11). Drukken verandert de prikkracht nog
  niet (10.3) en te hard drukken heeft nog geen gevolg.
- **Instrumenten gaan door elkaar heen**, en alleen de punten van het pincet raken het weefsel; de benen niet.
- **Diepte is lastig te zien.** Er is één camera en geen schaduw; het paneel noemt de hoogte van de punten boven het
  weefsel. Of dat genoeg is, moet het speelmoment uitwijzen.
- **De druk** volgt de formule van het kussen onder een naaldpunt; een stompe pincetpunt is in het echt stijver.
- **De deuk** is op het rooster van het kussen (0,5 mm) getekend: tussen twee roosterpunten kan een punt van het
  pincet een fractie onder het getekende oppervlak liggen.
- **Niet echt tegelijk.** De muis stuurt één hand. De andere hand houdt zijn stand, en de vaste toetsen werken altijd,
  maar twee handen tegelijk bewegen kan op de desktop niet.
- **Opnieuw vanaf een steek** zet het pincet terug waar het was; was het toen half dicht, dan gaat het weer open.
- **Tijdens de landmarks van de annulus** wacht het pincet net als de naald.

Aannames A207–A212 in `docs/assumptions.md`, vragen V204–V206 in `docs/open-questions.md`.

## Op de herstelde 10.0 (na de review van R10.0)

10.1 staat nu op de code van 10.0 zoals die na de review is. Wat er voor 10.1 veranderde:

- **Referenties (L7).** Opnieuw gemaakt op de code van 10.0 na de review (commit `e13e6b4`, zonder de wijzigingen van
  10.1). Tegenover de vorige referenties: dezelfde steken, gaten, gebeurtenissen en aantallen invoerregels in alle drie.
  Anders zijn: het modelveld; getallen in de laatste decimaal (het raakpunt wordt nu langs de beweging gezocht); in de
  twee pogingen met overpakken de greepplek (de exacte beste plek in plaats van een heel procent, tot 0,6 procentpunt
  verschil); in de annulus pakt de routine daardoor één beeld later over en staat er "95 %" in plaats van "94 %"; in
  de debrief van het kussen de kaken 0,22 N in plaats van 0,23 N. Na de tweede tegenlezing zijn ze nog één keer
  vastgelegd voor het modelveld (`ok-10.0.2`); verder bytegelijk. Op de code met het pincet spelen ze bytegelijk na.
- **Beeldsnelheid (L9).** De build van 10.0 na de review en de samengevoegde build om en om, vijf metingen elk: 13,8
  tegen 13,9 beelden per seconde, laagste 8,6 bij beide. Dat is 101 %; de eis is 90 %. (Een eerste meting terwijl een
  andere taak op dezelfde machine rekende, gaf 15,0 tegen 13,1 en telt niet.)
- **L2 en L6.** De tweede tegenlezing speelde de proeven van B1, B2 en B5 na zonder pincet, met een stilstaand en met
  een bewegend, drukkend en sluitend pincet: naald, steken, gaten, meldingen, belastingen en maten bitgelijk, en
  naspelen uit de export in formaat 6 gelijk.
- **Het muiswiel.** Twee end-to-endcontroles van L3 faalden op de samengevoegde stand. Oorzaak: het wiel boven het
  3D-beeld draaide de pols en scrolde ook de pagina, en de knop "Export inlezen" maakte het zijpaneel net een rij
  hoger, zodat de pagina op een ander moment scrolde dan toen 10.1 werd gebouwd. Het wiel boven het beeld scrolt de
  pagina nu niet meer (een niet-passieve luisteraar op het canvas), met een controle met het echte muiswiel op een
  pagina die 321 px kan scrollen. De sleepstappen meten de plaats van het canvas op het moment zelf.
- **Formaat 6 inlezen.** "Export inlezen" leest ook een poging met pincet in; het model van 10.1 is dat van 10.0
  (`ok-10.0.2`).
- De schuine hap in de annulus in de end-to-endtest is 3,5 mm (zie 10.0, "Wat er door het herstel verandert").

## Tests

- `apps/web/src/ok/ronde10.test.ts`, 19 tests: L1 (de punten uit de stand; het register; de beginstand in drie taken),
  L2 (stilstaand tegen bezig pincet; dezelfde pincetbeweging bij twee steken; elke fase en losgelaten), L4 (de opening
  in de tijd en omkeren; sluiten om de naald en op het weefsel), L5 (kracht en deuken; per beeld bijgehouden), L6 (drie
  steken met wisselende beeldduur naspelen, ook uit de export; terugzetten; wat als), L7 (formaat 6, formaat 4 en 5
  zonder spoor van het pincet, de drie referenties) en L8 (de drie regels in de debrief).
- De testbestanden van rondes 7 tot en met 9 en `ronde10-herstel.test.ts` zijn niet gewijzigd.
- End-to-end, twaalf nieuwe controles (L1, L3, L4, L5, L6, L7, L8) en twee aangepaste (formaat 6 in de app).
- **De controle van L6 en L7 hangt niet meer af van de snelheid van de machine (1 december).** Ze eiste meer dan 300
  beelden in de invoer. Dat aantal is de beeldsnelheid maal de duur van de stappen: op de CI 275 tot 390 beelden bij 4
  tot 8 beelden per seconde. Ze faalde daar op drie van de zeven runs (290, 275 en 289 beelden, alle drie op een runner
  van 4 beelden per seconde) terwijl naspelen, formaat en pincet goed waren. Ze toetst nu de tijd die de beelden samen
  beslaan: meer dan 10 s, waar de vaste wachttijden van de stappen samen 14 s zijn. Gemeten met de oude controle en elk
  beeld 0, 150, 180 en 320 ms vertraagd (een wachtlus vóór elke beeldcallback, in een tijdelijke kopie van het OK-deel
  van `e2e/run.mjs` die niet in de repo staat): 548, 307, 297 en 271 beelden over 38, 67, 73 en 68 s; ze faalt bij de
  laatste twee, net als op de CI. De nieuwe controle slaagt bij 0, 180 en 320 ms (566, 292 en 270 beelden over 37, 72
  en 68 s) en faalt nog steeds bij een beeld of een pose zonder pincet, een beeld zonder beeldduur, en een invoer van
  alleen de laatste 5 s.
- Stand bij het bouwen van 10.1: 559 tests in 24 bestanden, lint en typecheck zonder meldingen, build, 257 van 257
  end-to-endcontroles. Stand van de combinatie na de review: zie 10.0, "Tests na de review".

# 10.2 — De naald opvangen en overgeven

Gebouwd op 17 december 2026 op `ronde-10-2-opvangen`, vanaf `main` `7746f3e` (met 11.3 en 11.4, besluit 2 van 14
december). Criteria L10–L17 in `docs/rondes/ronde-10.md`; beslispunt 1 (sluiten om de naald gaat voor de wondrand) en 2
(volgorde) besloten op 14 december. Model `ok-10.2`.

## Eerst de referentie en de tests

1. `2d8df09`: een export op de basis (`ok-11.4`) van een poging waarin het pincet om de naald sluit en niets pakt
   (`apps/web/src/ok/reference/r10-2-voor-opvangen.json`, gemaakt met `scripts/dev/r10_2/referentie.ts`).
2. `1dda4fd`: de tests. `apps/web/src/ok/ronde10-2.test.ts` (23 tests) en de end-to-endcontroles "OK ronde 10.2".
   Op de basis faalden 22 van de 23 nieuwe tests (de 23e is de lijst van L16, die alleen bestanden leest); samen met de
   oude testbestanden waarin de modelnaam en de meldingen van L4 vooraf zijn aangepast, 35 rood in `apps/web/src/ok`.
   Reden: `pakCheck`, `verdeelGreep` en `forcepsGrasp` bestonden niet (19× "sim.pakCheck is not a function"), de
   modelnaam was `ok-11.4`, en sluiten om de naald pakte niets.
3. `10d043c`: de code.

## Wat er veranderde

- **Pakken (L10).** Sluit het pincet en haalt de opening de naalddikte binnen een vaste stap, dan kijkt de simulatie
  naar het deel van de naald tussen de punten en over het vlak van een punt (`pakCheck`, A348). Telt dat deel, buiten het
  weefsel, achter de vrije punt en niet op de kaken, over ten minste de helft van de puntbreedte, dan houdt het pincet de
  naald vast: de opening stopt op de naalddikte en de melding zegt hoeveel mm achter de punt. Anders zegt de melding
  waarom. Met een wondrand binnen bereik pakt het de naald en zegt het dat de rand niet is gepakt (beslispunt 1).
- **Aanwijzing (kleine keuze 20).** Het paneel zegt vóór het sluiten of sluiten nu zou pakken, met de reden; het pincet
  kleurt groen als het zou pakken. Het pincet wordt nergens heen getrokken.
- **Sturen (L11).** Houdt alleen het pincet de naald, dan volgt de naald het pincet star (`naaldrand.ts`), en draait het
  wiel (of Q/E) haar langs haar boog (A350). G laat de naaldvoerder ook buiten het weefsel los als het pincet de naald
  houdt; G pakt weer, buiten het weefsel is dat laden uit het pincet (een nieuwe lading en een keer overgeven).
- **Dubbele greep (L13).** Per vaste stap het verschil tussen de handen over drie veren (`verdeelGreep`, A347), met de
  stijfheid van de gaten uit de maas (`holeDrag` met 1 mm). Boven de houdkracht glipt de naald uit het pincet; komt in
  dezelfde stap een scheur, dan ging die voor (A349).
- **Glippen en vallen (L12, L14).** Alleen in het pincet glipt de naald als de weerstand in het weefsel of de draad bij
  het doorhalen de houdkracht haalt. In het weefsel blijft hij staan; erbuiten valt hij: één fout, terug in de
  naaldvoerder waar hij viel (A351).
- **Na de steek (L15).** Is de steek klaar met de naald nog alleen in het pincet, dan laadt de simulatie en zegt de
  debrief dat het overgeven is overgeslagen. De spatie telt mee.
- **Debrief en paneel (L16).** Per steek: opgevangen en waar, tijd met dubbele greep, grootste kracht tussen de
  instrumenten, gevallen, geglipt, overgegeven of overgeslagen; en de totalen. Het paneel toont wie de naald houdt, de
  aanwijzing en de dubbele greep. Elke tekst die de houdkracht noemt, zegt dat het een modelgrens zonder bron is.
- **Export.** Formaat 6 blijft; de vier nieuwe waarden staan als getallen in `setup.forceps`. Een export van vóór 10.2
  krijgt ze uit het register en de melding dat het model anders is.
- **Register.** Vier waarden, alle placeholder (A346).
- **Proef voor het oefenkussen (L17).** `docs/kalibratie/R10-dubbele-greep.md`, met de tabel uit
  `scripts/dev/r10_2/proef2_dubbele_greep.ts`.

## Wat er in eerdere tests veranderde (de lijst van L16)

Elke veranderde regel draagt `L16 V<n>`; de test "L16 lijst" in `ronde10-2.test.ts` houdt per bestand de hash vast van
de rest (gelijk aan de basis zonder de genoemde regels, nagerekend met `git show 7746f3e`) en van de gemerkte regels.

| Rij | Wat | Waar |
| --- | --- | --- |
| V1 | De modelnaam `ok-11.4` wordt `ok-10.2` | `ronde10-herstel`, `ronde10-review`, `ronde11`, `ronde11-review`, `ronde11-2`, `ronde11-2b`, `ronde11-3`, `ronde11-4` |
| V2 | Het nieuwe testbestand is bekend bij N5, P7 en Q7 | `ronde11.test.ts` (`N5_LATER`), `ronde11-2.test.ts`, `ronde11-3.test.ts` |
| V3 | De hashes in die lijsten die volgen uit V1, V2, V4 en V5 | `N5_LIST`, `P7_LIST`, `Q7_LIST` |
| V4 | De nieuwe debriefregels (`opvang_*`) en de vier nieuwe getallen in de export vallen buiten de vergelijkingen van 10.1 en 11.2a | `ronde10.test.ts` (L8), `ronde11-2.test.ts` (P7) |
| V5 | Sluiten om de naald pakt hem nu (L4 van 10.1, `PINCET_GRENZEN`) | `ronde10.test.ts`, `ronde11-2.test.ts` |

In `e2e/run.mjs`: de modelnaam op zes plekken, de controle L4 van 10.1 (sluiten om de naald pakt hem of zegt waarom niet)
en L8 (de zin over het pincet). Verder geen enkele verwachting.

## Eigen controle (lessen uit reviews)

1. Paneel en debrief: dezelfde tellers en maxima, bijgeschreven in de stap waarin ze ontstaan (`tussenPiek`, `opvang`); test L16 debrief.
2. Tijdstap: L13 (vijf beeldsnelheden en een reeks; tekst exact, moment binnen 1e-9, niet bitgelijk: zie "Wat nog niet klopt") en L14 (doorgetrokken lengte binnen 0,05 mm).
3. Grens met gevolg: houdkracht geeft glippen; buiten het weefsel volgt vallen.
4. Drempel naar maat: het pakken meet in puntbreedte en naalddikte uit het register; geen vaste vangafstand.
5. Toestand benoemd: "gevallen", "geglipt", "overgeslagen", "niemand"; geen "veilig".
6. Rood kunnen worden: 22 van 23 nieuwe tests rood op de basis; mutaties door de tegenlezer (zie Tegenlezing).
7. Exacte referenties: de referentie-export is JSON van de app zelf (geen NaN/Infinity in die velden); de lijst van L16 vergelijkt hashes.
8. Controle die kan falen: de lijst van L16 faalt bij een onbekend bestand, een ongemerkte wijziging of een veranderde gemerkte regel.
9. Proeven binnen het bereik: L13 gebruikt houdkracht 0,5 en 5 N en handstijfheid 0,5 N/mm (randen van het bereik). L14 "in het weefsel" gebruikt 0,05 N (buiten het bereik, als mechanismetest benoemd).
10. Scanners: niet van toepassing (geen broncodescanner toegevoegd).
11. Deler positief: `kn + kp + kw` is positief zolang de registerwaarden binnen hun bereik liggen; niet afgedwongen bij het starten (zie "Wat nog niet klopt").
12. Structureel of modelkeuze: `PAK_STAP` (0,002 mm, structureel) en de kleur in de tekening; alle modelkeuzes staan in het register of als aanname.
13. Geen bron zonder nalezen: geen nieuwe bron; alles "eigen modelkeuze, geen bron".
14. Getallen uit de uitvoer: aantallen in dit verslag komen uit de runs van deze sessie.
15. Toestand die eindigt: `pincetNaald`, `dubbel` en de tellers worden bij loslaten, glippen, een nieuwe naald en terugzetten gewist (L16 `restoreBefore`).
16. Twee grenzen, beide kanten: net boven en onder de helft van de puntbreedte (L10 grens); eerst glippen en eerst scheuren (L13).
17. Wat mag veranderen, vooraf vast: de lijst van L16 (V1–V5).
18. Verschillen op onafgeronde waarden: de kalibratietabel komt uit het script; afgerond alleen voor de tekst.
19. End-to-end racet niet: de controles lezen de toestand na vaste pauzes; de wielstap herhaalt tot de fase verandert.
20. Tolerantie vervangt geen mechanisme: de aanwijzing gebruikt dezelfde `pakCheck` als het sluiten.
21. Grens in elk beeld: de opening blijft per stap op de naalddikte, ook in het beeld waarin gepakt wordt.
22. Wat de melding belooft: "G laadt hem", "open het pincet (C) om hem over te geven" en "pak eerst met G" zijn getest in L11, L12 en L15.
23. Zoeker gebruikt de controle: de aanwijzing en het sluiten roepen beide `pakCheck` aan; de testhulp zoekt ook met `pakCheck`.
24. Gebeurtenis volgt de beweging: pakken op het moment dat de opening de naalddikte haalt, glippen op het moment dat de kracht de houdkracht haalt.
25. Melding bereikt de gebruiker: paneelregels `ok-houder`, `ok-aanwijzing`, `ok-dubbel`; e2e leest ze.
26. Beide kanten: L10 met aanwijzing waar en onwaar; L12 met en zonder vallen.
27. Andere uitkomst, andere versie: `ok-10.2`; de export van `ok-11.4` krijgt de melding en verschilt ook (getest).
28. Getal in melding uit dezelfde boekhouding: de glipmelding noemt de kracht van dat moment uit dezelfde berekening.
29. Elke toestand een uitgang: de kring van L11 in het weefsel, erboven en in een vastgehouden rand; vallen geeft altijd terug in de naaldvoerder.
30. Geen drempel op de machine: de e2e telt geen beelden.
31. Terugkoppeling na omschakeling: niet van toepassing (geen regelkring).
32. Wat samen in één stap gebeurt: pakken en glippen hebben elk hun eigen moment; glippen en scheuren: de eerste telt.
33. Kenmerk geen identiteit: de vergelijkingen gebruiken JSON van de toestand, geen enkele hash.
34. Eigen eindmoment: niet van toepassing (geen vergelijking van tijdreeksen).
35. Herstel binnen dezelfde versie: niet van toepassing (nieuwe versie).
36. Twee voorwaarden op dezelfde plek: naald en wondrand tegelijk binnen bereik (L10 beslispunt 1).
37. Vaste stap in elke laag: pakken, glippen en vallen gebeuren in de stap, niet aan het eind van een beeld.
38. Biedt de test aan wat hij noemt: L13 leest het verschil terug uit `dubbel.delta` (0,3 mm binnen 1e-6).
39. Herstel is een wijziging: niet van toepassing.
40. Grens aan beide kanten in de grootheid zelf: de greep blijft tussen de vrije punt en de draad (schuiven met het wiel).
41. Maat die het model zelf definieert: L13 controleert ook dat de naald werkelijk x van de hand staat, niet alleen de formule.
42. Registreer wat gebeurde: na glippen in de doorhaalfase staat de naald waar hij glipte (`valPlek`).
43. Niet te beoordelen: niet van toepassing.
44. Contact tussen vlakken: niet van toepassing (instrumenten raken elkaar niet, staat in het paneel).
45. Oorzaak in de debrief: de debrief noemt "overgeslagen" alleen als de steek klaar was met de naald alleen in het pincet.
46. Laag die overschrijft: `withGrasp` vult alleen ontbrekende waarden van een oude export aan.
47. Proefwaarde op een grens: de 5-0 bij een hap van 2 mm heeft 3,6 mm vrij, ruim boven de ~2 mm die het pincet vraagt.
48. Beide randen samen: L13 combineert houdkracht 5 N met handstijfheid 0,5 N/mm.
49. Meetproef die niet meet: het kalibratiescript gooit een fout als het pincet niet pakt.
50–57. Niet van toepassing (drukproef, ECG en weefselprofielen zijn niet veranderd).

## Wat nog niet klopt

- Het moment van de eerste gebeurtenis bij de dubbele greep is gelijk binnen 1e-15 s tussen beeldsnelheden, niet
  bitgelijk zoals L13 vraagt: de interpolatie van het moment binnen een stap loopt via een andere rekenweg als er een
  beeldgrens in de stap valt. De tekst en de soort zijn exact gelijk.
- De doorgetrokken lengte bij glippen (L14) is gelijk binnen 0,05 mm tussen beeldsnelheden, niet exact: het doorhalen
  volgt deelstappen die van de beeldsnelheid afhangen (ronde 10.0).
- `kn + kp + kw` wordt niet bij het starten gecontroleerd op een positieve waarde (les 11): de registerbereiken houden
  hem positief, een handmatige nul niet.
- Het pincet trekt de naald niet naar het midden van de punten; een naald die schuin tussen wijd open punten ligt, wordt
  gepakt waar ze het vlak kruist (A348).
- In taak MA pakt het pincet de naald nog niet; het paneel zegt dat.

## Tegenlezing

Eén blinde tegenlezing (Opus, eigen werkmap) op `10d043c`: zeven bevindingen, geen blokkerende. Elk heeft een test in
`ronde10-2.test.ts`; T1, T2 en T5 faalden op de code vóór het herstel. T3, T6 en T7 waren mutaties die de tests niet
vingen; de nieuwe tests vangen ze nu (de code deed daar al wat ze moest).

| | Bevinding | Wat ermee gebeurde |
| --- | --- | --- |
| T1 (belangrijk) | De stijfheid van de gaten telde een verschuiving langs de naald mee; verticaal toonde het paneel bijna 2× te veel | Herstel: alleen het deel dat de naald bij een gat verplaatst, met de controle of de naald door het gat gaat, alle gaten samen gelezen en met een kleine peilverschuiving (A352). Het paneel toont wat de gaten in die stap werkelijk dragen. Test: x, y en z, binnen 5 % (de toename per gat als vector) |
| T2 (belangrijk) | Met alleen het pincet kon je met het wiel een hele steek zetten zonder fout | Herstel: het wiel draait de naald in het pincet alleen na de uitsteek; daarvoor zegt de app het één keer (A353). Test: geen steek, geen draai |
| T3 (belangrijk) | Volgorde van scheuren en glippen in één stap werd niet getoetst; de gemelde scheurtijd kon na het glipmoment liggen | Test: glippen valt binnen een stap, en een scheur in dezelfde stap komt eerst en het pincet houdt vast. Herstel: de tijd van zo'n scheur ligt binnen het deel van de stap vóór het glippen |
| T4 (belangrijk) | Het protocol mat met een naaldvoerder op een statief iets wat het model op nul zet; de L17-test was rondredenerend | Protocol herschreven in drie losse metingen (k_w, handen, houdkracht). L17 vergelijkt nu de tabel in het protocol met wat de simulatie geeft |
| T5 (klein) | Nul of negatief in de vier nieuwe waarden werd niet geweigerd; een export speelde NaN na | Herstel: fout bij de start met het id (les 11); zo'n export wordt geweigerd |
| T6 (klein) | L11 alleen getoetst zonder verschil tussen de handen | Test: loslaten met een verschil geeft geen sprong, en daarna volgt de naald het pincet. Openen laat de veer los: dat is beweging, geen overgang (A352) |
| T7 (klein) | "Geladen zoals je laatst laadde" na vallen niet getoetst | Test met een eigen lading (45 %, 85°) |

De end-to-end van de eerste volledige controle vond drie fouten van deze ronde: de toetsenlijst noemde G anders dan de
controle van 10.1 leest (tekst teruggezet, aangevuld), een vierde plek met de modelnaam, en het wiel op het scherm deed
niets met de naald in het pincet (`follow` zette de draai elk beeld op nul). Alle drie hersteld. De tweede volledige
controle vond er nog één: G na het uitdraaien weigerde de plek bij de punt (de controle drukte X); nu Z.

## Tests

Uit de laatste `pnpm check` van deze sessie (na de tegenlezing, op `main` `95b2aa1`): `pnpm test` 1506 van 1506
(61 bestanden, waarvan `ronde10-2.test.ts` 29), `pnpm test:zwaar` 879 van 879, lint, typecheck en build groen. De
end-to-end daarna opnieuw na één wijziging in `e2e/run.mjs` (Z in plaats van X om de plek van G te kiezen: de plek van
het loslaten lag bij de punt): 424 van 424.

# Herstel na review R10.2 (27 december 2026)

Issue #124, branch `ronde-10-2-herstel`, model `ok-10.2.1`. Eerst nagespeeld met de invoer van de reviewer: alle
bevindingen klopten. De tests staan in `ronde10-2.test.ts` onder "Review R10.2"; de negen tests van B1 tot en met B8 falen op de code van
`ok-10.2`.

| | Wat er mis was | Herstel | Nu |
| --- | --- | --- | --- |
| B1 | Bewoog de naaldvoerder, dan kreeg een scheur voorrang op eerder glippen | De stap wordt geknipt op het eerste grensmoment van beide handen; de rest gaat verder met wie de naald nog heeft | 3 mm in één stap: glippen op 6,664 ms (2,40 mm), dan pas de scheur; gelijk aan 300 kleine stappen |
| B2 | Een geglipte naald ging de rest van de stap nog mee en scheurde het weefsel | Het moment van glippen wordt gezocht vóór de stap wordt uitgevoerd | 1,3, 3 en 6 mm: dezelfde stopplaats (1,22637 mm), één glip, geen scheur, geen val |
| B3 | De eerste beweging na G telde niet mee | De nulstand ligt vast op het moment van pakken, ook bij C | Glippen na 50,000 ms bij elke beeldsnelheid, met en zonder pauze |
| B4 | Sluiten tussen twee stappen pakte niet | De stand van het pincet bij de laatste stap blijft bewaard; ook aan het eind van een beeld wordt gepakt | Pakt bij 60 tot 1000 beelden per seconde, met elke geteste aanloop |
| B5 | Een deel van het wiel ging verloren | De rest van de draai gaat mee naar de volgende stap | 30° bij elke beeldsnelheid |
| B6 | Openen onder spanning verplaatste de naald | De naaldvoerder neemt de naald over waar hij staat | Geen sprong, met en zonder weefsel |
| B7 | Gliptijd en duur volgden alleen de naaldvoerder | Eén tijdlijn voor beide handen; de duur loopt van pakken tot glippen | 0,5, 2 en 4,167 ms |
| B8 | Het paneel noemde de eerste pakplek | Het paneel leest de plek van nu; de debrief houdt de eerste. De tekst biedt het wiel niet meer aan om de plek te kiezen | 0,9 mm wordt 3,0 mm na 30° |
| B9 | "Bitgelijk" in L13 haalde de afronding niet | Tolerantie van 1e-9 s vastgelegd in L13 | – |

**Extra gecontroleerd.** 98 willekeurige bewegingen (beide handen, pincet alleen, zwak weefsel, in de lucht) in één stap en in
300 kleine: 96 gelijk. De andere twee stuitten op de bek van de naaldvoerder, waar de rest van een beweging vervalt (regel van 10.0,
A355). Twintig van zulke gevallen staan als test vast. Een stap in de dubbele greep kost 2,5 tot 2,7 ms (was 2,5 ms).

**Wat nog niet klopt.** Het bovenstaande geldt zolang het pincet de naald houdt. Houdt alleen de naaldvoerder hem, dan leest een
stap met een scheur zijn moment nog lineair tussen begin en eind (N13 van 11.1).

# Subdoel 10.3a — Het pincet drukt op de snede met een tafel, en te hard (27 en 28 december 2026)

Branch `ronde-10-3a-tafel` vanaf `main` `68eb844`, model `ok-10.3a`. Criteria L18, L22, L25 en het deel van L24 dat erbij
hoort. **De naald voelt de druk nog niet; dat is 10.3b.** Alle getallen zijn modelwaarden met placeholders.

## Wat er nu is

- Drukt het pincet in T1, dan zakt de rand aan die kant en de overkant niet. De losse rand rust op een tafel, de wondwanden
  schuiven langs elkaar en gaan niet door elkaar. Onder de punt ligt het weefsel zo diep als de punt (was 1,6 keer zo diep).
- Te hard drukken (meer dan 1,5 N) is één fout per keer, in kussen, atrium en aorta. In de prothese telt het niet, en de app zegt dat.
- Het paneel toont een balk tot de grens, met het streepje van de verbleekgrens. Melding, paneel en debrief noemen dezelfde grens.

## Hoe het werkt

`apps/web/src/ok/druk.ts`. Het weefsel is lineair, dus alles volgt uit de reactie op een eenheidskracht per knoop. Die reacties
worden tijdens de ruisvloer gemaakt en gedeeld tussen pogingen. Een stap lost alleen op welke contacten duwen (tafel, wanden,
punten): exact, met blokpivotering, vanaf de contacten van de vorige stap. Een stand geeft altijd hetzelfde antwoord, los van wat
ervoor kwam (getoetst op 1e-7 mm).

## Gemeten

**Tegen de referentie** (`scripts/dev/r10_3/referentie.ts`: andere maascode, geprojecteerde Gauss-Seidel, wanden na elke
oplossing opnieuw gezocht, evenwicht nagerekend tot 1e-14). Zes standen maal twintig plekken; de grens is 0,05 mm:

| Weefsel | Grootste verschil | Gemiddeld |
| --- | --- | --- |
| Kussen | 0,011 mm | 0,0008 mm |
| Dun atrium | 0,011 mm | 0,0006 mm |
| Kwetsbare aorta | 0,009 mm | 0,0004 mm |
| Prothese | 0,011 mm | 0,0006 mm |

De referentie kent de contacten tussen kruisende ribben niet (T1 hieronder). Voor gedraaide, open standen is er dus geen onafhankelijke
referentie; daar toetsen de tests alleen dat de wanden niet door elkaar gaan en dat het oppervlak de punten volgt.

**Rekentijd** (`r11_fysica_ok.mjs --druk`, Chromium zonder videokaart, bewegend pincet, drie rondes van 182 beelden). Het
oppervlak wordt opgelost als iets het leest, en in 10.3a is dat alleen de tekening. De tijd per stap is het hele beeld (twee
stappen en één uitlezing) gedeeld door twee; de grens is 4 ms gemiddeld:

| | Per stap | Per beeld, gemiddeld | Per beeld, p95 | Eerste contact |
| --- | --- | --- | --- | --- |
| Kussen, dicht | 2,24 ms | 4,5 ms | 9,9 ms | 20–31 ms |
| Kussen, 3 mm open | 3,15 ms | 6,3 ms | 14,9 ms | 49–75 ms |
| Kussen, dicht, met de naald in het weefsel | 4,22 ms | 8,5 ms | 18,3 ms | 21–24 ms |
| Atrium, dicht | 3,09 ms | 6,2 ms | 13,4 ms | 22–28 ms |
| Atrium, 3 mm open | **4,70 ms** | 9,4 ms | 19,4 ms | 54–77 ms |
| Atrium, dicht, met de naald in het weefsel | **6,83 ms** | 13,7 ms | 27,2 ms | 26–35 ms |

Het prototype kostte 65 ms per stand. Op het oefenkussen, het blok van P12, haalt het pincet de grens. Het atrium met een open
pincet en de tekening van naald en pincet samen zitten erboven, maar gemiddeld binnen een beeld van 60 Hz (16,7 ms). De terugval op
het hele kussen is daarom niet gebruikt. **Voor 10.3b telt dit zwaarder:** daar leest de naald het oppervlak in elke stap. Elke
stap oplossen kostte in deze sessie 2,8 en 4,0 ms (kussen, dicht en open) en 3,8 en 6,2 ms (atrium).

## Gevonden bij de eigen controle, en opgelost

- Vaste paren van wandknopen gaven tot 0,17 mm overlap en 0,2 mm verschil met de referentie bij de overkant: nu knoop tegen vlak.
- De andere wondrand sprong 0,3 mm als een punt de wond naderde: de onderkant van de punt loopt nu op (A359).
- Bij het pakken van een rand versprong de tekening 0,44 mm: de deuk van de greep is nu die van de druk.
- Op een trage machine was de voorbereiding niet klaar na de ruisvloer en haperde het eerste contact 0,9 s: ze volgt nu de tijd.
- De donkere wondlijn op het scherm bleef vlak terwijl de randen bewogen: ze volgt de randen nu.
- `L18 samen` toetste maar één kant op en bleef bij een mutatie groen: aangescherpt.

## Wat nog niet klopt

- De naald leest nog op het onbelaste oppervlak (10.3b). Tot dan kan de naaldpunt binnen ongeveer 1 mm van een pincetpunt zichtbaar
  door het getekende weefsel steken (gemeten: 0,18 mm op 0,8 mm afstand, A361).
- Gaten, markeringen en draad worden nog op hun rustplek getekend terwijl het pincet drukt (10.3b, L20).
- Over de wond kan een punt van het oppervlak nog 0,03 mm (kussen) tot 0,05 mm (atrium) verspringen als het pincet 0,002 mm beweegt.
  Dat komt van de tolerantie op de wanden (0,01 mm); vóór de tegenlezing was het 0,24 mm. Strenger kan, maar kost tot twee keer zoveel tijd.
- Buiten het fijne rooster (meer dan 10,5 mm van het midden) is de maas grof en is de overlap van de wanden niet getoetst.
- De druk in het paneel volgt de diepte van de diepste punt (de wet van 10.1), niet de kracht van het evenwicht. Bij de grens geeft het
  evenwicht 0,3 tot 1,3 N. Het paneel zegt nu dat het zo is (A262).
- Het model is lineair: bij 1 mm in het dunne atrium wordt een cel tot 0,7 keer zijn volume samengedrukt. Dieper dan de grens voor
  te hard is de vorm minder betrouwbaar.

## Tegenlezing

Blind gelezen op commit `5cad81b`, door een algemene agent met de instructies van `tegenlezer.md` (de subagent zelf was in deze
sessie niet beschikbaar). Acht bevindingen, alle nagespeeld:

| | Bevinding | Wat ermee gedaan is |
| --- | --- | --- |
| T1 (blokkerend) | Wanden tot 0,34 mm door elkaar bij een open, gedraaid pincet over de wond | Hersteld: ribben die elkaar kruisen zijn nu ook contacten. Test met de zes standen van de tegenlezer en 120 willekeurige |
| T2 (blokkerend) | Het oppervlak springt 0,24 mm bij 0,0002 mm beweging | Hersteld door T1; rest van hooguit 0,05 mm staat hierboven. Test in alle richtingen |
| T3 | Druk in het paneel is niet de kracht van het evenwicht | Bewuste keuze in de criteria ("de druk blijft die van 10.1"); het paneel zegt het nu |
| T4 | Tekenen van naald en pincet samen kostte ongeveer 20 ms | Minder oplossingen: gemiddeld 8,5 ms per beeld in het kussen. In de meting opgenomen |
| T5 (klein) | Een puls boven 120 Hz telde niet vlak voor het pakken, of met de naald in het pincet | Hersteld, met test |
| T6 (klein) | "Te hard" naast het blok | Hersteld: een punt voorbij de rand drukt nergens op |
| T7 | Vier mutaties bleven groen | Voor elk een test die nu rood wordt |
| T8 (klein) | A359 en X5 stonden nog niet in de documenten; de melding noemde de kracht niet | Bijgewerkt; de melding noemt kracht en grens |

## Lessen nagelopen (`docs/lessen-uit-reviews.md`)

De nummers 35 tot en met 39 en 45 tot en met 47 komen in de lijst dubbel voor; het onderwerp staat erbij.

| Les | Gedaan |
| --- | --- |
| 1, 28, 56 (paneel, melding en debrief) | Kracht en grens komen uit `forcepsForce` en `pressLimit` van de poging; `L22 grens` |
| 2, 37 (tijdstap, vaste stap) | `L22 beeldsnelheid`: 10 tot 1000 Hz en een onregelmatige reeks, zelfde aantal en moment binnen 1e-9 s |
| 3 (grens heeft een gevolg) | De tafel en de wanden houden tegen; te hard is een fout |
| 4 (drempel volgt de maat) | Over de wond telt de halve puntbreedte uit het register |
| 5, 43 (benoem de toestand) | "Telt hier niet" in de prothese; hangt de rand aan de naald, dan staat dat in het paneel |
| 6 (rood kunnen worden) | 25 van de 27 tests faalden op de basis; mutaties op tafel, wandparen, tellen, erboven en samen |
| 7, 8 (referenties) | Referentiebestand met eigen controle op evenwicht; het script stopt met een foutcode |
| 9 (binnen het bereik) | Drukgrens 0,9 N in `L24 naspelen` ligt binnen 0,5–3 |
| 10 (scanners) | Eigen scan voor `druk.ts` |
| 11 (delers) | `L22 les 11`: nul, negatief, oneindig en NaN, voor beide nieuwe waarden |
| 12 (modelkeuze in register) | `pincet.onderkant_oploop` uit de code naar het register gehaald |
| 13 (bronnen) | Beide waarden: eigen modelkeuze, geen bron |
| 14, 18 (getallen uit de uitvoer) | Tabellen hierboven komen uit deze sessie |
| 15, 29 (toestanden eindigen) | Drukken, pakken en loslaten: `L18 door de simulatie`, `L18 greep` |
| 16, 26 (beide kanten) | 1e-4 mm onder en boven de grens; `L18 samen` in twee richtingen |
| 17 (lijst vooraf) | Lijst van L24, plus X5 met reden |
| 19, 30 (end-to-end en de klok) | Geen aantallen beelden; vaste standen |
| 20 (tekst volgt toestand) | De tekst leest `teHardTelt`, dezelfde beslissing als de telling |
| 21 (grens in elk beeld) | De tafel geldt in elke oplossing, ook vóór de taak begint |
| 22 (melding belooft) | "Til het pincet iets op" zet de teller weer op scherp |
| 23 (zoeker is controle) | Niet van toepassing: geen zoeker |
| 24, 42 (langs de weg, wat gebeurde) | `L22 puls`: een puls korter dan een stap telt |
| 25 (de gebruiker ziet het) | End-to-end op balk, melding en labels |
| 27, 39, 44 (modelversie, herstel, ribben) | `ok-10.3a`; punten tussen de wandknopen getoetst |
| 31 (terugkoppeling) | Niet van toepassing: elke stap is een evenwicht |
| 32 (samen in één stap) | Fout en grootste druk volgen elke knik van de weg |
| 33 (identiteit) | Niet van toepassing: geen nieuwe hashes van pogingen |
| 34, 35 (vergelijkingen, oude runlogs) | Een export van `ok-10.2.1` krijgt de melding en de nieuwe waarden |
| 36 (zelfde plek) | Twee punten 1e-7 mm uit elkaar |
| 38 (biedt de test aan wat hij noemt) | Eerste contact apart gemeld; het script stopt als het pincet niet drukt |
| 40 (beide kanten van een maat) | Overlap van de wanden op hun getekende plek, ook tussen de knopen |
| 41 (model bewijst zichzelf niet) | Referentie met andere maascode en andere oplosser |
| 45–47 IC (tekeningen) | Eén oppervlak voor paneel en tekening |
| 45 OK, 50–54 (gaten en draad) | Niet van toepassing: gaten volgen in 10.3b |
| 46, 47 OK (lagen, proefwaarde op de grens) | Vier weefsels; de grens staat los van de naaldschaling |
| 48 (hoeken van het bereik) | Niet apart getoetst: beide registerbereiken alleen op hun grenzen van geldigheid |
| 49 (meetproef) | Niet van toepassing |
| 55, 57 (export) | Drukgrens en oploop staan in `setup.forceps`; prothese telt niet volgt uit het materiaal |
| 58, 59, 60 (dienst) | Niet van toepassing: IC |
| 61, 62, 63 (knippen, nulstand, snelle beelden) | Druk volgt de weg van het pincet, ook boven 120 beelden per seconde |
