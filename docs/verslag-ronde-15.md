# Verslag ronde 15.1 — één klok met een taakwachtrij (IC-spoor)

Branch `ronde-15-1-dienstklok`, vanaf `claude/hopeful-mayer-sw7afz` (`562a402`, PR #50, 17.1), met de criteria-branch
`claude/fervent-franklin-3ib92g` (PR #52) erin. Criteria: `docs/rondes/ronde-15.md`, subdoel 15.1 (D1–D16). Besluiten van
3 december: 1a, 2 en 3 het voorstel, 4: 15.1 vóór ronde 14. Trainingssimulatie, geen klinisch hulpmiddel; er is geen
klinisch getal bijgekomen.

## Wat er veranderde

- **Dienstklok zonder DOM** (`packages/scenario/src/dienst.ts`). Een `Dienst` heeft één stapteller. Per dienststap
  zet hij elke taak één stap, in vaste volgorde: eerst de IC, dan het MDO. De echte tijd gaat erin via
  `verstreken(s)`, met een schuld, hooguit 1 s en 40 stappen per aanroep (A493). Stilstand heeft redenen
  (`overdracht`, `bellen`, `interpretatie`, `pauze`). Zolang er één reden is, gaat geen enkele taak vooruit.
- **Taakcontract** (`DienstTaak`: `stap(k, dt)`, `einde(k)`, `klaar`) en `DeelstapInvoer` voor een taak met eigen
  deelstappen. Invoer draagt een tijdstempel op de dienstklok en komt in de deelstap `floor(τ·n/dt)`. Een proeftaak met
  120 deelstappen per seconde bewijst het contract (D9). De OK-taak bouwt het OK-spoor in 15.2.
- **IC-taak en MDO-taak.**
  - De IC-taak is een gewone `ScenarioRunner`; de dienst stapt hem één keer per dienststap.
  - De MDO-taak is een losse casus (M1–M3) met een begintijd op de dienstklok. Het voorleggen wordt één keer vastgelegd,
    met de stap. Eindigt de dienst eerder, dan heet het MDO "niet afgerond".
- **Wachtrij.** Alarmen, uitslagen en oproepen van de IC terwijl je elders bent, de start van het MDO en het einde van
  de IC-casus. Elk item heeft:
  - de stap van ontstaan;
  - de stap waarop je het zag;
  - bij een alarm: de stap waarop het alarm eindigde ("voorbij om …").

  Met de IC in beeld komen alarmen niet in de wachtrij. Ze zijn dan meteen gezien.
- **Dienstlog en replay** in het geheugen (`dsim-dienst-intern/1`, geen export): preset, seed van de IC-patiënt,
  wisselingen en handelingen met stap, en het einde. Een log met een andere seed speelt niet na. `speelDienstNa` geeft
  dezelfde dienst bit voor bit. Het IC-runlog (`dsim-runlog/1`) en de export zijn niet veranderd.
- **In de app.**
  - De klok draait buiten de schermen (`apps/web/src/sim/dienst.ts`). Het IC-scherm leest in de dienst alleen de runner
    van de dienst en meldt wat de klok stilzet; het stapt zelf niet meer. Los blijft het IC-scherm zoals het was.
  - Nieuw is het dienstscherm `#/dienst/D1`, met deze delen:
    - een balk met de klok, de taken en de pauze;
    - de wachtrij, met een piepergeluid bij elk nieuw item;
    - de overdracht;
    - het MDO, waarin je concept blijft staan als je weggaat;
    - het overzicht op één tijdlijn.
  - De IC-debrief van een run uit de dienst zegt dat hij in een dienst is gespeeld.
  - De ingang staat in de IC-lijst ("Dienst D1"), niet op Home: Home is terrein van het UI-spoor, en de U1-controle eist
    daar precies drie kaarten.
- **Geen MDO aan bed in de dienst** (besluit 1a). Het bijeenroepen en het besluit aan bed worden door de dienst
  geweigerd. Het venster "Procedures en besluiten" zegt in de dienst waarom de knop er niet is.
- **Taakcontract strenger.** Invoer met een stempel in een deelstap die al gerekend is, wordt geweigerd
  (`voegToe` geeft `false`) in plaats van stil later toegepast. Een stempel uit `Dienst.nu()` komt nooit te laat.
- **Rekenen tot nu()** (reactie van het OK-spoor in #59, punt 1 en 2). Een taak kan een optionele methode
  `tot(τ, dt)` hebben. Na elke stap van de echte tijd, met de klok lopend, rekent ze de deelstappen die helemaal vóór
  `nu()` liggen. Ze mag minder ver komen als haar invoer een stand is, zoals de hand. `stap(k)` maakt op de grens de
  rest af. De uitkomst is gelijk aan die zonder `tot`; dat bewijzen twee proeftaken, één met gebeurtenissen en één met
  standen.
- **Stilstand altijd met reden.** Buiten het dienstscherm staat de klok stil met de reden "buiten het dienstscherm".
- **Preset D1** (`content/diensten/D1.json`): V6 (10:45) met M2 om 10:50, 30 minuten. Het schema weigert bij de start
  wat niet kan (D13).

## Wat (nog) niet klopt

- Geen gevolg van te laat komen, geen urgentie of deadline, geen score op volgorde: 15.2 en 15.3. Het scherm zegt dat.
- Geen export of import van een dienst (met 15.4). Na het herladen van de pagina is een lopende dienst weg.
- Een casus met een MDO aan bed (V4, V7, K6) kan niet in een dienst (besluit 1a).
- De IC-debrief kent de dienst alleen in één zin. Wat je in de wachtrij zag en wanneer, staat alleen in het
  dienstoverzicht.
- Er is één preset; D1 is een proef van de klok, geen beeld van een echte dienst (A496, V372).
- **Voor 15.2 (OK-spoor), niet opgelost.** Het rekenen tot `nu()` zit er nu in (punt 1 en 2 van het OK-spoor).
  Open voor 15.2 zijn nog vier punten (V373):
  - de rekentijd per beeld, en het plafond van de OK tegenover D9;
  - de OK bij stilstand en bij weggaan;
  - de OK-stap als geheel getal;
  - de invoer van de OK in de dienstlog, wat een formaatkeuze is.
- `MAX_STEPS_PER_CALL` (40) kan met de grens van 1 s per aanroep niet bereikt worden; hij blijft staan als vangnet,
  zoals in het IC-scherm los.

## Mutatieproeven

Per criterium minstens één mutatie, gedraaid met `pnpm exec vitest run content/test/ronde15.test.ts
apps/web/src/sim/dienst.test.ts` (uitvoer `.werk/mutaties15*.txt`) en voor het scherm met `pnpm build` en het blok
"15.1 dienst" uit `e2e/run.mjs` los. Rood betekent dat de test de mutatie vangt.

| | Mutatie | Uitkomst |
| --- | --- | --- |
| D1 | de IC stapt in stap 5 een extra keer | rood (11 tests) |
| D2 | de IC stapt niet met de focus op het MDO | rood (18) |
| D3 | een handeling buiten de IC doet een extra runnerstap | rood (D3 met wisselen) |
| D4 | uitslagen niet in de wachtrij / directe bevinding zonder naam | rood / rood (eerst groen: test toegevoegd) |
| D4 | `leesIc` weg uit `beeindig` | groen, gelijkwaardig: de runner logt alarm, uitslag en oproep alleen binnen `step()` (`runner.ts:1538–1723`), en `stap()` leest direct daarna. Het lezen in `beeindig` is een vangnet |
| D5 | "gezien" overschrijven bij elk bezoek / het overzicht telt als gezien | rood / rood (eerst groen, T4 en Fable T5) |
| D6 | "niet afgerond" alleen als het MDO open was / begin met floor | rood / rood |
| D7 | voorleggen mag ook als het MDO gepland is | rood |
| D8 | focusregels overgeslagen in de replay / eindreden vast / seed 0 | rood / rood / rood (de laatste twee eerst groen, T5) |
| D9 | deelstapindex met `round` / zonder EPS / rest na een stap weggooien / echte tijd afgerond | rood / rood / rood / rood (de eerste drie eerst groen) |
| D9 | late invoer toegelaten / NaN en negatief toegelaten / volgorde in een deelstap omgekeerd / alleen precies deelstap g | rood ×4 (Fable T2) |
| D10 | `verstreken` negeert de stilstand | rood (6) |
| D10 | het IC-scherm geeft "bellen" niet door aan de dienst (e2e) | rood (eerst groen, T2) |
| D11 | uurbegin alleen met de IC in beeld | rood |
| D11 | het IC-scherm gebruikt zijn eigen uurbegin in de dienst (e2e) | rood (eerst groen, T3) |
| D12 | ritmenamen altijd aan / alarm met de logtekst | rood / rood |
| D12 | uitslag met de volledige logtekst | groen: die tekst noemt in geen casus een blinde term (gelijkwaardig voor dit criterium) |
| D13 | MDO aan bed toegestaan / oneindige duur toegestaan | rood / rood |
| D13, 1a | bijeenroepen in de dienst niet geweigerd | rood (T1) |
| D14 | los: open MDO aan bed zet de klok niet stil | rood |
| D15 | een IC-handeling op het scherm gaat buiten de dienst om / geen reden buiten het dienstscherm | rood / rood (Fable T4) |
| D16 | "gezien" +1 / klok +5 s op een minuutgrens / `inBeeld` weg | rood / rood / rood (de laatste twee eerst groen) |
| niveau | de dienst start altijd als aios | rood (T7) |
| tips | elk bezoek aan de IC begint met lege tips | rood (Fable T7) |
| alarm voorbij | geen eindstap / regel zonder "voorbij" | rood / rood (Fable T8) |
| tot (#59) | de dienst roept `tot` niet aan / `tot` tot de volgende grens in plaats van `nu()` / `tot` ook met de klok stil | rood / rood / rood |

## Eigen controle tegen `docs/lessen-uit-reviews.md`

1. Wat het scherm toont, telt de debrief: het overzicht en de wachtrij komen uit de dienstlog; de e2e vergelijkt de rijen met de log (D16).
2. Elke tijdstap: D9 met 10, 30, 60, 144 Hz en onregelmatig, ook met deelstappen; tijd geen verlies bij 0,3, 1/7, 0,7 en 0,45 s.
3. Een grens houdt tegen: te late invoer en een MDO aan bed worden geweigerd met `false`, niet stil verplaatst.
4. Drempel volgt de maat: niet van toepassing (geen ruimtelijke drempel).
5. Benoem de toestand: "gezien", niet "afgehandeld"; "niet afgerond"; "voorbij om …"; "in beeld bij ontstaan".
6. Een test moet rood kunnen worden: zie de mutatietabel; elke mutant die overleefde, kreeg een test of een proef.
7. Exacte referenties: replay vergelijkt hash, volledige toestand (`bitDiff`), log en wachtrij exact.
8. Een controle die kan falen: de replay gooit bij een andere seed; het schema weigert met het veld.
9. Proeven binnen het bereik: geen registerwaarden gewijzigd; niet van toepassing.
10. Scanners lopen alles af: niet van toepassing (geen nieuwe scanner).
11. Een deler is positief: `duur_s` en deelstappen `n` worden geweigerd als ze niet positief of oneindig zijn.
12. Structureel of modelkeuze: `MAX_REAL_S_PER_CALL` en `MAX_STEPS_PER_CALL` zijn structureel (A493); geen klinische drempel.
13. Geen bron zonder nalezen: geen bron toegevoegd.
14. Getallen in het verslag uit de uitvoer: aantallen hieronder uit `.werk/check15-1b.txt` en de mutatiebestanden.
15. Een toestand die eindigt, verdwijnt: een alarm krijgt zijn einde; "gezien" blijft per item staan; het concept in het MDO is schermtoestand.
16. Twee grenzen, beide volgordes: een IC-handeling en een MDO-besluit in dezelfde stap in beide volgordes (D8).
17. Wat mag veranderen ligt vast: de losse IC verandert niet (D14, nulmeting r6bA1 en de hele e2e los).
18. Verschillen op onafgeronde waarden: niet van toepassing.
19. E2e racet niet: de controles pauzeren en stappen met de testhaak; alleen de stilstandcontrole wacht echt, en toetst dan dat er niets gebeurt.
20. Tolerantie in tekst: niet van toepassing.
21. Grens in elk beeld: stilstand ook in het beeld waarin het MDO begint (D10).
22. Wat de melding belooft: de knop bij een item opent de taak; bij een voorbij alarm zegt de regel dat het voorbij is.
23. Zoeker en instrument: niet van toepassing.
24. Gebeurtenis volgt de beweging: niet van toepassing.
25. Melding pas af als zichtbaar: e2e leest wachtrij, overzicht, urimeter en de uitleg bij het MDO aan bed op het scherm.
26. Toets beide kanten: lopend alarm zonder einde en voorbij alarm met einde; in beeld en niet in beeld.
27. Andere uitkomst, andere versie: de fysiologie verandert niet; `ENGINE_VERSION` 0.6.0.
28. Getal in een melding uit dezelfde boekhouding: kloktijden met `runner.clock`; urimeter uit het uurbegin van de dienst.
29. Elke toestand een uitgang: elke stilstandreden wordt bij het sluiten weer opgeheven (ook "buiten het dienstscherm").
30. Geen drempel op beelden: geen.
31. Terugkoppeling na omschakeling: niet van toepassing.
32. Wat samen in één stap gebeurt: een melding in de laatste stap telt; twee dingen in één stap in beide volgordes.
33. Kenmerk geen identiteit: de run in de debrief houdt zijn herkomst (`dienst`); de replay controleert de seed.

## Tegenlezing

Twee blinde tegenlezingen op commit `3acf334`. Beide stopten eerst op een verbruiksgrens, en zijn na het herstel van
de grens voortgezet. De tweede was dezelfde tegenlezer met het andere model. Ze zagen elkaars bevindingen niet.

**Tegenlezer 1**
- T1 (blokkerend): in de dienst kon je een MDO aan bed bijeenroepen; dat zette de IC naast de dienstklok en brak de replay. Verwerkt: de dienst weigert `mdo_request` en `mdo`, het venster legt uit waarom; test en e2e eerst rood.
- T2: dat bellen de dienst stilzet, toetste niets op het scherm. Verwerkt: e2e met de echte klok; rood op de mutant.
- T3: de urimeter op het scherm was niet getoetst. Verwerkt: e2e na een uur weg; rood op de mutant (0 mL in plaats van 4 mL). Bij los veranderde de urimeter niet (de regel is ongewijzigd ten opzichte van de basis).
- T4: D5 mat "elk zijn eigen gezien" en het overzicht niet. Verwerkt: twee beweringen erbij; beide mutanten rood.
- T5: replay van een door de cursist beëindigde dienst niet getoetst; geen seed in de log. Verwerkt: test met wissel en handeling in de eindstap; `seed` in de log en controle in de replay.
- T6: deelstapindex en tijdverlies zwak getoetst. Verwerkt (zie mutatietabel).
- T7: niveau altijd aios; verslagnoot ontbrak in de overdracht; "gezien bij ontstaan" niet zichtbaar; "MDO gepland" verdween. Alle vier verwerkt.
- T8: kloktijd fout tot 5 s ging door. Verwerkt: rij op een minuutgrens.

**Tegenlezer 2 (ander model)**
- T1 (blokkerend): hetzelfde als T1 hierboven, ook met de pauze. Verwerkt.
- T2: invoer met een stempel na de klok werd stil te laat toegepast; NaN en negatief verdwenen stil. Verwerkt: geweigerd met `false`; stempels uit `nu()` komen nooit te laat.
- T3: een deeltaak rekent per seconde; haar invoer staat niet in de dienstlog. Niet opgelost in 15.1: een formaatkeuze voor 15.2 (V373, "Wat (nog) niet klopt").
- T4: stilstand, urimeter en handelingen op het scherm ongetoetst. Verwerkt: drie e2e-controles, elk rood op zijn mutant.
- T5: hetzelfde als T4 van tegenlezer 1. Verwerkt.
- T6: rest na een stap, EPS, oneindige duur, onbekend niveau. Verwerkt; `MAX_STEPS_PER_CALL` blijft als vangnet (onbereikbaar, zie boven).
- T7: niveau, en tips die bij elk bezoek opnieuw kwamen. Verwerkt: tips horen bij de dienst.
- T8: een voorbij alarm bleef "nieuw" met "Naar de IC". Verwerkt: het item krijgt zijn eindstap en de regel zegt "voorbij om …". Het blijft nieuw tot je de IC opent: gezien is gezien (D5).
- Losse punten: stilstand zonder reden buiten het dienstscherm (verwerkt, met e2e); D15 noemde `dsim.dienst.advance` en de tekst "geen klinisch hulpmiddel": in het rondebestand rechtgezet naar `stappen` en de echte balktekst.

## Reactie van het OK-spoor op het taakcontract (#59)

Het OK-spoor ging akkoord voor 15.1 met de IC en het MDO, en noemde zes punten voor de OK-taak:
- punt 1 (rekenen tot `nu()`) en punt 2 (invoer die een stand is) zijn verwerkt, met tests die eerst rood waren en
  drie mutaties;
- de punten 3 tot 6 horen volgens het OK-spoor zelf bij 15.2 en staan in V373.

## Merge van het herstel R17.1 (#50)

Het herstel van review R17.1 is in `ronde-15-1-dienstklok` gemerged. Daarmee zit ook `main` tot `ae1c7fd` erin, en dus
#49. Er waren drie conflicten:
- `docs/rondeplan.md`: beide rijen;
- `e2e/run.mjs`: beide blokken;
- `Icu.tsx`: een aanwijzing gaat sinds R17.1 B5 meteen naar de runner (`requestClue`), buiten `act` om. In een dienst
  ging ze daardoor buiten de dienstlog om.

Opgelost met een test die eerst rood was: in de dienst gaat ook een aanwijzing door `dienst.handel`. De dienst geeft
haar meteen, ook met de klok stil, en de replay speelt haar exact na (A503).

## Review R15.1 (issue #61)

Acht bevindingen, alle acht verwerkt, elk met een test die zonder het herstel faalt:

| Bevinding | Herstel | Test |
| --- | --- | --- |
| B1 debriefknop opent `lastRun()` | `openDienstDebrief(d)` zet de eigen run van de dienst | Vitest (voorbeeldrun ertussen, zelfde poging-id) en e2e "review B1" (rood zonder herstel, 17/18) |
| B2 hervatten vlak voor een tik telt stilstand | `Dienst.voorStil`: de klok telt de echte tijd tot elke wissel onder de oude stand | Vitest met nepklokken, pauze en tweede reden (0,2 en 0,1 in plaats van 0,12 en 0,13) |
| B3 MDO na "alles klaar" niet terug te lezen | na het einde opent de knop MDO het besluit met de paneltekst, als schermtoestand | e2e "review B3": paneltekst zichtbaar, dienstlog en gezien-tijden gelijk |
| B4 eindigen tussen twee stappen | `eind_t` in de dienstlog; `nu()` na het einde is `eind_t` (A504) | de proef van de reviewer op 0,5 s, 1 s, 1,25 s en 1,5 s |
| B5 "alles klaar" met een lopende derde taak | eindvoorwaarde over alle taken (A506) | derde taak open: einde om 1800 door de tijd; klaar op 1750: "alles klaar" op 1750, ook in de naspeling |
| B6 `begin_s` 300,4 bij `duur_s` 301 | `dienstFouten` toetst de beginstap aan het aantal stappen | 300,4 geeft een fout op `mdo.begin_s`; 300 blijft geldig met beginstap 300 |
| B7 dode knoppen in de wachtrij na het einde | geen knoppen na het einde; "niet gezien" in plaats van "nieuw" | e2e "review B7": 0 knoppen |
| B8 volgorde binnen een stap | het overzicht loopt de dienstlog in volgorde door | Vitest in beide volgordes |

Nieuw in de werkwijze: lessen 36 tot en met 39.
