# Hulpscripts voor het afstellen

Draai ze vanuit de projectmap met `npx vite-node scripts/dev/<naam>.ts` (of `node scripts/dev/<naam>.mjs` voor de
schermafdrukken). Een nieuw script zet je onder je eigen spoor, onderaan. Dit overzicht stond eerder in `CLAUDE.md`.

## Algemeen en IC

- `check-scen.ts`: uitkomst per scenario zonder behandeling, met goed en met schadelijk spel.
- `course.ts`: het onbehandelde beloop per scenario.
- `probes.ts`: de proeven uit de externe review.
- `ronde1_content.py` tot en met `ronde6_content.py`: de scenarioaanpassingen per ronde, reproduceerbaar.
- Ronde 3: `ronde3_keys.ts` (de engine berekent de juiste lezingen voor de voorbeeldruns); `probes3.ts` (welke
  uitslagen de goede runs opleveren, met sleutel en beoordeling); `probe_keys.ts` (de sleutel van elke uitslag per
  scenario in het onbehandelde beloop; argument: tijdstip in s); `shot3.mjs` (schermafdrukken van de
  uitslagweergaven); `blindcheck.ts` (welke logregels een blinde term noemen).
- Ronde 4: de goede voorbeeldruns aangevuld en de lezingen opnieuw berekend; `probe_r4_drugs.ts` (richting en start
  van het effect per middel via de opdrachtroute, tegen een run zonder het middel); `probe_fluid_extreme.ts` (grote
  bolussen); `k6_sinus.ts` (sinus en pacing bij AV-blok); `why_late.ts` (welke verwachte handeling in een run niet op
  tijd is); `shot4.mjs` en `shot_ddd.mjs` (schermafdrukken).
