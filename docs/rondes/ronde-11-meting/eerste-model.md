## Rekentijd per substap (Node, één draad)

| Model | Cel (mm) | Knopen | Tets | ms per substap | ns per tet | Substappen in 8 ms | Kleinste stap bij 60 beelden/s (ms) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| neo | 4,00 | 198 | 400 | 0,065 | 162 | 123 | 0,14 |
| neo | 2,00 | 1008 | 3000 | 0,378 | 126 | 21 | 0,79 |
| neo | 1,33 | 2976 | 10350 | 1,166 | 113 | 6 | 2,78 |
| neo | 1,00 | 6355 | 24000 | 2,790 | 116 | 2 | 8,33 |
| neo | 0,67 | 19642 | 81000 | 9,443 | 117 | 0 | 16,67 |
| neo | 0,50 | 44469 | 192000 | 21,776 | 113 | 0 | 16,67 |
| veren | 4,00 | 198 | 400 | 0,031 | 77 | 260 | 0,06 |
| veren | 2,00 | 1008 | 3000 | 0,215 | 72 | 37 | 0,45 |
| veren | 1,33 | 2976 | 10350 | 0,766 | 74 | 10 | 1,67 |
| veren | 1,00 | 6355 | 24000 | 1,774 | 74 | 4 | 4,17 |
| veren | 0,67 | 19642 | 81000 | 6,000 | 74 | 1 | 16,67 |
| veren | 0,50 | 44469 | 192000 | 13,850 | 72 | 0 | 16,67 |

## Energie zonder aandrijving (deuk van 1 mm losgelaten, demping 0, 1 s)

| Model | Massa × | Stap (ms) | Begin (mN·mm) | Hoogste / begin | Eind / begin | Omgeklapte tets | Oordeel |
| --- | --- | --- | --- | --- | --- | --- | --- |
| neo | 1 | 16,67 | 629,1 | 4861136,42 | 908877,158 | 1671 | **neemt toe** |
| neo | 1 | 4,17 | 629,1 | 326726,13 | 142387,138 | 1777 | **neemt toe** |
| neo | 1 | 1,00 | 629,1 | 6946,11 | 2601,674 | 716 | **neemt toe** |
| neo | 1 | 0,25 | 629,1 | 1,72 | 1,161 | 0 | **neemt toe** |
| neo | 1000 | 16,67 | 629,1 | 51,11 | 47,485 | 13 | **neemt toe** |
| neo | 1000 | 4,17 | 629,1 | 1,00 | 0,061 | 0 | neemt af |
| neo | 1000 | 1,00 | 629,1 | 1,00 | 0,000 | 0 | neemt af |
| neo | 1000 | 0,25 | 629,1 | 1,00 | 0,013 | 0 | neemt af |

## Trillen: ruststand en een vastgehouden tip (0,4 mm ingedrukt, 0,5 s)

| Massa × | Stap (ms) | Rust: rms-snelheid (mm/s) | Rust: grootste verplaatsing (mm) | Rust: omgeklapt | Tip: kracht (N) | Tip: stijfheid (N/mm) | Tip: spreiding kracht (N) | Tip: omgeklapt |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 16,67 | 5.5e+2 | 4.3e+1 | 1636 | 0,000 | 0,00 | 0.0e+0 | 1674 |
| 1 | 4,17 | 2.1e+3 | 3.3e+1 | 1708 | 0,000 | 0,00 | 0.0e+0 | 1751 |
| 1 | 2,00 | 3.1e+3 | 1.7e+1 | 1730 | 0,000 | 0,00 | 0.0e+0 | 1758 |
| 1 | 1,00 | 4.3e+3 | 1.1e+1 | 687 | 0,000 | 0,00 | 1.5e-3 | 737 |
| 1 | 0,50 | 1.2e+2 | 1.8e+0 | 6 | 0,025 | 0,06 | 3.2e-5 | 7 |
| 1 | 0,25 | 4.6e+1 | 1.9e-1 | 0 | 0,081 | 0,20 | 5.6e-11 | 0 |
| 1000 | 16,67 | 8.1e+0 | 5.0e+0 | 7 | 0,022 | 0,06 | 8.8e-6 | 15 |
| 1000 | 4,17 | 2.6e-5 | 4.5e-2 | 0 | 0,191 | 0,48 | 1.9e-7 | 0 |
| 1000 | 2,00 | 2.2e-5 | 9.0e-3 | 0 | 0,296 | 0,74 | 1.4e-6 | 0 |
| 1000 | 1,00 | 1.4e-5 | 2.2e-3 | 0 | 0,334 | 0,84 | 3.4e-6 | 0 |
| 1000 | 0,50 | 9.8e-6 | 5.7e-4 | 0 | 0,345 | 0,86 | 8.5e-6 | 0 |
| 1000 | 0,25 | 6.2e-6 | 1.4e-4 | 0 | 0,348 | 0,87 | 1.7e-5 | 0 |

