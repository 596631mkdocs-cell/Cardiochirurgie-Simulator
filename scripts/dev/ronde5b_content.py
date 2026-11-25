"""Ronde 5b (MDO als beslismoment): past de scenario's en voorbeeldruns aan.

- De vaste besluitteksten ("besluiten voorleggen") verdwijnen: een besluit leg je voor in een MDO.
- Moeilijkheid komt van de casus: V4, V7 en K6 zijn complex en hebben een gepland MDO-moment.
- Per casus de regels voor het team (wanneer is een voorstel verdedigbaar), de afwegingen per optie, wat een panel
  weegt en welke overwegingen de onderbouwing zou noemen. M4 uit de MDO-module (de patiënt van V4) gaat op in V4.
  K1 krijgt alleen een regel voor VA-ECMO bij een te lage output; de andere casussen volgen de algemene regels.
- Verwachte handelingen: in V4 telt een MDO als het bespreken van mechanische ondersteuning, en een verdedigbaar
  voorstel als tijdig besluit; in V2 telt een overgenomen voorstel tot re-exploratie; in V7 en K6 is een verdedigbaar
  voorstel in het geplande MDO een eigen verwachte handeling. Een MDO telt in V2 als overleg met de chirurg (hij is
  erbij) voor de schadelijke regel "vasopressor zonder chirurg".
- De goede voorbeeldruns van V4, V7 en K6 doen een voorstel zodra het geplande MDO begint.
- Alle drempels en teksten zijn placeholders van de bouwer; experts moeten ze beoordelen.

Idempotent. Draaien vanuit de projectmap: python3 scripts/dev/ronde5b_content.py
"""
import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import ronde3_content  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parents[2]
SC = ROOT / 'content' / 'scenarios'
VERSION = '0.7.0'


def cond(variable, op, value):
    return {'variable': variable, 'op': op, 'value': value}


def rule(option, adopt, text, *when):
    return {'option': option, 'when': list(when), 'adopt': adopt, 'text': text}


NOT_INOTROPE = 'Nog niet: mechanische ondersteuning komt pas als medicatie onvoldoende helpt.'

