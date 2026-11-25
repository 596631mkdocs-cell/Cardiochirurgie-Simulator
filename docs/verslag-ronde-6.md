# Verslag ronde 6: een andere patiënt per start (release R2.6)

Doel: dezelfde casus is niet steeds dezelfde patiënt, en per parameter is zichtbaar of hij gemeten, geschat of onbekend
is. Daarnaast de vragenlijst waarmee clinici het verwachte beloop bij tamponade en nabloeding vastleggen. De
kalibratie zelf volgt in ronde 6b, als de antwoorden er zijn.

## Eerst zelf gekeken

- Elke run van een casus was identiek: dezelfde patiënt, dezelfde ruis, dezelfde kansen. De variatielijst was in alle
  elf casussen leeg.
- Het trekken bestond al, maar uniform en begrensd door het populatiebereik. Een casuswaarde buiten dat bereik (K1:
  reactieve longvaten) zou bij trekken teruggezet worden naar een gezonde populatie.
- Wat het beloop het meest bepaalt (hoe snel het bloedt, hoe sterk de vaatverwijding of het pompfalen is), staat in de
  tijdlijn van de casus en kon niet variëren.
- Het herkomstvenster noemde de methode, niet of een waarde gemeten, geschat of onbekend is. De startwaarden van de
  casus mengen gemeten waarden met modelparameters (zoals `hemo.beta_lv`).
- Tijdens het spelen zou het herkomstvenster de getrokken waarde tonen van iets wat een clinicus niet kan weten.
- In de engine leende koelen en opwarmen de duur van een re-exploratie, en stond de invloed van ischemie op de
  schokkans als getal in de code.

## Wat er veranderde

**Vragenlijst verwacht beloop (G5).** Een Sheet met 24 vragen: twaalf over tamponade (V2) en twaalf over nabloeding
met stollingsstoornis (V7). Per vraag een typische waarde met laag en hoog (8 van de 10 patiënten), en bij een
ingreep wanneer het effect begint en wanneer het grootste deel er is. Vóór het invullen vastgelegd, met vingerafdruk:
- welke 17 vragen voor kalibratie zijn en welke 7 voor de toets;
- wat het model per vraag voorspelt;
- hoe we vergelijken: `docs/kalibratie/R6-vooraf-vastgelegd.md`.

De vragen staan als data in `content/kalibratie/R6-vragen.json`. `content/kalibratie.ts` laat het model elke vraag
beantwoorden; de voorspelling staat apart in `docs/kalibratie/R6-modelvoorspelling.json`. In dit verslag staan bewust
geen getallen over het beloop van V2 en V7, om het invullen niet te sturen.

**Een andere patiënt per start (G1).** Elke casus heeft een variatielijst:
- het startbeeld (hartfrequentie en MAP);
- de baroreflex;
- wat voor het probleem telt, zoals de gevoeligheid voor een middel, de vullingsreserve, lekkage, het pericard, de
  stolling, de longen of het ritme.

Waar de tijdlijn het beloop stuurt, verschilt ook de ernst: één factor per patiënt over de gebeurtenissen van de
casus. Een patiëntnummer bepaalt de trekking. Getrokken wordt rond de waarde van de casus, met een
driehoeksverdeling: meestal dicht bij typisch, zelden aan de rand. Nummer 0 is de standaardpatiënt, de casus zoals
beschreven. De voorbeeldruns en alle bestaande tests blijven daardoor gelijk, en de modelvoorspelling van de
vragenlijst is na de ronde nog dezelfde.

**Kiezen en herhalen (G3).**
- In de IC-lijst kies je: elke start een nieuwe patiënt (standaard), of de standaardpatiënt.
- Per casus kun je de laatste patiënt opnieuw spelen.
- Het nummer staat naast de klok, in het runlog, in de exports en in de review. Een replay speelt dezelfde patiënt;
  een ouder runlog zonder nummer speelt de standaardpatiënt.
- Na afloop kies je in de debrief: zelfde patiënt opnieuw, nieuwe patiënt of standaardpatiënt.

**Herkomst per parameter (G4).** Elke parameter is gemeten, geschat of onbekend:
- gemeten: een startwaarde van deze patiënt die je aan bed of met een onderzoek meet (register: `measurable`);
- geschat: een waarde voor de leeftijdsgroep, of door de casus vastgezet;
- onbekend: verschilt per patiënt en is voor deze run getrokken.

Dat staat in het herkomstvenster, in de review en op het tabblad Patiënt ("Wat weet je van deze patiënt?"). Tijdens
het spelen blijven de namen en waarden van wat onbekend is verborgen: de namen verklappen het probleem, en een
clinicus kent ze ook niet. De debrief zegt daarna welke patiënt je had:
- elke getrokken eigenschap met een korte naam en wat een lagere of hogere waarde betekende
  (`packages/parameters/data/labels.json`);
- de typische waarde en het bereik bij deze casus;
- de ernst van het beloop, in woorden ("hoe sterk de vaatverwijding is") en als factor.

**Correcties.**
- K7 telt als gestabiliseerd pas bij een hartfrequentie tot 190/min.
- Koelen en opwarmen hebben een eigen registertijd (`temp.target_ramp_s`).
- De invloed van ischemie op de schokkans staat in het register (`rhythm.shock_ischemia_loss`).
- De laatste twee veranderen niets aan het gedrag.

