# Werkstand OK-spoor

Bijgewerkt: 2026-12-28 (10.3a gebouwd op `ronde-10-3a-tafel` vanaf `main` `68eb844`, model `ok-10.3a`), 2026-12-27 (review R10.2 verwerkt op `ronde-10-2-herstel`, B1–B9, model `ok-10.2.1`; criteria 10.3 in `main`), 2026-12-17 (avond: 10.2 gebouwd op `ronde-10-2-opvangen` vanaf `main` `7746f3e`, model `ok-10.2`; pull request naar `main`, voorstel R2), 2026-12-17 (review R11.4 verwerkt op `ronde-11-4-herstel-r11-4`, B1–B6 en B8, tegenlezing T1–T7; model nu `ok-11.4`), 2026-12-16 (avond: main #101 binnengehaald in 11.3 en 11.4, `pnpm check` volledig groen), 2026-12-16 (11.4 gebouwd op `ronde-11-4-weefsels`, PR #98 op #93; criteria 10.2 als PR #97; main met de IC-fix #96 binnengehaald), 2026-12-14 (11.3 gebouwd op `ronde-11-3-gaten`, gestapeld op #92; tegenlezing T1–T7 verwerkt), 2026-12-14 (review R11.2 verwerkt op `ronde-11-2-herstel-r11-2`, B1–B11), 2026-12-11 (pull request voor de criteria van 11.3 en 11.4, R0; criteria 10.2 herschreven op `ronde-10-2-criteria`, twee beslispunten open), 2026-12-11 (beslispunten 11.4 besloten), 2026-12-10 (criteria 11.4 geschreven op `ronde-11-4-criteria`; 11.3 wacht op review R11.2), 2026-12-10 (11.2a en 11.2b in `main` via #66 en #69, review R11.2 achteraf; criteria 11.3 geschreven en door de gebruiker besloten), 2026-12-07 (11.2b af: twee tegenlezingen verwerkt, pull request op 11.2a; 11.2a af en pull request #66), 2026-12-06 (pull request van het herstel #62; `main` met #51, #52 en #54 binnengehaald), 2026-12-05 (review R11.1 verwerkt, twee tegenlezingen verwerkt, `main` met #49 binnengehaald), daarvoor 2026-12-03 (11.1 gebouwd, quasi-statisch). 2026-12-16 (review R11.3 verwerkt op `ronde-11-3-herstel`, B1–B6; main binnengehaald).
Branch van deze stand: `ronde-11-3-gaten` (vanaf `ronde-11-2-herstel-r11-2` `6f0c9b7`): subdoel 11.3, de drukproef
(Q1–Q11); verslag in `docs/verslag-ronde-11-3.md`, wat bij het bouwen besloten is in deel D van
`docs/rondes/ronde-11.md` ("Bij het bouwen van 11.3").

Branches van dit spoor:

| Branch | Wat | Pull request |
| --- | --- | --- |
| `ronde-11-1-herstel-r11-1` | Review R11.1 verwerkt (B1–B7) | #62, samengevoegd in `main` |
| `ronde-11-2-randen` | Criteria 11.2 (alleen docs) | #51, samengevoegd in `main` (`73f7f05`) |
| `ronde-11-2a-snede-greep` | 11.2a: de snede en de greep van het pincet (P1–P12), twee tegenlezingen verwerkt | #66, samengevoegd in `main`; review R11.2 achteraf |
| `ronde-11-2b-naald-rand` | 11.2b: de naald op de vastgehouden rand (P13–P17), twee tegenlezingen verwerkt | #69, samengevoegd in `main`; review R11.2 achteraf |
| `ronde-11-2-herstel-r11-2` | Review R11.2 verwerkt (B1–B11): contact over de wandvlakken, P3-referentie opnieuw, B6/B8 blokkerend hersteld; tegenlezing T1–T7 verwerkt | #92 naar `main`, voorgesteld RH (anders R2); antwoord in issue #85 |
| `ronde-11-3-criteria` | Criteria 11.3 (Q1–Q11), vier beslispunten besloten op 10 december; prototype in `scripts/dev/r11_3/` | nog geen (zit in `ronde-11-3-gaten`) |
| `ronde-11-3-herstel` | Review R11.3 verwerkt (B1–B6, issue #104), gestapeld op #93 | pull request naar `ronde-11-3-gaten`, voorgesteld RH |
| `ronde-11-3-gaten` | 11.3 gebouwd: de drukproef na T1 (Q1–Q11), tegenlezing T1–T7 verwerkt; model `ok-11.3` | 93 naar `ronde-11-2-herstel-r11-2` (stapel op #92), voorgesteld R2 |
| `ronde-11-4-weefsels` | 11.4 gebouwd: weefsels kussen, atrium, aorta, prothese (W1–W10), tegenlezing T1–T8 verwerkt; export formaat 7 | #98 naar `ronde-11-3-gaten` (stapel op #93), voorgesteld R2 |
| `ronde-11-4-herstel-r11-4` | Review R11.4 verwerkt (issue #108): B1 (doorhalen per beeldsnelheid), B2 en B3 (drukproef en naaldschaal in de export), B4, B5, B6, B8; B7 als vraag V280; tegenlezing T1–T7; model `ok-11.4` | PR naar `main`, voorgesteld RH (B1 en B2 waren blokkerend; de reviewer stelt R3 voor bij B1) |
| `ronde-11-4-criteria` | Criteria 11.4 (W1–W10, deel E), vanaf `ronde-11-3-criteria` (brengt dus ook de criteria van 11.3 mee); meting in `scripts/dev/r11_4/`; besloten op 11 december | pull request naar `main`, R0 (alleen criteria) |
| `ronde-10-3a-tafel` | 10.3a gebouwd: het pincet drukt op de snede met een tafel, te hard is een fout (L18, L22, L25, deel L24); tegenlezing T1–T8 verwerkt; model `ok-10.3a` | PR naar `main`, voorgesteld R2 |
| `ronde-10-2-herstel` | Review R10.2 verwerkt (issue #124): B1–B8 hersteld, B9 als tolerantie in L13; model `ok-10.2.1` | PR naar `main`, voorgesteld RH (B1 en B2 waren blokkerend) |
| `ronde-10-2-opvangen` | 10.2 gebouwd: het pincet vangt de naald op en geeft hem over (L10–L17), lijst van L16, tegenlezing; model `ok-10.2` | PR naar `main`, voorgesteld R2 (niet zelf samenvoegen) |
| `ronde-10-2-criteria` | Criteria 10.2 herschreven op het weefsel van ronde 11 (L10–L17), vanaf `main`; meting in `scripts/dev/r10_2/`; beslispunten 1 (naald gaat voor de wondrand) en 2 (volgorde 11.3, 11.4, 10.2) besloten (akkoord voorstellen) | #97 naar `main`, R0 |

## Waar we zijn

- **10.3a is gebouwd** (28 december) op `ronde-10-3a-tafel`. De drie beslispunten zijn op 27 december besloten zoals voorgesteld
  (A356–A358). Volgende stap: 10.3b (L19, L20, L21, L23 en de rest van L24), gestapeld op deze branch: `/ronde-bouw 10.3b`. Let daar
  eerst op de rekentijd: de naald leest het oppervlak dan elke stap (kussen 2,8–4,0 ms, atrium 3,8–6,2 ms). `druk.ts` lost pas op als
  iets leest; `getekend` in `sim.ts` telt de twee mazen op en vervalt als de naald het ingedrukte oppervlak zelf leest. Het
  speelmoment van de ronde komt na 10.3b. Geen open escalaties. Volgende vrije nummers: A362 en V285.
- **Review R10.2 is verwerkt** (27 december) op `ronde-10-2-herstel`, vanaf `main` `a60b0e3`. Volgende stap: hercontrole door
  het overleg (B1 en B2), samenvoegen, dan 10.3a bouwen. De criteria van 10.3 staan in `main` (#125); drie beslispunten open,
  zonder keuze gelden de voorstellen. Het speelmoment van ronde 10 komt na 10.3. Geen open escalaties.
- **10.2 is gebouwd** (17 december) op `ronde-10-2-opvangen`: pakken, sturen, dubbele greep, glippen, vallen, na de steek,
  debrief en export, proef voor het oefenkussen. Verslag in `docs/verslag-ronde-10.md` (deel 10.2), keuzes onder "Bij het
  bouwen van 10.2" in `docs/rondes/ronde-10.md`. Volgende stap: review R10.2 (voorstel R2), dan het speelmoment; daarna de
  criteria van 10.3 opnieuw langs. Geen open escalaties.

- **Ronde 9, 10.0 en 10.1 staan in `main`.** De review van R10.0 is verwerkt (issue #13), behalve B8: die is met 11.1
  hersteld (de twee `it.fails` zijn gewone tests).
- **11.1 is gebouwd** volgens deel B van `docs/rondes/ronde-11.md` (N1–N13), quasi-statisch:
  - het kussen is een lineair elastische maas (`apps/web/src/ok/kussen.ts`), per stap een evenwicht;
  - vaste stap van 1/120 s overal, ook in MA, met de pose van de hand ertussen geïnterpoleerd; hooguit 12 stappen per
    beeld;
  - prik, uitsteek en scheur vallen op het moment van de grens binnen de stap (B8: bij 10, 60 en 1000 Hz dezelfde
    puntpiek 0,3003 N en drie scheuren op dezelfde plek);
  - het scherm tekent het oppervlak uit de maas; een te grote vervorming wordt kleiner getekend (`or.kussen_min_volume`),
    de krachten blijven die van de volle belasting;
  - paneel en debrief zeggen dat het weefsel quasi-statisch en lineair is gerekend.
  Verslag: `docs/verslag-ronde-11.md`. Aannames A266–A274, vragen V244–V246. De tegenlezing vond acht punten
  (T1–T8); alle verwerkt met een test die eerst faalt of bij een mutatie rood wordt.
- **11.1 staat in `main`** (pull request #46, `0838203`). **Review R11.1 (issue #57) is verwerkt** op
  `ronde-11-1-herstel-r11-1`: B1 (samenvallende contacten gaven NaN), B2 (risico's van MA per stap), B3 (T0: eerste
  aanraking en gat op de plek van de prik), B4 (paneel: belasting nu en piek van het beeld apart), B5 (de test bood de
  genoemde snelheid niet aan; tijdstip binnen een stap), B6 (N5 mist geen bestand meer), B7 (de N8-meting). Elk met
  een test die op `main` faalde; verslag onder "Review R11.1 verwerkt" in `docs/verslag-ronde-11.md`. Aannames
  A281–A285 en A289, vraag V250, lessen 36–39.
- **Twee tegenlezingen van het herstel**, beide met de subagent `tegenlezer` (de lezing op het tweede model brak af op
  de verbruiksgrens van dat model). De eerste vond T1–T8 (onder meer: een sprong bij tegengestelde contacten vlak naast
  elkaar, de risicolaag miste een passage binnen één stap, het model hoorde anders te heten: nu `ok-11.1.1`); de tweede
  zes punten (het tijdstip van een risicotreffer volgde de stap en niet de hand). Alles verwerkt met een test die
  eerst faalde, op twee na die met een proef zijn afgewezen of vastgelegd: de waarde van de pivotgrens, en het gat van
  een prik bij een geknikte weg binnen één stap (A283).
- **N8 is met de herziene meting niet gehaald** op de meetmachine van de sessie (koud B p95 19,3 ms, warm 8,3 ms;
  grens 8 ms). Zie "Te beslissen", punt 3.
- **11.2a is af** (`docs/verslag-ronde-11-2a.md`): de wond is een snede, het pincet pakt een rand en evertert hem tot
  90°; te ver laat de rand glippen (houdkracht, volume, rek, draai, tafel). Zonder greep bitgelijk aan 11.1 met het
  herstel (P7). Rekentijd P12: 1,72 ms per stap gemiddeld (grens 4 ms). Twee tegenlezingen (de tweede op het tweede
  model, na de verbruiksgrens hervat): 15 punten, verwerkt met tests die eerst faalden of onder de gemiste mutatie rood
  worden; vier niet gebouwd maar gelabeld (geen tafel onder de losse strook, wanden in elkaar bij kantelen, afhankelijk
  van het rooster, beweging tussen laatste stap en openen). Aannames A275–A280, A286–A288, A290–A295; vragen
  V247–V249, V251, V252.
- **11.2b is af** (`docs/verslag-ronde-11-2b.md`): de naald voelt de vastgehouden rand. Per stap gaat de naaldstand
  star naar het rustkussen in het plaatselijke stelsel van de rand (`naaldrand.ts`); daar gelden de wetten van ronde 7
  ongewijzigd. Alleen de punt wordt star gelezen; lijf en kaken per punt. Loslaten met de naald in de rand laat de
  rand hangen tot de naald eruit is. Twee tegenlezingen (de tweede op het tweede model): 15 punten, twee blokkerend
  (kaakstop, contact in de lucht); verwerkt met tests die zonder herstel rood zijn, op drie na: de modelnaam
  (beslispunt 10), één stelsel per gat (beslispunt 12, gelabeld en gemeld) en de getallen in het criterium van P13
  (rondebestand 12k). Aannames A296–A303, vragen V253–V254.
- **Ronde 10.2 tot en met 10.4** wachten tot 11.1 in `main` staat; de criteria van 10.2 en 10.3 worden dan opnieuw
  voorgelegd, op het nieuwe weefsel.

## Speelmoment 10.1 (gebruiker, 30 november 2026)

- De bediening van het pincet is prima.
- **De huid reageert nog onvoldoende realistisch op de naald.** Dat is het weefselmodel (hoogteveld), niet het pincet.
  11.1 vervangt dat; het speelmoment van 11.1 toetst of het nu beter voelt.

## Besloten door de gebruiker

- **30 november 2026**, de vier beslispunten van ronde 11 zoals voorgesteld: quasi-statisch in plaats van XPBD;
  scheurregel sprong (V241 blijft open); 1 mm bij de naald met 1,33 mm als terugval; 11.1 begint als pull request #8
  is samengevoegd.
- **1 december 2026**: 11.1 wordt nog niet gebouwd. De fysicachat beslist eerst of 11.1 quasi-statisch blijft of XPBD
  wordt.
- **3 december 2026**: **quasi-statisch blijft**, zoals op 30 november. XPBD valt af op de meting in
  `docs/rondes/ronde-11.md` (A2: instabiel met de echte massa, haalt B8 niet). 11.1 is gebouwd vanaf `main`; de lijst
  van N5 gold zoals ze er stond, met vier aanvullingen die bij het bouwen zijn gevonden (L9 uitgebreid, L12–L14; met
  reden in het rondebestand).

## Volgende stap

1. **Review R11.2 is verwerkt** (14 december) op `ronde-11-2-herstel-r11-2`, pull request #92 naar `main`, antwoord in issue #85. Hercontrole
   door het overleg (B1, B6 en B8 waren blokkerend). Voor de gebruiker: P3 bij 30° heeft een ruimere drempel
   (0,15 mm, was 0,1) en P15 is aangescherpt (B7); zie "Review R11.2 verwerkt" in `docs/rondes/ronde-11.md`. De
   tegenlezer las het herstel (T1–T7, verslag onder "Tegenlezing van het herstel"): het contact rekent nu ook waar
   ribben van de wanden elkaar kruisen (en is daardoor sneller: 7–9 ms per beeld, `main` ongeveer 5), de melding bij
   glippen met de naald erin noemt de grens die echt net voorbij is, en de debrief telt de niet beoordeelde happen.
2. **11.3 is gebouwd** (14 december) op `ronde-11-3-gaten`, pull request 93 op #92 (stapel; samenvoegen van onder naar
   boven). Na de taak T1 krijgt elk steekgat "dicht in deze proef" of "lekt", met lekdruk of stroom en de oorzaak;
   paneel en debrief uit dezelfde functie, een lek telt niet als fout. De tegenlezer vond zeven punten (drie
   belangrijk), alle verwerkt. Open: de IC-versheidstest (te beslissen, punt 14) en een ontbrekende test in 11.2b
   (verslag, "Wat nog niet klopt"). Speelmoment 11.3: een paar steken zetten en de drukproef lezen; is de rekdrempel
   (besluit 4) goed gelegd?
2a. **Review R11.3 is verwerkt** (16 december) op `ronde-11-3-herstel` (vanaf `ronde-11-3-gaten`, `ec85a48`), alle zes
   bevindingen (issue #104): rek per bron (B1), een gat met draad van een voltooide steek is niet meer "niet beoordeeld"
   (B2), vaste deelstappen bij de draad (B3), beide maten in elke regel (B4), één grensvergelijking (B5), eindige delers
   (B6). Verslag onderaan `docs/verslag-ronde-11-3.md`. Hercontrole door het overleg (RH). Stapel: #98 (11.4) staat op
   `ronde-11-3-gaten`; die moet na het samenvoegen van dit herstel in #93 worden gerebased en haar referenties
   opnieuw gemaakt (niet gedaan in deze sessie: buiten de opdracht).
2a. **Review R11.4 is verwerkt** (17 december, issue #108): zie `docs/verslag-ronde-11-4.md`, "Review R11.4 verwerkt". Voor het overleg: hercontrole van B1 en B2 (blokkerend), en beslissen of B1 een R3-controle krijgt (convergentie: V279). Voor de gebruiker: de starttijd van de taak (B7, V280). Het model heet nu `ok-11.4`; exports van `ok-11.3` zeggen dat de uitkomst kan verschillen.
2b. **11.4 is gebouwd** (16 december) op `ronde-11-4-weefsels`, PR #98 op #93 (stapel), voorgesteld R2; verslag `docs/verslag-ronde-11-4.md`, aannames A330–A339, vragen V275–V278 (V276 prothese lek, met voorrang). Open: de start van de taak duurt >1 s op de meetmachine, ook voor het kussen (W10, zie verslag); speelmoment 11.4: elk weefsel kiezen, een steek zetten, de drukproef lezen. Criteria stonden in deel E (W1–W10); besloten op 11 december (1 en 2 het voorstel;
   3: de prothese lekt "zoals in het echt", tot een bron of expert placeholder terugveer 0,90 met eerlijk label en een
   expertvraag met voorrang). Bouwen na 11.3, als stapel op die pull request.
2c. **Criteria 10.2** (`docs/rondes/ronde-10.md`, L10–L17) staan als R0-PR #97; beide beslispunten besloten. Niet bouwen voor #93 en #98 zijn samengevoegd.
3. **Speelmoment 11.1** van de gebruiker: T1 en T0 spelen op de laptop; voelt de huid nu echt, en haalt de laptop
   minstens 30 beelden per seconde in T1 (N8)?
4. **Speelmoment 11.2a**: een rand pakken en everteren; voelt de bediening goed (V251), en is de rekgrens (2) niet te
   streng (V252)?
5. **Speelmoment 11.2b**: een rand everteren en er een steek in zetten; voelt een schuine prik goed (V253)?

Niet zelf samenvoegen.

## Te beslissen door de gebruiker

1. **De tekengrens (V244, A271).** Mag het kussen bij een grote vervorming kleiner getekend worden dan de belasting
   (gat tot ongeveer 0,9 mm minder diep), zolang paneel en debrief de volle kracht tellen? Voorstel: ja, voor 11.1.
   Kies je niets: zo blijft het, en N4 geldt voor de getekende (geschaalde) toestand.
2. **De review van 10.1.** 10.1 is zonder review door Astra in `main` gekomen. Voorstel: meenemen in de review van
   11.1. Kies je niets: zo gebeurt het.
3. **Rekentijd (N8), na de herziene meting van review R11.1 (B7).** Op de meetmachine zonder GPU: een beeld van twee
   stappen met de uitlezing van de maas kost koud p95 19,3 ms en warm 8,3 ms (grens 8 ms; een eerdere meting gaf 24,4
   en 9,8 ms); de reviewer mat op zijn
   machine 9,6 ms in de eerste ronde en 3,7–3,8 ms daarna. Voorstel: een klein subdoel "11.1 rekentijd" dat (a) de
   kernen van het werkgebied vooraf rekent tijdens de ruisvloer en (b) de uitlezing optelt uit bewaarde kernen in
   plaats van per beeld terug te substitueren; (b) verandert de getekende maas op afrondingsniveau en vraagt daarom
   nieuwe referenties. Kies je niets: het blijft zoals het is tot je speelmoment op de laptop, en N8 blijft open.
4. De releasenaam in de app (`apps/web/src/i18n.ts`, "Release R2.9 · ronde 9") delen de sporen; niet aangepast.
5. De vragen V240–V246 in `docs/open-questions.md`; voor 11.1 vooral V241 (één scheur of meerdere), V242 (naveren),
   V244 (tekengrens) en V245 (2,2 % aan de rand).
6. **IC-tests rood door de registerwaarden van 11.2a.** `r6bA4.test.ts` (S2, S3) en `prioriteit.test.ts` tellen alle
   waarden met een bereik; 11.2a voegt er 14 toe (824 → 838), 11.2b nog 2 (`or.wond_terug_rondes`,
   `or.wond_helling_mm`). Bij 11.1 maakte het IC-spoor zijn bestanden opnieuw
   (#49). Voorstel: het IC-spoor sluit `or.*` uit zijn screening uit (die gaat over de fysiologie), of maakt de
   bestanden opnieuw zodra 11.2a in `main` komt. Kies je niets: de CI van 11.2a blijft op die drie tests rood.
7. **De waarden van de wond in de export** (A288). Verandert een registerwaarde van de wond zonder nieuwe modelnaam,
   dan speelt een oude export anders af zonder melding. Voorstel: de waarden in de export opnemen bij de volgende
   formaatwijziging (ronde 12, de draad). Kies je niets: zo blijft het.
8. **De rekgrens van de greep** (A292, `or.greep_max_volume` 2). Daardoor glipt recht tillen bij ongeveer 4 mm.
   Voorstel: zo laten tot het speelmoment. Kies je niets: zo blijft het.
9. **Wat 11.2a niet bouwt** (A290, A293–A295): een tafel onder de losse strook, contact van de wanden op hun werkelijke
   afstand, een fijner rooster. Voorstel: de tafel en het contact als eigen subdoel na 11.2b (criteria eerst), het
   rooster pas na de rekentijd (N8). Kies je niets: alleen gelabeld.
10. **De modelnaam blijft `ok-11.2` in 11.2b** (rondebestand 12f; beide tegenlezingen, les 27). Een export van 11.2a
    met een steek in een vastgehouden rand speelt in 11.2b anders af, zonder melding. Een nieuwe naam raakt vier
    beschermde regels en drie lijsten met hashes in de testbestanden van 10.0 tot 11.2a. Voorstel: #66 en de pull
    request van 11.2b samen samenvoegen, dan staat er nooit een 11.2a-export van `ok-11.2` in `main`. Kies je niets:
    zo blijft het, en het overleg voegt ze samen samen.
11. **De basis van #66** is `ronde-11-1-herstel-r11-1`, die al in `main` zit. Voorstel: de basis van #66 omzetten naar
    `main` (op GitHub, "Edit"; buiten wat een bouwsessie mag). Kies je niets: de diff van #66 toont ook het herstel.
12. **Eén stelsel per gat** (A298, A302): een steek die in de vastgehouden rand begint en de wond over gaat, komt op het
    scherm niet uit bij het getekende gat; de app meldt het. Voorstel: een eigen subdoel (11.2c), criteria eerst. Kies
    je niets: alleen gemeld en gelabeld.

13. **Niet beoordeelde happen (B8, tegenlezing T4).** Volgens de tegenlezer is vanaf ongeveer 8° eversie elke steek
    vanuit de vastgehouden rand de wond over "niet beoordeeld" (geen steek, geen fout): het model weet niet of de
    naald de andere rand vatte. De debrief telt ze nu. Voorstel: zo laten tot "één stelsel per gat" (punt 12) gebouwd
    is. Kies je niets: zo blijft het.

14. **De IC-versheidstest is rood door de registerwaarden van 11.3.** De zes nieuwe `or.*`-waarden veranderen de
    vingerafdruk van het register; daardoor faalt `expect(VERS).toBe(true)` in `content/test/r6bA4.test.ts` (de
    andere versheidscontroles waarschuwen alleen). Het opnieuw maken van de analyse (`r6bA4_gevoeligheid.ts`, ongeveer
    40 minuten, daarna `prioriteit.ts`) is werk van het IC-spoor. Voorstel: ik draai het op `ronde-11-3-gaten`, zoals bij
    11.2b (`a8fb677`), en commit alleen de drie bestanden in `docs/kalibratie/`. Kies je niets: de CI van 93 blijft
    op die ene test rood tot het IC-spoor zijn bestanden opnieuw maakt.

## Voor de planner

- 10.0 en 10.4 staan nog niet in `docs/tijdpad-R2.md`.
- **Het kussen van de meting is kleiner dan het getekende kussen.** De meting rekende op 40 × 30 mm met een fijne zone
  van 20 × 10 mm. Het OK-scherm tekent 60 × 40 mm (`view.ts`), de doelen van T0 liggen binnen 36 × 22 mm, en de proef
  van T0 in `sim.test.ts` prikt op x = 20, z = 16,2 mm, buiten het kussen van de meting. N7 vraagt een fijne zone om
  het werkgebied plus drie keer de vlekbreedte; voor T0 is dat ongeveer 45 × 31 mm, ruim zes keer de zone van de
  meting. De rekentijd van N8 is daarop niet gemeten. Zie de lijst van N5, punt "Wat niet in de lijst staat".
- Uit de review van R2.9, voor ronde 14: één tijdlijn per poging met afgebroken steken en snelkoppelingen; een
  naaldwissel die de vorige poging bewaart; apparaat en meting in de export.
- Voor het UI-spoor: het zijpaneel van het OK-scherm is bij 1366 × 768 hoger dan het venster (de pagina scrolt 321 px).
- ESLint doorzoekt ook `.werk/`: losse proefscripts daar maken `pnpm lint` rood. Zet proefscripts in de scratchmap van
  de sessie, of neem `.werk/**` op in de ignores van `eslint.config.js` (buiten dit spoor).
- De subagent `fysica-ontwerper` brak bij de meting de eerste keer af op de verbruiksgrens van het account en liet
  niets achter; een subagent die lang rekent, kan beter tussentijds naar `.werk/` schrijven.

## Open escalaties

- Review R11.2, B1: de `fysica-ontwerper` stopte op de limiet van het account (Fable, tot 15 december 22:00 UTC)
  zonder antwoord. Het contactmodel en de referentie zijn door de bouwer zelf gemaakt; de tegenlezer heeft het herstel
  gelezen. Geen wissel nodig, tenzij de hercontrole het contact afkeurt.

- Bij het herstel brak de tweede tegenlezing op het tweede model af op de verbruiksgrens; toen is de tegenlezer twee
  keer gedraaid. Bij 11.2a liep de tweede lezing wel op het tweede model (twee keer afgebroken op de vijfuursgrens en
  hervat).
- `fysica-ontwerper` is voor 11.1 één keer ingezet (de omgeklapte tekening bij N6); voor 11.2b niet.
- 11.2b: beide tegenlezingen liepen, de tweede op het tweede model.

## Nummers

Aannames A200–A399, vragen V200–V299. Uitgedeeld: A200–A221 en V200–V208 (rondes 9 en 10), A260–A265 en V240–V243
(de meting voor ronde 11), A266–A274 en V244–V246 (11.1), A275–A280 en V247–V249 (11.2a, op zijn eigen branch),
A286–A288 en A290–A295, V251–V252 (11.2a, na het herstel en de tegenlezingen), A281–A285, A289 en V250 (review
R11.1), A296–A303 en V253–V254 (11.2b), A304–A308 en V255–V256 (review R11.2), A309–A312 en V257–V260 (11.3), A313–A316 en V261 (review R11.3). Volgende vrije nummers: **A317 en V262**;
A222–A259 en V209–V239 blijven ongebruikt, zodat de volgorde niet terugspringt. De lessen van het OK-spoor: 21–29
(review R10.0), 36–39 (review R11.1), 41–44 (review R11.2) en 45 (tegenlezing 11.3) in `docs/lessen-uit-reviews.md`; 34 en 35 zijn van het IC-spoor (pull
requests #49 en #53).

- 16 december: #96 (IC-fix) staat in `main` en is in #93 en #98 binnengehaald. Daarna faalt nog één zware test: r6bA4 S2 (`screeningIds` neemt de nieuwe `or.*`-waarden mee); IC-code, de IC-sessie moet `OK_REGISTER_GROEPEN` daar overslaan (zie commentaar in #93). Stapelregel: #93 en #98 staan open, dus alleen criteria of metingen erna.

- 16 december (middag): `origin/main` (#96, #100, IC-herstellen) is met een merge (geen rebase) binnengehaald in `ronde-11-3-gaten` (schoon, geen conflicten) en daarna `ronde-11-3-gaten` in `ronde-11-4-weefsels` (één conflict in het overzicht van `docs/rondeplan.md`, samengevoegd). Beide gepusht. `pnpm check` op beide: test (1358 en 1391 groen), lint, typecheck, build en e2e (405/405) groen; **zwaar rood op één test**: `content/test/r6bA4.test.ts` S2 "screening dekt elke waarde met een bereik". T1 en `prioriteit.test.ts` zijn groen. Oorzaak bewezen: met `or.json` van `main` is S2 groen; de nieuwe `or.*`-waarden van 11.3 (`or.gat_terugveer` e.a., met bereik) komen via `screeningIds` (`content/test/r6bA4-analyse.ts`, regel 313) in de verwachte screening, terwijl het opgeslagen resultaat ze niet kent. Het is IC-code, dus niet door mij aangepast.
- Waar we zijn: #93 (11.3) en #98 (11.4) open, CI rood alleen op die ene IC-test. Volgende stap: 11.4 tegenlezing (subagent `tegenlezer`, blind) als de IC-fix er is of de overleg-sessie het accepteert; daarna criteria 10.3 (alleen docs, mag naast twee open PR's). Niet verder bouwen (stapelregel).
- 16 december (avond): `origin/main` (nu `d877c0a`, met #101: zware test S2 negeert OK-waarden) is met een merge (geen rebase) binnengehaald in `ronde-11-3-gaten` (schoon, alleen drie testbestanden van `main`) en daarna `ronde-11-3-gaten` in `ronde-11-4-weefsels` (schoon). Een andere sessie had dezelfde merges al gepusht (`ec85a48`, `ce059c7`); de bomen waren identiek aan de mijne, dus ik heb niets extra gepusht. `pnpm check` volledig groen op 11.3 (test 1359, zwaar 879, lint, typecheck, build, e2e 405/405) en op 11.4 (test 1392, zwaar 879, lint, typecheck, build, e2e 411/411). De zware S2-test is dus groen met de OK-waarden. Let op: twee keer meldde vitest een worker-timeout (`onTaskUpdate`) ondanks groene tests, door belasting van de machine; draai `pnpm check` nooit twee keer tegelijk. Geen IC-bestanden geraakt, geen nieuwe escalaties.
- Waar we zijn (na #101): #93 en #98 open, CI hoort groen te worden. Volgende stap: 11.4 tegenlezing (subagent `tegenlezer`), daarna criteria 10.3 (alleen docs). Niet verder bouwen (stapelregel).
- **Open escalatie voor het IC-spoor (klein, mechanisch):** laat `screeningIds` de ids van `OK_REGISTER_GROEPEN` overslaan, zoals #96 deed voor de vingerafdruk; het opgeslagen resultaat in `docs/kalibratie/` hoeft dan niet opnieuw. Zonder die fix blijft de CI van #93 en #98 rood op S2.
