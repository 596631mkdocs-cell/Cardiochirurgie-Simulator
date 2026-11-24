"""Ronde 3 (zelf interpreteren): past de scenario's en voorbeeldruns aan.

- Herkenning als eigen verwachte handeling waar het ritme of de echo de casus bepaalt: V5, K6, K7 (ECG) en V2 (echo).
  De herkenning telt alleen als de genoemde lezing juist is voor die uitslag op het afnamemoment.
  V6 krijgt er geen: een thoraxfoto komt in een goed beloop pas na het einde van de run binnen.
- K6-goed maakt het ECG vóór het pacen (onder pacing is het onderliggende ritme niet te zien).
- Goede voorbeeldruns interpreteren elke uitslag die binnen de run beschikbaar komt, met de juiste lezing
  (berekend door scripts/dev/ronde3_keys.ts met de engine; nooit met de hand).
- Teksten die een 12-afleidingen-ECG beloofden, noemen nu de ritmestrook (de overige afleidingen zijn niet gemodelleerd).
- Scenarioversie 0.4.0.

Idempotent. Draaien vanuit de projectmap: python3 scripts/dev/ronde3_content.py
"""
import json
import pathlib
import subprocess

ROOT = pathlib.Path(__file__).resolve().parents[2]
SC = ROOT / 'content' / 'scenarios'
RUNS = ROOT / 'content' / 'runs' / 'scripts.json'
VERSION = '0.4.0'

LABEL_ECG = 'Het ritme op het ECG zelf benoemen'
HERKENNING = {
    'V5': {
        'label': LABEL_ECG,
        'match': [{'type': 'interpret', 'test': ['ecg'], 'expect': ['boezemfibrilleren']}],
        'window': {'start_s': 0, 'end_s': 500, 'late_end_s': 800, 'anchor': 'af'},
        'rationale': 'Onregelmatig onregelmatig, geen P-toppen en een golvende basislijn: boezemfibrilleren. Dat bepaalt de keuze voor cardioversie en amiodaron; een regelmatige smalle-complexentachycardie of VT vraagt iets anders.',
    },
    'K6': {
        'label': LABEL_ECG,
        'match': [{'type': 'interpret', 'test': ['ecg'], 'expect': ['totaal_av_blok']}],
        'window': {'start_s': 0, 'end_s': 795, 'late_end_s': 1095, 'anchor': 'avblok'},
        'rationale': 'P-toppen in een eigen ritme zonder geleiding naar de kamers, met een traag breed ontsnappingsritme: totaal AV-blok. Een strook van vóór het pacen legt het onderliggende ritme vast; onder pacing zie je alleen het gepacete ritme.',
    },
    'K7': {
        'label': LABEL_ECG,
        'match': [{'type': 'interpret', 'test': ['ecg'], 'expect': ['jet']}],
        'window': {'start_s': 0, 'end_s': 560, 'late_end_s': 860, 'anchor': 'jet'},
        'rationale': 'Een snelle smalle-complexentachycardie met P-toppen die trager zijn dan en los staan van de QRS-complexen: JET. Cardioversie helpt daar niet; minder catecholamines, koelen, sedatie, amiodaron en atriaal pacen wel.',
    },
    'V2': {
        'label': 'De echo zelf beoordelen',
        'match': [{'type': 'interpret', 'test': ['echo'], 'expect': ['pericardvocht']}],
        'window': {'start_s': 0, 'end_s': 1080, 'late_end_s': 1320, 'anchor': 'stolsels'},
        'rationale': 'Pericardvocht na hartchirurgie met verstopte drains en een dalende output: denk aan tamponade, ook als de diastolische collaps (nog) ontbreekt. Het besluit tot re-exploratie blijft klinisch.',
    },
}
ECG_RATIONALE = {
    'V5': 'Een ECG legt het ritme vast voordat je behandelt; het ritme benoemen is een eigen stap.',
}
# The ECG is a lead II rhythm strip in this version; texts that promised a 12-lead ECG now say what there is.
TEXT_FIXES = [
    ('Ritme vastleggen (12-afleidingen-ECG)', 'Ritme vastleggen (ECG)'),
    ('Een 12-afleidingen-ECG helpt.', 'Een ECG-ritmestrook helpt.'),
    ('de diagnose rust op het 12-afleidingen-ECG en de context', 'de diagnose rust op de ECG-ritmestrook en de context'),
]


def fix_texts(x):
    if isinstance(x, dict):
        return {k: fix_texts(v) for k, v in x.items()}
    if isinstance(x, list):
        return [fix_texts(v) for v in x]
    if isinstance(x, str):
        for a, b in TEXT_FIXES:
            x = x.replace(a, b)
    return x


def dump_scenario(path, d):
    path.write_text(json.dumps(d, indent=2, ensure_ascii=False) + '\n')


def scenarios():
    for path in sorted(SC.glob('*.json')):
        d = json.loads(path.read_text())
        d['version'] = VERSION
        sid = d['id']
        if sid in HERKENNING:
            h = HERKENNING[sid]
            entry = {'id': 'herkenning', 'label': h['label'], 'match': h['match'], 'window': h['window'], 'weight': 1, 'rationale': h['rationale']}
            ea = [e for e in d['expected_actions'] if e['id'] != 'herkenning']
            # Directly after the request for the result it interprets.
            test = h['match'][0]['test'][0]
            idx = next((i + 1 for i, e in enumerate(ea) if any(m.get('type') == 'lab_request' and test in m.get('test', []) for m in e['match'])), len(ea))
            ea.insert(idx, entry)
            d['expected_actions'] = ea
        for e in d['expected_actions']:
            if e['id'] == 'ecg' and sid in ECG_RATIONALE:
                e['rationale'] = ECG_RATIONALE[sid]
        dump_scenario(path, fix_texts(d))


def load_runs():
    return json.loads(RUNS.read_text())


def dump_runs(d):
    RUNS.write_text(json.dumps(d, indent=1, ensure_ascii=False))


def prepare_runs():
    d = load_runs()
    for r in d:
        if r['kind'] != 'goed':
            continue
        r['actions'] = [a for a in r['actions'] if a['action']['type'] != 'interpret']
        if r['id'] == 'K6-goed':
            for a in r['actions']:
                if a['action']['type'] == 'lab_request' and a['action'].get('test') == 'ecg':
                    a['t'] = 50
        r['actions'].sort(key=lambda a: a['t'])
    dump_runs(d)


def add_interpretations():
    out = subprocess.run(['npx', 'vite-node', 'scripts/dev/ronde3_keys.ts'], cwd=ROOT, check=True, capture_output=True, text=True).stdout
    computed = json.loads(out[out.index('{'):])
    d = load_runs()
    for r in d:
        if r['id'] in computed:
            r['actions'] = sorted(r['actions'] + computed[r['id']], key=lambda a: a['t'])
    dump_runs(d)
    for k, v in computed.items():
        print(k, [(a['t'], a['action']['labId'], a['action']['answers']) for a in v])


if __name__ == '__main__':
    scenarios()
    prepare_runs()
    add_interpretations()
