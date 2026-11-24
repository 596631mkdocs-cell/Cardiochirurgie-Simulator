# Feedbackronde na R2

November 2026. Afgesproken volgorde: eerst een eigen beoordeling van R2, daarna jouw feedback, daarna de externe
review (Astra 6.2). Elke bevinding uit de review is nagespeeld met `scripts/dev/probes.ts` voordat er iets aan
veranderd is. Wat ermee gebeurt, staat in `docs/rondeplan.md`; ronde 1 is uitgevoerd (`docs/verslag-ronde-1.md`).

Uitgangspunt van de gebruiker: alle standaardprocedures moeten geoefend kunnen worden, en er moet met procedures
geëxperimenteerd kunnen worden. Geen nieuwe casuïstiek: het programma dieper en inhoudelijk correct maken.

## 1. Eigen beoordeling

Werkwijze: elk scenario onbehandeld, met de goede en met de schadelijke voorbeeldrun gespeeld; de schermen gelezen
zoals een cursist ze ziet; de broncode van score, debrief, uitslagen en OK nagelopen.

**De beoordeling meet niet wat ze belooft.**
- Tijdvensters liepen vanaf de start van het scenario, niet vanaf het moment dat het probleem te zien was. In V8 telde
  een ritmecontrole op t = 0, veertig seconden vóór het VF, als "op tijd".
- "Veiligheid" telde alleen geregistreerde schadelijke handelingen. Niets doen bij VF gaf 100 % veiligheid.
- Een handeling na het venster heette "niet gedaan", ook als ze later wel gebeurde.

**De simulator meldde succes waar de handeling niet (goed) gedaan was.**
- OK: drie keer een fractie van een millimeter prikken en via hetzelfde gat terug, aan één kant van de wond, telde als
  drie steken; de taak werd afgesloten als voltooid.
- High flow had geen flowafhankelijk effect: 20 en 50 L/min gaven dezelfde druk en oxygenatie.
- De thoraxfoto meldde altijd "tube, lijnen en drains in goede positie", ook bij een geëxtubeerde patiënt.
- Een collega antwoordde met een vaste tekst die bij het bellen al vastlag: in V8 hoorde je om t = 0 "ritme: VF",
  terwijl het VF pas na 40 s begon. Een SBAR van vier keer "x" gaf hetzelfde advies.

**De casus verklapt zichzelf.**
- De titels in het menu noemen de diagnose ("Tamponade na hartchirurgie").
- Uitslagen geven de interpretatie: de echo zegt "beeld van tamponade", het ECG "past bij JET".
- Knoppen als "Reïntubatie overwegen" en "Heroperatie overwegen" leggen de optie voor.
- Meldingen van de verpleegkundige zijn soms al diagnostisch geformuleerd.

**Handelen is te direct en te beperkt.**
- Medicatie, vocht en beademing werken op het moment van klikken; er is geen opdracht aan een verpleegkundige.
- Per scenario is maar een deel van de middelen beschikbaar.
- Lichamelijk onderzoek is één knop met een vaste tekst; zelf kiezen wat je onderzoekt (pols, perifere circulatie,
  auscultatie, drains, wond) kan niet.

**De debrief is niet persoonlijk.** De leerpunten waren per scenario vast: bij goed spel, schadelijk spel en niets
doen dezelfde lijst. Er was geen terugblik op eigen beslismomenten.

**Model en parameters.** Het register kent leeftijdsprofielen maar geen echte patiëntvariatie: alle elf scenario's
laten de variatielijst leeg. Elke regel heeft de status placeholder. Richting en samenhang zijn plausibel, amplitude
en tijdsduur zijn niet getoetst.

**OK-basis.** Er is geen interactie tussen naald en weefsel behalve een rekmaat; de punt is niet scherp en het
naaldlijf kan het weefsel niet raken. Voor complexere technieken moet de basis eerst sterker.

## 2. Jouw feedback

