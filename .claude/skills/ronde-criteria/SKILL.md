---
name: ronde-criteria
description: Werk de acceptatiecriteria en beslispunten van één subdoel uit, zonder te bouwen. Gebruik bij "werk de criteria uit voor <subdoel>", "criteria voor 10.2" of /ronde-criteria <subdoel>.
argument-hint: "[subdoel, bijvoorbeeld 10.2 of 6b-A.3]"
effort: high
---

# Criteria voor één subdoel

Subdoel: $ARGUMENTS

Je schrijft alleen het rondebestand. Je bouwt niets en raakt geen code aan.

1. **Stand.** Lees `docs/sporen/<spoor>.md` en het subdoel in `docs/tijdpad-R2.md`. Draai `pnpm stand` als de stand
   niet al in deze sessie staat. Bouwt het subdoel op een open pull request van je spoor, werk dan op een branch
   vanaf die branch; anders vanaf `main`.
2. **Eerst zelf kijken.** Lees de code die het subdoel raakt en speel het huidige gedrag na met een bestaande test
   of probe. Schrijf op wat je zag, met getallen en bestandsnamen. Criteria die niet op een waarneming rusten, kloppen
   later niet.
3. **Fysisch of numeriek model ontwerpen?** Vraagt het subdoel een nieuw mechanisme (vervormbaar weefsel, draad,
   contact tussen instrumenten, een nieuwe kalibratie), geef dan die ene ontwerpvraag aan de subagent
   `fysica-ontwerper` (Fable), met wat je in stap 2 zag. Dat mag zonder vragen, hooguit twee keer per subdoel
   (CLAUDE.md, "Modelkeuze"). Zijn antwoord is een voorstel; de criteria schrijf jij.
4. **Schrijf in `docs/rondes/ronde-<N>.md`**, in deze volgorde:
   - **Samenvatting van hooguit tien regels**, bovenaan: wat er komt, wat er voor de gebruiker verandert, en de
     twee of drie beslissingen die echt van hem zijn.
   - Wat het subdoel wel en niet is.
   - Eerst zelf gekeken.
   - Acceptatiecriteria: een tabel met per criterium één test (bestand en naam) en wat `main` nu geeft. Loop
     `docs/lessen-uit-reviews.md` na en neem elke les die hier past op als criterium of als test.
   - Vooraf door experts vast te leggen: wat een clinicus moet beantwoorden; tot dan zijn het aannames, placeholder.
   - Beslispunten.
5. **Beslispunten.** Alleen wat het oordeel van de gebruiker vraagt: een formaatwijziging, iets buiten je spoor,
   een klinische keuze, een keuze die een eerdere ronde verandert. Per punt: jouw voorstel en wat er gebeurt als hij
   niets kiest. Kleine keuzes maak je zelf; zet ze in een tabel "Kleine keuzes, door de bouwer gemaakt" met één
   regel reden. Meer dan vijf beslispunten is een teken dat je kleine keuzes doorschuift. Het reviewtype (R0–R3,
   tabel in de skill `review-plannen`) is zo'n kleine keuze; zet het met één regel reden in die tabel.
6. **Push.** Commit alleen het rondebestand (en de regel in het overzicht van `docs/rondeplan.md`) en push de
   branch.
7. **Meld** in je antwoord alleen: de branchnaam, de samenvatting van tien regels en de genummerde beslispunten.
   De gebruiker antwoordt per nummer; "akkoord" betekent alle voorstellen.

Bronnen: alleen publicaties die je zelf hebt nagelezen (titel, jaar, tijdschrift, DOI). Anders "eigen modelkeuze,
geen bron gecontroleerd", vertrouwen laag.
