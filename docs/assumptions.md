# Aannames run 1 (R1a)

Aannames die de bouwer heeft gemaakt waar de specificatie (v0.3) open liet. Elke klinische waarde zelf staat in het
parameterregister (`packages/parameters/data/*.json`) met bron, bereik en `validation_status = placeholder`; dit
document beschrijft keuzes in structuur, gedrag en vormgeving. Nummering is vast, zodat feedback ernaar kan verwijzen.

## Algemeen en techniek

- **A1** Stack zoals voorgesteld in §6; geen Three.js in R1a (geen OK-taken). Zie ADR 0001.
- **A2** De deelbare versie is één HTML-bestand met ingebakken lettertypen en code; geluid wordt in de browser
  gesynthetiseerd. Daardoor werkt alles via `file://` en zonder netwerk (§6).
- **A3** Hash-routering (`#/ic/V1`) zodat de app als los bestand werkt.
- **A4** Lokale opslag (localStorage) alleen voor instellingen, runlogs (maximaal 20), reviews en registerfeedback;
  alles is te exporteren en te verwijderen (§11). Als opslag niet beschikbaar is, werkt de app zonder.
- **A5** UI-taal Nederlands, Engels als tweede taal voor de algemene interface; scenario-inhoud is alleen Nederlands.

## Register en profielen

- **A6** De waarden uit §8.3 zijn als startpunt overgenomen; waar §8.3 een bereik geeft, is het midden de waarde.
  Parameters die §8.3 niet noemt (tijdconstanten, Emax, EC50, alarmgrenzen, ruis) zijn aannames van de bouwer met
  `confidence = low` en bron "Aanname bouwer R1a".
- **A7** Standaardpatiënt per profiel (leeftijd, gewicht, lengte) uit het register; adolescenten interpoleren lineair
  op leeftijd tussen kind en volwassene (12–18 jaar); allometrische exponenten volgens §8.3 als fallback.
- **A8** Scenario's mogen registerwaarden overschrijven (`parameter_overrides`, `baseline`); die krijgen in de
  herkomstweergave de methode "scenario-instelling".

## Engine (zie `docs/physiology-model.md` voor vergelijkingen)

- **A9** Vaste stap van 1 s; per stap wordt de quasi-stationaire Guyton-oplossing berekend en naderen reflex,
  medicatie en gaswaarden hun doel met eerste-orde tijdconstanten.
- **A10** Kalibratie per profiel uit de klinische registerwaarden (HR, MAP, CVD, CI, PAP, LAP); interne grootheden
  (compliances, SVmax, onbelast volume) volgen daaruit.
- **A11** Tot L4 verliest de patiënt alleen volume via gescripte verstoringen en extra diurese door een diureticum;
  urineproductie is een functie van de MAP met vertraging (ADR 0003).
- **A12** Medicatie-effecten werken vermenigvuldigend op parameters via een Emax-model met effectcompartiment;
  iNO heeft een adaptatieterm die bij abrupt stoppen een rebound geeft.
- **A13** Sedatie is één gecombineerde maat (1 − Π(1 − Ei)); pijn en onrust zijn één stressvariabele die HR, SVR,
  VO2 en PVR verhoogt en door sedatie wordt gedempt.
- **A14** Zuur-base: base excess als toestand, pH via Van Slyke en Henderson-Hasselbalch (ADR 0002).
- **A15** Veiligheidsgrenzen houden waarden binnen fysiologisch mogelijke grenzen en loggen één keer een waarschuwing.

## Monitor, meting en lab

- **A16** De monitor toont metingen: gaussische ruis per kanaal, SpO2 met eerste-orde vertraging en uitval bij lage
  perfusie. Alle ruis komt uit seeded streams, zodat een replay identiek is.
- **A17** Golfvormen worden synthetisch getekend uit de gemeten waarden, op wandkloktijd en los van de
  simulatiesnelheid. Per hartslag worden frequentie en drukken overgenomen (reactie binnen één slag). De vormconstanten
  (P-top, QRS, dicrote inkeping, plateau van het capnogram) zijn tekenconventies, geen klinische waarden, en voeden de
  engine niet.
- **A18** Veegsnelheid: ECG en drukken ca. 6 s per scherm (≈ 25 mm/s), CO2 en ademhaling ca. 24 s (≈ 6,25 mm/s).
  Schaal van de drukcurves volgt de uitgangswaarden van de patiënt (bijvoorbeeld ABP 0–150 mmHg bij een volwassene).
- **A19** Kleuren volgen de gangbare conventie (ECG groen, ABP rood, CVD blauw, PAP geel, SpO2 cyaan, CO2 wit,
  temperatuur oranje). Geen indeling, logo of naam van een bestaande fabrikant.
- **A20** Alarmen: drie prioriteiten (hoog rood, middel geel, laag cyaan) met eigen toonpatroon; een grens moet
  enkele seconden overschreden zijn voor het alarm afgaat en het alarm verdwijnt pas na dezelfde tijd zonder
  overschrijding (minder geklapper). Dempen pauzeert alleen het geluid, de melding blijft staan.
- **A21** Pulstoon: één toon per hartslag; de toonhoogte daalt ongeveer een halve toon per procent SpO2 onder 100 %.
- **A22** Beademing wordt weergegeven als volumegestuurd (teugvolume en frequentie ingesteld); de druk-, flow- en
  volumecurves zijn synthetisch en gebruiken de berekende piek- en plateaudruk.
- **A23** Lab op aanvraag met vertraging uit het register; de uitslag wordt bemonsterd op het moment van afname.
  Kalium, stolling, creatinine en troponine zijn niet gemodelleerd en staan uitgeschakeld in het aanvraagscherm.
  Echo, thoraxfoto en lichamelijk onderzoek zijn tekstuele bevindingen uit de modeltoestand met registerdrempels.
- **A24** Urimeter: het volume van het lopende klokuur; de urineproductie in mL/kg/u is de actuele modelwaarde.
  Drainoutput is in R1a een vaste scenariowaarde (bloeding volgt in L4).
- **A25** Cardiac output bij volwassenen heet "thermodilutie", bij kinderen "schatting"; beide hebben een relatieve
  meetfout uit het register.

## Scenario's

- **A26** De vijf scenario's sturen de engine alleen met gescripte verstoringen (§7). V1: vaatverwijding (onbelast
  volume omhoog) plus een lek; V3: lage SVR en verminderde gevoeligheid voor catecholaminen; V4: verminderde
  contractiliteit; V6: atelectase (extra intrapulmonale shunt) bij spontane ademhaling; K1: PVR ×3 met extra
  ventilatie-perfusiemismatch (shunt 0,15) en aanhoudende onrust.
- **A27** In K1 is de V/Q-mismatch toegevoegd omdat de L3-engine geen intracardiale shunt heeft: zonder die term
  bleef de desaturatie bij een crisis onrealistisch mild. Dit staat als beperking in het scenario.
- **A28** Eindcondities (gestabiliseerd, verslechterd, tijd verstreken) en tijdvensters van verwachte handelingen
  zijn door de bouwer gekozen zodat een vlotte, correcte aanpak binnen 10–15 minuten simulatietijd stabiliseert en
  niets doen nooit tot "gestabiliseerd" leidt.
- **A29** Per scenario is een vaste voorbeeldrun "goed" en "schadelijk" vastgelegd (`content/runs/scripts.json`);
  deze dienen als test en als referentiemateriaal in de reviewmodus.
- **A30** Collega's bellen en besluiten (heroperatie, IABP, ECMO, reïntubatie als besluit) geven een gescripte reactie
  met vertraging; de ingreep zelf wordt niet gesimuleerd.

## Scoring en debrief

- **A31** Score = handelingen 50 % + veiligheid 25 % + beloop 25 %; een handeling binnen het venster telt volledig,
  binnen het "te laat"-venster half; elke schadelijke handeling kost 25 punten veiligheid maal haar gewicht. Dit is
  een placeholder-weging (§10.6 vraagt gewichten uit data); de totaalscore staat nooit zonder subscores in beeld.
- **A32** "Beloop" is 100 bij stabilisatie, anders het aandeel tijd in de doelwaarden in de tweede helft van de run.
- **A33** De score is alleen voor de speler zelf zichtbaar en wordt nergens heen gestuurd (§11).

## Reviewmodus en demopad

- **A34** De reviewmodus toont eerst de tijdreeks met de acties van de speler maar zonder verwachte handelingen en
  score; die verschijnen pas nadat alle vier de scores van de scorekaart zijn ingevuld (§9.5).
- **A35** Herkomst: elke getoonde waarde met een registerbasis kan met "Herkomst tonen" zijn parameters, bereik, bron
  en status laten zien. Afgeleide modelwaarden tonen de belangrijkste onderliggende parameters, niet de volledige
  keten.
- **A36** Het demopad zet scenario V1 op 4× snelheid zodat de vier minuten genoeg simulatietijd geven (16 minuten).

## Run 2 (release R2)

Alle getallen hieronder staan in het register (`packages/parameters/data/advanced.json` en `or.json`) met
`validation_status = placeholder`; de bron is "Aanname bouwer run 2" tenzij een richtlijn is genoemd.

- **A37** Myocardischemie ontstaat als de coronaire perfusiedruk (diastolische druk min de hoogste van LAP en CVD),
  vermenigvuldigd met het deel van de cyclus dat diastole is, onder 60 % van de uitgangswaarde zakt; maximaal bij 25 %.
  Daarbovenop komen hypoxemie (SaO2 onder 70 %), drukbelasting van de RV (PAP/MAP boven 0,9) en het ontbreken van
  vrijwel alle output. Het zuurstofgebruik van het hart (frequentie × druk) is niet apart meegenomen: een eerste
  versie met dat effect maakte verlaagde druk beschermend en is teruggedraaid.
- **A38** Ischemie verlaagt de contractiliteit (tot 70 %), bij kinderen ook de sinusfrequentie en het
  ontsnappingsritme. Een ischemie boven 0,85 gedurende 20 s, of een kans per minuut bij aanhoudende ischemie boven
  0,3, geeft een stilstand: VF bij volwassenen, PEA bij een vullingsprobleem (pericarddruk, ondervulling) of
  hypoxemie, asystolie of PEA bij kinderen. Een VT met output kan overgaan in VF (kans per minuut).
- **A39** Ernstige acidose (pH onder 7,2) verlaagt de contractiliteit, tot 50 % bij pH 6,9.
- **A40** Tijdens een stilstand stijgt het lactaat extra (9 mmol/L per uur zonder flow) en ververst het arteriële bloed
  nauwelijks, zodat de PaCO2 niet naar nul gaat. Na 10 minuten zonder effectieve flow, of na 30 minuten reanimatie,
  overlijdt de patiënt.
- **A41** De kans dat een schok VF beëindigt, daalt met de duur van de stilstand en met de ischemie; een schok met te
  weinig energie heeft 60 % van die kans. Bij volwassenen telt een bifasische schok van ten minste 120 J als volledig
  (ERC-ALS 2025 noemt ten minste 150 J als eerste schok; 150 J is de standaardkeuze in de app), bij kinderen 4 J/kg
  (ERC-PLS 2025).
- **A42** Een bloeding is drukafhankelijk: de snelheid schaalt met de MAP ten opzichte van de uitgangswaarde (tot
  1,5×). Zonder circulatie stopt de bloeding vrijwel.
- **A43** De stollingsindex telt alleen tekorten mee onder een "voldoende" niveau (fibrinogeen 2,0 g/L, trombocyten
  100 × 10⁹/L, factoren 0,7) en is maximaal bij de drempels uit de PBM-richtlijn 2024 (1,5 g/L en 50 × 10⁹/L). Koude
  vermindert de factoractiviteit met 8 % per graad onder 37 °C.
- **A44** Verstopte drains voeren pericardbloed veel minder af dan hun doorgankelijkheid suggereert (afvoer schaalt
  met het kwadraat). Strippen verbetert de doorgankelijkheid tijdelijk.
- **A45** Re-exploratie: na 10 minuten (transport en openen) is het pericard ontlast, na 25 minuten is de chirurgische
  bloeding gestopt en is de borstkas weer dicht. Resternotomie op de IC duurt 2,5 minuut.
- **A46** Bij AF neemt het polsdeficit toe met de frequentie (onregelmatige vulling), bovenop het verlies van de
  boezemkick. Scenario V5 en K7 hebben een stijvere kamer (langere vullingstijdconstante, grotere boezemkick).
- **A47** De frequentie van JET en AF geldt bij het catecholamineniveau en (voor JET) de temperatuur op het moment van
  ontstaan; minder catecholamine, koelen en amiodaron verlagen de frequentie.
- **A48** Scenario's gebruiken gescripte verergering als de toestand slecht blijft (bijvoorbeeld meer lek in V1, een
  naadlijnbloeding in V7 als het fibrinogeen laag blijft, een VT in V4 bij een aanhoudend lage CI). Die gebeurtenissen
  staan in de tijdlijn van het scenario en in de debrief; ze vervangen geen fysiologie maar comprimeren de tijd.
- **A49** Niveaus: een co-assistent krijgt hints en hulp komt twee keer zo snel; een specialist krijgt geen hints en
  hulp komt anderhalf keer zo traag. Verwachte handelingen kunnen per niveau verschillen.
- **A50** OK-simulator: naald 3/8 cirkel met straal 4 mm, weefselkussen 4 mm dik. Rek ontstaat alleen als de cirkel
  van de naald van het insteek- of uitsteekgat wegschuift (0,08 per mm); boven 0,35 scheurt het weefsel, boven 0,15
  verbleekt het zichtbaar. Draaien om het naaldcentrum geeft geen rek. De knoop legt de simulatie zelf (§10.2).
- **A51** De ruisvloermeting duurt 10 s (§10.4). Met een muis is de ruisvloer nul; maten als tremor worden daarom niet
  getoond.

## Ronde 1 (eerlijke beoordeling en terugkoppeling)

- **A52** Elk tijdvenster begint bij een anker: het eerste waarneembare signaal (melding of monitoralarm uit de
  tijdlijn van het scenario), de circulatiestilstand, de eerste schok of het herstel van de circulatie. Waar het
  probleem bij de overdracht al zichtbaar is (V1), is het anker de start. De eindtijden van R2 zijn ongewijzigd
  gebleven door de vensters met het ankertijdstip te verschuiven.
- **A53** Waardering per status: op tijd 1, te laat 0,5, later uitgevoerd 0,25, te vroeg 0, niet gedaan 0. "N.v.t."
  (anker kwam niet voor) telt niet mee. Een infuus dat de cursist eerder startte en dat op het ankermoment nog in het
  bereik loopt, telt vanaf het anker. Dit is een keuze van de bouwer, geen klinische waarde.
- **A54** Veiligheid = 100 − 25 × (gewicht van schadelijke handelingen + gewicht van gemiste of te late kritieke
  stappen). Een gemiste kritieke stap telt volledig, "later uitgevoerd" voor de helft, "te laat" voor een kwart. Welke
  stap kritiek is, is per scenario een voorstel van de bouwer (V30).
- **A55** Overleg is een telefoongesprek: de collega antwoordt na 20 s (register `team.phone_answer_s`) op wat de
  beller op dat moment kan zien. Een veld van de SBAR telt als ingevuld bij een getal of een woord met minstens twee
  verschillende letters ("VF" telt, "x" niet); dat meet aanwezigheid, geen klinische kwaliteit. Bij een onvolledige
  SBAR volgt een wedervraag en komt niemand. Bij een circulatiestilstand is een korte melding genoeg en komt de
  collega direct.
- **A56** Een collega komt als de beller daarom vraagt of als het antwoord dat zelf zegt (bijvoorbeeld de chirurg bij
  een tamponade); de aankomsttijd is de bestaande `delay_s` van het scenario maal de niveaufactor. Bij aankomst meldt de
  collega de toestand van dat moment. Het reanimatieteam komt na 60 s (register `team.rea_delay_s`).
- **A57** De drempels waarbij een collega het probleem herkent (bijvoorbeeld MAP < 70 met CVD ≥ 11 in V2) zijn
  scenario-inhoud van de bouwer, afgeleid van het onbehandelde beloop in het model (`scripts/dev/course.ts`).
- **A58** High flow: de gemiddelde luchtwegdruk stijgt met 0,05 cmH2O per L/min (tussen de 0,035 met open en 0,069 met
  gesloten mond uit Parke e.a. 2011). Ligt de flow onder de piekinspiratoire flow (3,9 × het ademminuutvolume, aanname),
  dan wordt kamerlucht meegezogen en daalt de alveolaire FiO2. High flow spoelt tot 30 % van de anatomische dode ruimte
  uit, evenredig met flow gedeeld door piekflow (aanname; grootte niet gemeten).
- **A59** De thoraxfoto toont alleen wat in de patiënt zit: de tube bij beademing; een centrale lijn bij een CVD-meting;
  een pulmonaliskatheter (volwassene) of transthoracale lijn (kind) bij een PA-meting; drains bij elke postoperatieve
  patiënt; pacedraden, cerclages, open sternum, ECMO en IABP volgens de toestand; een verbrede hartschaduw boven de
  drempel voor pericardvocht van de echo. Een pneumothorax wordt niet gemodelleerd en komt dus nooit voor.
- **A60** V6 (CABG dag 1) heeft nu sternumcerclages en epicardiale pacedraden, zoals de andere volwassenen na een
  sternotomie.
- **A61** OK: een steek telt alleen als in- en uitsteek aan weerszijden van de wond liggen, elk minstens 1,5 mm van de
  rand, de naald minstens 1,5 mm diep ging en de gaten meer dan 1 mm uit elkaar liggen. Het naaldlijf (buiten 12° bij de
  punt) dat buiten een steek meer dan 0,3 mm in het weefsel drukt, telt als schachtcontact. Alle vier zijn placeholders.
- **A62** Zolang het overlegvenster open is, staat de klok stil: typen duurt langer dan spreken. Bij runs op meer dan 1×
  snelheid meldt de debrief dat de tijdscores minder vergelijkbaar zijn.

## Ronde 2 (de patiënt aan bed)

- **A63** Kijken en voelen (indruk, huid, pols, halsvenen, drains, pupillen) kost 10 s, auscultatie van hart of longen
  30 s (register `exam.duration_*`). De bevinding beschrijft de toestand bij het begin van het onderzoek.
- **A64** Huidskleur: cyanotisch onder een SaO2 van 0,85; grauw en gemarmerd onder 40 % van de uitgangsperfusie; bleek
  bij een Hb onder 8 g/dL of een perfusie onder de bestaande drempel voor koude extremiteiten. De capillaire refill is
  2 s gedeeld door de relatieve perfusie, tussen 1 en 8 s.
- **A65** Pols: centraal zwak onder een systolische druk van 70 mmHg (volwassene; 40–60 bij kinderen), perifeer zwak
  onder 90 en weg onder 60 mmHg of bij sterke vasoconstrictie. Bij boezemfibrilleren boven 110/min telt de gevoelde pols
  20 % lager dan de monitor (polsdeficit).
- **A66** Halsvenen gestuwd boven een gemeten CVD van 12 mmHg en plat onder 4 mmHg (kinderen 3); bij kinderen wordt in
  plaats daarvan de lever beoordeeld (vergroot boven 12 mmHg). Gemeten CVD, dus inclusief het effect van beademing.
- **A67** Harttonen gedempt boven het pericardvolume waarbij de echo vocht beschrijft. Souffles en pericardwrijven
  worden niet gemodelleerd en dat staat bij de bevinding.
- **A68** Pupillen wijd en lichtstijf na 2 minuten stilstand; verder isocoor en reagerend. Onrust boven een effectieve
  stress van 0,3; een beademde patiënt reageert niet op aanspreken boven een sedatieniveau van 0,4. Drainvocht
  helderrood boven een bloeding van 1,5 mL/kg/u.
- **A69** Wat tijdens het spelen niet als tekst verschijnt: ritmewisselingen, PEA, de circulatiestilstand en een
  conversie (na de run wel). Na een schok meldt het apparaat alleen dat de schok is gegeven. De ritmelabels van de
  monitoralarmen ("VF/VT", "Asystolie") blijven, omdat een echte monitor die ook toont.
- **A70** Elke casus biedt dezelfde keuzes. Waar een scenario voor een besluit geen eigen antwoord had, geeft het team
  een algemeen antwoord dat om onderbouwing vraagt. Het besluit "ECMO bespreken" van K1 valt onder "mechanische
  ondersteuning voorleggen".
- **A71** De tekening van de patiënt is schematisch en voegt geen informatie toe: kleur, ademhaling, onrust, zweet,
  tube of zuurstof, pompen, drainvocht en urine volgen dezelfde regels als het onderzoek.

## Ronde 3 (zelf interpreteren)

- **A72** Het ECG is een ritmestrook van afleiding II (10 s, 25 mm/s, 10 mm/mV), getekend met de golfvormgenerator van
  de monitor uit wat bij afname is opgeslagen: ritme, frequentie, pacing, borstcompressies en ischemie (ST-depressie van
  0,15 mV, een tekenconventie). Overige afleidingen en QRS-morfologie worden niet gemodelleerd; de automatische meting
  geeft alleen de frequentie.