Ter vergelijking, register (ronde 7): F = k1·δ + k2·δ² geeft bij 0,4 mm 0,400 N.

## Erdoorheen prikken: een bol die recht boven een knoop in het kussen wordt geduwd (cel 1 mm)

| Straal (mm) | Diepte (mm) | Snelheid (mm/s) | Contact | Stappen | Weg per stap (mm) | Hoogte van de knoop onder de bol (mm) | Omgeklapte tets | Piekkracht (N) | Oordeel |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1,5 | 2 | 20 | radiaal | beeld 60 Hz, 8 substappen | 0,04 | 1,00 | 0 | 0,3 | **erdoorheen** |
| 1,5 | 2 | 20 | radiaal | vast 1 ms | 0,02 | 1,00 | 0 | 0,4 | **erdoorheen** |
| 1,5 | 2 | 20 | eenzijdig | beeld 60 Hz, 8 substappen | 0,04 | -2,00 | 0 | 0,6 | houdt |
| 1,5 | 2 | 20 | eenzijdig | vast 1 ms | 0,02 | -2,00 | 0 | 0,5 | houdt |
| 1,5 | 2 | 100 | radiaal | beeld 60 Hz, 8 substappen | 0,21 | 1,00 | 0 | 0,4 | **erdoorheen** |
| 1,5 | 2 | 100 | radiaal | vast 1 ms | 0,10 | 1,00 | 0 | 0,4 | **erdoorheen** |
| 1,5 | 2 | 100 | eenzijdig | beeld 60 Hz, 8 substappen | 0,21 | -2,00 | 0 | 1,0 | houdt |
| 1,5 | 2 | 100 | eenzijdig | vast 1 ms | 0,10 | -2,00 | 0 | 0,6 | houdt |
| 1,5 | 2 | 500 | radiaal | beeld 60 Hz, 8 substappen | 1,04 | 1,00 | 0 | 0,3 | **erdoorheen** |
| 1,5 | 2 | 500 | radiaal | vast 1 ms | 0,50 | 1,00 | 0 | 0,7 | **erdoorheen** |
| 1,5 | 2 | 500 | eenzijdig | beeld 60 Hz, 8 substappen | 1,04 | -2,00 | 0 | 1,4 | houdt |
| 1,5 | 2 | 500 | eenzijdig | vast 1 ms | 0,50 | -2,00 | 0 | 2,3 | houdt |
| 0,5 | 1 | 20 | radiaal | beeld 60 Hz, 8 substappen | 0,04 | -0,00 | 0 | 0,1 | **erdoorheen** |
| 0,5 | 1 | 20 | radiaal | vast 1 ms | 0,02 | -0,00 | 0 | 0,1 | **erdoorheen** |
| 0,5 | 1 | 20 | eenzijdig | beeld 60 Hz, 8 substappen | 0,04 | -1,00 | 0 | 0,1 | houdt |
| 0,5 | 1 | 20 | eenzijdig | vast 1 ms | 0,02 | -1,00 | 0 | 0,1 | houdt |
| 0,5 | 1 | 100 | radiaal | beeld 60 Hz, 8 substappen | 0,21 | -0,00 | 0 | 0,0 | **erdoorheen** |
| 0,5 | 1 | 100 | radiaal | vast 1 ms | 0,10 | -0,00 | 0 | 0,1 | **erdoorheen** |
| 0,5 | 1 | 100 | eenzijdig | beeld 60 Hz, 8 substappen | 0,21 | -1,00 | 0 | 0,2 | houdt |
| 0,5 | 1 | 100 | eenzijdig | vast 1 ms | 0,10 | -1,00 | 0 | 0,1 | houdt |
| 0,5 | 1 | 500 | radiaal | beeld 60 Hz, 8 substappen | 1,04 | -0,00 | 0 | 0,0 | **erdoorheen** |
| 0,5 | 1 | 500 | radiaal | vast 1 ms | 0,50 | -0,00 | 0 | 0,4 | **erdoorheen** |
| 0,5 | 1 | 500 | eenzijdig | beeld 60 Hz, 8 substappen | 1,04 | -1,00 | 0 | 0,2 | houdt |
| 0,5 | 1 | 500 | eenzijdig | vast 1 ms | 0,50 | -1,00 | 0 | 0,4 | houdt |

