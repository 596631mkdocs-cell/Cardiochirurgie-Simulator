# Werkplan: bouwen met meerdere AI-bouwers

November 2026. Hoe het project verder gaat met twee bouwsessies tegelijk, een onafhankelijke reviewer en een vaste
manier om van model te wisselen. Fysica eerst; VR en instrumentgrepen liggen stil.

## In het kort

- **Unity:** nee, nu niet. Zie "Unity" onderaan voor wanneer wel.
- **ChatGPT fine-tunen:** nee. Zie "Fine-tunen" onderaan.
- **Bouwers:** Opus 5.5 bouwt, op twee sporen tegelijk (OK en IC), elk in een eigen sessie en branch.
- **Opschalen:** Fable 5.2 (effort High) alleen voor afgebakende ontwerp- en debugvragen, altijd na jouw "ja".
- **Reviewer:** Astra 6.2 Max in Codex beoordeelt elke pull request blind, volgens `AGENTS.md`.
- **Poort:** een pull request gaat pas in `main` als de CI groen is en de review verwerkt is.
- **Geheugen tussen sessies en accounts:** `docs/sporen/ok.md` en `docs/sporen/ic.md`, niet de chat.

## Rollen

| Rol | Model | Waar | Wanneer |
| --- | --- | --- | --- |
| Bouwer OK-spoor | Opus 5.5 | Claude Code, sessie 1 | Rondes 10, 11, 12, 13 |
| Bouwer IC-spoor | Opus 5.5 | Claude Code, sessie 2 | Ronde 6b-A, daarna 8c |
| Fysica-ontwerper | Fable 5.2, High | Subagent in de bouwsessie | Na jouw "ja", volgens de regels in `CLAUDE.md` |
| Uitvoerder | Sonnet 5.5 | Subagent in de bouwsessie | Mechanisch werk, na jouw "ja" |
| Reviewer | Astra 6.2, Max | Codex (ChatGPT) | Elke pull request |
| Planner | Opus 5.5 | Deze claude.ai-projectchat | Rondeplan, keuzes, vragen zoals deze |
| Eindoordeel | jij | | Criteria goedkeuren, review afwegen, samenvoegen |

Waarom twee sporen en niet twee bouwers op één ronde: twee modellen in dezelfde bestanden geven conflicten en
tegenstrijdige placeholders. OK en IC raken nauwelijks dezelfde code: de OK zit in `apps/web/src/ok/` en eigen
registers, de IC in de engine, scenario's en scoring. Wat ze wel delen (formaten, schema, `CLAUDE.md`) mag alleen na
jouw akkoord veranderen. Aannames en vragen hebben per spoor een eigen nummerreeks, zodat er geen dubbele nummers
ontstaan.

## Accounts en kosten

| Optie | Per maand | Past bij |
| --- | --- | --- |
| **Claude Max 5x + ChatGPT Plus** (advies) | ongeveer $120 | Twee sporen tegelijk, Fable regelmatig voor het ontwerp van rondes 10–12 |
| 2× Claude Pro + ChatGPT Plus | ongeveer $60, plus credits voor Fable | Fable bijna nooit nodig |

Waarom Max in dit plan: op Pro valt Fable buiten je limiet en betaal je het met credits; op Max mag tot de helft van
het weekbudget naar Fable. Dit plan zet Fable in bij het ontwerp van elke nieuwe OK-ronde en bij vastgelopen fysica,
dus regelmatig. Met één account staan beide sessies ook in hetzelfde claude.ai-project. Twee sessies tegelijk
verbruiken wel sneller; kijk na een week met `/usage` en stel bij. Kies maandelijks, geen jaarabonnement: plannen en
limieten veranderen vaak.

Neem je toch twee Pro-accounts: alles wat beide bouwers nodig hebben staat al in de repo (`CLAUDE.md`, `docs/`,
`docs/sporen/`). De claude.ai-projectdocs ziet het tweede account niet; gebruik die alleen voor de planner. Koppel
GitHub aan beide accounts. Twijfel je over de voorwaarden, vraag het Anthropic support.

ChatGPT Plus is genoeg voor de reviewer: een review is één grote opdracht, geen urenlange sessie. Let op de limiet
voor Astra (op Plus een beperkt aantal berichten per vijf uur) en draai de review op Max, niet op Ultrafast
(Ultrafast is sneller, niet slimmer, en kost een veelvoud).

## GitHub: wat er al is en wat jij nog doet

