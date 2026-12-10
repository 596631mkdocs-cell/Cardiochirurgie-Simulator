// Round 17.3a (measurement, no product code): every value the 12-lead prototype uses, as a proposal for the
// parameter register. ALL values are placeholders: own model choices, no source checked, to be judged by a
// cardiologist / paediatric cardiologist. In the build they move to packages/parameters/data/ (proposed file ecg.json)
// with source "aanname bouwer ronde 17.3a", confidence low, validation_status placeholder.
// Rows exist only for the two populations of the eleven cases; neonaat, kind and adolescent need their own rows.

export type EcgPopulation = 'volwassene' | 'zuigeling';

interface Proposal {
  id: string;
  description: string;
  unit: string;
  /** One value for every population, or one per population. */
  value: number | Record<EcgPopulation, number>;
}

/** Proposed register entries (placeholder, voorstel registerid = id). */
export const ECG_REGISTER: Proposal[] = [
  // --- timing of the complex -------------------------------------------------------------------------------------
  { id: 'ecg.p.dur_ms', description: 'Duur van de P-top', unit: 'ms', value: { volwassene: 100, zuigeling: 70 } },
  { id: 'ecg.pr_ms', description: 'PR-interval (begin P tot begin QRS) bij normale AV-geleiding', unit: 'ms', value: { volwassene: 160, zuigeling: 100 } },
  { id: 'ecg.qrs.dur_ms', description: 'QRS-duur bij normale geleiding', unit: 'ms', value: { volwassene: 90, zuigeling: 60 } },
  { id: 'ecg.qt.draw_coeff', description: 'Tekenconventie: einde T = coëfficiënt × √RR na begin QRS (QT is geen modeluitkomst)', unit: 's/√s', value: 0.4 },
  // --- direction of the loops (frontal axis: 0° = links, +90° = naar de voeten; anterior: + = naar het borstbeen) ---
  { id: 'ecg.qrs.axis_frontal_deg', description: 'Frontale as van het netto QRS-oppervlak bij supraventriculaire geleiding', unit: '°', value: { volwassene: 50, zuigeling: 65 } },
  { id: 'ecg.qrs.anterior_deg', description: 'Helling van het netto QRS-oppervlak uit het frontale vlak (rechterkamerdominantie bij zuigelingen: naar voren)', unit: '°', value: { volwassene: -20, zuigeling: 15 } },
  { id: 'ecg.p.axis_frontal_deg', description: 'Frontale as van de P-top (sinusknoop)', unit: '°', value: 55 },
  { id: 'ecg.t.axis_frontal_deg', description: 'Frontale as van de T-top', unit: '°', value: 45 },
  { id: 'ecg.t.anterior_deg', description: 'Helling van de T-vector uit het frontale vlak (zuigeling: negatieve T in V1–V3)', unit: '°', value: { volwassene: 25, zuigeling: -35 } },
  // --- amplitudes (heart vector, mV as seen by a limb lead along the vector) ---------------------------------------
  { id: 'ecg.qrs.amp_mv', description: 'Top van de hoofdvector van het QRS-complex', unit: 'mV', value: { volwassene: 1.2, zuigeling: 1.5 } },
  { id: 'ecg.p.amp_mv', description: 'Top van de P-vector', unit: 'mV', value: 0.15 },
  { id: 'ecg.t.amp_rel', description: 'Top van de T-vector als fractie van de QRS-hoofdvector', unit: '–', value: 0.3 },
  // --- conduction variants per case (0/1 set through patient.baseline of the scenario) ---------------------------
  { id: 'ecg.cond.rbbb', description: 'Rechterbundeltakblok aanwezig (0/1), casuseigenschap', unit: '–', value: 0 },
  { id: 'ecg.rbbb.dur_ms', description: 'QRS-duur bij rechterbundeltakblok', unit: 'ms', value: { volwassene: 140, zuigeling: 110 } },
  { id: 'ecg.rbbb.terminal_rel', description: 'Top van de late vector naar rechtsvoor bij rechterbundeltakblok, als fractie van de hoofdvector', unit: '–', value: 0.35 },
  { id: 'ecg.infarct.anterior', description: 'Oud voorwandinfarct met Q-golven (0/1), casuseigenschap', unit: '–', value: 0 },
  { id: 'ecg.infarct.inferior', description: 'Oud onderwandinfarct met Q-golven (0/1), casuseigenschap', unit: '–', value: 0 },
  { id: 'ecg.infarct.q_rel', description: 'Top van de vroege vector weg van het infarct, als fractie van de hoofdvector', unit: '–', value: 0.5 },
  { id: 'ecg.infarct.q_ms', description: 'Duur van de vroege vector weg van het infarct', unit: 'ms', value: 60 },
  // --- beats of ventricular origin (escape rhythm, paced ventricle, VT) -------------------------------------------
  { id: 'ecg.vent.dur_ms', description: 'QRS-duur van een slag met ventriculaire oorsprong', unit: 'ms', value: { volwassene: 160, zuigeling: 120 } },
  { id: 'ecg.vent.amp_rel', description: 'Top van de hoofdvector van een ventriculaire slag, als fractie van de normale', unit: '–', value: 1.2 },
  { id: 'ecg.vent.t_rel', description: 'Top van de (discordante) T-vector van een ventriculaire slag, als fractie van zijn hoofdvector', unit: '–', value: 0.35 },
  { id: 'ecg.escape.axis_frontal_deg', description: 'Frontale as van het ventriculaire escaperitme bij compleet AV-blok', unit: '°', value: 100 },
  { id: 'ecg.escape.anterior_deg', description: 'Helling uit het frontale vlak van het escaperitme', unit: '°', value: 30 },
  { id: 'ecg.paced.axis_frontal_deg', description: 'Frontale as van de gepacete kamerslag (epicardiale draden op de rechterkamer)', unit: '°', value: -70 },
  { id: 'ecg.paced.anterior_deg', description: 'Helling uit het frontale vlak van de gepacete kamerslag', unit: '°', value: -45 },
  { id: 'ecg.vt.axis_frontal_deg', description: 'Frontale as van de monomorfe VT', unit: '°', value: -80 },
  { id: 'ecg.vt.anterior_deg', description: 'Helling uit het frontale vlak van de VT', unit: '°', value: 30 },
  // --- ST shift with myocardial ischaemia (engine: ischaemia above adv.isch.onset) -------------------------------
  { id: 'ecg.st.ischemia_mv', description: 'Grootte van de ST-vector bij ischemie (vervangt ST_ISCHEMIA_MV van de monitor)', unit: 'mV', value: 0.17 },
  { id: 'ecg.st.axis_frontal_deg', description: 'Frontale richting van de ST-vector bij diffuse ischemie (naar aVR)', unit: '°', value: -150 },
  { id: 'ecg.st.anterior_deg', description: 'Helling uit het frontale vlak van de ST-vector', unit: '°', value: 0 },
  // --- atrial fibrillation and ventricular fibrillation -----------------------------------------------------------
  { id: 'ecg.af.rr_low', description: 'Kortste RR-interval bij AF als fractie van het gemiddelde (monitor: 0,65)', unit: '–', value: 0.65 },
  { id: 'ecg.af.rr_high', description: 'Langste RR-interval bij AF als fractie van het gemiddelde (monitor: 1,35)', unit: '–', value: 1.35 },
  { id: 'ecg.af.f_amp_mv', description: 'Grootte van de fibrillatiegolven', unit: 'mV', value: 0.08 },
  { id: 'ecg.af.f_low_hz', description: 'Laagste frequentie van de fibrillatiegolven', unit: 'Hz', value: 5 },
  { id: 'ecg.af.f_high_hz', description: 'Hoogste frequentie van de fibrillatiegolven', unit: 'Hz', value: 8 },
  { id: 'ecg.vf.amp_mv', description: 'Grootte van grof ventrikelfibrilleren', unit: 'mV', value: 0.5 },
  { id: 'ecg.vf.low_hz', description: 'Laagste frequentie van het ventrikelfibrilleren', unit: 'Hz', value: 3.9 },
  { id: 'ecg.vf.high_hz', description: 'Hoogste frequentie van het ventrikelfibrilleren', unit: 'Hz', value: 6.7 },
  // --- lead geometry (azimuth in the horizontal plane: 0° = links, +90° = recht naar voren) -----------------------
  { id: 'ecg.lead.v1_azimuth_deg', description: 'Richting van afleiding V1 in het horizontale vlak', unit: '°', value: 120 },
  { id: 'ecg.lead.v2_azimuth_deg', description: 'Richting van afleiding V2', unit: '°', value: 90 },
  { id: 'ecg.lead.v3_azimuth_deg', description: 'Richting van afleiding V3', unit: '°', value: 75 },
  { id: 'ecg.lead.v4_azimuth_deg', description: 'Richting van afleiding V4', unit: '°', value: 60 },
  { id: 'ecg.lead.v5_azimuth_deg', description: 'Richting van afleiding V5', unit: '°', value: 30 },
  { id: 'ecg.lead.v6_azimuth_deg', description: 'Richting van afleiding V6', unit: '°', value: 0 },
  { id: 'ecg.lead.precordial_gain', description: 'Versterking van de borstwandafleidingen ten opzichte van de extremiteitsafleidingen (nabijheid)', unit: '–', value: 1.5 },
  // --- pacing -----------------------------------------------------------------------------------------------------
  { id: 'ecg.pace.spike_mv', description: 'Grootte van de pacemakerspike', unit: 'mV', value: 1.2 },
  { id: 'ecg.pace.spike_ms', description: 'Breedte van de pacemakerspike op het geprinte ECG (500 Hz)', unit: 'ms', value: 4 },
  { id: 'ecg.pace.av_ms', description: 'AV-tijd tussen boezem- en kamerspike bij sequentieel pacen (monitor: tekenconventie PACE_AV)', unit: 'ms', value: 140 },
];

