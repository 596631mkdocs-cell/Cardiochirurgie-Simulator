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

# Ronde 15.2a — urgentie, deadline en gevolg; de telefoon (IC-spoor)

Branch `claude/jolly-maxwell-od4g42`, vanaf `main` `3cad160`. Criteria: `docs/rondes/ronde-15.md`, 15.2 (T1–T15).
Besluiten: 1a, 2a, 3a, 4a (de voorstellen). 15.2b (de OK-oproep) is niet gebouwd; V373 blijft voor het OK-spoor.
Trainingssimulatie, geen klinisch hulpmiddel. Nieuwe klinische tijden staan in het register, placeholder.

## Wat er veranderde

- **Urgentie, deadline en gevolg op elk wachtrij-item** (`packages/scenario/src/dienst.ts`). Elk item heeft nu:
  urgentie, deadline (stap of leeg), opgepakt, te laat (stappen) en gevolg (het item dat volgde). Opgepakt betekent
  per soort iets anders: voor de IC het openen van de IC, voor het MDO binnengaan, voor een telefoontje opnemen.
  Dat heet nergens "afgehandeld".
- **Escalatie van alarmen** (A507). Een alarm met prioriteit hoog of middel dat ongezien blijft en op zijn deadline nog
  klinkt, wordt een telefoontje van "Verpleegkundige bed 1". Neemt niemand op vóór de deadline van dat telefoontje,
  dan volgt "Achterwacht ingeschakeld". Het telefoontje vervalt als je het alarm ziet, als het alarm stopt of als de
  casus eindigt. Vijf nieuwe parameters `dienst.*` in `team.json`, alle placeholder: 60/60 s voor hoog, 180/180 s
  voor middel, en 20 s voor het gesprek.
- **Het MDO met een deadline** (1a, A508). D2 geeft `mdo.deadline_s` = 600 s. Daarna besluit het panel zonder jou, met
  de neiging uit de casus. Status: "besloten zonder jou". Voorleggen kan dan niet meer, en het scherm zegt waarom.
- **De telefoon als taak** (`TelefoonTaak`, 2a, A509). Er is één lijn.
  - Opnemen zet de focus op de telefoon. Aan de lijn worden wisselen en handelingen op de IC en in het MDO geweigerd.
  - Na de duur van het gesprek kies je één antwoord. Ophangen vóór het antwoord heet "afgebroken".
  - Een telefoontje dat over zijn deadline gaat, heet "niet opgenomen" en krijgt zijn gevolg. Wat bij het einde van
    de dienst nog open is, heet "niet beantwoord".
- **Preset D2**: V6, M2 met deadline, en drie fictieve telefoontjes (SEH 10:55, afdeling 11:01, lab 11:06). D1 krijgt
  geen MDO-deadline en geen telefoontjes. De escalatie van alarmen geldt wel ook in D1, en de overdracht van D1 zegt dat.
- **Dienstlog** `dsim-dienst-intern/2`.
  - Nieuw zijn telefoonhandelingen en `gevolg`-regels. Een naspeling maakt die gevolgregels zelf opnieuw.
  - Een log van /1 wordt geweigerd met een melding. Er is nog geen export (15.4).
  - `dsim-runlog/1` en `ENGINE_VERSION` 0.6.0 blijven gelijk.
- **Scherm.**
  - Wachtrij: urgentie, "uiterlijk hh:mm" en een knop "Opnemen". De pieper gaat bij elk nieuw item; de telling gaat
    per id, niet per aantal.
  - Telefoonscherm: de beller, wat er gezegd wordt (bij de verpleegkundige het alarm en hoe lang al), de antwoorden
    na de duur, en "Ophangen".
  - MDO: "besloten zonder jou".
  - Overzicht: per item urgentie, deadline ("geen deadline in dit model" als er geen is), gezien, opgepakt, te laat en
    gevolg. Verder hoe elk gesprek afliep, en de tijd aan de telefoon.
  - De zin "nog geen gevolg" is vervangen door: de verpleegkundige handelt niet zelf en de achterwacht komt niet aan
    bed (T9).

## Tests

- `content/test/ronde15-2.test.ts`: 52 tests (T1–T13 en de tegenlezing).
  - Eerst rood op `3cad160`: het bestand laadde niet, want `dienst.*` stond niet in het register en D2 bestond niet.
  - Commit `1ec9d57` bevat de tests vóór de code.
- `apps/web/src/sim/dienst.test.ts`: 27 tests, waarvan 8 nieuw.
  - Eerst rood: 5 nieuwe tests van T9 en T14.
  - De 3 tests voor de tegenlezing waren rood vóór hun herstel. Voor T2 (de pieper): de telling per aantal maakt de
    test rood (mutatie in deze sessie).
- `e2e/run.mjs`, blok "15.2 dienst": 14 controles, plus één in het 15.1-blok (de overdracht van D1).
  - De oude 15.1-controle op "nog geen gevolg" zoekt nu de nieuwe zin.
  - Laatste run: 424/424.
