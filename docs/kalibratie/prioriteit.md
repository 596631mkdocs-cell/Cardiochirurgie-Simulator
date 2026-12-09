# Prioriteit voor de expertbeoordeling van het register

Gegenereerd door `npx vite-node scripts/dev/prioriteit.ts` uit de gevoeligheidsanalyse van ronde 6b-A.4 (`docs/kalibratie/R6bA4-gevoeligheid.json`) en het register; niet met de hand bewerken. Draai het script opnieuw als de analyse of het register verandert; een test eist dat dit bestand bij beide past.

Analyse: engine 0.6.0, commit `8248104`. Alle waarden in het register zijn `placeholder`.

**Wat dit is.** De waarden die in het model het beloop van een casus bepalen, binnen hun registerbereik, gerangschikt. Een clinicus beoordeelt het best eerst de waarden bovenaan: daar maakt een andere waarde het meeste verschil voor wat een cursist ziet. Het is de gevoeligheid van het model, geen klinische waarheid: een waarde die hier ontbreekt kan klinisch belangrijk zijn maar in de huidige casussen weinig uitmaken.

**Rangorde.** Eerst het aantal casussen waarin de waarde bij de gekozen zes hoort, dan het aantal casussen waarin ze bepalend is, dan het grootste gewicht (mediaan effect over 13 patiënten; een kantelende afloop telt als 100 %). Gemeten startwaarden van een casus (MAP, hartfrequentie en dergelijke) staan er niet in: die leest de clinicus uit de casus. De ernst van het beloop is geen registerwaarde en staat alleen per casus.

**Wie het beantwoordt.** De soort zegt het: een modelwaarde vraagt een intensivist of cardioloog (richting, grootteorde, tijdsverloop); een proces- of teamtijd vraagt de afdeling; een geldigheidsgrens is een bevinding voor het model, geen kalibratiedoel.

## Overzicht

