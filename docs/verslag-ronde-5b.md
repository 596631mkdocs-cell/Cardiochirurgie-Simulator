# Verslag ronde 5b — MDO als beslismoment (release R2.5b)

25 november 2026. Branch `ronde-5b-mdo`. Doel van de ronde: het MDO als beslismoment binnen de casussen, met
gevolgen, en geen MDO-niveau meer. De acceptatiecriteria F1–F4 staan in `docs/rondeplan.md` en zijn als test
vastgelegd (`content/test/ronde5b.test.ts`, `apps/web/src/level.test.ts` en de end-to-end-run).

## Eerst zelf gekeken (stand R2.5)

- **Het MDO was een niveau** naast co-assistent, AIOS en specialist. Wie het koos, kreeg alle casussen op
  specialistniveau en de MDO-module als startpunt. Een MDO is geen niveau van kunnen.
- **De MDO-module stond los van de casussen.** M4 was de patiënt van V4, maar een besluit in M4 veranderde niets in V4.
- **In de IC waren "besluiten voorleggen" drie knoppen met een vaste tekst per casus**, los van de toestand en van wat
  je zei. Sommige teksten verklapten de diagnose: "er is geen pompfalen", "de pompfunctie is goed", "geen bloeding of
  tamponade". In K1 heette ECMO nog "niet gesimuleerd". Een besluit had geen gevolg: "IABP staat klaar", maar er
  gebeurde niets.
- **Het panel in de MDO-module koos altijd hetzelfde**, los van de toestand van de patiënt.

## Wat er veranderd is

**Geen MDO-niveau; de moeilijkheid komt van de casus (F1).**
- Er zijn drie niveaus: co-assistent, AIOS/ANIOS en specialist. Wie eerder het MDO-niveau koos, krijgt specialist.
- Elke IC-casus is basis of complex. Complex is een casus met een gepland MDO-moment: V4, V7 en K6. De kaart toont
  het, en de lijst filtert op alle, basis of complex.
- Het oude label "moeilijkheid" (basis, gevorderd, expert) staat niet meer op de kaart: twee soorten moeilijkheid naast
  elkaar waren verwarrend.

**Het MDO als beslismoment in de casus (F2).**
- In een complexe casus komt het team op een vast moment aan bed bij elkaar, met een eigen vraag:
  - V4 na 10 minuten: de chirurg, de intensivist en de perfusionist, over de circulatie;
  - V7 na 25 minuten: de chirurg, over de drainproductie;
  - K6 na 10 minuten: de kindercardioloog en de chirurg, over het ritme en het plan voor de komende dagen.
- Zou de casus eerder gestabiliseerd eindigen, dan komt het team net daarvoor bij elkaar. Tijdens een stilstand is er
  geen overleg.
- In elke casus kun je het team ook zelf bijeenroepen ("Procedures en besluiten"). Het overleg begint als de supervisor
  en de chirurg er zijn; het teampaneel toont wanneer. In een complexe casus neemt zo'n overleg de plaats in van het
  geplande.
- Wie meedoet, staat aan bed. Daardoor start bijvoorbeeld een re-exploratie die op de chirurg wachtte.
- De klok staat stil tot je je voorstel doet. Sluit je het venster, dan wacht het team: een balk boven de actieknoppen
  brengt je terug.
- Je kiest uit dezelfde zes opties in elke casus: geen ingreep nu, re-exploratie op de OK, IABP, VA-ECMO, reïntubatie
  of een definitieve pacemaker. Daarbij schrijf je een onderbouwing. Vraag en opties noemen geen blinde term.

**Het team beslist mee, en het besluit heeft gevolgen (F3).**
- Het team staat aan bed en oordeelt op de toestand van dat moment.
  - Een verdedigbaar voorstel wordt overgenomen en uitgevoerd: re-exploratie, IABP, VA-ECMO of reïntubatie.
  - Anders zegt het team waarom. Als ingrijpen nodig is, kiest het team zelf, en dat wordt uitgevoerd.
  - Een definitieve pacemaker valt buiten de casus en blijft een plan.
