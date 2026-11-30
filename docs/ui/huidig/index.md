Gemaakt op de build van main a63d4fc, 1366x768, met `node docs/ui/huidig/maak.mjs`.

Aanvullend: `node docs/ui/huidig/maak.mjs 6 17` maakt alleen die nummers. Alle schermen starten op niveau AIOS/ANIOS (standaard) en de standaardpatiënt.

| Nr | Bestand | Scherm | Toestand | Hoe bereikt |
| --- | --- | --- | --- | --- |
| 1 | [01-startmenu.png](01-startmenu.png) | Start | Rolkeuze en moduletegels | `#/` |
| 2 | [02-ic-casuslijst.png](02-ic-casuslijst.png) | IC-dienst, casuslijst | Filters, patiëntkeuze, kaarten V1–V6 (rest onder de vouw) | `#/ic` |
| 3 | [03-ic-overdracht.png](03-ic-overdracht.png) | IC aan bed V2 | Dialoog Overdracht open, klok staat stil | `#/ic/V2` |
| 4 | [04-ic-aan-bed.png](04-ic-aan-bed.png) | IC aan bed V1 | Gewone toestand, 7:06 scenariotijd, MAP-alarm | `#/ic/V1`, Naar bed, `dsim.fastForward(420)`, 6,5 s wachten |
| 5 | [05-ic-monitor-klein.png](05-ic-monitor-klein.png) | IC aan bed V1 | Monitor in de standaardgrootte (zelfde toestand als 4) | idem |
| 6 | [06-ic-monitor-groot.png](06-ic-monitor-groot.png) | IC aan bed V1 | Monitor vergroot, bed links weg | idem, dan knop "Monitor vergroten" |
| 7 | [07-voorschrijven.png](07-voorschrijven.png) | Dialoog Voorschrijven (V3) | Alle middelen, categorieënfilter | `#/ic/V3`, Naar bed, knop Voorschrijven |
| 8 | [08-voorschrijven-dobutamine.png](08-voorschrijven-dobutamine.png) | Dialoog Voorschrijven (V3) | Gezocht op dobutamine, dosis 5 ingevuld (nog niet opgedragen) | idem, zoekveld "Zoek middel of product", dosisveld |
| 9 | [09-uitslagen.png](09-uitslagen.png) | IC V6, tab Uitslagen | Thoraxfoto en ECG-uitslag, gepauzeerd, SpO2-alarm | `#/ic/V6`, pauzeren, cxr+ecg aanvragen, 965 s doorspelen, tab Uitslagen |
| 10 | [10-interpretatie-dialoog.png](10-interpretatie-dialoog.png) | Interpretatiedialoog thoraxfoto | Afbeelding links, bevindingen aanvinken rechts | idem met alleen cxr, knop "Interpretatie vastleggen" |
| 11 | [11-reanimatie-arrest.png](11-reanimatie-arrest.png) | IC V8, arrest | VF/VT-alarm, vlakke ABP, SpO2 "?" | `#/ic/V8`, fastForward(70) |
| 12 | [12-dialoog-ritme-reanimatie.png](12-dialoog-ritme-reanimatie.png) | Dialoog Ritme en reanimatie (V8) | Tijdens compressies, defibrillator, medicatie | V8, rea_alarm, cpr aan, knop "Ritme en reanimatie" |
| 13 | [13-pacing-avblok.png](13-pacing-avblok.png) | IC K6, AV-blok | HF 70, bradycardie-alarm, kind 6 kg | `#/ic/K6`, fastForward(80) |
| 14 | [14-dialoog-pacing.png](14-dialoog-pacing.png) | Dialoog Pacing (K6) | Modus, frequentie, maximale output | K6, knop Pacing (t=1 s, nog voor het AV-blok) |
| 15 | [15-scenario-afgelopen.png](15-scenario-afgelopen.png) | Einde-dialoog V1 | "De patiënt is overleden" (geen acties gedaan, dus overlijden, niet gestabiliseerd) | V1, fastForward(tijdlimiet + 3600) |
| 16 | [16-debrief-bovenaan.png](16-debrief-bovenaan.png) | Debrief V1 | Voorbeeldrun goed, bovenste scherm: uitkomst, score, tijdlijn, werkwijze | `#/ic`, "Voor opleiders" uitklappen, Voorbeeldrun goed |
| 17 | [17-debrief-volledig.png](17-debrief-volledig.png) | Debrief V1 | Hele pagina in één afbeelding (1366x3301) | idem; viewport vergroot omdat `main.debrief` zelf scrolt |
| 18 | [18-mdo-scherm.png](18-mdo-scherm.png) | MDO | Casuslijst M1–M3 | `#/mdo/M4` |
| 19 | [19-mdo-dialoog-aan-bed.png](19-mdo-dialoog-aan-bed.png) | MDO-dialoog aan bed (V4) | Zes opties, IABP gekozen, onderbouwing ingevuld | V4, fastForward(600), dialoog opent vanzelf |
| 20 | [20-ok-taakkeuze.png](20-ok-taakkeuze.png) | OK-simulator | Beginstand: T0 staat al gekozen | `#/ok` |
| 21 | [21-ok-steek.png](21-ok-steek.png) | OK T1, Loep | Naald in het weefsel tijdens zijwaarts trekken, taakuitleg links | `#/ok`, T1, ruisvloermeting afwachten, Loep, `dsimOk.pose` |
| 22 | [22-ok-resultaat.png](22-ok-resultaat.png) | OK-resultaat T1 | Resultaatdialoog over het canvas | als 21, dan `dsimOk.finish()` |
| 23 | [23-register.png](23-register.png) | Parameterregister | Tabel met filters | `#/register` |
| 24 | [24-review.png](24-review.png) | Reviewmodus | Blinde tijdreeks links, scorekaart rechts | `#/review/K1-schadelijk` |
| 25 | [25-lab.png](25-lab.png) | Fysiologie-lab L1 | SVR-schuif op 1,5, Guyton-diagram, waardentabel, tijdreeksen | `#/lab`, `#sl-svr` = 1.5 |

