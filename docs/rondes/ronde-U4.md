# UI-ronde U4: debrief als verslag in lagen (voorstel B)

Spoor UI. Eén pull request. Review: de CI plus het speelmoment van de gebruiker (geen review door Astra).
Keuze uit [`docs/ui/README.md`](../ui/README.md) §2 en §3: debrief B ("verslag in lagen"), zoals vastgelegd in de
werkstand ([`docs/sporen/ui.md`](../sporen/ui.md), "Daarna U4: debrief (B)"). De analyse van het huidige scherm staat in
README §1 ("Debrief"): veertien panelen in twee kolommen, 3300 px hoog, "Jouw beloop" pas na vier panelen, de
beslismomenten helemaal onderaan, een groot leeg vlak onder de tijdlijn, en de placeholderscore als grootste getal.

## Wat verandert niet

Engine, model, scoring, scenario's, de tekst van de debrief en het Markdown-verslag (`debrief/report.ts`). Elk paneel
houdt zijn titel, inhoud en knoppen; geen paneel wordt dichtgeklapt (in de mockup waren er twee dicht, dat doen we niet:
alle tekst blijft op de pagina, voor de e2e en voor wie het verslag doorleest). Het reviewscherm, dat dezelfde stijlen
deels deelt, blijft zoals het is.

## Volgorde

Eén kolom, in drie groepen; de inhoudsopgave links volgt dezelfde volgorde.

1. **Terugkijken:** In het kort (uitkomst, score met subscores, en "Jouw beloop: wat ging goed, wat niet") ·
   Beslismomenten · Werkwijze · Tijdlijn · Wat gebeurde er · Opdrachten · Jouw interpretaties · Overleg · MDO
2. **Opnieuw:** Deze patiënt (met "Zelfde patiënt opnieuw") · Terugzetten · Wat als
3. **Naslag:** Algemene leerpunten · Beperkingen van het model · Achtergrond · Replay en export

De beslismomenten (de vragen om op terug te kijken) komen direct na "In het kort": in U0 het leerzaamste deel, nu
helemaal onderaan. Werkwijze en tijdlijn volgen, omdat ze het waarom van de beslismomenten laten zien.

## Acceptatiecriteria

| | Criterium | Controle |
| --- | --- | --- |
| U4.1 | Links een inhoudsopgave (`nav` "Inhoud van de debrief", ≤ 240 px breed) met één link per onderdeel, in de volgorde van de pagina; elk onderdeel van de kolom heeft precies één link | e2e "U4.1: inhoudsopgave …" |
| U4.2 | Een link in de inhoudsopgave brengt het onderdeel bovenaan de kolom in beeld en markeert die link als huidige plek (`aria-current`); scrollen verplaatst de markering mee | e2e "U4.2: …" |
| U4.3 | Eén leesbare kolom: alle onderdelen onder elkaar met dezelfde linkerkant, de kolom hooguit 960 px breed | e2e "U4.3: één kolom …" |
| U4.4 | "In het kort" bovenaan: de uitkomst is het grootste getal of woord (de placeholderscore kleiner), en bij 1366×768 staat het eerste punt van "Jouw beloop" zonder scrollen in beeld | e2e "U4.4: in het kort …" |
| U4.5 | De volgorde van de onderdelen is die hierboven (beslismomenten direct na "In het kort") | e2e "U4.5: volgorde …" |
| U4.6 | Alle tekst blijft: voor elk van de 22 voorbeeldruns zijn uitkomst, scorevak en elk paneel woord voor woord gelijk aan de referentie op `main` (e5ffe7a), en geen paneel is dicht | e2e "U4.6: debrieftekst …" tegen `e2e/ref/u4-debrieftekst.json` |
| U4.7 | Bij 1024×768 passen inhoudsopgave en kolom naast elkaar, zonder horizontale overloop | e2e "U4.7: 1024 px …" |
| U4.8 | Alle bestaande controles blijven groen | `pnpm check` |

De referentie (U4.6) is gemaakt met `node e2e/u4-debrieftekst.mjs` op de build van `main` (e5ffe7a), in een eigen
commit vóór de wijziging, twee keer gedraaid en byte-gelijk. Tekst uit `textContent` met samengevoegde witruimte,
zonder grafieken (hun asverdeling volgt de breedte).

## Vooraf door experts vast te leggen

Niets: U4 verandert alleen plaats en volgorde.

## Voor het speelmoment van de gebruiker

1. Leest de debrief nu van boven naar beneden als een verslag? Is de volgorde goed (beslismomenten vóór werkwijze en
   tijdlijn)?
2. Werkt de inhoudsopgave om terug te springen naar een onderdeel?
