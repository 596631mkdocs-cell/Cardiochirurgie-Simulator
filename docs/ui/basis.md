# Basis voor het uiterlijk (voorstel U0)

Eén samenhangende basis voor alle schermen. De waarden staan als CSS-variabelen in [`basis.css`](basis.css); de
[voorbeeldpagina](basis-voorbeeld.html) ([schermafdruk](basis-voorbeeld.png)) laat ze samen zien. Alle mockups in
`voorstellen/` gebruiken deze basis. Het zijn UI-waarden, geen klinische; ze horen dus niet in het parameterregister.

Uitgangspunten:

1. **Lezen in een donkere IC.** Donker, maar niet zwart; tekst niet zuiver wit. Grote cijfers voor de monitor, een
   leesbare tekstmaat (15 px in plaats van 14) voor de rest.
2. **Kleur is nooit de enige drager.** Elke alarmprioriteit heeft een vorm, een woord en een kleur; elk monitorkanaal
   heeft een naam en een vaste plek.
3. **Eén ding valt op.** Per scherm één hoofdknop; rood alleen voor alarm HOOG, de reanimatie en wat niet terug kan.
4. **Onbekend leest nooit als veilig.** Wat niet gemodelleerd is, krijgt een eigen kleur en een stippelrand.
5. **De trainingsmelding staat altijd bovenaan**, als smalle vaste balk, op elk scherm en boven elke dialoog.

## Kleuren

| Rol | Variabele | Waarde | Contrast |
| --- | --- | --- | --- |
| Achtergrond | `--bg` | `#0c1015` | — |
| Vlak, vlak 2, vlak 3 | `--surface`, `--surface-2`, `--surface-3` | `#141a21`, `#1c242d`, `#26303b` | — |
| Tekst | `--text` | `#dde3ea` | 14,8 op `--bg` |
| Tekst 2 (uitleg) | `--text-2` | `#b4bdc8` | 9,2 op `--surface` |
| Tekst 3 (labels, eenheden) | `--text-3` | `#8893a0` | 5,6 op `--surface` |
| Accent (hoofdknop, focus, selectie) | `--accent` | `#8fb8ff` | 9,5 op `--bg` |
| Trainingsbalk | — | `#f3e3b3` op `#2a2414` | 12,1 |

Contrast volgens de WCAG-formule, uitgerekend met een klein script; alle tekst haalt minstens 4,5 : 1, ook in de
nachtstand (`--text-3` daar 4,3 : 1 voor labels van 12 px vet; in de bouw nog één stap lichter).

De huidige app gebruikt bijna dezelfde donkere vlakken (`#07090c`, `#11151b`); de basis maakt de achtergrond iets
lichter, zodat vlakken en randen minder hard tegen elkaar afsteken, en maakt tekst iets minder wit.

## Alarmen

| Prioriteit | Vorm | Woord | Kleur | Beweging |
| --- | --- | --- | --- | --- |
| Hoog | ▲ | HOOG | wit op donkerrood `#d42b24` (5,0 : 1) | knippert, 1 s; niet bij "minder beweging" |
| Middel | ◆ | MIDDEL | donker op amber `#f6c443` (11,2 : 1) | stil |
| Laag | ● | LAAG | cyaan `#59c7ea` op donker, met rand | stil |
| Geen | — | Geen actieve alarmen | grijs | stil |

- **Kleurenblindheid.** Bij rood-groenblindheid worden rood en amber allebei geel-bruin. Daarom zijn HOOG en MIDDEL
  ook in helderheid omgekeerd: HOOG is donker met witte letters, MIDDEL licht met donkere letters (verschil 3,1 : 1),
  en ze hebben een andere vorm en een ander woord. De voorbeeldpagina bootst deuteranopie en protanopie na; daar was
  de eerste versie (lichtrood met donkere letters) te dicht bij amber en is aangepast.
- **Een waarde buiten de grens.** De tegel krijgt een rand en een getint vlak in de kleur van de prioriteit, met het
  teken (▲ ◆ ●) in de onderregel. De waarde zelf knippert niet; nu knippert ze weg en is ze de helft van de tijd
  onleesbaar ([schermafdruk 04](huidig/04-ic-aan-bed.png)).
- **Alarmbalk.** Teken, woord, de volledige tekst met waarde (niet afkappen), daarna "+3" met de andere alarmen bij
  aanwijzen; "Geluid pauzeren" rechts. In de mockups staat de balk tussen patiënt en klok, net als nu.
