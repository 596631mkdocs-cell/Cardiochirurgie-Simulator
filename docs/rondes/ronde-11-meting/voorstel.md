Voorstel: quasi-statisch lineair kussen, vaste stap 8,33 ms, plafond 12 stappen per beeld. Registerwet voor B8: prik bij 0,5565 mm, scheur per 2,3333 mm afwijking.

## Rekentijd van het voorstel (Node, één draad)

| Maas | Knopen | Tets | Bandbreedte | Start: ontbinden (ms) | Start: ijken (ms) | Eén voorwaartse substitutie (ms) | Eén terugsubstitutie (ms) | Per beeld, kernel staat stil (ms) | Per beeld, kernel beweegt (ms) | Slechtste beeld (ms) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| u2 | 1008 | 3000 | 104 | 62 | 19 | 0,48 | 0,41 | 0,39 | 1,26 | 1,45 |
| g1.33 | 1320 | 4410 | 146 | 94 | 30 | 0,87 | 0,77 | 0,77 | 2,73 | 3,13 |
| g1 | 1836 | 6240 | 164 | 126 | 45 | 1,40 | 1,26 | 1,22 | 4,35 | 5,07 |
| g1h | 2295 | 8320 | 218 | 275 | 82 | 2,52 | 2,08 | 2,10 | 7,49 | 8,50 |
| g0.67 | 3744 | 13110 | 227 | 469 | 133 | 4,05 | 3,47 | 3,36 | 12,73 | 15,42 |
| g0.5 | 5684 | 20160 | 272 | 1125 | 328 | 7,52 | 6,14 | 6,28 | 27,91 | 33,88 |
| u1.33 | 2976 | 10350 | 227 | 360 | 97 | 3,29 | 2,63 | 2,51 | 9,01 | 9,99 |
| u1 | 6355 | 24000 | 386 | 2349 | 366 | 12,48 | 11,69 | 12,88 | 38,50 | 41,88 |

## B8 met het voorstel: dezelfde beweging bij verschillende beeldsnelheden (maas g1)

### Scheurregel sprong

| Beelden | Prik bij indrukking (mm) | Scheuren | Plaats van elke scheur (mm van de insteek) | Lengte (mm) | Piek zijwaarts (N) | Omgeklapt | Kleinste det F |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 10 Hz | 0,5569 | 3 | 2,330; 4,658; 6,982 | 2,330; 2,328; 2,324 | 3,500 | 0 | 0,82 |
| 30 Hz | 0,5569 | 3 | 2,330; 4,658; 6,982 | 2,330; 2,328; 2,324 | 3,500 | 0 | 0,80 |
| 60 Hz | 0,5569 | 3 | 2,330; 4,658; 6,982 | 2,330; 2,328; 2,324 | 3,500 | 0 | 0,61 |
| 120 Hz | 0,5569 | 3 | 2,330; 4,658; 6,982 | 2,330; 2,328; 2,324 | 3,500 | 0 | 0,49 |
| 1000 Hz | 0,5569 | 3 | 2,330; 4,658; 6,982 | 2,330; 2,328; 2,324 | 3,500 | 0 | 0,49 |
| reeks 4/31/12/50/8 ms | 0,5569 | 3 | 2,330; 4,658; 6,982 | 2,330; 2,328; 2,324 | 3,500 | 0 | 0,68 |

- ok: sprong, 10 Hz: zelfde prik en zelfde scheuren als 1000 Hz, plaats en kracht binnen 1e-9 (grootste verschil 0.0e+0)
- ok: sprong, 30 Hz: zelfde prik en zelfde scheuren als 1000 Hz, plaats en kracht binnen 1e-9 (grootste verschil 1.1e-16)
- ok: sprong, 60 Hz: zelfde prik en zelfde scheuren als 1000 Hz, plaats en kracht binnen 1e-9 (grootste verschil 1.1e-16)
- ok: sprong, 120 Hz: zelfde prik en zelfde scheuren als 1000 Hz, plaats en kracht binnen 1e-9 (grootste verschil 0.0e+0)
- ok: sprong, reeks 4/31/12/50/8 ms: zelfde prik en zelfde scheuren als 1000 Hz, plaats en kracht binnen 0,01 (grootste verschil 1.1e-16)
- ok: sprong: prik binnen 2 % van de registerwet (0,5569 tegen 0,5565 mm)
- ok: sprong: eerste scheur binnen 2 % van de registerwet (2,3299 tegen 2,3333 mm)

