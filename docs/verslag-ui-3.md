# Verslag UI-ronde U3: IC aan bed (B) en voorschrijven (B)

Rondebestand: `docs/rondes/ronde-U3.md`. Alleen indeling en uiterlijk; engine, model, scoring en de tekst van
meldingen en debrief zijn niet veranderd.

## Wat er veranderde

- **Werkbalk links** (`nav` "Werkbalk"): bovenaan de zeven handelingen, daaronder de vijf weergaven (Aan bed,
  Overzicht, Uitslagen, Logboek, Patiënt, als tabs), onderaan los de reanimatieknop. De actiebalk onderaan en de
  reanimatieknop in de kop zijn weg; de kop heeft daardoor meer ruimte voor de alarmbalk.
- **Eén paneel naast de monitor.** De handelingen zijn dezelfde dialogen, maar als paneel (`role="dialog"`, zelfde
  naam, geen overlay, niet modaal): de monitor blijft rechts in beeld en bedienbaar. Sluiten (knop of Escape) brengt
  je terug naar de weergave die je had. "Paneel sluiten" geeft de monitor het hele werkvlak; de knop "Monitor
  vergroten" vervalt. Overdracht, interpretatie, MDO, beëindigen en het eindvenster blijven modaal.
- **Aan bed** is een weergave: tekening, onderzoek, bevindingen en de laatste drie opdrachten. Pompen, beademing,
  drains en team staan onder **Overzicht**.
- **Voorschrijven als lade** (breder paneel): wat loopt staat bovenaan met "loopt …", "Wijzigen" en "Stop"; de kolom
  "Nu" is opgegaan in die markering; de opdrachten staan onderaan het paneel en blijven in beeld; één sluitknop
  ("Klaar"). Labels van de velden en `tr[data-item]` zijn gelijk gebleven.
- **Reanimatiebalk** boven de monitor (was onder het werkvlak).
- **Meldingen** (toasts) staan onderaan de paneelkolom, in de flow: ze bedekken de monitor en de knoppen van het
  paneel niet meer. Met het paneel dicht staan ze linksonder over de monitor.
- **Onderste monitorrij**: een grens mag onder het label doorlopen in plaats van afgekapt te worden ("> 0,5" bij
  urine was al op `main` half weg).
- Code: `screens/Icu.tsx` (indeling), `icu/Dialogs.tsx` (`Modal` kent een paneelvorm via `icu/panel.ts`),
  `icu/Prescribe.tsx` (volgorde, markering, opdrachten in de voet), `icu/Bedside.tsx` (kop in het paneel), nieuwe
  stijl in `ic-werkbalk.css` (A604). `icu.css` is niet aangeraakt: #31 heeft het open.

## Schermafdrukken

`docs/ui/u3/voor/` (main 8f5412d) en `docs/ui/u3/na/`, met dezelfde stappen: `node docs/ui/u3/maak.mjs voor|na` na
`pnpm build`. Aan bed, voorschrijven (met twee lopende pompen), ritme bij een stilstand, beademing, collega bellen,
overzicht, monitor alleen, en aan bed en voorschrijven op 1024 × 700.

## Controles

Nieuwe e2e-controles (naam begint met "U3:"): werkbalk en volgorde; monitor naast elk van de twaalf panelen (≥ 50 %,
niet bedekt, paneel zonder horizontaal schuiven); handeling als paneel, pauze bedienbaar, terug naar de vorige weergave;
paneel sluiten (≥ 85 %); voorschrijven als lade; smallere schermen (1280, 1024); reanimatiebalk boven de monitor;
geen paginafouten. Op `main` faalden ze (2 van de 139 controles bij `node e2e/run.mjs V1-goed`: de werkbalk ontbreekt,
waarna het blok vastliep).

Aangepast aan de nieuwe indeling, niet afgezwakt:

- `navigation` "Acties" wordt "Werkbalk" (helper en de controle "de actiebalk is in elke casus dezelfde").
- Onderzoek in de helper opent eerst de tab "Aan bed"; het team wordt gelezen na de tab "Overzicht".
- "aan bed: patiënt zichtbaar, monitor als paneel (niet schermvullend)" en "monitor vergroten en terug naar bed" zijn
  vervangen door "aan bed: patiënt zichtbaar in het paneel, monitor ernaast als grootste deel" en de U3-controles.
- "U1: trainingsbalk blijft boven een open dialoog …" gebruikt nu het modale venster "Scenario beëindigen?", omdat
  voorschrijven geen overlay meer heeft.
- De nachtstand-controle meet de vlakkleur op een werkbalkknop in plaats van op de oude actieknop.
- De helper voor voorschrijven accepteert "Wijzigen" naast "Opdragen".

Uitslag `pnpm check`: zie onderaan.

## Wat nog niet klopt

- Onder 1200 px staat de alarmbalk nog op een eigen rij in de kop (als na U1).
- Op 1024 px is het voorschrijfpaneel 400 px breed; de monitor is dan 49 % van het werkvlak (bij 1366 px 55 %).
- `ic-werkbalk.css` moet na #31 samen met `basis.css` in `styles.css` en `icu.css` op (één opruim-PR).
- Wisselen van paneel sluit het vorige: een half ingevulde SBAR is weg als je tussendoor "Overzicht" opent.

## Eigen controle (`docs/lessen-uit-reviews.md`)

1–5, 9–13, 16, 18, 20–24, 27–29: niet van toepassing (geen fysica, register of model).
6. Mutatieproef: zie onderaan.
7–8. Niet van toepassing (geen referentiebestanden).
14. Getallen hierboven komen uit de uitvoer van deze sessie.
15. Heen en terug: paneel open → ander paneel → sluiten → terug naar weergave; paneel dicht → werkbalk → open. Getoetst.
17. Geen vrijstellingen: alle voorbeeldruns via de UI moeten dezelfde outcome-hash geven als de referentie.
19. De U3-controles pauzeren meteen na "Naar bed"; de stilstand wordt met `fastForward` bereikt.
25. De paneelvorm is end-to-end getoetst, niet alleen in code.
26. De controle "niet bedekt" valt om als de monitor wordt bedekt (op `main` bedekt de voorschrijfdialoog hem); de
    breedtedrempel (50 %) ligt tussen `main` (≈ 40 %) en nu (55 %).
30. Geen drempels op beelden of machinesnelheid.
