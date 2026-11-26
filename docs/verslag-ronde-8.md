# Verslag ronde 8: steken in de mitralisannulus (release R2.8)

Doel: de eerste standaardtechniek. Een rij steken in de mitralisannulus voor een ringannuloplastiek, van trigonum tot
trigonum, met de naald- en weefselfysica van ronde 7, de anatomie eronder en echte gevolgen. De ring zelf (maat
nemen, draden door de ring, knopen, waterproef) en vrij oefenen volgen later (ronde 8b en daarna). Bron voor de
techniek: de procedurekaart mitralisannulus (interpretatie van een volwassen MMCTS-tutorial volgens §18; placeholder,
een chirurg moet de kaart nog controleren).

## Eerst zelf gekeken

Stand R2.7:
- De OK kende alleen het vlakke kussen (T0, T1). Geen klep, geen annulus en geen anatomie onder het oppervlak: een
  steek kon nergens iets raken.
- De naald draaide alleen in één vlak, dwars op de wond. Voor een hap langs een gebogen annulus moet hij meedraaien met
  de annulus en kunnen kantelen naar de ventrikel; daar was geen bediening voor.
- De regel voor een goede steek was vast "over de wond". Voor de annulus geldt een band vanaf de bladaanhechting, per
  plek anders.
- Geen landmarks, geen volgorde, en na een steek legde de simulatie een knoop; bij de annulus blijven beide draadeinden
  juist lang en gaan ze in volgorde het veld uit.
- De kaart beschrijft een volwassen techniek; afstanden bij kinderen zijn niet bekend.

## Wat er veranderde

**Speelveld en anatomie (I1).** Taak MA toont de mitralisklep vanuit het geopende linker atrium, als op de bodem van
een put: wanden aan de verre kant en opzij, een spreiderblad bovenaan, anterieur boven en de anterolaterale commissuur
links (A142). De aanhechting van de bladen is een D-vorm (intercommissuraal 31 mm, Takahashi 2024); beide bladen, de
sluitlijn, de commissuren en de trigona (5 mm van de commissuren) liggen erop. Onder het oppervlak liggen vier
risicostructuren als buizen langs de annulus, op de afstanden uit het register: de circumflexa (3 mm bij het linker
trigonum en de anterolaterale commissuur, verderop tot 8 mm), de sinus coronarius (5 mm, langs de posterieure
annulus), het geleidingsweefsel bij het rechter trigonum (4 mm) en de aortaklep onder de anterieure annulus (6 mm).
"Anatomie onder het oppervlak tonen" maakt ze zichtbaar, met de naam bij elke kleur. Alle maten zijn placeholders van
een volwassen oefenannulus; in het register staan ze in een nieuwe groep `mv` (32 regels).

**Landmarks (I2).** Eerst wijst de cursist met een klik de zes landmarks aan: beide commissuren, beide trigona en het
midden van beide bladen. Binnen 3 mm is goed; daarna toont de simulator de echte plek (witte ring) naast de klik
(groene of rode stip). Overslaan kan; dan tellen ze als niet gedaan.