Al geregeld: de repo `596631mkdocs-cell/Cardiochirurgie-Simulator` staat privé op GitHub, en de Claude-sessies
pushen ernaar. Je hoeft voor de bouwers niets te installeren.

Nieuw in deze branch (`werkwijze-meerdere-bouwers`):
- `.github/workflows/ci.yml`: draait test, lint, typecheck, build en end-to-end bij elke pull request en elke push
  naar `main`.
- `.github/pull_request_template.md`: het sjabloon voor elke ronde-PR.
- `AGENTS.md`: de instructies voor de reviewer.
- `.claude/agents/`: de subagents `fysica-ontwerper` (Fable) en `uitvoerder` (Sonnet).
- `docs/sporen/`: de werkstand per spoor.
- `CLAUDE.md`: twee nieuwe secties ("Twee sporen" en "Modelkeuze en wisselen"), en samenvoegen via PR.

Wat jij doet, eenmalig:

1. **Deze branch samenvoegen.** Open op GitHub de pull request van `werkwijze-meerdere-bouwers`, kijk of de CI
   (tabblad *Checks*) groen wordt, en voeg samen. Daarna draait de CI vanzelf bij elke PR. Een privérepo op een
   gratis account heeft een beperkt aantal gratis Actions-minuten per maand; je ziet het verbruik onder
   *Settings → Billing*.
2. **`main` beveiligen.** *Settings → Branches* (of *Rules → Rulesets*): voor `main` een PR verplicht en de check
   `CI / checks` verplicht. Let op: voor privérepo's vraagt GitHub hiervoor een betaald plan (GitHub Pro). Als student
   krijg je GitHub Pro gratis via het **GitHub Student Developer Pack** (education.github.com). Zonder Pro werkt het
   ook: dan bewaakt `CLAUDE.md` de regel, maar GitHub dwingt hem niet af.
3. **Codex aan GitHub koppelen** voor de reviewer: in ChatGPT bij Codex de GitHub-koppeling aanzetten en deze repo
   toestaan. Codex leest `AGENTS.md` uit de repo.
4. **Bij twee Claude-accounts:** het tweede account ook aan GitHub koppelen (zelfde GitHub-account, zelfde repo).
5. **Optioneel, alleen als je zelf lokaal wilt draaien of de fps op je eigen computer wilt meten:** installeer
   GitHub Desktop (desktop.github.com), log in, *Clone repository* → deze repo. Daarnaast Node 22 en pnpm
   (`corepack enable`), dan `pnpm install` en `pnpm dev`. Voor het bouwen is dit niet nodig.

## Welke chats

Open per ronde een **nieuwe** sessie: lange chats verliezen detail, en de werkstand draagt de stand over.

**Sessie OK-bouwer** (Claude Code, Opus 5.5, deze repo):

> Je bent de bouwer van het OK-spoor. Lees `CLAUDE.md` en `docs/sporen/ok.md`. Werk de acceptatiecriteria van ronde 10
> uit in `docs/rondeplan.md`, volgens het patroon van ronde 9 (eerst zelf kijken, dan criteria met een test, dan wat
> experts vooraf vastleggen). Stop daarna en leg ze aan mij voor; bouw nog niets. Volg de regels voor modelwissels.

**Sessie IC-bouwer** (Claude Code, Opus 5.5, deze repo, tegelijk met de vorige):

> Je bent de bouwer van het IC-spoor. Lees `CLAUDE.md` en `docs/sporen/ic.md`. Werk ronde 6b-A uit als eigen sectie in
> `docs/rondeplan.md` met acceptatiecriteria, alleen met wat zonder de vragenlijst kan. Stop daarna en leg ze aan mij
> voor. Volg de regels voor modelwissels.

Na jouw akkoord op de criteria, in dezelfde sessie:

> Akkoord met de criteria (eventueel: met deze wijzigingen ...). Bouw de ronde volgens `CLAUDE.md`, werk verslag,
> aannames, open vragen en werkstand bij, push de branch en open een pull request met het sjabloon.

**Review** (Codex, GPT-6.2 Astra, effort Max):

> Beoordeel pull request #<nummer> in deze repo volgens `AGENTS.md`. Begin met stap 1 (blind).

**Review verwerken** (terug in de bouwsessie, of een nieuwe sessie op hetzelfde spoor):

> Hier is de review van Astra: <plak het verslag>. Speel elke bevinding na met een probe. Verwerk wat klopt, wijs met
> reden af wat niet klopt, zet beide in het verslag van de ronde, en werk de pull request bij.

