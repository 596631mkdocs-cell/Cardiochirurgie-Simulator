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
