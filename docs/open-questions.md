# Open vragen voor klinische experts

Bij deze vragen kan de bouwer niet verder zonder klinisch oordeel. Antwoorden kunnen in de reviewmodus (scorekaart,
markeringen, parameterfeedback) of in het parameterregister worden gegeven en in een volgende run worden verwerkt
(vervolgprompt §19). Nummering is vast.

## Modelstructuur en waarden

- **V1** Kloppen de startwaarden per profiel in het register (§8.3) en de afgeleide interne grootheden? De
  gevoeligheidsanalyse (`docs/sensitivity.md`) laat zien welke het zwaarst wegen: uitgangs-CI en -MAP, bloedvolume per
  kg, het stressed deel van het bloedvolume, de CVD in rust en de veneuze tak van de baroreflex.
- **V2** Met de huidige placeholders komt de SvO2 bij zuigelingen en neonaten op ca. 80–87 % uit, boven het
  registerbereik van 65–75 %. Ligt het aan VO2 per kg, Hb, CI of het bereik zelf?
- **V3** Is de sterkte van de baroreflex (versterking, maximale toename van HR en SVR, veneuze tonus) per leeftijd
  realistisch? Hoe sterk moet sedatie de reflex dempen?
- **V4** Moet noradrenaline in dit model ook venoconstrictie geven (onbelast volume omlaag), en hoeveel?
- **V5** Zijn de Emax-, EC50- en tijdconstanten van de vasoactiva, sedativa en iNO plausibel? Welke middelen en
  doseringsbereiken horen in R1, en wat zijn de waarschuwingsgrenzen voor een te hoge dosis?
- **V6** Is de verdeling van een vochtbolus (deel dat naar het interstitium gaat en de tijdconstante) per producttype
  acceptabel?
- **V7** Dode ruimte en CO2: de alveolaire dode ruimte stijgt in het model bij een lage output. Klopt de grootte?
- **V8** Spontane ademhaling: is de ademprikkel op CO2 en hypoxie en de ademdepressie door opioïden plausibel? In V6
  ziet een opioïd er vooral uit als hypercapnie zonder duidelijke desaturatie (sedatie verlaagt ook de VO2). Klopt dat
  beeld, of moet de desaturatie sterker zijn?
- **V9** Pulmonale hypertensieve crisis (K1): is een PVR ×3 met extra V/Q-mismatch een bruikbare benadering tot L5?
  Hoe groot moet de pulmonale polsdruk bij een crisis zijn (in het model wordt die klein bij een lage output)?
- **V10** Urine tot L4: is een MAP-afhankelijke urineproductie met vertraging acceptabel voor de basisscenario's?

## Monitor, alarmen en lab

- **V11** Welke alarmgrenzen per leeftijdsgroep zijn leidend (lokaal protocol of richtlijn), en welke vertraging
  voordat een alarm afgaat? Welke alarmen horen bij welke prioriteit?
- **V12** Welke monitor- en beademingsconventies zijn de clinici gewend (kleuren, volgorde van de rijen,
  veegsnelheid, druk- of volumegestuurde beademing), zodat het scherm herkenbaar is zonder een merk te kopiëren?
- **V13** Kloppen de labvertragingen (bloedgas, veneus bloedgas, CO-meting, echo, thoraxfoto) en de meetruis?
- **V14** Kloppen de referentiewaarden in de labtabel (pH, pCO2, pO2, bicarbonaat, base excess, lactaat, Hb, SaO2,
  ScvO2, CI) en de drempels waarmee echo-, thorax- en onderzoeksbevindingen uit de modeltoestand worden afgeleid?
- **V15** De effectieve FiO2 per zuurstofsysteem (neusbril per L/min, masker, high-flow, CPAP) is een vaste schatting.
  Welke waarden willen jullie?

## Scenario's en scoring

- **V16** Zijn per scenario de verwachte en schadelijke handelingen, hun tijdvensters en gewichten juist? Zijn er
  meerdere acceptabele aanpakken die nu niet herkend worden?
- **V17** Zijn de eindcondities (doelwaarden, duur, drempels voor "verslechterd") per scenario redelijk?
- **V18** Welke weging van handelingen, veiligheid en beloop is verdedigbaar zolang er geen expertbenchmark is?
- **V19** Welke patiëntgroep en ingreep zijn de beste eerste keuze voor de kinderlijn (§15)?
- **V20** Welk achtergrondmateriaal (titel, auteurs, link) mag per scenario in het paneel "Achtergrond" (§18)? De
  bouwer heeft daar bewust niets ingevuld.

## Organisatie

- **V21** Mag scoring van artsen in opleiding later centraal worden opgeslagen, en zo ja onder welke voorwaarden
  (privacyfunctionaris, WMO-toets, §11)?
- **V22** Wie bezit welke IP en wat is de rol van het technology transfer office (§15)?

## Run 2: vragen aan de experts

- **V23** Klopt het beloop zonder behandeling per scenario (tijd tot stilstand en overlijden)? Met name: is een
  tamponade die na ongeveer 25 minuten tot een stilstand leidt realistisch, en hoe snel moet een onbehandelde
  postoperatieve AF met een frequentie rond 175/min verslechteren (V5 overlijdt nu niet binnen 45 minuten)?
- **V24** Zijn de drempels voor ischemie (coronaire perfusiedruk onder 60 % van de uitgangswaarde) en de kansen op
  een plotse stilstand en op VT naar VF verdedigbaar, of moeten ze per leeftijd verschillen?
- **V25** Welke verwachte handelingen horen bij welk niveau? De huidige indeling (co-assistent: herkennen, SBAR,
  eerste maatregelen; specialist: heroperatie en mechanische ondersteuning) is een voorstel.
- **V26** JET (K7): welke behandelvolgorde en welke streeftemperatuur hanteert het eigen centrum? Er is geen Europese
  richtlijn gebruikt.
- **V27** Drains strippen staat als verwachte handeling bij V2 voor co-assistenten en AIOS. Is dat lokaal beleid, of
  moet het eruit?
- **V28** MDO-casussen: kloppen de paneloverwegingen en de neiging van het panel? Welke casussen uit de eigen praktijk
  (geanonimiseerd en fictief gemaakt) zouden beter passen?
- **V29** OK-simulator: welke naaldmaten, weefseldikte en scheurdrempel passen bij de eerste oefentaak? Wie kan de
  headsettest (WebXR via HTTPS op een Meta Quest) uitvoeren?

## Ronde 1: vragen aan de experts

