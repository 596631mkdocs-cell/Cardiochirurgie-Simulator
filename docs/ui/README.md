# UI-spoor: wat er is en wat het kan worden (U0)

Werkmateriaal om uit te kiezen. Er is geen productcode veranderd. Alles hieronder is gemaakt op de build van `main`
(a63d4fc), op 1366 × 768, het kleinste scherm waarvoor de app nu wordt gecontroleerd.

| Map | Inhoud | Opnieuw maken |
| --- | --- | --- |
| [`huidig/`](huidig/index.md) | 25 schermafdrukken van de huidige app, met index | `node docs/ui/huidig/maak.mjs` |
| [`voorstellen/`](voorstellen/) | 5 schermen × 3 voorstellen als statische HTML, met schermafdruk | `node docs/ui/voorstellen/maak.mjs` |
| [`basis.md`](basis.md) | Eén voorstel voor het algemene uiterlijk: kleuren, letters, ruimte, knoppen, alarmen | voorbeeld: [`basis-voorbeeld.html`](basis-voorbeeld.html) |

De mockups gebruiken allemaal [`basis.css`](basis.css), zodat ze te vergelijken zijn op indeling, niet op kleur. De keuze
voor een indeling staat los van de keuze voor de basis. De gele notitie rechtsonder in elke mockup legt het idee uit;
in de schermafdrukken is ze weggelaten. Getallen en teksten komen uit de schermafdrukken of uit de app zelf
(V1 na 7 min, V3 bij de start, de voorbeeldrun "goed" van V1, OK-taak T1).

---

## 1. Analyse per scherm

Per scherm: wat de cursist er moet doen, wat het belangrijkst is om te zien, en waar de indeling dat nu tegenwerkt.

### Startmenu — [01](huidig/01-startmenu.png)

- **Doen:** een rol kiezen en een module beginnen; bijna altijd de IC-dienst.
- **Belangrijkst:** de gekozen rol en de weg naar een casus.
- **Wat tegenwerkt:**
  - Zeven moduletegels van gelijk gewicht. De IC-dienst valt alleen op door een dunne witte rand. Reviewmodus en
    parameterregister (voor experts) staan even groot als de oefeningen.
  - De rol staat twee keer op het scherm: als drie grote kaarten en als pil "Niveau: AIOS / ANIOS" rechtsboven.
  - De kaarten hebben veel lege ruimte (de rolkaarten zijn ~115 px hoog voor twee regels), de onderste derde van het
    scherm is leeg.
  - Van start naar bed zijn het drie schermen: startmenu, casuslijst ([02](huidig/02-ic-casuslijst.png)), overdracht
    ([03](huidig/03-ic-overdracht.png)). Op de casuslijst valt de onderste rij kaarten buiten beeld.

### IC aan bed — [04](huidig/04-ic-aan-bed.png), [06](huidig/06-ic-monitor-groot.png), [11](huidig/11-reanimatie-arrest.png), [13](huidig/13-pacing-avblok.png)

- **Doen:** kijken, onderzoeken, opdrachten geven, het effect beoordelen; snel handelen bij een alarm.
- **Belangrijkst:** de monitor (vooral MAP, HF, SpO2) en het alarm, daarna wat er loopt (pompen) en wat je hebt
  opgedragen.
