# Kalibratie ronde 6: vooraf vastgelegd

Vastgelegd op 25 november 2026, voordat er antwoorden zijn. Dit document zegt welke vragen voor kalibratie en welke
voor toetsing zijn, wat het model per vraag berekent en hoe we straks vergelijken. Wat het model voorspelt, staat in
een apart bestand dat de invuller pas na het invullen ziet.

## Wat vastligt

| Onderdeel | Bestand | SHA-256 |
| --- | --- | --- |
| Vragenlijst R6-1. **Vervangen** op 1 december 2026 door R6-2; ongewijzigd bewaard | `content/kalibratie/R6-vragen.json` | `8703e05a731191eeae06221e0c018f39af23f60a6b8e8b8fc0843ed957eca98f` |
| Modelvoorspelling, eerste vastlegging (25 november 2026). **Vervangen** op 28 november 2026 door v2; ongewijzigd bewaard | `docs/kalibratie/R6-modelvoorspelling.json` | `c26533fc6908f83782d8ce9ff652bed72502465094e81b4c7cbf4029b5394c27` |
| Modelvoorspelling v2 (28 november 2026, voor R6-1). **Vervangen** op 1 december 2026 door v3; ongewijzigd bewaard | `docs/kalibratie/R6-modelvoorspelling-v2.json` | `3e64c69d6a4b54464a77ba4bcb5438c4d6c8d2ef4704e8e097acec1a64c242bd` |
| Vragenlijst R6-2 (1 december 2026). **Vervangen** op 3 december 2026 door R6-3; ongewijzigd bewaard | `content/kalibratie/R6-vragen-v2.json` | `045950b80575b3bf4a0762e5b21dd0e98442ed591aa234629ef158eefe911045` |
| Modelvoorspelling v3 (1 december 2026, voor R6-2). **Vervangen** op 3 december 2026 door v4; ongewijzigd bewaard | `docs/kalibratie/R6-modelvoorspelling-v3.json` | `4befd3145580649bfd6cab0b9ac0e019cacc4e6b68aeb87a70d2ad9730037dc1` |
| Vragenlijst R6-3 (geldend sinds 3 december 2026) | `content/kalibratie/R6-vragen-v3.json` | `b22178bf9e338b53be8ece2df8b8d7a16ca163463b3adc2c4c602364ea63293e` |
| Modelvoorspelling v4 (geldend sinds 3 december 2026, voor R6-3) | `docs/kalibratie/R6-modelvoorspelling-v4.json` | `a900739598fe2c2a2153247f740cbdedc7d28dc4ca8b09a8d2c877e0fa08a876` |

**Geldend** is de combinatie in de tabel die niet als vervangen staat: vragenlijst R6-3
(`content/kalibratie/R6-vragen-v3.json`) met voorspelling v4 (`docs/kalibratie/R6-modelvoorspelling-v4.json`). Alleen
daarmee worden de antwoorden vergeleken. De voorspelling is opnieuw te berekenen met
`npx vite-node scripts/dev/kalibratie_voorspel.ts`; dat script schrijft alleen de geldende vastlegging
(`docs/kalibratie/R6-modelvoorspelling-v4.json`) en overschrijft nooit een bestaand bestand. De test in
`content/test/r6bA4-vragenlijst.test.ts` eist dat deze alinea, de tabel en het script hetzelfde bestand noemen.

**Geschiedenis.** De eerste vastlegging rekende met het model van release R2.5b: engine 0.4.0, scenario's V2 en V7
versie 0.7.0, commit `9386fd1`. v2 rekende met engine 0.5.0, V2 versie 0.8.0 en V7 versie 0.9.0, commit `514dee0`
(ronde 6b-A.2; na de rebase op de herstelde 6b-A.1 bewaard op de branch `bewaar/R6-vastlegging-v2-basis`, met dezelfde
voorspelling). Waarom elke vastlegging werd vervangen, staat hieronder bij "Opnieuw vastgelegd". De test in
`content/test/ronde6.test.ts` bewaakt dat R6-1, de eerste vastlegging en v2 niet meer veranderen en als vervangen
gemarkeerd staan; `content/test/r6bA4-vragenlijst.test.ts` doet dat voor R6-2 en v3.

