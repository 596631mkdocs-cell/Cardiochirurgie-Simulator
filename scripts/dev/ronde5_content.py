"""Ronde 5 (overleg en team die meebewegen): past de scenario's en voorbeeldruns aan.

- Dezelfde gesprekspartners in elke casus: de rol 'kindercardioloog' heet 'cardioloog' (het label volgt de
  leeftijd), de labels komen uit het team (packages/scenario/src/team.ts).
- Een collega weet alleen wat de beller zegt. Antwoorden die iets beweren wat niet gehoord is, zijn herschreven of
  krijgen de voorwaarde erbij (V2 "stille drains": drains < 30 mL/u; V3 "drains rustig"; V5 en K7 "regelmatig" of
  "onregelmatig"; K6 en K7: de cardioloog beoordeelt geen ECG dat niet gestuurd is; V6: de fysiotherapeut komt bij
  een lage saturatie).
- Per schadelijke handeling wat een collega aan de telefoon zegt als je die voorstelt (zonder blinde term).
- De goede voorbeeldruns noemen in hun SBAR de kernwaarden zoals de monitor ze op dat moment toont (berekend door
  scripts/dev/ronde5_sbar.ts met de engine, nooit met de hand), met een duidelijke vraag.
- Daarna berekent de engine de interpretaties van de goede runs opnieuw (ronde 3), want de wachtrij van de
  verpleegkundige en de chirurg voor de re-exploratie kunnen het beloop verschuiven.
- Scenarioversie 0.6.0.

Idempotent. Draaien vanuit de projectmap: python3 scripts/dev/ronde5_content.py
"""
import json
import pathlib
import subprocess
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import ronde3_content  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parents[2]
SC = ROOT / 'content' / 'scenarios'
VERSION = '0.6.0'
LABEL = {
    'supervisor': ('Kinderintensivist (supervisor)', 'Intensivist (supervisor)'),
    'chirurg': ('Kindercardiothoracaal chirurg', 'Cardiothoracaal chirurg'),
    'cardioloog': ('Kindercardioloog', 'Cardioloog'),
    'anesthesioloog': ('Kinderanesthesioloog', 'Anesthesioloog'),
    'perfusionist': ('Perfusionist', 'Perfusionist'),
    'fysiotherapeut': ('Kinderfysiotherapeut', 'Fysiotherapeut'),
}


def cond(variable, op, value):
    return {'variable': variable, 'op': op, 'value': value}


# (scenario, role) -> changes: 'default' text and/or responses by index (when, text, comes); 'add' appends a response.
CALLS = {
    ('V2', 'supervisor'): {0: {'when': [cond('cvp', '>=', 11), cond('map', '<', 70), cond('drainRate', '<', 30)],
                              'text': 'Een CVD van {cvp} bij een MAP van {map} en drains van {drain} mL/u na hartchirurgie: denk aan tamponade. Laat een echo maken, geef volume als brug en bel direct de chirurg.'}},
    ('V3', 'chirurg'): {'default': 'Dank je. Drains {drain} mL/u; bel me als dat verandert.',
                        0: {'when': [cond('map', '<', 65), cond('drainRate', '<', 100)],
                            'text': 'Drains {drain} mL/u: geen aanwijzing voor een bloeding. Zoek de oorzaak van de lage druk.'}},
    ('V5', 'supervisor'): {0: {'text': 'Een tachycardie van {hr} per minuut met een MAP van {map}: welk ritme zie je, en hoe stabiel is hij? Is het een snel onregelmatig ritme met een dalende druk, lage output of ischemie, dan is dat instabiel: gesynchroniseerd cardioverteren; hij is al gesedeerd. Lukt het niet, nog een keer met meer energie. Daarna amiodaron en kijk naar kalium en magnesium.'}},
    ('V6', 'fysiotherapeut'): {'default': 'Ademhalingsoefeningen, ophoesten en mobiliseren kunnen helpen, eventueel met PEP. Zal ik langskomen?',
                               'add': {'when': [cond('spo2_display', '<', 93)], 'comes': True,
                                       'text': 'Een saturatie van {spo2} % kort na extubatie: ik kom ademhalingsoefeningen doen, laten ophoesten en mobiliseren, eventueel met PEP.'}},
    ('V7', 'supervisor'): {'default': 'Drains {drain} mL/u. Wat laat het stollingsonderzoek zien? Bel me als de productie toeneemt.'},
    ('K6', 'cardioloog'): {'default': 'Stuur me een ritmestrook als het ritme verandert; dan kijk ik mee.',
                           0: {'text': 'Een frequentie van {hr} kort na een VSD-sluiting: stuur me de ritmestrook. Is het een totaal AV-blok, pace dan en laat de drempels dagelijks testen; blijft het langer dan 7 tot 10 dagen bestaan, dan bespreken we een definitieve pacemaker.'}},
    ('K7', 'supervisor'): {0: {'text': 'Een tachycardie van {hr} per minuut bij een MAP van {map}, kort na de operatie: is hij regelmatig, en hoe verhouden de P-toppen zich tot het QRS? Past het bij JET, dan adrenaline zo laag als kan, koelen naar 35 °C, goed sederen en eventueel verslappen. Amiodaron starten. Als de frequentie zakt: atriaal pacen erboven.'}},
    ('K7', 'cardioloog'): {0: {'text': 'Een tachycardie van {hr} per minuut kort na de operatie: maak een atriaal ECG via de pacedraden om de relatie tussen P-toppen en QRS te zien. Is er AV-dissociatie, denk dan aan JET: cardioversie heeft dan geen zin; amiodaron en koelen, en atriaal pacen boven de frequentie.'}},
}

