# Herevaluatie van R1a (start run 2)

Wat de gebruiker terugmeldde: de manier van reageren is goed, maar patiënten gaan niet dood, de handelopties zijn
beperkt en het oogt niet realistisch. Hieronder de eigen herevaluatie van de bouwer en wat run 2 daaraan verandert.

## Wat niet klopte

| Zwak punt in R1a | Waarom het ongeloofwaardig is | Aanpassing in run 2 |
| --- | --- | --- |
| Patiënten gaan niet dood; zonder ingrijpen eindigde V1, V3 en V4 met "tijd verstreken" | Een onbehandelde shock eindigt in een circulatiestilstand; zonder die consequentie leert niemand urgentie | Ischemiemodel (lage coronaire perfusiedruk of ernstige hypoxie laat de contractiliteit dalen en leidt tot een arrest), ritmes VF, VT, asystolie en PEA, reanimatie volgens ERC 2025 en overlijden als uitkomst |
| De spiraal ontbrak: een lage bloeddruk bleef stabiel laag | In werkelijkheid versnelt de achteruitgang (minder coronaire perfusie → slechtere pomp → lagere druk) | Ischemie werkt terug op de contractiliteit en bij kinderen op de hartfrequentie (bradycardie vóór het arrest) |
| Geen bloeding, stolling of tamponade | Dit zijn de meest voorkomende levensbedreigende complicaties na hartchirurgie | Bloeding (chirurgisch en stollingsstoornis), Hb-daling met hemodilutie, drains die verstopt raken, tamponade met pericarddruk, stollingslab en stollingsproducten volgens PBM 2024 |
| Geen ritmestoornissen of pacing | Boezemfibrilleren, AV-blok en JET zijn dagelijkse kost op een cardio-IC | Ritmemodule met eigen ECG-beeld, cardioversie, defibrillatie, amiodaron en epicardiale pacing |
| Weinig handelingen | Een arts heeft meer middelen: bloedproducten, calcium, antiaritmica, spierverslapping, pacing, drains, heropening, ECMO | Uitgebreide handelingenlijst, per niveau ontsloten |
| Alle middelen in losse pop-ups | Op een echte IC werk je met een orderoverzicht, niet met losse vensters | Logische tabbladen naast de monitor; de monitor blijft altijd zichtbaar |
| Eén niveau | Een co-assistent, een AIOS en een specialist hebben verschillende taken | Niveaus co-assistent, AIOS/ANIOS, specialist en MDO met eigen scenario's, hulp en verwachtingen |
| Geen startmenu | De app begon met een technisch overzicht | Startmenu met niveaukeuze en modules |
| Waarden zonder richtlijnbasis | Experts herkennen de getallen niet | Waar een Europese richtlijn een getal geeft, staat die nu als bron in het register (`docs/richtlijnen.md`) |

## Wat bewust zo blijft

- De fysiologie blijft een vereenvoudigd model (geen pulsatiel model, geen nierfunctie, geen kalium). Elke debrief
  noemt de beperkingen.
- Waarden blijven placeholders tot een expert ze beoordeelt, ook als er een richtlijn als bron staat.
- De OK-taken zijn volgens de specificatie bedoeld voor VR met controllers. Run 2 levert een eerste technische proef
  die ook met een muis werkt, zodat de groep hem kan zien; de meetwaarden zijn pas betekenisvol in VR.

## Wat er in run 2 is gedaan (stand bij oplevering)

| Punt | Stand |
| --- | --- |
| Patiënten kunnen overlijden | Ja. Zonder ingrijpen overlijden 10 van de 11 scenario's in de simulatie (V5 eindigt in een ernstige laag-outputtoestand, zie de beperkingen van V5). Het overlijden volgt uit het model: ischemie, ritmestoornis, stilstand, te lang geen circulatie. Sommige scenario's hebben daarnaast gescripte verergering bij een aanhoudend slechte toestand (bijvoorbeeld meer lek, een naadlijnbloeding of een VT); die staan in de tijdlijn en in de debrief. |
| Spiraal | Ischemie uit coronaire perfusiedruk (diastolische druk min LAP of CVD) maal het diastolische tijdsdeel, hypoxemie en drukbelasting van de RV; ischemie verlaagt de contractiliteit, bij kinderen ook de frequentie en het ontsnappingsritme. Ernstige acidose verlaagt de contractiliteit. Aanhoudende ischemie geeft een kans op een plotse stilstand; een VT kan overgaan in VF. |
| Bloeding, stolling, tamponade | Ja, met drukafhankelijke bloeding, stollingsindex (heparine, fibrinogeen, trombocyten, factoren, koude), drains die verstoppen, pericarddruk, drains strippen, re-exploratie (eerst ontlasting, later bloedingscontrole) en resternotomie op de IC. |
| Ritme, pacing, reanimatie | Ja: AF, JET, AV-blok, VT, VF, asystolie, PEA; defibrillatie en gesynchroniseerde cardioversie met energiekeuze, borstcompressies, ritmecontrole, reanimatie staken, epicardiale pacing (AAI, VVI, DDD, maximale output), ECMO en IABP. Eigen ECG-beeld per ritme, pacingspikes en compressie-artefacten. |
| Handelingen | Bloedproducten (ery, plasma, trombocyten), protamine, tranexaminezuur, fibrinogeen, PCC, calcium, amiodaron, metoprolol, rocuronium, adrenaline als bolus; 12-afleidingen-ECG en stollingsonderzoek. |
| Tabbladen en startmenu | Startmenu met rolkeuze en modules; IC-scherm met tabbladen (overzicht, uitslagen, logboek, patiënt) en een actiebalk per domein; een reanimatiebalk zodra er een stilstand is. |
| Niveaus | Co-assistent (hints, snellere hulp, SBAR als kernhandeling), AIOS/ANIOS, specialist (tragere hulp, extra beslissingen), MDO (eigen module met vier casussen). |
| OK-simulator | Eerste versie: 3D-weefselkussen, gebogen naald, naaldvoerder en pincet, taken T0 en T1, ruisvloer- en fps-meting, posities exporteren. Met muis te bedienen; VR (WebXR) is aangesloten maar niet op een headset getest. |