## Hoe het model een vraag beantwoordt

> **Let op (3 december 2026).** De tabel in dit deel is die van de eerste vastlegging (R6-1). Geldend is R6-3 met
> vastlegging v4: welke vragen kalibratie of toets zijn en wat elke vraag informeert, staat in
> `content/kalibratie/R6-vragen-v3.json` en in "Opnieuw vastgelegd op 3 december 2026 (v4)" hieronder. Daar staat ook de
> uitzondering op "een ingreep loopt direct": B14 meet juist de tijd van de opdracht tot de start (via de bloedbank);
> het model geeft daar de registerwaarde plus één rekenstap (15,0167 min bij 900 s).

- Het model draait de casus zoals de leerling die krijgt, met dezelfde gebeurtenissen in de tijdlijn. Het MDO en het
  einde van de casus staan uit, zodat de meting niet afbreekt.
- Een ingreep loopt direct, zonder de tijd van de opdracht aan de verpleegkundige of het wachten op een collega. Zo
  telt de vragenlijst ook: vanaf het moment dat de ingreep loopt.
- Bij de vragen over de stolling (B1–B7, B12) valt de geplande escalatie van de nabloeding weg (`naadlijn`): de
  vraag sluit een nieuwe chirurgische bron uit. Bij B8–B11 is de bloeding gestopt door de stolling normaal te zetten.
- Begint na en maximaal na: het moment waarop de verandering 10% en 90% van haar grootste waarde bereikt.
- Een eenheid erytrocyten is 275 mL en een eenheid trombocyten 300 mL (aanname A117).

| Vraag | Doel | Wat het model meet | Informeert |
| --- | --- | --- | --- |
| A1 | kalibratie | Tijd vanaf de start tot de MAP onder 60 | bloeding in het pericard (V2), `peri.*` |
| A2 | toets | Tijd vanaf de start tot de stilstand | bloeding en escalatie, `peri.*`, stilstand |
| A3 | kalibratie | CVD bij MAP 60 | `peri.p0`, `peri.vref_ml_kg` |
| A4 | kalibratie | Hartfrequentie bij MAP 60 | `baro.gain` |
| A5 | kalibratie | Volume in het pericard bij MAP 60 | `peri.*`, pericardvolume bij de start |
| A6 | toets | Hoogste MAP in 30 min na 500 mL kristalloïd bij MAP 60 | vulling bij tamponade |
| A7 | toets | Tijd vanaf de start van die bolus tot MAP onder 50 | vulling bij tamponade, bloeding |
| A8 | kalibratie | Hoogste MAP in 15 min na noradrenaline 0,08 → 0,20 bij MAP 60 | noradrenaline |
| A9 | kalibratie | Extra drainvolume in 10 min na strippen bij MAP 60 (tegen dezelfde run zonder) | `peri.drain_strip_*`, `peri.evac_tau_s` |
| A10 | kalibratie | Tijd van besluit tot open pericard bij resternotomie | `resternotomy.duration_s` |
| A11 | toets | MAP 2 min na het openen bij MAP 50 | herstel na ontlasten |
| A12 | kalibratie | Tijd van besluit tot open borstkas op de OK | `reexpl.open_s` |
| B1 | kalibratie | Drainproductie na 30 min als % van nu, na alleen protamine | `coag.w_heparin`, `bleed.med_max_ml_kg_h` |
| B2 | kalibratie | Idem, na alleen fibrinogeenconcentraat 4 g | `coag.w_fib`, drempels fibrinogeen |
| B3 | kalibratie | Idem, na alleen 1 eenheid trombocyten | `coag.w_plt`, drempels trombocyten |
| B4 | kalibratie | Idem, na alleen temperatuur 36,8 °C | `coag.temp_loss_per_c`, `coag.w_factor` |
| B5 | toets | Drainproductie na 60 min na alles tegelijk | stollingsmodel als geheel |
| B6 | kalibratie | Stijging fibrinogeen 15 min na 4 g | `coag.fib_rise_per_mg_kg` |
| B7 | kalibratie | Stijging trombocyten 1 uur na de start van 1 eenheid | `blood.plt_conc`, `fluid.plt.*` |
| B8 | kalibratie | Stijging Hb 1 uur na de start van 1 eenheid erytrocyten, zonder bloeding | `blood.rbc_hb`, `fluid.ery.*` |
| B9 | kalibratie | Hb aan het eind van 1000 mL kristalloïd in 30 min, zonder bloeding | `fluid.kristalloid.*` |
| B10 | toets | MAP na 1000 mL bloedverlies in 30 min, niets vervangen | circulatie bij bloedverlies |
| B11 | toets | Hartfrequentie in dezelfde situatie | `baro.gain` |
| B12 | kalibratie | Tijd van besluit tot bloeding onder controle bij re-exploratie | `reexpl.duration_s` |