- **A73** De thoraxfoto is een schematische voor-achterwaartse opname van wat in de patiënt zit en van het longbeeld uit
  de modeltoestand: verdichting met een kleine hoeveelheid pleuravocht bij atelectase, stuwing boven de LAP-drempel en
  een verbrede hartschaduw bij pericardvocht. Een pneumothorax komt in het model niet voor; de keuze staat in de lijst.
- **A74** Echo als metingen: de LV-diameter schaalt met de derdemachtswortel van de relatieve transmurale vullingsdruk
  (pericarddruk van buiten meegerekend), de vena cava inferior met de wortel van de veneuze druk ten opzichte van de
  thorax, EF en TAPSE met de contractiliteit, en het pericardvocht in mm met het volume per kg (register `echo.*`). De
  referenties volgen uit dezelfde drempels als de sleutel.
- **A75** De sleutel van een uitslag wordt bij afname berekend uit de uitslag zelf: juist, één van (randwaarde of
  gemengd beeld) en verdedigbaar (compensatie, het ritme onder pacing, een grensbevinding). Oordeel: juist als alles
  benoemd is en niets niet past; onjuist als niets juist is en ook niets verdedigbaar (of er iets niet past zonder iets
  juists); anders deels juist.
- **A76** Grenszone: een labwaarde binnen 1 SD van de meetfout rond een referentiegrens (`interp.borderline_sd`) en een
  afgeleide meting (echo, ECG-frequentie) binnen 5 % van de grens (`interp.borderline_rel`) laat beide lezingen toe.
  Sinustachycardie en -bradycardie volgen de alarmgrenzen van de leeftijdsgroep.
- **A77** Bloedgas: bij een duidelijke acidemie of alkalemie zijn de processen in die richting primair (beide: gemengd)
  en is de tegengestelde verandering compensatie (verdedigbaar). Een normale pH met duidelijk afwijkende pCO2 en BE is
  gecompenseerd of gemengd: minstens één benoemen, "normaal" past niet. Stolling: een lange ACT wijst op rest-heparine;
  een lange APTT alleen past bij heparine of een factortekort (één van beide). ScvO2 kent laag, normaal en hoog.
- **A78** Herkenning is een verwachte handeling waar die de casus bepaalt: het ritme in V5, K6 en K7, het pericardvocht
  in V2. Ze telt alleen als de benoemde lezing juist is voor die uitslag, niet als ze alleen verdedigbaar is. V6 krijgt
  er geen: de thoraxfoto komt na 15 minuten, in een goed beloop na het einde van de run.
- **A79** Interpreteren kost geen speltijd: de klok staat stil zolang het venster open is (zoals bij een SBAR, A62). Een
  uitslag die binnenkwam maar niet is geïnterpreteerd, noemt de debrief zonder aftrek.
- **A80** "Monitor benoemt ritmes" staat standaard aan (A69). Uit: de alarmen voor VF/VT en asystolie heten
  "Ritmealarm", ook in het logboek, en de cursist leest het ritme van de curve.
- **A81** De goede voorbeeldruns interpreteren elke uitslag die binnen de run beschikbaar komt, 10 s daarna, met de
  lezing die de engine als juist berekent. K6-goed maakt het ECG vóór het pacen.
- **A82** Pacing op monitor en strook: bij AV-sequentieel pacen opent de atriumspike de slag, gevolgd door de P-top en na
  0,14 s door de ventrikelspike en het brede complex. Spikes zijn 6 ms breed, zodat ze bij 250 Hz altijd zichtbaar zijn;
  onder atriale pacing zijn er geen losse P-toppen. Beide zijn tekenconventies.

## Ronde 4 (opdrachten en één voorschrijfpaneel)

- **A83** Opdrachten gaan naar één verpleegkundige die alles tegelijk klaarmaakt: per soort opdracht één
  bereidingstijd uit het register (`order.*`), zonder wachtrij. Wijzigingen van dezelfde pomp houden hun volgorde: een
  wijziging start niet vóór de wijziging ervoor. *Sinds ronde 5 met een wachtrij: zie A102.*
- **A84** Klaar aan bed liggen in elke casus dezelfde middelen: adrenaline en calciumchloride op de reanimatiekar en een
  aangesloten zak kristalloïd (`order.delay_prefilled_s`). Een lijst per casus zou de diagnose verklappen.
- **A85** Beademingsinstellingen en iNO stelt de arts zelf direct in; een zuurstofsysteem bij spontane ademhaling
  plaatst de verpleegkundige (`order.delay_oxygen_s`).
- **A86** Buiten het model valt een niet-gemodelleerd middel (het model laat geen effect zien), een dosis boven
  `drug.*.dose_warn` en, sinds de eigen controle, één bolus vocht of bloed boven `fluid.model_max_ml_per_kg`. Vanaf de
  start telt het beloop niet mee en is het totaal (0,5 × handelingen + 0,25 × veiligheid) / 0,75. Een dosis of bolus
  boven het bereik is in elke casus schadelijk (gewicht 2); noemt de casus dezelfde handeling al, dan telt die één keer.
- **A87** Verwachte handelingen tellen op het moment van opdragen, niet van starten.
- **A88** Herbeoordeling: onderzoek, een uitslag aanvragen of een uitslag interpreteren binnen `order.reassess_s` na de
  start van een behandeling. Elke zulke handeling telt, ook als die niet over het gegeven middel gaat.
- **A89** De werkwijze (herkennen, opdragen, uitvoeren, herbeoordelen) staat in de debrief maar telt niet mee in de
  score.
- **A90** DDD bij een compleet AV-blok volgt een snellere sinus tot `rhythm.ddd_upper_rate`; daarboven blijft de
  kamerfrequentie op de grens (geen Wenckebach of 2:1). Is de sinus trager dan de ingestelde frequentie, dan pacet DDD
  boezems en kamers. AV-synchronie in beide gevallen. VVI wordt geremd door een sneller escaperitme. AAI bij een
  AV-blok verandert de kamerfrequentie niet; de boezemspikes worden dan niet getekend.
- **A91** Het alarm "Ritmestoornis" zwijgt zolang de pacemaker het ritme bepaalt, zoals op een monitor met
  pacemakerdetectie.
- **A92** Losse P-toppen bij een AV-blok volgen de sinusfrequentie uit het model (met baroreflex en middelen); bij JET
  blijft de tekenconventie van 0,7 × de kamerfrequentie.
- **A93** Monitortegels: de waarden schalen mee met de hoogte van de tegel en de MAP staat met de PPV op een eigen
  regel (tekenconventie).

## Ronde 5 (overleg en team)

- **A94** Een collega kent alleen wat je in de SBAR zegt. De lezer herkent getallen bij vaste woorden: MAP, een
  bloeddruk als paar (bloeddruk, RR, tensie), hartfrequentie (HF, pols, frequentie), CVD, PAP, saturatie, drains en
  ademfrequentie. Een paar wordt een MAP volgens diastole + ⅓ × polsdruk. "AF" onder 100/min is de ademfrequentie;
  daarboven is het de kamerfrequentie bij boezemfibrilleren. Wat de lezer niet herkent, telt als niet gezegd.
- **A95** Kernwaarden per patiënt: MAP, hartfrequentie en saturatie. Daarbij komen de CVD of de PAP als die lijn er
  is, de drainproductie bij drains en de ademfrequentie bij spontane ademhaling. Ontbreekt er een, dan volgt een
  wedervraag zonder advies. Een saturatie die je "niet te meten" noemt, telt als genoemd.
- **A96** Een genoemde waarde is verkeerd als die verder van de monitor afligt dan de tolerantie uit het register
  (`team.report_tol_*`; voor drains relatief, met een ondergrens). Het antwoord volgt de genoemde waarde.
- **A97** Een voorstel wordt gewogen als de handeling die het zou betekenen:
  - een middel op de hoge dosis uit het register;
  - vocht als één bolus van het voorinstelvolume;
  - koelen of opwarmen vanaf de huidige temperatuur, in stappen tot `team.proposal_temp_max_c`;
  - pacen op de gebruikelijke frequentie of net boven de huidige (`team.proposal_overdrive_bpm`);
  - zuurstof aan de beademing als FiO2 1,0, en afbouwen tot kamerlucht;
  - hyperventileren als de huidige frequentie × `team.proposal_rr_rel`.

  Bezwaar als de casus dat als schadelijk telt, met wat er al gedaan is. Akkoord als het een verwachte handeling is,
  op welk niveau ook. Anders neutraal. Bij een schadelijke regel waar de richting zelf het punt is (`phone_always`, nu
  vullen in V4 en V6), geldt het bezwaar ongeacht de hoeveelheid. Afbouwen of stoppen beantwoordt de collega als
  afbouwen; loopt het middel niet, dan zegt de collega dat.
- **A98** Supervisor, chirurg, cardioloog en anesthesioloog oordelen over elk voorstel. De perfusionist oordeelt alleen
  over mechanische ondersteuning, de fysiotherapeut alleen over zuurstof en uitzuigen. De rest verwijzen zij naar de
  intensivist of de chirurg.
- **A99** Wie gevraagd wordt te komen, komt. Een collega komt ook uit zichzelf als het casusantwoord bij deze waarden
  dat zegt. Bij een stilstand komen alle artsen en de perfusionist; de fysiotherapeut wijst op het reanimatiesein.
- **A100** Hulp halen telt als verwachte handeling alleen als de collega genoeg wist om te helpen: een advies of een
  reanimatieantwoord, geen wedervraag.
- **A101** In elke casus dezelfde zes rollen, bij kinderen de kinderspecialist. Aankomsttijden komen uit het register
  (`team.delay_*`), tenzij de casus een eigen tijd heeft; de eigen tijden uit eerdere rondes zijn gebleven.
- **A102** Eén verpleegkundige werkt de opdrachten een voor een af, in de volgorde van opdragen. Bloed pakt zij op als
  het van de bloedbank komt; daarna heeft zij het `order.blood_handling_s` in handen. Een tweede verpleegkundige komt
  na `team.extra_nurse_s` en neemt de volgende opdracht van de lijst. Wijzigingen van dezelfde pomp houden hun
  volgorde.
- **A103** Intrekken kan zolang een opdracht niet gestart is. Een ingetrokken opdracht telt niet als behandeling en
  niet als schade.
- **A104** Re-exploratie op de OK start pas als de chirurg er is, ECMO pas als de perfusionist er is; zonder hen
  worden zij automatisch gebeld. Met de cardioloog aan bed is de echo klaar na `lab.delay_echo_bedside_s`.
- **A105** Het reanimatieteam geeft een bolus uit de reanimatiebox na `order.delay_rea_team_s`. De tijdwaker meldt na
  elke `arrest.check_interval_s` de ritmecontrole. De compressiekwaliteit verandert niet door het team.
- **A106** De algemene antwoorden per rol staan als tekst in de code, zonder getallen. Aan de beademing gaan de
  antwoorden van anesthesioloog en fysiotherapeut over de tube, houding en longfysiotherapie, ook bij aankomst.

## Ronde 5b (MDO als beslismoment)

- **A107** Het MDO is geen niveau. Er zijn drie niveaus; een bewaard MDO-niveau wordt specialist. De moeilijkheid komt
  van de casus: basis, of complex als de casus een gepland MDO-moment heeft (nu V4, V7 en K6). Het oude veld
  `difficulty.level` (basis, gevorderd, expert) staat niet meer op de kaart; `difficulty.parameters` blijft voor de
  patiëntvariatie (ronde 6).
- **A108** Een MDO is een overleg aan bed. Wie meedoet, staat aan bed en ziet de patiënt. Het team oordeelt daarom op
  de echte toestand van dat moment (ook de saturatie als de meter geen signaal heeft), niet alleen op wat de cursist
  zegt. De onderbouwing telt niet mee in het oordeel; de debrief toont welke overwegingen ze noemt.
- **A109** In elke casus dezelfde zes opties: geen ingreep nu, re-exploratie op de OK, IABP, VA-ECMO, reïntubatie en
  een definitieve pacemaker. Reïntubatie kan alleen bij spontane ademhaling.
- **A110** Het geplande MDO komt op `mdo.moment.at_s`, of eerder als de casus anders gestabiliseerd zou eindigen. Het
  komt niet tijdens een stilstand. Een gepland MDO dat niet gehouden is, houdt de casus open. Een overleg dat de
  cursist in een complexe casus eerder zelf bijeenroept, neemt de plaats in van het geplande, met dezelfde rollen.
- **A111** Zelf bijeengeroepen begint het overleg als de supervisor en de chirurg er zijn; hun aankomst volgt de
  gewone aankomsttijden.
- **A112** In de app staat de klok stil zolang een MDO open is, zoals in het belvenster. Het voorstel kost één stap
  (1 s); wat besloten is, start daarna.
- **A113** Het oordeel van het team: de eerste regel van de casus voor die optie waarvan de voorwaarden gelden;
  anders de algemene regels:
  - re-exploratie bij een pericarddruk vanaf `team.mdo_tamponade_mmhg` of een drainproductie vanaf
    `team.mdo_bleed_ml_kg_h`, als er nog geen re-exploratie is aangevraagd;
  - reïntubatie bij een saturatie onder `team.mdo_reintubate_spo2_pct` met high flow of CPAP vanaf
    `team.mdo_reintubate_fio2`, of onder `team.mdo_reintubate_spo2_severe_pct`;
  - geen ingreep als geen andere optie nodig is;
  - verder "geen reden", met een vraag naar de onderbouwing.

  Neemt het team een voorstel niet over, dan kiest het zelf de eerste optie die nodig is, in de voorkeursvolgorde van
  de casus en daarna re-exploratie, reïntubatie, IABP, VA-ECMO. Is niets nodig, dan geen ingreep. Kan dat ook niet
  (K6 zonder pacing), dan valt er geen besluit.
- **A114** Een besluit wordt uitgevoerd als handeling van het team, niet als handeling van de cursist. Het staat niet
  in de runlog maar volgt bij een replay uit de toestand. Verwachte handelingen tellen het MDO via een eigen
  matchtype (`mdo`, met `choice` en `defensible`).
- **A115** De regels per casus (V4, V7, K6, K1) zijn placeholders van de bouwer: de drempels voor CI, ScvO2,
  drainproductie, stolling en pacing in `content/scenarios/*.json` (veld `mdo`), en de teksten van het team.


## Ronde 6 (fysiologie en register per patiënt)

- **A116** Een patiëntnummer bepaalt de patiënt: 0 is de standaardpatiënt (de casus zoals beschreven, ook in de
  voorbeeldruns en de tests), elk ander nummer trekt de variatielijst en de ernst van het beloop. Een start uit de
  lijst geeft standaard een nieuw nummer (1–9999); een directe link naar een casus (`#/ic/V2`) start de
  standaardpatiënt. Een patiënt met een nummer heeft ook eigen meetruis, labspreiding en kansgebeurtenissen (zoals een
  schok die wel of niet aanslaat). Een nummer hoort bij een scenarioversie: na een wijziging van de variatielijst kan
  hetzelfde nummer een andere patiënt geven.
- **A117** Kalibratievragenlijst: een eenheid erytrocyten is 275 mL, een eenheid trombocyten (volwassen dosis) 300 mL.
  Vrije aanname van de bouwer; het model rekent met volume en concentratie (`blood.*`).
- **A118** Vergelijken met de antwoorden: zonder laag en hoog geldt als breedte de helft van het typische antwoord;
  voor tijden minstens 1 minuut. De toets is geslaagd als minstens 5 van de 7 toetsvragen tussen laag en hoog vallen
  (`docs/kalibratie/R6-vooraf-vastgelegd.md`).
- **A119** Trekken: een symmetrische driehoeksverdeling rond de waarde van de casus (meestal dicht bij typisch, zelden
  aan de rand). De ruimte is `spread` maal de ruimte die het populatiebereik aan die kant laat, relatief aan de
  registerwaarde. Zo blijft een casuswaarde buiten het populatiebereik (K1: reactieve longvaten) haar betekenis houden.
- **A120** De ernst van het beloop is één factor per patiënt (1 ± spreiding) over de genoemde gebeurtenissen van de
  tijdlijn: snelheden en hoeveelheden (bloeding, verlies, verschuiving, shunt) lineair, vermenigvuldigers (SVR, PVR,
  contractiliteit, gevoeligheid voor vasopressoren) op hun logschaal (waarde^factor, zodat ze positief blijven).
  Temperatuur en de doorgankelijkheid van een drain schalen niet mee.
- **A121** Ritmefrequenties in de tijdlijn (AF 176/min, JET 205/min, het tragere ontsnappingsritme in K6) variëren
  nog niet. Wel variëren de kans op een geslaagde cardioversie of schok, het effect van amiodaron en koelen, en het
  eerste ontsnappingsritme bij AV-blok.
- **A122** Gemeten zijn de startwaarden die je aan bed of met een onderzoek meet (hartfrequentie, bloeddruk, CVD, LAP,
  PAP, CI, Hb; register: `measurable`). Een getrokken startwaarde blijft gemeten: je ziet haar op de monitor.
  Geschat zijn populatiewaarden en waarden die de casus voor dit soort patiënt vastzet (zoals `hemo.beta_lv`).
  Onbekend is wat per patiënt verschilt en voor de run getrokken is.
- **A123** Tijdens het spelen blijven de namen en waarden van wat onbekend is verborgen (tabblad Patiënt,
  herkomstvenster): de namen verklappen het probleem en een clinicus kent ze ook niet. Na afloop tonen debrief en
  review alles.
- **A124** De spreidingen per casus (`scripts/dev/ronde6_content.py`) zijn placeholders van de bouwer: startbeeld
  (hartfrequentie 0,25, MAP 0,3), baroreflex 0,5, en per casus 0,3–0,5 voor wat het probleem bepaalt; de ernst van
  het beloop 0,15–0,2. Ronde 6b stelt ze voor V2 en V7 bij met de laag–hoog-antwoorden van clinici.
- **A125** K7 telt als gestabiliseerd bij een hartfrequentie tot 190/min (naast MAP en CI). Met patiëntvariatie bleek
  een schadelijke run met hoge dosis adrenaline en een JET op 220/min anders als gestabiliseerd te tellen.
- **A126** Robuustheid: met de voorbeeldruns plus bijsturen van de hoofdbehandeling (meer vocht in V1, noradrenaline
  ophogen in V3, dobutamine ophogen in V4, en in V8 schokken met compressies en na drie schokken amiodaron en een
  resternotomie) stabiliseert elke patiënt van de testset (12 nummers). Zonder bijsturen lukt dat niet bij elke
  patiënt; dat is de bedoeling: een andere patiënt vraagt een andere dosis.
- **A127** Actief koelen of opwarmen bereikt een nieuw doel in `temp.target_ramp_s` (1500 s). Die tijd leende eerder
  de duur van een re-exploratie. De afname van de schokkans door ischemie (0,5) stond in de code en staat nu in het
  register (`rhythm.shock_ischemia_loss`). Beide zonder gedragsverandering.

## Ronde 7 (OK-basis: naald en weefsel)

- **A128** Het krachtmodel van één steek volgt in zijn opbouw Okamura et al. 2004 (een veer van de tweede orde vóór het
  prikken, daarna snijden aan de punt plus wrijving langs de naald) en Jackson & Çavuşoğlu 2012 (wrijving, compressie
  door wat de naald buiten zijn eigen boog wegveegt, snijden). De getallen zijn placeholders van de bouwer voor een
  siliconen oefenkussen van 4 mm: k1 0,8 N/mm, k2 0,5 N/mm², prikkracht 0,6 N, snijden 0,3 N, wrijving 0,03 N/mm.
  Niets daarvan is gemeten; het protocol `docs/kalibratie/R7-oefenkussen.md` is bedoeld om ze te meten.
- **A129** Een schuinere punt heeft meer kracht nodig om te prikken: F_prik / sin(hoek). Dat is een aanname van de
  bouwer, niet uit een bron (een schuine punt drukt met de flank van de punt). Onder de griphoek (25°) grijpt de punt
  niet en glijdt hij weg. Gevolg op het zachte standaardkussen: met het naaldcentrum hoger dan ongeveer 2,8 mm boven
  het oppervlak (insteek vlakker dan ongeveer 45°) glijdt een hap weg in plaats van te prikken, omdat de boog
  vlakker wordt terwijl het kussen indeukt. Op een stevig kussen prikt dezelfde hap wel.
- **A130** De naald wordt op positie gestuurd, niet op kracht. De kracht vóór het prikken hangt af van hoe diep de punt
  onder het onvervormde oppervlak zit. Het kussen geeft mee zodra de kracht de drempel bereikt; de gemelde prikkracht
  en indrukking zijn die van de drempel, niet van een beeld later. Uitsteken vraagt 0,8 × de insteekdrempel bij
  dezelfde hoek: twee pieken zoals bij Frick et al. 2001, de verhouding is een aanname.
- **A131** Zijwaartse belasting = 1,5 N/mm × de afstand van een gat tot de naaldcirkel, alleen voor gaten waar de naald
  op dat moment doorheen gaat. Jackson & Çavuşoğlu rekenen met het weggeveegde oppervlak over de hele naald in het
  weefsel; hier telt het gat aan het oppervlak, omdat het weefsel daar scheurt. Scheurgrens 3,5 N, de orde van
  grootte van de doorscheurkracht in kunsthuid (Potter et al. 2025): een gat scheurt bij 2,3 mm afwijking. Een
  gescheurd gat is een spleet; binnen de spleet is er geen weerstand.
