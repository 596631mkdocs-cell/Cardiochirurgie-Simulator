# Ronde 17 — De patiënt aan bed (IC-spoor)

Voorgesteld door het overleg na het speelmoment van 2 december 2026 (`docs/speelmomenten/2026-12-02-ic-V1.md`, via
pull request #36). Eén doel: de arts leert de patiënt kennen en onderzoekt hem zoals aan een echt bed. Dit bestand bevat
de criteria van **17.1** (overdracht en uitgangssituatie) en, onderaan, van **17.3** (onderzoeken op niveau,
opgeknipt in 17.3a–d). 17.2, 17.4 en 17.5 volgen, elk met eigen criteria.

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


---

# 17.3 — Onderzoeken op niveau (17.3a gebouwd; b–d nog niet)

Branch `ronde-17-3-criteria`, vanaf `claude/hopeful-mayer-sw7afz` (#50, 17.1). Uit het speelmoment van 2 december:
F8 (een 12-afleidingen-ECG), F9 (thoraxfoto), F11 (echo) en F16 (veneus bloedgas). Opgeknipt in vier subdoelen, elk
met een eigen branch en pull request, gestapeld in de volgorde a, b, c, d.

## Samenvatting 17.3 (voor de gebruiker)

1. **17.3a ECG:** het model maakt zelf twaalf afleidingen. Ritme, frequentie, as, geleiding en ischemie volgen de
   toestand. Een naspeelbaar prototype in `scripts/dev/r17_3_ecg/` laat per casus zien dat het klopt.
2. **17.3b echo:** een verslag in een vaste indeling, met de metingen die het model kan geven. Wat het niet kan
   (kleppen, wandbeweging), zegt het met een vaste zin.
3. **17.3c bloedgas:** een veneus bloedgas met pH, pCO2, HCO3, BE, natrium, kalium, geïoniseerd calcium, chloride en
   glucose. Daarvoor krijgt de engine elektrolyten als nieuwe toestand.
4. **17.3d thoraxfoto:** een schematische foto en een systematisch verslag. De lijnen volgen de toegangen uit 17.1, en
   pleuravocht staat los van atelectase.
5. Besloten op 3 december (speelmoment, beslispunten 2 en 3): het model maakt het ECG zelf, en beelden alleen onder een
   licentie zonder beperking tot niet-commercieel.
6. Voor jou: elektrolyten als nieuwe toestand met engineversie 0.7.0 (beslispunt 1), en of kalium het ECG en het ritme
   al in 17.3 beïnvloedt (beslispunt 2); K6 leest op het ECG als 2:1-blok (beslispunt 5).

## Wat 17.3 wel en niet is

- **Wel:** uitslagen die uit de toestand van het model komen en meegaan met het beloop. Elk getal heeft een afleiding
  in de code en constanten in het register, allemaal placeholder.
- **Niet:**
  - echte beelden of ECG's uit een databank;
  - een bewegend echobeeld;
  - een klepmodel;
  - een nier- of volledig elektrolytenmodel;
  - een groot ECG-scherm (dat doet het UI-spoor, F8 in U3; 17.3a levert de gegevens en een eenvoudige weergave in de
    uitslag);
  - lichamelijk onderzoek (17.2).

## Eerst zelf gekeken (`60f9236`, probe `.werk/p173.ts`, variant 0)

- **Uitslagen.** Alle uitslagen komen uit `sampleLab` (`packages/physio-engine/src/measurement.ts:358`). Die doet
  altijd tien gauss-trekkingen; acht ervan worden gebruikt.
- **Uitkomsthash.** De hash telt de `values` van elke uitslag mee (`runner.ts`, `outcomeHash`). Elf voorbeeldruns
  vragen een uitslag aan:
  - ECG: V5-goed, K6-goed, K7-goed;
  - echo: V2-goed;
  - VBG: V4-goed;
  - ABG, CO en stolling: de rest.
- **Ritmes.** Bij de start is elke casus in sinusritme. Omslagen zonder behandeling:
  - V5 naar boezemfibrilleren op 41 s (176/min);
  - V8 naar VF op 41 s;
  - K6 naar totaal AV-blok op 46 s (ventrikel 69, boezem 138);
  - K7 naar JET op 41 s (205, boezem 145);
  - V4 naar VT op 1141 s (185);
  - V3 naar VF op 671 s;
  - V1, V2, V6 en K1 later naar PEA, met ischemie.
- **ECG nu.** Een ECG-uitslag bewaart alleen `hr` en een ritmebeschrijving (`ecg: {rhythm, hr, paced, pacing,
  ischemia, …}`). De tekst is "Automatische meting: frequentie ca. N/min". Bij VF bewaart de uitslag toch een hr van
  119,5 (V3) en zegt dan "geen frequentie te bepalen".
- **Echo nu.** Volwassenen op t = 0: LVEDD 48 mm, LVEF 60–63 %, TAPSE 22–23 mm. Zuigelingen: LVEDD 24 mm, LVEF 80 %.
  Bij de omslagen gaan de getallen mee (V4 na VT: LVEF 22 %, TAPSE 8 mm).
- **VBG en thoraxfoto:** zie 17.3c en 17.3d.

## Acceptatiecriteria

Tests in `content/test/ronde17-3.test.ts` (engine, uitslagen, runner), `apps/web/src/icu/ronde17-3.test.ts` (panelen)
en `e2e/run.mjs` (blok "R17.3"). Elke test wordt eerst rood gezien op de basis en daarna met een mutatie (les 6).

### 17.3a — Twaalf afleidingen uit het model

**Wat het is.** Het model maakt zelf een 12-afleidingen-ECG (besluit 3 december). Eén hartvector, die uit golfjes per
slag wordt opgebouwd, wordt geprojecteerd op de twaalf afleidingen. Daardoor kloppen de afleidingen onderling altijd.
Ritme, frequentie, as, geleiding (RBTB, oud infarct), ischemie en pacing komen uit de toestand die de ECG-uitslag nu al
bewaart, aangevuld met registerwaarden (`ecg.*`, 49 stuks, allemaal placeholder, eigen modelkeuze). **Wat het niet is:**
geen QT-model, geen elektrolyteffect (kalium krijgt alleen een ingang, beslispunt 2), geen voltages per lichaamsbouw,
geen regionale ischemie. Het scherm zegt dat.

**Ontwerp en proef.** `scripts/dev/r17_3_ecg/` (fysica-ontwerper, 3 december; README met model, registervoorstel en
open vragen). `npx vite-node scripts/dev/r17_3_ecg/proef.ts` tekent elke casus op t = 0 en bij de eerste ritmeomslag
(plus K6 met DDD en VVI en vier synthetische toestanden), meet uit de twaalf signalen zonder de toestand te kennen, en
stopt met code 1 bij een FAIL. Nagespeeld op `ronde-17-3-criteria`: 27 van 27 momenten PASS; `proef.ts mutatie`: 21
van 21 mutaties rood; `proef.ts determinisme`: 23 momenten bit voor bit gelijk, AF met 20 andere zaden 20/20 PASS.
SVG's in `.werk/r17_3_ecg/`.

De drempels hieronder zijn testconventies van de meetfunctie, geen klinische normen.

| | Criterium | Test | Nu (`60f9236`) |
| --- | --- | --- | --- |
| A1 | Eén vector: Einthoven (I + III = II, en de afleidingen van Goldberger) klopt op elk monster (≤ 1e-9 mV), en V1–V6 passen op één horizontale vector (≤ 10 %). | `content/test/ronde17-3.test.ts` "A1: afleidingen uit één vector" | alleen afleiding II op de monitor |
| A2 | De frequentie uit het signaal is de frequentie van de uitslag ± 2 % (AF: binnen 3 standaardfouten). Afleiding II geeft hetzelfde zodra het QRS in II minstens 0,25 mV is (testgrens). | `ronde17-3.test.ts` "A2: frequentie per casus, t = 0 en omslag" | tekst "frequentie ca. N/min" |
| A3 | Regelmaat: RR-variatie ≤ 2 %, behalve bij AF (≥ 10 %, ook met 20 andere zaden). | `ronde17-3.test.ts` "A3: regelmaat en AF" | – |
| A4 | Boezems: sinus en PEA hebben een P vóór elk QRS (PR ± 20 ms van het register); AF fibrillatiegolven zonder P; totaal AV-blok en JET losse P-toppen op de boezemfrequentie van het model ± 3 %; VT geen P. | `ronde17-3.test.ts` "A4: boezemactiviteit per ritme" | – |
| A5 | QRS-breedte ± 12 ms van de registerwaarde voor die geleiding (normaal, RBTB, ventriculair). | `ronde17-3.test.ts` "A5: QRS-breedte" | – |
| A6 | Frontale as uit I en aVF ± 8° van de registeras (per populatie en per soort slag); horizontale richting ± 10°. | `ronde17-3.test.ts` "A6: as" | geen as |
| A7 | Ischemie: ST per afleiding ± 0,03 mV van de projectie van de ST-vector (daling in II en V5, stijging in aVR); zonder ischemie ± 0,03 mV van nul. Afleiding II geeft dezelfde ST als de monitor nu. | `ronde17-3.test.ts` "A7: ST volgt ischemie" | ST alleen op de monitor |
| A8 | Pacing: spikes A, V of A+V volgens modus en `pacedAtria`, inclusief Wenckebach en 2:1 uit het slagenrooster van de monitor. Test: K6 met AAI, VVI en DDD. | `ronde17-3.test.ts` "A8: pacemakerspikes per modus" | spikes alleen op de monitor |
| A9 | Geleiding per casus: RBTB geeft een late R in V1 en een late S in I (K7); een oud infarct geeft een Q ≥ 30 ms in minstens twee afleidingen van zijn gebied en niet daarbuiten (V8, voorwand). | `ronde17-3.test.ts` "A9: RBTB K7, infarct V8" | – |
| A10 | Elke rij van de mutatietabel van de proef wordt een test (`it.each`) die rood moet worden. | `ronde17-3.test.ts` "A10: mutaties rood" | – |
| A11 | Naspeelbaar: zaad `deriveSeed(run-zaad, 'ecg12:' + id)`, eigen stromen, geen trekking uit de engine. Twee keer tekenen geeft bit voor bit hetzelfde; `r17_1_referentie.ts --controle` blijft gelijk; geen nieuw veld in runlog, replay of export (de signalen worden bij het tonen berekend). | `ronde17-3.test.ts` "A11: determinisme en N1" | – |
| A12 | Eén afleiding II: de ritmestrook in de uitslag en II van het 12-afleidingen-ECG zijn hetzelfde signaal. `results.test.ts` (C4) en `strip-ddd*.test.ts` blijven groen of worden met reden herschreven. | `apps/web/src/icu/ronde17-3.test.ts` "A12: één II" | strook uit `monitor/signals.ts` |
| A13 | Weergave (beslispunt 4a): de ECG-uitslag toont 3×4 plus ritmestrook II, met de ijkpuls en de papiersnelheid. Wat getoond wordt, telt de debrief (les 1). | `apps/web/src/icu/ronde17-3.test.ts` "A13: 3×4 in de uitslag" en e2e "R17.3 ECG" | één strook |
| A14 | Eerlijk: het scherm zegt wat niet gemodelleerd is (QT, elektrolyten, voltages, regionale ischemie) en, waar de P in de T valt, dat de koppeling niet te zien is. | e2e "R17.3 eerlijke labels" | – |
| A15 | K6 (zie beslispunt 5): de dissociatie is in 10 s te zien (verloop van de P tegen het QRS ≥ 80 ms), of het besluit dat 2:1 het beeld is, staat in de debrief. | `ronde17-3.test.ts` "A15: K6 dissociatie" | ventrikel 68,7 tegen boezem 138,0 (2,008:1), verloop 32 ms in 10 s |

**Bevindingen van het ontwerp, meegenomen in de beslispunten:**
- K6 leest bij de omslag als 2:1-blok in plaats van totaal AV-blok. Het ECG is trouw aan de toestand; de oorzaak is
  `rhythm.avb_escape_rate` tegen `hemo.hr0` (beslispunt 5).
- Bij een gepacete as rond −30° wordt het QRS in II kleiner dan de P; de placeholder staat daarom op −70°. Dat blijft
  een eis aan de registerwaarden, en A2 telt II alleen bij een QRS ≥ 0,25 mV.
- Bij DDD die de boezems volgt op 140/min valt de P in de T; A14 zegt dat op het scherm.
- K7 krijgt een RBTB en V8 een oud voorwandinfarct als casuseigenschap (override in `patient.baseline`, geen
  schemawijziging). De casustekst zegt dat niet; aanname A479.

### 17.3b — Echoverslag

**Wat het is.** Een echoverslag in een vaste Nederlandse indeling, met de metingen die het model kan geven en een
eerlijke regel voor wat het niet kan. **Wat het niet is:** geen bewegend echobeeld, geen klepmodel, geen regionale
wandbeweging.

| | Criterium | Test | Nu (`60f9236`) |
| --- | --- | --- | --- |
| E1 | Het verslag heeft een vaste indeling. Elke kop staat er altijd, en een onderdeel zonder model zegt dat met een vaste zin. Koppen: linkerventrikel, rechterventrikel, boezems, kleppen, pericard, vena cava inferior, conclusie. | `content/test/ronde17-3.test.ts` "E1: vaste indeling, elke kop" | zes losse rijen en één tekstregel (`measurement.ts:465-489`, `Panels.tsx:201-210`) |
| E2 | Nieuwe metingen komen uit de toestand van het model, met de afleiding in de code en de constanten in het register: LVESD (uit LVEDD en EF), slagvolume en VTI in de LVOT (uit het slagvolume van het model en een LVOT-diameter per populatie), een geschatte RVSP (uit de systolische PAP, of uit het model als er geen PA-lijn is) en MAPSE. Mutatieproef: verandert de contractiliteit of de vulling, dan gaan deze metingen mee, en geen enkele blijft vast staan. | `ronde17-3.test.ts` "E2: metingen volgen de toestand (mutatie contractiliteit en vulling)" | alleen LVEDD, LVEF, TAPSE, VCI, VCI-variatie, pericardvocht |
| E3 | Kleppen staan in het verslag als "niet beoordeeld in de simulatie" plus wat de casus zegt (bijvoorbeeld "klepprothese mitralis (OK-verslag)"). Er komt nooit "geen afwijkingen" of "normaal" bij iets dat niet gemodelleerd is (les 5, "Eerlijk labelen"). | `ronde17-3.test.ts` "E3: kleppen eerlijk gelabeld" | regel "Kleppen en regionale wandbeweging worden in deze versie niet gemodelleerd" |
| E4 | Bij zuigelingen hebben metingen referenties per populatie. Zijn er nog geen z-scores, dan zegt het verslag dat met een vaste zin. | `ronde17-3.test.ts` "E4: referenties per populatie" | referenties uit het profiel; geen z-scores |
| E5 | De bevindingen in woorden (septum plat, collaps rechter atrium, geen gecoördineerde contracties) blijven gelijk aan nu, met dezelfde drempels. De interpretatiesleutel `echoKey` blijft geldig: de antwoordopties en de waarheid veranderen niet. | bestaande tests en `ronde17-3.test.ts` "E5: sleutel en woorden ongewijzigd" | – |
| E6 | Wat het paneel toont, telt de debrief (les 1). De rijen in de uitslag en de getallen in de debrief komen uit hetzelfde `values`-object. | `apps/web/src/icu/ronde17-3.test.ts` "E6: paneel = debrief" | – |

### 17.3c — Veneus bloedgas met elektrolyten

**Wat het is.** Een veneus bloedgas zoals het ook in het echt verschijnt: pH, pCO2, HCO3, BE, lactaat, ScvO2 en pvO2,
plus natrium, kalium, geïoniseerd calcium, chloride en glucose. **Wat het niet is:** geen volledig nier- of
elektrolytenmodel; geen magnesium in het bloedgas (dat is een aparte bepaling, zie beslispunt 3).

Eerst gezien (probe `.werk/p173.ts`, variant 0):
- Het VBG van nu bevat alleen ScvO2, pvO2 en lactaat (`measurement.ts:381-386`).
- De engine kent geen enkel elektrolyt (zoeken in `packages/`: alleen geneesmiddelnamen).
- Bij V6, na de omslag naar PEA (t = 1140 s), gaf het VBG een ScvO2 van 0,59 % en een pvO2 van 1. Dat is onfysiologisch
  laag en hoort bij 17.3c (C6).

| | Criterium | Test | Nu |
| --- | --- | --- | --- |
| C1 | Het VBG toont veneuze pH, pCO2, HCO3 en BE. De veneuze pCO2 komt uit de arteriële waarde plus het veno-arteriële verschil uit de CO2-productie en het hartminuutvolume van het model (Fick). pH en HCO3 komen uit dezelfde zuur-basefunctie als het ABG (`acidBase`). Mutatieproef: een lager hartminuutvolume geeft een groter verschil. | `ronde17-3.test.ts` "C1: veneus gas uit Fick, zelfde zuur-base" | alleen ScvO2, pvO2, lactaat |
| C2 | Na, K, iCa, Cl en glucose bestaan als toestand in de engine. De startwaarde komt per casus uit het scenario (placeholder). Het beloop telt alleen wat gemodelleerd is (C3). Wat niet gemodelleerd is, staat bij de uitslag als vaste zin, bijvoorbeeld "beloop door diurese en insuline niet gemodelleerd". | `ronde17-3.test.ts` "C2: elektrolyten als toestand, startwaarde uit de casus" | geen |
| C3 | Gemodelleerde effecten, elk met een test die de richting en de grootte toetst tegen het register: een calciumbolus verhoogt iCa; bicarbonaat verhoogt Na en HCO3; bloedproducten verlagen iCa (citraat); kristalloïd verdunt. Een effect dat niet in deze lijst staat, verandert niets en staat in de lijst "niet gemodelleerd" (les 3, "Eerlijk labelen"). | `ronde17-3.test.ts` "C3: elk effect richting en grootte; de rest niet gemodelleerd" | calcium heeft nu geen elektrolyteffect (`drugs.ts:126`) |
| C4 | V8 sluit aan bij het OK-verslag: kalium en magnesium "aan de lage kant". Het VBG van V8 op t = 0 toont een kalium onder de referentie. | `ronde17-3.test.ts` "C4: V8 laag kalium op t = 0" | geen kalium |
| C5 | Ruis en determinisme. De tien trekkingen van `sampleLab` blijven gelijk; de ruis van de nieuwe waarden komt uit een eigen geseede stroom per uitslag (id en zaad), zodat de uitslagen van ABG, echo en CO bit voor bit gelijk blijven (les 7). | `ronde17-3.test.ts` "C5: bestaande uitslagen bit voor bit gelijk" | – |
| C6 | Geen onmogelijke waarde. ScvO2 en pvO2 hebben een ondergrens uit het register, en bij een circulatiestilstand een eigen zin in plaats van een getal. Proef: V6 na PEA geeft geen ScvO2 van 0,59 %. | `ronde17-3.test.ts` "C6: geen ScvO2 < ondergrens; stilstand benoemd" | V6 na PEA: ScvO2 0,59 %, pvO2 1 |
| C7 | De interpretatie kent nieuwe opties (hypokaliëmie, hyperkaliëmie, hypocalciëmie, hyponatriëmie, hyperglykemie). Grenzen komen uit het register, met een grensgebied zoals de andere sleutels (les 26: toets net onder, op en net boven elke grens). | `ronde17-3.test.ts` "C7: sleutel, grenzen beide kanten" | opties alleen ScvO2 en lactaat |

### 17.3d — Thoraxfoto

**Wat het is.** Een schematische thoraxfoto met meer detail. De foto klopt met de toegangen uit 17.1 en met de
toestand. **Wat het niet is:** geen echte röntgenfoto. Een beeldbank met foto's onder een open licentie komt pas na R2
(besluit van het speelmoment: alleen licenties zonder beperking tot niet-commercieel).

Eerst gezien:
- Elke foto heeft één tekstregel, "Voor-achterwaartse opname, liggend."
- Pleuravocht valt altijd samen met atelectase (`effusion: atelectasis`, `measurement.ts:503`).
- Pneumothorax is nooit waar.
- Een CVC is een ja/nee zonder plaats. K7, met een CVC in de lies, toont `cvc` zoals een jugulaire lijn (probe:
  `child,tube,cvc,drains,wires,sternotomy`).

| | Criterium | Test | Nu |
| --- | --- | --- | --- |
| X1 | Elke lijn op de foto volgt de toegang uit 17.1 (`access`, plaats en soort). Een femorale CVC heeft zijn tip in de vena cava inferior en loopt niet door de hals, de PA-katheter volgt zijn eigen weg, en een transthoracale lijn (K1) gaat door de borstwand. Eén bron: `findingsLines` en `access`. | `ronde17-3.test.ts` "X1: lijnen volgen de toegangen (K7 lies, K1 transthoracaal)" | `cvc` ja/nee, getekend op één plek |
| X2 | Het verslag beschrijft systematisch: kwaliteit en projectie, lijnen en tubes met de positie van de tip, longen, pleura, hart en mediastinum, en het skelet (sternotomiedraden). Elke zin volgt uit de scène, en een onderdeel zonder model zegt dat. | `ronde17-3.test.ts` "X2: systematisch verslag uit de scène" | één regel |
| X3 | Pleuravocht is een eigen toestand: het volume per kant uit het model (drainverlies en lek), niet meer gelijk aan atelectase. Bestaat dat volume in het model niet, dan wordt de optie eerlijk "niet te beoordelen". | `ronde17-3.test.ts` "X3: pleuravocht los van atelectase" | `effusion = atelectasis` |
| X4 | De tekening schaalt met de scène: de harthoogte en -breedte met de vulling (LVEDD), stuwing met LAP, en de plaats van de tubetip. Mutatieproef: meer vulling geeft een bredere hartschaduw. | `apps/web/src/icu/ronde17-3.test.ts` "X4: tekening volgt de scène" | breedte alleen per kind/volwassene en `widened` |
| X5 | De antwoordopties en de waarheid van `cxrScene` blijven voor de bestaande bevindingen gelijk. Pneumothorax blijft een optie die nooit waar is, met een vaste zin. | bestaande tests en `ronde17-3.test.ts` "X5: sleutel ongewijzigd" | – |

### Wat niet mag veranderen (alle vier)

| | Criterium | Test |
| --- | --- | --- |
| N1 | Een referentie wordt vóór de eerste code op de basis vastgelegd (zoals `r17_1_referentie.ts`). Vooraf ligt vast welke runs mogen veranderen: alleen runs die een uitslag aanvragen waarvan de `values` uitbreiden (17.3b echo: V2-goed; 17.3c VBG: V4-goed), met hun patiëntnummers (les 17). Alle andere runs blijven bit voor bit gelijk, ook met de nieuwe elektrolyten in de toestand. | `ronde17-3.test.ts` "N1: referentie, vrijgestelde lijst precies" |
| N2 | De ruisstroom van `sampleLab` blijft gelijk (C5). Het ECG gebruikt geen eigen ongeseede ruis. | `ronde17-3.test.ts` "N2: zelfde trekkingen" |
| N3 | Een andere uitkomst betekent een andere modelversie (les 27). De engine gaat naar 0.7.0 zodra 17.3c elektrolyten toevoegt (beslispunt 1). Een runlog van 0.6.0 meldt dan "andere versie". | `ronde17-3.test.ts` "N3: versie en melding" |
| N4 | Geen klinisch getal in de code. Elke nieuwe constante staat in het register als placeholder met bron of "eigen modelkeuze". | ESLint en `ronde17-3.test.ts` "N4: registerwaarden" |
| N5 | Elke nieuwe zin over iets wat niet gemodelleerd is, staat op het scherm (les 25) | e2e "R17.3 eerlijke labels" |

## Vooraf door experts vast te leggen

- **Cardioloog of kinderarts:**
  - de frontale QRS-as per leeftijd en na correctie (Fallot, VSD), en of een rechterbundeltakblok na een Fallot- of
    VSD-correctie standaard is;
  - hoe een oud infarct (V8) eruitziet;
  - welke kenmerken een cursist op een ECG moet kunnen herkennen (de systematiek, zoals ECGpedia die gebruikt, in
    eigen woorden).
- **Echocardiografist:**
  - de Nederlandse indeling van een echoverslag;
  - welke metingen na hartchirurgie standaard zijn;
  - referenties en z-scores bij zuigelingen.
- **Intensivist:**
  - startwaarden van de elektrolyten per casus;
  - welke beïnvloedingen in de eerste uren tellen (calcium, bicarbonaat, bloedproducten, diurese, insuline);
  - wat een VBG op de kinder-IC standaard laat zien.
- **Radioloog:**
  - wat een systematisch verslag van een IC-thoraxfoto na een sternotomie bevat;
  - waar de tip van elke lijn hoort te liggen.

## Beslispunten

1. **Elektrolyten als nieuwe toestand van de engine (17.3c).**
   - a) Ja. Na, K, iCa, Cl en glucose krijgen per casus een startwaarde, met alleen de effecten uit C3. De engine gaat
     naar 0.7.0, en runlogs van 0.6.0 melden "andere versie". (Voorstel.)
   - b) Nee. Het VBG toont vaste waarden uit de casus, met ruis en zonder beloop, en zegt dat ook.
   - Zonder keuze: a.