| # | Waarde | Soort | Gekozen in | Bepalend in | Gewicht | Vraag in R6-3 | Beschrijving | Waarde (bereik) per populatie | Bron | Vertrouwen | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `baro.gain` | modelwaarde | V1 (5), V3 (1), V5 (6), V8 (5), K6 (3), K7 (4) | V1, V2, V3, V4, V5, V8, K1, K6, K7 | 1 | – | Versterking g in σ = tanh(g·e), e = (MAPset − MAP)/MAPset | alle 4 (1–6) | Productspecificatie v0.3 §8.4 (vorm); waarde: aanname bouwer R1a | low | placeholder |
| 2 | `isch.cpp_rel_crit` | modelwaarde | V3 (3), V5 (5), K6 (5), K7 (3) | V3, V5, K6, K7 | 1 | – | Coronaire perfusiedruk (diastolisch − CVD) relatief t.o.v. uitgang waaronder ischemie ontstaat | alle 0,6 (0,45–0,75) | Aanname bouwer run 2 | low | placeholder |
| 3 | `arrest.noflow_death_s` | modelwaarde | V8 (2), K1 (6), K6 (6) | V1, V2, V3, V4, V6, V8, K1, K6 | 0,469 | – | Cumulatieve tijd zonder circulatie waarna de patiënt overlijdt (s) | alle 600 (300–900) | Aanname bouwer run 2 | low | placeholder |
| 4 | `hemo.msfp0` | modelwaarde | V1 (4), V2 (6), V8 (1) | V1, V2, V3, V8 | 1 | A1, A3, A5, A9 | Mean systemic filling pressure bij aanvang; bepaalt met het stressed volume de veneuze compliantie (mmHg) | neonaat 10 (7–15); zuigeling 11 (7–16); kind 12 (8–18); volwassene 14 (8–25) | Aanname bouwer R1a (expert opinion nodig) | low | placeholder |
| 5 | `hemo.t_sys0` | modelwaarde | V3 (5), V5 (3), K7 (1) | V3, V5, K7 | 1 | – | Duur van de systole bij de uitgangsfrequentie (s) | neonaat 0,2 (0,15–0,25); zuigeling 0,22 (0,17–0,27); kind 0,26 (0,2–0,3); volwassene 0,3 (0,25–0,35) | Aanname bouwer R1a (expert opinion nodig) | low | placeholder |
| 6 | `hemo.tsys_hr_exponent` | modelwaarde | V3 (6), V5 (2), K7 (2) | V3, V5, K7 | 1 | – | Exponent waarmee de systoleduur met het RR-interval verkort | alle 0,5 (0,3–0,7) | Modelparameter, aanname bouwer R1a | low | placeholder |
| 7 | `baro.a_v` | modelwaarde | V1 (2), V8 (3) | V1, V2, V7, V8 | 1 | – | Maximale relatieve daling van het unstressed volume door veneuze tonus (mobilisatie van volume) | alle 0,18 (0,05–0,25) | Productspecificatie v0.3 §8.4 (vorm); waarde: aanname bouwer R1a | low | placeholder |
| 8 | `hemo.beta_lv` | modelwaarde | V5 (1), K7 (5) | V3, V5, K6, K7 | 1 | – | Afterloadgevoeligheid van de LV (en van het hart in L1) voor de MAP | alle 0,5 (0,2–1) | Modelparameter, aanname bouwer R1a | low | placeholder |
| 9 | `baro.a_svr` | modelwaarde | V3 (4), K6 (2) | V3, K6, K7 | 1 | – | Maximale relatieve verandering van de SVR door de reflex | alle 0,4 (0,2–0,6) | Productspecificatie v0.3 §8.4 (vorm); waarde: aanname bouwer R1a | low | placeholder |
| 10 | `o2.shunt_base` | modelwaarde | V4 (4), V6 (3) | V4, V6 | 1,07 | – | Intrapulmonale shuntfractie bij aanvang (Qs/Qt) | alle 0,05 (0,02–0,3) | Aanname bouwer R1a (expert opinion nodig) | low | placeholder |
| 11 | `o2.vo2_per_kg` | modelwaarde | V4 (3), V6 (4) | V4, V6 | 1,07 | – | Zuurstofverbruik bij aanvang (mL/kg/min) | neonaat 7 (6–8); zuigeling 6 (5–7); kind 5 (4–6); volwassene 3,5 (3–4) | Productspecificatie v0.3 §8.3 (placeholder) | medium | placeholder |
| 12 | `hemo.stressed_fraction` | modelwaarde | V1 (3), V8 (4) | V1, V8 | 1 | – | Deel van het systemische bloedvolume dat 'stressed' is (boven het unstressed volume) | alle 0,3 (0,2–0,35) | Modelparameter, aanname bouwer R1a (Guyton-concept; geen klinische bron) | low | placeholder |
| 13 | `isch.tau_on` | modelwaarde | K6 (4) | V3, V6, K1, K6 | 0,413 | – | Tijdconstante opbouw ischemie (s) | alle 90 (45–240) | Aanname bouwer run 2 | low | placeholder |
| 14 | `hemo.beta_rv` | modelwaarde | V1 (6) | V1, K6 | 1 | – | Afterloadgevoeligheid van de RV voor de pulmonalisdruk | alle 1 (0,5–2) | Modelparameter, aanname bouwer R1a | low | placeholder |
| 15 | `rhythm.atrial_kick` | modelwaarde | K7 (6) | K6, K7 | 0,113 | – | Aandeel van het slagvolume dat wegvalt zonder atriale bijdrage (AF, JET, AV-dissociatie) | alle 0,2 (0,15–0,25) | Productspecificatie v0.3 §8.4 (L5) (15–25 %) | medium | placeholder |
| 16 | `bleed.med_max_ml_kg_h` | modelwaarde | V7 (1) | V7 | 1,58 | B1, B2, B4, B13 | Maximale bloeding door een stollingsstoornis (bij volledige stollingsindex) (mL/kg/u) | alle 4 (1–8) | Aanname bouwer run 2 | low | placeholder |
| 17 | `coag.plt_adequate` | modelwaarde | V7 (2) | V7 | 1,51 | B3, B13 | Trombocytenaantal waarboven trombocyten niet meer bijdragen aan een bloeding (×10⁹/L) | alle 100 (80–150) | Aanname bouwer run 2, afgeleid van de drempel in de 2024 EACTS/EACTAIC PBM-richtlijn (< 50 × 10⁹/L met bloeding transfunderen) | low | placeholder |
| 18 | `coag.fib_rise_per_mg_kg` | modelwaarde | V7 (3) | V7 | 1,49 | B2, B6 | Stijging fibrinogeen per mg/kg concentraat (g/L per mg/kg) | alle 0,017 (0,01–0,025) | Aanname bouwer run 2 | low | placeholder |
| 19 | `drug.ino.pvr.emax` | modelwaarde | K1 (1) | K1 | 1,23 | – | Stikstofmonoxide: maximaal relatief effect op de PVR (selectief omlaag) | alle -0,45 (-0,7–-0,1) | Productspecificatie v0.3 §8.5 (PVR selectief omlaag); waarde: aanname bouwer R1a | low | placeholder |
| 20 | `rhythm.avb_escape_rate` | modelwaarde | K6 (1) | K6 | 1,09 | – | Ventriculair escaperitme bij compleet AV-blok (/min) | neonaat 70 (50–90); zuigeling 65 (50–85); kind 50 (35–70); volwassene 40 (30–50) | Aanname bouwer run 2 | low | placeholder |
| 21 | `drug.dobutamine.contractility.ec50` | modelwaarde | V4 (1) | V4 | 1,07 | – | Dobutamine: EC50 contractiliteit (µg/kg/min) | alle 5 (2–10) | Aanname bouwer R1a | low | placeholder |
| 22 | `drug.dobutamine.contractility.emax` | modelwaarde | V4 (2) | V4 | 1,07 | – | Dobutamine: maximaal relatief effect op de contractiliteit | alle 0,8 (0,4–1,2) | Productspecificatie v0.3 §8.5; waarde: aanname bouwer R1a | low | placeholder |
| 23 | `pvr.ph_sensitivity` | modelwaarde | K1 (2) | K1 | 1,04 | – | Gevoeligheid van de PVR voor de pH: PVR × exp(−s·ΔpH) (per pH-eenheid) | neonaat 4 (1–6); zuigeling 3,5 (1–6); kind 3 (1–6); volwassene 2 (1–6) | Productspecificatie v0.3 §8.4 (concept); waarde: aanname bouwer R1a | low | placeholder |
| 24 | `drug.dobutamine.hr.emax` | modelwaarde | V4 (5) | V4 | 1 | – | Dobutamine: maximaal relatief effect op de hartfrequentie | alle 0,35 (0,1–0,6) | Productspecificatie v0.3 §8.5 (tachycardie); waarde: aanname bouwer R1a | low | placeholder |
| 25 | `drug.dobutamine.svr.emax` | modelwaarde | V4 (6) | V4 | 1 | – | Dobutamine: relatief effect op de SVR (licht omlaag) | alle -0,2 (-0,35–0) | Productspecificatie v0.3 §8.5 (SVR licht omlaag); waarde: aanname bouwer R1a | low | placeholder |
| 26 | `o2.atel_max_recruitable` | modelwaarde | V6 (5) | V6 | 1 | – | Deel van een atelectase dat met PEEP/CPAP te rekruteren is | alle 0,7 (0,4–0,9) | Modelparameter, aanname bouwer R1a | low | placeholder |
| 27 | `o2.atel_tau_recruit` | modelwaarde | V6 (2) | V6 | 1 | – | Tijdconstante van rekrutering na het verhogen van PEEP/CPAP (s) | alle 300 (120–900) | Modelparameter, aanname bouwer R1a | low | placeholder |
| 28 | `o2.recruit_peep50` | modelwaarde | V6 (6) | V6 | 1 | – | PEEP waarbij de rekrutering half-maximaal is (cmH2O) | alle 6 (3–10) | Modelparameter, aanname bouwer R1a | low | placeholder |
| 29 | `peri.vref_ml_kg` | modelwaarde | V2 (1) | V2 | 1 | A1, A3, A5, A9 | Referentievolume pericard (steilheid van de druk-volumecurve) (mL/kg) | alle 1,8 (1,2–2,5) | Aanname bouwer run 2 | low | placeholder |
| 30 | `sed.stress_block` | modelwaarde | K1 (3) | K1 | 0,916 | – | Deel van de stressrespons dat bij maximale sedatie wordt onderdrukt | alle 0,9 (0,5–1) | Productspecificatie v0.3 §8.5 (sedatie dempt PVR-stijging door pijn en stress); waarde: aanname bouwer R1a | low | placeholder |
| 31 | `coag.w_fib` | modelwaarde | V7 (4) | V7 | 0,571 | B1, B2, B3 | Gewicht van fibrinogeentekort in de stollingsindex | alle 0,3 (0,1–0,5) | Aanname bouwer run 2 | low | placeholder |
| 32 | `reexpl.open_s` | proces- of teamtijd | V2 (2) | V2 | 0,536 | A12 | Tijd van het besluit tot re-exploratie tot een geopende borstkas op de OK (transport, voorbereiden, openen) (s) | alle 600 (300–1200) | Aanname bouwer run 2; PBM 2024: bij tekenen van tamponade vroeg re-exploreren | low | placeholder |
| 33 | `order.delay_blood_plt_s` | proces- of teamtijd | V7 (5) | V7 | 0,422 | B14 | Trombocytenconcentraat: uitgifte, transport en controle aan bed (s) | alle 900 (600–1800) | Aanname bouwer ronde 4 (opdrachten via de verpleegkundige; expert opinion nodig) | low | placeholder |
| 34 | `coag.fib_adequate` | modelwaarde | V7 (6) | V7 | 0,411 | B2 | Fibrinogeenconcentratie waarboven fibrinogeen niet meer bijdraagt aan een bloeding (g/L) | neonaat 1,5 (1–2); zuigeling 1,5 (1–2); kind 1,8 (1,5–2); volwassene 2 (1,5–2,5) | Aanname bouwer run 2, afgeleid van de drempel in de 2024 EACTS/EACTAIC PBM-richtlijn (fibrinogeen < 1,5 g/L met bloeding suppleren) | low | placeholder |
| 35 | `peri.p0` | modelwaarde | V2 (3) | V2 | 0,407 | A1, A3, A5, A9 | Schaal pericarddruk (P = p0·(e^(V/Vref) − 1)) (mmHg) | alle 1 (0,5–2) | Aanname bouwer run 2 | low | placeholder |
| 36 | `pvr.stress_gain` | modelwaarde | K1 (4) | K1 | 0,318 | – | Relatieve PVR-stijging bij maximale pijn of stress (reactieve pulmonale vaatbedding) | neonaat 1 (0–2); zuigeling 1 (0–2); kind 0,6 (0–2); volwassene 0,2 (0–2) | Productspecificatie v0.3 §8.5 (concept); waarde: aanname bouwer R1a | low | placeholder |
| 37 | `peri.drain_strip_gain` | modelwaarde | V2 (4) | V2 | 0,304 | A9 | Herstel van de doorgankelijkheid van drains door strippen/melken | alle 0,5 (0,2–0,8) | Aanname bouwer run 2 | low | placeholder |
| 38 | `peri.evac_tau_s` | modelwaarde | V2 (5) | V2 | 0,304 | A9 | Tijdconstante waarmee pericardbloed via open drains afloopt (s) | alle 240 (60–600) | Aanname bouwer run 2 | low | placeholder |
| 39 | `co2.vd_alv_lowflow` | modelwaarde | K1 (5) | K1 | 0,297 | – | Extra alveolaire dode ruimte bij laag hartminuutvolume (per relatieve daling van de CO) | alle 0,15 (0,05–0,4) | Aanname bouwer R1a | low | placeholder |
| 40 | `hemo.beta_fail_gain` | modelwaarde | V5 (4) | V5 | 0,202 | – | Toename van de afterloadgevoeligheid bij verlaagde contractiliteit (falend hart) | alle 1,5 (0–3) | Modelparameter, aanname bouwer R1a | low | placeholder |
| 41 | `rhythm.vf_shock_p0` | modelwaarde | V8 (6) | V8 | 0 | – | Kans dat een vroege schok VF beëindigt | alle 0,75 (0,5–0,9) | Aanname bouwer run 2 | low | placeholder |
| 42 | `isch.cpp_rel_floor` | modelwaarde | – | V3, K6, K7 | 0,242 | – | Relatieve coronaire perfusiedruk waarbij de ischemie maximaal is | alle 0,25 (0,1–0,35) | Aanname bouwer run 2 | low | placeholder |
| 43 | `hemo.map_form_factor` | modelwaarde | – | K6, K7 | 0,24 | – | Vormfactor: MAP = diastolisch + factor × polsdruk | alle 0,333 (0,3–0,42) | Gangbare klinische benadering, te bevestigen | medium | placeholder |
| 44 | `order.delay_infusion_new_s` | proces- of teamtijd | – | V3, V4 | 0,214 | – | Nieuwe spuit: klaarmaken, pomp programmeren, dubbele controle en aansluiten (s) | alle 180 (120–300) | Aanname bouwer ronde 4 (opdrachten via de verpleegkundige; expert opinion nodig) | low | placeholder |
| 45 | `isch.contractility_loss` | modelwaarde | – | V3, K6 | 0,182 | – | Verlies van contractiliteit bij volledige ischemie | alle 0,7 (0,4–0,9) | Aanname bouwer run 2 | low | placeholder |
| 46 | `hemo.k_lv` | modelwaarde | – | V1, V4 | 0,122 | – | Vullingsconstante k van de LV-functiecurve (L2) (mmHg) | neonaat 4 (2–6); zuigeling 5 (3–7); kind 6 (4–8); volwassene 7 (4–10) | Productspecificatie v0.3 §8.4 (vorm); waarde: aanname bouwer R1a | low | placeholder |
| 47 | `drug.noradrenaline.svr.hill` | modelwaarde | – | V3 | 1 | – | Noradrenaline: Hill-exponent SVR-effect | alle 1,3 (1–2) | Aanname bouwer R1a | low | placeholder |
| 48 | `hemo.pit_transmission` | modelwaarde | – | V1 | 1 | – | Deel van de gemiddelde luchtwegdruk dat als intrathoracale druk op hart en grote venen wordt overgedragen | alle 0,4 (0,2–0,6) | Modelparameter, aanname bouwer R1a | low | placeholder |
| 49 | `co2.paco2_0` | modelwaarde | – | V6 | 0,664 | – | PaCO2 waarop de spontane ademhaling bij aanvang wordt gekalibreerd (mmHg) | alle 40 (35–45) | Aanname bouwer R1a | medium | placeholder |
| 50 | `order.delay_oxygen_s` | proces- of teamtijd | – | V6 | 0,663 | – | Zuurstofsysteem aanbrengen of wisselen door de verpleegkundige (s) | alle 60 (30–120) | Aanname bouwer ronde 4 (opdrachten via de verpleegkundige; expert opinion nodig) | low | placeholder |
| 51 | `drug.vasopressine.svr.ec50` | modelwaarde | – | V3 | 0,5 | – | Vasopressine: EC50 SVR-effect (mIE/kg/min) | alle 0,4 (0,2–1) | Aanname bouwer R1a | low | placeholder |
| 52 | `hemo.k_rv` | modelwaarde | – | V1 | 0,456 | – | Vullingsconstante k van de RV-functiecurve (lager = eerder plateau, minder preloadreserve) (mmHg) | neonaat 2 (1–5); zuigeling 3 (1,5–5); kind 4 (2–6); volwassene 5 (3–8) | Productspecificatie v0.3 §8.4 (vorm); waarde: aanname bouwer R1a | low | placeholder |
| 53 | `drug.dobutamine.tau_on` | modelwaarde | – | V4 | 0,314 | – | Dobutamine: tijdconstante aanslag (s) | alle 150 (60–300) | Productspecificatie v0.3 §8.5 (aanslag 2–5 min); waarde: aanname bouwer R1a | low | placeholder |
| 54 | `drug.noradrenaline.svr.emax` | modelwaarde | – | V3 | 0,314 | – | Noradrenaline: maximaal relatief effect op de SVR | alle 1,5 (0,75–2,5) | Productspecificatie v0.3 §8.5 (SVR omhoog); waarde: aanname bouwer R1a | low | placeholder |
| 55 | `drug.vasopressine.svr.emax` | modelwaarde | – | V3 | 0,296 | – | Vasopressine: maximaal relatief effect op de SVR | alle 1 (0,5–1,5) | Productspecificatie v0.3 §8.5 (SVR omhoog, PVR neutraal); waarde: aanname bouwer R1a | low | placeholder |
| 56 | `coag.w_plt` | modelwaarde | – | V7 | 0,29 | B3, B13 | Gewicht van trombocytentekort in de stollingsindex | alle 0,2 (0,1–0,4) | Aanname bouwer run 2 | low | placeholder |
| 57 | `coag.fib_crit` | modelwaarde | – | V7 | 0,279 | B2 | Fibrinogeen waaronder bij microvasculaire bloeding suppletie wordt overwogen (g/L) | alle 1,5 (1–2) | 2024 EACTS/EACTAIC PBM-richtlijn (Casselman et al., Eur J Cardiothorac Surg 2025;67:ezae352) | medium | placeholder |
| 58 | `order.delay_blood_ery_s` | proces- of teamtijd | – | V7 | 0,279 | – | Erytrocytenconcentraat: uitgifte door de bloedbank, transport en controle aan bed (s) | alle 600 (300–1200) | Aanname bouwer ronde 4 (opdrachten via de verpleegkundige; expert opinion nodig) | low | placeholder |
| 59 | `baro.a_hr` | modelwaarde | – | V1 | 0,268 | – | Maximale relatieve verandering van de hartfrequentie door de reflex | neonaat 0,35 (0,2–0,5); zuigeling 0,4 (0,2–0,6); kind 0,5 (0,3–0,7); volwassene 0,5 (0,3–0,8) | Productspecificatie v0.3 §8.4 (vorm); waarde: aanname bouwer R1a | low | placeholder |
| 60 | `pvr.hpv_p50` | modelwaarde | – | K1 | 0,236 | – | Alveolaire PO2 waarbij de hypoxische vasoconstrictie half-maximaal is (mmHg) | neonaat 80 (40–110); zuigeling 80 (40–110); kind 70 (40–110); volwassene 60 (40–110) | Aanname bouwer R1a (expert opinion nodig) | low | placeholder |
| 61 | `drug.dobutamine.hr.ec50` | modelwaarde | – | V4 | 0,224 | – | Dobutamine: EC50 hartfrequentie (µg/kg/min) | alle 8 (4–15) | Aanname bouwer R1a | low | placeholder |
| 62 | `o2.cong_lap_threshold` | modelwaarde | – | V4 | 0,211 | – | LAP waarboven longcongestie de shuntfractie laat stijgen (mmHg) | neonaat 12 (8–16); zuigeling 14 (10–18); kind 15 (11–19); volwassene 18 (14–22) | Productspecificatie v0.3 §8.4 (concept); waarde: aanname bouwer R1a | low | placeholder |
| 63 | `drug.adrenaline.hr.ec50` | modelwaarde | – | K6 | 0,21 | – | Adrenaline: EC50 hartfrequentie (µg/kg/min) | alle 0,08 (0,03–0,2) | Aanname bouwer R1a | low | placeholder |
| 64 | `co2.tau` | modelwaarde | – | K1 | 0,198 | – | Tijdconstante waarmee PaCO2 een nieuwe ventilatie volgt (CO2-voorraad) (s) | alle 120 (60–300) | Aanname bouwer R1a (expert opinion nodig) | low | placeholder |
| 65 | `drug.noradrenaline.svr.ec50` | modelwaarde | – | V3 | 0,196 | – | Noradrenaline: EC50 voor het SVR-effect (µg/kg/min) | alle 0,25 (0,1–0,5) | Aanname bouwer R1a | low | placeholder |
| 66 | `isch.rv_ratio_crit` | modelwaarde | – | K1 | 0,192 | – | Verhouding PAP/MAP waarboven de rechter kamer ischemisch wordt (RV-perfusie valt weg) | alle 0,9 (0,75–1) | Aanname bouwer run 2; EPPVDN 2016: PH-crisis leidt via RV-falen tot verlies van coronaire perfusie | low | placeholder |
| 67 | `drug.ino.pvr.ec50` | modelwaarde | – | K1 | 0,177 | – | Stikstofmonoxide: EC50 PVR-effect (ppm) | alle 4 (1–10) | Aanname bouwer R1a | low | placeholder |
| 68 | `stress.tau` | modelwaarde | – | K1 | 0,171 | – | Tijdconstante waarmee een stressprikkel (pijn, uitzuigen, onrust) uitdooft (s) | alle 600 (120–1800) | Aanname bouwer R1a (expert opinion nodig) | low | placeholder |
| 69 | `drug.vasopressine.tau_on` | modelwaarde | – | V3 | 0,167 | – | Vasopressine: tijdconstante aanslag (s) | alle 300 (150–600) | Productspecificatie v0.3 §8.5 (aanslag 5–10 min); waarde: aanname bouwer R1a | low | placeholder |
| 70 | `pvr.hpv_n` | modelwaarde | – | K1 | 0,155 | – | Steilheid (Hill-exponent) van de hypoxische vasoconstrictie | alle 3 (2–5) | Modelparameter, aanname bouwer R1a | low | placeholder |
| 71 | `hemo.bv_per_kg` | modelwaarde | – | V1 | 0,147 | – | Circulerend bloedvolume (mL/kg) | neonaat 87 (85–90); zuigeling 78 (75–80); kind 72 (70–75); volwassene 68 (65–70) | Productspecificatie v0.3 §8.3 (placeholder) | medium | placeholder |
| 72 | `blood.plt_conc` | modelwaarde | – | V7 | 0,147 | B3 | Trombocyten in een trombocytenconcentraat (×10⁹/L) | alle 1000 (700–1500) | Aanname bouwer run 2 | low | placeholder |
| 73 | `pvr.hpv_gain` | modelwaarde | – | K1 | 0,138 | – | Maximale relatieve PVR-stijging door hypoxische pulmonale vasoconstrictie | alle 1,5 (0,5–3) | Productspecificatie v0.3 §8.4 (concept); waarde: aanname bouwer R1a | low | placeholder |
| 74 | `pulm.c_pul` | modelwaarde | – | V1 | 0,137 | – | Compliantie van de pulmonale vaatbedding (stressed deel) (mL/mmHg) | volwassene 12 (6–20) | Modelparameter, aanname bouwer R1a; kinderen allometrisch geschaald | low | placeholder |
| 75 | `drug.dobutamine.svr.ec50` | modelwaarde | – | V4 | 0,135 | – | Dobutamine: EC50 SVR-effect (µg/kg/min) | alle 6 (3–12) | Aanname bouwer R1a | low | placeholder |
| 76 | `drug.adrenaline.hr.emax` | modelwaarde | – | K6 | 0,131 | – | Adrenaline: maximaal relatief effect op de hartfrequentie | alle 0,5 (0,2–0,8) | Productspecificatie v0.3 §8.5; waarde: aanname bouwer R1a | low | placeholder |
| 77 | `vent.compliance_per_kg` | modelwaarde | – | V1 | 0,109 | – | Compliantie van het respiratoire systeem (mL/cmH2O/kg) | alle 0,8 (0,4–1,2) | Aanname bouwer R1a (expert opinion nodig) | low | placeholder |
| 78 | `drug.ino.pvr.hill` | modelwaarde | – | K1 | 0,102 | – | Stikstofmonoxide: Hill-exponent PVR-effect | alle 1 (1–2) | Aanname bouwer R1a | low | placeholder |
| 79 | `hemo.tau_fill` | modelwaarde | – | K7 | 0,0537 | – | Tijdconstante van de diastolische vulling (korter = vulling ook bij hoge frequentie compleet) (s) | neonaat 0,05 (0,03–0,08); zuigeling 0,06 (0,04–0,09); kind 0,08 (0,05–0,11); volwassene 0,1 (0,07–0,14) | Modelparameter, aanname bouwer R1a | low | placeholder |

