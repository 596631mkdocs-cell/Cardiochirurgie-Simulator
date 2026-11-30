---
name: stand
description: Overzicht van beide bouwsporen (open pull requests, CI, reviews, stapels) en wat de gebruiker nu moet doen. Gebruik bij "chat 1 klaar", "IC is klaar", "beide sporen klaar", "waar staan we", "wat moet ik nu doen" of /stand.
---

# Stand van het project

Draai `pnpm stand` (of `node scripts/werk/stand.mjs`) en lees de uitvoer. Dat ene commando vervangt losse
`gh api`-aanroepen; `git branch -r` toont in de cloudsessies alleen `main`.

Daarna, afhankelijk van wie het vraagt.

**Een bouwsessie** (begin van een sessie, of na een pauze): lees `docs/sporen/<spoor>.md` op de branch van je spoor
die het verst is, en ga daar verder. Staan er twee open pull requests van je spoor, dan alleen criteria en metingen.

**Het overleg met de gebruiker** (hij meldt dat een spoor klaar is). Een nieuwe overlegchat leest eerst
`docs/sporen/overleg.md`: wat het overleg doet, wat op de gebruiker wacht en wat openstaat.
1. Wat is er nieuw sinds de vorige keer: een branch met alleen een rondebestand (criteria), een pull request
   (gebouwd), een review-issue of een reactie daarin.
2. Lees het nieuwe stuk zelf: het rondebestand
   (`gh api "repos/<repo>/contents/docs/rondes/ronde-<N>.md?ref=<branch>" --jq .content | base64 -d`), de tekst
   van de pull request, of het issue. Lees de samenvatting en de beslispunten eerst.
3. Antwoord kort: wat er ligt, je advies per beslispunt (met reden waar je afwijkt van het voorstel van de bouwer),
   en per chat één bericht om te plakken. Die berichten zijn kort omdat de skills het werk beschrijven:
   - criteria laten schrijven: `/ronde-criteria <subdoel>`
   - bouwen na akkoord: `Akkoord met <nummers>; afwijkend: <...>. /ronde-bouw <subdoel>`
   - review verwerken: `/review-verwerken R<ronde>`
4. **Samenvoegen** doet het overleg zelf, zonder te melden (CLAUDE.md, "Samenvoegen"): docs- en werkwijze-PR's na een
   groene CI; een PR met modelgedrag pas nadat je de beantwoorde review hebt nagespeeld en
   "Akkoord overleg: #<nr>" op de PR hebt gezet. Dan `node scripts/werk/samenvoegen.mjs <nr>`. Per stapel de onderste
   eerst. Speelmomenten en een review die "niet opgelost" zegt, blijven bij de gebruiker.
5. Zeg wat op de gebruiker wacht (beslissen, spelen, de reviewer vragen, samenvoegen) en in welke volgorde
   samenvoegen: per stapel de onderste eerst, en alleen na een groene CI en een verwerkte review.

Verandert wat op de gebruiker wacht, werk dan `docs/sporen/overleg.md` bij (pull request met alleen docs).

Voor een speelmoment: bouw de branch van de pull request in een aparte worktree (`pnpm install --frozen-lockfile`,
`pnpm build`) en geef de gebruiker `dist/dienstsimulator.html`, met de punten om te proberen uit de pull request.
