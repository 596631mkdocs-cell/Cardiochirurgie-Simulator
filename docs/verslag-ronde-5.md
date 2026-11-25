# Verslag ronde 5 — Overleg en team die meebewegen (release R2.5)

25 november 2026. Branch `ronde-5-team-overleg`. Doel van de ronde: overleg en teamwerk die meebewegen met wat de
cursist zegt en doet. De acceptatiecriteria E1–E4 staan in `docs/rondeplan.md` en zijn als test vastgelegd
(`content/test/ronde5.test.ts` en de end-to-end-run). Het MDO als beslismoment is naar ronde 5b verschoven, zodat
deze ronde klein genoeg bleef om grondig te doen.

## Eerst zelf gekeken (stand R2.4)

- **Een collega kende de monitor.** Het antwoord vulde de echte waarden in, ook als je ze niet of verkeerd noemde. Een
  volledige SBAR zonder getallen ("CVD stijgt, MAP daalt") leverde hetzelfde advies, soms met de diagnose erbij.
- **Wie je kon bellen, verschilde per casus.** Een cardioloog alleen in V5, een kindercardioloog in K6 en K7, een
  fysiotherapeut alleen in V6. De lijst verklapte zo waar het om ging.
- **Sommige antwoorden noemden bevindingen die er niet waren.** In K7 zei de kindercardioloog dat "het atriale ECG"
  AV-dissociatie liet zien, terwijl dat ECG niet gemaakt was.
- **Wie kwam, deed niets.** De collega meldde de toestand en wachtte. Het reanimatieteam vroeg wie leidt, maar nam
  niets over. Re-exploratie op de OK en ECMO startten zonder chirurg of perfusionist.
- **Handen.** Eén verpleegkundige maakte alles tegelijk klaar, en een opdracht intrekken kon niet.
- **De SBAR's in de voorbeeldruns** noemden nauwelijks getallen.

## Wat er veranderd is

**De collega weet alleen wat jij vertelt (E1).**
- Een lezer haalt de waarden uit de SBAR: MAP (of een bloeddruk als paar, omgerekend naar een MAP), hartfrequentie,
  CVD, PAP, saturatie, drainproductie (ook "drains gestopt") en ademfrequentie. Het antwoord volgt die waarden, niet
  de monitor.
- In het belvenster staat al tijdens het typen wat je collega hoort, en wat je vraagt.
- Elke patiënt heeft kernwaarden: MAP, hartfrequentie en saturatie, plus de CVD of PAP als die lijn er is, de
  drainproductie bij drains en de ademfrequentie bij spontane ademhaling. Ontbreekt er een, dan volgt een wedervraag
  zonder advies ("Ik mis nog de CVD. Wat is die?"). Vroeg je de collega te komen, dan komt die toch.
- Zonder herkenbare vraag volgt ook een wedervraag: "Wat vraag je van mij: advies, akkoord voor een behandeling, of
  dat ik kom?"
- Een verkeerd genoemde waarde (verder van de monitor dan de tolerantie uit het register) stuurt het advies mee. De
  debrief zet beide naast elkaar ("CVD: jij 5, monitor 15").
- Een voorstel ("Akkoord met furosemide?", "Mag ik vullen?") krijgt akkoord, bezwaar of een neutraal antwoord. Het
  oordeel volgt de regels van de casus zelf: schadelijk is bezwaar, verwacht is akkoord, en wat al gedaan is telt mee.
  Elk bezwaar heeft een eigen tekst per casus, zonder de diagnose te noemen.
- Hulp halen telt als verwachte handeling alleen als de collega genoeg wist om te helpen.
- De antwoorden per casus worden beoordeeld op de genoemde waarden. Een stilstand blijft een stilstand: dan geeft de
  collega meteen het reanimatieantwoord.
- De SBAR's in de voorbeeldruns noemen nu de waarden die de monitor op dat moment toonde.

**Overal dezelfde gesprekspartners (E2).**
- In elke casus kun je dezelfde zes rollen bellen: supervisor-intensivist, chirurg, cardioloog, anesthesioloog,
  perfusionist en fysiotherapeut. Bij kinderen is het de kinderspecialist.
- Elke rol heeft een eigen algemeen antwoord. De casusantwoorden van eerdere rondes zijn gebleven.
- De kindercardioloog en de cardioloog zijn één rol geworden, met het label dat bij de patiënt past.

**Wie komt, doet iets (E3).**
- Re-exploratie op de OK start pas als de chirurg er is. Heb je de chirurg niet gebeld, dan gebeurt dat automatisch en
  meldt het logboek dat de OK wacht ("aankomst ca. hh:mm").
- ECMO start pas als de perfusionist er is.
- Is de cardioloog aan bed, dan is de echo na 4 minuten klaar in plaats van 10.
- Het reanimatieteam benoemt bij aankomst de rollen en laat de leiding bij de cursist. Een teamlid geeft de medicatie
  uit de reanimatiebox (start na 30 s in plaats van 90 s via de verpleegkundige). De tijdwaker meldt na elke twee
  minuten compressies dat het tijd is voor een ritmecontrole.
