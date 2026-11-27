# Testverslag release R2.9 (ronde 9)

Stand bij oplevering van ronde 9 (27 november 2026). Alle tests draaien op de statische build
`dist/dienstsimulator.html` of op de broncode; niets is klinisch gevalideerd.

## Samenvatting

| Onderdeel | Resultaat |
| --- | --- |
| Unit-, schema-, scenario-, replay- en acceptatietests (Vitest) | 521 van 521 geslaagd, 22 testbestanden (ongeveer vier minuten) |
| ESLint (engine met `no-magic-numbers`: geen klinische getallen in code) | 0 meldingen |
| TypeScript strict | 0 fouten |
| End-to-end in Chromium op de build | 240 van 240 geslaagd |
| Beeldsnelheid OK tijdens een steek (headless, softwarerendering, loep) | 10 beelden/s (minimaal 7), gelijk aan R2.8b |
| Schermafbeeldingen | laden, kaken bij het weefsel, loslaten en overpakken, uitdraaien, het paneel en de debrief (`ok-r9-*`, via `scripts/dev/shot9.mjs` en `shot9_panel.mjs`) |

Nieuw in ronde 9:
- `apps/web/src/ok/ronde9.test.ts` met 28 tests:
  - K1: elke combinatie van de set heeft haar getallen in het register en een generieke naam zonder merk of naaldcode;
    draaddikte en knoopsterkte volgen de USP-tabel; de naalddikte is de draad maal de verhouding naald:draad; elke taak
    heeft een standaard en een eigen keuzelijst;
  - K2: straal en boog uit vorm en lengte; een dikkere naald vraagt meer prikkracht (ook in de fysica), omgekeerd
    snijdend iets minder; dunnere draad snijdt eerder door, omgekeerd snijdend scheurt eerder uit; gevlochten polyester
    sleept meer; een gat heeft de breedte die de naald maakt;
  - K3: naald, kaken, schacht en draad op ware maat; dunner dan een pixel wordt één pixel, met vermelding;
  - K4: loodrecht geladen draait de pols de naald langs zijn boog; schuin geladen kantelt het naaldvlak, belast het
    weefsel meer naarmate schuiner en loopt de hap uit zijn baan; volgt de naald toch zijn boog, dan kantelt de
    onderarm, en dat staat in de debrief;
  - K5: voorin geladen raken de kaken het weefsel vóór de uitsteek (indrukken, kracht, één fout); achterin niet; een
    lichte aanraking telt niet;
  - K6: een losgelaten naald blijft staan; pakken alleen op het vrije deel; met overpakken lukt de steek zonder kaken in
    het weefsel; een naald die helemaal in het weefsel verdwijnt, haalt de spatie eruit; een uit zijn boog geduwde naald
    schiet terug naar zijn spoor; laden, loslaten en pakken spelen exact na, ook uit de export (formaat 5);
  - K7: bij dezelfde trekkracht breekt fijne draad eerder; hard terugtrekken breekt een 6-0, rustig doortrekken niet;
  - K8: zonder naaldset blijft alles als in rondes 7 tot 8b; de debrief noemt naald, draad, laden, overpakken,
    onderarm, kaken, draadbreuk en gatgrootte; een annulushap met overpakken telt.
- De tests van rondes 7, 8 en 8b slagen ongewijzigd.

In de end-to-end-run:
- de naaldkeuze met generieke namen en de maten van de standaardnaald, op ware maat in beeld;
- een steek op het kussen door de echte beeldlus: indrukken, prikken, zijwaarts trekken, de kaken naderen het
  weefsel, loslaten met G (de naald blijft staan), achter de insteek opnieuw pakken, uitsteken, bij de punt overpakken,
  uitdraaien en doortrekken, zonder kaken in het weefsel;
- een andere naald kiezen begint opnieuw met die naald;
- bij de annulus een hap met twee keer overpakken; de diepe hap die de sinus coronarius raakt, nu 4 mm diep (5 mm kan
  met een echte naaldvoerder niet: de naald verdwijnt in het weefsel);
- alle controles van rondes 7, 8 en 8b met de standaardnaalden en de naaldvoerder.

## Stand bij R2.8b (ronde 8b)