/**
 * Case properties, as they would be written in patient.baseline of the scenario (register overrides, no schema change).
 * AANNAME (placeholder): the case text does not state these; see the open questions in the README.
 */
export const CASE_OVERRIDES: Record<string, Record<string, number>> = {
  // K7: correction of Fallot with ventriculotomy/infundibular resection and transannular patch.
  K7: { 'ecg.cond.rbbb': 1 },
  // V8: "Myocardinfarct (2023)", site not stated in the case.
  V8: { 'ecg.infarct.anterior': 1 },
};

export interface EcgParams {
  pDurMs: number; prMs: number; qrsDurMs: number; qtDrawCoeff: number;
  qrsAxisDeg: number; qrsAnteriorDeg: number; pAxisDeg: number; tAxisDeg: number; tAnteriorDeg: number;
  qrsAmpMv: number; pAmpMv: number; tAmpRel: number;
  rbbb: boolean; rbbbDurMs: number; rbbbTerminalRel: number;
  infarctAnterior: boolean; infarctInferior: boolean; infarctQRel: number; infarctQMs: number;
  ventDurMs: number; ventAmpRel: number; ventTRel: number;
  escapeAxisDeg: number; escapeAnteriorDeg: number; pacedAxisDeg: number; pacedAnteriorDeg: number; vtAxisDeg: number; vtAnteriorDeg: number;
  stIschemiaMv: number; stAxisDeg: number; stAnteriorDeg: number;
  afRrLow: number; afRrHigh: number; afFAmpMv: number; afFLowHz: number; afFHighHz: number;
  vfAmpMv: number; vfLowHz: number; vfHighHz: number;
  leadAzimuthDeg: number[]; precordialGain: number;
  spikeMv: number; spikeMs: number; paceAvMs: number;
}

