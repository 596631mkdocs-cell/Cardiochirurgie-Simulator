# Round 17.1: write the handover (reason and question), history, operation report, clues and accesses of every case.
# Usage: python3 scripts/dev/ronde17_content.py   (from the project folder; rewrites content/scenarios/*.json)
# All of it is placeholder content (own wording, no guideline text), to be reviewed by a clinician (V360-V369).
# Numbers the model knows (doses, temperature, drains, ventilation, maintenance) come in through templates.
import json
from pathlib import Path

ADULT_TRANSFER = 'Bij de start van je dienst lopen {dose:noradrenaline} en {dose:propofol}; {vent}. Temperatuur nu {temp} °C, drains {drain} mL/u, onderhoud {maint}. Epicardiale pacedraden atriaal en ventriculair, pacemaker niet aangesloten.'


def adult_access(cvc_site, extra=None, pac=False, tube=True, piv2=False, pleura=True):
    a = [
        {'id': 'art', 'kind': 'arterielijn', 'site': 'a. radialis links', 'lumens': []},
        {'id': 'cvc', 'kind': 'cvc', 'site': cvc_site, 'lumens': ['distaal', 'mediaal', 'proximaal']},
    ]
    if pac:
        a.append({'id': 'pac', 'kind': 'pac', 'site': 'via een introducer in de v. jugularis interna rechts', 'lumens': []})
    a.append({'id': 'piv1', 'kind': 'perifeer_infuus', 'site': 'onderarm links', 'lumens': ['enkel']})
    if piv2:
        a.append({'id': 'piv2', 'kind': 'perifeer_infuus', 'site': 'hand rechts', 'lumens': ['enkel']})
    a.append({'id': 'pacing', 'kind': 'pacedraden', 'site': 'epicardiaal, atriaal en ventriculair', 'lumens': []})
    a.append({'id': 'drain_med', 'kind': 'drain', 'site': 'mediastinaal', 'lumens': []})
    if pleura:
        a.append({'id': 'drain_pl', 'kind': 'drain', 'site': 'pleura links', 'lumens': []})
    if tube:
        a.append({'id': 'tube', 'kind': 'tube', 'site': 'oraal', 'lumens': []})
    a.append({'id': 'kath', 'kind': 'katheter', 'site': 'blaas', 'lumens': []})
    return a


ADULT_PUMPS = {'noradrenaline': 'cvc/distaal', 'propofol': 'cvc/mediaal', 'onderhoud': 'piv1/enkel'}

