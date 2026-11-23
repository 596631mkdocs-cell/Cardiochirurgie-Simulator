"""Authoring helper for the run-2 ICU scenarios (writes content/scenarios/*.json).

The JSON files are the source of truth; this script only exists to write them consistently.
All clinical numbers are placeholders for expert review (validation_status = placeholder).
"""
import json
import pathlib

OUT = pathlib.Path(__file__).resolve().parents[2] / 'content' / 'scenarios'
TODAY = '2026-11-22'


def C(v, op, val):
    return {'variable': v, 'op': op, 'value': val}


def P(target, value, ramp=0):
    return {'type': 'perturb', 'target': target, 'value': value, 'rampS': ramp}


def W(start, end, late=None):
    w = {'start_s': start, 'end_s': end}
    if late is not None:
        w['late_end_s'] = late
    return w


CALL_SUPERVISOR_ADULT = 'Intensivist (supervisor)'
REVIEW = {'author': 'Claude (bouwer, concept)', 'reviewer': None, 'date': TODAY, 'validation_status': 'placeholder'}
ADULT_INF = ['noradrenaline', 'adrenaline', 'vasopressine', 'dobutamine', 'milrinon', 'nitroglycerine', 'propofol', 'midazolam', 'morfine']
CHILD_INF = ['noradrenaline', 'adrenaline', 'milrinon', 'dobutamine', 'propofol', 'midazolam', 'morfine', 'ino']
ALL_TESTS = ['abg', 'vbg', 'co', 'echo', 'cxr', 'exam', 'coag', 'ecg']


def base(**kw):
    s = {
        'version': '0.2.0', 'language': 'nl', 'module': 'icu', 'layer': 'L5',
        'variability': {'seed': kw.pop('seed'), 'sample': []},
        'findings_hints': {}, 'references': [],
    }
    s.update(kw)
    return s


