# Ronde 17.3a, meting: een 12-afleidingen-ECG uit de toestand van de engine

Een meting met een prototype, geen productcode. Staat los van `packages/` en `apps/`; de engine is niet aangeraakt.
Trainingssimulatie, geen klinisch hulpmiddel: alle getallen hieronder zijn placeholders, eigen modelkeuzes, **geen bron
gecontroleerd**. Er bestaan gepubliceerde modellen van dit type (dipool met een som van golfjes per slag); ik heb er
geen nagelezen, dus er staat geen bronvermelding.

| Bestand | Wat | Hoe |
| --- | --- | --- |
| `model.ts` | Het voorstel: hartvector uit golfjes, slagenrooster, projectie op twaalf afleidingen | – |
| `register.ts` | Alle waarden die het model gebruikt, als voorstel voor het register, en de casuseigenschappen | – |
| `meten.ts` | Wat een lezer uit de twaalf bemonsterde afleidingen meet; kent toestand, parameters en rooster niet | – |
| `casussen.ts`, `toestanden.ts` | De toestanden van de engine per casus (t = 0, eerste ritmeomslag, K6 gepacet) | `npx vite-node scripts/dev/r17_3_ecg/toestanden.ts` |
| `proef.ts` | Tekent, meet en vergelijkt; PASS/FAIL per moment, foutcode 1 bij een FAIL | `npx vite-node scripts/dev/r17_3_ecg/proef.ts [alles]` |
| | Mutatieproeven: één foute invoer per proef, foutcode 1 als de controle groen blijft | `npx vite-node scripts/dev/r17_3_ecg/proef.ts mutatie [alles]` |
| | Twee keer tekenen bit voor bit gelijk; AF met 20 andere zaden | `npx vite-node scripts/dev/r17_3_ecg/proef.ts determinisme` |
| `svg.ts` | ECG-papier: 3×4 afleidingen van 2,5 s plus ritmestrook II van 10 s | schrijft `.werk/r17_3_ecg/<casus>-<moment>.svg` |

Alles draait vanuit de projectmap, in enkele seconden per commando. `alles` toont elke controle met gemeten en
verwachte waarde.

## 1. Modelvoorstel

**Eén hartvector, twaalf projecties.** Het hart is één dipool H(t) in mV (x naar links, y naar de voeten, z naar het
borstbeen). Een afleiding is het inproduct van H met haar afleidingsvector: de driehoek van Einthoven voor I en II,
III = II − I, aVR, aVL en aVF volgens Goldberger, en zes richtingen in het horizontale vlak voor V1–V6 met één
versterkingsfactor. Daardoor kloppen de twaalf afleidingen altijd onderling (wet van Einthoven, één vector voor de
borstwand), ook bij een vorm die nog niemand heeft bedacht.

**Een slag is een som van golfjes met een richting.** Elk golfje is een Hann-venster (begin en eind exact nul, helling
nul aan de randen) maal een vaste vector:

- P-top: twee golfjes, rechterboezem naar voren en linkerboezem naar achteren (bifasisch in V1, positief in II).
- QRS bij normale geleiding: septum (klein, naar rechtsvoor), hoofdvector, basis (klein, naar rechtsachter-boven).
  Rechterbundeltakblok voegt een late, trage vector naar rechtsvoor toe en maakt het complex breder; een oud infarct
  voegt een vroege vector toe die van het litteken af wijst (voorwand: naar achteren; onderwand: omhoog).
- De richting van de hoofdvector wordt **opgelost** (gesloten formule in `solveMain`) zodat het netto QRS-oppervlak
  exact langs de registeras wijst. De as in het register is dus de as die een ECG-apparaat zou afdrukken, wat de
  bijkomende vectoren ook doen.
- Slag met ventriculaire oorsprong (escaperitme, gepacete kamer, VT): één brede hoofdvector met een late dwarsvector,
  eigen as per oorsprong, discordante T.
- T-top: Hann op een vervormde tijdas (trage opgang, snellere afdaling). Het einde volgt √RR: een tekenconventie, geen
  QT-model.
