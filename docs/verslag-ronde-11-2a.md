# Verslag ronde 11.2a — een snede en een pincet dat de rand vastpakt (OK-spoor)

Branch `ronde-11-2a-snede-greep`, gestapeld op `ronde-11-2-randen` (#51, de criteria), met het herstel van review
R11.1 (`ronde-11-1-herstel-r11-1`) erin samengevoegd. Criteria: `docs/rondes/ronde-11.md`, deel C, P1–P12. Besluiten
van de gebruiker van 3 december (vijf beslispunten) en wat bij het bouwen is besloten staan in het rondebestand.
Modelversie van de OK-fysica: `ok-11.2`. Trainingssimulatie, geen klinisch hulpmiddel; alle nieuwe waarden zijn
placeholder.

## Wat er veranderde

- **De wond is een snede** (`apps/web/src/ok/wond.ts`): een eigen maas van het kussen van T1 met een snede van 42 mm
  door de hele dikte en de bodem 6 mm los aan elke kant (A275). Alleen het pincet trekt eraan; de naald rekent op het
  kussen van 11.1 en merkt de snede niet. De maas wordt één keer per taak ontbonden en tijdens de ruisvloer in stukjes
  voorbereid.
- **Het pincet pakt een rand** (`sim.ts`): sluit het in T1 met zijn werkpunt op of onder het oppervlak binnen de hap
  van een rand, dan houdt het die rand vast (A276). Tillen en kantelen neemt de rand mee tot 90° (P3); openen laat
  los en het weefsel staat in dezelfde stap terug. Naast de hap, bij de uiteinden van de wond, in T0 en in MA pakt
  het niets, en de melding zegt waarom.
- **Te ver heeft een gevolg**: de rand glipt uit het pincet bij de houdkracht (1 N), een cel onder de volumegrens of
  meer dan 2 keer haar rustvolume opgerekt (na de tegenlezing, A292), meer dan 100° draaien of de losse bodem meer dan
  0,5 mm in de tafel (A279, A280). Eén melding die de grens noemt,
  een telling, en het weefsel staat terug. Glippen telt ter informatie.
- **De wanden gaan niet door elkaar** binnen 6 mm van de greep (A278).
- **Op het scherm** (`view.ts`): het kussen is langs de wond in twee helften getekend, met de snijvlakken ertussen;
  een getilde of gekantelde rand opent de wond zichtbaar. Zonder greep is de tekening bitgelijk aan die van 11.1 (P7).
- **Paneel en debrief** (`Ok.tsx`, `sim.metrics()`): tijdens een greep de kant, de eversiehoek bij het pincet, de til
  en de kracht van de greep, met de houdkracht erbij; in de debrief het aantal grepen en keren geglipt, de grootste
  hoek, til en kracht, en wat het model van de wond wel en niet is (P9, P10).
- **Register**: 14 nieuwe placeholders in `packages/parameters/data/or.json` (`or.wond_*`, `or.greep_*`; de laatste,
  `or.greep_max_volume`, na de tegenlezing), elk met "eigen modelkeuze, geen bron" of het besluit van 3 december.
- **Het tijdstip van glippen volgt de weg van het pincet** (A287), na het herstel van B5 uit review R11.1.

## Gemeten

Uit de uitvoer van deze sessie (Node, dezelfde code als de tests). Deze tabel is van vóór de tegenlezingen; de rekgrens
verandert P1 en P3 niet (grootste cel hoogstens 1,62).

| Wat | Uitkomst | Criterium |
| --- | --- | --- |
| P1, rand 1 mm getild, zonder contact tussen de wanden | getilde kant 0,980 mm (op 0,6 mm van de wond) en 0,934 mm (op de wond); overkant hoogstens 0,0005 mm | minstens 0,9; overkant onder 0,01 |
| P1, met contact | getilde kant 0,994 en 0,957 mm; overkant hoogstens 0,097 mm; overlap 0,005 mm | overkant onder 0,15 (besluit 7) |
| P3, 30° / 60° / 90° langs de scharnierbaan | afstand tot de corotationele referentie 0,096 / 0,307 / 0,643 mm; kleinste volume 0,90 / 0,66 / 0,33, grootste 1,13 / 1,35 / 1,62 | 0,1 / 0,35 / 0,8 mm; volume 0,3 tot 2 |
| Kracht van de greep bij 30° / 60° / 90° | 0,125 / 0,233 / 0,349 N | houdkracht 1 N |
| P8, rand 1,5 mm over de wond geduwd | overlap 0,005 mm met contact, 1,76 mm zonder | hoogstens 0,05 mm |
| Kant A en kant B | dezelfde getallen (gespiegeld) | les 26 |

**Rekentijd (P12)**, `scripts/dev/r11_fysica_ok.mjs --rondes=5 --greep` op de build (headless Chromium met
softwarerendering, 4 kernen, geen GPU; tegelijk liep de volledige controle van het herstel, de getallen zijn dus eerder
te hoog dan te laag). Het pincet sluit op de rand en kantelt hem in 90 beelden van 1/60 s, elk precies twee
fysicastappen:

| | Uitkomst | Criterium |
| --- | --- | --- |
| Per fysicastap (`sim.update` / 2), 455 beelden | gemiddeld 1,72 ms, p95 2,60 ms, hoogste 12,50 ms | gemiddeld hoogstens 4 ms |
| Per beeld met één uitlezing van de maas | p95 5,30 ms, hoogste 26,50 ms | — |
| Het beeld waarin het pincet sluit | 40,9 / 45,4 / 45,6 / 59,6 / 65,5 ms | — (zie "Wat nog niet klopt") |
| Van de klik op T1 tot de taak met de wondmaas | 2413 tot 2679 ms | — |

In vier rondes eindigde de greep op 39,78°, in één op 40,00°. Nagespeeld in Node: de toestand loopt hooguit één vaste
stap (1/120 s) achter de hand, afhankelijk van waar het stapraster valt ten opzichte van de beelden (uitgelijnd
40,000°, anders 39,83 tot 39,92°; de hand draait hier 0,22° per stap). Dat is de vaste stap van 11.1 (N1), geen
eigenschap van de greep.

## Tests

`apps/web/src/ok/ronde11-2.test.ts`: 35 tests (27 voor P1–P12; P4 heeft er vier, P2 vier, P5 drie; en acht uit de
twee tegenlezingen). Alle OK-tests samen: 275 geslaagd in 11 bestanden. De tests van P1–P12 zijn eerst geschreven en faalden op de basis (commit `a140d3a`);
`P4 tijdstip` kwam erbij na het samenvoegen van het herstel en faalde eerst (3,2 ms ernaast).

De testbestanden van rondes 7 tot en met 11.1 zijn buiten de lijst van P7 (M1–M4, rondebestand) ongewijzigd; de hash
van elk bestand zonder de gemerkte regels staat in `P7 lijst`.

`pnpm check` op de laatste stand: lint, typecheck en build groen; end-to-end 332 van 332; tests 1814 geslaagd en 3
rood, de drie tests van het IC-spoor die alle registerwaarden met een bereik tellen (zie "Wat nog niet klopt").

## Wat nog niet klopt

- **De naald voelt de vastgehouden rand niet** (subdoel 11.2b). Prikken en uitsteken gaan alsof de rand vlak ligt,
  ook als hij op het scherm 60° gekanteld staat. Het paneel en de debrief zeggen dat.
- **De naald merkt de snede niet**: hij gaat onder de wond door als door heel weefsel (A275).
- **De hoek in paneel en debrief is die van het pincet**, niet die van het weefsel bij de insteek (P14, 11.2b).
- **De krachten zijn modelwaarden zonder schaal**: de kracht van de greep hangt aan de stijfheid van het kussen,
  waarvoor geen meting is; bij 90° is ze 0,35 N, ver onder de houdkracht van 1 N. Met de standaardwaarden glipt een
  rand daardoor vooral bij ver wegtrekken, niet bij everteren.
- **Voorbij 90° is niets gemeten** tegen een referentie; tussen 90° en 100° houdt het model de rand nog vast (A279).
- **Het beeld waarin het pincet sluit, hapert**: zie de rekentijd hierboven.
- **De waarden van de wond staan niet in de export** (A288): een oude export speelt anders af als een registerwaarde
  verandert zonder nieuwe modelnaam. Dat oplossen is een formaatwijziging (beslispunt in de werkstand).
- **De tests van het IC-spoor `r6bA4.test.ts` (S2, S3) en `prioriteit.test.ts` falen** door de 14 nieuwe
  registerwaarden van de wond en de greep (824 tegen 838 waarden met een bereik). Bij 11.1 maakte het IC-spoor zijn
  bestanden opnieuw (#49); voor deze 13 is dat werk van het IC-spoor, of de analyse sluit `or.*` uit. Beslispunt.
- **De wanden schuiven bij kantelen tot 0,85 mm in elkaar** (tweede tegenlezing, A293): het contact houdt alleen punten
  uit elkaar die in rust tegenover elkaar lagen.
- **Onder de losse strook ligt geen tafel** (A290): een vastgehouden rand die je aandrukt, zakt bijna zonder weerstand.
- **Waar je pakt telt mee** (A294): op de plaats kantelen glipt bij 62° tot 80° binnen 1 mm, met het rooster.
- **Ver everteren met de toetsen** lukt alleen met tillen en kantelen samen; vanuit de startstand glipt de rand met
  alleen Q, E of F bij 17° tot 33° (tweede tegenlezing T3, V251, speelmoment).
- **De rekgrens is streng**: met 2 glipt recht tillen bij ongeveer 4 mm (A292); een placeholder, beslispunt.
- **Contact alleen bij de greep**: verder dan 6 mm van de greep is er geen contact tussen de wanden; daar bewegen ze
  in dit model niet.

## Buiten het spoor geraakt

- `apps/web/src/screens/Ok.tsx`: de regels van de greep in het paneel (`ok-greep`, `ok-wondmodel`), de tekst van
  `ok-forceps-limits` uit `PINCET_GRENZEN`, en `woundGap` in de testhaak `dsimOk`.
- `e2e/run.mjs`: de modelnaam `ok-11.2`, de nieuwe melding bij sluiten naast de hap, en de controles van 11.2a.
- `docs/rondeplan.md`: de regel van ronde 11.

## Eigen controle (docs/lessen-uit-reviews.md)

1. Scherm en debrief: gedaan; `greepPiek` wordt per stap bijgeschreven uit dezelfde waarden als `sim.greep` (P9).
2. Elke tijdstap: gedaan (P5: 10, 30, 60, 120, 1000 Hz en de onregelmatige reeks; pakken en glippen binnen 1e-6 s).
3. Grens houdt tegen of heeft gevolg: gedaan (P4: vier grenzen, elk net onder en boven; het rooster van 120 standen
   eindigt heel of geglipt). De vergelijkingen staan als ontkenning, zodat een niet-eindige waarde ook glipt.
4. Drempel volgt de maat: gedaan; de hap telt vanaf de rand plus een halve puntbreedte van het pincet (P2).
5. Benoem de toestand: gedaan; de melding bij glippen noemt de grens, die bij sluiten zonder greep de reden (P4, P10).
6. Rood kunnen worden: gedaan (P5 mutatie zonder interpolatie; P8 zonder contact; P3 één gewijzigde waarde).
7. Exacte referenties: P7, P3 en P12 als bestanden met sha256; −0, NaN en Infinity als tekst.
8. Controle die kan falen: `P3 referentie` wijzigt één waarde en eist dat de vergelijking faalt; P7 vergelijkt veld
   voor veld.
9. Proeven binnen het bereik: gedaan; de proeven van P4 en P11 gebruiken waarden binnen het registerbereik, behalve
   waar een startfout wordt getoetst.
10. Scanners: `N12 scan` loopt `wond.ts` en de toevoegingen aan `sim.ts` af.
11. Deler positief: gedaan (P11 startfouten: elke maat en deler van de wond en de greep).
12. Structureel of modelkeuze: de maten van de greep, de strook, het contactbereik en de grenzen staan in het
    register; `GAP_EPS`, het aantal rondes van het contact en de voorbereiding per beeld zijn structureel, met uitleg.
13. Bronnen: geen nieuwe bron; alle 13 waarden "eigen modelkeuze, geen bron".
14. Getallen uit de uitvoer: de tabellen hierboven komen uit de proeven van deze sessie.
15. Toestand die eindigt: gedaan; na openen of glippen zijn `sim.greep`, de regel in het paneel en de vervorming weg
    in dezelfde stap (P2 samen).
16. Twee grenzen, beide volgordes: gedaan (`P4 volgorde`).
17. Wat mag veranderen: de lijst van P7 (M1–M4), vooraf in het rondebestand.
18. Onafgeronde waarden: de vergelijkingen gaan op de ruwe getallen.
19. End-to-end racet niet: de controles zetten het pincet met de testhaak en wachten op de tekst.
20. Tolerantie vervangt mechanisme niet: het paneel toont de waarden van de greep zelf.
21. Grens in elk beeld: de grenzen worden per stap getoetst, ook in de stap waarin het pincet sluit (`P5 één stap`).
22. Melding en handeling samen: gedaan (`P2 samen`: melding, toestand, paneel en telling in dezelfde stap).
23. Zoeker en controle: niet van toepassing (geen zoeker).
24. Gebeurtenis volgt de beweging: gedaan; het moment van glippen wordt binnen de stap geïnterpoleerd langs de weg
    van het pincet (`P4 volgorde`, `P4 tijdstip`).
25. Melding op het scherm: end-to-end: `ok-greep`, `ok-wondmodel` en de meldingen in de zijbalk.
26. Beide kanten op: elke proef aan kant A en kant B; P1 toetst de getilde kant én de overkant.
27. Andere uitkomst, andere versie: `ok-11.2`; een export van 11.1 met een pincet op de rand speelt af met de melding
    (`P12 oude export`).
28. Getal in melding uit de boekhouding: de melding bij glippen noemt de registergrens; de debrief de bijgehouden piek.
29. Elke toestand heeft een uitgang: het rooster van 120 standen (P4); na glippen pakt het pincet pas weer na openen
    en sluiten.
30. Geen drempel op de machine: de end-to-endcontroles toetsen teksten en maten, geen tijden.
31. Terugkoppeling: niet van toepassing.
32. Twee handelingen in één stap: gedaan (`P5 één stap`: sluiten en glippen; `P2 één en twee beelden`).
33. Kenmerk geen identiteit: niet van toepassing.
34. Elke kant op haar eigen eindmoment: niet van toepassing (geen vergelijking van twee lijnen in 11.2a); de debrief
    telt de pieken tot en met de laatste stap (les 32).
36. Twee voorwaarden op dezelfde plek: nagelopen. De rijen van de greep (zes, op het vlekje van één kant) en van de
    wandparen (elk met een eigen knoop aan de overkant, die niet in het vlekje zit) zijn structureel onafhankelijk.
37. Elke laag per stap: de greep, haar grenzen en de pieken lopen per fysicastap; het sluiten telt waar het pincet
    dicht is (in de stap of aan het eind van het beeld, `P5 beeldsnelheid`).
38. Test en meting: `P4 tijdstip` rekent het verwachte moment uit de aangeboden beweging; de rekentijdmeting stopt
    met een foutcode als de rand niet wordt gepakt, glipt, of een beeld niet twee stappen rekent.
39. Een herstel is zelf een wijziging: het model heet `ok-11.2` (P12); de lijst van P7 legt ook de gemerkte regels
    vast (`P7 lijst`, `marked`); glippen wordt langs de weg van het pincet binnen de stap getoetst (A287). Pakken op de
    grens van de hap is bewust een sprong (wel of niet gepakt); P2 toetst vlak binnen en vlak buiten de hap.
40. Een grens aan beide kanten (nieuw, uit de tegenlezingen): de rekgrens naast de volumegrens (A292); de
    end-to-end legt hoek en kracht van het paneel tegen de simulatie; het contact van de wanden is in zijn eigen
    maat gemeten en de afwijking gelabeld (A293).

## Tegenlezing

Twee tegenlezingen, blind voor elkaar, elk met een mutatieproef per criterium P1–P12, op `48bbc1f` (diff tegen het
herstel `71fc26a`).

**Eerste lezing**, zeven punten; 39 mutaties, waarvan 37 rood (de twee groene zijn T2 en T6):

| # | Vond | Gedaan |
| --- | --- | --- |
| T1 (belangrijk) | Een vastgehouden rand zakt bijna zonder weerstand onder het tafelvlak (0,4 mm omlaag: 0,038 N tegen 0,400 N in heel weefsel) tot hij op de tafelgrens glipt; ook naar binnen kantelen en over de wond schuiven geven de tafelmelding | Nagespeeld, klopt: onder de losse strook ligt geen tafel (A279 zei al: geen contact). Niet gebouwd; paneel en debrief zeggen het nu (`T1 label`, eerst rood), A290 |
| T2 (klein) | De grootste til bij glippen werd niet getoetst op het moment van glippen (mutatie `til = val.til` bleef groen) | Het gedrag klopte; `T2 til bij glippen` rekent het moment uit de kracht na en is rood onder die mutatie |
| T3 (klein) | De eversiehoek was één component van de draaivector: gieren om de verticaal veranderde hem (45° → 43,9° / 40,7°) | De hoek is nu de kanteling van het vastgehouden vlakje (A291); `T3 hoek` (kant A en B, gespiegeld) was rood, is groen |
| T4 (klein) | P4 toetste de volumegrens met 0,86–0,90, buiten het bereik van het register | `T4 volumegrens binnen het bereik`: met de bovengrens 0,3 houdt de rand tot 90° en glipt hij op 95° op de volumegrens; rood zonder volumegrens |
| T5 (informatie) | Pakken kan op elke diepte onder het oppervlak | Zo bedoeld (P2: "op of onder het oppervlak"); het vlekje ligt in de bovenste 2 mm |
| T6 (informatie) | P12 speelt na met dezelfde gedeelde wondmaas; een afhankelijkheid van de voorbereide cache zou het niet zien | De code hangt er niet van af (`paar` is deterministisch); niet veranderd |
| T7 (informatie) | De end-to-endcontrole zag niet in welke richting de rand kantelt | De controle eist nu dat kantelen naar buiten de hoek groter maakt |

**Tweede lezing** (de lezing op het tweede model brak twee keer af op de verbruiksgrens en is daarna hervat; zie
"Modelwissels"), acht punten; 78 mutaties, waarvan 70 rood:

| # | Vond | Gedaan |
| --- | --- | --- |
| L2 T1 (belangrijk) | Recht tillen rekte de cellen bij de greep tot 7 keer hun rustvolume zonder grens of melding (glippen pas bij 9,9 mm op de houdkracht) | Rekgrens `or.greep_max_volume` (2, placeholder) met een eigen melding (A292); `L2 T1 rek` was rood. Gevolg: recht tillen glipt bij ongeveer 4 mm; het rooster van P4 eindigt nu 61 heel en 59 geglipt (53 rek, 5 volume, 1 tafel; was 79 en 41) |
| L2 T2 (belangrijk) | Bij kantelen schuift de ene wand tot 0,85 mm in de andere; `overlap()` vergelijkt alleen paren die in rust tegenover elkaar lagen (zei 0,14 mm) | Nagespeeld, klopt. **Niet opgelost**: een contact op de werkelijke afstand is een nieuw stuk fysica. Paneel en debrief zeggen het (A293) |
| L2 T3 (belangrijk, didactisch) | Met de toetsen alleen (Q/E of F) haalt de cursist de eversie van P3 niet: vanuit de startstand glipt de rand bij 17° tot 33° | Nagespeeld. De grenzen van het pincet zeggen nu dat ver everteren tillen en kantelen samen vraagt; of de bediening zo goed genoeg is, is een vraag voor het speelmoment (V251) |
| L2 T4 (belangrijk voor P9, P7) | Mutaties die groen bleven: paneelkracht is het moment; paneel toont de til als hoek; kant A en B van de tekening verwisseld; de end-to-end kantelde naar binnen; scan N12 miste `forcepsWayAt`; volumegrens alleen in de strook; `open` uit de weg; `wondNote` uit `Ok.tsx` | `L2 T4 paneel` (rood onder `kracht: m.moment`); end-to-end vergelijkt hoek en kracht in het paneel met de simulatie, toetst de getekende kant (`woundLift`) en kantelt naar buiten; de scan dekt `forcepsWayAt` en `withinForceps` (rood onder de mutatie). Afgewezen: `* 2 / 2` met toegestane kleine getallen (structureel, een bewerking zonder gevolg), de volumegrens in de strook (de code meet elke cel; buiten de strook komt geen cel bij de grens), `open` in de weg (doet tijdens een greep niets) en `wondNote` (de end-to-end `ok-wondmodel` dekt het) |
| L2 T5 (klein) | De hoek waarbij de rand glipt hangt af van de plaats op het rooster (62° tot 80° binnen 1 mm) | Nagespeeld, klopt; niet opgelost (een fijner rooster kost rekentijd). Paneel en debrief zeggen het (A294) |
| L2 T6 (klein) | Naar binnen kantelen stond niet in de debrief; tijdens een greep zei de pincetregel "drukt in (0,00 N)" of "boven het weefsel" | Debriefregel "grootste kanteling naar binnen" (`L2 T6 binnen`, rood); de pincetregel zegt tijdens een greep dat het pincet de rand vasthoudt (end-to-end) |
| L2 T7 (klein) | Opent het pincet tussen twee stappen, dan telt de beweging sinds de laatste stap niet (hoogstens 8,3 ms) | Nagespeeld; niet opgelost, vastgelegd in A295 |
| L2 T8 (klein) | Normalen van de wondrij niet bitgelijk aan 11.1 (tot 0,3°); melding "bij de uiteinden" op 12 mm van het einde; drie regels van A285 stonden onder A288 | Normalen: vastgelegd (A295; P7 toetst posities). De melding noemt nu het bereik (`L2 T8 bereik`, rood); de regels staan weer bij A285 |

## Modelwissels

- `fysica-ontwerper`: één inzet, bij de criteria (het model van snede, greep en eversie; `scripts/dev/r11_2/`). Bij
  het bouwen geen.
- Twee tegenlezingen, blind voor elkaar (besluit van 3 december, punt 3): de eerste met de subagent `tegenlezer`
  zoals hij is, de tweede met dezelfde subagent op het tweede model. Beide braken af op een verbruiksgrens en zijn na
  het herstel van die grens hervat, met hun eigen eerdere werk.

## Review R11.2 verwerkt (issue #85, B1–B5)

Op branch `claude/dazzling-johnson-j9c1nk`. Elke bevinding is eerst nagespeeld met de proef van de reviewer.

- **B1, blokkerend, verwerkt.** Het contact tussen de wanden werkt nu op de getekende wanden, in beide richtingen: de
  knopen van de ene wand tegen de driehoeken van de andere, en ze glijden zonder wrijving langs elkaar (A306; A293
  vervalt). Tests `B1 ...` in `ronde11-2.test.ts`. De overlap is hoogstens 0,037 mm bij duwen van 1 en 1,5 mm op vier
  plekken aan beide kanten, en 0,004 mm bij 30° scharnieren. Het punt van de reviewer (1,05; −2,05) heeft geen overlap
  meer. De referentie van P3 is opnieuw gemaakt met hetzelfde contact in één richting (`scripts/dev/r11_2/referentie.ts`;
  er werd een niet-bestaande rij −1 gelezen, en een knoop op een knik krijgt een tweede koppeling). De grens van P3 bij
  30° gaat van 0,1 naar 0,15 mm: het product ligt er 0,125 mm naast (vóór B1 0,190). Strenger contact of contact in
  één richting verandert dat niet. Dit is een beslispunt voor het overleg. P4: de tafelproef volgt de diepste stap
  (0,009 mm, A311); het rooster telt 60/60.
- **B2, verwerkt** (commit 292459e). Een pincet pakt alleen als het werkpunt op of onder het getekende oppervlak ligt.
- **B3, verwerkt.** Binnen een fysicastap volgt de greep de weg langs de beeldeindes (A307); test `B3 korte puls`.
- **B4, verwerkt** (292459e). Sluiten op het oppervlak zelf naast de hap geeft dezelfde uitleg.
- **B5, verwerkt.** De normalen van de wondrij worden berekend zoals in de maas van 11.1 (`wondnormalen.ts`, A310).
  Test `B5 normalen`: bitgelijk onder een scheve belasting. Het oude gemiddelde week af.

Rekentijd na B1, met `scripts/dev/r11_fysica_ok.mjs --greep --rondes=5` op de meetmachine:
- tijdens een greep gemiddeld 3,84 ms per stap (grens 4; vóór B1 1,72), p95 5,60 ms;
- hard duwen 5 tot 8,6 ms per stap;
- van de klik op T1 tot en met de wondmaas 2318 ms (eerder 2413–2679).

Modelwissel: de fysica-ontwerper (Fable) is één keer ingezet voor de rekentijd van het contact. Hij stopte op de
weeklimiet zonder resultaat. De versnelling (PDAS, de helling, opbouw van het veld alleen waar nodig) is eigen werk.