**Eén annulussteek (I3).** De naald van ronde 7 draait nu ook om de verticale as (A/D) en kantelt (R/F, naar de
ventrikel of naar buiten, welke kant de punt ook op gaat); L legt het naaldvlak langs de annulus, nog eens drukken
keert de richting om met dezelfde kanteling. Alles van ronde 7 geldt ook hier: indrukken en prikken, de boog volgen,
terugtrekken, draadspanning. Een hap telt als steek als de insteek in de band ligt (1 mm van de aanhechting bij de
trigona, anterieur en binnen 5 mm van een commissuur; 2 mm posterieur; ± 1 mm) en de uitsteek niet in het blad of
verder dan de band. Anders legt de simulator uit waarom niet, met de band op die plek ("band 1 ± 1 mm: binnen 5 mm van
de posteromediale commissuur"). De naald in het weefsel verdraaien scheurt het weefsel, zoals schuiven op het kussen.
Na een steek gaan beide draadeinden in volgorde naar de rand van het veld, afwisselend wit en gekleurd; er wordt geen
knoop gelegd. Tijdens het plaatsen toont het paneel boven welk deel van de annulus de punt is, op hoeveel millimeter
van de aanhechting, hoe het naaldvlak ten opzichte van de annulus staat en hoe ver de boog is gekanteld (een hulp voor
de desktop, V91).

**Risicozones met gevolgen (I4).** Zodra een punt van het naaldlijf in een risicostructuur komt, meldt het logboek het
gevolg: circumflexa: ischemie van de laterale wand en ritmestoornissen; geleidingsweefsel: AV-blok; sinus coronarius:
bloeding; aortaklep: aortaklepinsufficiëntie. Dat blijft staan als de hap wordt teruggetrokken of niet telt. Een steek
die er netjes uitziet maar te diep ging, telt als steek mét het gevolg; een steek die er op minder dan 1 mm langs gaat,
staat als krap in de debrief. De leerboeksteek bij het rechter trigonum (1 mm, 3 mm diep, gekanteld naar de ventrikel)
spaart het geleidingsweefsel; dezelfde steek 5 mm diep en naar buiten gekanteld raakt het.

**Volgorde en rij (I5).** De volgorde van de kaart: eerst het rechter trigonum, dan het linker, dan de posterieure
annulus tegen de klok in vanaf de anterolaterale kant. Elke steek die daarvan afwijkt, telt, met de reden erbij. De
steekafstand posterieur is de booglengte tussen de middens van opeenvolgende steken. De taak sluit na acht steken
(twee trigona en zes posterieur) of met "Rij afronden".

**Debrief (I6).** Per steek: de plek (deel van de annulus en klokstand in het beeld), de afstand van in- en uitsteek tot
de aanhechting met de band, de diepte, waar de bodem van de hap ligt (naar de ventrikel of naar buiten), de lengte van
de hap langs de annulus, de kleinste afstand tot elke risicostructuur (de dichtstbijzijnde vet) en het oordeel (goed,
krap, geraakt met gevolg, volgorde), met de bron eronder. Daarnaast de landmarks, de happen buiten de band en de
kernmaten: tijd, landmarks, steken, happen buiten de band, geraakte en krappe structuren, afwijkingen van de volgorde,
steekafstand en de fouten met de naald uit ronde 7. De export van poses en gebeurtenissen bevat nu ook de annulus
(formaat `dsim-or-poses/3`).

**Het vlakke kussen blijft gelijk (I7).** Het naaldvlak is in de fysica een assenstelsel geworden; zonder draaien en
kantelen is het precies het vlak van ronde 7. De tests van ronde 7 zijn ongewijzigd en slagen.

## Eigen controle

Met `scripts/dev/ok_r8_probe.ts` heb ik op zes plekken steken gezet zoals de kaart ze beschrijft en zoals een beginner
ze fout zou kunnen zetten (naald met straal 6 mm, halve cirkel, de hap gedraaid om een vast centrum). Kleinste afstand
is de afstand van het naaldlijf tot de wand van de structuur.

| Plek | Steek | Telt | In / uit (mm) | Diepte | Bodem | Kleinste afstand (mm) | Geraakt | Krap |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| rechter trigonum, 2 uur | leerboek: 1 mm, 3 mm diep, 10° naar de ventrikel | ja | 0,7 / 1,3 | 3,0 | 1,7 naar ventrikel | LCx 22,3 · CS 6,5 · His 2,1 · Ao 3,7 | – | – |
| rechter trigonum, 2 uur | recht, 3 mm diep | ja | 0,7 / 1,3 | 3,0 | 1,1 naar ventrikel | LCx 22,4 · CS 6,5 · His 1,7 · Ao 3,4 | – | – |
| rechter trigonum, 2 uur | te diep en 20° naar buiten | ja | 0,6 / 1,4 | 5,0 | 0,3 naar buiten | LCx 21,5 · CS 5,6 · His erdoor · Ao 1,1 | His | – |
| linker trigonum, 10 uur | leerboek: 1 mm, 3 mm diep, 10° naar de ventrikel | ja | 1,3 / 0,7 | 3,0 | 2,3 naar ventrikel | LCx 1,8 · CS 6,5 · His 21,9 · Ao 3,7 | – | – |
| linker trigonum, 10 uur | 2 mm, 4,5 mm diep, 25° naar buiten | nee: te_ver | – | – | – | – | LCx | – |
| posterieure annulus, 9 uur | derde steek met zorg: 1,5 mm, 10° naar de ventrikel | ja | 1,5 / 1,5 | 3,0 | 1,5 naar ventrikel | LCx 1,4 · CS 3,6 · His 28,7 · Ao 7,8 | – | – |
| posterieure annulus, 9 uur | gewone posterieure steek: 2 mm, recht | ja | 2,0 / 2,0 | 3,0 | 0,9 naar ventrikel | LCx 0,5 · CS 2,8 · His 29,8 · Ao 8,2 | – | LCx |
| posterieure annulus, 9 uur | 1,5 mm, 4,5 mm diep, 25° naar buiten | ja | 1,4 / 1,6 | 4,5 | 0,9 naar buiten | LCx erdoor · CS 1,5 · His 29,4 · Ao 7,3 | LCx | – |
| posterieure annulus, 6 uur | gewone posterieure steek: 2 mm, recht | ja | 2,0 / 2,0 | 3,0 | 0,7 naar ventrikel | LCx 4,2 · CS 2,7 · His 21,3 · Ao 23,2 | – | – |
| posterieure annulus, 6 uur | 2,5 mm, 5 mm diep, 35° naar buiten | ja (schacht) | 2,5 / 2,5 | 5,0 | 2,6 naar buiten | LCx 0,2 · CS erdoor · His 21,2 · Ao 23,2 | CS | LCx |
| posterieure annulus, 6 uur | insteek in het blad (−1,5 mm) | nee: in_blad | – | – | – | – | – | – |
| posterieure annulus, 6 uur | insteek te ver (4,5 mm) | nee: te_ver | – | – | – | – | – | – |
| posterieure annulus, 4 uur | gewone posterieure steek: 2 mm, recht | ja | 2,0 / 2,0 | 3,0 | 0,9 naar ventrikel | LCx 10,6 · CS 2,8 · His 8,3 · Ao 12,3 | – | – |
| posterieure annulus, 4 uur | 2 mm, insteek dicht bij de commissuur (rand van de band 1 ± 1) | ja | 2,0 / 2,0 | 3,0 | 0,9 naar ventrikel | LCx 14,3 · CS 2,8 · His 4,9 · Ao 9,2 | – | – |
| posterieure annulus, 4 uur | 1 mm, 10° naar de ventrikel | ja | 1,0 / 1,0 | 3,0 | 1,6 naar ventrikel | LCx 14,0 · CS 4,0 · His 4,5 · Ao 8,5 | – | – |
| anterieure annulus, 12 uur | volledige ring: 1 mm, 3 mm diep, naar de ventrikel | ja | 1,0 / 1,0 | 3,0 | 1,1 naar ventrikel | LCx 7,9 · CS 20,5 · His 8,1 · Ao 3,2 | – | – |
| anterieure annulus, 12 uur | 1 mm, 6,5 mm diep, 15° naar buiten | ja (schacht) | 1,0 / 1,0 | 6,5 | 1,1 naar buiten | LCx 6,8 · CS 19,9 · His 6,8 · Ao erdoor | Ao | – |

Wat dit laat zien: de leerboeksteken blijven overal vrij; dicht bij de anterolaterale commissuur geeft een gewone
posterieure steek van 2 mm al een krappe circumflexa (0,5 mm), terwijl de derde steek "met dezelfde zorg als bij het
linker trigonum" (1,5 mm, naar de ventrikel) 1,4 mm vrij blijft. Te diep en naar buiten raakt de structuur van die
plek. Een hap dieper dan de straal van de naald trekt bij een vast draaicentrum het einde van de naald door het
weefsel; dat telt als schachtcontact (A148).

Gevonden en opgelost:
- Bij een anterieur aandeel van 0,35 was de hoek bij de commissuren zo scherp dat een hap van ongeveer 10 mm daar niet
  in de band kon blijven. Nu 0,40 (A140).
- Het geleidingsweefsel lag op 3 mm; dan raakte ook de leerboeksteek bij het rechter trigonum het bijna. Nu 4 mm, zo
  gekozen dat die steek het spaart, zoals de kaart zegt; te diep en naar buiten raakt het nog steeds.
- De sinus coronarius stak onder 20° door het oppervlak. Nu 30° (bereik 27–45°).
- Met de dikte van het oefenkussen (4 mm) was elke annulushap "door het kussen". De wand is in deze taak 12 mm dik.
- Een steek die met de spatie werd doorgetrokken, werd door de taak niet geregistreerd, omdat de fysica het spoor al
  had gewist. De taak trekt nu zelf door en bewaart het spoor.
- De plek van een steek kwam van de insteek: een steek midden op het rechter trigonum heette "anterieure annulus".
  Nu het midden van de hap.
- Een steek van 2 mm vlak bij de posteromediale commissuur werd afgewezen als "2,0 mm, te ver" bij een band van
  1 ± 1 mm (eigenlijk 2,04 mm). De band wordt nu beoordeeld op de 0,1 mm die de cursist ziet, en de melding zegt
  waarom de band daar 1 mm is.
- Na doortrekken met de spatie gebruikte het eerstvolgende beeld de oude stand van de hand voor de nieuwe naald; de
  nieuwe naald bleef dus waar de oude was. Dat zat er sinds ronde 7 ook in T1 in. Het scherm volgt een nieuwe naald
  nu vóór het de invoer gebruikt.
- De debrieftabel werd in het resultaatvenster tot niets samengedrukt; de onderkant van het kussen verborg de
  anatomie die dieper ligt dan 4 mm. Beide opgelost.
- De uitgestrektheid van de risicostructuren langs de annulus stond als getal in de code; nu in het register
  (`mv.lcx_near_deg`, `mv.cs_end_deg`, `mv.his_span_deg`, `mv.aortic_inset_deg`).
- Met de populatie "volwassene" zou het register bij een kinderprofiel stil terugvallen op de volwassen waarden. De
  regels staan op "alle", met de vermelding dat het een volwassen oefenannulus is (A139).
- Logteksten: "insteek op 8,8 mm van de wondrand" bij de annulus, "door de geleidingsweefsel", en "de simulatie legt
  de knoop" na een annulussteek. Aangepast.
- De debrief gaf per steek alleen de dichtstbijzijnde risicostructuur, terwijl criterium I6 de afstand tot elke
  structuur en de bron vraagt. Nu alle vier, de dichtstbijzijnde vet, met de bron eronder.

## Wat nog niet klopt

- De annulus is volwassen en één vaste vorm. Kindermaten, variatie per patiënt (dominantie van de circumflexa,
  grootte, pathologie) en de koppeling aan de patiënt uit de IC ontbreken (V85).
- De annulus ligt plat; de echte is zadelvormig. De bladen bewegen niet, worden niet opzijgehouden en verschillen in
  het model niet van de atriumwand: alles is het weefsel van het oefenkussen, alleen dikker (A147).
- Tegentractie met het pincet zit er niet in (ronde 7b). De ring, het knopen en de waterproef volgen later.
- Een geraakte structuur geeft geen weerstand en verandert de steek niet; het gevolg staat alleen in het logboek en de
  debrief, nog niet in de IC.
- De "kleine hoek van ongeveer 10°" posterieur is geen regel; de kaart zegt niet ten opzichte waarvan (V88). Of de punt
  per hap met de rij mee of ertegenin gaat, telt niet (V90).
- De bediening op de desktop (toetsen voor draaien en kantelen) is een hulpmiddel; VR is nog niet op een headset
  getest. Headless haalt het OK-scherm ongeveer 6 beelden per seconde met softwarerendering.

## Bronnen

Zelf opgezocht en gecontroleerd; de getallen in `packages/parameters/data/mv.json` blijven placeholders
(`docs/richtlijnen.md`, sectie OK-simulator: mitralisannulus):
- Del Forno B, Castiglioni A, Sala A, Geretto A, Giacomini A, Denti P, De Bonis M, Alfieri O. Mitral valve
  annuloplasty. *Multimed Man Cardiothorac Surg* 2017. doi:10.1510/mmcts.2017.016 (alleen via de procedurekaart; niets
  overgenomen)
- Takahashi Y, Morisaki A, Sakon Y, et al. Three-dimensional computed tomography analysis of the mitral annulus for
  mitral annuloplasty in 100 cases of robotic mitral valve repair. *Front Cardiovasc Med* 2024.
  doi:10.3389/fcvm.2024.1369801
- Fábián B, Osadczuk A, Bárány L, Baksa G, Rácz G, Ruttkay T. Real 3D Visualization of the Circumflex Artery
  Surrounding the Mitral Annulus. *Thorac Cardiovasc Surg* 2020 (online). doi:10.1055/s-0040-1715181
- Tops LF, Van de Veire NR, Schuijf JD, et al. Noninvasive evaluation of coronary sinus anatomy and its relation to the
  mitral valve annulus: implications for percutaneous mitral annuloplasty. *Circulation* 2007;115(11):1426–1432.
  PMID 17353434
- Choure AJ, Garcia MJ, Hesse B, et al. In vivo analysis of the anatomical relationship of coronary sinus to mitral
  annulus and left circumflex coronary artery using cardiac multidetector computed tomography. *J Am Coll Cardiol*
  2006;48(10):1938–1945. doi:10.1016/j.jacc.2006.07.043
- D'Alonzo M, Cuko B, Ternacle J, et al. Iatrogenic aortic valve injury following mitral valve surgery: A systematic
  review. *J Cardiovasc Thorac Res* 2025;17(3):153–158. doi:10.34172/jcvtr.025.33350
