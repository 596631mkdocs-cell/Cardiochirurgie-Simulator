# Debrief V1 · Hypovolemie na CABG

> Trainingssimulatie, niet voor klinisch gebruik. Alle klinische waarden zijn placeholders die nog niet door een expert zijn beoordeeld.

- Run: V1 · eigen run · 1-12-2026, 20:44:53 (eigen run)
- Uitkomst: gestabiliseerd na 28:15 simulatietijd
- Score (indicatief): 69 · handelingen 65 % · veiligheid 44 % · beloop 100 %
- Indicatief: handelingen 50 %, veiligheid 25 % (schadelijke handelingen en gemiste of te late kritieke stappen), beloop 25 %. Tijdvensters starten bij een herkenbaar signaal; een opdracht telt op het moment van opdragen. Placeholder-weging, nog niet door experts vastgesteld.
- Werkwijze: herkennen 5/6 juist · opdragen 2/4 op tijd · uitvoeren 19/20 gestart · herbeoordelen 18/18
- Engine 0.6.0 · scenario V1 versie 0.8.0 · patiënt nr. 354 · seed 1841279898 · uitkomsthash 09f4ded9bd0191

## Samenvatting

De patiënt is gestabiliseerd: de doelwaarden werden gedurende de ingestelde tijd gehaald.

De patiënt warmt op na een CABG. Door vaatverwijding en capillair lek daalt het stressed volume: de veneuze terugstroom neemt af, het slagvolume daalt en de baroreflex compenseert met tachycardie en vasoconstrictie tot die uitgeput raakt.

## Deze patiënt

Patiënt nr. 354. Het beloop (hoe sterk de vaten bij het opwarmen verwijden en hoe snel volume verloren gaat) was milder dan beschreven (factor 0,87). Anders dan typisch: sterkte van de baroreflex hoger (hartfrequentie en vaattonus reageerden sterker op een dalende druk); veneuze buffer hoger (een zelfde volumeverlies werd beter opgevangen); vullingsreserve van de linkerkamer hoger (extra vulling verhoogde het slagvolume langer); lekkage van kristalloïd naar het weefsel hoger (meer van een kristalloïdbolus verdween naar het weefsel).

| Eigenschap (onbekend aan bed) | Deze patiënt | Typisch | Bij deze casus |
| --- | --- | --- | --- |
| Sterkte van de baroreflex: hartfrequentie en vaattonus reageerden sterker op een dalende druk | 4,35 (hoger) | 4,00 | 2,50 – 5,00 |
| Veneuze buffer: een zelfde volumeverlies werd beter opgevangen | 0,32 (hoger) | 0,30 | 0,25 – 0,33 |
| Vullingsreserve van de linkerkamer: extra vulling verhoogde het slagvolume langer | 7,43 mmHg (hoger) | 7,00 | 5,80 – 8,20 |
| Lekkage van kristalloïd naar het weefsel: meer van een kristalloïdbolus verdween naar het weefsel | 0,73 (hoger) | 0,70 | 0,60 – 0,75 |

Ernst van het beloop (hoe sterk de vaten bij het opwarmen verwijden en hoe snel volume verloren gaat): factor 0,87 (bij deze casus 0,80 – 1,20).

De variatie tussen patiënten is een eerste opzet (placeholder).

## Verwachte handelingen