- Elke rol zegt bij aankomst wat die gaat doen. Op het tabblad Overzicht staat wie aan bed is en wie onderweg is.

**Handen (E4).**
- Eén verpleegkundige werkt de opdrachten na elkaar af, in de volgorde van opdragen. Wachten op de bloedbank is niet
  haar tijd: bloed pakt zij op als het er is.
- Je kunt een tweede verpleegkundige vragen. Die is er na 2 minuten en neemt de volgende opdracht van de lijst.
- Een opdracht die nog niet gestart is, kun je intrekken. Een ingetrokken opdracht telt niet als behandeling en niet
  als schade. De debrief toont haar als "ingetrokken".

**Debrief.**
- Een nieuw paneel "Overleg: wat je collega hoorde": per gesprek de waarden die je noemde, de verkeerde en de
  ontbrekende, je vraag met het oordeel, en of de collega kon helpen en kwam.
- Verkeerd genoemde waarden en gesprekken waarin de collega niet kon helpen, staan ook bij de persoonlijke punten.

**Restanten uit ronde 4, gevonden bij het bouwen.**
- Het ritmevenster verwees nog naar "Medicatie"; dat is nu "Voorschrijven".
- De medicatieknoppen in het ritmevenster meldden "… gegeven", terwijl het een opdracht is. Nu staat er "Opgedragen:
  …; start om hh:mm".

## Eigen controle aan het eind

Ik heb elke collega in elke casus gebeld alsof ik de AIOS was: met een goede SBAR, met een voorstel en met een
ontbrekende waarde. Daarna heb ik per casus elke schadelijke en de belangrijkste verwachte handeling in gewone woorden
voorgesteld ("Mag de FiO2 omlaag?", "Zal ik hem koelen?"). Ik las de antwoorden zoals een clinicus ze zou lezen. Ook
heb ik de schermen op beide formaten nagekeken. Gevonden en meteen opgelost:

- *Een saturatie die niet te meten is.* Bij een zwak signaal valt de saturatie soms weg. "Saturatie niet te meten"
  telde als ontbrekend, met een wedervraag als gevolg. Nu telt het als genoemd (onbekend), en niet als verkeerd.
- *De perfusionist en de fysiotherapeut oordeelden over medicatie en vocht.* Nu oordelen zij alleen over hun eigen
  vak: mechanische ondersteuning, en zuurstof of uitzuigen. De rest verwijzen zij naar de intensivist of de chirurg.
- *"Mag ik vullen?" bij hoge vullingsdrukken (V4) kreeg "geen bezwaar".* Eén proefbolus bleef onder de drempel van de
  schadelijke regel. Die drempel hoort bij de score: één bolus is nog geen schade. Aan de telefoon gaat het om de
  richting. Bij regels waar dat zo is (vullen in V4 en V6) geldt het bezwaar nu ongeacht de hoeveelheid.
- *Bij een stilstand zei elke rol "Ik kom direct".* De fysiotherapeut wijst nu op het reanimatiesein. De perfusionist
  komt en zet het ECMO-circuit klaar.
- *Gewone voorstellen werden niet herkend:*
  - uitzuigen, de uitlokker in K1;
  - de FiO2 verlagen aan de beademing. Dat werd gewogen als een zuurstofsysteem bij spontane ademhaling.
  - hyperventileren.

  Alle drie worden nu herkend en gewogen tegen de regels van de casus. "Mag de FiO2 omlaag?" krijgt in K1 bezwaar.
- *Koelen en opwarmen werden gewogen vanaf de normale temperatuur, niet vanaf die van de patiënt.* "Zal ik hem
  koelen?" bij JET kreeg daardoor een neutraal antwoord. Nu telt de huidige temperatuur, in stappen tot een maximum uit
  het register.
- *Pacen werd alleen op de gebruikelijke frequentie gewogen.* "Atriaal pacen boven zijn frequentie" bij JET kreeg een
  neutraal antwoord. Nu telt ook pacen net boven de huidige frequentie.
- *Het oordeel keek alleen naar de verwachte handelingen van het eigen niveau.* Opwarmen bij een nabloeding (V7) wordt
  alleen van een specialist verwacht en kreeg bij een AIOS "geen bezwaar, maar wat verwacht je ervan?". Een niveau zegt
  wat er van de cursist gevraagd wordt, niet wat juist is. Het oordeel kijkt nu naar alle verwachte handelingen.
- *Afbouwen kreeg meer dan gevraagd.* "Kan de adrenaline omlaag?" kreeg "Akkoord: stop met adrenaline". Nu luidt het
  antwoord "Akkoord: adrenaline afbouwen". Afbouwen van iets dat niet loopt, geeft "Er loopt nu geen iNO." "iNO"
  stond aan het begin van een zin als "INO"; dat is hersteld.
