/**
 * Round 5: the same team in every case. Who you can call does not depend on the case: a list per case would give the
 * problem away (a cardiologist only in the case with a rhythm problem). A scenario can give a role its own answers,
 * which the colleague gives when the values the caller names fit them; otherwise the role answers in general terms.
 * Arrival times come from the register (`team.delay_*`), unless the scenario sets one. The texts are the builder's
 * placeholders until experts have said what a colleague in which situation would say and do (V56).
 */
import { defaultRegister, resolveParameters } from '@dsim/parameters';
import { readMonitorParams, type MonitorParams } from '@dsim/physio-engine';
import type { ProposalId } from './sbar';
import type { Condition, Scenario } from './schema';

export const TEAM_ROLES = ['supervisor', 'chirurg', 'cardioloog', 'anesthesioloog', 'perfusionist', 'fysiotherapeut'] as const;
export type TeamRole = (typeof TEAM_ROLES)[number];

/** [child, adult] */
const LABEL: Record<TeamRole, [string, string]> = {
  supervisor: ['Kinderintensivist (supervisor)', 'Intensivist (supervisor)'],
  chirurg: ['Kindercardiothoracaal chirurg', 'Cardiothoracaal chirurg'],
  cardioloog: ['Kindercardioloog', 'Cardioloog'],
  anesthesioloog: ['Kinderanesthesioloog', 'Anesthesioloog'],
  perfusionist: ['Perfusionist', 'Perfusionist'],
  fysiotherapeut: ['Kinderfysiotherapeut', 'Fysiotherapeut'],
};

/**
 * General answers per role, with the values the caller named ({map}, {hr}, {spo2}). The role's own view, no
 * diagnosis: what this colleague would want to know or offer.
 */
export const ROLE_RESPONSE: Record<TeamRole, string> = {
  supervisor: 'Ik hoor een MAP van {map}, een frequentie van {hr} en een saturatie van {spo2} %. Wat denk je zelf dat er speelt, en wat heb je al gedaan? Bel me direct terug als het verandert.',
  chirurg: 'Ik hoor een MAP van {map} en een frequentie van {hr}. Houd de drains, de druk en de vulling in de gaten, en bel me direct als de drains plots stoppen of fors toenemen of als de druk zakt.',
  cardioloog: 'Ik hoor een frequentie van {hr} en een MAP van {map}. Maak een ritmestrook of vraag een echo aan als je wilt dat ik meekijk; vraag me te komen als ik aan bed moet kijken.',
  anesthesioloog: 'Ik hoor een saturatie van {spo2} %. Hoe is de ademweg en hoe ademt de patiënt? Als intuberen nodig kan worden, bel me dan op tijd; dan kom ik.',
  perfusionist: 'Ik hoor een MAP van {map}. Denken jullie aan ECMO, laat het me dan op tijd weten: het circuit klaarzetten en vullen kost tijd. Vraag me te komen, dan zet ik alles klaar.',
  fysiotherapeut: 'Ik hoor een saturatie van {spo2} %. Ademhalingsoefeningen, ophoesten en mobiliseren kunnen helpen als de patiënt dat aankan. Zal ik langskomen?',
};

/** The general answer when the patient is on the ventilator, for the roles where that changes what they say. */
export const ROLE_RESPONSE_VENT: Partial<Record<TeamRole, string>> = {
  anesthesioloog: 'Ik hoor een saturatie van {spo2} %. De patiënt ligt aan de beademing: zit de tube goed en is hij vrij? Denk bij een plotse daling aan dislocatie, obstructie, een pneumothorax of de apparatuur. Heb je hulp nodig bij de luchtweg, vraag me dan te komen.',
  fysiotherapeut: 'Ik hoor een saturatie van {spo2} %. Aan de beademing kan ik helpen met houding en longfysiotherapie, maar alleen als de patiënt stabiel is; bij een instabiele circulatie wacht ik liever. Zal ik langskomen?',
};

/**
 * Which proposals a colleague judges on the phone: the doctors all of them, the perfusionist mechanical support, the
 * physiotherapist oxygen and airway clearance. The rest they leave to the doctors.
 */
export const ROLE_FIELD: Record<TeamRole, 'alles' | ProposalId[]> = {
  supervisor: 'alles',
  chirurg: 'alles',
  cardioloog: 'alles',
  anesthesioloog: 'alles',
  perfusionist: ['ondersteuning'],
  fysiotherapeut: ['zuurstof', 'uitzuigen'],
};

/** What a colleague says on arrival, after the state at that moment (round 5: and what they will do). */
export const ARRIVAL_TEXT: Record<TeamRole, string> = {
  supervisor: 'Ik neem het met je door en help bij de keuzes.',
  chirurg: 'Als er geopereerd moet worden, doe ik dat: re-exploratie op de OK of, als het niet anders kan, hier openen.',
  cardioloog: 'Ik kan hier direct een echo maken.',
  anesthesioloog: 'Ik neem de ademweg voor mijn rekening als er geïntubeerd moet worden.',
  perfusionist: 'Ik zet het ECMO-circuit klaar en vul het; zeg het als we gaan.',
  fysiotherapeut: 'Ik begin met ademhalingsoefeningen en ophoesten als de patiënt dat aankan.',
};

/** On arrival with the patient on the ventilator, for the roles where that changes what they do. */
export const ARRIVAL_TEXT_VENT: Partial<Record<TeamRole, string>> = {
  anesthesioloog: 'Ik kijk naar de tube en de beademing, en neem de luchtweg over als dat nodig is.',
  fysiotherapeut: 'Ik kijk of de patiënt stabiel genoeg is voor houding en longfysiotherapie aan de beademing.',
};

export interface TeamMember {
  id: TeamRole;
  label: string;
  delay_s: number;
  response: string;
  /** The general answer on the ventilator, where the scenario has no answer of its own. */
  responseVent?: string;
  responses: { when: Condition[]; text: string; comes?: boolean }[];
}

export function isChild(s: Scenario): boolean {
  const p = s.population_profile.population;
  return p !== 'volwassene' && p !== 'adolescent';
}

export function teamLabel(role: TeamRole, child: boolean): string {
  return LABEL[role][child ? 0 : 1];
}

/** The team of a scenario: always the same roles, with the scenario's own answers where it has them. */
export function teamFor(s: Scenario, team?: MonitorParams['team']): TeamMember[] {
  const t = team ?? readMonitorParams(resolveParameters(defaultRegister(), { population: s.population_profile.population, ageYears: s.patient.age_years, weightKg: s.patient.weight_kg }).values).team;
  const child = isChild(s);
  return TEAM_ROLES.map((id) => {
    const own = s.available_actions.calls.find((c) => c.id === id);
    return {
      id, label: teamLabel(id, child), delay_s: own?.delay_s ?? t.delay[id], response: own?.response ?? ROLE_RESPONSE[id],
      responseVent: own?.response ? undefined : ROLE_RESPONSE_VENT[id], responses: own?.responses ?? [],
    };
  });
}
