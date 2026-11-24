"""Ronde 2 (de patiënt aan bed): past de scenario's en voorbeeldruns aan.

- Blinde termen per scenario: woorden die benoemen wat de cursist zelf moet herkennen. Ze mogen tijdens het spelen
  nergens staan (menu, overdracht, meldingen, hints, logboek); uitslagteksten volgen in ronde 3.
- Meldingen van monitor en verpleegkundige beschrijven wat er te zien is, geen interpretatie van het ECG.
- Hints voor co-assistenten sturen de aandacht zonder de diagnose te noemen.
- Elke casus krijgt dezelfde keuzes: middelen, vocht en bloed, onderzoek, zuurstofsystemen, procedures en besluiten.
- Lichamelijk onderzoek per onderdeel: 'lab_request exam' wordt 'exam' met een onderdeel; per scenario één verwachte
  handeling "de patiënt onderzoeken" (V1 en V6 hadden die al als "oorzaak zoeken").

Idempotent. Draaien vanuit de projectmap: python3 scripts/dev/ronde2_content.py
"""
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[2]
SC = ROOT / 'content' / 'scenarios'
VERSION = '0.3.0'

BLIND = {
    'V1': ['hypovolemie', 'ondervulling', 'ondervuld', 'volumetekort'],
    'V2': ['tamponade'],
    'V3': ['vasoplegie', 'vasodilatatie', 'vaatverwijding'],
    'V4': ['laag-outputsyndroom', 'laag-output', 'low-output', 'pompfalen', 'stunning'],
    'V5': ['boezemfibrilleren', 'atriumfibrilleren'],
    'V6': ['atelectase', 'hypoxemie', 'sputumretentie'],
    'V7': ['nabloeding', 'stollingsstoornis', 'coagulopathie'],
    'V8': ['ventrikelfibrilleren', 'VF'],
    'K1': ['pulmonale hypertensieve crisis', 'PH-crisis', 'pulmonale hypertensie'],
    'K6': ['AV-blok', 'AV-dissociatie'],
    'K7': ['JET', 'junctionele ectope tachycardie', 'junctionele tachycardie'],
}

# Meldingen: wat de monitor of de verpleegkundige ziet, niet wat het ECG betekent.
LOGS = {
    ('K6', 'avblok'): 'Monitoralarm: de hartfrequentie zakt plots naar rond de 65/min.',
    ('K6', 'ontsnapping_trager'): 'De frequentie zakt verder naar rond de 50/min.',
    ('K7', 'jet'): 'Monitoralarm: de hartfrequentie loopt plots op naar rond de 205/min; de arteriële curve wordt kleiner.',
    ('V5', 'af'): 'Monitoralarm: de hartfrequentie loopt plots op naar rond de 175/min.',
    ('V4', 'vt'): 'Monitoralarm: de hartfrequentie schiet omhoog, de arteriële curve wordt klein.',
    ('V8', 'vf'): 'Monitoralarm. De arteriële curve is vlak.',
    ('V7', 'naadlijn'): 'De drains lopen ineens veel harder, nu met stolsels erin.',
}

HINTS = {
    ('V2', 240): 'Welk onderzoek laat zien of het hart goed kan vullen? Overleg met je supervisor met SBAR.',
    ('V2', 480): 'Stille drains na een periode van bloeden na hartchirurgie: overleg met de chirurg.',
    ('V8', 90): 'Bij een schokbaar ritme na hartchirurgie: eerst tot drie schokken, snel achter elkaar.',
}

UNIFORM = {
    'fluids': ['kristalloid', 'colloid', 'ery', 'ffp', 'plt'],
    'infusions': ['noradrenaline', 'adrenaline', 'vasopressine', 'dobutamine', 'milrinon', 'nitroglycerine', 'propofol', 'midazolam', 'morfine', 'ino'],
    'boluses': ['fentanyl', 'furosemide', 'bicarbonaat', 'amiodaron', 'adrenaline_bolus', 'calcium', 'metoprolol', 'rocuronium', 'protamine', 'tranexaminezuur', 'fibrinogeen', 'pcc'],
    'tests': ['abg', 'vbg', 'co', 'echo', 'cxr', 'coag', 'ecg'],
    'ventilation': True,
    'o2_devices': ['neusbril', 'masker', 'highflow', 'cpap'],
    'procedures': ['suction', 'physio', 'intubate', 'drain_strip', 'reexploration', 'resternotomy', 'pacing', 'ecmo', 'iabp', 'cooling'],
}

DECISIONS = [
    ('heroperatie', 'Heroperatie voorleggen', 'Voorgelegd aan de chirurg. Die wil eerst je onderbouwing horen: wat zie je bij de patiënt, wat doen de drains en wat laat het onderzoek zien? Bel de chirurg met SBAR.'),
    ('mechanische_ondersteuning', 'Mechanische ondersteuning voorleggen (IABP of ECMO)', 'Voorgelegd aan de intensivist en de chirurg. Zij willen weten hoe de output en de perfusie zijn en wat je al hebt geprobeerd. Overleg met SBAR.'),
    ('reintubatie', 'Reïntubatie voorleggen', 'Voorgelegd aan de intensivist. Die wil weten hoe de ademhaling, de saturatie en het bloedgas zijn en wat je al hebt geprobeerd. Overleg met SBAR.'),
]
DECISION_ALIAS = {'ecmo': 'mechanische_ondersteuning'}