| Onderdeel | Resultaat |
| --- | --- |
| Unit-, schema-, scenario-, replay- en acceptatietests (Vitest) | 493 van 493 geslaagd, 21 testbestanden (ongeveer vijf minuten) |
| ESLint (engine met `no-magic-numbers`: geen klinische getallen in code) | 0 meldingen |
| TypeScript strict | 0 fouten |
| End-to-end in Chromium op de build | 235 van 235 geslaagd |
| Schermafbeeldingen | wat als, opnieuw vanaf een steek en vergelijken (`ok-r8b-*`, via `scripts/dev/shot8b.mjs`) |

Nieuw in ronde 8b:
- `apps/web/src/ok/ronde8b.test.ts` met 15 tests:
  - J1: een poging op het kussen en een poging bij de annulus (met landmarks, een hap buiten de band en een geraakte
    sinus coronarius) spelen uit hun invoer exact na: steken, gaten, gebeurtenissen, fouten en kernmaten; ook uit de
    export;
  - J2: opnieuw vanaf een steek bij de annulus (gaten, landmarks en tijd blijven, de mislukte hap daarna vervalt, de
    echte poging blijft) en vanaf de eerste steek; op het kussen; niet voorbij de laatste steek of zonder ruisvloer;
  - J3: de vorige poging naast de nieuwe, per steek en in de kernmaten;
  - J4 en J5: wat als laat alles vóór de steek gelijk en de echte poging ongemoeid; naar buiten en dieper komen dichter
    bij de circumflexa, naar binnen en ondieper verder weg; kantelen verplaatst de bodem van de hap; een leerboeksteek
    bij het rechter trigonum 1 mm naar buiten valt buiten de band; de uitkomst zegt dat het een modelberekening is;
  - invoer vastleggen verandert niets aan de krachten.

In de end-to-end-run:
- de poging met landmarks via de muis, een steek door de echte beeldlus en de spatie speelt in de browser exact na,
  en de export bevat de invoer;
- op het kussen: de poging na de eerste steek afronden en die steek opnieuw doen;
- bij de annulus: wat als steek 3 1 mm verder naar buiten (de circumflexa geraakt, als modelberekening), opnieuw vanaf
  steek 3 en de vergelijking met de vorige poging.

## Stand bij R2.8 (ronde 8)

| Onderdeel | Resultaat |
| --- | --- |
| Unit-, schema-, scenario-, replay- en acceptatietests (Vitest) | 478 van 478 geslaagd, 20 testbestanden (ongeveer vijf minuten) |
| ESLint (engine met `no-magic-numbers`: geen klinische getallen in code) | 0 meldingen |
| TypeScript strict | 0 fouten |
| End-to-end in Chromium op de build | 230 van 230 geslaagd |
| Schermafbeeldingen | alle schermen op 1366×768 en 1920×1080 opnieuw gemaakt (`docs/screenshots/`), plus taak MA: landmarks, een steek bij het rechter trigonum, de rij, de anatomie eronder en de debrief (`ok-r8-*`) |
| Beeldsnelheid OK-scherm (headless, softwarerendering) | ongeveer 6 beelden/s; de fysica is onafhankelijk van de beeldsnelheid (A132) |

Nieuw in ronde 8:
- `apps/web/src/ok/annulus.test.ts` met 23 tests:
  - I7: het naaldvlak draait en kantelt; het basisvlak is dat van ronde 7 (de tests van ronde 7 zijn ongewijzigd);
  - I1: de maten van de annulus uit het register, de trigona op hun afstand van de commissuren, de band per plek en de
    risicostructuren op hun afstand, onder het oppervlak;
  - I2: zes landmarks goed aangewezen; 5 mm ernaast is niet goed; overslaan telt als niet gedaan;
  - I3: leerboeksteken bij beide trigona en posterieur in de band zonder fout; in het blad of te ver de atriumwand in
    geen steek; de naald in het weefsel verdraaien scheurt;
  - I4: een gewone posterieure steek blijft vrij; te diep en naar buiten raakt het geleidingsweefsel (bij het rechter
    trigonum), de circumflexa (bij de anterolaterale commissuur), de sinus coronarius (posterieur) en de aortaklep
    (anterieur); geraakt blijft geraakt na terugtrekken; krap langs de circumflexa; de leerboeksteek bij het rechter
    trigonum spaart het geleidingsweefsel;
  - I5 en I6: de volgorde van de kaart zonder afwijkingen, afwijkingen per steek met de reden, de steekafstand, de
    debrief per steek en de kernmaten;
  - de richting van een kanteling, de uitlezing tijdens het plaatsen (plek, afstand, naaldvlak, kanteling), het
    naaldvlak langs de annulus leggen en omkeren, en de klokstand in het beeld.

