# Verslag ronde 11.1 — een vervormbaar kussen dat stabiel blijft (OK-spoor)

Branch `claude/nifty-cannon-aqzq5e`, vanaf `main` `c758d0c`. Criteria: `docs/rondes/ronde-11.md`, deel B (N1–N13).
Besluit van de gebruiker van 3 december: quasi-statisch, geen XPBD. Modelversie van de OK-fysica: `ok-11.1`.
Trainingssimulatie, geen klinisch hulpmiddel; alle nieuwe waarden zijn placeholder.

## Wat er veranderde

- **Het kussen is een maas** (`apps/web/src/ok/kussen.ts`): lineair elastische tetraëders, onderkant vast, één keer
  gefactoriseerd (bandvormige Cholesky) en gedeeld tussen pogingen. Elke rekenstap is een exact evenwicht zonder massa
  en zonder naveren. Een instrument grijpt aan op een Gauss-gewogen vlekje (harde koppeling); drukken is eenzijdig, een
  gat wordt in drie richtingen vastgehouden tot de houddiepte. Fijne zone 1 mm (T1) en 2 mm (T0, de hele doelzone).
- **Vaste stap overal** (`sim.ts`, `update` en `step`): 1/120 s met de pose van de hand ertussen geïnterpoleerd,
  hooguit 12 stappen per beeld; een langer beeld wordt in 12 gelijke stappen afgespeeld en niet ingehaald. Ook de
  taak MA rekent zo (lijst van N5, L11). De ruisvloermeting blijft per beeld.
- **Prik, uitsteek en scheur op het moment van de grens** (N13): de belasting wordt tussen het eind van de vorige stap
  en nu lineair geïnterpoleerd; de prik, de uitsteek en de scheur vallen op dat moment, de piek is de grens zelf, en
  een gat scheurt open tot de plek van de naald op dat moment (regel sprong). Twee grenzen in één stap: wat langs de
  beweging het eerst komt. Een gat dat in één stap verder wordt getrokken dan een scheurlengte, scheurt in die stap
  opnieuw (A274).
- **Uitlezing via de maas**: de kracht onder de punt en op de gaten is de reactie van het kussen, gedeeld door de
  stijfheid van een heel kussen in het midden, voor een vlekje op dezelfde plek in zijn roostercel. Dat geldt binnen het
  werkgebied; daarbuiten is de maas grof en gelden de krachten van ronde 7 bij de eigen indrukking (A273). Bek, schacht
  en pincet houden de wet van ronde 7 bij hun diepte; het kussen geeft wel onder ze mee. Melding en debrief noemen de
  werkelijke diepte van de punt bij de prik.
- **Getekend uit de maas** (`view.ts`): het oppervlak van het kussen is dat van de maas in de laatste stap; de brug
  van de draad blijft een getekende toevoeging. Wordt een cel te plat, dan schaalt de getekende toestand terug tot de
  kleinste cel `or.kussen_min_volume` van haar rustvolume houdt (voorstel van de fysica-ontwerper, N6).
- **Eerlijk gelabeld**: paneel (T1, `ok-weefselmodel`) en debrief (`weefselmodel`) zeggen dat het kussen
  quasi-statisch en lineair is gerekend, zonder naveren, met modelwaarden, en dat een grote vervorming kleiner getekend
  kan worden dan de belasting.
- **Register**: 17 nieuwe placeholders in `packages/parameters/data/or.json` (`or.stap_*`, `or.kussen_*`).

## B8: voor en na

Zelfde beweging als in review R10.0 (5-0, prik loodrecht in 0,1 s; hap van 2 mm en 7,2 mm zijwaarts in 0,2 s),
gemeten in deze sessie:

| Beelden per seconde | Puntpiek vóór (review) | Puntpiek nu | Scheuren vóór | Scheuren nu, plekken (mm) | Zijwaarts nu |
| --- | --- | --- | --- | --- | --- |
| 10 | 1,300 N | 0,3003 N | 2 | 3: 2,310 · 4,630 · 6,952 | 3,500 N |
| 60 | 0,322 N | 0,3003 N | 3 | 3: 2,310 · 4,630 · 6,952 | 3,500 N |
| 1000 | – | 0,3003 N | 3 | 3: 2,310 · 4,630 · 6,952 | 3,500 N |

Wat de vaste stap niet herstelt: een bocht die bij 10 Hz niet bemonsterd is, blijft een rechte lijn tussen twee
beelden (A3, "Een gebogen baan").

