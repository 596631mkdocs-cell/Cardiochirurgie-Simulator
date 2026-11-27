# Dienstsimulator kinder-cardiothoracale chirurgie – release R2.9 (ronde 9: naald en naaldvoerder)

**Trainingssimulatie, niet voor klinisch gebruik.** Dit is een trainingsprototype, geen klinisch hulpmiddel. Alle
klinische waarden zijn placeholders die nog door experts beoordeeld moeten worden; de app laat bij elke waarde zien
waar die vandaan komt.

## Nieuw in R2.9 (ronde 9)

De eerste ronde van de OK-diepteserie: naald en naaldvoerder (`docs/verslag-ronde-9.md`).

- **Een naald per techniek:** elke taak heeft een eigen keuzelijst met generieke namen (geen merken of naaldcodes),
  bijvoorbeeld polypropyleen 5-0 op een halve cirkel van 13 mm voor het kussen en gevlochten polyester 2-0 voor de
  annulus. Draaddikte en breeksterkte uit de USP-tabel, de naalddikte uit de verhouding naald:draad.
- **De naald telt mee:** een dikkere naald prikt zwaarder, een omgekeerd snijdende punt maakt een groter gat en scheurt
  eerder uit, dunne draad snijdt eerder door en breekt als je hard of schuin trekt.
- **Laden:** plek (van draad naar punt) en hoek in het paneel "Naald en naaldvoerder"; standaard midden en loodrecht.
  De pols draait om de as van de naaldvoerder; schuin geladen loopt de hap uit zijn baan tenzij de arm meebeweegt.
- **Echte kaken:** de naaldvoerder kan niet door het weefsel. Komen de kaken op het weefsel, laat dan los (G), kies met
  Z en X waar je pakt en pak opnieuw (G). Een losgelaten naald blijft staan; een uit zijn boog geduwde naald schiet
  terug naar zijn spoor.
- **Ware maat:** naald, naaldvoerder en draad (nu een buis van zijn eigen dikte) op hun echte maat.
- **Debrief:** naald en draad, laden, overpakken, beweging van de onderarm, gatgrootte, kaken in het weefsel en
  gebroken draad. Het stilstaande pincet komt terug als het in ronde 10 werkt.

## Nieuw in R2.8b (ronde 8b)

Vrij oefenen in de OK (`docs/verslag-ronde-8b.md`):

- **Opnieuw vanaf een steek:** in het resultaat kies je een steek en begin je opnieuw vlak voor die steek, met
  dezelfde gaten, draden, landmarks en tijd; de rest vervalt. Werkt op het kussen (T1) en bij de annulus (MA).
- **Vergelijken:** na het overdoen staat de vorige poging naast de nieuwe, per steek en in de kernmaten.
- **Wat als bij één steek (MA):** de simulator speelt je eigen beweging van een steek opnieuw, 1 mm verschoven of 10°
  gekanteld, met alles ervoor gelijk, en laat zien of de steek nog telt en hoe dicht hij bij de circumflexa, de sinus
  coronarius, het geleidingsweefsel of de aortaklep komt. Een modelberekening met placeholderwaarden, geen
  voorspelling.
- **Naspelen:** elke poging is uit de vastgelegde invoer exact na te spelen, ook uit de export.

## Nieuw in R2.8 (ronde 8)

De eerste standaardtechniek in de OK: een rij steken in de mitralisannulus voor een ringannuloplastiek
(`docs/verslag-ronde-8.md`), naar de procedurekaart mitralisannulus:

- **Speelveld:** de mitralisklep vanuit het geopende linker atrium, met beide bladen, commissuren en trigona. Onder het
  oppervlak liggen de circumflexa, de sinus coronarius, het geleidingsweefsel en de aortaklep, op verzoek zichtbaar.
- **Landmarks:** eerst wijst de cursist de zes landmarks aan; daarna toont de simulator waar ze echt liggen.
- **Steken:** de naald van ronde 7 draait mee met de annulus en kantelt naar de ventrikel of naar buiten. Een hap telt
  als de insteek in de band vanaf de bladaanhechting ligt (1 mm bij de trigona en anterieur, 2 mm posterieur).
- **Gevolgen:** door een risicostructuur heen geeft het gevolg (ischemie en ritmestoornis, AV-blok, bloeding,
  aortaklepinsufficiëntie), ook als de hap wordt teruggetrokken; er net langs staat als krap.