def write(s):
    (OUT / f"{s['id']}.json").write_text(json.dumps(s, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


# ---------------------------------------------------------------------------------------------
V2 = base(
    id='V2', seed=2207, title='Tamponade na hartchirurgie',
    population_profile={'population': 'volwassene', 'parameter_overrides': {'peri.vref_ml_kg': 1.4}},
    difficulty={'level': 'gevorderd', 'parameters': {}},
    levels=['co-assistent', 'aios', 'specialist'],
    learning_objectives=[
        'Een postoperatieve tamponade herkennen: drains die plots stoppen, stijgende CVD, dalende MAP en output, tachycardie en minder urine.',
        'Gericht diagnosticeren met echo, en de behandeling niet laten wachten op een klassiek beeld (na hartchirurgie kan de tamponade lokaal zijn).',
        'Overbruggen met volume en de chirurg direct inschakelen: re-exploratie op tijd.',
        'Weten wanneer een resternotomie op de IC nodig is (dreigende of actuele circulatiestilstand) en waarom een diureticum of vaatverwijder hier schaadt.',
    ],
    patient={
        'label': 'Virtuele patiënt V2', 'bed': 'bed 3', 'age_text': '71 jaar', 'age_years': 71, 'weight_kg': 78, 'height_cm': 172,
        'diagnosis': 'Aortaklepstenose en hoofdstamstenose', 'procedure': 'Aortaklepvervanging + CABG ×2, dag 0',
        'story': 'Vier uur na terugkomst van de OK. De eerste twee uur liepen de drains 150–200 mL/u, daarna steeds minder; het afgelopen halfuur vrijwel niets. Beademd en gesedeerd met propofol, lage dosis noradrenaline. Epicardiale pacedraden in situ.',
        'shift': 'Avonddienst', 'clock_start': '21:15',
        'baseline': {'hemo.hr0': 92, 'hemo.map0': 72, 'hemo.sbp0': 104, 'hemo.cvp0': 10, 'hemo.ci0': 2.4, 'hemo.lap0': 12, 'hemo.mpap0': 22, 'hemo.spap0': 32, 'o2.hb0': 9.6, 'o2.shunt_base': 0.12, 'o2.vo2_per_kg': 3.2},
        'initial': {
            'infusions': {'noradrenaline': 0.08, 'propofol': 2},
            'ventilation': {'mode': 'mechanical', 'fio2': 0.4, 'peep': 5, 'rr': 14, 'vtMl': 470},
            'lactate': 2.0, 'sbe': -2, 'temperature': 36.4, 'drainMlH': 10, 'maintenanceMlH': 70,
            'pacingWires': True, 'sternotomy': True, 'pericardialMl': 170,
            'coag': {'heparin': 0.05, 'fib': 2.2, 'plt': 140, 'factor': 0.85},
        },
    },
    monitor={'channels': ['ecg', 'abp', 'cvp', 'pap', 'pleth', 'co2', 'temp']},
    timeline=[
        {'id': 'bloeding', 't_s': 1, 'label': 'Bloeding in het pericard bij verstopte drains', 'log': '', 'actions': [P('bleed_ml_h', 400), P('drain_patency', 0.03)]},
        {'id': 'stolsels', 't_s': 30, 'label': 'Drains productie vrijwel nul', 'log': 'De verpleegkundige: "De drains lopen al een halfuur bijna niet meer. Er zitten stolsels in de slangen."', 'actions': []},
        {'id': 'oligurie', 't_s': 420, 'label': 'Weinig urine', 'log': 'De verpleegkundige: "Het afgelopen uur maar 15 mL urine."', 'actions': []},
        {'id': 'bloeding_neemt_toe', 't_s': 900, 'label': 'Toenemend bloedverlies', 'log': '', 'actions': [P('bleed_ml_h', 600, 120)], 'when': [C('map', '<', 55)]},
    ],
    available_actions={
        'fluids': ['kristalloid', 'colloid', 'ery', 'ffp', 'plt'], 'infusions': ADULT_INF,
        'boluses': ['fentanyl', 'furosemide', 'calcium', 'protamine', 'tranexaminezuur', 'fibrinogeen', 'adrenaline_bolus', 'amiodaron'],
        'tests': ALL_TESTS, 'ventilation': True, 'o2_devices': [],
        'procedures': ['drain_strip', 'reexploration', 'resternotomy', 'pacing'],
        'calls': [
            {'id': 'supervisor', 'label': CALL_SUPERVISOR_ADULT, 'delay_s': 120, 'response': 'Stijgende CVD met dalende MAP en stille drains na hartchirurgie: denk aan tamponade. Laat een echo maken, geef volume als brug en bel direct de chirurg.'},
            {'id': 'chirurg', 'label': 'Cardiothoracaal chirurg', 'delay_s': 180, 'response': 'Ik kom. Bereid de patiënt voor op re-exploratie; de OK wordt klaargezet. Als hij een circulatiestilstand krijgt of de druk niet meer houdt: resternotomie hier op de IC, de set ligt klaar.'},
        ],
        'decisions': [],
    },
    hints=[
        {'t_s': 60, 'text': 'Kijk naar de drains én naar de trend van CVD en MAP samen. Wat past bij een stijgende CVD met een dalende bloeddruk na hartchirurgie?'},
        {'t_s': 240, 'text': 'Een echo laat zien of er vocht of stolsel rond het hart zit. Overleg met je supervisor met SBAR.'},
        {'t_s': 480, 'text': 'Na hartchirurgie is een tamponade een chirurgisch probleem: de chirurg moet het weten.'},
    ],
    expected_actions=[
        {'id': 'sbar', 'label': 'Hulp vragen met een volledige SBAR', 'match': [{'type': 'call', 'sbar_complete': True}], 'window': W(0, 300, 480), 'weight': 2, 'levels': ['co-assistent'], 'rationale': 'Een snel en volledig overdrachtsgesprek brengt de juiste hulp op tijd.'},
        {'id': 'echo', 'label': 'Echo van het hart', 'match': [{'type': 'lab_request', 'test': ['echo']}], 'window': W(0, 360, 600), 'weight': 2, 'rationale': 'Een echo toont vocht of stolsel rond het hart en compressie van de rechterboezem en -kamer.'},
        {'id': 'chirurg', 'label': 'De chirurg inschakelen', 'match': [{'type': 'call', 'who': ['chirurg']}], 'window': W(0, 360, 600), 'weight': 3, 'levels': ['aios', 'specialist'], 'rationale': 'Een postoperatieve tamponade vraagt een chirurgische oplossing; vroege re-exploratie (EACTS-PBM 2024).'},
        {'id': 'drains', 'label': 'Drains controleren en vrijmaken', 'match': [{'type': 'drain_strip'}], 'window': W(0, 300, 480), 'weight': 1, 'levels': ['co-assistent', 'aios'], 'rationale': 'Controleer de drains en maak ze vrij volgens lokaal protocol. Dat wint soms tijd, maar lost een tamponade zelden op.'},
        {'id': 'volume', 'label': 'Volume als brug (≥ 3 mL/kg)', 'match': [{'type': 'fluid_bolus', 'fluid': ['kristalloid', 'colloid', 'ery'], 'min_volume_ml_kg': 3}], 'window': W(0, 480, 720), 'weight': 1.5, 'levels': ['aios', 'specialist'], 'rationale': 'Volume houdt de vullingsdruk boven de pericarddruk tot het hart ontlast is.'},
        {'id': 'heroperatie', 'label': 'Re-exploratie (of resternotomie bij dreigende stilstand)', 'match': [{'type': 'reexploration'}, {'type': 'resternotomy'}], 'window': W(0, 600, 900), 'weight': 3, 'levels': ['aios', 'specialist'], 'rationale': 'Ontlasten is de behandeling; bij tekenen van tamponade vroeg re-exploreren (EACTS-PBM 2024).'},
        {'id': 'stolling', 'label': 'Stolling en Hb controleren', 'match': [{'type': 'lab_request', 'test': ['coag', 'abg']}], 'window': W(0, 600, 900), 'weight': 1, 'levels': ['aios', 'specialist'], 'rationale': 'Het bloedverlies loopt door: Hb en stolling sturen de bloedproducten.'},
    ],
    harmful_actions=[
        {'id': 'diureticum_bij_tamponade', 'label': 'Diureticum bij hoge CVD door tamponade', 'match': [{'type': 'drug_bolus', 'drug': ['furosemide']}], 'weight': 2, 'rationale': 'De hoge CVD komt door druk van buitenaf, niet door overvulling.', 'consequence': 'Het circulerend volume daalt; de vulling van het hart neemt verder af.'},
        {'id': 'vaatverwijder', 'label': 'Vaatverwijder bij tamponade', 'match': [{'type': 'infusion_set', 'drug': ['nitroglycerine'], 'min_dose': 0.1}], 'weight': 1.5, 'rationale': 'Nitroglycerine verlaagt de veneuze terugstroom terwijl het hart al slecht vult.', 'consequence': 'Slagvolume en MAP dalen.'},
        {'id': 'alleen_vasopressor', 'label': 'Vasopressor ophogen zonder chirurg of ontlasting', 'match': [{'type': 'infusion_set', 'drug': ['noradrenaline'], 'min_dose': 0.25, 'without_prior': [{'type': 'call', 'who': ['chirurg']}, {'type': 'reexploration'}, {'type': 'resternotomy'}]}], 'weight': 1.5, 'rationale': 'Een vasopressor koopt hooguit kort tijd; het probleem is de vulling van het hart.', 'consequence': 'De MAP stijgt kort, de output niet; de tijd tot ontlasting verstrijkt.'},
    ],
    end_conditions={
        'stabilized': {'all': [C('map', '>=', 65), C('hr', '<=', 110), C('pPeri', '<=', 2)], 'hold_s': 180, 'not_before_s': 600},
        'deteriorated': {'any': [], 'hold_s': 60}, 'time_limit_s': 2100,
    },
    known_limitations=[
        'Het pericard is één compartiment met een exponentiële druk-volumerelatie; een lokale tamponade (alleen de rechterboezem) wordt niet apart gemodelleerd.',
        'Drains vrijmaken ("strippen") is in het model een tijdelijke verbetering van de doorgankelijkheid; het nut ervan is in de praktijk omstreden en het lokale protocol beslist.',
        'Pulsus paradoxus en ademvariatie worden niet uit de mechanica berekend; de golfvormen zijn synthetisch.',
        'De OK-fase van de re-exploratie (transport, openen, bloeding stoppen) is samengevat in twee tijdstippen uit het register.',
    ],
    debrief={
        'summary': 'Na een AVR met CABG blijft het bloeden, maar de drains zijn verstopt: het bloed verzamelt zich in het pericard. Zodra de pericarddruk de vullingsdruk nadert, vult het hart slecht: de CVD stijgt, slagvolume en MAP dalen en de baroreflex geeft tachycardie. Volume overbrugt kort; ontlasten (re-exploratie, of resternotomie bij een stilstand) is de behandeling.',
        'learning_points': [
            'Stille drains na een periode van bloeden betekenen niet dat het bloeden gestopt is.',
            'Stijgende CVD met dalende MAP en output na hartchirurgie: tamponade tot het tegendeel bewezen is.',
            'Echo helpt, maar sluit een lokale tamponade niet uit; de kliniek beslist.',
            'Volume is een brug, geen oplossing. Diuretica en vaatverwijders verslechteren de vulling.',
            'Bij een stilstand na hartchirurgie: resternotomie binnen 5 minuten (ERC-SC 2025).',
        ],
        'events': [
            {'ref': 'bloeding', 'text': 'Vanaf hier verzamelt het bloed zich in het pericard. De pericarddruk stijgt eerst langzaam, daarna steeds sneller (steile druk-volumecurve).'},
            {'ref': 'bloeding_neemt_toe', 'text': 'Zonder ontlasting en met een dalende druk neemt het bloedverlies toe.'},
        ],
    },
    clinical_review={**REVIEW, 'sources': ['EACTS-PBM 2024', 'ERC-SC 2025']},
)

# ---------------------------------------------------------------------------------------------
V5 = base(
    id='V5', seed=5519, title='Boezemfibrilleren met hypotensie na klepchirurgie',
    population_profile={'population': 'volwassene', 'parameter_overrides': {'hemo.tau_fill': 0.14, 'rhythm.atrial_kick': 0.25}},
    difficulty={'level': 'basis', 'parameters': {}},
    levels=['co-assistent', 'aios', 'specialist'],
    learning_objectives=[
        'Postoperatief boezemfibrilleren met een snelle ventrikelvolgfrequentie herkennen en de hemodynamische gevolgen inschatten.',
        'Bij instabiliteit kiezen voor een gesynchroniseerde elektrische cardioversie (ESC-AF 2024, ERC-ALS 2025).',
        'Weten waarom een niet-gesynchroniseerde schok en een bètablokker bij hypotensie hier schaden.',
        'Na herstel van het sinusritme het recidiefrisico beperken (amiodaron) en oorzaken nagaan.',
    ],
    patient={
        'label': 'Virtuele patiënt V5', 'bed': 'bed 2', 'age_text': '69 jaar', 'age_years': 69, 'weight_kg': 84, 'height_cm': 177,
        'diagnosis': 'Ernstige mitralisklepinsufficiëntie, LVEF 40 %', 'procedure': 'Mitralisklepvervanging, dag 1 (nog beademd, trage ontwenning)',
        'story': 'Dag 1 na een mitralisklepvervanging. Nog beademd vanwege trage ontwenning, gesedeerd met propofol. Tot nu toe sinusritme. Lage dosis noradrenaline. Epicardiale pacedraden in situ.',
        'shift': 'Dagdienst', 'clock_start': '10:40',
        'baseline': {'hemo.hr0': 88, 'hemo.map0': 70, 'hemo.sbp0': 102, 'hemo.cvp0': 10, 'hemo.ci0': 2.3, 'hemo.lap0': 14, 'hemo.mpap0': 26, 'hemo.spap0': 38, 'hemo.beta_lv': 0.9, 'o2.hb0': 10.4, 'o2.shunt_base': 0.12, 'o2.vo2_per_kg': 3.2},
        'initial': {
            'infusions': {'noradrenaline': 0.04, 'propofol': 2},
            'ventilation': {'mode': 'mechanical', 'fio2': 0.35, 'peep': 6, 'rr': 14, 'vtMl': 500},
            'lactate': 1.3, 'sbe': -1, 'temperature': 36.9, 'drainMlH': 20, 'maintenanceMlH': 80,
            'pacingWires': True, 'sternotomy': True,
        },
    },
    monitor={'channels': ['ecg', 'abp', 'cvp', 'pleth', 'co2', 'temp']},
    timeline=[
        {'id': 'af', 't_s': 40, 'label': 'Boezemfibrilleren met snelle volgfrequentie', 'log': 'Monitoralarm: onregelmatige smalle-complexentachycardie rond 175/min.', 'actions': [{'type': 'rhythm', 'kind': 'af', 'rate': 176}]},
        {'id': 'af_sneller', 't_s': 600, 'label': 'De volgfrequentie loopt op', 'log': 'De verpleegkundige: "De frequentie loopt verder op en hij wordt grauw."', 'actions': [{'type': 'rhythm', 'kind': 'af', 'rate': 192}], 'when': [C('map', '<', 66)]},
        {'id': 'af_ischemie', 't_s': 1080, 'label': 'Ischemie bij aanhoudende tachycardie', 'log': 'De verpleegkundige: "Hij is grauw en klam, de druk zakt verder."', 'actions': [P('contractility_mult', 0.55, 300)], 'when': [C('map', '<', 65)]},
        {'id': 'af_decompensatie', 't_s': 1500, 'every_s': 60, 'until_s': 2700, 'once': True, 'label': 'Decompensatie bij aanhoudende lage output', 'log': '', 'actions': [P('contractility_mult', 0.38, 300)], 'when': [C('lactate', '>', 3.2)]},
    ],
    available_actions={
        'fluids': ['kristalloid', 'colloid', 'ery'], 'infusions': ADULT_INF,
        'boluses': ['fentanyl', 'amiodaron', 'metoprolol', 'calcium', 'furosemide', 'adrenaline_bolus'],
        'tests': ALL_TESTS, 'ventilation': True, 'o2_devices': [], 'procedures': ['pacing'],
        'calls': [
            {'id': 'supervisor', 'label': CALL_SUPERVISOR_ADULT, 'delay_s': 120, 'response': 'Snel boezemfibrilleren met een dalende druk, lage output en een stijgend lactaat: dat is instabiel. Gesynchroniseerd cardioverteren; hij is al gesedeerd. Lukt het niet, nog een keer met meer energie. Daarna amiodaron en kijk naar kalium en magnesium.'},
            {'id': 'cardioloog', 'label': 'Cardioloog', 'delay_s': 240, 'response': 'Bij instabiliteit eerst cardioversie. Als het recidiveert: amiodaron. Antistolling bespreken we als het ritme blijft terugkomen.'},
        ],
        'decisions': [],
    },
    hints=[
        {'t_s': 80, 'text': 'Kijk naar het ritme: regelmatig of onregelmatig? Zie je P-toppen? Een 12-afleidingen-ECG helpt.'},
        {'t_s': 200, 'text': 'De bloeddruk zakt door de snelle, onregelmatige hartslag. Overleg met je supervisor met SBAR.'},
    ],
    expected_actions=[
        {'id': 'sbar', 'label': 'Hulp vragen met een volledige SBAR', 'match': [{'type': 'call', 'sbar_complete': True}], 'window': W(0, 240, 420), 'weight': 2, 'levels': ['co-assistent'], 'rationale': 'Herkennen en tijdig de juiste hulp halen is de kern van de eerste minuten.'},
        {'id': 'ecg', 'label': 'Ritme vastleggen (12-afleidingen-ECG)', 'match': [{'type': 'lab_request', 'test': ['ecg']}], 'window': W(0, 300, 600), 'weight': 1, 'rationale': 'Vastleggen en het ritme benoemen: atriumfibrilleren, geen flutter of VT.'},
        {'id': 'cardioversie', 'label': 'Gesynchroniseerde cardioversie', 'match': [{'type': 'defibrillate', 'sync': True, 'min_joules_per_kg': 1.2}], 'window': W(0, 360, 600), 'weight': 3, 'levels': ['aios', 'specialist'], 'rationale': 'Boezemfibrilleren met hemodynamische instabiliteit: elektrische cardioversie (ESC-AF 2024; ERC-ALS 2025).'},
        {'id': 'amiodaron', 'label': 'Amiodaron na herstel of bij recidief', 'match': [{'type': 'drug_bolus', 'drug': ['amiodaron'], 'min_dose': 2}], 'window': W(0, 900, 1200), 'weight': 1.5, 'levels': ['aios', 'specialist'], 'rationale': 'Amiodaron verkleint de kans op recidief en is geschikt bij structurele hartziekte (ESC-AF 2024).'},
        {'id': 'hulp', 'label': 'Supervisor of cardioloog inschakelen', 'match': [{'type': 'call', 'who': ['supervisor', 'cardioloog']}], 'window': W(0, 360, 600), 'weight': 1, 'levels': ['aios'], 'rationale': 'Een instabiele tachycardie meld je; de cardioversie doe je niet alleen.'},
    ],
    harmful_actions=[
        {'id': 'ongesynchroniseerd', 'label': 'Niet-gesynchroniseerde schok op een georganiseerd ritme', 'match': [{'type': 'defibrillate', 'sync': False}], 'weight': 3, 'rationale': 'Een schok die in de kwetsbare fase van de T-top valt, kan ventrikelfibrilleren uitlokken.', 'consequence': 'Kans op ventrikelfibrilleren en een circulatiestilstand.'},
        {'id': 'betablokker_bij_hypotensie', 'label': 'Bètablokker bij hypotensie', 'match': [{'type': 'drug_bolus', 'drug': ['metoprolol']}], 'weight': 2, 'rationale': 'Een bètablokker verlaagt naast de frequentie ook de contractiliteit; bij een MAP onder de 60 is dat onveilig.', 'consequence': 'MAP en output dalen verder.'},
    ],
    end_conditions={
        'stabilized': {'all': [C('map', '>=', 65), C('hr', '<=', 110)], 'hold_s': 180, 'not_before_s': 300},
        'deteriorated': {'any': [], 'hold_s': 60}, 'time_limit_s': 2700,
    },
    known_limitations=[
        'Kalium en magnesium zijn niet gemodelleerd; het advies om ze te controleren staat in de debrief.',
        'Het effect van AF is het verlies van de boezemkick, een kortere vullingstijd en een met de frequentie toenemend polsdeficit; de onregelmatigheid wordt niet slag voor slag berekend.',
        'Deze patiënt heeft een stijve linker kamer (langere vullingstijdconstante en grotere boezemkick in het scenario); daardoor geeft AF hier meer bloeddrukdaling dan bij een gezond hart.',
        'De kans op succes van een cardioversie is een registerwaarde, geen functie van de duur van het AF of de boezemgrootte.',
        'Antistolling en trombo-embolisch risico zijn buiten het model.',
        'Zonder behandeling ontstaat binnen 45 minuten een ernstige laag-outputtoestand (MAP rond 50, lactaat boven 5), maar de patiënt overlijdt in die tijd niet: de diastolische druk blijft door vaatvernauwing behouden en de myocardischemie beperkt. Experts moeten beoordelen of dat beloop klopt.',
    ],
    debrief={
        'summary': 'Op dag 1 na een mitralisklepvervanging ontstaat boezemfibrilleren met een snelle ventrikelvolgfrequentie. Door het wegvallen van de boezemkick en de korte diastole daalt het slagvolume; bij een ventrikel die net geopereerd is daalt de MAP. Een gesynchroniseerde cardioversie herstelt het ritme; amiodaron beperkt het recidief.',
        'learning_points': [
            'Instabiel (lage MAP, ischemie, hartfalen) betekent: elektrisch cardioverteren, gesynchroniseerd.',
            'Controleer dat de synchronisatie aan staat; een niet-gesynchroniseerde schok kan VF uitlokken.',
            'Bètablokkers en andere negatief inotrope middelen niet bij hypotensie.',
            'Zoek uitlokkende factoren: elektrolyten, vullingstoestand, pijn, inotropica.',
        ],
        'events': [
            {'ref': 'af', 'text': 'Vanaf hier geen boezemkick en een snelle volgfrequentie: het slagvolume daalt.'},
            {'ref': 'af_sneller', 'text': 'Zonder behandeling loopt de frequentie op; de diastole wordt korter en de coronaire doorbloeding daalt.'},
        ],
    },
    clinical_review={**REVIEW, 'sources': ['ESC-AF 2024', 'ERC-ALS 2025', 'EACTS-MED 2024']},
)

# ---------------------------------------------------------------------------------------------
V7 = base(
    id='V7', seed=7733, title='Nabloeding met stollingsstoornis',
    population_profile={'population': 'volwassene', 'parameter_overrides': {}},
    difficulty={'level': 'gevorderd', 'parameters': {}},
    levels=['aios', 'specialist'],
    learning_objectives=[
        'Een postoperatieve bloeding met een stollingsstoornis herkennen en onderscheiden van een chirurgische bloeding.',
        'Gericht corrigeren op basis van stollingsonderzoek: rest-heparine (protamine), fibrinogeen, trombocyten (EACTS-PBM 2024).',
        'Restrictief maar tijdig transfunderen; verdunning met grote hoeveelheden kristalloïd vermijden.',
        'Het moment bepalen waarop de chirurg moet re-exploreren.',
    ],
    patient={
        'label': 'Virtuele patiënt V7', 'bed': 'bed 7', 'age_text': '63 jaar', 'age_years': 63, 'weight_kg': 90, 'height_cm': 183,
        'diagnosis': 'Gedegenereerde bioprothese en aneurysma aorta ascendens', 'procedure': 'Redo-AVR met vervanging van de aorta ascendens, dag 0 (pomptijd 240 min)',
        'story': 'Lange pomptijd. Na protamine bleef het diffuus bloeden; op de OK twee keer nagekeken. Bij aankomst op de IC 350 mL in het eerste uur, helderrood. Opwarmend vanaf 35,4 °C. Beademd, propofol, noradrenaline.',
        'shift': 'Nachtdienst', 'clock_start': '00:50',
        'baseline': {'hemo.hr0': 98, 'hemo.map0': 68, 'hemo.sbp0': 98, 'hemo.cvp0': 6, 'hemo.ci0': 2.4, 'hemo.lap0': 9, 'hemo.mpap0': 20, 'hemo.spap0': 28, 'o2.hb0': 8.6, 'o2.shunt_base': 0.12, 'o2.vo2_per_kg': 3.0},
        'initial': {
            'infusions': {'noradrenaline': 0.1, 'propofol': 2},
            'ventilation': {'mode': 'mechanical', 'fio2': 0.4, 'peep': 5, 'rr': 14, 'vtMl': 520},
            'lactate': 2.4, 'sbe': -3, 'temperature': 35.6, 'drainMlH': 0, 'maintenanceMlH': 60,
            'pacingWires': True, 'sternotomy': True,
            'coag': {'heparin': 0.35, 'fib': 1.0, 'plt': 55, 'factor': 0.5},
        },
    },
    monitor={'channels': ['ecg', 'abp', 'cvp', 'pap', 'pleth', 'co2', 'temp']},
    timeline=[
        {'id': 'chirurgisch', 't_s': 1, 'label': 'Bloeding uit naadlijnen en wondvlak', 'log': '', 'actions': [P('bleed_ml_h', 40)]},
        {'id': 'drains', 't_s': 30, 'label': 'Drains lopen hard', 'log': 'De verpleegkundige: "De drains lopen nog steeds flink, helderrood en zonder stolsels."', 'actions': []},
        {'id': 'naadlijn', 't_s': 1200, 'every_s': 60, 'until_s': 2400, 'once': True, 'label': 'Naadlijnbloeding bij aanhoudende stollingsstoornis', 'log': 'De drains lopen ineens veel harder, met stolsels: de stolsels op de naadlijnen houden geen stand.', 'actions': [P('bleed_ml_h', 2200, 120)], 'when': [C('fib', '<', 1.4)]},
    ],
    available_actions={
        'fluids': ['kristalloid', 'colloid', 'ery', 'ffp', 'plt'], 'infusions': ADULT_INF,
        'boluses': ['fentanyl', 'protamine', 'tranexaminezuur', 'fibrinogeen', 'pcc', 'calcium', 'furosemide'],
        'tests': ALL_TESTS, 'ventilation': True, 'o2_devices': [], 'procedures': ['drain_strip', 'reexploration', 'resternotomy', 'cooling', 'pacing'],
        'calls': [
            {'id': 'supervisor', 'label': CALL_SUPERVISOR_ADULT, 'delay_s': 120, 'response': 'Diffuus bloeden na een lange pomptijd: denk aan rest-heparine, laag fibrinogeen en trombocyten. Stuur op het stollingsonderzoek, geef protamine als de ACT verlengd is, en houd hem warm.'},
            {'id': 'chirurg', 'label': 'Cardiothoracaal chirurg', 'delay_s': 180, 'response': 'Corrigeer eerst de stolling. Blijft het boven de 200 mL/u of komen er stolsels en zakt de druk: dan gaan we terug naar de OK.'},
        ],
        'decisions': [],
    },
    hints=[],
    expected_actions=[
        {'id': 'stollingslab', 'label': 'Stollingsonderzoek', 'match': [{'type': 'lab_request', 'test': ['coag']}], 'window': W(0, 300, 600), 'weight': 2, 'rationale': 'Gerichte correctie vraagt stollingsonderzoek (viscoelastisch of standaard; EACTS-PBM 2024).'},
        {'id': 'protamine', 'label': 'Protamine bij rest-heparine', 'match': [{'type': 'drug_bolus', 'drug': ['protamine'], 'min_dose': 0.2}], 'window': W(0, 1200, 1500), 'weight': 1.5, 'rationale': 'Een verlengde ACT/APTT na de bypass wijst op rest-heparine; een kleine extra dosis protamine (EACTS-PBM 2024).'},
        {'id': 'fibrinogeen', 'label': 'Fibrinogeen suppleren', 'match': [{'type': 'drug_bolus', 'drug': ['fibrinogeen'], 'min_dose': 20}, {'type': 'fluid_bolus', 'fluid': ['ffp'], 'min_volume_ml_kg': 10}], 'window': W(0, 1500, 1800), 'weight': 2, 'rationale': 'Fibrinogeen onder 1,5 g/L met een microvasculaire bloeding: suppleren (EACTS-PBM 2024).'},
        {'id': 'trombocyten', 'label': 'Trombocyten bij < 50 × 10⁹/L met bloeding', 'match': [{'type': 'fluid_bolus', 'fluid': ['plt']}], 'window': W(0, 1500, 1800), 'weight': 1.5, 'rationale': 'Trombocytopenie met een actieve bloeding na de bypass (EACTS-PBM 2024).'},
        {'id': 'transfusie', 'label': 'Erytrocyten bij bloedverlies en dalend Hb', 'match': [{'type': 'fluid_bolus', 'fluid': ['ery']}], 'window': W(0, 1200, 1500), 'weight': 1, 'rationale': 'Het verlies vervangen met bloed, niet alleen met kristalloïd; transfusiedrempel individueel (EACTS-PBM 2024).'},
        {'id': 'chirurg', 'label': 'De chirurg informeren', 'match': [{'type': 'call', 'who': ['chirurg']}], 'window': W(0, 900, 1200), 'weight': 1, 'rationale': 'Bij aanhoudend bloedverlies beslist de chirurg over re-exploratie.'},
        {'id': 'factoren', 'label': 'Stollingsfactoren (PCC of plasma) bij aanhoudend bloeden', 'match': [{'type': 'drug_bolus', 'drug': ['pcc'], 'min_dose': 10}, {'type': 'fluid_bolus', 'fluid': ['ffp'], 'min_volume_ml_kg': 10}], 'window': W(0, 1500, 1800), 'weight': 1, 'rationale': 'Bij een tekort aan stollingsfactoren en een ernstige bloeding: PCC (of plasma) overwegen (EACTS-PBM 2024).'},
        {'id': 'warm', 'label': 'Normothermie nastreven', 'match': [{'type': 'cooling', 'min_temp': 36.5}], 'window': W(0, 900, 1200), 'weight': 0.5, 'levels': ['specialist'], 'rationale': 'Hypothermie verergert de stollingsstoornis (niet apart gemodelleerd).'},
    ],
    harmful_actions=[
        {'id': 'verdunnen', 'label': 'Bloedverlies vervangen met veel kristalloïd', 'match': [{'type': 'fluid_total', 'fluid': ['kristalloid', 'colloid'], 'min_total_ml_kg': 25}], 'weight': 1.5, 'rationale': 'Grote volumes kristalloïd of colloïd verdunnen Hb en stollingsfactoren.', 'consequence': 'Fibrinogeen, trombocyten en Hb dalen; het bloeden neemt toe.'},
        {'id': 'vasopressor_zonder_volume', 'label': 'Vasopressor ophogen zonder volume te vervangen', 'match': [{'type': 'infusion_set', 'drug': ['noradrenaline'], 'min_dose': 0.3, 'without_prior': [{'type': 'fluid_bolus', 'fluid': ['ery', 'ffp', 'kristalloid', 'colloid']}]}], 'weight': 1, 'rationale': 'Bij een bloeding is het volumeverlies het probleem.', 'consequence': 'De MAP ziet er beter uit terwijl het verlies doorgaat.'},
    ],
    end_conditions={
        'stabilized': {'all': [C('map', '>=', 65), C('drainRate', '<=', 150), C('hb', '>=', 7.5)], 'hold_s': 300, 'not_before_s': 900},
        'deteriorated': {'any': [], 'hold_s': 60}, 'time_limit_s': 5400,
    },
    known_limitations=[
        'De stolling is een index van vier grootheden (rest-heparine, fibrinogeen, trombocyten, factoren); er is geen viscoelastische curve.',
        'Koude vermindert in het model de activiteit van de stollingsfactoren; het effect van acidose op de stolling is niet gemodelleerd.',
        'De chirurgische bloeding is gescript; re-exploratie stopt die na een vaste tijd. Ook de naadlijnbloeding bij een niet-gecorrigeerd fibrinogeen is een gescripte gebeurtenis.',
        'Het stollingsonderzoek duurt 10 minuten (register); hoe snel een (viscoelastische) uitslag er is, verschilt per ziekenhuis.',
    ],
    debrief={
        'summary': 'Na een lange pomptijd bloedt de patiënt door een combinatie van rest-heparine, een laag fibrinogeen, trombocytopenie en verdunning van stollingsfactoren, bovenop een kleine chirurgische bloeding. Gericht corrigeren op geleide van het stollingsonderzoek en het verlies vervangen met bloedproducten stopt het grootste deel; blijft het boven de drempel, dan re-exploratie.',
        'learning_points': [
            'Diffuus bloeden zonder stolsels na een lange pomptijd: stollingsstoornis waarschijnlijk.',
            'Stuur op een uitslag: protamine bij rest-heparine, fibrinogeen bij < 1,5 g/L, trombocyten bij < 50 × 10⁹/L (EACTS-PBM 2024).',
            'Kristalloïd verdunt; vervang bloed met bloed.',
            'Houd de patiënt warm en spreek met de chirurg een drempel af voor re-exploratie.',
        ],
        'events': [
            {'ref': 'naadlijn', 'text': 'Zonder correctie van het fibrinogeen houden de stolsels op de naadlijnen geen stand: het verlies neemt sterk toe.'},
        ],
    },
    clinical_review={**REVIEW, 'sources': ['EACTS-PBM 2024']},
)

# ---------------------------------------------------------------------------------------------
V8 = base(
    id='V8', seed=8801, title='Ventrikelfibrilleren na hartchirurgie',
    population_profile={'population': 'volwassene', 'parameter_overrides': {}},
    difficulty={'level': 'gevorderd', 'parameters': {}},
    levels=['co-assistent', 'aios', 'specialist'],
    learning_objectives=[
        'Een circulatiestilstand op de IC na hartchirurgie direct herkennen (monitor, arteriële curve) en alarm slaan.',
        'Bij gemonitord VF tot drie snel opeenvolgende schokken geven vóór de borstcompressies (ERC-SC 2025).',
        'Bij uitblijven van herstel: reanimeren, amiodaron, adrenaline in lage dosis en een resternotomie binnen 5 minuten voorbereiden.',
        'Na herstel van circulatie de bloeddruk ondersteunen zonder doorschieten.',
    ],
    patient={
        'label': 'Virtuele patiënt V8', 'bed': 'bed 5', 'age_text': '58 jaar', 'age_years': 58, 'weight_kg': 92, 'height_cm': 181,
        'diagnosis': 'Drievatslijden, matige LV-functie', 'procedure': 'CABG ×3, dag 0',
        'story': 'Zes uur na de operatie. Beademd, gesedeerd met propofol, lage dosis noradrenaline. Drains rustig. Kort geleden enkele ventriculaire extrasystolen gezien.',
        'shift': 'Nachtdienst', 'clock_start': '03:12',
        'baseline': {'hemo.hr0': 84, 'hemo.map0': 75, 'hemo.sbp0': 110, 'hemo.cvp0': 8, 'hemo.ci0': 2.5, 'hemo.lap0': 11, 'hemo.mpap0': 20, 'hemo.spap0': 30, 'o2.hb0': 10.2, 'o2.shunt_base': 0.12, 'o2.vo2_per_kg': 3.2},
        'initial': {
            'infusions': {'noradrenaline': 0.05, 'propofol': 2},
            'ventilation': {'mode': 'mechanical', 'fio2': 0.4, 'peep': 5, 'rr': 14, 'vtMl': 540},
            'lactate': 1.5, 'sbe': -1, 'temperature': 36.8, 'drainMlH': 40, 'maintenanceMlH': 80,
            'pacingWires': True, 'sternotomy': True,
        },
    },
    monitor={'channels': ['ecg', 'abp', 'cvp', 'pleth', 'co2', 'temp']},
    timeline=[
        {'id': 'vf', 't_s': 40, 'label': 'Ventrikelfibrilleren', 'log': 'Monitoralarm. Chaotische lijn op het ECG, de arteriële curve is vlak.', 'actions': [{'type': 'rhythm', 'kind': 'vf', 'pulseless': True}]},
    ],
    available_actions={
        'fluids': ['kristalloid', 'colloid', 'ery'], 'infusions': ADULT_INF,
        'boluses': ['adrenaline_bolus', 'amiodaron', 'calcium', 'fentanyl', 'metoprolol'],
        'tests': ALL_TESTS, 'ventilation': True, 'o2_devices': [], 'procedures': ['resternotomy', 'pacing', 'ecmo', 'iabp'],
        'calls': [
            {'id': 'reanimatieteam', 'label': 'Reanimatiealarm (IC-team)', 'delay_s': 30, 'response': 'Het team is er. Wie leidt? Ritme: VF. Drie schokken direct na elkaar, daarna compressies als het niet lukt.'},
            {'id': 'chirurg', 'label': 'Cardiothoracaal chirurg', 'delay_s': 120, 'response': 'Ik kom eraan. Leg de resternotomieset klaar; als drie schokken niet helpen, open ik binnen vijf minuten.'},
            {'id': 'supervisor', 'label': CALL_SUPERVISOR_ADULT, 'delay_s': 90, 'response': 'Drie schokken, daarna compressies en amiodaron 300 mg. Adrenaline alleen in lage dosis, en pas later. Denk aan resternotomie.'},
        ],
        'decisions': [],
    },
    hints=[
        {'t_s': 50, 'text': 'Geen arteriële curve en een chaotisch ECG: dit is een circulatiestilstand. Sla alarm.'},
        {'t_s': 90, 'text': 'Bij gemonitord VF na hartchirurgie: eerst tot drie schokken, snel achter elkaar.'},
    ],
    expected_actions=[
        {'id': 'alarm', 'label': 'Alarm slaan (team en chirurg)', 'match': [{'type': 'call'}], 'window': W(30, 100, 160), 'weight': 2, 'rationale': 'Direct hulp halen; na hartchirurgie hoort de chirurg erbij (ERC-SC 2025).'},
        {'id': 'eerste_schok', 'label': 'Eerste schok binnen een minuut', 'match': [{'type': 'defibrillate', 'sync': False, 'min_joules_per_kg': 1.5}], 'window': W(30, 100, 160), 'weight': 3, 'rationale': 'Bij gemonitord VF zo snel mogelijk schokken; tot drie keer na elkaar (ERC-SC 2025).'},
        {'id': 'ritmecontrole', 'label': 'Ritme en output controleren na de schok', 'match': [{'type': 'rhythm_check'}, {'type': 'lab_request', 'test': ['ecg']}], 'window': W(30, 300, 480), 'weight': 1, 'levels': ['aios', 'specialist'], 'rationale': 'Na elke schok kort het ritme en de arteriële curve beoordelen.'},
        {'id': 'post_rosc', 'label': 'Na herstel de bloeddruk ondersteunen', 'match': [{'type': 'infusion_set', 'drug': ['noradrenaline', 'adrenaline', 'dobutamine'], 'min_dose': 0.02}], 'window': W(30, 900, 1200), 'weight': 1, 'levels': ['aios', 'specialist'], 'rationale': 'Een gestund myocard na de stilstand: ondersteunen, gericht op een MAP van 65.'},
    ],
    harmful_actions=[
        {'id': 'compressies_voor_schok', 'label': 'Borstcompressies vóór de eerste schok', 'match': [{'type': 'cpr', 'without_prior': [{'type': 'defibrillate'}]}], 'weight': 1.5, 'rationale': 'Bij gemonitord VF na hartchirurgie eerst schokken: compressies vertragen de schok en kunnen sternum en grafts beschadigen (ERC-SC 2025).', 'consequence': 'De kans dat een schok het ritme herstelt, daalt met elke minuut uitstel.'},
        {'id': 'adrenaline_hoge_dosis', 'label': 'Adrenaline 1 mg in de eerste minuten', 'match': [{'type': 'drug_bolus', 'drug': ['adrenaline_bolus'], 'min_dose': 5}], 'weight': 1.5, 'rationale': 'Na hartchirurgie adrenaline alleen in lage dosis (50–100 µg) en niet vóór de schokken (ERC-SC 2025).', 'consequence': 'Na herstel schiet de bloeddruk omhoog: risico op bloeding van anastomosen en nieuwe ritmestoornissen.'},
        {'id': 'synchroon_bij_vf', 'label': 'Gesynchroniseerde schok bij VF', 'match': [{'type': 'defibrillate', 'sync': True}], 'weight': 1, 'rationale': 'Bij VF vindt de synchronisatie geen R-top: er wordt geen schok afgegeven.', 'consequence': 'Tijdverlies.'},
    ],
    end_conditions={
        'stabilized': {'all': [C('map', '>=', 60), C('hr', '>=', 50)], 'hold_s': 180, 'not_before_s': 240},
        'deteriorated': {'any': [], 'hold_s': 60}, 'time_limit_s': 1500,
    },
    known_limitations=[
        'De kans dat een schok VF beëindigt, is een registerwaarde die met de duur van de stilstand en de ischemie afneemt; elektrodepositie en impedantie zijn niet gemodelleerd.',
        'Borstcompressies geven een vaste fractie van de output; kwaliteit, frequentie en onderbrekingen worden niet gemeten.',
        'Schade aan sternum of grafts door compressies is niet gemodelleerd; alleen het tijdverlies telt.',
        'De stunning na herstel van circulatie is een vaste, langzaam verdwijnende vermindering van de contractiliteit.',
    ],
    debrief={
        'summary': 'Zes uur na een CABG ontstaat ventrikelfibrilleren. Zonder flow ontstaat ischemie; de kans op succes per schok daalt met elke minuut. Bij gemonitord VF na hartchirurgie zijn drie snel opeenvolgende schokken de eerste stap, daarna compressies, amiodaron en een resternotomie binnen 5 minuten als het ritme niet herstelt.',
        'learning_points': [
            'Gemonitord VF: drie schokken direct na elkaar, vóór de compressies (ERC-SC 2025).',
            'Geen herstel? Compressies, amiodaron 300 mg, adrenaline hooguit in lage dosis, en heropenen binnen 5 minuten.',
            'Na herstel: myocardiale stunning, dus ondersteunen en doorschieten van de druk vermijden.',
        ],
        'events': [
            {'ref': 'vf', 'text': 'Vanaf hier geen output. Elke minuut zonder schok verkleint de kans op succes.'},
        ],
    },
    clinical_review={**REVIEW, 'sources': ['ERC-SC 2025', 'ERC-ALS 2025', 'STS 2017 / EACTS 2009']},
)

# ---------------------------------------------------------------------------------------------
K6 = base(
    id='K6', seed=6604, title='Totaal AV-blok na VSD-sluiting',
    population_profile={'population': 'zuigeling', 'parameter_overrides': {}},
    difficulty={'level': 'basis', 'parameters': {}},
    levels=['co-assistent', 'aios', 'specialist'],
    learning_objectives=[
        'Een postoperatief totaal AV-blok herkennen: plotse bradycardie met losse P-toppen en een breed ontsnappingsritme.',
        'Direct epicardiaal pacen in een modus die de kamers prikkelt (DDD, of VVI), met een leeftijdsadequate frequentie.',
        'Begrijpen waarom atriale pacing (AAI) bij een AV-blok niet werkt en waarom AV-synchronie (DDD) meer output geeft.',
        'Weten dat een kind bij bradycardie snel ischemisch wordt en kan stilvallen.',
    ],
    patient={
        'label': 'Virtuele patiënt K6', 'bed': 'box 2', 'age_text': '5 maanden', 'age_years': 0.42, 'weight_kg': 6.0, 'height_cm': 63,
        'diagnosis': 'Perimembraneus VSD met overcirculatie', 'procedure': 'VSD-sluiting met patch, dag 0',
        'story': 'Vier uur na de operatie. Beademd, gesedeerd met morfine. Milrinon en een lage dosis adrenaline. Epicardiale pacedraden (atriaal en ventriculair) in situ; de pacemaker staat stand-by.',
        'shift': 'Avonddienst', 'clock_start': '19:30',
        'baseline': {'hemo.hr0': 138, 'hemo.map0': 58, 'hemo.sbp0': 80, 'hemo.cvp0': 8, 'hemo.ci0': 3.2, 'hemo.lap0': 8, 'hemo.mpap0': 18, 'hemo.spap0': 26, 'o2.hb0': 11.5},
        'initial': {
            'infusions': {'milrinon': 0.5, 'adrenaline': 0.03, 'morfine': 20},
            'ventilation': {'mode': 'mechanical', 'fio2': 0.35, 'peep': 5, 'rr': 26, 'vtMl': 45},
            'lactate': 1.4, 'sbe': -1, 'temperature': 36.8, 'drainMlH': 2, 'maintenanceMlH': 12,
            'pacingWires': True, 'sternotomy': True,
        },
    },
    monitor={'channels': ['ecg', 'abp', 'cvp', 'pleth', 'co2', 'temp']},
    timeline=[
        {'id': 'avblok', 't_s': 45, 'label': 'Totaal AV-blok', 'log': 'Monitoralarm: de hartfrequentie zakt plots naar rond de 65/min; brede complexen, de P-toppen lopen er los doorheen.', 'actions': [{'type': 'rhythm', 'kind': 'avb3'}]},
        {'id': 'ontsnapping_trager', 't_s': 300, 'every_s': 30, 'until_s': 900, 'once': True, 'label': 'Het ontsnappingsritme vertraagt', 'log': 'De frequentie zakt verder naar rond de 50/min; de complexen worden breder.', 'actions': [{'type': 'rhythm', 'kind': 'avb3', 'rate': 50}], 'when': [C('map', '<', 45), C('hr', '<', 90)]},
    ],
    available_actions={
        'fluids': ['kristalloid', 'ery'], 'infusions': CHILD_INF,
        'boluses': ['fentanyl', 'adrenaline_bolus', 'calcium', 'bicarbonaat'],
        'tests': ALL_TESTS, 'ventilation': True, 'o2_devices': [], 'procedures': ['pacing'],
        'calls': [
            {'id': 'supervisor', 'label': 'Kinderintensivist (supervisor)', 'delay_s': 120, 'response': 'Totaal AV-blok na een VSD-sluiting: pacen, DDD, frequentie rond de 140. Laat de drempels testen en bel de kindercardioloog.'},
            {'id': 'kindercardioloog', 'label': 'Kindercardioloog', 'delay_s': 240, 'response': 'Ik beoordeel het ECG. Blijft het AV-blok langer dan 7 tot 10 dagen bestaan, dan bespreken we een definitieve pacemaker.'},
        ],
        'decisions': [],
    },
    hints=[
        {'t_s': 60, 'text': 'De frequentie is plots gehalveerd. Kijk naar de relatie tussen P-toppen en QRS-complexen. Er zitten pacedraden in.'},
        {'t_s': 180, 'text': 'Een zuigeling haalt zijn output vooral uit de frequentie. Vraag direct hulp met SBAR.'},
    ],
    expected_actions=[
        {'id': 'sbar', 'label': 'Hulp vragen met een volledige SBAR', 'match': [{'type': 'call', 'sbar_complete': True}], 'window': W(30, 240, 420), 'weight': 2, 'levels': ['co-assistent'], 'rationale': 'Snel herkennen en melden; pacen gebeurt door wie daarvoor bevoegd is.'},
        {'id': 'pacen', 'label': 'Ventriculair of AV-sequentieel pacen (≥ 100/min)', 'match': [{'type': 'pacing_set', 'mode': ['DDD', 'VVI'], 'min_rate': 100}], 'window': W(30, 165, 300), 'weight': 3, 'levels': ['aios', 'specialist'], 'rationale': 'Een postoperatief AV-blok behandel je met epicardiale pacing; bij een zuigeling hangt de output van de frequentie af.'},
        {'id': 'ddd', 'label': 'AV-synchroon pacen (DDD)', 'match': [{'type': 'pacing_set', 'mode': ['DDD'], 'min_rate': 100}], 'window': W(30, 600, 900), 'weight': 1, 'levels': ['specialist'], 'rationale': 'AV-synchronie geeft 15–25 % meer slagvolume dan alleen ventriculair pacen.'},
        {'id': 'ecg', 'label': 'Ritme vastleggen', 'match': [{'type': 'lab_request', 'test': ['ecg']}], 'window': W(30, 600, 900), 'weight': 1, 'rationale': 'Een ECG legt het AV-blok vast voor het verdere beleid.'},
        {'id': 'hulp', 'label': 'Supervisor of kindercardioloog inschakelen', 'match': [{'type': 'call', 'who': ['supervisor', 'kindercardioloog']}], 'window': W(30, 600, 900), 'weight': 1, 'levels': ['aios', 'specialist'], 'rationale': 'Een nieuw AV-blok meld je; het vervolg (drempels, definitieve pacemaker) is een teambesluit.'},
    ],
    harmful_actions=[
        {'id': 'aai_bij_avblok', 'label': 'Atriaal pacen (AAI) bij een AV-blok', 'match': [{'type': 'pacing_set', 'mode': ['AAI']}], 'weight': 2, 'rationale': 'Bij een totaal AV-blok worden atriale prikkels niet naar de kamers geleid.', 'consequence': 'De kamerfrequentie blijft laag: geen effect op de output.'},
        {'id': 'adrenaline_in_plaats_van_pacen', 'label': 'Adrenaline ophogen in plaats van pacen', 'match': [{'type': 'infusion_set', 'drug': ['adrenaline'], 'min_dose': 0.15, 'without_prior': [{'type': 'pacing_set', 'mode': ['DDD', 'VVI']}]}], 'weight': 1, 'rationale': 'Een ventriculair ontsnappingsritme reageert nauwelijks op catecholamines; het zuurstofverbruik stijgt wel.', 'consequence': 'De frequentie stijgt nauwelijks; tijdverlies.'},
    ],
    end_conditions={
        'stabilized': {'all': [C('map', '>=', 50), C('hr', '>=', 110)], 'hold_s': 180, 'not_before_s': 240},
        'deteriorated': {'any': [], 'hold_s': 60}, 'time_limit_s': 1200,
    },
    known_limitations=[
        'Pacingdrempels, sensing en verlies van capture worden niet gesimuleerd: de pacemaker vangt altijd.',
        'Het ontsnappingsritme heeft een vaste frequentie uit het register.',
        'Het gunstige effect van AV-synchronie is een vaste toename van het slagvolume (boezemkick).',
    ],
    debrief={
        'summary': 'Na een VSD-sluiting ontstaat een totaal AV-blok, door oedeem of schade bij het geleidingssysteem. De kamers volgen een traag ontsnappingsritme zonder AV-synchronie: de output van een zuigeling daalt sterk. Epicardiaal pacen met ventriculaire capture (DDD, of VVI) herstelt de frequentie; DDD herstelt ook de boezemkick.',
        'learning_points': [
            'Plotse bradycardie met losse P-toppen na een VSD-sluiting: totaal AV-blok.',
            'Pacen in een modus met ventriculaire prikkeling; AAI werkt niet bij een AV-blok.',
            'Bij een zuigeling is de frequentie de belangrijkste bron van output: niet afwachten.',
            'Blijft het AV-blok bestaan, dan volgt een teambesluit over een definitieve pacemaker.',
        ],
        'events': [
            {'ref': 'avblok', 'text': 'Vanaf hier volgen de kamers een ontsnappingsritme: frequentie en AV-synchronie vallen weg.'},
        ],
    },
    clinical_review={**REVIEW, 'sources': ['ERC-PLS 2025', 'ERC-SC 2025']},
)

# ---------------------------------------------------------------------------------------------
K7 = base(
    id='K7', seed=7710, title='JET na correctie van Fallot',
    population_profile={'population': 'zuigeling', 'parameter_overrides': {'hemo.tau_fill': 0.08, 'rhythm.atrial_kick': 0.3}},
    difficulty={'level': 'expert', 'parameters': {}},
    levels=['aios', 'specialist'],
    learning_objectives=[
        'Junctionele ectope tachycardie (JET) herkennen: smalle-complexentachycardie met AV-dissociatie kort na de operatie.',
        'De uitlokkende factoren verminderen: catecholamines omlaag, koorts behandelen, sedatie en zo nodig verslapping.',
        'Gecontroleerd koelen en amiodaron gebruiken om de frequentie te verlagen.',
        'Atriaal pacen net boven de JET-frequentie om AV-synchronie te herstellen; weten dat cardioversie niet werkt.',
    ],
    patient={
        'label': 'Virtuele patiënt K7', 'bed': 'box 4', 'age_text': '7 maanden', 'age_years': 0.58, 'weight_kg': 7.5, 'height_cm': 67,
        'diagnosis': 'Tetralogie van Fallot', 'procedure': 'Correctie van Fallot (VSD-patch, infundibulumresectie, transannulaire patch), dag 0',
        'story': 'Drie uur na de operatie. Beademd, gesedeerd met morfine. Adrenaline en milrinon. Temperatuur loopt op naar 37,9 °C. Epicardiale pacedraden in situ.',
        'shift': 'Avonddienst', 'clock_start': '18:05',
        'baseline': {'hemo.hr0': 145, 'hemo.map0': 60, 'hemo.sbp0': 82, 'hemo.cvp0': 10, 'hemo.ci0': 3.0, 'hemo.lap0': 8, 'hemo.mpap0': 18, 'hemo.spap0': 26, 'o2.hb0': 12.5},
        'initial': {
            'infusions': {'adrenaline': 0.08, 'milrinon': 0.5, 'morfine': 20},
            'ventilation': {'mode': 'mechanical', 'fio2': 0.35, 'peep': 6, 'rr': 26, 'vtMl': 55},
            'lactate': 1.8, 'sbe': -2, 'temperature': 37.9, 'drainMlH': 3, 'maintenanceMlH': 14,
            'pacingWires': True, 'sternotomy': True,
        },
    },
    monitor={'channels': ['ecg', 'abp', 'cvp', 'pleth', 'co2', 'temp']},
    timeline=[
        {'id': 'jet', 't_s': 40, 'label': 'Junctionele ectope tachycardie', 'log': 'Monitoralarm: smalle-complexentachycardie rond 205/min; de arteriële curve wordt kleiner.', 'actions': [{'type': 'rhythm', 'kind': 'jet', 'rate': 205}]},
        {'id': 'jet_sneller', 't_s': 600, 'every_s': 30, 'until_s': 1200, 'once': True, 'label': 'JET versnelt', 'log': 'De frequentie loopt verder op.', 'actions': [{'type': 'rhythm', 'kind': 'jet', 'rate': 225}], 'when': [C('ci', '<', 2.7)]},
        {'id': 'jet_falen', 't_s': 900, 'every_s': 30, 'until_s': 1500, 'once': True, 'label': 'Laag-outputtoestand', 'log': 'De verpleegkundige: "Hij wordt grauw, de voetjes zijn koud en het lactaat stijgt."', 'actions': [P('contractility_mult', 0.5, 300)], 'when': [C('ci', '<', 2.62)]},
    ],
    available_actions={
        'fluids': ['kristalloid', 'ery'], 'infusions': CHILD_INF,
        'boluses': ['fentanyl', 'amiodaron', 'rocuronium', 'calcium', 'adrenaline_bolus', 'bicarbonaat'],
        'tests': ALL_TESTS, 'ventilation': True, 'o2_devices': [], 'procedures': ['pacing', 'cooling', 'ecmo'],
        'calls': [
            {'id': 'supervisor', 'label': 'Kinderintensivist (supervisor)', 'delay_s': 120, 'response': 'Dit lijkt JET. Adrenaline zo laag als kan, koelen naar 35 °C, goed sederen en eventueel verslappen. Amiodaron starten. Als de frequentie zakt: atriaal pacen erboven.'},
            {'id': 'kindercardioloog', 'label': 'Kindercardioloog', 'delay_s': 240, 'response': 'Het atriale ECG via de pacedraden laat AV-dissociatie zien: JET. Cardioversie heeft geen zin; amiodaron en koelen, en pacen boven de JET-frequentie.'},
        ],
        'decisions': [],
    },
    hints=[],
    expected_actions=[
        {'id': 'catecholamines_omlaag', 'label': 'Adrenaline verlagen', 'match': [{'type': 'infusion_set', 'drug': ['adrenaline'], 'min_dose': 0, 'max_dose': 0.05}], 'window': W(40, 360, 600), 'weight': 1.5, 'rationale': 'Catecholamines verhogen de automatie van de AV-knoop; zo laag als hemodynamisch kan.'},
        {'id': 'koelen', 'label': 'Gecontroleerd koelen (34–35,5 °C)', 'match': [{'type': 'cooling', 'max_temp': 35.5, 'min_temp': 33.5}], 'window': W(40, 360, 600), 'weight': 2, 'rationale': 'Koorts vermijden en mild koelen vertraagt de JET.'},
        {'id': 'sedatie', 'label': 'Sedatie of verslapping verdiepen', 'match': [{'type': 'drug_bolus', 'drug': ['fentanyl', 'rocuronium']}, {'type': 'infusion_set', 'drug': ['morfine', 'midazolam'], 'min_dose': 0.01}], 'window': W(40, 600, 900), 'weight': 1, 'rationale': 'Minder endogene catecholamines en minder zuurstofverbruik.'},
        {'id': 'amiodaron', 'label': 'Amiodaron', 'match': [{'type': 'drug_bolus', 'drug': ['amiodaron'], 'min_dose': 2}], 'window': W(40, 900, 1200), 'weight': 1.5, 'rationale': 'Amiodaron verlaagt de JET-frequentie.'},
        {'id': 'aai', 'label': 'Atriaal pacen boven de JET-frequentie', 'match': [{'type': 'pacing_set', 'mode': ['AAI', 'DDD'], 'min_rate': 150}], 'window': W(40, 1500, 1800), 'weight': 1, 'levels': ['specialist'], 'rationale': 'Pacen net boven de (verlaagde) JET-frequentie herstelt AV-synchronie en daarmee het slagvolume.'},
        {'id': 'hulp', 'label': 'Supervisor of kindercardioloog inschakelen', 'match': [{'type': 'call', 'who': ['supervisor', 'kindercardioloog']}], 'window': W(40, 600, 900), 'weight': 1, 'levels': ['aios'], 'rationale': 'JET is een complexe ritmestoornis; overleg vroeg.'},
    ],
    harmful_actions=[
        {'id': 'adrenaline_omhoog', 'label': 'Adrenaline ophogen bij JET', 'match': [{'type': 'infusion_set', 'drug': ['adrenaline'], 'min_dose': 0.12}], 'weight': 2, 'rationale': 'Meer catecholamine versnelt de JET.', 'consequence': 'De frequentie stijgt, de diastole wordt korter en de output daalt.'},
        {'id': 'cardioversie_bij_jet', 'label': 'Cardioversie bij JET', 'match': [{'type': 'defibrillate'}], 'weight': 1, 'rationale': 'JET is een automatieritme: een schok beëindigt het niet.', 'consequence': 'Geen effect, wel tijdverlies (en bij een niet-gesynchroniseerde schok kans op VF).'},
        {'id': 'opwarmen', 'label': 'Opwarmen bij JET', 'match': [{'type': 'cooling', 'min_temp': 37.5}], 'weight': 1, 'rationale': 'Een hogere temperatuur versnelt de JET.', 'consequence': 'De frequentie stijgt.'},
    ],
    end_conditions={
        'stabilized': {'all': [C('map', '>=', 54), C('ci', '>=', 2.7)], 'hold_s': 180, 'not_before_s': 600},
        'deteriorated': {'any': [], 'hold_s': 60}, 'time_limit_s': 2100,
    },
    known_limitations=[
        'De JET-frequentie volgt in het model alleen catecholamines, temperatuur en amiodaron; magnesium en elektrolyten zijn niet gemodelleerd.',
        'Het atriale ECG via de pacedraden is niet beschikbaar; de diagnose rust op het 12-afleidingen-ECG en de context.',
        'Koelen werkt via een vaste helling van de temperatuur; rillen en de bijwerkingen van koelen zijn niet gemodelleerd.',
        'Na een Fallotcorrectie is de rechter kamer vaak stijf (restrictief): in dit scenario zijn de vullingstijdconstante en het aandeel van de boezemkick daarom hoger dan standaard.',
        'Er is geen richtlijn van een Europese vereniging voor JET; de verwachte handelingen volgen de gangbare praktijk en moeten door experts worden vastgesteld.',
    ],
    debrief={
        'summary': 'Kort na een Fallotcorrectie ontstaat JET: een snelle junctionele focus met AV-dissociatie. Door de hoge frequentie en het wegvallen van de boezemkick daalt het slagvolume. Catecholamines omlaag, koorts voorkomen en koelen, sedatie en amiodaron verlagen de frequentie; atriaal pacen erboven herstelt de AV-synchronie.',
        'learning_points': [
            'Smalle-complexentachycardie met AV-dissociatie kort na een operatie bij een zuigeling: denk aan JET.',
            'Niet cardioverteren: het is een automatieritme.',
            'Elke uitlokkende factor telt: catecholamines, koorts, pijn en onrust.',
            'Pacen boven de JET-frequentie herstelt de boezemkick zodra de frequentie gezakt is.',
        ],
        'events': [
            {'ref': 'jet', 'text': 'Vanaf hier een snelle junctionele focus zonder boezemkick: het slagvolume daalt.'},
            {'ref': 'jet_sneller', 'text': 'Zonder behandeling versnelt de JET bij een dalende druk (meer endogene catecholamines).'},
        ],
    },
    clinical_review={**REVIEW, 'sources': ['ERC-PLS 2025']},
)

for s in (V2, V5, V7, V8, K6, K7):
    write(s)
print('written', [s['id'] for s in (V2, V5, V7, V8, K6, K7)])
