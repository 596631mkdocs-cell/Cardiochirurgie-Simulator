# Verslag ronde 4 — Opdrachten en één voorschrijfpaneel (release R2.4)

24 november 2026. Branch `ronde-4-opdrachten`. Doel van de ronde: handelen zoals op de IC. Je schrijft voor, de
verpleegkundige maakt klaar en dient toe, en het effect begint pas bij de start. De acceptatiecriteria D1–D4 staan in
`docs/rondeplan.md` en zijn als test vastgelegd (`content/test/ronde4.test.ts` en de end-to-end-run).

## Eerst zelf gekeken (stand R2.3)

- Elke opdracht werkte meteen, ook bloed uit de bloedbank.
- Medicatie en vocht stonden in twee vensters, met alleen de middelen die het model berekent. Wat er niet stond, kon je
  ook niet proberen.
- Een overdosis buiten het model kon er veilig uitzien. V4 met dobutamine 50 µg/kg/min of V3 met noradrenaline
  3 µg/kg/min eindigde als "gestabiliseerd", met 100 % voor het beloop.

## Wat er veranderd is

**Eén voorschrijfpaneel (D1).**
- De knop "Voorschrijven" vervangt de vensters "Vocht en bloed" en "Medicatie". Het paneel is doorzoekbaar en heeft
  categorieën: vasoactief en inotroop, sedatie, pijn en verslapping, ritme en reanimatie, stolling en bloed, vocht en
  overig.
- Het formularium is in elke casus hetzelfde: 43 middelen en producten. Dat zijn alle gemodelleerde middelen (iNO
  hoort bij de beademing), vijf vocht- en bloedproducten en 17 middelen die het model niet berekent. Die laatste zijn
  gemarkeerd als "niet gemodelleerd", bijvoorbeeld levosimendan, adenosine en heparine.
- Per gemodelleerd middel zie je:
  - de toedieningsweg;
  - het gebruikelijke bereik en tot waar het model rekent ("gemodelleerd tot");
  - de concentratie, de pompstand in mL/u en bij een bolus het totaal;
  - onder "Wat het model doet" de effecten die het model berekent.
- Bij vocht en bloed zie je mL/kg en, sinds de eigen controle, het gemodelleerde bolusvolume.
- Bij een dosis tien keer boven het gebruikelijke, boven het gemodelleerde bereik of bij een groot bolusvolume vraagt
  het paneel om bevestiging ("Toch opdragen").

**Opdrachten via de verpleegkundige (D2).**
- Een opdracht start pas na de bereidingstijd uit het register. Alle tijden zijn placeholders:

  | Opdracht | Tijd |
  | --- | --- |
  | Nieuwe spuit | 3 min |
  | Pompstand wijzigen | 30 s |
  | Pomp stoppen | 15 s |
  | Bolus | 90 s |
  | Vochtzak | 45 s |
  | Wat klaarligt | 20 s |
  | Erytrocyten | 10 min |
  | Plasma | 25 min |
  | Trombocyten | 15 min |
  | Zuurstofsysteem | 1 min |
  | Niet-gemodelleerd middel | 90 s |

- Klaar aan bed liggen in elke casus dezelfde middelen: adrenaline en calciumchloride op de reanimatiekar, en een
  aangesloten zak kristalloïd. Een lijst per casus zou de diagnose verklappen.
- Het paneel toont vooraf wanneer een opdracht zou starten. De opdrachtenlijst, in het paneel en onder Overzicht, toont
  per opdracht de status en de verwachte of werkelijke start.
- Het logboek noemt opdragen en starten apart.
- Beademingsinstellingen en iNO stel je zelf direct in. Een zuurstofsysteem bij spontane ademhaling plaatst de
  verpleegkundige.

**Buiten het model (D3).**
- Een niet-gemodelleerd middel of een dosis boven het gemodelleerde bereik wordt gewoon gegeven. Vanaf de start meldt
  het scherm "gevolg onbekend", in het logboek, als melding en met een balk bovenaan ("Buiten het model sinds …").
