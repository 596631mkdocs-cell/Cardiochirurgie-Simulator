import { rationaleCheck } from '@dsim/scenario';
import type { Feedback, FeedbackProvider, FeedbackRequest } from './types';

/** Round 18B: the keyword check as a provider. It sees whether a consideration is named, never whether it is right. */
export function keywordFeedback(req: FeedbackRequest): Feedback {
  const checks = rationaleCheck(req.trefwoorden, req.onderbouwing);
  const missing = checks.find((c) => !c.found);
  const named = checks.filter((c) => c.found).length;
  return {
    bron: 'trefwoorden',
    afwegingen: checks.map((c) => ({
      afweging: c.label,
      status: c.found ? 'genoemd' : 'ontbreekt',
      toelichting: c.found ? 'Een trefwoord gevonden; of het klopt, is niet beoordeeld.' : 'Geen trefwoord gevonden.',
    })),
    kloptNiet: [],
    vervolgvraag: missing
      ? `Hoe weeg je dit mee: ${missing.label.toLowerCase()}?`
      : 'Wat geeft voor jou de doorslag tussen je keuze en het alternatief?',
    samenvatting: `Je noemt ${named} van de ${checks.length} afwegingen (trefwoordcontrole: dit zegt niet of het klopt).`,
  };
}

export const keywordProvider: FeedbackProvider = {
  id: 'trefwoorden',
  give: (req) => Promise.resolve(keywordFeedback(req)),
};
