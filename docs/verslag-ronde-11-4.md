# Verslag ronde 11.4 — verschillende weefsels (OK-spoor)

Criteria W1–W10 in `docs/rondes/ronde-11.md` (deel E), besluiten van 11 december 2026. Gebouwd op 16 december 2026 op
`ronde-11-4-weefsels`, gestapeld op `ronde-11-3-gaten` (#93). Model blijft `ok-11.3`.

## Wat er veranderde

- **Vier weefsels**: oefenkussen (het bestaande, bitgelijk), dun atrium, kwetsbare aorta en prothese. Een weefsel is een
  blok van dat materiaal met eigen dikte, E, prik-, snij-, scheur- en doorsnijkracht, wrijving, zijwaartse stijfheid,
  verbleekkracht en terugveer (`weefsel.ts`). De fysica is niet veranderd: dezelfde handeling raakt een andere grens.
- **Register**: dertig nieuwe waarden `or.weefsel_<weefsel>_<veld>` (placeholder, eigen modelkeuze, geen bron); het kussen
  gebruikt zijn bestaande ids. Startfouten noemen het register-id (dikte, E, krachten, terugveer in (0, 1]).
- **Keuze op het scherm** vóór T0 en T1 (niet bij MA); een andere keuze begint de taak opnieuw. Het beeld toont de kleur en
  de dikte van het weefsel; een prothese verbleekt niet (geen kleur, geen streepje in de krachtbalk).
- **Debrief en paneel** noemen het weefsel en de grens met het getal; een maat `weefsel` zegt dat het een blok is, geen
  echte wand, wat niet is gemodelleerd en dat alles placeholder is. Een lekkende prothese zegt dat het lek van het
  materiaal komt, dat het een niet-poreuze prothese zonder dichtingsmiddel is en dat dit niet met een bron is nagekeken
  (besluit 3); is het gat ook door de techniek opgerekt of gescheurd, dan zegt ze dat apart.
- **Export** formaat `dsim-or-poses/7` met een blok `weefsel` alleen voor een ander weefsel dan het kussen; het kussen
  houdt formaat 6 byte voor byte. Een ongeldig blok of niet-passende parameters worden geweigerd met de reden.

## Uitslag van de meting (W3), uit de uitvoer van deze sessie

Per gat (insteek | uitsteek), standaardnaald 5-0, zoals in de tabel van deel E; de test `W3 zelf handelen` meet precies
deze uitslagen (de prothese met de regel "terugveer × gatbreedte > draad"): goede steek dicht in kussen, atrium en aorta,
lekt in de prothese; 1 mm zijwaarts scheurt alleen in de aorta; de draad dwars doorhalen snijdt door in atrium en aorta;
een hap van 2,6 mm gaat door de onderkant van atrium en prothese. Lekdruk van een goede steek: atrium < kussen < aorta.
Grenzen per weefsel: net onder en net boven de gemeten belasting scheurt het gat en snijdt de draad wel en niet.

## Het pincet (W6, `proef3_pincet.ts`)

Everteren tot 20°, 40°, 60° en 80°: kussen vast tot 40°, atrium en aorta tot 60° (daarboven glipt de rand door het
volume van een cel); de prothese glipt al bij de eerste kanteling, met de melding dat de kracht van de greep de
houdkracht van 1,0 N haalde. Het pincet is niet per weefsel afgesteld (10.3): dit is gemeten en gelabeld.

## Rekentijd (W10, `proef2_rekentijd.ts`, Node, meetmachine van de cloudsessie)

Start van de taak (de maas van het weefsel één keer opbouwen, met pincet): kussen 1149 ms, atrium 1382 ms, aorta 1387 ms,
prothese 878 ms; een tweede start van hetzelfde weefsel 0,5–0,9 ms. Fysicastap tijdens een steek: 0,2–0,4 ms gemiddeld
(grens van P12: 4 ms). **De eis "de start blijft onder 1 s" is op deze machine niet gehaald, ook niet voor het kussen
zelf (1149 ms, dat is de koude eerste start met de wondmaas en de JIT)**; de maas wordt per spec bewaard, dus alleen
de eerste poging per weefsel betaalt. Voorstel: de maas van het gekozen weefsel opbouwen terwijl de ruisvloer wordt
gemeten (zoals voor 11.1 al voorgesteld); dat is een apart subdoel en raakt de rekentijd, niet de uitkomst.

## Tegenlezing (subagent `tegenlezer`, blind)

| Punt | Bevinding | Wat ermee gebeurde |
| --- | --- | --- |
| T1 (blokkerend) | Het profiel overschreef de schaling van de naald: in elk weefsel gaven alle naalden dezelfde krachten | Profiel eerst, naald erna; test `T1`, naspelen controleert profiel én naald (A339, les 46) |
| T2 (blokkerend) | De prothese zei "niet van de techniek" ook bij een door de techniek gescheurd gat | Tweede tekst voor opgerekt of gescheurd; test `T2` |
| T3 | De kanaallengte in de drukproef werd door geen test gemeten | Test `T3` (dikkere prothese laat minder door); met de mutatie `kanaal: 4` rood |
| T4 | De leerboekhap lag in 2 mm op de grens "te diep" | Prothese 2,5 mm (A338, les 47); test `T4` (marge 0,25 mm in elk weefsel) |
| T5 | Een ongeldige weefselexport werd geweigerd zonder reden | De reden met register-id wordt doorgegeven; test `T5` |
| T6 | Paneel en debrief noemden in een ander weefsel nog "het kussen"; de prothese hield een verbleekstreepje; dubbele spatie | `voorWeefsel`, geen streepje en eigen tekst voor de prothese; test `T6`; e2e |
| T7 | Kleur, dikte en verbleken in het beeld werden niet getoetst | `verbleekt()` is één functie voor beeld en balk (test `T7`); e2e voor de prothese; kleur en dikte alleen met het oog (schermafdruk) bekeken |
| T8 | De grens van `or.min_depth_mm` werd nooit getoetst | Test `T8` op `checkDikte` |

Mutaties die rood werden (les 6): `kanaal: 4` (T3); de E van het weefsel niet aan de maas geven (W3 lekdruk); de terugveer
niet aan de drukproef geven (W3, W3 mutatie).

## Eigen controle tegen de lessen

1, 28: berichten en paneel lezen dezelfde waarden (`p.tearForce`, `p.cutThroughForce`), test `W4`. 2, 37: W5 bij vijf
beeldsnelheden en de onregelmatige reeks. 3: de bestaande grenzen met hun gevolg. 4, 47: dikte tegen `or.min_depth_mm`,
`or.same_hole_mm`, toplaag en houddiepte (W1, T8, T4). 5: "dicht in deze proef" blijft; de prothese zegt het materiaal.
6: mutaties hierboven. 9, 10, 12: N12-scan op `weefsel.ts`. 11: startfouten met id. 15: het weefsel blijft de hele taak.
16, 26, 40: W3 net onder en net boven. 17, 35: alleen de lijsten van N5, P7 en Q7 wijzigden (Q7 R5). 19, 25: e2e kiest vóór
de start en leest de meldingen. 27: het kussen houdt formaat 6 en model `ok-11.3`; het blok zit alleen in formaat 7. 29: W6.
30: W10 zonder harde grens. 33: export en naspelen vergelijken de drukproef zelf. 36–39: niet van toepassing. 43: geen
nieuwe niet-beoordeelde gevallen. 44: de wond-maas volgt de dikte (W6 pincet). 45: de prothese-oorzaak (T2). 46: nieuw.

## Wat nog niet klopt

- Start van de taak boven 1 s op de meetmachine (zie W10).
- De waarden van de weefsels zijn eigen modelkeuzes zonder bron (V275); de prothese lekt bij elke steek (V276, met voorrang).
- Geen dunne wand, geen steek door de volle wand, geen lagen (ronde 13).
- Het pincet is niet per weefsel afgesteld (10.3); in de prothese glipt de rand direct.
- (De zware IC-test `r6bA4` was rood door de OK-registers; dat is door #96 en #101 hersteld.)

## Aannames en vragen

A330–A345; V275–V280.

## Review R11.4 verwerkt (issue #108, herstel op `ronde-11-4-herstel-r11-4`)

De reviewer (R2 achteraf, beoordeelde commit `ce059c7`) vond acht punten; elk is eerst nagespeeld met zijn invoer, en de
tests staan in `apps/web/src/ok/ronde11-4.test.ts` onder "Review R11.4". Een mutatie van elk herstel (afstandsmarge weg,
lek niet toegepast, uitslag niet vergeleken, schaling genegeerd, effectieve waarden weg, verbleken niet getoetst) maakt de
bijbehorende test rood.

| | Bevinding | Uitkomst |
| --- | --- | --- |
| B1 (blokkerend) | Doorhalen in de aorta bij 120 Hz bewaart de steek, bij andere snelheden niet | Nagespeeld (120 Hz: 0 doorsnijdingen, 1 steek; de rest 1 en 0). Oorzaak: `Math.ceil(afstand / 0,25)` rondde 1,25 mm (precies vijf deelstappen) op tot zes. Herstel: dezelfde marge als voor de tijd (A340). Nu bij elke snelheid en elke deelstapgrootte gelijk. Convergentieproef niet gedaan (V279). |
| B2 (blokkerend) | Een ander register na het exporteren verandert de drukproef, `same` blijft waar | Nagespeeld. Herstel: het blok `weefsel` bewaart de instellingen en de uitslag per gat; het naspelen gebruikt de instellingen en vergelijkt de uitslag; oude bestanden zeggen dat de drukproef niet is vergeleken (A341). Het kussen blijft byte voor byte. |
| B3 | Een export met snijdende naald wordt na herkalibratie geweigerd | Nagespeeld. Herstel: het blok bewaart de schaling van de naald, de controle gebruikt die (A341). T5 blijft. |
| B4 | Paneel en debrief noemen andere grenzen dan `sim.p` | Nagespeeld. Eén functie met de grenzen van de poging; de basis van het weefsel staat apart (A342). |
| B5 | Een export kan een prothese laten verbleken | Nagespeeld. Verbleken volgt het materiaal; tegenspraak wordt geweigerd (A343). |
| B6 | W3 en W1 leggen het lek van de prothese als getal vast | Aangenomen. W3 leidt de verwachting af van de terugveer (0,20 en 0,90); W1 pint de terugveer niet meer; het besluit van 11 december staat als aparte test. |
| B7 | Eerste start boven 1 s | Niet verwerkt, met reden: de tijd zit in het bouwen van de maas (eerste keer per weefsel 0,9–1,6 s, daarna <1 ms). Een echte oplossing verandert de stroom van het scherm; voorstel in V280. |
| B8 | Het scherm noemt ander weefsel nog "het kussen" | Nagespeeld (modeluitleg, T0-instructie, slepen, beschrijving van het beeld). Herstel met dezelfde tekstomzetting; e2e controleert de aorta. |

### Tegenlezing van het herstel (subagent `tegenlezer`, blind): T1–T7

| | Bevinding | Uitkomst |
| --- | --- | --- |
| T1 | `nietVergeleken` bereikt het scherm niet; "gelijk" zegt te veel | Verwerkt: het scherm toont de zin; geen melding bij MA; test op de API. |
| T2 | B1 verandert de uitkomst van bestaande invoer, het model bleef `ok-11.3` (les 27) | Verwerkt: model `ok-11.4` (A344), tests en lijsten N5/P7/Q7 mee. |
| T3 | De terugveer staat twee keer in het blok; tegenspraak werd aanvaard | Verwerkt: geweigerd met reden en register-id. |
| T4 | Beschadigd blok `drukproef`: TypeError of verkeerde diagnose | Verwerkt: geweigerd met reden in het Nederlands. |
| T5 | De reden van een beschadigde schaling of instelling bereikte de gebruiker niet | Verwerkt (`KussenFout`). |
| T6 | Nog twee teksten zeggen "kussen" (pincetdruk, glipgrens `tafel`) | Verwerkt; de test kijkt nu naar alle resultaten. |
| T7 | De drukproef rekent ook met maaswaarden uit het register die niet in het blok staan | Niet gebouwd, vastgelegd (A345): bestond al, `same: false` meldt het. |

Gestapeld op niets meer: #93 en #98 staan in `main`. Er is geen referentie-export opnieuw gemaakt: de wijziging van B1 raakt alleen
een doorhaalbeweging waarvan de afstand een veelvoud van 0,25 mm is.