# Verwachte handeling "de patiënt onderzoeken": anker zoals in ronde 1, onderdelen die bij het beeld horen.
EXAM = {
    'V2': ('stolsels', ['halsvenen', 'hart', 'drains'], 'De patiënt onderzoeken: halsvenen, harttonen of drains'),
    'V3': ('vasoplegie', ['huid', 'pols_perifeer'], 'De patiënt onderzoeken: huid en perifere circulatie'),
    'V4': ('stunning', ['huid', 'pols_perifeer', 'halsvenen'], 'De patiënt onderzoeken: perifere circulatie of halsvenen'),
    'V5': ('af', ['pols_centraal', 'pols_perifeer', 'hart'], 'De patiënt onderzoeken: pols of harttonen'),
    'V7': ('drains', ['drains', 'huid'], 'De patiënt onderzoeken: drains, wond en perifere circulatie'),
    'K1': ('uitzuigen', ['indruk', 'huid'], 'Naar het kind kijken: onrust, kleur en perifere circulatie'),
    'K6': ('avblok', ['pols_centraal', 'pols_perifeer', 'huid'], 'Het kind onderzoeken: pols of perifere circulatie'),
    'K7': ('jet', ['huid', 'pols_perifeer', 'pols_centraal'], 'Het kind onderzoeken: perifere circulatie of pols'),
}
EXAM_RATIONALE = 'Kijk naar de patiënt, niet alleen naar de monitor: pols, huid, halsvenen, harttonen en drains vertellen wat de getallen niet laten zien.'
OORZAAK_EXAM = {'V1': ['drains', 'halsvenen', 'huid'], 'V6': ['longen']}

# Voorbeeldruns: in de goede runs wordt de patiënt ook onderzocht; 'lab_request exam' wordt een onderdeel.
SCRIPT_EXAM = {'V2-goed': (40, 'halsvenen'), 'V3-goed': (40, 'huid'), 'V4-goed': (40, 'huid'), 'V5-goed': (50, 'pols_centraal'),
               'V7-goed': (40, 'drains'), 'K1-goed': (55, 'indruk'), 'K6-goed': (55, 'pols_centraal'), 'K7-goed': (50, 'huid')}
SCRIPT_EXAM_REPLACE = {'V1-goed': 'huid', 'V6-goed': 'longen'}


def patch(s: dict) -> None:
    sid = s['id']
    s['version'] = VERSION
    s['blind_terms'] = BLIND[sid]
    for t in s['timeline']:
        if (sid, t['id']) in LOGS:
            t['log'] = LOGS[(sid, t['id'])]
    for h in s.get('hints', []):
        if (sid, h['t_s']) in HINTS:
            h['text'] = HINTS[(sid, h['t_s'])]
    a = s['available_actions']
    for k, v in UNIFORM.items():
        a[k] = list(v) if isinstance(v, list) else v
    own = {DECISION_ALIAS.get(d['id'], d['id']): d for d in a.get('decisions', [])}
    a['decisions'] = [{'id': i, 'label': label, 'response': own[i]['response'] if i in own else default} for i, label, default in DECISIONS]
    for e in s['expected_actions']:
        for m in e['match']:
            if m['type'] == 'decision' and m.get('what'):
                m['what'] = [DECISION_ALIAS.get(w, w) for w in m['what']]
            elif m['type'] == 'decision':
                # Every case now offers the same decisions: "any decision" would also count an unrelated one.
                m['what'] = ['mechanische_ondersteuning']
        if e['id'] == 'oorzaak' and sid in OORZAAK_EXAM:
            tests = [t for m in e['match'] if m['type'] == 'lab_request' for t in m.get('test', []) if t != 'exam']
            e['match'] = [{'type': 'exam', 'part': OORZAAK_EXAM[sid]}] + ([{'type': 'lab_request', 'test': tests}] if tests else [])
    if sid in EXAM and not any(e['id'] == 'onderzoek' for e in s['expected_actions']):
        anchor, parts, label = EXAM[sid]
        s['expected_actions'].append({'id': 'onderzoek', 'label': label, 'match': [{'type': 'exam', 'part': parts}],
                                      'window': {'start_s': 0, 'end_s': 300, 'late_end_s': 600, 'anchor': anchor}, 'weight': 1,
                                      'rationale': EXAM_RATIONALE})


for f in sorted(SC.glob('*.json')):
    s = json.loads(f.read_text())
    patch(s)
    f.write_text(json.dumps(s, ensure_ascii=False, indent=2) + '\n')

runs_path = ROOT / 'content' / 'runs' / 'scripts.json'
runs = json.loads(runs_path.read_text())
for r in runs:
    for a in r['actions']:
        if a['action']['type'] == 'lab_request' and a['action'].get('test') == 'exam':
            a['action'] = {'type': 'exam', 'part': SCRIPT_EXAM_REPLACE[r['id']]}
    if r['id'] in SCRIPT_EXAM and not any(a['action']['type'] == 'exam' for a in r['actions']):
        t, part = SCRIPT_EXAM[r['id']]
        r['actions'].append({'t': t, 'action': {'type': 'exam', 'part': part}})
        r['actions'].sort(key=lambda x: x['t'])
runs_path.write_text(json.dumps(runs, ensure_ascii=False, indent=1))
print('ok')
