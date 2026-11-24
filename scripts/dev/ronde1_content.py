"""Ronde 1 (eerlijke beoordeling): past de scenario's en voorbeeldruns aan.

- Tijdvensters krijgen een anker: het eerste herkenbare signaal (melding of monitoralarm) in plaats van t = 0.
  De absolute eindtijden blijven gelijk; handelingen vóór het signaal tellen niet meer mee.
- Kritieke stappen (critical): een gemiste of te late kritieke stap telt mee in de veiligheid.
- Overleg: collega's antwoorden op wat de beller op dat moment ziet (responses met voorwaarden) en vragen door bij een
  onvolledige SBAR. Hulp vragen telt alleen met een volledige SBAR. Het reanimatieteam is geen belkeuze meer: dat is
  het reanimatiesein (één handeling).
- Beslismomenten voor de debrief (2-3 per scenario, aan het eigen beloop gekoppeld).

Idempotent: opnieuw draaien verandert niets. Draaien vanuit de projectmap: python3 scripts/dev/ronde1_content.py
"""
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[2]
SC = ROOT / 'content' / 'scenarios'

# Anker per scenario: id van de eerste waarneembare gebeurtenis (of 'start' als het probleem bij de overdracht al zichtbaar is).
ANCHOR = {'K1': 'uitzuigen', 'K6': 'avblok', 'K7': 'jet', 'V1': 'start', 'V2': 'stolsels', 'V3': 'vasoplegie', 'V4': 'stunning',
          'V5': 'af', 'V6': 'atelectase', 'V7': 'drains', 'V8': 'vf'}
# Afwijkende ankers per verwachte handeling (V8: na de eerste schok, na herstel van de circulatie).
ANCHOR_OVERRIDE = {('V8', 'ritmecontrole'): ('schok', 0, 120, 240), ('V8', 'post_rosc'): ('rosc', 0, 600, 900)}
CRITICAL = {'K1': ['fio2'], 'K6': ['pacen', 'sbar'], 'K7': ['catecholamines_omlaag'], 'V1': ['vocht', 'sbar'],
            'V2': ['chirurg', 'heroperatie', 'sbar'], 'V3': ['vasopressor'], 'V4': ['inotropie'], 'V5': ['cardioversie', 'sbar'],
            'V6': ['zuurstof', 'sbar'], 'V7': ['transfusie', 'chirurg'], 'V8': ['alarm', 'eerste_schok']}

C = lambda v, op, x: {'variable': v, 'op': op, 'value': x}  # noqa: E731