CASES = {
    'V1': {
        'handover': {'form': 'telefoon', 'reason': [
            {'text': 'de patiënt net van de OK is overgenomen en ze wil dat je hem beoordeelt.'},
            {'text': 'De MAP is nu {map} en de CVD {cvp}.'},
        ], 'question': 'Wil je komen kijken en zeggen welke doelen je voor de nacht wilt?'},
        'history': {
            'conditions': ['Drievatslijden met stabiele angina pectoris', 'Hypertensie', 'Diabetes mellitus type 2, met tabletten'],
            'medication': ['acetylsalicylzuur', 'metoprolol', 'atorvastatine', 'metformine', 'hydrochloorthiazide (diureticum)'],
            'allergies': ['geen bekende allergieën'],
            'function': 'Goede linkerkamerfunctie; zelfstandig, wandelt dagelijks.',
        },
        'or_report': {
            'procedure': 'CABG ×3 (LIMA op LAD, veneuze grafts op RCA en circumflexus), on-pump.',
            'times': 'Pomptijd 95 min, afklemtijd 70 min.',
            'weaning': 'Vlot van de bypass, met lage dosis noradrenaline.',
            'blood': 'Geen donorbloed; cell saver teruggegeven. Protamine volledig gegeven.',
            'echo': 'Goede functie van beide kamers, geen klepafwijkingen.',
            'particulars': 'Vochtbalans op de OK licht negatief. Ruime diurese na de bypass.',
            'transfer': ADULT_TRANSFER + ' Actief opwarmen met een warmtedeken.',
        },
        'clues': [
            {'text': 'Vochtbalans op de OK licht negatief.', 'why': 'Weinig reserve in de vulling: bij opwarmen en vaatverwijding zakt de voorbelasting snel.'},
            {'text': 'Ruime diurese na de bypass.', 'why': 'Verlies dat niet in de drains te zien is; samen met het diureticum thuis een reden om de vulling te volgen.'},
        ],
        'access': adult_access('v. jugularis interna rechts'),
        'pump_lumens': ADULT_PUMPS,
    },
    'V2': {
        'handover': {'form': 'telefoon', 'reason': [
            {'text': 'de drains het afgelopen halfuur bijna niets meer hebben opgeleverd, na een eerste paar uur met veel productie.', 'when': [{'variable': 'drainRate', 'op': '<', 'value': 30}]},
            {'text': 'De MAP is {map}, de CVD {cvp}.'},
        ], 'question': 'Wil je komen kijken, of is dit zoals het hoort?'},
        'history': {
            'conditions': ['Aortaklepstenose, ernstig', 'Hoofdstamstenose', 'Chronische nierschade, licht'],
            'medication': ['acetylsalicylzuur', 'clopidogrel (vijf dagen voor de operatie gestopt)', 'bisoprolol', 'rosuvastatine'],
            'allergies': ['penicilline (huiduitslag)'],
            'function': 'Linkerkamerfunctie licht verminderd; kortademig bij traplopen.',
        },
        'or_report': {
            'procedure': 'Aortaklepvervanging met een biologische klep en CABG ×2 (LIMA op LAD, veneuze graft op de circumflexus).',
            'times': 'Pomptijd 150 min, afklemtijd 115 min.',
            'weaning': 'Van de bypass met lage dosis noradrenaline.',
            'blood': 'Twee eenheden trombocyten na de bypass. Protamine volledig gegeven.',
            'echo': 'Klepprothese goed, geen lekkage langs de klep; linkerkamer licht verminderd.',
            'particulars': 'Diffuus bloedverlies na de bypass, afgenomen na de trombocyten. Pericard open gelaten.',
            'transfer': ADULT_TRANSFER,
        },
        'clues': [
            {'text': 'Diffuus bloedverlies na de bypass, afgenomen na de trombocyten.', 'why': 'Er was een neiging tot bloeden: drains die daarna plots stoppen, kunnen verstopt zijn in plaats van droog.'},
            {'text': 'clopidogrel (vijf dagen voor de operatie gestopt)', 'why': 'Een plaatjesremmer kort voor de operatie verhoogt de kans op een nabloeding.'},
        ],
        'access': adult_access('v. subclavia links', pac=True),
        'pump_lumens': ADULT_PUMPS,
    },
    'V3': {
        'handover': {'form': 'telefoon', 'reason': [
            {'text': 'de MAP sinds de overname laag blijft, nu {map}, terwijl de noradrenaline al loopt.', 'when': [{'variable': 'map', 'op': '<', 'value': 80}]},
            {'text': 'De CVD is {cvp}.'},
        ], 'question': 'Wil je komen kijken en een ondergrens voor de MAP afspreken?'},
        'history': {
            'conditions': ['Mitralisklepinsufficiëntie, ernstig', 'Tweevatslijden', 'Hypertensie'],
            'medication': ['lisinopril (ACE-remmer), tot de dag van de operatie', 'amlodipine', 'acetylsalicylzuur', 'simvastatine'],
            'allergies': ['geen bekende allergieën'],
            'function': 'Goede linkerkamerfunctie; zelfstandig.',
        },
        'or_report': {
            'procedure': 'Mitralisklepplastiek met ring en CABG ×2.',
            'times': 'Bypasstijd 190 min, afklemtijd 140 min.',
            'weaning': 'Van de bypass met noradrenaline; de dosis moest na de bypass enkele keren omhoog.',
            'blood': 'Eén eenheid erytrocyten tijdens de bypass. Protamine volledig gegeven.',
            'echo': 'Geen restlekkage van de mitralisklep; goede functie van beide kamers.',
            'particulars': 'Lange bypasstijd. Patiënt voelde aan het eind warm en goed doorbloed aan.',
            'transfer': ADULT_TRANSFER,
        },
        'clues': [
            {'text': 'lisinopril (ACE-remmer), tot de dag van de operatie', 'why': 'Een ACE-remmer tot de operatie maakt een lage vaatweerstand na de bypass waarschijnlijker.'},
            {'text': 'Bypasstijd 190 min, afklemtijd 140 min.', 'why': 'Een lange bypass geeft vaker een ontstekingsreactie met lage vaatweerstand.'},
        ],
        'access': adult_access('v. jugularis interna rechts'),
        'pump_lumens': ADULT_PUMPS,
    },
    'V4': {
        'handover': {'form': 'telefoon', 'reason': [
            {'text': 'de patiënt net is overgenomen na een moeizame ingreep en ze de opname met je wil doorlopen.'},
            {'text': 'De MAP is {map}, de CVD {cvp} en de PAP {pap}.'},
        ], 'question': 'Kun je nu komen voor de opname, en zeggen welke onderzoeken je erbij wilt?'},
        'history': {
            'conditions': ['Aortaklepstenose, ernstig', 'Eénvatslijden', 'Hartfalen, NYHA III'],
            'medication': ['furosemide', 'spironolacton', 'metoprolol', 'acetylsalicylzuur'],
            'allergies': ['jodiumhoudend contrast (benauwdheid)'],
            'function': 'Linkerkamerfunctie verminderd (ejectiefractie 35 %); kortademig bij lichte inspanning.',
        },
        'or_report': {
            'procedure': 'Aortaklepvervanging met een mechanische klep en CABG ×1 (veneuze graft op de RCA).',
            'times': 'Pomptijd 170 min, afklemtijd 135 min.',
            'weaning': 'Tweede poging nodig om van de bypass te komen; daarna met lage dosis noradrenaline.',
            'blood': 'Geen donorbloed. Protamine volledig gegeven.',
            'echo': 'Klepprothese goed; linkerkamer aan het eind matig, slechter dan vóór de ingreep.',
            'particulars': 'Lange afklemtijd. Koude extremiteiten bij vertrek van de OK.',
            'transfer': ADULT_TRANSFER,
        },
        'clues': [
            {'text': 'Tweede poging nodig om van de bypass te komen; daarna met lage dosis noradrenaline.', 'why': 'Moeizaam afgaan van de bypass wijst op een hart dat na de afklemtijd zwakker pompt.'},
            {'text': 'Klepprothese goed; linkerkamer aan het eind matig, slechter dan vóór de ingreep.', 'why': 'De echo liet al een verminderde pompfunctie zien; die kan de eerste uren verder dalen.'},
        ],
        'access': adult_access('v. subclavia links', pac=True),
        'pump_lumens': ADULT_PUMPS,
    },
    'V5': {
        'handover': {'form': 'aan_bed', 'reason': [
            {'text': 'dat ze je de patiënt overdraagt nu je bij je avondronde langs bed komt.'},
            {'text': 'Dag 1; de ontwenning van de ventilator gaat traag.'},
        ], 'question': 'Wil je afspreken hoe we vannacht verder ontwennen?'},
        'history': {
            'conditions': ['Mitralisklepinsufficiëntie, ernstig', 'Hypertensie', 'COPD GOLD 2'],
            'medication': ['enalapril', 'metoprolol, op de dag van de operatie niet gegeven', 'tiotropium (inhalatie)'],
            'allergies': ['geen bekende allergieën'],
            'function': 'Linkerkamerfunctie licht verminderd (ejectiefractie 40 %); vergrote linkerboezem.',
        },
        'or_report': {
            'procedure': 'Mitralisklepvervanging met een biologische klep.',
            'times': 'Pomptijd 120 min, afklemtijd 90 min.',
            'weaning': 'Vlot van de bypass in sinusritme, met lage dosis noradrenaline.',
            'blood': 'Geen donorbloed. Protamine volledig gegeven.',
            'echo': 'Klepprothese goed; vergrote linkerboezem.',
            'particulars': 'Kaliumgehalte aan het eind aan de lage kant, aangevuld.',
            'transfer': ADULT_TRANSFER,
        },
        'clues': [
            {'text': 'metoprolol, op de dag van de operatie niet gegeven', 'why': 'Een bètablokker die wegvalt na de operatie maakt een snelle ritmestoornis waarschijnlijker.'},
            {'text': 'Klepprothese goed; vergrote linkerboezem.', 'why': 'Een grote linkerboezem na mitralischirurgie is een bekende voedingsbodem voor een snel onregelmatig ritme.'},
        ],
        'access': adult_access('v. jugularis interna rechts'),
        'pump_lumens': ADULT_PUMPS,
    },
    'V6': {
        'handover': {'form': 'telefoon', 'reason': [
            {'text': 'de patiënt twee uur geleden is geëxtubeerd en ze wil dat je hem voor de nacht beoordeelt.'},
            {'text': 'De saturatie is {spo2} % op de neusbril.'},
        ], 'question': 'Wil je langskomen om te kijken of hij zo de nacht in kan?'},
        'history': {
            'conditions': ['Drievatslijden', 'Obesitas (BMI 32)', 'Obstructief slaapapneusyndroom, met CPAP thuis'],
            'medication': ['acetylsalicylzuur', 'metoprolol', 'atorvastatine', 'CPAP-apparaat voor de nacht'],
            'allergies': ['geen bekende allergieën'],
            'function': 'Goede linkerkamerfunctie; rookt niet meer sinds vijf jaar.',
        },
        'or_report': {
            'procedure': 'CABG ×3 (LIMA op LAD, veneuze grafts op RCA en circumflexus).',
            'times': 'Pomptijd 100 min, afklemtijd 75 min.',
            'weaning': 'Vlot van de bypass zonder ondersteuning.',
            'blood': 'Geen donorbloed. Protamine volledig gegeven.',
            'echo': 'Goede functie van beide kamers.',
            'particulars': 'Linkerpleura geopend bij het vrijleggen van de LIMA. Moeizame intubatie bij de inleiding.',
            'transfer': 'Op de IC geëxtubeerd na een korte beademingsperiode; bij de start van je dienst {vent}. Temperatuur nu {temp} °C, drains {drain} mL/u, onderhoud {maint}. Pijnstilling met morfine op verzoek. Epicardiale pacedraden atriaal en ventriculair, pacemaker niet aangesloten.',
        },
        'clues': [
            {'text': 'Obstructief slaapapneusyndroom, met CPAP thuis', 'why': 'Thuis al positieve druk nodig voor de nacht: na de operatie zakken longdelen bij hem sneller in.'},
            {'text': 'Linkerpleura geopend bij het vrijleggen van de LIMA.', 'why': 'Na het openen van de pleura en met pijn bij doorzuchten wordt de linkeronderkwab slecht geventileerd.'},
        ],
        'access': [x for x in adult_access('v. jugularis interna rechts', tube=False)],
        'pump_lumens': {'onderhoud': 'piv1/enkel'},
    },
    'V7': {
        'handover': {'form': 'telefoon', 'reason': [
            {'text': 'de drains sinds aankomst flink blijven lopen: nu {drain} mL per uur.', 'when': [{'variable': 'drainRate', 'op': '>', 'value': 150}]},
            {'text': 'De MAP is {map}, de CVD {cvp}.'},
        ], 'question': 'Wil je komen, en moet ik iets klaarzetten?'},
        'history': {
            'conditions': ['Gedegenereerde biologische aortaklep (geplaatst 2014)', 'Verwijde aorta ascendens', 'Lichte leverfunctiestoornis'],
            'medication': ['acenocoumarol (vijf dagen voor de operatie gestopt, overbrugd met heparine)', 'metoprolol', 'pantoprazol'],
            'allergies': ['geen bekende allergieën'],
            'function': 'Goede linkerkamerfunctie; zelfstandig.',
        },
        'or_report': {
            'procedure': 'Redo-sternotomie, vervanging van de aortaklep en van de aorta ascendens met een vaatprothese.',
            'times': 'Pomptijd 240 min, afklemtijd 165 min.',
            'weaning': 'Van de bypass met lage dosis noradrenaline.',
            'blood': 'Vier eenheden erytrocyten, twee eenheden plasma en één eenheid trombocyten. Protamine gegeven; op de OK geen nieuwe stollingstest.',
            'echo': 'Klepprothese goed, goede functie van beide kamers.',
            'particulars': 'Na protamine bleef het diffuus bloeden; twee keer nagekeken zonder chirurgische bron. Veel kristalloïd tijdens de lange ingreep.',
            'transfer': 'Bij de start van je dienst lopen {dose:noradrenaline} en {dose:propofol}; {vent}. Temperatuur nu {temp} °C, drains {drain} mL/u, onderhoud {maint}. Epicardiale pacedraden atriaal en ventriculair, pacemaker niet aangesloten.',
        },
        'clues': [
            {'text': 'Protamine gegeven; op de OK geen nieuwe stollingstest.', 'why': 'Of de heparine helemaal is opgeheven, is niet gecontroleerd.'},
            {'text': 'Veel kristalloïd tijdens de lange ingreep.', 'why': 'Verdunning en een lange pomptijd verlagen stollingsfactoren, fibrinogeen en plaatjes.'},
        ],
        'access': adult_access('v. subclavia links', pac=True, piv2=True),
        'pump_lumens': ADULT_PUMPS,
    },
    'V8': {
        'handover': {'form': 'aan_bed', 'reason': [
            {'text': 'dat ze je de patiënt overdraagt bij je ronde, zes uur na de operatie.'},
            {'text': 'De MAP is {map}, de hartfrequentie {hr}.'},
        ], 'question': 'Wil je zeggen of je nog iets extra wilt laten controleren?'},
        'history': {
            'conditions': ['Drievatslijden', 'Myocardinfarct (2023)', 'Diabetes mellitus type 2, met insuline'],
            'medication': ['acetylsalicylzuur', 'metoprolol', 'atorvastatine', 'insuline', 'furosemide'],
            'allergies': ['geen bekende allergieën'],
            'function': 'Linkerkamerfunctie matig verminderd na het infarct.',
        },
        'or_report': {
            'procedure': 'CABG ×3 (LIMA op LAD, veneuze grafts op RCA en circumflexus).',
            'times': 'Pomptijd 110 min, afklemtijd 85 min.',
            'weaning': 'Van de bypass met lage dosis noradrenaline; één keer kort een snel ritme bij het loskomen, vanzelf over.',
            'blood': 'Geen donorbloed. Protamine volledig gegeven.',
            'echo': 'Linkerkamer matig verminderd, zoals vóór de operatie.',
            'particulars': 'Kalium en magnesium aan het eind aan de lage kant, deels aangevuld.',
            'transfer': ADULT_TRANSFER,
        },
        'clues': [
            {'text': 'Kalium en magnesium aan het eind aan de lage kant, deels aangevuld.', 'why': 'Lage elektrolyten en een litteken van een infarct maken een gevaarlijke kamerritmestoornis waarschijnlijker.'},
            {'text': 'Myocardinfarct (2023)', 'why': 'Een oud infarct is een bron van kamerritmestoornissen.'},
        ],
        'access': adult_access('v. jugularis interna rechts'),
        'pump_lumens': ADULT_PUMPS,
    },
    'K1': {
        'handover': {'form': 'aan_bed', 'reason': [
            {'text': 'dat ze je het kind overdraagt nu je bij je ronde langskomt.'},
            {'text': 'Ze gaat de tube zo uitzuigen.'},
        ], 'question': 'Wil je dat ik vóór het uitzuigen nog iets geef?'},
        'history': {
            'conditions': ['Groot perimembraneus VSD', 'Groeiachterstand (gewicht onder de derde percentiel)', 'Trisomie 21'],
            'medication': ['furosemide', 'spironolacton', 'ijzerdruppels'],
            'allergies': ['geen bekende allergieën'],
            'function': 'Voor de operatie snel moe bij het drinken; sondevoeding aanvullend.',
        },
        'or_report': {
            'procedure': 'Patchsluiting van het VSD via het rechteratrium.',
            'times': 'Pomptijd 85 min, afklemtijd 55 min.',
            'weaning': 'Van de bypass met milrinon; in het begin hoge druk in de longslagader, daarna gezakt.',
            'blood': 'Bypass gevuld met erytrocyten; na de bypass plasma. Protamine volledig gegeven.',
            'echo': 'Geen restshunt; rechterkamer goed, geschatte druk in de longslagader halfsysteem.',
            'particulars': 'Bij elke prikkel op de OK steeg de druk in de longslagader kort. Transthoracale PA-lijn geplaatst voor de bewaking.',
            'transfer': 'Bij de start van je dienst lopen {dose:milrinon}, {dose:midazolam} en {dose:morfine}; {vent}. Temperatuur nu {temp} °C, drains {drain} mL/u, onderhoud {maint}. Epicardiale pacedraden atriaal en ventriculair, pacemaker niet aangesloten. iNO staat klaar bij de ventilator.',
        },
        'clues': [
            {'text': 'Bij elke prikkel op de OK steeg de druk in de longslagader kort.', 'why': 'De longvaten reageren sterk op prikkels zoals uitzuigen: een reden om de sedatie te verdiepen vóór zo’n prikkel.'},
            {'text': 'Trisomie 21', 'why': 'Kinderen met trisomie 21 hebben vaker reactieve longvaten.'},
        ],
        'access': [
            {'id': 'art', 'kind': 'arterielijn', 'site': 'a. femoralis rechts', 'lumens': []},
            {'id': 'cvc', 'kind': 'cvc', 'site': 'v. femoralis links (lies)', 'lumens': ['distaal', 'mediaal', 'proximaal']},
            {'id': 'pac', 'kind': 'pac', 'site': 'transthoracaal', 'lumens': []},
            {'id': 'piv1', 'kind': 'perifeer_infuus', 'site': 'hand links', 'lumens': ['enkel']},
            {'id': 'pacing', 'kind': 'pacedraden', 'site': 'epicardiaal, atriaal en ventriculair', 'lumens': []},
            {'id': 'drain_med', 'kind': 'drain', 'site': 'mediastinaal', 'lumens': []},
            {'id': 'tube', 'kind': 'tube', 'site': 'nasaal', 'lumens': []},
            {'id': 'kath', 'kind': 'katheter', 'site': 'blaas', 'lumens': []},
        ],
        'pump_lumens': {'milrinon': 'cvc/distaal', 'midazolam': 'cvc/mediaal', 'morfine': 'cvc/proximaal', 'onderhoud': 'piv1/enkel'},
    },
    'K6': {
        'handover': {'form': 'aan_bed', 'reason': [
            {'text': 'dat ze je het kind overdraagt bij je ronde, vier uur na de operatie.'},
        ], 'question': 'Wil je het beleid voor de komende uren met me doornemen?'},
        'history': {
            'conditions': ['Perimembraneus VSD met overcirculatie', 'Hartfalen, met sondevoeding'],
            'medication': ['furosemide', 'captopril'],
            'allergies': ['geen bekende allergieën'],
            'function': 'Voor de operatie snel moe en zweterig bij het drinken.',
        },
        'or_report': {
            'procedure': 'Sluiting van het VSD met een patch via het rechteratrium.',
            'times': 'Pomptijd 80 min, afklemtijd 50 min.',
            'weaning': 'Van de bypass met milrinon en lage dosis adrenaline. Kort een trage, wisselende geleiding bij het loskomen, vanzelf hersteld.',
            'blood': 'Bypass gevuld met erytrocyten. Protamine volledig gegeven.',
            'echo': 'Geen restshunt; goede functie van beide kamers.',
            'particulars': 'Hechtingen van de patch dicht bij de rand van het defect, onder de tricuspidalisklep.',
            'transfer': 'Bij de start van je dienst lopen {dose:milrinon}, {dose:adrenaline} en {dose:morfine}; {vent}. Temperatuur nu {temp} °C, drains {drain} mL/u, onderhoud {maint}. Epicardiale pacedraden atriaal en ventriculair; de pacemaker is aangesloten en staat stand-by.',
        },
        'clues': [
            {'text': 'Kort een trage, wisselende geleiding bij het loskomen, vanzelf hersteld.', 'why': 'Een geleidingsstoornis die op de OK al even optrad, kan op de IC terugkomen.'},
            {'text': 'Hechtingen van de patch dicht bij de rand van het defect, onder de tricuspidalisklep.', 'why': 'Daar loopt de geleidingsbundel: zwelling rond de hechtingen kan de geleiding onderbreken.'},
        ],
        'access': [
            {'id': 'art', 'kind': 'arterielijn', 'site': 'a. radialis links', 'lumens': []},
            {'id': 'cvc', 'kind': 'cvc', 'site': 'v. jugularis interna rechts', 'lumens': ['distaal', 'mediaal', 'proximaal']},
            {'id': 'piv1', 'kind': 'perifeer_infuus', 'site': 'voet links', 'lumens': ['enkel']},
            {'id': 'pacing', 'kind': 'pacedraden', 'site': 'epicardiaal, atriaal en ventriculair', 'lumens': []},
            {'id': 'drain_med', 'kind': 'drain', 'site': 'mediastinaal', 'lumens': []},
            {'id': 'tube', 'kind': 'tube', 'site': 'nasaal', 'lumens': []},
            {'id': 'kath', 'kind': 'katheter', 'site': 'blaas', 'lumens': []},
        ],
        'pump_lumens': {'milrinon': 'cvc/distaal', 'adrenaline': 'cvc/mediaal', 'morfine': 'cvc/proximaal', 'onderhoud': 'piv1/enkel'},
    },
    'K7': {
        'handover': {'form': 'aan_bed', 'reason': [
            {'text': 'dat ze je het kind overdraagt bij je ronde, drie uur na de operatie.'},
            {'text': 'Sinds de operatie is de temperatuur opgelopen; nu {temp} °C.', 'when': [{'variable': 'temp', 'op': '>=', 'value': 37.5}]},
        ], 'question': 'Wil je dat ik iets aan de temperatuur doe?'},
        'history': {
            'conditions': ['Tetralogie van Fallot', 'Hypoxemische aanvallen bij huilen'],
            'medication': ['propranolol'],
            'allergies': ['geen bekende allergieën'],
            'function': 'Voor de operatie saturatie rond 80 %; groeit langs de onderste lijn.',
        },
        'or_report': {
            'procedure': 'Correctie: VSD-patch, resectie van het infundibulum en een transannulaire patch.',
            'times': 'Pomptijd 130 min, afklemtijd 90 min.',
            'weaning': 'Van de bypass met adrenaline en milrinon; de adrenaline moest daarna omhoog.',
            'blood': 'Bypass gevuld met erytrocyten; na de bypass plasma en trombocyten. Protamine volledig gegeven.',
            'echo': 'Geen restshunt, vrije uitstroom naar de longen, lekkage van de pulmonalisklep zoals te verwachten.',
            'particulars': 'Uitgebreide resectie van spier rond de uitstroom van de rechterkamer. Temperatuur liep aan het eind al op.',
            'transfer': 'Bij de start van je dienst lopen {dose:adrenaline}, {dose:milrinon} en {dose:morfine}; {vent}. Temperatuur nu {temp} °C, drains {drain} mL/u, onderhoud {maint}. Epicardiale pacedraden atriaal en ventriculair, pacemaker niet aangesloten.',
        },
        'clues': [
            {'text': 'Uitgebreide resectie van spier rond de uitstroom van de rechterkamer.', 'why': 'Bewerking dicht bij de AV-knoop prikkelt het weefsel rond de knoop.'},
            {'text': 'Van de bypass met adrenaline en milrinon; de adrenaline moest daarna omhoog.', 'why': 'Catecholamines en koorts stimuleren een snel ritme vanuit de AV-knoop.'},
        ],
        'access': [
            {'id': 'art', 'kind': 'arterielijn', 'site': 'a. radialis rechts', 'lumens': []},
            {'id': 'cvc', 'kind': 'cvc', 'site': 'v. femoralis rechts (lies)', 'lumens': ['distaal', 'mediaal', 'proximaal']},
            {'id': 'piv1', 'kind': 'perifeer_infuus', 'site': 'hand links', 'lumens': ['enkel']},
            {'id': 'pacing', 'kind': 'pacedraden', 'site': 'epicardiaal, atriaal en ventriculair', 'lumens': []},
            {'id': 'drain_med', 'kind': 'drain', 'site': 'mediastinaal', 'lumens': []},
            {'id': 'tube', 'kind': 'tube', 'site': 'nasaal', 'lumens': []},
            {'id': 'kath', 'kind': 'katheter', 'site': 'blaas', 'lumens': []},
        ],
        'pump_lumens': {'adrenaline': 'cvc/distaal', 'milrinon': 'cvc/mediaal', 'morfine': 'cvc/proximaal', 'onderhoud': 'piv1/enkel'},
    },
}

KEYS = ['handover', 'history', 'or_report', 'clues', 'access', 'pump_lumens']

for cid, add in CASES.items():
    path = Path('content/scenarios') / f'{cid}.json'
    s = json.loads(path.read_text())
    out = {}
    for k, v in s.items():
        if k in KEYS:
            continue
        out[k] = v
        if k == 'patient':
            for kk in KEYS:
                out[kk] = add[kk]
    path.write_text(json.dumps(out, indent=2, ensure_ascii=False) + '\n')
    print(cid, 'geschreven')
