# Werkafspraken voor dit project

Dienstsimulator kinder-cardiothoracale chirurgie: een trainingsprototype voor de cardio-IC en de OK. Lees dit
bestand aan het begin van elke ronde.

## Vaste regels

- **Trainingssimulatie, geen klinisch hulpmiddel.** Dat blijft op elk scherm zichtbaar.
- **Geen klinische getallen in code.** Elke klinische of fysiologische waarde staat in het parameterregister
  (`packages/parameters/data/*.json`) met bron, bereik, vertrouwen en `validation_status`. ESLint bewaakt dit voor
  de engine (`no-magic-numbers`). Structurele constanten mogen als benoemde constante met uitleg.
- **Alle waarden blijven `placeholder`** tot een klinisch expert ze heeft beoordeeld, ook als er een richtlijn als
  bron staat.
- **Geen echte patiëntgegevens.** Alle patiënten zijn fictief.
- **Bronnen.** Alleen publicaties die je zelf hebt gecontroleerd (titel, jaar, tijdschrift, DOI). Nooit een bron
  verzinnen. Geen tekst uit richtlijnen of MMCTS overnemen; regels en drempels in eigen woorden. Overzicht in
  `docs/richtlijnen.md`.
- **Eerlijk labelen.** Wat niet gemodelleerd is, zegt de app; een uitblijvende reactie mag niet als veilig
  overkomen.

## Werkwijze in rondes

1. Eén ronde heeft één doel. Het rondeplan staat in `docs/rondeplan.md`.
2. Schrijf de acceptatiecriteria eerst als tests (Vitest of end-to-end), daarna de code.
3. Een ronde is af als `pnpm test`, `pnpm lint`, `pnpm typecheck`, `pnpm build` en `node e2e/run.mjs` slagen.
4. Werk op een branch per ronde (`ronde-N-korte-naam`), voeg samen in `main` als alles groen is. Push daarna `main`
   en de rondebranch naar GitHub (remote `github`: `596631mkdocs-cell/Cardiochirurgie-Simulator`, privé). Nooit
   geheimen committen.
5. Leg aan het eind vast: wat er veranderde, wat nog niet klopt (`docs/verslag-*.md`), nieuwe aannames
   (`docs/assumptions.md`) en vragen voor experts (`docs/open-questions.md`).

## Commando's

```bash
pnpm install
pnpm test        # Vitest: register, engine, scenario's, scoring, web-logica
pnpm lint        # ESLint
pnpm typecheck   # TypeScript strict
pnpm build       # dist/dienstsimulator.html (één bestand)
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node e2e/run.mjs   # end-to-end op de build
```

Hulpscripts voor het afstellen staan in `scripts/dev/` (bijvoorbeeld `check-scen.ts`: uitkomst per scenario zonder
behandeling, met goed en met schadelijk spel; `course.ts`: het onbehandelde beloop per scenario; `probes.ts`: de
proeven uit de externe review; `ronde1_content.py` tot en met `ronde6_content.py`: de scenarioaanpassingen per ronde, reproduceerbaar
(ronde 3 laat de engine de juiste lezingen voor de voorbeeldruns berekenen via `ronde3_keys.ts`; ronde 4 vult de goede
voorbeeldruns aan en rekent die lezingen opnieuw uit); `probes3.ts`: welke
uitslagen de goede runs opleveren, met hun sleutel en beoordeling; `probe_keys.ts`: de sleutel van elke uitslag per
scenario in het onbehandelde beloop (argument: tijdstip in s); `shot3.mjs`: schermafdrukken van de uitslagweergaven; `blindcheck.ts`: welke logregels een blinde term noemen;
ronde 4: `probe_r4_drugs.ts`: richting en start van het effect per middel via de opdrachtroute, tegen een run zonder
het middel; `probe_fluid_extreme.ts`: grote bolussen; `k6_sinus.ts`: sinus en pacing bij AV-blok; `why_late.ts`:
welke verwachte handeling in een run niet op tijd is; `shot4.mjs` en `shot_ddd.mjs`: schermafdrukken; ronde 5:
`ronde5_content.py` met `ronde5_sbar.ts` (de monitorwaarden voor de SBAR's van de voorbeeldruns); `probe_r5_calls.ts`:
wat elke collega in elke casus zegt; `probe_r5_proposals.ts`: voorstellen in gewone woorden tegen de regels van de
casus; `v2_course.ts`: het beloop van V2; `fps_icu.mjs`: beeldsnelheid van het IC-scherm; ronde 5b:
`ronde5b_content.py`: het MDO per casus; `mdo_course.ts`: de toestand in de voorbeeldruns voor de MDO-regels;
`probe_r5b_mdo.ts`: wat het team in elke casus op elk voorstel zegt; ronde 6: `ronde6_content.py`: de variatielijst en
de ernst van het beloop per casus; `varianten.ts`: elke casus bij een reeks patiëntnummers, zonder behandeling, goed
en schadelijk; `kalibratie_voorspel.ts`: de modelvoorspelling per vraag van de vragenlijst (`--schrijf` legt haar vast);
`shot6.mjs`: schermafdrukken van patiëntkeuze, tabblad Patiënt en debrief; ronde 7: `ok_r7_probe.ts`: één steek bij
verschillende houdingen en bewegingen van de naald, met de krachten; `ok_kussen.ts`: de modelvoorspelling voor het
protocol `docs/kalibratie/R7-oefenkussen.md`; `shot7.mjs`: schermafdrukken van één steek, met `--loep` onder de
loep; ronde 8: `ok_r8_probe.ts`: één steek in de mitralisannulus per plek en manier van steken, met de afstanden tot de
risicostructuren (`--tekst` toont ook de melding bij een hap die niet telt); `shot8.mjs`: schermafdrukken van taak MA,
met `--loep` onder de loep; ronde 8b: `ok_r8b_wat_als.ts`: elke wat-als-verandering bij een rij van vier steken, plus
naspelen en terugzetten; `shot8b.mjs`: schermafdrukken van wat als, opnieuw vanaf een steek en vergelijken; ronde 9:
`ok_r9_probe.ts`: per naald uit de set de maten en krachten, de leerboeksteek met en zonder overpakken, schuin laden en
doortrekken; `shot9.mjs`: schermafdrukken van een steek met laden, loslaten en overpakken (met `--loep` onder de loep);
`shot9_panel.mjs`: het paneel naald en naaldvoerder). Draai ze met
`npx vite-node scripts/dev/<naam>.ts` vanuit de projectmap.

## Structuur

| Pad | Inhoud |
| --- | --- |
| `packages/parameters` | Register en profielen |
| `packages/physio-engine` | Fysiologie L0–L5 zonder DOM; meet-, alarm- en labmodel |
| `packages/scenario` | Scenarioschema, runner, runlog, replay |
| `packages/scoring` | Herkenning van handelingen, score, debrief |
| `apps/web` | React-app (IC, MDO, OK met Three.js, lab, review, register) |
| `content/` | Scenario's en voorbeeldruns als data |
| `docs/` | Plan, aannames, open vragen, richtlijnen, verslagen, schermafbeeldingen |

## Taal

UI, scenario's en documentatie in het Nederlands; code en codecommentaar in het Engels.
