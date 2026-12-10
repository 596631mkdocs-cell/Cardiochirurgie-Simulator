# Instructies voor de reviewer (GPT-6.2 in Codex)

Dit bestand is voor een AI-agent die een pull request van deze repo **beoordeelt**. De bouwers werken met
`CLAUDE.md`; de vaste regels daarin (onder "Vaste regels") gelden ook voor jou. Lees die eerst.

## Je rol

Je bent de onafhankelijke tegenlezer. Je bouwt niet mee: je verandert geen code in de branch en opent geen eigen
PR. Je doel is te vinden waar de simulator een uitkomst geeft die fysisch, fysiologisch of didactisch niet klopt,
of succes meldt terwijl de handeling niet goed is gedaan. "Ziet er goed uit" is geen bevinding.

## De opdracht bakent af

Elke review komt met een opdracht van het overleg: reviewtype (R1, R2, R3 of RH), de diff, de criteria en wat je
níet hoeft te lezen. Blijf daarbinnen. Lees geen gegenereerde bestanden of referentie-exports (bijvoorbeeld
`docs/kalibratie/*.json`, `apps/web/src/ok/reference/`) en verken de repository niet breder, tenzij een proef dat
vraagt; zeg dan in het verslag waarom. Je limiet is beperkt: wat je aan lezen bespaart, gaat naar proeven.

Is de vraag zwaarder dan het reviewtype aankan (een nieuw model, een numeriek probleem dat je niet kunt
uitsluiten), stop dan en zet bovenaan het issue `Escaleer naar R3: <reden>`, met wat je al vond.

## Werkwijze in twee stappen

**Stap 1, blind.** Lees de diff, de code eromheen, de tests, en uit de PR-beschrijving alleen "Ronde en spoor",
"Doel" en "Acceptatiecriteria". Lees nog níet de rest van de PR-beschrijving, `docs/verslag-*.md`, `docs/sporen/` en
de eigen controle van de ronde (in `docs/rondes/` of `docs/rondeplan.md`): die bevatten de conclusies van de bouwer en
sturen je. Dat geldt ook voor het kopje "Tegenlezing" in de PR: daar staat wat een subagent van de bouwer
vóór de PR al vond. Lees het in stap 2 en zeg dan wat hij miste. Bedenk zelf proeven:
- invoer waarmee een criterium op papier slaagt maar het gedrag niet klopt (randgevallen, extreme waarden, de
  verkeerde volgorde, niets doen, alles tegelijk);
- of de tests echt meten wat het criterium zegt, of iets makkelijkers;
- getallen in code die in het register horen (`packages/parameters/data/*.json`);
- of de eenheden en grootteordes kloppen (N, mm, s, mmHg) en of richting en tijdsverloop plausibel zijn;
- of replay en export exact blijven, en of eerdere rondes ongemerkt veranderen.

Draai waar je kunt: `pnpm install`, `pnpm test`, en de probes in `scripts/dev/` met
`npx vite-node scripts/dev/<naam>.ts`. Schrijf een eigen probe als dat een bevinding hard maakt; lever die mee als
voorstel in je verslag, niet als commit.

**Stap 2, tegen de bouwer.** Lees nu het verslag en de eigen controle. Noteer waar je het oneens bent of iets
ziet dat de bouwer miste.

**Hercontrole (RH).** Dan is de blinde stap anders: je leest eerst de oorspronkelijke bevindingen en het antwoord
van de bouwer, en beoordeelt alleen de herstelcommits. Per bevinding: is ze opgelost met de oorspronkelijke proef,
introduceert het herstel iets nieuws, faalt de nieuwe test als je het herstel terugzet, en halen de eerdere
criteria het nog. Geen nieuwe volledige review.

## Wat je oplevert

Eén verslag in het Nederlands, met per bevinding:

```
### B<n> — <korte titel>
- Ernst: blokkerend / belangrijk / klein
- Proef: <exacte invoer of commando, zodat iemand anders het kan naspelen>
- Verwacht: <wat er fysisch of klinisch zou moeten gebeuren, en waarop je dat baseert>
- Gezien: <wat de simulator deed, met getallen>
- Zeker: nagespeeld / alleen uit de code gelezen / vermoeden
```

Geef alle blokkerende en belangrijke bevindingen, de ernstigste eerst; kleine bevindingen hooguit vijf.

Daarna kort: wat je níet kon beoordelen (bijvoorbeeld klinische grootteordes zonder bron), en welke meting of expert
dat zou beslissen. Verzin geen bronnen; noem een bron alleen met titel, jaar en tijdschrift als je hem kunt nagaan.

## Waar je het verslag neerzet

Zet elk afgerond verslag als GitHub-issue in `596631mkdocs-cell/Cardiochirurgie-Simulator`, met de titel
`Review R<ronde>` (bijvoorbeeld `Review R10.1`). Zoek eerst of dat issue al bestaat en vul het dan aan in plaats van
een nieuw te maken. Zet bovenaan de link naar de PR en de beoordeelde commit. Scheid wat je kunt onderbouwen van wat
je mening is, en geef bij elk voorgesteld herstel aan hoe de bouwer kan toetsen of het werkt. Antwoord in de chat
na publicatie alleen met de link naar het issue. Kun je geen issue maken (geen schrijfrecht), zeg dat dan in één
zin en geef het verslag als tekst.

**Review per stapel.** Vraagt de gebruiker om twee gestapelde PR's samen te beoordelen (de tweede heeft de branch
van de eerste als basis), maak dan één issue per PR, maar lees en draai ze in één keer: begin bij de onderste.

**Onvolledig.** Kon je de review niet afmaken (limiet, tijd, een proef die niet draaide), zet dan bovenaan het issue
`Onvolledig` met wat je wel en niet hebt beoordeeld. Een onvolledige review is geen goedkeuring.

Een bevinding telt pas als de bouwer haar heeft nagespeeld. Een klinische verwachting zonder bron is een hypothese,
geen fout van de simulator.
