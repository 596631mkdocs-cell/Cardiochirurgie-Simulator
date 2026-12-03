# Ronde 17 — De patiënt aan bed (IC-spoor)

Voorgesteld door het overleg na het speelmoment van 2 december 2026 (`docs/speelmomenten/2026-12-02-ic-V1.md`, via
pull request #36). Eén doel: de arts leert de patiënt kennen en onderzoekt hem zoals aan een echt bed. Dit bestand bevat
de criteria van **17.1** (overdracht en uitgangssituatie). 17.2–17.5 volgen, elk met eigen criteria.

## Samenvatting 17.1 (voor de gebruiker)

1. Wat er komt: de verpleegkundige zegt bij de overdracht **waarom** ze belt en wat ze van je vraagt; wat ze zegt is op
   dat moment waar. Komt de aanleiding pas later (alarm na 40–45 s), dan begint de casus aan bed (F1).
2. Elke casus krijgt een voorgeschiedenis (ziekten, thuismedicatie, allergieën) en een **OK-verslag** (F2).
3. Elke casus krijgt zijn **toegangen**: arterielijn, centrale lijn met lumens, perifere infusen, pacedraden, drains,
   tube, katheter; elke pomp staat op een lumen (F3).
4. Nieuw gedrag: een pomp op **stand-by** zetten en hervatten. De spuit blijft in de pomp, dus hervatten gaat zo snel
   als een dosiswijziging (nu 30 s), niet als een nieuwe spuit (nu 180 s) (F10).
5. Getallen in overdracht en verslag die het model ook kent (doses, temperatuur, drains, beademing) komen uit het
   model, niet uit een tweede tekst. Wat per patiënt getrokken is, staat er nooit in.
6. Het beloop verandert niet: alle voorbeeldruns geven bit voor bit dezelfde uitkomst; geen nieuwe engineversie.
7. Beslissingen van jou: hoeveel casussen nu (1), of het verslag aanwijzingen bevat (2), het runlogveld voor stand-by
   (3), de scenarioversie (4), en wie de cartoon van U3 aanpast (5).

## Wat 17.1 wel en niet is

Wel:
- in elke casus: de reden van het telefoontje en de vraag van de verpleegkundige, de voorgeschiedenis, het OK-verslag
  en de lijst met toegangen, als scenario-inhoud met een schema;
- de lopende pompen met dosis, concentratie, mL/u en het lumen waarop ze lopen;
- stand-by en hervatten als handeling in de runner, in het runlog, het logboek, de debrief, de herkenning van
  handelingen en het terugzetten en wat-als van 8c;
- een eenvoudige weergave in de panelen die U3 neerzette (overdracht, tab Patiënt, tab Medicatie, infuuspompen, voorschrijven), zodat de
  gebruiker het kan spelen en de end-to-endtest het ziet (les 25).

Niet:
- de medicatietab, trendcurves en een nieuwe indeling van het bedscherm: dat is U3 (UI-spoor, in `main` sinds #41 en
  #44); 17.1 vult alleen in wat U3 openliet (de knop Stand-by, lumen en toegangen);
- een beperking op lumens (geen vrij lumen, dus eerst een extra infuus prikken): de toegangen zijn in 17.1 een
  overzicht, de app zegt eerlijk wat niet gemodelleerd is;
- wat er in de lijn achterblijft na stoppen of stand-by (doorspuiten geeft een bolus): niet gemodelleerd, en dat staat
  er bij;
- het lichamelijk onderzoek met afwijkingen (17.2), onderzoeken op niveau (17.3), vervolgvragen (17.4) en de collega
  aan bed (17.5);
- een verandering in de fysiologie, het register of de scoreweging.

## Eerst zelf gekeken (stand `main`, 4d370a7; nagespeeld op `main` 136f903 en c758d0c met dezelfde uitkomst)

Probe op V1, patiënt nr. 354 (dezelfde als het speelmoment), eerste 300 s, met de runner zelf; daarna alle elf
casussen met patiënt nr. 354 op t = 0, 60 en 300 s (probe in `.werk/`, niet gecommit).

- **Overdracht (F1).** `apps/web/src/screens/Icu.tsx:470-476` toont "De verpleegkundige van bed 4 belt je over de
  patiënt (68 jaar, CABG ×3 (on-pump), dag 0):" en daarna `handoverText(s)`, dat is `patient.story`
  (`packages/scenario/src/public.ts:26`). Een reden of een vraag staat er niet. In V1: "Overname van de OK om 01:40.
  Beademd en gesedeerd met propofol; lage dosis noradrenaline sinds het einde van de bypass. De patiënt warmt op na de
  operatie. Drains matig productief." Na "Naar bed" komt op 0:20 de melding "De verpleegkundige meldt: patiënt warmt
  op, extremiteiten worden warmer." Geen van de elf `story`-teksten bevat een vraag of een reden om te bellen.
- **Wanneer de aanleiding komt (F1).** In elke casus belt de verpleegkundige op t = 0, maar de eerste melding of het
  eerste alarm komt later: V1 0:20 (opwarmen), V2, V3, V4, V6 en V7 0:30 (een melding van de verpleegkundige), V5 en
  V8 0:40 (monitoralarm), K7 0:40 (alarm), K1 en K6 0:45. In V5 (HF 87 → 176 op 60 s), V8 (op 60 s geen output meer),
  K6 (HF 136 → 68) en K7 (HF 141 → 205) is de toestand op t = 0 nog rustig: een reden die het ritme of de druk noemt,
  zou op het moment van bellen niet waar zijn. Wat de verpleegkundige zegt en wanneer, moet dus uit de toestand van
  dat moment komen.
- **Voorgeschiedenis en OK-verslag (F2).** "Voorgeschiedenis" is nu alleen `patient.diagnosis` ("Drievatslijden").
  Het patiëntdossier (`apps/web/src/icu/Panels.tsx:371`) toont diagnose, ingreep, `story`, leeftijd en gewicht. Het
  schema (`packages/scenario/src/schema.ts:133-162`) heeft geen velden voor ziekten, thuismedicatie, allergieën of een
  OK-verslag. Losse OK-gegevens staan nu in de `procedure`-tekst (V3 "bypasstijd 190 min", V7 "pomptijd 240 min").
- **Toegangen (F3).** Er is geen lijst. De runner leidt lijnen af uit de monitorkanalen
  (`packages/scenario/src/runner.ts:826`: CVC als er een CVD-kanaal is, PAC bij `pap`, LA-lijn bij `lap`, drains als
  `drainMlH` bestaat). V1 geeft `cvc: true, pac: false, la: false, drains: true`. Arterielijn, perifere infusen, tube,
  katheter en lumens staan nergens; de cartoon (`apps/web/src/icu/Results.tsx:190-195`) tekent alleen CVC en PAC.
- **Pompen (F3).** `PumpsPanel` (`Panels.tsx:25`) toont de lopende middelen met concentratie, mL/u en dosis, plus het
  onderhoudsinfuus. V1 bij start: noradrenaline 0,06 µg/kg/min, propofol 2 mg/kg/u, onderhoud 80 mL/u. Geen lumen.
- **Stoppen (F10).** Bestaat al: knop "Stop" in de rij van een lopend middel in het voorschrijfscherm
  (`apps/web/src/icu/Prescribe.tsx:166-168`), alleen te zien als je dat middel opzoekt. De probe: stoppen is
  `infuus_stop` met 15 s vertraging (`order.delay_infusion_stop_s`). 210 s na het stoppen is de noradrenalinestand 0 en
  de plasmaspiegel 0,0118 (uitwas loopt). Opnieuw starten wordt dan `infuus_nieuw`, 180 s, label "(nieuwe spuit)"
  (`runner.ts:725-733`, `order.delay_infusion_new_s`). Een lopende dosis wijzigen is `infuus_wijzigen`, 30 s
  (`order.delay_infusion_change_s`). Een pauze waarbij de spuit in de pomp blijft, bestaat niet.
- **Herkenning.** De casussen hebben 28 `infusion_set`-regels in verwachte en schadelijke handelingen. K7
  `catecholamines_omlaag` telt stoppen (dosis 0) als juist; `hypotheses()` in de runner (`runner.ts:1172-1201`)
  behandelt een stopvoorstel aan de telefoon als dosis 0.
- **Versies.** De scenarioversie staat in de vingerafdruk van de gevoeligheidsanalyse van 6b-A.4 (pull request #37,
  `modelVingerafdruk`) en de vastlegging v2/v3 wordt getoetst op de versies van V2 en V7
  (`content/test/ronde6.test.ts:309-310`). Een nieuwe versie vraagt dus een nieuwe vastlegging en een nieuwe
  analyse (ongeveer een uur), en maakt eerder bewaarde runs niet meer terug te zetten (`rewind.ts:31`).
- **UI-ronde U3 (in `main`: #41 en de aanvulling #44; #38 is gesloten).** De tab Medicatie (`MedicationPanel`,
  `apps/web/src/icu/Prescribe.tsx:255-290`) toont per lopende pomp dezelfde rij als voorschrijven, met een knop
  "Stand-by" die uit staat (`Prescribe.tsx:186`) en de tekst "Stand-by zetten … kan nog niet in de simulator; dat komt
  met IC-ronde 17.1" (`Prescribe.tsx:283`). De cartoon (`apps/web/src/icu/Bedside.tsx:89` en `:124`) trekt in elke
  casus elke pomplijn naar "de centrale lijn in de hals", ook bij de zuigelingen. De overdracht is ongewijzigd
  (`apps/web/src/screens/Icu.tsx:538-541`: "belt je over de patiënt", dan `story`). Op c758d0c geeft de probe
  hetzelfde: stoppen 15 s, opnieuw starten 180 s als "(nieuwe spuit)"; `ENGINE_VERSION` 0.6.0.

## Acceptatiecriteria

Tests in `content/test/ronde17-1.test.ts` (inhoud, runner, runlog), `apps/web/src/icu/ronde17-1.test.ts` (wat de
panelen tonen) en `e2e/run.mjs` (blok "R17.1"). Elke test wordt eerst rood gezien op `main` en daarna met een
mutatie (les 6).

### F1 — De overdracht zegt waarom er gebeld wordt

| | Criterium | Test | `main` nu |
| --- | --- | --- | --- |
| R1 | Elke casus heeft een `handover` met de vorm (`telefoon` of `aan_bed`), de reden en de vraag van de verpleegkundige; geen van de drie is leeg | `ronde17-1.test.ts` "R1: elke overdracht heeft vorm, reden en vraag" | geen veld; de modal zegt altijd "belt je" zonder reden |
| R2 | De modal begint met de vorm die de casus geeft ("belt je, omdat …" of "aan bed vertelt de verpleegkundige …") en eindigt met haar vraag | e2e "R17.1 overdracht V1"; `icu/ronde17-1.test.ts` "R2: tekst volgt de vorm" | altijd "belt je over de patiënt" |
| R3 | Een getal in de reden komt uit het model op t = 0 via een sjabloon (`{map}`, `{hr}`, …), gelijk aan wat de monitor op t = 0 toont na afronding (les 28); alleen variabelen die aan bed zichtbaar zijn mogen in het sjabloon | `ronde17-1.test.ts` "R3: getallen uit het model, alleen zichtbare variabelen" (met patiëntnrs. 0, 354 en 20 andere) | n.v.t. |
| R4 | Reden en vraag noemen geen blinde term, de titel of een leerdoel; de test B1 van ronde 2 dekt ze | `ronde2.test.ts` B1 uitgebreid | B1 kent alleen `story` |
| R5 | Wat de verpleegkundige zegt, is waar op het moment dat ze het zegt (les 20). Elke bewering in de reden (ritme, druk, drains, ademhaling, huid) heeft een voorwaarde op de toestand op t = 0 (`when`, zoals bij de antwoorden van collega's); de test speelt patiëntnr. 0, 354 en twintig andere en eist dat elke voorwaarde dan geldt. Mutatie: de reden van V5 "het ritme is snel" faalt. Komt de aanleiding later (V5, V8, K1, K6, K7), dan is de vorm `aan_bed` en blijft de melding of het alarm op het moment van het script | `ronde17-1.test.ts` "R5: de reden is waar op t = 0" | de modal zegt "belt je" ook als er nog niets is |

### F2 — Voorgeschiedenis en OK-verslag

| | Criterium | Test | `main` nu |
| --- | --- | --- | --- |
| H1 | Elke casus heeft een voorgeschiedenis (ziekten, thuismedicatie, allergieën, preoperatieve functie) en een OK-verslag (ingreep, tijden, afgaan van de bypass, bloedproducten en protamine, echo aan het eind, bijzonderheden, overdracht naar de IC) | `ronde17-1.test.ts` "H1: elke casus heeft voorgeschiedenis en OK-verslag" | alleen `diagnosis` |
| H2 | Beide staan tijdens het spelen in het patiëntdossier; de overdracht noemt de voorgeschiedenis in één regel en verwijst naar het verslag | e2e "R17.1 dossier V1" | dossier toont diagnose en `story` |
| H3 | Wat het model op t = 0 ook kent (doses van de lopende pompen, temperatuur, drainproductie, beademingsstand, pacedraden) komt in het verslag via het sjabloon, niet als getypt getal. Mutatie: een andere startdosis in de casus verandert de tekst | `ronde17-1.test.ts` "H3: verslag volgt de startstand" | n.v.t. |
| H4 | Het verslag verklapt niets van de patiënt dat getrokken is: voor patiëntnummer 0 en twintig andere is de tekst gelijk, op de waarden van zichtbare variabelen na; een sjabloon met een niet-zichtbare variabele faalt bij het laden met het id | `ronde17-1.test.ts` "H4: niets wat getrokken is" | n.v.t. |
| H5 | Geen blinde term, titel of leerdoel in voorgeschiedenis en verslag (B1 uitgebreid) | `ronde2.test.ts` B1 | n.v.t. |
| H6 | Bij beslispunt 2a: elke casus noemt in een veld `clues` welke zinnen uit voorgeschiedenis en verslag een aanwijzing zijn, met waarom. Elke zin staat letterlijk in de tekst; de debrief toont ze na afloop onder "Aanwijzingen in de overdracht", nooit tijdens het spelen | `ronde17-1.test.ts` "H6: aanwijzingen bestaan en staan pas in de debrief"; e2e "R17.1 debrief V1" | n.v.t. |

### F3 — Toegangen en pompen

| | Criterium | Test | `main` nu |
| --- | --- | --- | --- |
| L1 | Elke casus heeft een lijst toegangen (soort, plaats, lumens). De lijst en het model zijn het in beide richtingen eens: arterielijn ⇔ kanaal `abp`, CVC ⇔ `cvp`, PAC ⇔ `pap`, LA-lijn ⇔ `lap`, pacedraden ⇔ `pacingWires`, drains ⇔ `drainMlH`, tube ⇔ mechanische beademing. Mutatie: één regel weg geeft een fout met casus en soort | `ronde17-1.test.ts` "L1: toegangen kloppen met het model" | geen lijst |
| L2 | `findingsHints` (wat het onderzoek over lijnen zegt) komt uit dezelfde lijst, niet meer uit de monitorkanalen | `ronde17-1.test.ts` "L2: één bron voor lijnen" | afgeleid uit kanalen (`runner.ts:826`) |
| L3 | Elke startpomp en het onderhoudsinfuus staan op een lumen dat bestaat; nooit meer pompen dan lumens bij de start | `ronde17-1.test.ts` "L3: startpompen hebben een lumen" | geen lumen |
| L4 | Een middel dat tijdens het spelen start, krijgt het eerste vrije lumen. Is er geen vrij lumen, dan staat er "geen vrij lumen; in het echt eerst een extra toegang (niet gemodelleerd)" en loopt het middel wel | `ronde17-1.test.ts` "L4: nieuw middel op een vrij lumen"; `icu/ronde17-1.test.ts` | n.v.t. |
| L5 | De tab Medicatie en het pompenpaneel tonen per pomp het lumen; het dossier (tab Patiënt) toont de toegangen. Bij 5a tekent de cartoon elke pomplijn naar de toegang waarop de pomp loopt (uit dezelfde lijst, les 1); een casus zonder centrale lijn in de hals tekent er geen | e2e "R17.1 toegangen V1" en "R17.1 toegangen K1" | geen lumen, geen toegangen; de cartoon tekent alles naar de hals |

### F10 — Stoppen en stand-by

| | Criterium | Test | `main` nu |
| --- | --- | --- | --- |
| S1 | Stand-by op een lopende pomp zet de stand na dezelfde vertraging als stoppen (15 s) op 0. Voor de engine is het hetzelfde als stoppen: de toestand van de patiënt is bit voor bit gelijk aan een run met stoppen op hetzelfde moment, tot er iets anders gebeurt | `ronde17-1.test.ts` "S1: stand-by is voor de patiënt stoppen" | geen stand-by |
| S2 | Hervatten vanuit stand-by is een eigen opdracht (`infuus_hervat`) met de vertraging van een dosiswijziging (`order.delay_infusion_change_s`, nu 30 s), standaard op de dosis van vóór de stand-by; een andere dosis mag. Na stoppen blijft opnieuw starten een nieuwe spuit (180 s) | `ronde17-1.test.ts` "S2: hervatten gaat als een wijziging, stoppen niet" | herstart na stoppen 180 s, "(nieuwe spuit)" |
| S3 | Een toestand die eindigt verdwijnt ook (les 15): stand-by → hervatten → stand-by → stoppen → starten. Na stoppen is de stand-by weg en is starten weer een nieuwe spuit; het paneel volgt elke stap | `ronde17-1.test.ts` "S3: heen en terug" | n.v.t. |
| S4 | Een pomp op stand-by staat als "stand-by" met de bewaarde dosis en een knop "Hervatten"; een gestopte pomp verdwijnt (zoals nu). De knop "Stand-by" in de tab Medicatie gaat aan en de tekst "kan nog niet" verdwijnt; een pomp op stand-by blijft in de tab staan | e2e "R17.1 stand-by V1" (vervangt de U3-controle op de uitgezette knop); `icu/ronde17-1.test.ts` | knop Stand-by staat uit, met "kan nog niet" |
| S5 | Voor de herkenning is stand-by gelijk aan stoppen (dosis 0) en hervatten gelijk aan het zetten van die dosis. K7 `catecholamines_omlaag` telt stand-by van adrenaline zoals stoppen; V1 `vasopressor_zonder_vulling` telt hervatten op ≥ 0,15 zoals ophogen | `ronde17-1.test.ts` "S5: herkenning gelijk aan stoppen en zetten" | n.v.t. |
| S6 | Logboek en debrief zeggen "noradrenaline op stand-by" en "noradrenaline hervat (0,06 µg/kg/min)", niet "gestopt" of "nieuwe spuit" | `ronde17-1.test.ts` "S6: woorden in logboek en debrief" | n.v.t. |
| S7 | Een runlog met stand-by speelt exact na (uitkomsthash live = replay), en terugzetten (8c.1) en één handeling anders (8c.2) werken op een run met stand-by: terugzetten na de stand-by en hervatten geeft exact dezelfde run | `ronde17-1.test.ts` "S7: replay, terugzetten en wat als met stand-by" | n.v.t. |
| S8 | Eerlijk label bij stoppen en stand-by: "Niet in het model: wat er in de lijn achterblijft; doorspuiten geeft in het echt een bolus" | `icu/ronde17-1.test.ts` "S8: label bij stoppen" | geen label |

### Wat niet mag veranderen

| | Criterium | Test | `main` nu |
| --- | --- | --- | --- |
| N1 | Alle voorbeeldruns geven bit voor bit dezelfde uitkomst als op de basis van de bouwbranch, vastgelegd vóór de eerste wijziging (hash vanaf t = 0, les 7); een runlog zonder stand-by heeft geen nieuw veld | `ronde17-1.test.ts` "N1: voorbeeldruns ongewijzigd" | referentie wordt vóór de bouw vastgelegd |
| N2 | `ENGINE_VERSION` blijft 0.6.0; de engine verandert niet | `ronde17-1.test.ts` "N2" | 0.6.0 |
| N3 | Scenarioversie volgens beslispunt 4. Bij 4a: de versies blijven, en de vingerafdruk van 6b-A.4 en de vastlegging v3 blijven geldig | `ronde6.test.ts` en de test van 6b-A.4 blijven groen | groen |
| N4 | Geen klinisch getal in code: lumens, tijden en doses van de casussen staan in de casus (inhoud), vertragingen in het register; de nieuwe velden zijn placeholder (`clinical_review.validation_status`) | `pnpm lint`; `ronde17-1.test.ts` "N4" | n.v.t. |
| N5 | "Trainingssimulatie, geen klinisch hulpmiddel" en "fictieve patiënt" blijven zichtbaar in overdracht en dossier | e2e "R17.1 dossier V1" | zichtbaar |

Lessen uit de reviews die hier gelden: 5 (S4: de knop zegt niet "kan nog niet" als hij werkt, en stand-by heet niet
"gestopt"), 6 (mutatieproef bij R5, L1, H3, S1), 7 (exacte hash bij N1), 15 (S3), 17 (N1 stelt niets vrij), 19 (de
end-to-endtest pauzeert vóór de controles), 20 (R5: de tekst volgt de toestand, geen marge), 22 (S2: wat de melding
belooft, doet de volgende handeling), 25 (R2, H2, H6, L5, S4 end-to-end), 27 (N3), 28 (R3, H3).

## Vooraf door experts vast te leggen

Tot dan schrijft de bouwer verdedigbare placeholders, als zodanig gemarkeerd (aannames A470–A489, vragen V360–V369).

1. Per casus: waarom belt een verpleegkundige op dat moment, en wat vraagt ze? Of komt de arts op dat moment al aan bed?
2. Wat staat in een echt OK-verslag en in de overdracht van de anesthesioloog na een CABG of klepoperatie bij een
   volwassene, en na een VSD- of Fallotcorrectie bij een zuigeling? Welke getallen zijn gebruikelijk (pomptijd,
   afklemtijd, vochtbalans, bloedproducten)?
3. Welke toegangen heeft zo'n patiënt standaard (plaats van de arterielijn, CVC met hoeveel lumens, PAC of LA-lijn bij
   kinderen, perifere infusen), en welke pomp loopt waar?
4. Stand-by in de praktijk: welke middelen, hoe lang mag een spuit stand-by staan, hoe snel loopt een hervatte pomp weer
   op dosis, en wat is het risico bij doorspuiten?
5. Bij beslispunt 2a: welke aanwijzing hoort per casus in voorgeschiedenis of verslag, en welke is te veel?

## Besluiten van de gebruiker (3 december 2026)

1a, 2a + d, 3a (met een aanvulling), 4a, 5a.

- **2d (nieuw): om een aanwijzing vragen, op elk niveau, standaard uit.** Naast 2a krijgt de cursist de mogelijkheid
  om tijdens het spelen naar de aanwijzingen te vragen, ook als specialist. De mogelijkheid staat standaard uit en gaat
  aan in de instellingen. Criteria H7–H9 hieronder.
- **3a met de aanvulling "alle runs opslaan als trainingsdata".** Nu bewaart de app alleen de laatste 20 runs
  (`apps/web/src/sim/session.ts:480`, `localStorage`). Alles bewaren raakt opslag en export, niet alleen 17.1, en valt
  buiten het IC-spoor; het staat als eigen voorstel in `docs/sporen/ic-17.md` (open punt 1) en wordt niet in 17.1
  gebouwd. Het runlogveld voor stand-by (3a) is wel zo gekozen dat zulke runs later volledig na te spelen zijn.

| | Criterium (door 2d) | Test | `main` nu |
| --- | --- | --- | --- |
| H7 | Instelling "Aanwijzingen op verzoek" staat standaard uit; uit is er tijdens het spelen geen knop en verandert er niets (N1 geldt ongewijzigd) | `icu/ronde17-1.test.ts` "H7: standaard uit"; e2e "R17.1 aanwijzing uit" | geen instelling |
| H8 | Aan, op elk niveau (co-assistent, aios, specialist): een knop "Aanwijzing" toont de volgende nog niet getoonde zin uit `clues` (zonder het waarom, dat blijft voor de debrief); geen blinde term (B1) | `ronde17-1.test.ts` "H8: één aanwijzing per vraag, op elk niveau"; e2e "R17.1 aanwijzing aan" | n.v.t. |
| H9 | Elke vraag om een aanwijzing staat in het runlog en in de debrief ("aanwijzing gevraagd om 4:12"); de score verandert er niet door; replay, terugzetten en wat als blijven exact (zoals S7) | `ronde17-1.test.ts` "H9: vraag in runlog en debrief, score gelijk" | n.v.t. |

## Beslispunten (beantwoord, zie hierboven)

1. **Hoeveel casussen in 17.1.** a) alle elf casussen (voorstel): F1 geldt voor elke casus, en het schema kan de
   velden dan verplicht maken; b) alleen V1 nu, de rest in een later subdoel, met optionele velden. Zonder keuze: a.