## Waarom deze verdeling

De kalibratievragen gaan elk over één mechanisme of één tijd: de druk-volumerelatie van het pericard, één
stollingsproduct, één proces. De toetsvragen gaan over het beloop dat uit die onderdelen samen volgt: hoe lang tot
een stilstand, wat een bolus bij tamponade doet, wat alle stollingsmaatregelen samen doen, en hoe de circulatie op
bloedverlies reageert. B11 toetst daarbij de baroreflex die met A4 is gekalibreerd, in een andere casus.

## Hoe we vergelijken

1. Per vraag de afwijking z = (model − typisch) / (hoog − laag). Zonder laag en hoog geldt als breedte de helft van
   het typische antwoord (aanname A118). Begint na en maximaal na tellen op dezelfde manier, met een breedte van
   minstens 1 minuut.
2. Kalibratie (ronde 6b): alleen de parameters die bij de kalibratievragen staan, binnen hun registerbereik. We
   minimaliseren de som van z² over de kalibratievragen. Een waarde buiten het bereik alleen met een vastgelegde
   reden, als aanname en open vraag.
3. Toets: met het gekalibreerde model per toetsvraag of de voorspelling tussen laag en hoog valt. De toets is
   geslaagd als dat bij minstens 5 van de 7 toetsvragen zo is.
4. Op toetsvragen wordt niet bijgesteld. Faalt de toets, dan rapporteren we welke vragen en waarom. Een aanpassing
   daarna is een nieuwe kalibratie en vraagt nieuwe toetsvragen.
5. Bij meer clinici telt per waarde de mediaan. Niemand ziet andermans antwoorden of de modelvoorspelling voor het
   eigen invullen af is.
6. De grenzen laag en hoog bepalen in ronde 6b ook de spreiding tussen patiënten in V2 en V7.

## Opnieuw vastgelegd op 28 november 2026 (v2)

**Waarom.** In ronde 6b-A.2 warmt V7 passief op (0,5 °C per uur tot 36,8 °C, aanname A412), zoals het verhaal van de
casus zegt ("opwarmend"). Daardoor verandert wat het model bij de nabloedingsvragen voorspelt. De gebruiker bevestigde
op 28 november 2026 dat de vragenlijst nog niet is uitgezet: niemand heeft hem ingevuld of de voorspelling gezien. Een
nieuwe vastlegging vóór de antwoorden houdt de regel van deze vastlegging intact: voorspellen vóór het invullen.

**Wat er is gecontroleerd.**
- De vragenlijst (`R6-vragen.json`) is niet veranderd: dezelfde vingerafdruk, dezelfde 24 vragen, dezelfde verdeling
  over kalibratie en toets, dezelfde modelbeschrijving per vraag.
- Het protocol is niet veranderd: het model draait de casus zoals de leerling die krijgt. Passief opwarmen telt dus
  mee als deel van het natuurlijke beloop, ook bij een vraag als "alleen protamine". Zo beantwoordt ook een clinicus
  de vraag voor een patiënt die opwarmt.
