# Werkstand OK-spoor

Bijgewerkt: 2026-12-06 (pull request van het herstel; `main` met #51, #52 en #54 binnengehaald), 2026-12-05 (review R11.1 verwerkt, twee tegenlezingen verwerkt, `main` met #49 binnengehaald), daarvoor 2026-12-03 (11.1 gebouwd, quasi-statisch).
Branch van deze stand: `ronde-11-1-herstel-r11-1` (vanaf `main` `0838203`): het herstel van review R11.1 (issue #57),
zeven bevindingen. Model van de OK-fysica: `ok-11.1.1`.

Branches van dit spoor:

| Branch | Wat | Pull request |
| --- | --- | --- |
| `ronde-11-1-herstel-r11-1` | Review R11.1 verwerkt (B1–B7) | naar `main`; volledige review (blokkerende B1: de reviewer kijkt opnieuw) |
| `ronde-11-2-randen` | Criteria 11.2 (alleen docs) | #51, samengevoegd in `main` (`73f7f05`) |
| `ronde-11-2a-snede-greep` | 11.2a: de snede en de greep van het pincet (model en tests klaar; scherm, paneel en end-to-end nog niet) | nog geen; basis `ronde-11-1-herstel-r11-1` (de criteria staan sinds #51 in `main`) |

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
- **11.1 staat in `main`** (pull request #46, `0838203`). **Review R11.1 (issue #57) is verwerkt** op
  `ronde-11-1-herstel-r11-1`: B1 (samenvallende contacten gaven NaN), B2 (risico's van MA per stap), B3 (T0: eerste
  aanraking en gat op de plek van de prik), B4 (paneel: belasting nu en piek van het beeld apart), B5 (de test bood de
  genoemde snelheid niet aan; tijdstip binnen een stap), B6 (N5 mist geen bestand meer), B7 (de N8-meting). Elk met
  een test die op `main` faalde; verslag onder "Review R11.1 verwerkt" in `docs/verslag-ronde-11.md`. Aannames
  A281–A285 en A289, vraag V250, lessen 36–39.
- **Twee tegenlezingen van het herstel**, beide met de subagent `tegenlezer` (de lezing op het tweede model brak af op
  de verbruiksgrens van dat model). De eerste vond T1–T8 (onder meer: een sprong bij tegengestelde contacten vlak naast
  elkaar, de risicolaag miste een passage binnen één stap, het model hoorde anders te heten: nu `ok-11.1.1`); de tweede
  zes punten (het tijdstip van een risicotreffer volgde de stap en niet de hand). Alles verwerkt met een test die
  eerst faalde, op twee na die met een proef zijn afgewezen of vastgelegd: de waarde van de pivotgrens, en het gat van
  een prik bij een geknikte weg binnen één stap (A283).
- **N8 is met de herziene meting niet gehaald** op de meetmachine van de sessie (koud B p95 19,3 ms, warm 8,3 ms;
  grens 8 ms). Zie "Te beslissen", punt 3.
- **11.2a** (de snede en de greep) is gebouwd tot en met het model en zijn 26 tests op `ronde-11-2a-snede-greep`
  (`1db4251`); het scherm, het paneel, de end-to-endcontroles, de tijdmeting, de twee tegenlezingen en het verslag
  volgen nadat dit herstel in de stapel is gehaald (de referentie van P7 wordt dan opnieuw gemaakt).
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

1. De pull request van het herstel (`ronde-11-1-herstel-r11-1`) naar `main` staat open (nummer: `pnpm stand`); het
   antwoord per B-nummer staat in issue #57. De reviewer kijkt opnieuw naar B1 (blokkerend).
2. Het herstel staat in `ronde-11-2a-snede-greep` (P7 bitgelijk gebleven, de export van P12 opnieuw gemaakt). De
   criteria (#51) staan sinds 5 december in `main`; 11.2a stapelt daarom direct op het herstel.
3. 11.2a afmaken (meting, twee tegenlezingen, verslag, pull request op `ronde-11-1-herstel-r11-1`), daarna 11.2b
   gestapeld op 11.2a.
4. **Speelmoment 11.1** van de gebruiker: T1 en T0 spelen op de laptop; voelt de huid nu echt, en haalt de laptop
   minstens 30 beelden per seconde in T1 (N8)?
5. `main` met #49 is binnengehaald in het herstel en in 11.2a (merge, geen rebase).

Niet zelf samenvoegen.

## Te beslissen door de gebruiker

1. **De tekengrens (V244, A271).** Mag het kussen bij een grote vervorming kleiner getekend worden dan de belasting
   (gat tot ongeveer 0,9 mm minder diep), zolang paneel en debrief de volle kracht tellen? Voorstel: ja, voor 11.1.
   Kies je niets: zo blijft het, en N4 geldt voor de getekende (geschaalde) toestand.
2. **De review van 10.1.** 10.1 is zonder review door Astra in `main` gekomen. Voorstel: meenemen in de review van
   11.1. Kies je niets: zo gebeurt het.
3. **Rekentijd (N8), na de herziene meting van review R11.1 (B7).** Op de meetmachine zonder GPU: een beeld van twee
   stappen met de uitlezing van de maas kost koud p95 19,3 ms en warm 8,3 ms (grens 8 ms; een eerdere meting gaf 24,4
   en 9,8 ms); de reviewer mat op zijn
   machine 9,6 ms in de eerste ronde en 3,7–3,8 ms daarna. Voorstel: een klein subdoel "11.1 rekentijd" dat (a) de
   kernen van het werkgebied vooraf rekent tijdens de ruisvloer en (b) de uitlezing optelt uit bewaarde kernen in
   plaats van per beeld terug te substitueren; (b) verandert de getekende maas op afrondingsniveau en vraagt daarom
   nieuwe referenties. Kies je niets: het blijft zoals het is tot je speelmoment op de laptop, en N8 blijft open.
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

- De tweede tegenlezing op het tweede model (besluit van 3 december, punt 3) brak af op de verbruiksgrens van dat
  model ("resets Dec 8"). Zoals het besluit zegt, is de tegenlezer daarna twee keer gedraaid; dat staat in elke pull
  request. Tot de grens voorbij is, geldt dat ook voor 11.2a en 11.2b.
- `fysica-ontwerper` is voor 11.1 één keer ingezet (de omgeklapte tekening bij N6).

## Nummers

Aannames A200–A399, vragen V200–V299. Uitgedeeld: A200–A221 en V200–V208 (rondes 9 en 10), A260–A265 en V240–V243
(de meting voor ronde 11), A266–A274 en V244–V246 (11.1), A275–A280 en V247–V249 (11.2a, op zijn eigen branch),
A286–A288 (11.2a, na het herstel), A281–A285, A289 en V250 (review R11.1). Volgende vrije nummers: **A290 en V251**;
A222–A259 en V209–V239 blijven ongebruikt, zodat de volgorde niet terugspringt. De lessen van het OK-spoor: 21–29
(review R10.0) en 36–39 (review R11.1) in `docs/lessen-uit-reviews.md`; 34 en 35 zijn van het IC-spoor (pull
requests #49 en #53).