- **A132** Contactpunten en gaten liggen waar de eigen boog van de naald het oppervlak snijdt, vlak achter de punt. Dat
  maakt ze onafhankelijk van de beeldsnelheid en van de stapgrootte van wiel of controller.
- **A133** Terugtrekken door het insteekgat kost geen prikkracht en geeft geen zijwaartse belasting, alleen wrijving. Het
  telt, zoals sinds ronde 1, als fout "teruggetrokken": een gat zonder steek. Opnieuw insteken in een bestaand gat
  vraagt geen prik.
- **A134** Een hap aan één kant of een te oppervlakkige hap is fysiek een echte hap (twee gaten, draad erdoor), maar
  geen steek. De simulator haalt de draad weg als de naald eruit is (of met spatie) en geeft een nieuwe naald. Een punt
  die dieper gaat dan het kussen dik is, telt als fout "door het kussen" (in een vaatwand een steek door de
  achterwand); de onderlaag remt de naald in het model niet af.
- **A135** Draad: sleepkracht 0,3 N plus 0,01 N per mm/s doortreksnelheid. De snelheid is de enige maat voor hoe hard
  er getrokken wordt: muis en controller meten geen kracht. Om de rand van het uitsteekgat geldt de kaapstaanformule
  (µ = 0,3); de weefselbrug draagt |T_uit·u − T_in·t|. Boven 3,5 N snijdt de draad door: wijst de belasting binnen 60°
  naar de wond, dan is de steek verloren, anders scheurt het uitsteekgat 1 mm uit (één keer per episode). Langzaam
  "zagen" onder de doorsnijgrens zit niet in het model.
- **A136** Verbleken is zichtbaar vanaf de helft van de verbleekgrens (1,0 N) en vol bij anderhalf keer die grens.
  Zichtbaar meeslepen is begrensd op 3 mm, de wondrand onder de draad op 1,5 mm. Dat is alleen beeld.
- **A137** Desktopbediening: de naald beweegt alleen met ingedrukte muisknop (slepen), zodat een stilstaande of
  zwervende muis de naald niet zijwaarts door het weefsel duwt. Het wiel draait 6° per klik; de naald volgt met ten
  hoogste 120°/s. De loep vergroot 2,5 keer (een keuze van de bouwer).
- **A138** De punten van de vergelijkingstabel (insteekhoeken 90°, 60°, 45°, 30° en 20°; doortrekhoeken 0–180°;
  20 en 100 mm/s) zijn ontwerppunten van het meetprotocol, geen klinische waarden.


## Ronde 8 (steken in de mitralisannulus)

- **A139** De oefenannulus is volwassen: de maten komen uit een volwassen tutorial (via de procedurekaart) en uit
  literatuur bij volwassenen. In het register (`mv.json`) staat de populatie op "alle", net als bij het oefenkussen,
  omdat de OK-taak niet per patiëntprofiel wordt opgelost; met "volwassene" zou een kinderprofiel stil op de volwassen
  waarden terugvallen. De groepstitel en de app zeggen dat het om een volwassen oefenannulus gaat (V85).
- **A140** De annulus ligt plat in één vlak: de atriumbodem rond de klep is op dat vlak gelegd; de echte annulus is
  zadelvormig. De aanhechting van de bladen is een D: twee halve ellipsen op een gemeenschappelijke intercommissurale
  as (31 mm), met een septolaterale afstand van 0,75 × die as, 40 % anterieur en 60 % posterieur. Bij 35 % anterieur
  is de hoek bij de commissuren zo scherp dat een hap van ongeveer 10 mm daar niet in de band kan blijven. De bladen
  sluiten langs een boog van commissuur tot commissuur die in het midden een kwart van de posterieure diepte zakt; dat
  bepaalt alleen het beeld en de middens van de bladen.
- **A141** De trigona liggen 5 mm (langs de aanhechting) van de commissuren richting anterieur; de kaart zegt "enkele
  millimeters".
- **A142** Het beeld is het zicht van de chirurg door een linker atriotomie: anterieur boven, de anterolaterale
  commissuur links, de posteromediale rechts. De kaart noemt de oriëntatie niet (V86). "Tegen de klok in" en de
  klokstanden in de debrief gelden in dit beeld (anterieur 12 uur, anterolaterale commissuur 9 uur), afgerond op hele
  uren.
- **A143** De band: de insteek ligt 1 mm van de aanhechting anterieur, bij de trigona en binnen 5 mm (langs de
  aanhechting) van een commissuur, en 2 mm posterieur, met ± 1 mm. De zone rond de commissuren is een aanname bij "de
  derde steek met dezelfde zorg als bij het linker trigonum" en "bij het rechter trigonum weer dicht bij de
  aanhechting" (V92). De band hoort bij de plek van de insteek; de uitsteek mag niet in het blad en niet verder dan de
  bovengrens. Afstanden worden beoordeeld op de 0,1 mm die de cursist ziet. Een hap moet minstens zo diep zijn als op
  het kussen.
- **A144** "Naaldpunt naar de ventrikelholte" is in het model: de bodem van de hap ligt binnenwaarts van de insteek,
  onder de aanhechting richting de ventrikel. Kantelen van het naaldvlak brengt de bodem naar binnen of naar buiten.
  Een rechte hap langs een gebogen annulus ligt door de kromming al iets binnenwaarts. De "kleine hoek van ongeveer
  10°" posterieur is niet als regel ingebouwd (V88).
- **A145** De risicostructuren zijn buizen langs de annulus onder het oppervlak, op een afstand van de aanhechting en
  onder een hoek met het oppervlak uit het register. De circumflexa ligt op 3 mm van het linker trigonum tot net
  voorbij de anterolaterale commissuur en buigt daarna langs de posterieure annulus af tot 8 mm. De sinus coronarius
  ligt langs de posterieure annulus op 5 mm; "ongeveer 5 mm boven het annulusvlak" (de kaart) ligt in het platte model
  langs de atriumwand naar buiten, achter de wand en dus onder het oppervlak. Het geleidingsweefsel ligt aan
  weerszijden van het rechter trigonum op 4 mm, zo gekozen dat de leerboeksteek het spaart. De aortaklep ligt onder de
  anterieure annulus tussen de trigona op 6 mm. Uitgestrektheid, stralen en hoeken zijn aannames; één anatomie, zonder
  variatie in dominantie.
- **A146** Een structuur is geraakt zodra een punt van het naaldlijf in de buis komt; krap is dichter dan 1 mm.
  Geraakt blijft geraakt, ook als de hap wordt teruggetrokken of niet telt. Het gevolg (circumflexa: ischemie van de
  laterale wand en ritmestoornissen; geleidingsweefsel: AV-blok; sinus coronarius: bloeding; aortaklep:
  aortaklepinsufficiëntie) staat in het logboek en de debrief; de koppeling met de IC volgt later. Een structuur geeft
  geen weerstand.
- **A147** Het atriumweefsel gedraagt zich als het oefenkussen van ronde 7 (stijfheid, prikkracht, wrijving,
  scheurgrens), alleen 12 mm dik in plaats van 4 mm. Blad, annulus en atriumwand verschillen in het model nog niet.
- **A148** Naald voor de annulus: straal 6 mm, halve cirkel. Een hap dieper dan de straal trekt bij een vast
  draaicentrum het einde van de naald door het weefsel en telt als schachtcontact.
- **A149** Zes steken posterieur naast de twee trigonumsteken; de taak sluit na acht steken of met "Rij afronden". De
  steekafstand is de booglengte langs de aanhechting tussen de middens van opeenvolgende posterieure steken; het doel
  is "gelijkmatig", zonder getal (V89).
- **A150** Desktopbediening voor de annulus: A/D draaien het naaldvlak om de verticale as en R/F kantelen de boog naar
  de ventrikel of naar buiten, 2° per toets; L legt het naaldvlak langs de annulus, nog eens drukken keert de
  richting om met dezelfde kanteling. Een nieuwe naald begint recht. De uitlezing van plek, afstand tot de aanhechting
  en kanteling is een hulp voor de desktop (V91). De loep volgt de naald als die binnen 8 mm van de aanhechting is, in
  stappen van 4 mm en niet tijdens het slepen.
- **A151** Landmarks: binnen 3 mm van de echte plek is goed. De middens van de bladen liggen halverwege tussen de
  aanhechting en de sluitlijn op de as tussen anterieur en posterieur. De tijd van de taak begint na de landmarks,
  met de ruisvloermeting.
- **A152** Na een annulussteek gaan beide draadeinden naar de rand van het veld, afwisselend wit en gekleurd, in de
  volgorde van de steken (de kaart); alleen beeld. Er wordt geen knoop gelegd.


## Ronde 8b (vrij oefenen in de OK)

- **A153** De stappen van een wat als (1 mm, 10°) zijn een keuze van de bouwer om naast elkaar te zien, geen klinische
  waarden (V94).
- **A154** Een wat als verschuift of kantelt de eigen beweging van één steek: elke stand van de naald vanaf de laatste
  nieuwe naald vóór die steek tot de steek klaar was. Verschuiven gaat 1 mm langs de naar buiten wijzende normaal van
  de annulus op het midden van de steek (naar buiten of naar de aanhechting), of 1 mm omlaag of omhoog. Kantelen draait
  het naaldvlak 10° om zijn horizontale as, naar de ventrikel of naar buiten, zoals de toetsen R en F. Wat de cursist
  met de hand anders zou doen (een andere aanloop, een andere draaisnelheid) zit er niet in. Mislukte happen vóór de
  laatste nieuwe naald blijven zoals ze waren.
- **A155** Opnieuw vanaf steek k zet de poging terug tot vlak na steek k − 1 (bij steek 1: na de ruisvloer en de
  landmarks). Mislukte happen bij steek k vervallen mee; de taaktijd loopt door vanaf dat moment. Alleen de direct
  vorige poging blijft bewaard voor de vergelijking (V95).
- **A156** Naspelen gebruikt de vastgelegde duur van elke beeldstap. De fysica en de taak hebben geen andere bron van
  verandering (geen toeval, geen klok), dus dezelfde invoer geeft dezelfde poging. Na het afronden doet de spatie
  niets meer; eerder kon die nog een steek afmaken.
- **A157** Krap (dichter dan 1 mm bij een risicostructuur) wordt, net als de band, beoordeeld op de 0,1 mm die de
  cursist ziet.

## Ronde 9 (naald en naaldvoerder)

- **A158** De naald is de draad maal één verhouding naald:draad dik (2,2), voor alle naalden van de set. Sergeant et
  al. (2016) noemen 2,06 en 2,41 voor standaard polypropyleendraden en 1,84 voor een verlaagde verhouding; per naald
  verschilt het in werkelijkheid.
- **A159** De kussenwaarden van ronde 7 (prikkracht, snijkracht, wrijving) gelden voor de oefennaald van ronde 7 zoals
  die getekend werd, 0,44 mm dik. Prikken en snijden groeien met de dikte tot de macht 1,46 (een fit op Jiang et al.
  2014: rechte naalden van 0,7 tot 3,2 mm met een schuine punt in een PVA-fantoom; hechtnaalden zijn dunner en rond,
  dus een extrapolatie), de wrijving evenredig met de dikte.
- **A160** De draad breekt bij de USP-ondergrens van de knoopsterkte (klasse I, steriel); de echte breukkracht ligt
  doorgaans hoger, zeker zonder knoop. De doorsnijgrens groeit met de draaddikte tot de macht 0,27 (fit op Potter et al.
  2025, nylon 5-0 tot 3-0; daarbuiten extrapolatie), met 5-0 als referentie voor de waarde van ronde 7. De sleepkracht
  van de draad is evenredig met zijn dikte; gevlochten polyester sleept 1,5 keer zoveel als polypropyleen.
- **A161** Een omgekeerd snijdende punt: prikkracht 0,89 keer die van een ronde punt (Maloney et al. 2025, kraakbeen),
  doorsnij- en scheurgrens 0,92 keer (Potter et al. 2025, kunsthuid), een twee keer zo breed gat (Jeong et al. 2026:
  twee keer zoveel schade in de dermis, gelezen als een twee keer zo breed gat). Een ronde naald met snijpunt zit niet
  in de set: geen gegevens gevonden.
- **A162** De naaldvoerder: kaken van 1,0 mm breed (langs de naald), 0,8 mm dik en 8 mm lang, schacht 2,5 mm. Kaken
  mogen het weefsel tot 0,5 mm indrukken zonder dat het als fout telt; een lichte aanraking hoort bij het uitkomen van
  de punt. Alleen de kaken tellen als contact, niet de schacht.
- **A163** De naaldvoerder pakt de naald niet binnen 0,5 mm van de punt (de punt zelf, die bot wordt), en niet voorbij
  het eind bij de draad.
- **A164** Bij desktopbediening draait de pols om een as evenwijdig aan de naaldvoerder door het middelpunt van de
  naaldboog: de onderarm staat op het middelpunt van de naald gericht. Loodrecht geladen volgt de naald zo zijn boog
  (zoals de procedurekaart zegt); schuin geladen kantelt dezelfde draaiing het naaldvlak. In VR bepaalt de echte hand
  de beweging. Het draaibereik van de pols zit er nog niet in.
- **A165** Bij wat als (ronde 8b) kan een greep van de cursist na het verschuiven van de beweging in het weefsel vallen;
  dan pakt de naaldvoerder op de dichtstbijzijnde vrije plek van de naald.
- **A166** De naaldvoerder komt van de kant van het naaldvlak waar hij naar de hand oploopt of vlak ligt. Die kant
  wordt gekozen zolang de naald vrij is en blijft gelijk zolang de naald in het weefsel zit; bij opnieuw pakken wordt
  hij opnieuw gekozen.