Daarna voeg jij samen. **Planner** (deze projectchat): voor keuzes die beide sporen raken, het rondeplan op hoofdlijnen
en vragen zoals deze.

## De cyclus per ronde

1. Criteria uitwerken (bouwer, eventueel met de fysica-ontwerper na jouw "ja").
2. Jij keurt de criteria goed.
3. Bouwen: eerst tests, dan code; eigen controle met probes.
4. Pull request; de CI draait.
5. Review door Astra, blind.
6. Bouwer speelt elke bevinding na en verwerkt of weerlegt.
7. Jij voegt samen. De werkstand staat klaar voor de volgende ronde.

## Modelwissels

De regels staan in `CLAUDE.md`, sectie "Modelkeuze en wisselen". Samengevat: de bouwer wisselt nooit zelf. Bij een
vaste aanleiding (twee mislukte pogingen op dezelfde fysicatest, numerieke instabiliteit, het ontwerp van een nieuwe
fysicaronde, een wijziging van formaten of API) pauzeert hij en stuurt een kort voorstel: wat, waarom met bewijs,
hoe, verwacht verbruik, en wat hij zonder wissel doet. Jij zegt ja of nee. Bij ja zet hij een subagent in
(`fysica-ontwerper` op Fable 5.2, of `uitvoerder` op Sonnet 5.5) en controleert het resultaat met tests; of jij wisselt
de hele sessie met `/model`. Zonder antwoord werkt hij door met Opus en zet het voorstel in de werkstand.

Werkt de subagent op Fable niet (bijvoorbeeld omdat de modelnaam in `.claude/agents/fysica-ontwerper.md` niet wordt
herkend), zet dan `model: claude-fable-5-2` in dat bestand, of wissel de sessie met `/model`.

## Volgorde, fysica eerst

| Spoor | Nu | Daarna |
| --- | --- | --- |
| OK | Ronde 10: pincet, twee instrumenten | 11: vervormbaar weefsel (XPBD); 12: draad en knopen; 13: canulatie (wacht op de chirurg) |
| IC | Ronde 6b-A: coëfficiënten naar het register, V51–V53, V76, ademprikkel, gevoeligheidsanalyse | 8c: wat als in de IC; 6b-B: kalibratie zodra de vragenlijst is ingevuld |

Experts kunnen zelden zeggen wat er precies gebeurt na middel X, maar wel de richting, de grootteorde, het
tijdsverloop in bereiken en wat er onwaarschijnlijk uitziet. Daarom: de gevoeligheidsanalyse bepaalt welke weinige
parameters ertoe doen, de vragenlijst gaat alleen daarover, en voor het predictiemodel op termijn is retrospectieve
data van de eigen IC (met toestemming van METC en privacyfunctionaris) de sterkste bron. Voor de OK blijft het fysieke
oefenkussen (`docs/kalibratie/R7-oefenkussen.md`) de toets.

## Unity

Niet nu. De engine, scoring, replay en de OK-fysica zijn deterministische TypeScript en draaien in de browser als één
bestand; dat is precies wat je voor de onderzoeksgroep en voor exacte replay nodig hebt. Een overstap kost een
herbouw van de OK in C# en twee implementaties van dezelfde fysica.

Wanneer wel opnieuw bekijken, op meting en niet op gevoel:
- als de OK met het weefsel van ronde 11 op een gewone laptop met een echte videokaart onder de 30 beelden per
  seconde blijft, ook na optimaliseren (de 10 beelden/s in het verslag van ronde 9 zijn softwarerendering zonder
  videokaart en zeggen daar niets over; meet met `e2e/fps.mjs` op je eigen computer);
- of als je later instrumentgrepen of een haptisch apparaat aansluit waarvan de software alleen native werkt.
Ook dan gaat alleen de OK-weergave over; de fysica blijft in TypeScript met de huidige tests als referentie.

## Fine-tunen

Niet doen. Een reviewer hoeft niet bijgeleerd te worden: hij heeft `AGENTS.md`, de repo en de tests. Fine-tunen op
jouw eigen werk en oordelen maakt hem juist minder onafhankelijk: hij gaat denken zoals de bouwer, en dan vindt hij
minder. Fine-tunen is ook duur, bindt je aan één modelversie, en helpt niet bij de echte onzekerheid (klinische
grootteordes): die los je op met metingen, bronnen en experts, niet met een ander model. Wat wel helpt: `AGENTS.md`
aanscherpen na elke review (wat miste hij, wat was ruis).
