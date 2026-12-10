# Werkplan: bouwen met meerdere AI-bouwers

November 2026. Hoe het project verder gaat met twee bouwsessies tegelijk, een onafhankelijke reviewer en een vaste
manier om van model te wisselen. Fysica eerst; VR en instrumentgrepen liggen stil.

## In het kort

- **Twee sporen tegelijk:** OK (rondes 10–13) en IC (6b-A, 8c, later 6b-B), elk met een eigen Opus 5.5-sessie,
  branch, werkstand en nummerreeks.
- **Opschalen naar Fable 5.2** alleen voor afgebakende ontwerp- en debugvragen, altijd na jouw "ja", hooguit een
  kwart van het weekbudget.
- **Reviewer:** GPT-6.2 in Codex, blind, naar gewicht: reviewtype R0–R3 en RH bepaalt model en reasoning (Sol High
  tot Astra High; Extra High alleen met reden, nooit Max). Het overleg plant met de skill `review-plannen`.
- **Poort:** een PR gaat pas in `main` als de CI groen is en de review verwerkt is.
- **Geheugen:** de werkstand in `docs/sporen/`, niet de chat.
- **Jij** keurt criteria goed, weegt de review en voegt samen. Dat is de beperkende factor; daarom bundelen de bouwers
  hun vragen.
- **Unity:** nee, nu niet. **ChatGPT fine-tunen:** nee. Zie onderaan.

## Rollen

| Rol | Model | Waar | Wanneer |
| --- | --- | --- | --- |
| Bouwer OK-spoor | Opus 5.5 | Claude Code, sessie 1 | Rondes 10, 11, 12, 13 |
| Bouwer IC-spoor | Opus 5.5 | Claude Code, sessie 2 | Ronde 6b-A, daarna 8c |
| Fysica-ontwerper | Fable 5.2 | Subagent in de bouwsessie | Na jouw "ja", volgens de regels in `CLAUDE.md` |
| Uitvoerder | Sonnet 5.5 | Subagent in de bouwsessie | Mechanisch werk, na jouw "ja" |
| Reviewer | GPT-6.2 Sol of Astra, naar reviewtype | Codex (ChatGPT) | R1–R3, volgens de wachtrij in `docs/sporen/overleg.md` |
| Planner | Opus 5.5 | De claude.ai-projectchat | Keuzes die beide sporen raken, het rondeplan op hoofdlijnen |
| Eindoordeel | jij | | Criteria, review afwegen, samenvoegen |

## Waarom twee sporen botsen niet

OK en IC raken nauwelijks dezelfde code: de OK zit in `apps/web/src/ok/` en eigen registers, de IC in de engine,
scenario's, scoring en content. Wat ze wel delen, is zo geregeld:

| Gedeeld | Regeling |
| --- | --- |
| Formaten (runlog, replay, export), registerschema, `eslint.config.js`, `CLAUDE.md` | Alleen na jouw akkoord, in een eigen PR |
| `docs/assumptions.md`, `docs/open-questions.md` | Eigen nummerreeks per spoor (OK A200/V200, IC A400/V300); `.gitattributes` voegt toevoegingen van beide branches samen bij het rebasen |
| Het rondeplan | Elke nieuwe ronde in een eigen bestand `docs/rondes/ronde-<N>.md`; in het rondeplan alleen de overzichtsregel |
| De lijst met hulpscripts | Uit `CLAUDE.md` gehaald, nu in `scripts/dev/README.md` met een sectie per spoor |
| Regressie in het andere spoor | De CI draait alle tests van beide sporen bij elke PR |

## Accounts en kosten

| Optie | Per maand | Past bij |
| --- | --- | --- |
| **Claude Max 5x + ChatGPT Plus** (advies) | ongeveer $120 | Twee sporen tegelijk, Fable regelmatig bij het ontwerp van rondes 10–12 en 6b-A |
| 2× Claude Pro + ChatGPT Plus | ongeveer $60, plus credits voor Fable | Fable bijna nooit nodig |

Op Pro valt Fable buiten je limiet en betaal je het met credits; op Max mag tot de helft van het weekbudget naar
Fable. Met één account staan beide sessies bovendien in hetzelfde claude.ai-project. Twee sessies tegelijk verbruiken
sneller: kijk na de eerste week met `/usage` en stel bij. Kies maandelijks, geen jaarabonnement.

Kies je toch twee Pro-accounts: alles wat de bouwers nodig hebben staat in de repo; koppel GitHub aan beide accounts;
de claude.ai-projectdocs ziet alleen het eerste account. Twijfel je over de voorwaarden, vraag het Anthropic support.

ChatGPT Plus is genoeg voor de reviewer: een review is één grote opdracht. Op Plus is het aantal Astra-berichten per
vijf uur beperkt; daarom een review naar gewicht (skill `review-plannen`). Een review op Max of Extra High kan de
limiet in minuten opmaken (29 november: drie keer op in een paar uur); de afbakening van de opdracht scheelt meer dan
de instelling. Nooit Ultrafast (sneller, niet slimmer, en een veelvoud van het verbruik).