### Scheurregel glij

| Beelden | Prik bij indrukking (mm) | Scheuren | Plaats van elke scheur (mm van de insteek) | Lengte (mm) | Piek zijwaarts (N) | Omgeklapt | Kleinste det F |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 10 Hz | 0,5569 | 1 | 2,330 | 4,877 | 3,500 | 0 | 0,47 |
| 30 Hz | 0,5569 | 1 | 2,330 | 4,877 | 3,500 | 0 | 0,47 |
| 60 Hz | 0,5569 | 1 | 2,330 | 4,877 | 3,500 | 0 | 0,46 |
| 120 Hz | 0,5569 | 1 | 2,330 | 4,877 | 3,500 | 0 | 0,46 |
| 1000 Hz | 0,5569 | 1 | 2,330 | 4,877 | 3,500 | 0 | 0,46 |
| reeks 4/31/12/50/8 ms | 0,5569 | 1 | 2,330 | 4,877 | 3,500 | 0 | 0,46 |

- ok: glij, 10 Hz: zelfde prik en zelfde scheuren als 1000 Hz, plaats en kracht binnen 1e-9 (grootste verschil 0.0e+0)
- ok: glij, 30 Hz: zelfde prik en zelfde scheuren als 1000 Hz, plaats en kracht binnen 1e-9 (grootste verschil 1.1e-16)
- ok: glij, 60 Hz: zelfde prik en zelfde scheuren als 1000 Hz, plaats en kracht binnen 1e-9 (grootste verschil 1.1e-16)
- ok: glij, 120 Hz: zelfde prik en zelfde scheuren als 1000 Hz, plaats en kracht binnen 1e-9 (grootste verschil 0.0e+0)
- ok: glij, reeks 4/31/12/50/8 ms: zelfde prik en zelfde scheuren als 1000 Hz, plaats en kracht binnen 0,01 (grootste verschil 1.1e-5)
- ok: glij: prik binnen 2 % van de registerwet (0,5569 tegen 0,5565 mm)
- ok: glij: eerste scheur binnen 2 % van de registerwet (2,3299 tegen 2,3333 mm)

## B8 bij 60 Hz met het voorstel: invloed van de stapgrootte en van de maas (scheurregel sprong)

| Stap (ms) | Maas | Prik bij indrukking (mm) | Scheuren | Plaats van elke scheur (mm van de insteek) | Lengte (mm) | Piek zijwaarts (N) | Omgeklapt | Kleinste det F |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 16,67 | g1 | 0,5569 | 3 | 2,330; 4,658; 6,982 | 2,330; 2,328; 2,324 | 3,500 | 0 | 0,61 |
| 8,33 | g1 | 0,5569 | 3 | 2,330; 4,658; 6,982 | 2,330; 2,328; 2,324 | 3,500 | 0 | 0,61 |
| 4,17 | g1 | 0,5569 | 3 | 2,330; 4,658; 6,982 | 2,330; 2,328; 2,324 | 3,500 | 0 | 0,61 |
| 1,00 | g1 | 0,5569 | 3 | 2,330; 4,658; 6,982 | 2,330; 2,328; 2,324 | 3,500 | 0 | 0,47 |
| 8,33 | u4 | 1,0000 | 2 | 4,002; 7,073 | 2,979; 3,072 | 3,500 | 0 | 0,53 |
| 8,33 | u2 | 0,5543 | 3 | 2,318; 4,637; 6,958 | 2,318; 2,320; 2,320 | 3,500 | 0 | 0,68 |
| 8,33 | u1.33 | 0,5571 | 3 | 2,335; 4,670; 7,005 | 2,335; 2,335; 2,335 | 3,500 | 0 | 0,71 |
| 8,33 | u1 | 0,5565 | 3 | 2,331; 4,661; 6,993 | 2,331; 2,330; 2,332 | 3,500 | 0 | 0,67 |
| 8,33 | g1.33 | 0,5572 | 3 | 2,334; 4,666; 6,992 | 2,334; 2,332; 2,326 | 3,500 | 0 | 0,63 |
| 8,33 | g1 | 0,5569 | 3 | 2,330; 4,658; 6,982 | 2,330; 2,328; 2,324 | 3,500 | 0 | 0,61 |
| 8,33 | g1h | 0,5569 | 3 | 2,337; 4,673; 7,004 | 2,337; 2,336; 2,331 | 3,500 | 0 | 0,66 |
| 8,33 | g0.67 | 0,5566 | 3 | 2,326; 4,650; 6,973 | 2,326; 2,325; 2,322 | 3,500 | 0 | 0,60 |
| 8,33 | g0.5 | 0,5566 | 3 | 2,326; 4,651; 6,970 | 2,326; 2,325; 2,319 | 3,500 | 0 | 0,58 |
| 8,33 | g0.67k | 0,5565 | 3 | 2,311; 4,620; 6,916 | 2,311; 2,309; 2,296 | 3,500 | 0 | 0,56 |