| Punt | Past bij eigen bevinding | Ronde |
| --- | --- | --- |
| Debrief gaat niet in op alle handelingen; leerpunten algemeen | Debrief niet persoonlijk | 1 (persoonlijke punten en beslismomenten) |
| Monitor vult het scherm: tunnelvisie | Nieuw voor mij als probleem; terecht | 2 (patiënt aan bed eerst) |
| Score op snelheid is arbitrair | Vensters vanaf t = 0 | 1 (vensters vanaf het signaal, eerlijke statussen) |
| Interpreteren van echo, X-thorax, bloedgas en ECG hoort erbij | Uitslagen geven de interpretatie | 3 |
| Tabbladen vullen opties in (bijv. reïntuberen) | Knoppen leggen de optie voor | 2 |
| Medicatie, vocht en bloed in één, veel uitgebreider; alle middelen in elke dosis; vpk-opdracht met vertraging; soms voorgevuld | Handelen te direct en te beperkt | 4 |
| Beademing, zuurstof en flow ook via opdracht; alleen direct aan de tube | Idem | 4 |
| Fysiologie-lab heroverwegen | Eens: houden als optioneel uitlegonderdeel, niet verder investeren | – |
| Register verfijnder en per patiënt | Geen patiëntvariatie | 6 |
| Casussen verklappen zich | Titels, meldingen en uitslagen | 2 en 3 |
| Pols en lichamelijk onderzoek niet zelf te kiezen | Onderzoek is één knop | 2 |
| Team bellen te statisch; rea hoort een sein te zijn; zelf kiezen wie, met SBAR; antwoord te statisch | Vaste antwoorden, VF voorspeld | 1 (sein, antwoord naar toestand en SBAR), 5 (verder) |
| MDO-niveau eruit, vervangen door complexe casussen; MDO als beslismoment | Eens | 5 |
| Model dichter bij hedendaagse literatuur | Amplitude en tijd niet getoetst | 6 |
| OK-fysica niet accuraat; naald-weefselinteractie afwezig; naald niet scherp | Basis te zwak | 1 (geen valse steek), 7 (fysica) |

## 3. Externe review: nagespeeld

| Proef uit de review | Uitkomst in R2 (nagespeeld) | Na ronde 1 |
| --- | --- | --- |
| V8 niets doen | Overleden; veiligheid 100, totaal 25 | Veiligheid 0, totaal 0; gemiste kritieke stappen benoemd |
| V8 ritmecontrole op 0 s en op 481 s | Op 0 s "op tijd"; op 481 s "niet gedaan" | Vóór de schok telt niet ("te vroeg"); ruim na het venster "later uitgevoerd" |
| V8 bellen op t = 0 | Antwoord noemde VF dat nog moest komen | Antwoord volgt wat er dan te zien is; aankomst beschrijft de toestand bij aankomst |
| SBAR "x" | Zelfde advies als een volledige SBAR | Wedervraag, geen advies, niemand komt; telt niet als hulp halen |
| V6 high flow 20 vs 50 L/min | Geen verschil | PEEP 1,0 vs 2,5 cmH2O; PaO2 44,7 vs 52,8 mmHg (kamerlucht wordt meegezogen bij lage flow) |
| V6 thoraxfoto na extubatie | "Tube ... in goede positie" | Geen tube; lijnen, drains, pacedraden en cerclages volgens de patiënt |
| Leerpunten goed/schadelijk/niets | Gelijk | Verschillend; 2–3 beslismomenten op eigen tijden |
| OK: drie ondiepe prikken via hetzelfde gat | Drie steken, taak voltooid | Nul steken, drie fouten ("via hetzelfde gat") |
| OK-acceptatieproeven: beide wondranden, zelfde gat, strijken met de schacht, zijwaarts trekken | Niet herkend | Alle vier herkend in de taaklogica (de fysica zelf volgt in ronde 7) |

Wat de review verder aanbeveelt en in het rondeplan is opgenomen: één werkplek rond de patiënt, één doorzoekbaar
formularium in elke casus (met zichtbaar wat niet gemodelleerd is), herkenning, opdracht, uitvoering en
herbeoordeling apart registreren, tijdscores alleen in een gestandaardiseerde oefenconditie, kalibratie van tamponade
en nabloeding tegen onafhankelijke verwachtingen van clinici, en eerst één steek die klopt op een fysiek referentiekussen.

## 4. Wat dit betekent

De volgorde uit de review klopt met de eigen beoordeling: eerst een betrouwbare IC (eerlijk meten, de patiënt aan bed,
zelf interpreteren, opdrachten met vertraging, overleg dat meebeweegt), daarna één OK-techniek die echt klopt, daarna
vrij oefenen en experimenteren vanaf een moment in een eigen run. Het rondeplan werkt dat uit in acht rondes met elk één
doel en vooraf vastgelegde acceptatiecriteria.