- **V30** Welke stappen zijn per scenario echt kritiek (een gemiste stap is onveilig)? Voorstel: K1 FiO2 omhoog; K6
  pacen; K7 adrenaline verlagen; V1 vullen; V2 chirurg inschakelen en heroperatie; V3 vasopressor; V4 inotropie; V5
  cardioversie; V6 zuurstof; V7 erytrocyten en de chirurg informeren; V8 reanimatiesein en eerste schok; voor
  co-assistenten overal de SBAR.
- **V31** Zijn de ankers goed gekozen? Bijvoorbeeld: begint het venster in V2 bij de melding over stille drains met
  stolsels, of al bij de overdracht?
- **V32** Kloppen de antwoorden van collega's per situatie, en wanneer zou een collega uit zichzelf komen?
- **V33** High flow: is 0,05 cmH2O per L/min bruikbaar voor volwassenen na hartchirurgie, en welke waarde past bij
  kinderen? Hoe groot is de uitspoeling van dode ruimte?
- **V34** OK: welke minimale hapgrootte, diepte en gatafstand horen bij de eerste oefentaak, en wanneer is
  schachtcontact een fout?
- **V35** Mag de klok stilstaan tijdens het typen van een SBAR, of liever een vaste tijd per gesprek in een
  gestandaardiseerde oefenconditie op 1×?

## Ronde 2: vragen aan de experts

- **V36** Kloppen de drempels voor het lichamelijk onderzoek (A64–A68), en welke onderdelen missen voor de cardio-IC
  (bijvoorbeeld abdomen, oedeem, pacemakerdrempels aan bed)?
- **V37** Welke woorden verklappen per casus te veel (de lijst met blinde termen), en mag een collega na een
  telefoontje de diagnose noemen of moet die eerst terugvragen?
- **V38** Moet de monitor ritmes labelen ("VF/VT") of hoort het herkennen van het ritme bij de oefening?
- **V39** Klopt de overdracht per casus zoals een verpleegkundige die zou geven?
- **V40** Welke procedures en besluiten zijn in welke casus onnodig of schadelijk (nu kan alles overal, zonder
  oordeel)?

## Ronde 3: vragen aan de experts

- **V41** Klopt de interpretatiesleutel per uitslagtype en toestand: welke lezingen zijn juist, welke verdedigbaar
  (A75–A77)? Dit is het belangrijkste wat vooraf vastgelegd moet worden.
- **V42** Is de grenszone redelijk (1 SD meetfout bij labwaarden, 5 % bij afgeleide metingen), of liever vaste
  klinische grenzen per waarde en leeftijdsgroep?
- **V43** Welke keuzes ontbreken (bijvoorbeeld atriumflutter, tweedegraads AV-blok, klepafwijkingen, een
  low-outputbeeld met normale echo), en zijn de labels de woorden die een IC-arts gebruikt?
- **V44** Moet interpreteren speltijd kosten, en moet een vergeten interpretatie meetellen in de score?
- **V45** Zijn de schematische beelden (ritmestrook, thoraxfoto) bruikbaar om te oefenen, of is een bibliotheek met
  echte geanonimiseerde beelden nodig (met licentie, §18)?
- **V46** De strook en de foto zijn voor schermlezers niet te beoordelen; een beschrijving zou het antwoord geven.
  Welke andere oefenvorm past dan?
- **V47** Moet de herkenning in K6 ook tellen als iemand eerst pacet en daarna het onderliggende ritme beoordeelt
  (pacemaker kort lager), en hoe lang mag dat?

## Ronde 4: vragen aan de experts

- **V48** Kloppen de bereidingstijden per soort opdracht (`order.*`) voor het eigen centrum, ook 's nachts? En wat
  ligt er lokaal klaar aan bed (nu in elke casus adrenaline, calciumchloride en een zak kristalloïd)?
- **V49** Welk formularium en welke doseerbereiken per leeftijd horen erbij? Welke van de niet-gemodelleerde middelen
  zijn het eerst nodig in het model (bijvoorbeeld levosimendan, adenosine, esmolol)?
- **V50** Hoe lang na de start van een behandeling hoort een herbeoordeling (nu 10 minuten), en welke handelingen
  tellen daarvoor?
- **V51** Amiodaron intraveneus in sinusritme: welk direct effect op de sinusfrequentie en de AV-geleiding moet het
  model geven? Nu geen; de frequentie stijgt licht via de baroreflex door de vaatverwijding.
- **V52** Adrenaline als bolus bij een zuigeling: hoe sterk mag de baroreflex de directe versnelling in de eerste
  minuut tegengaan? Nu daalt de frequentie 4/min bij een MAP-stijging van 12 mmHg (K6 met DDD 100); bij de volwassene
  stijgt ze wel.
- **V53** DDD: welke bovengrens per leeftijd (nu 200, 190, 170 en 130/min voor neonaat, zuigeling, kind en
  volwassene), en is gedrag bij de bovengrens (Wenckebach, 2:1) nodig om te oefenen?
- **V54** Vanaf welk volume per bolus is het beloop niet meer betrouwbaar te berekenen (nu 40 mL/kg)? Moet de
  inloopsnelheid meetellen?
- **V55** Moet de werkwijze (herkennen, opdragen, uitvoeren, herbeoordelen) meetellen in de score, en hoe zwaar?

## Ronde 5: vragen aan de experts

- **V56** Wat zegt een collega in welke situatie, en wanneer komt die uit zichzelf? Kloppen de bezwaren per schadelijke
  handeling en de nieuwe antwoorden van de chirurg (K6, K7, V5, V6) en de kindercardioloog (K1)?
- **V57** Welke kernwaarden moet een SBAR per soort patiënt bevatten voordat een collega advies geeft? Is een
  wedervraag zonder advies realistisch, of geeft een collega dan toch een voorlopig advies?
- **V58** Hoeveel mag een genoemde waarde afwijken van de monitor voordat die verkeerd is (`team.report_tol_*`)?
- **V59** Kloppen de aankomsttijden per rol, ook 's nachts (`team.delay_*`, nu 2 tot 10 minuten)? Hoe lang duurt een
  tweede verpleegkundige, een bolus uit de reanimatiebox en het aansluiten van bloed? Mag ECMO al worden voorbereid
  voordat de perfusionist er is?
- **V60** Mag een collega een werkdiagnose noemen als je de waarden goed doorgeeft (vervolg op V37)? Nu doet de
  supervisor dat soms voorwaardelijk ("past het bij …"); de nieuwe antwoorden doen het niet.
- **V61** Wie mag een re-exploratie of een resternotomie doen? Nu wacht de OK op de chirurg, maar resternoteren kan de
  cursist zelf.