- **Wat tegenwerkt:**
  - Drie kolommen van ongeveer gelijke breedte (bed 400 px, monitor 550 px, zijpaneel 390 px). De monitor, het
    belangrijkste, krijgt maar 40 % van de breedte; de curves zijn 340 px breed.
  - De bedtekening neemt de halve linkerkolom in en is niet aanklikbaar; de negen onderzoeksknoppen staan eronder.
    Wat je ziet (tekening) en wat je doet (knoppen) liggen apart.
  - De alarmtekst wordt afgekapt: "MAP laag: 62 …" ([04](huidig/04-ic-aan-bed.png)). De waarde waar het om gaat valt
    weg.
  - Een tegel in alarm knippert door de waarde heen: op het moment van de schermafdruk staat "81/53" bijna onleesbaar
    bruin op geel ([04](huidig/04-ic-aan-bed.png)). Bij hoog alarm is hetzelfde te zien als de kleur uitvalt.
  - Meldingen (toasts) vallen over de monitor en het zijpaneel: rechtsonder in [04](huidig/04-ic-aan-bed.png), vier
    stuks over de ECG-strook in [09](huidig/09-uitslagen.png), een stapel in [15](huidig/15-scenario-afgelopen.png).
  - Na "Monitor vergroten" ([06](huidig/06-ic-monitor-groot.png)) begint de sweep opnieuw; de curves vullen pas na
    een omloop de breedte. Het zijpaneel blijft 390 px breed, ook als de monitor groot is.
  - In het zijpaneel staan opdrachten, pompen, beademing met curves, drains en pacemaker onder elkaar; de pompnamen
    worden afgekapt ("Noradrenaline 100 µg/…"). Uitslagen, logboek en patiënt zitten achter tabs.
  - Zeven even grote actieknoppen onderaan; de reanimatieknop staat los rechtsboven tussen pauze en Beëindigen, dicht
    bij "Beëindigen".
  - Bij een arrest ([11](huidig/11-reanimatie-arrest.png)) kleuren vier tegels tegelijk rood of blauw; welk alarm het
    zwaarst weegt zie je alleen in de alarmbalk ("VF/VT +3").

### Voorschrijven — [07](huidig/07-voorschrijven.png), [08](huidig/08-voorschrijven-dobutamine.png)

- **Doen:** een middel vinden, een dosis invullen, opdragen; zien wat er al loopt.
- **Belangrijkst:** het middel, de dosis met omrekening (mL/u), en de toestand van de patiënt terwijl je kiest.
- **Wat tegenwerkt:**
  - De dialoog bedekt de hele monitor. Wie dobutamine voorschrijft omdat de druk laag is, ziet de druk niet meer.
  - Elke rij heeft een vooringevuld dosisveld en een eigen "Opdragen"-knop: zes knoppen "Opdragen" onder elkaar,
    dicht op elkaar ([07](huidig/07-voorschrijven.png)). Een klik op de verkeerde rij is snel gemaakt.
  - De regel met bereik ("gebruikelijk 0,02 – 0,5 … · 100 µg/mL · intraveneus") loopt over twee regels en is
    grijs-op-grijs.
  - "Opdrachten" staat onder de lijst; bij een lange lijst valt die buiten beeld. In [08](huidig/08-voorschrijven-dobutamine.png)
    is de dialoog half leeg.
  - Twee sluitknoppen ("Sluiten" boven, "Klaar" onder) die hetzelfde doen.

### OK tijdens een steek — [20](huidig/20-ok-taakkeuze.png), [21](huidig/21-ok-steek.png), [22](huidig/22-ok-resultaat.png)

