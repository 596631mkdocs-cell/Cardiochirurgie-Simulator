// Round 6b-A.6: the questions of the twin test. V2 uses the calibration questions of questionnaire R6-3 as they are;
// V1 has no questions in the questionnaire, so it gets its own, in the same format (herkomst "eigen keuze"). The
// numbers here are moments and doses of a question (as in content/kalibratie/R6-vragen-v3.json), not model values.
import { KALIBRATIE_R6_3, type KalibratieVraag } from '../kalibratie';
import type { Herkomst } from './r6bA6-afstel';

export const VASTGELEGD_OP = '2026-12-03';

const V1_VRAGEN: KalibratieVraag[] = [
  {
    id: 'T1-1', deel: 'V1', split: 'kalibratie', eenheid: 'min', tijden: false,
    vraag: 'Zonder behandeling: na hoeveel minuten is de MAP onder 65 mmHg?',
    informeert: ['ernst', 'baro.*', 'hemo.stressed_fraction', 'hemo.msfp0'],
    model: { casus: 'V1', moment: { wanneer: { variable: 'map', op: '<', value: 65 } }, meting: { soort: 'tijd_tot_moment' } },
  },
  {
    id: 'T1-2', deel: 'V1', split: 'kalibratie', eenheid: 'mmHg', tijden: false,
    vraag: 'Zonder behandeling: de MAP na 10 minuten.',
    informeert: ['ernst', 'baro.*', 'hemo.stressed_fraction', 'hemo.msfp0'],
    model: { casus: 'V1', moment: { start_s: 0 }, meting: { soort: 'waarde', variabele: 'map', na_s: 600 } },
  },
  {
    id: 'T1-3', deel: 'V1', split: 'kalibratie', eenheid: '/min', tijden: false,
    vraag: 'Zonder behandeling: de hartfrequentie na 10 minuten.',
    informeert: ['baro.gain', 'baro.a_v'],
    model: { casus: 'V1', moment: { start_s: 0 }, meting: { soort: 'waarde', variabele: 'hr', na_s: 600 } },
  },
  {
    id: 'T1-4', deel: 'V1', split: 'kalibratie', eenheid: 'mmHg', tijden: false,
    vraag: 'Zonder behandeling: de CVD na 10 minuten.',
    informeert: ['hemo.msfp0', 'hemo.stressed_fraction', 'hemo.beta_rv'],
    model: { casus: 'V1', moment: { start_s: 0 }, meting: { soort: 'waarde', variabele: 'cvp', na_s: 600 } },
  },
  {
    id: 'T1-5', deel: 'V1', split: 'kalibratie', eenheid: 'mmHg', tijden: true,
    vraag: 'Bij een MAP onder 60 mmHg: 500 mL kristalloïd in 10 minuten. Hoe hoog wordt de MAP binnen 30 minuten, wanneer begint de stijging en wanneer is ze grotendeels bereikt?',
    informeert: ['hemo.stressed_fraction', 'hemo.beta_rv', 'baro.*'],
    model: { casus: 'V1', moment: { wanneer: { variable: 'map', op: '<', value: 60 } }, ingreep: [{ type: 'fluid_bolus', fluid: 'kristalloid', volumeMl: 500, durationS: 600 }], meting: { soort: 'hoogste', variabele: 'map', venster_s: 1800 } },
  },
  {
    id: 'T1-6', deel: 'V1', split: 'kalibratie', eenheid: 'mmHg', tijden: false,
    vraag: 'Zonder behandeling: de MAP na 4 minuten.',
    informeert: ['ernst', 'baro.*', 'hemo.stressed_fraction'],
    model: { casus: 'V1', moment: { start_s: 0 }, meting: { soort: 'waarde', variabele: 'map', na_s: 240 } },
  },
  {
    id: 'T1-7', deel: 'V1', split: 'toets', eenheid: 'mmHg', tijden: false,
    vraag: 'Zonder behandeling: de CVD na 5 minuten.',
    informeert: ['hemo.msfp0', 'hemo.beta_rv'],
    model: { casus: 'V1', moment: { start_s: 0 }, meting: { soort: 'waarde', variabele: 'cvp', na_s: 300 } },
  },
];

export const TWEELING_VRAGEN: Record<string, { vraag: KalibratieVraag; herkomst_vraag: Herkomst }[]> = {
  V1: V1_VRAGEN.map((vraag) => ({ vraag, herkomst_vraag: 'eigen keuze' })),
  V2: KALIBRATIE_R6_3.vragen.filter((q) => q.model.casus === 'V2').map((vraag) => ({ vraag, herkomst_vraag: 'vragenlijst' })),
};

export const TWEELING_UITLEG: Record<string, string[]> = {
  V1: [
    'Tweelingdoelen voor V1 (ronde 6b-A.6): eigen vragen in het formaat van de vragenlijst, beantwoord door het model zelf bij verschoven waarden (`tweeling`).',
    'Placeholder. Geen klinische waarheid: de proef laat zien of het script bekende waarden terugvindt.',
  ],
  V2: [
    'Tweelingdoelen voor V2 (ronde 6b-A.6): de vragen van vragenlijst R6-3 voor V2 (kalibratie en toets), beantwoord door het model zelf bij verschoven waarden (`tweeling`).',
    'Placeholder. Geen klinische waarheid: de proef laat zien of het script bekende waarden terugvindt, en welke vijf vragen niet volstaan.',
  ],
};
