# Verslag ronde 1 — Eerlijke beoordeling en terugkoppeling (release R2.1)

24 november 2026. Branch `ronde-1-eerlijke-terugkoppeling`. Aanleiding: de feedbackronde na R2
(`docs/feedbackronde-R2.md`). Doel van de ronde: de simulator meldt geen succes als de bedoelde handeling niet is
gedaan, en de debrief gaat over het eigen beloop. De acceptatiecriteria A1–A9 staan in `docs/rondeplan.md` en zijn
eerst als test geschreven (`content/test/ronde1.test.ts`, `apps/web/src/ok/sim.test.ts`).

## Wat er veranderd is

**Beoordeling.**
- Tijdvensters starten bij een anker: het eerste waarneembare signaal (melding of monitoralarm), de
  circulatiestilstand, de eerste schok of het herstel van de circulatie. In V8 begint "ritme en output controleren"
  pas na de eerste schok en "na herstel de bloeddruk ondersteunen" pas na het herstel.
- Zes statussen: op tijd, te laat, later uitgevoerd, te vroeg, niet gedaan en n.v.t. (anker kwam niet voor; telt niet
  mee). De tijdlijn in de debrief toont het venster vanaf het signaal en een open stip voor "te vroeg".
- Kritieke stappen per scenario. Een gemiste of te late kritieke stap verlaagt de veiligheid; het label zegt nu wat
  gemeten wordt. V8 zonder handelen: veiligheid 0 in plaats van 100.

**Overleg en reanimatie.**
- Reanimatiesein: één knop bovenin, los van overleg. Het team komt na de registertijd en meldt bij aankomst wat het ziet.
- Collega bellen: kiezen wie, SBAR, en desgewenst vragen te komen. Het antwoord volgt wat er bij het bellen te zien is
  (met de waarden van dat moment) en de volledigheid van de SBAR. Een onvolledige SBAR geeft een wedervraag zonder
  advies. Bij een circulatiestilstand volstaat een korte melding en komt de collega direct. Wie komt, meldt bij
  aankomst de toestand van dat moment. De klok staat stil zolang het belvenster open is (typen duurt langer dan
  spreken).
- Hulp halen telt in de score alleen met een volledige SBAR.

**Uitslagen en model.**
- Thoraxfoto volgens de patiënt: tube alleen bij beademing; centrale lijn, pulmonaliskatheter of transthoracale lijn,
  drains, pacedraden, cerclages, open sternum, ECMO en IABP volgens de toestand; verbrede hartschaduw bij veel
  pericardvocht.
- High flow volgens de flow (Parke e.a. 2011): luchtwegdruk stijgt met de flow, kamerlucht wordt meegezogen als de flow
  onder de piekinspiratoire flow ligt, en een deel van de dode ruimte wordt uitgespoeld.

**Debrief.**
- "Jouw beloop": schadelijke handelingen, gemiste en late stappen met de reden, en wat goed ging, met tijden ten
  opzichte van het signaal.
- "Beslismomenten in jouw beloop": 2–3 momenten per run (alleen als ze voorkwamen), met de toestand op dat moment, wat
  de cursist in de minuten erna deed en een vraag om op terug te kijken. Momenten kunnen ook aan een eigen handeling
  hangen ("na je eerste vochtbolus").
- De algemene leerpunten van het scenario staan er apart onder. Ook in de markdown-export.
- Melding als de run op meer dan 1× snelheid liep.

**OK-simulator.**
- Een steek telt alleen over beide wondranden (elk minstens de minimale hap van de rand), diep genoeg en door twee
  verschillende gaten. Terughalen via hetzelfde gat, een steek aan één kant, een te oppervlakkige steek en strijken met
  de schacht worden als fout geregistreerd; zijwaarts trekken scheurt het weefsel. De reviewproef (drie ondiepe prikken
  via hetzelfde gat) levert nul steken en drie fouten. De fysica van naald en weefsel zelf is nog niet verbeterd
  (ronde 7).

**Werkwijze.**
- Git-repository met `CLAUDE.md` (projectregels), `docs/rondeplan.md` (acht rondes) en deze branch.
- Scenarioaanpassingen staan reproduceerbaar in `scripts/dev/ronde1_content.py`; het onbehandelde beloop per scenario
  in `scripts/dev/course.ts`; de reviewproeven in `scripts/dev/probes.ts`.
- De build heet nu altijd `dist/dienstsimulator.html`; de release staat in de app (R2.1).

## Tests

| Onderdeel | Resultaat |
| --- | --- |
| Vitest (unit, schema, scenario, replay, acceptatie ronde 1) | 200 van 200, 9 bestanden (was 163) |
| Acceptatietests ronde 1 | 31 (A1–A8) + 6 (A9) |
| ESLint en TypeScript strict | 0 meldingen |
| End-to-end op de build (Chromium) | 142 van 142 (was 120); nieuw: reanimatiesein en overleg via de echte knoppen, persoonlijke debrief en beslismomenten per run |

## Eerlijk over de grenzen

- De antwoorden van collega's hangen af van de toestand en van de volledigheid van de SBAR, niet van de inhoud: een
  collega leest nog niet wat je zegt. Dat is ronde 5.
- De drempels waarbij een collega het probleem herkent, de kritieke stappen en de ankers zijn voorstellen van de bouwer
  (V30–V32). De debriefvragen zijn door de bouwer geschreven en niet door een opleider getoetst.
- De OK herkent nu foute steken in de taaklogica; de naald is nog niet scherp en het weefsel geeft nog geen weerstand.
- De casus verklapt zich nog (titels, uitslagteksten, knoppen): rondes 2 en 3.
- Alle nieuwe registerwaarden zijn placeholders (A52–A62).
