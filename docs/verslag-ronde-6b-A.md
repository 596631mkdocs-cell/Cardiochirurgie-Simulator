# Verslag ronde 6b-A (IC-spoor)

Ronde 6b-A bestaat uit vier subdoelen (`docs/tijdpad-R2.md`, stap 2). Dit verslag groeit per subdoel.

## 6b-A.1 — Modelcoëfficiënten uit de engine naar het register

Doel: geen klinisch of fysiologisch getal meer in `packages/physio-engine/src`, en het gedrag exact gelijk.
Acceptatiecriteria M1–M8 en de beslispunten staan in `docs/rondes/ronde-6b-A.md`. De gebruiker koos alle zes
voorstellen, met twee aanvullingen: geen verzonnen bron (overal "eigen modelkeuze, geen bron gecontroleerd",
vertrouwen laag) en een melding van de omvang van de nulmeting.

### Wat er veranderde

- **Nulmeting (M1), in een eigen commit vóór elke wijziging in de engine.** `scripts/dev/r6bA1_nulmeting.ts` legt
  twee bestanden vast:
  - `content/test/reference/r6bA1-nulmeting.json` (**93 kB**). Per casus (11), patiëntnummer (0 en de 12 vaste nummers
    van ronde 6) en spel (zonder behandeling, goede en schadelijke voorbeeldrun): de uitkomsthash van de runner en een
    sterkere vingerafdruk. Dat is 429 runs. De vingerafdruk is een SHA-256 over de eindsnapshot, alle uitslagen en het
    hele logboek met alarmen en onderzoekstekst. De uitkomsthash bevat geen alarmen en geen onderzoekstekst, en twee
    van de coëfficiënten (het apneualarm en de stolsels in de drains) zitten juist daar. Verder de 33 runlogs van de
    standaardpatiënt, voor een echte replay (20 kB).
  - `packages/physio-engine/test/reference/r6bA1-nulmeting.json` (**96 kB**). 84 enginecases: de acht vaste
    referentiecases op L1–L5, rust per populatie op L1–L5, en zeven L5-cases op volwassene en zuigeling. Die raken de
    paden van de coëfficiënten: VF met reanimatie en ECMO, AF met 160 en 90 per minuut, rocuronium bij spontane
    ademhaling (apneu en daarna een ischemische stilstand), pompfalen, nabloeding met resternotomie en met
    re-exploratie. Elke case wordt seconde voor seconde gedraaid.
- **Keuze bij de omvang.** Met de volledige eindsnapshot bij alle 84 cases werd het enginebestand 249 kB. Nu bewaart
  elke case een SHA-256 over **elke snapshot van elke stap**. Alleen de L5-cases (23) bewaren ook de volledige
  eindsnapshot. M3 blijft zo bewezen: de hash dekt elk veld van elke stap, bit voor bit, en is strenger dan alleen een
  eindsnapshot. De eindsnapshots op L5 laten bij een verschil zien waar het zit; daar raakt het model de meeste
  coëfficiënten.
- **27 parameters in het register** voor de coëfficiënten C1–C17 uit het rondebestand. Ze staan in `advanced.json`,
  `hemodynamics.json`, `alarms-safety.json`, `monitor-lab.json` en `results.json`, alleen als toevoeging. Elke parameter
  heeft de oude waarde, een bereik, `placeholder`, vertrouwen laag, de bron "Eigen modelkeuze, geen bron
  gecontroleerd" en in de notitie waar het getal stond. C4 (ballonbeademing) en C6 (bradycardiegrens bij kinderen) zijn
  niet aan ERC toegeschreven: nog niet nagelezen (V300, V301).
- **Engine.** `model.ts`, `measurement.ts`, `exam.ts`, `params.ts` en `advanced-params.ts` lezen de waarden nu via
  `readModelParams`, `readAdvancedParams` en `readMonitorParams`. De rekenvorm is gelijk gebleven (zelfde bewerkingen
  in dezelfde volgorde; `pp / 3` werd `pp / verhouding`). Daardoor blijft alles bit voor bit gelijk. Wat structureel
  is, kreeg een naam met uitleg: `TRIANGLE_MEAN`, `PAO2_GUESS_FRACTION` en `ECMO_OFF_LPM`. De gedeelde drempel voor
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
| M1 | `content/test/r6bA1.test.ts` "nulmeting bevat …"; de nulmeting staat in commit 53db1f2, vóór de eerste wijziging in `packages/physio-engine/src` | groen |
| M2 | idem, 143 tests (per casus en nummer) plus 33 replays van opgeslagen runlogs | groen, bit voor bit |
| M3 | `packages/physio-engine/test/r6bA1.test.ts`, 84 cases; `l1.test.ts`, `l2l3.test.ts` en de modelvoorspelling R6 ongewijzigd | groen |
| M4 | idem, "geen getal buiten de allowlist", "elke regel komt nog voor" en een proef met ingevoegde getallen | groen |
| M5 | idem, 27 ids als placeholder met de afgesproken bron; zonder de parameter weigert de engine te starten | groen |
| M6 | idem, één test per C-nummer: de richting van het effect | groen |
| M7 | e2e "registerscherm toont ecmo.cvp_drain_fraction als placeholder"; "elke nieuwe parameter in een aanname" | groen |
| M8 | `pnpm test` (806 tests), `pnpm lint`, `pnpm typecheck`, `pnpm build`, e2e 241/241 | groen |

### Eigen controle

- De nulmeting is twee keer gemaakt op dezelfde code (`--controle`): gelijk. Hij is dus deterministisch.
- Bij het opzetten van M6 raakten drie proeven hun pad niet. Ze zijn aangepast, niet de verwachting:
  - de ECMO start pas na de opzettijd uit het register (2400 s), dus de proef draait langer;
  - een hypoxische stilstand is altijd PEA, ongeacht de vullingsdrempel, dus C5 gebruikt een stilstand door
    vaatverwijding (VF bij een hoge CVD);
  - bij C13 moet de ondergrens boven de diastolefractie bij beide frequenties liggen om effect te hebben.
- Vitest meldde bij de 429 runs een RPC-timeout van de worker, terwijl alle tests slaagden. Kleine tests per casus en
  nummer, met een macrotaak ertussen, lossen dat op.
- De testrun duurt ongeveer 75 s langer (de nulmeting van de scenario's).

### Wat nog niet klopt

- **De kwadratische vorm van het polsdeficit bij AF** (`(rate / ref) ** 2`) staat als wiskunde in de allowlist. Het is
  een vormkeuze van het model, en dus een kandidaat voor het register (een exponent). Ik heb hem laten staan omdat een
  variabele exponent via `Math.pow` niet gegarandeerd bit voor bit gelijk is aan `** 2`.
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