## Eigen controle

Elke casus is gespeeld bij twaalf vaste patiëntnummers: zonder behandeling, met de goede en de schadelijke
voorbeeldrun, en met bijsturen van de hoofdbehandeling na de voorbeeldrun.

| Casus | Ernst | Stilstand zonder behandeling | Goede voorbeeldrun gestabiliseerd | Met bijsturen |
| --- | --- | --- | --- | --- |
| V1 | 0,90–1,14 | 12 van 12, na 19–29 min | 8 van 12 | 12 van 12 |
| V2 | 0,85–1,14 | niet vermeld (vragenlijst) | 12 van 12 | 12 van 12 |
| V3 | 0,87–1,10 | 8 van 12, na 6–12 min | 11 van 12 | 12 van 12 |
| V4 | 0,93–1,11 | 10 van 12, na 19–29 min | 10 van 12 | 12 van 12 |
| V5 | 0,91–1,07 | 4 van 12, na 33–39 min | 12 van 12 | 12 van 12 |
| V6 | 0,91–1,05 | 12 van 12, na 17–20 min | 12 van 12 | 12 van 12 |
| V7 | 0,97–1,13 | niet vermeld (vragenlijst) | 12 van 12 | 12 van 12 |
| V8 | – | 12 van 12 (VF) | 8 van 12 | 12 van 12 |
| K1 | 0,95–1,11 | 12 van 12, na 2–9 min | 12 van 12 | 12 van 12 |
| K6 | – | 11 van 12, na 4–9 min | 12 van 12 | 12 van 12 |
| K7 | 0,87–1,08 | 5 van 12, na 22–31 min | 12 van 12 | 12 van 12 |

Bijsturen betekent:
- V1: meer vocht;
- V3: noradrenaline ophogen;
- V4: dobutamine ophogen;
- V8: schokken met compressies, en na drie schokken amiodaron en een resternotomie.

Zonder behandeling stabiliseert geen enkele patiënt. Goed spel scoort bij elke patiënt hoger dan niets doen en dan
schadelijk spel. Dat de vaste voorbeeldrun niet elke patiënt stabiliseert, is de bedoeling: een andere patiënt vraagt
een andere dosis.

Gevonden en opgelost:
- In K7 telde een schadelijke run (hoge dosis adrenaline, JET op 220/min) bij de helft van de patiënten als
  gestabiliseerd, omdat MAP en CI net de grens haalden. Gestabiliseerd vraagt nu ook een frequentie tot 190/min.
- De namen van wat onbekend is, zouden tijdens het spelen het probleem verklappen ("rekbaarheid van het pericard",
  "kans dat een schok VF beëindigt"). Tijdens het spelen staat nu alleen hoeveel eigenschappen getrokken zijn.
- Registerbeschrijvingen als "versterking g in σ = tanh(g·e)" zijn in een debrief onleesbaar. Er zijn nu korte namen,
  met wat lager of hoger betekende.
- In V8 redt de vaste voorbeeldrun niet elke patiënt als de schokken niet aanslaan. Bijsturen volgens het algoritme
  na hartchirurgie (na drie schokken amiodaron en resternotomie) redt ze wel.
- "MAP bij aanvang" verscheen als "mAP"; afkortingen behouden nu hun hoofdletters.

## Wat nog niet klopt

- De spreidingen zijn placeholders van de bouwer. Voor V2 en V7 komen ze in ronde 6b uit de laag–hoog-antwoorden van
  de vragenlijst; voor de andere casussen is expertoordeel nodig (V71, V72).
- Ritmefrequenties in de tijdlijn (AF, JET, het tragere ontsnappingsritme in K6) variëren nog niet.
- Kansgebeurtenissen horen bij het patiëntnummer (V73). Een patiënt kan dus pech hebben met een schok die niet aanslaat.
- Een patiëntnummer hoort bij een scenarioversie: na een wijziging van de variatielijst kan hetzelfde nummer een andere
  patiënt geven.
- Een directe link naar een casus (`#/ic/V2`), ook na herladen, start de standaardpatiënt.
- K1 ligt dicht bij een omslagpunt: bij een iets ernstiger crisis gaat een onbehandelde patiënt al na ongeveer drie
  minuten in stilstand (V72).
- V7 warmt in het model niet vanzelf op, terwijl de casus zegt dat de patiënt opwarmt (V76).
- Enkele modelcoëfficiënten staan nog als getal in de engine (het effect van ECMO op de CVD, de perfusie-index bij een
  stilstand). Ze gaan in ronde 6b naar het register.
- De robuustheidstests maken de testrun langer: ongeveer vier minuten.

## Aannames en open vragen

Nieuwe aannames A116–A127 in `docs/assumptions.md`; nieuwe vragen V70–V76 in `docs/open-questions.md`.

## Hoe verder

Ronde 6b begint als de vragenlijst is ingevuld:
- kalibreren op de kalibratievragen en toetsen op de toetsvragen, zoals vooraf vastgelegd;
- de spreiding tussen patiënten in V2 en V7 uit de laag–hoog-antwoorden;
- uit ronde 4: amiodaron op de sinusfrequentie (V51), de adrenalinebolus bij zuigelingen (V52) en DDD bij de
  bovengrens (V53).
