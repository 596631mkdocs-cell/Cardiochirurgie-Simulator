# Verslag ronde 7: één steek die fysisch klopt (release R2.7)

Doel: de OK-basis. Eén steek op een oefenkussen waarin naald en weefsel zich gedragen zoals ze fysiek doen: een
scherpe punt die eerst indeukt en dan prikt, een naald die zijn boog moet volgen, terugtrekken, zijwaarts trekken en
draadspanning, met zichtbare weerstand. De vier reviewproeven moeten fysisch kloppen, niet alleen in de taaklogica.
De vergelijking met een echt oefenkussen is voorbereid als meetprotocol voor de expertreview.

## Eerst zelf gekeken

- De insteek was ogenblikkelijk: zodra de punt onder het oppervlak kwam, zat hij erin. Geen indrukken, geen prikgrens,
  geen invloed van de hoek: een punt die plat over het oppervlak kwam, prikte even goed als een loodrechte.
- De punt had geen vorm en het weefsel vervormde niet: de naald ging er zichtbaar doorheen.
- De belasting was een rekgetal uit de afstand tot de naaldcirkel, zonder kracht en nergens in newton. Er was geen
  tweede piek bij het uitsteken.
- Terugdraaien langs de boog telde als weefselschade, terwijl het gat er al is en de naald zijn eigen spoor volgt.
- De draad hing los aan de naald en liep niet door het steekkanaal; de spatie zette de naald direct bij de volgende
  markering. Draadspanning en de richting van doortrekken bestonden niet.
- Zichtbare weerstand was alleen verbleken.
- Er was niets om het model naast een fysiek oefenkussen te leggen.
- De reviewproef (drie keer 0,18 mm zakken) gaf sinds ronde 1 wel nul steken, maar maakte nog steeds drie gaten.
- Het wiel draaide 12° per klik: de punt sprong bijna een millimeter.

## Wat er veranderde

**Scherpe punt, indrukken vóór prikken (H1).** De punt deukt het kussen in; de kracht loopt op met de indrukking
(k1·δ + k2·δ²) tot de prikkracht bij die hoek, F_prik / sin(hoek). Daarna valt de kracht terug naar snijden aan de punt
plus wrijving langs de naald. Een schuinere punt vraagt meer kracht en dieper indrukken; vlakker dan de griphoek
grijpt de punt niet en glijdt hij weg. De opbouw volgt Okamura et al. 2004 en Jackson & Çavuşoğlu 2012; de getallen
zijn placeholders (A128–A130). De reviewproef prikt nu niet eens: 0,18 mm indrukken is 0,16 N, ver onder de 0,6 N van
een loodrechte prik. Geen gat, geen steek.

**De boog volgen (H2).** Draaien om het naaldcentrum houdt de gaten op de naaldcirkel: geen zijwaartse belasting.
Schuiven of zijwaarts trekken in het weefsel geeft een kracht die meegroeit met de afwijking (1,5 N per mm); boven de
scheurgrens (3,5 N) scheurt het gat langs het oppervlak naar waar de naald nu doorgaat. Een gescheurd gat is een
spleet: heen en weer binnen de spleet scheurt niet opnieuw. Aan de overkant tilt de punt het oppervlak eerst op en
komt dan door: de tweede piek. Een punt die dieper gaat dan het kussen dik is, telt als fout "door het kussen" (in een
vaatwand: door de achterwand).

**Terugtrekken (H3).** Terugdraaien door het insteekgat kost geen prikkracht en geeft geen zijwaartse belasting,
alleen wrijving. Het gat blijft; het telt als gat zonder steek. Opnieuw insteken in een bestaand gat vraagt geen prik.

**Draad en draadspanning (H4).** Na de uitsteek draai je de naald langs de boog eruit; de draad loopt dan door het
steekkanaal. Doortrekken kost een sleepkracht die met de snelheid oploopt. Om de rand van het uitsteekgat geldt de
kaapstaanformule, zodat de wondrand belast wordt naarmate je schuiner trekt. Langs het kanaal is dat bijna nul. Boven
de doorsnijgrens snijdt de draad door: naar de wond toe is de steek verloren, van de wond af scheurt het uitsteekgat
uit. Spatie blijft de snelkoppeling voor ideaal doortrekken. Een hap aan één kant of te oppervlakkig is fysiek een
echte hap, maar geen steek; de simulator haalt de draad weg en geeft een nieuwe naald.