- **A167** De standaardnaalden. Op het kussen polypropyleen 5-0 op een halve cirkel van 13 mm: die past bij de hap van
  ronde 7 (3,5 mm aan elke kant, zo'n 2 mm diep in een kussen van 4 mm); een grotere naald komt in dit dunne kussen
  vlakker binnen. Bij de annulus gevlochten polyester 2-0 op een halve cirkel van 18,8 mm, de maat van ronde 8. De
  lengtes van de set (9,4, 13, 17, 18,8 en 26 mm) zijn generieke aannames, geen maten van een fabrikant.
- **A168** Een losgelaten naald die helemaal in het weefsel zit, is niet meer te pakken. De simulator meldt dat; de
  spatie haalt hem eruit, de hap telt niet en het telt als fout.
- **A169** Het stilstaande pincet van eerdere rondes wordt met een naald uit de set niet getekend, tot het in ronde 10
  werkt.

## Ronde 6b-A (IC-spoor: wat zonder vragenlijst kan)

Subdoel 6b-A.1: modelcoëfficiënten die als getal in de engine stonden, staan nu in het register. De waarden zijn
ongewijzigd (het gedrag is bit voor bit gelijk aan de nulmeting); de bron is overal "eigen modelkeuze, geen bron
gecontroleerd", met vertrouwen laag.

- **A400** VA-ECMO verlaagt de CVD met de helft van ECMO-flow maal veneuze weerstand (`ecmo.cvp_drain_fraction` 0,5).
  Zonder pols is de perfusie-index de helft van de flow ten opzichte van de uitgangsoutput
  (`arrest.perfusion_index_rel` 0,5). Tijdens borstcompressies is de polsdruk in de longslagader een derde van de
  systemische (`arrest.cpr_pp_systemic_to_pa` 3). Alle drie vormkeuzes van het model, niet gemeten.
- **A401** Tijdens reanimatie zonder beveiligde luchtweg beademt het team met de ballon met 10 per minuut, bij elke
  leeftijd (`arrest.cpr_bag_rr`). Nog niet tegen de reanimatierichtlijnen nagelezen (V300).
- **A402** Bij een ischemische stilstand telt een volwassene als "lage vulling" (PEA in plaats van VF) als de CVD meer
  dan 2 mmHg onder de uitgangswaarde ligt (`arrest.lowfill_cvp_drop_mmhg`). Een kind gaat in asystolie in plaats van
  PEA onder een frequentie van 60 per minuut (`arrest.child_brady_hr`); dat laatste is nog niet tegen de
  kinderreanimatierichtlijn nagelezen (V301).
- **A403** Het polsdeficit bij AF groeit met het kwadraat van de kamerfrequentie ten opzichte van 100 per minuut
  (`rhythm.af_deficit_ref_rate`), begrensd tussen 0,5 en 3 keer de basiswaarde (`rhythm.af_deficit_min`,
  `rhythm.af_deficit_max`). De kwadratische vorm staat nog in de code (zie het verslag).
- **A404** Na een resternotomie op de IC is de bloeding onder controle na de helft van de duur van een re-exploratie
  (`reexpl.control_fraction` 0,5).
- **A405** Vanaf een spierverslapping van 0,5 ademt een patiënt zonder beademing niet meer zelf (`par.apnea_threshold`).
  Loopt er geen stilstand, dan daalt de alveolaire zuurstof alsof de apneu 60 s duurt (`vent.apnea_default_s`): een
  vaste waarde, geen tijd die meeloopt met de werkelijke duur van de apneu.
- **A406** Het stollingstekort per bestanddeel is ten hoogste 1,5 keer het tekort bij de kritische waarde
  (`coag.deficit_cap`); de bloeddruk versterkt de bloeding ten hoogste 1,5 keer (`bleed.pressure_drive_cap`). Bij een
  hoge frequentie blijft ten minste een tiende van de hartcyclus over voor de diastole (`hemo.dia_frac_min`).
- **A407** Het apneualarm gaat af onder een ademfrequentie van 3 per minuut (`alarm.apnea_rr`). De meetruis van de
  veneuze pO2 is de helft van die van de arteriële (`lab.noise_pvo2_rel`). Onder een doorgankelijkheid van 0,5 ziet het
  onderzoek stolsels in de drains (`interp.drain_clotted_patency`).
- **A408** De echo toont waarden binnen vaste grenzen: relatieve vulling 0,3–3 (`echo.fill_min`, `echo.fill_max`),
  ejectiefractie 10–80 % (`echo.ef_min`, `echo.ef_max`), contractiliteit voor de TAPSE 0,2–1,6
  (`echo.contractility_min`, `echo.contractility_max`), ademvariatie van de vena cava 5–60 % (`echo.vci_var_min`,
  `echo.vci_var_max`) en pericardvocht tot 40 mm (`echo.effusion_max_mm`). Het zijn weergavegrenzen, geen normaalwaarden.
- **A414** Een afbouwende VA-ECMO telt onder 0,05 L/min als uit (`ecmo.off_flow_lpm`). Een nieuwe start wacht daarna
  opnieuw de volledige opzettijd. Dat is een zichtbaar gevolg (review R6b-A.1, B4) en daarom een registerwaarde, geen
  numerieke grens.
- **A415** In het meezuigen van kamerlucht bij high flow is de piekinspiratoire flow ten minste 1 L/min
  (`o2dev.pif_min_lpm`). Bij een neonaat met een lagere eigen piekvraag verdunt die grens de ingeademde zuurstof
  (review B4: ingestelde fractie 1 bij 0,5 L/min geeft 0,605).
- **A416** Een bloedgasuitslag toont geen pO2 onder 1 mmHg, arterieel en veneus (`lab.po2_report_min_mmhg`).
- **A417** Het polsdeficit bij AF groeit met de kamerfrequentie tot de macht 2 (`rhythm.af_deficit_exponent`); bij
  exponent 1 is de slagvolumefactor bij 150/min 0,68 in plaats van 0,62 (review B4). Dit vervangt de opmerking in
  A403 dat de kwadratische vorm in de code staat.
- **A409** Bij neonaat en zuigeling vertraagt de baroreflex het hart minder dan hij het versnelt: de grens voor
  vertragen is 0,2 (neonaat) en 0,25 (zuigeling), voor versnellen blijft hij 0,35 en 0,4 (`baro.a_hr_down` naast
  `baro.a_hr`). Bij kind en volwassene zijn beide grenzen gelijk, zodat hun gedrag niet verandert. Zo versnelt een
  adrenalinebolus bovenop een lopende adrenaline-infusie (K6) het hart in de eerste minuten (V52), en blijft de
  versnelling bij bloedverlies gelijk. Gepland was een tragere reflex (`baro.tau_hr`); dat verschoof de daling alleen
  in de tijd (zie het verslag).
- **A410** Amiodaron vertraagt de sinusknoop met een eigen effect (`drug.amiodaron.sinus_rate.emax` −0,3,
  `drug.amiodaron.sinus_rate.ec50` 4 mg/kg, `drug.amiodaron.sinus_rate.hill` 1): na 5 mg/kg ongeveer 9 % lager na
  15 minuten. Het effect raakt alleen de sinusknoop; bij AF en JET blijft het bestaande effect gelijk. De AV-geleiding
  is niet gemodelleerd (V51).
- **A411** DDD boven de bovengrens: tussen de bovengrens en het 2:1-punt blijft de kamerfrequentie op de bovengrens
  (pacemaker-Wenckebach, als gemiddelde, zonder slag-voor-slagpatroon) en verdwijnt de atriumbijdrage geleidelijk. Vanaf
  het 2:1-punt (60000 gedeeld door `pacing.ddd_tarp_ms`) is de kamerfrequentie de helft van de sinusfrequentie, niet
  lager dan de ingestelde frequentie. TARP 250, 270, 300 en 400 ms (neonaat, zuigeling, kind, volwassene), dus 2:1
  vanaf 240, 222, 200 en 150/min (V53).
- **A412** V7 warmt passief op met 0,5 °C per uur (`temp.passive_rewarm_c_per_h`) tot 36,8 °C (in de casus:
  `passiveRewarmToC`). Een opwarm- of koelhandeling vervangt dat. Alleen V7 zet dit aan; de andere casussen
  veranderen niet (V76).
- **A413** De modelvoorspelling van de vragenlijst R6-1 is op 28 november 2026 opnieuw vastgelegd
  (`docs/kalibratie/R6-modelvoorspelling-v2.json`), omdat passief opwarmen in V7 het model veranderde voordat iemand
  de vragenlijst had ingevuld of gezien. De eerste vastlegging blijft ongewijzigd staan en is gemarkeerd als vervangen.
- **A418** De kleinere grens voor vertragen bij neonaat en zuigeling (`baro.a_hr_down` 0,20 en 0,25; versnellen blijft
  0,35 en 0,40, A409) werkt niet alleen na een adrenalinebolus, maar bij elke bloeddruk boven het instelpunt. Bij een
  zuigeling met SVR ×1,5 ligt de frequentie 8/min hoger na 10 s en ook na 10 minuten nog 6/min (ongeveer 5 %) dan met
  de oude grens; bij de neonaat 7/min. Bij bloedverlies (versnellen) verandert niets. Gekozen boven een tragere reflex
  (`baro.tau_hr`, zoals de criteria eerst zeiden): die verschoof bij K6 de daling alleen in de tijd (τ 20–60 s: na 1–2
  minuten weer gelijk of lager). Of jonge kinderen bij een drukstijging werkelijk minder reflexvertraging hebben, is niet
  tegen een bron gelegd (V308). Review R6b-A.2.

## Ronde 10.0 (herstel na de review van R2.9)

- **A200** De kaken van de naaldvoerder stuiten op de grens die tot R2.9 de foutgrens was (0,5 mm, `naaldvoerder.contact_mm`).
  Een beweging die ze dieper zou brengen, wordt gevolgd tot de grens; de weg van de vorige naar de gevraagde stand wordt
  afgelopen in stappen van hooguit 1° en 0,25 mm en de stuitstand door halveren gevonden. Het bereiken van de grens is
  één fout per keer; een nieuwe keer begint pas als de kaken tot onder 80 % van de grens terug zijn. De kracht van de
  kaken volgt de formule van het kussen onder de naaldpunt; een stompe bek is in het echt stijver.
- **A201** De belasting van het weefsel wordt per bron bijgehouden (punt bij het indrukken, punt bij het uitsteken,
  zijwaarts, draad, naaldlijf, kaken), in het beeld waarin ze ontstaat. "Grootste zijwaartse belasting en
  draadbelasting" houdt de betekenis van de maat van ronde 7. De debrief noemt een bron vanaf 0,005 N.
- **A202** Een losgelaten naald is te pakken, niet te pakken met deze bek en deze laadhoek (er steekt een stuk uit), of
  helemaal in het weefsel (geen punt van de naald boven het oppervlak). De laatste twee tellen apart als fout; in beide
  haalt spatie de naald eruit. Dit vervangt A168 voor het geval dat er nog een stuk uitsteekt.
- **A203** Met een naald uit de set wordt een bestaand gat hergebruikt waar de naald de opening overlapt: dichterbij dan
  de halve gatbreedte plus de halve naalddikte. Weefsel dat een punt naar een gat toe leidt, is niet gemodelleerd.
  Terugtrekken langs het eigen kanaal en opnieuw insteken door het uitsteekgat houden de zoekstraal van ronde 7. Zonder
  naald uit de set (gaten zonder breedte) geldt overal die zoekstraal. Gaten die elkaar bijna raken, vloeien niet samen.
- **A204** Bij het doorhalen wordt de beweging tussen twee beelden gevolgd in deelstappen van hooguit 0,25 mm en 1/240 s,
  met de draadaanzet in een rechte lijn. Van de twee grenzen (sterkte van de draad, doorsnijgrens) telt degene die langs
  die lijn het eerst wordt bereikt, met de belasting van dat moment. Worden beide exact tegelijk bereikt, dan telt de
  grens die aan het eind van de deelstap het verst is overschreden. Zolang de draadaanzet nog in het uitsteekgat zit,
  ligt de draad in het kanaal, zonder bocht om de rand. Het paneel toont de grootste belasting van het beeld.
- **A205** Twee beoordelingsregels die in de code stonden, staan met dezelfde waarde in het register: 12° van de boog bij
  de punt mag het weefsel raken zonder schachtcontact, en doorsnijden kost de steek als de belasting binnen 60° naar de
  wond wijst. Het debriefdoel voor het laden volgt de standaardlading uit het register. Alle placeholder.
- **A206** Elke export noemt de versie van de OK-fysica (`ok-10.0`). Een export zonder versie of met een andere versie
  speelt af met de melding dat de uitkomst kan verschillen; parameters die hij nog niet heeft, komen uit het register.
- **A213** (review R10.0, B1) De kaakgrens geldt ook tijdens de ruisvloermeting. Van de eerste stand van de hand is niet
  bekend waar ze vandaan komt: staan de kaken daarin dieper dan de grens, dan wordt de naald recht omhoog gezet tot ze
  op de grens staan. In het beeld waarin de punt prikt, heeft de naaldvoerder de zijde van de toegepaste stand; daarna
  blijft die zijde tot de naald uit het weefsel is.
- **A214** (B4) Het raakpunt van de punt met het oppervlak ligt waar de punt het oppervlak kruiste op de weg van de stand
  van het vorige beeld naar deze, met middelpunt en hoeken in een rechte lijn daartussen; gezocht in stappen van
  hooguit 1° en 0,25 mm en dan door halveren. Voor een naald die om een vast middelpunt draait, is dat de plek waar zijn
  eigen boog het oppervlak kruist.
- **A215** (B5; vervangt in A203 de zin over terugtrekken en het uitsteekgat) Een gat waar de naald in steekt, gaat met de
  naald mee; het weefsel draagt daarvoor de zijwaartse belasting (stijfheid maal de afstand van het gat tot de naald) en
  scheurt boven de scheurgrens. Een punt maakt alleen een gat met zijn punt voorop. Komt hij van onderen boven, dan is
  dat een uitsteek als hij omhoog wijst en voorop gaat (ook het optillen van het weefsel loopt alleen dan uit op een
  uitsteek). Anders verlaat de naald het weefsel door het insteekgat, waar hij dat gat ook houdt; zo ook als de hele naald
  boven het weefsel ligt. Ligt de zijwaartse belasting op dat moment boven de scheurgrens, dan scheurt het gat uit. Boven
  het oppervlak gaat de punt alleen terug door het uitsteekgat als hij het overlapt waar de naald het houdt (halve
  gatbreedte plus halve naalddikte; zonder naald uit de set 1 mm), en dan vervalt de uitsteek. Hoe ver echt weefsel een
  gat laat meetrekken voordat de naald zich een nieuwe weg snijdt, is niet gemeten (V208).
- **A216** (B2; aanvulling op A202) Spatie haalt een losgelaten naald die niet te pakken is ook na de uitsteek weg, zonder
  steek. De snelkoppeling staat voor een beweging die de cursist met dit instrument kan maken; een punt die te kort
  uitsteekt voor de bek van de naaldvoerder, vraagt een pincet (subdoel 10.2).
- **A217** (B3) De plek waar de naaldvoerder het best kan pakken, is de plek waar de laagste hoek van de bek het hoogst
  boven het weefsel ligt, exact berekend. De routine voor overpakken en het voorstel op het scherm gebruiken die plek.
- **A218** Een export inlezen speelt de poging na uit de vastgelegde invoer, met de parameters uit de export. De uitkomst
  die in de export staat (steken, gaten, gebeurtenissen) wordt alleen vergeleken met de nagespeelde uitkomst en bij een
  verschil gemeld; de nagespeelde uitkomst is wat het scherm toont.

## Ronde 10.1 (het pincet op de desktop)

- **A207** Het pincet: punt 1,5 mm breed, per been 0,8 mm dik, grootste opening tussen de punten 8 mm, 60 mm getekend.
  Aannames zonder bron; welk pincet en welke maten kloppen, is vraag V204.
- **A208** De stand van het pincet is het werkpunt (midden tussen de punten), de richting naar de hand (om de verticaal
  en omhoog), de draaiing om zijn eigen as en de opening. De twee punten volgen daaruit; de benen lopen in beeld naar
  één punt bij de hand en zijn daar breder getekend. Alleen de punten raken het weefsel, de benen niet.
- **A209** Waar een punt van het pincet het oppervlak bereikt, drukt hij het in met de kracht van het kussen bij die
  indrukking (dezelfde formule als voor de naaldpunt en de kaken; een stompe punt is in het echt stijver). De diepste
  punt bepaalt de kracht; één deuk bij een gesloten pincet, twee bij een open. De kracht en haar maximum staan apart
  van de belasting door de naald en tellen in 10.1 niet als fout.
- **A210** Desktopbediening met een actieve hand: de muis en de bewegingstoetsen gaan naar één hand, de andere houdt
  zijn stand. De opening loopt met 30 mm/s; de punten kunnen tot 2 mm onder het oppervlak; het pincet staat tussen 15°
  en 90°. De beginstand per taak (rechts in beeld, boven het weefsel) is een keuze voor de scène. Geen klinische
  waarden.
- **A211** Het pincet sluit zich "om de naald" als het werkpunt bij het dichtgaan binnen een halve puntbreedte van de
  naald ligt. In 10.1 gebeurt er dan niets, met een melding; in 10.2 wordt dit pakken.
- **A212** De stand van het pincet staat in dezelfde invoerregel als die van de naald. Een beeld zonder pincetstand laat
  het pincet staan. Een poging met pincet heeft formaat 6; het model blijft `ok-10.0`, omdat het pincet in 10.1 niets
  aan de fysica van de naald verandert.
- **A219** (aanvulling op A206) Verandert een herstel de uitkomst van dezelfde invoer, dan krijgt het model een nieuwe
  versie, ook binnen een subdoel: de bouw van 10.0 zoals die naar de review ging, schreef `ok-10.0`; na het verwerken van
  de review en twee tegenlezingen is het `ok-10.0.2` (`ok-10.0.1` was de tussenstand).
- **A220** Vóór de taak begint, kan de naald niet in het weefsel: tijdens de ruisvloermeting wordt een naald die onder het
  oppervlak zou liggen recht omhoog gezet tot hij op het oppervlak rust.
- **A221** Het muiswiel boven het 3D-beeld van de OK draait de pols (of kiest de greepplek of de hoogte) en scrolt de
  pagina niet.
- **A419** Onder de hypoxische drempel (`spont.hypoxic_threshold`, PaO2 60 mmHg) ademt een spontaan ademende patiënt
  sneller en oppervlakkiger, bij hetzelfde ademminuutvolume: het teugvolume schuift naar een ondergrens van 1,6 × de
  anatomische dode ruimte (`spont.hypoxic_vt_floor`), met per mmHg onder de drempel een factor exp(−1/schaal)
  (`spont.hypoxic_pattern_scale`: 14 mmHg bij neonaat en zuigeling, bereik 10–20; 10 mmHg bij kind en volwassene, bereik 8–14;
  besluit 1b; vloer bereik 1,5–1,9). Sedatie
  en opioïden dempen dit net als de ademprikkel. Op kamerlucht na 15 minuten atelectase 0,5: volwassene SaO2 72 %,
  RR 41 (was 18), PaCO2 38,7; kind 75 %, RR 56; zuigeling 75 %, RR 74; neonaat 84 %, RR 87. Boven de drempel verandert
  niets. Eigen modelkeuze, geen bron gecontroleerd; ontwerp door de fysica-ontwerper, getallen nagemeten (V311).
- **A420** Het bereik van `spont.hypoxic_gain` is ingeperkt van 0,01–0,06 tot 0,01–0,035; de waarde blijft 0,03. Bij high
  flow rond 3,5 × het ademminuutvolume met FiO2 1 slingerde de ademfrequentie al vóór deze ronde vanaf 0,045 (neonaat
  bij 0,06: piek-piek 11/min), en met de patroonverschuiving van A419 vaker (0,04: 2 van 504 gevallen licht, 0,045: 12).
  Een bereik dat slingeren toelaat, maakt de gevoeligheidsanalyse (6b-A.4) onbetrouwbaar. Geen enkele run verandert
  hierdoor. Getoetst is elke grens apart, niet elke combinatie.
- **A421** In V6 komt de kortademigheid alleen uit het zuurstoftekort (besluit 2a): met zuurstof verdwijnt de snelle
  ademhaling, ook als de atelectase blijft. Kortademigheid door de stijve long zelf, ademarbeid, uitputting en een
  stijging van de hartfrequentie door hypoxemie zijn niet gemodelleerd; de casus zegt dat (V311, V312).
- **A422** De bereiken van de vloer (1,5–1,9) en de schaal (10–20 en 8–14) zijn zo gekozen dat in elke hoek de frequentie
  bij atelectase 0,5 minstens 1,3 × stijgt en de PaCO2 tussen 30 en 42 mmHg blijft (tegenlezing T2: met vloer 2,2 lag de
  vloer boven het teugvolume in rust van neonaat en zuigeling, en verdween de verschuiving; met vloer 1,3 en schaal 8 ademde
  een neonaat 154/min bij PaCO2 45). Getoetst per hoek, niet in combinatie met andere bereikgrenzen: met
  `co2.vd_anat_per_kg` 3,0 en vloer 1,9 stijgt de frequentie van de neonaat nog maar 1,17 ×. Bij een shunt blijft de
  PaCO2 in V6 eerst normaal (minder dan 3 mmHg van de uitgang op t600) en daalt pas later licht; de casus zegt nu "normale
  of lage PaCO2" (tegenlezing T1, V313).

## Ronde 11 (OK-spoor: meting voor het vervormbare kussen)

Alle waarden zijn placeholders van de meting in `scripts/dev/r11_kussen/`; er is nog geen productcode. Zie
`docs/rondes/ronde-11.md`.

- **A260** Het kussen van de meting is 40 × 30 mm bij de registerdikte, met de onderkant vastgelijmd; E = 0,05 N/mm² en
  ν = 0,45. Geen bron en geen meting: E is zo gekozen dat de ruwe stijfheid onder de naaldpunt (0,71 tot 0,80 N/mm) in
  de orde van `or.indent_k1_n_mm` ligt.
- **A261** Weefsel heeft op de tijdschaal van een hand geen traagheid: het model rekent per stap een evenwicht
  (quasi-statisch). Er is dus geen naveren en geen kracht die van de snelheid van het weefsel afhangt. Eigen
  modelkeuze, geen bron gecontroleerd.
- **A262** De drempels van de naald (prikken, scheuren) komen uit de wet van ronde 7, uitgelezen op de reactie van de
  maas gedeeld door de stijfheid van diezelfde maas in het midden van een heel kussen. `or.indent_k1_n_mm` is daarmee
  de hele stijfheid onder de punt; E en ν tellen voor de naalddrempels niet mee, wel voor de vervorming en later voor
  de draad (V240).
- **A263** Bij de scheurregel "glijden" is een scheur voorbij als de zijwaartse kracht onder 0,8 keer de scheurkracht
  zakt. Aanname zonder bron; alleen nodig als die regel gekozen wordt.
- **A264** Het kussen is lineair elastisch gerekend (kleine rek), ook bij verplaatsingen van 2 tot 3 mm op een kussen
  van 4 mm; het kleinste volume van een tetraëder was in de proef 0,46 keer het rustvolume. Optillen en omklappen
  (pincet, wondrand) vallen buiten wat dit dekt.
- **A265** De naald grijpt aan op een Gauss-gewogen vlekje met de breedte `or.tent_sigma_mm`, afgekapt op drie keer die
  breedte; een gat houdt het weefsel vast tot de halve kussendikte. Vaste stap 1/120 s, hooguit 12 stappen per beeld.
- **A266** (11.1) Elke last wordt alleen uitgelezen: de kracht onder de punt en op elk gat is die van het kussen alsof
  alleen die last erop staat (eigen groep in de maas); de tekening is het gezamenlijke evenwicht. Een gat of een pincet
  naast de punt verandert de prikkracht dus niet. Eigen modelkeuze, zodat de drempels van ronde 7 blijven gelden.
- **A267** (11.1) Bek, schacht en pincet houden de wet van ronde 7 bij hun diepte; het kussen geeft wel onder ze mee,
  maar hun kracht komt niet uit de maas (die week tot 25 % af bij hun vorm). Eigen modelkeuze.
- **A268** (11.1) De kracht van een vlekje wordt gedeeld door de stijfheid van een heel kussen in het midden voor een
  vlekje op dezelfde plek binnen zijn roostercel (rooster 0,5 mm, bilineair gemengd); zo valt de rimpel van het rooster
  (1,7 %) weg. Aan de rand van het werkgebied wijkt de uitlezing tot 2,2 % af (V245).
- **A269** (11.1) De fijne zone is 1 mm in T1 en 2 mm in T0 (de hele doelzone); de vlekbreedte is twee keer
  `or.tent_sigma_mm` en moet groter zijn dan de cel (anders een startfout).
- **A270** (11.1) Het paneel toont per beeld de grootste weefselbelasting van de stappen in dat beeld; de debrief telt
  dezelfde waarde. Aan het eind van een beeld staat het pincet waar de hand het zette; een sluiting tussen twee stappen
  telt bij het eind van het beeld.
- **A271** (11.1) Wordt een cel in de getekende toestand kleiner dan `or.kussen_min_volume` (0,1) van haar rustvolume,
  dan schaalt de getekende vervorming als geheel terug; krachten, drempels en fouten blijven die van de volle
  verplaatsing. Numerieke grens van de tekening, voorstel van de fysica-ontwerper; het getekende gat kan dan tot
  ongeveer 0,9 mm achterlopen (V244).
- **A272** (11.1) De brug van de draad boven het kussen blijft een getekende toevoeging; ze komt niet uit de maas.
- **A273** (11.1, tegenlezing T4) Buiten het werkgebied (T1: 12 × 9 mm rond de wond; T0: het veld van de doelen) is de
  maas grof en volgt haar stijfheid de maas, niet het weefsel (tot twee keer de wet op x = 16 mm). Daar gelden voor de
  punt en de gaten de krachten van ronde 7 bij hun eigen indrukking of verplaatsing; het kussen geeft er wel onder mee.
  Op de grens van het werkgebied springt de uitlezing met hooguit de afwijking daar (0,5 % in T1). Eigen modelkeuze.
- **A274** (11.1, tegenlezing T2) Een gat dat binnen één stap van 1/120 s verder wordt getrokken dan één scheurlengte,
  scheurt in die stap opnieuw, steeds op het moment dat de rest de scheurgrens haalt; elke keer telt als een scheur
  (zoals bij een langzame sleep). Hooguit 64 keer per stap (structureel). V241 (één scheur of meerdere) blijft open.
- **A600** (UI, U1) *Vervallen na U1.1:* het IC-scherm volgt nu ook de basis (15 px). De knoppen in de dichte rasters
  (onderzoek) houden 12 px zijruimte, zodat ze op 1366 px passen.
- **A601** (UI, U1) *Uitgevoerd:* de basis stond in een eigen bestand (`apps/web/src/basis.css`) zolang het OK- en
  het IC-spoor `styles.css` en `icu.css` open hadden. Hij staat nu achteraan in `styles.css`; `ic-bed.css` en
  `debrief.css` staan achteraan in `icu.css`. De declaraties in `icu.css` die de basis altijd overschreef, zijn weg.
- **A602** (UI, U1, aangevuld in U1.1) De nachtstand dimt vlakken, tekst en de monitor (golven en tegels die niet in
  alarm zijn, helderheid 0,78); alarmbalk en alarmtegels blijven even fel. Een alarm
  hoort 's nachts niet zachter te zijn (docs/ui/basis.md, "Nachtstand").
- **A450** Terugzetten (ronde 8c.1) rekent de run opnieuw vanaf 0:00 met de eigen seed, patiënt, het niveau en dt uit
  het runlog, en alleen de handelingen van vóór het moment. Het moment is het begin van een hele stap: wat de cursist
  op die stap en later deed, vervalt (besluit 1a). Een tijd tussen twee stappen gaat naar de stap ervoor.
- **A451** Een teruggezette run krijgt een score met de melding "niet vergelijkbaar met een poging van begin tot eind"
  en telt in ronde 14 niet mee in de leercurve (besluit 3); het runlog draagt `teruggezet`. De hoogste snelheid van de
  oorspronkelijke run telt mee in de snelheidsmelding, omdat de snelheid van het stuk vóór het moment niet in het
  runlog staat.
- **A452** De controle vóór terugzetten vergelijkt de uitkomsthash van de replay met die van de run. Die hash dekt de
  fysiologie, de eindwaarden, het einde en de labwaarden, niet de monitorruis of het tijdstip van een onderzoek (proef:
  K1-goed met één handeling een stap later of met een andere seed gaf dezelfde hash). Dat terugzetten exact is, steunt
  daarom ook op dezelfde engine- en scenarioversie; de tests vergelijken de volledige toestand.
- **A453** De urimeter van het lopende klokuur neemt na terugzetten de stand zoals het scherm hem op 1× had (bij de
  eerste stap van het uur). Liep het origineel in dat uur sneller, dan kan het getal iets verschillen.
- **A454** Na terugzetten beginnen de golfvormen op de monitor opnieuw: ze worden op de wandklok getekend en horen niet
  bij de simulatietoestand.
- **A463** (review R8c B3, vervangt A459) Een enginemelding hoort bij de handeling waarvan de engineactie haar gaf. De
  engine past de acties van een stap één voor één toe en rekent daarna de stap door; de app past dezelfde acties in
  dezelfde volgorde toe op een kopie van de patiënt en ziet zo welke melding bij welke handeling hoort. Meldingen van
  het doorrekenen zelf (ROSC, een stilstand, PEA, overlijden, een conversie) en van de tijdlijn of een opdracht horen
  bij geen enkele handeling: wat als toont ze één keer bij hun tijdstip, onder "Gebeurtenissen die anders vielen".
- **A464** (review R8c B7) Een schok in wat als kies je uit precies de energieën die het IC-scherm deze patiënt
  aanbiedt. In het model geven alle aangeboden energieën bij een volwassene dezelfde slaagkans; een variant met een
  andere energie geeft daar dus hetzelfde, op het toeval na.
- **A465** (review R8c B1) Een beoordeling in de reviewmodus hoort bij één poging, niet bij een uitkomsthash. Een eigen
  poging krijgt bij het afronden een eigen kenmerk (tijd en teller, alleen in deze browser). Een voorbeeldrun houdt de
  oude sleutel op hash, zodat een eerder bewaarde beoordeling gevonden blijft. Een eigen poging die nog onder de oude
  sleutel bewaard was, vindt de reviewmodus niet meer terug; een eigen poging staat alleen in het geheugen van de sessie,
  dus dat treft alleen een beoordeling uit dezelfde sessie van vóór dit herstel.
- **A466** (review R8c B2) Een ingelezen runlog houdt in de app zijn eigen engineversie, hash en de uitkomst van de
  replaycontrole. De reviewmodus toont die controle en zet de versie en hash uit het bestand in de beoordeling; het
  leesbare verslag noemt de controle. Terugzetten en wat als gaan uit van het bestand zelf en weigeren dus zoals bij
  het bestand rechtstreeks. De JSON-export van de beoordeling krijgt geen nieuw veld (formaat ongewijzigd).
- **A467** (tegenlezing R8c T1) De reviewmodus houdt per scenario en uitkomsthash bij welke beoordelingen er zijn. Heeft
  een poging nog geen eigen beoordeling, dan biedt hij een eerdere beoordeling bij dezelfde uitkomst aan (ook onder de
  oude sleutel op hash); overnemen gebeurt alleen op een klik, met de gegevens van de huidige poging.
- **A468** (ronde 8c.3, na tegenlezing T1) "Te klein om te zien" is een verschil dat nergens een ander getal op het
  scherm geeft (afgerond op de decimalen van de reeks); geen klinische drempel. Een klein verschil over een
  afrondingsgrens (4,4 tegen 4,6, getoond als 4 en 5) heet "anders".
- **A469** (ronde 8c.3) Tijdens circulatiestilstand tonen de lijnen van wat als de modelwaarden, zoals de tijdlijn van
  de debrief; een band en de woorden zeggen dat er een stilstand is.
- **A603** (UI, U1.1) Rood voor HOOG is één tint: `--al-high` (#d42b24) voor vlakken, randen en knoppen; als tekst op
  donker dezelfde tint lichter, `--al-high-text` (#ff6a5f, 6,2 : 1), omdat #d42b24 als tekst het contrast niet haalt.
  Het oude `--alarm-high` wijst naar die teksttint.
- **A429** (review R6b-A.3 B2, tegenlezing T3) Het bereik van `spont.hypoxic_gain` is verder ingeperkt tot 0,01–0,03;
  de waarde blijft 0,03. Bij high flow loopt een lus ademminuutvolume → meegezogen kamerlucht → FiO2 → PaO2 →
  ademprikkel, met een knik waar de ingestelde flow gelijk is aan de piekinspiratoire flow. Na omschakelen van
  kamerlucht naar high flow (3,5 × ademminuutvolume, FiO2 1, atelectase 0,5) wisselde de AF van de neonaat bij 0,035 tot
  na een uur elke seconde (198 omkeringen in 200 s, piek-piek 0,89/min). Dat wisselen per seconde komt uit de koppeling
  met een vertraging van één stap (FiO2 uit het ademminuutvolume en de prikkel uit de PaO2 van de vorige stap). Bij een
  kleinere stap (0,5 en 0,25 s) of met FiO2 uit het ademminuutvolume van dezelfde stap verdwijnt het wisselen, maar
  blijft er een trage cyclus van ongeveer 55 s met een grotere uitslag (tot 1,3/min). Die cyclus is een eigenschap van
  het model zelf rond de knik, waarschijnlijk samen met de trage PaCO2; het mechanisme is niet verder ontleed. Bij 0,03
  is er bij geen enkele stapgrootte een cyclus. Proeven bij 0,03: 560 combinaties (vier leeftijden, zeven
  parametersets, flow 2–5 × ademminuutvolume, atelectase 0,3–0,6, 2400 s) zonder slingeren, bij 0,0325 ook geen,
  bij 0,035 twee; de tegenlezer vond in 600 willekeurige combinaties van dertien waarden (vijf leeftijden, flow
  1,5–6 ×, 3600 s) en 816 runs rond de knik ook geen. De grens hangt niet alleen van de versterking af, maar ook van
  hoe sterk de PaO2 op de FiO2 reageert en van de ingestelde FiO2. Een sterkere hypoxische prikkel vraagt eerst een
  geleidelijker model voor het meezuigen van kamerlucht (V318). Geen run verandert.
- **A430** (review R6b-A.3 B3, tegenlezing T1) De verschuiving naar snel en oppervlakkig ademen maakt het teugvolume
  alleen kleiner als de ondergrens (`spont.hypoxic_vt_floor` × dode ruimte) onder het teugvolume van spontane
  ademhaling in rust ligt (uit `spont.rr0`, `co2.vd_anat_per_kg` en de PaCO2 in rust), én als de verschuiving bij het
  begin van de hypoxemie zwaarder weegt dan de groei van het teugvolume door de prikkel: (1 − vloer/rust) / schaal >
  (1 − `spont.rr_exponent`) × `spont.hypoxic_gain`. Alleen de eerste voorwaarde was niet genoeg (tegenlezer: neonaat
  rr0 60, dode ruimte 3, vloer 1,75, schaal 20: VT 18,47 → 18,78 mL zonder markering). Beide samen hielden in elke
  proef stand (alle hoeken per leeftijd; willekeurige waarden van zeven bereiken bij vijf leeftijden en atelectase 0,2,
  0,3 en 0,5: 472 hypoxemische runs, geen enkele met een groter teugvolume), maar zijn geen bewijs. Een combinatie die
  er niet aan voldoet, meldt de engine bij een spontane start als "Model buiten geldigheid" (`hypoxicShiftLimits`); bij
  een beademde start niet, want de spontane tak draait dan nooit. Met de standaardwaarden geen markering (de kleinste
  marge: neonaat 0,0197 tegen 0,0120 per mmHg). In de ondersteunde hoeken blijft de PaCO2 30–47 mmHg; met een zwakke
  prikkel (0,01) en de sterkste verschuiving loopt hij bij kind en volwassene op tot ongeveer 46 mmHg, omdat het
  oppervlakkige ademen meer dode ruimte ventileert bij bijna gelijk ademminuutvolume (V317).
- **A431** (review R6b-A.3 B1 en B4) De samenvatting van V6 beschrijft het beloop zonder behandeling en zegt erbij dat een
  opioïd of sedativum de PaCO2 wel laat stijgen; ze is één tekst voor elke run, geen tekst per run. De beperking over
  zuurstof noemt de voorwaarde: de extra ademprikkel verdwijnt pas als de PaO2 boven de drempel komt (patiënt 0 op
  420 s: neusbril 4 L/min → PaO2 42,9, AF 33,9; high flow 60 L/min FiO2 1 → PaO2 66,8, AF 15,0). Dit vervangt de
  formulering "met zuurstof verdwijnt de snelle ademhaling" van A421.
- **A320** (12, meting) Rekstijfheid en massa van de draad staan niet in het register. De meting rekent met een
  elasticiteitsmodulus van 2000 N/mm² (rekstijfheid 24,3 N per eenheid rek voor 5-0) en een dichtheid van 0,9 g/cm³.
  Eigen modelkeuze, geen bron gecontroleerd; placeholder (V272).
- **A321** (12, meting) De draad is voor de krachten een spandraad: een pad door draadknopen van het weefsel, met een
  rechte overspanning ertussen die alleen spanning draagt als ze langer is dan de draad erin. Per stap een evenwicht
  met het kussen, zonder massa, demping, buigstijfheid of torsie. Een touw van deeltjes (XPBD) valt af op de meting
  (`docs/rondes/ronde-12.md`, A4).
- **A322** (12, meting) Wrijving van de draad: om een gatrand de kaapstanderwet van ronde 7 met de bocht van de
  vervormde stand; in het kanaal de sleep van ronde 7, naar lengte over de stukken verdeeld; in de bochten van het
  kanaal zelf geen extra wrijving. Zo komt de draadwet van ronde 7 terug op een kussen dat niet meegeeft.
- **A323** (12, meting) Een steek heeft zes draadknopen (insteekgat, twee punten per kant in het kanaal, uitsteekgat),
  elk een vlek van `or.tent_sigma_mm`. De richting van het kanaal bij een gat volgt uit de eerste twee koorden.
- **A324** (12, meting) Een gapende wond is in de meting een boekhouding: elke helft van het kussen start de halve
  gaping van het midden; de wanden raken elkaar eenzijdig en zonder wrijving. Het weefsel zelf is in rust spanningsloos.
- **A325** (12, meting) De route van een vrij draadeind over het oppervlak (de kortste lijn op of boven het oppervlak,
  één stap achter het oppervlak aan) is een tekening: de druk van de draad op het oppervlak wordt niet aan het weefsel
  doorgegeven. Die druk is bij een draad die plat op het weefsel ligt van de orde van de spanning zelf.
- **A326** (12, meting) Houd je de draad stil, dan valt het snelheidsdeel van de sleep weg en kruipt de draad terug
  tot de spanning die de sleep bij stilstand houdt (0,5 N wordt 0,3 N in 5 s bij de waarden van ronde 7). Dat volgt
  uit de draadwet van ronde 7 als evenwicht gelezen; het is niet gemeten aan echte draad (V273).
- **A327** (12, vooruitblik 12.2) Een knoop is een wrijvingselement op de draad met een houdkracht per knooptype: tot
  die spanning houdt hij, daarboven laat hij draad door. De houdkrachten in proef 6 zijn verzonnen (V274).
- **A328** (12, vooruitblik 12.2) Een worp wordt herkend aan de hoek waarover het lange eind om de as van het
  instrument draait (aantal slagen en draairichting), niet aan de vorm van de draad.
- **A329** (12, meting) Vindt een stap van de draad geen evenwicht, dan wordt de beweging van de hand in tweeën
  gedeeld (hooguit vier keer); lukt dat niet, dan houdt de draad zijn vorige stand en meldt de stap het.
- **A281** (review R11.1, B1; tegenlezing T2 en T6) Het getekende kussen lost alle koppelingen samen op. Is die
  oplossing niet eenduidig (twee koppelingen op dezelfde vlek, of een vlek die precies een menging van twee andere is),
  dan krijgt elke koppeling een zeer kleine meegeving (1e-6, structureel) die de last verdeelt: koppelingen die het
  eens zijn worden gehaald (twee instrumenten op dezelfde plek geven de deuk van de diepste). Koppelingen die elkaar
  tegenwerken (van onderen getild en van boven gedrukt, op dezelfde plek of vlak naast elkaar) zouden als harde
  voorwaarden krachten vragen die onbegrensd groeien naarmate ze dichter bij elkaar komen. Hoe hard ze elkaar
  tegenwerken leest het model uit de harde oplossing: de grootste verplaatsing die de kracht van één koppeling haar
  eigen vlek alleen zou geven, gedeeld door de grootste gevraagde verplaatsing (hooguit 1 voor koppelingen die het
  eens zijn). Vanaf 8 geeft elke koppeling mee als veer, kwadratisch oplopend tot een relatieve meegeving van 0,2
  bij 24 en hoger (twee tegengestelde vlekken op ongeveer 0,6 mm); op dezelfde plek komen tegengestelde koppelingen
  dan halverwege uit, een tiende dichter bij rust ((+0,2 − 0,3) / 2,2 = −0,045 mm). De drempel ligt boven wat een
  gewone hap vraagt: de kaken van de naaldvoerder naast het insteekgat werken het gat tot 5,7 tegen, en dat beeld
  blijft de harde oplossing van 11.1 (bitgelijk). De drie getallen zijn structurele keuzes voor de tekening, zonder
  bron. Gemeten met +0,2 en −0,3 mm: binnen 0,5 mm hooguit 0,03 N·mm en overal begrenzing 1 (als harde voorwaarden:
  1,10 N·mm en begrenzing 0,0002 op 0,0001 mm). Tussen ongeveer 0,7 en 2 mm blijft het de harde oplossing, en die is
  steil (0,56 N·mm en ±1,6 mm op 0,9 mm), zoals in 11.1. De energie is die van de getekende verplaatsing. De krachten per instrument, de
  gebeurtenissen en de score lezen deze toestand niet. Eigen modelkeuze; wat weefsel doet dat tussen twee
  instrumenten klem zit, is niet gemodelleerd (V250).
- **A282** (review R11.1, B2; beide tegenlezingen) De risicostructuren van de annulus worden beoordeeld na elke
  fysicastap waarin de naald in het weefsel zit, langs de weg van de naald binnen die stap: van zijn stand na de vorige
  stap langs de standen van de hand aan elk beeldeinde naar zijn stand nu. Die weg wordt in gelijke delen van hooguit
  0,25 mm afgelopen (structureel; hooguit 96 delen per stap; de maat is de verplaatsing van het middelpunt plus de
  straal maal elke draaiing, een bovengrens voor elk punt van de naald), geteld over de hele weg, zodat dezelfde
  beweging op dezelfde plekken wordt beoordeeld, hoe de beelden haar ook opdelen. Een treffer krijgt het moment waarop
  de hand daar was; een hand die eerst stilhield, of binnen de stap heen en terug ging, wordt beoordeeld waar en
  wanneer ze was. Volgde de naald de hand niet (de naaldvoerder hield hem tegen, hij is losgelaten), dan geldt de
  rechte weg van stand naar stand. Tussen twee beeldeinden is de weg recht; een structuur dunner dan 0,25 mm kan nog
  gemist worden. De fysica zelf (prik, uitsteek, scheur) ziet binnen een stap alleen de rechte weg van stand naar
  stand: een uitstap die binnen één stap heen en terug gaat, geeft wel een treffer maar geen scheur.
- **A283** (review R11.1, B3) In T0 telt de eerste aanraking: de plek en het tijdstip waarop de punt binnen de stap de
  aanraakhoogte (0,2 mm boven het oppervlak) bereikte. Het gat van een prik ligt waar de punt was toen de kracht de
  prikgrens haalde. De taak eindigt na de stap van de laatste aanraking, zodat een prik in dezelfde beweging nog telt.
  De aanraking wordt gezocht langs de vastgelegde weg van de hand binnen de stap (de standen aan elk beeldeinde), niet
  langs de rechte lijn tussen twee stappen (tegenlezing T1). Wat een stap nog mist: een beweging die binnen één stap
  het weefsel in en weer uit gaat (alleen bij een beeldsnelheid boven 120 Hz) geeft wel de aanraking van T0, maar geen
  prik en geen gat; de fysica ziet alleen de stand aan het eind van de stap.
  Knikt de weg binnen één stap (de punt recht omlaag en dan 2,5 mm opzij, in twee beelden van een halve stap), dan
  beoordeelt T0 de aanraking langs de echte weg ("Doel 1 geraakt"), maar ligt het gat op de rechte lijn van de stap:
  1,7 mm ernaast (0,35 mm bij 144 Hz, 0 bij beelden van een hele stap). Tweede tegenlezing; niet opgelost, het vraagt
  een fysicastap die de beeldeinden volgt.
- **A284** (review R11.1, B4; vervangt de eerste zin van A270) Het paneel toont twee waarden: de belasting van het
  weefsel nu (die van de laatste fysicastap, de stap van de getekende maas) en de grootste belasting binnen dit beeld
  (de zwaarste stap van het beeld). De debrief telt de grootste waarde van de poging.
- **A285** (review R11.1, B5) Het tijdstip van een grens binnen een fysicastap volgt de vastgelegde weg van de hand:
  de standen aan elk beeldeinde binnen de stap, geprojecteerd op de rechte weg tussen de stand van de vorige en van
  deze stap. De weg zelf blijft binnen een stap die rechte lijn; een bocht tussen twee stappen wordt niet gevolgd.
  Gaat de hand binnen de stap heen en terug, dan telt de eerste keer dat ze de grens passeert (tegenlezing T8).
  Trekt de hand de naald via het insteekgat terug, dan vallen scheur en terugtrekken op het moment dat de punt het
  oppervlak passeerde. De lijst van gebeurtenissen staat altijd op tijd gesorteerd (tweede tegenlezing).
- **A275** (11.2a) De wond van T1 is een snede van 42 mm midden op het kussen, 4 mm diep (de hele dikte), met de bodem
  aan elke kant 6 mm los van de tafel (`or.wond_lengte_mm`, `or.wond_diepte_mm`, `or.wond_los_mm`; besluit van de
  gebruiker van 3 december, beslispunt 1). De snede zit in een eigen maas waar alleen het pincet aan trekt; de naald
  rekent op het hele kussen van 11.1 en merkt de snede niet. Zonder de losse bodem evertert het model tot ongeveer 30°.
  Geen meting van een echt oefenkussen (V247).
- **A276** (11.2a) Het pincet pakt een rand als het sluit met zijn werkpunt op of onder het oppervlak en binnen de hap
  van die rand plus een halve puntbreedte van de wond. De greep is een vlekje van de wondmaas: Gaussisch langs de wond
  (σ 1 mm), 2 mm het weefsel in en 2 mm diep (`or.greep_sigma_mm`, `or.greep_hap_mm`, `or.greep_diepte_mm`). Het
  vlekje volgt het pincet als star lichaam vanaf de stand bij het sluiten: zijn gewogen midden staat waar het pincet
  het houdt en zijn best passende stand heeft de draai van het pincet. Geen bron (V248).
- **A277** (11.2a) De vorm van de vastgehouden rand komt uit een lineaire oplossing die daarna per knoop wordt herbouwd
  uit rotatie en rek, alleen in een strook rond de greep (`or.wond_strook_langs_mm`, `or.wond_strook_dwars_mm`,
  `or.wond_strook_over_mm`). Tegen een corotationele referentie met dezelfde greep wijkt de vorm 0,096 mm af bij 30°,
  0,307 mm bij 60° en 0,643 mm bij 90° (P3). Voorbij 90° is niets gemeten.
- **A278** (11.2a) De wanden van de wond gaan niet door elkaar binnen `or.wond_contact_mm` (6 mm) van de greep: paren
  van tegenover elkaar liggende knopen worden eenzijdig gekoppeld, in één vaste ronde op de herbouwde vorm. De overlap
  die overblijft is hoogstens 0,05 mm in de proef van P8. Elders langs de wond is er geen contact; daar bewegen de
  wanden in dit model niet. Wrijving tussen de wanden is er niet.
- **A279** (11.2a, bij het bouwen besloten) Naast de houdkracht en de volumegrens glipt de rand als het pincet sinds het
  sluiten meer dan `or.greep_max_hoek_deg` (100°) is gedraaid, of als de losse bodem meer dan
  `or.wond_tafel_speling_mm` (0,5 mm) onder de tafel komt. Beide zijn grenzen van het model, geen eigenschappen van
  weefsel: voorbij 90° is niet gemeten, en het model kent geen contact tussen de losse bodem en de tafel.
- **A280** (11.2a) De rand glipt uit het pincet als de kracht van de greep `or.greep_houdkracht_n` haalt: 1 N, besluit
  van de gebruiker van 3 december (beslispunt 3), zonder bron. Glippen telt ter informatie, niet als fout. De kracht
  van de greep is de reactie van de wondmaas op het vlekje; haar schaal hangt aan de stijfheid van het kussen
  (`or.kussen_e_n_mm2`), waarvoor geen meting is (V243, V249). Het weefsel scheurt niet onder het pincet.
- **A286** (11.2a) Tijdens een greep staan de deuken van het pincet in het kussen van de naald stil op hun waarde bij
  het sluiten: de rand beweegt alleen in de wondmaas. De kracht van het pincet in het paneel is tijdens een greep die
  van de greep. De naald voelt de getilde of gekantelde rand niet (subdoel 11.2b).
- **A287** (11.2a; A285 doorgetrokken) Het tijdstip waarop de rand glipt, volgt de vastgelegde weg van het pincet binnen
  de stap, niet die van de naaldhand: de twee handen bewegen los van elkaar. Zonder beeldeinde binnen de stap is het de
  gelijke verdeling. De waarden van de greep (kracht, hoek, til) lopen binnen een stap lineair langs die weg.
- **A288** (11.2a) De waarden van de wond en de greep staan niet in de export (formaat 6 blijft): bij naspelen komen ze
  uit het register van dat moment, net als die van het kussen sinds 11.1. Verandert een registerwaarde zonder dat de
  modelnaam verandert, dan speelt een oude export anders af zonder melding.
- **A289** (review R11.1, tegenlezing T4) Het herstel van review R11.1 verandert de uitkomst van dezelfde invoer (het
  gat van een prik, tijdstempels binnen een stap, risicotreffers in MA, het doel van T0). Het model van de OK-fysica
  heet daarom `ok-11.1.1`. Een export van `ok-11.1` wordt bij het inlezen gemeld als een ander model en niet als
  gelijk nagespeeld.
- **A570** (review R8c.3 B2) Een periode van circulatiestilstand in Wat als loopt van het begin van de stap waarin de
  stilstand ontstond tot het begin van de stap waarin de circulatie terugkwam, zoals de meldingen van de engine die
  momenten noemen. De precisie is één tijdstap. Een periode van één stap blijft als band zichtbaar (minstens 3 px). Het eerste verschil in ritme of circulatie
  ("ritme anders vanaf") volgt dezelfde afspraak (tegenlezing R8c.3 T2).
- **A510** (IC 17.1, review R17.1 B1) Een voorschrift van een middel waarvan een eerdere, nog niet gestarte opdracht is
  ingetrokken, is een dosiswijziging, met de wachttijd daarvan, zoals op `main`. In het echt hangt er nog geen spuit. Dit
  blijft zo, zodat runlogs van `main` met dezelfde versies exact naspelen. Het lumen van de ingetrokken start komt wel
  meteen vrij (B6). Een eerlijker wachttijd komt met een nieuwe modelversie. Gevolg (tegenlezingen A en B, T4): na één
  intrekking blijft elk later voorschrift van dat middel in de run een wijziging (30 s in plaats van 180 s).
- **A511** (IC 17.1, tegenlezing na review R17.1, B T5) Komt een lumen vrij, dan gaat het meteen naar een pomp die
  loopt of gaat lopen zonder lumen, in de volgorde van de middelen in het formularium. Dit vervangt de zin in A474 dat
  een vrijgekomen lumen niet alsnog naar zo'n middel gaat. Een spuit die niet loopt maar aan bed hangt (stand-by, of
  wachtend op hervatten, wijzigen of stoppen), houdt haar lumen tot de verpleegkundige stopt.
- **A503** (IC 15.1, na de merge van R17.1) Een aanwijzing ("Aanwijzingen op verzoek") gaat in een dienst ook door de
  dienst: ze staat in de dienstlog en wordt meteen gegeven, ook met de klok stil, zoals los (R17.1 B5).
- **A504** (IC 15.1, review R15.1 B4) Beëindigt de cursist de dienst tussen twee stappen, dan telt het deel van de
  eindstap dat al gerekend was mee. De interne dienstlog bewaart die eindtijd in seconden (`eind_t`); een naspeling
  rekent tot daar. Eindigt de dienst door de klok of door "alles klaar", dan is `eind_t` de eindstap maal dt.
- **A505** (IC 15.1, review R15.1 B3 en B7) Na het einde is de dienst alleen nog terug te lezen: het overzicht en, als
  er een voorstel was, het MDO met de paneltekst. Dat terugkijken staat niet in de dienstlog en verandert geen
  "gezien"-tijd. De IC opent na het einde niet meer (daarvoor is de debrief), en de wachtrij heeft dan geen knoppen.
- **A506** (IC 15.1, review R15.1 B5) "Alles klaar" geldt voor alle taken van de dienst. Een extra taak die nog loopt
  (straks de OK), houdt de dienst open tot ze zelf eindigt of de tijd om is.
- **A290** (11.2a, tegenlezing T1) Onder de losse strook naast de wond ligt in dit model geen tafel (A279 noemde al dat
  er geen contact is). Een vastgehouden rand die je aandrukt, zakt daardoor bijna zonder weerstand weg: 0,4 mm omlaag
  kost 0,038 N, tegen 0,400 N voor hetzelfde pincet dat heel weefsel 0,4 mm indrukt. Naar binnen kantelen en over de
  wond schuiven doen hetzelfde. Voorbij `or.wond_tafel_speling_mm` glipt de rand, met de melding van de tafel. Paneel en
  debrief zeggen dit sinds de tegenlezing. Contact met de tafel (zoals tussen de wanden, A278) is niet gebouwd.
- **A291** (11.2a, tegenlezing T3) De eversiehoek in paneel en debrief is de kanteling van het vastgehouden vlakje: de
  hoek tussen zijn normaal (bij het sluiten de verticaal) en de verticaal, naar buiten positief. Gieren om de verticaal
  verandert hem niet. Eerst was het de draai om de richting van de wond (één component van de draaivector); langs de
  scharnierbaan zijn beide gelijk.
- **A292** (11.2a, tweede tegenlezing T1) De rand glipt ook als een cel van de wondmaas tijdens een greep groter wordt
  dan `or.greep_max_volume` (2) keer haar rustvolume; de melding zegt dat de cel te ver is opgerekt. Zonder die grens
  rekte recht tillen de cellen bij de greep tot 7 keer hun rustvolume (9,5 mm tillen) zonder melding. 2 is de
  bovengrens die P3 voor een gekantelde rand stelt (langs de scharnierbaan tot 90° hoogstens 1,62); geen bron. Met 2
  glipt recht tillen bij ongeveer 4 mm, en eindigen in het rooster van P4 61 van de 120 standen heel (was 79): 53 keer
  op de rek, 5 op de volumegrens, 1 op de tafel.
- **A293** (11.2a, tweede tegenlezing T2) Het contact tussen de wondwanden (A278) houdt alleen knopen uit elkaar die in
  rust tegenover elkaar lagen. Kantelt een rand, dan schuiven de wanden langs elkaar en komen andere punten tegenover
  elkaar te liggen: bij 60° kantelen ligt de ene wand tot 0,85 mm in de andere (het eigen maatgetal `overlap()` zegt
  0,14 mm). Paneel en debrief zeggen dit; een contact op de werkelijke afstand is niet gebouwd.
- **A294** (11.2a, tweede tegenlezing T5) Hoe ver een rand mee kantelt voordat hij glipt, hangt af van waar langs de
  wond het pincet sluit: op de plaats kantelen glipt bij 62° tot 80° binnen 1 mm, met de kolommen van het rooster
  (0,5 mm). Langs de scharnierbaan tot 90° is de kleinste cel 0,33 op x = 0 en 0,28 op x = 8,4. Paneel en debrief zeggen
  dat de plaats meetelt; een fijner rooster kost rekentijd.
- **A295** (11.2a, tweede tegenlezing T7 en T8) Opent het pincet tussen twee fysicastappen, dan telt de beweging van de
  hand sinds de laatste stap niet meer mee voor de greep (hoogstens één stap van 1/120 s): de rand wordt losgelaten op
  zijn stand van die stap. De normalen van de getekende wondrij volgen zonder greep niet bitgelijk die van 11.1 (tot
  0,3°, onzichtbaar); de posities wel. P7 toetst de posities.
- **A296** (11.2b) De naald leest de vastgehouden rand in één plaatselijk stelsel per steek: plek en assen van het
  herbouwde oppervlak op één rustpunt, waar de punt drukte (voorstel §3.4). De naaldstand gaat daar star heen; de
  prik-, scheur- en uitsteekwet van ronde 7 en de uitlezing op de maas van 11.1 gelden er ongewijzigd. Zolang de naald
  vrij is, volgt het rustpunt de punt (de weg terug, `or.wond_terug_rondes`, 20 rondes, placeholder); vanaf het
  indrukken blijft het staan tot de naald weer vrij is. De greep maakt het weefsel onder de naald niet stijver (de
  meting van de ontwerper vond × 1,2 tot × 14 bij een pincet vlak naast de naald; zonder meting op een kussen niet
  gebouwd).
- **A297** (11.2b) De weg terug start waar de vorige eindigde. Hij telt alleen als de punt op de normaal van een punt
  van de vastgehouden rand ligt (niet geklemd op de snede of het einde van de maas, binnen 1e-6 mm); anders ziet de
  naald het kussen zoals het is (tegenlezing T1). Een stelsel begint niet met de punt al onder het oppervlak. Bij 90°
  heeft de rand een scherpe bocht: een punt 0,3 mm of meer erboven heeft veel meer rondes nodig of een tweede
  voetpunt; daar ziet de naald de rand pas als hij dichterbij komt. Na review R11.2 (B10, tegenlezing T7): bij 90° vindt
  de weg terug in 10 van 2376 proeven (punt tot 0,3 mm erboven, start tot 0,42 mm naast het antwoord) een ander geldig
  voetpunt, tot ongeveer 1 mm verderop; bij 30° en 60° niet.
- **A298** (11.2b) Een steek die in de vastgehouden rand begint, wordt helemaal in het stelsel van zijn insteek
  gerekend, ook het stuk dat de wond over gaat naar de andere rand. Een steek die in de andere rand begint, ziet de
  vastgehouden rand niet. De naald in beide randen tegelijk, elk in zijn eigen stelsel, is niet gebouwd.
- **A299** (11.2b) Loslaten (of glippen) met de naald in het stuk van de vastgehouden rand dat de greep meenam (de
  herbouwde strook, `or.wond_strook_*`), met een insteek die in de vastgehouden rand is gemaakt: de rand blijft staan zoals het pincet
  hem liet tot de naald eruit is, en staat dan direct terug. Hij volgt de naald niet, en opnieuw pakken terwijl hij aan
  de naald hangt, kan niet. Een naald die er al in zat vóór de greep, houdt de rand niet vast: bij loslaten staat de
  rand direct terug, en de naald wordt weer op het kussen in rust gelezen (tweede tegenlezing; zo bleven de
  end-to-endproeven P2 en P4 van 11.2a gelijk).
- **A300** (11.2b) Onder een opgetilde rand ziet de naald geen weefsel van die rand: een stelsel begint alleen boven
  het oppervlak (A297), en daaronder geldt het kussen zoals het is. Tussen de rekenstappen (de naaldvoerder pakken,
  doorhalen) leest het model de naald in het stelsel van de laatste stap: loslaten van de naaldvoerder laat de naald in
  de rand staan waar hij is, en de vrije lengte en de plek om te pakken komen uit dat stelsel (tegenlezing T3, tweede
  tegenlezing T5). Doorhalen rekent nog met een vlakke rand.
- **A301** (11.2b, tegenlezing T5) De helling die de naald leest, is gemiddeld over 1 mm rustkussen
  (`or.wond_helling_mm`, placeholder): de maas knikt op de randen van haar cellen (tot 20° à 30° tussen twee cellen bij
  60° en 90°), en zo springt de helling daar niet. De tekening van de rand gebruikt de maas zelf.
- **A302** (11.2b, tegenlezing T2) Een steek die in de vastgehouden rand begint en de wond over gaat, komt in het stelsel
  van de insteek uit. Op het scherm komt de naaldpunt dan niet uit waar het uitsteekgat op de vlakke overkant getekend
  wordt (bij 60° tot 7,7 mm ernaast, de punt in de lucht boven kant B). Eén stelsel per gat (voorstel §3.4) is niet
  gebouwd. De app meldt het bij zo'n uitsteek, met de afstand tussen naald en getekend gat; de steek telt (tweede
  tegenlezing T4).
- **A303** (11.2b, tweede tegenlezing T2) In het stelsel wordt alleen de naaldpunt star gelezen. Elk ander punt van de
  naald en elke hoek van de kaken wordt gelezen waar het is: op de vastgehouden rand langs de normaal van zijn eigen
  voetpunt (de weg terug, met hetzelfde aantal rondes), daarbuiten (over de snede, voorbij de maas) op het kussen zoals
  het is. Zo raken lijf en kaken geen weefsel in de lucht boven de overkant. De plek om de naald te pakken wordt
  gezocht met de hoogtes in het stelsel en getoetst met deze hoogtes: een plek kan dan gemist worden, nooit ten
  onrechte goedgekeurd.
- **A608** (UI, U4) De inhoudsopgave van de debrief leest de onderdelen uit de pagina zelf (een sectie `d-…` met
  inhoud), niet uit een vaste lijst. Een onderdeel dat er in een run niet is (geen beslismomenten; Terugzetten en Wat
  als zonder mogelijke momenten) heeft dan ook geen link. De volgorde staat in `docs/rondes/ronde-U4.md`.
- **A609** (UI, U4, tegenlezing T6) De laatste onderdelen van de debrief komen niet tot bovenaan de kolom; er staat
  geen leeg vlak onder om dat af te dwingen. Onderaan de kolom is het onderdeel gemarkeerd dat in de inhoudsopgave
  gekozen is, als het in beeld is, en anders het laatste.
- **A470** (IC 17.1, F1) Reden en vraag van de verpleegkundige per casus zijn eigen tekst (placeholder). Casussen
  waarvan de aanleiding pas na 40–45 s komt (V5, V8, K1, K6, K7), beginnen aan bed: de verpleegkundige draagt over bij
  de ronde. Het script verschuift niet (N1). Elke bewering over de toestand heeft een voorwaarde op t = 0 of noemt
  alleen een getal van de monitor (R5).
- **A471** (IC 17.1, F2) Voorgeschiedenis (ziekten, thuismedicatie, allergieën, functie) en OK-verslag (ingreep,
  tijden, afgaan van de bypass, bloedproducten en protamine, echo, bijzonderheden, overdracht) zijn verdedigbare
  placeholders in eigen woorden, geen tekst uit een richtlijn of een echt verslag. Pomp- en afklemtijden en
  bloedproducten zijn getypt: het model kent ze niet. Doses, temperatuur, drains, beademing en onderhoud komen uit
  het model via sjablonen (H3).
- **A472** (IC 17.1, H6, 2a) De aanwijzingen per casus (twee per casus) zijn feiten die bij het beloop passen, nooit de
  diagnose of iets wat per patiënt getrokken is. Het waarom staat alleen in de debrief.
- **A473** (IC 17.1, F3) Toegangen per casus: volwassenen een arterielijn (a. radialis links), een CVC met drie lumens
  (v. jugularis interna rechts, of v. subclavia links naast een PA-katheter via de jugularis), één perifeer infuus,
  epicardiale pacedraden, een mediastinale en een linker pleuradrain, tube en blaaskatheter. Zuigelingen: arterielijn,
  CVC met drie lumens in de lies (K1, K7) of de hals (K6), K1 een transthoracale PA-lijn, één perifeer infuus. Het
  onderhoudsinfuus loopt perifeer, de pompen op de CVC. Eén pomp per lumen; geen menging op één lumen.
- **A474** (IC 17.1, L4) Een middel dat tijdens het spelen start, krijgt het eerste vrije lumen in de volgorde van de
  lijst. Stoppen geeft het lumen vrij zodra de pomp stilstaat; stand-by houdt het vast. Zonder vrij lumen loopt het
  middel toch ("geen vrij lumen; in het echt eerst een extra toegang (niet gemodelleerd)"); een later vrijgekomen lumen
  gaat niet alsnog naar dat middel.
- **A475** (IC 17.1, F10) Stand-by gebruikt de vertraging van stoppen (`order.delay_infusion_stop_s`), hervatten die
  van een dosiswijziging (`order.delay_infusion_change_s`). De pomp bewaart de dosis waarop hij liep, of die van een
  nog niet gestarte opdracht. Geen tijdslimiet aan een stand-by binnen een casus. Een ingetrokken stand-by, hervatting
  of stop zet de stand-by terug zoals hij was.
- **A476** (IC 17.1, L5, 5a) De tekening aan bed leidt de plek van een toegang af uit de tekst van de plaats (hals,
  subclavia, lies, transthoracaal, arm of voet); een vochtbolus loopt in de tekening via de toegang van het onderhoud.
- **A477** (IC 17.1, tegenlezing T1/T3) De stand-by van een pomp volgt uit de opdrachten voor dat middel die niet zijn
  ingetrokken, in volgorde, vanaf de dosis op t = 0. Een ingetrokken opdracht telt dus nergens meer mee: niet voor de
  bewaarde dosis, niet voor "hervat" of "wijzigen", en niet voor de vraag of de pomp al loopt (een ingetrokken nieuw
  middel is opnieuw opgedragen weer een nieuwe spuit). De overdracht en het OK-verslag noemen waarden uit het model
  "bij de start van je dienst", nooit "bij aankomst".
- **A478** (IC 17.1, herstel na de tegenlezingen) Een stand-by wordt geweigerd, met een melding en zonder opdracht, als
  de pomp na de opdrachten die nog wachten niet loopt (nooit gestart, een stop of stand-by wacht nog, al op stand-by),
  en altijd op iNO (dat loopt via de ventilator). Wie een start intrekt waar een wachtende stand-by op leunt, trekt de
  stand-by mee in. Of in het echt een stop of een latere stand-by moet winnen, is niet nagegaan (V363).
- **A490** (IC 15.1, D4) Elk alarm dat de monitor van de IC-patiënt geeft, komt direct in de wachtrij van de dienst, met
  zijn prioriteit, ook als je in het MDO zit. Er is geen filter (alleen hoog, alleen wat de verpleegkundige doorbelt) en
  geen vertraging. Eigen modelkeuze, geen bron gecontroleerd; zie V370.
- **A491** (IC 15.1, D4) Ook uitslagen en oproepen (telefoon, aankomst en wachten van een collega) van de IC komen in
  de wachtrij als je elders bent. De tekst van een oproep noemt alleen wat er gebeurt, nooit wat de collega zegt.
- **A492** (IC 15.1) Met de IC in beeld komt een alarm niet in de wachtrij: je ziet het op de monitor. Het alarmgeluid
  van de monitor speelt alleen met de IC in beeld; een nieuw item in de wachtrij geeft het geluid van de pieper.
- **A493** (IC 15.1, D9) De dienstklok loopt met de echte tijd, met hooguit 1 s echte tijd en 40 stappen per beeld
  (zoals het IC-scherm los). Staat het tabblad langer stil, dan verliest de dienst die tijd in plaats van in één keer
  vooruit te springen. Structurele keuze, geen klinische waarde.
- **A494** (IC 15.1, beslispunt 2) In de dienst staat de hele dienst stil bij de overdracht aan het begin, het
  belvenster (SBAR), een interpretatie en de pauze; het MDO zet de klok niet stil. De snelheid is altijd 1×.
- **A495** (IC 15.1) Het MDO in de dienst duurt zolang jij nodig hebt; je mag eruit weglopen en terugkomen. Te laat
  komen of weglopen heeft in 15.1 geen gevolg (15.2); het scherm zegt dat. Zie V371.
- **A496** (IC 15.1) Dienst D1 (V6 om 10:45 met M2 om 10:50, 30 minuten) is gekozen om de klok te bewijzen: het
  SpO2-alarm van V6 valt in de tijd van het MDO. Het is geen beeld van een echte dienst (een volwassene op de IC en een
  zuigeling in het MDO). Zie V372.
- **A497** (IC 15.1) Overlijdt de IC-patiënt of eindigt de casus vanzelf, dan komt er één item "De casus op de IC is
  afgelopen" met de uitkomst in de wachtrij, ook met de IC in beeld (het eindvenster van de IC staat alleen op dat
  scherm). De dienst loopt door tot het MDO besloten is, je de dienst beëindigt of de duur om is. Beëindig je de dienst
  zelf, dan komt er geen item.
