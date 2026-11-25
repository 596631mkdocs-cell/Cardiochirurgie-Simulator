/**
 * Round 5b: the MDO (multidisciplinary meeting) as a decision moment in a case. The options are the same in every
 * case (no option hints at the diagnosis); a case adds its own rules for when an option is defensible, what the team
 * weighs and the considerations per option. Everything clinical in the rules is a placeholder for expert review.
 */
export const MDO_OPTIONS = ['geen_ingreep', 'heroperatie', 'iabp', 'ecmo', 'reintubatie', 'pacemaker'] as const;
export type MdoOption = (typeof MDO_OPTIONS)[number];

export const MDO_LABEL: Record<MdoOption, string> = {
  geen_ingreep: 'Geen ingreep nu: beleid voortzetten of bijsturen, en evalueren',
  heroperatie: 'Re-exploratie op de OK',
  iabp: 'Mechanische ondersteuning: IABP',
  ecmo: 'Mechanische ondersteuning: VA-ECMO',
  reintubatie: 'Reïntubatie',
  pacemaker: 'Definitieve pacemaker',
};

/** Short names, for sentences and the logbook. */
export const MDO_SHORT: Record<MdoOption, string> = {
  geen_ingreep: 'geen ingreep nu',
  heroperatie: 're-exploratie op de OK',
  iabp: 'een IABP',
  ecmo: 'VA-ECMO',
  reintubatie: 'reïntubatie',
  pacemaker: 'een definitieve pacemaker',
};

/** Who comes when the learner calls the team together: the meeting starts when they are at the bed. */
export const MDO_REQUEST_ROLES = ['supervisor', 'chirurg'] as const;

/** What the team asks when the learner called the meeting. */
export const MDO_REQUEST_QUESTION = 'Je hebt het team bijeengeroepen. Welk besluit leg je voor, en waarom?';

/** Simple, transparent keyword check of a rationale (which considerations it names; not a judgement of content). */
export function rationaleCheck(keys: { label: string; words: string[] }[], text: string): { label: string; found: boolean }[] {
  const t = text.toLowerCase();
  return keys.map((k) => ({ label: k.label, found: k.words.some((w) => t.includes(w.toLowerCase())) }));
}

/** Full citations for the guideline abbreviations of the MDO cases and moments (checked by the builder; docs/richtlijnen.md). */
export const MDO_SOURCE_TEXT: Record<string, string> = {
  'ESC/EACTS-VHD 2025': 'Praz F, Borger MA, et al. 2025 ESC/EACTS Guidelines for the management of valvular heart disease. Eur Heart J 2025. doi:10.1093/eurheartj/ehaf194',
  'EACTS/ELSO-PC-ECLS 2020': 'Lorusso R, Whitman G, et al. 2020 EACTS/ELSO/STS/AATS expert consensus on post-cardiotomy extracorporeal life support in adult patients. Eur J Cardiothorac Surg 2021;59:12–53. doi:10.1093/ejcts/ezaa283',
  'EACTS-CPB 2024': '2024 EACTS/EACTAIC/EBCP Guidelines on cardiopulmonary bypass in adult cardiac surgery',
};
