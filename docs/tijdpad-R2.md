# Inhoudelijk pad tot en met het einde van R2

Opgesteld 28 november 2026. Geen datums: dit is de volgorde van de inhoudelijke verbeteringen tot release R2 uit de
productspecificatie (§3: dienstmodus, MDO, communicatie, ritme, OK-taak T3, leercurven; mijlpalen M5 en M6), met de
fysica eronder die klopt. Een stap begint als de stappen waar hij op bouwt klaar zijn.

## Werkwijze: subdoelen in plaats van alles in één keer

- Elke ronde is opgeknipt in **subdoelen** (10.1, 10.2, ...). Een subdoel is klein, heeft een eigen "klaar als" en
  eigen tests, en is een eigen pull request. Pas als het groen en gereviewd is, begint het volgende.
- Het **eerste subdoel** van een ronde pakt het lastigste of onzekerste stuk. Gaat dat mis, dan passen we de ronde aan
  voordat er veel op gebouwd is.
- Na elke ronde volgt een **speelmoment**: jij speelt het zelf en zegt of het klopt. Pas met jouw "tevreden" gaat de
  ronde als af in het rondeplan. Bevindingen worden een extra subdoel, geen nieuwe ronde.
- Een demo voor de onderzoeksgroep komt pas als jij tevreden bent met het geheel; dat is geen stap in dit pad.

## Wat van R2 al klaar is

