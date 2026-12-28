# Verslag ronde 18 — MDO-feedback op de onderbouwing

Trainingssimulatie, geen klinisch hulpmiddel. Spoor: IC. Branch: `claude/trusting-pascal-5hta7p`. Criteria:
`docs/rondes/ronde-18.md`. Aannames A580–A586, vragen V390–V393.

## Aanleiding

In M2 (Fallot) gaf de onderbouwing "zxcvghjklasdfgh..." met de keuze "primaire correctie" een groen oordeel van het
panel. Het oordeel volgde alleen de keuze. De trefwoordcontrole vond niets, maar dat had geen gevolg. Hetzelfde gold aan
bed (V4, V7, K6, en het MDO op verzoek in de andere casussen) en in de dienst D1.

## Wat er veranderde

### 18A: de poortwachter (zonder taalmodel)

- `rationaleQuality(trefwoorden, tekst, optielabels)` in `packages/scenario/src/mdo.ts` geeft `leeg`, `onzin`,
  `te_kort`, `losse_woorden`, `geen_afweging` of `te_volgen`, in die volgorde. De regels staan in A580: minstens 6
  woorden en 3 inhoudswoorden, minder dan 30 % onherkenbare inhoudswoorden, een zin (een functiewoord, en bij maar één
  ook een verbindend leesteken) en, als de casus trefwoorden heeft, minstens één genoemde afweging. Voor de poort telt
  een trefwoord alleen als woord, en tellen woorden uit de optielabels, algemene woorden en losse getallen niet: de
  keuze herhalen is geen afweging. De trefwoordcontrole die het scherm toont, is niet veranderd.
- `rationaleRejectText` maakt de melding: "Het panel (of: Het team) kan je onderbouwing niet volgen: <reden>. Schrijf
  een nieuwe onderbouwing: wat zie je, wat weeg je af, en waarom kies je dit boven het alternatief?" De melding noemt
  geen afweging, trefwoord of blinde term van de casus.
- **MDO-module (M1–M3):** een afgewezen onderbouwing krijgt geen oordeel over de keuze en geen paneltendens. Het
  tekstvak blijft open. De knop werkt zodra er een keuze is; ook een lege onderbouwing krijgt de melding (vroeger bleef
  de knop grijs onder 20 tekens).
- **Aan bed:** een afgewezen onderbouwing gaat niet naar de runner. Er komt niets in het runlog, het overleg blijft open
  en de klok staat stil. Na een goede onderbouwing beslist het team zoals voorheen.
- **Dienst D1:** een afgewezen onderbouwing wordt niet voorgelegd en komt niet in de dienstlog. De dienstklok loopt door,
  zoals altijd in de dienst (A582).
- **Scherm:** in de module en de dienst staat het oordeel nu onder een eigen kop "Oordeel over je keuze", met de zin
  "Dit oordeel gaat over de keuze, niet over je onderbouwing." De onderbouwing heeft haar eigen blok.
- De runner, het runlog, de dienstlog, de replay en de scoring zijn niet veranderd (A581). Oude runlogs spelen exact na.

### 18B: feedback door een taalmodel (adapter)

- `apps/web/src/feedback/`: interface `FeedbackProvider` met twee uitvoeringen. De trefwoordcontrole is de standaard en
  de terugval. De taalmodelprovider gebruikt de Anthropic-SDK (`@anthropic-ai/sdk`) met `claude-haiku-5-5`, effort laag
  en gestructureerde uitvoer. De uitvoer heeft één vorm: per afweging `genoemd`, `inhoudelijk_juist` of `ontbreekt` met
  een toelichting, een lijst "wat niet klopt", één vervolgvraag van het panel en een korte samenvatting.
- Het model leest alleen langs de lijst "wat het panel afweegt" en voor en tegen per optie. Bij M1–M3 en in de dienst
  krijgt het ook de casusgegevens zoals de cursist ze zag. Aan bed krijgt het geen titel en geen tekst uit de rest
  van het scenario; de paneloverwegingen zelf mogen de diagnose noemen (A584). De systeemprompt verbiedt eigen medische feiten en instructies uit de onderbouwing. Het antwoord wordt
  gecontroleerd: precies de genummerde afwegingen van de casus, elk één keer. Anders telt het als fout.
