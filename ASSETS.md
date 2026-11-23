# Assets en licenties

Overzicht van alle niet-zelfgeschreven onderdelen in de build (§17.3, §17.6 punt 6).

| Onderdeel | Bron | Licentie | Gebruik |
| --- | --- | --- | --- |
| Lettertype Inter (400, 500, 600) | npm-pakket `@fontsource/inter` | SIL Open Font License 1.1 | Interfacetekst; ingebakken in de build |
| Lettertype Barlow Semi Condensed (500, 600) | npm-pakket `@fontsource/barlow-semi-condensed` | SIL Open Font License 1.1 | Grote numerieke waarden op de monitor |
| React, React DOM | npm | MIT | UI |
| Zod | npm | MIT | Schema's |
| Vite, vite-plugin-singlefile, Vitest, ESLint, TypeScript, Playwright | npm (alleen ontwikkeling) | MIT / Apache-2.0 | Bouwen en testen; niet in de build behalve de gebundelde runtimecode |

**Zelf gemaakt, geen externe bron:**

- Alle geluiden (pulstoon, alarmpatronen, beademing, pieper, telefoon) worden in de browser gesynthetiseerd met
  WebAudio (`apps/web/src/audio/audio.ts`). Er zitten geen geluidsbestanden in de build.
- Alle golfvormen zijn synthetisch getekend uit de berekende waarden (`apps/web/src/monitor/signals.ts`).
- Pictogrammen (pauze, afspelen) zijn eenvoudige inline SVG-paden van de bouwer; er zijn geen afbeeldingen,
  foto's, logo's of 3D-modellen.
- Scenarioteksten, debriefteksten en de stappen in de app zijn door de bouwer geschreven; er is niets overgenomen uit
  MMCTS of andere beschermde bronnen (§18). Het paneel "Achtergrond" is leeg tot de gebruiker bronnen aanlevert.

Er wordt geen merknaam, logo of exacte schermindeling van een bestaande monitorfabrikant gebruikt.