79 waarden zijn in ten minste één casus bepalend. Het register telt 863 waarden.

## Per casus

Per casus de bepalende waarden, sterkste eerst; de eerste zes (of minder) zijn de gekozen waarden uit het rapport van 6b-A.4.

### V1: Hypovolemie na CABG

| Rang | Waarde | Soort | Gekozen | Mediaan effect | Kantelt bij |
| --- | --- | --- | --- | --- | --- |
| 1 | ernst van het beloop | ernst van het beloop | ja | 83,3 % | 13 van 13 |
| 2 | `baro.a_v` | modelwaarde | ja | 50,6 % | 12 van 13 |
| 3 | `hemo.stressed_fraction` | modelwaarde | ja | 50,6 % | 11 van 13 |
| 4 | `hemo.msfp0` | modelwaarde | ja | 53,2 % | 9 van 13 |
| 5 | `baro.gain` | modelwaarde | ja | 55,2 % | 8 van 13 |
| 6 | `hemo.beta_rv` | modelwaarde | ja | 56,7 % | 8 van 13 |
| 7 | `hemo.pit_transmission` | modelwaarde | nee | 51,8 % | 8 van 13 |
| 8 | `hemo.k_rv` | modelwaarde | nee | 43,3 % | 4 van 13 |
| 9 | `baro.a_hr` | modelwaarde | nee | 25,7 % | 6 van 13 |
| 10 | `arrest.noflow_death_s` | modelwaarde | nee | 15 % | 0 van 13 |
| 11 | `hemo.bv_per_kg` | modelwaarde | nee | 14,7 % | 2 van 13 |
| 12 | `pulm.c_pul` | modelwaarde | nee | 13,7 % | 3 van 13 |
| 13 | `hemo.k_lv` | modelwaarde | nee | 12,2 % | 1 van 13 |
| 14 | `vent.compliance_per_kg` | modelwaarde | nee | 10,9 % | 2 van 13 |