In de end-to-end-run, met de muis en door de echte beeldlus:
- taak MA vraagt eerst de landmarks; zes keer klikken op het canvas, vijf goed en één 5 mm ernaast;
- een steek bij het rechter trigonum: in het weefsel met plek, naaldvlak langs de annulus en kanteling naar de
  ventrikel in beeld; spatie trekt door en de draadeinden gaan naar de rand;
- de rest van de rij via de testkoppeling, met één te diepe steek in de sinus coronarius;
- de anatomie onder het oppervlak met de naam bij elke kleur;
- "Rij afronden": de debrief met een rij per steek, de volgorde en het gevolg; "Nog een poging" begint weer bij de
  landmarks.

Nieuwe schermafbeeldingen via `scripts/dev/shot8.mjs`: `ok-r8-landmarks`, `-landmarks-klaar`, `-trigonum-in-weefsel`,
`-trigonum-klaar`, `-rij`, `-anatomie`, `-debrief` en `-debrief-per-steek`; de steek en de anatomie ook onder de loep.

## Stand bij R2.7 (ronde 7)

| Onderdeel | Resultaat |
| --- | --- |
| Unit-, schema-, scenario-, replay- en acceptatietests (Vitest) | 455 van 455 geslaagd, 19 testbestanden (ongeveer vier minuten) |
| ESLint (engine met `no-magic-numbers`: geen klinische getallen in code) | 0 meldingen |
| TypeScript strict | 0 fouten |
| End-to-end in Chromium op de build | 223 van 223 geslaagd |
| Schermafbeeldingen | 39 schermen op 1366×768 en 1920×1080 opnieuw gemaakt (`docs/screenshots/`), plus zes momenten van één steek in overzicht en onder de loep (`ok-r7-*`) |
| Beeldsnelheid OK-scherm (headless, softwarerendering) | ongeveer 9 beelden/s; de fysica is onafhankelijk van de beeldsnelheid (A132) |

Nieuw in ronde 7:
- `apps/web/src/ok/ronde7.test.ts` met 22 tests:
  - H1: de veer van het kussen en de prikgrens; loodrecht indrukken tot de prikkracht en de val daarna; schuiner meer
    kracht en dieper indrukken, onder de griphoek wegglijden; de reviewproef met een loodrechte punt prikt niet; een
    ondiepe, schuine hap glijdt op het zachte kussen weg;
  - H2: draaien om het naaldcentrum zonder zijwaartse belasting, met twee pieken en eerst optillen bij het uitsteken;
    schuiven geeft stijfheid × afwijking en scheurt boven de grens naar de naald toe; eigen controle: een spleet scheurt
    niet opnieuw, een grote stap legt het gat toch op de boog, door het kussen is een fout;
  - H3: terug door het insteekgat zonder prik, belasting of scheur; opnieuw insteken in hetzelfde gat zonder prik;
  - H4: de belasting van de wondrand per hoek en snelheid (kaapstaan); eruit draaien en langs het kanaal doortrekken;
    rustig schuin (verbleekt, houdt), snel over de wond (doorgesneden, steek verloren), snel van de wond af (gat scheurt
    uit, steek blijft); spatie zonder belasting;
  - H7: de voorspelling voor het oefenkussen komt uit dezelfde formules en klopt met wat de simulatie doet; de tabel in
    het protocol hoort bij het register;
  - met de registerwaarden zelf: de leerboeksteek van insteek tot doortrekken, en de reviewproef zonder gat.
- `apps/web/src/ok/sim.test.ts`, nu 12 tests: de vier reviewproeven fysisch (H6), de correcte steek met twee prikken,
  en T0 met indeuken en prikken.

In de end-to-end-run, door de echte beeldlus:
- vóór het prikken: fase, prikgrens bij deze hoek en belasting in N;
- na het prikken: de indrukking en de kracht in het logboek;
- zijwaarts trekken boven de verbleekgrens, in waarde en balk;
- eerst optillen, dan uitsteken;
- de naald langs de boog eruit, de draad door het kanaal;
- spatie: steek 1 klaar en een nieuwe naald;
- de vergelijkingstabel voor het oefenkussen.

Nieuwe schermafbeeldingen: `ok-r7-steek`, en via `scripts/dev/shot7.mjs` `ok-r7-indrukken`, `-in-weefsel`,
`-zijwaarts`, `-uittenten`, `-draad` en `-doorhalen-schuin`, elk ook onder de loep.