- **V62** Hoe weegt een collega een voorstel? Bij welke hoeveelheden is vullen, koelen of pacen bedoeld
  (`team.proposal_*`)? Bij welke schadelijke regels is de richting zelf al reden voor bezwaar (nu vullen in V4 en V6)?
  Moet bijvoorbeeld koelen bij een nabloeding (V7) bezwaar krijgen?
- **V63** Moeten perfusionist en fysiotherapeut ook over andere voorstellen iets zeggen, bijvoorbeeld de
  fysiotherapeut over sedatie bij het mobiliseren?

## Ronde 5b: vragen aan de experts

- **V64** Welke beslismomenten horen in een MDO thuis, en welke casussen gelden daarom als complex? Moet complex ook
  andere dingen betekenen, zoals meer problemen tegelijk of meer tijdsdruk?
- **V65** V4: wanneer is een IABP te verdedigen, en wanneer VA-ECMO (nu: met inotropie een CI onder 1,8, en onder 1,5
  met een ScvO2 onder 45 %)? Hoort er een stap "inotropie ophogen of combineren" tussen?
- **V66** V7: welke drempels voor re-exploratie bij bloedverlies (nu 400 mL/u, of 200 mL/u na correctie van de
  stolling)? Moet de duur meetellen (bijvoorbeeld een uur boven de drempel)?
- **V67** K6: is "tijdelijk pacen en 7 tot 10 dagen afwachten" het juiste plan voor het eigen centrum, en wanneer zou
  een eerdere definitieve pacemaker te verdedigen zijn?
- **V68** De algemene regels: kloppen de drempels voor re-exploratie (pericarddruk 6 mmHg, drainproductie 10 mL/kg/u)
  en voor reïntubatie (saturatie onder 85 % met high flow of CPAP vanaf FiO2 0,6, of onder 70 %)? Hoort VA-ECMO een
  algemene regel te krijgen, bijvoorbeeld in K7?
- **V69** Moet het team een besluit tegen je voorstel in zelf uitvoeren, zoals nu, of alleen adviseren? En hoort de
  onderbouwing mee te tellen in het oordeel of in de score?


## Ronde 6: vragen aan de experts

- **V70** De vragenlijst verwacht beloop (tamponade V2, nabloeding V7): graag ingevuld door meer clinici, elk in een
  eigen kopie. Klopt de verdeling over kalibratie en toets, en het criterium "5 van de 7 toetsvragen tussen laag en
  hoog"?
- **V71** Welke eigenschappen verschillen echt tussen patiënten na hartchirurgie, en hoeveel? Nu per casus de
  baroreflex, gevoeligheid voor middelen, vullingsreserve, lekkage, het pericard, de stolling en het ritme
  (`variability.sample`). Missen er belangrijke, zoals de nierfunctie of de diastolische functie?
- **V72** Hoeveel mag het beloop van dezelfde casus verschillen (nu een ernstfactor 0,8–1,2 of 0,85–1,15)? In K1 ligt
  de onbehandelde stilstand tussen ongeveer 3 en 9 minuten: past dat bij een pulmonale hypertensieve crisis?
- **V73** Horen kansgebeurtenissen (een schok of cardioversie die niet aanslaat) bij de patiëntvariatie? Nu heeft elk
  patiëntnummer zijn eigen kansen; de standaardpatiënt houdt de vaste uitkomst van de voorbeeldruns.
- **V74** K7: wanneer is een JET onder controle: een frequentie tot 190/min, AV-synchronie (atriaal pacen boven de
  JET), of beide?
- **V75** Volume van een eenheid erytrocyten en trombocyten in de eigen bloedbank (nu 275 en 300 mL).
- **V76** V7: de patiënt warmt in het model niet vanzelf op (de temperatuur blijft 35,6 °C tot je koelt of opwarmt),
  terwijl de casus zegt dat hij opwarmt. Moet er passief opwarmen in, en hoe snel?

## Ronde 7: vragen aan de experts

- **V77** Welke naald hoort bij de eerste techniek (straal, boog, draaddikte, type punt)? Nu 3/8 cirkel met een straal
  van 4 mm.
- **V78** De eigenschappen van het kussen: stijfheid, prikkracht, wrijving, scheur- en doorsnijgrens. Wie voert het
  protocol `docs/kalibratie/R7-oefenkussen.md` uit, en met welk kussen en welke naald?
- **V79** Klopt het dat een schuine insteek zwaarder gaat (nu F / sin hoek), en bij welke hoek glijdt een scherpe naald
  op jullie kussen weg? Moet tegentractie met het pincet (nu alleen beeld) het wegglijden kunnen voorkomen?
- **V80** Welke fouten maakt een beginner bij één steek, en welke moet de simulator dus kunnen laten zien? Nu:
  wegglijden met een vlakke punt, schuiven in plaats van draaien (scheuren), terugtrekken, een hap aan één kant, te
  oppervlakkig, door het kussen, strijken met de schacht, en schuin of snel doortrekken (doorsnijden). Ontbreken er,
  zoals de naald verkeerd in de naaldvoerder of de naald verbuigen?
- **V81** Terugtrekken door het insteekgat: fout of geaccepteerde correctie? Nu telt het als fout (een gat zonder
  steek), zonder extra weefselschade.
- **V82** Doortrekken: hoe zwaar weegt de richting tegenover de snelheid? Snijdt een draad bij langdurig schuin
  doortrekken ook onder de doorscheurkracht door (zagen)?
- **V83** Een hap aan één kant of te oppervlakkig: moet de simulator de draad weghalen (nu), of moet de cursist de
  naald zelf terug- of uitdraaien en een nieuwe steek zetten?
- **V84** Is een loep van ×2,5 de juiste standaard voor een oefenkussen, en moet de camera de naald volgen?


## Ronde 8: vragen aan de experts

- **V85** Kindermaten: intercommissurale en septolaterale afstand, de afstand van de trigona tot de commissuren en de
  afstand tot circumflexa, sinus coronarius, geleidingsweefsel en aortaklep, per leeftijd of gewicht. Blijven de
  verhoudingen bij kinderen gelijk, of verschuift de anatomie (bijvoorbeeld bij een AVSD of na eerdere ingrepen)?
- **V86** Toegang en oriëntatie: is het beeld van de simulator (anterieur boven, anterolaterale commissuur links) jouw
  beeld, en is "tegen de klok in" daarin juist?
- **V87** Naald en draad voor deze oefening: straal, boog, draaddikte, met of zonder pledget. Nu een halve cirkel met
  een straal van 6 mm.
