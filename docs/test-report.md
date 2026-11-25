# Testverslag release R2.5 (ronde 5)

Stand bij oplevering van ronde 5 (25 november 2026). Alle tests draaien op de statische build
`dist/dienstsimulator.html` of op de broncode; niets is klinisch gevalideerd.

## Samenvatting

| Onderdeel | Resultaat |
| --- | --- |
| Unit-, schema-, scenario-, replay- en acceptatietests (Vitest) | 369 van 369 geslaagd, 14 testbestanden |
| ESLint (engine met `no-magic-numbers`: geen klinische getallen in code) | 0 meldingen |
| TypeScript strict | 0 fouten |
| End-to-end in Chromium op de build | 201 van 201 geslaagd |
| Schermafbeeldingen | 32 schermen op 1366×768 en 1920×1080 opnieuw gemaakt (`docs/screenshots/`), zonder consolefouten en zonder overloop |
| Beeldsnelheid IC-scherm met patiënt, monitor en teampaneel (headless, softwarerendering, 8× simulatiesnelheid; `scripts/dev/fps_icu.mjs`) | 60 beelden/s op 1366×768 en 1920×1080 |

Nieuw in ronde 5:
- `content/test/ronde5.test.ts` met 76 tests:
  - criteria E1–E4: de SBAR-lezer, kernwaarden en wedervragen, verkeerd genoemde waarden, oordelen over voorstellen,
    zes rollen in elke casus, wie komt en wat die doet, het reanimatieteam, de wachtrij, de tweede verpleegkundige en
    intrekken;
  - de eigen controle: 36 voorstellen in gewone woorden tegen de regels van de casus, rollen die alleen over hun eigen
    vak oordelen, antwoorden aan de beademing, en geen blinde term in wedervragen, bezwaren en standaardantwoorden.

In de end-to-end-run:
- het belvenster met zes rollen, "wat je collega hoort" en de wedervraag;
- opdrachten na elkaar met hun start, intrekken en de tweede verpleegkundige;
- het teampaneel en het reanimatieteam in het ritmevenster;
- het debriefpaneel "Overleg".

Nieuwe schermafbeeldingen: `dlg-call` (met een ingevulde SBAR), `ic-team` en `dlg-ritme-team`.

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
| `apps/web/src/ok/sim.test.ts` | 10 | OK-geometrie, weglengte en deelbewegingen, T1: draaien om het naaldcentrum geeft geen rek en schuiven scheurt, ruisvloermeting; ronde 1: reviewproef (nul steken), steek aan één kant, te oppervlakkig, strijken met de schacht, zijwaarts trekken, correcte steek |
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
- OK-simulator: 3D-scène tekent, ruisvloermeting loopt eerst, daarna start de taak en wordt de beeldsnelheid gemeten.
- Geen fouten in de console.

## Niet getest

- Firefox en Safari (alleen Chromium).
- De OK-simulator op een echte GPU, op een VR-headset en via HTTPS op een Meta Quest (§10.7 technische proef).
- Volledige toegankelijkheid met een schermlezer.
- Klinische geloofwaardigheid: daarvoor is de expertreview nodig.
