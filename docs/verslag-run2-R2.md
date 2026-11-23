# Verslag run 2 · release R2

Trainingsprototype, geen klinisch hulpmiddel. Alle klinische waarden zijn placeholders die experts nog moeten
beoordelen; dat blijft in de app zichtbaar.

## Vraag

Het IC-deel reageerde goed, maar patiënten gingen niet dood, de handelingsopties waren beperkt en het oogde niet
realistisch. Gevraagd: een eigen herevaluatie en update, een startmenu, logische tabbladen, parameters en
behandelregels op basis van de meest recente Europese richtlijnen, meer scenario's, niveaus (co-assistent,
AIOS/ANIOS, specialist, MDO) en een begin met de OK-simulator.

## Wat er is opgeleverd

- **Engine L4 en L5.** Bloeding (chirurgisch en door een stollingsstoornis, drukafhankelijk), stolling met
  stollingsonderzoek en producten, hemodilutie, tamponade, ritmestoornissen (AF, JET, AV-blok, VT, VF, asystolie,
  PEA), myocardischemie die terugwerkt op de pomp, acidose die de contractiliteit drukt, circulatiestilstand,
  reanimatie (defibrillatie, cardioversie, compressies, ROSC met stunning), overlijden, epicardiale pacing,
  resternotomie, re-exploratie, ECMO en IABP. Alle getallen staan in het register (nu 818 regels, alle placeholder).
- **Elf IC-scenario's**: V1, V3, V4, V6 en K1 herzien, nieuw V2 tamponade, V5 AF met hypotensie, V7 nabloeding met
  stollingsstoornis, V8 VF na CABG, K6 AV-blok na VSD-sluiting en K7 JET na Fallotcorrectie. Zonder behandeling
  overlijden tien van de elf; goed spel stabiliseert in alle elf; schadelijk spel verloopt in alle elf slechter.
- **Niveaus.** Co-assistent (hints, hulp sneller, SBAR als kernhandeling), AIOS/ANIOS (standaard), specialist (hulp
  trager, extra beslissingen zoals mechanische ondersteuning) en MDO als eigen module.
- **Startmenu en tabbladen.** Rolkeuze en modules op de startpagina; IC-scherm met tabbladen Overzicht, Uitslagen,
  Logboek en Patiënt; een actiebalk per domein (vocht en bloed, medicatie, beademing, onderzoek, ritme en
  reanimatie, pacing, procedures, team) en een rode reanimatiebalk tijdens een stilstand. ECG-beeld per ritme met
  pacingspikes en compressie-artefacten.
- **MDO-module** met vier fictieve casussen (TGA, Fallot met aanvallen, aortaklepstenose, mechanische ondersteuning
  na hartchirurgie): keuze, onderbouwing, daarna de overwegingen van een fictief panel per optie.
- **OK-simulator, eerste versie** volgens §10.7: weefselkussen, gebogen naald, naaldvoerder en pincet in 3D (Three.js),
  taken T0 (punten raken) en T1 (losse hechtingen), kernmaten van §10.5, ruisvloermeting van tien seconden,
  beeldsnelheid, export van poses en gebeurtenissen. Het weefsel rekt alleen als de naald wordt verschoven in plaats
  van gedraaid; boven de scheurdrempel scheurt het (visuele krachtfeedback door verbleken).

## Richtlijnen

Gebruikt en door de bouwer gecontroleerd (titel, jaar, tijdschrift, DOI): ERC 2025 Adult ALS, Special Circumstances
en Paediatric Life Support; 2024 EACTS/EACTAIC/EBCP PBM; 2024 ESC AF; ESICM ARDS 2023; EPPVDN 2016; 2025 ESC/EACTS
kleplijden en de EACTS/ELSO/STS/AATS-consensus 2020 over ECLS na hartchirurgie (MDO). Overzicht en gebruik per
parameter en per scenario: `docs/richtlijnen.md`. Uit de richtlijnen zijn alleen regels en drempels in eigen woorden
overgenomen, geen tekst.

## Eerlijk over de grenzen

- **Tijdcompressie.** In V1, V4, V5, V6, V7 en K7 zit gescripte verergering als de toestand slecht blijft (meer lek,
  een VT bij aanhoudend lage CI, een naadlijnbloeding bij een laag fibrinogeen). Die gebeurtenissen staan in de
  tijdlijn en in de debrief; ze versnellen een beloop dat in werkelijkheid langer kan duren. Het overlijden zelf volgt
  uit het model.
- **V5 overlijdt niet** zonder behandeling binnen 45 minuten (ernstige laag-outputtoestand). Een poging om het
  zuurstofgebruik van het hart mee te nemen maakte een lage druk juist beschermend en is teruggedraaid. Dit staat als
  vraag voor de experts.
- **Ischemie** is een index, geen perfusiemodel. De drempels (60 % van de uitgangsperfusiedruk, kans op een plotse
  stilstand) zijn aannames.
- **JET** heeft geen Europese richtlijn als basis; de behandelvolgorde volgt de gangbare praktijk.
- **Drains strippen** staat als verwachte handeling bij V2; het nut is omstreden en lokaal beleid moet beslissen.
- **MDO-paneloverwegingen** zijn een eerste opzet van de bouwer en nog niet door experts beoordeeld.
- **OK-simulator.** Geen haptiek, vereenvoudigde weefselfysica, de draad is decoratief en de knoop legt de simulatie
  zelf. Desktopbediening met muis is voor ontwikkeling en meekijken. WebXR is aangesloten maar niet op een headset
  getest; de beeldsnelheid is alleen headless met softwarematige WebGL gemeten (6 beelden/s, niet representatief).
  De maten tellen pas mee in een score na een benchmark met experts en novices.
- **Niet gemodelleerd**: nier, kalium en magnesium, pulsatiele golfvormen (synthetisch), troponine.

## Tests

163 unit- en scenariotests, 120 end-to-end checks, lint en typecheck zonder fouten; zie `docs/test-report.md`.

## Volgende stappen (voorstel)

1. Expertreview van de elf scenario's in de reviewmodus, met nadruk op het beloop zonder behandeling (V23–V25).
2. Headsettest van de OK-simulator via HTTPS op een Meta Quest: beeldsnelheid, ruisvloer, bediening.
3. Taak T3 (doorlopende hechting) en een benchmarkprotocol voor de kernmaten.
4. Nier en elektrolyten (kalium, magnesium) voor ritmestoornissen en diurese.