2. **Kalium koppelen aan ECG en ritme.**
   - a) Niet in 17.3. Het ECG-model krijgt wel een ingang voor kalium (piek-T, U-golf), die op normaal staat. Koppeling
     aan ritmestoornissen komt in een eigen ronde. (Voorstel.)
   - b) Al in 17.3c. Dat verandert het beloop van V8 en zijn voorbeeldruns.
   - Zonder keuze: a.
3. **Magnesium.**
   - a) Niet in 17.3. Het blijft in de lijst "niet gemodelleerd", en V8 toont alleen het lage kalium. (Voorstel.)
   - b) Een aparte bepaling, net als kalium in de engine.
   - Zonder keuze: a.
4. **Weergave van het 12-afleidingen-ECG.**
   - a) 17.3a voegt een eenvoudige 3×4-weergave plus ritmestrook toe aan de ECG-uitslag (`icu/Results.tsx`, met een
     regel in `docs/sporen/ui.md`). Het grote, inzoombare scherm bouwt het UI-spoor (F8). (Voorstel.)
   - b) Alleen gegevens; het UI-spoor doet alles.
   - Zonder keuze: a.
5. **K6 leest als 2:1-blok (ontwerp 17.3a).** Ventrikel 68,7 en boezem 138,0 geven een verhouding van 2,008: in 10 s
   verschuift de P maar 32 ms tegen het QRS, en een cursist ziet geen dissociatie.
   - a) K6 krijgt een eigen escapefrequentie in de casus (override van `rhythm.avb_escape_rate`, placeholder), zodat
     de verhouding duidelijk niet heel is. Verandert het beloop van K6 en zijn voorbeeldrun; die staat dan in de
     vrijgestelde lijst van N1. (Voorstel.)
   - b) Zo laten, en in de debrief zeggen dat het ECG op 2:1 lijkt.
   - c) Eerst aan de kindercardioloog voorleggen (V365).
   - Zonder keuze: a, met V365 open.
