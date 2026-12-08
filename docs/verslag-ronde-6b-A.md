# Verslag ronde 6b-A (IC-spoor)

Ronde 6b-A bestaat uit vier subdoelen (`docs/tijdpad-R2.md`, stap 2). Dit verslag groeit per subdoel.

## 6b-A.1 — Modelcoëfficiënten uit de engine naar het register

Doel: geen klinisch of fysiologisch getal meer in `packages/physio-engine/src`, en het gedrag exact gelijk.
Acceptatiecriteria M1–M8 en de beslispunten staan in `docs/rondes/ronde-6b-A.md`. De gebruiker koos alle zes
voorstellen, met twee aanvullingen: geen verzonnen bron (overal "eigen modelkeuze, geen bron gecontroleerd",
vertrouwen laag) en een melding van de omvang van de nulmeting.

### Wat er veranderde

- **Nulmeting (M1).** De eerste nulmeting stond in een eigen commit (53db1f2), vóór elke wijziging in de engine. Na de
  review (B2, B3) is ze opnieuw gemaakt met een exact harnas, op de modelcode van `main` (a7719c7) in een aparte
  worktree, en twee keer gelijk bevonden. `scripts/dev/r6bA1_nulmeting.ts` legt twee bestanden vast:
  - `content/test/reference/r6bA1-nulmeting.json` (**126 kB**, waarvan 22 kB runlogs). Per casus (11), patiëntnummer
    (0 en de 12 vaste nummers van ronde 6) en spel (zonder behandeling, goede en schadelijke voorbeeldrun) worden drie
    waarden vastgelegd, voor 429 runs:
    - de uitkomsthash van de runner;
    - een eind-vingerafdruk: een SHA-256 over de uitkomsthash, de volledige eindsnapshot, alle uitslagen (lab, echo,
      onderzoek), het hele logboek (met alarmmeldingen en onderzoekstekst) en de eindstatus;
    - een vingerafdruk die daarbij ook de monitorweergave en de alarmtoestand van **elke stap** bevat.

    Niet vastgelegd is wat het scherm daaruit tekent: curven en opmaak. Verder bevat het bestand de 33 runlogs van de
    standaardpatiënt, met een vaste aanmaaktijd, voor een echte replay.
  - `packages/physio-engine/test/reference/r6bA1-nulmeting.json` (**103 kB**). 86 enginecases:
    - de **negen** vaste referentiecases, elk op hun eigen populatie, op L1–L5;
    - rust voor elk van de vijf populaties op L1–L5;
    - acht L5-cases op volwassene en zuigeling: VF met reanimatie en ECMO, VA-ECMO bij behouden pols (C1, toegevoegd
      na de review), AF met 160 en 90 per minuut, rocuronium bij spontane ademhaling (apneu en daarna een ischemische
      stilstand), pompfalen, en nabloeding met resternotomie en met re-exploratie.

    Elke case wordt seconde voor seconde gedraaid.
- **Exacte getallen (B3).** Alles wordt geserialiseerd met `packages/physio-engine/test/exact.ts`. Een eindig getal
  (behalve −0) staat er zoals JSON het schrijft; dat leest bit voor bit terug. NaN, +Infinity, −Infinity en −0 krijgen
  elk een eigen markering. Gewoon JSON maakte van NaN en Infinity allebei `null` en van −0 een 0.
- **Omvang.** Elke enginecase bewaart een SHA-256 over **elke snapshot, vanaf t = 0 en na elke stap**. Alleen de
  **30** L5-cases bewaren ook de volledige eindsnapshot (eerst stond hier 23; het waren er 28, nu met de ECMO-case 30).
  De hash dekt elk veld van elke stap, en de eindsnapshots op L5 laten bij een verschil zien waar het zit.
- **27 parameters in het register** voor de coëfficiënten C1–C17 uit het rondebestand. Ze staan in `advanced.json`,
  `hemodynamics.json`, `alarms-safety.json`, `monitor-lab.json` en `results.json`, alleen als toevoeging. Elke parameter
  heeft de oude waarde, een bereik, `placeholder`, vertrouwen laag, de bron "Eigen modelkeuze, geen bron
  gecontroleerd" en in de notitie waar het getal stond. C4 (ballonbeademing) en C6 (bradycardiegrens bij kinderen) zijn
  niet aan ERC toegeschreven: nog niet nagelezen (V300, V301).
- **Engine.** `model.ts`, `measurement.ts`, `exam.ts`, `params.ts` en `advanced-params.ts` lezen de waarden nu via
  `readModelParams`, `readAdvancedParams` en `readMonitorParams`. De rekenvorm is gelijk gebleven (zelfde bewerkingen
  in dezelfde volgorde; `pp / 3` werd `pp / verhouding`). Daardoor blijft alles bit voor bit gelijk. Wat structureel
  is, kreeg een naam met uitleg: `TRIANGLE_MEAN` en `PAO2_GUESS_FRACTION`. (`ECMO_OFF_LPM` stond hier ook; die ging na de
  review naar het register als C18.) De gedeelde drempel voor
  verstopte drains (onderzoek en bevindingen) is nu één parameter.
- **Brontekstcontrole (M4).** `packages/physio-engine/test/source-numbers.ts` loopt de syntaxboom van TypeScript af.
  Elk getal behalve 0 en 1 moet in `packages/physio-engine/test/structural-numbers.ts` staan, met bestand, expressie,
  aantal en reden (eenheid, numeriek, wiskunde, weergave, pseudotoeval). Een nieuw getal valt op. Een bekend getal in
  een nieuwe expressie valt ook op, bijvoorbeeld `hr < 60` naast de toegestane `60 / rr`. De lintregel is niet
  aangepast (beslispunt 3).
- **Zichtbaar (M7).** De parameters staan in het registerscherm. A400–A408 beschrijven elke parameter, V300–V302 zijn
  de vragen aan experts. `ENGINE_VERSION` blijft 0.4.0 (beslispunt 4).

### Tests

| | Test | Uitkomst |
| --- | --- | --- |
| M1 | `content/test/r6bA1.test.ts` "nulmeting bevat …"; de nulmeting is gemaakt op `main` a7719c7 (het veld `commit` in beide bestanden), dus op de code van vóór de migratie | groen |
| M2 | idem, 143 tests (per casus en nummer): uitkomsthash, eind-vingerafdruk en vingerafdruk met de monitorweergave van elke stap; plus 33 replays van opgeslagen runlogs (`replay()`, vergeleken op de eind-vingerafdruk) | groen, exact. Proef: `display.hr` +17 na stap 1 in V1 maakt V1 nr. 0 rood |
| M3 | `packages/physio-engine/test/r6bA1.test.ts`, 86 cases, exact vanaf t = 0; `l1.test.ts`, `l2l3.test.ts` en de modelvoorspelling R6 ongewijzigd | groen, exact. Proef: `vpul` NaN → +Infinity maakt de vier cases zonder pols rood |
| M4 | idem, "geen getal buiten de allowlist", "elke regel komt nog voor" en een proef met ingevoegde getallen | groen |
| M5 | idem, 31 ids (C1–C21) als placeholder met de afgesproken bron; zonder de parameter weigert de engine te starten | groen |
| M6 | idem, één test per C-nummer: de richting van het effect | groen |
| M7 | e2e "registerscherm toont ecmo.cvp_drain_fraction als placeholder"; "elke nieuwe parameter in een aanname" | groen |
| M8 | `pnpm test` (806 tests), `pnpm lint`, `pnpm typecheck`, `pnpm build`, e2e 241/241 | groen |

### Eigen controle

- De eerste versie van dit verslag zei hier dat de controle "gelijk" gaf. Dat klopte niet: de review (B2) liet zien
  dat de controle bij de runs "niet gelijk" meldde, alleen door de kloktijd `created` van de runlogs, en toch exitcode 0
  gaf. Nu: twee runs op dezelfde code geven beide "gelijk" (exit 0); een gewijzigde actie of hash geeft de plek en
  exit 1.
- Bij het opzetten van M6 raakten drie proeven hun pad niet. Ze zijn aangepast, niet de verwachting:
  - de ECMO start pas na de opzettijd uit het register (2400 s), dus de proef draait langer;
  - een hypoxische stilstand is altijd PEA, ongeacht de vullingsdrempel, dus C5 gebruikt een stilstand door
    vaatverwijding (VF bij een hoge CVD);
  - bij C13 moet de ondergrens boven de diastolefractie bij beide frequenties liggen om effect te hebben.
- Vitest meldde bij de 429 runs een RPC-timeout van de worker, terwijl alle tests slaagden. Kleine tests per casus en
  nummer, met een macrotaak ertussen, lossen dat op.