- ST bij ischemie: een ST-vector naar aVR (daling in I, II, V4–V6, stijging in aVR en V1), bereikt aan het eind van
  het QRS en uitlopend in de T. Alleen op supraventriculair geleide slagen, zoals de monitor nu doet.
- AF: fibrillatiegolven als vijf sinussen met gezaaide frequentie, fase en richting; RR gelijkmatig gespreid tussen de
  registergrenzen. VF: hetzelfde met eigen band en een traag wisselende sterkte. Pacemakerspike: blokje van 4 ms.

**Welke slag wanneer** (`schedule`) volgt regel voor regel de monitor (`SignalGenerator.startBeat` en
`advanceAtria`): P gekoppeld bij sinus en PEA, geen P bij AF en VT, losse P-toppen op de boezemfrequentie bij AV-blok
en JET, spikes en AV-tijd per pacingmodus. In de bouw hoort dit rooster op één plek te staan, gedeeld met de monitor.

**Invoer.** Uit de engine alleen wat een ECG-uitslag nu al bewaart (`LabResult['ecg']`: ritme, frequentie,
boezemfrequentie, paced, pacing, pacedAtria, pacingBlock, ischemie, cpr). Uit het register de vormwaarden per
populatie (§3). Uit de casus drie eigenschappen als registeroverride in `patient.baseline` (dat is al
`z.record(z.number())`, dus geen schemawijziging): frontale as, rechterbundeltakblok 0/1, oud infarct 0/1 per plek.

**Determinisme.** `ecg12(invoer, parameters, zaad)` is een zuivere functie: geen `Math.random`, geen klok, geen ruis.
Het zaad is `deriveSeed(zaad van de run, 'ecg12:' + id van de uitslag)`; de beginfase, de AF-intervallen, de
fibrillatiegolven en de fase van losse P-toppen hebben elk een eigen afgeleide stroom (`Rng` van de engine). Er wordt
**geen trekking van de engine verbruikt**, dus uitkomsthash, vingerafdruk en runlog veranderen niet, en het ECG is uit
de bewaarde uitslag opnieuw te tekenen zonder een nieuw veld.

**Bewust niet.** QT als uitkomst, elektrolyten, voltages (hypertrofie, P mitrale), regionale ischemie (de engine kent
één getal, geen stroomgebied), linkerbundeltakblok, extrasystolen, polymorfe VT, secundaire ST-T-afwijkingen bij
bundeltakblok, ademhalingsvariatie, ruis en basislijnzwerven. In het prototype ontbreken ook het compressieartefact en
de pacemaker-Wenckebach en 2:1 (`schedule` weigert die invoer); in de bouw komen ze uit het gedeelde slagenrooster.
Het ECG-papier moet zeggen wat niet gemodelleerd is (nu in de voetregel van de SVG).

**Kalium (17.3c).** Tussen register en golfjes komt één stap `vormAanpassing(parameters, toestand)` die een aangepaste
kopie van de vormwaarden teruggeeft. Een kaliumingang schaalt daar T-amplitude en T-breedte (spitse T), P-amplitude,
PR en QRS-duur; de golfjes, de projectie en de controles blijven gelijk. De controle krijgt er per waarde een meting
bij (T-hoogte, QRS-breedte).

**Waar het in de bouw komt.** `packages/physio-engine/src/ecg12.ts` (zonder DOM, met `readEcgParams(values)`), het
register in een nieuw `packages/parameters/data/ecg.json`, het tekenen in `apps/web/src/icu/`. De bestaande strook in
de uitslag komt dan uit dezelfde functie (afleiding II), anders staan er twee verschillende II's van dezelfde uitslag
op het scherm. De monitor kan zijn eigen II houden tot het UI-spoor hem omzet.

## 2. Uitslag van de proef

Elf casussen, patiënt 0, zonder behandeling: t = 0 en de eerste ritmeomslag (V7 slaat binnen 1800 s niet om). Plus K6
met DDD en VVI, en vier synthetische toestanden voor regels die de casussen zo niet bereiken. De kolom "gemeten" komt
uit de twaalf signalen zelf.