- Met passief opwarmen uitgezet geeft het huidige model voor alle 24 vragen **exact** de eerste vastlegging. Passief
  opwarmen is dus de enige oorzaak van de verschillen; de andere veranderingen van 6b-A.2 (amiodaron, de reflex bij
  zuigelingen, DDD) komen in V2 en V7 niet voor.
- A1–A12 (tamponade, V2) zijn gelijk. Van de nabloedingsvragen veranderen er **acht** (B1–B5, B7, B10, B11), alle
  klein; drie daarvan zijn toetsvragen (B5, B10, B11). De tabel is gegenereerd uit de twee bestanden met
  `npx vite-node scripts/dev/kalibratie_verschil.ts`. Een test eist dat ze precies de gewijzigde vragen bevat.

| Vraag | Doel | Eerste vastlegging (onafgerond) | v2 (onafgerond) | Verschil (afgerond) | Ook veranderd |
| --- | --- | --- | --- | --- | --- |
| B1 | kalibratie | 86,01701599389563 | 85,48252140705324 | −0,53 % van nu | maximaal_min: 33,77 → 38,27 |
| B2 | kalibratie | 68,43670604803775 | 67,9046905355644 | −0,53 % van nu | – |
| B3 | kalibratie | 81,87896971948754 | 81,30718441966425 | −0,57 % van nu | begin_min: 3,30 → 3,38; maximaal_min: 29,42 → 31,25 |
| B4 | kalibratie | 95,29019957134194 | 95,30658729128993 | +0,0164 % van nu | maximaal_min: 51,10 → 51,12 |
| B5 | toets | 121,79060991776704 | 121,79061157786099 | +0,00000166 mL/u | – |
| B7 | kalibratie | 45,53667254090732 | 45,53529879786909 | −0,0014 ×10⁹/L | – |
| B10 | toets | 56,68884104161045 | 56,667610624730536 | −0,0212 mmHg | – |
| B11 | toets | 120,49007609391226 | 120,52767342329518 | +0,0376 /min | – |

B6, B8, B9 en B12 zijn gelijk. B5 zet de temperatuur zelf op 36,8 °C en verandert pas in de zesde decimaal. Bij
B8–B11 is de stolling normaal gezet, zodat warmte daar bijna niets uitmaakt. Een eerdere versie van deze tabel telde
er zeven: B5 ontbrak, omdat het verschil wegviel in de afronding (review R6b-A.2, B6).

**Wat er met de eerste vastlegging gebeurt.** Het bestand `R6-modelvoorspelling.json` blijft ongewijzigd staan, met
zijn vingerafdruk. In de tabel "Wat vastligt" staat het als vervangen; v2 noemt in zijn velden `vervangt` en `reden`
welke vastlegging hij vervangt en waarom. De vergelijking straks gebruikt alleen v2.

## Opnieuw vastgelegd op 1 december 2026 (v3)

**Waarom.** De gevoeligheidsanalyse van ronde 6b-A.4 (`docs/kalibratie/R6bA4-gevoeligheid.md`) bepaalde per casus
welke registerwaarden het beloop sturen. De gebruiker koos op 1 december 2026 om de vragenlijst daarop aan te passen
(keuze 2b), vóór iemand haar invult. De vragenlijst R6-2 vervangt R6-1; de voorspelling v3 vervangt v2. Beide oude
bestanden blijven ongewijzigd staan.

**Wat er veranderde.**
- De kalibratievragen gaan alleen nog over waarden die het beloop van V2 en V7 bepalen. Een vraag telt pas als haar
  modelantwoord ten minste 10 % verschuift aan een grens van zo'n waarde waarbij de casus niet al voorbij het moment
  van de vraag begint (getoetst in `content/test/r6bA4-vragenlijst.test.ts`). Waar een vraag aantoonbaar op een
  bepalende waarde reageert die ze nog niet noemde, staat die nu in `informeert`.