# Roles without an answer of their own in a case where their general answer misses the point (own check, round 5):
# the surgeon who placed the pacing wires, the surgeon hearing a fast rhythm or a low saturation, the paediatric
# cardiologist hearing a high PAP. No delay or general answer of their own: the register and the role apply.
NEW_CALLS = {
    ('K6', 'chirurg'): [{'when': [cond('hr', '<', 100)],
                         'text': 'Een frequentie van {hr} kort na een VSD-sluiting: pace via de epicardiale draden; er liggen atriale en ventriculaire draden. Laat de drempels testen en bel de kindercardioloog over het ritme. Bel me als de draden niet goed vangen.'}],
    ('K7', 'chirurg'): [{'when': [cond('hr', '>', 180)],
                         'text': 'Een tachycardie van {hr} per minuut kort na de operatie: laat de kindercardioloog naar het ritme kijken. Houd het kind koel en bouw de catecholamines af als het kan; bel me als de druk niet houdt.'}],
    ('V5', 'chirurg'): [{'when': [cond('hr', '>', 140)],
                         'text': 'Een tachycardie van {hr} per minuut na hartchirurgie: bij instabiliteit cardioverteren, en controleer kalium en magnesium. Overleg het ritme met de cardioloog; bel me als de drains of de druk veranderen.'}],
    ('V6', 'chirurg'): [{'when': [cond('spo2_display', '<', 93)],
                         'text': 'Een saturatie van {spo2} % na extubatie: dat is eerst voor de intensivist. Laat een thoraxfoto maken om een pneumothorax of vocht in de pleuraholte uit te sluiten, en bel me als de drains veranderen.'}],
    ('K1', 'cardioloog'): [{'when': [cond('pap_map_ratio', '>', 0.7)],
                            'text': 'Een PAP van {pap} bij een MAP van {map}: dan heeft de rechterkamer het zwaar. Eerst stabiliseren: zuurstof, goed sederen en iNO. Zodra het kind stabieler is, kom ik een echo maken: de functie van de rechterkamer en een restdefect.'}],
}

