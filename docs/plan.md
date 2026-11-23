# Plan run 1: release R1a (M0 tot en met M3)

Bron: productspecificatie v0.3 (projectdocument, leidend) en visueel ontwerp "IC-scherm, scenario V1".
Dit plan wordt uitgevoerd zonder op akkoord te wachten. Status 22-11-2026: stap 1 tot en met 6 uitgevoerd; zie `docs/test-report.md`. Afwijkingen staan in `docs/adr/` en `docs/assumptions.md`.

## Stack

TypeScript (strict), pnpm-workspaces, Vite + React, Zod, Vitest, ESLint. Statische build als één HTML-bestand
(vite-plugin-singlefile) met lettertypen ingebakken en geluid via WebAudio gesynthetiseerd: opent zonder installatie
en zonder netwerk. Schermafbeeldingen en end-to-end-tests met Playwright (Chromium).

## Structuur

| Pad | Inhoud |
| --- | --- |
| `packages/parameters` | Parameterregister (JSON + Zod), profielen neonaat–volwassene, interpolatie adolescent, allometrische schaling, eenhedenprofiel |
| `packages/physio-engine` | Pure TS, geen DOM: `createPatient`, `step`, `snapshot`; lagen L0–L3; meet- en labmodel met seed |
| `packages/scenario` | Zod-schema scenario's, loader, runner, runlog, replay |
| `packages/scoring` | Scoreregels (verwacht/schadelijk), uitkomst, debriefgenerator |
| `apps/web` | Lab, IC-monitor, debrief, reviewmodus, register, demopad |
| `content/scenarios` | V1, V3, V4, V6, K1 als data |
| `content/runs` | Vaste actiescripts (goed en schadelijk) voor tests en reviewmodus |
| `docs/` | plan, assumptions, open-questions, physiology-model, adr, testverslag, schermafbeeldingen |

## Volgorde (elke stap eindigt met een werkende, opgeleverde tussenversie)

1. **M0 Fundament.** Workspace, scripts (`pnpm dev/test/lint/build`), registerschema met validatie, lege app met
   disclaimer, single-file build. Test: schema valideert voorbeeldparameters, build opent via `file://`.
2. **M1 Basismodel.** L0 (MAP = CO·SVR + CVP), L1 (Guyton-snijpunt, Frank-Starling, afterload, vullingstijd, baroreflex
   met begrensde tanh, eerste-orde dynamiek), vocht en vasoactiva via Emax/effectcompartiment. Kalibratie per profiel
   uit klinische registerwaarden. Plausibiliteitstests: invarianten, monotoniciteit (reflex uit), reflex aan/uit bij
   volumeverlies, numerieke convergentie, determinisme. Opgeslagen L1-referentiewaarden. Daarna pas het fysiologie-lab.
3. **M2 Zuurstof en pulmonaal.** L2 (RV en LV in serie, PVR, LAP, verdeling van volume tussen kleine en grote
   circulatie), L3 (alveolaire gasvergelijking, shunt, Newton op de Hill-curve, DO2/VO2, lactaat, zuur-base, PVR als
   functie van PAO2 en pH, beademing en spontane ademhaling). Meetmodel: ruis, vertraging SpO2, artefacten bij lage
   perfusie, lab met vertraging. Regressie: L2/L3 binnen gedocumenteerde tolerantie van L1.
4. **M3 ICU-module.** Scenario-runner, vijf scenario's, scoring en debrief, replay met uitkomsthash. Monitor volgens
   §17 en het ontwerp: zwart scherm, doorlopende golfvormen met wisbalk, numerieke waarden, alarmen in drie prioriteiten
   met geluid, pulstoon die meeloopt met de saturatie, panelen voor pompen, beademing, drains/urine en lab.
   Reviewmodus (blinde scorekaart, markeringen, herkomst per waarde, export JSON en leesbaar verslag) en demopad.
5. **Controle.** Alle tests, schermafbeeldingen op 1366×768 en 1920×1080 met checklist §17.6, elk scenario goed en
   met een schadelijke actie (headless en via de UI), replay-identiteit.
6. **Oplevering.** Deelbare single-file versie (bestand en artifact), broncode, README met demopad, eerlijk verslag.

## Spelregels

- Geen klinische getallen in code: alles via het register (`validation_status` = `placeholder`) of scenario-JSON.
- Engine deterministisch: vaste stap van 1 s, seed in het runlog, acties op stapindex.
- "Trainingssimulatie, niet voor klinisch gebruik" op elk scherm. Geen merknamen, geen overgenomen materiaal,
  geen verzonnen bronnen.