# Antwoorden: (voorwaarden, tekst, komt) per collega, plus het standaardantwoord als niets van toepassing is.
CALLS = {
    'K1': {
        'supervisor': ([([C('pap_map_ratio', '>', 0.7)], 'Een PAP van {pap} bij een MAP van {map} en een saturatie van {spo2} %: dat past bij een pulmonale hypertensieve crisis. FiO2 naar 1,0, handmatig of met de beademing hyperventileren, fentanyl 1–2 µg/kg, iNO 20 ppm starten. Steun zo nodig de systemische druk. Ik kom eraan.', True)],
                       'Ik hoor een MAP van {map}, een PAP van {pap} en een saturatie van {spo2} %. Hoe verhoudt de PAP zich tot de systemische druk, en wat doet het kind als je het prikkelt? Bel me direct als het verandert.'),
        'chirurg': ([([C('pap_map_ratio', '>', 0.7)], 'Bekend risico na een groot VSD. Echo om een restdefect uit te sluiten zodra het kind stabieler is.', False)],
                    'Dank je voor de melding. Bel me als de drukken of de saturatie veranderen.'),
    },
    'K6': {
        'supervisor': ([([C('hr', '<', 100)], 'Een frequentie van {hr} bij een MAP van {map}, kort na een VSD-sluiting: kijk naar de P-toppen. Is het een totaal AV-blok, pace dan via de draden, DDD, frequentie rond de 140. Laat de drempels testen en bel de kindercardioloog.', False)],
                       'Ik hoor een frequentie van {hr} en een MAP van {map}. Wat zie je op het ECG? Bel me direct als het ritme of de frequentie verandert.'),
        'kindercardioloog': ([([C('hr', '<', 100)], 'Ik beoordeel het ECG. Blijft het AV-blok langer dan 7 tot 10 dagen bestaan, dan bespreken we een definitieve pacemaker.', False)],
                             'Stuur me een ECG als het ritme verandert; dan kijk ik mee.'),
    },
    'K7': {
        'supervisor': ([([C('hr', '>', 180)], 'Een regelmatige tachycardie van {hr} per minuut bij een MAP van {map}, kort na de operatie: kijk naar de relatie tussen P-toppen en QRS. Past het bij JET, dan adrenaline zo laag als kan, koelen naar 35 °C, goed sederen en eventueel verslappen. Amiodaron starten. Als de frequentie zakt: atriaal pacen erboven.', False)],
                       'Ik hoor een frequentie van {hr} en een MAP van {map}. Wat zie je op het ECG? Bel me direct als het ritme verandert.'),
        'kindercardioloog': ([([C('hr', '>', 180)], 'Het atriale ECG via de pacedraden laat AV-dissociatie zien: JET. Cardioversie heeft geen zin; amiodaron en koelen, en pacen boven de JET-frequentie.', False)],
                             'Maak een atriaal ECG via de pacedraden als het ritme verandert; dan kijk ik mee.'),
    },
    'V1': {
        'supervisor': ([([C('map', '<', 70)], 'Een MAP van {map} met een CVD van {cvp} en een frequentie van {hr}: hoe staat het met de vulling? Bij ondervulling: vocht in porties en telkens evalueren (CVD, MAP, HF en de polsdrukvariatie). Controleer de drains en het Hb op een bloeding.', False)],
                       'MAP {map}, frequentie {hr}, CVD {cvp}: dat klinkt nu acceptabel. Blijf evalueren en bel me als de druk zakt.'),
        'chirurg': ([([C('map', '<', 70)], 'Drains niet verdacht voor een bloeding? Dan eerst vullen. Bel terug als de drainproductie stijgt of plots stopt.', False)],
                    'Dank je. Bel me als de drainproductie stijgt of plots stopt.'),
    },
    'V2': {
        'supervisor': ([([C('cvp', '>=', 11), C('map', '<', 70)], 'Een CVD van {cvp} bij een MAP van {map} en stille drains na hartchirurgie: denk aan tamponade. Laat een echo maken, geef volume als brug en bel direct de chirurg.', False)],
                       'Ik hoor een MAP van {map} en een CVD van {cvp}. Hoe lopen de drains, en wat zie je op de echo? Bel direct terug als de druk verder daalt.'),
        'chirurg': ([([C('arrest', '>=', 1)], 'Ik kom direct. Resternotomie hier op de IC; leg de set klaar.', True),
                     ([C('cvp', '>=', 11), C('map', '<', 70)], 'Ik kom. Bereid de patiënt voor op re-exploratie; de OK wordt klaargezet. Als hij een circulatiestilstand krijgt of de druk niet meer houdt: resternotomie hier op de IC, de set ligt klaar.', True)],
                    'Ik hoor het. Houd de drains en de druk in de gaten en bel me direct als de drains stoppen of de druk zakt.'),
    },
    'V3': {
        'supervisor': ([([C('map', '<', 65)], 'Een MAP van {map} met een frequentie van {hr} en een CVD van {cvp}: hoe zijn de extremiteiten en de output? Warm, hoge output en lage SVR passen bij vasoplegie: titreer noradrenaline op MAP ≥ 65 en overweeg vasopressine als de dosis hoog oploopt. Niet blijven vullen als de vullingsdrukken al goed zijn.', False)],
                       'MAP {map} en frequentie {hr}: houd het in de gaten en bel me als de druk zakt.'),
        'chirurg': ([([C('map', '<', 65)], 'Drains rustig ({drain} mL/u), geen aanwijzing voor een bloeding. Zoek de oorzaak van de lage druk.', False)],
                    'Dank je. De drains lopen rustig; bel me als dat verandert.'),
    },
    'V4': {
        'supervisor': ([([C('cvp', '>=', 11), C('map', '<', 70)], 'Een MAP van {map} met een CVD van {cvp} en een PAP van {pap}: hoge vullingsdrukken bij een krappe druk. Laat de output meten of een echo maken; is de output laag, start dan inotropie (bijvoorbeeld dobutamine of milrinon) en evalueer CI, ScvO2 en lactaat. Niet vullen bij deze vullingsdrukken.', False)],
                       'Ik hoor een MAP van {map} en een CVD van {cvp}. Hoe zijn de perfusie en de urineproductie? Bel me met een output-meting of een veneus bloedgas.'),
        'chirurg': ([([C('cvp', '>=', 11), C('map', '<', 70)], 'Echo laten maken: kleplijden of tamponade uitsluiten. Bij onvoldoende effect van inotropie bespreken we een intra-aortale ballonpomp.', False)],
                    'Dank je. Laat het me weten als de output tekortschiet; dan kijk ik mee.'),
    },
    'V5': {
        'supervisor': ([([C('hr', '>', 140)], 'Een onregelmatige tachycardie van {hr} per minuut met een MAP van {map}: hoe stabiel is hij? Bij een dalende druk, lage output of ischemie is dat instabiel: gesynchroniseerd cardioverteren; hij is al gesedeerd. Lukt het niet, nog een keer met meer energie. Daarna amiodaron en kijk naar kalium en magnesium.', False)],
                       'Ik hoor een frequentie van {hr} en een MAP van {map}. Wat zie je op het ECG? Bel me direct als het ritme verandert.'),
        'cardioloog': ([([C('hr', '>', 140)], 'Bij instabiliteit eerst cardioversie. Als het recidiveert: amiodaron. Antistolling bespreken we als het ritme blijft terugkomen.', False)],
                       'Stuur me een ECG als het ritme verandert; dan kijk ik mee.'),
    },
    'V6': {
        'supervisor': ([([C('spo2_display', '<', 93)], 'Een saturatie van {spo2} % met een ademfrequentie van {rr} kort na extubatie: denk aan atelectase of sputumretentie. Verhoog de zuurstof en start CPAP of NIV als dat onvoldoende helpt. Laat een bloedgas en een thoraxfoto maken, zet de fysiotherapeut in en geef geen extra opioïden. Bel als de saturatie laag blijft.', False)],
                       'Saturatie {spo2} % en ademfrequentie {rr}: houd het in de gaten en bel me als de saturatie zakt.'),
    },
    'V7': {
        'supervisor': ([([C('drainRate', '>', 200)], 'Drains {drain} mL/u na een lange pomptijd: denk aan rest-heparine, laag fibrinogeen en trombocyten. Stuur op het stollingsonderzoek, geef protamine als de ACT verlengd is, en houd hem warm.', False)],
                       'Ik hoor het. Hoeveel lopen de drains, en wat laat het stollingsonderzoek zien? Bel me als de productie toeneemt.'),
        'chirurg': ([([C('drainRate', '>', 200)], 'Corrigeer eerst de stolling. Blijft het boven de 200 mL/u of komen er stolsels en zakt de druk: dan gaan we terug naar de OK.', False)],
                    'Dank je. Bel me als de drains harder gaan lopen of de druk zakt.'),
    },
    'V8': {
        'supervisor': ([([C('arrest', '>=', 1)], 'Ik hoor dat hij geen output heeft. Gemonitord VF na hartchirurgie: drie schokken direct na elkaar, daarna compressies en amiodaron 300 mg. Adrenaline alleen in lage dosis, en pas later. Denk aan resternotomie. Ik kom.', True),
                        ([C('rosc_count', '>=', 1)], 'Goed dat hij terug is. Na de stilstand is het myocard gestund: ondersteun de druk zonder te laten doorschieten, maak een bloedgas en een ECG, en zoek de oorzaak.', True)],
                       'Ik hoor een MAP van {map} en een frequentie van {hr}. Wat zie je op het ECG? Bel me direct als er iets verandert.'),
        'chirurg': ([([C('arrest', '>=', 1)], 'Ik kom eraan. Leg de resternotomieset klaar; als drie schokken niet helpen, open ik binnen vijf minuten.', True),
                     ([C('rosc_count', '>=', 1)], 'Ik kom kijken. Let op de drains en de druk; na een reanimatie kan het gaan bloeden.', True)],
                    'Dank je voor het bericht. Bel me direct als er iets verandert.'),
    },
}

