# Werkstand OK-spoor

Bijgewerkt: 2026-12-07 (11.2a af: twee tegenlezingen verwerkt, pull request op het herstel), 2026-12-06 (pull request van het herstel #62; `main` met #51, #52 en #54 binnengehaald), 2026-12-05 (review R11.1 verwerkt, twee tegenlezingen verwerkt, `main` met #49 binnengehaald), daarvoor 2026-12-03 (11.1 gebouwd, quasi-statisch).
Branch van deze stand: `ronde-11-2a-snede-greep` (gestapeld op `ronde-11-1-herstel-r11-1`, #62): subdoel 11.2a, de
snede en de greep van het pincet. Model van de OK-fysica: `ok-11.2`.

Branches van dit spoor:

| Branch | Wat | Pull request |
| --- | --- | --- |
| `ronde-11-1-herstel-r11-1` | Review R11.1 verwerkt (B1–B7) | #62 naar `main`; volledige review (blokkerende B1: de reviewer kijkt opnieuw) |
| `ronde-11-2-randen` | Criteria 11.2 (alleen docs) | #51, samengevoegd in `main` (`73f7f05`) |
| `ronde-11-2a-snede-greep` | 11.2a: de snede en de greep van het pincet (P1–P12), twee tegenlezingen verwerkt | naar `ronde-11-1-herstel-r11-1` (nummer: `pnpm stand`); volledige review |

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
- **11.2a is af** (`docs/verslag-ronde-11-2a.md`): de wond is een snede, het pincet pakt een rand en evertert hem tot
  90°; te ver laat de rand glippen (houdkracht, volume, rek, draai, tafel). Zonder greep bitgelijk aan 11.1 met het
  herstel (P7). Rekentijd P12: 1,72 ms per stap gemiddeld (grens 4 ms). Twee tegenlezingen (de tweede op het tweede
  model, na de verbruiksgrens hervat): 15 punten, verwerkt met tests die eerst faalden of onder de gemiste mutatie rood
  worden; vier niet gebouwd maar gelabeld (geen tafel onder de losse strook, wanden in elkaar bij kantelen, afhankelijk
  van het rooster, beweging tussen laatste stap en openen). Aannames A275–A280, A286–A288, A290–A295; vragen
  V247–V249, V251, V252.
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
3. 11.2b (P13–P17: de naald op de vastgehouden rand) gestapeld op 11.2a, op `ronde-11-2b-naald-rand`.
4. **Speelmoment 11.1** van de gebruiker: T1 en T0 spelen op de laptop; voelt de huid nu echt, en haalt de laptop
   minstens 30 beelden per seconde in T1 (N8)?
5. **Speelmoment 11.2a**: een rand pakken en everteren; voelt de bediening goed (V251), en is de rekgrens (2) niet te
   streng (V252)?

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
6. **IC-tests rood door de registerwaarden van 11.2a.** `r6bA4.test.ts` (S2, S3) en `prioriteit.test.ts` tellen alle
   waarden met een bereik; 11.2a voegt er 14 toe (824 → 838). Bij 11.1 maakte het IC-spoor zijn bestanden opnieuw
   (#49). Voorstel: het IC-spoor sluit `or.*` uit zijn screening uit (die gaat over de fysiologie), of maakt de
   bestanden opnieuw zodra 11.2a in `main` komt. Kies je niets: de CI van 11.2a blijft op die drie tests rood.
7. **De waarden van de wond in de export** (A288). Verandert een registerwaarde van de wond zonder nieuwe modelnaam,
   dan speelt een oude export anders af zonder melding. Voorstel: de waarden in de export opnemen bij de volgende
   formaatwijziging (ronde 12, de draad). Kies je niets: zo blijft het.
8. **De rekgrens van de greep** (A292, `or.greep_max_volume` 2). Daardoor glipt recht tillen bij ongeveer 4 mm.
   Voorstel: zo laten tot het speelmoment. Kies je niets: zo blijft het.
9. **Wat 11.2a niet bouwt** (A290, A293–A295): een tafel onder de losse strook, contact van de wanden op hun werkelijke
   afstand, een fijner rooster. Voorstel: de tafel en het contact als eigen subdoel na 11.2b (criteria eerst), het
   rooster pas na de rekentijd (N8). Kies je niets: alleen gelabeld.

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

- Bij het herstel brak de tweede tegenlezing op het tweede model af op de verbruiksgrens; toen is de tegenlezer twee
  keer gedraaid. Bij 11.2a liep de tweede lezing wel op het tweede model (twee keer afgebroken op de vijfuursgrens en
  hervat).
- `fysica-ontwerper` is voor 11.1 één keer ingezet (de omgeklapte tekening bij N6).

## Nummers

Aannames A200–A399, vragen V200–V299. Uitgedeeld: A200–A221 en V200–V208 (rondes 9 en 10), A260–A265 en V240–V243
(de meting voor ronde 11), A266–A274 en V244–V246 (11.1), A275–A280 en V247–V249 (11.2a, op zijn eigen branch),
A286–A288 en A290–A295, V251–V252 (11.2a, na het herstel en de tegenlezingen), A281–A285, A289 en V250 (review
R11.1). Volgende vrije nummers: **A296 en V253**;
A222–A259 en V209–V239 blijven ongebruikt, zodat de volgorde niet terugspringt. De lessen van het OK-spoor: 21–29
(review R10.0) en 36–39 (review R11.1) in `docs/lessen-uit-reviews.md`; 34 en 35 zijn van het IC-spoor (pull
requests #49 en #53).