| Casus | Moment | Toestand van het model | Casusprofiel | Gemeten uit de twaalf afleidingen | Uitslag |
| --- | --- | --- | --- | --- | --- |
| V1 | start | sinus, 86/min, t = 0 s | as 50° | 86/min, RR-var. 0 %, QRS 86 ms, as 50°, gekoppeld, 1 per QRS, PR 152 ms | PASS |
| V1 | omslag | pea, 107/min, ischemie, t = 1444 s | as 50° | 107/min, RR-var. 0 %, QRS 88 ms, as 51°, gekoppeld, 1 per QRS, PR 150 ms, ST II -0.15 mV | PASS |
| V2 | start | sinus, 92/min, t = 0 s | as 50° | 92/min, RR-var. 0 %, QRS 86 ms, as 50°, gekoppeld, 1 per QRS, PR 152 ms | PASS |
| V2 | omslag | pea, 122/min, ischemie, t = 1414 s | as 50° | 122/min, RR-var. 0 %, QRS 86 ms, as 51°, gekoppeld, 1 per QRS, PR 152 ms, ST II -0.15 mV | PASS |
| V3 | start | sinus, 96/min, t = 0 s | as 50° | 96/min, RR-var. 0 %, QRS 88 ms, as 50°, gekoppeld, 1 per QRS, PR 150 ms | PASS |
| V3 | omslag | vf, 120/min, t = 671 s | as 50° | chaotisch | PASS |
| V4 | start | sinus, 92/min, t = 0 s | as 50° | 92/min, RR-var. 0 %, QRS 86 ms, as 50°, gekoppeld, 1 per QRS, PR 152 ms | PASS |
| V4 | omslag | vt, 185/min, boezems 115, t = 1141 s | as 50° | 185/min, RR-var. 0 %, QRS 156 ms, as -80°, geen P-toppen | PASS |
| V5 | start | sinus, 88/min, t = 0 s | as 50° | 88/min, RR-var. 0 %, QRS 86 ms, as 50°, gekoppeld, 1 per QRS, PR 152 ms | PASS |
| V5 | omslag | af, 176/min, t = 41 s | as 50° | 177/min, RR-var. 22 %, QRS 90 ms, as 49°, fibrillatiegolven (483/min) | PASS |
| V6 | start | sinus, 96/min, t = 0 s | as 50° | 96/min, RR-var. 0 %, QRS 88 ms, as 50°, gekoppeld, 1 per QRS, PR 150 ms | PASS |
| V6 | omslag | pea, 106/min, ischemie, t = 1140 s | as 50° | 106/min, RR-var. 0 %, QRS 88 ms, as 51°, gekoppeld, 1 per QRS, PR 150 ms, ST II -0.15 mV | PASS |
| V7 | start | sinus, 98/min, t = 0 s | as 50° | 98/min, RR-var. 0 %, QRS 86 ms, as 50°, gekoppeld, 1 per QRS, PR 152 ms | PASS |
| V8 | start | sinus, 84/min, t = 0 s | as 50°, oud voorwandinfarct | 84/min, RR-var. 0 %, QRS 86 ms, as 50°, gekoppeld, 1 per QRS, PR 152 ms | PASS |
| V8 | omslag | vf, 0/min, t = 41 s | as 50°, oud voorwandinfarct | chaotisch | PASS |
| K1 | start | sinus, 145/min, t = 0 s | as 65° | 145/min, RR-var. 0 %, QRS 58 ms, as 65°, gekoppeld, 1 per QRS, PR 92 ms | PASS |
| K1 | omslag | pea, 86/min, ischemie, t = 532 s | as 65° | 86/min, RR-var. 0 %, QRS 58 ms, as 67°, gekoppeld, 1 per QRS, PR 94 ms, ST II -0.15 mV | PASS |
| K6 | start | sinus, 138/min, t = 0 s | as 65° | 138/min, RR-var. 0 %, QRS 58 ms, as 65°, gekoppeld, 1 per QRS, PR 94 ms | PASS |
| K6 | omslag | avb3, 69/min, boezems 138, t = 46 s | as 65° | 69/min, RR-var. 0 %, QRS 116 ms, as 100°, los, 138/min, verloop 32 ms | PASS, let op |
| K7 | start | sinus, 145/min, t = 0 s | as 65°, RBTB | 145/min, RR-var. 0 %, QRS 106 ms, as 65°, gekoppeld, 1 per QRS, PR 92 ms | PASS |
| K7 | omslag | jet, 205/min, boezems 145, t = 41 s | as 65°, RBTB | 205/min, RR-var. 1 %, QRS 106 ms, as 65°, los, 146/min, verloop 411 ms | PASS |
| K6 | DDD | avb3, 150/min, boezems 136, DDD (boezems gepacet), t = 76 s | as 65° | 150/min, RR-var. 0 %, QRS 114 ms, as -70°, geen P-toppen; spikes A+V | PASS |
| K6 | VVI | avb3, 120/min, boezems 154, VVI, t = 76 s | as 65° | 120/min, RR-var. 0 %, QRS 116 ms, as -70°, los, 154/min, verloop 390 ms, spikes V | PASS |
| S1 | asystolie | asystole, 0/min | as 50° | vlak | PASS |
| S2 | AAI | sinus, 100/min, AAI (boezems gepacet) | as 50° | 100/min, RR-var. 0 %, QRS 86 ms, as 50°, gekoppeld, 1 per QRS, PR 152 ms; spikes A | PASS |
| S3 | DDD volgt | avb3, 140/min, DDD | as 65° | 140/min, RR-var. 0 %, QRS 116 ms, as -70°, geen P-toppen, spikes V | PASS, let op |
| S4 | onderwand | sinus, 80/min, ischemie | as 10°, oud onderwandinfarct | 80/min, RR-var. 0 %, QRS 88 ms, as 9°, gekoppeld, 1 per QRS, PR 150 ms, ST II -0.15 mV | PASS |

