# Fysiologiemodel R1a (engine 0.1.0)

Dit document beschrijft het model zoals het in `packages/physio-engine` is gebouwd, laag voor laag, met elke aanname
gelabeld. Het model is **plausibel, niet nauwkeurig**: alle getallen staan als placeholder in het parameterregister
(`packages/parameters/data/*.json`, `validation_status = placeholder`) en moeten door klinisch experts worden beoordeeld.
Er staan geen klinische getallen in de code; de lintregel `no-magic-numbers` bewaakt dat voor de engine.

## Algemeen

- **Tijdstap**: vaste stap van 1 s (§8.6). Langzame toestanden (volumes, reflex, farmaca, PaCO2, lactaat, urine,
  rekrutering) worden geïntegreerd met de exacte oplossing van dx/dt = (doel − x)/τ over de stap. De circulatie zelf
  wordt per stap quasi-stationair opgelost (snijpunt van hart- en veneuze-returncurve); de reflex en de farmaca geven
  de dynamiek. Snelle overgangen (< 1 s, zoals de volumeverschuiving tussen grote en kleine circulatie) worden dus als
  evenwicht berekend. *Aanname A-M1.*
- **Determinisme**: de engine gebruikt geen willekeur. Ruis zit alleen in het meet- en labmodel, met een geseede
  generator (mulberry32) waarvan de toestand in de patiënttoestand staat. Zelfde invoer → bitgelijke uitkomst.
- **Kalibratie**: het register beschrijft de patiënt zoals die op t = 0 wordt waargenomen (met de lopende medicatie,
  sedatie en beademing). `createPatient` leidt de modelconstanten zo af dat die waarneming een exacte evenwichtstoestand
  is: SVR0 = (MAP0 − CVD0)/CO0, PVR0 = (mPAP0 − LAP0)/CO0, Rvr = (MSFP0 − CVD0)/CO0, Cven = Vstressed/MSFP0,
  SVmax uit het slagvolume en het werkpunt op de functiecurve, arteriële compliantie uit de polsdruk.
  Medicatie-effecten bij aanvang worden eruit gedeeld ("intrinsieke" waarden). *Aanname A-M2.*
- **Setpoint van de baroreflex** is de MAP bij aanvang (de reflex is neutraal in de uitgangstoestand). *Aanname A-M3.*
- **Veiligheidsgrenzen** (§8.1): HR, SVR/PVR, contractiliteit, stressed volume, shunt, PaO2, PaCO2, pH, lactaat en Hb
  worden begrensd (groep `safety.*`). Bij het overschrijden logt de engine één waarschuwing "Model buiten geldigheid".

## L0 – statische relaties

`MAP = CO · SVR + CVD`, `CO = HR · SV` (SVR in Wood-eenheden, 1 WU = 80 dyn·s·cm⁻⁵). In het lab als rekenblad zonder tijd.

## L1 – Guyton, Frank-Starling, afterload en baroreflex

- Veneuze terugstroom: `VR = (MSFP − CVD)/Rvr`, `MSFP = Vstressed/Cven`, `Vstressed = Vtotaal − Vunstressed − Vpulm`.
- Hartfunctie: `SV = SVmax · c · fill(HR) · g(MAP) · (1 − e^{−(CVD − Pit)/k})`, met contractiliteit c, transmurale
  vullingsdruk CVD − Pit (Pit = intrathoracale druk) en vullingsconstante k (register `hemo.k_rv`).
- Afterload: `g(P) = 1 / max(vloer, 1 + β_eff·(P/Pref − 1))`, `β_eff = β·(1 + gain·max(0, 1 − c))`: een falend hart
  is gevoeliger voor afterload. *Aanname A-L1-1.* (vorm uit §8.4; de toevoeging voor het falende hart is eigen)