MOMENTS = {
    'K1': [('uitzuigen', 'Direct na het uitzuigen werd het kind onrustig en verkleurde het. Wat zag je op de monitor, welke verklaringen overwoog je en wat deed je als eerste?'),
           ('onrust', 'Het kind bleef onrustig en ademde tegen de beademing in. Wat had je toen al ingezet, en hoe beoordeelde je of het werkte?'),
           ('tweede_crisis', 'De PAP steeg opnieuw tot boven de systemische druk. Wat voegde je toe, en wat liet je bewust achterwege?')],
    'K6': [('start', 'Bij de overdracht: welke ritmeproblemen verwachtte je na deze operatie, en wat controleerde je aan de pacedraden en de pacemaker?'),
           ('avblok', 'De frequentie zakte plots. Hoe stelde je de diagnose, en hoe snel kwam je tot een behandeling?'),
           ('ontsnapping_trager', 'De frequentie zakte verder en de complexen werden breder. Wat deed je op dat moment, en waarom?')],
    'K7': [('start', 'Bij de overdracht: welke medicatie en welke temperatuur had het kind, en wat betekende dat voor het risico op ritmestoornissen?'),
           ('jet', 'Er ontstond een snelle, regelmatige tachycardie. Hoe kwam je tot een diagnose, en welke uitlokkende factoren pakte je als eerste aan?'),
           ('jet_falen', 'Het kind werd grauw en het lactaat steeg. Wat had je tot dan toe gedaan, en wat was je volgende stap?')],
    'V1': [('start', 'Bij de overdracht: welke gegevens wogen het zwaarst in je eerste inschatting van de circulatie?'),
           ('na:vocht', 'Na je eerste vochtbolus: waarop beoordeelde je het effect, en wanneer besloot je opnieuw te vullen of te stoppen?'),
           ('verlies_neemt_toe', 'De bloeddruk bleef zakken en de patiënt werd bleek en klam. Wat was op dat moment je werkhypothese?')],
    'V2': [('stolsels', 'De drains liepen bijna niet meer en er zaten stolsels in. Wat betekende dat voor jou, en welke verklaringen hield je open?'),
           ('oligurie', 'Bij de melding van weinig urine: hoe paste dat in je beeld van de circulatie, en wat deed je ermee?'),
           ('bloeding_neemt_toe', 'De druk zakte verder. Wat was je plan, en wie had je op dat moment al ingeschakeld?')],
    'V3': [('vasoplegie', 'De bloeddruk zakte terwijl de patiënt warm aanvoelde. Welke oorzaken van hypotensie overwoog je, en hoe onderscheidde je ze?'),
           ('na:vasopressor', 'Na het ophogen van de vasopressor: welk doel had je, en hoe controleerde je of de perfusie verbeterde?'),
           ('vasoplegie_ernstig', 'De druk zakte verder ondanks je behandeling. Wat was je volgende stap, en waarom?')],
    'V4': [('stunning', 'De urineproductie nam af en de extremiteiten werden koud. Welke gegevens had je nodig om de oorzaak te bepalen?'),
           ('na:inotropie', 'Na het starten van de inotropie: hoe beoordeelde je het effect, en wanneer was het genoeg?'),
           ('ischemie', 'De patiënt werd grauw en het lactaat steeg. Wat had je tot dan toe gedaan, en wat besloot je toen?')],
    'V5': [('af', 'Er ontstond een snelle, onregelmatige tachycardie met een dalende druk. Hoe beoordeelde je of de patiënt stabiel was, en wat besloot je?'),
           ('na:cardioversie', 'Na de cardioversie: wat controleerde je, en hoe voorkwam je een recidief?'),
           ('af_ischemie', 'De patiënt werd grauw en klam en de druk zakte verder. Wat had je tot dan toe gedaan, en wat was je volgende stap?')],
    'V6': [('atelectase', 'De patiënt was kortademig en kon moeilijk doorzuchten. Wat onderzocht je, en welke oorzaken hield je open?'),
           ('na:zuurstof', 'Na het ophogen van de zuurstof: hoe beoordeelde je of het genoeg was, en wanneer koos je voor positieve druk?'),
           ('uitputting', 'De patiënt werd blauw en reageerde slecht. Wat had je tot dan toe gedaan, en wat besloot je toen?')],
    'V7': [('drains', 'De drains liepen flink, helderrood en zonder stolsels. Welke oorzaken van de bloeding overwoog je, en waarop baseerde je je eerste behandeling?'),
           ('na:stollingslab', 'Na je aanvraag van het stollingsonderzoek: wat deed je in de tijd tot de uitslag er was, en welke waarden stuurden daarna je keuzes?'),
           ('naadlijn', 'De drains liepen ineens harder, met stolsels. Wat betekende dat, en wat besprak je met de chirurg?')],
    'V8': [('vf', 'Het ECG werd chaotisch en de arteriële curve vlak. Wat deed je in de eerste minuut, en in welke volgorde?'),
           ('schok', 'Na de eerste schok: hoe beoordeelde je of het gelukt was, en wanneer koos je voor een volgende schok of voor compressies?'),
           ('rosc', 'Na het herstel van de circulatie: welke doelen stelde je, en hoe voorkwam je dat de druk doorschoot?')],
}


