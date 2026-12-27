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

# 15.2 — Urgentie, deadline en gevolg; de telefoon (criteria, nog niet gebouwd)

Opgesteld 10 december 2026 op `ronde-15-2-criteria` (vanaf `main` `aa950ca`, 15.1 en 17.1 samengevoegd). Er is nog
niets gebouwd.

**Besluiten (17 december 2026).** Beslispunten 1–4: het voorstel a (de gebruiker koos niet anders). 1a: het MDO besluit
na `mdo.deadline_s` zonder jou, met de neiging van het panel. 2a: drie fictieve telefoontjes in D2 met een vraag, opnemen
kost klok-tijd, één lijn. 3a: een gevolg verandert de patiënt niet. 4a: 15.2b is een eigen subdoel van het OK-spoor; V373
blijft voor dat spoor staan. Gebouwd op `claude/project-thread-agb6a3` vanaf `main` 3cad160. Volgens de verdeling van 15.1 (beslispunt 3) bouwt het IC-spoor 15.2a; de OK-oproep als taak (15.2b) is
van het OK-spoor en begint pas na ronde 12. Dit bestand legt voor 15.2b alleen vast wat het contract levert.

## Samenvatting 15.2 (voor de gebruiker)

1. Wat er komt: elk ding in de dienst krijgt een **urgentie**, een **deadline** en een **gevolg** als je te laat bent.
   Een alarm waar niemand naar kijkt, wordt na een tijd doorgebeld door de verpleegkundige; een MDO waar je niet komt,
   besluit zonder jou; een telefoontje dat je niet opneemt, gaat naar de achterwacht.
2. **De telefoon** wordt een taak: in de dienst gaat de telefoon (SEH, afdeling, lab, OK-coördinator). Opnemen kost
   klok-tijd; je kiest een antwoord. Niet opnemen heeft een gevolg dat je ziet.
3. Nieuwe preset **D2** met drie telefoontjes naast V6 en M2; D1 blijft zoals hij is.
4. Het dienstoverzicht toont per item: ontstaan, deadline, wanneer je het oppakte, hoe laat, en het gevolg.
5. De fysiologie verandert niet: de patiënt op de IC loopt bit voor bit als los. Een gevolg is een bericht, een besluit
   zonder jou of een escalatie, nooit een stille verbetering.
6. Beslissing 1: wat het MDO doet als je niet komt. Beslissing 2: wat de telefoontjes zijn (inhoud) en of opnemen je van
   de IC weghaalt. Beslissing 3: of een gevolg ooit de patiënt mag veranderen (de verpleegkundige die zelf handelt).
7. Beslissing 4: of het OK-spoor zijn OK-oproep (15.2b) als eigen subdoel na ronde 12 bouwt, met dit contract.

## Wat 15.2a wel en niet is

Wel:
- een **taakbrede afspraak voor urgentie, deadline en gevolg** in `packages/scenario/src/dienst.ts`: elk wachtrij-item
  en elke taak kan een urgentie (`hoog`, `middel`, `laag`), een deadline (stap) en een gevolg (wat er gebeurt als de
  deadline verstrijkt zonder dat je het oppakte) dragen. "Oppakken" is per soort vastgelegd (zie T4);
- **escalatie van IC-alarmen**: een alarm dat niet gezien is, wordt na een vaste tijd per prioriteit een telefoontje van
  de verpleegkundige ("Bed 1 belt: SpO2 laag, al 2 minuten"). Daarna, als ook dat niet opgepakt wordt, de achterwacht.
  Het alarm zelf en de patiënt veranderen niet;
- **het MDO met een deadline**: kom je niet binnen de deadline na het begin, dan besluit het panel zonder jou (beslispunt
  1). Het overzicht noemt dat "besloten zonder jou", met de neiging van het panel uit de casus;
- **de telefoon als taak** (`TelefoonTaak`): een telefoontje met begintijd, beller, urgentie, deadline om op te nemen,
  duur van het gesprek, een vraag met keuzes (zoals het MDO), en een gevolg bij niet opnemen. Opnemen zet je focus op de
  telefoon voor de duur van het gesprek (beslispunt 2);
- een **preset D2** (V6, M2 en drie telefoontjes), met een schema dat bij de start weigert wat niet kan;
- het **dienstoverzicht** met per item: ontstaan, deadline, opgepakt, te laat (s) en gevolg, alles uit de dienstlog;
- een **dienstlog met de nieuwe regels** (opnemen, antwoord, gevolg), intern formaat `dsim-dienst-intern/2`; replay.

Niet:
- de OK-oproep als taak (15.2b, OK-spoor, na ronde 12). Wel levert 15.2a in het contract wat die taak nodig heeft:
  urgentie, deadline, gevolg en de punten van V373 die niet van de OK zelf afhangen (zie "15.2b");
- een score of oordeel over je volgorde (15.3). 15.2a legt vast wat 15.3 nodig heeft;
- een gevolg dat de fysiologie raakt (beslispunt 3); de verpleegkundige handelt niet zelf;
- een export of import van een dienst (15.4); `dsim-runlog/1` verandert niet;
- gesprekken met ouders aan de telefoon (ronde 16.3, na 15.2).

## Eerst zelf gekeken (stand `main` `aa950ca`, probe in deze sessie, niet bewaard)

Preset D1 (V6 om 10:45, MDO M2 om 10:50 = 300 s, duur 1800 s), stap voor stap gespeeld met `Dienst` uit
`packages/scenario/src/dienst.ts`:

| Spel | Einde dienst | IC | MDO | Wachtrij |
| --- | --- | --- | --- | --- |
| altijd op de IC, niets doen | tijd verstreken, 1800 | overleden op 1740 s | niet afgerond | 10 alarmen (182 … 1146 s), `mdo_begin` 300 nooit gezien, `ic_einde` 1740 |
| naar het MDO op 300 s, daar blijven, niets op de IC | tijd verstreken, 1800 | overleden op 1740 s | niet afgerond (geen besluit) | 10 items **nooit gezien** (alarmen 360 … 1146 s en `ic_einde`) |
| V6-goed op de IC, MDO nooit | tijd verstreken, 1800 | gestabiliseerd op 833 s | niet afgerond | `mdo_begin` 300 nooit gezien |
| V6-goed, MDO 300–330 met besluit op 320 | alles klaar, 833 | gestabiliseerd 833 s | besloten op 320 | alles gezien |

- **Te laat of nooit heeft nu geen gevolg dat de dienst laat zien.** Wie in het MDO blijft, ziet tien alarmen niet en de
  patiënt overlijdt; de dienst meldt dat alleen als ongezien item. Niemand belt. Het MDO zonder jou is "niet afgerond" en
  heeft geen gevolg; het scherm zegt dat ook (`apps/web/src/sim/dienst.ts:23`: "Te laat komen bij het MDO heeft in deze
  versie nog geen gevolg").
- **Urgentie bestaat alleen als alarmprioriteit** (`WachtrijItem.prioriteit`, uit de tekst "Alarm (hoog)" van de
  runner). Uitslagen, oproepen en het MDO hebben er geen. Er is geen deadline en geen duur.
- **Er is geen telefoon.** De oproepen in de wachtrij komen uit de runner en gaan alleen over collega's die jij belde
  (`oproepTekst`, `dienst.ts:478`) of het reanimatieteam. Niemand belt jou van buiten de IC.
- **Een OK-achtige oproep bestaat al op de IC**: "Re-exploratie aangevraagd: de OK wacht op de chirurg"
  (`packages/scenario/src/runner.ts:1836`). Dat is een gebeurtenis van de IC-casus, geen OK-taak.
- **Het MDO kent een neiging van het panel** (`tendency` in `apps/web/src/mdo/cases.ts`): een besluit zonder jou kan
  daaruit komen zonder nieuwe inhoud.
- **Het taakcontract** (`DienstTaak`: `stap`, `tot`, `einde`, `klaar`) heeft geen urgentie of deadline. "Alles klaar"
  kijkt naar elke taak (R15.1 B5): een telefoontje dat nog gaat, houdt de dienst open.
- **De pieper** speelt als het aantal nieuwe items stijgt (`apps/web/src/screens/Dienst.tsx:63–65`).
- **Geen `dienst.*` in het register**: er zijn nog geen klinische tijden van de dienst.

## Acceptatiecriteria

Testbestanden: `content/test/ronde15-2.test.ts` (kern), `apps/web/src/sim/dienst.test.ts` (web-logica) en het deel
"15.2 dienst" van `e2e/run.mjs`. Elke test is eerst rood op de basis en wordt met een mutatie opnieuw rood (les 6).

| | Criterium | Test | Wat `main` nu geeft |
| --- | --- | --- | --- |
| T1 | **Urgentie en deadline op elk item.** Elk wachtrij-item heeft een urgentie en, waar de soort er een heeft, een deadline (stap). Alarm: urgentie uit de prioriteit, deadline = ontstaan + `dienst.alarm_escalatie_s` per prioriteit (register, placeholder). MDO: deadline = begin + `mdo.deadline_s` uit de preset. Telefoon: uit de preset. Uitslag en `ic_einde`: urgentie laag, geen deadline | `ronde15-2.test.ts` "T1 urgentie en deadline" | alleen de alarmprioriteit |
| T2 | **Alarm-escalatie.** Is een alarm op zijn deadline niet gezien en nog niet voorbij, dan komt er een telefoontje van de verpleegkundige (soort `telefoon`, beller "Verpleegkundige bed 1", tekst met het alarm en hoe lang al), met eigen deadline; blijft ook dat liggen, dan een item "achterwacht ingeschakeld". Een alarm dat vóór de deadline voorbij is of gezien, escaleert niet (beide kanten, les 26; net vóór, op en na de deadline, les 16) | "T2 een alarm dat niemand ziet, wordt doorgebeld" | ongezien blijft ongezien |
| T3 | **Het MDO met een deadline** (beslispunt 1a). Ben je op `begin + mdo.deadline_s` nog niet binnen geweest, dan besluit het panel zonder jou: status `besloten zonder jou`, keuze = de neiging van het panel, stap = de deadline. Daarna kun je niet meer voorleggen; de knop zegt waarom. Ben je binnen geweest maar weggegaan zonder besluit, dan geldt dezelfde deadline voor het besluit (beide gevallen getoetst) | "T3 het MDO besluit zonder jou" | `niet afgerond`, zonder gevolg |
| T4 | **Oppakken is per soort vastgelegd** (les 5, 22): een alarm is opgepakt als je de IC opent (gezien), een telefoontje als je opneemt, het MDO als je binnengaat. "Opgepakt" heet niet "afgehandeld". Het item bewaart de stap van oppakken en hoeveel stappen na de deadline dat was (0 als op tijd) | "T4 oppakken per soort" | alleen `gezien` |
| T5 | **De telefoon als taak.** Een telefoontje gaat over vanaf zijn begintijd tot de deadline. Opnemen (knop in de wachtrij of in de balk) zet de focus op `telefoon` voor `duur_s`; daarna kies je een antwoord uit de keuzes. Het gesprek legt het antwoord één keer vast, met stap en kloktijd. Neem je niet op vóór de deadline, dan het gevolg uit de preset (bijv. "de SEH belt de achterwacht"), zichtbaar als item | "T5 een telefoontje opnemen en beantwoorden" | geen telefoon |
| T6 | **Twee telefoontjes tegelijk**: het tweede gaat over terwijl je aan de lijn bent; het staat in de wachtrij met zijn eigen deadline en loopt die af als het gesprek langer duurt (beslispunt 2a: één lijn). Ophangen vóór de duur om is mag; het antwoord kan dan niet meer (het gesprek is "afgebroken", les 5) | "T6 één lijn: wachten of afbreken" | n.v.t. |
| T7 | **Een gevolg is zichtbaar** (tijdpad: "te laat of nooit uitvoeren heeft een zichtbaar gevolg"; les 25): elk gevolg geeft een item in de wachtrij (met pieper), een regel in de dienstlog en een regel in het dienstoverzicht met ontstaan, deadline, opgepakt en te laat (s) | "T7 elk gevolg staat in wachtrij, log en overzicht" | geen gevolgen |
| T8 | **De patiënt verandert niet** (beslispunt 3a; les 17 en 27). De IC-taak in D1 en D2 geeft dezelfde uitkomsthash (vanaf stap 0) en volledige toestand als `playScript` met dezelfde handelingen, ook als alarmen escaleren en telefoontjes je wegroepen. `ENGINE_VERSION` blijft 0.6.0; geen runner-log-regel erbij | "T8 escalatie raakt de patiënt niet" | n.v.t. |
| T9 | **Geen stille veiligheid** (CLAUDE.md, "Eerlijk labelen"): een item dat zijn deadline passeert zonder dat er een gevolg gemodelleerd is (uitslag, `ic_einde`), toont geen "op tijd" of groen; het overzicht zegt "geen deadline in dit model". Het scherm noemt wat niet gemodelleerd is: de verpleegkundige handelt niet zelf, de achterwacht komt niet aan bed | "T9 eerlijk over wat geen gevolg heeft" en e2e | zin "nog geen gevolg" |
| T10 | **Replay en beeldsnelheid** (les 2, 30, 32). Een dienstlog van D2 met opnemen, antwoorden, ophangen en wisselen speelt exact na (wachtrij met alle stappen, MDO-status, antwoorden, gevolgen). Dezelfde handelingen bij brokken van 1/10, 1/60, 1/144 s en onregelmatig geven dezelfde dienst. Een deadline en een oppakken in dezelfde stap: oppakken gaat vóór (vastgelegd en getoetst in beide volgordes van invoer) | "T10 replay en beeldreeks met deadlines" | 15.1 zonder deadlines |
| T11 | **Stilstand** (les 21): staat de klok stil (overdracht, SBAR, interpretatie, pauze), dan verloopt geen deadline en gaat geen telefoon over; de deadline schuift niet (het is een stap op de dienstklok, die stilstaat) | "T11 geen deadline verloopt bij stilstand" | n.v.t. |
| T12 | **Einde** (les 39): "alles klaar" wacht ook op een telefoontje dat nog overgaat of aan de lijn is; een telefoontje dat bij het einde van de dienst nog niet beantwoord is, heet "niet beantwoord" (niet "gemist" of leeg) | "T12 einde over alle taken" | 15.1: IC en MDO |
| T13 | **Een preset die niet kan, start niet** (les 11): een telefoontje buiten de dienst, een deadline ≤ 0, een duur ≤ 0, een gesprek dat langer duurt dan de dienst, of een keuze-lijst zonder keuzes geeft een fout met het veld. D1 blijft geldig en speelt als in 15.1 (D1-tests ongewijzigd) | "T13 schema van D2" | D1-schema |
| T14 | **Wat het overzicht toont, komt uit de log** (les 1, 28): elk tijdstip is een stap uit de log, omgezet met `runner.clock`; "te laat" is opgepakt − deadline in stappen × dt, niet opnieuw gemeten | `dienst.test.ts` "T14 overzicht met deadlines uit de log" | n.v.t. |
| T15 | **Op het scherm** (les 19, 25, 30): start D2, ga om 10:50 naar het MDO en blijf; het SpO2-alarm escaleert tot een telefoontje van bed 1 (wachtrij, pieper); neem op, hang op, ga naar de IC; laat het telefoontje van de SEH overgaan tot zijn deadline; het overzicht toont beide gevolgen en "besloten zonder jou" of jouw besluit. Testhaak `dsim.dienst.stappen`, klok stil vóór controles. De zin "nog geen gevolg" is weg; de nieuwe eerlijke zin (T9) staat in beeld | `e2e/run.mjs` "15.2 dienst" | 15.1-blok |

## Stand na de bouw van 15.2a (17 december 2026)

T1–T15 gebouwd en getoetst op `claude/project-thread-agb6a3` (vanaf `main` 3cad160). Tests: `content/test/ronde15-2.test.ts`,
het deel "T9" en "T14" van `apps/web/src/sim/dienst.test.ts` en het blok "15.2 dienst" van `e2e/run.mjs`. Na de blinde
tegenlezing kwamen er tests bij voor zes bevindingen (verslag, deel 15.2a). Vastgelegd: A507–A509, V374–V376. De
15.1-tests van D1 zijn ongewijzigd groen; D1 kent nu ook de escalatie van alarmen (T8), het MDO van D1 heeft geen
deadline. V373 punten 3, 4 en 6 blijven voor het OK-spoor; punt 5 is getoetst.

## 15.2b — de OK-oproep (OK-spoor, na ronde 12): wat 15.2a levert

15.2a schrijft geen OK-code. Het contract krijgt wat de OK-taak nodig heeft en wat niet van de OK afhangt:
- urgentie, deadline en gevolg op een taak en haar items (T1, T4, T7), ook voor een extra taak (zoals de proeftaak);
- V373 punt 5 (de OK-stap als geheel getal vanaf de dienststap van haar begin) wordt in de proeftaak getoetst;
- V373 punten 3, 4 en 6 (plafond tegenover D9, stilstand en weggaan voor de hand, de OK in de dienstlog) blijven voor het
  OK-spoor; het formaatbesluit van punt 6 valt met 15.4.

## Vooraf door experts vast te leggen (15.2)

Tot er antwoord is, zijn het aannames (A507 en verder), placeholder.

1. **Na hoeveel tijd een verpleegkundige een alarm doorbelt** als de dienstdoende niet komt, per prioriteit, en wanneer
   de achterwacht gebeld wordt. Voorstel (eigen modelkeuze, geen bron gecontroleerd): hoog 60 s, middel 180 s, laag
   geen escalatie; achterwacht na nog eens dezelfde tijd. In het register als `dienst.*`, placeholder.
2. **Welke telefoontjes een dienstdoende op de kinder-cardio-IC overdag krijgt**, met hun urgentie en hoe lang je mag
   wachten met opnemen (SEH-consult, afdeling, lab met een kritieke waarde, OK-coördinator).
3. **Hoe lang een MDO op de dienstdoende wacht** voor het zonder hem besluit, en of het dan besluit of uitstelt.

## Beslispunten (15.2)

1. **Wat het MDO doet als je niet komt.**
   - a (voorstel): na `mdo.deadline_s` (preset, D2: 600 s) besluit het panel zonder jou, met de neiging van het panel
     uit de casus. Het overzicht zegt "besloten zonder jou".
   - b: het MDO wordt uitgesteld (status "uitgesteld"), zonder besluit.
   - Zonder keuze: a.
2. **De telefoon: inhoud en wat opnemen kost.**
   - a (voorstel): drie fictieve telefoontjes in D2 (SEH vraagt advies over een kind met een souffle en lage saturatie;
     de afdeling meldt veel drainproductie bij een patiënt van gisteren; het lab belt een kritiek kalium van de
     IC-patiënt (alleen een bericht: het model van V6 heeft geen kalium)), elk met twee of drie antwoorden zoals het
     MDO. Opnemen zet je focus op de telefoon voor de duur; je ziet de IC niet zolang je belt. Eén lijn.
   - b: telefoontjes zonder vraag (alleen opnemen of niet); opnemen kost geen klok-tijd.
   - Zonder keuze: a. De teksten zijn placeholder tot een clinicus ze leest (vraag 2).
3. **Mag een gevolg de patiënt veranderen?**
   - a (voorstel): nee. Een gevolg is een bericht, een besluit zonder jou of een escalatie. De IC-patiënt blijft bit voor
     bit gelijk (T8); het scherm zegt dat de verpleegkundige niet zelf handelt.
   - b: ja, de verpleegkundige grijpt in bij een geëscaleerd alarm (bijv. zuurstof hoger). Dat vraagt een
     verpleegkundigemodel, een nieuwe modelversie (les 27) en raakt de nulmetingen van 6b-A.
   - Zonder keuze: a.
4. **De OK-oproep (15.2b).**
   - a (voorstel): eigen subdoel van het OK-spoor na ronde 12, met het contract van 15.2a; 15.2a wacht er niet op.
   - b: 15.2 is pas af als ook de OK-oproep er is; 15.3 wacht dan op ronde 12.
   - Zonder keuze: a.

## Kleine keuzes, door de bouwer gemaakt (15.2)

| Keuze | Reden |
| --- | --- |
| Reviewtype R2 | Dienstkern in `packages/scenario` en een nieuw intern logformaat; geen nieuw fysiologisch model |
| Escalatietijden in het register (`dienst.alarm_escalatie_s` per prioriteit, `dienst.achterwacht_s`), placeholder | Klinische tijden horen in het register; deadlines van telefoontjes en MDO zijn inhoud van de preset, zoals tijden in een scenario |
| Intern logformaat `dsim-dienst-intern/2`; een log van /1 wordt bij replay geweigerd met een melding | Er is geen export (15.4); /1 bestond alleen in het geheugen |
| D1 blijft ongewijzigd; D2 is nieuw | Bestaande 15.1-tests en e2e blijven gelden |
| Oppakken gaat vóór een deadline in dezelfde stap | Eén vaste volgorde, getoetst in beide volgordes van invoer (T10, les 32) |
| Een escalatie is een `telefoon`-item van de verpleegkundige, dezelfde soort als een telefoontje van buiten | Eén manier van opnemen, één regel voor het overzicht |
| De telefoon staat in de dienst, niet in de runner | De IC-casus blijft los speelbaar en bit voor bit gelijk (T8) |
| Nummers: A507–A509, V374–V379 (blok ronde 15); daarna een nieuw blok via het overleg | Blok van ronde 15 |

# 15.3 — Presets en een score op prioriteren (criteria, nog niet gebouwd)

Opgesteld 27 december 2026 op `ronde-15-3-criteria` (vanaf `main` `1b40628`; 15.1 en 15.2a met het herstel van R15.2a
staan erin). Er is nog niets gebouwd.

## Samenvatting 15.3 (voor de gebruiker)

1. Wat er komt: na de dienst zie je per **keuzemoment** (twee dingen vragen je tegelijk) wat jij eerst deed en wat een
   ervaren collega eerst zou doen. Meerdere volgordes kunnen goed zijn.
2. Belangrijkste vondst: "op tijd opgepakt" is geen goede maat. Wie steeds één seconde langs het bed gaat en niets doet,
   pakt in D2 12 van de 12 items op tijd op, terwijl de patiënt overlijdt. De score telt daarom wat je **deed**.
3. Een volgorde wijkt pas af als wat voorging daardoor te laat kwam. Een kort telefoontje eerst mag dus.
4. Je ziet twee tellingen, volgorde en opvolging, naast de score van de IC-patiënt. Nog geen totaal: dat is 15.4.
5. Nieuwe preset **D3**, een avonddienst met een kind (K7) en vier telefoontjes die elkaar in de weg zitten. In D2 komt
   een goede speler soms geen enkel keuzemoment tegen.
6. De collega krijgt een korte vragenlijst (9 vragen voor D2, 10 voor D3), zonder onze antwoorden erbij.
7. Beslissing 1: bouwen met een proefreferentie van de bouwer, of wachten op de collega.
8. Beslissing 2: of D3 de nachtdienst en de OK-dag uit de specificatie voorlopig vervangt.
9. Beslissing 3: of 15.3 vóór de leercurven (ronde 14) mag.

## Wat 15.3 wel en niet is

Begrippen, zoals de code ze gebruikt:
- **Vraag**: iets wat op dit moment jouw aandacht vraagt. Er zijn er vier soorten:
  - `ic:hoog` en `ic:middel`: er klinkt een alarm van die prioriteit, ook als je het al zag, en je hebt sinds het begin
    ervan niets aan het bed gedaan, of je laatste handeling is langer geleden dan de escalatietijd van die prioriteit
    (`dienst.alarm_escalatie_hoog_s` of `_middel_s`). Het telefoontje van de verpleegkundige hoort bij deze vraag;
  - `mdo`: van het begin tot het besluit;
  - `tel:<id>`: van het overgaan tot het antwoord of het gevolg;
  - `taak:<id>`: een melding van een extra taak (de OK-oproep van 15.2b).
- **Bediend**: aan het bed een handeling gedaan (een aanwijzing vragen telt niet), het MDO een voorstel voorgelegd, een
  telefoontje beantwoord. Dit is iets anders dan "opgepakt" uit 15.2 (T4), dat blijft zoals het is.
- **Paar**: twee vragen die op dezelfde stap open zijn. Een keuzemoment is de stap waarop een paar ontstaat.
- **Referentie**: per paar "eerst A", "eerst B" of "beide goed", en bij een voorkeur hoe lang A mag wachten.

Wel:
- een **referentie per preset** als data (`content/diensten/referentie/`), met een schema, versie en herkomst;
- de **score op prioriteren** in `packages/scoring`, zonder DOM, uit de dienst en de dienstlog;
- een **vragenlijst** voor de collega, gemaakt uit de preset, en het inlezen van de antwoorden als referentie;
- een blok **"Jouw volgorde"** in het dienstoverzicht, alleen na het einde van de dienst;
- **preset D3** (K7, 18:05, 1500 s) zonder MDO; het MDO wordt in het schema van de dienst optioneel.

Niet:
- een totaalcijfer van de dienst, export of import, en onderbrekingen op willekeurige tijden (seed): 15.4;
- bewaren over pogingen heen en een leercurve: ronde 14;
- een oordeel over de inhoud van je antwoord aan de telefoon of je voorstel aan het MDO;
- een elektieve OK-dag: die wacht op de OK-oproep (15.2b);
- iets aan de fysiologie, de score van de IC-casus, of D1 en D2 zelf. D1 krijgt geen referentie.

## Eerst zelf gekeken (stand `main` `1b40628`, probe in deze sessie, niet bewaard)

Gespeeld met `Dienst`, het voorbeeldspel `V6-goed` of `K7-goed` en `scoreRun`. "Op tijd" is `teLaat === 0` van de items
met een deadline. De laatste twee kolommen komen uit een proef van de regel hierboven, met de proefreferentie van de
bouwer (onder "Vooraf door experts vast te leggen").

| D2, speelwijze | IC-patiënt (score) | Op tijd (nu) | Volgorde (proef) | Opvolging (proef) |
| --- | --- | --- | --- | --- |
| niets doen, aan het bed blijven | overleden 1740 s (12,5) | 8 van 12 | 0 van 6 | 0 van 4 |
| wippen: elke 30 s één stap bij het bed, niets doen, alles opnemen, MDO op 310 s | overleden 1740 s (12,5) | **12 van 12** | **0 van 4** | 4 van 4 |
| hetzelfde, met elke keer één onderzoek | overleden 1740 s (12,5) | 12 van 12 | 2 van 2 | 4 van 4 |
| vanaf 300 s in het MDO blijven, niets doen | overleden 1740 s (12,5) | 2 van 19 | 0 van 6 | 0 van 4 |
| eerst het MDO tot 640 s, daarna pas de IC | tijd verstreken 1500 s (53,4) | 7 van 10 | 1 van 6 | 4 van 4 |
| goed op de IC, de rest negeren | gestabiliseerd 833 s (100) | 2 van 6 | 1 van 2 | 0 van 4 |
| goed op de IC, telefoon meteen, MDO na 840 s | gestabiliseerd 833 s (100) | 6 van 6 | 2 van 2 | 4 van 4 |
| goed op de IC, telefoon meteen, MDO op 600–640 s | gestabiliseerd 833 s (100) | 6 van 6 | 2 van 2 | 4 van 4 |
| goed op de IC, telefoon meteen, MDO op 300–330 s | gestabiliseerd 833 s (100) | 6 van 6 | **geen paar** | 4 van 4 |

- **"Opgepakt" meet aanwezigheid.** `markeerGezien` (`packages/scenario/src/dienst.ts`) zet elk IC-item op opgepakt
  zodra de IC open is. Een score op `teLaat` beloont wippen.
- **Een gezien alarm verdwijnt uit de wachtrij, het probleem niet.** In V6 zonder behandeling loopt SpO2 laag van 182 tot
  360 s en SpO2 kritisch laag van 360 tot 1145 s. Beide zijn meteen opgepakt als je bij het bed staat; ga je daarna weg,
  dan komt er geen nieuw item en geen telefoontje. De score kan dus niet alleen naar open items kijken.
- **Eén gat blijft**: wie bij elk bezoek één onderzoek doet en verder niets, krijgt een goede volgorde. Daarom staat de
  score van de IC-patiënt (hier 12,5) er altijd naast (P11).
- **D2 heeft weinig keuzemomenten.** Bij goed spel eindigt V6 op 833 s, vóór het lab (900 s) en de afdeling (1200 s). De
  telefoontjes overlappen elkaar niet. Een goede speler ziet nul tot twee paren.
- **De patiënt moet ook bij goed spel blijven vragen.** Alarmen (hoog of middel) bij goed spel, los gespeeld:

  | Casus | Klok | Einde goed spel | Alarmen bij goed spel |
  | --- | --- | --- | --- |
  | V1, V2 | 02:08, 21:15 | 1009 s, 1119 s | geen |
  | V3 | 21:35 | 964 s | MAP laag 144–816 s, hartfrequentie hoog 224–705 s |
  | V8 | 03:12 | 419 s | 46–78 s |
  | K1 | 03:10 | 488 s | 52–348 s, etCO2 laag vanaf 252 s |
  | K7 | 18:05 | 779 s | vanaf 46 s tot het einde, steeds minstens één |

- **Een dienst zonder MDO start niet**: `DienstFout` "mdo: Required". Een MDO-bespreking om 18:05 of 's nachts klopt niet.
- **Proef van D3** (K7; OK-coördinator op 100 s, SEH op 130 s, afdeling op 400 s, lab op 430 s; het MDO in de laatste
  seconde, omdat het nu verplicht is):

  | D3, speelwijze | IC-score | Volgorde (proef) | Telefoontjes beantwoord |
  | --- | --- | --- | --- |
  | goed aan het bed, dringendste telefoontje na 5 s | 94 | 3 van 3 | 4 van 4 |
  | goed aan het bed, dringendste telefoontje na 35 s | 100 | 3 van 3 | 4 van 4 |
  | goed aan het bed, minst dringende telefoontje eerst | 100 | 3 van 3 | 4 van 4 |
  | goed aan het bed, telefoon negeren | 100 | 1 van 3 | 0 van 4 |
  | alleen de telefoon, niets aan het bed | 16 | 2 van 6 | 4 van 4 |
  | niets | 16 | 0 van 6 | 0 van 4 |

  De laatste twee rijen zijn zonder het paar met het MDO van de laatste seconde geteld (met: 2 en 0 van 7). Drie
  verschillende goede volgordes tellen alle drie als goed: de korte telefoontjes laten niets te laat komen.
- **Het scherm zegt nu** "Een score op je volgorde komt later (15.3)." (`dienstLabel`, `apps/web/src/sim/dienst.ts`).
- **Ronde 14 is niet nodig.** Alles wat de score nodig heeft (alarmen met begin en einde, handelingen, gesprekken, besluit)
  staat al in `Dienst.wachtrij` en `Dienst.log`.

## Acceptatiecriteria

Testbestanden: `content/test/ronde15-3.test.ts` (kern, score, referentie, vragenlijst), `apps/web/src/sim/dienst.test.ts`
(web-logica) en het deel "15.3 dienst" van `e2e/run.mjs`. Elke test is eerst rood op de basis en wordt met een mutatie
opnieuw rood (les 6).

| | Criterium | Test | Wat `main` nu geeft |
| --- | --- | --- | --- |
| P1 | **Vragen volgen de toestand, niet de wachtrij.** De IC-vraag begint en eindigt zoals hierboven beschreven: bij het begin van het alarm, na een handeling dicht, na de escalatietijd zonder nieuwe handeling weer open (net vóór, op en net na die tijd, les 16), een niveau hoger is meteen een nieuwe vraag, en dicht zodra het alarm stopt of de casus eindigt (les 15) | `ronde15-3.test.ts` "P1 wanneer het bed iets vraagt" | een gezien alarm vraagt niets meer |
| P2 | **Bediend is iets doen** (les 5). Naar het bed gaan zonder handeling, een aanwijzing vragen, het MDO binnengaan zonder voorstel en ophangen zonder antwoord bedienen niets. De speelwijze "wippen" uit de tabel krijgt in D2 0 paren die passen, terwijl alle 12 items op tijd zijn opgepakt | "P2 wippen is geen prioriteren" | 12 van 12 op tijd |
| P3 | **Wanneer een paar past.** Bij "eerst A, wachten w" past het paar als A bediend is en óf uiterlijk w na het ontstaan van het paar is bediend (een telefoontje: opgenomen, en daarna beantwoord), óf vóór B is bediend. Stopt het alarm van A vanzelf binnen w, dan vervalt het moment. Net vóór, op en net na w (les 16); beide in één stap: de volgorde in de dienstlog telt (les 32) | "P3 een volgorde wijkt pas af als wat voorging te laat kwam" | n.v.t. |
| P4 | **Meerdere goede volgordes** (tijdpad). De drie goede speelwijzen van D3 uit de tabel krijgen alle drie elk paar passend, met verschillende volgordes in de dienstlog. "Beide goed" telt niet mee in de noemer en heet "beide volgordes goed" | "P4 drie volgordes, alle drie goed" | n.v.t. |
| P5 | **De score onderscheidt.** Alle speelwijzen uit de twee tabellen staan als vaste test met hun aantallen; niets doen past nergens; goed spel dat de telefoon negeert past minder vaak dan goed spel dat opneemt. Eén paar telt één keer per dienst, hoe vaak het ook terugkomt; één keer afwijken is afwijken | "P5 de speelwijzen uit de probe" | n.v.t. |
| P6 | **Niet beoordeeld is geen goedkeuring** (les 43). Een paar dat niet in de referentie staat (ook een melding van een extra taak), of waarbij de dienst eindigt terwijl A nog binnen w zou kunnen komen, heet "niet beoordeeld", met de reden. Zonder paar met een voorkeur is de volgorde "geen keuzemoment", nooit 100 % of 0 % (D2 met het MDO op 300–330 s) | "P6 niet beoordeeld en geen keuzemoment" | n.v.t. |
| P7 | **Opvolging**: hoeveel telefoontjes, MDO en meldingen van een extra taak zijn bediend, van hoeveel die zich aandienden. Een item dat door het einde van de dienst nog niet te laat was, telt niet mee. Het bed telt hier niet mee; dat doet de IC-score | "P7 opvolging" | alleen per item in het overzicht |
| P8 | **De referentie is data met herkomst.** Per paar: voorkeur, wachttijd in seconden, reden, en van wie ("bouwer" of een pseudoniem, functie en datum), plus versie en `validation_status`. Een referentie met een onbekend id, een dubbel of omgekeerd dubbel paar, een kring (A voor B, B voor C, C voor A) of een niet-positieve wachttijd wordt geweigerd met het veld (les 11). Elk paar waarvan de tijden in de preset elkaar kunnen overlappen, staat erin | "P8 schema van de referentie" | n.v.t. |
| P9 | **De vragenlijst stuurt niet.** `docs/kalibratie/R15-3-prioriteren.md` wordt gemaakt uit de preset: per paar de situatie in gewone woorden, de keuzes "eerst A", "eerst B", "maakt niet uit" en "hoe lang mag de ander wachten". Geen antwoord van de bouwer erin, wel één zin dat het om een fictieve dienst gaat. Een test faalt als de lijst niet meer bij de preset past. D2 geeft 9 vragen, D3 10 | "P9 vragenlijst uit de preset" | n.v.t. |
| P10 | **Meer dan één collega.** Verschillen twee collega's over een paar, dan wordt het "beide goed"; zijn ze het eens over de voorkeur, dan geldt de langste wachttijd. De losse antwoorden blijven bewaard | "P10 twee collega's" | n.v.t. |
| P11 | **Het blok "Jouw volgorde"** (les 1, 25 en 28): na het einde per paar de kloktijd, wat er tegelijk vroeg, wat jij eerst deed en na hoeveel seconden, wat de referentie zegt en waarom. Daarboven de twee tellingen en de score van de IC-patiënt, met de zin dat de volgorde niets zegt over de behandeling. Elk tijdstip komt uit de dienst, omgezet met `runner.clock` | `dienst.test.ts` "P11 jouw volgorde" en e2e | zin "komt later (15.3)" |
| P12 | **Tijdens de dienst geen hint.** Zolang de dienst loopt, toont het overzicht geen referentie, oordeel of telling, en het blok staat niet verborgen in de pagina. De tekst na afloop noemt geen blinde term van de casus voordat de IC-debrief dat doet (D12) | `dienst.test.ts` "P12 geen hint" en e2e | n.v.t. |
| P13 | **Eerlijk over de referentie.** Zolang één gebruikt paar van de bouwer komt, staat er "Proefreferentie van de bouwer, niet door een clinicus opgesteld" boven het blok. De uitslag bewaart id en versie van de referentie (les 55). Woorden: "past bij de referentie" en "wijkt af", nooit "goed" of "fout" als feit | `dienst.test.ts` "P13 herkomst in beeld" | n.v.t. |
| P14 | **Een dienst zonder MDO.** Zonder `mdo` in de preset: geen MDO in balk, wachtrij, overdracht, overzicht of einde; "alles klaar" wacht er niet op (les 39); naar het MDO gaan kan niet. D1 en D2 geven dezelfde dienstlog en uitkomsthash als op `main` | `ronde15-3.test.ts` "P14 dienst zonder MDO" | "mdo: Required" |
| P15 | **D3 dwingt keuzes af.** Bij elke goede speelwijze uit de tabel ten minste drie paren met een voorkeur, bij niets doen ten minste zes. Geen telefoontje spreekt de casus tegen: gaat het over de patiënt van box 4, dan bestaat de waarde in het model, anders gaat het over een andere patiënt | "P15 keuzemomenten in D3" | D2: nul tot twee |
| P16 | **Replay en beeldsnelheid** (les 2 en 30). De score van een nagespeelde dienst is gelijk aan die van het origineel, ook bij brokken van 1/10, 1/60 en 1/144 s en een onregelmatige reeks. De score leest alleen en verandert niets aan dienst, log of patiënt; `ENGINE_VERSION` blijft 0.6.0 | "P16 zelfde dienst, zelfde score" | n.v.t. |
| P17 | **Op het scherm** (les 19, 25 en 30): kies D3 in de IC-lijst, speel met de testhaak en de klok stil een dienst met één afwijkend en één passend paar, open het overzicht tijdens de dienst (geen oordeel) en na het einde (het blok, met dezelfde aantallen als de kern). De oude zin over 15.3 is weg | `e2e/run.mjs` "15.3 dienst" | n.v.t. |

## Vooraf door experts vast te leggen (15.3)

Tot er antwoord is, zijn het aannames (A533 en verder), placeholder; vragen vanaf V341.

1. **De referentie zelf**: per paar wat voorgaat en hoe lang het mag wachten, via de vragenlijst van P9. Tot dan de
   proefreferentie van de bouwer (eigen modelkeuze, geen bron gecontroleerd, vertrouwen laag):

   | Eerst | Boven | Mag wachten |
   | --- | --- | --- |
   | alarm hoog | MDO en elk telefoontje | 60 s |
   | alarm middel | MDO, afdeling, OK-coördinator | 180 s |
   | SEH | MDO, OK-coördinator | 90 s |
   | lab | afdeling | 120 s |
   | beide goed: alarm middel met SEH, alarm middel met lab | | |

   De wachttijden zijn de escalatietijden uit het register en de tijd dat het telefoontje overgaat; geen nieuwe getallen.
2. **Wanneer het bed genoeg aandacht kreeg.** Nu één handeling, geldig voor de escalatietijd. Hoort een kort onderzoek
   zonder behandeling daar ook bij?
3. **Of de avond van D3 herkenbaar is**: een kind van 7,5 kg na hartchirurgie, met binnen zes minuten de OK-coördinator, de
   SEH, de afdeling en het lab aan de telefoon.

## Beslispunten (15.3)

1. **Bouwen met een proefreferentie, of wachten op de collega?**
   - a (voorstel): bouwen met de proefreferentie hierboven, zichtbaar als "proefreferentie van de bouwer". De vragenlijst
     komt mee, zodat jij hem kunt uitzetten. 15.3 is pas af volgens het tijdpad als er één collega heeft geantwoord.
   - b: eerst de vragenlijst, dan pas bouwen. Dan ligt 15.3, en daarmee 15.4, stil tot er antwoord is.
   - Zonder keuze: a.
2. **Welke preset erbij komt.** De specificatie noemt een nachtdienst, een elektieve OK-dag en een gemengde dag.
   - a (voorstel): nu alleen D3, een avonddienst met K7. Bij goed spel zwijgen de alarmen van de nachtcasussen V1 en V2, en
     V8 en K1 zijn binnen negen minuten klaar; dan valt er weinig te kiezen. De OK-dag volgt na de OK-oproep (15.2b), de
     gemengde dag is 15.4.
   - b: ook een nachtdienst met V1 (02:08), waarin alleen de telefoontjes met elkaar concurreren.
   - Zonder keuze: a.
3. **Volgorde in het tijdpad.** Het tijdpad zet ronde 15 na ronde 14 (leercurven).
   - a (voorstel): 15.3 vóór ronde 14, na het herstel van review R18 (#122, blokkerend). 15.3 gebruikt niets uit ronde 14;
     ronde 14 kan deze score later meenemen.
   - b: eerst ronde 14.
   - Zonder keuze: b, zoals het tijdpad nu zegt.

## Kleine keuzes, door de bouwer gemaakt (15.3)

| Keuze | Reden |
| --- | --- |
| Reviewtype R2 | Raakt `packages/scoring` en de dienstkern; geen nieuw fysiologisch model |
| Voorkeuren per paar in plaats van een lijst met goede volgordes | Een collega kan een paar beantwoorden; elke volgorde die aan de paren voldoet, is vanzelf goed |
| Elke handeling aan het bed telt als bedienen, ook een onderzoek | Of het de juiste handeling was, beoordeelt de IC-score al; die staat ernaast (P11) |
| Twee tellingen ("3 van 3"), geen percentage of totaal | Met twee tot zes paren is een percentage schijnnauwkeurig; het totaal is 15.4 |
| Wachttijden staan in de referentie, niet in het register | Ze horen bij een paar in een preset, zoals de deadlines van telefoontjes; het register houdt de escalatietijden |
| De proefreferentie leest haar wachttijden uit het register en de preset | Geen tweede plek met dezelfde getallen (les 45) |
| D1 krijgt geen referentie | D1 is de proef van de klok; het overzicht zegt "geen referentie voor deze dienst" |
| `mdo` optioneel; het logformaat blijft `dsim-dienst-intern/2` | Een bestaande log speelt hetzelfde na (P14); er is nog geen export |
| Een derde knop in de IC-lijst voor D3 | Past bij D1 en D2; een eigen keuzescherm voor diensten kan met 15.4 |
| Nummers: A533–A549 en V341–V348 | Vrij in het blok van ronde 15 |