- **A498** (IC 15.1) Een MDO dat aan het einde van de dienst nog gepland of open is, heet "niet afgerond"; een keuze
  die je nog niet hebt voorgelegd, telt niet.
- **A499** (IC 15.1, tegenlezing) Een MDO aan bed (bijeenroepen of besluit) kan in een dienst niet: de dienst weigert
  het, en het venster "Procedures en besluiten" zegt waarom. Het geplande MDO is de enige bespreking (besluit 1a).
- **A500** (IC 15.1, taakcontract) Invoer voor een taak met deelstappen draagt de dienstklok van het moment van invoer
  (`Dienst.nu()`). Een stempel in een deelstap die al gerekend is, of een stempel die geen tijd is, wordt geweigerd in
  plaats van later toegepast. Structurele keuze.
- **A501** (IC 15.1) Een alarmitem in de wachtrij krijgt de stap waarop het alarm eindigde en zegt dan "voorbij om …".
  Het blijft nieuw tot je de IC opent: gezien is gezien, ook als het alarm al voorbij is.
- **A502** (IC 15.1) De IC-patiënt in een dienst speelt op het niveau uit het startmenu, zoals los; tips die al getoond
  zijn, komen in dezelfde dienst niet terug. Buiten het dienstscherm staat de klok stil, met die reden.
