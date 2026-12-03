# Werkstand OK-spoor

Bijgewerkt: 2026-12-01 (voorbereiding 11.1, alleen docs), daarvoor 2026-12-01 (overleg: 10.0 en 10.1 in `main`, de
end-to-endcontrole van L6/L7 hersteld) en 2026-11-30 (de meting voor ronde 11, toen nog in een aparte werkstand
`ok-ronde-11-meting.md`; die is nu in dit bestand opgenomen).
Branch: `claude/hopeful-hypatia-tb6zro` (vanaf `main` `8f5412d`), alleen docs: de werkstand, de lijst van N5 en B8 in
de criteria van 11.1. Er is geen productcode veranderd.

## Waar we zijn

- **Ronde 9** (naald en naaldvoerder, R2.9) staat in `main`.
- **Ronde 10.0 en 10.1 staan in `main`** (pull request #8, meegekomen met #27). De review van R10.0 is verwerkt (issue
  #13): B1 tot en met B7 hersteld, elk met de proef van de reviewer als test (`apps/web/src/ok/ronde10-review.test.ts`;
  `scripts/dev/ok_r10_0_review.ts` drukt de getallen af). B8 (prikken en scheuren hangen af van de beeldsnelheid) is
  bewust niet hersteld: twee `it.fails` in de tests, en het hoort bij 11.1. Model van de OK-fysica: `ok-10.0.2`.
  Verslag: `docs/verslag-ronde-10.md`. 10.1 heeft nog geen review door Astra gehad.
- **Ronde 10.2 tot en met 10.4** wachten: de gebruiker besloot op 30 november eerst ronde 11 te doen (zie
  "Speelmoment 10.1"). De criteria van 10.2 en 10.3 worden na ronde 11 opnieuw voorgelegd, op het nieuwe weefsel.
- **De meting voor ronde 11 is af** (deel A van `docs/rondes/ronde-11.md`, ruwe uitvoer in
  `docs/rondes/ronde-11-meting/`, scripts in `scripts/dev/r11_kussen/`). XPBD met kleine stappen haalt B8 niet; een
  quasi-statisch kussen wel, op elke maas met cellen tot 2 mm.
- **De criteria van 11.1** staan in deel B (N1 tot en met N13). Nieuw in deze ronde van voorbereiding:
  - **De lijst van N5**, opgesteld op `main` `8f5412d` (10.0 en 10.1 erin): welke verwachte getallen in de bestaande
    tests mogen veranderen, en welke niet.
  - **N13, B8 als eigen criterium**: de vaste stap ook voor prikken en zijwaarts scheuren, de twee `it.fails` worden
    gewone tests, en het raster van sprongen uit de tweede tegenlezing van R10.0 geeft bij één beeld van 0,1 s
    dezelfde afloop als in twaalf beelden.
- **De modelkeuze ligt weer open.** Op 30 november koos de gebruiker het quasi-statische kussen (beslispunt 1). Op
  1 december: de fysicachat beslist eerst of 11.1 quasi-statisch blijft of XPBD wordt. De lijst van N5 en N13 zijn zo
  geschreven dat ze voor beide gelden; waar het model uitmaakt, staat het erbij.

## Speelmoment 10.1 (gebruiker, 30 november 2026)

- De bediening van het pincet is prima.
- **De huid reageert nog onvoldoende realistisch op de naald.** Dat is het weefselmodel (hoogteveld), niet het pincet.

Besluit van de gebruiker: het OK-spoor doet **eerst ronde 11 (weefsel dat echt vervormt)**, daarna pas 10.2
(opvangen en overgeven) en 10.3 (tegendruk). 10.4 blijft na 10.3.

## Besloten door de gebruiker

- **30 november 2026**, de vier beslispunten van ronde 11 zoals voorgesteld: quasi-statisch in plaats van XPBD;
  scheurregel sprong (V241 blijft open); 1 mm bij de naald met 1,33 mm als terugval; 11.1 begint als pull request #8
  is samengevoegd.
- **1 december 2026**: 11.1 wordt nog niet gebouwd. De fysicachat beslist eerst of 11.1 quasi-statisch blijft of XPBD
  wordt. Tot dan alleen docs.
- **3 december 2026**: **quasi-statisch blijft**, zoals op 30 november. XPBD valt af op de meting in
  `docs/rondes/ronde-11.md` (A2: instabiel met de echte massa, haalt B8 niet). 11.1 wordt gebouwd vanaf `main`, volgens
  stap 2 hieronder; de lijst van N5 geldt zoals ze er staat.