2. **Aanwijzingen in voorgeschiedenis en OK-verslag.** a) zoals een echt verslag: met de feiten die bij de casus horen
   (in V1 bijvoorbeeld de temperatuur bij aankomst en de vochtbalans op de OK), nooit de diagnose of iets wat per
   patiënt getrokken is (voorstel); b) neutraal, zonder aanwijzing; c) per niveau: de aanwijzing alleen voor
   co-assistent en aios. Zonder keuze: a. De debrief noemt na afloop welke zinnen de aanwijzing waren en waarom (H6),
   en het verslag van 17.1 zet ze per casus in een tabel, zodat een clinicus ze kan beoordelen.
3. **Stand-by in het runlog.** Dit raakt het runlog- en exportformaat. a) een optioneel veld `standby: true` op
   `infusion_set` met dosis 0, in `dsim-runlog/1` (voorstel): oude runlogs blijven gelijk en spelen exact na, en elke
   regel die stoppen herkent, herkent ook stand-by; b) een nieuw handelingstype `infusion_standby`, waarbij elke
   herkenningsregel voor stoppen moet worden aangepast. Zonder keuze: a.
4. **Scenarioversie.** De nieuwe velden zijn tekst en veranderen geen beloop. a) de versies blijven gelijk, met als
   bewijs N1: alle voorbeeldruns bit voor bit gelijk (voorstel). De vastlegging v3 en de analyse van 6b-A.4 blijven
   geldig en bewaarde runs blijven terug te zetten; een oude run toont bij naspelen de nieuwe overdracht. b) alle elf
   versies omhoog: dan eerst een vastlegging v4 (alleen de versies verschillen) en de analyse van 6b-A.4 opnieuw
   (ongeveer een uur), en eerder bewaarde runs zijn niet meer terug te zetten. Zonder keuze: a.