- **A479** (IC 17.3a, A9) K7 heeft een rechterbundeltakblok en V8 een oud voorwandinfarct, als casuseigenschap in
  `patient.baseline` (`ecg.cond.rbbb`, `ecg.infarct.anterior`), zonder schemawijziging. De casustekst zegt het niet; het
  ECG toont het. Het beloop verandert niet (de vlaggen worden alleen door het ECG gelezen).
- **A512** (IC 17.3a, beslispunt 5a) K6 krijgt een eigen escapefrequentie van 66/min (override van
  `rhythm.avb_escape_rate` in de casus, placeholder, binnen het registerbereik). Gekozen uit een scan: 60 laat K6 zonder
  pacing al na 331 s stilvallen (nu 459 s) en breekt criteria van ronde 5 en 5b; 66 houdt die groen, valt pas na 468 s
  stil en geeft bij de omslag een verloop van de P tegen het QRS van 95 ms in 10 s. Daarna trekt de baroreflex de
  sinus op, zodat de verhouding verder van heel af gaat. K6 gaat naar versie 0.9.0 (les 27).
- **A513** (IC 17.3a) Het 12-afleidingen-ECG wordt bij het tonen berekend uit de bewaarde uitslag (ritme, frequentie,
  pacing, ischemie), het register en de casus, met een eigen zaad per uitslag. Er komt niets bij in `LabResult.ecg`,
  runlog of export; de beschrijving (as, geleiding) staat niet in de uitslag maar volgt uit register en casus.
