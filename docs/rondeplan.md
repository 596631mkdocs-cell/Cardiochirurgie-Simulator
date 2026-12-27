# Rondeplan

Werkwijze (zie ook `CLAUDE.md`): elke ronde heeft één doel. De acceptatiecriteria staan vóór het bouwen vast en worden
eerst als test geschreven. Een ronde is klaar als `pnpm test`, `pnpm lint`, `pnpm build` en `node e2e/run.mjs` slagen.
Elke ronde krijgt een eigen branch (`ronde-N-korte-naam`) die na groen in `main` gaat, met een verslag in
`docs/verslag-ronde-N.md` en nieuwe aannames en open vragen in `docs/assumptions.md` en `docs/open-questions.md`.

Afspraak over doelen (punt 1 van de werkafspraken): per ronde staat onder "Vooraf door experts vast te leggen" wat
clinici idealiter vóór het bouwen bepalen. Zolang dat er niet is, vult de bouwer een verdedigbare placeholder in en
markeert die als zodanig. Geen nieuwe casuïstiek: de elf scenario's worden dieper en inhoudelijk beter.

Volgorde, in lijn met de externe review: eerst een betrouwbare IC (rondes 1–6), dan één OK-techniek die echt klopt
(rondes 7–8), dan vrij oefenen en experimenteren (ronde 8 en verder). Op verzoek van de gebruiker eerst een
OK-diepteserie (rondes 9–12): naald en naaldvoerder, twee instrumenten, weefsel, draad en knopen.

## Overzicht

Vanaf november 2026 werken twee sporen tegelijk (`docs/werkplan.md`). Het inhoudelijke pad met subdoelen tot het einde van R2
staat in `docs/tijdpad-R2.md`. Nieuwe rondes staan elk in een eigen bestand in
`docs/rondes/`; elk spoor past hier alleen de regel van zijn eigen ronde aan.