### Een dun voorwerp tussen de knopen (alleen meetkunde)

Aandeel van 2000 plekken waar een bol van 0,15 mm, 0,1 mm onder het oppervlak, geen enkele oppervlakteknoop raakt (contact per knoop):

| Cel (mm) | Geen contact |
| --- | --- |
| 4,00 | 99,7 % |
| 2,00 | 98,5 % |
| 1,33 | 96,3 % |
| 1,00 | 92,6 % |
| 0,67 | 86,3 % |
| 0,50 | 77,0 % |

## B8: dezelfde beweging bij verschillende beeldsnelheden

Loodrecht prikken van +1 naar -1 mm in 0,1 s, dan 7,2 mm zijwaarts in 0,2 s. Prikgrens 0,6 N, scheurgrens 3,5 N (register).

### Per beeld, 1 substap

| Beelden | Prik (indrukking, kracht) | Piek tip (N) | Scheuren | Eerste scheur (plaats, kracht) | Volgende scheuren (mm) | Piek zijwaarts (N) | Omgeklapt |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 10 Hz | geen prik | 0,000 | 0 | – | – | 0,00 | 1824 |
| 30 Hz | geen prik | 0,023 | 0 | – | – | 0,00 | 668 |
| 60 Hz | geen prik | 0,055 | 0 | – | – | 0,00 | 17 |
| 120 Hz | geen prik | 0,191 | 0 | – | – | 0,00 | 1 |
| 1000 Hz | 0,700 mm, 0,613 N | 0,613 | 1 | 5,940 mm, 3,51 N | – | 3,51 | 0 |
| reeks 4/31/12/50/8 ms | 1,000 mm, 0,745 N | 0,745 | 1 | 7,200 mm, 4,77 N | – | 4,77 | 1198 |

| Beelden | Zelfde prik en zelfde aantal scheuren als 1000 Hz | Grootste verschil in plaats (mm) | Grootste verschil in kracht (N) |
| --- | --- | --- | --- |
| 10 Hz | **nee** | 0.0e+0 | 0.0e+0 |
| 30 Hz | **nee** | 0.0e+0 | 0.0e+0 |
| 60 Hz | **nee** | 0.0e+0 | 0.0e+0 |
| 120 Hz | **nee** | 0.0e+0 | 0.0e+0 |
| reeks 4/31/12/50/8 ms | ja | 1.3e+0 | 1.3e+0 |

### Per beeld, 8 substappen

| Beelden | Prik (indrukking, kracht) | Piek tip (N) | Scheuren | Eerste scheur (plaats, kracht) | Volgende scheuren (mm) | Piek zijwaarts (N) | Omgeklapt |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 10 Hz | geen prik | 0,103 | 0 | – | – | 0,00 | 3 |
| 30 Hz | 1,000 mm, 0,753 N | 0,753 | 3 | 2,400 mm, 3,51 N | 4,800; 7,200 | 3,59 | 0 |
| 60 Hz | 0,333 mm, 1,179 N | 1,179 | 6 | 0,600 mm, 5,69 N | 1,800; 3,000; 4,200; … | 6,41 | 0 |
| 120 Hz | 0,167 mm, 2,363 N | 2,363 | 8 | 0,300 mm, 11,38 N | 1,200; 2,100; 3,000; … | 12,44 | 0 |
| 1000 Hz | 0,020 mm, 19,745 N | 19,745 | 3100 | 0,036 mm, 94,82 N | 0,792; 0,792; 0,828; … | 6733,33 | 0 |
| reeks 4/31/12/50/8 ms | 1,000 mm, 2,645 N | 2,645 | 4 | 0,324 mm, 23,73 N | 1,872; 3,960; 5,652 | 23,73 | 2 |

