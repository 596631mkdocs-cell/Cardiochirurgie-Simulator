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
  - de stap waarop je het zag.

  Met de IC in beeld komen alarmen niet in de wachtrij. Ze zijn dan meteen gezien.
- **Dienstlog en replay** in het geheugen (`dsim-dienst-intern/1`, geen export): preset, wisselingen en handelingen met
  stap, en het einde. `speelDienstNa` geeft dezelfde dienst bit voor bit. Het IC-runlog (`dsim-runlog/1`) en de export
  zijn niet veranderd.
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
- **Preset D1** (`content/diensten/D1.json`): V6 (10:45) met M2 om 10:50, 30 minuten. Het schema weigert bij de start
  wat niet kan (D13).

## Wat (nog) niet klopt

- Geen gevolg van te laat komen, geen urgentie of deadline, geen score op volgorde: 15.2 en 15.3. Het scherm zegt dat.
- Geen export of import van een dienst (met 15.4). Na het herladen van de pagina is een lopende dienst weg.
- Een casus met een MDO aan bed (V4, V7, K6) kan niet in een dienst (besluit 1a).
- De IC-debrief kent de dienst alleen in één zin. Wat je in de wachtrij zag en wanneer, staat alleen in het
  dienstoverzicht.
- Er is één preset; D1 is een proef van de klok, geen beeld van een echte dienst (A496, V372).

## Eigen controle tegen `docs/lessen-uit-reviews.md`

(Ingevuld na de tegenlezingen; zie hieronder.)

## Tegenlezing

(Volgt.)