- Vullingstijd: `fill(HR) = (1 − e^{−tdia/τfill}) / (1 − e^{−tdia0/τfill})`, `tdia = RR − tsys`,
  `tsys = tsys0·(RR/RR0)^e`. Bij neonaten is de preloadreserve klein (lage k), waardoor de CO sterker met de
  frequentie meebeweegt (§8.4). *Aanname A-L1-2.*
- Oplossing: het snijpunt wordt per stap gevonden met een begrensde wortelzoeker (Illinois/regula falsi met
  bisectie-terugval) op de CVD tussen Pit en MSFP; de residu-functie is monotoon, dus het snijpunt is uniek.
- Baroreflex (§8.4): `e = (MAPset − MAP)/MAPset`, `σ = tanh(g·e)`, doelen `HR0(1 + aHR·σ)`, `SVR0(1 + aSVR·σ)`,
  `Vu0(1 − aV·σ)`, elk met een eigen tijdconstante. De reflex gebruikt de MAP van de vorige stap (1 s latentie).
  Sedatie verkleint g (`baro.sed_damping`). In het lab is de reflex uit te zetten.
- Vocht (§8.5): een bolus loopt met een vaste snelheid in; per vloeistof verdwijnt een deel (`fluid.*.f_loss`) met
  tijdconstante τ naar het interstitium. Erytrocyten verhogen Hb met een vuistregel per mL/kg (geen hemodilutiemodel
  tot L4). *Aanname A-L1-3.*
- Tot L4 (§8.6): urine is een logistische functie van de MAP met een vertraging. Basale urine en onderhoudsinfuus
  worden geboekt in de vochtbalans maar veranderen het circulerend volume niet (ze worden geacht in evenwicht te zijn).
  Alleen de **extra** urine door een diureticum onttrekt volume (§8.5 "volume omlaag via diurese"). Drainverlies en
  gescript verlies (`volume_loss_ml_min`) onttrekken volume zonder hemodilutie. *Aanname A-L1-4.*
- Farmaca (§8.5): eerste-orde kinetiek met aparte aan- en uitwas-tijdconstanten en een effectcompartiment
  (`dCe/dt = (Cp − Ce)/τe0`); effect `E = Emax·Ce^h/(EC50^h + Ce^h)` per doelgrootheid; effecten van verschillende
  middelen vermenigvuldigen. "Concentratie" is genormaliseerd naar dosis-eenheden (µg/kg/min enz.), zodat EC50 de
  dosis met half-maximaal effect bij evenwicht is. Sedatie combineert additief in respons: `S = 1 − Π(1 − Ei)`.
  *Aanname A-L1-5.* Noradrenaline heeft naast het SVR-effect een kleine venoconstrictie (niet in §8.5 genoemd, zie
  open vragen).

## L2 – twee ventrikels in serie

- RV: vulling uit de systemische venen (CVD), afterload `PAP = CO·PVR + LAP`. LV: vulling uit de pulmonale venen (LAP),
  afterload `MAP = CO·SVR + CVD`.
- Kleine circulatie als tweede compartiment met compliantie `pulm.c_pul` en terugstroomweerstand `pulm.r_vr_pul`
  (kinderen allometrisch geschaald). Het beschikbare stressed volume verdeelt zich over beide circulaties.
- Oplossing: buitenste wortelzoeker op het pulmonale stressed volume tot RV-output = LV-output; binnenin per ventrikel
  het Guyton-snijpunt, gekoppeld via PAP en MAP (vaste-puntiteratie, sterk contraherend). Dit is equivalent aan het
  gegeneraliseerde veneuze-returnoppervlak (Uemura).
- Bij hoge LAP stijgt in L3 de shuntfractie (longcongestie).

## L3 – zuurstoftransport, gasuitwisseling, lactaat en zuur-base

- Alveolaire gasvergelijking, Hill-curve met Bohr-effect op P50, zuurstofinhoud en veneuze bijmenging:
  `CaO2 = CcO2 − (Qs/(1 − Qs))·VO2/(10·CO)`. De arteriële en gemengd-veneuze PO2 volgen uit een begrensde
  Newton-iteratie op de inhoudscurve (convergentie getest).