## Metingen (N8)

Headless Chromium met softwarerendering op de meetmachine van deze sessie (geen GPU):

- `scripts/dev/r11_fysica_ok.mjs` (de punt prikt, glijdt en snijdt terwijl het pincet schuift en 1 mm drukt): per
  rekenstap gemiddeld 1,49 ms, p95 4,08 ms; een beeld van 60 Hz is twee stappen, dus p95 ongeveer **8,2 ms**. Dat ligt
  op de grens van N8 (8 ms). Omdat dit headless beeld maar 12 keer per seconde komt, rekent elk beeld 8 tot 12 stappen
  (16,9 ms gemiddeld per beeld); dat is het plafond van N1 en zegt niets over 60 Hz.
- `scripts/dev/fps_ok.mjs`, beide builds om en om (3 metingen): `main` 12,0 beelden/s, 11.1 12,2 beelden/s. Niet lager
  dan 90 %.
- Op de laptop van de gebruiker niet gemeten: dat is het speelmoment (minstens 30 beelden per seconde in T1).

## Tests

- OK: 204 tests groen (`apps/web/src/ok`), waarvan 26 in `ronde11.test.ts` (vier uit de tegenlezing). De vijf controles: zie de pull request
  (de laatste volledige `pnpm check` van deze sessie).
- Op de basis rood (commit `463104d`): alle tests van `ronde11.test.ts` (de module bestond niet), en de inhoudelijke
  redenen per criterium staan in die commit. Bij het bouwen kwamen erbij: `N1 het pincet tussen twee stappen` (rood
  zonder herstel: een sluiting in een beeld zonder eigen stap ging verloren) en `N2 twee grenzen in één stap` (rood als
  de scheur altijd vóór de uitsteek komt, zoals op de basis). `N6 begrensd` (van de fysica-ontwerper) is rood met de
  begrenzer uit.
- Lijst van N5: L1–L11 zoals vooraf vastgelegd, plus L12–L14 en een uitbreiding van L9, gevonden bij het bouwen (staat
  in het rondebestand). Twee eigen tests rechtgezet (N6 lang beeld, N9).
- De testduur van de OK-tests ging van ongeveer 13 s naar ongeveer 35 s (vooral het raster van N13 en de proeven van
  N2 over zes beeldreeksen).

## Wat nog niet klopt