27 momenten, 27 PASS, foutcode 0. Elke rij doorloopt: Einthoven, activiteit, frequentie (uit acht afleidingen en
apart uit II), regelmaat, boezems, pacemakerspikes, QRS-breedte, frontale as (netto oppervlak in I en aVF),
horizontale richting en samenhang van V1–V6, ST per afleiding, rechterbundeltakblok, Q-golven.

**Let op 1, K6 bij de omslag.** De kamer loopt op 68,7/min en de boezems op 138,0/min: verhouding 2,008. De P-toppen
schuiven in 10 s maar 32 ms tegen het QRS. Het ECG is trouw aan de toestand, maar leest als een 2:1-blok en niet als
een totaal AV-blok. Dat komt uit de engine (`rhythm.avb_escape_rate` 65 × √middeleffect tegen `hemo.hr0` 138), niet
uit het ECG-model. Met VVI 120 (verhouding 1,28) is de dissociatie wel duidelijk.

**Let op 2, P in de T.** Bij DDD die de boezems volgt op 140/min valt de P-top in de T-top; de meting ziet hem niet
apart. De controle rekent dat vooraf uit de parameters uit en eist de koppeling alleen als de P vrij ligt.

### Mutatieproeven

Telkens één foute invoer bij verder dezelfde verwachting; de controle moet rood worden.