## GitHub: wat er al is en wat jij nog doet

Al geregeld: de repo `596631mkdocs-cell/Cardiochirurgie-Simulator` staat privé op GitHub en de Claude-sessies pushen
ernaar. Voor de bouwers hoef je niets te installeren.

Nieuw in de branch `werkwijze-meerdere-bouwers`:
- `.github/workflows/ci.yml`: test, lint, typecheck, build en end-to-end bij elke PR en elke push naar `main`. Op
  deze branch nagelopen: 521 tests en 240 end-to-endcontroles groen; een run duurt naar schatting 10–15 minuten.
- `.github/pull_request_template.md`, `AGENTS.md` (reviewer), `.claude/agents/` (Fable en Sonnet als subagent),
  `.gitattributes`, `docs/sporen/`, `docs/rondes/`, `scripts/dev/README.md`, dit werkplan, en `CLAUDE.md` met de
  nieuwe secties.

Wat jij doet, eenmalig:

1. **De PR van deze branch samenvoegen** als de CI groen is (tabblad *Checks*). Een privérepo op een gratis account
   heeft een beperkt aantal gratis Actions-minuten per maand; het verbruik staat onder *Settings → Billing*. Met
   10–15 minuten per run is dat ruim genoeg voor een paar PR's per week.
2. **`main` beveiligen:** *Settings → Branches* (of *Rules → Rulesets*): PR verplicht, check `CI / checks` verplicht.
   Voor privérepo's vraagt GitHub daarvoor GitHub Pro; als student krijg je dat gratis via het GitHub Student
   Developer Pack (education.github.com). Zonder Pro bewaakt `CLAUDE.md` de regel, maar dwingt GitHub hem niet af.
3. **Codex aan GitHub koppelen** voor de reviewer en deze repo toestaan. Codex leest `AGENTS.md`.
4. **Alleen bij twee Claude-accounts:** ook het tweede account aan GitHub koppelen.
5. **Optioneel, alleen voor zelf draaien of de fps meten:** GitHub Desktop, de repo clonen, Node 22 en pnpm
   (`corepack enable`), dan `pnpm install` en `pnpm dev`.

## Welke chats

Per ronde een **nieuwe** sessie; de werkstand draagt de stand over.

**OK-bouwer** (Claude Code, Opus 5.5, deze repo):

> Je bent de bouwer van het OK-spoor. Lees `CLAUDE.md` en `docs/sporen/ok.md`. Werk de acceptatiecriteria van ronde 10
> uit in `docs/rondes/ronde-10.md` en leg ze, met de beslispunten uit de werkstand, in één bericht aan mij voor. Bouw
> nog niets. Volg de regels voor modelwissels.

**IC-bouwer** (Claude Code, Opus 5.5, deze repo, tegelijk):

> Je bent de bouwer van het IC-spoor. Lees `CLAUDE.md` en `docs/sporen/ic.md`. Werk ronde 6b-A uit in
> `docs/rondes/ronde-6b-A.md`, alleen met wat zonder de vragenlijst kan, en leg de criteria met de beslispunten in één
> bericht aan mij voor. Bouw nog niets. Volg de regels voor modelwissels.

Na jouw akkoord, in dezelfde sessie:

> Akkoord (eventueel: met deze wijzigingen ...). Bouw de ronde volgens `CLAUDE.md`, werk verslag, aannames, open
> vragen en werkstand bij, push de branch en open een pull request met het sjabloon.

**Review** (Codex, model en reasoning volgens het reviewtype): het overleg geeft de prompt, met afbakening, zodra
de review aan de beurt is (skill `review-plannen`). De kern:

> Beoordeel pull request #<nummer> in deze repo volgens `AGENTS.md`. Begin met stap 1 (blind).

**Review verwerken** (bouwsessie van dat spoor):

> Hier is de review van Astra: <plak het verslag>. Speel elke bevinding na met een probe. Verwerk wat klopt, wijs met
> reden af wat niet klopt, zet beide in het verslag van de ronde, en werk de pull request bij.

Daarna voeg jij samen.

## De cyclus per ronde, en jouw tijd

| Stap | Wie | Jouw tijd (schatting) |
| --- | --- | --- |
| 1. Criteria uitwerken, beslispunten gebundeld | Bouwer, eventueel met de fysica-ontwerper | – |
| 2. Criteria en beslispunten goedkeuren | Jij | 15–30 min |
| 3. Bouwen: tests eerst, dan code; eigen controle met probes | Bouwer | – |
| 4. PR; de CI draait | Bouwer, CI | – |
| 5. Blinde review (bij inhoudelijke PR) | Astra | 5 min om te starten en door te zetten |
| 6. Bevindingen naspelen, verwerken of weerleggen | Bouwer | – |
| 7. Samenvoegen | Jij | 5–10 min |

Twee sporen betekent twee keer stap 2 en 7 per cyclus. Plan ze op vaste momenten in de week, dan wachten de bouwers
niet op elkaar en niet op jou: een bouwer zonder antwoord werkt door op wat zonder beslissing kan.