- Terugval naar de trefwoordcontrole, met de reden in beeld: zonder sleutel, bij een fout, een geweigerde sleutel, een
  weigering van het model, een afgebroken of ongeldig antwoord, en na 8 s (de aanroep wordt dan afgebroken). Een casus
  zonder paneloverwegingen gaat niet naar het model.
- De sleutel staat alleen in `localStorage` onder `dsim.taalmodel` (met try/catch), los van de instellingen en van elke
  export. Het veld staat onder Instellingen. Een `proxy`-veld in hetzelfde item vervangt de directe aanroep; zonder
  sleutel stuurt de app dan geen inloggegevens mee (A586).
- Overal waar feedback van het model staat: "Feedback door een taalmodel (claude-haiku-5-5), niet gevalideerd."
- Waar het staat: in de MDO-module en de dienst naast de trefwoordcontrole, na het voorleggen; in de debrief van een
  IC-casus per MDO naast de trefwoordcontrole. Aan bed niet tijdens de casus, omdat het de casus kan verklappen; het
  overlegvenster zegt dat de feedback in de debrief staat. Het blok noemt ook hoeveel onderbouwingen eerder zijn
  teruggestuurd.
- Het model verandert niets aan de simulatie, de score of een replay. De feedback staat naast de simulatie in het
  geheugen van de pagina, nooit in de runner.

## Hoe getest

- `content/test/ronde18.test.ts` (26 tests): de vier gevallen van de gebruiker in M2 (onzin, leeg, alleen trefwoorden,
  goed), plus de keuze herhaald en een zin zonder casusafweging; de volgorde; alle bestaande onderbouwingen uit de
  scripts, de voorbeeldruns en de e2e blijven `te_volgen`; een basiscasus zonder trefwoorden; de melding verklapt geen
  trefwoord, label of blinde term; de runner blijft gelijk. Daarbij de proeven van de tegenlezer (zie hieronder): de
  keuze herhaald in M1, M2, M3, V7 en K6; trefwoorden als deel van een ander woord; alleen functiewoorden; korte
  toetsenbordreeksen; vijf goede onderbouwingen in telegramstijl; en elke structurele grens net onder en net boven.
- `apps/web/src/feedback/feedback.test.ts` (21 tests), met een nep-client en een nep-fetch, nooit een echte aanroep:
  één uitvoervorm; het verzoek (model, schema, effort, time-out, inhoud); aan bed geen titel en geen tekst uit de rest
  van het scenario; een antwoord met een afweging te weinig, een verzonnen of een dubbele afweging, een stand buiten het
  schema of een ontbrekend veld valt terug; geen JSON, weigering,
  afgebroken antwoord, netwerkfout en de time-out van 8 s met nep-klok; de sleutel in een eigen localStorage-item en een
  browser die opslaan weigert; direct naar `api.anthropic.com` met sleutel en browserkop, via een proxy zonder sleutel;
  runlog, score en debrief gelijk na feedback en na een afwijzing.
- De test van de proxy vond een echte fout: zonder sleutel weigerde de SDK te starten. Hersteld door de
  `Authorization`-kop expliciet weg te laten.
- End-to-end (blok "Round 18" en een regel in het dienstblok): M2 met onzin, leeg, alleen trefwoorden en alleen de
  keuze (melding, geen oordeel, tekstvak open); M2 goed (oordeel onder de nieuwe kop, uitleg, terugval zonder sleutel,
  vier eerdere afwijzingen); het sleutelveld (eigen localStorage-item, niet bij de instellingen); M2 met een nagebootste
  API via Playwright-routing (label "niet gevalideerd", standen, vraag, samenvatting, één aanroep, Haiku in het verzoek);
  een geweigerde sleutel (terugval met reden); V4 aan bed (twee afwijzingen, niets in het runlog, klok stil, geen blinde
  term; daarna beslist het team zoals voorheen); de debrief van V4; de dienst (te korte onderbouwing niet voorgelegd);
  en geen sleutel in de build. `e2e/u4-debrieftekst.mjs` laat het nieuwe feedbackblok buiten de woord-voor-woord-
  vergelijking van de debrief; de rest blijft gelijk aan `main`.
