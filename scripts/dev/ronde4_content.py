"""Ronde 4 (opdrachten en één voorschrijfpaneel): past de scenario's aan.

- Wat klaarligt aan bed: in elke casus hetzelfde (een lijst per casus zou de diagnose verklappen, zie ronde 2):
  adrenaline en calciumchloride als voorgevulde spuit op de reanimatiekar, en een aangesloten zak kristalloïd. Het
  mechanisme kan per casus verschillen; welke middelen lokaal klaarliggen, is een vraag aan de experts.
- Scenarioversie 0.5.0.
- Eigen controle aan het eind: de goede voorbeeldruns doen elke verwachte handeling. V3-goed vroeg geen bloedgas aan
  en V4-goed besprak geen mechanische ondersteuning; met de bereidingstijden duren die runs langer en viel dat op.
  Daarna berekent de engine de interpretaties van de goede runs opnieuw (ronde 3, nooit met de hand).

Idempotent. Draaien vanuit de projectmap: python3 scripts/dev/ronde4_content.py
"""
import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import ronde3_content  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parents[2]
SC = ROOT / 'content' / 'scenarios'
VERSION = '0.5.0'
PREFILLED = ['adrenaline_bolus', 'calcium', 'kristalloid']


# Missing expected actions in the good runs: (run, time in s, action).
COMPLETE = [
    ('V3-goed', 165, {'type': 'lab_request', 'test': 'abg'}),
    ('V4-goed', 250, {'type': 'decision', 'what': 'mechanische_ondersteuning'}),
]


def complete_good_runs():
    d = ronde3_content.load_runs()
    for run_id, t, action in COMPLETE:
        r = next(x for x in d if x['id'] == run_id)
        if not any(a['action'] == action for a in r['actions']):
            r['actions'].append({'t': t, 'action': action})
            r['actions'].sort(key=lambda a: a['t'])
            print(run_id, 'aangevuld:', t, action)
    ronde3_content.dump_runs(d)


def main():
    for path in sorted(SC.glob('*.json')):
        d = json.loads(path.read_text())
        d['version'] = VERSION
        d['prefilled'] = PREFILLED
        path.write_text(json.dumps(d, indent=2, ensure_ascii=False) + '\n')
        print(d['id'], 'klaar aan bed:', ', '.join(PREFILLED))
    complete_good_runs()
    ronde3_content.prepare_runs()
    ronde3_content.add_interpretations()


if __name__ == '__main__':
    main()