### V2: Tamponade na hartchirurgie

De gekozen waarden verklaren dit beloop niet lineair (zie het rapport van 6b-A.4); andere combinaties zijn niet gezocht. De rangorde blijft bruikbaar, maar ook waarden lager in de lijst tellen mee.

| Rang | Waarde | Soort | Gekozen | Mediaan effect | Kantelt bij |
| --- | --- | --- | --- | --- | --- |
| 1 | `peri.vref_ml_kg` | modelwaarde | ja | 30,4 % | 8 van 13 |
| 2 | `reexpl.open_s` | proces- of teamtijd | ja | 53,6 % | 0 van 13 |
| 3 | `peri.p0` | modelwaarde | ja | 40,1 % | 1 van 13 |
| 4 | `peri.drain_strip_gain` | modelwaarde | ja | 30,4 % | 0 van 13 |
| 5 | `peri.evac_tau_s` | modelwaarde | ja | 30,4 % | 0 van 13 |
| 6 | `hemo.msfp0` | modelwaarde | ja | 22 % | 1 van 13 |
| 7 | ernst van het beloop | ernst van het beloop | nee | 18,7 % | 1 van 13 |
| 8 | `arrest.noflow_death_s` | modelwaarde | nee | 15,7 % | 0 van 13 |
| 9 | `baro.gain` | modelwaarde | nee | 12,8 % | 0 van 13 |
| 10 | `baro.a_v` | modelwaarde | nee | 10,7 % | 0 van 13 |