- **V88** "Een kleine hoek van ongeveer 10°" posterieur: ten opzichte van wat (het annulusvlak, de atriumwand, het
  blad)? En is "naaldpunt naar de ventrikelholte" de hele boog gekanteld, of alleen de insteek?
- **V89** Aantal steken en steekafstand: posterieur nu zes. Hoeveel bij een volwassene en bij een kind, en welke
  afstand ertussen?
- **V90** Richting per hap: gaat de punt bij de trigona en posterieur met de rij mee of ertegenin? De simulator laat
  beide toe en beoordeelt alleen de volgorde van de steken.
- **V91** Moet de uitlezing van plek, afstand tot de aanhechting en kanteling in beeld blijven (nu een hulp op de
  desktop), of hoort de cursist dat op het oog te doen?
- **V92** De band rond de commissuren: geldt 1 mm binnen 5 mm van een commissuur, of alleen bij de eerste en laatste
  posterieure steek? Is ± 1 mm de juiste tolerantie, en is 1 mm marge tot een risicostructuur een zinvolle grens voor
  "krap"?
- **V93** Hoe belangrijk is tegentractie met het pincet aan het blad (de kaart noemt het bij elke steek) voor deze
  oefening? Dat komt in ronde 7b.


## Ronde 8b: vragen aan de experts

- **V94** Welke veranderingen wil een cursist of opleider bij één steek naast elkaar zien? Zijn 1 mm en 10° zinvolle
  stappen, of liever een halve millimeter en 5°? Mist er een (bijvoorbeeld een kortere of langere hap)?
- **V95** Moet opnieuw vanaf een steek ook tijdens een poging kunnen (zonder eerst af te ronden), en moeten oudere
  pogingen bewaard blijven (nu alleen de direct vorige)?
- **V96** De volgende stap naar het predictiemodel: dezelfde rij steken bij een andere anatomie, bijvoorbeeld de
  circumflexa dichterbij of een kleinere annulus bij een kind. Welke anatomische verschillen tussen patiënten zijn voor
  jou het belangrijkst om zo te testen?

## Ronde 9 (naald en naaldvoerder)

- **V97** Welke naald en draad gebruik je per techniek: op het oefenkussen, in de mitralisannulus (met of zonder
  pledgets), en later bij een VSD-patch, de coronairen of de arteriële switch, en de tabaksbuidel bij canulatie? Graag
  de cirkelvorm, de lengte, de punt (rond, rond met snijpunt), het materiaal en de USP-maat.
- **V98** Hoe ver mogen de kaken van de naaldvoerder het weefsel raken als de punt uitkomt? Welk deel van de punt mag je
  niet pakken, en is de naald aan het eind van de steek bij de punt opvangen gewoon?
- **V99** Is "midden van de naald, loodrecht" ook bij kleine naalden je standaard? Met een kleine naald en een diepe hap
  komen de kaken dan bijna altijd op het weefsel vóór de punt eruit is. Wanneer laad je schuin, en staat je onderarm bij
  het draaien op het middelpunt van de naald gericht (de aanname voor de desktopbediening)?
- **V100** Van welke kant en onder welke hoek komt de naaldvoerder in het geopende linker atrium (volgens de
  procedurekaart bij de laatste posterieure steken bijna recht van boven), en hoe laad je de naald dan?
- **V101** Is er een VR-bril beschikbaar (bijvoorbeeld een Quest) om in ronde 10 met twee handen te testen?

## Ronde 6b-A (IC-spoor): vragen aan de experts

- **V300** Met welke frequentie beademt het team met de ballon tijdens een reanimatie zonder beveiligde luchtweg, bij een
  volwassene en bij een kind? Het model gebruikt nu 10 per minuut voor elke leeftijd (A401).
- **V301** Vanaf welke hartfrequentie gaat een kind na een ischemische stilstand eerder in asystolie dan in PEA? Het
  model gebruikt nu 60 per minuut (A402).
- **V302** Hoeveel daalt de CVD als de VA-ECMO aan staat, en welke perfusie-index toont de monitor zonder pols bij
  reanimatie of ECMO (A400)?
- **V306** Bij welke flow beschouw je een VA-ECMO als gestopt, en hoe lang duurt een herstart van een circuit dat nog
  aangesloten is (A414)? Nu wacht elke herstart de volledige opzettijd.
- **V307** Hoe groot is de piekinspiratoire flow van een neonaat, en verdunt een high-flowflow onder die piekvraag de
  zuurstof zoals het model aanneemt (A415)?
- **V303** Hoeveel verlaagt amiodaron intraveneus (5 mg/kg) de sinusfrequentie bij een kind na hartchirurgie, en hoe
  snel? Het model geeft nu ongeveer 9 % na 15 minuten (A410).
- **V304** Welke bovengrens en welke totale atriale refractaire periode stel je bij DDD na hartchirurgie per leeftijd
  in (A411)?
- **V305** Hoe snel warmt een volwassene na een lange pomptijd passief op op de IC, en tot welke temperatuur? Het model
  gebruikt nu 0,5 °C per uur tot 36,8 °C (A412).
- **V308** Voor de kinderintensivist: vertraagt bij een neonaat of zuigeling de hartfrequentie minder sterk bij een
  stijging van de bloeddruk dan ze versnelt bij een daling? Het model neemt nu aan dat de reflex bij een drukstijging de
  frequentie hoogstens 20 % (neonaat) of 25 % (zuigeling) kan verlagen, tegen 35 % en 40 % bij een daling. Bij een
  vaatvernauwing ligt de frequentie daardoor ongeveer 5 % hoger dan met een symmetrische reflex (A418). Gepaarde reeksen
  van frequentie en druk bij jonge patiënten, ook zonder adrenaline, zouden dit kunnen toetsen.

## Ronde 10.0 (herstel na de review van R2.9)