| Ronde | Spoor | Doel | Stand | Details |
| --- | --- | --- | --- | --- |
| 1–9, 5b, 8b | IC en OK | Zie de secties hieronder | klaar | dit bestand |
| 6b-A | IC | Wat van de kalibratie zonder vragenlijst kan | 6b-A.1 t/m 6b-A.4 samengevoegd; herstel R6b-A.4 in PR #53; criteria 6b-A.5 en 6b-A.6 geschreven; 6b-A.6 in bouw | `docs/rondes/ronde-6b-A.md` |
| 6b-B | IC | Kalibratie met de vragenlijst | wacht op de ingevulde vragenlijst | hieronder (ronde 6b) |
| 8c | IC | Vrij oefenen in de IC: wat als | 8c.1 en 8c.2 in main; herstel na review R8c in PR #39; 8c.3 gebouwd, gestapeld op #39, wacht op speelmoment | `docs/rondes/ronde-8c.md` |
| 10 | OK | Twee instrumenten tegelijk: het pincet (desktop; VR ligt stil) | 10.0, 10.1 en 10.2 in `main` (#116, model `ok-10.2`; review R10.2, #124, verwerkt op `ronde-10-2-herstel`, model `ok-10.2.1`); criteria 10.3 (tegendruk) herschreven op het weefsel van ronde 11, drie beslispunten open, bouwen na dat herstel; 10.4 daarna | `docs/rondes/ronde-10.md` |
| 11 | OK | Weefsel dat echt vervormt | 11.1, 11.2a en 11.2b in `main` (#46, #62, #66, #69; review R11.2 achteraf); 11.3 (gaten die lekken) gebouwd, pull request #93; 11.4 (weefsels) gebouwd op die pull request (#98), voorgesteld R2 | `docs/rondes/ronde-11.md` |
| 12 | OK | Draad en knopen | meting gedaan en criteria 12.1 klaar, wachten op beslissingen; bouwen na 11.2 | `docs/rondes/ronde-12.md` |
| 13 | OK | Canulatie met tabaksbuidelhechting | wacht op de chirurg | hieronder |
| 15 | IC en OK | De dienstmodus (M6): één klok met een taakwachtrij | 15.1 en 15.2a in `main` (herstel R15.2a in #126); criteria 15.3 (presets en score op prioriteren) geschreven, drie beslispunten open; 15.2b OK-spoor na ronde 12 | `docs/rondes/ronde-15.md` |
| 17 | IC | De patiënt aan bed (na het speelmoment van 2 december) | 17.1 in PR #50, review R17.1 (#58) verwerkt; criteria 17.3a–d klaar, beslispunten 1–6 open | `docs/rondes/ronde-17.md` |
| 18 | IC | MDO-feedback op de onderbouwing: 18A poortwachter zonder taalmodel, 18B feedback door een taalmodel (adapter) | gebouwd op `claude/trusting-pascal-5hta7p` | `docs/rondes/ronde-18.md` |
| U3 | UI | IC aan bed (B) en voorschrijven (B), met F6, F7 en F10 uit het speelmoment van 2 december | samengevoegd (#41); aanvulling U3.11–U3.15 uit #38 in review | `docs/rondes/ronde-U3.md` |
| U4 | UI | Debrief als verslag in lagen (B): inhoudsopgave, één kolom, in het kort en beslismomenten bovenaan | in review | `docs/rondes/ronde-U4.md` |
| U5 | UI | U5a basis, U5b startscherm, U5c kop en trainingsbalk op telefoon en tablet | samengevoegd | `docs/rondes/ronde-U5.md` |
| U6 | UI | U6a de app op de telefoon: installeerbaar (PWA), offline, liggend, GitHub Pages | samengevoegd | `docs/rondes/ronde-U6.md` |
| U7 | UI | het parameterregister: veld Groep past in de werkbalk, knop Opmerking rustig en met een naam per rij | in review | `docs/rondes/ronde-U7.md` |
| U8 | UI | het lab en de OK op de telefoon liggend: U8a het lab (schuiven naast één weergave), U8b de OK (melding dat de oefening muis en toetsen vraagt) | criteria akkoord (27 december), U8a kan worden gebouwd; daarna U8c (inkeping iPhone), U8b en U8d (lab op een tablet) | `docs/rondes/ronde-U8.md` |

## Ronde 1 — Eerlijke beoordeling en terugkoppeling (klaar)

Doel: de simulator meldt geen succes als de bedoelde handeling niet is gedaan, en de debrief gaat over het eigen beloop.

| | Acceptatiecriterium | Test |
| --- | --- | --- |
| A1 | V8: een ritmecontrole vóór de eerste schok telt niet; kort na de schok "op tijd"; ruim na het venster "later uitgevoerd", niet "niet gedaan" | `content/test/ronde1.test.ts` |
| A2 | Vensters starten bij een waarneembaar signaal (anker); kwam het anker niet voor, dan "n.v.t." en telt het niet mee | idem |
| A3 | Niets doen is niet veilig: gemiste kritieke stappen verlagen de veiligheid (V8 zonder handelen < 50); het label zegt wat gemeten wordt | idem |
| A4 | De thoraxfoto beschrijft wat er in de patiënt zit: geen tube na extubatie; lijnen, drains, pacedraden, cerclages en apparaten volgens de toestand | idem |
| A5 | High flow hangt af van de flow: meer positieve druk, andere PaO2 en PaCO2 bij 50 dan bij 20 L/min | idem |
| A6 | Een collega antwoordt op wat er bij het bellen te zien is en op de SBAR; bij aankomst op de toestand van dat moment; een SBAR van "x" geeft een wedervraag | idem |
| A7 | Het reanimatiesein is één handeling, los van overleg | idem en e2e |
| A8 | Leerpunten verschillen tussen goed, schadelijk en niets doen; 2–3 beslismomenten op eigen tijden met de toestand van dat moment | idem en e2e |
| A9 | OK: een steek telt alleen over beide wondranden, diep genoeg, door twee gaten; via hetzelfde gat terughalen, strijken met de schacht en zijwaarts trekken worden herkend; de reviewproef geeft nul steken | `apps/web/src/ok/sim.test.ts` |

## Ronde 2 — De patiënt aan bed (klaar)

Doel: de cursist begint bij de patiënt en ontdekt zelf wat er speelt. Verslag: `docs/verslag-ronde-2.md`.

| | Acceptatiecriterium | Test |
| --- | --- | --- |
| B1 | Geen blinde term van het scenario (diagnose, ritme) in menu, overdracht, meldingen, hints of logboek tijdens het spelen; titel en leerdoelen pas in de debrief | `content/test/ronde2.test.ts` en e2e |
| B2 | Lichamelijk onderzoek per onderdeel; elk onderdeel kost tijd en volgt de toestand (bijvoorbeeld geen pols zonder output, onregelmatige pols met polsdeficit bij snel AF, platte of gestuwde halsvenen) | idem |
| B3 | De dienst begint met de overdracht en de klok wacht; de patiënt staat in beeld en de monitor is een paneel (maximaal de helft van de breedte) dat je kunt vergroten | e2e |
| B4 | Geen knop die een behandeling voorstelt; elke casus biedt dezelfde middelen, onderzoeken, procedures en besluiten, en elke handeling kan overal zonder fouten | `content/test/ronde2.test.ts` en e2e |

Wat bleef liggen en waar het naartoe gaat: uitslagteksten met interpretatie (ronde 3); onnodige procedures nog niet
als schadelijk benoemd (rondes 4 en 5); ademprikkel bij hypoxemie te zwak (ronde 6b).

## Ronde 3 — Zelf interpreteren (klaar)

Doel: uitslagen tonen gegevens, de cursist interpreteert. Verslag: `docs/verslag-ronde-3.md`.

| | Acceptatiecriterium | Test |
| --- | --- | --- |
| C1 | Geen conclusie of blinde term in uitslagteksten; het ECG is een ritmestrook, de thoraxfoto een schematisch beeld, de echo metingen met referentiewaarden; de keuzelijst is per uitslagtype in elke casus dezelfde | `content/test/ronde3.test.ts` en e2e |
| C2 | Bij elke uitslag kun je een interpretatie vastleggen (keuzes plus toelichting); ze staat bij de uitslag, in het logboek, het runlog en de tijdlijn, en speelt identiek opnieuw af; een interpretatie van een uitslag die er nog niet is, telt niet | idem en e2e |
| C3 | De debrief beoordeelt elke interpretatie tegen de toestand op het afnamemoment (juist, deels juist, onjuist; wat gemist werd en wat niet past); randwaarden en gemengde beelden laten elke passende lezing toe; herkenning als verwachte handeling in V2, V5, K6 en K7 | idem |
| C4 | Strook, beeld en metingen volgen de toestand: ritme, frequentie, pacing en ST-segment; tube, lijnen en longbeeld; kleinere ventrikels, meer vocht en collaps bij tamponade | `content/test/ronde3.test.ts` en `apps/web/src/icu/results.test.ts` |

De leervorm zonder ritmelabels op de monitor is een instelling geworden ("Monitor benoemt ritmes", standaard aan).

Wat bleef liggen en waar het naartoe gaat: de interpretatiesleutel is een placeholder van de bouwer (experts, V41–V43);
geen 12 afleidingen, QRS-morfologie of klepafwijkingen; V6 zonder herkenningsstap (de thoraxfoto komt na het einde van
een goed beloop); de beelden zijn niet toegankelijk voor schermlezers (V46).

## Ronde 4 — Opdrachten en één voorschrijfpaneel (klaar)

Doel: handelen zoals op de IC: voorschrijven, laten klaarmaken en toedienen, met vertraging.

Eerst zelf gekeken (stand R2.3): elke opdracht werkte meteen, ook bloed; medicatie en vocht stonden in twee vensters
met alleen de gemodelleerde middelen; en een overdosis buiten het model kon er veilig uitzien. Voorbeelden: V4 met
dobutamine 50 µg/kg/min of V3 met noradrenaline 3 µg/kg/min eindigt als "gestabiliseerd", met 100 % voor het beloop.

| | Acceptatiecriterium | Test |
| --- | --- | --- |
| D1 | Eén voorschrijfpaneel voor medicatie, vocht en bloed, doorzoekbaar en in elke casus hetzelfde, met ook middelen die niet gemodelleerd zijn (gemarkeerd); per gemodelleerd middel zichtbaar: toediening, gebruikelijk bereik, gemodelleerd bereik en wat het model ermee doet | `content/test/ronde4.test.ts` en e2e |
| D2 | Een opdracht werkt pas na de registertijd: nieuwe spuit, pompstand wijzigen, stoppen, bolus, vocht, bloed per product, zuurstofsysteem; klaarliggend sneller. De opdrachtenlijst toont status en verwachte start. Beademingsinstellingen en iNO stel je zelf direct in | idem |
| D3 | Een niet-gemodelleerd middel of een dosis boven het gemodelleerde bereik wordt uitgevoerd met een zichtbaar "gevolg onbekend"; vanaf dat moment zeggen scherm, eindmelding en debrief dat het beloop niet betrouwbaar is en telt het beloop niet mee. Een dosis boven het gemodelleerde bereik is in elke casus een schadelijke handeling | idem |
| D4 | De debrief toont per opdracht het moment van opdragen en van starten; verwachte handelingen tellen op het moment van opdragen; per gestarte behandeling of er binnen de registertijd opnieuw is beoordeeld; herkennen, opdragen, uitvoeren en herbeoordelen staan apart | idem en e2e |

Vooraf door experts vast te leggen: het formularium en de doseerbereiken per leeftijd, bereidingstijden, wat lokaal
voorgevuld klaarligt.

Eigen controle aan het eind (`docs/verslag-ronde-4.md`): elk gemodelleerd middel is via de opdrachtroute nagelopen op
richting en start van het effect, nu een vaste test. Gevonden en opgelost:
- DDD bij AV-blok volgde de boezems niet;
- het ritmealarm bleef aan onder goede pacing;
- een grote bolus vocht of bloed leek onschuldig (D3 geldt nu ook voor vocht en bloed);
- monitortegels vielen weg op 1366×768;
- een opdracht in pauze verscheen niet direct;
- twee voorbeeldruns misten een verwachte handeling.

Twee afwijkende effecten (amiodaron op de sinusfrequentie, de adrenalinebolus bij de zuigeling) gaan naar ronde 6.

## Ronde 5 — Overleg en team die meebewegen (klaar)

Doel: overleg en teamwerk die meebewegen met wat de cursist zegt en doet. Het MDO als beslismoment is een eigen doel
en staat in ronde 5b; zo blijft elke ronde klein genoeg om grondig te doen.

Eerst zelf gekeken (stand R2.4):
- Een collega kent de monitor. Het antwoord vult de echte waarden in, ook als je ze niet of verkeerd noemt. Een
  volledige SBAR zonder getallen ("CVD stijgt, MAP daalt") levert hetzelfde advies, soms met de diagnose.
- Wie je kunt bellen, verschilt per casus: een cardioloog alleen in V5, een kindercardioloog in K6 en K7, een
  fysiotherapeut alleen in V6. De lijst verklapt zo waar het om gaat.
- Sommige antwoorden noemen bevindingen die er niet zijn. In K7 zegt de kindercardioloog dat "het atriale ECG"
  AV-dissociatie laat zien, terwijl dat ECG niet gemaakt is.
- Wie komt, doet niets: de collega meldt de toestand en wacht. Het reanimatieteam vraagt wie leidt, maar neemt niets
  over. Re-exploratie op de OK en ECMO starten zonder chirurg of perfusionist.
- Eén verpleegkundige maakt alles tegelijk klaar, en een opdracht intrekken kan niet.
- De SBAR's in de voorbeeldruns noemen nauwelijks getallen.

| | Acceptatiecriterium | Test |
| --- | --- | --- |
| E1 | De collega weet alleen wat jij vertelt. Herkende waarden uit de SBAR (MAP of bloeddruk, hartfrequentie, CVD, PAP, saturatie, drainproductie, ademfrequentie) sturen het antwoord, niet de monitor. Ontbreken kernwaarden van deze patiënt, dan volgt een wedervraag zonder advies. Een verkeerd genoemde waarde stuurt het advies mee en staat in de debrief naast de monitorwaarde. Het verzoek telt: komen, advies, of akkoord voor een behandeling (akkoord, bezwaar of neutraal, volgens de casus); zonder herkenbare vraag volgt een wedervraag. Hulp halen telt alleen als de collega genoeg wist om te helpen. Wedervragen, bezwaren en standaardantwoorden noemen geen blinde term | `content/test/ronde5.test.ts` |
| E2 | In elke casus dezelfde gesprekspartners: supervisor-intensivist, chirurg, cardioloog, anesthesioloog, perfusionist en fysiotherapeut (bij kinderen de kinderspecialist), elk met een antwoord dat bij de rol past | idem en e2e |
| E3 | Wie komt, doet iets. Re-exploratie op de OK start pas als de chirurg er is; zonder chirurg wordt die eerst gebeld. ECMO start pas als de perfusionist er is. De cardioloog aan bed maakt de echo sneller. Het reanimatieteam neemt bij een stilstand de medicatie over (sneller dan via de verpleegkundige), meldt na elke twee minuten compressies dat het tijd is voor een ritmecontrole en benoemt de rollen; de cursist leidt | idem |
| E4 | Handen: één verpleegkundige werkt opdrachten na elkaar af; wachten op de bloedbank telt niet als haar tijd. Je kunt een tweede verpleegkundige erbij halen en een opdracht intrekken zolang die niet gestart is. De debrief toont ingetrokken opdrachten | idem en e2e |

Vooraf door experts vast te leggen: wat een collega in welke situatie zou zeggen en doen (antwoorden en bezwaren),
welke kernwaarden een SBAR moet bevatten, en de tijden voor overleg, aankomst, de reanimatiebox en de tweede
verpleegkundige.

Eigen controle aan het eind (`docs/verslag-ronde-5.md`): elke collega in elke casus gebeld met een goede SBAR, een
voorstel en een ontbrekende waarde, en per casus elke schadelijke en de belangrijkste verwachte handeling in gewone
woorden voorgesteld (nu een vaste test). Gevonden en opgelost:
- een saturatie die niet te meten is, telde als ontbrekend;
- perfusionist en fysiotherapeut oordeelden over medicatie en vocht;
- "mag ik vullen?" bij hoge vullingsdrukken kreeg geen bezwaar, omdat één bolus onder de scoredrempel bleef;
- bij een stilstand kwam ook de fysiotherapeut;
- uitzuigen, de FiO2 verlagen aan de beademing en hyperventileren werden niet herkend;
- koelen, opwarmen en pacen werden gewogen vanaf normaalwaarden in plaats van de toestand van de patiënt;
- het oordeel keek alleen naar het eigen niveau;
- "afbouwen" kreeg "stop met" als antwoord;
- algemene antwoorden van chirurg, anesthesioloog en fysiotherapeut gingen langs het probleem heen;
- de grootte van een gewogen voorstel stond als getal in de code.

Twee restanten uit ronde 4 (een verwijzing naar "Medicatie" en "gegeven" bij een opdracht in het ritmevenster) zijn
ook opgelost.

## Ronde 5b — MDO als beslismoment (klaar)

Doel: het MDO als beslismoment binnen de casussen, met gevolgen; geen MDO-niveau meer.

Eerst zelf gekeken (stand R2.5):
- Het MDO is een niveau naast co-assistent, AIOS en specialist. Wie het kiest, krijgt alle casussen op specialistniveau
  en de MDO-module als startpunt. Een MDO is geen niveau van kunnen.
- De MDO-module staat los van de casussen. M4 is de patiënt van V4, maar een besluit in M4 verandert niets in V4.
- In de IC zijn "besluiten voorleggen" drie knoppen met een vaste tekst per casus, los van de toestand en van wat je
  zegt. Sommige teksten verklappen de diagnose ("er is geen pompfalen", "de pompfunctie is goed", "geen bloeding of
  tamponade"). In K1 heet ECMO nog "niet gesimuleerd". Een besluit heeft geen gevolg: "IABP staat klaar", maar er
  gebeurt niets.
- Het panel in de MDO-module kiest altijd hetzelfde, los van de toestand van de patiënt.

| | Acceptatiecriterium | Test |
| --- | --- | --- |
| F1 | Geen MDO-niveau meer: drie niveaus. De moeilijkheid komt van de casus: elke IC-casus is basis of complex, zichtbaar en te filteren in de lijst; complex is een casus met een gepland MDO-moment. Een bewaard MDO-niveau wordt specialist | `content/test/ronde5b.test.ts` en e2e |
| F2 | Een MDO is een beslismoment in de casus. In een complexe casus komt het team op een vast moment bij elkaar, of eerder als de casus anders zou eindigen, maar niet tijdens een stilstand. In elke casus kun je zelf het team bijeenroepen; het overleg begint als supervisor en chirurg er zijn. Wie meedoet, staat aan bed. De klok staat stil tot je je voorstel doet. De opties zijn in elke casus dezelfde; vraag en opties noemen geen blinde term | idem en e2e |
| F3 | Het team beslist mee op de toestand van dat moment: een verdedigbaar voorstel wordt overgenomen; anders zegt het team waarom en kiest het zelf als ingrijpen nodig is. Het besluit heeft gevolgen: re-exploratie, IABP, ECMO of reïntubatie start; een definitieve pacemaker valt buiten de casus en blijft een plan. De vaste besluitteksten zijn weg | idem |
| F4 | De debrief toont elk MDO: de toestand toen, je voorstel en onderbouwing, wat het team besloot en waarom, de afwegingen per optie en welke overwegingen je noemde. De MDO-module houdt de voorbesprekingen M1–M3; M4 zit nu in V4 | idem en e2e |

Vooraf door experts vast te leggen: welke beslismomenten in een MDO thuishoren, wanneer een voorstel verdedigbaar is,
en welke casussen als complex gelden.

Eigen controle aan het eind (`docs/verslag-ronde-5b.md`): in elke casus elk voorstel gedaan, in de goede run en zonder
behandeling, vroeg en later. Gevonden en opgelost:
- een zelf bijeengeroepen overleg werd direct gevolgd door het geplande;
- reïntubatie bij een lage saturatie zonder dat zuurstof of CPAP was geprobeerd;
- een re-exploratie die al op de chirurg wachtte, telde niet;
- dubbele antwoorden van het team;
- een pacemakertekst in casussen zonder geleidingsprobleem;
- een fout uit een eerdere ronde: succesmeldingen stonden in een kolom van 330 pixels;
- het eindvenster bedekte het besluit van het team.

## Ronde 6 — Fysiologie en register per patiënt (klaar)

Doel: dezelfde casus is niet steeds dezelfde patiënt, en per parameter is zichtbaar of hij gemeten, geschat of
onbekend is. De kalibratie zelf volgt in ronde 6b, met het verwachte beloop van clinici.

Eerst zelf gekeken (stand R2.5b):
- Elke run van een casus was identiek: dezelfde patiënt, dezelfde ruis, dezelfde kansen. De variatielijst was in alle
  elf casussen leeg.
- Het trekken bestond al, maar uniform en begrensd door het populatiebereik. Een casuswaarde buiten dat bereik (K1:
  reactieve longvaten) zou bij trekken teruggezet worden naar een gezonde populatie.
- Wat het beloop het meest bepaalt (hoe snel het bloedt, hoe sterk de vaatverwijding of het pompfalen is) staat in de
  tijdlijn van de casus, niet in het register, en kon dus niet variëren.
- Het herkomstvenster noemde de methode (profielwaarde, scenario-instelling), niet of een waarde gemeten, geschat of
  onbekend is. De startwaarden van de casus mengen gemeten waarden (hartfrequentie, MAP, CVD, Hb) met
  modelparameters (zoals `hemo.beta_lv`) onder één label.
- Tijdens het spelen zou het herkomstvenster de getrokken waarde tonen van iets wat een clinicus niet kan weten.
- In de engine leende koelen en opwarmen de duur van een re-exploratie als tijd, en stond de invloed van ischemie op
  de schokkans als getal in de code.

| | Acceptatiecriterium | Test |
| --- | --- | --- |
| G1 | Elke start een andere patiënt. Elke casus heeft een variatielijst: het startbeeld (hartfrequentie, MAP), de baroreflex en wat voor het probleem telt; waar de tijdlijn het beloop stuurt ook de ernst van het beloop. Een patiëntnummer bepaalt de trekking; hetzelfde nummer geeft dezelfde patiënt, ook in een replay. Getrokken wordt rond de waarde van de casus, meestal dicht bij typisch. Nummer 0 is de casus zoals beschreven: voorbeeldruns en bestaande tests blijven gelijk | `content/test/ronde6.test.ts`, `packages/parameters/test/ronde6.test.ts` |
| G2 | Robuust over patiënten (12 vaste nummers per casus): zonder behandeling stabiliseert niemand; goed spel overleeft (V8: kansgebeurtenis), scoort hoger dan niets doen en dan schadelijk spel; met bijsturen van de hoofdbehandeling stabiliseert elke patiënt; de patiënten verschillen merkbaar | `content/test/ronde6.test.ts` |
| G3 | Kiezen en herhalen: in de lijst "elke start een nieuwe patiënt" of "standaardpatiënt"; per casus "zelfde patiënt opnieuw"; het nummer staat in beeld, in het runlog en in de export; na afloop zelfde patiënt, nieuwe patiënt of standaardpatiënt | idem en e2e |
| G4 | Per parameter de herkomst: gemeten, geschat of onbekend, in het herkomstvenster, de review en het tabblad Patiënt. Tijdens het spelen blijven namen en waarden van wat onbekend is verborgen. De debrief zegt welke patiënt het was: elke getrokken eigenschap met een korte naam, wat lager of hoger betekende, typisch en het bereik bij deze casus, en de ernst van het beloop | idem, e2e |
| G5 | Vragenlijst verwacht beloop bij tamponade (V2) en nabloeding (V7): 24 vragen, typisch met laag en hoog en bij een ingreep de tijd tot begin en grootste deel van het effect. Verdeling over kalibratie en toets en de modelvoorspelling vooraf vastgelegd, met vingerafdruk; elke vraag heeft een berekenbare tegenhanger in het model | `content/test/ronde6.test.ts` |

Vooraf door experts vast te leggen: welke eigenschappen tussen patiënten verschillen en hoeveel; het verwachte beloop
bij tamponade en nabloeding (de vragenlijst).

Eigen controle aan het eind (`docs/verslag-ronde-6.md`): elke casus bij twaalf patiënten, zonder behandeling, met
goed en schadelijk spel en met bijsturen. Gevonden en opgelost:
- in K7 telde een schadelijke run (hoge dosis adrenaline, JET op 220/min) bij sommige patiënten als gestabiliseerd;
- de namen van wat onbekend is, zouden tijdens het spelen het probleem verklappen ("rekbaarheid van het pericard");
- registerbeschrijvingen als "versterking g in σ = tanh(g·e)" zijn voor een debrief onleesbaar: korte namen en wat
  lager of hoger betekende staan nu in `packages/parameters/data/labels.json`;
- in V8 redt een vaste voorbeeldrun niet elke patiënt als de schokken niet aanslaan; bijsturen volgens het algoritme
  na hartchirurgie (na drie schokken amiodaron en resternotomie) wel.

## Ronde 6b — Kalibratie met het verwachte beloop

Doel: tamponade en nabloeding gedragen zich zoals clinici verwachten, getoetst op vragen die niet voor de kalibratie
zijn gebruikt.

- Kalibreren op de kalibratievragen van de vragenlijst, toetsen op de zeven toetsvragen, zoals vooraf vastgelegd in
  `docs/kalibratie/R6-vooraf-vastgelegd.md`. Wacht op de ingevulde vragenlijst.
- De spreiding tussen patiënten in V2 en V7 uit de laag–hoog-antwoorden.
- Uit ronde 4: amiodaron op de sinusfrequentie (V51), de baroreflex tegenover het directe effect van een
  adrenalinebolus bij zuigelingen (V52), en gedrag van DDD bij de bovengrens (V53).
- Uit ronde 6: passief opwarmen in V7 (V76), en de modelcoëfficiënten die nog als getal in de engine staan.
- Uit ronde 2: de ademprikkel bij hypoxemie is te zwak.

## Ronde 7 — OK-basis: naald en weefsel (klaar)

Doel: één steek die fysisch klopt.

- Scherpe punt, indrukking vóór penetratie, het volgen van de naaldboog, terugtrekken, zijwaarts trekken en
  draadspanning, met visuele weerstand.
- Vergelijking met dezelfde naald op een fysiek oefenkussen; de vier acceptatieproeven uit de review fysisch correct
  (niet alleen in de taaklogica, zoals na ronde 1).

Eerst zelf gekeken (stand R2.6):
- De insteek was ogenblikkelijk: zodra de punt onder het oppervlak kwam, zat hij erin. Geen indrukken, geen
  prikgrens, geen invloed van de hoek: een punt die plat over het oppervlak kwam, prikte even goed als een loodrechte.
- De punt had geen vorm (een buis van gelijke dikte) en het weefsel vervormde niet: de naald ging er zichtbaar
  doorheen.
- De belasting was een rekgetal uit de afstand tot de naaldcirkel, zonder kracht en nergens in newton. Er was geen
  tweede piek bij het uitsteken.
- Terugdraaien langs de boog telde als "zelfde gat" met weefselschade, terwijl het gat er al is en de naald langs zijn
  eigen spoor teruggaat.
- De draad was decoratie: hij hing los aan de naald, liep niet door het steekkanaal, en de spatie zette de naald
  direct bij de volgende markering. Draadspanning en de richting van doortrekken bestonden niet.
- Zichtbare weerstand was alleen verbleken; geen indeuken, optillen of meeslepen.
- Er was niets om het model naast een fysiek oefenkussen te leggen: geen voorspelde krachten per hoek.
- De vier reviewproeven (beide wondranden, zelfde gat, strijken met de schacht, zijwaarts trekken) werden in ronde 1
  in de taaklogica herkend, maar de fysica eronder klopte niet: een prik van 0,18 mm maakte een gat.
- Het wiel draaide de naald 12° per stap: de punt sprong bijna een millimeter per klik.

| | Acceptatiecriterium | Test |
| --- | --- | --- |
| H1 | Scherpe punt, indrukken vóór prikken: de punt deukt het kussen in, de kracht loopt op met de indrukking (k1·δ + k2·δ²) tot de prikkracht bij die hoek (F_prik / sin hoek) en valt na het prikken terug naar snijden plus wrijving. Schuiner vraagt meer kracht en meer indrukking; onder de griphoek glijdt de punt weg en prikt niet. De reviewproef (drie keer 0,18 mm) prikt niet: geen gat, geen steek | `apps/web/src/ok/ronde7.test.ts` |
| H2 | De boog volgen: draaien om het naaldcentrum houdt de gaten op de naaldcirkel (geen zijwaartse belasting, geen scheur); schuiven of zijwaarts trekken in het weefsel geeft een kracht die meegroeit met de afwijking, en boven de scheurgrens scheurt het gat naar de naald toe. Aan de overkant tilt de punt het oppervlak eerst op (tweede piek) | idem |
| H3 | Terugtrekken door het insteekgat kost geen prikkracht en geeft geen zijwaartse belasting of scheur; het gat blijft en telt als gat zonder steek. Opnieuw insteken in een bestaand gat vraagt geen prik | idem |
| H4 | Draad en draadspanning: na de uitsteek draai je de naald langs de boog eruit en volgt de draad het steekkanaal. Doortrekken langs het kanaal belast de wondrand nauwelijks; schuin of snel trekken wel (kaapstaanwrijving om de rand van het gat). Boven de doorsnijgrens snijdt de draad door: naar de wond toe gaat de steek verloren, van de wond af scheurt het gat uit. Spatie blijft de snelkoppeling voor ideaal doortrekken | idem |
| H5 | Zichtbare weerstand: het kussen deukt in en tilt op rond de punt, gaten worden met de naald meegesleept, het weefsel verbleekt boven de verbleekgrens, scheuren en gaten blijven zichtbaar en de draad loopt door het kanaal. Het paneel toont de fase en de krachten in N, met een balk tot de scheurgrens en de vermelding dat het modelwaarden zijn | e2e |
| H6 | De vier reviewproeven fysisch: een steek vraagt twee prikken aan weerszijden (een hap aan één kant is fysiek een echte hap, maar geen steek); zelfde gat volgt H3; strijken met de schacht deukt het oppervlak in zonder gat, één fout per keer; zijwaarts trekken volgt H2 | `apps/web/src/ok/sim.test.ts` |
| H7 | Vergelijken met een fysiek oefenkussen: een protocol met dezelfde naald op een kussen op een keukenweegschaal, en de voorspelling van het model uit dezelfde code (in het protocol en in de app): prikkracht en indrukking per hoek, de kracht bij het uitsteken, de afwijking waarbij een gat scheurt, de belasting van de wondrand per doortrekhoek | `ronde7.test.ts`, `docs/kalibratie/R7-oefenkussen.md` |

Vooraf door experts vast te leggen: naaldmaat (straal, boog, draaddikte), de eigenschappen van het kussen (stijfheid,
prikkracht, wrijving, scheur- en doorsnijgrens) en de foutpatronen die een beginner maakt. Tot die er zijn: waarden
uit de literatuur waar die bestaan, anders aannames, allemaal placeholder.

Eigen controle aan het eind (`docs/verslag-ronde-7.md`, `scripts/dev/ok_r7_probe.ts`): de steek gespeeld bij
verschillende hoogtes van het naaldcentrum, met de desktopgreep, met een trillende hand, schuivend in plaats van
draaiend, en doortrekkend in zes richtingen bij drie snelheden. Gevonden en opgelost:
- een zuivere draaiing gaf zijwaartse belasting als het contactpunt tussen twee beelden viel; contactpunten en gaten
  liggen nu op de eigen boog van de naald;
- een trillende hand scheurde hetzelfde gat steeds opnieuw; een gescheurd gat is nu een spleet;
- een punt kon zonder gevolg door de onderkant van het kussen; dat is nu een fout;
- de gemelde prikkracht kwam een beeld te laat;
- de bovenkant van de zijkant van het kussen werd zichtbaar waar het oppervlak indeukte;
- een zwervende muis kon de naald zijwaarts door het weefsel duwen; bewegen gaat nu door te slepen.

## Ronde 7b — Naaldvoerder en pincet (opgenomen in rondes 9 en 10)

Uit de procedurekaart van de basissteek (`claude/procedurekaart-basissteek.md`): laadpositie en laadhoek (R7-1) zitten
in ronde 9; de dubbele greep, het pincet, forehand en backhand en de oefeningen van het fysieke kussen (R7-5, R7-7) in
ronde 10.

## Ronde 8 — Eén techniek: steken in de mitralisannulus (klaar)

Doel: de eerste standaardtechniek: een rij steken in de mitralisannulus van trigonum tot trigonum, met de anatomie
eronder en echte gevolgen. Net als ronde 5 en 5b in twee delen, zodat elke ronde één doel houdt: vrij oefenen staat
in ronde 8b. De ring zelf (maat nemen, draden door de ring, knopen, waterproef; R8-4 tot R8-6 van de procedurekaart)
volgt daarna.

Eerst zelf gekeken (stand R2.7):
- De OK kent alleen het vlakke kussen (T0, T1). Er is geen klep, geen annulus en geen anatomie onder het oppervlak:
  een steek kan nergens iets raken.
- De naald draait alleen in één vlak, dwars op de wond. Voor een hap langs een gebogen annulus moet hij meedraaien met
  de annulus en kunnen kantelen richting de ventrikel; daar is geen bediening voor.
- De regel voor een goede steek is vast "over de wond". Voor de annulus geldt een band vanaf de bladaanhechting, per
  plek anders (1 mm bij de trigona, 2 mm posterieur).
- Geen landmarks, geen volgorde van steken, en na een steek legt de simulatie een knoop; bij de annulus blijven beide
  draadeinden juist lang en gaan ze in volgorde het veld uit.
- De procedurekaart beschrijft een volwassen techniek; de afstanden tot de risicostructuren zijn bij kinderen niet
  bekend.

| | Acceptatiecriterium | Test |
| --- | --- | --- |
| I1 | Speelveld: de mitralisklep vanuit het linker atrium, diep in het veld, met annulus, beide bladen, commissuren en trigona. De circumflexa, de sinus coronarius, het geleidingsweefsel bij het rechter trigonum en de aortaklep bestaan als volumes onder het oppervlak, op de afstanden uit het register (procedurekaart en literatuur, placeholder); zichtbaar te maken voor wie wil leren | `apps/web/src/ok/annulus.test.ts` |
| I2 | Landmarks: de leerling wijst de zes landmarks aan (beide commissuren, beide trigona, het midden van beide bladen); binnen de tolerantie goed, daarna toont de simulator waar ze liggen | idem en e2e |
| I3 | Eén annulussteek, met de fysica van ronde 7: de naald draait mee met de annulus en kantelt; een hap telt als steek als in- en uitsteek in de band vanaf de bladaanhechting liggen (1 mm bij de trigona en anterieur, 2 mm posterieur, tolerantie ±1 mm). In het blad of te ver de atriumwand in is geen steek. Wie de naald in het weefsel verdraait, belast en scheurt het weefsel zoals bij schuiven | idem |
| I4 | Risicozones: een naald die door een risicovolume gaat, geeft het gevolg (circumflexa: ischemie en ritmestoornis; geleidingsweefsel: AV-blok; sinus coronarius: bloeding; aortaklep: insufficiëntie), ook als de steek daarna wordt teruggetrokken; een steek die er net langs gaat, staat als krap in de debrief. Een steek die er netjes uitziet maar te diep ging, telt als steek met dat gevolg | idem |
| I5 | Volgorde en rij: eerst het rechter trigonum, dan het linker, dan de posterieure annulus in één richting (tegen de klok in); afwijken telt in de stapvolgorde. De draden gaan in volgorde het veld uit | idem en e2e |
| I6 | Debrief per steek: plek, afstand tot de bladaanhechting, richting, diepte, de kleinste afstand tot elke risicostructuur, gevolgen en bron; plus landmarks, volgorde en steekafstand | idem en e2e |
| I7 | Het vlakke kussen blijft gelijk: alle tests van ronde 7 slagen ongewijzigd | `sim.test.ts`, `ronde7.test.ts` |

Vooraf door experts vast te leggen: de toegang en de oriëntatie in beeld, naaldmaat en draad, het aantal steken en de
afstand ertussen, de band en de richting per plek, en de afstanden tot de risicostructuren bij kinderen.

Eigen controle aan het eind (`docs/verslag-ronde-8.md`, `scripts/dev/ok_r8_probe.ts`): op zes plekken de leerboeksteek
en de fouten die een beginner kan maken (recht, te diep, naar buiten gekanteld, in het blad, te ver), met de afstand
van het naaldlijf tot elke risicostructuur. Gevonden en opgelost:
- bij een anterieur aandeel van 0,35 kon een hap bij de commissuren niet in de band blijven; nu 0,40;
- de leerboeksteek bij het rechter trigonum kwam bijna in het geleidingsweefsel; dat ligt nu op 4 mm, zodat die steek
  het spaart en een te diepe, naar buiten gekantelde steek het raakt;
- de sinus coronarius stak door het oppervlak; met de dikte van het kussen was elke annulushap "door het kussen";
- een met de spatie doorgetrokken steek werd niet geregistreerd, en de plek van een steek kwam van de insteek in plaats
  van het midden van de hap;
- een steek van 2 mm bij de posteromediale commissuur viel af op 2,04 mm bij een band van 1 ± 1 mm; de band wordt nu
  beoordeeld op de 0,1 mm die de cursist ziet, met de reden van de band in de melding;
- na doortrekken met de spatie kreeg de nieuwe naald de oude stand van de hand (sinds ronde 7, ook in T1);
- de debrieftabel werd samengedrukt tot niets, de onderkant van het kussen verborg de diepe anatomie, en de
  uitgestrektheid van de risicostructuren stond als getal in de code (nu in het register);
- de debrief gaf alleen de dichtstbijzijnde risicostructuur; nu de afstand tot elke structuur en de bron (I6).

## Ronde 8b — Vrij oefenen in de OK: een steek overdoen en wat als (klaar)

Doel: met een techniek experimenteren. Een eigen poging opnieuw starten vanaf een gekozen steek, en zien wat één
steek met één verandering had gedaan, terwijl al het andere gelijk blijft. Vrij oefenen was in het plan één ronde voor
OK en IC; net als bij ronde 5 en 8 in delen, zodat elke ronde één doel houdt. De OK gaat voor, omdat oefenen en
experimenteren met procedures het belangrijkste is; de IC volgt in ronde 8c.

Eerst zelf gekeken (stand R2.8):
- Na een poging is er alleen "Nog een poging": alles opnieuw, ook de landmarks en de ruisvloer. Wie de zesde van acht
  steken wil overdoen, moet de eerste vijf opnieuw zetten, en die worden nooit precies hetzelfde.
- Wat een steek met één verandering had gedaan (een millimeter verder naar buiten, dieper, anders gekanteld) is niet
  te zien: opnieuw proberen met de hand verandert altijd meer dan één ding.
- Een poging is niet na te spelen. De export bevat de standen van de naald met hun tijdstip, maar niet de stap per
  beeld, het doortrekken met de spatie, de landmarks en het afronden.
- De fysica en de taak zijn wel deterministisch: dezelfde invoer geeft dezelfde uitkomst. Dat maakt overdoen en wat als
  mogelijk zonder iets te benaderen.

| | Acceptatiecriterium | Test |
| --- | --- | --- |
| J1 | Een poging is exact na te spelen: de invoer (elke stap met zijn duur, doortrekken met de spatie, de landmarks, overslaan en afronden) wordt vastgelegd; naspelen geeft dezelfde steken, gaten, fouten, geraakte structuren en kernmaten, in T1 en in MA. De export bevat de invoer | `apps/web/src/ok/ronde8b.test.ts` |
| J2 | Opnieuw vanaf een steek: in het resultaat kies je bij een steek "opnieuw vanaf hier". De simulator zet alles terug tot vlak na de vorige steek (dezelfde gaten, draden, landmarks en tijd) met een nieuwe naald; die steek en alles erna vervallen. In T1 en in MA | idem en e2e |
| J3 | Vergelijken: na het overdoen staat in het resultaat de vorige poging naast de nieuwe, per overgedane steek en in de kernmaten | idem en e2e |
| J4 | Wat als bij één steek (MA): de simulator speelt je eigen beweging van die steek opnieuw met één verandering (1 mm naar buiten of naar binnen, 1 mm dieper of ondieper, 10° meer naar de ventrikel of naar buiten), met alles ervoor gelijk, en toont naast de echte steek of hij telt, waar in- en uitsteek liggen, de afstanden tot de risicostructuren en wat er geraakt of krap is | idem en e2e |
| J5 | Eerlijk labelen: een wat als is een berekening van het model met placeholderwaarden, geen voorspelling voor een patiënt; de verandering is een verschuiving of kanteling van je eigen beweging, geen nieuwe beweging | idem |
| J6 | Alles van ronde 7 en 8 blijft gelijk: de bestaande tests slagen ongewijzigd | `sim.test.ts`, `ronde7.test.ts`, `annulus.test.ts` |

Vooraf door experts vast te leggen: welke veranderingen zinvol zijn om naast elkaar te zien (stappen van 1 mm en 10°
zijn een keuze van de bouwer) en wat een cursist vooral wil overdoen.

Eigen controle aan het eind (`docs/verslag-ronde-8b.md`, `scripts/dev/ok_r8b_wat_als.ts`): een rij van vier steken met
elke verandering per steek, daarna naspelen en terugzetten vóór elke steek; in de browser een poging met landmarks, de
echte beeldlus en de spatie exact nagespeeld. Gevonden en opgelost:
- na het afronden kon de spatie nog een steek afmaken;
- het automatische einde na de laatste geplande steek zou als invoer van de cursist zijn vastgelegd;
- krap werd op de volle nauwkeurigheid beoordeeld, zodat "1,0 mm" krap heette bij een marge van 1 mm;
- een wat als die ook de mislukte happen vóór de steek zou verschuiven, kan de nummering van de steken veranderen;
  alleen de beweging vanaf de laatste nieuwe naald wordt nu verschoven.

## OK-diepteserie (rondes 9–12)

Na ronde 8b vroeg de gebruiker om eerst de OK dieper te maken: de hechtingen zijn niet realistisch, er is maar één
instrument tegelijk, er is één grote naald voor alles terwijl elke soort hechting zijn eigen naald heeft, en het
weefsel reageert niet echt. Vier rondes met elk één doel; de IC-ronde 8c en de canulatie schuiven op.

Eerst zelf gekeken (stand R2.8b), voor de hele serie:
- **Naald.** Eén naald per taak (kussen: 3/8 cirkel met straal 4 mm; annulus: halve cirkel met straal 6 mm), zonder
  draad met een maat of materiaal; elke naald even dik getekend (0,44 mm). Een kussensteek van 3,5 mm aan elke kant
  gebruikt 122° van de 135° van de 3/8-naald: met een echte naaldvoerder kan dat niet in één keer.
- **Naaldvoerder.** Decoratie: hij hangt vast op 28% van de draad en kan zonder gevolg door het weefsel. Laden (waar
  en onder welke hoek) bestaat niet, loslaten en overpakken ook niet. Draaien gaat altijd ideaal om het middelpunt van
  de naald, ook als de naald schuin zou zitten.
- **Pincet.** Een stilstaand staafje; geen tweede hand, geen tegendruk, geen aanpakken of overgeven van de naald.
- **Draad.** De draad van de lopende steek is een lijn van één pixel. Hij kan niet breken; de doorsnijgrens is één
  getal, los van draaddikte en naaldpunt. De simulatie legt de knoop; de wondranden komen nooit naar elkaar toe;
  doorlopend hechten, een matras met pledgets en een tabakszak bestaan niet.
- **Weefsel.** Een hoogteveld met indeuken en optillen: geen eversie, randen die niet bewegen, een vaste donkere
  wondbalk. Een gat heeft geen grootte; rond of snijdend maakt geen verschil; niets lekt of bloedt.
- **Bediening.** Desktop met één hand; VR (§10.7) is niet getest.

Volgorde: eerst de naald in de naaldvoerder (ronde 9), omdat het pincet in ronde 10 de naald alleen kan overnemen als
die echt in een instrument zit; dan het tweede instrument (10), het weefsel (11) en de draad met knopen (12). Ronde 10
kan op verzoek na ronde 11; het pincet pakt het weefsel dan eerst eenvoudiger vast.

## Ronde 9 — Naald en naaldvoerder: elke techniek zijn naald, en de naald zit echt in de naaldvoerder (klaar)

Doel: de naald is een echte naald met een echte draad, gekozen per techniek, en de naaldvoerder houdt hem vast zoals in
het echt: je laadt hem, de kaken kunnen niet door het weefsel, en je laat los en pakt over.

| | Acceptatiecriterium | Test |
| --- | --- | --- |
| K1 | Een naaldset per techniek, zonder merknamen of naaldcodes: per combinatie de cirkelvorm, de lengte langs de boog, de punt (rond of omgekeerd snijdend), het materiaal (polypropyleen monofilament, gevlochten polyester) en de USP-maat. Draaddikte en knoopsterkte komen uit de USP-tabel; de naalddikte is de draaddikte maal de verhouding naald:draad uit de literatuur. Elke taak heeft een standaard en een keuzelijst. Alle getallen staan in het register (placeholder) | `apps/web/src/ok/ronde9.test.ts` |
| K2 | De naald telt mee in de fysica: straal en boog uit vorm en lengte; een dikkere naald vraagt meer prikkracht; een omgekeerd snijdende punt prikt iets makkelijker, maakt een groter gat en scheurt eerder uit; een dunnere draad snijdt eerder door; gevlochten polyester sleept meer dan polypropyleen. Een gat heeft de grootte die de naald maakt | idem |
| K3 | Ware maat in beeld: naald (straal, boog, dikte), kaken en schacht van de naaldvoerder en de draad (als buis van zijn eigen dikte) op hun echte maat; wat dunner is dan een pixel wordt op één pixel getekend, en dat staat erbij | idem en e2e |
| K4 | Laden: je kiest waar de naaldvoerder de naald pakt (van draad naar punt) en onder welke hoek (90° = loodrecht op de bek). De pols draait om een as evenwijdig aan de naaldvoerder door het middelpunt van de naaldboog: loodrecht geladen volgt de naald zo zijn boog; schuin geladen niet: dan belast dezelfde draaiing het weefsel (meer naarmate schuiner) en loopt de hap uit zijn baan, tenzij de arm meebeweegt. Hoeveel de onderarm naast de pols kantelt en verschuift, staat in de debrief | idem |
| K5 | De kaken zijn echt: ze zitten op de laadplek en kunnen niet door het weefsel. Komen ze op het weefsel, dan drukken ze het in (kracht, zichtbaar); dieper dan de grens is één fout per keer. Bij een naald die te ver vooraan geladen is, raken de kaken het weefsel vóór de uitsteek | idem |
| K6 | Loslaten en overpakken: in het weefsel laat je de naald los (hij blijft staan) en pak je hem elders: op het deel dat vrij is, niet op de punt. Een naald die uit zijn boog werd geduwd, schiet na het loslaten terug naar zijn eigen spoor (de controle van het laden uit de procedurekaart). Laden, loslaten en pakken worden vastgelegd en exact nagespeeld | idem en e2e |
| K7 | De draad breekt boven zijn sterkte (de USP-ondergrens van de knoopsterkte) als je te hard of te schuin trekt: de steek is verloren. Fijne draad breekt eerder | idem |
| K8 | Eerlijk en vergelijkbaar: de debrief noemt naald, draad, laden, overpakken, kaken op het weefsel, draadbreuk en gatgrootte; alles modelwaarden met placeholders. De taken van ronde 7, 8 en 8b werken met de standaardnaald; de bestaande tests slagen ongewijzigd | bestaande tests en e2e |

Vooraf door experts vast te leggen: welke naald en draad per techniek (cirkelvorm, lengte, punt, materiaal, maat), de
standaard laadplek en -hoek ook bij kleine naalden, hoe ver de kaken het weefsel mogen raken, en welk deel van de punt
je niet mag pakken. Tot die er zijn: de USP-tabel en de literatuur waar die bestaan, anders aannames, allemaal
placeholder.

Eigen controle aan het eind (`docs/verslag-ronde-9.md`, `scripts/dev/ok_r9_probe.ts`): de leerboeksteek per naald met en
zonder overpakken, schuin laden met en zonder meebewegende arm, doortrekken per draad en de rij van de end-to-endtest
bij de annulus. Gevonden en opgelost:
- een halve cirkel van 22 mm als standaard kwam in het kussen van 4 mm met 42° binnen en prikte niet; de standaard is
  een halve cirkel van 13 mm;
- met 0,3 mm als referentiedikte gleed de annulusnaald (2-0) weg; de referentie is de oefennaald van ronde 7;
- 1,5 mm verboden zone aan de punt maakte opvangen bij de punt onmogelijk; nu 0,5 mm;
- een helemaal in het weefsel verdwenen naald zat vast; nu een melding en de spatie haalt hem eruit;
- schuin laden laat de hap uit zijn baan lopen maar scheurt met deze placeholders niet; K4 zegt nu wat het model doet;
- de vorm van de foutentelling en het exportformaat van ronde 8b bleven gelijk voor pogingen zonder naaldset;
- het stilstaande pincet is verborgen tot ronde 10; het staal is lichter.

## Ronde 10 — Twee instrumenten tegelijk: het pincet

Doel: met naaldvoerder en pincet tegelijk werken. Tegendruk en eversie van de wondrand, de naald bij de punt
aanpakken en overgeven (nooit allebei tegelijk aan de naald: dan scheurt het weefsel), forehand en backhand, en een
bediening voor twee handen op de desktop (VR ligt stil, besluit van de gebruiker, november 2026). Criteria in
`docs/rondes/ronde-10.md`.

## Ronde 11 — Weefsel dat echt vervormt

Doel: een vervormbaar weefsel (§10.7; 11.1 quasi-statisch, besluit 3 december 2026): randen die meebewegen en everteren, draadspanning die de randen naar
elkaar trekt, gaten met een grootte die lekken in de virtuele drukproef, en verschillende weefsels (kussen, dun atrium,
kwetsbare aorta, prothese). Nog te detailleren.

## Ronde 12 — Draad en knopen

Doel: de draad als echt touw (XPBD), de instrumentknoop, doorlopend hechten, een matras met pledgets en de tabakszak.
Nog te detailleren.

## Ronde 8c — Vrij oefenen in de IC: wat als (uitgesteld tot na de OK-diepteserie)

Doel: een eigen run opnieuw starten vanaf een gekozen moment, en zien wat één handeling anders (weglaten, eerder,
later, een andere dosis) met hetzelfde beloop van de patiënt had gedaan. Dit is ook de opstap naar het predictiemodel
uit de projectbeschrijving (eerst kalibratie, ronde 6b).

## Ronde 13 — Tweede techniek: canulatie met tabaksbuidelhechting (nog in te plannen; was ronde 9)

Uit de procedurekaart canulatie (`claude/procedurekaart-canulatie.md`, T7): tabaksbuidels op aorta en rechter
hartoor, antistolling en bloeddruk als voorwaarde, canuleren van aorta en holle aders, tapes en vent, met dichtheid,
tijd en bloedverlies als maten (voorstel T7-1 tot T7-8). Wacht op de controle van de kaart door een chirurg, en bouwt
op de tabakszak uit ronde 12.

## Buiten de rondes

- Fysiologie-lab: blijft als optioneel uitlegonderdeel, zonder verdere investering.
- Expertreview: later, als de IC betrouwbaar is (na ronde 4 of 5 zinvol).