- **Monitorkanalen** houden de gangbare kleuren (ECG groen, ABP rood, CVD blauw, PAP geel, SpO2 cyaan, CO2 wit,
  temperatuur oranje), altijd met naam en op een vaste plek. Het groen van de ECG en het rood van de ABP zijn bij
  rood-groenblindheid moeilijk te onderscheiden; naam en plek dragen dan de betekenis.
- **Buiten het model / onbekend:** paars `#c9a6ff` op `#241a36`, stippelrand. Gebruikt voor "Buiten het model",
  "gevolg onbekend" en wat (nog) niet gebouwd is (het pincet in de OK-mockups).

## Letters

- **Tekst:** Inter als die op het systeem staat, anders Segoe UI of de systeemletter. De build is één bestand zonder
  download; een eigen lettertype inbouwen maakt het bestand per gewicht groter en is niet nodig.
- **Cijfers:** een smalle letter met vaste cijferbreedte (`Barlow Semi Condensed`, anders `Roboto Condensed` of
  `Arial Narrow`), zodat 107 en 111 even breed zijn en een cijfer niet springt.
- **Maten:** 12 (labels, hoofdletters met spatiëring), 13 (klein), 15 (tekst), 18 (kop), 24 (paginakop); monitor 40
  voor gewone tegels en 64 voor de grote. Niets kleiner dan 12 px.

## Ruimte

- Raster van 4 px: 4, 8, 12, 16, 24, 32.
- Afronding 8 px voor vlakken, 5 px voor knoppen en velden.
- Tussen panelen 12–16 px; binnen een paneel 12 × 16 px.

## Knoppen en invoer

- Minimaal 40 px hoog (groot: 48 px, voor "Naar bed", "Klaar", "Opdragen" in een lade).
- Vier soorten: hoofdknop (accent, één per scherm of dialoog), gewoon, stil (zonder rand, voor "Sluiten"), gevaar
  (rood, alleen reanimatiesein en onomkeerbare stappen).
- Een knop die aan staat (Loep, Geluid aan) heeft een accentrand (`aria-pressed`), niet alleen een andere kleur.
- Focus: 3 px accentrand met 2 px afstand, altijd zichtbaar bij toetsenbordgebruik.

## Nachtstand

Nu dimt de nachtstand het hele scherm met een filter (`brightness(0.72)`), ook de alarmen. Voorstel: de nachtstand
verlaagt alleen vlakken en tekst (klasse `nacht`), de alarmkleuren blijven even fel. Een alarm moet 's nachts niet
zachter zijn.

## De trainingsmelding

Een smalle balk van 28 px bovenaan elk scherm, in een warme, gedempte kleur die niet op een alarm lijkt:
**"Trainingssimulatie, niet voor klinisch gebruik"**, met daarachter de tekst over synthetische golfvormen en
placeholders. Hij staat boven de navigatie en boven dialogen en panelen; hij is niet weg te klikken. Nu staat hij als
tweede regel onder de kop en wordt hij door elke modale dialoog gedimd en deels bedekt (zie [07](huidig/07-voorschrijven.png)).

## Richting (U5)

Vastgelegd na de audit van december 2026 (unslop en Impeccable), voor elk volgend scherm:

- **Karakter:** nuchter, exact, rustig onder druk. Geen versiering die niets zegt.
- **Wereld:** een IC-box 's nachts: een donkere monitor, de groene ECG-lijn, de blauwe gloed van pompdisplays. De
  neutrale kleuren blijven het grafiet van deze basis, het accent `--accent`.
- **Eén moment per scherm.** Op het startscherm een klein, levend monitorfragment uit de eigen engine; op de
  IC-schermen zijn monitor en trends dat moment al.
- **Signatuur:** het P-merkje is het enige teken voor "nog niet door een expert beoordeeld", overal dezelfde vorm.
- **Niet doen:** lettertegels als iconen, labels in hoofdletters met letterafstand op nieuwe schermen, lege
  opvulling, versielabels die niet kloppen.

## Wat het kost

De basis is vooral `apps/web/src/styles.css` en `icu.css`: de variabelen vervangen en de alarmklassen herschrijven.
Dat raakt geen e2e-controle, behalve de controle in `e2e/shots.mjs` dat monitortegels niet overlopen (grotere
tekstmaat). Voorstel: de basis als eerste UI-PR, los van de schermen, met schermafdrukken voor en na.
