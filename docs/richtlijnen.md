# Richtlijnbasis (run 2)

Welke Europese richtlijnen de bouwer in run 2 heeft gebruikt, en voor welke parameters en behandelregels. Alleen
publicaties die de bouwer zelf heeft opgezocht en gecontroleerd (titel, jaar, tijdschrift, DOI) staan hier. De
waarden in het register blijven `validation_status = placeholder` tot een klinisch expert ze heeft beoordeeld; de
bron staat per registerregel in het veld `source`. Er is geen tekst uit de richtlijnen overgenomen, alleen
getallen en regels in eigen woorden.

| Afkorting | Publicatie | Gebruikt voor |
| --- | --- | --- |
| ERC-ALS 2025 | Soar J, et al. European Resuscitation Council Guidelines 2025 Adult Advanced Life Support. *Resuscitation* 2025;215 Suppl 1:110769. doi:10.1016/j.resuscitation.2025.110769 | Reanimatie volwassenen: adrenaline zo snel mogelijk bij een niet-schokbaar ritme en na drie schokken bij een schokbaar ritme, cycli van 2 minuten, reversibele oorzaken (4H/4T) |
| ERC-SC 2025 | European Resuscitation Council Guidelines 2025 Special Circumstances in Resuscitation. *Resuscitation* 2025;215 Suppl 1:110753. doi:10.1016/j.resuscitation.2025.110753 | Arrest na hartchirurgie: tot drie opeenvolgende schokken bij VF/pVT, verlaagde dosis adrenaline (0,05–0,1 mg iv), resternotomie binnen 5 minuten (tot 10 dagen postoperatief), pacing op maximale output bij asystolie of extreme bradycardie, ECPR overwegen |
| ERC-PLS 2025 | Djakow J, et al. European Resuscitation Council Guidelines 2025 Paediatric Life Support. *Resuscitation* 2025;215 Suppl 1:110767. doi:10.1016/j.resuscitation.2025.110767 | Kinderreanimatie: adrenaline 10 µg/kg (max 1 mg), schok 4 J/kg, na drie schokken adrenaline en amiodaron 5 mg/kg, tot drie gestapelde schokken bij gemonitorde VF; noradrenaline als eerste vasopressor, adrenaline als eerste inotroop, milrinon als eerste inodilatator; vochtbolus 10 mL/kg |
| STS 2017 / EACTS 2009 | The Society of Thoracic Surgeons Expert Consensus for the Resuscitation of Patients Who Arrest After Cardiac Surgery. *Ann Thorac Surg* 2017;103:1005–20 · Dunning J, et al. Guideline for resuscitation in cardiac arrest after cardiac surgery. *Eur J Cardiothorac Surg* 2009;36:3–28 | Achtergrond van het protocol voor arrest na hartchirurgie (vroege heropening en interne massage) |
| EACTS-PBM 2024 | Casselman FPA, et al. 2024 EACTS/EACTAIC Guidelines on patient blood management in adult cardiac surgery in collaboration with EBCP. *Eur J Cardiothorac Surg* 2025;67(5):ezae352. doi:10.1093/ejcts/ezae352 | Bloeding: restrictieve transfusie (studiedrempels Hb 7,5 g/dL, individueel beoordelen), fibrinogeen bij < 1,5 g/L met microvasculaire bloeding, trombocyten bij < 50 × 10⁹/L met bloeding, protamine:heparine < 1,0, PCC 25 E/kg bij ernstige bloeding, vroege re-exploratie bij tekenen van tamponade |
| EACTS-CPB 2024 | 2024 EACTS/EACTAIC/EBCP Guidelines on cardiopulmonary bypass in adult cardiac surgery | Achtergrond vasoactiva, mechanische ondersteuning en heraansluiten op de hart-longmachine |
| EACTS-MED 2024 | 2024 EACTS Guidelines on perioperative medication in adult cardiac surgery (EACTS, oktober 2024) | Achtergrond postoperatieve medicatie (onder meer boezemfibrilleren) |
| ESC-AF 2024 | Van Gelder IC, et al. 2024 ESC Guidelines for the management of atrial fibrillation developed in collaboration with EACTS. *Eur Heart J* 2024;45:3314–3414. doi:10.1093/eurheartj/ehae176 | Postoperatief boezemfibrilleren: elektrische cardioversie bij hemodynamische instabiliteit, frequentie- en ritmecontrole |
| ESICM-ARDS 2023 | Grasselli G, et al. ESICM guidelines on acute respiratory distress syndrome: definition, phenotyping and respiratory support strategies. *Intensive Care Med* 2023;49:727–759. doi:10.1007/s00134-023-07050-7 | Longbeschermende beademing: teugvolume 6 mL/kg voorspeld lichaamsgewicht als standaard (bereik 6–8) |
| ESC/EACTS-VHD 2025 | Praz F, Borger MA, et al. 2025 ESC/EACTS Guidelines for the management of valvular heart disease. *Eur Heart J* 2025. doi:10.1093/eurheartj/ehaf194 | MDO-casus M3 (aortaklepstenose): het besluit ligt bij het Heart Team, samen met de patiënt; geen leeftijdsgrenzen of andere getallen overgenomen |
| EACTS/ELSO-PC-ECLS 2020 | Lorusso R, Whitman G, et al. 2020 EACTS/ELSO/STS/AATS expert consensus on post-cardiotomy extracorporeal life support in adult patients. *Eur J Cardiothorac Surg* 2021;59:12–53. doi:10.1093/ejcts/ezaa283 | MDO-casus M4 (laag-outputsyndroom): tijdig mechanische ondersteuning overwegen, eerst herstelbare oorzaken uitsluiten |
| EPPVDN 2016 | European Paediatric Pulmonary Vascular Disease Network. Pulmonary hypertension in the intensive care unit. Expert consensus statement on the diagnosis and treatment of paediatric pulmonary hypertension. *Heart* 2016;102 Suppl 2:ii57–ii66 | PH-crisis na hartchirurgie bij kinderen: triggers vermijden, sedatie en analgesie, zuurstof, iNO, ondersteuning van de RV, ECMO als redding |

