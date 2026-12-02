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

Uitslag `pnpm check`: zie "Na de tegenlezing".

## Wat nog niet klopt

- Onder 1200 px staat de alarmbalk nog op een eigen rij in de kop (als na U1).
- Op 1024 px is het voorschrijfpaneel 400 px breed; de monitor is dan 49 % van het werkvlak (bij 1366 px 55 %).
- `ic-werkbalk.css` moet na #31 samen met `basis.css` in `styles.css` en `icu.css` op (één opruim-PR).
- Wisselen van paneel sluit het vorige: een half ingevulde SBAR is weg als je tussendoor "Overzicht" opent (A605).
- Toegankelijkheid (T7b, c): terwijl een handeling open is, is in de tablist "Kijken" geen tab geselecteerd; na
  Voorschrijven → Pacing → Escape gaat de focus naar een eerder geopende knop in plaats van naar de werkbalk.
- Al op `main` zo: na het einde met een paneel open komt bij "Zelfde patiënt opnieuw" het paneel terug onder de
  overdracht; het MDO dat vanzelf opent, wist een half ingevuld paneel.
- Oude scripts die nog naar de oude indeling wijzen: `docs/ui/huidig/maak.mjs` (de inventaris van U0, "Monitor
  vergroten") en `scripts/dev/shot3.mjs` (IC-spoor, `.icu-side`). Dode CSS in `icu.css` en `basis.css` (`.actionbar`,
  `.abtn`, `.icu-side`, `.monitor-bar`, `.at-bed`, `.monitor-large`): in de opruim-PR.

## Eigen controle (`docs/lessen-uit-reviews.md`)

1–5, 9–13, 16, 18, 20–24, 27–29: niet van toepassing (geen fysica, register of model).
6. Mutatieproef: `PanelSlot` op `false` (handelingen weer modaal) → het U3-blok faalt (137/138 bij `V1-goed`). De
   tegenlezer deed er twee: sorteren weg → rood; `.rx-orders` zonder hoogtegrens → bleef groen (T5, nu verholpen).
7–8. Niet van toepassing (geen referentiebestanden).
14. Getallen hierboven komen uit de uitvoer van deze sessie.
15. Heen en terug: paneel open → ander paneel → sluiten → terug naar weergave; paneel dicht → werkbalk → open. Getoetst.
17. Geen vrijstellingen: alle voorbeeldruns via de UI moeten dezelfde outcome-hash geven als de referentie.
19. De U3-controles pauzeren meteen na "Naar bed"; de stilstand wordt met `fastForward` bereikt.
25. De paneelvorm is end-to-end getoetst, niet alleen in code.
26. De controle "niet bedekt" valt om als de monitor wordt bedekt (op `main` bedekt de voorschrijfdialoog hem); de
    breedtedrempel (50 %) ligt tussen `main` (≈ 40 %) en nu (55 %).
30. Geen drempels op beelden of machinesnelheid.

## Tegenlezing

Blind tegengelezen door de subagent `tegenlezer` (eigen werkmap, basis `origin/main` 4d370a7).

| | Bevinding | Verwerkt |
| --- | --- | --- |
| T1 | Escape op een herkomst-pop-up boven de monitor sloot ook het paneel eronder (getypte SBAR weg). | Een paneel laat Escape aan een open pop-up. Controle "U3 (T1)". |
| T2 | Bellen zette de klok stil zonder dat het scherm het zei; het reanimatiesein deed dan niets en werd drie keer gelogd; de uitleg zei "bovenin". | Balk "De klok staat stil zolang je belt" boven de monitor (golven staan ook stil); het reanimatiesein sluit het belpaneel en kan maar één keer worden gegeven; "bovenin" wordt "onderaan de werkbalk" (alleen de plek van de knop, zie hieronder). Controle "U3 (T2)". |
| T3 | Een reeks meldingen drukte het voorschrijfpaneel op 1024 × 700 dicht (lijst 32 px). | Hooguit de twee nieuwste meldingen onder het paneel, compacter; opdrachtenvoet `clamp(90px, 20vh, 200px)`. Controle "U3 (T3)" (eerst rood: 112 px). |
| T4 | De controle voor smallere schermen gebruikte 40 %, niet het criterium; bij een stilstand op 1024 × 700 werden SpO2 en etCO2 afgekapt. | Criterium U3-9 aangevuld (≥ 50 % bij 1280, ≥ 45 % bij 1024, waar het brede paneel 400 px is); compacte reanimatiebalk en de regel onder een waarde ernaast op lage schermen. Controle "U3 (T4)" (eerst rood: twee tegels afgekapt). |
| T5 | "Opdrachten blijven in beeld bij een lange lijst" werd bij nul opdrachten gemeten. | De controle geeft eerst acht opdrachten en eist een lijst van ≥ 150 px. |
| T6 | De blinde controle las alleen het logboek; "Aan bed" stond niet meer in de DOM. | De blinde controle leest nu alle vijf weergaven, per casus. |
| T7 | `aria-pressed` zonder toggle; geen geselecteerde tab tijdens een handeling; focus na sluiten. | (a) Nog een klik op de open handeling sluit haar. (b, c) Niet verwerkt, zie "Wat nog niet klopt". |
| T8 | Scripts die naar de oude indeling wijzen; dode CSS. | `e2e/framecheck.mjs` wijst naar "Werkbalk". De rest staat onder "Wat nog niet klopt". |

**Tekstwijziging.** In het paneel Collega bellen stond "gebruik het reanimatiesein bovenin"; de knop staat nu onderaan
de werkbalk. Alleen dat woord is aangepast, omdat de oude tekst naar een plek wijst die niet meer bestaat. Geen melding
of debrieftekst veranderd.

## Na de tegenlezing

`pnpm check` op de branch, gerebased op `main` 4d370a7 (met #31): test 43 bestanden en 1554 tests groen, lint,
typecheck en build groen, e2e 299 van 299 geslaagd.
