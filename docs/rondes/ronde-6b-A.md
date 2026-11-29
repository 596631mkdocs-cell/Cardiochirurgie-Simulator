# Ronde 6b-A — Wat van de kalibratie zonder vragenlijst kan (IC-spoor)

Deze ronde bestaat uit vier subdoelen (`docs/tijdpad-R2.md`, stap 2). Dit bestand bevat nu alleen **6b-A.1**. De
subdoelen 6b-A.2 tot en met 6b-A.4 komen hieronder als 6b-A.1 samengevoegd is.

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