- ok: stap 16,67 ms tegen 8,33 ms: zelfde aantal, prik en scheuren binnen 0,1 %
- ok: stap 4,17 ms tegen 8,33 ms: zelfde aantal, prik en scheuren binnen 0,1 %
- ok: stap 1,00 ms tegen 8,33 ms: zelfde aantal, prik en scheuren binnen 0,1 %
- ok: maas u2: zelfde aantal scheuren als g1, prik en eerste scheur binnen 2 % van de registerwet (prik 0,38 %, scheur 0,67 %, laatste scheur op 6,958 mm)
- ok: maas u1.33: zelfde aantal scheuren als g1, prik en eerste scheur binnen 2 % van de registerwet (prik 0,11 %, scheur 0,09 %, laatste scheur op 7,005 mm)
- ok: maas u1: zelfde aantal scheuren als g1, prik en eerste scheur binnen 2 % van de registerwet (prik 0,01 %, scheur 0,12 %, laatste scheur op 6,993 mm)
- ok: maas g1.33: zelfde aantal scheuren als g1, prik en eerste scheur binnen 2 % van de registerwet (prik 0,13 %, scheur 0,01 %, laatste scheur op 6,992 mm)
- ok: maas g1: zelfde aantal scheuren als g1, prik en eerste scheur binnen 2 % van de registerwet (prik 0,07 %, scheur 0,15 %, laatste scheur op 6,982 mm)
- ok: maas g1h: zelfde aantal scheuren als g1, prik en eerste scheur binnen 2 % van de registerwet (prik 0,08 %, scheur 0,16 %, laatste scheur op 7,004 mm)
- ok: maas g0.67: zelfde aantal scheuren als g1, prik en eerste scheur binnen 2 % van de registerwet (prik 0,02 %, scheur 0,33 %, laatste scheur op 6,973 mm)
- ok: maas g0.5: zelfde aantal scheuren als g1, prik en eerste scheur binnen 2 % van de registerwet (prik 0,02 %, scheur 0,30 %, laatste scheur op 6,970 mm)

### Ruwe stijfheid van de maas zonder ijking (N/mm, midden van het kussen)

| Maas | Onder de punt | Zijwaarts aan het gat | Register: k1 en zijwaartse stijfheid |
| --- | --- | --- | --- |
| u4 | 0,980 | 0,930 | 0,8 en 1,5 |
| u2 | 0,770 | 0,711 | 0,8 en 1,5 |
| u1.33 | 0,722 | 0,641 | 0,8 en 1,5 |
| u1 | 0,705 | 0,622 | 0,8 en 1,5 |
| g1.33 | 0,776 | 0,681 | 0,8 en 1,5 |
| g1 | 0,778 | 0,687 | 0,8 en 1,5 |
| g1h | 0,707 | 0,628 | 0,8 en 1,5 |
| g0.67 | 0,791 | 0,689 | 0,8 en 1,5 |
| g0.5 | 0,801 | 0,695 | 0,8 en 1,5 |
| g0.67k | 0,797 | 0,701 | 0,8 en 1,5 |

## Stabiliteit van het voorstel