- Ook de eindmelding en de debrief zeggen dat het beloop daarna niet betrouwbaar is.
- Het beloop telt dan niet mee ("n.v.t."). Het totaal wordt herschaald over handelingen en veiligheid.
- Een dosis boven het gemodelleerde bereik is in elke casus een schadelijke handeling (gewicht 2). Noemt de casus de
  fout zelf al, bijvoorbeeld de tienvoudige noradrenaline in V3, dan telt die één keer.

**Opdragen en starten in de debrief (D4).**
- Per opdracht staan het moment van opdragen en van starten in de debrief. Verwachte handelingen tellen op het moment
  van opdragen: wachten op de bloedbank is niet jouw vertraging.
- Per gestarte behandeling staat of je binnen 10 minuten na de start opnieuw hebt beoordeeld: onderzoek, een uitslag
  aanvragen of een uitslag interpreteren.
- Het paneel "Werkwijze" zet vier dingen apart, zonder ze te wegen:
  - herkennen: juiste interpretaties;
  - opdragen: verwachte handelingen op tijd;
  - uitvoeren: gestart, met de mediane wachttijd;
  - herbeoordelen.

## Eigen controle aan het eind

Ik heb alles nagelopen alsof ik het niet zelf gebouwd had. Ik keek naar de werking per middel, naar de schermen op
beide formaten en naar plekken waar iets buiten het model veilig zou kunnen lijken.

**Per middel: richting en start van het effect.**
- Elk gemodelleerd middel is via de opdrachtroute gegeven in vier situaties:
  - een beademde volwassene (V1);
  - een zuigeling met AV-blok en DDD-pacing (K6);
  - een nabloeding (V7);
  - een spontaan ademende patiënt (V6).
- Elke keer is vergeleken met dezelfde run zonder het middel, met hetzelfde zaad.
- Elk middel start na zijn bereidingstijd. Elk middel geeft de verwachte richting: vasopressoren verhogen MAP en SVR,
  inotropica de output, nitroglycerine verlaagt CVD en MAP, opioïden en sedativa remmen de ademhaling, en
  bloedproducten en stollingsmiddelen doen wat ze moeten doen. Dit is nu een vaste test.
- Twee uitkomsten wijken af van wat je klinisch verwacht. Ze gaan als vraag naar de experts (V51, V52) en horen bij
  ronde 6:
  - **Amiodaron** heeft in het model geen direct effect op de sinusfrequentie. In sinusritme stijgt de hartfrequentie
    licht via de baroreflex (+1/min), terwijl intraveneus amiodaron klinisch eerder vertraagt.
  - **Adrenaline als bolus bij de zuigeling**: in de eerste minuut heft de baroreflex de directe versnelling op. De
    hartfrequentie daalt dan 4/min terwijl de MAP 12 mmHg stijgt. Bij de volwassene stijgt de frequentie wel.

**Gevonden en meteen opgelost.**
- *DDD bij compleet AV-blok gaf altijd de ingestelde frequentie.* Een cursist leerde zo dat DDD de frequentie vastzet,
  terwijl de pacemaker de boezems volgt.
  - DDD volgt nu een snellere sinus tot een bovengrens per leeftijd. Een middel dat de sinus versnelt of vertraagt,
    werkt daardoor weer op de kamerfrequentie, en ook de baroreflex. In K6 met DDD 100: dobutamine +9/min, metoprolol
    −15/min.
  - VVI wordt geremd door een sneller eigen escaperitme.
  - Monitor en ritmestrook tekenen bij het volgen een eigen P-top en daarna de kamerspike, zonder boezemspike.
  - Losse P-toppen bij een AV-blok volgen de sinusfrequentie uit het model, in plaats van een vaste tekenwaarde.
  - Het pacingvenster legt per modus uit wat die doet, met de bovengrens.
- *Het alarm "Ritmestoornis" bleef aan als de pacemaker het ritme had overgenomen.* Dat gaf de indruk dat er nog iets
  mis was na de juiste handeling. Een monitor met pacemakerdetectie geeft dan geen ritmealarm. Nu zwijgt het alarm
  zolang de pacemaker het ritme bepaalt.
