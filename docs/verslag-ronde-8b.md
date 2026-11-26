# Verslag ronde 8b: vrij oefenen in de OK (release R2.8b)

Doel: met een techniek experimenteren. Een eigen poging opnieuw starten vanaf een gekozen steek, en zien wat één steek
met één verandering had gedaan, terwijl al het andere gelijk blijft. Vrij oefenen stond in het plan als één ronde voor
OK en IC; net als bij ronde 5 en 8 in delen, zodat elke ronde één doel houdt. De OK gaat voor, omdat oefenen en
experimenteren met procedures het belangrijkste is. De IC volgt in ronde 8c.

## Eerst zelf gekeken

Stand R2.8:
- Na een poging was er alleen "Nog een poging": alles opnieuw, ook de landmarks en de ruisvloer. Wie de zesde van
  acht steken wilde overdoen, moest de eerste vijf opnieuw zetten, en die werden nooit precies hetzelfde.
- Wat een steek met één verandering had gedaan (een millimeter verder naar buiten, dieper, anders gekanteld) was niet
  te zien: opnieuw proberen met de hand verandert altijd meer dan één ding.
- Een poging was niet na te spelen. De export bevatte de standen van de naald met hun tijdstip, maar niet de stap per
  beeld, het doortrekken met de spatie, de landmarks en het afronden.
- De fysica en de taak zijn wel deterministisch: dezelfde invoer geeft dezelfde uitkomst. Dat maakt overdoen en wat als
  mogelijk zonder iets te benaderen.

## Wat er veranderde

**Naspelen (J1).** De simulator legt elke invoer vast: elke beeldstap met zijn duur en de stand van de naald, het
doortrekken met de spatie, de landmarks, overslaan en afronden. Dezelfde invoer met dezelfde parameters geeft precies
dezelfde poging: dezelfde steken, gaten, fouten, geraakte structuren, gebeurtenissen en kernmaten. Dat geldt ook voor
een poging door de echte beeldlus, met de wisselende duur van elk beeld (end-to-end gecontroleerd). De export
(formaat `dsim-or-poses/4`) bevat de invoer, zodat een poging ook uit de export na te spelen is.

**Opnieuw vanaf een steek (J2).** In het resultaat staat onder "Vrij oefenen" een keuzelijst met de steken. "Opnieuw
vanaf steek k" zet de poging terug tot vlak na steek k − 1, met dezelfde gaten, draden, landmarks en tijd, en geeft een
nieuwe naald. Steek k en alles erna vervallen, ook mislukte happen bij steek k. Werkt in T1 en in MA. Bij een poging
van vijf minuten duurt het terugzetten ongeveer een halve seconde.

**Vergelijken (J3).** Na het overdoen staat in het resultaat de vorige poging naast de nieuwe: per overgedane steek
(plek, afstanden, diepte, oordeel) en in de kernmaten, waarbij wat verschilt vet staat.

**Wat als bij één steek (J4, MA).** Kies een steek en een verandering: 1 mm verder naar buiten of dichter bij de
aanhechting, 1 mm dieper of ondieper, of 10° meer naar de ventrikel of naar buiten gekanteld. De simulator zet de
poging terug tot vlak voor die steek en speelt je eigen beweging opnieuw, verschoven of gekanteld. Naast de steek zoals
je hem zette staat dan of hij nog telt (en zo niet, waarom), waar in- en uitsteek liggen, de diepte, waar de bodem van
de hap ligt, de afstand tot elke risicostructuur en wat er geraakt of krap is. De echte poging verandert niet.

**Eerlijk labelen (J5).** Bij elke wat als staat dat het een berekening van het model is met placeholderwaarden, geen
voorspelling voor een patiënt, en dat het om je eigen beweging gaat, verschoven of gekanteld, niet om een nieuwe
beweging.

**Rondes 7 en 8 blijven gelijk (J6).** De bestaande tests zijn ongewijzigd en slagen.

## Eigen controle

Met `scripts/dev/ok_r8b_wat_als.ts` heb ik een rij van vier steken gezet (beide trigona volgens het leerboek, een
gewone posterieure steek bij de anterolaterale commissuur en een midden posterieur) en voor elke steek elke
verandering laten berekenen. Daarna heb ik de poging nagespeeld en voor elke steek teruggezet.