### V3: Vasoplegie na langdurige bypass

De gekozen waarden verklaren dit beloop niet lineair (zie het rapport van 6b-A.4); andere combinaties zijn niet gezocht. De rangorde blijft bruikbaar, maar ook waarden lager in de lijst tellen mee.

| Rang | Waarde | Soort | Gekozen | Mediaan effect | Kantelt bij |
| --- | --- | --- | --- | --- | --- |
| 1 | `baro.gain` | modelwaarde | ja | 92,7 % | 13 van 13 |
| 2 | ernst van het beloop | ernst van het beloop | ja | 54,9 % | 13 van 13 |
| 3 | `isch.cpp_rel_crit` | modelwaarde | ja | 43,6 % | 12 van 13 |
| 4 | `baro.a_svr` | modelwaarde | ja | 33,3 % | 10 van 13 |
| 5 | `hemo.t_sys0` | modelwaarde | ja | 22,4 % | 10 van 13 |
| 6 | `hemo.tsys_hr_exponent` | modelwaarde | ja | 19,2 % | 8 van 13 |
| 7 | `drug.noradrenaline.svr.hill` | modelwaarde | nee | 26,5 % | 7 van 13 |
| 8 | `drug.vasopressine.svr.ec50` | modelwaarde | nee | 23,9 % | 6 van 13 |
| 9 | `drug.noradrenaline.svr.emax` | modelwaarde | nee | 27,4 % | 5 van 13 |
| 10 | `drug.vasopressine.svr.emax` | modelwaarde | nee | 19,6 % | 6 van 13 |
| 11 | `arrest.noflow_death_s` | modelwaarde | nee | 23,6 % | 0 van 13 |
| 12 | `isch.cpp_rel_floor` | modelwaarde | nee | 19,6 % | 6 van 13 |
| 13 | `isch.tau_on` | modelwaarde | nee | 23,2 % | 4 van 13 |
| 14 | `drug.noradrenaline.svr.ec50` | modelwaarde | nee | 18,7 % | 5 van 13 |
| 15 | `hemo.beta_lv` | modelwaarde | nee | 19 % | 6 van 13 |
| 16 | `isch.contractility_loss` | modelwaarde | nee | 17,7 % | 6 van 13 |
| 17 | `drug.vasopressine.tau_on` | modelwaarde | nee | 15,5 % | 3 van 13 |
| 18 | `hemo.msfp0` | modelwaarde | nee | 13,3 % | 0 van 13 |
| 19 | `order.delay_infusion_new_s` | proces- of teamtijd | nee | 10,9 % | 0 van 13 |