- **Doen:** de naald laden, insteken, langs de boog draaien, uitsteken, doortrekken; met weinig weefselschade.
- **Belangrijkst:** het operatieveld groot, de belasting van het weefsel op het moment zelf, en waar je bent in de taak.
- **Wat tegenwerkt:**
  - De zijbalk (330 px) is één lange tekst: waarschuwing, taakuitleg van tien regels, een tabel met negen toetsen. Die
    tekst is tijdens een steek niet nodig, maar staat er steeds.
  - De belasting van het weefsel is alleen te zien als een witte gloed rond de insteek; een getal of balk ontbreekt
    tijdens de steek. De maat komt pas in het resultaat (2,40 N in [22](huidig/22-ok-resultaat.png)).
  - De laadplek en -hoek van de naaldvoerder staan onder de vouw van de zijbalk ([20](huidig/20-ok-taakkeuze.png)).
  - Het resultaat ([22](huidig/22-ok-resultaat.png)) is een tabel van ~20 regels over het veld heen; onderaan afgekapt.
    Veel regels staan op "–".
  - Het pincet bestaat in de scène maar is niet bedienbaar (zit in PR #8); in de huidige indeling is er geen plek voor
    een tweede hand.
  - Er is geen "nog niets gekozen": T0 staat bij openen al aan.

### Debrief — [16](huidig/16-debrief-bovenaan.png), [17](huidig/17-debrief-volledig.png)

- **Doen:** begrijpen wat er gebeurde, wat je goed en minder goed deed, en waarom; terugkijken op beslismomenten.
- **Belangrijkst:** uitkomst, jouw beloop, de beslismomenten met de vraag om op terug te kijken.
- **Wat tegenwerkt:**
  - Veertien panelen in twee kolommen; de pagina is 3300 px hoog ([17](huidig/17-debrief-volledig.png)). "Jouw beloop:
    wat ging goed, wat niet" staat pas na tijdlijn, werkwijze, wat-gebeurde-er en deze-patiënt.
  - De beslismomenten (de vragen om op terug te kijken, het meest leerzame deel) staan helemaal onderaan.
  - De linkerkolom (tijdlijn) is kort, de rechter lang: onder de tijdlijn blijft een groot leeg vlak.
  - De tijdlijn en de tekst "Wat gebeurde er" beschrijven dezelfde momenten, maar zijn niet aan elkaar gekoppeld.
  - Score en weging staan bovenaan als grootste getal (100), terwijl de weging een placeholder is.

### Overige schermen (geen voorstellen in U0)

- **Casuslijst** ([02](huidig/02-ic-casuslijst.png)): onderste rij kaarten buiten beeld; voorbeeldruns verstopt in een
  uitklapper per kaart. Gaat op in de keuze voor het startmenu (voorstel C vervangt hem).
- **Overdracht** ([03](huidig/03-ic-overdracht.png)): leest goed; de tekst staat in een smalle dialoog over het hele
  IC-scherm, terwijl de klok nog niet loopt.
- **Uitslagen en interpretatie** ([09](huidig/09-uitslagen.png), [10](huidig/10-interpretatie-dialoog.png)): de
  interpretatiedialoog is goed (beeld groot, klok stil); de uitslagenlijst in het zijpaneel is smal en wordt bedekt
  door toasts.
- **Ritme en reanimatie, pacing** ([12](huidig/12-dialoog-ritme-reanimatie.png), [14](huidig/14-dialoog-pacing.png)):
  dialogen over de monitor heen, terwijl het ritme het belangrijkste is om te zien. In elk IC-voorstel hieronder blijft
  de monitor zichtbaar bij deze dialogen.
- **MDO** ([18](huidig/18-mdo-scherm.png), [19](huidig/19-mdo-dialoog-aan-bed.png)): drie kaarten, de onderste helft
  leeg; de dialoog aan bed is overzichtelijk.
- **Register en review** ([23](huidig/23-register.png), [24](huidig/24-review.png)): werkschermen voor experts, dicht
  maar functioneel; geen prioriteit.
- **Lab** ([25](huidig/25-lab.png)): drie kolommen met schuiven, diagram en vier grafieken; vol, maar zonder klok of
  alarm minder kritisch.
- **Overal:** de bovenbalk met zeven navigatieknoppen staat ook tijdens een IC-dienst niet (die heeft een eigen kop),
  maar wel in debrief en OK, waar hij 60 px hoogte kost. De melding "Trainingssimulatie, niet voor klinisch gebruik"
  staat overal; in de voorstellen blijft ze, als vaste smalle balk bovenaan.

---

## 2. Voorstellen

Per scherm drie verschillende opzetten. Per voorstel: het idee, en wat het kost (welke code verandert, welke
end-to-endcontroles in `e2e/run.mjs` het raakt). Alle voorstellen veranderen alleen waar iets staat, niet wat de
simulator berekent of zegt.

### Startmenu

| | |
| --- | --- |
| ![A](voorstellen/startmenu/a.png) | **[A · Eén weg naar de dienst](voorstellen/startmenu/a.html)**<br>**Idee:** de IC-dienst is de hoofdknop "Dienst beginnen", met de rol direct erboven; de andere modules als rustige lijst rechts, expertdingen apart.<br>**Kost:** alleen `screens/Home.tsx` en wat CSS. Geen e2e-controle leunt op de tegels van het startmenu; het demopad (`DemoBar`) wordt een link. Klein. |
| ![B](voorstellen/startmenu/b.png) | **[B · Rol links, oefeningen per doel](voorstellen/startmenu/b.html)**<br>**Idee:** de rol staat vast in een zijbalk; modules gegroepeerd naar "oefenen" en "begrijpen"; review en register zakken naar de voet.<br>**Kost:** `Home.tsx` en CSS; de niveau-pil in `AppHeader` kan weg. Geen e2e-controles geraakt. Klein. |
| ![C](voorstellen/startmenu/c.png) | **[C · Dienstbord](voorstellen/startmenu/c.html)**<br>**Idee:** het menu is een bord met bedden (blinde kaarten zoals nu, zonder diagnose) en OK-taken; je start direct een casus, de casuslijst vervalt als apart scherm.<br>**Kost:** `Home.tsx` neemt de casuslijst uit `screens/Icu.tsx` over (patiëntkeuze, moeilijkheid, voorbeeldruns). Raakt de e2e-controles op `.scen-card`, `details.ref-runs`, de radiogroep "Moeilijkheid van de casus" en "Elke start een nieuwe patiënt" (zes plekken) en `e2e/shots.mjs`. Middel. |

### IC aan bed

| | |
| --- | --- |
| ![A](voorstellen/ic-bed/a.png) | **[A · Patiënt in het midden](voorstellen/ic-bed/a.html)**<br>**Idee:** de patiënt staat centraal en is aanklikbaar per lichaamsdeel (dat ís het onderzoek); de cijfers staan er als ring omheen, drie curves eronder; pompen en uitslagen in een lade.<br>**Kost:** groot. Nieuwe tekening met klikvlakken in `icu/Bedside.tsx`, `Monitor.tsx` opgesplitst in losse tegels, het zijpaneel wordt een lade. Raakt de groep "Lichamelijk onderzoek" (knoppen moeten blijven bestaan), `section.bedview`, de controle op `.mrow .ntile` in `shots.mjs`, en de controles die de tabs "Overzicht", "Uitslagen", "Logboek", "Patiënt" openen. Minder curves zichtbaar: CVD en CO2 alleen als getal. |
| ![B](voorstellen/ic-bed/b.png) | **[B · Werkbalk met panelen](voorstellen/ic-bed/b.html)**<br>**Idee:** één vaste werkbalk links (handelen boven, kijken onder, reanimatie onderaan apart); elke knop klapt één paneel open naast een monitor die altijd groot blijft, ook tijdens voorschrijven en reanimatie.<br>**Kost:** middel tot groot. `screens/Icu.tsx` krijgt een paneelstand in plaats van modale dialogen; de dialogen uit `icu/Dialogs.tsx` en `Prescribe.tsx` worden panelen (zelfde inhoud). De e2e zoekt ze als `getByRole('dialog', { name })`: de panelen houden `role="dialog"` en hun naam, dan blijven die controles heel. De controle "de actiebalk is in elke casus dezelfde" (`navigation` "Acties") moet naar de werkbalk wijzen. |
| ![C](voorstellen/ic-bed/c.png) | **[C · Echte IC-monitor](voorstellen/ic-bed/c.html)**<br>**Idee:** het scherm ís de monitor op volle grootte; kijken (links) en handelen (rechts) zitten als softkeys aan de rand; wat je opent komt als inzet over de curves.<br>**Kost:** middel. De stand "Monitor vergroten" wordt de standaard; `BedsideView` en het zijpaneel worden inzetten. Raakt `section.bedview` en de tabs, en de controles die zonder klik in het zijpaneel lezen (pompen, team, opdrachten). Risico: inzetten bedekken curves, en de bedtekening verdwijnt grotendeels. |

### Voorschrijven

| | |
| --- | --- |
| ![A](voorstellen/voorschrijven/a.png) | **[A · Catalogus en opdrachtbon](voorstellen/voorschrijven/a.html)**<br>**Idee:** links een lijst om te kiezen (zonder invulvelden), rechts één invulvak voor het gekozen middel en de opdrachten; één knop "Opdragen" in plaats van een per rij. Een monitorregel blijft bovenaan.<br>**Kost:** middel. `icu/Prescribe.tsx` krijgt een selectie-stap. Raakt de e2e die per rij invullen: `tr[data-item=…]`, `getByLabel('Dosis … in …')` in de helper bovenaan `run.mjs` (die wordt gebruikt door alle voorbeeldruns), en de controle op `details.rx-model`. Eén klik extra per opdracht. |
| ![B](voorstellen/voorschrijven/b.png) | **[B · Lade naast de monitor](voorstellen/voorschrijven/b.html)**<br>**Idee:** dezelfde rijen als nu, maar als lade rechts; de monitor blijft links in beeld, zodat je de druk ziet terwijl je doseert. Wat loopt staat bovenaan in de lijst, met "Wijzigen" en "Stop".<br>**Kost:** klein tot middel. `Prescribe.tsx` blijft bijna gelijk; `Modal` krijgt een lade-variant. Labels en `data-item` blijven, dus de e2e blijft heel als de rijen `tr` blijven of de selector meegaat. Past vanzelf bij IC-voorstel B. |
| ![C](voorstellen/voorschrijven/c.png) | **[C · Snelinvoer en pompenwand](voorstellen/voorschrijven/c.html)**<br>**Idee:** typ middel en dosis in één regel ("dobu 5"); de app toont wat het wordt (5 µg/kg/min = 4,7 mL/u). Eronder de pompen zoals ze aan bed hangen. Alleen wat bij je eigen tekst past, geen voorstellen.<br>**Kost:** groot. Een invoerparser (eenheden, komma's, volumes en inloopduur) in `Prescribe.tsx`, met eigen tests; de volledige lijst blijft nodig voor wie niet weet hoe het middel heet. De e2e-helper kan de lijst blijven gebruiken. Risico: een parser die een getal verkeerd leest, is een fout die in de echte kliniek ook voorkomt; dat is een didactische keuze, geen UI-keuze. |

### OK tijdens een steek

Het OK-scherm wacht op PR #8 (OK 10.0 en 10.1) voordat er iets wordt gebouwd. De achtergrond van de mockups is de
echte schermafdruk [21](huidig/21-ok-steek.png); alleen de indeling eromheen verschilt.

| | |
| --- | --- |
| ![A](voorstellen/ok-steek/a.png) | **[A · Groot beeld met HUD](voorstellen/ok-steek/a.html)**<br>**Idee:** het veld vult het scherm; belasting (met scheurgrens), hoek en diepte links, de instrumenten per hand rechts, één regel toetsen onderaan. Uitleg achter "?".<br>**Kost:** middel. `screens/Ok.tsx` verliest de zijbalk; de belasting moet live uit `ok/sim.ts` worden getoond (de waarde bestaat al voor het resultaat). Raakt `aside.ok-side` (2 controles), `ul.ok-legend` en `details.ok-pad`; de `data-testid`'s blijven. Past ook bij VR, waar alleen een HUD kan. |
| ![B](voorstellen/ok-steek/b.png) | **[B · Cockpit: twee handen](voorstellen/ok-steek/b.html)**<br>**Idee:** links het paneel van de linkerhand (pincet), rechts dat van de rechterhand (naaldvoerder, laden, meters); het veld in het midden. Maakt ruimte voor het pincet uit PR #8.<br>**Kost:** middel. De huidige zijbalk wordt twee panelen; de laadschuiven (`ok-load`) komen boven de vouw. Raakt `aside.ok-side`; testid's blijven. Het veld wordt smaller (900 px). |
| ![C](voorstellen/ok-steek/c.png) | **[C · Fasen en steekkaart](voorstellen/ok-steek/c.html)**<br>**Idee:** een steek als vijf fasen (laden, inzetten, door het weefsel, uitsteek, doortrekken) met alleen de uitleg van nu; rechts een kaart van de wond en de maten van deze steek naast hun doel.<br>**Kost:** groot. De fase bestaat al (`data-testid="ok-phase"`) maar niet in vijf stappen; de indeling in fasen raakt het model van de taak. Moet eerst met het OK-spoor worden afgestemd. De steekkaart vraagt een 2D-weergave van de markeringen. |

### Debrief

| | |
| --- | --- |
| ![A](voorstellen/debrief/a.png) | **[A · Tijdlijn eerst](voorstellen/debrief/a.html)**<br>**Idee:** de tijdlijn over de volle breedte is de ingang; klik een moment en eronder staat de toestand, wat je deed, de uitleg en de vraag om op terug te kijken. De rest achter knoppen.<br>**Kost:** middel tot groot. `screens/Debrief.tsx` en `debrief/timeline.tsx` krijgen een gekozen moment; de koppeling tussen tijdlijn, "Wat gebeurde er" en beslismomenten bestaat in de data maar niet op het scherm. De e2e leest de debrieftekst uit `main` (`/Beperkingen van het model/`, `/Beslismomenten in jouw beloop/` en meer): panelen achter knoppen moeten in de DOM blijven of de controles moeten ze eerst openen. |
| ![B](voorstellen/debrief/b.png) | **[B · Verslag in lagen](voorstellen/debrief/b.html)**<br>**Idee:** één leesbare kolom met inhoudsopgave; bovenaan "in het kort" (uitkomst en de bestaande zinnen van "Jouw beloop"), daarna werkwijze, wat gebeurde er, beslismomenten, en achtergrond.<br>**Kost:** klein. Volgorde en kolommen in `Debrief.tsx` en CSS. Alle tekst blijft op de pagina, dus de e2e-controles blijven heel zolang de panelen niet dichtgeklapt zijn (in de mockup zijn twee panelen dichtgeklapt; dat zou ik in de bouw open laten). |
| ![C](voorstellen/debrief/c.png) | **[C · Bespreking per moment](voorstellen/debrief/c.html)**<br>**Idee:** de debrief als een nabespreking met de supervisor: één moment per scherm (toestand, wat je deed, de vraag), vooruit en terug; de samenvatting is het laatste moment.<br>**Kost:** groot. Nieuwe navigatie in `Debrief.tsx`; de bestaande panelen moeten per moment worden opgesplitst. Raakt bijna alle debrief-controles in de e2e (ze lezen alles uit één pagina); een "Hele verslag"-weergave moet blijven voor export en e2e. |

---

## 3. Wat ik zou kiezen

| Scherm | Keuze | Waarom |
| --- | --- | --- |
| Startmenu | A | Wie de app opent wil bijna altijd een dienst draaien; A maakt dat één klik, voor weinig code. |
| IC aan bed | B | De monitor blijft groot en zichtbaar bij elke handeling, en één werkbalk maakt plaats voor alles wat nog komt. |
| Voorschrijven | B | Je ziet de druk terwijl je doseert, en het verandert de bediening en de e2e het minst. |
| OK tijdens een steek | B | Twee handen, twee panelen: er is meteen plek voor het pincet uit PR #8, zonder het model te raken. |
| Debrief | B | Het leerzaamste deel komt bovenaan, alle tekst blijft staan (export en e2e heel), en het is weinig werk. |

IC B en voorschrijven B horen bij elkaar: de lade van voorschrijven is dan een van de panelen. Debrief A is een goede
tweede stap na B, als de koppeling tussen tijdlijn en momenten er is.

## 4. Losse punten die bij de inventaris opvielen

Klein en los van de keuze tussen voorstellen; nagespeeld op de build (ook na 12 s is de MAP-alarmtekst afgekapt en
knippert "84/56" weg). Op te pakken in de eerste UI-PR van het betreffende scherm:

1. De alarmtekst wordt afgekapt, ook als er ruimte is voor de waarde ([04](huidig/04-ic-aan-bed.png)).
2. Een tegel in alarm laat de waarde zelf knipperen (zo bedoeld in `icu.css`), waardoor ze de helft van de tijd
   onleesbaar is; de basis stelt voor de rand en het vlak te laten spreken en de waarde stil te houden ([04](huidig/04-ic-aan-bed.png)).
3. Het OK-resultaat valt onderaan buiten beeld ([22](huidig/22-ok-resultaat.png)).