# What a colleague says on the phone when you propose a harmful action (no blind term of the case).
PHONE = {
    'K1': {
        'opnieuw_uitzuigen': 'Niet opnieuw uitzuigen nu: prikkels jagen de longvaatweerstand verder op. Eerst stabiliseren, goed sederen en zuurstof.',
        'ino_abrupt': 'Stop de iNO niet abrupt: dan schiet de longvaatweerstand terug omhoog. Bouw rustig af als het eraf moet.',
        'veel_vocht': 'Niet nog meer vocht: een overbelaste rechterkamer wordt er alleen maar groter van.',
        'systemische_vaatverwijder': 'Geen nitroglycerine: die verlaagt vooral de systeemdruk, en die heeft de rechterkamer nu juist nodig.',
        'fio2_omlaag': 'Houd de FiO2 hoog: zuurstof verlaagt de longvaatweerstand; nu terugschroeven maakt het erger.',
    },
    'K6': {
        'aai_bij_avblok': 'AAI helpt niet als de prikkel niet naar de kamers komt. Pace de kamers mee: DDD, of VVI.',
        'adrenaline_in_plaats_van_pacen': 'Adrenaline ophogen versnelt een trage kamerfrequentie nauwelijks en kost wel zuurstof. Ga eerst pacen; de draden liggen er.',
    },
    'K7': {
        'adrenaline_omhoog': 'Niet ophogen: meer catecholamine maakt deze tachycardie sneller. Bouw zo mogelijk af.',
        'cardioversie_bij_jet': 'Een schok gaat dit ritme niet beëindigen. Kijk eerst naar de relatie tussen P-toppen en QRS.',
        'opwarmen': 'Niet opwarmen: een hogere temperatuur versnelt dit ritme. Liever koelen.',
    },
    'V1': {
        'vasopressor_zonder_vulling': 'Liever eerst een vochtbolus: bij deze druk en deze vullingsdrukken verhoogt noradrenaline de MAP, maar niet het slagvolume. Kijk wat de druk na vocht doet.',
        'diureticum': 'Geen furosemide nu: dat haalt volume weg bij een lage druk en lage vullingsdrukken.',
        'vaatverwijder': 'Geen nitroglycerine bij deze lage druk: die verlaagt de preload nog verder.',
        'tienvoudig': 'Die dosis is tien keer te hoog. Controleer dosis en eenheid.',
    },
    'V2': {
        'diureticum_bij_tamponade': 'Geen furosemide: bij deze druk haal je volume weg dat het hart nu nodig heeft. Waarom is de CVD hoog?',
        'vaatverwijder': 'Geen vaatverwijder bij deze lage druk: het hart vult al slecht.',
        'alleen_vasopressor': 'Alleen de noradrenaline ophogen koopt hooguit even tijd. Wat is de oorzaak van de lage druk? Bel de chirurg als het niet snel beter wordt.',
    },
    'V3': {
        'overvullen': 'Niet nog meer vullen: de vullingsdrukken zijn al goed en meer vocht geeft weinig winst in druk.',
        'vaatverwijder': 'Geen vaatverwijder: de weerstand is al laag.',
        'tienvoudig': 'Die dosis is tien keer te hoog. Controleer dosis en eenheid.',
    },
    'V4': {
        'vullen_bij_hoge_vulling': 'Niet vullen: de vullingsdrukken zijn al hoog; meer vocht geeft vooral stuwing.',
        'vasopressor_zonder_inotroop': 'Alleen noradrenaline ophogen belast een zwakke kamer extra. Denk aan inotropie.',
        'vaatverwijder_bij_hypotensie': 'Geen nitroglycerine zolang de MAP zo laag is.',
    },
    'V5': {
        'ongesynchroniseerd': 'Niet ongesynchroniseerd schokken op een ritme met QRS-complexen: synchroniseer, anders kun je VF uitlokken.',
        'betablokker_bij_hypotensie': 'Geen bètablokker bij deze lage druk: die remt ook de contractiliteit.',
    },
    'V6': {
        'ademdepressie': 'Geen opiaat of sedativum nu: de patiënt ademt zelf en de saturatie is al laag; dat remt de ademhaling verder.',
        'vocht': 'Geen vocht: de circulatie is stabiel en vocht kan de longen natter maken.',
    },
    'V7': {
        'verdunnen': 'Niet nog meer kristalloïd: dat verdunt Hb en stollingsfactoren. Vervang bloedverlies met bloedproducten, op geleide van de stolling.',
        'vasopressor_zonder_volume': 'Eerst volume vervangen: het probleem is wat er de drains uit loopt, niet de vaattonus.',
    },
    'V8': {
        'compressies_voor_schok': 'Na hartchirurgie bij een gemonitorde stilstand met een schokbaar ritme eerst tot drie keer schokken, dan pas compressies.',
        'adrenaline_hoge_dosis': 'Geen 1 mg adrenaline nu: na hartchirurgie alleen een lage dosis, en niet vóór de schokken.',
        'synchroon_bij_vf': 'Niet synchroniseren: bij dit ritme vindt de defibrillator geen R-top en volgt er geen schok.',
    },
}