6. **Graduele ST.** Het ECG kan een ST-grootte tonen als `LabResult.ecg` een getal voor ischemie bewaart; nu is het ja
   of nee.
   - a) Niet in 17.3a: ja/nee blijft, geen formaatwijziging. (Voorstel.)
   - b) Een nieuw veld in de uitslag; dat raakt de hash van de runs met een ECG (V5-, K6- en K7-goed).
   - Zonder keuze: a.

## Besluiten van de gebruiker (17.3, 10 december 2026)

De gebruiker gaf de opdracht 17.3a te bouwen met het voorstel voor beslispunten 1–6 en voor B1 van 17.1, tot hij
anders kiest:

1. a — elektrolyten als toestand, engine 0.7.0 (geldt voor 17.3c).
2. a — kalium niet aan ECG en ritme.
3. a — geen magnesium.
4. a — eenvoudige 3×4 plus ritmestrook in de ECG-uitslag; regel in `docs/sporen/ui.md`.
5. a — K6 een eigen escapefrequentie (override in de casus), alle K6-runs in de vrijgestelde lijst van N1, V365 open.
   Gebouwd met **66/min** (zie het verslag: 60 laat K6 zonder pacing al na 331 s stilvallen en breekt twee bestaande
   criteria van ronde 5 en 5b; 66 houdt beide groen en geeft een verloop van 95 ms in 10 s).