| Mutatie | Op | Rood geworden | Verwacht rood | Uitslag |
| --- | --- | --- | --- | --- |
| as 40° verdraaid | V1 start | frontale as, horizontale richting | frontale as | rood, zoals bedoeld |
| armelektroden verwisseld | V1 start | frontale as | frontale as | rood, zoals bedoeld |
| V1 aan de verkeerde kant (azimut gespiegeld) | V1 start | borstwand samenhangend | borstwand samenhangend | rood, zoals bedoeld |
| aVF met het verkeerde teken | V1 start | Einthoven, frontale as, Q-golven | Einthoven, frontale as | rood, zoals bedoeld |
| frequentie 10 % te hoog | K1 start | frequentie | frequentie | rood, zoals bedoeld |
| AF getekend als sinusritme | V5 omslag | regelmaat, boezems | regelmaat, boezems | rood, zoals bedoeld |
| AF met regelmatige RR | V5 omslag | regelmaat | regelmaat | rood, zoals bedoeld |
| sinusritme zonder P-top | K7 start | boezems | boezems | rood, zoals bedoeld |
| JET met gekoppelde P-top (als sinus getekend) | K7 omslag | boezems | boezems | rood, zoals bedoeld |
| AV-blok: boezems op de verkeerde frequentie | K6 omslag | boezems | boezems | rood, zoals bedoeld |
| AV-blok: P-toppen vast aan het QRS (2 per slag) | K6 omslag | boezems | boezems | rood, zoals bedoeld |
| escaperitme smal getekend | K6 omslag | QRS-breedte | QRS-breedte | rood, zoals bedoeld |
| ischemie niet getekend | K1 omslag | ST | ST | rood, zoals bedoeld |
| ST-vector omgekeerd (stijging in II) | V1 omslag | ST | ST | rood, zoals bedoeld |
| Fallot zonder rechterbundeltakblok | K7 start | QRS-breedte, rechterbundeltakblok | QRS-breedte, rechterbundeltakblok | rood, zoals bedoeld |
| oud infarct niet getekend | V8 start | Q-golven | Q-golven | rood, zoals bedoeld |
| oud infarct op de verkeerde plek (onderwand) | V8 start | Q-golven | Q-golven | rood, zoals bedoeld |
| VF getekend als VT | V8 omslag | activiteit | activiteit | rood, zoals bedoeld |
| VT getekend als VF | V4 omslag | activiteit | activiteit | rood, zoals bedoeld |
| DDD zonder kamerspike | K6 DDD | pacemaker, frontale as, horizontale richting | pacemaker | rood, zoals bedoeld |
| VVI zonder losse P-toppen | K6 VVI | boezems | boezems | rood, zoals bedoeld |

21 van 21 rood, foutcode 0. Determinisme: 23 momenten twee keer getekend, bit voor bit gelijk; AF met een ander zaad
geeft een andere strook; AF met 20 andere zaden 20/20 PASS.

### Wat onderweg fout ging (en wat het leerde)

- VT: gemeten as −91° tegen −80°. De dwarsvector verplaatste het netto oppervlak; nu wordt ook daar de hoofdvector
  opgelost.
- JET: boezemfrequentie 72 in plaats van 145. De autocorrelatie koos het dubbele interval; nu de kortste piek die
  70 % van de hoogste haalt.
- VVI: frequentie uit II 113 tegen 120. Met een gepacete as van −30° is II iso-elektrisch en zijn de P-toppen groter
  dan het QRS. De as van de gepacete slag staat nu op −70°, en de controle gebruikt II alleen als het QRS daar
  minstens 0,25 mV is. Dit blijft een eis aan de registerwaarden: de ritmestrook II moet de slagen tonen.
- Onderwandinfarct: Q alleen in III. De vroege vector was te klein en te kort (nu 0,5 en 60 ms).
- AF met andere zaden: 15/20. De ST-meting ruist bij AF met de fibrillatiegolven mee (tolerantie nu afhankelijk van
  hun grootte en het aantal slagen), en fibrillatie wordt herkend aan een gevulde basislijn in plaats van aan één
  autocorrelatiepiek.

## 3. Voorgestelde registerwaarden

Allemaal `placeholder`, bron "aanname bouwer ronde 17.3a", vertrouwen laag. Alleen rijen voor de twee populaties van
de casussen; neonaat, kind en adolescent hebben eigen rijen nodig. Bereiken moet een expert geven.