- Verbruik wordt aanbodafhankelijk boven een maximale extractie (`o2.er_max`). *Aanname A-L3-1.*
- Shunt = 1 − (1 − basis)(1 − atelectase)(1 − congestie). PEEP rekruteert een deel van de basis- en atelectaseshunt
  met tijdconstanten voor rekrutering en derekrutering. PEEP verhoogt de intrathoracale druk (deel van de gemiddelde
  luchtwegdruk), wat de veneuze terugstroom en de CO verlaagt.
- CO2: `PaCO2 → 0,863·VCO2/VA` met tijdconstante `co2.tau`; dode ruimte = anatomisch + alveolair, waarbij de
  alveolaire dode ruimte stijgt bij een lage CO (daardoor daalt de etCO2 bij een lage output).
- Spontane ademhaling: gekalibreerd op PaCO2 = `co2.paco2_0`; ademprikkel stijgt met PaCO2 en bij PaO2 onder een drempel,
  daalt met sedatie/opioïden.
- Zuurstofsystemen bij spontane ademhaling (ronde 1). Neusbril: FiO2 stijgt per L/min tot een maximum; masker: vaste
  FiO2. High flow: de gemiddelde luchtwegdruk stijgt lineair met de flow (`o2dev.hfnc_peep_per_lpm`, Parke e.a.,
  Respir Care 2011, doi:10.4187/respcare.01106) en werkt als PEEP. Ligt de flow onder de piekinspiratoire flow
  (`o2dev.pif_per_ve` × ademminuutvolume), dan wordt kamerlucht meegezogen:
  `FiO2,alv = (min(flow, PIF)·FiO2,ingesteld + max(0, PIF − flow)·0,21) / PIF`. High flow spoelt een deel van de
  anatomische dode ruimte uit (`o2dev.hfnc_vd_washout_max` × min(1, flow/PIF)). *Aanname A58.* Gevolg in V6: bij FiO2
  0,5 geeft 50 L/min meer positieve druk en een hogere PaO2 dan 20 L/min; de PaCO2 verschilt licht (minder dode ruimte,
  maar ook minder hypoxische ademprikkel).
- Lactaat (§8.4): `dL/dt = P(DO2/VO2) − k·L`, met een logistische toename van de productie onder de kritieke verhouding,
  plus aerobe productie door adrenaline.
- Zuur-base: zie ADR-0002. Toestand = standard base excess; lactaat verlaagt het BE één op één; pH en HCO3 volgen samen
  uit Henderson-Hasselbalch en de Van Slyke-benadering uit §8.4.
- PVR: `PVR0 · f(PAO2) · g(pH) · stress · medicatie · scenario`, met f en g genormaliseerd op de uitgangswaarden
  (hypoxische vasoconstrictie en acidose verhogen de PVR; iNO, milrinon en sedatie verlagen of dempen). Gewenning aan
  iNO bouwt langzaam op en geeft een rebound na abrupt stoppen.

## Regressie over lagen

De vaste referentieset (`packages/physio-engine/test/reference-set.ts`) draait op L1, L2 en L3. L1 wordt vergeleken met
opgeslagen referentiewaarden (`test/reference/l1-reference.json`, tolerantie 1e−6). L2 en L3 moeten binnen deze
gedocumenteerde tolerantie van L1 blijven:

| Grootheid | Tolerantie | Grootste gemeten afwijking (engine 0.1.0) |
| --- | --- | --- |
| MAP | ±5 % | 3,2 % |
| CO | ±10 % | 8,3 % (vochtbolus 10 mL/kg) |
| HR | ±8 % | 6,1 % |
| SVR | ±6 % | 4,7 % |
| SV | ±15 % | 13,6 % |
| CVD | ±1,5 mmHg | 0,95 mmHg |