/** Resolve the proposals for one patient, the way resolveParameters + applyOverrides would. */
export function ecgParams(population: string, overrides: Record<string, number> = {}): EcgParams {
  if (population !== 'volwassene' && population !== 'zuigeling') throw new Error(`ecg: geen rij voor populatie ${population}`);
  const v = (id: string): number => {
    if (id in overrides) return overrides[id] as number;
    const e = ECG_REGISTER.find((p) => p.id === id);
    if (!e) throw new Error(`ecg: ${id} ontbreekt`);
    return typeof e.value === 'number' ? e.value : e.value[population];
  };
  for (const id of Object.keys(overrides)) if (!ECG_REGISTER.some((p) => p.id === id)) throw new Error(`ecg: onbekende override ${id}`);
  return {
    pDurMs: v('ecg.p.dur_ms'), prMs: v('ecg.pr_ms'), qrsDurMs: v('ecg.qrs.dur_ms'), qtDrawCoeff: v('ecg.qt.draw_coeff'),
    qrsAxisDeg: v('ecg.qrs.axis_frontal_deg'), qrsAnteriorDeg: v('ecg.qrs.anterior_deg'), pAxisDeg: v('ecg.p.axis_frontal_deg'),
    tAxisDeg: v('ecg.t.axis_frontal_deg'), tAnteriorDeg: v('ecg.t.anterior_deg'),
    qrsAmpMv: v('ecg.qrs.amp_mv'), pAmpMv: v('ecg.p.amp_mv'), tAmpRel: v('ecg.t.amp_rel'),
    rbbb: v('ecg.cond.rbbb') > 0, rbbbDurMs: v('ecg.rbbb.dur_ms'), rbbbTerminalRel: v('ecg.rbbb.terminal_rel'),
    infarctAnterior: v('ecg.infarct.anterior') > 0, infarctInferior: v('ecg.infarct.inferior') > 0, infarctQRel: v('ecg.infarct.q_rel'), infarctQMs: v('ecg.infarct.q_ms'),
    ventDurMs: v('ecg.vent.dur_ms'), ventAmpRel: v('ecg.vent.amp_rel'), ventTRel: v('ecg.vent.t_rel'),
    escapeAxisDeg: v('ecg.escape.axis_frontal_deg'), escapeAnteriorDeg: v('ecg.escape.anterior_deg'),
    pacedAxisDeg: v('ecg.paced.axis_frontal_deg'), pacedAnteriorDeg: v('ecg.paced.anterior_deg'),
    vtAxisDeg: v('ecg.vt.axis_frontal_deg'), vtAnteriorDeg: v('ecg.vt.anterior_deg'),
    stIschemiaMv: v('ecg.st.ischemia_mv'), stAxisDeg: v('ecg.st.axis_frontal_deg'), stAnteriorDeg: v('ecg.st.anterior_deg'),
    afRrLow: v('ecg.af.rr_low'), afRrHigh: v('ecg.af.rr_high'), afFAmpMv: v('ecg.af.f_amp_mv'), afFLowHz: v('ecg.af.f_low_hz'), afFHighHz: v('ecg.af.f_high_hz'),
    vfAmpMv: v('ecg.vf.amp_mv'), vfLowHz: v('ecg.vf.low_hz'), vfHighHz: v('ecg.vf.high_hz'),
    leadAzimuthDeg: [1, 2, 3, 4, 5, 6].map((k) => v(`ecg.lead.v${k}_azimuth_deg`)), precordialGain: v('ecg.lead.precordial_gain'),
    spikeMv: v('ecg.pace.spike_mv'), spikeMs: v('ecg.pace.spike_ms'), paceAvMs: v('ecg.pace.av_ms'),
  };
}
