"""Ronde 6 (fysiologie en register per patiënt): vult per casus de variatielijst.

- Elke casus krijgt eigenschappen die tussen patiënten verschillen: de startwaarden hartfrequentie en MAP (zichtbaar,
  dus gemeten), de baroreflex, en per casus wat voor het probleem telt (reserve van het hart, gevoeligheid voor een
  middel, de stolling, het pericard, de longen, het ritme).
- Waar de tijdlijn het beloop stuurt (een bloeding, vaatverwijding, pompfalen, atelectase, een pulmonale crisis),
  krijgt de casus een ernst van het beloop: één factor per patiënt over de genoemde gebeurtenissen.
- Spreiding = deel van het populatiebereik aan weerszijden van de waarde van de casus. Ritmefrequenties in de tijdlijn
  variëren nog niet (aanname A121).
- K7: gestabiliseerd vraagt nu ook een hartfrequentie tot 190/min. Met patiëntvariatie bleek een schadelijke run
  (hoge dosis adrenaline, JET op 220/min) anders als gestabiliseerd te tellen, omdat MAP en CI net de grens haalden.
- Alle spreidingen zijn placeholders van de bouwer; ronde 6b stelt ze voor V2 en V7 bij met het verwachte beloop van
  clinici.

Idempotent. Draaien vanuit de projectmap: python3 scripts/dev/ronde6_content.py
"""
import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import ronde3_content  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parents[2]
SC = ROOT / 'content' / 'scenarios'
VERSION = '0.8.0'

# Shared by every case: the starting picture and the strength of the baroreflex.
COMMON = [('hemo.hr0', 0.25), ('hemo.map0', 0.3), ('baro.gain', 0.5)]

SAMPLE = {
    # Hypovolaemia: venous reserve, where on the Frank-Starling curve the heart works, capillary leak.
    'V1': [('hemo.stressed_fraction', 0.5), ('hemo.k_lv', 0.4), ('fluid.kristalloid.f_loss', 0.5)],
    # Tamponade: how stiff the pericardium is, how the right ventricle fills.
    'V2': [('peri.vref_ml_kg', 0.4), ('hemo.k_rv', 0.4)],
    # Vasoplegia: response to noradrenaline and vasopressin, capillary leak.
    'V3': [('drug.noradrenaline.svr.ec50', 0.5), ('drug.vasopressine.svr.ec50', 0.4), ('fluid.kristalloid.f_loss', 0.5)],
    # Low output: response to inotropes, where on the curve the left ventricle works.
    'V4': [('drug.adrenaline.contractility.ec50', 0.4), ('drug.dobutamine.contractility.ec50', 0.4),
           ('drug.milrinon.contractility.ec50', 0.4), ('hemo.k_lv', 0.4)],
    # Atrial fibrillation: the atrial contribution, response to amiodarone and to cardioversion.
    'V5': [('rhythm.atrial_kick', 0.4), ('rhythm.amio_rate_reduction', 0.4), ('rhythm.amio_conversion_per_min', 0.4),
           ('rhythm.af_cv_success', 0.4)],
    # Hypoxaemia after extubation: lung compliance, breathing drive and its depression, hypoxic vasoconstriction.
    'V6': [('vent.compliance_per_kg', 0.3), ('spont.co2_gain', 0.4), ('spont.resp_depression', 0.4), ('pvr.hpv_gain', 0.3)],
    # Coagulopathic bleeding: bleeding tendency, effect of cold on coagulation, venous reserve.
    'V7': [('bleed.med_max_ml_kg_h', 0.4), ('coag.temp_loss_per_c', 0.4), ('hemo.stressed_fraction', 0.4)],
    # VF: chance that a shock works, and how fast it falls.
    'V8': [('rhythm.vf_shock_p0', 0.4), ('rhythm.vf_shock_decay_min', 0.4)],
    # Pulmonary hypertensive crisis: reactivity of the pulmonary vessels, response to pH and to iNO.
    'K1': [('pvr.stress_gain', 0.3), ('pvr.ph_sensitivity', 0.3), ('drug.ino.pvr.ec50', 0.4)],
    # AV block: escape rhythm, where on the curve the left ventricle works.
    'K6': [('rhythm.avb_escape_rate', 0.4), ('hemo.k_lv', 0.3)],
    # JET: effect of cooling and amiodarone on the rate, the atrial contribution.
    'K7': [('rhythm.jet_cooling_per_c', 0.4), ('rhythm.amio_rate_reduction', 0.4), ('rhythm.atrial_kick', 0.4)],
}

# Spread, events, and in words what the severity is about (shown in the debrief only: it names the problem).
COURSE = {
    'V1': (0.2, ['opwarmen', 'verlies_neemt_toe', 'decompensatie'], 'hoe sterk de vaten bij het opwarmen verwijden en hoe snel volume verloren gaat'),
    'V2': (0.2, ['bloeding', 'bloeding_neemt_toe'], 'hoe snel het in het pericard bloedt'),
    'V3': (0.15, ['vasoplegie', 'vasoplegie_ernstig', 'vasoplegie_kritiek', 'vasoplegie_terminaal'], 'hoe sterk de vaatverwijding is'),
    'V4': (0.15, ['stunning', 'ischemie', 'pompfalen', 'pompfalen_terminaal'], 'hoe sterk de pompfunctie van het hart afneemt'),
    'V5': (0.15, ['af_ischemie', 'af_decompensatie'], 'hoe sterk de pompfunctie afneemt bij aanhoudend snel boezemfibrilleren'),
    'V6': (0.15, ['atelectase', 'sputum', 'uitputting', 'sputumretentie_opiaat'], 'hoe snel en hoeveel long er dichtvalt'),
    'V7': (0.2, ['chirurgisch', 'naadlijn'], 'hoe hard het chirurgisch bloedt'),
    'K1': (0.15, ['uitzuigen', 'tweede_crisis', 'rv_falen'], 'hoe heftig de pulmonale hypertensieve crises zijn'),
    'K7': (0.15, ['jet_falen'], 'hoe sterk de pompfunctie afneemt bij aanhoudende JET'),
}


# K7: stable means the JET is under control (atrial pacing above it, or a slower rate), not only pressure and output.
K7_HR_MAX = 190


def main():
    for path in sorted(SC.glob('*.json')):
        d = json.loads(path.read_text())
        sid = d['id']
        v = {'seed': d['variability']['seed'], 'sample': [{'id': i, 'spread': s} for i, s in COMMON + SAMPLE[sid]]}
        if sid in COURSE:
            spread, events, label = COURSE[sid]
            ids = {e['id'] for e in d['timeline']}
            missing = [e for e in events if e not in ids]
            if missing:
                raise SystemExit(f'{sid}: onbekende gebeurtenissen {missing}')
            v['course'] = {'spread': spread, 'events': events, 'label': label}
        d['variability'] = v
        if sid == 'K7':
            conds = d['end_conditions']['stabilized']['all']
            if not any(c['variable'] == 'hr' for c in conds):
                conds.append({'variable': 'hr', 'op': '<=', 'value': K7_HR_MAX})
        d['version'] = VERSION
        ronde3_content.dump_scenario(path, d)
        print(sid, len(v['sample']), 'eigenschappen', 'ernst' if 'course' in v else '')


if __name__ == '__main__':
    main()