## OK-simulator: literatuur voor het naald-weefselmodel (ronde 7)

Geen richtlijnen, maar experimentele en modelstudies die de bouwer zelf heeft opgezocht en gecontroleerd. Gebruikt voor
de opbouw van het model en voor de orde van grootte; de getallen in `packages/parameters/data/or.json` blijven
placeholders (zie A128–A138).

| Afkorting | Publicatie | Gebruikt voor |
| --- | --- | --- |
| Okamura 2004 | Okamura AM, Simone C, O'Leary MD. Force modeling for needle insertion into soft tissue. *IEEE Trans Biomed Eng* 2004;51(10):1707–1716. doi:10.1109/TBME.2004.831542 | Opbouw van de kracht bij het insteken: een veer van de tweede orde vóór het prikken, daarna snijden aan de punt en wrijving langs de naald |
| Jackson 2012 | Jackson RC, Çavuşoğlu MC. Modeling of needle-tissue interaction forces during surgical suturing. *IEEE International Conference on Robotics and Automation (ICRA)* 2012:4675–4680. doi:10.1109/ICRA.2012.6224756 | Gebogen hechtnaald: wrijving, compressie door het oppervlak dat de naald buiten zijn boog wegveegt, en snijden; de naald loodrecht inbrengen en langs zijn eigen boog voeren |
| Frick 2001 | Frick TB, et al. Resistance forces acting on suture needles. *J Biomech* 2001;34(10):1335–1340. doi:10.1016/S0021-9290(01)00099-9 | Twee krachtpieken bij een gebogen naald: bij het insteken en bij het uitsteken |
| Potter 2025 | Potter CT, Maloney ME, Riopelle AM, Fudem GM, Schanbacher CF. Impact of Needle Design and Suture Gauge on Tissue Tearing During Skin Suturing: A Comparative Analysis. *Dermatol Surg* 2025;51(2):148. doi:10.1097/DSS.0000000000004389 | Orde van grootte van de doorscheurkracht in kunsthuid (gemiddeld 3,3–4,1 N per naaldtype); gebruikt voor de scheur- en doorsnijgrens |

## OK-simulator: mitralisannulus (ronde 8)

De techniek komt uit de procedurekaart mitralisannulus (`claude/procedurekaart-mitralisannulus.md`), een
interpretatie volgens §18 van een MMCTS-tutorial; uit de tutorial is niets overgenomen. De afstanden tot de
risicostructuren komen uit de kaart en uit anatomische studies bij volwassenen, door de bouwer zelf opgezocht en
gecontroleerd. De getallen in `packages/parameters/data/mv.json` blijven placeholders (A139–A152).