- **Volgorde en debrief:** rechter trigonum, linker trigonum, dan posterieur tegen de klok in; de draden gaan in
  volgorde het veld uit. De debrief geeft per steek plek, afstanden, diepte, richting en de afstand tot elke
  risicostructuur.

Het is een volwassen oefenannulus: alle maten zijn placeholders uit de kaart en literatuur bij volwassenen
(`packages/parameters/data/mv.json`, bronnen in `docs/richtlijnen.md`); kindermaten volgen na de expertbeoordeling.

## Nieuw in R2.7 (ronde 7)

De OK-basis: één steek op een oefenkussen waarin naald en weefsel zich fysisch gedragen (`docs/verslag-ronde-7.md`):

- **Scherpe punt:** de punt deukt het kussen eerst in en prikt pas bij de prikkracht voor die hoek; schuiner vraagt
  meer kracht, te vlak glijdt de punt weg. Na het prikken valt de kracht terug. Aan de overkant tilt de punt het
  oppervlak eerst op.
- **De boog volgen:** draaien om het naaldcentrum belast het weefsel niet; schuiven of zijwaarts trekken wel, en boven
  de scheurgrens scheurt het gat. Terugtrekken door het insteekgat kost geen nieuwe kracht.
- **Draad:** de naald gaat langs de boog eruit en de draad loopt door het steekkanaal. Schuin of snel doortrekken
  belast de wondrand en kan hem doorsnijden.
- **Zichtbare weerstand:** indeuken, opbollen, meeslepen en verbleken, gaten en spleten die blijven, de krachten in N
  in het paneel (modelwaarden), en een loep.
- **De vier reviewproeven** kloppen nu fysisch: de proef van 0,18 mm prikt niet eens.
- **Vergelijken met een oefenkussen:** een meetprotocol voor de expertreview (`docs/kalibratie/R7-oefenkussen.md`),
  met de voorspelling van het model uit dezelfde code.

Alle krachten zijn placeholders uit het register (`packages/parameters/data/or.json`), met de gebruikte literatuur in
`docs/richtlijnen.md`.

## Nieuw in R2.6 (ronde 6)

Dezelfde casus is niet steeds dezelfde patiënt (`docs/verslag-ronde-6.md`):

- **Een andere patiënt per start:** elke casus heeft een variatielijst: het startbeeld, de baroreflex en wat voor het
  probleem telt (de gevoeligheid voor een middel, de vullingsreserve, het pericard, de stolling, de longen, het
  ritme). Waar de tijdlijn het beloop stuurt, verschilt ook de ernst: hoe snel het bloedt, hoe sterk de vaten
  verwijden. Een patiëntnummer bepaalt de trekking; hetzelfde nummer is dezelfde patiënt, ook in een replay.
- **Kiezen en herhalen:** in de lijst "elke start een nieuwe patiënt" of de standaardpatiënt (zoals beschreven); per
  casus "zelfde patiënt opnieuw".
- **Herkomst per parameter:** gemeten, geschat of onbekend, in het herkomstvenster, de review en het tabblad Patiënt.
  Tijdens het spelen blijft verborgen wat onbekend is.
- **Debrief:** welke patiënt je had, eigenschap voor eigenschap tegen typisch, en de ernst van het beloop.
- **Vragenlijst verwacht beloop** voor tamponade en nabloeding, met de modelvoorspelling vooraf vastgelegd
  (`docs/kalibratie/`). De kalibratie zelf volgt in ronde 6b.

## Nieuw in R2.5b (ronde 5b)

Het MDO is een beslismoment in de casus, met gevolgen (`docs/verslag-ronde-5b.md`):

- **Geen MDO-niveau meer:** drie niveaus. De moeilijkheid komt van de casus: basis of complex, te filteren in de lijst.
  Complex is een casus met een gepland MDO-moment (V4, V7, K6).
- **Het MDO in de casus:** het team komt op een vast moment aan bed bij elkaar, of jij roept het bijeen. De klok staat
  stil terwijl je kiest en onderbouwt; de opties zijn in elke casus dezelfde.
- **Het team beslist mee** op de toestand van dat moment. Een verdedigbaar voorstel wordt uitgevoerd (re-exploratie,
  IABP, VA-ECMO, reïntubatie); anders zegt het team waarom en kiest het zelf als ingrijpen nodig is. De vaste
  besluitteksten die soms de diagnose verklapten, zijn weg.
- **Debrief:** per MDO de toestand toen, je voorstel en onderbouwing, het besluit en de afwegingen per optie.
- **MDO-module:** de voorbesprekingen M1–M3; M4 is opgegaan in een IC-casus.

