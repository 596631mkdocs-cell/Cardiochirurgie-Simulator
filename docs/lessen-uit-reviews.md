# Lessen uit de reviews

Wat een onafhankelijke review vond terwijl alle tests groen waren, omgezet in een controle voor de volgende ronde.
De skill `ronde-criteria` neemt de passende lessen op als criterium, de skill `ronde-bouw` loopt ze na vóór de pull
request, en de subagent `tegenlezer` gebruikt ze als proeven. Na elke verwerkte review voegt de bouwer onderaan
een regel toe als de bevinding een patroon is (skill `review-verwerken`). Eén regel per les: wat je controleert, en
waar het vandaan komt.

## Gedrag en fysica

1. **Wat het scherm toont, telt de debrief.** Elke waarde die het paneel toont en de debrief samenvat, komt uit
   dezelfde boekhouding en wordt per beeld bijgeschreven op de plek waar ze ontstaat; niets wordt achteraf opnieuw
   berekend. (Review R2.9, K8: 4,89 N in het paneel, 0,02 N in de debrief.)
2. **Dezelfde beweging, dezelfde uitkomst bij elke tijdstap.** Speel dezelfde invoer bij 10, 30, 60 en 120 stappen
   per seconde en bij een onregelmatige reeks; de eerste gebeurtenis en de piek zijn gelijk binnen een vooraf
   gekozen maat. Gaan twee grenzen in één stap over, dan telt wat langs de beweging het eerst komt. (R2.9, K7.)
3. **Een grens houdt tegen of heeft een gevolg.** Een beweging voorbij een grens wordt begrensd of geeft
   gemodelleerde schade; ze gaat nooit stil door met alleen een foutmelding. (R2.9, K5: kaken 2,43 mm in het weefsel
   en toch een voltooide steek.)
4. **Een drempel volgt de maat van het ding.** Een vaste zoekstraal of vangafstand die los staat van de grootte van
   het object, is verdacht. (R2.9, K2: zoekstraal 1 mm bij een gat van 0,13 mm.)
5. **Benoem de toestand die het is.** Een melding of teller zegt alleen "verdwenen", "veilig" of "gelukt" als de
   meetkunde dat ook zegt; een tussengeval krijgt een eigen naam. (R2.9, K6.)

## Tests en referenties

6. **Een test moet rood kunnen worden.** Verander één regel die het criterium breekt en kijk of de test faalt
   (mutatieproef). Een test die al slaagde vóór de code, of die na een mutatie groen blijft, meet het criterium
   niet. (R6b-A.1, B3.)
7. **Exacte referenties.** Geen JSON voor getallen die exact moeten zijn: NaN, Infinity en −0 worden `null` of 0.
   Hash vanaf tijdstip nul. (R6b-A.1, B3.)
8. **Een controle die kan falen.** Een vergelijkingsscript negeert alleen metadata (tijd, commit), meldt bij een
   verschil de plek en stopt met een foutcode. Probeer het met één gewijzigde waarde. (R6b-A.1, B2.)
9. **Proeven binnen het bereik.** Een test die een registerwaarde laat werken, gebruikt waarden binnen het bereik
   van het register, geen uitersten als −100. (R6b-A.1, B6.)
10. **Scanners lopen alles af.** Een test die de broncode doorzoekt, loopt submappen af en ziet ook constante
    rekenuitdrukkingen en `Number('…')`. (R6b-A.1, B5.)

## Register, invoer en verslag

11. **Een deler is positief.** Een registerwaarde of scenario-instelling waardoor gedeeld wordt, geeft bij nul of
    negatief een fout bij de start, met het id. (R6b-A.1, B1.)
12. **Structureel of toch een modelkeuze.** Een "numerieke" grens (`Math.max(1, …)`, een afkapwaarde) die de cursist
    kan merken, is een modelkeuze en hoort in het register. (R6b-A.1, B4.)