### V4: Laag-outputsyndroom na klepvervanging

De gekozen waarden verklaren dit beloop niet lineair (zie het rapport van 6b-A.4); andere combinaties zijn niet gezocht. De rangorde blijft bruikbaar, maar ook waarden lager in de lijst tellen mee.

| Rang | Waarde | Soort | Gekozen | Mediaan effect | Kantelt bij |
| --- | --- | --- | --- | --- | --- |
| 1 | `drug.dobutamine.contractility.ec50` | modelwaarde | ja | 107 % | 13 van 13 |
| 2 | `drug.dobutamine.contractility.emax` | modelwaarde | ja | 107 % | 13 van 13 |
| 3 | `o2.vo2_per_kg` | modelwaarde | ja | 107 % | 13 van 13 |
| 4 | `o2.shunt_base` | modelwaarde | ja | 107 % | 12 van 13 |
| 5 | `drug.dobutamine.hr.emax` | modelwaarde | ja | 79,3 % | 9 van 13 |
| 6 | `drug.dobutamine.svr.emax` | modelwaarde | ja | 82,7 % | 9 van 13 |
| 7 | ernst van het beloop | ernst van het beloop | nee | 65,5 % | 8 van 13 |
| 8 | `drug.dobutamine.tau_on` | modelwaarde | nee | 31,4 % | 0 van 13 |
| 9 | `drug.dobutamine.hr.ec50` | modelwaarde | nee | 22,4 % | 5 van 13 |
| 10 | `order.delay_infusion_new_s` | proces- of teamtijd | nee | 21,4 % | 0 van 13 |
| 11 | `o2.cong_lap_threshold` | modelwaarde | nee | 21,1 % | 3 van 13 |
| 12 | `arrest.noflow_death_s` | modelwaarde | nee | 14,8 % | 0 van 13 |
| 13 | `drug.dobutamine.svr.ec50` | modelwaarde | nee | 13,5 % | 5 van 13 |
| 14 | `baro.gain` | modelwaarde | nee | 11,1 % | 5 van 13 |
| 15 | `hemo.k_lv` | modelwaarde | nee | 5,73 % | 3 van 13 |

