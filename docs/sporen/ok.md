# Werkstand OK-spoor

Bijgewerkt: 2026-12-03 (criteria 11.2), daarvoor 2026-12-03 (11.1 gebouwd, quasi-statisch; #46 in `main`).
Branch: `ronde-11-2-randen` (vanaf `main` `0838203`): alleen criteria van 11.2 in `docs/rondes/ronde-11.md`, deel C,
en het prototype van de fysica-ontwerper in `scripts/dev/r11_2/`. Geen productcode.

## Nu: criteria 11.2 (randen die meebewegen en everteren)

- Deel C van `docs/rondes/ronde-11.md`: samenvatting, criteria P1–P17 (P1–P12 voor 11.2a, P13–P17 voor 11.2b), vijf
  beslispunten. `fysica-ontwerper` één keer ingezet voor 11.2 (één inzet over).
- **Wacht op de gebruiker:** beslispunten 1–5 van 11.2 (weefsel bij de wond, twee pull requests, wat te ver gaan
  kost, tegendruk 10.3, verstijving). Het bericht van 3 december had de keuzes nog niet ingevuld (er stond een lege
  plek); de punten zijn dus nog open.
- **Besloten door de gebruiker (3 december):** de criteria gaan als eigen pull request (#51, alleen docs, review: de CI).
  **11.2 wordt pas gebouwd na de review R11.1 van Astra**; verwerk die eerst met `review-verwerken R11.1`, daarna
  `ronde-bouw 11.2a` vanaf `main`.

## Waar we zijn

- **Ronde 9, 10.0 en 10.1 staan in `main`.** De review van R10.0 is verwerkt (issue #13), behalve B8: die is met 11.1
  hersteld (de twee `it.fails` zijn gewone tests).
- **11.1 is gebouwd** volgens deel B van `docs/rondes/ronde-11.md` (N1–N13), quasi-statisch:
  - het kussen is een lineair elastische maas (`apps/web/src/ok/kussen.ts`), per stap een evenwicht;
  - vaste stap van 1/120 s overal, ook in MA, met de pose van de hand ertussen geïnterpoleerd; hooguit 12 stappen per
    beeld;
  - prik, uitsteek en scheur vallen op het moment van de grens binnen de stap (B8: bij 10, 60 en 1000 Hz dezelfde
    puntpiek 0,3003 N en drie scheuren op dezelfde plek);
  - het scherm tekent het oppervlak uit de maas; een te grote vervorming wordt kleiner getekend (`or.kussen_min_volume`),
    de krachten blijven die van de volle belasting;
  - paneel en debrief zeggen dat het weefsel quasi-statisch en lineair is gerekend.
  Verslag: `docs/verslag-ronde-11.md`. Aannames A266–A274, vragen V244–V246. De tegenlezing vond acht punten
  (T1–T8); alle verwerkt met een test die eerst faalt of bij een mutatie rood wordt.
- **Ronde 10.2 tot en met 10.4** wachten tot 11.1 in `main` staat; de criteria van 10.2 en 10.3 worden dan opnieuw
  voorgelegd, op het nieuwe weefsel.

## Speelmoment 10.1 (gebruiker, 30 november 2026)

- De bediening van het pincet is prima.
- **De huid reageert nog onvoldoende realistisch op de naald.** Dat is het weefselmodel (hoogteveld), niet het pincet.
  11.1 vervangt dat; het speelmoment van 11.1 toetst of het nu beter voelt.

## Besloten door de gebruiker

- **30 november 2026**, de vier beslispunten van ronde 11 zoals voorgesteld: quasi-statisch in plaats van XPBD;
  scheurregel sprong (V241 blijft open); 1 mm bij de naald met 1,33 mm als terugval; 11.1 begint als pull request #8
  is samengevoegd.
- **1 december 2026**: 11.1 wordt nog niet gebouwd. De fysicachat beslist eerst of 11.1 quasi-statisch blijft of XPBD
  wordt.
- **3 december 2026**: **quasi-statisch blijft**, zoals op 30 november. XPBD valt af op de meting in
  `docs/rondes/ronde-11.md` (A2: instabiel met de echte massa, haalt B8 niet). 11.1 is gebouwd vanaf `main`; de lijst
  van N5 gold zoals ze er stond, met vier aanvullingen die bij het bouwen zijn gevonden (L9 uitgebreid, L12–L14; met
  reden in het rondebestand).

## Volgende stap

1. **Review van 11.1 door Astra** (modelgedrag verandert: volledige blinde review). Daarna de review verwerken met
   `review-verwerken`.
2. **Speelmoment 11.1** van de gebruiker: T1 en T0 spelen op de laptop; voelt de huid nu echt, en haalt de laptop
   minstens 30 beelden per seconde in T1 (N8)?
3. Na samenvoegen: `ronde-criteria 10.2` opnieuw, op het nieuwe weefsel.
4. Stapelen mag hooguit één subdoel: alleen criteria of metingen zolang 11.1 open staat en er nog een tweede pull
   request van dit spoor komt.

Niet zelf samenvoegen.

## Te beslissen door de gebruiker

1. **De tekengrens (V244, A271).** Mag het kussen bij een grote vervorming kleiner getekend worden dan de belasting
   (gat tot ongeveer 0,9 mm minder diep), zolang paneel en debrief de volle kracht tellen? Voorstel: ja, voor 11.1.
   Kies je niets: zo blijft het, en N4 geldt voor de getekende (geschaalde) toestand.
2. **De review van 10.1.** 10.1 is zonder review door Astra in `main` gekomen. Voorstel: meenemen in de review van
   11.1. Kies je niets: zo gebeurt het.
3. **Rekentijd (N8).** Op deze machine zonder GPU p95 ongeveer 8,2 ms per beeld van 60 Hz, op de grens van 8 ms.
   Voorstel: beslissen na de meting op je laptop bij het speelmoment. Kies je niets: zo blijft het.
4. De releasenaam in de app (`apps/web/src/i18n.ts`, "Release R2.9 · ronde 9") delen de sporen; niet aangepast.
5. De vragen V240–V246 in `docs/open-questions.md`; voor 11.1 vooral V241 (één scheur of meerdere), V242 (naveren),
   V244 (tekengrens) en V245 (2,2 % aan de rand).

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

(geen) `fysica-ontwerper` is voor 11.1 één keer ingezet (de omgeklapte tekening bij N6); één inzet blijft over.

## Nummers

Aannames A200–A399, vragen V200–V299. Uitgedeeld: A200–A221 en V200–V208 (rondes 9 en 10), A260–A265 en V240–V243
(de meting voor ronde 11), A266–A274 en V244–V246 (11.1). Volgende vrije nummers: **A275 en V247**; A222–A259 en V209–V239 blijven ongebruikt, zodat
de volgorde niet terugspringt. De lessen van het OK-spoor uit de review van R10.0 zijn 21–29 in
`docs/lessen-uit-reviews.md`.
