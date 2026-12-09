# Meting: exact naspelen in verschillende rekenomgevingen

Meting voor ronde 8c (open punt "overdraagbaarheid" uit review R8c, issue #35). Alleen scripts en docs; het model, de
engine en de formaten veranderen niet. Branch `ronde-8c-meting-replay-node`, 3 december.

**Trainingssimulatie, geen klinisch hulpmiddel.** Deze meting gaat over de rekenomgeving, niet over de fysiologie.

## Vraag

De reviewer van R8c zag dat Node 24 bij het naspelen van een runlog uit Node 22 een andere uitkomsthash berekent (V1,
standaardpatiënt, geen handelingen, dt 1). Waar ontstaat dat verschil, door welke bewerking, en geldt het ook in de
browsers waarin de app draait?

## Opzet

Eén runlog, gemaakt in Node 22: `scripts/dev/replay-gepaard/data/V1-zonder-handelingen.runlog.json` (2044 stappen,
uitkomsthash `0d4ed73cec624a`). Hetzelfde bestand is nagespeeld in:

| Omgeving | JavaScript-engine |
| --- | --- |
| Node 22.23.5 (de versie van de CI) | V8 12.4.254.21 |
| Node 24.23.0 | V8 13.6.233.17 |
| Chromium 158.0.8127.36 van Playwright (de end-to-endtests) | V8 van Chromium 158 |

Per stap is een vingerafdruk genomen van alles wat de runner tussen twee stappen meedraagt: patiënt, momentopname,
monitor, weergave, opdrachten, uitslagen, logboek, trend, runlog en toevalsstanden. Alleen het scenario zelf (overal
dezelfde invoer) en het tijdstip waarop het runlog gemaakt is, vallen erbuiten. Bij de eerste stap met een verschil zijn alle getallen vergeleken, en daarna elke aanroep van een
`Math`-functie in die stap: functie, argumenten en uitkomst, exact. Ten slotte zijn alle 996 323 verschillende
`Math`-aanroepen uit de hele replay van Node 22 opnieuw uitgerekend in Node 24 en in Chromium, en is per afwijking met
60 decimalen nagerekend welke uitkomst het dichtst bij de exacte waarde ligt.

**Controles op de meting zelf.**
- Twee replays in dezelfde omgeving geven bij elke stap dezelfde vingerafdruk.
- Een geplante afwijking van één ulp in `p50Effective`, alleen vanaf stap 100, wordt precies daar gevonden: "eerste
  verschil na stap 100".

Naspelen: zie "Zelf naspelen" onderaan. De ruwe uitvoer staat in `.werk/replay/` (niet in git).

## Uitkomst

**Node 24 tegen Node 22.** De toestand is gelijk tot en met stap 4. Na stap 5 verschillen `p50`, `pvo2` en `svo2`,
elk in het laatste bit. De oorzaak is één aanroep:

    Math.pow(10, 0.03246327070923882)
      Node 22: 1.0776141135175834
      Node 24: 1.0776141135175836
      exact:   1.07761411351758352202…

Deze aanroep zit in `p50Effective` (`packages/physio-engine/src/gas.ts`, het Bohr-effect). Node 24 rondt hier juist af;
Node 22 zit er 0,53 ulp naast. Dat ene bit werkt door in de zuurstofbinding, en in de volgende stappen in alles.

Het is niet de eerste bewerking met een ander bit. Al bij het maken van de begintoestand en in stap 0 tot en met 3 geeft
`Math.pow` in Node 24 andersom afgeronde uitkomsten. Het gaat om `x^2,7` en `x^1,7`: de Hill-curve van de
zuurstofbinding en haar afgeleide in de Newton-iteratie die de zuurstofdruk zoekt. Die iteratie komt toch op dezelfde
double uit, dus de toestand blijft gelijk. In stap 4 geeft geen enkele aanroep een ander bit. In stap 5 komt het
verschil via `p50` in de toestand terecht.

Over de hele replay verschilt in Node 24 alleen `Math.pow`:

| Functie | Verschillende aanroepen | Andere uitkomst in Node 24 | Andere uitkomst in Chromium 158 |
| --- | --- | --- | --- |
| `Math.exp` | 871 827 | 0 | 96 821 (11 %) |
| `Math.pow` | 55 372 | 3 747 (6,8 %) | 3 747 (dezelfde als Node 24) |
| `Math.log10` | 18 429 | 0 | 1 420 |
| `Math.log` | 16 352 | 0 | 1 218 |
| `Math.cos` | 16 352 | 0 | 559 |
| `Math.tanh` | 1 639 | 0 | 2 |
| `Math.sqrt` | 16 352 | 0 | 0 |

- Elke afwijking is precies 1 ulp (één keer 2 ulp, bij `log10` in Chromium).
- `pow` wijkt af bij grondtal 10, bij een gehele exponent (x³) en bij de exponenten 2,7 en 1,7.
- Wie heeft gelijk? In Node 24 ligt bij `pow` 3733 van de 3747 keer de nieuwe uitkomst dichter bij de exacte waarde
  (14 keer de oude). In Chromium 158 is dat zo bij alle afwijkingen in `exp`, `log`, `log10` en `cos`; bij `tanh`
  één keer wel en één keer niet. De nieuwere engines rekenen dus nauwkeuriger, niet fout.

**Chromium 158 tegen Node 22.** Chromium wijkt al af vóór stap 0: bij het afstellen van de begintoestand geeft
`Math.exp(-0.970286397582294)` een ander laatste bit.

**Reikwijdte.** Alle 22 voorbeeldruns en de 11 casussen zonder handelingen zijn in elke omgeving gespeeld:

| Vergelijking | Zelfde uitkomsthash | Zelfde eindreden en eindstap | Grootste relatieve verschil (laatste MAP, lactaat) |
| --- | --- | --- | --- |
| Node 22 – Node 24 | 0 van 33 | 33 van 33 | 1,5·10⁻¹² |
| Node 22 – Chromium 158 | 0 van 33 | 33 van 33 | 1,3·10⁻¹² |
| Node 24 – Chromium 158 | 0 van 33 | n.v.t. | n.v.t. |

Het beloop is voor een cursist dus hetzelfde, maar de hash verschilt bij elke run. In deze 33 runs sloeg geen
drempel of kanstrekking om. Uitgesloten is dat niet: een waarde vlak bij een drempel (een alarm, een eindvoorwaarde,
een trekking tegen een kans) kan door één bit de andere kant op vallen. Vanaf dat moment lopen run en replay echt uiteen.

**Waarom.** ECMAScript legt `+`, `−`, `×` en `÷` vast als IEEE-754-bewerkingen met afronding naar de dichtstbijzijnde
waarde. Die zijn in elke engine bit voor bit gelijk. Voor `Math.exp`, `Math.log`, `Math.pow`, `Math.cos` en
dergelijke zegt de specificatie alleen dat de uitkomst een benadering is die de implementatie kiest. Engines
vervangen die benaderingen door nauwkeurigere (hier tussen V8 12.4 en 13.6, en opnieuw in de V8 van Chromium 158).
Welke V8-wijziging het precies was, is niet nagezocht. Het gedrag van Firefox (SpiderMonkey) en Safari
(JavaScriptCore) is niet gemeten; dat doet de gebruiker met het script hieronder.

## Wat "exact naspelen" nu belooft

**Wel:**
- In **dezelfde omgeving** (dezelfde browser- of Node-versie) geeft een runlog bit voor bit hetzelfde beloop.
  Daarop bouwen terugzetten (8c.1), wat als (8c.2, 8c.3) en de replaycontrole bij het inlezen in de reviewmodus.
  Binnen één sessie in één browser klopt dat dus.
- De CI draait op Node 22 (`.github/workflows/ci.yml`). Daar slagen de opgeslagen nulmetingen en referenties
  (`content/test/reference/*.json`, de hashes in de tests). Ze gelden alleen voor V8 12.4.

**Niet:**
- **Een runlog uit een andere omgeving.** Exporteert een cursist in Safari en leest de opleider het in Chrome in, dan
  geeft de replay een andere hash. Terugzetten en wat als weigeren dan met "De replay wijkt af van de opgeslagen
  uitkomst". De reviewmodus meldt de replaycontrole als mislukt. Dat is eerlijk, maar de melding noemt de oorzaak niet.
- **Een nieuwere browserversie.** Na een update van Chrome of Safari kan een eerder opgeslagen runlog van dezelfde
  cursist op dezelfde computer niet meer exact naspelen.
- **De tests op een andere Node-versie.** Op Node 24 falen alle tests die een opgeslagen hash vergelijken. Dat is
  hetzelfde verschijnsel, geen fout in het model.
- **Dat een andere omgeving dezelfde afloop geeft.** In deze meting was dat zo, maar het is niet gegarandeerd (zie
  "Reikwijdte").

## Voorstel voor een herstel (niet gebouwd)

**Voorstel A (aanbevolen): eigen, deterministische wiskunde in de engine.** Een klein module `dmath` in
`packages/physio-engine` krijgt `exp`, `log`, `log10`, `pow`, `cos`, `tanh` en `cbrt`. Ze zijn geschreven met alleen
`+ − × ÷`, vergelijkingen en het lezen en schrijven van bits (`Float64Array`/`DataView`). Bijvoorbeeld een port van
de bekende fdlibm-algoritmen, of een correct afrondende variant. Omdat de basisbewerkingen overal gelijk zijn, geeft
`dmath` in elke engine hetzelfde bit. De engine, de runner en de scoring gebruiken alleen `dmath`; een ESLint-regel
(`no-restricted-properties`) verbiedt daar `Math.exp`, `Math.pow` en dergelijke. `sqrt` hoort er ook bij: dit was
in de meting overal gelijk, maar de specificatie belooft het niet.

- **Kosten.** Een nieuwe engineversie (0.7.0). Alle opgeslagen hashes, nulmetingen en referenties worden opnieuw
  gemaakt, en oude runlogs spelen niet meer exact na: de bestaande versiecontrole weigert ze met een reden. Verder
  rekentijd: ongeveer 870 000 aanroepen van `exp` per run van 34 minuten. Het raakt meer dan één package en elke
  opgeslagen hash, dus ook het werk van de andere sporen: de gebruiker beslist vooraf, en het ontwerp gaat volgens
  CLAUDE.md (Modelkeuze) langs de fysica-ontwerper.
- **Gedrag.** Per waarde hooguit een paar ulp anders dan nu. Het beloop van alle runs blijft klinisch gelijk.

**Voorstel B: hash op afgeronde waarden.** Goedkoop, maar het belooft niets. Een waarde vlak bij een afrondingsgrens
geeft nog steeds een andere hash. Een omgeslagen drempel geeft nog steeds een ander beloop. Niet aanbevolen.

**Voorstel C: belofte beperken en eerlijk melden.** Het runlog krijgt een veld met de omgeving (browser of Node, met
versie). De weigering zegt dan "gemaakt in Safari 18, hier Chrome 158: exact naspelen kan alleen in dezelfde
omgeving". Klein en zonder engineversie, maar het is een formaatwijziging (een nieuw optioneel veld in het runlog) en
lost niets op. Zinvol naast A: na A geldt de belofte voor alle omgevingen, en een oud runlog krijgt een duidelijke
reden.

## Criteria voor een herstel volgens A (en C)

| | Criterium | Toets |
| --- | --- | --- |
| E1 | `dmath` geeft voor elke functie in elke ondersteunde omgeving bit voor bit dezelfde uitkomst | Vaste testvectoren met de verwachte bitpatronen: de 996 323 aanroepen uit deze meting plus randgevallen (0, −0, subnormalen, ±∞, NaN, grote en kleine argumenten). Gedraaid in Node 22, Node 24 en de Chromium, Firefox en WebKit van Playwright |
| E2 | `dmath` is nauwkeurig | Tegen een referentie met hoge precisie: hooguit 1 ulp fout, en voor elk testgeval vastgelegd. Mutatieproef: een coëfficiënt in `exp` één bit anders maakt E1 en E2 rood |
| E3 | De engine gebruikt geen `Math`-functie meer met een vrije benadering | ESLint-regel op `packages/physio-engine`, `packages/scenario` en `packages/scoring`; de regel faalt op een ingeplante `Math.exp` |
| E4 | Gepaard naspelen geeft overal dezelfde hash | `scripts/dev/replay-gepaard`: alle 33 runs van deze meting hebben in Node 22, Node 24 en Chromium (in de CI ook Firefox en WebKit) per stap dezelfde vingerafdruk |
| E5 | Het beloop verandert klinisch niet | Alle 33 runs: dezelfde eindreden en eindstap als op `main`; grootste relatieve verschil in de trend hooguit 10⁻⁹. De afwijkingen staan in het verslag |
| E6 | Rekentijd binnen de grens | V7-schadelijk in de browser: een volledige replay hooguit 1,5 keer zo lang als nu, gemeten op de build |
| E7 | Nieuwe engineversie en referenties | `ENGINE_VERSION` 0.7.0; nulmetingen opnieuw gemaakt op de code van vóór de ronde en erna (les 27); een oud runlog wordt met een reden geweigerd |
| E8 | (C) De weigering noemt de omgeving | Een runlog met een andere omgeving geeft een reden met beide omgevingen; een runlog zonder dat veld blijft geldig |

Vooraf door de gebruiker vast te leggen: (1) A, C of beide; (2) welke omgevingen de app belooft (alleen Chromium
en Safari, of ook Firefox); (3) of de formaatwijziging van C mag.

## Zelf naspelen

Vanuit de projectmap:

```bash
pnpm exec vite-node scripts/dev/replay-gepaard/node.ts -- speel scripts/dev/replay-gepaard/data/V1-zonder-handelingen.runlog.json .werk/replay/fp.json
```

Met een andere Node-versie werkt dezelfde regel, met `node node_modules/vite-node/vite-node.mjs` in plaats van
`pnpm exec vite-node`.

Voor een browser: bouw één HTML-bestand en open het in Firefox, Safari of Chrome:

```bash
node scripts/dev/replay-gepaard/build.mjs
```

Open daarna `.werk/replay/replay-gepaard.html` en klik op "Speel V1 zonder handelingen". De pagina toont de hash, de
eerste stap die afwijkt van Node 22 en Node 24 (een replay duurt in Chromium ongeveer 12 s), en hoe deze browser de 3747 pow-gevallen uitrekent (zoals Node 22,
zoals Node 24, of anders). Onderaan staat één regel JSON om terug te sturen. Een eigen runlog (export uit de app) kan
met "Kies een runlog".

Overige opdrachten (zie de kop van `node.ts`): `staat` (toestand na stap k), `math` (alle Math-aanroepen van stap
k), `alle` en `herreken` (alle aanroepen elders opnieuw), `reikwijdte` (hash, eindreden en eindstap van de 33 runs),
en `vergelijk`, `mathvergelijk` en `reikwijdtevergelijk`. In Chromium: `chromium.mjs` (de pagina) en
`chromium-herreken.mjs`.
