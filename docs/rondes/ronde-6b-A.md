# Ronde 6b-A — Wat van de kalibratie zonder vragenlijst kan (IC-spoor)

Deze ronde bestaat uit vier subdoelen (`docs/tijdpad-R2.md`, stap 2). Dit bestand bevat **6b-A.1** (gebouwd, PR #5
wacht op review) en **6b-A.2** (gebouwd bovenop PR #5, eigen PR). 6b-A.3 en 6b-A.4 volgen.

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