### V5: Boezemfibrilleren met hypotensie na klepchirurgie

De gekozen waarden verklaren dit beloop niet lineair (zie het rapport van 6b-A.4); andere combinaties zijn niet gezocht. De rangorde blijft bruikbaar, maar ook waarden lager in de lijst tellen mee.

| Rang | Waarde | Soort | Gekozen | Mediaan effect | Kantelt bij |
| --- | --- | --- | --- | --- | --- |
| 1 | `hemo.beta_lv` | modelwaarde | ja | 22,7 % | 9 van 13 |
| 2 | `hemo.tsys_hr_exponent` | modelwaarde | ja | 58,6 % | 9 van 13 |
| 3 | `hemo.t_sys0` | modelwaarde | ja | 24 % | 6 van 13 |
| 4 | `hemo.beta_fail_gain` | modelwaarde | ja | 11,1 % | 6 van 13 |
| 5 | `isch.cpp_rel_crit` | modelwaarde | ja | 10,7 % | 3 van 13 |
| 6 | `baro.gain` | modelwaarde | ja | 6,42 % | 4 van 13 |

### V6: Acute hypoxemie na extubatie

| Rang | Waarde | Soort | Gekozen | Mediaan effect | Kantelt bij |
| --- | --- | --- | --- | --- | --- |
| 1 | ernst van het beloop | ernst van het beloop | ja | 82,7 % | 13 van 13 |
| 2 | `o2.atel_tau_recruit` | modelwaarde | ja | 82,7 % | 13 van 13 |
| 3 | `o2.shunt_base` | modelwaarde | ja | 82,7 % | 13 van 13 |
| 4 | `o2.vo2_per_kg` | modelwaarde | ja | 82,7 % | 13 van 13 |
| 5 | `o2.atel_max_recruitable` | modelwaarde | ja | 80,1 % | 12 van 13 |
| 6 | `o2.recruit_peep50` | modelwaarde | ja | 79,4 % | 10 van 13 |
| 7 | `co2.paco2_0` | modelwaarde | nee | 66,4 % | 0 van 13 |
| 8 | `order.delay_oxygen_s` | proces- of teamtijd | nee | 66,3 % | 0 van 13 |
| 9 | `arrest.noflow_death_s` | modelwaarde | nee | 17,1 % | 0 van 13 |
| 10 | `isch.tau_on` | modelwaarde | nee | 14,9 % | 0 van 13 |

### V7: Nabloeding met stollingsstoornis

De gekozen waarden verklaren dit beloop niet lineair (zie het rapport van 6b-A.4); andere combinaties zijn niet gezocht. De rangorde blijft bruikbaar, maar ook waarden lager in de lijst tellen mee.

| Rang | Waarde | Soort | Gekozen | Mediaan effect | Kantelt bij |
| --- | --- | --- | --- | --- | --- |
| 1 | `bleed.med_max_ml_kg_h` | modelwaarde | ja | 158 % | 13 van 13 |
| 2 | `coag.plt_adequate` | modelwaarde | ja | 151 % | 8 van 13 |
| 3 | `coag.fib_rise_per_mg_kg` | modelwaarde | ja | 149 % | 8 van 13 |
| 4 | `coag.w_fib` | modelwaarde | ja | 57,1 % | 3 van 13 |
| 5 | `order.delay_blood_plt_s` | proces- of teamtijd | ja | 42,2 % | 0 van 13 |
| 6 | `coag.fib_adequate` | modelwaarde | ja | 41,1 % | 1 van 13 |
| 7 | `coag.w_plt` | modelwaarde | nee | 29 % | 0 van 13 |
| 8 | `coag.fib_crit` | modelwaarde | nee | 27,9 % | 0 van 13 |
| 9 | `order.delay_blood_ery_s` | proces- of teamtijd | nee | 27,9 % | 0 van 13 |
| 10 | `blood.plt_conc` | modelwaarde | nee | 14,7 % | 1 van 13 |
| 11 | `baro.a_v` | modelwaarde | nee | 13,9 % | 0 van 13 |

### V8: Ventrikelfibrilleren na hartchirurgie

De gekozen waarden verklaren dit beloop niet lineair (zie het rapport van 6b-A.4); andere combinaties zijn niet gezocht. De rangorde blijft bruikbaar, maar ook waarden lager in de lijst tellen mee.

| Rang | Waarde | Soort | Gekozen | Mediaan effect | Kantelt bij |
| --- | --- | --- | --- | --- | --- |
| 1 | `hemo.msfp0` | modelwaarde | ja | 65,9 % | 0 van 13 |
| 2 | `arrest.noflow_death_s` | modelwaarde | ja | 46,9 % | 0 van 13 |
| 3 | `baro.a_v` | modelwaarde | ja | 17,5 % | 0 van 13 |
| 4 | `hemo.stressed_fraction` | modelwaarde | ja | 16,1 % | 0 van 13 |
| 5 | `baro.gain` | modelwaarde | ja | 11,2 % | 0 van 13 |
| 6 | `rhythm.vf_shock_p0` | modelwaarde | ja | 0 % | 3 van 13 |