def patch(s: dict) -> None:
    sid = s['id']
    tl = {t['id']: t['t_s'] for t in s['timeline']}
    anchor = ANCHOR[sid]
    shift = 0 if anchor == 'start' else tl[anchor]
    s.setdefault('anchors', [])
    for e in s['expected_actions']:
        w = e['window']
        if 'anchor' not in w:
            ov = ANCHOR_OVERRIDE.get((sid, e['id']))
            if ov:
                e['window'] = {'start_s': ov[1], 'end_s': ov[2], 'late_end_s': ov[3], 'anchor': ov[0]}
            else:
                e['window'] = {'start_s': max(0, w['start_s'] - shift), 'end_s': w['end_s'] - shift,
                               'late_end_s': w.get('late_end_s', w['end_s']) - shift, 'anchor': anchor}
        if e['id'] in CRITICAL[sid]:
            e['critical'] = True
        # Help counts only when the colleague could act on it: a complete SBAR (except in V8, see below).
        for m in e['match']:
            if m['type'] == 'call' and not (sid == 'V8'):
                m['sbar_complete'] = True
    calls = s['available_actions']['calls']
    if sid == 'V8':
        s['available_actions']['calls'] = calls = [c for c in calls if c['id'] != 'reanimatieteam']
        for e in s['expected_actions']:
            if e['id'] == 'alarm':
                e.update({'label': 'Reanimatiesein geven', 'match': [{'type': 'rea_alarm'}],
                          'rationale': 'Direct hulp halen bij een circulatiestilstand: het reanimatieteam komt op één sein, zonder overleg vooraf.'})
        if not any(e['id'] == 'chirurg' for e in s['expected_actions']):
            s['expected_actions'].insert(2, {
                'id': 'chirurg', 'label': 'De chirurg erbij halen', 'match': [{'type': 'call', 'who': ['chirurg']}],
                'window': {'start_s': 0, 'end_s': 180, 'late_end_s': 420, 'anchor': 'vf'}, 'weight': 1, 'levels': ['aios', 'specialist'],
                'rationale': 'Na hartchirurgie hoort de chirurg er direct bij: helpen drie schokken niet, dan volgt binnen 5 minuten een resternotomie (ERC-SC 2025).'})
    for c in calls:
        spec = CALLS.get(sid, {}).get(c['id'])
        if spec:
            responses, default = spec
            c['responses'] = [dict({'when': w, 'text': t}, **({'comes': True} if comes else {})) for (w, t, comes) in responses]
            c['response'] = default
    s['debrief']['decision_moments'] = [{'anchor': a, 'question': q} for a, q in MOMENTS[sid]]
    if sid == 'V6':
        # CABG via sternotomie: sternumcerclages en (meestal) epicardiale pacedraden; zichtbaar op de thoraxfoto.
        s['patient']['initial']['pacingWires'] = True
        s['patient']['initial']['sternotomy'] = True


for f in sorted(SC.glob('*.json')):
    s = json.loads(f.read_text())
    patch(s)
    f.write_text(json.dumps(s, ensure_ascii=False, indent=2) + '\n')

runs_path = ROOT / 'content' / 'runs' / 'scripts.json'
runs = json.loads(runs_path.read_text())
for r in runs:
    if r['id'] == 'V8-goed':
        for a in r['actions']:
            if a['action']['type'] == 'call' and a['action']['who'] == 'reanimatieteam':
                a['action'] = {'type': 'rea_alarm'}
runs_path.write_text(json.dumps(runs, ensure_ascii=False, indent=1))
print('ok')
