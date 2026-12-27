# Ronde 18 — MDO-feedback op de onderbouwing

Spoor: IC (MDO-module M1–M3, de MDO-momenten aan bed in V4, V7 en K6, het MDO op verzoek in de andere casussen en
het MDO in de dienst D1). Branch: `claude/trusting-pascal-5hta7p`. Opdracht van de gebruiker van 14 december 2026.
Trainingssimulatie, geen klinisch hulpmiddel.

## Aanleiding

Zelf gezien in M2 (Fallot): met de onderbouwing "zxcvghjklasdfgh..." en de keuze "primaire correctie" gaf het panel een
groen oordeel. Het oordeel volgde alleen de keuze; de trefwoordcontrole vond niets, maar dat had geen gevolg. Hetzelfde
gold aan bed (V4, V7, K6 en het MDO op verzoek) en in de dienst.

## Twee stappen

- **18A, snelle fix zonder taalmodel.** Een poortwachter vóór het oordeel: een onderbouwing die leeg, onzin, te kort of
  losse woorden is, of geen enkele afweging van de casus noemt, komt niet bij het panel of het team. Het panel zegt dat
  het de onderbouwing niet kan volgen en vraagt om een nieuwe.
- **18B, live feedback door een taalmodel.** Een adapter `FeedbackProvider` met twee uitvoeringen: de trefwoordcontrole
  (standaard en terugval) en een taalmodel (Anthropic API, `claude-haiku-5-5`). Alleen feedback; het besluit en de
  gevolgen blijven deterministisch.

## Acceptatiecriteria 18A

| | Criterium | Test |
| --- | --- | --- |
| A1 | `rationaleQuality(keys, tekst, optielabels)` geeft één van `leeg`, `onzin`, `te_kort`, `losse_woorden`, `geen_afweging` of `te_volgen`, in die volgorde van controle. Grenzen zijn structurele constanten (aantal woorden, aandeel herkenbare woorden), geen klinische getallen. Een trefwoord telt alleen als woord, en woorden uit de optielabels, algemene woorden en losse getallen tellen niet (A580) | `content/test/ronde18.test.ts` |
| A2 | De vier gevallen van de gebruiker in M2: onzin ("zxcvghjklasdfgh..."), leeg, alleen trefwoorden (losse woorden zonder zin) en een goede onderbouwing; alleen de laatste is `te_volgen`. Ook: de keuze alleen herhaald en een zin zonder casusafweging geven `geen_afweging` | idem |
| A3 | Alle onderbouwingen die al in de scripts, de e2e en de voorbeeldruns staan (V4, V7, K6, D1) blijven `te_volgen`: de poort verandert niets aan bestaande runs | idem |
| A4 | Zonder trefwoorden in de casus (het MDO op verzoek in een basiscasus) vervalt alleen de controle `geen_afweging`; de rest geldt wel | idem |
| A5 | De afwijzing noemt de reden in gewone taal en verklapt geen afweging of trefwoord van de casus | idem en e2e |
| A6 | MDO-module: bij een afgewezen onderbouwing geen oordeel over de keuze (geen groen, geen paneltendens), wel de melding van het panel; het tekstvak blijft bewerkbaar en een nieuwe poging kan | e2e |
| A7 | MDO-module en dienst: het oordeel over de keuze staat onder een eigen kop "Oordeel over je keuze" en zegt dat het over de keuze gaat, niet over de onderbouwing; de onderbouwing heeft een eigen blok | e2e |
| A8 | IC aan bed: een afgewezen onderbouwing gaat niet naar de runner (geen handeling in het runlog), het overleg blijft open en de klok staat stil; na een goede onderbouwing beslist het team zoals voorheen | e2e en unit (runner ongewijzigd) |
| A9 | Dienst D1: een afgewezen onderbouwing wordt niet voorgelegd (geen regel in de dienstlog); de dienstklok loopt door zoals altijd in de dienst | e2e |

## Acceptatiecriteria 18B

| | Criterium | Test |
| --- | --- | --- |
| B1 | Interface `FeedbackProvider` met `give(verzoek)`; twee uitvoeringen: trefwoorden en taalmodel. Uitvoer in één vorm: per afweging `genoemd`, `inhoudelijk_juist` of `ontbreekt`, met toelichting; een lijst "wat niet klopt"; één vervolgvraag van het panel; een korte samenvatting | `apps/web/src/feedback/feedback.test.ts` |
| B2 | Het verzoek bevat alleen wat in de casus staat: de casusgegevens (M1–M3), de vraag, de lijst "wat het panel afweegt", voor en tegen per optie, de keuze en de onderbouwing. Bij een IC-casus geen titel en geen tekst uit de rest van het scenario (leerdoelen, debrief, overdracht, voorgeschiedenis, aanwijzingen); de paneloverwegingen zelf mogen de diagnose noemen, daarom staat de feedback aan bed pas in de debrief | idem |
| B3 | De uitvoer van het model wordt gecontroleerd tegen een schema; een antwoord dat niet precies de gegeven afwegingen beoordeelt, telt als fout | idem (gemockt) |
| B4 | Zonder sleutel, bij een fout, een weigering of na 8 s valt het terug op de trefwoordcontrole, met de reden in beeld | idem (gemockt, nep-klok) |
| B5 | De sleutel staat alleen in `localStorage` (met try/catch), los van de andere instellingen en van elke export; nooit in de build of de repo. Een `baseURL` (proxy) kan de directe aanroep vervangen; een proxy krijgt de sleutel nooit, en Instellingen toont de werkelijke bestemming (review R18 B2, A587) | idem en een controle op de build |
| B6 | Het model verandert niets aan de simulatie, de score of een replay: na feedback zijn runlog, score en debriefgegevens gelijk | idem |
| B7 | Overal waar feedback van het model staat: "Feedback door een taalmodel, niet gevalideerd" | e2e |
| B8 | Debrief (IC) en MDO-module tonen de feedback van het model naast de trefwoordcontrole; aan bed tijdens de casus niet (het zou afwegingen kunnen verklappen) | e2e (zonder sleutel: de terugval) |
| B9 | Geen echte API-aanroep in de CI; een probescript (`scripts/dev/r18_mdo_probe.ts`) haalt vijf onderbouwingen voor M2 door de echte provider en de uitvoer staat in het verslag | handmatig |

## Buiten deze ronde

- Het model beoordeelt de keuze niet en verandert geen besluit of score.
- Geen feedback van het model op gesprekken (ronde 16) of op andere vrije tekst.
- Geen proxy-server; alleen de plek waar die straks in past.

## Vooraf door experts vast te leggen

- Welke afwegingen per casus de kern zijn (nu de lijst "wat het panel afweegt" van de bouwer).
- Of een onderbouwing zonder enige casusafweging aan bed ook in het echt teruggestuurd zou worden, of dat het team dan
  zelf doorvraagt.