## Stand bij R2.6 (ronde 6)

| Onderdeel | Resultaat |
| --- | --- |
| Unit-, schema-, scenario-, replay- en acceptatietests (Vitest) | 431 van 431 geslaagd, 18 testbestanden (ongeveer vier minuten) |
| ESLint (engine met `no-magic-numbers`: geen klinische getallen in code) | 0 meldingen |
| TypeScript strict | 0 fouten |
| End-to-end in Chromium op de build | 216 van 216 geslaagd |
| Schermafbeeldingen | 38 schermen op 1366×768 en 1920×1080 opnieuw gemaakt (`docs/screenshots/`), zonder consolefouten en zonder overloop |
| Beeldsnelheid IC-scherm (headless, softwarerendering, 8× simulatiesnelheid; `scripts/dev/fps_icu.mjs`) | 60 beelden/s op 1366×768 en 1920×1080 (V2) |

Nieuw in ronde 6:
- `content/test/ronde6.test.ts` met 25 tests:
  - G1: de variatielijst per casus; de ernst bij gebeurtenissen die kunnen schalen; de standaardpatiënt is de casus
    zoals beschreven (ook de voorbeeldruns); hetzelfde nummer is dezelfde patiënt, ook in een replay; een ouder runlog
    speelt de standaardpatiënt; getrokken rond de waarde van de casus; hoe de ernst schaalt;
  - G2: per casus twaalf patiënten: niets doen stabiliseert niemand, goed spel overleeft en scoort hoger dan niets
    doen en dan schadelijk spel, met bijsturen stabiliseert elke patiënt; de patiënten verschillen merkbaar;
  - G4: gemeten, geschat of onbekend voor elke parameter; korte namen en betekenis; de debrief over de patiënt;
  - G5: de vragenlijst met de vooraf vastgelegde verdeling, de vingerafdrukken, en een modelvoorspelling per vraag die
    nog dezelfde is als bij de vastlegging.
- `packages/parameters/test/ronde6.test.ts` met 7 tests: de gemarkeerde startwaarden, herkomst, trekken rond een
  casuswaarde buiten het populatiebereik, de driehoeksverdeling.

In de end-to-end-run:
- de keuze nieuwe patiënt of standaardpatiënt in de IC-lijst;
- het patiëntnummer in beeld en in het runlog;
- het tabblad Patiënt zonder namen of waarden van wat onbekend is;
- het herkomstvenster, met een getrokken onbekende waarde die tot na de run verborgen blijft;
- de debrief over de patiënt;
- zelfde patiënt opnieuw, een nieuwe patiënt, en de standaardpatiënt met nummer 0.

Nieuwe schermafbeeldingen: `ic-patient` en `debrief-patient`.

## Stand bij R2.5b (ronde 5b)

| Onderdeel | Resultaat |
| --- | --- |
| Unit-, schema-, scenario-, replay- en acceptatietests (Vitest) | 399 van 399 geslaagd, 16 testbestanden |
| ESLint (engine met `no-magic-numbers`: geen klinische getallen in code) | 0 meldingen |
| TypeScript strict | 0 fouten |
| End-to-end in Chromium op de build | 209 van 209 geslaagd |
| Schermafbeeldingen | 36 schermen op 1366×768 en 1920×1080 opnieuw gemaakt (`docs/screenshots/`), zonder consolefouten en zonder overloop |
| Beeldsnelheid IC-scherm (headless, softwarerendering, 8× simulatiesnelheid; `scripts/dev/fps_icu.mjs`) | 60 beelden/s op 1366×768 en 1920×1080 (V2 en V4) |

Nieuw in ronde 5b:
- `content/test/ronde5b.test.ts` met 28 tests:
  - F1: drie niveaus; basis of complex, en complex precies bij een gepland MDO-moment;
  - F2: dezelfde opties in elke casus zonder blinde term; het geplande MDO met zijn rollen aan bed, op tijd of vóór
    een gestabiliseerd einde; niet tijdens een stilstand; zelf bijeenroepen in elke casus;
  - F3: het oordeel van het team in V4, V7, K6 op de toestand van het moment, en de gevolgen (IABP, re-exploratie);
    geen blinde term in afwijzingen; de vaste besluitteksten zijn weg;
  - F4: de debrief per MDO, de goede runs halen 100, replay identiek, de trefwoordcontrole;
  - de eigen controle: een eerder overleg vervangt het geplande, een wachtende re-exploratie telt, reïntubatie pas na
    opschalen, geen dubbele antwoorden, de pacemakertekst.
