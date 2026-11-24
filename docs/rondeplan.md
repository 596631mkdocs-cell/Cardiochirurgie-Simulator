# Rondeplan

Werkwijze (zie ook `CLAUDE.md`): elke ronde heeft één doel. De acceptatiecriteria staan vóór het bouwen vast en worden
eerst als test geschreven. Een ronde is klaar als `pnpm test`, `pnpm lint`, `pnpm build` en `node e2e/run.mjs` slagen.
Elke ronde krijgt een eigen branch (`ronde-N-korte-naam`) die na groen in `main` gaat, met een verslag in
`docs/verslag-ronde-N.md` en nieuwe aannames en open vragen in `docs/assumptions.md` en `docs/open-questions.md`.

Afspraak over doelen (punt 1 van de werkafspraken): per ronde staat onder "Vooraf door experts vast te leggen" wat
clinici idealiter vóór het bouwen bepalen. Zolang dat er niet is, vult de bouwer een verdedigbare placeholder in en
markeert die als zodanig. Geen nieuwe casuïstiek: de elf scenario's worden dieper en inhoudelijk beter.

Volgorde, in lijn met de externe review: eerst een betrouwbare IC (rondes 1–6), dan één OK-techniek die echt klopt
(rondes 7–8), dan vrij oefenen en experimenteren (ronde 8 en verder).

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
als schadelijk benoemd (rondes 4 en 5); ademprikkel bij hypoxemie te zwak (ronde 6).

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

## Ronde 5 — Team, overleg en MDO als beslismoment

Doel: overleg en teamwerk die meebewegen met wat de cursist zegt en doet.

- Overleg met wie je kiest (ook IC-verpleegkundige, perfusionist, anesthesioloog, kindercardioloog); het antwoord volgt
  de inhoud van de SBAR (welke waarden, welke vraag), niet alleen de volledigheid.
- Een collega die komt, kan iets doen (bijvoorbeeld de chirurg die de re-exploratie uitvoert); het reanimatieteam met
  rollen.
- Het MDO-niveau verdwijnt; daarvoor in de plaats complexe casussen als moeilijkheidsgraad, en MDO-momenten binnen de
  casussen als beslismoment.
- Uit ronde 4: meer dan één paar handen (een wachtrij bij de verpleegkundige, een tweede verpleegkundige) en een
  opdracht intrekken.

Vooraf door experts vast te leggen: wat een collega in welke situatie zou zeggen en doen; welke beslismomenten in een
MDO thuishoren.

## Ronde 6 — Fysiologie en register per patiënt

Doel: het patiëntgedrag dichter bij de hedendaagse literatuur, met variatie tussen patiënten.

- Patiëntvariatie per casus (variatielijst invullen), zodat dezelfde casus niet steeds hetzelfde verloopt.
- Eerst tamponade en nabloeding kalibreren: clinici leggen onafhankelijk het verwachte beloop vast (richting, grootte,
  vertraging na een interventie); vergelijken, kalibreren op een deel, toetsen op de rest.
- Per parameter zichtbaar: gemeten, geschat of onbekend.
- Uit ronde 4: amiodaron op de sinusfrequentie (V51), de baroreflex tegenover het directe effect van een
  adrenalinebolus bij zuigelingen (V52), en gedrag van DDD bij de bovengrens (V53).

## Ronde 7 — OK-basis: naald en weefsel

Doel: één steek die fysisch klopt.

- Scherpe punt, indrukking vóór penetratie, het volgen van de naaldboog, terugtrekken, zijwaarts trekken en
  draadspanning, met visuele weerstand.
- Vergelijking met dezelfde naald op een fysiek oefenkussen; de vier acceptatieproeven uit de review fysisch correct
  (niet alleen in de taaklogica, zoals na ronde 1).

Vooraf door experts vast te leggen: naaldmaat, weefseleigenschappen en de foutpatronen die een beginner maakt.

## Ronde 8 — Eén techniek en vrij oefenen

Doel: een standaardprocedure oefenen en ermee experimenteren.

- Eerste techniek: steken in de mitralisannulus (zoals voorgesteld in de review).
- Vrij oefenen: een eigen run opnieuw starten vanaf een gekozen moment met één gewijzigde handeling ("wat als"), voor
  IC en OK. Dit is ook de opstap naar het predictiemodel uit de projectbeschrijving (eerst kalibratie, ronde 6).

## Buiten de rondes

- Fysiologie-lab: blijft als optioneel uitlegonderdeel, zonder verdere investering.
- Expertreview: later, als de IC betrouwbaar is (na ronde 4 of 5 zinvol).
