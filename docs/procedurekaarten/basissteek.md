# Procedurekaart: de basissteek met een gebogen naald (T1, ronde 7 en verder)

Concept, 25 november 2026, derde versie · `validation_status: placeholder` · een chirurg moet deze kaart controleren.

**Bronnen.**
- Hoofdbron: MMCTS-tutorial "How to suture like a heart surgeon with Thor Sundt, MD" (Paneitz, van Kampen, Brownlee,
  Sundt, 2023; doi:10.1510/mmcts.2023.033; https://mmcts.org/tutorial/1852), niveau fundamenteel, 18,5 minuten, met
  gesproken uitleg. Een ervaren hartchirurg en opleider laat op een sinaasappel zien hoe je de naald laadt en door het
  weefsel voert.
- Oefenkussen: MMCTS-tutorial "Cardiac surgery simulation – Part 1: Basic surgical skills" (Kelly e.a., 2020;
  doi:10.1510/mmcts.2020.073; https://mmcts.org/tutorial/1614), niveau fundamenteel, 6,8 minuten. Een zelfgebouwd
  oefenmodel met oefeningen voor lineair hechten, naaldhoeken en knopen.

Geïnterpreteerd volgens §18 van de specificatie. Van tutorial 1852 zijn de tutorialtekst, de volledige gesproken
uitleg (via de automatische Engelse ondertitels in de speler, zonder iets op te slaan) en het beeld op ongeveer 35
tijdstippen over de hele video bekeken. Van tutorial 1614 is alleen de tekst gelezen.

**Legenda.** [T m:ss] = tekst van tutorial 1852 bij dat videodeel · [G m:ss] = gesproken uitleg van 1852 op dat
tijdstip · [B m:ss] = eigen waarneming in het beeld van 1852 · [O m:ss] = tekst van tutorial 1614 (oefenkussen) ·
[A] = aanname of algemene kennis, te bevestigen. Alles is in eigen woorden; er is niets uit de video's overgenomen.

## 1. Doel voor de simulator

Eén steek die fysisch klopt, en de beweging die daarbij hoort. Ronde 7 heeft de fysica van naald en kussen gebouwd
(`docs/verslag-ronde-7.md`, H1–H7). Deze kaart legt de juiste beweging vast met MMCTS als referentie, laat zien welke
onderdelen ronde 7 al dekt en wat er nog bij moet (§7). Ze sluit aan op T1 in §10.2 en op de kernmaten van §10.5:
insteekhoek, naaldpassages per steek, steekdiepte, piekrek van het weefsel en de foutteller.

## 2. Speelveld

- **Oefenweefsel in de hoofdbron.** Een sinaasappel op een doek, met een snede in de schil als wond; de steken gaan van
  de ene rand van de snede naar de andere [B 1:40, 6:22]. De linkerhand houdt de sinaasappel vast, de rechterhand de
  naaldvoerder [B 1:58–8:55]. De sinaasappel is rond, dus gebogen in alle richtingen, en dik genoeg om te laten zien
  hoe de naald gaat, of het nu om huid gaat of om de annulus van de aortaklep [G 5:49–6:05]. Voor de koevoetfout
  gebruikt de video een druif: klein, rond en met een dun vel [B 9:40–10:06]. Voor forehand, backhand en de
  tabaksbuidel een kleinere citrusvrucht [B 11:58–16:32]. Voor de simulator: naast het vlakke kussen een bol kussen met
  een snede, en een klein, kwetsbaar bol weefsel [A].
- **Waarom het in de hartchirurgie meer uitmaakt.** Hartweefsel is minder soepel dan darm en beweegt niet met je mee;
  het doel ligt vast en jij past je aan [G 6:25–7:15, 16:43–17:12]. Elk steekgat bloedt, en hoe preciezer je de boog
  volgt, hoe minder [G 7:17–7:31]. Drie weefsels die dat goed laten zien: een kunststof vaatprothese (dacron), waar
  gaten niet dichtgaan zodat de grootte van het gat bepaalt of het lekt; het dunne rechter atrium, dat bij elke
  onzuivere steek bloedt; en de kwetsbare aorta bij een bindweefselziekte [G 7:31–8:14, 8:30–8:46].
- **Diepte.** Het oefenmodel van tutorial 1614 zet het kussen in een doos met een ovaal gat in het deksel, als
  nabootsing van een mediane sternotomie: ongeveer 25 bij 13 cm (10 bij 5 inch), kleiner voor een ministernotomie
  [O 0:10, 3:16]. In de borstkas beperkt de rand van het sternum de naaldvoerder [G 12:46–12:59]. In de simulator
  wordt dat een tweede moeilijkheidsgraad (§10.3, zichtbaarheid en toegang) [A].
- **Fysiek oefenmodel.** Een plankje van ongeveer 25 bij 10 cm met spijkers in een kruis en een vijfhoek;
  elastiekjes tussen de spijkers zijn het weefsel [O 3:59]. Oefeningen [O 4:33]: lineair hechten (forehand, backhand,
  horizontale matrassteek), naaldhoeken rondom de vijfhoek (afwisselend forehand en backhand) en knopen. Met een kort
  eindje draad gaat de aandacht naar laden, loslaten en positioneren; met een volledige draad oefen je ook een
  gelijkmatige steekafstand. Dit vult het meetprotocol van ronde 7 (`docs/kalibratie/R7-oefenkussen.md`) aan: dat
  meet krachten, dit oefent hoeken [A].
- **Instrumenten:** naaldvoerder in de rechterhand, pincet in de linkerhand, gebogen naald met draad [B 11:08–11:32];
  een steunpunt voor de hand, zoals de sternumspreider of de borstwand [T 0:12; G 13:55–14:37]. Naald- en draadmaat
  zijn in het beeld niet af te lezen.

## 3. Stappen van één steek (toestandsmachine)

| # | Stap | Wat goed is | Bron |
| --- | --- | --- | --- |
| 1 | Greep kiezen | Vingers in de ringen van de naaldvoerder: meer vrijheidsgraden en preciezer laden en doorsteken. De naaldvoerder in de handpalm is sneller en geeft meer kracht, maar minder controle; veel mensen doen het ook bij fijne steken. In de beelden zitten de vingers in de ringen | T 0:58; G 0:31–1:21; B 1:58, 2:33 |
| 2 | Plannen vanaf het eind | Eerst bepalen onder welke hoek de naald door het weefsel moet, dan pas hoe je hem laadt. Op de sinaasappel komt de naaldvoerder op de ene plek steil van rechtsonder en op een andere plek van onderen, met de naald telkens anders geladen | T 3:57; G 4:01–5:36; B 5:08, 5:22 |
| 3 | Naald laden | In het midden van de naald en precies loodrecht op de naaldvoerder, omdat de pols zo draait; in beeld zit de naald dwars in de bek [B 1:47]. Laden achter op de naald en schuin (zoals in de algemene chirurgie vaak geleerd) vraagt meer knikken van de pols en een hand die door de ruimte beweegt, uiteindelijk de hele arm. Afwijken mag, maar kost ergonomie; juist in een krappe, moeilijke positie laadt de spreker loodrecht. De beelden tonen ook de andere laadwijze, maar door de kleine naald is de hoek daar niet precies af te lezen [B 1:57–2:02] | T 1:23; G 1:27–3:56; B 1:47 |
| 4 | Pols indraaien | Vóór het doorsteken de pols al iets indraaien, zoals de aanloop van een golfslag; dan is het volgen van de boog de natuurlijke beweging en is de verleiding om te duwen kleiner | G 10:08–10:42 |
| 5 | Insteken | Loodrecht op het weefsel: de kleinste verwonding en de beste controle over de dikte van de hap. In beeld eerst een schuine insteek bij de rand van de snede, dan de goede steek, waarbij de naald de snede overbrugt [B 6:15, 6:22] | T 5:40; G 5:44–6:22 |
| 6 | Doorsteken | Draaien, niet duwen: een draaiende beweging volgt de boog en maakt het kleinste gat | T 8:18; G 8:22–9:16; B 8:30–8:55 |
| 7 | Uitsteken | De boog blijven volgen. Wie na de insteek alleen nog aan de uitsteekplaats denkt, beweegt de hele naald en scheurt het weefsel met de hiel van de naald (de koevoetfout, in beeld op een druif) | T 9:19; G 9:23–10:05; B 9:40–10:06 |
| 8 | Naald overnemen | Op het moment dat het pincet de naald pakt, laat de naaldvoerder los; nooit allebei tegelijk op de naald ("gooien en vangen"). In beeld komen pincet en naaldvoerder aan weerszijden van de snede bij de naald samen | T 10:51; G 10:55–11:35; B 11:08–11:32 |
| 9 | Naald en draad doorhalen | De boog volgen tot de naald eruit is, daarna de draad in de richting van de steek doorhalen | A (volgt uit T 9:19); in ronde 7 gemodelleerd (H4) |
| 10 | Controle van het laden | Draait de naald na het loslaten naar een andere stand, dan was hij niet goed geladen; laad hem de volgende keer in de stand waarin hij vanzelf zou gaan | T 3:57 |

Doorlopend:
- **Steun:** leg de pink tegen de sternumspreider of de borstwand, of de onderkant van de handpalm op de spreider of de
  borstwand; dat dempt tremor [T 13:52; G 13:55–14:37]. In beeld lijkt de hand met de naaldvoerder daarbij op de
  ondergrond te rusten [B 14:32].
- **Forehand of backhand:** bij weefsel dat van je af buigt (de verre kant van de bolling) is forehand makkelijker;
  bij weefsel dat naar je toe bolt, zoals het rechter atrium voor een tabaksbuidel, kom je met forehand bijna parallel
  aan het weefsel, zeker binnen de borstkas, en is backhand de juiste keuze. Volgens de spreker hebben ook gevorderde
  assistenten hier nog moeite mee [T 11:38; G 11:42–13:49]. In beeld steekt de naald aan de verre en aan de nabije
  kant van een kleinere, ronde vrucht [B 11:58–13:30].
- **Bij een klep:** steek loodrecht op de chirurgische annulus en volg die, niet recht omhoog; dan wordt het weefsel
  goed tegen de naairing van de klep gedrukt [G 18:01–18:21]. Dit sluit aan op de kaart mitralisannulus.

## 4. De beweging in meetbare termen (voor het model)

- **Laadpositie en laadhoek.** Waar op de boog de naaldvoerder de naald vasthoudt (als fractie van de boog) en de hoek
  tussen naald en bek van de naaldvoerder. Referentie: midden van de naald, 90° [T 1:23; G 1:27–1:49; B 1:47].
- **Begin van de beweging.** Hoeveel de pols vóór de insteek al is ingedraaid [G 10:08–10:42].
- **Insteekhoek.** Hoek tussen de naaldpunt en het weefseloppervlak bij de insteek. Referentie: 90° [T 5:40]. Dit is de
  maat "insteekhoek" uit §10.5; in ronde 7 bepaalt hij al de prikkracht (H1).
- **Boogvolging.** Een ideale steek is een draaiing rond het middelpunt van de naaldcirkel; alles wat de naald daarnaast
  verschuift, is duwen of wrikken [T 8:18, 9:19]. In ronde 7 gemeten als zijwaartse belasting (H2).
- **Hoeveel de hand en arm meebewegen.** Bij goed laden draait alleen de pols; bij schuin of achter laden beweegt de
  hand door de ruimte en uiteindelijk de arm [G 2:27–2:38, 3:43–3:56]. Voorstel: de weglengte van de pols ten opzichte
  van de draaiing van de naald [A].
- **Dubbele greep.** De tijd dat naaldvoerder en pincet de naald tegelijk vasthouden. Referentie: nul [T 10:51].
- **Gatgrootte als uitkomst.** Hoe groter het gat, hoe meer het bloedt; in een prothese lekt het [G 7:17–7:53]. In het
  model: de gatgrootte na de steek, meegenomen in de virtuele drukproef (§10.5 H) [A].

## 5. Fouten en wat het weefsel doet

| Fout | Wat er gebeurt | In ronde 7 | Bron |
| --- | --- | --- | --- |
| Naaldvoerder in de handpalm bij een fijne steek | Minder controle over de naald | – | T 0:58; G 0:38–0:56 |
| Laden achter op de naald, schuin | Meer knikken van de pols, de hand en arm bewegen door de ruimte; moeilijker loodrecht insteken en de boog volgen | – | G 1:52–2:38 |
| Schuin insteken | Grotere wond; de dikte van de hap is slecht te sturen | Hoek bepaalt de prikkracht (H1) | T 5:40; G 6:14–6:22; B 6:15 |
| Duwen in plaats van draaien | Groter gat; meer bloeding uit het steekgat, lek in een prothese | Zijwaartse belasting en scheur (H2); "strijken met de schacht" (H6) | T 8:18; G 8:22–9:16 |
| Wrikken naar de uitsteekplaats | Scheur met de hiel van de naald, bij de insteek | Zijwaarts trekken (H2, H6) | T 9:19; G 9:23–10:05; B 9:40–10:06 |
| Naald tegelijk in naaldvoerder en pincet | Het weefsel scheurt | Nog niet: het pincet doet in R2.7 nog niets | T 10:51; G 10:55–11:23 |
| Forehand bij weefsel dat naar je toe bolt | De naald komt bijna parallel binnen in plaats van loodrecht | Nog niet: één vlak kussen | T 11:38; G 12:31–12:46 |
| Geen steun voor de hand | Tremor | – | G 13:55–14:37 |
| Terughalen via hetzelfde gat | Een gat zonder steek | Ja (H3, H6) | Ronde 1 (A9) |
| Hap aan één kant | Geen steek over beide wondranden | Ja (H6) | Ronde 1 (A9) |

**Vooruitblik op T7 (tabaksbuidelhechting in de aorta).** De naald volgen, niet opnieuw insteken waar je net
uitkwam, en genoeg draad aan de buitenkant laten. De stevigheid zit in de adventitia, niet in de media, en je moet de
tabaksbuidel kunnen zien als het tijd is om te canuleren. Een veelgemaakte fout is steeds vlak bij het vorige
uitsteekgat weer insteken: dan is de tabaksbuidel nauwelijks te zien [T 14:39; G 14:39–16:40]. In beeld eerst een
tabaksbuidel waarvan de draad rondom zichtbaar op de vrucht ligt, daarna een waarbij dat nauwelijks zo is
[B 15:05–16:32].

## 6. Open vragen

Voor de chirurg (en de experts):
- Naaldmaat en -type voor de oefening: welke cirkelvorm, lengte en draaddikte? Welke bij kinderen? (Ronde 7 gaat uit
  van een 3/8-cirkel met een straal van ongeveer 4 mm; in de video is de maat niet af te lezen.)
- Is "midden van de naald, loodrecht" ook jouw standaard, ook bij kleine naalden? Welke afwijking is acceptabel?
- Welke fouten van beginners zie je het vaakst, in welke volgorde van belang?
- Wil je naast het vlakke kussen een bol oefenweefsel met een snede (zoals de sinaasappel) en een klein, kwetsbaar
  bolletje (zoals de druif)?
- Welke weefsels eerst na het kussen: dun atrium, kwetsbare aorta, prothese?

Niet uit het beeld te halen: de precieze laadhoek bij de afwijkende laadwijze, hoeveel de pols wordt ingedraaid, of
het weefsel bij de koevoetfout zichtbaar scheurt, en welke steek precies forehand of backhand is.

## 7. Wat ronde 7 al dekt en voorstellen voor daarna

**Al gedekt door ronde 7 (R2.7):** indrukken vóór prikken en een prikkracht die van de hoek afhangt (H1); de boog
volgen, met zijwaartse belasting en scheuren bij schuiven of zijwaarts trekken (H2); terugtrekken zonder nieuwe schade
(H3); draadspanning en de richting van doortrekken (H4); zichtbare weerstand (H5); de vier reviewproeven fysisch (H6);
een meetprotocol voor een fysiek kussen (H7).

**Voorstellen voor daarna** (eerst als test te schrijven):
- **S1 Laden als handeling.** De naaldvoerder kan de naald op elk punt van de boog en onder elke hoek pakken; de
  simulator registreert laadpositie en laadhoek. Geladen in het midden en loodrecht lukt een steek met alleen een
  draaiing van de pols; anders vraagt dezelfde steek meer verplaatsing van hand en arm.
- **S2 Het pincet.** Tegentractie en het overnemen van de naald. Houden naaldvoerder en pincet de naald tegelijk vast
  terwijl een van beide beweegt, dan stijgt de belasting van het weefsel tot het scheurt; loslaten op het moment van
  pakken geeft geen extra belasting.
- **S3 Gebogen weefsel.** Een bol kussen met een snede naast het vlakke. Weefsel dat naar je toe bolt, is met forehand
  alleen schuin te raken (hogere prikkracht, dichter bij wegglijden, volgens H1); met backhand loodrecht.
- **S4 Steun en tremor.** Een vast steunpunt voor de hand (rand van het veld); zonder steun een tremor op de naald
  volgens de ruisvloer van de bediening.
- **S5 Gatgrootte en lekkage.** De grootte van elk gat na de steek telt mee in de virtuele drukproef; in een
  prothesekussen sluiten gaten niet.
- **S6 Weefselkeuze.** Naast het kussen een dun weefsel (zoals het atrium) dat eerder bloedt, een kwetsbaar weefsel met
  een lagere scheurgrens (zoals de druif in de video) en een prothese; waarden vast te leggen door experts.
- **S7 Oefenvormen van het fysieke model.** De oefeningen lineair en vijfhoek uit tutorial 1614 ook virtueel, met
  dezelfde maten, zodat een expert dezelfde oefening op beide kan doen.