**Verklaring van de afwijking.** In L2 verdeelt extra volume zich over de grote én de kleine circulatie en staan twee
functiecurves in serie. De vullingsrespons is daardoor iets vlakker (bij 10 mL/kg vocht stijgt de CO 8 % minder dan in
L1) en bij globaal falen stijgt de CVD meer, omdat ook de LV-vulling oploopt. Dat is een bewuste verfijning, geen fout.
L3 voegt bij normale bloedgassen vrijwel niets toe aan de hemodynamiek (zelfde tolerantie).

## Bekende beperkingen van het model (R1a)

- Geen pulsatiel model (L6): golfvormen op de monitor zijn synthetisch en volgen de berekende waarden.
- Geen hemodilutie, nierfunctie of vochtbalans in detail (L4); geen tamponade, kleplijden, ritmestoornissen, shunt of
  univentriculaire circulatie (L5); geen ventriculaire interafhankelijkheid of coronaire perfusie.
- Geen intracardiale shunt: desaturatie ontstaat alleen via intrapulmonale shunt en een lage SvO2.
- Kalium, glucose, stolling en creatinine worden niet gemodelleerd en daarom ook niet getoond.
- Met de placeholderwaarden komt de SvO2 bij zuigelingen en neonaten hoger uit (ca. 80–87 %) dan het registerbereik
  65–75 %; zie open vragen.

## Meet- en monitormodel (M2, M3)

- De monitor toont een meting van de engine-toestand: per kanaal gaussische ruis uit een seeded stroom, SpO2 met een
  eerste-orde vertraging (`mon.spo2_tau`) en signaaluitval bij een lage perfusie-index. Alarmen worden op de getoonde
  waarden beoordeeld, met een vertraging bij aan- en uitgaan (`alarm.delay_s`).
- Lab op aanvraag: de uitslag wordt bemonsterd op het moment van afname (met registerruis) en komt na de vertraging uit
  het register beschikbaar. Sinds ronde 3 zijn uitslagen gegevens zonder conclusie: het ECG slaat ritme, frequentie,
  pacing, compressies en ischemie op (de app tekent er een ritmestrook van met de golfvormgenerator), de thoraxfoto een
  scène (wat in de patiënt zit en het longbeeld), de echo metingen. Echo: LV-diameter = referentie × ∛(relatieve
  transmurale LV-vullingsdruk, pericarddruk meegerekend), VCI = referentie × √(veneuze druk ten opzichte van de thorax,
  relatief), EF en TAPSE schalen met de contractiliteit, pericardvocht in mm = factor × volume per kg (`echo.*`).
  Lichamelijk onderzoek blijft een beschrijvende bevinding met drempels uit het register (`interp.*`, `exam.*`).
- Elke uitslag krijgt bij afname een interpretatiesleutel (`packages/physio-engine/src/interpretation.ts`), berekend
  uit de uitslag zelf met de referentiewaarden en een grenszone: binnen `interp.borderline_sd` meetfout-SD van een
  labgrens, of binnen `interp.borderline_rel` van de grens bij afgeleide metingen, tellen beide lezingen.
- De golfvormen op het IC-scherm zijn synthetisch (`apps/web/src/monitor/signals.ts`): per hartslag worden HF en
  drukken overgenomen, de arteriële en pleth-curve krijgen pulse pressure variation (`mon.ppv_max` × preload-index² ×
  teugvolumeverhouding) mee met de beademing. De vorm zelf is een tekenconventie en voedt de engine niet.

## Scenario's in R1a: gescripte verstoringen

