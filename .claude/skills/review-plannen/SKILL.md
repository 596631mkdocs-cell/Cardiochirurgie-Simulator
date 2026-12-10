---
name: review-plannen
description: Bepaal voor een pull request of review-issue het reviewtype (R0–R3, RH), model en reasoning, zet het in de reviewwachtrij en geef de Codex-prompt zodra de review aan de beurt is. Voor het overleg; gebruik bij elke nieuwe of bijgewerkte pull request, een verwerkte review, of /review-plannen <nr>.
argument-hint: "[pull request of review, bijvoorbeeld 59 of R11.2]"
---

# Reviews plannen

Pull request of review: $ARGUMENTS

Doel: méér onafhankelijke reviews uit dezelfde Codex-limiet, niet minder controle. Het overleg beslist dit zelf;
de gebruiker plakt alleen de prompt. Een afgebroken of onvolledige review is nooit een goedkeuring.

## 1. Reviewtype

Het **domein** (de paden die de pull request raakt) bepaalt het minimale type; de **omvang** bepaalt de afbakening
en de reasoning. Het zwaarste pad telt. Afwijken mag, met één regel reden in de wachtrij.

| Raakt | Minimaal | Model en reasoning (voorlopige hypothese) |
| --- | --- | --- |
| Alleen `docs/`, `scripts/dev/`, `scripts/werk/`, `.claude/`, `CLAUDE.md`, `AGENTS.md`, CI | **R0**: CI, tegenlezing niet nodig | geen externe review |
| UI-spoor: `apps/web/src/screens/`, stijlen, zonder rekenwerk of meldingsinhoud | **R0** plus het speelmoment van de gebruiker | geen externe review |
| Registerwaarden of `content/` binnen een bestaand mechanisme; een bugfix in `packages/scenario` of web-logica; acceptatiecriteria van één afgebakende functie | **R1**: gerichte reguliere review | GPT-6.2 Sol, High |
| `packages/physio-engine`, `packages/scoring`, OK-fysica (`apps/web/src/ok/` met `sim`, weefsel, contact, naald), numerieke berekeningen; runlog-, replay- of exportformaat; registerschema | **R2**: complexe inhoudelijke review | GPT-6.2 Astra, **Medium** bij één mechanisme en een kleine diff; **High** bij meerdere mechanismen, numeriek subtiel werk of een bundel |
| Een nieuw fysisch of fysiologisch model (een ander numeriek schema, een nieuw weefsel- of circulatiemodel), een architectuurwijziging over meer dan één package-API, een uitzonderlijk wiskundig vraagstuk | **R3**: fundamentele review | GPT-6.2 Astra, High. **Extra High alleen** met een reden in de wachtrij: een High-review escaleerde, of een eerdere High-review miste aantoonbaar iets op dit onderdeel. Nooit Max of Ultra. |
| Het herstel na een review | **RH**: gerichte hercontrole | zie stap 3 |

Een bugfix in een R2-domein blijft R2, maar smal afgebakend (Medium). Een nieuw mechanisme binnen een bestaand model
(bijvoorbeeld een snede in het bestaande kussen) is R2 High, geen R3.

## 2. Afweging, alleen waar nodig

Voor R0–R2 volgens de tabel volstaat de tabel. Wijk je af, of is het R3, beantwoord dan in de wachtrij in één
regel per vraag:
1. Hoe ernstig is het als het niet klopt? 2. Hoe waarschijnlijk missen de tests een relevante fout?
3. Wat voegt een onafhankelijke reviewer toe boven de tegenlezer? 4. Welke onderdelen moeten echt beoordeeld worden?
5. Wat is het lichtste model en de laagste reasoning waarmee het verantwoord kan? 6. Nu, of bundelen?

Gebruik de afweging om te prioriteren, niet om een noodzakelijke review zonder onderbouwing over te slaan.

## 3. Hercontrole (RH)

Eerst zonder Codex: het overleg speelt de proef van elke blokkerende bevinding zelf na, op `main` en op de
herstelbranch, en zet dan "Akkoord overleg: #<nr>" (zoals in CLAUDE.md, "Samenvoegen"). Dat dekt de vier vragen van
een hercontrole: is de bevinding opgelost, introduceert het herstel iets nieuws, faalt de nieuwe test zonder het
herstel (zet het herstel terug en draai de test), en halen de eerdere criteria het nog.

