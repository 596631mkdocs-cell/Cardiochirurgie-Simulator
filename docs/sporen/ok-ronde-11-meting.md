# Werkstand OK-spoor, tweede bouwer: de meting voor ronde 11

Bijgewerkt: 2026-11-30. Branch `ronde-11-meting` (vanaf `main`), gepusht, geen pull request.

Dit is een aparte werkstand naast `docs/sporen/ok.md`. Die wordt bijgehouden door de bouwer van ronde 10 op de branches
`ronde-10-0-herstel` en `ronde-10-1-pincet`; een tweede wijziging in hetzelfde bestand geeft een conflict. Voeg dit
bestand samen met `ok.md` zodra ronde 10 in `main` staat.

## Waar we zijn

- De meting is af: `docs/rondes/ronde-11.md`, deel A, met de ruwe uitvoer in `docs/rondes/ronde-11-meting/` en de
  scripts in `scripts/dev/r11_kussen/` (zie de README daar).
- De criteria van 11.1 staan in hetzelfde bestand, deel B (N1 tot en met N12). De beslispunten zijn akkoord.
- Er is geen productcode veranderd; `apps/web/src/ok/` is niet aangeraakt.

## Volgende stap

**Niets bouwen** tot pull request #8 (10.0) is samengevoegd; dat heeft de gebruiker op 30 november zo besloten.

1. Wachten op het samenvoegen van pull request #8.
2. Komt de meting van de laptop van de gebruiker binnen (de regels uit `pagina.html`): in `docs/rondes/ronde-11.md`
   onder A4 zetten, en het voorbehoud bij N8 aanpassen.
3. Daarna, op een branch vanaf `main` met 10.0 erin: de lijst van N5 opstellen op die code, en 11.1 bouwen met
   `ronde-bouw`. Staat 10.1 (het pincet) dan nog niet in `main`, dan wacht het pincet-deel van N8 en N9.

## Besloten door de gebruiker (30 november 2026)

Akkoord met de vier beslispunten zoals voorgesteld: quasi-statisch in plaats van XPBD; scheurregel sprong (V241 blijft
open); 1 mm bij de naald met 1,33 mm als terugval; 11.1 begint als pull request #8 is samengevoegd.

## Te beslissen door de gebruiker

(niets; de meting op de eigen laptop volgt nog)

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