MDO als beslismoment (5b), ritmestoornissen (V5, V8, K6, K7), de losse hechting (T1), de mitralisannulus (8, 8b),
naald en naaldvoerder (9). Op 30 november 2026 ook: 6b-A.1 en 6b-A.2 (in `main`), 10.0 en 10.1 (gebouwd, PR #8).

## Het pad in één beeld

```
OK:  10 pincet ──► 11 weefsel ──► 12 draad en knopen (T2, T3) ─────────────────┐
IC:  6b-A kalibratie ──► 8c wat als ──► 14 leercurven (M5) ──► 16.1–16.2 gesprekken ┼──► 15 dienstmodus (M6) ──► 16.3 ──► R2 af
     6b-B kalibratie met vragenlijst (zodra die er is, los van de rest)
UI:  U0 inventaris en voorstellen ──► per scherm een nieuwe indeling (los van de rest; een scherm wacht als een bouwspoor er werkt)
```

**Volgorde (30 november 2026).** Het OK-spoor is de lange weg (ronde 11 en 12 zijn echte fysica). Leercurven (14) en de
gesprekken met ouders (16.1 en 16.2) hangen niet af van de OK-fysica: het IC-spoor pakt ze op na 8c, terwijl het
OK-spoor door 11 en 12 gaat. Alleen de dienstmodus (15) en het gesprek als taak in de dienst (16.3) wachten op beide
sporen. Zo staat het IC-spoor niet stil.

## Stap 1 — Twee instrumenten (OK, ronde 10)

| Subdoel | Inhoud | Klaar als |
| --- | --- | --- |
| 10.0 | Herstel na de review van R2.9: kaakcontact, bereikbaarheid van de naald, gaten, volgorde van schade | De kruisproeven van de review slagen als regressietest |
| 10.1 | Een tweede hand op de desktop: het pincet bewegen, openen en sluiten naast de naaldvoerder | Beide instrumenten onafhankelijk te bedienen; een poging met beide speelt exact opnieuw af |
| 10.2 | De naald bij de punt opvangen met het pincet en overgeven | Overgeven lukt zonder de naald te laten vallen; allebei tegelijk aan de naald geeft belasting en zo nodig een scheur |
| 10.3 | Tegendruk met het pincet op het huidige weefsel | Tegendruk verandert indrukking en prikkracht zichtbaar en meetbaar; eversie volgt in stap 3 |
| 10.4 | Hand en richting: voorkeurshand en spiegelen, een naderingszijde die niet omklapt, forehand en backhand, de hand van boven, het draaibereik van de pols | Criteria volgen na 10.3 |

**Speelmoment:** een steek met twee handen voelt als hoe je het in het echt doet.

## Stap 2 — Het model klopt beter (IC, ronde 6b-A)

Kan tegelijk met stap 1.

| Subdoel | Inhoud | Klaar als |
| --- | --- | --- |
| 6b-A.1 | Modelcoëfficiënten uit de engine naar het register | Gedrag exact gelijk (regressie en replay); geen klinisch getal meer in de engine |
| 6b-A.2 | De vier afwijkende effecten: amiodaron op de sinusfrequentie, adrenalinebolus bij de zuigeling, DDD bij de bovengrens, passief opwarmen | Richting en grootteorde passen bij de literatuur die erbij staat |
| 6b-A.3 | De ademprikkel bij hypoxemie | Een lage saturatie geeft een duidelijke stijging van de ademfrequentie |
| 6b-A.4 | Gevoeligheidsanalyse per casus | Per casus de paar parameters die het beloop bepalen; de vragenlijst gaat alleen daarover |
| 6b-A.5 | Wat aan de rand van de bereiken misgaat (uit 6b-A.4): goede voorbeeldruns, geldigheidsgrens in K1, startdrukken, stollingsdrempels | Goed spel stabiliseert over de registerbereiken; criteria geschreven 3 december, wacht op drie beslissingen |
| 6b-A.6 | Afstelscript: bepalende waarden binnen hun bereik zoeken op vooraf vastgelegde doelen | Tweelingproef in V1 en V2 vindt de waarden terug of zegt welke niet te bepalen zijn; model en register onveranderd |
| 6b-A.7 | Bloedverlies bij volwassene en zuigeling als proefcasussen van het afstelscript | Volgt na 6b-A.6 |

**Speelmoment:** de casussen V2, V4 en K7 voelen klinisch geloofwaardiger dan nu.

## Stap 3 — Weefsel dat vervormt (OK, ronde 11)

Na stap 1.

| Subdoel | Inhoud | Klaar als |
| --- | --- | --- |
| 11.1 | Een vervormbaar kussen dat stabiel blijft | Geen trillen of exploderen bij de proeven van ronde 7; vlot genoeg op een gewone laptop. Lukt dat niet, dan eerst de prestaties, en pas daarna 11.2 |
| 11.2 | Randen die meebewegen en everteren onder het pincet | Eversie zichtbaar en meetbaar; de krachten van ronde 7 blijven in de buurt van het oefenkussen |
| 11.3 | Gaten met een grootte die lekken | Een te grote of scheve steek lekt in een eenvoudige drukproef, een goede niet |
| 11.4 | Verschillende weefsels: kussen, dun atrium, kwetsbare aorta, prothese | Hetzelfde handelen geeft per weefsel een ander, verklaarbaar gevolg |

**Speelmoment:** het weefsel reageert zoals je verwacht.

## Stap 4 — Wat als in de IC (ronde 8c)

Na stap 2.

| Subdoel | Inhoud | Klaar als |
| --- | --- | --- |
| 8c.1 | Een eigen run exact terugzetten naar een gekozen moment | Vanaf dat moment speelt alles exact zoals eerst |
| 8c.2 | Eén handeling anders: weglaten, eerder, later, andere dosis | Alleen die handeling verschilt, al het andere blijft gelijk |
| 8c.3 | Beide beloops naast elkaar | Duidelijk gelabeld als modelberekening met placeholders, geen voorspelling |

**Speelmoment:** je kunt zelf uitzoeken wat een andere keuze had gedaan.

## Stap 5 — Draad en knopen (OK, ronde 12)

Na stap 3.

| Subdoel | Inhoud | Klaar als |
| --- | --- | --- |
| 12.1 | De draad als touw door het steekkanaal | Spanning trekt de wondranden naar elkaar; de draad kan niet door het weefsel |
| 12.2 | De instrumentknoop (T2) | Worpen herkend; vierkante en chirurgenknoop houden, een slechte knoop slipt |
| 12.3 | Doorlopend hechten over een spleet (T3) | Steekafstand, gaping en gelijkmatige spanning gemeten en in de debrief |

**Speelmoment:** een doorlopende hechting met knoop voelt af.

## Stap 6 — Leercurven en subscores (ronde 14, M5)

IC-spoor, na stap 4 (8c). Wat de OK-taken nodig hebben, komt erbij als ronde 12 af is.

| Subdoel | Inhoud | Klaar als |
| --- | --- | --- |
| 14.1 | Elke poging bewaart subscores per categorie | Ook voor oude pogingen te herberekenen uit de opgeslagen gegevens |
| 14.2 | Een leercurve per taak en per casus | Zichtbaar over pogingen heen |
| 14.3 | Scenario en moeilijkheid aanpassen via JSON | Een niet-programmeur kan het, met een korte uitleg (acceptatie M5) |

## Stap 7 — De dienstmodus (ronde 15, M6, beide sporen)

Na stap 6.

| Subdoel | Inhoud | Klaar als |
| --- | --- | --- |
| 15.1 | Eén klok met een taakwachtrij, eerst IC-alarm en MDO | Twee taken tegelijk lopen door op dezelfde klok |
| 15.2 | OK-oproep en telefoon erbij; urgentie, duur, deadline, gevolgen | Te laat of nooit uitvoeren heeft een zichtbaar gevolg |
| 15.3 | Presets en een score op prioriteren | Meerdere goede volgordes tellen als goed, tegen een referentie van een ervaren collega |
| 15.4 | Een gemengde dienst van ongeveer 20 minuten | Speelbaar met een samenvattende score (acceptatie M6) |

**Speelmoment:** een dienst voelt als een dienst.

## Stap 8 — Gesprekken met ouders (ronde 16)

16.1 en 16.2 door het IC-spoor na stap 6; 16.3 na 15.2.

| Subdoel | Inhoud | Klaar als |
| --- | --- | --- |
| 16.1 | Eén dialoogboom: slecht nieuws na een complicatie | Doorloopbaar met verschillende uitkomsten |
| 16.2 | Scoren op SPIKES | Empathie, jargon en begrip controleren zijn apart zichtbaar |
| 16.3 | Het gesprek als taak in de dienst | Verschijnt als telefoon of afspraak in de wachtrij |

## Los van de volgorde: kalibratie met de vragenlijst (ronde 6b-B)

Zodra clinici de vragenlijst over tamponade en nabloeding hebben ingevuld. R2 hangt er niet van af, maar hoe eerder,
hoe beter het model.

## R2 af

Alle stappen gespeeld en door jou goedgekeurd, alle tests groen, een verslag R2 met wat klopt, wat placeholder is en
wat ontbreekt. Daarna kies jij of het tijd is voor de onderzoeksgroep.

## Wat jij moet regelen, buiten het bouwen

| Voor stap | Wat |
| --- | --- |
| 6b-B | De vragenlijst V2/V7 bij twee of drie clinici uitzetten (kan nu al) |
| 15.3 | Een referentie voor prioriteren laten opstellen door een ervaren collega |
| 15 | Besluit over K3: de spec noemt K3 bij M6, maar dat is een nieuwe casus. Zonder K3 telt M6 met de bestaande casussen |

## Als iets niet lukt

Eerst schuift stap 8 (gesprekken) naar na R2; de fysica en de dienstmodus gaan voor.