Een hercontrole door Codex alleen als het herstel groot is of nieuwe logica brengt, als het overleg een bevinding
niet kan naspelen, of als de bouwer een blokkerende bevinding afwijst. Dan: hetzelfde model als de oorspronkelijke
review, één stap lager in reasoning (niet lager dan Sol High of Astra Medium), alleen de herstelcommits.

## 4. De wachtrij

De wachtrij staat in `docs/sporen/overleg.md` onder "Reviewwachtrij": één tabel, geen apart systeem. Per review:
ronde en spoor, pull request en commit, type, prioriteit, model, reasoning, afhankelijkheden, blokkeert, status en
resterende bevindingen.

- **Prioriteit:** *blokkerend* (een volgende bouwstap of het samenvoegen wacht erop), *belangrijk* (al in `main`
  zonder review, of een volgende ronde bouwt erop), *uitstelbaar*.
- **Volgorde:** blokkerend vóór belangrijk vóór uitstelbaar; binnen een klasse de onderste van een stapel eerst.
  Geef nooit een uitstelbare review vrij zolang een blokkerende openstaat: een limiet raakt dan op aan het verkeerde.
- **Bundelen** alleen bij gedeelde context (dezelfde module, gestapelde pull requests), niet omdat ze tegelijk
  klaarstaan. Een bundel blijft onder ongeveer 3000 regels code zonder tests en gegenereerde bestanden; groter: knip.
- Review achteraf (al samengevoegd zonder review) komt in de wachtrij als *belangrijk*, en *blokkerend* zodra een
  volgend subdoel erop gaat bouwen.

## 5. De opdracht, zodra een review aan de beurt is

Geef haar ongevraagd, in deze vorm. Noem risico's als gebieden om te proberen, nooit als conclusie van de bouwer
("getest en in orde" stuurt de reviewer en breekt de blinde stap).

```
**Reviewtype:** R2
**Prioriteit:** blokkerend
**Model:** GPT-6.2 Astra
**Reasoning:** High
**PR en commit:** #<nr>, <sha> (basis <sha>)
**Reden voor review:** <één zin>
**Belangrijkste risico's:** <twee tot vier gebieden>
**Afbakening:** <paden en criteria; wat níet>
**Blokkeert verdere ontwikkeling:** <ja: wat / nee>
```

Met daaronder de prompt in één codeblok:

```
Review R<subdoel> volgens AGENTS.md, reviewtype R<n>. Pull request #<nr>, commit <sha>.

Afbakening
- Diff: git diff <basis> <sha> -- <paden>
- Criteria: <nummers> in <docs/rondes/ronde-N.md, sectie>.
- Niet lezen: <gegenereerde bestanden, referentie-JSON, docs/kalibratie/*.json>, en niets buiten de paden hierboven
  tenzij een proef dat vraagt; zeg dan waarom.

Probeer in elk geval
- <risicogebied 1>
- <risicogebied 2>

Draai gericht: <vitest-bestanden of probes>. Niet de hele pnpm check.

Lever het issue "Review R<subdoel>" volgens AGENTS.md.
```

Geen projectgeschiedenis, geen herhaling van CLAUDE.md of AGENTS.md, en geen "onderzoek de repository".

## 6. Na de review: meten

Zet een regel in "Evaluatie reviewstrategie" in `docs/sporen/overleg.md`: model, reasoning, duur en verbruik als de
gebruiker ze noemt (anders "onbekend"; verzin niets), bevindingen per ernst, hoeveel de tegenlezer niet had gevonden
(stap 2 van AGENTS.md zegt dat), escalatie, herstelwerk, en later wat er pas achteraf aan het licht kwam.

**Steekproef.** Binnen de eerste tien reviews twee keer (één R1, één R2): dezelfde commit nog eens, blind, één
niveau hoger. Wat de lichtere review miste, bepaalt of de verdeling in de tabel omlaag of omhoog gaat. Pas de
tabel pas aan na tien reviews, en schrijf erbij op grond waarvan.