- De testrun duurt ongeveer 75 s langer (de nulmeting van de scenario's).

### Wat nog niet klopt

- ~~De kwadratische vorm van het polsdeficit bij AF staat in de allowlist.~~ Na de review (B4) staat de exponent in het
  register (`rhythm.af_deficit_exponent`). `**` met een variabele exponent is bit voor bit gelijk aan `** 2`; de exacte
  nulmeting bewijst dat voor de AF-cases.
- Andere ondergrenzen met het getal 1 (`Math.max(1, …)` in een noemer: hartfrequentie, MAP in de PAP-verhouding,
  bolusduur) blijven numerieke bewaking tegen delen door nul. Ze worden pas zichtbaar bij waarden die het model niet
  bereikt (een frequentie of druk onder 1). De scanner negeert 0 en 1 bewust.
- `vent.apnea_default_s` is een vaste aangenomen apneuduur, geen tijd die meeloopt (A405). Dat is modelgedrag om te
  herzien, niet in dit subdoel.
- **Inventaris buiten de engine (beslispunt 5, niet verplaatst).** Met dezelfde scanner gevonden, als kandidaat voor
  een later subdoel:
  - `packages/scenario`: 67 getallen. De meeste zijn eenheden, hashconstanten of opmaak. Kandidaten:
    `match.ts:79` (standaard maximale temperatuur 40), `runner.ts:464` (`MAX_FRACTION = 0.95`), `runner.ts:479` (de
    gewichten van co-assistent 0,5 en specialist 1,5) en `schema.ts:34–35` (FiO2 ten minste 0,21, een natuurconstante).
  - `packages/scoring`: 33 getallen. Dit zijn vooral de weging en de puntentelling van de score (`score.ts:13–16`,
    `score.ts:299–300`) en de vensters van de debrief (`DECISION_SPAN_S = 180`, `DECISION_MAX_ACTIONS = 6`,
    `TYPICAL_POSITION = 0.2`). Dat zijn didactische keuzes, geen fysiologie. Of ze naar het register moeten, is een
    vraag voor de gebruiker.

### Review R6b-A.1 verwerkt (issue #7)

| | Bevinding | Herstel | Commit |
| --- | --- | --- | --- |
| B1 | Deler 0 gaf NaN en −Infinity in de longslagaderdrukken | `arrest.cpr_pp_systemic_to_pa` en `rhythm.af_deficit_ref_rate` moeten positief zijn; anders een fout bij de start, met het id | a4389e1 |
| B2 | Controle meldde een verschil op dezelfde code, met exitcode 0 | Vaste aanmaaktijd; vergelijking zonder alleen commit en aanmaaktijd; elk verschil met plek, dan exit 1 | fb90c04 |
| B3 | JSON verloor NaN, ±Infinity en −0; hash begon na stap 1 | Exacte codering, hash vanaf t = 0, nulmeting opnieuw gemaakt op `main` a7719c7 | fb90c04 |
| B4 | Vier modelkeuzes buiten C1–C17 | Alle vier naar het register (C18–C21), A414–A417, V306–V307 | 089eeeb |
| B5 | Scanner miste constante berekeningen en submappen | Constante uitdrukkingen tellen als hun uitkomst, ook `Number('…')`; recursief | 7d868ea |
| B6 | C5 en C6 met extreme invoer | Paren binnen het bereik; C4 ook op de PaCO2 | 58642cd |
| B7 | Inventaris noemde ERC bij C4 en C6 | Bronstatus gelijk aan het register; test | f56ae75 |
## 6b-A.2 — De vier afwijkende effecten

Doel: vier effecten die klinisch de verkeerde kant op vielen, krijgen de goede richting en een redelijke grootte.
Wat niet geraakt wordt, blijft bit voor bit gelijk. Besloten: 1a (V7 warmt passief op, de voorspelling wordt opnieuw
vastgelegd; de vragenlijst is nog niet uitgezet), 2a (Wenckebach en 2:1) en 3a (bouwen bovenop PR #5; de PR van 6b-A.2
heeft de branch van 6b-A.1 als basis). De tests (N1–N9) zijn eerst geschreven en faalden op de oude code; daarna kwam
de code.

### Wat er veranderde

- **Amiodaron in sinusritme (V51).** Er is een nieuw effectdoel `sinus_rate`, dat alleen de sinusknoop raakt. Na
  5 mg/kg ligt de frequentie na 15 minuten ongeveer 9 % lager (volwassene 75 → 68/min, kind 95 → 87/min). De MAP daalt
  3 mmHg, zoals voorheen. Bij AF en JET blijft het bestaande effect precies gelijk, omdat de gewone frequentiefactor
  niet verandert. In het voorschrijfpaneel ("Wat het model doet") en in de reanimatiedialoog staat dat het effect op de
  AV-geleiding niet gemodelleerd is.
- **Adrenalinebolus bij de zuigeling (V52).** Een aparte, kleinere grens voor de vertragende kant van de reflex
  (`baro.a_hr_down`: neonaat 0,2, zuigeling 0,25; versnellen blijft 0,35 en 0,4). In K6 (DDD 100, met adrenaline,
  milrinon en morfine) gaf de bolus eerst −4/min na een minuut. Nu: +9/min na 10 s, +6/min na 30 s, +10/min na 60 s en
  +12/min na 120 s, bij een MAP die 13–18 mmHg hoger ligt. Bij kind en volwassene zijn beide grenzen gelijk, dus daar
  verandert niets.
- **Afwijking van het plan.** Ik had gekozen voor een tragere reflex (`baro.tau_hr`). De proef in K6 liet zien dat dat
  de daling alleen in de tijd verschuift: met τ = 20, 30, 45 of 60 s komt de daling later, maar tussen 60 en 200 s ligt
  de frequentie nog steeds rond of onder die zonder bolus. De werkelijke oorzaak is de grootte. De reflex mocht het hart
  met 40 % vertragen, terwijl een bolus bovenop een lopende adrenaline-infusie vooral de druk verhoogt: het effect op
  de frequentie zit dan al dicht bij zijn maximum. Een tweede verklaring, en die hield stand in de tests. Een
  modelwissel was niet nodig.
- **DDD boven de bovengrens (V53).** Tot de bovengrens volgt DDD de sinus 1:1, zoals voorheen. Tussen de bovengrens en
  het 2:1-punt (60000 gedeeld door `pacing.ddd_tarp_ms`) blijft de kamer op de bovengrens en verdwijnt de
  atriumbijdrage geleidelijk (pacemaker-Wenckebach, als gemiddelde). Vanaf het 2:1-punt is de kamerfrequentie de helft
  van de sinusfrequentie. Bij de zuigeling: bovengrens 190, 2:1 vanaf 222/min, dan bijvoorbeeld 223 → 112/min. De
  snapshot krijgt het veld `pacingBlock` alleen als het optreedt, zodat andere snapshots gelijk blijven. Het ECG-verslag
  noemt het blok in de uitleg.
- **Passief opwarmen in V7 (V76).** V7 warmt op met 0,5 °C per uur (`temp.passive_rewarm_c_per_h`) van 35,6 tot
  36,8 °C (`passiveRewarmToC` in de casus, V7 versie 0.9.0). Een opwarm- of koelhandeling vervangt de helling. Andere
  casussen hebben het veld niet.
- `ENGINE_VERSION` 0.5.0. Nieuwe nulmeting `r6bA2` (zelfde script, `--naam r6bA2`). De tests van 6b-A.1 (M2, M3)
  vergelijken nu daartegen; M1 controleert nog de eerste nulmeting.
- Aannames A409–A413, vragen V303–V305. Zes nieuwe registerwaarden, alle `placeholder`, vertrouwen laag, bron "Eigen
  modelkeuze, geen bron gecontroleerd". Ik heb geen publicatie nagelezen die de grootte onderbouwt; de tests toetsen de
  richting en een bandbreedte die ik zelf koos (amiodaron 5–15 %).

### De nieuwe vastlegging van de voorspelling (N6)

- **Oorzaak gecontroleerd.** Met passief opwarmen uitgezet geeft het huidige model voor alle 24 vragen exact de eerste
  vastlegging. De verschillen komen dus alleen van passief opwarmen.
- **Wat veranderde.** A1–A12 (V2) zijn gelijk. Van de nabloedingsvragen veranderen er **acht**, alle klein (eerder
  stond hier zeven; B5 viel weg in de afronding, review R6b-A.2, B6):
  - B1–B3 ongeveer −0,5 procentpunt;
  - B4 +0,02 procentpunt;
  - B7 −0,001 ×10⁹/L;
  - de toetsvragen B5 (+0,0000017 mL/u), B10 (−0,02 mmHg) en B11 (+0,04/min).

  De tabel in `docs/kalibratie/R6-vooraf-vastgelegd.md` is nu gegenereerd uit de bestanden
  (`scripts/dev/kalibratie_verschil.ts`), met de onafgeronde waarden en het afgeronde verschil apart.
- **Het protocol is niet aangepast.** Het model draait de casus zoals de leerling die krijgt, dus passief opwarmen telt
  mee, ook bij "alleen protamine". De vragenlijst zelf (`R6-vragen.json`) is niet veranderd: zelfde vingerafdruk.
- **Nieuw bestand.** `docs/kalibratie/R6-modelvoorspelling-v2.json`, vingerafdruk `3e64c69d…c242bd`, berekend op
  commit `514dee0` (de code van 6b-A.2, vóór dit bestand), met de velden `vervangt` en `reden`.
- **Als vervangen gemarkeerd.** In `docs/kalibratie/R6-vooraf-vastgelegd.md`, tabel "Wat vastligt", staat de rij van
  de eerste vastlegging (`R6-modelvoorspelling.json`, vingerafdruk `c26533fc…394c27`, 25 november 2026) nu als
  "**Vervangen** op 28 november 2026 door v2; ongewijzigd bewaard". Het bestand zelf is niet veranderd: de test
  controleert zijn vingerafdruk. De alinea over het model noemt beide vastleggingen, en er is een nieuwe sectie
  "Opnieuw vastgelegd op 28 november 2026 (v2)" met de reden en de controle.
- **Overschrijven kan niet meer.** `scripts/dev/kalibratie_voorspel.ts` schrijft alleen nog v2.

### Tests

| | Test | Uitkomst |
| --- | --- | --- |
| N1 | `packages/physio-engine/test/r6bA2.test.ts`; `content/test/ronde4.test.ts` (amiodaron `hr: -1`) | groen |
| N2 | e2e "amiodaron: AV-geleiding niet gemodelleerd" | groen |
| N3 | `packages/physio-engine/test/r6bA2.test.ts`; in ronde 4 vervalt `ADULT_ONLY` (de bolus versnelt bij elke leeftijd) | groen; de proef met de infusies van K6 faalde op de oude code |
| N4 | `packages/physio-engine/test/r6bA2.test.ts`; de test van ronde 4 "DDD volgt niet boven de bovengrens" is bewust aangepast (Wenckebach net boven de grens, 2:1 ver erboven) | groen |
| N5 | `content/test/r6bA2.test.ts` | groen |
| N6 | `content/test/ronde6.test.ts` (G5, uitgebreid) | groen |
| N7 | `content/test/r6bA2.test.ts`, `packages/physio-engine/test/r6bA2.test.ts` | groen: 143 van de 429 runs veranderden (V5-goed 13, V7 39, K1 39, K6 13, K7 39), geen andere; 8 van de 86 enginecases (alle neonaat of zuigeling; na de rebase met de nieuwe ECMO-case bij behouden pols) |
| N8 | `content/test/ronde6.test.ts` (G2) | groen |
| N9 | `packages/physio-engine/test/r6bA2.test.ts`, `content/test/r6bA2.test.ts` | groen |
| N10 | `pnpm test` (979 tests), lint, typecheck, build, e2e 242/242 | groen |

### Eigen controle

- De nulmeting r6bA2 is twee keer gemaakt: de uitkomsten zijn gelijk. Bij het vergelijken viel op dat het veld
  `created` van een runlog de klok van het moment is. Dat was ook bevinding B2 van de review van 6b-A.1.

### Na de review van 6b-A.1: rebase en nieuwe nulmeting

- 6b-A.2 staat nu bovenop de herstelde branch van 6b-A.1 (01ed972). Conflicten zaten in het harnas, het script, de
  allowlist en het parameterbestand. Zo zijn ze opgelost:
  - het harnas en het script komen van 6b-A.1;
  - van de allowlist vervalt de regel voor de AF-macht, die nu in het register staat (B4); `hrSinus / 2` blijft;
  - het parameterbestand houdt beide reeksen toevoegingen; de bestaande parameters zijn niet veranderd.
- `pacing.ddd_tarp_ms` is nu een gecontroleerde deler, zoals B1 (60000 wordt erdoor gedeeld). De test faalde eerst.
- De nulmeting r6bA2 is opnieuw gemaakt met het exacte harnas (B2, B3) en twee keer gelijk bevonden.
- **Wat verandert:**
  - alle 429 uitkomsthashes van 6b-A.2 zijn gelijk aan die van vóór de rebase: de herstellingen van 6b-A.1 veranderen
    het gedrag van 6b-A.2 niet;
  - tegenover de nieuwe nulmeting van 6b-A.1 veranderen dezelfde 143 runs als eerst;
  - bij de engine 8 van de 86 cases. De extra is de nieuwe ECMO-case bij behouden pols bij de zuigeling; die raakt de
    reflex van de zuigeling.
- De vastlegging v2 is niet veranderd (vingerafdruk `3e64c69d…`), en het model voorspelt haar na de rebase nog exact.
  Haar `commit_basis` 514dee0 is de commit van vóór de rebase. Die blijft bereikbaar via de branch
  `bewaar/R6-vastlegging-v2-basis`; een tag kon deze sessie niet zetten.
- Bij de volwassene met de middendosis (7,5 µg/kg, een reanimatiedosis zonder stilstand) ligt de frequentie na 30 s
  maar net boven die zonder bolus. Dat gedrag is ongewijzigd ten opzichte van vóór 6b-A.2. De tests gebruiken voor de
  volwassene de lage dosis, en de bestaande test van ronde 4 (V1, gesedeerd) blijft groen.

### Wat nog niet klopt

- Wenckebach is een gemiddelde frequentie zonder slag-voor-slagpatroon. De ritmestrook tekent geen wegvallende slagen.
- De AV-geleiding blijft buiten het model (amiodaron, en ook de PQ-tijd in het algemeen).
- Passief opwarmen is een rechte helling naar een vast doel, zonder afhankelijkheid van bijvoorbeeld de
  omgevingstemperatuur of een warmtedeken.
- Alle groottes zijn eigen modelkeuze. De vragen V51–V53, V76 en V303–V305 blijven open.

### Review R6b-A.2 verwerkt (issue #14)

Elke bevinding is nagespeeld met de invoer van de reviewer en eerst als falende test geschreven.

| | Bevinding | Herstel | Commit |
| --- | --- | --- | --- |
| B1 | Het ECG bleef na herstel een 2:1-blok melden | Het veld `pacingBlock` wordt weggehaald zodra het blok voorbij is; getest over 1:1 → 2:1 → 1:1 → VVI → uit | 8ffcf29 |
| B2 | De strook tekende 1:1 en 2:1 gelijk | 2:1: een extra P-top per complex (halverwege); Wenckebach: P-toppen op hun eigen klok; onder de strook wat alleen het verslag geeft | 9e6006f |
| B3 | TARP 320 ms gaf 1:1 boven het 2:1-punt; "halveert" bij pacing op de ondergrens | Eerst de refractaire periode, dan de bovengrens; de tekst volgt de berekende verhouding; het pacingvenster toont beide grenzen | d330453 |
| B4 | N7 liet de output beslissen over vrijstelling | Vrijgestelde runs vooraf vast (K1, K7, V7, K6-goed, V5-goed), gelijk aan de lijst die verandert | 71f9cdc |
| B5 | Negatieve opwarmsnelheid sprong op t = 0 naar 36,8 °C | `temp.passive_rewarm_c_per_h` is een gecontroleerde deler | 0241b7f |
| B6 | Het verslag telde zeven gewijzigde voorspellingen | Acht (B5 ontbrak door afronding); tabel uit de bestanden gegenereerd; het schrijfscript overschrijft een vastlegging niet meer | d9e88ff |
| Bijeffect | Kleinere reflexvertraging ook buiten de bolus | Nagespeeld en vastgelegd: A418, V308, test | eab6188 |
| CI | `e2e` stopte op "scenario niet op t=0" | Race in de test (lay-outcontroles bij een lopende klok), niet door 6b-A.2 of de rebase; de test pauzeert nu meteen | 4f03471 |

De nulmeting r6bA2 is na het herstel ongewijzigd (`--controle`: gelijk, exit 0). Geen voorbeeldrun komt in een
DDD-blok; de blokpaden worden in de unittests geraakt.

### Hercontrole R6b-A.2: restpunten B2 en B3

- **Eén beslissing voor model, tekst en tekening.** `dddPacesAtLowerRate` (engine) leest uit de berekende uitkomst
  of de pacemaker in het 2:1-blok op de ondergrens pacet in plaats van elke tweede P-top te volgen. Dat is een exacte
  vergelijking: de kamerfrequentie is dan precies de ondergrens. De oude marge van 1/min in de tekst is weg.
- **B3.** Bij ondergrens 120 (TARP 270 ms): 238, 239 en 239,9/min geven "ondergrens", 240 en 241/min "halveert".
- **B2.** Bij ondergrenspacing lopen de P-toppen op strook en monitor (dezelfde generator) op hun eigen klok op de
  boezemfrequentie; de gepacete complexen staan op de ondergrens. 224/120 en 240/120 verschillen nu, en het aantal
  getelde P-toppen over 10 s past bij de boezemfrequentie (224/6 en 239/6, op één na). Bij exacte 2:1 blijft de
  tekening van 6b-A.2. Onder de strook staat dat de werkelijke koppeling tussen P-top en complex bij
  ondergrenspacing niet gemodelleerd is.
- Geen wijziging van het uitvoer- of exportformaat: de beslissing volgt uit `hr`, `atrialRate` en `pacingBlock`, die er
  al waren. Geen nieuwe aannames of vragen; de instellingen blijven V304.
- **Tegenlezing** (subagent `tegenlezer`): de monitorkoppeling was niet getest. `inputsFrom` staat nu in
  `apps/web/src/icu/monitor-inputs.ts` met een eigen test, die rood wordt als de monitor de ondergrenstoestand niet
  krijgt. De P-teltest gebruikt 224 en 230/min (bij 239 viel de oude tekening binnen de marge). De staptest toetst tegen
  de ondergrens zelf in plaats van tegen de functie. Zonder bekende boezemfrequentie claimt de tekst geen van beide.
- **Wat nog niet klopt** (niet in deze restpunten, voorgelegd als V309 en V310): bij ondergrenspacing in het 2:1-blok
  rekent het model met volledige boezembijdrage, terwijl die net daarvoor (Wenckebach) bijna weg is: een sprong van
  de slagvolumefactor gaat op het 2:1-punt van ongeveer 0,80 naar 1. En een ondergrens boven de bovengrens wordt niet bewaakt; dan kan
  Wenckebach onder de ondergrens pacen. Ook geeft de engine de ondergrenstoestand niet als veld door: tekst en tekening
  leiden haar af uit `hr`, `atrialRate` en `pacingBlock` (exact zolang `hr` na `rhythmEffect` niet meer verandert); een
  eigen veld raakt het uitvoerformaat.

## 6b-A.3 — De ademprikkel bij hypoxemie

Criteria: `docs/rondes/ronde-6b-A.md` (H1–H12). Besluiten 1b en 2a. Basis `main` e572d7c. Ontwerp door de subagent
`fysica-ontwerper` (één inzet); de getallen hieronder komen uit deze sessie.

### Wat er veranderde

- **Engine** (`model.ts`, spontane tak): onder `spont.hypoxic_threshold` schuift het teugvolume naar
  `spont.hypoxic_vt_floor` × de anatomische dode ruimte, met `exp(−h · demping / spont.hypoxic_pattern_scale)`; de
  frequentie is ademminuutvolume / teugvolume. Het ademminuutvolume zelf verandert in die stap niet. Boven de drempel
  wordt de tak niet genomen (H2 toetst dat per stap exact).
- **Register**: `spont.hypoxic_pattern_scale` (14 mmHg neonaat en zuigeling, bereik 10–20; 10 kind en volwassene, bereik
  8–14) en `spont.hypoxic_vt_floor` (1,6; 1,5–1,9; bereiken versmald na tegenlezing T2), placeholder, eigen modelkeuze. De schaal moet positief zijn, de vloer groter
  dan 1, anders een fout bij de start met het id. Bereik van `spont.hypoxic_gain` 0,01–0,035 (was 0,06), waarde 0,03.
- **V6**: een beperking erbij (de tachypneu komt alleen uit het zuurstoftekort). `ENGINE_VERSION` 0.6.0.
- **Gemeten, kamerlucht, 15 minuten atelectase 0,5** (was → nu): volwassene RR 17,6 → 41,1 bij SaO2 72 %, PaCO2 32,9 →
  38,7, teugvolume 3,9 mL/kg (uitgang 6,3); kind RR 26 → 56; zuigeling 44 → 74; neonaat 55 → 87 (SaO2 84 %).
- **V6 onbehandeld, 13 patiëntnummers**: RR boven 30 tussen t355 en t406 (SaO2 dan 83 %), RR op t600 32,4–35,8, laagste
  PaCO2 33,8–34,6, hoogste RR 60–62 vlak voor de stilstand. De gebeurtenissen van de casus vallen op dezelfde tijd als
  vóór deze ronde (H6). Onder fentanyl geen tachypneu; het PaCO2-maximum en de opioïdgebeurtenis gelijk (H5).
- **Alleen V6 verandert**: tegen r6bA2 veranderen precies de 39 V6-runs; alle andere runs en alle 86 enginecases zijn
  bit voor bit gelijk (H8). Nieuwe nulmeting r6bA3; M2 en M3 (6b-A.1) vergelijken daarmee, N7 (6b-A.2) speelt V6 niet
  meer na.

### Stabiliteit

- Testrooster H7: 4 populaties × kamerlucht en high flow (3,5 × ademminuutvolume, FiO2 1) × elke `spont.*`- en
  `co2.tau`-grens apart, atelectase 0,5, 900 s: geen omkering na 450 s, piek-piek < 0,1/min. Op `main` faalde dit bij
  neonaat, zuigeling en kind (`spont.hypoxic_gain` 0,06, kind: piek-piek 10,9/min).
- Fijne high-flowproef (504 gevallen per variant, scripts niet gecommit): bij `spont.hypoxic_gain` 0,035 geen slingeren,
  ook met schaal 8 en vloer 1,3; met `co2_gain` 0,15 één gedempte uitslinger (3 omkeringen, piek-piek 0,00); met
  `co2_gain` 0,048 alleen trage monotone aanloop. Vóór de inperking: 0,045 → 12 gevallen, 0,06 → 75 (op `main` 24).

### Tests

`packages/physio-engine/test/r6bA3.test.ts` en `content/test/r6bA3.test.ts`. Op `main` faalden er 32 (H1, H2, H4, H6,
H7, H8, H10, H11), de rest bewaakt (H3, H5, H9). Bij het bouwen bijgesteld (staat ook in het rondebestand): H2 "PaO2 59
en 61 binnen 1 %" meet een helling, geen sprong; nu "binnen 0,05 mmHg onder de drempel binnen 1 % van de oude regel".
H3 "ademminuutvolume binnen 5 % van nu" klopte niet (de CO2-prikkel verhoogt het via de hogere PaCO2); nu "gelijk aan
RR × VT en onder 2 × de uitgang".

### Eigen controle

Mutatieproef (les 6): schaal ×10 → 19 rood (H1, H6); vloer 1 × dode ruimte → 5 rood (H3); opioïddemping weg → H5 rood;
drempel 5 mmHg hoger → H2 rood; een sprong van 5 % → 2 rood (H2); geen verschuiving → 21 rood. De eerste versie van H2 en
H5 ving de laatste drie niet; aangescherpt in 5a4401a. Per les:

1. Scherm en debrief uit één boekhouding: niet van toepassing, geen nieuwe weergave.
2. Elke tijdstap: alleen de stap van 1 s getoetst (de engine draait vast op 1 s); genoemd onder "Wat nog niet klopt".
3. Grens houdt tegen: de vloer houdt het teugvolume boven de dode ruimte (H3, ≥ 1,3 ×).
4. Drempel volgt de maat: de vloer schaalt met gewicht en dode ruimte per kg.
5. Benoem de toestand: het onderzoek zegt "hulpademhalingsspieren" alleen boven de alarmgrens, ongewijzigd.
6. Test kan rood worden: gedaan, zie boven.
7. Exacte referenties: nulmeting r6bA3 met hetzelfde exacte harnas.
8. Controle die kan falen: `r6bA1_nulmeting.ts --controle` stopt met code 1 bij een verschil (r6bA2 op `main` gelijk).
9. Proeven binnen het bereik: H7 gebruikt de grenzen van het register; de proef met 0,06 was het oude bereik.
10. Scanners: niet van toepassing.
11. Deler positief: schaal > 0 en vloer > 1, fout met het id (H11).
12. Structureel of modelkeuze: de vloer en de schaal staan in het register; alleen "groter dan 1 dode ruimte" is een
    benoemde structurele constante.
13. Geen bron zonder nalezen: beide waarden "eigen modelkeuze, geen bron gecontroleerd".
14. Getallen uit de uitvoer: dit verslag komt uit de probes en tests van deze sessie.
15. Toestand die eindigt: met zuurstof daalt de frequentie weer (H4).
16. Twee grenzen, beide kanten: drempel en vloer apart getoetst; de combinatie van registergrenzen alleen in de fijne
    high-flowproef (zes combinaties), niet in de test.
17. Wat mag veranderen ligt vooraf vast: V6 op casus, vóór het bouwen (inclusief nr. 874 schadelijk, PaO2 59,55).
18. Verschillen op onafgeronde waarden: niet van toepassing (geen vastlegging geraakt; V6 zit niet in de vragenlijst).
19. End-to-end racet niet: geen e2e-wijziging.

### Wat nog niet klopt

- De grootte per leeftijd is een placeholder (V311); de neonaat reageert al bij SaO2 92 %, omdat de drempel op PaO2 staat.
- Tachypneu door de stijve long, ademarbeid en uitputting, gaspen en de stijging van de hartfrequentie bij hypoxemie
  ontbreken (A421, V312). Vlak voor de stilstand ademt V6 nog 60/min.
- H7 toetst elke registergrens apart; combinaties alleen in een proef. Alleen de stap van 1 s.

### Tegenlezing (subagent `tegenlezer`, op 4b1b69b)

- **T1 (belangrijk) verwerkt.** De debrief van V6 zei dat de PaCO2 daalt en noemde "lage PaO2 met een lage PaCO2"; het
  model houdt de PaCO2 nu eerst normaal (op t600 binnen 3 mmHg van de uitgang, laagste vóór de stilstand 33,8–34,6).
  De drie teksten (samenvatting, leerpunt, uitleg bij het bloedgas) zeggen nu "normale of lage PaCO2"; test
  "wat V6 over de PaCO2 zegt, past bij het model" (tekst en gedrag, 13 nummers). Of het model juist een lage PaCO2 moet
  geven, is een klinische vraag (V313) en een beslispunt voor de gebruiker.
- **T2 (belangrijk) verwerkt.** In de bereiken verdween het mechanisme (vloer 2,2 boven het teugvolume in rust van
  neonaat en zuigeling) of werd het extreem (vloer 1,3 en schaal 8: neonaat 154/min, PaCO2 45). Bereiken versmald;
  test "het mechanisme blijft werken binnen de registerbereiken" (elke hoek: RR ≥ 1,3 ×, PaCO2 30–42), eerst rood (4).
  Combinatie met `co2.vd_anat_per_kg` 3,0 blijft zwakker (neonaat 1,17 ×): A422.
- **T3 (klein) verwerkt.** De H7-test is smaller dan de tekst van het criterium; het rondebestand zegt dat nu. Het volle
  rooster van de tegenlezer (5+ apparaten, drie atelectasegraden, 1500 s) gaf geen slingeren.
- **T4 (klein) verwerkt.** Het onderzoek wordt nu bij alle 13 nummers getoetst; H2 noemt atelectase 0,15.
- **T5 (klein) verwerkt.** V311 zei 75 % bij 41/min; gemeten 72 %.
- Mutatieproeven van de tegenlezer (H1, H2 twee, H5, H7, H11 twee): alle rood. Tijdstap 0,25–2 s: zelfde eindtoestand.


### Review R6b-A.3 verwerkt (issue #34)

Herstel op een eigen branch vanaf `main` (4d370a7); de code van 6b-A.3 was al samengevoegd. Elke bevinding eerst als
falende test.

- **B1 verwerkt.** Nagespeeld: patiënt 0, onbehandeld op t600 AF 34,7 en PaCO2 38,0; met fentanyl AF 12,4 en PaCO2 45,3
  (piek 46,2). De samenvatting zei voor beide "een hoge PaCO2 past niet bij dit beeld". Nu beschrijft ze het beloop
  zonder behandeling en zegt ze dat een opioïd of sedativum de PaCO2 wel laat stijgen. Test op de gegenereerde debrief
  voor beide paden (`content/test/r6bA3-review.test.ts`).
- **B2 verwerkt.** Nagespeeld: na omschakelen naar high flow wisselt de AF van de neonaat bij `spont.hypoxic_gain`
  0,035 elke seconde, ook na een uur. Oorzaak en proeven in A429; bereik 0,01–0,03. Nieuwe test in H7: omschakelen op
  t=0, vensters 701–900 en 3401–3600 s, alle `spont.*`- en `co2.tau`-grenzen, vier leeftijden.
- **B3 verwerkt.** Nagespeeld: VT 18,47 → 19,44 mL. De vloer (19,95 mL) lag boven het teugvolume in rust (18,47 mL).
  Voorwaarde, markering bij een spontane start en de tests over alle hoeken en willekeurige waarden: A430. Nieuw: in een
  paar ondersteunde hoeken stijgt de PaCO2 tot ongeveer 46 mmHg (V317).
- **B4 verwerkt.** Nagespeeld: neusbril 4 L/min laat PaO2 42,9 en AF 33,9; high flow 60 L/min FiO2 1 geeft 66,8 en 15,0.
  De beperking noemt nu de voorwaarde; H10 en een nieuwe test bewaken haar met beide zuurstofstappen.
- **B5 verwerkt.** De herkomst van de AF noemt nu drempel, versterking, patroonschaal, vloer, dode ruimte en exponent;
  end-to-endcontrole voor de standaard-V6-patiënt.

Tegenlezing (subagent `tegenlezer`):

- **T1 (belangrijk) verwerkt.** De eerste B3-voorwaarde was nodig, niet voldoende: met de vloer net onder het
  teugvolume in rust werd het teugvolume groter zonder markering. Tweede voorwaarde erbij (A430); test met de
  tegenvoorbeelden en met willekeurige waarden bij drie graden van atelectase, eerst rood.
- **T2 (klein) verwerkt.** Geen markering meer bij een beademde start; test.
- **T3 (klein) verwerkt.** A429 schreef het geheel toe aan een statische versterking boven 1; nu beschreven als het
  wisselen per stap uit de koppeling plus een trage cyclus van het model rond de knik.
- **T4 (klein) verwerkt.** De samenvatting noemt de neusbril en de stilstand aan het eind van het onbehandelde beloop.

Gevolg voor 6b-A.4 (PR #37): het bereik van `spont.hypoxic_gain`, de tekst van V6 en de waarschuwing bij de start
veranderen. De gevoeligheidsanalyse en de vastlegging v3 moeten na het samenvoegen opnieuw draaien; zie de PR.

## 6b-A.4 — Gevoeligheidsanalyse per casus

Criteria: `docs/rondes/ronde-6b-A.md` (S1–S13). Besluiten 1a, 2b, 3a en 4c (1 december 2026). Basis `main` 1c1bf2c, daarna `main` 8f5412d samengevoegd (raakt engine, register en casussen niet). Geen
inzet van de fysica-ontwerper. Het model verandert niet: de nulmeting r6bA3 is identiek (S11). De getallen hieronder
komen uit deze sessie.

### Wat er veranderde

- **Analyse** (`content/test/r6bA4-analyse.ts`, script `scripts/dev/r6bA4_gevoeligheid.ts`): per casus een screening van
  elke registerwaarde met een bereik (807–808 per casus, met de ernst van het beloop), op beide grenzen, zonder
  behandeling en met de goede voorbeeldrun; een bevestiging van de kandidaten bij de 13 vaste patiëntnummers; 200
  gezamenlijke trekkingen per casus voor de R². De laatste volledige run duurde 46 minuten op 4 kernen (V8 164 s, V7 2080 s);
  het resultaat is 7 MB exacte JSON (`docs/kalibratie/R6bA4-gevoeligheid.json`) en een gegenereerd rapport
  (`.md`). Geen enkele trekking werd door het model geweigerd.
- **Uitkomst** (keuze per casus, gerangschikt; vierde en laatste run, 46 minuten):

| Casus | Gekozen | R² B1 / B2 gekozen | R² alle kandidaten | Klein aantal |
| --- | --- | --- | --- | --- |
| V1 | ernst, `baro.a_v`, `hemo.stressed_fraction`, `hemo.msfp0`, `baro.gain`, `hemo.beta_rv` | 0,88 / 0,72 | 0,95 / 0,83 | ja |
| V2 | `peri.vref_ml_kg`, `reexpl.open_s`, `peri.p0`, `peri.drain_strip_gain`, `peri.evac_tau_s`, ernst | 0,70 / 0,66 | 0,73 / 0,66 | nee |
| V3 | `baro.gain`, ernst, `isch.cpp_rel_crit`, `baro.a_svr`, `hemo.t_sys0`, `hemo.tsys_hr_exponent` | 0,70 / 0,39 | 0,83 / 0,53 | nee |
| V4 | `drug.dobutamine.contractility.ec50` en `.emax`, `o2.vo2_per_kg`, `o2.shunt_base`, `drug.dobutamine.hr.emax`, `drug.dobutamine.svr.emax` | 0,02 / 0,71 | 0,99 / 0,80 | nee |
| V5 | `hemo.beta_lv`, `hemo.tsys_hr_exponent`, `hemo.t_sys0`, `hemo.beta_fail_gain`, `isch.cpp_rel_crit`, `baro.gain` | 0,59 / 0,35 | 0,61 / 0,38 | nee |
| V6 | ernst, `o2.atel_tau_recruit`, `o2.shunt_base`, `o2.vo2_per_kg`, `o2.atel_max_recruitable`, `o2.recruit_peep50` | 0,87 / 0,86 | 0,88 / 0,91 | ja |
| V7 | `bleed.med_max_ml_kg_h`, `coag.plt_crit`, `coag.fib_crit`, `coag.plt_adequate`, `coag.fib_rise_per_mg_kg`, `coag.w_fib` | 0,66 / 0,25 | 0,91 / 0,28 | nee |
| V8 | `arrest.noflow_death_s`, `baro.a_v`, `hemo.stressed_fraction`, `baro.gain`, `rhythm.vf_shock_p0` | 0,94 / 0,33 | 0,94 / 0,33 | nee |
| K1 | `drug.ino.pvr.emax`, `pvr.ph_sensitivity`, `sed.stress_block`, `pvr.stress_gain`, `co2.vd_alv_lowflow`, `arrest.noflow_death_s` | 0,19 / 0,39 | 0,59 / 0,54 | nee |
| K6 | `rhythm.avb_escape_rate`, `baro.a_svr`, `baro.gain`, `isch.tau_on`, `isch.cpp_rel_crit`, `arrest.noflow_death_s` | 0,65 / 0,93 | 0,76 / 0,99 | nee |
| K7 | `hemo.t_sys0`, `hemo.tsys_hr_exponent`, `isch.cpp_rel_crit`, `baro.gain`, `hemo.beta_lv`, `rhythm.atrial_kick` | 0,38 / 0,09 | 0,45 / 0,13 | nee |

  Alleen in V1 en V6 verklaren de gekozen waarden lineair 70 % of meer van B1 en B2. In V4 verklaren alle kandidaten
  samen B1 wel (0,99); de geselecteerde zes missen de grens, maar een andere keuze van vijf waarden haalt haar in
  dezelfde trekkingen wel (review R6b-A.4, B3). Hoeveel waarden V4 minstens nodig heeft, is niet gezocht. Elders halen ook alle kandidaten samen het niet: het beloop
  hangt via kantelpunten van deze waarden af, niet lineair (A428). Dat staat per casus in het rapport.
- **Vragenlijst R6-2 en vastlegging v3** (keuze 2b): 9 kalibratievragen (A1, A3, A5, A9, A12; B2, B3, B6 en nieuw B13)
  en de 7 toetsvragen van R6-1. Elke gekozen modelwaarde en procestijd van V2 en V7 wordt gedekt door een vraag waarvan
  het modelantwoord ten minste 10 % verschuift aan een geldige grens van die waarde, en elke kalibratievraag reageert
  zo op een gekozen waarde die ze noemt (getest). Vervallen: A4, A8, A10, B1, B4, B7, B8, B9, B12. De toetsvoorspelling is exact gelijk aan v2. R6-1, v1 en v2 staan ongewijzigd, als vervangen.
- **Rapport aan de rand** (keuze 4c, invoer voor 6b-A.5): 33 regels "goed spel kantelt", 30 "het model weigert"
  (startdrukken die los van elkaar bewegen) en twee geldigheidsgrenzen met effect (`safety.res_rel_max` in K1, 6 %;
  `safety.contractility_max` in K7, 0,5 %). Daarbij, uit de tegenlezing (T3): in V2 begint de casus bij
  `peri.vref_ml_kg` 1,2 en `peri.p0` 2 al onder MAP 60, omdat het startvolume in het pericard (170 mL) vastligt.
- `docs/sensitivity.md` (en `scripts/sensitivity.ts`) verwijzen naar het nieuwe rapport.

### Opnieuw gedraaid na het herstel van review R6b-A.3 (PR #40, 3 december 2026)

PR #40 veranderde de bovengrens van `spont.hypoxic_gain` (0,035 → 0,03), de teksten van V6 en voegde een
geldigheidsmelding bij een spontane start toe. De analyse is daarna volledig opnieuw gedraaid op `main` 136f903 plus
deze branch. Vergeleken met het vorige resultaat, per casus:

- Alleen de screeningsrij van `spont.hypoxic_gain` verandert (het bereik, en de uitkomst aan de bovengrens, die nu
  gelijk is aan de standaardwaarde). Het effect van die waarde is in elke casus gelijk gebleven (V6 0,3 %, elders 0).
- Referentie, kandidaten, bevestiging, gekozen waarden en samenspel zijn in alle elf casussen exact gelijk.
- De vingerafdruk van het register verandert; die van engine, casussen, voorbeeldruns en vragenlijst niet.
- De vastlegging v3 blijft: het model voorspelt na het herstel exact dezelfde waarden voor alle 16 vragen van R6-2
  (`kalibratie_voorspel.ts --schrijf`: "bestaat al ... nog exact dezelfde waarden"). R6-2 hoeft niet te veranderen.

### Afwijkingen van het plan, bij het bouwen

Alle vier vastgelegd in het rondebestand, elk met de meting die ertoe leidde:
1. Het effect op B2 schaalt met de B2 zonder behandeling (rooktest: in V6 gaf B2 van goed spel 0,006 een effect van 72).
2. De variatielijst van een casus gaat altijd mee als kandidaat (een kanswaarde als de schokkans is bij de
   standaardpatiënt nul; over de 13 patiënten kantelt V8 bij 3 van de 13).
3. "Gemeten" is in de casus gezet én meetbaar in het register; een kanteling telt als 100 % bij de rangorde (V4).
4. Zonder behandeling telt een andere afloop alleen als het eindmoment ook 10 % verschuift (V7: `baro.a_v`, 0,1 %
   effect, was bepalend door een stilstand rond de tijdslimiet). Daardoor viel de veiligheidsgrens van K1 uit de
   rangorde; het rapport meldt nu elke geldigheidsgrens met enig effect.

5. Na de tegenlezing (T1, T2): het eindmoment zonder behandeling en met goed spel telt als doorlopende maat mee. Daardoor
   kwamen procestijden en `arrest.noflow_death_s` in beeld (V2 `reexpl.open_s`; V8, K1, K6 de tijd tot overlijden na
   een stilstand), en kwam A12 terug in R6-2 terwijl A4 verviel.

Vier volledige runs waren nodig (na de tussenresultaten van V1–V4, na de tweede run en na de tegenlezing); alleen de
laatste staat in de repository. R6-2 en v3 zijn één keer opnieuw gemaakt; de eerste versie heeft de branch niet
verlaten.

### Tegenlezing

| | Bevinding | Gedaan |
| --- | --- | --- |
| T1 | B2 haalde zonder kanteling bijna nooit 10 %; procestijden telden niet (V6 wachttijd zuurstof: stabiliseren +68 %, effect 2 %) | verwerkt: het eindmoment telt mee; test "effect: … stabiliseren 60 % later" |
| T2 | B1 zag een later overlijden niet (K1 `pvr.stress_gain`: +51 %, effect 7 %) | verwerkt met T1 |
| T3 | In V2 begint de casus aan de rand van `peri.vref_ml_kg` en `peri.p0` al onder MAP 60; A4 "dekte" alleen daardoor | verwerkt: zo'n grens telt niet bij de dekking (`momentVan`); A4 vervalt; gemeld voor 6b-A.5 |
| T4 | Tests lazen het resultaat maar konden een andere selectieregel niet merken; `vast`-pad ongetest; voorbeeldruns niet in de vingerafdruk | verwerkt: de keuze wordt in de test opnieuw afgeleid; twee tests voor `casusMet`; voorbeeldruns in de vingerafdruk |
| T5 | Dekking alleen op naam per vraag; het verschil tussen hoog en laag mist een U-vorm | verwerkt: afwijking van de referentie per geldige grens; elke kalibratievraag moet zo reageren |
| T6 | "Exact geen effect" en "stuurt het beloop" waar de getallen iets anders zeiden | verwerkt: eindmoment telt mee; een geldigheidsgrens staat met haar effect |

### Eigen controle (lessen uit reviews)

| Les | Hier |
| --- | --- |
| 1 wat het scherm toont | niet van toepassing: geen scherm |
| 2 tijdstap | niet van toepassing: de analyse gebruikt dt van de casus (1 s), net als de nulmeting |
| 3 grens houdt tegen | niet van toepassing: geen nieuwe grens in het model |
| 4 drempel volgt de maat | gedaan: effecten zijn relatief (B1 tegen de eigen waarde, B2 tegen de B2 zonder behandeling) |
| 5 benoem de toestand | gedaan: "bepalend", "kantelt", "geweigerd" en "geen klein aantal" zijn aparte toestanden |
| 6 test kan rood worden | gedaan: vijf mutaties (drempel 100 %, B1 weg, ernst weg, klokrand telt mee, B13 weg), elk een rode test; na de tegenlezing ook de selectieregel (wordt nu in de test opnieuw afgeleid) |
| 7 exacte referenties | gedaan: het resultaat is exacte JSON (`exact.ts`); S3 vergelijkt een herberekende steekproef exact |
| 8 controle die kan falen | gedaan: `--controle` vergelijkt alles en stopt met code 1 bij een verschil (zoals de nulmeting) |
| 9 proeven binnen het bereik | gedaan: alleen registergrenzen; de ernst binnen 1 ± `course.spread` |
| 10 scanners lopen alles af | niet van toepassing: geen brontekstscan |
| 11 deler is positief | gedaan: een B2 van nul zonder behandeling geeft effect oneindig, geen deling door nul; bereiken met onder = boven worden niet gescreend |
| 12 structureel of modelkeuze | gedaan: drempels van de analyse staan als benoemde constanten met uitleg en als aanname (A425); geen modelgetal in code |
| 13 geen bron zonder nalezen | gedaan: geen bron genoemd; alle keuzes "eigen keuze, geen bron gecontroleerd" |
| 14 getallen uit de uitvoer | gedaan: tabellen hierboven uit `R6bA4-gevoeligheid.md` en de log van de run |
| 15 toestand die eindigt | niet van toepassing |
| 16 twee grenzen | gedaan: elke waarde op beide grenzen; de dekking van R6-2 op beide grenzen |
| 17 vrijstelling vooraf | gedaan: het model verandert niet; nulmeting r6bA3 identiek |
| 18 verschillen onafgerond | gedaan: v3-tabel en vragenlijsttabel uit de bestanden, onafgerond |
| 19 e2e racet niet | niet van toepassing: geen e2e-wijziging |
| 20 tekst volgt de toestand | gedaan: de woorden per waarde in het rapport komen uit dezelfde screening als de getallen |

### Wat nog niet klopt

- De analyse meet het model binnen placeholderbereiken; ze zegt niets over echte patiënten (V314).
- Een lineaire R² is een grove maat voor een beloop met kantelpunten; in 9 van de 11 casussen haalt het "klein aantal"
  de grens niet. Een maat die kantelpunten beter vangt (bijvoorbeeld een beslisboom of Sobol op de kandidaten) is
  mogelijk, maar duurder.
- De goede voorbeeldruns liggen dicht bij een kantelpunt (V1, V4, V6, V7): dat is 6b-A.5.
- De steekproef van S3 rekent per casus opnieuw (samen ongeveer 75 s); de volledige `--controle` duurt een uur en draait niet in de CI.

### Review R6b-A.4 verwerkt (issue #47)

Op een nieuwe branch vanaf `main` (0838203), na het samenvoegen van #37. De analyse is opnieuw gedraaid (36 minuten);
het model verandert niet (`coagDeficit` is uit `model.ts` gehaald zonder gedragswijziging, `ENGINE_VERSION` 0.6.0).

- **B1** Een grens die het model weigert, zette het effect van de hele rij op oneindig, waarna de kandidaatfilter de
  rij oversloeg. Nu bewaart de analyse de fout per grens en rekent screening en bevestiging met de grenzen die een
  uitkomst gaven; een patiënt zonder zo'n grens telt niet mee in de mediaan. Gevolg: `hemo.msfp0` (ondergrens 8 mmHg
  geweigerd) is kandidaat in V2 en V8 en hoort nu bij de gekozen zes van V1, V2 en V8. In V2 vervangt ze de ernst.
- **B2** Bij de stolling is het tekort alleen gedefinieerd als de kritische drempel onder de adequate ligt. Combinaties
  die dat breken worden niet meer gedraaid en apart geteld (`ORDENINGEN`, A480). Gevolg in V7: `coag.plt_crit` en
  `coag.fib_crit` waren alleen bepalend door hun ongeldige bovengrens en vallen uit de gekozen zes;
  `order.delay_blood_plt_s` en `coag.fib_adequate` komen erin. 32 van de 200 V7-trekkingen zijn ongeldig (met de
  kandidatenlijst van vóór het herstel waren het er 34, zoals de reviewer telde). Al bij de registerwaarden is bij de
  zuigeling `coag.fib_crit` gelijk aan `coag.fib_adequate` (1,5 g/L); het rapport meldt dat voor K1, K6 en K7 (V319).
- **B3** Het rapport en de prioriteitenlijst zeggen nu dat de *gekozen* waarden het beloop niet lineair verklaren en
  dat andere combinaties niet gezocht zijn. De vijf waarden van de reviewer staan als regressietest.
- **B4** Het label heet nu "De gekozen waarden verklaren B1 en B2"; ernaast staan de R² van het eindmoment zonder en met
  goed spel en de afloop van de trekkingen. In V6: B1/B2 0,87 / 0,86, eindmoment 0,04 / 0,61.
- **B5** De dekkingsregel weegt nu ook "begint na" en "maximaal na" bij vragen die ze stellen (A481). Daarmee reageren
  de vervallen vragen B1 (maximaal na +30 % op `bleed.med_max_ml_kg_h`, +37 % op `coag.w_fib`) en B4 (+10,1 %) op een
  gekozen waarde. Een grens die het model weigert of die ongeldig is, telt ook hier niet.
- **Trekkingen geweigerd.** Doordat `hemo.msfp0` nu kandidaat is, weigert het model in het samenspel trekkingen met een
  lage vullingsdruk: V2 29, V3 13, K1 22 van de 200 (eerder 0).

Uitkomst na het herstel:

| Casus | Gekozen | R² B1 / B2 gekozen | R² alle kandidaten | R² eindmoment zonder / met goed spel | Verklaart B1 en B2 | Geweigerd / ongeldig |
| --- | --- | --- | --- | --- | --- | --- |
| V1 | ernst, `baro.a_v`, `hemo.stressed_fraction`, `hemo.msfp0`, `baro.gain`, `hemo.beta_rv` | 0,88 / 0,72 | 0,94 / 0,83 | 0,28 / 0,59 | ja | 0 / 0 |
| V2 | `peri.vref_ml_kg`, `reexpl.open_s`, `peri.p0`, `peri.drain_strip_gain`, `peri.evac_tau_s`, `hemo.msfp0` | 0,64 / 0,66 | 0,7 / 0,67 | 0,1 / 0,57 | nee | 29 / 0 |
| V3 | `baro.gain`, ernst, `isch.cpp_rel_crit`, `baro.a_svr`, `hemo.t_sys0`, `hemo.tsys_hr_exponent` | 0,74 / 0,38 | 0,83 / 0,54 | 0,29 / 0,41 | nee | 13 / 0 |
| V4 | `drug.dobutamine.contractility.ec50` en `.emax`, `o2.vo2_per_kg`, `o2.shunt_base`, `drug.dobutamine.hr.emax`, `drug.dobutamine.svr.emax` | 0,022 / 0,71 | 0,99 / 0,8 | 0,022 / 0,58 | nee | 0 / 0 |
| V5 | `hemo.beta_lv`, `hemo.tsys_hr_exponent`, `hemo.t_sys0`, `hemo.beta_fail_gain`, `isch.cpp_rel_crit`, `baro.gain` | 0,59 / 0,35 | 0,61 / 0,38 | 0,61 / 0,27 | nee | 0 / 0 |
| V6 | ernst, `o2.atel_tau_recruit`, `o2.shunt_base`, `o2.vo2_per_kg`, `o2.atel_max_recruitable`, `o2.recruit_peep50` | 0,87 / 0,86 | 0,88 / 0,91 | 0,041 / 0,61 | ja | 0 / 0 |
| V7 | `bleed.med_max_ml_kg_h`, `coag.plt_adequate`, `coag.fib_rise_per_mg_kg`, `coag.w_fib`, `order.delay_blood_plt_s`, `coag.fib_adequate` | 0,61 / 0,25 | 0,89 / 0,33 | 0,18 / 0,52 | nee | 0 / 32 |
| V8 | `hemo.msfp0`, `arrest.noflow_death_s`, `baro.a_v`, `hemo.stressed_fraction`, `baro.gain`, `rhythm.vf_shock_p0` | 0,99 / 0,31 | 0,99 / 0,32 | 1 / 1 | nee | 0 / 0 |
| K1 | `drug.ino.pvr.emax`, `pvr.ph_sensitivity`, `sed.stress_block`, `pvr.stress_gain`, `co2.vd_alv_lowflow`, `arrest.noflow_death_s` | 0,17 / 0,46 | 0,73 / 0,63 | 0,55 / 0,53 | nee | 22 / 0 |
| K6 | `rhythm.avb_escape_rate`, `baro.a_svr`, `baro.gain`, `isch.tau_on`, `isch.cpp_rel_crit`, `arrest.noflow_death_s` | 0,65 / 0,93 | 0,76 / 0,99 | 0,65 / 1 | nee | 0 / 0 |
| K7 | `hemo.t_sys0`, `hemo.tsys_hr_exponent`, `isch.cpp_rel_crit`, `baro.gain`, `hemo.beta_lv`, `rhythm.atrial_kick` | 0,38 / 0,092 | 0,45 / 0,13 | 0,27 / 0,15 | nee | 0 / 0 |

**Vragenlijst R6-3 en vastlegging v4** (besluit gebruiker, 3 december 2026). Met de herstelde keuze dekte R6-2 twee
gekozen waarden niet: `hemo.msfp0` in V2 en `order.delay_blood_plt_s` in V7. Ook hadden B1 en B4 onder de regel van
het protocol niet mogen vervallen. R6-3 noemt `hemo.msfp0` bij A1, A3, A5 en A9 (die reageren met +55 %, +36 %,
+17 % en +13 %), neemt B1 en B4 terug uit R6-1 en voegt B14 toe: de tijd van het besluit tot een eenheid trombocyten
loopt, gemeten via de bestelroute van de runner (15 min; 10 en 30 aan de grenzen). Elke vraag die al in v2 of v3 stond,
heeft in v4 exact dezelfde voorspelling. Een test eist dat geen vervallen vraag nog op een gekozen waarde reageert.

**Wat nog niet klopt.**
- Het dekkingsoverzicht in `R6bA4-gevoeligheid.md` vergelijkt nog met R6-1, zoals in de criteria van 6b-A.4 (S9); de
  dekking van de geldende R6-3 staat in de prioriteitenlijst en wordt getest.
- De engine meldt een omgekeerde stollingsdrempel nog niet; bij de zuigeling is fibrinogeen al bij de registerwaarden
  gelijk (V319).

### Tegenlezingen van het herstel (PR #53, 3 december 2026)

Twee blinde tegenlezingen van commit bfe3fa2 tegen main 0838203 (besluit gebruiker 3 december): `tegenlezer` zoals hij
is, en dezelfde subagent op het zwaardere model. Elk criterium kreeg een mutatieproef.

Eerste tegenlezing. De herstellen zelf klopten (de getallen van de reviewer nagerekend, 0 verschillen in de
geldigheid van screening, bevestiging en trekkingen over elf casussen); de zwakte zat in de tests.

| | Bevinding | Wat ermee gebeurde | Bewijs |
| --- | --- | --- | --- |
| T1 | Een fout in de analysecode gaf alleen een waarschuwing, ook als het bestand bij het huidige model hoort | `versOfFout`: zolang de vingerafdruk van het bestand gelijk is aan die van het model, is elk verschil met de code een fout; alleen bij een ander model, register, casus of voorbeeldrun een waarschuwing. Ook voor `prioriteit.md` | eigen test "bij een vers bestand is een verschil met de code een fout"; `VERS` is waar voor het huidige bestand |
| T2 | De geldigheidsregel in screening, bevestiging, samenspel en dekking werd door geen test aangeroepen | directe tests op `screenRij`, `bevestig`, `samenspel` (eerste 16 trekkingen van V7, drie ongeldig) en `reactie` (B2 op `coag.fib_adequate`) | elk van de vier controles uitgeschakeld: de bijbehorende test wordt rood |
| T3 | De R² van het eindmoment en `klein_aantal` werden niet uit de code getoetst | dezelfde samenspeltest rekent de R² van het eindmoment onafhankelijk na en toetst `klein_aantal` | `tGoed` met de eindtijd zonder behandeling gevuld: rood |
| T4 | "R² eindmoment" toonde 1 waar het eindmoment niet varieert (V8, K6) | nieuw veld `spreiding_t`; het rapport zegt dan "geen spreiding" | test op het rapport; analyse opnieuw gedraaid |
| T5 | De dekking in het rapport kwam nog uit R6-1 | dekking uit de geldende R6-3, met een verwijzing naar de test die ook het reageren toetst | test: R6-3, `hemo.msfp0` gedekt door A1, B14 genoemd |
| T6 | De tijdregel deelde door een referentie van één stap (B2: 2354×) | een tijd wordt gemeten tegen minstens 1 minuut, zoals de breedte van het protocol | test met de getallen van de tegenlezer; mutatie terug: rood. De dekking verandert niet; B4 hangt nog aan 1 % marge op `maximaal_min` (0,1011 tegen 0,10) |

Niet veranderd: de samenvatting van `pnpm check` toont een waarschuwing niet (alleen de regel met het aantal tests);
dat script hoort bij de werkwijze van beide sporen. In GitHub Actions verschijnt de waarschuwing als annotatie.

Tweede tegenlezing (zwaarder model). Ook hier geen fout berekende uitkomst (bevestiging, screening en samenspel van V7
exact gelijk aan het bestand); de bevindingen overlappen deels met de eerste.

| | Bevinding | Wat ermee gebeurde | Bewijs |
| --- | --- | --- | --- |
| T1 | B1 en B4 staan in R6-3 op een "maximaal na" dat met het meetvenster meegroeit; B4 haalt de drempel met 3,3 s | niet veranderd: een nieuwe vragenlijst vraagt een beslissing; open vraag V320 met voorstel | getallen van de tegenlezer in V320 |
| T2 | Een bestand dat zichzelf tegenspreekt (V2 zonder `hemo.msfp0` in de keuze) bleef groen; de annotatie in GitHub Actions kreeg kleurcodes ervoor | zie T1 van de eerste lezing (hard zolang de vingerafdruk klopt); de annotatie gaat nu rauw naar stdout en ook naar de samenvatting van de job | "keuze van V2" faalt nu bij een vers bestand |
| T3 | Screening, bevestiging en samenspel van de herstelde regels hadden geen test die rood wordt | zie T2 en T3 van de eerste lezing; daarnaast een live test op een geweigerde grens (V8 `hemo.msfp0`, exact gelijk aan het bestand) en een test op de drie paren van de geldigheidsregel | mutaties a–g van de tegenlezer vallen nu op een test |
| T4 | Dekking in het rapport nog R6-1 | zie T5 van de eerste lezing | – |
| T5 | De tabel onder "Hoe het model een vraag beantwoordt" in de vastlegging is die van R6-1, zonder dat erbij te staan; B14 is een uitzondering op "een ingreep loopt direct" | notitie boven de tabel; test (B6) eist die notitie en dat het voorspelscript R6-3 voorspelt | test B6 |
| T6 | "Weegt ook begint na" kon niet rood worden; A8 vervalt alleen door de ondergrens van 1 minuut | test op `velden`; de ondergrens blijft (A481, beslissing gebruiker) | `velden` zonder `begin_min`: rood |
| T7 | K1, K6 en K7 melden "0 ongeldige combinaties" terwijl elke run al `fib_crit` = `fib_adequate` heeft; R² 1 zonder spreiding; B14 is registerwaarde plus één stap | de samenspelregel zegt het nu; "geen spreiding" (T4 eerste lezing); B14 in de notitie van de vastlegging | rapport opnieuw gegenereerd |

## 6b-A.6 — Afstelscript

Gebouwd op 3 december 2026 op branch `ronde-6b-A-6-afstelscript`, gestapeld op de criteria (#55) en het herstel van
R6b-A.4 (#53). Alleen scripts, tests en docs: model, register, casussen en voorbeeldruns veranderen niet
(`ENGINE_VERSION` 0.6.0).

### Wat er veranderde

- `content/test/r6bA6-afstel.ts`:
  - doelen als data, met een controle op hun vorm;
  - de maat z uit de vastlegging (ook voor begint na en maximaal na, breedte minstens 1 minuut);
  - de zoekruimte uit de gekozen waarden van 6b-A.4, met het registerbereik;
  - Nelder–Mead in delen van het bereik (gespiegeld aan de rand; vaste beginpunten: de registerwaarde en het midden);
  - de bepaalbaarheid per waarde en per combinatie (JᵀJ uit eindige verschillen, stap 0,05);
  - voorstel en rapport.
- `content/test/r6bA6-vragen.ts`: zeven eigen vragen voor V1 (A435); V2 gebruikt de vragen van R6-3.
- `scripts/dev/r6bA6_afstellen.ts`: `--maak-tweeling` (overschrijft nooit), `--casus`, `--controle`, `--rapport`.
- `docs/kalibratie/afstel/`:
  - doelen V1 en V2, gecommit vóór de eerste zoekrun (76413d9);
  - voorstellen V1 en V2;
  - `R6bA6-afstellen.md`.
- 32 tests in `content/test/r6bA6.test.ts`.

### Tweelingproef (uitvoer van deze sessie, commit 11b843a, budget 400 per start)

| | V1 | V2 |
| --- | --- | --- |
| Kalibratiedoelen (antwoorden) | 6 vragen (8 antwoorden), 1 toets | 5 vragen, 4 toets (8 antwoorden) |
| Kosten (som z²) | 0,0080 | 0,000018 |
| Evaluaties, afgewezen | 825, 0 | 371, 0 |
| Stopreden per start | budget op, budget op | geconvergeerd (grootte), geconvergeerd (grootte) |
| Rekentijd | 525 s | 586 s |
| Afzonderlijk te bepalen | geen | `reexpl.open_s` (sd 0,21; teruggevonden op 0,00018) |
| Combinaties te bepalen (sd) | 1 (0,047), teruggevonden op 0,0082 | 3 (0,086; 0,12; 0,21), teruggevonden op ≤ 0,0016 |
| Bij de breedte van A118 | 1 combinatie (0,048) | geen afzonderlijke waarde; 1 combinatie (0,21) |
| Niet te bepalen, reden | ernst, `baro.a_v`, `hemo.stressed_fraction`, `hemo.msfp0`, `baro.gain`: samenhang; `hemo.beta_rv`: te weinig invloed alleen (3,3 bandbreedtes, nodig 4) | `peri.vref_ml_kg` met `peri.p0`, `peri.drain_strip_gain` met `peri.evac_tau_s`: samenhang; `hemo.msfp0`: te weinig invloed alleen (3,7 bandbreedtes) |
| Toets tussen laag en hoog | 1 van 1 | 7 van 8 (A6 maximaal na: model 1,2 min, typisch 0,6) |
| Niet glad rond de oplossing | geen | geen |

**Wat dat betekent voor 6b-B.**
- De vijf kalibratievragen van V2 leggen `reexpl.open_s` vast, en verder twee combinaties van de pericardwaarden. Ze
  leggen geen enkele pericardwaarde afzonderlijk vast.
- Bij V1 leggen zeven eigen vragen met een band van ±10 % maar één combinatie vast.
- Met de breedte van A118 (de helft van het typische antwoord) ligt in V2 ook `reexpl.open_s` niet meer vast. Een
  echte vragenlijst heeft zulke of bredere banden; dan ligt nog minder vast.
- Wie afzonderlijke waarden wil, heeft vragen nodig die de samenhang breken, bijvoorbeeld de CVD en het
  pericardvolume op een tweede moment.

**Wat niet klopt of beperkt is.**
- V1 convergeert niet binnen 400 evaluaties per start. De kosten (0,0080) liggen onder de grens van de tweelingproef
  (0,01), maar langs de richtingen zonder informatie blijft de zoeker drijven. Het rapport meldt "budget op".
- Een niet te bepalen waarde kan toevallig dicht bij de ware liggen (V2 `hemo.msfp0` op 19,9 tegen 19,9). Het rapport
  noemt haar dan toch niet te bepalen, en dat is juist: de doelen dwingen het niet af.
- De bepaalbaarheid is lineair rond de oplossing (A433). Bij een sprong in een modelantwoord geldt ze niet; het rapport
  noemt dan de rijen die niet glad zijn (in deze twee tweelingen geen).
- Het V2-toetsdoel A6 "maximaal na" valt buiten de band, terwijl de kalibratiekosten bijna 0 zijn. Bij de ware waarden
  geeft het model hier precies het typische antwoord. Waarschijnlijk hangt A6 af van een richting die de vijf
  kalibratievragen niet vastleggen; nagespeeld is dat niet. Precies zo'n afwijking moet de toets laten zien. Zie ook
  V320 (de maat voor "maximaal na").

### Afwijkingen van het plan, bij het bouwen

- **Combinaties toegevoegd.** De eerste run van V1 noemde geen enkele waarde te bepalen; de tweelingproef zei dan
  niets. Daarom rapporteert het script nu ook de combinaties die de doelen wel vastleggen: de eigenrichtingen van JᵀJ
  met sd ≤ 0,25. De tweelingproef eist dat het script die terugvindt binnen 0,05. Dat is strenger dan het criterium
  (A4 noemt alleen waarden), niet losser.
- Vanaf de tweede run staat de commit van de code in het voorstel. De doelen zijn niet veranderd.

### Herhaalbaar (A6)

- `--controle V1` gaf "gelijk aan het opgeslagen voorstel", exit 0.
- Met één z in het opgeslagen voorstel 10⁻⁹ verschoven gaf het "verschil … doelen.0.z", exit 1.
- De test rekent één evaluatie opnieuw en vergelijkt exact.

### Eigen controle (lessen uit reviews)

| Les | Gedaan |
| --- | --- |
| 1–5, 19–25, 28–30, 32 | Niet van toepassing: geen scherm, geen OK-fysica, geen melding aan de cursist |
| 6 | Elk criterium een test die rood kan; de mutatieproeven staan onder "Tegenlezing" |
| 7 | Voorstellen exact geschreven (`exact`); de vergelijking via `diffPaths` |
| 8 | `--controle` negeert alleen `commit` en `rekentijd_s`; proef met één gewijzigd getal gaf exit 1 |
| 9 | Alle punten liggen binnen het registerbereik (`naarWaarden` weigert daarbuiten); de tweeling op 30 en 70 % |
| 10 | Niet van toepassing: geen broncodescanner |
| 11 | Een breedte van 0 geeft een fout; een tweelingantwoord van 0 geeft geen doel (A434) |
| 12 | Straf, z bij geen antwoord en de drempel van 0,25 staan als zoekkeuze in A432–A433 |
| 13 | Geen bronnen toegevoegd |
| 14 | Getallen in dit verslag uit de uitvoer van deze sessie (zoekruns, controle, tests) |
| 15 | Niet van toepassing: geen toestandsveld |
| 16 | De drempel van te bepalen getoetst op en net onder de grens |
| 17 | Doelen gecommit vóór de eerste zoekrun |
| 18 | Het rapport komt uit de bestanden; de tabellen gebruiken onafgeronde waarden, alleen de weergave rondt af |
| 26 | De kleine tweeling toetst beide kanten (kosten 0 bij de ware waarde, > 1 bij de verkeerde) |
| 27 | Niet van toepassing: het model verandert niet |
| 31 | Niet van toepassing: geen terugkoppeling in het model gewijzigd |
| 33 | De steekproef rekent opnieuw én vergelijkt de vingerafdruk van de doelen; het voorstel noemt engine, register, casus en commit |
| 35 | Een geweigerde of ongeldige combinatie krijgt een straf, telt mee in `afgewezen`, en stopt de zoeker niet |

### Tegenlezingen (besluit van 3 december: twee lezingen)

Beide lezers lazen blind, elk in een eigen werkmap, op commit 8c91abe tegen de criteria (6d9c3c5). De tweede lezing
(dezelfde subagent `tegenlezer`, met model fable) stopte twee keer op de verbruiksgrens van het account en werd elke keer
hervat; ze is volledig afgerond. Er was geen derde lezing nodig.

**Eerste lezing (T1–T8), verwerkt in 735f765**

| Bevinding | Ernst | Verwerkt | Test (eerst rood) |
| --- | --- | --- | --- |
| T1 Geen test rekent J, bepaalbaarheid of richtingen na | belangrijk | J staat in het voorstel; de test rekent `bepaalbaarheid` en `richtingen` uit die J opnieuw; `jacobiaan` getoetst op een lineaire functie; de J-kolom van V2 `reexpl.open_s` echt nagerekend | "De Jacobiaan van een lineaire functie is haar matrix", "Eén kolom van J opnieuw gerekend", A4 "elke waarde die het script te bepalen noemt" |
| T2 Te bepalen geldt alleen bij de smalle tweelingband | belangrijk | kolom "Te bepalen bij A118" en een alinea in de kop van het rapport | A4 "elke waarde die het script te bepalen noemt" rekent `bij_a118` na uit J |
| T3 "Geen invloed" bij een waarde die de doelen wel verschuift | belangrijk | derde label "te weinig invloed alleen: x bandbreedtes (nodig: 4)"; "geen invloed" alleen bij een kolom ≤ 10⁻⁶ | "bepaalbaarheid: los te bepalen, zonder invloed, en samenhang" |
| T4 Antwoord 0 zonder laag en hoog wordt "geweigerd door het model" | belangrijk | `doelfouten` weigert een breedte 0; alleen `voorspel` staat binnen de `try` | "een band met breedte 0 is een fout van de doelen" (V2 A3, `peri.p0`) |
| T5 Criteriaconstanten niet vastgezet; tweeling niet getoetst | klein | constanten vastgezet; V2 geeft bij `tweeling.x` voor elk doel z = 0 | "de criteria liggen vast", "de tweelingdoelen van V2 zijn het modelantwoord bij de verschoven waarden" |
| T6 Zoeker stopt altijd op het budget, zonder melding | klein | `gestopt` per start, in het rapport "budget op" | A4 "elke waarde …", A7 "het rapport is gelijk aan de gegenereerde tekst" |
| T7 Hoofdantwoord in minuten zonder ondergrens van 1 minuut | klein | ondergrens ook voor een antwoord met eenheid min (A436, besluit van 3 december) | "z volgens het protocol (handgerekend)" |
| T8 Toets "rekenen verandert geen casus" meet na eerdere tests | klein | hash bij het laden van de module (`BIJ_LADEN`) | "rekenen verandert geen casus en geen register" |

**Tweede lezing (T1–T7), verwerkt in 11b843a**

| Bevinding | Ernst | Verwerkt | Test (eerst rood) |
| --- | --- | --- | --- |
| T1 Tweelingproef V1 groen zonder zoeken (budget 8 gaf kosten 0,41 en bleef groen) | blokkerend | de tweeling moet de kosten onder 0,01 brengen (`TWEELING_KOSTEN_MAX`); budget 400 per start | A4 "elke waarde …" eist kosten ≤ 0,01. Bij budget 8, 30 en 75 waren de kosten 0,41, 0,17 en 0,024 (lezing 2): elk rood |
| T2 J niet nagerekend | belangrijk | samen met T1 van de eerste lezing | zie daar |
| T3 Bij een sprong in een antwoord schaalt de sd met de stap | belangrijk | `niet_glad`: J bij de halve stap vergeleken; het rapport noemt de rijen die niet glad zijn | "een rij van J is glad als de halve stap hetzelfde geeft" |
| T4 Antwoord 0 wordt een weigering | belangrijk | samen met T4 van de eerste lezing | zie daar |
| T5 Som van z², toets buiten de kosten en de geldigheidsregel niet gemeten | klein tot belangrijk | de steekproef eist kosten = Σz² van de kalibratieantwoorden en gelijk aan `beste.kosten`; de geldigheidsregel getoetst op een V7-paar | "één evaluatie opnieuw gerekend is exact gelijk aan het voorstel", "de geldigheidsregel van 6b-A.4 geldt in de zoekruimte" |
| T6 Stopregel stopt op een plateau; krimpen niet getoetst | klein | stopreden `plateau` apart; test op een functie die alleen met krimpen convergeert (cheb3: 402 evaluaties zonder, 18 met) | "een plateau heet plateau, geen convergentie; krimpen werkt" |
| T7 Rapport stelliger dan de getallen | klein | sd boven 0,25 als "> 0.25"; telling van de toets tussen laag en hoog; tijden minstens 1 minuut (A436) | A7 "het rapport is gelijk aan de gegenereerde tekst" |

**Mutatieproeven na het herstel (fd5971c, heel `r6bA6.test.ts`)**

| Criterium | Mutatie | Uitkomst (van 32 tests) |
| --- | --- | --- |
| A4 | `jacobiaan`: J 10× te klein | 1 rood (Jacobiaan van een lineaire functie) |
| A4 | `J_STAP` 0,05 → 0,5 | 1 rood |
| A4 | `TERUGVIND_MARGE` 0,05 → 0,5 | 1 rood (criteria liggen vast) |
| A4 | `TWEELING_MARGE` 0,1 → 0,3 | 3 rood |
| A4 | `TWEELING_KOSTEN_MAX` 0,01 → 1 | 1 rood |
| A4 | `NM_SHRINK` 0,5 → 1 (krimpen doet niets) | 1 rood (krimpen werkt) |
| A4 | gladheid: `GLAD_REL` 0,5 → 50 | 1 rood |
| A3 | kosten Σ\|z\| in plaats van Σz² | 2 rood (steekproef V1 en V2) |
| A3 | toetsdoelen tellen mee in de kosten | 2 rood |
| A3 | teken van z om | 4 rood |
| A3 | breedte A118 typisch/2 → typisch | 3 rood |
| A2 | geldigheidsregel (`ongeldig`) uitgezet | 1 rood (V7, `coag.fib_adequate`) |
| A1/A5 | eerste doel uit `doelen-V2.json` gehaald | 5 rood |

Een mutatie die de zoeker overslaat (`budget = 0`) maakt de test op de code zelf niet rood. De test leest het
opgeslagen voorstel. Een voorstel uit zo'n run heeft kosten boven 0,01 en is wel rood (zie T1, lezing 2). `--controle`
rekent het hele voorstel opnieuw na.
