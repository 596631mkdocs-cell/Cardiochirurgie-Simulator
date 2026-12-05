# Ronde 15 — De dienstmodus (IC- en OK-spoor)

Deze ronde bestaat uit vier subdoelen (`docs/tijdpad-R2.md`, stap 7, mijlpaal M6). Dit bestand bevat de criteria van
**15.1**: één klok met een taakwachtrij, eerst met een IC-patiënt en een MDO. Opgesteld 3 december 2026 op
`claude/fervent-franklin-3ib92g` (vanaf `main` 0838203). Er is nog niets gebouwd.

**Besluiten (3 december 2026).** 1a: de losse MDO-casussen (M1–M3) met een begintijd op de dienstklok. 2: het
voorstel (overdracht, SBAR en interpretatie zetten de hele dienst stil, het MDO niet, altijd 1×). 3: het voorstel (het
IC-spoor bouwt 15.1, het OK-spoor leest het taakcontract mee). 4: het voorstel, 15.1 vóór ronde 14. Gebouwd op een branch
vanaf `claude/hopeful-mayer-sw7afz` (PR #50, 17.1 raakt hetzelfde IC-scherm), met #50 als basis. Review: volledig.

## Samenvatting 15.1 (voor de gebruiker)

1. Wat er komt: een dienst met één klok. Je hebt een IC-patiënt (V6, 10:45) en om 10:50 een MDO-bespreking (M2). Beide
   lopen op dezelfde klok door: zit je in het MDO, dan loopt de patiënt op de IC verder.
2. Een wachtrij, altijd in beeld, toont wat er gebeurt waar je niet bent: een alarm, een uitslag of een collega op de IC,
   en de start van het MDO. Elk item heeft een kloktijd en wordt "gezien" zodra je die taak opent.
3. Nu kan dat niet: de klok van de IC zit in het IC-scherm zelf. Ga je naar het MDO, dan staat de patiënt stil.
4. De fysiologie verandert niet. Een IC-patiënt in de dienst loopt bit voor bit zoals dezelfde patiënt los, met dezelfde
   handelingen op dezelfde seconden. Geen klinisch getal erbij.
5. Nog niet in 15.1: urgentie, deadlines en gevolgen van te laat komen (15.2), een score op prioriteren (15.3), de OK als
   taak (15.2, OK-spoor). De app zegt dat op het scherm.
6. Beslissing 1: wat "het MDO" in de dienst is: de losse MDO-casussen als geplande bespreking, of het MDO aan bed.
7. Beslissing 2: wat de klok in de dienst nog stilzet (typen van een SBAR, de overdracht) en wat niet (het MDO).
8. Beslissing 3: de verdeling over de sporen. Beslissing 4: of 15.1 vóór de leercurven (ronde 14) mag.

## Wat 15.1 wel en niet is

Wel:
- een **dienstklok** zonder DOM, in `packages/scenario` (`dienst.ts`). Eén stap is de stap van de IC (1 s). De klok gaat
  vooruit met de verstreken echte tijd (zoals nu in het IC-scherm) en stapt dan elke taak één stap;
- een **taakcontract**: een taak kan tot een gegeven dienststap vooruit, met invoer die een tijdstempel op de dienstklok
  draagt. Een taak mag binnen één dienststap eigen deelstappen nemen (de OK rekent in 1/120 s). Een proeftaak met
  deelstappen bewijst dat het contract dat aankan; de echte OK-taak bouwt het OK-spoor in 15.2;
- twee taken: de **IC-patiënt** (een `ScenarioRunner`) en het **MDO** (een losse MDO-casus uit `apps/web/src/mdo/cases.ts`
  met een begintijd op de dienstklok);
- een **wachtrij**: alarmen, uitslagen en oproepen van de IC die ontstaan terwijl je elders bent, en de start van het
  MDO. Elk item krijgt de stap en kloktijd van ontstaan en de stap waarop je het zag;
- een **dienstlog** in het geheugen (preset, seed, stap, handelingen per taak met stap, wisselingen van taak) en replay
  daarvan;
- een **dienstscherm** (`#/dienst/D1`) met de klok en de wachtrij bovenaan, daaronder de IC of het MDO; en na afloop een
  **dienstoverzicht**: beide taken op één tijdlijn, met een weg naar de bestaande IC-debrief en de paneloverwegingen van
  het MDO;
- één preset, `content/diensten/D1.json`, met een schema dat bij de start weigert wat niet kan.

Niet:
- urgentie, duur, deadline en gevolgen (een MDO dat zonder jou besluit, een alarm dat escaleert omdat niemand kwam):
  15.2. In 15.1 zegt het scherm: "Te laat komen bij het MDO heeft in deze versie nog geen gevolg.";
- de telefoon als taak en de OK-oproep: 15.2;
- een score of oordeel over je volgorde: 15.3. Wel legt 15.1 vast wat 15.3 nodig heeft (wanneer iets ontstond, wanneer je
  het zag, wanneer je wisselde);
- een export of import van een dienst: met 15.4, als de dienst als geheel speelbaar is. Het IC-runlog (`dsim-runlog/1`)
  en de export van de IC-debrief veranderen niet;
- twee IC-patiënten tegelijk; een casus met een MDO aan bed (V4, V7, K6) in een dienst;
- iets aan de fysiologie, de scoring, de tekst van meldingen of de debrief van de IC zelf.

## Eerst zelf gekeken (stand `main`, 0838203)

- **De klok zit in het IC-scherm.** `apps/web/src/screens/Icu.tsx:236–289`: een `setInterval` van 100 ms met een schuld
  in seconden maal de snelheid, hooguit 40 stappen per tik, vaste stap 1 s. De `useEffect` ruimt de timer op als het
  scherm sluit. Ga je naar het MDO-scherm, dan staat de patiënt stil; kom je terug, dan geeft `currentRunner(id)`
  (`apps/web/src/sim/session.ts:88`) dezelfde runner, nog op hetzelfde tijdstip.
- **Wat de klok stilzet**, ook in het scherm (`Icu.tsx:210`): het belvenster, het MDO-venster, een open MDO
  (`runner.mdoOpen`), de overdracht en het interpreteren van een uitslag. De runner zelf stapt gewoon door met een open
  MDO: in V4 opent het MDO op 600 s, en 300 stappen later is `t` 900 s, de status `running`, MAP 63,9 → 61,2 mmHg en het
  MDO nog open (probe in deze sessie, niet bewaard). Het stilzetten is dus een keuze van het scherm, niet van het model.
- **Meldingen tijdens afwezigheid gaan verloren.** De lus begint met `seen = runner.log.length` (`Icu.tsx:240`) en maakt
  alleen toasts van wat daarna komt. Nu merkt niemand dat, want de patiënt staat stil zolang je weg bent. In een dienst
  zou een uitslag of een collega die aankomt nooit verschijnen.
- **De urimeter neemt het begin van het uur bij het tekenen** (`Icu.tsx:351–353`; `session.ts:234` zegt "as the IC screen
  took it at 1× (first step of the hour)"). Staat de IC op het moment van het hele uur niet in beeld, dan neemt de
  urimeter het begin later, en klopt de urine "dit uur" niet meer met de runner.
- **Het alarmgeluid, de tips en de pieper** komen ook uit de lus in het IC-scherm (`Icu.tsx:254–281`).
- **Alarmen per casus**, `playScript` zonder handelingen en met het goede voorbeeldspel (probe in deze sessie):

  | Casus | Klok start | Niets doen: eerste alarmen | Goed spel: alarmen | Einde niets doen | Einde goed spel |
  | --- | --- | --- | --- | --- | --- |
  | V1 | 02:08 | MAP laag 285 s, MAP kritisch laag 870 s | 0 | overleden 2044 s | gestabiliseerd 1009 s |
  | V2 | 21:15 | MAP laag 423 s, CVD hoog 606 s | 1 (CVD hoog 515 s) | overleden 2014 s | gestabiliseerd 1119 s |
  | V6 | 10:45 | SpO2 laag 182 s, SpO2 kritisch laag 360 s | 2 (182 s, 360 s) | overleden 1740 s | gestabiliseerd 833 s |
  | V5, V8, K7 | — | alarmen vanaf 46 s | — | — | — |

  Een stap kost 0,04 tot 0,2 ms; een IC-patiënt op de achtergrond kost dus niets merkbaars.
- **Casussen met een MDO aan bed**: V4 (600 s), K6 (600 s), V7 (1500 s). De andere acht hebben er geen.
- **De losse MDO-casussen** (M1–M3, `apps/web/src/screens/Mdo.tsx`) hebben geen klok: je kiest, onderbouwt en ziet het
  panel. Er is geen tijd, geen runlog en geen replay.
- **De OK** rekent sinds 11.1 in vaste stappen (`stepsPerS` uit het register; `apps/web/src/ok/sim.ts:712`) en
  interpoleert de stand van de hand tussen twee beelden (`sim.ts:862`). Een OK-taak moet dus binnen één dienststap van
  1 s veel deelstappen kunnen nemen, met invoer die tussen twee beelden valt.
- **Nummers**: het IC-spoor gebruikte A400–A431, A450–A469, V300–V318 en V350–V356. Voor ronde 15 geldt het blok
  A490–A509 en V370–V379.

## Verdeling over de sporen (voorstel, beslispunt 3)

| Subdoel | IC-spoor | OK-spoor |
| --- | --- | --- |
| 15.1 | Alles: klok, taakcontract met proeftaak, IC- en MDO-taak, wachtrij, dienstlog, dienstscherm, overzicht | Leest het taakcontract mee op de pull request (één reactie: akkoord of wat de OK-taak mist). Bouwt niets |
| 15.2 | Urgentie, duur, deadline en gevolgen in de dienst; de telefoon als taak | De OK-oproep als taak: een OK-poging op de dienstklok, met replay op die klok; wat de OK doet als je weg bent |
| 15.3 | Presets en de score op prioriteren (`packages/scoring`) | Levert per OK-taak wat de score nodig heeft (begin, einde, uitkomst) |
| 15.4 | De gemengde dienst van ongeveer 20 minuten, de samenvattende score, export | De OK-taak in die dienst en het speelmoment op de laptop |

Het OK-spoor zit nu in ronde 11 (11.1 samengevoegd); 15.2 voor de OK begint pas na ronde 12 (`docs/tijdpad-R2.md`). Het
contract van 15.1 is daarom bewust smal: vooruit tot een dienststap, invoer met een tijdstempel op de dienstklok,
deelstappen binnen een stap. Het eist niets van `apps/web/src/ok/`.

## Acceptatiecriteria

Testbestanden: `content/test/ronde15.test.ts` (kern, zonder DOM), `apps/web/src/sim/dienst.test.ts` (web-logica) en het
deel "15.1" van `e2e/run.mjs`. Elke test is eerst rood op `main` (de dienst bestaat niet) en wordt met een mutatie
opnieuw rood gemaakt (les 6); de mutatietabel komt in het verslag.

| | Criterium | Test | Wat `main` nu geeft |
| --- | --- | --- | --- |
| D1 | **Eén klok.** Na elke dienststap staan alle taken op dezelfde tijd: `runner.t` van de IC is gelijk aan de diensttijd, en de tijden van het MDO (begin, binnenkomen, besluit) zijn dienststappen. Er is geen tweede teller | `ronde15.test.ts` "D1 één klok voor alle taken" | geen dienst; de IC heeft haar eigen timer in het scherm |
| D2 | **Twee taken lopen tegelijk door.** Preset D1, focus 300 s op het MDO (vanaf 300 s): de IC-patiënt gaat 300 stappen verder, en het SpO2-alarm van V6 op 360 s ontstaat in die tijd | "D2 de IC loopt door terwijl je in het MDO zit" | verlaat je de IC, dan staat de patiënt stil (`Icu.tsx:236`) |
| D3 | **De dienst verandert de patiënt niet.** De IC-taak in een dienst geeft dezelfde uitkomsthash (vanaf stap 0, les 7) en dezelfde volledige toestand als `playScript` met dezelfde handelingen op dezelfde stappen, voor V6 niets doen, V6 goed spel en V1 goed spel; ook als je op elke tien seconden van taak wisselt | "D3 IC in de dienst is bit voor bit de losse IC" | n.v.t. |
| D4 | **De wachtrij.** Ontstaat er een alarm, uitslag of oproep (logsoort `alarm`, `uitslag`, `oproep`) terwijl de focus niet op de IC ligt, dan komt er een item met stap, kloktijd, soort, prioriteit (bij een alarm) en tekst. Het item is "nieuw" tot je de IC opent en krijgt dan de stap waarop je het zag. Met de focus op de IC komt er geen item bij (je ziet het op de monitor), wel een notitie "gezien bij ontstaan". Ook een melding in de laatste stap van de dienst telt (les 32) | "D4 wat er op de IC gebeurt als je weg bent" | meldingen tijdens afwezigheid gaan verloren (`Icu.tsx:240`) |
| D5 | **Een item verdwijnt als de toestand eindigt** (les 15): heen en terug (weg, alarm, IC open, weer weg, nieuw alarm, IC open) geeft twee items met elk hun eigen "gezien"; geen item blijft "nieuw" nadat je de IC opende. De tekst zegt "gezien", niet "afgehandeld" (les 5) | "D5 gezien is gezien, niet afgehandeld" | n.v.t. |
| D6 | **Het MDO als taak.** Vóór de begintijd staat het MDO als "gepland om 10:50" in de wachtrij en kun je niets voorleggen. Op de begintijd komt er een item "MDO begint". Binnengaan, weggaan en terugkomen mag; je keuze en onderbouwing worden één keer vastgelegd, met stap en kloktijd. Eindigt de dienst eerder, dan is het MDO "niet afgerond" (les 5), niet "overgeslagen" of leeg | "D6 het MDO op de dienstklok" | het MDO-scherm heeft geen klok |
| D7 | **Wat de melding belooft, kan** (les 22): na het item "MDO begint" opent de knop het MDO en kan je voorleggen; na een alarmitem opent de knop de IC met dat alarm op de monitor (als het nog loopt) | "D7 de knop in de wachtrij doet wat het item zegt" | n.v.t. |
| D8 | **Replay.** Een dienstlog (preset, seed, stap, handelingen per taak met stap, wisselingen) speelt exact na: IC-hash, MDO-besluit en de hele wachtrij met stappen zijn gelijk. Een handeling op de IC en het besluit in het MDO in dezelfde stap geven in beide volgordes dezelfde uitkomst (les 32) | "D8 een dienst speelt exact na" | n.v.t. |
| D9 | **De beeldsnelheid doet er niet toe** (les 2 en 30). Dezelfde handelingen op dezelfde stappen, met de klok vooruit in brokken van 1/10, 1/30, 1/60 en 1/144 s en een onregelmatige reeks (ook brokken van meer dan 1 s), geven dezelfde dienst. De proeftaak met 120 deelstappen per seconde en invoer met een tijdstempel tussen twee beelden komt bij elke reeks op dezelfde toestand | "D9 elke beeldreeks dezelfde dienst, ook met deelstappen" | n.v.t. |
| D10 | **Stilstaan geldt voor de hele dienst** (beslispunt 2; les 21). Met het belvenster of een interpretatie open, met de overdracht of de pauze, gaat geen enkele taak vooruit, ook niet in het beeld waarin het MDO begint of een alarm ontstaat. Het MDO zelf zet de klok niet stil | "D10 stilstand geldt voor alle taken" | het IC-scherm zet alleen zijn eigen klok stil |
| D11 | **De urimeter volgt de runner, niet het tekenen.** Het begin van het uur is de urine in de eerste stap van dat uur, ook als de IC op dat moment niet in beeld was. Los in de IC verandert er niets (dezelfde waarden als nu bij 1×) | `dienst.test.ts` "D11 urimeter over een uur weg van de IC" | begin van het uur bij het tekenen (`Icu.tsx:352`) |
| D12 | **Geen blinde termen** (ronde 2, B1): geen item in de wachtrij en geen tekst van het dienstscherm noemt een blinde term van de casus | `ronde15.test.ts` "D12 wachtrij zonder blinde termen" | n.v.t. |
| D13 | **Een preset die niet kan, start niet** (les 11): een onbekende casus, een casus met een MDO aan bed, een MDO-begin buiten de dienstduur of een niet-positieve duur geven bij de start een fout met het id van het veld | "D13 schema van de dienst" | n.v.t. |
| D14 | **De losse IC verandert niet** (les 17 en 27). Alle bestaande tests en de end-to-endcontrole slagen ongewijzigd; de nulmetingen van 6b-A geven dezelfde hashes; `ENGINE_VERSION` blijft 0.6.0; de IC los zet de klok nog stil met een MDO aan bed | bestaande tests; "D14 nulmeting ongewijzigd" | groen |
| D15 | **Op het scherm** (les 19, 25 en 30): start D1, sluit de overdracht, ga om 10:50 naar het MDO; het SpO2-alarm verschijnt in de wachtrij terwijl je in het MDO zit; open de IC (het alarm staat op de monitor), ga terug naar het MDO en leg voor; het dienstoverzicht toont beide taken op één tijdlijn met dezelfde stappen als de dienstlog. De controle zet de klok stil voor ze kijkt en spoelt met een testhaak (`dsim.dienst.stappen`; bij het bouwen hernoemd), niet met wachten; geen drempel op beelden. De tekst van de trainingsbalk ("Trainingssimulatie, niet voor klinisch gebruik") en de zin over 15.2 staan in beeld | `e2e/run.mjs` "15.1 dienst" | n.v.t. |
| D16 | **Wat het overzicht toont, komt uit de dienstlog** (les 1 en 28): elk tijdstip in het overzicht en in de wachtrij is de stap uit de log, omgerekend met dezelfde klokfunctie als de IC (`runner.clock`); niets wordt opnieuw uitgerekend. De IC-debrief van een run uit de dienst zegt dat hij in een dienst is gespeeld (les 33: de run houdt zijn eigen herkomst) | `dienst.test.ts` "D16 overzicht uit de log" | n.v.t. |

## Vooraf door experts vast te leggen

Tot er antwoord is, zijn het aannames (A490 en verder), placeholder.

1. **Wat een dienstdoende tijdens een MDO van de IC hoort.** Elk alarm via de centrale bewaking, alleen wat de
   verpleegkundige doorbelt, of alleen hoge prioriteit? En hoe snel? In 15.1 komt elk alarm direct in de wachtrij (eigen
   modelkeuze, geen bron gecontroleerd).
2. **Hoe lang een MDO-bespreking van één casus duurt**, en of de dienstdoende eruit mag weglopen. In 15.1 duurt het zolang
   jij nodig hebt en mag je weg; gevolgen pas in 15.2.
3. **Een realistische eerste dienst**: welke IC-patiënt en welke bespreking op hetzelfde moment, overdag. D1 (V6 met M2,
   een volwassene op de IC en een zuigeling in het MDO) is een keuze om de klok te bewijzen, geen beeld van een echte
   dienst. Voor 15.3 is ook nodig wat een ervaren collega als referentie voor prioriteren opstelt (`docs/tijdpad-R2.md`).

## Beslispunten

1. **Wat "het MDO" in de dienst is.**
   - a (voorstel): de losse MDO-casussen (M1–M3) als bespreking met een begintijd op de dienstklok. Ondertussen loopt de
     IC-patiënt door. Een casus met een MDO aan bed (V4, V7, K6) kan in 15.1 niet in een dienst; los blijft dat MDO zoals
     het is (de klok staat stil).
   - b: het MDO aan bed van V4, V7 en K6, zonder dat de klok stilstaat.
   - Zonder keuze: a.
2. **Wat de klok in de dienst nog stilzet.**
   - Voorstel: de overdracht bij de start, het typen van een SBAR en het schrijven van een interpretatie, zoals nu in de
     IC. Dan staat de hele dienst stil, ook het MDO. Het MDO zelf zet de klok niet stil: daar gaat de dienst juist over.
     De snelheid is in de dienst altijd 1× (lezen en typen in het MDO kost echte tijd); pauzeren mag.
   - Alternatief: niets zet de klok stil behalve de pauze. Dat is echter, maar typen weegt dan zwaarder dan spreken.
   - Zonder keuze: het voorstel.
3. **De verdeling over de sporen** (tabel hierboven).
   - Voorstel: het IC-spoor bouwt 15.1 helemaal, met het taakcontract en een proeftaak met deelstappen. Het OK-spoor
     leest het contract mee op de pull request en bouwt de OK-oproep in 15.2, na ronde 12. Het dienstscherm en de
     aanpassing van het IC-scherm (de klok uit het scherm halen) vallen onder het IC-spoor. Het UI-spoor laat het IC-scherm
     met rust tot de pull request van 15.1 is samengevoegd.
   - Het overleg geeft de vraag om mee te lezen door aan het OK-spoor.
   - Zonder keuze: het voorstel.
4. **Volgorde in het tijdpad.** Het tijdpad zet 15 na ronde 14 (leercurven) en na 16.1–16.2. 15.1 hangt daar niet van af;
   alleen 15.3 (score) gebruikt de subscores van 14.
   - Voorstel: 15.1 bouwen na het verwerken van de reviews R6b-A.4 en R8c.3 (issues #47 en #48), vóór ronde 14.
   - Zonder keuze: 15.1 wacht op ronde 14, zoals in het tijdpad.

## Kleine keuzes, door de bouwer gemaakt

| Keuze | Reden |
| --- | --- |
| De dienst staat in `packages/scenario/src/dienst.ts`, geen nieuw package | Geen wijziging aan workspace, `tsconfig` of `eslint.config.js` (buiten het spoor); het package is IC-terrein |
| Het taakcontract importeert niets uit `apps/web/src/ok/` | De OK-taak komt in 15.2 als adapter in het OK-spoor; de kern blijft zonder DOM en zonder Three.js |
| Preset D1: V6 (klok 10:45) en M2 met begin 10:50 (300 s); duur 1800 s | V6 speelt overdag; het SpO2-alarm van 360 s valt zowel bij niets doen als bij goed spel in het MDO (probe hierboven). V1 begint om 02:08, en een MDO om twee uur 's nachts klopt niet |
| De klok van de dienst is de klok van de IC-casus (`clock_start` van V6) | Eén klok; de tijden in de IC-debrief blijven zoals ze nu zijn |
| Elk alarm dat de monitor geeft, komt in de wachtrij, met zijn prioriteit | Filteren is een klinische keuze (vraag 1 voor experts); 15.2 voegt urgentie toe |
| Ook uitslagen en oproepen van de IC komen in de wachtrij | Nu gaan ze verloren zodra de patiënt doorloopt terwijl je weg bent (`Icu.tsx:240`) |
| Een nieuw item geeft het geluid van de pieper (`audio.beeper`); het alarmgeluid van de monitor speelt alleen met de IC in beeld | Je hoort de monitor niet in de vergaderkamer |
| Geen export of import van een dienst in 15.1 | Het formaat komt met 15.4; zo blijft `dsim-runlog/1` ongewijzigd en is er nu geen formaatbesluit nodig |
| Geen score in 15.1; wel de stappen die 15.3 nodig heeft (ontstaan, gezien, wissel) | Score op prioriteren is 15.3 |
| Je tekst in het MDO blijft staan als je weggaat; in de log komt alleen het voorgelegde besluit | Een concept is schermtoestand, geen handeling |
| De IC-taak eindigt zoals de casus (gestabiliseerd, overleden, tijd verstreken); de dienst loopt door tot het MDO besloten is, je de dienst beëindigt of de duur om is | Elke taak houdt haar eigen einde; de dienst eindigt pas als alles klaar is |
| Nummers: A490–A509, V370–V379 | Blok van ronde 15, toegewezen door de gebruiker (3 december) |

## Stand na de bouw (5 december 2026)

Alle criteria D1–D16 zijn gebouwd en getoetst op `ronde-15-1-dienstklok`. Elk criterium kreeg een mutatieproef. Na
twee blinde tegenlezingen kwamen er tests bij voor D5, D8, D9, D10, D11, D15 en D16 (zie `docs/verslag-ronde-15.md`).
Bij de bouw vastgelegd:
- in een dienst bestaat geen MDO aan bed (A499);
- te late invoer voor een taak wordt geweigerd (A500);
- een alarmitem krijgt zijn eindstap (A501);
- niveau, tips en stilstand buiten het dienstscherm (A502);
- de testhaak heet `dsim.dienst.stappen`, en de balktekst is die van de app;
- open voor 15.2: vloeiend rekenen van een deeltaak en invoer in de dienstlog (V373).

Na de reactie van het OK-spoor in #59 heeft het taakcontract een optionele `tot(τ, dt)`: rekenen tot de doorlopende
tijd, zonder dat de uitkomst verandert. De overige punten voor de OK-taak staan in V373, voor 15.2.