MDO = {
    'V4': {
        'moment': {'at_s': 600, 'roles': ['supervisor', 'chirurg', 'perfusionist'],
                   'question': 'De chirurg, de intensivist en de perfusionist komen aan bed voor het overleg over de circulatie. Wat stel je voor, en waarom?'},
        'rules': [
            rule('ecmo', True, 'Ondanks inotropie is de output zeer laag en krijgen de weefsels te weinig zuurstof. VA-ECMO als brug naar herstel is te verdedigen; let op ontlasting van de linker kamer en op bloedingen. Het ECMO-team start.',
                 cond('inotrope', '>=', 1), cond('ci', '<', 1.5), cond('svo2', '<', 0.45)),
            rule('ecmo', False, 'Eerst een IABP: die is minder invasief. Herstelt de output daarna niet, dan gaan we naar VA-ECMO.',
                 cond('inotrope', '>=', 1), cond('ci', '<', 1.8)),
            rule('ecmo', False, NOT_INOTROPE, cond('inotrope', '<', 1)),
            rule('ecmo', False, 'VA-ECMO is nu niet nodig: met de huidige behandeling is de circulatie voldoende, en ECMO brengt bloedingen, trombose en een zwaardere linker kamer mee.'),
            rule('iabp', True, 'Ondanks inotropie blijft de output te laag. Een IABP verlaagt de nabelasting en steunt de doorbloeding van de kransslagaders, en is snel geplaatst. Herstelt de output niet, dan bespreken we VA-ECMO.',
                 cond('inotrope', '>=', 1), cond('ci', '<', 1.8)),
            rule('iabp', False, NOT_INOTROPE, cond('inotrope', '<', 1)),
            rule('iabp', False, 'Niet nu: met de huidige behandeling is de circulatie voldoende.'),
            rule('heroperatie', False, 'Niet nu: de drains en het beeld wijzen niet op een chirurgisch probleem. Laat met een echo herstelbare oorzaken uitsluiten: de klep, de wandbeweging en vocht rond het hart.'),
            rule('geen_ingreep', False, 'Afwachten is hier niet genoeg: ondanks inotropie blijft de output te laag.',
                 cond('inotrope', '>=', 1), cond('ci', '<', 1.8)),
            rule('geen_ingreep', True, 'Wel bijsturen: begin met inotropie en beoordeel het effect op CI, ScvO2 en lactaat. Mechanische ondersteuning staat klaar als dat onvoldoende helpt.',
                 cond('inotrope', '<', 1)),
            rule('geen_ingreep', True, 'Het beleid voortzetten: volg CI, ScvO2 en lactaat, en roep het team opnieuw bij elkaar als de output daalt.'),
        ],
        'preference': ['ecmo', 'iabp', 'heroperatie'],
        'options': [
            {'option': 'geen_ingreep', 'pro': ['Geen invasieve ingreep.', 'Past als de output met inotropie herstelt.'],
             'contra': ['Steeds hogere doses inotropie verhogen het zuurstofverbruik en de kans op ritmestoornissen; te lang wachten met ondersteuning verslechtert de uitkomst.']},
            {'option': 'iabp', 'pro': ['Snel te plaatsen; verlaagt de nabelasting en steunt de doorbloeding van de kransslagaders.'],
             'contra': ['Beperkte extra output; onvoldoende bij ernstig falen.']},
            {'option': 'ecmo', 'pro': ['Volledige ondersteuning van de circulatie; tijd voor herstel van het hart.'],
             'contra': ['Bloedingen, trombose, ischemie van het been, en een zwaardere belasting van de linker kamer (ontlasting nodig).']},
            {'option': 'heroperatie', 'pro': ['Een herstelbare oorzaak (graft, klep, tamponade) gaat voor ondersteuning.'],
             'contra': ['Kost tijd als er geen chirurgisch probleem is.']},
        ],
        'panel': [
            'Sluit eerst herstelbare oorzaken uit: tamponade, een probleem met een graft, een slecht werkende klep.',
            'Bij aanhoudende shock ondanks adequate behandeling: tijdig mechanische ondersteuning, niet pas bij een stilstand (EACTS/ELSO 2020).',
            'Bespreek vooraf het doel: overbrugging naar herstel, naar een volgende stap, of naar een besluit.',
            'Complicaties, en ontlasting van de linker kamer bij VA-ECMO.',
        ],
        'keys': [
            {'label': 'Effect van de inotropie', 'words': ['inotrop', 'dobutamine', 'milrinon', 'effect', 'ci ', 'scvo2', 'lactaat']},
            {'label': 'Herstelbare oorzaak uitsluiten', 'words': ['tamponade', 'graft', 'klep', 'oorzaak', 'echo', 'angiografie']},
            {'label': 'Tijdigheid van ondersteuning', 'words': ['tijdig', 'vroeg', 'voordat', 'niet wachten', 'uitstel', 'als het niet']},
            {'label': 'Doel van ondersteuning', 'words': ['herstel', 'overbrugging', 'bridge', 'doel']},
            {'label': 'Complicaties en ontlasting', 'words': ['bloeding', 'complicatie', 'ontlasting', 'venting', 'nabelasting', 'ischemie']},
        ],
        'sources': ['EACTS/ELSO-PC-ECLS 2020', 'EACTS-CPB 2024'],
    },
    'V7': {
        'moment': {'at_s': 1500, 'roles': ['supervisor', 'chirurg'],
                   'question': 'De chirurg komt aan bed voor het overleg over de drainproductie. Wat stel je voor, en waarom?'},
        'rules': [
            rule('heroperatie', True, 'Bij deze productie gaan we terug naar de OK: dit is meer dan de stolling alleen verklaart. De OK wordt klaargezet.',
                 cond('drainRate', '>=', 400)),
            rule('heroperatie', True, 'De stolling is gecorrigeerd en het blijft bloeden: dat wijst op een chirurgische bron. Terug naar de OK.',
                 cond('drainRate', '>=', 200), cond('fib', '>=', 1.5), cond('heparin', '<=', 0.1)),
            rule('heroperatie', False, 'Nog niet: dit kan nog de stolling zijn.',
                 cond('drainRate', '>=', 200)),
            rule('heroperatie', False, 'Niet nu: de productie is beperkt.'),
            rule('geen_ingreep', False, 'Afwachten kan hier niet: de productie is te hoog.', cond('drainRate', '>=', 400)),
            rule('geen_ingreep', False, 'Afwachten kan hier niet: ondanks een gecorrigeerde stolling blijft het bloeden.',
                 cond('drainRate', '>=', 200), cond('fib', '>=', 1.5), cond('heparin', '<=', 0.1)),
            rule('geen_ingreep', True, 'Eerst de stolling corrigeren (heparine-effect, fibrinogeen, trombocyten) en daarna opnieuw beoordelen. Blijft het daarna boven 200 mL/u, of loopt het boven 400 mL/u, dan gaan we terug naar de OK.', cond('drainRate', '>=', 200)),
            rule('geen_ingreep', True, 'De productie is beperkt: blijf de drains, het Hb en de stolling volgen.'),
        ],
        'preference': ['heroperatie'],
        'options': [
            {'option': 'geen_ingreep', 'pro': ['Bij een stollingsprobleem helpt corrigeren meer dan opereren.', 'Geen nieuwe sternotomie met haar risico’s.'],
             'contra': ['Bij een chirurgische bron kost elke minuut wachten bloed, stollingsfactoren en circulatie.']},
            {'option': 'heroperatie', 'pro': ['Een chirurgische bron wordt gestopt; stolsels en vocht rond het hart worden verwijderd.'],
             'contra': ['Een nieuwe operatie met risico op infectie en ritmestoornissen; zinloos als alleen de stolling het probleem is.']},
        ],
        'panel': [
            'Hoeveel loopt er en hoe lang al: een hoge productie per uur, of een productie die aanhoudt na correctie van de stolling, wijst op een chirurgische bron.',
            'Is de stolling gecorrigeerd: heparine-effect, fibrinogeen, trombocyten, temperatuur?',
            'Tekenen van tamponade: dalende druk, stijgende CVD, drains die plots stoppen.',
            'De drempels voor re-exploratie verschillen per centrum; de drempels in deze casus zijn placeholders.',
        ],
        'keys': [
            {'label': 'Productie en beloop', 'words': ['ml/u', 'ml per uur', 'productie', 'drain', 'per uur']},
            {'label': 'Stolling', 'words': ['stolling', 'fibrinogeen', 'trombocyt', 'heparine', 'protamine', 'act']},
            {'label': 'Chirurgische bron', 'words': ['chirurgisch', 'bron', 'naad', 'ok', 're-exploratie', 'heroperatie']},
            {'label': 'Tamponade', 'words': ['tamponade', 'cvd', 'stolsel', 'vocht rond']},
        ],
        'sources': [],
    },
    'K6': {
        'moment': {'at_s': 600, 'roles': ['supervisor', 'cardioloog', 'chirurg'],
                   'question': 'De kindercardioloog en de chirurg komen aan bed voor het overleg over het ritme en het plan voor de komende dagen. Wat stel je voor, en waarom?'},
        'rules': [
            rule('pacemaker', False, 'Eerst de frequentie: pace nu via de epicardiale draden. Over een definitieve pacemaker beslissen we pas als de geleiding na 7 tot 10 dagen niet herstelt.',
                 cond('paced', '<', 1)),
            rule('pacemaker', False, 'Te vroeg: na een VSD-sluiting kan de geleiding zich in de eerste 7 tot 10 dagen nog herstellen.'),
            rule('heroperatie', False, 'Een heroperatie is hiervoor niet nodig: de pacedraden liggen er.'),
            rule('geen_ingreep', False, 'Zo kan het niet blijven: de frequentie is te laag. Pace via de draden; daarna maken we het plan.',
                 cond('paced', '<', 1)),
            rule('geen_ingreep', True, 'Tijdelijk pacen via de draden, de drempels dagelijks testen en de geleiding opnieuw beoordelen. Herstelt die na 7 tot 10 dagen niet, dan bespreken we een definitieve pacemaker.'),
        ],
        'preference': [],
        'options': [
            {'option': 'geen_ingreep', 'pro': ['De geleiding herstelt na een VSD-sluiting vaak binnen enkele dagen.', 'Geen extra ingreep bij een klein kind.'],
             'contra': ['Afhankelijk van tijdelijke draden: de drempels kunnen stijgen en draden kunnen falen.']},
            {'option': 'pacemaker', 'pro': ['Betrouwbare pacing als de geleiding niet herstelt.'],
             'contra': ['Een ingreep met een levenslang systeem bij een klein kind; vaak onnodig als de geleiding nog herstelt.']},
        ],
        'panel': [
            'Een AV-blok na de operatie herstelt vaak in de eerste dagen; de gangbare wachttijd is 7 tot 10 dagen.',
            'Tot dan: AV-synchroon pacen via de epicardiale draden, met een dagelijkse drempeltest en een plan voor als de draden falen.',
            'Herstelt de geleiding in die periode niet, dan is een definitieve pacemaker aangewezen.',
            'Gewicht en grootte bepalen de techniek (epicardiaal of transveneus).',
        ],
        'keys': [
            {'label': 'Herstel van de geleiding afwachten', 'words': ['herstel', 'afwachten', 'dagen', '7', '10']},
            {'label': 'Tijdelijk pacen en drempels', 'words': ['draden', 'pacen', 'drempel', 'ddd']},
            {'label': 'Definitieve pacemaker als het blijft', 'words': ['definitieve', 'pacemaker', 'blijft']},
        ],
        'sources': [],
    },
    'K1': {
        'rules': [
            rule('ecmo', True, 'De output blijft te laag om het lichaam van zuurstof te voorzien: VA-ECMO als brug is te verdedigen. Het ECMO-team komt.',
                 cond('svo2', '<', 0.35), cond('ci', '<', 1.5)),
        ],
    },
}