## Nieuw in R2.5 (ronde 5)

Overleg en teamwerk bewegen mee met wat je zegt en doet (`docs/verslag-ronde-5.md`):

- **De collega weet alleen wat jij vertelt.** De waarden uit je SBAR sturen het antwoord, niet de monitor. Het
  belvenster laat zien wat je collega hoort. Ontbreekt een kernwaarde of een vraag, dan volgt een wedervraag. Een
  verkeerd genoemde waarde stuurt het advies mee en staat in de debrief naast de monitorwaarde.
- **Voorstellen:** "Akkoord met …?" of "Mag ik …?" krijgt akkoord, bezwaar of een neutraal antwoord, volgens de
  regels van de casus en wat je al gedaan hebt.
- **Overal dezelfde zes gesprekspartners:** supervisor-intensivist, chirurg, cardioloog, anesthesioloog, perfusionist
  en fysiotherapeut, bij kinderen de kinderspecialist.
- **Wie komt, doet iets:** de OK wacht op de chirurg en ECMO op de perfusionist, de cardioloog aan bed maakt de echo
  sneller, en het reanimatieteam neemt de medicatie en de tijdbewaking over terwijl jij leidt.
- **Handen:** één verpleegkundige werkt de opdrachten na elkaar af. Je kunt een tweede verpleegkundige vragen en een
  opdracht intrekken zolang die niet gestart is.
- **Debrief:** een paneel "Overleg: wat je collega hoorde".

## Nieuw in R2.4 (ronde 4)

Je schrijft voor, de verpleegkundige maakt klaar en dient toe (`docs/verslag-ronde-4.md`):

- **Eén voorschrijfpaneel:** "Voorschrijven" vervangt de vensters voor vocht en medicatie. Het paneel is doorzoekbaar,
  heeft categorieën en is in elke casus hetzelfde. Het bevat ook middelen die het model niet berekent, gemarkeerd als
  "niet gemodelleerd". Per middel zie je het gebruikelijke bereik, tot waar het model rekent en wat het model ermee
  doet.
- **Opdrachten met bereidingstijd:** een nieuwe spuit, een bolus of bloed uit de bloedbank start pas na de tijd uit
  het register; wat klaarligt, gaat sneller. De opdrachtenlijst toont de verwachte en de werkelijke start.
  Beademingsinstellingen en iNO stel je zelf direct in.
- **Buiten het model:** een niet-gemodelleerd middel, een dosis boven het gemodelleerde bereik of een te grote bolus
  wordt gegeven met een zichtbaar "gevolg onbekend". Het beloop telt daarna niet mee, en boven het bereik is in elke
  casus schadelijk.
- **Debrief:** per opdracht het moment van opdragen en van starten, of je daarna opnieuw hebt beoordeeld, en een
  paneel "Werkwijze" (herkennen, opdragen, uitvoeren, herbeoordelen).
- **Uit de eigen controle:** DDD-pacing volgt nu de boezems, het ritmealarm zwijgt onder goede pacing, en de
  monitortegels blijven leesbaar op 1366×768.

## Nieuw in R2.3 (ronde 3)

Uitslagen tonen gegevens en je interpreteert ze zelf (`docs/verslag-ronde-3.md`):

- **Uitslagen als gegevens:** het ECG is een ritmestrook op ruitjespapier, de thoraxfoto een schematisch beeld van wat
  er in de patiënt zit en wat de longen doen, de echo een set metingen met referentiewaarden; geen conclusie in de
  tekst.
- **Je eigen lezing:** bij elke uitslag leg je een interpretatie vast (vaste keuzelijst per uitslagtype plus
  toelichting); de klok staat stil zolang je leest. De lezing komt bij de uitslag, in het logboek en in de replay.
- **Beoordeling tegen het afnamemoment:** de debrief zet je lezing naast de toestand op het moment van afname (juist,
  deels juist, onjuist), met wat je miste; randwaarden en gemengde beelden laten elke passende lezing toe. Herkenning
  van het ritme (V5, K6, K7) en van pericardvocht (V2) telt als verwachte handeling.
- **Monitor zonder ritmenamen:** zet "Monitor benoemt ritmes" uit en de monitor geeft alleen "Ritmealarm".

## Nieuw in R2.2 (ronde 2)

De cursist begint bij de patiënt en ontdekt zelf wat er speelt (`docs/verslag-ronde-2.md`):