| Afkorting | Publicatie | Gebruikt voor |
| --- | --- | --- |
| Del Forno 2017 | Del Forno B, Castiglioni A, Sala A, Geretto A, Giacomini A, Denti P, De Bonis M, Alfieri O. Mitral valve annuloplasty. *Multimed Man Cardiothorac Surg* 2017. doi:10.1510/mmcts.2017.016 | Via de procedurekaart: landmarks, volgorde van de steken, de band (1 mm bij de trigona en anterieur, 2 mm posterieur), de richting naar de ventrikel, de risicostructuren en hun afstand |
| Takahashi 2024 | Takahashi Y, Morisaki A, Sakon Y, Nishiya K, Inno G, Kawase T, Nishimoto Y, Nagao M, Kishimoto N, Noda K, Shibata T. Three-dimensional computed tomography analysis of the mitral annulus for mitral annuloplasty in 100 cases of robotic mitral valve repair. *Front Cardiovasc Med* 2024. doi:10.3389/fcvm.2024.1369801 | Intercommissurale lengte (31 mm) en de kleinste afstand tot de circumflexa (gemiddeld 3,8 mm bij CT) |
| Fábián 2020 | Fábián B, Osadczuk A, Bárány L, Baksa G, Rácz G, Ruttkay T. Real 3D Visualization of the Circumflex Artery Surrounding the Mitral Annulus. *Thorac Cardiovasc Surg* 2020 (online). doi:10.1055/s-0040-1715181 | De circumflexa ligt het dichtst bij de annulus onder het linker hartoor en buigt daarna af; bereik van de kleinste afstand |
| Tops 2007 | Tops LF, Van de Veire NR, Schuijf JD, de Roos A, van der Wall EE, Schalij MJ, Bax JJ. Noninvasive evaluation of coronary sinus anatomy and its relation to the mitral valve annulus: implications for percutaneous mitral annuloplasty. *Circulation* 2007;115(11):1426–1432. PMID 17353434 | Afstand van de sinus coronarius tot de annulus; de sinus ligt meestal aan de atriale kant |
| Choure 2006 | Choure AJ, Garcia MJ, Hesse B, et al. In vivo analysis of the anatomical relationship of coronary sinus to mitral annulus and left circumflex coronary artery using cardiac multidetector computed tomography. *J Am Coll Cardiol* 2006;48(10):1938–1945. doi:10.1016/j.jacc.2006.07.043 | De circumflexa loopt vaak tussen sinus en annulus; de loop hangt af van de dominantie |
| D'Alonzo 2025 | D'Alonzo M, Cuko B, Ternacle J, Busuttil O, Dib N, Sicouri S, De Vincentiis C, Labrousse L, Modine T, Ramlawi B, Baudo M. Iatrogenic aortic valve injury following mitral valve surgery: A systematic review. *J Cardiovasc Thorac Res* 2025;17(3):153–158. doi:10.34172/jcvtr.025.33350 | Aortaklepinsufficiëntie na mitralischirurgie, door een steek of door vervorming; de non-coronaire cusp het vaakst |

## OK-simulator: naalden, draden en naaldvoerder (ronde 9)

Geen richtlijnen, maar een farmacopee-monografie en experimentele studies die de bouwer zelf heeft opgezocht en
gecontroleerd, voor de maten van de draden en voor hoe naald en draad het weefsel belasten. De getallen in
`packages/parameters/data/needles.json` blijven placeholders (A158–A169). Geen merknamen of naaldcodes overgenomen; de
maten van de naalden zelf zijn generieke aannames.

| Afkorting | Publicatie | Gebruikt voor |
| --- | --- | --- |
| USP 2025 | United States Pharmacopeia–National Formulary, monografie Nonabsorbable Surgical Suture, Tabel 1 (USP 2025: USP 48–NF 43). Gelezen via een weergave door derden; nog te controleren tegen de officiële uitgave | Grenzen van de gemiddelde draaddikte per USP-maat (2-0 tot 7-0) en de ondergrens van de knoopsterkte (klasse I, steriel) |
| Sergeant 2016 | Sergeant P, Kocharian R, Patel B, Pfefferkorn M, Matonick J. Needle-to-suture ratio, as well as suture material, impacts needle-hole bleeding in vascular anastomoses. *Interact Cardiovasc Thorac Surg* 2016;22(6):813–816. DOI niet gevonden; de citatie komt uit de literatuurlijst van Jeong et al. 2026, de verhoudingen uit de samenvatting | De verhouding naald:draad: 2,06 en 2,41 voor standaard polypropyleendraden, 1,84 verlaagd |
| Jiang 2014 | Jiang S, Li P, Yu Y, Liu J, Yang Z. Experimental study of needle-tissue interaction forces: effect of needle geometries, insertion methods and tissue characteristics. *J Biomech* 2014;47(13):3344–3353. doi:10.1016/j.jbiomech.2014.08.007 | Prikkracht tegen naalddikte (0,7–3,2 mm, PVA-fantoom): fit van de exponent 1,46 |
| Potter 2025 | Zie ronde 7 | Doorscheurkracht per naaldtype (rond 4,07 N, omgekeerd snijdend 3,75 N, snijdend 3,26 N bij 5-0) en per draaddikte (nylon 5-0 3,44 N, 4-0 3,81 N, 3-0 4,04 N): de puntfactor en de exponent 0,27 |
| Maloney 2025 | Maloney ME, Potter CT, Chun BD, Liang DA, Montilla RD, Schanbacher CF. Assessment of Needle Point Behavior in Cartilage: Investigating Puncture Force and Suture Retention. *Ann Plast Surg* 2025;95(4):423. doi:10.1097/SAP.0000000000004430 | Ronde en omgekeerd snijdende punten prikken met vergelijkbare kracht (verhouding 0,82–0,95); omgekeerd snijdend scheurt eerder uit |
| Jeong 2026 | Jeong D, Badran S, Schanbacher JM, Potter CT, Maloney ME, Montilla RD, Sacks J, Fudem G, Schanbacher CF. The Impact of Needle Geometry on Tissue Damage and Anastomotic Leakage: A Combined Analysis of Human Skin and Porcine Cardiovascular Models. *J Reconstr Microsurg* 2026;42(9):795–802. doi:10.1055/a-2737-5529 | Omgekeerd snijdend: twee keer zoveel schade in de dermis en 4,0–8,7 keer zoveel lekkage in een varkensaorta, toenemend met de naalddikte (lekkage volgt in ronde 11) |
| Paneitz 2023 (via de procedurekaart basissteek) | Paneitz, van Kampen, Brownlee, Sundt. How to suture like a heart surgeon with Thor Sundt, MD. *Multimed Man Cardiothorac Surg* 2023. doi:10.1510/mmcts.2023.033. Geïnterpreteerd volgens §18 in `claude/procedurekaart-basissteek.md`; niets overgenomen | Laden in het midden van de naald en loodrecht op de naaldvoerder [T 1:23; G 1:27–1:49; B 1:47]; een naald die na het loslaten verschuift, was niet goed geladen [T 3:57] |