13. **Geen bron zonder nalezen.** Ook in een inventaris of tabel staat geen richtlijn of publicatie die je niet zelf
    hebt nagelezen; anders "eigen modelkeuze, geen bron gecontroleerd". (R6b-A.1, B7.)
14. **Getallen in het verslag komen uit de uitvoer.** Aantallen tests, cases en snapshots neem je over uit wat je
    in deze sessie draaide, en "alles wat de cursist ziet" schrijf je alleen als de vingerafdruk dat ook dekt.
    (R6b-A.1, stap 2.)
15. **Een toestand die eindigt, verdwijnt ook.** Een optioneel uitvoerveld dat alleen bij een toestand wordt gezet,
    wordt ook weer weggehaald; speel heen en terug (1:1 → 2:1 → 1:1 → andere modus → uit). (R6b-A.2, B1.)
16. **Twee grenzen, beide kanten en beide volgordes.** Bij twee drempels die samen gedrag bepalen: toets net onder en
    boven elke grens, ook als hun volgorde omkeert binnen het registerbereik. (R6b-A.2, B3.)
17. **Wat mag veranderen, ligt vooraf vast.** Een regressietest stelt runs vrij op casus en spel, nooit op wat de run
    zelf uitvoert; en de vrijgestelde lijst is precies de lijst die verandert. (R6b-A.2, B4.)
18. **Verschillen tellen op de onafgeronde waarden.** Een verschillentabel komt uit de bestanden, met het doel
    (kalibratie of toets) erbij; afronding pas bij het tonen. (R6b-A.2, B6.)