De review (issue #4, §6) stelt voor V97–V100 zo te vragen dat een demonstratie, meting of afspraak het antwoord
vastlegt. V97–V100 blijven staan; dit zijn de aangescherpte vragen. V101 (een VR-bril) vervalt zolang VR stilligt.

- **V200** (bij V97) Welke combinatie leg je klaar voor het kussen en voor een kleine tegenover een grotere
  mitralisannulus, met en zonder pledget? Graag gemeten: booglengte, deel van de cirkel, punt, dikte van het naaldlijf
  en van de draad, materiaal en USP-maat. Welk verschil in weefsel, toegang of hap doet je van combinatie wisselen?
- **V201** (bij V98) Laat op dezelfde plek een aanvaardbare lichte aanraking en een beschadigende aanraking van de
  kaken zien: welk deel van het instrument raakt, hoe lang, en waaraan zie je schade? De simulator laat de kaken nu
  stuiten op 0,5 mm indrukken; is dat een bruikbare grens? Markeer apart waar je een vrije naald mag opvangen en waar
  je hem daarna mag vastklemmen.
- **V202** (bij V99) Demonstreer dezelfde hap op het kussen en in beperkte werkruimte, en leg vast: laadplek, laadhoek
  en het moment van overpakken, gefilmd van twee kanten. Wanneer kies je bewust een andere lading?
- **V203** (bij V100) Laat voor een anterieure en een late posterieure steek zien van welke kant de schacht
  binnenkomt, wat het zicht of de toegang begrenst en hoe je de naald richt. Graag de stand ten opzichte van het
  annulusvlak, de kijkrichting, de hand waarmee je steekt en het type expositie.
- **V207** (review R10.0, B2 en B5) De naald is uitgestoken, maar er steekt te weinig punt uit om hem met de
  naaldvoerder te pakken. Wat doe je dan: met het pincet opvangen, terugdraaien en dieper of verder opnieuw insteken,
  of doorduwen? De simulator haalt de naald nu weg en telt de hap niet. En als je de punt terugdraait door het
  uitsteekgat en opnieuw naar voren komt: is dat dezelfde steek, of telt het als een tweede passage?
- **V208** (B5) Hoe ver trekt een naald die onder het oppervlak zijwaarts wordt verplaatst het insteekgat mee voordat
  het weefsel scheurt of de naald zich een nieuwe weg snijdt? De simulator laat het gat meegaan tot de scheurgrens
  (bij de registerwaarden ruim 2 mm). Graag een demonstratie op het oefenkussen, gefilmd van boven, met de afstand.

## Ronde 10.1 (het pincet op de desktop)

- **V204** Welk pincet gebruik je op het oefenkussen en in de mitralisannulus? Graag gemeten: breedte en dikte van de
  punt, grootste opening, lengte. De simulator rekent nu met 1,5 × 0,8 mm en 8 mm opening, zonder bron.
- **V205** Hoe houd je het pincet: van welke kant komt het, hoe steil staat het op het weefsel, en steunt je hand
  ergens? In de simulator komt het van rechts, onder 50°.
- **V206** Na het speelmoment van 10.1: werkt een actieve hand (1 en 2) voor jou, of wil je de muisknoppen per hand? Zie
  je genoeg diepte om het pincet te plaatsen?

## Ronde 11 (OK-spoor: het vervormbare kussen): vragen aan de experts

- **V240** Is 0,8 N/mm (`or.indent_k1_n_mm`) de hele stijfheid onder de naaldpunt op het oefenkussen, of komt er een
  lokaal kuiltje bij de vervorming van het kussen als geheel (A262)? Wat beslist: het protocol van ronde 7 op een
  fysiek kussen, met de indrukking erbij gemeten.
- **V241** Een naald die 7 mm zijwaarts door het weefsel wordt getrokken: telt dat voor de beoordeling als één scheur
  met een lengte, of als meerdere scheuren? Het model kan beide; het bepaalt de fouttelling in de debrief.
- **V242** Moet weefsel na loslaten zichtbaar naveren, of is direct terugstaan op deze schaal geloofwaardig (A261)?
- **V243** Wat zijn de stijfheid, de dikte en de bevestiging van het fysieke oefenkussen? E en ν zijn nu zonder meting
  gekozen (A260).
- **V244** (11.1) Mag het getekende kussen bij een grote vervorming kleiner getekend worden dan de belasting (gat tot
  ongeveer 0,9 mm minder diep), zolang paneel en debrief de volle kracht tellen en het scherm dat zegt (A271)? Zo niet,
  dan is een niet-lineair model nodig.
- **V245** (11.1) Is een afwijking van 2,2 % van de drempelwet aan de rand van het werkgebied aanvaardbaar, of moet de
  oefenzone kleiner of de referentie per plek (A268)? Buiten het werkgebied geldt de wet zelf (A273).
- **V246** (11.1) Moet een gat of een pincet naast de naaldpunt de prikkracht veranderen (het weefsel is daar al
  gespannen), of is elke last apart uitlezen voor de training goed genoeg (A266)?
- **V309** Voor de pacemakerdeskundige of kindercardioloog: wat doet een DDD-pacemaker bij totaal AV-blok als de
  boezems zo snel gaan dat elke tweede P-top in de refractaire periode valt, terwijl de helft daarvan onder de
  ingestelde ondergrens ligt? Het model pacet dan de kamer op de ondergrens en rekent met volledige boezembijdrage,
  terwijl het in het Wenckebach-gebied daarvoor de boezembijdrage al bijna kwijt is; de strook tekent de P-toppen los
  van de complexen. Wordt de boezem dan gepacet (A-spikes), is er AV-synchronie, en hoeveel boezembijdrage blijft er?
  (Hercontrole R6b-A.2, tegenlezing T1.)
- **V310** Voor de pacemakerdeskundige: hoe gaat een DDD-pacemaker om met een ingestelde ondergrens boven de
  bovengrens (bijvoorbeeld 200 tegen 190)? Weigert het apparaat die instelling, of geldt een van beide? Het model laat
  dat nu toe en kan in het Wenckebach-gebied onder de ondergrens pacen. (Hercontrole R6b-A.2, tegenlezing T3.)
- **V311** Hoe hoog is de ademfrequentie bij een spontaan ademende patiënt met een saturatie van 85 % en van 75 % door
  atelectase, per leeftijd (pasgeborene, zuigeling, kind, volwassene na hartchirurgie), en hoe klein wordt het
  teugvolume? Blijft die snelle ademhaling bestaan als je zuurstof geeft en de saturatie herstelt? Het model geeft nu bij
  72 % saturatie 41/min (volwassene), 56/min (kind) en 74/min (zuigeling), en bij 84 % 87/min (neonaat); met zuurstof
  verdwijnt het (A419, A421).
- **V312** Hoort bij zo'n hypoxemie bij een spontaan ademende patiënt ook een stijging van de hartfrequentie, en hoeveel?
  In V6 blijft de hartfrequentie nu gelijk tot vlak voor de stilstand (A421).
- **V313** Bij atelectase met hypoxemie en tachypneu na extubatie: is de PaCO2 in de eerste tien minuten meestal laag
  (hyperventilatie), of normaal? Het model houdt hem nu eerst normaal en laat hem pas later licht dalen, omdat het
  snellere, oppervlakkigere ademen meer dode ruimte ventileert (A422). Het klassieke leerbeeld is een lage PaCO2.
- **V314** De gevoeligheidsanalyse (6b-A.4) is zo goed als de registerbereiken. Zijn de bereiken van de gekozen waarden
  per casus redelijk voor een patiënt na hartchirurgie (bijvoorbeeld `peri.vref_ml_kg` 1,2–2,5 mL/kg,
  `o2.shunt_base`, `rhythm.avb_escape_rate`, `coag.plt_adequate` 80–150 ×10⁹/L)? Lijst per casus in
  `docs/kalibratie/R6bA4-gevoeligheid.md` (A424).
- **V315** Proces- en teamtijden (`order.delay_oxygen_s`, `reexpl.open_s`, `resternotomy.duration_s`): wie op de
  afdeling kan ze inschatten, en horen ze in de vragenlijst? In V2 bepaalt `reexpl.open_s` het beloop met goed spel; A12
  vraagt ernaar. A10 (resternotomie) verviel in R6-2.
- **V316** Een geldigheidsgrens die het beloop stuurt (`safety.res_rel_max` in K1): hoe hoog kan de PVR bij een
  pulmonale hypertensieve crisis worden ten opzichte van de uitgangswaarde? Invoer voor 6b-A.5.
- **V352** (didactisch, ronde 8c.2) In wat als gebeuren je latere handelingen op dezelfde seconde, ook als de patiënt
  er in de variant anders bij ligt (een schok terwijl er geen VF meer is). Is dat leerzaam, of verwart het ("die schok
  had ik dan nooit gegeven")? Zie A459.
- **V353** (didactisch, ronde 8c.2) Welke wijzigingen wil een cursist vooral proberen: weglaten, het moment of de
  dosis? En is één wijziging per keer genoeg?
- **V354** (didactisch, ronde 8c.2) Hoe toon je een kansuitkomst die in de variant anders viel (een schok die wel of
  niet slaagt), zonder dat de cursist het als voorspelling leest? Zou een verdeling over meerdere trekkingen later
  beter zijn (A456, A460)?
- **V355** (didactisch, ronde 8c.3) Moet een grafiek tijdens circulatiestilstand leeg blijven, in plaats van een
  modelwaarde te tonen (SaO2 rond 94 % zonder circulatie)? Dat raakt ook de tijdlijn van de debrief (A469).
- **V356** (didactisch, ronde 8c.3) Leest een cursist twee lijnen als "zo zou het gaan"? Welke waarden wil hij naast
  elkaar zien: alle reeksen of een kleinere keuze?
- **V317** (review R6b-A.3 B3) Kan een kind of volwassene met atelectase en hypoxemie zo oppervlakkig gaan ademen dat de
  PaCO2 licht stijgt (rond 46 mmHg), ook zonder opioïd? Het model doet dat alleen als de hypoxische prikkel zwak is en de
  verschuiving naar snel en oppervlakkig ademen sterk (A430). De V6-tekst zegt dat de shunt zelf geen hoge PaCO2 geeft.
- **V318** (review R6b-A.3 B2) Voor de kinderintensivist: hoe verandert de werkelijk ingeademde FiO2 bij high flow als
  het kind harder gaat ademen en zijn piekinspiratoire flow boven de ingestelde flow komt: daalt ze geleidelijk of vrij
  plotseling? Het model laat haar scherp dalen vanaf het punt waar beide flows gelijk zijn. Daardoor kan de hypoxische
  ademprikkel niet sterker zijn dan 0,03 per mmHg zonder dat de ademfrequentie gaat slingeren (A429).
- **V270** (12, meting) Voor de chirurg: hoeveel spanning sluit een huidwond die 2 mm gaapt bij één steek, en hoe ver
  tilt de huid als je een 5-0 draad rustig doortrekt? Het model zegt 0,3 tot 0,5 N, en 0,25 mm tilling op het vaste
  kussen of 1,8 mm op het losse (`docs/rondes/ronde-12.md`, A2 en A3). Hiermee wordt de stijfheid van het kussen
  (A260) een echte krachtschaal.
- **V271** (12, meting) Voor de chirurg: blijft een wond dicht door de wrijving van de draad in het weefsel alleen,
  zonder knoop? In het model wel, bij de sleep van ronde 7 (0,3 N). Zo niet, dan moet de sleep bij stilstand omlaag.
- **V272** (12, meting) Hoeveel rekt 5-0 polypropyleen bij 1 N? Gezocht: een bron voor de rekstijfheid (A320).
- **V273** (12, meting) Voor de chirurg: zakt de spanning in de draad als je na het doortrekken stilhoudt, en hoe
  snel (A326)?
- **V274** (12, vooruitblik 12.2) Voor de chirurg: welke knoop houdt bij 5-0 monofilament welke spanning (enkele worp,
  dubbele eerste worp, twee gelijke worpen, platte knoop, chirurgenknoop), en bij welke knoop gaat een wond weer open?
- **V275** (12, meting) Voor de chirurg: met hoeveel kracht trek je een steek aan, en wanneer is het te strak?
- **V250** (review R11.1, B1) Wat gebeurt er met weefsel dat tussen twee instrumenten klem zit (de naaldpunt van
  onderen, het pincet van boven op dezelfde plek), en wat moet de simulator daar tonen? Nu komt het getekende kussen
  halverwege uit en leest elk instrument zijn eigen kracht alsof het andere er niet was (A281). Hoort bij de tegendruk
  van subdoel 10.3.
- **V247** (11.2a) Hoe diep is de wond in het fysieke oefenkussen, en ligt het kussen los, vastgelijmd of geklemd? Het
  model snijdt door de hele dikte (4 mm) en laat de bodem 6 mm los aan elke kant (A275); zonder die losse strook
  evertert het tot ongeveer 30°. Bij echt weefsel: hoeveel van de rand is gemobiliseerd bij de steken die geoefend
  worden?
- **V248** (11.2a) Hoeveel weefsel neemt een pincet bij het everteren van een wondrand (breedte langs de wond, afstand
  van de rand, diepte), en houdt het de rand als een star stukje vast of scharniert het weefsel in de bek? Nu een
  vlekje van ongeveer 2 × 2 × 2 mm dat star met het pincet meegaat (A276).
- **V249** (11.2a) Bij welke kracht of beweging glipt een wondrand uit een pincet, en is glippen een fout, een
  waarschuwing of gewoon gedrag? Nu 1 N zonder bron en ter informatie (A280). En omgekeerd: hoe hard mag je aan een
  rand trekken voordat het weefsel schade heeft? Het model kent onder het pincet geen schade.
- **V251** (11.2a, tweede tegenlezing T3) Hoe everteert een chirurg een wondrand met een pincet: tilt en kantelt hij
  tegelijk, om een scharnier naast de wond? Met de toetsen alleen (Q en E, of F) glipt de rand in de simulator vanuit
  de startstand al bij 17° tot 33°; ver everteren lukt alleen als je tilt en kantelt samen. Is dat een eerlijke
  oefening, of moet de bediening een scharnierbeweging aanbieden? Speelmoment 11.2a.
- **V252** (11.2a, tweede tegenlezing T1) Hoe ver rekt het weefsel van een wondrand als je het met een pincet optilt,
  voordat het scheurt of uit het pincet glipt? Het model stopt bij 2 keer het rustvolume van een cel (A292), zonder
  bron; recht tillen glipt daardoor bij ongeveer 4 mm.
- **V253** (11.2b) Hoe schuin mag een naald de geëverteerde rand raken? In het model glijdt een naald die recht omlaag
  in een rand gaat die 90° is gekanteld weg (15° met het oppervlak), en prikt hij bij 60° onder 46° met 1,4 keer de
  prikkracht. Klopt het dat chirurgen de naald zo ver meedraaien dat ze loodrecht op de rand prikken? Speelmoment 11.2b.
- **V254** (11.2b) Wordt de wondrand onder de naald stijver als een pincet hem vlak ernaast vasthoudt (tegendruk)? Het
  model zegt nee (A296); de meting van de ontwerper wijst op × 1,2 tot × 14, afhankelijk van de afstand. Een meting
  op een oefenkussen zou het beslissen.
- **V360** (IC 17.1, F1) Voor een IC-verpleegkundige of intensivist, per casus: waarom belt een verpleegkundige op dat
  moment, en wat vraagt ze? Of komt de arts op dat moment al aan bed (nu V5, V8, K1, K6, K7)? Tekst per casus in
  `docs/verslag-ronde-17.md`.
- **V361** (IC 17.1, F2) Wat staat in een echt OK-verslag en in de overdracht van de anesthesioloog na een CABG of
  klepoperatie bij een volwassene, en na een VSD- of Fallotcorrectie bij een zuigeling? Welke getallen zijn
  gebruikelijk (pomptijd, afklemtijd, vochtbalans, bloedproducten)? Kloppen de tijden die nu in de casussen staan?
- **V362** (IC 17.1, F3) Welke toegangen heeft zo'n patiënt standaard (plaats van de arterielijn, CVC met hoeveel
  lumens, PA-katheter of LA-lijn bij kinderen, perifere infusen), en welke pomp loopt waar? Mogen middelen een lumen
  delen? Nu: één pomp per lumen (A473).
- **V363** (IC 17.1, F10) Stand-by in de praktijk: voor welke middelen, hoe lang mag een spuit op stand-by staan, hoe
  snel is een hervatte pomp weer op dosis, en wat is het risico bij doorspuiten van een lijn waarin nog een middel
  staat? Nu: hervatten even snel als een dosiswijziging (A475), geen limiet, en doorspuiten niet gemodelleerd.
- **V364** (IC 17.1, H6) Welke aanwijzing hoort per casus in voorgeschiedenis of verslag, en welke is te veel? De tabel
  met zinnen en waarom staat in `docs/verslag-ronde-17.md`.
- **V370** (IC 15.1) Wat hoort een dienstdoende tijdens een MDO van de IC: elk alarm via de centrale bewaking, alleen wat
  de verpleegkundige doorbelt, of alleen hoge prioriteit? En met welke vertraging? Nu: elk alarm direct (A490).
- **V371** (IC 15.1) Hoe lang duurt de MDO-bespreking van één casus, en mag de dienstdoende eruit weglopen? Wat gebeurt
  er als die te laat komt? Nu: zolang je nodig hebt, zonder gevolg (A495); gevolgen in 15.2.
- **V372** (IC 15.1) Welke IC-patiënt en welke bespreking vormen samen een realistische eerste dienst overdag? En wat
  stelt een ervaren collega op als referentie voor prioriteren (nodig voor 15.3)? Nu: D1 als proef van de klok (A496).
- **V373** (IC 15.1, voor het OK-spoor in 15.2) Wat het taakcontract voor de OK-taak nog mist. Punt 1 en 2 uit de
  reactie van het OK-spoor in #59 zijn in 15.1 verwerkt: `tot(τ)` om tot `nu()` te rekenen, en een taak bepaalt zelf
  hoe ver haar invoer reikt. Open voor 15.2:
  - (3) rekentijd per beeld, en het plafond van de OK (`or.stap_plafond`) tegenover "de beeldsnelheid doet er niet
    toe" (D9): één van de twee moet wijken;
  - (4) wat de OK-taak hoort bij stilstand en bij weggaan en terugkomen (`hervat()` of de focus in `stap` of `tot`),
    zodat het verschil in de stand van de hand niet als één beweging telt;
  - (5) de OK-stap als geheel getal vanaf de dienststap van haar begin (`k0·n + j`), zonder kommagetallen;
  - (6) de dienstlog voor de OK: tijd per monster of een verwijzing naar `dsim-or-poses`, met de modelnaam. Dit is een
    formaatbesluit voor 15.2 of 15.4.
- **V365** (IC 17.3a, beslispunt 5) Leest een totaal AV-blok na een correctie bij een zuigeling met een escape van 66
  tegen een sinus rond 138/min herkenbaar als dissociatie, en welke escapefrequentie is gangbaar? Nu een override in K6
  (A512); zonder die override leest het ECG als 2:1-blok.
- **V366** (IC 17.3a) Welke ECG-normen (PR, QRS-breedte, frontale as, voltages) horen bij neonaat, zuigeling, kind en
  adolescent, en na een Fallot- of VSD-correctie? Nu zijn neonaat en kind opgevuld uit zuigeling en volwassene (A514).
- **V367** (IC 17.3a, tegenlezing T8) Kloppen de richtingen van het voorwand- en onderwandgebied, het beeld van het
  rechterbundeltakblok (late R in V1, late S in I) en de septale q zoals het model ze tekent (A516)?
- **V255** (review R11.2, B7) Een wondrand die na het loslaten van het pincet aan de naald hangt: hoe makkelijk scheurt
  die uit als de naald zijwaarts beweegt, vergeleken met een rand die het pincet nog vasthoudt? Het model laat hem
  even snel scheuren (A306); in werkelijkheid geeft een losse rand mee. Is "even snel" voor de training te streng, of
  juist goed als waarschuwing?
- **V256** (review R11.2, B8) Hoe ver mag een naald naast het beoogde uitsteekpunt op de overkant uitkomen om nog als
  goede steek door beide randen te tellen? Het model neemt de helft van de streefhap (nu 1 mm, A304).
- **V390** (IC ronde 18A) Zou een echt panel of team aan bed een onderbouwing zonder enige casusafweging terugsturen,
  of vraagt het zelf door? De app stuurt terug (A580). Is één casusafweging genoeg om door te laten, of moeten het er
  twee zijn?
- **V391** (IC ronde 18B) Zijn de lijsten "wat het panel afweegt" van M1–M3, V4, V7 en K6 de juiste maatstaf voor
  feedback op een onderbouwing? Het taalmodel leest alleen daarlangs (A584); ontbreekt er een kernafweging, dan mist
  de feedback die ook.
- **V392** (IC ronde 18B) Mag de onderbouwing van een cursist (fictieve casus, vrije tekst) naar een externe API? Voor
  een opleiding kan dat een afspraak over gegevens vragen, ook al is de patiënt fictief.
- **V393** (IC ronde 18A) Aan bed staat de klok stil zolang het overleg open is, en een afgewezen onderbouwing kost
  niets. Een cursist kan zo proberen welke woorden het team "doorlaat" en daaruit afleiden wat er speelt. Moet een
  afwijzing iets kosten (een minuut, een notitie in de debrief), of is de huidige, vrije herkansing beter voor het
  leren? De debrief telt de afwijzingen nu wel (A581).
- **V257** (ronde 11.3) Hoeveel van de breedte van een naaldgat blijft open nadat de naald eruit is, per weefsel en per
  naald (nu 0,30 voor elk weefsel, A309)? Lekt een goede steek met een omgekeerd snijdende naald in vaatweefsel of een
  prothese?
- **V258** (ronde 11.3) Vanaf welke zijwaartse belasting rekt een steekgat blijvend op, en hoeveel (nu 0,15 × de
  scheurkracht en de helft van de verplaatsing daarboven, A310)?
- **V259** (ronde 11.3) Welke proefdruk past bij een oefening op een kussen, en vanaf welke lekstroom is een lek
  klinisch van belang (nu 30 mmHg en elke opening, A311)?
- **V260** (ronde 11.3) Moeten een schuine insteek en herhaald wrikken op zichzelf lekken, ook als ze het gat niet
  zijwaarts belasten (A312)?
- **V261** (review R11.3, B1) Tellen de zijwaartse belasting van de naald en die van de draad op hetzelfde gat bij elkaar
  op voor de blijvende rek, of telt de grootste (nu de grootste, A313)? En blijft een gat dat de draad al
  doorsneed of scheurde zijn eerdere rek houden?
- **V275** (ronde 11.4) Hoe verhouden dikte, stijfheid, prik-, scheur- en doorsnijkracht van een dun atrium, een
  kwetsbare aorta en een prothese zich tot het oefenkussen (nu 2,5/3/2,5 mm tegen 4 mm, A330, A338)? Een bankproef met dezelfde
  naald in elk materiaal zou het beslissen. Welke weefsels horen er nog bij (pericard, kleplint, ventrikelwand)?
- **V276** (ronde 11.4, met voorrang) Lekt een goede steek in de prothese die in de kinderhartchirurgie het meest gebruikt
  wordt, en hoeveel ten opzichte van vaatweefsel (nu elk gat een beetje, terugveer 0,90, A333)? Verschilt het per
  materiaal (ePTFE, geweven of gebreid polyester)? Zegt een expert of een nagelezen bron dat het minder is, dan gaat alleen
  `or.weefsel_prothese_terugveer` omlaag; de code verandert niet.
- **V277** (ronde 11.4) Hoe dun is een atriumwand en een aortawand bij een kind, en vraagt een oefening een steek door de
  volle wand (A330; besluit 1 van 11 december, ronde 13)?
- **V278** (ronde 11.4) Mag een prothese verbleken, of heeft ze een ander signaal van te hard drukken (A334)?
- **V380** (review R17.3a, B1 en B6) Welke boezemfrequentie ziet een clinicus op het ECG bij JET na een correctie bij een
  zuigeling (de sinusfrequentie, die dan trager is dan de junctionele, of niet te zien) en vanaf welke kamerfrequentie
  is een breed gepacet complex op een 12-afleidingen-ECG niet meer af te lezen? Het model toont nu de sinusfrequentie
  en meldt overlap bij minder dan 15 ms tussen T-top en volgend complex (A518).
- **V374** (IC 15.2a) Na hoeveel tijd belt een verpleegkundige een alarm door als de dienstdoende niet komt, per
  prioriteit, en wanneer schakelt zij de achterwacht in? Belt ze per alarm of één keer per bed? Nu: hoog 60 s, middel
  180 s, laag niet; achterwacht na nog eens 60 s; per alarm (A507).
- **V375** (IC 15.2a) Welke telefoontjes krijgt een dienstdoende op de kinder-cardio-IC overdag, met welke urgentie en
  hoe lang mag opnemen duren? Kloppen de drie fictieve telefoontjes van D2 (SEH, lab, afdeling) en hun antwoorden (A508)?
- **V376** (IC 15.2a) Hoe lang wacht een MDO op de dienstdoende, en besluit het dan zonder hem of stelt het uit? Nu:
  600 s, dan besluit het panel met zijn neiging (A508).
- **V377** (IC 15.2a-aanvulling, tegenlezing T3) Blijft een verpleegkundige bellen als het alarm waarover ze belt
  overgaat in een erger alarm (SpO2 laag wordt SpO2 kritisch laag)? Nu vervalt haar telefoontje als dat alarm stopt;
  het ergere alarm escaleert op zijn eigen deadline met een eigen telefoontje. Het overzicht zegt dat "vervallen" niets
  zegt over hoe het met de patiënt gaat.
- **V340** (IC 15.2a, review R15.2a B2) De dienstdoende neemt op bij de verpleegkundige, hangt op voordat het gesprek klaar
  is en komt niet. Belt zij dan meteen de achterwacht, belt ze eerst de dienstdoende terug, of wacht ze nog even? Nu:
  op haar deadline (60 s na haar eerste telefoontje), of meteen als die al voorbij is (A531).
- **V283** (OK 10.3, A356) Rust een wondrand in de operatie ergens op als je er met het pincet op drukt? Het model legt de losse rand
  op een harde, vlakke tafel; een vrije vaatwand of boezemwand heeft die niet, en zakt dan verder en kantelt mee. Voor welk weefsel
  klopt welke van de twee?
- **V284** (OK 10.3, A358) Vanaf welke druk beschadigt een pincet een dunne boezemwand en een kwetsbare aorta, en waaraan zie je dat? Nu:
  1,5 N voor allebei, zonder bron.