- `pnpm check`: zie de stand onderaan.

## De probe: Haiku of Sonnet?

`scripts/dev/r18_mdo_probe.ts` haalt vijf onderbouwingen voor M2 (onzin, oppervlakkig, goed, inhoudelijk fout, alleen
de keuze herhaald) door de echte provider, standaard met `claude-haiku-5-5` en `claude-sonnet-5-5`, en schrijft met
`--schrijf` de uitvoer naar `docs/ronde-18-probe.md`: per onderbouwing het oordeel van de poort (18A), de tijd tegen de
grens van 8 s, de tokens, de stand per afweging, wat niet klopt, de vervolgvraag en de samenvatting.

**Niet gedraaid in deze sessie.** De cloudsessie kan geen sleutel voor `api.anthropic.com` krijgen: een netwerkgeheim
kan niet voor de hosts van Anthropic worden opgeslagen, en die host staat ook niet op de netwerklijst. Ik heb geen
uitvoer verzonnen. Twee manieren om het te draaien:

1. Op je eigen computer, vanuit de projectmap: `ANTHROPIC_API_KEY=... npx vite-node scripts/dev/r18_mdo_probe.ts --schrijf`.
2. In de cloudomgeving "Cardiochirurgie-Simulator": de sleutel als omgevingsvariabele `ANTHROPIC_API_KEY` en
   `api.anthropic.com` als toegestane host. Let op: een omgevingsvariabele kan iedereen lezen die de omgeving gebruikt,
   en elk commando in die sessies.

Waar ik in de uitvoer op zou letten: krijgt "inhoudelijk fout" (hypoplastische longslagaders, een coronair over de
uitstroombaan, 3 kg; de casus zegt het tegendeel) zijn fouten in "wat niet klopt"? Blijft "oppervlakkig" bij
`genoemd` in plaats van `inhoudelijk_juist`? Voegt het model eigen medische feiten toe? Blijft Haiku onder 8 s?

## Grenzen (eerlijk)

- **De poort begrijpt geen taal.** Ze telt woorden, herkent toetsenbordrijen en kijkt of er functiewoorden en
  casustrefwoorden in staan. Een grammaticaal Nederlandse zin met één trefwoord en een onzinnige redenering komt erdoor
  ("De klepring is mooi en het weer is goed"). Een goede onderbouwing in andere woorden dan de trefwoorden kan worden
  teruggestuurd als "geen afweging". Engels wordt als losse woorden gezien. De trefwoordlijsten zijn van de bouwer.
- **Telegramstijl zonder verbindingswoord** ("Aanvallen; klepring klein: patch.") wordt teruggestuurd als losse woorden.
  Met één woord als "ondanks", "nog" of "bij" en een leesteken mag het wel. Een afkorting zonder klinker in kleine
  letters die niet op de vaste lijst staat ("tvl"), telt als onherkenbaar; in hoofdletters niet.
- **Woorden uit de optielabels tellen niet als afweging.** Daardoor telt in M1 "dagen" niet, in M2 "maanden" en
  "bètablokker" niet, in M3 "femoraal" niet en in K6 "definitieve pacemaker" niet. Wie juist die afweging noemt, moet
  er een tweede bij noemen. In K6 blijven zo twee van de drie afwegingen over om op te treffen.
- **Een afwijzing aan bed kost niets** en de klok staat stil. Een cursist kan dus proberen welke woorden het team
  doorlaat. Of dat moet kosten, is V393.
- **Een groen oordeel gaat nog steeds alleen over de keuze.** Ook na de poort kan een onderbouwing zwak of fout zijn;
  het scherm zegt dat nu.
- **Basiscasussen** (MDO op verzoek) hebben geen trefwoorden en geen paneloverwegingen: daar controleert de poort alleen
  vorm, en krijgt het taalmodel niets om tegen te lezen (A583, A584).
- **Het taalmodel is niet gevalideerd.** De prompt vraagt geen eigen medische claims te doen, maar dat is niet
  afdwingbaar. Het schema dwingt alleen de vorm af en welke afwegingen beoordeeld worden, niet of de toelichting klopt.
  Het kan ook iets missen of te streng zijn. Of Haiku goed genoeg is, is nog niet gemeten (zie de probe).