- Per complexe casus zijn er regels (placeholders):
  - **V4.** Zonder inotropie eerst bijsturen met inotropie. Met inotropie en een CI onder 1,8: een IABP. Met een CI
    onder 1,5 en een ScvO2 onder 45 %: ook VA-ECMO. Met een voldoende output: het beleid voortzetten.
  - **V7.** Boven 400 mL/u: terug naar de OK. Boven 200 mL/u na correctie van de stolling: ook terug naar de OK.
    Daarvoor: eerst de stolling corrigeren.
  - **K6.** Met pacing: tijdelijk pacen, dagelijks de drempels testen en afwachten of de geleiding herstelt. Zonder
    pacing: eerst pacen, en er valt geen besluit. Een definitieve pacemaker is in de eerste 7 tot 10 dagen te vroeg.
  - **K1.** VA-ECMO als de output te laag blijft (CI onder 1,5 en ScvO2 onder 35 %).
- Voor de andere casussen gelden algemene regels, met drempels uit het register:
  - re-exploratie bij een tamponadebeeld of veel bloedverlies (drempels in mmHg en mL/kg/u);
  - reïntubatie als de saturatie te laag blijft ondanks high flow of CPAP, of bij een zeer lage saturatie;
  - anders "geen ingreep", met een vraag naar je onderbouwing als je iets anders voorstelt.
- De vaste besluitteksten zijn weg.
- In V4 telt een MDO als het bespreken van mechanische ondersteuning, en een verdedigbaar voorstel als een tijdig
  besluit. In V7 en K6 is een verdedigbaar voorstel in het MDO een eigen verwachte handeling. In V2 telt een
  overgenomen voorstel tot re-exploratie.
- De goede voorbeeldruns van V4, V7 en K6 doen hun voorstel zodra het overleg begint.

**De debrief (F4).**
- Een nieuw paneel "MDO: besluit met het team". Per overleg zie je:
  - de toestand toen;
  - je voorstel en onderbouwing;
  - wat het team besloot en waarom, en wat er werd uitgevoerd;
  - welke overwegingen je onderbouwing noemde (een trefwoordcontrole, geen oordeel over de inhoud);
  - voor en tegen per optie, en wat het team weegt.
- Het verslag dat je kunt downloaden, heeft hetzelfde hoofdstuk. Bij de persoonlijke punten staat per MDO of het team
  je voorstel overnam.

**De MDO-module.**
- De module houdt de voorbesprekingen in het hartteam: M1 (TGA), M2 (Fallot) en M3 (aortaklepstenose).
- M4 (mechanische ondersteuning na klepvervanging) is opgegaan in het MDO-moment van V4. De module noemt niet welke
  casus dat is, want dat zou de casus verklappen.

## Eigen controle aan het eind

Ik heb in elke casus elk voorstel gedaan, in de goede run en zonder behandeling, vroeg en later. Ik las de antwoorden
van het team zoals een clinicus ze zou lezen. Ook heb ik de schermen op beide formaten nagekeken. Gevonden en meteen
opgelost:

- *Een zelf bijeengeroepen overleg werd direct gevolgd door het geplande.* In K6 kwam het team twee keer kort na elkaar
  bij elkaar. Nu neemt een eerder overleg in een complexe casus de plaats in van het geplande, met dezelfde rollen.
- *Reïntubatie bij een lage saturatie zonder enige ondersteuning.* In V6 zonder behandeling koos het team voor
  reïntubatie bij een saturatie van 80 %, zonder dat er zuurstof of CPAP was geprobeerd. Nu eerst zuurstof en
  ademondersteuning opschalen. Reïntubatie volgt als dat onvoldoende helpt, of bij een zeer lage saturatie. Het team
  kijkt naar de echte saturatie: het ziet de patiënt, ook als de saturatiemeter geen signaal heeft.
- *Een re-exploratie die al op de chirurg wachtte, telde niet.* Het team zei "geen reden voor re-exploratie" terwijl
  die al was aangevraagd. Nu: "De re-exploratie is al aangevraagd."
- *Dubbele antwoorden.* "Nog niet: begin met inotropie …" werd gevolgd door "Het team kiest: geen ingreep nu. Akkoord,
  maar niet afwachten: begin met inotropie …". De teksten zijn herschreven: eerst waarom het voorstel niet past, dan het
  besluit van het team, zonder herhaling en zonder tweede "akkoord". Een test bewaakt dat.