- **Overdracht en aan bed:** elke dienst begint met de overdracht; daarna staat de patiënt links in beeld (een
  schematische tekening die kleur, ademhaling, onrust, tubes, drains en urine volgt) en is de monitor een paneel dat je
  kunt vergroten.
- **Lichamelijk onderzoek per onderdeel:** indruk, huid, centrale en perifere pols, halsvenen en lever, hart, longen,
  drains en wond, pupillen. Elk onderdeel kost tijd, volgt de toestand en telt mee in de score.
- **De casus verklapt zich niet:** het menu toont de patiënt, niet het probleem; meldingen beschrijven wat er te zien
  is; na een schok meldt het apparaat alleen dat de schok is gegeven; de reanimatiebalk komt pas als je handelt.
- **Dezelfde keuzes in elke casus:** alle middelen, onderzoeken, procedures en besluiten zijn overal beschikbaar; geen
  knop meer die een behandeling voorstelt.

## Nieuw in R2.1 (ronde 1)

Na een feedbackronde (`docs/feedbackronde-R2.md`) wordt in rondes gewerkt, elk met één doel en vooraf vastgelegde
acceptatiecriteria (`docs/rondeplan.md`). Ronde 1 zorgt dat de simulator geen succes meldt als de handeling niet is
gedaan, en dat de debrief over het eigen beloop gaat (`docs/verslag-ronde-1.md`):

- **Eerlijke score:** tijdvensters starten bij het eerste waarneembare signaal; statussen op tijd, te laat, later
  uitgevoerd, te vroeg, niet gedaan en n.v.t.; gemiste kritieke stappen tellen mee in de veiligheid.
- **Reanimatiesein** als één knop, los van **collega bellen**; de collega antwoordt op wat er bij het bellen te zien is
  en op de volledigheid van de SBAR, en meldt bij aankomst de toestand van dat moment.
- **Persoonlijke debrief:** wat ging goed en wat niet in dit beloop, en 2–3 beslismomenten met de toestand van dat
  moment, wat je deed en een vraag.
- **Thoraxfoto** volgens de patiënt (tube, lijnen, drains, pacedraden) en **high flow** die van de flow afhangt.
- **OK:** een steek telt alleen over beide wondranden, diep genoeg en door twee gaten; via hetzelfde gat terughalen,
  strijken met de schacht en zijwaarts trekken worden herkend.

## Inhoud van R2

Release R2 bouwt voort op R1a (register, fysiologie-engine L0–L3, lab, IC-module, scoring, replay, reviewmodus,
demopad) en voegt toe:

- **Engine L4 en L5:** bloeding en stolling, hemodilutie, tamponade, ritmestoornissen (AF, JET, AV-blok, VT, VF,
  asystolie, PEA), myocardischemie, circulatiestilstand, reanimatie met defibrillatie en ROSC, overlijden, pacing,
  resternotomie, re-exploratie, ECMO en IABP. Een onbehandelde patiënt verslechtert en kan overlijden.
- **Elf IC-scenario's** (zes nieuw: V2 tamponade, V5 boezemfibrilleren met hypotensie, V7 nabloeding met
  stollingsstoornis, V8 VF na CABG, K6 AV-blok na VSD-sluiting, K7 JET na Fallotcorrectie), met verwachte handelingen
  per **niveau**: co-assistent, AIOS/ANIOS en specialist.
- **Startmenu** met rolkeuze (co-assistent, AIOS/ANIOS, specialist, MDO) en modules; **IC-scherm met tabbladen** en
  actiepanelen voor ritme en reanimatie, pacing en procedures.
- **MDO-module** met vier casussen (TGA, Fallot, aortaklepstenose, mechanische ondersteuning na hartchirurgie).
- **OK-simulator, eerste versie:** 3D-weefselkussen met gebogen naald, naaldvoerder en pincet; taken T0 (punten
  raken) en T1 (losse hechtingen) met de kernmaten, ruisvloer- en fps-meting en export van poses.
- **Richtlijnbasis:** ERC 2025 (ALS, Special Circumstances, PLS), EACTS-PBM 2024, ESC-AF 2024, ESICM-ARDS 2023,
  EPPVDN 2016 en voor de MDO de ESC/EACTS-klepenrichtlijn 2025 en de EACTS/ELSO-consensus 2020; zie
  `docs/richtlijnen.md`.

## Openen zonder installatie

