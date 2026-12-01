# Procedurekaarten en MMCTS als referentie

Stand 1 december 2026. Kopie van de documenten uit het claude.ai-project, zodat de bouwers ze naast het rondeplan
hebben. Alle kaarten zijn concepten (`validation_status: placeholder`); een chirurg moet ze controleren.

## Kaarten

| Kaart | Voor | Bron (MMCTS-tutorial) | Stand |
| --- | --- | --- | --- |
| [mitralisannulus.md](mitralisannulus.md) | Ronde 8: steken in de mitralisannulus | 821 | Tekst en beeld, hele video (0:20–8:03); geen ondertitels beschikbaar |
| [basissteek.md](basissteek.md) | T1, ronde 7 en verder: de beweging van één steek | 1852 en 1614 | 1852: tekst, volledige gesproken uitleg en beeld (ongeveer 35 tijdstippen); 1614: tekst |
| [canulatie.md](canulatie.md) | T7: canulatie met tabaksbuidelhechting | 715, 1663, 1649 (en 1852) | 715 (kind): tekst en beeld (17 tijdstippen); 1663: tekst, beeld tot 9:00; 1649: tekst |

Elke kaart geeft per onderdeel de bron: tutorialtekst, gesproken uitleg of eigen waarneming in het beeld, met het
tijdstip, of een aanname. Elke kaart eindigt met open vragen voor de chirurg en een voorstel voor acceptatiecriteria.

## Besluit over het gebruik van MMCTS (24 november 2026)

De video's worden niet gekopieerd maar geïnterpreteerd: ze worden via de speler bekeken en stappen, speelveld en
bewegingen worden in eigen woorden vastgelegd, met de tutorial en het tijdstip als bron; een chirurg controleert.
Grond: auteursrecht beschermt de opname, niet de techniek (TRIPS art. 9 lid 2). Geen download, geen beeld, geluid of
tekst in het product (zie ook de bronregel in `CLAUDE.md`). Verwerking op schaal (download, automatische
beeldanalyse) blijft een licentievraag aan EACTS. De volledige uitwerking staat in §18 van de productspecificatie
(claude.ai-project).

## Bibliotheek

De Sheet "MMCTS-bibliotheek" in claude.ai (https://claude.ai/artifact/QHhqHRyfFfXs3FSBRGYxXL) bevat alle 1007 video's
op mmcts.org (780 tutorials, 227 casusverslagen) met categorie, duur, DOI en PMID. De categorie- en tutorialpagina's
van mmcts.org geven hun gegevens als JSON (Inertia); een tutorialpagina bevat per videodeel een titel, een starttijd en
een beschrijving van de stap.

## Werkwijze

- **Tekst:** de tutorialpagina ophalen; de paginagegevens leveren de stappen met starttijden.
- **Gesproken uitleg:** waar Vimeo automatische ondertitels heeft, zijn die in de speler te lezen (de teksttrack op
  verborgen zetten en de regels met hun tijden uitlezen). Niet elke video heeft ze (821, 1663 en 715 niet). Alleen
  lezen om te interpreteren, niet opslaan.
- **Beeld:** de Vimeo-speler openen (player.vimeo.com/video/{id}), één keer op afspelen klikken, daarna per tijdstip
  zoeken en een uitsnede van het videobeeld nemen; 2 tot 4 tijdstippen per videodeel, gekozen met de tekst of de
  gesproken uitleg erbij. Fijne details (naaldmaat, precieze hoeken) zijn vaak niet af te lezen. Na een paar uur geeft
  de speler een netwerkfout; opnieuw laden lost het op.

## Nog open

- Canulatie: het beeld van de veneuze canulatie en de vents in 1663 en het oefenmodel 1649.
- Kandidaten voor volgende kaarten: decanulatie en het knopen van de tabaksbuidels (1671); T4 coarctatie bij de
  neonaat (654, 1147); T6 patchsluiting (geen losse VSD-tutorial; wel 1778 AVSD, 1976 ASD-casus en 1163 anatomie van
  de VSD met het geleidingssysteem).