- ok: u2: geen omgeklapte tets tijdens B8
- ok: u2: de energie neemt met stilstaande naald niet toe (grootste toename 1.5e-13 van 1376 mN·mm)
- ok: u2: geen trillen bij stilhouden (grootste knoopsnelheid 0.0e+0 mm/s, kracht 0,3651 N)
- ok: u2: losgelaten staat het kussen in één stap in rust (energie 0.0e+0)
- ok: u2: ruststand (punt 0,5 mm boven het kussen, 2 s) beweegt niet
- ok: g1: geen omgeklapte tets tijdens B8
- ok: g1: de energie neemt met stilstaande naald niet toe (grootste toename 1.3e-13 van 1300 mN·mm)
- ok: g1: geen trillen bij stilhouden (grootste knoopsnelheid 0.0e+0 mm/s, kracht 0,3305 N)
- ok: g1: losgelaten staat het kussen in één stap in rust (energie 0.0e+0)
- ok: g1: ruststand (punt 0,5 mm boven het kussen, 2 s) beweegt niet

### Lange beelden en het plafond op stappen (maas g1, sprong)

| Geval | Prik bij indrukking (mm) | Scheuren | Plaats van elke scheur (mm van de insteek) | Lengte (mm) | Piek zijwaarts (N) | Omgeklapt | Kleinste det F | Tijdstip prik (ms) | Verschil met 1000 Hz (mm of N) |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 10 Hz, plafond 12 (alle stappen) | 0,5569 | 3 | 2,330; 4,658; 6,982 | 2,330; 2,328; 2,324 | 3,500 | 0 | 0,82 | 77,8 | 0.0e+0 |
| 10 Hz, plafond 6 | 0,5569 | 3 | 2,330; 4,658; 6,982 | 2,330; 2,328; 2,324 | 3,500 | 0 | 0,82 | 77,8 | 8.9e-16 |
| 10 Hz, plafond 3 | 0,5569 | 3 | 2,330; 4,658; 6,982 | 2,330; 2,328; 2,324 | 3,500 | 0 | 0,82 | 77,8 | 8.9e-16 |
| 10 Hz, plafond 1 | 0,5569 | 3 | 2,330; 4,658; 7,200 | 2,330; 2,328; 2,542 | 3,500 | 0 | 0,36 | 55,7 | 2.2e-1 |
| 60 Hz met één beeld van 100 ms midden in het zijwaarts trekken, plafond 6 | 0,5569 | 3 | 2,330; 4,658; 6,982 | 2,330; 2,328; 2,324 | 3,500 | 0 | 0,61 | 77,8 | 8.9e-16 |

Ter vergelijking, 1000 Hz: prik op 77,8 ms.

## Controle van de bouwer: is elke stap echt een evenwicht?

- ok: u2: elastische kracht en koppelkracht heffen elkaar op (16 beelden) (grootste restkracht 2.5e-13 van de grootste knoopkracht)
- ok: u2: het gat volgt de naald (grootste afwijking 4.0e-15 mm)
- ok: g1: elastische kracht en koppelkracht heffen elkaar op (16 beelden) (grootste restkracht 1.3e-12 van de grootste knoopkracht)
- ok: g1: het gat volgt de naald (grootste afwijking 6.0e-15 mm)

## Een gebogen baan: wat de vaste stap niet herstelt (maas g1, sprong)

Na de prik trekt de naald dezelfde 7,2 mm, maar langs een kwartcirkel in het vlak van het kussen in plaats van rechtuit. De fysica krijgt alleen de pose per beeld en verbindt die met rechte stukken.

| Beelden | Scheuren | Plaats (x; z) in mm | Grootste afstand tot 1000 Hz (mm) |
| --- | --- | --- | --- |
| 10 Hz | 2 | (2,15; 0,89) (3,75; 2,58) | ander aantal |
| 30 Hz | 3 | (2,25; 0,60) (3,92; 2,23) (4,57; 4,46) | 0,016 |
| 60 Hz | 3 | (2,25; 0,60) (3,92; 2,22) (4,57; 4,45) | 0,006 |
| 120 Hz | 3 | (2,25; 0,59) (3,93; 2,22) (4,58; 4,44) | 0,000 |
| 1000 Hz | 3 | (2,25; 0,59) (3,93; 2,22) (4,58; 4,44) | 0,000 |

## Mutatieproef: kan de vergelijking rood worden?

Zonder interpolatie van de pose tussen twee beelden (elke stap krijgt de pose van het beeld), 10 Hz: 3 scheuren op 2,330; 4,658; 7,200 mm; verschil met 1000 Hz 2.2e-1.
- ok: de vergelijking met 1000 Hz wordt rood zonder pose-interpolatie


Alle controles met "ok" geslaagd.