- Vochtbolus (≥ 3 mL/kg) (kritiek): **te laat** (11:21); venster vanaf de start van het scenario (00:00) tot 08:00. Dalende MAP en CVD met een stijgende hartfrequentie passen bij ondervulling; een vochtbolus is de eerste stap.
- Na evaluatie opnieuw vullen (totaal ≥ 8 mL/kg): **op tijd** (16:07); venster vanaf de start van het scenario (00:00) tot 18:00. Het verlies loopt door. Na een positief effect van de eerste bolus (CVD en MAP omhoog, HF omlaag) is een tweede portie zinvol.
- Bloedgas met lactaat: **later uitgevoerd** (18:24); venster vanaf de start van het scenario (00:00) tot 12:00. Het lactaat en het base excess laten zien of de perfusie tekortschiet; het Hb helpt een bloeding uit te sluiten.
- Oorzaak zoeken (onderzoek, echo of drains): **op tijd** (08:22); venster vanaf de start van het scenario (00:00) tot 15:00. Ondervulling heeft een oorzaak: bloeding (drains, Hb), vaatverwijding bij opwarmen of verlies. Lichamelijk onderzoek en echo helpen onderscheiden.

## Schadelijke handelingen

- 08:16 Noradrenaline ophogen zonder eerst te vullen: De MAP ziet er beter uit, maar CO, urineproductie en lactaat verbeteren niet: de ondervulling wordt gemaskeerd.

## Tijdlijn

- 00:20 [gebeurtenis] Opwarmen met vaatverwijding en capillair lek: Vanaf hier verschuift volume naar het unstressed compartiment en lekt vocht weg. Eerst stijgen HF en SVR (reflex), daarna dalen MAP en CVD.
- 08:00 [gebeurtenis] Het vochtverlies neemt toe
- 08:16 [schadelijk] Noradrenaline ophogen zonder eerst te vullen: De MAP ziet er beter uit, maar CO, urineproductie en lactaat verbeteren niet: de ondervulling wordt gemaskeerd.
- 08:22 [verwacht] Oorzaak zoeken (onderzoek, echo of drains) — op tijd: Ondervulling heeft een oorzaak: bloeding (drains, Hb), vaatverwijding bij opwarmen of verlies. Lichamelijk onderzoek en echo helpen onderscheiden.
- 11:21 [verwacht] Vochtbolus (≥ 3 mL/kg) — te laat: Na de bolus stijgen CVD en slagvolume; de hartfrequentie daalt doordat de reflex minder hoeft te compenseren. Dalende MAP en CVD met een stijgende hartfrequentie passen bij ondervulling; een vochtbolus is de eerste stap.
- 11:42 [interpretatie] Interpretatie eCG, afgenomen 9:53 — juist: Jij: Sinusritme. Op dat moment: Sinusritme.
- 13:00 [gebeurtenis] Decompensatie: de compensatie raakt uitgeput
- 14:51 [interpretatie] Interpretatie output-meting, afgenomen 12:07 — juist: Jij: Lage output (CI), Hoge vaatweerstand. Op dat moment: Lage output (CI), Hoge vaatweerstand.
- 16:07 [verwacht] Na evaluatie opnieuw vullen (totaal ≥ 8 mL/kg) — op tijd: Het verlies loopt door. Na een positief effect van de eerste bolus (CVD en MAP omhoog, HF omlaag) is een tweede portie zinvol.
- 17:14 [interpretatie] Interpretatie veneus bloedgas, afgenomen 12:07 — juist: Jij: Lage ScvO2, Verhoogd lactaat. Op dat moment: Lage ScvO2.
- 18:24 [verwacht] Bloedgas met lactaat — later uitgevoerd: Het lactaat en het base excess laten zien of de perfusie tekortschiet; het Hb helpt een bloeding uit te sluiten.
- 22:53 [interpretatie] Interpretatie echo, afgenomen 9:53 — deels juist: Jij: Goede LV-functie, Normale vulling. Op dat moment: Goede LV-functie, Ondervuld.
- 25:00 [gebeurtenis] Capillair lek neemt af
- 25:05 [interpretatie] Interpretatie thoraxfoto, afgenomen 9:53 — juist: Jij: Endotracheale tube in situ, Geen afwijkingen in longen of mediastinum. Op dat moment: Endotracheale tube in situ, Geen afwijkingen in longen of mediastinum.
- 25:42 [interpretatie] Interpretatie arterieel bloedgas, afgenomen 18:24 — juist: Jij: Anemie, Verhoogd lactaat, Metabole acidose. Op dat moment: Metabole acidose, Verhoogd lactaat, Anemie.

