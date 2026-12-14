# Ronde 11.2, meting: snede, greep en eversie

Een meting, geen productcode. Staat los van `apps/web/src/ok/` (leest alleen `meshSpec` en de registerwaarden). De
uitkomst en het voorstel staan in `voorstel.md`. Draai alles vanuit de projectmap. Alle waarden zijn placeholders.

| Bestand | Wat | Hoe |
| --- | --- | --- |
| `maas.ts` | Het kussen van 11.1 met een snede op z = 0, een stijfheid per laag en een losse strook; draai per knoop; corotationele kracht | – |
| `opzet.ts` | Het rooster van T1 uit het register; koppelingen oplossen | – |
| `greep.ts` | De greep van het pincet als zes koppelingen | – |
| `herbouw.ts` | De vorm herbouwd uit rotatie en rek | – |
| `proef1_snede.ts` | De meting van de bouwer (rand optillen) zonder en met snede | `npx vite-node scripts/dev/r11_2/proef1_snede.ts` |
| `proef2_eversie.ts` | 30°, 60°, 90° kantelen: lineair, draai per knoop, herbouw, corotationeel (referentie; minuten per variant) | `npx vite-node scripts/dev/r11_2/proef2_eversie.ts [stijf] [slap] [los] [dun] [dunlos] [--snel]` |
| `proef3_greep.ts` | De greep met draai per knoop langs een scharnierbaan, per weefselvariant | `npx vite-node scripts/dev/r11_2/proef3_greep.ts [stijf] [slap] [los] [dun] [dunlos]` |
| `proef4_gebied.ts` | Waar de maas heel blijft (rooster van kantelen, tillen, terugtrekken), draai per knoop | `npx vite-node scripts/dev/r11_2/proef4_gebied.ts [slap] [los] [dunlos]` |
| `proef5_herbouw.ts` | Hetzelfde als 3 en 4 met de herbouw | `npx vite-node scripts/dev/r11_2/proef5_herbouw.ts [stijf] [slap] [los] [dunlos]` |
| `proef6_naald.ts` | a) verstijving door vasthouden, b) het plaatselijke stelsel en de weg terug, d) rekentijd, e) beeldsnelheid | `npx vite-node scripts/dev/r11_2/proef6_naald.ts [a] [b] [d] [e]` |
| `proef7_contact.ts` | Contact tussen de wondwanden | `npx vite-node scripts/dev/r11_2/proef7_contact.ts` |
| `proef8_tijd.ts` | De maat van de machine: één substitutie per maas | `npx vite-node scripts/dev/r11_2/proef8_tijd.ts` |
| `proef9_strook.ts` | Hoe klein de strook van de herbouw mag zijn: rekentijd en verschil met de hele maas | `npx vite-node scripts/dev/r11_2/proef9_strook.ts` |
| `referentie.ts` | De referentie van criterium P3 (11.2a): corotationeel evenwicht langs de scharnierbaan bij 30°, 60° en 90°, met de greep van het product en wandcontact over de vlakken (review R11.2, B1); schrijft `apps/web/src/ok/reference/r11-2-corot.json` (ongeveer vier minuten; tussenstanden in `.werk/r11_2/referentie.log`) | `npx vite-node scripts/dev/r11_2/referentie.ts [--schrijf]` |

Tijdmetingen vragen een rustige machine. De weefselvarianten: `stijf` = 11.1 met snede, `slap` = onderste laag 20×
slapper, `los` = bodem los over 6 mm per kant, `dunlos` = wand van 2 mm met losse bodem.
