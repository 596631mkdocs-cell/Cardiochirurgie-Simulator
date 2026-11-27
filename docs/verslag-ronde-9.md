# Verslag ronde 9: naald en naaldvoerder (release R2.9)

Doel: de naald is een echte naald met een echte draad, gekozen per techniek, en de naaldvoerder houdt hem vast zoals in
het echt: je laadt hem, de kaken kunnen niet door het weefsel, en je laat los en pakt over. Dit is de eerste ronde van
de OK-diepteserie (rondes 9–12), die de gebruiker na ronde 8b vroeg: de hechtingen waren niet realistisch, er was maar
één instrument tegelijk, er was één grote naald voor alles terwijl elke soort hechting zijn eigen naald heeft, en het
weefsel reageerde niet echt. Het pincet volgt in ronde 10, het weefsel in ronde 11, draad en knopen in ronde 12.

## Eerst zelf gekeken

Stand R2.8b, voor de hele serie (zie ook `docs/rondeplan.md`):
- **Naald.** Eén naald per taak (kussen: 3/8 cirkel met straal 4 mm; annulus: halve cirkel met straal 6 mm), zonder
  draad met een maat of materiaal, en elke naald even dik getekend (0,44 mm). Een kussensteek van 3,5 mm aan elke kant
  gebruikte 122° van de 135° van de 3/8-naald: met een echte naaldvoerder kan dat niet in één keer.
- **Naaldvoerder.** Decoratie: hij hing vast op 28% van de draad en kon zonder gevolg door het weefsel. Laden,
  loslaten en overpakken bestonden niet. Draaien ging altijd ideaal om het middelpunt van de naald.
- **Pincet.** Een stilstaand staafje, zonder functie.
- **Draad.** De draad van de lopende steek was een lijn van één pixel. Hij kon niet breken; de doorsnijgrens hing niet
  af van draaddikte of naaldpunt. De simulatie legt de knoop; de wondranden komen niet naar elkaar toe.
- **Weefsel.** Een hoogteveld met indeuken en optillen: geen eversie, randen die niet bewegen. Een gat had geen
  grootte; rond of snijdend maakte geen verschil.

## Wat er veranderde

**Een naaldset per techniek (K1).** Elke taak heeft een eigen keuzelijst met een standaard; een combinatie heet naar
wat ze is, zonder merk of naaldcode, bijvoorbeeld "polypropyleen 5-0 · halve cirkel, 13 mm · rond". Draaddikte en
knoopsterkte komen uit de USP-tabel voor niet-resorbeerbare draden (klasse I); de naald is de draad maal de verhouding
naald:draad uit de literatuur (2,2; standaard polypropyleen 2,06–2,41) dik. Op het kussen: polypropyleen 5-0 op een
halve cirkel van 13 mm (standaard), 4-0 op een halve cirkel van 17 mm (rond, omgekeerd snijdend en gevlochten
polyester), 6-0 op een 3/8 cirkel van 13 mm en 7-0 op een 3/8 cirkel van 9,4 mm (de oefennaald van ronde 7). Bij de
annulus: gevlochten polyester 2-0 op een halve cirkel van 18,8 mm (de maat van ronde 8, standaard) of 26 mm, 3-0 op
17 mm en polypropyleen 4-0 op 17 mm. Een andere naald begint de poging opnieuw. Alle getallen staan in het register
(`packages/parameters/data/needles.json`, 42 parameters, placeholder).

**De naald telt mee in de fysica (K2).** Straal en boog volgen uit vorm en lengte. Prikken en snijden aan de punt
groeien met de naalddikte (dikte tot de macht 1,46, een fit op naaldproeven), de wrijving met de omtrek. Een omgekeerd
snijdende punt prikt iets makkelijker (0,89 keer), scheurt en snijdt eerder door (0,92 keer) en maakt een twee keer
zo breed gat. Een dunnere draad snijdt eerder door de weefselbrug (draaddikte tot de macht 0,27) en sleept minder;
gevlochten polyester sleept 1,5 keer zoveel als polypropyleen. Elk gat krijgt de breedte die de naald maakt.

**Ware maat (K3).** Naald, kaken (1,0 × 0,8 × 8 mm), schacht (2,5 mm) en draad staan op hun echte maat in beeld. De
draad van de lopende steek is nu een buis van zijn eigen dikte in plaats van een lijn van één pixel; de gaten zijn
schijfjes van hun echte breedte. Wat dunner is dan een pixel bij de huidige vergroting wordt één pixel breed getekend,
en dat staat er dan bij.