| Voorgesteld registerid | Omschrijving | Eenheid | Volwassene | Zuigeling |
| --- | --- | --- | --- | --- |
| `ecg.p.dur_ms` | Duur van de P-top | ms | 100 | 70 |
| `ecg.pr_ms` | PR-interval (begin P tot begin QRS) bij normale AV-geleiding | ms | 160 | 100 |
| `ecg.qrs.dur_ms` | QRS-duur bij normale geleiding | ms | 90 | 60 |
| `ecg.qt.draw_coeff` | Tekenconventie: einde T = coëfficiënt × √RR na begin QRS (QT is geen modeluitkomst) | s/√s | 0.4 | 0.4 |
| `ecg.qrs.axis_frontal_deg` | Frontale as van het netto QRS-oppervlak bij supraventriculaire geleiding | ° | 50 | 65 |
| `ecg.qrs.anterior_deg` | Helling van het netto QRS-oppervlak uit het frontale vlak (rechterkamerdominantie bij zuigelingen: naar voren) | ° | -20 | 15 |
| `ecg.p.axis_frontal_deg` | Frontale as van de P-top (sinusknoop) | ° | 55 | 55 |
| `ecg.t.axis_frontal_deg` | Frontale as van de T-top | ° | 45 | 45 |
| `ecg.t.anterior_deg` | Helling van de T-vector uit het frontale vlak (zuigeling: negatieve T in V1–V3) | ° | 25 | -35 |
| `ecg.qrs.amp_mv` | Top van de hoofdvector van het QRS-complex | mV | 1.2 | 1.5 |
| `ecg.p.amp_mv` | Top van de P-vector | mV | 0.15 | 0.15 |
| `ecg.t.amp_rel` | Top van de T-vector als fractie van de QRS-hoofdvector | – | 0.3 | 0.3 |
| `ecg.cond.rbbb` | Rechterbundeltakblok aanwezig (0/1), casuseigenschap | – | 0 | 0 |
| `ecg.rbbb.dur_ms` | QRS-duur bij rechterbundeltakblok | ms | 140 | 110 |
| `ecg.rbbb.terminal_rel` | Top van de late vector naar rechtsvoor bij rechterbundeltakblok, als fractie van de hoofdvector | – | 0.35 | 0.35 |
| `ecg.infarct.anterior` | Oud voorwandinfarct met Q-golven (0/1), casuseigenschap | – | 0 | 0 |
| `ecg.infarct.inferior` | Oud onderwandinfarct met Q-golven (0/1), casuseigenschap | – | 0 | 0 |
| `ecg.infarct.q_rel` | Top van de vroege vector weg van het infarct, als fractie van de hoofdvector | – | 0.5 | 0.5 |
| `ecg.infarct.q_ms` | Duur van de vroege vector weg van het infarct | ms | 60 | 60 |
| `ecg.vent.dur_ms` | QRS-duur van een slag met ventriculaire oorsprong | ms | 160 | 120 |
| `ecg.vent.amp_rel` | Top van de hoofdvector van een ventriculaire slag, als fractie van de normale | – | 1.2 | 1.2 |
| `ecg.vent.t_rel` | Top van de (discordante) T-vector van een ventriculaire slag, als fractie van zijn hoofdvector | – | 0.35 | 0.35 |
| `ecg.escape.axis_frontal_deg` | Frontale as van het ventriculaire escaperitme bij compleet AV-blok | ° | 100 | 100 |
| `ecg.escape.anterior_deg` | Helling uit het frontale vlak van het escaperitme | ° | 30 | 30 |
| `ecg.paced.axis_frontal_deg` | Frontale as van de gepacete kamerslag (epicardiale draden op de rechterkamer) | ° | -70 | -70 |
| `ecg.paced.anterior_deg` | Helling uit het frontale vlak van de gepacete kamerslag | ° | -45 | -45 |
| `ecg.vt.axis_frontal_deg` | Frontale as van de monomorfe VT | ° | -80 | -80 |
| `ecg.vt.anterior_deg` | Helling uit het frontale vlak van de VT | ° | 30 | 30 |
| `ecg.st.ischemia_mv` | Grootte van de ST-vector bij ischemie (vervangt ST_ISCHEMIA_MV van de monitor) | mV | 0.17 | 0.17 |
| `ecg.st.axis_frontal_deg` | Frontale richting van de ST-vector bij diffuse ischemie (naar aVR) | ° | -150 | -150 |
| `ecg.st.anterior_deg` | Helling uit het frontale vlak van de ST-vector | ° | 0 | 0 |
| `ecg.af.rr_low` | Kortste RR-interval bij AF als fractie van het gemiddelde (monitor: 0,65) | – | 0.65 | 0.65 |
| `ecg.af.rr_high` | Langste RR-interval bij AF als fractie van het gemiddelde (monitor: 1,35) | – | 1.35 | 1.35 |
| `ecg.af.f_amp_mv` | Grootte van de fibrillatiegolven | mV | 0.08 | 0.08 |
| `ecg.af.f_low_hz` | Laagste frequentie van de fibrillatiegolven | Hz | 5 | 5 |
| `ecg.af.f_high_hz` | Hoogste frequentie van de fibrillatiegolven | Hz | 8 | 8 |
| `ecg.vf.amp_mv` | Grootte van grof ventrikelfibrilleren | mV | 0.5 | 0.5 |
| `ecg.vf.low_hz` | Laagste frequentie van het ventrikelfibrilleren | Hz | 3.9 | 3.9 |
| `ecg.vf.high_hz` | Hoogste frequentie van het ventrikelfibrilleren | Hz | 6.7 | 6.7 |
| `ecg.lead.v1_azimuth_deg` | Richting van afleiding V1 in het horizontale vlak | ° | 120 | 120 |
| `ecg.lead.v2_azimuth_deg` | Richting van afleiding V2 | ° | 90 | 90 |
| `ecg.lead.v3_azimuth_deg` | Richting van afleiding V3 | ° | 75 | 75 |
| `ecg.lead.v4_azimuth_deg` | Richting van afleiding V4 | ° | 60 | 60 |
| `ecg.lead.v5_azimuth_deg` | Richting van afleiding V5 | ° | 30 | 30 |
| `ecg.lead.v6_azimuth_deg` | Richting van afleiding V6 | ° | 0 | 0 |
| `ecg.lead.precordial_gain` | Versterking van de borstwandafleidingen ten opzichte van de extremiteitsafleidingen (nabijheid) | – | 1.5 | 1.5 |
| `ecg.pace.spike_mv` | Grootte van de pacemakerspike | mV | 1.2 | 1.2 |
| `ecg.pace.spike_ms` | Breedte van de pacemakerspike op het geprinte ECG (500 Hz) | ms | 4 | 4 |
| `ecg.pace.av_ms` | AV-tijd tussen boezem- en kamerspike bij sequentieel pacen (monitor: tekenconventie PACE_AV) | ms | 140 | 140 |