- **Privacy:** met een sleutel gaan de casus en de onderbouwing naar de API van Anthropic. De patiënten zijn fictief,
  maar de tekst is van de cursist (V392). Het instellingenveld zegt het.
- **De sleutel in de browser** is de sleutel van de cursist zelf, alleen in die browser; iedereen met toegang tot dat
  apparaat kan hem lezen. Voor een groep is een proxy beter; de plek daarvoor bestaat, de proxy zelf niet.
- **Niet bewaard:** afgewezen onderbouwingen en feedback staan alleen in het geheugen van de pagina. Na herladen, of bij
  een geïmporteerde run, toont de debrief de terugval ("in deze sessie geen feedback gevraagd").
- **Bundelgrootte:** de SDK zit in het ene HTML-bestand (de build is nu 2,76 MB).

## Modelwissels

Geen. Eén blinde tegenlezing door de subagent `tegenlezer` (Opus); zie hieronder.

## Tegenlezing

Blinde tegenlezing door de subagent `tegenlezer` (Opus, high) op commit 528533f, in een eigen werkmap. Wat hij vond
en wat ermee gebeurde:

| | Bevinding | Verwerkt |
| --- | --- | --- |
| T1 | De keuze alleen herhalen kwam door in M1, M2 (afwachten), M3, V7 en K6: woorden uit de optielabels telden als afweging | Woorden die in een optielabel staan, tellen voor de poort niet; test met de keuze herhaald in alle vijf |
| T2 | Trefwoorden telden als deel van een ander woord ("ok" in "ook", "act" in "exact", "ct" in "correct", "doel" in "bedoel"), en algemene woorden en getallen telden ("patiënt", "effect", "7") | Korte trefwoorden alleen als heel woord, van vier tekens aan begin of eind, langer overal; algemene woorden en losse getallen tellen niet. Test met elk voorbeeld, en met samenstellingen die wel moeten tellen |
| T3 | Functiewoorden plus één trefwoord of onzin kwam door ("x y z de het en", "ok ok ok de het en", "asdf jkl qwer zxcv de het en aanval") | Minstens 3 inhoudswoorden; het aandeel onherkenbare woorden wordt over de inhoudswoorden geteld; kleine letters zonder klinker zijn onherkenbaar tenzij eenheid of vaste afkorting |
| T4 | Goede onderbouwingen in telegramstijl werden afgewezen als losse woorden | Eén functiewoord met een verbindend leesteken is genoeg; test met de vijf voorbeelden, en een lijst trefwoorden met komma's blijft losse woorden |
| T5 | De paneltekst van K6 noemt de diagnose ("AV-blok") en gaat naar het model; de test B2 keek naar velden die niet bestaan | B2 kijkt nu naar alle tekst van het scenario buiten het MDO; A584 en B2 zeggen eerlijk dat de paneloverwegingen de diagnose mogen noemen en dat de feedback daarom pas in de debrief staat |
| T6 | Elke structurele grens kon verschuiven zonder dat een test faalde | Test net onder en net boven elke grens; `isPlausibleWord` is daarvoor uitgevoerd |
| T7 | Een stand buiten het schema ("goed") bleef ongemerkt als een nep-client hem gaf | `toFeedback` valideert het antwoord opnieuw tegen het schema; test met "goed" en een ontbrekend veld |
| T8 | Een afwijzing aan bed is een gratis ja/nee-orakel | Vraag V393 voor de experts; niet veranderd |

## Stand `pnpm check`

Op 16 december 2026, na het verwerken van de tegenlezing (commit dd18209, met `main` 293ff71 erin): alles groen.

| Stap | Uitkomst |
| --- | --- |
| test | 57 bestanden, 1341 tests geslaagd |
| zwaar | 12 bestanden, 879 tests geslaagd |
| lint | groen |
| typecheck | groen |
| build | groen, `dist/dienstsimulator.html` 2758 kB |
| e2e | 417/417 geslaagd |

## Review R18 (issue #122), verwerkt op 27 december 2026

