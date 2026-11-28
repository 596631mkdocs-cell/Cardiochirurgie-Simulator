# Tijdpad tot en met het einde van R2

Opgesteld 28 november 2026. Doel: release R2 uit de productspecificatie (§3: dienstmodus, MDO, communicatie, ritme,
OK-taak T3, dashboards met leercurven; mijlpalen M5 en M6) af, met de fysica eronder die klopt.

## Werkwijze: subdoelen in plaats van alles in één keer

- Elke ronde is opgeknipt in **subdoelen** (bijvoorbeeld 10.1, 10.2). Een subdoel is klein, heeft eigen tests en is
  een eigen pull request. Pas als een subdoel groen en gereviewd is, begint het volgende.
- Het eerste subdoel van een ronde maakt het moeilijkste stuk zichtbaar (stabiliteit, meetbaarheid). Gaat dat mis, dan
  passen we de ronde aan voordat er veel op gebouwd is.
- Elke fase eindigt met een **controlemoment**: wat staat er, wat schuift, klopt de planning nog.
- Datums zijn een richting, geen deadline. Een ronde wacht liever op een goede beslissing dan dat hij half af gaat.

## Wat van R2 al klaar is

MDO als beslismoment (ronde 5b), ritmestoornissen (V5, V8, K6, K7), de losse hechting (T1), de mitralisannulus
(rondes 8 en 8b), naald en naaldvoerder (ronde 9).

## Overzicht

| Fase | Weken (2026–2027) | OK-spoor | IC-spoor | Jij |
| --- | --- | --- | --- | --- |
| A | 30 nov – 6 dec | Ronde 10: pincet | Ronde 6b-A: kalibratie zonder vragenlijst | Vragenlijst V2/V7 uitzetten bij clinici |
| B | 7 – 20 dec | Ronde 11: weefsel dat vervormt | Ronde 8c: wat als in de IC | Demo voorbereiden |
| | **eind B** | **Mijlpaal: demo voor de onderzoeksgroep** | | |
| C | 21 dec – 3 jan | Buffer: achterstand, review, opruimen | 6b-B zodra de vragenlijst terug is | Feestdagen, weinig beslismomenten |
| D | 4 – 17 jan | Ronde 12: draad, knopen, doorlopend hechten (T2, T3) | Ronde 14: leercurven en subscores (M5) | |
| E | 18 jan – 7 feb | Ronde 15: dienstmodus (M6), samen met het IC-spoor | | Prioriteringsreferentie laten opstellen |
| F | 8 – 21 feb | Ronde 15 afronden in de OK | Ronde 16: gesprekken met ouders | |
| G | 22 – 28 feb | Afsluiting R2: regressie, verslag, expertreview | | **R2 klaar** |

## Fase A — 30 november tot 6 december

**OK, ronde 10: twee instrumenten tegelijk**
- 10.1 Een tweede hand op de desktop: pincet bewegen, openen en sluiten, naast de naaldvoerder. Bediening en replay
  exact.
- 10.2 De naald bij de punt opvangen met het pincet en overgeven; nooit allebei tegelijk aan de naald (anders
  belasting en scheur).
- 10.3 Tegendruk met het pincet op het huidige weefsel; eversie volgt in ronde 11.

**IC, ronde 6b-A: wat van de kalibratie zonder vragenlijst kan**
- 6b-A.1 Modelcoëfficiënten uit de engine naar het register; gedrag exact gelijk (regressie en replay bewijzen dat).
- 6b-A.2 De vier afwijkende effecten: amiodaron op de sinusfrequentie, adrenalinebolus bij de zuigeling, DDD bij de
  bovengrens, passief opwarmen (V51–V53, V76).
- 6b-A.3 De ademprikkel bij hypoxemie.
- 6b-A.4 Gevoeligheidsanalyse per casus: welke parameters het beloop bepalen. Dit stuurt de vragenlijst.

**Controlemoment A:** staan 10.1 en 6b-A.1 in `main`? Zo niet, dan schuift 10.3 of 6b-A.4 naar fase B.

## Fase B — 7 tot 20 december

**OK, ronde 11: weefsel dat echt vervormt**
- 11.1 Een vervormbaar kussen (XPBD) dat stabiel blijft, met een fps-meting op een gewone laptop. **Beslismoment:**
  onder 30 beelden per seconde na optimaliseren, dan eerst de prestaties aanpakken (en Unity heroverwegen) voordat
  11.2 begint.