## Wat niet lukte of niet bestaat

- Alles is gelukt in de eerste poging; niets overgeslagen.
- 4 en 5 zijn dezelfde toestand: de monitor heeft een schakelaar ("Monitor vergroten"/"Terug naar bed"), 5 is dus de kleine weergave van 6.
- `#/mdo/M4` bestaat niet meer als aparte casus: M4 is opgegaan in IC-casus V4. De route toont de lijst M1–M3. De MDO-casus zelf is dus niet gefotografeerd (alleen de dialoog aan bed, 19).
- 20: "nog niets gekozen" bestaat niet; de OK opent met T0 geselecteerd.
- Pincet: in de OK-scene staat een tweede instrument (`forceps` in `apps/web/src/ok/view.ts`), maar dat is in 21 niet herkenbaar in beeld; het pincet als bedienbaar instrument zit nog niet in main (open PR). Noteer: "pincet nog niet in main".
- OK-debrief per steek bestaat alleen voor de mitralisannulus (MA, "Rij afronden"); T1 heeft alleen de resultaatdialoog (22). MA niet gefotografeerd (buiten de opdracht).
- De einde-dialoog (15) toont overlijden omdat er geen acties zijn gedaan; "gestabiliseerd" is hier niet via de UI te bereiken zonder het scenario te spelen.
- Schermafdrukken 2, 22, 23 en 24 worden afgekapt door het viewport (inner scroll); dat is de huidige UI.
- 1069 registerregels zichtbaar als teller; de toast "Model buiten geldigheid: stressed volume = 21.86 begrensd tot 91.20" verschijnt in 15 (schermmelding, geen console-fout).

## Console-fouten

Geen: in alle 25 schermafdrukken waren er geen `pageerror`- of `console.error`-meldingen.