## OK-simulator: een vervormbaar kussen (ronde 11)

Geen richtlijnen: twee publicaties over de rekenmethode van het eerste model van de meting (XPBD). Titel, jaar, congres
en DOI zijn gecontroleerd en de samenvatting is gelezen, niet de volledige tekst. De getallen in
`docs/rondes/ronde-11.md` zijn eigen metingen; het quasi-statische voorstel is een eigen modelkeuze zonder bron.

| Afkorting | Publicatie | Gebruikt voor |
| --- | --- | --- |
| Macklin 2016 | Macklin M, Müller M, Chentanez N. XPBD: Position-Based Simulation of Compliant Constrained Dynamics. *Motion in Games (MIG '16)*, 2016, p. 49–54. doi:10.1145/2994258.2994272 | De methode van het eerste model (`scripts/dev/r11_kussen/model.ts`) |
| Macklin 2019 | Macklin M, Storey K, Lu M, Terdiman P, Chentanez N, Jeschke S, Müller M. Small Steps in Physics Simulation. *ACM SIGGRAPH/Eurographics Symposium on Computer Animation (SCA '19)*, 2019. doi:10.1145/3309486.3340247 | Kleine substappen met één slag per stap in het eerste model |

## Wat niet uit een richtlijn komt

Modelconstanten (tijdconstanten, Emax, EC50, de kans dat een schok een ritme beëindigt, de snelheid waarmee
ischemie een hart laat stilvallen) staan niet in richtlijnen. Die blijven aannames van de bouwer met
`confidence = low`. Hetzelfde geldt voor de verwachte handelingen en tijdvensters per scenario: die volgen de
richtlijnen in hun logica, maar de vensters en gewichten moeten door experts worden vastgesteld.

## Per scenario

| Scenario | Richtlijnbasis |
| --- | --- |
| V1 hypovolemie | ERC-SC 2025 (bij een stilstand) |
| V2 tamponade | EACTS-PBM 2024, ERC-SC 2025 |
| V3 vasoplegie | EACTS-CPB 2024 |
| V4 laag-outputsyndroom | EACTS-CPB 2024; MDO-casus M4 ook EACTS/ELSO-PC-ECLS 2020 |
| V5 boezemfibrilleren met hypotensie | ESC-AF 2024, ERC-ALS 2025, EACTS-MED 2024 |
| V6 hypoxemie na extubatie | ESICM-ARDS 2023 |
| V7 nabloeding met stollingsstoornis | EACTS-PBM 2024 |
| V8 VF na hartchirurgie | ERC-SC 2025, ERC-ALS 2025, STS 2017 / EACTS 2009 |
| K1 PH-crisis | EPPVDN 2016, ERC-PLS 2025 |
| K6 AV-blok na VSD-sluiting | ERC-PLS 2025, ERC-SC 2025 (pacing) |
| K7 JET na Fallotcorrectie | ERC-PLS 2025; voor JET zelf is geen Europese richtlijn gebruikt (gangbare praktijk, door experts vast te stellen) |

## Niet opgenomen of nog te doen

- Klepafwijkingen: alleen als MDO-casus (M3), zonder getallen uit de richtlijn.
- Kalium, magnesium en nierfunctie zijn niet gemodelleerd; de richtlijnadviezen daarover zitten nog niet in de engine.