Open **`dist/dienstsimulator.html`** (ook in de zip `release/`) in een recente browser: Chrome, Edge, Firefox of
Safari, op een laptop of groter scherm. Het bestand bevat alles (code, lettertypen, geluid wordt in de browser
gemaakt); er is geen netwerk of installatie nodig. Je kunt het bestand mailen of op een gedeelde schijf zetten.

- Geluid staat standaard uit (browsers staan geluid pas toe na een klik): zet het aan met **Geluid uit/aan** rechtsboven
  op het IC-scherm. Volume en nachtstand staan onder **Instellingen**.
- Gegevens (runs, reviews, registerfeedback) blijven in je eigen browser en zijn te exporteren en te verwijderen.
- In de gedeelde webversie (claude.ai-link) vraagt de browser bij elke export om bevestiging; de knoppen **Kopieer …**
  zetten dezelfde export op het klembord.

## Demopad van tien minuten

Klik in het startmenu op **Demopad van tien minuten**. Een balk bovenin leidt door vier stappen, met een klok per stap:

1. **Fysiologie-lab (2 min).** Kies *L1 Guyton*, zet *Vergelijk met reflex uit* aan en verschuif alleen de SVR. Kijk
   hoe MAP, CO en HF reageren met en zonder baroreflex, en hoe het snijpunt in het Guyton-diagram verschuift.
2. **Scenario V1, hypovolemie na CABG (4 min, op 4× snelheid).** MAP en CVD dalen, de HF stijgt. Geef via
   **Vocht en bloed** een bolus (bijv. 500 mL in 10 min), vraag via **Onderzoek** een bloedgas aan en kijk
   naar het effect. Klik daarna op **Volgende stap**.
3. **Debrief (2 min).** Eén tijdlijn met waarden, jouw acties en de verwachte handelingen (venster vanaf het
   signaal), de score met subscores, wat in jouw beloop goed en minder goed ging, je beslismomenten, de algemene
   leerpunten en de beperkingen van het model. **Replay controleren** speelt de run
   opnieuw af en vergelijkt de uitkomst.
4. **Reviewmodus (2 min).** Beoordeel de tijdreeks eerst blind met de scorekaart (vier items, 1–5), klik in een
   grafiek om een tijdstip te markeren, leg de scorekaart vast (pas dan verschijnen de verwachte handelingen) en
   exporteer de feedback als JSON en als leesbaar verslag.

## Wat er in de app zit

| Scherm | Inhoud |
| --- | --- |
| Start | Rolkeuze (co-assistent, AIOS/ANIOS, specialist, MDO) en modules |
| IC-dienst | Elf patiënten (zonder diagnose in beeld), gegroepeerd naar volwassenen en kinderen, gefilterd op het gekozen niveau; voor opleiders ingeklapt ook als gescripte voorbeeldrun *goed* en *schadelijk* |
| IC-scherm | Overdracht bij de start; links de patiënt aan bed met lichamelijk onderzoek per onderdeel; in het midden de monitor (ECG per ritme, ook pacingspikes en compressie-artefacten; alarmen met geluid; te vergroten); rechts tabbladen *Overzicht* (pompen, beademing, drains, ondersteuning), *Uitslagen*, *Logboek* en *Patiënt*; actiebalk voor vocht en bloed, medicatie, beademing en zuurstof, onderzoek, ritme en reanimatie, pacing, procedures en besluiten, en collega bellen (SBAR, desgewenst vragen te komen); reanimatiesein bovenin; reanimatiebalk zodra je op een stilstand reageert; hints voor co-assistenten |
| MDO | Casus, eigen beleidskeuze met onderbouwing, daarna de overwegingen van een fictief panel per optie en een eenvoudige trefwoordcontrole |
| OK-simulator | Weefselkussen, naald en instrumenten in 3D; T0 en T1 met kernmaten; MA: steken in de mitralisannulus met landmarks, risicostructuren en debrief per steek; vrij oefenen: opnieuw vanaf een steek, wat als bij één steek en vergelijken; ruisvloer en beeldsnelheid; export van poses, gebeurtenissen en invoer |
| Fysiologie-lab | Eén concept tegelijk met schuiven per profiel en modellaag L0–L3; reflex aan/uit naast elkaar; Guyton-diagram |
| Debrief | Tijdlijn, uitkomst (ook *overleden*), score met subscores, gebeurtenissen met uitleg, leerpunten, beperkingen, replay-controle en export |
| Reviewmodus | Blinde scorekaart, markeringen met opmerking, herkomst van parameters, export JSON en verslag, runlog importeren |
| Parameterregister | Alle registerregels met profiel, waarde, bereik, bron, vertrouwen en status; zoeken, filteren en feedback per regel |

