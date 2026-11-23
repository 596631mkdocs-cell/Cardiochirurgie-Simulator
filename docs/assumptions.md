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
