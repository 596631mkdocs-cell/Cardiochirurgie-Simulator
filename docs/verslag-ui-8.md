# Verslag UI-ronde U8: het lab en de OK op de telefoon liggend

Criteria: `docs/rondes/ronde-U8.md`. Dit verslag gaat over U8a (het lab); U8b, U8c en U8d volgen.

## Wat er veranderde (U8a)

- **Indeling.** Op een scherm van hooguit 500 px hoog staan de schuiven links in een lijst die scrolt, en rechts één
  weergave: Guyton, Waarden of Verloop. Op `main` was de lijst daar 0 px hoog en geen schuif te bereiken; nu staan er op
  alle vier de telefoonmaten twee hele schuiven naast de weergave en zijn alle 4, 6 en 12 (L1, L2, L3) te bereiken.
- **Werkbalk.** Eén regel van 46 px (was 96 tot 138). Vergelijken, snelheid, Herstel en de tijd staan achter "Meer".
- **Guyton-diagram.** Vult de hoogte: 211 px op 667×375, 196 op 740×360, 226 op 844×390 en 266 op 932×430. De legenda
  breekt af in plaats van buiten beeld te lopen; de titel staat op de weergaveknop en in de toegankelijke naam.
- **Schuiven.** Een verticale veeg die op een schuif begint, scrolt en verzet niets (was: SVR van 1 naar 0,80). Zie A616.
- **Uitleg.** Staat onder de laatst gebruikte schuif. Bij aanraken verspringt ze pas als de vinger loslaat, en de schuif
  blijft dan op zijn plek.
- **L0.** Het schuivenpaneel scrolt; CO en MAP blijven ernaast in beeld.
- **Demopad.** In het lab is de demobalk op een telefoon één regel van 46 px, met de opdracht en de tijd achter
  "Opdracht". Andere schermen houden hun demobalk.
- Code: `screens/Lab.tsx`, nieuw `screens/labPhone.tsx`, en kleine uitbreidingen van `GuytonPlot` (`fill`), `Segmented`
  (`short`) en `DemoBar` (knop die alleen in het lab op een laag scherm zichtbaar is). Alle nieuwe stijlen staan onder
  `.lab-low`.
- Schermafdrukken: `docs/ui/u8/` (maken met `node docs/ui/u8/maak.mjs`).

## Wat nog niet klopt

- Niet op een echt toestel gezien: alles is gemeten in een nagebootste telefoon in Chromium. Safari op een iPhone gaat
  anders om met schuiven; daar is het speelmoment voor.
- De inkeping van een iPhone kan over de rand vallen (U8c).
- Het lab op een tablet (1024×768) is niet veranderd (U8d); ook de bescherming tegen verzetten bij het scrollen geldt daar
  nog niet.
- De tekst in de grafieken blijft 11 px (U9).

## Controle

- Referentie vooraf: desktop, tablet en de demobalk op het reviewscherm, gemeten vóór de wijziging.
- **Rode CI op U8a.11, hersteld.** De demobalk leek op de CI tot 9 px verschoven. De oorzaak zat in de referentie, niet in de
  demobalk: de plaatsen daar volgen de breedte van de tekst, en die verschilt per machine (font hinting). De code van vóór
  U8a geeft met `--font-render-hinting=full` precies de getallen van de CI (stap 296 px, knoppen 154 en 87 px). De
  referentie van de demobalk is nu de oude balk zelf, bevroren met haar stijlen en in dezelfde pagina en browser gemeten;
  de marge blijft 1 px, en de tijd wordt nu ook vergeleken. Oud en nieuw zijn gelijk bij drie soorten hinting; vier
  mutaties van de demobalk en één van de werkbalk (steeds 2 px of een zichtbaar onderdeel) worden bij twee soorten hinting
  rood. De referentie van het lab zelf is niet veranderd.
- Op de basis faalden U8a.1 t/m U8a.10; U8a.11 (desktop blijft gelijk) slaagde, zoals bedoeld.
- Mutatieproeven, vijf, elk rood op de bedoelde controle: de schuif neemt de eerste aanraking aan (U8a.6), de
  desktopwerkbalk 3 px ruimer (U8a.11), de legenda breekt niet af (U8a.4), een andere beginstand (U8a.3), L0 scrolt niet
  (U8a.8).
- `pnpm check`: alles groen. Test 1593 van 1593, zware tests 879 van 879, lint, typecheck en build, en end-to-end 452 van 452
  (waaronder U8a.1 t/m U8a.11).

## Tegenlezing

Niet gedaan: R0, dan vraagt de werkwijze er geen.

## Lessen nagelopen (`docs/lessen-uit-reviews.md`)

- **1, 28, 45 (één getal, één bron):** gedaan. Diagram, waarden en verloop lezen dezelfde snapshot als op de desktop.
- **6, 8 (een test kan rood worden):** gedaan, zie de mutatieproeven; ook de referentievergelijking is met een gewijzigde
  waarde geprobeerd.
- **14 (getallen uit de uitvoer):** gedaan; de getallen hierboven komen uit deze sessie.
- **16 (beide kanten van een grens):** gedaan. U8a.11 toetst 500 px (telefoonindeling) en 501 px (niet).
- **19, 30 (niet tegen de klok):** gedaan. De simulatie staat stil vóór een vergelijking; op het diagram wacht de test tot
  het verandert.
- **25 (de gebruiker ziet het):** gedaan. De controles meten wat door elk scrollvak heen zichtbaar en te raken is.
- **36 (waarde overnemen, R17.1):** gedaan. De waarde van een tik komt van de handeling zelf.
- **41 (meet wat getekend is):** gedaan, op de rechthoeken in de pagina. De afstand tussen de assen komt uit een
  onzichtbaar vlak met dezelfde maten als de assen.
- **58 (geen knop verstopt):** gedaan. Alles wat van de werkbalk verdween, staat achter "Meer"; U8a.5 telt het na.
- **De overige lessen:** niet van toepassing. Ze gaan over engine, fysica, scoring, register, replay, export of dienst, en
  daar raakt U8a niets aan.