- De 15.1-tests zijn ongewijzigd en slagen (`ronde15.test.ts`).

## Wat (nog) niet klopt

- **D1 verandert.** De verpleegkundige belt nu ook in D1 door, met één lijn, en "alles klaar" wacht op haar
  telefoontje. Het criterium "D1 speelt als in 15.1" geldt voor de bestaande tests, die ongewijzigd slagen. Op het
  scherm is D1 wel anders. Dat is een keuze die de gebruiker moet kennen (werkstand).
- **Geen oordeel.** Een antwoord aan de telefoon en de volgorde van oppakken worden vastgelegd maar niet beoordeeld
  (15.3).
- **Een volledig gesprek met de verpleegkundige** voorkomt de achterwacht, ook als je daarna niet naar de IC gaat.
  Dat hoort bij het oordeel van 15.3.
- **Herladen.** Na het herladen van de pagina is een lopende dienst weg (15.4).
- **Inhoud nog niet beoordeeld.** De telefoontjes en de tijden zijn eigen modelkeuzes (V374–V377).
- **Gevoeligheidsanalyse.** De nieuwe parameters in `team.json` veranderen de vingerafdruk van de
  gevoeligheidsanalyse R6b-A.4. De analyse is in deze sessie opnieuw gedraaid (zie "Gevoeligheidsanalyse").

## Eigen controle tegen `docs/lessen-uit-reviews.md`

1. Wat het scherm toont, telt het overzicht: elke tijd in het overzicht is een stap uit wachtrij of log (T14); de e2e vergelijkt rijen met `dienstOverzicht`.
2. Elke tijdstap: T10 met brokken van 1/10, 1/60, 1/144 s en onregelmatig.
3. Een grens heeft een gevolg: elke deadline geeft een gevolg of vervalt met een reden; afbreken ontloopt het gevolg niet (tegenlezing T1).
4. Drempel volgt de maat: niet van toepassing.
5. Benoem de toestand: opgepakt is geen afgehandeld; "afgebroken", "niet opgenomen", "vervallen", "niet beantwoord" staan in het overzicht.
6. Een test moet rood kunnen worden: de tests waren rood op de basis; de tegenlezer deed 48 mutaties, de zes die overleefden kregen een test (tegenlezing T7).
7. Exacte referenties: niet van toepassing (geen referentiebestand; vergelijkingen met `toEqual` op de objecten).
8. Een controle die kan falen: de vingerafdruk van R6b-A.4 sloeg aan op de registerwijziging; opgelost door opnieuw te rekenen, niet door de controle te verzwakken.
9. Proeven binnen het bereik: de tests met een overschreven registerwaarde gebruiken 90, 100, 177 en 178 s, binnen de bereiken in het register.
10. Scanners lopen alles af: niet van toepassing.
11. Een deler is positief / ontbrekende waarde: `controleerDienstRegister` weigert een ontbrekende of niet-positieve dienst-tijd bij de start; het schema weigert deadline ≤ 0, duur ≤ 0 en een gesprek dat niet af kan.
12. Structureel of modelkeuze: "laag escaleert niet" en de urgentie per soort staan als modelkeuze in A507 en A509.
13. Geen bron zonder nalezen: geen bron genoemd; de registerregels zeggen "eigen modelkeuze, geen bron gecontroleerd".
14. Getallen uit de uitvoer: de aantallen hierboven komen uit de runs van deze sessie.
15. Een toestand die eindigt, verdwijnt: een telefoontje dat niet meer overgaat, staat niet meer in `nieuw()`; de lijn is leeg na het einde.
16. Twee grenzen, beide kanten: oppakken net vóór, op en na de deadline (T2); een alarm dat op en een stap na zijn deadline eindigt (tegenlezing T7); opnemen op en na de deadline.
17. Wat mag veranderen, ligt vooraf vast: de patiënt mag niet veranderen; T8 vergelijkt bit voor bit met `playScript`.
18. Verschillen op onafgeronde waarden: niet van toepassing.
19. E2e racet niet: de klok staat stil vóór elke controle; spoelen met `dsim.dienst.stappen`.
20. Tolerantie in tekst: niet van toepassing.
21. Grens in elk beeld: stilstand vlak vóór een deadline (T11).
22. Wat de melding belooft: "uiterlijk hh:mm" is de deadline van het item; "Opnemen" neemt dat telefoontje op.
23. Zoeker en instrument: niet van toepassing.
24. Gebeurtenis volgt de beweging: niet van toepassing.
25. Een melding is af als de gebruiker haar ziet: elk gevolg staat in de wachtrij met pieper (tegenlezing T2, e2e).
26. Toets beide kanten: escaleert wel en niet (T2), vervalt wel en niet.
27. Andere uitkomst, andere versie: de patiënt verandert niet; het formaat van de interne dienstlog ging naar /2.
28. Getal uit dezelfde boekhouding: "te laat" komt uit `teLaat` van het item, "al N s" uit de stappen van het item.
29. Elke toestand heeft een uitgang: elk gesprek eindigt (beantwoord, afgebroken, niet opgenomen, vervallen, niet beantwoord); "alles klaar" wacht erop.
30. Geen drempel op de machine: geen.
31. Terugkoppeling: niet van toepassing.
32. Samen in één stap: oppakken gaat vóór de deadline, getoetst in beide volgordes van invoer (T10).
33. Kenmerk geen identiteit: replay vergelijkt wachtrij, gesprekken, log en runnerstaat, niet alleen een hash.
34. Eigen eindmoment: niet van toepassing.
35. Oude logs: een log /1 wordt geweigerd met een melding (er was geen export).
36. Een knop opent wat hij noemt: "Opnemen" bij een item neemt dat gesprek op (`data-testid="opnemen"` per item).
37. Echte tijd per toestand: ongewijzigd uit 15.1.
38. Wat live gerekend is, staat in de log: telefoonhandelingen en gevolgen staan in de dienstlog.
39. Eindvoorwaarden over alle taken: de telefoon is een taak; "alles klaar" wacht op elk open gesprek (T12).
40. Een grens aan beide kanten: deadline en duur moeten > 0; een gesprek moet vóór de laatste stap klaar zijn.