### OK-simulator bedienen (desktop)

Slepen (muisknop ingedrukt): naald over het kussen of de klep bewegen · wiel of Q/E: pols draaien (pronatie en
supinatie, om de as van de naaldvoerder) · W/S of Shift+wiel: naald omhoog en omlaag · A/D: naaldvlak draaien om de
verticale as · R/F: naaldvlak kantelen (bij MA: boog naar de ventrikel of naar buiten) · G: naald loslaten in het
weefsel, of opnieuw pakken · Z/X of wiel na het loslaten: kiezen waar je pakt · spatie: naald doortrekken na de
uitsteek (T1, MA), of een in het weefsel verdwenen naald eruit halen. Alleen bij MA: klikken om een landmark aan te
wijzen · L: naaldvlak langs de annulus (nog eens: andere richting). Laadplek en laadhoek in het paneel "Naald en
naaldvoerder", zolang de naald vrij is. Eerst meet de app de ruisvloer: laat de muis dan stil liggen. VR via WebXR is
aangesloten maar niet op een headset getest.

**Herkomst tonen** (Instellingen) zet op elke waarde met een registerbasis een **P**-markering die bij een klik
parameter, bereik, bron en validatiestatus toont.

## Met ontwikkelomgeving

Vereist: Node 20+ en pnpm 9+.

```bash
pnpm install
pnpm dev          # ontwikkelserver op http://127.0.0.1:5173
pnpm test         # alle unit-, schema-, scenario- en replaytests (Vitest)
pnpm lint         # ESLint (engine zonder klinische getallen: no-magic-numbers)
pnpm typecheck    # TypeScript strict
pnpm build        # statische build naar dist/dienstsimulator.html
pnpm e2e          # end-to-end-tests in Chromium op de build (eenmalig: pnpm exec playwright install chromium)
pnpm sensitivity  # gevoeligheidsanalyse ±20 % → docs/sensitivity.md
```

`node e2e/shots.mjs` maakt schermafbeeldingen van elk scherm op 1366×768 en 1920×1080 in `docs/screenshots/`.

## Structuur

| Pad | Inhoud |
| --- | --- |
| `packages/parameters` | Parameterregister (JSON + Zod-validatie), profielen, interpolatie, allometrische schaling, eenhedenprofiel (NL: Hb mmol/L, gassen kPa) |
| `packages/physio-engine` | Pure TypeScript zonder DOM: `createPatient`, `step`, `snapshot`; lagen L0–L5; meet-, alarm- en labmodel met seed |
| `packages/scenario` | Scenarioschema, runner, runlog, replay met uitkomsthash |
| `packages/scoring` | Herkenning van verwachte en schadelijke handelingen, score met subscores, debriefgenerator |
| `apps/web` | React-app: start, IC-scherm, MDO, OK-simulator (Three.js), lab, debrief, review, register, demopad, synthetische golfvormen en geluid |
| `content/scenarios`, `content/runs` | Scenario's als data en vaste voorbeeldruns |
| `docs/` | `plan.md`, `assumptions.md`, `open-questions.md`, `physiology-model.md`, `sensitivity.md`, `test-report.md`, `adr/`, `screenshots/` |
| `ASSETS.md` | Lettertypen en licenties; geluid en golfvormen zijn zelf gemaakt |

## Grenzen van deze versie

Zie `docs/test-report.md`, `docs/verslag-run2-R2.md` en de debrief van elk scenario. Kort: geen pulsatiel model
(golfvormen zijn synthetisch); geen nier, kalium of magnesium; ischemie is een vereenvoudigde index en het overlijden
in sommige scenario's wordt versneld door gescripte verergering; V5 laat zonder behandeling binnen 45 minuten geen
overlijden zien; de OK-simulator heeft geen haptiek, een vereenvoudigde weefselfysica en is niet in VR getest; de score
heeft een placeholder-weging; de mitralisannulus is een platte, volwassen oefenannulus met het weefsel van het
oefenkussen; de naaldset heeft generieke maten die een chirurg nog moet bevestigen, er is nog geen pincet (ronde 10) en
de naaldvoerder telt alleen met zijn kaken als contact; een collega aan de telefoon leest trefwoorden en getallen, geen vrije tekst, en wat
collega's zeggen en wanneer het team in een MDO een voorstel overneemt, is door de bouwer geschreven en nog niet door
experts beoordeeld. Niets is klinisch gevalideerd.