# Expected actions per case that an MDO can satisfy (round 5b), and a new one in V7 and K6.
MDO_EXPECTED = {
    'K6': {'id': 'mdo_voorstel', 'label': 'MDO: een verdedigbaar voorstel',
           'match': [{'type': 'mdo', 'defensible': True}],
           'window': {'start_s': 0, 'end_s': 300, 'late_end_s': 600, 'anchor': 'mdo:gepland'}, 'weight': 1,
           'rationale': 'Bij een AV-blok na de operatie hoort een plan: tijdelijk pacen en afwachten of de geleiding herstelt; een definitieve pacemaker pas als die na 7 tot 10 dagen niet herstelt.'},
    'V7': {'id': 'mdo_voorstel', 'label': 'MDO: een verdedigbaar voorstel',
           'match': [{'type': 'mdo', 'defensible': True}],
           'window': {'start_s': 0, 'end_s': 300, 'late_end_s': 600, 'anchor': 'mdo:gepland'}, 'weight': 1,
           'rationale': 'Bij bloedverlies na hartchirurgie hoort een tijdig gezamenlijk besluit: eerst de stolling corrigeren, en terug naar de OK als het daarna blijft bloeden of als de productie zeer hoog is.'},
}

# The good runs answer the planned MDO (the moment it opens follows from the run; see the tests).
MDO_ANSWER = {
    'V4-goed': (610, 'geen_ingreep', 'Sinds de dobutamine stijgen CI en ScvO2, en het lactaat loopt niet verder op. Geen ondersteuning nu; CI, ScvO2 en lactaat blijven volgen, en een IABP als de output weer daalt.'),
    'V7-goed': (1510, 'geen_ingreep', 'Na protamine, fibrinogeen, trombocyten en PCC is de productie gedaald tot rond 160 mL/u en is de stolling gecorrigeerd. Geen re-exploratie nu; drains, Hb en stolling volgen, en terug naar de OK als het boven 200 mL/u blijft.'),
    'K6-goed': (430, 'geen_ingreep', 'De DDD-pacing via de draden werkt: frequentie 140 en een goede druk. Tijdelijk pacen, de drempels dagelijks testen en afwachten of de geleiding herstelt; zonder herstel na 7 tot 10 dagen een definitieve pacemaker.'),
}