- Negen kalibratievragen vervallen (A4, A8, A10, B1, B4, B7, B8, B9, B12), één komt erbij (B13: wat één eenheid
  trombocyten scheelt als heparine en fibrinogeen al gecorrigeerd zijn; alleen dan hangt het antwoord in het model af
  van `coag.plt_adequate`).
- De zeven toetsvragen zijn letterlijk gelijk aan R6-1, en hun voorspelling is exact gelijk aan v2: het model is niet
  veranderd. De regel van de toets (5 van 7 tussen laag en hoog) blijft.
- Er zijn nu 9 kalibratievragen (A1, A3, A5, A9 en A12 over V2; B2, B3, B6 en B13 over V7) en 7 toetsvragen.
- R6-2 en v3 zijn tijdens het bouwen één keer opnieuw gemaakt, na de tegenlezing (het eindmoment telt mee in de
  analyse; A12 kwam terug, A4 verviel). Die eerdere versie heeft de branch niet verlaten en niemand heeft haar gezien.

**Hoe opnieuw te maken.** v3 is geschreven met `npx vite-node scripts/dev/kalibratie_voorspel.ts --schrijf`, de tabel
hieronder met `scripts/dev/kalibratie_vragenlijst_verschil.ts`; beide scripts gaan sinds v4 over R6-3 en v4.
Een test eist dat de tabel precies de vragen van R6-2 en de vervallen vragen bevat, met doel en status.

| Vraag | Doel | Status | Wat er veranderde | Voorspelling v3 (onafgerond) |
| --- | --- | --- | --- | --- |
| A1 | kalibratie | gelijk | – | 12,75 |
| A2 | toets | gelijk | – | 23,566666666666666 |
| A3 | kalibratie | gelijk | – | 12,881391239147762 |
| A5 | kalibratie | gelijk | – | 244,39575273792985 |
| A6 | toets | gelijk | – | 60,098543089723265 |
| A7 | toets | gelijk | – | 11 |
| A9 | kalibratie | gewijzigd | informeert: + `peri.vref_ml_kg`, `peri.p0` | 107,75681717105003 |
| A11 | toets | gelijk | – | 69,1854658979501 |
| A12 | kalibratie | gelijk | – | 10 |
| B2 | kalibratie | gewijzigd | informeert: + `bleed.med_max_ml_kg_h` | 67,9046905355644 |
| B3 | kalibratie | gewijzigd | informeert: + `coag.w_fib` | 81,30718441966425 |
| B5 | toets | gelijk | – | 121,79061157786099 |
| B6 | kalibratie | gelijk | – | 0,7547999999999999 |
| B13 | kalibratie | nieuw | nieuwe vraag | -48,52943328243532 |
| B10 | toets | gelijk | – | 56,667610624730536 |
| B11 | toets | gelijk | – | 120,52767342329518 |
| A4 | kalibratie | vervallen | antwoord reageert op geen bepalende waarde | – |
| A8 | kalibratie | vervallen | antwoord reageert op geen bepalende waarde | – |
| A10 | kalibratie | vervallen | antwoord reageert op geen bepalende waarde | – |
| B1 | kalibratie | vervallen | antwoord reageert op geen bepalende waarde | – |
| B4 | kalibratie | vervallen | antwoord reageert op geen bepalende waarde | – |
| B7 | kalibratie | vervallen | antwoord reageert op geen bepalende waarde | – |
| B8 | kalibratie | vervallen | antwoord reageert op geen bepalende waarde | – |
| B9 | kalibratie | vervallen | antwoord reageert op geen bepalende waarde | – |
| B12 | kalibratie | vervallen | antwoord reageert op geen bepalende waarde | – |

## Opnieuw vastgelegd op 3 december 2026 (v4)