## Volgende stap

1. ~~Wachten op de fysicachat~~: besloten op 3 december, quasi-statisch.
2. **Nu:** valt de keuze op **quasi-statisch**: 11.1 bouwen met `ronde-bouw`, op een branch vanaf `main` met deze docs erin,
   volgens deel B. De lijst van N5 geldt zoals ze er staat.
3. Valt de keuze op **XPBD**: eerst `ronde-criteria 11.1` opnieuw. N2, N4, N6 en de toleranties van de lijst van N5
   rusten op een kussen zonder traagheid; met XPBD hangt de kracht van de stap af (deel A2) en moeten die criteria en
   de lijst opnieuw worden vastgelegd vóór het bouwen. N1, N3 en N13 blijven.
4. Komt de meting van de laptop van de gebruiker binnen (de regels uit `pagina.html`): in `docs/rondes/ronde-11.md`
   onder A4 zetten, en het voorbehoud bij N8 aanpassen.

Niet zelf samenvoegen.

## Te beslissen door de gebruiker

1. **De modelkeuze van 11.1** (via de fysicachat). Kies je niets: het besluit van 30 november (quasi-statisch) blijft.
2. **De review van 10.1.** 10.1 is zonder review door Astra in `main` gekomen. Voorstel: een issue `Review R10.1`,
   te combineren met de review van 11.1. Kies je niets: 10.1 gaat mee in de review van 11.1.
3. De releasenaam in de app (`apps/web/src/i18n.ts`, "Release R2.9 · ronde 9") delen de sporen; niet aangepast.
   `README.md` en `docs/test-report.md` noemen ook nog R2.9.
4. De vragen V200–V208 en V240–V243 in `docs/open-questions.md`; voor 11.1 vooral V240 (stijfheid onder de punt),
   V241 (één scheur of meerdere) en V242 (naveren).

## Nog bij te werken

- Het doel van ronde 11 in `docs/rondeplan.md` noemt XPBD. Dat wordt aangepast als de fysicachat heeft gekozen, bij de
  pull request van 11.1. De regel in het overzicht is in deze branch bijgewerkt.

## Voor de planner

- 10.0 en 10.4 staan nog niet in `docs/tijdpad-R2.md`.
- **Het kussen van de meting is kleiner dan het getekende kussen.** De meting rekende op 40 × 30 mm met een fijne zone
  van 20 × 10 mm. Het OK-scherm tekent 60 × 40 mm (`view.ts`), de doelen van T0 liggen binnen 36 × 22 mm, en de proef
  van T0 in `sim.test.ts` prikt op x = 20, z = 16,2 mm, buiten het kussen van de meting. N7 vraagt een fijne zone om
  het werkgebied plus drie keer de vlekbreedte; voor T0 is dat ongeveer 45 × 31 mm, ruim zes keer de zone van de
  meting. De rekentijd van N8 is daarop niet gemeten. Zie de lijst van N5, punt "Wat niet in de lijst staat".
- Uit de review van R2.9, voor ronde 14: één tijdlijn per poging met afgebroken steken en snelkoppelingen; een
  naaldwissel die de vorige poging bewaart; apparaat en meting in de export.
- Voor het UI-spoor: het zijpaneel van het OK-scherm is bij 1366 × 768 hoger dan het venster (de pagina scrolt 321 px).
- ESLint doorzoekt ook `.werk/`: losse proefscripts daar maken `pnpm lint` rood. Zet proefscripts in de scratchmap van
  de sessie, of neem `.werk/**` op in de ignores van `eslint.config.js` (buiten dit spoor).
- De subagent `fysica-ontwerper` brak bij de meting de eerste keer af op de verbruiksgrens van het account en liet
  niets achter; een subagent die lang rekent, kan beter tussentijds naar `.werk/` schrijven.

## Open escalaties

(geen)

## Nummers

Aannames A200–A399, vragen V200–V299. Uitgedeeld: A200–A221 en V200–V208 (rondes 9 en 10), A260–A265 en V240–V243
(de meting voor ronde 11). Volgende vrije nummers: **A266 en V244**; A222–A259 en V209–V239 blijven ongebruikt, zodat
de volgorde niet terugspringt. De lessen van het OK-spoor uit de review van R10.0 zijn 21–29 in
`docs/lessen-uit-reviews.md`.