## Jouw beloop

- Schadelijk: noradrenaline ophogen zonder eerst te vullen om 8:16. Een vasopressor verhoogt de MAP via de SVR, maar herstelt het slagvolume niet. De MAP ziet er beter uit, maar CO, urineproductie en lactaat verbeteren niet: de ondervulling wordt gemaskeerd.
- Vochtbolus (≥ 3 mL/kg): pas 11:21 min na de start van het scenario; het venster liep tot 8:00 min. Dalende MAP en CVD met een stijgende hartfrequentie passen bij ondervulling; een vochtbolus is de eerste stap.
- Bloedgas met lactaat: pas 18:24 min na de start van het scenario, ruim na het venster (tot 18:00 min). Het lactaat en het base excess laten zien of de perfusie tekortschiet; het Hb helpt een bloeding uit te sluiten.
- Op tijd: na evaluatie opnieuw vullen (totaal ≥ 8 mL/kg); oorzaak zoeken (onderzoek, echo of drains).
- Interpretaties: 5 juist, 1 deels juist, 0 onjuist (zie 'Jouw interpretaties').
- Herbeoordeling: na 18 van 18 gestarte opdrachten heb je binnen het venster opnieuw onderzocht, een uitslag aangevraagd of geïnterpreteerd.
- Overleg 10:29 met intensivist (supervisor): MAP, hartfrequentie, saturatie, CVD, drainproductie ontbraken, dus je collega kon nog niet helpen.
- Overleg 18:08 met cardiothoracaal chirurg: MAP, hartfrequentie ontbraken, dus je collega kon nog niet helpen.

## Overleg: wat je collega hoorde

- 10:29 Intensivist (supervisor): wedervraag: MAP, hartfrequentie, saturatie, CVD, drainproductie ontbraken; komt naar je toe. Gehoord: geen waarden. Vraag: komen; advies.
- 14:36 Intensivist (supervisor): SBAR niet ingevuld: wedervraag zonder advies. Gehoord: geen waarden. Vraag: komen.
- 18:08 Cardiothoracaal chirurg: wedervraag: MAP, hartfrequentie ontbraken. Gehoord: saturatie 98 %, CVD 3 en drainproductie 60 mL/u. Vraag: geen herkenbare vraag.
- 18:35 Cardiothoracaal chirurg: SBAR niet ingevuld: wedervraag zonder advies. Gehoord: MAP 80 en hartfrequentie 114. Vraag: geen herkenbare vraag.

## MDO: besluit met het team

- Geen MDO.

## Opdrachten: opgedragen en gestart