**Waarom.** De review van ronde 6b-A.4 (issue #47) vond twee fouten in de gevoeligheidsanalyse. Een grens die het
model weigerde, verborg het effect aan de andere grens (B1); en combinaties waarin een kritische stollingsdrempel niet
onder de adequate lag, telden mee (B2). Na het herstel zijn de gekozen waarden van V2 en V7 anders: in V2 komt
`hemo.msfp0` erbij, in V7 vallen `coag.plt_crit` en `coag.fib_crit` weg en komen `order.delay_blood_plt_s` en
`coag.fib_adequate` erbij. Ook telt een vraag nu op elk antwoord dat de vergelijking weegt, dus ook op begint na en
maximaal na (B5, A481). De gebruiker koos op 3 december 2026 voor een nieuwe vragenlijst R6-3 met vastlegging v4,
vóór iemand R6-2 heeft ingevuld. R6-2 en v3 blijven ongewijzigd staan.

**Wat er veranderde.**
- `hemo.msfp0` staat in `informeert` van A1, A3, A5 en A9; hun modelantwoord verschuift aan de geldige bovengrens met
  +55 %, +36 %, +17 % en +13 %.
- B1 (alleen protamine) en B4 (alleen opwarmen) komen terug uit R6-1: hun "maximaal na" verschuift met 30 % en 10 % aan
  een grens van `bleed.med_max_ml_kg_h` (B1 ook 37 % bij `coag.w_fib`). Hun voorspelling is exact die van v2.
- Nieuw is B14: hoeveel minuten van het besluit tot een eenheid trombocyten bij het bed loopt. Het model geeft de
  eenheid als opdracht via de bloedbank en de verpleegkundige, en meet de tijd tot ze start (15 minuten; 10 en 30 aan
  de grenzen van `order.delay_blood_plt_s`). Anders dan bij de andere vragen telt de tijd hier vanaf het besluit, zoals
  bij A12.
- De toetsvragen en hun voorspelling zijn gelijk aan v2 en v3: het model is niet veranderd.
- Er zijn nu 12 kalibratievragen (A1, A3, A5, A9 en A12 over V2; B1, B2, B3, B4, B6, B13 en B14 over V7) en 7
  toetsvragen.

**Hoe opnieuw te maken.** `npx vite-node scripts/dev/kalibratie_voorspel.ts --schrijf` schrijft v4 (en overschrijft
nooit een bestaand bestand); de tabel hieronder, het verschil tussen R6-2 en R6-3, komt uit
`npx vite-node scripts/dev/kalibratie_vragenlijst_verschil.ts`. Een test eist dat de tabel precies de vragen van R6-3
en de vervallen vragen bevat, met doel en status.

| Vraag | Doel | Status | Wat er veranderde | Voorspelling v4 (onafgerond) |
| --- | --- | --- | --- | --- |
| A1 | kalibratie | gewijzigd | informeert: + `hemo.msfp0` | 12,75 |
| A2 | toets | gelijk | – | 23,566666666666666 |
| A3 | kalibratie | gewijzigd | informeert: + `hemo.msfp0` | 12,881391239147762 |
| A5 | kalibratie | gewijzigd | informeert: + `hemo.msfp0` | 244,39575273792985 |
| A6 | toets | gelijk | – | 60,098543089723265 |
| A7 | toets | gelijk | – | 11 |
| A9 | kalibratie | gewijzigd | informeert: + `hemo.msfp0` | 107,75681717105003 |
| A11 | toets | gelijk | – | 69,1854658979501 |
| A12 | kalibratie | gelijk | – | 10 |
| B1 | kalibratie | nieuw | terug uit R6-1; informeert: + `coag.w_fib` | 85,48252140705324 |
| B2 | kalibratie | gelijk | – | 67,9046905355644 |
| B3 | kalibratie | gelijk | – | 81,30718441966425 |
| B4 | kalibratie | nieuw | terug uit R6-1; informeert: + `bleed.med_max_ml_kg_h` | 95,30658729128993 |
| B5 | toets | gelijk | – | 121,79061157786099 |
| B6 | kalibratie | gelijk | – | 0,7547999999999999 |
| B13 | kalibratie | gelijk | – | -48,52943328243532 |
| B14 | kalibratie | nieuw | nieuwe vraag | 15,016666666666667 |
| B10 | toets | gelijk | – | 56,667610624730536 |
| B11 | toets | gelijk | – | 120,52767342329518 |