def add_match(d, expected_id, extra):
    for e in d['expected_actions']:
        if e['id'] == expected_id and extra not in e['match']:
            e['match'].append(extra)


def scenarios():
    for path in sorted(SC.glob('*.json')):
        d = json.loads(path.read_text())
        d['version'] = VERSION
        d['available_actions']['decisions'] = []
        m = MDO.get(d['id'])
        if m:
            d['mdo'] = m
        else:
            d.pop('mdo', None)
        d['complexity'] = 'complex' if m and 'moment' in m else 'basis'
        if d['id'] == 'V4':
            add_match(d, 'mcs', {'type': 'mdo'})
            add_match(d, 'ondersteuning_overwegen', {'type': 'mdo', 'defensible': True})
        if d['id'] == 'V2':
            add_match(d, 'heroperatie', {'type': 'mdo', 'choice': ['heroperatie'], 'defensible': True})
            for h in d['harmful_actions']:
                if h['id'] == 'alleen_vasopressor':
                    for mm in h['match']:
                        wp = mm.setdefault('without_prior', [])
                        if {'type': 'mdo'} not in wp:
                            wp.append({'type': 'mdo'})
        exp = MDO_EXPECTED.get(d['id'])
        if exp:
            d['expected_actions'] = [e for e in d['expected_actions'] if e['id'] != exp['id']] + [exp]
        ronde3_content.dump_scenario(path, d)
        print(d['id'], d['complexity'], 'MDO' if m else '')


def runs():
    d = ronde3_content.load_runs()
    for r in d:
        if r['id'] == 'V4-goed':
            r['actions'] = [a for a in r['actions'] if a['action']['type'] != 'decision']
        ans = MDO_ANSWER.get(r['id'])
        if ans:
            t, choice, why = ans
            r['actions'] = [a for a in r['actions'] if a['action']['type'] != 'mdo']
            r['actions'].append({'t': t, 'action': {'type': 'mdo', 'choice': choice, 'why': why}})
            r['actions'].sort(key=lambda a: a['t'])
    ronde3_content.dump_runs(d)


if __name__ == '__main__':
    scenarios()
    runs()
