# Ronde U3: IC aan bed (B) en voorschrijven (B)

UI-spoor. Verandert waar en hoe iets op het IC-scherm staat, niet wat de simulator berekent of zegt. Keuze van de
gebruiker uit `docs/ui/README.md`: IC aan bed voorstel B (werkbalk met panelen) en voorschrijven voorstel B (lade naast
de monitor), in één pull request. Review: de CI plus het speelmoment van de gebruiker; geen review door Astra.

## Doel

De monitor blijft groot en in beeld bij elke handeling. Eén vaste werkbalk links opent één paneel tegelijk naast de
monitor; voorschrijven, beademing, onderzoek, ritme, pacing, procedures en bellen zijn panelen, geen dialogen over de
monitor heen.

## Eerst zelf gekeken (op main 8f5412d, 1366 × 768)

- Drie kolommen (bed, monitor, zijpaneel); de monitor is ongeveer 40 % van de breedte. Voorschrijven en de andere
  handelingen zijn modale dialogen die de monitor bedekken.
- De reanimatieknop staat in de kop, tussen pauze en Beëindigen.
- Voorschrijven: zes knoppen "Opdragen" onder elkaar, twee sluitknoppen, "Opdrachten" onder de lijst (bij een lange
  lijst buiten beeld), wat loopt staat verspreid in de lijst.
- Schermafdrukken: `docs/ui/u3/voor/` (`node docs/ui/u3/maak.mjs voor`).

## Acceptatiecriteria

Elk criterium heeft een controle in `e2e/run.mjs` (naam begint met "U3:").

| | Criterium | Controle |
| --- | --- | --- |
| U3-1 | Eén werkbalk links (`navigation` "Werkbalk") met, in deze volgorde: de handelingen (Voorschrijven, Beademing en zuurstof, Onderzoek, Ritme en reanimatie, Pacing, Procedures en besluiten, Collega bellen), daarna de weergaven (Aan bed, Overzicht, Uitslagen, Logboek, Patiënt), en onderaan los de reanimatieknop. In de kop staat geen reanimatieknop meer. | "U3: één werkbalk …" |
| U3-2 | Bij elk paneel, ook voorschrijven, staat de monitor rechts in beeld, niet bedekt, en minstens 50 % van de breedte van het werkvlak; elk paneel past naast de monitor zonder horizontaal schuiven. | "U3: monitor naast elk paneel …" |
| U3-3 | Een handeling opent als paneel (`role="dialog"` met de bestaande naam), niet modaal: er is geen overlay en de monitor blijft bedienbaar (pauze, herkomst). Sluiten brengt je terug naar de weergave die je had (standaard "Aan bed"). | "U3: handeling als paneel …" |
| U3-4 | "Paneel sluiten" laat de monitor de volle breedte van het werkvlak nemen (≥ 85 %); een knop in de werkbalk brengt het paneel terug. De knop "Monitor vergroten" vervalt. | "U3: paneel sluiten …" |
| U3-5 | Overdracht, interpretatie, MDO, beëindigen en het eindvenster blijven modale dialogen (de klok staat stil of het scenario is af). | bestaande controles blijven groen |
| U3-6 | Voorschrijven: wat loopt staat bovenaan de lijst, gemarkeerd ("loopt") met de knoppen "Wijzigen" en "Stop"; de opdrachtenlijst staat onderaan het paneel en blijft in beeld bij een lange lijst; één sluitknop ("Klaar"). Labels van de invoervelden en `tr[data-item]` blijven. | "U3: voorschrijven als lade …" |
| U3-7 | Bij een stilstand staat de reanimatiebalk boven de monitor en blijft het ritme in beeld als "Ritme en reanimatie" open is. | "U3: bij een stilstand …" |
| U3-8 | Niets verandert aan wat de simulator berekent: alle bestaande voorbeeldruns via de echte bediening geven dezelfde uitkomst (outcome-hash) als de referentie. | bestaande controles "… via de UI gelijk aan de referentie" |
| U3-9 | Werkt op 1366 × 768, 1280 × 720 en 1024 × 700: werkbalk en paneel zonder horizontaal schuiven, alarmtekst niet afgekapt; monitor ≥ 50 % bij 1280 px en ≥ 45 % bij 1024 px (daar is het brede paneel 400 px); bij een stilstand op 1024 × 700 geen afgekapte tegel. | "U3: smallere schermen …", "U3 (T4) …" en de U1-controles |

## Wat niet verandert

Engine, model, scoring, de tekst van meldingen en debrief, `data-testid`'s, de namen van de dialogen en de labels van
invoervelden. Debrief (U4) wacht op #31.

## Vooraf door experts vast te leggen

Niets: geen klinische inhoud.

## Eigen controle

Zie `docs/verslag-ui-3.md`.