| Scenario | Verstoring in de engine | Wat de leerling moet zien |
| --- | --- | --- |
| V1 hypovolemie | Onbelast volume +950 mL (vaatverwijding bij opwarmen) en een lek van 12 mL/min | MAP en CVD dalen, HF stijgt (reflex), urine daalt; vocht herstelt |
| V3 vasoplegie | SVR omlaag en verminderde gevoeligheid voor catecholaminen | Lage MAP bij normale of hoge CI; vasopressor werkt, vocht nauwelijks |
| V4 laag-output | Contractiliteit omlaag (stunning) | Lage CI, lage ScvO2, stijgend lactaat bij hoge vullingsdrukken; inotropie helpt |
| V6 hypoxemie | Extra intrapulmonale shunt (atelectase), spontane ademhaling | Desaturatie en tachypneu; FiO2, high-flow, CPAP en fysiotherapie helpen |
| K1 PH-crisis | PVR ×3, extra V/Q-mismatch (shunt 0,15) en aanhoudende onrust na uitzuigen | PAP nadert de systemische druk, RV-falen, desaturatie; sedatie, FiO2, hyperventilatie en iNO helpen; abrupt stoppen van iNO geeft rebound |

De exacte getallen staan in `content/scenarios/*.json`; alle scenario's hebben `validation_status = placeholder`.


## L4 en L5 (run 2)

**L4 volume, bloeding en stolling.** Het circulerend volume verandert door infusies, herverdeling naar het interstitium,
urine, drains en bloedverlies. Kristalloïd en colloïd verdunnen Hb, fibrinogeen, trombocyten en factoren; herverdeling
concentreert ze weer. Bloedproducten brengen Hb, fibrinogeen, trombocyten of factoren mee. Het bloedverlies is
chirurgisch (gescript) plus een stollingsdeel dat schaalt met een stollingsindex (rest-heparine, tekort aan fibrinogeen,
trombocyten en factoren; koude verlaagt de factoractiviteit); tranexaminezuur dempt het stollingsdeel. De snelheid
schaalt met de MAP.

**L5 tamponade, ritme, ischemie en reanimatie.** Bloed dat de drains niet afvoeren, verzamelt zich in het pericard;
de pericarddruk volgt een exponentiële druk-volumerelatie en werkt als extra druk van buitenaf op beide kamers. Ritmes
veranderen frequentie en slagvolume (boezemkick, vullingstijd, polsdeficit bij AF, AV-dissociatie bij JET en AV-blok,
een klein slagvolume bij VT; geen ejectie bij VF, asystolie en PEA). Pacing herstelt de frequentie en, in DDD of bij
atriaal pacen boven JET, de AV-synchronie. Bij een compleet AV-blok volgt DDD een snellere sinus tot de bovengrens
(`rhythm.ddd_upper_rate`, ronde 4): kamerfrequentie = min(sinusfrequentie, bovengrens) als de sinus sneller is dan de
ingestelde frequentie, anders de ingestelde frequentie. Middelen en de baroreflex werken zo via de sinusknoop weer op
de kamerfrequentie. VVI pacet op de ingestelde frequentie, tenzij het escaperitme sneller is (geremd). Ischemie volgt uit coronaire perfusiedruk maal diastolisch tijdsdeel,
hypoxemie, drukbelasting van de RV en ontbrekende output; ze verlaagt contractiliteit en (bij kinderen) frequentie,
en leidt via een drempel of een kans per minuut tot een stilstand. Tijdens een stilstand komt flow alleen uit
borstcompressies (intern bij een open borstkas) en ECMO; een schok, pacing op maximale output of herstel van de
oorzaak kan circulatie teruggeven (ROSC, met tijdelijke stunning). Te lang zonder circulatie of een te lange
reanimatie betekent overlijden.

De parameters staan in `packages/parameters/data/advanced.json`; de aannames in `docs/assumptions.md` (A37 tot A49).

## Opdrachten en het gemodelleerde bereik (ronde 4)

Een opdracht verandert de fysiologie pas bij de start: de runner houdt de actie vast tot de bereidingstijd uit het
register voorbij is (`order.*`) en geeft haar dan aan de engine. Tot dan rekent de engine verder zonder het middel.
Het model rekent binnen een bereik: per middel tot `drug.*.dose_warn`, per bolus vocht of bloed tot
`fluid.model_max_ml_per_kg`. Daarboven, of bij een middel dat het model niet kent, voert de runner de opdracht uit
maar markeert het beloop vanaf de start als onbetrouwbaar (gevolg onbekend); een niet-gemodelleerd middel heeft geen
effect in de engine. Aannames A83–A93.

