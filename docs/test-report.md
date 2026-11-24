# Testverslag release R2.1 (ronde 1)

Stand bij oplevering van ronde 1 (24 november 2026). Alle tests draaien op de statische build
`dist/dienstsimulator.html` of op de broncode; niets is klinisch gevalideerd.

## Samenvatting

| Onderdeel | Resultaat |
| --- | --- |
| Unit-, schema-, scenario-, replay- en acceptatietests (Vitest) | 200 van 200 geslaagd, 9 testbestanden |
| ESLint (engine met `no-magic-numbers`: geen klinische getallen in code) | 0 meldingen |
| TypeScript strict | 0 fouten |
| End-to-end in Chromium op de build | 142 van 142 geslaagd |
| Schermafbeeldingen | in ronde 1 alleen de gewijzigde schermen nagekeken (IC met reanimatiesein, belvenster, debrief); de set in `docs/screenshots/` is van R2 |
| Beeldsnelheid | niet opnieuw gemeten; zie R2 hieronder |

Nieuw in ronde 1: `content/test/ronde1.test.ts` (31 tests, criteria A1–A8) en zes OK-tests in
`apps/web/src/ok/sim.test.ts` (criterium A9). De end-to-end-run speelt het reanimatiesein en het overleg via de echte
knoppen en controleert per run de persoonlijke debrief en de beslismomenten.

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
| `content/test/ronde1.test.ts` | 31 | Ronde 1, A1–A8: ritmecontrole na de schok, vensters vanaf het signaal en n.v.t., veiligheid bij niets doen, thoraxfoto volgens de patiënt, high flow volgens de flow, antwoorden naar toestand en SBAR, reanimatiesein, persoonlijke debrief en beslismomenten |

## Beloop per scenario (gescripte runs)

Tijd in seconden simulatietijd. *Stilstand* is het moment van de circulatiestilstand, *einde* het einde van de run.

| Scenario | Zonder ingrijpen | Goed spel | Schadelijk spel |
| --- | --- | --- | --- |
| V1 hypovolemie | overleden (stilstand 1443, einde 2044) | gestabiliseerd (941) | overleden (stilstand 1674) |
| V2 tamponade | overleden (stilstand 1413) | gestabiliseerd (1079) | overleden (stilstand 1442) |
| V3 vasoplegie | overleden (stilstand 670) | gestabiliseerd (783) | overleden (stilstand 661) |
| V4 laag-output | overleden (stilstand 1425) | gestabiliseerd (599) | overleden (stilstand 1281) |
| V5 AF met hypotensie | tijd verstreken (2700), ernstige laag-outputtoestand | gestabiliseerd (479) | tijd verstreken (2700) |
| V6 hypoxemie | overleden (stilstand 1141) | gestabiliseerd (768) | tijd verstreken (1500), hypercapnie |
| V7 nabloeding | overleden (stilstand 5261) | gestabiliseerd (1199) | tijd verstreken (5400), verdunning |
| V8 VF na CABG | overleden (640) | gestabiliseerd (419; ROSC na de tweede schok) | overleden (1841) |
| K1 PH-crisis | overleden (stilstand 531) | gestabiliseerd (446) | tijd verstreken (1200) |
| K6 AV-blok | overleden (asystolie 458) | gestabiliseerd (419) | tijd verstreken (1200) |
| K7 JET | overleden (stilstand 1759) | gestabiliseerd (779) | tijd verstreken (2100) |

## End-to-end (Chromium, build)

- Startmenu: melding "niet voor klinisch gebruik", vier niveaus, co-assistent ziet alleen zijn scenario's.
- Fysiologie-lab: schuif verandert de waarden.
- IC: alle 22 voorbeeldruns via de echte dialogen gespeeld (vocht en bloed, medicatie, beademing, onderzoek, ritme
  en reanimatie met defibrillator en SYNC, pacing, procedures, team bellen); in alle gevallen dezelfde uitkomsthash
  als het script, de verwachte uitkomst, een debrief met beperkingen (en bij schadelijk spel de uitleg) en een
  identieke replay in de app.
- Reviewmodus, register en demopad zoals in R1a.
- MDO: keuze, onderbouwing, paneloverwegingen en trefwoordcontrole.
- OK-simulator: 3D-scène tekent, ruisvloermeting loopt eerst, daarna start de taak en wordt de beeldsnelheid gemeten.
- Geen fouten in de console.

## Niet getest

- Firefox en Safari (alleen Chromium).
- De OK-simulator op een echte GPU, op een VR-headset en via HTTPS op een Meta Quest (§10.7 technische proef).
- Volledige toegankelijkheid met een schermlezer.
- Klinische geloofwaardigheid: daarvoor is de expertreview nodig.