- 11.2 Randen die meebewegen en everteren onder het pincet.
- 11.3 Gaten met een grootte die kunnen lekken.
- 11.4 Verschillende weefsels: kussen, dun atrium, kwetsbare aorta, prothese.

**IC, ronde 8c: wat als in de IC**
- 8c.1 Een eigen run exact terugzetten naar een gekozen moment.
- 8c.2 Eén handeling anders: weglaten, eerder, later, andere dosis.
- 8c.3 Beide beloops naast elkaar, eerlijk gelabeld als modelberekening.

**Mijlpaal eind B:** demo voor de onderzoeksgroep: een hechting met twee instrumenten op weefsel dat vervormt, en een
IC waarvan zichtbaar is welke parameters het beloop sturen, met wat als. Vraag de groep welke grootheden zij kunnen
inschatten.

**Controlemoment B:** zit 11.4 erin? Anders schuift het naar fase C.

## Fase C — 21 december tot 3 januari (buffer)

- Wat uit A en B is geschoven.
- Openstaande reviewbevindingen en open vragen bijwerken.
- IC, ronde 6b-B (kalibratie op de vragenlijst) als die terug is; anders schuift 6b-B mee met fase D of later. R2 hangt
  er niet van af.

## Fase D — 4 tot 17 januari

**OK, ronde 12: draad en knopen**
- 12.1 De draad als touw (XPBD) door het steekkanaal, met spanning die de randen naar elkaar trekt.
- 12.2 De instrumentknoop (T2): worpen, vierkante en chirurgenknoop, slip.
- 12.3 Doorlopend hechten over een spleet (T3): steekafstand, gaping, gelijkmatige spanning.

**IC/OK, ronde 14: leercurven en subscores (M5)**
- 14.1 Elke poging bewaart subscores per categorie.
- 14.2 Een leercurve per taak en per casus.
- 14.3 Een niet-programmeur past scenario en moeilijkheid aan via JSON (acceptatie M5).

**Controlemoment D:** T3 en de leercurve werken. M5 is daarmee gehaald.

## Fase E en F — 18 januari tot 21 februari

**Beide sporen, ronde 15: dienstmodus (M6)**
- 15.1 Eén klok met een taakwachtrij, eerst twee taaktypen: IC-alarm en MDO op een vaste tijd.
- 15.2 OK-oproep en telefoon erbij; taken met urgentie, duur, deadline en gevolgen bij te laat.
- 15.3 Presets (nachtdienst, OK-dag, gemengd) en een score op prioriteren tegen een referentie met meerdere goede
  volgordes.
- 15.4 Een gemengde dienst van ongeveer 20 minuten is speelbaar met een samenvattende score (acceptatie M6).
Taakverdeling: het IC-spoor bouwt klok, wachtrij en score; het OK-spoor de OK-oproep als taak.

**IC, ronde 16: gesprekken met ouders (gescript)**
- 16.1 Eén dialoogboom: slecht nieuws na een complicatie.
- 16.2 Scoren op SPIKES: empathie, geen jargon, begrip controleren.
- 16.3 Het gesprek als taak in de dienstmodus, met een adapter voor later.

**Controlemoment E (7 februari):** 15.1 en 15.2 staan. Anders schuift 16 naar na R2.

## Fase G — 22 tot 28 februari: afsluiting R2

- Alle tests, end-to-end en de fps-meting op een gewone laptop.
- Verslag R2 met wat klopt, wat placeholder is en wat ontbreekt.
- Een expertreview van een gemengde dienst.

## Wat jij moet regelen, buiten het bouwen

| Wanneer | Wat |
| --- | --- |
| Fase A | De vragenlijst V2/V7 bij twee of drie clinici uitzetten |
| Fase B | De demo voor de onderzoeksgroep plannen (eind december of begin januari) |
| Fase D | Een referentie voor prioriteren in de dienstmodus laten opstellen door een ervaren collega |
| Fase E | Besluiten over K3: de spec noemt K3 bij M6; dat is een nieuwe casus, en je hebt eerder gekozen geen nieuwe casuïstiek toe te voegen. Zonder K3 telt M6 met de bestaande casussen |

## Aannames achter dit tijdpad

- Twee sporen tegelijk, op twee accounts of op één Max-account.
- Twee beslismomenten per week van jou (criteria goedkeuren, samenvoegen).
- Rondes 11 en 12 zijn het zwaarst (vervormbaar weefsel en draad); daar zit de meeste onzekerheid.
- Lopen we een week uit, dan schuift eerst ronde 16 (communicatie) naar na R2; de fysica gaat voor.