5. **De cartoon van U3 (buiten het IC-spoor).** De cartoon trekt nu elke pomplijn naar een centrale lijn in de hals,
   in elke casus. Met de toegangen uit 17.1 klopt dat niet meer voor elke casus (bij een zuigeling kan de lijn
   bijvoorbeeld in de lies of transthoracaal zitten; vraag 3 hieronder). a) 17.1 past `icu/Bedside.tsx` klein aan:
   de lijnen gaan naar de toegang uit de lijst, met een end-to-endcontrole; het UI-spoor hoort het via de werkstand
   (voorstel). b) 17.1 levert alleen de gegevens (toegang en plaats per pomp); het UI-spoor tekent het in een eigen
   ronde. Tot dan zegt de cartoon "lijnen schematisch" en klopt hij niet met de lijst. Zonder keuze: a.

## Kleine keuzes, door de bouwer gemaakt

| Keuze | Reden |
| --- | --- |
| `story` blijft als korte overdracht; reden, vraag, voorgeschiedenis, verslag en toegangen zijn nieuwe velden | Bestaande tests (B1) en voorbeeldruns blijven gelijk |
| Toegangen zijn een overzicht; geen beperking op lumens | F3 vraagt om overzicht; een beperking is nieuw spelgedrag, later |
| Hervatten gebruikt de bestaande vertraging `order.delay_infusion_change_s` | De spuit zit nog in de pomp; geen nieuw klinisch getal nodig |
| Stand-by heeft geen tijdslimiet binnen een casus | Casussen duren hooguit 30 min; een limiet is een expertvraag (vraag 4) |
| Hervatten staat standaard op de dosis van vóór de stand-by | Dat is wat de pomp onthoudt |
| Collega's aan de telefoon kennen stand-by niet als voorstel; voorstellen blijven als nu | Het gesprek is 17.5 |
| In sjablonen alleen variabelen die aan bed zichtbaar zijn | Getrokken eigenschappen mogen niet uitlekken (H4) |
| Nummers: aannames A470–A489, vragen V360–V369 | Eigen blok voor ronde 17, naast 8c (A450–A469, V350–V359) |
| Voorwaarden bij de reden (R5) in dezelfde vorm als `when` van de collega-antwoorden | Bestaand schema (`ConditionSchema`); geen nieuwe taal |
| Casussen waarvan de aanleiding later komt, beginnen aan bed; het script verschuift niet | Een verschoven melding verandert het beloop en de voorbeeldruns (N1) |
| Deze versie vervangt de criteria op `claude/peaceful-johnson-dg8smk` (2 december, niet gebouwd) | Dezelfde opdracht, nu bijgewerkt voor U3 en R5; die branch kan weg |
| 17.1 bouwt vanaf `main` met U3 erin; geen wachttijd meer | U3 is samengevoegd (#41, #44) en het IC-spoor heeft nog één open pull request (#37) |
