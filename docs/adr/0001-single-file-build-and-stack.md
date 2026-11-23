# ADR-0001: Stack en single-file build

Datum: 22 november 2026 · Status: aangenomen

## Context

§6 adviseert TypeScript, pnpm, Vite, React, Zod en Vitest en eist per mijlpaal een statische build die zonder installatie
opent en te delen is, met lettertypen en geluid in de build.

## Besluit

- Stack zoals geadviseerd; Three.js is pas in M4 nodig en is nog niet toegevoegd.
- De build is één HTML-bestand (`vite-plugin-singlefile`): JavaScript, CSS en de lettertypen Inter en Barlow Semi
  Condensed (OFL, via `@fontsource`) zijn ingebakken. Geluid wordt met WebAudio gesynthetiseerd; er zijn geen
  geluidsbestanden. Het bestand opent via `file://` en werkt zonder netwerk.
- Routing via de URL-hash, zodat de app ook vanaf `file://` werkt.
- End-to-end-tests en schermafbeeldingen met Playwright (Node-pakket `playwright`, browsers uit de omgeving).

## Gevolgen

Het bestand is ca. 0,7 MB. Lokale opslag (runs, reviews) werkt alleen als de browser `localStorage` toestaat; de app
vangt fouten af en blijft zonder opslag bruikbaar (export via downloaden blijft werken).