- Ronde 5: `ronde5_content.py` met `ronde5_sbar.ts` (de monitorwaarden voor de SBAR's van de voorbeeldruns);
  `probe_r5_calls.ts` (wat elke collega in elke casus zegt); `probe_r5_proposals.ts` (voorstellen in gewone woorden
  tegen de regels van de casus); `v2_course.ts` (het beloop van V2); `fps_icu.mjs` (beeldsnelheid van het IC-scherm).
- Ronde 6b-A: `r6bA1_nulmeting.ts` (de nulmeting van 6b-A.1: uitkomst van elke casus, elk vast patiëntnummer en
  elke voorbeeldrun, en het beloop van de engine per laag en populatie; `--naam r6bA2` voor de nulmeting na 6b-A.2;
  `--controle` vergelijkt alleen). `kalibratie_voorspel.ts --schrijf` schrijft sinds 6b-A.2 alleen de geldende
  vastlegging v2, nooit meer de eerste, en overschrijft een bestaande vastlegging nooit. `kalibratie_verschil.ts` maakt
  de verschillentabel tussen twee vastleggingen uit de bestanden (onafgerond, met doel kalibratie of toets).
- Ronde 6b-A.4: `r6bA4_gevoeligheid.ts` (gevoeligheidsanalyse per casus, ongeveer een uur op vier kernen; schrijft
  `docs/kalibratie/R6bA4-gevoeligheid.json` en `.md`; `--controle` rekent alles opnieuw en vergelijkt, `--rapport`
  schrijft alleen het rapport). `kalibratie_voorspel.ts --schrijf` schrijft nu v3 voor de vragenlijst R6-2;
  `kalibratie_vragenlijst_verschil.ts` maakt de tabel R6-1 tegen R6-2 met de voorspelling van v3.
- Ronde 17: `r17_1_referentie.ts` en `r17_3_referentie.ts` (referentie N1 van 17.1 en 17.3: alle casussen, vaste
  patiëntnummers en voorbeeldruns; `--controle` vergelijkt en stopt met code 1 bij een verschil buiten de vrijstelling
  in `content/test/r17-3-vrij.ts`); `r17_3_ecg/` (prototype van het 12-afleidingen-ECG met `proef.ts`, `mutatie`,
  `determinisme`).
- Na 6b-A.4: `prioriteit.ts` (schrijft `docs/kalibratie/prioriteit.md`, de registerwaarden geordend naar invloed op het
  beloop, voor de expertbeoordeling; opnieuw draaien als de analyse of het register verandert); `f14_vocht_V1.ts`
  (F14 van het speelmoment van 2 december: MAP, CVD en slagvolume per 30 s na een kristalloïdbolus in V1, met en zonder
  lek; `--schrijf` schrijft `docs/kalibratie/F14-vocht-V1.md`; alleen meten).
- Review R8c.3: `review-r8c3.ts` (de proeven van de reviewer voor B1, B2, B3, B5 en B7 op de gegevens van het paneel
  Wat als; draai met `pnpm exec vite-node`).
- Review R15.2a: `r15-2a-review.ts` (de proeven van de reviewer voor B1–B4 op de dienst D2, met fractionele tijden voor
  B3).
- Meting R8c (exact naspelen per omgeving): `replay-gepaard/` met `node.ts` (vingerafdruk per stap, toestand, alle
  Math-aanroepen, reikwijdte over 33 runs; elke Node-versie), `build.mjs` (één HTML-bestand voor Firefox, Safari en
  Chrome), `chromium.mjs` en `chromium-herreken.mjs` (hetzelfde in de Chromium van Playwright). Uitleg en uitkomst in
  `docs/meting-replay-omgevingen.md`.

## OK

- Ronde 7: `ok_r7_probe.ts` (één steek bij verschillende houdingen en bewegingen van de naald, met de krachten);
  `ok_kussen.ts` (de modelvoorspelling voor het protocol `docs/kalibratie/R7-oefenkussen.md`); `shot7.mjs` (één
  steek; `--loep` onder de loep).
- Ronde 8: `ok_r8_probe.ts` (één steek in de mitralisannulus per plek en manier van steken, met de afstanden tot de
  risicostructuren; `--tekst` toont ook de melding bij een hap die niet telt); `shot8.mjs` (taak MA; `--loep`).
- Ronde 8b: `ok_r8b_wat_als.ts` (elke wat-als-verandering bij een rij van vier steken, plus naspelen en terugzetten);
  `shot8b.mjs` (wat als, opnieuw vanaf een steek en vergelijken).
- Ronde 9: `ok_r9_probe.ts` (per naald uit de set de maten en krachten, de leerboeksteek met en zonder overpakken,
  schuin laden en doortrekken); `shot9.mjs` (laden, loslaten en overpakken; `--loep`); `shot9_panel.mjs` (het paneel
  naald en naaldvoerder).
- Ronde 10.0: `ok_r10_0_kruisproeven.ts` (de vier kruisproeven uit de review van R2.9 met hun getallen, en de andere
  fasen bij vijf tijdstappen); `shot10_0.mjs` (de kaken op hun grens, een naald die niet meer te pakken is, de debrief
  met de belasting per bron); `ok_r10_0_review.ts` (de proeven B1–B8 uit Review R10.0, issue #13, met de invoer van de
  reviewer en hun getallen).
- Ronde 10.1: `ok_r10_referenties.ts` (de referentie-exports zonder pincet van de code van 10.0: vergelijken, of met
  `--schrijf` opnieuw vastleggen); `fps_ok.mjs` (beeldsnelheid van de OK tijdens een steek, meerdere builds om en om);
  `shot10_1.mjs` (het pincet: beginstand, open, dicht, op het weefsel, naast de naald bij de uitsteek).
- Ronde 10.2 (meting, geen productcode): `r10_2/proef0_opvangen.ts` (hoe ver de punt uitsteekt als de bek stuit, per
  naald, en wat sluiten om de naald nu doet).
- Ronde 11 (meting, geen productcode): `r11_kussen/` (het eerste model met XPBD, het quasi-statische voorstel, hun
  proeven en de beeldsnelheid in de browser; overzicht en commando's in `r11_kussen/README.md`).
- Ronde 11.1: `r11_fysica_ok.mjs` (N8, herzien na review R11.1 B7: rekentijd van een beeld van precies twee
  fysicastappen in de build, terwijl de punt over het kussen glijdt en het pincet schuift; A alleen `sim.update`, B met
  één uitlezing van de opgeloste maas; koud en warm, de opwarming apart; stopt met een foutcode als de naald niet
  glijdt).
- Ronde 11.2 (meting, geen productcode): `r11_2/` (snede, greep en eversie: prototype en proeven van de
  fysica-ontwerper; overzicht en commando's in `r11_2/README.md`).
- Ronde 11.2a: `r11_fysica_ok.mjs --greep` (P12: rekentijd per fysicastap terwijl het pincet de rand van de wond
  vasthoudt en kantelt, en de duur van het beeld waarin het pincet sluit; stopt met een foutcode als de rand niet
  wordt gepakt, glipt, of een beeld niet twee stappen rekent).
- Ronde 11.3 (meting, geen productcode): `r11_3/` (gaten die lekken: prototype van het lekmodel per gat en drie
  proeven van de fysica-ontwerper; overzicht en commando's in `r11_3/README.md`).
- Ronde 11.4 (meting, geen productcode): `r11_4/proef0_weefsels.ts` (dezelfde steken in vier kandidaat-weefsels, met
  de drukproef van `r11_3/`; `pnpm exec vite-node scripts/dev/r11_4/proef0_weefsels.ts`); `proef1_beeld.ts` (een scheur bij elke beeldsnelheid: de laatste cijfers verschillen, ook in het kussen), `proef2_rekentijd.ts` (W10: start van de taak en fysicastap per weefsel) en `proef3_pincet.ts` (W6: eversie tot 20°–80° per weefsel; alle met `pnpm exec vite-node scripts/dev/r11_4/<naam>.ts`).
- Ronde 10.3a: `r10_3/referentie.ts` (L18: het oppervlak onder een drukkend pincet, onafhankelijk van de productcode; ongeveer negen
  minuten, `--schrijf` werkt `apps/web/src/ok/reference/r10-3-druk.json` bij) en `r11_fysica_ok.mjs --druk` (L25: rekentijd per
  fysicastap met een drukkend, bewegend pincet, in de build).
- Ronde 12 (meting, geen productcode): `r12/` (de draad door het steekkanaal: spandraad tegen een touw van deeltjes,
  acht proeven; overzicht en commando's in `r12/README.md`).
- Ronde 18 (IC): `r18_mdo_probe.ts` (vijf onderbouwingen voor M2 door de echte taalmodelprovider, standaard Haiku 5.5
  en Sonnet 5.5; echte API-aanroepen, nooit in de CI; `--schrijf` schrijft `docs/ronde-18-probe.md`).