Branch `ronde-18-herstel` vanaf `main` 1b40628 (ronde 18 staat al in `main`, caf3b78). Alle zes bevindingen zijn
nagespeeld met de invoer van de reviewer en kloppen; geen is afgewezen.

| | Wat ik zag op `main` | Herstel | Test |
| --- | --- | --- | --- |
| B1 (blokkerend) | `de het en aanval 123 456` is "te volgen" in M2; `de het en lactaat 123 456` in V4. De getallen 123 en 456 vulden het minimum van drie inhoudswoorden | Een token dat met een cijfer begint, telt niet mee voor dat minimum (A588). De poort is dezelfde functie in de module, aan bed en in de dienst | `content/test/ronde18.test.ts`, "review R18 B1": de invoer van de reviewer in M2, V4 en elke dienst; telegramstijl met meetwaarden blijft te volgen |
| B2 (blokkerend) | Eén verzoek aan `https://proxy.invalid/v1/messages` met `Authorization: Bearer dummy18`. Na wissen bleef "Sleutel ingesteld" staan door de proxy | Twee gescheiden standen: een proxy krijgt nooit inloggegevens, ook niet uit een met de hand gemaakte configuratie (A587). Instellingen noemt de bestemming, of er een sleutel is opgeslagen, en heeft "Proxy verwijderen" | `apps/web/src/feedback/ronde18-herstel.test.ts`, "B2": beide instelvolgordes, onderschepte fetch, de tekst in Instellingen |
| B3 (belangrijk) | Na Opnieuw en een tweede poging zonder sleutel sprong de bron van `trefwoorden` naar `taalmodel` toen het eerste antwoord binnenkwam. Dezelfde tekst met een andere keuze gaf hetzelfde resultaatobject | Elke aanvraag krijgt een nummer en een handtekening van de hele aanvraag (dus ook de keuze); alleen het antwoord van de lopende aanvraag vult de opslag, en het scherm toont feedback alleen bij dezelfde aanvraag | idem, "B3": beide antwoordvolgordes, zelfde tekst met andere keuze, oud antwoord na reset met en zonder nieuwe aanvraag |
| B4 (belangrijk) | Vier keer `inhoudelijk_juist` met lege teksten kwam terug als bron `taalmodel` | Lege of uit spaties bestaande teksten maken het antwoord onbruikbaar: de trefwoordcontrole met de reden (A588). De fixture van B6 heeft nu toelichtingen | idem, "B4": de proef van de reviewer en elke tekst apart |
| B5 (belangrijk) | In de browser (D2, 1366×768): na de deadline stonden `mdo-niet-te-volgen` en `mdo-waarom-niet` tegelijk | De afwijzing staat er alleen zolang het MDO open is | `e2e/run.mjs`, "R18 B5": vóór en na de deadline zonder weg te gaan |
| B6 (belangrijk) | `hasLlmKey()` bleef `true` na een mislukte `removeItem`, en de knop zei "Sleutel gewist." | Opslaan en wissen lezen terug wat er staat en geven de uitkomst door; de knop meldt dat wissen mislukt is en de sleutel nog gebruikt wordt | `ronde18-herstel.test.ts`, "B6": mislukt verwijderen, mislukt schrijven met proxy, een opslag die zwijgend niets doet, en geslaagd wissen |

Geen nulmeting of referentie-export verandert: runner, score en debrief zijn niet geraakt; de bestaande onderbouwingen
in scripts, voorbeeldruns en end-to-endcontroles blijven te volgen (18A A3).

Wat de poort na B1 nog doorlaat: `de het en aanval klepring gewicht` (drie functiewoorden en drie trefwoorden) is "te
volgen". De poort leest vorm, geen inhoud; dat een zin iets betekent, kan alleen de feedback van 18B of een mens zien.

**B9 blijft open:** de vijf echte M2-antwoorden van het taalmodel ontbreken nog; daarvoor is een echte sleutel nodig en
die is hier niet gebruikt.

`pnpm check` op 27 december 2026 na het herstel: test 66 bestanden en 1626 tests, zwaar 12 bestanden en 879 tests, lint,
typecheck en build groen, end-to-end 444/444.