- *De pacemakertekst in casussen zonder geleidingsprobleem.* In V4 zei het team "eerst afwachten of de geleiding
  herstelt". Zonder pacing zegt het team nu dat het geen reden ziet.
- *Een fout in de schermopmaak uit een eerdere ronde.* De klasse voor succesmeldingen (`.ok`) had dezelfde naam als de
  indeling van het OK-scherm. Daardoor stonden zulke meldingen in een kolom van 330 pixels, in dialogen en nu ook in de
  debrief. De indeling van het OK-scherm heet nu `.ok-screen`.
- *Het einde van de casus viel over het besluit van het team heen.* In K6 eindigt de casus direct na het overleg, en het
  eindvenster bedekte het antwoord. Het eindvenster wacht nu tot je het overleg sluit.

Na de controle halen alle elf goede voorbeeldruns 100 en stabiliseren ze. K6 duurt 12 s langer (431 s): de casus wacht
op het overleg.

**Overig.**
- Scenarioversie 0.7.0. De engine is niet veranderd (0.4.0).
- Vijf nieuwe registerparameters (`team.mdo_*`), alle placeholder: de drempels voor re-exploratie en reïntubatie in de
  algemene regels.
- Nieuwe of aangepaste scripts in `scripts/dev/`:
  - `ronde5b_content.py`: de inhoud, reproduceerbaar;
  - `mdo_course.ts`: de toestand in de voorbeeldruns, voor de regels;
  - `probe_r5b_mdo.ts`: wat het team in elke casus op elk voorstel zegt;
  - `fps_icu.mjs`: meet nu ook V4.

## Tests

| Onderdeel | Resultaat |
| --- | --- |
| Vitest | 399 van 399, 16 bestanden (was 369). Nieuw: `content/test/ronde5b.test.ts` met 28 tests (F1–F4 en de eigen controle) en `apps/web/src/level.test.ts` met 2 tests |
| ESLint en TypeScript strict | 0 meldingen |
| End-to-end op de build | 209 van 209 (was 201). Nieuw: drie niveaus, het filter op complex, het geplande MDO dat zelf opent, de klok die stilstaat, een voorstel dat het team niet overneemt, zelf het team bijeenroepen, de debrief en de MDO-module. Alle voorbeeldruns, ook met MDO, via de vensters |
| Schermafbeeldingen | 36 schermen op 1366×768 en 1920×1080 (was 32), zonder consolefouten of overloop. Nieuw: `ic-list-complex`, `dlg-mdo`, `dlg-mdo-besluit` en `debrief-mdo` |
| Beeldsnelheid IC-scherm (headless, softwarerendering, 8×) | 60 beelden/s op beide formaten (V2 en V4) |

## Eerlijk over de grenzen

- **De regels zijn een eerste opzet van de bouwer.** Wanneer een voorstel verdedigbaar is, welke drempels gelden en wat
  het team weegt, moeten experts vaststellen (V64–V69). Wat een casus niet regelt, krijgt een algemene regel of "geen
  reden". Een clinicus kan daar soms anders over denken, bijvoorbeeld over VA-ECMO in K7.
- **Drie casussen zijn complex.** Welke casussen complex horen te zijn, en of complex meer moet zijn dan "met een
  MDO-moment", is een keuze voor experts.
- **Het team kijkt naar het moment, niet naar het beloop.** Het weegt de toestand van dat moment, niet hoe lang die al
  zo is. Een productie die een uur boven 200 mL/u blijft, ziet het niet anders dan een korte piek.
- **De onderbouwing wordt niet inhoudelijk beoordeeld.** Alleen een trefwoordcontrole laat zien welke overwegingen je
  noemde. Het oordeel van het team volgt je keuze en de toestand.
- **Een definitieve pacemaker** wordt in geen casus nu overgenomen en is nooit gesimuleerd. De optie staat er, zodat de
  keuze in elke casus dezelfde is.
- **Een gepland MDO dat niet beantwoord wordt, houdt de casus open.** In de app staat de klok dan stil. In een run
  zonder voorstel (de tests) blijft het overleg open en eindigt de casus niet gestabiliseerd.
