/**
 * Round 18B: feedback on an MDO rationale, behind one interface. Two providers: the keyword check (the default and the
 * fallback) and a language model. Feedback is for the learner only: the team's decision, the consequences in the case,
 * the score and a replay never depend on it.
 */

/** Per consideration: named (but not worked out, or the content is not judged), named and right, or missing. */
export type FeedbackStatus = 'genoemd' | 'inhoudelijk_juist' | 'ontbreekt';

/** What a provider may read: only what is in the case (no diagnosis, no scenario description). */
export interface FeedbackRequest {
  /** Case id (M2, V4, ...) and title, for the learner's own orientation. */
  casus: string;
  titel: string;
  /** The case facts as the learner saw them (MDO module and shift); empty for an MDO at the bed. */
  gegevens: string[];
  /** The question to the MDO. */
  vraag: string;
  /** What the panel weighs: the list the feedback is read against. */
  afwegingen: string[];
  /** Considerations for and against per option. */
  opties: { label: string; voor: string[]; tegen: string[] }[];
  /** The learner's choice (label) and rationale. */
  keuze: string;
  onderbouwing: string;
  /** The case's keywords, for the keyword provider. */
  trefwoorden: { label: string; words: string[] }[];
}

export interface Feedback {
  bron: 'trefwoorden' | 'taalmodel';
  /** The model that gave it (language model only). */
  model?: string;
  afwegingen: { afweging: string; status: FeedbackStatus; toelichting: string }[];
  /** What is not right in the rationale, measured against the case. */
  kloptNiet: string[];
  /** One follow-up question of the panel. */
  vervolgvraag: string;
  samenvatting: string;
  /** Why the language model was not used (no key, error, time-out); only on keyword feedback. */
  terugval?: string;
}

export interface FeedbackProvider {
  readonly id: Feedback['bron'];
  give(req: FeedbackRequest, signal?: AbortSignal): Promise<Feedback>;
}