### K1: Pulmonale hypertensieve crisis na VSD-sluiting

De gekozen waarden verklaren dit beloop niet lineair (zie het rapport van 6b-A.4); andere combinaties zijn niet gezocht. De rangorde blijft bruikbaar, maar ook waarden lager in de lijst tellen mee.

| Rang | Waarde | Soort | Gekozen | Mediaan effect | Kantelt bij |
| --- | --- | --- | --- | --- | --- |
| 1 | `drug.ino.pvr.emax` | modelwaarde | ja | 123 % | 9 van 13 |
| 2 | `pvr.ph_sensitivity` | modelwaarde | ja | 104 % | 7 van 13 |
| 3 | `sed.stress_block` | modelwaarde | ja | 88,6 % | 6 van 13 |
| 4 | `pvr.stress_gain` | modelwaarde | ja | 31,8 % | 0 van 13 |
| 5 | `co2.vd_alv_lowflow` | modelwaarde | ja | 29,7 % | 0 van 13 |
| 6 | `arrest.noflow_death_s` | modelwaarde | ja | 27,1 % | 0 van 13 |
| 7 | ernst van het beloop | ernst van het beloop | nee | 25,9 % | 0 van 13 |
| 8 | `pvr.hpv_p50` | modelwaarde | nee | 23,6 % | 0 van 13 |
| 9 | `co2.tau` | modelwaarde | nee | 19,8 % | 0 van 13 |
| 10 | `baro.gain` | modelwaarde | nee | 19,4 % | 1 van 13 |
| 11 | `isch.rv_ratio_crit` | modelwaarde | nee | 19,2 % | 3 van 13 |
| 12 | `drug.ino.pvr.ec50` | modelwaarde | nee | 17,7 % | 0 van 13 |
| 13 | `stress.tau` | modelwaarde | nee | 17,1 % | 0 van 13 |
| 14 | `pvr.hpv_n` | modelwaarde | nee | 15,5 % | 0 van 13 |
| 15 | `pvr.hpv_gain` | modelwaarde | nee | 13,8 % | 0 van 13 |
| 16 | `isch.tau_on` | modelwaarde | nee | 12,5 % | 0 van 13 |
| 17 | `drug.ino.pvr.hill` | modelwaarde | nee | 10,2 % | 0 van 13 |

### K6: Totaal AV-blok na VSD-sluiting

De gekozen waarden verklaren dit beloop niet lineair (zie het rapport van 6b-A.4); andere combinaties zijn niet gezocht. De rangorde blijft bruikbaar, maar ook waarden lager in de lijst tellen mee.

| Rang | Waarde | Soort | Gekozen | Mediaan effect | Kantelt bij |
| --- | --- | --- | --- | --- | --- |
| 1 | `rhythm.avb_escape_rate` | modelwaarde | ja | 109 % | 11 van 13 |
| 2 | `baro.a_svr` | modelwaarde | ja | 91,7 % | 6 van 13 |
| 3 | `baro.gain` | modelwaarde | ja | 45,2 % | 4 van 13 |
| 4 | `isch.tau_on` | modelwaarde | ja | 41,3 % | 0 van 13 |
| 5 | `isch.cpp_rel_crit` | modelwaarde | ja | 31,9 % | 1 van 13 |
| 6 | `arrest.noflow_death_s` | modelwaarde | ja | 28,4 % | 0 van 13 |
| 7 | `isch.cpp_rel_floor` | modelwaarde | nee | 24,2 % | 0 van 13 |
| 8 | `hemo.map_form_factor` | modelwaarde | nee | 24 % | 1 van 13 |
| 9 | `drug.adrenaline.hr.ec50` | modelwaarde | nee | 21 % | 1 van 13 |
| 10 | `hemo.beta_lv` | modelwaarde | nee | 17,1 % | 0 van 13 |
| 11 | `isch.contractility_loss` | modelwaarde | nee | 15,9 % | 0 van 13 |
| 12 | `drug.adrenaline.hr.emax` | modelwaarde | nee | 13,1 % | 0 van 13 |
| 13 | `hemo.beta_rv` | modelwaarde | nee | 11,6 % | 0 van 13 |
| 14 | `rhythm.atrial_kick` | modelwaarde | nee | 11,3 % | 0 van 13 |

### K7: JET na correctie van Fallot

De gekozen waarden verklaren dit beloop niet lineair (zie het rapport van 6b-A.4); andere combinaties zijn niet gezocht. De rangorde blijft bruikbaar, maar ook waarden lager in de lijst tellen mee.

| Rang | Waarde | Soort | Gekozen | Mediaan effect | Kantelt bij |
| --- | --- | --- | --- | --- | --- |
| 1 | `hemo.t_sys0` | modelwaarde | ja | 30,6 % | 10 van 13 |
| 2 | `hemo.tsys_hr_exponent` | modelwaarde | ja | 10,9 % | 4 van 13 |
| 3 | `isch.cpp_rel_crit` | modelwaarde | ja | 10,1 % | 5 van 13 |
| 4 | `baro.gain` | modelwaarde | ja | 9,32 % | 4 van 13 |
| 5 | `hemo.beta_lv` | modelwaarde | ja | 7,38 % | 5 van 13 |
| 6 | `rhythm.atrial_kick` | modelwaarde | ja | 5,86 % | 3 van 13 |
| 7 | `isch.cpp_rel_floor` | modelwaarde | nee | 5,76 % | 5 van 13 |
| 8 | `hemo.tau_fill` | modelwaarde | nee | 5,37 % | 4 van 13 |
| 9 | `baro.a_svr` | modelwaarde | nee | 5,19 % | 4 van 13 |
| 10 | `hemo.map_form_factor` | modelwaarde | nee | 1,68 % | 4 van 13 |