- Noradrenaline naar 0,15 µg/kg/min: opgedragen 08:16, gestart 08:46 (30 s later); opnieuw beoordeeld 1:07 min na de start.
- Adrenaline 0,05 µg/kg/min (nieuwe spuit): opgedragen 09:05, gestart 12:05 (3:00 min later); opnieuw beoordeeld 2 s na de start.
- Kristalloïd (gebalanceerd) 500 mL in 10 min: opgedragen 11:21, gestart 11:41 (lag klaar: 20 s later); opnieuw beoordeeld 1 s na de start.
- Adrenaline naar 0,1 µg/kg/min: opgedragen 13:52, gestart 14:22 (30 s later); opnieuw beoordeeld 29 s na de start.
- Noradrenaline naar 0,5 µg/kg/min: opgedragen 14:28, gestart 14:58 (30 s later); opnieuw beoordeeld 2:16 min na de start.
- Milrinon 0,5 µg/kg/min (nieuwe spuit): opgedragen 15:17, gestart 18:17 (3:00 min later); opnieuw beoordeeld 7 s na de start.
- Nitroglycerine stoppen: opgedragen 15:38, gestart 15:53 (15 s later); opnieuw beoordeeld 1:21 min na de start.
- Kristalloïd (gebalanceerd) 500 mL in 10 min: opgedragen 16:07, gestart 16:27 (lag klaar: 20 s later); opnieuw beoordeeld 47 s na de start.
- Milrinon naar 0,7 µg/kg/min: opgedragen 17:04, gestart 18:17 (1:13 min later); opnieuw beoordeeld 7 s na de start.
- Dobutamine 10 µg/kg/min (nieuwe spuit): opgedragen 20:07, gestart 23:07 (3:00 min later); opnieuw beoordeeld 1:58 min na de start.
- Kristalloïd (gebalanceerd) 1000 mL in 5 min: opgedragen 20:56, gestart 21:16 (lag klaar: 20 s later); opnieuw beoordeeld 27 s na de start.
- Kristalloïd (gebalanceerd) 1000 mL in 5 min: opgedragen 22:20, gestart 22:40 (lag klaar: 20 s later); opnieuw beoordeeld 13 s na de start.
- Erytrocytenconcentraat 1500 mL in 30 min: opgedragen 24:12, niet gestart (niet gestart vóór het einde).
- Noradrenaline naar 0,25 µg/kg/min: opgedragen 24:29, gestart 24:59 (30 s later); opnieuw beoordeeld 6 s na de start.
- Adrenaline naar 0,05 µg/kg/min: opgedragen 24:35, gestart 25:05 (30 s later); opnieuw beoordeeld 37 s na de start.
- Dobutamine naar 5 µg/kg/min: opgedragen 24:43, gestart 25:29 (46 s later); opnieuw beoordeeld 13 s na de start.
- Natriumbicarbonaat 1 mmol/kg: opgedragen 26:17, gestart 27:47 (1:30 min later); opnieuw beoordeeld 10 s na de start.
- Adrenaline stoppen: opgedragen 27:11, gestart 27:26 (15 s later); opnieuw beoordeeld 18 s na de start.
- Noradrenaline naar 0,01 µg/kg/min: opgedragen 27:12, gestart 27:56 (44 s later); opnieuw beoordeeld 1 s na de start.
- Dobutamine stoppen: opgedragen 27:15, gestart 28:02 (47 s later).

## Jouw interpretaties

- 11:42 ECG, afgenomen 9:53: **juist**. Jij: Sinusritme („mogelijk beginnende q-golven”). Op dat moment: Sinusritme. Frequentie ca. 101/min; regelmatig; voor elk QRS-complex een P-top; smalle QRS-complexen.
- 14:51 Output-meting, afgenomen 12:07: **juist**. Jij: Lage output (CI), Hoge vaatweerstand. Op dat moment: Lage output (CI), Hoge vaatweerstand. CI 1,9 L/min/m² (laag), SVRI 2898 dyn·s·cm⁻⁵·m² (hoog).
- 17:14 Veneus bloedgas, afgenomen 12:07: **juist**. Jij: Lage ScvO2, Verhoogd lactaat. Op dat moment: Lage ScvO2. ScvO2 41 % (laag), lactaat 2,0 mmol/L (grenswaarde).
- 22:53 Echo, afgenomen 9:53: **deels juist**. Jij: Goede LV-functie, Normale vulling. Op dat moment: Goede LV-functie, Ondervuld. Gemist: Ondervuld; niet passend bij de uitslag: Normale vulling. LVEF 63 % (normaal), VCI 10 mm (laag), TAPSE 23 mm (normaal), pericardvocht 0 mm.
- 25:05 Thoraxfoto, afgenomen 9:53: **juist**. Jij: Endotracheale tube in situ, Geen afwijkingen in longen of mediastinum. Op dat moment: Endotracheale tube in situ, Geen afwijkingen in longen of mediastinum. Op de foto: tube met de tip boven de carina; geen pneumothorax.
- 25:42 Arterieel bloedgas, afgenomen 18:24: **juist**. Jij: Anemie, Verhoogd lactaat, Metabole acidose. Op dat moment: Metabole acidose, Verhoogd lactaat, Anemie. pH 7,32 (laag), pCO2 44 mmHg (normaal), BE -3 (laag), pO2 112 mmHg (normaal), lactaat 2,9 mmol/L (hoog), Hb 9,0 g/dL (laag).

