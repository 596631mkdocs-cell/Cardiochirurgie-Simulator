# Procedurekaart: canulatie met tabaksbuidelhechting (T7)

Concept, 25 november 2026 · `validation_status: placeholder` · een chirurg moet deze kaart controleren.

**Bronnen.**
- **K** · MMCTS-tutorial "Central cannulation in pediatric cardiac surgery" (Metton, Raisky, Vouhé, 2009;
  doi:10.1510/mmcts.2008.003772; https://mmcts.org/tutorial/715), niveau fundamenteel, 8,7 minuten, zonder gesproken
  uitleg. Aorta en beide holle aders bij een kind, plus bijzondere situaties. Hoofdbron voor deze kaart.
- **C** · MMCTS-tutorial "Surgical setup for cardiopulmonary bypass through central cannulation" (Çelik, Durko, Mahtab,
  Max, 2021; doi:10.1510/mmcts.2021.041; https://mmcts.org/tutorial/1663), niveau fundamenteel, 14,3 minuten.
  Centrale canulatie bij een volwassene, met valkuilen en oplossingen.
- **O** · MMCTS-tutorial "Cardiac surgery simulation – Part 2: Cannulation" (Kelly e.a., 2021;
  doi:10.1510/mmcts.2021.027; https://mmcts.org/tutorial/1649), niveau fundamenteel, 9,7 minuten. Zelfgebouwd
  oefenmodel voor canulatie.
- **S** · De tabaksbuidel in "How to suture like a heart surgeon" (tutorial 1852, 14:39–16:40); zie
  `basissteek.md`.

Geïnterpreteerd volgens §18 van de specificatie. Gelezen: de tutorialtekst van K, C en O. Bekeken: het beeld van K op
17 tijdstippen over de hele video en van C op 9 tijdstippen tot 9:00 (aorta). Daarna reageerde de computer niet meer:
het beeld van de veneuze canulatie en de vents in C en het hele beeld van O zijn nog niet bekeken. K heeft geen
gesproken uitleg; C en O hebben geen leesbare ondertitels in de speler.

**Legenda.** De letter is de bron (K, C, O, S), daarna T = tutorialtekst, B = eigen waarneming in het beeld, G =
gesproken uitleg, met het tijdstip. [A] = aanname of algemene kennis, te bevestigen. Alles is in eigen woorden; er is
niets uit de video's overgenomen.

## 1. Doel voor de simulator

T7 uit §10.2: canulatie met een tabaksbuidelhechting, met als nieuwe elementen de volgorde van handelingen en
bloedingscontrole, en als maten dichtheid, tijd en bloedverlies. De kaart bouwt op de basissteek (gedeeltelijke
diepte, de boog volgen) en koppelt de OK aan de fysiologie: canuleren mag pas bij voldoende antistolling en een lage
genoeg bloeddruk, en fouten hebben gevolgen die later in de IC terugkomen. De oefening kan beginnen met één
aortacanulatie op een oefenkussen (zoals O) en daarna de canulatie van aorta en beide holle aders bij een kind (K) [A].

## 2. Speelveld

- **Kind (K).** Een klein veld na sternotomie. De aorta wordt naar beneden getrokken en de omslagplooi van het pericard
  over het distale deel van de aorta ascendens wordt losgemaakt [K-T 0:00; K-B 0:20]. De assistent houdt de aorta stil
  met twee pincetten [K-T 1:04]. Kinderen worden meestal geopereerd met volledige flow bij normale temperatuur;
  daarvoor zijn aorta en beide holle aders nodig. Canuleer voorzichtig en start zo vroeg mogelijk partiële bypass,
  zodat het kind stabiel blijft [K-T, samenvatting].
- **Volwassene (C).** Sternotomie met spreider, het pericard J-vormig geopend en met hechtingen opgehangen voor zicht op
  aorta en rechter atrium [C-T 0:17; C-B 4:20–5:00]. Bij het canuleren staat de monitor in beeld [C-B 7:40].
- **Lagen en risicostructuren** (risicozones in het model):
  - de aortawand: de beten van de tabaksbuidel gaan niet door de hele wand in het lumen [K-T 0:00; C-T 3:30]. C en S
    plaatsen ze in de adventitia, waar de stevigheid zit [C-T 3:30; S-G 14:39–16:40]; O spreekt van beten van
    gedeeltelijke dikte tot in de media [O-T 4:17] (zie §6);
  - centrale lijnen die niet in een tabaksbuidel mogen worden meegenomen [C-T 3:30];
  - de rechter n. phrenicus bij het vrijmaken van de onderste en de bovenste holle ader [K-T 2:48, 6:20];
  - de openingen van de rechter bovenste longader en de bovenste holle ader naast de tabaksbuidel voor de vent [K-T 5:04];
  - een septumdefect: de tip van een tweetrapscanule kan via een secundum-ASD in het linker atrium komen [C-T 9:11];
  - atheroom of verkalking van de aorta (vooral bij volwassenen) [C-T 7:24].
- **Instrumenten en materiaal:** naaldvoerder, pincet, tabaksbuideldraden met tourniquets (rode buisjes in K) [K-B 1:35,
  5:18; C-T 3:30], een mesje nr. 11 [C-T 7:24], een fijne schaar (McIndoe) [C-T 7:24, 9:11], de aortacanule, bij een
  kind aparte canules voor de bovenste en onderste holle ader [K-T 1:44, 2:48; K-B 5:18], bij een volwassene een
  tweetrapscanule [C-T 9:11], tapes om de holle aders [K-T 4:06] en een vent [K-T 5:04; C-T 10:08].
- **Fysiek oefenmodel (O).** In de doos met een sternotomie-opening: een zakje rijst in vilt als aorta (het vilt om
  beten van gedeeltelijke dikte te oefenen), een met rijst gevulde chirurgische handschoen als rechter atrium (de muis
  en de duim; het dunne materiaal scheurt bij onvoorzichtige beten, zoals het atrium), de wijsvinger als bovenste holle
  ader, de onderkant als onderste holle ader en de middelvinger tussen drie spijkers als rechter bovenste longader
  [O-T 2:26–8:23].

## 3. Stappen (toestandsmachine, kind met twee veneuze canules)

| # | Stap | Wat goed is | Bron |
| --- | --- | --- | --- |
| 1 | Aorta vrijmaken | Omslagplooi van het pericard over de distale aorta ascendens losmaken; de aorta naar beneden houden | K-T 0:00; K-B 0:20 |
| 2 | Tabaksbuidel op de aorta | Beten van gedeeltelijke dikte, niet in het lumen. Volwassene: in ruitvorm, vaak dubbel voor hemostase en een stevige canule; de ruit moet ruim genoeg zijn. Niet opnieuw insteken waar je net uitkwam en de draad aan de buitenkant zichtbaar laten. Draden door de tourniquets | K-T 0:00; K-B 0:48; C-T 3:30; C-B 5:40; S-G 14:39–16:40 |
| 3 | Tabaksbuidel op het rechter hartoor | Op de laterale wand van het rechter hartoor, voor de canule van de bovenste holle ader. Volwassene: ongeveer 2 bij 2 cm | K-T 1:44; K-B 1:58–2:20; C-T 3:30, 9:11; C-B 6:20 |
| 4 | Antistolling en bloeddruk | Heparine (volwassene 300 IE/kg); aortacanulatie pas bij een ACT boven 400 s en een systolische druk rond 100 mmHg | C-T 3:30, 7:24 |
| 5 | Aorta canuleren | Kind: de adventitia binnen de tabaksbuidel insnijden, met het mesje een kleine dwarse incisie, de canule tegen het mesje houden en bij het terugtrekken van het mesje in één beweging inschuiven. Volwassene: incisie met een mesje nr. 11 en met de vinger dichtdrukken tot de canule klaar is. De canule gaat recht in de aorta. Tourniquets en canule aan elkaar vastknopen; de assistent houdt de canule stil tot hij vastzit. Dan ontluchten en aansluiten op de arteriële lijn | K-T 1:04; K-B 1:26–1:41; C-T 7:24; C-B 7:40–9:00 |
| 6 | Bovenste holle ader canuleren | Een steekincisie midden in de tabaksbuidel, de opening oprekken, de canule in het rechter atrium brengen en doorschuiven naar de bovenste holle ader; de assistent helpt met twee pincetten | K-T 1:44; K-B 2:40 |
| 7 | Onderste holle ader canuleren | Het rechter atrium voorzichtig naar boven en links houden; de omslagplooi achter de onderste holle ader insnijden om die vrij te maken en de n. phrenicus weg te houden; tabaksbuidel, dan canuleren | K-T 2:48; K-B 3:15–3:45 |
| 8 | Tapes en tourniquets | Een tape om de onderste holle ader en, via een incisie in de omslagplooi aan de mediale kant, om de bovenste; aantrekken en vastzetten, zodat de canules goed liggen en goed draineren | K-T 4:06; K-B 4:45–5:18 |
| 9 | Vent | Tabaksbuidel op de overgang van de rechter bovenste longader naar het linker atrium, niet te groot (anders vernauwt hij bij het aanknopen de longader- of de holle-aderopening); ventkatheter in het linker atrium. Volwassene: eerst het linkerhart laten vollopen (minder veneuze drainage) voordat de longader open gaat, tegen luchtembolie | K-T 5:04; C-T 10:08 |

**Bij kinderen bijzonder** [K-T 6:20–8:12; K-B 6:40, 7:35]:
- directe canulatie van de bovenste holle ader (bijvoorbeeld bij een Senning-operatie): de ader vrijmaken met behoud
  van de n. phrenicus en een ovale tabaksbuidel op de voorwand;
- bij het hypoplastisch linkerhartsyndroom: een vaatprothese van 3,5 of 4 mm schuin afgesneden op de a. anonyma, met de
  arteriële canule daarin voor perfusie, cardioplegie en selectieve hersenperfusie.

**Volwassene: verschil bij de veneuze canulatie** [C-T 9:11]: één tweetrapscanule via het rechter hartoor; de smalle tip
in de onderste holle ader, het brede deel in het atrium, tot de tweede markering bij de incisie.

## 4. De beweging

- **Beten van de tabaksbuidel:** gedeeltelijke dikte, de boog van de naald volgen [O-T 4:17; S-G 14:39–16:40]. In het
  oefenmodel is daarom een laag vilt gekozen [O-T 4:17].
- **Mes en canule in één beweging (kind):** de canule ligt tegen het mesje; terwijl het mesje eruit gaat, schuift de
  canule erin [K-T 1:04]. Dat vraagt coördinatie tussen de twee handen; tussen incisie en canule zit zo geen moment
  waarop het gat open ligt [A].
- **Vinger op de incisie (volwassene):** tot de canule klaar is [C-T 7:24].
- **Richting:** de aortacanule gaat recht in de aorta [C-B 7:58, 8:42]; in het oefenmodel wordt de canule zo gedraaid
  dat de zwarte lijn naar de aorta ascendens wijst, terwijl het pincet het adventitiaflapje over de incisie sluit
  [O-T 4:17].
- **Veneus:** steekincisie, oprekken, inbrengen, doorschuiven. Gaat een tweetrapscanule niet verder, dan helpt
  voorzichtig van buiten voelen en sturen [C-T 9:11].
- **Assistent:** houdt de aorta stil (kind, met twee pincetten), houdt de canule stil tot hij vastzit, en houdt het
  atrium opzij voor de onderste holle ader [K-T 1:04, 2:48; C-T 7:24].

## 5. Fouten en gevolgen

| Fout | Gevolg | Bron |
| --- | --- | --- |
| Beet door de hele aortawand | Het lumen is geraakt. Herstel: de adventitia met een schaar van de media losmaken | C-T 3:30 |
| Ruit van de tabaksbuidel te klein | De draad wordt bij de incisie of het inbrengen doorgesneden. Herstel: de canule vasthouden en een tweede, wijdere tabaksbuidel leggen | C-T 7:24 |
| Incisie te klein of te groot | De adventitia blokkeert de canule. Herstel: na hemostase de incisie verwijden met de schaar | C-T 7:24 |
| Canule in de wand in plaats van het lumen | Dissectie van de aortawand; onvoldoende flow | C-T 7:24 |
| Lucht in de arteriële lijn | Luchtembolie | C-T 7:24 |
| Canuleren vóór voldoende antistolling of bij een te hoge druk | Voorwaarde in C; het gevolg (stolsel in het circuit, meer bloeding of dissectie) is een aanname | C-T 7:24; gevolg A |
| Een centrale lijn in de tabaksbuidel meegenomen | De lijn zit vast | C-T 3:30 |
| Tweetrapscanule verkeerd geplaatst | Letsel aan holle ader, levervene of v. azygos; bij een ASD in het linker atrium | C-T 9:11 |
| Te weinig veneuze terugvloed | Oorzaken: lage vulling of vaatverwijders, een knik of lucht in de lijn, een verschoven canule. Bij lucht: arteriële pomp stoppen, veneuze lijn afklemmen en met vloeistof vullen | C-T 9:11 |
| Manipulatie van het atrium | Atriale ritmestoornis (koppeling met de ritmemodellen van de IC) | C-T 9:11; koppeling A |
| Tabaksbuidel voor de vent te groot | Vernauwing van de longader- of de holle-aderopening bij het aanknopen | K-T 5:04 |
| N. phrenicus geraakt bij het vrijmaken | Diafragmaparese | Risico K-T 2:48, 6:20; gevolg A |
| Longader geopend met een leeg linkerhart | Luchtembolie | C-T 10:08 |
| Tabaksbuidel om de onderste holle ader te strak geknoopt na decanulatie | Gedeeltelijk afgesloten holle ader | C-T 9:11 |

## 6. Open vragen

Voor de chirurg:
- Hoe diep gaan de beten van de tabaksbuidel op de aorta: alleen de adventitia (C, S) of tot in de media (O)?
- Canulematen per gewicht of leeftijd bij kinderen; geen van de video's noemt ze.
- Grootte en vorm van de tabaksbuidels bij kinderen (C noemt 2 bij 2 cm voor het atrium van een volwassene), enkel of
  dubbel op de aorta, draadmateriaal, wel of geen pledgets.
- De bloeddruk die je bij een kind wilt tijdens de aortacanulatie (C noemt systolisch rond 100 mmHg bij een
  volwassene).
- Wat "zo vroeg mogelijk partiële bypass" in de volgorde betekent: na de aorta en de bovenste holle ader starten, dan
  de onderste?
- Decanulatie en het knopen van de tabaksbuidels (bloedingscontrole) staan niet in deze video's; tutorial 1671 kan
  daarvoor de bron zijn.

Nog te bekijken in beeld: de veneuze canulatie en de vents in C, en het oefenmodel O.

## 7. Voorstel voor acceptatiecriteria (T7, eerst als test)

- **T7-1** Beten van de tabaksbuidel worden gemeten op diepte: gedeeltelijke dikte is goed (de precieze laag volgt uit
  §6); door de hele wand geeft een bloedend steekgat. De ruit wordt gemeten en moet een placeholdermarge groter zijn
  dan de canule.
- **T7-2** Aortacanulatie kan alleen na heparine; bij een ACT onder de drempel of een te hoge systolische druk (uit de
  fysiologie) telt het als fout, met een gevolg dat de experts vastleggen.
- **T7-3** De lengte van de incisie ten opzichte van de canule bepaalt de uitkomst: te klein, dan gaat de canule er niet
  in; te groot, dan bloedt het of snijdt de tabaksbuidel door. Mes en canule in één beweging geeft het minste
  bloedverlies.
- **T7-4** Zonder aangetrokken en aan de canule vastgeknoopte tourniquets kan de canule verschuiven als de assistent of
  de lijn beweegt.
- **T7-5** De volgorde telt (§10.5 J): tabaksbuidels, heparine, aorta, dan de holle aders, tapes en de vent; afwijken
  wordt geregistreerd.
- **T7-6** Een niet-ontluchte arteriële lijn of een longader die opengaat bij een leeg linkerhart geeft een
  luchtembolie.
- **T7-7** De positie van de veneuze canules bepaalt de drainage; een verkeerde positie geeft te weinig terugvloed.
- **T7-8** De maten van §10.2: dichtheid (lek langs de canule), tijd en bloedverlies.
