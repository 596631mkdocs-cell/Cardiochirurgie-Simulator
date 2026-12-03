# UI-ronde U3: IC aan bed (voorstel B) en voorschrijven (voorstel B)

Spoor UI. Eén pull request. Review: de CI plus het speelmoment van de gebruiker (geen review door Astra).
Keuze uit [`docs/ui/README.md`](../ui/README.md) §2 en §3: IC aan bed B ("werkbalk met panelen") en voorschrijven B
("lade naast de monitor"). Uit het speelmoment van 2 december ([`docs/speelmomenten/2026-12-02-ic-V1.md`](../speelmomenten/2026-12-02-ic-V1.md),
PR #36) gaan mee: F6 (trendcurves met de baseline van de patiënt), F7 (logischer cartoon, pompen herkenbaar) en F10
(een tab met de lopende medicatie). Stand-by (F10) is nieuw gedrag en komt uit IC 17.1; U3 maakt er alleen plaats voor.

## Wat verandert niet

Engine, model, scoring, scenario's en de tekst van meldingen en debrief. De dialogen houden hun naam, inhoud en
knoppen (op één na: voorschrijven verliest de tweede sluitknop "Klaar", punt uit U0). Elke opdracht gaat via dezelfde
rij en dezelfde controles (tienvoudige fout, buiten het model) naar de verpleegkundige.

## Acceptatiecriteria

| | Criterium | Controle |
| --- | --- | --- |
| U3.1 | Eén werkbalk links (≤ 110 px): handelen boven (de zeven acties, zelfde namen), kijken eronder (Aan bed, Overzicht, Medicatie, Trends, Uitslagen, Logboek, Patiënt), het reanimatiesein apart onderaan en altijd in beeld | e2e "U3: werkbalk links …" |
| U3.2 | Aan bed: patiënt en onderzoek in het paneel; de monitor houdt minstens 55 % van de breedte en is onbedekt | e2e "U3: aan bed …" |
| U3.3 | Een actie (voorschrijven, beademing, onderzoek, ritme, pacing, procedures, collega) opent als paneel naast de monitor, zonder achtergrond; de monitor blijft zichtbaar (≥ 45 %), elke monitortegel past | e2e "U3: voorschrijven als lade …" |
| U3.4 | Voorschrijven: wat loopt staat bovenaan de lijst; één sluitknop; na sluiten terug in het paneel van daarvoor | e2e "U3: voorschrijven: wat loopt …", "U3: na sluiten …" |
| U3.5 | Het paneel kan dicht: de monitor krijgt dan ≥ 85 % van de breedte; "Aan bed" opent het weer (vervangt "Monitor vergroten") | e2e "U3: paneel dicht …" |
| U3.6 (F7) | Elke lopende pomp staat als herkenbare spuitpomp met naam aan de infuuspaal, met een lijn naar de centrale lijn in de hals; het onderhoud op een eigen pomp; een nieuwe spuit verschijnt | e2e "U3 (F7) …" |
| U3.7 (F10) | Tab Medicatie: elke lopende pomp met dosis en mL/u, het onderhoud, de opdrachten; dosis aanpassen en stoppen gaan als opdracht naar de verpleegkundige; een knop Stand-by staat er, uit, met de uitleg dat het nog niet kan | e2e "U3 (F10) …" (twee controles) |
| U3.8 (F6) | Tab Trends: per gemeten waarde (HF, MAP, CVD, en PAP, etCO2, temperatuur waar gemeten) een trend met de eigen waarde bij aankomst gestippeld; gelabeld als modeltrend, geen normaalwaarde | e2e "U3 (F6) …", Vitest `apps/web/src/icu/trends.test.ts` |
| U3.9 | Bij 1024 px passen werkbalk, paneel en monitor naast elkaar, zonder horizontale overloop | e2e "U3: 1024 px …" |
| U3.10 | Alle bestaande controles blijven groen (de voorbeeldruns worden via de panelen gespeeld en geven hetzelfde beloop) | `pnpm check` |

## Aanvulling uit pull request #38

Pull request #38 bouwde U3 tegelijk met #41 en is gesloten als vervangen. Vijf punten die daar stonden en in `main`
ontbraken, komen er in een eigen kleine pull request bij. Alleen plaats en bediening; geen engine, model, scoring of
meldingstekst.

| | Criterium | Controle |
| --- | --- | --- |
| U3.11 | De reanimatiebalk staat boven de monitor, in de kolom van de monitor, op één regel bij 1366 px, en laat de monitor vrij | e2e "U3.11 (uit #38) …" (V8-goed) |
| U3.12 | Zolang het belpaneel open is, staat boven de monitor dat de klok stilstaat; het reanimatiesein sluit het belpaneel en gaat één keer uit, ook als het in de wachtrij staat; de knop zegt dan "Sein gegeven, klok staat stil". Achter een ander paneel loopt de klok en staat de balk er niet | e2e "U3.12 (uit #38) …" (2) |
| U3.13 | Bij een reeks meldingen staan er hooguit twee tegelijk op de monitor; een tip wijkt als laatste (hij staat niet in het logboek), de andere staan in het logboek | e2e "U3.13 (uit #38) …" |
| U3.14 | De opdrachten staan onderaan de voorschrijflade en blijven in beeld; bij 1024×700 met veel opdrachten blijft er boven de opdrachten een middel in beeld | e2e "U3.14 (uit #38) …" |
| U3.15 | In voorschrijven draagt elke lopende gemodelleerde pomp het label "loopt", een stilstaande niet (een niet-gemodelleerd infuus heeft geen loopstand in het model; de opdracht toont "gevolg onbekend") | e2e "U3.15 (uit #38) …" |