## Beslismomenten

- 00:00 · de start van het scenario: MAP 78 mmHg · frequentie 86/min · CVD 7 mmHg · SaO2 97 % · PAP 18 mmHg · lactaat 1,6 mmol/L · sinusritme
  - Jij deed: niets in de minuten erna
  - Vraag: Bij de overdracht: welke gegevens wogen het zwaarst in je eerste inschatting van de circulatie?
- 08:00 · het signaal (het vochtverlies neemt toe): MAP 68 mmHg · frequentie 103/min · CVD 4 mmHg · SaO2 96 % · PAP 12 mmHg · lactaat 1,9 mmol/L · sinusritme
  - Jij deed: 08:16 Opdracht: Noradrenaline naar 0,15 µg/kg/min — start om 02:16 (over ca. 1 min); 08:22 Onderzoek: huid en perifere circulatie; 08:24 Onderzoek: perifere pols voelen; 08:26 Onderzoek: auscultatie hart; 08:28 Onderzoek: drains en wond; 08:30 Onderzoek: ademhaling en auscultatie longen
  - Vraag: De bloeddruk bleef zakken en de patiënt werd bleek en klam. Wat was op dat moment je werkhypothese?
- 11:21 · jouw handeling: vochtbolus (≥ 3 mL/kg): MAP 71 mmHg · frequentie 99/min · CVD 3 mmHg · SaO2 95 % · PAP 12 mmHg · lactaat 2,1 mmol/L · sinusritme
  - Jij deed: 11:21 Opdracht: Kristalloïd (gebalanceerd) 500 mL in 10 min — start om 02:19 (ligt klaar, over ca. 1 min); 12:00 Beademing: frequentie 16; 12:07 Aangevraagd: vbg; 12:07 Aangevraagd: co; 13:52 Opdracht: Adrenaline naar 0,1 µg/kg/min — start om 02:22 (over ca. 1 min); 14:05 Beademing: FiO2 0,60
  - Vraag: Na je eerste vochtbolus: waarop beoordeelde je het effect, en wanneer besloot je opnieuw te vullen of te stoppen?

## Algemene leerpunten

- Lage MAP + lage CVD + tachycardie + hoge polsdrukvariatie wijzen op ondervulling: vul in porties en evalueer na elke portie.
- De reflex verbergt het volumeverlies aanvankelijk; als de compensatie uitgeput raakt, daalt de MAP snel.
- Een vasopressor verhoogt de MAP maar niet het slagvolume. Kijk naar perfusie: urine, lactaat, extremiteiten.
- Zoek de oorzaak: drains en Hb (bloeding), temperatuur en extremiteiten (vaatverwijding).

## Beperkingen van het model in dit scenario

- Het lek en de vaatverwijding zijn gescript; bij een aanhoudende lage druk nemen ze toe (gescripte escalatie). Het overlijden zelf volgt uit het model (ischemie, circulatiestilstand).
- Het verlies is gescript (vaatverwijding en lek); er is geen echt nier- of vochtbalansmodel.
- Golfvormen en polsdrukvariatie zijn synthetisch afgeleid van de berekende waarden.
- Een diureticum werkt pas na tientallen minuten door; binnen dit scenario is de schade vooral zichtbaar in de debrief.

## Achtergrond

- Nog geen achtergrondmateriaal toegevoegd (alleen door de gebruiker aangeleverde of gecontroleerde bronnen, §18).

Klinische review van dit scenario: placeholder; auteur Claude (bouwer, concept); reviewer –.