**Laden en de pols (K4).** In het paneel "Naald en naaldvoerder" kies je waar de naaldvoerder de naald pakt (van de
draad naar de punt) en onder welke hoek; standaard volgens de procedurekaart: midden, loodrecht. Het wiel (en Q/E)
draait de pols om een as evenwijdig aan de naaldvoerder door het middelpunt van de naaldboog. Loodrecht geladen volgt
de naald zo zijn eigen boog. Schuin geladen kantelt dezelfde polsdraaiing het naaldvlak: het weefsel wordt belast (bij
80° zo'n 1,3 N, bij 70° 2,6 N) en bij 60° komt de hap te oppervlakkig uit. Wie de naald toch langs zijn boog voert,
laat de onderarm meebewegen; die kanteling en verschuiving staan in de debrief. A/D en R/F (naaldvlak draaien en
kantelen) werken nu ook op het kussen.

**De kaken zijn echt (K5).** De kaken zitten op de laadplek. Komen ze op het weefsel, dan drukken ze het in (zichtbaar,
met de kracht van het kussen); een lichte aanraking tot 0,5 mm hoort erbij, dieper telt één keer als fout. Wie voorin
laadt, raakt het weefsel al vóór de uitsteek.

**Loslaten en overpakken (K6).** In het weefsel laat G de naald los: hij blijft staan, wat de hand ook doet. Met Z en
X (of het wiel) kies je waar je hem opnieuw pakt; de naaldvoerder hangt daar half doorzichtig. G pakt, maar alleen op
het vrije deel: niet op de punt en niet in het weefsel. Een naald die uit zijn boog werd geduwd, schiet na het
loslaten terug naar zijn eigen spoor, met een melding (de controle van het laden uit de procedurekaart, stap 10). Zit
de naald helemaal in het weefsel, dan is er niets meer te pakken; de spatie haalt hem eruit en de hap telt niet.
Laden, loslaten en pakken worden vastgelegd en exact nagespeeld, ook uit de export (formaat `dsim-or-poses/5`, met de
naald en de naaldvoerder als getallen). Bij wat als pakt de naaldvoerder bij een verschoven beweging op de dichtstbij
gelegen vrije plek.

**De draad breekt (K7).** Boven de USP-ondergrens van de knoopsterkte breekt de draad en is de steek verloren. Fijne
draad (6-0, 7-0) breekt bij hard en schuin terugtrekken; bij dikke draad scheurt eerst het weefsel (de doorsnijgrens
van ronde 7).

**Eerlijk en vergelijkbaar (K8).** De debrief noemt naald en draad (met de maten en "placeholder"), het laden bij elke
insteek, hoe vaak je overpakte, de kanteling en verschuiving van de onderarm, de gatgrootte, en bij de fouten de kaken
in het weefsel, gebroken draad en een in het weefsel verdwenen naald. Zonder naaldset blijft alles als in rondes 7, 8
en 8b; de tests van die rondes slagen ongewijzigd. Het stilstaande pincet is niet meer te zien tot het in ronde 10
werkt.

## Eigen controle

`scripts/dev/ok_r9_probe.ts` speelt per naald de leerboeksteek op het kussen (2 mm diep), met ideaal draaien, met
overpakken en achterin geladen; schuin laden met alleen de pols en met een meebewegende arm; de trekkracht op elke draad
bij drie manieren van doortrekken; en de rij van de end-to-endtest bij de annulus. `scripts/dev/shot9.mjs` maakt
schermafdrukken van een steek met twee keer overpakken (`ok-r9-*`), `shot9_panel.mjs` van het paneel.

Wat de controle laat zien:
- Elke kussennaald maakt de leerboeksteek met overpakken, zonder kaken in het weefsel; ideaal doordraaien zonder
  overpakken geeft één keer kaken in het weefsel. Met de 7-0 op 3/8 cirkel van 9,4 mm lukt een hap van 2 mm diep en 3,4
  mm aan elke kant niet: er blijft te weinig naald buiten het weefsel om hem te pakken. Dat klopt: zo'n kleine naald is
  voor kleinere happen.
- De insteekhoek hangt nu van de naald af: op het kussen van 4 mm komt een halve cirkel van 17 mm met 51° binnen, een
  van 13 mm met 58°.
- Bij de annulus maakt de standaardnaald alle happen van de end-to-endtest met twee keer overpakken; de diepe,
  naar buiten gekantelde hap die de sinus coronarius raakt, kan met een echte naaldvoerder 4 mm diep, maar niet 5 mm:
  dan verdwijnt de halve cirkel helemaal in het weefsel.
- Doortrekken: fijne draad breekt voordat het weefsel scheurt, bij dikke draad is het andersom.
- De beeldsnelheid in de headless softwarerendering is gelijk aan R2.8b (10 beelden/s, minimaal 7, tijdens een steek).

Gevonden en opgelost:
- Een halve cirkel van 22 mm als standaard op het kussen kwam met 42° binnen en prikte niet: de punt werd sneller vlak
  dan de kracht groeide, en gleed weg. De standaard is nu een halve cirkel van 13 mm, die past bij de hap van ronde 7.
- Met 0,3 mm als referentiedikte had de annulusnaald (2-0, 0,71 mm) 2,1 N nodig en gleed hij weg op de annulus; de
  referentie is nu de oefennaald van ronde 7 zoals die getekend werd (0,44 mm).
- Een verboden zone van 1,5 mm aan de punt maakte het onmogelijk om kleine naalden aan de punt op te vangen; nu 0,5 mm
  (de punt zelf).
- Een losgelaten naald die helemaal in het weefsel zat, kon niet meer verder. Nu meldt de simulator dat, en haalt de
  spatie hem eruit; dat telt als fout.
- Schuin laden zou volgens de eerste formulering van K4 het weefsel laten scheuren. De fysica geeft een belasting die
  met de hoek groeit en een hap die uit zijn baan loopt (te oppervlakkig), maar met deze placeholders geen scheur. K4
  beschrijft nu wat het model doet.
- De nieuwe foutentellers veranderden de vorm van de bestaande foutentelling, waardoor een test van ronde 7 faalde;
  ze staan nu apart. Een export zonder naaldset houdt formaat 4.
- Het stilstaande pincet naast instrumenten op ware maat suggereerde een tweede hand die er niet is; het is verborgen.
- De plek om te pakken bleef na een nieuwe naald hangen; nu verdwijnt die.
- Naald en naaldvoerder waren zonder omgevingsbelichting bijna zwart; het staal is lichter.

## Wat nog niet klopt

- **Geen pincet.** Overpakken gaat nu met de naaldvoerder alleen. In het echt vangt het pincet de punt op; dat komt in
  ronde 10, met de dubbele greep (nooit allebei tegelijk aan de naald).
- **De schacht.** Alleen de kaken tellen als contact. De naaldvoerder ligt loodrecht op het naaldvlak, op het kussen en
  in de annulus dus vlak; in het echt komt de hand van boven. Van welke kant en onder welke hoek de naaldvoerder in het
  geopende atrium komt en hoe de naald dan geladen wordt, is een open vraag (V100).
- **De pols.** De as waarom de pols draait, gaat bij desktopbediening door het middelpunt van de naald (A164). Het
  draaibereik van de pols (pols indraaien vóór de insteek) zit er nog niet in. VR is niet getest.
- **De schaalregels** voor prikken, doorsnijden en slepen zijn extrapolaties van proeven in fantomen en kunsthuid; de
  knoopsterkte is een ondergrens. Naalden buigen niet.
- **Gaten** hebben een breedte, maar lekken en sluiten niet (ronde 11). Een ronde naald met snijpunt zit niet in de
  set: daarvoor zijn geen gegevens gevonden.
- **De maten van de set** (13, 17, 18,8, 26 mm; 9,4 en 13 mm op 3/8 cirkel) zijn generieke aannames, geen standaard van
  een fabrikant; welke naald bij welke techniek hoort, wacht op de chirurg (V97).

Aannames A158–A169 in `docs/assumptions.md`, vragen V97–V101 in `docs/open-questions.md`, bronnen in
`docs/richtlijnen.md`.

## Tests

- `apps/web/src/ok/ronde9.test.ts`, 28 tests: K1 (de set, de USP-tabel, de verhouding naald:draad, een eigen lijst per
  taak), K2 (straal en boog, prikkracht naar dikte en punt, ook in de fysica, doorsnijgrens naar draad en punt, slepen
  naar materiaal, gatgrootte), K3 (ware maat en het pixelminimum), K4 (pols langs de boog bij loodrecht laden; schuin
  laden kantelt het vlak, belast het weefsel en laat de hap uit zijn baan lopen; de onderarm kantelt als de naald toch
  zijn boog volgt), K5 (kaken voorin raken het weefsel vóór de uitsteek; achterin niet; lichte aanraking zonder fout),
  K6 (loslaten houdt de naald op zijn plek; pakken alleen op het vrije deel; met overpakken lukt de steek; een
  verdwenen naald; terugschieten naar het eigen spoor; exact naspelen, ook uit de export), K7 (fijne draad breekt
  eerder; hard terugtrekken breekt een 6-0, rustig doortrekken niet) en K8 (zonder naaldset als vroeger; de debrief;
  een annulushap met overpakken).
- End-to-end: de naaldkeuze met generieke namen, de maten en de ware maat, een steek door de echte beeldlus met twee
  keer overpakken via G, een andere naald kiezen, een annulushap met overpakken, en alle controles van rondes 7, 8 en
  8b met de standaardnaalden.