- `apps/web/src/level.test.ts` met 2 tests: de niveaus en de MDO-module.

In de end-to-end-run:
- drie niveaus en het filter op complex;
- het geplande MDO in V4 dat zelf opent, met de klok stil, een voorstel dat het team niet overneemt, en de klok die
  daarna weer loopt;
- zelf het team bijeenroepen in V1;
- de debrief met het MDO en de MDO-module met M1–M3;
- alle voorbeeldruns, ook die met een MDO, via de vensters gespeeld.

Nieuwe schermafbeeldingen: `ic-list-complex`, `dlg-mdo`, `dlg-mdo-besluit` en `debrief-mdo`.

## Stand bij R2.5 (ronde 5)

| Onderdeel | Resultaat |
| --- | --- |
| Vitest | 369 van 369, 14 testbestanden |
| End-to-end op de build | 201 van 201 |
| Schermafbeeldingen | 32 schermen op beide formaten, zonder consolefouten of overloop; 60 beelden/s op het IC-scherm |

Nieuw in ronde 5 waren `content/test/ronde5.test.ts` (76 tests: E1–E4, 36 voorstellen in gewone woorden en de eigen
controle) en in de end-to-end-run het belvenster met zes rollen, de wachtrij, intrekken, de tweede verpleegkundige, het
reanimatieteam en het debriefpaneel "Overleg".

## Stand bij R2.4 (ronde 4)

| Onderdeel | Resultaat |
| --- | --- |
| Vitest | 293 van 293, 13 testbestanden |
| End-to-end op de build | 193 van 193 |
| Schermafbeeldingen | 30 schermen op beide formaten, zonder consolefouten, overloop of afgesneden monitortegels; 60 beelden/s op het IC-scherm |

Nieuw in ronde 4 waren `content/test/ronde4.test.ts` (26 tests: D1–D4, pacing bij AV-blok en per middel de richting
van het effect na de opdracht) en een strooktest voor DDD, en in de end-to-end-run alle voorbeeldruns via het
voorschrijfpaneel, de bereidingstijden, de balk "buiten het model" en de debrief met opdragen en starten.

## Stand bij R2.3 (ronde 3)

| Onderdeel | Resultaat |
| --- | --- |
| Vitest | 266 van 266, 12 testbestanden |
| End-to-end op de build | 185 van 185 |
| Schermafbeeldingen | 26 schermen op beide formaten, zonder consolefouten en zonder overloop |

Nieuw in ronde 3 waren `content/test/ronde3.test.ts` (23 tests, criteria C1–C4) en
`apps/web/src/icu/results.test.ts` (de getekende ritmestrook), en in de end-to-end-run de interpretaties via het
venster, de beoordeling in de debrief en de monitor zonder ritmenamen.

## Stand bij R2.2 (ronde 2)

| Onderdeel | Resultaat |
| --- | --- |
| Vitest | 237 van 237, 10 testbestanden |
| End-to-end op de build | 170 van 170 |
| Schermafbeeldingen | 23 schermen op beide formaten, zonder consolefouten en zonder overloop |

Nieuw in ronde 2 waren `content/test/ronde2.test.ts` (37 tests, criteria B1, B2 en B4) en in de end-to-end-run de
overdracht met wachtende klok, patiënt en monitor als paneel, het IC-menu zonder diagnose en per run geen diagnose in
beeld.

## Stand bij R2.1 (ronde 1)

| Onderdeel | Resultaat |
| --- | --- |
| Vitest | 200 van 200, 9 testbestanden |
| End-to-end op de build | 142 van 142 |

## Stand bij R2 (23 november 2026)

| Onderdeel | Resultaat |
| --- | --- |
| Unit-, schema-, scenario- en replaytests (Vitest) | 163 van 163 geslaagd, 8 testbestanden |
| End-to-end in Chromium op de build | 120 van 120 geslaagd |
| App in een sandbox-frame (zoals in de gedeelde weergave) | werkt: IC-scherm en debrief, geen fouten |
| Schermafbeeldingen | 22 schermen op 1366×768 en 1920×1080, zonder consolefouten en zonder horizontale overloop (`docs/screenshots/`) |
| Beeldsnelheid IC-scherm (headless, softwarerendering, 8× simulatiesnelheid) | 60 beelden/s op 1366×768 en 1920×1080 |
| Beeldsnelheid OK-simulator (headless, softwarematige WebGL) | 6 beelden/s; niet representatief, op een echte GPU of headset niet gemeten |