# Harmful actions where the direction itself is the point on the phone ("mag ik vullen?" at high filling pressures),
# whatever amount the score threshold allows for one test bolus.
PHONE_ALWAYS = {('V4', 'vullen_bij_hoge_vulling'), ('V6', 'vocht')}

# A clear question in the good runs where the request was not one (round 5 counts the question).
REQUEST = {'V7-goed': 'Graag je advies: wat is je drempel voor re-exploratie?'}
# Good runs whose assessment named a value that no longer held when calling (paced before the call).
ASSESS = {'K6-goed': 'HF was 65 vóór het pacen, hypotensie'}
WORD = {'map': 'MAP', 'hr': 'HF', 'spo2': 'saturatie', 'cvp': 'CVD', 'pap': 'PAP', 'drain': 'drains', 'rr': 'ademfrequentie'}
UNIT = {'spo2': ' %', 'drain': ' mL/u'}
ORDER = ['map', 'hr', 'spo2', 'cvp', 'pap', 'drain', 'rr']


def child(d):
    return d['population_profile']['population'] not in ('volwassene', 'adolescent')


def scenarios():
    for path in sorted(SC.glob('*.json')):
        d = json.loads(path.read_text())
        d['version'] = VERSION
        for c in d['available_actions']['calls']:
            if c['id'] == 'kindercardioloog':
                c['id'] = 'cardioloog'
            c['label'] = LABEL[c['id']][0 if child(d) else 1]
            fix = CALLS.get((d['id'], c['id']), {})
            if 'default' in fix:
                c['response'] = fix['default']
            for i, r in enumerate(c.get('responses', [])):
                if i in fix:
                    r.update({k: v for k, v in fix[i].items()})
            if 'add' in fix and not any(r['text'] == fix['add']['text'] for r in c.get('responses', [])):
                c.setdefault('responses', []).append(fix['add'])
        for (sid, role), responses in NEW_CALLS.items():
            if sid != d['id']:
                continue
            calls = d['available_actions']['calls']
            own = next((c for c in calls if c['id'] == role), None)
            if own is None:
                calls.append({'id': role, 'label': LABEL[role][0 if child(d) else 1], 'responses': responses})
            else:
                own['responses'] = responses
        for e in d['expected_actions']:
            for m in e['match']:
                if m.get('who'):
                    m['who'] = ['cardioloog' if w == 'kindercardioloog' else w for w in m['who']]
        for h in d['harmful_actions']:
            phone = PHONE.get(d['id'], {}).get(h['id'])
            if phone:
                h['phone'] = phone
            if (d['id'], h['id']) in PHONE_ALWAYS:
                h['phone_always'] = True
        ronde3_content.dump_scenario(path, d)
        print(d['id'], 'team en antwoorden bijgewerkt')


def good_runs():
    out = subprocess.run(['npx', 'vite-node', 'scripts/dev/ronde5_sbar.ts'], cwd=ROOT, check=True, capture_output=True, text=True).stdout
    values = json.loads(out[out.index('{'):])
    d = ronde3_content.load_runs()
    for r in d:
        calls = [a for a in r['actions'] if a['action']['type'] == 'call']
        for a, v in zip(calls, values.get(r['id'], [])):
            sbar = a['action']['sbar']
            base = sbar['s'].split('. MAP ')[0]
            if not v['arrest']:
                said = ', '.join(f"{WORD[k]} {v['values'][k]}{UNIT.get(k, '')}" for k in ORDER if k in v['values'])
                sbar['s'] = f'{base}. {said}'
            if r['id'] in REQUEST:
                sbar['r'] = REQUEST[r['id']]
            if r['id'] in ASSESS:
                sbar['a'] = ASSESS[r['id']]
            print(r['id'], a['t'], '|', sbar['s'], '|', sbar['r'])
    ronde3_content.dump_runs(d)


if __name__ == '__main__':
    scenarios()
    good_runs()
    ronde3_content.prepare_runs()
    ronde3_content.add_interpretations()