## Tegenlezing

Eén blinde tegenlezing (Opus, subagent `tegenlezer`) op `eb763ae`. Acht bevindingen, alle verwerkt in `83c87d2`, elk
met een test die vóór het herstel rood was:

| | Bevinding | Ernst | Wat ermee gebeurde |
| --- | --- | --- | --- |
| T1 | Opnemen en meteen ophangen ontloopt elk gevolg; het overzicht toonde "te laat 0" | blokkerend | Een telefoontje van buiten dat je afbreekt, krijgt meteen zijn gevolg. Bij de verpleegkundige volgt op de deadline van haar telefoontje de achterwacht, als het alarm nog ongezien klinkt |
| T2 | De pieper ging niet bij het gevolg van een gemist telefoontje (de telling bleef gelijk) | belangrijk | De pieper gaat bij elke nieuwe id (`pieperNodig`); de e2e meet de teller vlak vóór de deadline |
| T3 | Een gevolg terwijl je aan de lijn bent, telde als "in beeld" | belangrijk | Een item met taak telefoon is nooit in beeld |
| T4 | De status van een gesprek stond nergens op het scherm | belangrijk | Het overzicht noemt hoe elk gesprek afliep; e2e controleert "afgebroken" en "niet opgenomen" |
| T5 | Na het einde van de casus belde de verpleegkundige nog door, en de achterwacht werd ingeschakeld | belangrijk | Haar telefoontje vervalt bij het einde van de casus (test met K1 goed) |
| T6 | Een gesprek dat pas op de laatste stap klaar is, werd geaccepteerd | klein | De schemacheck werkt nu in stappen en weigert zo'n gesprek |
| T7 | Zes mutaties overleefden | klein | Nieuwe tests: achterwacht- en escalatietijd verschillen, een alarm dat op de deadline eindigt, vervallen als het alarm stopt, urgentie van het MDO uit de preset |
| T8 | D1 noemt de telefoon niet; het telefoonscherm noemde het alarm niet; de tijd aan de telefoon stond niet in het overzicht; een ontbrekende registerwaarde gaf NaN | klein | De overdracht van elke dienst noemt de verpleegkundige. Het telefoonscherm noemt alarm en duur. Het overzicht toont opnemen en het einde van het gesprek. `controleerDienstRegister` geeft bij de start een fout. Dat D1 verandert, staat bij de beslissingen voor de gebruiker |

## Gevoeligheidsanalyse R6b-A.4 opnieuw gedraaid

`team.json` is een IC-register, dus de vingerafdruk van de opgeslagen analyse veranderde en de test "vingerafdruk
R6bA4 … T1" werd rood. Ik heb de analyse niet verzwakt maar opnieuw gedraaid op `ab4e0aa`
(`npx vite-node scripts/dev/r6bA4_gevoeligheid.ts`, ongeveer een uur op vier kernen). Daarna heb ik de oude en de
nieuwe JSON vergeleken (in deze sessie):

- Alle screeningsregels die al bestonden, zijn in alle 11 casussen exact gelijk: 0 verschillen, 0 verdwenen.
- 41 nieuwe regels, alle met effect 0. Vijf daarvan zijn de `dienst.*`-waarden. De andere 36 zijn OK-waarden die sinds
  de vorige analyse (`bd08b40`) in `main` zijn bijgekomen.
- In het rapport veranderen alleen het aantal gescreende waarden (892 → 933) en "exact geen effect" (+41).
  Kandidaten, bepalende waarden en R² zijn gelijk.
- `docs/kalibratie/prioriteit.md` is opnieuw geschreven: het IC-register telt 774 waarden (was 769); de 77 bepalende
  waarden zijn gelijk.