## Overleg en team (ronde 5)

Ronde 5 voegt geen fysiologie toe. De runner bepaalt wanneer een opdracht start (één verpleegkundige met een
wachtrij, een tweede op verzoek, de reanimatiebox) en wanneer re-exploratie, ECMO en een echo kunnen. Wat een collega
zegt, volgt uit de genoemde waarden en de regels van de casus, niet uit de modeltoestand; alleen een stilstand en de
beademingsstand worden direct uit het model gelezen. Aannames A94–A106.

## MDO als beslismoment (ronde 5b)

Ronde 5b voegt geen fysiologie toe. Een MDO leest de toestand van het model (CI, ScvO2, lactaat, drainproductie,
pericarddruk, stolling, pacing, saturatie en beademing) en vergelijkt die met de regels van de casus en de algemene
regels. Een besluit gaat als gewone handeling naar de engine: re-exploratie, IABP, VA-ECMO of reïntubatie, met hun
bestaande tijden. Aannames A107–A115.

## Patiëntvariatie en herkomst (ronde 6)

Ronde 6 verandert de fysiologie van de standaardpatiënt niet (de vooraf vastgelegde modelvoorspelling is na de ronde
nog dezelfde). Een patiëntnummer trekt per casus:
- de eigenschappen uit `variability.sample`, met een driehoeksverdeling rond de waarde van de casus en een ruimte
  relatief aan het populatiebereik (`sampleParameters`, A119);
- één ernstfactor voor de gebeurtenissen in `variability.course`: snelheden en hoeveelheden lineair, vermenigvuldigers
  als waarde^factor (`scaleSeverity`, A120).

De herkomst van een waarde (`herkomst` in `@dsim/parameters`): gemeten (een startwaarde met `measurable` in het
register, ook als die getrokken is), onbekend (getrokken), anders geschat. Korte namen en wat een lagere of hogere
waarde betekende: `packages/parameters/data/labels.json`. Twee kleine correcties zonder gedragsverandering: actief
koelen of opwarmen heeft een eigen tijd (`temp.target_ramp_s`), en de invloed van ischemie op de schokkans staat in het
register (`rhythm.shock_ischemia_loss`). Aannames A116–A127.

## Lichamelijk onderzoek (ronde 2)

Het onderzoek leidt bevindingen af uit de modeltoestand met drempels uit het register (`exam.*`, `interp.*`); het voegt
geen fysiologie toe. Code: `packages/physio-engine/src/exam.ts`; aannames A63–A71.

| Onderdeel | Volgt | Voorbeeld |
| --- | --- | --- |
| Algemene indruk | sedatie, stress, PaCO2, SaO2, ademfrequentie, perfusie | "Onrustig ondanks de sedatie, ademt tegen de beademing in." |
| Huid en perifere circulatie | SaO2, Hb, relatieve perfusie, SVR | "Huid bleek, koude handen en voeten, klam; capillaire refill 4 s." |
| Centrale en perifere pols | output (pols), systolische druk, perfusie, ritme, ECMO | "A. femoralis: goed voelbaar, onregelmatig en wisselend van sterkte, telt ca. 140/min." |
| Halsvenen en lever | gemeten CVD | "Halsvenen gestuwd. Lever vergroot palpabel, stevig." |
| Auscultatie hart | output, compressies, ritme, frequentie, pericardvolume | "Regelmatig, snel; gedempte harttonen." |
| Ademhaling en longen | beademing, ademfrequentie, atelectaseshunt, LAP | "Ademfrequentie 17/min. Verminderd ademgeruis links basaal." |
| Drains en wond | drainproductie, bloeding, doorgankelijkheid, open sternum | "Drains: ca. 24 mL/u, helderrood; stolsels in de slangen." |
| Pupillen | duur van een stilstand | "Wijd en lichtstijf." |