| Steek | Verandering | Telt | In / uit (mm) | Diepte | Bodem | Kleinste afstand (mm) | Geraakt | Krap |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1: rechter trigonum, leerboek | zoals gezet | ja | 0,7 / 1,3 | 3,0 | 1,7 naar ventrikel | Cx 22,3 · CS 6,5 · His 2,1 · Ao 3,7 | – | – |
|  | 1 mm verder naar buiten (de atriumwand in) | nee: uitsteek_te_ver | – | – | – | Cx 23,1 · CS 6,7 · His 1,4 · Ao 3,2 | – | – |
|  | 1 mm dichter bij de aanhechting | nee: in_blad | – | – | – | Cx 21,6 · CS 6,4 · His 2,9 · Ao 4,2 | – | – |
|  | 1 mm dieper | ja | 1,1 / 1,7 | 4,0 | 2,0 naar ventrikel | Cx 22,2 · CS 6,1 · His 1,6 · Ao 2,9 | – | – |
|  | 1 mm ondieper | ja | 0,3 / 0,7 | 2,0 | 1,2 naar ventrikel | Cx 22,7 · CS 7,1 · His 2,8 · Ao 4,5 | – | – |
|  | 10° meer naar de ventrikel gekanteld | ja | 0,2 / 0,8 | 2,7 | 2,2 naar ventrikel | Cx 22,0 · CS 6,5 · His 3,0 · Ao 4,4 | – | – |
|  | 10° meer naar buiten gekanteld | ja | 1,2 / 1,7 | 3,1 | 1,1 naar ventrikel | Cx 22,7 · CS 6,6 · His 1,3 · Ao 3,1 | – | – |
| 2: linker trigonum, leerboek | zoals gezet | ja | 1,3 / 0,7 | 3,0 | 2,3 naar ventrikel | Cx 1,8 · CS 6,5 · His 21,9 · Ao 3,7 | – | – |
|  | 1 mm verder naar buiten (de atriumwand in) | nee: te_ver | – | – | – | Cx 1,1 · CS 6,7 · His 22,6 · Ao 3,2 | – | – |
|  | 1 mm dichter bij de aanhechting | nee: uitsteek_in_blad | – | – | – | Cx 2,4 · CS 6,4 · His 21,1 · Ao 4,2 | – | – |
|  | 1 mm dieper | ja | 1,7 / 1,1 | 4,0 | 2,7 naar ventrikel | Cx 1,2 · CS 6,1 · His 21,7 · Ao 2,9 | – | – |
|  | 1 mm ondieper | ja | 0,7 / 0,3 | 2,0 | 1,7 naar ventrikel | Cx 2,4 · CS 7,1 · His 22,2 · Ao 4,5 | – | – |
|  | 10° meer naar de ventrikel gekanteld | ja | 0,8 / 0,2 | 2,7 | 2,8 naar ventrikel | Cx 2,3 · CS 6,5 · His 21,5 · Ao 4,4 | – | – |
|  | 10° meer naar buiten gekanteld | ja | 1,7 / 1,2 | 3,1 | 1,6 naar ventrikel | Cx 1,2 · CS 6,6 · His 22,2 · Ao 3,1 | – | – |
| 3: posterieur bij de AL-commissuur, 2 mm recht | zoals gezet | ja | 2,0 / 1,3 | 3,0 | 0,9 naar ventrikel | Cx 0,5 · CS 2,8 · His 29,8 · Ao 8,2 | – | Cx |
|  | 1 mm verder naar buiten (de atriumwand in) | ja | 2,9 / 2,9 | 3,0 | 0,9 naar ventrikel | Cx erdoor · CS 1,9 · His 30,8 · Ao 8,8 | Cx | – |
|  | 1 mm dichter bij de aanhechting | ja | 1,0 / 1,2 | 3,0 | 1,0 naar ventrikel | Cx 1,4 · CS 3,8 · His 28,8 · Ao 7,7 | – | – |
|  | 1 mm dieper | ja | 2,1 / 2,2 | 4,0 | 1,1 naar ventrikel | Cx 0,2 · CS 2,5 · His 29,7 · Ao 7,6 | – | Cx |
|  | 1 mm ondieper | ja | 1,7 / 1,3 | 2,0 | 0,7 naar ventrikel | Cx 1,0 · CS 3,2 · His 29,9 · Ao 8,8 | – | – |
|  | 10° meer naar de ventrikel gekanteld | ja | 1,5 / 1,3 | 2,9 | 1,5 naar ventrikel | Cx 1,4 · CS 3,6 · His 28,8 · Ao 7,9 | – | – |
|  | 10° meer naar buiten gekanteld | ja | 2,5 / 2,5 | 2,9 | 0,4 naar ventrikel | Cx erdoor · CS 1,9 · His 30,7 · Ao 8,7 | Cx | – |
| 4: midden posterieur, 2 mm recht | zoals gezet | ja | 2,0 / 2,0 | 3,0 | 0,7 naar ventrikel | Cx 4,2 · CS 2,7 · His 21,3 · Ao 23,2 | – | – |
|  | 1 mm verder naar buiten (de atriumwand in) | ja | 3,0 / 3,0 | 3,0 | 0,7 naar ventrikel | Cx 3,5 · CS 1,7 · His 22,1 · Ao 24,1 | – | – |
|  | 1 mm dichter bij de aanhechting | ja | 1,0 / 1,0 | 3,0 | 0,8 naar ventrikel | Cx 4,9 · CS 3,6 · His 20,5 · Ao 22,3 | – | – |
|  | 1 mm dieper | ja | 2,1 / 2,1 | 4,0 | 0,8 naar ventrikel | Cx 3,6 · CS 2,4 · His 21,1 · Ao 22,9 | – | – |
|  | 1 mm ondieper | ja | 1,8 / 1,8 | 2,0 | 0,5 naar ventrikel | Cx 4,8 · CS 3,0 · His 21,7 · Ao 23,5 | – | – |
|  | 10° meer naar de ventrikel gekanteld | ja | 1,5 / 1,5 | 2,9 | 1,2 naar ventrikel | Cx 4,9 · CS 3,5 · His 20,9 · Ao 22,6 | – | – |
|  | 10° meer naar buiten gekanteld | ja | 2,5 / 2,5 | 2,9 | 0,2 naar ventrikel | Cx 3,5 · CS 1,7 · His 21,8 · Ao 23,7 | – | – |