- **Het getekende gat loopt achter** als de begrenzer ingrijpt (gat ver omlaag getrokken, druk tot de halve dikte): tot
  ongeveer 0,9 mm vlak voor een scheur omlaag. De krachten blijven die van de volle belasting. N4 ("elk vlekje volgt
  zijn instrument op 1e-9 mm") geldt dan voor de geschaalde toestand. Eén schaal voor alles: een diep pincet verkleint
  ook de getekende deuk van de naald.
- **Uitlezing binnen het werkgebied**: tot 2,2 % van de wet (T0, x = 7 mm: prik na 0,321 in plaats van 0,314 mm);
  in T1 hooguit 0,6 %. N5 eist 1 % "op een heel kussen"; de proeven van ronde 7 liggen binnen 1 %. Buiten het
  werkgebied geldt de wet zelf; op de grens springt de uitlezing met de afwijking daar (A273).
- **Elke last alleen**: de punt, elk gat, bek, schacht en pincet worden elk uitgelezen alsof ze alleen op het kussen
  staan; de tekening is het gezamenlijke evenwicht. Een gat naast de drukkende punt verandert de prikkracht dus niet.
- **Het oppervlak onder een drukkende punt** zakt ongeveer 1,7 keer de puntdiepte (het vlekje volgt de punt gemiddeld).
- **N8** is met de herziene meting van review R11.1 (B7) op deze machine niet gehaald: zie "Review R11.1 verwerkt".
  De 8,2 ms van de eerste meting miste de uitlezing van de maas; de GPU-meting op de laptop ontbreekt.
- Het tekenen leest de maas alleen als de vervorming verandert (sleutel op de vervorming van de simulatie).

## Eigen controle (docs/lessen-uit-reviews.md)

1. Scherm en debrief: gedaan; het paneel toont per beeld de grootste belasting van zijn stappen, gelijk aan de
   boekhouding (N10, L9).
2. Elke tijdstap: gedaan (N2 over 10/30/60/120/1000 Hz en de onregelmatige reeks; twee grenzen in één stap).
3. Grens houdt tegen of heeft gevolg: gedaan (N9, nu met een bek die echt drukt; de begrenzer tekent kleiner maar de
   kracht en de fout blijven; een snelle sleep blijft niet boven de scheurgrens hangen, T2).
4. Drempel volgt de maat: gedaan; vlekje en cel uit `or.tent_sigma_mm`, startfout als de cel te grof is (N7).
5. Benoem de toestand: niet van toepassing (geen nieuwe meldingen behalve het label).
6. Rood kunnen worden: gedaan (N3 mutatie; N2 twee grenzen; pincet tussen stappen; N6 begrensd).
7. Exacte referenties: N5 met sha256 van de bestanden; N11 vergelijkt knopen bitgelijk via JSON van eindige getallen.
8. Controle die kan falen: de hash van N5 faalt bij elke ongemarkeerde wijziging (nagelopen met een difflib-controle).
9. Proeven binnen het bereik: gedaan; N7 met cel 0,85 en 0,95 × de vlekbreedte, E 0 en −0,05.
10. Scanners: N12 scant `kussen.ts` en submappen op getallen en `Number('…')`.
11. Deler positief: gedaan; E, ν, cel, rooster, toplaag, houddiepte, kleinste volume, referentiestijfheid, stap en
    plafond (T7) geven een startfout met het id.
12. Structureel of modelkeuze: de stap, het plafond, het kleinste volume en de maasmaten staan in het register;
    `STEP_EPS` en de halveringen zijn afronding.
13. Bronnen: geen nieuwe bron; alle nieuwe waarden "aanname, eigen modelkeuze".
14. Getallen uit de uitvoer: de getallen hierboven komen uit deze sessie.
15. Toestand die eindigt: gedaan; na loslaten energie 0 en verplaatsing 0 (N6), koppelingen per stap opnieuw.
16. Twee grenzen, beide volgordes: gedaan (N2 twee grenzen).
17. Wat mag veranderen: lijst van N5 vooraf; de vier aanvullingen staan met reden in het rondebestand.
18. Verschillen op onafgeronde waarden: N2 vergelijkt de ruwe waarden.
19. End-to-end racet niet: de nieuwe controle leest alleen een tekst.
20. Tolerantie vervangt mechanisme niet: de prik en de scheur komen uit dezelfde interpolatie als het paneel.
21. Grens in elk beeld: de kaken stoppen per stap (tests van 10.0 ongewijzigd groen).
22. Melding en handeling samen: de scheurmelding noemt de grens die ook in de debrief staat (L9).
23. Zoeker en controle: niet van toepassing.
24. Gebeurtenis volgt de beweging: gedaan; elke stap volgt de weg tussen twee beelden, het raster van N13.
25. Melding op het scherm: end-to-endcontrole van het label in het paneel van T1.
26. Toets beide kanten op: N9 eist dat het midden dieper gaat dan het vlekje; N2 vergelijkt met 1000 Hz.
27. Andere uitkomst, andere versie: `ok-11.1`.
28. Getal in melding uit de boekhouding: de scheurmelding noemt de getoonde grens; de prikmelding en de debrief noemen
    de werkelijke diepte (T5).
29. Elke toestand heeft een uitgang: het raster van N13 (216 combinaties).
30. Geen drempel op de machine: de e2e-controle toetst een tekst.
31. Terugkoppeling: niet van toepassing (geen regellus).
32. Twee handelingen in één stap: gedaan (twee grenzen; één scheurmelding per stap).
33. Kenmerk geen identiteit: niet van toepassing.

## Tegenlezing

Blind, op `da106ea` tegen `c758d0c`. Acht bevindingen, alle verwerkt.

| # | Bevinding | Wat ermee gebeurde |
| --- | --- | --- |
| T1 | Het moment van de grens binnen een stap werd niet getoetst (scheur aan het eind van de stap bleef groen) | Test `T1 moment van de grens`: plek binnen 2 % van de wet en gelijk aan 36 mm/s op 0,01 mm, tijdstip op 0,5 ms, bij 36 en 360 mm/s. Rood bij beide mutaties van de tegenlezer |
| T2 | Boven 400 mm/s bleef de last boven de scheurgrens (tot 7,38 N) en vielen er scheuren weg | Hersteld: opnieuw scheuren binnen de stap (A274). Test `T2 snelle sleep` tot 3000 mm/s: drie scheuren op 2,310 · 4,630 · 6,952 mm, piek 3,5 N. Op de code ervoor rood (derde scheur op 7,2 mm bij 500 mm/s) |
| T3 | `N7 maas` vergeleek waarden die per definitie de wet zijn | De test leest nu de werkelijke prikdiepte en de plek van de eerste scheur; rood bij de mutatie × 1,1 op u2 |
| T4 | Buiten de fijne zone week de uitlezing tot een factor 2 af | Hersteld: buiten het werkgebied de wet (A273), label aangevuld. Test `T4 en T5` op zeven plekken in T1 en T0, binnen 2,5 %; op de code ervoor rood (5,7 % op x = 8). Rood als de maas overal leest |
| T5 | Melding en debrief noemden de diepte van de wet, niet de werkelijke | Hersteld: de werkelijke diepte; in dezelfde test, op 0,002 mm |
| T6 | De bek raakte het kussen in N9 nooit | De test laadt de naald voorin en leest het vlekje van de bek; rood als de bek het kussen niet indrukt |
| T7 | Stap of plafond van nul of minder gaf geen startfout | Hersteld, test `T7 startfouten`; op de code ervoor rood |
| T8 | De sprongtest vergeleek dezelfde stappen; de scan sloeg constanten en `sim.ts` over | Sprong tegen honderd beelden van 1 ms; de scan toetst constanten (geen rekenuitdrukking, uitleg erboven) en de delen van `sim.ts` uit 11.1 |

Niet nagespeeld, door de tegenlezer noch door mij: de risicolaag van MA (`checkRisks`) controleert per beeld en niet
per stap, zoals vóór 11.1. Een risicostructuur die tussen twee beelden wordt geraakt en weer verlaten, kan zo gemist
worden; dat staat open voor de review.
(Review R11.1, B2: nagespeeld en hersteld; de risicolaag oordeelt nu per fysicastap.)

## Modelwissels

- `fysica-ontwerper`, inzet 1 van 2 voor 11.1. Vraag: waarom klapt de getekende maas om bij een gat dat 2 mm wordt
  meegetrokken (`N6 lang beeld`, kleinste volume −0,38), en wat is de kleinste gezonde wijziging. Eerst zelf geprobeerd:
  houddiepte 0,5–2 mm, ν 0,3, toplaag 0,4 en 1,5 mm (alle nog omgeklapt). Opgeleverd: oorzaak (de lineaire oplossing,
  niet de maas; fijnere lagen of een breder vlekje helpen niet) en de begrenzer van de getekende toestand met test.
  Overgenomen; de OK-tests en de volledige controle zijn daarna groen.

## Review R11.1 verwerkt (5 december 2026)

Issue #57, op `main` `0838203`. Branch `ronde-11-1-herstel-r11-1`. De vier proeven die de reviewer als script gaf
(B1–B4) gaven hier exact zijn uitkomsten; B5 en B7 zijn nagespeeld met zijn beeldreeks en opstelling. Alle zeven
bevindingen zijn verwerkt, elk met een test die op `main` faalde.

| # | Wat er was | Wat er nu is | Test (faalde op `main`) |
| --- | --- | --- | --- |
| B1 | Naaldpunt en pincet op dezelfde vlek: twee gelijke rijen in de gezamenlijke oplossing, pivot nul, energie NaN, 6210 coördinaten niet eindig | Een pivot onder 1e-9 van zijn diagonaal meldt een afhankelijke set; die krijgt een zeer kleine meegeving. Contacten die elkaar tegenwerken geven geleidelijk mee, meer naarmate ze harder tegenwerken (A281, na de tegenlezing). Contacten die het eens zijn, zijn bitgelijk aan voorheen; de krachten per instrument veranderen niet | `B1 proef`, `B1 bijna` (0 tot 0,01 mm ernaast, zes dieptecombinaties), `B1 andere volgorde en drie`, `B1 afhankelijk zonder samenvallen`, `B1 tegengesteld`, `B1 twee gaten`, `B1 in de simulatie` (T0 en T1) |
| B2 | MA keek per beeld naar de risicostructuren: 12 mm door de sinus coronarius in één beeld van 100 ms gaf geen treffer (+1,374 mm), in twaalf beelden wel (−3,389 mm) | Na elke fysicastap, langs de weg van de naald binnen die stap, met het tijdstip van de treffer (A282) | `B2 door de structuur`, `B2 insteek en erdoor`, `B2 erdoor en eruit`: treffer, tijdstip en vrije afstand gelijk bij 1, 2, 3, 5 en 12 beelden en een onregelmatige reeks |
| B3 | T0 oordeelde aan het eind van de stap: "Doel 1 geraakt (0,0 mm)" en het gat op het doel, terwijl de aanraking 7,2 mm en de prik 4,61 mm ernaast vielen | De eerste aanraking op haar eigen plek en tijdstip; het gat waar de punt was bij de prik; gebeurtenissen in tijdsvolgorde (A283) | `B3 proef`, `B3 omgekeerd`, `B3 tussenin`, `B3 laatste doel`, `B3 recht omlaag` |
| B4 | Het paneel hield de zwaarste stap van het beeld vast bij de maas van de laatste stap: vlak kussen, 0,063 N | `sim.force` is de laatste stap, `sim.forcePeak` de zwaarste van het beeld; het paneel noemt beide (A284) | `B4 proef`, `B4 beeldsnelheid`, `B4 grens binnen het beeld`; end-to-end: beide rijen in het paneel |
| B5 | `T2 snelle sleep` bood bij 500–3000 mm/s steeds 432 mm/s aan; bij echte 3000 mm/s kregen de scheuren de tijden 2,673, 5,359 en 8,046 ms (de punt was er na 0,770, 1,543 en 2,317 ms) | De testhulp kapt het laatste beeld op het eindtijdstip af en de test leest de aangeboden snelheid terug; het tijdstip binnen een stap volgt de vastgelegde weg van de hand (A285) | `T2 snelle sleep` (36–3000 mm/s bij 60 en 1000 Hz, elk scheurtijdstip tegen de vastgelegde beweging), `T2 wisselende snelheid binnen één stap` (vijf beeldreeksen) |
| B6 | N5 bleef groen als een heel testbestand ontbrak | N5 vergelijkt de namen met de verwachte verzameling | `N5 volledig`: ontbrekend, onbekend, veranderd en een label buiten de lijst |
| B7 | De N8-meting stopte na `sim.update` en miste de gezamenlijke oplossing (die pas bij de eerste uitlezing van de maas wordt gerekend); in de opstelling van de pull request prikte de naald in plaats van te glijden | Het script meet beelden van precies twee stappen met één uitlezing, in de opstelling van de reviewer, koud en warm, opwarming apart, en stopt met een foutcode als de naald niet glijdt | Het script controleert zichzelf (twee stappen per beeld, fase, gegleden afstand, pincet drukt) |

### N8 opnieuw gemeten

`scripts/dev/r11_fysica_ok.mjs --rondes=5` op de build van deze branch, headless Chromium met softwarerendering op
de meetmachine van deze sessie (4 kernen, geen GPU); 85 beelden per ronde na zes beelden opwarming. A is alleen
`sim.update`, B met één uitlezing van de maas (de maat voor N8).

| | A p95 | B mediaan | B p95 | B hoogste | beelden boven 8 ms |
| --- | --- | --- | --- | --- | --- |
| Koud (elke vlek onder de instrumenten is nieuw) | 16,9 ms | 10,0 ms | **19,3 ms** | 29,3 ms | 265 van 425 |
| Warm (hetzelfde stuk nog een keer) | 5,0 ms | 4,3 ms | **8,3 ms** | 21,2 ms | 24 van 425 |

Opwarming (hoogste van de eerste zes beelden per ronde): koud B 23 tot 50 ms, warm B 6 tot 14 ms. De naald gleed in
elke ronde en in elk gemeten beeld (fase indrukken, 11,9 tot 12,0 mm, gebeurtenis "glijdt", geen insteek, geen beeld
zonder deuk); het pincet drukte 1,30 N. Gemeten op de code na de eerste tegenlezing (`d66e139`), met de strengere
controle per beeld; de meting op `900f1c8` gaf koud 24,4 ms en warm 9,8 ms (B p95): het verschil is spreiding van de
machine, het herstel veranderde de rekenweg van dit geval niet.

**N8 (hooguit 8 ms p95) is op deze machine niet gehaald**, koud niet en warm net niet. De reviewer mat op zijn
machine p95 A/B 7,1/9,6 ms in de eerste ronde en 1,3/3,8 en 1,2/3,7 ms daarna. Waar de tijd zit: (1) de eerste keer
dat een instrument een roosterpunt van het kussen bezoekt, wordt de kern van dat punt opgelost (één voorwaartse
substitutie over de hele maas per kern; koud ongeveer anderhalve kern per beeld); (2) elke uitlezing van de
gezamenlijke toestand kost één terugwaartse substitutie over de hele maas (het verschil tussen A en B, warm
ongeveer 3 ms). Beide zijn rekenwerk, geen modelgedrag. Niet in deze herstelronde opgelost; het voorstel staat in
de werkstand (kernen van het werkgebied vooraf rekenen tijdens de ruisvloer; de uitlezing uit bewaarde kernen
optellen in plaats van per beeld terug te substitueren).

### Wat hierdoor verandert voor de gebruiker

- Geen NaN-kussen meer als de naaldpunt en het pincet op dezelfde plek staan.
- In MA telt een structuur die binnen één beeld wordt geraakt en weer verlaten.
- In T0 beslist de plek van de eerste aanraking, niet waar de punt aan het eind van de stap was.
- Het paneel heeft een rij erbij: "Grootste belasting binnen dit beeld". "Belasting van het weefsel nu" hoort bij
  het kussen dat getekend is.
- Het model heet `ok-11.1.1`: een export van `ok-11.1` wordt als een ander model gemeld (A289).
- Tegendruk met het pincet vlak naast een uitstekende naaldpunt tekent een kussen dat geleidelijk verandert, zonder
  groef of ingeklapt beeld.
- Tijdstempels van prik, uitsteek, scheur, doel en mis kunnen bij een beeldsnelheid die geen deler van 120 Hz is
  een fractie van een stap (hooguit 8,3 ms) verschuiven; bij 10, 30, 60 en 120 Hz zijn ze bitgelijk aan voorheen.

### Wat nog niet klopt

- N8, zie boven.
- A282: de risicolaag volgt de weg van de hand, de fysica binnen een stap alleen de rechte weg: een uitstap die binnen
  één stap heen en terug gaat, geeft een treffer maar geen scheur. Een structuur dunner dan 0,25 mm kan nog gemist
  worden.
- A283: een beweging die binnen één fysicastap het weefsel in en weer uit gaat (alleen boven 120 Hz) geeft in T0 de
  aanraking, maar geen prik en geen gat.
- A283: knikt de weg binnen één fysicastap, dan ligt het gat van een prik op de rechte lijn van de stap en niet op de
  echte weg (1,7 mm bij een knik van 2,5 mm in beelden van een halve stap; 0,35 mm bij 144 Hz).
- A281: weefsel dat klem zit tussen twee instrumenten is niet gemodelleerd (V250). Contacten die elkaar tegenwerken
  worden getekend met een meegeving; de drie getallen daarvan zijn keuzes voor de tekening, zonder bron.
- A281: twee instrumenten die elkaar op 0,7 tot 2 mm tegenwerken (tegendruk met het pincet vlak naast een uittentende
  naaldpunt) tekenen de harde oplossing, en die is steil: +0,2 en −0,3 mm op 0,9 mm geeft ±1,6 mm ernaast. Dat was in
  11.1 al zo. De meegeving kan niet eerder beginnen zonder het beeld van een gewone hap te veranderen (de kaken van de
  naaldvoerder naast het insteekgat).

### Buiten het spoor geraakt

- `apps/web/src/screens/Ok.tsx`: twee rijen in het paneel (B4: "Belasting van het weefsel nu" en "Grootste belasting
  binnen dit beeld", `data-testid="ok-load-peak"`).
- `e2e/run.mjs`: één controle (B4).

### Eigen controle (lessen 36–38, nieuw uit deze review)

36. Twee voorwaarden op dezelfde plek: gedaan (B1, zeven tests).
37. Elke laag per stap: gedaan voor de risico's van MA, T0, het paneel en de tijdstempels. Nagelopen op andere
    plekken die na een beeld oordelen: het pincet staat aan het eind van een beeld waar de hand het zette en een
    sluiting telt bij het eind van het beeld (A270, ongewijzigd, staat in het paneel van het pincet); `AnnulusTask.sync`
    loopt nu ook per stap.
38. Test en meting: gedaan (B5 leest de aangeboden snelheid terug; B7 controleert zichzelf; B6 vergelijkt de namen).

### Eerste tegenlezing van het herstel (T1–T8)

De subagent `tegenlezer`, blind, in een eigen werkmap, op commit `900f1c8` tegen `main` `0838203`, met de opdracht
elke bevinding een mutatieproef te geven. Acht bevindingen; zeven verwerkt met een test die eerst faalde, één deel
afgewezen met een proef.

| # | Wat hij vond | Wat ermee gedaan is |
| --- | --- | --- |
| T1 | T0 zocht de eerste aanraking langs de rechte lijn tussen twee stappen; bij een gebroken weg binnen een stap lag ze op de verkeerde plek | De aanraking volgt de vastgelegde weg van de hand (`touchAt`). Tests `B3 gebroken weg` en `B3 tik`. Rest: A283 |
| T2 | Tegengestelde contacten vlak naast elkaar: op 0 mm halverwege, op 0,0001 mm een ingeklapt beeld (begrenzing 0,00024, 1,10 N·mm) en 3 mm verderop een groef van 1,6 mm | De meegeving loopt geleidelijk op met hoe hard de contacten elkaar tegenwerken (A281). Tests `B1 geen sprong` (ruim 320 afstanden van 6 mm tot 0, voor drie paren), `B1 eens` en `B1 gewone hap`. Zijn proef in de simulatie geeft nu op 0,0001 mm 0,0007 N·mm, begrenzing 1 en −0,015 mm op 3 mm afstand. Een eerste versie (drempel 1,5) veranderde ook het beeld van een gewone hap met naaldvoerder (tot 0,2 mm); zelf gevonden bij het opnieuw maken van de referentie van 11.2a, hersteld met de drempel op 8 en de test `B1 gewone hap` |
| T3 | De risicolaag keek aan het eind van elke stap; een structuur die binnen één stap wordt geraakt en verlaten, werd gemist | De weg binnen de stap wordt geveegd (A282). Test `B2 binnen één stap` (beelden van 50, 25, 8,3 en 4,2 ms) |
| T4 | Het herstel verandert uitkomsten, maar het model heette nog `ok-11.1` | `ok-11.1.1` (A289). Test `Model: een export van vóór het herstel`, met een export gemaakt op `0838203` |
| T5 | De N8-meting controleerde het glijden en drukken niet in elk gemeten beeld | Het script eist per gemeten beeld de fase indrukken, een ingedrukte maas en een drukkend pincet, en stopt anders met een foutcode |
| T6 | De B1-tests maten de energie bij contacten die meegeven niet; "drie vlekken op één lijn" bewees niet dat de afhankelijke tak bereikt werd; de pivotgrens kon van 1e-9 naar 1e-15 zonder rode test | Test `B1 energie` (½ u·K u uit de getekende verplaatsing, zeven toestanden); de lijntest eist nu pivot nul. De pivotgrens: afgewezen met een proef, zie onder |
| T7 | Een regel met een N5-merk toevoegen kon een oude verwachting uitschakelen | N5 legt ook de gemerkte regels zelf vast (hash per bestand). Test met een toegevoegde `// N5 L16`-regel |
| T8 | Twee takken van de weg van de hand (`wayOf`, `trail`) waren niet getoetst | De klemmen zijn weg: de eerste doorgang telt (A285). Tests `T2 wisselende snelheid` (heen, terug en verder; eerst de andere kant op) en `Weg: na een beeld waarin de naald is losgelaten` |

Afgewezen deel van T6 (de waarde van de pivotgrens): met de grens op 1e-15 in plaats van 1e-9 wijkt het beeld van twee
contacten die het eens zijn op 1e-8 tot 6e-5 mm van elkaar hooguit 2e-5 mm af van dat van het diepste alleen, en met
1e-9 hooguit 2e-5 mm: geen meetbaar verschil. De grens bewaakt alleen de deling; waar ze precies ligt, bepaalt het
beeld niet. Wat wel getoetst is: zonder bewaking (`-1`) vallen `B1 bijna`, `B1 afhankelijk zonder samenvallen` en
`B1 geen sprong` om.

Mutatieproeven op de nieuwe tak van het kussen (elk teruggedraaid):

| Mutatie in `kussen.ts` | Rood |
| --- | --- |
| De energie altijd als ½ Σ λ · doel | `B1 energie`, `B1 geen sprong` |
| Nooit meegeven | `B1 tegengesteld`, `B1 twee gaten`, `B1 geen sprong`, `B1 energie` |
| Altijd de volle meegeving | `B1 proef`, `B1 bijna`, `B1 afhankelijk zonder samenvallen`, `B1 geen sprong`, `B1 eens`, `B1 energie` |
| De volle meegeving zodra de drempel gehaald is (een sprong) | `B1 geen sprong` (op 1,11 mm: 0,862 mm verschil tegen een grens van 0,068 mm) |
| De drempel op 4 in plaats van 8 | `B1 gewone hap` (meegeving bij 4,2) |
| De volle meegeving pas bij 200 in plaats van 24 | `B1 geen sprong` |
| De bewaking van de pivot uit | `B1 bijna`, `B1 afhankelijk zonder samenvallen`, `B1 geen sprong` |

De tweede tegenlezing zou volgens het besluit van 3 december op het tweede model draaien; die brak af op de
verbruiksgrens van dat model. Ze is daarom opnieuw gedaan met de subagent `tegenlezer` zoals hij is, blind voor de
eerste.

### Tweede tegenlezing van het herstel

Dezelfde subagent, blind voor de eerste, op commit `d66e139` (na de eerste tegenlezing). Hij speelde de proeven uit
het issue na (B1: 0,0043 N·mm, geen niet-eindige coördinaat; B2: treffer bij 1 en 12 beelden, −3,490 mm, 22,92 ms;
B3: "Naast het doel (7,2 mm)", gat op de plek van de prik; B4: nu 0 N, piek 0,0628 N; B6: "ontbreekt") en gaf B1–B6
en de nieuwe mechanismen elk een mutatieproef (33 mutaties; 30 rood, 3 groen: de twee van punt 5 en een gelijkwaardige
kortsluiting in `touchAt`). Zes punten, geen blokkerend.

| # | Wat hij vond | Wat ermee gedaan is |
| --- | --- | --- |
| 1 (belangrijk) | Het tijdstip van een risicotreffer volgde de stap, niet de hand: 4 ms stilhouden en dan 12 mm in 1 ms gaf de treffer op 1,91 ms, vóór de hand bewoog; de lijst van gebeurtenissen stond niet op tijd; scheur en terugtrekken via het insteekgat vielen aan het eind van de stap | Verwerkt (A282, A285). De risicolaag loopt de vastgelegde weg van de hand af; `leaveByEntry` krijgt het moment van de doorgang; de lijst blijft gesorteerd. Tests `B2 het tijdstip volgt de hand` (vijf gevallen), `B2 eruit via het insteekgat`; `B2 binnen één stap` deelt nu door de duur van de beweging zelf |
| 2 (klein) | T0, een geknikte weg binnen één stap: de aanraking volgt de echte weg, het gat ligt op de rechte lijn (1,735 mm ernaast; 0,347 mm bij 144 Hz) | Nagespeeld, klopt. Niet opgelost: het vraagt een fysicastap die de beeldeinden volgt, en dat is het ontwerp van de vaste stap (A285). Vastgelegd in A283 en onder "Wat nog niet klopt" |
| 3 (klein) | Heen en terug door een structuur binnen één stap liet geen treffer achter | Verwerkt met punt 1: test `B2 heen en terug binnen één stap` |
| 4 (klein) | Contacten die elkaar tegenwerken gaven al op 1 tot 2 mm mee, en ook in een gewone hap (de bek naast het insteekgat, 0,195 mm); het paneel zei niets over het meegeven | Het eerste had ik zelf al gevonden en hersteld (drempel 8, test `B1 gewone hap`). Het label is toegevoegd aan de tekst van het weefselmodel in paneel en debrief (test `B1 label`) |
| 5 (klein) | De kwadratische overgang wordt niet gemeten; het zachte pad voor één instrument met afhankelijke koppelingen is vanuit de simulatie onbereikbaar | Overgang: afgewezen; lineair en kwadratisch zijn beide zonder sprong, de test eist geen sprong en niet de vorm. Zachte pad: test `B1 één instrument met twee koppelingen op dezelfde vlek` op het kussen zelf; zonder dat pad rood |
| 6 (informatie) | N8 op zijn machine: koud 20,6 ms, warm 8,5 ms (B p95) | Komt overeen met de meting hierboven; N8 blijft open |

Mutatieproeven op wat hierna veranderde (elk teruggedraaid): het tijdstip van de treffer op het eind van de stap
(vier B2-tests rood), alleen de rechte weg (vier rood), de lijst niet gesorteerd (twee rood), terugtrekken weer aan
het eind van de stap (één rood), het zachte pad voor één instrument uit (één rood).

Het model en de tests van 11.1 zelf (N1–N13) kregen in deze lezing geen eigen mutatieproef; alleen waar ze met B1–B7
samenvallen.
