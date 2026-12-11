# UI-ronde U6: de dienstsimulator als app op de telefoon

Spoor UI. Reviewtype R0 (CI plus speelmoment op een telefoon).

Beslissingen van de gebruiker (11 december 2026): op de telefoon is de dienstsimulator alleen liggend beschikbaar, en
het moet een app zijn, geen pagina in de browser. Eerst als installeerbare web-app (PWA, optie a); een echte app via
de App Store en Play Store (Capacitor, optie b) kan later op dezelfde code.

Wat een PWA wel en niet kan: na "Installeer" (Android) of "Zet op beginscherm" (iPhone) start de app vanaf een eigen
icoon, zonder adresbalk, en werkt ze zonder netwerk. Android zet het scherm van de geïnstalleerde app liggend vast;
een iPhone doet dat niet, daar staat in staande stand de melding "Draai je telefoon". Een PWA heeft een vaste
https-plek nodig: GitHub Pages van deze repo.

## U6a: installeerbaar, offline, liggend

| | Criterium | Controle |
| --- | --- | --- |
| U6a.1 | De build levert naast `dist/dienstsimulator.html` een map `dist/app/` met `index.html`, `manifest.webmanifest`, `sw.js` en vier iconen (192, 512, maskable 512, Apple 180). De manifest geeft naam, korte naam, `start_url` en `scope` `./`, `display: standalone`, `orientation: landscape`, achtergrond- en themakleur; de pagina linkt de manifest en het Apple-icoon | e2e "U6a.1" |
| U6a.2 | Over http registreert de pagina een service worker die de app-bestanden in de cache zet; daarna laadt de app zonder netwerk. Geopend als bestand (`file://`, zoals `dienstsimulator.html`) registreert ze niets en geeft ze geen fout | e2e "U6a.2" |
| U6a.3 | Telefoon staand (touchscherm, hooguit 600 px breed): over de app ligt "Draai je telefoon", onder de trainingsbalk, die zichtbaar blijft. Liggend geen melding; een desktop met een smal venster (muis) ook niet | e2e "U6a.3" |
| U6a.4 | Installeren vanuit Instellingen: een knop "Installeer als app" zodra de browser dat aanbiedt; op een iPhone de uitleg "Deel, dan Zet op beginscherm"; in de geïnstalleerde app "Geïnstalleerd als app" | e2e "U6a.4" |
| U6a.5 | Een workflow publiceert `dist/app/` op GitHub Pages bij elke push naar `main`, alleen als de bestaande controles slagen. De gebruiker zet één keer in de repo-instellingen bij Pages de bron op "GitHub Actions" | workflow `pages.yml`; na samenvoegen de eerste publicatie |
| U6a.6 | Alle bestaande controles blijven groen | `pnpm check` |

De bestaande controles voor de telefoon staand (U5b.6, U5c.1, U5c.2) draaien in een smal venster zonder touch; die
weergave blijft bestaan voor een smal browservenster op een laptop of tablet.