## Unit- en integratietests

| Bestand | Tests | Wat |
| --- | --- | --- |
| `packages/parameters/test/register.test.ts` | 11 | Register, profielen, interpolatie, allometrie |
| `packages/physio-engine/test/l1.test.ts` | 35 | L1 Guyton en baroreflex, referentiewaarden |
| `packages/physio-engine/test/l2l3.test.ts` | 35 | L2/L3, regressie binnen tolerantie |
| `packages/physio-engine/test/measurement.test.ts` | 7 | Monitor, alarmen, lab |
| `packages/physio-engine/test/l4l5.test.ts` | 14 | Hemodilutie, stolling, bloeding, tamponade en resternotomie, AF en cardioversie, AV-blok en DDD, JET, VF zonder behandeling (overlijden), schokken en compressies (ROSC), onbehandelde bloeding (stilstand en overlijden), apneu door spierverslapping, determinisme |
| `content/test/scenarios.test.ts` | 50 | Elf scenario's tegen het schema; per scenario goed spel (stabiliseert, kernacties op tijd, geen schade) en schadelijk spel (herkend, lagere score, slechter beloop); zonder ingrijpen geen stabilisatie en op V5 na overlijden; niveaus en hints; replay identiek voor alle 22 voorbeeldruns |
| `apps/web/src/monitor/signals.test.ts` | 7 | Golfvormen, ook VF zonder slagen, onregelmatige AF en compressie-artefacten |
| `apps/web/src/ok/sim.test.ts` | 12 | OK-geometrie, weglengte en deelbewegingen, ruisvloermeting; T1: draaien om het naaldcentrum geeft geen zijwaartse belasting en schuiven scheurt; T0: indeuken en prikken; ronde 7 (H6): de vier reviewproeven fysisch, de correcte steek met twee prikken |
| `apps/web/src/ok/ronde7.test.ts` | 22 | Ronde 7, H1–H4 en H7: indrukken en prikken per hoek, wegglijden, de boog volgen, spleten, door het kussen, terugtrekken, draadspanning en doorsnijden, de voorspelling voor het oefenkussen; de leerboeksteek met de registerwaarden |
| `apps/web/src/ok/annulus.test.ts` | 23 | Ronde 8, I1–I7: het naaldvlak draait en kantelt, de annulus en de risicostructuren uit het register, landmarks, de band per plek, risico's met gevolg (ook na terugtrekken), krap, volgorde en steekafstand, debrief, uitlezing en klokstand |
| `apps/web/src/ok/ronde8b.test.ts` | 15 | Ronde 8b, J1–J5: naspelen uit de invoer (ook uit de export), opnieuw vanaf een steek, de vorige poging ernaast, wat als bij één steek en de labels |
| `content/test/ronde2.test.ts` | 37 | Ronde 2: blinde termen (menu, overdracht, meldingen, hints, logboek), lichamelijk onderzoek per onderdeel (tijd en toestand), gelijke keuzes in elke casus en elke handeling overal zonder fouten |
| `content/test/ronde3.test.ts` | 23 | Ronde 3: geen conclusie of blinde term in uitslagteksten, sleutels uit de vaste keuzelijst, interpretatie in logboek, runlog en tijdlijn met identieke replay, beoordeling tegen het afnamemoment, grenswaarden en gemengde beelden, strook, foto en echo volgen de toestand |
| `apps/web/src/icu/results.test.ts` | 7 | Ronde 3: de getekende ritmestrook (regelmaat, breedte van het complex, pacingspikes, asystolie en VF, ST-depressie); ronde 4: DDD die de boezems volgt (eigen P-top, één kamerspike) |
| `content/test/ronde4.test.ts` | 26 | Ronde 4, D1–D4: één formularium, start na de bereidingstijd per soort opdracht, gevolg onbekend en schadelijk boven het gemodelleerde bereik (ook voor vocht en bloed, zonder dubbeltelling), opdragen en starten in de debrief, herbeoordeling en werkwijze, elk middel in V1 en K1 zonder fouten; eigen controle: DDD volgt de sinus tot de bovengrens en VVI wordt geremd, en elk gemodelleerd middel geeft de verwachte richting in V1, K6 (DDD 100), V7 en V6 |
| `content/test/ronde1.test.ts` | 31 | Ronde 1, A1–A8: ritmecontrole na de schok, vensters vanaf het signaal en n.v.t., veiligheid bij niets doen, thoraxfoto volgens de patiënt, high flow volgens de flow, antwoorden naar toestand en SBAR, reanimatiesein, persoonlijke debrief en beslismomenten |