## Modelwissels

De regels staan in `CLAUDE.md`, sectie "Modelkeuze en wisselen". De bouwer wisselt nooit zelf. Bij een vaste
aanleiding (twee mislukte pogingen op dezelfde fysicatest, numerieke instabiliteit, het ontwerp van een nieuwe
fysicaronde, een wijziging van formaten of API) pauzeert hij en stuurt een kort voorstel: wat, waarom met bewijs, hoe,
verwacht verbruik, en wat hij zonder wissel doet. Jij zegt ja of nee. Bij ja zet hij een subagent in
(`fysica-ontwerper` op Fable 5.2, of `uitvoerder` op Sonnet 5.5) met één scherpe vraag en de uitvoer van de test, en
bewijst het antwoord zelf met tests. Of jij wisselt de hele sessie met `/model` (Fable dan op effort High, niet Max).
Zonder antwoord werkt hij door met Opus en zet hij het voorstel in de werkstand.

Wordt de modelnaam in `.claude/agents/fysica-ontwerper.md` ooit niet herkend, zet daar dan `model: claude-fable-5-2`.

## Volgorde, fysica eerst

| Spoor | Nu | Daarna |
| --- | --- | --- |
| OK | Ronde 10: pincet, twee instrumenten (desktop) | 11: vervormbaar weefsel (XPBD); 12: draad en knopen; 13: canulatie (wacht op de chirurg) |
| IC | Ronde 6b-A: coëfficiënten naar het register, V51–V53, V76, ademprikkel, gevoeligheidsanalyse | 8c: wat als in de IC; 6b-B: kalibratie zodra de vragenlijst is ingevuld |

Eén beslispunt staat al klaar: eversie met het pincet vraagt vervormbaar weefsel uit ronde 11. Het voorstel in de
werkstand van de OK is ronde 10 met het huidige weefsel en eversie in ronde 11.

**Mijlpaal voor de onderzoeksgroep:** na rondes 10, 11 en 6b-A. Dan zit er een steek met twee instrumenten op weefsel
dat vervormt in de OK, en een IC waarvan zichtbaar is welke parameters het beloop bepalen. Laat dat zien met de vraag
welke grootheden zij kunnen inschatten.

Experts kunnen zelden zeggen wat er precies gebeurt na middel X, wel de richting, de grootteorde, het tijdsverloop in
bereiken en wat er onwaarschijnlijk uitziet. Daarom: de gevoeligheidsanalyse kiest de weinige parameters die ertoe
doen, de vragenlijst gaat alleen daarover, en voor het predictiemodel op termijn is retrospectieve data van de eigen
IC (met toestemming van METC en privacyfunctionaris) de sterkste bron. Voor de OK blijft het fysieke oefenkussen
(`docs/kalibratie/R7-oefenkussen.md`) de toets.

## Risico's

| Risico | Wat we doen |
| --- | --- |
| Jij wordt de flessenhals | Beslissingen gebundeld, vaste momenten, bouwers werken door op wat zonder beslissing kan |
| Weekbudget op door twee sporen en Fable | Fable hooguit een kwart; na een week `/usage`; ronde opknippen boven 70 % |
| Placeholders worden ongemerkt "waarheid" | Elke nieuwe waarde staat in de PR; alles blijft placeholder tot een expert of meting beslist |
| Reviewer gaat denken als de bouwer | Blind in stap 1; geen fine-tuning; `AGENTS.md` aanscherpen na elke review |
| Drie modellen eens is geen bewijs | Een bevinding of claim telt pas als een test of probe hem laat zien |
| Een sessie verliest de draad | Nieuwe sessie per ronde; werkstand aan het eind van elke sessie gepusht |

## Unity

Niet nu. De engine, scoring, replay en OK-fysica zijn deterministische TypeScript en draaien in de browser als één
bestand; dat is wat je voor de onderzoeksgroep en voor exacte replay nodig hebt. Een overstap kost een herbouw van de
OK in C# en twee implementaties van dezelfde fysica.

Opnieuw bekijken, op meting:
- als de OK met het weefsel van ronde 11 op een gewone laptop met een echte videokaart onder de 30 beelden per seconde
  blijft, ook na optimaliseren (de 10 beelden/s uit ronde 9 zijn softwarerendering zonder videokaart; meet met
  `e2e/fps.mjs` op je eigen computer);
- of als je later instrumentgrepen of een haptisch apparaat aansluit waarvan de software alleen native werkt.
Ook dan gaat alleen de OK-weergave over; de fysica blijft in TypeScript met de huidige tests als referentie.

## Fine-tunen

Niet doen. De reviewer heeft `AGENTS.md`, de repo en de tests; meer heeft hij niet nodig. Fine-tunen op jouw eigen werk
en oordelen maakt hem minder onafhankelijk, bindt je aan één modelversie en helpt niet bij de echte onzekerheid
(klinische grootteordes): die los je op met metingen, bronnen en experts. Wat wel helpt: `AGENTS.md` aanscherpen na
elke review (wat miste hij, wat was ruis).
