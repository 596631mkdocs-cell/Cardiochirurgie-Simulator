# Verslag ronde 2 — De patiënt aan bed (release R2.2)

24 november 2026. Branch `ronde-2-patient-aan-bed`. Doel van de ronde: de cursist begint bij de patiënt en ontdekt
zelf wat er speelt. Aanleiding: jouw feedback over tunnelvisie door de schermvullende monitor, casussen die zichzelf
verklappen, een lichamelijk onderzoek dat één knop met een vaste tekst was, en knoppen die een behandeling voorstellen.
De acceptatiecriteria B1–B4 staan in `docs/rondeplan.md` en zijn eerst als test geschreven
(`content/test/ronde2.test.ts` en de end-to-end-run).

## Wat er veranderd is

**De casus verklapt zichzelf niet (B1).**
- Het IC-menu toont de patiënt, niet het probleem: bed, leeftijd, ingreep, dienst en voorgeschiedenis. De titel, de
  leerdoelen en de richtlijnbasis zijn tijdens het spelen weg; ze staan in de debrief. De voorbeeldruns staan
  ingeklapt onder "Voor opleiders".
- Elk scenario heeft een lijst blinde termen (bijvoorbeeld "tamponade", "VF", "AV-blok"). Tests controleren dat die
  tijdens het spelen nergens verschijnen: menu, overdracht, meldingen, hints, logboek en het scherm zelf.
- Meldingen van monitor en verpleegkundige beschrijven wat er te zien is ("de hartfrequentie loopt plots op naar rond
  de 175/min") in plaats van het ECG te duiden. Hints voor co-assistenten sturen de aandacht zonder de diagnose te
  noemen.
- Wat het apparaat na een schok meldt, is alleen dat de schok is gegeven; het ritme lees je zelf af. Een
  ritmewisseling, PEA, de circulatiestilstand en een conversie verschijnen tijdens het spelen niet als tekst; na de run
  staat het volledige verhaal in het logboek en de debrief.
- De reanimatiebalk verschijnt pas als de cursist op de stilstand reageert (reanimatiesein, compressies, schok of
  ritmecontrole), en de knop "Ritme en reanimatie" kleurt niet meer rood.

**Lichamelijk onderzoek per onderdeel (B2).**
- Negen onderdelen: algemene indruk, huid en perifere circulatie, centrale pols, perifere pols, halsvenen en lever,
  auscultatie van het hart, ademhaling en auscultatie van de longen, drains en wond, pupillen. Kijken en voelen kost
  10 s, auscultatie 30 s (register).
- De bevindingen volgen de modeltoestand: geen pols en geen harttonen zonder output; een onregelmatige pols die lager
  telt dan de monitor bij snel boezemfibrilleren; platte halsvenen bij een lage CVD en gestuwde bij een hoge; gedempte
  harttonen bij veel pericardvocht; koude, klamme huid met een tragere capillaire refill bij een lage perfusie; wijde,
  lichtstijve pupillen na een paar minuten stilstand. Bij kinderen de lever in plaats van de halsvenen.
- Onderzoek is een handeling: het staat in het logboek en telt in de score. Acht scenario's hebben nu een verwachte
  handeling "de patiënt onderzoeken"; bij V1 en V6 telt het onderzoek mee bij "oorzaak zoeken".

**De patiënt aan bed (B3).**
- Elke dienst begint met de overdracht van de verpleegkundige; de klok loopt pas als je naar bed gaat.
- Het IC-scherm heeft drie kolommen: links de patiënt aan bed (een schematische tekening die de toestand volgt: kleur,
  ademhaling, onrust, zweet, tube of zuurstof, pompen, pacedraden, drainpot, urinezak, ECMO en ballonpomp), met de
  onderzoeksknoppen en de bevindingen; in het midden de monitor als paneel; rechts de bekende tabbladen. "Monitor
  vergroten" geeft de oude, grote monitor; "Terug naar bed" zet het terug.

**Dezelfde keuzes in elke casus (B4).**
- Elke casus biedt dezelfde middelen (10 continu, 12 bolus), vocht en bloed (5), onderzoeken (7), zuurstofsystemen,
  procedures (10) en besluiten. Wat er per casus anders was, verklapte iets.
- De scenario-specifieke knop ("Heroperatie overwegen", "Reïntubatie overwegen") is weg. Besluiten voorleggen aan het
  team staat onder "Procedures en besluiten", in elke casus hetzelfde (reïntubatie alleen zonder tube). De actiebalk is
  in elke casus gelijk.
- Een test probeert in elk scenario elke beschikbare handeling uit (hoge dosis, elk vocht, elke procedure, elk
  onderzoek, elk besluit): geen fouten en geen ongeldige waarden.

**Overig.**
- De markeringen in de debrief staan op het tijdstip waarop een gebeurtenis echt plaatsvond (conditionele
  verergeringen die niet optraden, verschijnen niet meer).
- Scenarioversie 0.3.0. De aanpassingen staan reproduceerbaar in `scripts/dev/ronde2_content.py`; `scripts/dev/blindcheck.ts`
  toont welke logregels een blinde term noemen.

## Tests

| Onderdeel | Resultaat |
| --- | --- |
| Vitest | 237 van 237, 10 bestanden (was 200); nieuw `content/test/ronde2.test.ts` met 37 tests |
| ESLint en TypeScript strict | 0 meldingen |
| End-to-end op de build | 170 van 170 (was 142); nieuw: overdracht en klok, patiënt en monitor als paneel, monitor vergroten, IC-menu zonder diagnose, per run geen diagnose in beeld (logboek inbegrepen), geen reanimatiebalk vóór herkenning, gelijke actiebalk, onderzoek via de echte knoppen |
| Schermafbeeldingen | 23 schermen op 1366×768 en 1920×1080 opnieuw gemaakt, zonder consolefouten en zonder overloop |
| Beeldsnelheid IC-scherm (headless, 8×) | 60 beelden/s op beide formaten |

## Eerlijk over de grenzen

- Uitslagen geven nog de interpretatie: het ECG noemt het ritme, de echo zegt "beeld van tamponade". Dat is ronde 3. De
  test op blinde termen slaat uitslagen daarom bewust over, net als de antwoorden van collega's na een telefoontje (hulp
  die je vroeg) en de ritmelabels van de monitor (een echte monitor classificeert ook).
- Kijken naar de patiënt is vrij: de tekening is altijd zichtbaar. Alleen het gerichte onderzoek wordt vastgelegd.
- De onderzoeksbevindingen zijn regels op de modeltoestand met drempels van de bouwer (A63–A68). Souffles en
  pericardwrijven worden niet gemodelleerd; dat staat bij elke auscultatie van het hart.
- In V6 blijft de ademfrequentie bij een lage saturatie aan de lage kant (rond 17/min); de ademprikkel in het model
  is te zwak. Dat hoort bij ronde 6.
- Dat alle procedures overal kunnen, betekent ook dat een onnodige re-exploratie of ECMO nog niet als schadelijk wordt
  benoemd. Dat komt met de opdrachten (ronde 4) en het team (ronde 5).