**Zichtbare weerstand (H5).** Het kussen deukt in onder de punt, bolt op aan de overkant, wordt met de naald
meegesleept, deukt in onder de schacht en wordt door de draad bij het uitsteekgat getrokken. Het verbleekt waar het
belast wordt, en gaten, spleten en doorgesneden randen blijven zichtbaar. De draad loopt door het kanaal. De punt is
taps. Een loep (×2,5) brengt de camera bij de steek, want de vervormingen zijn fysiek klein (een halve millimeter
indrukken). Het paneel toont de fase, de hoek van de punt, de prikgrens bij die hoek, de belasting van het weefsel en de
weerstand aan de naald in N, met een balk tot de scheur- of doorsnijgrens en de vermelding dat het modelwaarden zijn.

**De vier reviewproeven fysisch (H6).**
- Beide wondranden: een steek vraagt twee prikken aan weerszijden, de insteek met indrukken en de uitsteek met
  optillen. Een hap aan één kant maakt twee echte gaten, maar telt niet.
- Zelfde gat: diep genoeg prikken en langs het eigen spoor terug, op drie plaatsen, geeft drie gaten, nul steken, geen
  scheur en drie fouten. De oorspronkelijke proef van 0,18 mm prikt niet.
- Strijken met de schacht: het naaldlijf deukt het oppervlak in, met de kracht van het kussen, zonder gat; één fout per
  keer.
- Zijwaarts trekken: de kracht groeit met de afwijking en boven de scheurgrens scheurt het gat.

**Vergelijken met een oefenkussen (H7).** `docs/kalibratie/R7-oefenkussen.md` beschrijft hoe een expert dezelfde naald
op een kussen op een keukenweegschaal meet: prikkracht en indrukking per hoek, de kracht bij het uitsteken, de
schuifafstand tot inscheuren, de sleepkracht van de draad en het effect van doortrekken per hoek en snelheid. Het
model voorspelt dezelfde grootheden uit dezelfde code (`padPredictions`), in het protocol en in de app
("Vergelijken met een oefenkussen"). Een test bewaakt dat de tabel in het protocol bij het register hoort.

**Bediening.** De naald beweegt alleen als je sleept (muisknop ingedrukt); eerder volgde hij de muis altijd, zodat een
zwervende muis de naald zijwaarts door het weefsel kon duwen. Het wiel draait 6° per klik en de naald volgt
vloeiend. De zijkolom van het OK-scherm schuift nu, in plaats van panelen over elkaar te leggen.

## Eigen controle

Met `scripts/dev/ok_r7_probe.ts` heb ik de steek gespeeld zoals een cursist de naald zou kunnen houden en bewegen, met
de registerwaarden.

Draaien om een vast centrum, op hoogte cy boven het oppervlak (naald met straal 4 mm):

| cy (mm) | Hoek bij de eerste aanraking | Geprikt | Indrukking | Prikkracht | Diepte | Zijwaartse belasting |
| --- | --- | --- | --- | --- | --- | --- |
| −1 | 104° | ja | 0,56 mm | 0,60 N | 5,0 mm: door het kussen | 0 |
| 0 | 90° | ja | 0,56 mm | 0,61 N | 4,0 mm | 0 |
| 1 | 76° | ja | 0,60 mm | 0,66 N | 3,0 mm | 0 |
| 2 | 60° | ja | 0,71 mm | 0,82 N | 2,0 mm | 0 |
| 2,5 | 51° | ja | 0,92 mm | 1,16 N | 1,5 mm: te oppervlakkig | 0 |
| 3 | 41° | nee, glijdt weg | – | – | – | 0 |

Verder:
- Met de desktopgreep (naald op 200° recht omlaag tot hij prikt, dan draaien) prikt de punt na 0,58 mm indrukken; de
  hap blijft ver onder de scheurgrens (0,49 N).