6. a — ST blijft ja/nee, geen formaatwijziging.
- B1 (17.1): zo laten (opnieuw voorgeschreven middel na een ingetrokken opdracht is een wijziging, 30 s).

## Kleine keuzes, door de bouwer gemaakt (17.3)

| Keuze | Reden |
| --- | --- |
| Vier subdoelen (a–d), elk met een eigen pull request, gestapeld | Opdracht van 3 december; elk raakt een ander deel van `sampleLab` |
| Het ECG bewaart een beschrijving (as, geleiding) in `ecg`; de signalen worden bij het tonen berekend | Geen grote arrays in runlog of uitslag; de hash van `values` blijft gelijk |
| Nieuwe ruis uit een eigen stroom per uitslag | Bestaande uitslagen blijven bit voor bit gelijk (C5, N2) |
| Scenarioversies blijven gelijk, zoals besluit 4a van 17.1 | De nieuwe velden zijn inhoud; het gedrag van bestaande runs verandert niet buiten N1 |
| Pneumothorax blijft een optie die nooit waar is | Er is geen model; een eerlijke zin in het verslag |
| Thoraxfoto blijft schematisch; geen beeldbank in R2 | Besluit speelmoment (licenties); beeldbank na R2 |
| ECG als één dipool met twaalf projecties | De afleidingen kunnen elkaar niet tegenspreken (A1); de as is exact de registeras |
| De bestaande ritmestrook gaat in 17.3a op dit model over (A12) | Anders staan er twee verschillende II's van één uitslag op het scherm |
| Alleen populaties volwassene en zuigeling in `ecg.*` | Zoals de casussen nu; neonaat, kind en adolescent na het expertoordeel. **Bij de bouw herzien:** de registertest eist dat elk profiel zonder terugval oplost, dus neonaat = zuigeling en kind = midden van zuigeling en volwassene, met een verwijzing naar V366 |
| Het ECG bewaart **geen** beschrijving in `ecg` (bij de bouw herzien) | As en geleiding komen uit het register en de casus, niet uit de uitslag; zo blijven `LabResult.ecg`, de hash en N1 gelijk |
