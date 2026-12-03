# Werkstand IC-spoor, 6b (gevoeligheid en kalibratie)

Bijgewerkt: 2026-12-03, na het verwerken van review R6b-A.4 (issue #47). Andere IC-chats werken aan 17.1 en R8c.3; hun
stand staat in `docs/sporen/ic.md` en `docs/sporen/ic-8c.md`.

## Waar we zijn

- **Review R6b-A.4 verwerkt** op branch `claude/magical-newton-x4fxg4` (vanaf `main` 0838203, waar #37 al in zit). Nog
  geen pull request. Antwoord per punt in issue #47.
  - B1 (blokkerend): een geweigerde grens verbergt het effect aan de andere grens niet meer. `hemo.msfp0` hoort nu bij
    de gekozen waarden van V1, V2 en V8.
  - B2: combinaties met een kritische stollingsdrempel die niet onder de adequate ligt, worden niet gedraaid en apart
    geteld (A480). In V7 vallen `coag.plt_crit` en `coag.fib_crit` weg; `order.delay_blood_plt_s` en
    `coag.fib_adequate` komen erbij.
  - B3, B4: rapport en prioriteitenlijst zeggen voor welke maten en welke keuze het label geldt; R² van het eindmoment
    staat erbij.
  - B5: een vraag telt ook op begint na en maximaal na (A481).
  - B6: het protocol noemt één geldende combinatie, getest tegen het voorspelscript.
  - De analyse is opnieuw gedraaid (36 min); het model verandert niet (`ENGINE_VERSION` 0.6.0).
- **Geldend: vragenlijst R6-3 en vastlegging v4** (besluit gebruiker 3 december: R6-3 + v4 met nieuwe vraag B14).
  12 kalibratievragen, 7 toetsvragen. R6-1, R6-2, v1, v2 en v3 staan ongewijzigd, als vervangen.

## Eigenaarschap en versheid (besluit gebruiker, 3 december 2026)

- Deze chat (6b-A) is de enige eigenaar van `docs/kalibratie/R6bA4-gevoeligheid.{json,md}` en
  `docs/kalibratie/prioriteit.md`.
- De versheidscontrole blokkeert de CI niet meer, maar waarschuwt (`content/test/versheid.ts`; in GitHub Actions ook als
  annotatie "Versheid r6bA4/prioriteit"). Dat geldt voor: de vingerafdruk van het bestand, de steekproef die runs
  opnieuw rekent, de screening tegen het register, kandidaten en keuze tegen casus en register, de variatielijsten, de
  ongeldige V7-trekkingen, het rapport en de prioriteitenlijst. Wat het bestand tegen zichzelf of tegen de code toetst,
  blijft een harde test.
- **Na elke samengevoegde PR die het register verandert** (ook model, casussen of voorbeeldruns): `main` binnenhalen,
  `npx vite-node scripts/dev/r6bA4_gevoeligheid.ts` (ongeveer 40 min, op de achtergrond), dan
  `npx vite-node scripts/dev/prioriteit.ts`, `pnpm check`, en de bijgewerkte bestanden in een eigen PR (alleen CI) naar
  `main`. Verandert daardoor de keuze in V2 of V7, kijk dan of de vragenlijst R6-3 de gekozen waarden nog dekt
  (`r6bA4-vragenlijst.test.ts` blijft hard) en leg de gebruiker een besluit voor.

## Volgende stap

1. **PR #53** (https://github.com/596631mkdocs-cell/Cardiochirurgie-Simulator/pull/53) staat open naar `main`, volledige review door Astra.
2. Daarna pas 6b-A.5 (bevindingen aan de rand); let op: het IC-spoor heeft al twee open PR's (#49, #50).

## Open escalaties

- Geen modelwissel nodig geweest.

## Te beslissen door de gebruiker

- V319: fibrinogeendrempels bij de zuigeling gelijk (1,5 / 1,5 g/L) en overlappende bereiken. Voorstel: vraag aan de
  stollingsexpert; de engine laat een omgekeerde combinatie dan ook melden. Zonder keuze: alleen de analyse sluit ze
  uit, het model blijft zoals het is.

## Let op bij #49

Valt onder de regel hierboven. Komt #49 (herstel R8c.3, raakt `runner.ts`) eerder in `main`: haal `main` binnen in deze branch, draai
`npx vite-node scripts/dev/r6bA4_gevoeligheid.ts` (ongeveer 40 min) en `npx vite-node scripts/dev/prioriteit.ts`
opnieuw, en daarna `pnpm check`. De vingerafdruk van de analyse dekt de runner niet; alleen de steekproeftest merkt het.
