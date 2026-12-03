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
- **N8** ligt op de grens (8,2 ms p95 op deze machine); de GPU-meting op de laptop ontbreekt.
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

## Modelwissels

- `fysica-ontwerper`, inzet 1 van 2 voor 11.1. Vraag: waarom klapt de getekende maas om bij een gat dat 2 mm wordt
  meegetrokken (`N6 lang beeld`, kleinste volume −0,38), en wat is de kleinste gezonde wijziging. Eerst zelf geprobeerd:
  houddiepte 0,5–2 mm, ν 0,3, toplaag 0,4 en 1,5 mm (alle nog omgeklapt). Opgeleverd: oorzaak (de lineaire oplossing,
  niet de maas; fijnere lagen of een breder vlekje helpen niet) en de begrenzer van de getekende toestand met test.
  Overgenomen; de OK-tests en de volledige controle zijn daarna groen.