Casuseigenschappen in het prototype (aanname, de casustekst zegt het niet): K7 `ecg.cond.rbbb` = 1; V8
`ecg.infarct.anterior` = 1. K1 en K6 houden de waarden van de zuigeling.

## 4. Voorgestelde acceptatiecriteria voor 17.3a

| Nr | Criterium | Test |
| --- | --- | --- |
| C1 | De twaalf afleidingen zijn onderling consistent: I + III = II en aVR + aVL + aVF = 0 op elk monster (≤ 1e-9 mV); V1–V6 passen op één horizontale vector (afwijking ≤ 10 %) | Vitest op `ecg12`, elke casus op t = 0 en bij de omslag |
| C2 | Frequentie uit de signalen = frequentie van de uitslag ± 2 % (AF: ± 3 standaardfouten); II geeft hetzelfde zodra het QRS in II ≥ 0,25 mV is | idem |
| C3 | RR-variatie ≤ 2 % bij elk ritme behalve AF; bij AF ≥ 10 %, ook met 20 andere zaden | idem |
| C4 | Boezems: sinus en PEA gekoppeld, 1 per QRS, PR ± 20 ms; AF fibrillatiegolven zonder P; AV-blok en JET los op de boezemfrequentie ± 3 %; VT geen P | idem |
| C5 | QRS-breedte ± 12 ms van de registerwaarde voor de geleiding van die slag (normaal, RBTB, ventriculair) | idem |
| C6 | Frontale as uit het netto oppervlak in I en aVF ± 8° van de registeras; horizontale richting ± 10° | idem |
| C7 | Ischemie boven de drempel: ST in elke afleiding ± 0,03 mV van de projectie van de ST-vector (daling in II, stijging in aVR); zonder ischemie ± 0,03 mV van nul | idem |
| C8 | Pacing: spikes A, V of A+V volgens modus en `pacedAtria`; gepacete kamer breed met eigen as | Vitest, K6 met AAI, VVI, DDD, plus Wenckebach en 2:1 |
| C9 | Casuseigenschappen zichtbaar: RBTB geeft late R in V1 en late S in I; oud infarct geeft Q ≥ 30 ms in ≥ 2 afleidingen van zijn gebied en niet daarbuiten | Vitest op K7 en V8 |
| C10 | Mutaties worden rood: elke rij van de mutatietabel hierboven als test | Vitest (`it.each`) |
| C11 | Naspeelbaar: dezelfde uitslag geeft bit voor bit hetzelfde ECG; de referentie van N1 (`r17_1_referentie.ts --controle`) blijft gelijk; geen nieuw veld in runlog, replay of export | Vitest plus de referentiecontrole |
| C12 | De ritmestrook II in de uitslag en de II van het 12-afleidingen-ECG zijn hetzelfde signaal; de bestaande tests C4 (`results.test.ts`) en `strip-ddd*.test.ts` blijven groen of worden met reden herschreven | Vitest in `apps/web` |
| C13 | Geen klinisch getal in code: elke vormwaarde komt uit het register, alles `placeholder` | ESLint `no-magic-numbers`, registertest |
| C14 | Eerlijk labelen: het ECG-scherm zegt dat QT, elektrolyten, voltages en regionale ischemie niet gemodelleerd zijn, en bij P in de T dat de koppeling niet te zien is; "Trainingssimulatie" blijft zichtbaar | end-to-end op de build |
| C15 | Elke casus toont op het 12-afleidingen-ECG het ritme dat de casus wil leren: de dissociatie bij K6 is in 10 s zichtbaar (verloop van de P tegen het QRS ≥ 80 ms, of een bewuste keuze dat 2:1 het beeld is) | Vitest op K6, na het besluit over "let op 1" |