- Een trillende hand: ±0,5 mm zijwaarts geeft 1,5 N (verbleken), ±1 mm 3,0 N, ±2 mm één scheur.
- Schuiven in plaats van draaien (het centrum tijdens de hap naar de overkant): 2 mm geeft 2,2 N; vanaf ongeveer 4 mm
  scheurt het.
- Doortrekken: langs het kanaal 0,03 N bij elke snelheid. Plat over de wond 1,1 N bij 20 mm/s en 2,8 N bij
  100 mm/s; bij 300 mm/s snijdt de draad door en is de steek verloren. Snel van de wond af trekken scheurt het
  uitsteekgat 1 mm uit; de steek blijft.

Gevonden en opgelost:
- Een draaiing met het centrum onder het oppervlak gaf 0,73 N zijwaartse belasting, terwijl een zuivere draaiing geen
  belasting mag geven. Oorzaak: het contactpunt lag op de rechte lijn tussen twee beelden, niet op de naaldboog. Een
  lage beeldsnelheid of een grote stap van het wiel had hetzelfde gedaan. Contactpunten en gaten liggen nu waar de
  eigen boog van de naald het oppervlak snijdt.
- Een trillende hand van ±2 mm gaf negen scheuren, omdat elk gat na het scheuren weer als rond gat werd behandeld.
  Een gescheurd gat is nu een spleet: nu één scheur.
- Een punt kon 5 mm diep door een kussen van 4 mm zonder gevolg. Dat is nu een fout ("door het kussen").
- De gemelde prikkracht kwam een beeld te laat (0,79 N in plaats van 0,65 N bij 8 beelden per seconde). Het kussen
  geeft mee zodra de drempel bereikt is; die waarde wordt nu gemeld.
- Waar het oppervlak indeukte, verscheen de bovenkant van de zijkant van het kussen als donkere schijf. Die is nu open.
- De panelen in de zijkolom schoven over elkaar, zodat de knoppen onder het tweede paneel verdwenen.

## Wat nog niet klopt

- Alle krachten zijn placeholders; de vergelijking met een fysiek kussen is nog niet gedaan (V77–V79). De
  hoekafhankelijkheid F / sin(hoek) is een aanname.
- De naald wordt op positie gestuurd, niet op kracht. De onderlaag remt hem niet af, en zonder haptiek voel je niets:
  je ziet de belasting.
- Draadspanning loopt via de snelheid; met muis of controller is geen kracht te meten. Langzaam zagen onder de
  doorsnijgrens zit niet in het model (V82).
- De zijwaartse belasting telt alleen de gaten aan het oppervlak, niet het weggeveegde weefsel over de hele naald.
- Het pincet doet nog niets (geen tegentractie), en de knoop legt de simulatie zelf, zonder knoopspanning.
- Eén naald en één kussen; weefsels als vaatwand, annulus of myocard volgen bij de eerste techniek (ronde 8).
- De OK is niet getest op een echte GPU of een VR-headset. Headless haalt het scherm ongeveer 8 beelden per seconde met
  softwarerendering; de fysica is daar nu wel onafhankelijk van.

## Bronnen

Zelf opgezocht en gecontroleerd, alleen gebruikt voor de opbouw van het model en de orde van grootte
(`docs/richtlijnen.md`, sectie OK-simulator):
- Okamura AM, Simone C, O'Leary MD. Force modeling for needle insertion into soft tissue. *IEEE Trans Biomed Eng*
  2004;51(10):1707–1716. doi:10.1109/TBME.2004.831542
- Jackson RC, Çavuşoğlu MC. Modeling of needle-tissue interaction forces during surgical suturing. *IEEE ICRA*
  2012:4675–4680. doi:10.1109/ICRA.2012.6224756
- Frick TB, et al. Resistance forces acting on suture needles. *J Biomech* 2001;34(10):1335–1340.
  doi:10.1016/S0021-9290(01)00099-9
- Potter CT, Maloney ME, Riopelle AM, Fudem GM, Schanbacher CF. Impact of Needle Design and Suture Gauge on Tissue
  Tearing During Skin Suturing: A Comparative Analysis. *Dermatol Surg* 2025;51(2):148.
  doi:10.1097/DSS.0000000000004389