## Beloop per scenario (gescripte runs)

Tijd in seconden simulatietijd. *Stilstand* is het moment van de circulatiestilstand, *einde* het einde van de run.

| Scenario | Zonder ingrijpen | Goed spel | Schadelijk spel |
| --- | --- | --- | --- |
| V1 hypovolemie | overleden (stilstand 1443, einde 2044) | gestabiliseerd (1009) | overleden (stilstand 1674) |
| V2 tamponade | overleden (stilstand 1413) | gestabiliseerd (1079) | overleden (stilstand 1446) |
| V3 vasoplegie | overleden (stilstand 670) | gestabiliseerd (964) | overleden (stilstand 663) |
| V4 laag-output | overleden (stilstand 1425) | gestabiliseerd (855) | overleden (stilstand 1281) |
| V5 AF met hypotensie | tijd verstreken (2700), ernstige laag-outputtoestand | gestabiliseerd (479) | tijd verstreken (2700) |
| V6 hypoxemie | overleden (stilstand 1141) | gestabiliseerd (833) | tijd verstreken (1500), hypercapnie |
| V7 nabloeding | overleden (stilstand 5261) | gestabiliseerd (2097) | tijd verstreken (5400), verdunning |
| V8 VF na CABG | overleden (640) | gestabiliseerd (419; ROSC na de tweede schok) | overleden (1841) |
| K1 PH-crisis | overleden (stilstand 531) | gestabiliseerd (488) | tijd verstreken (1200) |
| K6 AV-blok | overleden (asystolie 458) | gestabiliseerd (419) | tijd verstreken (1200) |
| K7 JET | overleden (stilstand 1759) | gestabiliseerd (779) | tijd verstreken (2100) |

Door de bereidingstijden van ronde 4 stabiliseren de goede runs later dan in R2.3 (V7 het meest: bloed uit de
bloedbank). Alle goede runs halen 100.

## End-to-end (Chromium, build)

- Startmenu: melding "niet voor klinisch gebruik", vier niveaus, co-assistent ziet alleen zijn scenario's.
- Fysiologie-lab: schuif verandert de waarden.
- IC: alle 22 voorbeeldruns via de echte dialogen gespeeld (voorschrijfpaneel, beademing, onderzoek, ritme en
  reanimatie met defibrillator en SYNC, pacing, procedures en besluiten, team bellen); in alle gevallen dezelfde
  uitkomsthash als het script, de verwachte uitkomst, een debrief met beperkingen (en bij schadelijk spel de uitleg) en
  een identieke replay in de app.
- Reviewmodus, register en demopad zoals in R1a.
- MDO: keuze, onderbouwing, paneloverwegingen en trefwoordcontrole.
- OK-simulator: 3D-scène tekent, ruisvloermeting loopt eerst, daarna start de taak en wordt de beeldsnelheid gemeten;
  één steek door de echte beeldlus met fase, krachten, logboek, doortrekken en de vergelijkingstabel (ronde 7); taak MA
  met landmarks via de muis, een steek bij het rechter trigonum door de beeldlus, de rij, de anatomie en de debrief
  (ronde 8); naspelen in de browser, opnieuw vanaf een steek op het kussen en bij de annulus, wat als en vergelijken
  (ronde 8b).
- Geen fouten in de console.

## Niet getest

- Firefox en Safari (alleen Chromium).
- De OK-simulator op een echte GPU, op een VR-headset en via HTTPS op een Meta Quest (§10.7 technische proef).
- Volledige toegankelijkheid met een schermlezer.
- De krachten van de OK-simulator tegen een fysiek oefenkussen: het protocol ligt klaar
  (`docs/kalibratie/R7-oefenkussen.md`), de meting is nog niet gedaan.
- De annulustaak met een chirurg: of de band, de richting, de afstanden en het beeld kloppen (V85–V93).
- Klinische geloofwaardigheid: daarvoor is de expertreview nodig.
