# Werkstand OK-spoor

Bijgewerkt: 2026-12-01 (overleg: 10.0 en 10.1 in `main`, de end-to-endcontrole van L6/L7 hersteld), daarvoor 2026-11-30 (overleg: speelmoment 10.1 en volgorde) en na het verwerken van de review van R10.0 (issue #13) en het samenvoegen met 10.1 en `main`.
Branch: geen. `ronde-10-0-herstel` (pull request #8) staat sinds 1 december in `main`; er staat geen werk van het spoor
meer op een branch. 11.1 begint op een nieuwe branch vanaf `main`.

## Waar we zijn

- Ronde 9 (naald en naaldvoerder, R2.9) is klaar en staat in `main`.
- Ronde 10 is opgeknipt in 10.0 (herstel na de review van R2.9), 10.1 (pincet op de desktop), 10.2 (opvangen en
  overgeven), 10.3 (tegendruk) en 10.4 (hand en richting). Alles staat in `docs/rondes/ronde-10.md`.
- **Pull request #8 bevat nu 10.0 én 10.1.** Pull request #9 (10.1) is op 29 november op GitHub samengevoegd in de
  branch van 10.0, terwijl de review van R10.0 werd verwerkt. Het herstel is daar zonder force-push bovenop gezet met een
  samenvoegcommit (`fb050b4`); de geschiedenis blijft zoals ze is (besluit van de gebruiker). `main` is binnengehaald
  met een samenvoegcommit, geen rebase.
- **De review van R10.0 is verwerkt.** B1 tot en met B7 zijn hersteld, elk met de proef van de reviewer als test
  (`apps/web/src/ok/ronde10-review.test.ts`, 40 tests; `scripts/dev/ok_r10_0_review.ts` drukt de getallen af). B8
  (prikken en scheuren hangen af van de beeldsnelheid) is bewust niet hersteld: bekende afwijking (`it.fails`) in de
  tests en in `docs/rondes/ronde-10.md` onder "Voor ronde 11 (vaste tijdstap): B8". Het OK-scherm heeft de knop "Export
  inlezen", met de melding over een ouder model en of het naspelen dezelfde uitkomst geeft. Model van de OK-fysica:
  `ok-10.0.2` (de beoordeelde bouw schreef `ok-10.0`). Het antwoord per bevinding staat in issue #13. Verslag:
  `docs/verslag-ronde-10.md`, "Na de review van R10.0".
- **Tegenlezingen.** De eerste (op het herstel alleen) vond vijf punten, één blokkerend (de eerste versie van B5 toetste
  niets). De tweede (op de combinatie met 10.1 en `main`) vond er zeven, één blokkerend (een opgetilde naald bleef
  hangen in "uittenten"). Alle twaalf verwerkt; de regel voor een punt die bovenkomt staat in het verslag onder B5 en in
  A215. Lokaal groen op de combinatie: 1126 tests, lint, typecheck, build, 267 van 267 end-to-endcontroles.
- **10.1 op de herstelde 10.0.** De referenties van L7 zijn opnieuw gemaakt op de code van 10.0 na de review (commit
  `e13e6b4`): dezelfde steken, gaten en gebeurtenissen; anders zijn de modelnaam, de exacte greepplek bij het
  overpakken en getallen in de laatste decimaal. De beeldsnelheid (L9) is opnieuw gemeten: 13,8 tegen 13,9 beelden per
  seconde (101 %). Het muiswiel boven het
  3D-beeld scrolt de pagina niet meer mee (dat liet twee end-to-endcontroles van L3 falen).
- 10.1 heeft nog **geen review** door Astra gehad. Samenvoegen van #8 brengt 10.1 dus ongereviewd in `main`, tenzij de
  reviewer het in de hertoets meeneemt.

## Speelmoment 10.1 (gebruiker, 30 november 2026)

- De bediening van het pincet is prima.
- **De huid reageert nog onvoldoende realistisch op de naald.** Dat is het weefselmodel (hoogteveld), niet het pincet.

Besluit van de gebruiker: het OK-spoor doet **eerst ronde 11 (weefsel dat echt vervormt)**, daarna pas 10.2
(opvangen en overgeven) en 10.3 (tegendruk). 10.4 blijft na 10.3.

## Volgende stap

1. Pull request #8 (10.0 en 10.1) staat sinds 1 december in `main`: de branch van #27 was erop gebouwd, en met het
   samenvoegen van #27 kwam #8 mee.
2. 11.1 bouwen op een branch vanaf `main`, volgens `docs/rondes/ronde-11.md` deel B (N1–N12) en de meting in
   `docs/sporen/ok-ronde-11-meting.md`. Neem in 11.1 mee: B8 (vaste tijdstap ook voor prikken en scheuren). De
   end-to-endcontrole van 10.1 L6/L7 die meer dan 300 beelden eiste, hoeft niet meer mee: ze toetst sinds 1 december
   de tijd die de beelden beslaan en hangt niet meer af van de snelheid van de runner (`docs/verslag-ronde-10.md`,
   onder "Tests" van 10.1).
3. Voeg bij het eerste werk na #8 `ok-ronde-11-meting.md` samen met dit bestand.
4. De criteria van 10.2 en 10.3 blijven voorlopig tot ronde 11 klaar is; leg ze dan opnieuw voor, op het nieuwe weefsel.

Niet zelf samenvoegen.

## Te beslissen door de gebruiker

1. **De review van 10.1.** Voorstel: de reviewer neemt 10.1 mee in de hertoets van #8 (één issue erbij, `Review
   R10.1`). Zonder keuze: #8 wacht op beide.
2. De releasenaam in de app (`apps/web/src/i18n.ts`, "Release R2.9 · ronde 9") delen de sporen; niet aangepast.
   `README.md` en `docs/test-report.md` noemen ook nog R2.9.
3. De vragen V200–V208 in `docs/open-questions.md`; uit deze review V207 (te weinig punt om te pakken na de uitsteek)
   en V208 (hoe ver een gat meegaat met de naald).

## Voor de planner

- 10.0 en 10.4 staan nog niet in `docs/tijdpad-R2.md`.
- Voor ronde 11: B8 uit Review R10.0 (de vaste tijdstap ook voor prikken en zijwaarts scheuren), met de proef en de
  getallen in `docs/rondes/ronde-10.md`. Dezelfde familie: een sprong van de hand in één beeld van 0,1 s kan anders
  aflopen dan in twaalf beelden (34 van 1710 paren in het raster van de tweede tegenlezing).
- Uit de review van R2.9, voor ronde 14: één tijdlijn per poging met afgebroken steken en snelkoppelingen; een
  naaldwissel die de vorige poging bewaart; apparaat en meting in de export.
- Voor het UI-spoor: het zijpaneel van het OK-scherm is bij 1366 × 768 hoger dan het venster (de pagina scrolt 321 px).

## Open escalaties

(geen)

## Nummers

Aannames A200–A399, vragen V200–V299. Laatst uitgedeeld: A221 en V208. (A207–A212 en V204–V206 zijn van 10.1,
A213–A221 en V207–V208 van de review van R10.0.) De lessen van het OK-spoor uit deze review zijn 21–29 in
`docs/lessen-uit-reviews.md`.