- **A514** (IC 17.3a) De ECG-registerwaarden (`ecg.*`, 51 stuks) zijn eigen modelkeuzes. Neonaat volgt de zuigeling en
  kind ligt midden tussen zuigeling en volwassene; adolescent volgt de volwassene. Dat is opvulling zodat elk profiel
  oplost, geen norm per leeftijd (V366). Bereiken: ±25 % voor tijden en spanningen, ±30° voor assen.
- **A515** (IC 17.3a, A8) Monitor en 12-afleidingen-ECG gebruiken dezelfde slagregels (`beatPlan` in de engine): welke
  slag paced is, waar spikes staan, of een P gevoeld of geblokkeerd is. AAI in een totaal AV-blok geeft geen spikes als
  de engine de boezems niet paced (`pacedAtria` onwaar), zoals op de monitor.
- **A516** (IC 17.3a, tegenlezing T8) De richtingen van het infarctgebied (voorwand, onderwand), van het
  rechterbundeltakblok, de septale q, de JT-ondergrens en de 10 ms tussen boezemspike en P staan als benoemde
  tekenconstanten in `ecg12.ts` (allowlist met reden), niet in het register. Grootte en duur staan wel in het register.
  Het zijn modelkeuzes; een expert kan ze herzien (V367).
- **A517** (IC 17.3a, tegenlezing T1–T4) (1) Lopen boezems en kamers los maar varieert de afstand van P tot complex
  over de strook minder dan één PR-interval, dan zegt het ECG dat de P-top op zijn plek lijkt te blijven. (2) Ischemie
  verschuift het ST ook na een breed complex (escape, gepacet, VT), op ECG en monitor. (3) De monitor tekent een breed
  complex met het teken van het QRS in II uit dezelfde hartvector. Bij JET tekenen monitor en ECG beide de
  boezemfrequentie van het model (herzien na review R17.3a, B1: de tekenconventie 0,7 × de frequentie is vervallen). (4) Staat de pacemaker aan zonder
  gepacete slagen in het model, dan tekent het ECG geen spikes en zegt het dat.
- **A610** (UI, U5a) De trainingsmelding is een `aside` met de naam "Trainingsmelding" (een landmark), niet meer een
  `div` met `role="note"`: een notitie is geen landmark, dus een schermlezer die tussen landmarks springt sloeg de
  melding over. Gevonden met axe (regel `region`) in de audit van 7 december 2026.
- **A611** (UI, U5a, tegenlezing T4) De kleuren van de monitorkanalen staan op één plek, `COLORS` in
  `apps/web/src/icu/Monitor.tsx` (ook gebruikt door de debrief-tijdlijn en het startscherm). De CSS-tokens `--ecg`,
  `--abp`, `--cvp`, `--pap`, `--spo2`, `--co2`, `--temp` en `--alarm-low` werden nergens gebruikt en zijn weg; ze
  weken bovendien af van `COLORS`.
- **A612** (UI, U5c) Op een telefoon (≤ 900 px breed of ≤ 500 px hoog) staan de bestemmingen achter een knop "Menu"
  en is de trainingsbalk één regel; de uitleg over synthetische golfvormen en het P-merkje staat achter "Uitleg" in de
  balk. De hoofdregel "Trainingssimulatie, niet voor klinisch gebruik" blijft altijd zichtbaar. Het niveaulabel in de
  kop valt op de telefoon weg; het niveau staat op het startscherm en in de casuslijst. De versie in de kop is
  "Prototype R2, in ontwikkeling" (geen rondenummer, dat veroudert).
- **A613** (UI, U6a) Op de telefoon is de dienstsimulator een installeerbare web-app (PWA) op GitHub Pages, alleen
  liggend (manifest `orientation: landscape`; staand op een touchscherm de melding "Draai je telefoon"). De
  service worker laadt de pagina eerst van het netwerk, zodat een nieuwe versie meteen binnenkomt, en valt offline
  terug op de cache. `dienstsimulator.html` als los bestand blijft werken zoals het was. Een echte app in de App Store
  en Play Store (Capacitor) is een latere keuze op dezelfde code.
- **A614** (UI, U7) In het parameterregister is de keuzelijst Groep hooguit 320 px breed; een lange groepstitel is in
  de gesloten lijst afgekapt en staat volledig in de tooltip en in de opengeklapte lijst. De titels zelf blijven zoals
  het register ze geeft. De knop Opmerking heet voor een schermlezer "Opmerking bij <id>, <profiel>"; in beeld blijft
  het "Opmerking".
- **A304** (review R11.2, B8) Een steek die in de vastgehouden rand begint en de wond over gaat, telt alleen als
  steek als de naald binnen de helft van de streefhap (`or.bite_target_mm`, nu 2 mm, dus 1 mm; de helft is een structurele keuze, geen bron) uitkomt
  van waar het uitsteekgat op de overkant getekend wordt. Ligt ze verder weg (bij een ver gekantelde rand), dan kan het
  model niet beoordelen of de naald de andere rand vatte: de hap telt dan niet als steek en niet als fout
  (`niet_beoordeeld`), en de app zegt dat en hoe je beide randen wel in één steek vat (de rand laten zakken of loslaten
  vóór je prikt). Eerder telde zo'n uitsteek gewoon, ook 7,9 mm naast het gat.
- **A305** (review R11.2, B1; vervangt de beperking van A293) Het contact tussen de wondwanden geldt nu over de vlakken:
  elke knoop van een wand bij de greep blijft aan zijn kant van het vlak van de andere wand, gemeten langs z (dwars op
  de wond), en waar twee getekende ribben van de twee wanden elkaar kruisen (langs z gezien), blijft de ene ribbe aan
  haar kant van de andere. Twee wanden van vlakke driehoeken gaan het diepst door elkaar op zo'n knoop of kruising;
  met beide is er geen dieper punt (tegenlezing van het herstel, T1; de middens van driehoeken en ribben uit de eerste
  versie voegden niets toe en zijn weg). Het contact duwt alleen langs z en
  kent geen wrijving. Per stap lossen de duwkrachten een complementariteitsprobleem op (duwen waar de spleet sluit,
  nooit trekken), met een vast aantal rondes en een tolerantie van 0,002 mm (structureel). Gemeten: bij de P8-duw
  0,01 mm overlap (was 0,34 mm), langs de scharnierbaan tot 40° hoogstens 0,05 mm, en in een rooster van gedraaide
  grepen (kanteling 30–90°, draaiing ±20–45°, duw 0,75 en 1,5 mm, ook in één stap van 1/120 s) binnen 6 mm van de greep
  nergens meer dan 0,04 mm (het meest bij een duw van 1,5 mm in één stap; in stappen van 0,1 s of langer 0,02 mm). Verder dan het bereik van het contact (`or.wond_contact_mm`, 6 mm) kunnen de wanden
  bij een gedraaide greep tot 0,06 mm door elkaar gaan (gemeten op 7,4 mm); dat ligt buiten het stuk dat het pincet
  meeneemt. Gevolgen: de rekentijd van een stap met contact is ongeveer anderhalf tot twee keer die van 11.2a; in het rooster van P4 eindigen 60 van de 120 standen heel (was
  61); bij 30° op de scharnierbaan zakt de losse bodem 0,022 mm in de tafel (was meer dan 0,05 mm), het diepst rond
  15° (0,076 mm). Een stilstaand pincet laat de vorm staan (geen nieuwe oplossing bij dezelfde stand).
- **A306** (review R11.2, B7; P15 aangescherpt) Een rand die na loslaten aan de naald hangt, staat stil zoals het
  pincet hem liet. Het loslaten zelf scheurt hem niet; beweegt de naald daarna zijwaarts, dan scheurt hij volgens de
  wet van ronde 7 net als een vastgehouden rand, op dezelfde momenten. In werkelijkheid geeft een losse rand mee met de
  naald; dat zit niet in het model (V255). De melding bij loslaten en de uitleg zeggen het.
- **A307** (review R11.2, B6) Glipt een rand met de naald erin, dan blijft hij hangen in de laatste stand binnen alle
  grenzen (gezocht door halveren langs de weg van die stap, 24 keer, structureel), niet in de stand na de
  grensoverschrijding.
- **A308** (review R11.2, B2 en B4) Of het pincet boven de rand sluit, wordt gelezen tegen het oppervlak zoals het
  getekend is (ingedrukt door de naald), zonder de indruk van het pincet zelf. Sluit het pincet op het oppervlak naast
  of buiten de hap, dan zegt de app waarom het niets pakt, ook als de punten het oppervlak net raken.
- **A580** (IC ronde 18A) De poortwachter voor een MDO-onderbouwing is een eenvoudige, controleerbare regel, geen
  taalbegrip. Hij laat door wat aan al deze voorwaarden voldoet:
  - minstens 6 woorden en minstens 3 verschillende inhoudswoorden (geen functiewoord, minstens drie tekens);
  - minder dan 30 % onherkenbare woorden onder de inhoudswoorden. Onherkenbaar is: een woord zonder klinker in kleine
    letters (tenzij een eenheid of afkorting uit een vaste lijst: ml, kg, pvr, ddd …) of in hoofdletters langer dan vier
    tekens, zes medeklinkers op rij, drie dezelfde letters op rij, of langer dan 35 letters;
  - een zin, geen lijst: minstens één Nederlands functiewoord, en als het er maar één is, ook een leesteken dat delen
    verbindt (`,` `;` `:`), zodat telegramstijl ("Aanvallen ondanks propranolol; klepring klein") wel door mag;
  - als de casus trefwoorden heeft: minstens één genoemde afweging. Een trefwoord telt dan alleen als woord: tot drie
    tekens als heel woord ("ok" niet in "ook"), van vier tekens aan het begin of eind van een woord, langer overal
    (samenstellingen zoals "drainproductie"). Trefwoorden die in een optielabel staan, algemene woorden (patiënt, effect,
    doel, risico, samen, blijft) en losse getallen tellen niet mee: de keuze herhalen is geen afweging.
  De trefwoordcontrole die het scherm na het voorleggen toont, is ongewijzigd (ruimer); alleen de poort is strenger.
  Alle grenzen zijn structureel, geen klinische getallen. Een onderbouwing die erdoor komt, kan nog steeds inhoudelijk
  zwak of fout zijn; dat zegt de app.
- **A581** (IC ronde 18A) De poort zit in de schermen, vóór de handeling. De runner, het runlog, de dienstlog en de
  replay zijn ongewijzigd: oude runlogs en gescripte runs met een korte onderbouwing spelen precies na zoals voorheen.
  Een afgewezen onderbouwing staat daarom niet in het runlog; de debrief noemt het aantal wel, zolang de sessie loopt.
- **A582** (IC ronde 18A) Aan bed staat de klok stil zolang het overleg open is, ook na een afgewezen onderbouwing. In de
  dienst loopt de dienstklok door, zoals altijd in de dienst (15.1); het panel legt een afgewezen onderbouwing niet vast.
- **A583** (IC ronde 18A) In een basiscasus (MDO op verzoek, geen trefwoorden in de casus) vervalt de controle "geen
  afweging"; leeg, onzin, te kort en losse woorden gelden wel.
- **A584** (IC ronde 18B) Het taalmodel (`claude-haiku-5-5`, effort laag, gestructureerde uitvoer) leest alleen langs
  de lijst "wat het panel afweegt", voor en tegen per optie, en bij M1–M3 en de dienst de casusgegevens zoals de cursist
  ze zag. Aan bed krijgt het geen titel, beschrijving, leerdoelen, debrief of overdracht van de casus. De eigen
  afwegingen van het panel mogen de diagnose wel noemen (K6: "AV-blok"); daarom verschijnt de feedback aan bed pas in
  de debrief, als de casus voorbij is. Een casus zonder paneloverwegingen gaat niet naar het model.
- **A585** (IC ronde 18B) "genoemd" betekent: aangestipt maar niet uitgewerkt, of genoemd maar in strijd met de casus;
  "inhoudelijk juist": genoemd en passend bij de casus; "ontbreekt": niets over gezegd. Een antwoord dat niet precies
  de afwegingen van de casus beoordeelt (een te weinig, een verzonnen of een dubbel), telt als fout en valt terug.
- **A586** (IC ronde 18B) De sleutel staat alleen in `localStorage` onder `dsim.taalmodel`, los van de instellingen en
  van elke export. De browser roept de API rechtstreeks aan (met de kop voor directe browsertoegang); een `proxy`-veld
  in hetzelfde item vervangt de directe aanroep, en zonder sleutel stuurt de app dan geen enkele inloggegevens mee.
  Er is nog geen scherm voor de proxy en geen proxy-server.
- **A587** (IC ronde 18, review R18 B2) Direct en proxy zijn twee gescheiden standen. Staat er een `proxy` in het item,
  dan gaat elk verzoek daarheen zonder enige inloggegevens, ook als er een sleutel is opgeslagen; de sleutel gaat alleen
  naar `https://api.anthropic.com`. Een keuze om de sleutel met een proxy te delen bestaat niet. Instellingen toont de
  werkelijke bestemming en of er een sleutel is opgeslagen, en heeft een knop om de proxy te verwijderen. Vervangt de
  zin in A586 dat de app "zonder sleutel" niets meestuurt: ze stuurt een proxy nooit iets mee.
- **A588** (IC ronde 18, review R18 B1, B4) Voor het minimum van drie inhoudswoorden telt een token dat met een cijfer
  begint niet mee (123, 4,5, 200ml); "ScvO2" en "CI" tellen wel. Een antwoord van het taalmodel waarin een toelichting,
  de vervolgvraag, de samenvatting of een regel onder "klopt niet" leeg is of alleen uit spaties bestaat, is onbruikbaar
  en valt terug op de trefwoordcontrole. Beide grenzen zijn structureel, geen klinische waarden.
- **A309** (ronde 11.3) Na het uittrekken van de naald blijft een deel van de breedte van het naaldgat open
  (terugveer 0,30, `or.gat_terugveer`, placeholder zonder bron). Daarmee is een goede steek met een ronde naald dicht
  in de drukproef en lekt een gat dat duidelijk zijwaarts belast is; een goede steek met een omgekeerd snijdende naald
  lekt ook (besluit 3), en de debrief zegt dat dat van de naald komt. Een bankproef met kussen, naald, draad en
  waterkolom zou de waarde beslissen (V257).
- **A310** (ronde 11.3) Een gat rekt blijvend op als het zijwaarts meer droeg dan 0,15 × zijn grens (de scheurkracht
  voor de naald, de doorsnijkracht voor de draad), met de helft van de verplaatsing boven die drempel als blijvende
  rek (`or.gat_rek_drempel`, `or.gat_rek_blijvend`). Een gat dat scheurt of doorgesneden wordt, begint opnieuw te tellen.
  De drempel blijft tot het speelmoment, waar hij net boven de piek van gewone steken wordt gelegd (besluit 4, V258).
- **A311** (ronde 11.3) De drukproef gebruikt een lage, vaste druk op een oefenkussen (30 mmHg, `or.drukproef_druk_mmhg`)
  met water als proefvloeistof; geen bloeddruk. Elk gat telt als rond gat met dezelfde randlengte (een spleet gaat
  onder druk open tot rond: de stroom door een spleet is daardoor een bovengrens). Alleen de steekgaten worden
  getest; de wondlijn tussen de steken telt als dicht tot ronde 12. Elke opening telt als lek (V259).
- **A312** (ronde 11.3) Een schuine insteek en herhaald wrikken lekken in dit model niet op zichzelf: alleen als ze het
  gat zijwaarts belastten boven de rekdrempel (V260). Het paneel en de debrief zeggen het.
- **A313** (review R11.3, B1) De blijvende rek van een gat is de grootste van de rekken per bron: de naald tegen de
  scheurkracht, de draad tegen de doorsnijkracht, elk met zijn eigen piek. Dat de belasting van de naald en die van
  de draad elkaar niet optellen, is een modelkeuze (V261). De rek daalt daardoor nooit als een bron met een andere
  grens het overneemt; scheur en doorsnijding zetten beide pieken terug. `gatPiek` blijft de grootste fractie, met de
  grens waarmee ze gemeten is.
- **A314** (review R11.3, B2 en B5) (1) Een gat van een hap die het model niet kon beoordelen (11.2b) blijft
  "niet beoordeeld" zolang er geen draad van een voltooide steek in ligt; een latere geldige steek door hetzelfde gat
  telt, ook als de eerdere hap al is weggehaald. De melding en de teller van die eerdere hap blijven. (2) Klasse,
  opening en stroom volgen één vergelijking, in mmHg: dicht tot en met de lekdruk, lekt erboven. Een ring precies
  zo groot als de draad is dicht bij nul druk en lekt bij elke druk erboven; een wijdere ring lekt in rust; een gat
  zonder draad lekt altijd. Gelijk is gelijk binnen 1e-12 relatief (`FIT_REL`, afrondingsruis, geen klinische
  ondergrens).
- **A315** (review R11.3, B3) De draad wordt in deelstappen getrokken (hooguit 1/240 s elk). Is `dt` in exacte rekenkunde
  een geheel aantal deelstappen, dan telt een rest van 1e-6 deelstap of minder niet als extra deelstap
  (`PULL_SUB_ROUND`): zo geeft dezelfde rechte beweging bij elke beeldsnelheid dezelfde deelstappen. Verandert alleen
  de uitkomst in de haarlijngevallen waar de beeldsnelheid de uitslag bepaalde. Gemeten over 10, 30, 60, 120, 1000 Hz en
  de onregelmatige reeks: spreiding van de piek 1,7e-13 relatief bij 10,464 mm/s (was 3,2e-5) en 9,3e-8 bij 150 mm/s.
- **A316** (review R11.3, B4) Elke regel van de drukproef noemt voor elk beoordeeld gat de proefdruk, de lekdruk en
  de stroom. Een positieve waarde onder 0,01 staat als "< 0,01", nooit als nul (`SHOWN_MIN`, weergave, geen
  modelwaarde). De tekst over de placeholders noemt nu ook viscositeit en dichtheid van de proefvloeistof.
- **A330** (ronde 11.4) Een weefsel is een blok van dat materiaal, minstens 2 mm dik, met dezelfde steek als op het
  kussen (insteek en uitsteek aan de bovenkant); een hap door de onderkant blijft een fout en heet in een weefsel "door
  het weefsel heen". Een echte dunne wand, een steek door de volle wanddikte en lagen (een prothese op weefsel) zijn niet
  gemodelleerd (besluit 1 van 11 december; ronde 13). Alle waarden van de vier weefsels (`or.weefsel_<weefsel>_<veld>`,
  het kussen met zijn bestaande ids) zijn placeholders, eigen modelkeuze zonder bron (V275).
- **A331** (ronde 11.4) De snijkracht, de wrijving per mm en de verbleekkracht van atrium, aorta en prothese zijn die van
  het kussen: de meting (`scripts/dev/r11_4/proef0_weefsels.ts`) verschoof alleen dikte, E, prik-, scheur- en
  doorsnijkracht, zijwaartse stijfheid en terugveer, en haalt daarmee het doel van 11.4. De verbleekkracht van de
  prothese is een waarde zonder betekenis: een prothese verbleekt niet (A334).
- **A332** (ronde 11.4) De stijfheid buiten het werkgebied (`or.indent_k1_n_mm`, `or.indent_k2_n_mm2`) schaalt met E van
  het weefsel ten opzichte van het kussen, zodat binnen en buiten het werkgebied hetzelfde weefsel geldt. Voor het kussen
  is de factor 1 en verandert niets.
- **A333** (ronde 11.4) De prothese lekt zoals in het echt (besluit 3 van 11 december), tot een bron of expert anders zegt:
  placeholder terugveer 0,90, waardoor elk naaldgat een beetje lekt (1,4 ml/min bij 30 mmHg bij een goede steek). De
  debrief zegt dat het lek van het materiaal komt, dat het om een niet-poreuze prothese zonder dichtingsmiddel gaat en
  dat dit niet met een bron is nagekeken. Een eerste zoektocht (11 december, niet nagelezen) wees op verschil per
  materiaal (ePTFE tegenover geweven polyester): zonder gecontroleerde bron staat het niet in het register (V276).