| Beelden | Zelfde prik en zelfde aantal scheuren als 1000 Hz | Grootste verschil in plaats (mm) | Grootste verschil in kracht (N) |
| --- | --- | --- | --- |
| 10 Hz | **nee** | 0.0e+0 | 0.0e+0 |
| 30 Hz | **nee** | 6.4e+0 | 9.1e+1 |
| 60 Hz | **nee** | 5.8e+0 | 3.8e+3 |
| 120 Hz | **nee** | 5.8e+0 | 3.8e+3 |
| reeks 4/31/12/50/8 ms | **nee** | 4.8e+0 | 2.0e+3 |

### Vaste stap 1 ms, pose geïnterpoleerd

| Beelden | Prik (indrukking, kracht) | Piek tip (N) | Scheuren | Eerste scheur (plaats, kracht) | Volgende scheuren (mm) | Piek zijwaarts (N) | Omgeklapt |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 10 Hz | 0,700 mm, 0,613 N | 0,613 | 1 | 5,940 mm, 3,51 N | – | 3,51 | 0 |
| 30 Hz | 0,700 mm, 0,613 N | 0,613 | 1 | 5,940 mm, 3,51 N | – | 3,51 | 0 |
| 60 Hz | 0,700 mm, 0,613 N | 0,613 | 1 | 5,940 mm, 3,51 N | – | 3,51 | 0 |
| 120 Hz | 0,700 mm, 0,613 N | 0,613 | 1 | 5,940 mm, 3,51 N | – | 3,51 | 0 |
| 1000 Hz | 0,700 mm, 0,613 N | 0,613 | 1 | 5,940 mm, 3,51 N | – | 3,51 | 0 |
| reeks 4/31/12/50/8 ms | 0,700 mm, 0,613 N | 0,613 | 3 | 5,993 mm, 3,51 N | 6,736; 7,014 | 4,11 | 0 |

| Beelden | Zelfde prik en zelfde aantal scheuren als 1000 Hz | Grootste verschil in plaats (mm) | Grootste verschil in kracht (N) |
| --- | --- | --- | --- |
| 10 Hz | ja | 8.9e-16 | 7.4e-14 |
| 30 Hz | ja | 8.9e-16 | 2.6e-13 |
| 60 Hz | ja | 8.9e-16 | 1.5e-13 |
| 120 Hz | ja | 8.9e-16 | 2.9e-13 |
| reeks 4/31/12/50/8 ms | **nee** | 5.3e-2 | 7.8e-3 |

## B8 bij 60 Hz met een vaste stap: invloed van de stapgrootte en van de maas

| Stap (ms) | Cel (mm) | Prik (indrukking, kracht) | Piek tip (N) | Scheuren | Eerste scheur (plaats, kracht) | Volgende scheuren (mm) | Piek zijwaarts (N) | Omgeklapt |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 4,17 | 2,00 | geen prik | 0,499 | 0 | – | – | 0,00 | 0 |
| 2,08 | 2,00 | 0,791 mm, 0,611 N | 0,611 | 1 | 6,223 mm, 3,51 N | – | 3,51 | 0 |
| 1,00 | 2,00 | 0,700 mm, 0,613 N | 0,613 | 1 | 5,940 mm, 3,51 N | – | 3,51 | 0 |
| 0,50 | 2,00 | 0,010 mm, 0,609 N | 0,609 | 27 | 5,868 mm, 3,51 N | 5,886; 5,904; 5,922; … | 541,07 | 0 |
| 0,25 | 2,00 | 0,005 mm, 1,226 N | 1,226 | 430 | 0,009 mm, 5,93 N | 5,850; 5,859; 5,868; … | 2394,19 | 0 |
| 1,00 | 4,00 | 0,020 mm, 1,048 N | 1,048 | 3 | 5,868 mm, 3,51 N | 6,768; 7,128 | 4,51 | 0 |
| 1,00 | 1,33 | 0,780 mm, 0,610 N | 0,610 | 3 | 4,968 mm, 3,50 N | 5,796; 6,192 | 4,64 | 0 |
| 1,00 | 1,00 | 0,860 mm, 0,611 N | 0,611 | 3 | 6,876 mm, 3,51 N | 6,912; 6,948 | 16,37 | 0 |

