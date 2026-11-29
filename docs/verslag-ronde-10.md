# Verslag ronde 10: twee instrumenten tegelijk

Ronde 10 is opgeknipt in subdoelen (`docs/rondes/ronde-10.md`). Elk subdoel krijgt hier zijn eigen deel.

# 10.0 — Herstel na de review van R2.9

Doel: de vier afwijkingen herstellen die de reviewer in R2.9 kon opwekken terwijl alle tests groen waren (issue #4,
`Review R2.9`, §3), en ze als regressietest bewaren. Ze bepalen welke techniek de cursist leert en wat de debrief
eraan toeschrijft, en ronde 10 bouwt erop. Model van de OK-fysica na dit subdoel: `ok-10.0`; na het
verwerken van de review `ok-10.0.1` (zie "Na de review van R10.0").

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
review `ok-10.0.1`). De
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

Aannames A200–A206 en (na de review van R10.0) A213–A220 in `docs/assumptions.md`, vragen V200–V203 en V207–V208 in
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
Geen bevinding is afgewezen. Het model heet na het herstel `ok-10.0.1`: dezelfde invoer loopt nu anders af (B1, B2,
B4, B5), en een export van de beoordeelde bouw (`ok-10.0`) moet dus de melding krijgen.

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
scheurgrens). Twee regels vervangen de millimeter:

- *Door het insteekgat terug* gaat een punt die bij het kruisen van het oppervlak achteruit beweegt, tegen zijn eigen
  punt in. Een naald snijdt niet achteruit: hij volgt het kanaal waar hij in zit en komt eruit waar hij het gat nu
  houdt. Een punt die naar voren bovenkomt, is een uitsteek door heel weefsel, hoe dicht ook bij het insteekgat.
- *Terug door het uitsteekgat* gaat de punt alleen als hij het oppervlak kruist binnen de overlap van naald en opening
  van het gat waar de naald het nu houdt. Anders drukt hij op heel weefsel.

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
| T2 | Het herstel verandert de uitkomst, maar het model heette nog `ok-10.0`: een export van de beoordeelde bouw speelde anders na zonder melding | Het model heet `ok-10.0.1`; zo'n export krijgt de melding over een ander model (unit en end-to-end) |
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
mutatie van die overlap blijft daarom groen; dat is een grens van wat hier te toetsen valt.

### Tests na de review

- `apps/web/src/ok/ronde10-review.test.ts`, 35 tests: B1 (vijf, waaronder willekeurige bewegingen en de start in het
  kussen), B2 (drie), B3 (drie), B4 (vijf, waaronder de schuine prik), B5 (acht), B6 (twee), B7 (twee), B8 (één die
  slaagt en twee bekende afwijkingen) en het inlezen (vier).
- End-to-end: acht nieuwe controles voor het inlezen, via de echte bestandskiezer, en één aangepaste (de schuine hap
  in de annulus, zie hierboven).
- Stand: 881 tests in 28 bestanden, lint en typecheck zonder meldingen, build, 253 van 253 end-to-endcontroles.
