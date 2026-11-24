# Verslag ronde 3 — Zelf interpreteren (release R2.3)

24 november 2026. Branch `ronde-3-zelf-interpreteren`. Doel van de ronde: uitslagen tonen gegevens en de cursist
interpreteert ze zelf. Aanleiding: na ronde 2 verklapten de uitslagen nog de casus ("beeld van tamponade", "past bij
JET"). De acceptatiecriteria C1–C4 staan in `docs/rondeplan.md` en zijn als test vastgelegd
(`content/test/ronde3.test.ts`, `apps/web/src/icu/results.test.ts` en de end-to-end-run).

## Wat er veranderd is

**Uitslagen zijn gegevens (C1).**
- Het ECG is een ritmestrook van afleiding II: 10 seconden op ruitjespapier (25 mm/s, 10 mm/mV) met een ijkpuls.
  De strook wordt getekend met dezelfde golfvormgenerator als de monitor, uit wat bij afname is opgeslagen: ritme,
  frequentie, pacing, borstcompressies en ischemie (ST-depressie). De automatische meting geeft alleen de frequentie.
- De thoraxfoto is een schematische voor-achterwaartse opname met een R-markering. Op de foto staat wat er in de
  patiënt zit (tube, lijnen, drains, pacedraden, cerclages of een open borstkas, ECMO-canules, IABP) en wat de longen
  doen (verdichting met wat pleuravocht, stuwing, een verbrede hartschaduw). Er staat geen bijschrift dat een bevinding
  benoemt.
- De echo geeft metingen met referentiewaarden: LV-diameter, ejectiefractie, TAPSE, diameter en ademvariatie van de
  vena cava inferior, en pericardvocht in mm. Daarnaast staat alleen wat je ziet en niet meet: een afgeplat septum of
  een diastolische collaps van het rechter atrium en de rechter ventrikel.
- De ventrikels zien nu de pericarddruk van buiten. Bij tamponade worden ze kleiner terwijl de vena cava wijder wordt;
  voorheen leek de linker ventrikel bij tamponade juist goed gevuld.
- De cardiac-outputmeting geeft ook de geïndexeerde vaatweerstand (SVRI) met referentie. Bloedgas en stolling waren
  al ruwe waarden.
- Lichamelijk onderzoek staat niet meer tussen de uitslagen; dat hoort bij het bed.

**Je eigen lezing vastleggen (C2).**
- Elke uitslag heeft de knop "Interpretatie vastleggen". In het venster staat de uitslag groot (de ritmestrook over
  de volle breedte, ongeveer op papierformaat) met een vaste keuzelijst per uitslagtype: per groep één keuze (ritme,
  LV-functie, vulling, output, vaatweerstand, ScvO2), daarnaast bevindingen die naast elkaar kunnen, en een vrije
  toelichting. De lijst is in elke casus dezelfde en verklapt dus niets.
- De klok staat stil zolang het venster open is. De lezing staat direct bij de uitslag ("Jouw interpretatie") en in het
  logboek, en gaat mee in het runlog: een replay is identiek. Een interpretatie van een uitslag die er nog niet is,
  wordt gemeld en niet beoordeeld.

**De debrief beoordeelt tegen het afnamemoment (C3).**
- Elke uitslag krijgt bij afname een sleutel uit de uitslag zelf, dus uit wat de cursist ziet: wat juist is, wat
  verdedigbaar is (compensatie, het ritme onder de pacing, een grensbevinding) en welke data het bepalen. Het paneel
  "Jouw interpretaties" zet je lezing naast de toestand op het moment van afname, met juist, deels juist of onjuist,
  wat je miste en wat niet bij de uitslag past. Wie het ECG van vóór de cardioversie pas leest als de patiënt al in
  sinusritme is, wordt beoordeeld op het boezemfibrilleren van toen.
- Randwaarden tellen eerlijk. Een labwaarde binnen de meetfout van een referentiegrens, of een afgeleide meting binnen
  5 % van de grens, laat beide lezingen toe. Bij een gemengd beeld telt elke passende lezing. Een acidemie zonder
  duidelijk afwijkende pCO2 of BE mag metabool of respiratoir heten; een normale pH met duidelijk afwijkende pCO2 en BE
  is gecompenseerd, niet "normaal". Een lange APTT alleen past bij heparine of een factortekort.
- Herkenning is een verwachte handeling waar die de casus bepaalt: het ritme in V5, K6 en K7, het pericardvocht in V2.
  Ze telt alleen als de lezing juist is voor die uitslag. Een strook onder pacing laat het onderliggende AV-blok niet
  zien; K6-goed maakt het ECG daarom vóór het pacen.
- Uitslagen die binnenkwamen maar niet geïnterpreteerd zijn, noemt de debrief, zonder aftrek.

**Strook, beeld en metingen volgen de toestand (C4).** Getest voor ritme, frequentie, pacing en ST-segment op de strook;
tube, lijnen en longbeeld op de foto; en kleinere ventrikels, meer vocht en de collaps bij tamponade in de echo.

**Monitor zonder ritmenamen.** Onder Instellingen staat "Monitor benoemt ritmes" (standaard aan, zoals een echte
monitor). Zet je het uit, dan heten de alarmen voor VF/VT en asystolie "Ritmealarm" en lees je het ritme zelf van de
curve.

**Gevonden en meteen opgelost.**
- Ventriculaire pacingspikes werden op de monitor nooit getekend: ze vielen vóór het begin van de slag. Nu opent bij
  AV-sequentieel pacen de atriumspike de slag, met daarna de P-top, de ventrikelspike en het brede complex. Onder
  atriale pacing staan er geen losse P-toppen meer.
- Meldingen "Uitslag beschikbaar" noemen de uitslag in woorden in plaats van een interne code.
- Bij VF of asystolie meldt de ECG-meting geen frequentie meer (was "0/min"), en zonder output geeft de outputmeting
  geen vaatweerstand; geen enkele lezing daarvan telt dan als fout.
- Teksten die een 12-afleidingen-ECG beloofden, noemen nu de ritmestrook.

**Overig.** Engineversie 0.3.0 (uitslagen dragen nu gegevens en een sleutel) en scenarioversie 0.4.0. Nieuwe
registerparameters: `echo.*`, `lab.ref_svri_*` en de grenszones `interp.borderline_sd` en `interp.borderline_rel`, alle
als placeholder. De inhoud staat reproduceerbaar in `scripts/dev/ronde3_content.py`; de juiste lezingen in de
voorbeeldruns berekent de engine (`scripts/dev/ronde3_keys.ts`), niet de bouwer.

## Tests

| Onderdeel | Resultaat |
| --- | --- |
| Vitest | 266 van 266, 12 bestanden (was 237); nieuw `content/test/ronde3.test.ts` (23 tests) en `apps/web/src/icu/results.test.ts` (6) |
| ESLint en TypeScript strict | 0 meldingen |
| End-to-end op de build | 185 van 185 (was 170); nieuw: interpretaties via het venster in elke goede run, beoordeling in de debrief, ritmestrook en thoraxfoto in beeld, klok stil tijdens interpreteren, monitor zonder ritmenamen |
| Schermafbeeldingen | 26 schermen op 1366×768 en 1920×1080, zonder consolefouten en zonder overloop; 60 beelden/s op het IC-scherm |

## Eerlijk over de grenzen

- De sleutel per uitslag en toestand is van de bouwer, met drempels uit het register. Wat juist en wat verdedigbaar is,
  is precies wat experts vooraf moeten vastleggen (V41–V43).
- De beelden zijn schematisch: geen QRS-morfologie, geen 12 afleidingen, geen kleppen of regionale wandbeweging, en de
  thoraxfoto kent geen pneumothorax (de keuze bestaat wel). Of dit genoeg is om te oefenen, of dat er echte
  geanonimiseerde beelden nodig zijn, is een vraag aan de experts (V45).
- Voor schermlezers zijn de strook en de foto niet te beoordelen: een beschrijving zou het antwoord geven (V46).
- V6 heeft geen herkenningsstap: een thoraxfoto duurt 15 minuten en komt in een goed beloop pas na het einde van de run.
- Interpreteren kost geen speltijd, en een vergeten interpretatie wordt genoemd maar niet afgetrokken (V44).
