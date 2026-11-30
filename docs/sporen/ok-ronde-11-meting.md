# Werkstand OK-spoor, tweede bouwer: de meting voor ronde 11

Bijgewerkt: 2026-11-30. Branch `ronde-11-meting` (vanaf `main`), gepusht, geen pull request.

Dit is een aparte werkstand naast `docs/sporen/ok.md`. Die wordt bijgehouden door de bouwer van ronde 10 op de branches
`ronde-10-0-herstel` en `ronde-10-1-pincet`; een tweede wijziging in hetzelfde bestand geeft een conflict. Voeg dit
bestand samen met `ok.md` zodra ronde 10 in `main` staat.

## Waar we zijn

- De meting is af: `docs/rondes/ronde-11.md`, deel A, met de ruwe uitvoer in `docs/rondes/ronde-11-meting/` en de
  scripts in `scripts/dev/r11_kussen/` (zie de README daar).
- De criteria van 11.1 staan in hetzelfde bestand, deel B (N1 tot en met N12). Ze zijn nog niet akkoord.
- Er is geen productcode veranderd; `apps/web/src/ok/` is niet aangeraakt.

## Volgende stap

1. Antwoord van de gebruiker op de vier beslispunten in `docs/rondes/ronde-11.md`.
2. De meting op de laptop van de gebruiker: `pagina.html` openen en de regels terugsturen (beslispunt 3).
3. Na het samenvoegen van 10.0 en 10.1: de lijst van N5 opstellen op die code, en 11.1 bouwen met `ronde-bouw`.

## Te beslissen door de gebruiker

De beslispunten 1 tot en met 4 in `docs/rondes/ronde-11.md`: het model (quasi-statisch in plaats van XPBD), de
scheurregel, de fijnheid met de meting op de laptop, en wanneer 11.1 begint.

## Nog bij te werken als ronde 10 is samengevoegd

- De regel van ronde 11 in het overzicht van `docs/rondeplan.md`, en het doel van ronde 11 daar (noemt XPBD).
- Een regel onder "OK" in `scripts/dev/README.md` die naar `scripts/dev/r11_kussen/README.md` wijst.
- De twee bronnen uit `docs/rondes/ronde-11.md`, A6, in `docs/richtlijnen.md`.

## Open escalaties

(geen)

## Voor de planner

- ESLint doorzoekt ook `.werk/`: losse proefscripts daar maken `pnpm lint` rood. Zet proefscripts in de
  scratchmap van de sessie, of neem `.werk/**` op in de ignores van `eslint.config.js` (buiten dit spoor).
- De subagent `fysica-ontwerper` brak de eerste keer af op de verbruiksgrens van het account en liet niets achter; een
  subagent die lang rekent, kan beter tussentijds naar `.werk/` schrijven.

## Nummers

Deze branch deelde uit: aannames A260–A265, vragen V240–V243. De bouwer van ronde 10 deelt uit vanaf A213 en V207.