19. **Een end-to-endtest racet niet tegen de klok.** Pauzeer een lopende simulatie vóór controles die tijd kosten; een
    trage CI-runner mag de uitkomst niet veranderen. (CI van PR #6.)

20. **Een tolerantie in de tekst vervangt het mechanisme niet.** De tekst (en de tekening) volgt de berekende
    toestand, via dezelfde beslissing als het model; geen marge rond een getal om te raden welke tak het model nam.
    Toets net onder, op en net boven het omslagpunt. (R6b-A.2, hercontrole B2 en B3.)
21. **Een grens geldt in elk beeld, ook bij een overgang.** Toets een grens met dezelfde toestand als waarmee ze
    daarna wordt toegepast, ook in het beeld waarin de fase wisselt en vóór de taak begint; en bewijs het met
    willekeurige bewegingen bij willekeurige tijdstappen waarin de grens in geen enkel beeld wordt overschreden.
    (R10.0, B1.)
22. **Wat de melding belooft, doet de volgende handeling.** Test melding, retourwaarde, teller en steeknummer samen,
    in elke fase waarin de handeling kan vallen (hier: vóór en na de uitsteek). (R10.0, B2.)
23. **De zoeker gebruikt de controle van het instrument.** "Er is een plek" en "het instrument accepteert de plek"
    komen uit dezelfde functie; een raster is nooit grover dan wat het zoekt. Vergelijk de zoeker met een fijn raster.
    (R10.0, B3.)
24. **Een gebeurtenis volgt de beweging, niet de eindstand.** Waar en of iets een grens of oppervlak kruist, bepaal je
    langs de weg tussen twee beelden; de tijdstapproef bevat ook zuiver verschuiven en omkeren, niet alleen de nette
    draaiing. (R10.0, B4 en B5.)
25. **Een melding is pas af als de gebruiker haar ziet.** Een functie die de melding kan geven maar door niets in de
    app wordt aangeroepen, telt niet; toets end-to-end dat de tekst op het scherm staat. (R10.0, melding bij inlezen.)
26. **Een toets moet beide kanten op kunnen vallen.** Ga van elke vergelijking na welke waarden de vergeleken
    grootheid kan aannemen; een afstand die door de meetkunde altijd 0 of heel groot is, toetst niets, hoe goed de
    regel ook klinkt. Zoek het geval dat net aan de verkeerde kant moet vallen. (Tegenlezing R10.0, T1.)
27. **Andere uitkomst, andere modelversie.** Verandert een herstel wat dezelfde invoer oplevert, dan krijgt het model
    een nieuwe versie, ook binnen een subdoel; anders speelt een eerdere export anders na zonder melding.
    (Tegenlezing R10.0, T2.)
28. **Een getal in een melding komt uit dezelfde boekhouding als het paneel.** Reken een kracht voor een tekst niet
    opnieuw uit met een andere maat; neem de waarde die is getoond en bijgeschreven. (Tegenlezing R10.0, T3.)
29. **Elke toestand heeft een uitgang, en klopt met de meetkunde.** Zoek met een raster van bewegingen (ook sprongen en
    scheve bewegingen) naar standen waarin de toestand niet meer klopt met wat er ligt ("in het weefsel" met de hele
    naald erboven), en naar toestanden waar geen invoer meer uit leidt. (Tweede tegenlezing R10.0, T1.)
30. **Geen drempel op wat de machine bepaalt.** Het aantal beelden van een poging is de beeldsnelheid van de machine
    maal de duur. Een end-to-endcontrole toetst de tijd die de beelden beslaan, of wat erin staat, niet hoeveel het
    er zijn; dezelfde familie als les 19. (CI van PR #8: drempel 300, op de runners 275 tot 390 beelden bij 4 tot 8
    beelden per seconde.)
31. **Toets een terugkoppeling ook na een omschakeling en lang genoeg.** Een lus die stabiel is als de patiënt er al in
    start, kan na omschakelen een ander werkpunt vinden; meet daarom ook het venster aan het eind van een uur, en
    toets combinaties van registergrenzen als twee waarden samen een voorwaarde bepalen (vloer tegen teugvolume in
    rust). Een tekst die als achtergrond dient, zeg dan voor welk pad hij geldt en toets de gegenereerde debrief per pad.
    (Review R6b-A.3, B1–B3.)
32. **Wat samen in één stap gebeurt, hoort niet vanzelf bij elke handeling in die stap.** Ken een melding of uitkomst
    toe aan de handeling die haar gaf, of toon haar één keer bij het tijdstip; toets met twee handelingen in één stap,
    in beide volgordes. Zoek ook het laatste moment: een toestand ná de laatste stap telt mee. (Review R8c, B3 en B4.)
33. **Een kenmerk is geen identiteit, een herberekening geen bewijs.** Twee pogingen kunnen dezelfde hash hebben: sla
    op per poging. Een ingelezen bestand houdt zijn eigen versie, hash en controle; reken ze niet stil opnieuw uit en
    laat volgende stappen (terugzetten, vergelijken) van het bestand zelf uitgaan. (Review R8c, B1 en B2.)
36. **Twee voorwaarden op dezelfde plek.** Krijgt elk contact een rij in een stelsel, toets dan contacten die exact
    en bijna samenvallen (gelijke en verschillende diepte, tegengesteld) en een contact dat een menging van twee andere
    is; eis een eindige uitkomst en het minimumvolume, niet alleen de gewone gevallen. Een deling door een pivot hoort
    een bewaking te hebben. (Review R11.1, B1.)
37. **Een vaste stap in de kern verplicht elke laag eromheen.** Speelt de fysica meerdere stappen binnen een beeld, dan
    oordeelt elke laag die eerst per beeld keek (risico's, treffers, paneel, tijdstempels) per stap, op de plek en het
    tijdstip van het moment zelf. Toets één lang beeld tegen veel korte, met begin en einde van de passage en met een
    snelheidswissel binnen een stap; wat naast een tekening staat, hoort bij dezelfde stap als de tekening.
    (Review R11.1, B2–B5.)
38. **Biedt de test aan wat hij noemt, meet de meting wat ze zegt?** Lees de aangeboden snelheid terug uit de
    vastgelegde invoer (afronden van het aantal beelden gaf elke "snelheid" dezelfde). Een tijdmeting sluit uitgesteld
    rekenwerk in (de eerste uitlezing), meldt de opwarming apart en controleert dat de bedoelde toestand bereikt is.
    Een lijst van bestanden vergelijkt ook de namen: een bestand dat verdwijnt, neemt zijn verwachtingen mee.
    (Review R11.1, B5–B7.)
39. **Een herstel is zelf een wijziging.** Een bewaking die bij een drempel van tak wisselt, maakt daar een sprong:
    toets vlak onder en vlak boven de drempel, en laat de overgang geleidelijk lopen. Een herstel dat de uitkomst van
    dezelfde invoer verandert, krijgt een nieuwe modelnaam. Een beoordeling per stap veegt de weg binnen de stap.
    Een lijst van regels die mogen afwijken legt die regels zelf vast, niet alleen de rest van het bestand.
    (Tegenlezing van het herstel van review R11.1, T1–T8.)
34. **Elke kant van een vergelijking eindigt op haar eigen eindmoment, en een lijn verschilt niet vóór haar oorzaak.**
    Toets het laatste punt van beide kanten (ook een kant die van buitenaf stopt), korte toestanden tussen twee
    trendpunten, een cursor vóór de wijziging en na het einde, en lees in de browsertest wat er werkelijk getekend is.
    (Review R8c.3, B1–B4 en B6.)
35. **Een herstel binnen dezelfde versie mag oude runlogs niet raken.** Speel vóór elk herstel van gedrag een export
    van `main` na die precies die invoer gebruikt (intrekken, opnieuw voorschrijven, dezelfde stap), niet alleen de
    vaste referentieruns. Pompen die buiten de opdrachten om starten (reïntubatie) horen in dezelfde boekhouding als de
    rest. (Review R17.1, B1 en B3.)
36. **Een knop opent wat hij noemt, niet "het laatste".** Een knop die een bepaalde run, poging of uitslag opent, geeft
    dat object expliciet mee en leest geen gedeelde toestand als `lastRun()`. Test met een andere run ertussen.
    (Review R15.1, B1.)
37. **Echte tijd tellen gebeurt per toestand.** Telt een klok echte tijd tussen tikken, verdeel die dan op elk moment
    dat de stilstand wisselt; anders telt een pauze vlak voor een tik mee. Test met nepklokken tussen twee tikken.
    (Review R15.1, B2.)
38. **Wat live gerekend is, staat in de log.** Rekent een taak tussen twee stappen al verder, dan moet de log dat
    moment bewaren, ook bij het einde; anders eindigt een naspeling ergens anders. (Review R15.1, B4.)
39. **Eindvoorwaarden gaan over alle taken, en de volgorde komt uit de log.** Geen eindvoorwaarde die een vaste lijst
    taken noemt, en geen overzicht dat soorten regels na elkaar verzamelt als de log ze door elkaar heeft. (Review
    R15.1, B5 en B8.)
40. **Een grens aan beide kanten, gemeten in de grootheid zelf.** Bewaak je dat iets niet te klein wordt, kijk dan ook
    of het niet te groot kan worden (een cel die samengedrukt wordt, kan ook oprekken). Meet een grens in wat ze
    belooft (wanden in elkaar, op hun werkelijke plek), niet in een hulpmaat die alleen in rust klopt. En laat de
    end-to-end de getallen van het paneel tegen de simulatie leggen, niet alleen hun vorm. (Tegenlezingen van 11.2a.)
35. **Een weigering aan één kant is geen uitkomst voor de hele rij; een geldigheidsregel hoort bij elke trekking.**
    Bewaar per grens of per trekking waarom er geen uitkomst is, reken met de vergelijkingen die er wel zijn, en tel
    verworpen combinaties apart. Toets waarden die samen een voorwaarde bepalen (kritisch onder adequaat) ook in de
    gezamenlijke trekkingen. Beoordeel een vraag op elk antwoord dat de vergelijking gebruikt (ook begint na en
    maximaal na), en schrijf bij een label voor welke maten en welke keuze het geldt. (Review R6b-A.4, B1–B5.)
36. **Een veld dat een waarde overneemt bij een toestandsovergang, overschrijft wat de gebruiker intussen typte.**
    Neem de waarde over bij de handeling van de gebruiker (de klik), niet pas als het model de toestand bereikt, en laat
    een getypte waarde daarna staan. Test ook de volgorde "handeling, typen, toestand gaat in", niet alleen "toestand
    gaat in, typen". (Review R17.1 B2, vervolg.)
41. **Een maat die het model zelf definieert, bewijst het model niet.** Meet een criterium op wat getekend wordt (de
    vlakken, niet de knopen die het model paart) en met een onafhankelijke proef; geldt hetzelfde voor de referentie,
    controleer die dan ook. (Review R11.2, B1.)
42. **Registreer wat werkelijk gebeurde, niet wat gevraagd werd.** Na een aanslag, een grens of een korte puls binnen
    een stap: pad, snelheid, vorm en gebeurtenissen volgen de uitgevoerde stand, en een beweging tussen twee stappen telt
    mee. Test met de hand tegen de aanslag en met een puls korter dan een stap. (Review R11.2, B3, B6, B9.)
43. **Een uitkomst die het model niet kan beoordelen, is geen goedkeuring.** Label haar als niet beoordeeld en geef
    alleen bedieningsadvies dat in die toestand werkt. Verandert een uitkomst, verhoog dan de modelversie. (Review
    R11.2, B8, B11.)
44. **Contact tussen twee vlakken van driehoeken: knopen én kruisende ribben.** Twee stuksgewijs vlakke oppervlakken
    gaan het diepst door elkaar op een knoop boven een vlak van de ander of op een kruising van twee ribben; met alleen
    knopen (of middens) kunnen ze ertussen door elkaar. Toets met een gedraaide stand en een stap in één keer, en draai
    een mutatie per soort contactpunt. (Review R11.2, B1; tegenlezing T1 en T2.)
45. **Een oorzaak in de debrief volgt een tegenproef.** Noem een oorzaak alleen als de uitkomst zonder haar anders was
    (een gat dat ook zonder oprekking lekt, lekt van de naald), en zeg bij iets dat ontbreekt waarom het ontbreekt
    (teruggetrokken, verloren, niet af). Toets met een geval op de grens tussen twee oorzaken. (Tegenlezing 11.3, T1
    en T2.)
46. **Een laag die waarden overschrijft, wist wat een eerdere laag schaalde.** Zet een nieuw profiel (weefsel, patiënt)
    zijn waarden over een afgeleide grootheid heen, dan verdwijnt de schaling van de laag die erna of ervoor kwam (de
    naald op prik-, scheur- en doorsnijkracht). Toets elke combinatie van de lagen, niet alleen de standaardnaald, en
    controleer bij het naspelen dat de parameters die combinatie zijn. (Tegenlezing 11.4, T1.)
47. **Een proefwaarde op de grens van een andere grens.** Een dikte of maat waarbij de leerboekhandeling precies op een
    drempel ("te diep") valt, slaagt alleen door gelijkheid. Toets de marge van de goede handeling in elke variant.
    (Tegenlezing 11.4, T4.)
45. **Eén getal, één bron, ook voor wat je tekent.** Twee weergaven van hetzelfde (monitor en afgedrukt ECG) mogen niet
    elk een eigen omzetting op een opgeslagen modelwaarde toepassen; toets de getekende waarde tegen de opgeslagen waarde
    zelf, niet tegen de andere tekening. (Review R17.3a, B1.)
46. **Een tekening is het monster, punt voor punt.** Geen afkappen op een rij, geen overslaan van monsters
    (spikes van 3 ms verdwijnen bij elke tweede). Toets elk getekend punt tegen zijn monster, met de extreme waarden en
    de ondergrens van het register. (Review R17.3a, B2 en B3.)
47. **Een toestand die tijdens iets lopends verandert, hoort bij het lopende ding vastgelegd.** Teken, polariteit en
    ST bij het begin van een slag bewaren; toets de wissel midden in een slag en de omgekeerde wissel. (Review R17.3a, B5.)
48. **Beide randen van een toegestaan bereik, samen.** Waarden die elk binnen hun bereik liggen, kunnen samen een
    onmogelijke toestand geven: toets de hoeken van het bereik en laat de app een melding geven in plaats van een
    uitzondering. (Review R17.3a, B4.)
49. **Zegt een meetproef wanneer ze niet meet?** Een meetfunctie met een venster (spikes, QRS-randen, ST) heeft een
    snelheid waarboven het venster overlapt; markeer dat expliciet, toets de meting buiten dat gebied tegen het model, en
    toets dat het uitzonderingsgebied geen mutatie verbergt. Controleer ook afleidingen van afleidingen op elk monster, niet
    alleen hun som. (Review R17.3a, B6 en B7.)
50. **Een grootste fractie is niet de grootste grootheid.** Bewaar je per gat het grootste deel van een grens en hebben
    twee bronnen een andere grens, dan kan meer belasting een kleinere uitkomst geven. Bewaar de grootheid per bron (of
    de uitkomst zelf) en toets na elke stap dat een afgeleide die niet mag dalen niet daalt, ook bij de wissel tussen
    bronnen met ongelijke grenzen. (Review R11.3, B1.)
51. **Een vlag per object is geen vlag per gebeurtenis.** "Niet beoordeeld" hoort bij een hap, niet voor altijd bij het
    gat: een latere geldige steek door hetzelfde gat telt, in beide volgordes, en de melding over de eerdere hap blijft.
    Toets het vervolg na het weghalen, niet alleen de eerste hap. (Review R11.3, B2.)
52. **Eén vergelijking voor klasse, opening en stroom, in de eenheid van de getoonde grens; en een deelstappenteller
    rondt een som niet naar boven.** Een grens die op twee rekenwegen wordt bepaald, springt op de grens door afronding;
    toets de grens zelf en beide buren. `ceil` van een aantal dat in exacte rekenkunde geheel is, geeft bij een som van
    beeldtijden soms één stap extra: neem er een kleine, benoemde tolerantie af en toets elke beeldsnelheid bij de
    snelheid van de reviewer én bij een tweede. (Review R11.3, B3 en B5.)
53. **Toon beide maten, en nooit een positieve waarde als nul.** Toont een regel per klasse maar één van twee maten
    (druk of stroom), dan verdwijnt informatie precies waar ze klein is. Toets voor elke klasse beide eenheden en een
    waarde onder de weergavegrens. (Review R11.3, B4.)
54. **Een afrondingsmarge geldt voor elke term van dezelfde formule.** Is een telling het maximum van twee gedeelde
    waarden, geef dan beide dezelfde marge tegen ruis in de som van beeldtijden; test op een afstand van precies een veelvoud
    en net onder en boven. (Review R11.4, B1.)
55. **Wat een replay bepaalt, staat in de export, ook wat de uitslag bepaalt.** Bewaar de instellingen van wat je
    naspeelt (drukproef, schaling van de naald), niet alleen de invoer, en neem de uitslag mee in de vergelijking; zeg bij
    een oud bestand welk deel niet kon worden vergeleken. Test met een verandering van het register ná het exporteren.
    (Review R11.4, B2, B3.)
56. **Toon één getal per grens: dat van de poging.** Een tekst die het basisprofiel noemt terwijl de naald het schaalt, zegt
    iets anders dan de melding. Test paneel, uitleg en resultaat tegen `sim.p` voor elke naald. (Review R11.4, B4.)
57. **Een vlag die uit het materiaal volgt, is geen vrij veld.** Weiger een export die het materiaal tegenspreekt, en zet in
    een test geen getal van het register vast waar het besluit een eigenschap is. (Review R11.4, B5, B6.)
58. **Een ingekorte lijst verbergt geen knop die nergens anders staat.** Toont een lijst alleen de nieuwste regels, dan houdt
    elke regel met de enige bediening van iets wat nog loopt zijn plaats. Toets op elke stap van een volle dienst dat
    alles wat loopt een knop in beeld heeft, en klik in de schermtest op de oudste. (Review R15.2a, B1.)
59. **Een controle op precies de deadline mist wat pas daarna misgaat.** Hangt een gevolg af van een toestand die na de grens
    nog kan veranderen, toets dan ophangen, weggaan en stoppen net vóór, op en net na de grens, met de goede afloop
    (hier: naar bed) als tegenproef in dezelfde stap. De tekst volgt uit wat is vastgelegd, niet uit welke tak liep.
    (Review R15.2a, B2.)
60. **Toets begintijd nul via het startpunt van de app.** Zet de weblaag de klok pas na de constructor stil, dan is er al iets
    gebeurd. Geef de stilstand mee bij het maken, en toets dat vrijgeven precies één keer aanbiedt. (Review R15.2a, B4.)
61. **Knip een stap op het eerste grensmoment, begrens niet achteraf.** Kan een grens halverwege een stap veranderen wie
    iets vasthoudt, zoek dat moment dan vóór de stap wordt uitgevoerd en speel de rest met de nieuwe toestand. Toets één grote stap
    tegen honderden kleine, voor elke hand die kan bewegen en voor beide tegelijk. (Review R10.2, B1, B2, B7.)
62. **Een nulstand of overgang hoort bij het moment van de handeling, niet bij de eerstvolgende stap.** Beweeg direct na
    elke G, C of toets, zonder stilstaand beeld ertussen, en open of laat los onder spanning. (Review R10.2, B3, B6.)
63. **Beelden die sneller gaan dan de vaste stap, mogen geen invoer kwijtraken.** Toets boven 120 beelden per seconde en met een
    aanloop van 1 ms, en meet de uitkomst na een vaste hoeveelheid invoer; doorgaan tot het lukt verbergt verlies.
    (Review R10.2, B4, B5.)
64. **Een geheim heeft één ontvanger; toets elke combinatie van instellingen en elke volgorde.** Kan een instelling het
    adres van een verzoek veranderen, vang dan het verzoek op en kijk welke kop meegaat: met sleutel, met proxy, met beide,
    in beide instelvolgordes, en na een mislukte opslag. Het scherm noemt de werkelijke bestemming. (Review R18, B2, B6.)
65. **Een laat antwoord hoort bij zijn aanvraag, niet bij de sleutel van het scherm.** Geef elke aanvraag een eigen nummer,
    vergelijk de hele aanvraag en niet alleen de tekst, en toets beide antwoordvolgordes en een antwoord na opnieuw
    beginnen. (Review R18, B3.)
66. **Opvulling: getallen, spaties en lege teksten.** Toets elk minimum (woorden, verplichte velden) met invoer die het
    alleen met cijfers of witruimte haalt, bij de cursist en bij het antwoord van een model. Zet twee meldingen die elkaar
    kunnen tegenspreken samen op het scherm in een toets vóór en na de overgang. (Review R18, B1, B4, B5.)

67. **Sluit je een laag op een drempel af, toets dan de volgende laag.** Een oplosser die stopt als "de knopen goed liggen", mist wat pas
    daarna misgaat (ribben die elkaar kruisen). Toets met gedraaide en schuine standen, niet alleen haaks op de wond, en lees een sprong in
    alle drie de richtingen. (Tegenlezing 10.3a, T1 en T2.)
