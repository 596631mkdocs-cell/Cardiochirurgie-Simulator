# Ronde 6b-A — Wat van de kalibratie zonder vragenlijst kan (IC-spoor)

Deze ronde bestaat uit vier subdoelen (`docs/tijdpad-R2.md`, stap 2). Dit bestand bevat **6b-A.1** en **6b-A.2**
(samengevoegd; restpunten van de review in PR #19), **6b-A.3** (samengevoegd, PR #26) en de criteria van **6b-A.4**
(onderaan).

## Samenvatting 6b-A.2 (voor de gebruiker)

1. Wat er komt: vier effecten die nu klinisch verkeerd uitvallen, gaan de goede kant op met een redelijke grootte.
2. Amiodaron vertraagt in sinusritme de hartfrequentie (nu stijgt die met 1/min).
3. Een adrenalinebolus versnelt bij een zuigeling het hart in de eerste minuut (nu vertraagt het met 4/min).
4. Bij DDD boven de bovengrens volgt het pacemaker-Wenckebach en daarna 2:1 (nu blijft het netjes op de bovengrens).
5. V7 warmt vanzelf op, zoals de casus vertelt (nu blijft hij op 35,6 °C).
6. Voor jou verandert: K1, K6, K7, V5 en V7 spelen iets anders. Al het andere blijft bit voor bit gelijk (bewezen).
7. Alle nieuwe waarden zijn placeholder; een grootte zonder door mij nagelezen bron heet "eigen modelkeuze".
8. Beslissing 1: passief opwarmen in V7 verandert de vooraf vastgelegde voorspelling van de vragenlijst (B1–B5).
9. Beslissing 2: DDD boven de bovengrens met Wenckebach en 2:1, of alleen begrenzen zoals nu.
10. Beslissing 3: bouwen bovenop de branch van PR #5 (geen wachttijd), of pas na het samenvoegen. Zie onderaan.

## 6b-A.1 — Modelcoëfficiënten uit de engine naar het register

Doel: geen klinisch of fysiologisch getal meer in `packages/physio-engine/src`. Elke modelcoëfficiënt staat in het
register met bron, bereik, vertrouwen en `validation_status: placeholder`. Het gedrag blijft **exact** gelijk: dezelfde
uitkomsthash voor elke casus, elke voorbeeldrun en elk vast patiëntnummer, en dezelfde L1-referentie en
modelvoorspelling R6.

### Eerst zelf gekeken (stand `main`, a7719c7)

- De lintregel `no-magic-numbers` laat in de engine de getallen −1, 0, 0,5, 1, 2, 3, 4, 10, 60, 100, 1000 en 3600 toe,
  en ook elk getal in een `const`-declaratie. Daardoor geeft ESLint 0 meldingen, terwijl er toch modelcoëfficiënten in
  de code staan. Ze zitten achter die toegestane getallen of in benoemde constanten die "structureel" heten.
- Het register (`packages/parameters/data/*.json`, ongeveer 1000 parameters) heeft al de groepen die nodig zijn
  (`arrest.`, `rhythm.`, `coag.`, `bleed.`, `reexpl.`, `par.`, `hemo.`, `alarm.`, `lab.`, `echo.`, `interp.`, `vent.`,
  `ecmo.`). Er is dus geen nieuwe groep en geen schemawijziging nodig.
- `docs/verslag-ronde-6.md` noemde er twee (ECMO op de CVD, de perfusie-index bij een stilstand). Er zijn er meer.
- Er bestaat geen opgeslagen uitkomsthash over commits heen. De bestaande replaytests vergelijken alleen twee runs
  binnen één testrun. "Exact gelijk" vraagt dus eerst een vastgelegde nulmeting op `main`.
- Het trekken van patiënten (ronde 6) gebeurt alleen voor de parameters in de variatielijst van een casus. Nieuwe
  registerparameters veranderen dus geen trekkingen, zolang ze niet in een variatielijst komen.
- De `ENGINE_VERSION` is `0.4.0` en staat in het runlog en de export.

Wat ik in de engine vond. Regelnummers gelden voor `main` a7719c7. Het voorstel-id is de naam die de parameter in het
register krijgt.

| # | Plek | Nu in de code | Betekenis | Voorstel-id | Soort |
| --- | --- | --- | --- | --- | --- |
| C1 | `model.ts:829` | `0.5 * ecmo * k.rvrSys` | hoeveel VA-ECMO-drainage de CVD verlaagt | `ecmo.cvp_drain_fraction` | coëfficiënt |
| C2 | `model.ts:861` | `(co / k.co0) * 0.5` | perfusie-index zonder pols (reanimatie, ECMO) | `arrest.perfusion_index_rel` | coëfficiënt |
| C3 | `model.ts:850` | `ppPa = pp / 3` | polsdruk in de longslagader tijdens reanimatie | `arrest.cpr_pp_systemic_to_pa` | coëfficiënt |
| C4 | `model.ts:896` | `rr = s.arrest.cpr ? 10 : 0` | beademingsfrequentie met de ballon tijdens reanimatie | `arrest.cpr_bag_rr` | klinisch; bron nog niet nagelezen (V300) |
| C5 | `model.ts:983` | `cvp < p.hemo.cvp0 - 2` | "lage vulling" bij het begin van een stilstand | `arrest.lowfill_cvp_drop_mmhg` | drempel |
| C6 | `model.ts:984` | `hr < 60` | bradycardie: een kind gaat in asystolie in plaats van PEA | `arrest.child_brady_hr` | klinisch; bron nog niet nagelezen (V301) |
| C7 | `model.ts:1083` | `clamp((rate / 100) ** 2, 0.5, 3)` | polsdeficit bij AF: referentiefrequentie, onder- en bovengrens | `rhythm.af_deficit_ref_rate`, `rhythm.af_deficit_min`, `rhythm.af_deficit_max` | coëfficiënt |
| C8 | `model.ts:685` | `adv.surgery.reexplS / 2` | bloeding onder controle halverwege de re-exploratie | `reexpl.control_fraction` | coëfficiënt |
| C9 | `model.ts:894` | `fx.paralysis > 0.5` | vanaf welke spierverslapping de patiënt niet meer zelf ademt | `par.apnea_threshold` | drempel |
| C10 | `model.ts:924` | `... : 60` | duur van de apneu waarmee de alveolaire zuurstof daalt als er geen stilstand is | `vent.apnea_default_s` | coëfficiënt |
| C11 | `model.ts:30` | `DEFICIT_CAP = 1.5` | maximaal stollingstekort per factor | `coag.deficit_cap` | coëfficiënt |
| C12 | `model.ts:31` | `PRESSURE_DRIVE_CAP = 1.5` | maximaal effect van de bloeddruk op de bloeding | `bleed.pressure_drive_cap` | coëfficiënt |
| C13 | `model.ts:33` | `DIA_FRAC_MIN = 0.1` | kleinste diastolefractie bij hoge frequentie | `hemo.dia_frac_min` | fysiologisch |
| C14 | `measurement.ts:208` | `d.rr < 3` | alarm apneu | `alarm.apnea_rr` | klinisch |
| C15 | `measurement.ts:378` | `n.po2 * 0.5` | meetruis van de veneuze pO2 ten opzichte van de arteriële | `lab.noise_pvo2_rel` | coëfficiënt |
| C16 | `measurement.ts:541`, `exam.ts:57` | `drain_patency.to < 0.5` | vanaf wanneer een drain in het onderzoek verstopt lijkt | `interp.drain_clotted_patency` | drempel |
| C17 | `measurement.ts:442–450` | `FILL_*`, `EF_*`, `CONTRACTILITY_*`, `VCI_VAR_*`, `EFFUSION_MAX_MM` | onder- en bovengrenzen van de echometingen (EF 10–80 %, VCI-variatie 5–60 %, effusie tot 40 mm) | `echo.fill_min` … `echo.effusion_max_mm` (9 parameters) | weergavegrens met klinische eenheid |
| C18 | `model.ts:713` | `ECMO_OFF_LPM = 0.05` | flow waaronder een afbouwende ECMO als uit telt; daarna wacht een herstart de opzettijd | `ecmo.off_flow_lpm` | modelkeuze met zichtbaar gevolg (review B4) |
| C19 | `model.ts:52` | `Math.max(1, …)` | ondergrens van de piekinspiratoire flow bij high flow | `o2dev.pif_min_lpm` | modelkeuze met zichtbaar gevolg bij de neonaat (review B4) |
| C20 | `measurement.ts:372, 382` | `Math.max(1, …)` | laagste pO2 op een bloedgasuitslag | `lab.po2_report_min_mmhg` | weergavegrens met klinische eenheid (review B4) |
| C21 | `model.ts:1084` | `** 2` | vorm van het polsdeficit bij AF | `rhythm.af_deficit_exponent` | modelvorm (review B4) |

Wat ik als structureel laat staan, als benoemde constante met uitleg:

| Plek | Getal | Waarom structureel |
| --- | --- | --- |
| `model.ts:90` | `0,5` in `tiFraction * 0.5 * vt/crs` | de oppervlakte van een lineaire drukstijging (driehoek), geen klinische keuze |
| ~~`model.ts:52`~~ | ~~`Math.max(1, …)`~~ | naar het register als C19 (review B4) |
| ~~`model.ts:32`~~ | ~~`ECMO_OFF_LPM = 0.05`~~ | naar het register als C18 (review B4) |
| `model.ts:234`, `model.ts:925`, `gas.ts:90` | `/ 2` | startwaarde van een nulpuntzoeker; het antwoord hangt er niet van af |
| `exam.ts:47` | `s.rr < 1` | minder dan één ademteug per minuut is geen ademhaling |
| `guyton.ts:18` | `n = 60` | aantal punten van een grafiek |
| `numerics.ts` | toleranties, zoekgrenzen, eenheden, `ROOM_AIR_FIO2 = 0.21` | numeriek, eenheidsomrekening of natuurconstante |
| overal | `60`, `100`, `1000`, `3600` | eenheden (min↔s, fractie↔%, mL↔L, uur↔s) |

### Aanpak (ter informatie, geen criterium)

1. Eerst op `main`, zonder engine-wijziging: een nulmeting vastleggen in `content/test/reference/r6bA1-nulmeting.json`.
   Die bevat per casus (11) en per patiëntnummer (0 en de 12 vaste nummers van ronde 6) de uitkomsthash zonder
   behandeling en voor elke voorbeeldrun uit `content/runs/scripts.json`. Ook de eindsnapshot van elke `REF_CASE` op
   elke laag L1–L5 en voor elke populatie. Het script daarvoor komt in `scripts/dev/`, onder het IC-spoor in de README.
2. Per coëfficiënt de waarde in het register zetten en de code laten lezen via `readModelParams`/`readAdvancedParams`.
   De rekenvorm blijft gelijk (zelfde bewerkingen in dezelfde volgorde). Waar de code deelt (`pp / 3`), deelt hij
   straks door de registerwaarde. Zo blijven de hashes bit voor bit gelijk.
3. Een brontekst-test die faalt als er nog een niet-toegestaan getal in de engine staat.

### Acceptatiecriteria

| | Acceptatiecriterium | Test |
| --- | --- | --- |
| M1 | **Nulmeting vastgelegd vóór de wijziging.** Het bestand met de nulmeting is in een eigen commit gemaakt op de code van `main`, vóór elke engine-wijziging. Het noemt de commit waarop het gemaakt is. Het genereerscript geeft op die commit precies dat bestand. | `content/test/r6bA1.test.ts`: "nulmeting bevat alle casussen, nummers en voorbeeldruns". Controle in de review: `git log` toont de nulmeting vóór de eerste wijziging in `packages/physio-engine/src` |
| M2 | **Uitkomst exact gelijk.** Voor elke casus × patiëntnummer (0 en de 12 vaste nummers) × {geen behandeling, elke voorbeeldrun} is de uitkomsthash na de wijziging gelijk aan de nulmeting. Ook een replay van elk runlog uit de nulmeting geeft `identical: true`. | `content/test/r6bA1.test.ts`: "uitkomsthash gelijk aan de nulmeting" en "replay van de nulmeting is identiek" |
| M3 | **Engine exact gelijk op alle lagen.** Voor elke `REF_CASE` op L1–L5 en elke populatie is de eindsnapshot (alle numerieke velden) gelijk aan de nulmeting met `toBe`, dus zonder tolerantie. De bestaande L1-referentie (`l1-reference.json`) en de modelvoorspelling R6 (met vingerafdruk) blijven ongewijzigd groen. | `packages/physio-engine/test/r6bA1.test.ts`: "snapshots gelijk aan de nulmeting"; bestaand `l1.test.ts`, `l2l3.test.ts`, `content/test/ronde6.test.ts` |
| M4 | **Geen klinisch getal meer in de engine.** Een test leest alle bestanden in `packages/physio-engine/src` en vindt elk getal in de code (commentaar en strings niet meegeteld). Elk getal is 0 of 1, of staat in een allowlist `packages/physio-engine/test/structural-numbers.ts`. Die allowlist noemt per getal het bestand, de constante of het patroon en de reden (eenheid, numeriek, structureel). Een nieuw getal laat de test falen. | `packages/physio-engine/test/r6bA1.test.ts`: "geen getal buiten de allowlist"; plus een proef: een tijdelijk ingevoegd getal laat de test falen (gedaan in de test zelf op een stukje brontekst) |
| M5 | **Elke gevonden coëfficiënt C1–C17 komt uit het register.** Elk voorstel-id bestaat in het register, met beschrijving, eenheid, bereik dat de waarde omvat, bron, vertrouwen en `validation_status: placeholder`. De engine leest het via `readModelParams` of `readAdvancedParams`. | bestaande `packages/parameters/test/register.test.ts` (elk id voor elk profiel) plus `packages/physio-engine/test/r6bA1.test.ts`: "C1–C17 staan in het register als placeholder" |
| M6 | **De registerwaarde stuurt echt het model.** Per coëfficiënt verandert een andere registerwaarde (via een override) de uitkomst in de verwachte richting. Voorbeelden: een grotere `ecmo.cvp_drain_fraction` geeft een lagere CVD aan de ECMO; een hogere `arrest.cpr_bag_rr` geeft een lagere PaCO2 tijdens reanimatie; een lagere `alarm.apnea_rr` laat het apneualarm later afgaan. Zo bewijst M6 dat de code de parameter leest en hem niet alleen in het register zet. | `packages/physio-engine/test/r6bA1.test.ts`: "elke nieuwe parameter heeft effect", één `it` per C-nummer |
| M7 | **Zichtbaar en uitlegbaar.** De nieuwe parameters staan in het registerscherm van de app met hun bron en status. Elke nieuwe parameter heeft een aanname A4xx in `docs/assumptions.md` (waarom deze waarde, wat de onzekerheid is). | e2e: registerscherm toont `ecmo.cvp_drain_fraction` als placeholder; `content/test/r6bA1.test.ts`: "elke nieuwe parameter wordt genoemd in een aanname A400–A599" |
| M8 | **Klaar volgens de werkafspraken.** `pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm build` en `node e2e/run.mjs` slagen. Er is geen wijziging buiten het IC-spoor, tenzij een beslispunt hieronder dat toestaat. | CI; `git diff --stat main` toont alleen IC-paden, `docs/` en `scripts/dev/` |

### Vooraf door experts vast te leggen

Niets dat deze stap tegenhoudt: alle waarden blijven gelijk en `placeholder`. Voor later, bij een review van het
register, de vragen die bij deze coëfficiënten horen (V3xx):
- C4: ballonbeademing tijdens reanimatie bij kinderen. Volwassen 10/min, of afhankelijk van de leeftijd?
- C6: vanaf welke frequentie gaat een kind na een ischemische stilstand eerder in asystolie dan in PEA?
- C1 en C2: hoeveel daalt de CVD aan de VA-ECMO, en welke perfusie-index geeft de monitor zonder pols?

### Eigen controle aan het eind

In `docs/verslag-ronde-6b-A.md`: de nulmeting (93 kB voor de runs, 96 kB voor de engine; volledige eindsnapshots
alleen op L5, een hash over elke stap van elke case), de 27 registerparameters, de inventaris van `scenario` en
`scoring`, en wat nog niet klopt.

### Beslispunten

Besloten op 28 november 2026: alle zes zoals voorgesteld. Twee aanvullingen van de gebruiker: (1) bij M5 geen
verzonnen bron; waar geen gecontroleerde bron is, staat "eigen modelkeuze, geen bron gecontroleerd" met vertrouwen
laag, en C4 en C6 staan niet op naam van ERC zolang ze niet nagelezen zijn; (2) de omvang van de nulmeting melden,
met een kleinere set snapshots als het bestand te groot wordt, zolang M3 bewezen blijft.


1. **Wat telt als "exact gelijk".** Voorstel: bit voor bit. Dezelfde uitkomsthash en snapshots met `toBe`, en daarom
   dezelfde rekenvorm (bijvoorbeeld `pp / r` met r = 3 in plaats van `pp * 0.333…`). Het alternatief is een kleine
   tolerantie (relatief 1e-12), waarmee de code vrijer te herschrijven is maar replay van oude runlogs niet meer
   gegarandeerd `identical` geeft. *Niets gekozen:* bit voor bit.
2. **De echogrenzen C17.** Voorstel: naar het register, omdat ze een klinische eenheid hebben (EF in %, effusie in mm)
   en een clinicus erover kan oordelen. Het alternatief is ze als structurele weergavegrens in de allowlist laten
   staan. Dat scheelt 9 registerregels. *Niets gekozen:* naar het register.
3. **De lintregel strenger maken.** `eslint.config.js` valt buiten het IC-spoor. Voorstel: de lintregel nu niet
   aanpassen. De brontekst-test van M4 bewaakt hetzelfde en staat in het eigen spoor. Het alternatief is in
   `no-magic-numbers` de lijst toegestane getallen terug te brengen tot −1, 0 en 1. Getallen in `const`-declaraties
   ziet die regel nooit, dus de test blijft dan toch nodig. De wijziging geldt alleen voor de engine, maar het bestand
   is gedeeld met het OK-spoor. *Niets gekozen:* de lintregel blijft zoals hij is, alleen de test.
4. **`ENGINE_VERSION`.** Voorstel: `0.4.0` laten staan, omdat het gedrag exact gelijk is en oude exports zo
   herkenbaar dezelfde engine blijven. Het alternatief is `0.4.1`, om te laten zien dat de code veranderd is. *Niets
   gekozen:* `0.4.0` blijft.
5. **Reikwijdte.** Voorstel: alleen `packages/physio-engine`, zoals het tijdpad zegt. `packages/scenario` en
   `packages/scoring` (ook IC-spoor) controleer ik wel met dezelfde test. Wat ik daar vind, zet ik in het verslag als
   kandidaat voor een later subdoel, zonder het nu te verplaatsen. Het alternatief is ze nu meenemen; dan wordt het
   subdoel groter en raakt het de scoring. *Niets gekozen:* alleen de engine; de andere twee alleen inventariseren.
6. **Review.** Voorstel: volledige blinde review door Astra. De wijziging raakt modelcode, ook al blijft het gedrag
   gelijk. *Niets gekozen:* volledige review.

## 6b-A.2 — De vier afwijkende effecten

Doel: vier effecten die nu klinisch de verkeerde kant op vallen, krijgen de goede richting en een redelijke grootte.
Wat niet verandert, blijft bit voor bit gelijk. Klaar als (tijdpad): richting en grootteorde passen bij de literatuur
die erbij staat. Waar ik geen bron zelf kan nalezen, wordt dat eerlijk "eigen modelkeuze" en toetst de test alleen de
richting en een bandbreedte die ik vastleg.

### Eerst zelf gekeken (stand `main` a7719c7 plus PR #5)

- **Amiodaron (V51).** Het middel heeft drie effecten: antiaritmisch, SVR en contractiliteit (`drugs.ts`). Het heeft
  geen effect op de sinusfrequentie. In sinusritme stijgt de frequentie met 1/min via de baroreflex, omdat de MAP
  daalt (verslag ronde 4). Bij AF en JET vertraagt amiodaron de frequentie al (`rhythm.amio_rate_reduction`). De
  AV-geleiding zit helemaal niet in het model: er is geen PQ-tijd. De voorbeeldruns met amiodaron zijn V5-goed en
  K7-goed.
- **Adrenalinebolus bij de zuigeling (V52).** De bolus wordt omgerekend naar een plasmaconcentratie van de
  adrenaline-infusie (`arrest.adrenaline_bolus_equiv`). Het directe effect op de frequentie is dus voor elke leeftijd
  hetzelfde. De baroreflex reageert op de frequentie met `baro.a_hr` per populatie (zuigeling 0,4) en
  `baro.tau_hr` = 7 s voor iedereen. Bij een zuigeling (K6, DDD 100) daalt de frequentie in de eerste minuut met
  4/min, terwijl de MAP met 12 mmHg stijgt. Bij een volwassene stijgt ze wel. De vaste test van ronde 4 sluit
  daarom de zuigeling uit (`ADULT_ONLY` in `content/test/ronde4.test.ts`).
- **DDD bij de bovengrens (V53).** `model.ts` volgt een sinusfrequentie boven de ingestelde frequentie tot
  `rhythm.ddd_upper_rate` (200, 190, 170 en 130/min; bron "aanname bouwer ronde 4"). Daarboven blijft de
  kamerfrequentie op de bovengrens, met volledige AV-synchronie. Pacemaker-Wenckebach en 2:1-blok bestaan niet.
- **Passief opwarmen in V7 (V76).** V7 start op 35,6 °C en het verhaal zegt "opwarmend". De temperatuur verandert
  alleen door de handeling koelen of opwarmen. Die zet een helling naar het doel (`temp.target_ramp_s`). De
  temperatuur werkt door op de stolling (`coag.temp_loss_per_c`) en dus op de nabloeding.
- **Belangrijk voor de vragenlijst.** De vooraf vastgelegde modelvoorspelling (`docs/kalibratie/R6-modelvoorspelling.json`,
  met vingerafdruk) rekent V7 door voor B1–B12. Passief opwarmen verandert die voorspellingen; amiodaron, de
  adrenalinebolus en DDD komen er niet in voor. Dat is beslissing 1.
- Ook V1 (36,0 °C) en V2 (36,4 °C) starten onder 37 °C. Passief opwarmen voor alle casussen zou ook V2 en dus de
  tamponadevragen A1–A12 raken.

### Kleine keuzes die ik zelf maak

| Keuze | Waarom |
| --- | --- |
| Amiodaron krijgt een gewoon Emax-effect, maar op de sinusknoop alleen (`drug.amiodaron.sinus_rate.*`, nieuw effectdoel `sinus_rate`) | Hetzelfde mechanisme als de andere middelen. Een effect op de gewone frequentiefactor zou AF en JET extra vertragen, en N1 vraagt dat dat gelijk blijft. *Bij het bouwen verfijnd: in het plan stond `drug.amiodaron.hr.*`* |
| De AV-geleiding modelleer ik niet; de app zegt dat bij amiodaron | Het model heeft geen PQ-tijd. Een nieuw geleidingsmodel is een eigen ronde. Eerlijk labelen volstaat nu |
| Bij neonaat en zuigeling krijgt de reflex een eigen, kleinere grens voor vertragen (`baro.a_hr_down`); versnellen blijft gelijk. Bij kind en volwassene zijn beide grenzen gelijk | **Afwijking van het plan.** Gepland was een tragere reflex (`baro.tau_hr`). De proef in K6 liet zien dat dat de daling alleen in de tijd verschuift: met τ = 60 s ligt de frequentie na 30 en 60 s hoger, maar na 90–300 s weer gelijk of lager. De oorzaak is de grootte van de vertraging: de reflex mocht het hart met 40 % vertragen, terwijl de bolus bovenop de lopende adrenaline van K6 vooral de druk verhoogt. Een aparte grens voor vertragen raakt alleen die kant; de versnelling bij bloedverlies blijft gelijk. *Bijeffect (review R6b-A.2):* de kleinere vertraging geldt bij elke drukstijging, niet alleen na de bolus, ook na 10 minuten (zuigeling +6/min bij SVR ×1,5); vastgelegd als A418, vraag V308 |
| Wenckebach als gemiddelde frequentie, zonder slag-voor-slagpatroon | De engine rekent met gemiddelden per stap. Het 2:1-punt volgt uit een nieuwe registerwaarde (de totale atriale refractaire periode) |
| Passief opwarmen alleen in V7, als helling in de tijdlijn van de casus, niet als nieuw mechanisme in de engine | Alleen de casus waarover de vraag ging verandert, V2 en de tamponadevragen blijven buiten schot, en een actieve opwarm- of koelhandeling vervangt de helling vanzelf |
| `ENGINE_VERSION` naar 0.5.0 | Het gedrag verandert bewust; oude runlogs zijn zo herkenbaar van een andere engine |
| Na 6b-A.2 een nieuwe nulmeting (`r6bA2-nulmeting`) met hetzelfde script | Dan heeft 6b-A.3 weer een vangnet |
| Grootte zonder nagelezen bron: een bandbreedte die ik vastleg als aanname, met bron "eigen modelkeuze, geen bron gecontroleerd" | Zoals afgesproken bij 6b-A.1. Vind ik bij het bouwen een bron die ik zelf kan nalezen (titel, jaar, tijdschrift, DOI), dan komt die in `docs/richtlijnen.md` en vervangt hij de bandbreedte |

### Acceptatiecriteria

| | Acceptatiecriterium | Test |
| --- | --- | --- |
| N1 | **Amiodaron vertraagt in sinusritme.** Bij de standaardpatiënt in sinusritme zonder pacing (volwassene en kind), na 5 mg/kg amiodaron. Na 15 minuten ligt de frequentie 5–15 % lager dan in dezelfde run zonder amiodaron (bandbreedte: eigen modelkeuze). De MAP daalt zoals nu. Bij AF en JET blijft het bestaande effect gelijk. | `packages/physio-engine/test/r6bA2.test.ts` "amiodaron vertraagt de sinusfrequentie"; in `content/test/ronde4.test.ts` krijgt amiodaron `hr: -1` |
| N2 | **Eerlijk over de AV-geleiding.** Waar de app amiodaron aanbiedt (het voorschrijfpaneel en de reanimatiedialoog), staat dat het effect op de AV-geleiding niet gemodelleerd is. | e2e "amiodaron: AV-geleiding niet gemodelleerd" |
| N3 | **Adrenalinebolus bij de zuigeling versnelt.** De frequentie ligt 10, 30, 60, 120 en 240 s na de bolus hoger dan zonder bolus. Dat geldt bij elke leeftijd met de lage dosis, bij neonaat en zuigeling ook met de middendosis van de proef uit ronde 4, en bij een zuigeling met AV-blok, DDD 100 en de infusies van K6. De versnellende reflex blijft gelijk: bij een zuigeling met 15 % bloedverlies wijkt de frequentie na 10 minuten minder dan 1 % af van de oude grens. Bij kind en volwassene is de grens voor vertragen gelijk aan die voor versnellen. | `packages/physio-engine/test/r6bA2.test.ts` (N3); in `content/test/ronde4.test.ts` vervalt `ADULT_ONLY` |
| N4 | **DDD boven de bovengrens** (alleen bij keuze 2a). Sinus tot de bovengrens: 1:1 zoals nu. Tussen de bovengrens en het 2:1-punt (Wenckebach): de kamerfrequentie blijft gemiddeld op of onder de bovengrens en de AV-synchronie neemt af (kleinere atriumbijdrage). Vanaf het 2:1-punt is de kamerfrequentie de helft van de sinusfrequentie, met een zichtbare sprong omlaag. Het ritmeverslag noemt "pacemaker-Wenckebach" of "2:1". | `packages/physio-engine/test/r6bA2.test.ts` "DDD volgt tot de bovengrens, daarboven Wenckebach en 2:1" (via `rhythmEffect`); interpretatietekst in `content/test/r6bA2.test.ts` |
| N5 | **V7 warmt passief op** (alleen bij keuze 1a). Zonder ingreep stijgt de temperatuur vanaf 35,6 °C met een snelheid uit het register (`temp.passive_rewarm_c_per_h`, placeholder) tot een doel uit de casus, en blijft daar. Een actieve opwarm- of koelhandeling vervangt de helling. Het verhaal van de casus en de temperatuur bij aankomst passen bij elkaar. | `content/test/r6bA2.test.ts` "V7 warmt passief op en een handeling neemt het over" |
| N6 | **Vastlegging van de vragenlijst klopt.** Bij keuze 1a: een nieuwe vastlegging van de voorspelling, vóór er antwoorden zijn. Die komt naast de oude, met een eigen vingerafdruk, datum en reden. De oude blijft staan en is gemarkeerd als vervangen. Bij keuze 1b: de voorspelling is ongewijzigd en de bestaande test blijft groen. | `content/test/ronde6.test.ts` (bij 1a uitgebreid naar de nieuwe vastlegging) |
| N7 | **Wat niet geraakt wordt, blijft bit voor bit gelijk.** Tegen de nulmeting van 6b-A.1 mogen alleen veranderen: de runs van K1, K6 en K7 (de reflex bij kinderen), V5-goed (amiodaron) en, bij 1a, de runs van V7. Bij keuze 2a ook de runs waarin het DDD-blok of amiodaron optreedt; die lijst maakt de test zelf. Alle andere runs, en alle enginecases buiten neonaat en zuigeling, hebben dezelfde vingerafdruk. Daarna is er een nieuwe nulmeting (r6bA2), waartegen de tests van 6b-A.1 (M2, M3) nu vergelijken. | `content/test/r6bA2.test.ts` "alleen de verwachte runs veranderen"; `packages/physio-engine/test/r6bA2.test.ts` (N7) |
| N8 | **De casussen blijven speelbaar.** De robuustheidstests van ronde 6 slagen voor elke veranderde casus: zonder behandeling stabiliseert niemand, goed spel overleeft en scoort hoger dan niets doen en dan schadelijk spel. | bestaand `content/test/ronde6.test.ts` (G2) |
| N9 | **Placeholder en geen verzonnen bron.** Elke nieuwe of gewijzigde registerwaarde is `placeholder`. De bron is een publicatie die ik zelf heb nagelezen (en die in `docs/richtlijnen.md` staat), of "eigen modelkeuze, geen bron gecontroleerd" met vertrouwen laag. Bij elke waarde staat een aanname A409 of hoger. | `packages/physio-engine/test/r6bA2.test.ts` "nieuwe waarden placeholder, bron nagelezen of eigen modelkeuze"; `content/test/r6bA2.test.ts` "elke waarde in een aanname" |
| N10 | **Klaar volgens de werkafspraken.** `pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm build` en `node e2e/run.mjs` slagen. Er is een nieuwe nulmeting, `ENGINE_VERSION` is 0.5.0, en het verslag en de werkstand zijn bijgewerkt. | CI |

### Vooraf door experts vast te leggen

Niets houdt het bouwen tegen; alle waarden zijn placeholder. De vragen V51, V52, V53 en V76 blijven open tot een expert
ze beantwoordt. Er komen bij (V303 en verder):
- hoeveel amiodaron intraveneus de sinusfrequentie verlaagt bij een kind na hartchirurgie, en hoe snel;
- de bovengrens en de refractaire periode die je bij DDD na hartchirurgie per leeftijd instelt;
- hoe snel een volwassene na een lange pomptijd passief opwarmt op de IC, en tot welke temperatuur.

### Speelmoment

Na 6b-A.4, voor de hele stap (tijdpad): V2, V4 en K7 voelen klinisch geloofwaardiger dan nu. Voor 6b-A.2 vooral K6
(adrenaline, DDD) en K7 (amiodaron bij JET en daarna sinus).

### Eigen controle 6b-A.2

In `docs/verslag-ronde-6b-A.md` (deel 6b-A.2): de afwijking bij de adrenalinebolus, de effectgroottes, welke runs
veranderden, en de controle van de nieuwe vastlegging.

### Beslispunten 6b-A.2

Besloten op 28 november 2026: 1a (de vragenlijst is nog niet uitgezet), 2a en 3a. Eis bij 3a: de PR van 6b-A.2 heeft
de branch van 6b-A.1 als basis, zodat 6b-A.2 niet vóór 6b-A.1 kan worden samengevoegd.

1. **Passief opwarmen in V7 en de vastlegging van de vragenlijst.** Passief opwarmen verandert wat het model bij de
   nabloedingsvragen B1–B5 voorspelt, en die voorspelling is vooraf vastgelegd met vingerafdruk.
   - a. Nu bouwen en de voorspelling opnieuw vastleggen. Dat mag alleen als nog niemand de vragenlijst heeft ingevuld
     of gezien.
   - b. V76 uitstellen tot 6b-B. Dan blijft de vastlegging onaangeroerd.

   *Voorstel:* a, als de vragenlijst nog niet is uitgezet. Clinici beantwoorden de vragen voor een patiënt die
   opwarmt, dus het model hoort dat ook te doen. *Niets gekozen:* b, omdat ik niet kan weten of iemand al heeft
   ingevuld.
2. **DDD boven de bovengrens.**
   - a. Wenckebach en 2:1, met een nieuwe registerwaarde voor het 2:1-punt.
   - b. Alleen begrenzen zoals nu, en het ritmeverslag zegt dat het gedrag boven de bovengrens niet gemodelleerd is.

   *Voorstel:* a. Een plotselinge halvering van de kamerfrequentie bij sinustachycardie is na kinderhartchirurgie iets
   wat je moet herkennen, en V53 vraagt erom. *Niets gekozen:* a.
3. **Wanneer bouwen.**
   - a. Nu, bovenop de branch van PR #5. Ik rebase na het samenvoegen.
   - b. Pas na het samenvoegen van PR #5.

   N7 vraagt de nulmeting van 6b-A.1, die alleen in PR #5 staat. *Voorstel:* a, zodat er geen wachttijd is. Verandert
   de review van Astra iets aan 6b-A.1, dan maak ik de nulmeting opnieuw en verwerk ik dat hier. *Niets gekozen:* a.

## 6b-A.3 — De ademprikkel bij hypoxemie

### Samenvatting 6b-A.3 (voor de gebruiker)

1. Wat er komt: een spontaan ademende patiënt met een lage saturatie gaat duidelijk sneller en oppervlakkiger ademen.
2. Nu blijft V6 bij een saturatie van 60 % op 16–18/min; straks zit hij rond 30–35/min, met "kortademig" en het alarm.
3. Het ademminuutvolume blijft gelijk; alleen het patroon verandert, dus de PaCO2 zakt niet naar onwaarschijnlijke
   waarden en de regeling slingert niet. Twee nieuwe registerwaarden, placeholder, eigen modelkeuze.
4. Voor jou verandert: alleen V6 speelt anders (alle 39 runs). Al het andere blijft bit voor bit gelijk (bewezen met
   de nulmeting). De vragenlijst gaat over V2 en V7 en blijft dus onaangeroerd.
5. Een opioïd blijft de ademhaling remmen: onder fentanyl geen snelle ademhaling, wel een stijgende PaCO2.
6. Beslissing 1: hoe sterk de reactie is per leeftijd (bij neonaat en zuigeling milder dan bij kind en volwassene).
7. Beslissing 2: snelle ademhaling alleen door zuurstoftekort (met zuurstof verdwijnt ze), of ook door de stijve long.
8. Ontwerp door de fysica-ontwerper (Fable, één inzet); de getallen hieronder heb ik zelf nagemeten.

### Wat het subdoel wel en niet is

- **Wel:** bij PaO2 onder `spont.hypoxic_threshold` verschuift het ademhalingspatroon naar snel en oppervlakkig, bij
  hetzelfde ademminuutvolume. Het onderzoek, het alarm "AF hoog" en de monitor volgen vanzelf uit de frequentie.
- **Niet:** tachypneu door de longmechanica zelf (stijfheid, J-receptoren), ademarbeid en het zuurstofverbruik
  daarvan, uitputting of gaspen, de tweefasige reactie van de pasgeborene, tachycardie door hypoxemie (de
  hartfrequentie in V6 blijft nu ook gelijk tot vlak voor de stilstand; dat is een eigen vraag, V312), en de bestaande
  hypoxische prikkel op het ademminuutvolume (`spont.hypoxic_gain`, 0,03) blijft gelijk.

### Eerst zelf gekeken (stand `ronde-6b-A-2-rest`, PR #19, gelijk aan `main` voor de ademhaling)

- **De prikkel bestaat al, maar wordt opgeheven.** `model.ts` (spontane tak): ademminuutvolume = uitgang ×
  (1 + `spont.co2_gain` · (PaCO2 − ref) + `spont.hypoxic_gain` · max(0, 60 − PaO2)), de frequentie volgt met exponent
  `spont.rr_exponent` 0,6. De dalende PaCO2 heft de hypoxische term grotendeels op.
- **Proef, kamerlucht, atelectase als stap, na 900 s** (`scripts/dev/_tmp_probe_drive.ts`, niet gecommit):
  volwassene atel 0,3 SaO2 86 % RR 16,6; atel 0,5 SaO2 73 % RR 17,6 (uitgang 16), PaCO2 32,9. Kind atel 0,5 RR 26
  (24), zuigeling 44 (40), neonaat 55 (50). Het teugvolume wordt groter, niet kleiner. L3 en L5 zijn gelijk.
- **Alleen registerwaarden ophogen werkt niet.** `spont.hypoxic_gain` 0,1: volwassene RR 26 bij PaCO2 15; 0,15: RR 35 bij
  PaCO2 10 en VT 11 ml/kg; bij de neonaat slingert de frequentie dan (2,2/min piek-piek). Meer ventilatie verbetert de
  saturatie bij shunt nauwelijks.
- **V6 onbehandeld:** t300 SaO2 86 % RR 16; t600 79 % RR 17; t900 61 % RR 18; HR 96 tot t750. Het verhaal zegt
  "toenemende kortademigheid", maar het onderzoek zegt pas "kortademig" boven `alarm.rr_high` (volwassene 30), en dat
  wordt nooit gehaald. Over de 13 vaste patiëntnummers: RR op t600 17,0–17,3; nooit boven 30.
- **Wie wordt geraakt.** V6 is de enige spontaan ademende casus; er is geen extubatiehandeling. Alle 39 V6-runs
  (13 nummers × geen, goed, schadelijk) komen onder PaO2 60 terwijl de patiënt ademt (goed min. 50–55, schadelijk
  29–36; nr. 874 schadelijk 59,55 bij t210, dus ook die). De twee spontane enginecases (`rocuronium-spontaan`) komen niet
  onder 145 mmHg. De vragenlijst (`content/kalibratie/R6-vragen.json`) heeft alleen V2 en V7.
- **Ontwerp** (fysica-ontwerper): onder de drempel krimpt het teugvolume naar een ondergrens,
  `vt = vloer + (vt − vloer) · exp(−h · dep / schaal)`, met h = 60 − PaO2, `dep` de bestaande opioïdfactor en
  vloer = `spont.hypoxic_vt_floor` × anatomische dode ruimte; de frequentie is dan VE / VT. Het ademminuutvolume
  verandert niet in dezelfde stap, dus de snelle lus via high flow (VE → piekflow → FiO2) wordt niet sterker. Gekozen
  boven "hogere gain" (slingert al bij 0,06, de bovengrens van het bereik) en "meer frequentie bij gelijke alveolaire
  ventilatie" (slingert bij high flow in 3 van 504 gevallen).
- **Nagemeten met de proefpatch (schaal 14, vloer 1,6, het voorstel van de ontwerper):** V6 onbehandeld komt bij 7
  van de 13 nummers pas tussen t611 en t632 boven 30. Met **schaal 10**: bij alle 13 tussen t355 en t406, RR op t600
  32,4–35,8, PaCO2 nooit onder 33,8. Per populatie bij schaal 10, na 1200 s: volwassene atel 0,3 RR 25, atel 0,5 RR 41
  (PaCO2 38,7); kind 33 en 56; zuigeling 57 en 81; neonaat 69 en 96 (bij SaO2 92 % en 84 %). V6 schadelijk: de
  gebeurtenissen vallen op dezelfde tijd, RR 12–16 onder fentanyl, PaCO2-maximum gelijk (46,2).
- **Stabiliteit, met de proefpatch:** rooster van 780 gevallen (4 populaties × 5 apparaten × 13 registerranden ×
  atelectase 0,3/0,5/0,62, 1500 s): bij schaal 10 en bij 14 geen omkering van de RR na 600 s, late piek-piek hooguit
  0,045/min, kleinste teugvolume 0,58 × de uitgang. Het slingeren bij `spont.hypoxic_gain` 0,06 zit in de fijnere
  high-flowproef rond de piekflow en blijft met de verschuiving bestaan (die raakt het ademminuutvolume niet).
- **Al bestaand, buiten de spontane tak:** met `spont.hypoxic_gain` op de bovengrens van het bereik (0,06) slingert de
  high-flowlus nu al (24 van 504 gevallen, tot 11/min). Dat raakt 6b-A.4 (gevoeligheid over de bereiken).

### Kleine keuzes, door de bouwer gemaakt

| Keuze | Waarom |
| --- | --- |
| Patroonverschuiving bij gelijk ademminuutvolume, niet een sterkere prikkel | De metingen hierboven: geen onwaarschijnlijke PaCO2, kleiner teugvolume, geen slingeren |
| De drempel blijft op PaO2 (`spont.hypoxic_threshold`), niet op SaO2 | Daaronder verandert niets, dus alle runs zonder hypoxemie blijven bit voor bit gelijk; SaO2 voegt via de pH een extra lus toe |
| De opioïdfactor dempt ook de verschuiving | Onder fentanyl geen tachypneu; de schadelijke run blijft hypoventilatie tonen |
| Bovengrens van het bereik van `spont.hypoxic_gain` zo ver omlaag dat het stabiliteitsrooster (H7) slaagt; de waarde zelf blijft 0,03 | Een bereik dat slingeren toelaat, maakt de gevoeligheidsanalyse van 6b-A.4 onbetrouwbaar (les 9); geen enkele run verandert erdoor |
| `ENGINE_VERSION` 0.6.0 en een nieuwe nulmeting `r6bA3` | Gedrag verandert bewust; 6b-A.4 krijgt een vangnet |
| Bouwen op de branch van PR #19 | Stapelregel: één open IC-PR, hooguit één subdoel erbovenop; PR #19 raakt de ademhaling niet |

### Acceptatiecriteria

Tests in `packages/physio-engine/test/r6bA3.test.ts` (engine) en `content/test/r6bA3.test.ts` (casussen). "Nu" is de
stand van PR #19.

| | Acceptatiecriterium | Test | Nu |
| --- | --- | --- | --- |
| H1 | **Een lage saturatie geeft een duidelijke stijging van de ademfrequentie.** Per populatie, kamerlucht, standaardpatiënt, atelectase 0,5, na 900 s: RR boven `alarm.rr_high`, ten minste 1,5 × de RR zonder atelectase, en het teugvolume kleiner dan zonder atelectase. | "lage saturatie: snel en oppervlakkig: <populatie>" | faalt (volwassene 17,6 tegen grens 30) |
| H2 | **Geleidelijk en zonder sprong.** Boven de drempel (atelectase 0,15, PaO2 ≥ 60; *bij het bouwen 0,2 → 0,15, want 0,2 komt bij de volwassene op 60,0*) volgt de frequentie per stap exact de oude regel. Daaronder stijgt de RR monotoon met de atelectase (0,3 < 0,4 < 0,5). Geen sprong bij de drempel (les 16): net onder de drempel (binnen 0,05 mmHg) wijkt de RR minder dan 1 % af van de oude regel, en het verschil tussen een drempel net boven en net onder de PaO2 krimpt mee met de afstand. *Bij het bouwen bijgesteld: eerst stond er "PaO2 59 en 61 minder dan 1 %"; de verschuiving begint met een helling van ongeveer 2,6 % per mmHg (volwassene), dus dat meet een helling, geen sprong.* | "geen verandering boven de drempel, geleidelijk eronder" | eerste deel slaagt, tweede faalt |
| H3 | **Plausibele bloedgassen.** Bij atelectase 0,5 ligt de PaCO2 tussen 32 en 41 mmHg, het ademminuutvolume gelijk aan frequentie × teugvolume en onder 2 × de uitgang (*bij het bouwen bijgesteld: "binnen 5 % van nu" klopt niet, want door de hogere PaCO2 stijgt het ademminuutvolume via de CO2-prikkel; de verschuiving zelf verandert het niet in dezelfde stap*), en het teugvolume nooit onder 1,3 × de anatomische dode ruimte. | "PaCO2 en teugvolume blijven plausibel" | slaagt (PaCO2 32,9; bewaakt) |
| H4 | **Zuurstof neemt de prikkel weg.** Na high flow FiO2 0,6 bij atelectase 0,3: zodra de PaO2 boven de drempel is, is de RR binnen 5 minuten terug binnen 10 % van de uitgang. | "met zuurstof daalt de frequentie weer" | n.v.t. (stijgt nu nauwelijks) |
| H5 | **Een opioïd remt ook deze prikkel.** V6-schadelijk bij alle 13 nummers: de RR blijft onder `alarm.rr_high`, het PaCO2-maximum ligt niet lager dan nu, en `sputumretentie_opiaat` vuurt op dezelfde tijd als nu. Engine: fentanyl 2 µg/kg bij atelectase 0,5 geeft een lagere RR dan zonder fentanyl. | `content/test/r6bA3.test.ts` "fentanyl: geen tachypneu, wel hypoventilatie" | slaagt (bewaakt) |
| H6 | **V6 is kortademig.** Onbehandeld, standaard en alle 13 nummers: RR boven 30 vóór t480; het alarm "AF hoog" gaat af; het onderzoek van de longen noemt hulpademhalingsspieren; de gebeurtenissen `sputum` en `uitputting` vuren op dezelfde tijd als nu (± 15 s). | `content/test/r6bA3.test.ts` "V6 onbehandeld: kortademig vóór de sputumretentie" | faalt (nooit boven 30) |
| H7 | **Stabiel.** Rooster in de test: 4 populaties × kamerlucht en high flow (3,5 × ademminuutvolume, FiO2 1, waar de lus het sterkst is) × elke `spont.*`- en `co2.tau`-waarde op onder- en bovengrens van het bereik × atelectase 0,5, 900 s: geen omkering na 450 s en piek-piek over de laatste 200 s onder 0,1/min. *Bij het bouwen versmald (looptijd); het volle rooster (5+ apparaten, atelectase 0,3/0,5/0,62, 1500 s) draaide de tegenlezer als proef: geen slingeren.* | `packages/physio-engine/test/r6bA3.test.ts` "geen slingeren binnen de registerbereiken" | faalt (`spont.hypoxic_gain` 0,06: tot 11/min) |
| H8 | **Alleen V6 verandert.** Tegen de nulmeting r6bA2 (na PR #19): vrijgesteld zijn de 39 runs van V6, vastgelegd op casus, vóór het bouwen (les 17); elke andere run en elke enginecase heeft dezelfde vingerafdruk, en de vrijgestelde lijst is precies de lijst die verandert. Daarna een nieuwe nulmeting r6bA3. | `content/test/r6bA3.test.ts` "alleen V6 verandert"; `packages/physio-engine/test/r6bA3.test.ts` (enginecases) | n.v.t. |
| H9 | **Speelbaar en goed gelezen.** De robuustheidstests van ronde 6 (G2) slagen voor V6; de lezingen van de goede V6-run (bloedgas "normaal zuur-base, hypoxemie") blijven juist bij alle 13 nummers. | bestaand `content/test/ronde6.test.ts`, `content/test/ronde3.test.ts`; in `r6bA3.test.ts` de lezing per nummer | slaagt (bewaakt) |
| H10 | **Eerlijk labelen.** De beperkingen van V6 zeggen dat de snelle ademhaling alleen uit het zuurstoftekort komt (met zuurstof verdwijnt ze) en dat ademarbeid en uitputting niet gemodelleerd zijn. | `content/test/r6bA3.test.ts` "V6 noemt wat niet gemodelleerd is" | faalt (eerste deel ontbreekt) |
| H11 | **Register.** `spont.hypoxic_pattern_scale` (mmHg) en `spont.hypoxic_vt_floor` (–) zijn placeholder, bron "eigen modelkeuze, geen bron gecontroleerd", vertrouwen laag, met een aanname A419 of hoger. De schaal is een deler: nul of negatief geeft bij de start een fout met het id; een vloer van 1 of lager ook (dan kan het teugvolume onder de dode ruimte komen) (les 11). Geen getal in de code (les 12). | `packages/physio-engine/test/r6bA3.test.ts` "nieuwe waarden placeholder, deler positief" | faalt (bestaan niet) |
| H12 | **Klaar volgens de werkafspraken.** `pnpm check` groen; `ENGINE_VERSION` 0.6.0; nulmeting r6bA3; verslag, aannames, vragen en werkstand bijgewerkt; tegenlezing vóór de PR. | CI | – |

Bij de eigen controle (les 6): mutatieproef op H1, H2, H6 en H7 (schaal ×10, vloer 1,0, de opioïdfactor eruit, de
drempelvoorwaarde weg); elke test moet daarbij rood worden. Getallen in het verslag komen uit deze sessie (les 14).

### Vooraf door experts vast te leggen

Niets houdt het bouwen tegen; alle waarden zijn placeholder. Nieuwe vragen:
- **V311** Hoe hoog is de ademfrequentie bij een spontaan ademende patiënt met een saturatie van 85 % en van 75 % door
  atelectase, per leeftijd (pasgeborene, zuigeling, kind, volwassene na hartchirurgie)? En hoe klein wordt het
  teugvolume?
- **V312** Hoort bij zo'n hypoxemie ook een stijging van de hartfrequentie, en hoeveel? (Nu niet gemodelleerd.)
- Bestaande V8 (ademprikkel op CO2 en hypoxie, opioïden) blijft open.

### Beslispunten 6b-A.3

Besloten op 30 november 2026: 1b en 2a. Basis: `main` e572d7c (PR #19 is samengevoegd).

1. **Hoe sterk per leeftijd.** Met één schaal voor alle leeftijden (10) ademt een neonaat bij een saturatie van 92 %
   al 69/min en bij 84 % 96/min; een zuigeling bij 75 % 81/min.
   - a. Eén schaal, 10, voor iedereen.
   - b. 10 voor kind en volwassene, 14 voor neonaat en zuigeling (milder: neonaat bij 84 % ongeveer 87/min, zuigeling
     bij 75 % ongeveer 74/min, nog steeds boven hun alarmgrens).
   - c. 14 voor iedereen, zoals de ontwerper voorstelde. Dan komt V6 bij 7 van de 13 patiëntnummers pas na 10 minuten
     boven 30/min, en vervalt "vóór t480" in H6.

   *Voorstel:* b. Bij jonge kinderen begint de prikkel al bij een hogere saturatie (de drempel staat op PaO2, en
   foetaal hemoglobine bindt zuurstof sterker), dus een mildere schaal compenseert dat. *Niets gekozen:* b.
2. **Waar de snelle ademhaling vandaan komt.**
   - a. Alleen uit het zuurstoftekort. Geef je zuurstof, dan verdwijnt de tachypneu, ook als de atelectase blijft.
     Eerlijk gelabeld (H10).
   - b. Ook uit de stijve long, los van de zuurstof. Dat is een tweede mechanisme met eigen registerwaarden en een
     koppeling aan de atelectase. Groter, en het raakt de lezing "met zuurstof is het beter".

   *Voorstel:* a, nu. b past beter bij de chirurg aan het bed ("hij blijft snel ademen ondanks zuurstof") en kan na
   antwoord op V311 als eigen subdoel. *Niets gekozen:* a.

Na het bouwen, besloten op 30 november 2026 (tegenlezing T1): de PaCO2 bij shunt in V6 blijft zoals het model hem
geeft (eerst normaal, niet laag); de teksten passen daarbij. Geen tweede ontwerpronde.

## 6b-A.4 — Gevoeligheidsanalyse per casus

### Samenvatting 6b-A.4 (voor de gebruiker)

1. Wat er komt: per casus de hooguit zes registerwaarden die het beloop bepalen, met hoe sterk, binnen hun bereik.
   Herhaalbaar met één script; de uitkomst staat exact in een bestand en leesbaar in `docs/kalibratie/`.
2. Het model verandert niet: elke run blijft bit voor bit gelijk (nulmeting r6bA3).
3. Eerste proef (alle ~800 waarden, onder- en bovengrens, 11 casussen): per casus raken 2 tot 27 waarden het beloop met
   10 % of meer; 700 tot 796 doen niets. "Overleden of gestabiliseerd" is daarvoor te grof.
4. Bij V2 en V7 staan de sterkste al bij een vraag van de vragenlijst; voor negen casussen bestaat nog geen vraag.
5. Bevinding: in V1, V4 en V6 stabiliseert de goede voorbeeldrun niet meer als één waarde aan de rand van haar bereik
   staat (5 tot 10 waarden per casus). Ook een veiligheidsgrens (K1) en de wachttijd voor zuurstof (V6) sturen het beloop.
6. Besloten (1 december 2026): het beloop wordt gemeten met doorlopende maten plus de afloop (1a).
7. Besloten: de vragenlijst wordt nu aangepast aan de uitkomst, als nieuwe versie naast de oude, met een nieuwe
   vastlegging v3 vóór iemand invult (2b). De vragen gaan over V2 en V7, zoals nu.
8. Besloten: de variatielijsten blijven (3a). De bevindingen aan de rand worden opgelost in een eigen subdoel 6b-A.5,
   direct na 6b-A.4 en vóór de kalibratie (4c).

### Wat het subdoel wel en niet is

- **Wel:** een script dat per casus elke registerwaarde binnen haar bereik verschuift en meet wat er met het beloop
  gebeurt, onbehandeld en met de goede voorbeeldrun; een bevestiging over de 13 vaste patiëntnummers en met
  gezamenlijke trekkingen; per casus de paar bepalende waarden, ingedeeld naar wie ze kan beantwoorden; een
  dekkingstabel voor de vragenlijst R6-1; daarna een nieuwe versie van de vragenlijst (R6-2, over V2 en V7) die over
  de bepalende waarden gaat, met een nieuwe vastlegging v3 (keuze 2b); een vergelijking met de variatielijsten van
  ronde 6; de bevindingen aan de rand als lijst voor 6b-A.5.
- **Niet:** het model, het register (waarden of bereiken), de variatielijsten of de voorbeeldruns aanpassen (dat
  laatste in 6b-A.5); vragen over de negen andere casussen in de vragenlijst opnemen (die staan als concept in het
  rapport); kalibreren (dat is 6b-B); iets in de app tonen (dat is het UI-spoor); een volledige variantieontleding
  over alle ~800 waarden (te duur, zie kleine keuzes).

### Eerst zelf gekeken (stand `main` 584b0ba, engine 0.6.0)

- **Er is al een gevoeligheidsanalyse** (`pnpm sensitivity`, `scripts/sensitivity.ts`, `docs/sensitivity.md`, 22
  november, engine van vóór 6b-A). Die verschuift elke waarde van 13 groepen ±20 %, zonder casus: één gescript
  volumeverlies op L3, twee populaties. ±20 % kan buiten het registerbereik vallen (les 9) en zegt niets per casus.
- **Wat een casus leest, onderscheidt niets.** Bij het aanmaken leest de engine 540 van de 824 waarden, in elke casus
  dezelfde (gemeten met een proxy, `scripts/dev/_tmp/probe_a4_tijd.ts`, niet gecommit). Alleen rekenen laat zien wat
  telt.
- **Rekentijd.** Eén run van de standaardpatiënt duurt 22 ms (V8 onbehandeld) tot 892 ms (V7 onbehandeld, 5867 s
  simulatie). De proef hieronder (per casus ~800 waarden × onder- en bovengrens × onbehandeld en goed, ~3200 runs)
  draaide met de 11 casussen tegelijk op 4 kernen: 425 s (V8) tot 2405 s (V7), in totaal 40 minuten.
- **Proef** (`scripts/dev/_tmp/probe_a4_oat.ts`, niet gecommit): elke opgeloste waarde met een bereik op de onder- en
  bovengrens van het register voor de populatie van de casus, de rest gelijk, standaardpatiënt. Effect = grootste
  relatieve verschuiving van het moment van overlijden (onbehandeld) of stabiliseren (goed spel), plus 1 als de afloop
  kantelt.

| Casus | Waarden | Exact geen effect | Effect ≥ 10 % | Afloop kantelt (onbehandeld / goed) | Fout aan de rand | Sterkste in de proef |
| --- | --- | --- | --- | --- | --- | --- |
| V1 | 799 | 722 | 21 | 0 / 10 | 2 | `hemo.stressed_fraction`, `hemo.pit_transmission`, `baro.a_v`, `baro.gain`, `hemo.k_rv` |
| V2 | 798 | 723 | 8 | 1 / 0 | 3 | `peri.vref_ml_kg`, `reexpl.open_s`, `peri.p0`, `peri.evac_tau_s`, `peri.drain_strip_gain` |
| V3 | 798 | 714 | 19 | 11 / 1 | 3 | `baro.gain`, `isch.cpp_rel_floor`, `isch.contractility_loss`, `drug.noradrenaline.svr.hill`, `drug.vasopressine.svr.ec50` |
| V4 | 796 | 722 | 14 | 2 / 6 | 5 | `o2.vo2_per_kg`, `o2.shunt_base`, `drug.dobutamine.contractility.emax` en `.ec50` |
| V5 | 797 | 791 | 6 | 6 / 1 | 4 | `hemo.tsys_hr_exponent`, `hemo.beta_lv`, `isch.cpp_rel_crit`, `hemo.beta_fail_gain`, `hemo.afterload_floor` |
| V6 | 799 | 724 | 11 | 0 / 5 | 2 | `o2.shunt_base`, `o2.recruit_peep50`, `o2.atel_max_recruitable`, `co2.paco2_0`, `order.delay_oxygen_s` |
| V7 | 799 | 703 | 24 | 15 / 4 | 2 | `coag.plt_crit`, `coag.plt_adequate`, `coag.fib_crit`, `bleed.med_max_ml_kg_h`, `coag.w_fib`, `coag.fib_rise_per_mg_kg` |
| V8 | 798 | 796 | 2 | 0 / 1 | 3 | `arrest.noflow_death_s` (en de startwaarde CVD) |
| K1 | 799 | 700 | 27 | 2 / 1 | 2 | `drug.ino.pvr.emax`, `safety.res_rel_max`, `pvr.ph_sensitivity`, `sed.stress_block`, `pvr.stress_gain` |
| K6 | 799 | 752 | 14 | 5 / 1 | 2 | `rhythm.avb_escape_rate`, `baro.a_svr`, `isch.tau_on`, `arrest.noflow_death_s`, `baro.gain` |
| K7 | 799 | 732 | 17 | 16 / 1 | 2 | `rhythm.atrial_kick`, `isch.cpp_rel_floor`, `hemo.tau_fill`, `hemo.tsys_hr_exponent` |

  Gemeten startwaarden (`hemo.map0`, `hemo.hr0`, `hemo.cvp0`, `hemo.lap0`) staan in de proef vaak bovenaan, maar
  die leest een clinicus uit de casus; ze staan hierboven niet bij "sterkste".
- **De afloop is een te grove maat.** In K6 stabiliseert goed spel bij 798 van de 799 waarden op precies t = 431 s:
  de voorbeeldrun heeft vaste tijden. In V3 en K7 ligt het overlijden zonder behandeling vlak bij de tijdslimiet,
  waardoor 11 en 16 waarden de afloop laten kantelen met hetzelfde effect (gelijke scores van 1,18 en 1,11); de
  rangorde is dan willekeurig.
- **Goed spel ligt dicht bij een kantelpunt** in V1 (10 waarden), V4 (6) en V6 (5): aan de rand van één bereik
  stabiliseert de goede voorbeeldrun niet meer vóór de tijdslimiet. V4 hangt aan SvO2 ≥ 55 % in de
  stabilisatievoorwaarde, dus aan `o2.vo2_per_kg` en `o2.shunt_base`.
- **Fouten aan de rand.** Een startdruk die alleen beweegt, maakt een tegenstrijdige set; het model weigert dat
  terecht (les 11). Voorbeelden: `hemo.mpap0` op 10 ligt onder de LAP ("PVR = −0,19"), `hemo.spap0` op 18 onder de
  mPAP, `hemo.msfp0` op 8 onder de CVD; in V4 ook `hemo.map0` en `hemo.cvp0`. Allemaal gemeten startwaarden.
- **Kans telt niet bij één patiënt.** In V8 hebben `rhythm.vf_shock_p0` (0,5–0,9) en `rhythm.vf_shock_decay_min`
  exact geen effect bij de standaardpatiënt: de trekking van de eerste schok valt bij elke waarde in het bereik
  hetzelfde uit. Een kansparameter is alleen over meerdere patiëntnummers (eigen trekkingen) te beoordelen.
- **V5: de casuseigen waarden van de variatielijst doen niets bij de standaardpatiënt.** `rhythm.atrial_kick`,
  `rhythm.amio_rate_reduction`, `rhythm.amio_conversion_per_min` en `rhythm.af_cv_success` hebben op beide grenzen
  exact geen effect: de goede run cardioverteert op t = 150 en 200 s (de trekking slaagt bij elke kans in het bereik)
  en geeft amiodaron pas daarna; zonder behandeling blijft de patiënt tot de tijdslimiet in AF. Het beloop van V5 hangt
  in de proef aan de vulling en ischemie bij hoge frequentie (`hemo.tsys_hr_exponent`, `hemo.beta_lv`).
- **Wat niet in het register staat, telt ook.** De grootte van de gebeurtenissen in de tijdlijn (de bloeding in V2,
  de atelectase in V6) is data van de casus. Ronde 6 schaalt die met de ernst van het beloop
  (`variability.course.spread`); die ernst hoort in de analyse.
- **Ook niet-fysiologische waarden sturen het beloop.** K1: met `safety.res_rel_max` op 5 (de grens voor de
  hoogste PVR) overleeft de onbehandelde patiënt; op 10 en 20 niet. V6: `order.delay_oxygen_s` verschuift het
  stabiliseren met goed spel van 808 naar 1397 s. V2: `reexpl.open_s` (in de vragenlijst als A12).
- **Dekking van de vragenlijst bij V2.** De vijf sterkste waarden staan in `informeert` van A1, A3, A5 (pericard),
  A9 (strippen, evacuatie) en A12 (re-exploratie). Bij V7 ook: `bleed.med_max_ml_kg_h` (B1), `coag.fib_crit` en
  `coag.w_fib` (B2), `coag.plt_crit` en `coag.plt_adequate` (B3), `coag.fib_rise_per_mg_kg` (B6). Andersom vraagt B4
  naar `coag.temp_loss_per_c`, dat in de proef het beloop nauwelijks raakt (goed spel stabiliseert op 2095 en 2098 s
  tegen 2096); die waarde staat wel in de variatielijst van V7. In V7 liggen goed spel en overlijden zonder behandeling
  ver uit elkaar (2096 tegen 5867 s), maar de afloop kantelt bij 15 waarden zonder behandeling (dicht bij de limiet van
  5400 s) en bij 4 met goed spel.
- **Variatielijsten.** De lijsten van ronde 6 bevatten in elke casus `hemo.hr0`, `hemo.map0` en `baro.gain`, plus twee
  tot vier casuseigen waarden. Bij V2 staat `peri.vref_ml_kg` erin, `peri.p0` niet; bij V6 staat geen enkele
  `o2.*`-waarde in de lijst, terwijl die in de proef het sterkst zijn.

### Kleine keuzes, door de bouwer gemaakt

| Keuze | Waarom |
| --- | --- |
| Twee stappen: eerst screenen (elke waarde los, onder- en bovengrens, standaardpatiënt), dan de kandidaten bevestigen over de 13 vaste patiëntnummers en met gezamenlijke trekkingen | Een gezamenlijke methode over ~800 waarden kost per casus tienduizenden runs; de screening van alle 11 casussen kostte in de proef 40 minuten op 4 kernen. De bevestiging vangt kans (V8) en samenspel |
| Bereik = registerbereik voor de populatie van de casus, ook als de casus zelf een waarde zet | Les 9; de vraag aan een clinicus gaat over dat bereik. Valt de waarde van de casus erbuiten, dan staat dat in het rapport |
| Gemeten startwaarden (`patient.baseline`) niet in de rangschikking, wel apart vermeld | De clinicus leest ze uit de casus; ze zijn geen kalibratiedoel. Zo verdwijnen ook de fouten van startdrukken die los bewegen |
| Elke bepalende waarde krijgt een soort: modelwaarde, proces- of teamtijd, veiligheids- of geldigheidsgrens | Wie de vraag kan beantwoorden verschilt; een veiligheidsgrens die het beloop stuurt is een bevinding, geen kalibratiedoel |
| De ernst van het beloop telt mee als extra "waarde", in het bereik 1 ± `course.spread` | De tijdlijn van de casus bepaalt de bloeding en de atelectase |
| Bepalend in de screening: effect ≥ 10 % op een meetmaat of een kantelende afloop; kandidaten hooguit 25 per casus; gekozen hooguit 6 | Proef: 2–27 waarden boven 10 %; zes is wat een vragenlijst per casus kan dragen |
| Script `scripts/dev/r6bA4_gevoeligheid.ts` met `--controle`, verdeeld over de kernen (worker threads); uitvoer `docs/kalibratie/R6bA4-gevoeligheid.json` (exact) en `.md` (leesbaar, gegenereerd) | Zelfde opzet als de nulmeting; met de bevestiging erbij ongeveer een uur op vier kernen |
| `pnpm sensitivity` en `docs/sensitivity.md` blijven; het oude rapport krijgt bovenaan een verwijzing naar het nieuwe | Ander doel (één uitdaging); `docs/open-questions.md` verwijst ernaar |
| Review: volledige blinde review door Astra | Na keuze 2b verandert de vooraf vastgelegde vragenlijst en voorspelling; dat moet iemand anders dan de bouwer nalezen, ook al verandert het model niet |
| De nieuwe vragenlijst gaat alleen over V2 en V7, zoals R6-1 | Zo blijven de modeltegenhangers (`content/kalibratie.ts`) en het protocol van de vastlegging bruikbaar; vragen voor andere casussen vragen nieuwe meetsoorten en zijn een eigen subdoel |
| De zeven toetsvragen blijven ongewijzigd; alleen kalibratievragen veranderen | Een toetsvraag gaat over het beloop als geheel, niet over één waarde; zo blijft de toets vergelijkbaar met de vastlegging v2 |
| Eén pull request, in twee stappen gecommit: eerst de analyse, dan de vragenlijst en vastlegging | De vragen volgen uit de uitkomst; de reviewer ziet de analyse los van de vragen |
| Branch vanaf `main` | De open IC-PR #25 (8c.1) raakt dit niet |
| Geen inzet van `fysica-ontwerper` | Geen nieuw mechanisme of nieuwe kalibratie; de methode is standaard |

### Acceptatiecriteria

Tests in `content/test/r6bA4.test.ts`. "Nu" is `main` 584b0ba.

| | Acceptatiecriterium | Test | Nu |
| --- | --- | --- | --- |
| S1 | **Meetmaten vooraf vastgelegd** (les 17, keuze 1a). Per casus, in het script als data en vóór de eerste volledige run gecommit: de kernvoorwaarden zijn de voorwaarden van `stabilized` uit de casus zelf. B1 (onbehandeld): de eerste kernvariabele, gemiddeld op 5, 10 en 15 minuten (na overlijden de laatste waarde). B2 (goed spel): de gemiddelde relatieve afstand tot alle kernvoorwaarden over de hele run. B3: de afloop (onbehandeld of goed) is anders dan bij de standaardwaarde. *Bij het bouwen verfijnd:* B2 loopt over de tijdslimiet van de casus (na stabiliseren 0, na overlijden het laatste tekort); een waarde die niet te lezen is, telt als volledig niet gehaald. Zonder behandeling telt een andere afloop (B3) alleen als ook het eindmoment ten minste 10 % verschuift: in V7 telde `baro.a_v` (0,1 % effect) als bepalend omdat de stilstand nét vóór of nét na de tijdslimiet begon (overleden op 5867 s tegen "tijd verstreken" op 5400 s). *Na de tegenlezing (T1, T2):* het effect telt ook de relatieve verschuiving van het eindmoment mee, zonder behandeling (overlijden) en met goed spel (stabiliseren): B1 keek alleen naar de eerste 15 minuten en B2 haalde zonder kanteling bijna nooit de drempel (V6 `order.delay_oxygen_s`: stabiliseren +68 %, effect 2 %). Dat is de doorlopende vorm van de afloop (keuze 1a). Het effect op B2 is de verschuiving gedeeld door de B2 *zonder* behandeling van dezelfde patiënt, niet door die van goed spel: in V6 is die laatste 0,006 en kreeg `o2.shunt_base` daardoor effect 72 (rooktest). | "meetmaten per casus uit de stabilisatievoorwaarden" | bestaat niet |
| S2 | **Volledige screening.** Per casus elke opgeloste registerwaarde met een bereik (onder- < bovengrens) en de ernst van het beloop, op beide grenzen, onbehandeld en goed. Het bestand bevat per waarde de onafgeronde B1, B2 en de afloop (les 18), of de foutmelding van het model. Geen waarde ontbreekt. | "screening dekt elke waarde met een bereik" | bestaat niet |
| S3 | **Exact herhaalbaar en vers** (les 7, 8). Het bestand noemt engineversie, casusversies, een vingerafdruk van het register en de commit. `--controle` rekent alles opnieuw, meldt bij een verschil de plek en stopt met foutcode 1; geprobeerd met één gewijzigde waarde. De test rekent per casus de gekozen waarden en twee waarden zonder effect opnieuw en vergelijkt exact; hij faalt als engineversie, casusversie of register niet meer kloppen met het bestand (dan opnieuw draaien). | "steekproef gelijk aan het bestand", "bestand hoort bij dit model" | bestaat niet |
| S4 | **De analyse ziet een effect en ziet geen effect** (les 6). In V2 is `peri.vref_ml_kg` bepalend; een waarde die V2 niet gebruikt (`drug.milrinon.contractility.ec50`) heeft exact nul effect op B1, B2 en B3. Mutatieproef bij de eigen controle: de drempel van 10 % naar 100 %, B1 weggelaten, de ernst weggelaten; elke test die erop rust wordt rood. | "bekend effect en bekend nul-effect" | proef: klopt |
| S5 | **Bevestigd over patiënten.** *Bij het bouwen verfijnd:* de kandidaten zijn de bepalende waarden uit de screening plus altijd de variatielijst van de casus (zonder gemeten startwaarden), omdat een kanswaarde als de schokkans bij de standaardpatiënt nul kan geven. Elke kandidaat is ook doorgerekend bij de 12 vaste patiëntnummers (13 uitkomsten per grens). Een waarde is bepalend als de mediaan van het effect over de 13 ≥ 10 % is of de afloop bij ten minste 3 van de 13 kantelt. In V8 krijgen de schokkans en de afname daarvan zo een eigen uitkomst, niet nul door één trekking. | "kandidaten over 13 patiëntnummers" | bestaat niet |
| S6 | **De paar verklaren het beloop.** Per casus 200 gezamenlijke trekkingen (uniform binnen het bereik) van alle kandidaten. Een lineair model op de gekozen waarden (gestandaardiseerd) verklaart per meetmaat ten minste 70 % van de variantie (R²). Haalt een casus dat niet met zes, dan staat er "geen klein aantal waarden bepaalt dit beloop", met de R²; dat wordt niet verborgen. Trekkingen die het model weigert, worden geteld en gemeld. | "R² per casus en het label passen bij de regel" | bestaat niet |
| S7 | **De keuze per casus.** *Bij het bouwen verfijnd (tussenresultaat V4):* gerangschikt naar een gewicht, het mediaan effect waarbij een kantelende afloop telt als ten minste 100 % (in V4 kantelt goed spel bij alle 13 patiënten door het dobutamine-effect, terwijl het mediaan effect 6 % is); en "gemeten startwaarde" is een waarde die de casus zet én die het register meetbaar noemt (`measurable`), zodat `o2.vo2_per_kg` en `o2.shunt_base` meedoen. Hooguit zes waarden; elk id bestaat in het register, is `placeholder`, is geen gemeten startwaarde en heeft een soort (modelwaarde, proces- of teamtijd, veiligheids- of geldigheidsgrens). Per waarde: wat lager en hoger met het beloop doet, in woorden uit de meting. | "keuze per casus volgt de regels" | bestaat niet |
| S8 | **Rapport.** `docs/kalibratie/R6bA4-gevoeligheid.md` is gegenereerd uit het JSON-bestand (de test genereert opnieuw en vergelijkt). Het zegt bovenaan dat het de gevoeligheid van het model toont binnen placeholderbereiken, geen klinische waarheid. Per casus: de keuze, R², de kantelingen, de fouten aan de rand met de reden, en de niet-fysiologische bepalers apart. `docs/sensitivity.md` verwijst ernaar. | "rapport gelijk aan de gegenereerde tekst" | bestaat niet |
| S9 | **Dekking van de vragenlijst.** Per kalibratievraag van R6-1: noemt `informeert` een gekozen waarde van V2 of V7? Per gekozen waarde van V2 en V7: welke vraag dekt haar, of "geen". De tabel komt uit de bestanden. Voor de negen andere casussen per gekozen waarde één conceptregel: wat een clinicus kan inschatten (richting, grootteorde, tijd), alleen in het rapport. | "dekkingstabel uit de bestanden" | bestaat niet |
| S9b | **Nieuwe vragenlijst R6-2** (keuze 2b). Een nieuw bestand `content/kalibratie/R6-vragen-v2.json` met `vervangt` en `reden`; R6-1 blijft ongewijzigd staan en is gemarkeerd als vervangen. Elke gekozen waarde van V2 en V7 van de soort modelwaarde of proces- of teamtijd wordt door ten minste één kalibratievraag gedekt. Elke kalibratievraag dekt ten minste één gekozen waarde, of staat erin met een reden in het bestand (bijvoorbeeld B4 over `coag.temp_loss_per_c`, dat in de proef nauwelijks telt). De zeven toetsvragen zijn letterlijk gelijk aan R6-1. Elke vraag heeft een modeltegenhanger die het model kan uitrekenen. *Bij het bouwen aangescherpt:* een vraag dekt een waarde pas als haar modelantwoord ook echt verschuift (ten minste 10 % van het antwoord) tussen de onder- en bovengrens van die waarde; een naam in `informeert` alleen is niet genoeg. *Na de tegenlezing (T3, T5):* gemeten als de grootste afwijking van het antwoord bij de registerwaarde, over de grenzen waarbij de casus niet al voorbij het moment van de vraag begint (in V2 begint de casus bij `peri.vref_ml_kg` 1,2 en `peri.p0` 2 al onder MAP 60); en elke kalibratievraag moet zo reageren op een gekozen waarde die ze noemt. | "R6-2 dekt de gekozen waarden van V2 en V7", "toetsvragen gelijk aan R6-1"; bestaand `content/test/ronde6.test.ts` | bestaat niet |
| S9c | **Vastlegging v3, vóór iemand invult.** Een nieuwe voorspelling `docs/kalibratie/R6-modelvoorspelling-v3.json` voor R6-2, met vingerafdruk, datum, commit en `vervangt`/`reden`; v1 en v2 blijven ongewijzigd (hun vingerafdrukken in de bestaande test). `R6-vooraf-vastgelegd.md` krijgt een deel "Opnieuw vastgelegd (v3)" met wat er veranderde en een verschillentabel per vraag, gegenereerd uit de bestanden (les 18). De test eist dat het model nu v3 voorspelt. Wat het model bij de toetsvragen voorspelt, is gelijk aan v2 (het model verandert niet). | `content/test/ronde6.test.ts` uitgebreid; "toetsvoorspelling gelijk aan v2" | bestaat niet |
| S10 | **Variatielijsten** (keuze 3a). Per casus: bepalend en in de lijst, alleen in de lijst, alleen bepalend. Uit de bestanden; de lijsten veranderen niet. | "vergelijking met de variatielijsten" | bestaat niet |
| S11 | **Het model verandert niet.** De nulmeting r6bA3 is identiek (`r6bA1_nulmeting.ts --naam r6bA3 --controle`); `ENGINE_VERSION` blijft 0.6.0; geen wijziging in `packages/*/src` of `content/scenarios`. | bestaand `content/test/r6bA3.test.ts` en de engine-nulmetingstest | slaagt (bewaakt) |
| S12 | **Klaar volgens de werkafspraken.** `pnpm check` groen; aannames vanaf A423, vragen vanaf V314 (niet A450–A469 en V350–V359, dat blok is van 8c); verslag met rekentijd en aantallen uit deze sessie (les 14); werkstand; tegenlezing vóór de PR. | CI | – |
| S13 | **Lijst voor 6b-A.5** (keuze 4c). Het rapport noemt per casus de bevindingen aan de rand, elk met de meting: goed spel dat niet meer stabiliseert (welke waarde, welke grens, wat er gebeurt), geldigheidsgrenzen die het beloop sturen, en startdrukken die het model aan de rand weigert. Dat is de invoer voor de criteria van 6b-A.5; in 6b-A.4 verandert er niets aan. | "rapport noemt de bevindingen aan de rand" | bestaat niet |

### Vooraf door experts vast te leggen

Niets houdt het bouwen tegen: de analyse verandert geen waarde. De nieuwe vragenlijst R6-2 schrijf ik in eigen
woorden; een clinicus leest haar na vóór ze wordt uitgezet (dat was al zo voor R6-1). Nieuwe vragen:
- **V314** De analyse is zo goed als de registerbereiken. Zijn de bereiken van de gekozen waarden per casus redelijk
  voor een patiënt na hartchirurgie (bijvoorbeeld `peri.vref_ml_kg`, `o2.shunt_base`, `rhythm.avb_escape_rate`)?
- **V315** Proces- en teamtijden die het beloop bepalen (`order.delay_oxygen_s`, `reexpl.open_s`): wie op de
  afdeling kan die inschatten, en horen ze in dezelfde vragenlijst?
- **V316** Een geldigheidsgrens die het beloop stuurt (`safety.res_rel_max` in K1): hoe hoog kan de PVR bij een
  pulmonale hypertensieve crisis worden ten opzichte van de uitgangswaarde?

### Beslispunten 6b-A.4

Besloten op 1 december 2026: 1a, 2b en 3a. Bij 4 wilde de gebruiker het liefst nu oplossen, maar vond na de
kalibratie ook goed; de bouwer koos een derde weg (4c): een eigen subdoel 6b-A.5 direct na 6b-A.4. Zie onder punt 4.

1. **Wat "het beloop" is.**
   - a. Doorlopende maten uit de casus zelf (B1: de kernwaarde zonder behandeling; B2: hoe ver goed spel van stabiel
     blijft) plus de afloop (B3).
   - b. Alleen de afloop en het moment van overlijden of stabiliseren, zoals in de proef.

   *Voorstel:* a. De proef laat zien dat b in K6, V3 en K7 geen rangorde geeft. *Niets gekozen:* a.
2. **De vragenlijst.** De tijdpadregel zegt "de vragenlijst gaat alleen daarover", maar R6-1 is vooraf vastgelegd
   (vingerafdruk, v2) en je koos "nu niet uitzetten".
   - a. R6-1 blijft zoals hij is. 6b-A.4 levert een dekkingstabel voor V2 en V7 en een conceptlijst voor de andere
     casussen. Een volgende vragenlijst voor de andere casussen wordt een eigen subdoel.
   - b. R6-1 nu aanpassen aan de uitkomst, met een nieuwe vastlegging v3.

   *Voorstel:* a. V2 en V7 zijn in de proef al goed gedekt, en een derde vastlegging hoort pas als de analyse af is. *Niets
   gekozen:* a.
3. **Variatielijsten van ronde 6.**
   - a. Nu niet aanpassen; alleen het verschil melden (S10).
   - b. Aanpassen aan de uitkomst. Dan verandert elk patiëntnummer van de geraakte casussen, komt er een nieuwe
     nulmeting, en raakt het bij V2 en V7 de spreiding die 6b-B uit de vragenlijst wil halen.

   *Voorstel:* a; b past na 6b-B. *Niets gekozen:* a.
4. **De bevindingen aan de rand** (goed spel dat in V1, V4 en V6 kantelt; de veiligheidsgrens in K1; startdrukken die
   los niet kunnen).
   - a. Melden als aanname en vraag (V314–V316), niets aanpassen in dit subdoel.
   - b. In dit subdoel ook de goede voorbeeldruns robuuster maken en de startdrukken samen laten bewegen.

   *Voorstel:* a. b verandert voorbeeldruns en dus de nulmeting, en hoort bij de kalibratie. *Niets gekozen:* a.
   - c. *(gekozen)* Een eigen subdoel **6b-A.5**, direct na 6b-A.4, met de lijst uit S13 als invoer: de goede
     voorbeeldruns robuust over de registerbereiken, een besluit over de geldigheidsgrens in K1, en startdrukken die
     samen bewegen. Waarom niet na de kalibratie: die wacht op ingevulde vragenlijsten en kan lang duren, en een
     voorbeeldrun die aan de rand faalt maakt ook de kalibratie minder betrouwbaar. Waarom niet in 6b-A.4: dan
     verandert de nulmeting midden in de analyse, en de analyse moet opnieuw.