- *Algemene antwoorden gingen langs het probleem heen.*
  - De chirurg die de pacedraden legde, hoorde een frequentie van 28 na een VSD-sluiting en zei: houd de drains in de
    gaten. De chirurg heeft nu een eigen antwoord in K6, K7, V5 en V6, en de kindercardioloog in K1. Geen daarvan
    noemt de diagnose.
  - Aan de beademing hadden de anesthesioloog en de fysiotherapeut het over intuberen en ademhalingsoefeningen. Nu
    gaat het, aan de telefoon en bij aankomst, over de tube en over houding en longfysiotherapie.
- *Getallen in code.* De grootte van een gewogen voorstel stond als constante in de code: de duur van een proefbolus
  en de temperatuurstap. Die staan nu in het register (`team.proposal_*`, placeholder), met de overdrive voor pacen en
  de factor voor hyperventileren.

Na de controle halen alle elf goede voorbeeldruns nog steeds 100 en stabiliseren ze. De eindtijden veranderden niet;
V2 duurt sinds deze ronde 40 s langer (1119 s), omdat de re-exploratie op de chirurg wacht.

**Overig.**
- Scenarioversie 0.6.0. De engine is niet veranderd (0.4.0); de runner leest alleen nieuwe registerwaarden.
- Nieuwe registerparameters, alle als placeholder, in de nieuwe groep `team`:
  - aankomsttijden per rol (`team.delay_*`) en de tweede verpleegkundige (`team.extra_nurse_s`);
  - de tolerantie voor een genoemde waarde (`team.report_tol_*`);
  - de grootte van een gewogen voorstel (`team.proposal_*`);
  - de reanimatiebox (`order.delay_rea_team_s`), het bloed in handen (`order.blood_handling_s`) en de echo met de
    cardioloog aan bed (`lab.delay_echo_bedside_s`).
- De inhoud staat reproduceerbaar in `scripts/dev/ronde5_content.py`. `ronde5_sbar.ts` leest de monitorwaarden voor de
  SBAR's van de voorbeeldruns.
- De proeven van de eigen controle staan in `scripts/dev/`:
  - `probe_r5_calls.ts`: elke collega in elke casus;
  - `probe_r5_proposals.ts`: voorstellen in gewone woorden tegen de regels van de casus (nu ook een vaste test);
  - `fps_icu.mjs`: de beeldsnelheid van het IC-scherm;
  - `v2_course.ts`: het beloop van V2.

## Tests

| Onderdeel | Resultaat |
| --- | --- |
| Vitest | 369 van 369, 14 bestanden (was 293). Nieuw: `content/test/ronde5.test.ts` met 76 tests (E1–E4 en de eigen controle, waaronder 36 voorstellen in gewone woorden) |
| ESLint en TypeScript strict | 0 meldingen |
| End-to-end op de build | 201 van 201 (was 193). Nieuw: het belvenster met zes rollen en "wat je collega hoort", opdrachten na elkaar, intrekken, de tweede verpleegkundige, het teampaneel, het reanimatieteam en het debriefpaneel "Overleg" |
| Schermafbeeldingen | 32 schermen op 1366×768 en 1920×1080 (was 30), zonder consolefouten of overloop. Nieuw: `dlg-call` met een ingevulde SBAR, `ic-team` en `dlg-ritme-team` |
| Beeldsnelheid IC-scherm (headless, softwarerendering, 8× simulatiesnelheid) | 60 beelden/s op beide formaten |

## Eerlijk over de grenzen

- **Een trefwoordlezer, geen begrip van vrije tekst.** De lezer herkent getallen bij vaste woorden. "De druk is
  stabiel" of "normale vulling" telt niet als waarde. Een ongebruikelijke schrijfwijze kan gemist of verkeerd gelezen
  worden. Het belvenster laat daarom zien wat de collega hoort.
- **Oordelen volgen de regels van de casus, zonder dosisnuance.** "Noradrenaline ophogen" wordt gewogen als de hoge
  dosis uit het register. Een kleine stap kan in werkelijkheid wel acceptabel zijn. Wat de casus niet als schadelijk
  of verwacht noemt, krijgt een neutraal antwoord, ook als een clinicus er iets van zou vinden. Een voorbeeld is koelen
  bij een nabloeding.
- **Collega's blijven als ze er zijn.** Niemand gaat weg, raakt bezet of brengt nieuws mee.
- **Sommige rollen praten alleen.** De anesthesioloog intubeert niet zelf en de fysiotherapeut behandelt niet zelf. De
  knop voor fysiotherapie werkt ook zonder fysiotherapeut.
- **Het reanimatieteam verandert de compressiekwaliteit niet.** Het neemt alleen de medicatie en de tijdbewaking over.
- **Resternotomie kun je zelf doen**, zonder chirurg (V61).
- **Na een herintubatie** houdt een casus met een eigen fysiotherapietekst (V6) die tekst.
- **Alle tijden, toleranties en antwoorden zijn placeholders** (V56–V63). Wat een collega zegt, is door de bouwer
  geschreven en moet door experts worden beoordeeld.