- **A334** (ronde 11.4) Een prothese verbleekt niet: kleurverandering is een eigenschap van levend weefsel. Het scherm toont
  er geen en het paneel zegt dat er geen kleursignaal van te hard drukken is. `verbleekt` is een eigenschap van het
  materiaal in de code (`VERBLEEKT` in `weefsel.ts`), geen modelwaarde.
- **A335** (ronde 11.4) De export van een poging in een ander weefsel dan het kussen heeft formaat `dsim-or-poses/7` met een
  blok `weefsel` (naam, alle waarden van het profiel en `verbleekt`); het naspelen hangt niet van het register af. Een
  poging op het kussen houdt haar formaat, byte voor byte, en het model heet nog `ok-11.3` omdat geen bestaande invoer een
  andere uitkomst geeft. De waarden van de wond (A288) blijven voor ronde 12.
- **A336** (ronde 11.4) De berichten van het kussen blijven zoals ze waren (bitgelijk, W2). In een ander weefsel noemt elk
  gevolg het weefsel ("in de kwetsbare aorta") en de grens met het getal; de melding dat de draad het uitsteekgat
  uitscheurt noemt de doorsnijgrens alleen in een ander weefsel dan het kussen.
- **A337** (ronde 11.4) Na een scheur verschilt de rest van de belasting per beeldsnelheid in de laatste cijfers (orde
  1e-15, ook in het kussen van 11.3). W5 eist daarom bitgelijk alleen waar niets scheurt; na een scheur zijn de
  gebeurtenissen, de volgorde en de aantallen gelijk en de plaats en de belasting gelijk binnen 1e-9.
- **A338** (ronde 11.4, tegenlezing T4) De prothese is 2,5 mm dik (de meting had 2 mm): de leerboekhap is 2 mm diep en lag
  in 2 mm precies op de grens van "te diep" (een goede steek haalde zijn eigen doel niet, en ongeveer de helft van de
  handen viel door de bodem). Met 2,5 mm is de marge van de leerboekhap 0,5 mm, zoals in het atrium; een hap van 2,6 mm
  is nog steeds te diep. Eigen modelkeuze, zonder bron (V275).
- **A339** (ronde 11.4, tegenlezing T1) Het profiel van een weefsel gaat over de registerwaarden heen vóórdat de naald zijn
  schaling toepast (`withNeedle(weefselParams(orParams(), weefsel), naald)`); de prik-, scheur- en doorsnijkracht van
  een weefsel zijn dus de basis voor de standaardnaald, en een andere naald of draad schaalt ze in elk weefsel op dezelfde
  manier als in het kussen. Bij het naspelen controleert de sim of de parameters die combinatie van profiel en naald zijn.
- **A340** (review R11.4, B1) Het aantal deelstappen van het doorhalen krijgt voor de afstand dezelfde afrondingsmarge als
  voor de tijd (`PULL_SUB_ROUND`, review R11.3 B3): een afstand van precies vijf deelstappen komt als som van beeldtijden
  een haar boven vijf uit en werd zes. Het bewijs is dat de uitkomst van het handmatig doorhalen nu bij elke beeldsnelheid
  gelijk is (en bij elke deelstapgrootte van 0,25 tot 0,0125 mm); een **convergentieproef** (welke uitkomst fysisch juist
  is, bij een piek op 0,9996 van de grens) is niet gedaan: de reviewer stelt R3 voor, en dat is aan het overleg (V279).
- **A341** (review R11.4, B2, B3) De export van een poging in een ander weefsel (formaat 7) bewaart in het blok `weefsel`
  ook de instellingen van de drukproef (`drukproef.lek`: de zes waarden), de uitslag per gat (`drukproef.gaten`: klasse en
  stroom) en de schaling van de naald waarmee de parameters zijn gemaakt (`naaldschaal`). Het naspelen gebruikt de
  bewaarde instellingen en vergelijkt de uitslag; de controle van de parameters tegen het profiel gebruikt de bewaarde
  schaling. Een export van 11.4 zonder die velden speelt na zoals voorheen (register van nu) en zegt dat de drukproef
  niet is vergeleken (`nietVergeleken`). Het formaat blijft 7 (alleen optionele velden erbij; het model blijft
  `ok-11.3`). Een poging op het kussen houdt haar export byte voor byte (W2): daar blijft de drukproef buiten de export
  en zegt het scherm dat die niet is vergeleken.
- **A342** (review R11.4, B4) Paneel, uitleg en resultaat noemen de grenzen van dit weefsel met deze naald (de waarden van
  `sim.p`); de basis van het weefsel zelf, zonder naald, staat er apart bij. Eén functie (`weefselNote(k, p)`) voor
  paneel en debrief.
- **A343** (review R11.4, B5, B6) Of een weefsel verbleekt is een eigenschap van het materiaal (`VERBLEEKT` in de code); een
  export die dat tegenspreekt wordt geweigerd. De test van W3 voor de prothese leidt de verwachting af van de terugveer
  in het register (gat na terugveren breder dan de draad: lekt); dat een standaardsteek bij de waarde van het register
  lekt is besluit 3 van 11 december en staat als aparte test, die een expert met de waarde mag aanpassen.
- **A344** (review R11.4, tegenlezing T2) Het model heet nu `ok-11.4` (was `ok-11.3`): het herstel van B1 geeft bij een doorhaalbeweging
  waarvan de afstand per beeld een veelvoud van 0,25 mm is een andere uitkomst dan voorheen (les 27). Een export van
  `ok-11.3` meldt dat de uitkomst van het naspelen kan verschillen. Dit vervangt wat A335 zegt over de naam; de
  kussen-exports zijn voor al het andere bytegelijk gebleven (W2). Daarmee zijn de gemerkte regels van de lijsten N5, P7 en Q7
  (de modelnaam in de tests van eerdere rondes) en hun hashes aangepast.
- **A345** (review R11.4, tegenlezing T3, T4, T7) Het blok `drukproef` van een export is heel of geweigerd (instellingen en een
  uitslag per gat); de terugveer die twee keer in het blok staat moet gelijk zijn. De drukproef rekent verder met waarden
  van de maas van het kussen uit het register (o.a. de dwarscontractie `poisson`): die staan niet in het blok, zodat een
  gewijzigd register op die waarden het naspelen kan laten afwijken. Dat bestond al in 11.4 en is hier niet veranderd;
  `same: false` meldt het dan eerlijk.
- **A518** (review R17.3a, B1–B6) (1) Monitor en afgedrukt ECG tekenen bij JET beide de boezemfrequentie van het model;
  de oude tekenconventie (0,7 × de kamerfrequentie) is vervallen. (2) Het ECG-blad groeit mee met de monsters: 10 mm
  per mV blijft, de rijhoogte volgt de grootste uitslag naar boven en naar beneden; er wordt niets afgekapt en elk
  monster (500 per seconde) wordt getekend. (3) Staan twee registerwaarden elk binnen hun bereik maar samen niet te
  tekenen (de extra vectoren van het rechterbundeltakblok worden groter dan de hoofdvector), dan zegt de uitslag dat
  het ECG niet te tekenen is; dat is een beperking van het model, geen bevinding bij de patiënt. (4) Bij een snel ritme
  waarbij tussen het einde van de T-top en het volgende complex minder dan 15 ms overblijft (structurele drempel in de
  tekening, geen klinische waarde), zegt de uitslag dat breedte, spikes en ST niet betrouwbaar af te lezen zijn.
- **A507** (IC 15.2a, T1 en T2) Een alarm met hoge of middelhoge prioriteit dat de dienstdoende niet ziet en dat nog
  loopt, wordt na `dienst.alarm_escalatie_hoog_s` (60 s) of `dienst.alarm_escalatie_middel_s` (180 s) een telefoontje
  van de verpleegkundige van het bed; een alarm met lage prioriteit niet. Neemt niemand op binnen `dienst.achterwacht_s`
  (60 s), dan wordt de achterwacht ingeschakeld, ook als je opnam en ophing zonder naar bed te gaan (tegenlezing T3). De
  IC openen haalt een rinkelend telefoontje van de verpleegkundige op ("aan bed"). Na het einde van de IC-casus belt
  niemand meer (tegenlezing T6). Aanvulling A2: stopt het alarm of eindigt de casus terwijl haar telefoontje overgaat,
  dan vervalt het ("vervallen", geen achterwacht), zoals een alarm dat vóór zijn deadline stopt niet escaleert; hing je
  op, dan volgt de achterwacht alleen als het alarm op haar deadline nog loopt. Escalatie gaat per alarm, niet per bed: bij een stilstand kunnen drie telefoontjes van
  dezelfde verpleegkundige tegelijk overgaan (tegenlezing T8). Alle tijden placeholder, eigen modelkeuze (V374). Het
  register van de dienst (`dienst.json`) valt buiten de vingerafdruk van analyse R6b-A.4: geen patiëntmodel leest het.
- **A508** (IC 15.2a, besluiten 1a en 2a) Het MDO in D2 besluit 600 s na zijn begin zonder jou als er geen voorstel is
  vastgelegd, met de eerste optie van de neiging van het panel (M2: correctie). Binnengaan op de deadline is geen
  besluit. Was je erbij zonder voor te leggen, dan heet het "zonder jouw voorstel" (tegenlezing T5). Telefoontjes: één
  lijn; opnemen zet je focus op de telefoon voor de duur van het gesprek, daarna kies je een antwoord; naar een andere
  taak gaan hangt op ("afgebroken"). Een afgebroken gesprek van buiten zonder antwoord heeft het gevolg van niet
  opnemen (aanvulling A1, vervangt "geen gevolg"): op de deadline, of meteen als je pas na de deadline ophangt, met de
  zin "Opgehangen zonder antwoord" ervoor. Anders ontloopt opnemen en meteen ophangen elk gevolg (dezelfde maas als
  tegenlezing T3 bij de verpleegkundige). Het overzicht zegt "opgehangen zonder antwoord", nooit "op tijd". Een gesprek
  moet vóór de laatste stap van de dienst beantwoord kunnen worden, anders start de preset niet (aanvulling A3). "Alles
  klaar" wacht tot zo'n gevolg er is. Wie aan de lijn blijft tot het einde van de dienst zonder te antwoorden, krijgt
  geen gevolg: het gesprek heet dan "niet beantwoord" en het eindoverzicht noemt de beller (tegenlezing aanvulling T5). Een antwoord verandert niets aan een patiënt. Bij het einde heet een
  telefoontje dat nog overgaat of aan de lijn is "niet beantwoord", een dat nog moest komen "niet begonnen". De inhoud
  van de drie telefoontjes in D2 is fictief en placeholder (V375).
- **A509** (IC 15.2a) Volgorde binnen een stap: eerst de invoer van die stap (wisselen, opnemen, voorleggen), dan de
  stap van de taken, dan de deadlines van die stap. Oppakken op de deadline telt dus als op tijd. Een deadline op of na
  het einde van de dienst verloopt niet. Een gevolg is nooit "in beeld": het geeft altijd een signaal (de pieper telt
  `Dienst.signalen`). Gezien bij ontstaan is een gevolg alleen op het scherm dat het toont: de IC of het MDO voor hun
  eigen gevolg, het overzicht voor een gevolg van de telefoon. Een extra taak (15.2b) meldt items met `Dienst.meld`;
  een deadline die geen positief aantal seconden is, geeft een fout. Intern logformaat `dsim-dienst-intern/2`; een log
  van /1 wordt geweigerd.

- **A346** (OK 10.2, besluit 18) Vier modelwaarden zonder bron in `needles.json`, alle placeholder: de houdkracht van het
  pincet op de naald (`pincet.houdkracht_naald_n`, 2 N; 0,5–5), de stijfheid van de hand aan de naaldvoerder
  (`naaldvoerder.handstijfheid_n_mm`, 2 N/mm; 0,5–5) en aan het pincet (`pincet.handstijfheid_n_mm`, 1 N/mm; 0,5–5), en
  het deel van de puntbreedte dat de naald moet kruisen om gepakt te worden (`pincet.kruis_deel`, 0,5; 0,25–1). Ze
  staan in de export onder `setup.forceps`; een export van vóór 10.2 krijgt ze uit het register.
- **A347** (OK 10.2, kleine keuze 26) Bij de dubbele greep telt alleen een verschil in plaats tussen de twee handen, niet
  in draaiing. Het verschil wordt per vaste stap verdeeld over drie veren in serie met de starre naald (hand aan de
  naaldvoerder, hand aan het pincet, de gaten met de stijfheid die de maas voor een verschuiving van 1 mm geeft). Een
  naald die buigt of in het pincet draait, zit niet in het model.
- **A348** (OK 10.2, L10) Wat het pincet pakt, is meetkunde: het deel van de naald tussen de punten (binnen de halve
  opening waarmee het pincet begon te sluiten) en over het vlak van een punt (de puntbreedte langs en dwars op het
  pincet), gemeten als hoe ver de naald het greepvlak kruist. Alleen het deel buiten het weefsel en achter de vrije punt
  telt. Zou een punt op de kaken van de naaldvoerder sluiten, dan pakt het niets, ook als er naast de kaken genoeg
  vrij is. De naald wordt niet naar het midden van de punten getrokken: hij blijft waar hij was (geen sprong).
- **A349** (OK 10.2, L13, L14; herzien na review R10.2, B1, B2, B7) Houdt het pincet de naald, dan wordt een vaste stap
  geknipt op het eerste moment waarop de houdkracht of een scheurgrens is gehaald, op de tijdlijn van beide handen. Tot dat
  moment speelt de stap gewoon, daarna met wie de naald nog heeft. Glippen en scheuren vallen zo elk op hun eigen moment, in
  de volgorde van de getallen. Na glippen uit de dubbele greep veert de naald in het weefsel meteen terug naar de hand van de
  naaldvoerder; daarbij kan een gat alsnog scheuren. Houdt niemand hem meer, dan blijft hij staan waar hij glipte. Met alleen het pincet
  in de doorhaalfase stopt het doorhalen op het moment van glippen.
- **A350** (OK 10.2, kleine keuze 21) Houdt alleen het pincet de naald, dan draait het wiel de naald om haar eigen
  middelpunt langs haar boog, en schuift de greep langs de naald; de greep blijft tussen de vrije punt en de draad.
- **A351** (OK 10.2, kleine keuzes 22–24) Een naald die niemand vasthoudt buiten het weefsel valt: één fout. De simulatie
  geeft hem terug in de naaldvoerder op de plek waar hij viel, geladen zoals de cursist laatst laadde; draad en steek
  blijven. Laden uit het pincet buiten het weefsel is een nieuwe lading (ook voor de volgende naalden) en telt als
  overgeven.
- **A352** (OK 10.2, tegenlezing T6) Laat de naaldvoerder los terwijl de handen een verschil hebben, dan blijft de naald
  waar ze staat en neemt het pincet haar zo over (geen sprong, zoals L11 vraagt); de spanning van het verschil verdwijnt.
  Gaat het pincet open, dan blijft ze ook staan en neemt de naaldvoerder haar daar over (herzien na review R10.2, B6: eerst
  veerde ze terug). Alleen bij glippen veert ze terug. De stijfheid van de gaten bij de dubbele greep wordt gelezen met
  een verschuiving van 0,001 mm, alle gaten samen, en alleen het deel van de verschuiving dat de naald bij een gat
  verplaatst (tegenlezing T1).
- **A353** (OK 10.2, tegenlezing T2) Houdt alleen het pincet de naald, dan draait het wiel haar alleen na de uitsteek
  (uitdraaien en doorhalen). Daarvoor gaat de naald waar het pincet haar brengt; de app zegt dat één keer per greep.
- **A530** (IC 15.2a, review R15.2a B1) De dienstbalk toont de nieuwste vier wachtrij-items en daarnaast elk telefoontje
  dat nog overgaat, hoe oud ook, in volgorde van ontstaan: de regel van een telefoontje heeft de enige knop om op te
  nemen. "En N eerder" telt wat niet in beeld staat. Vier is indeling, geen klinische waarde.
- **A531** (IC 15.2a, review R15.2a B2; vult A507 aan) Hangt de dienstdoende na de deadline van de verpleegkundige op
  voordat het gesprek klaar is, dan wordt de achterwacht ingeschakeld aan het eind van de stap van het ophangen, tenzij
  hij in die stap naar het bed gaat, het alarm voorbij is of de casus is afgelopen. Vóór of op de deadline opgehangen:
  op de deadline, zoals in A507. De tekst onderscheidt "je nam op, maar hing op" van "niemand nam op". Wie het gesprek
  uitluistert, krijgt geen achterwacht (ongewijzigd). De tijden blijven placeholder (V374, V340).
- **A532** (IC 15.2a, review R15.2a B4) Een telefoontje dat op stap 0 begint, gaat over zodra de klok na de overdracht
  wordt vrijgegeven: één keer, op stap 0 en met dezelfde deadline. Houdt ook de pauze de klok vast, dan pas na de pauze.
  De dienstlog legt de overdracht niet vast. Een dienst die tijdens de overdracht wordt beëindigd, legt zo'n telefoontje
  daarom vast als "niet beantwoord", hetzelfde als bij het naspelen.
- **A354** (OK 10.2, review R10.2 B3, B4, B5, B7) Het verschil tussen de handen telt vanaf het moment dat de tweede hand pakt
  (G of C), niet vanaf de eerste stap daarna, en de tijd van de dubbele greep loopt van dat moment tot loslaten of glippen.
  Sluiten pakt de naald ook als de punten de naalddikte tussen twee vaste stappen passeren. Wat het wiel na de laatste stap
  van een beeld nog vraagt, telt mee in de volgende stap.
- **A355** (OK 10.2, review R10.2 B1) Een stap met de naald in het pincet wordt in stukken van hooguit 0,25 mm handweg op een
  grens nagekeken (structurele constante, geen klinische waarde). Gaten die binnen 0,01 mm handweg na elkaar scheuren,
  tellen als één scheur, zoals gaten in één stap (regel N13 van 11.1). Stuit de bek van de naaldvoerder, dan geldt nog de regel van
  10.0: de rest van de beweging vervalt, dus een grote en een kleine stap kunnen daar verschillen.
- **A356** (OK 10.3, beslispunt 1, besluit van de gebruiker op 27 december 2026) Het pincet drukt op de snede van 11.2 met een
  tafel onder de losse rand: een harde, vlakke ondergrond op de hoogte van de onderkant van het blok, waar de losse bodem
  op rust en van los kan komen. De tafel geldt alleen voor drukken; een vastgehouden rand houdt de glipgrens van 11.2a. Placeholder:
  of een wondrand in de operatie op iets rust, is een vraag voor de expert (V283).
- **A357** (OK 10.3, beslispunt 2, besluit van de gebruiker op 27 december 2026) Het weefsel naast het drukkende pincet wordt voor
  de naald niet stijver. Het gevolg: het optillen bij de uitsteek verandert nauwelijks door tegendruk. De app zegt dat het
  niet is gemodelleerd.
- **A358** (OK 10.3, besluit 19 en beslispunt 3, besluit van de gebruiker op 27 december 2026) Te hard drukken is meer dan 1,5 N
  (`pincet.drukgrens_n`, bereik 0,5–3 N) in kussen, atrium en aorta. In de prothese telt het niet als fout: 1,5 N is daar 0,17 mm.
  Een modelgrens zonder bron; melding, paneel en debrief zeggen dat.
- **A359** (OK 10.3a) Een pincetpunt die over de wond steekt, raakt ook de andere rand. De onderkant van de punt loopt daarvoor op
  van het midden naar de zijkant (`pincet.onderkant_oploop` 2, bereik 1,5–4): recht boven de wond gaan beide randen even diep, op een
  kwart van de puntbreedte staat de andere rand op rusthoogte, en aan de zijkant raakt hij hem niet meer. Eigen modelkeuze, geen bron.
- **A360** (OK 10.3a) Het oppervlak onder het drukkende pincet is lineair elastisch en quasi-statisch gerekend, zonder draaiing
  van de cellen (anders dan de greep van 11.2a, die de vorm herbouwt). Het pincet duwt met het vlekje van 11.1, met de kracht die
  het oppervlak recht onder de punt op de diepte van de punt brengt. De wanden schuiven zonder wrijving langs elkaar; elke knoop van
  een wand wordt tegen het vlak gehouden waar hij nu tegenover ligt. Kruisen twee ribben elkaar, dan duwen die elkaar ook weg. Een knoop die minder dan 0,02 mm verschoof, houdt zijn tweeling.
- **A361** (OK 10.3a) Zolang de naald de druk niet voelt (tot 10.3b) hebben naald en pincet elk hun eigen maas; het scherm telt ze op en
  brengt om en om elk instrument op zijn plek. Binnen ongeveer 1 mm van elkaar lukt dat niet altijd: tilt de naald het weefsel van
  onderen op met het pincet er 0,8 mm naast, dan steekt de punt 0,18 mm door het getekende weefsel. Krachten en score lezen dit beeld niet.