- *Een grote bolus vocht of bloed leek onschuldig.* Een bolus van 60 mL/kg in 5 minuten gaf in V1 en K6 alleen een
  CVD van 28 à 29 mmHg en verdunning. In casussen zonder eigen regel telde dat ook niet als schadelijk. D3 geldt nu ook
  voor vocht en bloed: boven 40 mL/kg per bolus (placeholder) is het gevolg onbekend en telt de bolus als schadelijk.
- *Op 1366×768 verdween de kop van de monitortegels.* Met de balk "Buiten het model" erboven vielen het label en de
  alarmgrens weg, en schoof de MAP over de PPV. De waarden schalen nu mee met de hoogte van de tegel. De MAP staat met
  de PPV op een vaste regel, zodat de indeling niet meer verspringt bij een systolische druk van 100. Een
  end-to-end-controle bewaakt dit.
- *Een opdracht tijdens de pauze* stond pas in de lijst als de klok weer liep. Nu staat ze er direct, met de verwachte
  start.
- *Twee voorbeeldruns waren niet volledig.* V3-goed vroeg geen bloedgas aan en V4-goed besprak geen mechanische
  ondersteuning. Dat bestond al, maar viel nu op omdat de runs door de bereidingstijden langer duren. Beide zijn
  aangevuld en halen weer 100.

**Overig.**
- Engineversie 0.4.0 (pacing, alarm, nieuwe uitvoer van boezemfrequentie en boezempacing) en scenarioversie 0.5.0.
- Nieuwe registerparameters, alle als placeholder: `order.*` (12 tijden), `rhythm.ddd_upper_rate` en
  `fluid.model_max_ml_per_kg`.
- De inhoud staat reproduceerbaar in `scripts/dev/ronde4_content.py`.
- De proeven van de eigen controle staan in `scripts/dev/`:
  - `probe_r4_drugs.ts`: richting en start per middel;
  - `probe_fluid_extreme.ts`: grote bolussen;
  - `k6_sinus.ts`: sinus en pacing in K6;
  - `shot_ddd.mjs`: de curve bij DDD die volgt;
  - `why_late.ts`: welke verwachte handeling in een run niet op tijd is.

## Tests

| Onderdeel | Resultaat |
| --- | --- |
| Vitest | 293 van 293, 13 bestanden (was 266). Nieuw: `content/test/ronde4.test.ts` met 26 tests (D1–D4 en de eigen controle) en een strooktest voor DDD die volgt |
| ESLint en TypeScript strict | 0 meldingen |
| End-to-end op de build | 193 van 193 (was 185). Alle 22 voorbeeldruns via het nieuwe paneel. Nieuw: één paneel, zoeken en categorieën, waarschuwing en bevestiging boven het bereik, opdracht in pauze, start na de bereidingstijd, balk "buiten het model", monitortegels passen, debrief met opdragen en starten |
| Schermafbeeldingen | 30 schermen op 1366×768 en 1920×1080, zonder consolefouten, overloop of afgesneden monitortegels; 60 beelden/s op het IC-scherm |

## Eerlijk over de grenzen

- **Eén verpleegkundige zonder wachtrij.** Opdrachten worden naast elkaar klaargemaakt. Drukte, een tweede paar
  handen en een opdracht intrekken horen bij ronde 5 (team). Een lopend infuus stoppen kan wel.
- **Tijden en bereiken zijn placeholders.** Dat geldt voor de bereidingstijden, wat klaarligt, de doseerbereiken, het
  gemodelleerde bolusvolume, de DDD-bovengrens en het herbeoordelingsvenster van 10 minuten (V48–V50, V53, V54).
- **Herbeoordelen is ruim opgevat.** Elk onderzoek, elke aanvraag en elke interpretatie binnen het venster telt, ook
  als die niet over het gegeven middel gaat. De werkwijze wordt getoond maar niet gewogen (V55).
- **Pacing blijft vereenvoudigd.** Er is geen gedrag bij de bovengrens (Wenckebach of 2:1). AAI bij een AV-blok tekent
  geen boezemspikes. Drempels en verlies van capture zijn niet gemodelleerd.
- **Twee effecten wijken af.** Amiodaron op de sinusfrequentie en de adrenalinebolus bij de zuigeling: zie hierboven
  (V51, V52). Het model is niet klinisch gevalideerd. De proef toetst alleen de richting van een effect, niet de
  grootte of het tijdsverloop.
