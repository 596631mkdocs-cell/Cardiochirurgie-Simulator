# Werkstand UI-spoor

Bijgewerkt: 30 november 2026.

## Waar we zijn

U0 (inventaris en voorstellen, geen productcode) is af op branch `ui-0-voorstellen`, met een pull request naar `main`
(alleen docs, review: alleen de CI). Alles staat in `docs/ui/`:

- `docs/ui/huidig/`: 25 schermafdrukken van de huidige app met index (`node docs/ui/huidig/maak.mjs`).
- `docs/ui/README.md`: analyse per scherm, per scherm drie voorstellen met idee en kosten, mijn keuze, en drie losse
  punten (alarmtekst afgekapt, alarmwaarde knippert weg, OK-resultaat valt buiten beeld).
- `docs/ui/voorstellen/<scherm>/<a|b|c>.html` met schermafdruk, voor startmenu, IC aan bed, voorschrijven, OK tijdens
  een steek en debrief (`node docs/ui/voorstellen/maak.mjs`).
- `docs/ui/basis.md`, `basis.css`, `basis-voorbeeld.html`: kleuren, letters, ruimte, knoppen, alarmen (getoetst op
  contrast en nagebootste rood-groenblindheid).

Mijn voorkeur: startmenu A, IC aan bed B, voorschrijven B, OK B, debrief B (redenen in `docs/ui/README.md` §3).

Let op: deze branch is vanaf `main` gemaakt; PR #18 (werkwijze UI-spoor) voegt dit bestand ook toe. Wie als tweede
wordt samengevoegd, krijgt een conflict op dit bestand; neem dan deze versie.

## Volgende stap

Wachten op de keuze van de gebruiker. Daarna, één scherm per pull request:

1. U1: de basis (`styles.css`, `icu.css`): variabelen, alarmklassen, trainingsbalk bovenaan, nachtstand zonder filter
   op de alarmen. Raakt geen productgedrag.
2. U2: startmenu volgens de keuze.
3. U3: IC aan bed en voorschrijven, na de restpunten van 6b-A.2 (PR #19).
4. U4: debrief.
5. OK pas na PR #8.

## Wat nu wel en niet kan

- Nu: startmenu, register, debrief, het algemene uiterlijk (kleuren, typografie, ruimte, navigatie).
- Na PR #8 (OK 10.0 en 10.1): het OK-scherm.
- Na de restpunten van 6b-A.2 (branch `ronde-6b-A-2-rest`, PR #19): de IC-monitor en de ritmestrook.

## Open escalaties

Geen.

## Te beslissen door de gebruiker

1. Per scherm een voorstel (A, B of C). Voorstel: A, B, B, B, B. Kies je niets, dan begint U1 met de basis, die los
   staat van de schermkeuze.
2. De basis zoals in `docs/ui/basis.md`, of eerst aanpassingen. Kies je niets, dan bouw ik hem zo.
3. OK-voorstel C (fasen) raakt hoe de taak is opgebouwd; dat beslist het OK-spoor mee.

## Nummers

Aannames A600–A699, vragen V400–V499. In U0 nog geen uitgedeeld.