Naspelen gaf de poging identiek terug (1361 invoerstappen), en terugzetten vóór elke steek gaf de steken en gaten van
dat moment terug. Wat de tabel laat zien: bij de trigona valt 1 mm naar buiten of naar binnen al buiten de band van
1 ± 1 mm. Bij de anterolaterale commissuur gaat een gewone posterieure steek van 2 mm bij 1 mm verder naar buiten of
10° naar buiten gekanteld door de circumflexa, terwijl 10° naar de ventrikel of 1 mm dichter bij de aanhechting hem
vrijhoudt. Midden posterieur verandert één stap niets aan het oordeel. Dat past bij de waarschuwing van de kaart om de
derde steek "met dezelfde zorg als bij het linker trigonum" te zetten; de getallen zijn modelwaarden.

Gevonden en opgelost:
- Na het afronden kon de spatie nog een steek afmaken. Nu doet de spatie dan niets meer.
- Het automatische einde na de laatste geplande steek zou als invoer van de cursist zijn vastgelegd. Afronden door de
  cursist en het einde van de taak zijn nu gescheiden.
- Krap werd op de volle nauwkeurigheid beoordeeld: een steek op "1,0 mm" van de circumflexa heette krap bij een marge
  van 1 mm. Krap wordt nu, net als de band, beoordeeld op de 0,1 mm die de cursist ziet.
- Bij het ontwerp van wat als: als je ook de mislukte happen vóór een steek zou verschuiven, kan zo'n hap opeens tellen
  en verschuift de nummering. Een wat als verschuift daarom alleen de beweging vanaf de laatste nieuwe naald vóór de
  steek.
- Mijn eerste controle ging ervan uit dat elke steek twee gaten maakt. In de rij hierboven komt steek 3 echter uit
  door het insteekgat van steek 2; het model handelt dat goed af. De controle vergelijkt nu met het aantal gaten van de
  poging zelf.

## Wat nog niet klopt

- Een wat als is alleen een verschuiving of kanteling van je eigen beweging, in stappen van 1 mm en 10° (V94). Een
  andere aanloop, draaisnelheid of naaldgreep, zoals je met de hand zou doen, zit er niet in.
- Wat als is er voorlopig alleen voor de annulus; voor T1 kan alleen opnieuw vanaf een steek.
- Alleen de direct vorige poging blijft bewaard, en terugzetten kan pas na het afronden (V95).
- Dezelfde rij bij een andere anatomie (de stap naar het predictiemodel uit de projectbeschrijving) is er nog niet
  (V96). Alle waarden blijven placeholders, en de anatomie is volwassen.