De drempels in C1–C9 zijn die van `proef.ts`; ze zijn testconventies en geen klinische normen.

## 5. Open vragen

Voor de bouwsessie en de gebruiker:

1. K6 leest bij de omslag als 2:1-blok (let op 1). Kiezen: de casus een eigen escapefrequentie geven, het zo laten en
   het in de debrief zeggen, of het aan de cardioloog voorleggen.
2. De opdracht noemde K1 "na AVSD/VSD-correctie"; de casus zegt perimembraneus VSD met trisomie 21. Bij een AVSD hoort
   een andere as. Het prototype volgt de casustekst.
3. Graduele ST (groter bij meer ischemie) vraagt het getal `ischemia` in de uitslag: een nieuw veld in `LabResult.ecg`.
   Het prototype gebruikt de bestaande ja/nee.
4. Of de monitor in 17.3a al op hetzelfde model overgaat (UI-spoor) of later.

Voor een cardioloog of kindercardioloog:

5. Normaalwaarden per leeftijd voor as, PR, QRS-duur en de richting van T in V1–V3 (zuigeling van 5–7 maanden,
   volwassene), en de bereiken daarbij.
6. K7 na correctie van Fallot met transannulaire patch: rechterbundeltakblok als standaardbeeld? Welke as en
   QRS-duur? En bij JET: zijn losse P-toppen het juiste beeld, of vaker retrograde P na elk QRS?
7. K6 en K1 na patchsluiting van een perimembraneus VSD via het rechteratrium: rechterbundeltakblok of normaal QRS?
   K1 met pulmonale hypertensie: rechter-as en rechterkamerbelasting tonen?
8. K6, totaal AV-blok na chirurgie: escaperitme breed (ventriculair, zoals de monitor nu tekent) of smal
   (junctioneel)? Welke frequentie en as zijn geloofwaardig?
9. V8, infarct in 2023: welke plek (voorwand, onderwand), en horen daar na CABG nog Q-golven bij?
10. Epicardiale draden op de rechterkamer: welke as en vorm heeft de gepacete slag, en hoe groot zijn de spikes bij
    bipolaire tijdelijke draden?
11. Diffuse ischemie bij lage output: is ST-daling met stijging in aVR het juiste beeld, en hoe groot? Hoort bij de
    V-casussen na CABG eerder regionale ST-elevatie (graftprobleem)?
12. VT bij V4: welke vorm (as, beeld in V1) past bij deze patiënt? PEA: hoort het complex breder en trager te worden?
13. Hoe ziet een ECG vlak na hartchirurgie er standaard uit (pericarditisachtige ST-elevatie, lage voltages), en moet
    dat in de beginbeelden?
