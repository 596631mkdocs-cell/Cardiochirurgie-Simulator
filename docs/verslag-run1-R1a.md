# Verslag run 1: release R1a (M0 tot en met M3)

22 november 2026 · bron: productspecificatie v0.3 (projectversie) · engine 0.1.0 · scenario's 0.1.0

**Trainingssimulatie, niet voor klinisch gebruik.** Alle klinische waarden zijn placeholders.

## Oplevering

- **Deelbare webversie** (claude.ai-artifact, privé tot je hem deelt): https://claude.ai/artifact/DmznFsGyU6jrfTm77mEFTw
- **Los bestand** `dienstsimulator-R1a.html` (887 kB): opent zonder installatie of netwerk in Chrome, Edge, Firefox
  of Safari.
- **Broncode** `dienstsimulator-R1a-broncode.zip`: volledige repository met README (startinstructies en demopad),
  tests, documentatie en 30 schermafbeeldingen; het HTML-bestand zit erin.

## Wat werkt

- **Parameterregister** met alle §8.3-velden, profielen neonaat tot volwassene, interpolatie voor adolescenten,
  allometrische schaling en een Nederlands eenhedenprofiel. In de app volledig doorzoekbaar met feedback per regel.
- **Engine L0–L3**: Guyton-snijpunt met Frank-Starling en afterload, begrensde baroreflex, twee ventrikels in serie,
  zuurstoftransport met shunt en Hill-curve, beademing en spontane ademhaling, lactaat, zuur-base (Van Slyke), PVR
  afhankelijk van zuurstof, pH, stress en iNO (met rebound), medicatie via Emax met effectcompartiment. Deterministisch,
  zonder klinische getallen in de code (lintregel).
- **Fysiologie-lab** met één schuif tegelijk per laag en profiel, reflex aan/uit naast elkaar en Guyton-diagram.
- **IC-scherm** naar het visuele ontwerp: zwarte monitor met doorlopende golfvormen en wisbalk (ECG met P-QRS-T,
  arteriële curve met dicrote inkeping en polsdrukvariatie bij ondervulling, CVD met a-, c- en v-golf, pleth,
  capnogram of ademcurve, PAP bij V4 en K1), grote numerieke waarden met alarmgrenzen, alarmen in drie prioriteiten
  met kleur, knipperende waarde en eigen toonpatroon, pulstoon die met de saturatie daalt, beademingsgeluid, pieper en
  telefoon (allemaal gesynthetiseerd). Panelen voor infuuspompen (concentratie, mL/u, dosis per kg), beademing met
  druk-, flow- en volumecurve, drains en urimeter met schaalverdeling, uitslagen met referentiewaarden en logboek.
  Acties: vocht en bloed, medicatie met doseringscontrole (waarschuwing en tienvoudige fout), beademing, zuurstof en
  iNO, onderzoek, collega bellen met SBAR, heroperatie of ondersteuning als besluit. Pauze en 1×/2×/4×/8×.
- **Vijf scenario's** V1, V3, V4, V6 en K1 met eindcondities, scoring (met subscores), debrief met één tijdlijn,
  leerpunten en beperkingen, en **replay** die exact dezelfde uitkomst geeft.
- **Reviewmodus**: eerst blind, scorekaart (vier items, 1–5, met toelichting), markeringen in de grafieken,
  herkomst van parameters, parameterfeedback, export als JSON en leesbaar verslag, runlogs importeren.
- **Demopad van tien minuten** met een begeleidende balk en klok per stap.

## Tests en controles

- 118 van 118 unit-, schema-, scenario- en replaytests geslaagd; TypeScript en ESLint zonder fouten.
- 60 van 60 end-to-end-controles in Chromium geslaagd, waaronder **elk scenario twee keer (goed en schadelijk)
  gespeeld via de echte dialogen**, met dezelfde uitkomsthash als het script, debrief en replay-controle in de app.
- 30 schermafbeeldingen (15 schermtoestanden op 1366×768 en 1920×1080) zonder overloop of consolefouten; checklist
  §17.6 nagelopen (`docs/test-report.md`). Beeldsnelheid 60 beelden/s.
- Gevoeligheidsanalyse ±20 % (`docs/sensitivity.md`).

## Wat niet of maar half werkt

- Zonder ingrijpen eindigen V1, V3 en V4 met "tijd verstreken", niet met "verslechterd": de baroreflex houdt de MAP
  binnen de tijdslimiet boven de drempel. V6 en K1 verslechteren wel.
- In V6 stabiliseert de patiënt ook na een opioïd; de schade is zichtbaar als hypercapnie en lagere ademfrequentie,
  niet als desaturatie. Dat staat eerlijk in de debrief, maar moet een expert beoordelen.
- K1 is een gescripte PVR-stijging met extra V/Q-mismatch; de pulmonale polsdruk wordt bij een lage output klein.
- Met de placeholderwaarden komt de SvO2 bij zuigelingen en neonaten te hoog uit (ca. 80–87 %).
- Kalium, stolling, creatinine en troponine zijn niet gemodelleerd (uitgeschakeld in het aanvraagscherm); geen
  bloeding, hemodilutie, ritmestoornissen of tamponade (L4/L5). Een transducerartefact zit in het meetmodel maar in
  geen enkel scenario.
- De scoreweging is een placeholder; het paneel "Achtergrond" is leeg (geen bronnen verzonnen).

## Controles die ik niet kon doen

- De vijf-secondentoets met clinici (§17.6 punt 2) en de expert-acceptatietest (§8.7 punt 7).
- De geluiden zijn niet door een mens beluisterd; alleen getest dat ze zonder fouten spelen.
- Alleen Chromium is getest, geen Firefox, Safari of tablet.
- De downloadbevestiging in de gedeelde webversie kon ik niet zelf doorklikken; de knoppen "Kopieer …" zijn de
  reserve.

## Belangrijkste aannames

Volledige lijst (A1–A36) in `docs/assumptions.md`. De zwaarste: vaste stap van 1 s met quasi-stationaire Guyton-
oplossing; scenario's sturen de engine alleen met gescripte verstoringen; golfvormen zijn synthetische tekeningen op
wandkloktijd; alarmen met vertraging bij aan- en uitgaan; score 50/25/25 als placeholder; het demopad draait V1 op 4×.

## Vragen voor klinische experts

Volledige lijst (V1–V22) in `docs/open-questions.md`. Als eerste nodig: startwaarden per profiel en de sterkte van de
baroreflex; de SvO2 bij zuigelingen; plausibiliteit van de medicatie-effecten en doseringsgrenzen; alarmgrenzen per
leeftijd; het beeld van opioïden bij spontane ademhaling (V6) en van de PH-crisis (K1); en per scenario de verwachte
en schadelijke handelingen met tijdvensters en gewichten.

## Volgende stap

Laat de onderzoeksgroep het demopad doen en de reviewmodus invullen; de geëxporteerde JSON kan met de vervolgprompt
"expertfeedback verwerken" (§19) in een volgende run worden verwerkt.
